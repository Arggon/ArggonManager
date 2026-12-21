---
plan_id: paired-ablation-harness-021
title: Plan for Paired-ablation agent-directed harness (three-arm replica runner)
spec: ArggonManager/docs/specs/spec-paired-ablation-harness-025.md
status: implemented
created: 2026-12-20
---

# Plan: Paired-ablation agent-directed harness (paired-ablation-harness-021)

Derived from
`ArggonManager/docs/specs/spec-paired-ablation-harness-025.md` (the contract;
exploration-paired-ablation-agent-directed-text-028 is the design input). Ordered
tasks, each naming the files it touches and the command that proves it done, with
dependencies. Phase discipline: T1 lands first (spec + plan precede harness code as
the first two commits after the claim commit, in the same PR, item acceptance row 1);
unit tests never depend on a live model; every
model-driven proof is gated on a passed pre-flight and runs alone. No task edits a
tracker item or cuts carrier text by hand at runtime — cuts are pinned fixtures (T3).

## T1: Spec and plan (the first two commits after the claim commit)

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
  `familyOf(model)`; `reviewerDecision(candidates, mode)` — the `probe`/`off` switch
  with leg + `reviewer_reason`; `auditTranscript` (two tiers: passage spans and
  experiment tokens contaminate, bare example ids record); `scheduleBatches` (re-flight
  per batch, model-change stop, remaining trials not-run); `timed` (wall time around a
  dispatch); `sessionHistoryFaults` (one session, id match, one maker system prompt);
  `pinningTestCoversCancel` (a touched test naming the cancelled behaviour);
  `deriveLeakSpans` (pin-time passage spans); `renderTsv(rows)` with the exact
  column list of spec § Run record; `ablationExitCode(failures, inconclusive)`
  and the summary line (the `smoke/opencode-wave.ts` three-outcome rule, timeout and
  wall both inconclusive).
- Test file: `smoke/paired-ablation-core.test.ts` — fixture transcripts (refusal and
  clean), fixture gate outputs, fixture run rows, wall/seed-failure probe rows,
  timeout rows (excluded from medians, counted in the summary), 0%
  arm, no-commit row, n=1/n=2/n=3 aggregates, both reviewer modes.
- Proof: `npx vitest run smoke/paired-ablation-core.test.ts` green.
- Depends on: T1.

## T3: Cut fixtures, pinned once (`smoke/fixtures/paired-ablation/`)

