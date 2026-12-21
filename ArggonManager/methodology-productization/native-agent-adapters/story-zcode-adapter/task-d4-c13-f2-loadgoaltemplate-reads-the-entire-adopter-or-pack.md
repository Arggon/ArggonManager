---
type: task
status: todo
id: task-d4-c13-f2-loadgoaltemplate-reads-the-entire-adopter-or-pack
title: loadGoalTemplate reads the entire adopter or packaged template before clipping to 8 KiB (d4 review finding c13-f2)
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **risk**.

The adjudicator's evidence, verbatim:

```
claim: loadGoalTemplate reads the entire adopter or packaged template before clipping to 8 KiB
command: rg -n "readFileSync\(candidate.path" cli/src/goal-mode.ts
expected: an unbounded readFileSync followed by clip
observed:
cli/src/goal-mode.ts:376:    const raw = readFileSync(candidate.path, "utf8");
exit: 0
does NOT prove: that any real template is large enough to matter
```

## Acceptance

- [ ] The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted
- [ ] The pull request names this item and the d4 finding `c13-f2` in its body
