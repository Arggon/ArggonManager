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
