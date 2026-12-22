---
type: bug
status: in_progress
id: bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
title: writeFileSync in saveBaselineSnapshot is unguarded (d4 review finding c15-f2)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T21:23:50.712Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
---

## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: writeFileSync in saveBaselineSnapshot is unguarded
command: sed -n '2612,2624p' smoke/opencode-smoke.ts
expected: a bare writeFileSync with no try/catch
observed:
const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });
exit: 0
does NOT prove: that a failure has occurred, only that it would throw uncaught
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-f2` in its body

### 2026-12-21 @arggon-delivery-lead

second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-f2 confirmed again

claim: writeFileSync in saveBaselineSnapshot is unguarded.
command: `sed -n '2611,2626p' smoke/opencode-smoke.ts && rg -n "saveBaselineSnapshot" smoke/opencode-smoke.ts`
expected: if the claim is true, the function body has no try/catch around the write and its only caller is unguarded too.
observed: the function (2612-2626) does `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });` with no try/catch; `rg` shows the sole caller is `2563: if (baselineArgs.saveBaseline !== undefined) saveBaselineSnapshot(baselineArgs.saveBaseline);` inside `main()`, itself unguarded.
exit: 0
does NOT prove: a failure has occurred; the function is not exported and the only path to it runs the model harness, so nothing else was executable — a write error (read-only target, missing parent dir, ENOSPC) would abort main uncaught, skipping fixture disposal below.
