---
type: task
status: todo
id: task-d4-c06-f2-the-reproducer-spawns-cli-subprocesses-via-spawnn
title: "the reproducer spawns CLI subprocesses via spawnNodeCli, not the MCP entrypoint named in the contract. (d4 review finding c06-f2)"
parent: story-self-improvement
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 06, item `bug-native-comment-lost-update`, group E, landing `32c487a1f`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the reproducer spawns CLI subprocesses via spawnNodeCli, not the MCP entrypoint named in the contract.
command: sed -n '96,102p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: spawnNodeCli usage
observed:
96: function commentConcurrently(dir, id, texts) {
97:   const children = texts.map((text) =>
98:     spawnNodeCli(["comment", id, text, "--author", "agent", "--json"], {
exit: 0
does NOT prove: that the CLI path differs from the MCP path; only that the named MCP entrypoint is not exercised
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c06-f2` in its body
