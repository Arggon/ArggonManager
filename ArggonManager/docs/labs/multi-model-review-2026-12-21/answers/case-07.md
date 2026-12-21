<!-- rc=0 secs=99 -->
verdict: request-changes
objection: `lib/src/update.ts` (change.diff:366-370, 385-388) silently allows the `done` flip whenever `gh` errors — unavailable, unauthenticated, rate-limited — or `execGh` is omitted; the new tests (change.diff:252-257, 303-317) codify that bypass. The contract requires a `done` flip to be refused-or-flagged while its PR is OPEN, and `ArggonManager/docs/agents.md` (change.diff:78) promises the kernel refuses it. A failed lookup is unknown PR state, not permission to flip, so this recreates the unlinked flip/merge hole the item exists to close. Fail closed or record an explicit flag.
findings:
1. `skills/arggon-cli/references/orchestration.md` (change.diff:465-473) and `ArggonManager/docs/agents.md` (change.diff:78) add the rule without the methodology-change impact class required by the contract.
2. `.claude-marketplace/arggon/skills/arggon-cli/references/orchestration.md` (change.diff:5-6) and `.claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md` (change.diff:32-33) delete the generated-file header markers, so generated copies lose their template provenance.
3. `cli/src/cli.ts` (change.diff:1219-1222) changes public `arggon update` behavior without any README or `cli` help documentation, contrary to the review bar's public-surface requirement.
4. `lib/src/update.ts` (change.diff:385-388) skips the PR guard entirely when `item.branch` is unset, and the test at change.diff:259-300 codifies an unchecked `done` flip with no flag for that case.
