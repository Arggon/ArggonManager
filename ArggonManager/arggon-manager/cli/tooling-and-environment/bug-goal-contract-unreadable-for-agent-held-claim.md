---
type: bug
status: todo
id: bug-goal-contract-unreadable-for-agent-held-claim
title: "`arggon goal <id>` refuses when the claim is held by an agent id and the invoking session differs, so a maker dispatched by the delivery lead cannot read the goal contract for the very item it was handed"
parent: tooling-and-environment
labels: [goal-mode, native-seam, orchestration]
created: "2026-10-11"
updated: "2026-10-11"
---
<!--
  Placement (v0): ArggonManager/arggon-manager/cli/tooling-and-environment/bug-goal-contract-unreadable-for-agent-held-claim.md
  Leaves live only under a story. id is the filename stem: bug-goal-contract-unreadable-for-agent-held-claim.
  CLI `arggon create bug goal-contract-unreadable-for-agent-held-claim` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# `arggon goal bug-goal-contract-unreadable-for-agent-held-claim` refuses when the claim is held by an agent id and the invoking session differs, so a maker dispatched by the delivery lead cannot read the goal contract for the very item it was handed

## Context

Observed 2026-10-11 while a maker verified the acceptance completeness of an item the delivery
lead had dispatched. `arggon goal <id>` refused with "a goal never targets another identity's
claim": the item's claim is held by the agent id `arggon-delivery-lead`, and the invoking
session is the maker's own.

The consequence is specific to the orchestration this repo just built: the delivery lead claims
an item through `start` **before** dispatching a maker into it (`agents.md` §Orchestration →
Claim before dispatch), and goal mode is the surface that hands a worker its objective,
verification contract and boundaries. The dispatched maker therefore cannot read the goal
contract for the very item it was handed, and fell back to reading the live acceptance section
directly — which works, but loses the goal-mode framing and leaves the behaviour undocumented.

## Acceptance

- [ ] Reproduce the read path: an agent-claimed item plus a different invoking session, and the
      exact refusal, recorded in the issue body
- [ ] Decide and record which surface is correct — either `goal` is readable by any session for
      a claimed item (a read is not a write; the single-writer protections constrain writes), or
      the claim-owner check is intended behaviour and is documented as such with its reason
- [ ] If `goal` becomes readable by the dispatched maker, nothing else weakens: it stays
      read-only, still mutates nothing, and the claim / steal / reopen invariants are untouched
      (there is no `--as-claim-owner` write path, and none is added)
- [ ] `ArggonManager/docs/opencode2.md` and `ArggonManager/docs/json-output.md` state the
      behaviour, and the goal-mode suite pins it — without regressing the hermeticity that
      `bug-goal-mode-refusal-tests-not-hermetic` is about
- [ ] `npm test` green, `npm run build` ok, `arggon validate` ok

## Notes

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s3) and risk triage at claim.

Goal: `arggon goal <id>` returns the rendered goal contract to any session for a claimed item. A read is not a write. The single-writer protections keep refusing writes from a non-owner, and the boundary text keeps forbidding work outside the handed-off worktree.

Steps: reproduce the refusal first and record command, output and exit code; implement in `cli/src/goal-mode.ts` with unit tests for read-by-non-owner and for each unchanged write refusal; update every doc line that states the old refusal in the same PR.

Gates in the worktree: `npm test`, `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`, `npm run check:plugin`; `arggon validate` before every commit.

Risk triage: no risk trigger, T0. The claim stamp is a single-writer coordination guard over bytes the same identity can already read with `git show`; identities are self-declared through `--assignee`, so no authenticated boundary is widened. Re-triage to `risk-security` if the code shows the refusal guards a trust boundary.

### 2026-12-20 @arggon-delivery-lead
verdict: request-changes (claim holder rendered wrong, boundary sentence false, identity refusal left without a reason)
reviewed: 1f6d60b081bc1af47249b7b8d95ad1223773a74a

