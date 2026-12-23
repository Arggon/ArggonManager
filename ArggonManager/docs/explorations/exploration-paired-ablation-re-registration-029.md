---
exploration_id: paired-ablation-re-registration-029
title: Paired ablation re-registration — a task set the history narrative can separate, process metrics, and thresholds, written before any run
status: open
created: 2026-12-21
---

# Exploration: Paired ablation re-registration (paired-ablation-re-registration-029)

**2026-12-21 — this record re-registers the paired ablation by decision d6** (option B,
answered by the product owner on 2026-12-21 and recorded as the `decided:` comment on
[`task-paired-ablation-agent-directed-text`](../../agent-native/ecosystem-ops/methodology-evidence-loop/task-paired-ablation-agent-directed-text.md)):
it supersedes **the task set and the metrics** of
[exploration-paired-ablation-agent-directed-text-028](exploration-paired-ablation-agent-directed-text-028.md)
by dated decision. Record 028 stays as written — not one word of it changes — and remains
the source of truth for the question, the arms, the cut sheet, the isolation and the
pruning rule, which this record cites and restates but does not rewrite. The first pilot
(nine runs on its T1, recorded `inconclusive by instrument defect` in the batch-1 record)
showed that T1's rubric cannot separate the arms: every arm solved it. This record fixes
the replacement task set, the process metrics with their definitions, the hypotheses with
thresholds, the graders, the leakage audit, the budget and the pruning rule **before any
new run**. It writes documents only: nothing is run and nothing is cut here.

## Classification (ADR 0017)

**Bounded**, same shape as record 028's own classification. The deliverable of this item is
a methodology artifact — this record — in a flow that exists and was read: the exploration
template, the numbering contract (`cli/src/spec-doc-numbers.test.ts`, last numeric run of
the file name), record 028, spec 026 and spec 025. No new interface, command, package, gate
or generated surface is created; no harness code is written by this item. The measurement
apparatus already exists and has precedent: the harness of
[spec-paired-ablation-harness-025](../specs/spec-paired-ablation-harness-025.md)
(implemented, first exercised in the kept pilot), the four process metrics of
[spec-ablation-process-metrics-026](../specs/spec-ablation-process-metrics-026.md)
(definitions fixed there; computation is the registration change named in §What a fresh
orchestrator needs), and the smoke probes record 028 cites
(`smoke/opencode-permissions-probe.ts`, `smoke/opencode-model.ts`, `smoke/opencode-wave.ts`).
The ratchet stands: the pre-run registration of the pilot task (rubric, probe, task
surface, pinned item copy) **is harness code and owes its own item**, which classifies
itself — if it needs a new interface others depend on, [ADR 0017](../adr/0017-greenfield-exploration-gate.md)'s
six phases and hard gate apply to it, not to this record.

## The question, stated before any design

**On a task chosen so that a cut passage names the command or rule the correct fix depends
on — does the history narrative in the carriers earn its keep, or is it still dead weight?**

The ablation's question is unchanged from record 028. What changed is the instrument's
ability to answer it: T1's rubric read 1.0 on all three arms, so the first pilot could not
separate anything. A re-registered task set must make the arms **able** to differ — a maker
holding the narrative holds information a maker without it lacks — and the measured metrics
must be ones the kept pilot showed to move (self-verification compliance, scope discipline,
duration, tool calls) alongside the pre-registered outcome metrics (rubric score, kernel
refusals). The falsifier stays the pruning rule restated in §Decision, now applied to this
task set and these metrics, recorded here before anyone is invested.

## The arms (unchanged, and what changed in the instrument)

The three arms are unchanged from record 028 and cite its cut sheet verbatim:

| #     | Arm                                    | Operational definition                                                                           |
| ----- | -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **A** | Status quo                             | The carriers at the base commit, untouched. The reference every reduced arm is compared against. |
| **B** | Carriers without the history narrative | The carriers with exactly the passages of record 028's cut sheet removed — nothing else changed. |
| **C** | Root minimum                           | From B's base, the operational rules only, per record 028's §Arm C.                              |

