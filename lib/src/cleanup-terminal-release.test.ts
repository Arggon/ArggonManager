/**
 * classifyReleaseEntry never rejected terminal items
 * (bug-d4-c11-f2-classifyreleaseentry-never-rejects-done-cancelled):
 * `cleanup --release` could force-delete the unmerged branch of a `done` or
 * `cancelled` item because the release classifier checked only existence,
 * claim and liveness. Terminal items belong to `--prune`, whose merge gate
 * protects unmerged work.
 */
import { describe, expect, it } from "vitest";
import { classifyReleaseEntry, type CleanupGit } from "./cleanup.js";
import type { WorkItem } from "./items.js";
import type { Status } from "./status.js";

describe("classifyReleaseEntry refuses terminal items (d4 finding c11-f2)", () => {
  const worktree = process.cwd();

  function targetItem(status: Status): WorkItem {
    return {
      type: "task",
      status,
      id: "task-alpha",
      branch: "feat/task-alpha",
      labels: [],
      dependsOn: [],
      extras: {},
      filePath: "/tracker/task-alpha.md",
      containerDir: "/tracker",
      body: "",
      data: {},
      worktreePath: worktree,
    };
  }

  function gitRunner(): CleanupGit {
    return {
      isRepo: () => true,
      worktreeList: () => [worktree],
      worktreeIsLive: () => true,
      worktreeRecordBranch: () => "feat/task-alpha",
      defaultBranch: () => "main",
      isAncestor: () => false,
      remoteBranchExists: () => false,
      removeWorktree: () => {
        throw new Error("the classifier must never remove anything itself");
      },
      deleteBranch: () => {
        throw new Error("the classifier must never delete branches itself");
      },
      deleteBranchForce: () => {
        throw new Error("the classifier must never delete branches itself");
      },
      branchExists: () => true,
      worktreeBranch: () => "feat/task-alpha",
    };
  }

  function classify(status: Status) {
    return classifyReleaseEntry(targetItem(status), "/repo", gitRunner(), {
      identity: "arggon",
      status: () => "",
      gitDir: () => undefined,
    });
  }

  it("refuses a done item with a live worktree, naming --prune", () => {
    const entry = classify("done");

    expect(entry.releasable).toBe(false);
    expect(entry.action).toBeNull();
    expect(entry.reason).toContain("done");
    expect(entry.reason).toContain("--prune");
  });

  it("refuses a cancelled item with a live worktree, naming --prune", () => {
    const entry = classify("cancelled");

    expect(entry.releasable).toBe(false);
    expect(entry.action).toBeNull();
    expect(entry.reason).toContain("cancelled");
    expect(entry.reason).toContain("--prune");
  });

  it("refuses a terminal item even when its recorded path is stale", () => {
    const stale: WorkItem = { ...targetItem("done"), worktreePath: "/repo-task-alpha-gone" };
    const entry = classifyReleaseEntry(stale, "/repo", gitRunner(), {
      identity: "arggon",
      status: () => "",
      gitDir: () => undefined,
    });

    expect(entry.releasable).toBe(false);
    expect(entry.action).toBeNull();
    expect(entry.reason).toContain("--prune");
  });

  it("still releases an abandoned todo claim (control: same fixture, non-terminal)", () => {
    const entry = classify("todo");

    expect(entry.releasable).toBe(true);
    expect(entry.reason).toBeNull();
    expect(entry.action).toBe(
      "remove the worktree, delete its branch and clear the worktree_path record",
    );
  });
});
