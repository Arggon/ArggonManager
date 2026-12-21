---
type: task
status: todo
id: task-maker-self-verification-contract
title: "Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff"
parent: methodology-evidence-loop
labels: [methodology, agents]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-maker-self-verification-contract.md
  Leaves live only under a story. id is the filename stem: task-maker-self-verification-contract.
  CLI `arggon create task maker-self-verification-contract` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff

## Context

Requested work: Maker self-verification contract: a dispatched maker restates the problem first and posts its evidence per criterion before handoff.

## Acceptance

- [ ] The three maker templates (opencode, zcode, claude) tell a dispatched maker to post first one bounded comment restating the problem in its own words and the smallest change that satisfies the acceptance contract, and before handoff a self-verification report in the existing verifier grammar: per live acceptance criterion one block with the criterion heading, command, expected, observed (trimmed to the decisive lines) and exit; items handled inline are untouched
- [ ] For bug items the report carries a red to green pair: the same check failing on the pre-fix state and passing on the new one, stated in the project gate terms
- [ ] The rule home is ArggonManager/docs/references/orchestration.md only; agents.md, engineering.md and convention.md are untouched; agents.md stays at or under 20,480 bytes; npm run context:report -- --strict and npm run workflow:check exit 0
- [ ] One grammar, no second format, no new tool and no new command: the verifier grammar is reused as is, and the reviewer prompt is unchanged unless it must point at the maker report (the PR says which)
- [ ] ADR 0021 section 6 carries a dated amendment note recording the contract change and the ADR text is not rewritten
- [ ] A test pins the new lines of each maker template, and the generated agent files are byte-equal after npm run arggon -- init, npm run skills:sync and npm run workflow:sync
- [ ] Unit and structure gates are green on the PR head: npm test with only the four known local tui failures, npm run lint, npm run lint:structure, npm run test:structure, npm run build, npm run check:plugin
- [ ] Live run, merge blocker: a real dispatched-maker run, alone, on one bug and one task fixture item shows the restatement comment and the self-verification blocks on the item before any verdict; if no model can carry it this row stays unticked and the PR is not merged, with the blocker named live run pending provider quota
- [ ] The PR states its methodology impact class, Behavioral with the ADR 0016 reference

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 2, `s7`).
Goal and contract: the live acceptance rows below. The rule's home is `ArggonManager/docs/references/orchestration.md` only; `agents.md`, `engineering.md` and `convention.md` are not touched, so this item stays file-disjoint from `task-carrier-lint-no-volatile-facts`. The three maker templates under `templates/docs/{opencode,zcode,claude}/agents/`, a dated amendment note on ADR 0021 section 6, a pinning test, and the `arggon init`, `skills:sync` and `workflow:sync` refresh belong to this item.
Row 8, the live run, is a merge blocker. It is never replaced by unit evidence. If the pre-flight finds no model that can carry it, the row stays unticked, the verdict names the blocker "live run pending provider quota", the PR is not merged and the item is parked.
Measurement: the re-registered d3 rule on the story, over the first 30 items whose first verdict is dated after this item merges.
Risk triage: no risk trigger, T0. Templates and one reference change; no permission, schema, CI or dependency change.

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the build; the merge is blocked on the live run, row 8)
reviewed: c1177fcb4adb452aad780acb1d675aca08da03d7
- read: the three maker templates' added text, the rule in `ArggonManager/docs/references/orchestration.md` under `### Maker self-verification (dispatched makers)`, the ADR 0021 section 6 amendment note, `cli/src/maker-self-verification-contract.test.ts`, `smoke/opencode-maker-contract.ts` and its test, PR #901.
- the contract says what rows 1 and 2 ask: first one bounded comment restating the problem and the smallest change; before handoff one comment with, per live criterion, a block of criterion heading, command, expected, observed and exit; on a bug item the red to green pair with the same check; one grammar, no second format, no new tool, no new command. Inline (trivial) items are untouched.
- file boundary held: `agents.md`, `engineering.md` and `convention.md` have zero diff; `agents.md` is 20,462 bytes; the rule lives in `references/orchestration.md` only; the reviewer and verifier templates are unchanged, so row 4 holds without amendment.
- templates grew by 760, 760 and 758 bytes (opencode, zcode, claude). Each carries both halves of the rule; the pinning test pins them per template, plus the generated copy, the rule's home and the ADR note.
- the harness reads the item through the kernel's own readers (`liveAcceptanceCriteria`, `tryLoadItem`, `COMMENT_HEADING`, `parseVerdicts`), never a second grammar. Its verdict logic is pure and tested (15 tests): the report in the first comment fails the restatement check; a block without its exit value is incomplete; a heading that names no live criterion does not satisfy it; a bug without the red to green pair fails; a run with no verdict is a vacuous ok, stated as such; a verdict after the maker's comments fails. Exit codes 0, 1 and 2 as in the wave harness; a provider wall is inconclusive.
- lead re-runs at the reviewed head: both test files exit 0 (21 tests); `npm run lint`, `lint:structure`, `test:structure`, `workflow:check`, `check:plugin` exit 0; `npm run context:report -- --strict` reports all bounds pass.
- maker run: `npm test` exit 1 with only the 4 pre-existing `cli/src/tui.test.ts` failures, 3858 passed. The maker noted that its own echo of the exit code had measured a pipe; the vitest summary is the record.
- two review rounds on text: the rule paragraph first carried its own ISO date, which the carrier lint of `task-carrier-lint-no-volatile-facts` would have flagged on `main`; the date now lives only in the exempt ADR note. The lead's own fix wording then duplicated the item id; corrected in `c1177fcb4`.
- impact class: Behavioral (ADR 0016), stated in the PR body. The seam pin needed no change.
- acceptance: rows 1 to 7 and 9 are met and ticked on the branch by a script that ticks only named rows of the live section. Row 8, the live run, is the merge blocker and stays unticked until the run; the PR is not merged before it.
- unverified: the dispatch-session path against a live model; the zcode and claude marketplace copies were checked by grep, not pinned by a test.

