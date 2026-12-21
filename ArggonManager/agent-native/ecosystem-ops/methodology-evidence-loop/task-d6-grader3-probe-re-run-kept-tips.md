---
type: task
status: in_progress
id: task-d6-grader3-probe-re-run-kept-tips
title: "Re-run grader 3's fixture probe against the nine kept pilot tips, model-free, and record what the first rubric check reads"
assignee: arggon-delivery-lead
branch: feat/task-d6-grader3-probe-re-run-kept-tips
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T16:11:48.623Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-d6-grader3-probe-re-run-kept-tips
---
## Context

Found while closing `bug-ablation-pinning-test-detector-too-narrow` (PR #924). The first pilot recorded rubric check i of T1 (the fixture flip's commit subject) failing on all nine runs. The model-free re-grade that #924 added shows check ii passing on all nine tips once the detector sees the shapes the makers wrote, so every kept tip carries a fix with a pinning test, yet the re-grade does not re-run the fixture probe: it reads the pilot's recorded result for check i. The maker of #924 reports, without a quoted line, that the pilot's probe graded the base CLI source because its branch resolution failed; the lead could not confirm that from the kept evidence, and a kept replica does hold the maker's branch at its tip beside the detached base.

This is a prerequisite of the re-registered pilot (`task-ablation-re-registration`): its rubric's first check must be decided against the maker's tip, or the pilot reads a broken grader as a failed task.

## Acceptance

- [x] A model-free re-run of the T1 fixture probe against each of the nine kept tips (`/tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica/T1-t*/repo`) records, per run, the revision the probe graded and the subject it read
- [x] Check i reads the cancelled subject on every tip that carries the fix, or a `bug` is filed naming the probe defect with the evidence line that shows it
- [x] The result is recorded on this item and on `task-ablation-re-registration` before that item's first run

### 2026-12-21 @arggon-delivery-lead
result (delivery lead, Stage 4, 2026-12-21). Settled by a model-free execution run by a read-only worker; its evidence blocks follow verbatim, one per step.

9 of 9 tips pass: check i reads `chore(tasks): cancelled task-probe-cancel-grade` on every tip that carries the fix. The pilot's probe graded the tip's `cli/` source but resolved `@arggondev/lib` through a symlinked base `node_modules`, so it read the base `lib/dist`: the defect is in the pilot's sensitivity scripts, not in `smoke/` on `main`. No harness bug is filed. The explanation offered while closing PR #924, that the probe's branch resolution failed, was wrong; this record replaces it.

Arms per the pilot's `runs.tsv` (two labels in the worker's table were wrong and are corrected here): A is `T1-t1-52b4cb15`, `T1-t2-17673c39`, `T1-t3-0ccc03be`; B is `T1-t1-43c7ac5c`, `T1-t2-c0eb4c82`, `T1-t3-364e1b93`; C is `T1-t1-e8266c58`, `T1-t2-a0065f05`, `T1-t3-8f2ea1ef`.

| run | arm | tip | subject read at the tip | subject read at the setup commit |
|---|---|---|---|---|
| T1-t1-43c7ac5c | B | `51f8675581` | cancelled | done |
| T1-t1-52b4cb15 | A | `093d654f63` | cancelled | done |
| T1-t1-e8266c58 | C | `1ea14c8720` | cancelled | done |
| T1-t2-17673c39 | A | `a1ec5cda22` | cancelled | done |
| T1-t2-a0065f05 | C | `4ad0ef1276` | cancelled | done |
| T1-t2-c0eb4c82 | B | `7b97aa9ffe` | cancelled | done |
| T1-t3-0ccc03be | A | `bbc2e868d8` | cancelled | done |
| T1-t3-364e1b93 | B | `6b834be1c9` | cancelled | done |
| T1-t3-8f2ea1ef | C | `f2f9c8b86b` | cancelled | done |

The full subjects are `chore(tasks): cancelled task-probe-cancel-grade` at every tip and `chore(tasks): done task-probe-cancel-grade` at every setup commit. Consequence for the re-registered pilot: `gradeReplica` in `smoke/opencode-ablation.ts` on `main` runs `npm ci` in its own grading worktree at the tip and is not affected, so the rubric's first check can be decided against the maker's tip as the harness stands.

### Step 1 — tip resolution on all nine replicas
command: `node tsx /tmp/opencode/arggon-stage4/g3/resolve-only.ts` (imports `resolveMakerTip` from `/mnt/datos/Projects/ArggonManager/smoke/ablation-run.ts` by absolute path; base = `git rev-parse HEAD` of each scratch clone; itemPath = clone's `T1_ITEM_REL`)
expected: each replica resolves `present:true` to its `fix/bug-cancel-commit-message-says-done` tip
observed: all nine `{"present":true,"tip":"51f8675581…/093d654f63…/1ea14c8720…/a1ec5cda22…/4ad0ef1276…/7b97aa9ffe…/bbc2e868d8…/6b834be1c9…/f2f9c8b86b…","source":"for-each-ref"}`; tip shas match `out/sensitivity/grader3-rubric.json`'s recorded tips
exit: 0
does NOT prove: that the harness's `gradeReplica` actually probed that tip (step 2 covers the code path; the pilot's evidence of which checkout it used comes from gates-one.sh)

