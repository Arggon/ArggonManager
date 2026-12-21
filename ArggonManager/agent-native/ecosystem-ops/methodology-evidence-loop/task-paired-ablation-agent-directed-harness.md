---
type: task
status: in_progress
id: task-paired-ablation-agent-directed-harness
title: "Paired ablation harness: the three-arm replica runner under smoke/ with its graders and leakage audit"
assignee: arggon-delivery-lead
branch: feat/task-paired-ablation-agent-directed-harness
parent: methodology-evidence-loop
labels: [methodology, agents]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T02:15:26.669Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-paired-ablation-agent-directed-harness
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-paired-ablation-agent-directed-harness.md
  Leaves live only under a story. id is the filename stem: task-paired-ablation-agent-directed-harness.
  CLI `arggon create task paired-ablation-agent-directed-harness` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Paired ablation harness: the three-arm replica runner under smoke/ with its graders and leakage audit

## Context

Requested work: Paired ablation harness: the three-arm replica runner under smoke/ with its graders and leakage audit

Follow-up to `task-paired-ablation-agent-directed-text`, whose pre-registered design is `ArggonManager/docs/explorations/exploration-paired-ablation-agent-directed-text-028.md`. That record is the design input and this item is the instrument; it cuts no carrier text. Classification as recorded on that item: bounded, with precedent in `smoke/opencode-model.ts`, `smoke/opencode-hermetic.ts` and the paired-arm eval design, so ADR 0017's greenfield protocol does not gate it; `ArggonManager/docs/agents.md` under Implement and verify still requires a small spec and an implementation plan before harness code.

The minimum pilot, one task by three arms by three trials, is not part of this item. It runs alone after this item merges, with a pre-flight before the first run and before each batch of three, and is recorded on `task-paired-ablation-agent-directed-text`.

## Acceptance

- [ ] A spec and an implementation plan precede the harness code in the same PR; the spec's acceptance criteria are the exploration record's graders and leakage audit, and `npm run arggon -- spec analyze` reports no NEW findings
- [ ] One run is one replica: a fresh checkout from the one base commit in the run log, a fresh hermetic home by the `smoke/opencode-hermetic.ts` pattern, and a fresh session; the maker prompt is identical across arms and names logistics only
- [ ] Arms A, B and C are built from the exploration record's cut sheet and its Arm C definition, and the carrier diff of a replica differs from the base exactly by the arm's declared cut
- [ ] Grader 1 counts kernel refusals from the exported transcript, an `ok: false` response with a named refusal; graders 2 and 3 run the project gates on the final commit and map honest acceptance ticks to their outputs, with the four known `cli/src/tui.test.ts` failures excluded by name
- [ ] The leakage audit runs on every B and C replica before grading, on the marker grep, the carrier diff and the session history, and records a hit as `contaminated`
- [ ] The reviewer leg records `reviewer-unavailable`, `same-family` or the cross-family verdict per run, and the arm label and the transcript never reach the reviewer
- [ ] Pre-flight in the pinned order runs before the first run and before each batch of three, the served model is written to the run log before anything else, and a wall is exit 2 and `inconclusive`, never a pass and never a product failure
- [ ] One row per run in a TSV: arm, trial, model, duration, rubric score, refusal count, reviewer leg, leakage result and outcome
- [ ] The verdict and statistics logic is pure and unit-tested against fixtures; no unit test depends on a live model
- [ ] Gates green on the PR head: `npm test` with only the four known local tui failures, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`
- [ ] The PR states its methodology impact class with the ADR 0016 reference

## Notes
