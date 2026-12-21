---
type: task
status: todo
id: task-d4-c16-f1-the-comment-says-the-native-detail-block-accepted
title: "The comment says the native detail block \"accepted a glued box the gate rejects\", but the gate and kernel both accept `- [ ]x`, and the assertion only… (d4 review finding c16-f1)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 16, item `bug-three-acceptance-parsers-diverging`, group H, landing `143f74c5d`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: The comment says the native detail block "accepted a glued box the gate rejects", but the gate and kernel both accept `- [ ]x`, and the assertion only checks `preFixPluginRows("no list here\n")` is empty, proving nothing about the claimed divergence.
command: sed -n '536,538p' cli/src/acceptance-parity.test.ts && node /tmp/opencode/arggon-stage4/adj/c16-f1/probe.mjs
expected: If the claim holds, the comment is present and the probe shows `preFixPluginRows("- [ ]x")` returns a row while the assertion only exercises empty input.
observed:
comment present at lines 536-537; probe prints `glued: ["[ ] x"]` and `empty: []`.
exit: 0
does NOT prove: That the native block ever disagreed with the gate on real items; only that this particular assertion does not test the glued-box shape.
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c16-f1` in its body
