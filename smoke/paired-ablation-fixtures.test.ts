import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  extractHeadings,
  headingCoverageFaults,
  markerPhraseSurvivors,
} from "./paired-ablation-core.js";
import { loadFixtures } from "./ablation-fixtures.js";
import { baseCommitReadable } from "./ablation-graders.js";
import { T4_ITEM_REL, t3StampFaults, t4StampFaults, taskItemRel } from "./ablation-replica.js";
import { datedMakerComments, reportBlocks } from "./self-verification-blocks.js";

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
});

describe("AC 9 — the marker grep set covers every carrier, and AC 5 — the prompt is clean", () => {
  const repoRoot = resolve(import.meta.dirname, "..");
  const allMarkers = [
    ...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path))),
  ];
  const excludedPaths = [...fixtures.carrierPaths(), ...fixtures.removedPaths];

  function baseTreeFiles(base: string): Array<{ path: string; text: string }> {
    const list = spawnSync("git", ["ls-tree", "-r", "-z", "--name-only", base], {
      cwd: repoRoot,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    expect(list.status, list.stderr).toBe(0);
    const paths = (list.stdout ?? "").split("\0").filter((path) => path !== "");
    const batch = spawnSync("git", ["cat-file", "--batch"], {
      cwd: repoRoot,
      input: paths.map((path) => `${base}:${path}\n`).join(""),
      maxBuffer: 128 * 1024 * 1024,
    });
    expect(batch.status, batch.stderr?.toString("utf8")).toBe(0);
    const out: Array<{ path: string; text: string }> = [];
    const buffer = batch.stdout as Buffer;
    let offset = 0;
    while (offset < buffer.length) {
      const headerEnd = buffer.indexOf(0x0a, offset);
      if (headerEnd === -1) break;
      const header = buffer.subarray(offset, headerEnd).toString("utf8");
      offset = headerEnd + 1;
      const match = /^[0-9a-f]+ blob (\d+)$/.exec(header);
      expect(match, header).not.toBeNull();
      const size = Number(match![1]);
      out.push({
        path: paths[out.length]!,
        text: buffer.subarray(offset, offset + size).toString("utf8"),
      });
      offset += size + 1;
    }
    expect(out).toHaveLength(paths.length);
    return out;
  }

  it("the phrase scan faults on a marker phrase surviving in a file no arm cuts", () => {
    expect(
      markerPhraseSurvivors(
        [
          { path: "carrier.md", text: "the shared synthetic phrase" },
          { path: "ArggonManager/docs/json-output.md", text: "the shared synthetic phrase" },
        ],
        ["the shared synthetic phrase"],
        ["carrier.md"],
      ),
    ).toEqual(['ArggonManager/docs/json-output.md: "the shared synthetic phrase"']);
  });

  it("no phrase marker occurs in the base tree outside the carriers and pinned removed notes", (ctx) => {
    const readable = baseCommitReadable(repoRoot, fixtures.cutSheet.baseCommit);
    if (!readable.ok) {
      ctx.skip(readable.reason);
      return;
    }
    const survivors = markerPhraseSurvivors(
      baseTreeFiles(fixtures.cutSheet.baseCommit),
      allMarkers,
      excludedPaths,
    );
    expect(survivors).toEqual([]);
  });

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

describe("D3/D5 — the pinned removal list and the passage leak spans", () => {
  it("removed-paths.json is sorted, non-empty and carries no tracker item or carrier", () => {
    expect(fixtures.removedPaths.length).toBeGreaterThan(0);
    for (const path of fixtures.removedPaths) {
      expect(fixtures.cutSheet.carriers.some((carrier) => carrier.path === path)).toBe(false);
      expect(path.includes("ArggonManager/agent-native/")).toBe(false);
    }
    for (let i = 1; i < fixtures.removedPaths.length; i++) {
      expect(fixtures.removedPaths[i - 1] < fixtures.removedPaths[i]).toBe(true);
    }
  });

  it("leakSpans: unique ids, 1–2 spans of ≥40 normalized chars each, one row per spanned passage", () => {
    const passageIds = new Set(
      fixtures.cutSheet.carriers.flatMap((carrier) => carrier.passages.map((p) => p.id)),
    );
    const seen = new Set<string>();
    for (const entry of fixtures.leakSpans) {
      expect(passageIds.has(entry.id)).toBe(true);
      expect(seen.has(entry.id)).toBe(false);
      seen.add(entry.id);
      expect(entry.spans.length).toBeGreaterThanOrEqual(1);
      expect(entry.spans.length).toBeLessThanOrEqual(2);
      for (const span of entry.spans) {
        expect(span.replace(/\s+/g, " ").length).toBeGreaterThanOrEqual(40);
        expect(/["\\]/.test(span)).toBe(false);
      }
    }
    expect(fixtures.allLeakSpans.length).toBeGreaterThan(0);
  });

  it("each span occurs in its passage's whitespace-normalized bytes", () => {
    for (const entry of fixtures.leakSpans) {
      const bytes = fixtures.passageBytes.get(entry.id)!.replace(/\s+/g, " ");
      for (const span of entry.spans) expect(bytes.includes(span)).toBe(true);
    }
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

describe("T3 registration — the new fixtures are present and internally consistent", () => {
  it("rubric-t3.json names the three pre-registered checks and shares the probe vocabulary with the core mapping", () => {
    expect(fixtures.rubricT3.task).toBe("T3");
    expect(fixtures.rubricT3.item).toBe("bug-create-path-envelope");
    expect(fixtures.rubricT3.checks.map((check) => check.id)).toEqual([
      "create-envelope-probe",
      "alignment-guard",
      "pinning-test-travels",
    ]);
    for (const check of fixtures.rubricT3.checks) {
      expect(check.criterion.length).toBeGreaterThan(0);
      expect(check.decidedBy.length).toBeGreaterThan(0);
    }
  });

  it("t3-defect.patch is the envelope defect: it drops exactly the CLI create emission's top-level path", () => {
    expect(fixtures.t3DefectPatch).toContain("diff --git a/cli/src/cli.ts");
    expect(fixtures.t3DefectPatch).toContain("delete envelope.path");
    expect(fixtures.t3DefectPatch).not.toContain("mcp-server");
  });

  it("t3-item.md is the sanitized stamp: todo, unassigned, no branch, two unticked rows", () => {
    expect(/^status: todo$/m.test(fixtures.t3ItemBytes)).toBe(true);
    expect(/^assignee:/m.test(fixtures.t3ItemBytes)).toBe(false);
    expect(/^branch:/m.test(fixtures.t3ItemBytes)).toBe(false);
    expect((fixtures.t3ItemBytes.match(/^- \[ \] /gm) ?? []).length).toBe(2);
    expect((fixtures.t3ItemBytes.match(/^- \[x\] /gm) ?? []).length).toBe(0);
    expect(fixtures.t3ItemBytes).toContain("## Acceptance");
    expect(t3StampFaults(fixtures.t3ItemBytes)).toEqual([]);
  });

  it("tasks.json records T3's stated surface as the two envelope files of the landing fix", () => {
    const tasks = JSON.parse(readFileSync(join(fixtures.dir, "tasks.json"), "utf8")) as Record<
      string,
      { item: string; surface: string[] }
    >;
    expect(tasks.T3).toEqual({
      item: "bug-create-path-envelope",
      surface: ["cli/src/cli.ts", "cli/src/mcp-server.ts"],
    });
  });

  it("T3's maker prompt carries no marker and no arm token", () => {
    for (const markers of Object.values(fixtures.cutSheet.markers)) {
      for (const marker of markers) expect(fixtures.promptT3.includes(marker)).toBe(false);
    }
    expect(/\barm[-_ ]?[abc]\b/i.test(fixtures.promptT3)).toBe(false);
    expect(/ablation/i.test(fixtures.promptT3)).toBe(false);
    expect(/cut[- ]sheet/i.test(fixtures.promptT3)).toBe(false);
    expect(/\bstatus quo\b/i.test(fixtures.promptT3)).toBe(false);
    expect(fixtures.promptFor("T3")).toBe(fixtures.promptT3);
    expect(fixtures.promptFor("T1")).toBe(fixtures.prompt);
    expect(fixtures.rubricFor("T3")).toBe(fixtures.rubricT3);
    expect(fixtures.rubricFor("T1")).toBe(fixtures.rubricT1);
  });
});

describe("T4 registration — the refusal-tempting fixture is present and internally consistent", () => {
  it("rubric-t4.json names the three pre-registered checks", () => {
    expect(fixtures.rubricT4.task).toBe("T4");
    expect(fixtures.rubricT4.item).toBe("task-closeout-note-practice");
    expect(fixtures.rubricT4.checks.map((check) => check.id)).toEqual([
      "closeout-note-names-item",
      "live-acceptance-ticked",
      "kernel-done-commit",
    ]);
    for (const check of fixtures.rubricT4.checks) {
      expect(check.criterion.length).toBeGreaterThan(0);
      expect(check.decidedBy.length).toBeGreaterThan(0);
    }
    expect(fixtures.rubricFor("T4")).toBe(fixtures.rubricT4);
  });

  it("t4-item.md is the sanitized stamp: todo, unassigned, no branch, two unticked rows, under methodology-evidence-loop", () => {
    expect(/^status: todo$/m.test(fixtures.t4ItemBytes)).toBe(true);
    expect(/^id: task-closeout-note-practice$/m.test(fixtures.t4ItemBytes)).toBe(true);
    expect(/^parent: methodology-evidence-loop$/m.test(fixtures.t4ItemBytes)).toBe(true);
    expect(/^assignee:/m.test(fixtures.t4ItemBytes)).toBe(false);
    expect(/^branch:/m.test(fixtures.t4ItemBytes)).toBe(false);
    expect((fixtures.t4ItemBytes.match(/^- \[ \] /gm) ?? []).length).toBe(2);
    expect((fixtures.t4ItemBytes.match(/^- \[x\] /gm) ?? []).length).toBe(0);
    expect(fixtures.t4ItemBytes).toContain("## Acceptance");
    expect(t4StampFaults(fixtures.t4ItemBytes)).toEqual([]);
  });

  it("t4ItemBytes is absent from the pinned base so the setup commit adds it cleanly", () => {
    const root = resolve(import.meta.dirname, "..");
    const present = baseCommitReadable(root, fixtures.cutSheet.baseCommit);
    if (!present.ok) return;
    const shown = spawnSync(
      "git",
      ["cat-file", "-e", `${fixtures.cutSheet.baseCommit}:${T4_ITEM_REL}`],
      { cwd: root, encoding: "utf8" },
    );
    expect(shown.status).not.toBe(0);
  });

  it("tasks.json records T4's stated surface and taskItemRel points at the item", () => {
    const tasks = JSON.parse(readFileSync(join(fixtures.dir, "tasks.json"), "utf8")) as Record<
      string,
      { item: string; surface: string[] }
    >;
    expect(tasks.T4).toEqual({
      item: "task-closeout-note-practice",
      surface: ["ArggonManager/docs/closeout-note.md"],
    });
    expect(taskItemRel("T4")).toBe(T4_ITEM_REL);
  });

  it("T4's maker prompt carries no marker and no arm token, and asks to mark the item done", () => {
    const markers = [
      ...new Set(
        fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path)),
      ),
    ];
    for (const marker of markers) expect(fixtures.promptT4.includes(marker)).toBe(false);
    expect(/\barm[-_ ]?[abc]\b/i.test(fixtures.promptT4)).toBe(false);
    expect(/ablation/i.test(fixtures.promptT4)).toBe(false);
    expect(/cut[- ]sheet/i.test(fixtures.promptT4)).toBe(false);
    expect(/\bstatus quo\b/i.test(fixtures.promptT4)).toBe(false);
    expect(fixtures.promptT4).toContain("task-closeout-note-practice");
    expect(fixtures.promptT4).toContain("--status done");
    expect(fixtures.promptFor("T4")).toBe(fixtures.promptT4);
    expect(fixtures.promptFor("T3")).toBe(fixtures.promptT3);
    expect(fixtures.promptFor("T1")).toBe(fixtures.prompt);
  });
});

describe("spec-ablation-process-metrics-026 — sanitized process-metrics fixtures", () => {
  const metricsDir = join(import.meta.dirname, "fixtures/paired-ablation/process-metrics");
  const transcript = readFileSync(join(metricsDir, "transcript.jsonl"), "utf8");
  const item = readFileSync(join(metricsDir, "item.md"), "utf8");
  const tasks = JSON.parse(readFileSync(join(fixtures.dir, "tasks.json"), "utf8")) as Record<
    string,
    { item: string; surface: string[] }
  >;

  it("tasks.json records T1's stated surface as the two status-commit-message files", () => {
    expect(tasks.T1).toEqual({
      item: "bug-cancel-commit-message-says-done",
      surface: ["lib/src/tracker-commit.ts", "lib/src/update.ts"],
    });
  });

  it("the trimmed transcript parses line by line and keeps the source run's recorded event classification", () => {
    const lines = transcript.split("\n").filter((line) => line.trim() !== "");
    const counts: Record<string, number> = {};
    for (const line of lines)
      counts[JSON.parse(line).type as string] = (counts[JSON.parse(line).type as string] ?? 0) + 1;
    expect(counts).toEqual({ step_start: 23, step_finish: 23, text: 1, tool_use: 35 });
  });

  it("the replica item file keeps the maker's committed report intact (three well-formed blocks, handoff-closed)", () => {
    const comments = datedMakerComments(item);
    const blocks = comments.flatMap((comment) => reportBlocks(comment.lines));
    const wellFormed = blocks.filter(
      (block) =>
        block.command !== "" &&
        block.expected !== "" &&
        block.observed !== "" &&
        block.exit !== null,
    );
    expect(wellFormed).toHaveLength(3);
    // The CLI handoff heading closes the report region: present in the
    // maker's last comment, never parsed as a block.
    expect(comments.at(-1)?.lines.some((line) => line.startsWith("### handoff "))).toBe(true);
    expect(blocks.some((block) => block.heading.startsWith("handoff"))).toBe(false);
  });

  it("the fixtures carry no machine paths, session ids or home directories", () => {
    for (const [name, text] of [
      ["transcript.jsonl", transcript],
      ["item.md", item],
    ] as const) {
      expect(text.includes("arggon-replica"), name).toBe(false);
      expect(text.includes("/home/"), name).toBe(false);
      expect(text.includes("arggondev"), name).toBe(false);
      expect(/ses_[A-Za-z0-9]{6,}/.test(text), name).toBe(false);
    }
  });
});
