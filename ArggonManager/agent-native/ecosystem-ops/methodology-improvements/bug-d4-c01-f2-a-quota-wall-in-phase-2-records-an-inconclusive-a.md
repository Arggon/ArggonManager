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

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c01-f2` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c01-f2 confirmed again
claim: a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4.
command: `sed -n '1191,1200p' smoke/opencode-wave.ts && sed -n '1533,1561p' smoke/opencode-wave.ts`
expected: if the claim is true, `assertWavePhase2` records the quota inconclusive and returns before its checks, and the code after `assertWavePhase2(f, chain, delegate)` issues the phase-3 and phase-4 prompts unconditionally.
observed: 1192-1200: `const quota = quotaOf(result); if (quota !== undefined) { inconclusive("phase 2 acceptance checks (provider quota wall)", ..., true); return; }` — and 1539-1561: `assertWavePhase2(f, chain, delegate); scenarioWorkerSessionStats(f, delegate); scenario("wave: phase 3 — reviewer verdicts on the items"); ... const review = f.runPrompt("wave-3-review", ...); assertWavePhase3(f, chain, review, preReview); scenario("wave: phase 4 — merge verification and done flips"); const merge = f.runPrompt("wave-4-merge", ...); assertWavePhase4(f, chain, merge);` — no quota check between phase 2 and the later phases.
exit: 0
does NOT prove: that the phase-3/4 runs would produce wrong verdicts in a given run (they may hit the same wall and record their own inconclusives); only that nothing stops them from being issued after a phase-2 wall. Not executable without model runs, which this recheck does not run.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (a phase-2 quota wall now skips phases 3 and 4; the pure decision helper and its tests travel with the change)
reviewed: 70f08ab0aaec31da502255b808c749b017861c6e
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the wave test suite passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a && npx vitest run smoke/opencode-wave.test.ts`
expected: all 30 tests pass
observed: `Tests  30 passed (30)`
exit: 0
does NOT prove: model-driven harness behavior

### Red run — new test fails before the fix
command: `npx vitest run smoke/opencode-wave.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a`, pre-fix)
expected: phase-2 quota-wall test fails on old behavior
observed: `Tests  2 failed | 28 passed (30)`; `TypeError: waveFollowUpPhases is not a function`
exit: `1`
does NOT prove: live quota-wall harness behavior

### Green run — targeted unit test after fix
command: `npx vitest run smoke/opencode-wave.test.ts` (same cwd, fixed)
expected: all tests pass
observed: `Test Files  1 passed (1)` / `Tests  30 passed (30)`
exit: `0`
does NOT prove: model-driven harness behavior

### Full unit suite
command: `npm test` (same cwd)
expected: green, or known local tui pty failures matching base
observed: `Test Files  1 failed | 188 passed (189)`; `Tests  4 failed | 4127 passed | 1 skipped` — all 4 in `cli/src/tui.test.ts` (PgDn/End resize, split PgDn, live refresh repaint, watcher open failure)
exit: `1`
does NOT prove: base parity without comparison; base check: after stashing my 3 files, `npx vitest run cli/src/tui.test.ts` gave the same 4 names, `4 failed | 156 passed (160)`, exit `1`

### Gates
command: `npm run arggon -- validate` / `npm run lint` / `npm run lint:structure` / `npm run test:structure` / `npm run build` (same cwd)
expected: all pass
observed: validate `ok (0 warning(s), convention v5)`; lint no output; lint:structure no findings; test:structure `5 passed; 0 failed`; build `52 modules inlined, 609539 bytes -> opencode/plugins/arggon/index.bundle.ts`
exit: `0` (each)
does NOT prove: runtime smoke behavior

### Item file discipline
command: `git diff origin/main -- ArggonManager/agent-native/ecosystem-ops/methodology-improvements/bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a.md` (same cwd)
expected: only claim frontmatter fields and two `- [ ]`→`- [x]` flips
observed: diff shows only `status`, `assignee`, `branch`, `updated`, `claimed_at`, `worktree_path` and the two acceptance rows
exit: `0`
does NOT prove: no formatter was run (none was run on the item file; body restored byte-for-byte from `origin/main`)

- read: `waveFollowUpPhases` (returns `[]` when the phase-2 quota reason is defined, `["phase-3","phase-4"]` otherwise), its use in `main` after `quotaOf(delegate)` (skips both prompts with an info line; assertions unchanged), the updated header note, and the two new tests. The decision helper is pure and used directly by `main`; the pre-fix red is a missing-export failure, so the behavior proof is the code path plus the green tests.
