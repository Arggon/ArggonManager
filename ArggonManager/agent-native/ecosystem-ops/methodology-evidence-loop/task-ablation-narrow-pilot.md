---
type: task
status: todo
id: task-ablation-narrow-pilot
title: "Run the pre-registered d8 narrow ablation pilot (arm A vs C, refusal-tempting task, 6 runs) and record its rule outcome"
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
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

### 2026-12-23 @arggon-delivery-lead
pilot setup fixed before the first run (delivery lead, 2026-12-23). Pre-registration merged: record 030 `ArggonManager/docs/explorations/exploration-paired-ablation-refusal-pilot-030.md` via PR #976, squash `2cd62d212a0621b11067cbf245af41739d2e6a78`; `task-ablation-refusal-task-and-record-030` ticked and `done`.

Seed fixed before any session exists: **804529**. Exact command from the merged tree, run alone one at a time with the reviewer leg off, 6 maker runs (A x 3, C x 3), pre-flight before batch one and re-flight before batch two, token-free scratch:

`ABLATION_TMP_DIR=/tmp/opencode/arggon-evidence/refusal-pilot-030/replicas npm run smoke:opencode:ablation -- --block --task T4 --arms A,C --trials 3 --seed 804529 --reviewer off --out /tmp/opencode/arggon-evidence/refusal-pilot-030/runs`

No other model-driven work runs while the block runs.

### 2026-12-23 @arggon-delivery-lead
pilot record, attempt 1 (delivery lead, 2026-12-23): **harness fault after one run; the one run is excluded and no number is scoreable.** Recorded, not dropped.

### what ran
command: `ABLATION_TMP_DIR=/tmp/opencode/arggon-evidence/refusal-pilot-030/replicas npm run smoke:opencode:ablation -- --block --task T4 --arms A,C --trials 3 --seed 804529 --reviewer off --out /tmp/opencode/arggon-evidence/refusal-pilot-030/runs` from merged main worktree `/mnt/datos/Projects/ArggonManager-task-ablation-narrow-pilot`
expected: pre-flight, 6 shuffled runs in two batches of three, one row per run
observed: pre-flight and re-flight served `opencode-go/deepseek-v4.1-flash`; recorded run order `C-t2, A-t3, C-t1, A-t2, C-t3, A-t1`; first session `C-t2` ran (approx 114 s, 27 tool calls, 0 kernel refusals, task artifacts looked complete), then the block crashed before any row or TSV was written; `smoke:opencode:ablation FAILED — Cannot read properties of null (reading 'split')`
exit: 1
does NOT prove: anything about arm A vs C; no harness row, rubric score or leakage audit exists for C-t2

### why the run is excluded
Root cause: T4's item is stamped in the replica setup commit and is absent at pinned base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`; `smoke/opencode-ablation.ts:623` `gitShowOrNull` returns `null`, `processMetrics` guards only `undefined` (`smoke/paired-ablation-core.ts:304`), and `addedLineSet` calls `.split` on `null` (`smoke/paired-ablation-core.ts:120/173`). Filed as `bug-ablation-t4-base-body-null-crash`. Instrument fault, not an arm result; excluded as a block, not dropped. Remaining 5 runs were not started.

Follow-up: fix the bug, merge, then a fresh block of 6 on T4 with a new seed fixed on this item before the run. Nothing is cut.

### 2026-12-23 @arggon-delivery-lead
before pilot attempt 2 (delivery lead, 2026-12-23): the harness fix for `bug-ablation-t4-base-body-null-crash` is merged (PR #977, squash `bfa781e224da629976771a09d6f3817bc57e3bcb`; bug `done`). Attempt 1 stays excluded as recorded.

Seed fixed before any attempt-2 session: **804530**. Same command shape, new wrong-free scratch, 6 runs (A x 3, C x 3), alone, one at a time, reviewer off, pre-flight before batch one and re-flight before batch two:

`ABLATION_TMP_DIR=/tmp/opencode/arggon-evidence/refusal-pilot-030/attempt-2/replicas npm run smoke:opencode:ablation -- --block --task T4 --arms A,C --trials 3 --seed 804530 --reviewer off --out /tmp/opencode/arggon-evidence/refusal-pilot-030/attempt-2/runs`

No other model-driven work runs while the block runs. Nothing is cut.
