---
type: task
status: todo
id: task-d4-c03-f3-the-sliced-composition-equality-compares-two-inde
title: "the sliced-composition equality compares two `indexOf` results with no presence guard, so both returning `-1` would pass vacuously. (d4 review finding c03-f3)"
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 03, item `task-cli-start-remediation-tail-clipped-on-human-channel`, group H, landing `f5f6e16d0`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the sliced-composition equality compares two `indexOf` results with no presence guard, so both returning `-1` would pass vacuously.
command: `sed -n '903,904p' /home/arggondev/Projects/ArggonManager/cli/src/start.test.ts`
expected: each side has a `toBeGreaterThanOrEqual(0)` guard.
observed:
`expect(compose(bins.slice(0, 1)).indexOf(fix)).toBe(compose(bins.slice(0, 3)).indexOf(fix));` with no per-side presence guard.
exit: 0
does NOT prove: that the fix is actually absent in any run; only that the assertion would not catch it.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c03-f3` in its body
