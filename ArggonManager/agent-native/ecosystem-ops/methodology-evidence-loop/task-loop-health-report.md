---
type: task
status: in_progress
id: task-loop-health-report
title: "Loop health numbers, rerunnable: npm run loop:report over the tracker"
assignee: arggon-delivery-lead
branch: feat/task-loop-health-report
parent: methodology-evidence-loop
labels: [telemetry, tooling, methodology]
created: "2026-12-20"
updated: "2026-12-20"
claimed_at: "2026-12-20T19:55:25.547Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-loop-health-report
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-loop-health-report.md
  Leaves live only under a story. id is the filename stem: task-loop-health-report.
  CLI `arggon create task loop-health-report` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Loop health numbers, rerunnable: npm run loop:report over the tracker

## Context

Requested work: Loop health numbers, rerunnable: npm run loop:report over the tracker.

## Acceptance

- [ ] npm run loop:report -- --json prints every metric listed in the work-order comment, from the repository root
- [ ] An independent spot-check with plain rg and wc reproduces at least 3 metrics, and any drift from the 2026-12-20 reference values (approve 191, request-changes 40, items with a verdict 192) is explained by the window
- [ ] The baseline table for the d3 rule is recorded on this item
- [ ] The script is documented as a source in ArggonManager/docs/labs/telemetry-mining.md, not in agents.md
- [ ] No new CLI command, MCP or native tool surface, or schema change ships with it

## Notes
