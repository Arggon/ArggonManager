---
type: task
status: todo
id: task-d4-c13-f4-the-documented-json-goal-field-list-omits-verific
title: the documented --json goal field list omits verificationOmitted (d4 review finding c13-f4)
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: the documented --json goal field list omits verificationOmitted
command: grep -n 'goal: { objective, verification' README.md skills/arggon-cli/references/json-contract.md
expected: neither field list contains verificationOmitted
observed:
README.md:414 and json-contract.md:78 both list objective, verification, boundaries, ... without verificationOmitted, while GoalContract defines verificationOmitted: number
exit: 0
does NOT prove: whether other carriers also omit it
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c13-f4` in its body
