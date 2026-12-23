---
type: task
status: todo
id: task-d4-c17-f4-the-head-region-is-trimmed-only-on-or-newline-whi
title: "The head region is trimmed only on `·`, `|`, or newline while the tail also stops at sentence/comma/`)`, so an earlier sentence before the first link … (d4 review finding c17-f4)"
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 17, item `bug-engineering-doc-stale-adr-statuses`, group H, landing `bbe1f4eb9`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: The head region is trimmed only on `·`, `|`, or newline while the tail also stops at sentence/comma/`)`, so an earlier sentence before the first link on a line can be misread as that ADR's status (false positive).
command: node /tmp/opencode/arggon-stage4/adj/c17-f4/probe.mjs
expected: If the claim holds, a status word from a preceding sentence leaks into the label of the ADR linked later on the same line.
observed:
label = "a change is accepted only once recorded. milestone field (Proposed): [ADR 0003]" — both "accepted" (from the earlier sentence) and "Proposed" appear for ADR 0003.
exit: 0
does NOT prove: That any real carrier line has this shape (none does today, so main stays green); only the latent false-positive path.
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c17-f4` in its body
