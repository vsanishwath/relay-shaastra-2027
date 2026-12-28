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
for(const split of [stats.audit,stats.airflow.test,stats.real.test]){
 assert.equal(split.correct,split.matrix.reduce((a,r,i)=>a+r[i],0))
 assert.equal(split.count,split.matrix.flat().reduce((a,b)=>a+b))
}
const router=require('../ml/router'),{classify}=require('../src/predict')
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
const b=require('../examples/INC-1048.json'),original=JSON.stringify(b),p=investigate(b)
assert.equal(p.stability.retained,3)
assert.equal(simulate(b,['change']).recommendation.target,null)
assert.equal(simulate(b,p.stability.firstBreak).domain,'Undetermined')
assert.equal(JSON.stringify(b),original)
assert.equal(p.usage.toolCalls,p.usage.baseReads+1+p.usage.replayReads)
assert(p.trace.at(-1).stage==='Review')
console.log('Passed chronology, history split, model/stream parity, prefix invariance, event scoring, evidence tests and read accounting.')
