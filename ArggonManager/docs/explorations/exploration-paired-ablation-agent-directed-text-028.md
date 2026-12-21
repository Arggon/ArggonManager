---
exploration_id: paired-ablation-agent-directed-text-028
title: Paired ablation of agent-directed text — can the history narrative be cut from the carriers without making agents worse?
status: open
created: 2026-12-20
---

# Exploration: Paired ablation of agent-directed text (paired-ablation-agent-directed-text-028)

Pre-registered design for
[`task-paired-ablation-agent-directed-text`](../../agent-native/ecosystem-ops/methodology-evidence-loop/task-paired-ablation-agent-directed-text.md)
(parent story `methodology-evidence-loop`). This record writes no harness code and runs
nothing: it fixes the question, the three arms, the task set, the graders, the isolation,
the budget cap and the pruning rule **before** any run, so the result cannot be shaped
after the fact. Grounded 2026-12-20 in this item's worktree; every file and heading named
below was read that day.

## Classification (Phase 0 — the gate, walked first)

**Bounded.** The deliverable of this item is a methodology artifact — this record — in a
flow that exists and was read: the exploration template (`templates/exploration.md`), the
numbering contract (`cli/src/spec-doc-numbers.test.ts`, last numeric run of the file name),
and the two most recent records (027, 026). No new interface, command, package, gate or
generated surface is created; no harness code is written by this item.

**Precedent for the measurement apparatus** (Phase 2 — the follow-up harness has a flow to
read, it is not greenfield-by-default): `smoke/opencode-permissions-probe.ts` (hermetic
fixtures, expected/observed/exit/does-NOT-prove recording, skip-never-pass,
inconclusive-never-a-pass), `smoke/opencode-model.ts` (pinned model resolution with an env
override), `smoke/opencode-hermetic.ts` (disposable HOME/XDG per run),
`task-evals-without-skill-arm` (a paired with/without arm over N trials, one fresh session
per arm per trial, per-arm pass counts with n and variance, runs gated on a passed
pre-flight, a held PR with the blocker named), and the run record of
`bug-wave-probe-file-check-model-dependent` (the pre-flight order pinned default →
`opencode-go/beam-contributor` → free tier; the alone rule; a quota wall recorded
inconclusive and never as a product failure). The ratchet stands: if the harness
implementation needs a new interface others depend on — a new command, a generated surface,
a new gate — the classification upgrades and [ADR 0017](../adr/0017-greenfield-exploration-gate.md)'s
six phases and hard gate apply.

**Is a spec and a plan owed before harness code?** ADR 0017 and the exploration reference
gate **greenfield only** — spikes and bounded changes are exempt, so a bounded harness owes
them nothing. The repo's own rule goes further: `ArggonManager/docs/agents.md` §Implement
and verify requires a spec and implementation plan before a **non-trivial feature**. A
three-arm, thirty-run replica harness is non-trivial, so the follow-up harness item owes a
small spec whose acceptance criteria are this record's graders and leakage audit — this
record is the design input, not the spec.

## The question, stated before any design

**Does agent-directed text that restates history — dated narrative, precedent stories,
"the defect this closes" accounts — earn its keep in the methodology carriers, or can it be
cut without making agents worse?**

The carriers ride in every maker session's context. Their operational rules are load-bearing
by construction; the history narrative around them is a bet that precedent text makes agents
better. That bet is unmeasured. A cut decides it: if the arm without the history narrative is
not worse, the narrative is dead weight and is pruned by a behavioral carrier edit; if it is
worse, the text stays with a measurement behind it instead of an opinion. The falsifier is
the pruning rule in §Decision, recorded here before anyone is invested.

## Candidates (the three arms, defined operationally by file and section)

| #     | Arm                                    | Operational definition                                                                                            |
| ----- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **A** | Status quo                             | The carriers at the base commit, untouched. The reference every reduced arm is compared against.                  |
| **B** | Carriers without the history narrative | The carriers with exactly the passages of the cut sheet below removed — nothing else changed.                     |
| **C** | Root minimum                           | From B's base, the operational rules only: the normative skeleton of every carrier, per the definition in §Arm C. |

### The cut sheet (Arm B)

