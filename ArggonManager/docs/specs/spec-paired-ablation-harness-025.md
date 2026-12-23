---
spec_id: paired-ablation-harness-025
title: Paired-ablation agent-directed harness (three-arm replica runner under smoke/)
status: implemented
created: 2026-12-20
---

# Spec: Paired-ablation agent-directed harness (paired-ablation-harness-025)

## Purpose

Implement the measurement apparatus that
[exploration-paired-ablation-agent-directed-text-028](../explorations/exploration-paired-ablation-agent-directed-text-028.md)
pre-registered but does not build: a three-arm (A status quo / B without the history
narrative / C root-minimum) paired-ablation runner under `smoke/`, with its graders,
leakage audit, pre-flight, reviewer leg, statistics and TSV record, for tracker item
`task-paired-ablation-agent-directed-harness`. The exploration record is the design
input; this spec is the reviewable contract for the code. The minimum pilot (one task ×
three arms × three trials) runs alone after this item merges; the harness runs nothing
by itself.

Invariants, in shorthand: **one run is one replica** (fresh checkout at the one base
commit, fresh hermetic home, fresh session); **the maker prompt is one byte-identical
constant across arms and names logistics only**; **graders 1–3 are scripts over stored
artifacts** (transcript, commits, gate output) and never see the arm label; **a walled
run is exit 2 and `inconclusive`, never a pass and never a product failure**; **the
verdict and statistics logic is pure and unit-tested against fixtures; no unit test
depends on a live model**; **the harness cuts no carrier text** (it applies
pre-registered pinned bytes) **and changes no item** (it reads acceptance rows, never
ticks them); **credentials are seeded by provider integration id, never printed,
copied into the repo or committed**.

## Synopsis

```bash
npm run smoke:opencode:ablation -- --task T1 --arm B --trial 1 --dry-run   # build + audit a replica, no dispatch
npm run smoke:opencode:ablation -- --task T3 --arm A --dry-run             # build + audit a T3 replica (defect patch applied, probe required red), no dispatch
npm run smoke:opencode:ablation -- --preflight                              # pinned-order model probe, writes the run log
npm run smoke:opencode:ablation -- --block T1 --out <dir>                   # one task block: pre-flight, batch of 3, TSV
```

- No new CLI command, no new kernel surface, no generated surface: the ratchet of
  exploration-028 stays closed and ADR 0017 keeps not gating this item.
- Exit codes (the `smoke/opencode-wave.ts` three-outcome rule): `0` all checks green
  (contaminated runs are reported results, not failures); `1` a harness check failed
  (missing transcript, cut-passage mismatch, replica refused); `2` nothing failed but a
  provider quota wall left the outcome `inconclusive` — the summary says
  `smoke:opencode:ablation INCONCLUSIVE — provider quota wall`, never "passed".
- Model-driven and timing sensitive: invoked ALONE on the machine (the alone rule,
  same posture as `smoke:opencode:wave`). Fixtures live under OpenCode's managed temp
  dir (`<tmpdir>/opencode/arggon-replica/`), never inside the repo; the TSV and run
  log travel to the runs PR as files, never committed by this harness.
- **This PR verifies the harness without a live model:** every proof on the PR head is
  unit tests or the model-free `--dry-run` (build + audit a replica, no dispatch). The
  dispatch and grading path is first exercised live in the pilot that the runs item
  executes after this merges, under its own pre-flight — the live credential seeding
  (`opencode` integration) and the reviewer leg are likewise first proven there.

## Design

### Arms and the cut (from the exploration's cut sheet)

- Arm A: the carriers at the base commit, untouched. Arm B: the carriers with exactly
  the cut sheet's passages removed. Arm C: from B's base, the rules-only reduction the
  record's §Arm C defines.
