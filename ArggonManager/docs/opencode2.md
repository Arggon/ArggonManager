# OpenCode2: native OpenCode V2 integration for ArggonManager

> **Status:** shipped — the native OpenCode V2 integration released in
> **0.4.0** and lives on **`main`**. The `opencode2` branch is retired (it was
> merged for the release and has since been deleted from the remote). This
> document is the entry point; the program record lives in the links at the
> bottom.

## What it is

Two layers, one logic path:

- **Portable core (unchanged).** The git-native tracker (`ArggonManager/`, legacy `tasks/`), the rules
  kernel, the CLI (`--json`) and the stdio MCP server. They work with any agent
  and any CI; nothing in the workflow requires OpenCode.
- **Native V2 surface (new, generated, zero-config, optional).** What
  `arggon init` writes into a repo plus the bundled plugin, so an OpenCode V2
  session gets the full ArggonManager workflow without configuration.

**One logic path:** every state transition goes through the kernel
(`cli/src/rules.ts` and the `run*` commands). The surface surfaces rules; it
never forks them.

## Quickstart

```bash
# 1. Get the source (main carries the integration since 0.4.0)
git clone --depth 1 https://github.com/Arggon/ArggonManager /tmp/arggon-src
cd /tmp/arggon-src
npm ci && npm run build                        # the `arggon` bin lives in dist/

# 2. Prepare YOUR repo (any repo, existing or new)
arggon init                                    # never overwrites adopter files

# 3. Open OpenCode V2 in the repo
opencode                                       # the seam is discovered automatically
```

