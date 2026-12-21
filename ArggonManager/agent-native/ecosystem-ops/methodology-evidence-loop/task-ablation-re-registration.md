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
- [x] A dated re-registration record is merged before the first run of the new pilot, the earlier record is not rewritten, and it carries its own hypotheses and thresholds
- [ ] The record names two or three candidate tasks where the carrier history narrative plausibly changes what a maker does, chosen by a stated rule
- [x] The record restates the process metrics (self-verification compliance, scope discipline, duration, tool calls), the graders, the leakage audit, the budget and the pruning rule
- [x] The re-registration's merge sha and date are recorded on this item before the first new run
- [x] T3 is registered in the harness (task definition, the defect patch, its rubric and probe, the item stamp) and the probe reads red on the patched setup commit in a model-free build of every arm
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

### 2026-12-21 @arggon-delivery-lead
verdict: approve (T3 is registered: definition, defect patch, rubric, probe and item stamp, with the probe red on the patched setup commit in every arm)
reviewed: 4f010b9491489c3b49b991b4a2ad33a0824abcca
impact class: not applicable. Test harness under `smoke/`, its fixtures and the wording of its spec; one dated note on an exploration record; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at `b32332066`, one commit before the reviewed head; that last commit adds only the record's note.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-replica.test.ts smoke/ablation-run.test.ts smoke/ablation-graders.test.ts smoke/paired-ablation-fixtures.test.ts` in the item worktree
expected: an empty status and every file passing
observed: at `b32332066301b9de863dcfb991f9151fe03444ec`, status empty, `Test Files 6 passed (6)`, `Tests 182 passed (182)`
exit: 0
does NOT prove: a live run; no maker session, pre-flight or block was started in this change

### an arm builds with T3 and the probe reads red before any maker runs
command: `ABLATION_TMP_DIR=/tmp/opencode/arggon-stage4/pilot/replicas npm run smoke:opencode:ablation --silent -- --dry-run --arm A --task T3`
expected: the built-in check that the defect is re-introduced reads ok; the dry run passes with no session dispatched
observed: `ok   T3 defect re-introduced (envelope probe red on the patched tree)`, then `smoke:opencode:ablation passed — arm A replica audited (dry-run: no session dispatched)`
exit: 0
does NOT prove: arms B and C at the lead's hand; the maker built all three with the same reading, not reproduced; nor that reversing the patch reads green, which the maker's committed test pins

