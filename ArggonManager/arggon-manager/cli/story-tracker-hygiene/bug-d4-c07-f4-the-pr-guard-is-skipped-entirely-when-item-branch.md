---
type: bug
status: in_progress
id: bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch
title: "the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip. (d4 review finding c07-f4)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch
parent: story-tracker-hygiene
labels: [review, d4, risk-security]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:43:03.378Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch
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

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c07-f4 confirmed again
claim: the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip.
command: `sed -n '629,632p' lib/src/update.ts && TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"`
expected: if the claim is true, the guard condition contains `item.branch` as a required term, and the repo's own test shows the flip succeeding with gh never called when no branch is recorded.
observed: `630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined` — vitest: `Tests 5 passed`, including "allows the flip when the item has no branch and does not call gh" (asserts `expect(execGh).not.toHaveBeenCalled()`).
exit: 0
does NOT prove: that a branchless done flip is always wrong; the record scopes the guard to branched items by design (`update.ts:51`: "and its `branch` is set"). Classified on the behavior: no branch → no PR check. Real callers: any claimed leaf without a worktree branch flipped to done.
