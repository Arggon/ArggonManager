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

### 2026-12-22 @arggon-delivery-lead
verdict: approve (quotaReason now classifies only provider/assistant `type: "error"` events; tool-result errors no longer read as quota walls)
reviewed: 454a9c8aa704ffae4d7d9cfcbccf6355e86976c7
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the wave suite passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an && npx vitest run smoke/opencode-wave.test.ts`
expected: all 34 tests pass
observed: `Tests  34 passed (34)`
exit: 0
does NOT prove: live model/harness behavior; unit test only

### Red run (pre-fix)
command: `npx vitest run smoke/opencode-wave.test.ts -t "quotaReason"` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an`)
expected: 4 new tool-error tests fail against old `quotaReason`
observed: `Test Files  1 failed (1)` / `Tests  4 failed | 6 passed | 24 skipped (34)` — tool errors returned as quota reasons
exit: 1
does NOT prove: live provider transcripts contain such tool text; only old classifier behavior.

### Green targeted run
command: `npx vitest run smoke/opencode-wave.test.ts` (same cwd)
expected: all tests pass, existing assertions untouched
observed: `Test Files  1 passed (1)` / `Tests  34 passed (34)`
exit: 0
does NOT prove: live model/harness behavior; unit test only.

### Gates: validate, lint, structure lint/tests
command: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure` (same cwd)
expected: all exit 0
observed: `arggon validate: ok (0 warning(s), convention v5)`; lint exit 0; lint:structure exit 0; `test result: ok. 5 passed; 0 failed;`
exit: 0 each
does NOT prove: runtime behavior or tracker state beyond integrity validation.

### Build
command: `npm run build` (same cwd)
expected: build succeeds, no extra tracked changes
observed: `build:plugin — 52 modules inlined, 610170 bytes -> opencode/plugins/arggon/index.bundle.ts`
exit: 0
does NOT prove: tests or runtime correctness.

### Full `npm test`
command: `npm test` (same cwd, after build)
expected: green; local tui pty failures may be named with evidence
observed: `Test Files  2 failed | 190 passed (192)` / `Tests  5 failed | 4143 passed | 1 skipped (4149)` — 4 local `cli/src/tui.test.ts` pty `runTuiBoard` failures (unchanged files; targeted run fails same 4, `Tests 4 failed | 156 passed (160)`) and `cli/src/prose-format.test.ts` 30s timeout under full-suite load (targeted passes, `Tests 7 passed (7)`, exit 0)
exit: 1
does NOT prove: full suite green on base locally; failures are environment-bound and outside changed files.

- read: `quotaReason` now requires `event.type === "error"` and inspects only `event.error`, never `part.state.error`; tests cover tool-result and transcript tool_use errors, a provider error after a matching tool error, and a stray top-level error on a non-error event; item-file tick diff shows claim frontmatter plus two exact flips only.
- follow-up to file: the worker noted a mirrored `quotaReason` in `skills/arggon-cli/evals/harness.mjs` left unchanged (out of this item's scope); the delivery lead files it as a follow-up item.
