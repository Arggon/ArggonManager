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
- [x] The adoption rule is recorded on this item before the merge with the merge sha: adopted means at least 24 of the first 30 verdicts dated after the merge carry line-anchored `command:`, `expected:`, `observed:` and `exit:` fields, measured with `npm run loop:report -- --since <merge-date>`; otherwise option 2 is re-briefed
- [x] The item's own verdict demonstrates the format: it carries the verifier's evidence blocks verbatim below `verdict:` and `reviewed:`, or states in one line that no verifier ran
- [x] Unit and structure gates, `npm run context:report -- --strict`, `npm run workflow:check`, the lint and `npm run arggon -- validate` exit 0 on the PR head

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

### 2026-12-21 @arggon-delivery-lead
verdict: approve (the verdict convention carries the verifier's evidence, in its home and in the lead's contract; its measure reads it)
reviewed: 0a8693aa0267c72e24d4f83ac2b13f5df3337e2f
impact class: Behavioral (ADR 0016). The delivery lead must re-learn what a verdict comment carries; the skill and its generated copies were synced in the same pull request and carry no copy of the verdict format.
A separate read-only verifier ran at the reviewed head; its evidence blocks follow verbatim, one per probe. The head at merge differs from the reviewed head only by tracker paths (one ticked row and the merge of `main`).

### P1 — targeted unit/contract suites pass on the PR head
command: npx vitest run cli/src/init-opencode.test.ts cli/src/verdict-carries-verifier-evidence-contract.test.ts cli/src/volatile-facts-doc-contract.test.ts cli/src/prose-format.test.ts cli/src/skill-copy.test.ts cli/src/adopter-template-invariant-drift.test.ts cli/src/provenance-audit.test.ts
expected: every listed file passes
observed: `Test Files  7 passed (7)` / `Tests  107 passed (107)` / `Duration  21.01s` (no failing test output; `[kernel-artifacts] freeze not complete: .../dist: absent or unreadable` noted by vitest but suite exits 0)
exit: 0
does NOT prove: the full `npm test` suite or CI; only the seven named files ran. The new init-opencode test asserts the rendered lead file contains the fragments, so template-line removal failing is inferred from rendering, not mutation-tested.

### P2 — context report strict bounds pass after the doc edit
command: npm run context:report -- --strict
expected: exit 0; report per-file bytes of the four core files and total vs cap
observed: `ArggonManager/docs/agents.md: 20,462 B (~5116 tok)`; `ArggonManager/docs/convention.md: 42,998 B (~10750 tok)`; `ArggonManager/docs/engineering.md: 35,384 B (~8846 tok)`; `skills/arggon-cli/SKILL.md: 8,415 B (~2104 tok)`; `core total: 107,259 B; budget <=122,880 B (pass; test-enforced)`; `start (ArggonManager/docs/agents.md): 20,462 B; budget <=20,480 B (pass; test-enforced)`; `verdict: all bounds pass`
exit: 0
does NOT prove: runtime token counts (bytes/4 estimate, not exact); it measures source bytes only.

### P3 — workflow docs are current (no drift)
command: npm run workflow:check
expected: exit 0 and "Workflow docs are current."
observed: `Workflow docs are current.`
exit: 0
does NOT prove: that `npm run workflow:sync` was executed (it was not; that command writes tracked files); read-only check equivalence only.

### P4 — lint, structure lint and structure tests pass
command: npm run lint && npm run lint:structure && npm run test:structure (run as three separate commands: `npm run lint`; `npm run lint:structure`; `npm run test:structure`)
expected: exit 0 each
observed: lint: no eslint output, exit 0; lint:structure: no findings, only ast-grep postinstall runtime-binary warning, exit 0; test:structure: `test result: ok. 5 passed; 0 failed;` with PASS tracker-mutations-use-kernel, acceptance-rows-use-kernel, tracker-rename-destination-use-kernel, ordering-assertions-use-assert-order, native-tools-use-shared-seam
exit: 0
does NOT prove: TypeScript build/typecheck or the full test suite.

### P5 — tracker and spec validation pass with no new spec findings
command: npm run arggon -- validate && npm run arggon -- spec validate && npm run arggon -- spec analyze --baseline ArggonManager/spec-analyze-baseline.json (three separate commands)
expected: exit 0 each; spec analyze reports 0 new
observed: validate: `arggon validate: ok (0 warning(s), convention v5)`; spec validate: `arggon spec: ok (40 doc(s), 0 warning(s))`; spec analyze: `arggon spec analyze vs baseline .../ArggonManager/spec-analyze-baseline.json: 0 new, 0 resolved, 4 unchanged, 4 total`
exit: 0
does NOT prove: spec semantics or behavior beyond the existing baseline comparison.

### P6 — doctor reports the lead agent file neither outdated nor missing, and the outdated set is the expected eleven
command: npm run arggon -- doctor --json
expected: delivery-lead agent file not reported outdated or missing; outdated count 11 with the eleven listed paths; any difference named
observed: `ok: true`; `docs.outdated: 11`; `docs.missing: 0`; `docs.stale: 0`; `docs.outdatedDocs: [".github/CODEOWNERS", ".github/PULL_REQUEST_TEMPLATE.md", ".github/copilot-instructions.md", ".github/workflows/arggon.yml", "ARCHITECTURE.md", "ArggonManager/docs/runbooks/README.md", "ArggonManager/docs/tracking.md", "CHANGELOG.md", "SECURITY.md", "SUPPORT.md", "opencode.jsonc"]` — exactly the expected list, no differences; `.opencode/agents/arggon-delivery-lead.md` does not appear in outdatedDocs, missing, or stale (JSON references to it are only `opencode.artifacts.agents` name and a `friction.files[0].path` entry)
exit: 0
does NOT prove: that the outdated eleven are unrelated to this PR (they are pre-existing drift paths outside the diff); doctor reports status only.

