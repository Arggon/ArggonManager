import { describe, expect, it } from "vitest";
import {
  parseSmokeBaseline,
  readSmokeBaselineSnapshot,
  SMOKE_BASELINE_SCHEMA_VERSION,
  type SmokeBaselineSnapshot,
} from "./opencode-smoke.js";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// bug-d4-c15-f1-isbaselinesnapshot-validates-model-main-count-fai: the baseline
// gate must reject snapshots that omit or drift from the schema version and
// snapshots whose declared count disagrees with the failing keys they carry.

const VALID: SmokeBaselineSnapshot = {
  schemaVersion: SMOKE_BASELINE_SCHEMA_VERSION,
  model: "opencode/deepseek-v4.1-flash-free",
  main: "0".repeat(40),
  count: 1,
  failing: ["a :: b"],
};

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

describe("opencode-smoke baseline: schemaVersion and count gate (d4 c15-f1)", () => {
  it("accepts a well-formed snapshot (control)", () => {
    expect(parseSmokeBaseline(JSON.stringify(VALID))).toEqual(VALID);
  });

  it("rejects a snapshot with no schemaVersion", () => {
    const { model, main, count, failing } = VALID;
    expect(() => parseSmokeBaseline(JSON.stringify({ model, main, count, failing }))).toThrow(
      /not an opencode smoke baseline/,
    );
  });

  it("rejects a snapshot whose schemaVersion is another version", () => {
    const future = { ...VALID, schemaVersion: SMOKE_BASELINE_SCHEMA_VERSION + 1 };
    expect(() => parseSmokeBaseline(JSON.stringify(future))).toThrow(
      /not an opencode smoke baseline/,
    );
  });

  it("rejects a snapshot whose count disagrees with failing.length", () => {
    const inconsistent = { ...VALID, count: 5 };
    expect(() => parseSmokeBaseline(JSON.stringify(inconsistent))).toThrow(
      /not an opencode smoke baseline/,
    );
  });

  it("accepts the committed default snapshot", () => {
    const committed = readSmokeBaselineSnapshot(
      join(repoRoot, "smoke/opencode-smoke-baseline.json"),
    );
    expect(committed.schemaVersion).toBe(SMOKE_BASELINE_SCHEMA_VERSION);
    expect(committed.count).toBe(committed.failing.length);
  });
});