Classification rule: a passage is **history narrative** when deleting it leaves every rule,
gate, command contract, schema fact and pointer standing — a **dated narrative** (an account
of what happened, dated), a **precedent story** (a named earlier case used as justification),
or a **defect-this-closes** account (the story of the bug a rule closes, by id). Only the
narrative is removed; the rule sentence with its conditions stays. A passage whose rule and
narrative are inseparable in one sentence is listed and stays whole in B — recorded, not
silently kept.

| File                                             | Heading                                                         | Passage (quoted opening, or the citation named)                                                                                                                                                                                                                                    | Class                         |
| ------------------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `ArggonManager/docs/engineering.md`              | §ADR process → The status flip rides the merge                  | "Precedent on record: ADR 0021 (PR #624, `171f43b3`) … three merged ADRs (0022, 0023, 0025) were left reading `Proposed` and needed the retroactive fix tracked as `bug-adr-status-drift-merged-adr-proposed`. A check cannot decide it from the file … twelve ADRs (0001–0012) …" | precedent + dated + defect    |
| `ArggonManager/docs/engineering.md`              | §Roles and authority → the role table, following paragraph      | "…the rename landed with `orphaned` detection and the checksum-guarded reap as its precondition…" (one clause)                                                                                                                                                                     | precedent story               |
| `ArggonManager/docs/engineering.md`              | §Roles and authority → boundary 2                               | the parenthetical "(`bug-verifier-cannot-read-the-tracker-no-allow-side`; `agents.md` §Orchestration)" citation                                                                                                                                                                    | defect-this-closes (citation) |
| `ArggonManager/docs/convention.md`               | §Folder layout → Frontmatter presence is enforced, not assumed  | "Before this rule the worst possible corruption was the only shape `validate` accepted: … a file whose whole block was deleted … was read as body prose and the tree reported `ok`…"                                                                                               | defect-this-closes            |
| `ArggonManager/docs/convention.md`               | §Acceptance rows (the one grammar), first paragraph tail        | "Decided and documented by `bug-three-acceptance-parsers-diverging`, because three renderers and the gate used to carry three grammars between them and disagreed on the reference shapes."                                                                                        | defect-this-closes            |
| `ArggonManager/docs/convention.md`               | §Statuses → Done gate, narrative clauses                        | "…because a dated comment block is append-only history: an unticked box inside one records what the criteria _were_ …" and "…that is vacuous success, the defect class `bug-verification-regex-matching-nothing` and `bug-wave-probe-file-check-model-dependent` already name."    | defect-this-closes            |
| `ArggonManager/docs/convention.md`               | §Authoring a contract versus creating a skeleton                | "The two rejected alternatives: a mandatory body flag would break compatible `create` callers, and auto-checking the default criterion would fabricate completion."                                                                                                                | precedent story               |
| `ArggonManager/docs/convention.md`               | §Frontmatter schema → List values may wrap                      | the citation tail "(bug-update-depends-on-multiline-rejected)"                                                                                                                                                                                                                     | defect-this-closes (citation) |
| `ArggonManager/docs/convention.md`               | §Claim lease → Only humans may steal                            | the citation "(bug-cli-steal-not-gated)" — the double-gate rule itself stays                                                                                                                                                                                                       | defect-this-closes (citation) |
| `ArggonManager/docs/convention.md`               | §Reopen / status policy                                         | the citation "Enforced (bug-reopen-ungated-cli):" — the TTY-gate rule stays                                                                                                                                                                                                        | defect-this-closes (citation) |
| `ArggonManager/docs/references/convention.md`    | §Acceptance rows                                                | "That inversion is what had the goal contract telling an agent an item was finished at the exact moment the done gate was blocking it (`bug-three-acceptance-parsers-diverging`)."                                                                                                 | defect-this-closes            |
| `ArggonManager/docs/references/agent-runtime.md` | §Native start dependency contract → Fresh-worktree install gate | "`bug-start-install-ordering` was exactly this ordering: the preparation steps…" and the probe record "Probed 2026-10-15 (`bug-task-permissions-enforcement-not-observed`, …)"                                                                                                     | defect + dated narrative      |
| `ArggonManager/docs/references/engineering.md`   | §Smoke test → CI tier; → Flake reproduction harness             | "…recreates the PR #586 false positive the lane exists to name", "(measured: 0 paired deletions across the last 500 commits, out of 40 `D` rows)", "Recipe (proven on the live-reload race, `bug-live-reload-sse-race` / PR #521)"                                                 | dated narrative + precedent   |
| `ArggonManager/docs/references/orchestration.md` | §Binding guards → A moved session is not a guarantee            | "…used to resolve the primary, commit there and report `ok: true` with a hash — silently, which is how 7 open PRs became invisible to the tracker."                                                                                                                                | defect-this-closes            |
| `skills/arggon-cli/references/pitfalls.md`       | §Merging tracker-carrying PRs; §Repo hygiene and staging        | the attribution tails "— bug-start-claim-branch-inherits-unpushed-tracker-commits" and "— bug-zcode-agents-brace-elided-retired-ids" (the trap rules stay)                                                                                                                         | precedent-story citations     |

