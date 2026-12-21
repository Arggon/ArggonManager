---
type: bug
status: in_progress
id: bug-friction-test-writes-real-friction-log
title: "cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON_STATE_DIR as an empty string, so every npm test run appends a fake record to ~/.local/state/arggon/friction.jsonl"
assignee: arggon-delivery-lead
branch: fix/bug-friction-test-writes-real-friction-log
parent: methodology-evidence-loop
labels: [tests, friction]
created: "2026-12-20"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:19:57.917Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-friction-test-writes-real-friction-log
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-friction-test-writes-real-friction-log.md
  Leaves live only under a story. id is the filename stem: bug-friction-test-writes-real-friction-log.
  CLI `arggon create bug friction-test-writes-real-friction-log` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON\_STATE\_DIR as an empty string, so every npm test run appends a fake record to \~/.local/state/arggon/friction.jsonl

## Context

Reported problem: cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON\_STATE\_DIR as an empty string, so every npm test run appends a fake record to \~/.local/state/arggon/friction.jsonl.

## Acceptance

- [x] Every spawn in cli/src/friction.test.ts that can record friction sets ARGGON_STATE_DIR to a per-test temporary directory, and no test path falls back to the platform state base
- [x] Two consecutive npm test runs leave ~/.local/state/arggon/friction.jsonl byte-identical, shown by a before and after checksum in the PR
- [x] The test file docstring matches the code, and a comment on this item records how many records earlier runs left behind and how a human clears them

## Notes

### 2026-12-20 @arggon-delivery-lead
Context. Found by the first compliance sweep (`task-spike-friction-trigger-compliance`), left unfiled there, and confirmed live by the second sweep (`task-friction-trigger-compliance-resweep`).
- `cli/src/friction.test.ts:147` passes `{ ARGGON_STATE_DIR: "" }`, so that test path falls back to the platform state base and appends a real record to `~/.local/state/arggon/friction.jsonl` on every run.
- Observed 2026-12-20: the file did not exist before this wave and held 6 records after six `npm test` runs, all `commandShape: validate`, `harness: unknown`, `narrative: no override`.
- The test file docstring (around line 26) still says every run passes `ARGGON_STATE_DIR`.
- Effect: any friction measurement on the maintainer's machine reads test noise as records. The 6 records are left in place as evidence; a human decides whether to clear them.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2) and risk triage at claim.
Goal: every spawn in `cli/src/friction.test.ts` that can record friction writes only to a per-test temporary state dir, and no test path falls back to the platform state base. Proof by a guard test that is red on the old behavior and by before and after checksums of the real log around two consecutive `npm test` runs.
This fix merges before any work starts on `task-friction-machine-producer`, by the owner's condition on d1.
Risk triage: no risk trigger, T0. One test file; no product code change.

### 2026-12-21 @arggon-delivery-lead
Records left behind, and how a human clears them (delivery lead, Stage 4; acceptance row 3).
- The real log, `~/.local/state/arggon/friction.jsonl`, held 11 records when this fix was measured on 2026-12-21, checksum `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a`: 9 with the command shape `validate`, 1 `update`, 1 `list --json`. It did not exist before the first sweep's wave, held 5 at the second sweep and 6 at its review, and grew by one record per `npm test` run made before this fix.
- The fix does not delete them. They stay as evidence.
- A human clears them with `npm run arggon -- friction --clear`, run from a shell where `ARGGON_STATE_DIR` is not set (a claimed worktree sets it, and the clear would then target that worktree's log, not the real one). `npm run arggon -- friction --report` lists them first.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the real friction log is byte-identical across two full runs; one portable redirect through the kernel's own resolver)
reviewed: cc9c37fe0b1b5fe3a738458cdd0086458b7419bd
impact class: not applicable. One test file; no product code, carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The red run and the two full-suite runs are the maker's report and were not reproduced by the lead.

### the head is clean and the file's tests pass
command: `git rev-parse HEAD && git status --short && npx vitest run cli/src/friction.test.ts` in the item worktree
expected: the reviewed head, an empty status, 15 tests passing
observed: `5a1918c45973f13ee9b4ac59e729f39f9edfc6cc` before the merge and tick commits, status empty, `Test Files 1 passed (1)`, `Tests 15 passed (15)`; the later commits change only this item's file
exit: 0
does NOT prove: the full suite locally; the maker's two full runs exit 1 on four `cli/src/tui.test.ts` failures that fail identically at the claim commit on this host, while CI's `cli` job is the authority

### the file leaves the real log untouched
command: `sha256sum ~/.local/state/arggon/friction.jsonl` and `wc -l` before and after the run above
expected: the same checksum and line count
observed: `323c91b54e6f1e8c` and 11 lines, before and after
exit: 0
does NOT prove: that other test files leave it untouched; the maker's two full `npm test` runs cover that with the same checksum before, after run 1 and after run 2

### every platform branch of the resolver is redirected, by reading
command: `awk` over `worktreeStateBase` in `lib/src/worktree.ts` beside the `beforeEach` and `afterEach` of the test
expected: darwin through `HOME`, win32 through `LOCALAPPDATA`, the rest through `XDG_STATE_HOME`; all three deleted afterwards; the guard assertion kept
observed: the three returns match the three variables; `delete process.env.HOME` in `afterEach`; `expect(resolved.startsWith(platformStateBase)).toBe(true)` kept
exit: 0
does NOT prove: the darwin and win32 paths were executed; they were not, this host is Linux
