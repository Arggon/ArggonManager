---
plan_id: paired-ablation-harness-021
title: Plan for Paired-ablation agent-directed harness (three-arm replica runner)
spec: ArggonManager/docs/specs/spec-paired-ablation-harness-025.md
status: proposed
created: 2026-12-20
---

# Plan: Paired-ablation agent-directed harness (paired-ablation-harness-021)

Derived from
`ArggonManager/docs/specs/spec-paired-ablation-harness-025.md` (the contract;
exploration-paired-ablation-agent-directed-text-028 is the design input). Ordered
tasks, each naming the files it touches and the command that proves it done, with
dependencies. Phase discipline: T1 lands first (spec + plan precede harness code in
the same PR, item acceptance row 1); unit tests never depend on a live model; every
model-driven proof is gated on a passed pre-flight and runs alone. No task edits a
tracker item or cuts carrier text by hand at runtime — cuts are pinned fixtures (T3).

## T1: Spec and plan (this PR's first two commits)

- Files: `ArggonManager/docs/specs/spec-paired-ablation-harness-025.md`,
  `ArggonManager/docs/plans/plan-paired-ablation-harness-021.md`.
- Proof: `npm run arggon -- spec analyze` exits 0 with no NEW finding naming either
  document; `npm run arggon -- spec validate --file <spec>` and `--file <plan>` exit 0.
- Depends on: nothing.

## T2: Pure core with unit tests (`smoke/paired-ablation-core.ts` + test)

- Exports (no I/O, no model calls, no process exits — the
  `skills/arggon-cli/evals/harness.mjs` split): the `ARMS` table and cut-sheet rows
  (file, heading, anchor, marker per exploration-028 §The cut sheet); `deriveMarkers`;
  `countKernelRefusals(transcript)` over the refusal set of spec § Graders 1;
  `mapRubricT1(graderOutputs)` (spec § Graders 3, checks i–iii); touched-test
  discovery `touchedTests(diffPaths)`; `aggregate(rows)` — median, range, ddof=1
  sample variance (null below 2), the verbatim pruning verdict, the 0%-arm void rule;
  `pickServedModel(probes)` (pinned order, seed-failure and wall cases);
  `familyOf(model)`; `reviewerDecision(candidates)`; `renderTsv(rows)` with the exact
  column list of spec § Run record; `ablationExitCode(failures, quotaInconclusive)`
  and the summary line (the `smoke/opencode-wave.ts` three-outcome rule).
- Test file: `smoke/paired-ablation-core.test.ts` — fixture transcripts (refusal and
  clean), fixture gate outputs, fixture run rows, wall/seed-failure probe rows, 0%
  arm, no-commit row, n=1/n=2/n=3 aggregates.
- Proof: `npx vitest run smoke/paired-ablation-core.test.ts` green.
- Depends on: T1.

## T3: Cut fixtures, pinned once (`smoke/fixtures/paired-ablation/`)

- Files: `cut-sheet.json` (rows with anchors + markers per carrier file, including the
  `templates/docs/claude/.../pitfalls.md` template root and the
  `.claude-marketplace/.../pitfalls.md` vendored copy); `expected/arm-b/<path>` and
  `expected/arm-c/<path>` (pinned post-cut bytes for every touched file);
  `maker-prompt.txt` (the logistics-only constant); `baseline-tui-failures.txt` (the
  four known `cli/src/tui.test.ts` test names, captured once on the base commit with a
  model-free `npx vitest run cli/src/tui.test.ts` during this task);
  `rubric-t1.json` (the pre-registered mapping of spec § Graders 3).
- Test file: `smoke/paired-ablation-fixtures.test.ts` — every cut-sheet file exists at
  the base ref; every anchor matches the base bytes byte-for-byte (a mismatch fails
  the test now, and fails the replica later — the AC 3 pre-run refusal); every marker
  is present in the base bytes and absent from every B and C expected byte; the maker
  prompt contains no marker and no arm token (AC 5).
- Proof: `npx vitest run smoke/paired-ablation-fixtures.test.ts` green.
- Depends on: T1 (independent of T2).

## T4: Replica builder with a dry-run mode (`smoke/opencode-ablation.ts`, `smoke/ablation-replica.ts`)

- Builder (spec § Replica isolation, § Arms and the cut): `--task --arm --trial
--base --out --keep --dry-run --preflight --block` flags; local clone at the base
  commit; `git remote remove origin`; `npm ci`; anchor re-verification; pinned-byte
  application (B/C) or none (A); vendored-copy regeneration (marker line + cut bytes)
  and `.convention.yml` checksum/`generatedAt` refresh; one mechanical cut commit;
  claimability pre-check of `bug-cancel-commit-message-says-done`; hermetic home via
  `createHermeticHome` + `seedHermeticCredentials({ providers: ["opencode"] })` from
  `smoke/opencode-hermetic.ts`; leakage pre-check (stamped prompt + generated agent
  files marker grep, carrier byte-diff, prompt-hash equality across arms).
