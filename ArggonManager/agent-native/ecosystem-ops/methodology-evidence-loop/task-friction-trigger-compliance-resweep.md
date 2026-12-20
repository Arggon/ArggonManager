---
type: task
status: in_progress
id: task-friction-trigger-compliance-resweep
title: "Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators"
assignee: arggon-delivery-lead
branch: feat/task-friction-trigger-compliance-resweep
parent: methodology-evidence-loop
labels: [friction, telemetry, methodology]
created: "2026-12-20"
updated: "2026-12-20"
claimed_at: "2026-12-20T19:55:12.066Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-friction-trigger-compliance-resweep
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-friction-trigger-compliance-resweep.md
  Leaves live only under a story. id is the filename stem: task-friction-trigger-compliance-resweep.
  CLI `arggon create task friction-trigger-compliance-resweep` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators

## Context

Requested work: Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators.

## Acceptance

- [x] Numbers with denominators are recorded on this item: checkouts swept, repos swept, per-file triggerPresent and triggerVersion, friction-log records found, adopter-attributable records
- [x] The pre-registered decision rule recorded on task-spike-friction-trigger-compliance is applied and the verdict is recorded as NEVER-SEEN, SEEN-AND-IGNORED or NULL
- [x] The rerunnable sweep commands are recorded on this item or in ArggonManager/docs/labs/telemetry-mining.md
- [x] The two defects the first sweep left unfiled (TEST_NOT_HERMETIC in cli/src/friction.test.ts and the DOCTOR_ one) are each confirmed already filed or fixed, or filed as bugs under story methodology-evidence-loop
- [x] If the verdict is NULL or NEVER-SEEN, a decide: brief for decision d1 is written on this item: retire the prose trigger from the generated agent files versus install a machine producer into the local friction log, with 2-3 options, consequences, a recommendation, the strongest argument against it, and a default with an absolute date

## Notes
