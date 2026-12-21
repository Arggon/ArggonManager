---
type: task
status: in_progress
id: task-paired-ablation-agent-directed-text
title: "Paired ablation of agent-directed text: pre-registered design and exploration record, runs only when a model is served"
assignee: arggon-delivery-lead
branch: feat/task-paired-ablation-agent-directed-text
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T00:08:23.994Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-paired-ablation-agent-directed-text
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-paired-ablation-agent-directed-text.md
  Leaves live only under a story. id is the filename stem: task-paired-ablation-agent-directed-text.
  CLI `arggon create task paired-ablation-agent-directed-text` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Paired ablation of agent-directed text: pre-registered design and exploration record, runs only when a model is served

## Context

Requested work: Paired ablation of agent-directed text: pre-registered design and exploration record, runs only when a model is served.

## Acceptance

- [x] An exploration record under ArggonManager/docs/explorations pre-registers the design: the task set, the three arms (status quo, carriers without the history narrative, root minimum), deterministic graders, the reviewer of another model family with its fallback, the transcript audit for leakage, and the budget cap of at most 2 tasks by 3 arms by 5 trials (30 maker runs plus their reviews), with the model of each run recorded
- [x] Its Decision section holds the pruning rule: a text set is cut only if the arm without it is not worse (median rubric score not lower and kernel-refusal count not higher); a 0 percent pass means a broken task or grader; n and variance are reported
- [x] The item records its classification under ADR 0017 with reasons
- [x] Either the runs were executed after a passed pre-flight and the results are recorded with n, variance and the model per run, or the record states not run with the pre-flight evidence, ready for a fresh orchestrator
- [x] Nothing is cut in this item; any cut is a follow-up PR through the normal loop

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s9`).
Write, do not run, until a pre-flight passes. The exploration record under `ArggonManager/docs/explorations` pre-registers: the task set; three arms (status quo, carriers without the history narrative, root minimum); deterministic graders; the reviewer of another model family with its fallback; the transcript audit for leakage; the budget cap of at most 2 tasks by 3 arms by 5 trials, 30 maker runs plus their reviews; the model of each run recorded. Its Decision section holds the pruning rule.
Risk triage: no risk trigger, T0.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the record is complete; nothing is run)
reviewed: e3451fec1e66796e3f067ead81921a0990549d4c
- read: `ArggonManager/docs/explorations/exploration-paired-ablation-agent-directed-text-028.md` in full before the status section was added: the classification, the question, the cut sheet with the three arms by file and section, the task set (two candidates with ids and a reserve), isolation, four graders each with a source of truth, the leakage audit, the budget cap, the threats to validity, the run order for a fresh orchestrator, and the Decision section.
- the Decision section carries the pruning rule verbatim: cut only if the arm without the text is not worse, median rubric score not lower and kernel-refusal count not higher; a 0 percent pass rate voids the result as a broken task or grader; every number with n and variance. It files no ADR: the cut, if any, is decided by the runs.
- the cross-family reviewer leg has a declared fallback (`reviewer-unavailable`, then `same-family`, which is excluded from the verdict statistic) and is never folded into the rubric score.
- classification under ADR 0017 (acceptance row 3): bounded, with precedent (the smoke probes, `smoke/opencode-model.ts`, the paired-arm eval design), so the greenfield protocol does not gate this record. The maker's reading, which the lead shares after reading the same sections: the harness itself is a non-trivial feature under `agents.md` §Implement and verify and owes a small spec and a plan before any harness code.
- impact class: Advisory, stated in the PR body (one exploration record; no carrier, template or skill file).
- maker checks at `e3451fec1`: `arggon validate` 0; `spec validate` 0 (38 docs); `spec analyze` 0, the same 4 pre-existing findings in other specs and none from this record; `npm run lint` 0; `npm run test:structure` 0; doc-contract tests 0 (30 and 22 tests); prettier clean on the record. The full `npm test` was not run for this docs-only change; the required CI check `cli` on this head is the full run.
- lead re-runs at the reviewed head: `npm run arggon -- spec validate` exit 0 (38 docs, 0 warnings); `spec analyze` exit 0, 4 findings across 24 specs, none naming this record; `npx vitest run cli/src/spec-doc-numbers.test.ts cli/src/prose-format.test.ts` exit 0 (22 tests); prettier check clean.
- acceptance: rows 1, 2 and 3 met by the record and this classification; row 4 met by its dated Run status (not run, with the pre-flight evidence); row 5 met, nothing is cut.
- the five live rows are ticked on the branch by a script that ticks only the first `## Acceptance` section and proves the diff is exactly five flips, all before the first dated comment heading, with the kernel agreeing.
- after the merge `spec analyze` will report this record as `DECISION-PENDING-EXPLORATION` once it is seven days old, by design, until the runs decide.
- unverified: the cut sheet's per-passage boundaries are defined but unexercised until a harness runs.
