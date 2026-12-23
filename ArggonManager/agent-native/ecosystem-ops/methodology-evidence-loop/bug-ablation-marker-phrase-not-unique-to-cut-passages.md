---
type: bug
status: in_progress
id: bug-ablation-marker-phrase-not-unique-to-cut-passages
title: "Paired-ablation leakage audit: a marker phrase that lives in a file no arm cuts contaminated a clean run (eight-incident record in json-output.md)"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-marker-phrase-not-unique-to-cut-passages
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-23"
claimed_at: "2026-12-23T12:06:40.983Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages
---
## Context

Found by the re-registered pilot (seed 804528): one arm A run was recorded `contaminated` with `marker phrase hit: "eight-incident record"`. The phrase lives in `ArggonManager/docs/json-output.md`, a file that no arm cuts; the maker's `grep` of that file's `create` and `show` headings, where task T3 points, returned it. A phrase that every arm carries cannot show that a cut passage leaked, so the marker list contains at least one phrase that is not unique to the cut passages. The run stays excluded as the rule requires; this item is about the list.

## Acceptance

- [x] Every marker phrase in the leakage audit is absent from the non-carrier tree of every arm, checked by a test that greps each phrase over a built replica's tree minus the cut-sheet carriers (or a fixture with the same shape), and fails on a phrase that survives in a file no arm cuts
- [x] The phrase "eight-incident record" is removed from the marker list or shown to be unique to the cut passages, with the evidence quoted
- [x] `--reaudit` over a kept block reports a marker hit with the file the phrase lives in, so a false positive can be read from the log

### 2026-12-23 @arggon-delivery-lead
verdict: approve (marker phrases are unique to the cut passages, checked model-free; --reaudit names the file a hit phrase lives in)
reviewed: 92773cd41

The branch was rebased onto main after PR #969 merged for strict status checks (pre-rebase code commit 35927a25c; the code tree at 92773cd41 is unchanged). A verification worker ran the probes below independently in the worktree; its evidence blocks follow verbatim.

### Probe 1 — targeted model-free ablation tests pass
command: `cd /mnt/datos/Projects/ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages && npx vitest run smoke/paired-ablation-core.test.ts smoke/paired-ablation-fixtures.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-replica.test.ts smoke/ablation-run.test.ts`
expected: all five files pass
observed: `Test Files  5 passed (5)` / `Tests  179 passed (179)`
exit: 0
does NOT prove: model-driven `smoke:opencode*` sessions (not run).

### Probe 2 — every phrase marker is absent from the base tree minus carriers and pinned removed notes
command: `cd .../ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages && node -e '<scan git show b4b1199... over 1617 files, exclude carrier keys + removed-paths.json>'`
expected: 0 survivors; `eight-incident record` removed from marker list
observed: `with removed-paths excluded, survivors: 0 []`; `eight-incident-record in phrases: false`; `pr586 in phrases: false`. Marker list for `references/agent-runtime.md` is now `["sibling checkout's `.bin` on PATH masking", "one denied and one allowed command per client runtime"]`. Note `grep -n "eight-incident record" cut-sheet.json` exits 0 (line 289) because the phrase remains inside the `ar-install-ordering` leakSpan (cut passage), not in `markers`.
exit: 0
does NOT prove: phrases were checked against the base commit tree only; the carrier/removed set mirrors the test (`Object.keys(markers)` = `carriers` paths, confirmed equal).

### Probe 3 — `--reaudit` names the file a hit phrase lives in
command: `cd .../ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages && npx vitest run smoke/ablation-reaudit.test.ts --reporter=verbose`
expected: synthetic kept block asserts log line contains `ArggonManager/docs/json-output.md` and not the carrier key
observed: `✓ smoke/ablation-reaudit.test.ts > --reaudit file reporting — a marker hit names the file the phrase lives in > reports the non-carrier file carrying the hit phrase, not the cut-sheet carrier key 138ms`; `Tests  10 passed (10)`
exit: 0
does NOT prove: a real kept run's replica log (only the synthetic kept block); code passes `markerFiles` in and appends ` (lives in ...)`.

### Probe 4 — gates
command: `cd .../ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages && npm run lint; npm run lint:structure; npm run test:structure; npm run build; npm run arggon -- validate`
expected: all exit 0
observed: `lint:0 lint:structure:0 test:structure:0 build:0 validate:0`
exit: 0
does NOT prove: runtime behavior beyond compiled/static gates.

### Probe 5 — full suite
command: `cd .../ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages && npm test` then `npx vitest run cli/src/prose-format.test.ts`
expected: known host-only failures: 4 `cli/src/tui.test.ts`, 2 `prose-format` timeouts that pass alone
observed: `Test Files  2 failed | 195 passed (197)` / `Tests  6 failed | 4168 passed | 1 skipped (4175)`; failures: `tui.test.ts` ×4 (`pages with PgDn/End...`, `a PgDn split across chunks...`, `repaints a tracker change...`, `a watcher that cannot open...`) and `prose-format.test.ts` ×2 (`prettier never rewrites a code span's source text` 42998ms, `prettier is convergent where a span wraps...` 38875ms). Alone: `Test Files  1 passed (1)` / `Tests  7 passed (7)`.
exit: 1 (full), 0 (prose alone)
does NOT prove: the 4 tui failures are pre-existing on main (same environment/parallel load; not run on base here).

### Probe 6 — review-bar diff check
command: `git diff origin/main...HEAD` (6 files: item md, `smoke/ablation-reaudit.{ts,test.ts}`, `smoke/fixtures/paired-ablation/cut-sheet.json`, `smoke/paired-ablation-core.ts`, `smoke/paired-ablation-fixtures.test.ts`)
expected: no tracker writes beyond claim commit, no secret, no CHANGELOG edit, no unrelated files
observed: only `0c0a7de9e` (claim) touches the tracker item; fix commit `35927a25c` touches only smoke files; no CHANGELOG; no secret. `cut-sheet.json` diff has 49 changed lines including formatting-only array collapses (prettier) on unchanged entries, e.g. `"convention.md": ["That inversion is what had the goal contract"]`, `spans: ["(bug-update-depends-on-multiline-rejected)."]` — noise inside the touched file, not unrelated files. Removing `recreates the PR #586 false positive` marker is justified: the phrase is a non-carrier survivor in `ArggonManager/volatile-facts-allowlist.json:147` (`"excerpt": "ide, i.e. it recreates the PR #586 false positive the lane exists to name — and "`), the cut passage stays covered by span `refeng-pr586`: `spans: ["i.e. it recreates the PR #586 false positive the lane exists to name"]`, and `engineering.md` keeps marker `across the last 500 commits, out of 40`.
exit: 0
does NOT prove: absence of issues in files outside the diff.

Review-bar read: architecture/boundaries ok (audit core pure helper, optional `markerFiles` keeps existing callers; reaudit scans the kept replica's tracked non-carrier files); implementation quality ok (log line names the file so a false positive is readable); non-functional ok (model-free test over the pinned-base tree; bounded batch read); docs not applicable (no user-facing contract changed); tests ok (red-before 2 failed / green-after 179 passed; verifier re-ran); impact class not applicable (smoke harness, fixtures and tests only; no carrier, template or skill file); risk labels none (T0). Non-blocking note: formatting-only array collapses in `cut-sheet.json` (prettier) add noise inside the touched file. Acceptance rows 1-3 ticked on the branch (commit 1f3dbfb59, line-anchored flips only). No model-driven smoke session was run.
