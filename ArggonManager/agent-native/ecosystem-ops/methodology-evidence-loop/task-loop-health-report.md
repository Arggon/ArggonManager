---
type: task
status: done
id: task-loop-health-report
title: "Loop health numbers, rerunnable: npm run loop:report over the tracker"
assignee: arggon-delivery-lead
branch: feat/task-loop-health-report
parent: methodology-evidence-loop
labels: [telemetry, tooling, methodology]
created: "2026-12-20"
updated: "2026-12-21"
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

- [x] npm run loop:report -- --json prints every metric listed in the work-order comment, from the repository root
- [x] An independent spot-check with plain rg and wc reproduces at least 3 metrics, and any drift from the 2026-12-20 reference values (approve 191, request-changes 40, items with a verdict 192) is explained by the window
- [x] The baseline table for the d3 rule is recorded on this item
- [x] The script is documented as a source in ArggonManager/docs/labs/telemetry-mining.md, not in agents.md
- [x] No new CLI command, MCP or native tool surface, or schema change ships with it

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

### 2026-12-20 @arggon-delivery-lead
Baseline table for the d3 rule (acceptance row 3). Measured with `npm run loop:report` at `4b7635b5d`, whose tracker snapshot is `main` at `420da5046` plus the claim commit. Every rate is over its named cohort.

All verdicts, no window
- verdicts 229: approve 190, request-changes 39
- cohort (items with a verdict) 188; sequences A 148, AA 11, RA 10, R 8, RR 5, RRA 2, AAA 1, RAA 1, RRAA 1, RRRRA 1
- first pass: approve 160 (85.1 percent), request-changes 28 (14.9 percent)
- items with two or more request-changes rounds: 9 (4.8 percent), maximum 4
- verdicts carrying `reviewed:` 0 of 229
- handoffs 387; tracker bytes 5,759,163; dated-comment bytes 3,050,161 (53.0 percent); largest item `task-zcode-goal-mode`, 134,081 bytes
- open leaves 57, 2 with a priority

Verdicts dated 2026-10-10 or later, the reviewer and verifier split
- verdicts 120: approve 111, request-changes 9; cohort 102
- first pass: approve 94 (92.2 percent), request-changes 8 (7.8 percent)
- items with two or more request-changes rounds: 1 (1.0 percent), maximum 2
- evidence tokens on those 120 verdicts: `expected:` 9 (7.5 percent), `observed:` 5 (4.2 percent), `exit:` 0, all three 0, `does not prove` 0
- handoffs 126

Against the 2026-12-20 brief, where two numbers disagree
- first-pass request-changes 28 of 188 (14.9 percent) against 29 of 192 (15.1 percent); items with two or more rounds 9 of 188 (4.8 percent) against 8 of 192 (4.2 percent). The brief counted `verdict:` lines loosely and total rounds; the script counts through the kernel grammar and request-changes rounds.
- `reviewed:` bindings 0 on real items. The brief's 1 is the documentation example at `ArggonManager/docs/engineering.md:189`.
- `does not prove` 0 on recent verdicts. The brief's 16 counts every occurrence anywhere, in any comment, at any date.
- `exit:` 0. The brief did not measure it. The first version of this script matched the bare word and reported 26, so 26 recent verdicts mention an exit in prose and none uses the `exit:` token.
- The recent-window first-pass rate (7.8 percent) is half the all-time rate the d3 rule quotes (15.1 percent). The rule stays as pre-registered; the product owner can read both numbers here.

What merged `main` should read once this wave closes, for the Gate A core-journey run
- 5 more items (the follow-ups filed today), so 697 loaded items
- 7 more verdicts: sequence RA on this item, on `task-kernel-refusals-name-the-remedy` and on `bug-goal-contract-unreadable-for-agent-held-claim`, and A on `task-friction-trigger-compliance-resweep`; so 236 verdicts (approve 194, request-changes 42), cohort 192, first pass approve 161 and request-changes 31, still 9 multi-round items, 7 `reviewed:` bindings
- 3 more handoffs on the story, so 390
- open leaves 62 before the flips and 58 after `s3` to `s6` read `done`
A difference from these numbers at Gate A is drift to explain, not noise to ignore.

### 2026-12-20 @arggon-delivery-lead
Correction to the prediction above, written the same day: a sixth follow-up was filed after that table (`bug-merge-recovery-doc-prescribes-merge-commit`). On merged `main` expect 698 loaded items, open leaves 63 before the flips and 59 after `s3` to `s6` read `done`. Every other predicted number stands.

