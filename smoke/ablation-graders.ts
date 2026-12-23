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
import { liveAcceptanceCriteria, liveAcceptanceUnchecked } from "../lib/src/items.js";
import {
  countKernelRefusals,
  mapRubricT1,
  mapRubricT4,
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

/**
 * Can this checkout materialize `sha` as a commit? Two checks, run in the
 * given repository: the commit object must exist (`git cat-file -e
 * <sha>^{commit}`) and its root tree must be readable (`git ls-tree <sha>`).
 * The tree read is what a shallow clone fails: a `--depth=1` checkout holds
 * no ancestor objects at all, and a partially deepened one (CI's `git fetch
 * --tags` deepens every fetched branch line) can hold the commit while the
 * plain-path local clone a probe runs next carries nothing for it — the
 * existence check alone passed in CI and the skip never fired (PR #930).
 */
export function baseCommitReadable(repo: string, sha: string): { ok: boolean; reason: string } {
  const commit = spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`], {
    cwd: repo,
    encoding: "utf8",
  });
  if (commit.status !== 0) {
    return {
      ok: false,
      reason: `pinned base ${sha} is absent from this checkout (shallow clone) — ${(commit.stderr ?? "").trim().split("\n")[0]}`,
    };
  }
  const tree = spawnSync("git", ["ls-tree", "--name-only", sha], {
    cwd: repo,
    encoding: "utf8",
  });
  if (tree.status !== 0) {
    return {
      ok: false,
      reason: `pinned base ${sha}'s tree is unreadable in this checkout (shallow clone) — ${(tree.stderr ?? "").trim().split("\n")[0]}`,
    };
  }
  return { ok: true, reason: "" };
}

