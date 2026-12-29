const {scan,probe}=require('./telemetry'),m=require('../ml/detector.json'),series=require('../ml/replay.json'),test=require('../ml/detector-report.json')
const names=['EC2 CPU · 24ae8d','EC2 CPU · ac20cd','EC2 network in · 257a54','RDS CPU · cc0c53']
let pending=null
let strict=false,priority=true,ix=3,threshold=m.threshold,showLabels=true,cursor=0,result,progress=1,timer
const $=id=>document.getElementById(id)
const fmt=n=>Number(n.toPrecision(4)).toLocaleString('en-US',{maximumFractionDigits:5})
function cancel(){clearInterval(timer);timer=undefined}
function draw(){
 const s=series[ix],x=i=>20+960*i/(s.values.length-1),max=Math.max(...s.values),min=Math.min(...s.values),y=v=>218-190*(v-min)/(max-min||1)
 const last=Math.round((s.values.length-1)*progress)
 const matched=new Set(),hits=new Set()
 const alerts=result.alerts.filter(i=>i<=last)
 for(const i of alerts){
   const j=s.windows.findIndex(([a,b],k)=>!matched.has(k)&&i>=a&&i<=b)
   if(j!==-1){hits.add(i);matched.add(j)}
 }
 let line=''
 for(let i=0;i<=last;i++)line+=(i?'L':'M')+x(i).toFixed(2)+' '+y(s.values[i]).toFixed(2)
 const svg='<svg viewBox="0 0 1000 267" aria-label="Time series with alarm markers" role="img"><defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#46d9b2" stop-opacity=".33"/><stop offset="1" stop-color="#46d9b2" stop-opacity=".02"/></linearGradient></defs>'+
 [28,76,123,171,218].map(y=>'<path d="M20 '+y+'H980" stroke="#daebe7" stroke-dasharray="3 4"/>').join('')+
 (showLabels?s.windows.map(([a,b])=>'<rect x="'+x(a)+'" y="16" width="'+(x(b)-x(a))+'" height="205" fill="#e5ddff" opacity=".82"/>').join(''):'')+
 '<path d="'+line+'L'+x(last)+' 218H20Z" fill="url(#wash)"/><path d="'+line+'" fill="none" stroke="#00866a" stroke-width="1.5" stroke-linejoin="round"/>'+
 alerts.map(i=>'<circle cx="'+x(i)+'" cy="'+y(s.values[i])+'" r="6" fill="#df5818" stroke="white" stroke-width="2"/>').join('')+
 '<path d="M'+x(cursor)+' 10V228" stroke="#103e36" stroke-dasharray="5 3"/><circle cx="'+x(cursor)+'" cy="'+y(s.values[cursor])+'" r="8" fill="'+(alerts.includes(cursor)?'#ff7a35':'white')+'" stroke="#103e36" stroke-width="3"/>'+
 [0,1,2,3,4].map(j=>'<text x="'+(20+240*j)+'" y="254" fill="#4d6f68" font-size="15" text-anchor="'+(j===0?'start':j===4?'end':'middle')+'">'+s.times[Math.floor(j*(s.times.length-1)/4)].slice(5,10)+'</text>').join('')+'</svg>'
 $('graph').innerHTML=svg
 $('point').innerHTML='<div><small>Selected reading</small><h3>'+fmt(s.values[cursor])+(ix===2?' bytes':'%')+'</h3></div><div><small>Source time</small><b>'+s.times[cursor].replace('T',' ')+'</b></div><div><small>Anomaly score</small><b>'+(result.scores[cursor]?.toFixed(3)??'Warm-up')+'</b></div><div><small>Alerts so far</small><b>'+alerts.length+(showLabels?' · '+hits.size+' matched':'')+'</b></div>'
 $('alerts').innerHTML=alerts.length?alerts.map(i=>'<button data-jump="'+i+'" class="badge '+(cursor===i?'chosen':'')+'">'+s.times[i].slice(5,16).replace('T',' ')+' · '+(showLabels?(hits.has(i)?'Match':'Unmatched'):'Alert')+'</button>').join(''):'<p>No alerts at this threshold so far.</p>'
 $('scrub').max=last;$('scrub').value=cursor
 $('windowList').innerHTML=showLabels?'<div class="windowhead"><b>Reference windows</b><small>Choose a window to inspect its strongest reading</small></div><div class="windowgrid">'+s.windows.map(([a,b],j)=>{
 const end=Math.min(b,last)
 if(end<a)return '<div>Window '+(j+1)+' · upcoming</div>'
 let peak=a
 for(let k=a+1;k<=end;k++)if(result.scores[k]>result.scores[peak])peak=k
 const triggered=alerts.find(i=>i>=a&&i<=b)
 const state=triggered!==undefined?'Detected':end<b?'In progress':'Missed'
 const why=triggered!==undefined?'Alert '+s.times[triggered].slice(11,16):result.scores[peak]<threshold?'Below threshold':priority&&['Building history','Watch only'].includes(result.reasons[peak])?result.reasons[peak]:'In cooldown'
 return '<button class="win '+(state==='Missed'?'miss':'')+'" data-peak="'+peak+'"><b>'+s.times[a].slice(5,10)+' · '+state+'</b><span>Peak '+result.scores[peak].toFixed(3)+' · '+why+'</span></button>'
 }).join('')+'</div>':''
 $('reason').textContent=priority?(result.reasons[cursor]||'No threshold crossing'):'Watch · broader coverage'
 const what=probe(s.values,cursor,m,threshold)
 $('what').innerHTML=what?'<h4>Would a typical reading change the result?</h4><p>Replacing just this point with the median of the previous 96 readings ('+fmt(what.median)+') changes the score from <b>'+what.observed.toFixed(3)+'</b> to <b>'+what.alternative.toFixed(3)+'</b>. <b class="mint">'+(what.flips?'The threshold decision flips.':'The threshold decision stays the same.')+'</b></p><small>Local simulation only. It tests model sensitivity before alert cooldown, without changing the recorded data.</small>':'<p>The first 96 samples establish the baseline.</p>'
 $('inspect').disabled=!alerts.includes(cursor)
 $('readout').textContent=threshold.toFixed(3)
 $('playback').textContent=timer?'Pause':progress>=1?'Play replay':'Resume'
}
function recalc(){
 cancel();progress=1;result=scan(series[ix].values,{...m,priority,strict},threshold);cursor=result.alerts[0]??series[ix].values.length-1;draw()
}
function select(index,when){priority=true;strict=false;ix=index;pending=when;threshold=m.threshold;showLabels=true}
function mount(open){
 $('lab').innerHTML=`<div class="flex split tools"><div><div class="eyebrow">Real telemetry · AWS replay</div><h2>Replay an anomaly</h2></div><select id="sensor" aria-label="Metric series">${names.map((n,i)=>'<option value="'+i+'" '+(i===ix?'selected':'')+'>'+n+'</option>').join('')}</select></div>
 <p>Run the trained detector on CloudWatch readings. Hide the reference windows to test it blind, then reveal them to see what it missed.</p>
 <section class="panel"><div class="tools split"><div class="tools tiny"><b class="mint">━ Reading</b><b class="coral">● Model alert</b><label><input type="checkbox" id="labels" ${showLabels?'checked':''}> Reference windows</label></div><button class="btn" id="playback">Play replay</button></div>
 <div id="graph"></div><input type="range" id="scrub" aria-label="Selected reading" min="0"><div class="readings" id="point"></div>
 <div class="tools split"><label>Alert policy <select id="policy"><option value="priority">Priority</option><option value="strict">Strict</option><option value="watch">Watch</option></select></label><span id="reason" class="tag green"></span></div>
 <p class="tiny">Priority and Strict check unusual levels and jumps after 288 readings. Strict favors fewer alerts and can miss more events. Watch lists all threshold crossings after warm-up, subject to the same 120-reading cooldown. The median test below evaluates the score alone.</p>
 <div id="windowList"></div><div id="what" class="proof"></div><div class="threshold tools"><label for="threshold">Detection threshold <b id="readout"></b></label><input type="range" id="threshold" min=".3" max=".95" step=".001" value="${threshold}"><button class="link" id="restore">Restore trained threshold</button></div>
 <div class="tools split"><h3>Inspect an alert</h3><button id="inspect" class="btn primary">Investigate selected alert</button></div><div class="tools" id="alerts"></div>
 <p class="tiny">An alert needs supporting logs or run history before Relay can name a cause. A low threshold increases sensitivity. After an alert, the detector waits 120 readings before raising another.</p></section>
 <section class="panel"><h3>Benchmark results at the default threshold</h3><p>Four AWS series used during policy development. Earlier models used a 72-reading cooldown. Interactive changes above do not affect these results.</p>
 <div class="bench"><b>Detector</b><b>Windows found</b><b>Extra alerts</b><b>Event F1</b>
 ${[[m.name,test.test],['Strict',test.comparison.strict],['Watch',test.comparison.adaptive],['Prior hybrid',test.comparison.hybrid],['Original forest',test.comparison.original],['Rolling z-score',test.baseline]].map(([name,r])=>'<span>'+name+'</span><b>'+r.hits+' / '+r.windows+'</b><span>'+r.falseAlarms+'</span><span>'+r.f1.toFixed(3)+'</span>').join('')}</div>
 ${require('./desk').results()}<p class="tiny">Source · Numenta Anomaly Benchmark, realAWSCloudwatch. A window matches once. The detector sees only current and past readings. Dates use the source clock.</p></section>`
 $('windowList').onclick=e=>{const b=e.target.closest('[data-peak]');if(b){cancel();cursor=+b.dataset.peak;draw()}}
 $('policy').value=strict?'strict':priority?'priority':'watch'
 $('policy').onchange=e=>{priority=e.target.value!=='watch';strict=e.target.value==='strict';recalc()}
 $('sensor').onchange=e=>{ix=+e.target.value;recalc()}
 $('threshold').oninput=e=>{threshold=+e.target.value;recalc()}
 $('restore').onclick=()=>{threshold=m.threshold;$('threshold').value=threshold;recalc()}
 $('labels').onchange=e=>{showLabels=e.target.checked;draw()}
 $('scrub').oninput=e=>{cancel();cursor=+e.target.value;draw()}
 $('graph').onclick=e=>{cancel();let b=$('graph').getBoundingClientRect();cursor=Math.round(Math.min(progress,Math.max(0,((e.clientX-b.left)/b.width-.02)/.96))*(series[ix].values.length-1));draw()}
 $('alerts').onclick=e=>{if(e.target.dataset.jump){cancel();cursor=+e.target.dataset.jump;draw()}}
 $('playback').onclick=()=>{
    if(timer){cancel();draw();return}
    if(progress>=1){progress=0;cursor=0}
    timer=setInterval(()=>{if(!$('lab'))return cancel();progress=Math.min(1,progress+.01);cursor=Math.round(progress*(series[ix].values.length-1));if(progress>=1)cancel();draw()},100)
 }
 $('inspect').onclick=()=>{
    if(!result.alerts.includes(cursor))return
    cancel()
    const s=series[ix],component=names[ix],time=s.times[cursor]+'Z',value=s.values[cursor]
    const score=result.scores[cursor].toFixed(4)
    open({id:'NAB-'+ix+'-'+cursor,title:'Anomalous '+component+' reading',signal:{time,component,message:'Metric alarm on '+s.id},edges:[],events:[{component,time,source:'metric',state:'error',message:(strict?'Strict replay':priority?m.name:'Watch replay')+' anomaly score '+score+' crossed '+threshold.toFixed(4)+'. Observed '+value+' at sample '+cursor+' in '+s.id+'. Source clock treated as UTC.'}]},{series:s.id,offset:cursor,value,score:+score,threshold,model:strict?'Strict replay':priority?m.name:'Watch replay',probe:probe(s.values,cursor,m,threshold)})
 }
 recalc()
 if(pending!==null){cursor=pending;pending=null;draw()}
}
module.exports={mount,cancel,select}
