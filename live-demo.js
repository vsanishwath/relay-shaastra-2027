// Run two independent processes. Only the example data producer owns a writer.
const {fork}=require('node:child_process')
const source=fork(require.resolve('./live/source'),[],{windowsHide:true})
source.once('message',file=>{
 const server=require('./serve')(file,true)
 source.once('exit',()=>server.close())
 server.on('close',()=>{if(source.connected)source.disconnect()})
})
process.once('SIGINT',()=>{if(source.connected)source.disconnect()})
