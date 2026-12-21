---
type: bug
status: in_progress
id: bug-ablation-replica-has-no-origin-remote
title: "Paired-ablation replicas have no origin remote, so arggon start --worktree fails its push in every run and the kernel-refusal count measures the harness"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-replica-has-no-origin-remote
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T13:55:30.424Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-replica-has-no-origin-remote
---
## Context

Requested work: Paired-ablation replicas have no origin remote, so arggon start --worktree fails its push in every run and the kernel-refusal count measures the harness

In the first live exercise of the harness of `task-paired-ablation-agent-directed-harness`, most makers' first action, `npm run arggon -- start <item> --worktree --assignee arggon-maker`, failed with a missing git identity and then `start failed while pushing the branch` and `fatal: 'origin' does not appear to be a git repository`; makers recovered by setting a git identity and retrying. Every kernel-refusal the grader counted in the nine transcripts matched the `claim-conflict` signature on those failures: arm A 0, 1 and 4; arm B 1, 4 and 4; arm C 4, 4 and 5. The pruning rule reads that count, so in this batch it would have measured how often each maker retried a claim. `smoke/opencode-maker-contract.ts` builds a local bare remote for the same purpose.

## Acceptance

- [x] Each replica has a local bare `origin`, so a claim's push succeeds inside the replica and cannot reach GitHub
- [x] A git identity is configured in the replica before dispatch, so a model-free probe of `arggon start --worktree` succeeds on the first attempt
- [x] The run log records every claim attempt and its outcome, so a transport failure is never counted as a kernel refusal
- [x] A unit test pins that a failed push is not matched by the refusal signatures

### 2026-12-21 @arggon-delivery-lead
verdict: approve (every replica has a local bare origin and an identity; the run log now records each claim attempt by outcome, and the kept runs show what the pilot hid)
reviewed: a54f1cedfbf979ce4942a26ae83c9fdaafbe02c8
impact class: not applicable. Test harness under `smoke/` and the wording of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-replica.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-run.test.ts` in the item worktree
expected: the reviewed head, an empty status, 94 tests passing
observed: `f5e3202a9b13bd76b4f0c47ac786114d6957323e` before the merge and tick commits, status empty, `Test Files 4 passed (4)`, `Tests 94 passed (94)`
exit: 0
does NOT prove: a live maker run; none was started in this item

### the new tests fail on the old source
command: `git checkout origin/main -- smoke/paired-ablation-core.ts smoke/ablation-replica.ts`, then `npx vitest run smoke/paired-ablation-core.test.ts smoke/ablation-replica.test.ts`, then restore
expected: the doc-read case and the replica-origin case fail on the old source
observed: `Tests 2 failed | 79 passed (81)`: the doc-read case and the replica-origin case fail; the failed-push case passes on both sources (a pin, not a regression test); the worktree restored with no dirty file
exit: 0
does NOT prove: the red state of the claim-attempt tests, which did not exist before the second commit

### the kept pilot, re-audited with the corrected instruments
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica`
expected: nine runs, no fault, one claim line per run
observed: `reaudit passed — 9 run(s), 0 faults`; claim lines: five runs `2 (ok 0, refused 1, transport-failure 1, unknown 0)`, three runs `3 (ok 1, refused 1, transport-failure 1, unknown 0)`, one run `3 (ok 0, refused 1, transport-failure 1, unknown 1)`; kernel refusals 0 against 28 before the signature change, all 28 being doc reads
exit: 0
does NOT prove: that the block run appends its note in a live run; that code path exists (`smoke/opencode-ablation.ts`, the `claim attempts:` line) and was not executed end to end

### the narrower signature still matches a real conflict
command: `grep -n "claim conflict" lib/src/rules.ts` beside `REFUSAL_SIGNATURES` in `smoke/paired-ablation-core.ts`
expected: the kernel's refusal text matches the `claim-conflict` signature
observed: `lib/src/rules.ts` emits `claim conflict:`; the signature is `/already claimed|claim.{0,40}(conflict|exclusiv)/i`
exit: 0
does NOT prove: nothing beyond the reading

- read: the diff of the three harness modules at both heads, the fixture and tests, the spec wording, and the rounds. The first head was refused for row 3: nothing recorded a claim attempt.
- consequence on the record: in six of the nine kept runs the maker never obtained a successful claim (no `ok` attempt), and every run carries one failed push. The pilot's refusal counts (A 0, 1, 4; B 1, 4, 4; C 4, 4, 5) measured this instrument, not the makers.
- the model-free proofs are the maker's report, not reproduced: three arms built in dry-run with a local bare origin, a passing push dry run and an identity, and one claim inside a replica returning `ok: true, pushed: true`.
- acceptance: rows 1 to 4 met; the tick commit is exactly four flips.
- still open after this fix: one harness defect of the first pilot (`bug-ablation-pinning-test-detector-too-narrow`).

### 2026-12-21 @arggon-delivery-lead
verdict: approve (unchanged; the replica test now builds from a fixture repository and passes in a shallow clone)
reviewed: 96bc122848bc39638bb83910264e5e6c1a03060d
impact class: not applicable, as before.
This supersedes the verdict at `a54f1cedf`, which CI then contradicted: the new replica test built from the ablation's pinned base commit, present in a full clone and absent from CI's checkout (`fatal: unable to read tree`). Everything that verdict says stands. No separate verifier ran; the delivery lead executed the probe below at the reviewed head.

### the harness tests pass without the repository's history
command: `npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-replica.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-run.test.ts` and a grep for the pinned sha over the four test files
expected: all pass; no test file names the pinned base
observed: ` Tests 94 passed (94)`; pinned-sha references in the four harness test files: `0`
exit: 0
does NOT prove: the shallow-clone run; the maker reports it (`Tests 4 passed (4)` in a depth-1 clone after `npm ci`), not reproduced by the lead

- acceptance: rows 1 to 4 met; four flips.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (unchanged; one unused import removed from the replica test)
reviewed: 0c29f0208fb5155c77dff2582eabbe96f1fce348
impact class: not applicable, as before.
This supersedes the verdict at `a54f1cedf` and the one after it. Two CI failures followed that first head, both in the test the fix round added: it built from the ablation's pinned base commit, absent from CI's checkout, and it then left an unused import. Both are fixed at the reviewed head. No separate verifier ran; the delivery lead executed the probe below.

### the lint is clean at the reviewed head
command: `npm run lint`
expected: exit 0
observed: exit 0, no finding
exit: 0
does NOT prove: the full suite; CI's `cli` job owns that, and it is the gate that found both failures

- acceptance: rows 1 to 4 met; four flips.
