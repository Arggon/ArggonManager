---
type: task
status: todo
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
