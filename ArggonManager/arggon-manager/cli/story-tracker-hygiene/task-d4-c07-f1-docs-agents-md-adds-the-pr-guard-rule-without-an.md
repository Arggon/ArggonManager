---
type: task
status: todo
id: task-d4-c07-f1-docs-agents-md-adds-the-pr-guard-rule-without-an
title: docs/agents.md adds the PR-guard rule without an impact-class annotation. (d4 review finding c07-f1)
parent: story-tracker-hygiene
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 07, item `bug-auto-merge-armed-not-merged`, group E, landing `4319aaf56`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: docs/agents.md adds the PR-guard rule without an impact-class annotation.
command: sed -n '112p' /home/arggondev/Projects/ArggonManager/ArggonManager/docs/agents.md
expected: rule text with no impact-class statement
observed:
112: The kernel also refuses a leaf's done flip while an open PR targets its branch. Product acceptance is separate: ...
exit: 0
does NOT prove: that the PR did not state its impact class in its description; only that the rule text itself carries none
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c07-f1` in its body
