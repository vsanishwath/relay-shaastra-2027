// Local preview. No directory browsing, upload or file path requests.
const http=require('node:http'),fs=require('node:fs')
const html=fs.readFileSync(__dirname+'/dist/index.html'),port=4182
function serve(file,demo=false,port=4182){
 const reader=file?require('./live/reader')(file,demo):null
 const page=reader?html.toString().replace("default-src 'none';","default-src 'none'; connect-src 'self';").replace('<html lang="en">','<html lang="en" data-live="sqlite">'):html
 const server=http.createServer((req,res)=>{
 const port=req.socket.localPort
 const match=/^\/live\?after=(\d{1,16})$/.exec(req.url)
 if(reader&&match&&req.method==='GET'&&['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)&&req.headers['x-relay-read']==='1'&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host)){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  try{return res.end(JSON.stringify({demo,rows:reader.read(Number(match[1]))}))}
  catch{res.writeHead(503);return res.end('{}')}
 }
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(req.url)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"frame-ancestors 'none'"})
 res.end(req.method==='HEAD'?'':page)
})
 server.on('close',()=>reader?.close())
 return server.listen(port,'127.0.0.1',()=>console.log('Relay is running at http://127.0.0.1:'+server.address().port+'/'))
}
module.exports=serve
if(require.main===module)serve(process.env.RELAY_SQLITE)
