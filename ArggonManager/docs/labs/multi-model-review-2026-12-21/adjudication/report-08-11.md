# Adjudication report — cases 08, 09, 10, 11 (merged main)

| id | classification | severity | one-line reason |
|---|---|---|---|
| c10-o | confirmed | doc | README claims the N of M counter derives from the filtered leaf set, but main computes it from BOARD_ITEMS (all types); column counts use leaf cards |
| c10-f1 | confirmed | test | The "lens/filter operates on the leaf cards" unit test never applies a lens/filter or inspects filtered cards |
| c10-f2 | confirmed | test | The tree test slices from init-a and only asserts descendants occur somewhere, not nesting order |
| c10-f3 | confirmed | test | Three identical unscoped `<span class="count">1</span>` assertions cannot detect a misplaced count |
| c10-f4 | confirmed | test | No test exercises the detail drawer for container types hidden from columns |
| c11-o | refuted | none | `--prune` still refuses non-terminal items; `--release` is a separate, refusal-gated path for abandoned claims, not the prune reaper |
| c11-f1 | refuted | none | Unclaim clears the branch *field* by design (convention.md) while the git branch survives; release reads it from the worktree |
| c11-f2 | confirmed | defect | `classifyReleaseEntry` has no terminal-status check, so a done item's worktree/branch can be released (force-deleted) bypassing prune's merge gate |
| c11-f3 | confirmed | defect | On branch-delete failure the native path clears the record with `leftoverBranch`, the CLI throws and leaves the record |
| c11-f4 | confirmed | defect | When the status probe is undefined the dirty gate is skipped, yet CLI unlinks `.arggon.env`/node_modules link before removal, stripping them on a failed release |
| c11-f5 | confirmed | doc | CLI help says `--take-over-worktree` "records nothing", but the entry records `takeOver` and docs describe it |

### c10-o confirmed doc
claim: Columns' N of M/filter-count total counts every item in BOARD_ITEMS (all types) while columns render only task/bug cards, contradicting the README claim that the counter derives from the filtered leaf set
command: rg -n "Column counts and the \`N of M\` counter derive" cli/README.md && sed -n '3990,3996p' cli/src/board.ts
expected: README states the counter derives from the same filtered leaf set; code computes `total = BOARD_ITEMS.length` where BOARD_ITEMS is built from `sorted` (all items)
observed: README line 14: "Column counts and the `N of M` counter derive from the same filtered set, so they always match what is rendered." board.ts:3992 `var total = BOARD_ITEMS.length;` and 3245 `const lensItems: BoardLensItem[] = sorted.map(...)` (all items); e2e/board.smoke.spec.ts:650-651 documents total as "the whole item universe (BOARD_ITEMS)"
exit: 0
does NOT prove: whether the whole-universe filter count is itself a UX defect; it only proves the README claim is false on main (column counts themselves match rendered cards)

### c10-f1 confirmed test
claim: The "lens/filter operates on the leaf cards" test never applies a lens or filter or inspects filtered cards
command: sed -n '3347,3367p' cli/src/board.test.ts
expected: a test that exercises lens/filter application and inspects filtered cards for hidden types
observed: test only asserts lens chips render, BOARD_ITEMS contains all six types, and `boardTreeDisplay(BOARD_ITEMS, visibleIds)` is referenced; no filter application or card inspection
exit: 0
does NOT prove: that filtering is broken; only that this unit test does not pin the behavior

### c10-f2 confirmed test
claim: The tree test slices from data-id="init-a" to the end and only asserts descendants occur somewhere afterward
command: sed -n '3315,3329p' cli/src/board.test.ts
expected: assertions verifying epic under initiative, story under epic, leaves under story (nesting order)
observed: `const initNode = tree.slice(tree.indexOf('data-id="init-a"'));` then `.toContain('data-id="epic-a"')` etc.; no positional/order checks
exit: 0
does NOT prove: that nesting is wrong on main; only that the test does not verify it

### c10-f3 confirmed test
claim: Column-count assertions repeat the same unscoped `<span class="count">1</span>` substring three times
command: sed -n '3331,3345p' cli/src/board.test.ts
expected: scoped assertions distinguishing which column each count belongs to
observed: three identical `expect(board).toContain('<span class="count">1</span>');` lines; aggregate caught only by the separate meta-counts line
exit: 0
does NOT prove: that counts are misplaced on main; only that the test cannot detect it

