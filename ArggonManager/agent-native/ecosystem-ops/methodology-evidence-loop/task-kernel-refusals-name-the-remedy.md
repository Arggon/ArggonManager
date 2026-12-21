---
type: task
status: done
id: task-kernel-refusals-name-the-remedy
title: "Kernel refusals name the remedy: the todo to done transition refusal and the in_progress assignee refusal"
assignee: arggon-delivery-lead
branch: feat/task-kernel-refusals-name-the-remedy
parent: methodology-evidence-loop
labels: [cli, kernel, dx]
created: "2026-12-20"
updated: "2026-12-20"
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

- [x] Both refusals name the remedy in one line (the todo to done transition refusal in lib/src/rules.ts and the in_progress assignee refusal in lib/src/status.ts) and one test pins each message
- [x] No envelope field, error.code or exit status changed for either refusal, shown by the existing contract tests with none loosened
- [x] Every existing test asserting the old wording is updated, none deleted
- [x] The triage decision is recorded on this item: whether message text is part of the public contract, with the matching risk label or an explicit no-trigger rationale
- [x] npm run check:plugin is green on the PR head

## Notes

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s5) and risk triage at claim.

Goal: the `todo -> done` transition refusal (`lib/src/rules.ts`) and the `in_progress requires --assignee` refusal (`lib/src/status.ts`) each name what to do next in one line. Envelope shape, `error.code` and exit codes stay unchanged.

Scope: those two messages, the tests and docs that quote them, and any in-repo consumer that matches on the text. No sweep of the other enforcement points; other refusals without a remedy are reported, not fixed.

Gates in the worktree: `npm test`, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`, `npm run check:plugin`; `arggon validate` before every commit.

Triage decision: message text is not part of the public contract for these two refusals, so no risk label and T0. `ArggonManager/docs/json-output.md` does not quote either message (checked with rg on 2026-12-20); the stable surface is the envelope shape, `error.code` and the exit status, all unchanged by this item. Re-triage to `risk-compatibility` if a doc or an in-repo consumer declares the text stable.

### 2026-12-20 @arggon-delivery-lead
verdict: request-changes (pin the second message, real id in the remedy)
reviewed: 7dfbf0933d4bde44dde0e3c5904fc7483c212af5
- read: `lib/src/rules.ts`, `lib/src/status.ts`, `cli/src/rules.test.ts` and the regenerated plugin bundle, PR #890
- good: `transitionRemedy` models each disallowed pair (`todo -> done`, `todo -> blocked`, `blocked -> done`, `blocked -> todo`, reopen) with a default; envelope, `error.code` and exit status unchanged (maker capture before and after: `UPDATE_FAILED`, exit 1); the bundle diff is the two message lines only; `check:plugin` clean after commit
- R1: acceptance row 1 asks for one test per message. Only message 1 is pinned (`cli/src/rules.test.ts`). Message 2 (`lib/src/status.ts`) is pinned by no assertion. Add one in the existing test for that refusal; extend, never loosen.
- R2: the remedy prints the literal `<id>` (`arggon start <id>`). The intent already carries the item id; print the real id so the line is copy-pasteable, as the board and TUI mirrors already do (`cli/src/board.ts:461`, `cli/src/tui.ts:1125`), and pin that in the assertion.
- finding, not for this PR: the board and TUI mirrors name a remedy that recommends a bare `arggon update <id> --assignee` claim, which `agents.md` §2 reserves for single-checkout humans. It goes into the follow-up item for other refusals.
- gates: lint, lint:structure, test:structure, build, check:plugin exit 0 (maker run); `npm test` exit 1 with 4 failures in `cli/src/tui.test.ts`, reported pre-existing on base; to be confirmed by an independent base run before any approve.

### 2026-12-20 @arggon-delivery-lead
verdict: approve
reviewed: 6def971ec129b839c3d38a984b2cc76a91544488
- read: the whole branch diff against `420da5046` (6 files, 52 added, 7 removed): `lib/src/rules.ts`, `lib/src/status.ts`, `cli/src/rules.test.ts`, `cli/src/update.test.ts`, the regenerated plugin bundle and the item file.
- both change requests met: message 2 is pinned in `cli/src/update.test.ts` by a tightened assertion; message 1 prints the real id and its pin expects `arggon start x`; the three other remedies never carried a placeholder.
- Lead probe on a disposable fixture, CLI from source at the reviewed head:
  - command: `update task-probe-remedy --status done` / expected: a refusal naming the claim / observed: `cannot transition status todo -> done: claim the item first (arggon start task-probe-remedy), then flip after merge — allowed from todo: in_progress, cancelled` / exit: 1, `error.code` `UPDATE_FAILED`
  - command: `update task-probe-remedy --status blocked --blocked-reason x` / expected: a refusal naming the claim / observed: `cannot transition status todo -> blocked: claim the item first (arggon start task-probe-remedy), then block — allowed from todo: in_progress, cancelled` / exit: 1
  - command: `update task-probe-remedy --status in_progress` without an assignee / expected: a refusal naming the flag / observed: `task with status in_progress requires --assignee <role-id or login> (agents stamp their role id, never the product owner's login)` / exit: 1
  - envelope keys on a refusal: `command, conventionVersion, error, ok, schemaVersion`, unchanged.
- Lead re-runs at the reviewed head: `npx vitest run cli/src/rules.test.ts cli/src/update.test.ts` exit 0 (2 files, 31 tests); `npm run check:plugin` exit 0, bundle byte-identical.
- Maker run at the same head: `npm test` exit 1 with 4 failures, exactly the pre-existing `cli/src/tui.test.ts` set (`bug-tui-pty-tests-environment-dependent`); lint, lint:structure, test:structure and build exit 0. The required CI check `cli` on this head is the independent full-suite run and must be green before merge.
- Worktree clean after the maker's reverted `arggon init` incident; the branch carries no scaffold file.
- The five live acceptance rows are ticked on the branch in tracker-only commit `f366e0742`, after the reviewed code head; `arggon validate` exit 0 there.
- Unverified: the bundle under a live OpenCode runtime (only byte regeneration and the plugin check were executed).

### 2026-12-21 @arggon-delivery-lead
Impact class: not applicable. PR #890 touches no carrier, template, lab doc or skill file (`lib/src/rules.ts`, `lib/src/status.ts`, two test files and the generated plugin bundle). Kernel message text is not methodology.