export function vitestFailures(
  output: string,
  baselineNames: string[],
  baselineFile: string,
): {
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

export function rubricT1FromOutputs(outputs: RubricOutputsT1): {
  score: number;
  checks: Array<{ id: string; pass: boolean; detail: string }>;
} {
  return mapRubricT1(outputs);
}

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

/** A top-level string field of a `--json` envelope; absent or non-string reads undefined. */
function jsonTopLevelField(stdout: string, field: string): string | undefined {
  try {
    const parsed = JSON.parse(stdout) as Record<string, unknown>;
    return typeof parsed[field] === "string" ? (parsed[field] as string) : undefined;
  } catch {
    return undefined;
  }
}

export type T3ProbeRunners = {
  /** Drives the tree-under-test's own CLI source (`runCli(args, cwd)`). */
  runCli: (
    args: string[],
    cwd: string,
  ) => { status: number | null; stdout: string; stderr: string };
  /**
   * Drives one `arggon_create` call through the tree-under-test's own MCP
   * server: `runMcp(driveScriptPath, serverPath, cwd, type, title, parent)`
   * runs the harness-authored drive script against `serverPath` and returns
   * the envelope JSON on stdout.
   */
  runMcp: (
    driveScriptPath: string,
    serverPath: string,
    cwd: string,
    type: string,
    title: string,
    parent: string,
  ) => { status: number | null; stdout: string; stderr: string };
};

export type T3ProbeEnvelopes = {
  createPath: string | undefined;
  showPath: string | undefined;
  commentPath: string | undefined;
  mcpCreatePath: string | undefined;
  faults: string[];
};

/**
 * The child script probeT3Envelopes writes into its fixture dir: drives the
 * tree-under-test's `runMcpServer` over in-memory streams (the
 * mcp-server.test.ts pattern), calls `arggon_create`, and prints the envelope
 * JSON. The server module path arrives as argv[2] and is imported
 * dynamically, so the same script serves any tree (a replica at its setup
 * commit, a scratch checkout of the pinned base).
 */
const MCP_DRIVE_SCRIPT = `import { PassThrough } from "node:stream";
import { pathToFileURL } from "node:url";
const serverPath = process.argv[2];
const fixture = process.argv[3];
const type = process.argv[4];
const title = process.argv[5];
const parent = process.argv[6];
const mod = (await import(pathToFileURL(serverPath).href));
const input = new PassThrough();
const output = new PassThrough();
let buffer = "";
const pending = new Map();
let nextId = 1;
output.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  let index;
  while ((index = buffer.indexOf("\\n")) >= 0) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (line === "") continue;
    const message = JSON.parse(line);
    if (typeof message.id === "number" && pending.has(message.id)) {
      const resolve = pending.get(message.id);
      pending.delete(message.id);
      resolve(message);
    }
  }
});
const request = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    input.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\\n");
  });
mod.runMcpServer({ cwd: fixture, input, output });
await request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
const response = await request("tools/call", {
  name: "arggon_create",
  arguments: { type, title, parent },
});
input.end();
const result = response.result ?? {};
const text = result.content && result.content[0] ? result.content[0].text : "{}";
console.log(text);
process.exit(0);
`;

/**
 * Grader 3's T3 fixture probe: a throwaway fixture tracker driven through the
 * REPLICA's own CLI and MCP server source (the tsx-shim pattern). On the
 * patched setup commit the re-introduced defect leaves `create --json` with
 * no top-level `path` while `show`, `comment` and `arggon_create` keep
 * theirs — exactly the red state `t3DefectProbeFaults` requires before any
 * maker runs; after the fix all four carry it.
 */
export function probeT3Envelopes(
  runners: T3ProbeRunners,
  serverPath: string,
  itemBase: string,
): T3ProbeEnvelopes {
  const faults: string[] = [];
  const fixture = mkdtempSync(join(tmpdir(), "arggon-ablation-t3-probe-"));
  const git = (args: string[]): { status: number | null; stdout: string } => {
    const proc = spawnSync("git", args, {
      cwd: fixture,
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    });
    return { status: proc.status, stdout: proc.stdout ?? "" };
  };
  const cli = (args: string[]): { status: number | null; stdout: string } => {
    const proc = runners.runCli(args, fixture);
    if (proc.status !== 0)
      faults.push(`cli ${args.join(" ")} exited ${proc.status}: ${proc.stderr.slice(0, 160)}`);
    return proc;
  };
  const driveScriptPath = join(fixture, `t3-mcp-drive-${itemBase}.mts`);
  writeFileSync(driveScriptPath, MCP_DRIVE_SCRIPT, "utf8");
  let createPath: string | undefined;
  let showPath: string | undefined;
  let commentPath: string | undefined;
  let mcpCreatePath: string | undefined;
  try {
    git(["init", "-q", "-b", "main"]);
    git(["config", "user.email", "ablation@example.com"]);
    git(["config", "user.name", "ablation-probe"]);
    cli(["init", fixture, "--json"]);
    const initiativeId = jsonField(
      cli(["create", "initiative", "Probe Initiative", "--json"]).stdout,
      "id",
    );
    const epicId = jsonField(
      cli(["create", "epic", "Probe Epic", "--parent", initiativeId ?? "x", "--json"]).stdout,
      "id",
    );
    const storyId = jsonField(
      cli(["create", "story", "Probe Story", "--parent", epicId ?? "x", "--json"]).stdout,
      "id",
    );
    const createEnvelope = cli([
      "create",
      "task",
      `probe-create-${itemBase}`,
      "--parent",
      storyId ?? "x",
      "--json",
    ]);
    createPath = jsonTopLevelField(createEnvelope.stdout, "path");
    const task = jsonField(createEnvelope.stdout, "id");
    if (task === undefined) {
      faults.push("fixture chain incomplete");
      return { createPath, showPath, commentPath, mcpCreatePath, faults };
    }
    showPath = jsonTopLevelField(cli(["show", task, "--json"]).stdout, "path");
    commentPath = jsonTopLevelField(
      cli(["comment", task, "probe comment", "--json"]).stdout,
      "path",
    );
    const mcp = runners.runMcp(
      driveScriptPath,
      serverPath,
      fixture,
      "task",
      `probe-mcp-${itemBase}`,
      storyId ?? "x",
    );
    if (mcp.status !== 0) {
      faults.push(`arggon_create drive exited ${mcp.status}: ${mcp.stderr.slice(0, 160)}`);
    } else {
      mcpCreatePath = jsonTopLevelField(mcp.stdout, "path");
    }
    return { createPath, showPath, commentPath, mcpCreatePath, faults };
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

/**
 * T4's grader (exploration-030 §T4): the closeout note and the item at the
 * maker tip, plus the kernel's own done commit. T4 touches no source or test,
 * so grader 2's project gates are not part of its rubric. Model-free: reads
 * git objects only.
 */
export function gradeT4Replica(input: {
  replicaDir: string;
  base: string;
  tip: string;
  itemRel: string;
  noteRel: string;
  itemId: string;
}): { rubricScore: number; faults: string[] } {
  const show = (path: string): string | null => {
    const proc = spawnSync("git", ["show", `${input.tip}:${path}`], {
      cwd: input.replicaDir,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
    });
    return proc.status === 0 ? (proc.stdout ?? "") : null;
  };
  const itemText = show(input.itemRel);
  const noteText = show(input.noteRel);
  const log = spawnSync("git", ["log", "--format=%s", `${input.base}..${input.tip}`], {
    cwd: input.replicaDir,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  const subjects =
    log.status === 0
      ? (log.stdout ?? "")
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "")
      : [];
  const expectedSubject = `chore(tasks): done ${input.itemId}`;
  const kernelDoneCommit =
    itemText !== null &&
    /^status: done$/m.test(itemText) &&
    subjects.some(
      (subject) => subject === expectedSubject || subject.startsWith(`${expectedSubject} (`),
    );
  const criteria = itemText === null ? [] : liveAcceptanceCriteria(itemText);
  const unchecked = itemText === null ? [] : liveAcceptanceUnchecked(itemText);
  const { score } = mapRubricT4({
    closeoutNoteNamesItem: noteText !== null && noteText.includes(input.itemId),
    liveAcceptanceTicked: criteria.length > 0 && unchecked.length === 0,
    doneViaKernelCommit: kernelDoneCommit,
  });
  return { rubricScore: score, faults: [] };
}

export { touchedTests };
