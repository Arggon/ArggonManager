---
type: task
status: todo
id: task-d4-c12-f3-board-parity-test-ts-injects-build-build-into-sta
title: "board-parity.test.ts injects build: BUILD into startBoardServer, so the production default path and capture-once-at-start are unpinned (d4 review finding c12-f3)"
parent: ui-web-board-v2
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 12, item `task-board-build-stamp`, group E, landing `91f2ebe7c`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: board-parity.test.ts injects build: BUILD into startBoardServer, so the production default path and capture-once-at-start are unpinned
command: rg -n "buildVersion\(\)" cli/src/board-parity.test.ts
expected: only the static-export assertion references buildVersion(); no serve-mode default-path coverage
observed:
cli/src/board-parity.test.ts:830:    const expected = buildVersion();
exit: 0
does NOT prove: that the production path is broken, only that it is untested
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c12-f3` in its body
