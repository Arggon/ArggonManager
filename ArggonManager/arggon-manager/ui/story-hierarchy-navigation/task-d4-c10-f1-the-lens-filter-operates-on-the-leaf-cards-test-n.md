---
type: task
status: todo
id: task-d4-c10-f1-the-lens-filter-operates-on-the-leaf-cards-test-n
title: "The \"lens/filter operates on the leaf cards\" test never applies a lens or filter or inspects filtered cards (d4 review finding c10-f1)"
parent: story-hierarchy-navigation
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 10, item `task-columns-view-shows-only-task-and-bug-leaves`, group E, landing `41aca76a9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: The "lens/filter operates on the leaf cards" test never applies a lens or filter or inspects filtered cards
command: sed -n '3347,3367p' cli/src/board.test.ts
expected: a test that exercises lens/filter application and inspects filtered cards for hidden types
observed:
test only asserts lens chips render, BOARD_ITEMS contains all six types, and `boardTreeDisplay(BOARD_ITEMS, visibleIds)` is referenced; no filter application or card inspection
exit: 0
does NOT prove: that filtering is broken; only that this unit test does not pin the behavior
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c10-f1` in its body
