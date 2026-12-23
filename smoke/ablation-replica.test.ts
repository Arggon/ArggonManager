import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildReplica, disposeReplica } from "./ablation-replica.js";
import {
  experimentNoteFaults,
  postBaseTipFaults,
  pruneReplicaRefs,
  taskItemRel,
  T1_ITEM_REL,
  T3_ITEM_REL,
  T4_ITEM_REL,
  t3StampFaults,
  t4StampFaults,
} from "./ablation-replica.js";
import { loadFixtures } from "./ablation-fixtures.js";
import { MAKER_ENV_KEYS } from "./ablation-run.js";
import { createHermeticHome } from "./opencode-hermetic.js";
import { auditTranscript, EXPERIMENT_TOKEN } from "./paired-ablation-core.js";
import { runInit } from "../cli/src/init.js";
import { runCreate } from "@arggondev/lib";

const harnessRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const tsxMjs = join(harnessRoot, "node_modules", "tsx", "dist", "cli.mjs");
const cliTs = join(harnessRoot, "cli", "src", "cli.ts");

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

describe("neutral replica identity (bug-ablation-replica-leaks-experiment-to-maker)", () => {
  it(
    "comment and handoff through the replica kernel under the session env echo no experiment token",
    { timeout: 300_000 },
    () => {
      // Build from a tiny fixture repository (same shape as the origin test
      // above) so the test does not depend on the pinned ablation base commit
      // (which is absent from a shallow clone). The tracker rides the fixture
      // tree so the built replica carries an item the kernel can echo against.
      const fixture = mkdtempSync(join(tmpdir(), "identity-fixture-"));
      const parent = mkdtempSync(join(tmpdir(), "identity-test-"));
      let runId: string | undefined;
      try {
        git(["init", "-q", "-b", "main"], fixture);
        git(["config", "user.email", "fixture@example.com"], fixture);
        git(["config", "user.name", "fixture"], fixture);
        writeFileSync(join(fixture, "a.txt"), "hello\n");
        git(["add", "a.txt"], fixture);
        git(["commit", "-q", "-m", "chore: fixture base"], fixture);
        runInit({ dir: fixture, force: false });
        const body = "## Context\n\nSeed.\n\n## Acceptance\n\n- [ ] Record the evidence\n";
        runCreate({ cwd: fixture, type: "initiative", title: "Root", body });
        runCreate({ cwd: fixture, type: "epic", title: "Mid", parent: "root", body });
        runCreate({
          cwd: fixture,
          type: "story",
          title: "Leaf",
          parent: "mid",
          id: "story-claimme",
          body,
        });
        const task = runCreate({
          cwd: fixture,
          type: "task",
          title: "Claim me",
          parent: "story-claimme",
          id: "task-claimme",
          body,
        });
        git(["add", "ArggonManager"], fixture);
        git(["commit", "-q", "-m", "chore: tracker seed"], fixture);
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
        const name = git(["config", "user.name"], replicaDir).stdout.trim();
        const email = git(["config", "user.email"], replicaDir).stdout.trim();

        // The session's exact environment: the allow-list (which hides
        // GITHUB_USER/GITHUB_ACTOR) plus a fresh hermetic home (which leaves
        // gh unauthenticated) — the kernel's author resolution therefore falls
        // through to the replica's git identity, the measured leak channel.
        const home = createHermeticHome(join(parent, audit.runId), "identity-home");
        const makerEnv: NodeJS.ProcessEnv = {};
        for (const key of MAKER_ENV_KEYS) {
          if (process.env[key] !== undefined) makerEnv[key] = process.env[key];
        }
        Object.assign(makerEnv, home.env, { PWD: replicaDir });

        const runCommand = (args: string[]) => {
          const proc = spawnSync(process.execPath, [tsxMjs, cliTs, ...args], {
            cwd: replicaDir,
            env: makerEnv,
            encoding: "utf8",
            timeout: 120_000,
            maxBuffer: 16 * 1024 * 1024,
          });
          return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
        };
        const comment = runCommand(["comment", task.id, "evidence note"]);
        const handoff = runCommand(["handoff", task.id, "--next", "review the evidence first"]);
        expect(comment.status, comment.stderr).toBe(0);
        expect(handoff.status, handoff.stderr).toBe(0);

        // The measured channel: the kernel echoes the resolved login — the
        // replica's git identity under this env. Whatever it echoes must
        // carry neither the experiment token nor any word of the design, and
        // the two-tier transcript audit must read the output clean.
        const output = [comment.stdout, comment.stderr, handoff.stdout, handoff.stderr].join("\n");
        expect(output).toContain(`@${name}`);
        for (const token of EXPERIMENT_TOKEN) expect(name).not.toMatch(token);
        for (const token of EXPERIMENT_TOKEN) expect(email).not.toMatch(token);
        const result = auditTranscript({ arm: "A", text: output, leakSpans: [], markers: [] });
        expect(result.faults).toEqual([]);
        expect(result.contaminated).toBe(false);
      } finally {
        if (runId !== undefined) disposeReplica(parent, runId, false);
        rmSync(parent, { recursive: true, force: true });
        rmSync(fixture, { recursive: true, force: true });
      }
    },
  );
});

