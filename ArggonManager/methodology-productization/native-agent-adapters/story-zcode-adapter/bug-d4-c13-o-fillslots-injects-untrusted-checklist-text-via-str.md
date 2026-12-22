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

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c13-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c13-o confirmed again
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (fixture tracker under TMPDIR; item's live Acceptance carries `- [ ] inject $& payload now` and `- [ ] pay$'load suffix test`; adopter goal template with `{{GOAL_OBJECTIVE}}`/`{{GOAL_VERIFICATION}}`; calls the repo's own `runGoal`)
expected: if the claim is true, the rendered contract re-expands `$&` to the matched placeholder and mangles the `$'` criterion instead of printing the literal text.
observed: `c13-o OBJ line: "OBJ: inject {{GOAL_OBJECTIVE}} payload now"`; `contains literal $&: false`; VER section: `"1. inject {{GOAL_VERIFICATION}} payload now\n2. pay"` — the second criterion's text ("load suffix test" and the `$'`) is gone from the contract.
exit: 0
does NOT prove: that every template shape mangles identically; only that the repo's own goal pipeline corrupts checklist text containing `$&`/`$'`. Real callers: `arggon goal <id>` on any item whose unchecked criteria contain those sequences (`fillSlots`, `cli/src/goal-mode.ts:453-459`).

### 2026-12-22 @arggon-delivery-lead
verdict: approve (template slots are filled literally in one pass; untrusted checklist text cannot re-expand placeholders or `$&`/`$'`)
reviewed: 0c35c62bfe694c04d525c5cf3736576ddad6f34e
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### goal-mode suite passes at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str && npx vitest run cli/src/goal-mode.test.ts`
expected: all goal-mode tests pass
observed: exit 0 (49 tests)
exit: 0
does NOT prove: full repository suite

### Red run before fix
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str && npx vitest run cli/src/goal-mode.test.ts -t "fillSlots injects checklist text literally"`
expected: new regression test fails on old `fillSlots`
observed: `Tests 1 failed | 48 skipped`; expected `OBJ: inject $& payload now`, received `OBJ: inject {{GOAL_OBJECTIVE}} payload now`
exit: 1
does NOT prove: other renderer paths

### Green run after fix
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str && npx vitest run cli/src/goal-mode.test.ts`
expected: all goal-mode tests pass
observed: `Test Files 1 passed (1)`, `Tests 49 passed (49)`
exit: 0
does NOT prove: full repository suite

### Gates
command: worktree cwd; `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`; `npx prettier --check cli/src/goal-mode.ts cli/src/goal-mode.test.ts`
expected: every gate exits 0
observed: validate `ok (0 warning(s), convention v5)`; test:structure `5 passed; 0 failed`; build `52 modules inlined`; prettier all matched; other gates silent
exit: 0 (all)
does NOT prove: CI environment

### Full test suite (local TUI PTY failures matching base)
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str && npm test`
expected: pass or only pre-existing TUI failures
observed: `Test Files 1 failed | 191 passed (192)`, `Tests 4 failed | 4139 passed | 1 skipped (4144)`, all 4 in `cli/src/tui.test.ts`; stashed changes and reran same 4 tests on base content: `Tests 4 failed | 156 skipped (160)`, exit 1
exit: 1
does NOT prove: CI result

- read: single-pass `fillSlots` replacer using `Object.hasOwn` and literal function returns (unknown placeholders untouched, inserted values never re-expanded), the new regression test covering `$&`, `$'`, and literal `{{BRANCH}}`, and the item-file tick diff (claim frontmatter plus two exact flips only).
