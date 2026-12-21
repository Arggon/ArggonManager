---
type: task
status: todo
id: task-d4-c10-f4-added-coverage-does-not-exercise-the-detail-drawe
title: Added coverage does not exercise the detail drawer for container types hidden from columns (d4 review finding c10-f4)
parent: story-hierarchy-navigation
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 10, item `task-columns-view-shows-only-task-and-bug-leaves`, group E, landing `41aca76a9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: Added coverage does not exercise the detail drawer for container types hidden from columns
command: grep -n "init-a\|epic-a\|story-a" cli/src/board.test.ts | grep -i "drawer\|detail"
expected: at least one drawer assertion for a hidden container type
observed:
no matches; drawer tests (describe at 1107/1525) contain no container-type ids
exit: 1
does NOT prove: that the drawer fails for containers; only that the requirement is unpinned
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c10-f4` in its body
