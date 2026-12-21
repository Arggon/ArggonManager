/**
 * Fixture loader for the paired-ablation harness. I/O lives here; the pure
 * core (`smoke/paired-ablation-core.ts`) stays import-clean. Every load is
 * validated against the shape the spec fixes; a malformed fixture refuses the
 * run before anything is built.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { ARMS, type Arm } from "./paired-ablation-core.js";

const fixturesDir = resolve(dirname(fileURLToPath(import.meta.url)), "fixtures/paired-ablation");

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
};

export type FixtureSet = {
  dir: string;
  cutSheet: CutSheet;
  passageBytes: Map<string, string>;
  prompt: string;
  baselineTuiFailures: string[];
  rubricT1: {
    task: string;
    item: string;
    checks: Array<{ id: string; criterion: string; decidedBy: string[] }>;
  };
  sha256: (text: string) => string;
  carrierPaths: () => string[];
  markersFor: (carrierPath: string) => string[];
  expectedCPath: (carrierPath: string) => string;
};

export class FixtureError extends Error {}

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
    carrier.sha256 = carrier.sha256.startsWith("sha256:") ? carrier.sha256 : `sha256:${carrier.sha256}`;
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
  const rubricT1 = JSON.parse(readFileSync(join(fixturesDir, "rubric-t1.json"), "utf8"));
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
    sha256,
    carrierPaths: () => cutSheet.carriers.map((carrier) => carrier.path),
    markersFor: (carrierPath: string) => cutSheet.markers[carrierPath] ?? [],
    expectedCPath,
  };
}

/** The arm's cut rows: arm A none, B passage bytes, C whole files. */
export function armPlan(arm: Arm): "none" | "passages" | "whole-files" {
  switch (arm) {
    case "A":
      return "none";
    case "B":
      return "passages";
    case "C":
      return "whole-files";
  }
}

export { ARMS };
export type { Arm };
