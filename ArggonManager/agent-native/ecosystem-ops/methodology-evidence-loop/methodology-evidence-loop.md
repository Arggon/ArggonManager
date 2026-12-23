---
type: story
status: todo
id: methodology-evidence-loop
title: "Methodology evidence loop: make the loop measurable, then prune only what a measurement shows dead"
parent: ecosystem-ops
labels: [methodology, evidence-loop]
created: "2026-12-20"
updated: "2026-12-20"
---
## Context

The methodology loop has run long enough to measure itself, and three readings say its evidence loop is open. All numbers below were measured read-only on 2026-12-20.

Review record. 231 verdicts on 192 items: 191 approve, 40 request-changes. 160 items passed first time, 29 took changes at least once, 8 took two rounds or more. One `reviewed:` binding line exists on a feature that shipped days earlier (PR #880).

Friction channel (ADR 0024). The compliance spike of 2026-10-15/16 (`task-spike-friction-trigger-compliance`) returned NULL across 27 checkouts and 16 repos: no adopter-attributable record and no adopter repo carrying the trigger. Its handoff asked for a re-measurement after 14 days. 65 days later no friction log exists under the current user.

Model-driven smoke. `npm run smoke:opencode` recorded 47 failures on a clean `main` on 2026-10-03. The five acceptance boxes of `task-file-smoke-opencode-red-on-main` are still unticked.

This story runs the approved plan in three stage-gated waves. Wave 1 makes the evidence loop measurable: a smoke baseline a later run can diff against, a wave probe independent of the reviewer model, a goal contract the dispatched maker can read, a second friction-trigger compliance sweep, kernel refusals that name their remedy, and a rerunnable loop-health report. Wave 2 adds the maker self-verification contract with a pre-registered keep, extend or revert rule. Wave 3 prunes agent-directed text only where a paired measurement shows it dead. A wave starts only on the product-owner go-ahead at its gate. Product-owner decisions travel as `decide:` briefs and are never answered inside this story.

Out of scope, filed as follow-up items when the work reveals them: a friction producer or trigger removal (decision d1), a write permission for the verifier (decision d2), comment-record compaction, dependency upgrades, CI permission changes and releases.

## Acceptance

- [ ] Wave 1 items s1 to s6 are `done` after their PR merges, or stopped with a named blocker on the item and a `decide:` brief where a product-owner decision is needed
- [ ] Wave 2 (the maker self-verification contract) merges only after the Gate A go-ahead, with the pre-registered d3 rule and its baseline numbers recorded on this story before it merges
- [ ] Wave 3 items are `done` after merge or recorded as not run with evidence, and only after the Gate B go-ahead
- [ ] No human-only power was used and `arggon validate` is green on `main` at every gate

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Wave 1 sub-wave 1a running: makers on s3 s5 s6 and a read-only sweep on s4 in claimed worktrees; then review, verify, merge, flip done, then s1 and s2 exclusive, core journey, Gate A report
- branch: main
- open questions: s1 smoke may stay red after 3 runs; s3 re-triage to risk-security if the code shows a trust boundary; s4 verdict may force a d1 brief

### 2026-12-20 @arggon-delivery-lead
Pre-registered d3 rule, recorded before Wave 2 starts. Baseline numbers are confirmed against `task-loop-health-report` at Gate A; this rule is not edited afterwards.

Cohort: the first 30 items whose earliest verdict is dated after `s7` (the maker self-verification contract) merges. Measured with `npm run loop:report -- --since <s7 merge date>`, which must count per-item sequences, first-pass results and rounds over each item's complete history.

- 2 or fewer first-pass request-changes (baseline 15.1 percent) and 1 or fewer item with two or more request-changes rounds (baseline 4.2 percent): keep the contract.
- 3 or 4 first-pass request-changes: extend to 60 items; keep if 6 or fewer of 60, revert if 10 or more of 60. 7 to 9 of 60 is the band the order leaves open: there the lead writes a `decide:` brief for d3 with the measured numbers instead of choosing.
- 5 or more first-pass request-changes of 30, or 3 or more multi-round items: write the `decide:` brief for d3 recommending revert.

30 items is a tripwire, not proof.

### 2026-12-20 @arggon-delivery-lead
Wave 1, sub-wave 1a status, 2026-12-20.
- `s3` PR #889, `s5` PR #890, `s6` PR #888: each carries a `verdict: request-changes` bound to its head on its item. Fix rounds pending.
- `s4`: sweep record, verdict and the `decide:` brief for d1 are on the item. It closes once its claim reaches `main`.
- Follow-ups filed under this story: `bug-friction-test-writes-real-friction-log`, `bug-doctor-missing-docs-unnamed`, `bug-ci-seam-drift-gate-red-on-main`, `task-refusal-remedy-sweep-ui-mirrors`.
- Priority recommendations (the lead does not set priority): p1 `bug-ci-seam-drift-gate-red-on-main`, a CI check is red on every pull request; p1 the Wave 1 leaves, because Gate B depends on them; p2 `bug-friction-test-writes-real-friction-log`, every test run writes fake records into the real log; p2 `bug-doctor-missing-docs-unnamed`; p3 `task-refusal-remedy-sweep-ui-mirrors`.
- Two numbers that disagree with the 2026-12-20 brief, both explained: `reviewed:` bindings on real items are 0 (the brief's 1 is the documentation example at `ArggonManager/docs/engineering.md:189`); handoffs are 387 through the kernel's comment heading (the brief's 389 came from a looser pattern).
- The friction log under the current user now exists with 6 records because this wave's test runs wrote them (TEST_NOT_HERMETIC). It did not exist when the brief was measured.

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: 1a fix rounds for s3 s5 s6 against their request-changes verdicts; close s4 (tick on branch, PR, merge, auto-done); then s1 and s2 exclusive; core journey; Gate A report
- branch: main
- open questions: is npm test green on main when run alone here (4 tui pty failures reported); opencode-go worker quota exhausted, workers now inherit or use the free flash tier

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: merge 1a: refresh each PR with update-branch while BEHIND (strict cli check), squash auto-merge, verify MERGED, let auto-done flip, then tick any item the bot skipped; then claim s1, run alone, then …
- branch: main
- open questions: opencode-go weekly quota exhausted; both smoke harnesses pin opencode-go/deepseek-v4.1-flash, so s1 needs OPENCODE_SMOKE_MODEL=opencode/deepseek-v4.1-flash-free and the baseline must record the model

### 2026-12-20 @arggon-delivery-lead
Wave 1, sub-wave 1a closed, 2026-12-20.
- `s3` PR #889 merged `6e644bddc`, bot flip #894. `s4` PR #891 merged `c00bd4669`, bot flip #892. `s5` PR #890 merged `b406fe28f`, bot flip #893. `s6` PR #888 merged `dd7472576`, flipped by the lead in `19490ed73` because the rewritten PR body had lost the item id and auto-done had nothing to match (`bug-auto-done-misses-pr-without-item-id`).
- `arggon validate` green on `main` at every commit; `main` in sync with origin.
- Merging under the strict `cli` check took two server-side refreshes per PR, because the bot's flip lands between them: about 17 minutes per PR.
- `tasks-validate` has been green since the pin bump in #889; `bug-ci-seam-drift-gate-red-on-main` was cancelled as fixed before it was claimed, with the cause on the item.
- Follow-ups filed under this story so far (8): `bug-friction-test-writes-real-friction-log`, `bug-doctor-missing-docs-unnamed`, `bug-ci-seam-drift-gate-red-on-main` (cancelled), `task-refusal-remedy-sweep-ui-mirrors`, `bug-tui-pty-tests-environment-dependent`, `bug-merge-recovery-doc-prescribes-merge-commit`, `bug-cancel-commit-message-says-done`, `bug-auto-done-misses-pr-without-item-id`.
- Sub-wave 1b: `s1` claimed from `dd7472576` and running alone now; `s2` follows it.

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: s1 running alone (baseline, at most 3 runs, model override); review, merge, flip; then claim s2 and run it alone; core journey on merged main; Gate A report
- branch: main
- open questions: pinned smoke model quota exhausted, run uses OPENCODE_SMOKE_MODEL override and the baseline records the model; 8 follow-ups filed

### 2026-12-20 @arggon-delivery-lead
Wave 1 closed, 2026-12-20. `s1` to `s6` are merged and read `done` on `main` at `1afb09445`.
- `s1` PR #895 merged `bb59e4c3e`, bot flip #897. `s2` PR #896 merged `4ef31c785`, bot flip #898. Sub-wave 1a closed earlier in this record.
- `s2`'s merge needed one local conflict resolution in its item file (`850fa5da6`): the lead's restore of a quoted acceptance copy on the branch and the lead's verdict comment on `main` touched adjacent lines. Resolved as `main`'s content plus the claim frontmatter and the five live ticks; the comment record stayed byte-identical to `main`.
- `arggon validate` is green on `main` at every commit.
- The Gate A core-journey run on a clean clone at `1afb09445` is in progress; its result goes into the Gate A report.

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Gate A reached: report to the product manager and wait; Stage 2 (s7, maker self-verification contract) starts only on the go-ahead; confirm the d3 rule's numbers against loop:report first
- branch: main
- open questions: d1 brief open on task-friction-trigger-compliance-resweep, hold default 2027-01-03; pinned smoke models out of weekly quota, free tier walls intermittently; 8 follow-ups open under this story

### 2026-12-20 @arggon-delivery-lead
Gate A core-journey run, on a clean clone of `main` at `1afb09445`, 2026-12-20. Run by a read-only verifier; this is the lead's record of its decisive lines.
- Gates in the clone: `npm run build`, `npm run lint`, `npm run check:plugin`, `npm run context:report -- --strict`, `arggon validate` exit 0; `npm test` exit 1 with exactly the 4 known local `cli/src/tui.test.ts` failures, 3837 passed. The clone was clean before and after.
- (a) `npm run loop:report --json` exit 0: verdicts 238 (approve 196, request-changes 42); cohort 194; first pass approve 163 and request-changes 31; 9 items with two or more request-changes rounds, maximum 4; 9 `reviewed:` bindings; sequences A 151, AA 11, RA 13, R 8, RR 5, RRA 2, AAA 1, RAA 1, RRAA 1, RRRRA 1; handoffs 391; open leaves 58, 1 with a priority; largest item `task-zcode-goal-mode` 134,081 bytes. Recent window: 129 verdicts, `expected:` 15, `observed:` 11, `exit:` 4. Seventeen of nineteen predicted values are exact. The two evidence-token counts are 2 above the prediction because the metric counts verdicts whose prose merely mentions the token (`task-loop-report-token-match-line-anchored`).
- (b) `update task-probe-remedy --status done`, exit 1, `UPDATE_FAILED`: `cannot transition status todo -> done: claim the item first (arggon start task-probe-remedy), then flip after merge — allowed from todo: in_progress, cancelled`. The assignee refusal also verbatim.
- (c) With no identity reachable (`gh` off the path, `GITHUB_USER` and `GITHUB_ACTOR` unset, empty `HOME`), `goal task-probe-goal` from the recorded worktree exits 0 with `identity` `arggon-delivery-lead` and renders `Claim holder: arggon-delivery-lead — the goal is only valid while that identity still holds the claim.` A non-owner `update --assignee intruder` still exits 1 with the claim conflict.
- (d) `npm run smoke:opencode` alone, model `opencode/deepseek-v4.1-flash-free` (the baseline's own model, so no mismatch line). Run 1: exit 1, `smoke:opencode FAILED vs baseline — 28 new, 0 standing baseline, 0 fixed since baseline (27 scenarios)`. Run 2 on the same commit: exit 1, 45 new, 26 names in common with run 1.
- Cause of (d), measured in every failed fixture: the provider's 429 `FreeLimitGoActiveError`, "Free usage limit reached. This workspace has OpenCode Go: switch to an OpenCode Go model", first at 23:47:42Z, about three minutes into the model sessions; `retryAfterMs` between 3.6 and 4.5 million. 15 checks died before any model output and 13 after real output; zero for other reasons. Zero product code differs between the commit `s1` measured (`f11ce03e4`) and `1afb09445`: `cli/src`, `lib/src`, `opencode/plugins` and `package.json` are identical, and the main smoke imports neither the wave harness nor the test files. Verdict: provider limit, not a regression. The baseline path itself behaved as designed and separated new breakage from the standing set. The main smoke lacks the quota detection the wave harness now has (`task-opencode-smoke-quota-wall-inconclusive`).
- Not done on purpose: `arggon cleanup --prune`. It is all-or-nothing and would remove twelve worktrees, six of them other sessions'. The six of this wave stay until a per-item prune exists (`task-cleanup-prune-single-item`) or the product owner runs the prune.
- Follow-ups filed under this story, eleven: `bug-friction-test-writes-real-friction-log`, `bug-doctor-missing-docs-unnamed`, `bug-ci-seam-drift-gate-red-on-main` (cancelled as fixed before claim), `task-refusal-remedy-sweep-ui-mirrors`, `bug-tui-pty-tests-environment-dependent`, `bug-merge-recovery-doc-prescribes-merge-commit`, `bug-cancel-commit-message-says-done`, `bug-auto-done-misses-pr-without-item-id`, `task-loop-report-token-match-line-anchored`, `task-opencode-smoke-quota-wall-inconclusive`, `task-cleanup-prune-single-item`.

### handoff 2026-12-20 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Gate A reached and reported; wait for the product manager's go-ahead; on go-ahead create task-maker-self-verification-contract under this story (Behavioral, ADR 0016), confirm the d3 numbers with npm…
- branch: main
- open questions: d1 brief open (hold default 2027-01-03); no model on this account carries a full smoke run today (pinned default out of weekly quota, free tier walls); 10 follow-ups open; cleanup --prune is all-or-n…

### 2026-12-21 @arggon-delivery-lead
Re-registration of the d3 rule, on the product manager's Gate A decision of 2026-12-20. It supersedes the rule registered earlier on this story; that one stays above as history. Registered before any `s7` data exists.

Why re-register. The earlier rule quoted the all-time first-pass request-changes rate (15.1 percent). The baseline that matters is the window since the reviewer and verifier split of 2026-10-10: 8 of 102 first-pass request-changes (7.8 percent) and 1 of 102 with two or more rounds (1.0 percent), measured with `npm run loop:report -- --since 2026-10-10`. An all-time baseline would bias the rule toward keep.

Final rule. Window: the first 30 items whose first verdict is dated after `s7` (`task-maker-self-verification-contract`) merges. Measured with `npm run loop:report -- --since <s7 merge date>`.
- keep: first-pass request-changes at most 2 of 30 and multi-round items at most 1 of 30.
- extend to 60 items: first-pass request-changes 3 or 4 of 30; then keep if at most 5 of 60 and at most 2 of 60 multi-round, otherwise write the d3 brief.
- write the d3 brief recommending revert: first-pass request-changes 5 or more of 30, or multi-round 2 or more of 30.

This is a regression tripwire, not proof. An improvement may be claimed only when the 95 percent Wilson interval of the window rate lies below 7.8 percent, and the interval is reported with n; never the bare rate.

### 2026-12-21 @arggon-delivery-lead
Pre-flight, 2026-12-21 00:10 UTC, main smoke in a clean clone, in the order the product manager set.
- Pinned default `opencode-go/deepseek-v4.1-flash`: exit 1 at setup, `could not seed the hermetic HOME: the host has no credential for opencode-go`. A credential-seeding failure, not a quota wall.
- `opencode-go/beam-contributor`: exit 1, the same line.
- Free tier `opencode/deepseek-v4.1-flash-free`: served. It passed 34 checks with no failure and then 59 more in a second attempt before the lead stopped both. Both attempts ran the full suite by mistake: the worker passed a partial-run selector as a flag the harness does not know, and the harness ignored it. That is the lead's brief and the lead's stop, recorded as such.
- No refill date or duration was stated by the provider in any of these logs. The only wall text ever measured is the 429 `FreeLimitGoActiveError` of the Gate A runs at 23:47 UTC, with `retryAfterMs` between 3.6 and 4.5 million (about 60 to 75 minutes).
- Standing rule until further notice: the free tier is the only model that has carried model-driven work today; it is used for one run at a time, alone, and a run that meets the wall is recorded inconclusive.

### handoff 2026-12-21 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Gate B stop reached once the evals paired round of task-evals-without-skill-arm reports: write the Gate B report. Open decisions d1, d2, d4, d5; s7 parked on d5; s9 and s10 prepared, not run
- branch: main
- open questions: d5 (maker contract restatement, hold 2027-01-17); d4 (second-family review, hold 2027-01-17); d2 (evidence flow, option 1 by default 2027-01-17); d1 (friction producer, hold 2027-01-03); provider wal…

### 2026-12-21 @arggon-delivery-lead
Stage 2 and the file-disjoint part of Stage 3, closed at the Gate B stop, 2026-12-21. `main` at `9a593886f`; `arggon validate` green at every commit.
- Wave 1 closures: five impact-class confirmations on the items; the d3 rule re-registered with a dated note (window baseline 7.8 percent and 1.0 percent since the reviewer and verifier split; final thresholds; Wilson interval before any improvement is claimed); the d2 brief on `task-loop-health-report`.
- `s8` `task-carrier-lint-no-volatile-facts`: PR #902 merged `a178582da`, bot flip #904. The carrier lint is on `main` with a 33-entry allowlist that cites filed items; seven new items track the untracked findings. It passed on real past drift at three commits.
- `s9` `task-paired-ablation-agent-directed-text`: PR #899 merged `9a22b5d76`, bot flip #903. Exploration record 028 pre-registers the design and the pruning rule; its run status says not run. The harness owes a spec and a plan before any code.
- `s11` `task-evals-without-skill-arm`: PR #900 merged `3b1183c43`, bot flip #905. The paired round ran on the pinned default, six conclusive sessions: with skill 57 of 57, without skill 57 of 57, difference +0 percentage points. The follow-up `task-skill-evals-no-lift-shrink-or-sharpen` is filed; `SKILL.md` is untouched.
- `s10` `task-multi-model-review-spike`: prepared and parked on decision d4 (availability measured, 18-item diff set, protocol, brief). Its claim is released; the item is `todo` with the record and a handoff.
- `s7` `task-maker-self-verification-contract`: PR #901 is open at `f12f51c7e`, approved as a build, and parked on decision d5. Four live runs, 3 models, 8 dispatched sessions: the self-verification report grammar is followed by the pinned default once the wording defines it; the first-action restatement was posted in 1 of 8 sessions. Row 8, the merge blocker, is unticked. Its worktree and claim are kept for the decision.
- Pre-flight (2026-12-21 00:10 UTC): the pinned default and `opencode-go/beam-contributor` fail at setup in the main smoke's hermetic home (no `opencode-go` credential to seed); the free tier is served and walls under sustained use. Outside the hermetic smoke, on the non-hermetic harnesses, the pinned default served four maker-contract runs and one full eval round today.
- Open decisions for the product owner: d1 (friction producer, hold 2027-01-03), d2 (evidence flow, option 1 by default 2027-01-17), d4 (second-family review, hold 2027-01-17), d5 (maker restatement, hold 2027-01-17).
- Follow-ups filed under this story since Gate A: seven `task-*-restates-*` items for the allowlist, `task-skill-evals-no-lift-shrink-or-sharpen`. Twenty-one leaves are open under the story.
- Not done: `arggon cleanup --prune` (all-or-nothing); the six Wave 1 worktrees and those of `s8`, `s9`, `s10` and `s11` were released per item; three worktrees of other sessions were not touched.

### handoff 2026-12-21 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Gate B reached and reported; wait for the product manager. On each decided: comment: d5 applies A, B or C on PR #901; d4 runs the 18-review protocol; d2 starts option 1; d1 decides the friction produ…
- branch: main
- open questions: d1 d2 d4 d5 open with hold defaults; s7 parked (restatement compliance 1 of 8 sessions); s9 and s10 prepared, not run; eval round P1 shows zero skill lift

### 2026-12-21 @arggon-delivery-lead
Correction to the close-out note above, written minutes later: the story has 20 open leaves, not 21 (6 done, 1 cancelled, 20 todo). Of the 20, `task-maker-self-verification-contract` is parked with its open PR #901 on decision d5, and `task-multi-model-review-spike` is parked on decision d4 with its claim released.

### handoff 2026-12-21 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Gate B reached and reported; wait for the product manager. On each decided: comment: d5 applies A, B or C on PR #901 (branch feat/task-maker-self-verification-contract, worktree kept); d4 runs the 18…
- branch: main
- open questions: d1 hold 2027-01-03; d2 option 1 by default 2027-01-17; d4 hold 2027-01-17; d5 hold 2027-01-17; s7 parked, restatement compliance 1 of 8 sessions; s9 and s10 prepared, not run; eval round P1 shows zer…

### 2026-12-21 @arggon-delivery-lead
d3 window start. `task-maker-self-verification-contract` merged in PR #901, squash `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`, merged 2026-12-21T03:21:06Z. The window is the first 30 items whose first verdict is dated after that merge, or 2027-02-15, whichever comes first, measured with `npm run loop:report -- --since 2026-12-21`. The rule is the one re-registered above on 2026-12-21; the date condition is new, from the product manager's order at Gate B. The evaluation item is `task-evaluate-maker-contract-d3-rule`; the evaluation itself is not started.

Follow-ups filed since Gate B, all under this story: `task-maker-restatement-first-action` (decision d5, default drop, 2027-01-17); `task-paired-ablation-agent-directed-harness` (the s9 harness, claimed); `task-evaluate-maker-contract-d3-rule` (this window); `bug-hermetic-seeding-wrong-integration-id` (the cause of the recorded 00:10 UTC pre-flight failure). The verdict on `task-maker-self-verification-contract` records two live runs on the split build: on the pinned default the report was posted in 3 of 4 dispatched sessions, the one miss before the trigger sentence was corrected.

Open leaves under this story with this comment: 23, counted as the items with status `todo` or `in_progress` under `methodology-evidence-loop` by `npm run arggon -- list --parent methodology-evidence-loop --json`. `task-maker-self-verification-contract` is not counted: auto-done flipped it to done in `746c4d711`.

### 2026-12-21 @arggon-delivery-lead
Close-out of the order given at Gate B. `task-maker-self-verification-contract` merged in PR #901 and is done; the first-action restatement moved to `task-maker-restatement-first-action` with decision d5. The paired-ablation harness of `task-paired-ablation-agent-directed-harness` merged in PR #907 and is done. Its pilot ran nine runs and is recorded on `task-paired-ablation-agent-directed-text` as inconclusive by instrument defect, with four harness bugs and a rerun item filed; decision d6 on the task set and metrics is open there. Nothing in this story is cut. Follow-ups filed in this order: `task-maker-restatement-first-action`, `task-paired-ablation-agent-directed-harness`, `task-evaluate-maker-contract-d3-rule`, `bug-hermetic-seeding-wrong-integration-id`, `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`, `task-paired-ablation-agent-directed-pilot-rerun`. Open leaves under this story with this comment: 27, counted as the items with status `todo` or `in_progress` by `npm run arggon -- list --parent methodology-evidence-loop --json`.

### 2026-12-21 @arggon-delivery-lead
Stage 4 close-out (delivery lead, 2026-12-21): the five decisions of the day recorded and carried to their ends. Final counts under this story and beside it.
- Decisions recorded: d1, d2, d4 (twice: the model changed), d5, d6 as `decided:` comments; d7 and d8 written as briefs and open.
- Items done this stage: `task-loop-report-token-match-line-anchored`, `bug-loop-report-verdict-block-ends-at-evidence-heading`, `task-verdict-carries-verifier-evidence` (section 1, three PRs); `bug-friction-test-writes-real-friction-log`, `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`, `bug-ablation-replica-leaks-experiment-to-maker`, `task-ablation-harness-process-metrics`, `task-d6-grader3-probe-re-run-kept-tips`, `task-multi-model-review-spike`, `task-d4-second-adjudication-and-producer-reverification`.
- Parked at the owner: `task-friction-machine-producer` (PR #918 approved by the lead, T1 human gate: an `accept:` comment and an authenticated review); `task-ablation-re-registration` (`blocked` on decision d8; no full runs authorized; nothing cut).
- Filed and open: `task-evaluate-d2-evidence-adoption` (due after 30 verdicts or 2027-02-15); `bug-ablation-marker-phrase-not-unique-to-cut-passages`; `bug-ablation-maker-not-under-maker-contract`; the 56 d4 follow-ups (17 bugs, 39 tasks), each confirmed twice for the 17 defects.
- Cancelled: `task-maker-restatement-first-action` (decision d5), `task-paired-ablation-agent-directed-pilot-rerun` (superseded).
- Pull requests merged this stage: #908, #909, #910, #911, #912, #913, #914, #919, #921, #922, #924, #925, #926, #927, #930, #931, #933; #918 open at its gate.
- Two lessons this stage encodes in the record: workers run on their agent definition's model (24 child sessions ran otherwise before the correction), and a maker's self-report of a green check is not evidence until the command is run again (two false green reports, both caught by CI).

### handoff 2026-12-23 @arggon-delivery-lead — next: Review the four parked T1/T2 PRs (#935, #938, #939, #941) at their human gates and keep PR #918 parked; start the d3 window only under a lead allowed to dispatch arggon-maker; track the d7 adoption m…
- branch: main
- open questions: T1/T2 human gates #935 #938 #939 #941 and PR #918; d3 window cannot open without argoned-maker dispatch; d8 pilot parked until 2027-02-15; bug-eval-harness-quotareason-misreads-tool-errors-as-quota-w…
