---
type: bug
status: in_progress
id: bug-ablation-harness-session-history-audit
title: "Paired-ablation harness: the session-history audit queries a system-prompt row that opencode v2.6.6 never writes, so every live run is recorded contaminated"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-harness-session-history-audit
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:20:01.417Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-harness-session-history-audit
---
## Context

Requested work: Paired-ablation harness: the session-history audit queries a system-prompt row that opencode v2.6.6 never writes, so every live run is recorded contaminated

The first live exercise of the harness of `task-paired-ablation-agent-directed-harness` (PR #907) recorded all nine runs `contaminated` with `expected exactly one system prompt naming arggon-maker, found 0 of 0`. A read-only audit of the nine kept stores found that opencode v2.6.6 does not persist a system prompt: `session_message` holds rows of type `assistant`, `user` and `idle`, and in one store two `system` rows that are instruction notices, not the prompt. `smoke/ablation-run.ts` reads `session_message WHERE type = 'system'`. Each store held exactly one `session_v2` row whose id equalled the transcript's session id and whose single `type='user'` message began with the stamped prompt.

## Acceptance

- [x] The session-history audit asserts what the store holds: exactly one `session_v2` row, its id equal to the transcript's session id, and its single `type='user'` message starting with the stamped prompt
- [x] A unit test pins the check against a fixture store built from the schema of a kept pilot store, with no credential value in it, and fails on two sessions, a mismatched id and a prompt that differs
- [x] The spec's session-history section names the store's tables and columns as they are
- [x] A harness run over a kept pilot replica passes the corrected audit

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2) and risk triage at claim.
First of the four harness bugs of d6. The other three follow one at a time, because all four touch `smoke/paired-ablation-core.ts` (`bug-ablation-replica-carries-the-experiment-name`, `bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`).
Risk triage: no risk trigger, T0. Test harness under `smoke/` and its spec wording; no model run in this item.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the audit reads what the store holds; the nine kept pilot runs pass it model-free)
reviewed: 906aaa1e1b4f5b6b654b231d65bc8b74b845cb3b
impact class: not applicable. Test harness under `smoke/` and the wording of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The red run is the maker's report.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-run.test.ts smoke/ablation-run-session-history.test.ts smoke/ablation-reaudit.test.ts` in the item worktree
expected: the reviewed head, an empty status, 78 tests passing
observed: `07de2fb488ba34b7efe7f7714249961f0e25e3f0` before the tick and merge commits, status empty, `Test Files 4 passed (4)`, `Tests 78 passed (78)`; the later commits change only this item's file and bring `main` in
exit: 0
does NOT prove: a live maker run; none was started in this item

### the corrected audit passes on the kept pilot
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica`
expected: nine runs, no fault, exit 0
observed: nine lines `T1-t*-<hex>: clean`, then `reaudit passed — 9 run(s), 0 faults`
exit: 0
does NOT prove: that a fresh run behaves like the kept ones; the mode re-reads kept transcripts and stores and writes nothing (the artifact directory still holds its thirteen entries)

### the audit is typed and reads one property
command: read `sessionHistoryFaults` in `smoke/paired-ablation-core.ts`
expected: `sessions: SessionRecord[]`, `session.userMessages` only, no alias names
observed: exactly that; the six-name guess and the loosened parameter type of the first head are gone
exit: 0
does NOT prove: nothing beyond the reading

- read: the diff of the three harness modules, the new re-audit entry and its test, the spec 025 wording, and both heads.
- the first head was refused for an alias-guessing helper and an unverified row 4. The second head adds `--reaudit`, a model-free mode, and runs it over the nine kept runs.
- consequence on the record: the nine pilot runs were faulted 9 of 9 by this instrument defect alone, and on session history they are clean. The other three defects are still open.
- acceptance: rows 1 to 4 met; the tick commit is exactly four flips, and the merge of `main` was resolved in the item file only (ticked rows from the branch, the lead's comment from `main`).