Keeping `main` installed side-by-side (so bare `arggon` stays on `main`)? See
[Side-by-side installs](#side-by-side-installs).

Within the session you get: the `arggon-cli` skill (umbrella + on-demand
`references/`), the `/arggon-*` commands, the coordinator/worker/reviewer
agents, the native `arggon` Code Mode tools (registered by the vendored
single-file plugin, calling the inlined kernel in-process), the **TUI board
panel** (`/arggon-board` or Ctrl+P → _Open Arggon board_), and — when your
branch maps to a work item — a bounded item-context block on every model call.
MCP is optional and off the default path: `arggon mcp` and the generated
`.mcp.json` still serve other clients that configure it.

The day-to-day loop is unchanged and documented in
[`ArggonManager/docs/agents.md`](agents.md): find → claim → worktree → work → review → merge
→ done. OpenCode is simply the best runtime for it.

## What `arggon init` generates

| Artifact                                                                       | What it is                                                                                                                                                                    | Notes                                                                                                                           |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `opencode.jsonc`                                                               | Project config: formatter, compaction retention (no MCP stanza since W3) and the minimal shell gates (W4: no `--no-verify`, no force-push)                                    | Generated **only when the repo has no OpenCode config** (root or `.opencode/`); otherwise reported in `skipped[]`               |
| `.opencode/agents/arggon-{delivery-lead,maker,standards-reviewer,verifier}.md` | The repo's orchestration model as V2 agents                                                                                                                                   | Coordinator subagent allow-list; worker nesting + `arggon.create` denied; reviewer `edit` denied and read-only shell gates (W4) |
| `.opencode/commands/arggon-*.md`                                               | Eleven native commands (`/arggon-next`, `-start`, `-done`, `-handoff`, `-review`, `-status`, `-spec`, `-adr`, `-explore`, `-playbook`, `-adopt`)                              | Prompt templates driving the native tools (Code Mode `tools.arggon.*`); no CLI-driving prose, no shell blocks                   |
| `.opencode/plugins/arggon/`                                                    | Vendored **single-file** plugin bundle (kernel inlined; ambient behavior + the native `arggon` tool namespace) plus the vendored **TUI entry** `tui.tsx` (board/status panel) | Built from the in-repo source by `npm run build:plugin`; loads with no `node_modules`; drift-gated by `npm run check:plugin`    |
| `.agents/skills/arggon-cli/`                                                   | Umbrella skill + `references/` (json-contract, methodology, orchestration, pitfalls)                                                                                          | Progressive disclosure: detail loads on demand                                                                                  |
| `AGENTS.md`                                                                    | Slim router                                                                                                                                                                   | V2 reads `AGENTS.md` only (no `CLAUDE.md` fallback)                                                                             |

Everything generated flows through the repo's never-overwrite +
`x-generated` provenance machinery: untouched files refresh, modified files are
skipped (or archived with `init --backup`), and nothing is ever clobbered.

**Per-role reviewer model (opt-in, task-reviewer-per-role-model, owner decision
d7; Behavioral per ADR 0016).** The `arggon-standards-reviewer` and
`arggon-verifier` templates accept an optional `model:` frontmatter line with
**no default value in the template** — an adopter with no model configured gets
byte-identical generated agent files. A repository opts in through OpenCode's
own per-agent config capability: set `agents.<agent-id>.model`
(`provider/model[#variant]`) in its `opencode.json(c)` or
`.opencode/opencode.json(c)`; `arggon init` reads that entry and renders the
line into the generated `.opencode/agents/<agent-id>.md` frontmatter, and an
invalid model value is rejected at parse/init. This repository sets
`agents.arggon-standards-reviewer.model` to `opencode-go/deepseek-v4.1-flash`, a
second model family (a reversible default, not a decision), so a second-family
reviewer reviews maker changes before the lead's verdict. **The verdict stays
the delivery lead's** — a second-family objection reaches the lead before merge
and never becomes a verdict of its own. **Pre-registered adoption measure
(recorded before any run and before merge):** over the next 30 reviews after
the change is enabled, coverage of **≥ 27 of 30 reviews carried by the second
family** (`opencode-go/deepseek-v4.1-flash`), with **every finding
adjudicated by execution on `main`**; a shortfall is recorded with its n and
named under-covered, never a pass.

## The plugin (optional, failure-isolated)

`.opencode/plugins/arggon/` contributes ambient behavior plus the native tool
namespace:

- **Native `arggon` tools (ADR 0011, W2/W3)** — registers the twelve kernel
  tools (`tools.arggon.list`, `create`, `update`, `show`, `next`, `report`,
  `validate`, `comment`, `handoff`, `priority`, `sync`, `import_issues`) that
  call the kernel **in-process** (the bundle inlines `@arggondev/lib`) and return
  the documented `--json` envelopes. The core tools are `options.pinned` (the
  W3 eight plus `start` from W4: nine) so the runtime keeps them in its Code
  Mode catalog; a kernel failure becomes a typed tool error (`ArgonToolError`:
  kernel code + envelope) and the session continues. The whole 15-definition
  payload measures 12,189 B ≤ 12,288 B advisory (ADR 0006; re-measured with
  the `cleanup` `force` input in bug-cleanup-prune-untracked-artifacts-no-force,
  which is declared bare because of the bound — 99 B of headroom).
- **Worktree lifecycle tools (W4)** — `tools.arggon.start`, `branch` and
  `cleanup` own the item worktree through the V2 worktree domain
  (`ctx.worktree.create/list/remove`). For a fresh worktree, `start` uses the
  shared kernel dependency-preparation helper before the claim write, then
  records `branch` + `worktree_path` **in the worktree copy** and performs an
  explicit claim commit; a preparation or commit failure is a typed
  `START_FAILED`, keeps the worktree for attach/retry, and never reports an
  unqualified success. `worktree: false` is the plain CLI contract: it settles
  branch ownership (preflight, then create/attach/switch) **before** the claim
  write — so a failed switch leaves the item untouched — then records the
  branch, commits the claim on that branch, reports `worktreePath: null` /
  `worktreeCreated: false`, and pushes only when the claim commit or branch
  creation makes the branch eligible. A claim refused after this run created a
  branch rolls back only that owned branch (leaving it first, then restoring the
  previous checkout). `cleanup` classifies with the **shared kernel rule** (the same
  `classifyCleanupEntry` the CLI uses), removes merged worktrees through the
  domain, deletes their branches and clears the records in one tracker commit.
  Push and the `gh` PR step stay explicit agent steps; the CLI
  (`arggon start --worktree`, `arggon cleanup --prune`) is the documented
  fallback when the domain is unavailable. The CLI's `start` (plain and
  `--worktree`) also reports the commits a claim branch cut by that run inherits
  from the canonical checkout's **local** HEAD beyond its upstream base
  (`inheritedCommits` with the named remedy — push the primary branch, or drop
  the inherited commits), so unpushed tracker auto-commits cannot ride a PR diff
  unnoticed (bug-start-claim-branch-inherits-unpushed-tracker-commits, see
  [`json-output.md`](./json-output.md) §`start`); the native `preparation`
  receipt does not carry that report yet — the branch is cut by the host
  `ctx.worktree.create` domain — so a native run has no equivalent field until
  parity lands.

  Payload contract (documented here; the output schemas stay loose to respect
  the ADR 0006 budget and the contract tests assert the envelopes):

  | Tool      | Payload fields (beyond `ok`/`schemaVersion`/`conventionVersion`/`command`)                                                                                                                                                                                                                                             |
  | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `start`   | `id`, `branch`, `worktreePath` (`null` with `worktree: false`), `worktreeCreated`, `branchCreated`, `pushed`, `item`, `preparation?` (bounded `ready`/install/workspace/dependency-coverage receipt: `ready`, `install`, `linkedNodeModules`, `builtWorkspaces`, `linkedWorkspaces`, `manifestCoverage` (`"satisfied"` | `"stale"` | `"unknown"`), `missingDependencies` (kernel-capped at 10 names), `missingDependenciesTotal` and `gateBins` (which node_modules each declared gate binary resolves from — `"worktree"` | `"external"` | `"path"` | `"missing"` — bounded at 8), the bounded preparation log `steps` (`{ step, outcome, pkg? }`, bug-start-install-ordering, kernel-capped at 16) with `stepsTruncated` and the exact `stepsDropped` count when the kernel's own cap dropped entries (mirrored, see below), plus `truncated` when a list was capped; `ready` is the conjunction of "an install is present", "no worktree-owned package resolves into the primary", "the install provides the worktree's declared `dependencies`/`devDependencies`" and "every reported gate bin resolves inside the worktree — the clause is vacuous when nothing declared exposes a bin", so a stale primary mirror is reported as `ready: false` **with the missing names in the payload** and a gate bin resolving from a sibling checkout's `.bin` (or nowhere) is named instead of silently running the gate on a foreign install — see [`agents.md`](./agents.md) §4 for the remedy), `claimCommitted`, `claimCommit` (`committed`, `not-needed`, `failed`, or `not-attempted` with a bounded reason), `commit?`, and `rollback?` on a refused claim |
  | `branch`  | `id`, `branch`, `item`, `commit?`                                                                                                                                                                                                                                                                                      |
  | `cleanup` | `base`, `candidates[]` (`id`, `status`, `branch`, `path`, `removable`, `reason`, `action`, `forced?`, `blockingPaths?`, `blockingTotal?`, `blockingTracked?`, `blockingTrackedTotal?`, `via?`), `pruned[]` (`id`, `action`, `error?`, `leftoverPath?`, `leftoverBranch?`, `forced?`, `via?`), `failures[]`, `commit?`  |

  `start`'s `preparation` receipt is the bounded pre-claim dependency receipt
  the row above describes plus two ADDITIVE fragments the kernel builds in the
  same pass and the native projection forwards verbatim: `preparation.claim`,
  the claim-stamp receipt (task-single-writer-worktree-enforcement), and
  `preparation.env`, the worktree env contract (spec worktree-env-contract-016).
  Both ride every `start --worktree` run of both surfaces; a `worktree: false`
  run carries no `preparation` at all. Neither fragment refuses a claim by
  itself — a fired `claim.foreignWrites` becomes a refusal only under
  `x-tracker.strict-worktree-writes`, and `env.written: false` is a warning
  channel — so the claim-commit receipt stays authoritative.
  [`json-output.md`](./json-output.md) §`start` carries the long-form prose for
  the CLI's flat `claim`/`env` (the six env keys, the single-writer detection,
  the take-over audit trail); the table below is the native spelling, one row
  per field, and `opencode/plugins/arggon/opencode2-doc-contract.test.ts` reads
  these rows against real `start` runs, so a field that ships without a row here
  fails that suite. A trailing `?` marks a field the payload omits on some
  paths; `Bound` names the kernel constant that caps a list (`lib/src/worktree.ts`).
  `preparation.stepsTruncated` and `preparation.stepsDropped` are the KERNEL's
  own decision about the bounded preparation log — the flag and its
  dropped-entry count — and they are **mirrored, never re-derived**
  (bug-native-steps-truncated-flag-dropped,
  bug-fresh-worktree-refusal-prose-drops-prep-step-truncation): the kernel caps
  that log at `MAX_PREP_STEPS = 16` and sets the pair together when it drops
  entries, so a run with more preparation decisions than that arrives with a
  shortened `steps` list, `stepsTruncated: true` and the exact `stepsDropped` —
  the same event the CLI's `prepSteps` carries with the same mirrored pair (see
  [`json-output.md`](./json-output.md) §`start`), and the count the refusal
  prose quotes so a capped log is never presented as complete. Both are
  additive within the payload: the flag also folds into `truncated`, so a
  caller watching only that one still learns the log is not the whole log.

  | Field                                            | Type                                                   | Bound                                  | Notes                                                                                                                                                                                                                                                                                                                                                                            |
  | ------------------------------------------------ | ------------------------------------------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `preparation.ready`                              | `boolean`                                              | —                                      | The conjunction of the four clauses the `start` row spells out; a stale primary mirror reports `false` with the missing names below.                                                                                                                                                                                                                                             |
  | `preparation.install`                            | `"linked" \| "existing" \| "missing" \| "unavailable"` | —                                      | Worktree install state the kernel observed (`WorktreeInstallState`); `unavailable` also covers a link whose target is gone.                                                                                                                                                                                                                                                      |
  | `preparation.linkedNodeModules`                  | `boolean`                                              | —                                      | `true` when this run linked the primary checkout's install into the worktree.                                                                                                                                                                                                                                                                                                    |
  | `preparation.builtWorkspaces`                    | `string[]`                                             | —                                      | Workspace packages this run built in the worktree; `[]` in a repo that declares none.                                                                                                                                                                                                                                                                                            |
  | `preparation.linkedWorkspaces`                   | `string[]`                                             | —                                      | Packages whose install still resolves into the **primary** checkout — non-empty withholds `ready`.                                                                                                                                                                                                                                                                               |
  | `preparation.manifestCoverage`                   | `"satisfied" \| "stale" \| "unknown"`                  | —                                      | Whether the install provides what the worktree's own `package.json` declares; `unknown` when nothing was compared, never `satisfied`.                                                                                                                                                                                                                                            |
  | `preparation.missingDependencies`                | `string[]`                                             | kernel `MAX_MISSING_DEPENDENCIES` (10) | Declared names the install does not provide; `missingDependenciesTotal` carries the exact count behind the cap.                                                                                                                                                                                                                                                                  |
  | `preparation.missingDependenciesTotal`           | `number`                                               | exact                                  | Full count behind `missingDependencies`; the two differ only when the list was capped.                                                                                                                                                                                                                                                                                           |
  | `preparation.gateBins`                           | `object[]`                                             | kernel `MAX_GATE_BINS` (8)             | Entries `{ name, source, path? }`, `source` = `"worktree" \| "external" \| "path" \| "missing"`; `path` is absent when `source` is `"missing"`. `[]` leaves `ready` unchanged.                                                                                                                                                                                                   |
  | `preparation.steps?`                             | `object[]`                                             | kernel `MAX_PREP_STEPS` (16)           | The bounded preparation log (bug-start-install-ordering): entries `{ step, outcome, pkg? }` naming WHICH prep path ran, so a silent skip becomes nameable. Omitted when the log is empty.                                                                                                                                                                                        |
  | `preparation.stepsTruncated?`                    | `boolean`                                              | kernel `MAX_PREP_STEPS` (16)           | Present only when the kernel's own log hit that cap and dropped entries — MIRRORED, never re-derived (bug-native-steps-truncated-flag-dropped): this seam's own list cap (32 names) sits above the kernel's, so re-deriving the flag from it could never fire and a shortened `steps` reached the agent as if it were the whole log. It also folds into `preparation.truncated`. |
  | `preparation.stepsDropped?`                      | `number`                                               | exact                                  | The kernel's own count of the entries its `MAX_PREP_STEPS` cap dropped, present exactly when `stepsTruncated` is — MIRRORED, never re-derived (bug-fresh-worktree-refusal-prose-drops-prep-step-truncation): the refusal prose quotes it, and the CLI's `stepsDropped` carries the same number, so a capped log is never presented as complete.                                  |
  | `preparation.truncated?`                         | `boolean`                                              | —                                      | Present only when bounding shortened something (an over-cap list, a clipped string), so a capped list never reads as the whole set.                                                                                                                                                                                                                                              |
  | `preparation.env?`                               | `object`                                               | —                                      | Worktree env contract (spec worktree-env-contract-016): the `.arggon.env` write, the copy-if-absent `.env` seed and the read-only ignore probe. Present even under `x-worktree.env: false` (then `written: false` + `warning`).                                                                                                                                                  |
  | `preparation.env.written`                        | `boolean`                                              | —                                      | `true` only when THIS run created `.arggon.env`; an attach re-run reports `false` with `warning`.                                                                                                                                                                                                                                                                                |
  | `preparation.env.path?`                          | `string`                                               | —                                      | Absolute path of the env file whenever knowable — also on the attach that left an existing file byte-identical.                                                                                                                                                                                                                                                                  |
  | `preparation.env.keys?`                          | `string[]`                                             | the six `WORKTREE_ENV_KEYS` (6)        | The keys a fresh write contains, in file order; absent on an attach re-run, which rewrote nothing.                                                                                                                                                                                                                                                                               |
  | `preparation.env.seededDotenv?`                  | `string`                                               | —                                      | Absolute path of the worktree `.env` seeded copy-if-absent from the primary checkout; never overwritten, never interpreted.                                                                                                                                                                                                                                                      |
  | `preparation.env.gitignored?`                    | `boolean`                                              | —                                      | `git check-ignore .arggon.env` probe answer; absent when the probe did not answer.                                                                                                                                                                                                                                                                                               |
  | `preparation.env.warning?`                       | `string`                                               | —                                      | Why nothing was (re)written or what degraded (opt-out, write failure, existing file left byte-identical); `written: false` guarantees it.                                                                                                                                                                                                                                        |
  | `preparation.claim?`                             | `object`                                               | —                                      | Single-writer claim receipt (task-single-writer-worktree-enforcement) for the stamp at `<worktree git dir>/arggon-claim.json` — in the git dir, never the work tree. Absent only for a kernel caller that requested no stamping.                                                                                                                                                 |
  | `preparation.claim.stamped`                      | `boolean`                                              | —                                      | `true` when the worktree carries a stamp after the run — this run's, or the PREVIOUS owner's when a fired detection suppressed the replacement.                                                                                                                                                                                                                                  |
  | `preparation.claim.foreignWrites?`               | `object`                                               | —                                      | A fired attach-time detection: the previous stamp named a DIFFERENT identity AND tracked files moved after that claim. Exactly one of `foreignWrites`/`takeOver` is ever present.                                                                                                                                                                                                |
  | `preparation.claim.foreignWrites.owner`          | `string`                                               | —                                      | Identity the worktree was stamped with (the presumed previous owner).                                                                                                                                                                                                                                                                                                            |
  | `preparation.claim.foreignWrites.claimedAt`      | `string`                                               | —                                      | That owner's claim timestamp (the mtime anchor), ISO-8601.                                                                                                                                                                                                                                                                                                                       |
  | `preparation.claim.foreignWrites.files`          | `string[]`                                             | kernel `MAX_CLAIM_WRITE_NAMES` (10)    | Tracked paths modified after the claim, capped; `total` stays exact.                                                                                                                                                                                                                                                                                                             |
  | `preparation.claim.foreignWrites.total`          | `number`                                               | exact                                  | Full count of tracked paths modified after the claim.                                                                                                                                                                                                                                                                                                                            |
  | `preparation.claim.takeOver?`                    | `object`                                               | —                                      | Deliberate take-over of a presumed-dead stamped owner (`takeOverWorktree: true`, default OFF), recorded only when a detection fired — then the fired evidence moves here instead of `foreignWrites`.                                                                                                                                                                             |
  | `preparation.claim.takeOver.at`                  | `string`                                               | —                                      | ISO-8601 take-over time.                                                                                                                                                                                                                                                                                                                                                         |
  | `preparation.claim.takeOver.by`                  | `string`                                               | —                                      | Identity that took the worktree over (the new stamped owner).                                                                                                                                                                                                                                                                                                                    |
  | `preparation.claim.takeOver.replacedIdentity`    | `string`                                               | —                                      | Identity of the stamp this take-over replaced.                                                                                                                                                                                                                                                                                                                                   |
  | `preparation.claim.takeOver.replacedClaimedAt`   | `string`                                               | —                                      | That stamp's claim timestamp.                                                                                                                                                                                                                                                                                                                                                    |
  | `preparation.claim.takeOver.replaced`            | `object`                                               | —                                      | The replaced stamp in full — the audit trail names the presumed-dead owner, their item and branch, not an opaque id.                                                                                                                                                                                                                                                             |
  | `preparation.claim.takeOver.replaced.identity`   | `string`                                               | —                                      | The replaced stamp's owner identity.                                                                                                                                                                                                                                                                                                                                             |
  | `preparation.claim.takeOver.replaced.item`       | `string`                                               | —                                      | Item the replaced stamp claimed.                                                                                                                                                                                                                                                                                                                                                 |
  | `preparation.claim.takeOver.replaced.branch`     | `string`                                               | —                                      | Branch recorded on the replaced stamp.                                                                                                                                                                                                                                                                                                                                           |
  | `preparation.claim.takeOver.replaced.claimedAt`  | `string`                                               | —                                      | The replaced stamp's claim time, ISO-8601.                                                                                                                                                                                                                                                                                                                                       |
  | `preparation.claim.takeOver.replaced.assignee?`  | `string`                                               | —                                      | Assignee recorded on the replaced stamp, when known.                                                                                                                                                                                                                                                                                                                             |
  | `preparation.claim.takeOver.replaced.surface?`   | `string`                                               | —                                      | Surface that wrote the replaced stamp (`cli`/`native`), diagnostic only.                                                                                                                                                                                                                                                                                                         |
  | `preparation.claim.takeOver.replaced.takeovers?` | `object[]`                                             | kernel `MAX_CLAIM_TAKEOVERS` (5)       | The persisted take-over chain that stamp already carried (oldest first), entries `{ at, by, replacedIdentity, replacedClaimedAt }`; absent on a stamp that never saw a take-over.                                                                                                                                                                                                |
  | `preparation.claim.takeOver.files`               | `string[]`                                             | kernel `MAX_CLAIM_WRITE_NAMES` (10)    | The evidence the fired detection saw, capped exactly like `foreignWrites.files`.                                                                                                                                                                                                                                                                                                 |
  | `preparation.claim.takeOver.total`               | `number`                                               | exact                                  | Full count behind `takeOver.files`.                                                                                                                                                                                                                                                                                                                                              |
  | `preparation.claim.warning?`                     | `string`                                               | —                                      | Degradation note (e.g. the stamp could not be written, so a take-over went unrecorded) — never blocking.                                                                                                                                                                                                                                                                         |

  `cleanup` prune removal is **observed**, never assumed: the domain removal is
  checked against the directory and `git worktree list` before anything else
  happens, and a domain that resolves without removing (or fails) falls through
  to the literal `git worktree remove` fallback — the same primitive the `start`
  rollback uses, with the force policy of the shared classification instead of
  the rollback's blanket force, so git keeps refusing dirty worktrees unless
  the caller armed `force` for an entry whose blockers are ALL untracked
  (bug-cleanup-prune-untracked-artifacts-no-force; tracked modifications are
  never force-discarded, and the skip names the blockers and the remedy). A
  recorded path that is no longer a **live** worktree — missing on disk, or a
  leftover directory whose gitdir link is gone (git lists the record as
  `prunable` after an interrupted removal) — is a stale record, never a removal
  candidate (bug-cleanup-stuck-when-worktree-dir-gone): the run skips the
  removal, prunes the dead git record itself (`pruned stale git worktree
record`; the record pins the branch, so it goes before `deleted branch`),
  still deletes the merged branch and clears the record — any leftover
  directory is left in place.
  `removed worktree`, `deleted branch` and `cleared worktree_path`
  are reported only when the removal is observably complete; otherwise the
  candidate reports one bounded `failed` action plus a `failures[]` entry
  carrying `leftoverPath` (the worktree that is still there) and
  `leftoverBranch`, and both the branch and the `worktree_path` record are
  preserved so the next `cleanup` can retry. Per-candidate failures never abort
  the run and the cleared records still share ONE tracker commit.

  `cleanup({ release: "<id>" })` is the other arm of the same domain — the
  inverse of `start` for a claim that was dropped
  (bug-unclaim-leaves-worktree-record-without-reaper). Five refusals, in the
  shared kernel rule `classifyReleaseEntry`: the item is terminal
  (`done`/`cancelled`, whose remedy is `--prune`, merge-gated), the item is
  still claimed (**unconditional**), another identity's stamp shows a live
  writer, the worktree has uncommitted/untracked content (refused before
  anything is reaped, so a failed release keeps the stamp and env file; the
  stamp is reaped only after an observed removal), or the removal-blocker
  probe (`git status --porcelain`) did not answer (also refused before
  anything is reaped, and `take_over_worktree` does not bypass it). A
  recorded path that is no longer a live worktree — missing on disk, or a
  leftover directory whose gitdir link is gone
  — is a stale record for the release too
  (bug-cleanup-release-stale-record-wedge): the domain removal is skipped
  (nothing to remove), the dead git record is pruned (it pins the branch), the
  branch git's dead record still names is deleted and the record is cleared —
  the leftover directory is left in place. `take_over_worktree` is the audited
  hatch for a presumed-dead stamped owner on an unclaimed item, the only thing
  that forces the removal, and is refused without a `release`. The release owns
  its tracker commit and reports it, exactly like the CLI.
  `update` cannot release — it is frontmatter-only, and it is the same call that
  CLEARS a `worktree_path` record — so the native `update` payload carries the
  additive `claimFootprint` receipt naming this call instead. See
  [`json-output.md`](./json-output.md) §`cleanup` and
  [`agents.md`](./agents.md) §Unclaim.

  Every pre-commit `start` failure carries `claimCommitted: false` and a
  `claimCommit.status: "not-attempted"` receipt (with preparation/rollback
  context when known). `rollback` reports observed `preparationRemoved`,
  `worktreeRemoved`, and `branchDeleted` values; `branchDeleted: null` means
  this invocation did not own a branch, and a plain-start rollback also reports
  `restoredBranch` when the checkout was returned to its previous branch. A
  commit or push failure after the claim commit — and an unexpected failure at
  any later phase — reports the truthful committed outcome (status + hash)
  instead. Failures are typed tool errors
  carrying the code + envelope: `START_FAILED`, `BRANCH_FAILED` and
  `CLEANUP_FAILED` (per-candidate prune failures stay in `pruned`/`failures`,
  like the CLI).

