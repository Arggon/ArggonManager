import { homedir } from "node:os";
import {
  appendFrictionRecord,
  buildFrictionRecord,
  frictionLogPath,
  type FrictionInput,
  type FrictionOptions,
  type FrictionRecord,
} from "./friction.js";
import { readFrictionOptOut } from "./friction-optout.js";
import { currentFrictionContext } from "./friction-session.js";

/** The tagged result of one producer call; never throws. */
export type FrictionProducerResult = {
  written: boolean;
  reason?: string;
  path?: string;
  dropped?: number;
};

/** In-memory, per-session dedup state; never persisted. */
const dedupState = new Map<string, Set<string>>();

/** Reset the in-memory dedup state (tests only). */
export function resetFrictionDedup(): void {
  dedupState.clear();
}

/** Whether this record participates in per-session dedup. */
function isDedupKind(record: FrictionRecord): boolean {
  if (record.kind === "refusal") return true;
  // Eval failures are capture records classified by their stable fields.
  return record.harness === "evals" && record.errorCode === "EVAL_FAILED";
}

/**
 * Best-effort producer: opt-out check, build, per-session dedup, append.
 * Never throws; swallows every failure.
 */
export function produceFrictionRecord(
  input: FrictionInput,
  opts: FrictionOptions,
): FrictionProducerResult {
  try {
    const env = opts.env ?? process.env;
    const home = opts.home ?? homedir();
    if (readFrictionOptOut(opts.cwd, env).optedOut) {
      return { written: false, reason: "opted-out" };
    }
    const record = buildFrictionRecord(input, opts);
    const sessionKey = currentFrictionContext().session;
    if (isDedupKind(record)) {
      let seen = dedupState.get(sessionKey);
      if (seen === undefined) {
        seen = new Set<string>();
        dedupState.set(sessionKey, seen);
      }
      if (seen.has(record.fingerprint)) {
        return { written: false, reason: "dedup" };
      }
      seen.add(record.fingerprint);
    }
    const appended = appendFrictionRecord(record, frictionLogPath(env, home));
    return { written: true, path: appended.path, dropped: appended.dropped };
  } catch {
    return { written: false, reason: "error" };
  }
}
