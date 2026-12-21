---
type: bug
status: todo
id: bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str
title: "fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders (d4 review finding c13-o)"
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders
command: node -e "const template='GOAL: {{GOAL_OBJECTIVE}}'; const value='\$&'; const out=template.replaceAll('{{GOAL_OBJECTIVE}}', value); console.log(JSON.stringify(out));"
expected: the placeholder survives as {{GOAL_OBJECTIVE}} instead of the literal $&
observed:
"GOAL: {{GOAL_OBJECTIVE}}"
exit: 0
does NOT prove: behavior inside the repo's full runGoal pipeline (fillSlots is not exported), only the underlying replacement semantics
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c13-o` in its body
