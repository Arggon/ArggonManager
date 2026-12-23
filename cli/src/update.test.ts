import { mkdtempSync as _mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findTasksDir,
  itemsById,
  loadItems,
  parseFrontmatter,
  runCreate,
  runUpdate,
} from "@arggondev/lib";

import { runInit } from "./init.js";
import { satisfyAcceptance } from "../../test/acceptance.js";

// bug-tmp-fixture-leak: track mkdtemp dirs and remove them after each test.
const tmpDirs: string[] = [];
afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function mkdtempSync(prefix: string, options?: { encoding?: "utf8" }): string {
  const dir = _mkdtempSync(prefix, options);
  tmpDirs.push(dir);
  return dir;
}

const NOW = new Date("2026-09-03T12:00:00Z");
const LATER = new Date("2026-09-04T12:00:00Z");

function primedTask(): { dir: string; id: string } {
  const dir = mkdtempSync(join(tmpdir(), "arggon-update-"));
  runInit({ dir, force: false });
  runCreate({ cwd: dir, type: "initiative", title: "Launch MVP", now: NOW });
  runCreate({ cwd: dir, type: "epic", title: "Auth", parent: "launch-mvp", now: NOW });
  runCreate({
    cwd: dir,
    type: "story",
    title: "Login",
    parent: "auth",
    id: "story-login",
    now: NOW,
  });
  const task = runCreate({
    cwd: dir,
    type: "task",
    title: "Add rate limiting",
    parent: "story-login",
    id: "rate-limit",
    now: NOW,
  });
  return { dir, id: task.id };
}

function fm(path: string) {
  return parseFrontmatter(readFileSync(path, "utf8"));
}

