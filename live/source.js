// Standalone example producer. Never imported by the read-only adapter.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
function start(file){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA busy_timeout=800;
 CREATE TABLE measurements(seq INTEGER PRIMARY KEY,free_bytes INTEGER NOT NULL) STRICT;
 CREATE TABLE relay_events(seq INTEGER PRIMARY KEY, frame TEXT NOT NULL) STRICT;`)
 const emit=frame=>db.prepare('INSERT INTO relay_events(frame) VALUES (?)').run(JSON.stringify(frame))
 const edges=[['Memory collector','Capacity mart'],['Capacity mart','Ops dashboard']]
 let run=0,previous=0
 function tick(){
  run++
  const now=new Date().toISOString(),value=os.freemem()
  const event=(source,state,message,extra={})=>emit({kind:'event',event:{component:'Memory collector',time:now,source,state,message,...extra}})
  db.exec('BEGIN IMMEDIATE')
  try{
   if(run%15===1)emit({kind:'lineage',edges})
   const inject=run%15===4
   if(inject)event('change','change','Producer schema changed free_bytes from integer to string.',{repo:'relay-shaastra-2027',path:'live/source.js',before:'free_bytes: integer',after:'free_bytes: string'})
   event('metric','info','Available host memory in bytes',{value,metric:'free_bytes'})
   const payload=inject?Math.round(value/1048576)+' MiB':value
   try{
    db.prepare('INSERT INTO measurements(free_bytes) VALUES (?)').run(payload)
    previous=run
    event('run','ok','Collector batch '+run+' committed to the capacity table.')
   }catch(err){
    if(!inject||!err.message.includes('cannot store TEXT'))throw err
    const type=db.prepare("SELECT type FROM pragma_table_info('measurements') WHERE name='free_bytes'").get().type
    event('log','error','Batch '+run+' type mismatch. '+err.message)
    event('schema','error','Schema requires '+type+' for free_bytes. Received '+typeof payload+' instead.')
    event('run','info','Refresh waiting for upstream output. Last successful batch '+previous+'.',{component:'Capacity mart'})
    event('alert','error','Capacity dashboard refresh blocked by rejected input.',{component:'Ops dashboard'})
    emit({kind:'signal',id:'LIVE-'+run,title:'Capacity refresh blocked · batch '+run,signal:{time:now,component:'Ops dashboard',impact:'high',message:'A new measurement failed to reach the dashboard.'}})
   }
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {tick,close:()=>db.close()}
}
if(require.main===module){
 const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'relay-source-')),'capacity.sqlite')
 const source=start(file)
 source.tick()
 process.send?.(file)
 console.log('Local training pipeline · real free memory, controlled schema error every 15 samples')
 const timer=setInterval(source.tick,2000)
 const close=()=>{clearInterval(timer);source.close();process.exit(0)}
 process.on('disconnect',close);process.on('SIGINT',close)
}
module.exports=start