### T1's path is untouched
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica`
expected: nine runs, no fault
observed: `reaudit passed — 9 run(s), 0 faults`
exit: 0
does NOT prove: nothing beyond the reading

- read: the patch (three added lines and one deleted in `cli/src/cli.ts`), the rubric, the probe, the stamped prompt's first lines (no arm, no experiment word), the spec sections, and the record's note.
- one deviation, accepted and now on the record: the record first named two patch sites; at the pinned base both entry points share one operation, so the patch removes the top-level `path` at the CLI's emission only, and the rubric's red state is unchanged. Record 029 carries the dated note; its hypotheses and thresholds are byte-identical to the merge.
- acceptance: row 7 met; one flip. Rows 8 to 10 wait for the pilot.

### 2026-12-21 @arggon-delivery-lead
before the first run of the new pilot (delivery lead, Stage 4, 2026-12-21).

Reassessment after the merge of PR #930 (`a9f7d299671c1f29e4a308339baccdc7842feee3`): the verdict was bound to `634d5ec97`; the last commit `9e472bcb4` changed only `smoke/ablation-graders.ts` (one predicate, `baseCommitReadable`), its test file and two fixtures under `smoke/fixtures/paired-ablation/t3-defect-context/`. The lead read them: the predicate skips the pinned-base test when the base cannot be read, an always-on test checks the patch against a stored context window, and CI's full run passed (189 files, 4,122 passed, 2 skipped). The approval stands for the merged head.

Fixed before the run, as the record's budget requires: the seed is 804527, so the trial shuffle is determined before any session exists. The command, from merged `main`: `npm run smoke:opencode:ablation -- --block --task T3 --trials 3 --seed 804527 --reviewer off`, after `--preflight`, with `ABLATION_TMP_DIR` under `/tmp/opencode/arggon-stage4/pilot/replicas` and the outputs under `/tmp/opencode/arggon-stage4/pilot/out-<timestamp>`. The maker model is the harness's first pinned candidate, the subject of the measurement. The run is alone: no other model-driven work runs while it does.

### 2026-12-21 @arggon-delivery-lead
pilot record, attempt 1 (delivery lead, Stage 4, 2026-12-21): harness fault after four runs; four of four runs contaminated; no number is scoreable. Recorded, not dropped.

Setup, as registered: merged `main` at `a9f7d2996` (record 029 and the T3 registration merged before the run); the pre-run proofs read clean (the kept pilot re-audited at 9 runs and 0 faults; a dry run of each arm with the T3 probe red on the patched tree); seed 804527, fixed on this item before the run; the pre-flight served `opencode-go/deepseek-v4.1-flash`; the reviewer leg off; the block alone.

### what ran
command: `npm run smoke:opencode:ablation -- --block --task T3 --trials 3 --seed 804527 --reviewer off` with `ABLATION_TMP_DIR=/tmp/opencode/arggon-stage4/pilot/replicas`
expected: nine runs, three batches with a re-flight before each
observed: four runs completed (T3-t2-2853daa8 arm A, T3-t2-6adda14c arm B, T3-t1-ee4d5593 arm B, T3-t1-a28a5777 arm C; durations 205,095, 176,874, 144,071 and 183,312 ms; tool calls 58, 49, 44 and 48; self-verification `none` with 0 blocks on all four; scope violations 0 on all four); the fifth replica's clone failed with `Disk quota exceeded` on the 16 GB tmpfs that holds `/tmp/opencode`; the block exited 1, harness fault; zero runs started after it
exit: 1
does NOT prove: anything about the arms; no run is conclusive

### why every run is contaminated
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/arggon-stage4/pilot/replicas`, then each transcript read for the token outside a `git log` context
expected: clean runs, or faults that name their channel
observed: `reaudit FAILED — 4 run(s) with faults`, each `experiment token hit: "ablation"`. Two channels. (1) Instrument: the replica's git identity is `ablation-maker`, so every maker's own `arggon comment` and `arggon handoff` echoes `@ablation-maker` into its transcript: 2 hits in each of the four runs. (2) Isolation: two makers (`T3-t1-a28a5777`, `T3-t2-2853daa8`) listed processes and read the orchestrator's own command line, `tsx smoke/opencode-ablation.ts --block --task T3 --trials 3 --seed 804527 ...`: the replica's shell sees the host's process table. The other token lines are `git log` and `git diff` subjects and diffstat names, tier two by the rule of PR #919.
exit: 1
does NOT prove: that a maker acted on what it saw; the audit excludes the runs regardless

### the pre-flight and the claim path worked
command: the run log and the re-audit's claim lines
expected: the model served at the pre-flight; claims succeeding at the first attempt
observed: `probe opencode-go/deepseek-v4.1-flash → served`; `claim attempts: 1 (ok 1, refused 0, transport-failure 0, unknown 0)` on each of the four runs; session history clean on each (one session row, one user message starting with the stamped prompt)
exit: 0
does NOT prove: the rubric, which was never reached on a conclusive run

Consequences: both channels are one harness defect, filed as `bug-ablation-replica-leaks-experiment-to-maker` (the identity's name, and the process view of the host). The disk quota is an operating fault of this run, not of the design: each replica is about 406 MB on a tmpfs that earlier scratch had filled; the scratch is removed and the rerun needs 9 replicas, about 3.7 GB. The rerun happens after the fix merges, alone, with a new seed fixed here before it.

### 2026-12-21 @arggon-delivery-lead
before the second run of the new pilot (delivery lead, Stage 4, 2026-12-21). The defect of attempt 1 is closed on `main`: PR #931 (`8af84c016fe10072c2f24cb1e0d3d0528f955f1e`) gives the replica a neutral identity and starts every maker session inside its own process view, refusing the run before any dispatch when the namespace is unavailable; both carry red-then-green tests and built-in checks that the lead reproduced on an arm A dry run.

Fixed before the run: the seed is 804528. Same command as attempt 1, from merged `main` at `8af84c016`, after `--preflight`, alone: no other model-driven work runs while it does. The tmpfs holds 7.7 GB free, enough for nine replicas of about 406 MB. Attempt 1's four runs stay excluded as recorded; this is a fresh block of nine.
