import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  gradeGates,
  probeT1Subjects,
  probeT3Envelopes,
  refusalsFromTranscript,
  vitestFailures,
} from "./ablation-graders.js";
import { mapRubricT1, mapRubricT3, t3DefectProbeFaults } from "./paired-ablation-core.js";
import { loadFixtures } from "./ablation-fixtures.js";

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
  const basePresent =
    spawnSync("git", ["cat-file", "-e", `${base}^{commit}`], { cwd: repoRoot }).status === 0;

  const scratchGit = (scratch: string, args: string[]) =>
    spawnSync("git", args, { cwd: scratch, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });

  const scratchRunners = (scratch: string) => {
    const spawnThrough = (extra: string[], cwd: string) => {
      const proc = spawnSync(
        process.execPath,
        [join(repoRoot, "node_modules/tsx/dist/cli.mjs"), ...extra],
        { cwd, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
      );
      return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
    };
    return {
      runCli: (args: string[], cwd: string) =>
        spawnThrough([join(scratch, "cli/src/cli.ts"), ...args], cwd),
      runMcp: (
        scriptPath: string,
        serverPath: string,
        cwd: string,
        type: string,
        title: string,
        parent: string,
      ) => spawnThrough([scriptPath, serverPath, cwd, type, title, parent], cwd),
    };
  };

  it(
    "the fixture patch reads red; reversed, the base's aligned shape reads green on all four envelopes",
    { timeout: 600_000 },
    (ctx) => {
      if (!basePresent) {
        // The pinned base is absent from a shallow clone: skip, never fail.
        ctx.skip();
        return;
      }
      // The scratch has no node_modules of its own; its tsx resolution runs
      // through the repo's. That shortcut is exact only while the pinned
      // base's non-test sources match the repo's — assert it before probing.
      const drifted = spawnSync(
        "git",
        ["diff", "--name-only", base, "HEAD", "--", "lib/src", "cli/src"],
        { cwd: repoRoot, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
      )
        .stdout.split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "" && !/\.test\.tsx?$/.test(line));
      expect(
        drifted,
        `non-test sources drifted since the pinned base (${drifted.join(", ")}) — the repo-node_modules shortcut is no longer exact; re-pin the probe`,
      ).toEqual([]);

      const scratch = mkdtempSync(join(tmpdir(), "t3-defect-base-"));
      try {
        const clone = scratchGit(scratch, ["clone", "--no-hardlinks", "--quiet", repoRoot, "."]);
        expect(clone.status, clone.stderr).toBe(0);
        const checkout = scratchGit(scratch, ["checkout", "--detach", "--quiet", base]);
        expect(checkout.status, checkout.stderr).toBe(0);
        symlinkSync(join(repoRoot, "node_modules"), join(scratch, "node_modules"));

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
