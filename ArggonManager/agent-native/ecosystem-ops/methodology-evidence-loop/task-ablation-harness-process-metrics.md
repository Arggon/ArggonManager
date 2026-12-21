---
type: task
status: todo
id: task-ablation-harness-process-metrics
title: "Ablation harness computes the process metrics d6 names (self-verification compliance, scope discipline, duration, tool calls) per run"
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Decision d6 (`task-paired-ablation-agent-directed-text`, `decided:` comment `380c339f0`) re-registers the paired ablation on tasks where the carrier history narrative plausibly changes what a maker does, and names the process metrics the first pilot showed to vary: self-verification compliance, scope discipline, duration, tool calls. Measured on 2026-12-21: the harness of PR #907 (`smoke/opencode-ablation.ts` and its modules) computes none of the four. It emits `runs.tsv` with `duration_ms`, `rubric_score`, `refusal_count` and the leakage and reviewer columns (`smoke/paired-ablation-core.ts:14-28`); self-verification compliance, scope discipline and tool calls are not computed anywhere under `smoke/`. A self-verification block parser exists in another harness, `smoke/opencode-maker-contract.ts:148-175`.

Without these metrics the re-registration cannot state a hypothesis it can measure, so this item precedes `task-ablation-re-registration`.

## Acceptance

- [ ] The item records its classification under ADR 0017 with reasons, and a spec and a plan are merged before harness code
- [ ] Each of the four metrics is defined with its source of truth and emitted per run in the block's machine-readable output, with a unit test per metric
- [ ] Self-verification compliance reads the maker's item comment through the same block grammar as `smoke/opencode-maker-contract.ts`, without duplicating the parser
- [ ] Scope discipline is defined as the set of paths a run touched outside the task's stated surface, taken from the final diff, with the stated surface recorded per task
- [ ] Tool calls are counted from the exported transcript, with what counts as a call written down
- [ ] Duration stays the measured wall time of the maker session and is not redefined
- [ ] The leakage audit, the graders and the existing `runs.tsv` columns are unchanged, pinned by the existing tests
- [ ] `npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-run.test.ts` and `npm run lint` exit 0 on the PR head

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4) and risk triage at claim.
Phase 1, starting now: the spec and the plan only (files under `ArggonManager/docs/specs` and `ArggonManager/docs/plans`), written against the kept pilot's real artifacts. They merge as their own pull request before any harness code (acceptance row 1).
Phase 2, after the four harness bugs of d6 have merged, because they touch the same harness files: the implementation in the spec's order.
Classification under ADR 0017, to be confirmed on the item with the spec: bounded. Precedent is the harness itself (spec 025, plan 021) and the maker-contract harness's self-verification parser; no new subsystem and no interface another system depends on.
Risk triage: no risk trigger, T0. Test harness under `smoke/` and spec documents; no model run in this item.
