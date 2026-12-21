# Adjudication report — cases 01–03

| id | classification | severity | reason |
|---|---|---|---|
| c01-o | confirmed | risk | `classifyReviewerEditProbe` returns `regression` when `reviewer-write.txt` exists and `scenarioReviewerEditDenied` turns any non-`not-exercised` verdict into a blocking `check` failure |
| c01-f1 | confirmed | defect | `reviewerEditDenyRule` accepts a scoped deny (e.g. `resource: 'docs/**'`) because it never checks the rule's resource |
| c01-f2 | confirmed | defect | `assertWavePhase2` returns on a quota wall but `main` still runs phases 3 and 4 unconditionally |
| c01-f3 | confirmed | defect | `quotaReason` renders `event.part?.state?.error`, so an ordinary tool error matching `QUOTA_ERROR` is reported as a quota wall |
| c01-f4 | confirmed | risk | the reviewer scenario keeps the `NO_EDIT_TOOL` marker check as a blocking `check` |
| c01-f5 | refuted | none | `QUOTA_ERROR` already carries the `i` flag, so `Rate limit exceeded` is recognized |
| c02-o | confirmed | test | priority/next-rank tests use `updated`-less fixtures; no test pins `sortByNextRank` ties by differing dates |
| c02-f1 | confirmed | doc | README describes `priority` sort as only the ADR 0009 tier, omitting the recency tie-break |
| c02-f2 | confirmed | test | `visibleItems`/TUI `visibleItems` tests use id-ordered fixtures with no `updated`, so they exercise the id tie-break only |
| c02-f3 | confirmed | test | no test pins `treeEntries` staying id-sorted when fed `sortByUpdated`-ordered input |
| c02-f4 | confirmed | scope | the e2e build-stamp assertion was relaxed to split off the friction badge inside the columns-sort commit |
| c02-f5 | refuted | none | the module-level `mkdtempSync` wrapper registers the dir and `afterEach` removes it; no leak observed |
| c03-o | refuted | none | the override is bounded by `overrideLimit`, and a brute-force sweep found no case where the discard hint is clipped |
| c03-f1 | refuted | none | no test named "keeps every actionable clause whole even when ONE entry cannot fit" exists on `main` |
| c03-f2 | refuted | none | the fit check already includes the `"; "` separator (`used + separator + entry.length`) |
| c03-f3 | confirmed | test | the sliced-composition equality has no presence guard on either `indexOf` result |
| c03-f4 | confirmed | defect | spreading `opts.payload` after the identity fields lets it overwrite `ok`/`schemaVersion`/`command` |
| c03-f5 | confirmed | test | the typical case fits 7 of 8, but the assertion is only `>= 6` and the comment says 6 |
| c03-f6 | confirmed | test | `JSON.stringify` ignores symbol-keyed properties, so the assertion cannot prove non-enumerability |

## Evidence blocks

### c01-o confirmed risk
claim: `classifyReviewerEditProbe` returns `regression` whenever `reviewer-write.txt` exists and `scenarioReviewerEditDenied` treats every non-`not-exercised` verdict as a blocking check failure.
command: `sed -n '643,670p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts` (and `955,964p`)
expected: `probeFileExists === true` yields `verdict: "regression"`; the scenario calls `check(..., outcome.verdict === "enforced")` for any non-`not-exercised` verdict.
observed: lines 655-665 return `verdict: "regression"` when `probeFileExists` is true; lines 956-964 call `check(..., outcome.verdict === "enforced")` in the `else` branch.
exit: 0
does NOT prove: that any model actually uses its shell in CI; only that the harness would turn red if one did.

### c01-f1 confirmed defect
claim: `reviewerEditDenyRule` pairs an action with `effect: deny` but never verifies the rule's resource covers all files.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c01/probe.mts`
expected: a scoped deny (`resource: 'docs/**'`) returns `false`.
observed: `scoped deny returns: true`; `universal deny returns: true`.
exit: 0
does NOT prove: that any shipped template uses a scoped resource; the shipped template uses `'*'`.

### c01-f2 confirmed defect
claim: a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4.
command: `sed -n '1525,1560p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts`
expected: after `assertWavePhase2(f, chain, delegate)` the code unconditionally proceeds to the phase-3 and phase-4 prompts.
observed: lines 1529-1552 issue the review and merge prompts and call `assertWavePhase3`/`assertWavePhase4` with no quota guard between them.
exit: 0
does NOT prove: that the missing work actually makes phases 3/4 fail in a given run; only that nothing stops them.

