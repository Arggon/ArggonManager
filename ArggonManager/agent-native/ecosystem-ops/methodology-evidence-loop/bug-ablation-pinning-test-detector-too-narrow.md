---
type: bug
status: in_progress
id: bug-ablation-pinning-test-detector-too-narrow
title: "Paired-ablation harness: the pinning-test detector misses the assertion shape every pilot maker used, so a compliant run fails rubric check two"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-pinning-test-detector-too-narrow
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T15:00:57.528Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-pinning-test-detector-too-narrow
---
## Context

Requested work: Paired-ablation harness: the pinning-test detector misses the assertion shape every pilot maker used, so a compliant run fails rubric check two

`pinningTestCoversCancel` in `smoke/paired-ablation-core.ts` recognises three shapes: the item id in the test text, `--status cancelled`, and `toMatch`, `toContain`, `toEqual` or `includes` next to a cancelled literal. All nine makers of the first live exercise added a test to `cli/src/tracker-commit.test.ts` that asserts the cancelled subject, for example `expect(git(["log", "--format=%s", "-1"], dir)).toBe("chore(tasks): cancelled task-rate-limit")` and `runUpdate({ status: "cancelled", cascade: false })`; the detector returned false on all nine, so each compliant run would have scored 2 of 3.

## Acceptance

- [ ] The detector accepts a cancelled subject literal in any assertion that compares a string, including `toBe`, `toEqual`, `toStrictEqual` and `toMatch`, and a `status: "cancelled"` property in the call under test
- [ ] A unit test feeds the nine kept pilot diffs' added test text and returns true for each, and false for a touched test with no cancelled assertion
- [ ] The spec's grader 3 section lists the shapes the detector accepts
