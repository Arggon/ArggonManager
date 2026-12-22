---
type: bug
status: in_progress
id: bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect
title: "`reviewerEditDenyRule` pairs an action with `effect: deny` but never verifies the rule's resource covers all files. (d4 review finding c01-f1)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:10:54.113Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 01, item `bug-wave-probe-file-check-model-dependent`, group E, landing `4ef31c785`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: `reviewerEditDenyRule` pairs an action with `effect: deny` but never verifies the rule's resource covers all files.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c01/probe.mts`
expected: a scoped deny (`resource: 'docs/**'`) returns `false`.
observed:
`scoped deny returns: true`; `universal deny returns: true`.
exit: 0
does NOT prove: that any shipped template uses a scoped resource; the shipped template uses `'*'`.
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c01-f1` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c01-f1 confirmed again
claim: `reviewerEditDenyRule` accepts a scoped deny (e.g. `resource: 'docs/**'`) because it never checks the rule's resource.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-wave.mts` (imports `reviewerEditDenyRule` from `smoke/opencode-wave.ts`; feeds a `permissions:` block with `- action: edit` / `resource: docs/**` / `effect: deny`, the same block with `resource: '*'`, and a `resource: docs/**` + `effect: allow` control)
expected: if the claim is true, the scoped deny reads as a deny (`true`), indistinguishable from the universal deny; the allow control reads `false`.
observed: `scoped deny (docs/**) -> true` / `universal deny ('*')  -> true` / `scoped allow control  -> false`
exit: 0
does NOT prove: that any shipped template uses a scoped resource (the shipped reviewer template uses `resource: "*"`); only that the structural check cannot tell a scoped deny from a universal one.
