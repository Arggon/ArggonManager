---
type: bug
status: todo
id: bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a
title: "a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4. (d4 review finding c01-f2)"
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 01, item `bug-wave-probe-file-check-model-dependent`, group E, landing `4ef31c785`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4.
command: `sed -n '1525,1560p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts`
expected: after `assertWavePhase2(f, chain, delegate)` the code unconditionally proceeds to the phase-3 and phase-4 prompts.
observed:
lines 1529-1552 issue the review and merge prompts and call `assertWavePhase3`/`assertWavePhase4` with no quota guard between them.
exit: 0
does NOT prove: that the missing work actually makes phases 3/4 fail in a given run; only that nothing stops them.
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c01-f2` in its body
