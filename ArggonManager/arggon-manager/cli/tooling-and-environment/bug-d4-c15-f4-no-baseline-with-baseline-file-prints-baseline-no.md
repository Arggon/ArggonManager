---
type: bug
status: todo
id: bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no
title: "`--no-baseline` with --baseline <file> prints \"baseline not found: undefined\" (d4 review finding c15-f4)"
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: --no-baseline with --baseline <file> prints "baseline not found: undefined"
command: sed -n '2500,2520p' smoke/opencode-smoke.ts
expected: resolveBaseline prints undefined when file is undefined but explicit is set
observed:
if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(`smoke:opencode FAILED — baseline not found: ${file}`); process.exit(1); } }
exit: 0
does NOT prove: that the flags are commonly combined
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c15-f4` in its body
