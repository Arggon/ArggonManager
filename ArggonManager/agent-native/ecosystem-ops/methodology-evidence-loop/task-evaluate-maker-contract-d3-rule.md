---
type: task
status: todo
id: task-evaluate-maker-contract-d3-rule
title: Evaluate the maker self-verification contract against the d3 rule when its window closes
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-evaluate-maker-contract-d3-rule.md
  Leaves live only under a story. id is the filename stem: task-evaluate-maker-contract-d3-rule.
  CLI `arggon create task evaluate-maker-contract-d3-rule` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Evaluate the maker self-verification contract against the d3 rule when its window closes

## Context

Requested work: Evaluate the maker self-verification contract against the d3 rule when its window closes

Window start: `task-maker-self-verification-contract` merged in PR #901, squash `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`, merged 2026-12-21T03:21:06Z. The window is the first 30 items whose first verdict is dated after that merge, or 2027-02-15, whichever comes first. The date condition comes from the product manager's order at Gate B of `methodology-evidence-loop`. The rule is the one re-registered on that story on 2026-12-21, copied verbatim below.

> Re-registration of the d3 rule, on the product manager's Gate A decision of 2026-12-20. It supersedes the rule registered earlier on this story; that one stays above as history. Registered before any `s7` data exists.
> 
> Why re-register. The earlier rule quoted the all-time first-pass request-changes rate (15.1 percent). The baseline that matters is the window since the reviewer and verifier split of 2026-10-10: 8 of 102 first-pass request-changes (7.8 percent) and 1 of 102 with two or more rounds (1.0 percent), measured with `npm run loop:report -- --since 2026-10-10`. An all-time baseline would bias the rule toward keep.
> 
> Final rule. Window: the first 30 items whose first verdict is dated after `s7` (`task-maker-self-verification-contract`) merges. Measured with `npm run loop:report -- --since <s7 merge date>`.
> - keep: first-pass request-changes at most 2 of 30 and multi-round items at most 1 of 30.
> - extend to 60 items: first-pass request-changes 3 or 4 of 30; then keep if at most 5 of 60 and at most 2 of 60 multi-round, otherwise write the d3 brief.
> - write the d3 brief recommending revert: first-pass request-changes 5 or more of 30, or multi-round 2 or more of 30.
> 
> This is a regression tripwire, not proof. An improvement may be claimed only when the 95 percent Wilson interval of the window rate lies below 7.8 percent, and the interval is reported with n; never the bare rate.

## Acceptance

- [ ] The window closes at the earlier of 30 items with a first verdict dated after the merge of `task-maker-self-verification-contract` (`b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`) and 2027-02-15
- [ ] At close, `npm run loop:report -- --since 2026-12-21` is run and its counts are recorded on this item: first-pass request-changes, items with two or more rounds, and n
- [ ] Each registered threshold is applied and the comparison is shown with its numbers: keep at 2 or fewer of 30 first-pass and 1 or fewer of 30 multi-round; extend to 60 at 3 or 4 of 30 first-pass, keeping if 5 or fewer of 60 and 2 or fewer of 60 multi-round, otherwise write the d3 brief; write the d3 brief recommending revert at 5 or more of 30 first-pass or 2 or more of 30 multi-round
- [ ] An improvement over the baseline of 8 of 102 (7.8 percent) is claimed only when the 95 percent Wilson interval of the window rate lies below 7.8 percent
- [ ] If the window closes on the date with fewer than 30 items, the result is recorded with its n and named under-powered, never as a pass
- [ ] The outcome is a dated comment on `methodology-evidence-loop` and on this item; a threshold met travels as a `decide:` brief

### 2026-12-22 @arggon-delivery-lead
decided: keep the maker contract. Provenance: product owner approved the Planboard plan rev 32, semanticRev 19, 2026-12-22.

Recommendation quoted verbatim:
> MANTENER. El reporte de autoverificación se cumple en vivo cuando el maker despachado es arggon-maker (3 de 4 y 5 de 6 sesiones, n chico) y no hay ninguna medición en contra

Risks quoted verbatim:
> La ventana actual no mide el contrato: los workers de esta corrida no eran arggon-maker y no podían escribir el tracker, así que sus veredictos no cuentan. Reabrir la ventana desde el primer item trabajado por un arggon-maker real (está en la allow-list del lead) y aplicar la regla tripwire sobre esos 30 items

Correction recorded with this decision: "(está en la allow-list del lead)" is wrong for this orchestrator — its agent definition allows only `build`, `explore` and `comment-sicko` as subagents, so a dispatched `arggon-maker` is not possible from here. The window cannot reopen until the owner adds it or the work runs under a lead whose allow-list carries it. Recorded as fact; no workaround.

### 2026-12-22 @arggon-delivery-lead
d3 window measurement, read-only, 2026-12-22, at `origin/main` `134a9e496b6c37a4a9fc4dfeba6a4d7e9d965402` (delivery lead; worker measurement checked and recorded by the lead).

