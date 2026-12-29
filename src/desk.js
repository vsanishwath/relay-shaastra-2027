const aws=require('../ml/replay.json'), report=require('../ml/detector-report.json')
const {scan}=require('./telemetry'),model=require('../ml/detector.json')
const names=['EC2 CPU · 24ae8d','EC2 CPU · ac20cd','EC2 network · 257a54','RDS CPU · cc0c53']
function rail(logo,icon){
 const key=location.hash.slice(1)||'home'
 const nav=(id,name,ic)=>'<a href="#'+id+'" '+(key===id||id==='workspace'&&(key.startsWith('case-')||key==='library')?'aria-current="page"':'')+'>'+icon(ic)+name+'</a>'
 const action=(id,name,ic)=>'<button data-do="'+id+'">'+icon(ic)+name+'</button>'
 return '<header class="rail">'+logo+'<nav><small>Workspace</small>'+nav('home','Overview','panel')+nav('workspace','Incidents','box')+nav('stream','Incident stream','pulse')+'<small>Analysis</small>'+nav('replay','AWS replay','cloud')+action('contract','Contract lab','code')+action('model','Model results','chart')+'<small>Resources</small>'+action('docs','Guide','book')+action('upload','Import bundle','upload')+'</nav><div class="railfoot">'+icon('shield')+'<div><b>Read-only mode</b><br>Local inference</div></div></header>'
}
function counts(cases,icon,scope){
 const open=cases.filter(p=>p.review.decision==='Pending')
 return '<div class="overview">'+[['Open reviews',open.length,'box'],['Critical',open.filter(p=>p.severity==='SEV 1').length,'alert'],['On hold',open.filter(p=>!p.recommendation.reviewChecks.canApprove).length,'clock'],['Closed',cases.length-open.length,'check']].map(([label,v,k],i)=>'<button data-do="scope:'+i+'" aria-pressed="'+(scope===i)+'"><span>'+icon(k)+'</span><div>'+label+'<strong>'+v+'</strong></div></button>').join('')+'</div>'
}
function inScope(p,scope){
 if(scope===-1)return true
 const pending=p.review.decision==='Pending'
 return [pending,pending&&p.severity==='SEV 1',pending&&!p.recommendation.reviewChecks.canApprove,!pending][scope]
}
function chart(index=3){
 const s=aws[index],r=scan(s.values,model),i=r.alerts[0]??s.values.length-1
 const start=Math.max(0,i-135),end=Math.min(s.values.length-1,i+80)
 const points=s.values.slice(start,end+1),hi=Math.max(...points),lo=Math.min(...points)
 const x=j=>Math.round(12+614*(j-start)/(end-start)),y=v=>Math.round(146-(v-lo)/(hi-lo||1)*108)
 const paths=points.map((v,j)=>(j?'L':'M')+x(start+j)+' '+y(v)).join(' ')
 const val=(s.values[i]).toLocaleString('en-US',{maximumFractionDigits:2})+(index===2?' B':'%')
 const svg='<svg class="scopechart" viewBox="0 0 640 180" role="img" aria-label="Archived '+names[index]+' with selected model alert"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#49ebcf" stop-opacity=".4"/><stop offset="1" stop-color="#49ebcf" stop-opacity=".01"/></linearGradient></defs>'+
 [38,74,110,146].map(q=>'<path d="M12 '+q+'H626" stroke="#ffffff22" stroke-dasharray="4 5"/>').join('')+
 '<path fill="url(#shade)" d="'+paths+'L626 150H12Z"/><path d="'+paths+'" stroke="#59ecd1" stroke-width="2.2" fill="none" stroke-linejoin="round"/><path d="M'+x(i)+' 26V150" stroke="#ffb384" stroke-dasharray="4 3"/><circle cx="'+x(i)+'" cy="'+y(s.values[i])+'" r="12" fill="#ff986244"/><circle cx="'+x(i)+'" cy="'+y(s.values[i])+'" r="5.5" stroke="#13283a" stroke-width="2" fill="#ffab71"/><text x="'+x(i)+'" y="17" text-anchor="middle" fill="#ffb483" font-size="14">Alert · '+s.times[i].slice(11,16)+'</text>'+
 [0,1,2,3,4].map(k=>{const j=start+Math.round((end-start)*k/4);return '<text x="'+x(j)+'" y="173" fill="#afc6d8" font-size="13" text-anchor="'+(k===0?'start':k===4?'end':'middle')+'">'+s.times[j].slice(11,16)+'</text>'}).join('')+'</svg>'
 return '<div class="spot"><b>'+val+'</b><span>'+s.times[i].slice(0,10)+' · '+s.times[i].slice(11,16)+' UTC</span></div>'+svg+'<div class="chartfoot"><span>Score <b>'+r.scores[i].toFixed(3)+'</b> &nbsp; / &nbsp; Threshold '+model.threshold.toFixed(3)+'</span><button data-do="deep:'+index+','+i+'">Inspect alert ↗</button></div>'
}
function overview(icon,esc,p){
 const d=p.diagnosis
 return '<section class="feature"><div class="tele"><div class="flex split"><div class="lens">'+icon('pulse')+' AWS CloudWatch · Replay</div><select aria-label="Preview real metric" id="preview">'+names.map((n,i)=>'<option value="'+i+'" '+(i===3?'selected':'')+'>'+n+'</option>').join('')+'</select></div><div id="previewBody">'+chart()+'</div></div>'+
 '<div class="spotcase"><div class="flex split"><span class="lens">'+icon('network')+' Guided case</span><span class="tag red">'+p.severity+'</span></div><h3>'+esc(p.title)+'</h3><p>Finance is '+p.signal.delay+' minutes behind a '+p.signal.sla+'-minute target.</p><div class="journey">'+p.lineage.chain.map((c,i)=>'<div><i></i><b>'+esc(c.node)+'</b><small>'+['First failure','Blocked','Alert'][i]+'</small></div>').join('')+'</div><button class="btn primary" data-do="open:0">Investigate demo '+icon('chev')+'</button></div></section>'
}
function results(){
 const groups=Object.entries(report.external)
 function card(key,title){
  const total=k=>groups.reduce((n,[,g])=>n+g[key][k],0)
  const hits=total('hits'),extra=total('falseAlarms'),windows=total('windows')
  return '<div><strong>'+(100*hits/(hits+extra)).toFixed(1)+'%</strong>'+title+' precision<small>'+hits+' / '+windows+' windows · '+extra+' extra</small></div>'
 }
 return '<div class="exttable"><h4>30 additional real series</h4><div class="scorepair">'+card('adaptive','Watch')+card('priority','Priority')+card('strict','Strict')+'</div><p>Priority alerts flag unusual changes after 288 readings. They miss more events. Watch mode keeps weaker signals visible in replay. All policies were developed on these benchmarks.</p><div class="scrolltable"><table><thead><tr><th>Source</th><th>Watch hits</th><th>Priority hits</th><th>Extra priority alerts</th><th>Precision</th></tr></thead><tbody>'+groups.map(([name,{adaptive:a,priority:q}])=>'<tr><td>'+name.replace('real','')+'</td><td>'+a.hits+' / '+a.windows+'</td><td>'+q.hits+' / '+q.windows+'</td><td>'+q.falseAlarms+'</td><td>'+(100*q.precision).toFixed(1)+'%</td></tr>').join('')+'</tbody></table></div><p>Known-cause recall is only 6/19 in priority mode. Keep independent SLA checks active.</p></div>'
}
module.exports={rail,counts,inScope,chart,overview,results}
