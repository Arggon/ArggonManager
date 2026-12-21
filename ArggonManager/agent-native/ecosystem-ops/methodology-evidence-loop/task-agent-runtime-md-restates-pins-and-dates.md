---
type: task
status: todo
id: task-agent-runtime-md-restates-pins-and-dates
title: "agent-runtime.md restates version pins and dates, including two contradictory OpenCode pins"
parent: methodology-evidence-loop
labels: [docs]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-agent-runtime-md-restates-pins-and-dates.md
  Leaves live only under a story. id is the filename stem: task-agent-runtime-md-restates-pins-and-dates.
  CLI `arggon create task agent-runtime-md-restates-pins-and-dates` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# agent-runtime.md restates version pins and dates, including two contradictory OpenCode pins

## Context

Requested work: agent-runtime.md restates version pins and dates, including two contradictory OpenCode pins.

## Acceptance

- [ ] Every volatile fact the lint flags in ArggonManager/docs/references/agent-runtime.md (11 findings) is removed by delete-and-point or replaced by a check that reads the authority; no number is corrected by hand
- [ ] The allowlist entries citing this item are gone from ArggonManager/volatile-facts-allowlist.json and cli/src/volatile-facts-doc-contract.test.ts is green
- [ ] The two contradictory OpenCode version pins are resolved by pointing at the one authority for the pinned version

## Notes
