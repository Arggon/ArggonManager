---
type: task
status: todo
id: task-d4-c15-f5-currentcommit-records-git-rev-parse-head-without
title: currentCommit records git rev-parse HEAD without checking HEAD is main or clean (d4 review finding c15-f5)
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: currentCommit records git rev-parse HEAD without checking HEAD is main or clean
command: sed -n '2468,2476p' smoke/opencode-smoke.ts
expected: returns git.stdout.trim() whenever git exits 0
observed:
return git.status === 0 ? git.stdout.trim() : undefined;
exit: 0
does NOT prove: that a non-main snapshot has ever been recorded  case 12: confirmed 1, refuted 3, not-checkable 0 case 13: confirmed 5, refuted 0, not-checkable 0 case 14: confirmed 0, refuted 0, not-checkable 0 case 15: confirmed 6, refuted 0, not-checkable 0  ``` ?? .archify/ ?? .arggon/ ?? .opencode/planboard/ ``` nothing edited
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c15-f5` in its body
