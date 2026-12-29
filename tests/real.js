const assert=require('node:assert/strict'),{investigate,simulate}=require('../src/engine')
const data=require('../ml/replay'),report=require('../ml/detector-report'),model=require('../ml/detector')
const {scan,probe,predict,features}=require('../src/telemetry'),monitor=require('../src/monitor')
const ann=require('../ml/annotations'),history=require('../ml/history'),stats=require('../ml/scorecard')
const n=split=>ann.filter(a=>a.split===split)
assert.deepEqual([n('train').length,n('validation').length,n('test').length],[265,37,50])
assert.deepEqual(history.map(r=>r.key),n('train').map(r=>r.key))
assert(n('train').at(-1).date<n('validation')[0].date&&n('validation').at(-1).date<n('test')[0].date)
assert.equal(stats.real.test.correct,stats.real.test.matrix.reduce((a,r,i)=>a+r[i],0))
assert.equal(data.length,4)
let hits=0,falseAlarms=0
for(const s of data){
 const signal=scan(s.values,model)
 const x=features(s.values,200)
 const forest=predict(x,{...model,policy:null})
 assert.equal(predict(x,model),model.policy.weight*forest+(1-model.policy.weight)*x[14]/(x[14]+model.policy.k))
 assert.deepEqual(signal.watch,report.comparison.adaptive.bySeries.find(r=>r.id===s.id).alerts)
 assert.deepEqual(signal.watch,scan(s.values,{...model,priority:false}).alerts)
 assert(signal.alerts.every(i=>i>=288&&['Rare jump','Range breakout','Novel level','Sustained shift'].includes(signal.reasons[i])))
 const expected=report.test.bySeries.find(r=>r.id===s.id)
 assert.deepEqual(signal.alerts,expected.alerts)
 const matched=new Set(),detect=monitor(),stream=[]
 for(const [i,value] of s.values.entries()){
  const event=detect({time:s.times[i]+'Z',component:'sample',metric:s.id,value,source:'metric',state:'info',message:'reading'})
  if(event.state==='error')stream.push(i)
 }
 assert.deepEqual(signal.alerts,stream)
 const prefix=scan(s.values.slice(0,1500),model)
 assert.deepEqual(prefix.scores,signal.scores.slice(0,1500))
 for(const i of signal.alerts){
  assert.equal(probe(s.values,i,model).observed,signal.scores[i])
  const j=s.windows.findIndex(([a,b],k)=>a<=i&&b>=i&&!matched.has(k))
  if(j<0)falseAlarms++
  else{matched.add(j);hits++}
 }
}
assert.equal(hits,report.test.hits);assert.equal(falseAlarms,report.test.falseAlarms)
assert.equal(model.threshold,report.test.threshold)
assert.equal(report.comparison.hybrid.threshold,report.calibration.best.threshold)
const keys=new Set(ann.map(x=>x.key))
assert(require('../ml/audit-labels').every(x=>!keys.has(x.key)))
for(const split of [stats.airflow.later,stats.audit,stats.airflow.test,stats.real.test]){
 assert.equal(split.correct,split.matrix.reduce((a,r,i)=>a+r[i],0))
 assert.equal(split.count,split.matrix.flat().reduce((a,b)=>a+b))
}
const router=require('../ml/router'),{classify}=require('../src/predict')
const extra=require('../ml/airflow-extra')
const ids=new Set(require('../ml/airflow').map(r=>r.id))
assert(extra.every(r=>!ids.has(r.id)))
const later=extra.filter(r=>r.split==='audit')
assert.equal(later.filter(r=>classify(r.terms.join(' '),router)[0].i===r.y).length,stats.airflow.later.correct)
const air=require('../ml/airflow').filter(x=>x.split==='test')
assert.equal(air.filter(r=>classify(r.terms.join(' '),router)[0].i===r.y).length,stats.airflow.test.correct)
let series=0,points=0
for(const group of Object.values(report.external)){
 series+=group.hybrid.bySeries.length
 points+=group.hybrid.points
 for(const {bySeries,hits,windows,falseAlarms,f1} of Object.values(group)){
  assert.equal(hits,bySeries.reduce((n,r)=>n+r.hits,0))
  assert.equal(windows,bySeries.reduce((n,r)=>n+r.windows,0))
  assert.equal(hits+falseAlarms,bySeries.reduce((n,r)=>n+r.alerts.length,0))
  assert.equal(f1,2*hits/(windows+hits+falseAlarms))
 }
}
assert.deepEqual([series,points],[30,253466])
// Pin the public comparison, including misses and Watch coverage.
const totals=key=>Object.values(report.external).reduce(([h,n,f],g)=>
 [h+g[key].hits,n+g[key].windows,f+g[key].falseAlarms],[0,0,0])
