---
type: task
status: todo
id: task-d4-c10-f2-the-tree-test-slices-from-data-id-init-a-to-the-e
title: "The tree test slices from data-id=\"init-a\" to the end and only asserts descendants occur somewhere afterward (d4 review finding c10-f2)"
parent: story-hierarchy-navigation
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 10, item `task-columns-view-shows-only-task-and-bug-leaves`, group E, landing `41aca76a9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: The tree test slices from data-id="init-a" to the end and only asserts descendants occur somewhere afterward
command: sed -n '3315,3329p' cli/src/board.test.ts
expected: assertions verifying epic under initiative, story under epic, leaves under story (nesting order)
observed:
`const initNode = tree.slice(tree.indexOf('data-id="init-a"'));` then `.toContain('data-id="epic-a"')` etc.; no positional/order checks
exit: 0
does NOT prove: that nesting is wrong on main; only that the test does not verify it
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c10-f2` in its body
