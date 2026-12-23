import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  serializeSmokeBaseline,
  SMOKE_BASELINE_SCHEMA_VERSION,
  writeSmokeBaselineSnapshot,
  type SmokeBaselineSnapshot,
} from "./opencode-smoke.js";

// bug-d4-c15-f2-writefilesync-in-savebaselinesnapshot-is-unguarded: the
// --save-baseline write must not throw a raw filesystem error out of main; a
// failed write reports an actionable error naming the target path.

const SNAPSHOT: SmokeBaselineSnapshot = {
  schemaVersion: SMOKE_BASELINE_SCHEMA_VERSION,
  model: "opencode/deepseek-v4.1-flash-free",
  main: "0".repeat(40),
  count: 1,
  failing: ["a :: b"],
};

describe("opencode-smoke baseline: guarded save (d4 c15-f2)", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("writes the serialized snapshot and returns the absolute path (control)", () => {
    const root = mkdtempSync(join(tmpdir(), "arggon-smoke-baseline-d4-c15-f2-"));
    dirs.push(root);
    const target = join(root, "baseline.json");

    const abs = writeSmokeBaselineSnapshot(target, SNAPSHOT);

    expect(abs).toBe(target);
    expect(readFileSync(target, "utf8")).toBe(serializeSmokeBaseline(SNAPSHOT));
  });

  it("wraps a write failure in an actionable error naming the baseline path", () => {
    const root = mkdtempSync(join(tmpdir(), "arggon-smoke-baseline-d4-c15-f2-"));
    dirs.push(root);
    const target = join(root, "missing-dir", "baseline.json");

    let thrown: unknown;
    try {
      writeSmokeBaselineSnapshot(target, SNAPSHOT);
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(Error);
    const message = (thrown as Error).message;
    expect(message).toContain(`cannot write baseline ${target}:`);
    expect(message).toContain("ENOENT");
    expect(existsSync(target)).toBe(false);
  });
});
