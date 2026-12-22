---
type: bug
status: in_progress
id: bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str
title: "fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders (d4 review finding c13-o)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str
parent: story-zcode-adapter
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T22:17:00.884Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 13, item `task-zcode-goal-mode`, group H, landing `6bc995bab`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders
command: node -e "const template='GOAL: {{GOAL_OBJECTIVE}}'; const value='\$&'; const out=template.replaceAll('{{GOAL_OBJECTIVE}}', value); console.log(JSON.stringify(out));"
expected: the placeholder survives as {{GOAL_OBJECTIVE}} instead of the literal $&
observed:
"GOAL: {{GOAL_OBJECTIVE}}"
exit: 0
does NOT prove: behavior inside the repo's full runGoal pipeline (fillSlots is not exported), only the underlying replacement semantics
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c13-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c13-o confirmed again
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (fixture tracker under TMPDIR; item's live Acceptance carries `- [ ] inject $& payload now` and `- [ ] pay$'load suffix test`; adopter goal template with `{{GOAL_OBJECTIVE}}`/`{{GOAL_VERIFICATION}}`; calls the repo's own `runGoal`)
expected: if the claim is true, the rendered contract re-expands `$&` to the matched placeholder and mangles the `$'` criterion instead of printing the literal text.
observed: `c13-o OBJ line: "OBJ: inject {{GOAL_OBJECTIVE}} payload now"`; `contains literal $&: false`; VER section: `"1. inject {{GOAL_VERIFICATION}} payload now\n2. pay"` — the second criterion's text ("load suffix test" and the `$'`) is gone from the contract.
exit: 0
does NOT prove: that every template shape mangles identically; only that the repo's own goal pipeline corrupts checklist text containing `$&`/`$'`. Real callers: `arggon goal <id>` on any item whose unchecked criteria contain those sequences (`fillSlots`, `cli/src/goal-mode.ts:453-459`).