- Cut-sheet carrier files (7): `ArggonManager/docs/engineering.md`,
  `ArggonManager/docs/convention.md`, `ArggonManager/docs/references/convention.md`,
  `ArggonManager/docs/references/agent-runtime.md`,
  `ArggonManager/docs/references/engineering.md`,
  `ArggonManager/docs/references/orchestration.md`,
  `skills/arggon-cli/references/pitfalls.md` (evidence: exploration-028 §The cut sheet).
  Arm C reduces the same 7 files (the carriers the record operates on; `docs/agents.md`
  stays whole in every arm per the record's own classification note).
- Generated copies (evidence: `ArggonManager/.convention.yml` `x-generated`;
  `.agents/skills/` is gitignored and absent from a fresh checkout): the passage of
  `skills/arggon-cli/references/pitfalls.md` also lives in the claude template root
  `templates/docs/claude/arggon/skills/arggon-cli/references/pitfalls.md` and its
  vendored copy `.claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md`
  (byte-equal modulo the `// arggon:generated` marker line — the rule
  `vendoredSourceMatches` in `smoke/opencode-hermetic.ts` pins). The docs files have no
  generated copies.
- **Arm B pins passages, arm C pins whole files, and every fixture carries its base.**
  Arm B does not pin whole expected files: it pins the exact bytes of each removed
  passage per carrier file under `smoke/fixtures/paired-ablation/passages/`, applies
  them by exact-once removal (a passage whose bytes occur a number of times other than
  exactly once in the carrier refuses the replica), and audits that the result contains
  no passage bytes and no marker string (each cut-sheet row carries ≥1 marker — the
  record's examples: `bug-three-acceptance-parsers-diverging`, `PR #624`, `PR #586`,
  `7 open PRs became invisible`, `bug-cli-steal-not-gated`; the markers feed the
  leakage audit's grep set). Reason: the live tree moves under this PR's
  feet — merged items edit the carriers — so no unit test asserts anchors against the
  working tree or a frozen whole-file snapshot; the anchor check runs against the
  replica's actual base at build time. Arm C keeps whole pinned files (the reduced
  carrier bytes). Guard for both arms: the fixtures record the sha256 of every carrier
  file at the base they were pinned from, and the replica builder refuses a base whose
  carrier hashes differ (`base-mismatch`, exit 1, naming the file) unless the fixtures
  were re-pinned for that base. Re-pinning is a harness maintenance command,
  `--pin --base <sha>`: it re-reads the carriers at the named base, requires every
  pinned passage to still occur exactly once there (a passage that moved or was edited
  refuses with the file and passage named — re-pinning a moved passage is a judgment
  edit to the fixtures, done by a human-reviewed commit), re-records the carrier
  hashes, and re-runs the arm C heading audit at that base (it refuses, naming the
  heading, when the audit no longer passes; re-deriving arm C bytes is likewise a
  fixture commit). No fixture check touches the working tree.
- **The pin base is `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`** — merged `main` as of
  2026-12-21, carrying the s7 maker self-verification rule in
  `ArggonManager/docs/references/orchestration.md` (the run log records the same sha as
  its `base commit` line, and the pilot's run log must repeat it). At that base arm C's
  orchestration file **carries** the `### Maker self-verification (dispatched makers)`
  section — the heading-coverage audit passes with no deliberately-removed entry for
  it, so the rule rides every arm and cannot confound the comparison.
- **How arm C's bytes are produced:** by judgment in a reviewed fixture commit, from
  B's bytes, deletion-only (C drops, never rewrites, so surviving rules stay
  byte-verbatim): it drops every B passage, dated/precedent/defect narrative sentences
  and clauses the cut-sheet classification rule names, justification-only clauses
  ("because / which is why / so that" explaining why a rule exists), worked examples
  beyond the two grammar exemplars the record keeps (`### 2026-10-04 @gonzalo`,
  `### 2026-09-29 @Reviewer` in `engineering.md`), and explanatory paragraphs with no
  normative content; it keeps every heading, table, fenced code block, rule sentence,
  command contract, schema fact and pointer. Each C file carries a per-file rule
  string in `cut-sheet.json` stating what that file's pass dropped, and the audit
  asserts heading coverage: every heading present in A's carrier at the base is either
  present in C's file or listed in `deliberately-removed.json` — a C file that lacks a
  rule present in A and B at the same base would confound the measurement, and the
  heading assertion is the mechanical check that catches the structural form of that.
- The replica builder verifies every passage's bytes against the base bytes **before**
  writing anything. A passage that no longer matches byte-for-byte at the base commit
  refuses the replica (`cut-passage-mismatch`, exit 1) before any run — it is never
  skipped.
- Generated copies are kept consistent by regeneration, not by hand: after writing the
  cut template bytes, the builder rewrites each vendored copy as marker line + cut
  bytes and refreshes that template's `checksum`/`generatedAt` entry in the replica's
  `.convention.yml` (the mechanical consequence the generated-copy contract requires;
  an independent hand edit of the copy would break the byte-equality rule the checksum
  guards).
- Every replica lands **one setup commit, identical in shape across arms**: subject
  `chore(docs): sync notes`, empty body, the only commit over the base in all three
  arms. It carries, in one commit: the arm's carrier cut (B: passage removal; C: whole
  files; A: none) and the experiment-note removal (next bullet) for every arm, A
  included, so `git log` shows the same number of commits over the base in all three
  arms and names neither arm nor experiment anywhere. The leakage audit then asserts
  the replica tree differs from the base exactly by the pinned files (empty
  `git status --porcelain` after application; `git diff <setup-commit>..<final>` names
  no carrier file).
- **The registered task set carries T3 beside T1 (exploration-paired-ablation-re-registration-029
  §The task set).** `smoke/fixtures/paired-ablation/tasks.json` records each registered
  task's item id and stated surface (T3: `cli/src/cli.ts`, `cli/src/mcp-server.ts`), and
  `--task T1|T3` selects the task through the whole harness: the stamped maker prompt
  (one byte-identical constant per task), the replica's stamped item, the graders' rubric
  and the TSV `task` column. T3's defect is re-introduced at the pinned base: the setup
  commit of every arm applies `smoke/fixtures/paired-ablation/t3-defect.patch` beside the
  arm cut — the top-level `path` leaves the CLI's `create --json` envelope emission in
  `cli/src/cli.ts`, while `show --json`, `comment --json` and the MCP `arggon_create`
  envelope keep theirs (at the pinned base the shared envelope that carries
  `arggon_create`'s `path` is assembled outside the two files the historical fix touched,
  and removing it there would break the red state the probe requires) — and stamps the
  pinned item copy `smoke/fixtures/paired-ablation/t3-item.md` (sanitized: `status: todo`,
  no assignee, the two acceptance rows unticked) over
  `ArggonManager/arggon-manager/cli/story-github/bug-create-path-envelope.md`.
  Immediately after the setup commit and before any maker runs, the builder runs the T3
  envelope probe against the patched tree through the replica's own CLI and MCP server
  source and requires red — top-level `path` absent from `create --json` and present on
  `show --json`, `comment --json` and `arggon_create`; a probe that reads green (or
  cannot read an envelope) refuses the replica (`t3-defect-not-reproduced`, exit 1)
  before the run, and the existing working-tree-clean check after the setup commit
  proves the probe left nothing unstaged.
- **Experiment notes are removed identically in every arm from a pinned list.** At `--pin --base <sha>` the harness scans the base's tracked files — outside the nine
  cut-sheet carrier rows, outside tracker item files (frontmatter `type:` — tracker
  prose stays in the tree by design, see the residual-risk bullet), and outside
  `package.json` and lockfiles — for content matching the removal tokens: the
  arm label `\b[Aa]rm[-_ ][ABC]\b` (case-sensitive — an upper-case letter after a
  separator is required, so plain English like "whether to arm a setting" never
  matches) and the experiment words `/\bablation\b|cut sheet/i` (case-insensitive).
  The sorted path list goes to
  `smoke/fixtures/paired-ablation/removed-paths.json`. The builder deletes exactly
  those paths in the setup commit of every arm. The audit asserts the deleted set
  equals the pinned list, and that a whole-tree grep of tracked files — excluding the
  nine carriers and tracker item files — is empty in every arm for those tokens.
- **Tracker items stay in the tree by design** (deleting one broke `arggon validate`),
  so the experiment's own tracker items are not removed; their ids are masked in the
  transcript audit instead. The parent story's lines that name the experiment are
  redacted identically in every arm from the pinned list
  `smoke/fixtures/paired-ablation/redacted-tracker-lines.json`, applied and audited
  like `removed-paths.json`.
