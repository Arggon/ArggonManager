---
type: task
status: todo
id: task-orchestration-md-restates-probe-dates
title: references/orchestration.md restates probe dates
parent: methodology-evidence-loop
labels: [docs]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-orchestration-md-restates-probe-dates.md
  Leaves live only under a story. id is the filename stem: task-orchestration-md-restates-probe-dates.
  CLI `arggon create task orchestration-md-restates-probe-dates` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# references/orchestration.md restates probe dates

## Context

Requested work: references/orchestration.md restates probe dates.

## Acceptance

- [ ] Every volatile fact the lint flags in ArggonManager/docs/references/orchestration.md (2 findings) is removed by delete-and-point or replaced by a check that reads the authority; no number is corrected by hand
- [ ] The allowlist entries citing this item are gone from ArggonManager/volatile-facts-allowlist.json and cli/src/volatile-facts-doc-contract.test.ts is green
- [ ] The edit waits until task-maker-self-verification-contract has merged, since that item owns this file in the current wave

## Notes
