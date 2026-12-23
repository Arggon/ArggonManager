---
type: task
status: in_progress
id: task-ablation-narrow-pilot
title: "Run the pre-registered d8 narrow ablation pilot (arm A vs C, refusal-tempting task, 6 runs) and record its rule outcome"
assignee: arggon-delivery-lead
branch: feat/task-ablation-narrow-pilot
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T18:00:14.676Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-ablation-narrow-pilot
---
# Run the pre-registered d8 narrow ablation pilot (arm A vs C, refusal-tempting task, 6 runs) and record its rule outcome

## Context

Decision d8 on `task-ablation-re-registration` (product owner, 2026-12-22, approved Planboard plan rev 32, semanticRev 19) chose A, not now, narrower: arm A against arm C, one task that tempts a forbidden transition, 3 trials per arm (6 runs), kernel refusals as grader, expiry 2027-02-15. The narrow pilot was parked on 2026-12-23 at its named blockers; on 2026-12-23 the 17 d4 defects merged and are `done`, d7 merged (PR #966), the two harness bugs merged (PRs #969 and #970), and the owner enabled `arggon-maker` in the orchestrator's subagent allow-list. The prerequisites now hold and the pilot can run.

Pre-registered rule, verbatim from d8: "más rechazos en C que en A convierte esa regla en un rechazo del kernel con remedio o en un test, y después se corta la prosa; rechazos iguales, se corta el pasaje por el loop normal; caducidad 2027-02-15".

This item is the pilot only. Nothing is cut inside it; a cut is a follow-up task with the evidence attached. The full design is not run.

## Acceptance

- [ ] The dated d8 re-registration record and its refusal-tempting fixture task are merged before the first pilot run, and no earlier record is rewritten
- [ ] Pre-flight passes before the first batch and before each batch of three; all six runs run alone, one at a time, and the model serving each batch is recorded
- [ ] Six runs (3 arm A, 3 arm C, shuffled order recorded) complete or are reported inconclusive; a walled batch is recorded inconclusive and never counted as a pass
- [ ] Per-arm numbers are recorded on this item: runs conclusive vs inconclusive, kernel refusals per run (median and spread), task pass outcome, leakage audit result, and the model per batch
- [ ] The pre-registered rule is applied in writing; if triggered, a follow-up task is filed with the evidence attached, and nothing is cut inside this pilot
- [ ] No full design run is started
