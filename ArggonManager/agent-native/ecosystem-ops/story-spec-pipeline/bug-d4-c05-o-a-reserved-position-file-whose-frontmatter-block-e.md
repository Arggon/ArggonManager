---
type: bug
status: todo
id: bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e
title: a reserved-position file whose frontmatter block exists but has lost type validates ok. (d4 review finding c05-o)
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 05, item `bug-validate-does-not-check-frontmatter-present`, group H, landing `8f7f2f3a8`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: a reserved-position file whose frontmatter block exists but has lost type validates ok.
command: node probe (tsx) runValidate on fixture with task-notype.md containing "---\nfoo: bar\n---" at reserved position
expected: MISSING_FRONTMATTER (or equivalent) for the reserved-position file
observed:
[] (no errors)
exit: 0
does NOT prove: that the design's no-type => plain document rule is wrong in general; only that at a reserved item position a typeless block passes validate
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c05-o` in its body
