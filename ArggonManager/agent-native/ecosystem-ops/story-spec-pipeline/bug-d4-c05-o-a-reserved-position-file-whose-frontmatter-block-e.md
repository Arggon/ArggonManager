---
type: bug
status: in_progress
id: bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e
title: a reserved-position file whose frontmatter block exists but has lost type validates ok. (d4 review finding c05-o)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:42:55.850Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 05, item `bug-validate-does-not-check-frontmatter-present`, group H, landing `8f7f2f3a8`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: a reserved-position file whose frontmatter block exists but has lost type validates ok.
command: node probe (tsx) runValidate on fixture with task-notype.md containing "---\nfoo: bar\n---" at reserved position
expected: MISSING_FRONTMATTER (or equivalent) for the reserved-position file
observed:
[] (no errors)
exit: 0
does NOT prove: that the design's no-type => plain document rule is wrong in general; only that at a reserved item position a typeless block passes validate
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c05-o` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c05-o confirmed again
claim: a reserved-position file whose frontmatter block exists but has lost type validates ok.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-validate.mts` (builds a v5 fixture tracker under TMPDIR: init/epic/story containers plus `task-notype.md` = `---\nfoo: bar\n---` at the reserved story-leaf position, `task-noblock.md` with no block as control, and a prose file at a non-item position; runs `runValidate`)
expected: if the claim is true, no error for the typeless block at the reserved position, while the block-less control at the same position reports MISSING_FRONTMATTER.
observed: `error MISSING_FRONTMATTER ArggonManager/gen-init/gen-epic/gen-story/task-bom.md` and `error MISSING_FRONTMATTER .../task-noblock.md` only — no error for `task-notype.md` (typeless block) and none for the non-item prose file.
exit: 0
does NOT prove: that the no-type exemption is wrong for ordinary documents; the record shows it as intended (`validate.ts:329-330`: "`no-type` is NOT an error: a block without `type` is a plain document") — classified on the behavior: a reserved item position whose block lost `type` validates clean.
