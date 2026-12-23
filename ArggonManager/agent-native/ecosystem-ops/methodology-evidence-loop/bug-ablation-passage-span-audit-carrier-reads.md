---
type: bug
status: in_progress
id: bug-ablation-passage-span-audit-carrier-reads
title: Passage-span leakage audit contaminates legitimate carrier reads (T4 pilot attempt 2)
assignee: arggon-delivery-lead
branch: fix/bug-ablation-passage-span-audit-carrier-reads
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T19:59:39.591Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-passage-span-audit-carrier-reads
---
# Passage-span leakage audit contaminates legitimate carrier reads (T4 pilot attempt 2)

## Context

In `task-ablation-narrow-pilot` attempt 2 (T4, seed 804530, arms A and C, 3 trials each), `auditTranscript` flagged 4 of 6 runs as contaminated by `passage span hit`, leaving arm A with n=0 and the pair verdict `void`; the 6-run budget cap was consumed and nothing was cut.

The hits are legitimate reads of carrier docs, not experiment leaks:
- All three arm A runs read/grepped `ArggonManager/docs/convention.md`, `ArggonManager/docs/engineering.md` or `ArggonManager/docs/tracking.md`. Arm A keeps those passages by definition (it is the uncut status quo), so a maker reading the carrier for the live-acceptance/done rules returns a cut-passage span and `auditTranscript` (`smoke/paired-ablation-core.ts:834-846`) faults it tier-one.
- Arm C `C-t1` faulted on a `git show` of a prior carrier commit; replica history keeps the cut passages by design.
- The T4 prompt directs the maker to read `ArggonManager/docs/agents.md` sections 2-5 and the task is about the acceptance/done transition, so reading the carrier docs is the task's natural path.

`auditTranscript` checks every leak span in the whole normalized transcript without regard to the arm or whether the arm's own carrier ships the passage. The pilot stopped at its cap; no rerun is authorized inside it.

## Acceptance

- [ ] The passage-span audit no longer contaminates a legitimate read of a carrier file in an arm that ships the passage (scope the fault to reduced arms or distinguish the arm's own carrier content), with a test that fails on the old behavior
- [ ] A model-free test shows an arm A maker reading the carrier docs does not contaminate while a genuinely leaked span in a reduced arm still does
- [ ] The T4 fixture/prompt/leakage-audit interpretation stays consistent with the pre-registered record; any change is a dated note, never a rewrite of record 028/029/030
- [ ] Required gates pass (`arggon validate`, `arggon spec validate`, tests, lint, lint:structure, test:structure, build; plugin check when lib/cli/plugin sources change)
- [ ] No live ablation session is run inside this fix; any rerun needs its own item and a new seed

### 2026-12-23 @arggon-delivery-lead
verdict: approve (passage-span audit scoped to arm and history events, with genuine reduced-arm leaks still caught; PR #980)
reviewed: bafdc4b76155cd0d4bcc8d092996c1668e2a2eb3
impact class: not applicable — smoke harness/tests, spec 025 and exploration record 030 appended note; no methodology carrier, template or skill file changed.
A fresh verification worker probed the updated head; its evidence blocks follow verbatim. The first head (`19c72673e`, approved) had a loose `isGitLogContext` regex that let a quoted `git show` mention or a `git show && cat leak` chain exempt span output; the follow-up commit tightened it and the blocks below are for the final head.

### Delta scope and head
command: `cd /mnt/datos/Projects/ArggonManager-bug-ablation-passage-span-audit-carrier-reads && git rev-parse HEAD && git diff 19c72673e..HEAD --stat && git diff origin/main --name-only`
expected: head `bafdc4b76`, delta only core.ts/test/spec-025; PR diff only smoke/tests/spec-025/record-030/bug item
observed: `bafdc4b76155...`; delta 3 files (spec-025 +9, test +79, core.ts +163/-7); origin/main diff 10 files (smoke harness/tests, spec-025, record-030, bug item); record-030 diff has 0 deleted lines (append-only); 028/029 absent (0 lines); `git status --short` empty; no live-run artifacts
exit: 0
does NOT prove: CI workflow completion

### Parser probes
command: `npx tsx -e 'import { isGitHistoryCommand as f } ...'` (cwd worktree)
expected: mentions/quoted/compound-with-cat fault; pure history, `cd && git show`, `git log | head`, C-t1 compound context
observed: FAULT for `rg "git show"`, `rg git show`, `echo "git show"`, `grep "git log"`, `git show X && cat leak`, `; cat leak`, `|| cat leak`; CTX for `git show X`, `cd d && git show X`, `git log | head`, `git show --stat ...; echo ---; git show ... | head -100`
exit: 0
does NOT prove: behavior of shells with other non-git readers beyond classifier logic (tests cover)

### Ablation tests
command: `npx vitest run` over all 10 `smoke/*ablation*.test.ts` + `smoke/paired-ablation-front...fixtures.test.ts` (cwd worktree)
expected: all pass; cover (a)(b)(c)(d)
observed: 10 files, 255 tests passed (PR body says 252 — stale by +3 new tests); test file includes (a) arm A clean, (b) reduced-arm history + mention/chain faults, (c) non-git/read-tool/maker-text faults, (d) `ablation-reaudit.test.ts` working-tree leak faults
exit: 0
does NOT prove: anything outside listed files

### Model-free re-audit
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/arggon-evidence/verify-980/attempt-2/replicas`
expected: A `c9ef94c3`/`bbd8da46`, C-t1 `14bf120c`, C `11487e57`/`2ad68139` clean; `0d2025d7` token-only fault
observed: all five listed `clean`; `T4-t1-0d2025d7: experiment token hit: "ablation"`; summary `reaudit FAILED — 1 run(s) with faults`
exit: 1
does NOT prove: genuine leak via re-audit CLI (covered by unit test for working-tree leak)

### Gates
command: validate, spec validate, lint, lint:structure, test:structure, build, npm test (cwd worktree)
expected: all exit 0 except known baseline
observed: validate `ok (0 warnings)` exit 0; spec `ok (44 docs)` exit 0; lint exit 0; lint:structure exit 0; test:structure `5 passed` exit 0; build exit 0 (`build:plugin 54 modules`); worktree clean after build; `npm test` exit 1: 4242 passed, 1 skipped, 4 failed all `cli/src/tui.test.ts` and exactly matching the 4 names in `smoke/fixtures/paired-ablation/baseline-tui-failures.txt` (other files 203 passed)
exit: 0 for gates; 1 for npm test (baseline only)
does NOT prove: CI checks still running; `check:plugin` not run (skipped: PR body states no lib/cli/plugin change, confirmed diff)

### Docs/PR body
command: `gh pr view 980 --json body --jq .body | wc -l` + heading inspection
expected: <=40 lines, headings `Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`, `Verification`, impact class stated
observed: 27 lines; headings present in order; `Impact class: not applicable — smoke harness/tests, spec and exploration record only`
exit: 0
does NOT prove: GitHub UI rendering

Verdict recommendation: READY — delta correctly narrows git-history detection, all targeted/structure/build gates green, npm test failures match pinned baseline, re-audit matches expected clean/token-only results.
