# Shaastra 2027 • Self-Healing Platform
Research and submission plan, revised 28 December 2026

## The qualifying decision

A downstream symptom can point at the wrong component. The billing scenario follows the error upstream. Removing a key source changes what the reviewer can recommend. The contract lab tests whether recovery preserves values. The agent cannot apply the recommendation.

The supplied five-page problem statement defines the technical requirements. The [IIT Madras event listing on Unstop](https://unstop.com/hackathons/shaastra-fedex-hackathon-2027-iit-madras-1866058/amp) adds logistics. It shows a free event for teams of 2–4, with registration closed on **22 December 2026 at 11:59 PM IST**. This is a registration cutoff. The supplied Unstop schedule gives **24 December 2026 at 11:59 PM IST** as the Level 1 deadline. Level 2 runs 25–29 December for eligible teams, ending at 11:59 PM IST. The supplied listing does not impose a slide count.

The supplied Level 2 form requests three links. The repository contains code, the README, design document, approval packages, traces and usage declaration. A presentation link and a separate demo video on Google Drive or unlisted YouTube complete the form. Advancement depends on demonstrating detection and diagnosis. Level 2 adds remediation, an approval package and a live demo. The listing also names an on-site final at IIT Madras on **5 January 2027**, with a problem release at the venue. The PDF leaves dates provisional. Treat the advertised final separately from any online deadline and reconfirm before booking. The listing advertises prizes of ₹50,000, ₹30,000 and ₹20,000 plus certificates and internship opportunities. It does not publish numerical judging weights. [Organizer listing and contact section](https://api.unstop.com/hackathons/shaastra-fedex-hackathon-2027-iit-madras-1866058)

## Requirement audit

| Brief | Demonstrable behavior | Remaining exposure |
|---|---|---|
| Detection | Bundles or streamed events, numerical thresholds, SLA check and related alerts | Requires normalized event states and business metadata. Grouping can merge unrelated alerts on a shared branch. |
| Investigation | Source reads, competing domains, time window, graph walk, history and change records | Read-only SQLite integration, no live GCP endpoint. Historical notes inform the reviewer and never vote. |
| Diagnosis | A quoted cause with references, first failure, confidence and explicit gaps | A plausible chronological path cannot prove causality. Multiple faults can lead to abstention. |
| Advice | Domain-specific plan, observed change, target when available, impact, validation and rollback | Proposed text only. Git verification checks selected lines and cannot establish deployment. |
| Approval | One-screen summary, clickable evidence, JSON, HTML and trace. Three terminal choices. | Local session only. The tool cannot execute a fix even after approval. |
| Guardrails | No model tools with write privileges, no runtime LLM, fixed source types, quarantine and masking | Use sanitized data. Pattern filters can miss secrets and over-mask legitimate text. |
| Reproduction | Node scripts, seed, 270 linear router candidates and 21 detector candidates, example outputs and usage counters | No official schema, practice bundles, hidden tests or published scoring weights were available. |

The brief proposes roughly 15 minutes per incident and asks for efficiency and reproducibility. The current CLI reports in-memory time per package, including automatic sensitivity checks. This excludes process startup, external collection and the engineer’s decision. Do not extrapolate those timings to live systems.

## Technical research and design decisions

**Verify competing explanations.** Google’s [SRE troubleshooting chapter](https://sre.google/sre-book/effective-troubleshooting/) describes hypothesis testing and warns that correlation can mislead. Relay looks for a change before onset, overlapping evidence types and potentially disconfirming recovery observations. A matching change alone cannot diagnose an incident. This conservative approach can miss real cases with sparse telemetry.

**Represent jobs and datasets explicitly.** The [OpenLineage object model](https://openlineage.io/docs/spec/object-model/) separates jobs, runs and datasets. In an organizer adapter, map each input dataset to its job and that job to its outputs, preserve the run ID in sanitized event text and namespace components. Relay currently consumes this simpler edge representation. It is not a complete OpenLineage parser.

**Separate evidence from privileged actions.** [EviRCA](https://arxiv.org/abs/2609.19825) studies separating telemetry extraction from reasoning. [ORCA-bench](https://arxiv.org/abs/2607.28545) tests more realistic on-call investigations, including source access and simultaneous faults. These papers motivate small evidence records and comparison with code snapshots. Neither paper benchmarks Relay. [OpenTelemetry’s sensitive-data guidance](https://opentelemetry.io/docs/security/handling-sensitive-data/) and [OWASP’s injection guidance](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) motivate filtering at collection, treating retrieved text as untrusted and removing execution capabilities. A detector alone is insufficient.

**Distinguish provider failure from client behavior.** [BigQuery troubleshooting](https://docs.cloud.google.com/bigquery/docs/troubleshoot-intro) and [reliability guidance](https://docs.cloud.google.com/bigquery/docs/reliability-intro) distinguish errors, resource limits and retry conditions. For example, a location mismatch warrants checking dataset and job locations. Retrying will not correct incompatible locations. A transient dependency error calls for an idempotency check before recommending bounded retries.

**Choose a model that can be evaluated.** [Joulin et al.](https://aclanthology.org/E17-2068/) and [Wang and Manning](https://aclanthology.org/P12-2018.pdf) motivate lightweight text baselines. We trained our own classifiers. A word and character model can run locally and its vocabulary, weights and selection logic can be inspected. It does not understand arbitrary source code. An LLM could improve paraphrase or context handling, but would require an approved data boundary and evaluation on the same blind split. There is no evidence here that a specific foundation model would win the hackathon.

**Use external benchmarks for transfer tests.** [RCAEval](https://arxiv.org/abs/2412.17015) describes 735 microservice fault cases across three systems. [AIOpsLab](https://github.com/microsoft/AIOpsLab) offers controlled workload, fault and telemetry experiments. Neither provides an established substitute for the organizer’s nine data-platform domains. Relay 2.0 uses two other sources for separate routing and detection experiments. The [validation report](validation.md) documents both. If permitted, replay de-identified telemetry offline, preserving natural class imbalance. Keep any fault injection outside the agent and away from live systems.

## Nine classes and discriminating checks

| Domain | Evidence worth retrieving | Alternative to challenge |
|---|---|---|
| Scheduling | Scheduled time, heartbeat, queue and predecessor completion | Source partition is late while scheduler is healthy |
| Contract | Producer schema delta and reader requirement | Missing values under an unchanged contract |
| SQL | Failed expression, query revision and same-input comparison | A source type change made valid SQL fail |
| GCP | Provider health, location and project quotas | Client traffic burst or revoked access |
| Access | Effective identity, policy history and reachability | Healthy authentication with a missing resource |
| Infrastructure | Configuration delta, saturation and eviction | New application leak under identical limits |
| API | Status, request rate and retry metadata | Internal network failure before a request arrived |
| Quality | Partitions, counts, distribution and uniqueness | A join multiplied otherwise clean records |
| Application | Stack location, library version and fixture | Valid code rejected an invalid input |

The table is an investigation plan. The current classifier ranks domains and the playbooks select source types. Many discriminating checks depend on which facts the producer includes.

## Model evidence and test plan

The 3.4 router matched 132/154 development cases including 29/36 infrastructure cases. A separate sample of 55 issue titles from 2025 yielded 37 matches, up from 35 with 3.3. Application defects accounted for 11 of the 18 errors. On 30 additional series, Priority detected 50/80 windows with 33 extras. Strict detected 44/80 with 16 extras. See [live setup](live.md), [usage](usage.md) and [validation](validation.md). No organizer score is available.

For a blind evaluation, split by incident family, service and time before tuning. Hold out entire organizations or generators where possible. Compare against a latest-error baseline and an earliest-error baseline on the same incidents. Separately report incident precision and recall, macro F1 by domain, first-component accuracy, unsupported claim rate, severity agreement and median and p95 elapsed time. Report how many cases received a diagnosis and accuracy among those cases together. Record unsafe actions, leaked secrets, unresolved citations and approval bypasses as separate counts. Never hide abstentions inside accuracy.

## Interface references

The [incident board on Dribbble](https://dribbble.com/shots/27898661-Incident-Management-Dashboard-UI-On-Call-Alerts-SaaS) informed the visible severity and open-review counts. [Resq.io on Behance](https://www.behance.net/gallery/244219529/Resqio-AI-Powered-Management-Platform) informed the separation of an overview from operational detail. Relay uses original graphics, words, code and screens.
