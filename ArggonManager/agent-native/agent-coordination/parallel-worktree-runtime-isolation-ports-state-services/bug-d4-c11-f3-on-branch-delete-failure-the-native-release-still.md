---
type: bug
status: in_progress
id: bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
title: "On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record (d4 review finding c11-f3)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:10:39.881Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record
command: sed -n '742,768p' cli/src/cleanup.ts && sed -n '5579,5628p' opencode/plugins/arggon/index.ts
expected: both surfaces handle branch-delete failure identically
observed:
CLI wraps deleteBranchForce inside the outer try (throws -> catch at 768, no record clear); native wraps it in its own try/catch (5580-5597) and continues to clear/commit the record with `leftoverBranch`
exit: 0
does NOT prove: which behavior is correct; only that they differ
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c11-f3` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c11-f3 confirmed again
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-release-cli.mts && sed -n '5579,5598p' opencode/plugins/arggon/index.ts && sed -n '5599,5615p' opencode/plugins/arggon/index.ts` (probe: real git fixture — tracker, live worktree on `feat/rate-limit`, item recording it — runs the CLI's `runCleanup({release})` with only `deleteBranchForce` stubbed to throw)
expected: if the claim is true, the CLI release reports the branch failure and the item keeps `worktree_path`; the native code contains the same failure in its own catch and continues to clear the record.
observed: CLI: `result.failures: ["task-rate-limit: branch -D refused (probe)"]`, release action `failed`, `release.commit: undefined`, `record still has worktree_path: true`, `branch still exists: true` (worktree itself was removed). Native (quoted): 5580-5598 wraps `git.deleteBranchForce` in its own try/catch pushing `{action:"failed", error, leftoverBranch}` with no early return, then 5599-5623 continues into `stale || recordHome` → `kernel.updateOperation({worktreePath: "", ...})` + `commitTrackerMutation` — the record is cleared and committed after the same failure.
exit: 0
does NOT prove: which behavior is preferable (the CLI prune arm deliberately contains the same failure and clears the record, `cli/src/cleanup.ts:454-484`, commenting "a failed branch delete does not make the record useful again") — only that the two release surfaces diverge on the identical failure.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (native release now matches CLI on a branch-delete failure: same failed action, record kept, no commit)
reviewed: 6c006551f24fc2fb187bf500080fc918e1cc99bf
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the new native/CLI parity test passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still && npx vitest run opencode/plugins/arggon/tools.test.ts -t "d4 c11-f3"`
expected: the new parity test passes
observed: `Tests  1 passed | 157 skipped (158)`
exit: 0
does NOT prove: unrelated cleanup or worktree paths

### Red run before fix
command: `npx vitest run opencode/plugins/arggon/tools.test.ts -t "d4 c11-f3" --reporter=verbose` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still`)
expected: new test fails on old native release behavior
observed: `AssertionError: expected 'feat/task-rate-limit' to be undefined` at `expect(failed[0].leftoverBranch).toBeUndefined()`; `Tests 1 failed | 157 skipped (158)`
exit: 1
does NOT prove: the CLI behavior; pins the native mismatch

### Green run after fix
command: `npx vitest run opencode/plugins/arggon/tools.test.ts -t "d4 c11-f3" --reporter=verbose` (same cwd)
expected: new test passes
observed: `d4 c11-f3: branch-delete failure keeps the record, reports failed on both surfaces, and matches the CLI` passed; `Tests 1 passed | 157 skipped (158)`
exit: 0
does NOT prove: unrelated cleanup or worktree paths

### Targeted suites
command: `npx vitest run cli/src/worktree.test.ts opencode/plugins/arggon/tools.test.ts` (same cwd)
expected: all targeted tests pass
observed: `Test Files 2 passed (2)`; `Tests 245 passed (245)`
exit: 0
does NOT prove: the full repository suite

### Gates
command: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npm run check:plugin` (same cwd)
expected: all exit 0
observed: validate `arggon validate: ok (0 warning(s), convention v5)`; structure `test result: ok. 5 passed; 0 failed;`; build/check `build:plugin — 52 modules inlined, 609110 bytes`; lint/structure no findings
exit: 0 (each)
does NOT prove: CI-only checks or any `smoke:opencode*` harness (none run)

### Full test suite
command: `npm test` (same cwd)
expected: pass; known local TUI PTY failures matching base may be named
observed: `Test Files 2 failed | 187 passed (189)`; `Tests 6 failed | 4122 passed | 1 skipped (4129)`; 4 `cli/src/tui.test.ts` PTY failures documented as base failures in `ArggonManager/docs/labs/multi-model-review-2026-12-21/reverification/pr-918-report.md` (no TUI files changed); 2 `cli/src/prose-format.test.ts` 30s timeouts under suite load, standalone `Tests 7 passed (7)` exit 0
exit: 1
does NOT prove: a clean full-suite run on this host; failures are unrelated to the release change

- read: the removal of the native inner try/catch around `deleteBranchForce` so the failure reaches the outer per-candidate catch like `cli/src/cleanup.ts`, the regenerated bundle, the new test using a real branch-ref lock and comparing normalized native and CLI envelopes, and the item-file tick diff (claim frontmatter plus two exact flips only).
