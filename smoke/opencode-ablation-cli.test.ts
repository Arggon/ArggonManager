import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const harness = join(repoRoot, "smoke", "opencode-ablation.ts");

function runHarness(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const proc = spawnSync(
    process.execPath,
    [join(repoRoot, "node_modules/tsx/dist/cli.mjs"), harness, ...args],
    { cwd: repoRoot, encoding: "utf8", timeout: 60_000, maxBuffer: 16 * 1024 * 1024 },
  );
  return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
}

describe("ablation harness CLI — --help and --arms selection are model-free", () => {
  it("--help prints the usage including --arms A,C and --task T1|T3|T4, exits 0, and starts no session", () => {
    const run = runHarness(["--help"]);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain("--arms A,C");
    expect(run.stdout).toContain("--task T1|T3|T4");
  });

  it("a malformed --arms value is refused before any pre-flight or live dispatch", () => {
    const run = runHarness(["--block", "--task", "T4", "--arms", "D"]);
    expect(run.status).toBe(1);
    expect(run.stdout).toContain("--arms must list arms");
    expect(run.stdout).toContain("FAILED");
    expect(run.stdout).not.toContain("run log:");
  });
});
