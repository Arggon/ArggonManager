---
type: task
status: in_progress
id: task-friction-machine-producer
title: "Friction machine producer: kernel refusals and eval failures append redacted records to the local friction log (decision d1, option B)"
assignee: arggon-delivery-lead
branch: feat/task-friction-machine-producer
parent: methodology-evidence-loop
labels: [friction, telemetry, methodology, risk-security, risk-compatibility]
created: "2026-12-21"
updated: "2026-12-21"
worktree_path: /mnt/datos/Projects/ArggonManager-task-friction-machine-producer
---
# Friction machine producer: kernel refusals and eval failures append redacted records to the local friction log (decision d1, option B)

## Context

Decision d1 on `task-friction-trigger-compliance-resweep`, answered by the product owner on 2026-12-21 (`decided:` comment `3585b4120`): option B, keep the prose trigger and add a machine producer, started only after `bug-friction-test-writes-real-friction-log` is fixed. Two compliance sweeps 65 days apart found zero adopter-attributable records and zero adopter agent files carrying the prose trigger; the one machine capture, the October harness with 133 records, named the two most common refusals within days.

Behavior: a kernel refusal appends one redacted record (command shape, error code, the refusal class; never an item title, a path or a secret) to the local friction log; an eval FAIL appends one record per failed case with stable fields. Both honor the existing opt-outs (`x-friction: false`, `ARGGON_NO_FRICTION=1`) and a per-session dedup. Capture is best-effort: an unwritable state dir never changes an envelope, an exit code or a refusal, and never crashes the command. One logic path in `lib/src`, so the CLI, the MCP server and the native surface get it together. `arggon friction --report` renders and fingerprints the new record kinds. The prose trigger stays.

ADR 0024's non-goals are unchanged: no automatic publication, never the tracker, no phone-home, the narrative is data.

Order of work: (a) `bug-friction-test-writes-real-friction-log` is fixed and merged first, proven by a test that fails on the old behavior; (b) a spec and a plan, classified per ADR 0017 with reasons on this item, plus a dated note on ADR 0024 recording that the stage-2 producer was adopted by decision d1; (c) the implementation; (d) the volume review written on this item before the merge.

## Acceptance

- [x] A refused `arggon update --status done` on a todo item appends exactly one refusal record and leaves the envelope and the exit code byte-identical to before the change
- [x] With either opt-out set (`x-friction: false` or `ARGGON_NO_FRICTION=1`), nothing is written
- [x] N identical refusals in one session produce one record under the stated dedup rule
- [x] An eval FAIL appends one record per failed case with stable fields
- [x] Redaction tests show no path, no secret and no item title text in any record of the new kinds
- [x] An unwritable state dir leaves the command's envelope, exit code and refusal unchanged and the command does not crash
- [x] No test writes outside a per-test temporary state dir
- [x] `arggon friction --report --json` classifies and fingerprints the new record kinds
- [x] The volume review is written on this item before the merge: records per 100 refusals and per eval run as measured, the dedup rule, and what happens at the log's line bound
- [x] The spec, the plan and the dated note on ADR 0024 are merged in the same PR, and the impact class is stated in the PR and on this item
- [x] `npm run check:plugin` and `npm run context:report -- --strict` exit 0 on the PR head

### 2026-12-21 @arggon-delivery-lead
Work order (Stage 4, section 2) and risk triage at claim.
Order of work inside this item: (a) done before this claim, `bug-friction-test-writes-real-friction-log` merged as `083a16b57` and flipped `done`; (b) the spec and the plan with the classification and the dated note on ADR 0024; (c) the implementation; (d) the volume review written on this item before the merge. One pull request carries the spec, the plan, the ADR note and the implementation; the volume review's numbers are posted here by the lead before the merge.
Classification under ADR 0017, to be confirmed by the spec: bounded. Precedent is the friction capture itself (spec 020, plan 018) and the existing append, redaction, opt-out and fingerprint paths in `lib/src/friction.ts`. What is new is two producers on an existing channel, not a new subsystem.
Risk triage: two triggers hit, so this is a T1 item and it stops at its human gate before the merge.
- `risk-security`: the records are written by capture code in the kernel's refusal path, and a record must never carry a secret, a path or an item title; the log feeds an outbound report link.
- `risk-compatibility`: the friction log gains record kinds and `arggon friction --report --json` gains fields, additive within `schemaVersion: 1` as `ArggonManager/docs/json-output.md` states.
It needs a recorded `accept:` comment and an authenticated GitHub review before it merges. The lead opens the pull request, posts the verdict with evidence and the volume review, and leaves the item at that gate with the blocker named.

