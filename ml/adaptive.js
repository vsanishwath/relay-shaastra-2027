// Frozen engineering policy. These benchmarks were observed during development.
const fs=require('node:fs'),path=require('node:path'),{scan}=require('../src/telemetry')
const report=require('./detector-report.json')
const model={...require('./detector.json'),name:'Adaptive forest',adaptive:true,cooldown:120,threshold:.67}
const read=file=>JSON.parse(fs.readFileSync(path.join(process.argv[2],file+'.json')))
const series=read('series'),external=read('external')
function measure(rows){
 let hits=0,windows=0,falseAlarms=0,points=0
 const bySeries=rows.map(({id,values,windows:labels})=>{
  const {alerts}=scan(values,model),seen=new Set()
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
report.adaptiveValidation=measure(series.filter(s=>s.split==='validation'))
report.test=report.comparison.adaptive=measure(series.filter(s=>s.split==='test'))
for(const [name,r] of Object.entries(report.external))r.adaptive=measure(external.filter(s=>s.group===name))
for(const r of [report.adaptiveValidation,report.test,...Object.values(report.external).map(g=>g.adaptive)])console.log(r.hits,r.windows,r.falseAlarms,r.f1)
fs.writeFileSync('ml/detector.json',JSON.stringify(model))
fs.writeFileSync('ml/detector-report.json',JSON.stringify(report))
