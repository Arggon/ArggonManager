---
type: task
status: todo
id: task-d4-c02-f1-readme-lines-455-476-still-describe-priority-sort
title: "README lines 455/476 still describe `priority` sort as only the ADR 0009 tier, omitting the recency tie-break. (d4 review finding c02-f1)"
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 02, item `task-board-columns-sort-cards-by-most-recently-modified`, group E, landing `8ca095279`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: README lines 455/476 still describe `priority` sort as only the ADR 0009 tier, omitting the recency tie-break.
command: `grep -n "ADR 0009 tier" /home/arggondev/Projects/ArggonManager/README.md`
expected: the `priority` sort is documented as `ADR 0009 tier` with no recency mention.
observed:
line 489 — `priority (ADR 0009 tier)`; line 468 also describes `priority` tier only.
exit: 0
does NOT prove: that any other doc is stale; only the README line checked.
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c02-f1` in its body