### 2026-12-21 @arggon-delivery-lead
verdict: request-changes (merge blocked by row 8: no live run shows the restatement on both items)
reviewed: f12f51c7e4f2af76974e0f615552929a0aaa551b
- the build is approved as recorded above; this verdict is about the merge blocker. Row 8 asks for a live run that shows the restatement comment and the self-verification blocks on both fixture items. Four runs were made, each alone. None shows the restatement on both.
- run 1, free tier `opencode/deepseek-v4.1-flash-free`, 81 s, exit 1, 5 checks failed: no restatement on either item; the pair written as one compound line, `exit: pre-fix 1, post-fix 0`; the title-derived rows uncovered. It also exposed a harness bug (verdicts read the fixture-root copy of an item instead of the claimed worktree copy), fixed in `9ba8a9958` and re-read from the kept artifacts.
- lead's decision after run 1: two wording defects were the lead's own. The pair had no defined shape in a grammar of one exit value per block, and title-derived rows were not addressed. Corrected in `6526b6b6d` in all three templates and the rule paragraph: the pair is two blocks with the same criterion heading, suffixed `(pre-fix)` and `(post-fix)`, each with its own exit; every live row gets a block, title-derived statements included.
- run 2a, pinned default `opencode-go/deepseek-v4.1-flash`, 124 s, exit 1, 2 checks failed: both restatements. Every live row had a block, the pair in the defined shape, the title-derived rows mapped.
- run 2b, `opencode-go/beam-contributor`, 96 s, exit 1, 4 checks failed: both restatements; on the bug item no pre-fix block and no block for the title-derived row.
- lead's decision after 2b: one more iteration, on the maker's own caveat that the restatement is the only duty with no worked example. A two-part example and an ordering clause were added in `f12f51c7e` (+256 bytes per template). Nothing else changed; the dispatch prompt stayed neutral; no check was loosened.
- run 3, pinned default, 151 s, exit 1, 1 check failed. The bug item passed all four checks and restated first in the example's two-part shape: "Problem, in my words: greet.mjs returns "helo, maker!" instead of "hello, maker!", so `node check.mjs` exits 1." and "Smallest change that satisfies the acceptance contract: correct the greeting string in greet.mjs to "hello" and touch no other file." The task item again opened straight with its blocks.
- totals: 3 models over 4 runs, 8 dispatched sessions. The restatement was posted first in 1 of 8 sessions. The self-verification report grammar was followed completely by the pinned default in both runs after the wording defined it (2a and 3), and partially by the other two models.
- decision: row 8 stays unticked and PR #901 is not merged. Blocker, named: live run not green; the first-action restatement is not posted by the dispatched maker in 7 of 8 sessions. The item is parked. The decision is requested in the next comment.

