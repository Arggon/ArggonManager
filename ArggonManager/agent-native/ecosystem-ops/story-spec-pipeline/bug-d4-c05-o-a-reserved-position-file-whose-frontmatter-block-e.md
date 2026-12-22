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

### 2026-12-22 @arggon-delivery-lead
verdict: approve (a typeless frontmatter block at a reserved item position is reported; non-reserved documents stay ignored)
reviewed: a1be750c4b87bd5ed451fa86c9ab9f9272316c12
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the reserved-position typeless cases are green
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e && npx vitest run lib/src/validate-reserved-position-typeless.test.ts cli/src/validate.test.ts`
expected: the new tests and existing validate tests pass at the reviewed head
observed: `Test Files  2 passed (2)`, `Tests  60 passed (60)`
exit: 0
does NOT prove: consumer surfaces beyond `runValidate`

### red run: reserved-position typeless block currently validates ok
command: `npx vitest run lib/src/validate-reserved-position-typeless.test.ts` (cwd: worktree above)
expected: 2 reserved-position tests fail; non-reserved control passes
observed: `Test Files  1 failed (1)` / `Tests  2 failed | 1 passed (3)` — failures at `expect(issue).toBeDefined()` for task leaf and container index
exit: 1
does NOT prove: any behavior outside the three fixture shapes in the new test file

### green run: fix reports typeless block at reserved leaf/index, ignores non-reserved doc
command: `npx vitest run lib/src/validate-reserved-position-typeless.test.ts` (cwd: worktree above)
expected: all 3 tests pass
observed: `Test Files  1 passed (1)` / `Tests  3 passed (3)`
exit: 0
does NOT prove: consumer surfaces beyond `runValidate`, or base-tree tui behavior

### gates: validate, existing validate tests, lint, structure, build
command: `npm run arggon -- validate`; `npx vitest run cli/src/validate.test.ts lib/src/validate.property.test.ts`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build` (each run separately, cwd: worktree above)
expected: all exit 0
observed: validate `ok (0 warning(s), convention v5)`; validate tests `61 passed (61)`; lint/lint:structure exit 0; test:structure `5 passed; 0 failed`; build `52 modules inlined, 609833 bytes`, exit 0
exit: 0
does NOT prove: CI lane checks or plugin drift check beyond the local build/test run

### npm test: full suite has 8 failures outside this change
command: `npm test` (cwd: worktree above)
expected: full suite green, or only known local tui pty failures
observed: `Test Files  3 failed | 187 passed (190)` / `Tests  8 failed | 4122 passed | 1 skipped (4131)`: 4 `cli/src/tui.test.ts` ANSI assertions (`\x1b[7m`/`\x1b[1;7m` absent in pty output) and 4 30s timeouts under parallel load (`cli/src/acceptance-parity.test.ts` 1, `cli/src/prose-format.test.ts` 3). Standalone reruns: acceptance-parity `273 passed (273)` exit 0; prose-format `7 passed (7)` exit 0.
exit: 1
does NOT prove: tui failures were directly reproduced on base (not re-run there); they are local pty ANSI assertions unrelated to `validate.ts`

- read: the `no-type` promotion in `lib/src/validate.ts` guarded by `isItemFilePosition`, the updated comment, the new tests (reserved task leaf, reserved container index, non-reserved control), the regenerated bundle, and the item-file tick diff (claim frontmatter plus two exact flips only).
