# Relay 3.4 | Real-data validation and model card

## What the prototype establishes

Relay can classify a short account of a failure and detect unusual readings in an ordered stream. The two experiments below evaluate these tasks separately. Neither provides a blind end-to-end score for locating the initiating component of a data pipeline. No organizer bundle or official label mapping was available. Treat high confidence as a description of supporting records, never as an accuracy percentage.

## Experiment A. Failure-domain routing

Hoang Tran, Huong Ha, Tri Dang, Jeffrey Chan and Hongyu Zhang published [CloudIR-Bench](https://arxiv.org/abs/2610.29185). The [source repository](https://github.com/hoangtnm/CloudIR-Bench/tree/4296dd5e10a04b49c5ac93a5964fbff703771c0c) lists [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Relay adapts the corpus by normalizing cause text, filtering, annotating, partitioning and deriving word features. Source IDs and dates appear in ml/annotations.json. These changes and labels are our own. The original authors have not endorsed Relay.

The repository contains incident reports for Atlassian, Azure, GitHub, Google Cloud and Google Workspace. We selected short root_cause entries, collapsed whitespace, required 32 to 350 characters and omitted links. Of 519 eligible explanations, we reviewed alternate chronological entries, added 12 targeted candidates for scarce topics, excluded uninformative cases and pruned near-duplicates at a sequence similarity of 0.89. For Round 2 we added 105 previously unused older explanations after the same duplicate screen, holding both later partitions fixed. These 352 examples are a convenience sample. Codex assigned one provisional class per record from the wording of each cause, sometimes using only an excerpt. No independent reviewer adjudicated ambiguous cases. A cloud deployment, for instance, might plausibly fall under infrastructure or application code.

**The prediction target is the domain of a known explanation.** The input contains retrospective cause language, which is easier than inferring the cause from an initial alert. We did not use the report ID, provider, date or mitigation as classifier features. Event messages are the runtime input. Grouping, confidence, source attribution and abstention operate separately in the investigation engine.

| Type | Real training | Validation | Test |
|---|---:|---:|---:|
| Scheduling | 14 | 5 | 1 |
| Contract | 4 | 0 | 0 |
| SQL | 2 | 3 | 3 |
| GCP services | 3 | 1 | 0 |
| Access and connectivity | 53 | 4 | 10 |
| Infrastructure | 93 | 17 | 12 |
| API dependencies | 40 | 2 | 13 |
| Data quality | 4 | 1 | 1 |
| Application defects | 52 | 4 | 10 |
| Total | 265 | 37 | 50 |

The last original training date was 9 February 2024. Testing starts on 20 June 2024. We retained those partitions. For 3.1 we added the following training material.

* 57 excerpts from CloudIR reports longer than 350 characters before 10 February 2024. We exclude links, trim to 350 characters and prune near duplicates. One unambiguous domain cue group supplies a weak label. This can reinforce errors in the cues.
* 82 older [Apache Airflow issue titles](https://github.com/apache/airflow/issues) and 35 SQL-related [DuckDB issue titles](https://github.com/duckdb/duckdb/issues). These are selected public bug descriptions, not verified production diagnoses. The [Airflow](../ml/airflow.json) and [DuckDB](../ml/duckdb.json) feature snapshots contain normalized title terms, provisional zero-based domain labels, dates and source issue numbers. Append the issue number to the respective issues URL to inspect its source. Airflow terms are sorted and DuckDB terms preserve first occurrence. The last 28 Airflow examples are kept out of fitting. SQL examples were deliberately oversampled given only two SQL reports in CloudIR training.
* The original 180 synthetic messages remain. No supplemental examples enter the history retrieval index.

In version 3.1, the 619 training rows used word features and square-root counts of domain cues from [concepts.js](../src/concepts.js). Cue extraction stops before common impact clauses. The vocabulary and IDF fit only training rows. We compared 270 combinations of logistic regression or linear SVM, three IDF powers, three regularization settings, three CloudIR weights and five cue weights. Validation uses 37 real and 36 synthetic messages. Selection weights real macro F1 at 50%, real accuracy at 30% and synthetic macro F1 at 20%. Real validation log loss chooses score scale. The 3.1 logistic model matched 33/37 real validation labels. Scores are uncalibrated. We reviewed validation errors, prior test results and aggregate confusion counts during feature engineering. The 50-report comparison is retrospective.

| Classifier | Test accuracy | Macro F1 | Log loss |
|---|---:|---:|---:|
| Original synthetic router | 21/50 (42%) | 0.436 | 1.913 |
| Relay 2.0 hybrid router | 26/50 (52%) | 0.422 | 1.520 |
| Relay 3.0 linear SVM | 29/50 (58%) | 0.454 | 1.288 |
| Relay 3.1 logistic + cues | 40/50 (80%) | 0.754 | 0.862 |
| Relay 3.2 logistic + cues | 41/50 (82%) | 0.864 | 0.788 |

Macro F1 averages classes represented in each evaluation. The 50-case set lacks contract and GCP reports. The separate synthetic vocabulary check fell from 50/54 to 49/54.

### Additional checks

After fixing the 3.1 classifier, we labeled previously unused CloudIR cases dated from 20 June 2024. We removed near duplicates at 0.78 similarity against the original records and within the audit. Of 45 candidates we omitted one symptom without a cause and one multi-cause event before scoring. The [43 provisional labels](../ml/audit-labels.json) yielded **32/43 (74.4%), macro F1 0.720**. This is a same-source check, with labels assigned by the development assistant. On the 28 later Airflow titles, **16/28 (57.1%), macro F1 0.402**. The model struggles with terse, ambiguous issue descriptions. Independent human labels and new event bundles are still needed.

### What changed in 3.2

We expanded training to **737 rows**. The additional material comprises 78 earlier [Airflow bug titles](../ml/airflow-extra.json) and 40 longer CloudIR excerpts annotated from the cause text. Feature snapshots retain issue numbers for source lookup. Open an issue by appending its number to [Apache Airflow issues](https://github.com/apache/airflow/issues). The new Airflow examples are a targeted sample of domain-specific failures. The 40 excerpt labels in [fit-router.py](../ml/fit-router.py) use row positions in the pinned longer-report extract. They supersede weak labels. The final counts are 265 original CloudIR, 40 reviewed excerpts, 57 weak labels, 160 Airflow titles, 35 DuckDB titles and 180 synthetic training messages.

The new features distinguish prose from terse error messages, with extra weight for explicit error types and domain cues. We evaluated the same 270 combinations and selected by minimum validation log loss. The winner matched 33/37 real validation labels. Development included reviewing validation errors, aggregate benchmark results and several alternative weighting rules, so the old test and audit sets are now regression checks. We did not train on their labels.

| Check | 3.1 | 3.2 | 3.2 macro F1 |
|---|---:|---:|---:|
| Additional CloudIR | 32/43 | 34/43 | 0.764 |
| Airflow titles | 16/28 | 21/28 | 0.724 |
| Later Airflow sample | — | 8/16 | See scorecard |

The later Airflow results come from 16 selected 2023 titles excluded from fitting. Small samples, incomplete category coverage and shared label authors limit generalization. The synthetic vocabulary check declined from 49/54 to 45/54. The separate incident regression suite remains mandatory. Full [confusion matrices](../ml/scorecard.json) include all nine classes.

### 3.3 incident routing

The [Apache feature snapshot](../ml/apache.json) adds **93 Airflow and 18 Beam** training titles and reserves 17 additional Airflow titles from 2023. The public issue number maps to [Apache Airflow](https://github.com/apache/airflow/issues) or [Apache Beam](https://github.com/apache/beam/issues). The development assistant selected relevant historical issues, normalized the title words, removed duplicate term sets against existing Airflow snapshots and assigned provisional labels. These are targeted examples and are not representative random samples. All comparisons retain the prior test labels.

We trained on 848 rows using 253 Airflow, 18 Beam, 35 DuckDB, 305 reviewed CloudIR, 57 weakly labeled and 180 synthetic rows. Feature changes include cause emphasis early in prose and joint recognition of split product names and error tokens in short titles. Of 270 candidates, the logistic classifier achieved the lowest real validation log loss (0.295). Its validation score was 33/37. Hyperparameter selection excludes test labels. Aggregate results on the prior partitions were observed while revising the features.

| Classification | 3.2 | 3.3 |
|---|---:|---:|
| Original CloudIR | 41/50 | 41/50 (82.0%, macro F1 0.865) |
| CloudIR audit | 34/43 | 36/43 (83.7%, macro F1 0.818) |
| Airflow | 21/28 | 25/28 (89.3%, macro F1 0.921) |
| Later Airflow | 8/16 | 12/16 (75.0%) |
| New 2023 Airflow | — | 16/17 (94.1%) |
| Synthetic vocabulary | 45/54 | 43/54 |

The newest check is small and biased toward specific error descriptions. Other results do not establish 90% general accuracy. The [scorecard](../ml/scorecard.json) stores counts and confusion matrices.

### 3.4 infrastructure and cross-project evaluation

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

**Data and provenance.** The frozen [title features](../ml/platforms.json) contain project, issue number, date, normalized terms, split and a single assistant-assigned domain. To inspect an issue, use https://github.com/{repo}/issues/{id}. Searches covered closed bugs ordered by creation date in 2021 and 2025 for [Kubernetes](https://github.com/kubernetes/kubernetes/issues), [Prometheus](https://github.com/prometheus/prometheus/issues), [Grafana](https://github.com/grafana/grafana/issues), [pandas](https://github.com/pandas-dev/pandas/issues) and [Airflow](https://github.com/apache/airflow/issues). From the first 100 results per project and year we selected 113 training titles from 2021 and a separate 2025 sample from the first 12 per project, excluding five unsuitable or unclear cases before reviewing predictions. This convenience sample has no independent label adjudication. Tests reject repeated project and issue IDs or identical sorted feature lists between the new and historical issue data. They cannot rule out semantically similar reports.

Training comprises 265 original CloudIR records, 133 additionally reviewed excerpts, 38 weak labels, 306 earlier issue titles, 113 new titles and 180 synthetic fragments. Reviewed labels replace overlapping weak assignments. We revised domain cues to distinguish host failures from incidental component mentions. The final grid compared 288 linear models using the sum of real and synthetic validation macro F1 minus real validation log loss. Scale was chosen by validation log loss. Logistic regression won with C = 5, IDF power 1, cue weight 8, supplemental weight 0.4 and scale 24. See [training code](../ml/fit-router.py) and [confusion matrices](../ml/scorecard.json).

Development macro F1 was 0.904, distinct from the fraction correct. The older original CloudIR split lost three matches while its additional audit gained three. The 2025 sample scored 0.596 macro F1 across represented labels. Application defects accounted for 11 of its 18 errors. For a deployment estimate, collect a new sample with independent incident-owner labels and evaluate the full investigation including abstentions.

## Experiment B. AWS anomaly detection

Alexander Lavin and Subutai Ahmad describe the [Numenta Anomaly Benchmark](https://arxiv.org/abs/1510.03336). Relay uses [17 realAWSCloudwatch files](https://github.com/numenta/NAB/tree/ea702d75cc2258d9d7dd35ca8e5e2539d71f3140/data/realAWSCloudwatch) and the benchmark's combined_windows.json. See [license notice](NAB-LICENSE.txt). We converted the four test series and their window boundaries to JSON for replay. Only measurements enter the classifier. Window labels serve as supervised targets in training and reference overlays in the UI.

| Split | Entire series | Source readings | Usable after warm-up |
|---|---:|---:|---:|
| Train | 10 | 39,516 | 38,556 |
| Validation | 3 | 12,096 | 11,808 |
| Test | 4 | 16,128 | 15,744 |

We reserved sorted file indices 0, 5, 10 and 15 for test and 2, 7 and 12 for validation, counting from zero. Two series have repeated source timestamps. We retained their native order. Each feature uses the current measurement and at most 96 preceding readings. For each of three lookback lengths the model considers normalized distance from the mean, jump size, short and medium averages, distance outside the previous range and two measures of local variation. No centered windows or future observations enter the features.

We trained Extra Trees, random forest and gradient boosting with seed 2701. Validation event F1 across 21 configurations selected 96 Extra Trees with maximum depth ten, minimum leaf size eight and balanced class weights. The original threshold of 0.6668254157548839 maximized validation event F1 among upper-tail quantiles. We tuned the absolute 96-reading rolling z-score baseline with the same procedure. The previous hybrid threshold appears in the comparison below. Lowering the slider is for exploration only.

The earlier methods use a 72-reading cooldown. The adaptive method uses 120. The first alarm in a labeled window counts as a match. Extra alarms, including duplicates, count against precision. A missed window counts against recall. This custom event F1 is separate from the official NAB scoring system. It makes no claim about time to detection. A reference window is wider than a point anomaly.

| Detector | Matches | Extra alerts | Precision | Recall | Event F1 |
|---|---:|---:|---:|---:|---:|
| Rolling z-score | 5/6 | 20 | 20.0% | 83.3% | 0.323 |
| Priority | 6/6 | 2 | 75.0% | 100% | 0.857 |
| Watch | 6/6 | 3 | 66.7% | 100% | 0.800 |
| Hybrid | 4/6 | 5 | 44.4% | 66.7% | 0.533 |
| Extra Trees | 3/6 | 5 | 37.5% | 50.0% | 0.429 |

The original detector missed both EC2 CPU 24ae8d windows and one RDS CPU cc0c53 window because the peak scores stayed below its threshold. To reward recall, ml/calibrate.js searched 3,000 blends and thresholds on the validation split using event F2, breaking ties by F1 then higher threshold. The selected policy averages the tree score and z/(z+2) for absolute rolling deviation z over 96 prior readings. It triggers at 0.6699258818426028 and matched 5/7 validation windows with 12 extra alerts. The earlier hybrid had one EC2 24ae8d match. The other two misses peaked below threshold. The AWS test results were already known during development. Treat this comparison as retrospective.

### Transfer beyond AWS

For the prior hybrid we evaluated 30 additional real [NAB series](https://github.com/numenta/NAB/tree/ea702d75cc2258d9d7dd35ca8e5e2539d71f3140/data) in timestamp order, totaling 253,466 readings. These 30 series did not train the trees. We inspected results while developing the new adaptive policy, so all telemetry results below are retrospective. Each cell gives matches / windows and extra alerts.

| Family | Original | Hybrid | Rolling | Watch |
|---|---|---|---|---|
| Known cause | 14/19 +264 | 12/19 +66 | 8/19 +32 | 17/19 +116 |
| Traffic | 11/14 +31 | 11/14 +23 | 9/14 +18 | 12/14 +13 |
| Ad exchange | 3/14 +7 | 8/14 +14 | 7/14 +14 | 10/14 +24 |
| Tweets | 30/33 +309 | 32/33 +514 | 33/33 +474 | 33/33 +334 |

The adaptive policy matched **72/80 with 487 extra alerts**. Precision was 12.9%, recall 90% and F1 0.225. Known-cause and ad-exchange extra alerts increased. On the original AWS validation set, matches fell from 5/7 to 4/7 with 12 extras. The AWS replay improved from 4/6 to 6/6 with three extras. The small sample and development reuse preclude a general accuracy claim.

The new policy checks local scores against long-term deviation and first differences over up to 1,024 earlier points. It adds range breakouts and jumps after 288 observations. On smoother series it tests lags of 12, 24, 48, 96, 168 and 288 readings with at least three cycles, requiring residual RMS below 70% of local standard deviation. A 2.5 RMS deviation then reaches the 0.67 trigger. The adaptive rules and cooldown were chosen after exploring results across the AWS and other NAB series. They are engineering choices. Longer cooldown can hide separate incidents and accounts for some reduction in alert volume. All score inputs are causal. Replay and streaming share [one implementation](../src/telemetry.js).

The hybrid matched 63/80 versus 58/80, with 617 versus 611 extra alerts. Its pooled precision was just 9.3%. Social activity dominated the false alerts. Keep existing SLA checks and require corroboration. A new deployment needs independent validation on its own workload. See [per-series results](../ml/detector-report.json).

### 3.2 priority alerts and the cost of filtering

Version 3.2 keeps the 3.1 adaptive detector as Watch and uses Priority for live numeric event promotion. Both modes use the same 0.67 score threshold and 120-reading cooldown. Cooldowns run independently, so a priority event can occur at a different index than the nearest Watch event. Watch starts at index 96, Priority at index 288. The warm-up penalty counts towards missed windows.

The filter uses up to 4,096 preceding values. Level is absolute distance from the mean divided by historical standard deviation. Jump is absolute first difference divided by prior RMS difference. Activity counts prior above-threshold scores through 12 points before the current reading, divided by history length. An alert passes if any of these conditions holds.

* Range extends more than 5% beyond the observed span and level or jump exceeds 5.
* Distance from the nearest historical value exceeds 5% of the span, level or jump exceeds 4 and activity is below 1%.
* Jump exceeds 8, the step exceeds one quarter of the largest prior step and activity is below 0.1%.

| Family | Priority hits | Extra alerts | Precision |
|---|---:|---:|---:|
| Known cause | 4/19 | 7 | 36.4% |
| Traffic | 10/14 | 2 | 83.3% |
| Ad exchange | 9/14 | 2 | 81.8% |
| Tweets | 27/33 | 43 | 38.6% |
| Combined | 50/80 | 54 | 48.1% |

Priority event F1 is 0.543 and recall is 62.5%. The filter removes 433 extra alerts but misses 22 additional windows compared with Watch. The largest recall loss is the known-cause family. Keep explicit failure and SLA checks. The separate AWS validation result is 4/7 and one extra alert. Filter design used both AWS and transfer benchmark results to compare thresholds and warm-up periods. There is no fresh blind telemetry evaluation. The filter is an engineering heuristic on top of a trained forest.

### 3.3 longer history and Strict mode

From each Watch candidate, compute level and jump over up to 32,768 prior values, with activity and maximum step limited to 4,096. The new five-point trend compares the last five readings including the current point against non-overlapping history of preceding five-point averages. Priority requires any of the following.

* A new extreme with peak standardized level or jump above 3.
* Nearest-value distance above 5% of the historical span with peak above 4 and activity under 0.5%.
* A jump over 8 with a step above one quarter of the recent maximum and activity under 0.1%.
* A five-point average beyond the previous range with peak above 3.

Strict raises the breakout cutoff to 4, limits novelty activity to 0.1%, and requires a trend beyond the range by over 10% with activity below 0.3%. The rare jump condition is unchanged. Warm-up and cooldown are unchanged from 3.2. The [shared implementation](../src/telemetry.js) uses past and current values only. We explored thresholds on these same benchmarks. They are development results, not blind forecasts.

| Family | Watch hits + extras | Priority hits + extras | Strict hits + extras |
|---|---:|---:|---:|
| Known cause | 17/19 +116 | 6/19 +7 | 6/19 +6 |
| Traffic | 12/14 +13 | 11/14 +4 | 10/14 +1 |
| Ad exchange | 10/14 +24 | 8/14 +4 | 8/14 +1 |
| Tweets | 33/33 +334 | 25/33 +18 | 20/33 +8 |
| Combined | 72/80 +487 | 50/80 +33 | 44/80 +16 |

Priority improves precision from 48.1% to 60.2% at 62.5% recall. Strict reaches 73.3% precision at 55% recall. Watch reaches 90% recall at 12.9% precision. No policy achieves both 70% precision and 80% recall here. Priority and Strict each detected 6/6 AWS replay windows with two extra alerts and 5/7 AWS validation windows with one extra. The browser session cap restricts history length for new live data. Automated tests also compare streaming and offline predictions over 33,000 readings.

## Experiment C. End-to-end synthetic probes

[36 diagnostic probes](challenge.json) cover nine separately authored pairs under four conditions. The paired run recovered the expected first component and domain in 8/9 cases. It withheld the access diagnosis. Removing corroboration produced 9/9 abstentions. Adding a later recovery produced another 9/9 abstentions. All 9 healthy scenarios were classified as likely false alarms. No probe included a verified file target, and none enabled approval. The variants share wording and the designer knows the expected outcomes. These checks demonstrate behavior on controlled inputs and cannot estimate performance on hidden incidents.

## Reproducibility

The offline app contains both models. Retraining requires Node 24 and Python 3.12. In a fresh environment with internet access, run these commands from the project root.

~~~sh
python -m pip install -r ml/requirements.txt
python ml/reproduce.py
~~~

This downloads pinned GitHub archives into scratch space and rebuilds models and the page. You can instead supply the pinned archives locally as CloudIR.zip and NAB.zip and run `python ml/reproduce.py PATH_TO_ARCHIVES`. The training scripts read data files without importing repository code. The runtime never calls a model endpoint. The standalone checks are node tests/run.js, node tests/stream.js, node tests/real.js and node tests/review.js. Run `node check.js` to include the diagnostic probes and compare frozen reports. See ml/scorecard.json for confusion counts and validation results. All labels there use zero-based src/books.js order.

## Next independent evaluation

Preserve this split as development history. Use new organizer incidents for a blind audit of component localization, severity, evidence validity, coverage, wrong confident answers and target selection. Have two engineers independently label ambiguous records. Do not tune thresholds on the four replay series. Keep benchmark data separate from real customer uploads and never use a historical text match to support an incident claim.
