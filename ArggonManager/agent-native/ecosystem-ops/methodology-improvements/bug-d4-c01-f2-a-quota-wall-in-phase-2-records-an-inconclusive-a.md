---
type: bug
status: in_progress
id: bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a
title: "a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4. (d4 review finding c01-f2)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T21:03:44.198Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a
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

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c01-f2 confirmed again
claim: a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4.
command: `sed -n '1191,1200p' smoke/opencode-wave.ts && sed -n '1533,1561p' smoke/opencode-wave.ts`
expected: if the claim is true, `assertWavePhase2` records the quota inconclusive and returns before its checks, and the code after `assertWavePhase2(f, chain, delegate)` issues the phase-3 and phase-4 prompts unconditionally.
observed: 1192-1200: `const quota = quotaOf(result); if (quota !== undefined) { inconclusive("phase 2 acceptance checks (provider quota wall)", ..., true); return; }` — and 1539-1561: `assertWavePhase2(f, chain, delegate); scenarioWorkerSessionStats(f, delegate); scenario("wave: phase 3 — reviewer verdicts on the items"); ... const review = f.runPrompt("wave-3-review", ...); assertWavePhase3(f, chain, review, preReview); scenario("wave: phase 4 — merge verification and done flips"); const merge = f.runPrompt("wave-4-merge", ...); assertWavePhase4(f, chain, merge);` — no quota check between phase 2 and the later phases.
exit: 0
does NOT prove: that the phase-3/4 runs would produce wrong verdicts in a given run (they may hit the same wall and record their own inconclusives); only that nothing stops them from being issued after a phase-2 wall. Not executable without model runs, which this recheck does not run.
