---
type: bug
status: todo
id: bug-merge-recovery-doc-prescribes-merge-commit
title: "Merge recovery in references/engineering.md prescribes gh pr merge --merge, but branch protection on main requires linear history and pull requests land as squash commits"
parent: methodology-evidence-loop
labels: [docs, ci]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-merge-recovery-doc-prescribes-merge-commit.md
  Leaves live only under a story. id is the filename stem: bug-merge-recovery-doc-prescribes-merge-commit.
  CLI `arggon create bug merge-recovery-doc-prescribes-merge-commit` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Merge recovery in references/engineering.md prescribes gh pr merge --merge, but branch protection on main requires linear history and pull requests land as squash commits

## Context

Reported problem: Merge recovery in references/engineering.md prescribes gh pr merge --merge, but branch protection on main requires linear history and pull requests land as squash commits.

## Acceptance

- [ ] The Merging section of ArggonManager/docs/references/engineering.md names the merge method that branch protection on main allows, checked against the last three merged pull requests and the protection settings at the time
- [ ] Any generated copy of that section is byte-equal after npm run skills:sync, or the item records that the section has no copy
- [ ] The section keeps the update-branch remedy and the rule never to refresh or merge a bot-owned flip PR

## Notes
