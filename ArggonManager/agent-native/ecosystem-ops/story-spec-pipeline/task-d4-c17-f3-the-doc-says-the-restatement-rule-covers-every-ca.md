---
type: task
status: todo
id: task-d4-c17-f3-the-doc-says-the-restatement-rule-covers-every-ca
title: "The doc says \"the restatement rule covers every carrier\" and lists `skills/arggon-cli/**` as a carrier, while the test scans only engineering.md, agen… (d4 review finding c17-f3)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: The doc says "the restatement rule covers every carrier" and lists `skills/arggon-cli/**` as a carrier, while the test scans only engineering.md, agents.md, and convention.md (nine carriers, no skills).
command: grep -o "A carrier (\`agents.md\`, this file, \`convention.md\`, \`skills/arggon-cli/\*\*\`)" ArggonManager/docs/engineering.md; echo "---"; grep -c "skills/arggon-cli" cli/src/adr-status-doc-contract.test.ts
expected: If the claim holds, the prose lists skills as a carrier and the test file contains no skills carrier entry.
observed:
`A carrier (\`agents.md\`, this file, \`convention.md\`, \`skills/arggon-cli/**\`)`; grep count in the test file is 0 for a STATUS_CARRIERS/LINK_CARRIERS entry (skills appears only in comments).
exit: 0
does NOT prove: That skills actually carries a status restatement (the suite comment says none of its markdown files has a relative ADR link); only the prose/code scope mismatch.
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c17-f3` in its body
