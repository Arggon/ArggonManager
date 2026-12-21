---
type: task
status: in_progress
id: task-verdict-carries-verifier-evidence
title: "Verdict carries the verifier's evidence verbatim (decision d2, option 1)"
assignee: arggon-delivery-lead
branch: feat/task-verdict-carries-verifier-evidence
parent: methodology-evidence-loop
labels: [review, methodology]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T11:19:54.362Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-verdict-carries-verifier-evidence
---
# Verdict carries the verifier's evidence verbatim (decision d2, option 1)

## Context

Decision d2 on `task-loop-health-report`, answered by the product owner on 2026-12-21 (`decided:` comment `777d8a85a`): option 1 now. The verifier role cannot write to the tracker, so the evidence of what was run reaches an item only through the delivery lead's verdict comment. Of the 129 verdicts since the reviewer and verifier split, `npm run loop:report` counted 15 with an `expected:` line, 11 with `observed:` and 4 with `exit:`, and two of those only mention the words in prose.

The change: the delivery lead's verdict comment carries, below the `verdict:` and `reviewed:` lines, the verifier's evidence blocks verbatim, one per probe, in the existing grammar (`### <what it proves>`, `command:`, `expected:`, `observed:`, `exit:`, `does NOT prove:`). When no verifier ran, the verdict says so in one line. One grammar, no new format, and no permission change for the verifier. Option 2, an evidence-only comment grammar for the verifier, stays closed until the re-measure in `task-evaluate-d2-evidence-adoption` says option 1 shows no adoption.

Impact class: Behavioral (ADR 0016). The rule's home is the verdict convention in `ArggonManager/docs/engineering.md` §Review verdicts; `ArggonManager/docs/agents.md` only points. The metric fix `task-loop-report-token-match-line-anchored` lands first so the adoption measure counts line-anchored fields only.

## Acceptance

- [x] `task-loop-report-token-match-line-anchored` is merged before this item's merge, so the adoption measure cannot count a prose mention
- [x] `ArggonManager/docs/engineering.md` §Review verdicts states the rule: below the `verdict:` and `reviewed:` lines the verdict carries the verifier's evidence blocks verbatim, one per probe, in the existing grammar (`### <what it proves>`, `command:`, `expected:`, `observed:`, `exit:`, `does NOT prove:`), and in one line when no verifier ran; the `s8` lint passes on the edit with no volatile fact outside a dated block
- [x] `templates/docs/opencode/agents/arggon-delivery-lead.md` and every seam that ships a lead contract or states the verdict format (the zcode and claude lead templates, the generated agent files, every skill copy) carry the same rule, and `npm run skills:sync` and `npm run workflow:sync` leave their generated copies byte-equal modulo the generated marker
- [x] `ArggonManager/docs/agents.md` only points to the rule and stays under its byte cap
- [x] The ADR that owns the verdict convention carries a dated note recording decision d2 option 1 with the `decided:` comment of 2026-12-21 on `task-loop-health-report` as its provenance, and no earlier text is rewritten
- [x] A test pins the lead template's new lines and fails when they are removed; no new format ships and the verifier gains no tracker write (option 2 stays closed)
- [ ] The adoption rule is recorded on this item before the merge with the merge sha: adopted means at least 24 of the first 30 verdicts dated after the merge carry line-anchored `command:`, `expected:`, `observed:` and `exit:` fields, measured with `npm run loop:report -- --since <merge-date>`; otherwise option 2 is re-briefed
- [ ] The item's own verdict demonstrates the format: it carries the verifier's evidence blocks verbatim below `verdict:` and `reviewed:`, or states in one line that no verifier ran
- [ ] Unit and structure gates, `npm run context:report -- --strict`, `npm run workflow:check`, the lint and `npm run arggon -- validate` exit 0 on the PR head

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
Work order (Stage 4, wave 2) and risk triage at claim.
Order: `task-loop-report-token-match-line-anchored` and `bug-loop-report-verdict-block-ends-at-evidence-heading` merge first (both touch `smoke/loop-report.ts`, and the adoption measure must be able to see evidence written under `###` headings inside a verdict); this item is made in parallel because its files are disjoint and merges after both. The adoption rule is recorded here before the merge.
Risk triage: no risk trigger, T0. Documentation, a template, a generated agent file, an ADR note and tests; impact class Behavioral (ADR 0016).

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
adoption rule, pre-registered before the merge (delivery lead, Stage 4, 2026-12-21). Decision d2, option 1 (`task-loop-health-report`, `decided:` comment `777d8a85a`).

Adopted means: at least 24 of the first 30 verdicts dated after this item's merge carry line-anchored `command:`, `expected:`, `observed:` and `exit:` fields, measured with `npm run loop:report -- --since <merge-date>` on a quiet `main`.
- A field counts only when a line of the verdict comment starts with its token (`task-loop-report-token-match-line-anchored`), and evidence written under `### <what it proves>` headings inside the verdict comment is read as part of that comment (`bug-loop-report-verdict-block-ends-at-evidence-heading`). Both merge before this item.
- A verdict that says no verifier ran does not count as carrying evidence; it is reported separately with its n.
- Cohort: verdicts dated on or after the merge date, the first 30 by date and then by item order. If fewer than 30 exist on 2027-02-15, the evaluation runs on what exists and states its n (`task-evaluate-d2-evidence-adoption`).
- Otherwise, with fewer than 24 of 30, option 2 (an evidence-only comment grammar for the verifier, parsed report-only) is re-briefed on `task-loop-health-report` as a `decide:` brief with the measured share on its face.

The merge sha is appended here after the merge.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
adoption measure, baseline recorded before this item's merge (delivery lead, Stage 4). Both prerequisites are in place: `task-loop-report-token-match-line-anchored` merged as `75520e9d5`, and the fix for `bug-loop-report-verdict-block-ends-at-evidence-heading` (PR #914, head `8cfacac4d`) makes the report read evidence written under `### <what it proves>` headings and count `command:`.
- `npm run loop:report -- --since 2026-10-10`, field `recentVerdicts`, before #914: total 138, every evidence count 0, dated-comment bytes 937,094.
- after #914: total 138, `commandBlockCount` 6, `expectedBlockCount` 1, `observedBlockCount` 1, `exitBlockCount` 1, `commandExpectedObservedExitCount` 1, `doesNotProveCount` 1; dated-comment bytes 1,227,210, share 0.1565 to 0.2049, because text under non-dated `###` headings inside a dated comment now stays in that comment.
- The one verdict carrying all four fields is the approval on `task-loop-report-token-match-line-anchored`, written in the d2 shape before the rule merged. The adoption cohort starts at this item's merge date.
