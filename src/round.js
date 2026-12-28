// Browser and offline report share an escaped, read-only plan.
function dashboard(cases,icon){
 const open=cases.filter(p=>p.review.decision==='Pending')
 const holds=open.filter(p=>!p.recommendation.reviewChecks.canApprove)
 return '<div class="overview">'+[
 ['pulse','Open reviews',open.length],['clock','Critical',open.filter(p=>p.severity==='SEV 1').length],
 ['shield','On hold',holds.length],['check','Closed',cases.length-open.length]
 ].map(([k,t,n])=>'<div>'+icon(k)+'<span>'+t+'</span><b>'+n+'</b></div>').join('')+'</div>'
}
function plan(p,esc,refs,icon,staticView=false){
 const r=p.recommendation,q=r.reviewChecks,v=r.preview,a=r.replay
 const cell=(label,txt)=>'<div class="facet"><strong>'+label+'</strong><p>'+esc(txt)+'</p></div>'
 const heading='<div class="planhead"><div><div class="eyebrow">Remediation review</div><h3>'+esc(r.disposition)+'</h3></div><span class="tag '+(q.canApprove?'green':'orange')+'">'+icon('shield')+' Proposed · not applied</span></div>'
 const preview=v?'<div class="diff"><div>'+esc(v.target)+' '+refs([v.ref])+'</div><div><small>Observed</small><code>'+esc(v.observed)+'</code></div><div><small>Compare with</small><code>'+esc(v.candidate)+'</code></div></div><small>Prior value from change history. Verify compatibility in isolation before considering a reversal.</small>':'<p>There is no verified pair of revisions to compare.</p>'
 const impact=r.impact.downstream.map(o=>'<div class="affected"><b>'+esc(o.node)+'</b><span>'+esc(o.state)+' '+refs(o.refs)+'</span></div>').join('')
 const table=a.checks.length?'<div class="scrolltable"><table><thead><tr><th>Batch</th><th>Rows</th><th>Control total</th><th>Delay</th><th>Check</th></tr></thead><tbody>'+a.checks.map(c=>'<tr><td>'+c.sample+'</td><td>'+c.actual+' / '+c.expected+'</td><td>'+c.result+' / '+c.total+'</td><td>'+c.minutes+' min</td><td><span class="tag '+(c.failed.length?'orange':'green')+'">'+(c.failed.join(', ')||'Pass')+'</span></td></tr>').join('')+'</tbody></table></div><small>Actual / expected from supplied samples. These checks do not execute the proposal.</small>':'<p>No matching replay data. Ask for comparable batch counts, totals and delays.</p>'
 const whatIf=a.checks.length&&!staticView?'<div class="whatif"><label for="budget">What if the freshness target changed?</label><div class="tools"><input type="range" id="budget" min="0" max="'+Math.max(30,Math.ceil((p.signal.sla||0)*1.5),...a.checks.map(c=>c.minutes))+'" value="'+(p.signal.sla??0)+'"><output id="prediction" aria-live="polite"></output></div><small>Simulation only. Moving the slider cannot alter evidence or unlock approval.</small></div>':''
 return '<div class="plan">'+heading+(q.issues.length?'<div class="hold">'+q.issues.map(i=>'<div>'+esc(i)+'</div>').join('')+'</div>':'')+
 '<div class="plangrid"><section><h4>Proposed action</h4><p>'+esc(r.proposal)+' '+refs(r.refs)+'</p>'+preview+'</section><section><h4>Impact on downstream services '+refs(['G1'])+'</h4>'+(impact||'<p>No downstream links supplied for this component.</p>')+cell(r.riskLevel+' risk',r.risk)+'</section></div>'+
 '<div class="planhead"><h4>Batch comparison</h4><b class="'+(a.failed?'bad':'')+'">'+a.state+(a.checks.length?' · '+a.passed+' of '+a.checks.length+' passed':'')+'</b></div>'+table+whatIf+
 '<div class="plangrid"><section><h4>Validation criteria</h4><ol>'+r.validationCriteria.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></section><section><h4>Rollback plan</h4><p>'+esc(r.rollback)+'</p>'+cell('Stop condition',r.stopCondition)+'</section></div></div>'
}
function simulateBudget(p){
 const input=document.getElementById('budget')
 if(!input)return
 const checks=p.recommendation.replay.checks
 input.oninput=()=>{
  const n=checks.filter(x=>x.actual===x.expected&&x.total===x.result&&x.minutes<=Number(input.value)).length
  document.getElementById('prediction').textContent=input.value+' min · '+n+' of '+checks.length+' pass'
 }
 input.oninput()
}
module.exports={dashboard,plan,simulateBudget}
