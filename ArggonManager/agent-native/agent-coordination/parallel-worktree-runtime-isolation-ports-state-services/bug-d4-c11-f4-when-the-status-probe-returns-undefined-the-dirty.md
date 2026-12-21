---
type: bug
status: todo
id: bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty
title: "When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal (d4 review finding c11-f4)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal
command: sed -n '1072,1117p' lib/src/cleanup.ts && sed -n '703,721p' cli/src/cleanup.ts
expected: on an unanswered probe the release refuses (or restores) rather than stripping env before a possibly-failed removal
observed:
lib: `if (porcelain !== undefined) { ... blocking ... }` (gate skipped when undefined); CLI: `unlinkNodeModulesLink`/`unlinkWorktreeEnv` at 709-714 run before `removeWorktree` at 720, whose throw reaches catch at 768
exit: 0
does NOT prove: that a real probe failed in practice; only that the code path strips files on a failed removal
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c11-f4` in its body
