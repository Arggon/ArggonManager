---
type: task
status: todo
id: task-carrier-lint-no-volatile-facts
title: "Carrier lint: the methodology carriers state no volatile fact outside dated notes, with a committed allowlist that only shrinks"
parent: methodology-evidence-loop
labels: [docs, ci, tooling]
created: "2026-12-21"
updated: "2026-12-21"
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

- [ ] A doc-contract test flags, outside exempt regions, ISO dates, byte and size figures, digit-based counts with a noun, PR and issue references, commit ids, file line references and dependency version triplets, in the three carriers, ArggonManager/docs/references/*.md, runbooks/*.md, skills/arggon-cli/SKILL.md and its references, the root AGENTS.md and templates/docs/AGENTS.md
- [ ] The test fails on at least 3 real past drift instances at their pre-fix revisions (the commits are named on this item) and passes on the cleaned text
- [ ] It passes on main with a committed allowlist of existing findings whose entries cite filed item ids, in the shape of spec analyze --save-baseline; a test pins that the allowlist can shrink but not grow
- [ ] A throwaway new volatile fact outside the allowlist fails it, shown by a test or a recorded run
- [ ] Each open item of the class where a carrier restates a fact that drifted is either closed here by delete-and-point where its statements are in scope, or stays open with its allowlist entry citing its id; the mapping is recorded on this item
- [ ] Every exemption is justified in the test file header or the PR, and every remediation deletes the restatement and points at the authority or makes a check read the authority; no number is corrected by hand
- [ ] The item records its classification under ADR 0017 with reasons, and the PR states its impact class, Behavioral per ADR 0016 because a new CI check is a pipeline step; no new CLI, MCP or native surface
- [ ] ArggonManager/docs/references/orchestration.md is not edited by this PR, because task-maker-self-verification-contract owns it in this wave; its findings sit in the allowlist citing a filed item

## Notes

### 2026-12-21 @arggon-delivery-lead
Work order and risk triage at claim (Stage 3, `s8`).
The rule, as decided at Gate A. Files in scope: the three carriers, `ArggonManager/docs/references/*.md`, `runbooks/*.md`, `skills/arggon-cli/SKILL.md` and its `references/*.md`, the root `AGENTS.md` and `templates/docs/AGENTS.md`. Flagged outside exempt regions: ISO dates; byte or size figures; digit-based counts with a noun; PR and issue references; commit ids; file line references; dependency version triplets. Exempt: dated amendment and status-note blockquotes with their continuation lines, dated comment headings through the next heading, inline code spans and fenced code blocks, link anchors. Every exemption is justified in the test header or the PR.
Remediation is the PR #618 decision: delete the restatement and point at the authority, or make a check read the authority. Never correct a number. No big-bang rewrite (exploration-014 C5): the test ships with a committed allowlist of existing findings, each entry citing a filed item id, and fails only on new volatile facts.
File boundary in this wave: do not edit `ArggonManager/docs/references/orchestration.md`; `task-maker-self-verification-contract` owns it. Its findings go to the allowlist citing a filed item.
Classification under ADR 0017 is recorded on this item by the lead from the maker's reading.
Risk triage: no risk trigger, T0. A new test in the suite is not a CI permission, dependency or release change.
