---
type: bug
status: in_progress
id: bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
title: "saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape (d4 review finding c15-o)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T22:47:42.523Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape
command: node -e "const {resolve}=require('path'); console.log(resolve('/repo', '/etc/passwd')); console.log(resolve('/repo', '../escape'));"
expected: absolute and ../ paths escape /repo
observed:
/etc/passwd and /escape
exit: 0
does NOT prove: that a malicious invocation has occurred, only that the code permits it
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-o confirmed again
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts` (executes the exact `resolve(repoRoot, file)` expression with the smoke file's real repoRoot for an absolute scratch path, a `../` path and a relative control) plus `sed -n '2620,2622p' smoke/opencode-smoke.ts`
expected: if the claim is true, absolute and `../` paths resolve outside the repo and are written unchecked.
observed: `resolve(repoRoot, absolute scratch path): /tmp/opencode/arggon-stage4/recheck/adj/escape-out.json` / `resolve(repoRoot, '../outside-repo.json'): /mnt/datos/Projects/outside-repo.json` / control stays at `/mnt/datos/Projects/ArggonManager/smoke/baseline.json`; quoted main: `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });`
exit: 0
does NOT prove: the write itself (saveBaselineSnapshot is not exported and its only caller is `main()`, which runs the model harness this recheck must not run); the resolution expression and the unchecked write are verbatim main, and the `--save-baseline` CLI flag accepts any path a user (or a wrapper script) passes.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (baseline save target is confined to the repository root; absolute and `../` escapes are refused with an actionable error)
reviewed: 45d204076893c381bbb2ea07d8fc45154295e837
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### contained-save tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r && npx vitest run smoke/opencode-smoke-d4-c15-o.test.ts smoke/opencode-smoke-d4-c15-f2.test.ts`
expected: the containment tests and the prior guarded-save tests pass
observed: `Tests  6 passed (6)`
exit: 0
does NOT prove: model-driven harness behavior; unit tests only

### Red run — regression test fails on old behavior
command: `npx vitest run smoke/opencode-smoke-d4-c15-o.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r`, before fix)
expected: absolute/`../` escape tests fail because old `writeSmokeBaselineSnapshot` writes unchecked
observed: `Test Files 1 failed (1); Tests 2 failed | 2 passed (4)`; failures: `refuses an absolute path outside the repository root`, `refuses a ../ traversal path that escapes the repository root` (`AssertionError: expected undefined to be an instance of Error`)
exit: 1
does NOT prove: a real `--save-baseline` CLI invocation failed; no model harness ran

### Green run — targeted unit tests pass
command: `npx vitest run smoke/opencode-smoke-d4-c15-o.test.ts smoke/opencode-smoke-d4-c15-f2.test.ts smoke/opencode-smoke-baseline.test.ts smoke/opencode-smoke-d4-c15-f1.test.ts smoke/opencode-smoke-d4-c15-f4.test.ts` (same cwd, after fix)
expected: all targeted tests pass
observed: `Test Files 5 passed (5); Tests 25 passed (25)`
exit: 0
does NOT prove: model-driven harness behavior; unit tests only

### Gates — validate, lint, structure, build, prettier
command: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npx prettier --check` on 4 touched non-item files (same cwd)
expected: each exits 0
observed: validate `arggon validate: ok (0 warning(s), convention v5)`; lint no output; lint:structure no findings; test:structure `test result: ok. 5 passed; 0 failed;`; build `build:plugin — 52 modules inlined, 610170 bytes -> opencode/plugins/arggon/index.bundle.ts`; prettier `All matched files use Prettier code style!`
exit: 0 (each)
does NOT prove: runtime model harness correctness; static/build checks only

### Full suite — known local TUI PTY failures
command: `npm test` (same cwd)
expected: pass except known local `cli/src/tui.test.ts` PTY failures
observed: `Test Files  1 failed | 193 passed (194); Tests  4 failed | 4147 passed | 1 skipped (4152)`; all 4 in untouched `cli/src/tui.test.ts` (scroll window, split escape sequence, live refresh repaint, watcher degrade), matching the pre-existing base failures recorded on `bug-d4-c15-f2`
exit: 1
does NOT prove: base parity by a fresh base run; diff cannot affect TUI and the same four failures were already recorded on base

- read: `resolveSmokeBaselineTarget` (`relative(repoRoot, abs)` containment refusing `..`/absolute-escape, control paths inside repo allowed), `writeSmokeBaselineSnapshot` calling it, the f2 test adjusted to keep its scratch inside the gitignored `.scratch/` while preserving the guarded-write failure case, the new containment tests, the docs note in `ArggonManager/docs/ci.md`, and the item-file tick diff (claim frontmatter plus two exact flips only).
