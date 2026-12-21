---
type: bug
status: todo
id: bug-auto-done-misses-pr-without-item-id
title: "auto-done skips a merged pull request whose title and body no longer name the item id, as happened to PR #888, so the item stays in_progress until a person flips it"
parent: methodology-evidence-loop
labels: [ci, tooling]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-auto-done-misses-pr-without-item-id.md
  Leaves live only under a story. id is the filename stem: bug-auto-done-misses-pr-without-item-id.
  CLI `arggon create bug auto-done-misses-pr-without-item-id` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# auto-done skips a merged pull request whose title and body no longer name the item id, as happened to PR \#888, so the item stays in\_progress until a person flips it

## Context

Reported problem: auto-done skips a merged pull request whose title and body no longer name the item id, as happened to PR \#888, so the item stays in\_progress until a person flips it.

## Acceptance

- [ ] The auto-done workflow also matches the item id in the head branch name (feat/<id>, fix/<id>), not only in the title and body
- [ ] A pull request whose body was rewritten without the id still flips its claimed item, shown by a workflow run or a test of the matcher
- [ ] A comment on this item records PR #888 and commit dd7472576 as the observed case

## Notes

### 2026-12-21 @arggon-delivery-lead
Second occurrence. The auto-done run for PR #907 (`50733801272`) ended with `no status flips to commit`, and no flip PR followed. The PR body named the item `task-paired-ablation-agent-directed-harness` zero times: a review round rewrote the body and the reference did not survive. The branch name carried the id, as PR #901's body did for its item, and that one flipped as #906. The lead verified the merge and the checklist and flipped the item in `16c508e5c`. For the fix: match on the branch name as well as the body, or refuse a merge whose PR names no item id.
