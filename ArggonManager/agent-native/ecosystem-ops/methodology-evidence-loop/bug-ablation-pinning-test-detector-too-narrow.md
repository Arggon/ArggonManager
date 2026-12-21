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

- [x] The detector accepts a cancelled subject literal in any assertion that compares a string, including `toBe`, `toEqual`, `toStrictEqual` and `toMatch`, and a `status: "cancelled"` property in the call under test
- [x] A unit test feeds the nine kept pilot diffs' added test text and returns true for each, and false for a touched test with no cancelled assertion
- [x] The spec's grader 3 section lists the shapes the detector accepts

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the detector sees the shapes all nine makers wrote; the kept pilot re-grades from one check of three to two)
reviewed: bfd2dc2a62fbd4a14cd5cc3312ce2ac5666d7f62
impact class: not applicable. Test harness under `smoke/`, one fixture and the wording of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-replica.test.ts smoke/ablation-run.test.ts smoke/ablation-graders.test.ts` in the item worktree
expected: the reviewed head, an empty status, 111 tests passing
observed: `f2ba0944933b7b55631e9c58e112fc46ec45d97b` before the merge and tick commits, status empty, `Test Files 5 passed (5)`, `Tests 111 passed (111)`
exit: 0
does NOT prove: a live maker run; none was started in this item

### the kept pilot re-grades model-free
command: `npx tsx smoke/ablation-reaudit.ts --regrade-t1 /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica --rubric-json /tmp/opencode/s9-pilot-20261221T052327Z/out/sensitivity/grader3-rubric.json`
expected: the pinning-test check passes on every kept run
observed: nine lines `rubric 0.333 -> 0.667 (passed 2/3)`, then `re-grade over 9 run(s): 9 run(s) whose check ii now passes; checks i/iii read the pilot's recorded fix`
exit: 0
does NOT prove: the first check. The pilot recorded it failing on all nine runs and the re-grade does not re-run that probe; `task-d6-grader3-probe-re-run-kept-tips` re-runs it before any new pilot

- the shapes, from the nine kept diffs: all nine makers asserted the cancelled subject with `toBe` and called the flip with `status: "cancelled"`; nine matched an object containing the literal; none wrote the three shapes the old detector accepted.
- the red run is the maker's report, not reproduced: five tests failing on the old detector, among them the fixture test over the nine kept diffs' added test text.
- consequence on the record: the first pilot's labelled sensitivity reading holds. Every maker fixed T1 with a pinning test; the instrument could not see it.
- the maker's remark that the pilot's probe graded base source is unconfirmed: the lead found no line in the kept evidence for it, and a kept replica holds the maker's branch at its tip beside the detached base. It is the question the follow-up task settles, not a filed defect.
- acceptance: rows 1 to 3 met; three flips.
