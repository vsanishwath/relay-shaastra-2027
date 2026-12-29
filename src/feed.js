// Same intake for file replay and the optional same-origin SQLite bridge.
const intake=require('./intake')
let timer,epoch=0
function stop(){clearTimeout(timer);epoch++}
function mount({host,bundle,add,esc}){
 stop()
 const $=id=>document.getElementById(id)
 host.innerHTML='<div class="workspace-title"><div class="eyebrow">Read-only intake</div><h2>Incident stream</h2><p>Monitor live measurements, load a file or replay an incident. Each signal creates a review of the evidence available at that moment.</p></div>'+
 (document.documentElement.dataset.live==='sqlite'?'<div class="panel"><div class="tools"><button class="btn primary" id="liveDb">Connect live SQLite</button><label>Next connection <select id="livePolicy"><option value="priority">Priority</option><option value="strict">Strict</option></select></label><span id="liveSample" aria-live="polite">Read-only · waiting for connection</span></div></div>':'<div class="panel"><b>Live database · local mode</b><p>Run <code>node live-demo.js</code> in the project with Node 24. Open the local Incident stream and choose Connect live SQLite. This preview has no database connection.</p></div>')+
 '<div class="panel"><div class="tools"><button class="btn primary" id="playFeed">Replay billing incident</button><button class="btn" id="loadFeed">Open NDJSON</button>'+(window.showOpenFilePicker?'<button class="btn" id="followFeed">Follow local file</button>':'')+'<button class="btn" id="stopFeed">Stop</button><input type="file" id="feedFile" accept=".ndjson,.jsonl" hidden></div><p class="tiny">Use de-identified data only. The file stays on this device. Leaving this view stops intake.</p><div class="feedstate" id="feedstate" role="status">Waiting for a source</div><div id="snapshots"></div><h4>Recent observations</h4><div id="observations"></div></div>'
 let count,signals,consume,mode
 const status=t=>$('feedstate').textContent=t
 function begin(label,strict=false){
  stop();mode=label;count=signals=0
  $('snapshots').innerHTML=$('observations').innerHTML=''
  consume=intake((b,p)=>{
   if(signals>=30)throw Error()
   signals++
   const id=add(b,p,mode)
   $('snapshots').insertAdjacentHTML('afterbegin','<a class="snapshot" href="#case-'+id+'"><strong>'+esc(p.title)+'</strong><span>'+esc(p.domain)+'</span><b>'+esc(p.diagnosis.confidence)+' confidence</b><span>'+esc(p.recommendation.disposition)+' →</span></a>')
  },strict)
  status(label+' · waiting for frames')
  return epoch
 }
 function ingest(line){
  if(!line.trim())return
  if(new TextEncoder().encode(line).length>16384||count>=2500)throw Error()
  const frame=JSON.parse(line)
  consume(frame);count++
  const row=document.createElement('div')
  const kind=frame.kind==='event'?frame.event.source:frame.kind
  const types=['alert','metric','run','log','history','code','config','data','schema','change','lineage','signal']
  row.textContent='Frame '+count+'  /  '+(types.includes(kind)?kind:'other')
  const box=$('observations');box.prepend(row);if(box.children.length>7)box.lastChild.remove()
  status(mode+' · '+count+' frames · '+signals+(signals===1?' review':' reviews'))
 }
 function fail(){stop();status('Stopped. Check the frame format, file limits and ordering. Previously completed reviews are preserved.')}
 $('stopFeed').onclick=()=>{stop();if($('liveSample'))$('liveSample').textContent='Disconnected';status('Intake stopped. Reviews remain in the workspace.')}
 if($('liveDb'))$('liveDb').onclick=()=>{
  const strict=$('livePolicy').value==='strict'
  const token=begin('SQLite',strict)
  let after=0,last=Date.now()
  $('liveSample').textContent='Connecting…'
  async function poll(){
   try{
    const response=await fetch('/live?after='+after,{headers:{'X-Relay-Read':'1'},cache:'no-store',signal:AbortSignal.timeout(5000)})
    if(!response.ok)throw Error()
    const {rows,demo}=await response.json()
    if(token!==epoch)return
    mode=(demo?'Live SQLite · controlled fault':'Live SQLite')+(strict?' · Strict':' · Priority')
    for(const {seq,frame} of rows){
     if(seq<=after)throw Error()
     const obj=JSON.parse(frame)
     ingest(frame);after=seq;last=Date.now()
     if(obj.kind==='event'&&obj.event.metric==='free_bytes'&&Number.isFinite(obj.event.value))
      $('liveSample').textContent=(obj.event.value/1048576).toFixed(1)+' MiB available · '+new Date(obj.event.time).toLocaleTimeString()
    }
    if(count>=2400||signals>=30){stop();status('Session limit reached. Export reviews before reconnecting.');return}
    status(mode+' · '+count+' frames · '+signals+(signals===1?' review':' reviews')+(Date.now()-last>10000?' · no new data for 10 seconds':''))
    timer=setTimeout(poll,rows.length===100?100:1000)
   }catch{if(token===epoch){stop();status('Live source unavailable or invalid. Check the SQLite feed and start node live-demo.js locally.')}}
  }
  poll()
 }
 $('playFeed').onclick=()=>{
  const token=begin('Synthetic replay')
  const signal={kind:'signal',id:bundle.id,title:bundle.title,signal:bundle.signal}
  const frames=[{kind:'lineage',edges:bundle.edges},{kind:'event',event:bundle.events[3]},signal,{kind:'event',event:bundle.events[4]},signal,{kind:'event',event:bundle.events[2]},...bundle.events.slice(5,9).map(event=>({kind:'event',event})),{...signal,trial:bundle.trial}]
  function tick(){
   if(token!==epoch)return
   try{ingest(JSON.stringify(frames.shift()))
    if(frames.length)timer=setTimeout(tick,650)
    else status('Replay complete · 3 snapshots · select a review to inspect evidence')
   }catch{fail()}
  }
  tick()
 }
 async function read(source,follow){
  const token=begin(follow?'Following file':'File replay')
  let prefix=''
  async function poll(){
   try{
    const file=await source()
    if(token!==epoch)return
    if(file.size>2000000)throw Error()
    const content=await file.text()
    if(token!==epoch)return
    if(!content.startsWith(prefix))throw Error()
    const end=follow?content.lastIndexOf('\n')+1:content.length
    for(const line of content.slice(prefix.length,end).split('\n'))ingest(line)
    prefix=content.slice(0,end)
    if(follow)timer=setTimeout(poll,1200)
    else status('File complete · '+count+' frames · '+signals+(signals===1?' review':' reviews'))
   }catch{if(token===epoch)fail()}
  }
  await poll()
 }
 $('loadFeed').onclick=()=>$('feedFile').click()
 $('feedFile').onchange=e=>{const file=e.target.files[0];if(file)read(()=>file,false);e.target.value=''}
 if($('followFeed'))$('followFeed').onclick=async()=>{
  const tok=epoch
  try{const [h]=await window.showOpenFilePicker({multiple:false});if(tok===epoch)read(()=>h.getFile(),true)}
  catch(e){if(tok===epoch&&e.name!=='AbortError')fail()}
 }
}
module.exports={mount,stop}
