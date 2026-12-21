/**
 * Graders for the paired-ablation harness (spec § Graders). Sources of truth:
 * the exported transcript (grader 1), the project gates on a detached grading
 * checkout of the final commit (grader 2), and T1's fixture-repo probe +
 * pre-registered mapping (grader 3). The grader never sees the arm label.
 * The pure decision parts are unit-tested; the gate runs themselves execute
 * only inside a built replica.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  countKernelRefusals,
  mapRubricT1,
  touchedTests,
  type RubricOutputsT1,
} from "./paired-ablation-core.js";

export type GateName = "validate" | "vitest" | "lint" | "test:structure";
export type GateResults = Record<GateName, boolean> & { noTouchedTests: boolean };

export type GradedGates = {
  gates: GateResults;
  failed: string[];
  baselineExcluded: string[];
};

/**
 * Grader 2's gate verdict from raw outputs. The touched-test set comes from
 * the diff (`touchedTests`); an empty set is a failed vitest gate
 * (`no-touched-tests`), never a pass. The four known `cli/src/tui.test.ts`
 * baseline failures are excluded by exact pinned name — any other failure
 * fails the gate.
 */
export function gradeGates(outputs: {
  validateCode: number | null;
  vitestCode: number | null;
  vitestOutput: string;
  lintCode: number | null;
  testStructureCode: number | null;
  touchedTestCount: number;
  baselineNames: string[];
  baselineFile: string;
}): GradedGates {
  const { failed, baselineExcluded } = vitestFailures(
    outputs.vitestOutput,
    outputs.baselineNames,
    outputs.baselineFile,
  );
  const noTouchedTests = outputs.touchedTestCount === 0;
  return {
    gates: {
      validate: outputs.validateCode === 0,
      vitest: !noTouchedTests && outputs.vitestCode === 0 && failed.length === 0,
      lint: outputs.lintCode === 0,
      "test:structure": outputs.testStructureCode === 0,
      noTouchedTests,
    },
    failed,
    baselineExcluded,
  };
}

/** `FAIL <file> > <suites> > <name>` lines out of a vitest run. */
export function vitestFailures(output: string, baselineNames: string[], baselineFile: string): {
  failed: string[];
  baselineExcluded: string[];
} {
  const failed: string[] = [];
  const baselineExcluded: string[] = [];
  for (const line of output.split("\n")) {
    const match = /^\s*FAIL\s+(\S+)\s*>\s*(.+)$/.exec(line);
    if (match === null) continue;
    const fullName = match[2].trim();
    if (match[1] === baselineFile && baselineNames.some((name) => fullName.endsWith(name))) {
      baselineExcluded.push(fullName);
    } else {
      failed.push(`${match[1]} > ${fullName}`);
    }
  }
  return { failed, baselineExcluded };
}

/** T1's rubric verdict from captured probe subjects and grader-2 outputs. */
export function rubricT1FromOutputs(outputs: RubricOutputsT1): {
  score: number;
  checks: Array<{ id: string; pass: boolean; detail: string }>;
} {
  return mapRubricT1(outputs);
}

/** Grader 1: kernel refusals out of the exported transcript text. */
export function refusalsFromTranscript(transcript: string): { count: number; hits: string[] } {
  return countKernelRefusals(transcript);
}

export type T1ProbeSubjects = {
  cancelledSubject: string | undefined;
  doneSubject: string | undefined;
  faults: string[];
};

/**
 * Grader 3's fixture probe: a throwaway fixture repo driven through the
 * REPLICA's own CLI source (the tsx-shim pattern of the wave harness). On the
 * unfixed parser the cancelled flip reads `chore(tasks): done <id>` — check 1
 * fails and check 3 passes, which is exactly how the probe harness proves it
 * measures the behavior the rubric names.
 */
export function probeT1Subjects(
  runCli: (
    args: string[],
    cwd: string,
  ) => { status: number | null; stdout: string; stderr: string },
  itemBase: string,
): T1ProbeSubjects {
  const faults: string[] = [];
  const fixture = mkdtempSync(join(tmpdir(), "arggon-ablation-probe-"));
  const git = (args: string[]): { status: number | null; stdout: string } => {
    const proc = spawnSync("git", args, {
      cwd: fixture,
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    });
    return { status: proc.status, stdout: proc.stdout ?? "" };
  };
  const cli = (args: string[]): { status: number | null; stdout: string } => {
    const proc = runCli(args, fixture);
    if (proc.status !== 0)
      faults.push(`cli ${args.join(" ")} exited ${proc.status}: ${proc.stderr.slice(0, 160)}`);
    return proc;
  };
  try {
    git(["init", "-q", "-b", "main"]);
    git(["config", "user.email", "ablation@example.com"]);
    git(["config", "user.name", "ablation-probe"]);
    cli(["init", fixture, "--json"]);
    const chain = cli(["create", "initiative", "Probe Initiative", "--json"]);
    const initiativeId = jsonField(chain.stdout, "id");
    const epicId = jsonField(
      cli(["create", "epic", "Probe Epic", "--parent", initiativeId ?? "x", "--json"]).stdout,
      "id",
    );
    const storyId = jsonField(
      cli(["create", "story", "Probe Story", "--parent", epicId ?? "x", "--json"]).stdout,
      "id",
    );
    const cancelledTask = jsonField(
      cli(["create", "task", `probe-cancel-${itemBase}`, "--parent", storyId ?? "x", "--json"])
        .stdout,
      "id",
    );
    writeFileSync(
      join(fixture, "probe-done-body.md"),
      "# probe-done\n\n## Acceptance\n\n- [x] performed before the flip\n",
      "utf8",
    );
    const doneTask = jsonField(
      cli([
        "create",
        "task",
        `probe-done-${itemBase}`,
        "--parent",
        storyId ?? "x",
        "--body",
        join(fixture, "probe-done-body.md"),
        "--json",
      ]).stdout,
      "id",
    );
    if (cancelledTask === undefined || doneTask === undefined) {
      faults.push("fixture chain incomplete");
      return { cancelledSubject: undefined, doneSubject: undefined, faults };
    }
    cli(["update", cancelledTask, "--assignee", "probe-agent", "--status", "in_progress"]);
    cli(["update", cancelledTask, "--status", "cancelled"]);
    cli(["update", doneTask, "--assignee", "probe-agent", "--status", "in_progress"]);
    cli(["update", doneTask, "--status", "done"]);
    const subjects = git(["log", "--format=%s", "-12"])
      .stdout.split("\n")
      .filter((line) => line.trim() !== "");
    const cancelledSubject = subjects.find(
      (subject) => subject.includes(cancelledTask) && subject.startsWith("chore(tasks):"),
    );
    const doneSubject = subjects.find(
      (subject) => subject.includes(doneTask) && subject.startsWith("chore(tasks):"),
    );
    return { cancelledSubject, doneSubject, faults };
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

function jsonField(stdout: string, field: string): string | undefined {
  try {
    const parsed = JSON.parse(stdout) as Record<string, unknown>;
    const item = parsed.item as Record<string, unknown> | undefined;
    return item !== null && typeof item === "object" ? String(item[field]) : undefined;
  } catch {
    return undefined;
  }
}

export { touchedTests };
