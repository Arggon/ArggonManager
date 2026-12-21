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

### 2026-12-21 @arggon-delivery-lead
verdict: approve (both leak channels closed at their source: a neutral identity, and a process view of the session's own)
reviewed: 1c24b0e6b42372d58191cf271e23560f5c655141
impact class: not applicable. Test harness under `smoke/` and the wording of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-replica.test.ts smoke/ablation-run.test.ts smoke/ablation-graders.test.ts smoke/paired-ablation-fixtures.test.ts` in the item worktree
expected: an empty status and every file passing
observed: `2bf640588568caa77cb8565623387fb2fafa2b19` before the merge and tick commits, status empty, ` Tests 190 passed (190)`
exit: 0
does NOT prove: a real maker session inside the namespace; none was started in this change

### an arm builds with both new checks green
command: `ABLATION_TMP_DIR=/tmp/opencode/arggon-stage4/leak/replicas npm run smoke:opencode:ablation --silent -- --dry-run --arm A --task T3`
expected: the identity check and the process-view check read ok beside the T3 probe; the dry run passes with no session dispatched
observed: `ok identity check (comment+handoff under the session env echo no experiment token)`; `ok process-view check (host processes invisible from the session sandbox)`, `ps -e -o cmd listed 2 processes, all the namespace's own`; `ok T3 defect re-introduced (envelope probe red on the patched tree)`; `passed — arm A replica audited (dry-run: no session dispatched)`
exit: 0
does NOT prove: arms B and C at the lead's hand (the maker ran both with the same two rows ok); nor a live session: the check wraps a process listing through the same wrapper, not `opencode` itself

### the identity and the wrapper, by reading
command: `grep` over `smoke/ablation-replica.ts` and `smoke/ablation-run.ts`
expected: no `ablation-maker` left; the session spawn wrapped in `unshare --user --map-current-user --pid --fork --mount-proc=/proc`; a named refusal before dispatch
observed: the identity is `arggon-maker <arggon-maker@example.com>`, the login the stamped prompt already gives the maker; the spawn goes through one wrapped command; a refused namespace yields `pid-namespace-unavailable` before any dispatch
exit: 0
does NOT prove: the timeout path inside the namespace, which the maker names as an orphan-process risk, not a leak

- read: the diff of the six files, the two new tests and their red runs (the identity test red on `ablation-maker` with `@ablation-maker` in the output; the process-view tests red with no wrapper), the spec's two isolation items and AC 9.
- consequence for the pilot: the first attempt's four runs stay excluded as recorded. The rerun will be the first live session inside the namespace; its pre-flight is the proof that a served model answers from there.
- acceptance: rows 1 to 4 met; four flips.