### Where every native tool resolves the tracker root

**The rule: a `tools.arggon.*` call resolves the tracker root from the _calling
session's_ own directory, re-read on every call.** The kernel then walks up from
it looking for `ArggonManager/.convention.yml` (legacy `tasks/`) exactly as the
CLI walks up from its own cwd — one logic path, ADR 0011. So a session working in
`../<repo>-<id>` reads and **commits in that worktree, on that worktree's
branch**, and a session working in a plain checkout commits in that checkout on
whatever branch it has checked out. Both are the CLI's behavior by construction,
not a second rule.

| the call comes from                                              | the tracker root is                                  | a `comment` commit lands on                                   |
| ---------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------- |
| a session in `../<repo>-<id>` (after `session_move`)             | the worktree                                         | the item branch, inside the worktree — hence in the item's PR |
| a session in a non-worktree checkout (the primary, or any clone) | that checkout                                        | the branch checked out there                                  |
| no calling session (ambient/headless invocation)                 | the plugin instance's `ctx.location.directory`       | that location's checked-out branch                            |
| a session whose directory cannot be resolved                     | **refused**: `error.code: "SESSION_ROOT_UNRESOLVED"` | nothing is written                                            |

**Why the session's directory and not something else.** V2 hands a plugin tool
no directory: the runtime builds the tool context as `{ sessionID, agent,
messageID, id, progress, signal }`, so `sessionID` is the only per-call signal of
where the session works, and `ctx.session.get({ sessionID })` →
`Session.Info.location.directory` is what `session_move` updates. The three
alternatives are all wrong for this model:

