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

### 2026-12-22 @arggon-delivery-lead
verdict: approve (baseline parser now requires the schema version and count matching the failing list)
reviewed: 979eb72442da031bcbcd91802db6ce3fbe7cbe2c
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### targeted baseline tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai && npx vitest run smoke/opencode-smoke-d4-c15-f1.test.ts smoke/opencode-smoke-baseline.test.ts smoke/opencode-wave.test.ts`
expected: all targeted baselines tests pass
observed: `Test Files  3 passed (3)`, `Tests  42 passed (42)`
exit: 0
does NOT prove: model-driven smoke behavior; no `smoke:opencode*` harness run

### red run before fix
command: `npx vitest run smoke/opencode-smoke-d4-c15-f1.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai`)
expected: 3 new negative cases fail; valid control and committed-default checks pass
observed: `Test Files 1 failed (1)` / `Tests 3 failed | 2 passed (5)` — missing schemaVersion, wrong schemaVersion, count mismatch each "expected [Function] to throw an error"
exit: 1
does NOT prove: malformed snapshot was loaded in a real model run.

### green run after fix
command: `npx vitest run smoke/opencode-smoke-d4-c15-f1.test.ts smoke/opencode-smoke-baseline.test.ts smoke/opencode-wave.test.ts` (same cwd)
expected: all targeted tests pass
observed: `Test Files 3 passed (3)` / `Tests 42 passed (42)`
exit: 0
does NOT prove: model-driven smoke behavior; no `smoke:opencode*` harness run.

### tracker validation
command: `npm run arggon -- validate` (same cwd)
expected: valid, 0 warnings
observed: `arggon validate: ok (0 warning(s), convention v5)`
exit: 0
does NOT prove: item completion.

### static/build gates
command: `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build` (same cwd)
expected: each exit 0
observed: eslint clean; ast-grep scan clean; ast-grep tests `5 passed; 0 failed`; build ok (`build:plugin — 52 modules inlined, 609539 bytes`)
exit: 0 each
does NOT prove: runtime behavior beyond compiled artifacts/lint.

### full suite (known local failures)
command: `npm test` (same cwd)
expected: green except pre-existing local tui pty failures
observed: run 1 `Test Files 3 failed | 187 passed (190)` / `Tests 6 failed | 4121 passed | 6 skipped (4133)`; run 2 JSON reporter 4 failed suites, 8 failed assertions: 4 pinned `cli/src/tui.test.ts` pty assertions + timeouts in `cli/src/headless-ci.test.ts`, `cli/src/pack-contents.test.ts`, `cli/src/prose-format.test.ts`
exit: 1
does NOT prove: absence of regressions. The 4 tui failures reproduce standalone (`Tests 4 failed | 156 passed (160)`); the three timeout files passed standalone (`Test Files 3 passed (3)` / `Tests 20 passed (20)`, exit 0) and do not touch `smoke/opencode-smoke.ts`.

- read: the tightened `isBaselineSnapshot` predicate (requires `schemaVersion === SMOKE_BASELINE_SCHEMA_VERSION` and `count === failing.length`), the new test file (missing/wrong schema, count mismatch, valid control, committed default), and the item-file tick diff (claim frontmatter plus two exact flips only after `979eb7244` removes three stray blank lines).
