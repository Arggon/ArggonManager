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
claimed_at: "2026-12-21T12:46:57.307Z"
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
- [ ] The spec, the plan and the dated note on ADR 0024 are merged in the same PR, and the impact class is stated in the PR and on this item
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
