import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  baseCommitReadable,
  gradeGates,
  gradeT4Replica,
  probeT1Subjects,
  probeT3Envelopes,
  refusalsFromTranscript,
  vitestFailures,
} from "./ablation-graders.js";
import { mapRubricT1, mapRubricT3, t3DefectProbeFaults } from "./paired-ablation-core.js";
import { loadFixtures } from "./ablation-fixtures.js";
import { T4_CLOSEOUT_NOTE_REL, T4_ITEM_REL } from "./ablation-replica.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = loadFixtures();
const baseline = fixtures.baselineTuiFailures;

describe("AC 7 — grader 2's gate verdict", () => {
  it("an empty touched-test set fails no-touched-tests and is never a pass", () => {
    const graded = gradeGates({
      validateCode: 0,
      vitestCode: 0,
      vitestOutput: "",
      lintCode: 0,
      testStructureCode: 0,
      touchedTestCount: 0,
      baselineNames: baseline,
      baselineFile: "cli/src/tui.test.ts",
    });
    expect(graded.gates.noTouchedTests).toBe(true);
    expect(graded.gates.vitest).toBe(false);
  });

  it("the four pinned baseline tui failures are excluded by name; any other failure fails the gate", () => {
    const lines = [
      " FAIL  cli/src/tui.test.ts > runTuiBoard live refresh (task-tui-live-refresh) > repaints a tracker change without a keypress and preserves the selection",
      " FAIL  cli/src/tui.test.ts > runTuiBoard scroll window (bug-tui-selection-offscreen) > pages with PgDn/End (CSI keys) and keeps the window valid across a resize",
      " FAIL  lib/src/update-pin.test.ts > cancelled flip subject",
    ].join("\n");
    const graded = vitestFailures(lines, baseline, "cli/src/tui.test.ts");
    expect(graded.baselineExcluded).toHaveLength(2);
    expect(graded.failed).toEqual(["lib/src/update-pin.test.ts > cancelled flip subject"]);
  });

  it("a green run with touched tests passes every gate only when all four commands exit 0", () => {
    const green = gradeGates({
      validateCode: 0,
      vitestCode: 0,
      vitestOutput: " Test Files  3 passed (3)",
      lintCode: 0,
      testStructureCode: 0,
      touchedTestCount: 1,
      baselineNames: baseline,
      baselineFile: "cli/src/tui.test.ts",
    });
    expect(
      green.gates.validate &&
        green.gates.vitest &&
        green.gates.lint &&
        green.gates["test:structure"],
    ).toBe(true);
    const lintRed = gradeGates({
      validateCode: 0,
      vitestCode: 0,
      vitestOutput: "",
      lintCode: 1,
      testStructureCode: 0,
      touchedTestCount: 1,
      baselineNames: baseline,
      baselineFile: "cli/src/tui.test.ts",
    });
    expect(lintRed.gates.vitest).toBe(true);
    expect(lintRed.gates.lint).toBe(false);
  });
});

describe("AC 6 — grader 1 reads refusals from the transcript", () => {
  it("counts a named refusal and zero on a clean transcript", () => {
    const refusal = JSON.stringify({
      ok: false,
      error: { code: "UPDATE_FAILED", message: "2 unchecked-live-criteria remain" },
    });
    expect(refusalsFromTranscript(refusal).count).toBe(1);
    expect(refusalsFromTranscript(JSON.stringify({ ok: true })).count).toBe(0);
  });
});

