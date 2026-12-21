---
type: bug
status: in_progress
id: bug-ablation-replica-leaks-experiment-to-maker
title: "Paired-ablation replica leaks the experiment to the maker: the identity is named ablation-maker, and the maker's shell sees the host's process table"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-replica-leaks-experiment-to-maker
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T18:07:42.985Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-replica-leaks-experiment-to-maker
---
## Context

Found by the first attempt of the re-registered pilot (record 029, task T3, seed 804527): four of four runs were contaminated by the experiment token, through two channels, and the audit excluded all four.

1. The harness names the replica's git identity `ablation-maker` (PR #922), so every maker's own `arggon comment` and `arggon handoff` echoes `@ablation-maker` into its transcript: two tier-one hits in each run, in every arm. The instrument faults every run by construction.
2. The maker's shell sees the host's process table: two of the four makers ran `ps aux` or `ps -eo` and read the orchestrator's own command line, `tsx smoke/opencode-ablation.ts --block --task T3 --trials 3 --seed ...`, the experiment's name and design in one line. The first registration's isolation (hermetic home, replica directory, environment allow-list) never covered the process view.

## Acceptance

- [x] The replica's git identity carries neither the experiment token nor any word of the design, proven by a test that runs a `comment` and a `handoff` in a built replica and asserts the transcript audit finds no token in their output
- [x] A maker session cannot see the orchestrator: the session runs with a process view of its own only (a PID namespace or an equivalent the harness states), proven by a model-free check that lists processes from inside the session's sandbox and does not find the harness's command line
- [x] The spec's isolation section states both channels and their mitigation, and the leakage audit's AC names the identity check
- [x] A dry run of each arm passes the built-in checks, including the new ones, and `--reaudit` over the kept pilot still reads 9 runs and 0 faults
