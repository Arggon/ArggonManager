---
type: task
status: todo
id: task-release-runbook-restates-observations
title: the release runbook restates dated observations
parent: methodology-evidence-loop
labels: [docs]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-release-runbook-restates-observations.md
  Leaves live only under a story. id is the filename stem: task-release-runbook-restates-observations.
  CLI `arggon create task release-runbook-restates-observations` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# the release runbook restates dated observations

## Context

Requested work: the release runbook restates dated observations.

## Acceptance

- [ ] Every volatile fact the lint flags in ArggonManager/docs/runbooks/release.md (7 findings) is removed by delete-and-point or replaced by a check that reads the authority; no number is corrected by hand
- [ ] The allowlist entries citing this item are gone from ArggonManager/volatile-facts-allowlist.json and cli/src/volatile-facts-doc-contract.test.ts is green

## Notes