### P7 — ledger truth: only the lead agent row changed, checksum matches disk
command: git diff origin/main...HEAD -- ArggonManager/.convention.yml; sha256sum .opencode/agents/arggon-delivery-lead.md
expected: exactly one entry changed (the `.opencode/agents/arggon-delivery-lead.md` row: checksum and generatedAt lines); recorded checksum equals disk sha256
observed: diff shows only `.opencode/agents/arggon-delivery-lead.md` changed: `- checksum: "sha256:d9773efad904d7155b0ce7d9e1139c836ba5ac7eaaf881caf5e1787b18392e6a"` → `+ checksum: "sha256:5d8cf11ee4eb13290444e681a3310bf279ab181412de1f4481fc21bbe9ab5f24"` and `- generatedAt: "2026-12-20T20:10:48.751Z"` → `+ generatedAt: "2026-12-21T11:26:56.150Z"`; `sha256sum` outputs `5d8cf11ee4eb13290444e681a3310bf279ab181412de1f4481fc21bbe9ab5f24  .opencode/agents/arggon-delivery-lead.md`
exit: 0
does NOT prove: that other generated files on disk match their templates (provenance-audit.test in P1 covers that gate).

### P8 — diff scope: agents.md absent, ADR zero deletions, full file list
command: git diff --numstat origin/main...HEAD
expected: ArggonManager/docs/agents.md absent; ArggonManager/docs/adr/0021-agents-primary-workers-human-product-owner.md has zero deleted lines; list every file
observed:
```
9	2	.opencode/agents/arggon-delivery-lead.md
2	2	ArggonManager/.convention.yml
11	7	ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-verdict-carries-verifier-evidence.md
2	0	ArggonManager/docs/adr/0021-agents-primary-workers-human-product-owner.md
14	0	ArggonManager/docs/engineering.md
22	0	cli/src/init-opencode.test.ts
80	0	cli/src/verdict-carries-verifier-evidence-contract.test.ts
8	1	templates/docs/opencode/agents/arggon-delivery-lead.md
```
Agents.md is absent; ADR shows `2 0` (zero deleted lines).
exit: 0
does NOT prove: rename/copy semantics or untracked files (none present per clean status).

### P9 — loop report counts verdicts carrying all four line-anchored fields
command: npm run loop:report -- --since 2026-10-10 --json
expected: `recentVerdicts.commandExpectedObservedExitCount` at least 1
observed: `{"commandBlockCount":8,"expectedBlockCount":3,"observedBlockCount":3,"exitBlockCount":3,"commandExpectedObservedExitCount":3,"doesNotProveCount":3,"total":140}` (exit 0)
exit: 0
does NOT prove: adoption rate after this item merges, or that any particular verdict is the intended cohort; it counts all dated verdict comments since cutoff.

findings: none (the verifier's reading). Its row reading: rows 1 to 6 and 9 supported by execution or diff inspection; rows 7 and 8 not checkable by execution, because they are the merge sha and this verdict.

- read: the diff at all three heads, the verifier's blocks above, and the fix round. The first head was refused for a generated-files ledger that recorded checksums for content it did not ship; the second for nothing, it was the maker's own stop on an over-rigid check; the third carries one truthful ledger row.
- side effect on the record: regenerating the lead agent file also refreshes its stale friction-trigger marker to the current version, and `arggon doctor` on this branch reports 11 outdated generated docs against 14 before, all pre-existing adopter drift outside this change.
- acceptance: row 7 (the adoption rule with the merge sha) is the lead's to tick after the merge; row 8 is met by this verdict.
- unverified: the full suite until CI reports.

### 2026-12-21 @arggon-delivery-lead
merge record for the adoption rule (delivery lead, Stage 4; acceptance row 7). Merged as `72cc4bc52091ddda7740b355676275613366ad99` on 2026-12-21 (PR #911, squash).
- The adoption rule registered on this item before the merge stands unchanged: adopted means at least 24 of the first 30 verdicts dated on or after 2026-12-21 carry line-anchored `command:`, `expected:`, `observed:` and `exit:` fields, measured with `npm run loop:report -- --since 2026-12-21` on a quiet `main`.
- The cohort opens with four verdicts already written in the shape before the rule merged: the approvals on `task-loop-report-token-match-line-anchored`, `bug-friction-test-writes-real-friction-log`, `bug-loop-report-verdict-block-ends-at-evidence-heading` (two carried the lead's own probes and said that no separate verifier ran) and this item (the first to carry a separate verifier's blocks verbatim). Whether they fall inside the window by date is a fact of the measure, not a choice; `task-evaluate-d2-evidence-adoption` counts them as it finds them and states its n.
- The evaluation is due after 30 verdicts dated from the merge, or on 2027-02-15, whichever comes first. It is not part of this order.