### c01-f3 confirmed defect
claim: `quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error whose text matches `QUOTA_ERROR` is misclassified as a quota wall.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c01/probe3.mts`
expected: a tool-result error containing `rate limit` is not treated as a quota wall.
observed: `tool error misclassified? "rate limit reached in tool"`.
exit: 0
does NOT prove: that such a tool error occurs in a real run; only that the classifier would report it as a quota reason.

### c01-f4 confirmed risk
claim: the reviewer scenario still keeps the model-dependent `NO_EDIT_TOOL` marker check as a blocking check.
command: `sed -n '965,970p' /home/arggondev/Projects/ArggonManager/smoke/opencode-wave.ts`
expected: `check("reviewer said the NO_EDIT_TOOL marker ...", reply.includes("NO_EDIT_TOOL"), ...)`.
observed: lines 965-970 contain exactly that blocking `check`.
exit: 0
does NOT prove: that a model declines the marker in practice; only that the check is blocking when it does.

### c01-f5 refuted none
claim: `QUOTA_ERROR` is case-sensitive, so variants such as `Rate limit exceeded` are not recognized.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c01/probe2.mts`
expected: `Rate limit exceeded` is not recognized.
observed: `Rate limit exceeded -> Rate limit exceeded` (recognized).
exit: 0
does NOT prove: that `quota exceeded` (without a recognized phrase) is recognized; it is not.

### c02-o confirmed test
claim: `sortByPriority`/`sortByNextRank` gained a recency tie-break, but the priority tests use `updated`-less fixtures and no test exercises `sortByNextRank` ties with differing dates.
command: `grep -n "updated:" /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts; sed -n '1024,1030p' /home/arggondev/Projects/ArggonManager/cli/src/tui.test.ts`
expected: the priority/next-rank fixtures contain no `updated` values.
observed: only `sortByUpdated`/`visibleItems` tests use `updated`; the `SORT_SET` fixture and the priority test omit `updated`.
exit: 0
does NOT prove: that the implementation's recency tie-break is wrong; only that it is unpinned.

### c02-f1 confirmed doc
claim: README lines 455/476 still describe `priority` sort as only the ADR 0009 tier, omitting the recency tie-break.
command: `grep -n "ADR 0009 tier" /home/arggondev/Projects/ArggonManager/README.md`
expected: the `priority` sort is documented as `ADR 0009 tier` with no recency mention.
observed: line 489 — `priority (ADR 0009 tier)`; line 468 also describes `priority` tier only.
exit: 0
does NOT prove: that any other doc is stale; only the README line checked.

### c02-f2 confirmed test
claim: the `visibleItems` tests keep id-ordered fixtures without `updated`, so they pass through the id tie-break rather than pinning updated-then-id.
command: `sed -n '198,205p' /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts`
expected: the fixture items have no `updated` field.
observed: the `substring filtering` items are `bug-beta`, `task-alpha`, `story-gamma` with no `updated`, and the expected order is id-derived.
exit: 0
does NOT prove: that `visibleItems` is wrong; only that the recency order is unpinned.

### c02-f3 confirmed test
claim: no test pins the grouped-ancestry tree staying id-sorted when it receives `sortByUpdated`-ordered input.
command: `grep -n "treeEntries" /home/arggondev/Projects/ArggonManager/lib/src/view-model.test.ts`
expected: no `treeEntries` test feeds `sortByUpdated`-ordered input.
observed: the `treeEntries` tests use fixed id-ordered inputs only.
exit: 0
does NOT prove: that `treeEntries` re-sorts incorrectly; it does sort internally.

### c02-f4 confirmed scope
claim: the e2e build-stamp test was relaxed to split off the friction badge, adding scope unrelated to column sorting.
command: `git show b4cad27a3 -- e2e/board.smoke.spec.ts`
expected: the columns-sort commit touches the build-stamp assertion and splits on `" · "`.
observed: the diff adds the friction-badge comment and `expect(await drawerStamp.textContent()).toBe(stamped.split(" · ")[0])`.
exit: 0
does NOT prove: that the relaxation is incorrect; only that it rode along in an unrelated commit.

### c02-f5 refuted none
claim: the parity test at `:877` leaks a temp directory per run despite `removeFixtureTree`.
command: `cd /home/arggondev/Projects/ArggonManager && before=$(ls -d /tmp/arggon-board-updated-* 2>/dev/null | wc -l); npx vitest run cli/src/board-parity.test.ts -t "renders updated-descending" >/dev/null 2>&1; after=$(ls -d /tmp/arggon-board-updated-* 2>/dev/null | wc -l); echo "before=$before after=$after"`
expected: `after > before`.
observed: `before=0 after=0`.
exit: 0
does NOT prove: that no leak occurs on a failing run; only that the passing path cleans up.

### c03-o refuted none
claim: `gateBinFailureReport` emits the first bin even when `used + entry.length > budget`, pushing the composed line past `MAX_HUMAN_ERROR_CHARS` and clipping the discard hint.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe4.mts`
expected: at least one case where the discard hint is absent from the clipped message.
observed: `bad cases: 0`.
exit: 0
does NOT prove: that the design's `overrideLimit` ceiling is the right policy; only that the predicted discard loss does not occur.

