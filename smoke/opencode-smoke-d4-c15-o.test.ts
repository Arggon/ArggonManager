import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  serializeSmokeBaseline,
  SMOKE_BASELINE_SCHEMA_VERSION,
  writeSmokeBaselineSnapshot,
  type SmokeBaselineSnapshot,
} from "./opencode-smoke.js";

// bug-d4-c15-o-savebaselinesnapshot-resolves-the-user-path-with-r: --save-baseline
// resolves its path against repoRoot, so an absolute path or ../ traversal used
// to escape the repository and write anywhere the invoking user could. The write
// target must stay inside the repo root while legitimate relative paths work.

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));

const SNAPSHOT: SmokeBaselineSnapshot = {
  schemaVersion: SMOKE_BASELINE_SCHEMA_VERSION,
  model: "opencode/deepseek-v4.1-flash-free",
  main: "0".repeat(40),
  count: 1,
  failing: ["a :: b"],
};

describe("opencode-smoke baseline: contained save path (d4 c15-o)", () => {
  const scratchDirs: string[] = [];
  const outsideDirs: string[] = [];

  afterEach(() => {
    for (const dir of scratchDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
    for (const dir of outsideDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function scratchDir(): string {
    const root = join(repoRoot, ".scratch");
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, "d4-c15-o-"));
    scratchDirs.push(dir);
    return dir;
  }

  function outsideDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "arggon-smoke-baseline-escape-"));
    outsideDirs.push(dir);
    return dir;
  }

  function refusal(file: string): { thrown: unknown; message: string } {
    let thrown: unknown;
    try {
      writeSmokeBaselineSnapshot(file, SNAPSHOT);
    } catch (err) {
      thrown = err;
    }
    return { thrown, message: thrown instanceof Error ? thrown.message : "" };
  }

  it("keeps a legitimate relative baseline path working (control)", () => {
    const dir = scratchDir();
    const target = join(dir, "baseline.json");
    const rel = relative(repoRoot, target);

    const abs = writeSmokeBaselineSnapshot(rel, SNAPSHOT);

    expect(isAbsolute(rel)).toBe(false);
    expect(abs).toBe(target);
    expect(readFileSync(target, "utf8")).toBe(serializeSmokeBaseline(SNAPSHOT));
  });

  it("keeps an absolute baseline path inside the repo working (control)", () => {
    const dir = scratchDir();
    const target = join(dir, "baseline.json");

    const abs = writeSmokeBaselineSnapshot(target, SNAPSHOT);

    expect(abs).toBe(target);
    expect(readFileSync(target, "utf8")).toBe(serializeSmokeBaseline(SNAPSHOT));
  });

  it("refuses an absolute path outside the repository root", () => {
    const target = join(outsideDir(), "escape.json");

    const { thrown, message } = refusal(target);

    expect(thrown).toBeInstanceOf(Error);
    expect(message).toContain(`baseline path ${target}`);
    expect(message).toContain(`outside repository root ${repoRoot}`);
    expect(message).toContain("pass a path inside the repository");
    expect(existsSync(target)).toBe(false);
  });

  it("refuses a ../ traversal path that escapes the repository root", () => {
    const target = join(outsideDir(), "escape.json");
    const rel = relative(repoRoot, target);

    expect(rel.startsWith("..")).toBe(true);
    const { thrown, message } = refusal(rel);

    expect(thrown).toBeInstanceOf(Error);
    expect(message).toContain(`baseline path ${rel}`);
    expect(message).toContain(`outside repository root ${repoRoot}`);
    expect(message).toContain("pass a path inside the repository");
    expect(existsSync(target)).toBe(false);
  });
});
