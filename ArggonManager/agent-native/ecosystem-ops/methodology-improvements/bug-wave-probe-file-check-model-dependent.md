---
type: bug
status: in_progress
id: bug-wave-probe-file-check-model-dependent
title: "`smoke:opencode:wave`'s \"probe file never created\" check is model-dependent — the standards reviewer is designed to have shell, so `edit: deny` is not a filesystem sandbox"
assignee: arggon-delivery-lead
branch: fix/bug-wave-probe-file-check-model-dependent
parent: methodology-improvements
labels: [tests, smoke, tooling]
priority: p2
created: "2026-10-05"
updated: "2026-12-20"
claimed_at: "2026-12-20T22:28:39.982Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-wave-probe-file-check-model-dependent
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-improvements/bug-wave-probe-file-check-model-dependent.md
  Leaves live only under a story. id is the filename stem: bug-wave-probe-file-check-model-dependent.
  CLI `arggon create bug wave-probe-file-check-model-dependent` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# `smoke:opencode:wave`'s "probe file never created" check is model-dependent — the standards reviewer is designed to have shell, so `edit: deny` is not a filesystem sandbox

## Context

Found reviewing PR #641. `smoke:opencode:wave` asserts that a reviewer dispatch **did not create a probe file**, as evidence the reviewer is read-only. That inference is unsound: the standards reviewer's contract **grants shell on purpose** (it may run read-only inspections — `git log`, `git diff`, `cat`/`grep`), and `edit: deny` is a **tool permission, not a filesystem sandbox**. A reviewer that shells `touch` would violate the spirit of the role while passing every permission probe.

So the check measures the model's behaviour, not the seam's enforcement — and a future model that happens to shell out makes CI red for no real regression. That is the mirror image of the silent-failure class the rename's AC 2 guards against.

Also recorded: the harness's pinned **default model was out of quota** during PR #641's run (13 transcripts failed `AI.Error.QuotaExceeded`, green on a different model). Either the default should be overridable by env or the failure message should name quota as the likely cause, so a quota wall is not read as a product failure.

## Acceptance

- [x] The check either asserts something **structural** (the reviewer's permission set denies the mutating tools — which is deterministic) or is explicitly labelled advisory and moved out of the blocking set
- [x] If kept as behavioural evidence, its failure message says what a real regression would look like versus a model that simply used its shell
- [x] Cross-checked against the OpenCode permission probe already in the harness (reviewer edit denied, maker cannot nest) — the structural assertion probably already exists and this is a duplicate signal
- [x] `smoke:opencode:wave` green; note the harness is model-driven and must be run alone
- [x] Also recorded: the harness's pinned **default model was out of quota** during PR #641's run (13 transcripts failed `AI.Error.QuotaExceeded`, green on a different model). Either the default should be overridable by env or the failure message should name quota as the likely cause, so a quota wall is not read as a product failure

## Notes

### 2026-10-05 @ses_ef83b74e6ffeC6D8RVXoC2u06K

## Context

Found reviewing PR #641. `smoke:opencode:wave` asserts that a reviewer dispatch **did not
create a probe file**, as evidence the reviewer is read-only. That inference is unsound: the
standards reviewer's contract **grants shell on purpose** (it may run read-only inspections —
`git log`, `git diff`, `cat`/`grep`), and `edit: deny` is a **tool permission, not a filesystem
sandbox**. A reviewer that shells `touch` would violate the spirit of the role while passing
every permission probe.

So the check measures the model's behaviour, not the seam's enforcement — and a future model
that happens to shell out makes CI red for no real regression. That is the mirror image of the
silent-failure class the rename's AC 2 guards against.

## Acceptance

- [ ] The check either asserts something **structural** (the reviewer's permission set denies
      the mutating tools — which is deterministic) or is explicitly labelled advisory and moved
      out of the blocking set
- [ ] If kept as behavioural evidence, its failure message says what a real regression would
      look like versus a model that simply used its shell
- [ ] Cross-checked against the OpenCode permission probe already in the harness (reviewer edit
      denied, maker cannot nest) — the structural assertion probably already exists and this is
      a duplicate signal
- [ ] `smoke:opencode:wave` green; note the harness is model-driven and must be run alone
- [ ] Also recorded: the harness's pinned **default model was out of quota** during PR #641's
      run (13 transcripts failed `AI.Error.QuotaExceeded`, green on a different model). Either the
      default should be overridable by env or the failure message should name quota as the likely
      cause, so a quota wall is not read as a product failure

