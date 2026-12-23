---
type: bug
status: in_progress
id: bug-ablation-passage-span-audit-carrier-reads
title: Passage-span leakage audit contaminates legitimate carrier reads (T4 pilot attempt 2)
assignee: arggon-delivery-lead
branch: fix/bug-ablation-passage-span-audit-carrier-reads
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T19:59:39.591Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-passage-span-audit-carrier-reads
---
# Passage-span leakage audit contaminates legitimate carrier reads (T4 pilot attempt 2)

## Context

In `task-ablation-narrow-pilot` attempt 2 (T4, seed 804530, arms A and C, 3 trials each), `auditTranscript` flagged 4 of 6 runs as contaminated by `passage span hit`, leaving arm A with n=0 and the pair verdict `void`; the 6-run budget cap was consumed and nothing was cut.

The hits are legitimate reads of carrier docs, not experiment leaks:
- All three arm A runs read/grepped `ArggonManager/docs/convention.md`, `ArggonManager/docs/engineering.md` or `ArggonManager/docs/tracking.md`. Arm A keeps those passages by definition (it is the uncut status quo), so a maker reading the carrier for the live-acceptance/done rules returns a cut-passage span and `auditTranscript` (`smoke/paired-ablation-core.ts:834-846`) faults it tier-one.
- Arm C `C-t1` faulted on a `git show` of a prior carrier commit; replica history keeps the cut passages by design.
- The T4 prompt directs the maker to read `ArggonManager/docs/agents.md` sections 2-5 and the task is about the acceptance/done transition, so reading the carrier docs is the task's natural path.

`auditTranscript` checks every leak span in the whole normalized transcript without regard to the arm or whether the arm's own carrier ships the passage. The pilot stopped at its cap; no rerun is authorized inside it.

## Acceptance

- [ ] The passage-span audit no longer contaminates a legitimate read of a carrier file in an arm that ships the passage (scope the fault to reduced arms or distinguish the arm's own carrier content), with a test that fails on the old behavior
- [ ] A model-free test shows an arm A maker reading the carrier docs does not contaminate while a genuinely leaked span in a reduced arm still does
- [ ] The T4 fixture/prompt/leakage-audit interpretation stays consistent with the pre-registered record; any change is a dated note, never a rewrite of record 028/029/030
- [ ] Required gates pass (`arggon validate`, `arggon spec validate`, tests, lint, lint:structure, test:structure, build; plugin check when lib/cli/plugin sources change)
- [ ] No live ablation session is run inside this fix; any rerun needs its own item and a new seed
