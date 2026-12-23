---
type: task
status: todo
id: task-d4-c03-f6-json-stringify-thrown-ignores-symbol-keyed-proper
title: "`JSON.stringify(thrown)` ignores symbol-keyed properties regardless of enumerability, so the assertion does not prove the readiness carrier is non-enu… (d4 review finding c03-f6)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 03, item `task-cli-start-remediation-tail-clipped-on-human-channel`, group H, landing `f5f6e16d0`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: `JSON.stringify(thrown)` ignores symbol-keyed properties regardless of enumerability, so the assertion does not prove the readiness carrier is non-enumerable.
command: `sed -n '1256,1264p' /home/arggondev/Projects/ArggonManager/cli/src/start.ts`
expected: the carrier is an own symbol property.
observed:
`const READINESS = Symbol("arggon.start.readiness");` and `startFailureReadiness` reads `READINESS in err`.
exit: 0
does NOT prove: that the carrier is enumerable; `JSON.stringify` skips symbols either way, so enumerability is untested.  ## Case counts  case 01: confirmed 5, refuted 1, not-checkable 0 case 02: confirmed 5, refuted 1, not-checkable 0 case 03: confirmed 4, refuted 3, not-checkable 0  ``` ?? .archify/ ?? .arggon/ ?? .opencode/planboard/ ``` nothing edited
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c03-f6` in its body
