---
type: bug
status: in_progress
id: bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
title: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`). (d4 review finding c03-f4)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-compatibility]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:42:36.180Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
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

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c03-f4 confirmed again
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-json.mts` (calls `failEnvelope({command:"list", message:"boom", payload:{ok:true, schemaVersion:999, conventionVersion:42, command:"EVIL"}})` and `successEnvelope("list", {ok:false, schemaVersion:999, command:"EVIL"})` from `lib/src/json.ts`)
expected: if the claim is true, the hostile payload keys replace the identity fields in both envelopes.
observed: `failEnvelope: {"ok":true,"schemaVersion":999,"conventionVersion":42,"command":"EVIL","error":{"message":"boom"}}` and `successEnvelope: {"ok":false,"schemaVersion":999,"conventionVersion":0,"command":"EVIL"}` (schemaVersion constant is 1)
exit: 0
does NOT prove: that any shipped caller passes a hostile payload (none is known); the kernel API permits a failure envelope to print `ok: true` with a foreign `command`/`schemaVersion`.
