// Instrumented local fixture. No repository, service or external data is accessed.
function contractLab(input,now=new Date()){
 if(typeof input!=='string'||input.length>500)throw Error('Use at most 500 characters.')
 const raw=input.split(',').map(x=>x.trim())
 if(!raw.length||raw.length>40||raw.some(x=>!/^\d{1,6}(?:\.\d{1,2})?$/.test(x)))throw Error('Enter 1–40 comma-separated nonnegative numbers with at most six digits and two decimal places.')
 const time=n=>new Date(now.getTime()-n*60000).toISOString()
 const repo='local-fixture',path='schema/units.json',field='units'
 const component='Shipment reader',signalNode='Dispatch summary'
 const before=field+': integer',after=field+': string'
 const consumer=x=>Number.isSafeInteger(x)
 const invalid=raw.filter(x=>!consumer(x)).length
 const events=[{component,source:'change',state:'change',time:time(16),message:'Producer schema switched '+field+' from integer to string.',repo,path,before,after},
 {component,source:'log',state:invalid?'error':'ok',time:time(15),message:'Reader type mismatch. Received '+invalid+' text values instead of integers.'},
 {component,source:'schema',state:'error',time:time(14),message:'Contract requires an integer for '+field+'. Input schema declares string.'},
 {component:signalNode,source:'run',state:'error',time:time(8),message:'No new input for the scheduled refresh.'}]
 const samples=[]
 for(let j=0;j<raw.length;j+=4){
  const batch=raw.slice(j,j+4)
  const hundredths=batch.map(x=>Math.round(Number(x)*100))
  const accepted=hundredths.filter(x=>consumer(x/100))
  const total=a=>a.reduce((v,x)=>v+x,0)
  // The last field is a scenario assumption. It is not a measured duration.
  samples.push([batch.length,accepted.length,total(hundredths),total(accepted),5])
 }
 return {id:'LAB-'+now.getTime().toString(36),title:'Dispatch totals blocked by a type change',signal:{time:time(0),component:signalNode,message:'Dispatch summary unavailable',sla:10,delay:16,impact:'high'},edges:[[component,signalNode],[component,'Weekly totals']],events,trial:{target:repo+'/'+path,from:after,to:before,samples}}
}
module.exports=contractLab
