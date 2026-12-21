---
type: task
status: todo
id: task-d4-c10-f3-column-count-assertions-repeat-the-same-unscoped
title: "Column-count assertions repeat the same unscoped `<span class=\"count\">1</span>` substring three times (d4 review finding c10-f3)"
parent: story-hierarchy-navigation
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 10, item `task-columns-view-shows-only-task-and-bug-leaves`, group E, landing `41aca76a9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: Column-count assertions repeat the same unscoped `<span class="count">1</span>` substring three times
command: sed -n '3331,3345p' cli/src/board.test.ts
expected: scoped assertions distinguishing which column each count belongs to
observed:
three identical `expect(board).toContain('<span class="count">1</span>');` lines; aggregate caught only by the separate meta-counts line
exit: 0
does NOT prove: that counts are misplaced on main; only that the test cannot detect it
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c10-f3` in its body
