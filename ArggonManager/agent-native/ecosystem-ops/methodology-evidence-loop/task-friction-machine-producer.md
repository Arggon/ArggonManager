---
type: task
status: todo
id: task-friction-machine-producer
title: "Friction machine producer: kernel refusals and eval failures append redacted records to the local friction log (decision d1, option B)"
parent: methodology-evidence-loop
labels: [friction, telemetry, methodology, risk-security, risk-compatibility]
created: "2026-12-21"
updated: "2026-12-21"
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

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
blocker named (delivery lead, Stage 4, 2026-12-21). Pull request #918 carries the spec, the plan, the ADR 0024 note and the implementation; the delivery lead approved it with evidence and wrote the volume review on the item's branch.
This item is T1 (`risk-security`, `risk-compatibility`): it needs a recorded `accept:` comment from the product owner or a named human reviewer, and an authenticated GitHub review on #918, before it merges. The lead cannot supply either. On the branch the item reads `blocked` with that reason; on `main` it still reads unclaimed until the pull request merges.
What a reviewer gets: 24 files, 969 insertions; one logic path (`lib/src/friction-producer.ts`) called from the kernel's `fail()` and from the eval runner through the capture that already existed; suite-level isolation so no test can reach the real log; the volume review's numbers on this item.
