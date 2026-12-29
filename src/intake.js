const {investigate}=require('./engine')
function intake(onSnapshot,strict=false){
 const metricMonitor=require('./monitor')
 let edges=[],events=[],monitor=metricMonitor(strict)
 return function consume(frame){
   if(frame.kind==='lineage'){
     if(!Array.isArray(frame.edges)||frame.edges.length>300)throw Error('Invalid lineage')
     edges=frame.edges;events=[];monitor=metricMonitor(strict);return
   }
   if(frame.kind==='event'){
     const e=monitor({...frame.event})
     if(e.source==='metric'&&Number.isFinite(e.value)&&Number.isFinite(e.upper)&&e.value>e.upper){
       e.state='error';e.message=String(e.message||'Metric')+' measured '+e.value+' above '+e.upper
     }
     events.push(e);if(events.length>1500)events.shift();return
   }
   if(frame.kind!=='signal')throw Error('Unexpected frame')
   const b={id:frame.id,title:frame.title,trial:frame.trial,signal:frame.signal,edges,events:events.slice()}
   const result=investigate(b)
   if(onSnapshot)onSnapshot(b,result)
   return result
 }
}
module.exports=intake