- **`ctx.location.directory`** is the _plugin instance's_ location — V2 documents
  it as "the plugin instance's location, not the location of every session it can
  access or event it receives". Captured at `setup`, it is stale by construction
  after a move: that is exactly the defect
  ([`bug-native-tools-commit-to-primary-checkout`](arggon-manager/opencode2-native/native-redesign/bug-native-tools-commit-to-primary-checkout.md)),
  which put worker evidence commits on the primary's `main` instead of the item
  branch and still answered `ok: true`.
- **`process.cwd()`** is the host process's launch directory (a background
  `opencode serve` carries its own), never the session's.
- **The item's recorded `worktree_path`** is chicken-and-egg: reading it needs
  the tracker root this step is resolving. It stays authoritative for _what
  `start` attaches to_, not for _where a call resolves_.

**Refusing beats guessing.** Once a session is known, an unresolvable directory
raises a typed tool error instead of falling back to the plugin location: a
silent `ok: true` on the wrong branch is the failure this rule exists to prevent,
so the call is refused and nothing is written. The fallback to the plugin
location applies only when there is no calling session at all (there is then
nothing to disagree with) and when the host has no `ctx.session.get` (older
runtime: the rule degrades to the pre-2.0 behavior rather than breaking).

**`start` is unaffected in shape.** Its tracker root is the session's, but the
worktree it creates or attaches is still placed next to the **canonical
checkout** (`ctx.location.project.canonical`) at `../<canonical-basename>-<id>`,
and the claim is still written into that worktree's copy. Claiming a second item
from inside an existing worktree session therefore works exactly as before.

Deterministic evidence: `opencode/plugins/arggon/tools.test.ts` →
`"tracker-root resolution from the calling session"` runs `comment`, `handoff`,
`update`, `create` and `branch` from a real linked worktree and asserts the
commit's branch, its reachability from the pushed item branch, and a primary
checkout that is byte-for-byte untouched; `"resolveToolCwd"` and
`"plugin-context: session directory wiring"` pin the resolution order and the
refusal. The real-runtime leg lives in `npm run smoke:opencode`.

#### `session_move` does rebind — but it is not a guarantee

**Verified against the real runtime, 2026-10-05, in the session that owns this
fix.** The handoff of `bug-native-tools-commit-to-primary-checkout` left one
question open — does `ctx.session.get` answer correctly for a session that
moved, from a plugin instance bound to the old location? — and the answer is
**yes**. In one live worker session, `tools.arggon.show({ id, meta: true })`
resolved the **primary** checkout first (reporting a stale `todo` copy with no
assignee), then, immediately after `opencode.session_move` into the item
worktree, resolved the **worktree** copy — `status: in_progress`, `assignee`,
`branch` and `worktree_path` all present. The resolution rule above is sound and
`session_move` is a working mitigation for it.

What `session_move` is **not** is a _guarantee_, and it cannot be: a session
that never moves resolves to the primary, and nothing in the old envelope said
so. A worker whose _shell_ is in a worktree while its _session_ is still in the
primary got a perfect, silent `ok: true` plus a commit hash, on the primary's
branch. That is how 7 open PRs became invisible to the tracker: their items sat
at `todo` with no assignee, no branch and no `worktree_path` while finished work
sat in orphaned worktrees. So the hole is not "the wrong directory is resolved"
— it is **"the wrong directory is resolved and nothing says so"**.

#### The binding guard: resolved vs expected

Every call is now also held against the per-worktree identity in scope for it.
There are three sources, in the order the seam consults them — the first two are
declarations the **caller** makes, the third is the declaration the **dispatch
surface** made:

| source              | carrier                                                                                                                                              | what it declares                                                                                                                                            |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| on disk             | `.arggon.env` at the resolved directory (or up to 8 parents, so a session opened below the worktree root still finds it)                             | `ARGGON_WORKTREE_PATH` plus the rest of the identity — `ARGGON_WORKTREE_ID`, `ARGON_ITEM`, `ARGGON_WORKTREE_BRANCH`, `ARGGON_STATE_DIR`, `ARGGON_CACHE_DIR` |
| in the environment  | the host `process.env`, when the worktree session sourced that file (the pairing the README documents)                                               | the same keys                                                                                                                                               |
| the claim footprint | `.arggon.env` in a **sibling worktree** of the resolved checkout, discovered through `git worktree list --porcelain` and keyed by the call's item id | the same keys — for the item this very call names                                                                                                           |