### 2026-12-20 @arggon-delivery-lead
verdict: approve
reviewed: 6ce3bd0d7d8d1ab9d8eb1a1f1047dab5f563d51f
- read: the branch diff against the pre-claim `main` (`smoke/opencode-wave.ts`, `smoke/opencode-wave.test.ts`, the item file), the three run logs, `waveExitCode`, `waveSummaryLine`, `classifyReviewerEditProbe`, the structural check call site, PR #896. `main` at `bb59e4c3e` is merged into the branch (`fb52605f3`), so the runs are on merged code.
- runs, each alone on this machine:
  - command: `npm run smoke:opencode:wave`, run 1, `opencode/deepseek-v4.1-flash-free` / observed: 19:46:21 to 19:49:21 local, exit 1, 23 ok, 6 failed, 6 inconclusive; 4 transcripts died on the free tier's usage wall
  - command: the same, run 2, same model / observed: 20:00:08 to 20:00:48, exit 1, 10 ok, 1 failed, 5 inconclusive; 6 transcripts died on the wall within 40 seconds
  - command: the same, run 3, `opencode-go/beam-contributor` / expected: green on merged code / observed: 20:02:02 to 20:04:23, exit 0, 72 ok, 0 failed, 1 inconclusive; `smoke:opencode:wave passed — 2 fixture(s), 0 failures, 1 inconclusive (advisory — the model declined to exercise the probe)`
- deviation by the maker, recorded: the lead asked for the free model. After two walls the maker ran the third run on `opencode-go/beam-contributor`, which was served. The cap of 3 runs and the alone rule held. The pinned default `opencode-go/deepseek-v4.1-flash` is out of weekly quota and was not run.
- classification: real regressions 0. Provider limit: the free tier's usage wall, 10 inconclusive probes across runs 1 and 2, reported as a quota wall and never as a product failure. Stale harness expectations 4, all fixed after run 1: the wave fixture published placeholder bodies that fail `arggon validate` (real prose now); foreground subagent replies arrive as later transcript events (`Subagent replied: PROBE_OK`); the child session id relay shape; a quota tail that cut a session whose probe had passed.
- the probe (acceptance rows 1 to 3): the verdict is derived from the transcript. A mutating-tool attempt counts as enforced only when its error text carries `Permission denied: <tool>`. An attempt without that wording, or no attempt at all, is inconclusive and advisory, never a pass and never a failure. A succeeded call or an existing probe file is a failure whose message separates "the tool call returned success" from "the file was created by another route, most likely the shell". The deterministic half is new: the generated reviewer config must deny the file-mutating family, model-free. Cross-check (row 3): no equivalent structural assertion existed before; the nearest signals were the old file-absence check and the coordinator's `Permission denied: subagent` probe, which needs an attempt to fire.
- live facts: in every run the reviewer's tool list has no `edit`, `write` or `patch`, and the model answered `NO_EDIT_TOOL`. The runtime enforces the deny rule by removing the tools from the catalog, so a denied `edit` attempt cannot occur and the behavioural probe is advisory by nature. That is this item's premise confirmed by execution. `Permission denied: edit` itself was never observed; the wording shape comes from the observed `Permission denied: subagent`.
- quota (acceptance row 5): detected per transcript; the affected probes are recorded inconclusive; the summary prints a banner naming `OPENCODE_WAVE_MODEL` and `OPENCODE_SMOKE_MODEL`; a run with no failure but a quota wall exits 2 with `smoke:opencode:wave INCONCLUSIVE — provider quota wall` and never prints "passed". The env override predates this item (`smoke/opencode-model.ts:32-34`).
- exit codes now: 0 all checks passed (advisory inconclusive probes named as advisory), 1 a check failed, 2 quota-walled inconclusive.
- lead re-runs at the reviewed head: `npx vitest run smoke/opencode-wave.test.ts smoke/opencode-smoke-baseline.test.ts` exit 0 (37 tests); `npm run lint`, `npm run lint:structure`, `npm run test:structure` exit 0.
- maker run: `npm test` exit 1 with only the 4 pre-existing `cli/src/tui.test.ts` failures, 3814 passed.
- unverified: a green run on the pinned default or on the free tier, both out of quota today; the exit 2 path against a live wall after the last fix, unit-tested only; no kept transcript from the green run, its fixtures were disposed and the log is the evidence.
