/**
 * The release arm of the unanswered removal-blocker probe
 * (bug-d4-c11-f4-when-the-status-probe-returns-undefined-the-dirty).
 *
 * `classifyReleaseEntry` skipped the dirty gate when `git status --porcelain`
 * did not answer, classified the entry `releasable: true`, and the surfaces
 * then unlinked `.arggon.env` and the node_modules link BEFORE attempting the
 * possibly-failed removal. The probe is the only evidence that `git worktree
 * remove` will succeed, so an unanswered probe is not "no blockers": like the
 * prune arm (`worktreeProbeFailureRefusal`), the release refuses during
 * classification, before anything is reaped, and the take-over hatch does not
 * bypass it (it discards content a WORKING probe observed, and an unanswered
 * probe observed nothing). The controls pin the answering-probe paths.
 */
import { describe, expect, it } from "vitest";
import { classifyReleaseEntry, type CleanupGit } from "./cleanup.js";
import type { WorkItem } from "./items.js";

const worktree = process.cwd();
const identity = "arggon";

function item(): WorkItem {
  return {
    type: "task",
    status: "todo",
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
    defaultBranch: () => "main",
    isAncestor: () => true,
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

describe("release refuses an unanswered removal-blocker probe (bug-d4-c11-f4)", () => {
  it("is not releasable and names the failed probe and the manual sequence", () => {
    const entry = classifyReleaseEntry(item(), "/repo", gitRunner(), {
      identity,
      status: () => undefined,
    });

    expect(entry.releasable).toBe(false);
    expect(entry.action).toBeNull();
    expect(entry.branch).toBe("feat/task-alpha");
    expect(entry.reason).toContain("refusing to release the worktree of 'task-alpha'");
    expect(entry.reason).toContain("'git status --porcelain'");
    expect(entry.reason).toContain(worktree);
    expect(entry.reason).toContain("did not answer");
    expect(entry.reason).toContain("Nothing was removed");
    expect(entry.reason).toContain("git worktree remove");
    expect(entry.reason).toContain("git branch -D feat/task-alpha");
  });

  it("is not bypassed by the take-over hatch", () => {
    const entry = classifyReleaseEntry(item(), "/repo", gitRunner(), {
      identity,
      takeOver: true,
      status: () => undefined,
    });

    expect(entry.releasable).toBe(false);
    expect(entry.takeOver).toBeUndefined();
    expect(entry.reason).toContain("did not answer");
    expect(entry.reason).toContain("take-over hatch does not bypass");
  });

  it("still refuses an answering dirty probe, naming the content (control)", () => {
    const entry = classifyReleaseEntry(item(), "/repo", gitRunner(), {
      identity,
      status: () => " M src/x.ts\n",
    });

    expect(entry.releasable).toBe(false);
    expect(entry.reason).toContain("uncommitted or untracked file");
    expect(entry.blockingPaths).toEqual(["src/x.ts"]);
  });

  it("keeps a clean answering probe releasable (control)", () => {
    const entry = classifyReleaseEntry(item(), "/repo", gitRunner(), {
      identity,
      status: () => "",
    });

    expect(entry.releasable).toBe(true);
    expect(entry.reason).toBeNull();
    expect(entry.action).toBe(
      "remove the worktree, delete its branch and clear the worktree_path record",
    );
  });
});
