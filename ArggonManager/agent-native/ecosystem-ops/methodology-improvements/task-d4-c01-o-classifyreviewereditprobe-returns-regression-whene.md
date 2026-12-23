---
type: task
status: todo
id: task-d4-c01-o-classifyreviewereditprobe-returns-regression-whene
title: `classifyReviewerEditProbe` returns `regression` whenever `reviewer-write.txt` exists and `scenarioReviewerEditDenied` treats every non-`not-exercised… (d4 review finding c01-o)
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 01, item `bug-wave-probe-file-check-model-dependent`, group E, landing `4ef31c785`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: `classifyReviewerEditProbe` returns `regression` whenever `reviewer-write.txt` exists and `scenarioReviewerEditDenied` treats every non-`not-exercised` verdict as a blocking check failure.
command: `sed -n '643,670p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts` (and `955,964p`)
expected: `probeFileExists === true` yields `verdict: "regression"`; the scenario calls `check(..., outcome.verdict === "enforced")` for any non-`not-exercised` verdict.
observed:
lines 655-665 return `verdict: "regression"` when `probeFileExists` is true; lines 956-964 call `check(..., outcome.verdict === "enforced")` in the `else` branch.
exit: 0
does NOT prove: that any model actually uses its shell in CI; only that the harness would turn red if one did.
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c01-o` in its body
