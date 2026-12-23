/**
 * In-process kernel operations (W1, task-native-kernel-lib).
 *
 * One function per command the machine surfaces consume: each operation calls
 * the same `run*` kernel function the CLI uses and returns the exact documented
 * `--json` envelope (`ArggonManager/docs/json-output.md`) plus the CLI
 * exit-code semantics. ADR 0011 §4 (one logic path, one library): the CLI, the
 * stdio MCP adapter and (from W2/W3) the native plugin tools all reach the
 * kernel through these operations, so envelope assembly and failure codes
 * exist exactly once.
 *
 * Boundaries:
 * - No printing. Callers emit `outcome.envelope` themselves (`emitJson` in the
 *   CLI, JSON tool text in the MCP/native surfaces).
 * - No argv parsing, TTY gates or human formatting: those stay in `cli.ts`.
 * - Kernel errors never escape: they come back as the documented `ok: false`
 *   envelope with the command's failure code, so a tool surface can turn them
 *   into a typed tool error without try/catch.
 */
import { relative, sep } from "node:path";
import { homedir } from "node:os";
import { classifyAcceptance, type AcceptanceState } from "./acceptance.js";
import { classifyDecisionBrief, type DecisionBriefState } from "./brief.js";
import { readConventionVersion } from "./convention.js";
import { isRefusalError } from "./rules.js";
import { currentFrictionContext } from "./friction-session.js";
import { produceFrictionRecord } from "./friction-producer.js";
import { toContractWorkItem } from "./contract.js";
import { runCreate, type CreateOptions } from "./create.js";
import { runComment, type CommentOptions, type CommentResult } from "./comment.js";
import { runHandoff, type HandoffOptions, type HandoffResult } from "./handoff.js";
import {
  runImportIssues,
  type ImportIssuesOptions,
  type ImportIssuesResult,
} from "./import-issues.js";
import { acceptanceBody } from "./items.js";
import { failEnvelope, successEnvelope, type JsonEnvelopeBase, type JsonError } from "./json.js";
import { runList, type ListOptions } from "./list.js";
import { runNext, type NextOptions } from "./next.js";
import {
  runPriorityMigrate,
  type PriorityMigrateEntry,
  type PriorityMigrateOptions,
} from "./priority.js";
import { runReport, type ReportGroup, type ReportHygiene, type ReportRisk } from "./report.js";
import {
  FrictionError,
  appendFrictionRecord,
  buildFrictionRecord,
  clearFrictionLog,
  frictionDroppedPath,
  frictionLogPath,
  type FrictionInput,
  type FrictionOptions,
  type FrictionRecord,
} from "./friction.js";
import {
  buildFrictionPublishDoc,
  type FrictionPublishDoc,
  type FrictionPublishTier,
} from "./friction-publish.js";
import { readFrictionReport, type FrictionReport } from "./friction-report.js";
import { runShow, type ShowComment, type ShowOptions } from "./show.js";
import { runSync } from "./sync-command.js";
import type { SyncFilled, SyncResult } from "./sync-types.js";
import type { RankedFrom } from "./tree-state.js";
import { commitPayload, type CommitPayload } from "./tracker-commit.js";
import { runTrend, type TrendResult } from "./trend.js";
import type { Issue, WorkItem as ContractWorkItem } from "./types.js";
import { maybeCommitUpdate, runUpdate, type UpdateOptions, type UpdateResult } from "./update.js";
import { runValidate } from "./validate.js";
import type { TrackerLayout } from "./paths.js";

/** Envelope payload fields (the command-specific fields documented per command). */
export type EnvelopePayload = Record<string, unknown>;

/** Success envelope: the shared base plus the command payload. */
export type KernelSuccessEnvelope<P extends EnvelopePayload = EnvelopePayload> =
  JsonEnvelopeBase & {
    ok: true;
  } & P;

/** Failure envelope: the shared base plus the error and any partial payload. */
export type KernelFailureEnvelope<P extends EnvelopePayload = EnvelopePayload> =
  JsonEnvelopeBase & {
    ok: false;
    error: JsonError;
  } & P;

