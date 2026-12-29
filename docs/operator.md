# Relay operator handbook

[Open Relay](https://vsanishwath.github.io/relay-shaastra-2027/dist/index.html) · [Repository guide](../README.md) · [Model card](validation.md)

![Operator journey](workflow.svg)

## 1. Choose an input

| Input | What happens | Operator check |
|---|---|---|
| [Live SQLite](live.md) | Poll ordered event rows from a local platform. | Watch the live timestamps and check the signal against the observed schema. |
| Incident bundle | Relay reads one JSON snapshot. | Remove private data. Check time zones and edge direction. |
| Incident stream | Each alert or refresh produces a separate review. | Check event order. Stop following a file before replacing it. |
| AWS replay | The browser scores archived CloudWatch readings locally. | Hide reference windows first, then reveal them to compare alerts. |
| Contract lab | A synthetic batch tests whether type conversion loses value. | Compare fractional quantities with whole numbers. |

## 2. Trace the data path

```mermaid
flowchart TD
  A[JSON snapshot] --> D[Read-only investigation]
  B[NDJSON events] --> C[Bounded metric history]
  C --> D
  D --> E[Local text classifier]
  D --> F[Upstream dependency graph]
  E --> G[Compare failure hypotheses]
  F --> G
  G --> H[Check citations and remove evidence in simulation]
  H --> I[Review package and proposed rollback]
  I --> J{Human decision}
  J --> K[Export a local record]
  style D fill:#d1f6ed,color:#07443a
  style J fill:#ffe6c2,color:#5a3006
```

**No source system receives a command.** The optional Git verifier reads historical files. Local exports contain evidence and can contain sensitive details. Review them before sharing.

## 3. Interpret an alert

![Priority and Watch](policies.svg)

1. Use **AWS replay** to compare policies on the same source. All three use the same underlying detector. Each runs its own cooldown, so individual alert times can differ.
2. Inspect the reason next to the policy selector. A **range breakout** extends the observed range. A **novel level** is far from previous values. A **rare jump** is unusually large relative to past changes. A **sustained shift** moves the five-reading mean outside its historical range. Strict filters more of the weaker changes.
3. Compare the selected point with the median replacement. This tests score sensitivity only. A high score alone cannot establish the cause.
4. Stream observations still enter the investigation history even when the detector declines to raise an additional error. Keep monitoring explicit failures and SLA breaches. Watch is a replay comparison, not a second production feed.

![Replay controls](replay.png)

## 4. Review the incident

![Incident investigation](case.png)

Open a numbered citation and check the actual time, source and component. In **Stress-test evidence**, hide changes, then hide logs. A proposal that depends on missing records must be rechecked before sign-off. Compare the component that failed first with consumers that only showed symptoms.

## 5. Stop at human review

![Review checks](plan.png)

| Decision | Use when |
|---|---|
| Approve | The proposed target is supported, validation passed and a reviewer accepts the remaining risk. |
| Reject | The proposal is unsafe or the evidence contradicts it. |
| Investigate more | The evidence is incomplete or a comparison needs another run. |

Approval is unavailable when checks fail. Each recorded decision ends the review. Export JSON or HTML before closing the tab. Verify that `review.applied` is false and preserve the original snapshot separately. The demo has no authenticated approval backend.