### 2026-12-20 @arggon-delivery-lead
verdict: approve
reviewed: 931bbc780a1a8f6b147afb860e43ed8125bdbe9f
- read: `smoke/loop-report.ts` in full at `4b7635b5d` (cohort logic lines 162 to 186, recent-verdict detection 260 to 290, argument parsing 44 to 62), `smoke/loop-report.test.ts` (6 tests), the one-keyword change in `lib/src/verdict.ts`, the lab doc entry, PR #888. `897212bf5` and `931bbc780` change comment lines, two `describe` titles and lab doc lines only (verified by the filtered diffs).
- all six change requests met, and the three optional ones: no `void` imports; the kernel `COMMENT_HEADING` is exported and imported, not copied; a block is a verdict when `parseVerdicts` says so; `exit:` is a token like `expected:` and `observed:`; per-item metrics use each item's complete history for the cohort whose earliest verdict is in the window; a leaf is type `task` or `bug`; an unknown argument prints one usage line and exits 1.
- Lead runs at `4b7635b5d`, worktree root: `npm run loop:report` exit 0; `-- --json` exit 0; `-- --since 2026-10-10 --json` exit 0; `-- --jsn` exit 1 with `unknown argument '--jsn'; usage: npm run loop:report -- [--json] [--since YYYY-MM-DD]`.
- Lead independent counts with plain rg and find against the JSON: largest leaf file 134,081 bytes `task-zcode-goal-mode.md` (exact); open leaves 57 by frontmatter over `type: task|bug` (exact); handoff headings 389 by raw rg against 387 in the script, because 2 headings sit in files the kernel loader does not load; loose `^verdict:` lines 193 approve and 43 request-changes by raw rg against 190 and 39 in the script, because raw rg also counts fenced examples (2 in `ArggonManager/docs/engineering.md`) and values the kernel does not classify as verdicts.
- Maker runs: at `4b7635b5d`, `npm test` exit 1 with the 4 pre-existing `cli/src/tui.test.ts` failures and one `prose-format` timing test that passed alone (7 of 7); lint, lint:structure, test:structure, build, check:plugin exit 0. At the two later heads the loop-report tests (6) and lint exit 0.
- Surface: no CLI command, MCP or native tool, and no schema change. The kernel change is one `export` keyword; the plugin bundle carries its 3-line ripple.
- Comment review: a read-only pass flagged the reviewer-addressed tokens (`R1` to `R6`, `PR #888`, `review round`) and one false doc claim ("No retyped patterns anywhere"); all are gone. Findings on pre-existing comments outside this PR's lines were left alone.
- Acceptance: rows 1, 2, 4 and 5 met by the above; row 3 met by the baseline table comment.
- Unverified: the `--since` labels were read, not diffed.

### 2026-12-21 @arggon-delivery-lead
Impact class: Advisory. PR #888 documents a read-only report as a source in `ArggonManager/docs/labs/telemetry-mining.md`. No carrier, template or skill file changed, and no rule or gate changed.

### 2026-12-21 @arggon-delivery-lead
decide: d2, how verification evidence reaches the item

**The question.** The verifier role cannot write to the tracker at all, so the evidence of what was run (command, expected, observed, exit) reaches an item only when the lead retypes it. Should that stay, should the lead start pasting the verifier's blocks verbatim, or should the verifier gain the right to post evidence itself?

**Why it matters.** A verdict without its evidence cannot be checked later. Of the 129 verdicts since the reviewer and verifier split, `npm run loop:report` counts 15 with an `expected:` line, 11 with `observed:` and 4 with `exit:`; none carries `does NOT prove`. Two of the 15 and 11 only mention the words in prose, because the report counts mentions (`task-loop-report-token-match-line-anchored`). So about one verdict in ten carries usable evidence today.

**The options.**
1. The lead pastes the verifier's evidence blocks verbatim into the verdict. Documentation and prompt only; no permission change. Consequence: evidence lands without a new right, but it depends on the lead doing it every time.
2. The verifier gains an evidence-only comment grammar, parsed report-only. Consequence: evidence is first-hand and timely; it amends ADR 0021's rule that the verifier has no tracker write at all, and it changes the verifier contract of every adopter.
3. Status quo. Consequence: nothing changes and the evidence share stays where it is.

**The recommendation.** Option 1 now, re-measured with `npm run loop:report` after 30 further verdicts; option 2 only if option 1 shows no adoption.

**The strongest argument against.** Option 1 rests on the same compliance the friction trigger never got: an instruction that depends on someone following prose. Two sweeps found zero records from that instruction in 65 days.

**The default.** If no answer arrives by 2027-01-17, option 1 is filed as a follow-up item and started. Option 2 is not started without a `decided:` comment.

### 2026-12-21 @ses_d67bb7834ffeeS4eWAdTHwklYK
decided: option 1 now: the lead pastes the verifier's evidence blocks verbatim; re-measured after 30 further verdicts; option 2 only if option 1 shows no adoption (product owner, in session 2026-12-21; the owner's words: "acepto recomendacion para d2").
Reason on record: evidence reaches the item without a new right for the verifier, and the re-measure, not the lead's impression, decides whether prose compliance is enough.
Scope: the rule's home is the verdict convention in `ArggonManager/docs/engineering.md`, one grammar and no new format; option 2 stays closed until the re-measure says otherwise. The answer was given to the product manager in its session, so the lead records it here as `task-adr-0019-resolve-proposed-status` does; the work is `task-verdict-carries-verifier-evidence`, the measurement `task-evaluate-d2-evidence-adoption`.