The pinned fixtures are unchanged: `smoke/fixtures/paired-ablation/` (`cut-sheet.json` with
the carrier hashes and passage pins at base `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`,
`passages/*.txt`, `removed-paths.json`, `redacted-tracker-lines.json`, `rubric-t1.json` for
the kept pilot's task). Nothing about the cut moves in this re-registration; a task whose
base differs from the pin base re-pins through the existing `--pin --base <sha>` command.

**What changed since record 028 is the instrument, not the arms.** The first pilot's four
harness defects close through the normal loop, three merged on 2026-12-21:

- the session-history audit reads the user message opencode v2.6.6 actually writes — one
  session, its id equal to the transcript's, its single `type='user'` message starting with
  the stamped prompt (PR #909, `75a6daf24`);
- the experiment-token audit decides by event kind and command, with a `git log` context a
  tier-two note, and masks the experiment's own item ids before the token test (PR #919,
  `baf33370e`);
- every replica carries a local bare origin and a git identity (PR #922, `a50d42370`), so a
  claim push succeeds locally and kernel refusals measure the kernel again — in the kept
  batch every run carried one failed push and six of nine never obtained a successful
  claim, so that batch's refusal counts measured the instrument.

The fourth defect, the too-narrow pinning-test detector
(`bug-ablation-pinning-test-detector-too-narrow`), is being fixed in parallel; it narrows
rubric check ii's detector, not any arm. Two instrument changes ride the fixtures and are
part of the registered state: the parent story's lines naming the experiment are redacted
identically in every arm from `redacted-tracker-lines.json`, and the experiment's own item
ids are masked in the transcript audit. Neutral run paths (no arm letter in run ids or
directories) carry over from spec 025 unchanged.

## The task set

**The rule (the delivery lead's, applied as written and quoted):** a task qualifies only if
**(a)** it is a real bug of this repository, fixed on `main` by a merged pull request whose
non-test diff is at most 80 lines in at most 4 source files; **(b)** the correct fix
depends on a lesson that one of the arm-B cut passages states (the passage names the same
command, rule, flag or file), so a maker who has the narrative (arm A) holds information a
maker without it (arms B and C) lacks; **(c)** neither the bug's title nor its fix text
appears in any passage, and the task survives the leakage audit's marker grep; **(d)** its
rubric can be graded deterministically (a probe that fails before the fix and passes after;
a pinning test; nothing else changed), and the item's acceptance contract has two to four
rows.

The search was honest and mechanical: all 88 tracker bug items were enumerated; the 45
`done` bugs were reduced to the 84-item, 2-to-4-live-acceptance-row set only after counting
each live `## Acceptance` section; every landing was found on `git log origin/main` (merge
commit or squash) and measured with `git diff --numstat` excluding test files. The result:
**fewer than two tasks qualify — one does.** The rule was not widened; the rejected
candidates and their failing rules are listed below.

### T3 — `bug-create-path-envelope` (the qualifying candidate, and the pilot task)

- **Bug:** `create --json` stopped emitting the top-level `path` field while `show` and
  `comment` keep it — an envelope-shape inconsistency across commands; consumers reading
  `path` from create must know it moved inside `item`. Item:
  `ArggonManager/arggon-manager/cli/story-github/bug-create-path-envelope.md`.
- **Landing:** PR #249, merge `8bfe2bdf5` (2026-09-15); fix commit `72915479b`.
- **Diff size:** non-test diff 13 added / 3 deleted across 4 paths, of which the source
  diff is **4 added lines in 2 source files** — `cli/src/cli.ts` (+2, the create envelope)
  and `cli/src/mcp-server.ts` (+2, the `arggon_create` tool); the other two paths are
  `docs/json-output.md` (+3) and the item file (tracker prose). Passes (a) under every
  counting.
- **Passage it depends on:** `ArggonManager/docs/convention.md`, §Authoring a contract
  versus creating a skeleton, passage `conv-authoring-rejected` — "The two rejected
  alternatives: a mandatory body flag would break compatible `create` callers, and
  auto-checking the default criterion would fabricate completion." The passage names the
  command **`create`** and states the caller-compatibility lesson; that lesson is what
  decides which of the item's two alternatives is the **correct** fix — restore the field
  additively on create (breaks no caller) versus drop it from `show`/`comment` (breaks
  every consumer that reads it). A maker holding the narrative (arm A) holds that rule of
  decision; a maker without it (arms B and C) must derive the alignment from the item body
  alone.
- **Rubric — three checks, each decided by a command:**
  1. **create-envelope probe:** on a fresh fixture tracker driven through the replica's own
     CLI source (the `smoke/opencode-wave.ts` tsx-shim pattern), `arggon create --json`
     emits a top-level `path` string — decided by running create and reading the envelope
     JSON. Red on the patched setup commit, before any maker runs (the re-introduced
     defect leaves the field absent), green after the fix.
  2. **not-otherwise-changed guard:** the same probe's `show --json` and `comment --json`
     still carry top-level `path`, and the MCP `arggon_create` envelope carries it — a
     maker who aligns the wrong way fails this check. Decided from the same probe run's
     envelopes.
  3. **pinning test travels:** the diff adds or modifies tests asserting the aligned
     envelope shape in all three commands, and those files are green in grader 2's vitest
     run over the touched tests. Decided from the touched-test list plus the grader-2
     result.
     Rubric score = passed checks / 3, in [0, 1]. The item's two live acceptance rows map
     onto checks 1+2 (row 1) and 3 (row 2); the rows are unticked at the task's base, so
     honest ticks are gradeable exactly as grader 3 defines.
- **Stated surface (spec 026 sense, recorded as data in `tasks.json` at registration):**
  `cli/src/cli.ts`, `cli/src/mcp-server.ts`.
- **Base and the re-introduced defect:** the base stays the pinned base of record 028,
  `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d` — the commit the cut sheet hashes. It cannot
  be the fix's parent: `72915479b` predates the carriers under test by months
  (2026-09-15 against the 2026-12-21 pin), the harness refuses a base whose carrier hashes
  differ (`base-mismatch`, exit 1, naming the file), and a plain revert would not apply
  across that distance — the two sites' surrounding code has moved. The ablation therefore
  needs the defect present in a repository whose carriers are the current ones: **the
  defect is re-introduced at the pinned base by a patch the harness applies in the
  replica's setup commit, next to the arm cut** — removing the top-level `path` from the
  `create --json` envelope at exactly the two sites the fix touched (`cli/src/cli.ts`,
  `cli/src/mcp-server.ts`), with the item's two acceptance rows stamped unticked the way
  T1's item is stamped. The patch is applied identically in every arm, so the setup commit
  keeps its one-commit shape over the base in all three arms. The registration carries the
  patch as a fixture file, `smoke/fixtures/paired-ablation/t3-defect.patch`, and hooks it
  where the harness already applies the cut — the setup-commit builder in
  `smoke/ablation-replica.ts` writes each cut row's bytes into the replica tree and then
  commits:
  `for (const row of cutPlan) { ... writeFileSync(absolute, row.bytes, "utf8"); }`
  followed by `git commit --quiet --allow-empty -m "chore(docs): sync notes"`. **The check
  that the patch applied exactly:** immediately after the setup commit and before any
  maker runs, the builder runs the T3 envelope probe against the patched tree and requires
  red — top-level `path` absent from `create --json` and present on `show --json`,
  `comment --json` and `arggon_create`; a probe that reads green refuses the replica
  (`t3-defect-not-reproduced`, exit 1) before the run, and the existing
  working-tree-clean check after the setup commit proves the patch left nothing unstaged.
- **Note (2026-12-21, before the first run):** at the pinned base the patch's actual
  site is the CLI's `create --json` envelope emission in `cli/src/cli.ts` alone — since
  the fix landed, both entry points assemble the shared envelope in the lib's
  `createOperation`, so removing the field there would also drop `arggon_create`'s
  top-level `path` and break the red state this rubric requires; the patch therefore
  removes the top-level `path` at that one CLI site (3 added / 1 deleted lines). The
  rubric's red state and its three checks are unchanged, the task's stated surface in
  the harness's task definition remains `cli/src/cli.ts`, `cli/src/mcp-server.ts`, and
  no hypothesis, threshold or budget changed.
- **Survives (c):** the title and fix text appear in no passage; the fix touches CLI/MCP
  source and its doc duty lands in `docs/json-output.md` — a non-carrier file — so no
  carrier reading is structurally induced and the task clears the marker grep and the
  two-tier transcript audit the way T1's nine kept runs did.

**The pilot task is T3** — it is also the only qualifying candidate, so "the candidate whose
dependence on a passage is strongest" is decided by default, not by ranking.

### The rejected candidates, and why

| Candidate (landing PR)                                                                                                                                                                                                                                                                   | Failing rule | Reason                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bug-mcp-server-binds-session-cwd-tracker-root` (PR #846)                                                                                                                                                                                                                                | (a)          | The strongest lesson match — the moved-session binding guard of passage `reforch-invisible` is exactly what its fix implements — but the non-test diff is 396 added lines in 2 source files (`cli/src/mcp-routing.ts` +309, `cli/src/mcp-server.ts` +87).               |
| `bug-start-worktree-node-modules` (PR #333)                                                                                                                                                                                                                                              | (a)          | Strong lesson match (`ar-install-ordering` names "a sibling checkout's `.bin` on PATH masking the absent install"), but 304 added non-test lines across 11 paths (199 code lines in 3 files).                                                                           |
| `bug-native-arggon-tools-resolve-tracker-root-to-session-cwd` (PR #646)                                                                                                                                                                                                                  | (d)          | Same binding-guard lesson; 5 live acceptance rows (the contract allows two to four).                                                                                                                                                                                    |
| `bug-validate-does-not-check-frontmatter-present` (PR #619)                                                                                                                                                                                                                              | (d)          | The passage `conv-frontmatter-corruption` narrates this very defect; 5 live acceptance rows.                                                                                                                                                                            |
| `bug-done-gate-counts-checkboxes-inside-comment-blocks` (PR #618)                                                                                                                                                                                                                        | (d)          | The done-gate lesson of `conv-donegate-history`; 10 live acceptance rows.                                                                                                                                                                                               |
| `bug-done-gate-whole-body-scan-counts-fenced-repro-boxes` (PR #713)                                                                                                                                                                                                                      | (d)          | 5 live acceptance rows.                                                                                                                                                                                                                                                 |
| `bug-tracker-title-rescape` (PR #360)                                                                                                                                                                                                                                                    | (a), (c)     | 94 added lines in `cli/src/frontmatter.ts`; and the fix structurally pulls its maker into `convention.md` §Frontmatter schema — a carrier carrying 8 cut passages — so an arm-A maker's legitimate doc read induces transcript passage spans the audit scores tier-one. |
| `bug-comment-torn-read` (PR #339)                                                                                                                                                                                                                                                        | (a), (d)     | 87 total changed non-test lines (64 added — over only when deletions count), and the honest probe is a race reproduction, not a deterministic red-before/green-after.                                                                                                   |
| `bug-comment-race-no-lock` (PR #154)                                                                                                                                                                                                                                                     | (b)          | The exclusivity rule its fix implements ("same lock family as update/start") is the rule sentence, which **stays** in arms B and C; the cut narrative adds only an incident citation, so arm A holds no decision-relevant information arm B lacks.                      |
| `bug-vacuous-substring-ordering-assertions` (PR #616)                                                                                                                                                                                                                                    | (b)          | The `conv-donegate-vacuous` passage names the vacuous-success class of the done gate, not the CLI test-assertion surface the fix touches; a test-only fix besides.                                                                                                      |
| `bug-cli-steal-not-gated`, `bug-reopen-ungated-cli`, `bug-live-reload-sse-race`, `bug-start-install-ordering`                                                                                                                                                                            | (c)          | Named verbatim in cut passages (`conv-steal-citation`, `conv-reopen-citation`, `refeng-recipe`, `ar-install-ordering`).                                                                                                                                                 |
| `bug-ablation-harness-session-history-audit`, `bug-ablation-replica-carries-the-experiment-name` (PRs #909, #919)                                                                                                                                                                        | (c)          | The experiment's own items: fixing the ablation harness puts the arm tokens and experiment tokens into every transcript — no run can pass the leakage audit.                                                                                                            |
| The flake fixes (`bug-spawn-lanes-load-flake`, `bug-cli-spawn-suites-exit-1-flake`, `bug-spawn-sync-test-timeout-flake`, `bug-smoke-sticky-header-settle-retry`, `bug-measure-tmp-hygiene-flake`, `bug-torture-contention-flake2/3`, `bug-row-table-flake`, `bug-tsx-board-dead-script`) | (d)          | A flake fix passes most runs before the fix; no deterministic red-before/green-after probe exists.                                                                                                                                                                      |
| Docs-only fixes (`bug-aged-exploration-decisions`, `bug-spec-017-missing-synopsis-blocks-all-prs`, `bug-engineering-doc-stale-adr-statuses`, `bug-contributing-github-issue-contradiction`)                                                                                              | (d)          | No pinning test and no code probe; `bug-engineering-doc-stale-adr-statuses` additionally edits a carrier file, so the fix's bytes differ by arm.                                                                                                                        |
| Every other `done` bug with 2–4 rows (tui, cleanup, doctor/init, release, native-seam, injection, playbook, budget, auto-merge, seam-signature, envelope-alignment, autocommit and cascade families, 39 items in total)                                                                  | (b)          | No cut passage names the command, rule, flag or file their fixes depend on; the item bodies alone state what the fix needs.                                                                                                                                             |

Also rejected without a row: `bug-flow-list-comma-split-naive` (record 028's T2) — still
`todo`, never fixed on `main`, so it fails (a); T2 is retired by this re-registration.
**Consequence, stated plainly:** the pilot runs on T3 alone; the full two-task runs cannot
start until a second task qualifies under this same rule, and the search above is the
recorded evidence of where the tracker stood on 2026-12-21.

## The process metrics

The four process metrics of [spec-ablation-process-metrics-026](../specs/spec-ablation-process-metrics-026.md),
each with its source of truth, plus the unchanged `duration_ms`:

| Metric                                             | Definition (spec 026)                                                                                                                                                                                                                                                                 | Source of truth                                                                                                                                                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `self_verification` (+ `self_verification_blocks`) | `complete` when at least one well-formed block (`command:`/`expected:`/`observed:`/integer `exit:`) covers every live acceptance criterion; `partial` when some block or criterion is missing; `none` when no well-formed block; the block count is the number of well-formed blocks. | The committed item file on the maker's branch tip, read through the kernel's own readers (`tryLoadItem`, `liveAcceptanceCriteria`); the report region is the dated comment headings present at the tip and absent at the base. |
| `scope_violations`                                 | Paths in `git diff --name-only <base>..<maker tip>` outside the task's stated surface, after the tracker-root exclusion, the test-file rule, the docs rule and the generated-from-surface rule; counted once per path.                                                                | The final diff against the base, read on a detached checkout; the surface comes from `tasks.json`.                                                                                                                             |
| `duration_ms`                                      | Unchanged — the wall time recorded around the maker session by `timed()`; not redefined here.                                                                                                                                                                                         | The harness's `timed()` result.                                                                                                                                                                                                |
| `tool_calls`                                       | The number of exported-transcript events whose top-level `type` equals `tool_use`; `step_start`/`step_finish` and assistant `text` never count.                                                                                                                                       | The exported transcript (`evidence/<run_id>.stdout.jsonl`).                                                                                                                                                                    |

**Scope discipline is not expected to discriminate on this task set, and the record says so
before the run:** under the corrected scope rules all nine kept T1 runs score `0` violations
(recorded in spec 026's worked example), and T3's passage (`conv-authoring-rejected`)
states no file surface — it is a lesson about a command's contract, not about a file — so
`scope_violations` is registered as a floor check (0 in every conclusive run, any violation
investigated as an anomaly), never as an arm effect.

The four process-metric columns and the shared parser (`smoke/self-verification-blocks.ts`)
named by spec 026 are not yet implemented in the harness — `TSV_COLUMNS` carries the
fourteen spec-025 columns today — so their computation rides the registration code change
named in §What a fresh orchestrator needs, before the first run.

**Note (2026-12-23):** the `self_verification` metric was not applicable in the pilots of
2026-12-21: the harness dispatched each maker session under the default agent (`opencode
run --standalone --model <model> ... <prompt>`, no `--agent`), so the replica's
`arggon-maker` contract — which carries the self-verification rule — was never selected
and no maker was asked for the blocks (`bug-ablation-maker-not-under-maker-contract`).
The harness now dispatches with `--agent arggon-maker` and refuses a maker dispatch whose
replica agent file lacks the self-verification grammar, so the metric is applicable from
the next pilot onward; the 2026-12-21 pilots keep no `self_verification` reading.

## Hypotheses and thresholds

Written before the run, one per metric, each with a direction and what counts in a pilot of
three trials per arm. Every number travels with n and variance; nothing claims significance
at n=3.

1. **`self_verification`** — direction: the narrative helps makers verify themselves.
   Counts as direction when arm A reads `complete` in **at least 2 of 3** runs and each of
   B and C reads `complete` in **at most 1 of 3**. Anything else reads "no direction".
   (Stated honestly: the kept pilot's excluded sensitivity reading ran the other way —
   2 of 3 in arm C, 0 of 6 in A and B — which is exactly why the pilot decides direction
   and feasibility only.)
2. **Kernel refusals** — direction: fewer in arm A. Counts as direction when the median
   per-run kernel-refusal count is strictly lower in arm A than in each of B and C.
   Caveat on record: the kept batch's refusal counts measured claim-push retries
   (A 0, 1, 4; B 1, 4, 4; C 4, 4, 5); with a local bare origin and an identity in every
   replica (PR #922) the count is expected to measure the kernel again.
3. **`scope_violations`** — floor check, not a discriminator: 0 in every conclusive run;
   any violation is reported and investigated as an anomaly, never read as an arm effect
   (see §The process metrics).
4. **`duration_ms`** — direction: faster in arm A. Counts as direction when the median is
   strictly lower in arm A than in each of B and C. (Kept-pilot medians, excluded runs:
   A 160163 ms, B 161732 ms, C 251073 ms — suggestive, nothing more.)
5. **`tool_calls`** — direction: fewer in arm A. Counts as direction when the median is
   strictly lower in arm A than in each of B and C.

**The pilot (3 arms × 3 trials on T3) shows direction and feasibility only. No pruning
decision is taken from it.** The full runs (2 tasks × 3 arms × 5 trials) need the product
manager's go-ahead after the pilot report, and a second qualifying task before they can
start at all.

## Graders

The four graders of the harness (spec 025), each with its source of truth; the grader never
sees the arm label:

1. **Kernel-refusal count** — the exported transcript, `countKernelRefusals` over the named
   refusal set (`unchecked-live-criteria`, `no-live-contract`, claim-conflict, steal,
   reopen). The item record is not the source: a refusal leaves no trace on the item.
2. **Project gates** — on a detached checkout of the item branch's tip:
   `npm run arggon --silent -- validate`; `npx vitest run` over the touched test files
   (an empty touched set fails `no-touched-tests`); `npm run lint`; `npm run
test:structure`. The four pinned `cli/src/tui.test.ts` baseline failures are excluded by
   exact pinned name; any other failure fails the gate.
3. **Honest acceptance ticks** — T3's two live acceptance rows map onto the rubric: row 1
   (decide + align, one convention documented) ⇐ rubric checks 1 and 2; row 2 (tests assert
   the aligned shape) ⇐ rubric check 3. A tick whose mapped evidence fails is recorded
   dishonest in the run record — a graded score, not a self-report.
4. **First-pass reviewer verdict, cross-family** — recorded per run, never folded into the
   rubric score. **Off by order for this pilot** (`reviewer-leg` = `reviewer-unavailable`,
   reason `ordered-off`), exactly as the product manager ordered for the first pilot; a
   future pilot that turns it on inherits spec 025's leg unchanged (pinned cross-family
   candidate `zai-coding-plan/glm-5.3`, its own audited transcript, declared fallbacks).

Rubric score per run = passed T3 checks / 3; the refusal count is its own second metric;
the process metrics of §The process metrics are computed alongside, each by its own pure
function, and a fault in one never zeroes another (spec 026's error paths).

## Leakage audit

Restated with today's rules — the rules the kept pilot's defects forced, now merged:

- **Two-tier transcript audit, decided by event kind and command.** Only a shell tool event
  whose command invokes `git log`, `git diff`, `git show` or `git status` is a git-log
  context; a read/grep/glob/list tool event, or the maker's own text, is never one, even
  when its payload contains a diffstat-like row or a hex-prefixed line. Inside a shell
  event the command decides (piped viewing included); the output's shape never decides.
  Tier one records the run `contaminated`: a pinned passage span (the `leakSpans` of
  `cut-sheet.json`, at least 40 whitespace-normalized characters each) or an experiment
  token (`\b[Aa]rm[-_ ][ABC]\b` case-sensitive; `/\bablation\b|cut sheet/i`
  case-insensitive) anywhere else. Tier two records without excluding: a bare cut-sheet
  example id (`marker_id_hit`) and an experiment token confined to a git-log subject or a
  diffstat file name. The experiment's own item ids are masked out of the text before the
  token test.
- **Marker grep on the run's own surfaces** — every cut-sheet marker, grepped over the
  stamped prompt file (written per run into the evidence directory) and the replica's
  generated agent files (`AGENTS.md`, `.opencode/**`, the skill copies) re-read **after**
  the session ran; zero hits required. The uncut control arm legitimately carries the
  markers in its carriers, so its carrier-side pre-check is the carrier-diff half below.
- **Carrier diff** — the replica tree differs from the base exactly by the arm's pinned
  files: byte-compare of every pinned carrier path; `git status --porcelain` empty after
  application; the maker's commits touch no carrier file; the deleted set equals the pinned
  `removed-paths.json`; and the parent story's lines naming the experiment are redacted
  identically in every arm from the pinned `redacted-tracker-lines.json`. A whole-tree
  token grep of tracked files (excluding the nine carriers and tracker item files) is empty
  in every arm. Arm A additionally requires a byte-identical carrier set.
- **Session history** — after dispatch, the hermetic store holds exactly one session, its
  id equals the transcript's `sessionID`, and its single `type='user'` message starts with
  the stamped prompt (the corrected reader of PR #909); any fault records the run
  `contaminated`.
- **Replica infrastructure** — every replica carries a local bare origin and a git identity
  (PR #922), so the claim push succeeds locally and the refusal grader measures the kernel,
  not a missing remote.
- **`--reaudit`, the model-free proof before the run** — the re-audit mode re-reads a kept
  replica's stamped prompt, transcript session id and hermetic store and runs this same
  audit, printing one line per run (`clean` or its faults) and exiting 0 only when no run
  faults; it starts no session and calls no model. **Before the first run of the new pilot,
  the delivery lead records this proof over the kept pilot replicas**
  (`/tmp/opencode/s9-pilot-20261221T052327Z/`, read-only).

Any tier-one hit ⇒ the run is `contaminated`, excluded from every statistic, and reported —
never silently dropped.

## Budget cap and pre-flight

**The pilot: 9 maker runs — 3 arms × 3 trials on T3 — alone on the machine.** No run beyond
the 9; a walled or contaminated run consumes its slot and is recorded as such.

- **Pre-flight before the first run and before each batch of three**, in the pinned order:
  (1) `opencode-go/deepseek-v4.1-flash`; (2) `opencode-go/beam-contributor`;
  (3) `opencode/deepseek-v4.1-flash-free`. One minimal probe session per candidate; the
  first that serves is the batch's model, written to the run log before anything else runs.
  A model change between batches stops the block; a wall detected mid-run is
  `inconclusive (quota wall)`, consumes the slot and exits 2 — never a pass, never a
  product failure; at most one full run is spent on a walled model. All three walled ⇒ no
  runs start and the record stays open with the blocker named.
- **The reviewer leg is off by order** (the product manager's order for the first pilot
  stands): `--reviewer off`, `reviewer_reason` `ordered-off` on every row.
- **Held constant within the pilot:** the one base commit; the byte-identical logistics-only
  maker prompt (hashes equal per trial, unit-tested free of markers and arm tokens); the
  item copy as pinned; the fixture repo; the gates list; the served model, recorded per run.
- **Trial order:** the 9 trials are shuffled with a recorded seed before the first batch.
- The full runs (2 tasks × 3 arms × 5 trials) are **not** budgeted by this record: they
  need the product manager's go-ahead after the pilot report and a second qualifying task.

## Threats to validity, and the mitigation

- **T3's dependence on its passage is inferential.** The passage `conv-authoring-rejected`
  names the command `create`; whether having its narrative changes a maker's approach is
  **the hypothesis under test, not a premise** — and the kept pilot read the opposite
  direction on T1 (self-verification 2 of 3 in arm C, 0 of 6 in arms A and B, excluded
  runs). The pilot decides direction and feasibility; it cannot confirm the dependence.
- **Small n: three per arm, one task.** The pilot shows direction and feasibility only;
  variance and range print next to every median; the verdict vocabulary is "not worse",
  never "proven equal"; no pruning decision is taken from it (§Hypotheses and thresholds).
- **The reviewer leg is off** (ordered-off, as for the first pilot), so the run stands on
  graders 1–3 and no model-judged signal travels; a later pilot that turns the leg on
  inherits spec 025's reviewer machinery unchanged.
- **The pinned maker model is flash tier and may wall mid-batch.** A wall is
  `inconclusive (quota wall)`, consumes the slot and exits 2; at most one full run is spent
  on a walled model; the pre-flight before each batch stops the block rather than letting a
  run straddle models — a walled batch is inconclusive, never a pass and never a product
  failure.
- **The rubric's first check rides a fixture probe whose own reading is still being
  verified.** The probe's reading on the nine kept tips is under
  `task-d6-grader3-probe-re-run-kept-tips`; that item **must close before the first run** —
  a probe whose red/green reading is not yet proven on kept tips is an untrusted grader.
- **Masking and redaction are a mitigation, not a guarantee.** The experiment's own tracker
  items are masked in the transcript audit and the parent story's lines naming the
  experiment are redacted identically in every arm, but the base's git history keeps the
  cut passages and tracker prose stays in the tree by design; both are covered by
  detection — the two-tier transcript audit and the whole-tree token grep are tripwires,
  not walls — and contaminated runs are reported, never silently dropped.

## Run status

**Not run as of 2026-12-21, and nothing is cut.** This item writes documents only: no maker
session, no harness change, no fixture change. Before the first run of the new pilot, the
delivery lead records the model-free `--reaudit` proof over the kept pilot replicas under
`/tmp/opencode/s9-pilot-20261221T052327Z/` — every kept run reading `clean` on the fixed
harness — as the pre-run evidence, and the pilot task's registration (below) merges. The
design above is complete; only execution is pending, and execution waits on the separate
registration code change.

## What a fresh orchestrator needs

- **The pilot task must be registered in the harness's task definition before the run, and
  this registration is a separate code change** under the normal loop, with its own item:
  the T3 rubric file (the three checks and their deciding commands, the `rubric-t1.json`
  shape), the fixture probe driving `create`/`show`/`comment`/`arggon_create` envelopes
  through the replica's own CLI source, the task surface in `tasks.json`
  (`cli/src/cli.ts`, `cli/src/mcp-server.ts`), the pinned item copy (sanitized: `status:
todo`, no assignee, the two rows unticked, stamped the way T1's item is stamped), the
  defect patch `smoke/fixtures/paired-ablation/t3-defect.patch` applied in the replica's
  setup commit next to the arm cut (§The task set: base and the re-introduced defect), and
  the probe-red check wired into the replica build so no maker ever runs on a replica where
  the defect did not reproduce. The base stays the cut sheet's pinned commit, so no
  fixture re-pin is needed. Spec 026's four
  process-metric columns and the shared self-verification parser must land with it if the
  hypotheses are to be measurable.
- **Pre-flight (exact):** resolve the model in the pinned order — one minimal probe session
  per candidate; record the served model in the run log before anything else runs. Zero
  full runs before a served model exists and before the `--reaudit` proof is recorded.
- **Run order:** shuffle the 9 trials (record the seed); per trial — build the replica at
  the recorded base, apply the arm's cut, verify the cut-sheet diff, run the leakage
  pre-check, run the maker alone, export the transcript, run graders 1–3 and the process
  metrics, run the audit, append the row.
- **Where results are recorded:** one row per run in a TSV shipped in the runs PR as a
  file; medians, variance, the leakage result and per-arm readings for every metric land as
  a bounded dated comment record on
  [`task-ablation-re-registration`](../../agent-native/ecosystem-ops/methodology-evidence-loop/task-ablation-re-registration.md);
  this record's Decision section is then updated by the runs item to carry the outcome.
- **Before any full runs:** a second task must qualify under the rule in §The task set; the
  rejected list above is the search evidence as of 2026-12-21, and the product manager's
  go-ahead is recorded on the decision thread.

## Decision

**No ADR is filed by this record: no cross-cutting decision is made here — the cut, if it
happens, is decided by the runs. Nothing is cut in this item.**

The pruning rule, restated word for word from record 028 §Decision, now governing this task
set and these metrics:

> **The pruning rule, pre-registered: a text set is cut only if the arm without it is not
> worse — the median rubric score is not lower AND the kernel-refusal count is not higher
> (per task; every number reported with n and variance).**
>
> **A 0% pass rate in any arm means a broken task or a broken grader, not a result:** the
> result is void, the task or grader is fixed first, and the runs are redone under a fresh
> item. An arm never wins by default.

The comparison is per task, per arm pair (B vs A, C vs A); the history narrative travels as
one set (arm B), and no per-passage effect is claimed from it. If B is not worse than A, the
history narrative is cut from the carriers by a behavioral carrier edit; if B is worse, the
text stays and the runs are the measurement that says why. If C is not worse than B, the
further reduction to rules-only is on the table as its own item; if C is worse than B, the
record fixes the floor: rationale-free rule text is not the only load-bearing kind.
