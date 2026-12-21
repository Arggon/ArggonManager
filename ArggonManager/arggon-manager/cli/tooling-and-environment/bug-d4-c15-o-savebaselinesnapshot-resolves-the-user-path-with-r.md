---
type: bug
status: todo
id: bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r
title: "saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape (d4 review finding c15-o)"
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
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

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c15-o` in its body
