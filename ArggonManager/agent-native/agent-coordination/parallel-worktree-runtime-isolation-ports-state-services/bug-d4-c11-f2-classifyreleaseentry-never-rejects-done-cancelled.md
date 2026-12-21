---
type: bug
status: todo
id: bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
title: "`classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item (d4 review finding c11-f2)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-destructive]
created: "2026-12-21"
updated: "2026-12-21"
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

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c11-f2` in its body
