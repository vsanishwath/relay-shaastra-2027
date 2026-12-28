// Validation-only choice of an alert policy. Keep all test windows outside fit().
const fs=require('node:fs'),path=require('node:path')
const {features,predict}=require('../src/telemetry')
const previous=require('./detector.json'),report=require('./detector-report.json')
const base={...previous,policy:null,threshold:previous.originalThreshold??previous.threshold}
const dir=process.argv[2]
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n+'.json')))
const series=read('series')
function cache(s){
 const data=[]
 for(let i=96;i<s.values.length;i++){
  const x=features(s.values,i)
  data.push([predict(x,base),x[14]])
 }
 return {...s,data}
}
function measure(rows,score,threshold){
 let hits=0,windows=0,falseAlarms=0,points=0
 const bySeries=rows.map(s=>{
  const matched=new Set(),alerts=[]
  let last=-Infinity
  s.data.forEach(([p,z],j)=>{
   const i=j+96
   if(i-last<72||score(p,z)<threshold)return
   alerts.push(i);last=i
   const k=s.windows.findIndex(([l,h],k)=>!matched.has(k)&&i>=l&&i<=h)
   if(k>=0)matched.add(k)
  })
  hits+=matched.size;windows+=s.windows.length;falseAlarms+=alerts.length-matched.size;points+=s.values.length
  return {id:s.id,hits:matched.size,windows:s.windows.length,alerts}
 })
 return {points,hits,windows,falseAlarms,precision:hits/Math.max(1,hits+falseAlarms),recall:hits/windows,f1:2*hits/(windows+hits+falseAlarms),f2:5*hits/(4*windows+hits+falseAlarms),threshold,bySeries}
}
function scoreFor({weight,k}){return (p,z)=>weight*p+(1-weight)*z/(z+k)}
function fit(rows){
 const scores=[]
 for(const k of [2,4,8,16])for(const weight of [.2,.35,.5,.65,.8]){
  const score=scoreFor({weight,k})
  const dist=rows.flatMap(s=>s.data.map(a=>score(...a))).sort((a,b)=>b-a)
  for(let i=0;i<300;i+=2){
   const {bySeries,...m}=measure(rows,score,dist[i])
   scores.push({weight,k,...m})
  }
 }
 scores.sort((a,b)=>b.f2-a.f2||b.f1-a.f1||b.threshold-a.threshold)
 return {trials:scores.length,best:scores[0]}
}
const validation=series.filter(s=>s.split==='validation').map(cache)
const selected=fit(validation)
console.log('Locked validation policy',selected)
const {weight,k,threshold}=selected.best
const score=scoreFor(selected.best)
const both=rows=>({original:measure(rows,p=>p,base.threshold),hybrid:measure(rows,score,threshold),rolling:measure(rows,(_,z)=>z,report.baseline.threshold)})
const test=series.filter(s=>s.split==='test').map(cache)
const comparison=both(test)
const external={}
for(const group of ['realKnownCause','realTraffic','realAdExchange','realTweets']){
 const data=read('external').filter(s=>s.group===group).map(cache)
 external[group]=both(data)
}
const model={...base,adaptive:false,cooldown:72,name:'Extra Trees + deviation',policy:{weight,k},originalThreshold:base.threshold,threshold}
const results={...report,name:model.name,calibration:selected,comparison,external,test:comparison.hybrid}
for(const [label,r] of Object.entries({AWS:comparison,...external}))console.log(label,Object.values(r).map(x=>[x.hits,x.windows,x.falseAlarms,x.f1.toFixed(3)]))
fs.writeFileSync('ml/detector.json',JSON.stringify(model))
fs.writeFileSync('ml/detector-report.json',JSON.stringify(results))
