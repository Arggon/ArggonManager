---
type: task
status: todo
id: task-evaluate-d2-evidence-adoption
title: "Evaluate d2 evidence adoption: re-measure after 30 verdicts or on 2027-02-15"
parent: methodology-evidence-loop
labels: [telemetry, methodology]
created: "2026-12-21"
updated: "2026-12-21"
---
# Evaluate d2 evidence adoption: re-measure after 30 verdicts or on 2027-02-15

## Context

Decision d2 on `task-loop-health-report`, answered by the product owner on 2026-12-21 (`decided:` comment `777d8a85a`): option 1 now, the delivery lead pastes the verifier's evidence blocks verbatim into the verdict, re-measured after 30 further verdicts, with option 2 only if option 1 shows no adoption. `task-verdict-carries-verifier-evidence` lands the rule. This item carries the pre-registered adoption rule and its measurement.

The rule, registered before the rule's merge: adopted means at least 24 of the first 30 verdicts dated after that merge carry line-anchored `command:`, `expected:`, `observed:` and `exit:` fields, measured with `npm run loop:report -- --since <merge-date>` on a quiet `main`. A verdict whose prose only mentions a token does not count, which is why `task-loop-report-token-match-line-anchored` lands first.

Due condition: 30 verdicts dated after the merge, or 2027-02-15, whichever comes first.

## Acceptance

- [ ] The merge sha and merge date of `task-verdict-carries-verifier-evidence` are recorded on this item
- [ ] The evaluation runs when at least 30 verdicts dated after that merge exist on the tracker or on 2027-02-15, whichever comes first, and the trigger that fired is recorded
- [ ] `npm run loop:report -- --since <merge-date>` is run on a quiet `main` and its command, expected, observed and exit are recorded verbatim on this item
- [ ] The count of verdicts carrying line-anchored `command:`, `expected:`, `observed:` and `exit:` fields is recorded with its n, and the verdict is `adopted` (at least 24 of the first 30) or `not adopted`
- [ ] On `not adopted`, option 2 (an evidence-only comment grammar for the verifier, parsed report-only) is re-briefed on `task-loop-health-report` as a `decide:` brief with the measured share on its face; on `adopted`, the result is recorded and no brief is written
- [ ] No verifier permission or comment grammar changes in this item
