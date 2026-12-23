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

### 2026-12-21 @arggon-delivery-lead
re-verification of PR #918 on the configured model (delivery lead, Stage 4, 2026-12-21). A worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually) re-ran the item's gates and the eight acceptance probes at `aa353584a` (code head `7d454cde6`; the four later commits touch only this item's file) and re-read the diff against the review bar. Its report is at `/tmp/opencode/arggon-stage4/recheck/918/report.md`; its evidence blocks follow verbatim.

Result. Every behavior the item asks for holds at the head: gates 1 to 9 exit 0; the two full `npm test` runs fail only on six tests that fail identically on `origin/main` on this host (four `cli/src/tui.test.ts` rendering tests and two native-tool tests whose needles embed a long `TMPDIR`), with 4,030 tests passing twice and the real log byte-identical throughout; probes 1 to 8 pass. One finding blocks under the review bar: the refusal producer and the report's new fields have no tests in the tree. The plan's T2 and T6 acceptance name them, and this item's rows 1, 2, 3, 5 and 8 ask for tests. The lead's verdict of earlier today ticked those rows on the maker's self-verification and on the lead's own probes, which prove the behavior but are not in the repository. Those five ticks were premature. A fix round adds the tests the plan names, and the verdict is re-posted bound to the new head; the item stays at its T1 human gate meanwhile.

### the eight probes, in one line each (the worker's observed values)
- Row 1: `exitA: 1, exitB: 1, stdoutByteIdentical: true`, one refusal record (`commandShape "update"`, `errorCode "UPDATE_FAILED"`, `kind "refusal"`, `refusalClass "transition-todo-to-done"`), none under the opt-out; and the refusal envelope byte-identical to `origin/main`'s (`baseExit: 1, headExit: 1, byteIdentical: true`).
- Row 2: each opt-out alone leaves no log at all; an empty `ARGGON_NO_FRICTION` is not an opt-out (1 record).
- Row 3: five identical calls give one record and four dedup skips; five distinct classes give five records with five distinct fingerprints.
- Row 4: `captureEvalFailures` with `{E1: fail, E2: pass, E3: fail}` spawns only `E1` and `E3`; three records, all `harness "evals"`, `errorCode "EVAL_FAILED"`, `commandShape "eval <case>"`.
- Row 5: a refusal whose input carries a secret-looking token, `/etc/passwd` and a title leaves none of them in the record (`kernelRecordLeaks: "none"`).
- Row 6: a read-only state dir leaves the envelope byte-identical and the exit code 1; the producer returns `{written: false, reason: "error"}` and nothing throws.
- Row 7: the real log reads `323c91b54e6f1e8c…`, 11 lines, before, after each of two full runs, and at the end.
- Row 8: `friction --report --json` classifies a refusal row (`kind "refusal"`, `refusalClass`), an eval-failure row (`evalCase "E7"`) and a plain capture row: `count: 3, classes: 3`.

### Finding 1: the refusal producer and the report's new fields have no tests in the tree (plan T2/T6 acceptance unmet as written; acceptance rows 1/2/3/5/8 ticks are not backed by in-tree tests)
command: `grep -rn "produceFrictionRecord\|resetFrictionDedup\|RefusalError\|refusalClass\|evalCase" --include="*.test.ts" .` (repo-wide, excluding node_modules) and `git diff --name-only origin/main...HEAD`
expected: per `ArggonManager/docs/plans/plan-friction-machine-producer-023.md:25` (T2 acceptance: "Unit tests under a per-test `ARGGON_STATE_DIR` (mkdtempSync) covering opt-out, dedup, redaction and append"), unit tests for the producer; per T1/T6, a byte-identity pin and report-classification tests
observed: zero hits in every test file at the head. The PR's only new tests are `smoke/arggon-evals-harness.test.ts:318-371` (eval producer: argv pin + records) and `test/friction-isolation.ts` (suite guard). `cli/src/friction.test.ts`, `cli/src/friction-report.test.ts`, `cli/src/friction-tier-b.test.ts`, `lib/src/status.property.test.ts` are untouched by the diff and contain no assertion on `kind`, `refusalClass`, `evalCase`, `RefusalError`, or the producer. The behaviors themselves are correct, every probe above proves them at the head, but nothing in the tree pins them, and the item's ticked rows 1, 2, 3, 5 and 8 cite tests that do not exist
exit: 1 (grep found no test coverage)
does NOT prove: that the behavior is wrong (it is not, see probes 1 to 8); this finding is about review-bar "tests that assert behavior" and the PR failing its own merged plan's acceptance criteria, not about runtime correctness

Review bar, per bar, by the same worker: architecture and boundaries met (one logic path in `lib/src`; the two callers the spec names; no flag added, `cli/src/mcp-parity.test.ts` untouched); implementation quality met (the hook records the command name, the code and a class, never a message, a title or a path; every producer failure is swallowed); non-functional met; docs met (json-output.md, the friction reference and both copies byte-identical, EVALS.md, the ADR 0024 amendment, spec and plan in the same PR); tests not met (the finding above); impact class stated; risk triage met; the PR's process note truthful on the commit order and the real-log incident. Two non-blocking notes: an empty `## Task order (deviation stated)` heading in the PR body, and the manual capture channel passing an unknown token shape through verbatim, which is its recorded contract and not of this change.

### 2026-12-21 @arggon-delivery-lead
state of pull request #918 for the owner (delivery lead, Stage 4, 2026-12-21). The fix round that followed the re-verification is on the branch: four test files, 25 tests, each group red on the base (the maker's evidence) and green at the head; the lead re-ran them (131 targeted tests passing), `check:plugin`, the byte budgets, and the real log's checksum, and re-posted the verdict bound to code head `14f3572d4` (the pull request's head is `1ee0a2cc5`, a tracker-only commit above it). Everything the item's rows 1 to 9 and 11 ask for is now in the tree.

What this item still owes before it merges, and the lead cannot supply: a recorded `accept:` comment (T1: `risk-security`, `risk-compatibility`) and an authenticated GitHub review on #918. Until then it stays `blocked` on its branch and unmerged. On `main` the item reads as claimed and in progress; the branch reads `blocked` with the reason.

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #918: verdict approve bound to code head 14f3572d4; the fix round added 25 tests in four files, each group red on the base and green at the head; re-verified on the configured model; `check:plugin` and `context:report --strict` exit 0.
- Volume review on the item: 100 records per 100 refusals with dedup off, 1 with it on; 5 refusal records and 0 eval-failure records per eval run; 5,000-line bound.
- Impact class Behavioral (ADR 0016): the spec, the plan and the ADR 0024 note travel in the same PR.
