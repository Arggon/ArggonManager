---
type: task
status: todo
id: task-d4-c04-f1-plan-t5-still-claims-doctor-json-gains-the-fricti
title: plan T5 still claims doctor --json gains the friction block while T6 owns doctor reporting. (d4 review finding c04-f1)
parent: story-adopter-feedback
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 04, item `task-explore-adopter-feedback-channel`, group H, landing `12df1ee0d`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **doc**.

The adjudicator's evidence, verbatim:

```
claim: plan T5 still claims doctor --json gains the friction block while T6 owns doctor reporting.
command: sed -n '59,76p' /home/arggondev/Projects/ArggonManager/ArggonManager/docs/plans/plan-friction-capture-018.md
expected: T5 and T6 both claim doctor friction reporting with no sole-ownership statement
observed:
59: ### T5: Surface parity + JSON contract docs
60:
61: - `tools.arggon.friction` and the `arggon_friction` MCP tool; `doctor --json`
62:   gains the additive `friction` block; `docs/json-output.md` documents both.
...
66: ### T6: The behavioral carrier change (trigger + doctor visibility + skill)
67:
68: - Marked trigger block in `templates/docs/opencode/agents/arggon-worker.md` and
69:   `arggon-coordinator.md`; `doctor` reports `triggerPresent`/`triggerVersion` per
70:   file; ...
exit: 0
does NOT prove: that the code lacks sole ownership (doctor.test.ts says owned solely by trigger carrier); only that the plan text is ambiguous
```

## Acceptance

- [ ] The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one
- [ ] The pull request names this item and the d4 finding `c04-f1` in its body
