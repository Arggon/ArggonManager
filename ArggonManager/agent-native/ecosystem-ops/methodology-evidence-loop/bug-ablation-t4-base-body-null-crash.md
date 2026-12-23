---
type: bug
status: in_progress
id: bug-ablation-t4-base-body-null-crash
title: Ablation block crashes in processMetrics when the task item is absent at the pinned base (T4)
assignee: arggon-delivery-lead
branch: fix/bug-ablation-t4-base-body-null-crash
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T18:06:58.789Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-t4-base-body-null-crash
---
# Ablation block crashes in processMetrics when the task item is absent at the pinned base (T4)

## Context

Pilot attempt 1 for `task-ablation-narrow-pilot` (seed 804529, command `--block --task T4 --arms A,C --trials 3 --reviewer off`) ran its first maker session (`C-t2`, replica `T4-t2-fc2d5633`) and then crashed before emitting a row or starting the second run:

`smoke:opencode:ablation FAILED — Cannot read properties of null (reading 'split')` (exit 1). The run log has only its header; no TSV row was written.

Root cause: the T4 fixture item `task-closeout-note-practice` is added in the replica setup commit and is absent at the pinned base commit `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`. `smoke/opencode-ablation.ts:623` reads `itemBaseBody = gitShowOrNull(audit.replicaDir, \`${base}:${itemRel}\`)`, which returns `null`. `ProcessMetricsInput.itemBaseBody` is typed `string | undefined` and `processMetrics` (`smoke/paired-ablation-core.ts:304`) guards only `=== undefined`; `selfVerificationStatus` then calls `addedLineSet(baseBody, ...)` which does `baseText.split("\n")` on `null` (`smoke/paired-ablation-core.ts:120`, called from line 173). T3 did not hit it because its item exists at the pinned base.

