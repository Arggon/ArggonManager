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

- [ ] An exploration record under ArggonManager/docs/explorations pre-registers the design: the task set, the three arms (status quo, carriers without the history narrative, root minimum), deterministic graders, the reviewer of another model family with its fallback, the transcript audit for leakage, and the budget cap of at most 2 tasks by 3 arms by 5 trials (30 maker runs plus their reviews), with the model of each run recorded
- [ ] Its Decision section holds the pruning rule: a text set is cut only if the arm without it is not worse (median rubric score not lower and kernel-refusal count not higher); a 0 percent pass means a broken task or grader; n and variance are reported
- [ ] The item records its classification under ADR 0017 with reasons
- [ ] Either the runs were executed after a passed pre-flight and the results are recorded with n, variance and the model per run, or the record states not run with the pre-flight evidence, ready for a fresh orchestrator
- [ ] Nothing is cut in this item; any cut is a follow-up PR through the normal loop

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s9`).
Write, do not run, until a pre-flight passes. The exploration record under `ArggonManager/docs/explorations` pre-registers: the task set; three arms (status quo, carriers without the history narrative, root minimum); deterministic graders; the reviewer of another model family with its fallback; the transcript audit for leakage; the budget cap of at most 2 tasks by 3 arms by 5 trials, 30 maker runs plus their reviews; the model of each run recorded. Its Decision section holds the pruning rule.
Risk triage: no risk trigger, T0.
