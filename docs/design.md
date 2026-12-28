# Relay engineering design
Version 3.0 • 28 December 2026

## System boundary

The browser and Node.js share a deterministic investigation function. A local adapter receives a signal, typed observations and directed dependency edges. The system emits a package, a human view and an audit trail. There is no infrastructure client or execution tool. An optional command compares two local Git blobs at an operator-supplied path. It does not take command arguments from evidence.

## Investigation

1. Normalize timestamps, filter to the upstream graph including the reporting component, and exclude future events. Retain six hours of incident context and 30 days of historical notes. Alerts in the previous hour form one group within that scope. Historical records provide context only. A new stream graph resets the event cache.
2. An observed error or breached freshness target triggers an incident. The stream can mark a metric above its supplied bound. In the absence of errors, an on-time watermark and positive run and metric evidence on the reporting component permit a likely false alarm. Otherwise the signal remains unconfirmed.
3. Read logs, runs, alerts and metrics. Rank three hypotheses using the local classifier on the first failing observation. Read change history and the leading playbook’s sources, then cross-check the remaining sources. The trace records the actual source groups and reference IDs, including the second pass.
4. For each failing component, aggregate domain scores across observations. A change preceding onset gets weight 0.55 and a direct error gets 1.0. Only leading per-record scores of at least 0.42 support a candidate. Add two points for earliest failure, 1.4 per supporting source type up to three, one for a relevant change and the leading vote share. Rank components. This heuristic is inspectable and has no causal guarantee.
5. Abstain if the leading mechanism lacks a direct observation, two distinct sources and messages, a vote share of 0.42 or a 0.18 margin. Also abstain on tied onset across components, unexplained earlier failure, later recovery or a component score gap below 1.25. High confidence requires three supporting source types, two errors and 0.60 vote share. All cutoffs are engineering defaults. They are not calibrated probabilities.
6. Follow one shortest graph path back to the alert. List all reachable downstream consumers as potentially exposed. Severity 1 requires critical impact and an SLA breach. Severity 2 covers other breaches, critical impact or high impact with three or more descendants. Severity 3 covers remaining investigations. Severity 4 is a likely false alarm.
7. Extract observations verbatim after sanitization. A named target requires a matching prior change with two unmasked snapshots. Show the observed diff separately from proposed advice. Each playbook covers validation, risks and rollback. Missing evidence triggers escalation. The reviewer can approve eligible proposals, reject or request more investigation. All three decisions terminate review.

## Extending the system

To add a tenth domain, append a playbook in src/books.js with a display name, two source types, proposal, risk, validation and rollback. Append corresponding rows in each split in ml/corpus.js. Keep class order stable. Add two independent positive sources, a contradiction and an unfamiliar variant to tests. Update the label mapping and run ml/reproduce.py. Inspect the confusion matrix before accepting new weights. The generic unknown branch works without retraining. For a new data provider, map its events into the documented contract before calling investigate. Never accept shell commands or arbitrary URLs from the input.

## Safeguards and limitations

The offline page blocks outgoing requests through its content security policy. The engine uses allowlisted fields, escaped text, bounded lists and pattern masking. It flags instruction-like records and excludes those records from diagnosis. No text is interpreted as a prompt, code or tool instruction. A misleading observation can still bias the classifier. Free text can contain identifiers outside the masking rules. Require upstream de-identification.

A single primary cause, one path and one time window can miss concurrent incidents. Matching terms can be misleading under negation. Duplicated telemetry across two source types is not independent evidence. Review decisions are in memory until exported and have no authenticated identity. Live-provider authentication, access auditing, durable reviewer identity and evaluation against organizer bundles remain integration work.

## Learning and sensitivity tests

### Historical incident routing

Relay-Router 3.0 uses a linear SVM with normalized coefficients. Training uses 265 older CloudIR-Bench reports and 180 synthetic fragments. Selection compares 192 candidates on 37 real and 36 synthetic messages. On 50 later cause descriptions, matches rose from 26 to 29 and macro F1 from 0.422 to 0.454. Provisional labels and repeated evaluation limit this comparison. Word contributions explain the first error ranking only.

### Evidence sensitivity

For each supported diagnosis, hide one relevant source type at a time and repeat the investigation. If all single removals preserve the component and domain, try pairs until the first change or the 18-run cap. Record the first breaking set, any withdrawn file target and the missing evidence. Manual exploration leaves the original package intact.

### Historical comparisons

Search only training records within the proposed domain. Rank by normalized overlap of word stems and require at least two shared terms. Return at most three report IDs for context. Similar reports never supply a vote, evidence citation or target file.

### Streaming detector

The Extra Trees detector consumes 21 features from 12, 48 and 96 prior measurements plus the current point. Average its score with z/(z+2) for absolute 96-point deviation z. Use a 0.669926 threshold and 72-reading cooldown. Ten AWS series trained the model, three guided model selection and four were reserved for testing. An alarm supplies one observation and cannot independently justify a root cause.

### Threshold sensitivity

The browser recomputes a score after replacing one reading with the median of its 96 predecessors. This describes sensitivity to that point. It does not establish a physical cause. A copy of the probe accompanies the replay alert.

### Evaluation limits

Six reference windows produced four matches and five extra alarms. The rolling z-score baseline had five matches and 20 extra alarms. Continue to use independent SLA checks. The validation report documents data licenses, the test split and scoring rules.

## Remediation and approval controls

### Independent checks

The reviewer checks cited excerpts, independent source types, supporting errors and the latest target revision. Missing support, masked or ambiguous revisions, unstable single-source results, instruction-like fields and failed comparisons put approval on hold. A later edit to the same file invalidates the proposed comparison. Risk reflects severity, the number of dependencies, validation failure and access sensitivity. These rules are conservative heuristics.

### Validation and rollback

A comparison links its target and observed and prior values to the cited change. For each supplied batch, Relay compares row counts, control totals and delay against the original service objective. Missing samples are labeled unavailable. The slider only explores alternative targets. Neither supplied samples nor a passing comparison prove deployment safety. The plan includes failure-specific checks, a stop condition and a recovery procedure.

### Live contract lab

A local reader expects integer units. The presenter enters synthetic quantities as text. The fixture converts whole values, counts rejected fractions and compares totals in hundredths in batches of four. The input does not execute code. With 6.5 units, the comparison exposes a lost value and blocks approval. Whole units preserve the total. The timeline and delay are simulated.

### Decision and audit

JSON and HTML capture the signal, cause, scope, references, proposed action, risks, validation and rollback. The trace lists scoped reads, opened hypotheses, status changes, replay checks and the approval boundary. Approval, rejection and return for investigation each close that review. A new review starts from the original bundle. Decisions stay local and the applied flag is always false.

### Verification

The offline suite checks 11 full reports, source-removal behavior, stream parity and decision closure. In 36 additional synthetic probes, Relay matched 8 of 9 paired causes and withheld one. It declined all 18 single-source or recovery cases and identified all nine healthy cases. No organizer test bundle was available. See docs/validation.md for the protocol and docs/usage.md for measured cost.
