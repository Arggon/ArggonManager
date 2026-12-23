---
type: task
status: in_progress
id: task-references-convention-md-restates-issue-number
title: references/convention.md restates an issue number
assignee: arggon-delivery-lead
branch: feat/task-references-convention-md-restates-issue-number
parent: methodology-evidence-loop
labels: [docs]
created: "2026-12-21"
updated: "2026-12-23"
claimed_at: "2026-12-23T19:26:46.427Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-references-convention-md-restates-issue-number
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-references-convention-md-restates-issue-number.md
  Leaves live only under a story. id is the filename stem: task-references-convention-md-restates-issue-number.
  CLI `arggon create task references-convention-md-restates-issue-number` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# references/convention.md restates an issue number

## Context

Requested work: references/convention.md restates an issue number.

## Acceptance

- [ ] Every volatile fact the lint flags in ArggonManager/docs/references/convention.md (1 finding) is removed by delete-and-point or replaced by a check that reads the authority; no number is corrected by hand
- [ ] The allowlist entries citing this item are gone from ArggonManager/volatile-facts-allowlist.json and cli/src/volatile-facts-doc-contract.test.ts is green

## Notes

### 2026-12-23 @arggon-delivery-lead
verdict: approve (doc-only restatement removal in references/convention.md with allowlist entry removed; impact class Advisory)
reviewed: 15ea2bd717918a8057d53a24957070c9aa931b66
impact class: Advisory — wording only; no rule, gate, command contract or pipeline step changes.
A fresh verification worker probed the head; its evidence blocks follow verbatim.

### Scope and diff (probe 1)
command: `git -C /mnt/datos/Projects/ArggonManager-task-references-convention-md-restates-issue-number diff --name-status origin/main...HEAD`
expected: only frozen doc + allowlist (+ claim-only item file)
observed:
```
M	ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-references-convention-md-restates-issue-number.md
M	ArggonManager/docs/references/convention.md
M	ArggonManager/volatile-facts-allowlist.json
```
exit: 0
does NOT prove: nothing beyond those 3 paths; docs commit (`15ea2bd71`) touches only the 2 product files; claim commit touches only the item file.

### Issue number replaced by authority pointer (probe 1)
command: `git diff origin/main...HEAD -- ArggonManager/docs/references/convention.md ArggonManager/volatile-facts-allowlist.json`
expected: `#870` removed, replaced by link to authority; allowlist entry gone and count matches.
observed: new sentence reads `the only one before `create --body` existed (see [authoring a contract](../convention.md#authoring-a-contract-versus-creating-a-skeleton))`; no `#870` in added line (only removed line matches); allowlist entry with `"item": "task-references-convention-md-restates-issue-number"` removed; `count` 33→32.
exit: 0
does NOT prove: link syntax itself; verified next.

### Link target resolves
command: `ls ArggonManager/docs/convention.md && rg -n 'authoring-a-contract-versus-creating-a-skeleton|Authoring a contract' ArggonManager/docs/convention.md` (cwd worktree)
expected: `../convention.md` → `ArggonManager/docs/convention.md` with matching heading.
observed: `ArggonManager/docs/convention.md` exists; line 229 `### Authoring a contract versus creating a skeleton`; line 136 `[authoring decision](#authoring-a-contract-versus-creating-a-skeleton)`.
exit: 0
does NOT prove: rendered GitHub anchor; heading slug matches GitHub convention.

### Allowlist count and residue (probe 1)
command: `jq '{schemaVersion, conventionVersion, count, findings: (.findings|length), remainingItem: ([.findings[]|select(.item=="task-references-convention-md-restates-issue-number")]|length), mentions870: ([.findings[]|select((.excerpt//"")|test("issue #870"))]|length)}' ArggonManager/volatile-facts-allowlist.json`
expected: count == findings length, no item entry, count matches 32.
observed: `{"schemaVersion":1,"conventionVersion":5,"count":32,"findings":32,"remainingItem":0,"mentions870":2}`; the 2 `mentions870` findings are `ArggonManager/docs/convention.md` for `task-convention-md-restates-pr-and-issue-numbers` (unrelated, base had 33/33).
exit: 0
does NOT prove: those 2 are not this item's; base allowlist was `{"count":33,"findings":33}`.

