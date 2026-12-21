Stored copy of the target context of `smoke/fixtures/paired-ablation/t3-defect.patch`.

- Taken from: `cli/src/cli.ts` at the pinned base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`
  (`cut-sheet.json` `baseCommit`), lines 700–730. The patch's hunk covers base
  lines 709–715 (`@@ -709,7 +709,9 @@`); the window adds margin on both sides so
  `git apply` finds the context with a negative offset.
- Extracted with:
  `git show b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d:cli/src/cli.ts | sed -n '700,730p' > cli.ts.txt`
- `sha256(cli.ts.txt)` = `sha256:5eef47f71599bd8c22f4a274d869b51e24e684bc8b916315f0a93f9b1b7a3652`
- Kept as `.txt` so no lint or ast-grep rule scans base-of-record code; the
  test materializes a copy at `cli/src/cli.ts` in a scratch directory.
- Why it exists: the patch-apply proof (`smoke/ablation-graders.test.ts`, the
  two-way context test) must run everywhere, including checkouts that cannot
  materialize the pinned base itself (shallow clones). The window is the part
  of the base the patch actually touches, so a clean apply plus a clean
  reverse here proves the patch is well-formed against the base's own bytes
  without any ancestor object present.
