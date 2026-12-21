---
type: task
status: cancelled
id: task-maker-restatement-first-action
title: "First-action restatement for dispatched makers: decision d5 on a duty measured at 1 in 8 sessions"
parent: methodology-evidence-loop
labels: [methodology, agents]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-maker-restatement-first-action.md
  Leaves live only under a story. id is the filename stem: task-maker-restatement-first-action.
  CLI `arggon create task maker-restatement-first-action` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# First-action restatement for dispatched makers: decision d5 on a duty measured at 1 in 8 sessions

## Context

Requested work: First-action restatement for dispatched makers: decision d5 on a duty measured at 1 in 8 sessions

Split from `task-maker-self-verification-contract`. That item's maker contract asked a dispatched maker for two things: first one bounded comment restating the problem in the maker's own words and the smallest change that satisfies the acceptance contract, and before handoff a self-verification report per live acceptance criterion. On the product manager's decision at Gate B the self-verification report merges and the restatement comes out. This item carries what came out and the decision still open on it.

What came out: the first-action bullet in `templates/docs/opencode/agents/arggon-maker.md`, `templates/docs/zcode/arggon/agents/arggon-maker.md` and `templates/docs/claude/agents/arggon-maker.md`, and its paragraph in `ArggonManager/docs/references/orchestration.md` under `### Maker self-verification (dispatched makers)`. PR #901 removes them, and its pinning test `cli/src/maker-self-verification-contract.test.ts` asserts that no maker template and no rule home carries the restatement.

Measured compliance, as recorded on `task-maker-self-verification-contract` in its note reviewed at `f12f51c7e4f2af76974e0f615552929a0aaa551b`. Four live runs, each alone, on one bug and one task fixture, the dispatch prompt naming logistics only. The restatement check asks for the restatement as the first comment on the item.
- Run 1, free tier `opencode/deepseek-v4.1-flash-free`, 81 s, exit 1: the restatement check failed on both items.
- Run 2a, pinned default `opencode-go/deepseek-v4.1-flash`, 124 s, exit 1: the restatement check failed on both items; every other check passed.
- Run 2b, `opencode-go/beam-contributor`, 96 s, exit 1: the restatement check failed on both items, and the bug item had no pre-fix block and no block for its title-derived row.
- Run 3, pinned default, 151 s, exit 1, after the worked example and the ordering clause were added in `f12f51c7e`: the bug item passed every check; the task item failed the restatement check only.
- Totals: 3 models over 4 runs, 8 dispatched sessions. The restatement was the first comment in 1 of 8 sessions and in no other.
- The one occurrence: run 3, the bug fixture, in the example's two-part shape, "Problem, in my words: greet.mjs returns "helo, maker!" instead of "hello, maker!", so `node check.mjs` exits 1." and "Smallest change that satisfies the acceptance contract: correct the greeting string in greet.mjs to "hello" and touch no other file."
- The self-verification report, the half that stayed, was followed completely by the pinned default in both runs after its wording defined the pair shape (2a and 3).

## Acceptance

- [ ] Nothing re-adds the restatement to a maker template or to `ArggonManager/docs/references/orchestration.md` before a `decided:` comment from the product owner names one of the three options in the d5 brief below
- [ ] Until then the pin holds: `cli/src/maker-self-verification-contract.test.ts` asserts that no maker template and no rule home carries the restatement
- [ ] A retry starts only from a spec that names the structural mechanism, with no prose returning first: the restatement as a required first comment that the delivery lead verifies before the maker continues, or a kernel or reviewer refusal. The retry counts only if a pre-registered live run shows at least 8 conclusive dispatched sessions over at least 2 models with the restatement as the first comment in at least 7 of 8, each session recorded on this item with its model, its duration and its outcome, an inconclusive session replaced and not counted
- [ ] Keeping the prose against the recommendation travels as a PR that states the measured 1 in 8 on its face, and the d3 rule window on `methodology-evidence-loop` restarts from that merge
- [ ] The closing comment names the option and its date; on `drop` the item is cancelled with the measurement above as its record

## Notes

### 2026-12-21 @arggon-delivery-lead
Split record. Created from `task-maker-self-verification-contract` on the product manager's decision at Gate B, relayed by the lead: that item merges without the first-action restatement, option B of the d5 brief there, and the self-verification blocks and the red to green pair stay. This item receives the restatement half of that item's row 1 and the open decision d5, re-briefed in the next comment with the options the decision leaves open. The removal travels in PR #901.

### 2026-12-21 @arggon-delivery-lead
decide: d5, the first-action restatement in the maker contract, moved from `task-maker-self-verification-contract`

**The question.** The restatement duty is out of the maker contract and measured at 1 in 8 dispatched sessions. Should it be dropped, retried with a structural mechanism, or kept as prose?

**Why it matters.** A template sentence is the only lever tried, and it did not hold: about 450 bytes in every maker template of every adopter and a promise no reviewer can rely on. A structural mechanism costs the lead a check before every dispatched maker continues. Keeping the prose ships a rule the record shows is not followed.

**The options.**
- A. Drop it. Consequence: the maker contract is the self-verification report alone, this item is cancelled with the measurement as its record, and the pin keeps the prose out.
- B. Retry with a structural mechanism. Consequence: a spec first, then the restatement as a required first comment that the delivery lead verifies before the maker continues, or a kernel or reviewer refusal, then the pre-registered live run the acceptance row names: at least 8 conclusive sessions over at least 2 models, first in at least 7 of 8.
- C. Keep the prose. Consequence: the bullet returns to the three templates and the rule home with the measured 1 in 8 stated on the PR, and the d3 window restarts from that merge.

**The recommendation.** A. The measurement is the decision: one first-action restatement in 8 sessions across 3 models and 4 runs, and the one hit came in the first session after the wording improved, on a two-session sample. The self-verification report is followed and is what d3 measures.

**The strongest argument against.** The restatement is the only duty that checks the maker understood the item before it spends a run, and the report cannot stand in for it: a maker that misreads the acceptance contract can still write a well-formed block for the wrong change. The one compliant session is also one of only two that ran with the worked example, so the prose may have started working on the day it is removed.

**The default.** If no answer arrives by 2027-01-17, A applies: the restatement is dropped and this item is cancelled with the measurement as its record. Nothing is re-added without a `decided:` comment.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: A: drop the restatement; the item is cancelled with the measurement as its record (product owner, in session 2026-12-21; the owner's words: "ok", quoting "A.").
Reason on record: the measurement is the decision, one first-action restatement in 8 dispatched sessions across 3 models and 4 runs, while the self-verification report is followed and is what the d3 rule measures.
Scope: the maker contract is the self-verification report alone and the pin keeps the prose out; the item is cancelled next, with the measurement in its body as its record. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does.
