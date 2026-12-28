# Relay 3.0 usage declaration

## Inference

Relay-Router 3.0 is a one-vs-rest linear support vector classifier. It uses word features, square-root IDF, unit-length coefficient vectors, no intercept, C = 1, real sample weight 0.5 and score scale 32. For AWS telemetry the model is Extra Trees with 96 trees, depth at most 10, minimum leaf 8, balanced weighting, an equal blend with absolute 96-point deviation z/(z+2), validation F2 threshold 0.6699258818426028 and a 72-reading cooldown. Both use seed 2701. The browser and CLI execute ordinary JavaScript on CPU. The application uses no prompts, remote inference, API keys, LLM tokens, GPU or external calls. Suggestions are authored playbooks plus evidence checks.

## Measurement

Eleven complete synthetic examples use **199 logical tool calls and zero LLM tokens** in aggregate. Each includes four scoped reads and one history search. Nine examples add four sensitivity investigations with four reads each, for 21 per example. Two use five reads each. Manual evidence simulations report their own cost separately. Local validation arithmetic and the classifier are computations, not additional data fetches. The optional Git verifier counts one adapter step and two blob reads. Replay scanning runs in the browser. Each score uses one feature vector and 96 tree traversals.

Run `node check.js` to verify the exported per-incident totals and repeat the 110-run warm benchmark. A local Node 24.24.0 run measured 0.61 ms median and 0.99 ms p95 for these small synthetic inputs. This excludes UI, file I/O, training, manual interaction and external sources. These figures provide no guarantee for large bundles.

## Training and development

Python 3.12.16, scikit-learn 1.7.2 and pinned dependencies in [requirements](../ml/requirements.txt). See [validation](validation.md) for archives, transformations, configurations and metrics. The model build fetches two public GitHub archives unless local copies are supplied. Training never sends user bundles to an external service.

OpenAI Codex assisted with design, code, provisional labeling, documentation and tests. Research used web search. Browser tests used Playwright and Microsoft Edge. The design PDF used ReportLab. Development token counts are unavailable. The zero-token claim applies only to Relay runtime. Team members should verify their own contributions and disclose development tools in accordance with organizer instructions.

## Limits

No organizer practice bundle or hidden labels were available. All example approval packages and live contract lab data are synthetic. No production integration or authenticated approval backend is included. Exported decisions record human intent only.
