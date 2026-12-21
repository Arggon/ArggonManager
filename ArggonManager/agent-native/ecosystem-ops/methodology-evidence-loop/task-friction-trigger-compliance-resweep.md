---
type: task
status: done
id: task-friction-trigger-compliance-resweep
title: "Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators"
assignee: arggon-delivery-lead
branch: feat/task-friction-trigger-compliance-resweep
parent: methodology-evidence-loop
labels: [friction, telemetry, methodology]
created: "2026-12-20"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-friction-trigger-compliance-resweep.md
  Leaves live only under a story. id is the filename stem: task-friction-trigger-compliance-resweep.
  CLI `arggon create task friction-trigger-compliance-resweep` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators

## Context

Requested work: Second compliance sweep of the friction trigger: re-measure NEVER-SEEN vs SEEN-AND-IGNORED with denominators.

## Acceptance

- [x] Numbers with denominators are recorded on this item: checkouts swept, repos swept, per-file triggerPresent and triggerVersion, friction-log records found, adopter-attributable records
- [x] The pre-registered decision rule recorded on task-spike-friction-trigger-compliance is applied and the verdict is recorded as NEVER-SEEN, SEEN-AND-IGNORED or NULL
- [x] The rerunnable sweep commands are recorded on this item or in ArggonManager/docs/labs/telemetry-mining.md
- [x] The two defects the first sweep left unfiled (TEST_NOT_HERMETIC in cli/src/friction.test.ts and the DOCTOR_ one) are each confirmed already filed or fixed, or filed as bugs under story methodology-evidence-loop
- [x] If the verdict is NULL or NEVER-SEEN, a decide: brief for decision d1 is written on this item: retire the prose trigger from the generated agent files versus install a machine producer into the local friction log, with 2-3 options, consequences, a recommendation, the strongest argument against it, and a default with an absolute date

## Notes

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s4) and risk triage at claim.

Goal: replicate the method of `task-spike-friction-trigger-compliance` and apply its pre-registered decision rule, read-only across the machine. The sweep is run by a read-only worker; the lead posts the numbers, the verdict and the sweep commands on this item.

Method: per-file `triggerPresent` and `triggerVersion` across checkouts, friction logs under the current user and any `ARGGON_STATE_DIR` or `XDG_STATE_HOME` override, a `git log --all --grep` and `-S "arggon friction"` sweep per repo, a tracked-file grep in sibling repos, `arggon doctor --json` per checkout as the first sweep did. No `arggon friction` call inside the sweep except as the first sweep did, counted separately.

Limits to state in the record: the first sweep ran under a different user home, so its per-user state paths and any file it read there may not be readable or may no longer exist.

Risk triage: no risk trigger, T0. The item writes nothing to any repo and prints or stores no secrets.

### 2026-12-20 @arggon-delivery-lead
Second compliance sweep: record. Run by a read-only worker, reviewed and spot-checked by the lead. All numbers measured on 2026-12-20, on this machine, from this user home.