### c10-f4 confirmed test
claim: Added coverage does not exercise the detail drawer for container types hidden from columns
command: grep -n "init-a\|epic-a\|story-a" cli/src/board.test.ts | grep -i "drawer\|detail"
expected: at least one drawer assertion for a hidden container type
observed: no matches; drawer tests (describe at 1107/1525) contain no container-type ids
exit: 1
does NOT prove: that the drawer fails for containers; only that the requirement is unpinned

### c11-o refuted none
claim: `cleanup --release` reaps a non-done item, violating the invariant that cleanup never reaps a non-done item
command: sed -n '507,510p' lib/src/cleanup.ts
expected: `--prune` refuses non-terminal items (the reaper); `--release` is a separate explicit path
observed: `if (!CLEANUP_TERMINAL_STATUSES.has(item.status)) { entry.reason = ...; return entry; }` in `classifyCleanupEntry` (prune); `classifyReleaseEntry` has no such gate by design (abandoned claims)
exit: 0
does NOT prove: that `--release` is safe in all cases; only that the prune reaper never reaps non-done items and release is a distinct gated path

### c11-f1 refuted none
claim: Unclaiming clears the recorded branch, whereas the contract requires keeping it
command: sed -n '652,661p' lib/src/update.ts && sed -n '275p' ArggonManager/docs/convention.md
expected: unclaim clears the branch field (v0 convention) while the git branch survives; release reads it from the worktree
observed: `newBranch = null` when `newStatus === "todo" && item.status === "in_progress"`; convention.md: "Unclaim ... clears branch alongside assignee"; release test comment: "The branch comes from the WORKTREE: the unclaim cleared the item field."
exit: 0
does NOT prove: the contract title's wording is ambiguous; it does not prove whether "branch" in the title meant the field or the git branch

### c11-f2 confirmed defect
claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item
command: npx tsx /tmp/opencode/arggon-stage4/adj/c11-f2/probe2.mts
expected: a done item with a live worktree is not releasable (terminal items must use --prune)
observed: {"status":"done","releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}
exit: 0
does NOT prove: that any real run hit this; only that the classifier permits it

### c11-f3 confirmed defect
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record
command: sed -n '742,768p' cli/src/cleanup.ts && sed -n '5579,5628p' opencode/plugins/arggon/index.ts
expected: both surfaces handle branch-delete failure identically
observed: CLI wraps deleteBranchForce inside the outer try (throws -> catch at 768, no record clear); native wraps it in its own try/catch (5580-5597) and continues to clear/commit the record with `leftoverBranch`
exit: 0
does NOT prove: which behavior is correct; only that they differ

### c11-f4 confirmed defect
claim: When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal
command: sed -n '1072,1117p' lib/src/cleanup.ts && sed -n '703,721p' cli/src/cleanup.ts
expected: on an unanswered probe the release refuses (or restores) rather than stripping env before a possibly-failed removal
observed: lib: `if (porcelain !== undefined) { ... blocking ... }` (gate skipped when undefined); CLI: `unlinkNodeModulesLink`/`unlinkWorktreeEnv` at 709-714 run before `removeWorktree` at 720, whose throw reaches catch at 768
exit: 0
does NOT prove: that a real probe failed in practice; only that the code path strips files on a failed removal

### c11-f5 confirmed doc
claim: CLI help says `--take-over-worktree` "records nothing", but implementation and docs record `release.takeOver`
command: sed -n '3011,3012p' cli/src/cli.ts && grep -n "takeOver" lib/src/cleanup.ts
expected: help text matches the recorded `takeOver` field
observed: help: "release a worktree whose stamped owner is presumed dead (records nothing — the stamp is reaped; ...)"; lib sets `entry.takeOver = { replacedIdentity, replacedClaimedAt }` and docs (json-output.md/agents.md) describe it
exit: 0
does NOT prove: any runtime failure; only the documentation mismatch

case 08: 0 confirmed, 0 refuted, 0 not-checkable
case 09: 0 confirmed, 0 refuted, 0 not-checkable
case 10: 5 confirmed, 0 refuted, 0 not-checkable
case 11: 4 confirmed, 2 refuted, 0 not-checkable


?? .archify/
?? .arggon/
?? .opencode/planboard/
nothing edited