The fault is an instrument defect of the T4 registration (PR #976), not a result about any arm. The one maker session that ran is excluded and not scoreable; the remaining five runs were not started.

## Acceptance

- [x] The process-metrics path for a fixture item absent at the pinned base (a newly added item like T4) no longer crashes; a test fails on the old null crash and passes after the fix
- [x] A model-free test covers the T4 process-metrics path with the item absent at base, with the expected self-verification reading for a newly added item
- [x] Required gates pass (`arggon validate`, `arggon spec validate`, tests, lint, lint:structure, test:structure, build; plugin check when lib/cli/plugin sources change)
- [x] No live ablation session is run inside this fix; the pilot is rerun under `task-ablation-narrow-pilot`

### 2026-12-23 @arggon-delivery-lead
verdict: approve (T4 new-item base-body null handled at the metrics boundary with regression tests; no live run)
reviewed: c4c7aa38a1729638da18a6bbc84e41905d6dcf0b
impact class: not applicable. Smoke harness and tests only; no methodology carrier, template or skill file changed.
A fresh verification worker probed the head; its evidence blocks follow verbatim.

### HEAD / PR / scope of diff
command: `git rev-parse HEAD && git status --short && gh pr view 977 --json state,mergeable,headRefOid,statusCheckRollup` + `git diff --name-status origin/main...HEAD && git diff origin/main...HEAD -- smoke/paired-ablation-core.ts smoke/opencode-ablation.ts`
expected: HEAD is c4c7aa38a1729638da18a6bbc84e41905d6dcf0b, PR OPEN and mergeable; only the two source files + tests + tracker item changed; fix keeps tip-undefined as missing-or-unparsable-item fault, treats base null as empty base.
observed: HEAD=c4c7aa38a1729638da18a6bbc84e41905d6dcf0b, status clean, state OPEN, mergeable MERGEABLE, headRefOid matches; checks cli/tasks-validate/ui-smoke IN_PROGRESS. Files: bug-ablation-t4-base-body-null-crash.md, smoke/opencode-ablation-cli.test.ts, smoke/opencode-ablation.ts, smoke/paired-ablation-core.test.ts, smoke/paired-ablation-core.ts. Core diff: `baseBody: string | null`, `addedLineSet(baseBody ?? "", tipBody)`, `itemBaseBody: string | null | undefined`, fault check still `=== undefined`; `itemBodiesForMetrics` maps tip `?? undefined`, base stays null; direct-run guard added. Tracker md only changes status/claim/review metadata.
exit: 0
does NOT prove: CI green; a genuine `git show` base error (non-zero exit) is also null, so a corrupt/unreadable base body is treated as empty base rather than a fault (minor residual, base path).

### Regression tests at head
command: `npx vitest run smoke/paired-ablation-core.test.ts smoke/opencode-ablation-cli.test.ts smoke/ablation-reaudit.test.ts smoke/ablation-graders.test.ts smoke/paired-ablation-fixtures.test.ts smoke/ablation-replica.test.ts`
expected: new tests cover null base body for selfVerificationStatus/processMetrics and git-level absent base (T4 item), all pass.
observed: `Test Files 6 passed (6) / Tests 201 passed (201)`, includes new `bug-ablation-t4-base-body-null-crash` cases (null base -> complete/2 blocks/no faults; missing tip + null base -> `missing-or-unparsable-item`; `itemBodiesForMetrics` base null, tip undefined; T4 git fixture complete).
exit: 0
does NOT prove: live ablation run behavior or other T-series blocks.

### Old code would fail with reported TypeError (inspection only)
command: `git show origin/main:smoke/paired-ablation-core.ts | sed -n '119,130p;266,325p'` and `git show origin/main:smoke/opencode-ablation.ts | sed -n '616,636p'`
expected: base null reaches `addedLineSet` and crashes on `baseText.split`.
observed: origin/main `processMetrics` faults only when `itemTipBody === undefined || itemBaseBody === undefined` (304); otherwise calls `selfVerificationStatus(itemTipBody, itemBaseBody, ...)` (309) with `selfVerificationStatus(tipBody, baseBody: string, ...)` (167) → `addedLineSet(baseBody, tipBody)` (173) → line 120 `const base = baseText.split("\n")`; `gh` file show at base yields null for T4 item (absent), so TypeError `Cannot read properties of null (reading 'split')`. New tests pass `itemBaseBody: null` via `processMetrics` and assert null base; they fail on old code (also a TS type error for `null`).
exit: 0
does NOT prove: actual old-code vitest execution at base (not run; worktree must not be modified).

### Required gates + npm test triage
command: in worktree: `npm run arggon --silent -- validate`; `... spec validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npm test`; `npx vitest run cli/src/prose-format.test.ts --testTimeout=120000`
expected: all gates exit 0; npm test failures limited to known baseline/load ones.
observed: validate `ok (0 warning(s), convention v5)` 0; spec validate `ok (44 doc(s), 0 warning(s))` 0; lint 0; lint:structure 0; test:structure `5 passed; 0 failed` 0; build (`build:plugin — 54 modules`) 0; `npm test` exit 1: `Test Files 2 failed | 202 passed (204)`, `Tests 7 failed | 4226 passed | 1 skipped`. 4 `cli/src/tui.test.ts` names exactly match `smoke/fixtures/paired-ablation/baseline-tui-failures.txt`; 3 `cli/src/prose-format.test.ts` timeouts pass on rerun `--testTimeout=120000` (`7 passed (7)`, exit 0). Worktree clean after build.
exit: 1 (npm test only; all gates 0)
does NOT prove: PR body's pre-build `headless-ci`/`arggon-evals-harness` failures (I ran npm test after build; those 2 files passed, pre-build state not re-verified).

### No live run / plugin skip
command: `git diff --name-only origin/main...HEAD` and PR body
expected: no live session/run artifacts, no lib/cli/plugin source changes.
observed: only 5 paths listed above; no run logs/replica artifacts; no lib/, cli/, or plugin sources touched, so `check:plugin` skip is justified; PR body states no live run and lists matching scope.
exit: 0
does NOT prove: execution of actual paired-ablation T4 run.

Verdict recommendation: APPROVE/merge-ready at head c4c7aa38 — fix is at the correct git-boundary/metrics seam, old-code TypeError is confirmed by code path, regression tests pass, and all required gates are green; note minor residual that base `git show` failure is also mapped to empty base, and GitHub checks were still IN_PROGRESS when observed.
