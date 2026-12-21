---
type: task
status: todo
id: task-multi-model-review-spike
title: "Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment"
parent: methodology-evidence-loop
labels: [review, methodology]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-multi-model-review-spike.md
  Leaves live only under a story. id is the filename stem: task-multi-model-review-spike.
  CLI `arggon create task multi-model-review-spike` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment

## Context

Requested work: Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment.

## Acceptance

- [ ] A read-only availability check records whether a second model family is configured for headless runs, without printing secrets, with the command and its output shape
- [ ] The diff set is prepared: the items with two or more request-changes rounds plus an equal number of first-pass approvals sampled deterministically, with the sampling rule written down
- [ ] The protocol and a decide: brief are prepared; no diff leaves for a second provider without a recorded decided: comment
- [ ] If no second family is configured, the item records not run with the evidence

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s10`).
Prepare only. A read-only availability check of a second model family for headless runs, without printing secrets. The diff set: items with two or more request-changes rounds plus an equal number of first-pass approvals sampled deterministically, rule written down. The protocol and a `decide:` brief. No diff leaves for a second provider without a recorded `decided:` comment.
Risk triage: no risk trigger while nothing is sent. A run on a second provider would be a data-boundary decision and is exactly what the brief asks.
