---
type: bug
status: todo
id: bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an
title: "`quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error whose text matches `QUOTA_ERROR` is misclassified as a quota wall. (d4 review finding c01-f3)"
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 01, item `bug-wave-probe-file-check-model-dependent`, group E, landing `4ef31c785`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: `quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error whose text matches `QUOTA_ERROR` is misclassified as a quota wall.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c01/probe3.mts`
expected: a tool-result error containing `rate limit` is not treated as a quota wall.
observed:
`tool error misclassified? "rate limit reached in tool"`.
exit: 0
does NOT prove: that such a tool error occurs in a real run; only that the classifier would report it as a quota reason.
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c01-f3` in its body
