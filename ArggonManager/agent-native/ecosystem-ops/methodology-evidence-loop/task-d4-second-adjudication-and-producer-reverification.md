---
type: task
status: in_progress
id: task-d4-second-adjudication-and-producer-reverification
title: "Second adjudication of the 17 d4 defect findings and re-verification of PR #918 on the configured models"
assignee: arggon-delivery-lead
branch: feat/task-d4-second-adjudication-and-producer-reverification
parent: methodology-evidence-loop
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T18:08:26.093Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-d4-second-adjudication-and-producer-reverification
---
## Context

Ordered by the product manager on 2026-12-21 after the model finding: 24 child sessions of Stage 4 ran on `opencode-go` models under the lead's `model` override, among them the makers of PRs #909 to #914, #918, #919, #921 and #922 and the five adjudicators of the d4 findings. The owner's agent definitions are the constraint. Two bounded re-checks follow, nothing else is redone, and both wait until the re-registered ablation pilot has finished, because that pilot runs alone.

The first re-check re-adjudicates the 17 d4 findings classed as defects (9 in first-pass-approved items, 8 in multi-round items; 8 in kernel code under `lib/src`, 2 in CLI code, 7 in test-harness scripts under `smoke/`). The second re-verifies PR #918 (`task-friction-machine-producer`), which is unmerged and parked at its T1 human gate.

## Acceptance

- [ ] The 17 findings classed as defects in the first d4 adjudication are each settled a second time, one at a time, by an execution on merged `main`, by a worker on its agent definition's model, and recorded beside the first as `confirmed again`, `refuted` or `not-checkable`, with the evidence
- [ ] Every follow-up item the second adjudication refutes is cancelled with the reason in a comment; the others are left as they are
- [x] PR #918 is re-verified at its head by a worker on its agent definition's model: the item's gates, the acceptance probes and a reading of the diff against the review bar, recorded as a dated comment on `task-friction-machine-producer` with its evidence blocks, or followed by a fix round and a verdict bound to the new head
- [ ] The before-and-after counts are recorded on this item, and the second reports are filed beside the first in the d4 lab record
