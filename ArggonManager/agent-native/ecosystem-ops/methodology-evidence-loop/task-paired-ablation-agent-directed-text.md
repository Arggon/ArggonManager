---
type: task
status: done
id: task-paired-ablation-agent-directed-text
title: "Paired ablation of agent-directed text: pre-registered design and exploration record, runs only when a model is served"
assignee: arggon-delivery-lead
branch: feat/task-paired-ablation-agent-directed-text
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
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

### 2026-12-21 @arggon-delivery-lead
pilot record, batch 1: inconclusive by instrument defect. 9 runs recorded, 0 scoreable.
- as pre-registered at the minimum count: T1, arms A, B and C, three trials in three shuffled batches (seed 804526), a pre-flight before the first and before each batch; the harness of PR #907 at `f33ea8fb7ec7ce0d573e47f1c884b32afc014833`; replicas from the pinned base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`; the reviewer leg off by the product manager's order, recorded `reviewer-unavailable` with the reason `ordered-off` on every row; alone, from a clean clone, 1910 s, exit 1.
- served model: `opencode-go/deepseek-v4.1-flash`, the first candidate, at the pre-flight and at both re-flights. No wall, no timeout. Every session carried it.
- outcome: every run `contaminated`; both pair verdicts `median null vs null, refusals null vs null`, void. No median exists, so the pruning rule cannot be read.
- causes, from a read-only audit of the kept artifacts. One: the session-history audit reads a system-prompt message that opencode v2.6.6 never writes; 9 of 9 runs faulted on it, and every store held exactly one session whose id equalled the transcript's and whose single user message was the stamped prompt. Two: the experiment token "ablation" in 7 of 9 transcripts, every hit a `git log` commit subject or diffstat file name naming this experiment's own tracker items; no maker opened a file describing the design. Three: the replicas have no origin remote, so `arggon start --worktree` failed its push in most runs and makers recovered by setting a git identity and retrying. Four, found on re-reading: the pinning-test detector misses the assertion shape all nine makers used.
- sensitivity reading of the same nine runs, not a pre-registered result and excluded from every statistic: with the session check corrected, 9 of 9 clean; with the two item ids masked, 7 of 9 free of the token, the other two hit by a diffstat file name and a base-history commit subject; the four gates exit 0 on all nine final commits, vitest 44 passed in each; by reading, all nine fix T1 on the item branch with the cancelled verb, the mapping and a test asserting the cancelled subject, so T1 has a ceiling and its rubric cannot separate the arms.
- kernel refusals, all of the claim-conflict signature on the failed claim pushes: A 0, 1, 4; B 1, 4, 4; C 4, 4, 5. In this batch the count measures how often a maker retried a claim.
- duration in ms: A 302524, 160163, 101165, median 160163; B 129322, 161732, 200918, median 161732; C 251073, 307226, 150107, median 251073.
- the s7 self-verification contract, carried in every arm's agent file, was followed with per-criterion blocks before the handoff by 2 makers of 3 in arm C and by 0 of 3 in A and 0 of 3 in B. Three per arm; suggestive, nothing more.
- kept artifacts: `/tmp/opencode/s9-pilot-20261221T052327Z` on the orchestrator host: `runs.tsv`, the run log, per-run evidence, the nine final diffs, nine replicas with transcripts and stores, and the sensitivity reading under `out/sensitivity/`.
- follow-ups: `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`, `task-paired-ablation-agent-directed-pilot-rerun`.

### 2026-12-21 @arggon-delivery-lead
decide: d6, the paired ablation's task set and metrics before any further maker runs

**The question.** All nine pilot runs solved T1. If every arm solves the task, the rubric cannot separate the arms, and the remaining 21 sessions would buy medians that are equal by construction. Should the remaining runs stay as pre-registered, be re-registered on a task set and metrics that can discriminate, or be dropped?

**Why it matters.** The ablation exists to decide, by measurement, whether the history narrative in the carriers can be cut. A measurement whose rubric reads equal on every arm decides nothing, and the pruning rule then falls back on the refusal count, which this batch showed to be a measure of the harness.