The first two are read from the documented env contract
([spec worktree-env-contract-016](specs/spec-worktree-env-contract-016.md)): the
`.arggon.env` `start --worktree` writes at a worktree root, which until 2026-10-05
was written, reported and reaped but **never read back for resolution**. The
third source closes the hole the first two left
([bug-native-guard-silent-without-worktree-declaration](../agent-native/agent-coordination/parallel-worktree-runtime-isolation-ports-state-services/bug-native-guard-silent-without-worktree-declaration.md)):
both caller sources are _reconciling_ — they hold the resolution against a
declaration the caller made — so a worker that never moved its session and never
sourced anything declared nothing, and the 2026-10-05 incident (7 open PRs
invisible to the tracker: writes from the primary answering `ok: true` with a
hash while the claim, the branch and the work sat in a worktree) still
reproduced in silence. The claim itself is the missing declaration:
`start --worktree` — the dispatch surface — writes the worktree's `.arggon.env`
the moment it claims, so the expectation exists **before the worker's first
tracker write**, with nothing sourced. The guard now reads it from the claim's
checkout.

The rule is deliberately narrow so it cannot wedge correct work:

- **No declaration anywhere AND no worktree claims the item** → no expectation,
  nothing reported, nothing refused, and the envelope stays byte-identical to
  the CLI's. This is the ordinary primary checkout, an adopter without
  worktrees, and a follow-up item filed straight into the tracker.
- **The resolved checkout IS the declared worktree** → the session is where it
  says it is; the write proceeds there.
- **The caller declared a worktree and the call resolved somewhere else** →
  the disagreement. A **write** is refused with `error.code:
"TRACKER_ROOT_MISMATCH"`, naming the resolved checkout, every declared one and
  the source each came from, plus both remedies (move the session, or clear the
  stale declaration). Nothing is written. A **read** is never refused — it
  reports the same information on the envelope, so the state is detectable
  without mutating anything.
- **No caller declaration, but a sibling worktree claims the call's item** →
  the same disagreement, and it is **reported, not refused**: every item-scoped
  envelope, read or write, carries `trackerRoot` and `trackerRootMismatch` naming
  the claiming worktree and the file its declaration was read from. The write
  still lands where the session resolved — the deliberate decision recorded
  below, not an oversight.

Identity is compared **by path only**, never by `ARGGON_WORKTREE_ID`: a
long-lived `opencode serve` can carry a stale id from an earlier worktree
session while sitting at the right path, and refusing there would block correct
work. The id, branch and state/cache dirs are still read and reported. Reading
the contract is never fatal — a missing, unreadable, oversized or
identity-free file declares nothing and degrades to the previous behavior, and
the same holds for the footprint scan: a failed `git` call, an empty worktree
listing, or a worktree without the contract file (`x-worktree.env: false`, a
pre-spec-016 worktree, a plain `git worktree add`) declares nothing. The scan is
bounded — at most 64 worktree roots, one bounded `.arggon.env` read per root —
so a call can never turn into a crawl of the repo's worktrees.

#### Design decision: who declares, when, and what a legitimate unsourced write looks like

Recorded here rather than left implicit in code, because it decides what the seam
refuses and what it merely shows:

- **Who declares:** the **dispatch surface**, not the worker.
  `tools.arggon.start({ worktree: true })` (CLI: `arggon start <id> --worktree`)
  writes the worktree's `.arggon.env` at claim time. The worker never sources
  anything and never has to remember to; the README's sourced-environment
  pairing stays supported but is no longer load-bearing.
- **When:** at claim, before the maker is dispatched — so the expectation exists
  before the first tracker write, the property the incident lacked.
- **What a legitimate unsourced primary-checkout write looks like:** two shapes.
  (a) An item **no worktree claims anywhere** — creation, follow-up filing, an
  adopter without worktrees, an env-contract opt-out: there is no footprint, so
  nothing is reported and the envelope is byte-identical. (b) The **claim's own
  lifecycle, run from the canonical checkout** — the post-merge terminal flip
  (`/arggon-done`) and the unclaim of a dropped claim both write `update` from
  the primary while the worktree still exists, and no native remedy would land
  them on the right branch (moving the session would write an already-merged
  branch). Case (b) is why the footprint **reports** while the caller-declared
  case **refuses**: a caller declaration is a stated expectation with a clean
  recovery (clear it, or move); a claim footprint is information the seam adds,
  not a violation it adjudicates.
- **What is never touched:** sessions that cannot declare at all. The guard is
  native-surface only — the CLI resolves its root from its own cwd and can never
  hold two candidates against each other — so humans, CI and scripts keep the
  complete surface unchanged.
- **Exempt by shape:** the worktree-lifecycle tools (`start`, `branch`,
  `cleanup`) are never held to the footprint: they manage the claim from the
  canonical checkout by design (an attach MUST work from the primary). Only the
  item-scoped kernel tools (`update`, `show`, `comment`, `handoff`) carry the
  item id the scan keys on; the pool reads (`list`, `next`) name no item and stay
  byte-identical.

#### Additive receipt fields

Present **only when a worktree is involved** — a worktree identity was found, or
a declaration disagreed. A plain checkout returns the CLI's bytes unchanged,
which is what keeps `native tool outputs mirror the CLI --json envelopes` (ADR
0011, one logic path) holding; an always-on field would break byte-parity for
every ordinary call to buy visibility only the interesting cases need. Additive
within `schemaVersion: 1`; the per-tool output JSON Schema is left alone (it
sits 126 B under the ADR 0006 advisory catalog budget, and it already documents
that it never rejects a valid envelope — `additionalProperties` defaults to
`true`).

