---
type: bug
status: todo
id: bug-ci-seam-drift-gate-red-on-main
title: "CI check tasks-validate is red on main: the committed seam (.opencode/agents/arggon-maker.md and arggon-delivery-lead.md) does not match what the arggon init of this build generates"
parent: methodology-evidence-loop
labels: [ci, tooling]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-ci-seam-drift-gate-red-on-main.md
  Leaves live only under a story. id is the filename stem: bug-ci-seam-drift-gate-red-on-main.
  CLI `arggon create bug ci-seam-drift-gate-red-on-main` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# CI check tasks-validate is red on main: the committed seam \(.opencode/agents/arggon-maker.md and arggon-delivery-lead.md\) does not match what the arggon init of this build generates

## Context

Reported problem: CI check tasks-validate is red on main: the committed seam \(.opencode/agents/arggon-maker.md and arggon-delivery-lead.md\) does not match what the arggon init of this build generates.

## Acceptance

- [ ] The tasks-validate drift-gate step passes on a pull request that changes no template and no generated file
- [ ] The two regenerated agent files are committed together with the ArggonManager/.convention.yml provenance update that arggon init writes
- [ ] A comment on this item says why the committed seam drifted, naming the change that left the committed copies behind

## Notes

### 2026-12-20 @arggon-delivery-lead
Context. Found while reviewing PR #888.
- The `arggon` workflow's `tasks-validate` job fails in its step "Committed seam is current (drift gate)" on PR #888 (run 50674004263) and on the untouched dependabot PRs #885, #886 and #887, so the committed seam on `main` does not match what this build's `arggon init` generates.
- Files named by the gate: `.opencode/agents/arggon-delivery-lead.md` and `.opencode/agents/arggon-maker.md`.
- Corroboration: the second compliance sweep reads `triggerVersion=0.11.0` in those files while the CLI is 0.12.0.
- Impact today: the check is not in the branch protection's required list (only `cli` is), so it blocks no merge, but it is red on every PR and hides future drift.
- Recommended priority: p1.

### 2026-12-20 @arggon-delivery-lead
Update with new evidence from PR #889, to be re-verified once that PR is on `main`.
- The gate step regenerates the seam with the published CLI at the pinned `ARGGON_VERSION`. The pin was `0.11.0` while the committed agent files come from `0.12.0` templates, so the pinned init rewrote `.opencode/agents/arggon-maker.md` and `arggon-delivery-lead.md` and the step failed. `cli/src/ci-seam-pin.test.ts` guards exactly this ("ARGGON_VERSION never lags the committed seam").
- With the pin bumped to `0.12.0`, `tasks-validate` passes on the head of #889.
- So the likelier cause is a pin that lagged a release, not a hand-edited seam. If the other pull requests pass the gate once #889 has merged, the fix landed in #889 and what remains of this item is its third row, the written cause.
