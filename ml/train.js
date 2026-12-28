const {terms,vector,scores,classify}=require('../src/predict')
const fs=require('node:fs'),{train,validation,test}=require('./corpus')
const seed=2701
function examples(rows){return rows.flatMap((arr,y)=>arr.map(text=>({text,y})))}
function fit(kind,chars){
 let state=seed
 function rng(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32}
 const data=[],n=train.length
 for(const row of examples(train)){
   data.push(row)
   for(let j=0;j<5;j++){
     const positives=train[row.y], other=train[Math.floor(rng()*n)]
     const noise=other[Math.floor(rng()*other.length)].split(' ')[0]
     data.push({text:row.text+' '+positives[Math.floor(rng()*positives.length)]+(j%2?' '+noise:''),y:row.y})
   }
 }
 const df=new Map(),weights=Object.create(null)
 for(const d of data){
   d.t=terms(d.text,chars)
   for(let w of d.t.keys()){df.set(w,(df.get(w)||0)+1);weights[w]=Array(n).fill(0)}
 }
 const idf=Object.fromEntries([...df].map(([w,count])=>[w,+(1+Math.log((data.length+1)/(1+count))).toFixed(5)]))
 const m={version:'Relay-Router 1.0',kind,chars,classes:n,seed,scale:1,idf,weights}
 for(const d of data)d.x=vector(d.t,m)
 for(let epoch=0;epoch<(kind==='Centroid'?1:14);epoch++){
   for(let i=data.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[data[i],data[j]]=[data[j],data[i]]}
   for(const {x,y} of data){
     const a=scores(x,m),delta=Array(n).fill(0)
     if(kind==='Centroid')delta[y]=1
     else if(kind==='Margin'){
       const second=Math.max(...a.filter((_,i)=>i!==y)),k=a.findIndex((v,i)=>v===second&&i!==y)
       const step=Math.min(.4,Math.max(0,(1+second-a[y])/2))
       delta[y]=step;delta[k]=-step
     }else{
       const sum=a.reduce((s,v)=>s+Math.exp(v),0)
       for(let i=0;i<n;i++)delta[i]=((y===i?1:0)-Math.exp(a[i])/sum)*.6/(1+epoch*.12)
     }
     for(const [w,v] of x)for(let i=0;i<n;i++)weights[w][i]+=v*delta[i]
   }
 }
 for(let i=0;i<n;i++){
   const norm=Math.hypot(...Object.values(weights).map(row=>row[i]))
   for(const row of Object.values(weights))row[i]=+(row[i]/norm).toFixed(6)
 }
 return m
}
function evaluate(m,rows){
 let correct=0,loss=0,misses=[]
 const data=examples(rows),matrix=rows.map(()=>rows.map(()=>0))
 for(const {text,y} of data){
   const res=classify(text,m),pred=res[0].i
   matrix[y][pred]++;loss-=Math.log(res.find(c=>c.i===y).p)
   if(pred===y)correct++;else misses.push({text,actual:y,pred})
 }
 const f1=matrix.map((r,i)=>2*r[i]/(rows[i].length+matrix.reduce((s,t)=>s+t[i],0)))
 return {count:data.length,correct,accuracy:correct/data.length,macroF1:f1.reduce((a,b)=>a+b)/rows.length,loss:loss/data.length,matrix,misses}
}
const runs=[]
for(const kind of ['Centroid','Margin','Softmax'])for(const chars of [false,true]){
 const m=fit(kind,chars)
 const opts=[6,10,15,20,25,30,40].map(scale=>({scale,...evaluate({...m,scale},validation)})).sort((a,b)=>a.loss-b.loss)
 m.scale=opts[0].scale
 const {count,correct,macroF1,loss}=opts[0]
 runs.push({m,kind,chars,count,correct,macroF1,loss,scale:m.scale})
}
runs.sort((a,b)=>b.macroF1-a.macroF1||a.loss-b.loss)
const best=runs[0].m
const report={seed,fragments:examples(train).length,samples:examples(train).length*6,validation:runs.map(({m,...r})=>r),test:evaluate(best,test)}
fs.writeFileSync('ml/model.json',JSON.stringify(best))
fs.writeFileSync('ml/metrics.json',JSON.stringify(report,null,2))
console.table(report.validation)
console.log(best.kind,report.test.correct,report.test.count,report.test.misses)
