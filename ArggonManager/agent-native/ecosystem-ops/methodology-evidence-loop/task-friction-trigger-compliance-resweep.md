---
type: task
status: todo
id: task-friction-trigger-compliance-resweep
title: "Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators"
parent: methodology-evidence-loop
labels: [friction, telemetry, methodology]
created: "2026-12-20"
updated: "2026-12-20"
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

- [ ] Numbers with denominators are recorded on this item: checkouts swept, repos swept, per-file triggerPresent and triggerVersion, friction-log records found, adopter-attributable records
- [ ] The pre-registered decision rule recorded on task-spike-friction-trigger-compliance is applied and the verdict is recorded as NEVER-SEEN, SEEN-AND-IGNORED or NULL
- [ ] The rerunnable sweep commands are recorded on this item or in ArggonManager/docs/labs/telemetry-mining.md
- [ ] The two defects the first sweep left unfiled (TEST_NOT_HERMETIC in cli/src/friction.test.ts and the DOCTOR_ one) are each confirmed already filed or fixed, or filed as bugs under story methodology-evidence-loop
- [ ] If the verdict is NULL or NEVER-SEEN, a decide: brief for decision d1 is written on this item: retire the prose trigger from the generated agent files versus install a machine producer into the local friction log, with 2-3 options, consequences, a recommendation, the strongest argument against it, and a default with an absolute date

## Notes

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s4) and risk triage at claim.

Goal: replicate the method of `task-spike-friction-trigger-compliance` and apply its pre-registered decision rule, read-only across the machine. The sweep is run by a read-only worker; the lead posts the numbers, the verdict and the sweep commands on this item.

Method: per-file `triggerPresent` and `triggerVersion` across checkouts, friction logs under the current user and any `ARGGON_STATE_DIR` or `XDG_STATE_HOME` override, a `git log --all --grep` and `-S "arggon friction"` sweep per repo, a tracked-file grep in sibling repos, `arggon doctor --json` per checkout as the first sweep did. No `arggon friction` call inside the sweep except as the first sweep did, counted separately.

Limits to state in the record: the first sweep ran under a different user home, so its per-user state paths and any file it read there may not be readable or may no longer exist.

Risk triage: no risk trigger, T0. The item writes nothing to any repo and prints or stores no secrets.
