---
type: task
status: todo
id: task-d4-c07-f3-readme-and-cli-help-for-arggon-update-contain-no
title: README and cli help for arggon update contain no mention of the PR-guard behavior. (d4 review finding c07-f3)
parent: story-tracker-hygiene
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 07, item `bug-auto-merge-armed-not-merged`, group E, landing `4319aaf56`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: README and cli help for arggon update contain no mention of the PR-guard behavior.
command: grep -n "open PR\|PR targets\|done flip" /home/arggondev/Projects/ArggonManager/README.md /home/arggondev/Projects/ArggonManager/cli/src/cli.ts
expected: no matches
observed:
(no output)
exit: 1
does NOT prove: that documentation is required by the review bar; only that the stated surfaces do not mention it
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c07-f3` in its body
