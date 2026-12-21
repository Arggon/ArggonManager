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

- [ ] In `smoke/loop-report.ts` a non-dated `###` heading inside a dated comment does not end the comment for the evidence counts; a comment ends at the next dated heading or handoff heading
- [ ] A test pins it and fails on the old behavior: a verdict comment carrying one evidence block under a `### <what it proves>` heading counts its `command:`, `expected:`, `observed:` and `exit:` lines
- [ ] The kernel's verdict classification and the `reviewed:` binding are unchanged for the same fixture, pinned in the same test
- [ ] The measured value on this tracker is recorded before and after the change on `task-verdict-carries-verifier-evidence`

- [ ] The report counts line-anchored `command:` lines and, for verdicts dated in the window, how many carry `command:`, `expected:`, `observed:` and `exit:` together, each with a test, and the lab doc states both definitions


### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2b) and risk triage at claim.
Starts now that `task-loop-report-token-match-line-anchored` is merged (`75520e9d5`); the two share `smoke/loop-report.ts`.
Goal, in two steps. First, a non-dated `###` heading inside a dated comment no longer ends the comment for the evidence counts, so the evidence the d2 format writes under `### <what it proves>` is read as part of the verdict comment. Second, the report counts line-anchored `command:` lines and how many verdicts carry `command:`, `expected:`, `observed:` and `exit:` together, which is the adoption measure of `task-evaluate-d2-evidence-adoption`.
Risk triage: no risk trigger, T0. A read-only report script, its test and the lab doc.
