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

- [ ] A refused `arggon update --status done` on a todo item appends exactly one refusal record and leaves the envelope and the exit code byte-identical to before the change
- [ ] With either opt-out set (`x-friction: false` or `ARGGON_NO_FRICTION=1`), nothing is written
- [ ] N identical refusals in one session produce one record under the stated dedup rule
- [ ] An eval FAIL appends one record per failed case with stable fields
- [ ] Redaction tests show no path, no secret and no item title text in any record of the new kinds
- [ ] An unwritable state dir leaves the command's envelope, exit code and refusal unchanged and the command does not crash
- [ ] No test writes outside a per-test temporary state dir
- [ ] `arggon friction --report --json` classifies and fingerprints the new record kinds
- [ ] The volume review is written on this item before the merge: records per 100 refusals and per eval run as measured, the dedup rule, and what happens at the log's line bound
- [ ] The spec, the plan and the dated note on ADR 0024 are merged in the same PR, and the impact class is stated in the PR and on this item
- [ ] `npm run check:plugin` and `npm run context:report -- --strict` exit 0 on the PR head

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