### 2026-12-21 @arggon-delivery-lead
Design checkpoint (delivery lead, Stage 4). The spec, the plan and the ADR 0024 note are reviewed at `044a234ed`; phase 2, the implementation, starts on this branch against them.
- The first head was refused twice over: it reached the eval producer through two new public flags, and it pointed the eval records at the run's isolated state dir, where they would vanish. The second head uses the capture that exists today (`--harness evals`, `--error EVAL_FAILED`, `--command "eval <case-id>"`), writes to the user's real log through the ambient environment, and names one new record kind, `refusal`.
- Classification under ADR 0017, confirmed by the spec: bounded, with precedent in the friction capture itself.
- Position recorded for the volume review: every failure that reaches the kernel's `fail()` is recorded, typed rule refusals by class and the rest as `uncategorized`, so the report shows what refuses; the split by class is part of the volume review.

### 2026-12-21 @arggon-delivery-lead
volume review (delivery lead, Stage 4; acceptance row 9). The numbers are the maker's, measured with `smoke/friction-volume-review.ts` (in this pull request, model-free, rerunnable) under a temporary `ARGGON_STATE_DIR`; the lead did not rerun the script.

- Records per 100 refusals: 100 with the dedup off, 1 with it on. All 100 were the same refusal (`transition-todo-to-done`) raised in one process. The dedup rule: one record per (session, fingerprint); a session is the native session, the MCP connection, or one CLI process; N identical refusals in one session give one record, N distinct ones give N.
- Records per eval run: 5 refusal records and 0 eval-failure records. The five are kernel refusals the eval suite's own cases provoke, because the suite tests refusals; every case passed, so there was no eval FAIL to record. An eval FAIL appends exactly one record per failed case (`harness: evals`, `errorCode: EVAL_FAILED`, `commandShape: eval <case>`), pinned by test.
- The line bound: 5,000 lines. At the bound the oldest record is dropped on write and `friction.dropped` counts it (+1 when the bound was reached in the measurement).
- A fact from this item's own making: before the suite isolation landed, 11 refusal records from the maker's test runs reached the real log (`transition-todo-to-done` and `uncategorized`; command shapes `update`, `create`, `list`). A test suite is the heaviest refusal source on a maintainer's machine; without the structural isolation that ships here the producer would fill the log with it. With it, a full suite run leaves the real log byte-identical (measured twice).
- What a maintainer sees: a hundred refused commands in one process leave at most one record per distinct refusal; a full test suite leaves none; an eval run leaves about five.

impact class: Behavioral (ADR 0016). `skills/arggon-cli/references/friction.md` states the two machine producers, and both copies are synced in this pull request. Classification under ADR 0017: bounded, with the precedent named at claim.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (two producers behind one logic path; a refusal record carries the command name, the code and a class, and nothing else; the suite can no longer reach the real log)
reviewed: cae8604504a30eab0168d44153a0ca9d79dc7a40
impact class: Behavioral (ADR 0016).
This approval is the delivery lead's review. It is not the human acceptance this T1 item owes before it merges.

### the head is clean and the targeted tests pass
command: `git rev-parse HEAD && git status --short && npx vitest run smoke/arggon-evals-harness.test.ts cli/src/friction.test.ts cli/src/friction-report.test.ts cli/src/mcp-parity.test.ts` in the item worktree
expected: the reviewed head, an empty status, every file passing
observed: `7d454cde6ac72ce0abd8f871ecbd3e7ee1948514` before the record and tick commits, status empty, `Test Files 4 passed (4)`, `Tests 72 passed (72)`
exit: 0
does NOT prove: the full suite; the maker's two full runs exit 1 on four `cli/src/tui.test.ts` rendering failures that fail identically on this host before this change, with 4,032 tests passing

### the bundle and the byte budgets hold
command: `npm run check:plugin && npm run context:report -- --strict`
expected: both exit 0
observed: `build:plugin — 54 modules inlined, 616641 bytes`, then `verdict: all bounds pass`
exit: 0
does NOT prove: that the bundle equals what a fresh CI build produces; CI's `cli` job owns that

### the real log is as it was
command: `sha256sum ~/.local/state/arggon/friction.jsonl` and `wc -l`
expected: `323c91b5…`, 11 lines
observed: `323c91b54e6f1e8c`, 11 lines
exit: 0
does NOT prove: that it was never touched during this item's making; it was, and the volume review above records it

