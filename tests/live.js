const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {once}=require('node:events')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'relay-test-')),file=path.join(dir,'test.sqlite')
const writer=require('../live/source')(file),connect=require('../live/reader')
async function check(){
 const server=require('../serve')(file,false,0)
 await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port+'/live?after='
 const get=(after,options={})=>fetch(url+after,{headers:{'X-Relay-Read':'1'},...options})
 try{
  assert.equal((await fetch(url+'0')).status,404)
  assert.equal((await get('0',{method:'POST'})).status,404)
  assert.equal((await get('0',{headers:{'X-Relay-Read':'1',Origin:'https://example.org'}})).status,404)
  assert.equal((await get('1&sql=anything')).status,404)
  assert.equal((await get('42')).status,503)
  const packages=[],consume=require('../src/intake')((b,p)=>packages.push(p))
  let seq=0
  for(let i=1;i<=19;i++){
   writer.tick()
   const before=fs.readFileSync(file)
   const {rows}=await (await get(seq)).json()
   for(const row of rows){assert(row.seq>seq);seq=row.seq;consume(JSON.parse(row.frame))}
   assert.deepEqual((await (await get(seq)).json()).rows,[])
   assert.deepEqual(fs.readFileSync(file),before)
   if(i===3)assert.equal(packages.length,0)
  }
  assert.equal(packages.length,2)
  for(const p of packages){
   assert.equal(p.domain,'Schema drift')
   assert.equal(p.diagnosis.component,'Memory collector')
   assert.equal(p.review.applied,false)
   assert(p.diagnosis.cause.some(c=>c.text.includes('cannot store TEXT')))
  }
  const r=connect(file,true)
  assert.equal(JSON.parse(r.read(0)[0].frame).kind,'lineage')
  assert.throws(()=>r.read(-1));r.close()
  const missing=path.join(dir,'missing.sqlite')
  assert.throws(()=>connect(missing));assert(!fs.existsSync(missing))
  console.log('Live SQLite checks passed: real rejection, source unchanged, reconnection, cursor and HTTP boundaries')
 }finally{
  server.close();writer.close();await once(server,'close')
  fs.unlinkSync(file);fs.rmdirSync(dir)
 }
}
check().catch(e=>{console.error(e);process.exitCode=1})