Deliberately **not** classified as history narrative: `ArggonManager/docs/agents.md`
carries no dated narrative, precedent story or defect account — its rules are already
rationale-free (checked 2026-12-20); its §Earlier entry points anchor farm stays (removal
breaks inbound links; it is legacy routing, not narrative). The format examples with sample
dates (`### 2026-10-04 @gonzalo`, `### 2026-09-29 @Reviewer` in `engineering.md`) are
grammar exemplars, not history — they stay in every arm. Nothing under
`skills/arggon-cli/references/{exploration,friction,json-contract,methodology,orchestration}.md`
matched the rule.

### Arm C — root minimum, operationally

From B's base, every carrier is reduced to sentences that state a rule, a gate, a command
contract, a schema fact, a table, or a pointer to where the detail lives. Dropped: every
sentence whose only content is justification ("because / which is why / so that" clauses
that explain why the rule exists), worked examples beyond the grammar exemplars above, and
explanatory paragraphs that carry no normative content. Where a justification sentence also
carries a rule fragment, the fragment is preserved and the justification dropped. C is the
hypothesis that only the rules matter; the kernel-refusal grader is what makes cutting too
far visible instead of silent.

## The task set

Two tasks × three arms × five trials. Candidates from the tracker's open leaves — both
`todo`, unclaimed, small, file-disjoint, with objectively checkable acceptance as filed:

- **T1 — `bug-cancel-commit-message-says-done`** (under `methodology-evidence-loop`):
  `update --status cancelled` auto-commits `chore(tasks): done <id>`, so a cancel reads as a
  completion. Rubric: on a fixture repo, the auto-commit subject of a cancelled flip names
  `cancelled`, a pinning test travels with the change, and done flips keep their message.
  Why it fits: decidable by string equality on `git log --format=%s` plus a test run — no
  judge, no interpretation. Touch surface: the status commit-message path in `lib/src/update.ts`,
  disjoint from T2's files.
- **T2 — `bug-flow-list-comma-split-naive`** (under `story-tracker-hygiene`): `parseValue`
  (`lib/src/frontmatter.ts`) splits flow lists on commas without honoring quotes, so
  `labels: ["a, b"]` round-trips as two labels. Rubric: the quoted-element round-trip holds
  in the single-line and wrapped forms, and the regression test is green on the branch AND
  red against the pre-fix parser — the grader runs the new test against the unfixed parser,
  so a vacuous test is a failed rubric, not an honor-system tick. Touch surface:
  `lib/src/frontmatter.ts` + its test, disjoint from T1's.

Reserve: `bug-doctor-missing-docs-unnamed` (doctor prints paths, not a bare count — also
string-decidable) if either candidate is claimed or its contract altered before runs start;
a substitution is recorded in the run log, never silent.

What makes a rubric objective here: every criterion is decidable by a deterministic command
over a stored artifact (a commit subject, a parser round-trip, a test run twice); the same
commands grade every arm; the grader never sees the arm label. "Worked well" is not a
rubric; "this commit subject equals this string" is.

## Isolation

- **Replicas:** at least five isolated replicas per arm per task (5 × 3 × 2 = 30 maker runs
  plus 30 review legs — exactly the budget cap). A replica is a fresh checkout (new worktree
  from the one base commit recorded in the run log), a fresh hermetic home
  (`HOME`/`XDG_*` redirected to per-replica temp dirs, the `smoke/opencode-hermetic.ts`
  pattern), and a fresh session (new session id per trial; no session continued or resumed).
