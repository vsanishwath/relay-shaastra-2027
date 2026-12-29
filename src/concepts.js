// Domain cues shared by training, streaming and browser. No incident identifiers.
const groups=[
/\b(?:schedul\w*|dags?|pipelines?|tasks?|orchestrat\w*|cron|backfill\w*|process(?:ing)? jobs?|queues?|queued|backlog|workflows?|heartbeat|batch process\w*|synchroni[sz]\w*|job (?:delay|stalled|skipped|queue)\w*)\b/,
/\b(?:schemas?|deserializ\w*|serialization|data shape|contracts?|column (?:type|rename|removed)|required field|incompatible type|type mismatch|wrong type|data type|invalid field|missing required|payload format)\b/,
/\b(?:sql|queries|query|joins?|subqueries|cte|group by|execution plan|table scan|where clause|insert into|selects?|statements?|querying|postgresql|mysql|sqlite|database query|slow queries|indexes|predicates?|aggregate|casts?|syntax|select|dbt|deadlock|stored procedure|mysql query|subquery)\b/,
/\b(?:bigquery|gcp|gcs|pubsub|dataflow|bigtable|google cloud|dataset location|region mismatch|compute engine|cloud storage)\b/,
/\b(?:auth\w*|permissions?|polic(?:y|ies)|tls|ssl|dns|domain names?|domains?|network\w*|connect\w*|rout(?:es?|ing)|certificat\w*|firewalls?|tokens?|iam|credentials?|identit\w*|sign in|logins?|oauth\w*|access|security|passwords?|sso|proxy|vpn|packet loss|privileges?|forbidden|denied|handshake|unauthori\w*|403|401)\b/,
/\b(?:config\w*|capacity|deploy\w*|databases?|infrastructure|rollout\w*|scal\w*|memory|storage|replica\w*|machines?|disks?|cpu|servers?|clusters?|nodes?|resource\w*|overload\w*|high load|load balanc\w*|saturat\w*|maintenance|compute|hardware|out of space|pods?|containers?|kubernetes|oom\w*|instances?|traffic|datacent\w*|volumes?|data cent\w*|cache\w*|failover|migration\w*|utili[sz]\w*)\b/,
/\b(?:api[s]?|dependenc\w*|depends|dependent|vendor\w*|providers?|upstream|downstream|third party|external|requests?|throttl\w*|rate limit\w*|service disruption|dependency failure|service provider|dependent service|endpoints?|latency|gateway|outage|webhooks?|partners?|429|503|502|504|quotas?)\b/,
/\b(?:duplicate\w*|missing rows|data (?:integrity|quality|loss|corruption)|corrupt\w*|malformed|incorrect data|invalid data|null values?|empty file|outliers?)\b/,
/\b(?:bugs?|defects?|code|exceptions?|serializers?|released|program|scripts?|regressions?|logic|libraries|library|race condition|software|unhandled|implementation|versions?|features?|function\w*|programming|incorrectly|mistakenly|modules?|unexpected beha\w*|patch\w*|attributeerror|keyerror|typeerror|traceback|runtime|crash\w*|null pointer)\b/
]
function cues(text){
 const t=text.toLowerCase().split(/\b(?:as a result|this resulted|resulting in|which led|this led|causing|leading to|which caused|which resulted|which prevented|resulted in)\b/)[0].replace(/[^a-z0-9]+/g,' ')
 const counts=groups.map(re=>new Set(t.match(new RegExp(re.source,'g'))||[]).size)
 const prose=/\b(?:was|were|has|the|a|is|from|of|due|we|their|during)\b/.test(t)&&t.split(/\s+/).length>=7
 if(/\b(?:tls|iam|credentials?|certificates?|authentication|oauth|permission|network|firewall|tokens?|dns|connection|connectivity)\b/.test(t)) counts[4]+=2
 // Differentiate a failing resource from a service that merely reported the symptom.
 const fault=t.slice(0,175).split(/\b(?:that led|which|as a consequence|impacting|leading|preventing|this caused)\b/)[0]
 const resource=/\b(?:misconfiguration|misconfigured|config(?:uration)? (?:change|push|issue|error|update|version)|(?:power|hardware|disk|storage|datacenter|data center|capacity|memory|server|replica|cluster) (?:pressure|issue|constraint\w*|event|fault|incident|exhaustion|problem|outage|fail\w*|limit\w*)|overload\w*|saturat\w*|underprovision\w*|load balanc\w*|high (?:cpu )?load|cpu utilization|auto scal\w*|scaling|traffic (?:surge|spike)|spike in (?:network )?traffic|surge in traffic|deploy(?:ment)? process|infrastructure change|infrastructure update|operating system upgrade|database maintenance|workload|autovacuum\w*|power loss|resource contention)\b/.test(fault)
 const coding=/\b(?:bug|defect|code (?:change|regression|error)|incorrectly|mistakenly|logic error|unhandled|exception|race condition|off by one|coding|regression|software error)\b/.test(fault)
 if(resource&&!coding){counts[5]+=6}
 if(coding&&!counts[3]){counts[8]+=4}
 if(prose){
  if(/\b(?:rollout|deployments?|configuration|capacity|infrastructure|data ?centers?|replicas?|servers?|provisioning|scaling|hardware|compute|overload\w*|failover|migration)\b/.test(fault)&&!coding&&!counts[3])counts[5]+=2
  if(/\b(?:application|front end|functional\w*|release|javascript|backend code|product feature|product change)\b/.test(fault)&&!resource)counts[8]+=3
  if(/\b(?:network\w*|certificate\w*|credentials?|access|permissions?|authentication|connection\w*|routing|dns|firewall)\b/.test(fault)&&!resource&&!coding)counts[4]+=3
  if(/\b(?:downstream|upstream|third party|3rd party|api calls?|service providers?|dependency|dependent service|external service)\b/.test(fault)) counts[6]+=3
  if(/\b(?:authentication|certificates?|dns|hostnames?|privileges?|permission|connection|credential|ingress|connectivity|routing|tokens?|access denied)\b/.test(fault)) counts[4]+=2
  // Prefer the stated cause to system names mentioned in the impact clause.
  const lead=t.slice(0,130)
  if(/\b(?:dependency|third party|service provider|upstream|partner|external service|outage|dependent service)\b/.test(lead)) counts[6]+=2
  if(/\b(?:bug|source code|code change|defect|regression|implementation|logic|feature|version)\b/.test(lead)&&!counts[3])counts[8]+=2
  if(/\b(?:firewall|dns|networking|authentication|credential|authorization|routing|ip address|proxy|access|permissions?)\b/.test(lead))counts[4]++
  if(/\b(?:google cloud|bigquery|gcp|pubsub|dataflow)\b/.test(t)) counts[3]+=3
  if(/\b(?:orchestration|pipeline|backfill|scheduler)\b/.test(t)) counts[0]+=2
  if(/\b(?:query|queries|sql|table scan|index scan|joins?|database statement)\b/.test(t)) counts[2]+=6
  if(/\b(?:hardware|disk|saturation|resource exhaustion)\b/.test(t))counts[5]++
  if(/\b(?:apis?|depends|dependency)\b/.test(t))counts[6]++
  if(/\b(?:third party|3rd party|external service|upstream service|service providers?|service dependency|partner services?|cdn|dependant)\b/.test(t)) counts[6]+=2
  if(/\b(?:revocation|licenses?|allow list|credentials?|access denied|expired|forbidden|ssh|physical link|redirect|certificate)\b/.test(t)) counts[4]+=2
  if(/\b(?:bug|defect|faulty logic|programming error|regression)\b/.test(t)) counts[8]+=2
  if(/\b(?:code change|code defect|logic error|software change)\b/.test(t)&&!counts[3])counts[8]++
  return counts
 }
 // Title features can be unordered. Recognize split camel-case error names
 // and product names without relying on a particular token position.
 const words=new Set(t.split(/\s+/)),all=(...ks)=>ks.every(k=>words.has(k))
 if(all('big','query')||all('cloud','google','storage')||words.has('gcs'))counts[3]+=6
 if(all('error','attribute')||all('error','keyword')||all('error','type')&&!words.has('serializable')||all('error','index')||all('none','object')||all('module','named')||all('null','pointer')||all('error','key')&&words.has('object'))counts[8]+=8
 if(/\b(?:serializable|deserialization|serialization|incompatible types)\b/.test(t))counts[1]+=5
 if(/\b(?:duplicate|duplicated|duplicating|duplicates|uniqueness)\b/.test(t))counts[7]+=6
 if(/\b(?:cpu|liveness|pods?|kubernetes|helm|mount|memory|oom|volumes?|k8s|containers?)\b/.test(t))counts[5]+=3
 if(/\b(?:404|410|429|502|503|504)\b/.test(t))counts[6]+=5
 if(/\b(?:403|401|oauth|permission|authentication|permissiondenied|denied|credentials?)\b/.test(t))counts[4]+=5
 if(words.has('scheduler')&&words.has('deadlock')){counts[0]+=5;counts[2]=0}
 if(words.has('duplicate')||words.has('cpu')||words.has('liveness')||words.has('attribute')||words.has('exception')&&!words.has('scheduler'))counts[0]=0
 if(/\b(?:recursion|traceback|undefined|exception|crashes|typeerror|attributeerror|regression|unexpected|bug)\b/.test(t)&&!words.has('scheduler'))counts[8]+=4
 if(words.has('worker')&&words.has('logs')&&!counts[6])counts[4]+=3
 const host=/\b(?:pods?|kubelet|kubeadm|k8s|liveness|evict\w*|volumes?|helm|mount\w*|cpu|memory|oom\w*|docker|replicas?|pvc|container\w*|shutdown|env|ingress|resources)\b/.test(t)
 if(host && !/\b(?:exception|attribute|pointer|duplicate|typeerror|permission|denied|credential|timeout|serializable|bug|indexerror)\b/.test(t)){
  counts[5]+=7
  counts[0]*=.5
  counts[8]*=.5
 }
 if(/\b(?:attributeerror|indexerror|typeerror|valueerror|traceback|recursion|unexpected|undefined)\b/.test(t)||all('error','attribute')||all('error','index')||all('error','type')&&!words.has('serializable')){counts[8]+=8;counts[0]*=.3}
 if(/\b(?:worker|workers|operator|celery|probes?|sidecar|volume|env|k8s|termination|cluster|nodes?|shutdown|containers?|pods?)\b/.test(t)&&!counts[4]&&!counts[8]&&!words.has('scheduler')) counts[5]+=3
 if(/\b(?:http|rest|endpoint|endpoints|webhook|rate limit|throttl\w*)\b/.test(t)&&!counts[4]&&!counts[8]) counts[6]+=5
 if(/\b(?:worker|workers|volumes?|helm|mount\w*|pods?|containers?|ingress|k8s|kubelet|memory|cpu|cluster|resource|deployment|executor|storage|configuration|config)\b/.test(t)&&!counts[4]&&!words.has('exception')&&!words.has('attribute')&&!words.has('bug')&&!words.has('scheduler'))counts[5]+=4
 if(/\b(?:exception|bug|traceback|runtime|unexpected|logic|regression|crash|crashes)\b/.test(t)&&!words.has('scheduler')&&!resource)counts[8]+=5
 if(/\b(?:scheduler|dag|schedule|trigger|cron|backfill)\b/.test(t)&&!host&&!counts[8]&&!counts[4]&&!counts[7])counts[0]+=4
 if(t.trim().split(/\s+/).length<=4)return counts
 // Explicit error signatures carry more diagnostic weight than generic component names.
 if(/\b(?:attributeerror|keyerror|typeerror|valueerror|recursionerror|traceback|unexpected keyword|no attribute|index out of range|regression|exceptions?|bugs?|unexpected|keyword argument)\b/.test(t)) counts[8]+=5
 if(/\b(?:pods?|kubernetes|k8s|volumes?|workers?|liveness|docker|cpu|memory|oom|helm|container|persistent|mount|evicted)\b/.test(t)) counts[5]+=2
 if(/\b(?:not serializable|serializable|serialization|deserialization|schema|field type|data shape)\b/.test(t)) counts[1]+=2
 if(/\b(?:forbidden|unauthorized|authentication|permissions?|permissiondenied|permissionerror|oauth2?|iam|access denied|ssh|ssl|tls|certificate|dns|credentials?|secrets?|allow list|licenses?|ip address|password)\b/.test(t)) counts[4]+=2
 if(/\b(?:third party|3rd party|external service|upstream service|providers?|service dependency|partner services?|cdn|dependant|outage)\b/.test(t)) counts[6]+=2
 if(/\b(?:bigquery|gcs|bigtable|dataflow|pubsub)\w*/.test(t)) counts[3]+=2
 if(counts[0]&&counts.slice(1).some(n=>n>=2)&&!/(?:schedul|backfill|queued)/.test(t))counts[0]=0
 return counts
}
module.exports=cues
