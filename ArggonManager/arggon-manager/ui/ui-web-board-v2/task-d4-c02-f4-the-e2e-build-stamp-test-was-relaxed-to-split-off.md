---
type: task
status: todo
id: task-d4-c02-f4-the-e2e-build-stamp-test-was-relaxed-to-split-off
title: "the e2e build-stamp test was relaxed to split off the friction badge, adding scope unrelated to column sorting. (d4 review finding c02-f4)"
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 02, item `task-board-columns-sort-cards-by-most-recently-modified`, group E, landing `8ca095279`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **scope**.

The adjudicator's evidence, verbatim:

```
claim: the e2e build-stamp test was relaxed to split off the friction badge, adding scope unrelated to column sorting.
command: `git show b4cad27a3 -- e2e/board.smoke.spec.ts`
expected: the columns-sort commit touches the build-stamp assertion and splits on `" · "`.
observed:
the diff adds the friction-badge comment and `expect(await drawerStamp.textContent()).toBe(stamped.split(" · ")[0])`.
exit: 0
does NOT prove: that the relaxation is incorrect; only that it rode along in an unrelated commit.
```

## Acceptance

- [ ] The change that rode along is either justified on the item it belonged to or reverted in its own pull request
- [ ] The pull request names this item and the d4 finding `c02-f4` in its body
