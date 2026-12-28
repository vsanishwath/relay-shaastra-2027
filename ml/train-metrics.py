"""Series-level split, supervised event detection and export to portable decision trees."""
from pathlib import Path
import sys,json
import numpy as np
from sklearn.ensemble import ExtraTreesClassifier,RandomForestClassifier,GradientBoostingClassifier
from sklearn.metrics import average_precision_score
home=Path(__file__).resolve().parent
tmp=Path(sys.argv[1])
rows=json.loads((tmp/'series.json').read_text())
X=np.fromfile(tmp/'features.bin',dtype='<f8').reshape(-1,21)
start=0
for s in rows:
 size=len(s['values'])-96
 s['x']=X[start:start+size];start+=size
 s['y']=np.array([int(any(a<=i<=b for a,b in s['windows'])) for i in range(96,size+96)])
assert start==len(X)
def fold(name):return [s for s in rows if s['split']==name]
def join(f,key):return np.concatenate([s[key] for s in f])
training=fold('train');validation=fold('validation');test=fold('test')
x,y=join(training,'x'),join(training,'y')
def evaluate(f,scores,threshold):
 hits=total=false=0;details=[]
 for s,score in zip(f,scores):
  last=-1000;matched=set();alerts=[]
  for i in np.where(score>=threshold)[0]+96:
   if i-last<72:continue
   last=i;alerts.append(int(i))
   for j,(a,b) in enumerate(s['windows']):
    if a<=i<=b and j not in matched:matched.add(j);break
  hits+=len(matched);total+=len(s['windows']);false+=len(alerts)-len(matched)
  details.append(dict(id=s['id'],hits=len(matched),windows=len(s['windows']),alerts=alerts))
 return dict(hits=hits,windows=total,falseAlarms=false,precision=hits/max(1,hits+false),recall=hits/max(1,total),f1=2*hits/max(1,total+hits+false),threshold=float(threshold),bySeries=details)
def scores(f,m):return [m.predict_proba(s['x'])[:,1] if m else s['x'][:,14] for s in f]
def tune(m):
 sc=scores(validation,m)
 trials=[evaluate(validation,sc,t) for t in np.unique(np.quantile(np.concatenate(sc),np.linspace(.96,1,161)))]
 best=max(trials,key=lambda r:(r['f1'],r['precision'],r['threshold']))
 best['pointAP']=float(average_precision_score(join(validation,'y'),np.concatenate(sc)))
 return best
seed=2701
models={'Extra trees':ExtraTreesClassifier(n_estimators=64,max_depth=6,min_samples_leaf=25,class_weight='balanced',random_state=seed,n_jobs=2),
 'Random forest':RandomForestClassifier(n_estimators=60,max_depth=6,min_samples_leaf=20,class_weight='balanced',random_state=seed,n_jobs=2),
 'Gradient boosting':GradientBoostingClassifier(n_estimators=55,max_depth=2,learning_rate=.06,min_samples_leaf=35,random_state=seed)}
# Keep the original three candidates and vary regularization on training series only.
for depth in [4,7,10]:
 for leaf in [8,40,120]:
  for label,alg in [('ET',ExtraTreesClassifier),('RF',RandomForestClassifier)]:
   models[f'{label} depth {depth} leaf {leaf}']=alg(n_estimators=96,max_depth=depth,min_samples_leaf=leaf,class_weight='balanced',random_state=seed,n_jobs=4)
runs={}
for name,m in models.items():
 m.fit(x,y)
 runs[name]=tune(m)
winner=max(runs,key=lambda k:(runs[k]['f1'],runs[k]['recall'],runs[k]['pointAP']))
print('Validation winner',winner,flush=True)
model=models[winner]
def tree(t,logit):
 return [[int(k),float(t.threshold[i]),int(t.children_left[i]),int(t.children_right[i])] if k>=0 else [float(t.value[i,0,0] if logit else t.value[i,0,1]/t.value[i,0].sum())] for i,k in enumerate(t.feature)]
logit=winner=='Gradient boosting'
p={'name':winner,'seed':seed,'threshold':runs[winner]['threshold'],'cooldown':72,'link':'logit' if logit else 'identity',
'bias':float(np.log(np.mean(y)/(1-np.mean(y)))) if logit else 0,'rate':model.learning_rate if logit else 1/len(model.estimators_),
'trees':[tree(t.tree_,logit) for t in np.array(model.estimators_).flatten()]}
base=tune(None)
report={'name':winner,'validation':runs,'baselineValidation':base,'counts':{k:dict(series=len(fold(k)),points=sum(len(s['values']) for s in fold(k)),usable=len(join(fold(k),'y'))) for k in ['train','validation','test']},'seed':seed,
'test':evaluate(test,scores(test,model),p['threshold']),'baseline':evaluate(test,scores(test,None),base['threshold'])}
for filename,obj in [('detector',p),('detector-report',report),('replay',[{k:v for k,v in s.items() if k not in ('x','y')} for s in test])]:
 (home/(filename+'.json')).write_text(json.dumps(obj,separators=(',',':')))
print(report['counts'])
for k,r in {**runs,'test':report['test'],'baseline':report['baseline']}.items():print(k,{a:b for a,b in r.items() if a!='bySeries'})
print(report['test']['bySeries'])
