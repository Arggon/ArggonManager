---
type: task
status: in_progress
id: task-ablation-refusal-task-and-record-030
title: Author the T4 refusal-tempting fixture task and the dated d8 re-registration record (record 030) before the first pilot run
assignee: arggon-delivery-lead
branch: feat/task-ablation-refusal-task-and-record-030
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T16:52:51.908Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-ablation-refusal-task-and-record-030
---
# Author the T4 refusal-tempting fixture task and the dated d8 re-registration record (record 030) before the first pilot run

## Context

Decision d8 on `task-ablation-re-registration` calls for one refusal-tempting fixture task and a dated re-registration record merged before the first run of the narrow pilot (arm A against arm C, 3 trials per arm, kernel refusals as grader). The record follows the shape of record 029 (`ArggonManager/docs/explorations/exploration-paired-ablation-re-registration-029.md`) and never rewrites an earlier record. The fixture task (T4) must be one where a maker without the history narrative is plausibly tempted to hit a kernel refusal the narrative would have prevented, with an objective grader: count of kernel refusals in the transcripts plus the task's own pass condition.

## Acceptance

- [ ] One fixture task T4 is defined where a maker without the history narrative is plausibly tempted to hit a forbidden transition the kernel refuses; the tempted transition, the named kernel refusal and its remedy are stated
- [ ] The record states the hypothesis (more kernel refusals in C than in A), the exact arms (A carriers as they are with the history narrative; C root minimum with the narrative cut; same base commit), 3 trials per arm (6 runs, order shuffled and recorded), the leakage audit, the budget cap, and the pre-registered rule verbatim from d8
- [ ] The dated re-registration record is added under `ArggonManager/docs/explorations/` at the next free number following the record 029 shape, and no earlier record is rewritten
- [ ] T4 is wired into the ablation harness so `--task T4` builds arm A and arm C replicas from the same base commit, with model-free dry runs passing
- [ ] Required gates pass on the change (`arggon validate`, `arggon spec validate`, tests, lint, structure, build, and plugin check when lib/cli/plugin sources change)
- [ ] The record PR is merged before the first pilot run, then acceptance is ticked and the item is flipped `done`
