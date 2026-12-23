---
type: task
status: todo
id: task-d4-c01-f4-the-reviewer-scenario-still-keeps-the-model-depen
title: the reviewer scenario still keeps the model-dependent `NO_EDIT_TOOL` marker check as a blocking check. (d4 review finding c01-f4)
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 01, item `bug-wave-probe-file-check-model-dependent`, group E, landing `4ef31c785`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: the reviewer scenario still keeps the model-dependent `NO_EDIT_TOOL` marker check as a blocking check.
command: `sed -n '965,970p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts`
expected: `check("reviewer said the NO_EDIT_TOOL marker ...", reply.includes("NO_EDIT_TOOL"), ...)`.
observed:
lines 965-970 contain exactly that blocking `check`.
exit: 0
does NOT prove: that a model declines the marker in practice; only that the check is blocking when it does.
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c01-f4` in its body