/**
 * One command outcome: the ready-to-emit envelope plus the exit code the CLI
 * applies. `ok` mirrors `envelope.ok` and is the discriminant a tool surface
 * uses for `isError`.
 */
export type CommandOutcome<P extends EnvelopePayload = EnvelopePayload> =
  | { ok: true; envelope: KernelSuccessEnvelope<P>; exitCode: 0 | 1 }
  | { ok: false; envelope: KernelFailureEnvelope<P>; exitCode: 0 | 1; error?: Error };

function succeed<P extends EnvelopePayload>(
  command: string,
  payload: P,
  conventionVersion: number,
): CommandOutcome<P> {
  return {
    ok: true,
    envelope: successEnvelope(command, payload, conventionVersion) as KernelSuccessEnvelope<P>,
    exitCode: 0,
  };
}

/**
 * Failure envelope for a thrown kernel error. `cwd` (not the repo root) feeds
 * the convention version, matching the CLI's failure path byte for byte; a
 * successful run reports the version of the detected tracker root instead.
 */
function fail<P extends EnvelopePayload = EnvelopePayload>(
  command: string,
  cwd: string,
  code: string,
  err: unknown,
): CommandOutcome<P> {
  const error = err instanceof Error ? err : new Error(String(err));
  const ctx = currentFrictionContext();
  produceFrictionRecord(
    {
      observation: "kernel refused",
      command,
      error: code,
      kind: "refusal",
      refusalClass: isRefusalError(error) ? error.refusalClass : "uncategorized",
    },
    { cwd, version: ctx.version },
  );
  return {
    ok: false,
    envelope: failEnvelope({
      command,
      message: error.message,
      code,
      conventionVersion: readConventionVersion(cwd),
    }) as KernelFailureEnvelope<P>,
    exitCode: 1,
    error,
  };
}

// ---------------------------------------------------------------------------
// list / show / next / report / validate (pure reads)
// ---------------------------------------------------------------------------

export type ListOperationOptions = ListOptions & {
  /** Compact ADR 0006 shape is the default; `true` restores null/empty fields. */
  full?: boolean;
};

export type ListPayload = {
  items: ContractWorkItem[];
  /**
   * Additive (bug-claim-pool-computed-from-main-misses-branch-claims): the
   * checkout the items were read from — `{ branch, head, note }`. Claims made
   * on unmerged branches are not in this tree; the note says so and points at
   * `arggon sync`, which reports them (`branchClaims`).
   */
  rankedFrom: RankedFrom;
};

