---
type: bug
status: in_progress
id: bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter
title: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position. (d4 review finding c05-f2)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter
parent: story-spec-pipeline
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:42:48.416Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 05, item `bug-validate-does-not-check-frontmatter-present`, group H, landing `8f7f2f3a8`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position.
command: node probe (tsx) runValidate on fixture with task-bom.md containing BOM + "---\n..." at reserved position
expected: no MISSING_FRONTMATTER (the block is valid after BOM stripping)
observed:
["MISSING_FRONTMATTER:tasks/demo/e1/s1/task-bom.md"]
exit: 0
does NOT prove: that parseFrontmatter itself fails on BOM (it strips BOM correctly); only that the pre-parse sniff in items.ts does not
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c05-f2` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c05-f2 confirmed again
claim: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-validate.mts` (same fixture: `task-bom.md` = `\uFEFF` + a complete valid item block at the reserved leaf position; `task-clean.md` = identical bytes without the BOM as control)
expected: if the claim is true, MISSING_FRONTMATTER for the BOM-prefixed item and no error for the clean control.
observed: `error MISSING_FRONTMATTER ArggonManager/gen-init/gen-epic/gen-story/task-bom.md`; no error for `task-clean.md`
exit: 0
does NOT prove: that `parseFrontmatter` mishandles the BOM (it strips it, `lib/src/frontmatter.ts:41`); the pre-parse sniff at `lib/src/items.ts:197` (`raw.startsWith("---")`) sees the BOM first and reports `no-frontmatter`, which validate promotes. Real callers reach it: any editor/OS that saves an item file with a BOM.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (BOM-prefixed frontmatter is sniffed like the parser does; test and bundle travel with it)
reviewed: 4918b0ca5ce9bdbd18985c6af898f8a4903a6b8f
risk triage: none — T0.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the BOM item loads and validates green
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter && npx vitest run lib/src/items-bom-frontmatter.test.ts`
expected: the new test passes at the reviewed head
observed: `Test Files  1 passed (1)`, `Tests  2 passed (2)`
exit: 0
does NOT prove: full-suite behavior beyond this file

### red run before fix
command: `npx vitest run lib/src/items-bom-frontmatter.test.ts` (cwd `/mnt/datos/Projects/ArggonManager-bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter`)
expected: BOM item loads; test fails before fix.
observed: `Test Files 1 failed (1)` / `Tests 1 failed | 1 passed (2)` — `expected 'skip' to be 'item'`
exit: 1
does NOT prove: after-fix behavior.

### green run after fix
command: `npx vitest run lib/src/items-bom-frontmatter.test.ts` (same cwd)
expected: 2 passed.
observed: `Test Files 1 passed (1)` / `Tests 2 passed (2)`
exit: 0
does NOT prove: full-suite behavior or other files' behavior.

### gates
command: `npm run arggon -- validate`; `npx prettier --check lib/src/items.ts lib/src/items-bom-frontmatter.test.ts`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build` (same cwd)
expected: all exit 0.
observed: `arggon validate: ok (0 warning(s), convention v5)`; `All matched files use Prettier code style!`; lint/structure silent pass; structure `5 passed; 0 failed`; build `build:plugin — 52 modules inlined, 609570 bytes`.
exit: 0 each
does NOT prove: CI-only checks such as `check:plugin` separately (plugin-copy test passed after build).

### full test suite
command: `npm test` (same cwd, after build)
expected: no failures caused by this change; known local failures named.
observed: `Test Files 2 failed | 188 passed (190)` / `Tests 6 failed | 4123 passed | 1 skipped (4130)` — 4 `cli/src/tui.test.ts` PTY tests; 2 `cli/src/prose-format.test.ts` timeouts.
exit: 1
does NOT prove: green suite locally. TUI failures match base: `git archive HEAD` copy ran `npx vitest run cli/src/tui.test.ts` → `Test Files 1 failed (1)` / `Tests 4 failed | 156 passed (160)`, exit 1. Isolated `prose-format.test.ts` → `Tests 7 passed (7)`, exit 0.

- read: the one-line BOM strip before the `---` sniff in `lib/src/items.ts` matching `parseFrontmatter`, the new test (BOM item plus clean control through `softTryLoadItem` and `runValidate`), the regenerated bundle, and the item-file tick diff (claim frontmatter plus two exact flips only).
