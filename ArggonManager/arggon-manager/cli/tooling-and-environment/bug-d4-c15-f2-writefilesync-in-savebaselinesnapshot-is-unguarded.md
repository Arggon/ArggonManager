---
type: bug
status: in_progress
id: bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
title: writeFileSync in saveBaselineSnapshot is unguarded (d4 review finding c15-f2)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T21:23:50.712Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: writeFileSync in saveBaselineSnapshot is unguarded
command: sed -n '2612,2624p' smoke/opencode-smoke.ts
expected: a bare writeFileSync with no try/catch
observed:
const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });
exit: 0
does NOT prove: that a failure has occurred, only that it would throw uncaught
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-f2` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-f2 confirmed again
claim: writeFileSync in saveBaselineSnapshot is unguarded.
command: `sed -n '2611,2626p' smoke/opencode-smoke.ts && rg -n "saveBaselineSnapshot" smoke/opencode-smoke.ts`
expected: if the claim is true, the function body has no try/catch around the write and its only caller is unguarded too.
observed: the function (2612-2626) does `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });` with no try/catch; `rg` shows the sole caller is `2563: if (baselineArgs.saveBaseline !== undefined) saveBaselineSnapshot(baselineArgs.saveBaseline);` inside `main()`, itself unguarded.
exit: 0
does NOT prove: a failure has occurred; the function is not exported and the only path to it runs the model harness, so nothing else was executable — a write error (read-only target, missing parent dir, ENOSPC) would abort main uncaught, skipping fixture disposal below.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (baseline save wraps its write failure in an actionable error and exits 1; tests travel with it)
reviewed: fd5ec80504459b8301d76ad16ed0294149cc8887
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### guarded-save tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded && npx vitest run smoke/opencode-smoke-d4-c15-f2.test.ts`
expected: both tests pass
observed: `Tests  2 passed (2)`
exit: 0
does NOT prove: model-driven smoke harness behavior; unit tests only

### Red run — regression test fails before the fix
command: `npx vitest run smoke/opencode-smoke-d4-c15-f2.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded`, before `opencode-smoke.ts` edit)
expected: failures because `writeSmokeBaselineSnapshot` is absent / write is unguarded
observed: `Test Files 1 failed (1); Tests 2 failed (2); TypeError: writeSmokeBaselineSnapshot is not a function` and `expected '(0 , __vite_ssr_import_4__.writeSmoke…' to contain 'cannot write baseline ...'`
exit: 1
does NOT prove: a real `--save-baseline` run failed; no model harness ran

### Green run — guarded write passes
command: `npx vitest run smoke/opencode-smoke-d4-c15-f2.test.ts` (same cwd, after fix)
expected: 2 passed
observed: `Test Files 1 passed (1); Tests 2 passed (2)`; targeted sibling run `npx vitest run smoke/opencode-smoke.test.ts smoke/opencode-smoke-baseline.test.ts smoke/opencode-smoke-d4-c15-f1.test.ts smoke/opencode-smoke-d4-c15-f2.test.ts` → `4 passed (4), 49 passed (49)`
exit: 0
does NOT prove: model-driven smoke harness behavior; unit tests only

### Gates — validate, lint, structure, build
command: `npm run arggon -- validate && npm run lint && npm run lint:structure && npm run test:structure && npm run build` (same cwd; commands run individually)
expected: each exits 0
observed: validate `arggon validate: ok (0 warning(s), convention v5)`; lint clean; lint:structure no findings; test:structure `5 passed; 0 failed`; build `52 modules inlined, 609539 bytes`
exit: 0
does NOT prove: runtime model harness correctness; build/static gates only

### Full suite — known TUI PTY failures
command: `npm test` (same cwd)
expected: pass except known local `cli/src/tui.test.ts` PTY failures
observed: `Test Files 1 failed | 190 passed (191); Tests 4 failed | 4132 passed | 1 skipped (4137)`; 4 failures all in `cli/src/tui.test.ts` (scroll window, split escape sequence, live refresh repaint, watcher degrade); untouched files
exit: 1
does NOT prove: base parity by a fresh base run (not run); diff cannot affect TUI; an earlier full run also showed 4 tui failures (2 failed files then, 1 in the logged second run)

- read: `writeSmokeBaselineSnapshot` (resolves the path, wraps `writeFileSync` failure with `cannot write baseline <abs>: <err>` and rethrows) and `saveBaselineSnapshot` (catches it, prints `smoke:opencode FAILED — ...`, exits 1); the new tests (control write + failure naming the target); the item-file tick diff (claim frontmatter plus two exact flips only after `fd5ec8050`).
