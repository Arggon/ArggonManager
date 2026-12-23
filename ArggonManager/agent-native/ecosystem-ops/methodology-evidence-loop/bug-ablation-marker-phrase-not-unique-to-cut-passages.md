---
type: bug
status: in_progress
id: bug-ablation-marker-phrase-not-unique-to-cut-passages
title: "Paired-ablation leakage audit: a marker phrase that lives in a file no arm cuts contaminated a clean run (eight-incident record in json-output.md)"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-marker-phrase-not-unique-to-cut-passages
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-23"
claimed_at: "2026-12-23T12:06:40.983Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-marker-phrase-not-unique-to-cut-passages
---
## Context

Found by the re-registered pilot (seed 804528): one arm A run was recorded `contaminated` with `marker phrase hit: "eight-incident record"`. The phrase lives in `ArggonManager/docs/json-output.md`, a file that no arm cuts; the maker's `grep` of that file's `create` and `show` headings, where task T3 points, returned it. A phrase that every arm carries cannot show that a cut passage leaked, so the marker list contains at least one phrase that is not unique to the cut passages. The run stays excluded as the rule requires; this item is about the list.

## Acceptance

- [x] Every marker phrase in the leakage audit is absent from the non-carrier tree of every arm, checked by a test that greps each phrase over a built replica's tree minus the cut-sheet carriers (or a fixture with the same shape), and fails on a phrase that survives in a file no arm cuts
- [x] The phrase "eight-incident record" is removed from the marker list or shown to be unique to the cut passages, with the evidence quoted
- [x] `--reaudit` over a kept block reports a marker hit with the file the phrase lives in, so a false positive can be read from the log
