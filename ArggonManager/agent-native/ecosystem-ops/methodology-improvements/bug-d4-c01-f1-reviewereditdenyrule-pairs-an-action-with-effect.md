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

### 2026-12-22 @arggon-delivery-lead
verdict: approve (the reviewer edit-deny probe now requires a universal deny resource; scoped and resource-less denies are rejected)
reviewed: 217858a04cfe2b3a60288a0bfa877ab67f598df9
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the wave suite passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npx vitest run smoke/opencode-wave.test.ts`
expected: all wave tests pass
observed: `Tests  28 passed (28)`
exit: 0
does NOT prove: runtime permission enforcement beyond the structural predicate

### Red: scoped deny and missing-resource deny were accepted
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npx vitest run smoke/opencode-wave.test.ts`
expected: both new tests fail on old behavior
observed: `Test Files 1 failed (1)` / `Tests 2 failed | 26 passed (28)`
exit: 1
does NOT prove: any runtime/template uses a scoped deny

### Green: universal resource required and existing rules still pass
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npx vitest run smoke/opencode-wave.test.ts`
expected: all 28 tests pass
observed: `Test Files 1 passed (1)` / `Tests 28 passed (28)`
exit: 0
does NOT prove: runtime permission enforcement beyond structural predicate

### Gates: validate, lint, structure checks, build pass
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npm run arggon -- validate && npm run lint && npm run lint:structure && npm run test:structure && npm run build`
expected: all commands exit 0
observed: `arggon validate: ok (0 warning(s), convention v5)`; lint/lint:structure silent; `test result: ok. 5 passed; 0 failed;`; `build:plugin — 52 modules inlined, 609539 bytes -> opencode/plugins/arggon/index.bundle.ts`
exit: 0
does NOT prove: `npm test` suite

### Full test suite: exit 1 from load timeouts and known tui baseline
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npm test`
expected: all tests pass, or only known baseline failures
observed: `Test Files 4 failed | 185 passed (189)` / `Tests 9 failed | 4120 passed | 1 skipped (4130)` (headless 1 timeout, pack 1 timeout, prose 3 timeouts, tui 4 baseline); earlier pre-build run `Tests 5 failed | 4119 passed | 6 skipped (4130)`
exit: 1
does NOT prove: regression from this diff (only `smoke/opencode-wave.ts` + test + item differ)

### Targeted reruns: timeout files pass; tui matches known baseline
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect && npx vitest run cli/src/headless-ci.test.ts cli/src/prose-format.test.ts && npx vitest run cli/src/pack-contents.test.ts && npx vitest run cli/src/tui.test.ts`
expected: first two groups pass; tui shows the 4 baseline failures
observed: headless+prose `2 passed (2)` / `14 passed (14)`; pack `1 passed (1)` / `6 passed (6)`; tui `4 failed | 156 passed (160)`, names match `smoke/fixtures/paired-ablation/baseline-tui-failures.txt`; `git diff origin/main -- cli/src/tui.test.ts cli/src/tui.ts` empty
exit: 0 then 0 then 1
does NOT prove: full-suite runtime stability under parallel load

- read: `reviewerEditDenyRule` tracks `ruleUniversalResource` from `resource: "*"`/`'*'` and resets it per rule; tests cover scoped deny, resource-less deny, universal deny, and the shipped template; item-file tick diff has claim frontmatter plus two exact flips only.
