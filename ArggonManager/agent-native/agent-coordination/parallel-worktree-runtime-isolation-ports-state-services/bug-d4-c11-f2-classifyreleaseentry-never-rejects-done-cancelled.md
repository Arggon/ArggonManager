---
type: bug
status: in_progress
id: bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
title: "`classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item (d4 review finding c11-f2)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-destructive]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:43:10.453Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
---

## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item
command: npx tsx /tmp/opencode/arggon-stage4/adj/c11-f2/probe2.mts
expected: a done item with a live worktree is not releasable (terminal items must use --prune)
observed:
{"status":"done","releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}
exit: 0
does NOT prove: that any real run hit this; only that the classifier permits it
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c11-f2` in its body

### 2026-12-21 @arggon-delivery-lead

second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c11-f2 confirmed again

claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-cleanup-classify.mts` (calls the repo's `classifyReleaseEntry` on a done item with a live worktree and an unmerged branch, then the repo's `classifyCleanupEntry` on the same item through prune's gates)
expected: if the claim is true, the release entry is releasable with a branch-deleting action; the same item through prune is refused by the merge gate.
observed: `release(done, unmerged): {"status":"done",...,"releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}` — `prune(done, unmerged): {"releasable":false,"reason":"branch 'feat/task-alpha' is not fully merged into 'main'","action":null}`
exit: 0
does NOT prove: that a real run has done this; the release path has no terminal-status gate from CLI wiring down to the classifier (`releaseClaimedWorktree`, `cli/src/cleanup.ts:617-680`, checks only existence/claim/liveness), so a real caller is `arggon cleanup --release <done-id>` (or native `cleanup({release})`) on a done item that still carries a worktree record. Note the type doc itself (`lib/src/cleanup.ts:655-656`) says "A terminal item is therefore NOT this path: its remedy is `--prune`" — the code does not enforce that sentence.
