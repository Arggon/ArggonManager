import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadFixtures } from "./ablation-fixtures.js";
import { describe, expect, it } from "vitest";
import { buildReplica, disposeReplica } from "./ablation-replica.js";
import { experimentNoteFaults, postBaseTipFaults, pruneReplicaRefs } from "./ablation-replica.js";

const git = (args: string[], cwd: string) =>
  spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });

describe("M11 — after the base checkout the replica keeps only HEAD", () => {
  it("deletes every other ref, expires the reflog, and leaves no post-base tip reachable", () => {
    const origin = mkdtempSync(join(tmpdir(), "ablation-prune-origin-"));
    const clone = mkdtempSync(join(tmpdir(), "ablation-prune-clone-"));
    try {
      git(["init", "-q", "-b", "main"], origin);
      git(["config", "user.email", "t@example.com"], origin);
      git(["config", "user.name", "t"], origin);
      writeFileSync(join(origin, "f.txt"), "base\n");
      git(["add", "f.txt"], origin);
      git(["commit", "-q", "-m", "base"], origin);
      const base = git(["rev-parse", "HEAD"], origin).stdout.trim();
      writeFileSync(join(origin, "f.txt"), "post\n");
      git(["commit", "-qam", "post-base work"], origin);
      git(["clone", "-q", "--no-hardlinks", origin, clone], origin);
      git(["checkout", "-q", "--detach", base], clone);

      // A clone at the base still carries main (and origin/main) refs with post-base tips.
      expect(git(["rev-list", "--all", "--not", base], clone).stdout.trim()).not.toBe("");
      expect(postBaseTipFaults(clone, base)).not.toEqual([]);

      pruneReplicaRefs(clone);

      expect(git(["for-each-ref"], clone).stdout.trim()).toBe("");
      expect(git(["reflog", "HEAD"], clone).stdout.trim()).toBe("");
      expect(git(["rev-list", "--all", "--not", base], clone).stdout.trim()).toBe("");
      expect(postBaseTipFaults(clone, base)).toEqual([]);
      expect(git(["rev-parse", "HEAD"], clone).stdout.trim()).toBe(base);
    } finally {
      rmSync(origin, { recursive: true, force: true });
      rmSync(clone, { recursive: true, force: true });
    }
  });
});

describe("D3 — the whole-tree token grep skips carriers and tracker items, flags everything else", () => {
  it("flags ablation/arm tokens in ordinary tracked files and skips the excluded sets", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-token-"));
    try {
      writeFileSync(join(dir, "README.md"), "this repo has an ablation note inside\n");
      writeFileSync(join(dir, "exploration.md"), "mentions arm B somewhere\n");
      mkdirSync(join(dir, "ArggonManager", "agent-native"), { recursive: true });
      writeFileSync(
        join(dir, "ArggonManager", "agent-native", "item.md"),
        "tracker prose about the ablation experiment",
      );
      mkdirSync(join(dir, "ArggonManager", "docs"), { recursive: true });
      writeFileSync(
        join(dir, "ArggonManager", "docs", "carrier.md"),
        "carrier prose about ablation\n",
      );
      mkdirSync(join(dir, "ArggonManager", "methodology-productization"), { recursive: true });
      writeFileSync(
        join(dir, "ArggonManager", "methodology-productization", "item.md"),
        "---\ntype: task\nid: task-x\n---\ntracker prose mentioning the ablation record",
      );
      const faults = experimentNoteFaults(
        dir,
        [
          "README.md",
          "exploration.md",
          "ArggonManager/agent-native/item.md",
          "ArggonManager/docs/carrier.md",
          "ArggonManager/methodology-productization/item.md",
        ],
        ["ArggonManager/docs/carrier.md"],
      );
      expect(faults).toHaveLength(2);
      expect(faults[0]).toContain("README.md");
      expect(faults[1]).toContain("exploration.md");
      expect(faults.join("\n")).not.toContain("agent-native");
      expect(faults.join("\n")).not.toContain("carrier.md");
      expect(faults.join("\n")).not.toContain("methodology-productization");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a clean tree has no faults", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-clean-"));
    try {
      writeFileSync(join(dir, "README.md"), "plain words only\n");
      expect(experimentNoteFaults(dir, ["README.md"], [])).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("origin remote (bug-ablation-replica-has-no-origin-remote)", () => {
  it(
    "a built replica has a local bare origin, push --dry-run succeeds, and commits carry an identity",
    { timeout: 300000 },
    () => {
      // Build from a tiny fixture repository so the test does not depend on the
      // pinned ablation base commit (which is absent from a shallow clone).
      const fixture = mkdtempSync(join(tmpdir(), "ablation-origin-fixture-"));
      const parent = mkdtempSync(join(tmpdir(), "ablation-origin-test-"));
      let runId: string | undefined;
      try {
        git(["init", "-q", "-b", "main"], fixture);
        git(["config", "user.email", "fixture@example.com"], fixture);
        git(["config", "user.name", "fixture"], fixture);
        writeFileSync(join(fixture, "a.txt"), "hello\n");
        git(["add", "a.txt"], fixture);
        git(["commit", "-q", "-m", "chore: fixture base"], fixture);
        const base = git(["rev-parse", "HEAD"], fixture).stdout.trim();

        const audit = buildReplica({
          repoRoot: fixture,
          arm: "A",
          trial: 99,
          base,
          parentDir: parent,
          keep: true,
          originOnly: true,
        });
        runId = audit.runId;
        const replicaDir = audit.replicaDir;
        const originUrl = git(["remote", "get-url", "origin"], replicaDir).stdout.trim();
        expect(originUrl).not.toBe("");
        expect(originUrl.startsWith("/")).toBe(true);
        const push = git(["push", "--dry-run", "origin", "HEAD"], replicaDir);
        expect(push.status).toBe(0);
        const name = git(["config", "user.name"], replicaDir).stdout.trim();
        const email = git(["config", "user.email"], replicaDir).stdout.trim();
        expect(name).not.toBe("");
        expect(email).not.toBe("");
        const author = git(["log", "-1", "--format=%an <%ae>"], replicaDir).stdout.trim();
        expect(author).not.toBe("");
      } finally {
        if (runId !== undefined) disposeReplica(parent, runId, false);
        rmSync(parent, { recursive: true, force: true });
        rmSync(fixture, { recursive: true, force: true });
      }
    },
  );
});
