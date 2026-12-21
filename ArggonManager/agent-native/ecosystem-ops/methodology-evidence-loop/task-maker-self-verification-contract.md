---
type: task
status: in_progress
id: task-maker-self-verification-contract
title: "Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff"
assignee: arggon-delivery-lead
branch: feat/task-maker-self-verification-contract
parent: methodology-evidence-loop
labels: [methodology, agents]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T00:08:10.302Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-maker-self-verification-contract
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-maker-self-verification-contract.md
  Leaves live only under a story. id is the filename stem: task-maker-self-verification-contract.
  CLI `arggon create task maker-self-verification-contract` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff

## Context

Requested work: Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff.

## Acceptance

- [ ] The three maker templates (opencode, zcode, claude) tell a dispatched maker to post first one bounded comment restating the problem in its own words and the smallest change that satisfies the acceptance contract, and before handoff a self-verification report in the existing verifier grammar: per live acceptance criterion one block with the criterion heading, command, expected, observed (trimmed to the decisive lines) and exit; items handled inline are untouched
- [ ] For bug items the report carries a red to green pair: the same check failing on the pre-fix state and passing on the new one, stated in the project gate terms
- [ ] The rule home is ArggonManager/docs/references/orchestration.md only; agents.md, engineering.md and convention.md are untouched; agents.md stays at or under 20,480 bytes; npm run context:report -- --strict and npm run workflow:check exit 0
- [ ] One grammar, no second format, no new tool and no new command: the verifier grammar is reused as is, and the reviewer prompt is unchanged unless it must point at the maker report (the PR says which)
- [ ] ADR 0021 section 6 carries a dated amendment note recording the contract change and the ADR text is not rewritten
- [ ] A test pins the new lines of each maker template, and the generated agent files are byte-equal after npm run arggon -- init, npm run skills:sync and npm run workflow:sync
- [ ] Unit and structure gates are green on the PR head: npm test with only the four known local tui failures, npm run lint, npm run lint:structure, npm run test:structure, npm run build, npm run check:plugin
- [ ] Live run, merge blocker: a real dispatched-maker run, alone, on one bug and one task fixture item shows the restatement comment and the self-verification blocks on the item before any verdict; if no model can carry it this row stays unticked and the PR is not merged, with the blocker named live run pending provider quota
- [ ] The PR states its methodology impact class, Behavioral with the ADR 0016 reference

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 2, `s7`).
Goal and contract: the live acceptance rows below. The rule's home is `ArggonManager/docs/references/orchestration.md` only; `agents.md`, `engineering.md` and `convention.md` are not touched, so this item stays file-disjoint from `task-carrier-lint-no-volatile-facts`. The three maker templates under `templates/docs/{opencode,zcode,claude}/agents/`, a dated amendment note on ADR 0021 section 6, a pinning test, and the `arggon init`, `skills:sync` and `workflow:sync` refresh belong to this item.
Row 8, the live run, is a merge blocker. It is never replaced by unit evidence. If the pre-flight finds no model that can carry it, the row stays unticked, the verdict names the blocker "live run pending provider quota", the PR is not merged and the item is parked.
Measurement: the re-registered d3 rule on the story, over the first 30 items whose first verdict is dated after this item merges.
Risk triage: no risk trigger, T0. Templates and one reference change; no permission, schema, CI or dependency change.
