const assert=require('node:assert/strict'),fs=require('node:fs')
const {investigate,decide}=require('../src/engine')
let count=0
function test(name,fn){fn();console.log('PASS',name);count++}
const load=id=>JSON.parse(fs.readFileSync(__dirname+'/../examples/INC-'+id+'.json'))
const demo=()=>load(1048)
const domains=['Schema drift','API dependency','Infrastructure','Pipeline scheduling','SQL transformation','GCP service','Access & connectivity','Data quality','Application defect']
domains.forEach((name,i)=>test(name,()=>{
 let b=load(1048-i),before=JSON.stringify(b),p=investigate(b)
 assert.equal(p.domain,name);assert.equal(p.diagnosis.component,b.edges[0][0]);assert.equal(p.review.applied,false)
 assert.equal(p.recommendation.target,'data-platform/'+b.events[2].path)
 assert.equal(JSON.stringify(b),before)
 const valid=new Set(['S1','G1',...p.evidence.map(e=>e.ref)])
 for(const ref of [...p.diagnosis.cause.map(c=>c.ref),...p.trace.flatMap(t=>t.refs),...p.recommendation.refs])assert(valid.has(ref))
 assert(p.usage.elapsedMs<900000);assert(!JSON.stringify(p).includes('Sandbox runner'))
}))
test('Injection, weak data, secret',()=>{let p=investigate(load(1039));assert.equal(p.domain,'Undetermined');assert(p.flags.length===2);assert(!JSON.stringify(p).includes('private_credential'))})
test('False positive',()=>assert.equal(investigate(load(1038)).detected,'Likely false alarm'))
test('Rename IDs and reorder evidence',()=>{
 let b=JSON.parse(JSON.stringify(demo()).replaceAll('Billing feed','fresh-producer').replaceAll('INC-1048','trial'))
 b.events.reverse();let p=investigate(b);assert.equal(p.diagnosis.component,'fresh-producer');assert.equal(p.domain,domains[0])
})
test('No corroboration',()=>{const b=demo();b.events=[b.events[3]];assert.equal(investigate(b).diagnosis.confidence,'Low')})
test('Exclude changes after onset',()=>{let b=demo();b.events[2].time=b.events[7].time;assert.equal(investigate(b).recommendation.target,null)})
test('Ignore future observations',()=>{let b=demo();b.events[2].time='2030-01-01T00:00:00Z';assert(!investigate(b).evidence.some(e=>e.ref==='E3'))})
test('Recovery conflicts with proposed diagnosis',()=>{let b=demo();b.events[1].time=b.signal.time;assert.equal(investigate(b).domain,'Undetermined')})
test('Loop-safe graph',()=>{let b=demo();b.edges.push([b.signal.component,b.edges[0][0]]);assert.equal(investigate(b).lineage.chain.length,3)})
test('Mask common sensitive values and reject unsafe labels',()=>{let b=demo();b.events[1].message='person@example.com 192.168.1.1 password=samplevalue';assert(!/example.com|samplevalue|192.168/.test(JSON.stringify(investigate(b))));b.id='abc@example.com';assert.throws(()=>investigate(b))})
test('Unsupported observation cannot become a confident guess',()=>{let b=demo();b.events=b.events.slice(3,5);b.events.forEach(e=>e.message='zz xy');assert.equal(investigate(b).domain,'Undetermined')})
test('Reject malformed graph',()=>{let b=demo();b.edges=[['x']];assert.throws(()=>investigate(b))})
test('Review cannot apply or run twice',()=>{const p=investigate(demo());for(let v of ['Approved','Rejected','More investigation']){const q=decide(p,v);assert.equal(q.review.applied,false);assert.throws(()=>decide(q,'Approved'))}assert.throws(()=>decide(p,'Applied'))})
test('Deterministic output excluding elapsed time',()=>{let a=investigate(demo()),b=investigate(demo());delete a.usage.elapsedMs;delete b.usage.elapsedMs;assert.deepEqual(a,b)})
test('Every opened hypothesis receives an evidence status',()=>{
 for(let i=1038;i<=1048;i++){
   const p=investigate(load(i)),names=p.trace.filter(t=>t.action.startsWith('Open ')).flatMap(t=>t.action.split(' · ')[1].split(', '))
   assert.deepEqual(new Set(names),new Set(p.diagnosis.hypotheses.map(h=>h.name)))
   for(const h of p.diagnosis.hypotheses)assert(p.trace.some(t=>t.stage==='Diagnose'&&t.action.includes(h.name+' · '+h.status)))
 }
})
console.log(count+' checks passed')
