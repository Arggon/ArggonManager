import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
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

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));

describe("opencode-smoke baseline: guarded save (d4 c15-f2)", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  /** The baseline save is confined to the repo root (d4 c15-o); scratch lives there too. */
  function scratchDir(): string {
    const root = join(repoRoot, ".scratch");
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, "arggon-smoke-baseline-d4-c15-f2-"));
    dirs.push(dir);
    return dir;
  }

  it("writes the serialized snapshot and returns the absolute path (control)", () => {
    const root = scratchDir();
    const target = join(root, "baseline.json");

    const abs = writeSmokeBaselineSnapshot(target, SNAPSHOT);

    expect(abs).toBe(target);
    expect(readFileSync(target, "utf8")).toBe(serializeSmokeBaseline(SNAPSHOT));
  });

  it("wraps a write failure in an actionable error naming the baseline path", () => {
    const root = scratchDir();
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
