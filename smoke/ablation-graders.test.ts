import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  gradeGates,
  probeT1Subjects,
  refusalsFromTranscript,
  vitestFailures,
} from "./ablation-graders.js";
import { mapRubricT1 } from "./paired-ablation-core.js";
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
