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
