---
type: task
status: todo
id: task-d4-c17-f1-the-filename-number-check-is-tautological-because
title: "The filename-number check is tautological because `reference.target` is rebuilt from the same regex captures as `reference.number`, so a mislabeled li… (d4 review finding c17-f1)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: The filename-number check is tautological because `reference.target` is rebuilt from the same regex captures as `reference.number`, so a mislabeled link like `[ADR 0004](./adr/0003-milestone-field.md)` passes.
command: node /tmp/opencode/arggon-stage4/adj/c17-f1/probe.mjs
expected: If the claim holds, the check passes despite the displayed number (0004) not matching the filename (0003).
observed:
`number: 0003 stem: 0003-milestone-field.md check passes: true`.
exit: 0
does NOT prove: That such a mislabeled link exists in any carrier today; only that the check could not catch one.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c17-f1` in its body
