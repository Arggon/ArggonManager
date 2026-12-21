---
type: task
status: in_progress
id: task-carrier-lint-no-volatile-facts
title: "Carrier lint: the methodology carriers state no volatile fact outside dated notes, with a committed allowlist that only shrinks"
assignee: arggon-delivery-lead
branch: feat/task-carrier-lint-no-volatile-facts
parent: methodology-evidence-loop
labels: [docs, ci, tooling]
created: "2026-12-21"
updated: "2026-12-21"
claimed_at: "2026-12-21T00:08:17.013Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-carrier-lint-no-volatile-facts
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-carrier-lint-no-volatile-facts.md
  Leaves live only under a story. id is the filename stem: task-carrier-lint-no-volatile-facts.
  CLI `arggon create task carrier-lint-no-volatile-facts` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Carrier lint: the methodology carriers state no volatile fact outside dated notes, with a committed allowlist that only shrinks

## Context

Requested work: Carrier lint: the methodology carriers state no volatile fact outside dated notes, with a committed allowlist that only shrinks.

## Acceptance

- [x] A doc-contract test flags, outside exempt regions, ISO dates, byte and size figures, digit-based counts with a noun, PR and issue references, commit ids, file line references and dependency version triplets, in the three carriers, ArggonManager/docs/references/*.md, runbooks/*.md, skills/arggon-cli/SKILL.md and its references, the root AGENTS.md and templates/docs/AGENTS.md
- [x] The test fails on at least 3 real past drift instances at their pre-fix revisions (the commits are named on this item) and passes on the cleaned text
- [x] It passes on main with a committed allowlist of existing findings whose entries cite filed item ids, in the shape of spec analyze --save-baseline; a test pins that the allowlist can shrink but not grow
- [x] A throwaway new volatile fact outside the allowlist fails it, shown by a test or a recorded run
- [x] Each open item of the class where a carrier restates a fact that drifted is either closed here by delete-and-point where its statements are in scope, or stays open with its allowlist entry citing its id; the mapping is recorded on this item
- [x] Every exemption is justified in the test file header or the PR, and every remediation deletes the restatement and points at the authority or makes a check read the authority; no number is corrected by hand
- [x] The item records its classification under ADR 0017 with reasons, and the PR states its impact class, Behavioral per ADR 0016 because a new CI check is a pipeline step; no new CLI, MCP or native surface
- [x] ArggonManager/docs/references/orchestration.md is not edited by this PR, because task-maker-self-verification-contract owns it in this wave; its findings sit in the allowlist citing a filed item

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s8`).
The rule, as decided at Gate A. Files in scope: the three carriers, `ArggonManager/docs/references/*.md`, `runbooks/*.md`, `skills/arggon-cli/SKILL.md` and its `references/*.md`, the root `AGENTS.md` and `templates/docs/AGENTS.md`. Flagged outside exempt regions: ISO dates; byte or size figures; digit-based counts with a noun; PR and issue references; commit ids; file line references; dependency version triplets. Exempt: dated amendment and status-note blockquotes with their continuation lines, dated comment headings through the next heading, inline code spans and fenced code blocks, link anchors. Every exemption is justified in the test header or the PR.
Remediation is the PR #618 decision: delete the restatement and point at the authority, or make a check read the authority. Never correct a number. No big-bang rewrite (exploration-014 C5): the test ships with a committed allowlist of existing findings, each entry citing a filed item id, and fails only on new volatile facts.
File boundary in this wave: do not edit `ArggonManager/docs/references/orchestration.md`; `task-maker-self-verification-contract` owns it. Its findings go to the allowlist citing a filed item.
Classification under ADR 0017 is recorded on this item by the lead from the maker's reading.
Risk triage: no risk trigger, T0. A new test in the suite is not a CI permission, dependency or release change.

### 2026-12-21 @arggon-delivery-lead
Phase 1 record: detector built, inventory taken, past drift proven; no remediation yet.
- Classification under ADR 0017 (acceptance row 7): bounded, not greenfield. Doc-contract tests are established precedent in `cli/src/` (`adr-status-doc-contract`, `agent-id-`, `convention-option-`, `mcp-doc-contract`), and ADR 0017's gate applies to greenfield work. Exploration-014 C5 directs no big-bang rewrite and report-only first, which the allowlist gate satisfies. The lead shares the maker's reading.
- Allowlist: `ArggonManager/volatile-facts-allowlist.json`, the shape of `spec-analyze-baseline.json` (`schemaVersion`, `conventionVersion`, `count`, `findings`), entries `file`, `kind`, `excerpt`, `item`, sorted, no timestamps. Identity is file, kind and excerpt; the line is excluded on purpose, so edits above do not churn it.
- Inventory on `main`: 33 findings. `agents.md` 1, `convention.md` 5, `engineering.md` 2, `references/agent-runtime.md` 11, `references/convention.md` 1, `references/engineering.md` 4, `references/orchestration.md` 2, `runbooks/release.md` 7. The skill's `SKILL.md`, its references, the root `AGENTS.md`, `templates/docs/AGENTS.md` and `references/documentation.md` carry none.
- Worth the product owner's eye: `references/agent-runtime.md` carries two contradictory OpenCode version pins, `v2.0.29` probed against `2.0.12` pinned.
- The open items of the class, seven, as the tracker shows them today: `bug-context-report-baseline-date-mismatch`, `bug-mcp-budget-contradicted-across-docs`, `task-engineering-doc-restates-more-drifted-facts`, `task-adr-index-parity-status-classes-line-ref-stale`, `task-dated-correction-not-self-verifying`, `task-mcp-doc-contract-scan-surface-widened`, `bug-merge-recovery-doc-prescribes-merge-commit`. One of the seven was filed by this wave on 2026-12-20, so the brief's "seven open since October" and this list differ by that item.
- Mapping (acceptance row 5): 2 findings map, both to `task-engineering-doc-restates-more-drifted-facts` (`engineering.md`, lines 236 and 273). The other six items' facts lie outside the lint's markdown scope (code surfaces, a README, test headers, code spans); they stay open with no allowlist entry, because the lint flags nothing of theirs.
- The 31 untracked findings are now tracked by seven items filed by the lead: `task-agents-md-restates-core-budget-bytes` (1), `task-convention-md-restates-pr-and-issue-numbers` (5), `task-agent-runtime-md-restates-pins-and-dates` (11), `task-references-convention-md-restates-issue-number` (1), `task-references-engineering-md-restates-dates-and-prs` (4), `task-orchestration-md-restates-probe-dates` (2), `task-release-runbook-restates-observations` (7). All seven stay open with their allowlist entries citing them; nothing is remediated in this PR, and each item's own PR later removes its statements and shrinks the allowlist.
- Past drift proven (acceptance row 2): one sentence in `agents.md` drifted across three waves. The detector flags it at `3f835c674~1` (`opencode v2.0.8`, version triplet), at `a8e267b35~1` (`opencode v2.0.10`) and at `339e3decd` (`12 scenarios`, digit count); none of the three facts survives in today's text.

### 2026-12-21 @arggon-delivery-lead
verdict: approve
reviewed: 03b5bba511105f752a4265d2238bb75d95967848
- read: `cli/src/volatile-facts-doc-contract.ts` (the detector), its test with the rule and the exemptions justified in the header, `ArggonManager/volatile-facts-allowlist.json`, PR #902.
- the detector is a pure function; the gate test fails only on findings outside the allowlist; the shrink pin fails on entries whose fact is gone; every cited id resolves to a tracker work item through the kernel's `loadItems`. The maker showed that test failing with 31 unknown ids before the lead filed them and passing after.
- allowlist: 33 entries, none uncited, sorted, no timestamps; by kind 14 pull request references, 11 ISO dates, 6 version triplets, 2 size figures. Per cited id: agent-runtime 11, release runbook 7, `convention.md` 5, `references/engineering.md` 4, `engineering.md` 2 (the item that already tracked them), `orchestration.md` 2, `agents.md` 1, `references/convention.md` 1.
- throwaway proof (row 4): a unit test on an in-memory document with a new date yields one added finding; and a recorded run with a throwaway line appended to `runbooks/release.md` failed with `[iso-date] Scratch probe recorded 2027-01-05 for the gate premise.` at line 101, the file restored byte-identical afterwards.
- past drift (row 2): the three commits are named on this item and in the PR body.
- no in-scope document is edited: the PR adds the detector, its test and the allowlist and touches its own item file only. `references/orchestration.md` is untouched by this PR (row 8); its two findings cite `task-orchestration-md-restates-probe-dates`.
- lead re-runs at the reviewed head: `npx vitest run cli/src/volatile-facts-doc-contract.test.ts` exit 0 (12 tests); `npm run lint`, `lint:structure`, `test:structure` exit 0; `npm run context:report -- --strict` reports all bounds pass; prettier clean on the three added files.
- maker run: `npm test` exit 1 with only the 4 pre-existing `cli/src/tui.test.ts` failures, 3849 passed.
- impact class: Behavioral (ADR 0016), a new CI check, stated in the PR body. Classification under ADR 0017: bounded, with precedent, recorded above. No new CLI, MCP or native surface (row 7).
- a note on the branch: the maker rebased it onto `main` and pushed with `--force-with-lease`. The branch is this item's own and has no other writer. The recovery reference prefers a merge; recorded as a deviation.
- unverified: CI lanes on this head; the lint's verdict on the text `task-maker-self-verification-contract` adds to `references/orchestration.md` (that maker scanned it clean, but only the merged tree proves it).
