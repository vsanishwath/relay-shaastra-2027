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
// Use only prior readings for noise, range, jump and seasonal baselines.
function assess(v,i,m){
 if(i<96)return null
 const hybrid=predict(features(v,i),m)
 if(!m.adaptive)return hybrid
 const start=Math.max(0,i-1024),local=Math.max(0,i-384)
 let lo=Infinity,hi=-Infinity,sum=0,sq=0,delta=0,mu=0,ss=0,rough=0,largest=0
 for(let a=i-1;a>=start;a--){
  const w=v[a],step=a===i-1?0:Math.abs(w-v[a+1])
  lo=Math.min(lo,w);hi=Math.max(hi,w);sum+=w;sq+=w*w;delta+=step*step
  if(a>=local){mu+=w;ss+=w*w;rough+=step*step;largest=Math.max(largest,step)}
 }
 const n=i-start,l=i-local,change=Math.abs(v[i]-v[i-1])
 const level=Math.abs(v[i]-sum/n)/Math.sqrt(Math.max(1e-16,sq/n-(sum/n)**2))
 const jump=change/Math.sqrt(delta/n+1e-16)
 let score=Math.min(hybrid,Math.max(level,jump)/5)
 if(i>=288){
  const gap=Math.max(0,v[i]-hi,lo-v[i])/(hi-lo+1e-9)
  score=Math.max(score,Math.min(.55+.5*gap,level/9),Math.min(.5+.15*change/(largest+1e-9),jump/8))
 }
 const sd=Math.sqrt(Math.max(0,ss/l-(mu/l)**2))+1e-9
 // A recurrent signal must be smoother than its total variation.
 if(Math.sqrt(rough/l)<sd){
  let best=.7*sd,season=0
  for(const lag of [12,24,48,96,168,288]){
   if(i<lag*3)break
   let err=0
   const first=Math.max(local,lag)
   for(let a=first;a<i;a++)err+=(v[a]-v[a-lag])**2
   const scale=Math.sqrt(err/(i-first))+1e-9
   if(scale<best){best=scale;season=Math.abs(v[i]-v[i-lag])/scale}
  }
  score=Math.max(score,season*.67/2.5)
 }
 return Math.min(1,score)
}
// Only priority events can turn an ordinary metric into a new error.
// The sensitivity channel keeps the original 3.1 scores and independent cooldown.
function priorityReason(values,scores,i,threshold,strict=false){
 if(i<288)return 'Building history'
 const start=Math.max(0,i-32768),n=i-start,value=values[i],activity=Math.max(0,i-4096)
 let rolling=0,high=-Infinity,low=Infinity
 let hi=-Infinity,lo=Infinity,nearest=Infinity,maxStep=0,total=0,sq=0,diff=0,prior=0
 for(let a=i-1;a>=start;a--){
  const v=values[a],step=a===i-1?0:Math.abs(v-values[a+1])
  hi=Math.max(hi,v);lo=Math.min(lo,v);nearest=Math.min(nearest,Math.abs(value-v))
  if(a>=activity)maxStep=Math.max(maxStep,step);total+=v;sq+=v*v;diff+=step*step
  if(a>=activity&&a<=i-12&&scores[a]>=threshold)prior++
  if(a<=i-5){
   rolling+=v
   if(a<=i-10)rolling-=values[a+5]
   if(a<=i-9){high=Math.max(high,rolling/5);low=Math.min(low,rolling/5)}
  }
 }
 const level=Math.abs(value-total/n)/Math.sqrt(Math.max(1e-10,sq/n-(total/n)**2))
 const step=Math.abs(value-values[i-1]),jump=step/Math.sqrt(diff/n+1e-10)
 const scale=hi-lo+1e-9,peak=Math.max(level,jump)
 const rate=prior/(i-activity)
 const recent=(value+values[i-1]+values[i-2]+values[i-3]+values[i-4])/5
 const trend=Math.max(recent-low,high-recent)/(high-low+1e-9)
 if(Math.max(value-lo,hi-value)/scale>1&&peak>(strict?4:3))return 'Range breakout'
 if(nearest/scale>.05&&peak>4&&rate<(strict ? .001 : .005))return 'Novel level'
 if(jump>8&&step/(maxStep+1e-9)>.25&&rate<.001)return 'Rare jump'
 if(peak>3&&trend>(strict?1.1:1)&&(!strict||rate<.003))return 'Sustained shift'
 return 'Watch only'
}
function qualifies(reason){return ['Range breakout','Novel level','Rare jump','Sustained shift'].includes(reason)}
function scan(values,m,threshold=m.threshold){
 const alerts=[],scores=[],watch=[],reasons={}
 let last=-Infinity,lastWatch=-Infinity
 for(let i=0;i<values.length;i++){
  const score=assess(values,i,m)
  scores.push(score)
  if(score===null||score<threshold)continue
  if(i-lastWatch>=m.cooldown){watch.push(i);lastWatch=i}
  if(m.priority){
   reasons[i]=priorityReason(values,scores,i,threshold,m.strict)
   if(!qualifies(reasons[i]))continue
  }
  if(i-last>=m.cooldown){alerts.push(i);last=i}
 }
 return {alerts,scores,watch,reasons}
}
// Sensitivity probe: replace only the selected measurement with its preceding median.
function probe(values,i,m,threshold=m.threshold){
 if(i<96)return null
 const v=values.slice(i-96,i),order=v.slice().sort((a,b)=>a-b)
 const median=(order[47]+order[48])/2
 const observed=assess(values,i,m)
 const history=values.slice(Math.max(0,i-1024),i)
 const alternative=assess([...history,median],history.length,m)
 return {observed,median,alternative,threshold,flips:(observed>=threshold)!==(alternative>=threshold)}
}
module.exports={features,predict,scan,probe,assess,priorityReason,qualifies}
