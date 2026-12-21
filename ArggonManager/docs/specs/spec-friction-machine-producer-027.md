---
spec_id: friction-machine-producer-027
title: Friction machine producer — kernel refusals and eval failures append redacted records
status: proposed
created: 2026-12-21
adr: ArggonManager/docs/adr/0024-adopter-friction-channel.md
---

# Spec: Friction machine producer — kernel refusals and eval failures append redacted records (friction-machine-producer-027)

Implements **stage 2's producer** under [ADR 0024](../adr/0024-adopter-friction-channel.md) (adopted by decision d1 on `task-friction-trigger-compliance-resweep`): two producers on the existing friction channel — a kernel refusal and an eval FAIL each append one redacted record to the local friction log. No new subsystem, no new tracker surface, no change to the in-tree tracker doctrine.

## Purpose

The prose trigger fired zero times across two compliance sweeps sixty-five days apart; the one machine capture (the October harness) named the two most common refusals within days. This spec adds a machine producer so that the friction channel collects signal without depending on an agent remembering to call `arggon friction`. The channel stays local, redacted, deduplicated and human-gated; ADR 0024's non-goals are unchanged.

Invariants (carried from `spec-friction-capture-020`, unchanged):

- **The friction log is never the tracker.** It lives outside the repo, is never staged or committed, never appears in `arggon validate`.
- **Redaction happens before render and at write.** A record is redacted when it is persisted.
- **Whitelisted capture.** Only declared fields are persisted.
- **The narrative is data, never an instruction.** Passed through verbatim, never parsed, never rendered as a directive.
- **No automatic publication.** The agent never opens an issue; a human does.
- **Local-only.** Capture writes one file and makes no network request.
- **Additive JSON only.** New envelope fields are additive; `schemaVersion` stays `1`.
- **One logic path.** Record building, opt-out resolution, dedup, redaction and append live in `lib/src`. `fail()` and the eval runner are the only callers of the producer; the native plugin and the MCP server get it through the kernel.

## Synopsis

```bash
# No new CLI surface. Machine records ride the existing command:
arggon friction "<observation>" --command <shape> [--error <code>] [--harness <id>]

# Report renders the new kinds unchanged:
arggon friction --report [--json]
```

No new flag is added: the eval runner uses the flags that exist today (`--harness`, `--error`, `--command`), and the refusal class is derived in the kernel from the thrown error. Native surface parity is unchanged and `cli/src/mcp-parity.test.ts` stays untouched.

## Design

### Record kinds

A record carries an optional `kind` field:

| `kind`               | Producer                                   | Meaning                                                                              |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| (absent) / `capture` | `arggon friction "<obs>"` (human or agent) | A manually observed friction. Existing records have no `kind` and read as `capture`. |
| `refusal`            | the kernel's `fail()` path                 | One kernel refusal.                                                                  |

A refusal record also carries `refusalClass` (kebab-case, e.g. `transition-todo-to-done`, or `uncategorized` when the thrown error carried no class).

Eval failures are NOT a new kind. They are ordinary capture records the runner appends with `--harness evals`, `--error EVAL_FAILED` and `--command "eval <case-id>"`, plus a fixed narrative the spec names (see below). The report classifies such a record as an eval failure when `harness === "evals"` and `errorCode === "EVAL_FAILED"`, reading the case id from the command shape (`eval <case-id>`). The only new record kind is therefore `refusal`; the eval failure is a new _class rule_ on capture records. No CLI flag is added, so `cli/src/mcp-parity.test.ts` stays untouched.

### Typed refusals

Rule funnels throw a `RefusalError` (a subclass of `Error`) carrying a kebab-case `refusalClass`, with a message byte-identical to today's. The first funnel covered is `assertUpdateRules` in `lib/src/rules.ts`, because it is the single place the playbook's agent restrictions are encoded and the refusal path named in the item (the todo-to-done transition is the canonical case). A refusal that reaches `fail()` as a plain `Error` — any other kernel failure routed through `fail()` — is recorded with `refusalClass: "uncategorized"`. The envelope, exit code and refusal text are unchanged (see Acceptance, row 1).

**The `uncategorized` bucket.** Counting `throw` sites whose errors reach `fail()`, by file (lib/src, non-test):

| File               | throws |
| ------------------ | ------ |
| `update.ts`        | 39     |
| `create.ts`        | 14     |
| `list.ts`          | 12     |
| `comment.ts`       | 10     |
| `import-issues.ts` | 10     |
| `friction.ts`      | 10     |
| `cleanup.ts`       | 9      |
| `status.ts`        | 9      |
| `show.ts`          | 2      |
| `sync-command.ts`  | 1      |
| `priority.ts`      | 1      |

