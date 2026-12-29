// The database path is a startup setting, never a URL parameter.
const {DatabaseSync}=require('node:sqlite')
function connect(file,demo=false){
 const db=new DatabaseSync(file,{readOnly:true,allowExtension:false})
 db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=500')
 try{
  if(db.prepare("SELECT type FROM sqlite_schema WHERE name='relay_events'").get()?.type!=='table')throw Error('Missing relay_events table')
  const last=db.prepare('SELECT max(seq) AS id FROM relay_events')
  const frames=db.prepare('SELECT seq,substr(frame,1,16385) AS frame FROM relay_events WHERE seq>? ORDER BY seq LIMIT 100')
  function read(after){
   if(!Number.isSafeInteger(after)||after<0)throw Error('Invalid cursor')
   if((last.get().id??0)<after)throw Error('Source reset')
   if(demo&&!after)after=db.prepare("SELECT coalesce(max(seq)-1,0) AS offset FROM relay_events WHERE json_extract(frame,'$.kind')='lineage'").get().offset
   return frames.all(after).map(({seq,frame})=>{
    if(!Number.isSafeInteger(seq)||typeof frame!=='string'||Buffer.byteLength(frame)>16384)throw Error('Invalid row')
    return {seq,frame}
   })
  }
  return {read,close:()=>db.close()}
 }catch(e){db.close();throw e}
}
module.exports=connect
