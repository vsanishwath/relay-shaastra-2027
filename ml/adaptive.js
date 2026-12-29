// Frozen engineering policy. These benchmarks were observed during development.
const fs=require('node:fs'),path=require('node:path'),{scan}=require('../src/telemetry')
const report=require('./detector-report.json')
const model={...require('./detector.json'),name:'Priority forest',priority:true,adaptive:true,cooldown:120,threshold:.67}
const read=file=>JSON.parse(fs.readFileSync(path.join(process.argv[2],file+'.json')))
const series=read('series'),external=read('external')
function measure(rows,key){
 let hits=0,windows=0,falseAlarms=0,points=0
 const bySeries=rows.map(({id,values,windows:labels})=>{
  const {alerts}=scan(values,{...model,priority:key!=='adaptive',strict:key==='strict'}),seen=new Set()
  for(const i of alerts){
   const j=labels.findIndex(([a,b],k)=>a<=i&&i<=b&&!seen.has(k))
   if(j>=0)seen.add(j)
  }
  hits+=seen.size;windows+=labels.length;points+=values.length;falseAlarms+=alerts.length-seen.size
  return {id,hits:seen.size,windows:labels.length,alerts}
 })
 return {points,hits,windows,falseAlarms,precision:hits/Math.max(1,hits+falseAlarms),recall:hits/windows,f1:2*hits/(windows+hits+falseAlarms),threshold:model.threshold,bySeries}
}
report.name=model.name
for(const key of ['adaptive','priority','strict']){
 report[key+'Validation']=measure(series.filter(s=>s.split==='validation'),key)
 report.comparison[key]=measure(series.filter(s=>s.split==='test'),key)
 for(const [name,r] of Object.entries(report.external))r[key]=measure(external.filter(s=>s.group===name),key)
}
report.test=report.comparison.priority
for(const r of [report.priorityValidation,report.test,...Object.values(report.external).map(g=>g.priority)])console.log(r.hits,r.windows,r.falseAlarms,r.f1)
fs.writeFileSync('ml/detector.json',JSON.stringify(model))
fs.writeFileSync('ml/detector-report.json',JSON.stringify(report))
