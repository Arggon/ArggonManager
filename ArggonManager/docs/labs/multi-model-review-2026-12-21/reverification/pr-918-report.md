head: aa353584a64f96e6fe88f072820c6d3589f78e94 clean: yes

(code head `7d454cde6ac72ce0abd8f871ecbd3e7ee1948514`; the four later commits on `feat/task-friction-machine-producer` touch only `ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-friction-machine-producer.md`, verified with `git log --stat 7d454cde..HEAD` — 1 file changed, tracker only. All gates and probes ran at `aa353584` after a fresh `npm run build` of the untracked, stale build artifacts.)

## Gates (all from the worktree root, TMPDIR under the verifier scratch)

| # | Gate | Result (bounded excerpt) | Exit |
|---|------|--------------------------|------|
| 1 | `npx vitest run smoke/arggon-evals-harness.test.ts cli/src/friction.test.ts cli/src/friction-report.test.ts cli/src/friction-tier-b.test.ts cli/src/board-friction.test.ts cli/src/mcp-parity.test.ts` | `Test Files  6 passed (6)` / `Tests  106 passed (106)` | 0 |
| 2 | `npm run lint` | eslint clean, no output | 0 |
| 3 | `npm run lint:structure` | `ast-grep scan` clean | 0 |
| 4 | `npm run test:structure` | `test result: ok. 5 passed; 0 failed` | 0 |
| 5 | `npm run check:plugin` | `build:plugin — 54 modules inlined, 616641 bytes -> opencode/plugins/arggon/index.bundle.ts`, then `git diff --exit-code` on the bundle holds | 0 |
| 6 | `npm run context:report -- --strict` | `verdict: all bounds pass` | 0 |
| 7 | `npm run arggon -- validate` | `arggon validate: ok (0 warning(s), convention v5)` | 0 |
| 8 | `npm run arggon -- spec validate` | `arggon spec: ok (44 doc(s), 0 warning(s))` | 0 |
| 9 | `npm run arggon -- spec analyze --baseline ArggonManager/spec-analyze-baseline.json` | `0 new, 0 resolved, 4 unchanged, 4 total` | 0 |
| 10 | `npm test` (run 1) | `Test Files  2 failed \| 186 passed (188)` / `Tests  6 failed \| 4030 passed \| 1 skipped (4037)`; real log unchanged after | 1 |
| 11 | `npm test` (run 2, consecutive, not concurrent) | byte-for-byte the same failure set as run 1 (same 6 tests, same 2 files); real log unchanged after | 1 |

**The six failing tests, all proven unrelated to this change by execution on origin/main** (extracted via `git archive origin/main` into verifier scratch — no git state touched — with `node_modules` symlinked):

- `cli/src/tui.test.ts` (4): "pages with PgDn/End (CSI keys) and keeps the window valid across a resize", "a PgDn split across chunks scrolls instead of clearing the filter", "repaints a tracker change without a keypress and preserves the selection", "a watcher that cannot open (null or throwing) degrades to keypress reads". On the main archive: 4 failed / 156 passed, and the sorted FAIL-name lists diff **empty** against the branch run. The diff touches no tui file. Matches the maker's and the PR checklist's account of 4 pre-existing tui rendering failures on this host.
- `opencode/plugins/arggon/tools.test.ts` (2): the two "…at its worst case (bug-native-refusal-advice-clipped-by-head-clip)" tests. On the main archive with the same TMPDIR: the same 2 fail (2 failed / 1 passed / 154 skipped). Mechanism: the asserted needles embed the fixture's TMPDIR-derived paths inside the 2048-char head-clipped refusal message (`opencode/plugins/arggon/index.ts:258` `MAX_NATIVE_ERROR_CHARS = 2048`); this verifier's mandated TMPDIR (`/tmp/opencode/arggon-stage4/recheck/918/tmp`, 43 chars vs `/tmp`) lengthens every embedded path and pushes the needles past the clip. The diff touches neither that test nor the clip logic.

So both full-suite runs fail only on pre-existing, host+TMPDIR-specific failures; 4,030 tests pass at the head, twice, and the friction-isolation guard never fired.

