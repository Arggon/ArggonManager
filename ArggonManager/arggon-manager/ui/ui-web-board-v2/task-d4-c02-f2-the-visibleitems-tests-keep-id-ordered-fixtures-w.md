---
type: task
status: todo
id: task-d4-c02-f2-the-visibleitems-tests-keep-id-ordered-fixtures-w
title: "the `visibleItems` tests keep id-ordered fixtures without `updated`, so they pass through the id tie-break rather than pinning updated-then-id. (d4 review finding c02-f2)"
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 02, item `task-board-columns-sort-cards-by-most-recently-modified`, group E, landing `8ca095279`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the `visibleItems` tests keep id-ordered fixtures without `updated`, so they pass through the id tie-break rather than pinning updated-then-id.
command: `sed -n '198,205p' /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts`
expected: the fixture items have no `updated` field.
observed:
the `substring filtering` items are `bug-beta`, `task-alpha`, `story-gamma` with no `updated`, and the expected order is id-derived.
exit: 0
does NOT prove: that `visibleItems` is wrong; only that the recency order is unpinned.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c02-f2` in its body
