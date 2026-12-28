const fs=require('fs'),path=require('path'),{features}=require('../src/telemetry')
const dir=process.argv[2],series=JSON.parse(fs.readFileSync(path.join(dir,'series.json')))
const data=[]
for(const s of series)for(let i=96;i<s.values.length;i++)data.push(...features(s.values,i))
fs.writeFileSync(path.join(dir,'features.bin'),Buffer.from(new Float64Array(data).buffer))