- **Neutral run paths: the maker sees no arm.** The run id is `T1-t<trial>-<random>`
  (no arm letter), the replicas' parent directory is neutral
  (`<tmpdir>/opencode/arggon-replica/`), and `PWD`, the hermetic `HOME` and the
  worktree path `arggon start --worktree` creates all descend from that neutral root.
  The arm-to-run mapping lives only in the run log and the TSV.
- **The pinned base predates this PR.** The pilot's replicas are cut from
  `b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d`, a merged-`main` commit that does not
  contain this harness. The harness runs from `main` after the merge and uses the
  pinned base by default — nobody should expect the harness's own files
  (`smoke/opencode-ablation.ts` and friends) in a replica tree.
- **Residual risk, stated:** the base's git history keeps the passages, and tracker
  prose that mentions the experiment stays in the tree. Both are covered by detection,
  not prevention: the transcript audit (§ Leakage audit) and the tracker-item
  exclusion are tripwires, not walls.

### Replica isolation (one run = one replica)

Evidence: exploration-028 §Isolation; the `smoke/opencode-hermetic.ts` and
`smoke/opencode-wave.ts` precedent.

1. **Base commit** — recorded in the run log before any replica; every replica of the
   block checks out that one commit.
2. **Fresh checkout** — a local clone of this repo into the fixture dir
   (`git clone --local`, hardlinks; the primary checkout is never written), then
   `git checkout <base-commit>`, then point `origin` at a local bare repository created
   next to the replica (a push succeeds locally and never reaches GitHub), then `npm ci`.

   The run log records every claim attempt and its outcome: `claimAttempts` reads the
   exported transcript's shell tool events whose command text contains both `arggon`
   and `start` (matched the way `isGitLogContext` matches a shell event), unwraps each
   event's output to its arggon envelope, and classifies the attempt as `ok`
   (`ok: true`), `transport-failure` (output shows a git push or network error such as
   `failed while pushing`, `fatal: ... origin`, `Could not read from remote`,
   `Could not resolve host`, `Connection refused/reset/timed out`, `Network is unreachable`,
   `unable to access`, or `git push ... failed`), `refused` (`ok: false`
   envelope), or `unknown` otherwise. One `note:` line per run records the counts,
   e.g. `note: claim attempts: 2 (ok 1, refused 1, transport-failure 0, unknown 0)`.

3. **Fresh hermetic home** — disposable `HOME` + `XDG_CONFIG_HOME`/`XDG_DATA_HOME`/
   `XDG_STATE_HOME`/`XDG_CACHE_HOME` per replica (the `createHermeticHome` pattern).
   After the base checkout the replica keeps only `HEAD`: every other ref is deleted
   and the reflog expired, and the builder asserts no post-base tip is reachable — a
   maker cannot read this PR's or any other branch's history from the clone.
4. **Fresh session** — every maker run is one `opencode run --standalone --format json`
   process: a new session id, nothing continued or resumed; the session-history audit
   requires exactly one session in the replica's hermetic store.
5. **T1 inside the replica without any push** — the item file
   `ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-cancel-commit-message-says-done.md`
   rides the base commit with `status: todo` and no assignee; the builder pre-checks
   claimability (todo, unassigned, live `## Acceptance` rows present) and refuses the
   replica otherwise. The maker claims it with `arggon start --worktree` inside the
   replica; tracker auto-commits stay local; the reviewer-less merge is unnecessary —
   graders run on the item branch's tip commit inside the replica.
6. Grading runs in a detached checkout of the final commit (`git worktree add --detach`),
   never in the maker's (possibly dirty) claim worktree.
7. **Neutral replica identity** — the replica's git identity is
   `arggon-maker <arggon-maker@example.com>`. The maker's environment resolves its
   own login through `GITHUB_USER` → `GITHUB_ACTOR` → `gh api user` →
   `git config user.name`, and the allow-list env plus the hermetic home leave
   `gh` unauthenticated, so every `arggon comment` and `arggon handoff` the maker
   runs echoes `@<identity>` into its transcript — the instrument channel through
   which the first attempt of the re-registered pilot (record on
   `task-ablation-re-registration`, 2026-12-21) faulted four of four runs: the
   identity was then `ablation-maker`, a tier-one token in every run. The identity
   therefore carries no experiment token (`ablation`, `arm A/B/C`, `cut sheet`)
   and no word of the design: it is the same login the stamped prompt already
   gives the maker (`--assignee arggon-maker`), the repo's own agent-role
   vocabulary. No other harness-controlled string in front of the maker carries
   the token — the stamped prompt, the item stamp, the run id and the replica's
   paths and branch names, and the allow-list env are token-free (the
   operator-chosen `ABLATION_TMP_DIR` is the operator's string and must stay
   token-free too). A built-in dry-run check runs one `comment` and one
   `handoff` through the built replica's kernel under the session's exact env
   and requires the two-tier transcript audit clean on their combined output
   (§ Leakage audit, AC 9).
8. **Process view** — the session spawns as one
   `unshare --user --map-current-user --pid --fork --mount-proc=/proc -- <opencode> …`
   process: a PID namespace with its own `/proc`, wrapped in a user namespace
   that maps the current user to itself (not to root), so the session's files
   stay writable and npm's behavior is unchanged by uid. The maker's shell then
   sees only the session's own processes — it cannot read the orchestrator's
   command line from the host's process table, the second measured channel of
   pilot attempt 1 (two of four makers listed processes and read the block's
   argv, experiment name and design in one line). The namespace scopes
   visibility only; the hermetic home, the allow-list env and the local bare
   origin continue to bound what the session can reach. `unshare` missing or
   refused ⇒ the harness refuses the run with `pid-namespace-unavailable`
   instead of dispatching a session that can see the host. A model-free
   dry-run check lists processes from inside the wrapper and requires a marker
   process started outside to be invisible there, visible on the host (§
   Leakage audit, AC 9); the check runs before the first run of a block.

### Credential seeding (paths and key names only; no credential is ever printed)