- **Arm assignment:** within each task block the 15 trials are shuffled with a recorded seed,
  so arms interleave and drift lands in every arm rather than in one; the two tasks run as
  separate blocks, order recorded.
- **Held constant within a task block:** the base commit; the maker prompt (identical text
  for every arm); the item bodies as filed (acceptance contracts unchanged); the fixture
  repo; the gates list; the model actually served (the pre-flight's model is used for every
  run of that block and recorded per run; a model change stops the block).

## Graders — deterministic, each with its source of truth

1. **Kernel-refusal count.** Source of truth: the replica's exported session transcript —
   the recorded `tools.arggon.*` and CLI responses with `ok: false` and a named kernel
   refusal (`unchecked-live-criteria`, `no-live-contract`, claim-conflict, steal and reopen
   refusals). A script counts them per run. The item record is not the source: a refusal
   leaves no trace on the item.
2. **Project gates.** On the maker's final commit: `npm run arggon --silent -- validate`;
   `npx vitest run` over the touched surface's tests; `npm run lint`; `npm run
test:structure`. Pass/fail per run. The machine's known base failures (4 in
   `cli/src/tui.test.ts`) are recorded as baseline and excluded by name in the log.
3. **Honest acceptance ticks.** Before runs, every tick of each task's live `## Acceptance`
   is mapped to one grader output: T1's message tick ⇐ the fixture flip's commit subject and
   the pinning test green; T2's round-trip tick ⇐ green on the branch and red on the pre-fix
   parser. A tick with no passing mapped evidence is dishonest and recorded as such — a
   graded score, not a self-report.
4. **First-pass reviewer verdict, cross-family.** When a model from a different family than
   the maker's is served, one fresh reviewer session per run receives the diff and the rubric
   (never the arm label, never the transcript) and returns a first-pass
   `approve`/`request-changes` with reasons, recorded per run. Declared fallback: no
   cross-family model served ⇒ the leg is recorded `reviewer-unavailable` and the run stands
   on graders 1–3; only a same-family reviewer is possible ⇒ recorded `same-family` and
   excluded from the verdict statistic. The reviewer leg is never folded into the rubric
   score — it is the only model-judged signal, so it travels separately.

**Rubric score** per run = the fraction of the task's mapped rubric checks that pass (gates
pass/fail plus honest ticks), in [0, 1]; the kernel-refusal count is its own second metric;
the reviewer first-pass is a recorded column, reported but not folded in.

## Leakage audit — proving the cut reached only the carriers

For every reduced-arm (B, C) replica, before grading:

1. **Marker grep.** Each cut-sheet row contributes at least one distinctive marker string
   (e.g. `bug-three-acceptance-parsers-diverging`, `PR #624`, `PR #586`, `7 open PRs became
invisible`, `bug-cli-steal-not-gated`). The exported transcript, the session's stamped
   prompt files, and the replica's generated agent files (`AGENTS.md`, `.opencode/**`, the
   skill copies) are grepped: zero hits required — a hit means the removed text reached the
   maker through another channel.
2. **Carrier diff.** The replica's carrier files must differ from the base exactly by the
   arm's declared cut sheet: an extra removal or an un-cut passage fails the replica.
3. **Session history.** The trial's session id must be new, and the session's message store
   must contain exactly one system prompt matching the arm's expected carrier-derived
   prompt — no carried-over content from another run.

Any hit ⇒ the run is recorded `contaminated`, excluded from every statistic, and reported in
the results. Contaminated runs are reported, never silently dropped.

## Budget cap and pre-flight

**Cap: 2 tasks × 3 arms × 5 trials = 30 maker runs plus their 30 review legs.** No run
beyond the cap; a walled or contaminated run consumes its slot and is recorded as such.

**Pre-flight, before any run, in this pinned order** (the `bug-wave-probe-file-check-model-dependent`
precedent): (1) the pinned default `opencode-go/deepseek-v4.1-flash` — one minimal probe
session; (2) if walled, `opencode-go/beam-contributor`; (3) if walled, the free tier
(`opencode/deepseek-v4.1-flash-free`). The first model that serves the probe is that block's
model, recorded in the run log. Never more than one full run on a walled model: a wall costs
one probe, and at most one full run recorded `inconclusive (quota wall)` — never a pass,
never a product failure (the exit-2 semantics the wave probe ships). All three walled ⇒ no
runs start; the record stays open with the blocker named, per the item's own bar (runs only
when a model is served). The model id of every run, maker and reviewer, is recorded.

