<!-- rc=0 secs=715 -->
verdict: request-changes
objection: The change gives `sortByPriority` and `sortByNextRank` a new recency tie-break (lib/src/view-model.ts:133-138, 178-187), but the only related test edits are renames: the priority test at lib/src/view-model.test.ts:126 and the TUI priority test at cli/src/tui.test.ts:1062 still use fixtures without `updated` values, and no test exercises `sortByNextRank` ties with differing dates. Contract acceptance requires tests to pin the order, so this behavior change—affecting existing priority/next-rank controls—is unverified and can regress silently.
findings:
1. README.md:455 and README.md:476 still describe the `priority` sort as only the ADR 0009 tier, omitting the recency tie-break now implemented at lib/src/view-model.ts:133-138, so the docs where the order is described are not fully updated.
2. The renamed `visibleItems` and `visibleTuiItems` tests at lib/src/view-model.test.ts:198 and cli/src/tui.test.ts:331 keep id-ordered fixtures without `updated` values, so they pass through the id tie-break rather than pinning the updated-then-id order they now name.
3. The new tests cover only the columns; no test pins the grouped-ancestry tree staying id-sorted when it receives `sortByUpdated`-ordered input (lib/src/view-model.ts:290-292), leaving contract item 1's tree-preservation claim unpinned.
4. e2e/board.smoke.spec.ts:613-617 changes an unrelated drawer/footer build-stamp assertion by splitting off the friction badge, adding scope unrelated to column sorting and relaxing an exact-equality check.
5. The new parity test creates a mkdtemp tree at cli/src/board-parity.test.ts:877 without removing it, leaking a temp directory per run despite the `removeFixtureTree` import.