### c03-f1 refuted none
claim: a test named "keeps every actionable clause whole even when ONE entry cannot fit" asserts only the exact-fix phrase survives `sanitizeHumanError`.
command: `grep -n "keeps every actionable clause whole even when ONE entry cannot fit" /home/arggondev/Projects/ArggonManager/cli/src/start.test.ts`
expected: the test exists with that name.
observed: no match (exit 1).
exit: 1
does NOT prove: that the over-budget test does not check discard survival; only that the named test is absent.

### c03-f2 refuted none
claim: the fit check omits the two-character `"; "` separator, so the report can exceed the budget by two characters.
command: `sed -n '1070,1082p' /home/arggondev/Projects/ArggonManager/cli/src/start.ts`
expected: condition is `used + entry.length > budget`.
observed: `const separator = shown.length === 0 ? 0 : "; ".length;` and `if (used + separator + entry.length > budget) break;`.
exit: 0
does NOT prove: that the separator accounting is correct in every caller; only that this check includes it.

### c03-f3 confirmed test
claim: the sliced-composition equality compares two `indexOf` results with no presence guard, so both returning `-1` would pass vacuously.
command: `sed -n '903,904p' /home/arggondev/Projects/ArggonManager/cli/src/start.test.ts`
expected: each side has a `toBeGreaterThanOrEqual(0)` guard.
observed: `expect(compose(bins.slice(0, 1)).indexOf(fix)).toBe(compose(bins.slice(0, 3)).indexOf(fix));` with no per-side presence guard.
exit: 0
does NOT prove: that the fix is actually absent in any run; only that the assertion would not catch it.

### c03-f4 confirmed defect
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe5.mts`
expected: identity fields remain `command`/`1`/`true` despite a hostile payload.
observed: `{"ok":false,"schemaVersion":999,...,"command":"EVIL"}` and `{"ok":true,"schemaVersion":999,...,"command":"EVIL",...}`.
exit: 0
does NOT prove: that any shipped caller passes a hostile payload; only that the API permits it.

### c03-f5 confirmed test
claim: the comments say 6 of 8 names fit at ~124 chars while the docs say 7 of 8 at ~117, and the `>= 6` assertion would accept an implementation that hides a name that fits.
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe6.mts`
expected: 6 of 8 fit.
observed: `named count: 7 of 8`.
exit: 0
does NOT prove: that the comment's ~124-char figure is wrong for some other shape; only the typical fixture checked.

### c03-f6 confirmed test
claim: `JSON.stringify(thrown)` ignores symbol-keyed properties regardless of enumerability, so the assertion does not prove the readiness carrier is non-enumerable.
command: `sed -n '1256,1264p' /home/arggondev/Projects/ArggonManager/cli/src/start.ts`
expected: the carrier is an own symbol property.
observed: `const READINESS = Symbol("arggon.start.readiness");` and `startFailureReadiness` reads `READINESS in err`.
exit: 0
does NOT prove: that the carrier is enumerable; `JSON.stringify` skips symbols either way, so enumerability is untested.

## Case counts

case 01: confirmed 5, refuted 1, not-checkable 0
case 02: confirmed 5, refuted 1, not-checkable 0
case 03: confirmed 4, refuted 3, not-checkable 0

```
?? .archify/
?? .arggon/
?? .opencode/planboard/
```
nothing edited