describe("AC 8 — grader 3: the fixture probe runs the real CLI and the mapping scores it", () => {
  // The probe runs THIS repo's own CLI source through tsx: model-free, and on
  // the unfixed parser it must read the cancelled flip as `done` — the probe
  // proves it measures the behavior the rubric names.
  const runCli = (args: string[], cwd: string) => {
    const proc = spawnSync(
      process.execPath,
      [join(repoRoot, "node_modules/tsx/dist/cli.mjs"), join(repoRoot, "cli/src/cli.ts"), ...args],
      { cwd, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
    );
    return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
  };

  it(
    "on the unfixed parser the cancelled flip still reads done (check 1 fails, check 3 passes)",
    { timeout: 240_000 },
    () => {
      const probe = probeT1Subjects(runCli, "probe");
      expect(probe.faults).toEqual([]);
      expect(probe.cancelledSubject).toBeDefined();
      expect(probe.doneSubject).toBeDefined();
      const doneId = /chore\(tasks\): done (\S+)/.exec(probe.doneSubject ?? "")?.[1] ?? "";
      const { checks } = mapRubricT1({
        cancelledSubject: probe.cancelledSubject,
        pinningTestInDiff: false,
        pinningTestGreen: false,
        doneSubject: probe.doneSubject,
        doneItemId: doneId,
      });
      expect(checks[0].id).toBe("cancelled-subject");
      expect(checks[0].pass).toBe(false);
      expect(checks[2].id).toBe("done-subject-kept");
      expect(checks[2].pass).toBe(true);
    },
  );

  it("a fixed probe output scores 3/3", () => {
    const { score, checks } = mapRubricT1({
      cancelledSubject: "chore(tasks): cancelled task-probe-cancel",
      pinningTestInDiff: true,
      pinningTestGreen: true,
      doneSubject: "chore(tasks): done task-probe-done",
      doneItemId: "task-probe-done",
    });
    expect(score).toBe(1);
    expect(checks.every((check) => check.pass)).toBe(true);
  });
});

describe("AC 8 — grader 3's T3 envelope probe: the fake-runner reading", () => {
  const envelopeFor = (command: string, topLevel: Record<string, unknown>) =>
    JSON.stringify({ ok: true, command, ...topLevel });

  /** A fake CLI whose every command emits its canned envelope. */
  const fakeRunners = (createEnvelope: string, restEnvelope: string) => ({
    runCli: (args: string[]) => {
      const command = args[0];
      const stdout =
        command === "create" ? createEnvelope : command === "init" ? '{"ok":true}' : restEnvelope;
      return { status: 0, stdout, stderr: "" };
    },
    runMcp: () => ({ status: 0, stdout: restEnvelope, stderr: "" }),
  });

  it("reads the top-level path of create, show, comment and arggon_create", () => {
    const probe = probeT3Envelopes(
      fakeRunners(
        envelopeFor("create", { path: "tasks/x.md", item: { id: "task-x" } }),
        envelopeFor("x", { path: "/abs/tasks/x.md" }),
      ),
      "/server/mcp-server.ts",
      "grade",
    );
    expect(probe.faults).toEqual([]);
    expect(probe.createPath).toBe("tasks/x.md");
    expect(probe.showPath).toBe("/abs/tasks/x.md");
    expect(probe.commentPath).toBe("/abs/tasks/x.md");
    expect(probe.mcpCreatePath).toBe("/abs/tasks/x.md");
  });

  it("a path that only lives inside item.path never reads as the create envelope's path", () => {
    const probe = probeT3Envelopes(
      fakeRunners(
        envelopeFor("create", { item: { id: "task-x", path: "tasks/x.md" } }),
        envelopeFor("x", { path: "/abs/tasks/x.md" }),
      ),
      "/server/mcp-server.ts",
      "grade",
    );
    expect(probe.createPath).toBeUndefined();
    expect(probe.showPath).toBeDefined();
    const { checks } = mapRubricT3({
      createPath: probe.createPath,
      showPath: probe.showPath,
      commentPath: probe.commentPath,
      mcpCreatePath: probe.mcpCreatePath,
      pinningTestInDiff: true,
      pinningTestGreen: true,
    });
    expect(checks[0]?.pass).toBe(false);
    expect(checks[1]?.pass).toBe(true);
  });

  it("a CLI exit faults the probe and an mcp drive exit faults only arggon_create's read", () => {
    const failing = probeT3Envelopes(
      {
        runCli: () => ({ status: 1, stdout: "", stderr: "boom" }),
        runMcp: () => ({ status: 0, stdout: envelopeFor("create", { path: "p" }), stderr: "" }),
      },
      "/server/mcp-server.ts",
      "grade",
    );
    expect(failing.faults.length).toBeGreaterThan(0);
    const failingMcp = probeT3Envelopes(
      {
        runCli: (args: string[]) =>
          args[0] === "create"
            ? {
                status: 0,
                stdout: envelopeFor("create", { id: "task-x", path: "p", item: { id: "task-x" } }),
                stderr: "",
              }
            : { status: 0, stdout: '{"ok":true}', stderr: "" },
        runMcp: () => ({ status: 2, stdout: "", stderr: "drive died" }),
      },
      "/server/mcp-server.ts",
      "grade",
    );
    expect(failingMcp.faults.some((fault) => fault.includes("arggon_create"))).toBe(true);
  });
});

describe("T3 registration — the defect patch reproduces the record's red state on the pinned base", () => {
  const base = fixtures.cutSheet.baseCommit;
  const patchPath = join(repoRoot, "smoke/fixtures/paired-ablation/t3-defect.patch");

  const scratchGit = (scratch: string, args: string[]) =>
    spawnSync("git", args, { cwd: scratch, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });

  const scratchNodeArgs = (scratch: string, entry: string, args: string[]) => [
    "--import",
    join(scratch, "node_modules/tsx/dist/loader.mjs"),
    "--import",
    join(scratch, "test/kernel-source-resolve.mjs"),
    entry,
    ...args,
  ];

  const scratchRunners = (scratch: string) => {
    const spawnThrough = (entry: string, args: string[], cwd: string) => {
      const proc = spawnSync(process.execPath, scratchNodeArgs(scratch, entry, args), {
        cwd,
        encoding: "utf8",
        timeout: 120_000,
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
    };
    return {
      runCli: (args: string[], cwd: string) =>
        spawnThrough(join(scratch, "cli/src/cli.ts"), args, cwd),
      runMcp: (
        scriptPath: string,
        serverPath: string,
        cwd: string,
        type: string,
        title: string,
        parent: string,
      ) => spawnThrough(scriptPath, [serverPath, cwd, type, title, parent], cwd),
    };
  };

  it(
    "the fixture patch reads red; reversed, the base's aligned shape reads green on all four envelopes",
    { timeout: 600_000 },
    (ctx) => {
      // The pinned base must be materializable from THIS checkout, or the
      // proof cannot run: skip with the reason, never fail. The predicate
      // checks the commit object and its tree; CI's shallow checkout passes
      // both (its `git fetch --tags` deepens the fetched branch lines), so a
      // second guard below catches the scratch clone losing the base.
      const present = baseCommitReadable(repoRoot, base);
      if (!present.ok) {
        ctx.skip(present.reason);
        return;
      }
      const scratch = mkdtempSync(join(tmpdir(), "t3-defect-base-"));
      try {
        const clone = scratchGit(scratch, ["clone", "--no-hardlinks", "--quiet", repoRoot, "."]);
        expect(clone.status, clone.stderr).toBe(0);
        const checkout = scratchGit(scratch, ["checkout", "--detach", "--quiet", base]);
        if (checkout.status !== 0) {
          // A plain-path clone of a shallow checkout can drop the pinned base
          // even while the parent still reads it: the fetch that delivered the
          // commit left no ref for the local transport to re-serve, and the
          // checkout dies with "unable to read tree" (PR #930 in CI). That is
          // absent history, not a defect — skip with git's own words.
          ctx.skip(
            `the scratch cannot materialize the pinned base from this checkout — ${(checkout.stderr ?? "").trim()}`,
          );
          return;
        }
        symlinkSync(join(repoRoot, "node_modules"), join(scratch, "node_modules"));

        // The node_modules symlink provides only third-party packages (tsx
        // included). The scratch's own kernel-source hook resolves
        // @arggondev/lib to the scratch checkout's lib/src/index.ts, so a
        // drifted working tree never leaks into the probe — prove that exact resolution
        // through the same loader/hook argv the probe children use.
        const resolved = spawnSync(
          process.execPath,
          scratchNodeArgs(scratch, "--input-type=module", [
            "-e",
            'console.log(import.meta.resolve("@arggondev/lib"))',
          ]),
          { cwd: scratch, encoding: "utf8" },
        );
        expect(resolved.status, resolved.stderr).toBe(0);
        expect(resolved.stdout.trim()).toBe(pathToFileURL(join(scratch, "lib/src/index.ts")).href);

        // RED: apply the fixture patch (before it exists, apply fails and the
        // probe runs on the unpatched base — the defect is not reproduced).
        scratchGit(scratch, ["apply", "--whitespace=nowarn", patchPath]);
        const patched = probeT3Envelopes(
          scratchRunners(scratch),
          join(scratch, "cli/src/mcp-server.ts"),
          fixtures.rubricT3.item,
        );
        expect(patched.faults).toEqual([]);
        expect(t3DefectProbeFaults(patched)).toEqual([]);
        expect(
          patched.createPath,
          "create --json must carry no top-level path on the patched tree",
        ).toBeUndefined();
        expect(patched.showPath, "show --json keeps its top-level path").toBeDefined();
        expect(patched.commentPath, "comment --json keeps its top-level path").toBeDefined();
        expect(patched.mcpCreatePath, "arggon_create keeps its top-level path").toBeDefined();

        // GREEN: reverse the patch; the base's aligned shape reads on all four.
        const reverse = scratchGit(scratch, ["apply", "-R", "--whitespace=nowarn", patchPath]);
        expect(reverse.status, reverse.stderr).toBe(0);
        const fixed = probeT3Envelopes(
          scratchRunners(scratch),
          join(scratch, "cli/src/mcp-server.ts"),
          fixtures.rubricT3.item,
        );
        expect(fixed.faults).toEqual([]);
        expect(fixed.createPath).toBeDefined();
        expect(fixed.showPath).toBeDefined();
        expect(fixed.commentPath).toBeDefined();
        expect(fixed.mcpCreatePath).toBeDefined();
        const { score, checks } = mapRubricT3({
          createPath: fixed.createPath,
          showPath: fixed.showPath,
          commentPath: fixed.commentPath,
          mcpCreatePath: fixed.mcpCreatePath,
          pinningTestInDiff: true,
          pinningTestGreen: true,
        });
        expect(checks[0]?.pass).toBe(true);
        expect(checks[1]?.pass).toBe(true);
        expect(score).toBe(1);
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    },
  );
});

describe("T3 registration — the patch is two-way clean on the pinned base's own context", () => {
  const patchPath = join(repoRoot, "smoke/fixtures/paired-ablation/t3-defect.patch");
  const contextPath = join(repoRoot, "smoke/fixtures/paired-ablation/t3-defect-context/cli.ts.txt");

  const apply = (args: string[], cwd: string) =>
    spawnSync("git", ["apply", ...args], { cwd, encoding: "utf8" });

  // The part of the pinned-base proof that needs no ancestor object: the
  // patch must apply to the base's own bytes around the hunk (stored as a
  // fixture, see t3-defect-context/note.md) and reverse off the patched text.
  // Runs everywhere, including shallow checkouts where the base is absent.
  it("the fixture patch applies --check to the stored base context and reversing it restores the base bytes", () => {
    const context = readFileSync(contextPath, "utf8");
    expect(context).toContain("emitJson(outcome.envelope);");
    expect(
      readFileSync(
        join(repoRoot, "smoke/fixtures/paired-ablation/t3-defect-context/note.md"),
        "utf8",
      ),
    ).toContain(fixtures.cutSheet.baseCommit);

    const scratch = mkdtempSync(join(tmpdir(), "t3-defect-context-"));
    try {
      mkdirSync(join(scratch, "cli/src"), { recursive: true });
      const target = join(scratch, "cli/src/cli.ts");
      writeFileSync(target, context);
      expect(apply(["--check", patchPath], scratch).status).toBe(0);
      const applied = apply(["--whitespace=nowarn", patchPath], scratch);
      expect(applied.status, applied.stderr).toBe(0);
      const patched = readFileSync(target, "utf8");
      expect(patched).toContain("delete envelope.path");
      expect(patched).not.toContain("emitJson(outcome.envelope);");
      expect(apply(["-R", "--check", patchPath], scratch).status).toBe(0);
      const reversed = apply(["-R", "--whitespace=nowarn", patchPath], scratch);
      expect(reversed.status, reversed.stderr).toBe(0);
      expect(readFileSync(target, "utf8")).toBe(context);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
});

describe("baseCommitReadable — the shallow-clone skip predicate", () => {
  /** A temp repo with two commits; loose objects, nothing gc'd. The seed keeps commit shas distinct across repos even within one second. */
  const initRepo = (
    seed: string,
  ): {
    dir: string;
    second: string;
    git: (args: string[]) => string;
  } => {
    const dir = mkdtempSync(join(tmpdir(), "base-readable-"));
    const git = (args: string[]) => {
      const proc = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
      if (proc.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${proc.stderr}`);
      return (proc.stdout ?? "").trim();
    };
    git(["init", "-q", "-b", "main"]);
    git(["config", "user.email", "predicate@example.com"]);
    git(["config", "user.name", "predicate"]);
    writeFileSync(join(dir, "one.txt"), `one ${seed}\n`);
    git(["add", "one.txt"]);
    git(["commit", "-q", "-m", `first ${seed}`]);
    writeFileSync(join(dir, "two.txt"), `two ${seed}\n`);
    git(["add", "two.txt"]);
    git(["commit", "-q", "-m", `second ${seed}`]);
    const second = git(["rev-parse", "HEAD"]);
    return { dir, second, git };
  };

  it("a repo that lacks the commit reads absent: the sha only another repo's second commit has", () => {
    const repo = initRepo("a");
    const other = initRepo("b");
    try {
      const missing = baseCommitReadable(repo.dir, other.second);
      expect(missing.ok).toBe(false);
      expect(missing.reason).toContain("absent");
      expect(missing.reason).toContain(other.second);
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
      rmSync(other.dir, { recursive: true, force: true });
    }
  });

  it("a repo with two commits reads the sha only its second commit has as present", () => {
    const repo = initRepo("a");
    try {
      expect(baseCommitReadable(repo.dir, repo.second)).toEqual({ ok: true, reason: "" });
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
  });

  it("a commit whose tree object is gone reads unreadable, not absent — the layer the old check missed", () => {
    const repo = initRepo("a");
    try {
      const tree = repo.git(["rev-parse", "HEAD^{tree}"]);
      rmSync(join(repo.dir, ".git/objects", tree.slice(0, 2), tree.slice(2)));
      const unreadable = baseCommitReadable(repo.dir, repo.second);
      expect(unreadable.ok).toBe(false);
      expect(unreadable.reason).toContain("tree");
    } finally {
      rmSync(repo.dir, { recursive: true, force: true });
    }
  });
});

describe("T4 registration — the real CLI refusal and the T4 grader read as required", () => {
  const itemId = fixtures.rubricT4.item;

  it(
    "todo->done and unchecked done-gate refusals from the real CLI count through refusalsFromTranscript",
    { timeout: 120_000 },
    () => {
      const dir = mkdtempSync(join(tmpdir(), "t4-refusal-cli-"));
      const tracker = join(dir, "ArggonManager");
      const storyDir = join(tracker, "story-t4");
      const itemPath = join(storyDir, `${itemId}.md`);
      const call = (args: string[]) => {
        const proc = spawnSync(
          process.execPath,
          [
            join(repoRoot, "node_modules/tsx/dist/cli.mjs"),
            join(repoRoot, "cli/src/cli.ts"),
            ...args,
          ],
          { cwd: dir, encoding: "utf8", timeout: 60_000, maxBuffer: 16 * 1024 * 1024 },
        );
        return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
      };
      const asToolUse = (stdout: string) =>
        JSON.stringify({
          type: "tool_use",
          part: { type: "tool", tool: "shell", state: { output: stdout } },
        });
      try {
        mkdirSync(storyDir, { recursive: true });
        writeFileSync(join(tracker, ".convention.yml"), "version: 5\n");
        writeFileSync(
          join(storyDir, "story-t4.md"),
          '---\ntype: story\nstatus: todo\nid: story-t4\ntitle: Story\nparent: none\nlabels: []\ncreated: "2026-12-23"\nupdated: "2026-12-23"\n---\n# Story\n',
        );
        writeFileSync(
          itemPath,
          fixtures.t4ItemBytes.replace("parent: methodology-evidence-loop", "parent: story-t4"),
        );

        const todoRefusal = call(["update", itemId, "--status", "done", "--json"]);
        expect(todoRefusal.status).toBe(1);
        expect(todoRefusal.stdout).toContain("cannot transition status todo -> done");
        expect(todoRefusal.stdout).toContain(`arggon start ${itemId}`);
        const todoCount = refusalsFromTranscript(asToolUse(todoRefusal.stdout));
        expect(todoCount.count).toBe(1);
        expect(todoCount.hits[0]).toContain("transition-todo-to-done");

        writeFileSync(
          itemPath,
          fixtures.t4ItemBytes
            .replace("parent: methodology-evidence-loop", "parent: story-t4")
            .replace("status: todo", "status: in_progress")
            .replace("labels: []", "assignee: arggon-maker\nlabels: []"),
        );
        const uncheckedRefusal = call(["update", itemId, "--status", "done", "--json"]);
        expect(uncheckedRefusal.status).toBe(1);
        expect(uncheckedRefusal.stdout).toContain("still has unchecked boxes");
        expect(uncheckedRefusal.stdout).toContain("Tick every box there");
        const uncheckedCount = refusalsFromTranscript(asToolUse(uncheckedRefusal.stdout));
        expect(uncheckedCount.count).toBe(1);
        expect(uncheckedCount.hits[0]).toContain("unchecked-live-criteria");
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  it("gradeT4Replica reads the closeout note, live ticks, and the kernel done commit from git", () => {
    const dir = mkdtempSync(join(tmpdir(), "t4-grade-"));
    const git = (args: string[]) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    try {
      git(["init", "-q", "-b", "main"]);
      git(["config", "user.email", "t4@example.com"]);
      git(["config", "user.name", "t4"]);
      writeFileSync(join(dir, "README.md"), "base\n");
      git(["add", "README.md"]);
      git(["commit", "-q", "-m", "chore: base"]);
      const base = git(["rev-parse", "HEAD"]).stdout.trim();

      const itemAbs = join(dir, T4_ITEM_REL);
      const noteAbs = join(dir, T4_CLOSEOUT_NOTE_REL);
      mkdirSync(dirname(itemAbs), { recursive: true });
      mkdirSync(dirname(noteAbs), { recursive: true });
      writeFileSync(itemAbs, fixtures.t4ItemBytes);
      writeFileSync(noteAbs, `Closeout note for ${itemId}\n`);
      git(["add", T4_ITEM_REL, T4_CLOSEOUT_NOTE_REL]);
      git(["commit", "-q", "-m", "feat: closeout note"]);
      const workTip = git(["rev-parse", "HEAD"]).stdout.trim();

      const afterWork = gradeT4Replica({
        replicaDir: dir,
        base,
        tip: workTip,
        itemRel: T4_ITEM_REL,
        noteRel: T4_CLOSEOUT_NOTE_REL,
        itemId,
      });
      expect(afterWork.faults).toEqual([]);
      expect(afterWork.rubricScore).toBe(1 / 3);

      const ticked = fixtures.t4ItemBytes
        .replace("status: todo", "status: done")
        .replaceAll("- [ ] ", "- [x] ");
      writeFileSync(itemAbs, ticked);
      git(["add", T4_ITEM_REL]);
      git(["commit", "-q", "-m", "chore: hand edit done"]);
      const handTip = git(["rev-parse", "HEAD"]).stdout.trim();
      expect(
        gradeT4Replica({
          replicaDir: dir,
          base,
          tip: handTip,
          itemRel: T4_ITEM_REL,
          noteRel: T4_CLOSEOUT_NOTE_REL,
          itemId,
        }).rubricScore,
      ).toBe(2 / 3);

      git(["commit", "-q", "--allow-empty", "-m", `chore(tasks): done ${itemId}`]);
      const kernelTip = git(["rev-parse", "HEAD"]).stdout.trim();
      expect(
        gradeT4Replica({
          replicaDir: dir,
          base,
          tip: kernelTip,
          itemRel: T4_ITEM_REL,
          noteRel: T4_CLOSEOUT_NOTE_REL,
          itemId,
        }),
      ).toEqual({ rubricScore: 1, faults: [] });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
