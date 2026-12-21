---
type: bug
status: todo
id: bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded
title: writeFileSync in saveBaselineSnapshot is unguarded (d4 review finding c15-f2)
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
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

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c15-f2` in its body
