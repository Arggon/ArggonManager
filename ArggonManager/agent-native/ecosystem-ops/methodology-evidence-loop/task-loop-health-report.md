---
type: task
status: todo
id: task-loop-health-report
title: "Loop health numbers, rerunnable: npm run loop:report over the tracker"
parent: methodology-evidence-loop
labels: [telemetry, tooling, methodology]
created: "2026-12-20"
updated: "2026-12-20"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-loop-health-report.md
  Leaves live only under a story. id is the filename stem: task-loop-health-report.
  CLI `arggon create task loop-health-report` adds the task- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Loop health numbers, rerunnable: npm run loop:report over the tracker

## Context

Requested work: Loop health numbers, rerunnable: npm run loop:report over the tracker.

## Acceptance

- [ ] npm run loop:report -- --json prints every metric listed in the work-order comment, from the repository root
- [ ] An independent spot-check with plain rg and wc reproduces at least 3 metrics, and any drift from the 2026-12-20 reference values (approve 191, request-changes 40, items with a verdict 192) is explained by the window
- [ ] The baseline table for the d3 rule is recorded on this item
- [ ] The script is documented as a source in ArggonManager/docs/labs/telemetry-mining.md, not in agents.md
- [ ] No new CLI command, MCP or native tool surface, or schema change ships with it

## Notes

### 2026-12-20 @arggon-delivery-lead
Work order (Wave 1, s6) and risk triage at claim.

Goal: `npm run loop:report -- [--since YYYY-MM-DD] [--json]`, a pure read over the tracker modeled on `smoke/context-report.ts`. Human table by default, JSON for machines, tracker root auto-detected, kernel parsers for anything the kernel already parses.

Metrics: verdicts total and the approve/request-changes split; per-item verdict sequences; first-pass approval rate; items with two or more request-changes rounds and the maximum; share of verdicts carrying `reviewed:`; for verdicts dated 2026-10-10 or later the share carrying `expected:`/`observed:`/`exit` blocks and the share carrying `does NOT prove`; handoff count; tracker bytes, dated-comment bytes and share, largest item file; open leaves and how many carry a priority.

Reference values measured read-only on 2026-12-20 before this story was created: approve 191, request-changes 40, items with a verdict 192, first-pass approvals 160, items changed at least once 29, items with two or more rounds 8 (max 5), one `reviewed:` binding line, 16 `does NOT prove`, 389 handoffs, 689 tracker items, 57 open leaves. Drift is expected and is explained by the window.

Risk triage: no risk trigger, T0. Read-only script, one npm script line, one lab doc; no schema, CLI, MCP or native surface change.

### 2026-12-20 @arggon-delivery-lead
verdict: request-changes (one grammar, honest window, no lint-dodging imports)
reviewed: e6915fc3f51c7aa265bcdbd3657ede03d0d79aa6
- read: `smoke/loop-report.ts` in full (418 lines), the `package.json` line, the lab doc entry, PR #888 (436 added, 2 removed)
- works: `npm run loop:report`, `--json` and `--since 2026-10-10` exit 0 (maker run); rg spot-checks reproduce approve 190, request-changes 39, handoffs 387
- `reviewed:` metric settled: the script reports 0 bound verdicts on items. `rg -n "^reviewed: " ArggonManager/` finds exactly one line and it is the documentation example at `ArggonManager/docs/engineering.md:189`. The 2026-12-20 reference value of 1 counted that example. The script is right: zero real verdicts carry a binding.
- R1 (lines 32, 410 to 412): `acceptanceRows` and `classifyVerdicts` are imported and kept alive by two `void` statements under a comment that calls them a no-op reference. Remove the imports, or use them for a real metric.
- R2 (lines 205 to 221): the recent-verdict pass detects verdict blocks with a hand-written `verdict:` regex and a re-typed heading regex, while lines 172 to 195 use the kernel `parseVerdicts`. Two grammars in one report can disagree. Detect verdict blocks through `parseVerdicts` and take the heading from the kernel's own constant (export it from `lib/src/verdict.ts` if it is not exported; do not copy it). `datedBlocks` runs three times per item; run it once.
- R3 (line 214): `exit` is matched as the bare word while `expected:` and `observed:` are matched as grammar tokens. Match `exit:` the same way and state the definition in the lab doc.
- R4 (lines 173 to 194): under `--since`, `filtered[0]` is the first verdict inside the window, not the item's first verdict. An item with history R before the window and A inside it counts as a first-pass approval, which biases the d3 rule toward keep. Sequences, first-pass and multi-round metrics must use each item's complete history and include only items whose earliest verdict is dated on or after `--since`; name that cohort in the JSON and in the lab doc. Verdict totals and the `reviewed:` share keep counting verdicts dated inside the window.
- R5 (lines 250 to 258): an open leaf is any item without children, so a childless story counts. A leaf is type `task` or `bug`.
- R6 (lines 35 to 43): unknown arguments are ignored, so a mistyped `--json` prints the human table with exit 0. Reject unknown arguments with a usage line and exit 1.
- optional: `reviewed::` double colon (line 350); the `sinceMs` wrapper (lines 45 to 47); with `--since` the dated-comment share divides windowed bytes by all tracker bytes, label it.
- gates: lint, lint:structure, test:structure exit 0 (maker run); `npm test` exit 1 with 6 failures in `cli/src/tui.test.ts` and prose-format timing tests, reported pre-existing; to be confirmed by an independent base run before any approve.
