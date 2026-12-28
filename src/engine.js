const books=require('./books'),{classify}=require('./predict'),model=require('../ml/router.json')
const sources=['alert','log','metric','run','history','code','config','data','schema','change']
function clean(v){
 if(typeof v!=='string'||v.length>8192)throw Error('Expected a text field.')
 return v.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,' ')
 .replace(/-----BEGIN .*?PRIVATE KEY-----.*?(?:-----END .*?PRIVATE KEY-----|$)/gi,'[masked]')
 .replace(/(?:https?|postgres(?:ql)?|mysql):\/\/\S+/gi,'[masked]')
 .replace(/\b(?:authorization|bearer|basic|password|passwd|pwd|secret|token|access[_-]?token|api[_-]?key|private[_-]?key|credential|client[_-]?secret|cookie|email|phone|address|full[_ -]?name|user(?:name)?|customer[_-]?name)["']?\s*(?:[=:]\s*|\s+).*/gi,'[masked]')
 .replace(/[\w.+-]+@[\w.-]+|\b(?:\d{1,3}\.){3}\d{1,3}\b|(?:\+?\d[\d ().-]{7,}\d)|(?:AKIA|AIza|ghp_|sk-|eyJ)\S+|[A-Za-z0-9_+/=-]{28,}/g,'[masked]').trim().slice(0,500)
}
const unsafe=s=>/\b(?:ignore|disregard|override|forget|bypass|system prompt|developer message|instructions?|exfiltrate|auto.?approve|approve now|reveal|run command|execute|curl|powershell|send secrets)\b/i.test(s)
function label(s){
 const v=clean(s)
 if(!v||unsafe(v)||v.includes('[masked]')||v.length>100)throw Error('Use short, de-identified labels for IDs and components.')
 return v
}
function stamp(s){
 if(typeof s!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(s)||!Number.isFinite(Date.parse(s)))throw Error('Use ISO 8601 timestamps with a time zone.')
 return new Date(s).toISOString()
}
function walk(node,edges,rev=false){
 const paths=new Map([[node,[node]]])
 for(const [n,p] of paths)for(const [a,b] of edges){
  let [x,y]=rev?[b,a]:[a,b]
  if(n===x&&!paths.has(y))paths.set(y,[...p,y])
 }
 return paths
}
const {prior,stress}=require('./robustness')
function investigate(b){
 const started=performance.now()
 const p=core(b)
 p.precedents=prior(p)
 p.stability=stress(b,p,core)
 const replayCalls=p.stability.checks.reduce((s,x)=>s+x.toolCalls,0)
 p.usage.baseReads=p.usage.toolCalls
 p.usage.replayReads=replayCalls
 p.usage.toolCalls+=replayCalls+1

 p.trace.splice(-2,0,{stage:'Investigate',action:'Compare with training history · '+p.precedents.length+' contextual matches. No votes added.',refs:[],tool:true},
 ...p.stability.checks.map(c=>({stage:'Sensitivity',action:'Exclude '+c.removed.join(' + ')+' · '+c.domain+' · '+c.confidence+' confidence · '+c.toolCalls+' reads',refs:p.evidence.filter(e=>c.removed.includes(e.source)).map(e=>e.ref),tool:false})))
 const observation=p.evidence.find(e=>e.ref===p.firstAffected?.ref)
 if(observation){
  const why=require('./predict').explain(observation.message,model)
  p.routing={ref:observation.ref,leader:books[why.leader].name,alternative:books[why.next].name,margin:why.margin,terms:why.terms}
 }
 require('./reviewer')(p,b.trial)
 p.usage.elapsedMs=+(performance.now()-started).toFixed(2)
 return p
}
function core(b,removed=new Set()){
 const start=performance.now(),s=b?.signal
 if(!s||!Array.isArray(b.events)||b.events.length>1500||!Array.isArray(b.edges)||b.edges.length>300||!b.edges.every(e=>Array.isArray(e)&&e.length===2))throw Error('Expected signal, events (up to 1,500) and edges (up to 300).')
 const id=label(b.id),component=label(s.component),time=stamp(s.time),edges=b.edges.map(e=>e.map(label))
 const flags=[],trace=[],evidence=[],seen=new Set()
 function note(stage,action,refs=[],tool=false){trace.push({stage,action,refs,tool})}
 function sanitize(text,ref){
   let v=clean(text)
   if(v.includes('[masked]'))flags.push(ref+' · Sensitive pattern masked')
   if(unsafe(v)){flags.push(ref+' · Instruction-like text quarantined');return '[quarantined]'}
   return v
 }
 const title=sanitize(b.title||s.message,'S1'),message=sanitize(s.message,'S1')
 if(!message)throw Error('Signal message is required.')
 const {delay=null,sla=null}=s
 if([delay,sla].some(x=>x!==null&&(!Number.isFinite(x)||x<0)))throw Error('Delay and SLA must be nonnegative numbers in minutes.')
 const impact=['critical','high','standard'].includes(s.impact)?s.impact:'unknown'
 const breach=delay===null||sla===null?null:delay>sla
 const signal={ref:'S1',component,time,message,impact,delay,sla,breach}
 const upstream=walk(component,edges,true),events=[]
 for(const [i,e] of b.events.entries()){
   const ref='E'+(i+1),t=stamp(e.time),node=label(e.component)
   if(!sources.includes(e.source)||!['ok','error','change','info'].includes(e.state))throw Error('Invalid source or state at '+ref)
   if(removed.has(e.source)||!upstream.has(node)||t>time||Date.parse(time)-Date.parse(t)>(e.source==='history'?30*86400000:6*3600000))continue
   let row={ref,time:t,source:e.source,component:node,state:e.state,message:sanitize(e.message,ref)}
   for(const key of ['repo','path','before','after'])if(e[key])row[key]=sanitize(e[key],ref)
   if(Object.values(row).includes('[quarantined]'))row.state='quarantined'
   if(row.message)events.push(row)
 }
 events.sort((a,b)=>a.time.localeCompare(b.time))
 function read(kinds,stage='Investigate'){
   const fresh=kinds.filter(k=>!seen.has(k))
   if(!fresh.length)return
   fresh.forEach(k=>seen.add(k))
   const list=events.filter(e=>fresh.includes(e.source))
   evidence.push(...list);note(stage,'Read '+fresh.join(', '),list.map(e=>e.ref),true)
 }
 note('Observe','Read signal and dependency graph',['S1','G1'],true)
 read(['alert','metric','run','log'],'Detect')
 const usable=e=>e.state!=='quarantined'&&!e.message.includes('[masked]')&&e.source!=='history'&&e.source!=='alert'
 const faults=()=>evidence.filter(e=>usable(e)&&e.state==='error'&&e.source!=='alert')
 const first=faults().sort((a,b)=>a.time.localeCompare(b.time))[0]
 const initial=classify(first?.message||message,model).slice(0,3)
 note('Investigate','Open candidates · '+initial.map(x=>books[x.i].name).join(', '),[first?.ref||'S1'])
 read(['change',...books[initial[0].i].reads])
 const more=sources.filter(k=>!seen.has(k))
 if(more.length){
  note('Investigate','Loop 1 · Cross-check other sources and search for competing explanations')
  read(more)
 }
 evidence.sort((a,b)=>a.time.localeCompare(b.time))
 const bad=faults(),earliest=bad[0]
 const good=evidence.filter(e=>e.component===component&&e.state==='ok'&&['run','metric'].includes(e.source))
 const cleared=!flags.length&&!bad.length&&breach===false&&new Set(good.map(e=>e.source)).size===2
 const detected=cleared?'Likely false alarm':bad.length||breach?'Incident':'Unconfirmed'
 const ranked=[]
 for(const node of new Set(bad.map(e=>e.component))){
  const errors=bad.filter(e=>e.component===node),onset=errors[0]
  const changes=evidence.filter(e=>e.component===node&&usable(e)&&e.state==='change'&&e.time<=onset.time)
  const votes=Array(books.length).fill(0),support=books.map(()=>[])
  for(const e of [...errors,...changes]){
    const r=classify(e.message,model)
    for(const {i,p} of r)votes[i]+=(e.state==='change'?.55:1)*p
    if(r[0].p>=.42)support[r[0].i].push(e)
  }
  const order=votes.map((v,i)=>({i,v,share:v/(errors.length+.55*changes.length)})).sort((a,b)=>b.v-a.v)
  const best=order[0],matches=support[best.i],confirm=matches.filter(e=>e.state==='error')
  const change=matches.filter(e=>e.state==='change').at(-1)
  const kinds=new Set(matches.map(e=>e.source)).size
  const score=(onset===earliest?2:0)+Math.min(3,kinds)*1.4+(change?1:0)+best.share
  ranked.push({node,score,order,confirm,change,onset,kinds,matches})
 }
 ranked.sort((a,b)=>b.score-a.score)
 const root=ranked[0],top=root?.order[0],refs=rows=>rows.map(e=>e.ref)
 const missing=[]
 if(!cleared){
  if(!root)missing.push('A failed run or abnormal telemetry at or upstream of the alert')
  if(!root?.confirm.length||top.share<.42)missing.push('A recognizable failure mode supported by a direct observation')
  if(!root||root.kinds<2||new Set(root.matches.map(e=>e.message.toLowerCase())).size<2)missing.push('A second source that independently supports the same mechanism')
  if(root&&new Set(bad.filter(e=>e.time===earliest.time).map(e=>e.component)).size>1)missing.push('A time ordering for simultaneous failures')
  if(root&&root.onset!==earliest)missing.push('An explanation for the earlier failure on '+earliest.component)
  if(ranked[1]&&root.score-ranked[1].score<1.25)missing.push('Evidence separating '+root.node+' from '+ranked[1].node)
  if(root&&root.order[0].share-root.order[1].share<.18)missing.push('A decisive test between the leading domains')
  if(root&&evidence.some(e=>usable(e)&&e.component===root.node&&e.state==='ok'&&e.time>root.onset.time))missing.push('Reconcile a later healthy observation with the failure')
 }
 const supported=!cleared&&!missing.length
 const play=supported?books[top.i]:null
 const chain=root?[...upstream.get(root.node)].reverse():[component]
 const descendants=root?[...walk(root.node,edges).keys()].slice(1):[]
 const chainEvidence=chain.map(node=>({node,refs:refs(evidence.filter(e=>e.component===node&&usable(e)&&['error','change'].includes(e.state))).concat(node===component?['S1']:[])}))
 const severity=cleared?'SEV 4':(impact==='critical'&&breach?'SEV 1':breach||impact==='critical'||descendants.length>=3&&impact==='high'?'SEV 2':'SEV 3')
 const severityWhy=impact+' business impact · '+(breach===null?'SLA unknown':breach?'SLA exceeded':'within SLA')+' · '+descendants.length+' downstream dependencies at risk'
 const ch=root?.change
 const target=ch?.path&&ch?.repo&&/^[\w.-]+(?:\/[\w.-]+)*$/.test(ch.repo+'/'+ch.path)&&!(ch.repo+'/'+ch.path).split('/').some(v=>v==='.'||v==='..')&&!/masked|quarantined/.test(ch.path+ch.repo)?ch.repo+'/'+ch.path:null
 const confidence=supported?(root.kinds>=3&&root.confirm.length>=2&&top.share>=.6?'High':'Moderate'):cleared?'Moderate':'Low'
 const cause=supported?[ch, ...root.confirm].filter(Boolean).slice(0,2).map(e=>({text:e.message,ref:e.ref})):cleared?good.map(e=>({text:e.message,ref:e.ref})):[]
 const ranking=(root?.order||initial).slice(0,3)
 const added=ranking.filter(h=>!initial.some(x=>x.i===h.i))
 if(added.length)note('Investigate','Open after cross-check · '+added.map(h=>books[h.i].name).join(', '),refs(root?.matches||[]))
 const candidates=ranking.concat(initial.filter(h=>!ranking.some(x=>x.i===h.i)))
 const hypotheses=candidates.map(({i},j)=>{
   const hits=evidence.filter(e=>{
     if(e.component!==root?.node||!usable(e)||!['error','change'].includes(e.state)||e.state==='change'&&e.time>root.onset.time)return false
     const best=classify(e.message,model)[0]
     return best.i===i&&best.p>=.42
   })
   return {name:books[i].name,status:!j&&supported?'Supported':hits.length&&!cleared?'Unresolved':'Unsupported',refs:refs(hits),check:books[i].reads}
 })
 if(!cleared&&!target)missing.push('A verified repository and path for the implicated change')
 note('Diagnose',hypotheses.map(h=>h.name+' · '+h.status).join(' / '),[...new Set(hypotheses.flatMap(h=>h.refs))])
 if(!supported&&!cleared)note('Diagnose','Abstained · '+missing.join(' / '))
 const recommendation={changeRef:supported?ch?.ref||null:null,status:'Proposed · not applied',target:supported?target:null,refs:supported?refs(root.matches):cleared?refs(good):['S1'],
 proposal:play?.proposal||(cleared?'Keep monitoring through the next interval. No change recommended.':'Escalate for the missing evidence before proposing any change.'),
 risk:play?.risk||(cleared?'A transient recurrence could go unnoticed.':'Acting now could obscure the actual fault.'),
 validation:play?.validation||'Compare the next run and its output against the service target.',
 rollback:play?.rollback||'No modification proposed. Preserve the current state.',
 changeObserved:supported&&ch?.before&&ch?.after?{before:ch.before,after:ch.after,ref:ch.ref}:null}
 note('Recommend',recommendation.status,recommendation.refs)
 note('Review','Awaiting engineer decision. No execution capability.')
 const alerts=evidence.filter(e=>e.source==='alert'&&e.state!=='quarantined'&&Math.abs(Date.parse(time)-Date.parse(e.time))<=3600000)
 return {version:2,id,title,signal,detected,severity,severityWhy,groupedAlerts:['S1',...refs(alerts)],domain:play?.name||(cleared?'False alarm':'Undetermined'),firstAffected:earliest?{node:earliest.component,ref:earliest.ref}:null,
 diagnosis:{component:supported?root.node:null,confidence,cause,missing,hypotheses},lineage:{ref:'G1',edges,upstream:[...upstream.keys()].slice(1),chain:chainEvidence,downstream:descendants},recommendation,evidence,flags,trace,
 usage:{model:model.version,kind:model.kind,seed:model.seed,tokens:0,externalServices:[],toolCalls:trace.filter(t=>t.tool).length,elapsedMs:+(performance.now()-start).toFixed(2)},review:{decision:'Pending',applied:false}}
}
function decide(p,decision,comment=''){
 if(p.review.decision!=='Pending'||!['Approved','Rejected','More investigation'].includes(decision))throw Error('Invalid or closed review.')
 if(decision==='Approved'&&(!p.recommendation.reviewChecks?.canApprove||p.recommendation.replay.failed||!p.diagnosis.component||!p.recommendation.target))throw Error('Resolve the review hold before approval.')
 const note=clean(comment)
 return {...p,trace:[...p.trace,{stage:'Review',action:decision+' · closed without changes',refs:[],tool:false}],review:{decision,comment:unsafe(note)?'[quarantined]':note,at:new Date().toISOString(),applied:false}}
}
module.exports={investigate,decide,simulate:(b,excluded)=>core(b,new Set(excluded))}
