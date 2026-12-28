// Operator controls the trusted checkout, full commit hashes and exact file. No bundle-supplied path goes to Git.
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {investigate}=require('./src/engine')
function verify(b,checkout,oldRev,newRev,filename){
 if(![oldRev,newRev].every(r=>/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(r))||
 !/^[\w./-]+$/.test(filename)||filename.startsWith('/')||filename.split('/').some(x=>!x||x==='..'||x==='.git'))throw Error('Use full hashes and a relative tracked file')
 function read(rev){
   return execFileSync('git',['--no-pager','--no-lazy-fetch','--no-replace-objects','-C',checkout,'cat-file','blob',rev+':'+filename],{timeout:3500,maxBuffer:1048576,windowsHide:true,encoding:'utf8',env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:''}}).split(/\r?\n/).map(s=>s.trim())
 }
 const old=read(oldRev),now=read(newRev)
 const copy=structuredClone(b)
 let checks=0
 for(const e of copy.events){
   if(e.path!==filename||e.state!=='change')continue
   checks++
   const a=e.before?.trim(),z=e.after?.trim()
   const match=a&&z&&old.includes(a)&&now.includes(z)&&!old.includes(z)&&!now.includes(a)
   if(!match){e.state='info';delete e.repo;delete e.path;delete e.before;delete e.after;e.message='Claimed change did not match the selected Git snapshots.'}
   copy.events.push({component:e.component,source:'code',time:e.time,state:'info',message:'Git '+oldRev.slice(0,10)+' to '+newRev.slice(0,10)+(match?' confirms both supplied line changes.':' does not verify the supplied change.'),path:filename})
 }
 if(!checks)throw Error('No change event matches this file')
 const p=investigate(copy)
 p.trace.splice(1,0,{stage:'Investigate',action:'Read two Git blobs for line comparison',refs:p.evidence.filter(e=>e.source==='code'&&e.path===filename).map(e=>e.ref),tool:true})
 p.usage.toolCalls++;p.usage.gitBlobReads=2
 return p
}
if(require.main===module){
 const [input,...args]=process.argv.slice(2),start=performance.now()
 try{
   const p=verify(JSON.parse(fs.readFileSync(input,'utf8')),...args)
   p.usage.elapsedMs=+(performance.now()-start).toFixed(2);console.log(JSON.stringify(p,null,2))
 }catch{console.error('Verification failed. Check bundle, Git version, checkout, hashes and path.');process.exitCode=1}
}
module.exports=verify