Reproduction (acceptance row 1). Item claimed by `arggon-delivery-lead`, a different invoking identity: `GITHUB_USER=arggon-maker arggon goal bug-goal-contract-unreadable-for-agent-held-claim` refused with exit 1, code `GOAL_FOREIGN_CLAIM`, text: `bug-goal-contract-unreadable-for-agent-held-claim is claimed by 'arggon-delivery-lead', not by 'arggon-maker' — a goal never targets another identity's claim`.

Decision (acceptance row 2). `goal` is readable by any session for a claimed item. A read is not a write. Rationale: the refusal lived in the claim-lease proof (`assertClaimed`), not behind a confidentiality or authorization boundary; identities are self-declared through `--assignee` and the same bytes are readable with `git show`; the maker's code reading found no comment, test or ADR giving the refusal a security reason. The single-writer protections keep refusing non-owner writes (maker probe: a non-owner `update` exits 1 with the claim conflict).

Read: the `cli/src/goal-mode.ts` and `cli/src/goal-mode.test.ts` diff, the doc and template lines, `ArggonManager/.convention.yml`, PR #889.

- good: the foreign-claim refusal and its `GOAL_REFUSALS` line are gone; the docs, templates and generated copies that listed the code are updated; `context:report --strict`, `workflow:check`, `build` and `check:plugin` exit 0 (maker run).
- R1 (`cli/src/goal-mode.ts` lines 184 to 185, 362, 537): `GoalContract.identity` is documented as the caller identity that holds the claim and is rendered as `Claim holder: <identity>`, but it is filled from the caller's login. After this PR a non-owner read renders the reader's own login as claim holder. Fill it from the item's assignee, the actual claim holder; correct the field comment; pin it: a non-owner read returns `identity` equal to the assignee and renders `Claim holder: <assignee>`.
- R2 (line 118): `GOAL_BOUNDARIES` still renders "no worktree whose claim belongs to another identity — `arggon goal` refuses both", which this PR makes false. Reword to the one-worktree rule (any checkout that is not the item's recorded worktree is refused) and assert the whole sentence in the test, not only its prefix.
- R3 (lines 138, 432 to 444, 497 to 506): with no owner comparison left, `GOAL_IDENTITY_UNKNOWN` and `assertIdentityResolvable` refuse a read for a reason that no longer exists, and the header comment still says "so the claim holder cannot be proven to be you". That refusal blocks the dispatched maker this item is for whenever its identity does not resolve. Decision: a read requires no identity. Remove the identity resolution from the read path, with its code, its doc rows and generated copies, and with the `login` option if nothing else consumes it (then update the tests that pass `login`). Also drop `GOAL_FOREIGN_CLAIM` from the code union at line 140, which still lists a code nothing throws.
- R4 (line 428): `void login;` keeps an unused parameter alive. It disappears with R3; if a parameter stays unused, remove it instead of voiding it.
- R5: the PR body states the methodology impact class with the ADR 0016 reference. It is Behavioral: the command contract changes (two refusal codes stop firing, `identity` names the assignee) and the generated adapter copies change.
- R6: the final `npm test` run at the new head lists every failing test by name, to compare with base.
- Note, acceptance row 4: `ArggonManager/docs/opencode2.md` and `ArggonManager/docs/json-output.md` carry no `goal` statement today (0 matches each). The homes that state the behaviour are `ArggonManager/docs/references/agent-runtime.md`, `skills/arggon-cli/references/json-contract.md` and `README.md`; all three are updated by the PR.
- Note: `ArggonManager/.convention.yml` carries 161 lines of `arggonVersion` and `generatedAt` churn written by `arggon init`. Accepted as tool output.

Triage update. Still T0. The change removes two documented refusal codes of `goal`; the envelope shape and every remaining code are unchanged, and no consumer in the repository branches on either removed code. Re-triage to `risk-compatibility` if an external consumer is found.
