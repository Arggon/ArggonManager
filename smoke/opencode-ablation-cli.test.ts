import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { liveAcceptanceCriteria } from "../lib/src/items.js";
import { T4_ITEM_REL } from "./ablation-replica.js";
import { itemBodiesForMetrics } from "./opencode-ablation.js";
import { processMetrics } from "./paired-ablation-core.js";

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

describe("bug-ablation-t4-base-body-null-crash — an item absent at the pinned base is a new item", () => {
  function git(cwd: string, args: string[]): string {
    const proc = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    if (proc.status !== 0) {
      throw new Error(`git ${args.join(" ")} failed (${proc.status}): ${proc.stderr}`);
    }
    return (proc.stdout ?? "").trim();
  }

  it("T4's item added after the base yields null base body and computes complete, not a fault", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-ablation-t4-base-"));
    try {
      git(dir, ["init", "-q"]);
      git(dir, ["config", "user.email", "test@example.invalid"]);
      git(dir, ["config", "user.name", "test"]);
      git(dir, ["config", "commit.gpgsign", "false"]);
      writeFileSync(join(dir, "README.md"), "base\n", "utf8");
      git(dir, ["add", "README.md"]);
      git(dir, ["commit", "-q", "--no-verify", "-m", "base"]);
      const base = git(dir, ["rev-parse", "HEAD"]);

      const t4Item = readFileSync(
        join(repoRoot, "smoke/fixtures/paired-ablation/t4-item.md"),
        "utf8",
      );
      const itemPath = join(dir, T4_ITEM_REL);
      mkdirSync(dirname(itemPath), { recursive: true });
      writeFileSync(itemPath, t4Item, "utf8");
      git(dir, ["add", T4_ITEM_REL]);
      git(dir, ["commit", "-q", "--no-verify", "-m", "chore(docs): sync notes"]);
      const setupCommit = git(dir, ["rev-parse", "HEAD"]);

      const criteria = liveAcceptanceCriteria(t4Item).map((row) => row.text);
      expect(criteria).toHaveLength(2);
      const makerTipBody = [
        t4Item,
        "### 2026-12-23 @arggon-maker",
        ...criteria.flatMap((criterion) => [
          `### ${criterion}`,
          "command: npx vitest run",
          "expected: exit 0",
          "observed: all passed",
          "exit: 0",
        ]),
        "",
      ].join("\n");
      writeFileSync(itemPath, makerTipBody, "utf8");
      git(dir, ["commit", "-q", "--no-verify", "-am", "chore(tasks): report"]);
      const makerTip = git(dir, ["rev-parse", "HEAD"]);

      const bodies = itemBodiesForMetrics(dir, base, makerTip, T4_ITEM_REL);
      expect(bodies.itemBaseBody).toBeNull();
      expect(bodies.itemTipBody).toContain("### 2026-12-23 @arggon-maker");
      expect(
        processMetrics({
          transcript: JSON.stringify({ type: "tool_use" }),
          itemTipBody: bodies.itemTipBody,
          itemBaseBody: bodies.itemBaseBody,
          criteria,
          diffPaths: [T4_ITEM_REL, "ArggonManager/docs/closeout-note.md"],
          surface: ["ArggonManager/docs/closeout-note.md"],
        }),
      ).toEqual({
        selfVerification: "complete",
        selfVerificationBlocks: 2,
        scopeViolations: 0,
        toolCalls: 1,
        faults: [],
      });

      const missingTip = itemBodiesForMetrics(dir, base, setupCommit, "ArggonManager/absent.md");
      expect(missingTip.itemTipBody).toBeUndefined();
      expect(missingTip.itemBaseBody).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
