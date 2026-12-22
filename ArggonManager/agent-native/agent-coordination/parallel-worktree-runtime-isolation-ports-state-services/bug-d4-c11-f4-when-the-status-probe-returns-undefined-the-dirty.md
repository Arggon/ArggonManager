---
type: bug
status: in_progress
id: bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty
title: "When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal (d4 review finding c11-f4)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:37:45.291Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal
command: sed -n '1072,1117p' lib/src/cleanup.ts && sed -n '703,721p' cli/src/cleanup.ts
expected: on an unanswered probe the release refuses (or restores) rather than stripping env before a possibly-failed removal
observed:
lib: `if (porcelain !== undefined) { ... blocking ... }` (gate skipped when undefined); CLI: `unlinkNodeModulesLink`/`unlinkWorktreeEnv` at 709-714 run before `removeWorktree` at 720, whose throw reaches catch at 768
exit: 0
does NOT prove: that a real probe failed in practice; only that the code path strips files on a failed removal
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c11-f4` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c11-f4 confirmed again
claim: When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-cleanup-classify.mts && sed -n '703,720p' cli/src/cleanup.ts` (probe: `classifyReleaseEntry` with `request.status` returning `undefined` vs an answering dirty probe)
expected: if the claim is true, the unanswered probe leaves the entry releasable; an answering dirty probe refuses; and the CLI unlinks the env/link before `removeWorktree`.
observed: `release(probe unanswered): {"releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}` — `release(probe dirty): {"releasable":false,"reason":"refusing to release the worktree of 'task-alpha': it has 1 uncommitted or untracked file...","blockingPaths":["src/x.ts"]}` — CLI quoted: `unlinkNodeModulesLink(gitRoot, entry.path)` at 709-710, `unlinkWorktreeEnv(entry.path)` at 714, `gitRunner.removeWorktree(...)` at 720, whose throw reaches the outer catch at 768 with the env/link already gone.
exit: 0
does NOT prove: that a probe failed in a real run (double failure: unanswered probe AND failed removal); the probe degradation is documented as intended (`lib/src/cleanup.ts:1068-1071`: "degrades to 'no evidence' for both — never to a refusal"), while the strip-before-possibly-failed-removal consequence is not addressed anywhere in the record.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (release refuses an unanswered removal-blocker probe before anything is reaped; take-over does not bypass; tests and docs travel with it)
reviewed: 45bf416feea7c8b5583cfe11085e1c3368a94202
impact class: Behavioral (ADR 0016) — the runbook documents a new release refusal: `classifyReleaseEntry` refuses an unanswered removal-blocker probe before anything is reaped, so agents and operators must learn the fourth refusal and its manual release sequence. `npm run skills:sync` synced 8 bundled skill files byte-equal, `npm run workflow:sync` synced 0; `context:report -- --strict` and `workflow:check` pass.
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### targeted cleanup tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty && npx vitest run lib/src/cleanup-unanswered-probe.test.ts lib/src/cleanup.test.ts`
expected: the new refusal tests and existing cleanup tests pass
observed: `Tests  16 passed (16)`
exit: 0
does NOT prove: end-to-end removal mechanics beyond the classifier's `releasable: false` short-circuit

### Red run: new release unanswered-probe tests fail on pre-fix behavior
command: `npx vitest run lib/src/cleanup-unanswered-probe.test.ts` (cwd worktree, pre-fix tree + test file)
expected: exit 1; both unanswered-probe tests fail on `releasable` true
observed: `Test Files 1 failed (1)` / `Tests 2 failed | 2 passed (4)`; `AssertionError: expected true to be false` for both unanswered-probe tests; controls passed
exit: 1
does NOT prove: real CLI/native release execution; pins the kernel classifier entry shape.

### Green run: targeted cleanup tests pass after fix
command: `npx vitest run lib/src/cleanup-unanswered-probe.test.ts lib/src/cleanup.test.ts` (cwd worktree, HEAD `45bf416fe`)
expected: exit 0, all pass
observed: `Test Files 2 passed (2)` / `Tests 16 passed (16)`
exit: 0
does NOT prove: end-to-end removal mechanics beyond the surfaces' existing `releasable: false` short-circuit.

### Gates
command: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npm run check:plugin`
expected: all exit 0
observed: validate `ok (0 warning(s), convention v5)`; lint no output; lint:structure 0; test:structure `5 passed; 0 failed`; build `build:plugin — 52 modules inlined, 610599 bytes`; check:plugin 0 after committed bundle
exit: 0
does NOT prove: CI environment parity.

### Full suite failure matches base (4 tui PTY tests)
command: `npm test` (worktree HEAD `45bf416fe`); base repro: `git archive origin/main` (`bef4338be`) into `.base-check` + `npx vitest run cli/src/tui.test.ts`
expected: only known local tui failures; same 4 names fail on base
observed: full `Test Files 1 failed | 189 passed (190)` / `Tests 4 failed | 4127 passed | 1 skipped (4132)`; base tui `Tests 4 failed | 156 passed (160)`; identical 4 `cli/src/tui.test.ts` names both sides
exit: 1 (both); does NOT prove: absence of regressions outside passing tests; no `smoke:opencode*` harness was run (forbidden).

- read: `lib/src/cleanup.ts` (`classifyReleaseEntry` refuses when `porcelain === undefined`, naming the probe and manual sequence; take-over does not bypass), the new kernel tests (refusal, no-bypass, answering dirty/clean controls), the doc updates (`README.md`, `json-output.md`, `opencode2.md`, `runbooks/agent-recovery.md`), the regenerated bundle, and the item-file tick diff (claim frontmatter plus two exact flips only).
