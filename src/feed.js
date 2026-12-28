// Same intake as the Node stream adapter. Only a user-selected file can be followed.
const intake=require('./intake')
let timer,epoch=0
function stop(){clearTimeout(timer);epoch++}
function mount({host,bundle,add,esc}){
 stop()
 const $=id=>document.getElementById(id)
 host.innerHTML='<div class="workspace-title"><div class="eyebrow">Read-only intake</div><h2>Incident stream</h2><p>Follow an append-only NDJSON file or replay a synthetic incident. A signal creates a frozen review at that moment.</p></div>'+
 '<div class="panel"><div class="tools"><button class="btn primary" id="playFeed">Replay billing incident</button><button class="btn" id="loadFeed">Open NDJSON</button>'+(window.showOpenFilePicker?'<button class="btn" id="followFeed">Follow local file</button>':'')+'<button class="btn" id="stopFeed">Stop</button><input type="file" id="feedFile" accept=".ndjson,.jsonl" hidden></div><p class="tiny">Use de-identified data only. The file stays on this device. Leaving this view stops intake.</p><div class="feedstate" id="feedstate" role="status">Waiting for a source</div><div id="snapshots"></div><h4>Recent observations</h4><div id="observations"></div></div>'
 let count,signals,consume,mode
 const status=t=>$('feedstate').textContent=t
 function begin(label){
  stop();mode=label;count=signals=0
  $('snapshots').innerHTML=$('observations').innerHTML=''
  consume=intake((b,p)=>{
   if(signals>=30)throw Error()
   signals++
   const id=add(b,p,mode)
   $('snapshots').insertAdjacentHTML('afterbegin','<a class="snapshot" href="#case-'+id+'"><strong>'+esc(p.title)+'</strong><span>'+esc(p.domain)+'</span><b>'+esc(p.diagnosis.confidence)+' confidence</b><span>'+esc(p.recommendation.disposition)+' →</span></a>')
  })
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
  status(mode+' · '+count+' frames · '+signals+' reviews')
 }
 function fail(){stop();status('Stopped. Check the frame format, file limits and ordering. Previously completed reviews are preserved.')}
 $('stopFeed').onclick=()=>{stop();status('Intake stopped. Reviews remain in the workspace.')}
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
    else status('File complete · '+count+' frames · '+signals+' reviews')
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
