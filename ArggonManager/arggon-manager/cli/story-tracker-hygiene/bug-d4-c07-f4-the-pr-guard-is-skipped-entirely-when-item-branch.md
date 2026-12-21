---
type: bug
status: todo
id: bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch
title: "the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip. (d4 review finding c07-f4)"
parent: story-tracker-hygiene
labels: [review, d4, risk-security]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 07, item `bug-auto-merge-armed-not-merged`, group E, landing `4319aaf56`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip.
command: sed -n '629,632p' /home/arggondev/Projects/ArggonManager/lib/src/update.ts
expected: condition includes item.branch (truthy) as a gating term
observed:
630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined
exit: 0
does NOT prove: that a done flip without a branch is always wrong; only that the guard does not apply in that case  ## Case counts case 04: confirmed=3, refuted=0, not-checkable=0 case 05: confirmed=2, refuted=1, not-checkable=0 case 06: confirmed=5, refuted=0, not-checkable=0 case 07: confirmed=4, refuted=1, not-checkable=0  ?? .archify/ ?? .arggon/ ?? .opencode/planboard/ nothing edited
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c07-f4` in its body
