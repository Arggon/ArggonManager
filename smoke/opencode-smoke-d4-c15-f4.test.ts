import { describe, expect, it } from "vitest";
import { parseSmokeBaselineArgs } from "./opencode-smoke.js";

// bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no: combining
// --no-baseline with --baseline <file> used to parse as noBaseline=true with an
// explicit path still set, so main passed file=undefined while explicit stayed
// set and `resolveBaseline` printed "baseline not found: undefined". The
// conflicting pair must be rejected as an argument error naming both flags.

describe("opencode-smoke baseline: --no-baseline conflicts with --baseline (d4 c15-f4)", () => {
  it("rejects --no-baseline combined with --baseline <file>", () => {
    expect(() => parseSmokeBaselineArgs(["--no-baseline", "--baseline", "b.json"])).toThrow(
      /--no-baseline cannot be combined with --baseline/,
    );
  });

  it("rejects the conflict regardless of order and = syntax", () => {
    expect(() => parseSmokeBaselineArgs(["--baseline=b.json", "--no-baseline"])).toThrow(
      /--no-baseline cannot be combined with --baseline/,
    );
  });

  it("keeps --no-baseline and --baseline usable alone (controls)", () => {
    expect(parseSmokeBaselineArgs(["--no-baseline"])).toEqual({ noBaseline: true });
    expect(parseSmokeBaselineArgs(["--baseline", "b.json"])).toEqual({
      noBaseline: false,
      baseline: "b.json",
    });
  });
});
