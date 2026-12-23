import { CONVENTION_VERSION_DEFAULT } from "./convention.js";

export type { Issue, ItemType, Status, WorkItem } from "./types.js";

/** JSON stdout contract version (docs/json-output.md). Not the task-tree convention version. */
export const JSON_SCHEMA_VERSION = 1;

export type JsonError = {
  message: string;
  code?: string;
};

export type JsonEnvelopeBase = {
  ok: boolean;
  schemaVersion: number;
  conventionVersion: number;
  command: string;
};

/**
 * The program view `jsonEnabled()` reads: the parsed global options. Structural
 * on purpose (ADR 0013, W6/PR-374 review finding 1): importing commander's
 * `Command` here would put `import type { Command } from "commander"` into the
 * package's public `.d.ts`, and a consumer type-check would fail with TS2307
 * because the kernel declares no commander dependency — the runtime is
 * dependency-free and the types must not leak one. A real commander `Command`
 * satisfies this shape, so the root adapter still binds its own program.
 */
export type JsonProgram = { opts(): { json?: unknown } };

let boundProgram: JsonProgram | undefined;

/** Bind the root program so `jsonEnabled()` can read global opts. */
export function bindJsonProgram(program: JsonProgram): void {
  boundProgram = program;
}

/**
 * Whether `--json` is set. Reads `program.opts()`.
 * Pass command-local opts so `arggon hello --json` also works.
 */
export function jsonEnabled(cmdOpts?: { json?: unknown }): boolean {
  if (cmdOpts && cmdOpts.json) return true;
  return Boolean(boundProgram?.opts().json);
}

/**
 * Compact WorkItem envelope default (ADR 0006, task-adr0006-compact-next):
 * optional WorkItem fields that are null and list fields that are empty are
 * OMITTED from `--json` payloads unless `--full` restores them. schemaVersion
 * is unchanged: omission is a documented default (docs/json-output.md), not a
 * shape break — consumers read `item.blocked_reason ?? null` either way.
 */
const COMPACT_OMIT_WHEN_NULL = [
  "blocked_reason",
  "milestone",
  "worktree_path",
  "issue",
  "priority",
] as const;
const COMPACT_OMIT_WHEN_EMPTY = ["depends_on", "labels"] as const;

export function compactWorkItem<T extends Record<string, unknown>>(item: T): T {
  const out: Record<string, unknown> = { ...item };
  for (const key of COMPACT_OMIT_WHEN_NULL) {
    if (out[key] === null) delete out[key];
  }
  for (const key of COMPACT_OMIT_WHEN_EMPTY) {
    if (Array.isArray(out[key]) && (out[key] as unknown[]).length === 0) delete out[key];
  }
  return out as T;
}

/** Write one JSON object + newline to stdout (stable; no pretty-print). */
export function emitJson(obj: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

const ENVELOPE_IDENTITY_KEYS = new Set(["ok", "schemaVersion", "conventionVersion", "command"]);

function payloadWithoutEnvelopeIdentity(
  payload: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!payload) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!ENVELOPE_IDENTITY_KEYS.has(key)) out[key] = value;
  }
  return out;
}

export type FailJsonOptions = {
  command: string;
  message: string;
  code?: string;
  conventionVersion?: number;
  /**
   * Extra top-level fields merged into the failure envelope (additive, opt-in,
   * `schemaVersion: 1`). A failure that OBSERVED data a machine can act on
   * carries it here instead of only prose in `error.message` — the same
   * reason `successEnvelope` takes a payload. Omitted by every caller that has
   * nothing to say, so no existing failure envelope changes shape.
   */
  payload?: Record<string, unknown>;
};

/** Build the `ok: false` envelope object (does not print; shared with MCP). */
export function failEnvelope(opts: FailJsonOptions): Record<string, unknown> {
  const error: JsonError = { message: opts.message };
  if (opts.code !== undefined) {
    error.code = opts.code;
  }
  return {
    ok: false,
    schemaVersion: JSON_SCHEMA_VERSION,
    conventionVersion: opts.conventionVersion ?? CONVENTION_VERSION_DEFAULT,
    command: opts.command,
    ...payloadWithoutEnvelopeIdentity(opts.payload),
    error,
  };
}

/** Emit `ok: false` envelope and set `process.exitCode = 1`. */
export function failJson(opts: FailJsonOptions): void {
  emitJson(failEnvelope(opts));
  process.exitCode = 1;
}

/** Build the `ok: true` envelope object with command payload fields (shared with MCP). */
export function successEnvelope(
  command: string,
  payload: Record<string, unknown> = {},
  conventionVersion = CONVENTION_VERSION_DEFAULT,
): Record<string, unknown> {
  return {
    ok: true,
    schemaVersion: JSON_SCHEMA_VERSION,
    conventionVersion,
    command,
    ...payloadWithoutEnvelopeIdentity(payload),
  };
}

/** Emit `ok: true` envelope with command-specific payload fields. */
export function successJson(
  command: string,
  payload: Record<string, unknown> = {},
  conventionVersion = CONVENTION_VERSION_DEFAULT,
): void {
  emitJson(successEnvelope(command, payload, conventionVersion));
}
