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

- [x] skills/arggon-cli/evals/run.mjs derives the commands in two arms, with the skill and without it (commands from --help and the README only, skill tree removed), one fresh session per arm per trial, all 19 cases
- [x] --trials N with N of at least 3 repeats each arm and reports per-case pass counts per arm, the difference in percentage points, n and variance
- [x] The harness change is unit-tested without model calls
- [x] The paired runs (six sessions at N of 3) were executed after a passed pre-flight and the round appended to skills/arggon-cli/EVALS.md with the model recorded, or the PR is held with the blocker named paired runs pending provider quota
- [x] If the difference is zero or negative, a follow-up item to shrink SKILL.md is filed and SKILL.md is not shrunk in this PR; the eval is fixed before the skill is tuned
- [x] The PR states its methodology impact class for the files under skills/arggon-cli

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s11`).
Build, then run if a model can. `skills/arggon-cli/evals/run.mjs` gains the `without` baseline arm and `--trials N` (N at least 3); one fresh session per arm per trial deriving all 19 cases; per-case pass counts per arm, the difference in percentage points, n and variance; the harness change unit-tested without model calls. The paired runs are six sessions and wait for the pre-flight; otherwise the PR is held with the blocker named. Fix the eval before tuning the skill: if the difference is zero or negative, a follow-up item to shrink `SKILL.md` is filed and nothing is shrunk here.
Risk triage: no risk trigger, T0.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the build; the merge is held for the paired run)
reviewed: c4c052bdebe5d14d833cfc2eab0a1f283c25b49b
- read: `skills/arggon-cli/evals/harness.mjs` (378 lines and its exports), the `run.mjs` change, `smoke/arggon-evals-harness.test.ts` (15 tests), PR #900.
- what this changes about the eval: the existing runner never started a model. Its 19 cases were hardcoded argv run against a fixture, its header claimed the commands were derived from `SKILL.md` while reading none, and the rounds in `EVALS.md` were recorded by hand. The paired round is new: one fresh session per arm per trial, the `without` arm mirroring the E19 skill-tree removal. Script mode stays behind the flags.
- lead re-runs at the reviewed head: `npx vitest run smoke/arggon-evals-harness.test.ts` exit 0 (15 tests); `npm run lint`, `npm run lint:structure`, `npm run test:structure` exit 0; `node skills/arggon-cli/evals/run.mjs --help` exit 0; `--trials 2` exit 2 with a usage line; after `npm run build`, the bare script mode runs end to end with exit 0 and `22 passed, 0 failed`; prettier clean on the three files.
- impact class: Advisory (eval tooling under `skills/arggon-cli/evals/`, not a generated copy). The PR body first said "low", which is not a class; the lead corrected it to Advisory.
- acceptance: rows 1, 2, 3 and 6 are met and ticked on the branch by a script that ticks only named rows of the live section. Row 4 (the paired runs) and row 5 (the verdict on the difference) stay unticked until the paired round runs, alone, after the live run of `task-maker-self-verification-contract`. The PR is not merged before that. If the round meets the provider wall it is held with the blocker named paired runs pending provider quota.
- the command for the round: `node skills/arggon-cli/evals/run.mjs --trials 3 --arm both --model opencode/deepseek-v4.1-flash-free`, expected 30 to 60 minutes, hard bound 90, exit 2 for inconclusive.
- unverified: prompt effectiveness, and wall detection against the live provider.

### 2026-12-21 @arggon-delivery-lead
verdict: approve
reviewed: 76f773caf48e7288f25b4ed64cb25a65cb059ca9
- read: the round log `paired-1-deepseek-v4.1-flash.log`, the 42 lines appended to `skills/arggon-cli/EVALS.md`, PR #900. The build was approved earlier at `c4c052bde`; this verdict adds the paired round.
- the round, alone, on the first model of the product manager's order, the pinned default `opencode-go/deepseek-v4.1-flash` (this harness is not hermetic, and the model served): 2026-12-20 22:15:36 to 22:23:51 local, about 8 minutes, runner exit 0, 0 inconclusive. Six conclusive sessions, three per arm.
- command: `node skills/arggon-cli/evals/run.mjs --trials 3 --arm both --model opencode-go/deepseek-v4.1-flash` / expected: per-arm pass counts, the difference, n and variance / observed: with skill 57 of 57 (100.0 percent), without skill 57 of 57 (100.0 percent), difference +0 percentage points, sample variance 0 for both arms, every case 3 of 3 in both arms / exit: 0
- what that means: on this eval, with this model, the skill adds nothing measurable to command derivation. `--help` and the README alone were enough for all 19 cases in all three trials. That is either a skill whose command content is redundant with the CLI's own help, or an eval too easy to discriminate; one model at n of 3 cannot tell which.
- acceptance row 5 is therefore the branch taken: the difference is zero, so a follow-up item is filed (`task-skill-evals-no-lift-shrink-or-sharpen`) and `SKILL.md` is not touched in this PR.
- lead re-runs at the reviewed head: `npx vitest run smoke/arggon-evals-harness.test.ts` exit 0 (15 tests); `npm run lint`, `lint:structure`, `test:structure` exit 0; prettier clean on the four files; the bare script round still reports `22 passed, 0 failed`.
- impact class: Advisory (eval tooling and its round record under `skills/arggon-cli/evals/` and `EVALS.md`; no carrier, template or skill instruction changes).
- acceptance: rows 1 to 6 are met and ticked on the branch by a script that ticks only named rows of the live section.
- unverified: one model, n of 3, one round; the without arm's derivation route is not inspectable, because the runner removed its fixtures on the clean exit, so "used only help and README" rests on the prompt contract and the deleted skill tree, not on a transcript audit.