### 2026-12-21 @arggon-delivery-lead
decide: d5, the first-action restatement in the maker contract

**The question.** The maker contract of `task-maker-self-verification-contract` asks a dispatched maker for two things: first a short comment that restates the problem and the smallest change, and before handoff a self-verification report per acceptance criterion. The report is followed; the restatement is not. Should the contract merge as built, merge without the restatement, or stay parked?

**Why it matters.** The report is the part that carries evidence with the change, and it is what the pre-registered d3 rule measures. The restatement exists to catch a misunderstood item before any work is done. A rule that is followed once in eight sessions is cost without effect: about 450 bytes in every maker template of every adopter, and a promise no reviewer can rely on.

**The options.**
- A. Merge as built. Consequence: the report ships now and d3 measures its effect; the restatement ships with a measured compliance of 1 in 8, stated on the record.
- B. Merge without the restatement. Consequence: the report ships; the restatement sentence and its example come out of the three templates; the duty returns only with something that enforces it, for example a reviewer rule that refuses to review an item that has no restatement comment.
- C. Stay parked. Consequence: nothing ships until a model or an enforcement is chosen, and the loop keeps running without self-verification evidence.

**The recommendation.** B. The report is followed by the pinned model as soon as the wording defines it, and it is the lever. A first-action duty with 1 in 8 compliance should not ship as if it held.

**The strongest argument against.** The only compliant session is also one of only two that ran with the worked example, and it was the first item of its run. Two sessions is no sample: compliance may be rising with the example, and B would remove a duty on the day it first worked.

**The default.** If no answer arrives by 2027-01-17, the item stays parked and unchanged. Nothing merges without a `decided:` comment.

### handoff 2026-12-21 @arggon-delivery-lead (session: ses_d6aff9b8cffeIEim19n6kx4lE9) — next: Parked on decision d5. On a decided: comment apply A, B or C on PR #901 (branch feat/task-maker-self-verification-contract; worktree kept). The live harness is npm run smoke:opencode:maker-contract, …
- branch: main
- open questions: d5 open (hold default 2027-01-17); restatement compliance 1 of 8 dispatched sessions over 3 models; whether any other model family complies is untested

### 2026-12-21 @arggon-delivery-lead
Split record, on the product manager's decision at Gate B, relayed by the lead; the decision came in the work order, not as a `decided:` comment on this item. This item merges without the first-action restatement, option B of the d5 brief above. On its branch, row 1 loses its restatement half and row 8 no longer asks for the restatement comment. The restatement half of row 1 and the open decision d5 moved to `task-maker-restatement-first-action`, re-briefed there as drop, retry with a structural mechanism, or keep the prose, default drop, 2027-01-17. The restatement text comes out of the three maker templates and out of the rule paragraph in `ArggonManager/docs/references/orchestration.md`. ADR 0021 section 6 keeps its 2026-12-21 amendment and gains a dated paragraph recording what was tried, measured and deferred. PR #901 is retitled to match. The title and the requested-work line of this item still name the original request and stay as history.
