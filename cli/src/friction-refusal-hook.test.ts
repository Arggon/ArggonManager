import { existsSync, mkdtempSync as _mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readFrictionLog, runCreate, type FrictionRecord } from "@arggondev/lib";
import { runCliJson } from "./test-spawn.js";
import { runInit } from "./init.js";

/**
 * The `fail()` hook's byte-identity pin (spec-friction-machine-producer-027
 * acceptance row 1, plan T3): a refused `update --status done` on a todo item
 * produces the SAME envelope bytes and exit code with the producer active and
 * with the opt-out, and appends exactly one redacted refusal record. Best
 * effort made structural: the producer must never be observable in the
 * envelope, only in the log.
 *
 * Hermetic: every spawn gets its own `ARGGON_STATE_DIR`; the opt-out run must
 * not create the log (or the state dir) at all.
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

const NOW = new Date("2026-12-21T12:00:00Z");

/** A tracker fixture with one todo task, like the rules suite primes. */
function primedTask(): { repo: string; id: string; title: string } {
  const repo = mkdtempSync(join(tmpdir(), "arggon-friction-hook-repo-"));
  runInit({ dir: repo, force: false });
  runCreate({ cwd: repo, type: "initiative", title: "Launch MVP", now: NOW });
  runCreate({ cwd: repo, type: "epic", title: "Auth", parent: "launch-mvp", now: NOW });
  runCreate({
    cwd: repo,
    type: "story",
    title: "Login",
    parent: "auth",
    id: "story-login",
    now: NOW,
  });
  const task = runCreate({
    cwd: repo,
    type: "task",
    title: "Add rate limiting",
    parent: "story-login",
    id: "rate-limit",
    now: NOW,
  });
  return { repo, id: task.id, title: "Add rate limiting" };
}

function logRecords(state: string): FrictionRecord[] {
  return readFrictionLog(join(state, "arggon", "friction.jsonl")).records;
}

describe("the fail() hook: a refused update --status done", () => {
  it("yields byte-identical envelope and exit code with the producer active and opted out, and appends exactly one record", () => {
    const { repo, id, title } = primedTask();
    const active = mkdtempSync(join(tmpdir(), "arggon-friction-hook-active-"));
    const optedOut = mkdtempSync(join(tmpdir(), "arggon-friction-hook-off-"));
    const argv = ["update", id, "--status", "done"];

    const withProducer = runCliJson(argv, repo, {
      env: { ...process.env, ARGGON_STATE_DIR: active },
    });
    const withOptOut = runCliJson(argv, repo, {
      env: { ...process.env, ARGGON_STATE_DIR: optedOut, ARGGON_NO_FRICTION: "1" },
    });

    // The refusal itself is unchanged by the producer: same exit code, and the
    // failure envelope bytes are identical between the two runs.
    expect(withProducer.status).toBe(1);
    expect(withOptOut.status).toBe(1);
    expect(withProducer.stdout).toBe(withOptOut.stdout);
    const envelope = JSON.parse(withProducer.stdout) as {
      ok: false;
      command: string;
      error: { code: string; message: string };
    };
    expect(envelope.ok).toBe(false);
    expect(envelope.command).toBe("update");
    expect(envelope.error.code).toBe("UPDATE_FAILED");
    expect(envelope.error.message).toContain("cannot transition status todo -> done");

    // Exactly one record, carrying the stable fields and nothing identifying
    // the item: the command NAME only, never argv values, never a title.
    const records = logRecords(active);
    expect(records).toHaveLength(1);
    const record = records[0]!;
    expect(record.kind).toBe("refusal");
    expect(record.refusalClass).toBe("transition-todo-to-done");
    expect(record.commandShape).toBe("update");
    expect(record.errorCode).toBe("UPDATE_FAILED");
    expect(record.narrative).toBe("kernel refused");
    const line = readFileSync(join(active, "arggon", "friction.jsonl"), "utf8");
    expect(line).not.toContain(id);
    expect(line).not.toContain(title);
    expect(line).not.toContain("--status");

    // The opt-out wrote nothing at all — not even the state dir.
    expect(existsSync(join(optedOut, "arggon"))).toBe(false);
  });

  it("records a refusal whose error carried no class as uncategorized", () => {
    const { repo } = primedTask();
    const state = mkdtempSync(join(tmpdir(), "arggon-friction-hook-unclassified-"));
    // An unknown id is a plain Error, not a RefusalError: the hook stamps the
    // uncategorized bucket so the report still shows what refused.
    const proc = runCliJson(["update", "nope", "--status", "done"], repo, {
      env: { ...process.env, ARGGON_STATE_DIR: state },
    });
    expect(proc.status).toBe(1);
    const records = logRecords(state);
    expect(records).toHaveLength(1);
    expect(records[0]!.kind).toBe("refusal");
    expect(records[0]!.refusalClass).toBe("uncategorized");
    expect(records[0]!.commandShape).toBe("update");
  });
});