describe("update", () => {
  it("updates only requested fields, touches updated, and prints nothing", () => {
    const { dir, id } = primedTask();
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      const result = runUpdate({
        cwd: dir,
        id,
        status: "in_progress",
        assignee: "arggon",
        now: LATER,
      });
      expect(log).not.toHaveBeenCalled();
      expect(result.changed).toEqual(expect.arrayContaining(["status", "assignee"]));
      const { data, body } = fm(result.path);
      expect(data).toMatchObject({
        type: "task",
        status: "in_progress",
        assignee: "arggon",
        title: "Add rate limiting",
        parent: "story-login",
        created: "2026-09-03",
        updated: "2026-09-04",
      });
      expect(body.length).toBeGreaterThan(0);
      expect(result.item.status).toBe("in_progress");
    } finally {
      log.mockRestore();
    }
  });

  it("fails clearly on unknown id", () => {
    const { dir } = primedTask();
    expect(() => runUpdate({ cwd: dir, id: "nope", status: "todo" })).toThrow(
      /id 'nope' not found/,
    );
  });

  it("enforces status transitions", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, status: "done", now: NOW })).toThrow(
      /cannot transition status todo -> done/,
    );
    // todo -> blocked is not a valid edge (claim first).
    expect(() =>
      runUpdate({ cwd: dir, id, status: "blocked", blockedReason: "x", now: NOW }),
    ).toThrow(/cannot transition status todo -> blocked/);
  });

  it("requires assignee when claiming a leaf", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, status: "in_progress", now: NOW })).toThrow(
      /task with status in_progress requires --assignee <role-id or login> \(agents stamp their role id, never the product owner's login\)/,
    );
  });

  it("requires blocked_reason when blocking and clears it when unblocking", () => {
    const { dir, id } = primedTask();
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "arggon", now: NOW });
    expect(() => runUpdate({ cwd: dir, id, status: "blocked", now: NOW })).toThrow(
      /status blocked requires --blocked-reason/,
    );
    const blocked = runUpdate({
      cwd: dir,
      id,
      status: "blocked",
      blockedReason: "Waiting on repro",
      now: NOW,
    });
    expect(fm(blocked.path).data.blocked_reason).toBe("Waiting on repro");
    const unblocked = runUpdate({ cwd: dir, id, status: "in_progress", now: LATER });
    expect(fm(unblocked.path).data.blocked_reason).toBeUndefined();
    expect(unblocked.changed).toContain("blocked_reason");
  });

  it("unclaims by default (in_progress -> todo clears assignee)", () => {
    const { dir, id } = primedTask();
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "arggon", now: NOW });
    const result = runUpdate({ cwd: dir, id, status: "todo", now: LATER });
    expect(fm(result.path).data.assignee).toBeUndefined();
    expect(result.changed).toEqual(expect.arrayContaining(["status", "assignee"]));
  });

  it("refuses to steal a claim", () => {
    const { dir, id } = primedTask();
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "alice", now: NOW });
    expect(() => runUpdate({ cwd: dir, id, assignee: "bob", now: NOW })).toThrow(
      /claim conflict.*claimed by 'alice'.*--force/,
    );
    // unchanged on disk
    expect(
      fm(join(dir, "ArggonManager/launch-mvp/auth/story-login/task-rate-limit.md")).data.assignee,
    ).toBe("alice");
  });

  it("allows claim reassignment with --force", () => {
    const { dir, id } = primedTask();
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "alice", now: NOW });
    const result = runUpdate({
      cwd: dir,
      id,
      assignee: "bob",
      force: true,
      now: LATER,
    });
    expect(fm(result.path).data.assignee).toBe("bob");
    expect(fm(result.path).data.status).toBe("in_progress");
    expect(result.changed).toContain("assignee");
  });

  it("--force still enforces transitions, claim rule, and blocked_reason", () => {
    const { dir, id } = primedTask();
    // illegal transition even with force
    expect(() => runUpdate({ cwd: dir, id, status: "done", force: true, now: NOW })).toThrow(
      /cannot transition status todo -> done/,
    );
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "alice", now: NOW });
    // claim rule: cannot unassign while staying in_progress, even with force
    expect(() => runUpdate({ cwd: dir, id, unassign: true, force: true, now: NOW })).toThrow(
      /requires --assignee/,
    );
    // blocked_reason still required
    expect(() => runUpdate({ cwd: dir, id, status: "blocked", force: true, now: NOW })).toThrow(
      /status blocked requires --blocked-reason/,
    );
  });

  it("supports --unassign and --labels replace", () => {
    const { dir, id } = primedTask();
    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "arggon", now: NOW });
    // Unassign while in_progress on a leaf violates the claim rule.
    expect(() => runUpdate({ cwd: dir, id, unassign: true, now: NOW })).toThrow(
      /requires --assignee/,
    );
    const result = runUpdate({ cwd: dir, id, status: "todo", labels: "a, b", now: LATER });
    expect(fm(result.path).data).toMatchObject({ labels: ["a", "b"] });
    expect(result.changed).toContain("labels");
  });

  it("updates title and rejects empty titles", () => {
    const { dir, id } = primedTask();
    const result = runUpdate({ cwd: dir, id, title: "Throttle logins", now: LATER });
    expect(fm(result.path).data.title).toBe("Throttle logins");
    expect(() => runUpdate({ cwd: dir, id, title: "  ", now: NOW })).toThrow(
      /title must not be empty/,
    );
  });

  it("rejects invalid or duplicate --labels", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, labels: "Foo Bar,Foo Bar", now: NOW })).toThrow(
      /kebab-case/,
    );
    expect(() => runUpdate({ cwd: dir, id, labels: "ok,ok", now: NOW })).toThrow(/duplicate label/);
  });

  it("errors when nothing is requested", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, now: NOW })).toThrow(/nothing to update/);
  });

  it("sets, clears, and unclaims the branch", () => {
    const { dir, id } = primedTask();
    const set = runUpdate({ cwd: dir, id, branch: "feat/task-rate-limit", now: NOW });
    expect(fm(set.path).data.branch).toBe("feat/task-rate-limit");
    expect(set.changed).toContain("branch");
    expect(set.item.branch).toBe("feat/task-rate-limit");

    const cleared = runUpdate({ cwd: dir, id, branch: "", now: LATER });
    expect(fm(cleared.path).data.branch).toBeUndefined();
    expect(cleared.item.branch).toBeUndefined();

    runUpdate({ cwd: dir, id, status: "in_progress", assignee: "arggon", now: NOW });
    const claimed = runUpdate({ cwd: dir, id, branch: "feat/task-rate-limit", now: NOW });
    expect(claimed.item.branch).toBe("feat/task-rate-limit");
    const unclaimed = runUpdate({ cwd: dir, id, status: "todo", now: LATER });
    expect(fm(unclaimed.path).data.branch).toBeUndefined();
    expect(unclaimed.changed).toEqual(expect.arrayContaining(["status", "assignee", "branch"]));
  });

  it("rejects blank branch names", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, branch: "not a branch", now: NOW })).toThrow(
      /single non-blank token/,
    );
  });
});

