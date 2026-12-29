const detector=require('../ml/detector.json'),{assess,priorityReason,qualifies}=require('./telemetry')
// The caller supplies ordered readings separately from incident labels. A detector alarm
// adds one observation, never an independent cause or a change target.
function metricMonitor(strict=false){
 const series=new Map()
 return event=>{
   if(event?.source!=='metric'||!Number.isFinite(event.value)||!event.metric)return event
   if(typeof event.metric!=='string'||event.metric.length>70||Math.abs(event.value)>1e50)throw Error('Metric format')
   const key=JSON.stringify([event.component,event.metric])
   if(!series.has(key)&&series.size>=100)throw Error('Too many metrics')
   const a=series.get(key)||{v:[],scores:[],last:-Infinity,n:0,time:-Infinity}
   const stamp=Date.parse(event.time)
   if(!Number.isFinite(stamp)||stamp<a.time)throw Error('Unordered readings')
   a.time=stamp;a.v.push(event.value);a.n++
   if(a.v.length>32769){a.v.shift();a.scores.shift()}
   series.set(key,a)
   if(a.v.length<97){a.scores.push(null);return event}
   const score=assess(a.v,a.v.length-1,detector)
   a.scores.push(score)
   if(score<detector.threshold||a.n-a.last<detector.cooldown)return event
   const reason=priorityReason(a.v,a.scores,a.v.length-1,detector.threshold,strict)
   if(detector.priority&&!qualifies(reason))return {...event,watchReason:reason}
   a.last=a.n
   return {...event,state:'error',message:event.message+' · '+event.metric+' anomaly score '+score.toFixed(3)+' at '+event.value+' (NAB '+detector.name+')'}
 }
}
module.exports=metricMonitor
