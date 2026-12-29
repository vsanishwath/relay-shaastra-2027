[![Relay investigates pipeline failures and stops at human review. Open the prototype.](docs/readme/relay.png)](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html)

**[Open Relay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html)** · [Investigate a billing failure](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-0) · [Try AWS replay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#replay) · [Run live SQLite](#run-a-live-pipeline-in-one-command)

**Shaastra 2027 · IITM FedEx SMART Center · Round 2**

A revenue dashboard is 48 minutes late. The team expects a refresh within 15 minutes. Should an engineer restart the dashboard or check the data feeding it?

In this simulated case, Relay traces the failure to a billing field that changed type. It shows the records behind that conclusion, tests what happens if evidence goes missing and prepares a repair proposal. **Relay cannot apply a fix.** The engineer decides what happens next.

[Product tour](#product-tour) · [Architecture](#system-architecture) · [Investigation](#level-1-investigation) · [Human review](#level-2-human-review) · [Models](#model-architecture) · [Evaluation](#classification-results) · [Tests](#verification) · [Submission files](#repository-checklist)

[![Relay operations overview with the AWS chart, guided billing incident and review queue](docs/home.png)](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html)

## Product tour

**Start in the browser.** The hosted demo runs with saved examples and archived measurements. For a live database failure, use the [local test](#run-a-live-pipeline-in-one-command).

| Explore | What to try | What to look for |
|---|---|---|
| [Overview](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#home) and [Incidents](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#workspace) | Filter by **Critical** and open the stale revenue dashboard. | Two of the eleven built-in cases need urgent attention. |
| [Investigation](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-0) | Compare **Evidence** with **Agent trace**. | The timeline shows what happened. The trace shows which explanations Relay checked. |
| [Incident stream](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#stream) | Choose **Replay billing incident**. | Three snapshots show how new records change the diagnosis. |
| [AWS replay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#replay) | Compare Watch and Priority on EC2 network traffic. | Watch raises two alerts. Priority keeps one. |
| **Contract lab** | Run the default values, then whole numbers only. | Losing a fractional shipment quantity blocks approval. |
| **Model results** and **Guide** | Open the report, then compare the alert policies in the guide. | Check the sample sizes and missed windows alongside precision. |
| **Import bundle** | Save the [billing JSON](examples/INC-1048.json) and select **Choose JSON**. | Relay opens a new local review of the supplied observations. |

<details>
<summary><strong>See the incident queue and local file import</strong></summary>

![Critical filter showing the stale revenue dashboard and a stopped warehouse load](docs/readme/critical.png)

**Bring your own example.** Supply a de-identified JSON snapshot up to 2 MB. Include the alert, directed dependencies and timestamped records. The [input contract](#input-contract) describes the fields and the streaming alternative.

![Import dialog with a JSON file picker and a downloadable example](docs/readme/import.png)

</details>

## System architecture

The browser and command line share the [investigation engine](src/engine.js). Both models run locally on the CPU. The browser demo uses examples, archived telemetry or files you select. The [live adapter](docs/live.md) runs on your machine.

![Live SQLite, file and AWS inputs feed detection, investigation and verification. Independent checks precede human review. There is no write path back to the source.](docs/readme/architecture.png)

| Component | What it checks | Implementation |
|---|---|---|
| Signal detection | Explicit errors, missed deadlines and unusual readings against prior values | [Telemetry](src/telemetry.js) · [Monitor](src/monitor.js) |
| Incident classification | A logistic regression model ranks nine possible failure categories | [Classifier](src/predict.js) · [Training](ml/fit-router.py) |
| Root cause investigation | Which upstream component failed first and whether independent sources agree | [Engine](src/engine.js) · [Evidence tests](src/robustness.js) |
| Approval checks | Whether citations support the target, the change matches and supplied comparisons pass | [Reviewer](src/reviewer.js) · [Playbooks](src/books.js) |

### Runtime boundaries

| Environment | Data access | What persists |
|---|---|---|
| Browser or GitHub Pages | Processes the built-in cases, AWS replay and user-selected files in the tab. | Export before reloading. There is no authenticated reviewer database. |
| Local SQLite demo | A separate process owns the writer. A loopback server exposes a fixed read route. | The producer owns a temporary database. Relay keeps snapshots in the browser. |
| Node.js CLI | Reads a JSON file or ordered frames from standard input. Optional Git verification compares two local blobs. | Writes reports only to the output directory you specify, or prints JSON to standard output. |

All three paths use the same investigation logic. The [browser](src/app.js) presents the results, [cli.js](cli.js) exports a single case and [stream.js](stream.js) emits one package per signal.

## Level 1 investigation

[Open incident INC-1048](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-0) and select **Evidence**. Compare **E3**, the change to `amount`, with **E4**, the reader error two minutes later. The dashboard alert came 24 minutes after that error.

![Billing incident in UTC. The schema changed at 09:05, the reader failed at 09:07, the revenue mart waited at 09:12 and Finance alerted at 09:31.](docs/readme/timeline.png)

![Evidence E3 showing the before and after types of the amount field in invoice.avsc](docs/readme/change.png)

The reader expected an integer and received text. Relay identifies **schema drift in the billing feed**. The revenue mart and Finance BI show downstream symptoms. The audit export depends on the feed, but no record confirms that it failed.

![The prototype cites E3 and E4 in the diagnosis and marks the recommended action as proposed, not applied.](docs/readme/diagnosis.png)

### Which downstream services are affected?

![Billing feed to revenue mart to Finance BI. A separate dashed branch shows that the audit export is potentially exposed but has no confirmed failure.](docs/readme/lineage.png)

Relay traces upstream from the alert to find a failure. It then follows the graph downstream from that component to check impact. The [reviewer](src/reviewer.js) labels consumers separately so an engineer can tell which teams have reported a problem and which still need a check.

### How the agent tests competing explanations

![Scope the alert, rank three hypotheses, cross-check independent records and either report a cause or request missing evidence.](docs/readme/investigator.png)

Relay checks the preceding six hours of incident records and excludes events after the signal. It can use older notes for context. A similar historical report cannot supply a vote, a citation or a file target.

**Confidence describes the supporting evidence.** A diagnosis needs a direct observation, distinct sources and messages, and a clear lead over competing explanations. High confidence also requires at least three source types, two confirming errors and a vote share of at least 60%. These are [engineering rules](docs/design.md), not calibrated probabilities.

<details>
<summary><strong>Inspect the agent trace and competing explanations</strong></summary>

**Agent trace** shows the records Relay read, the hypotheses it compared and the checks it repeated. In this case the records support schema drift over a SQL transformation error or scheduling failure. [Read the full trace](sample-reports/INC-1048/trace.json).

![Investigation trace with source references, competing explanations and sensitivity checks](docs/readme/trace.png)

</details>

### Would the diagnosis survive missing evidence?

Select **Evidence stress test** and then **Show first breaking combination**. Removing one source at a time preserves the diagnosis in all three checks. Hiding both the change record and error log leaves too little evidence. Relay withdraws the file target and returns **Undetermined**. The original review stays intact.

![A billing diagnosis survives the loss of change history but loses its file target. Removing the log as well blocks approval.](docs/readme/sensitivity.png)

The automatic test tries individual sources first. If the diagnosis survives, it tries pairs until it finds a disagreement or reaches 18 runs. In the [recorded billing package](sample-reports/INC-1048/package.json), four replays account for 16 of the 21 logical reads.

![With change and log hidden in the prototype, confidence falls to low and Relay requests independent evidence.](docs/readme/stress.png)

## Level 2 human review

Open **Remediation**. Relay proposes restoring the integer field or introducing a compatibility mapping. A conversion could silently lose billing values. The reviewer can compare row counts, control totals and refresh times before considering the proposal.

| Review question | Evidence in the billing example |
|---|---|
| What could change? | The `amount` field in `data-platform/contracts/invoice.avsc`. The panel shows both recorded versions. |
| What passed? | Four supplied batches matched their expected counts and totals. All met the 15-minute target. This comparison does not execute the fix. |
| What if the target tightens? | Move the simulation slider to 10 minutes. Only two batches qualify. |
| When should the engineer roll back? | If results diverge, revert the mapping and retain the previous reader and schema. |

![Human approval workflow. Passing checks allow review. Missing evidence or failed comparisons block approval. Every decision ends without execution.](docs/readme/gate.png)

[Inspect the approval package](sample-reports/INC-1048/package.json) · [Open a blocked proposal](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-1) · [Read the review policy](src/reviewer.js)

<details>
<summary><strong>See the remediation panel and exported decision fields</strong></summary>

![The remediation screen shows the observed change, affected consumers, risk and batch comparison.](docs/readme/review-full.png)

Export **JSON** for a structured record or **Save report** for a readable copy. The decision lives in the browser tab until you reload. Even after approval, `review.applied` stays `false`.

</details>

### Contract Lab — Why approval can be blocked

In [Relay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html), open **Contract lab** and run the default synthetic shipment batch. A whole-number conversion drops **6.5 units** from batch two. Its row count falls from four to three and its control total falls from 2,650 to 2,000 hundredths. More time cannot recover a missing row.

![Failed comparison in Contract Lab. The second batch fails both row count and control total.](docs/readme/contract.png)

Choose **Run again**, then **Whole numbers only**. This changes the test input. Both batches now pass and an engineer can review the proposal.

![With whole-number input, both batches preserve every row and match their expected totals.](docs/readme/whole.png)

### What a reviewer hands off

![Relay turns a review decision into a local record with separate JSON and HTML exports. No change is applied.](docs/readme/export.png)

The reviewer can add a note before confirming a decision. The **Approved** status records a person's intent. It does not restore a schema, restart a job or run the rollback plan.

<details>
<summary><strong>Inspect the confirmation dialog and example files</strong></summary>

![The confirmation dialog repeats the risk, rollback steps and no-change boundary before a decision is saved](docs/readme/decision.png)

| File | How to use it |
|---|---|
| [package.json](sample-reports/INC-1048/package.json) | Inspect the signal, cause, impact, recommendations and review state. The bundled example starts pending with `review.applied` set to `false`. |
| [trace.json](sample-reports/INC-1048/trace.json) | Follow the source reads and cited checks that led to the result. |
| [review.html](sample-reports/INC-1048/review.html) | Open the local file in a browser to read the summary and supporting records. |

</details>

## Run a live pipeline in one command

With Node.js 24 installed, run this from the extracted project.

~~~sh
node live-demo.js
~~~

Open [Incident stream on this machine](http://127.0.0.1:4182/#stream) and choose **Connect live SQLite**. A separate producer samples actual free memory every two seconds. On batch four and every fifteenth batch after that, it deliberately sends a text value to an integer column. SQLite rejects the measurement. Watch the batch number, open the review, inspect the database error and compare it with the schema and producer change. Stop at human review.

![The independent memory collector writes events to SQLite. A read-only adapter serves them to the browser through a local GET route.](docs/readme/sqlite.png)

The [producer](live/source.js) writes the measurement and logs any rejection. The [reader](live/reader.js) opens SQLite with read-only and query-only safeguards. The [server](serve.js) returns up to 100 rows per poll. A new signal freezes the evidence for that review. A measurement on its own does not create a case.

![Measured live memory and the controlled schema failure](docs/live.png)

The demo process writes only to its own temporary database. Relay opens that database read-only. No mutation endpoint exists. The public GitHub Pages build has no access to this local database. For an existing source, follow the [SQLite adapter guide](docs/live.md). Do not run a second server on the same port.

<details>
<summary><strong>Replay the billing stream without a database</strong></summary>

Open [Incident stream](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#stream) and select **Replay billing incident**. Three snapshots show how the conclusion changes as evidence arrives. You can also choose **Open NDJSON** and load [the same event frames](examples/stream.ndjson).

![Three snapshots progress from unconfirmed cause to a reviewable proposal.](docs/stream.png)

In supported browsers, **Follow local file** polls an append-only, newline-terminated file every 1.2 seconds. Limits are 2 MB per file, 16 KiB per frame, 2,500 frames and 30 signals per intake. Truncating the file stops intake. Select **Stop** or leave the page to end monitoring.

</details>

## Model architecture

![Two pipelines. A 96-tree detector scores numeric observations while logistic regression ranks incident categories. The investigation engine checks evidence from both paths.](docs/readme/models.png)

**Measurement path.** The [Extra Trees detector](ml/train-metrics.py) scores a reading against earlier values. The [monitor](src/monitor.js) applies the alert policy and cooldown. Explicit failures and service deadlines can still trigger an investigation independently of model scores.

**Text path.** The [training pipeline](ml/fit-router.py) compared 288 configurations. The selected logistic regression model uses weighted terms and domain cues. The browser ranks alternatives locally. A playbook supplies the proposed response only when the records support it.

**Training sources.** The classifier uses 398 reviewed CloudIR records, 38 weakly labeled excerpts, 419 issue titles and 180 synthetic fragments. The issues include Airflow, Beam, DuckDB, Kubernetes, Prometheus, Grafana and pandas. The detector uses archived NAB CloudWatch data. [Data provenance, labeling and split definitions](docs/validation.md)

## Alert policies

[Open the real AWS replay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#replay) and select **EC2 network**. Change the alert policy. Watch shows two alerts. Priority keeps the one that matches the labeled window. No reference labels enter scoring.

![Precision, recall and extra alerts on 30 real series](docs/policies.svg)

**Priority is the default.** On 30 additional series it reduced extra alerts from 487 to 33 compared with Watch, but detected 50 of 80 windows instead of 72. It uses up to 32,768 previous values and checks recent activity over 4,096 readings. Select **Strict** before connecting to SQLite for fewer extra alerts. Both need 288 readings. **Watch** in replay uses the broader detector with a 96-reading warm-up. All policies have a 120-reading cooldown. Known-cause recall is just 6/19 with Priority and Strict versus 17/19 with Watch. Keep independent SLA checks.

| Archived telemetry | Detected | Extra alerts | Precision | Recall | Event F1 |
|---|---:|---:|---:|---:|---:|
| AWS · Watch | 6/6 | 3 | 66.7% | 100% | 0.800 |
| AWS · Priority or Strict | 6/6 | 2 | 75.0% | 100% | 0.857 |
| Other 30 series · Watch | 72/80 | 487 | 12.9% | 90.0% | 0.225 |
| Other 30 series · Priority | 50/80 | 33 | 60.2% | 62.5% | 0.613 |
| Other 30 series · Strict | 44/80 | 16 | 73.3% | 55.0% | 0.629 |

The policy was developed using these benchmarks. Precision counts matched windows divided by all emitted alerts. Duplicate alerts count against precision. A missed window counts against recall.

<details>
<summary>View the AWS replay and model comparison</summary>

![AWS replay with alert policy and score inspection](docs/replay.png)

![Benchmark report showing the precision and recall tradeoff](docs/priority.png)

</details>

## Classification results

Relay matched **132 of 154 labels (85.7%)** on five development sets and **37 of 55 (67.3%)** on a separate 2025 sample. These are provisional category labels, not a measure of live root cause accuracy.

The CPU classifier uses **1,035 examples**, up from 848. Of these, 855 come from public reports or issue titles and 180 are synthetic. The classifier assigns a domain to a written explanation. End-to-end diagnosis also requires upstream evidence, timing and safe abstention.

<details>
<summary><strong>Compare releases, evaluation sets and all nine categories</strong></summary>

| Evaluation | Relay 3.3 | Relay 3.4 |
|---|---:|---:|
| Five development sets combined | 130/154 (84.4%) | **132/154 (85.7%)** |
| Original CloudIR reports | 41/50 | 38/50 (76.0%) |
| Additional CloudIR audit | 36/43 | 39/43 (90.7%) |
| Airflow issue titles | 25/28 | 25/28 (89.3%) |
| Later Airflow sample | 12/16 | 14/16 (87.5%) |
| Latest Airflow sample | 16/17 | 16/17 (94.1%) |
| Separate 2025 titles | 35/55 | **37/55 (67.3%)** |
| Synthetic vocabulary check | 43/54 | 44/54 |

The five development sets informed revisions. The 2025 titles were excluded from tuning. All domain labels are provisional. The 90% accuracy goal remains unmet on both evaluations.

| Domain on development sets | 3.3 correct | 3.4 correct | 3.4 recall |
|---|---:|---:|---:|
| Infrastructure | 24/36 | **29/36** | 80.6% |
| Application defect | 29/35 | 28/35 | 80.0% |
| API dependency | 19/23 | 19/23 | 82.6% |
| Access and connectivity | 26/27 | 25/27 | 92.6% |
| Pipeline scheduling | 18/18 | 17/18 | 94.4% |
| SQL transformation | 4/5 | 4/5 | 80.0% |
| GCP service | 5/5 | 5/5 | 100% |
| Data quality | 3/3 | 3/3 | 100% |
| Schema drift | 2/2 | 2/2 | 100% |

Infrastructure precision was 29/33 (87.9%). Several classes have five or fewer examples. On the separate titles, infrastructure recall was 8/11 and application recall was 16/27.

![Relay model report with development, infrastructure and separate sample results](docs/readme/results.png)

</details>

[Methods and failure analysis](docs/validation.md) · [Classifier evidence](ml/scorecard.json) · [Per-series telemetry](ml/detector-report.json)

## Verification

Run the checks from the repository root with Node.js 24. No production credentials are needed.

~~~sh
node check.js
~~~

| Question | Reproducible check |
|---|---|
| Can a single source persuade the agent? | [36 synthetic probes](docs/challenge.json) cover paired evidence, one source, recovery and healthy cases. Relay withheld all nine single-source diagnoses and identified eight of nine paired cases. |
| Can a failed replay pass approval? | [Review checks](tests/review.js) exercise mismatched targets, failed comparisons and evidence references. |
| Does the live reader change the database? | [SQLite tests](tests/live.js) check source preservation, reconnects, cursors and HTTP boundaries. |
| Do the model reports agree with the running code? | [Data tests](tests/real.js) compare predictions, confusion matrices and live versus offline alert behavior. |

<details>
<summary><strong>Reproduce training and rebuild the offline app</strong></summary>

Use Python 3.12 in an isolated environment with Node.js 24 on the path. Run this in a working copy because training regenerates the weights, reports and application.

~~~sh
python -m pip install -r ml/requirements.txt
python ml/reproduce.py
node check.js
~~~

The [reproduction script](ml/reproduce.py) downloads pinned CloudIR and NAB archives. To work offline, pass the directory containing `CloudIR.zip` and `NAB.zip` as an argument. See the [validation report](docs/validation.md) for the exact revisions and limitations.

</details>

## Repository checklist

| Item | Location |
|---|---|
| Four-page engineering design | [PDF](docs/Relay-design.pdf) · [Markdown](docs/design.md) |
| Approval packages and reasoning traces | [All 11 examples](sample-reports/) · [JSON](sample-reports/INC-1048/package.json) · [human review](sample-reports/INC-1048/review.html) · [trace](sample-reports/INC-1048/trace.json) |
| Models, runtime costs and training | [Usage](docs/usage.md) · [model card](docs/validation.md) · [source and weights](ml/) |
| Independent policy checks | [Reviewer](src/reviewer.js) · [tests](tests/review.js) · [36 synthetic probes](docs/challenge.json) |
| Inputs and research | [Examples](examples/) · [background and requirements](docs/research.md) |

## Run locally without a data source

Open [dist/index.html](dist/index.html) from the extracted repository or run this command with Node.js 24.

~~~sh
node serve.js
~~~

Open [Relay on this computer](http://127.0.0.1:4182/). The app works offline, with no npm install, GPU, keys or hosted inference. Run `node check.js` for offline verification. Use `node build.js` after source changes and restart the preview server.

## CLI

~~~sh
node cli.js examples/INC-1048.json
node cli.js examples/INC-1048.json results-1048
~~~

The last command requires a **new** directory. It creates package.json (the review payload), review.html and trace.json. Omit the directory for JSON on stdout. Use a dash in place of the input path to read JSON from stdin. Run once per case. Frozen demonstration packages are in sample-reports. The interactive workspace takes input bundles, not completed review packages.

<details>
<summary><strong>Input contract and stream examples</strong></summary>

## Input contract

See [the billing example](examples/INC-1048.json). Keep real imports outside this project and never commit raw incident data. The browser and CLI take a single de-identified UTF-8 JSON object up to 2 MB. The original IDs, entity labels and messages must be non-sensitive. Unknown properties are discarded. Do not submit raw secrets or personal data. Display masking is best effort.

| Field | Meaning |
|---|---|
| id, title | Text ID and optional title. Avoid using account numbers or personal identifiers. |
| signal | Object with component, time, message and optional delay, sla in minutes and impact (critical, high, standard). Use ISO 8601 times with an explicit zone. |
| edges | Array of [producer, consumer] pairs. Use consistent component names. Maximum 300 edges. |
| events | Up to 1,500 objects with component, time, source, state and message. Index in this array determines the E number. |
| source | alert, log, metric, run, config, schema, data, code, change or history. Supply repository excerpts as plain text only. |
| state | error for an observed failure or threshold crossing, ok for positive health evidence, change for an observed edit, info for context. |
| Optional change fields | repo, path, before, after. The before/after pair records history. Relay never applies it. |

**Optional batch comparisons.** See the top-level `trial` object in INC-1048. Bind `target` to repo/path, `from` to the observed after value and `to` to the earlier before value. Provide 1–100 safe integer arrays in `samples`, each containing expected row count, observed row count, expected control total, observed control total and delay in minutes. Use a consistent integer unit for totals. Include the same object on a stream signal frame if available. The aggregate check does not establish provenance or guarantee safe deployment. Unavailable replay is explicitly identified. Invalid, failed or mismatched trials cannot authorize an edit.

**Live input.** For a repeatable PowerShell test, use `Get-Content examples/stream.ndjson | node stream.js`. On a POSIX shell, run `node stream.js < examples/stream.ndjson`. Pipe newline-delimited JSON into `node stream.js`. Send one lineage frame, then event frames and a signal frame whenever a monitor fires. The adapter retains the latest 1,500 observations. New lineage clears the window. Use one trusted environment per stream. A metric with numeric value above upper is marked as an error. For model scoring include metric (a non-sensitive series name), numeric value, message, component, time, source metric and state info. Input must be ordered per series. The monitor starts scoring after 96 prior measurements, supports up to 100 active series, and supplies one observation per alert to the investigation. Send a signal frame to emit a package. Every signal emits one JSON line. Each frame must fit 16 KiB. On any input rejection, reset the stream before using results. Example frames follow.

~~~json
{"kind":"lineage","edges":[["worker","table"]]}
{"kind":"event","event":{"source":"metric","component":"worker","time":"2026-12-21T09:04:00Z","state":"info","message":"Heap memory in MiB","value":990,"upper":800}}
{"kind":"signal","id":"trial","signal":{"time":"2026-12-21T09:05:00Z","component":"table","message":"Late publication","impact":"high","delay":20,"sla":15}}
~~~

**Optional Git verification.** Use a trusted local repository with both versions already available. Run `node verify-git.js INPUT CHECKOUT OLD_FULL_HASH NEW_FULL_HASH RELATIVE_FILE`. Tested with Git 2.56. The operator specifies the path separately. The adapter reads two local Git blobs using cat-file, compares changed whole lines and drops unsupported target claims on that file. A match proves a line changed, not whether the revision ran in production. The result goes to stdout. Use only text files up to 1 MiB. Git is unnecessary for the standard workflow.

</details>

## Repository map and limits

- [Research and submission guidance](docs/research.md), [design](docs/design.md), [usage](docs/usage.md).
- src/engine.js owns policy, read order, evidence and package construction. src/books.js contains declarative domain recommendations. src/app.js renders the same package in the browser. src/art.js contains the original illustration.
- ml/corpus.js contains original synthetic training, validation and test text. ml/train.js reproduces the synthetic baseline. ml/train-real.js trains text baselines and builds the history index. ml/fit-router.py trains the current router. ml/train-metrics.py fits the detector. ml/scorecard.json and ml/detector-report.json record the results. ml/demo.js regenerates only the demo inputs. Do not replace those files with private data.
- The application uses read-only SQLite, snapshots or an input stream. No organizer endpoint, credentials or evaluation schema was supplied. There is no native cloud integration, authenticated review service, automatic remediation or guarantee of secret detection. Treat any inferred cause as a hypothesis for verification.
- The [usage declaration](docs/usage.md) describes AI assistance during development. The README cover uses an AI-generated pipeline illustration. The product screenshots show the running application. The application uses original implementation code and locally fitted weights. The four replay series derive from NAB. CloudIR-Bench attribution and data transformations appear in docs/validation.md. No open-source license for team work has been chosen.
