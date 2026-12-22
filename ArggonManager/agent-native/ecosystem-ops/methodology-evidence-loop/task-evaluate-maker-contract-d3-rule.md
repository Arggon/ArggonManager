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