- `--dry-run` builds and audits a replica and exits without dispatching a model — the
  model-free proof of the whole build path.
- Proof: `npm run smoke:opencode:ablation -- --dry-run --arm B --trial 1 --keep` exits
  0 printing the audit (expected vs observed); rerun with `--arm A` (byte-identical
  carriers) and with a deliberately corrupted fixture anchor (test-only) exiting 1
  with `cut-passage-mismatch`.
- Depends on: T2, T3.

## T5: Dispatch and transcript export (`smoke/ablation-run.ts`)

- Alone on the machine; hermetic env; one `opencode run --standalone --print-logs
--log-level info --model <served> --format json --auto` per trial with the pinned
  prompt; transcript saved as `.jsonl` + `.stderr.log` beside the replica; sessionID
  captured; wall detection via the shared quota signature feeding
  `ablationExitCode`; duration recorded. A missing or unparseable transcript is the
  `missing-transcript` outcome (exit 1, spec § Edge-case coverage).
- Proof: unit tests for the dispatch plan and transcript path handling
  (`smoke/ablation-run.test.ts`, fixture strings only); the live leg is exercised once
  in T9's gated smoke, never in `npm test`.
- Depends on: T4.

## T6: Graders wiring (`smoke/ablation-graders.ts` + test)

- Grading checkout of the final commit (`git worktree add --detach`); the four gate
  commands of spec § Graders 2; touched-test discovery from the diff with the pinned
  baseline exclusion by name; grader 1 via `countKernelRefusals`; grader 3's fixture
  probe — a temp fixture repo driven through a tsx shim pointing at the grading
  checkout (the `smoke/opencode-wave.ts` shim pattern), flipping cancelled and done,
  reading subjects with `git log --format=%s`; `mapRubricT1` produces the score.
- Proof: `npx vitest run smoke/ablation-graders.test.ts` — canned gate outputs and a
  real model-free fixture repo probe (the probe runs this repo's own CLI, no model);
  the `no-touched-tests` and baseline-exclusion cases pinned.
- Depends on: T2 (T4 for paths).

## T7: Reviewer leg with fallback (`smoke/ablation-reviewer.ts` + test)

- Fresh hermetic home seeded `providers: ["zai-coding-plan"]`; fresh session; prompt
  built from exactly the final diff + rubric text (unit test pins the builder's inputs,
  AC 10); verdict parse (`approve`/`request-changes`); `familyOf` gate for the
  cross-family candidate `zai-coding-plan/glm-5.3`; fallbacks
  `reviewer-unavailable` / `same-family`; reviewer-transcript audit for markers and
  arm tokens (`leaked` fails the batch).
- Proof: `npx vitest run smoke/ablation-reviewer.test.ts` (verdict parse, family gate,
  fallback matrix, prompt-builder pin).
- Depends on: T5.

## T8: Pre-flight runner and run log (`smoke/ablation-preflight.ts`)

- The pinned order of spec § Pre-flight; one minimal probe per candidate in a
  throwaway hermetic home; `pickServedModel` decides; the run log is written first
  (base commit + served model before anything else), then probe rows, seed, stops.
  All-walled ⇒ exit 2 + `inconclusive`, zero runs.
- Proof: `npm run smoke:opencode:ablation -- --preflight --out <dir>` once in T9's
  gated smoke (live probes); the decision logic is already unit-tested in T2.
- Depends on: T4.

## T9: TSV record, summary, package script, gated end-to-end smoke

- `runs.tsv` + run log written to `--out` (spec § Run record); the block loop:
  pre-flight → batch of three with re-flight and model-change stop → rows appended →
  summary line. `package.json` gains `"smoke:opencode:ablation":
"tsx smoke/opencode-ablation.ts"` (no new dependency).
- Gated proof (live, alone, one batch of three on T1): pre-flight serves a model;
  three runs complete; the TSV has exactly three rows with all columns; the summary
  names the served model; exit 0/2 per the wall rule. Expected-vs-observed recorded in
  the run log. Never part of `npm test`.
- Depends on: T5, T6, T7, T8.

## T10: Gates, docs, status flip, PR

- Gates on the PR head: `npm test` (only the four known `cli/src/tui.test.ts`
  failures), `npm run lint`, `npm run lint:structure`, `npm run test:structure`,
  `npm run build`. `npm run arggon -- validate` green before each commit.
- The PR body states the methodology impact class (**Advisory** — a smoke harness and
  one package script; no rule, gate, command contract or pipeline step changes) with
  the ADR 0016 reference, and references `task-paired-ablation-agent-directed-harness`.
  Spec + plan flip `status: implemented` in the same PR (never leave shipped work
  `proposed`). PR opened ready for review, never a draft.
- Depends on: T9.
