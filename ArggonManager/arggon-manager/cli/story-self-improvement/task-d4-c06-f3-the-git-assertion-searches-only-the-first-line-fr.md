---
type: task
status: todo
id: task-d4-c06-f3-the-git-assertion-searches-only-the-first-line-fr
title: "the git assertion searches only the first-line fragment, not the complete body. (d4 review finding c06-f3)"
parent: story-self-improvement
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 06, item `bug-native-comment-lost-update`, group E, landing `32c487a1f`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **test**.

The adjudicator's evidence, verbatim:

```
claim: the git assertion searches only the first-line fragment, not the complete body.
command: sed -n '148,153p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: fragment derived from first line and used in git log -S
observed:
149: for (const text of texts) {
150:   const fragment = text.split("\n")[0]; // "A-body" / "B-body"
151:   const log = git(["log", "--all", "-S", fragment, "--", file], dir);
152:   expect(log.length > 0).toBe(true);
153: }
exit: 0
does NOT prove: that the full body is absent from git; only that the assertion does not check it
```

## Acceptance

- [ ] A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details
- [ ] The pull request names this item and the d4 finding `c06-f3` in its body
