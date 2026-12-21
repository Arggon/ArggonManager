---
type: bug
status: todo
id: bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
title: "On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record (d4 review finding c11-f3)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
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

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c11-f3` in its body
