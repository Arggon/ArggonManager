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

### 2026-12-20 @arggon-delivery-lead
Context. Found by the independent base run before sub-wave 1a's fix rounds.
- Worktree at `bce7628aa` (a claim commit over `main` `420da5046`), nothing else running, load average 0.25 at start: `npm test` exit 1, 4 failed, 3791 passed, 6 skipped of 3801, 156 seconds.
- Failing, all in `cli/src/tui.test.ts`: "pages with PgDn/End (CSI keys) and keeps the window valid across a resize"; "a PgDn split across chunks scrolls instead of clearing the filter"; "repaints a tracker change without a keypress and preserves the selection"; "a watcher that cannot open (null or throwing) degrades to keypress reads". Each expects rendered text such as the selected row marker that the screen does not contain.
- The file fails the same 4 when run alone, and one of them fails in isolation.
- CI is green on the same code: the `cli` check passed on PR #888 and PR #890, which change no TUI code. The items that introduced these tests (`bug-tui-selection-offscreen`, `task-tui-live-refresh`) are `done`.
- Environment: Omarchy (Arch), Hyprland, node through mise, a headless agent session. `cli/src/headless-ci.test.ts` also fails in a fresh worktree until `npm run build` has run there; that one says so itself and is by design.
- Evidence logs: `/tmp/opencode/arggon-evidence/base-test/` (not committed).
- Effect on this wave: every maker's `npm test` exits 1 here; the failing-test names are compared with this list instead of trusting exit codes.
- Recommended priority: p2.
