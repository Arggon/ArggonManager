---
type: bug
status: todo
id: bug-doctor-missing-docs-unnamed
title: "arggon doctor reports docs.missing as a bare count with no paths, so a missing generated doc cannot be located"
parent: methodology-evidence-loop
labels: [doctor, dx]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-doctor-missing-docs-unnamed.md
  Leaves live only under a story. id is the filename stem: bug-doctor-missing-docs-unnamed.
  CLI `arggon create bug doctor-missing-docs-unnamed` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# arggon doctor reports docs.missing as a bare count with no paths, so a missing generated doc cannot be located

## Context

Reported problem: arggon doctor reports docs.missing as a bare count with no paths, so a missing generated doc cannot be located.

## Acceptance

- [ ] doctor --json names every missing generated doc path in an additive array and keeps the bare count
- [ ] A test pins that a missing generated doc appears in that array with its path
- [ ] ArggonManager/docs/json-output.md documents the additive field in the same PR

## Notes

### 2026-12-20 @arggon-delivery-lead
Context. Found by the first compliance sweep (`task-spike-friction-trigger-compliance`) as DOCTOR_MISSING_UNNAMED, left unfiled there, confirmed still present by the second sweep.
- `cli/src/doctor.ts:1225` increments `missing` and continues without recording the destination path; no `missingDocs` array exists in the output.
- Effect: a doctor report can say how many generated docs are missing but not which, so the reader cannot fix them from the report.