## Review bar (part C) — per bar

- **Architecture / boundaries: MET.** One logic path in `lib/src` (`lib/src/friction-producer.ts`, 68 lines; `lib/src/friction-session.ts`, 21 lines); the only producer callers are the kernel `fail()` (`lib/src/operations.ts:125`) and the eval runner's capture on the existing CLI surface (`skills/arggon-cli/evals/run.mjs:622`) — exactly the spec's two. `cli/src/mcp-parity.test.ts` untouched (no flag added), native and MCP get the context via `runFrictionContext` (`cli/src/mcp-server.ts:977`, `opencode/plugins/arggon/index.ts:5833`). No schema fork: `schemaVersion` stays 1, additions additive.
- **Implementation quality: MET.** `fail()` records the envelope's command name + error code + a refusal class and a fixed narrative `"kernel refused"` — never the message, a title, or a path (`lib/src/operations.ts:125-134` read in full; confirmed by execution, probe 5). Every producer failure is swallowed inside the try-block that covers opt-out, build, dedup and append (`lib/src/friction-producer.ts:47-67`); `fail()` ignores the producer result entirely. Errors stay actionable: the refusal envelope is byte-identical to origin/main's (probe 1b).
- **Non-functional: MET.** Dedup state is an in-memory `Map<session, Set<fingerprint>>` (`lib/src/friction-producer.ts:17`), never persisted, O(1) per refusal; the 5,000-line rotation is untouched (`appendFrictionRecord` unchanged); report rows keep the render cap. Security: subprocess arguments are arrays (`harness.mjs:398` exec array, `run.mjs` execFileSync); writes confined to the state base; no secrets in the producer's input surface.
- **Docs updated where behavior changed: MET.** `ArggonManager/docs/json-output.md` (record + row fields), `skills/arggon-cli/references/friction.md` §Machine producers + both synced copies (`.claude-marketplace/...`, `templates/...` — byte-identical, sha256 `f993fb7f…`; the `.agents` generated copy differs only by the `arggon:generated` header and matches the checksum pinned in `ArggonManager/.convention.yml`), `skills/arggon-cli/EVALS.md` §Unattended runs, dated amendment on ADR 0024, spec + plan added in the same PR.
- **Tests that assert behavior: NOT MET** — see finding 1.
- **Impact class stated: MET.** Behavioral (ADR 0016) in the PR body and on the item (volume-review comment).
- **Risk triage: MET.** `risk-security` + `risk-compatibility` labeled on the item, named in the PR body with the bounded ADR 0017 classification; T1 human gate honored — item `blocked` with the blocker named, PR open and unmerged.
- **Bundle:** tracked `index.bundle.ts` equals the fresh build (gate 5's `git diff --exit-code` held on three separate rebuilds).
- **PR process note truthful: YES on both claims.** Commit order: `git log --reverse origin/main..HEAD` shows T3 (fail() hook, `d2a51c71f`) landing before T4 (isolation, `25d1bbc42`), followed by the two T4 fix commits and the review-round commits — exactly what the note states. Real-log incident: the note's account (11 records added, truncated back to the original 11 lines) matches the item's volume-review comment and the lead's read note in every checkable detail, and the log today is the 11-line original (checksums below). The incident itself is not independently re-verifiable from artifacts — the file was restored — but nothing contradicts either account.

## Evidence blocks

### Probe 1 (row 1): a refused update appends exactly one refusal record and leaves the envelope and exit byte-identical
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/918/tmp node p1-refusal.mjs` (fixture repo + per-probe `ARGGON_STATE_DIR` under the verifier scratch; refused `node dist/cli.js update task-probe --status done --json`, once with the producer active, once with `ARGGON_NO_FRICTION=1`)
expected: exits equal, stdout bytes equal, exactly one record with `kind: "refusal"`, no log under the opted-out run's state dir
observed: `exitA: 1, exitB: 1, stdoutByteIdentical: true`, `recordCountA: 1`, record: `commandShape "update", errorCode "UPDATE_FAILED", harness "unknown", narrative "kernel refused", kind "refusal", refusalClass "transition-todo-to-done"`, `recordsB: "none (no log)"`, `stateDirBHasLog: false`, `pass: true`
exit: 0
does NOT prove: the MCP and native surfaces produce the same record (they share the kernel `fail()` path, but were not driven through those surfaces); dedup across processes (each CLI process is its own session by design)

### Probe 1b (row 1, the "before the change" half): the refusal envelope is byte-identical to origin/main's
command: `TMPDIR=… node p1b-base-envelope.mjs` (same fixture built twice: once via `git archive origin/main` tree's CLI under `npx tsx cli/src/cli.ts`, once via the head's fresh `dist/cli.js`; identical refused update in both)
expected: same exit code, byte-equal stdout envelopes
observed: `baseExit: 1, headExit: 1, byteIdentical: true`, both envelopes `{"ok":false,…,"command":"update","error":{"message":"cannot transition status todo -> done: claim the item first (arggon start task-probe), then flip after merge — allowed from todo: in_progress, cancelled","code":"UPDATE_FAILED"}}`, `pass: true`
exit: 0
does NOT prove: byte-identity for other commands' refusals (only the canonical todo→done case was compared against base)

### Probe 2 (row 2): each opt-out alone writes nothing; empty env value is not an opt-out
command: `TMPDIR=… node p2-optouts.mjs` (three fixtures: `ARGGON_NO_FRICTION=1` alone; `x-friction: false` alone appended to the fixture's `ArggonManager/.convention.yml`; `ARGGON_NO_FRICTION=""`)
expected: both opt-outs alone → refused update, exit 1, no log file at all in the temp state dir; empty value → capture still on (1 record)
observed: `envOptOut: {exit: 1, refusedOkFalse: true, logExists: false, records: "none"}`, `configOptOut: {exit: 1, refusedOkFalse: true, logExists: false, records: "none"}`, `emptyEnvIsNotOptOut: {exit: 1, records: 1, kind: "refusal"}`, `pass: true`
exit: 0
does NOT prove: the native plugin's opt-out handling (same resolver, `lib/src/friction-optout.ts`, not driven through the plugin); report-side suppression under opt-out (existing pre-change behavior, unchanged by the diff)

### Probe 3 (row 3): N identical refusals in one process give one record; N distinct give N
command: `TMPDIR=… npx tsx --tsconfig <worktree>/tsconfig.json p3-dedup.mjs` (drives `produceFrictionRecord` from `lib/src/index.ts` directly, `resetFrictionDedup()` between the two cases, fixed session via `runFrictionContext`)
expected: 5 identical calls → 1 written, 4 `dedup` skips, 1 record; reset + 5 distinct classes → 5 written, 5 records, 5 distinct fingerprints
observed: `identical: {calls: 5, writtenCount: 1, dedupSkips: 4, records: 1}`, `distinct: {calls: 5, writtenCount: 5, dedupSkips: 0, records: 5, distinctFingerprints: 5, classesInLog: [transition-todo-to-done, reopen-done, claim-conflict, agent-force, agent-steal]}`, `pass: true`
exit: 0
does NOT prove: cross-session or cross-process dedup (in-memory per design — `lib/src/friction-producer.ts:17` says never persisted); the darwin/win32 platform branches (not executed on this Linux host)

### Probe 4 (row 4): an eval FAIL appends one record per failed case with stable fields
command: `TMPDIR=… node p4-eval-fail.mjs` (calls the harness's own `captureEvalFailures` with verdicts `{E1: fail, E2: pass, E3: fail}` and the real head CLI; plus one direct CLI capture with the spec's exact argv for a third case id)
expected: only the failing cases spawn; 3 records, all `harness "evals"`, `errorCode "EVAL_FAILED"`, `commandShape "eval <case>"`, distinct fingerprints
observed: `spawnedByHarness: ["E1", "E3"]`, `records: 3`, `shapes: ["eval E1","eval E3","eval E9"]`, `allHarnessEvals: true`, `allEvalFailed: true`, `narratives: ["eval case E1 failed","eval case E3 failed","eval case E9 failed"]`, `fingerprintsDistinct: 3`, `pass: true`
exit: 0
does NOT prove: `run.mjs`'s real eval loop end-to-end — that needs a model run, which the brief forbids; the runner's ambient-env deletion for the spawn is verified by reading (`skills/arggon-cli/evals/run.mjs:619-623`: `const ambientEnv = { ...process.env }; delete ambientEnv.ARGGON_STATE_DIR;` then `captureEvalFailures(verdicts, { env: ambientEnv, … })`)

### Probe 5 (row 5): a refusal carrying a path, a secret-looking token and an item title leaves none of them in the record
command: `TMPDIR=… npx tsx --tsconfig <worktree>/tsconfig.json p5-redaction.mjs` (fixture whose task title carries `sk-9f8e7d6c`, `/etc/passwd`, `ZTOKENQ` — the refusal message embeds the slug `task-leak-sk-9f8e7d6c-read-etcpasswd-ztokenq`; plus producer-direct and manual-capture arms with hostile observation/command text)
expected: the kernel refusal record carries none of the three strings and no title-slug fragment; the capture channel redacts secret shapes (`<redacted>`, `<path>`, `<arg>`)
observed: kernel record: `commandShape "update", narrative "kernel refused", kind "refusal", refusalClass "transition-todo-to-done"`, `kernelRecordLeaks: "none"`, `kernelRecordSlugLeaks: "none"`; producer arm `producerArmShapesRedacted: true`; `pass: true`. Note: the token `ZTOKENQ` passes through verbatim in the two capture-channel arms' `narrative` — that is the existing capture contract (narrative is data, verbatim, only known secret *shapes* redacted, per spec-friction-capture-020 and the unchanged `redactFrictionText` rules), and the kernel `fail()` hook can never feed it hostile text; not a regression of this diff
exit: 0
does NOT prove: every redaction shape in `redactFrictionText` (only path/secret-shape/token classes exercised); the eval producer's narrative beyond the fixed template (it is fixed by construction)

### Probe 6 (row 6): an unwritable state dir leaves envelope, exit code and refusal unchanged; nothing throws
command: `TMPDIR=… npx tsx --tsconfig <worktree>/tsconfig.json p6-unwritable.mjs` (read-only `<state>/arggon` dir, chmod 500; refused update compared across writable / read-only / opted-out state dirs; `produceFrictionRecord` also called directly against the read-only dir)
expected: all three runs exit 1 with byte-equal stdout; no log written in the read-only dir; producer returns a tagged result instead of throwing
observed: `exitA/B/C: 1`, `A_vs_B_byteIdentical: true`, `B_vs_C_byteIdentical: true`, `logWrittenInReadonlyDir: false`, `producerDirectResult: {written: false, reason: "error"}`, `crashedOrThrew: false`, `pass: true`
exit: 0
does NOT prove: every failure mode inside `appendFrictionRecord` (disk-full, ENOSPLICE-class failures) — only EACCES-class unwritability; native/MCP surfaces

### Probe 7 (row 7): no test writes outside a per-test temporary state dir
command: `sha256sum ~/.local/state/arggon/friction.jsonl && wc -l` immediately after each of the two consecutive full `npm test` runs (gates 10 and 11), with `TMPDIR` pointed under the verifier scratch for both runs
expected: checksum and line count identical before and after both runs
observed: `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a`, `11` after each run — identical to the pre-run values
exit: 0
does NOT prove: other hosts' defaults (the guard `test/friction-isolation.ts` runs in-tree on every suite execution and never fired); that the darwin/win32 isolation branches executed (they did not — structural coverage only, `test/friction-isolation.ts:10-33` mirrors the kernel's three platform branches of `worktreeStateBase`, `lib/src/worktree.ts:1164-1173`)

### Probe 8 (row 8): `friction --report --json` classifies the refusal kind and the eval-failure class rule
command: `TMPDIR=… node p8-report.mjs` (temp log carrying one real kernel refusal, one eval-failure capture `eval E7`, one plain manual capture; then `node dist/cli.js friction --report --json`)
expected: `schemaVersion: 1`, three rows: refusal row with `kind "refusal"` + `refusalClass`, eval row with `harness "evals"`, `errorCode "EVAL_FAILED"`, `evalCase "E7"`, capture row with `kind "capture"` and no `refusalClass`; three distinct fingerprints
observed: `exit: 0, schemaVersion: 1, count: 3, classes: 3`, rows keyed `refusal|transition-todo-to-done||update`, `capture||E7|eval E7`, `capture|||list`; `fingerprintsDistinct: 3`, `pass: true`
exit: 0
does NOT prove: the human render's new `kind:` line against docs (rendered output not compared to a doc sample); report behavior at the 50-row render cap (unchanged code)

### Finding 1: the refusal producer and the report's new fields have no tests in the tree (plan T2/T6 acceptance unmet as written; acceptance rows 1/2/3/5/8 ticks are not backed by in-tree tests)
command: `grep -rn "produceFrictionRecord\|resetFrictionDedup\|RefusalError\|refusalClass\|evalCase" --include="*.test.ts" .` (repo-wide, excluding node_modules) and `git diff --name-only origin/main...HEAD`
expected: per `ArggonManager/docs/plans/plan-friction-machine-producer-023.md:25` (T2 acceptance: "Unit tests under a per-test `ARGGON_STATE_DIR` (mkdtempSync) covering opt-out, dedup, redaction and append"), unit tests for the producer; per T1/T6, a byte-identity pin and report-classification tests
observed: zero hits in every test file at the head. The PR's only new tests are `smoke/arggon-evals-harness.test.ts:318-371` (eval producer: argv pin + records) and `test/friction-isolation.ts` (suite guard). `cli/src/friction.test.ts`, `cli/src/friction-report.test.ts`, `cli/src/friction-tier-b.test.ts`, `lib/src/status.property.test.ts` are untouched by the diff and contain no assertion on `kind`, `refusalClass`, `evalCase`, `RefusalError`, or the producer. The behaviors themselves are correct — every probe above proves them at the head — but nothing in the tree pins them, and the item's ticked rows 1, 2, 3, 5 and 8 cite tests that do not exist
exit: 1 (grep found no test coverage)
does NOT prove: that the behavior is wrong (it is not — see probes 1-8); this finding is about review-bar "tests that assert behavior" and the PR failing its own merged plan's acceptance criteria, not about runtime correctness

findings:
1. Missing in-tree tests for the refusal producer and the report's new fields (finding 1 above; `ArggonManager/docs/plans/plan-friction-machine-producer-023.md:25` and `:55` vs `git diff --name-only origin/main...HEAD`). Blocks merge under the review bar's "tests that assert behavior" dimension and the plan's own acceptance criteria. Remedy is additive: unit tests under a per-test state dir for opt-out/dedup/redaction/append on `produceFrictionRecord`, a byte-identity pin for the refused-update envelope, and `summarizeFrictionLog` classification tests for `kind`/`refusalClass`/`evalCase`.

Non-blocking notes (not merge-blocking under the bar):
- The PR body carries an empty `## Task order (deviation stated)` heading (the deviation statement lives in `## Process note`).
- The capture channel passes unknown token shapes through verbatim in `narrative` (observed in probe 5's capture arms). Pre-existing, spec'd behavior of the manual channel; the kernel hook cannot feed it hostile input.

## Real friction log (`~/.local/state/arggon/friction.jsonl`)

| When | sha256 | lines |
|------|--------|-------|
| before everything | `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a` | 11 |
| after full `npm test` run 1 | `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a` | 11 |
| after full `npm test` run 2 | `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a` | 11 |
| after all probes and diagnostics (final) | `323c91b54e6f1e8c401a3350a5a703e29abd347640d0a1f9bbe8ec8c16e61a4a` | 11 |

All four values identical, as required.

## Worktree state

`git status --short` in `/mnt/datos/Projects/ArggonManager-task-friction-machine-producer`: (empty output)

nothing edited
