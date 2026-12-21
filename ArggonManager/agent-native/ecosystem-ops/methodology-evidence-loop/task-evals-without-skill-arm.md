---
type: task
status: in_progress
id: task-evals-without-skill-arm
title: "Evals with a without-skill arm: derive the 19 commands with and without the skill over N trials and report the difference"
assignee: arggon-delivery-lead
branch: feat/task-evals-without-skill-arm
parent: methodology-evidence-loop
labels: [evals, skill]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T00:08:37.640Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-evals-without-skill-arm
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-evals-without-skill-arm.md
  Leaves live only under a story. id is the filename stem: task-evals-without-skill-arm.
  CLI `arggon create task evals-without-skill-arm` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Evals with a without-skill arm: derive the 19 commands with and without the skill over N trials and report the difference

## Context

Requested work: Evals with a without-skill arm: derive the 19 commands with and without the skill over N trials and report the difference.

## Acceptance

- [ ] skills/arggon-cli/evals/run.mjs derives the commands in two arms, with the skill and without it (commands from --help and the README only, skill tree removed), one fresh session per arm per trial, all 19 cases
- [ ] --trials N with N of at least 3 repeats each arm and reports per-case pass counts per arm, the difference in percentage points, n and variance
- [ ] The harness change is unit-tested without model calls
- [ ] The paired runs (six sessions at N of 3) were executed after a passed pre-flight and the round appended to skills/arggon-cli/EVALS.md with the model recorded, or the PR is held with the blocker named paired runs pending provider quota
- [ ] If the difference is zero or negative, a follow-up item to shrink SKILL.md is filed and SKILL.md is not shrunk in this PR; the eval is fixed before the skill is tuned
- [ ] The PR states its methodology impact class for the files under skills/arggon-cli

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s11`).
Build, then run if a model can. `skills/arggon-cli/evals/run.mjs` gains the `without` baseline arm and `--trials N` (N at least 3); one fresh session per arm per trial deriving all 19 cases; per-case pass counts per arm, the difference in percentage points, n and variance; the harness change unit-tested without model calls. The paired runs are six sessions and wait for the pre-flight; otherwise the PR is held with the blocker named. Fix the eval before tuning the skill: if the difference is zero or negative, a follow-up item to shrink `SKILL.md` is filed and nothing is shrunk here.
Risk triage: no risk trigger, T0.
