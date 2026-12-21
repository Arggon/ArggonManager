---
type: task
status: todo
id: task-d4-c06-f1-the-header-asserts-every-item-file-writer-takes-t
title: "the header asserts every item-file writer takes the same lock, but only comment is exercised. (d4 review finding c06-f1)"
parent: story-self-improvement
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 06, item `bug-native-comment-lost-update`, group E, landing `32c487a1f`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the header asserts every item-file writer takes the same lock, but only comment is exercised.
command: sed -n '6,12p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: header text claims all writers take the same lock
observed:
6: Native-path analysis: `runComment` serializes same-item writers with
7:   `withItemLock(item.filePath)` (bug-comment-race-no-lock) and writes
8:   atomically with `writeFileAtomic` (bug-comment-torn-read). Every other
9:   item-file writer (`runUpdate`, `start` via `runUpdate`) takes the same
10:  item lock, so a concurrent writer can never observe a stale body and
11:  overwrite a comment.
exit: 0
does NOT prove: that the claim about other writers is false; only that the test does not exercise them
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c06-f1` in its body
