---
type: bug
status: in_progress
id: bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb
title: "templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow (d4 review finding c13-f1)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:10:46.920Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow
command: node -e "const MAX=12*1024; const block=100; const budget=MAX-block-2; console.log('max possible contract =', budget + block + 3, 'MAX =', MAX);"
expected: max possible contract exceeds MAX by 1
observed:
max possible contract = 12289 MAX = 12288
exit: 0
does NOT prove: that a real run reaches the exact boundary; the arithmetic is sufficient
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c13-f1` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c13-f1 confirmed again
claim: templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (second half: sets a 4005-char branch token via the product's own `runUpdate` — `BRANCH_PATTERN = /^\S+$/` caps nothing — renders it unclamped through `{{BRANCH}}`, with an adopter template that survives the 8 KiB load clip, then measures the returned contract)
expected: if the claim is true, the contract can reach `MAX_GOAL_CONTRACT_BYTES + 1` bytes: budget = MAX − bytes(block) − 2, contract = filled(trimmed to budget) + "\n\n" + block + "\n".
observed: `c13-f1 block bytes: 2074 implied budget: 10212` / `c13-f1 contract bytes: 12289 MAX_GOAL_CONTRACT_BYTES: 12288` / `c13-f1 exceeds cap by: 1`
exit: 0
does NOT prove: that a typical run hits the boundary (it needs slot values long enough to push the filled template past the budget — here a long branch token, reachable through `arggon update --branch`, which accepts any non-blank token); the off-by-one itself is proven end-to-end on main.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (goal contract budget derived from the assembly frame; boundary test proves the 12 KiB cap holds)
reviewed: 64e9fd8c020a911fdb88c8b402d4f3dde937c90e
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### goal-mode suite is green at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb && npx vitest run cli/src/goal-mode.test.ts`
expected: all goal-mode tests pass
observed: `Test Files  1 passed (1)`, `Tests  48 passed (48)`
exit: 0
does NOT prove: repository-wide behavior

### Red run pre-fix boundary test
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb && npx vitest run cli/src/goal-mode.test.ts -t "keeps the contract at the cap"`
expected: fail with 12289 vs 12288
observed: `AssertionError: expected 12289 to be 12288 // Object.is equality`; `Tests 1 failed | 47 skipped (48)`
exit: 1
does NOT prove: real runs reach the boundary without a synthetic long branch token

### Green run post-fix boundary test + full goal-mode file
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb && npx vitest run cli/src/goal-mode.test.ts`
expected: boundary test and all goal-mode tests pass
observed: targeted `Tests 1 passed | 47 skipped (48)` exit 0; full file `Test Files 1 passed (1)` `Tests 48 passed (48)`
exit: 0
does NOT prove: repository-wide behavior

### Validate, lint, structure gates
command: `npm run arggon -- validate; npm run lint; npm run lint:structure; npm run test:structure` (cwd worktree)
expected: all clean
observed: `arggon validate: ok (0 warning(s), convention v5)`; lint clean; lint:structure no findings; test:structure `test result: ok. 5 passed; 0 failed`
exit: 0
does NOT prove: runtime behavior or full suite

### Build
command: `npm run build` (cwd worktree)
expected: lib + tsc + plugin build succeed
observed: completed; `build:plugin — 52 modules inlined, 609539 bytes`; no bundle diff
exit: 0
does NOT prove: tests

### Full suite (unverified local failures)
command: `npm test` (cwd worktree)
expected: all pass
observed: `Test Files 2 failed | 187 passed (189)`; `Tests 7 failed | 4121 passed | 1 skipped (4129)`
exit: 1
does NOT prove: green suite; failures in untouched `cli/src/tui.test.ts` (4 pty/ANSI assertions, reproduce standalone) and `cli/src/prose-format.test.ts` (prettier 30s timeouts, 4 standalone); changed docs are outside `proseDocs()`.

- read: `cli/src/goal-mode.ts` (`CONTRACT_FRAME_BYTES` derived from the separator and terminator, shared with `assembleContract`), the new boundary test in `cli/src/goal-mode.test.ts`, and the item-file tick diff (claim frontmatter plus two exact flips only; the unrelated `task-zcode-goal-mode.md` edit was removed in `64e9fd8c0`).
- CI note: the `cli` job failure on this PR before `64e9fd8c0` is the shared T3 pinned-base probe failure filed as `bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift`; merge follows that fix and a green re-run.
