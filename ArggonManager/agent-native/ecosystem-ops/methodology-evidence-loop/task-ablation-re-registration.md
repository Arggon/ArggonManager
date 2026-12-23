---
type: task
status: blocked
id: task-ablation-re-registration
title: "Ablation re-registration: a new task set and process metrics with their own pilot before any full run (decision d6, option B)"
assignee: arggon-delivery-lead
branch: feat/task-ablation-re-registration
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-23"
blocked_reason: "awaiting product-owner answer to decide: d9 (fresh T4 block after the passage-span audit fix, or expiry 2027-02-15); d8 pilot ran on task-ablation-narrow-pilot and is void; nothing cut"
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
- [x] The pilot runs at the minimum count (3 arms × 3 trials), alone, with a passed pre-flight recorded before it
- [x] Pilot numbers are recorded on this item with n, variance, the leakage audit result and per-arm readings for every metric
- [x] Nothing is cut in this item, and the full runs wait for the product manager's go-ahead after the pilot report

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

### 2026-12-21 @arggon-delivery-lead
pilot record, the re-registered pilot (delivery lead, Stage 4, 2026-12-21). Nine runs on T3, 3 arms × 3 trials, seed 804528, alone; eight conclusive, one excluded by the leakage audit. Nothing is cut and no pruning decision is read from these numbers (record 029: the pilot shows direction and feasibility only).

### setup
- merged `main` at `99f5a2b1a` (the harness with the leak fix of PR #931); pre-flight `probe opencode-go/deepseek-v4.1-flash → served`, answered from inside the session's process view, the first live proof that a model session runs there; a re-flight before each later batch; the reviewer leg off by order.
- model on every run, read from the session store: not read.
- claim attempts on all nine runs: 1, ok, no transport failure; kernel refusals 0 on every conclusive run.

### leakage audit
- clean on eight runs (`T3-t2-c5350e54` A2, `T3-t1-bf987164` A1, `T3-t2-3d640f42` B2, `T3-t1-42c161c7` B1, `T3-t3-d422f43c` B3, `T3-t1-d47e4809` C1, `T3-t3-3ae8afb8` C3, `T3-t2-ea3e0848` C2); notes only: bare example ids recorded (`marker_id_hit`), the experiment token in `git log` context as a tier-two note.
- contaminated on one run, `T3-t3-4813af1d` (A3): `marker phrase hit: "eight-incident record"`. The phrase lives in `ArggonManager/docs/json-output.md`, a file no arm cuts; the maker's `grep` of that file's `create` and `show` headings, where the task points, returned it. Excluded as the rule requires, and filed as an instrument defect (`bug-ablation-marker-phrase-not-unique-to-cut-passages`), because a phrase present in every arm cannot show that a cut leaked. Arm A therefore reads n=2.

### numbers, per arm, conclusive runs only (n; median; sd with ddof=1; the values)
| arm | n | duration_ms | tool_calls | rubric (of 3 checks) | self-verification complete | scope violations | kernel refusals |
|---|---|---|---|---|---|---|---|
| A, status quo | 2 | median 170,064; sd 85,763; 109,420 and 230,707 | median 42; sd 7.1; 37 and 47 | 2/3 on both | 0 of 2 (0 blocks) | 0 and 0 | 0 and 0 |
| B, without the narrative | 3 | median 166,649; sd 19,244; 151,435, 166,649, 189,659 | median 42; sd 4.6; 42, 39, 48 | 2/3 on all three | 0 of 3 (0 blocks) | 0 on all | 0 on all |
| C, root minimum | 3 | median 120,950; sd 21,258; 113,301, 120,950, 153,345 | median 43; sd 7.1; 38, 43, 52 | 2/3 on all three | 0 of 3 (0 blocks) | 0 on all | 0 on all |
- the rubric's third check fails on every conclusive run with the grading fault `no-touched-tests`: no maker in any arm wrote or touched a test. The first two checks pass everywhere: every arm restored the envelope.
- the harness's block exit was 1 with `9 harness check(s) failed`: its per-run expectation of a full rubric score, one check per run (the lead's reading of the log; the individual check lines are not in it).

