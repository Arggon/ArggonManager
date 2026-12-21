---
type: task
status: todo
id: task-d4-c17-o-the-contract-requires-correcting-every-remaining-p
title: "The contract requires correcting every remaining `Proposed` restatement of ADRs 0003/0010 in docs/engineering.md:230 and spec/plan 009, but spec/plan … (d4 review finding c17-o)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: The contract requires correcting every remaining `Proposed` restatement of ADRs 0003/0010 in docs/engineering.md:230 and spec/plan 009, but spec/plan 009 still say "ADR 0010 Proposed" while the ADR is "Partially superseded".
command: grep -n "Proposed" ArggonManager/docs/specs/spec-opencode2-009.md ArggonManager/docs/plans/plan-opencode2-009.md; echo "---"; grep -n "0003\|0010" ArggonManager/docs/engineering.md
expected: If the claim holds, the two spec/plan lines still contain "Proposed" for ADR 0010.
observed:
`spec-opencode2-009.md:87:- [ ] W0 foundation: ADR 0010 Proposed, this spec and plan merged, tracker` and `plan-opencode2-009.md:24:- ADR 0010 (Proposed), spec-opencode2-009, this plan, epic ...`; engineering.md shows ADR 0003/0010 only as neutral links (no status restatement).
exit: 0
does NOT prove: That leaving them is a defect rather than an intentional dated-record exclusion (the suite header at cli/src/adr-status-doc-contract.test.ts:70 declares plans/specs deliberately not pinned); only that the lines remain.
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c17-o` in its body
