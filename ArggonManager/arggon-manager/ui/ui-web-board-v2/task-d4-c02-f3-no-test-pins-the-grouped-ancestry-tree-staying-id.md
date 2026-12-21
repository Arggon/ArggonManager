---
type: task
status: todo
id: task-d4-c02-f3-no-test-pins-the-grouped-ancestry-tree-staying-id
title: no test pins the grouped-ancestry tree staying id-sorted when it receives `sortByUpdated`-ordered input. (d4 review finding c02-f3)
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 02, item `task-board-columns-sort-cards-by-most-recently-modified`, group E, landing `8ca095279`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: no test pins the grouped-ancestry tree staying id-sorted when it receives `sortByUpdated`-ordered input.
command: `grep -n "treeEntries" /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts`
expected: no `treeEntries` test feeds `sortByUpdated`-ordered input.
observed:
the `treeEntries` tests use fixed id-ordered inputs only.
exit: 0
does NOT prove: that `treeEntries` re-sorts incorrectly; it does sort internally.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c02-f3` in its body
