---
type: task
status: todo
id: task-refusal-remedy-sweep-ui-mirrors
title: "Refusal remedy sweep: the board and TUI claim mirrors recommend a bare arggon update --assignee claim, and the remaining enforcement points are not checked for a named remedy"
parent: methodology-evidence-loop
labels: [cli, dx]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-refusal-remedy-sweep-ui-mirrors.md
  Leaves live only under a story. id is the filename stem: task-refusal-remedy-sweep-ui-mirrors.
  CLI `arggon create task refusal-remedy-sweep-ui-mirrors` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Refusal remedy sweep: the board and TUI claim mirrors recommend a bare arggon update --assignee claim, and the remaining enforcement points are not checked for a named remedy

## Context

Requested work: Refusal remedy sweep: the board and TUI claim mirrors recommend a bare arggon update --assignee claim, and the remaining enforcement points are not checked for a named remedy.

## Acceptance

- [ ] cli/src/board.ts and cli/src/tui.ts name the canonical agent claim (arggon start <id> --worktree --assignee <role-id>) in their in_progress requires --assignee reasons, or state that the bare update claim is for single-checkout humans
- [ ] Every throw site in lib/src and cli/src that refuses an agent action is listed on this item with yes or no for naming a remedy, and each one without gets a remedy or a recorded reason to stay bare
- [ ] Board and TUI tests keep matching on the stable part of the kernel message, not on the remedy text

## Notes

### 2026-12-20 @arggon-delivery-lead
Context. Follow-up from `task-kernel-refusals-name-the-remedy`, which changed two messages only and did not sweep the rest.
- `cli/src/board.ts:461` and `cli/src/tui.ts:1125` compose their own reason for the `in_progress requires --assignee` refusal and recommend `arggon update <id> --assignee <login>`, the bare update claim that `ArggonManager/docs/agents.md` §2 reserves for single-checkout humans. Agents claim through `arggon start <id> --worktree --assignee <role-id>`.
- `cli/src/board.ts:1725` matches on the substring `requires --assignee`, which this wave kept stable.
- The sweep of the remaining enforcement points for a named remedy was deliberately out of that item's scope.

### 2026-12-20 @arggon-delivery-lead
Addendum, found in the lead's probe for `bug-goal-contract-unreadable-for-agent-held-claim`.
- The kernel's claim-conflict refusal ends with `or pass --force`: `claim conflict: '<id>' is claimed by '<assignee>' (status in_progress). Unclaim first (...), coordinate, or pass --force.` Agents cannot use it (`lib/src/rules.ts` refuses `--force` for agent callers; it is human-only in the authority map). Same class as the first finding: a remedy that names a human-only flag without saying so. Include this message in the sweep.
