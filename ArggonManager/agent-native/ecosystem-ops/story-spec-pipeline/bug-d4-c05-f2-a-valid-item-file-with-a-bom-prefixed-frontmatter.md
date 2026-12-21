---
type: bug
status: todo
id: bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter
title: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position. (d4 review finding c05-f2)
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 05, item `bug-validate-does-not-check-frontmatter-present`, group H, landing `8f7f2f3a8`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position.
command: node probe (tsx) runValidate on fixture with task-bom.md containing BOM + "---\n..." at reserved position
expected: no MISSING_FRONTMATTER (the block is valid after BOM stripping)
observed:
["MISSING_FRONTMATTER:tasks/demo/e1/s1/task-bom.md"]
exit: 0
does NOT prove: that parseFrontmatter itself fails on BOM (it strips BOM correctly); only that the pre-parse sniff in items.ts does not
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c05-f2` in its body
