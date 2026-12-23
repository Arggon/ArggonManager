---
type: bug
status: in_progress
id: bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or
title: "update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole. (d4 review finding c07-o)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or
parent: story-tracker-hygiene
labels: [review, d4, risk-security]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:10:32.323Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 07, item `bug-auto-merge-armed-not-merged`, group E, landing `4319aaf56`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole.
command: sed -n '624,637p' /home/arggondev/Projects/ArggonManager/lib/src/update.ts
expected: prGuard is null when execGh is undefined or prOpenForBranch returns null on catch
observed:
629: const prGuard =
630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined
631:     ? prOpenForBranch(item.branch, opts.cwd, opts.execGh)
632:     : null;
633: if (prGuard?.open) { throw ... }
634: // prOpenForBranch returns null on catch (gh error/unauth/unavailable)
exit: 0
does NOT prove: that the acceptance-checklist gate also fails; it only shows the PR guard is bypassed on unknown PR state
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c07-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c07-o confirmed again
claim: update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-prguard.mts && TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"` (probe calls the repo's `prOpenForBranch` against a git fixture with a GitHub origin: gh simulated with exit 3 / no-match JSON / open-PR JSON)
expected: if the claim is true, a gh failure returns null (the guard passes) and the flip succeeds; a gh that answers with an open PR is the control that blocks.
observed: `gh fails (exit 3) -> null`; `gh answers, open PR -> {"open":true,"reason":"an open PR (#731, ...) still targets branch 'feat/task-x' ..."}`; vitest: `Tests 5 passed` including "allows the flip when gh fails (graceful degradation)", "allows the flip when execGh is not injected (graceful degradation)" and "refuses the flip when an open PR targets the item's branch".
exit: 0
does NOT prove: that the acceptance-checklist gate fails open too — it still applies (the refusal paths are separate, `lib/src/update.ts:586-622`). The record shows the degradation as intended (`update.ts:54-58` and the test header at `cli/src/update.test.ts:279-283`); classified on the behavior: a done flip proceeds while PR state is unknown. Real callers: `arggon update <id> --status done` (and its MCP/native equivalents) on a machine without gh/auth, or with execGh not injected.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (done-flip PR guard fails closed on unknown GitHub PR state; done surfaces wire execGh, non-GitHub origins stay allowed)
reviewed: 4853f470c3f4c874cb99b0ac10a1fb727e13ab3b
risk triage: `risk-security` — T1 human gate. PR #941 is open and approved by the lead; it stops at the human gate awaiting the owner's acceptance and an authenticated GitHub review before merge.
Note: PR #938 (`bug-d4-c07-f4`, also `risk-security`, parked at the same gate) edits the same guard in `lib/src/update.ts` on current main; both are open and need a rebase when the first one lands.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the guard tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or && TMPDIR=/tmp/opencode/arggon-d4-c07-o-lead ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"`
expected: all seven guard tests pass
observed: `Tests  7 passed | 17 skipped (24)`
exit: 0
does NOT prove: a live authenticated `gh` query (gh mocked) or non-GitHub production wiring

### red — new refusal tests fail on pre-fix kernel
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-o ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or`, tests edited, kernel pre-fix)
expected: omitted execGh, gh failure, and unparseable gh output tests fail because old code allows the flip
observed: `Tests  3 failed | 4 passed | 17 skipped (24)`; all three `expected [Function] to throw an error` at `cli/src/update.test.ts:372`, `:436`, `:452`
exit: 1
does NOT prove: TUI/board/native wiring or non-GitHub behavior

### green — guard tests at committed head
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-o ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or`)
expected: all 7 guard tests pass
observed: `Test Files  1 passed (1)`; `Tests  7 passed | 17 skipped (24)`
exit: 0
does NOT prove: a live authenticated GitHub gh query (gh mocked)

### gate — validate, build, lint, structure, check:plugin
command: `npm run arggon -- validate && npm run build && npm run lint && npm run lint:structure && npm run test:structure && npm run check:plugin` (cwd worktree)
expected: all green; bundle matches source
observed: `arggon validate: ok (0 warning(s), convention v5)`; `build:plugin — 52 modules inlined, 610608 bytes`; eslint clean; ast-grep scan clean; `test result: ok. 5 passed; 0 failed`; `check:plugin` exit 0 after commit (`git diff --exit-code` clean)
exit: 0
does NOT prove: runtime behavior or plugin behavior inside OpenCode

### gate — full npm test
command: `TMPDIR=/tmp/opencode/arggon-d4-c07-o npm test` (cwd worktree)
expected: green apart from known local TUI pty failures
observed: `Test Files  2 failed | 187 passed (189)`; `Tests  6 failed | 4123 passed | 1 skipped (4130)`; 4 tui failures match `smoke/fixtures/paired-ablation/baseline-tui-failures.txt`; 3 `cli/src/prose-format.test.ts` 30s timeouts (reran alone: `3 failed | 4 passed` in 161.22s; item tree excluded; no prose docs touched)
exit: 1
does NOT prove: prose-format timeouts are pre-existing on base (no base comparison run)

- read: `lib/src/update.ts` (`prOpenForBranch` returns `open`/`none`/`unknown`; `detectRepo` separates non-GitHub origins as known `none`; the guard refuses `unknown` with an actionable `gh auth status` remedy), the `execGh` wiring in `cli/src/board-serve.ts`, `cli/src/tui.ts` and `opencode/plugins/arggon/index.ts` (CLI and MCP already injected it), the regenerated bundle, the tests (omitted execGh, gh error, unparseable output, non-GitHub control), and the item-file tick diff (claim frontmatter plus two exact flips only after the blank-line cleanup in `4853f470c`).

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #941: verdict approve (done-flip PR guard fails closed on unknown GitHub PR state; done surfaces wire execGh, non-GitHub origins stay allowed) bound to reviewed head 4853f470c; T1 (`risk-security`); CI green on the branch head.
- `lib/src/update.ts`: the done-flip guard fails closed on unknown PR state; tests red on the base and green at the head.
