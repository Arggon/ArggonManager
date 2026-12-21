---
type: task
status: todo
id: task-d4-c10-o-columns-n-of-m-filter-count-total-counts-every-ite
title: "Columns' N of M/filter-count total counts every item in BOARD_ITEMS (all types) while columns render only task/bug cards, contradicting the README cla… (d4 review finding c10-o)"
parent: story-hierarchy-navigation
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 10, item `task-columns-view-shows-only-task-and-bug-leaves`, group E, landing `41aca76a9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: Columns' N of M/filter-count total counts every item in BOARD_ITEMS (all types) while columns render only task/bug cards, contradicting the README claim that the counter derives from the filtered leaf set
command: rg -n "Column counts and the \`N of M\` counter derive" cli/README.md && sed -n '3990,3996p' cli/src/board.ts
expected: README states the counter derives from the same filtered leaf set; code computes `total = BOARD_ITEMS.length` where BOARD_ITEMS is built from `sorted` (all items)
observed:
README line 14: "Column counts and the `N of M` counter derive from the same filtered set, so they always match what is rendered." board.ts:3992 `var total = BOARD_ITEMS.length;` and 3245 `const lensItems: BoardLensItem[] = sorted.map(...)` (all items); e2e/board.smoke.spec.ts:650-651 documents total as "the whole item universe (BOARD_ITEMS)"
exit: 0
does NOT prove: whether the whole-universe filter count is itself a UX defect; it only proves the README claim is false on main (column counts themselves match rendered cards)
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c10-o` in its body
