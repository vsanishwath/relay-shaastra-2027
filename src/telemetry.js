// Causal features shared across Python training (via ml/features.js), browser, stream and CLI.
// Inputs at position i never depend on later readings or anomaly windows.
function features(v,i){
 if(i<96)return null
 let out=[]
 for(const n of [12,48,96]){
   let sum=0,sq=0,d=0,lo=Infinity,hi=-Infinity
   for(let j=i-n;j<i;j++){
     sum+=v[j];sq+=v[j]**2;lo=Math.min(lo,v[j]);hi=Math.max(hi,v[j])
     if(j>i-n)d+=Math.abs(v[j]-v[j-1])
   }
   const mu=sum/n,scale=Math.max(Math.sqrt(Math.max(0,sq/n-mu*mu)),Math.abs(mu)*1e-6,1e-9)
   const mag=x=>Math.min(50,Math.abs(x)/scale)
   out.push(mag(v[i]-mu),mag(v[i]-v[i-1]),mag((v[i]+v[i-1]+v[i-2])/3-mu),mag(Math.max(0,v[i]-hi,lo-v[i])),mag(d/(n-1)))
   let recent=0,rough=0
   for(let j=i-5;j<=i;j++){recent+=v[j];rough+=Math.abs(v[j]-v[j-1])}
   out.push(mag(recent/6-mu),mag(rough/6))
 }
 return out
}
function predict(x,m){
 let score=m.bias
 for(const tree of m.trees){
   let j=0
   while(tree[j].length>1){
     const [idx,t,l,r]=tree[j]
     j=Math.fround(x[idx])<=t?l:r
   }
   score+=m.rate*tree[j][0]
 }
 const p=m.link==='logit'?1/(1+Math.exp(-score)):score
 if(!m.policy)return p
 const {weight,k}=m.policy
 return weight*p+(1-weight)*x[14]/(x[14]+k)
}
function scan(values,m,threshold=m.threshold){
 const alerts=[],scores=[]
 let last=-Infinity
 for(let i=0;i<values.length;i++){
  const x=features(values,i),score=x?predict(x,m):null
  scores.push(score)
  if(score!==null&&score>=threshold&&i-last>=m.cooldown){alerts.push(i);last=i}
 }
 return {alerts,scores}
}
// Sensitivity probe: replace only the selected measurement with its preceding median.
function probe(values,i,m,threshold=m.threshold){
 if(i<96)return null
 const v=values.slice(i-96,i),order=v.slice().sort((a,b)=>a-b)
 const median=(order[47]+order[48])/2
 const observed=predict(features([...v,values[i]],96),m)
 const alternative=predict(features([...v,median],96),m)
 return {observed,median,alternative,threshold,flips:(observed>=threshold)!==(alternative>=threshold)}
}
module.exports={features,predict,scan,probe}
