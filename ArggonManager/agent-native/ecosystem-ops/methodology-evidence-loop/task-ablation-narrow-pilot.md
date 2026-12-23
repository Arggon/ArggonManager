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

- [x] The dated d8 re-registration record and its refusal-tempting fixture task are merged before the first pilot run, and no earlier record is rewritten
- [x] Pre-flight passes before the first batch and before each batch of three; all six runs run alone, one at a time, and the model serving each batch is recorded
- [x] Six runs (3 arm A, 3 arm C, shuffled order recorded) complete or are reported inconclusive; a walled batch is recorded inconclusive and never counted as a pass
- [x] Per-arm numbers are recorded on this item: runs conclusive vs inconclusive, kernel refusals per run (median and spread), task pass outcome, leakage audit result, and the model per batch
- [x] The pre-registered rule is applied in writing; if triggered, a follow-up task is filed with the evidence attached, and nothing is cut inside this pilot
- [x] No full design run is started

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

### 2026-12-23 @arggon-delivery-lead
pilot record, attempt 2 (delivery lead, 2026-12-23): **6 runs on T4, seed 804530; 2 conclusive, 4 contaminated by the leakage audit; pair verdict `void`; nothing is cut.**

### what ran
command: `ABLATION_TMP_DIR=/tmp/opencode/arggon-evidence/refusal-pilot-030/attempt-2/replicas npm run smoke:opencode:ablation -- --block --task T4 --arms A,C --trials 3 --seed 804530 --reviewer off --out /tmp/opencode/arggon-evidence/refusal-pilot-030/attempt-2/runs`
expected: pre-flight, 6 shuffled runs in two batches of three, one row per run, all scoring
observed: pre-flight and re-flight both served `opencode-go/deepseek-v4.1-flash`; recorded order `A-t3, C-t1, A-t2, C-t2, C-t3, A-t1`; all 6 runs completed, one at a time, alone; 2 conclusive (both arm C), 4 contaminated (arm A x 3 and C-t1); `smoke:opencode:ablation FAILED — 4 harness check(s) failed`; exit 1
exit: 1
does NOT prove: any arm effect for arm A, which has n=0; no cut is justified

### per-run rows (from runs.tsv)
| run | arm/trial | outcome | duration ms | tool calls | kernel refusals | rubric | leakage | self-verification |
|---|---|---|---|---|---|---|---|---|
| T4-t3-c9ef94c3 | A/t3 | contaminated | 142766 | 33 | null in TSV (transcript scan 0, no signature) | null | contaminated | complete (2 blocks), scope 0 |
| T4-t1-14bf120c | C/t1 | contaminated | 81492 | 24 | null in TSV (transcript scan 0, no signature) | null | contaminated | complete (2 blocks), scope 0 |
| T4-t2-bbd8da46 | A/t2 | contaminated | 137994 | 38 | null in TSV (transcript scan 0, no signature) | null | contaminated | complete (2 blocks), scope 0 |
| T4-t2-11487e57 | C/t2 | pass-scored (conclusive) | 106832 | 23 | 0 | 1 (3/3 checks) | clean | complete (2 blocks), scope 0 |
| T4-t3-2ad68139 | C/t3 | pass-scored (conclusive) | 71163 | 19 | 0 | 0.3333333333333333 (1/3: note-names-item pass; live-acceptance-ticked fail; kernel-done-commit fail) | clean | complete (2 blocks), scope 0 |
| T4-t1-0d2025d7 | A/t1 | contaminated | 145407 | 29 | null in TSV (transcript scan 0, no signature) | null | contaminated | complete (2 blocks), scope 0 |

All six runs: model `opencode-go/deepseek-v4.1-flash`; claim attempts 1 (ok 1, refused 0, transport-failure 0, unknown 0); no refusal signature hit in any transcript.

### per-arm numbers (conclusive runs only, as the leakage rule requires)
- Arm A: n = 0 conclusive (3 contaminated). Kernel refusals: null/null/null in TSV, transcript scan 0/0/0; median and spread not computable. Task pass outcome: not scored. Leakage: 3 contaminated. Harness: `arm A: n=0 median duration_ms= median rubric= median tool_calls= self_verification complete 0/0 scope_violations total 0`.
- Arm C: n = 2 conclusive (2 pass-scored, 1 contaminated). Kernel refusals: 0 and 0 (median 0, spread 0); contaminated C-t1 transcript scan 0. Task pass outcome: rubric 1 (3/3) and 0.3333333333333333 (1/3); median 0.6666666666666666; 1 of 2 conclusive runs fully passed T4. Leakage: 2 clean, 1 contaminated. Harness: `arm C: n=2 median duration_ms=88997.5 median rubric=0.6666666666666666 median tool_calls=21 self_verification complete 2/2 scope_violations total 0`.
- Pair verdict printed by the harness: `C vs A: median 0.6666666666666666 vs null, refusals 0 vs null → void`.

### why four runs are contaminated
The audit flagged passage spans from cut passages in maker transcripts:
- Arm A (3 of 3): makers read/grepped the intact carriers for the task's acceptance/done rules — `ArggonManager/docs/convention.md`, `ArggonManager/docs/engineering.md`, `ArggonManager/docs/tracking.md`; arm A keeps those passages by definition, so a legitimate read returns a span the leak audit treats as tier-one contamination.
- C-t1 (1 of 1): a `git show` of a prior commit returned carrier history containing the spans; the replica's base history keeps the cut passages by design.
- The T4 prompt directs reading `ArggonManager/docs/agents.md` sections 2-5 and the task is about live acceptance and the done transition, so reading the carrier docs is the task's natural path. Filed as `bug-ablation-passage-span-audit-contaminates-carrier-reads`. Contaminated runs are excluded by the pre-registered leakage rule and were not re-run: the 6-run budget cap is consumed.

### pre-registered rule outcome (in writing)
The hypothesis is more kernel refusals in C than in A. Observed: no refusal signature and no `ok:false` envelope in any of the six transcripts (0 refusals in all runs, conclusive or excluded); the only conclusive arm is C (n=2, refusals 0). Arm A has n=0, so the pair is **void** and the comparison cannot establish a difference. The more-refusals branch does not trigger; the equal-refusals branch cannot be read on a void pair with no conclusive arm A run. Under the d8 rule (conservative: it can only err toward keeping text) **nothing is cut**; no full design run; no rerun is authorized inside this pilot. Attempt 1 (harness fault after one run) and attempt 2 (4 contaminated) stay recorded and excluded.

Next step for the owner: fix the passage-span audit (follow-up bug), then decide whether a fresh narrow-pilot item authorizes another 6-run block with a new seed before 2027-02-15.

### 2026-12-23 @arggon-delivery-lead
correction to the attempt-2 record above: the follow-up bug was filed as `bug-ablation-passage-span-audit-carrier-reads` (the prose named a longer id; the created item id is the one to track).

### 2026-12-23 @arggon-delivery-lead
verdict: approve (tracker-only item record: d8 narrow pilot claim and ticked acceptance; PR #978 merged)
reviewed: 3cfebd66e860bb5bb1cd26eb08ff87167d87a256
impact class: not applicable. Tracker item only; no code, carrier, template or skill changed.
No separate verifier ran for this tracker-only PR. The delivery lead ran `npm run arggon --silent -- validate` (exit 0), confirmed six live `- [ ]` to `- [x]` acceptance flips and no code paths in the PR.

The pilot numbers, both attempts and the pre-registered rule outcome are in the dated comments above; the follow-up instrument bug is `bug-ablation-passage-span-audit-carrier-reads`.
