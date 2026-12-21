---
type: task
status: todo
id: task-d4-c15-f3-saving-a-custom-save-baseline-path-still-compares
title: saving a custom --save-baseline path still compares against the default baseline afterward (d4 review finding c15-f3)
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: saving a custom --save-baseline path still compares against the default baseline afterward
command: sed -n '2558,2572p' smoke/opencode-smoke.ts
expected: baseline resolves to baseline ?? DEFAULT_BASELINE_PATH regardless of saveBaseline
observed:
const baseline = resolveBaseline(baselineArgs.noBaseline ? undefined : (baselineArgs.baseline ?? DEFAULT_BASELINE_PATH), baselineArgs.baseline);
exit: 0
does NOT prove: whether this is intended by the save/compare design
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c15-f3` in its body