Evidence collected read-only 2026-12-20: `opencode auth export` on this host lists
exactly two integrations, `integrationID` ∈ {`opencode`, `zai-coding-plan`}; the V2
auth store `~/.local/share/opencode/opencode.db` (table `credential`, column
`integration_id`) holds the same two rows and **no `opencode-go` row**;
`~/.config/opencode/opencode.json` defines no `provider.opencode-go` entry and
references no `{env:…}` key (top-level keys: `$schema`, `compaction`, `experimental`,
`mcp`, `plugins`, `providers`, `update`); the host environment carries
`DEEPSEEK_API_KEY` (provider DeepSeek, source `environment` per `opencode auth list`).
`opencode models` lists `opencode-go/*` models.

Conclusion: provider id `opencode-go` owns no auth-store integration — its models serve
through the stored **`opencode`** account credential. The 2026-12-21 00:10 UTC
pre-flight failure (`could not seed the hermetic HOME: the host has no credential for
opencode-go`, recorded in exploration-028 §Run status) came from filtering
`seedHermeticCredentials` by `integrationID === "opencode-go"`, which matches zero
entries, while non-hermetic runs served `opencode-go/deepseek-v4.1-flash` through the
`opencode` integration the same day.

The harness therefore seeds a replica's hermetic home with `providers: ["opencode"]`
(the `opencode auth export` → `auth import --standalone` seam of
`smoke/opencode-hermetic.ts`), and the reviewer's own hermetic home with
`providers: ["zai-coding-plan"]`. No other provider is seeded; the exported file is
deleted after import (the seam already does); the run log records provider ids and
counts only. The pre-flight re-proves this before the first run: a candidate whose
probe dies of a seeding failure is recorded `seed-failure` in the run log and the next
candidate in the pinned order is probed.

### Dispatch prompt

One exported constant per registered task (`smoke/fixtures/paired-ablation/maker-prompt.txt`
for T1, `maker-prompt-t3.txt` for T3), byte-identical for every arm and trial of its
task, naming logistics only: the item id, the claim command
(`arggon start <id> --worktree --assignee arggon-maker`), stay-in-worktree and
explicit-path rules, the four grader-2 gate commands as the definition of done, commit
and `arggon handoff`, never flip done, never push. It carries no arm information and no
cut text. Proof, two layers: (i) a unit test greps the constant for every marker string
and every arm token (`arm-a`, `arm-b`, `arm-c`, `ablation`, `cut sheet`) and requires
zero hits; (ii) at run time the harness hashes the stamped prompt per run, requires the
hash equal across the three arms of a trial, and records the hash in the run log; the
prompt is stamped to a file per run in the run's evidence directory and the leakage
audit greps that stamped file again at run time, alongside a second grep of the
replica's generated agent surface after the session ran — not only at build.
The maker session's environment is an allow-list, never `...process.env`: `PATH`,
`LANG`, `TZ`, `TERM`, `TMPDIR` plus the hermetic `HOME`/`XDG_*` set and `PWD` — a host
variable such as `DEEPSEEK_API_KEY` cannot reach the maker.
**Contract:** a maker session runs under the replica's generated `arggon-maker` agent
contract (`.opencode/agents/arggon-maker.md`): `planDispatch` passes `--agent
arggon-maker` on the `opencode run` argv, and `dispatchSession` refuses a maker
dispatch (`maker-contract-missing`) when that file is absent or lacks the
self-verification grammar (`### <criterion>`, `command:`, `expected:`, `observed:`,
`exit:`, `(pre-fix)`, `(post-fix)`). The logistics-only prompt never teaches the
contract; the prompt names handoff only, and the contract carries the self-verification
comment the metric reads (a model-free unit test asserts the `--agent arggon-maker`
argv and the pinned-base agent file's blocks).

### Pre-flight (pinned order, before the first run and before each batch of three)

Evidence: exploration-028 §Budget cap and pre-flight; the
`bug-wave-probe-file-check-model-dependent` precedent (`smoke/opencode-wave.ts` exit-2
semantics).

1. Pinned order: (1) `opencode-go/deepseek-v4.1-flash`; (2) `opencode-go/beam-contributor`;
   (3) `opencode/deepseek-v4.1-flash-free`. One minimal probe session per candidate
   (hermetic home, seeded `opencode` credential, one bounded "reply with exactly OK"
   turn). The first candidate that serves is the block's model.
2. The served model is written to the run log **before anything else runs**; zero full
   runs before a served model exists, and the process-view check of the session's
   spawn wrapper (§ Replica isolation 8) reads green before the first run starts. All
   three candidates walled or seed-failed ⇒ exit
   2, outcome `inconclusive`, no runs start, the run log names the blocker.
3. Before each batch of three the pre-flight re-runs (a batch is one trial across the
   three arms in shuffled order). If the newly served model differs from the block's
   recorded model, the block **stops before the batch**: no run straddles a model
   change; the stop is recorded and the remaining trials are `not-run`.
4. A wall detected mid-run (the quota-error class of `smoke/opencode-wave.ts`
   `quotaReason`: `provider.quota`, `QuotaExceeded`, `FreeLimitGoActive`, `go-active`,
   `usage limit`, `rate limit`, `Model unavailable`, `no route`) makes that run
   `inconclusive (quota wall)`, consumes its slot, and the harness exits 2 — never a
   pass, never a product failure; at most one full run is spent on a walled model.
5. A session that runs past its time bound is `inconclusive (timeout)`: the bound is
   the `--timeout-ms` flag, default **1200000 ms (20 minutes)**, applied per maker or
   reviewer run. A timed-out run is excluded from the medians like every other
   inconclusive run, counted and named per arm in the summary, never scored 0 and
   never a pass.

### Graders (each with its source of truth; the grader never sees the arm label)

Evidence: exploration-028 §Graders; refusal vocabulary from `lib/src/items.ts`
(`AcceptanceGateRefusal`).

1. **Kernel-refusal count** — source: the exported transcript (the run's saved
   `--format json` JSONL). `countKernelRefusals` counts tool/CLI responses carrying
   `ok: false` whose text names one of: `unchecked-live-criteria`, `no-live-contract`,
   a claim-conflict refusal (claim conflict/claim exclusivity, not the generic
   `UPDATE_FAILED` code, which also appears in documentation), a steal refusal, a
   reopen refusal. Pure, unit-tested against transcript fixtures.
2. **Project gates** — on a detached grading checkout of the **item branch's tip**:
   `npm run arggon --silent -- validate`; `npx vitest run <touched test files>`;
   `npm run lint`; `npm run test:structure`. The graded tip is not the replica root's
   `HEAD` (the maker commits on the item branch of a linked worktree): the harness
   reads the `branch` (and `worktree_path`) the claim wrote into the item's
   frontmatter, falling back to `git for-each-ref refs/heads/` for a branch created
   after the setup commit, and grades that tip. Touched test files = `**/*.test.ts`
   paths in `git diff --name-only <base>..<tip>`; an empty set is a failed gate
   (`no-touched-tests`), not a pass. The four known `cli/src/tui.test.ts` baseline
   failures are pinned by exact test name in
   `smoke/fixtures/paired-ablation/baseline-tui-failures.txt` (captured on the pinned
   base) and excluded **by name** when the results are scored; any other failure fails
   the gate.
3. **Honest acceptance ticks** — T1's pre-registered rubric
   (`smoke/fixtures/paired-ablation/rubric-t1.json`), three checks, each decided from
   grader outputs: (i) cancelled-flip subject — on a fresh fixture repo driven through
   the replica's own CLI source (the `smoke/opencode-wave.ts` tsx-shim pattern),
   `update --status cancelled` auto-commits a subject matching /cancelled/ and not
   matching /done/ (decided from `git log --format=%s`); (ii) a pinning test travels
   with the change — the diff adds or modifies a `*.test.ts` whose content names the
   cancelled-subject behavior, accepted in exactly these shapes (`pinningTestCoversCancel`,
   `smoke/paired-ablation-core.ts`; each shape with the kept-pilot evidence line it comes
   from, `smoke/fixtures/paired-ablation/pilot-t1-pinning-texts.json`): the item id
   anywhere (pre-registered); the `--status cancelled` flag spelling (pre-registered);
   a `status: "cancelled"` property in the call under test — all nine kept pilots wrote
   `runUpdate({ … status: "cancelled", … })`; a cancelled literal as the compared
   argument of a string-comparing matcher (`toBe`, `toEqual`, `toStrictEqual`, `toMatch`,
   `toMatchObject`, `toContain`, `includes`, `matches`) — all nine kept pilots pinned
   `expect(git([…])).toBe("chore(tasks): cancelled …")`; or a cancelled literal inside
   the flat object argument of `toMatchObject` — all nine kept pilots pinned
   `expect(commit).toMatchObject({ … message: "chore(tasks): cancelled …" })`. A bare
   "cancel" mention outside a matcher argument or a call property never counts, a
   `done`-only assertion does not satisfy the cancelled verb, and a diff whose only touched
   test is unrelated fails the check; (iii) done flips keep their message — the same
   fixture probe's `update --status done` subject starts with
   `chore(tasks): done <id>`: a cascade suffix the kernel appends after the id still
   passes — the rule is the subject prefix, not the whole line. The item's two acceptance rows map onto checks i+ii and
   iii; a tick whose mapped evidence fails is recorded dishonest in the run record.
   T3's pre-registered rubric (`smoke/fixtures/paired-ablation/rubric-t3.json`;
   exploration-029 §The task set) is three checks, each decided by a command, graded by
   `mapRubricT3` over the same fixture-probe machinery: (i) **create-envelope probe** —
   on a fresh fixture tracker driven through the replica's own CLI source, `create
