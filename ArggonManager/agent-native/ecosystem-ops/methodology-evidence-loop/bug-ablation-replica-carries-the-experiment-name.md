---
type: bug
status: in_progress
id: bug-ablation-replica-carries-the-experiment-name
title: "Paired-ablation replicas carry the experiment's name in tracker item file names and commit subjects, so a maker's git log trips the experiment-token audit"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-replica-carries-the-experiment-name
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T13:01:29.495Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-replica-carries-the-experiment-name
---
## Context

Requested work: Paired-ablation replicas carry the experiment's name in tracker item names and commit subjects, so a maker's git log trips the experiment-token audit

In the first live exercise of the harness of `task-paired-ablation-agent-directed-harness`, 7 of 9 runs were recorded `contaminated` with `experiment token hit: "ablation"`. Every hit was a tool output line of `git log`: a commit subject or a diffstat file name naming the experiment's own tracker items, `task-paired-ablation-agent-directed-harness` and `task-paired-ablation-agent-directed-text`. No maker opened a file describing the design. The name reaches a maker by three ordinary moves: `ls` of the item's directory, which lists both item files; `git log --oneline`, which shows eight subjects; and the parent story, whose close-out note names the experiment. The removal list excludes tracker item files because deleting one broke `arggon validate`.

## Acceptance

- [x] The experiment-token audit masks the two item ids of the experiment itself before testing, and still matches the arm token, `cut sheet` and every passage span
- [x] A token that appears only in a `git log` subject or a diffstat file name is recorded as a tier-two note and the run stands; a token or passage span in a file the maker opened, or in the maker's own text, still records `contaminated`
- [x] The experiment's own tracker items are removed from every replica identically in every arm, or the spec records why they must stay; the parent story's line that names the experiment is redacted identically in every arm; both lists are pinned and audited like `removed-paths.json`
- [x] A unit test feeds the matching lines of the seven kept pilot transcripts and passes them as clean, and feeds a transcript that reads an item body describing the arms and records `contaminated`

### 2026-12-21 @arggon-delivery-lead
Work order (Stage 4, section 4a) and risk triage at claim.
Second of the four harness bugs of d6, started after `bug-ablation-harness-session-history-audit` merged (`75a6daf24`), because all four touch `smoke/paired-ablation-core.ts`. The new model-free mode `--reaudit` of that fix is the lever here too: the corrected audit must pass on the kept pilot runs it applies to.
Risk triage: no risk trigger, T0. Test harness under `smoke/` and its spec wording; no model run in this item.
