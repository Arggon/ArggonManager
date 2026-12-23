---
type: bug
status: in_progress
id: bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
title: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`). (d4 review finding c03-f4)
assignee: arggon-delivery-lead
branch: fix/bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
parent: parallel-worktree-runtime-isolation-ports-state-services
labels: [review, d4, risk-compatibility]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T19:42:36.180Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 03, item `task-cli-start-remediation-tail-clipped-on-human-channel`, group H, landing `f5f6e16d0`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `/home/arggondev/Projects/ArggonManager/node_modules/.bin/tsx /tmp/opencode/arggon-stage4/adj/c03/probe5.mts`
expected: identity fields remain `command`/`1`/`true` despite a hostile payload.
observed:
`{"ok":false,"schemaVersion":999,...,"command":"EVIL"}` and `{"ok":true,"schemaVersion":999,...,"command":"EVIL",...}`.
exit: 0
does NOT prove: that any shipped caller passes a hostile payload; only that the API permits it.
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c03-f4` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c03-f4 confirmed again
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-json.mts` (calls `failEnvelope({command:"list", message:"boom", payload:{ok:true, schemaVersion:999, conventionVersion:42, command:"EVIL"}})` and `successEnvelope("list", {ok:false, schemaVersion:999, command:"EVIL"})` from `lib/src/json.ts`)
expected: if the claim is true, the hostile payload keys replace the identity fields in both envelopes.
observed: `failEnvelope: {"ok":true,"schemaVersion":999,"conventionVersion":42,"command":"EVIL","error":{"message":"boom"}}` and `successEnvelope: {"ok":false,"schemaVersion":999,"conventionVersion":0,"command":"EVIL"}` (schemaVersion constant is 1)
exit: 0
does NOT prove: that any shipped caller passes a hostile payload (none is known); the kernel API permits a failure envelope to print `ok: true` with a foreign `command`/`schemaVersion`.

### 2026-12-22 @arggon-delivery-lead
verdict: approve (envelope identity fields cannot be overwritten by a payload; validate failure path builds its failure envelope explicitly)
reviewed: a673b635c46e360095be9ae59af25b45b35f7cf1
risk triage: `risk-compatibility` — T1 human gate. PR #939 is open and approved by the lead; it stops at the human gate awaiting the owner's acceptance and an authenticated GitHub review before merge.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### the envelope identity tests and validate tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields && npx vitest run lib/src/json-envelope-identity.test.ts lib/src/json.test.ts cli/src/validate.test.ts`
expected: all identity, json and validate tests pass
observed: `Test Files  3 passed (3)`, `Tests  63 passed (63)`
exit: 0
does NOT prove: every CLI/MCP/native surface

### Red: new test fails on unfixed code
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields && npx vitest run lib/src/json-envelope-identity.test.ts`
expected: both hostile-payload assertions fail before the fix.
observed: `Test Files 1 failed (1); Tests 2 failed (2)` — both builders echoed hostile `ok`/`schemaVersion`/`conventionVersion`/`command`.
exit: 1
does NOT prove: any shipped caller passes a hostile payload.

### Green: targeted envelope tests after fix
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields && npx vitest run lib/src/json-envelope-identity.test.ts lib/src/json.test.ts`
expected: identity pins and existing json tests pass.
observed: `Test Files 2 passed (2); Tests 6 passed (6)`
exit: 0
does NOT prove: every CLI/MCP/native surface.

### Full suite and base tui comparison
command: `cd /mnt/datos/Projects/ArggonManager-bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields && npm test`
expected: no failure introduced by this change.
observed: `Test Files 1 failed | 189 passed (190); Tests 4 failed | 4125 passed | 1 skipped (4130)`; all 4 in `cli/src/tui.test.ts`. Base check: `cd /mnt/datos/Projects/ArggonManager && npx vitest run cli/src/tui.test.ts` failed the same 4 tests (`156 passed`), exit 1.
exit: 1
does NOT prove: local/CI pty behavior in another environment; the 4 tui failures reproduce on base `main`.

### Gates: validate, lint, structure, build
command: in worktree: `npm run arggon -- validate`; `npm run lint`; `npm run lint:structure`; `npm run test:structure`; `npm run build`
expected: all exit 0.
observed: validate `ok (0 warning(s), convention v5)`; lint/eslint clean; ast-grep scans clean; structure tests `5 passed; 0 failed`; build `build:plugin — 52 modules inlined, 610029 bytes`.
exit: 0 (each command)
does NOT prove: downstream packaging/deployment behavior beyond local build.

- read: `lib/src/json.ts` (identity-key filter before payload spread in both builders), `lib/src/operations.ts` (`validateOperation` now calls `failEnvelope` on errors, keeping reported bytes), the new test, the regenerated bundle, and the item-file tick diff (claim frontmatter plus two exact flips only).

### 2026-12-23 @Arggon
accept: approve (owner, recorded on his instruction 2026-12-23)

- PR #939: verdict approve (envelope identity fields cannot be overwritten by a payload; validate failure path builds its failure envelope explicitly) bound to reviewed head a673b635c; T1 (`risk-compatibility`); CI green on the branch head.
- `lib/src/json.ts`: reserved identity keys are dropped from payloads before spreading into both envelopes; tests red on the base and green at the head.
