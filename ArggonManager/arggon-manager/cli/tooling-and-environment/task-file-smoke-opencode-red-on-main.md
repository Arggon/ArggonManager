---
type: task
status: done
id: task-file-smoke-opencode-red-on-main
title: "`npm run smoke:opencode` fails with 47 failures on a clean `main` checkout — a red model-driven smoke on main should be tracked, not left as a comment"
assignee: arggon-delivery-lead
branch: feat/task-file-smoke-opencode-red-on-main
parent: tooling-and-environment
labels: [ci, smoke]
created: "2026-10-03"
updated: "2026-12-20"
worktree_path: /mnt/datos/Projects/ArggonManager-task-file-smoke-opencode-red-on-main
---
<!--
  Placement (v0): ArggonManager/arggon-manager/cli/tooling-and-environment/task-file-smoke-opencode-red-on-main.md
  Leaves live only under a story. id is the filename stem: task-file-smoke-opencode-red-on-main.
  CLI `arggon create task file-smoke-opencode-red-on-main` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# `npm run smoke:opencode` fails with 47 failures on a clean `main` checkout — a red model-driven smoke on main should be tracked, not left as a comment

## Context

Raised by the reviewer of PR #611 (bug-three-acceptance-parsers-diverging), 2026-10-03, which explicitly declined to leave this as a comment: a red model-driven smoke on `main` is a tracked fact, not a note in someone's verdict.

**The fact.** `npm run smoke:opencode` fails with **47 failures on a clean `main` checkout** — verified by that PR's worker against a throwaway read-only clone, with sorted FAIL sets identical (diff empty) between `main` and the branch. So it is not caused by that change, and it is not noise either: it is 47 failures in a gate this repo treats as evidence.

**Why it cannot simply be re-run.** `ArggonManager/docs/agents.md:341` (and the review bar) say the model-driven smokes are timing-sensitive and must be run **alone**, never beside a suite or another harness. The 47 came from a parallel run — which the reviewer correctly judged admissible as a DIFFERENTIAL (it isolates the change variable) but explicitly **not** as runtime evidence that the native panel works. So the current state of the one gate that exercises the native seam end to end is genuinely unknown.

## Acceptance

- [x] Run `npm run smoke:opencode` ALONE on `main` and record what actually passes and fails — the differential establishes the change is not the cause; only an alone run establishes the baseline
- [x] For each failure class: is it a real regression, a provider/environment limit, or a stale expectation in the harness? Fix, or record the limit with evidence
- [x] If it cannot be brought green in one session, record the KNOWN-GOOD subset explicitly, so a future run can distinguish new breakage from the standing baseline
- [x] State whether the smoke should be a blocking CI gate in its current state — if it cannot pass reliably, its blocking status is theatre, and the honest move is to say so and scope it
- [x] Note `agents.md` requires it run alone: document how CI (or a developer) is expected to honour that

## Notes

### 2026-10-03 @ses_f02ab5836ffeOAxmisboIwWE4x

Raised by the reviewer of PR #611 (bug-three-acceptance-parsers-diverging), 2026-10-03, which explicitly declined to leave this as a comment: a red model-driven smoke on `main` is a tracked fact, not a note in someone's verdict.

**The fact.** `npm run smoke:opencode` fails with **47 failures on a clean `main` checkout** — verified by the PR's worker against a throwaway read-only clone, with sorted FAIL sets identical (diff empty) between `main` and the branch. So it is not caused by that change, and it is not noise either: it is 47 failures in a gate this repo treats as evidence.

**Why it cannot simply be re-run.** `docs/agents.md:295` (and the review bar) say the model-driven smokes are timing-sensitive and must be run **alone**, never beside a suite or another harness. The 47 came from a parallel run — which the reviewer correctly judged admissible as a DIFFERENTIAL (it isolates the change variable) but explicitly **not** as runtime evidence that the native panel works. So the current state of the one gate that exercises the native seam end to end is genuinely unknown.

Acceptance:

- [ ] Run `npm run smoke:opencode` ALONE on `main` and record what actually passes and fails — the differential establishes the change is not the cause; only an alone run establishes the baseline
- [ ] For each failure class: is it a real regression, a provider/environment limit, or a stale expectation in the harness? Fix, or record the limit with evidence
- [ ] If it cannot be brought green in one session, record the KNOWN-GOOD subset explicitly, so a future run can distinguish new breakage from the standing baseline
- [ ] State whether the smoke should be a blocking CI gate in its current state — if it cannot pass reliably, its blocking status is theatre, and the honest move is to say so and scope it
- [ ] Note `agents.md` requires it run alone: document how CI (or a developer) is expected to honour that

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, sub-wave 1b, s1) and risk triage at claim.
Goal: one baseline of `npm run smoke:opencode` alone on the merged `main`, every failure class classified, real ones fixed, limits recorded with evidence, and a committed baseline the harness consumes so a later run reports new breakage separately from the standing one.
Facts read from source by a read-only worker: the harness pins `opencode-go/deepseek-v4.1-flash` (`smoke/opencode-model.ts:21`) and that provider's weekly quota is exhausted today; `OPENCODE_SMOKE_MODEL` overrides it and the hermetic home is seeded per the model's provider id (`smoke/opencode-smoke.ts:2286-2291`); no baseline mechanism exists in `smoke/*.ts`; the repo's precedent is `spec analyze --save-baseline` (`cli/src/spec.ts:1254-1269`); CI never runs this harness and has no model credential (`.github/workflows/ci.yml:151-152`).
Decision taken by the lead: run with the same model through the free tier using the harness's own override (`OPENCODE_SMOKE_MODEL=opencode/deepseek-v4.1-flash-free`), with `zai-coding-plan/glm-5.3-flash` as fallback; the baseline artifact records the model; the default pin is not changed by this item.
Cap: at most 3 full runs, each alone.
Risk triage: no risk trigger, T0. One harness file, one committed JSON artifact, one doc note; no CI config, permission or dependency change.