// task-issue-field-cli: update can SET and CLEAR the additive `issue` field.
describe("update --issue", () => {
  it("sets, keeps, and clears the issue field (0 clears)", () => {
    const { dir, id } = primedTask();
    const set = runUpdate({ cwd: dir, id, issue: 42, now: NOW });
    expect(fm(set.path).data.issue).toBe(42);
    expect(set.changed).toContain("issue");
    expect(set.item.issue).toBe(42);

    // Same value is a no-op: no change entry, nothing rewritten.
    const same = runUpdate({ cwd: dir, id, issue: 42, now: LATER });
    expect(same.changed).not.toContain("issue");

    const cleared = runUpdate({ cwd: dir, id, issue: 0, now: LATER });
    expect(fm(cleared.path).data.issue).toBeUndefined();
    expect(cleared.item.issue).toBeNull();
    expect(cleared.changed).toContain("issue");

    // --issue alone satisfies the "nothing to update" gate.
    expect(() => runUpdate({ cwd: dir, id, now: NOW })).toThrow(/nothing to update/);
  });

  it("rejects invalid issue values with the kernel error", () => {
    const { dir, id } = primedTask();
    expect(() => runUpdate({ cwd: dir, id, issue: -1, now: NOW })).toThrow(
      /positive integer.*or 0 to clear/,
    );
    expect(() => runUpdate({ cwd: dir, id, issue: 1.5, now: NOW })).toThrow(/positive integer/);
  });
});

