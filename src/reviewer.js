// Independent checks consume a sanitized report and optional numeric replay data.
// Never read files, evaluate snippets, run a patch or connect to a service.
function reviewPlan(p,trial) {
 const r=p.recommendation,d=p.diagnosis
 const supporting=p.evidence.filter(e=>r.refs.includes(e.ref)&&e.component===d.component&&['change','error'].includes(e.state)&&e.source!=='history')
 const sources=[...new Set(supporting.map(e=>e.source))]
 const change=supporting.find(e=>e.state==='change'&&e.repo+'/'+e.path===r.target&&e.ref===r.changeRef)
 const direct=supporting.filter(e=>e.state==='error')
 const allRefs=new Set(['G1','S1',...p.evidence.map(e=>e.ref)])
 const valid=d.cause.length>0&&d.cause.every(c=>supporting.some(e=>e.ref===c.ref&&e.message===c.text))&&r.refs.every(k=>allRefs.has(k))
 const matched=!!(change&&change.before&&change.after&&change.before!==change.after&&
   !/\[masked\]|\[quarantined\]/.test(change.before+change.after)&&
   direct.some(e=>change.time<=e.time)&&!p.evidence.some(e=>e.component===change.component&&e.state==='change'&&e.path===change.path&&e.ref!==change.ref&&e.time>=change.time))
 const impact=p.lineage.downstream.map(node=>{
   const hits=p.evidence.filter(e=>e.component===node&&e.source!=='history'&&['alert','error'].includes(e.state)&&e.time>=(p.firstAffected?p.evidence.find(x=>x.ref===p.firstAffected.ref)?.time:''))
   const ids=hits.map(e=>e.ref)
   if(node===p.signal.component)ids.push('S1')
   return {node,state:ids.length?'Observed signal':'Dependency only',refs:['G1',...ids]}
 })
 r.impact={scope:p.diagnosis.component,downstream:impact,signal:p.signal.component,business:p.signal.impact,refs:['S1','G1']}
 const issues=[]
 if(!d.component||!valid||sources.length<2||!direct.length)issues.push('Confirm the failure with independent records.')
 if(!matched)issues.push('Verify the latest affected file and both revisions before proposing an edit.')
 if(p.flags.some(x=>x.includes('quarantined')))issues.push('Review quarantined observations separately.')
 if(p.stability.checks.some(c=>c.removed.length===1&&!c.stable))issues.push('Corroborate the diagnosis before sign-off. One source can overturn it.')
 const checks=[]
 if(trial!=null){
  if(!Array.isArray(trial.samples)||!trial.samples.length||trial.samples.length>100||!trial.samples.every(a=>Array.isArray(a)&&a.length===5&&a.every(Number.isSafeInteger)&&a[0]>=0&&a[1]>=0&&a[4]>=0))throw Error('Expected 1–100 numeric replay samples of length five.')
  if(!matched||trial.target!==r.target||trial.from!==change.after||trial.to!==change.before){
   issues.push('Replay does not match the proposed reversal. Supply the corresponding snapshot.')
  }else{
   for(const [i,[expected,actual,total,result,minutes]] of trial.samples.entries()){
    const failed=[]
    if(expected!==actual)failed.push('Row count')
    if(total!==result)failed.push('Control total')
    if(p.signal.sla===null||minutes>p.signal.sla)failed.push('Freshness')
    checks.push({sample:i+1,expected,actual,total,result,minutes,failed})
   }
   if(checks.some(c=>c.failed.length))issues.push('Replay failed. Reconcile the mismatched samples and rerun validation.')
  }
 }
 const failed=checks.filter(c=>c.failed.length).length
 const state=checks.length?(failed?'Failed':'Passed'):trial?'Unmatched':'Unavailable'
 const reversible=matched&&valid&&sources.length>=2&&direct.length>0
 r.preview=reversible?{target:r.target,observed:change.after,candidate:change.before,ref:change.ref,label:'Prior value for isolated comparison only'}:null
 if(!matched&&r.target){r.target=null;r.changeObserved=null}
 if(!d.component){r.target=null;r.changeObserved=null}
 r.riskLevel=!d.component?'Unresolved':p.severity==='SEV 1'||impact.length>=3||failed||p.domain==='Access & connectivity'?'High':p.severity==='SEV 2'||issues.length?'Elevated':'Standard'
 r.validationCriteria=[r.validation,'Compare row counts and control totals with a verified baseline.',p.signal.sla===null?'Obtain an explicit freshness target.':'Confirm end-to-end freshness within '+p.signal.sla+' minutes.']
 r.stopCondition='Stop on any regression, unexpected access or mismatch. Preserve the previous verified snapshot.'
 r.replay={state,checks,failed,passed:checks.length-failed,scope:'Supplied aggregate comparisons only. No system or patch ran.'}
 r.reviewChecks={sources,verifiedCitations:valid,matchedChange:matched,issues,canApprove:!issues.length}
 r.disposition=issues.length?'Hold for evidence':'Ready for human review'
 p.trace.splice(-1,0,{stage:'Validate',action:'Check evidence, proposed target and dependency impact. Replay '+state+' · '+checks.length+' sample(s). '+r.disposition,refs:[...new Set(['S1','G1',...r.refs])],tool:false})
 return p
}
module.exports=reviewPlan