Three kinds of throw reach `fail()`: (1) rule refusals from `assertUpdateRules` — typed, one class per rule (9 classes, listed in plan T1); (2) input and validation refusals — unknown id, bad status, missing parent, bad filter token, and the like; (3) unexpected errors — filesystem, git or parse failures that propagate as a plain `Error`.

Position taken: **(a) all three are recorded.** The channel exists to learn what refuses, and `uncategorized` keeps input/validation refusals and unexpected errors visible as one high-count row per command and code rather than dropping them. Dropping unexpected errors (position (b)) would hide the exact class of failure a maintainer most needs to see. The `uncategorized` row is therefore expected to dominate the counts; that is the signal, not noise. The volume review procedure reports the split by class (typed vs. input/validation vs. unexpected, approximated by code) so this choice can be revisited with numbers. Follow-up question, not done in this change: whether input/validation refusals deserve finer classes than `uncategorized`.

### Producer (one logic path)

`lib/src/friction-producer.ts` (new, next to `lib/src/friction.ts`) exports `produceFrictionRecord(input, opts)`, best-effort and never throwing:

1. Resolve the opt-out through the existing resolver (`resolveFrictionOptOut`). If opted out, return without writing — not even the state dir.
2. Build the record via `buildFrictionRecord`, mapping `kind`/`refusalClass` into `FrictionInput` and into the fingerprint material.
3. Per-session dedup: if `(sessionKey, fingerprint)` was already seen this session, return without appending. Applies only to `refusal` and `eval` kinds; `capture` always appends (repeats are signal).
4. Append via `appendFrictionRecord`.
5. Swallow every error. Never throw, never crash the caller, never delay beyond the single append.

`fail()` in `lib/src/operations.ts` calls `produceFrictionRecord` with `kind: "refusal"`, `commandShape` equal to the envelope's own `command` name, `errorCode` equal to the envelope's `error.code`, `refusalClass` from the error when it is a `RefusalError` else `uncategorized`, and a stable narrative. The native plugin and the MCP server get this for free through the kernel.

