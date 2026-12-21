---
type: bug
status: in_progress
id: bug-loop-report-verdict-block-ends-at-evidence-heading
title: "loop:report closes a dated comment at any ### line, so evidence blocks written under ### headings inside a verdict comment are invisible to the evidence counts"
assignee: arggon-delivery-lead
branch: fix/bug-loop-report-verdict-block-ends-at-evidence-heading
parent: methodology-evidence-loop
labels: [telemetry, tooling]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:45:40.282Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-loop-report-verdict-block-ends-at-evidence-heading
---
## Context

Found while mapping the measure for decision d2 (`task-verdict-carries-verifier-evidence`). The d2 rule puts the verifier's evidence blocks inside the verdict comment, under the grammar's own `### <what it proves>` headings. `smoke/loop-report.ts` splits an item into dated comments with `datedBlocks` (lines 75 to 108): a kernel `COMMENT_HEADING` opens a block and any other `###` line closes it (lines 97 to 103), so the evidence counts over verdict blocks stop at the first evidence heading. An adopting lead would measure zero.

The kernel parser (`lib/src/verdict.ts`) is right to stop there for verdict lines: only the first `verdict:` line of a dated comment counts. This bug is about the report's evidence measure, not the kernel's classification.

## Acceptance

- [x] In `smoke/loop-report.ts` a non-dated `###` heading inside a dated comment does not end the comment for the evidence counts; a comment ends at the next dated heading or handoff heading
- [x] A test pins it and fails on the old behavior: a verdict comment carrying one evidence block under a `### <what it proves>` heading counts its `command:`, `expected:`, `observed:` and `exit:` lines
- [x] The kernel's verdict classification and the `reviewed:` binding are unchanged for the same fixture, pinned in the same test
- [x] The measured value on this tracker is recorded before and after the change on `task-verdict-carries-verifier-evidence`

- [x] The report counts line-anchored `command:` lines and, for verdicts dated in the window, how many carry `command:`, `expected:`, `observed:` and `exit:` together, each with a test, and the lab doc states both definitions


### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2b) and risk triage at claim.
Starts now that `task-loop-report-token-match-line-anchored` is merged (`75520e9d5`); the two share `smoke/loop-report.ts`.
Goal, in two steps. First, a non-dated `###` heading inside a dated comment no longer ends the comment for the evidence counts, so the evidence the d2 format writes under `### <what it proves>` is read as part of the verdict comment. Second, the report counts line-anchored `command:` lines and how many verdicts carry `command:`, `expected:`, `observed:` and `exit:` together, which is the adoption measure of `task-evaluate-d2-evidence-adoption`.
Risk triage: no risk trigger, T0. A read-only report script, its test and the lab doc.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (evidence under headings is read, the four-field count exists, and the change is one rule plus additive fields)
reviewed: 47b1fca4cb65c1aa0d959695637589287d66f738
impact class: not applicable. A read-only report script, its test and the lab doc; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The red run and the before measurement are the maker's report.

### the head is clean and the tests pass
command: `git rev-parse HEAD && git status --short && npx vitest run smoke/loop-report.test.ts` in the item worktree
expected: the reviewed head, an empty status, 14 tests passing
observed: `8cfacac4dc90901ca69a69196677f46d550eb737` before the merge and tick commits, status empty, `Test Files 1 passed (1)`, `Tests 14 passed (14)`; the later commits change only this item's file and bring `main` in
exit: 0
does NOT prove: the full suite; CI's `cli` job owns that

### evidence under a heading is now read, on the live tracker
command: `npm run loop:report -- --since 2026-10-10 --json`
expected: the one verdict comment written in the d2 shape counts for all four fields
observed: total 138, `commandBlockCount` 6, `expectedBlockCount` 1, `observedBlockCount` 1, `exitBlockCount` 1, `commandExpectedObservedExitCount` 1, `doesNotProveCount` 1
exit: 0
does NOT prove: that later verdicts will carry evidence; it counts one adopting verdict, the approval on `task-loop-report-token-match-line-anchored`

### the diff is one rule and additive fields, with no speculative exports
command: `git diff origin/main...HEAD -- smoke/loop-report.ts` and `rg -n "^export (function|const|type)" smoke/loop-report.ts`
expected: the flush on a non-dated `###` line removed, four additive fields, two table lines, no alias exports
observed: exactly that; the exports are `anchoredToken`, `parseCliArgs`, `verdictMetrics`, `recentVerdictMetrics`; `datedBlocks` is no longer exported because nothing imports it
exit: 0
does NOT prove: that consumers outside this file were audited; rg finds none

- read: the diff, the four new tests, the lab doc definitions, and the maker's before and after numbers, which the lead reproduced after.
- consequence on the record: dated-comment bytes grow from 937,094 to 1,227,210 (share 0.1565 to 0.2049) because text under non-dated `###` headings now stays in its dated comment. It is stated in the lab doc and in the baseline record on `task-verdict-carries-verifier-evidence`.
- acceptance: rows 1 to 5 met; the tick commit is exactly five flips.
