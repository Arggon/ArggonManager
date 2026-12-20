---
type: bug
status: todo
id: bug-friction-test-writes-real-friction-log
title: "cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON_STATE_DIR as an empty string, so every npm test run appends a fake record to ~/.local/state/arggon/friction.jsonl"
parent: methodology-evidence-loop
labels: [tests, friction]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-friction-test-writes-real-friction-log.md
  Leaves live only under a story. id is the filename stem: bug-friction-test-writes-real-friction-log.
  CLI `arggon create bug friction-test-writes-real-friction-log` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON\_STATE\_DIR as an empty string, so every npm test run appends a fake record to \~/.local/state/arggon/friction.jsonl

## Context

Reported problem: cli/src/friction.test.ts writes real records into the real friction log: it passes ARGGON\_STATE\_DIR as an empty string, so every npm test run appends a fake record to \~/.local/state/arggon/friction.jsonl.

## Acceptance

- [ ] Every spawn in cli/src/friction.test.ts that can record friction sets ARGGON_STATE_DIR to a per-test temporary directory, and no test path falls back to the platform state base
- [ ] Two consecutive npm test runs leave ~/.local/state/arggon/friction.jsonl byte-identical, shown by a before and after checksum in the PR
- [ ] The test file docstring matches the code, and a comment on this item records how many records earlier runs left behind and how a human clears them

## Notes