Numbers with denominators
- Checkouts swept: 8 (the primary ArggonManager checkout and its 4 claim worktrees of this wave, 2 ArggonStores checkouts, 1 arggon-cv checkout). Distinct repos: 3. First sweep: 27 checkouts, 16 repos.
- Adopter checkouts observed: 3 (2 ArggonStores without a tracker or seam, 1 arggon-cv with a tracker). Adopter checkouts with a managed agent file that carries the trigger: 0 of 3. The trigger is absent, and in 2 of the 3 there is no managed agent file at all.
- Managed agent files checked: 10 (5 ArggonManager checkouts times `.opencode/agents/arggon-maker.md` and `arggon-delivery-lead.md`). `triggerPresent` 10 of 10, all maintainer files. `triggerVersion` 0.11.0 on 10 of 10; the CLI is 0.12.0, so the committed seam is stale (filed as `bug-ci-seam-drift-gate-red-on-main`).
- `arggon doctor --json`: exit 0 on 8 of 8 checkouts.
- Friction log under the current user: `~/.local/state/arggon/friction.jsonl`, 5 records at sweep time and 6 at review time. Adopter-attributable: 0 of 6. All 6 carry `commandShape: validate`, `harness: unknown`, `narrative: no override`, timestamped 20:02 to 20:12 UTC today, one per `npm test` run of this wave. They are written by `cli/src/friction.test.ts`, which passes `ARGGON_STATE_DIR: ""` (line 147): TEST_NOT_HERMETIC, confirmed live. The file did not exist before this wave.
- Removed October harness logs: 2 files with 133 and 18 records, a different schema, excluded as in the first sweep.
- History: `git log --all --grep 'arggon friction'` 7 commits in ArggonManager and 0 elsewhere; `-S 'arggon friction'` 37 and 0; tracked-file `git grep` 51 to 52 files in ArggonManager and 0 elsewhere.
- Lead spot-checks: `rg -l arggon:friction-trigger` over the 5 ArggonManager checkouts' `.opencode/agents` gives 10 files; no other project under `/mnt/datos/Projects` matches; `git -C arggon-cv grep -l "arggon friction" HEAD` gives 0.

Verdict (acceptance row 2)
Primary criterion, as registered in the first sweep at commit `cf2a88bc`: NULL, with 0 adopter-attributable records over 3 observed adopter checkouts. Classification: NEVER-SEEN, because the trigger is present in 0 adopter seam files. By the registered rule (NULL and trigger never seen) the outcome is NOT-YET-MEASURABLE: deferred, to be re-measured after an adopter's next `arggon init`. This is the first sweep's verdict again, on a smaller population.

Limits
The first sweep ran under a different user home. Its machine salt, log, transcripts and 200-record attribution are gone and cannot be re-verified from this account. Its 27 checkouts and 16 repos, 15 of them adopters, are not visible here; this sweep observes 3 adopter checkouts and 1 adopter repo with a tracker. The smaller population cannot move a NULL, because NULL needs zero records and this sweep observed zero on its own. Adopters on other machines or homes are unobserved. `triggerPresent` could not be evaluated inside arggon-cv because it has no managed agent file.

Defects the first sweep left unfiled (acceptance row 4): both confirmed not filed and not fixed, both filed today: `bug-friction-test-writes-real-friction-log` and `bug-doctor-missing-docs-unnamed`.

Rerunnable commands (acceptance row 3)
```sh
# 1. Checkouts that carry a tracker
find /mnt/datos/Projects /home/arggondev/Projects \( -name node_modules -o -name .git \) -prune -o -name .convention.yml \( -path '*/ArggonManager/*' -o -path '*/tasks/*' \) -print 2>/dev/null | sed 's#/[^/]*/\.convention\.yml$##'
# 2. Doctor per checkout, read-only, from the source checkout's CLI
for d in <step 1>; do (cd "$d" && <ArggonManager>/node_modules/.bin/tsx <ArggonManager>/cli/src/cli.ts doctor --json > "doctor-$(basename "$d").json"); done
# 3. Trigger presence and version in the managed agent files
for d in <step 1>; do for f in "$d"/.opencode/agents/arggon-maker.md "$d"/.opencode/agents/arggon-delivery-lead.md; do [ -f "$f" ] && printf '%s %s\n' "$f" "$(grep -o 'arggon:friction-trigger begin triggerVersion=[0-9.]*' "$f")"; done; done
# 4. Friction log under the current user; honour ARGGON_STATE_DIR and XDG_STATE_HOME overrides
wc -l ~/.local/state/arggon/friction.jsonl; jq -c '{ts,commandShape,reporterId}' ~/.local/state/arggon/friction.jsonl
# 5. History per repo
for d in <repos>; do echo "$d"; git -C "$d" log --all --oneline --grep='arggon friction' | wc -l; git -C "$d" log --all --oneline -S 'arggon friction' | wc -l; git -C "$d" grep -l 'arggon friction' HEAD 2>/dev/null | wc -l; done
# 6. The two defects
rg -n 'ARGGON_STATE_DIR: ""' <ArggonManager>/cli/src/friction.test.ts; rg -n 'missing\+\+' <ArggonManager>/cli/src/doctor.ts
```
Attribution of a `reporterId` to a repo follows the kernel's own derivation; the first sweep's item records the formula and its script.