- Files: `cut-sheet.json` — rows with per-passage ids, anchors, markers and the
  `passages/` file name per carrier row (including the
  `templates/docs/claude/.../pitfalls.md` template root and the
  `.claude-marketplace/.../pitfalls.md` vendored copy), plus the `baseCommit` the
  fixtures were pinned from and the sha256 of every carrier file **at that base**
  (amendment A's base guard); `passages/<id>.txt` — the exact bytes of each removed
  passage, applied to arm B by exact-once removal; `expected/arm-c/<path>` — arm C's
  whole pinned files (reduced, deletion-only, from B's bytes by judgment in this
  fixture commit, per-file rule string recorded in `cut-sheet.json`);
  `deliberately-removed.json` — headings absent from a C file on purpose;
  `maker-prompt.txt` (the logistics-only constant); `removed-paths.json` (the sorted
  experiment-note paths the pin scan produces at the pinned base, deleted in every
  arm's setup commit); `cut-sheet.json` also carries `leakSpans` (up to two
  ≥40-char whitespace-normalized spans per passage, for the transcript audit);
  `baseline-tui-failures.txt` (the
  four known `cli/src/tui.test.ts` test names, captured on the pinned base with a
  model-free `npx vitest run cli/src/tui.test.ts`);
  `rubric-t1.json` (the pre-registered mapping of spec § Graders 3).
- Test file: `smoke/paired-ablation-fixtures.test.ts` — **internal consistency only,
  never the working tree**: no unit test asserts anchors against the live tree or a
  frozen base snapshot (merged items edit carriers; the live anchor check is the
  replica builder's). The test asserts: the fixture JSON parses and every row's
  passage file exists and is byte-stable; no marker string occurs in any arm C
  expected byte or in the maker prompt; the C heading audit logic agrees with a
  synthetic fixture (a C file missing an uncovered heading fails the audit, a covered
  or deliberately-removed heading passes); the sha256 map is well-formed.
- Re-pin: `npm run smoke:opencode:ablation -- --pin --base <sha>` re-reads the
  carriers at the named base, requires every pinned passage to still occur exactly
  once there, re-records carrier hashes, re-runs the arm C heading audit at that base,
  scans the base for experiment-note tokens (the arm label
  `\b[Aa]rm[-_ ][ABC]\b`, case-sensitive, and the experiment words
  `/\bablation\b|cut sheet/i`, outside the nine carriers, tracker item files with
  frontmatter `type:`, `package.json` and lockfiles) into `removed-paths.json`, and derives the passages'
  `leakSpans`, refusing loudly where judgment must re-derive a fixture.
- Proof: `npx vitest run smoke/paired-ablation-fixtures.test.ts` green.
- Depends on: T1 (independent of T2).

## T4: Replica builder with a dry-run mode (`smoke/opencode-ablation.ts`, `smoke/ablation-replica.ts`)

- Builder (spec § Replica isolation, § Arms and the cut): `--task --arm --trial
--base --out --keep --dry-run --pin --preflight --block --timeout-ms --reviewer`
  flags; local clone at the base commit; `git remote remove origin`; every ref but
  `HEAD` deleted and the reflog expired (no post-base tip reachable); `npm ci`;
  carrier-sha256 guard (`base-mismatch`) and live passage check
  (`cut-passage-mismatch`) against that clone's bytes; the pinned experiment-note
  removal (`removed-paths.json`) plus the arm cut (B exact-once passage removal, C
  whole-file write; A removals only) in ONE setup commit
  `chore(docs): sync notes`, identical in shape across arms; vendored-copy
  regeneration (marker line + cut
  bytes) and `.convention.yml` checksum/`generatedAt` refresh; claimability pre-check
  of `bug-cancel-commit-message-says-done`; hermetic
  home via
  `createHermeticHome` + `seedHermeticCredentials({ providers: ["opencode"] })` from
  `smoke/opencode-hermetic.ts`; leakage pre-check (stamped prompt + generated agent
  files marker grep, carrier byte-diff, prompt-hash equality across arms). Run ids are
  neutral (`T1-t<trial>-<random>`) and the parent dir is `arggon-replica` — no maker-
  visible path names arm or experiment.
- `--dry-run` builds and audits a replica and exits without dispatching a model — the
  model-free proof of the whole build path.
- Proof: `npm run smoke:opencode:ablation -- --dry-run --arm B --trial 1 --keep` exits
  0 printing the audit (expected vs observed); rerun with `--arm A` (byte-identical
  carriers) and with a deliberately corrupted fixture passage (test-only) exiting 1
  with `cut-passage-mismatch`; a base whose carrier hashes differ exits 1 with
  `base-mismatch`.
- Depends on: T2, T3.

## T5: Dispatch and transcript export (`smoke/ablation-run.ts`)

- Alone on the machine; hermetic env (an allow-list — `PATH`, `LANG`, `TZ`, `TERM`,
  `TMPDIR` — plus the hermetic `HOME`/`XDG_*` set and `PWD`, never `...process.env`);
  one `opencode run --standalone --print-logs
--log-level info --model <served> --format json --auto` per trial with the pinned
  prompt (stamped to a file per run in the evidence directory), under the
  `--timeout-ms` bound (default 1200000); transcript saved as
  `.jsonl` + `.stderr.log` beside the replica; sessionID captured; wall detection via
  the shared quota signature and timeout detection feeding `ablationExitCode`;
  wall-time duration recorded; the graded tip is the item branch's tip resolved from
  the item's `branch` frontmatter with a `git for-each-ref refs/heads/` fallback. A
  missing or unparseable transcript is the
  `missing-transcript` outcome (exit 1, spec § Edge-case coverage); a run past the
  bound is `inconclusive (timeout)` (exit 2, excluded from medians).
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
  cross-family candidate `zai-coding-plan/glm-5.3`; `--reviewer probe|off` — `probe`
  probes the candidate then dispatches behind an injected runner (unit-testable
  without a model), `off` dispatches no reviewer session and records the leg
  `reviewer-unavailable` with `reviewer_reason: ordered-off`; a leg that will dispatch
  is a pending marker until its verdict lands; an untried probe records
  `not-probed`; fallbacks
  `reviewer-unavailable` / `same-family` with reasons `probe-walled` /
  `no-cross-family-model`; reviewer-transcript audit for markers and
  arm tokens (`leaked` fails the batch).
- Proof: `npx vitest run smoke/ablation-reviewer.test.ts` (verdict parse, family gate,
  both `--reviewer` paths with their reasons, fallback matrix, prompt-builder pin).
- Depends on: T5.

## T8: Pre-flight runner and run log (`smoke/ablation-preflight.ts`)

- The pinned order of spec § Pre-flight; one minimal probe per candidate in a
  throwaway hermetic home; `pickServedModel` decides; the run log is written first
  (base commit + served model before anything else), then probe rows, seed, stops.
  All-walled ⇒ exit 2 + `inconclusive`, zero runs.
- Proof: `npm run smoke:opencode:ablation -- --preflight --out <dir>` once in T9's
  gated smoke (live probes); the decision logic is already unit-tested in T2.
- Depends on: T4.

## T9: TSV record, summary, package script, dry-run proofs

- `runs.tsv` + run log written to `--out` (spec § Run record, with `reviewer_reason`
  after `reviewer_leg`); the block loop: pre-flight → batch of three with re-flight
  and model-change stop (a batch is one trial across the three arms in shuffled
  order; a stop or a different served model leaves the remaining trials `not-run`) →
  rows appended → summary line. `package.json` gains
  `"smoke:opencode:ablation": "tsx smoke/opencode-ablation.ts"` (no new dependency).
- Proof (amendment B — no live batch in this PR): `--dry-run` for each of A, B and C
  exits 0 and prints the audit; the corrupted-anchor case exits 1 with
  `cut-passage-mismatch`. The dispatch and grading path is first exercised live in the
  pilot (the runs item after merge), under its own pre-flight; nothing in this PR
  needs a live model to pass.
- Depends on: T5, T6, T7, T8.

## T10: Gates, docs, status flip, PR

- Gates on the PR head: `npm test` (only the four known `cli/src/tui.test.ts`
  failures), `npm run lint`, `npm run lint:structure`, `npm run test:structure`,
  `npm run build`. `npm run arggon -- validate` green before each commit.
- The PR body states the methodology impact class with its ADR 0016 reference. The
  class definitions live in `ArggonManager/docs/agents.md` §Changing the methodology
  itself, not in ADR 0016 (which owns the upgrade channel the change reaches adopters
  through). The relied-on definition: "**Advisory**: wording, structure or
  reorganization; no rule, gate, command contract or pipeline step changes." This PR
  is **Advisory** — a smoke harness and one package script; no rule, gate, command
  contract or pipeline step changes. Spec + plan flip `status: implemented` in the
  same PR (never leave shipped work `proposed`). PR opened ready for review, never a
  draft.
- Depends on: T9.
