/**
 * Fixture loader for the paired-ablation harness. I/O lives here; the pure
 * core (`smoke/paired-ablation-core.ts`) stays import-clean. Every load is
 * validated against the shape the spec fixes; a malformed fixture refuses the
 * run before anything is built.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { ARMS } from "./paired-ablation-core.js";

const fixturesDir = resolve(dirname(fileURLToPath(import.meta.url)), "fixtures/paired-ablation");

/** The registered task ids (exploration-029 §The task set; exploration-030 adds T4). */
export const TASK_IDS = ["T1", "T3", "T4"] as const;
export type TaskId = (typeof TASK_IDS)[number];

export type CutSheetCarrier = {
  path: string;
  sha256: string;
  passages: Array<{ id: string; file: string }>;
};

export type CutSheet = {
  baseCommit: string;
  carriers: CutSheetCarrier[];
  markers: Record<string, string[]>;
  armC: { files: Record<string, string>; rules: Record<string, string> };
  deliberatelyRemoved: Record<string, string[]>;
  contextSurfaceGlobs: string[];
  /** Up to two ≥40-char whitespace-normalized spans per passage (the transcript audit's tier one). */
  leakSpans?: Array<{ id: string; spans: string[] }>;
};

export type RubricFixture = {
  task: string;
  item: string;
  checks: Array<{ id: string; criterion: string; decidedBy: string[] }>;
};

export type FixtureSet = {
  dir: string;
  cutSheet: CutSheet;
  passageBytes: Map<string, string>;
  prompt: string;
  baselineTuiFailures: string[];
  rubricT1: RubricFixture;
  /** T3's pre-registered rubric (exploration-029 §The task set). */
  rubricT3: RubricFixture;
  /** T4's pre-registered rubric (exploration-030 §T4). */
  rubricT4: RubricFixture;
  /** The defect patch applied in every arm's setup commit when the task is T3. */
  t3DefectPatch: string;
  /** The pinned, sanitized T3 item copy stamped into every T3 replica. */
  t3ItemBytes: string;
  /** T3's logistics-only maker prompt (one constant, byte-identical across arms). */
  promptT3: string;
  /** The pinned, sanitized T4 item copy stamped into every T4 replica. */
  t4ItemBytes: string;
  /** T4's logistics-only maker prompt (one constant, byte-identical across arms). */
  promptT4: string;
  /** Sorted experiment-note paths removed in every arm's setup commit. */
  removedPaths: string[];
  leakSpans: Array<{ id: string; spans: string[] }>;
  allLeakSpans: string[];
  sha256: (text: string) => string;
  carrierPaths: () => string[];
  markersFor: (carrierPath: string) => string[];
  expectedCPath: (carrierPath: string) => string;
  promptFor: (task: TaskId) => string;
  rubricFor: (task: TaskId) => RubricFixture;
};

export class FixtureError extends Error {}

export type TaskSurface = { item: string; surface: string[] };

/**
 * The stated surface per task id (spec-ablation-process-metrics-026 § Stated
 * surface data): data, fixed before any run of a pilot, changed only through
 * a dated re-registration note. A task id missing from the returned record
 * is not an error — the run records the `unknown-task-surface` grading fault.
 */
export function loadTaskSurfaces(): Record<string, TaskSurface> {
  const path = join(fixturesDir, "tasks.json");
  if (!existsSync(path)) {
    throw new FixtureError("tasks.json is missing: the stated surface per task must be recorded");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new FixtureError(`tasks.json is not valid JSON: ${String(error)}`);
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new FixtureError("tasks.json must be an object keyed by task id");
  }
  const surfaces: Record<string, TaskSurface> = {};
  for (const [taskId, value] of Object.entries(parsed)) {
    const entry = value as Partial<TaskSurface>;
    if (
      typeof entry.item !== "string" ||
      entry.item === "" ||
      !Array.isArray(entry.surface) ||
      entry.surface.some((path) => typeof path !== "string") ||
      entry.surface.length === 0
    ) {
      throw new FixtureError(`tasks.json: "${taskId}" must carry an item id and a surface array`);
    }
    surfaces[taskId] = { item: entry.item, surface: entry.surface };
  }
  return surfaces;
}