| field                 | type     | meaning                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trackerRoot`         | `string` | The absolute checkout the tracker root resolved from (the tracker dir's parent). Always present alongside `trackerWorktree` or `trackerRootMismatch`, so a mismatch can never be reported without saying which checkout it resolved to.                                                                                                                                                        |
| `trackerWorktree`     | `object` | The identity read from the resolved checkout: `{ source, path?, id?, item?, branch?, stateDir?, cacheDir? }`, in the documented key order. `source` is the `.arggon.env` path or the literal `process.env`.                                                                                                                                                                                    |
| `trackerRootMismatch` | `object` | The disagreement: `{ resolved, declared[], sources[] }` — what the call bound to, every worktree in scope for this call (declared by the caller, or claiming the item as the footprint), and where each declaration came from. Present on reads (never fatal); on writes it is carried by the caller-declared refusal, and reported (never fatal) when the expectation is the claim footprint. |

Deterministic evidence: `opencode/plugins/arggon/tools.test.ts` →
`"tracker-root binding against the declared worktree identity"` builds a real
linked worktree, writes its `.arggon.env` in the contract's exact format, and
drives the seam in four states — session left in the primary with the worktree
declared (every writing tool refuses, both checkouts byte-identical afterwards);
the same read reporting the mismatch and the resolved root instead of refusing;
session correctly in the worktree (`.arggon.env` read in full, the commit on the
worktree branch, the primary untouched); and a primary checkout with no claiming
worktree anywhere (no refusal, envelope byte-identical to the CLI's), plus a
sibling worktree claiming a DIFFERENT item, which declares nothing for this one.
One further case covers a stale `.arggon.env` naming another worktree with no
environment involved. `"the claim footprint declares for an unsourced session"`
drives the incident state itself — session bound to checkout A, worktree B
claiming the item, NOTHING sourced — and pins that the WRITE reports `trackerRoot`

- `trackerRootMismatch` (naming the claiming worktree and the `.arggon.env` its
  declaration was read from) instead of proceeding silently, that the same READ
  reports it, that the caller-declared refusal is unchanged once a declaration IS
  sourced, that the claim's own lifecycle still works from the canonical checkout
  (post-merge flip reported and landed; `start` attaches and is never held to the
  footprint), and that the pool reads stay byte-identical. The scan's own pins: the
  porcelain parser, the hit / miss / skip-the-resolved-root discovery, the 64-root
  bound and the degrade-when-git-cannot-answer path. `"worktree identity parsing"`
  pins the parser against missing, oversized, malformed and non-contract files.
  Neutralizing `trackerRootMismatch` fails 10 of the 22 binding tests — 5 from the
  caller-declared suite, 4 from the claim-footprint suite and 1 from the parsing
  suite; the survivors pin deliberately unchanged behavior.

* **Permissions (W4)** — the generated seam adds minimal shell gates (deny
  `git commit --no-verify*`, `git push --force*`, `git push -f*`,
  `git push *+*`, with the lease-checked `--force-with-lease` /
  `--force-with-lease=*` / `--force-if-includes` spellings re-allowed after the
  force deny — the last matching rule wins, so the discriminator is the lease,
  not the spelling; `agents.md` §Force-push spellings) that
  complement — never replace — the kernel invariants; the shipped agents add
  role gates (reviewer `edit`/subagent denied plus read-only shell gates;
  worker `arggon.create` denied; coordinator subagent allow-list; verifier
  `edit`/`subagent` plus every tracker write — `comment` included — denied,
  with its read-only tracker tools granted explicitly in both spellings:
  `bug-verifier-cannot-read-the-tracker-no-allow-side`). Native tool
  actions normalize to `<namespace>_<tool>` (`arggon_update`), MCP tools to
  `<server>_<tool>` (`arggon_arggon_update`): a `deny` removes the tool from
  the Code Mode catalog. The base policy stays allow-all, so ordinary and
  headless sessions are never blocked; the verifier's explicit read `allow`s
  exist because a read set that rests on that default is a default, not a
  contract (`agents.md` §Orchestration). **Which layer honors the block, probed
  per runtime** (`bug-task-permissions-enforcement-not-observed`, harness
  `npm run smoke:permissions-probe`): the OpenCode V2 runtime's own permission
  layer reads the project `permissions` array for every agent and picks up an
  edit made after a session started (fresh run, continued session, long-lived
  service — all enforced); the ZCode/Claude seams do not read it and run their
  own `hooks/gate.mjs` gate; the vendored plugin declares no permission surface
  of its own; the kernel stays the enforcement of record (`agents.md` §Which
  layer enforces the seam's shell gates).
* **MCP is out of the default path (W3)** — the plugin no longer registers
  `mcp.servers.arggon` and never touches `ctx.mcp`; the generated config carries
  no MCP stanza. `arggon mcp` and `.mcp.json` remain for non-OpenCode clients
  that configure it explicitly (`doctor` reports a present stanza as optional).
* **TUI board and status (W5)** — `.opencode/plugins/arggon/tui.tsx` (the
  vendored TUI entry: OpenCode discovers it beside the server bundle) registers
  a `session.panel` contribution named `arggon.board` and a one-line
  `sidebar.content` status. The panel renders the current tree
  (initiative → epic → story → leaf) with per-item status glyphs, the
  dependency mark (`⌫deps`), the session's active item (`ARGON_ITEM` or the
  `feat/<id>`/`fix/<id>` branch) and the kernel `next` suggestion. `r` re-reads
  the tree, `f` toggles full-screen, `esc` closes. The data path is
  `board.ts` → the inlined kernel (no rule fork, no writes); the vendored TUI
  entry imports the board surface from the bundle relatively and lets the
  runtime resolve `solid-js`, so the adopter tree still needs no `node_modules`.
* **Session ↔ item correlation** — `ARGON_ITEM` env → observed `arggon` calls
  (shell invocations and Code Mode `tools.arggon.<name>(…)` calls) →
  `feat/<id>` / `fix/<id>` branch. For the prompt-admission stamp the
  **worktree env contract** (`.arggon.env`, spec-worktree-env-contract-016) is
  consulted first, because it is the only source that names the session's own
  worktree; the chain above is its fallback on a plain checkout.
* **Bounded context** — injects an `arggon show --json`-shaped item block
  (≤ 1024 B) per model call, so it is present after compaction by construction.
* **Prompt-admission stamp (T4)** — the `prompt` hook writes a bounded
  branch/item stamp into the admitted prompt's own `metadata`
  (`payload.metadata.arggon`), so a persisted user message carries the item it
  was opened under. Metadata only: the prompt text, files, agents, skills and
  `delivery` are left byte-identical, and nothing permission-related is touched.
* **Compaction retention (T4)** — the `compaction` hook re-injects the item
  block into the checkpoint-summary request's system instructions exactly once,
  so the summary is produced WITH the item in scope. It never sets `result`: the
  model still writes the summary.
* **Event-driven panel refresh (T4)** — the open board panel follows the host's
  OpenCode event stream (`context.data.on`, the surface the built-in TUI plugins
  use on 2.0.26; there is no `context.event` there — probed 2026-10-13) and
  re-reads the tracker on the events that mean argon work landed:
  `session.shell.ended` (a command run through the session's shell endpoint —
  the TUI prompt's shell mode or the API) and `session.step.ended` (an agent
  step, which is where the shell tool calls and the native `tools.arggon.*`
  calls live). A mutation made by
  another terminal fires no event and stays invisible until the next event or
  `r` — the panel has no timer and no watcher, by contract.
* **Session ergonomics** — renames the session to the claimed item; surfaces
  the recorded `worktree_path` for `session_move`.
* **Hygiene signal** — logs a non-blocking warning when `arggon validate`
  fails after a commit (the pre-commit/CI gates stay authoritative).

Every path is wrapped: a plugin failure logs and no-ops. The CLI and MCP keep
working with the plugin broken or absent.

## TUI board and status (W5)

The board/status surface is a TUI plugin contribution, not a CLI screen: open a
session and run `/arggon-board` (Ctrl+P → _Open Arggon board_, or `ctrl+g`, also
work; outside a session the command toasts "open a session first"). The host
owns sizing/focus/full-screen; the plugin owns the content. The sidebar line
shows the active item (`arggon ▶ <id> <status>`) or `arggon · N ready · next
<id>`, where _ready_ follows the kernel definition (`isClaimable` + unclaimed
`todo` + all dependencies terminal). Without a tracker
the panel shows `no ArggonManager tracker found here`, and a corrupt tracker
(duplicate ids) shows `tracker unreadable: …` instead of crashing the slot —
the session keeps working in both cases.

The tree is navigable (W6 `task-native-panel-interaction`): every line carries a
one-column cursor gutter, `j`/`k` (or `↓`/`↑`) move the `❯` cursor, `PgUp`/`PgDn`
page, `g`/`Home` and `G`/`End` jump to the first/last line, and `r` re-reads the
tracker keeping the cursor on the same item when it still exists (the 200-line
cap is preserved; the window follows the cursor when it passes it). `Enter`
toggles an inline detail block under the selected line — the item's acceptance
rows plus its body, read through the kernel's bounded `runShow` path, sanitized
and capped (16 rows, 200 chars/row) — and `Esc` closes the block before the
panel. `n` jumps to the kernel `next` suggestion and `a` to the session's active
item (`ARGON_ITEM` or the `feat/<id>`/`fix/<id>` branch), with a toast when there
is no target. Nothing in the panel writes to the tracker.

The panel is **fresh without polling** (T4): while it is open it subscribes to
the host event stream (`context.data.on`) and re-reads the tracker when a step
ends or a session shell command finishes — the events that mean argon work
landed, so `arggon create/update/done/…` run from the session repaints the open
panel within a frame and no keypress. The subscription is disposed with the
panel (`onCleanup`), there is no timer or filesystem watcher anywhere in the
entry, and a host without that surface keeps the manual `r` reload and nothing
else. A tracker change made OUTSIDE OpenCode (another terminal) is deliberately
not observed: the panel is event-driven, not a watcher.

**Manual checklist** (no interactive driver in CI — the automated evidence is
`npm run smoke:tui`, which drives exactly this flow in a PTY: init → tree →
`/arggon-board` → panel captured):

| Step                                                           | Expected                                                                                                                                                                                                               |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open a session, run `/arggon-board`                            | Panel opens, header `arggon board · N item(s) · next: <id>`, counters line, indented tree (I/E/S/T/B badge + status glyph + id + title), cursor `❯` on the first line                                                  |
| `j` / `k` (or `↓`/`↑`)                                         | Cursor moves one tree line down/up; the selected line is marked `❯`; `j` at the last line stays there                                                                                                                  |
| `PgUp` / `PgDn`, `g` / `Home`, `G` / `End`                     | Cursor pages (10 rows) or jumps to the first/last line; the window follows beyond the 200-line cap                                                                                                                     |
| `n` / `a`                                                      | Cursor jumps to the kernel `next` suggestion / the session's active item (`ARGON_ITEM` or `feat/<id>`/`fix/<id>` branch); a toast when there is no target                                                              |
| `Enter`                                                        | Inline detail block under the selected line: `┌ argon detail · <id> — <title>`, acceptance rows `[ ]`/`[x]`, bounded sanitized body, `└ x/y acceptance · path`; `Enter` again or moving the cursor returns to the tree |
| `Esc` (detail block open)                                      | Detail block closes; the tree stays with the cursor where it was                                                                                                                                                       |
| `esc` (no detail block)                                        | Panel closes; the session view returns; nothing else changes                                                                                                                                                           |
| `f`                                                            | Presentation toggles to full-screen and back (host no-op on a narrow terminal — it is already full-screen)                                                                                                             |
| `r`                                                            | Tree is re-read from disk (edits to items appear); the cursor stays on the same item when it still exists, else clamps                                                                                                 |
| A session shell command or agent step mutates the tracker (T4) | The open panel repaints the new state with no keypress (the event stream refreshed it). A change made outside OpenCode (another terminal) does NOT appear: the panel has no timer and no watcher — press `r`           |
| Resize to a narrow terminal (< ~70 cols)                       | Panel stays full-screen, each line clips with `…`, no wrap/ghost (the detail block clips with it)                                                                                                                      |
| Sidebar (wide terminal, ~160 cols)                             | `arggon ▶ <active item> <status>` when the session resolves an item, else `arggon · N ready · next <id>`; the host hides the sidebar on narrower terminals                                                             |
| Open the TUI outside a tracker                                 | `arggon board · no ArggonManager tracker found here`; session unaffected                                                                                                                                               |
| Open the TUI with a corrupt tracker (duplicate item ids)       | `arggon board · tracker unreadable: Duplicate id '…'`; no "crashed in slot" overlay, session unaffected; `Enter`/`n`/`a` stay inert                                                                                    |

## Guarantees

- **Never overwrite:** adopters own their files from the moment they exist.
- **One logic path:** no rule logic outside `cli/src/rules.ts`; the plugin and
  tools call the kernel.
- **Cross-agent:** CLI + MCP are first-class without OpenCode; ACP clients
  (Zed etc.) inherit the surface automatically.
- **Version discipline:** the playbook pins the tested OpenCode version
  (`ArggonManager/docs/playbooks/opencode.md`, currently 2.0.12) and records the known
  gotchas (e.g. the static `@opencode/plugin` import needs `node_modules`; the
  bundled plugin uses the guarded pattern).

## Verify it works

```bash
npm test                      # 1438+ tests
npm run smoke:opencode        # headless scenarios on a real OpenCode runtime: dependency-less bundle, one session per native command, the W4 worktree lifecycle + invariants + permissions
npm run smoke:opencode:wave   # scripted coordinator/worker/reviewer wave (2 fixtures)
npm run smoke:permissions-probe  # per-runtime permissions probe (bug-task-permissions-enforcement-not-observed): one denied + one allowed command per runtime — V2 session (fresh, continued after a config edit, long-lived service), the ZCode/Claude hook gates, the kernel refusals, the plugin's empty own surface; deterministic legs model-free (also in `npm test`), V2 legs need opencode + credentials and skip otherwise
npm run smoke:native-start-cold  # deterministic + model-free: the native tools.arggon.start cold worktree (dependency-requiring pre-commit gate, bounded readiness/claim-commit receipt, claim commit with only the item file, re-run attach, untouched installs)
npm run smoke:opencode:prompt-stamp  # deterministic + model-free (T4): the prompt-admission stamp, the compaction retention, the no-polling timeline and the off-contract silence on a real `opencode serve` + scripted provider
npm run smoke:opencode:panel-refresh  # deterministic + model-free (T4): the open board panel refreshes from the OpenCode event stream (session shell endpoint → `session.shell.ended`) with no keypress, and a tracker change no event announced never appears (no polling)
npm run smoke:tui             # TUI evidence on a real runtime: init seam, plugin discovery, PTY run, /arggon-board opens and renders the tree
npm run context:report --strict   # context budgets: AGENTS.md, MCP schemas, item block, keep.tokens
```

`smoke:opencode` and `smoke:opencode:wave` are **model-driven and timing
sensitive**: run them on their own, without a concurrent test suite or another
headless harness (a loaded machine can stall a provider call past the per-command
timeout and leave a scenario half-done). The deterministic gates (`npm test`,
lint/build/`check:plugin`, `validate`) are safe to run in parallel; `smoke:tui`,
`smoke:native-start-cold` and `smoke:opencode:prompt-stamp` are
model-free and cheap — the latter two need `npm run build` first, because they
drive the native tools and the vendored bundle against **this checkout's**
plugin source and kernel build, not a vendored or primary-copy build. The plugin
smokes (`smoke:opencode`, `smoke:native-start-cold`'s move leg and the T4 two)
all serve under a hermetic HOME now: the supervisor resolves plugin ids
globally, so a machine-global
`~/.config/opencode/plugins/arggon/index.ts` competes with the fixture's
vendored copy for the same id and the run could silently exercise the wrong
plugin — HOME/`XDG_*` point into a disposable root, each smoke asserts from the
host's own log that the fixture's copy is the one that loaded, and
`smoke:opencode` seeds the credentials its model-driven sessions need into the
disposable data home through `opencode auth export`/`import`.

## Side-by-side installs

> Written while the integration lived on the `opencode2` branch (retired after
> the 0.4.0 merge). The technique below is branch-agnostic and still applies
> whenever a development checkout must coexist with an installed release: two
> checkouts of the same package collide on the same `arggon` bin shim, and the
> fix is a second name resolved per project.

Both checkouts declare the same `arggon` bin (`package.json` → `./dist/cli.js`),
so two `npm link` installs collide: the last one wins and the global shim
silently points at whichever checkout linked last. To keep the installed
release as bare `arggon` and still drive a development checkout's build, give
the dev build a second name and let each project resolve it locally.

**Option A (recommended): named shim + per-project PATH.** Leave `arggon` →
the installed release; add a wrapper for the dev checkout:

```bash
npm ci && npm run build        # dist/ is gitignored; build before shimming

