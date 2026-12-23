---
type: bug
status: in_progress
id: bug-ablation-t4-base-body-null-crash
title: Ablation block crashes in processMetrics when the task item is absent at the pinned base (T4)
assignee: arggon-delivery-lead
branch: fix/bug-ablation-t4-base-body-null-crash
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T18:06:58.789Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-t4-base-body-null-crash
---
# Ablation block crashes in processMetrics when the task item is absent at the pinned base (T4)

## Context

Pilot attempt 1 for `task-ablation-narrow-pilot` (seed 804529, command `--block --task T4 --arms A,C --trials 3 --reviewer off`) ran its first maker session (`C-t2`, replica `T4-t2-fc2d5633`) and then crashed before emitting a row or starting the second run:

`smoke:opencode:ablation FAILED — Cannot read properties of null (reading 'split')` (exit 1). The run log has only its header; no TSV row was written.

Root cause: the T4 fixture item `task-closeout-note-practice` is added in the replica setup commit and is absent at the pinned base commit `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`. `smoke/opencode-ablation.ts:623` reads `itemBaseBody = gitShowOrNull(audit.replicaDir, \`${base}:${itemRel}\`)`, which returns `null`. `ProcessMetricsInput.itemBaseBody` is typed `string | undefined` and `processMetrics` (`smoke/paired-ablation-core.ts:304`) guards only `=== undefined`; `selfVerificationStatus` then calls `addedLineSet(baseBody, ...)` which does `baseText.split("\n")` on `null` (`smoke/paired-ablation-core.ts:120`, called from line 173). T3 did not hit it because its item exists at the pinned base.

The fault is an instrument defect of the T4 registration (PR #976), not a result about any arm. The one maker session that ran is excluded and not scoreable; the remaining five runs were not started.

## Acceptance

- [ ] The process-metrics path for a fixture item absent at the pinned base (a newly added item like T4) no longer crashes; a test fails on the old null crash and passes after the fix
- [ ] A model-free test covers the T4 process-metrics path with the item absent at base, with the expected self-verification reading for a newly added item
- [ ] Required gates pass (`arggon validate`, `arggon spec validate`, tests, lint, lint:structure, test:structure, build; plugin check when lib/cli/plugin sources change)
- [ ] No live ablation session is run inside this fix; the pilot is rerun under `task-ablation-narrow-pilot`
