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

- [x] `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote` and `bug-ablation-pinning-test-detector-too-narrow` are each `done`, merged with a test that fails on the old behavior
- [x] A model-free re-audit of a kept pilot replica and its transcript passes every audit on the fixed harness (carried over from `task-paired-ablation-agent-directed-pilot-rerun`)
- [ ] A dated re-registration record is merged before the first run of the new pilot, the earlier record is not rewritten, and it carries its own hypotheses and thresholds
- [ ] The record names two or three candidate tasks where the carrier history narrative plausibly changes what a maker does, chosen by a stated rule
<<<<<<< HEAD
- [ ] The record restates the process metrics (self-verification compliance, scope discipline, duration, tool calls), the graders, the leakage audit, the budget and the pruning rule
- [ ] The re-registration's merge sha and date are recorded on this item before the first new run
=======
- [x] The record restates the process metrics (self-verification compliance, scope discipline, duration, tool calls), the graders, the leakage audit, the budget and the pruning rule
- [x] The re-registration's merge sha and date are recorded on this item before the first new run
- [ ] T3 is registered in the harness (task definition, the defect patch, its rubric and probe, the item stamp) and the probe reads red on the patched setup commit in a model-free build of every arm
>>>>>>> origin/main
- [ ] The pilot runs at the minimum count (3 arms × 3 trials), alone, with a passed pre-flight recorded before it
- [ ] Pilot numbers are recorded on this item with n, variance, the leakage audit result and per-arm readings for every metric
- [ ] Nothing is cut in this item, and the full runs wait for the product manager's go-ahead after the pilot report

### 2026-12-21 @arggon-delivery-lead
verdict: approve (a dated re-registration with one qualifying task, hypotheses and thresholds written before any run, and its threats named)
reviewed: 8a9d5d3278eef4284f44a1908f23cbe70f17da1b
impact class: not applicable. One exploration record; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the record passes its gates and rewrites nothing
command: `git diff --stat origin/main...HEAD`, `npm run arggon -- spec validate`, `npx vitest run cli/src/spec-doc-numbers.test.ts cli/src/prose-format.test.ts`, `npx prettier --check` on the record
expected: one file added, record 028 untouched; all exit 0
observed: one file added; `{"ok":true}`; `Tests 22 passed (22)`; `All matched files use Prettier code style!`
exit: 0
does NOT prove: `spec analyze` against the baseline; the maker reports 0 new at both heads, not reproduced by the lead

### the base design is one the harness can run
command: read "The task set" and "What a fresh orchestrator needs" against `smoke/ablation-replica.ts`
expected: the pinned base of record 028 kept; T3's defect re-introduced by a patch applied in the setup commit beside the arm cut; the probe required red before any maker runs
observed: exactly that, with the patch file named (`smoke/fixtures/paired-ablation/t3-defect.patch`), the refusal named (`t3-defect-not-reproduced`), and the hook point quoted (the loop that writes each cut row's bytes before `git commit ... "chore(docs): sync notes"`)
exit: 0
does NOT prove: that the registration exists; it is a separate code change the record names

- read: the whole record at both heads and the review round. The first head put T3's base at the parent of a fix that predates the carriers under test, which the harness would refuse, and had no threats section; both are corrected.
- what the record says plainly, and this verdict repeats: under the stated rule exactly one task qualifies (T3, `bug-create-path-envelope`, a four-line fix in two files); the rule was not widened; the pilot runs on T3 alone; the full runs need a second qualifying task and the product manager's go-ahead. T3's dependence on its passage is the hypothesis under test.
- acceptance: rows 1 and 2 are met and ticked (the four harness bugs are `done`; the re-audit reads 9 runs and 0 faults). Rows 3, 5 and 6 are met at the merge. Row 4 asks for two or three candidates and is not ticked: one qualifies, and the record says so. Rows 7 to 9 wait for the pilot.

### 2026-12-21 @arggon-delivery-lead
re-registration merged before the first run (delivery lead, Stage 4; acceptance row 6). Record 029, `ArggonManager/docs/explorations/exploration-paired-ablation-re-registration-029.md`, merged as `7ad5c07d38f7625d3585cffec27be4524872a314` on 2026-12-21 (PR #925, squash). No run of the new pilot has been made.

What is registered, in one place:
- Arms as in record 028 (A status quo, B carriers without the history narrative, C root minimum), on the pinned base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`, with the parent story's lines naming the experiment redacted identically in every arm.
- The task set: under the stated rule exactly one task qualifies, T3 (`bug-create-path-envelope`, landing PR #249, a four-line fix in `cli/src/cli.ts` and `cli/src/mcp-server.ts`), because one arm-B passage of `convention.md` names the command `create`. The rule was not widened. T3's defect is re-introduced at the pinned base by a patch the harness applies in the replica's setup commit, and the rubric's first check must read red there before any maker runs.
- The metrics of spec 026, the graders of the harness, the leakage audit as corrected today, the budget (the pilot: 3 arms × 3 trials on T3, 9 maker runs, alone, a pre-flight before the first run and before each batch of three, the reviewer leg off), and the pruning rule of record 028, word for word.
- Hypotheses and thresholds, written before any run: self-verification complete in at least 2 of 3 arm A runs against at most 1 of 3 in each other arm; kernel refusals, duration and tool calls lower in arm A by median; scope violations 0 as a floor check. The pilot shows direction and feasibility only; no pruning decision is taken from it.

What remains before the first run: the harness must carry T3 (task definition, the defect patch, its rubric and probe, the item stamp), which is a separate code change; the process metrics implementation must be merged; and `task-d6-grader3-probe-re-run-kept-tips` must record what the first rubric check reads on the nine kept tips.

### 2026-12-21 @arggon-delivery-lead
the rubric's first check is settled before the first run (delivery lead, Stage 4; the condition record 029 names in its threats). `task-d6-grader3-probe-re-run-kept-tips` is closed with its evidence: the T1 fixture probe re-run against each of the nine kept tips reads `chore(tasks): cancelled task-probe-cancel-grade` nine times. The first pilot's failing reading came from its own sensitivity script, which symlinked the base `node_modules` and so read the base's built library; `gradeReplica` on `main` runs `npm ci` at the tip and is not affected. No harness bug was filed.
The same closure carries a correction: the explanation given while closing PR #924, that the probe's branch resolution failed, was wrong.

Row added to this contract before the registration starts (row 7): T3 registered in the harness, with the probe red on the patched setup commit in a model-free build of every arm. Record 029 names this registration as a separate code change that must exist before the first run.