// Merge-ownership close-out (bug-auto-merge-armed-not-merged): a done flip is
// refused while an open PR targets the item's branch — arming auto-merge is
// not ensuring merge, and the flip and the merge are not two unlinked steps.
// Fails closed when PR state cannot be determined on a GitHub repository
// (no execGh, gh unavailable/unauthenticated/erroring): unknown PR state is
// not permission to flip (bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or).
describe("done flip merge-ownership guard", () => {
  function withGithubOrigin(dir: string): void {
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["remote", "add", "origin", "https://github.com/octocat/hello-world.git"], {
      cwd: dir,
    });
  }

  /** Claimed task, ticked acceptance, optional branch (default `fix/bug-x`), GitHub origin. */
  function primed(dir: string, options: { branch?: string | null } = {}): string {
    runInit({ dir, force: false });
    runCreate({ cwd: dir, type: "initiative", title: "Launch MVP", now: NOW });
    runCreate({ cwd: dir, type: "epic", title: "Auth", parent: "launch-mvp", now: NOW });
    runCreate({
      cwd: dir,
      type: "story",
      title: "Login",
      parent: "auth",
      id: "story-login",
      now: NOW,
    });
    const task = runCreate({
      cwd: dir,
      type: "task",
      title: "Rate limiting",
      parent: "story-login",
      id: "rate-limit",
      now: NOW,
    });
    const branch = options.branch === undefined ? "fix/bug-x" : options.branch;
    runUpdate({
      cwd: dir,
      id: task.id,
      status: "in_progress",
      assignee: "arggon",
      ...(branch !== null ? { branch } : {}),
      now: NOW,
    });
    satisfyAcceptance(dir, task.id);
    withGithubOrigin(dir);
    return task.id;
  }

  function itemStatus(dir: string, id: string): string {
    return itemsById(loadItems(findTasksDir(dir))).get(id)!.status;
  }

  it("refuses the flip when an open PR targets the item's branch", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    const execGh = vi.fn(() =>
      JSON.stringify([
        {
          number: 731,
          title: "Arming auto-merge is not ensuring merge",
          headRefName: "fix/bug-x",
        },
      ]),
    );
    expect(() =>
      runUpdate({
        cwd: dir,
        id,
        status: "done",
        now: LATER,
        execGh: execGh as unknown as typeof execFileSync,
      }),
    ).toThrow(/targets branch 'fix\/bug-x'/);
    expect(itemStatus(dir, id)).toBe("in_progress");
  });

  it("allows the flip when no open PR targets the branch", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    const execGh = vi.fn(() => JSON.stringify([]));
    const result = runUpdate({
      cwd: dir,
      id,
      status: "done",
      now: LATER,
      execGh: execGh as unknown as typeof execFileSync,
    });
    expect(result.item.status).toBe("done");
  });

  it("refuses the flip when execGh is not injected (fail closed)", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    expect(() => runUpdate({ cwd: dir, id, status: "done", now: LATER })).toThrow(
      /cannot determine GitHub PR state.*no gh executor/i,
    );
    expect(itemStatus(dir, id)).toBe("in_progress");
  });

  it("refuses the flip when the item has no branch and an open PR names the item id", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir, { branch: null });
    const execGh = vi.fn(() =>
      JSON.stringify([{ number: 7, title: "Rate limiting", headRefName: "feat/task-rate-limit" }]),
    );
    expect(() =>
      runUpdate({
        cwd: dir,
        id,
        status: "done",
        now: LATER,
        execGh: execGh as unknown as typeof execFileSync,
      }),
    ).toThrow(/targets branch 'feat\/task-rate-limit'/);
    expect(itemStatus(dir, id)).toBe("in_progress");
  });

  it("allows the flip when the item has no branch and no open PR names the item id", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir, { branch: null });
    const execGh = vi.fn(() =>
      JSON.stringify([
        { number: 1, title: "unrelated", headRefName: "other-branch" },
        { number: 2, title: "near miss", headRefName: "feat/task-rate-limiter" },
      ]),
    );
    const result = runUpdate({
      cwd: dir,
      id,
      status: "done",
      now: LATER,
      execGh: execGh as unknown as typeof execFileSync,
    });
    expect(result.item.status).toBe("done");
    expect(execGh).toHaveBeenCalled();
  });

  it("refuses the flip when gh fails (fail closed)", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    const execGh = vi.fn(() => {
      throw new Error("gh not found");
    });
    expect(() =>
      runUpdate({
        cwd: dir,
        id,
        status: "done",
        now: LATER,
        execGh: execGh as unknown as typeof execFileSync,
      }),
    ).toThrow(/cannot determine GitHub PR state.*gh not found/i);
    expect(itemStatus(dir, id)).toBe("in_progress");
  });

  it("refuses the flip when gh returns unparseable output (fail closed)", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    const execGh = vi.fn(() => "not json");
    expect(() =>
      runUpdate({
        cwd: dir,
        id,
        status: "done",
        now: LATER,
        execGh: execGh as unknown as typeof execFileSync,
      }),
    ).toThrow(/cannot determine GitHub PR state/i);
    expect(itemStatus(dir, id)).toBe("in_progress");
  });

  it("allows the flip on a repository without a GitHub origin without consulting gh", () => {
    const dir = mkdtempSync(join(tmpdir(), "arggon-merge-guard-"));
    const id = primed(dir);
    execFileSync("git", ["remote", "remove", "origin"], { cwd: dir });
    const execGh = vi.fn(() => {
      throw new Error("gh should not be called");
    });
    const result = runUpdate({
      cwd: dir,
      id,
      status: "done",
      now: LATER,
      execGh: execGh as unknown as typeof execFileSync,
    });
    expect(result.item.status).toBe("done");
    expect(execGh).not.toHaveBeenCalled();
  });
});
