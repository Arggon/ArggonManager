---
type: task
status: todo
id: task-loop-health-report
title: "Loop health numbers, rerunnable: npm run loop:report over the tracker"
parent: methodology-evidence-loop
labels: [telemetry, tooling, methodology]
created: "2026-12-20"
updated: "2026-12-20"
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

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s6) and risk triage at claim.

Goal: `npm run loop:report -- [--since YYYY-MM-DD] [--json]`, a pure read over the tracker modeled on `smoke/context-report.ts`. Human table by default, JSON for machines, tracker root auto-detected, kernel parsers for anything the kernel already parses.

Metrics: verdicts total and the approve/request-changes split; per-item verdict sequences; first-pass approval rate; items with two or more request-changes rounds and the maximum; share of verdicts carrying `reviewed:`; for verdicts dated 2026-10-10 or later the share carrying `expected:`/`observed:`/`exit` blocks and the share carrying `does NOT prove`; handoff count; tracker bytes, dated-comment bytes and share, largest item file; open leaves and how many carry a priority.

Reference values measured read-only on 2026-12-20 before this story was created: approve 191, request-changes 40, items with a verdict 192, first-pass approvals 160, items changed at least once 29, items with two or more rounds 8 (max 5), one `reviewed:` binding line, 16 `does NOT prove`, 389 handoffs, 689 tracker items, 57 open leaves. Drift is expected and is explained by the window.

Risk triage: no risk trigger, T0. Read-only script, one npm script line, one lab doc; no schema, CLI, MCP or native surface change.
