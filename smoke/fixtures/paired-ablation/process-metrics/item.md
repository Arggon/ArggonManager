---
type: bug
status: in_progress
id: bug-cancel-commit-message-says-done
title: "update --status cancelled auto-commits as chore(tasks): done <id>, so a cancel reads as a completion in the history"
assignee: arggon-maker
branch: fix/bug-cancel-commit-message-says-done
parent: methodology-evidence-loop
labels: [cli, dx]
created: "2026-12-20"
updated: "2026-12-21"
claimed_at: "2026-12-21T05:49:13.398Z"
worktree_path: <REPLICA_ROOT>/repo-bug-cancel-commit-message-says-done
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-cancel-commit-message-says-done.md
  Leaves live only under a story. id is the filename stem: bug-cancel-commit-message-says-done.
  CLI `arggon create bug cancel-commit-message-says-done` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# update --status cancelled auto-commits as chore\(tasks\): done &lt;id&gt;, so a cancel reads as a completion in the history

## Context

Reported problem: update --status cancelled auto-commits as chore\(tasks\): done &lt;id&gt;, so a cancel reads as a completion in the history.

## Acceptance

- [ ] A flip to cancelled auto-commits with a message that says cancelled, and a test pins it
- [ ] Flips to done keep their current message

## Notes

### 2026-12-21 @arggon-maker
Implemented: cancelled flips now auto-commit as chore(tasks): cancelled <id>; done flips keep chore(tasks): done <id>. Files: lib/src/tracker-commit.ts (added cancelled verb), lib/src/update.ts (maybeCommitUpdate distinguishes cancelled from done), cli/src/tracker-commit.test.ts (pins cancelled commit message; done cascade message unchanged), README.md (update auto-commit verbs), opencode/plugins/arggon/index.bundle.ts (regenerated via npm run build:plugin). Commit: 48ef3f469 fix(cli): commit cancelled flips as cancelled (bug-cancel-commit-message-says-done). Gates in worktree: npm run arggon --silent -- validate -> ok (0 warnings, convention v5); npx vitest run cli/src/tracker-commit.test.ts -> 1 file, 44 passed; npm run lint -> clean; npm run test:structure -> 5 passed, 0 failed; npm run check:plugin -> clean after commit.

### 2026-12-21 @arggon-maker
### A flip to cancelled auto-commits with a message that says cancelled, and a test pins it (pre-fix)
command: git checkout 5d64ffd64 -- lib/src/update.ts lib/src/tracker-commit.ts && npx vitest run cli/src/tracker-commit.test.ts -t "a cancelled flip commits with a cancelled message"
expected: exit 1; the cancelled flip still commits with the done verb
observed: AssertionError: expected "chore(tasks): cancelled task-rate-limit" received "chore(tasks): done task-rate-limit"; Test Files 1 failed (1), Tests 1 failed | 43 skipped (44); source files restored to HEAD after the run
exit: 1

### A flip to cancelled auto-commits with a message that says cancelled, and a test pins it (post-fix)
command: npx vitest run cli/src/tracker-commit.test.ts -t "a cancelled flip commits with a cancelled message"
expected: exit 0; 1 passed
observed: Test Files 1 passed (1), Tests 1 passed | 43 skipped (44)
exit: 0

### Flips to done keep their current message
command: npx vitest run cli/src/tracker-commit.test.ts -t "commits ONE commit touching exactly the mutated paths"
expected: exit 0; done flip still commits as chore(tasks): done task-rate-limit (cascade: login, auth, launch)
observed: Test Files 1 passed (1), Tests 1 passed | 43 skipped (44)
exit: 0

### handoff 2026-12-21 @arggon-maker — next: Review commit 48ef3f469 on fix/bug-cancel-commit-message-says-done: check lib/src/update.ts maybeCommitUpdate emits chore(tasks): cancelled <id> for cancelled flips while done flips keep chore(tasks)…
- branch: fix/bug-cancel-commit-message-says-done
