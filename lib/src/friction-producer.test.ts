import {
  existsSync,
  mkdirSync,
  mkdtempSync as _mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  frictionFingerprint,
  produceFrictionRecord,
  resetFrictionDedup,
  runFrictionContext,
  type FrictionInput,
  type FrictionOptions,
} from "@arggondev/lib";

/**
 * The friction machine producer (spec-friction-machine-producer-027 §Producer,
 * plan T2): the opt-outs, the per-session dedup, the record's stable fields and
 * the best-effort swallow — the behaviors the kernel's `fail()` hook and the
 * eval runner both depend on. Every case runs in its own session key under a
 * per-test `ARGGON_STATE_DIR`, so neither the dedup state nor the log leaks
 * between tests or anywhere near the platform state base.
 */

const tmpDirs: string[] = [];
afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function mkdtempSync(prefix: string): string {
  const dir = _mkdtempSync(prefix);
  tmpDirs.push(dir);
  return dir;
}

const VERSION = "0.6.0";

function stateDir(): string {
  return mkdtempSync(join(tmpdir(), "arggon-friction-producer-state-"));
}

/** A hermetic producer options set: state base, fake repo path, fixed clock. */
function optsFor(state: string, cwd: string): FrictionOptions {
  return {
    cwd,
    version: VERSION,
    env: { ARGGON_STATE_DIR: state },
    home: join(state, "home"),
    repoAbsPath: join(state, "repo"),
    now: new Date("2026-12-21T08:00:00.000Z"),
  };
}

/** The producer call the kernel's `fail()` hook makes, with overrides. */
function refusalInput(overrides?: Partial<FrictionInput>): FrictionInput {
  return {
    observation: "kernel refused",
    command: "update",
    error: "UPDATE_FAILED",
    kind: "refusal",
    refusalClass: "transition-todo-to-done",
    ...overrides,
  };
}

/** One producer call under `session`, against a fresh state dir. */
function produce(
  session: string,
  state: string,
  cwd: string,
  input: FrictionInput,
): ReturnType<typeof produceFrictionRecord> {
  return runFrictionContext({ session, version: VERSION }, () =>
    produceFrictionRecord(input, optsFor(state, cwd)),
  );
}

function readRecords(state: string): Array<ReturnType<typeof JSON.parse>> {
  const path = join(state, "arggon", "friction.jsonl");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
}

beforeEach(() => {
  // The dedup state is module-global; every test starts from an empty session
  // memory and its own session key, so no case can pass on a leftover set.
  resetFrictionDedup();
});

describe("produceFrictionRecord opt-outs", () => {
  it("writes nothing for ARGGON_NO_FRICTION=1 alone — not even the state dir", () => {
    const state = stateDir();
    const result = runFrictionContext({ session: "sess-env-optout", version: VERSION }, () =>
      produceFrictionRecord(refusalInput(), {
        ...optsFor(state, state),
        env: { ARGGON_STATE_DIR: state, ARGGON_NO_FRICTION: "1" },
      }),
    );
    expect(result).toEqual({ written: false, reason: "opted-out" });
    expect(existsSync(join(state, "arggon"))).toBe(false);
  });

  it("writes nothing for x-friction: false alone", () => {
    const state = stateDir();
    const configDir = mkdtempSync(join(tmpdir(), "arggon-friction-producer-config-"));
    mkdirSync(join(configDir, "tasks"), { recursive: true });
    writeFileSync(join(configDir, "tasks", ".convention.yml"), "x-friction: false\n", "utf8");
    const result = produce("sess-config-optout", state, configDir, refusalInput());
    expect(result).toEqual({ written: false, reason: "opted-out" });
    expect(existsSync(join(state, "arggon"))).toBe(false);
  });

  it("an empty ARGGON_NO_FRICTION is not an opt-out", () => {
    const state = stateDir();
    const result = runFrictionContext({ session: "sess-empty-env", version: VERSION }, () =>
      produceFrictionRecord(refusalInput(), {
        ...optsFor(state, state),
        env: { ARGGON_STATE_DIR: state, ARGGON_NO_FRICTION: "" },
      }),
    );
    expect(result.written).toBe(true);
    expect(readRecords(state)).toHaveLength(1);
  });
});

