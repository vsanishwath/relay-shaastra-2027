const cues=require('./concepts')
function inputs(text,m){
 const xs=terms(text,m.chars)
 if(m.cueWeight)cues(text).forEach((n,i)=>{if(n)xs.set('domain '+(i+1),m.cueWeight*Math.sqrt(n))})
 return xs
}
function terms(text,chars){
 const words=text.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z]+|[0-9]{3}/g)||[]
 const out=new Map()
 for(const w of words){
   if(w.length<2 || /^(the|on|of|from|is|in|to|for|at|an|as|with|has|and|this|was|by|are|it|no|after|since|new|not|out|did|now|during|we|when|be|can|every|but)$/.test(w))continue
   out.set(w,1)
   if(chars && w.length>=4){
     const s='^'+w+'$'
     for(let j=0;j<s.length-2;j++)out.set('#'+s.slice(j,j+3),.31)
   }
 }
 return out
}
function vector(words,model){
 let entries=[],norm=0
 for(let [w,v] of words)if(Object.hasOwn(model.idf,w)){
   let x=model.idf[w]*v;entries.push([w,x]);norm+=x*x
 }
 return entries.map(([w,x])=>[w,x/Math.sqrt(norm)])
}
function scores(xs,m){
 const a=Array(m.classes).fill(0)
 for(let [w,x] of xs)for(let i=0;i<a.length;i++)a[i]+=m.weights[w][i]*x
 return a
}
function classify(text,m){
 const xs=vector(inputs(text,m),m), raw=scores(xs,m), max=Math.max(...raw)
 const e=raw.map(v=>Math.exp((v-max)*m.scale)),sum=e.reduce((a,b)=>a+b)
 return e.map((v,i)=>({i,p:v/sum})).sort((a,b)=>b.p-a.p)
}
// Exact per-word contributions to the winning vs runner-up linear margin.
function explain(text,m){
 const ordered=classify(text,m),xs=vector(inputs(text,m),m)
 const [a,b]=ordered
 const rows=xs.map(([word,x])=>({word,delta:x*(m.weights[word][a.i]-m.weights[word][b.i])*m.scale}))
 return {leader:a.i,next:b.i,margin:rows.reduce((s,r)=>s+r.delta,0),terms:rows.filter(x=>x.delta>0).sort((u,v)=>v.delta-u.delta).slice(0,4)}
}
module.exports={terms,inputs,vector,scores,classify,explain}
