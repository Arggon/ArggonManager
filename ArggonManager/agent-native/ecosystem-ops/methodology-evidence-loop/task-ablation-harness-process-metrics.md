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
