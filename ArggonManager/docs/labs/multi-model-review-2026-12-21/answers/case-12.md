<!-- rc=0 secs=137 -->
verdict: request-changes
objection: README.md:461 says every static export now carries a build stamp in the header meta and footer, yet README.md:459 and README.md:462 still promise that without `--details` the plain export stays byte-identical. `runBoard` always resolves a build (cli/src/board.ts:241) and always renders those stamp surfaces, so that documented invariant is now false. The docs must be reconciled (or the promise scoped) in this PR.
findings:
1. `cli/src/board-parity.test.ts:798` allocates a temp fixture with `mkdtempSync` in `newStampTree()` and neither caller at :826 nor :835 removes it, leaking directories on every test run.
2. `cli/src/board.test.ts:3188` creates another `mkdtempSync` directory without adding it to the file's `tmpDirs` cleanup list, leaving it behind after the test.
3. `cli/src/board-parity.test.ts:848` injects `build: BUILD` into `startBoardServer`, so the test never exercises the production `opts.build ?? buildVersion()` path or verifies capture-once-at-start, leaving that contract requirement unpinned.
