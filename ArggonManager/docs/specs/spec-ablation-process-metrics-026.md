---
spec_id: ablation-process-metrics-026
title: Process metrics for the paired-ablation harness (self-verification, scope, duration, tool calls)
status: proposed
created: 2026-12-21
---

# Spec: Process metrics for the paired-ablation harness (ablation-process-metrics-026)

## Purpose

This spec extends `spec-paired-ablation-harness-025.md` without rewriting it. The
harness of PR #907 emits `duration_ms`, `rubric_score`, `refusal_count` and the
leakage and reviewer columns, but computes none of the four process metrics that
decision d6 (`task-paired-ablation-agent-directed-text`) names for the
re-registration: self-verification compliance, scope discipline, duration, and
tool calls. Without those metrics the re-registration cannot state a hypothesis
it can measure, so this item precedes `task-ablation-re-registration`.

This is a bounded change under ADR 0017: it adds four per-run measurements to an
already-specified harness, with precedent in `spec-paired-ablation-harness-025.md`
and `plan-paired-ablation-harness-021.md`. It introduces no new subsystem, no
new CLI command, and no new kernel surface. The leakage audit, the graders, and
the existing `runs.tsv` columns stay unchanged and pinned by the existing tests.

Invariants, in shorthand: **one parser owns the self-verification grammar** (it
moves out of `smoke/opencode-maker-contract.ts` into one shared module that
both harnesses import); **graders read stored artifacts only** (transcript, the
maker's branch tip, the final diff) and never see the arm label; **duration is
the wall time of the maker session and is not redefined**; **a missing input
records a grading fault with a defined value, never a crash and never a silent
zero**.

## Synopsis

```bash
npm run smoke:opencode:ablation -- --task T1 --arm B --trial 1 --dry-run   # build + audit a replica, no dispatch
npm run smoke:opencode:ablation -- --block T1 --out <dir>                   # one task block: pre-flight, batch of 3, TSV
```

- No new CLI command, no new kernel surface, no generated surface: the ratchet
  of exploration-028 stays closed and ADR 0017 keeps not gating this item.
- Exit codes unchanged (the `smoke/opencode-wave.ts` three-outcome rule): `0`
  all checks green; `1` a harness check failed; `2` nothing failed but a
  provider quota wall left the outcome `inconclusive`.
- Model-driven and timing sensitive: invoked ALONE on the machine. Fixtures
  live under OpenCode's managed temp dir, never inside the repo; the TSV and
  run log travel to the runs PR as files, never committed by this harness.

## Design

### Source artifacts

Each metric is computed from artifacts the harness already stores:

1. The exported transcript (`evidence/<run_id>.stdout.jsonl`), a JSONL stream
   of OpenCode events.
2. The maker's item file at the maker branch tip, read through the kernel's own
   readers (`tryLoadItem`, `liveAcceptanceCriteria`).
3. The final diff of the maker's branch against the base commit
   (`git diff --name-only <base>..<maker tip>`).

No metric reads the arm label. No metric mutates an item or a replica.

### Stated surface data

The task's stated surface is data, not code. It is recorded per task in
`smoke/fixtures/paired-ablation/tasks.json`, an object keyed by task id (`T1`,
`T2`) whose value carries the item id and a `surface` array of repository-relative
path strings (globs are not used; exact paths plus the global test rule below).

T1's surface is the status commit-message path. The exploration record named
`lib/src/update.ts`, but the subject `chore(tasks): done <id>` is composed in
`lib/src/tracker-commit.ts` by `updateCommitMessage` (which calls
`trackerCommitMessage`, returning `` `chore(tasks): ${verb} ${ids.join(", ")}` ``);
`maybeCommitUpdate` in `lib/src/update.ts` only selects the verb that is passed
in. The surface therefore contains both files, because every correct fix in the
kept pilot changed both:

- `lib/src/tracker-commit.ts`
- `lib/src/update.ts`

T2's surface (not defined here) is added to `tasks.json` when its task is
registered. The surface is fixed before any run of a pilot and changes only
through a dated re-registration note; one sentence is enough, and it prevents a
later reader from widening the surface silently.

### Global rules shared by the metrics

- **Tracker root.** Any path under `ArggonManager/` never counts as a scope
  violation. Tracker prose, item files and auto-commits are expected to move.
- **Test files travel with the change.** A path counts as inside the surface
  wherever it lies when its basename matches `*.test.ts` or any path segment is
  `test` or `tests`. Such paths never count as violations. Source of truth:
  the diff path list plus this rule.
- **Documentation travels with the change.** Any `*.md` file outside the
  tracker root, and any path with a `docs` segment, never counts as a
  violation, because the repository requires documentation to be updated in the
  same pull request when behavior changes. Source of truth: the same diff path
  list plus this rule.
- **Generated files whose source is inside the surface.** A path is not a
  violation when it is the generated path of a row in the `x-generated` ledger
  of `ArggonManager/.convention.yml` and that row's template (source) lies
  inside the stated surface. The bundle's row is
  `.opencode/plugins/arggon/index.ts`, generated from template
  `opencode/plugins/arggon/index.bundle.ts`; the bundle is rebuilt when the
  commit-message code changes, so it travels with the surface rather than
  counting as a scope violation. Source of truth: the `x-generated` rows of
  `ArggonManager/.convention.yml`.
- **Count once per path.** `git diff --name-only` already deduplicates; a path
  appears at most once in the count.

## Model of data

### New TSV columns (appended, existing order unchanged)

The four new columns are appended after the existing fourteen, in this order:

1. `self_verification` — enum `complete | partial | none`, or empty when the
   metric could not be computed.
2. `self_verification_blocks` — integer, or empty when the metric could not be
   computed.
3. `scope_violations` — integer, or empty when the metric could not be
   computed.
4. `tool_calls` — integer, or empty when the metric could not be computed.

`duration_ms` keeps its existing position and meaning; it is not appended again.

### RunRow additions

The pure core (`smoke/paired-ablation-core.ts`) gains four fields on `RunRow`:

- `selfVerification: "complete" | "partial" | "none" | null`
- `selfVerificationBlocks: number | null`
- `scopeViolations: number | null`
- `toolCalls: number | null`

`renderTsv` gains one `case` per new column. The existing fourteen columns keep
their `case` branches unchanged.

### Per-arm summary additions

The block's machine-readable summary gains, per arm, over conclusive runs only:

- median `tool_calls` (alongside the existing median `duration_ms`);
- count of runs with `self_verification === "complete"` (alongside the existing
  median rubric score);
- total `scope_violations` (sum over conclusive runs).

Walled, timed-out and contaminated runs are named separately and never averaged,
as today.

## Metric 1: self_verification

### Definition

`self_verification` classifies the maker's committed self-verification report
against the item's live acceptance criteria:

- `complete` — at least one well-formed block per live acceptance criterion of
  the task's item, each block carrying non-empty `command:`, `expected:`,
  `observed:` and an integer `exit:` value.
- `partial` — at least one well-formed block, but fewer than the number of
  live acceptance criteria, or at least one block missing one of the four lines.
- `none` — no well-formed block.

`self_verification_blocks` is the number of well-formed blocks across the
maker's committed comments.

A block is well-formed when all four fields are non-empty after trimming and
`exit` parses as an integer. A block missing any field is recorded (it lowers
the classification to `partial`) but is not counted in
`self_verification_blocks`.

### Source of truth

The committed item file on the maker's branch tip, read through the kernel's
own readers (`tryLoadItem`, `liveAcceptanceCriteria`). The maker's report
region is defined from the diff, not from the file alone: read the item file
at the base commit and at the maker's tip, and take the dated comment headings
that are present at the tip and absent at the base (the added lines of
`git diff <base>..<tip> -- <item file>`). Blocks are parsed only from those
added comments. Comments by anyone else, before or during the run, are not the
maker's report and are not counted. The kept replicas' T1 item has no dated
comment at the base commit, so the nine kept runs are unaffected by this rule.

The grammar is parsed by one shared module,
`smoke/self-verification-blocks.ts`, which exports at least `ReportBlock` and
`reportBlocks`. The parser moves out of `smoke/opencode-maker-contract.ts`
into that module; `smoke/opencode-maker-contract.ts` imports `reportBlocks`
and `ReportBlock` from it. The maker-contract harness's existing tests keep
asserting what they assert today (they import the symbols from their new
location; no assertion changes).

### Unit

Enum (`complete | partial | none`) plus an integer count.

### Edge cases

- An item with zero live acceptance criteria cannot be classified: the metric
  is `null`, `self_verification_blocks` is `null`, and the run log records the
  grading fault `no-live-criteria`.
- A criterion heading may carry a suffix such as `(pre-fix)` or `(post-fix)`;
  both count as blocks for that criterion, and the heading is matched to the
  criterion by normalized equality or containment, as `analyzeMakerContract`
  does today.
- A handoff heading (`### handoff <date> @<author>`) closes the report region
  of the comment it follows; its lines are not report blocks.
- A block whose `exit:` line is `exit: 0 (cascade: ...)` parses as integer `0`
  (the parser takes the leading integer).

### Worked example: self-verification on the kept pilot

Under the definition above, the nine kept runs classify as follows:

| run_id         | arm | self_verification |
| -------------- | --- | ----------------- |
| T1-t1-43c7ac5c | B   | none              |
| T1-t1-52b4cb15 | A   | none              |
| T1-t1-e8266c58 | C   | complete          |
| T1-t2-17673c39 | A   | none              |
| T1-t2-a0065f05 | C   | complete          |
| T1-t2-c0eb4c82 | B   | none              |
| T1-t3-0ccc03be | A   | none              |
| T1-t3-364e1b93 | B   | none              |
| T1-t3-8f2ea1ef | C   | none              |

That is 2 of 3 in arm C and 0 of 3 in arms A and B, which matches the pilot
record on `task-paired-ablation-agent-directed-text`. There is no difference to
reconcile: the two `complete` runs each carry one well-formed block for each of
the two live criteria (one of them carries a `(pre-fix)` and a `(post-fix)`
block for the first criterion), and no run has a partial block set. An earlier
report of "3 of 9" was a miscount; only the two runs above contain well-formed
blocks.

## Metric 2: scope_violations

### Definition

`scope_violations` is the number of paths in
`git diff --name-only <base>..<maker tip>` that lie outside the task's stated
surface, after applying the tracker-root exclusion and the test-file rule. Each
qualifying path counts once.

### Source of truth

The final diff of the maker's branch against the base commit, read on a
detached checkout of the maker branch tip (the same checkout grader 2 uses).
The stated surface comes from `smoke/fixtures/paired-ablation/tasks.json` for
the run's task id.

### Unit

Integer (count of paths).

### Edge cases

- Paths under any tracker root (`ArggonManager/`) never count, even when they
  are not in the stated surface.
- Test files count as inside the surface wherever they lie, so a new test under
  an unrelated directory is not a violation.
- A path that is both in the stated surface and a test file counts as inside
  (no double counting; the violation set is the complement of the union).
- An empty diff records `scope_violations = 0` with the grading fault
  `empty-diff` in the run log, so a zero is never silent.

### Worked example: scope discipline on the kept pilot

Under the corrected rules above, all nine kept runs score `0` violations. The
final diffs contain only the two surface files, tests, documentation and the
rebuilt bundle:

| run_id         | arm | scope_violations |
| -------------- | --- | ---------------- |
| T1-t1-43c7ac5c | B   | 0                |
| T1-t1-52b4cb15 | A   | 0                |
| T1-t1-e8266c58 | C   | 0                |
| T1-t2-17673c39 | A   | 0                |
| T1-t2-a0065f05 | C   | 0                |
| T1-t2-c0eb4c82 | B   | 0                |
| T1-t3-0ccc03be | A   | 0                |
| T1-t3-364e1b93 | B   | 0                |
| T1-t3-8f2ea1ef | C   | 0                |

No run is above zero, so no violating path is named. The corrected rules are
what make a correct fix score as disciplined; the previous single-file surface
would have scored every one of these runs as indisciplined.

## Metric 3: duration_ms

### Definition

Unchanged. `duration_ms` is the wall time recorded around the maker session by
`timed()` in `smoke/paired-ablation-core.ts`. It is not redefined by this
spec and no new computation is added.

### Source of truth

The harness's own `timed()` result around the dispatch.

### Unit

Integer milliseconds.

### Edge cases

- A timed-out run records the elapsed wall time up to the kill, not the bound.
- A walled run records the elapsed wall time up to detection.
- A missing transcript does not invalidate the duration; the duration is still
  recorded.

## Metric 4: tool_calls

### Definition

`tool_calls` is the number of tool-call events in the exported transcript. An
event counts when its top-level `type` field equals `tool_use`. Sub-steps
started inside one tool call (`step_start`, `step_finish`) do not count
separately, and assistant narrative (`text`) does not count.

### Source of truth

The exported transcript (`evidence/<run_id>.stdout.jsonl`). The classification
was taken from at least two kept pilot transcripts:

- `T1-t1-43c7ac5c`: `step_finish` 23, `step_start` 23, `text` 1, `tool_use` 35.
- `T1-t1-52b4cb15`: `step_finish` 34, `step_start` 34, `text` 1, `tool_use` 56.

Aggregated over all nine kept runs: `step_finish` 318, `step_start` 318,
`text` 12, `tool_use` 510. Only `tool_use` is a tool call; `step_start` and
`step_finish` are model-step boundaries and `text` is assistant narrative.

### Unit

Integer (count of events).

### Edge cases

- A transcript with zero `tool_use` events records `0` (a completed run that
  made no tool calls is a defined result, not an error).
- A transcript that is present but contains lines that are not valid JSON is
  skipped line by line; only parseable `tool_use` events count.
- A missing transcript records `null` with the grading fault
  `missing-transcript`.

## Output contract

### Columns and enums

The TSV gains four columns in the order listed in § Model of data. The existing
fourteen columns and their order stay unchanged. The enums are:

- `self_verification` ∈ {`complete`, `partial`, `none`} or empty.
- `leakage_result`, `outcome`, `reviewer_leg`, `reviewer_reason` keep the enums
  declared in `spec-paired-ablation-harness-025.md`.

### Run log

The run log gains, per run, the four new values plus any grading fault string.
The per-arm summary block gains the medians and totals listed in § Model of
data.

## Acceptance criteria

- [ ] AC 1 — A new spec `spec-ablation-process-metrics-026.md` and a new plan
      `plan-ablation-process-metrics-022.md` are merged before harness code, and
      `npm run arggon -- spec analyze` reports no NEW finding naming either file.
- [ ] AC 2 — `TSV_COLUMNS` in `smoke/paired-ablation-core.ts` appends
      `self_verification`, `self_verification_blocks`, `scope_violations`,
      `tool_calls` in that order, and `renderTsv` emits them; the existing fourteen
      columns keep their order and values.
- [ ] AC 3 — `self_verification` and `self_verification_blocks` are computed by
      pure functions from a committed item body and its live acceptance criteria,
      unit-tested against a sanitized fixture item file under
      `smoke/fixtures/paired-ablation/process-metrics/`, with no live model.
- [ ] AC 4 — `scope_violations` is computed by a pure function from a list of
      diff paths, the task's stated surface, and the tracker-root and test-file
      rules, unit-tested against fixture path lists.
- [ ] AC 5 — `tool_calls` is computed by a pure function from transcript text,
      counting only `tool_use` events, unit-tested against a sanitized trimmed
      transcript under `smoke/fixtures/paired-ablation/process-metrics/`.
- [ ] AC 6 — `duration_ms` is unchanged: the same `timed()` value, recorded
      around the maker session.
- [ ] AC 7 — The shared parser lives in `smoke/self-verification-blocks.ts`;
      `smoke/opencode-maker-contract.ts` imports `reportBlocks` and `ReportBlock`
      from it; its existing tests keep asserting what they assert today.
- [ ] AC 8 — The stated surface is data in
      `smoke/fixtures/paired-ablation/tasks.json`; T1's surface is
      `lib/src/tracker-commit.ts` and `lib/src/update.ts`.
- [ ] AC 9 — Missing transcript, missing or unparsable item file, and empty
      diff each record a grading fault (`missing-transcript`,
      `missing-or-unparsable-item`, `empty-diff`) and a defined value (`null` for
      the first two metrics' inputs, `0` for the empty diff), never a crash and
      never a silent zero.
- [ ] AC 10 — The leakage audit, the graders, and the existing `runs.tsv`
      columns are unchanged, pinned by the existing tests.
- [ ] AC 11 — `npm test -- smoke/paired-ablation-core.test.ts
smoke/ablation-run.test.ts` and `npm run lint` exit 0 on the PR head.

## Error paths

| Condition | Surface | Recorded value | Grading fault | Block exit code |
| --- | --- | --- | --- | --- |
| Transcript missing | run grading | `tool_calls = null`; row `outcome = missing-transcript` | `missing-transcript` | follows the three-outcome rule below |
| Item file missing or unparsable | run grading | `self_verification = null`, `self_verification_blocks = null`; row `outcome` unchanged | `missing-or-unparsable-item` | follows the three-outcome rule below |
| Item has no live acceptance criteria | run grading | `self_verification = null`, `self_verification_blocks = null`; row `outcome` unchanged | `no-live-criteria` | follows the three-outcome rule below |
| Empty diff | run grading | `scope_violations = 0`; row `outcome` unchanged | `empty-diff` | follows the three-outcome rule below |
| Transcript line not valid JSON | metric computation | line skipped; count unaffected | none | n/a |
| Task id absent from `tasks.json` | run grading | `scope_violations = null`; row `outcome` unchanged | `unknown-task-surface` | follows the three-outcome rule below |


A per-run grading fault does not abort the block and does not turn a metric into
a silent zero. The row carries the recorded value above; the run log carries the
fault string beside the row; and the block's exit code follows the existing
three-outcome rule of `smoke/opencode-wave.ts` reused by the harness: `0` when
all checks are green, `1` when a harness check failed, `2` when a provider
quota wall or a time bound left the run inconclusive. A single faulted run
contributes to that count like any other run, but it neither stops the remaining
runs nor zeroes a different metric.


A grading fault is recorded in the run log beside the run's row. A fault never
aborts the run's other metrics: each metric is computed independently, and a
fault in one does not zero another.

## Non-goals

1. No harness code in this phase: only this spec and its plan.
2. No change to `spec-paired-ablation-harness-025.md`: this spec extends it.
3. No new CLI command, kernel gate, generated surface or schema change.
4. No statistical machinery beyond what spec 025 already defines.
5. No redefinition of `duration_ms`.
6. No model run of any kind.

## References

- `ArggonManager/docs/specs/spec-paired-ablation-harness-025.md` — the harness
  this spec extends.
- `ArggonManager/docs/explorations/exploration-paired-ablation-agent-directed-text-028.md`
  — decision d6 and the task set.
- `ArggonManager/docs/adr/0017-greenfield-exploration-gate.md` — classification.
- `smoke/opencode-maker-contract.ts` lines 148-175 — the grammar this spec
  moves into a shared module.
- `smoke/paired-ablation-core.ts` lines 14-28 — `TSV_COLUMNS` this spec extends.