Decision d1 is requested in the next comment, because the verdict is NULL and the trigger was never seen.

### 2026-12-20 @arggon-delivery-lead
decide: d1, the friction trigger (ADR 0024)

**The question.** Should the generated agent files keep telling agents to record friction with `arggon friction` (the prose trigger), should the CLI write those records itself (a machine producer), or should nothing change?

**Why it matters.** The friction channel exists to learn what is hard for adopters' agents. Two sweeps 65 days apart found zero adopter-attributable records and zero adopter agent files carrying the trigger, so today the channel teaches nothing. The prose costs bytes in two role files every adopter regenerates, and the only producer observed is a test that writes fake records into the real log.

**The options.**
- A. Retire the prose trigger from the templates and the generated agent files. Consequence: two role files get smaller and stop drifting; the explicit-observation path disappears and the prefilled report link stays the only channel.
- B. Keep the prose and add a machine producer: kernel refusals and eval failures append one redacted record each to the local friction log, with the existing opt-out and a per-session dedup. Consequence: structured counts of what refuses, without depending on anyone following prose. Its honest cost is capture code in the write path and a volume review before it ships.
- C. Status quo. Consequence: no change; the question stays unanswered until an adopter re-runs `arggon init` and a third sweep reads the result.

**The recommendation.** B, started only after `bug-friction-test-writes-real-friction-log` is fixed. The one time records were captured by a machine, the October harness experiment with 133 records, it found the two most common refusals within days, and Wave 1 is naming the remedy for those two now. The prose found nothing in 65 days.

**The strongest argument against.** The log is local to each adopter's machine and nothing flows back unless a person sends it, so a producer automates record creation but not record flow. The bottleneck may be reporting, not capture, and B adds capture code to every adopter for a signal with no named reader.

**The default.** If no answer arrives by 2027-01-03, nothing changes: the trigger stays, no producer is built, and the question reopens only on new evidence, a first adopter-attributable record or a third sweep. The lead will not start A or B without a `decided:` comment.

### 2026-12-20 @arggon-delivery-lead
verdict: approve (tracker-only close-out; the sweep record is complete)
reviewed: 6ff8eb9f5
- read: the sweep report, the lead's own spot-checks (trigger marker in 10 maintainer files, arggon-cv history 0, friction log 6 records and all six test noise), and the first sweep's registered rule at `cf2a88bc`
- the five live acceptance rows are ticked on the item branch at `6ff8eb9f5`; `arggon validate` exit 0 there
- no source file changes: the item's pull request carries the claim commit and the tick commit only
- nothing executed beyond read-only commands; nothing left unverified inside this machine and user home; adopters elsewhere are unobserved, as the record says

### 2026-12-21 @arggon-delivery-lead
Impact class: not applicable. PR #891 is tracker-only: the claim commit and the acceptance ticks.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: B: keep the prose trigger and add a machine producer, started only after `bug-friction-test-writes-real-friction-log` is fixed (product owner, in session 2026-12-21; the owner's words: "Acepto B", quoting the recommendation's "B, después de arreglar el bug del test").
Reason on record: the prose trigger produced zero adopter-attributable records in 65 days, while the one machine capture, the October harness, named the two most common refusals within days.
Scope: the brief's option B stands as written, one redacted record per kernel refusal and per eval failure with the existing opt-out and a per-session dedup, and the volume review written before the merge. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does; the work is `task-friction-machine-producer` and its first step is that bug fix.
