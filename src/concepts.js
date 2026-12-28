// Domain cues shared by training, streaming and browser. No incident identifiers.
const groups=[
/\b(?:schedul\w*|dags?|pipelines?|tasks?|orchestrat\w*|cron|backfill\w*|process(?:ing)? jobs?|queues?|queued|backlog|workflows?|heartbeat|batch process\w*|synchroni[sz]\w*|job (?:delay|stalled|skipped|queue)\w*)\b/,
/\b(?:schemas?|deserializ\w*|serialization|data shape|contracts?|column (?:type|rename|removed)|required field|incompatible type|payload format)\b/,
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
 return groups.map(re=>new Set(t.match(new RegExp(re.source,'g'))||[]).size)
}
module.exports=cues
