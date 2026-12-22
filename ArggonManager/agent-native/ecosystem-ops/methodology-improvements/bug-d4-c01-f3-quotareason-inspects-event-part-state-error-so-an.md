---
type: bug
status: in_progress
id: bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an
title: "`quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error whose text matches `QUOTA_ERROR` is misclassified as a quota wall. (d4 review finding c01-f3)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an
parent: methodology-improvements
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T22:33:05.834Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an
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

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c01-f3` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c01-f3 confirmed again
claim: `quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error matching `QUOTA_ERROR` is misclassified as a quota wall.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-wave.mts` (feeds `quotaReason` one transcript JSON line `{"part":{"type":"tool","tool":"bash","state":{"status":"error","error":"rate limit reached in tool"}}}` plus three controls)
expected: if the claim is true, the tool-error line is returned as a quota reason; a provider-shaped error classifies too; a non-quota tool error and a clean run return `undefined`.
observed: `tool-error line quotaReason -> "\"rate limit reached in tool\""` / `provider line (control) -> "\"AI.Error.QuotaExceeded: provider wall (PR #641 class)\""` / `plain tool error (control) -> undefined` / `clean run (control) -> undefined`
exit: 0
does NOT prove: that such a tool error occurred in a real run; the caller chain is `Fixture.runPrompt` (`smoke/opencode-wave.ts:523`) → `quotaByRun` → `assertWavePhase2`'s quota inconclusive, so any transcript tool error carrying quota-ish text would turn the phase inconclusive.
