import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { probeFromDispatch, PROBE_PROMPT, writeRunLog } from "./ablation-preflight.js";
import { PINNED_MODEL_ORDER, pickServedModel, type ProbeResult } from "./paired-ablation-core.js";
import { loadFixtures } from "./ablation-fixtures.js";

describe("AC 11 — the probe decision maps one session to served / walled / error", () => {
  it("a reached session with a session id is served", () => {
    expect(
      probeFromDispatch({
        transcriptPresent: true,
        quota: undefined,
        exitStatus: 0,
        sessionID: "ses_x",
      }),
    ).toBe("served");
  });
  it("a wall is walled even when the transcript carries text", () => {
    expect(
      probeFromDispatch({
        transcriptPresent: true,
        quota: "429 FreeLimitGoActive",
        exitStatus: 1,
        sessionID: "ses_x",
      }),
    ).toBe("walled");
  });
  it("a session that never reached the model is an error, not served", () => {
    expect(
      probeFromDispatch({
        transcriptPresent: false,
        quota: undefined,
        exitStatus: 1,
        sessionID: undefined,
      }),
    ).toBe("error");
    expect(
      probeFromDispatch({
        transcriptPresent: true,
        quota: undefined,
        exitStatus: 1,
        sessionID: undefined,
      }),
    ).toBe("error");
  });
});

describe("AC 11 — the pinned order and the run-log shape", () => {
  it("the probe prompt names no marker and no arm token (logistics only, like the maker prompt)", () => {
    const fixtures = loadFixtures();
    const markers = [
      ...new Set(
        fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path)),
      ),
    ];
    for (const marker of markers) expect(PROBE_PROMPT.includes(marker)).toBe(false);
    expect(/\barm[-_ ]?[abc]\b|\bablation\b/i.test(PROBE_PROMPT)).toBe(false);
  });

  it("the run log records the served model first, then probe rows, base and seed", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-log-"));
    const probes: ProbeResult[] = [
      { candidate: PINNED_MODEL_ORDER[0], kind: "seed-failure", reason: "no credential" },
      { candidate: PINNED_MODEL_ORDER[1], kind: "walled", reason: "429" },
      { candidate: PINNED_MODEL_ORDER[2], kind: "served" },
    ];
    const served = pickServedModel(probes);
    const path = writeRunLog({
      outDir: dir,
      baseCommit: "d3f327ed050c395c4a0f5faee3aad8dffff5ca52",
      servedModel: "model" in served ? served.model : undefined,
      probes,
      seed: "12345",
      notes: ["trial 2 deferred: wall"],
    });
    const lines = readFileSync(path, "utf8").split("\n");
    expect(lines[0]).toBe(`served model: ${PINNED_MODEL_ORDER[2]}`);
    expect(lines[1]).toContain("seed-failure");
    expect(lines[4]).toContain("base commit");
    expect(lines.join("\n")).toContain("note: trial 2 deferred: wall");
  });

  it("the run log records the shuffled run order when the block supplies it", () => {
    const path = writeRunLog({
      outDir: mkdtempSync(join(tmpdir(), "ablation-log-")),
      baseCommit: "d3f327ed050c395c4a0f5faee3aad8dffff5ca52",
      servedModel: "m",
      probes: [],
      seed: "12345",
      order: ["C-t1", "A-t2", "C-t3", "A-t1", "C-t2", "A-t3"],
      notes: [],
    });
    const text = readFileSync(path, "utf8");
    expect(text).toContain("trial shuffle seed: 12345");
    expect(text).toContain("run order: C-t1, A-t2, C-t3, A-t1, C-t2, A-t3");
  });

  it("an all-blocked pre-flight names every candidate and serves nothing", () => {
    const probes: ProbeResult[] = PINNED_MODEL_ORDER.map((candidate) => ({
      candidate,
      kind: "walled",
      reason: "429",
    }));
    const served = pickServedModel(probes);
    expect(served).toHaveProperty("blocked");
    const path = writeRunLog({
      outDir: mkdtempSync(join(tmpdir(), "ablation-log-")),
      baseCommit: "x",
      servedModel: "model" in served ? served.model : undefined,
      probes,
      seed: undefined,
      notes: [],
    });
    expect(readFileSync(path, "utf8")).toContain("(none — all candidates walled or seed-failed)");
  });
});
