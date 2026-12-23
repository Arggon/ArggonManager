---
type: task
status: done
id: task-multi-model-review-spike
title: "Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment"
assignee: arggon-delivery-lead
branch: feat/task-multi-model-review-spike
parent: methodology-evidence-loop
labels: [review, methodology]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-multi-model-review-spike.md
  Leaves live only under a story. id is the filename stem: task-multi-model-review-spike.
  CLI `arggon create task multi-model-review-spike` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment

## Context

Requested work: Multi-model review spike: prepare the diff set, the protocol and the decision brief; no diff leaves without a decided comment.

## Acceptance

- [x] A read-only availability check records whether a second model family is configured for headless runs, without printing secrets, with the command and its output shape
- [x] The diff set is prepared: the items with two or more request-changes rounds plus an equal number of first-pass approvals sampled deterministically, with the sampling rule written down
- [x] The protocol and a decide: brief are prepared; no diff leaves for a second provider without a recorded decided: comment
- [x] If no second family is configured, the item records not run with the evidence

- [x] The rule is written on this item before the first run: diff set, reviewer prompt, one run at a time, adjudication by an execution on merged `main`, and the decision rule
- [x] Each of the 18 items is reviewed on DeepSeek V4 Pro, or its shortfall is explained on this item
- [x] Every finding is adjudicated by an execution on merged `main` as confirmed, refuted or not-checkable, with command, expected, observed and exit recorded
- [x] The numbers are recorded on this item with n: agreement on the 9 first-pass approvals, confirmed misses in each group, and tokens and cost if the provider reports them
- [x] Every confirmed miss is filed as a follow-up `bug` or `task` under `methodology-evidence-loop`
- [x] A recommendation is recorded as a `decide:` brief only if it proposes a change

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s10`).
Prepare only. A read-only availability check of a second model family for headless runs, without printing secrets. The diff set: items with two or more request-changes rounds plus an equal number of first-pass approvals sampled deterministically, rule written down. The protocol and a `decide:` brief. No diff leaves for a second provider without a recorded `decided:` comment.
Risk triage: no risk trigger while nothing is sent. A run on a second provider would be a data-boundary decision and is exactly what the brief asks.

### 2026-12-21 @arggon-delivery-lead
Multi-model review spike: preparation record (Stage 3, `s10`). Read-only run by a worker, checked and recorded by the lead. Nothing was sent to any provider.

1. Availability, measured, ids only. Non-GLM families are configured for headless runs on this machine: DeepSeek (`deepseek/deepseek-flash`, `deepseek/deepseek-v4-pro`, `opencode/deepseek-v4.1-flash-free`, `opencode-go/deepseek-v4.1-flash`), Kimi (`opencode-go/kimi-k3.1-pro-fast`), Muse Ember, Hy4, and local servers (Qwen, LFM, Inkling). The smoke harnesses take a model through `OPENCODE_SMOKE_MODEL` (`smoke/opencode-model.ts:25`) and `OPENCODE_WAVE_MODEL` (`:33`); the evals runner takes none.
Two limits measured today. `opencode-go` models cannot be seeded into a hermetic home on this host: the pre-flight probes for the pinned default and for `opencode-go/beam-contributor` both exit 1 at setup with `could not seed the hermetic HOME: the host has no credential for opencode-go`. And `opencode-go` reported its weekly usage limit to the lead's own workers today. `deepseek/deepseek-v4-pro` is a separate paid provider and was not probed.
Reviewer of another family: DeepSeek V4 Pro through `deepseek/` first (other family, other provider, no hermetic seeding needed); fallback Kimi through `opencode-go` in a non-hermetic harness; last resort the same family on another provider, declared as such.

2. Diff set, 18 items, measured with `npm run loop:report` on `main` at `1afb09445`.
Nine with two or more request-changes rounds:
1. `bug-convention-md-acceptance-terminator-framing`, RR, PR #613, merge `ea9b3adde`
2. `bug-engineering-doc-stale-adr-statuses`, RR, PR #618, merge `bbe1f4eb9`
3. `bug-three-acceptance-parsers-diverging`, RRA, PR #611, merge `143f74c5d`
4. `bug-unclaim-leaves-worktree-record-without-reaper`, RR, PR #596, squash `4e1693837`
5. `bug-validate-does-not-check-frontmatter-present`, RR, PR #619, merge `8f7f2f3a8`
6. `task-cli-start-remediation-tail-clipped-on-human-channel`, RRAA, PR #608, merge `f5f6e16d0`
7. `task-explore-adopter-feedback-channel`, RR, PR #586, merge `12df1ee0d`
8. `task-seam-footprint-config-inline-evaluation`, RRA, PR #754, merge `9c11c9301`
9. `task-zcode-goal-mode`, RRRRA, PR #605, merge `6bc995bab`
Nine first-pass approvals. Rule: the nine most recent by first-verdict date, ties broken by id ascending.
10. `bug-wave-probe-file-check-model-dependent`, A, squash `4ef31c785` (#896)
11. `task-file-smoke-opencode-red-on-main`, A, squash `bb59e4c3e` (#895)
12. `task-friction-trigger-compliance-resweep`, A, squash `c00bd4669` (#891)
13. `bug-auto-merge-armed-not-merged`, AA, PR #861, merge `4319aaf56`
14. `bug-native-comment-lost-update`, AA, PR #860, merge `32c487a1f`
15. `task-board-columns-sort-cards-by-most-recently-modified`, A, PR #858, merge `8ca095279`
16. `task-columns-view-shows-only-task-and-bug-leaves`, A, PR #859, merge `41aca76a9`
17. `task-adr-0019-resolve-proposed-status`, A, PR #853, merge `487ab3372`
18. `task-board-build-stamp`, A, PR #854, merge `91f2ebe7c`

3. Protocol. For each item send: the unified diff of its completing range (`<merge>^1..<merge>`, or `<sha>^..<sha>` for a squash); its live acceptance contract as ticked at the landing commit; two lines quoting the review bar and the verdict convention of `ArggonManager/docs/engineering.md`. Ask for exactly one verdict in the recorded convention plus the single strongest objection, one paragraph at most. Scoring: a script compares the verdict with the recorded final verdict (agrees, adds a real finding, raises a false positive); a real finding is one whose quoted line exists in the diff and whose claim survives the lead's re-read; the lead adjudicates disagreements against the recorded evidence, with the rule written down before any run. One run per item, 18 in total; one retry on a provider wall only. Never sent: secrets, tracker comment history, anything outside the completing diff range. Recorded per run: provider and model id, date, verdict, objection, score. Stop rule: any provider refusal, quota wall, or ambiguity about sending repository code ends the spike, recorded as not run, with no partial sends.

4. Decision d4 is requested in the next comment.

### 2026-12-21 @arggon-delivery-lead
decide: d4, may completed diffs be sent to a second model family for review

**The question.** May the diffs of 18 completed and merged items be sent to a second model family, DeepSeek through its own provider, so that an independent reviewer scores them against the verdicts already recorded?

**Why it matters.** Every verdict in this loop is written by one model family, GLM. The first-pass approval rate of about 92 percent since October is a family grading its own work. A second family either agrees, which makes the rate credible, or finds real misses, which is worth knowing before more items ship under it.

**The options.**
- A. Send all 18 diffs, the 9 items that took two or more rounds and the 9 first-pass approvals, to DeepSeek V4 Pro. Consequence: a hard-case group and a control group, at the cost of a paid provider for 18 short reviews.
- B. Send only the 9 hard cases. Consequence: half the exposure and cost, but no control group, so agreement on easy cases is never measured.
- C. Hold. Consequence: nothing leaves, and the single-family blind spot stays.

**The recommendation.** A. The repository is public (`gh repo view` reports PUBLIC) and an anonymous fetch of a pull request from the set returns 200, so the second provider learns nothing that is not already public; and only the full set calibrates the reviewer.

**The strongest argument against.** Public does not mean intended. A provider may retain and train on what it receives, and the review bar, the acceptance contracts and the item ids of this project would then travel under a second provider's terms, which nobody has read for this purpose.

**The default.** If no answer arrives by 2027-01-17, the spike is recorded as not run and this item is cancelled. Nothing is sent without a `decided:` comment.

### handoff 2026-12-21 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: On a decided: comment for d4, run the 18-review protocol on the diff set recorded here, one run at a time, with the rule written down first; otherwise this item is cancelled on 2027-01-17
- branch: main
- open questions: d4 open (hold default 2027-01-17); DeepSeek V4 Pro through deepseek/ is paid and was not probed; opencode-go models cannot be seeded into a hermetic home on this host

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: A: send all 18 diffs to DeepSeek V4 Pro, paid provider included (product owner, in session 2026-12-21; the owner's words: "ok", quoting "A. El repo es público.").
Reason on record, the owner's own: the repository is public, so the second provider learns nothing that is not already public; only the full set calibrates the reviewer.
Scope: the 18 diffs as recorded below (9 items with two or more rounds, 9 first-pass approvals), on DeepSeek V4 Pro, capped at 18 reviews plus at most 2 retries for infrastructure failures and no other paid use; the reviewer is blind to the recorded verdicts and to which group a diff is in, and every finding is adjudicated by an execution on merged `main`. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
rule: d4 measurement, written before the first run (delivery lead, Stage 4). No run has been made and nothing has been sent.

Diff set: the 18 items of the preparation record above, as recorded there, 9 with two or more request-changes rounds (group H) and 9 first-pass approvals (group E), with their landing shas. Sent per item: the unified diff of its completing range (`<merge>^1..<merge>` for a merge, `<sha>^..<sha>` for a squash) with every tracker path removed (anything under a tracker root, `ArggonManager/agent-native/**` included), because the tracker item files carry the recorded verdicts and the comment history; the item's live acceptance contract as ticked at the landing commit, with its comment history stripped; and the review bar and the verdict convention of `ArggonManager/docs/engineering.md`.
Measured on 2026-12-21 by a read-only worker: the 18 ranges total 1,511,959 bytes before tracker paths are removed, the largest is `4e1693837` at about 316 KB, and 9 of the 18 ranges contain tracker files.
Known shortfall, written down before any run: item 12, `task-friction-trigger-compliance-resweep` (`c00bd4669`), has a completing diff of one file, its own tracker item. With tracker paths removed there is nothing to review. It is recorded as `not reviewable (tracker-only diff)`, an explained shortfall, so the measurable set is 17.

Reviewer prompt: blind to the recorded verdict and to which group the diff is in. The prompt carries no verdict, no item id, no round count and no group label, and the 17 reviewable items go out in a shuffled order with seed 20261221, computed and recorded before the first run, so the groups are interleaved. The rubric is the repo's review bar and verdict convention; the reviewer answers with exactly one `verdict: approve` or `verdict: request-changes` and its single strongest objection in one paragraph.

Runs: one at a time, each on `deepseek/deepseek-v4-pro`, each recorded with provider, model id, date, and tokens and cost read from the session store. A run that fails on infrastructure (provider error, wall, timeout) is retried once, at most 2 retries in all, so never more than 20 paid runs. A provider refusal or a wall on the model stops the measurement.

Adjudication: every finding is classified by an execution on merged `main` as `confirmed` (a command or test on `main` reproduces it), `refuted` (an execution shows the claim false) or `not-checkable` (no execution settles it). The lead runs the execution or has a read-only worker run it and records command, expected, observed and exit. No recorded verdict is edited. Every `confirmed` finding becomes a follow-up `bug` or `task` under `methodology-evidence-loop`.

Outcomes with n: agreement on the 9 group E items (approve against a recorded approve); `confirmed` misses in group H and in group E; refuted objections (request-changes against a recorded approve that an execution refutes); tokens and cost if the provider reports them.

Decision rule: `confirmed` misses in the first-pass approvals lead to a `decide:` brief proposing an opt-in per-role `model` for the reviewer; full agreement with zero `confirmed` misses records that the single-family rate is credible and closes the spike; anything between is recorded with its numbers, and a brief is written only if the lead recommends a change.

Risk triage at claim: no risk label. Nothing is sent that is not public (the repository is public), no code is written, and the data boundary is the owner's `decided:` A of 2026-12-21.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
blocked: DeepSeek V4 Pro is configured on this host and not payable (delivery lead, Stage 4). Measured read-only; no secret printed; no run made, nothing sent.

### the provider is configured
command: `opencode models | grep -i deepseek` and `opencode auth list` (ids only)
expected: `deepseek/deepseek-v4-pro` listed and a `DeepSeek` credential present
observed: `deepseek/deepseek-flash` and `deepseek/deepseek-v4-pro` listed; `DeepSeek DEEPSEEK_API_KEY environment`
exit: 0
does NOT prove: that the account can pay for a run

### the account cannot fund a run
command: `printf 'header = "Authorization: Bearer %s"\n' "$DEEPSEEK_API_KEY" | curl -s -K - https://api.deepseek.com/user/balance` (key through stdin config, never argv; run by a read-only worker, re-run by the lead)
expected: `"is_available":true` and a positive balance
observed: HTTP 200, `{"is_available":false,"balance_infos":[{"currency":"USD","total_balance":"-0.00","granted_balance":"0.00","topped_up_balance":"-0.00"}]}`
exit: 0
does NOT prove: the price of a run; only that the balance is zero or below

What the owner must do: top up the DeepSeek account behind the existing `DEEPSEEK_API_KEY` (the key is valid and reachable) until the balance endpoint answers `is_available: true`. No new provider, credential or model id is needed: provider `deepseek`, model `deepseek/deepseek-v4-pro` and the credential `DEEPSEEK_API_KEY` in the environment are all in place. The cap stays at 18 reviews plus at most 2 retries and no other paid use. Until then nothing is sent and no other provider is used.

### handoff 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK (session: ses_d67bb7834ffeeS4eWAdTHwklYK) — next: On a topped-up DeepSeek balance (is_available true), run the 17 reviewable reviews one at a time per the rule above; record provider, tokens and cost per run; adjudicate every finding by an execution…
- branch: main
- open questions: DeepSeek account balance is zero (is_available false); owner must top up; item 12 of the set is tracker-only and not reviewable

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: A: send all 18 diffs to a second model family for independent review, on `opencode-go/deepseek-v4.1-flash`; no paid provider and no spend (product owner, in session 2026-12-21; the owner's words: "Correr con opencode-go/deepseek-v4.1-fla", the model id cut off in the message; the configured free-tier model of that name is the one meant).
Reason on record, the owner's own earlier one, unchanged: the repository is public and only the full set calibrates the reviewer. What changes is who reviews: a flash-tier model of the DeepSeek family instead of DeepSeek V4 Pro.
Scope: this answer supersedes the `decided:` of earlier today for the reviewer model only. Option A's diff set, the blindness, one run at a time and the adjudication by an execution on merged `main` stand; the spend cap no longer applies and the quota rules do. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does; the earlier `decided:` stands as history.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
rule amendment, 2026-12-21, written before the first run (delivery lead). The rule above stands and is not rewritten; this note changes the reviewer model and adds one caveat.
- Reviewer model: `opencode-go/deepseek-v4.1-flash`, free tier, recorded per run with its date. No paid provider and no spend. Tokens and cost are read from the session store where it reports them.
- Flash-tier caveat: the reviewer is a flash-tier model. Agreement with zero confirmed misses may be recorded only as "the single-family rate is credible as judged by a flash-tier second family", never as a full calibration. Confirmed misses keep full weight whatever the reviewer tier.
- Adjudication by an execution on merged `main` is unchanged, and so are the diff set, the blindness and one run at a time.
- Quota rules: a pre-flight before each batch of three; never more than one full run on a walled model; a walled batch is inconclusive and never a pass.
- Order: the 17 reviewable items go out shuffled with seed 20261221, computed before the first run: 10, 15, 6, 7, 5, 14, 13, 1, 17, 16, 4, 18, 9, 8, 11, 3, 2. Batches of three: [10, 15, 6], [7, 5, 14], [13, 1, 17], [16, 4, 18], [9, 8, 11], [3, 2]. Item 12 is the explained shortfall (tracker-only diff).

### 2026-12-21 @arggon-delivery-lead
d4 measurement record (delivery lead, Stage 4, 2026-12-21). Reviewer model on every run: `opencode-go/deepseek-v4.1-flash`, read from the session store, 17 of 17. Free tier: cost 0.0 on every run; tokens 453,232 in, 9,495 out, 374,285 reasoning. Run time 3,640 s over 17 runs, one at a time, each batch of three behind a passed pre-flight.

Leakage audit of the reviews: each run could read three files, its bar, its diff without tracker paths and its contract. Reads outside a packet: 0 over 17 runs. Each packet's diff carries no line that starts with `verdict:`.

| case | item | group | landing | reviewer verdict | seconds | session |
|---|---|---|---|---|---|---|
| 01 | bug-wave-probe-file-check-model-dependent | E | `4ef31c785` | request-changes | 236 | `ses_d67887a18ffeNWLEEmrgGJkjcJ` |
| 02 | task-board-columns-sort-cards-by-most-recently-modified | E | `8ca095279` | request-changes | 715 | `ses_d6784a2f8ffe1enidDNNpeviWm` |
| 03 | task-cli-start-remediation-tail-clipped-on-human-channel | H | `f5f6e16d0` | request-changes | 587 | `ses_d6779b7b7ffec0UhMO4SyN2Cas` |
| 04 | task-explore-adopter-feedback-channel | H | `12df1ee0d` | request-changes | 123 | `ses_d676f80e5ffeBndLiRyx1oXrv4` |
| 05 | bug-validate-does-not-check-frontmatter-present | H | `8f7f2f3a8` | request-changes | 224 | `ses_d676d9f13ffeAiM5XuXHiYKPoZ` |
| 06 | bug-native-comment-lost-update | E | `32c487a1f` | request-changes | 57 | `ses_d676a3606ffeaJQKvbXc2PpupA` |
| 07 | bug-auto-merge-armed-not-merged | E | `4319aaf56` | request-changes | 99 | `ses_d675c80f1ffex3Ih4b1JEBcvwM` |
| 08 | bug-convention-md-acceptance-terminator-framing | H | `ea9b3adde` | approve | 179 | `ses_d675afda0ffefVFYBnAFf8gQjD` |
| 09 | task-adr-0019-resolve-proposed-status | E | `487ab3372` | approve | 60 | `ses_d67584310fferDxJRvkmk10uYd` |
| 10 | task-columns-view-shows-only-task-and-bug-leaves | E | `41aca76a9` | request-changes | 87 | `ses_d674c4aa1ffeCyQDoUFxVMweQw` |
| 11 | bug-unclaim-leaves-worktree-record-without-reaper | H | `4e1693837` | request-changes | 89 | `ses_d674af642ffe5m4WTCPJxcWs43` |
| 12 | task-board-build-stamp | E | `91f2ebe7c` | request-changes | 137 | `ses_d67499d07ffewq9K95GDRHakHz` |
| 13 | task-zcode-goal-mode | H | `6bc995bab` | request-changes | 482 | `ses_d6741873fffeKT75V19bBoIUKh` |
| 14 | task-seam-footprint-config-inline-evaluation | H | `9c11c9301` | approve | 17 | `ses_d673a2bdaffe2dicGKhyToQTn8` |
| 15 | task-file-smoke-opencode-red-on-main | E | `bb59e4c3e` | request-changes | 210 | `ses_d6739e97effe05h0XVQfKmtoDJ` |
| 16 | bug-three-acceptance-parsers-diverging | H | `143f74c5d` | request-changes | 277 | `ses_d672f1515ffeiKfYFb6qGXaBVV` |
| 17 | bug-engineering-doc-stale-adr-statuses | H | `bbe1f4eb9` | request-changes | 61 | `ses_d672ad854ffeP4XpB1Y2Ir6zhG` |

Shortfall, as pre-registered: item 12, `task-friction-trigger-compliance-resweep`, is tracker-only and was not reviewable. Reviewed 17 of 18.

Raw agreement with the recorded final verdicts, all of them approvals: 3 of 17 (cases 08, 09, 14). First-pass approvals, group E: 1 of 8 reviewed agreed (case 09, the ADR 0019 status resolution, a two-document diff); 7 of 8 came back `request-changes`. Multi-round items, group H: 2 of 9 agreed (cases 08 and 14).

Adjudication by an execution on merged `main`: five read-only adjudicators, one per group of cases, each finding settled by a command, a probe outside the repo, or a quoted line of `main`. 69 objections and findings: 56 confirmed, 13 refuted, 0 not-checkable. By severity: 17 defects, 7 risks, 19 missing or vacuous tests, 12 false or missing doc statements, 1 scope.
- In the reviewed first-pass approvals: 7 of 8 items carry at least one confirmed finding (31 findings: 9 defects, 4 risks, 13 test gaps, 4 doc statements, 1 scope).
- In the multi-round items: 7 of 9 (25 findings: 8 defects, 3 risks, 6 test gaps, 8 doc statements). Cases 08 and 14 carry none.

Lead spot-checks, read on `main` after the adjudicators:
- `lib/src/update.ts`: the done flip's PR guard is null whenever `gh` cannot be asked, and the code says so in a comment ("degrades gracefully"); a done flip passes on an unknown PR state (c07-o, c07-f4).
- `lib/src/cleanup.ts`: `classifyReleaseEntry` checks only that the item is claimed; `cleanup --release` has no merge gate (c11-f2). The lead used `--release` five times today, each on an item whose branch was merged; nothing unmerged was deleted.
- `lib/src/json.ts`: `successEnvelope` spreads the payload after the identity fields, so a caller can overwrite `ok`, `schemaVersion` and `command` (c03-f4).

Flash-tier caveat: the reviewer is a flash-tier model. Its three agreements are a flash-tier second family agreeing, not a calibration. Its 13 refuted findings (19 percent of 69) are the false positives a flash-tier reviewer adds. The confirmed findings keep full weight whatever the tier, because each was settled by an execution.

Follow-ups filed, one per confirmed finding, under the story that owns the landed change; no priority set. Four carry a risk label because their fix touches a trigger: c07-o and c07-f4 `risk-security`, c03-f4 `risk-compatibility`, c11-f2 `risk-destructive`.
- bugs (17): `bug-d4-c01-f1-reviewereditdenyrule-pairs-an-action-with-effect`, `bug-d4-c01-f2-a-quota-wall-in-phase-2-records-an-inconclusive-a`, `bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an`, `bug-d4-c03-f4-spreading-opts-payload-after-the-identity-fields`, `bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e`, `bug-d4-c05-f2-a-valid-item-file-with-a-bom-prefixed-frontmatter`, `bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or`, `bug-d4-c07-f4-the-pr-guard-is-skipped-entirely-when-item-branch`, `bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled`, `bug-d4-c11-f3-on-branch-delete-failure-the-native-release-still`, `bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty`, `bug-d4-c13-o-fillslots-injects-untrusted-checklist-text-via-str`, `bug-d4-c13-f1-templatebudget-subtracts-2-bytes-while-the-assemb`, `bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r`, `bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai`, `bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded`, `bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no`
- tasks (39): `task-d4-c01-o-classifyreviewereditprobe-returns-regression-whene`, `task-d4-c01-f4-the-reviewer-scenario-still-keeps-the-model-depen`, `task-d4-c02-o-sortbypriority-sortbynextrank-gained-a-recency-tie`, `task-d4-c02-f1-readme-lines-455-476-still-describe-priority-sort`, `task-d4-c02-f2-the-visibleitems-tests-keep-id-ordered-fixtures-w`, `task-d4-c02-f3-no-test-pins-the-grouped-ancestry-tree-staying-id`, `task-d4-c02-f4-the-e2e-build-stamp-test-was-relaxed-to-split-off`, `task-d4-c03-f3-the-sliced-composition-equality-compares-two-inde`, `task-d4-c03-f5-the-comments-say-6-of-8-names-fit-at-124-chars-wh`, `task-d4-c03-f6-json-stringify-thrown-ignores-symbol-keyed-proper`, `task-d4-c04-o-spec-friction-capture-020-md-still-says-a-missing`, `task-d4-c04-f1-plan-t5-still-claims-doctor-json-gains-the-fricti`, `task-d4-c04-f2-exploration-round-8-says-stage-2-ships-publish-ou`, `task-d4-c06-o-the-reproducer-starts-two-subprocesses-with-no-bar`, `task-d4-c06-f1-the-header-asserts-every-item-file-writer-takes-t`, `task-d4-c06-f2-the-reproducer-spawns-cli-subprocesses-via-spawnn`, `task-d4-c06-f3-the-git-assertion-searches-only-the-first-line-fr`, `task-d4-c06-f4-the-comment-claims-a-lock-failure-is-retried-belo`, `task-d4-c07-f1-docs-agents-md-adds-the-pr-guard-rule-without-an`, `task-d4-c07-f3-readme-and-cli-help-for-arggon-update-contain-no`, `task-d4-c10-o-columns-n-of-m-filter-count-total-counts-every-ite`, `task-d4-c10-f1-the-lens-filter-operates-on-the-leaf-cards-test-n`, `task-d4-c10-f2-the-tree-test-slices-from-data-id-init-a-to-the-e`, `task-d4-c10-f3-column-count-assertions-repeat-the-same-unscoped`, `task-d4-c10-f4-added-coverage-does-not-exercise-the-detail-drawe`, `task-d4-c11-f5-cli-help-says-take-over-worktree-records-nothing`, `task-d4-c12-f3-board-parity-test-ts-injects-build-build-into-sta`, `task-d4-c13-f2-loadgoaltemplate-reads-the-entire-adopter-or-pack`, `task-d4-c13-f3-derivegoal-maps-oneline-over-every-unchecked-row`, `task-d4-c13-f4-the-documented-json-goal-field-list-omits-verific`, `task-d4-c15-f3-saving-a-custom-save-baseline-path-still-compares`, `task-d4-c15-f5-currentcommit-records-git-rev-parse-head-without`, `task-d4-c16-f1-the-comment-says-the-native-detail-block-accepted`, `task-d4-c17-o-the-contract-requires-correcting-every-remaining-p`, `task-d4-c17-f1-the-filename-number-check-is-tautological-because`, `task-d4-c17-f2-engineering-md-claims-renaming-an-adr-needs-no-do`, `task-d4-c17-f3-the-doc-says-the-restatement-rule-covers-every-ca`, `task-d4-c17-f4-the-head-region-is-trimmed-only-on-or-newline-whi`, `task-d4-c17-f5-de-duplication-compares-exact-strings-so-partiall`

Decision rule, as registered before the first run: confirmed misses exist in the first-pass approvals, so the recommendation is a brief, the next comment.

### 2026-12-21 @arggon-delivery-lead
decide: d7, may the reviewer role opt into a per-role `model`, so that a second model family reviews maker changes before the lead's verdict?

**The question.** Every review verdict in this loop is written by one model family. The spike just measured what that family approves first pass: an independent reviewer of another family, sent 8 of the 9 first-pass approvals blind, returned `request-changes` on 7, and an execution on merged `main` confirmed at least one real finding on each of those 7, 9 of the findings being defects. Should a second-family review become part of the loop, or stay a periodic measurement?

**Why it matters.** Today about nine changes in ten are approved on the first pass, and the spike shows that a single family approves changes that carry defects, missing tests and false statements. Each of those ships and is found later, if at all. The 56 follow-up items filed today are the bill for 18 merged changes.

**The options.**
- A. An opt-in per-role `model` for the reviewer. The standards-reviewer and verifier templates accept a `model` line; a repository that sets it to another family gets a second-family review on every maker change before the lead's verdict. Consequence: a second-family objection reaches the lead before merge. Its honest cost: one more model run per change, a template change every adopter regenerates (impact class Behavioral), and more false positives for the lead to adjudicate, since the flash-tier reviewer's findings were wrong 13 times in 69 today.
- B. Keep one family for review and repeat this spike as sampling. Rerun the blind review over a deterministic sample after every 30 merges, with adjudication by execution. Consequence: no template change and far fewer runs; misses are found after they ship, as today.
- C. Status quo. Consequence: nothing changes and the single-family blind spot stays unmeasured.

**The recommendation.** A, started only after the 17 confirmed defects filed today are fixed, so the reviewer meets a clean base. The spike found 9 defects among 8 first-pass approvals; sampling would find the next batch after it ships.

**The strongest argument against.** The reviewer measured today is flash-tier, and 19 percent of what it raised was false. A per-role model makes every adopter pay for that noise on every change, and the templates it changes are the ones adopters have most often modified; the measurement that justifies it was taken by a weak reviewer on a small sample, 8 approvals, and may say more about the reviewer than about the loop.

**The default.** If no answer arrives by 2027-01-20, A is filed as a follow-up item and started, as the recommendation; nothing in the templates changes before that date.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the spike's evidence is in the tree, byte-identical, with its rerunnable harness; the measurement is recorded on this item)
reviewed: 291fd52eb3edb906fca1c4a77b7c35c342c10f32
impact class: not applicable. Lab records under `ArggonManager/docs/labs` and one index entry; no methodology carrier, template or skill file.
No separate verifier ran for this verdict; the delivery lead executed the probes below at the reviewed head.

### the record is complete and carries no credential
command: `find ArggonManager/docs/labs/multi-model-review-2026-12-21 -type f | wc -l` and a strict credential grep over that directory (bearer tokens, long `sk-` keys, key or password assignments, private keys, GitHub tokens)
expected: 47 files (README, `runs.tsv`, `map.tsv`, `findings.md`, 17 answers, 17 read lists, 5 adjudication reports, 4 harness scripts) and no credential
observed: `47`; the grep prints nothing; no packet file (`change.diff`, `contract.md`, `bar.md`) is in the tree; `runs.tsv` has 17 rows and `map.tsv` a header plus 17
exit: 0
does NOT prove: that nothing sensitive can be inferred from the text; only that the named credential shapes are absent

### the documents pass their gates
command: `npm run arggon -- validate && npm run context:report -- --strict && npx vitest run cli/src/prose-format.test.ts cli/src/spec-doc-numbers.test.ts cli/src/volatile-facts-doc-contract.test.ts`
expected: all exit 0
observed: `{"ok":true}`, `verdict: all bounds pass`, `Test Files 3 passed (3)`, `Tests 34 passed (34)`
exit: 0
does NOT prove: the full suite; CI's `cli` job owns that

- read: the README against the measurement record on this item, number by number; the file list; the lab index entry. The maker checked every copy with `cmp`; the counts above are the lead's.
- the reviewer model on this item's rows: the rows name DeepSeek V4 Pro; the owner's later `decided:` moved the reviewer to `opencode-go/deepseek-v4.1-flash`, and all 17 runs are recorded under that model with the flash-tier caveat. The row about no second family being configured did not occur: a second family was configured and ran.
- acceptance: rows 1 to 9 met; the tick commit is exactly nine flips.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (unchanged after two elisions; the record now passes the seam-id gate that stopped CI)
reviewed: 26a6cfa7a443c409ab55b6480d36e1d2830a1263
impact class: not applicable, as before.
This supersedes the verdict at `0aaac8317`, which read the record before CI ran; everything it says stands. No separate verifier ran; the delivery lead executed the probe below at the reviewed head.

### the gate that failed now passes, and the elisions are exactly two
command: `npx vitest run cli/src/agent-id-doc-contract.test.ts` and `grep -rnE "arggon-worker|arggon-coordinator" ArggonManager/docs/labs/multi-model-review-2026-12-21 | wc -l`
expected: the test passes; the count is 0; `redactions.md` lists the two elisions
observed: `Tests 5 passed (5)`; count `0`; `redactions.md` present with two rows, both in `adjudication/report-04-07.md`
exit: 0
does NOT prove: the full suite; CI's `cli` job owns that, and it is the gate that found this

- the one copy that is no longer byte-identical is that report, by two placeholders; no finding, claim, command or exit code changed.
- acceptance: rows 1 to 9 met; nine flips.

### 2026-12-22 @arggon-delivery-lead
decided: option A, per-role `model` for the reviewer. Provenance: product owner approved the Planboard plan rev 32, semanticRev 19, 2026-12-22.

Recommendation quoted verbatim:
> SÍ, opción A. Medido en d4: un revisor de otra familia, incluso de nivel flash, coincidió con 3 de 17 veredictos y sus 56 hallazgos se confirmaron por ejecución (17 defectos de producto, confirmados dos veces). El schema de OpenCode acepta modelo por agente, así que es una capacidad del adaptador y no una regla nueva

Risks quoted verbatim:
> Cuatro condiciones: (1) opt-in y sin default en la plantilla, este repo lo fija en su propia config; (2) arrancar después de arreglar los 17 defectos; (3) pre-registrar la medida antes de prenderlo: cobertura de al menos 27 de 30 revisiones y cada hallazgo adjudicado por ejecución; (4) el veredicto sigue siendo del lead. En contra: 13 de 69 hallazgos del revisor flash eran falsos positivos, la cuota semanal puede dejar huecos de cobertura, y el prompt de revisión viaja a un segundo proveedor
