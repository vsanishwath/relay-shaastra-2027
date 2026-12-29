const desk=require('./desk')
let scope=-1
const feed=require('./feed')
const localRuns=new Set(),contractLab=require('./contract')
const round=require('./round')
const lab=require('./lab'),detReport=require('../ml/detector-report.json')
const {investigate,decide,simulate}=require('./engine'),books=require('./books'),art=require('./art'),metrics=require('../ml/scorecard.json')
const $=id=>document.getElementById(id),app=$('app'),modal=$('modal')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const paths={
 book:'M12 6Q6 2 2 5V20Q6 17 12 20Q18 17 22 20V5Q18 2 12 6V20',alert:'M12 3L2 21H22L12 3ZM12 10V14M12 17V17.2',chart:'M3 3V21H21M8 15V11M13 15V6M18 15V9',
 panel:'M3 4h18v16H3z M9 4v16', play:'M6 4l13 8-13 8z', upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',search:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',chev:'M9 6l6 6-6 6',
 pulse:'M1 12h5l4-9 4 18 4-9h5',data:'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 1 0 18 0V6m0 6a9 3 0 0 1-18 0',cloud:'M6 18h12a4 4 0 0 0 0-8 6 6 0 0 0-12 0 4 4 0 0 0 0 8z',
 code:'M7 7l-5 5 5 5m10-10 5 5-5 5m-4-13-3 16',box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10',lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4m-4 4v3',
 network:'M3 3h7v7H3zM14 14h7v7h-7zM10 6h7v8m-3 4H6v-8',check:'M20 5 9 17l-5-5',shield:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6',down:'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l4 2'}
const icon=k=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const logo='<a href="#home" class="logo"><svg viewBox="0 0 36 36" aria-hidden="true"><path fill="#0aa582" d="M1 10 18 1l17 9-17 9z"/><path fill="#057962" d="m1 17 5-3 12 6.4L30 14l5 3-17 9z"/><path fill="#083f36" d="m1 24 5-3 12 6.4L30 21l5 3-17 9z"/></svg>Relay</a>'
const btn=(label,action,ic='',cl='')=>'<button class="btn '+cl+'" data-do="'+action+'">'+(ic?icon(ic):'')+label+'</button>'
const link=(label,action)=>'<button class="link" data-do="'+action+'">'+label+'</button>'
function header(){return desk.rail(logo,icon)}
const footer=()=>`<footer class="wrap foot flex split">${logo}<div class="tools">${link('Model report','model')}${link('Docs','docs')}${link('Import JSON','upload')}</div><span>Read-only · Local inference</span></footer>`
const bundles=require('examples'),inputs=bundles.slice(),cases=bundles.map(investigate),synthetic=new Set(bundles.map((_,i)=>i))
let current,expanded=false,filter='',query='',active=0
function library(){
 return `<section class="panel" id="library"><div class="flex split libhead"><div class="flex"><h2>Incident queue</h2><span class="tag">${cases.length===bundles.length?'Demo data':'Demo & session'}</span></div><div class="tools"><label class="search">${icon('search')}<input aria-label="Search incidents" placeholder="Search incidents" id="search" value="${esc(query)}"></label><select id="filter" aria-label="Severity"><option value="">All severities</option>${[1,2,3,4].map(i=>'<option '+(filter==='SEV '+i?'selected':'')+'>SEV '+i+'</option>').join('')}</select></div></div><div class="row head"><span>Incident</span><span>Failure domain</span><span>Severity</span><span>Confidence</span><span></span></div><div id="rows"></div></section>`
}
function rows(){
 const all=cases.map((p,i)=>({p,i})).filter(({p})=>desk.inScope(p,scope)&&(!filter||p.severity===filter)&&[p.title,p.id,p.domain,p.signal.component,p.diagnosis.component].join(' ').toLowerCase().includes(query.toLowerCase()))
 const show=expanded?all:all.slice(0,4)
 $('rows').innerHTML=show.map(({p,i})=>{
   let k=books.findIndex(b=>b.name===p.domain),color=['blue','green','violet','blue','orange','orange','violet','green','blue'][k]||'green',ic=['network','data','code','cloud','lock','box','pulse','data','code'][k]||'pulse'
   const conf=p.diagnosis.confidence
   return `<button class="row" data-do="open:${i}"><span class="flex"><span class="box ${color}">${icon(ic)}</span><span><b>${esc(p.title)}</b><small>${esc(p.id)} · ${localRuns.has(i)?'Lab · ':synthetic.has(i)?'':p.telemetry?'AWS · ':'Local · '}${esc(p.signal.component)}</small></span></span><span>${esc(p.domain)}</span><span class="tag ${['','red','orange','blue','green'][p.severity.slice(-1)]}">${p.severity}</span><span><span class="bars ${conf.toLowerCase()}"><i></i><i></i><i></i></span>${conf}</span>${icon('chev')}</button>`
 }).join('')+`<div class="bottom flex split"><span>${show.length} of ${all.length} incidents</span>${!all.length?link('Clear filters','reset'):all.length>4?link(expanded?'Show fewer':'View all incidents','expand'):''}</div>`
}
function home(workspace){
 app.innerHTML=header()+'<main class="wrap desk"><div class="deskhead"><div><div class="lens">Incident intelligence</div><h1>'+(workspace?'All incidents':'Operations overview')+'</h1></div><div class="tools">'+btn('Import bundle','upload','upload')+'<a class="btn primary" href="#stream">'+icon('pulse')+' Incident stream</a></div></div>'+desk.counts(cases,icon,scope)+(workspace?'':desk.overview(icon,esc,cases[0]))+library()+'</main>'+footer()
 if($('preview'))$('preview').onchange=e=>$('previewBody').innerHTML=desk.chart(+e.target.value)
 rows();$('search').oninput=e=>{query=e.target.value;rows()};$('filter').onchange=e=>{filter=e.target.value;rows()}
}
const refs=ids=>ids.map(r=>'<button class="ref" data-do="ref:'+r+'">'+r+'</button>').join(' ')
const li=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'
const entry=(a,b,id='')=>'<div class="entry" id="'+id+'"><div>'+a+'</div><div>'+b+'</div></div>'
const sections=['Investigation','Evidence','Remediation','Agent trace','Evidence stress test']
function detail(p,i,staticView=false){
 const {lineage:l,signal:s,diagnosis:d,recommendation:r,usage:u}=p
 if(i===4)return sensitivity(p)
 if(i===0)return `<h3>Dependency path ${refs(['G1'])}</h3><div class="track">${l.chain.map(c=>'<div class="node"><b>'+esc(c.node)+'</b><br>'+refs(c.refs)+'</div>').join(icon('chev'))}</div><p>First observed failure · ${p.firstAffected?esc(p.firstAffected.node)+refs([p.firstAffected.ref]):'No failing component confirmed'}</p><p>Downstream at risk · ${esc(l.downstream.join(', ')||'No known dependencies')}</p><p>Grouped signals ${refs(p.groupedAlerts)}</p><div class="proof"><div class="tools split"><div><b>Evidence stress test</b><p class="toolnote">${p.stability.singles?p.stability.retained+' of '+p.stability.singles+' single-source removals kept the diagnosis.':'Check what evidence is missing.'}</p></div>${btn('Test evidence','proof','pulse')}</div></div>${p.routing?.terms.length?'<h4>Why the classifier favored '+esc(p.routing.leader)+' '+refs([p.routing.ref])+'</h4><p>Words in the first error that favored this label over '+esc(p.routing.alternative)+'. Each bar shows relative contribution to the model score.</p><div class="weights">'+p.routing.terms.map(t=>'<div><b>'+esc(t.word)+'</b><span><i style="width:'+Math.max(1,Math.round(100*t.delta/p.routing.terms[0].delta))+'%"></i></span></div>').join('')+'</div><small>These words explain a ranking. The diagnosis requires separate corroboration.</small>':''}<h4>Competing hypotheses</h4>${d.hypotheses.map(h=>entry('<span class="tag '+(h.status==='Supported'?'green':'')+'">'+h.status+'</span>','<b>'+h.name+'</b> '+refs(h.refs)+'<p>Check '+h.check.join(' and ')+' records.</p>')).join('')}${d.missing.length?'<h4>Missing evidence</h4>'+li(d.missing):''}`
 if(i===1)return `<h3>Evidence timeline</h3>${p.telemetry?'<div class="proof"><b>Detector sensitivity · '+esc(p.telemetry.series)+'</b><p>Replacing the observed reading with the trailing median changes the score from '+p.telemetry.score+' to '+p.telemetry.probe.alternative.toFixed(3)+' against a threshold of '+p.telemetry.threshold.toFixed(3)+'. This is a model simulation.</p><a href="#replay" class="link">Return to AWS replay</a></div>':''}<p>All times in UTC. References retain their original row numbers.</p>${entry('<b>S1 · Signal</b>',esc(s.message)+' · '+esc(s.component)+'<p>'+esc(s.time)+' · '+s.impact+' impact · delay '+(s.delay??'unknown')+' min · target '+(s.sla??'unknown')+' min</p>','S1')}${entry('<b>G1 · Lineage</b>',l.edges.map(e=>e.map(esc).join(' → ')).join('<br>')||'No edges supplied','G1')}${p.evidence.map(e=>entry('<b>'+e.ref+' · '+e.source+'</b><br><small>'+e.time.slice(0,10)+'<br>'+e.time.slice(11,19)+'</small>','<b>'+esc(e.component)+'</b> <span class="tag">'+e.state+'</span><p>'+esc(e.message)+'</p>'+(e.path?'<code>'+esc(e.repo)+' / '+esc(e.path)+'</code>':'')+(e.before||e.after?'<pre>Before   '+esc(e.before)+'<br>After    '+esc(e.after)+'</pre>':''),e.ref)).join('')}`
 if(i===2)return round.plan(p,esc,refs,icon,staticView)

 return `<div class="flex split tools"><h3>Investigation trace</h3>${btn('Export trace','trace','down')}</div><p>${u.model} · ${u.kind} · seed ${u.seed} · ${u.toolCalls} local reads · ${u.elapsedMs} ms · 0 LLM tokens · No external calls</p>${p.trace.map(t=>entry('<b>'+t.stage+'</b>',esc(t.action)+' '+refs(t.refs))).join('')}`
}
function gate(p){
 return `<div class="gate flex split"><div><b>${p.review.decision==='Pending'?'Engineer review':esc(p.review.decision)}</b><p class="tiny">${esc(p.review.comment||p.recommendation.reviewChecks.issues[0]||'Decisions are local. No changes are applied.')}</p></div><div class="tools">${p.review.decision==='Pending'?btn('Investigate more','review:More investigation')+btn('Reject','review:Rejected')+(p.recommendation.reviewChecks.canApprove?btn('Approve','review:Approved','check','primary'):'<button class="btn" disabled>Approval on hold</button>'):btn('Start new review','rerun','clock')}</div></div>`
}
function review(p){
 const {diagnosis:d,signal:s,recommendation:r}=p
 app.innerHTML=header()+`<main class="wrap space"><div class="flex split tools"><div class="tools">${link('Incident library','workspace')} / <code>${esc(p.id)}</code><span class="tag">${localRuns.has(current)?'Contract lab · simulated':synthetic.has(current)?'Synthetic demo':p.telemetry?'AWS replay':p.intake||'Local import'}</span></div><div class="tools">${btn('Export JSON','export','down')}${btn('Save report','report','down')}</div></div><h2>${esc(p.title)}</h2><div class="tools"><span class="tag ${p.severity==='SEV 1'?'red':'orange'}">${p.severity}</span><b>${p.detected}</b><span class="tiny">${esc(p.severityWhy)} ${refs(['S1','G1'])}</span></div>${localRuns.has(current)?'<div class="labnotice">Local simulation · counts and totals computed from your quantities in hundredths. Timing is illustrative. '+link('Run again','contract')+'</div>':''}${p.flags.length?'<div class="warning">'+p.flags.map(esc).join('<br>')+'</div>':''}<section class="panel casecard"><div class="summary"><div><div class="eyebrow">Diagnosis <span class="tag ${d.confidence==='Low'?'orange':'green'}">${d.confidence} confidence</span></div><h3>${esc(p.domain)}${d.component?' · '+esc(d.component):''}</h3><p>${d.cause.map(c=>esc(c.text)+' '+refs([c.ref])).join(' ')||esc(d.missing[0])+' needed.'}</p><div class="tiny">Signal at ${esc(s.component)}${s.delay==null?'':' · '+s.delay+' min lag'} ${refs(['S1'])}</div><button class="lablink" data-do="proof">${icon('pulse')} Stress-test evidence</button></div><div><div class="eyebrow">${r.status}</div><h3>Recommended action</h3><p>${esc(r.proposal)} ${refs(r.refs)}</p><code>${esc(r.target||'No verified change target')}</code><br><button class="planlink" data-do="plan">${icon('shield')} Review plan · ${r.riskLevel} risk · ${r.replay.state==='Unavailable'?'No replay':'Replay '+r.replay.state.toLowerCase()} ${icon('chev')}</button></div></div>${gate(p)}</section><section class="panel" id="details"><div class="tabs">${sections.map((x,i)=>'<button class="tab '+(i===active?'active':'')+'" data-do="tab:'+i+'">'+x+(i===1?' ('+p.evidence.length+')':'')+'</button>').join('')}</div><div class="detail" id="detail">${detail(p,active)}</div></section></main>`+footer()
}
function pop(title,body){
 modal.innerHTML='<div class="flex split"><h3>'+title+'</h3><button class="close" aria-label="Close" data-do="close">×</button></div>'+body
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function save(obj,name,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([typeof obj==='string'?obj:JSON.stringify(obj,null,2)],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function report(p){
 const top=document.querySelector('main').cloneNode(true)
 top.querySelector('#details').remove();top.firstElementChild.remove()
 top.querySelectorAll('button:not(.ref)').forEach(b=>b.remove())
 let html=top.outerHTML+sections.map((t,i)=>'<section class="wrap space detail"><h2>'+t+'</h2>'+(i===4?sensitivity(p,false):detail(p,i,true))+'</section>').join('')
 const template=document.createElement('template');template.innerHTML=html
 template.content.querySelectorAll('.ref').forEach(b=>{let a=document.createElement('a');a.href='#'+b.textContent;a.className='ref';a.textContent=b.textContent;b.replaceWith(a)})
 template.content.querySelectorAll('button').forEach(b=>b.remove())
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relay review</title><style>'+document.querySelector('style').textContent+'</style><body><main class="wrap"><h2>Relay · '+esc(p.id)+'</h2><p>'+esc(p.review.at)+'</p></main>'+template.innerHTML+'</body></html>'
}
function go(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
function route(){
 const hash=location.hash.slice(1),idx=/^case-\d+$/.test(hash)?Number(hash.slice(5)):-1
 modal.close();lab.cancel();feed.stop()
 if(hash==='stream'){
  current=null;app.innerHTML=header()+'<main class="wrap space" id="feed"></main>'+footer();window.scrollTo(0,0)
  feed.mount({host:$('feed'),bundle:bundles[0],esc,add:(b,p,mode)=>{if(mode==='Synthetic replay')synthetic.add(cases.length);inputs.push(b);cases.push({...p,intake:mode});return cases.length-1}});return
 }
 if(hash==='replay'){
   current=null
   app.innerHTML=header()+'<main class="wrap space" id="lab"></main>'+footer()
   lab.mount((bundle,telemetry)=>{inputs.push(bundle);cases.push({...investigate(bundle),telemetry});go('case-'+(cases.length-1))})
   window.scrollTo({top:0,behavior:'instant'});return
 }
 if(cases[idx]){current=idx;active=0;review(cases[idx])}
 else {current=null;scope=-1;query=filter='';expanded=hash==='workspace';home(expanded)}
 if(hash==='library')$(hash).scrollIntoView()
 else window.scrollTo({top:0,behavior:'instant'})
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const [action,v]=b.dataset.do.split(':'),p=cases[current]
 if(action==='contract')pop('Contract lab','<p>A local shipment reader expects whole units. Its producer now sends text. Test a conversion that accepts only whole numbers and compare the batch totals.</p><label for="units">Shipment quantities · use synthetic values only</label><input id="units" maxlength="500" value="10, 12, 7, 4, 8, 6.5, 9, 3"><p id="laberror" role="alert"></p><div class="tools">'+btn('Run investigation','runLab','play','primary')+btn('Whole numbers only','whole')+'</div><p class="tiny">The lab groups inputs in fours. Control totals use hundredths. Timestamps and a five-minute recovery delay are simulated. All comparisons run locally.</p>')
 if(action==='whole')$('units').value='10, 12, 7, 4, 8, 6, 9, 3'
 if(action==='runLab'){
  try{
   const bundle=contractLab($('units').value),result=investigate(bundle)
   result.fixture='Contract lab · synthetic values, control totals in hundredths, simulated timestamps and five-minute processing delay';localRuns.add(cases.length);inputs.push(bundle);cases.push(result);modal.close();go('case-'+(cases.length-1))
  }catch(err){$('laberror').textContent=err.message}
 }
 if(action==='scope'){
  scope=scope===+v?-1:+v
  query=filter='';expanded=true
  document.querySelector('.overview').outerHTML=desk.counts(cases,icon,scope)
  $('search').value=$('filter').value='';rows();$('library').scrollIntoView({block:'nearest'})
 }
 if(action==='deep'){lab.select(...v.split(',').map(Number));go('replay')}
 if(action==='open')go('case-'+v)
 if(action==='workspace'){scope=-1;query=filter='';expanded=true;go('workspace')}
 if(action==='close')modal.close()
 if(action==='reset'){scope=-1;document.querySelector('.overview').outerHTML=desk.counts(cases,icon,scope);query=filter='';$('filter').value=$('search').value='';rows()}
 if(action==='expand'){expanded=!expanded;rows()}
 if(action==='upload')pop('Import incident bundle','<p>Choose a de-identified JSON file up to 2 MB. Analysis stays in this tab. Download an example to see the expected fields.</p><div class="tools">'+btn('Choose JSON','choose','upload','primary')+btn('Download example','example','down')+'</div><p>'+link('View input format','docs')+'</p>')
 if(action==='example')save(bundles[0],'relay-example.json')
 if(action==='choose')$('file').click()
 if(action==='docs')pop('Operator guide','<div class="guideart">'+require('workflow')+'</div><h4>Choose an alert policy</h4><p>Live metrics default to Priority. Compare it with Strict and Watch in AWS replay. If missing an incident would be costly, keep independent SLA checks and examine lower-scoring signals.</p><div class="guideart">'+require('policies')+'</div><h4>Trace the cause</h4><p>Try the AWS replay, then select a model alert for investigation. In the billing demo, open Stress-test evidence and hide change history and logs to see the diagnosis change.</p><p>Select an incident or import one JSON object. The agent reads a snapshot, groups related signals and compares candidate causes. Open a numbered citation to inspect its record.</p><h4>Bundle format</h4><p>Use an ID, title, signal, directed edges [producer, consumer] and an events array. Include ISO timestamps with time zones. Delay and SLA are minutes.</p><pre>'+esc(JSON.stringify({...bundles[0],events:bundles[0].events.slice(2,3)},null,2))+'</pre><p>Allowed sources are alert, log, metric, run, code, schema, data, history, config and change. States are ok, error, info and change.</p><h4>Review boundary</h4><p>Export a JSON package or HTML report before reloading. Review state lasts for this tab session. No decision triggers a write to your platform. Use only sanitized input. Pattern masking is incomplete.</p>'+btn('Download example','example','down'))
 if(action==='model')pop('Model report',scorecard())
 if(action==='lab'){modal.close();go('replay')}
 if(action==='plan'){document.querySelector('[data-do="tab:2"]').click();$('details').scrollIntoView()}
 if(action==='proof'){document.querySelector('[data-do="tab:4"]').click();$('details').scrollIntoView()}
 if(action==='break'||action==='restoreProof'){
   document.querySelectorAll('.omit').forEach(e=>e.checked=action==='break'&&p.stability.firstBreak.includes(e.value));simulateView()
 }
 if(action==='metrics')save({routing:metrics,telemetry:detReport},'relay-metrics.json')
 if(action==='tab'||action==='ref'){
   active=action==='ref'?1:Number(v);$('detail').innerHTML=detail(p,active);simulateView();round.simulateBudget(p)
   document.querySelectorAll('.tab').forEach((t,i)=>t.classList.toggle('active',i===active))
   if(action==='ref'&&$(v)){$(v).classList.add('focus');$(v).scrollIntoView({block:'center'})}
 }
 if(action==='review'&&v==='Approved'&&!p.recommendation.reviewChecks.canApprove)return
 if(action==='review')pop('Record decision',`<p><b>${esc(v)}</b> · ${esc(p.id)}</p><p>Risk · ${esc(p.recommendation.riskLevel)}. ${esc(p.recommendation.risk)}</p><p>${esc(p.recommendation.rollback)}</p><p>This closes the review without applying any changes. Export the package to retain your decision.</p><label>Reviewer note<textarea id="comment" maxlength="500" placeholder="Optional context for the next reviewer"></textarea></label><div class="tools">${btn('Confirm decision','confirm:'+v,'check','primary')}${btn('Cancel','close')}</div>`)
 if(action==='confirm'){cases[current]=decide(p,v,$('comment').value);modal.close();review(cases[current])}
 if(action==='rerun'){if(localRuns.has(current))localRuns.add(cases.length);if(synthetic.has(current))synthetic.add(cases.length);inputs.push(inputs[current]);cases.push({...investigate(inputs[current]),telemetry:p.telemetry,fixture:p.fixture});go('case-'+(cases.length-1))}
 if(action==='export')save(p,'relay-package.json')
 if(action==='report')save(report(p),'relay-review.html','text/html')
 if(action==='trace')save(p.trace,'relay-trace.json')
})
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value=''
 try{
  if(file.size>2000000)throw Error('Bundle exceeds 2 MB.')
  const bundle=JSON.parse(await file.text()),p=investigate(bundle);inputs.push(bundle)
  cases.push(p);modal.close();go('case-'+(cases.length-1))
 }catch(err){pop('Could not import', '<p>'+esc(err instanceof SyntaxError?'Invalid JSON syntax.':err instanceof TypeError?'Check required event and signal fields.':err.message)+'</p>'+btn('Try again','choose','upload')+' '+link('View format','docs'))}
}
window.addEventListener('hashchange',route);route()

function scorecard(){
 const {real:r}=metrics,t=detReport.test,base=detReport.comparison.adaptive
 const pool=metrics.pooled,fresh=metrics.platforms.audit
 const recall=(m,i)=>m.matrix[i][i]+' / '+m.matrix[i].reduce((a,b)=>a+b)
 return `<h4>Incident classification · five development sets</h4><div class="scorepair"><div><strong>${pool.correct} / ${pool.count}</strong>Overall accuracy<small>${(100*pool.accuracy).toFixed(1)}% · previously 84.4%</small></div><div><strong>${recall(pool,5)}</strong>Infrastructure recall<small>Previously 24 / 36</small></div></div>
 <p>These reports informed development. Scores measure agreement with provisional labels for written descriptions. Live diagnosis also depends on timing and independent evidence.</p>
 <details><summary>Recall by domain · correct / actual</summary><div class="bench"><b>Domain</b><b>3.3</b><b>3.4</b><b>Recall</b>${books.map((b,i)=>'<span>'+b.name+'</span><span>'+[18,2,4,5,26,24,19,3,29][i]+'</span><span>'+recall(pool,i)+'</span><span>'+(100*pool.matrix[i][i]/pool.matrix[i].reduce((a,b)=>a+b)).toFixed(1)+'%</span>').join('')}</div></details>
 <div class="scorepair"><div><strong>${fresh.correct} / ${fresh.count}</strong>Separate 2025 titles<small>Excluded from tuning · previously 35 / 55</small></div><div><strong>${r.test.correct} / 50</strong>Original CloudIR<small>Previously 41 / 50</small></div></div>
 <div class="scorepair"><div><strong>${metrics.audit.correct} / ${metrics.audit.count}</strong>Additional CloudIR audit<small>Reused during development</small></div><div><strong>${metrics.airflow.test.correct} / ${metrics.airflow.test.count}</strong>Airflow issue titles<small>Different vocabulary and class mix</small></div></div>
 <p>Later Airflow samples scored ${metrics.airflow.later.correct}/${metrics.airflow.later.count} and ${metrics.airflow.future.correct}/${metrics.airflow.future.count}. Training used 265 original CloudIR examples, ${metrics.reviewed} reviewed and ${metrics.weak} automatically labeled excerpts, ${metrics.airflow.train} Airflow, ${metrics.beam} Beam 35 DuckDB titles, ${metrics.platforms.train} additional platform titles, and 180 synthetic fragments. We compared ${metrics.validation.length} models. Earlier scores on the 50 reports informed development.</p>
 <details><summary>Original CloudIR split and test results</summary><div class="bench"><b>Domain</b><b>Train</b><b>Validation</b><b>Correct / test</b>${books.map((b,i)=>'<span>'+b.name+'</span><span>'+r.counts[0][i]+'</span><span>'+r.counts[1][i]+'</span><span>'+(r.counts[2][i]?r.test.matrix[i][i]+' / '+r.counts[2][i]:'No cases')+'</span>').join('')}</div></details>
 <h4>Anomaly detection · AWS CloudWatch</h4><div class="scorepair"><div><strong>${t.hits} / ${t.windows}</strong>Windows detected<small>Baseline ${base.hits} / ${base.windows}</small></div><div><strong>${t.falseAlarms}</strong>Extra alerts<small>Baseline ${base.falseAlarms}</small></div></div>
 <p>Adaptive forest combines local spikes, historical range and recurring patterns. Event F1 rose from ${base.f1.toFixed(3)} to ${t.f1.toFixed(3)}. Both policies use a 120-reading cooldown. These are retrospective comparisons on familiar data.</p>
 ${desk.results()}<p class="tiny">The separate synthetic test scored ${metrics.test.correct}/54. No organizer bundles were available. Results on unseen hackathon incidents remain unknown.</p>
 <div class="tools">${btn('Open AWS replay','lab','pulse','primary')}${btn('Download metrics','metrics','down')}</div>`
}
function sensitivity(p,interactive=true){
 const q=p.stability,history=p.precedents
 return `<h3>Would the diagnosis survive missing evidence?</h3><p>Relay repeats the investigation with selected sources hidden. The recorded package stays unchanged.</p>
 ${q.singles?'<p><b class="mint">'+q.retained+' of '+q.singles+'</b> single-source removals retained the same domain and component.</p>':''}
 ${interactive?'<div class="proof"><h4>Hide sources and re-run</h4><div class="tools">'+[...new Set(p.evidence.map(e=>e.source))].map(s=>'<label><input type="checkbox" class="omit" value="'+s+'">'+s+'</label>').join('')+'</div><div class="tools">'+(q.firstBreak?btn('Show first breaking combination','break'):'')+link('Reset','restoreProof')+'</div><div id="sim" class="result" aria-live="polite"></div></div>':''}
 ${q.checks.length?'<h4>Automatic checks</h4>'+q.checks.map(c=>entry('<b>Without '+c.removed.join(' + ')+'</b>',esc(c.domain)+' · '+c.confidence+' confidence'+(p.recommendation.target&&!c.targetRetained?' · File target withdrawn':'')+'<p>'+esc(c.gaps[0]||'Supporting observations remain.')+'</p>')).join(''):'<p>No confirmed cause to stress-test. Collect independent evidence first.</p>'}
 <h4>Related historical reports</h4><p>Word overlap with same-domain CloudIR-Bench training reports provides context only. These records do not count as evidence.</p>${history.map(h=>entry('<b>'+esc(h.provider)+'</b><br>'+h.date,esc(h.domain)+' · '+esc(h.shared.join(', '))+'<br><code>'+esc(h.key)+'</code>')).join('')||'<small>No sufficiently similar training record.</small>'}`
}
function simulateView(){
 if(!$('sim'))return
 const excluded=[...document.querySelectorAll('.omit:checked')].map(e=>e.value)
 const p=simulate(inputs[current],excluded),d=p.diagnosis
 $('sim').innerHTML='<div class="tools"><span class="tag '+(d.confidence==='Low'?'orange':'green')+'">'+d.confidence+' confidence</span><b>'+esc(p.domain)+' · '+esc(d.component||'No confirmed cause')+'</b></div><p>'+esc(p.recommendation.target||'No supported file target')+'</p><p>'+esc(d.missing[0]||p.recommendation.proposal)+'</p><small>'+p.evidence.length+' records retained · '+p.usage.toolCalls+' simulation reads</small>'
}
document.addEventListener('change',e=>{if(e.target.matches('.omit'))simulateView()})
