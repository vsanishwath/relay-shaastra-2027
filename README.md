![Relay — read-only incident investigation](docs/relay.svg)

# Relay · Incident investigation and human review

**Shaastra 2027 · IITM FedEx SMART Center · Levels 1 and 2**

**[Open the live prototype](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html)** · [Start the incident stream](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#stream) · [Review a blocked proposal](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-1)

An alert says a dashboard is late. Relay follows its dependencies, compares competing explanations and shows the records behind each claim. An engineer reviews the proposed change, its risks and its rollback plan. Every decision closes the review. Relay has no execution path into the source environment.

[Design PDF](docs/Relay-design.pdf) · [Sample review](sample-reports/INC-1048/package.json) · [Evaluation](docs/validation.md) · [Usage declaration](docs/usage.md)

![Operations overview with AWS replay, guided incident and review queue](docs/home.png)

**Start with the billing case.** The finance dashboard is 48 minutes late against a 15-minute target. Select **Investigate demo**, open the source citations, then select **Review plan**. A change in the billing feed explains why the downstream report stopped refreshing.

[Operator handbook](docs/operator.md) · [Alert policies](#alert-policies) · [Training results](#classification-results) · [Submission files](#repository-checklist) · [CLI](#cli)

## Run a live pipeline in one command

With Node.js 24 installed, run this from the extracted project.

~~~sh
node live-demo.js
~~~

Open [Incident stream on this machine](http://127.0.0.1:4182/#stream) and choose **Connect live SQLite**. A separate producer samples actual free memory every two seconds. On batch four and every fifteenth batch after that, it deliberately sends a text value to an integer column. SQLite rejects the measurement. Watch the batch number, open the review, inspect the database error and compare it with the schema and producer change. Stop at human review.

![Measured live memory and the controlled schema failure](docs/live.png)

The demo process writes only to its own temporary database. Relay opens that database read-only. No mutation endpoint exists. The public GitHub Pages build has no access to this local database. For an existing source, follow the [SQLite adapter guide](docs/live.md). Do not run a second server on the same port.

## How the investigation works

![Billing incident from first observation to human review](docs/workflow.svg)

| Follow the evidence | Check the proposed response |
|---|---|
| [![Diagnosis with cited evidence](docs/case.png)](docs/case.png) | [![Remediation and validation panel](docs/plan.png)](docs/plan.png) |
| Identify the first failing component and test competing explanations. | Inspect the change, affected consumers, risk, validation and rollback. |

## Alert policies

[Open the real AWS replay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#replay) and select **EC2 network**. Change the alert policy. Watch shows two alerts. Priority keeps the one that matches the labeled window. No reference labels enter scoring.

![Precision, recall and extra alerts on 30 real series](docs/policies.svg)

**Priority is the default.** It uses up to 32,768 previous values and checks recent activity over 4,096 readings. Select **Strict** before connecting to SQLite for fewer extra alerts. Both need 288 readings. **Watch** in replay uses the broader detector with a 96-reading warm-up. All policies have a 120-reading cooldown. Known-cause recall is just 6/19 with Priority and Strict versus 17/19 with Watch. Keep independent SLA checks.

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

The CPU classifier uses **1,035 examples**, up from 848. Of these, 855 come from public reports or issue titles and 180 are synthetic. The classifier assigns a domain to a written explanation. End-to-end diagnosis also requires upstream evidence, timing and safe abstention.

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

[Methods and failure analysis](docs/validation.md) · [Classifier evidence](ml/scorecard.json) · [Per-series telemetry](ml/detector-report.json)

## Run locally without a data source

Open [dist/index.html](dist/index.html) from the extracted repository or run this command with Node.js 24.

~~~sh
node serve.js
~~~

Open [Relay on this computer](http://127.0.0.1:4182/). The app works offline, with no npm install, GPU, keys or hosted inference. Run `node check.js` for offline verification. Use `node build.js` after source changes and restart the preview server.

## How review decisions work

```mermaid
flowchart LR
  A[Read observations] --> B{Evidence sufficient?}
  B -->|No| C[Hold for evidence]
  B -->|Yes| D[Propose action and rollback]
  D --> E{Independent checks pass?}
  E -->|No| C
  E -->|Yes| F[Human review]
  C --> G[Reject or request investigation]
  F --> H[Approve, reject or request investigation]
  G --> I[Record decision and stop]
  H --> I
  style I fill:#12364a,color:#fff
  style C fill:#fee7ca,color:#5a3006
```

Approval records intent. Relay never applies a fix. Export the package before reloading.

## Live walkthrough

1. **Run billing demo.** Inspect E3 and E4, then open **Review plan**. Compare the producer change with the prior value. Two consumers have observed signals. The audit export is only a dependency. Move the freshness slider from 15 to 10 minutes. Two of four batches still meet the simulated target. The original package stays intact.
2. **Stress-test evidence.** Remove change history. The proposed file disappears. Remove logs as well. Relay withholds the diagnosis and lists what would support it.
3. **Try the contract lab.** Return home through the Relay logo. Run the default quantities and examine the second batch. Strict integer conversion would lose 6.5 units. A failed comparison blocks approval even if the simulated time allowance increases. Choose Run again, then Whole numbers only. With a passing comparison, select Approve, Reject or Investigate more. Export JSON and HTML before reloading. Confirm that `review.applied` stays false.
4. **AWS replay.** Inspect an archived cloud metric and replace the selected point with its trailing median in the sensitivity view. Open the alert. One signal cannot justify a confident cause. The model report exposes missed windows and extra alerts.
5. **Incident stream.** Select Replay billing incident. One alert receives three separate reviews as evidence arrives. Compare the read-only snapshots for low, moderate and high confidence. Try [the same frames](examples/stream.ndjson) through Open NDJSON or the CLI. On supported browsers, Follow local file polls a selected append-only, newline-terminated file every 1.2 seconds. Limits per browser session are 2 MB per file, 16 KiB per frame, 2,500 frames and 30 signals per intake. File truncation stops intake. Navigate away or press Stop to end monitoring.
6. **Try a new bundle.** Import a de-identified JSON file or stream normalized observations to the CLI. The lab uses synthetic input. The replay uses archived readings. No external production account is connected.

![Three successive assessments of the same billing incident](docs/stream.png)

## Repository checklist

| Item | Location |
|---|---|
| Four-page engineering design | [PDF](docs/Relay-design.pdf) · [Markdown](docs/design.md) |
| Approval packages and reasoning traces | [All 11 examples](sample-reports/) · [JSON](sample-reports/INC-1048/package.json) · [human review](sample-reports/INC-1048/review.html) · [trace](sample-reports/INC-1048/trace.json) |
| Models, runtime costs and training | [Usage](docs/usage.md) · [model card](docs/validation.md) · [source and weights](ml/) |
| Independent policy checks | [Reviewer](src/reviewer.js) · [tests](tests/review.js) · [36 synthetic probes](docs/challenge.json) |
| Inputs and research | [Examples](examples/) · [background and requirements](docs/research.md) |

## CLI

~~~sh
node cli.js examples/INC-1048.json
node cli.js examples/INC-1048.json results-1048
~~~

The last command requires a **new** directory. It creates package.json (the review payload), review.html and trace.json. Omit the directory for JSON on stdout. Use a dash in place of the input path to read JSON from stdin. Run once per case. Frozen demonstration packages are in sample-reports. The interactive workspace takes input bundles, not completed review packages.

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

## Repository map and limits

- [Research and submission guidance](docs/research.md), [design](docs/design.md), [usage](docs/usage.md).
- src/engine.js owns policy, read order, evidence and package construction. src/books.js contains declarative domain recommendations. src/app.js renders the same package in the browser. src/art.js contains the original illustration.
- ml/corpus.js contains original synthetic training, validation and test text. ml/train.js reproduces the synthetic baseline. ml/train-real.js trains text baselines and builds the history index. ml/fit-router.py trains the current router. ml/train-metrics.py fits the detector. ml/scorecard.json and ml/detector-report.json record the results. ml/demo.js regenerates only the demo inputs. Do not replace those files with private data.
- The application uses read-only SQLite, snapshots or an input stream. No organizer endpoint, credentials or evaluation schema was supplied. There is no native cloud integration, authenticated review service, automatic remediation or guarantee of secret detection. Treat any inferred cause as a hypothesis for verification.
- Original prototype created with AI assistance. Disclose tool use and verify organizer rules before submission. The application uses original implementation code and locally fitted weights. The four replay series derive from NAB. CloudIR-Bench attribution and data transformations appear in docs/validation.md. No open-source license for team work has been chosen.