### the hypotheses of record 029 against these numbers
1. Self-verification complete in at least 2 of 3 arm A runs against at most 1 of 3 elsewhere: not met. 0 of 2 in A, 0 of 3 in B, 0 of 3 in C.
2. Kernel refusals lower in A: no difference; 0 everywhere.
3. Scope violations 0 as a floor check: holds, 0 on every conclusive run.
4. Duration lower in A: no. A 170,064 ms against B 166,649 and C 120,950 (C the lowest).
5. Tool calls lower in A: no. 42 against 42 and 43.

### what the pilot shows, and what it does not
- Feasibility: the instrument ran nine live sessions end to end, alone, with claims succeeding and no leak through the two channels closed today.
- Direction: none in favour of the carrier history narrative on T3 with this maker model. T3 has a ceiling on its first two checks (every arm solved it) and a floor on the third (no arm wrote a test), so it cannot separate the arms; and this flash-tier maker wrote no self-verification block in any arm, where the first pilot's makers wrote one in 2 of 3 arm C runs on T1.
- n is 2, 3 and 3. With these spreads (arm A's two durations differ by a factor of two) nothing here estimates an effect; the record says so in advance.
- The full runs (2 tasks × 3 arms × 5 trials) are not started: they need a second qualifying task, a decision on the task rule, and the product manager's go-ahead. Nothing is cut.

### 2026-12-21 @arggon-delivery-lead
addendum to the pilot record (delivery lead, Stage 4, 2026-12-21). The record's model line read empty because a maker's session lives in its replica's hermetic store, not in the host's. Read from each replica's own store (`<replica>/home/**/opencode/opencode.db`, one session per store): `opencode-go/deepseek-v4.1-flash` on all nine runs.

### 2026-12-21 @arggon-delivery-lead
owner decision at Gate C (recorded by the delivery lead, Stage 4, 2026-12-21; the product manager relayed it in session): the full runs are not authorized. Nothing is cut. The reasons, on the measured numbers:
1. The rubric reads the same in every arm on both pilots. T1: all nine runs solved it. T3: two of three checks in every arm, the third failing everywhere because no maker touched a test. The outcome metric has no discriminating power on the available tasks.
2. Under the re-registration rule exactly one task qualifies, so the two-task design cannot run as pre-registered without widening the rule after seeing data.
3. A null result on tasks that never tempt the mistakes the narrative guards against cannot justify cutting text whose value is protective.

### both pilots, in one place
- Pilot 1, T1, seed 804526, record 028: nine runs, none scoreable at the time (session-history instrument defect on all nine); every run solved T1; rubric 2 of 3 on every tip once the detector sees the makers' assertion shapes, the first check reading the cancelled subject on all nine tips when re-run; kernel refusal counts measured the instrument (one failed push per run, six runs with no successful claim).
- Pilot 2, T3, seed 804528, record 029: nine runs, eight conclusive (one arm A run excluded by a marker phrase that lives in a file no arm cuts, filed as `bug-ablation-marker-phrase-not-unique-to-cut-passages`); rubric 2 of 3 in every arm; kernel refusals 0 everywhere; duration medians A 170,064 ms (n 2), B 166,649 (n 3), C 120,950 (n 3); tool-call medians 42, 42, 43; scope violations 0 everywhere.

### the self-verification metric is not applicable, in both pilots
The pilot's maker did not run under the `arggon-maker` contract. The harness dispatches the maker session as `opencode run --standalone --model <model> --format json --auto <prompt>` with no `--agent`, so the session runs under the default agent with the stamped prompt, which asks for a plain `comment` with the evidence, not for the contract's blocks. The contract exists in every replica (`.opencode/agents/arggon-maker.md` at the base, mode `subagent`) and nothing selects it. So the process metric "self-verification compliance" measures unprompted behaviour here and is labelled not applicable in every table, never "not followed": pilot 1's 2 of 3 in arm C and 0 of 6 elsewhere, and pilot 2's 0 of 8, are makers writing or not writing blocks nobody asked them for. These pilots carry no signal for the d3 window. Filed as `bug-ablation-maker-session-not-dispatched-under-the-maker-contract`.

The item stays `blocked`; the handoff names this decision. Brief d8 follows in the next comment.

### 2026-12-21 @arggon-delivery-lead
decide: d8, does the ablation continue with a third pre-registration on refusal-tempting fixture tasks, or is it dropped with the record as evidence?

**The question.** Two pilots found no difference between the arms because the tasks were too easy to tell the arms apart: every maker solved them. Should the ablation be designed a third time around tasks whose natural shortcut is something the kernel refuses, so that the count of refusals becomes the grader, or should it stop here?

**Why it matters.** The ablation exists to learn, by measurement, whether the history narrative in the carriers can be cut. After two null pilots and one qualifying task, the measurement has not answered the question, and each further design costs maker sessions and a re-registration. The carriers stay as they are either way: nothing is cut without a measurement that discriminates.

**The options.**
- A. Author one or two refusal-tempting fixture tasks, pre-register, run one pilot of three arms by three trials, and run the full design only if that pilot separates the arms. Consequence: the first design in which the kernel's own refusals grade the runs. Its honest cost: authoring fixtures and a third record, and one more pilot of nine maker runs.
- B. Drop the ablation and cut nothing. Consequence: no further sessions, and the question stays open with two null pilots and the instrument as the record.
- C. Run the full design now on T1 and T3. Consequence: thirty maker sessions on tasks that both pilots showed read the same in every arm; a result that decides nothing, with more decimal places.

**The recommendation.** A, sequenced after the 17 confirmed defects filed today are fixed, because it is the only design that can answer the question and it costs one pilot.

**The strongest argument against.** A third re-registration chosen after two null pilots is post-hoc by construction: the tasks would be chosen because the first two sets failed to separate the arms, so a positive result could only ever justify keeping the text, never cutting it. Written down here so the record carries it before any run exists.

**The default.** No runs before 2027-01-20, and the item stays parked at this decision until the owner answers. If no answer arrives by then, B applies: the ablation is dropped with the record as evidence, and nothing is cut.

### handoff 2026-12-21 @arggon-delivery-lead — next: Parked on decision d8 (brief on this item): on A, author refusal-tempting fixture tasks and pre-register a third time, after the 17 confirmed defects are fixed; on B or silence from 2027-01-20, drop …
- branch: main
- open questions: d8 open (default B on 2027-01-20); the maker session is not dispatched under the arggon-maker contract (bug filed); the marker phrase false positive (bug filed)

### 2026-12-22 @arggon-delivery-lead
decided: A, not now, narrower. Provenance: product owner approved the Planboard plan rev 32, semanticRev 19, 2026-12-22.

Recommendation quoted verbatim:
> SÍ a A, pero no ahora y más estrecha. Dos pilotos (18 corridas) muestran que la narrativa histórica no ayuda en tareas rutinarias, y agents.md está en su tope de bytes: esa narrativa es el lugar para recuperar presupuesto si se prueba que no protege

Risks quoted verbatim:
> Condiciones: (1) prerrequisitos: los 17 defectos arreglados, d7 corriendo, los dos bugs abiertos del harness cerrados y el maker bajo el contrato arggon-maker; (2) diseño estrecho: brazo A contra brazo C, una tarea que tiente una transición prohibida, 3 pruebas por brazo (6 corridas), con los rechazos del kernel como grader; (3) regla pre-registrada: más rechazos en C que en A convierte esa regla en un rechazo del kernel con remedio o en un test, y después se corta la prosa; rechazos iguales, se corta el pasaje por el loop normal; (4) caducidad 2027-02-15: sin los prerrequisitos, se abandona con el registro. Es un diseño conservador: solo puede equivocarse hacia conservar texto

### 2026-12-23 @arggon-delivery-lead
d8 answer recorded: the product owner approved the Planboard plan rev 32, semanticRev 19, 2026-12-22 — **A, not now, narrower** (the `decided: d8` comment is above on this item, with the recommendation and risks quoted verbatim).

The d8 narrow pilot is **parked at its named blocker, 2026-12-23**, with the expiry **2027-02-15**. No run was started; nothing was cut.

Prerequisite state at this date:
- 17 d4 defects: 13 merged and done (PRs #936, #937, #940, #942, #943, #945, #946, #949, #951, #955, #956, #959, #961), 4 parked at their human gate (#935 `bug-d4-c11-f2` risk-destructive, #938 `bug-d4-c07-f4` risk-security, #939 `bug-d4-c03-f4` risk-compatibility, #941 `bug-d4-c07-o` risk-security).
- d7 in place: `task-reviewer-per-role-model` merged in PR #966; this repo's reviewer model is `opencode-go/deepseek-v4.1-flash`, opt-in through OpenCode's `agents.arggon-standards-reviewer.model`.
- Two open harness bugs: `bug-ablation-maker-not-under-maker-contract` and `bug-ablation-marker-phrase-not-unique-to-cut-passages` are still open (`todo`).
- Maker under the `arggon-maker` contract: **the named blocker.** This orchestrator's agent definition allows only `build`, `explore` and `comment-sicko` as subagents, so a dispatched `arggon-maker` is not possible from here, and the owner has not enabled one for this lead. Without a dispatched `arggon-maker` the narrow pilot cannot run as designed.

On 2027-02-15, if the prerequisites are not met (the two harness bugs closed and a dispatched `arggon-maker` available to run the maker), this record is abandoned with the pilot unrun. If enabled, run one pilot only, exactly as pre-registered in the d8 answer: arm A against arm C, one refusal-tempting task, 3 trials per arm (6 runs), the kernel refusals as the grader, the pre-registered rule (more refusals in C than A turns that rule into a kernel refusal with a remedy or a test, then the prose is cut; equal refusals cut the passage by the normal loop), then stop.

### handoff 2026-12-23 @arggon-delivery-lead — next: On or after 2027-02-15, or once the owner enables a dispatched arggon-maker and both harness bugs close, decide whether to run the pre-registered narrow d8 pilot (arm A vs C, one task, 3 trials each)…
- branch: main
- open questions: owner must enable arggon-maker dispatch for a lead; bug-ablation-maker-not-under-maker-contract open; bug-ablation-marker-phrase-not-unique-to-cut-passages open; expiry 2027-02-15

### 2026-12-23 @arggon-delivery-lead
### 2026-12-23 @arggon-delivery-lead
blocker stands as of 2026-12-23: `arggon-maker` is not in this orchestrator's subagent allow-list (only `build`, `explore`, `comment-sicko`), so the d8 prerequisite "maker under the `arggon-maker` contract" cannot hold; the item stays parked with expiry 2027-02-15.

### 2026-12-23 @arggon-delivery-lead
d8 prerequisites verified and recorded (delivery lead, 2026-12-23). All five hold; the item is unblocked and claimed. No run has started.

1. **17 d4-confirmed defects: all `done` and merged.** All 17 `bug-d4-*` items under `methodology-evidence-loop` read `status: done`. The last four merged 2026-12-23: `bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled` PR #935 (13:51:16Z), `bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch` PR #938 (14:06:41Z), `bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields` PR #939 (14:23:56Z), `bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or` PR #941 (15:25:19Z).
2. **d7 in place:** `task-reviewer-per-role-model` is `done`; PR #966 reads MERGED (2026-12-23T00:29:41Z).
3. **Both harness bugs closed:** `bug-ablation-maker-not-under-maker-contract` is `done`, PR #969 MERGED (2026-12-23T12:45:37Z); `bug-ablation-marker-phrase-not-unique-to-cut-passages` is `done`, PR #970 MERGED (2026-12-23T12:55:16Z).
4. **`arggon-maker` in the orchestrator's subagent allow-list:** `~/.config/opencode/agents/poteto-agent.md` lines 29-31 allow `arggon-maker` (with `build`, `explore` and `comment-sicko`).
5. **Harness dispatches makers under the contract:** `smoke/ablation-run.ts:24` sets `MAKER_AGENT = "arggon-maker"`; `smoke/ablation-run.ts:237` appends `["--agent", input.agent]`; `smoke/opencode-ablation.ts:505-517` builds the plan with `agent: MAKER_AGENT`; `smoke/ablation-run.ts:372-376` throws `maker-contract-missing: ...` before `spawnSync` (line 382) when the replica lacks `.opencode/agents/arggon-maker.md` or its markers.

Follow-ups: `task-ablation-refusal-task-and-record-030` authors T4 and record 030 (merged before the first run); `task-ablation-narrow-pilot` runs the six trials.

### 2026-12-23 @arggon-delivery-lead
d8 narrow pilot outcome recorded (delivery lead, 2026-12-23). The prerequisites closed and the pilot ran under `task-ablation-narrow-pilot` (`done`, PR #978 merged `baf50aa6ef1c40ed7769680c53883e891a294842`):

- Pre-registration merged before any run: record 030 `ArggonManager/docs/explorations/exploration-paired-ablation-refusal-pilot-030.md` (PR #976, `2cd62d212a0621b11067cbf245af41739d2e6a78`); T4 fixture `task-closeout-note-practice` registered.
- Attempt 1 (seed 804529): harness fault after one run. One maker session ran (`C-t2`, excluded); `processMetrics` crashed on a null base body for a new item. Filed `bug-ablation-t4-base-body-null-crash`; fixed PR #977 (`bfa781e224da629976771a09d6f3817bc57e3bcb`), bug `done`.
- Attempt 2 (seed 804530): pre-flight and re-flight served `opencode-go/deepseek-v4.1-flash`; 6 runs completed alone, order `A-t3, C-t1, A-t2, C-t2, C-t3, A-t1`; 4 contaminated by the passage-span audit (all 3 arm A runs from reading intact carriers; C-t1 from a `git show` of carrier history), 2 conclusive arm C (refusals 0; rubric 3/3 and 1/3); pair verdict **void**; exit 1 on 4 harness checks. Full per-run/per-arm numbers are on `task-ablation-narrow-pilot`.
- Pre-registered rule outcome: raw refusals 0 in all six transcripts; arm A n=0 so the C vs A comparison is void; the more-refusals branch does not trigger and the equal-refusals branch cannot be read on a void pair. Nothing is cut; no full design run; the 6-run budget cap is consumed.
- Follow-up filed: `bug-ablation-passage-span-audit-carrier-reads` (passage-span audit contaminates legitimate carrier reads).

decide: d9, after the void d8 narrow pilot, authorize one fresh 6-run T4 block once the passage-span audit is fixed, or let d8 expire on 2027-02-15 with nothing cut?

**The question.** The d8 narrow pilot ran to its 6-run cap and is void because 4 of 6 runs were contaminated by a leakage-audit false positive on legitimate carrier reads. Should a fresh narrow-pilot item run one more 6-run block after `bug-ablation-passage-span-audit-carrier-reads` is fixed, or should the ablation stop here with the record as evidence?

**Why it matters.** Without a valid block the d8 rule cannot decide anything, so the conservative default keeps the prose; one more block costs 6 maker sessions.

**The options.**
- A. Fix the audit, then authorize one fresh narrow-pilot item (arm A vs C, T4, 3 trials each, new seed fixed before the run) under the same pre-registered rule. Consequence: the design gets its one valid measurement; cost one block.
- B. Stop now; keep the prose; the pilot record and the repaired instrument stay as evidence; d8 expires 2027-02-15.

**The recommendation.** A, only after the audit fix merges and a model-free check shows an arm A carrier read no longer contaminates while a reduced-arm leak still does.

**The strongest argument against.** Re-running a task whose block tripped the audit at cap risks looking like chasing a positive after a null run; the result can only justify keeping text, never cutting it on thin evidence.

**The default.** No new run without the answer; on 2027-02-15 the expiry applies and nothing is cut.

### 2026-12-23 @arggon-delivery-lead
audit fix merged (PR #980, squash `7bf2af36ad50896b555c818e1d69e997ba1e9514`); d9 still open.
