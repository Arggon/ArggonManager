---
type: task
status: todo
id: task-opencode-smoke-quota-wall-inconclusive
title: "smoke:opencode reports a provider quota wall as new breakage: two runs on merged main printed 28 and 45 new failures, and every failed fixture carries FreeLimitGoActiveError 429"
parent: methodology-evidence-loop
labels: [smoke, tooling]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-opencode-smoke-quota-wall-inconclusive.md
  Leaves live only under a story. id is the filename stem: task-opencode-smoke-quota-wall-inconclusive.
  CLI `arggon create task opencode-smoke-quota-wall-inconclusive` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# smoke:opencode reports a provider quota wall as new breakage: two runs on merged main printed 28 and 45 new failures, and every failed fixture carries FreeLimitGoActiveError 429

## Context

Requested work: smoke:opencode reports a provider quota wall as new breakage: two runs on merged main printed 28 and 45 new failures, and every failed fixture carries FreeLimitGoActiveError 429.

## Acceptance

- [ ] A run whose failing checks all trace to a provider quota or availability error in their transcripts reports INCONCLUSIVE with exit code 2 and never prints them as new breakage, mirroring smoke/opencode-wave.ts
- [ ] Checks that failed on real model output are still reported as new breakage when a quota wall is also present
- [ ] A test pins both cases, and the two Gate A runs (28 and 45 new failures on main at 1afb09445) are recorded on this item as the before-case

## Notes
