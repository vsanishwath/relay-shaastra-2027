"""Select linear text classifiers on validation only. Export normalized weights for offline JS."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.preprocessing import normalize
from sklearn.svm import LinearSVC
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score,accuracy_score,confusion_matrix,log_loss
from scipy.special import softmax
home=Path(__file__).parent
def node(code,data=''):
 return json.loads(subprocess.check_output(['node','-e',code],input=data.encode()).decode())
corpus=node("console.log(JSON.stringify(require('./ml/corpus')))")
cloud=json.loads((Path(sys.argv[1])/'cloud.json').read_text(encoding='utf8'))
base=json.loads((home/'scorecard.json').read_text())
if 'previous' in base:
 base['validation']=[base['previous']['validation']]
 base['real']['test']=base['previous']['real']
 base['test']={'correct':base['previous']['synthetic']}
seed=2701
def rows(split,real):
 return [(r['text'],r['y']) for r in cloud if r['split']==split] if real else [(t,y) for y,group in enumerate(corpus[split]) for t in group]
audit=json.loads((Path(sys.argv[1])/'audit.json').read_text(encoding='utf8'))
platforms=json.loads((home/'platforms.json').read_text())
def titles(split):return [(' '.join(r['terms']),r['y']) for r in platforms if r['split']==split]
sql=json.loads((home/'duckdb.json').read_text())
air=json.loads((home/'airflow.json').read_text())
air+=json.loads((home/'airflow-extra.json').read_text())
apache=json.loads((home/'apache.json').read_text())
air.extend(r for r in apache if r['repo']=='airflow')
beam=[r for r in apache if r['repo']=='beam']
def issues(split):return [(' '.join(r['terms']),r['y']) for r in air if r['split']==split]
longer=json.loads((Path(sys.argv[1])/'longer.json').read_text(encoding='utf8'))
def cues(rows):return node("console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(require('./src/concepts'))))",json.dumps(rows))
# Additional reviewed labels take precedence over single-cue pseudo labels.
manual={4:[7,8,13,31,33,59],5:[0,15,21,24,28,30,47,48,53,54,55,60,68,78],6:[6,20,52,63,73],8:[9,11,17,29,34,46,49,51,62,64,67,70,72,76,79]}
manual[4]+=[82,86,87,91,94,101,103,117,128,139,147,151,158,164,165,168]
manual[5]+=[83,84,88,89,93,98,105,106,108,109,113,114,119,129,132,136,142,143,144,149,155,167]
manual[6]+=[110,121,162,166]
manual[8]+=[111,115,133,140,145,159,169]
manual[0]=[180,198,215,236]
manual[3]=[184,196,197,200]
manual[4]+=[173,174,177,178,181,188,189,201,203,205,207,208,209,210,211,212,214]
manual[5]+=[171,186,191,192,194,195,199,202,213,216,222,223,224]
manual[6]+=[175]
manual[8]+=[217,219,220,227,229]
reviewed={i:y for y,ids in manual.items() for i in ids}
weak=[]
for r,counts in zip(longer,cues([r['text'] for r in longer])):
 if longer.index(r) in reviewed:continue
 if sum(counts)>0 and max(counts)==sum(counts):weak.append((r['text'],int(np.argmax(counts))))
sets=[rows('train',False),rows('train',True),rows('validation',False),rows('validation',True),rows('test',False),rows('test',True),issues('train')+[(' '.join(r['terms']),r['y']) for r in sql+beam]+[(longer[i]['text'],y) for i,y in reviewed.items()],weak,issues('test'),[(r['text'],r['y']) for r in audit],issues('audit'),issues('future'),titles('train'),titles('audit')]
texts,labels=zip(*sum(sets,[]))
indices=np.split(np.arange(len(labels)),np.cumsum(list(map(len,sets)))[:-1])
a,b,c,d,e,f,g,h,j,audit_ix,later,future,more,blind=indices
tr=np.r_[a,b,g,h,more]
y=np.array(labels)
raw=node("const {terms}=require('./src/predict');console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(t=>Object.fromEntries(terms(t,true)))))",json.dumps(texts))
def metrics(scores,ix,scale):
 probs=softmax(scores[ix]*scale,axis=1)
 pred=probs.argmax(axis=1)
 actual=y[ix]
 return dict(count=len(ix),correct=int(sum(pred==actual)),accuracy=float(accuracy_score(actual,pred)),macroF1=float(f1_score(actual,pred,labels=np.unique(actual),average='macro')),loss=float(log_loss(actual,probs,labels=range(9))),matrix=confusion_matrix(actual,pred,labels=range(9)).tolist())
runs=[]
best=None
concepts=cues(texts)
chars=False
for cueWeight in [4,8,16]:
 items=[{k:v for k,v in row.items() if chars or not k.startswith('#')} for row in raw]
 for item,values in zip(items,concepts):
  for i,n in enumerate(values):
   if n:item['domain '+str(i+1)]=float(cueWeight*np.sqrt(n))
 vect=DictVectorizer()
 vect.fit([items[i] for i in tr])
 keys=vect.get_feature_names_out().tolist()
 counts=vect.transform(items)
 for strength in [.5,1]:
  idf=np.round((1+np.log((len(tr)+1)/(1+np.asarray((counts[tr]>0).sum(axis=0)).ravel())))**strength,6)
  X=normalize(counts.multiply(idf)).tocsr()
  for realWeight in [.5,1,2]:
   weights=np.where(tr<len(a),1,realWeight)
   for supplemental in [.1,.4,1,2]:
    weights=np.where(tr>=g[0],supplemental,weights)
    for C in [1,5]:
     for method in ['SVM','Logistic']:
      clf=(LinearSVC(C=C,fit_intercept=False,random_state=seed,max_iter=4000,dual='auto') if method=='SVM' else LogisticRegression(C=C,fit_intercept=False,max_iter=400,random_state=seed))
      clf.fit(X[tr],y[tr],sample_weight=weights)
      coefs=normalize(clf.coef_).round(6)
      scores=X@coefs.T
      scale=min([8,12,16,24,32,40],key=lambda t:log_loss(y[d],softmax(scores[d]*t,axis=1),labels=range(9)))
      v=metrics(scores,d,scale)
      short=metrics(scores,c,scale)
      objective=v['macroF1']+short['macroF1']-v['loss']
      run=dict(supplemental=supplemental,cueWeight=cueWeight,kind=method,chars=chars,idfPower=strength,realWeight=realWeight,C=C,scale=scale,shortF1=short['macroF1'],objective=objective,**{k:v[k] for k in ('count','correct','macroF1','loss')})
      runs.append(run)
      rank=(objective,-v['loss'],-len(keys))
      if best is None or rank>best[0]:
       model=dict(cueWeight=cueWeight,version='Relay-Router 3.4',kind=method,classes=9,chars=chars,seed=seed,scale=scale,idf=dict(zip(keys,idf.tolist())),weights=dict(zip(keys,coefs.T.tolist())))
       best=(rank,run,model,scores)
rank,selection,model,scores=best
print('Validation winner',selection)
runs.sort(key=lambda r:(-r['objective'],r['loss']))
base['previous']=dict(validation=base['validation'][0],real=base['real']['test'],synthetic=base['test']['correct'])
base.update(samples=len(tr),validation=runs,test=metrics(scores,e,model['scale']))
base['real']['test']=metrics(scores,f,model['scale'])
base['airflow']=dict(train=len(issues('train')),test=metrics(scores,j,model['scale']))
base['beam']=len(beam)
base['airflow']['future']=metrics(scores,future,model['scale'])
base['reviewed']=len(reviewed)
base['airflow']['later']=metrics(scores,later,model['scale'])
base['audit']=metrics(scores,audit_ix,model['scale'])
print('Additional audit',base['audit']['correct'],len(audit_ix))
base['pooled']=metrics(scores,np.r_[f,audit_ix,j,later,future],model['scale'])
base['platforms']={'train':len(more),'audit':metrics(scores,blind,model['scale'])}
base['weak']=len(h)
base['duckdb']=len(sql)
print('Airflow',base['airflow']['test']['correct'],len(j),'weak',len(h))
print('Held-out',base['real']['test']['correct'],base['real']['test']['macroF1'],'synthetic',base['test']['correct'])
for k,v in [('scorecard',base),('router',model)]:
 (home/(k+'.json')).write_text(json.dumps(v,separators=(',',':')),encoding='utf8')
# Re-score serialized weights with the actual browser implementation.
pred=node("const {classify}=require('./src/predict'),m=require('./ml/router.json');console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(t=>classify(t,m)[0].i)))",json.dumps(texts))
assert np.array_equal(pred,scores.argmax(axis=1))