assert.deepEqual(totals('priority'),[50,80,33])
assert.deepEqual(totals('strict'),[44,80,16])
const added=require('../ml/apache')
const known=new Set([...require('../ml/airflow'),...extra].map(r=>r.id))
assert(added.filter(x=>x.repo==='airflow').every(x=>!known.has(x.id)))
const future=added.filter(r=>r.split==='future')
assert.equal(future.filter(r=>classify(r.terms.join(' '),router)[0].i===r.y).length,stats.airflow.future.correct)
assert.equal(stats.samples,stats.airflow.train+stats.beam+stats.duckdb+stats.reviewed+stats.weak+180+265+stats.platforms.train)
{
const platform=require('../ml/platforms'),audit=platform.filter(x=>x.split==='audit')
const oldIssues=[...require('../ml/airflow'),...extra,...added,...require('../ml/duckdb').map(x=>({...x,repo:'duckdb/duckdb'}))]
const issueKey=x=>(x.repo?.includes('/')?x.repo:'apache/'+(x.repo||'airflow'))+'#'+x.id
const ids=new Set(oldIssues.map(issueKey)),termsSeen=new Set(oldIssues.map(x=>[...x.terms].sort().join(' ')))
for(const x of platform){
 const key=issueKey(x),tokens=[...x.terms].sort().join(' ')
 assert(!ids.has(key)&&!termsSeen.has(tokens),key)
 ids.add(key)
 termsSeen.add(tokens)
 assert.equal(x.date.slice(0,4),x.split==='train'?'2021':'2025')
}
assert.deepEqual([platform.length-audit.length,audit.length],[113,55])
const matrix=Array.from({length:9},()=>Array(9).fill(0))
for(const x of audit)matrix[x.y][classify(x.terms.join(' '),router)[0].i]++
assert.deepEqual(matrix,stats.platforms.audit.matrix)
const groups=[stats.real.test,stats.audit,stats.airflow.test,stats.airflow.later,stats.airflow.future]
assert.deepEqual(stats.pooled.matrix,matrix.map((row,i)=>row.map((_,j)=>groups.reduce((n,g)=>n+g.matrix[i][j],0))))
for(const m of [stats.pooled,stats.platforms.audit]){
 assert.equal(m.correct,m.matrix.reduce((n,r,i)=>n+r[i],0))
 assert.equal(m.count,m.matrix.flat().reduce((a,b)=>a+b))
}
assert.equal(stats.pooled.count,154)
}
assert.deepEqual(totals('adaptive'),[72,80,487])
// Check the bounded live buffer across evictions. A repeated pulse must
// still be compared with the same past as a full offline replay.
const long=Array.from({length:33000},(_,i)=>i===32900?150:20+Math.sin(i/17))
const detector=monitor(),actual=[]
long.forEach((value,i)=>{
 const event=detector({source:'metric',value,time:new Date(1700000000000+i*1000).toISOString(),metric:'quantity',component:'new',message:'count',state:'info'})
 if(event.state==='error')actual.push(i)
})
assert(actual.includes(32900))
assert.deepEqual(actual,scan(long,model).alerts)
const tight=monitor(true),urgent=[]
long.forEach((value,i)=>{
 const event=tight({source:'metric',value,time:new Date(1700000000000+i*1000).toISOString(),metric:'quantity',component:'new',message:'count',state:'info'})
 if(event.state==='error')urgent.push(i)
})
assert.deepEqual(urgent,scan(long,{...model,strict:true}).alerts)
const b=require('../examples/INC-1048.json'),original=JSON.stringify(b),p=investigate(b)
assert.equal(p.stability.retained,3)
assert.equal(simulate(b,['change']).recommendation.target,null)
assert.equal(simulate(b,p.stability.firstBreak).domain,'Undetermined')
assert.equal(JSON.stringify(b),original)
assert.equal(p.usage.toolCalls,p.usage.baseReads+1+p.usage.replayReads)
assert(p.trace.at(-1).stage==='Review')
console.log('Passed chronology, history split, model/stream parity, prefix invariance, event scoring, evidence tests and read accounting.')
