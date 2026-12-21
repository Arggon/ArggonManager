---
type: task
status: in_progress
id: task-d6-grader3-probe-re-run-kept-tips
title: "Re-run grader 3's fixture probe against the nine kept pilot tips, model-free, and record what the first rubric check reads"
assignee: arggon-delivery-lead
branch: feat/task-d6-grader3-probe-re-run-kept-tips
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T16:11:48.623Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-d6-grader3-probe-re-run-kept-tips
---
## Context

Found while closing `bug-ablation-pinning-test-detector-too-narrow` (PR #924). The first pilot recorded rubric check i of T1 (the fixture flip's commit subject) failing on all nine runs. The model-free re-grade that #924 added shows check ii passing on all nine tips once the detector sees the shapes the makers wrote, so every kept tip carries a fix with a pinning test, yet the re-grade does not re-run the fixture probe: it reads the pilot's recorded result for check i. The maker of #924 reports, without a quoted line, that the pilot's probe graded the base CLI source because its branch resolution failed; the lead could not confirm that from the kept evidence, and a kept replica does hold the maker's branch at its tip beside the detached base.

This is a prerequisite of the re-registered pilot (`task-ablation-re-registration`): its rubric's first check must be decided against the maker's tip, or the pilot reads a broken grader as a failed task.

## Acceptance

- [ ] A model-free re-run of the T1 fixture probe against each of the nine kept tips (`/tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica/T1-t*/repo`) records, per run, the revision the probe graded and the subject it read
- [ ] Check i reads the cancelled subject on every tip that carries the fix, or a `bug` is filed naming the probe defect with the evidence line that shows it
- [ ] The result is recorded on this item and on `task-ablation-re-registration` before that item's first run
