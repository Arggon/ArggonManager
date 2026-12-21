---
type: bug
status: todo
id: bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai
title: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length (d4 review finding c15-f1)
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length
command: sed -n '2344,2352p' smoke/opencode-smoke.ts
expected: the predicate omits snap.schemaVersion and a count/failing length check
observed:
the return checks model, main, count, failing array and its string elements only
exit: 0
does NOT prove: that a malformed snapshot is actually loaded in practice
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c15-f1` in its body
