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
