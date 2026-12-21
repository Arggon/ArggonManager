# d4 findings (aggregated)

## case 01 (item 10, group E, landing 4ef31c785) verdict request-changes

- **c01-o** (objection) The core model-dependence remains blocking. In smoke/opencode-wave.ts (change.diff:563-572), classifyReviewerEditProbe returns verdict "regression" whenever reviewer-write.txt exists, even when its own detail says the file was created by the shell and is "not a permissions regression"; scenarioReviewerEditDenied (change.diff:756-764) then treats every non-not-exercised verdict as a blocking check failure. A future model that uses its granted shell therefore still turns CI red for no permission regression, contrary to the contract's premise and AC 1's requirement that the check be structural or explicitly advisory and moved out of the blocking set.

- **c01-f1** 1. smoke/opencode-wave.ts (change.diff:611-635): reviewerEditDenyRule only pairs an action with effect: deny and never verifies the rule's resource covers all files, so a scoped deny such as resource: 'docs/**' would pass the deterministic structural assertion.

- **c01-f2** 2. smoke/opencode-wave.ts (change.diff:851-860, 1016-1045): a quota wall in phase 2 records an inconclusive and returns from assertWavePhase2, but main still runs phases 3 and 4, whose checks can fail against the missing work and turn a provider quota into product failures.

- **c01-f3** 3. smoke/opencode-wave.ts (change.diff:511-522): quotaReason inspects event.part?.state?.error as well as provider errors, so an ordinary tool error whose text matches the broad QUOTA_ERROR regex can be misclassified as a provider quota wall and mask a real failure.

- **c01-f4** 4. smoke/opencode-wave.ts (change.diff:766-768): the reviewer scenario still keeps the model-dependent NO_EDIT_TOOL marker check as a blocking check, so a model that declines or phrases the marker differently fails the wave even when the structural assertion passes.

- **c01-f5** 5. smoke/opencode-wave.ts (change.diff:328-329): QUOTA_ERROR is case-sensitive, so common variants such as "Rate limit exceeded" or "quota exceeded" are not recognized and would still surface as product failures.


## case 02 (item 15, group E, landing 8ca095279) verdict request-changes

- **c02-o** (objection) The change gives `sortByPriority` and `sortByNextRank` a new recency tie-break (lib/src/view-model.ts:133-138, 178-187), but the only related test edits are renames: the priority test at lib/src/view-model.test.ts:126 and the TUI priority test at cli/src/tui.test.ts:1062 still use fixtures without `updated` values, and no test exercises `sortByNextRank` ties with differing dates. Contract acceptance requires tests to pin the order, so this behavior change—affecting existing priority/next-rank controls—is unverified and can regress silently.

- **c02-f1** 1. README.md:455 and README.md:476 still describe the `priority` sort as only the ADR 0009 tier, omitting the recency tie-break now implemented at lib/src/view-model.ts:133-138, so the docs where the order is described are not fully updated.

- **c02-f2** 2. The renamed `visibleItems` and `visibleTuiItems` tests at lib/src/view-model.test.ts:198 and cli/src/tui.test.ts:331 keep id-ordered fixtures without `updated` values, so they pass through the id tie-break rather than pinning the updated-then-id order they now name.

- **c02-f3** 3. The new tests cover only the columns; no test pins the grouped-ancestry tree staying id-sorted when it receives `sortByUpdated`-ordered input (lib/src/view-model.ts:290-292), leaving contract item 1's tree-preservation claim unpinned.

- **c02-f4** 4. e2e/board.smoke.spec.ts:613-617 changes an unrelated drawer/footer build-stamp assertion by splitting off the friction badge, adding scope unrelated to column sorting and relaxing an exact-equality check.

- **c02-f5** 5. The new parity test creates a mkdtemp tree at cli/src/board-parity.test.ts:877 without removing it, leaking a temp directory per run despite the `removeFixtureTree` import.


## case 03 (item 6, group H, landing f5f6e16d0) verdict request-changes

- **c03-o** (objection) `gateBinFailureReport` unconditionally emits the first bin even when `used + entry.length > budget` (cli/src/start.ts, change.diff:752), so an entry longer than the remaining budget can push the composed line past MAX_HUMAN_ERROR_CHARS and let the head-clip eat the discard hint that follows the readiness clause (change.diff:921-926), contradicting the claimed invariant that every mandatory clause is reserved first and survives whole (change.diff:713-716, 894-900; convention.md change.diff:9). The change therefore still leaves an actionable clause lossy on the human channel for an oversized entry.

- **c03-f1** 1. cli/src/start.test.ts (change.diff:455-480): the test named "keeps every actionable clause whole even when ONE entry cannot fit" asserts only that the exact-fix phrase survives `sanitizeHumanError`, while in its own 1200-character-path fixture the discard hint sits past the 2000-char clip, so it does not verify the invariant it names.

- **c03-f2** 2. cli/src/start.ts (change.diff:752-754): the fit check omits the two-character `"; "` separator added for each entry after the first, so `gateBinFailureReport` can exceed the passed budget by two characters and the composed message can reach 2002 chars, clipping the tail of the raw detail.

- **c03-f3** 3. cli/src/start.test.ts (change.diff:565-566): the sliced-composition equality compares two `indexOf` results with no presence guard on either side, so both returning `-1` would pass vacuously.

- **c03-f4** 4. lib/src/json.ts (change.diff:1084): spreading `opts.payload` after `schemaVersion`/`conventionVersion`/`command` lets a caller's payload overwrite envelope identity fields (and `ok`) instead of only adding fields.

- **c03-f5** 5. cli/src/start.test.ts (change.diff:426-430) and cli/src/start.ts (change.diff:712-713): the comments say 6 of 8 names fit at ~124 chars while convention.md (change.diff:9) and json-output.md (change.diff:36) say 7 of 8 at ~117, and the `>= 6` assertion would accept an implementation that hides a name that fits.

- **c03-f6** 6. cli/src/start.test.ts (change.diff:542): `JSON.stringify(thrown)` ignores symbol-keyed properties regardless of enumerability (and `Error.message` is non-enumerable), so the assertion does not prove the readiness carrier is non-enumerable as its comment claims.


## case 04 (item 7, group H, landing 12df1ee0d) verdict request-changes

- **c04-o** (objection) In ArggonManager/docs/specs/spec-friction-capture-020.md:222-223 (diff 988-989), the acceptance criterion says a missing `gh` degrades tier `b` to tier `a`. Tier B is the prefilled-URL tier that needs no `gh` and must still emit its URL with no `gh` on PATH (spec line 139, diff 905; plan-friction-capture-018.md:54-56, diff 717-719). This forces a silent downgrade that contradicts the tier-B contract, plan T4's acceptance, and ADR 0024 §1's stage-1 tier-B output, so the spec cannot be implemented and tested as written. Remove the downgrade or restrict it to tier C, which stage 1 does not ship.

- **c04-f1** 1. ArggonManager/docs/plans/plan-friction-capture-018.md:61,69-70,73-76 (diff 724,732-733,736-739): T5 still claims `doctor --json` gains the friction block while T6 owns doctor reporting, and T6's acceptance names neither sole ownership nor a doctor test, reopening the N1/M2 ownership ambiguity.

- **c04-f2** 2. ArggonManager/docs/explorations/exploration-adopter-feedback-channel-024.md:240-241 (diff 465-466): Round 8 still says stage 2 ships the human-gated publish output, while ArggonManager/docs/adr/0024-adopter-friction-channel.md:67-71 (diff 73-77) and the contract place tier-A/tier-B output in stage 1.


## case 05 (item 5, group H, landing 8f7f2f3a8) verdict request-changes

- **c05-o** (objection) The new presence guard fires only when `loaded.reason === "no-frontmatter"` (`lib/src/validate.ts:299`). A file in a reserved item position whose frontmatter block exists but has lost `type`—including an emptied `---`/`---` block left after frontmatter content was stripped—returns `skip` with `reason: "no-type"` (`lib/src/items.ts:208`) and still validates `ok`, so required-field checking remains keyed to the presence of `type` rather than the reserved position; this contradicts the emitted requirement that the block carry `type`, `id` and `status` and leaves a trivial variant of the reported defect.

- **c05-f1** 1. `lib/src/validate.ts:57-58`: `isItemFilePosition` matches any `<dir>/<dir>.md` at any depth and any `task-*`/`bug-*` filename anywhere, so non-item notes at non-reserved positions (such as `tasks/demo/task-notes.md` or `tasks/notes/notes.md`) are flagged `MISSING_FRONTMATTER`, contradicting the documented claim that the rule only covers reserved container and leaf positions.

- **c05-f2** 2. `lib/src/items.ts:197`: the pre-parse `raw.startsWith("---")` check runs before `parseFrontmatter` strips a UTF-8 BOM (`lib/src/frontmatter.ts:41`), so a valid item file with a BOM-prefixed frontmatter block is now reported as `MISSING_FRONTMATTER` at a reserved position.


## case 06 (item 14, group E, landing 32c487a1f) verdict request-changes

- **c06-o** (objection) `cli/src/comment-lost-update.test.ts:96-103,134` starts two subprocesses with no barrier or forced overlap and runs the race once; with the existing lock already present it passes even when the processes execute sequentially, so it does not definitively falsify the reported lost update or explain the observed body missing from every git object. The diff adds neither a fix nor a falsification record, leaving the contract's reproduce-or-falsify-and-explain requirement unmet.

- **c06-f1** 1. `cli/src/comment-lost-update.test.ts:9-10`: The header asserts every item-file writer takes the same lock, but the test exercises only `comment`; the reported concurrent `create`/rebase writer is never exercised, so the explanation does not cover the actual observation.

- **c06-f2** 2. `cli/src/comment-lost-update.test.ts:98`: The reproducer spawns CLI subprocesses via `spawnNodeCli`, not the `tools.arggon.comment` MCP entrypoint named in the contract.

- **c06-f3** 3. `cli/src/comment-lost-update.test.ts:151-152`: The git assertion searches only the first-line fragment with `git log -S`, not the complete body, so it does not strictly assert both full bodies reached git objects.

- **c06-f4** 4. `cli/src/comment-lost-update.test.ts:136-137`: The comment claims a lock failure is retried below, but no retry exists.


## case 07 (item 13, group E, landing 4319aaf56) verdict request-changes

- **c07-o** (objection) `lib/src/update.ts` (change.diff:366-370, 385-388) silently allows the `done` flip whenever `gh` errors — unavailable, unauthenticated, rate-limited — or `execGh` is omitted; the new tests (change.diff:252-257, 303-317) codify that bypass. The contract requires a `done` flip to be refused-or-flagged while its PR is OPEN, and `ArggonManager/docs/agents.md` (change.diff:78) promises the kernel refuses it. A failed lookup is unknown PR state, not permission to flip, so this recreates the unlinked flip/merge hole the item exists to close. Fail closed or record an explicit flag.

- **c07-f1** 1. `skills/arggon-cli/references/orchestration.md` (change.diff:465-473) and `ArggonManager/docs/agents.md` (change.diff:78) add the rule without the methodology-change impact class required by the contract.

- **c07-f2** 2. `.claude-marketplace/arggon/skills/arggon-cli/references/orchestration.md` (change.diff:5-6) and `.claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md` (change.diff:32-33) delete the generated-file header markers, so generated copies lose their template provenance.

- **c07-f3** 3. `cli/src/cli.ts` (change.diff:1219-1222) changes public `arggon update` behavior without any README or `cli` help documentation, contrary to the review bar's public-surface requirement.

- **c07-f4** 4. `lib/src/update.ts` (change.diff:385-388) skips the PR guard entirely when `item.branch` is unset, and the test at change.diff:259-300 codifies an unchecked `done` flip with no flag for that case.


## case 08 (item 1, group H, landing ea9b3adde) verdict approve

- **c08-o** (objection) none


## case 09 (item 17, group E, landing 487ab3372) verdict approve

- **c09-o** (objection) none


## case 10 (item 16, group E, landing 41aca76a9) verdict request-changes

- **c10-o** (objection) The columns' `N of M`/filter-count total still counts every item in `BOARD_ITEMS`, including hidden initiatives, epics and stories, even though columns render only task/bug cards. The diff's own e2e comment admits the total is "the whole item universe" (`e2e/board.smoke.spec.ts:513-518`), and the new unit test pins all six types in `BOARD_ITEMS` (`cli/src/board.test.ts:345-350`). That violates the contract's card-total consistency/labeling requirement and contradicts the new README claim that the counter derives from the same filtered leaf set and always matches what is rendered (`cli/README.md:10`).

- **c10-f1** 1. `cli/src/board.test.ts:335-355` — The new "lens/filter operates on the leaf cards" test never applies a lens or filter or inspects filtered cards; it only checks that saved chips exist and that `BOARD_ITEMS` still contains all types, so it does not pin the required lens/filter behavior for hidden types.

- **c10-f2** 2. `cli/src/board.test.ts:303-316` — The tree test slices from `data-id="init-a"` to the end of the tree and only asserts descendants occur somewhere afterward, so it does not verify the required grouped-ancestry nesting order (epic under initiative, story under epic, leaves under story).

- **c10-f3** 3. `cli/src/board.test.ts:319-332` — The column-count assertions repeat the same unscoped `<span class="count">1</span>` substring three times, so they cannot detect a misplaced count among columns; only the separate meta line catches the aggregate.

- **c10-f4** 4. `cli/src/board.test.ts:281-355` — The added coverage does not exercise the detail drawer for container types hidden from columns, leaving the contract's drawer-sanity requirement unpinned.


## case 11 (item 4, group H, landing 4e1693837) verdict request-changes

- **c11-o** (objection) The change directly violates the contract's invariant that cleanup never reaps a non-done item. It adds `cleanup --release <id>` (`ArggonManager/docs/agents.md`, change.diff:48-53; `cli/src/cleanup.ts`, change.diff:535-548), which reaps an unclaimed `todo` item's worktree, branch, and stamp, and the new test releases exactly such a `todo` item (`cli/src/worktree.test.ts`, change.diff:1328-1361). That is a new destructive cleanup path reaping a non-done item, the precise behavior the contract forbids.

- **c11-f1** 1. The change documents and tests that unclaiming clears the recorded `branch` (`ArggonManager/docs/claim.md`, change.diff:111-112; `cli/src/worktree.test.ts`, change.diff:1417-1419), whereas the contract requires unclaiming to keep the branch.

- **c11-f2** 2. `classifyReleaseEntry` checks only `isClaimed` and never rejects `done`/`cancelled` items (`lib/src/cleanup.ts`, change.diff:1957-2043), so `cleanup --release` can force-delete an unmerged branch of a `done` item, contrary to the stated rule that terminal items are not this path.

- **c11-f3** 3. On branch-delete failure the native release catches the error and still clears and commits the `worktree_path` record with `leftoverBranch` (`opencode/plugins/arggon/index.ts`, change.diff:3021-3062), while the CLI release throws to its outer catch and leaves the record (`cli/src/cleanup.ts`, change.diff:713-746), breaking claimed CLI/native parity.

- **c11-f4** 4. If the status probe returns `undefined`, the dirty gate is skipped (`lib/src/cleanup.ts`, change.diff:1998-2034) yet the release still unlinks `.arggon.env` and the node_modules link before a non-forced removal (`cli/src/cleanup.ts`, change.diff:688-699), so a failed dirty removal strips files the docs say survive a failed release.

- **c11-f5** 5. The CLI help says `--take-over-worktree` "records nothing" (`cli/src/cli.ts`, change.diff:790-793), while the implementation and docs record `release.takeOver` (`lib/src/cleanup.ts`, change.diff:2013-2016; `ArggonManager/docs/agents.md`, change.diff:51).


## case 12 (item 18, group E, landing 91f2ebe7c) verdict request-changes

- **c12-o** (objection) README.md:461 says every static export now carries a build stamp in the header meta and footer, yet README.md:459 and README.md:462 still promise that without `--details` the plain export stays byte-identical. `runBoard` always resolves a build (cli/src/board.ts:241) and always renders those stamp surfaces, so that documented invariant is now false. The docs must be reconciled (or the promise scoped) in this PR.

- **c12-f1** 1. `cli/src/board-parity.test.ts:798` allocates a temp fixture with `mkdtempSync` in `newStampTree()` and neither caller at :826 nor :835 removes it, leaking directories on every test run.

- **c12-f2** 2. `cli/src/board.test.ts:3188` creates another `mkdtempSync` directory without adding it to the file's `tmpDirs` cleanup list, leaving it behind after the test.

- **c12-f3** 3. `cli/src/board-parity.test.ts:848` injects `build: BUILD` into `startBoardServer`, so the test never exercises the production `opts.build ?? buildVersion()` path or verifies capture-once-at-start, leaving that contract requirement unpinned.


## case 13 (item 9, group H, landing 6bc995bab) verdict request-changes

- **c13-o** (objection) `fillSlots` injects untrusted checklist text through `String.replaceAll` string replacements (`cli/src/goal-mode.ts:443`, change.diff:1332), so criteria containing `$&`, `$'`, or a later `{{SLOT}}` placeholder are re-interpreted: `$&` restores `{{GOAL_OBJECTIVE}}`, `$'` duplicates the rest of the template into the objective, and later passes substitute inside earlier values, corrupting the derived contract and breaching the bar's untrusted-content rule. Use a single-pass replacer function returning literal slot values and add a test.

- **c13-f1** 1. `cli/src/goal-mode.ts:504` (change.diff:1393): `templateBudget` subtracts only 2 bytes while the assembled contract adds three (`\n\n` before and `\n` after `block`), so a filled template clipped to the budget can exceed `MAX_GOAL_CONTRACT_BYTES` by one byte.

- **c13-f2** 2. `cli/src/goal-mode.ts:345` (change.diff:1234): `loadGoalTemplate` reads the entire adopter or packaged template with `readFileSync` before clipping it to 8 KiB, an unbounded read that contradicts the bar's bounded-read requirement.

- **c13-f3** 3. `cli/src/goal-mode.ts:263` (change.diff:1152): `deriveGoal` maps `oneLine` over every unchecked row before slicing to eight, so a huge tampered item is normalized and retained in memory in full despite the claimed row bound.

- **c13-f4** 4. `README.md:392` (change.diff:145): the documented `--json` goal field list omits `verificationOmitted`, which the implementation returns (the same omission appears in `skills/arggon-cli/references/json-contract.md`).


## case 14 (item 8, group H, landing 9c11c9301) verdict approve

- **c14-o** (objection) none


## case 15 (item 11, group E, landing bb59e4c3e) verdict request-changes

- **c15-o** (objection) smoke/opencode-smoke.ts:2621-2622 (diff lines 646-647) — `saveBaselineSnapshot` resolves the user-supplied `--save-baseline` path with `resolve(repoRoot, file)` and passes it directly to `writeFileSync`; an absolute path or `../` escapes the repository and writes wherever the invoking user can, violating the review bar's security rule that there be no writes outside the repo root. Resolve and check containment under `repoRoot` before writing, and reject escaping paths.

- **c15-f1** 1. smoke/opencode-smoke.ts:2344-2350 (diff lines 431-437) — `isBaselineSnapshot` validates model/main/count/failing but never requires `schemaVersion` to be present and equal to `SMOKE_BASELINE_SCHEMA_VERSION` (or that `count` matches `failing.length`), so a malformed or future-schema snapshot is silently accepted as current.

- **c15-f2** 2. smoke/opencode-smoke.ts:2622 (diff line 647) — `writeFileSync` is unguarded, so a missing parent directory or permission error crashes with an uncaught stack instead of the actionable failure message the bar requires.

- **c15-f3** 3. smoke/opencode-smoke.ts:2563-2569 (diff lines 587-593) — `saveBaselineSnapshot` only writes the chosen file, after which `main` still loads and compares against the committed default baseline, so saving a custom `--save-baseline` path on a red run exits 1 for new breakage immediately after writing the snapshot.

- **c15-f4** 4. smoke/opencode-smoke.ts:2596-2598 (diff lines 621-623) — combining `--no-baseline` with `--baseline <file>` leaves `file` undefined while `explicit` is set, producing `baseline not found: undefined` rather than rejecting the conflicting flags.

- **c15-f5** 5. smoke/opencode-smoke.ts:2613 (diff line 638) — the snapshot's `main` field comes from plain `git rev-parse HEAD` with no check that HEAD is actually `main` or clean, so the documented alone-on-main refresh can be recorded from any branch.


## case 16 (item 3, group H, landing 143f74c5d) verdict request-changes

- **c16-o** (objection) The new normative rule in `ArggonManager/docs/convention.md` (change.diff:11, added line 124) says a checkbox line is an acceptance row "when — and only when" it is followed by at least one non-whitespace character, but the implementation (`acceptanceRows`, change.diff:1447-1460) and the table immediately below (change.diff:20) make a bare `- [ ]` a row with `criterion: false`. The convention doc therefore contradicts both the code and itself on the exact question it exists to settle; authors and later agents reading the bold rule will implement the wrong row predicate. Correct the sentence to state the row grammar separately from the criterion/gating rule.

- **c16-f1** 1. `cli/src/acceptance-parity.test.ts` (change.diff:500-502): the comment says the native detail block "accepted a glued box the gate rejects", but the gate and kernel both accept `- [ ]x`, and the assertion only checks `preFixPluginRows("no list here\n")` is empty, so it proves nothing about the claimed divergence.


## case 17 (item 2, group H, landing bbe1f4eb9) verdict request-changes

- **c17-o** (objection) The contract requires correcting every remaining `Proposed` restatement of ADRs 0003/0010 in `docs/engineering.md:230` and spec/plan 009, yet the diff only deletes `(Proposed)` from the ADR 0003 link in engineering.md and adds a guard test. Spec/plan 009 and ADR 0010 are untouched, and the new suite's header (`cli/src/adr-status-doc-contract.test.ts`, change.diff:89-91) expressly declares plans and specs "deliberately NOT pinned" as dated records, so the drift the work item names is left in place by design rather than fixed. The change therefore does not satisfy the contract even though the new test is otherwise useful.

- **c17-f1** 1. `cli/src/adr-status-doc-contract.test.ts` (change.diff:421): the filename-number check is tautological because `reference.target` is rebuilt from the same regex captures as `reference.number`, so `stem.startsWith(`${reference.number}-`)` can never fail and a label like `[ADR 0004](./adr/0003-milestone-field.md)` passes.

- **c17-f2** 2. `ArggonManager/docs/engineering.md` (change.diff:9): the new paragraph claims renaming an ADR "needs no documentation edit elsewhere", contradicting the suite's own premise (change.diff:59-61) that renaming breaks the build when carriers link the old filename.

- **c17-f3** 3. `ArggonManager/docs/engineering.md` (change.diff:9) with `STATUS_CARRIERS` (change.diff:108-112): the doc says "the restatement rule covers every carrier" and lists `skills/arggon-cli/**` as a carrier, while the test scans only engineering.md, agents.md, and convention.md.

- **c17-f4** 4. `cli/src/adr-status-doc-contract.test.ts` (change.diff:215): the head region is trimmed only on `·`, `|`, or newline while the tail also stops at sentence, comma, and `)` boundaries, so an earlier sentence before the first link on a line can be misread as that ADR's status (false positive).

- **c17-f5** 5. `cli/src/adr-status-doc-contract.test.ts` (change.diff:236): de-duplication compares exact strings, so "Partially superseded" reports both "Partially superseded" and "superseded" despite the longest-first comment.

