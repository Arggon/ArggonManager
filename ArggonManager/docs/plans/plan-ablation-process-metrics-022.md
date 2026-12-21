---
plan_id: ablation-process-metrics-022
title: Plan for process metrics in the paired-ablation harness
spec: ArggonManager/docs/specs/spec-ablation-process-metrics-026.md
status: proposed
created: 2026-12-21
---

# Plan: process metrics in the paired-ablation harness (ablation-process-metrics-022)

Derived from `ArggonManager/docs/specs/spec-ablation-process-metrics-026.md`.
Each task ends in a verifiable state; tasks are ordered so the sequence proves
itself: the shared parser and its importers first, then the metrics as pure
functions with unit tests, then wiring, fixtures and the spec 025 wording.

## T1: Shared self-verification parser module

- Create `smoke/self-verification-blocks.ts` containing `ReportBlock`,
  `reportBlocks`, `datedMakerComments` and `finishBlock` logic moved verbatim
  from `smoke/opencode-maker-contract.ts`.
- Update `smoke/opencode-maker-contract.ts` to import `ReportBlock` and
  `reportBlocks` from the new module; remove the inlined definitions.
- **Acceptance:** `smoke/opencode-maker-contract.test.ts` passes unchanged in
  what it asserts; `grep` shows no second copy of the `reportBlocks`
  implementation.

## T2: Sanitized process-metrics fixtures

- Add `smoke/fixtures/paired-ablation/process-metrics/` with one trimmed
  transcript (`transcript.jsonl`) and one replica item file
  (`item.md`), derived from the kept pilot under
  `/tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica/`.
- Replace machine paths, session ids and home directories with placeholders
  (`<REPLICA_ROOT>`, `<SESSION_ID>`, `<HOME>`); keep the `tool_use` events and
  the self-verification blocks intact.
- Add `smoke/fixtures/paired-ablation/tasks.json` with the stated surface per
  task; T1's surface is `lib/src/tracker-commit.ts` and `lib/src/update.ts`.
- **Acceptance:** fixtures are valid JSON/Markdown; placeholders contain no
  machine-specific paths; `npm run arggon -- validate` unaffected.

## T3: Pure metric functions in the core

- Add to `smoke/paired-ablation-core.ts`: `selfVerificationStatus(body, baseBody, criteria)`
  returning `{ status, blocks }` (maker's report region from the diff between the
  base and tip item bodies); `scopeViolations(diffPaths, surface, task)` applying
  the tracker-root, test-file, documentation and generated-file rules; and
  `countToolCalls(transcript)`.
- Add the four fields to `RunRow` and one `case` per new column to
  `renderTsv`.
- **Acceptance:** each function is pure and unit-tested against the fixtures
  from T2 with no live model.

## T4: Unit tests per metric

- Extend `smoke/paired-ablation-core.test.ts` with cases for:
  - complete / partial / none classification and block count;
  - tracker-root exclusion, test-file rule, empty diff with `empty-diff` fault;
  - `tool_use` counting and JSON-line skipping.
- **Acceptance:** `npx vitest run smoke/paired-ablation-core.test.ts` exits 0.

## T5: Wiring into the block runner

- In `smoke/opencode-ablation.ts` (or `smoke/ablation-run.ts`), compute the
  four metrics per run from the stored transcript, the maker branch tip and the
  final diff; record grading faults in the run log; populate the new `RunRow`
  fields.
- Add medians for `tool_calls`, counts of `complete` for `self_verification`,
  and totals for `scope_violations` to the per-arm summary.
- **Acceptance:** a `--dry-run` build still runs model-free; the TSV written
  by a dry run contains the four new columns.

## T6: Spec 025 wording update

- Update the TSV column list and the TSV acceptance criterion in
  `spec-paired-ablation-harness-025.md` to include the four new columns.
- **Acceptance:** `arggon spec validate` reports 0 errors; `spec analyze`
  reports no NEW finding.

## T7: Verification and PR

- Run `npm run arggon -- spec validate`, `npm run arggon -- spec analyze
--baseline ArggonManager/spec-analyze-baseline.json`, `npx vitest run
cli/src/spec-doc-numbers.test.ts cli/src/prose-format.test.ts`, and
  `npm run arggon -- validate`.
- Commit with explicit paths, push, open the PR per the template.
- **Acceptance:** all four checks exit 0 (spec analyze with no NEW findings).

## Risks

- The shared parser move touches `smoke/opencode-maker-contract.ts`, which
  has its own tests; the move is mechanical (export location changes, no
  assertion changes) but must keep the handoff-heading close behavior.
- Sanitized fixtures must keep self-verification blocks and `tool_use` events
  intact while removing machine paths; a malformed fixture would make the
  metric tests meaningless.
- The stated surface for T2 is not defined here; it is added to
  `tasks.json` when T2 of the harness runs, so scope metrics for T2 stay
  `unknown-task-surface` until then.
