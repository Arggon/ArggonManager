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