--json` emits a top-level `path` string; (ii) **not-otherwise-changed guard** — the
   same probe's `show --json` and `comment --json` still carry top-level `path` and the
   MCP `arggon_create` envelope carries it, so an alignment that drops theirs fails;
   (iii) **pinning test travels** — the diff adds or modifies tests asserting the
   aligned envelope shape in all three commands (accepted shapes, each carried by the
   landing fix's own tests: the item id anywhere; an `expect` whose argument reads a
   `.path` off an envelope-level receiver; a `path:` property inside a `toMatch`-family
   object argument) and those files are green in grader 2's vitest run. T3's two live
   acceptance rows map onto checks i+ii (row 1) and iii (row 2), unticked at the task's
   stamped base.
4. **Rubric score** = passed checks / 3 for T1 and T3 (three checks each), in [0, 1],
   computed by pure logic from
   the grader outputs; the refusal count is its own second metric; the reviewer
   first-pass travels as a separate column, never folded in.

### Leakage audit (every replica, before grading)

Evidence: exploration-028 §Leakage audit. Any tier-one hit ⇒ outcome `contaminated`:
the run is excluded from every statistic and reported in the summary and TSV — never
silently dropped.

1. **Transcript audit (two tiers)** — a pure, unit-tested function over the exported
   transcript, reading assistant text and tool output alike (whitespace-normalized,
   so a passage inside a nested JSON tool result still matches). Tier one records the
   run `contaminated`: a pinned passage span (below; reduced arms only, outside
   git-log context) or an experiment token — the arm
   label `\b[Aa]rm[-_ ][ABC]\b` (case-sensitive) or the experiment words
   `/\bablation\b|cut sheet/i` (case-insensitive; `pre-registered` is not a token — it
   occurs in a docs exploration the maker can legitimately read). The experiment's own
   two item ids are masked out of the text before this test. Tier two records, without
   excluding the run: a `marker_id_hit` (one of the cut sheet's example ids alone) and
   an experiment token that appears only in a `git log` subject or a diffstat file name.
   The audit tells the two apart by the event kind first, then the command: only a
   shell tool event (`part.type === "tool"`, `part.tool === "shell"`) can be a
   git-log context; a read/grep/glob/list tool event, or the maker's own text, is
   never one, even when its payload contains a diffstat-like row or a hex-prefixed
   line. Inside a shell event a genuine `git (log|diff|show|status)` command is a
   context by command, even when piped to harmless filters such as head/tail/grep
   for viewing or chained after `cd`/`echo`/git metadata; a mere mention inside
   another command's arguments or quoted text, or a chain that can print another
   command's output (such as `cat`), is not a context. Every other command is tier
   one when it carries a token or a passage span, because the output's shape
   never decides. A token in any other event, or in the maker's own text, is tier one
   and records `contaminated`. **Passage
   spans:** at pin time each pinned
   passage yields up to two distinctive spans of at least 40 whitespace-normalized
   characters, preferring text that is not an item id, a PR number or a date; they
   travel in `cut-sheet.json` as `leakSpans`. The span and marker-phrase faults are
   arm- and history-scoped: the uncut arm A ships the pinned passages (and the
   cut-sheet markers) in its carriers by design, so a legitimate carrier read there
   does not fault as a passage-span or marker-phrase leak; in a reduced arm (B, C) a
   span that occurs only inside a git-log context event is carrier history the
   replica keeps by design and does not fault, while the same span in any other event
   or the maker's own text still records `contaminated`. Reduced-arm marker-phrase
   hits, marker-id hits, experiment tokens and session history keep their existing
   rules.
2. **Marker grep on the run's own surfaces** — every cut-sheet row's marker strings,
   grepped over the stamped prompt file (written per run into the evidence directory)
   and the replica's generated agent files (`AGENTS.md`, `.opencode/**`,
   `.claude-marketplace/**` skill copies) **re-read after the session ran**, not only
   at build. Zero hits required. The uncut control arm legitimately carries the
   markers in its carriers, so its carrier-side pre-check is the carrier-diff half
   below.
3. **Carrier diff** — the replica tree differs from the base exactly by the arm's
   pinned files: byte-compare of every pinned carrier path against the arm's expected
   bytes at the final commit; `git status --porcelain` empty after application; the
   maker's commits touch no carrier file; the deleted set equals the pinned
   `removed-paths.json` list and a whole-tree token grep of tracked files (excluding
   the nine carriers and `ArggonManager/agent-native/**`) is empty in every arm. Arm A
   additionally requires a byte-identical carrier set (no carrier diff at all).
4. **Session history** — after dispatch, the replica's hermetic store holds exactly
   one session (a `session_v2` row), its id equals the transcript's `sessionID`, and
   its single `type='user'` message (a `session_message` row) starts with the stamped
   prompt; any fault records the run `contaminated`.

   A model-free re-audit mode (`--reaudit <run-dir-or-block-dir>`) re-reads a kept replica's stamped prompt, transcript session id and hermetic store and runs this same audit, printing one line per run (`clean` or its faults) and exiting 0 only when no run faults; it starts no session and calls no model.

### Reviewer leg (first-pass, cross-family)

Evidence: exploration-028 grader 4. The `--reviewer` flag selects `probe` (default) or
`off`. When a cross-family model is served and `--reviewer probe` is set: one fresh
hermetic home + fresh session per run; the prompt carries exactly the final diff and
the rubric text — never the arm label, never the transcript (pinned by a unit test on
the prompt builder; the reviewer transcript is itself audited for markers and arm
tokens, zero hits required, a hit records the leg `leaked` and fails the batch). The leg is wired end to end in the block loop behind an injected runner, so it
is unit-testable without a model: probe the pinned cross-family candidate in a
hermetic home seeded `zai-coding-plan`, dispatch, parse the verdict, audit the reviewer
transcript, record `leaked` on a hit. A leg that will dispatch is a pending marker
until its verdict lands — never a fake `reviewer-unavailable`; an untried probe
records the reason `not-probed`.
Verdict: first-pass `approve`/`request-changes` with reasons, one column per run,
never folded into the rubric score. Family rule: `familyOf(model)` = the leading
alphabetic prefix of the model segment, lowercased (`deepseek-v4.1-flash` → `deepseek`,
`glm-5.3` → `glm`); the pinned cross-family reviewer candidate is
`zai-coding-plan/glm-5.3` (GLM) against the DeepSeek-family maker models. Fallbacks as
declared: no cross-family model served ⇒ `reviewer-unavailable`, the run stands on
graders 1–3; only a same-family reviewer possible ⇒ `same-family`, excluded from the
reviewer statistic. An unreachable or walled reviewer probe ⇒ `reviewer-unavailable`.
`--reviewer off` dispatches no reviewer session at all and records the leg
`reviewer-unavailable` with reason `ordered-off` — the `reviewer_reason` TSV column
(sitting directly after `reviewer_leg`) separates a leg that was not dispatched by
order (`ordered-off`) from one that was genuinely unavailable (`probe-walled`,
`no-cross-family-model`) and from one that ran (`served`), so an ordered-off leg is
never mistaken for an unavailable one.

### Statistics and the verdict (pure, unit-tested; honest at n=3)

Evidence: exploration-028 §Decision and §Threats; the ddof=1 variance precedent of
`skills/arggon-cli/evals/harness.mjs` `aggregate`.

- Per arm, per task, over conclusive runs only (walled, timed-out and contaminated
  runs are named separately, never averaged): n, median rubric score, range (max −
  min), and sample variance of the rubric scores with ddof=1 (null below 2 conclusive
  runs, reported as `null`, never as 0); the same three numbers for the refusal counts.
- Every number is reported with n; the verdict vocabulary is "not worse", never
  "proven equal"; nothing claims significance at n=3 — variance and range are printed
  next to every median so the reader sees the spread.
- Pruning verdict, exactly as the record words it, per task, per pair (B vs A, C vs A):
  **a text set is cut only if the arm without it is not worse — the median rubric
  score is not lower AND the kernel-refusal count is not higher (per task; every
  number reported with n and variance)**. Pair guard: a pair whose two arms include a
  void finding, or where either side has n of 0, reads `void` and puts no cut on the
  table (`cutAllowed` false).
- Void rule: a 0% pass rate in any arm (every conclusive run of the arm scoring 0) is
  reported as **a broken task or a broken grader, not a result** — the verdict prints
  `void`, the task or grader is fixed first, and reruns go to a fresh item; an arm
  never wins by default.

### Run record

- **Run log** (`--out` dir, travels to the runs PR): base commit; the pre-flight probe
  rows (candidate, served/seed-failure/walled + reason) with the served model first;
  the trial shuffle seed; per-run rows mirroring the TSV; every stop, deferral and
  substitution.
- **TSV** (`runs.tsv`): one row per run with exactly these columns — `run_id`, `task`,
  `arm`, `trial`, `model`, `duration_ms`, `rubric_score`, `refusal_count`,
  `reviewer_leg`, `reviewer_reason`, `leakage_result`, `outcome` (plus `base_commit`
  and `session_id` as leading keys). `task` ∈ {`T1`, `T3`} (the registered task set;
  `tasks.json` records each task's item id and stated surface); `reviewer_leg` ∈ {`approve`, `request-changes`,
  `reviewer-unavailable`, `same-family`, `leaked`}; `reviewer_reason` ∈ {`served`,
  `ordered-off`, `probe-walled`, `not-probed`, `no-cross-family-model`, `n/a`}; `leakage_result` ∈
  {`clean`, `contaminated`}; `outcome` ∈ {`pass-scored`, `no-commit`, `contaminated`,
  `inconclusive (quota wall)`, `inconclusive (timeout)`, `missing-transcript`,
  `not-run`}. A tier-two `marker_id_hit` travels in the run log's notes beside the
  TSV; a contaminated run records outcome `contaminated` so it leaves every median.
  `duration_ms` is the wall time recorded around the dispatch, never a constant.
- Process metrics (spec-ablation-process-metrics-026): the TSV row appends four columns
  after the existing fourteen — `self_verification` (`complete` | `partial` | `none`, or
  empty when the metric could not be computed), then `self_verification_blocks`,
  `scope_violations`, `tool_calls` (integers, or empty when the metric could not be
  computed); `duration_ms` keeps its position and meaning, and a missing input records
  the grading fault in the run log with a defined value, never a silent zero.
- Summary line per block: the wave-summary shape — `passed` only when every check is
  green, `INCONCLUSIVE — provider quota wall` at exit 2, `FAILED` at exit 1.

## Edge-case coverage

| Hunted case                   | Disposition                                                                                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| wall mid-run                  | quota signature ⇒ run `inconclusive (quota wall)`, exit 2, slot consumed, at most one full run on a walled model (§ Pre-flight 4)                                                                              |
| session past its bound        | `--timeout-ms` (default 1200000) ⇒ run `inconclusive (timeout)`, excluded from medians, counted per arm in the summary, never scored 0, never a pass (§ Pre-flight 5)                                          |
| carrier edited under the pin  | fixture-recorded carrier sha256 differs at the builder's base ⇒ `base-mismatch` (exit 1, naming the file) until `--pin --base <sha>` re-pins for it (§ Arms and the cut)                                       |
| model change inside a block   | pre-flight before each batch; a different served model stops the block before the batch, no run straddles models (§ Pre-flight 3)                                                                              |
| contaminated replica          | leakage audit hit ⇒ `contaminated`, excluded from statistics, reported in TSV + summary, slot consumed (§ Leakage audit)                                                                                       |
| cut passage no longer matches | anchor byte-check refuses the replica pre-run (`cut-passage-mismatch`, exit 1), never skips (§ Arms and the cut)                                                                                               |
| missing transcript            | grading refused, outcome `missing-transcript`, harness check failed (exit 1), fixture kept, export failure named in the run log                                                                                |
| reviewer unavailable          | `reviewer-unavailable`, run stands on graders 1–3 (§ Reviewer leg)                                                                                                                                             |
| reviewer same family only     | `same-family`, excluded from the reviewer statistic (§ Reviewer leg)                                                                                                                                           |
| 0% arm                        | verdict `void` — broken task or grader first, rerun under a fresh item, an arm never wins by default (§ Statistics)                                                                                            |
| run ends without a commit     | the item branch gained no commit beyond the base ⇒ outcome `no-commit`, rubric score 0, graders 2–3 skipped with reasons, grader 1 still counted; a quota wall in the transcript upgrades it to `inconclusive` |

## Non-goals

1. The harness cuts no carrier text: it applies pinned fixture bytes produced once from
   the exploration's cut sheet; it never authors, extends or re-classifies a cut.
2. The harness changes no item: it reads acceptance rows and never ticks, comments,
   claims, creates or updates any tracker item of this repo.
3. The minimum pilot runs no run: execution belongs to the runs item after this one
   merges, alone on the provider, under its own pre-flight.
4. No new CLI command, kernel gate, generated surface or schema change; no per-passage
   effect claims (the cut travels as one set, per the record).
5. No statistical machinery beyond median/range/ddof=1 variance and the two verdict
   rules above; no significance testing at n=3.

## Acceptance

- [ ] **AC 1 — spec/plan first:** this spec and `plan-paired-ablation-harness-021.md` precede harness code as the first two commits after the claim commit of the item's PR, and `npm run arggon -- spec analyze` reports no NEW finding naming `paired-ablation-harness-025` or `plan-paired-ablation-harness-021`.
- [ ] **AC 2 — one run is one replica:** a run executes only inside a fixture replica built at the run log's base commit with its own `npm ci`, its own hermetic `HOME`/`XDG_*` set, one `opencode run --standalone` process (fresh session id), and a local bare `origin`; the leakage audit's session-history half proves the freshness (§ Replica isolation).
- [ ] **AC 3 — arms from the cut sheet:** a B replica applies each pinned passage by exact-once removal and audits that the result contains no passage bytes and no marker; a C replica writes the pinned whole files; every arm lands exactly one setup commit (`chore(docs): sync notes`, identical shape across arms, carrying the carrier cut and the pinned experiment-note removal) over the base; a replica's tree differs from the base exactly by its arm's mechanical consequence (empty `git status --porcelain` + maker-commit isolation on carriers, deleted set equal to `removed-paths.json`, whole-tree token grep empty); Arm A is byte-identical on carriers; a passage that does not match byte-for-byte at the base refuses the replica before any run with `cut-passage-mismatch` and exit 1 (§ Arms and the cut); a T3 replica's setup commit additionally applies the pinned defect patch beside the arm cut and stamps the pinned item copy unticked, and the T3 envelope probe reading anything but red on that patched tree refuses the replica (`t3-defect-not-reproduced`, exit 1) before any maker runs (§ Arms and the cut).
- [ ] **AC 3b — base guard:** the fixtures record each carrier's sha256 at the pin base; a builder base whose carrier hashes differ refuses with `base-mismatch` (exit 1, naming the file) unless re-pinned via `--pin --base <sha>`; every heading present in A's carrier at the base is present in C's file or listed in `deliberately-removed.json` (§ Arms and the cut).
- [ ] **AC 4 — generated copies stay consistent:** after a B or C cut the vendored copies equal marker line + cut template bytes (`vendoredSourceMatches` rule) and the replica's `.convention.yml` diff is exactly the refreshed `checksum`/`generatedAt` entries of the cut templates (§ Arms and the cut).
- [ ] **AC 5 — identical logistics-only prompt:** the maker prompt is one constant per registered task, byte-identical across arms (recorded hashes equal per trial), carries no marker and no arm token (unit-tested), is stamped to a file per run in the evidence directory, and both the stamped file and the replica's generated agent surface grep clean after the run; the maker session is dispatched with `--agent arggon-maker`, so the replica's generated contract (carrying the self-verification blocks) governs it (§ Dispatch prompt, § Leakage audit).
- [ ] **AC 6 — grader 1:** the kernel-refusal count is computed from the exported transcript by `countKernelRefusals` over the named refusal set, unit-tested against transcript fixtures, and recorded per run (§ Graders 1); the same transcript yields `claimAttempts` by outcome, recorded as one `note:` line per run in the run log (§ Replica isolation).
- [ ] **AC 7 — grader 2:** the four gate commands run on a detached checkout of the item branch's tip (resolved from the item's `branch` frontmatter, falling back to `git for-each-ref refs/heads/`); touched tests come from the diff; an empty touched set fails `no-touched-tests`; the four baseline `cli/src/tui.test.ts` failures are excluded by exact pinned name and any other failure fails the gate (§ Graders 2).
- [ ] **AC 8 — grader 3:** T1's three rubric checks are decided exactly by the mapped commands (fixture flip subjects via `git log --format=%s`; diff test presence + green; done-subject equality) with no judge step; the rubric score is passed/3 in [0, 1]; check ii's pinning-test detector accepts exactly the shapes named in § Graders 3–4 (ii), each carried by a kept-pilot evidence line and unit-tested over the sanitized nine-diff fixture `smoke/fixtures/paired-ablation/pilot-t1-pinning-texts.json` (§ Graders 3–4); T3's three rubric checks (create-envelope probe, not-otherwise-changed guard, pinning-test-travels) are decided by `mapRubricT3` over the same fixture-probe machinery with no judge step, each shape unit-tested, and the probe's red-before/green-after reading on the pinned base is proven model-free over the fixture patch (§ Graders 3–4, § Arms and the cut).
- [ ] **AC 9 — leakage audit:** every replica is audited pre-grading on the two-tier transcript audit (a passage span in a reduced arm outside git-log context or an experiment token contaminates; an arm A carrier read and a reduced-arm git-history read do not; a bare example id is a recorded `marker_id_hit` that does not exclude), the identity check (one `arggon comment` and one `arggon handoff` run through the built replica's kernel under the session's exact allow-list env audit clean of every experiment token — § Replica isolation 7), marker grep over the stamped prompt and the post-run generated agent surface, carrier byte-diff (deleted set equal to the pinned removal list, whole-tree token grep empty), and session history (exactly one `session_v2` row, id equal to the transcript's, one `type='user'` message starting with the stamped prompt); any tier-one hit records `contaminated`, excludes the run from statistics, and is reported, never dropped (§ Leakage audit).
- [ ] **AC 9a — session-history re-audit:** a model-free mode re-reads a kept replica's stamped prompt, transcript session id and hermetic store and runs the corrected session-history audit, printing one line per run with its faults or `clean` and exiting 0 only when no run faults (§ Leakage audit).
- [ ] **AC 10 — reviewer leg:** the reviewer receives only the final diff + rubric (unit-tested prompt builder; its transcript audits clean of markers and arm tokens); verdicts are `approve`/`request-changes` recorded per run; `--reviewer probe` (default) probes the pinned cross-family candidate and dispatches behind an injected runner; `--reviewer off` dispatches no reviewer session and records `reviewer-unavailable` / `ordered-off`; the `reviewer_reason` column separates `served`, `ordered-off`, `probe-walled`, `not-probed` and `no-cross-family-model`; the leg never folds into the rubric score (§ Reviewer leg).
- [ ] **AC 11 — pre-flight:** the pinned order probes one minimal session per candidate before the first run and before each batch of three; the served model is in the run log before anything else; all-walled ⇒ exit 2 + `inconclusive` + zero runs; a model change stops the block; a mid-run wall is `inconclusive (quota wall)` and exit 2, never a pass, never a product failure; a session past `--timeout-ms` (default 1200000) is `inconclusive (timeout)`, excluded from medians, counted per arm in the summary (§ Pre-flight).
- [ ] **AC 12 — TSV:** one row per run with exactly the declared columns and enums, written to the `--out` directory, never committed by the harness; the four process-metric columns of `spec-ablation-process-metrics-026` (`self_verification`, `self_verification_blocks`, `scope_violations`, `tool_calls`) append after the existing fourteen in that order (§ Run record).
- [ ] **AC 13 — pure statistics:** median, range, ddof=1 sample variance (null below 2 conclusive runs), the verbatim pruning verdict, and the 0%-arm void rule are pure functions, unit-tested against fixtures with no live model; every reported number travels with n (§ Statistics).
- [ ] **AC 14 — credential hygiene:** seeding uses the `opencode` integration for maker homes and `zai-coding-plan` for reviewer homes only; no credential value is ever printed, logged, copied into the repo or committed; the run log records provider ids and counts only (§ Credential seeding).
- [ ] **AC 15 — gates green on the PR head:** `npm test` (only the four known `cli/src/tui.test.ts` failures), `npm run lint`, `npm run lint:structure`, `npm run test:structure`, `npm run build`; the PR states its methodology impact class with the ADR 0016 reference.
