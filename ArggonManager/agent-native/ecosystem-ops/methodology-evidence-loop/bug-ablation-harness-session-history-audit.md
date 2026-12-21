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

- [ ] The session-history audit asserts what the store holds: exactly one `session_v2` row, its id equal to the transcript's session id, and its single `type='user'` message starting with the stamped prompt
- [ ] A unit test pins the check against a fixture store built from the schema of a kept pilot store, with no credential value in it, and fails on two sessions, a mismatched id and a prompt that differs
- [ ] The spec's session-history section names the store's tables and columns as they are
- [ ] A harness run over a kept pilot replica passes the corrected audit
