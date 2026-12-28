# Relay • read-only incident investigation

**Shaastra 2027 · IITM FedEx SMART Center · Levels 1 and 2**

**[Open the live prototype](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html)** · [Start the incident stream](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#stream) · [Review a blocked proposal](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#case-1)

An alert says a dashboard is late. Relay follows its dependencies, compares competing explanations and shows the records behind each claim. An engineer reviews the proposed change, its risks and its rollback plan. Every decision closes the review. Relay has no execution path into the source environment.

[Design PDF](docs/Relay-design.pdf) · [Sample review](sample-reports/INC-1048/package.json) · [Evaluation](docs/validation.md) · [Usage declaration](docs/usage.md)

## Run locally

Open [dist/index.html](dist/index.html) from the extracted repository or run this command with Node.js 20+.

~~~sh
node serve.js
~~~

Open [Relay on this computer](http://127.0.0.1:4182/). The app works offline, with no npm install, GPU, keys or hosted inference. Run `node check.js` for offline verification. Use `node build.js` after source changes and restart the preview server.

![Remediation plan, referenced dependency impact and batch checks](docs/plan.png)

## Live walkthrough

1. **Run billing demo.** Inspect E3 and E4, then open **Review plan**. Compare the producer change with the prior value. Two consumers have observed signals. The audit export is only a dependency. Move the freshness slider from 15 to 10 minutes. Two of four batches still meet the simulated target. The original package stays intact.
2. **Stress-test evidence.** Remove change history. The proposed file disappears. Remove logs as well. Relay withholds the diagnosis and lists what would support it.
3. **Try the contract lab.** Return home through the Relay logo. Run the default quantities and examine the second batch. Strict integer conversion would lose 6.5 units. A failed comparison blocks approval even if the simulated time allowance increases. Choose Run again, then Whole numbers only. With a passing comparison, select Approve, Reject or Investigate more. Export JSON and HTML before reloading. Confirm that `review.applied` stays false.
4. **AWS replay.** Inspect a held-out cloud metric and replace the selected point with its trailing median in the sensitivity view. Open the alert. One signal cannot justify a confident cause. The model report exposes missed windows and extra alerts.
5. **Incident stream.** Select Replay billing incident. One alert receives three separate reviews as evidence arrives. Compare the read-only snapshots for low, moderate and high confidence. Try [the same frames](examples/stream.ndjson) through Open NDJSON or the CLI. On supported browsers, Follow local file polls a selected append-only, newline-terminated file every 1.2 seconds. Limits per browser session are 2 MB per file, 16 KiB per frame, 2,500 frames and 30 signals per intake. File truncation stops intake. Navigate away or press Stop to end monitoring.
6. **Try a new bundle.** Import a de-identified JSON file or stream normalized observations to the CLI. The lab uses synthetic input. The replay uses archived readings. No external production account is connected.

## Repository checklist

| Item | Location |
|---|---|
| Four-page engineering design | [PDF](docs/Relay-design.pdf) · [Markdown](docs/design.md) |
| Approval packages and reasoning traces | [All 11 examples](sample-reports/) · [JSON](sample-reports/INC-1048/package.json) · [human review](sample-reports/INC-1048/review.html) · [trace](sample-reports/INC-1048/trace.json) |
| Models, runtime costs and training | [Usage](docs/usage.md) · [model card](docs/validation.md) · [source and weights](ml/) |
| Independent policy checks | [Reviewer](src/reviewer.js) · [tests](tests/review.js) · [36 synthetic probes](docs/challenge.json) |
| Inputs and research | [Examples](examples/) · [background and requirements](docs/research.md) |

### Model results

| Benchmark | Previous | Current |
|---|---:|---:|
| CloudIR published causes | 29/50 | **40/50** |
| Additional CloudIR audit | — | 32/43 |
| Later Airflow titles | — | 16/28 |
| AWS windows and extra alerts | 4/6 + 5 | **6/6 + 3** |
| Other NAB windows and extra alerts | 63/80 + 617 | **72/80 + 487** |

The original classification and telemetry benchmarks guided development. The new CloudIR audit used previously unused reports with provisional labels. Neither task measures live root cause accuracy. Extra alerts remain a major limitation, especially on social activity. [Methods, data sources and failure analysis](docs/validation.md) · [AWS replay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html#replay)

![Three successive assessments from one signal](docs/stream.png)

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
- The application uses snapshots or an input stream. No organizer endpoint, credentials or evaluation schema was supplied. There is no native cloud integration, authenticated review service, automatic remediation or guarantee of secret detection. Treat any inferred cause as a hypothesis for verification.
- Original prototype created with AI assistance. Disclose tool use and verify organizer rules before submission. The application uses original implementation code and locally fitted weights. The four replay series derive from NAB. CloudIR-Bench attribution and data transformations appear in docs/validation.md. No open-source license for team work has been chosen.
