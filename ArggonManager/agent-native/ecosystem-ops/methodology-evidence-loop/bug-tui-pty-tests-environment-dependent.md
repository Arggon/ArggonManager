---
type: bug
status: todo
id: bug-tui-pty-tests-environment-dependent
title: "Four PTY tests in cli/src/tui.test.ts pass in CI and fail on a clean main checkout on one Linux dev machine, with nothing else running and in isolation"
parent: methodology-evidence-loop
labels: [tests, tui]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-tui-pty-tests-environment-dependent.md
  Leaves live only under a story. id is the filename stem: bug-tui-pty-tests-environment-dependent.
  CLI `arggon create bug tui-pty-tests-environment-dependent` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Four PTY tests in cli/src/tui.test.ts pass in CI and fail on a clean main checkout on one Linux dev machine, with nothing else running and in isolation

## Context

Reported problem: Four PTY tests in cli/src/tui.test.ts pass in CI and fail on a clean main checkout on one Linux dev machine, with nothing else running and in isolation.

## Acceptance

- [ ] The environment each failing test depends on is named on this item (terminal size, TERM, locale, node version or other), with the command that shows it
- [ ] The four tests pass on that machine after the fix, and the fix does not depend on that machine
- [ ] The tests set what they depend on instead of reading the ambient environment

## Notes
