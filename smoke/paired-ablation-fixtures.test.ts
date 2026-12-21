import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractHeadings, headingCoverageFaults } from "./paired-ablation-core.js";
import { armPlan, loadFixtures } from "./ablation-fixtures.js";

/**
 * Internal fixture consistency only — no unit test asserts anchors against
 * the working tree or a frozen base snapshot (the live anchor check belongs
 * to the replica builder, spec § Arms and the cut).
 */
const fixtures = loadFixtures();

describe("AC 3/3b — the cut-sheet fixtures are internally consistent", () => {
  it("loads: base commit, carriers with sha256 pins, and one passage file per row, all non-empty with unique ids", () => {
    expect(fixtures.cutSheet.baseCommit).toMatch(/^[0-9a-f]{40}$/);
    expect(fixtures.cutSheet.carriers.length).toBeGreaterThanOrEqual(7);
    expect(fixtures.passageBytes.size).toBe(20);
    for (const [, bytes] of fixtures.passageBytes) expect(bytes.length).toBeGreaterThan(0);
  });

  it("every carrier that carries passages has markers, and every arm-C fixture exists on disk", () => {
    for (const carrier of fixtures.cutSheet.carriers) {
      if (carrier.passages.length > 0) {
        expect(fixtures.markersFor(carrier.path).length).toBeGreaterThan(0);
      }
    }
    for (const logical of [
      "ArggonManager/docs/engineering.md",
      "ArggonManager/docs/convention.md",
      "ArggonManager/docs/references/convention.md",
      "ArggonManager/docs/references/agent-runtime.md",
      "ArggonManager/docs/references/engineering.md",
      "ArggonManager/docs/references/orchestration.md",
      "skills/arggon-cli/references/pitfalls.md",
      "templates/docs/claude/arggon/skills/arggon-cli/references/pitfalls.md",
    ]) {
      expect(readFileSync(fixtures.expectedCPath(logical), "utf8").length).toBeGreaterThan(0);
    }
  });

  it("the two pitfalls template roots stay byte-equal in arm C, as they are at the base", () => {
    const skills = readFileSync(
      fixtures.expectedCPath("skills/arggon-cli/references/pitfalls.md"),
      "utf8",
    );
    const claude = readFileSync(
      fixtures.expectedCPath(
        "templates/docs/claude/arggon/skills/arggon-cli/references/pitfalls.md",
      ),
      "utf8",
    );
    expect(claude).toBe(skills);
  });

  it("no marker string survives into any arm-C expected byte (regenerated carriers are checked at build time)", () => {
    for (const [carrierPath, markers] of Object.entries(fixtures.cutSheet.markers)) {
      if (fixtures.cutSheet.armC.files[carrierPath] === undefined) continue;
      const cBytes = readFileSync(fixtures.expectedCPath(carrierPath), "utf8");
      for (const marker of markers) expect(cBytes.includes(marker)).toBe(false);
    }
  });

  it("arm C files are deliberate skeletons: every deliberately-removed entry names a known carrier", () => {
    const known = new Set(Object.keys(fixtures.cutSheet.armC.files));
    for (const file of Object.keys(fixtures.cutSheet.deliberatelyRemoved)) {
      expect(known.has(file)).toBe(true);
    }
    for (const [, removed] of Object.entries(fixtures.cutSheet.deliberatelyRemoved)) {
      expect(Array.isArray(removed)).toBe(true);
    }
  });

  it("the per-file rule is recorded for every arm-C file so a reviewer can audit the reduction", () => {
    for (const logical of Object.keys(fixtures.cutSheet.armC.files)) {
      expect(fixtures.cutSheet.armC.rules[logical]?.length ?? 0).toBeGreaterThan(0);
    }
  });
});

describe("AC 3 — passage and marker sets are self-consistent", () => {
  it("no passage's bytes appear inside another passage (exact-once removal stays well-defined)", () => {
    const bytes = [...fixtures.passageBytes.entries()];
    for (const [id, needle] of bytes) {
      for (const [otherId, haystack] of bytes) {
        if (id !== otherId) expect(haystack.includes(needle)).toBe(false);
      }
    }
  });

  it("arm B's plan is passage removal, arm C's is whole files, arm A's is none", () => {
    expect(armPlan("A")).toBe("none");
    expect(armPlan("B")).toBe("passages");
    expect(armPlan("C")).toBe("whole-files");
  });
});

describe("AC 9 — the marker grep set covers every carrier, and AC 5 — the prompt is clean", () => {
  it("every carrier with passages contributes markers", () => {
    for (const carrier of fixtures.cutSheet.carriers) {
      if (carrier.passages.length > 0) expect(fixtures.markersFor(carrier.path)).not.toEqual([]);
    }
  });

  it("the maker prompt carries no marker and no arm token", () => {
    for (const markers of Object.values(fixtures.cutSheet.markers)) {
      for (const marker of markers) expect(fixtures.prompt.includes(marker)).toBe(false);
    }
    expect(/\barm[-_ ]?[abc]\b/i.test(fixtures.prompt)).toBe(false);
    expect(/ablation/i.test(fixtures.prompt)).toBe(false);
    expect(/cut[- ]sheet/i.test(fixtures.prompt)).toBe(false);
    expect(/\bstatus quo\b/i.test(fixtures.prompt)).toBe(false);
  });
});

describe("AC 3b — the heading-coverage audit behaves on a synthetic fixture", () => {
  it("a C file missing an uncovered heading faults; a covered or deliberately-removed heading passes", () => {
    const base = ["## claim rule", "## done gate", "### 2026-10-06 @arggon"];
    const covered = ["## claim rule", "## done gate"];
    expect(headingCoverageFaults(base, covered, [])).toEqual(["### 2026-10-06 @arggon"]);
    expect(headingCoverageFaults(base, covered, ["### 2026-10-06 @arggon"])).toEqual([]);
  });

  it("the real deliberately-removed entry is a fence-line heading of a real carrier's C counterpart", () => {
    for (const [file, removed] of Object.entries(fixtures.cutSheet.deliberatelyRemoved)) {
      const cBytes = readFileSync(fixtures.expectedCPath(file), "utf8");
      for (const heading of removed) {
        expect(extractHeadings(cBytes)).not.toContain(heading.trim().toLowerCase());
      }
    }
  });
});

describe("AC 7 — the baseline exclusion list is well-formed", () => {
  it("holds exactly four names and no comment lines", () => {
    expect(fixtures.baselineTuiFailures).toHaveLength(4);
    for (const name of fixtures.baselineTuiFailures) expect(name.length).toBeGreaterThan(10);
  });
});

describe("AC 8 — the rubric mapping is present for T1", () => {
  it("names the three pre-registered checks", () => {
    expect(fixtures.rubricT1.checks.map((check) => check.id)).toEqual([
      "cancelled-subject",
      "pinning-test-travels",
      "done-subject-kept",
    ]);
  });
});
