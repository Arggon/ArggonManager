---
type: task
status: todo
id: task-kernel-refusals-name-the-remedy
title: "Kernel refusals name the remedy: the todo to done transition refusal and the in_progress assignee refusal"
parent: methodology-evidence-loop
labels: [cli, kernel, dx]
created: "2026-12-20"
updated: "2026-12-20"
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

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s5) and risk triage at claim.

Goal: the `todo -> done` transition refusal (`lib/src/rules.ts`) and the `in_progress requires --assignee` refusal (`lib/src/status.ts`) each name what to do next in one line. Envelope shape, `error.code` and exit codes stay unchanged.

Scope: those two messages, the tests and docs that quote them, and any in-repo consumer that matches on the text. No sweep of the other enforcement points; other refusals without a remedy are reported, not fixed.

Gates in the worktree: `npm test`, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`, `npm run check:plugin`; `arggon validate` before every commit.

Triage decision: message text is not part of the public contract for these two refusals, so no risk label and T0. `ArggonManager/docs/json-output.md` does not quote either message (checked with rg on 2026-12-20); the stable surface is the envelope shape, `error.code` and the exit status, all unchanged by this item. Re-triage to `risk-compatibility` if a doc or an in-repo consumer declares the text stable.