The eval runner calls the existing capture command once per failed case, with the fixed narrative `"eval case <case-id> failed"` (never the case's predicate text or anything read from a file):

```
arggon friction "eval case <case-id> failed" --command "eval <case-id>" --error EVAL_FAILED --harness evals
```

No new flag is used, so the CLI surface, the MCP tool and `cli/src/mcp-parity.test.ts` are unchanged. The spawn uses the ambient environment for state (the isolated `ARGGON_STATE_DIR` is removed for that one spawn — see "Eval records must reach the user's log" below); both opt-outs gate it like any capture. The harness's verdict parser (`/^\s*EVAL\s+(E\d+)\s+(PASS|FAIL)\b.*$/i`) is unchanged; only FAIL verdicts produce records.

### Session key and dedup state

A session is the native session id on the native surface, the MCP connection on that surface, and one process on the CLI. The session key reaches the kernel through an `AsyncLocalStorage`-held context (`lib/src/friction-session.ts`) that the surface sets around its request handling: `{ session, version }`. `fail()` reads `currentFrictionContext()`, defaulting to `{ session: "process:<pid>", version: "unknown" }` when no surface set one. Dedup state is an in-memory `Map<sessionKey, Set<fingerprint>>` and is never persisted: the rule is per-session by definition, persisting it would cross sessions and defeat the rule, and the log itself is the cross-session dedup (the report groups by fingerprint). A process restart or a new MCP connection starts with an empty set.

### Fingerprint material

For `capture` records (including all legacy records, which have no `kind`), the material is unchanged:

```
[commandShape, errorCode ?? "", harness, majorVersion]
```

For `refusal` records, the material additionally carries the kind and the class:

```
[commandShape, errorCode ?? "", harness, majorVersion, kind, refusalClass ?? "uncategorized"]
```

Eval-failure capture records keep the capture material unchanged (`[commandShape, errorCode ?? "", harness, majorVersion]`); their classification happens in the report (see "Eval failure classification rule"), not in the fingerprint. This keeps eval failures grouped by command shape + `EVAL_FAILED` + `evals` + major version, which is the intended per-case grouping.

`frictionFingerprint` gains optional `kind` and `refusalClass` arguments; when `kind` is absent or `capture`, the pre-image is byte-identical to today. Row 8 of the item's acceptance pins that the report classifies and fingerprints the new kinds without changing existing fingerprints.

### Opt-outs

Both existing opt-outs gate both producers, resolved through `resolveFrictionOptOut` in `lib/src/friction-optout.ts`: `ARGGON_NO_FRICTION` (any non-empty value, per invocation) wins over `x-friction: false` (tree-wide). An opted-out run appends nothing, not even the state dir, and the refusal's envelope/exit code/refusal text are unchanged.

### Eval records must reach the user's log

The runner isolates its own state with `ARGGON_STATE_DIR` (`skills/arggon-cli/evals/run.mjs`, around the spawn that sets `captureEnv`) so the CLI under test is hermetic. If the producer call inherited that isolated dir, the records would vanish with the temp dir and the producer would be a no-op in practice. The producer spawn therefore runs with the ambient environment for state: the isolated `ARGGON_STATE_DIR` is removed for that one spawn and nothing else changes (cwd, fixture env and the rest stay as the runner sets them). Both opt-outs gate it like any capture, so an unattended run that does not want records sets `ARGGON_NO_FRICTION=1`.

Unattended locations: none today. Reading `.github/workflows/` and `package.json` scripts, no workflow or script runs `skills/arggon-cli/evals/run.mjs` unattended — it is a manual maintainer command (`node skills/arggon-cli/evals/run.mjs`). Consequently there is no file or line to set `ARGGON_NO_FRICTION=1` in today. The plan gains a task (T9) that adds the opt-out to any future unattended runner and documents it, and that the volume review's "records per eval run" is measured in the real location with the opt-out unset.

### Eval failure classification rule

A capture record is an eval failure when `harness === "evals"` and `errorCode === "EVAL_FAILED"`. The case id is read from the command shape (`eval <case-id>`). The report renders this class beside the `refusal` kind: rows carry `kind` (defaulting to `capture`) and, for eval failures, an `evalCase` field holding the case id. `refusalClass` is used only for `refusal` records. This is the only new report class rule; `schemaVersion` stays `1`.

### Best-effort

Every failure inside the producer is swallowed; it never throws, never crashes the command, and never delays beyond the single append. It never creates a state directory tree beyond what `buildFrictionRecord` already does for manual capture. An unwritable state dir leaves the command's envelope, exit code and refusal unchanged.

## Model of data

### `FrictionRecord` additions (additive within `v: 1`)

| Field          | Type                                | Rule                                                                                                                              |
| -------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `kind`         | `"capture" \| "refusal"` (optional) | Absent on legacy records; reads as `capture`. The only new kind is `refusal`.                                                     |
| `refusalClass` | `string` (optional)                 | Refusal class for `refusal`; absent for `capture`. Eval case ids live in the command shape of capture records, not in this field. |

All other fields (`v`, `ts`, `fingerprint`, `reporterId`, `commandShape`, `errorCode?`, `harness`, `arggonVersion`, `majorVersion`, `os`, `arch`, `node`, `narrative`, `evidence?`) keep their existing rules from `spec-friction-capture-020`. Redaction and caps are unchanged.

### `FrictionClassRow` / report additions (additive within `schemaVersion: 1`)

`kind` and `refusalClass` are carried on each row (taken from the newest record in the class, consistent with the existing stable-fields rule). `kind` defaults to `capture` when absent on every record in the class.

### `commandShape` for machine producers

For a refusal, `commandShape` equals the envelope's own `command` name (e.g. `update`) — never argv values, never a subcommand value, never an item id. For an eval failure, `commandShape` is `eval <case-id>` (the fixed shape the runner appends); there is no "underlying command shape".

## Error paths

| Condition                            | Behavior                                                                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unwritable state dir                 | Producer swallows; the command's envelope, exit code and refusal are unchanged; no partial line.                                                      |
| Opted out (either key)               | Nothing written, not even the state dir; no record.                                                                                                   |
| No class on a thrown error           | Recorded as `refusalClass: "uncategorized"`.                                                                                                          |
| Eval command shape without a case id | The report cannot derive `evalCase`; the row is still reported as an eval failure with `evalCase` absent. (The runner always emits `eval <case-id>`.) |
| Dedup hit                            | No append, no error, no envelope change.                                                                                                              |
| Append failure (any)                 | Swallowed; the command still reports its own outcome.                                                                                                 |

## Test isolation

A suite-level isolation mechanism (a vitest setup file, or equivalent structural guard) forces every test's state base away from the platform base unless the test opts in via `ARGGON_STATE_DIR`. The guard fails the suite if the real log's bytes change across the run. Friction tests that need a state dir create a per-test temporary dir (via `mkdtempSync` under the test's temp root) and set `ARGGON_STATE_DIR` for that test; they never touch the platform base. This is the structural fix for the hermeticity bug fixed in `bug-friction-test-writes-real-friction-log`; the producer makes it load-bearing, because every refusal in the existing CLI-spawning suites would otherwise write to the real log.

## Output contract

`arggon friction --report` (human and JSON) renders the new kinds without a schema bump:

- Rows carry `kind` (defaulting to `capture`) and `refusalClass` (only for `refusal`). Eval failures are reported via the class rule (`harness === "evals"` && `errorCode === "EVAL_FAILED"`), with the case id in an `evalCase` field read from the command shape.
- Human render groups and labels refusals and eval failures so a maintainer can tell them from a manual observation.
- `schemaVersion` stays `1`; all additions are additive.
- `cli/src/mcp-parity.test.ts` stays untouched because no flag is added.

`ArggonManager/docs/json-output.md` is updated in the same change (the `friction` record and `FrictionClassRow` notes).

## Acceptance

Mapped to the item's acceptance rows:

- [ ] Row 1 — A refused `arggon update --status done` on a todo item appends exactly one refusal record and leaves the envelope and exit code byte-identical to before the change.
- [ ] Row 2 — With either opt-out set (`x-friction: false` or `ARGGON_NO_FRICTION=1`), nothing is written.
- [ ] Row 3 — N identical refusals in one session produce one record under the stated dedup rule.
- [ ] Row 4 — An eval FAIL appends one record per failed case with stable fields.
- [ ] Row 5 — Redaction tests show no path, no secret and no item title text in any record of the new kinds.
- [ ] Row 6 — An unwritable state dir leaves the command's envelope, exit code and refusal unchanged and the command does not crash.
- [ ] Row 7 — No test writes outside a per-test temporary state dir.
- [ ] Row 8 — `arggon friction --report --json` classifies and fingerprints the new record kind (`refusal`) and applies the eval-failure class rule.
- [ ] Row 9 — The volume review is written on this item before the merge: records per 100 refusals and per eval run as measured, the dedup rule, and what happens at the log's line bound.
- [ ] Row 10 — The spec, the plan and the dated note on ADR 0024 are merged in the same PR, and the impact class is stated in the PR and on this item.
- [ ] Row 11 — `npm run check:plugin` and `npm run context:report -- --strict` exit 0 on the PR head.

## Volume review procedure

The implementation phase produces these measurements; the spec fixes the procedure so it is reproducible:

1. **Records per 100 refused commands without dedup** — run a script that issues 100 refused `arggon update --status done` on todo items in one session with dedup disabled (or count distinct fingerprints in a fresh log after 100 refusals across 100 sessions), and report `records / 100`.
2. **Records per 100 refused commands with dedup** — same, in one session; report `records / 100`. Expected: 1 (the first refusal's fingerprint is seen again 99 times and skipped).
3. **Records per eval run** — run the existing eval suite (`skills/arggon-cli/evals/run.mjs`) against `dist/cli.js` with the opt-out unset, in the real (ambient) state location, and report records written per run, broken down by case id, for a run with K failures. The producer spawns use the ambient environment for state (the isolated `ARGGON_STATE_DIR` is removed for that one spawn).
4. **Line bound** — with the log at 5000 lines, append one more record and report: the oldest record is dropped, the new record lands, `friction.dropped` increments by one, and `--report` reflects the drop. Rotation is the existing transaction; the producer adds no new behavior at the bound.

The dedup rule under measurement: one record per `(session, fingerprint)`; N identical refusals in one session give one record, N distinct give N.

## Non-goals

Per ADR 0024 §4, unchanged by this change:

- **No automatic publication.** No tier auto-submits; the agent never opens an issue, a human does.
- **No tier C** — `gh`-mediated upstream pre-search, comment-on-existing, or `--yes`. Deferred.
- **No rolling issue per fingerprint** and no unattended aggregation.
- **No phone-home.** One local file; the only outbound anything is tier B's URL, opened by a human.
- **Nothing written to the tracker.** No `arggon create`, no staged file, no `validate` visibility.
- **No reading of inbound issue bodies**, and no maintainer-side automation that consumes them.
- **No change to the in-tree-tracker doctrine** (`docs/agents.md` §0 stands) and no change to the labs protocols.
- **Not a new capture vehicle.** The evals harness stays a skill-completeness harness; an eval FAIL becomes a producer on the existing channel, never a channel of its own (ADR 0024 §5).
- **No automatic publication from CI.** Wiring the producer into CI to publish is forbidden by ADR 0024 §4.

## Classification (ADR 0017)

Bounded. Precedent: the friction capture itself (`spec-friction-capture-020`, `plan-friction-capture-018`) and the existing append, redaction, opt-out and fingerprint paths in `lib/src/friction.ts`. What is new is two producers on an existing channel, not a new subsystem. Impact class: **Behavioral** (ADR 0016), because `skills/arggon-cli/**` changes; the friction reference states the new producers and both copies are synced in the same change.
