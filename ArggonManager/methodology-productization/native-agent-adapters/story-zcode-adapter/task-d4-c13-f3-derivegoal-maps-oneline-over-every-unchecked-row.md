---
type: task
status: todo
id: task-d4-c13-f3-derivegoal-maps-oneline-over-every-unchecked-row
title: deriveGoal maps oneLine over every unchecked row before slicing to eight (d4 review finding c13-f3)
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: deriveGoal maps oneLine over every unchecked row before slicing to eight
command: sed -n '283,292p' cli/src/goal-mode.ts
expected: live = unchecked.map(oneLine) precedes live.slice(0, MAX_GOAL_VERIFICATION_LINES)
observed:
the map runs over all unchecked rows; the slice to 8 happens afterward
exit: 0
does NOT prove: that output is wrong; only that all rows are normalized and retained in memory
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c13-f3` in its body
