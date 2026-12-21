---
type: task
status: in_progress
id: task-ablation-harness-process-metrics
title: "Ablation harness computes the process metrics d6 names (self-verification compliance, scope discipline, duration, tool calls) per run"
assignee: arggon-delivery-lead
branch: feat/task-ablation-harness-process-metrics
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:42:07.820Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-ablation-harness-process-metrics
---
## Context

Decision d6 (`task-paired-ablation-agent-directed-text`, `decided:` comment `380c339f0`) re-registers the paired ablation on tasks where the carrier history narrative plausibly changes what a maker does, and names the process metrics the first pilot showed to vary: self-verification compliance, scope discipline, duration, tool calls. Measured on 2026-12-21: the harness of PR #907 (`smoke/opencode-ablation.ts` and its modules) computes none of the four. It emits `runs.tsv` with `duration_ms`, `rubric_score`, `refusal_count` and the leakage and reviewer columns (`smoke/paired-ablation-core.ts:14-28`); self-verification compliance, scope discipline and tool calls are not computed anywhere under `smoke/`. A self-verification block parser exists in another harness, `smoke/opencode-maker-contract.ts:148-175`.

Without these metrics the re-registration cannot state a hypothesis it can measure, so this item precedes `task-ablation-re-registration`.

## Acceptance

- [x] The item records its classification under ADR 0017 with reasons, and a spec and a plan are merged before harness code
- [x] Each of the four metrics is defined with its source of truth and emitted per run in the block's machine-readable output, with a unit test per metric
- [x] Self-verification compliance reads the maker's item comment through the same block grammar as `smoke/opencode-maker-contract.ts`, without duplicating the parser
- [x] Scope discipline is defined as the set of paths a run touched outside the task's stated surface, taken from the final diff, with the stated surface recorded per task
- [x] Tool calls are counted from the exported transcript, with what counts as a call written down
- [x] Duration stays the measured wall time of the maker session and is not redefined
- [x] The leakage audit, the graders and the existing `runs.tsv` columns are unchanged, pinned by the existing tests
- [x] `npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-run.test.ts` and `npm run lint` exit 0 on the PR head

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4) and risk triage at claim.
Phase 1, starting now: the spec and the plan only (files under `ArggonManager/docs/specs` and `ArggonManager/docs/plans`), written against the kept pilot's real artifacts. They merge as their own pull request before any harness code (acceptance row 1).
Phase 2, after the four harness bugs of d6 have merged, because they touch the same harness files: the implementation in the spec's order.
Classification under ADR 0017, to be confirmed on the item with the spec: bounded. Precedent is the harness itself (spec 025, plan 021) and the maker-contract harness's self-verification parser; no new subsystem and no interface another system depends on.
Risk triage: no risk trigger, T0. Test harness under `smoke/` and spec documents; no model run in this item.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (a spec and plan whose every metric has a source of truth, with the scope surface corrected against the code)
reviewed: dfdaa006873b5df6e82f7738a9bdb5bc721b3867
impact class: not applicable. Spec and plan documents; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The spec analyze counts are the maker's report.

### the head is clean and the documents pass their gates
command: `git rev-parse HEAD && git status --short && npm run arggon -- spec validate && npx vitest run cli/src/spec-doc-numbers.test.ts cli/src/prose-format.test.ts` in the item worktree
expected: the reviewed head, an empty status, spec validate ok, 22 tests passing
observed: `dfdaa0068`, status empty, `{"ok":true}`, `Test Files 2 passed (2)`, `Tests 22 passed (22)`
exit: 0
does NOT prove: `spec analyze` against the baseline; the maker reports 0 new and 4 unchanged at this head, not reproduced by the lead

### the scope surface names the file where the message is composed
command: read `### Stated surface data` of the spec against `lib/src/tracker-commit.ts`
expected: `lib/src/tracker-commit.ts` and `lib/src/update.ts` named, with the functions and the reason
observed: both named, with `updateCommitMessage` and `trackerCommitMessage`, and the sentence that `maybeCommitUpdate` only selects the verb
exit: 0
does NOT prove: that the harness computes anything yet; this pull request is documents only

- read: both documents at both heads, the per-run tables for the nine kept pilot runs, and the review round.
- the first head was refused for a wrong T1 surface (`lib/src/update.ts` alone) and an undefined provenance of the maker's blocks. The second head corrects both: tests, documentation and generated copies of in-surface sources are never violations; the maker's report region is the dated comment headings the run added to the item.
- two readings the re-registration must carry: under the corrected rules all nine kept runs score 0 scope violations, so T1 does not discriminate on scope either; and self-verification compliance reconciles with the pilot record, 2 of 3 in arm C and none in arms A and B (the maker's first count of 3 of 9 was its miscount).
- acceptance: row 1 is the lead's to tick after the merge, because it requires the documents merged. No other row is claimed by this pull request.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (four process metrics computed per run through pure functions, one shared block parser, and the kept pilot read model-free)
reviewed: 38fbb7da71dbac3322bcc59a990b559d67dfe61c
impact class: not applicable. Test harness under `smoke/`, its fixtures and one line of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-replica.test.ts smoke/ablation-run.test.ts smoke/ablation-graders.test.ts smoke/opencode-maker-contract.test.ts` in the item worktree
expected: the reviewed head, an empty status, every file passing
observed: `ea2eb987cd873beae1b85e2b8652c53005c338e9` before the merge and tick commits, status empty, `Test Files 6 passed (6)`, `Tests 163 passed (163)`
exit: 0
does NOT prove: a live block writing the row while a maker runs; no maker session was started in this item

### the four metrics read the kept pilot, model-free
command: `npx tsx smoke/ablation-reaudit.ts --process-metrics /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica --runs-tsv /tmp/opencode/s9-pilot-20261221T052327Z/out/runs.tsv`
expected: self-verification complete in the two arm C runs and none elsewhere; 0 scope violations on all nine; tool calls and durations per the record
observed: complete with 3 blocks on `T1-t1-e8266c58` and 4 on `T1-t2-a0065f05`, none on the other seven; `scope_violations=0` nine times; `tool_calls` 35, 56, 82, 58, 66, 51, 56, 55, 51 (sum 510, the spec's aggregate); every `duration_ms` equal to the pilot's recorded value
exit: 0
does NOT prove: the classification of a live run's comment; the kept item files are the evidence here

### one parser, no speculative exports
command: `grep -cE "^export (function|const|type)" smoke/self-verification-blocks.ts` and a grep for the parser's former helpers in `smoke/opencode-maker-contract.ts`
expected: the shared module exports its parser and its type only; no second copy of the grammar
observed: `2`; the maker reports no second copy and the maker-contract tests unchanged in what they assert (23 passing)
exit: 0
does NOT prove: byte-level identity of the moved text; the maker moved it verbatim and the tests pin its behavior

- read: the diff of the 15 files, the spec's one added line, and the report's two honest departures: tool calls span 35 to 82 (the spec's example named two transcripts; the lead's brief wrongly generalised them), and one arm C run carries four well-formed blocks, a pre-fix and a post-fix block for each criterion.
- consequence for the re-registered pilot: on T1 the instrument now reads what the first pilot could not. Self-verification: 2 of 3 complete in arm C, 0 of 6 elsewhere. Tool calls by median: A 56, B 51, C 66. Duration by median in ms: A 160,163; B 161,732; C 251,073. Those are nine excluded runs of a broken batch; the record 029 treats them as history, not as a result.
- acceptance: rows 1 to 8 met; the tick commit is exactly seven flips.
