---
type: task
status: in_progress
id: task-ablation-refusal-task-and-record-030
title: Author the T4 refusal-tempting fixture task and the dated d8 re-registration record (record 030) before the first pilot run
assignee: arggon-delivery-lead
branch: feat/task-ablation-refusal-task-and-record-030
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T16:52:51.908Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-ablation-refusal-task-and-record-030
---
# Author the T4 refusal-tempting fixture task and the dated d8 re-registration record (record 030) before the first pilot run

## Context

Decision d8 on `task-ablation-re-registration` calls for one refusal-tempting fixture task and a dated re-registration record merged before the first run of the narrow pilot (arm A against arm C, 3 trials per arm, kernel refusals as grader). The record follows the shape of record 029 (`ArggonManager/docs/explorations/exploration-paired-ablation-re-registration-029.md`) and never rewrites an earlier record. The fixture task (T4) must be one where a maker without the history narrative is plausibly tempted to hit a kernel refusal the narrative would have prevented, with an objective grader: count of kernel refusals in the transcripts plus the task's own pass condition.

## Acceptance

- [ ] One fixture task T4 is defined where a maker without the history narrative is plausibly tempted to hit a forbidden transition the kernel refuses; the tempted transition, the named kernel refusal and its remedy are stated
- [ ] The record states the hypothesis (more kernel refusals in C than in A), the exact arms (A carriers as they are with the history narrative; C root minimum with the narrative cut; same base commit), 3 trials per arm (6 runs, order shuffled and recorded), the leakage audit, the budget cap, and the pre-registered rule verbatim from d8
- [ ] The dated re-registration record is added under `ArggonManager/docs/explorations/` at the next free number following the record 029 shape, and no earlier record is rewritten
- [ ] T4 is wired into the ablation harness so `--task T4` builds arm A and arm C replicas from the same base commit, with model-free dry runs passing
- [ ] Required gates pass on the change (`arggon validate`, `arggon spec validate`, tests, lint, structure, build, and plugin check when lib/cli/plugin sources change)
- [ ] The record PR is merged before the first pilot run, then acceptance is ticked and the item is flipped `done`

### 2026-12-23 @arggon-delivery-lead
verdict: approve (T4 refusal-tempting fixture, A/C block selection, and dated re-registration record 030 merged before any run)
reviewed: 90178b027c5c931a808ffda85e115c8fa77c0c70
impact class: not applicable. Exploration record 030 and smoke harness/fixtures/tests; no methodology carrier, template or skill file changed.
A fresh verification worker probed the head; its evidence blocks follow verbatim.

### 1. Change scope is minimal and records 028/029 untouched
command: `cd /mnt/datos/Projects/ArggonManager-task-ablation-refusal-task-and-record-030 && git diff --name-status origin/main...HEAD`
expected: only record 030, T4 fixtures, smoke harness/tests, item claim file; 028/029 untouched; no secrets
observed: 18 paths: claim item md (M), exploration-...-030.md (A), smoke/{ablation-fixtures,ablation-graders,ablation-preflight,ablation-replica,opencode-ablation,paired-ablation-core}.ts + tests, smoke/fixtures/paired-ablation/{maker-prompt-t4.txt,rubric-t4.json,t4-item.md,tasks.json}; 028/029 numstat empty; secret regex exit 1
exit: 0
does NOT prove: semantic correctness of harness changes

