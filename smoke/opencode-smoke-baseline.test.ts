import { describe, expect, it } from "vitest";
import {
  compareSmokeBaseline,
  formatSmokeBaselineReport,
  parseSmokeBaseline,
  parseSmokeBaselineArgs,
  serializeSmokeBaseline,
  SMOKE_BASELINE_SCHEMA_VERSION,
  smokeBaselineExitCode,
  smokeCheckKey,
  type SmokeBaselineSnapshot,
} from "./opencode-smoke.js";

// Pins the baseline gate (task-file-smoke-opencode-red-on-main): only NEW
// breakage vs the committed snapshot exits 1, standing KNOWN-GOOD failures
// pass with their count in the summary, and a model mismatch is reported so a
// snapshot measured with another model is never read as an apples-to-apples
// verdict. Importing opencode-smoke.ts runs nothing (main is behind the
// direct-run guard); no model calls anywhere in this file.

const BASELINE: SmokeBaselineSnapshot = {
  schemaVersion: SMOKE_BASELINE_SCHEMA_VERSION,
  model: "opencode/deepseek-v4.1-flash-free",
  main: "dd7472576cbd11c57e30f4daab585aaca50a7f55",
  count: 2,
  failing: [
    "invariants (W4) :: the kernel refuses to reopen a done item",
    "permissions (W4) :: reviewer cannot git push",
  ],
};

const MODEL = "opencode/deepseek-v4.1-flash-free";

describe("opencode-smoke baseline: exit policy", () => {
  it("a failing key absent from the baseline is new breakage and exits 1", () => {
    const comparison = compareSmokeBaseline(
      { model: MODEL, failing: [...BASELINE.failing, "hygiene (W3) :: validate warning logged"] },
      BASELINE,
    );
    expect(comparison.newBreakage).toEqual(["hygiene (W3) :: validate warning logged"]);
    expect(comparison.standing).toEqual([...BASELINE.failing].sort());
    expect(smokeBaselineExitCode(comparison)).toBe(1);
  });

  it("failures the baseline already holds exit 0", () => {
    const comparison = compareSmokeBaseline({ model: MODEL, failing: BASELINE.failing }, BASELINE);
    expect(comparison.newBreakage).toEqual([]);
    expect(comparison.standing).toEqual([...BASELINE.failing].sort());
    expect(smokeBaselineExitCode(comparison)).toBe(0);
  });

  it("a baseline failure that now passes is reported as fixed and stays exit 0", () => {
    const comparison = compareSmokeBaseline(
      { model: MODEL, failing: [BASELINE.failing[0]!] },
      BASELINE,
    );
    expect(comparison.newBreakage).toEqual([]);
    expect(comparison.fixed).toEqual([BASELINE.failing[1]]);
    expect(smokeBaselineExitCode(comparison)).toBe(0);
  });
});

describe("opencode-smoke baseline: report", () => {
  it("a model mismatch prints its own line, naming both models", () => {
    const comparison = compareSmokeBaseline(
      { model: "zai-coding-plan/glm-5.3-flash", failing: [] },
      BASELINE,
    );
    expect(comparison.modelMismatch).toBe(true);
    const report = formatSmokeBaselineReport(comparison);
    expect(report).toContain(
      `model differs from baseline: run=zai-coding-plan/glm-5.3-flash baseline=${BASELINE.model}`,
    );
  });

  it("the same model prints no mismatch line", () => {
    const green: SmokeBaselineSnapshot = { ...BASELINE, count: 0, failing: [] };
    const report = formatSmokeBaselineReport(
      compareSmokeBaseline({ model: MODEL, failing: [] }, green),
    );
    expect(report).not.toContain("model differs from baseline");
    expect(report).toBe("");
  });

  it("each group is prefixed so new breakage never reads as standing debt", () => {
    const comparison = compareSmokeBaseline(
      {
        model: MODEL,
        failing: ["permissions (W4) :: reviewer cannot git push", "new (W3) :: fresh thing broke"],
      },
      BASELINE,
    );
    const report = formatSmokeBaselineReport(comparison);
    expect(report.split("\n")).toEqual([
      "new breakage: new (W3) :: fresh thing broke",
      "standing baseline: permissions (W4) :: reviewer cannot git push",
      "fixed since baseline: invariants (W4) :: the kernel refuses to reopen a done item",
    ]);
  });
});

describe("opencode-smoke baseline: snapshot shape", () => {
  it("keys are scenario title plus literal check name", () => {
    expect(smokeCheckKey("invariants (W4)", "the kernel refuses to steal a claim")).toBe(
      "invariants (W4) :: the kernel refuses to steal a claim",
    );
  });

  it("parse/serialize round-trips and stays byte-stable across re-serialization", () => {
    const file = serializeSmokeBaseline(BASELINE);
    const parsed = parseSmokeBaseline(file);
    expect(parsed).toEqual(BASELINE);
    expect(serializeSmokeBaseline(parsed)).toBe(file);
    expect(file).not.toMatch(/timestamp|date|generatedAt/i);
  });

  it("a snapshot missing its typed fields is rejected, not read as green", () => {
    const broken = JSON.stringify({ schemaVersion: 1, count: 0, failing: [] });
    expect(() => parseSmokeBaseline(broken)).toThrow(/not an opencode smoke baseline/);
    expect(() => parseSmokeBaseline("{not json")).toThrow(/not valid JSON/);
  });
});

describe("opencode-smoke baseline: argument parsing", () => {
  it("--baseline, --save-baseline and --no-baseline parse in value and = forms", () => {
    expect(parseSmokeBaselineArgs([])).toEqual({ noBaseline: false });
    expect(parseSmokeBaselineArgs(["--baseline", "b.json"]).baseline).toBe("b.json");
    expect(parseSmokeBaselineArgs(["--baseline=b.json"]).baseline).toBe("b.json");
    expect(parseSmokeBaselineArgs(["--save-baseline", "s.json"]).saveBaseline).toBe("s.json");
    expect(parseSmokeBaselineArgs(["--no-baseline"]).noBaseline).toBe(true);
  });

  it("a flag without its file argument is an argument error", () => {
    expect(() => parseSmokeBaselineArgs(["--baseline"])).toThrow(/requires a file/);
  });
});
