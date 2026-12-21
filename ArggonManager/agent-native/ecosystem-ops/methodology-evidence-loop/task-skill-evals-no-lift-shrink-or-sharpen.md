---
type: task
status: todo
id: task-skill-evals-no-lift-shrink-or-sharpen
title: "Paired eval round P1 shows no skill lift: the model derives all 19 commands from --help and the README alone (57 of 57 in both arms), so shrink SKILL.md or sharpen the eval until it discriminates"
parent: methodology-evidence-loop
labels: [evals, skill]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-skill-evals-no-lift-shrink-or-sharpen.md
  Leaves live only under a story. id is the filename stem: task-skill-evals-no-lift-shrink-or-sharpen.
  CLI `arggon create task skill-evals-no-lift-shrink-or-sharpen` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Paired eval round P1 shows no skill lift: the model derives all 19 commands from --help and the README alone \(57 of 57 in both arms\), so shrink SKILL.md or sharpen the eval until it discriminates

## Context

Requested work: Paired eval round P1 shows no skill lift: the model derives all 19 commands from --help and the README alone \(57 of 57 in both arms\), so shrink SKILL.md or sharpen the eval until it discriminates.

## Acceptance

- [ ] Either SKILL.md is shrunk to what a model cannot get from --help and the README, with a second paired round showing the shrunk skill is not worse, or the eval cases are sharpened so that the without arm fails some of them and the lift becomes measurable
- [ ] The next paired round records provider, model, n and variance, and runs at least 3 trials on at least 2 model families
- [ ] A comment says which option was taken and why, and quotes round P1 (2026-12-20, opencode-go/deepseek-v4.1-flash, 57 of 57 in both arms, plus 0 percentage points)

## Notes