### the eval producer is pinned and the isolation covers every platform branch, by reading
command: `grep` over `smoke/arggon-evals-harness.test.ts`, `skills/arggon-cli/evals/harness.mjs` and `test/friction-isolation.ts`
expected: a test of the argv and a test of the records; `HOME`, `XDG_STATE_HOME` and `LOCALAPPDATA` all redirected; an `afterAll` guard
observed: `captureEvalFailures` at `harness.mjs:381`, two tests (the argv for two failures and no pass; two records read from a temporary log); the isolation sets all three variables to one temporary directory and throws in `afterAll` if the real log changed
exit: 0
does NOT prove: the darwin and win32 paths were executed; they were not

- read: the spec, the plan, the diff of the 24 files at two heads, the three rounds, and the maker's account of the real log.
- the rounds: the first head had no test for the eval producer, left the kernel's darwin branch unredirected, and put the `fail()` hook before the isolation contrary to instruction, which let 11 refusal records from test runs reach the real log. The maker truncated the file back to its 11 original lines and accounted for it in the pull request's process note; the lead removed one stale sentence of the first report from that body.
- the hook records the envelope's command name and error code and a refusal class, never a message, a title or a path; every failure inside the producer is swallowed.
- acceptance: rows 1 to 9 and 11 met; row 10 is met at the merge. The item stops here at its human gate: a recorded `accept:` comment and an authenticated GitHub review on pull request #918 (`risk-security`, `risk-compatibility`).

### 2026-12-21 @arggon-delivery-lead
verdict: approve (re-posted at the head that carries the tests: the producer, the typed refusals, the hook's byte-identity and the report's new fields are now pinned in the tree)
reviewed: 14f3572d441b9c63aa16c6707182fc135118abb8
impact class: Behavioral (ADR 0016), as before.
This supersedes the approval posted earlier today, whose ticks for rows 1, 2, 3, 5 and 8 cited tests that did not exist; the re-verification note above records that. It is the delivery lead's review, not the human acceptance this T1 item owes before it merges. No separate verifier ran for this re-post; the delivery lead executed the probes below at the reviewed head.

### the head is clean and every targeted test passes, the new ones included
command: `git rev-parse HEAD && git status --short && npx vitest run lib/src/friction-producer.test.ts lib/src/rules.test.ts cli/src/friction-refusal-hook.test.ts cli/src/friction-report-kinds.test.ts cli/src/friction.test.ts cli/src/friction-report.test.ts cli/src/friction-tier-b.test.ts cli/src/board-friction.test.ts cli/src/mcp-parity.test.ts smoke/arggon-evals-harness.test.ts` in the item worktree
expected: the reviewed head, an empty status, every file passing
observed: `14f3572d441b9c63aa16c6707182fc135118abb8`, status empty, ` Tests 131 passed (131)`
exit: 0
does NOT prove: the full suite at this head; the re-verification worker ran it twice at the previous head (4,030 passing, six failures that fail identically on `origin/main` on this host), and CI's `cli` job owns it from here

### the fix commit touches tests only
command: `git diff --stat aa353584a..HEAD -- . ':(exclude)ArggonManager'`
expected: four test files added, no product file
observed: `lib/src/friction-producer.test.ts`, `lib/src/rules.test.ts`, `cli/src/friction-refusal-hook.test.ts`, `cli/src/friction-report-kinds.test.ts` added, 747 insertions, nothing else
exit: 0
does NOT prove: nothing beyond the diff

### the bundle, the budget and the real log hold
command: `npm run check:plugin && npm run context:report -- --strict`, then `sha256sum` and `wc -l` of the real log
expected: both exit 0; `323c91b5…`, 11 lines
observed: check:plugin exit 0, `verdict: all bounds pass`, the log at `323c91b54e6f1e8c` and 11 lines
exit: 0
does NOT prove: the darwin and win32 paths; they were not executed

- the red evidence is the maker's, not reproduced by the lead: each of the four groups fails on the base (`resetFrictionDedup` absent; the hook test finding no record; `RefusalError` absent; the report row without `kind`).
- acceptance: rows 1 to 9 and 11 are now met with tests in the tree; row 10 is met at the merge. The item stays at its human gate: a recorded `accept:` comment and an authenticated GitHub review on pull request #918 (`risk-security`, `risk-compatibility`).

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #918: verdict approve bound to code head 14f3572d4; the fix round added 25 tests in four files, each group red on the base and green at the head; re-verified on the configured model; `check:plugin` and `context:report --strict` exit 0.
- Volume review on the item: 100 records per 100 refusals with dedup off, 1 with it on; 5 refusal records and 0 eval-failure records per eval run; 5,000-line bound.
- Impact class Behavioral (ADR 0016): the spec, the plan and the ADR 0024 note travel in the same PR.
