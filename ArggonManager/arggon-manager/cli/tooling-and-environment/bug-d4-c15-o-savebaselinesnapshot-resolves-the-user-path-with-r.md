---
type: bug
status: in_progress
id: bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
title: "saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape (d4 review finding c15-o)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T22:47:42.523Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape
command: node -e "const {resolve}=require('path'); console.log(resolve('/repo', '/etc/passwd')); console.log(resolve('/repo', '../escape'));"
expected: absolute and ../ paths escape /repo
observed:
/etc/passwd and /escape
exit: 0
does NOT prove: that a malicious invocation has occurred, only that the code permits it
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-o confirmed again
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts` (executes the exact `resolve(repoRoot, file)` expression with the smoke file's real repoRoot for an absolute scratch path, a `../` path and a relative control) plus `sed -n '2620,2622p' smoke/opencode-smoke.ts`
expected: if the claim is true, absolute and `../` paths resolve outside the repo and are written unchecked.
observed: `resolve(repoRoot, absolute scratch path): /tmp/opencode/arggon-stage4/recheck/adj/escape-out.json` / `resolve(repoRoot, '../outside-repo.json'): /mnt/datos/Projects/outside-repo.json` / control stays at `/mnt/datos/Projects/ArggonManager/smoke/baseline.json`; quoted main: `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });`
exit: 0
does NOT prove: the write itself (saveBaselineSnapshot is not exported and its only caller is `main()`, which runs the model harness this recheck must not run); the resolution expression and the unchecked write are verbatim main, and the `--save-baseline` CLI flag accepts any path a user (or a wrapper script) passes.
