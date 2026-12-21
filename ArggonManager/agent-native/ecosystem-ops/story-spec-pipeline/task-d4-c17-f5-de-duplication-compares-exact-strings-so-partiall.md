---
type: task
status: todo
id: task-d4-c17-f5-de-duplication-compares-exact-strings-so-partiall
title: "De-duplication compares exact strings, so \"Partially superseded\" reports both \"Partially superseded\" and \"superseded\" despite the longest-first commen… (d4 review finding c17-f5)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: De-duplication compares exact strings, so "Partially superseded" reports both "Partially superseded" and "superseded" despite the longest-first comment.
command: node /tmp/opencode/arggon-stage4/adj/c17-f5/probe.mjs
expected: If the claim holds, statedStatuses returns both strings.
observed:
`statedStatuses: ["Partially superseded","superseded"]`.
exit: 0
does NOT prove: That a carrier currently contains "Partially superseded" (none does, so no false failure today); only the helper's incorrect de-duplication.  Case 16 counts: confirmed 1, refuted 1, not-checkable 0. Case 17 counts: confirmed 6, refuted 0, not-checkable 0.   ``` ?? .archify/ ?? .arggon/ ?? .opencode/planboard/ ``` nothing edited
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c17-f5` in its body
