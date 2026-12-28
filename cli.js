// Batch input from file or stdin, with exclusive output creation.
const fs=require('node:fs'),path=require('node:path')
const {investigate}=require('./src/engine')
const [file,out]=process.argv.slice(2)
if(!file){console.error('node cli.js <input.json or -> [new output directory]');process.exit(1)}
const buf=fs.readFileSync(file==='-'?0:file)
if(buf.length>2000000)throw Error('Input exceeds 2 MB')
let b
try{b=JSON.parse(buf.toString('utf8'))}catch{throw Error('Input must be a JSON object')}
const p=investigate(b)
if(!out)console.log(JSON.stringify(p,null,2))
else{
 fs.mkdirSync(out)
 const write=(name,data)=>fs.writeFileSync(path.join(out,name),typeof data==='string'?data:JSON.stringify(data,null,2),{flag:'wx'})
 write('package.json',p);write('trace.json',p.trace)
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const links=ids=>ids.map(r=>'<a class="ref" href="#'+r+'">'+r+'</a>').join(' ')
 const {diagnosis:d,signal:s,recommendation:r,lineage:l}=p
 const block=(title,body)=>'<section class="panel detail"><h3>'+title+'</h3>'+body+'</section>'
 const row=(k,v)=>'<div class="entry"><b>'+k+'</b><div>'+v+'</div></div>'
 const code=obj=>'<pre>'+esc(JSON.stringify(obj,null,2))+'</pre>'
 const html='<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relay · '+esc(p.id)+'</title><style>'+fs.readFileSync(path.join(__dirname,'src/style.css'),'utf8')+'</style><main class="space wrap">'+
 '<div class="eyebrow">Relay · '+esc(p.id)+' · Pending review</div><h2>'+esc(p.title)+'</h2><b>'+p.severity+' · '+p.detected+'</b> · '+esc(p.severityWhy)+links(['S1','G1'])+
 block(esc(p.domain)+' · '+d.confidence+' confidence','<p>'+esc(d.component)+'</p>'+d.cause.map(c=>esc(c.text)+links([c.ref])).join(' ')+'<p>'+esc(d.missing.join(' / '))+'</p><b>'+r.status+'</b><p>'+esc(r.proposal)+links(r.refs)+'</p><code>'+esc(r.target)+'</code>')+
 block('Investigation',row('Initial classifier margin',code(p.routing||null))+row('First failure',p.firstAffected?esc(p.firstAffected.node)+links([p.firstAffected.ref]):'Unknown')+row('Signals',links(p.groupedAlerts))+row('Observed path',l.chain.map(c=>esc(c.node)+links(c.refs)).join(' → '))+row('At risk',esc(l.downstream.join(', ')))+d.hypotheses.map(h=>row(esc(h.name),h.status+' · '+h.check.join(', ')+links(h.refs))).join(''))+
 block('Remediation review',row('Disposition',esc(r.disposition))+row('Risk level',esc(r.riskLevel))+row('Prior value for comparison',code(r.preview))+row('Impact',code(r.impact))+row('Validation criteria',code(r.validationCriteria))+row('Stop condition',esc(r.stopCondition))+row('Aggregate checks',code(r.replay))+row('Review policy',code(r.reviewChecks)))+
 block('Engineer review',row('Risk',esc(r.risk))+row('Validation',esc(r.validation))+row('Rollback',esc(r.rollback))+row('Decision','Pending. Approve, reject or request more investigation in the workspace. No change is applied.'))+
 block('Evidence',esc(p.flags.join(' / '))+[s,{ref:'G1',edges:l.edges},...p.evidence].map(e=>'<details id="'+e.ref+'"><summary>'+e.ref+' · '+esc(e.message||'Dependency graph')+'</summary>'+code(e)+'</details>').join(''))+
 block('Evidence sensitivity',code(p.stability)+code(p.precedents))+
 block('Trace and usage',code(p.usage)+p.trace.map(t=>row(t.stage,esc(t.action)+links(t.refs))).join(''))+'</main></html>'
 write('review.html',html)
 console.log(p.id,p.domain,p.usage)
}
