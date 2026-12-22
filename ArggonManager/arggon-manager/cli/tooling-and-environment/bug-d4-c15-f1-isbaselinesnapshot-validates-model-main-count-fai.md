---
type: bug
status: in_progress
id: bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai
title: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length (d4 review finding c15-f1)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T20:11:01.392Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai
---

## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length
command: sed -n '2344,2352p' smoke/opencode-smoke.ts
expected: the predicate omits snap.schemaVersion and a count/failing length check
observed:
the return checks model, main, count, failing array and its string elements only
exit: 0
does NOT prove: that a malformed snapshot is actually loaded in practice
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-f1` in its body

### 2026-12-21 @arggon-delivery-lead

second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-f1 confirmed again

claim: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts` (calls the exported `parseSmokeBaseline` — whose gate is `isBaselineSnapshot` — on `{"model":"m","main":"c0ffee","count":5,"failing":["only-one-key"]}` and on a missing-model control)
expected: if the claim is true, the schemaVersion-less, count-inconsistent snapshot is accepted; the control (missing model) is rejected.
observed: `no-schemaVersion snapshot ACCEPTED: {"model":"m","main":"c0ffee","count":5,"failing":["only-one-key"]}` — `no-model snapshot rejected (control): not an opencode smoke baseline snapshot (expected schemaVersion/model/main/count/failing)`
exit: 0
does NOT prove: that a malformed snapshot has been loaded in a real run; the predicate is the load gate for every `--baseline` file and the committed default, so a hand-edited or stale-schema snapshot passes silently.