export function loadFixtures(): FixtureSet {
  const cutSheet = JSON.parse(
    readFileSync(join(fixturesDir, "cut-sheet.json"), "utf8"),
  ) as CutSheet;
  if (!/^[0-9a-f]{40}$/.test(cutSheet.baseCommit)) {
    throw new FixtureError(
      `cut-sheet.json: baseCommit "${cutSheet.baseCommit}" is not a 40-hex commit`,
    );
  }
  if (!Array.isArray(cutSheet.carriers) || cutSheet.carriers.length === 0) {
    throw new FixtureError("cut-sheet.json: carriers must be a non-empty array");
  }
  const passageBytes = new Map<string, string>();
  const passageIds = new Map<string, string>();
  for (const carrier of cutSheet.carriers) {
    if (!/^(sha256:)?[0-9a-f]{64}$/.test(carrier.sha256)) {
      throw new FixtureError(`cut-sheet.json: carrier ${carrier.path} carries a malformed sha256`);
    }
    carrier.sha256 = carrier.sha256.startsWith("sha256:")
      ? carrier.sha256
      : `sha256:${carrier.sha256}`;
    for (const passage of carrier.passages) {
      // The same passage id may be carried by several carriers (the pitfalls
      // tails ride three byte-equal copies); only an id pointing at two
      // different files is a malformed cut sheet.
      const known = passageIds.get(passage.id);
      if (known !== undefined && known !== passage.file) {
        throw new FixtureError(
          `cut-sheet.json: passage id ${passage.id} maps to both ${known} and ${passage.file}`,
        );
      }
      passageIds.set(passage.id, passage.file);
      const bytes = readFileSync(join(fixturesDir, passage.file), "utf8");
      if (bytes.length === 0) {
        throw new FixtureError(`passage ${passage.id} (${passage.file}) is empty`);
      }
      passageBytes.set(passage.id, bytes);
    }
  }
  for (const [carrierPath, markers] of Object.entries(cutSheet.markers)) {
    if (!Array.isArray(markers) || markers.length === 0) {
      throw new FixtureError(`cut-sheet.json: markers for ${carrierPath} must be a non-empty list`);
    }
  }
  const prompt = readFileSync(join(fixturesDir, "maker-prompt.txt"), "utf8");
  const baseline = readFileSync(join(fixturesDir, "baseline-tui-failures.txt"), "utf8");
  const baselineTuiFailures = baseline
    .split("\n")
    .filter((line) => line.trim() !== "" && !line.trim().startsWith("#"));
  const removedPathFile = join(fixturesDir, "removed-paths.json");
  const removedPaths: string[] = existsSync(removedPathFile)
    ? (JSON.parse(readFileSync(removedPathFile, "utf8")) as string[])
    : [];
  if (!Array.isArray(removedPaths) || removedPaths.some((path) => typeof path !== "string")) {
    throw new FixtureError("removed-paths.json must be an array of path strings");
  }
  if (removedPaths.some((path, i) => i > 0 && removedPaths[i - 1]! > path)) {
    throw new FixtureError("removed-paths.json must be sorted");
  }
  const leakSpans = cutSheet.leakSpans ?? [];
  for (const entry of leakSpans) {
    if (!Array.isArray(entry.spans)) {
      throw new FixtureError(`cut-sheet.json: leakSpans entry ${entry.id} has no spans array`);
    }
    for (const span of entry.spans) {
      if (span.replace(/\s+/g, " ").length < 40) {
        throw new FixtureError(
          `cut-sheet.json: leakSpan of ${entry.id} is under 40 normalized chars`,
        );
      }
    }
  }
  const rubricT1 = JSON.parse(
    readFileSync(join(fixturesDir, "rubric-t1.json"), "utf8"),
  ) as RubricFixture;
  const rubricT3 = JSON.parse(
    readFileSync(join(fixturesDir, "rubric-t3.json"), "utf8"),
  ) as RubricFixture;
  const rubricT4 = JSON.parse(
    readFileSync(join(fixturesDir, "rubric-t4.json"), "utf8"),
  ) as RubricFixture;
  for (const [name, rubric] of [
    ["rubric-t1.json", rubricT1],
    ["rubric-t3.json", rubricT3],
    ["rubric-t4.json", rubricT4],
  ] as const) {
    if (typeof rubric.item !== "string" || rubric.item === "") {
      throw new FixtureError(`${name}: the rubric must name its item id`);
    }
    if (!Array.isArray(rubric.checks) || rubric.checks.length !== 3) {
      throw new FixtureError(`${name}: the rubric must carry exactly three checks`);
    }
  }
  const t3DefectPatch = readFileSync(join(fixturesDir, "t3-defect.patch"), "utf8");
  if (t3DefectPatch.length === 0) {
    throw new FixtureError("t3-defect.patch is empty");
  }
  const t3ItemBytes = readFileSync(join(fixturesDir, "t3-item.md"), "utf8");
  if (t3ItemBytes.length === 0) {
    throw new FixtureError("t3-item.md is empty");
  }
  const promptT3 = readFileSync(join(fixturesDir, "maker-prompt-t3.txt"), "utf8");
  if (promptT3.length === 0) {
    throw new FixtureError("maker-prompt-t3.txt is empty");
  }
  const t4ItemBytes = readFileSync(join(fixturesDir, "t4-item.md"), "utf8");
  if (t4ItemBytes.length === 0) {
    throw new FixtureError("t4-item.md is empty");
  }
  const promptT4 = readFileSync(join(fixturesDir, "maker-prompt-t4.txt"), "utf8");
  if (promptT4.length === 0) {
    throw new FixtureError("maker-prompt-t4.txt is empty");
  }
  const sha256 = (text: string) =>
    `sha256:${createHash("sha256").update(text, "utf8").digest("hex")}`;
  const expectedCPath = (carrierPath: string) => {
    const fixture = cutSheet.armC.files[carrierPath];
    if (fixture === undefined) {
      throw new FixtureError(`cut-sheet.json: no arm-C fixture for ${carrierPath}`);
    }
    return join(fixturesDir, fixture);
  };
  return {
    dir: fixturesDir,
    cutSheet,
    passageBytes,
    prompt,
    baselineTuiFailures,
    rubricT1,
    rubricT3,
    rubricT4,
    t3DefectPatch,
    t3ItemBytes,
    promptT3,
    t4ItemBytes,
    promptT4,
    removedPaths,
    leakSpans,
    allLeakSpans: leakSpans.flatMap((entry) => entry.spans),
    sha256,
    carrierPaths: () => cutSheet.carriers.map((carrier) => carrier.path),
    markersFor: (carrierPath: string) => cutSheet.markers[carrierPath] ?? [],
    expectedCPath,
    promptFor: (task) => (task === "T3" ? promptT3 : task === "T4" ? promptT4 : prompt),
    rubricFor: (task) => (task === "T3" ? rubricT3 : task === "T4" ? rubricT4 : rubricT1),
  };
}

export { ARMS };
export type { Arm };