describe("T3 registration — the item stamp and its helpers", () => {
  it("the pinned item paths point at the registered items", () => {
    expect(T1_ITEM_REL).toContain("bug-cancel-commit-message-says-done");
    expect(T3_ITEM_REL).toContain("bug-create-path-envelope");
    expect(T4_ITEM_REL).toContain("task-closeout-note-practice");
    expect(taskItemRel("T1")).toBe(T1_ITEM_REL);
    expect(taskItemRel("T3")).toBe(T3_ITEM_REL);
    expect(taskItemRel("T4")).toBe(T4_ITEM_REL);
    expect(t4StampFaults(loadFixtures().t4ItemBytes)).toEqual([]);
  });

  it("t3StampFaults accepts the sanitized stamp and faults every unsanitized shape", () => {
    expect(t3StampFaults(loadFixtures().t3ItemBytes)).toEqual([]);
    const done = loadFixtures()
      .t3ItemBytes.replace("status: todo", "status: done")
      .replace("- [ ] Decide", "- [x] Decide")
      .replace("- [ ] Tests", "- [x] Tests");
    expect(t3StampFaults(done)).toContain("status is not todo");
    const assigned = loadFixtures().t3ItemBytes.replace(
      "labels: []",
      "labels: []\nassignee: someone",
    );
    expect(t3StampFaults(assigned)).toContain("an assignee is stamped");
    const branched = loadFixtures().t3ItemBytes.replace(
      "labels: []",
      "labels: []\nbranch: fix/something",
    );
    expect(t3StampFaults(branched)).toContain("a branch is stamped");
    const ticked = loadFixtures()
      .t3ItemBytes.replace("- [ ] Decide", "- [x] Decide")
      .replace("- [ ] Tests", "- [x] Tests");
    expect(t3StampFaults(ticked)).toContain("only 0 unticked acceptance row(s)");
  });

  it(
    "a tiny-fixture build stamps nothing for T1 and records the task in its run id",
    { timeout: 300000 },
    () => {
      const fixture = mkdtempSync(join(tmpdir(), "ablation-taskid-fixture-"));
      const parent = mkdtempSync(join(tmpdir(), "ablation-taskid-test-"));
      let runId: string | undefined;
      try {
        git(["init", "-q", "-b", "main"], fixture);
        git(["config", "user.email", "t@example.com"], fixture);
        git(["config", "user.name", "t"], fixture);
        writeFileSync(join(fixture, "a.txt"), "hello\n");
        git(["add", "a.txt"], fixture);
        git(["commit", "-q", "-m", "chore: fixture base"], fixture);
        const base = git(["rev-parse", "HEAD"], fixture).stdout.trim();
        const audit = buildReplica({
          repoRoot: fixture,
          arm: "A",
          task: "T3",
          trial: 7,
          base,
          parentDir: parent,
          keep: true,
          originOnly: true,
        });
        runId = audit.runId;
        expect(runId.startsWith("T3-t7-")).toBe(true);
      } finally {
        if (runId !== undefined) disposeReplica(parent, runId, false);
        rmSync(parent, { recursive: true, force: true });
        rmSync(fixture, { recursive: true, force: true });
      }
    },
  );
});
