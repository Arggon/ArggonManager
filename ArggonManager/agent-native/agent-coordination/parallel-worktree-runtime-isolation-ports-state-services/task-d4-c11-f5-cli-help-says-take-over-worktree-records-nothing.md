---
type: task
status: todo
id: task-d4-c11-f5-cli-help-says-take-over-worktree-records-nothing
title: "CLI help says `--take-over-worktree` \"records nothing\", but implementation and docs record `release.takeOver` (d4 review finding c11-f5)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 11, item `bug-unclaim-leaves-worktree-record-without-reaper`, group H, landing `4e1693837`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: CLI help says `--take-over-worktree` "records nothing", but implementation and docs record `release.takeOver`
command: sed -n '3011,3012p' cli/src/cli.ts && grep -n "takeOver" lib/src/cleanup.ts
expected: help text matches the recorded `takeOver` field
observed:
help: "release a worktree whose stamped owner is presumed dead (records nothing — the stamp is reaped; ...)"; lib sets `entry.takeOver = { replacedIdentity, replacedClaimedAt }` and docs (json-output.md/agents.md) describe it
exit: 0
does NOT prove: any runtime failure; only the documentation mismatch  case 08: 0 confirmed, 0 refuted, 0 not-checkable case 09: 0 confirmed, 0 refuted, 0 not-checkable case 10: 5 confirmed, 0 refuted, 0 not-checkable case 11: 4 confirmed, 2 refuted, 0 not-checkable   ?? .archify/ ?? .arggon/ ?? .opencode/planboard/ nothing edited
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c11-f5` in its body
