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

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c13-f1` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c13-f1 confirmed again
claim: templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (second half: sets a 4005-char branch token via the product's own `runUpdate` — `BRANCH_PATTERN = /^\S+$/` caps nothing — renders it unclamped through `{{BRANCH}}`, with an adopter template that survives the 8 KiB load clip, then measures the returned contract)
expected: if the claim is true, the contract can reach `MAX_GOAL_CONTRACT_BYTES + 1` bytes: budget = MAX − bytes(block) − 2, contract = filled(trimmed to budget) + "\n\n" + block + "\n".
observed: `c13-f1 block bytes: 2074 implied budget: 10212` / `c13-f1 contract bytes: 12289 MAX_GOAL_CONTRACT_BYTES: 12288` / `c13-f1 exceeds cap by: 1`
exit: 0
does NOT prove: that a typical run hits the boundary (it needs slot values long enough to push the filled template past the budget — here a long branch token, reachable through `arggon update --branch`, which accepts any non-blank token); the off-by-one itself is proven end-to-end on main.
