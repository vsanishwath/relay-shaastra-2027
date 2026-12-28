// Local preview. No directory browsing, upload or file path requests.
const http=require('node:http'),fs=require('node:fs')
const html=fs.readFileSync(__dirname+'/dist/index.html'),port=4182
http.createServer((req,res)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(req.url)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"frame-ancestors 'none'"})
 res.end(req.method==='HEAD'?'':html)
}).listen(port,'127.0.0.1',()=>console.log('Relay is running at http://127.0.0.1:'+port+'/'))