### 2026-12-20 @arggon-delivery-lead
verdict: approve
reviewed: 21cef1b0498e64b4de1c0c4d8ee01e4353b28d30
- read: the whole branch diff against `dd7472576` (5 files): `smoke/opencode-smoke.ts`, `smoke/opencode-smoke-baseline.json`, `smoke/opencode-smoke-baseline.test.ts`, the new `ArggonManager/docs/ci.md` subsection and the item file; and both run logs.
- runs, each alone on this machine, model `opencode/deepseek-v4.1-flash-free` through the harness's `OPENCODE_SMOKE_MODEL` override (the pinned `opencode-go/deepseek-v4.1-flash` is out of weekly quota; the default pin is unchanged):
  - command: `npm run smoke:opencode`, run 1 at `f11ce03e4` / expected: the alone baseline / observed: exit 1, 158 checks, 10 failed, 148 ok, 27 scenarios, `smoke:opencode FAILED — 10 check(s)`
  - command: `npm run smoke:opencode -- --save-baseline smoke/opencode-smoke-baseline.json`, run 2 after the fixes / expected: green / observed: 19:13:31 to 19:20:38 local, exit 0, 158 ok, 0 failed, `smoke:opencode passed vs baseline — 27 scenarios, 0 new failures, 0 standing baseline check(s), 0 fixed since baseline`
- classification (acceptance row 2): one class, 10 checks, all stale harness expectations. Five `registered 15 native arggon tools` pins against a runtime log that says 16, because `friction` shipped with the parity PRs; the reviewer and verifier catalog expectations lacked `tools.arggon.friction`; two `model executed the native next tool successfully` checks matched a spaced `"ok": true` substring while the transcript carries compact JSON. Zero real regressions. Zero provider limits on the override model.
- the fixes loosen nothing: counts moved 15 to 16 with the runtime as the witness; catalogs gained the tool the plugin registers; the JSON match became a real parse, which is stricter than a substring.
- the October number: 47 failures on 2026-10-03 against 10 alone today. That the 47 came from a run beside other load is the maker's inference, not a measurement, and is recorded as such.
- baseline (acceptance row 3): `smoke/opencode-smoke-baseline.json`, `schemaVersion` 1, `model` and `main` recorded (`f11ce03e4`), `count` 0, empty `failing`. The suite was brought green, so the known-good set is all 158 checks. With a baseline the harness exits 1 only on new breakage, prints new breakage, standing baseline and fixed since baseline as separate groups, prints a line when the run's model differs from the baseline's, and keeps the standing count in the summary. `--baseline`, `--save-baseline` and `--no-baseline`; a malformed or unreadable snapshot is rejected, never read as green. 11 unit tests pin the exit policy, the report, the snapshot shape and the argument parsing.
- blocking CI gate (acceptance row 4): no, in its current state. CI has no model credential and never runs this harness (`.github/workflows/ci.yml:151-152`), the provider is quota-bound, and a run needs an idle machine for 7 to 11 minutes; a red or green there would be theatre. It stays a maintainer-run gate, and the baseline diff now makes a red run readable.
- run alone (acceptance row 5): documented in `ArggonManager/docs/ci.md`, "Model-driven smokes are not CI jobs": a maintainer runs each alone in an otherwise idle checkout, and the snapshot is refreshed only from an alone run on `main`.
- lead re-runs at the reviewed head: `npx vitest run smoke/opencode-smoke-baseline.test.ts smoke/opencode-smoke.test.ts` exit 0 (42 tests); `npm run lint`, `npm run lint:structure`, `npm run test:structure` exit 0; prettier check clean on the changed doc and JSON.
- maker run at the same head: `npm test` exit 1 with only the 4 pre-existing `cli/src/tui.test.ts` failures, 3811 passed.
- unverified: the baseline-consumption path against a genuinely red run is covered by unit tests only; the Gate A core-journey run exercises it once more on merged `main`.

### 2026-12-20 @arggon-delivery-lead
After the merge, at Gate A. Two more full runs of this harness on merged `main` at `1afb09445`, each alone, with the baseline's own model, reported 28 and then 45 new breakage (26 names in common). Every failed fixture carries the provider's 429 `FreeLimitGoActiveError`; zero product code differs from the commit the baseline was measured on. So the baseline stands as recorded, and the lesson for this item's row 4 is sharper than the verdict put it: on this account today neither available model carries a full run, the pinned default is out of weekly quota and the free tier walls within minutes. The main smoke also lacks quota detection, so a wall reads as new breakage: `task-opencode-smoke-quota-wall-inconclusive`. Full record on the story.

### 2026-12-21 @arggon-delivery-lead
Impact class: Advisory. PR #895 adds a maintainer-harness baseline and one documentation subsection in `ArggonManager/docs/ci.md`, which is not a methodology carrier. No rule, gate, command contract or pipeline step of the methodology changes, and CI does not run the harness.
