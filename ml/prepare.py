"""Read data only, never execute code from either repository. See docs/validation.md."""
import zipfile, json, csv, io, re, hashlib, sys, collections
from pathlib import Path
from datetime import datetime
from difflib import SequenceMatcher
home=Path(__file__).resolve().parent
raw=Path(sys.argv[1]);tmp=Path(sys.argv[2]);tmp.mkdir(parents=True,exist_ok=True)
def load(name,sha):
 z=zipfile.ZipFile(raw/(name+'.zip'))
 assert z.comment.decode()==sha, 'Expected GitHub pinned archive '+sha
 return z
def save(p,a):
 p.write_text(json.dumps(a,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
z=load('CloudIR','4296dd5e10a04b49c5ac93a5964fbff703771c0c')
# Longer historical accounts, separated from the original short reports.
longer=[]
rows=[]
for f in z.namelist():
 if '/datasets/' not in f or not f.endswith('json'):continue
 for k,d in json.loads(z.read(f)).items():
  cause=' '.join(str(d.get('root_cause') or '').split())
  if d['start_time'][:10]<'2024-02-10' and len(cause)>350 and 'http' not in cause:
   longer.append(dict(key=k,text=cause[:350],date=d['start_time'][:10]))
  if 32<=len(cause)<=350 and 'http' not in cause:rows.append((d['start_time'],f.split('/')[-1][:-5],k,cause))
rows.sort()
assert len(rows)==519
# One-based classes in the brief. Model-assisted annotations on historical explanations,
# independent of model predictions. x means excluded. Extra rows enrich sparse domains.
labels=''.join(['69xx5x795x','55x7666519','595x59x695','695679x965','5666656x96','6556996956','9695667x55','6695279959','65996454x6','6x6x8667x5','6658795666','x677911686','66x5659566','975x999565','71667x9759','577765619x','1469555716','6675996656','661151x659','6961636769','696675666x','6551969775','67x7756796','6577695399','7596567366','9976576597'])
assert len(labels)==260
extra={1:1,92:2,94:3,131:2,163:3,180:1,186:3,197:3,198:4,201:8,230:8,251:3}
records=[];seen=[]
for i,(t,provider,key,text) in enumerate(rows):
 tag=labels[i//2] if i%2==0 else str(extra.get(i//2,'x'))
 if tag=='x':continue
 norm=re.sub('[^a-z ]','',text.lower())
 if any(SequenceMatcher(None,norm,n).ratio()>=.89 for n in seen):continue
 seen.append(norm)
 records.append(dict(provider=provider,key=key,date=t[:10],text=text,y=int(tag)-1))
for i,r in enumerate(records):
 r['split']='train' if i<int(.65*len(records)) else 'validation' if i<int(.8*len(records)) else 'test'
# Additional provisional labels on older, previously unused reports only.
# Row number in pinned sorted archive, one-based failure class.
groups={1:[27,63,85,223,311,321,349],2:[335],5:[5,13,15,19,51,53,65,125,127,129,209,231,267,273,329,343,345],6:[1,7,17,25,33,37,39,41,43,49,61,67,73,91,93,95,105,107,109,115,119,123,139,141,145,211,215,217,221,237,243,251,253,255,265,271,275,287,303,305,309,323,325,339,347],7:[11,23,31,47,55,57,71,81,97,99,101,121,227,241,257,259,277,289,297,299,301,341],8:[117],9:[9,21,59,77,79,83,89,103,111,113,131,143,233,245,269,285,313,315,319]}
added=[]
for y,indices in groups.items():
 for index in indices:
  t,provider,key,text=rows[index]
  assert t[:10]<'2024-02-12'
  norm=re.sub('[^a-z ]','',text.lower())
  if any(SequenceMatcher(None,norm,n).quick_ratio()>=.89 and SequenceMatcher(None,norm,n).ratio()>=.89 for n in seen):continue
  seen.append(norm)
  added.append(dict(provider=provider,key=key,date=t[:10],text=text,y=y-1,split='train'))
records=sorted(records+added,key=lambda x:x['date'])
assert len(records)==352
extra_rows=[]
for r in longer:
 norm=re.sub('[^a-z ]','',r['text'].lower())
 if any(SequenceMatcher(None,norm,n).quick_ratio()>=.8 and SequenceMatcher(None,norm,n).ratio()>=.8 for n in seen):continue
 seen.append(norm)
 extra_rows.append(r)
save(tmp/'longer.json',extra_rows)
# Additional audit frozen after development. Indices refer to descending dates.
prior=[r['text'].lower() for r in records]
audit=[]
for f in sorted(z.namelist()):
 if '/datasets/' not in f or not f.endswith('json'):continue
 for k,row in json.loads(z.read(f)).items():
  t=' '.join(str(row.get('root_cause') or '').split())
  if row['start_time'][:10]<'2024-06-20' or not 32<=len(t)<=350 or 'http' in t:continue
  if any(SequenceMatcher(None,t.lower(),v).quick_ratio()>=.78 and SequenceMatcher(None,t.lower(),v).ratio()>=.78 for v in prior):continue
  prior.append(t.lower())
  audit.append(dict(key=k,date=row['start_time'][:10],text=t))
audit.sort(key=lambda r:r['date'],reverse=True)
tags=[6,5,5,5,5,9,6,5,7,7,6,5,7,9,5,6,9,None,6,9,5,6,6,5,6,6,1,5,6,7,9,5,6,6,9,9,7,None,1,7,7,6,5,6,9]
assert len(tags)==len(audit)
audit=[dict(r,y=y-1) for r,y in zip(audit,tags) if y]
save(tmp/'audit.json',audit)
save(home/'audit-labels.json',[{k:v for k,v in r.items() if k!='text'} for r in audit])
save(tmp/'cloud.json',records)
save(home/'annotations.json',[{k:v for k,v in r.items() if k!='text'} for r in records])
for split in ('train','validation','test'):
 print(split,collections.Counter(r['y']+1 for r in records if r['split']==split))
z=load('NAB','ea702d75cc2258d9d7dd35ca8e5e2539d71f3140')
root=z.namelist()[0]
(home.parent/'docs'/'NAB-LICENSE.txt').write_bytes(z.read(root+'LICENSE.txt'))
w=json.loads(z.read(root+'labels/combined_windows.json'))
series=[]
for i,name in enumerate(sorted(k for k in w if k.startswith('realAWSCloudwatch/'))):
 data=list(csv.DictReader(io.StringIO(z.read(root+'data/'+name).decode())))
 times=[datetime.fromisoformat(r['timestamp']) for r in data]
 values=[float(r['value']) for r in data]
 assert all(b>=a for a,b in zip(times,times[1:]))
 intervals=[]
 for a,b in w[name]:
  valid=[j for j,t in enumerate(times) if datetime.fromisoformat(a)<=t<=datetime.fromisoformat(b)]
  intervals.append([min(valid),max(valid)])
 split='test' if i in (0,5,10,15) else 'validation' if i in (2,7,12) else 'train'
 series.append(dict(id=name.split('/')[-1][:-4],split=split,windows=intervals,values=values,times=[t.isoformat() for t in times]))
save(tmp/'series.json',series)
print(len(series),sum(len(s['values']) for s in series))
# These other benchmark families are used for evaluation only.
external=[]
for name in sorted(w):
 group=name.split('/')[0]
 if group not in ['realTraffic','realAdExchange','realKnownCause','realTweets']:continue
 data=list(csv.DictReader(io.StringIO(z.read(root+'data/'+name).decode())))
 data.sort(key=lambda row:datetime.fromisoformat(row['timestamp']))
 times=[datetime.fromisoformat(r['timestamp']) for r in data]
 assert all(a<=b for a,b in zip(times,times[1:]))
 intervals=[]
 for left,right in w[name]:
  a,b=datetime.fromisoformat(left),datetime.fromisoformat(right)
  matches=[j for j,t in enumerate(times) if a<=t<=b]
  intervals.append([min(matches),max(matches)])
 external.append(dict(group=group,id=name.split('/')[-1][:-4],values=[float(r['value']) for r in data],windows=intervals))
save(tmp/'external.json',external)
