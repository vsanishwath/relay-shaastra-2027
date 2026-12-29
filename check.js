// Offline verification. No network, cloud account or Python needed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {investigate}=require('./src/engine')
const {performance}=require('node:perf_hooks')
const run=(file,opts={})=>execFileSync(process.execPath,[file],{cwd:__dirname,encoding:'utf8',windowsHide:true,...opts})
for(const file of ['run','stream','real','review','live'])run('tests/'+file+'.js',{stdio:'inherit'})
const probes=JSON.parse(run('tests/challenge.js'))
assert.deepEqual(probes,require('./docs/challenge.json'))
const cases=fs.readdirSync(path.join(__dirname,'examples')).filter(n=>n.endsWith('.json')).map(n=>require('./examples/'+n))
let calls=0,tokens=0
for(const b of cases){
 const p=investigate(b),base='./sample-reports/'+b.id+'/'
 const q=require(base+'package.json')
 tokens+=p.usage.tokens
 calls+=p.usage.toolCalls
 delete p.usage.elapsedMs
 delete q.usage.elapsedMs
 assert.deepEqual(p,q)
 assert.deepEqual(p.trace,require(base+'trace.json'))
 const view=fs.readFileSync(path.join(__dirname,base,'review.html'),'utf8')
 assert(view.includes(b.id)&&view.includes('Remediation review'))
}
const times=[]
for(let i=0;i<10;i++)for(const b of cases){
 const start=performance.now()
 investigate(b)
 times.push(performance.now()-start)
}
times.sort((a,b)=>a-b)
console.log(JSON.stringify({cases:cases.length,calls,tokens,probes:probes.groups,latencyMs:{runs:times.length,median:times[Math.floor(times.length*.5)],p95:times[Math.ceil(times.length*.95)-1]}},null,2))