**The options.**
- A. Stay as pre-registered. Fix the four harness bugs, re-run the nine-run pilot on T1, then the two-task by three-arm by five-trial runs. Consequence: 30 more maker sessions, a rubric that will most likely read equal, and a verdict resting on refusals and durations.
- B. Re-register first. Fix the harness, then re-register the task set on tasks where the history narrative plausibly changes what a maker does, and name the process metrics this pilot showed to vary: self-verification compliance, scope discipline, duration, tool calls. Consequence: one more pre-registration record before the first run, and a pilot with the power to show an effect.
- C. Drop the ablation. Cut nothing and record the design as not run beyond the pilot, with this record as the evidence. Consequence: no further sessions, and the carriers stay as they are.

**The recommendation.** B. The pilot cost nine sessions and showed that T1 cannot separate the arms. Spending 21 more on the same rubric would repeat that result with more decimal places.

**The strongest argument against.** The process metrics that varied come from nine excluded runs, three per arm. Two of three against zero of six is suggestive and nothing more, and re-registering on metrics chosen after seeing the data is how a pre-registration loses its force. A re-registration would need its own pilot before the full runs.

**The default.** If no answer arrives by 2027-01-17, no further runs start and this design stays on record as not run beyond the pilot. Nothing is spent without a `decided:` comment.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: B: re-register the task set and metrics first, with its own pilot before any full runs (product owner, in session 2026-12-21; the owner's words: "ok", quoting "B.").
Reason on record: all nine pilot runs solved T1, so the rubric cannot separate the arms and the remaining sessions would buy medians equal by construction.
Scope: the four harness bugs close first, a dated re-registration record merges before the first new run with its own hypotheses and thresholds, and the pilot runs at the minimum count, alone. Nothing is cut, and the full runs wait for the product manager's go-ahead after the pilot report. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does; the work is `task-ablation-re-registration`.

### 2026-12-21 @arggon-delivery-lead
owner decision at Gate C (recorded by the delivery lead, Stage 4, 2026-12-21; the product manager relayed it in session): the full runs are not authorized. Nothing is cut. The reasons, on the measured numbers:
1. The rubric reads the same in every arm on both pilots. T1: all nine runs solved it. T3: two of three checks in every arm, the third failing everywhere because no maker touched a test. The outcome metric has no discriminating power on the available tasks.
2. Under the re-registration rule exactly one task qualifies, so the two-task design cannot run as pre-registered without widening the rule after seeing data.
3. A null result on tasks that never tempt the mistakes the narrative guards against cannot justify cutting text whose value is protective.

### both pilots, in one place
- Pilot 1, T1, seed 804526, record 028: nine runs, none scoreable at the time (session-history instrument defect on all nine); every run solved T1; rubric 2 of 3 on every tip once the detector sees the makers' assertion shapes, the first check reading the cancelled subject on all nine tips when re-run; kernel refusal counts measured the instrument (one failed push per run, six runs with no successful claim).
- Pilot 2, T3, seed 804528, record 029: nine runs, eight conclusive (one arm A run excluded by a marker phrase that lives in a file no arm cuts, filed as `bug-ablation-marker-phrase-not-unique-to-cut-passages`); rubric 2 of 3 in every arm; kernel refusals 0 everywhere; duration medians A 170,064 ms (n 2), B 166,649 (n 3), C 120,950 (n 3); tool-call medians 42, 42, 43; scope violations 0 everywhere.

### the self-verification metric is not applicable, in both pilots
The pilot's maker did not run under the `arggon-maker` contract. The harness dispatches the maker session as `opencode run --standalone --model <model> --format json --auto <prompt>` with no `--agent`, so the session runs under the default agent with the stamped prompt, which asks for a plain `comment` with the evidence, not for the contract's blocks. The contract exists in every replica (`.opencode/agents/arggon-maker.md` at the base, mode `subagent`) and nothing selects it. So the process metric "self-verification compliance" measures unprompted behaviour here and is labelled not applicable in every table, never "not followed": pilot 1's 2 of 3 in arm C and 0 of 6 elsewhere, and pilot 2's 0 of 8, are makers writing or not writing blocks nobody asked them for. These pilots carry no signal for the d3 window. Filed as `bug-ablation-maker-session-not-dispatched-under-the-maker-contract`.

The item stays `blocked`; the handoff names this decision. Brief d8 follows in the next comment.
