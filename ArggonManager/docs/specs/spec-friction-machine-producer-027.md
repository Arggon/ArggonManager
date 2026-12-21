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
arggon friction "<observation>" --command <shape> [--error <code>] [--harness <id>] \
  [--kind capture|refusal|eval] [--class <id>]

# Report renders the new kinds unchanged:
arggon friction --report [--json]
```

`--kind` defaults to `capture` (the manual observation); `--class` carries the refusal class or the eval case id and is required for `refusal`/`eval`. Native surface parity: `tools.arggon.friction` and the `arggon_friction` MCP tool carry the same arguments; `cli/src/mcp-parity.test.ts` enforces it.

## Design

### Record kinds

A record carries an optional `kind` field:

| `kind`               | Producer                                            | Meaning                                                                              |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| (absent) / `capture` | `arggon friction "<obs>"` (human or agent)          | A manually observed friction. Existing records have no `kind` and read as `capture`. |
| `refusal`            | the kernel's `fail()` path                          | One kernel refusal.                                                                  |
| `eval`               | the eval runner (`skills/arggon-cli/evals/run.mjs`) | One failed eval case.                                                                |

A refusal record also carries `refusalClass` (kebab-case, e.g. `transition-todo-to-done`, or `uncategorized` when the thrown error carried no class). An eval record carries `refusalClass` holding the eval case id (e.g. `E16`). The field name is shared; `kind` says which interpretation applies.

### Typed refusals

Rule funnels throw a `RefusalError` (a subclass of `Error`) carrying a kebab-case `refusalClass`, with a message byte-identical to today's. The first funnel covered is `assertUpdateRules` in `lib/src/rules.ts`, because it is the single place the playbook's agent restrictions are encoded and the refusal path named in the item (the todo-to-done transition is the canonical case). A refusal that reaches `fail()` as a plain `Error` — any other kernel failure routed through `fail()` — is recorded with `refusalClass: "uncategorized"`. The envelope, exit code and refusal text are unchanged (see Acceptance, row 1).

### Producer (one logic path)

`lib/src/friction-producer.ts` (new, next to `lib/src/friction.ts`) exports `produceFrictionRecord(input, opts)`, best-effort and never throwing:

1. Resolve the opt-out through the existing resolver (`resolveFrictionOptOut`). If opted out, return without writing — not even the state dir.
2. Build the record via `buildFrictionRecord`, mapping `kind`/`refusalClass` into `FrictionInput` and into the fingerprint material.
3. Per-session dedup: if `(sessionKey, fingerprint)` was already seen this session, return without appending. Applies only to `refusal` and `eval` kinds; `capture` always appends (repeats are signal).
4. Append via `appendFrictionRecord`.
5. Swallow every error. Never throw, never crash the caller, never delay beyond the single append.

`fail()` in `lib/src/operations.ts` calls `produceFrictionRecord` with `kind: "refusal"`, `commandShape` equal to the envelope's own `command` name, `errorCode` equal to the envelope's `error.code`, `refusalClass` from the error when it is a `RefusalError` else `uncategorized`, and a stable narrative. The native plugin and the MCP server get this for free through the kernel.

The eval runner calls the same producer through the CLI (`arggon friction --kind eval --class <case-id> ...`) once per failed case, with `ARGGON_STATE_DIR` pointed at its isolated state dir. The harness's verdict parser (`/^\s*EVAL\s+(E\d+)\s+(PASS|FAIL)\b.*$/i`) is unchanged; only FAIL verdicts produce records.

### Session key and dedup state

A session is the native session id on the native surface, the MCP connection on that surface, and one process on the CLI. The session key reaches the kernel through an `AsyncLocalStorage`-held context (`lib/src/friction-session.ts`) that the surface sets around its request handling: `{ session, version }`. `fail()` reads `currentFrictionContext()`, defaulting to `{ session: "process:<pid>", version: "unknown" }` when no surface set one. Dedup state is an in-memory `Map<sessionKey, Set<fingerprint>>` and is never persisted: the rule is per-session by definition, persisting it would cross sessions and defeat the rule, and the log itself is the cross-session dedup (the report groups by fingerprint). A process restart or a new MCP connection starts with an empty set.

### Fingerprint material

For `capture` records (including all legacy records, which have no `kind`), the material is unchanged:

```
[commandShape, errorCode ?? "", harness, majorVersion]
```

For `refusal` and `eval` records, the material additionally carries the kind and the class/case id:

```
[commandShape, errorCode ?? "", harness, majorVersion, kind, refusalClass ?? "uncategorized"]
```

`frictionFingerprint` gains optional `kind` and `refusalClass` arguments; when `kind` is absent or `capture`, the pre-image is byte-identical to today. Row 8 of the item's acceptance pins that the report classifies and fingerprints the new kinds without changing existing fingerprints.

### Opt-outs

Both existing opt-outs gate both producers, resolved through `resolveFrictionOptOut` in `lib/src/friction-optout.ts`: `ARGGON_NO_FRICTION` (any non-empty value, per invocation) wins over `x-friction: false` (tree-wide). An opted-out run appends nothing, not even the state dir, and the refusal's envelope/exit code/refusal text are unchanged.

### Best-effort

Every failure inside the producer is swallowed; it never throws, never crashes the command, and never delays beyond the single append. It never creates a state directory tree beyond what `buildFrictionRecord` already does for manual capture. An unwritable state dir leaves the command's envelope, exit code and refusal unchanged.

## Model of data

### `FrictionRecord` additions (additive within `v: 1`)

| Field          | Type                                          | Rule                                                                        |
| -------------- | --------------------------------------------- | --------------------------------------------------------------------------- |
| `kind`         | `"capture" \| "refusal" \| "eval"` (optional) | Absent on legacy records; reads as `capture`.                               |
| `refusalClass` | `string` (optional)                           | Refusal class for `refusal`; eval case id for `eval`; absent for `capture`. |

All other fields (`v`, `ts`, `fingerprint`, `reporterId`, `commandShape`, `errorCode?`, `harness`, `arggonVersion`, `majorVersion`, `os`, `arch`, `node`, `narrative`, `evidence?`) keep their existing rules from `spec-friction-capture-020`. Redaction and caps are unchanged.

### `FrictionClassRow` / report additions (additive within `schemaVersion: 1`)

`kind` and `refusalClass` are carried on each row (taken from the newest record in the class, consistent with the existing stable-fields rule). `kind` defaults to `capture` when absent on every record in the class.

### `commandShape` for machine producers

For a refusal, `commandShape` equals the envelope's own `command` name (e.g. `update`) — never argv values, never a subcommand value, never an item id. For an eval FAIL, `commandShape` is the case's underlying command shape (or `eval` when the case has none).

## Error paths

| Condition                         | Behavior                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Unwritable state dir              | Producer swallows; the command's envelope, exit code and refusal are unchanged; no partial line.                      |
| Opted out (either key)            | Nothing written, not even the state dir; no record.                                                                   |
| No class on a thrown error        | Recorded as `refusalClass: "uncategorized"`.                                                                          |
| Missing case id on an eval record | Treated as a producer failure and swallowed; no record written. (Eval FAILs without a stable case id are not signal.) |
| Dedup hit                         | No append, no error, no envelope change.                                                                              |
| Append failure (any)              | Swallowed; the command still reports its own outcome.                                                                 |

## Test isolation

A suite-level isolation mechanism (a vitest setup file, or equivalent structural guard) forces every test's state base away from the platform base unless the test opts in via `ARGGON_STATE_DIR`. The guard fails the suite if the real log's bytes change across the run. Friction tests that need a state dir create a per-test temporary dir (via `mkdtempSync` under the test's temp root) and set `ARGGON_STATE_DIR` for that test; they never touch the platform base. This is the structural fix for the hermeticity bug fixed in `bug-friction-test-writes-real-friction-log`; the producer makes it load-bearing, because every refusal in the existing CLI-spawning suites would otherwise write to the real log.

## Output contract

`arggon friction --report` (human and JSON) renders the new kinds without a schema bump:

- Rows carry `kind` (defaulting to `capture`) and `refusalClass` (absent when `kind` is `capture` and the class is absent).
- Human render groups and labels the new kinds so a maintainer can tell a refusal or an eval FAIL from a manual observation.
- `schemaVersion` stays `1`; all additions are additive.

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
- [ ] Row 8 — `arggon friction --report --json` classifies and fingerprints the new record kinds.
- [ ] Row 9 — The volume review is written on this item before the merge: records per 100 refusals and per eval run as measured, the dedup rule, and what happens at the log's line bound.
- [ ] Row 10 — The spec, the plan and the dated note on ADR 0024 are merged in the same PR, and the impact class is stated in the PR and on this item.
- [ ] Row 11 — `npm run check:plugin` and `npm run context:report -- --strict` exit 0 on the PR head.

## Volume review procedure

The implementation phase produces these measurements; the spec fixes the procedure so it is reproducible:

1. **Records per 100 refused commands without dedup** — run a script that issues 100 refused `arggon update --status done` on todo items in one session with dedup disabled (or count distinct fingerprints in a fresh log after 100 refusals across 100 sessions), and report `records / 100`.
2. **Records per 100 refused commands with dedup** — same, in one session; report `records / 100`. Expected: 1 (the first refusal's fingerprint is seen again 99 times and skipped).
3. **Records per eval run** — run the existing eval suite (`skills/arggon-cli/evals/run.mjs`) against `dist/cli.js` in its isolated state dir and report records written per run, broken down by case id, for a run with K failures.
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
