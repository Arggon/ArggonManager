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

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c07-f4` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c07-f4 confirmed again
claim: the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip.
command: `sed -n '629,632p' lib/src/update.ts && TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"`
expected: if the claim is true, the guard condition contains `item.branch` as a required term, and the repo's own test shows the flip succeeding with gh never called when no branch is recorded.
observed: `630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined` — vitest: `Tests 5 passed`, including "allows the flip when the item has no branch and does not call gh" (asserts `expect(execGh).not.toHaveBeenCalled()`).
exit: 0
does NOT prove: that a branchless done flip is always wrong; the record scopes the guard to branched items by design (`update.ts:51`: "and its `branch` is set"). Classified on the behavior: no branch → no PR check. Real callers: any claimed leaf without a worktree branch flipped to done.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (done-flip PR guard now matches a branchless leaf by item id; tests and doc statement travel with it)
reviewed: 877d3c7a150e77cd26ec3e0c755aef09a8db712f
impact class: Behavioral (ADR 0016) — `ArggonManager/docs/agents.md` states the done-flip guard now covers a branch or the item id; agents must re-learn that a branchless leaf's done flip also consults open PRs. `npm run workflow:check` and `npm run context:report -- --strict` pass; no generated skill copy carries the changed sentence.
risk triage: `risk-security` — T1 human gate. PR #938 is open and approved by the lead; it stops at the human gate awaiting the owner's acceptance and an authenticated GitHub review before merge.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the guard tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch && TMPDIR=/tmp/opencode/arggon-d4-c07-f4-lead ./node_modules/.bin/vitest run cli/src/update.test.ts cli/src/issue-roundtrip.test.ts`
expected: all update and issue-roundtrip tests pass
observed: `Test Files  2 passed (2)`, `Tests  31 passed (31)`
exit: 0
does NOT prove: remote CI status or the live `gh` path

### Red: branchless guard tests fail on pre-fix kernel
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-f4 ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"` (cwd worktree, lib/src/update.ts at HEAD)
expected: branchless refusal test fails; branchless allow test fails asserting gh was called
observed: `Tests 2 failed | 4 passed | 17 skipped (23)`; errors `expected [Function] to throw an error` and `expected "vi.fn()" to be called at least once`
exit: 1
does NOT prove: behavior of unrelated update tests

### Green: guard tests pass on fixed kernel
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-f4 ./node_modules/.bin/vitest run cli/src/update.test.ts` (cwd worktree)
expected: all update tests pass
observed: `Tests 23 passed (23)`; targeted guard `6 passed`; issue-roundtrip + context-report `32 passed`
exit: 0
does NOT prove: full test suite

### Gates
command: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npm run workflow:check`; `npm run context:report -- --strict` (cwd worktree)
expected: all exit 0
observed: validate `arggon validate: ok (0 warning(s), convention v5)`; lint/lint:structure/build/workflow:check/context:report exit 0 (`verdict: all bounds pass`); test:structure `5 passed; 0 failed`
exit: 0
does NOT prove: remote CI status

### Full npm test
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-f4 npm test` (cwd worktree)
expected: only known baseline tui pty failures
observed: `Test Files 1 failed | 188 passed (189)`; `Tests 4 failed | 4124 passed | 1 skipped (4129)`; failures only `cli/src/tui.test.ts` (4 pinned baseline names: pages with PgDn/End, PgDn split, repaints a tracker change, watcher that cannot open)
exit: 1
does NOT prove: full suite green; the 4 tui failures were not re-run on base this session, names match pinned baseline in `ArggonManager/docs/specs/spec-paired-ablation-harness-025.md`.

- read: `lib/src/update.ts` (`prOpenForItem` using `branchReferencesItem` when `item.branch` is unset; guard runs for every gated leaf when `execGh` is injected; `gh` failure degradation unchanged), the updated tests in `cli/src/update.test.ts` and `cli/src/issue-roundtrip.test.ts`, the one-sentence `docs/agents.md` update, the regenerated bundle, and the item-file tick diff (claim frontmatter plus two exact flips only).

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #938: verdict approve (done-flip PR guard now matches a branchless leaf by item id; tests and doc statement travel with it) bound to reviewed head 877d3c7a1; T1 (`risk-security`); CI green on the branch head.
- `lib/src/update.ts` guard runs for every leaf done flip; a leaf with no recorded branch matches its PR by item id; tests red on the base and green at the head.
