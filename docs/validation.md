# Relay 3.0 | Real-data validation and model card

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

The chronological split uses reported start time strings without timezone conversion. Its last training day is 9 February 2024 and its first test day is 20 June 2024. The active classifier trains on the 265 early reports and 180 original synthetic fragments. An exploratory baseline also uses 1,080 augmented rows. We compared 192 configurations across linear SVM and logistic regression, optional character trigrams, three IDF exponents, four source weights and four values of C. Within a candidate, score scale minimizes validation log loss over six alternatives. Selection weights real validation macro F1 at 50%, real validation accuracy at 30% and synthetic validation macro F1 at 20%. The selected SVM scored 25/37 on real validation and 36/36 on synthetic validation. We normalize each one-vs-rest coefficient vector and use scale 32. Scores are uncalibrated. The previous test results were known during development. Retesting the same 50 examples is a regression comparison, not a fresh blind study.

| Classifier | Test accuracy | Macro F1 | Log loss |
|---|---:|---:|---:|
| Original synthetic router | 21/50 (42%) | 0.436 | 1.913 |
| Relay 2.0 hybrid router | 26/50 (52%) | 0.422 | 1.520 |
| Relay 3.0 linear SVM | 29/50 (58%) | 0.454 | 1.288 |

The SVM gained three correct predictions and improved macro F1 and log loss compared with Round 1. Macro F1 averages the seven classes present in the test labels. Schema and GCP lack independent test examples. Some holdout classes have only one case. Different model families and training inputs changed together, so this comparison cannot isolate the contribution of real data. The separate 50/54 synthetic result is a vocabulary regression check. It should never be presented as the project's expected real-world accuracy.

## Experiment B. AWS anomaly detection

Alexander Lavin and Subutai Ahmad describe the [Numenta Anomaly Benchmark](https://arxiv.org/abs/1510.03336). Relay uses [17 realAWSCloudwatch files](https://github.com/numenta/NAB/tree/ea702d75cc2258d9d7dd35ca8e5e2539d71f3140/data/realAWSCloudwatch) and the benchmark's combined_windows.json. See [license notice](NAB-LICENSE.txt). We converted the four test series and their window boundaries to JSON for replay. Only measurements enter the classifier. Window labels serve as supervised targets in training and reference overlays in the UI.

| Split | Entire series | Source readings | Usable after warm-up |
|---|---:|---:|---:|
| Train | 10 | 39,516 | 38,556 |
| Validation | 3 | 12,096 | 11,808 |
| Test | 4 | 16,128 | 15,744 |

We reserved sorted file indices 0, 5, 10 and 15 for test and 2, 7 and 12 for validation, counting from zero. Two series have repeated source timestamps. We retained their native order. Each feature uses the current measurement and at most 96 preceding readings. For each of three lookback lengths the model considers normalized distance from the mean, jump size, short and medium averages, distance outside the previous range and two measures of local variation. No centered windows or future observations enter the features.

We trained Extra Trees, random forest and gradient boosting with seed 2701. Validation event F1 across 21 configurations selected 96 Extra Trees with maximum depth ten, minimum leaf size eight and balanced class weights. The original threshold of 0.6668254157548839 maximized validation event F1 among upper-tail quantiles. We tuned the absolute 96-reading rolling z-score baseline with the same procedure. The new hybrid threshold applies to the default replay and streaming monitor. Lowering the slider is for exploration only.

A 72-reading cooldown follows each emitted alarm. The first alarm in a labeled window counts as a match. Extra alarms, including duplicates, count against precision. A missed window counts against recall. This custom event F1 is separate from the official NAB scoring system. It makes no claim about time to detection. A reference window is wider than a point anomaly.

| Detector | Matches | Extra alerts | Precision | Recall | Event F1 |
|---|---:|---:|---:|---:|---:|
| Rolling z-score | 5/6 | 20 | 20.0% | 83.3% | 0.323 |
| Hybrid | 4/6 | 5 | 44.4% | 66.7% | 0.533 |
| Extra Trees | 3/6 | 5 | 37.5% | 50.0% | 0.429 |

The original detector missed both EC2 CPU 24ae8d windows and one RDS CPU cc0c53 window because the peak scores stayed below its threshold. To reward recall, ml/calibrate.js searched 3,000 blends and thresholds on the validation split using event F2, breaking ties by F1 then higher threshold. The selected policy averages the tree score and z/(z+2) for absolute rolling deviation z over 96 prior readings. It triggers at 0.6699258818426028 and matched 5/7 validation windows with 12 extra alerts. The EC2 series now has one match. The other two misses peaked below threshold. The AWS test results were already known during development. Treat this comparison as retrospective.

### Transfer beyond AWS

After fixing the policy we evaluated 30 additional real [NAB series](https://github.com/numenta/NAB/tree/ea702d75cc2258d9d7dd35ca8e5e2539d71f3140/data) in timestamp order, totaling 253,466 readings. None participated in training or threshold selection. Each cell gives matches / windows and extra alerts. All three methods use the same cooldown in readings, so elapsed time varies by series.

| Family | Original | Hybrid | Rolling |
|---|---|---|---|
| Known cause | 14/19 +264 | 12/19 +66 | 8/19 +32 |
| Traffic | 11/14 +31 | 11/14 +23 | 9/14 +18 |
| Ad exchange | 3/14 +7 | 8/14 +14 | 7/14 +14 |
| Tweets | 30/33 +309 | 32/33 +514 | 33/33 +474 |

The hybrid matched 63/80 versus 58/80, with 617 versus 611 extra alerts. Its pooled precision was just 9.3%. Social activity dominated the false alerts. Keep existing SLA checks and require corroboration. A new deployment needs independent validation on its own workload. See [per-series results](../ml/detector-report.json).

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