describe("produceFrictionRecord dedup", () => {
  it("N identical refusals in one session append exactly one record", () => {
    const state = stateDir();
    const results = Array.from({ length: 5 }, () =>
      produce("sess-identical", state, state, refusalInput()),
    );
    expect(results[0]!.written).toBe(true);
    for (const result of results.slice(1)) {
      expect(result).toEqual({ written: false, reason: "dedup" });
    }
    expect(readRecords(state)).toHaveLength(1);
  });

  it("N distinct refusals in one session append N records", () => {
    const state = stateDir();
    const codes = ["E1", "E2", "E3"];
    const results = codes.map((error) =>
      produce("sess-distinct", state, state, refusalInput({ error })),
    );
    for (const result of results) expect(result.written).toBe(true);
    const records = readRecords(state);
    expect(records).toHaveLength(3);
    expect(new Set(records.map((r) => r.fingerprint)).size).toBe(3);
  });

  it("a new session key writes the same refusal again", () => {
    const state = stateDir();
    expect(produce("sess-a", state, state, refusalInput()).written).toBe(true);
    expect(produce("sess-a", state, state, refusalInput())).toEqual({
      written: false,
      reason: "dedup",
    });
    expect(produce("sess-b", state, state, refusalInput()).written).toBe(true);
    expect(readRecords(state)).toHaveLength(2);
  });
});

describe("produceFrictionRecord append", () => {
  it("a refusal record carries the stable fields and nothing else", () => {
    const state = stateDir();
    expect(produce("sess-append", state, state, refusalInput()).written).toBe(true);
    const [record] = readRecords(state);
    expect(record).toMatchObject({
      kind: "refusal",
      refusalClass: "transition-todo-to-done",
      commandShape: "update",
      errorCode: "UPDATE_FAILED",
      narrative: "kernel refused",
      harness: "unknown",
      majorVersion: "0",
    });
    // Whitelisted capture: no field beyond the documented record set, so a
    // caller cannot smuggle a message, a title or a path in as a new key.
    expect(Object.keys(record).sort()).toEqual(
      [
        "v",
        "ts",
        "fingerprint",
        "reporterId",
        "commandShape",
        "errorCode",
        "harness",
        "arggonVersion",
        "majorVersion",
        "os",
        "arch",
        "node",
        "narrative",
        "kind",
        "refusalClass",
      ].sort(),
    );
  });

  it("a refusal whose input carries a path or a token records neither", () => {
    const state = stateDir();
    const path = "/home/u/secret-repo/task.md";
    const token = "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456";
    const result = produce(
      "sess-redaction",
      state,
      state,
      refusalInput({
        observation: `refused at ${path} — token ${token}`,
        command: `update ${path}`,
      }),
    );
    expect(result.written).toBe(true);
    const line = readFileSync(join(state, "arggon", "friction.jsonl"), "utf8");
    expect(line).not.toContain(path);
    expect(line).not.toContain(token);
    expect(line).toContain("<path>");
    expect(line).toContain("<redacted>");
  });

  it("a refusal without a class lands in the uncategorized bucket", () => {
    const state = stateDir();
    // The class label rides the fingerprint (the kernel's fail() stamps the
    // explicit field when the thrown error is plain): the uncategorized bucket
    // is observable as this exact fingerprint material.
    expect(
      produce("sess-uncategorized", state, state, refusalInput({ refusalClass: undefined })),
    ).toMatchObject({ written: true });
    const [record] = readRecords(state);
    expect(record.fingerprint).toBe(
      frictionFingerprint({
        commandShape: "update",
        errorCode: "UPDATE_FAILED",
        harness: "unknown",
        majorVersion: "0",
        kind: "refusal",
        refusalClass: "uncategorized",
      }),
    );
  });
});

describe("produceFrictionRecord best-effort", () => {
  it("an unwritable state dir returns written:false reason:'error' and never throws", () => {
    const state = stateDir();
    // A FILE where the state base must be a directory: the state dir cannot be
    // created, and the producer must swallow that instead of crashing a caller.
    const blocker = join(state, "blocker");
    writeFileSync(blocker, "not a directory", "utf8");
    const attempt = (): ReturnType<typeof produceFrictionRecord> =>
      produce("sess-unwritable", blocker, state, refusalInput());
    let result: ReturnType<typeof produceFrictionRecord> | undefined;
    expect(() => {
      result = attempt();
    }).not.toThrow();
    expect(result).toEqual({ written: false, reason: "error" });
  });
});
