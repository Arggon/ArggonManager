---
type: bug
status: todo
id: bug-cancel-commit-message-says-done
title: "update --status cancelled auto-commits as chore(tasks): done <id>, so a cancel reads as a completion in the history"
parent: methodology-evidence-loop
labels: [cli, dx]
created: "2026-12-20"
updated: "2026-12-20"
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
