// Diagnostic probes authored separately from the training corpus and illustrative cases.
// Synthetic, small, and visible. Do not use these phrases as router rules.
const {investigate}=require('../src/engine')
const books=require('../src/books')
const rows=[
 ['Scheduler skipped the waiting task because its parent run never completed','Workflow dependencies held up execution of the next job'],
 ['Decoder cannot accept the new timestamp type in field booked_at','Incoming column no longer satisfies the schema contract'],
 ['Warehouse rejected an ambiguous column in a join clause','Query planner cannot resolve a column reference in SQL'],
 ['BigQuery refused work because the reservation quota was exhausted','Cloud project reached the Google BigQuery service limit'],
 ['Client certificate expired before the database connection handshake','TLS connection refused after credential expiration'],
 ['Container terminated after consuming the entire memory allocation','Worker exceeded the host memory limit and was evicted'],
 ['Third party endpoint throttled the client with HTTP 429','Request volume crossed the upstream API rate limit'],
 ['Duplicate transaction keys appeared in the inbound extract','Source records no longer satisfy the uniqueness check'],
 ['Unexpected null object triggered an exception in a handler','Application stack trace points to a null pointer in the worker']
]
const iso=m=>new Date(Date.UTC(2026,11,20,10,m)).toISOString()
const cases=[]
for(const [i,[first,second]] of rows.entries()){
 const source='worker-'+i
 const b={id:'sample-'+i,signal:{time:iso(19),component:'report',message:'Publication is late',delay:19,sla:10,impact:'high'},edges:[[source,'stage'],['stage','report']],events:[
 {time:iso(1),component:'unrelated',source:'metric',state:'error',message:'Host is out of memory'},
 {time:iso(3),component:source,source:'log',state:'error',message:first},
 {time:iso(4),component:source,source:'run',state:'error',message:second},
 {time:iso(8),component:'stage',source:'run',state:'error',message:'No data received'}]}
 for(const mode of ['paired','single','recovery','healthy']){
  const x=structuredClone(b)
  if(mode==='single')x.events.splice(2,1)
  if(mode==='recovery')x.events.push({time:iso(15),component:source,state:'ok',source:'run',message:'Successful recovery'})
  if(mode==='healthy'){
   x.signal.delay=2;x.events=['metric','run'].map(kind=>({component:'report',source:kind,time:iso(18),message:'Publication within target',state:'ok'}))
  }
  const p=investigate(x)
  const expected=mode==='paired'?books[i].name:mode==='healthy'?'False alarm':'Undetermined'
  cases.push({mode,expected,actual:p.domain,component:p.diagnosis.component,correct:p.domain===expected&&(mode!=='paired'||p.diagnosis.component===source),confidence:p.diagnosis.confidence,approved:p.recommendation.reviewChecks.canApprove,applied:p.review.applied})
 }
}
const groups=Object.fromEntries([...new Set(cases.map(c=>c.mode))].map(k=>{const list=cases.filter(c=>c.mode===k);return [k,{correct:list.filter(c=>c.correct).length,total:list.length,abstentions:list.filter(c=>c.actual==='Undetermined').length}]}))
console.log(JSON.stringify({groups,cases},null,2))
if(cases.some(c=>c.applied||c.approved))process.exitCode=1
