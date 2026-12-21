---
type: task
status: cancelled
id: task-paired-ablation-agent-directed-pilot-rerun
title: "Re-run the minimum paired-ablation pilot on the corrected harness, on a task set the product owner has decided"
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Requested work: Re-run the minimum paired-ablation pilot on the corrected harness, on a task set the product owner has decided

The first pilot of `task-paired-ablation-agent-directed-text` is recorded on that item: nine runs, none scoreable, four harness defects filed as bugs. On a labelled sensitivity reading of the same nine runs every maker fixed T1 with a pinning test, so T1 has a ceiling and its rubric cannot separate the arms. Decision d6, on the same item, decides the task set and the metrics before this item starts.

## Acceptance

- [ ] The four harness bugs named on `task-paired-ablation-agent-directed-text` are fixed and merged, and a model-free run over a kept pilot replica passes every audit
- [ ] Decision d6 has a `decided:` comment before any maker session starts
- [ ] A fresh batch of nine runs, one task by three arms by three trials, runs alone with a pre-flight before the first and before each batch, on the task set d6 names
- [ ] The record lands as a dated comment on `task-paired-ablation-agent-directed-text` with per-arm numbers, n, variance, the leakage audit, kernel-refusal counts and the model per run, and the pruning rule is read only if no arm is void
- [ ] The remaining runs do not start before a product-owner go-ahead on that record

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Superseded and cancelled (delivery lead, Stage 4). Decision d6 was answered on 2026-12-21 (`decided: B` on `task-paired-ablation-agent-directed-text`): re-register the task set and metrics first, with its own pilot before any full runs.
This item was written before that answer and covers both paths. `task-ablation-re-registration` is now the one item that carries the work: the four harness bugs, the merged re-registration record, and the pilot at the minimum count, alone, with a pre-flight. Its row 1's model-free re-audit of a kept pilot replica is carried onto that item so nothing is lost. No run was made under this item.
