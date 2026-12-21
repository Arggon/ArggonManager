---
type: task
status: todo
id: task-d4-c04-o-spec-friction-capture-020-md-still-says-a-missing
title: "spec-friction-capture-020.md still says a missing gh degrades tier b to tier a, contradicting the tier-B contract. (d4 review finding c04-o)"
parent: story-adopter-feedback
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 04, item `task-explore-adopter-feedback-channel`, group H, landing `12df1ee0d`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: spec-friction-capture-020.md still says a missing gh degrades tier b to tier a, contradicting the tier-B contract.
command: rg -n "degrades tier" /home/arggondev/Projects/ArggonManager/ArggonManager/docs/specs/spec-friction-capture-020.md
expected: the criterion names a gh-dependent downgrade for tier b
observed:
282:       `gh` degrades tier `b` to tier `a` without an error (stage 1 requires no
exit: 0
does NOT prove: that an implementation performs such a downgrade; it is a doc-level contradiction only
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c04-o` in its body