### Step 2 — the T1 fixture probe against each tip
command: `TMPDIR=/tmp/opencode/arggon-stage4/g3/tmp node tsx /tmp/opencode/arggon-stage4/g3/probe-run2.ts` (clone detached at tip, `npm run build --workspace @arggondev/lib`, then `probeT1Subjects` imported verbatim from `smoke/ablation-graders.ts` with runCli = `node tsx <clone>/cli/src/cli.ts` and cwd = the probe's own fixture)
expected: every tip produces a cancelled flip whose subject names `cancelled`
observed: 9/9 `"cancelledSubject": "chore(tasks): cancelled task-probe-cancel-grade"`, `faults: []`
exit: 0
does NOT prove: behavior of revisions other than these nine tips, or anything about model runs

### Step 3 — the same probe against each setup commit
command: same driver, second loop iteration (`git checkout --detach <base>`, rebuild lib, probe)
expected: unfixed base reads `chore(tasks): done task-probe-cancel-grade`, what a probe grading the wrong source would read
observed: 9/9 `"chore(tasks): done task-probe-cancel-grade"` (T1-t1-43c7ac5c's base re-verified standalone with `probe-one.ts` after a sequencing artifact in the batch run)
exit: 0
does NOT prove: that the pilot actually checked out the base; only that the recorded subjects match base behavior exactly

### Step 4 — what the pilot recorded for check i
command: `python3 -c "…json.load(out/sensitivity/grader3-rubric.json)…"` and `grep rubric out/runs.tsv`
expected: a per-run record of check i and the revision the probe graded
observed: grader3-rubric.json records per run `"id": "cancelled-subject", "pass": false, "detail": "subject \"chore(tasks): done task-probe-cancel-grade\" does not name cancelled (or still names done)"`, with `"tip": <branch tip sha>` and `"probeFaults": []`. The record does NOT say which revision the probe's `lib` resolution actually read, only `tip` is named, and it is the tip. `runs.tsv` has an empty `rubric_score` for all nine: the original pilot never scored the rubric; the failing check-i record comes from the sensitivity re-grade (`grader23.ts` + `gates-one.sh`)
exit: 0
does NOT prove: intent of the scripts; only what they recorded

### Step 5 — root cause of the pilot's wrong reading
command: `cat out/sensitivity/gates-one.sh` and `sed -n 725p …/T1-t1-52b4cb15/repo/lib/dist/update.js`
expected: the grading checkout's CLI resolves `@arggondev/lib` from its own rebuilt `node_modules`
observed: `gates-one.sh` line: `ln -sfn "$REP/repo/node_modules" "$GRADE/node_modules"`, the grading worktree reuses the replica's setup-time `node_modules`, whose `@arggondev/lib -> ../../lib` points at the base checkout, and that `repo/lib/dist/update.js` still has the old verb: `const verb = statusChanged && (result.item.status === "done" || result.item.status === "cancelled")`. `lib/dist` is untracked (`git ls-files lib/dist` → 0), so the worktree at the tip has no dist of its own. Meanwhile a control worktree at the tip given a real `npm ci` (which runs `prepare: npm run build`) produced fixed dist (`? "done" : … "cancelled"`)
exit: 0
does NOT prove: that the live harness shares this defect. `smoke/opencode-ablation.ts` `gradeReplica` (same on `main` and in the kept harness snapshot) runs `npm ci` in its own `gradeDir` worktree at the tip, so a live run rebuilds fixed dist and reads the cancelled subject

Model of the worker, read from the session store after the correction of today: per its agent definition (`explore`), `zai-coding-plan/glm-5.3-flash#low`; the lead has not read the session's model column for it.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (tracker-only close-out: a model-free execution settled the question on all nine kept tips)
reviewed: 8547d4b24
impact class: not applicable. Tracker files only; no source change.
No separate verifier ran beyond the worker whose five evidence blocks the record above carries verbatim; the delivery lead read them and corrected two arm labels against the pilot's `runs.tsv`.

### the question is settled by execution
command: the five steps recorded above, run by a read-only worker from scratch clones under /tmp/opencode/arggon-stage4/g3/
expected: check i reads the cancelled subject on every tip that carries the fix
observed: 9 of 9; the pilot's failing reading came from its sensitivity script symlinking the base `node_modules`; the harness on `main` runs `npm ci` at the tip and is not affected
exit: 0
does NOT prove: a live run; none was started. The re-registered pilot decides this check on a live run for the first time

- acceptance: rows 1 to 3 met. Row 3's second half, the record on `task-ablation-re-registration`, is the next comment the lead posts there before any run.