### the window counts
command: `cd /home/arggondev/Projects/ArggonManager && npm run loop:report -- --since 2026-12-21 --json`
expected: cohort n, first-pass request-changes, multi-round items for items whose earliest verdict is dated on or after 2026-12-21
observed: `cohortItems: 19`, `firstPassApprovals: 19`, `firstPassRequestChanges: 0`, `itemsWithMultipleVerdicts: 6`, `itemsWithTwoOrMoreRequestChangesRounds: 0`, sequences `{A:13, AA:4, AAA:1, ARA:1}`; all 19 first verdicts are dated 2026-12-21
exit: 0
does NOT prove: that the cohort worked under the maker contract

### the cohort carries no maker self-verification block
command: read every item in the cohort with its dated comment blocks; in each item, lines before the first `verdict:` comment, authored by a maker (not `arggon-delivery-lead`), tested for line-anchored `command:`, `expected:`, `observed:`, `exit:`
expected: maker-authored pre-verdict blocks with all four tokens, counted per item
observed: 0 of 19 items carry one. 7 items have a pre-verdict dated comment authored by `ses_d67bb7834ffeeS4eWAdTHwklYK`, and every one has all four anchored tokens false. Every full four-token evidence block in the cohort sits under the lead's dated `verdict:` comment (verifier/lead probes). Example: `bug-friction-test-writes-real-friction-log` has `verdict: approve` then the evidence blocks under `### the head is clean...` with `command:`/`expected:`/`observed:`/`exit:`.
exit: 0
does NOT prove: that a maker did not self-verify; it proves the record carries no contract block

### red->green pairs on the 7 bugs in the cohort
command: search each bug item's comments for a recorded red run (test failing before the fix) and green run, with command, expected, observed and exit
expected: a strict red block and green block per bug
observed: 7 bugs in the cohort. 1 has a strict evidenced pair (`bug-ablation-replica-has-no-origin-remote`: red block `Tests 2 failed | 79 passed (81)` and green `Tests 94 passed (94)`). 1 has prose red plus green (`bug-ablation-replica-leaks-experiment-to-maker`). 5 cite "the red run is the maker's report" with no red command/output.
exit: 0
does NOT prove: the unrecorded red runs

### who produced the cohort's work, as the record shows
command: read frontmatter and comment authors of all 19 items
expected: identify any dispatched `arggon-maker`
observed: all 19 have `assignee: arggon-delivery-lead`; comment authors are only `arggon-delivery-lead` and `ses_d67bb7834ffeeS4eWAdTHwklYK`; no item names an `arggon-maker` agent or session as producer; the record cites an anonymous "the maker" whose reports the lead records but who did not write the tracker. This orchestration's agent definition allows only `build`, `explore` and `comment-sicko` as subagents, so a dispatched `arggon-maker` is not possible from here.
exit: 0
does NOT prove: who ran the worker sessions; it proves the item record does not attribute them to arggon-maker

Answer: no. The window does not measure the contract: 0 of 19 items carry a maker-authored self-verification block and no item was worked by a dispatched `arggon-maker`.

Rule amendment, dated 2026-12-22 (never rewriting the earlier text above). The window opened at the 2026-12-21 merge is declared not applicable once the measurement above confirms it: it does not measure the contract. The new window opens at the first item worked by a dispatched `arggon-maker`. Due condition: 30 items in the new window, or 2027-03-01, whichever comes first. Opening this window requires a lead whose subagent allow-list includes `arggon-maker`; this orchestrator's does not (only `build`, `explore` and `comment-sicko`), so the window stays closed until the owner enables that dispatch or the work runs under such a lead.

### 2026-12-23 @arggon-delivery-lead
### 2026-12-23 @arggon-delivery-lead
blocker stands as of 2026-12-23: `arggon-maker` is not in this orchestrator's subagent allow-list (`~/.config/opencode/agents/poteto-agent.md` allows only `build`, `explore`, `comment-sicko`), so no dispatched `arggon-maker` opens the d3 measurement window; the item stays parked until the owner enables it.

### 2026-12-23 @arggon-delivery-lead
d3 measurement window opened (delivery lead, 2026-12-23). The earlier 2026-12-21 window stays **not applicable** as recorded above.

**Opening item and date:** the window opens at the first item worked by a dispatched `arggon-maker`: **`task-references-convention-md-restates-issue-number`**, claimed through `start --worktree` under `arggon-delivery-lead`, dispatched to one real `arggon-maker` subagent on **2026-12-23**, PR #979 merged as `efbaaa8882e80c6162de8baf9862bcbb4bd05153` on 2026-12-23, item flipped `done` on 2026-12-23. The maker worked in its recorded worktree and reported its self-verification blocks and handoff to the delivery lead, who recorded them on the item (workers do not write the tracker in this dispatch).

**Due condition:** 30 items in the new window, or **2027-03-01**, whichever comes first. The pre-registered d3 tripwire rule above still applies at close.

This step is bounded to one item: it opens the window and does not start the 30-item evaluation.
