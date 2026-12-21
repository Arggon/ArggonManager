---
type: bug
status: todo
id: bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb
title: "templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow (d4 review finding c13-f1)"
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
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
