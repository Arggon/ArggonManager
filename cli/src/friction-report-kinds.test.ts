import { mkdirSync, mkdtempSync as _mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli, runCliJson } from "./test-spawn.js";

/**
 * `arggon friction --report` over the new record kinds (plan T6, spec
 * §Eval failure classification rule): a log carrying one refusal record, one
 * eval-failure capture and one plain capture renders three classes with
 * `kind`, `refusalClass` and `evalCase` on the right rows, and a capture-only
 * log — every legacy record — reports exactly as before, with the documented
 * additive default (`kind: "capture"`) and no class fields.
 *
 * Hermetic: the log is seeded into a per-test temporary state dir passed as
 * `ARGGON_STATE_DIR`; the report only ever reads.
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

function fixture(): { state: string; repo: string } {
  const state = mkdtempSync(join(tmpdir(), "arggon-friction-kinds-"));
  const repo = join(state, "repo");
  mkdirSync(repo, { recursive: true });
  return { state, repo };
}

/** Seed `<state>/arggon/friction.jsonl` with already-shaped records. */
function seedLog(state: string, records: Array<Record<string, unknown>>): void {
  const dir = join(state, "arggon");
  mkdirSync(dir, { recursive: true });
  const lines = records.map((r) =>
    JSON.stringify({
      v: 1,
      reporterId: "a1b2c3d4e5f6",
      harness: "unknown",
      arggonVersion: "0.6.0",
      majorVersion: "0",
      os: "linux",
      arch: "x64",
      node: "v22.12.0",
      ...r,
    }),
  );
  writeFileSync(join(dir, "friction.jsonl"), `${lines.join("\n")}\n`, "utf8");
}

type Row = {
  fingerprint: string;
  kind?: "capture" | "refusal";
  refusalClass?: string;
  evalCase?: string;
  commandShape: string;
  errorCode?: string;
  harness: string;
};

function reportJson(
  state: string,
  repo: string,
): {
  status: number | null;
  stdout: string;
  rows: Row[];
} {
  const proc = runCliJson(["friction", "--report", "--json"], repo, {
    env: { ...process.env, ARGGON_STATE_DIR: state },
  });
  return {
    status: proc.status,
    stdout: proc.stdout,
    rows: proc.status === 0 ? (JSON.parse(proc.stdout) as { rows: Row[] }).rows : [],
  };
}

/** The human channel: runCli, never runCliJson (which forces global --json). */
function reportHuman(state: string, repo: string): { status: number | null; stdout: string } {
  const proc = runCli(["friction", "--report"], repo, {
    env: { ...process.env, ARGGON_STATE_DIR: state },
  });
  return { status: proc.status, stdout: proc.stdout ?? "" };
}

const MIXED_LOG = [
  {
    ts: "2026-10-01T10:00:00.000Z",
    fingerprint: "aa11",
    kind: "refusal",
    refusalClass: "transition-todo-to-done",
    commandShape: "update",
    errorCode: "UPDATE_FAILED",
    narrative: "kernel refused",
  },
  {
    ts: "2026-10-02T10:00:00.000Z",
    fingerprint: "bb22",
    commandShape: "eval E7",
    errorCode: "EVAL_FAILED",
    harness: "evals",
    narrative: "eval case E7 failed",
  },
  {
    ts: "2026-10-03T10:00:00.000Z",
    fingerprint: "cc33",
    commandShape: "start --worktree <arg>",
    errorCode: "START_FAILED",
    harness: "opencode",
    narrative: "worktree failed again",
  },
];

describe("the report renders the new kinds", () => {
  it("--json carries kind, refusalClass and evalCase on the right rows, three distinct fingerprints", () => {
    const f = fixture();
    seedLog(f.state, MIXED_LOG);
    const out = reportJson(f.state, f.repo);
    expect(out.status).toBe(0);
    const envelope = JSON.parse(out.stdout) as { count: number; classes: number };
    expect(envelope.count).toBe(3);
    expect(envelope.classes).toBe(3);
    expect(out.rows).toHaveLength(3);
    // Equal counts sort by fingerprint ascending: refusal, eval, plain.
    const [refusal, evalFailure, plain] = out.rows;

    // The refusal row carries its kind and its class.
    expect(refusal).toMatchObject({
      fingerprint: "aa11",
      kind: "refusal",
      refusalClass: "transition-todo-to-done",
      commandShape: "update",
      errorCode: "UPDATE_FAILED",
    });
    expect(refusal!.evalCase).toBeUndefined();

    // An eval failure is a CAPTURE record classified by the class rule, with
    // the case id read from the command shape.
    expect(evalFailure).toMatchObject({
      fingerprint: "bb22",
      kind: "capture",
      evalCase: "E7",
      harness: "evals",
      errorCode: "EVAL_FAILED",
      commandShape: "eval E7",
    });
    expect(evalFailure!.refusalClass).toBeUndefined();

    // The plain capture is kind capture with no class anywhere.
    expect(plain).toMatchObject({
      fingerprint: "cc33",
      kind: "capture",
      harness: "opencode",
    });
    expect(plain!.refusalClass).toBeUndefined();
    expect(plain!.evalCase).toBeUndefined();

    // Three classes, three distinct fingerprints: the kinds never merge.
    expect(new Set(out.rows.map((row) => row.fingerprint)).size).toBe(3);
  });

  it("the human render labels the refusal, the eval failure and the plain capture", () => {
    const f = fixture();
    seedLog(f.state, MIXED_LOG);
    const out = reportHuman(f.state, f.repo);
    expect(out.status).toBe(0);
    expect(out.stdout).toContain("kind:    refusal (transition-todo-to-done)");
    expect(out.stdout).toContain("kind:    capture evalCase=E7");
    expect(out.stdout).toContain("kind:    capture");
    expect(out.stdout).toContain("kernel refused");
    expect(out.stdout).toContain("eval case E7 failed");
  });

  it("a capture-only log reports exactly as before: capture default, no class fields", () => {
    const f = fixture();
    seedLog(f.state, [
      {
        ts: "2026-10-01T10:00:00.000Z",
        fingerprint: "dd44",
        commandShape: "start --worktree <arg>",
        errorCode: "START_FAILED",
        harness: "opencode",
        narrative: "one",
      },
      {
        ts: "2026-10-02T10:00:00.000Z",
        fingerprint: "ee55",
        commandShape: "validate",
        errorCode: "VALIDATE_FAILED",
        harness: "opencode",
        narrative: "two",
      },
    ]);
    const out = reportJson(f.state, f.repo);
    expect(out.status).toBe(0);
    const envelope = JSON.parse(out.stdout) as { count: number; classes: number };
    expect(envelope.count).toBe(2);
    expect(envelope.classes).toBe(2);
    for (const row of out.rows) {
      expect(row.kind).toBe("capture");
      expect("refusalClass" in row).toBe(false);
      expect("evalCase" in row).toBe(false);
    }
    const human = reportHuman(f.state, f.repo);
    expect(human.status).toBe(0);
    expect(human.stdout).toContain("kind:    capture");
    expect(human.stdout).not.toContain("refusal (");
    expect(human.stdout).not.toContain("evalCase=");
  });
});