### Gates (probe 2)
command: each from `/mnt/datos/Projects/ArggonManager-task-references-convention-md-restates-issue-number`:
- `npm run arggon --silent -- validate` → exit 0, `arggon validate: ok (0 warning(s), convention v5)`
- `npm run arggon --silent -- spec validate` → exit 0, `arggon spec: ok (44 doc(s), 0 warning(s))`
- `npx vitest run cli/src/volatile-facts-doc-contract.test.ts` → exit 0, `Test Files 1 passed (1) / Tests 12 passed (12)`
- `npm run lint` → exit 0
- `npm run lint:structure` → exit 0
- `npm run test:structure` → exit 0, `5 passed; 0 failed`
- `npm run build` → exit 0, `build:plugin — 54 modules inlined, 619692 bytes`
- `npm run context:report -- --strict` → exit 0, `verdict: all bounds pass`
- `npm run workflow:check` → exit 0, `Workflow docs are current.`
does NOT prove: remote CI checks; `gh pr view` rollup shows `cli` and `tasks-validate` `IN_PROGRESS`, `ui-smoke` `QUEUED` at probe time (so PR `mergeStateStatus: BLOCKED` pending CI, not a failure).

### PR body (probe 3)
command: `gh pr view 979 --json body -q .body`
expected: headings `Why/What changed/Scope/Tradeoffs/Blast Radius/Verification`, item id, `Advisory` impact class consistent with wording-only change, no skip/gate-evidence gaps.
observed: 32 lines; headings all 6 present in order; item `task-references-convention-md-restates-issue-number` cited; `Impact class: **Advisory** — wording only; no rule, gate, command contract or pipeline step changes`; Verification lists all 9 gate commands with exit 0; no skipped checks or evidence gaps.
exit: 0
does NOT prove: actual GitHub render of markdown; body content verified via CLI JSON.

### Worktree/PR state and build cleanliness (probe 4)
command: `git rev-parse HEAD && git branch --show-current && git status --short && gh pr view 979 --json state,mergeable,mergeStateStatus,headRefOid`
expected: HEAD `15ea2bd7…`, branch `feat/task-references-convention-md-restates-issue-number`, clean status, PR OPEN/MERGEABLE.
observed: `15ea2bd717918a8057d53a24957070c9aa931b66`, branch matches, empty status (`STATUS-LINES:0`), `{"headRefOid":"15ea2bd717918a8057d53a24957070c9aa931b66","mergeStateStatus":"BLOCKED","mergeable":"MERGEABLE","state":"OPEN",...}`
exit: 0
does NOT prove: post-probe CI completion; BLOCKED is due to in-progress CI checks.

Verdict recommendation: approve/hold-for-CI — all local gates green, diff is exactly the frozen doc wording + allowlist entry removal, link resolves, PR body compliant; no live model run needed.

Maker self-verification blocks were reported to the lead and are recorded on this item below verbatim from the dispatched arggon-maker report (workers do not write the tracker in this dispatch).

### 2026-12-23 @arggon-delivery-lead
maker self-verification report for `task-references-convention-md-restates-issue-number`, recorded verbatim by the delivery lead from the dispatched `arggon-maker` (the maker did not write the tracker in this dispatch; PR #979 at `15ea2bd717918a8057d53a24957070c9aa931b66`, commit `15ea2bd717918a8057d53a24957070c9aa931b66`):

### Every volatile fact the lint flags in ArggonManager/docs/references/convention.md (1 finding) is removed by delete-and-point or replaced by a check that reads the authority; no number is corrected by hand
command: `npx vitest run cli/src/volatile-facts-doc-contract.test.ts` (with `git diff -- ArggonManager/docs/references/convention.md`)
expected: 12 tests pass; `references/convention.md` carries no live finding and the sentence now points at `../convention.md#authoring-a-contract-versus-creating-a-skeleton` instead of a number
observed: `Test Files 1 passed (1)`, `Tests 12 passed (12)`; diff removes `issue #870` and links the authority; no number corrected
exit: 0
does NOT prove: rendered-site link resolution (the repository link checker was not part of this item's gates).

### The allowlist entries citing this item are gone from ArggonManager/volatile-facts-allowlist.json and cli/src/volatile-facts-doc-contract.test.ts is green
command: `npx vitest run cli/src/volatile-facts-doc-contract.test.ts` (with allowlist diff)
expected: allowlist has no entry citing `task-references-convention-md-restates-issue-number`, `count` matches `findings.length`, shrink pin passes, suite green
observed: entry removed, `"count": 32`, `Tests 12 passed (12)`, exit 0
exit: 0
does NOT prove: other open items' entries remain untouched as intended (shrink-only gate leaves their entries valid).

Maker handoff (recorded):
- branch: `feat/task-references-convention-md-restates-issue-number`
- next step: delivery lead records the self-verification comment and handoff on the item, reviews PR #979, merges, and flips the item to done.
- open questions: none. Impact class: **Advisory** (doc wording only; no rule/gate/command contract changed).