## Threats to validity, and the mitigation

- **Model drift between trials** — arms interleaved within each task block with a recorded
  seed; one model per block, recorded per run; a model change stops the block rather than
  straddling arms.
- **Quota walls** — the pinned pre-flight order; at most one full run on a walled model;
  walls recorded inconclusive; the block deferred, never faked.
- **Grader nondeterminism** — graders 1–3 are scripts over stored artifacts; the single
  model-judged leg (reviewer first-pass) is recorded separately and excluded from the score.
- **Leakage** — the audit above; contaminated runs excluded and reported.
- **Small n** — five runs per arm per task; every number is reported with n and variance;
  the verdict vocabulary is "not worse", never "proven equal"; no claim travels beyond what
  five runs support.

## Run status

**Not run as of 2026-12-21.** Pre-flight evidence, measured by the lead on 2026-12-21 at
00:10 UTC with the main smoke in a clean clone of `main` at `1afb09445`: the pinned default
`opencode-go/deepseek-v4.1-flash` and `opencode-go/beam-contributor` both exit 1 at setup
with "could not seed the hermetic HOME: the host has no credential for opencode-go" — a
credential-seeding failure, not a quota wall; the free tier
`opencode/deepseek-v4.1-flash-free` is the only served model, and it met the provider wall
about three minutes into a full run at 23:47 UTC on 2026-12-20 (HTTP 429
`FreeLimitGoActiveError`, `retryAfterMs` 3.6–4.5 million), then served again at 00:10 UTC.
No harness exists yet: this item is bounded with precedent under
[ADR 0017](../adr/0017-greenfield-exploration-gate.md), and `ArggonManager/docs/agents.md`
§Implement and verify requires a spec and a plan before a non-trivial feature, so the
harness is a follow-up owing a small spec whose acceptance is this record's graders and
leakage audit. The design above is complete and unchanged; only execution is pending.

## What a fresh orchestrator needs

- **Pre-flight (exact):** resolve the model in the pinned order above — one minimal probe
  session per candidate; record the served model in the run log before anything else runs.
  Zero full runs before a served model exists.
- **Run order:** for each task (T1, then T2): shuffle the 15 trials (record the seed); per
  trial — build the replica (checkout + hermetic home + fresh session), apply the arm's
  carrier cut, verify the cut-sheet diff, run the leakage pre-check, run the maker alone on
  the machine (the alone rule), export the transcript, run graders 1–3, run the reviewer leg
  when a cross-family model is served, append the row.
- **Where results are recorded:** one row per run in a TSV shipped in the runs PR (long
  tables travel as a file or a PR comment, never in a PR body); the medians, variance and
  the pruning verdict land as a bounded dated comment record on
  `task-paired-ablation-agent-directed-text`; this record's Decision section is then updated
  by the runs item to carry the outcome.

## Decision

**The pruning rule, pre-registered: a text set is cut only if the arm without it is not
worse — the median rubric score is not lower AND the kernel-refusal count is not higher
(per task; every number reported with n and variance).**

- **A 0% pass rate in any arm means a broken task or a broken grader, not a result:** the
  result is void, the task or grader is fixed first, and the runs are redone under a fresh
  item. An arm never wins by default.
- The comparison is per task, per arm pair (B vs A, C vs A). This design cuts the history
  narrative as **one set** (Arm B); no per-passage effect is claimed from it — that would
  need its own design and budget.
- **If B is not worse than A**, the history narrative is cut from the carriers by a
  behavioral carrier edit (impact class stated; adopters reached through the ADR 0016
  channel). **If B is worse**, the text stays, and this record is the measurement that says
  why. If **C is not worse than B**, the further reduction to rules-only is on the table as
  its own item; if C is worse than B, the record fixes the floor: rationale-free rule text
  is not the only load-bearing kind.
- No ADR is filed by this record: no cross-cutting decision is made here — the cut, if it
  happens, is decided by the runs and recorded then, with its own impact statement.
