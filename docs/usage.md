# Relay 3.2 usage declaration

## Inference

Relay-Router 3.2 uses logistic regression with normalized class vectors, no intercept, C = 5, IDF word weights, cue weight 8 and softmax scale 32. Sample weights are 2 for original CloudIR, 1 for synthetic and 0.4 for supplemental data. The detector combines 96 Extra Trees with local deviation, range, changes and seasonal residuals over up to 1,024 prior readings. The Priority check also compares up to 4,096 prior readings and their scores, starting after 288 observations. Its threshold is 0.67 and cooldown is 120 readings. Both models use seed 2701. The browser and CLI execute ordinary JavaScript on CPU. The application uses no prompts, remote inference, API keys, LLM tokens, GPU or external calls. Suggestions are authored playbooks plus evidence checks.

## Measurement

Eleven complete synthetic examples use **199 logical tool calls and zero LLM tokens** in aggregate. Each includes four scoped reads and one history search. Nine examples add four sensitivity investigations with four reads each, for 21 per example. Two use five reads each. Manual evidence simulations report their own cost separately. Local validation arithmetic and the classifier are computations, not additional data fetches. The optional Git verifier counts one adapter step and two blob reads. Replay scanning runs in the browser. Each score uses one feature vector and 96 tree traversals.

Run `node check.js` to verify the exported per-incident totals and repeat the 110-run warm benchmark. A local Node 24.24.0 run measured 0.95 ms median and 1.46 ms p95 for these small synthetic inputs. This excludes UI, file I/O, training, manual interaction and external sources. These figures provide no guarantee for large bundles.

## Training and development

Python 3.12.16, scikit-learn 1.7.2 and pinned dependencies in [requirements](../ml/requirements.txt). See [validation](validation.md) for archives, transformations, configurations and metrics. Airflow and DuckDB title features are included in the repository. The model build fetches two public GitHub archives unless local copies are supplied. Training never sends user bundles to an external service.

OpenAI Codex assisted with design, code, provisional labeling, documentation and tests. Research used web search. Browser tests used Playwright and Microsoft Edge. The design PDF used ReportLab. Development token counts are unavailable. The zero-token claim applies only to Relay runtime. Team members should verify their own contributions and disclose development tools in accordance with organizer instructions.

## Limits

No organizer practice bundle or hidden labels were available. All example approval packages and live contract lab data are synthetic. No production integration or authenticated approval backend is included. Exported decisions record human intent only.
