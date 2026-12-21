---
type: task
status: in_progress
id: task-ablation-re-registration
title: "Ablation re-registration: a new task set and process metrics with their own pilot before any full run (decision d6, option B)"
assignee: arggon-delivery-lead
branch: feat/task-ablation-re-registration
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T14:49:51.335Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-ablation-re-registration
---
# Ablation re-registration: a new task set and process metrics with their own pilot before any full run (decision d6, option B)

## Context

Decision d6 on `task-paired-ablation-agent-directed-text`, answered by the product owner on 2026-12-21 (`decided:` comment `380c339f0`): option B, re-register the task set and metrics first, with its own pilot before any full runs. The first pilot's nine runs all solved T1 and were recorded inconclusive by instrument defect (9 runs, 0 scoreable), so the rubric cannot separate the arms. The strongest argument against B was that metrics chosen after seeing the data weaken a pre-registration; the answer is structural: the re-registration is merged, with its own hypotheses and thresholds, before the first run of the new pilot.

Order: (a) the four harness bugs close through the normal loop, each with a test that fails on the old behavior: `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`; (b) a dated re-registration record is written and merged before any new run, never rewriting the earlier one: two or three candidate tasks where the carrier history narrative plausibly changes what a maker does, chosen by a stated rule; the process metrics (self-verification compliance, scope discipline, duration, tool calls); the graders, the leakage audit, the budget and the pruning rule restated; (c) the pilot at the minimum count (3 arms × 3 trials), alone, pre-flight first; (d) stop.

Nothing is cut in this item. The full runs (2 tasks × 3 arms × 5 trials) need the product manager's go-ahead after the pilot report.

## Acceptance

- [ ] `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote` and `bug-ablation-pinning-test-detector-too-narrow` are each `done`, merged with a test that fails on the old behavior
- [ ] A model-free re-audit of a kept pilot replica and its transcript passes every audit on the fixed harness (carried over from `task-paired-ablation-agent-directed-pilot-rerun`)
- [ ] A dated re-registration record is merged before the first run of the new pilot, the earlier record is not rewritten, and it carries its own hypotheses and thresholds
- [ ] The record names two or three candidate tasks where the carrier history narrative plausibly changes what a maker does, chosen by a stated rule
- [ ] The record restates the process metrics (self-verification compliance, scope discipline, duration, tool calls), the graders, the leakage audit, the budget and the pruning rule
- [ ] The re-registration's merge sha and date are recorded on this item before the first new run
- [ ] The pilot runs at the minimum count (3 arms × 3 trials), alone, with a passed pre-flight recorded before it
- [ ] Pilot numbers are recorded on this item with n, variance, the leakage audit result and per-arm readings for every metric
- [ ] Nothing is cut in this item, and the full runs wait for the product manager's go-ahead after the pilot report