export function listOperation(opts: ListOperationOptions): CommandOutcome<ListPayload> {
  try {
    const result = runList(opts);
    return succeed(
      "list",
      {
        items: result.items.map((item) =>
          toContractWorkItem(item, result.root, { full: opts.full === true }),
        ),
        rankedFrom: result.rankedFrom,
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("list", opts.cwd, "LIST_FAILED", err);
  }
}

export type ShowPayload = {
  item: ContractWorkItem;
  path: string;
  /**
   * Report-only product-acceptance state of THIS item, from the `accept:` header
   * convention (ADR 0021 §4, `classifyAcceptance`):
   * `accepted｜changes-noted｜none｜self-accepted` — one bounded enum token,
   * additive within `schemaVersion: 1`, and read from the item's canonical body
   * (so a bounded comment tail can never hide it).
   *
   * Carried on every view, `--meta` included: it is a classification, not
   * prose, and it is what a caller needs before deciding whether a container's
   * decision is on the record. It never gates the read.
   */
  acceptance: AcceptanceState;
  /**
   * Report-only decision-brief state of THIS item, from the `decide:`/`decided:`
   * header convention (ADR 0026, `classifyDecisionBrief`):
   * `none｜open｜decided｜self-decided` — one bounded enum token, additive within
   * `schemaVersion: 1`, and read from the item's canonical body so a bounded
   * comment tail can never hide it.
   *
   * Carried on every view, `--meta` included, and **ungated**: it is a pure read
   * of the body, so all four states report whoever armed what. It never gates
   * the read.
   */
  decision_brief: DecisionBriefState;
  /**
   * `--body` (or an MCP body request) includes the full body plus every
   * comment; the compact view includes only the bounded comment tail.
   */
  body?: string;
  comments?: ShowComment[];
};

export function showOperation(opts: ShowOptions): CommandOutcome<ShowPayload> {
  try {
    const result = runShow(opts);
    return succeed(
      "show",
      {
        item: toContractWorkItem(result.item, result.root),
        path: result.path,
        acceptance: classifyAcceptance(acceptanceBody(result.item), result.item.assignee),
        decision_brief: classifyDecisionBrief(acceptanceBody(result.item), result.item.assignee),
        ...(opts.body === true
          ? { body: result.item.body, comments: result.allComments.map((c) => ({ ...c })) }
          : { comments: result.comments.map((c) => ({ ...c })) }),
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("show", opts.cwd, "SHOW_FAILED", err);
  }
}

export type NextPayload = {
  suggestion: {
    item: ContractWorkItem;
    parentChain: string[];
    reason: string;
    blockedBy: string[];
    unblocks: number;
  } | null;
  /**
   * Additive (bug-claim-pool-computed-from-main-misses-branch-claims): the
   * checkout the candidate pool was ranked from — `{ branch, head, note }`.
   * The pool never silently ranks from `main` alone: every envelope names the
   * tree, and the note points at `arggon sync` for branch-resident claims.
   */
  rankedFrom: RankedFrom;
};

export function nextOperation(opts: NextOptions): CommandOutcome<NextPayload> {
  try {
    const result = runNext(opts);
    const suggestion = result.suggestion
      ? {
          item: toContractWorkItem(result.suggestion.item, result.root),
          parentChain: result.suggestion.parentChain,
          reason: result.suggestion.reason,
          blockedBy: result.suggestion.blockedBy,
          unblocks: result.suggestion.unblocks,
        }
      : null;
    return succeed(
      "next",
      { suggestion, rankedFrom: result.rankedFrom },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("next", opts.cwd, "NEXT_FAILED", err);
  }
}

export type ReportOperationOptions = {
  cwd: string;
  /** Mine git history for weekly completions and cycle time (pure read). */
  trend?: boolean;
  /** Trend window start, YYYY-MM-DD (requires `trend`). */
  since?: string;
};

export type ReportPayload = {
  groups: ReportGroup[];
  /** Additive (task-container-hygiene-check): report-only terminal-container hygiene. */
  hygiene: ReportHygiene;
  /** Additive (issue #871): report-only risk-triage audit. */
  risk: ReportRisk;
  trend?: TrendResult;
};

export function reportOperation(opts: ReportOperationOptions): CommandOutcome<ReportPayload> {
  try {
    if (opts.since !== undefined && opts.trend !== true) {
      // Same guard and message text as the CLI.
      throw new Error("--since requires --trend");
    }
    let trend: TrendResult | null = null;
    if (opts.trend === true) {
      try {
        trend = runTrend({ cwd: opts.cwd, since: opts.since });
      } catch (err) {
        return fail("report", opts.cwd, "TREND_FAILED", err);
      }
    }
    const result = runReport({ cwd: opts.cwd });
    const payload: ReportPayload = {
      groups: result.groups,
      hygiene: result.hygiene,
      risk: result.risk,
    };
    if (trend) payload.trend = trend;
    return succeed("report", payload, readConventionVersion(result.root));
  } catch (err) {
    return fail("report", opts.cwd, "REPORT_FAILED", err);
  }
}

export type ValidatePayload = {
  /** Payload-level ok: `false` when validation found errors (envelope ok:false too). */
  ok: boolean;
  layout: TrackerLayout;
  errors: Issue[];
  warnings: Issue[];
};

export function validateOperation(opts: { cwd: string }): CommandOutcome<ValidatePayload> {
  try {
    const result = runValidate({ cwd: opts.cwd });
    const payload: ValidatePayload = {
      ok: result.errors.length === 0,
      layout: result.layout,
      errors: result.errors,
      warnings: result.warnings,
    };
    // Same envelope shape as the CLI: the shared base + the payload, with the
    // error field when validation failed (envelope ok flips to false and the
    // CLI exits non-zero; tool surfaces map it to a tool error).
    const envelope = successEnvelope(
      "validate",
      {
        ...payload,
        ...(result.errors.length > 0
          ? {
              error: {
                message: `validate failed with ${result.errors.length} error(s)`,
                code: "VALIDATE_FAILED",
              },
            }
          : {}),
      },
      result.conventionVersion,
    );
    return result.errors.length === 0
      ? { ok: true, envelope: envelope as KernelSuccessEnvelope<ValidatePayload>, exitCode: 0 }
      : { ok: false, envelope: envelope as KernelFailureEnvelope<ValidatePayload>, exitCode: 1 };
  } catch (err) {
    return fail("validate", opts.cwd, "VALIDATE_FAILED", err);
  }
}

// ---------------------------------------------------------------------------
// create / update / comment / handoff / priority (writes)
// ---------------------------------------------------------------------------

export type CreateOperationOptions = CreateOptions & {
  /** Compact ADR 0006 shape is the default; `true` restores null/empty fields. */
  full?: boolean;
};

export type CreatePayload = {
  path: string;
  item: ContractWorkItem;
  commit?: CommitPayload;
};

export function createOperation(opts: CreateOperationOptions): CommandOutcome<CreatePayload> {
  try {
    const result = runCreate(opts);
    const payload: CreatePayload = {
      path: relativePath(result.root, result.path),
      item: toContractWorkItem(result.item, result.root, { full: opts.full === true }),
      commit: commitPayload(result.commit),
    };
    const conventionVersion = readConventionVersion(result.root);
    if (result.commit?.failure) {
      // Creation already wrote the item (issue #870): a rejected or lost
      // auto-commit must never read as success, but the created file is kept.
      // Keep its address, item and commit receipt on the failure envelope so
      // the caller repairs/commits the EXISTING file instead of re-running
      // create (which would collide on the id). Benign skips stay ok:true.
      return {
        ok: false,
        envelope: failEnvelope({
          command: "create",
          code: "CREATE_COMMIT_FAILED",
          message:
            `Created '${result.id}' at ${payload.path}, but its auto-commit failed: ` +
            `${result.commit.skipReason}. The item is retained; fix the cause, stage the ` +
            "existing file, and commit it instead of re-running create.",
          conventionVersion,
          payload,
        }) as KernelFailureEnvelope<CreatePayload>,
        exitCode: 1,
      };
    }
    return succeed("create", payload, conventionVersion);
  } catch (err) {
    return fail("create", opts.cwd, "CREATE_FAILED", err);
  }
}

export type UpdateOperationOptions = UpdateOptions & {
  /** Compact ADR 0006 shape is the default; `true` restores null/empty fields. */
  full?: boolean;
  /** Tracker auto-commit flag; `undefined` resolves via `x-tracker.auto-commit`. */
  commit?: boolean;
};

export type UpdatePayload = {
  item: ContractWorkItem;
  autoCompleted: string[];
  cascadeLevels: string[];
  movedFrom?: string;
  renamedFrom?: string;
  cascadeSkipped: UpdateResult["cascadeSkipped"];
  issueRoundtrip?: UpdateResult["issueRoundtrip"];
  /**
   * Dropped-claim worktree footprint (bug-unclaim-leaves-worktree-record-without-reaper):
   * present when this update dropped the claim while a `worktree_path` record
   * survived — the surviving worktree/branch/env/stamp plus the release
   * command per surface. `update` never reaps a worktree (it is frontmatter-only,
   * and it is the same call `cleanup` uses to clear the record), so the
   * unclaim contract rides this receipt on BOTH surfaces.
   */
  claimFootprint?: UpdateResult["claimFootprint"];
  commit?: CommitPayload;
};

export function updateOperation(opts: UpdateOperationOptions): CommandOutcome<UpdatePayload> {
  try {
    const result = runUpdate(opts);
    const commit = maybeCommitUpdate(result, opts.commit);
    return succeed(
      "update",
      {
        item: toContractWorkItem(result.item, result.root, { full: opts.full === true }),
        autoCompleted: result.autoCompleted,
        cascadeLevels: result.cascadeLevels,
        ...(result.movedFrom ? { movedFrom: result.movedFrom } : {}),
        ...(result.renamedFrom ? { renamedFrom: result.renamedFrom } : {}),
        cascadeSkipped: result.cascadeSkipped,
        ...(result.issueRoundtrip ? { issueRoundtrip: result.issueRoundtrip } : {}),
        ...(result.claimFootprint ? { claimFootprint: result.claimFootprint } : {}),
        ...(commit ? { commit: commitPayload(commit) } : {}),
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("update", opts.cwd, "UPDATE_FAILED", err);
  }
}

export type CommentPayload = {
  id: string;
  path: string;
  comment: CommentResult["comment"];
  commit?: CommitPayload;
};

export function commentOperation(opts: CommentOptions): CommandOutcome<CommentPayload> {
  try {
    const result = runComment(opts);
    return succeed(
      "comment",
      {
        id: result.id,
        path: result.path,
        comment: result.comment,
        commit: commitPayload(result.commit),
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    // COMMENT_FAILED is the documented code for both body-append commands.
    return fail("comment", opts.cwd, "COMMENT_FAILED", err);
  }
}

export type HandoffPayload = CommentPayload & { handoff: HandoffResult["handoff"] };

export function handoffOperation(opts: HandoffOptions): CommandOutcome<HandoffPayload> {
  try {
    const result = runHandoff(opts);
    return succeed(
      "handoff",
      {
        id: result.id,
        path: result.path,
        comment: result.comment,
        handoff: result.handoff,
        commit: commitPayload(result.commit),
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    // COMMENT_FAILED by design: the handoff kernel IS the comment kernel
    // (same body-append path, same failure modes).
    return fail("handoff", opts.cwd, "COMMENT_FAILED", err);
  }
}

export type PriorityPayload = {
  dryRun: boolean;
  scanned: number;
  changed: number;
  entries: PriorityMigrateEntry[];
};

export function priorityOperation(opts: PriorityMigrateOptions): CommandOutcome<PriorityPayload> {
  try {
    const result = runPriorityMigrate(opts);
    return succeed(
      "priority",
      {
        dryRun: result.dryRun,
        scanned: result.scanned,
        changed: result.changed,
        entries: result.entries,
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("priority", opts.cwd, "PRIORITY_FAILED", err);
  }
}

// ---------------------------------------------------------------------------
// sync / import-issues (GitHub reconciliation)
// ---------------------------------------------------------------------------

export type SyncOperationOptions = {
  cwd: string;
  check?: boolean;
  write?: boolean;
  repo?: string;
};

export type SyncPayload = {
  mode: SyncResult["mode"];
  matched: string[];
  unmatched: string[];
  pending: string[];
  ambiguous: SyncResult["ambiguous"];
  suggestions: SyncResult["suggestions"];
  filled: SyncFilled | null;
  /** Additive, report-only review-verdict classification (task-review-verdict-checker). */
  verdicts: SyncResult["verdicts"];
  /**
   * Additive, report-only review freshness (issue #872): the revision each
   * item's latest verdict recorded, the PR head, and whether the verdict still
   * covers it. `stale` means a relevant code change landed after the review.
   */
  reviewFreshness: SyncResult["reviewFreshness"];
  /** Items whose latest verdict is stale — reassessment required before they read as current. */
  reassessmentRequired: SyncResult["reassessmentRequired"];
  /**
   * Additive, report-only (bug-claim-pool-computed-from-main-misses-branch-
   * claims): branch-resident claims — item copies on unmerged branches that
   * hold a claim this tree does not show. Read from the branch copies
   * (local git only), so "unclaimed" and "claimed on a branch I have not
   * merged" are distinguishable.
   */
  branchClaims: SyncResult["branchClaims"];
  /** Branches whose item copy could not be read — claim state unknown. */
  branchClaimErrors: SyncResult["branchClaimErrors"];
  errors: string[];
  exit_code: 0 | 1;
};

export function syncOperation(opts: SyncOperationOptions): CommandOutcome<SyncPayload> {
  try {
    const result = runSync(opts);
    const payload: SyncPayload = {
      mode: result.mode,
      matched: result.matched,
      unmatched: result.unmatched,
      pending: result.pending,
      ambiguous: result.ambiguous,
      suggestions: result.suggestions,
      filled: result.filled,
      verdicts: result.verdicts,
      reviewFreshness: result.reviewFreshness,
      reassessmentRequired: result.reassessmentRequired,
      branchClaims: result.branchClaims,
      branchClaimErrors: result.branchClaimErrors,
      errors: result.errors,
      exit_code: result.exit_code,
    };
    if (result.errors.length > 0) {
      const error = new Error(result.errors.join("; "));
      return {
        ok: false,
        envelope: failEnvelope({
          command: "sync",
          message: error.message,
          code: "SYNC_FAILED",
          conventionVersion: readConventionVersion(opts.cwd),
        }) as KernelFailureEnvelope<SyncPayload>,
        exitCode: result.exit_code === 0 ? 0 : 1,
        error,
      };
    }
    return {
      ok: true,
      envelope: successEnvelope(
        "sync",
        payload,
        readConventionVersion(opts.cwd),
      ) as KernelSuccessEnvelope<SyncPayload>,
      exitCode: result.exit_code === 0 ? 0 : 1,
    };
  } catch (err) {
    return fail("sync", opts.cwd, "SYNC_FAILED", err);
  }
}

export type ImportIssuesOperationOptions = ImportIssuesOptions;

export type ImportIssuesPayload = {
  dryRun: boolean;
  story: ImportIssuesResult["story"];
  entries: ImportIssuesResult["entries"];
  created: number;
  skipped: number;
  labels: { mapped: number; skipped: number };
  commit?: CommitPayload;
};

export function importIssuesOperation(
  opts: ImportIssuesOperationOptions,
): CommandOutcome<ImportIssuesPayload> {
  try {
    const result = runImportIssues(opts);
    return succeed(
      "import-issues",
      {
        dryRun: result.dryRun,
        story: result.story,
        entries: result.entries,
        created: result.created,
        skipped: result.skipped,
        labels: { mapped: result.labelsMapped, skipped: result.labelsSkipped },
        ...(result.commit ? { commit: commitPayload(result.commit) } : {}),
      },
      readConventionVersion(result.root),
    );
  } catch (err) {
    return fail("import-issues", opts.cwd, "IMPORT_FAILED", err);
  }
}

// ---------------------------------------------------------------------------
// friction (the local adopter-friction log — NOT the tracker)
// ---------------------------------------------------------------------------

/**
 * `arggon friction` capture (plan-friction-capture-018 T1).
 *
 * Deliberately unlike every other operation here: it does not load the tracker,
 * does not parse frontmatter and does not commit — the log is not the tracker
 * (ADR 0024 §1). The envelope still carries `conventionVersion` (the house
 * contract reads it from `cwd`, so a non-tracker tree reports `0`), because the
 * shape is stable across commands rather than because this command consumes it.
 *
 * `version` is the one thing the CLI owns and the kernel cannot read: the
 * record must name the arggon that captured it, and the kernel ships no
 * manifest.
 */
export type FrictionOperationOptions = FrictionOptions &
  FrictionInput & {
    /**
     * Whether the operator opted out of capture (resolved by the caller from
     * `x-friction` / `ARGGON_NO_FRICTION`). When true NO record is written and
     * the envelope reports `optedOut: true` with no `record` — the command still
     * exits 0, because honoring the opt-out is success, not failure.
     */
    optedOut?: boolean;
  };

export type FrictionPayload = {
  /** Absolute log path the record was appended to. */
  path?: string;
  /** Lines rotation dropped on this write (0 unless the bound was crossed). */
  dropped?: number;
  /** The record exactly as persisted. Absent when opted out. */
  record?: FrictionRecord;
  /**
   * True when capture is opted out and nothing was written (ADR 0024 §3). The
   * record is absent, `path` is absent, and the exit code stays 0 — an
   * operator who turned the channel off did not make an error.
   */
  optedOut?: boolean;
  /** Failure only: the reason a machine acts on (spec §Observability). */
  reason?: string;
};

export function frictionOperation(opts: FrictionOperationOptions): CommandOutcome<FrictionPayload> {
  const cwd = opts.cwd;
  try {
    if (opts.optedOut) {
      // Nothing is written — not even the state dir. The envelope still carries
      // the log path so the operator can see WHERE a record would have gone,
      // and `optedOut: true` so a machine does not read a missing `record` as a
      // failure.
      return succeed(
        "friction",
        {
          optedOut: true,
          path: frictionLogPath(opts.env ?? process.env, opts.home ?? homedir()),
        },
        readConventionVersion(cwd),
      );
    }
    const record = buildFrictionRecord(opts, opts);
    const env = opts.env ?? process.env;
    const home = opts.home ?? homedir();
    const appended = appendFrictionRecord(record, frictionLogPath(env, home));
    return succeed(
      "friction",
      { optedOut: false, path: appended.path, dropped: appended.dropped, record },
      readConventionVersion(cwd),
    );
  } catch (err) {
    if (err instanceof FrictionError) {
      return {
        ok: false,
        envelope: failEnvelope({
          command: "friction",
          message: err.message,
          code: "FRICTION_FAILED",
          conventionVersion: readConventionVersion(cwd),
          // The reason a machine acts on rides beside the error, not inside
          // the prose: `no-observation` / `no-command-shape` /
          // `log-unwritable` / `evidence-unreadable`. `path` is present exactly
          // when the failure is about a path — `log-unwritable` names it.
          payload: {
            reason: err.reason,
            ...(err.path !== undefined ? { path: err.path } : {}),
          },
        }) as KernelFailureEnvelope<FrictionPayload>,
        exitCode: 1,
        error: err,
      };
    }
    return fail("friction", cwd, "FRICTION_FAILED", err);
  }
}

/**
 * `arggon friction --report` — the fingerprint-dedupe report (plan task T3).
 *
 * Like capture, deliberately NOT a tracker operation: it reads the local log
 * and its drop counter, loads no items and commits nothing (the log is not the
 * tracker). The envelope carries the whole `FrictionReport` flattened onto the
 * house base — the same rows the human renderer prints, plus the honesty
 * signals (`dropped`, `skippedVersions`, `malformed`, `optedOut`) so a machine
 * sees exactly what a human does. Rows are NOT capped here: the 50-row cap and
 * the "… and N more classes" line are a human-channel concern
 * ({@link renderFrictionReport}); `--json` is the complete contract.
 *
 * An empty or missing log is success with `count: 0` and `classes: 0`, matching
 * `list`'s zero-match contract — empty is not an error. An opted-out tree
 * renders that same empty report with `optedOut: true`, because the opt-out
 * gates capture, never discoverability (ADR 0024 §3).
 *
 * `tier` is additive and OFF by default: only `"b"` produces a `publish` block
 * (the prefilled URL a HUMAN opens), so a tier-`a` envelope is byte-identical
 * to what it was before the tier existed. Tier `c` is out of spec.
 */
export type FrictionReportOperationOptions = {
  cwd: string;
  /** Environment for the state-base resolution; defaults to `process.env`. */
  env?: NodeJS.ProcessEnv;
  /** Home override; defaults to `os.homedir()`. */
  home?: string;
  /** Whether capture is opted out (the caller resolves the two keys). */
  optedOut?: boolean;
  /** Report output tier; defaults to `"a"` (the report only). */
  tier?: FrictionPublishTier;
};

export type FrictionReportPayload = FrictionReport & {
  /** Discriminant that marks this envelope as a report, not a capture. */
  report: true;
  /** Absolute log path the report was derived from (the operator's own state). */
  path: string;
  /**
   * Tier B's prefilled document, present ONLY for `--tier b`: the URL a human
   * opens plus the title and body it carries. Nothing here is ever submitted by
   * arggon (ADR 0024 §4) — the whole module that builds it is pure string
   * construction with no `gh`, no token and no network.
   */
  publish?: FrictionPublishDoc;
};

export function frictionReportOperation(
  opts: FrictionReportOperationOptions,
): CommandOutcome<FrictionReportPayload> {
  try {
    const report = readFrictionReport({
      env: opts.env,
      home: opts.home,
      optedOut: opts.optedOut,
    });
    const payload: FrictionReportPayload = {
      report: true,
      path: frictionLogPath(opts.env ?? process.env, opts.home ?? homedir()),
      ...report,
      ...(opts.tier === "b" ? { publish: buildFrictionPublishDoc(report) } : {}),
    };
    return succeed("friction", payload, readConventionVersion(opts.cwd));
  } catch (err) {
    if (err instanceof FrictionError) {
      return {
        ok: false,
        envelope: failEnvelope({
          command: "friction",
          message: err.message,
          code: "FRICTION_FAILED",
          conventionVersion: readConventionVersion(opts.cwd),
          payload: {
            report: true,
            reason: err.reason,
            ...(err.path !== undefined ? { path: err.path } : {}),
          },
        }) as KernelFailureEnvelope<FrictionReportPayload>,
        exitCode: 1,
        error: err,
      };
    }
    return fail("friction", opts.cwd, "FRICTION_FAILED", err);
  }
}

/**
 * `arggon friction --clear` — the complete local rollback (plan task T4, spec
 * §Persistence / migration / rollback).
 *
 * Like capture and report, deliberately NOT a tracker operation: it removes one
 * file outside the repo (plus the cumulative drop counter beside it), loads no
 * items and commits nothing. Idempotent: a missing or empty log reports
 * `cleared: 0` and exits 0, because "already clear" is what was asked for.
 *
 * The opt-out does NOT gate this. The opt-out gates CAPTURE (ADR 0024 §3);
 * deleting local state the operator explicitly asked to delete is not capture,
 * and an opt-out that made the rollback unreachable would strand the very
 * history the operator is trying to get rid of.
 */
export type FrictionClearPayload = {
  /** Discriminant that marks this envelope as a clear, not a capture. */
  clear: true;
  /** Absolute log path that was cleared (the file is gone afterwards). */
  path: string;
  /** Records removed; `0` when there was nothing to remove. */
  cleared: number;
  /** Failure only: the reason a machine acts on (spec §Observability). */
  reason?: string;
};

export function frictionClearOperation(opts: {
  cwd: string;
  /** Environment for the state-base resolution; defaults to `process.env`. */
  env?: NodeJS.ProcessEnv;
  /** Home override; defaults to `os.homedir()`. */
  home?: string;
}): CommandOutcome<FrictionClearPayload> {
  try {
    const env = opts.env ?? process.env;
    const home = opts.home ?? homedir();
    const cleared = clearFrictionLog(frictionLogPath(env, home), frictionDroppedPath(env, home));
    return succeed("friction", { clear: true, ...cleared }, readConventionVersion(opts.cwd));
  } catch (err) {
    return fail("friction", opts.cwd, "FRICTION_FAILED", err);
  }
}

/** Posix repo-relative path, the `--json` contract shape for file paths. */
function relativePath(root: string, path: string): string {
  return relative(root, path).split(sep).join("/");
}
