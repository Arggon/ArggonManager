---
type: task
status: in_progress
id: task-loop-report-token-match-line-anchored
title: "loop:report counts a verdict as carrying an evidence block when its prose merely mentions the token: expected: and observed: hit 2 of 15 recent verdicts that only talk about the tokens"
assignee: arggon-delivery-lead
branch: feat/task-loop-report-token-match-line-anchored
parent: methodology-evidence-loop
labels: [telemetry, tooling]
created: "2026-12-20"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:19:50.882Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-loop-report-token-match-line-anchored
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-loop-report-token-match-line-anchored.md
  Leaves live only under a story. id is the filename stem: task-loop-report-token-match-line-anchored.
  CLI `arggon create task loop-report-token-match-line-anchored` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# loop:report counts a verdict as carrying an evidence block when its prose merely mentions the token: expected: and observed: hit 2 of 15 recent verdicts that only talk about the tokens

## Context

Requested work: loop:report counts a verdict as carrying an evidence block when its prose merely mentions the token: expected: and observed: hit 2 of 15 recent verdicts that only talk about the tokens.

## Acceptance

- [x] The evidence-token match is anchored to a line that starts with the token (expected:, observed:, exit:), so prose that mentions a token does not count
- [x] A test pins it: a verdict whose only occurrence of expected: is inside a sentence is not counted, and one with an expected: line is
- [x] The measured value on this tracker is recorded before and after the change, with the two verdict blocks on task-loop-health-report named as the before-case

## Notes

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2) and risk triage at claim.
Goal: the evidence-token match in `smoke/loop-report.ts` is anchored to a line that starts with the token, so prose that mentions a token does not count. Red test first: a verdict whose only `expected:` is inside a sentence is not counted, and one with an `expected:` line is. The measured value is recorded before and after; the two verdict blocks on `task-loop-health-report` are the before-case.
It merges first of the two `smoke/loop-report.ts` items; `bug-loop-report-verdict-block-ends-at-evidence-heading` follows on the same file.
Risk triage: no risk trigger, T0. A read-only report script, its test and one definition line in the lab doc; no schema, CLI, MCP or native surface change.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
measured values for `npm run loop:report -- --since 2026-10-10`, field `recentVerdicts` (delivery lead, Stage 4). Before at the claim commit `6a7417376`, after at `47ff9b40a`; the lead reproduced the after-values at that head.
- before: total 137, `expectedBlockCount` 16, `observedBlockCount` 12, `exitBlockCount` 6, `expectedObservedExitCount` 5, `doesNotProveCount` 0
- after: total 137, all four counts 0, `doesNotProveCount` 0
- the before-case: the two verdict comments on `task-loop-health-report` headed `### 2026-12-20 @arggon-delivery-lead`, bound to `e6915fc3f51c7aa265bcdbd3657ede03d0d79aa6` and `931bbc780a1a8f6b147afb860e43ed8125bdbe9f`. Each mentions the tokens inside sentences (the R2 and R3 findings); neither has a line that starts with one.
- reading: on this tracker no verdict comment dated since the cutoff carries a line-anchored `expected:`, `observed:` or `exit:` field. The adoption baseline for decision d2 is 0 of 137, not the one in ten the d2 brief estimated from the inflated count.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
verdict: approve (one anchored helper, no speculative exports, measured from 16, 12 and 6 of 137 to 0 of 137)
reviewed: 805a662638e776316464c8e09b2f99a0b2182254
impact class: not applicable. A read-only report script, its test and a lab-doc definition; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The red run is the maker's report and was not reproduced by the lead.

### the head is clean and its tests pass
command: `git rev-parse HEAD && git status --short && npx vitest run smoke/loop-report.test.ts` in the item worktree
expected: the reviewed head, an empty status, 10 tests passing
observed: `47ff9b40a69bf1133b1defd1dcfd822bcf3b8e38` before the tick commit, status empty, `Test Files 1 passed (1)`, `Tests 10 passed (10)`; the tick commit `805a66263` changes only this item's three rows
exit: 0
does NOT prove: the full `npm test` suite; CI's `cli` job owns that

### the measure no longer counts prose mentions
command: `npm run loop:report -- --since 2026-10-10 --json`
expected: every evidence count 0, since no verdict comment on this tracker has a line that starts with a token
observed: `{"total":137,"expectedBlockCount":0,"observedBlockCount":0,"exitBlockCount":0,"expectedObservedExitCount":0}`
exit: 0
does NOT prove: that a verdict carrying real evidence lines is counted; the four pinning tests cover that on fixtures, and the first verdicts after d2 will show it live

### no speculative exports remain
command: `rg -c "^export const" smoke/loop-report.ts`
expected: 0
observed: `0`; 21 at the first head `7449e10ce`, none with a caller
exit: 1 (rg exits 1 when nothing matches)
does NOT prove: nothing beyond the count; `anchoredToken` and `recentVerdictMetrics` remain as exported functions, each imported by the tests

- read: the final diff of `smoke/loop-report.ts` against `origin/main`, the lab doc definition, the four new tests, and the PR body's before and after numbers.
- the first head was refused: 21 alias exports for two helpers with no caller, and no red run. Both are fixed in `47ff9b40a`.
- acceptance: rows 1 to 3 met; the tick commit is exactly three flips, verified by the tick script's diff.
- unverified: the full suite until CI reports.
