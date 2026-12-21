---
type: bug
status: todo
id: bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
title: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`). (d4 review finding c03-f4)
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-compatibility]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 03, item `task-cli-start-remediation-tail-clipped-on-human-channel`, group H, landing `f5f6e16d0`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe5.mts`
expected: identity fields remain `command`/`1`/`true` despite a hostile payload.
observed:
`{"ok":false,"schemaVersion":999,...,"command":"EVIL"}` and `{"ok":true,"schemaVersion":999,...,"command":"EVIL",...}`.
exit: 0
does NOT prove: that any shipped caller passes a hostile payload; only that the API permits it.
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c03-f4` in its body
