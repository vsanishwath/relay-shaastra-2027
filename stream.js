// NDJSON adapter. Each stream belongs to a single environment and lineage graph.
const {createInterface}=require('node:readline')
const intake=require('./src/intake')
if(require.main===module){
 const consume=intake()
 createInterface({input:process.stdin}).on('line',line=>{
   try{
     if(Buffer.byteLength(line)>16384)throw Error()
     const p=consume(JSON.parse(line))
     if(p)console.log(JSON.stringify(p))
   }catch{console.error('Rejected frame. Verify event format and start a fresh stream if necessary.');process.exitCode=1}
 })
}
module.exports=intake
