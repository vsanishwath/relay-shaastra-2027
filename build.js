const fs=require('node:fs')
const read=p=>fs.readFileSync(p,'utf8')
const sources=['app','desk','feed','intake','monitor','reviewer','round','contract','concepts','predict','engine','books','art','lab','telemetry','robustness'].map(k=>JSON.stringify('./'+k)+':function(module,require){\n'+read('src/'+k+'.js')+'\n}')
const data={workflow:read("docs/workflow.svg"),policies:read("docs/policies.svg"),...Object.fromEntries(['router','scorecard','history','detector','detector-report','replay'].map(k=>['../ml/'+k+'.json',require('./ml/'+k+'.json')])),examples:Array.from({length:11},(_,i)=>require('./examples/INC-'+(1048-i)+'.json'))}
const js='(()=>{const sources={'+sources.join(',')+'},cache='+JSON.stringify(data).replaceAll('<','\\u003c')+';function require(k){if(!Object.hasOwn(cache,k)){const m={};sources[k](m,require);cache[k]=m.exports}return cache[k]}require("./app")})();'
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/index.html',read('src/page.html').replace('/*STYLE*/',()=>read('src/style.css')+read('src/lab.css')+read('src/round.css')+read('src/desk.css')).replace('/*SCRIPT*/',()=>js))
