---
type: bug
status: in_progress
id: bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
title: "`classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item (d4 review finding c11-f2)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-destructive]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:43:10.453Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item
command: npx tsx /tmp/opencode/arggon-stage4/adj/c11-f2/probe2.mts
expected: a done item with a live worktree is not releasable (terminal items must use --prune)
observed:
{"status":"done","releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}
exit: 0
does NOT prove: that any real run hit this; only that the classifier permits it
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c11-f2` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c11-f2 confirmed again
claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-cleanup-classify.mts` (calls the repo's `classifyReleaseEntry` on a done item with a live worktree and an unmerged branch, then the repo's `classifyCleanupEntry` on the same item through prune's gates)
expected: if the claim is true, the release entry is releasable with a branch-deleting action; the same item through prune is refused by the merge gate.
observed: `release(done, unmerged): {"status":"done",...,"releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}` — `prune(done, unmerged): {"releasable":false,"reason":"branch 'feat/task-alpha' is not fully merged into 'main'","action":null}`
exit: 0
does NOT prove: that a real run has done this; the release path has no terminal-status gate from CLI wiring down to the classifier (`releaseClaimedWorktree`, `cli/src/cleanup.ts:617-680`, checks only existence/claim/liveness), so a real caller is `arggon cleanup --release <done-id>` (or native `cleanup({release})`) on a done item that still carries a worktree record. Note the type doc itself (`lib/src/cleanup.ts:655-656`) says "A terminal item is therefore NOT this path: its remedy is `--prune`" — the code does not enforce that sentence.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (kernel release classifier refuses terminal items; tests, docs and bundle travel with it)
reviewed: 65f2857c82e52af348838ad534fd39094b02ba65
impact class: Behavioral (ADR 0016) — `ArggonManager/docs/references/convention.md` is a methodology carrier, and agents must re-learn that `cleanup --release` now refuses `done`/`cancelled` items with `--prune` (merge-gated) as the remedy. `npm run skills:sync` synced 8 bundled skill files byte-equal, `npm run workflow:sync` synced 0.
risk triage: `risk-destructive` — T2 human gate. PR #935 is open and approved by the lead; it stops at the human gate awaiting the owner's acceptance and review before merge.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the kernel refuses terminal items and the existing suite stays green
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled && ./node_modules/.bin/vitest run lib/src/cleanup.test.ts lib/src/cleanup-terminal-release.test.ts`
expected: all tests pass at the reviewed head
observed: `Test Files  2 passed (2)`, `Tests  16 passed (16)`
exit: 0
does NOT prove: a live CLI/native release run; the kernel rule is the single path both surfaces call

### Red run — defect reproduced before fix
command: `./node_modules/.bin/vitest run lib/src/cleanup-terminal-release.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled`)
expected: terminal `done`/`cancelled` items refused with a reason naming `--prune`
observed: `Tests 2 failed | 1 passed (3)` — both terminal cases returned `releasable: true`
exit: 1
does NOT prove: CLI/native end-to-end runs; the kernel rule is the single path both surfaces call.

### Green run — fix + existing cleanup tests
command: `./node_modules/.bin/vitest run lib/src/cleanup.test.ts lib/src/cleanup-terminal-release.test.ts` (same cwd)
expected: all pass, including stale-path terminal refusal and non-terminal `todo` control
observed: `Test Files 2 passed (2)`, `Tests 16 passed (16)`
exit: 0
does NOT prove: full-suite TUI behavior.

### Gates — validate, lint, structure, build, bundle parity
command: in worktree `npm run arggon -- validate`, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`, `npm run check:plugin`
expected: each exits 0
observed: `validate: ok (0 warning(s), convention v5)`; eslint clean; ast-grep scan clean; structure tests `5 passed; 0 failed`; build + plugin bundle `52 modules inlined, 609840 bytes`; `check:plugin` diff clean
exit: 0 (all)
does NOT prove: unrelated existing lint debt; none reported.

### Full npm test — gate result
command: `npm test` (same cwd, before `npm run build` generated `dist` and the bundle)
expected: only known local tui pty failures
observed: `Test Files 4 failed | 186 passed (190)`, `Tests 9 failed | 4117 passed | 6 skipped`: 4 tui pty, 4 prose-format 30s timeout under parallel load, 1 stale bundle (`plugin-copy`), 1 missing `dist` (`headless-ci`). After `npm run build`, `plugin-copy`+`headless-ci` pass (`14 passed`) and `prose-format` passes alone (`7 passed`).
exit: 1
does NOT prove: post-build full-suite run; not rerun in full.

### Base main TUI parity — known local failures
command: `TMPDIR=/tmp/opencode/tui-base ./node_modules/.bin/vitest run cli/src/tui.test.ts` (cwd `/home/arggondev/Projects/ArggonManager`, main `d46239e7b`)
expected: same 4 tui pty failures as this branch if pre-existing
observed: `Tests 4 failed | 156 passed (160)` — identical count to branch run
exit: 1
does NOT prove: exact base commit parity (`main` advanced past worktree base `134a9e496`).

- read: `lib/src/cleanup.ts` (terminal-status check before claim/stale gates), the new behavior test, the doc statements in `README.md`, `json-output.md`, `opencode2.md`, `references/convention.md`, `agent-recovery.md`, the regenerated plugin bundle, and the item-file tick diff (claim frontmatter plus two `- [ ]` → `- [x]` flips only after cleanup; the reviewed head removes three stray blank lines and changes one tracker path only).
- PR #935 stays open; the item remains claimed in `in_progress` at the human gate.

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #935: verdict approve (kernel release classifier refuses terminal items; tests, docs and bundle travel with it) bound to reviewed head 65f2857c8; T2 (`risk-destructive`): the owner runs or approves the irreversible step; CI green on the branch head.
- The fix is the smallest change the acceptance contract asks: refuse `done`/`cancelled` items in `classifyReleaseEntry`; the remedy stays `--prune` (merge-gated); tests red on the base and green at the head.
