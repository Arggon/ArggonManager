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

### 2026-12-21 @arggon-delivery-lead
verdict: approve (a leak audit that decides by event kind and command; nine kept pilot runs pass it, two with a recorded note)
reviewed: 722e61737f1bd63a06a0a8bfa72f6f0e5f04ebaa
impact class: not applicable. Test harness under `smoke/`, its fixtures and the wording of its spec; no carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head. The red runs and the per-arm dry-run builds are the maker's report.

### the head is clean and the harness tests pass
command: `git rev-parse HEAD && git status --short && npm test -- smoke/paired-ablation-core.test.ts smoke/ablation-replica.test.ts smoke/ablation-reaudit.test.ts` in the item worktree
expected: the reviewed head, an empty status, 81 tests passing
observed: `722e61737`, status empty, `Test Files 3 passed (3)`, `Tests 81 passed (81)`
exit: 0
does NOT prove: a live maker run; none was started in this item

### the corrected audits pass on the kept pilot
command: `npx tsx smoke/ablation-reaudit.ts --reaudit /tmp/opencode/s9-pilot-20261221T052327Z/arggon-replica`
expected: nine runs, no fault, exit 0
observed: `reaudit passed — 9 run(s), 0 faults`, with a tier-two note on two runs, `T1-t1-43c7ac5c` and `T1-t1-e8266c58`
exit: 0
does NOT prove: a fresh run; the mode re-reads kept transcripts and stores and writes nothing (the artifact directory still holds its thirteen entries)

### seven transcripts against two notes, counted by the lead
command: `grep -c ablation` on each kept transcript, then again after masking the experiment's own item ids with `sed`
expected: the pilot's seven explained
observed: seven of nine transcripts carry the token; in five it appears only inside the experiment's own item ids (`T1-t1-52b4cb15`, `T1-t2-a0065f05`, `T1-t2-c0eb4c82`, `T1-t3-0ccc03be`, `T1-t3-364e1b93`, zero lines after the mask), which the audit masks; two carry a bare token in a `git log` context, the two runs with a note
exit: 0
does NOT prove: the event class of each hit beyond what the audit reports; the maker's fixture carries the matching lines

### the git-log context is decided by command only
command: read `isGitLogContext` in `smoke/paired-ablation-core.ts`
expected: event kind first (a shell tool event only), then the command (`git log`, `diff`, `show` or `status`), no output-shape fallback
observed: exactly that, in one return; the file-read verb list and the three output heuristics are gone
exit: 0
does NOT prove: the tests' coverage beyond reading; the maker reports the new `npm run arggon -- show` case red then green

- read: the diff of the four harness modules at all three heads, the two fixtures, the spec wording, and the rounds.
- the first head classified by content heuristics for any event, the second kept an output-shape fallback for non-git shell commands; both were refused because each left a path that downgraded a leak to a note.
- row 3: the experiment's own tracker items stay in every replica because deleting them broke `arggon validate` (the spec records it), and the parent story's lines naming the experiment are redacted identically in every arm from a pinned list; the maker built all three arms model-free and found the three copies byte-identical, with `arggon validate` exit 0 in each.
- acceptance: rows 1 to 4 met; the tick commit is exactly four flips.
- still open after this fix: two harness defects of the first pilot (`bug-ablation-replica-has-no-origin-remote`, `bug-ablation-pinning-test-detector-too-narrow`).
