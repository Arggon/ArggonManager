---
type: task
status: in_progress
id: task-kernel-refusals-name-the-remedy
title: "Kernel refusals name the remedy: the todo to done transition refusal and the in_progress assignee refusal"
assignee: arggon-delivery-lead
branch: feat/task-kernel-refusals-name-the-remedy
parent: methodology-evidence-loop
labels: [cli, kernel, dx]
created: "2026-12-20"
updated: "2026-12-20"
claimed_at: "2026-12-20T19:55:18.840Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-kernel-refusals-name-the-remedy
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-kernel-refusals-name-the-remedy.md
  Leaves live only under a story. id is the filename stem: task-kernel-refusals-name-the-remedy.
  CLI `arggon create task kernel-refusals-name-the-remedy` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Kernel refusals name the remedy: the todo to done transition refusal and the in\_progress assignee refusal

## Context

Requested work: Kernel refusals name the remedy: the todo to done transition refusal and the in\_progress assignee refusal.

## Acceptance

- [ ] Both refusals name the remedy in one line (the todo to done transition refusal in lib/src/rules.ts and the in_progress assignee refusal in lib/src/status.ts) and one test pins each message
- [ ] No envelope field, error.code or exit status changed for either refusal, shown by the existing contract tests with none loosened
- [ ] Every existing test asserting the old wording is updated, none deleted
- [ ] The triage decision is recorded on this item: whether message text is part of the public contract, with the matching risk label or an explicit no-trigger rationale
- [ ] npm run check:plugin is green on the PR head

## Notes
