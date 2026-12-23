---
type: task
status: todo
id: task-d4-c17-f2-engineering-md-claims-renaming-an-adr-needs-no-do
title: "engineering.md claims renaming an ADR \"needs no documentation edit elsewhere\", contradicting the suite's premise that renaming breaks the build when c… (d4 review finding c17-f2)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: engineering.md claims renaming an ADR "needs no documentation edit elsewhere", contradicting the suite's premise that renaming breaks the build when carriers link the old filename.
command: sed -n '289p' ArggonManager/docs/engineering.md | grep -o "adding, accepting, superseding or renaming an ADR needs no documentation edit elsewhere — only the ADR file and its index row."
expected: If the claim holds, the sentence is present.
observed:
`adding, accepting, superseding or renaming an ADR needs no documentation edit elsewhere — only the ADR file and its index row.`
exit: 0
does NOT prove: The author's intended scope of "documentation edit" (status restatement vs. link repair); only that the literal sentence includes "renaming".
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c17-f2` in its body
