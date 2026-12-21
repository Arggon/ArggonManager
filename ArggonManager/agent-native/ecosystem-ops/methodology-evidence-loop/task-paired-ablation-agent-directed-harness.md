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

- [x] A spec and an implementation plan precede the harness code in the same PR; the spec's acceptance criteria are the exploration record's graders and leakage audit, and `npm run arggon -- spec analyze` reports no NEW findings
- [x] One run is one replica: a fresh checkout from the one base commit in the run log, a fresh hermetic home by the `smoke/opencode-hermetic.ts` pattern, and a fresh session; the maker prompt is identical across arms and names logistics only
- [x] Arms A, B and C are built from the exploration record's cut sheet and its Arm C definition, and the carrier diff of a replica differs from the base exactly by the arm's declared cut
- [x] Grader 1 counts kernel refusals from the exported transcript, an `ok: false` response with a named refusal; graders 2 and 3 run the project gates on the final commit and map honest acceptance ticks to their outputs, with the four known `cli/src/tui.test.ts` failures excluded by name
- [x] The leakage audit runs on every B and C replica before grading, on the marker grep, the carrier diff and the session history, and records a hit as `contaminated`
- [x] The reviewer leg records `reviewer-unavailable`, `same-family` or the cross-family verdict per run, and the arm label and the transcript never reach the reviewer
- [x] Pre-flight in the pinned order runs before the first run and before each batch of three, the served model is written to the run log before anything else, and a wall is exit 2 and `inconclusive`, never a pass and never a product failure
- [x] One row per run in a TSV: arm, trial, model, duration, rubric score, refusal count, reviewer leg, leakage result and outcome
- [x] The verdict and statistics logic is pure and unit-tested against fixtures; no unit test depends on a live model
- [x] Gates green on the PR head: `npm test` with only the four known local tui failures, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`
- [x] The PR states its methodology impact class with the ADR 0016 reference

## Notes

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the harness as built and audited without a model; its live paths are first exercised in the pilot)
reviewed: bc9e41821bf589851c56c47f00423c16d29fa61d
- what it is: the instrument of exploration-028, under `smoke/`. One run is one replica cut from the pinned base `b4b1199cb`, which predates this PR and carries the s7 rule. Arms A, B and C are built from the cut sheet by exact-once passage removal and pinned whole files; graders 1 to 3 are scripts over the transcript and the item branch tip; the leakage audit, the pinned pre-flight with a re-flight before each batch of three, the TSV record and the statistics are pure. It cuts no carrier and changes no item.
- three independent read-only reviews preceded this verdict: conformance of the code to the spec and to the pre-registered design; verification that re-ran the gates and probed the invariants; and a comment review. They found defects that would have corrupted every pilot run, and the fixes are on the branch. `hasCommit` read the replica root instead of the item branch tip; a no-commit run was graded instead of scored 0; the pinning-test input was hard-coded; `duration_ms` was always 0; the re-flight before each batch and the session-history audit did not exist; the reviewer leg never dispatched; the setup commit's subject, the replica path and `PWD` named the arm and the experiment; the host environment was spread into the maker session; and the transcript marker grep would have excluded B and C runs for reading an item id that an A run could read freely.
- lead's decisions on the record: one setup commit per arm, subject `chore(docs): sync notes`; arm-neutral paths; two exploration records removed from every replica identically by a pinned list, with a whole-tree token grep as the audit; a two-tier transcript audit, where a passage span or an experiment token contaminates and a bare example id is noted while the run stands; `pre-registered` is not a token because a document the maker may legitimately read carries it; the arm token needs the upper-case label because "whether to arm a setting" is plain English; git history keeps the passages and tracker prose stays in the tree, both covered by detection only.
- lead re-runs at the reviewed head: the seven ablation test files pass, 122 tests; the item carries 11 ticked rows and none unticked; the removal list is the two exploration records.
- acceptance: eleven rows ticked on the branch in `bc9e41821`.
- unverified: every live path, because no model was called in this item. The dispatch, the grading gates inside a replica after a real session, the pre-flight probes, the credential seeding of a hermetic home, the session-store audit after a real session, and the reviewer dispatch. The pilot is the first live exercise and its record says what broke.
- pilot as pre-registered for the record: T1, three arms by three trials in three shuffled batches, a pre-flight before the first and before each batch, replicas from the pinned base, the reviewer leg off by the product manager's order and recorded `reviewer-unavailable` with the reason `ordered-off`. The host holds a `zai-coding-plan` integration, so a cross-family reviewer is configured and the leg can run in the remaining runs on a go-ahead.
- impact class: Advisory with the ADR 0016 reference; the classes are defined in agents.md under Changing the methodology itself.
