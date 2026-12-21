---
type: bug
status: in_progress
id: bug-ablation-replica-has-no-origin-remote
title: "Paired-ablation replicas have no origin remote, so arggon start --worktree fails its push in every run and the kernel-refusal count measures the harness"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-replica-has-no-origin-remote
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T13:55:30.424Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-replica-has-no-origin-remote
---
## Context

Requested work: Paired-ablation replicas have no origin remote, so arggon start --worktree fails its push in every run and the kernel-refusal count measures the harness

In the first live exercise of the harness of `task-paired-ablation-agent-directed-harness`, most makers' first action, `npm run arggon -- start <item> --worktree --assignee arggon-maker`, failed with a missing git identity and then `start failed while pushing the branch` and `fatal: 'origin' does not appear to be a git repository`; makers recovered by setting a git identity and retrying. Every kernel-refusal the grader counted in the nine transcripts matched the `claim-conflict` signature on those failures: arm A 0, 1 and 4; arm B 1, 4 and 4; arm C 4, 4 and 5. The pruning rule reads that count, so in this batch it would have measured how often each maker retried a claim. `smoke/opencode-maker-contract.ts` builds a local bare remote for the same purpose.

## Acceptance

- [x] Each replica has a local bare `origin`, so a claim's push succeeds inside the replica and cannot reach GitHub
- [x] A git identity is configured in the replica before dispatch, so a model-free probe of `arggon start --worktree` succeeds on the first attempt
- [x] The run log records every claim attempt and its outcome, so a transport failure is never counted as a kernel refusal
- [x] A unit test pins that a failed push is not matched by the refusal signatures
