---
type: task
status: todo
id: task-d4-c02-o-sortbypriority-sortbynextrank-gained-a-recency-tie
title: "`sortByPriority`/`sortByNextRank` gained a recency tie-break, but the priority tests use `updated`-less fixtures and no test exercises `sortByNextRank… (d4 review finding c02-o)"
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 02, item `task-board-columns-sort-cards-by-most-recently-modified`, group E, landing `8ca095279`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: `sortByPriority`/`sortByNextRank` gained a recency tie-break, but the priority tests use `updated`-less fixtures and no test exercises `sortByNextRank` ties with differing dates.
command: `grep -n "updated:" /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts; sed -n '1024,1030p' /home/arggondev/Projects/ArggonManager/cli/src/tui.test.ts`
expected: the priority/next-rank fixtures contain no `updated` values.
observed:
only `sortByUpdated`/`visibleItems` tests use `updated`; the `SORT_SET` fixture and the priority test omit `updated`.
exit: 0
does NOT prove: that the implementation's recency tie-break is wrong; only that it is unpinned.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c02-o` in its body
