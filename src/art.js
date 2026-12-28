// Isometric circuit board built from projected paths. Everything scales with the viewBox.
module.exports=function artwork(){
 const pts=(p)=>p.map(([x,y])=>[320+x-y,245+(x+y)*.49].join(',')).join(' ')
 const traces=[]
 for(let i=0;i<4;i++){
  for(let j=-3;j<=3;j++){
   let path=[[55,j*14],[121+Math.abs(j)*7,j*14],[152+Math.abs(j)*7,j*23],[193+Math.abs(j)*17,j*23],[227+Math.abs(j)*23,j*33],[360,j*33]]
   for(let k=0;k<i;k++)path=path.map(([x,y])=>[-y,x])
   let line=pts(path),[x,y]=line.split(' ')[3].split(',')
   traces.push('<polyline points="'+line+'" fill="none" stroke="#75b6ad" stroke-width="1" opacity=".48"/><circle cx="'+x+'" cy="'+y+'" r="3.4" stroke="#68a99d" fill="white"/>'+(j===0||j===-2?'<polyline class="pulse" points="'+line+'" fill="none" stroke="#07ab86" stroke-width="2.5" stroke-dasharray="15 510"/>':''))
  }
 }
 function tile(y,n){
   const hot=n===1, ink=hot?'#ec693c':'#05997d',edge=hot?'amber':'emerald',face=hot?'warm':n?'ice':'glass'
   const shape='M-151 -9 L-16 -75 Q0 -83 16 -75 L151 -9 Q169 0 151 9 L16 75 Q0 83 -16 75 L-151 9 Q-169 0 -151 -9Z'
   let bars=''
   for(let x=0;x<20;x++)for(let dir of [-1,1])bars+='<path d="M'+dir*(23+6.4*x)+' '+(76-x*3.13)+'v11" stroke="white" stroke-width="1" opacity=".6"/>'
   return '<g transform="translate(320 '+y+')"><path transform="translate(0 33)" d="'+shape+'" fill="'+ink+'" opacity=".32" filter="url(#blur)"/>'+
   '<path fill="url(#'+edge+')" stroke="'+ink+'" stroke-width=".9" d="M-160 0V20Q-160 25 -151 29L-16 95Q0 103 16 95L151 29Q160 25 160 20V0Z"/>'+bars+
   '<path transform="translate(0 15)" fill="none" stroke="white" stroke-width="1.6" opacity=".65" d="'+shape+'"/>'+
   '<path d="'+shape+'" fill="url(#'+face+')" stroke="'+ink+'" stroke-width="1.2"/>'+
   '<path d="'+shape+'" fill="none" stroke="white" stroke-width="2.4" transform="scale(.974)"/>'+
   '<path d="'+shape+'" fill="none" stroke="'+ink+'" opacity=".6" stroke-dasharray="3 4" transform="scale(.88)"/>'+
   '<path d="'+shape+'" fill="url(#dots)" transform="scale(.85)"/>'+
   (n===0?'<g stroke="#087a65" fill="#d6fff4" stroke-width="3.5"><path d="M-34 -14V14A34 13 0 0 0 34 14V-14"/><path d="M-34 0A34 13 0 0 0 34 0" fill="none"/><ellipse cy="-14" rx="34" ry="13"/></g>':'')+
   '<g fill="white"><circle cx="-126" cy="31" r="2.4"/><circle cx="-118" cy="35" r="2.4"/><circle cx="-110" cy="39" r="2.4"/></g></g>'
 }
 return `<svg viewBox="0 0 640 460" class="chip" role="img" aria-label="A schema fault traced between a source and a downstream dataset" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <pattern id="board" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12L24 0 48 12 24 24Z" stroke="#9ecbc0" opacity=".31" fill="none" stroke-width=".7"/></pattern>
 <pattern id="dots" width="10" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#187760" opacity=".32"/></pattern>
 <radialGradient id="fade"><stop offset=".4" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
 <mask id="soft"><ellipse cx="320" cy="234" rx="343" ry="233" fill="url(#fade)"/></mask>
 <filter id="blur" x="-60%" y="-90%" width="220%" height="300%"><feGaussianBlur stdDeviation="13"/></filter>
 <linearGradient id="glass" x2=".75" y2="1"><stop stop-color="#f7fffe"/><stop offset=".42" stop-color="#ccfff0"/><stop offset=".72" stop-color="#86e5cb"/><stop offset="1" stop-color="#bafff0"/></linearGradient>
 <linearGradient id="ice" x2=".7" y2="1"><stop stop-color="#b8f7e4"/><stop offset=".6" stop-color="#54c9ad"/><stop offset="1" stop-color="#ccfff3"/></linearGradient>
 <linearGradient id="warm" x2=".65" y2="1"><stop stop-color="#fff3e2"/><stop offset=".6" stop-color="#ffab7b"/><stop offset="1" stop-color="#ffe4c4"/></linearGradient>
 <linearGradient id="emerald"><stop stop-color="#9fffe5"/><stop offset=".04" stop-color="#45c5aa"/><stop offset=".46" stop-color="#0d9b84"/><stop offset=".5" stop-color="#8ffff0"/><stop offset=".54" stop-color="#00745e"/><stop offset=".96" stop-color="#00af90"/><stop offset="1" stop-color="#92ffdf"/></linearGradient>
 <linearGradient id="amber"><stop stop-color="#ffdbb2"/><stop offset=".04" stop-color="#ff9b5b"/><stop offset=".46" stop-color="#ff6e32"/><stop offset=".5" stop-color="#fff4d2"/><stop offset=".54" stop-color="#d44b23"/><stop offset=".96" stop-color="#ff8342"/><stop offset="1" stop-color="#ffe3b3"/></linearGradient>
 </defs>
 <g mask="url(#soft)"><rect width="640" height="460" fill="url(#board)"/>${traces.join('')}</g>
 <ellipse cx="320" cy="353" rx="148" ry="54" fill="#058c6e" opacity=".17" filter="url(#blur)"/>
 <path d="M160 112V311M480 112V311M320 190V380" stroke="#21a78e" stroke-dasharray="4 4" opacity=".7"/>
 ${tile(307,2)}${tile(214,1)}${tile(121,0)}
 <g stroke="#248c75" fill="none"><path d="M403 95l52 -33h49"/><circle cx="403" cy="95" r="5" fill="#05a283" stroke="white" stroke-width="2"/>
 <path d="M206 345l-47 32H95"/><circle cx="206" cy="345" r="5" fill="#05a283" stroke="white" stroke-width="2"/></g>
 <path d="M422 256l45 26h52" fill="none" stroke="#e95c29" stroke-width="1.5"/>
 <circle cx="422" cy="256" r="12" fill="#ff6b32" opacity=".25"/><circle cx="422" cy="256" r="6" fill="#f06225" stroke="white" stroke-width="2"/>
 <g font-size="14" font-family="Consolas,monospace" fill="#31625a"><text x="469" y="54">Source</text><text x="94" y="397">Downstream</text></g>
 <g transform="translate(479 263)"><rect rx="9" width="150" height="38" fill="#fff7f0" stroke="#f5a783"/><path d="M15 25l8-14 8 14Z" fill="#eb5e24"/><path d="M23 16v4m0 1.5v1.5" stroke="white" stroke-width="2"/><text x="39" y="24" font-size="15" font-family="Segoe UI,Arial" font-weight="600" fill="#b44516">Schema drift</text></g></svg>`
}