mkdir -p ~/.local/share/arggon-oc2/bin
cat > ~/.local/share/arggon-oc2/bin/arggon <<'SH'
#!/usr/bin/env bash
exec node /home/<user>/Projects/ArggonManager-opencode2/dist/cli.js "$@"
SH
chmod +x ~/.local/share/arggon-oc2/bin/arggon
ln -sf ~/.local/share/arggon-oc2/bin/arggon ~/.local/bin/arggon-oc2
```

The wrapper `exec`s `node`, so it is immune to the `tsc` exec bit (see the dev
checkout notes below) and never touches the global `arggon`. It also needs
`~/.local/bin` on `PATH` for the `arggon-oc2` name.

Then make bare `arggon` resolve to the shim **inside the project** — a
`mise.toml` at the project root:

```toml
[env]
_.path = ["~/.local/share/arggon-oc2/bin"]
```

- mise prepends that directory ahead of the Node bin dir that owns the global
  `arggon`; verified with `mise exec -- which arggon` →
  `~/.local/share/arggon-oc2/bin/arggon`. Normal mode auto-trusts the config
  on `mise exec`; paranoid mode needs `mise trust`.
- The per-project PATH applies when mise is active in the shell
  (`mise activate`) or via `mise exec`; a plain shell still gets `main`.
- Both builds report `0.3.0`, so tell them apart by path
  (`readlink -f "$(which arggon)"`). Build identity is
  [`task-npm-packaging`](../arggon-manager/cli/install-ergonomics/task-npm-packaging.md)
  scope.

**Option B: frozen prefix install.** Pack the checkout into an isolated prefix
instead of linking it:

```bash
npm ci && npm run build        # npm 12 blocks the packed copy's prepare; build first
npm install -g --install-links --prefix ~/.local/share/arggon-oc2 <checkout>
ln -sf ~/.local/share/arggon-oc2/bin/arggon ~/.local/bin/arggon-oc2
```

- `--install-links` makes npm pack the directory instead of symlinking it;
  without it, npm 12 links `<checkout>` and the copy is not frozen (verified).
  Installing a tarball (`npm pack`, then
  `npm install -g --prefix ~/.local/share/arggon-oc2 <tarball>`) is
  equivalent. The tarball carries `dist/` because npm follows the declared
  `bin` into the gitignored directory (verified on npm 12.0.2).
- **npm 12 script caveat:** install scripts run only when approved, so
  `npm link` / `npm install -g .` on an _unbuilt_ checkout exit 0 with no
  `dist/` and no bin — the copy's `prepare` never runs (verified on npm 12.0.2).
  In this recipe the explicit `npm run build` is what puts `dist/` in the pack
  (`npm ci` builds via the root `prepare` too); if you link a checkout
  directly instead, run `npm install` first and link after, or approve the
  script by its resolved identity (`npm install -g . --allow-scripts=arggon-manager (or npm install-scripts approve)`).
  The tarball path in the [root README](../../README.md#install) is the
  supported install.

Option B also benefits from the same `mise.toml` snippet: both layouts expose
an `arggon` shim in `~/.local/share/arggon-oc2/bin`.

### `mise.toml` (tracked) vs `mise.local.toml` (machine-local)

|               | `mise.toml`                                      | `mise.local.toml`       |
| ------------- | ------------------------------------------------ | ----------------------- |
| Committed     | yes                                              | no — keep it out of git |
| Fresh clone   | inherits the PATH                                | does not inherit        |
| New worktree  | inherits the PATH                                | does not inherit        |
| Collaborators | inert path entry until they build their own shim | unaffected              |

Use the tracked `mise.toml` for oc2 projects: work happens in worktrees, and an
untracked `mise.local.toml` silently disappears in every one of them — exactly
where sessions and workers run, bare `arggon` would fall back to `main`. Keep
`mise.local.toml` for personal overrides you do not want to impose.

### Why bare `arggon` must resolve per project

The generated seam used to call bare `arggon` everywhere; W3 removed the MCP
stanza and the plugin's MCP auto-registration from the default path, so the
remaining runtime uses are the plugin's `arggon show` / `arggon validate`
fallbacks and the headless bootstrap/CI commands. If an oc2 project resolves
`arggon` to `main`, those fallbacks drive the wrong build.

The sharper caveat: **the OpenCode server spawns `arggon` with the PATH of the
shell that launched it**, not the project shell's. A background server started
elsewhere keeps resolving `main` even inside an oc2 project (observed:
`node …/node/26.7.0/bin/arggon mcp`, the global `main` link, spawned for the
oc2 checkout). Two fixes:

- Launch (or relaunch) OpenCode from a shell in the project with mise active:
  `cd <project> && opencode`.
- Or pin the absolute shim in the MCP command:
  `"command": ["/home/<user>/.local/share/arggon-oc2/bin/arggon", "mcp"]` —
  verified: the spawned server then runs the oc2 `dist/cli.js`. The path is
  machine-specific, so keep the pin out of shared configs.

### Dev checkout bootstrap

- `npm run build` (`tsc` plus the `postbuild` step) emits the gitignored
  `dist/cli.js` and chmods it to `0755`, so a plain symlink works; `npm link`
  and `npm install -g` also produce working bin links, and Option A's wrapper
  sidesteps the question (`exec node …` does not need the bit). Refresh the
  CLI after every pull or branch switch — how depends on the layout:
  - **Option A (named shim):** rebuild the checkout (`npm run build`). The
    wrapper `exec`s the checkout's `dist/cli.js`, so the rebuild is what
    updates the CLI the project resolves.
  - **Option B (frozen prefix):** reinstall/repack. The prefix runs the packed
    copy's `dist/`, which no checkout rebuild touches; re-run the Option B
    recipe (build, then the `--install-links` install) after every pull or
    branch switch.
- `.opencode/plugins/arggon/index.ts` and `.agents/skills/*` are gitignored
  generated copies of committed sources; a fresh dev checkout — and every new
  worktree — has none. `arggon init` regenerates them (never overwriting
  modified files), and the copy tests regenerate a missing or stale derived
  copy (`cli/src/plugin-copy.test.ts` — which also drift-gates the committed
  artifact — and `cli/src/skill-copy.test.ts`). Until then
  `Ctrl+P → Plugins` will not list `arggon`.

### Verify the side-by-side setup

```bash
# 1. the project shell resolves bare arggon to the oc2 shim
which arggon                    # → ~/.local/share/arggon-oc2/bin/arggon
readlink -f "$(which arggon)"   # → the shim (A) / <prefix>/lib/node_modules/…/dist/cli.js (B)

# 2. the plugin is discovered by the project's OpenCode server
#    TUI: Ctrl+P → Plugins → arggon (local, active)
#    (the response also lists the builtin plugins; the arggon entry reads:)
opencode api plugin.list --param "location[directory]=$PWD"
# → {"id":"arggon","source":{"type":"local","path":"…/arggon/index.ts"},"state":{"status":"active"}}

# 3. the MCP server connects
opencode api mcp.list --param "location[directory]=$PWD"
# → {"name":"arggon","status":{"status":"connected"}}
```

The first `plugin.list` call may boot the location and race the plugin load —
run it twice, or start a session in the project first.

## Headless bootstrap and CI (no model, no MCP)

The packaged `arggon` bin keeps `init` / `validate` / `doctor` / `--json` for
bootstrap and model-less CI (ADR 0011: a plugin cannot create the repo it lives
in and CI has no model). `arggon init` vendors the adopter workflow to
`.github/workflows/arggon.yml` — install the bin, then
`arggon init --no-commit` → `arggon validate --json` (plus `doctor`/`list`
diagnostics), with an optional drift gate on the committed seam. Nothing in
that flow touches OpenCode, a model or MCP: the tracker and the bin are enough.
Full recipe, install variants (both packages are published since 0.4.0 — the
released install is `npm install -g arggon-manager`) and the fixture that
exercises it: [`ArggonManager/docs/ci.md`](ci.md).

## Upgrading

- **The surface:** re-run `arggon init` — untouched artifacts refresh, modified
  ones are skipped, `--backup` archives before regenerating.
- **OpenCode itself:** refresh the playbook per its upgrade policy and re-run
  the A/B plugin-import probe on each 2.x minor.

## Where the program lives

| Document                                                                                                                                                          | Content                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`ArggonManager/docs/adr/0010-opencode2-native-architecture.md`](adr/0010-opencode2-native-architecture.md)                                                       | The architecture decision (two layers, one logic path, vendored-plugin policy)            |
| [`ArggonManager/docs/specs/spec-opencode2-009.md`](specs/spec-opencode2-009.md) + [`ArggonManager/docs/plans/plan-opencode2-009.md`](plans/plan-opencode2-009.md) | Program contract and wave plan (implemented)                                              |
| [`ArggonManager/docs/explorations/exploration-opencode-v2-native-009.md`](explorations/exploration-opencode-v2-native-009.md)                                     | The research: V2 capability map, inert surfaces, candidates                               |
| [`ArggonManager/docs/playbooks/opencode.md`](playbooks/opencode.md)                                                                                               | Pinned version, conventions, testing, upgrade policy                                      |
| [`ArggonManager/docs/ci.md`](ci.md)                                                                                                                               | Headless bootstrap and CI: the packaged bin, the adopter workflow, the model-less fixture |
| `ArggonManager/arggon-manager/opencode2/`                                                                                                                         | Every work item with evidence, review verdicts and handoffs                               |

## FAQ

**Do I need OpenCode to use ArggonManager?** No. The CLI and MCP are portable;
the surface is additive.

**I already have an OpenCode config.** The config seam is skipped and your file
is never touched; the vendored plugin still delivers the native `arggon` tools.
If your config carries an `arggon` MCP stanza, `arggon doctor` reports it as
optional (the native tools do not need it; keep it only for other clients).

**Where does the integration ship?** On `main`, since 0.4.0 — the `opencode2`
branch was merged for the release and then retired (deleted from the remote);
this document describes what ships, not a parallel branch.

**Something looks wrong in a session.** Run `arggon doctor` (OpenCode section),
and check the playbook's troubleshooting notes; file findings as tracker
items, not GitHub issues.
