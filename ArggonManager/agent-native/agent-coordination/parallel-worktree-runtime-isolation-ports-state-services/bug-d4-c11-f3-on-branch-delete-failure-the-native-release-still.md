---
type: bug
status: in_progress
id: bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
title: "On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record (d4 review finding c11-f3)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:10:39.881Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record
command: sed -n '742,768p' cli/src/cleanup.ts && sed -n '5579,5628p' opencode/plugins/arggon/index.ts
expected: both surfaces handle branch-delete failure identically
observed:
CLI wraps deleteBranchForce inside the outer try (throws -> catch at 768, no record clear); native wraps it in its own try/catch (5580-5597) and continues to clear/commit the record with `leftoverBranch`
exit: 0
does NOT prove: which behavior is correct; only that they differ
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c11-f3` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c11-f3 confirmed again
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-release-cli.mts && sed -n '5579,5598p' opencode/plugins/arggon/index.ts && sed -n '5599,5615p' opencode/plugins/arggon/index.ts` (probe: real git fixture — tracker, live worktree on `feat/rate-limit`, item recording it — runs the CLI's `runCleanup({release})` with only `deleteBranchForce` stubbed to throw)
expected: if the claim is true, the CLI release reports the branch failure and the item keeps `worktree_path`; the native code contains the same failure in its own catch and continues to clear the record.
observed: CLI: `result.failures: ["task-rate-limit: branch -D refused (probe)"]`, release action `failed`, `release.commit: undefined`, `record still has worktree_path: true`, `branch still exists: true` (worktree itself was removed). Native (quoted): 5580-5598 wraps `git.deleteBranchForce` in its own try/catch pushing `{action:"failed", error, leftoverBranch}` with no early return, then 5599-5623 continues into `stale || recordHome` → `kernel.updateOperation({worktreePath: "", ...})` + `commitTrackerMutation` — the record is cleared and committed after the same failure.
exit: 0
does NOT prove: which behavior is preferable (the CLI prune arm deliberately contains the same failure and clears the record, `cli/src/cleanup.ts:454-484`, commenting "a failed branch delete does not make the record useful again") — only that the two release surfaces diverge on the identical failure.
