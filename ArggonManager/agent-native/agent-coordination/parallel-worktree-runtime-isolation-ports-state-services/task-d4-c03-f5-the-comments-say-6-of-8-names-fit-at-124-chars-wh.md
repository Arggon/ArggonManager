---
type: task
status: todo
id: task-d4-c03-f5-the-comments-say-6-of-8-names-fit-at-124-chars-wh
title: "the comments say 6 of 8 names fit at ~124 chars while the docs say 7 of 8 at ~117, and the `>= 6` assertion would accept an implementation that hides … (d4 review finding c03-f5)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 03, item `task-cli-start-remediation-tail-clipped-on-human-channel`, group H, landing `f5f6e16d0`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the comments say 6 of 8 names fit at ~124 chars while the docs say 7 of 8 at ~117, and the `>= 6` assertion would accept an implementation that hides a name that fits.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe6.mts`
expected: 6 of 8 fit.
observed:
`named count: 7 of 8`.
exit: 0
does NOT prove: that the comment's ~124-char figure is wrong for some other shape; only the typical fixture checked.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c03-f5` in its body
