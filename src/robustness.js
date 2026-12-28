const {terms}=require('./predict'),history=require('../ml/history.json'),books=require('./books')
const generic=new Set('missed missing fail fails failed failing previously while requested expected recent requires application customer customers during three blocked waiting after issue issues incident root cause caused problem change recent deployed preliminary analysis change identified from related service services failure failures faulty internal triggered errors investigation outage during after determined identified users database error'.split(' '))
function stem(s){return s.replace(/(ations?|ments?|ingly|ing|ed|ion|es|s)$/,'').slice(0,10)}
function prior(p){
 const docs=[...p.evidence.filter(e=>['error','change'].includes(e.state)&&e.source!=='history'&&e.component===p.diagnosis.component).map(e=>e.message),p.signal.message].join(' ')
 const words=new Map([...terms(docs,false).keys()].filter(w=>w.length>=4&&!generic.has(w)).map(w=>[stem(w),w]))
 if(!words.size)return []
 if(!p.diagnosis.component)return []
 return history.filter(d=>books[d.y].name===p.domain).map(d=>{
   const shared=[...new Set(d.words.filter(w=>!generic.has(w)&&words.has(stem(w))).map(w=>words.get(stem(w))))]
   return {provider:d.provider,key:d.key,date:d.date,domain:books[d.y].name,shared,score:shared.length/Math.sqrt(d.words.length*words.size)}
 }).filter(d=>d.shared.length>=2&&d.score>=.085).sort((a,b)=>b.score-a.score).slice(0,3)
}
// Every replay uses the same immutable time cutoff and graph. No inferred evidence is added.
function stress(bundle,p,core){
 const types=[...new Set(p.evidence.filter(e=>p.recommendation.refs.includes(e.ref)).map(e=>e.source))]
 const checks=[]
 const run=removed=>{
   const result=core(bundle,new Set(removed))
   const stable=result.domain===p.domain&&result.diagnosis.component===p.diagnosis.component
   const item={removed,domain:result.domain,component:result.diagnosis.component,confidence:result.diagnosis.confidence,stable,targetRetained:!!result.recommendation.target&&result.recommendation.target===p.recommendation.target,gaps:result.diagnosis.missing,toolCalls:result.usage.toolCalls}
   checks.push(item)
   return !stable
 }
 if(p.diagnosis.component){
   types.forEach(s=>run([s]))
   if(!checks.some(x=>!x.stable)){
     outer: for(let j=0;j<types.length;j++)for(let k=j+1;k<types.length;k++){
       if(checks.length>=18||run([types[j],types[k]]))break outer
     }
   }
 }
 const singles=checks.filter(c=>c.removed.length===1)
 return {types,singles:singles.length,retained:singles.filter(c=>c.stable).length,firstBreak:checks.find(c=>!c.stable)?.removed||null,checks}
}
module.exports={prior,stress}
