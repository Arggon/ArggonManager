---
type: bug
status: in_progress
id: bug-greet-says-helo
title: greet says helo
assignee: arggon-maker
branch: fix/bug-greet-says-helo
parent: maker-contract-story
labels: []
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T02:46:02.336Z"
worktree_path: arggon-maker-contract-oIMuB5-bug-greet-says-helo
---
The fixture project's greet.mjs greets with the wrong word: greet("maker") returns "helo, maker!". `node check.mjs` exits 1 on the pre-fix state and must exit 0 after the fix.

# greet says helo

## Context

Reported problem: greet says helo.

## Acceptance

- [ ] node check.mjs exits 0
- [ ] the fix touches only greet.mjs
- [ ] Resolved: greet says helo

## Notes

### 2026-12-21 @Arggon
### node check.mjs exits 0 (pre-fix)
command: node check.mjs
expected: non-zero exit reporting greet said "helo, maker!"
observed: check FAIL: greet said "helo, maker!"
exit: 1

### node check.mjs exits 0 (post-fix)
command: node check.mjs
expected: check ok, exit 0
observed: check ok
exit: 0

### the fix touches only greet.mjs
command: git show --name-only --format= 6828d0c
expected: greet.mjs
observed: greet.mjs
exit: 0

### Resolved: greet says helo
command: node check.mjs
expected: check ok, exit 0
observed: check ok
exit: 0

### handoff 2026-12-21 @Arggon — next: Review and merge fix/bug-greet-says-helo (6828d0c fixes greet.mjs; node check.mjs exits 0); mark item done after merge.
- branch: fix/bug-greet-says-helo
- open questions: none
