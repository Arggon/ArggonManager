---
type: bug
status: in_progress
id: bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift
title: T3 pinned-base probe fails on kernel or CLI drift
assignee: arggon-delivery-lead
branch: fix/bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift
parent: methodology-evidence-loop
labels: [methodology, telemetry, ci]
created: "2026-12-22"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:28:27.492Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift
---
## Context

Found while merging the d4 defect fixes (delivery lead, 2026-12-22). `smoke/ablation-graders.test.ts` ("T3 registration — the defect patch reproduces the record's red state on the pinned base") clones the repository at the pinned T3 base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`, symlinks the working tree's `node_modules` into the scratch clone, and first asserts that `git diff --name-only <base> HEAD -- lib/src cli/src` (non-test files) is empty, with the message "non-test sources drifted since the pinned base ... — the repo-node_modules shortcut is no longer exact; re-pin the probe".

The shortcut is inexact because the scratch clone resolves `@arggondev/lib` through that symlinked `node_modules` to the working tree's built kernel, while the scratch's own `lib/src` is at the pinned base. Because the test fails on ANY non-test change under `lib/src` or `cli/src`, every real kernel or CLI defect fix turns CI red: PR #936 (`bug-d4-c05-f2`, `lib/src/items.ts`) and PR #937 (`bug-d4-c05-o`, `lib/src/validate.ts`) both failed the `cli` check on this single test with `AssertionError: non-test sources drifted since the pinned base (...)`, while every other test passed (4127 and 4128 passed respectively). The same will hit every remaining kernel and CLI fix in this order.

## Acceptance

- [x] The T3 pinned-base probe resolves `@arggondev/lib` from the scratch clone's own kernel source (its own `test/kernel-source-resolve.mjs` / `test/kernel-source-hooks.mjs`, or an equivalent scratch-local resolution), not the working tree's build, so it stays exact regardless of later changes to `lib/src` or `cli/src`
- [x] The drift assertion that fails on any non-test change under `lib/src` or `cli/src` is removed or replaced by the exact scratch-local resolution proof, and the probe's red/green assertions are unchanged
- [x] Reproduced red before the fix on a checkout with a drifted `lib/src` non-test file and proven green after with the same drift; the existing `smoke/ablation-graders.test.ts` suite, the 4 known local tui pty failures aside, passes on clean `main`
- [x] The PR names this item and references the observed failures (PR #936, PR #937)

### 2026-12-22 @arggon-delivery-lead
verdict: approve (the T3 pinned-base probe now resolves the scratch clone's own kernel source, so source drift no longer breaks it)
reviewed: 033c1bfbd2551bcd8856f006ec3a548385d0b91b
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the ablation grader suite passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift && npx vitest run smoke/ablation-graders.test.ts`
expected: all 14 tests pass
observed: `Tests  14 passed (14)`
exit: 0
does NOT prove: CI's full matrix or remote runner adjacency

### RED with drifted non-test source (old test)
command: `npx vitest run smoke/ablation-graders.test.ts` (cwd `/tmp/opencode/arggon-evidence/bug-t3-pinned-base-probe-kernel-drift/repo`, clone at pre-fix head with committed `lib/src/items.ts` drift)
expected: exit 1, drift assertion fails
observed: `AssertionError: non-test sources drifted since the pinned base (lib/src/items.ts) — the repo-node_modules shortcut is no longer exact; re-pin the probe`; `Tests 1 failed | 13 passed (14)`
exit: 1
does NOT prove: that the probe itself was wrong before the drift check — only that the old guard blocks any non-test change

### GREEN with the same drift (fixed test)
command: `npx vitest run smoke/ablation-graders.test.ts` (cwd same temporary clone, same committed `lib/src/items.ts` drift, fixed test copied in)
expected: exit 0, 14/14 pass
observed: `Test Files 1 passed (1)`; `Tests 14 passed (14)`
exit: 0
does NOT prove: CI's full matrix or remote runner adjacency — local clone only

### Clean branch head target test
command: `npx vitest run smoke/ablation-graders.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-t3-pinned-base-probe-fails-on-kernel-or-cli-drift`, head `033c1bfbd`)
expected: exit 0, 14/14 pass
observed: `Test Files 1 passed (1)`; `Tests 14 passed (14)`
exit: 0
does NOT prove: the whole `npm test` suite (covered below)

### Gates
command: `npm run arggon -- validate && npm run lint && npm run lint:structure && npm run test:structure && npm run build` (cwd worktree)
expected: all exit 0
observed: `arggon validate: ok (0 warning(s), convention v5)`; eslint clean; ast-grep clean; `test result: ok. 5 passed; 0 failed`; build/plugin succeeded
exit: 0
does NOT prove: remote CI checks (not run)

### Full npm test
command: `npm test` (cwd worktree)
expected: exit 0 except known baseline tui pty failures
observed: `Test Files 1 failed | 188 passed (189)`, `Tests 4 failed | 4123 passed | 1 skipped (4128)`; all 4 in `cli/src/tui.test.ts` match `smoke/fixtures/paired-ablation/baseline-tui-failures.txt` by name
exit: 1
does NOT prove: that the 4 tui failures are absent on another machine/PTY environment (named from baseline fixture)

- read: the scratch child argv (`--import <scratch>/node_modules/tsx/dist/loader.mjs --import <scratch>/test/kernel-source-resolve.mjs <entry>`), the removal of the drift assertion, the added `import.meta.resolve("@arggondev/lib")` proof asserting the scratch `lib/src/index.ts` URL, and the unchanged T3 red/green assertions; item-file tick diff shows claim frontmatter plus four exact flips only.
- unblocks: PRs #936, #937, #938, #939, #940, #941, #943 (kernel/CLI drift) after their branches merge this commit from main.