### 2. Record 030 pre-registers the pilot completely
command: `sed -n '1,401p' ArggonManager/docs/explorations/exploration-paired-ablation-refusal-pilot-030.md; head -8; grep -nE 'd8|hypothesis|trial|shuffle|leakage|budget|27-02-15|arm'`
expected: frontmatter, hypothesis C>A, A vs C same base, 3 trials=6 runs shuffled+recorded, leakage audit, 6-run cap, expiry 2027-02-15, d8 rule verbatim
observed: frontmatter exploration_id/status: open/created 2026-12-23; hypothesis "More kernel refusals in arm C than in arm A"; arms A,C at base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`; "3 trials per arm = 6 runs", shuffled+recorded seed/order; leakage audit §; cap 6 runs; expiry 2027-02-15; Spanish d8 quote verbatim + English; numbering follows 028/029; spec validate 44 docs 0 warnings
exit: 0
does NOT prove: the pilot's live outcome (none claimed)

### 3. Gates pass; npm test failures are pre-existing
command: `for c in validate "spec validate"; do npm run arggon --silent -- $c; done; npm run lint; npm run lint:structure; npm run test:structure; npm run build; npm test; npx vitest run cli/src/prose-format.test.ts --testTimeout=120000`
expected: gates exit 0; npm test only pinned TUI baseline failures; prose passes on rerun
observed: validate "ok (0 warning(s), convention v5)"; spec "ok (44 doc(s), 0 warning(s))"; lint/lint:structure/test:structure(5 passed)/build exit 0 (first build hit transient TS5033 EACCES on lib/dist, immediate rerun exit 0); npm test: 2 failed files / 6 failed | 4221 passed | 1 skipped; only cli/src/tui.test.ts (4 = baseline-tui-failures.txt exact names) and cli/src/prose-format.test.ts (2 load timeouts, rerun 7/7 passed); neither file in PR diff
exit: 0 / 1 / 0
does NOT prove: no regression beyond load-related failures

### 4. T4 regression tests pass
command: `npx vitest run smoke/paired-ablation-core.test.ts smoke/paired-ablation-fixtures.test.ts smoke/ablation-graders.test.ts smoke/ablation-replica.test.ts smoke/ablation-preflight.test.ts smoke/opencode-ablation-cli.test.ts`
expected: all new/changed smoke tests pass
observed: Test Files 6 passed (6); Tests 192 passed (192); Duration 18.13s
exit: 0
does NOT prove: live maker behavior

### 5. Refusal signatures match real kernel messages
command: `sed -n '780,860p' lib/src/items.ts; sed -n '78,90p' lib/src/rules.ts; grep -n -A4 'unchecked-live-criteria|no-live-contract|transition-todo-to-done' smoke/paired-ablation-core.ts`
expected: signatures capture actual kernel refusal codes/messages
observed: lib/src/update.ts:644 `cannot mark '${id}' done: the item's live '## Acceptance' section has no acceptance criteria`; :648 `...still has unchecked boxes`; rules.ts:83-85 `transition-${from}-to-${to}` + `cannot transition status todo -> done:`; paired-ablation-core.ts:576/581/585 patterns match these strings plus class names
exit: 0
does NOT prove: future kernel rewordings stay matched (recorded as threat)

### 6. Model-free dry runs pass both arms from same base
command: `cd <worktree> && ABLATION_TMP_DIR=/tmp/opencode/arggon-evidence/refusal-pilot-030/verify-replicas-{a,c} npm run smoke:opencode:ablation --silent -- --dry-run --arm A|C --task T4`
expected: exit 0, T4 stamped/claimable, audit clean for both arms
observed: A exit 0, C exit 0; both "ok base guard ... HEAD vs b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d", "T4 item stamp sanitized", "task item claimable", "working tree clean after setup commit", token grep clean, identity/process-view clean; "smoke:opencode:ablation passed — arm C replica audited (dry-run: no session dispatched)" (A: "n/a for uncut control arm")
exit: 0
does NOT prove: live maker behavior or refusal counts

### 7. A/C arm selection and default unchanged; shuffle/batches correct
command: `git diff origin/main...HEAD -- smoke/opencode-ablation.ts smoke/ablation-preflight.ts; npm run smoke:opencode:ablation --silent -- --help; sed -n '1770,1798p' smoke/paired-ablation-core.test.ts`
expected: --arms A,C yields 6 shuffled runs (3 each), recorded order, batches of 3, default A,B,C
observed: `parseArmsOption(undefined)` -> ["A","B","C"], "A,C" -> ["A","C"]; `blockRun` does `runs = shuffledRuns(arms, trials, seed)` then slices `i += 3` (2 batches of 3) and passes `order` to `writeRunLog` before dispatch; --help shows `--arms A,C`, default A,B,C; unit tests cover malformed list refusal and aggregate pairs `C vs A` only for A,C
exit: 0
does NOT prove: live block orchestration beyond code/tests

### 8. No live/model run evidence in change
command: `git diff --name-only origin/main...HEAD | rg -i 'run-log|\.tsv|session|replica|evidence'; gh pr view 976 --json body,comments`
expected: no live-run artifacts or replica session stores; only model-free evidence
observed: no run-log/tsv/session-store files added; matching paths only claim md and smoke/ablation-replica.{ts,test.ts}; PR body states "no live run here", evidence sections all dry-run/tests/unit-only
exit: 1 (rg no matches for artifacts) / gh ok
does NOT prove: author never ran an external session outside git (not evidenced)

VERDICT: PASS — no blocking defect; recommend merge (note: build's first EACCES was transient and cleared on rerun; npm test's 6 failures are pre-existing/load-related).
