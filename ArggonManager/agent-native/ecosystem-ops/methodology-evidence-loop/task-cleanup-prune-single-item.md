---
type: task
status: todo
id: task-cleanup-prune-single-item
title: "arggon cleanup --prune cannot prune a single item: it removes every removable worktree at once, so a delivery lead cannot clean up only its own wave"
parent: methodology-evidence-loop
labels: [tooling, dx]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-cleanup-prune-single-item.md
  Leaves live only under a story. id is the filename stem: task-cleanup-prune-single-item.
  CLI `arggon create task cleanup-prune-single-item` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# arggon cleanup --prune cannot prune a single item: it removes every removable worktree at once, so a delivery lead cannot clean up only its own wave

## Context

Requested work: arggon cleanup --prune cannot prune a single item: it removes every removable worktree at once, so a delivery lead cannot clean up only its own wave.

## Acceptance

- [ ] cleanup --prune accepts one or more item ids (or --only) and removes exactly those worktrees, leaving every other candidate untouched and listed
- [ ] A test pins that a named prune leaves an unnamed removable candidate in place
- [ ] ArggonManager/docs/json-output.md documents the option in the same PR

## Notes
