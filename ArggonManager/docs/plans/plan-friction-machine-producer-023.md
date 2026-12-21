---
plan_id: friction-machine-producer-023
title: Plan for friction machine producer — kernel refusals and eval failures
spec: ArggonManager/docs/specs/spec-friction-machine-producer-027.md
status: proposed
created: 2026-12-21
---

# Plan: friction machine producer — kernel refusals and eval failures (friction-machine-producer-023)

Derived from `ArggonManager/docs/specs/spec-friction-machine-producer-027.md`. Each task carries a verifiable acceptance criterion and links back to the spec. Ordered so the sequence proves itself: typed refusals first (pinned byte-identical), then the producer module, then the `fail()` hook, then suite isolation, then the eval producer, then the report, then docs and copies, then the volume review.

## T1: Typed refusals with byte-identical messages

- Add `RefusalError extends Error` in `lib/src/rules.ts` (or a new `lib/src/refusal.ts`) carrying `refusalClass: string`.
- Convert `assertUpdateRules` to throw `RefusalError` with kebab-case classes (`transition-todo-to-done`, `transition-todo-to-blocked`, `transition-blocked-to-done`, `transition-blocked-to-todo`, `reopen-done`, `reopen-cancelled`, `claim-conflict`, `agent-force`, `agent-steal`) while keeping every message byte-identical to today.
- Export `RefusalError` and `isRefusalError` from `lib/src/index.ts`.
- **Acceptance:** `status.property.test.ts` and any refusal tests pass; a byte comparison of the envelope and exit code for a refused `arggon update --status done` on a todo item is identical before and after.

## T2: Producer module with unit tests under an isolated state dir

- Add `lib/src/friction-session.ts`: `FrictionContext`, `runFrictionContext`, `currentFrictionContext` over an `AsyncLocalStorage`, defaulting to `{ session: "process:<pid>", version: "unknown" }`.
- Add `lib/src/friction-producer.ts`: `produceFrictionRecord(input, opts)` — opt-out check, `buildFrictionRecord` (with `kind`/`refusalClass` flowing into `FrictionInput` and the fingerprint), per-session dedup for the `refusal` kind only (`capture` always appends, repeats are signal), `appendFrictionRecord`, best-effort swallow. Returns a tagged result; never throws.
- Extend `FrictionInput` and `FrictionRecord` with optional `kind` and `refusalClass`; extend `frictionFingerprint` with optional `kind`/`refusalClass` (material unchanged when absent or `capture`, and for capture records carrying eval-failure fields).
- Unit tests under a per-test `ARGGON_STATE_DIR` (mkdtempSync) covering opt-out, dedup, redaction and append.
- **Acceptance:** unit tests green; a capture record's fingerprint is byte-identical to the pre-change value.

## T3: `fail()` hook

- Call `produceFrictionRecord` inside the module-level `fail()` in `lib/src/operations.ts` with `kind: "refusal"`, `commandShape = command`, `errorCode = code`, `refusalClass` from the error when it is a `RefusalError` else `uncategorized`, and a stable narrative. Swallow all outcomes.
- **Acceptance:** a refused `arggon update --status done` appends exactly one refusal record; the envelope and exit code are unchanged.

## T4: Suite-level isolation and its guard

- Add a vitest setup file that redirects the state base away from the platform base unless `ARGGON_STATE_DIR` is set, plus a guard that fails the suite if the real log's bytes change across the run.
- Migrate friction tests and CLI-spawning refusal tests to per-test temporary state dirs.
- **Acceptance:** `npm test` (friction subset) green; the guard passes; no test writes to the platform log.

## T5: Eval producer

- In `skills/arggon-cli/evals/run.mjs`, for each FAIL verdict, shell out to the existing capture command with the ambient environment for state (the isolated `ARGGON_STATE_DIR` is removed for that one spawn, nothing else changed):

  `arggon friction "eval case <case-id> failed" --command "eval <case-id>" --error EVAL_FAILED --harness evals`

- Both opt-outs gate it like any capture (the runner sets nothing; the user's env applies).
- Verdict parser unchanged. No CLI flag is added, so `cli/src/mcp-parity.test.ts` stays untouched.
- **Acceptance:** a run with K failures appends K records, one per case id, with stable fields; `harness === "evals"` and `errorCode === "EVAL_FAILED"` and the case id is readable from the command shape.

## T6: Report renders the new kinds and the eval-failure class rule

- Extend `FrictionClassRow` with `kind` and `refusalClass` (refusal only) and `evalCase` (eval failures); populate from the newest record in `summarizeFrictionLog`; default `kind` to `capture`.
- Classify an eval failure when `harness === "evals"` and `errorCode === "EVAL_FAILED"`, reading the case id from the command shape.
- Render and JSON output carry `kind`, `refusalClass` and `evalCase`; human render labels refusals and eval failures.
- Update `ArggonManager/docs/json-output.md` friction section in the same change.
- **Acceptance:** `arggon friction --report --json` classifies and fingerprints the `refusal` kind and applies the eval-failure class rule; existing report tests pass.

## T7: Docs and copies

- Update `skills/arggon-cli/references/friction.md` to state the new producers; run `npm run skills:sync` to regenerate the tracked and gitignored copies.
- Update the friction trigger text if needed (additive only).
- **Acceptance:** `cli/src/skill-copy.test.ts` green; byte-equality of sources and copies.

## T8: Volume review script

- Specify (not write in phase 1) the script that produces the volume review measurements (records per 100 refusals with/without dedup, records per eval run, line-bound behavior) and posts them on the item.
- **Acceptance:** the procedure in the spec is reproducible; numbers posted on the item before merge.

## T9: Opt-out in unattended runners (audit)

- Read `.github/workflows/` and any script that runs the evals; confirm none runs `skills/arggon-cli/evals/run.mjs` unattended today (it is a manual maintainer command).
- Add `ARGGON_NO_FRICTION=1` to any future unattended runner that invokes the eval suite, and document the requirement in `EVALS.md`/the runner's help.
- **Acceptance:** the spec's named location list is accurate; the requirement is documented.

## Risks

- `risk-security`: records are written from the kernel's refusal path; a record must never carry a secret, a path or an item title. Mitigated by redaction at write, whitelisted fields, and tests.
- `risk-compatibility`: the friction log gains record kinds and `arggon friction --report --json` gains fields, additive within `schemaVersion: 1`. Mitigated by additive-only changes and the mcp-parity test.
