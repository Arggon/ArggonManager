import { describe, expect, it } from "vitest";
import { parseCliArgs, verdictMetrics } from "./loop-report.js";

// task-loop-health-report (PR #888 fix round, R4/R6): pin the --since window
// rule on minimal fixtures — per-item metrics come from each item's COMPLETE
// verdict history for the cohort whose earliest verdict is in the window;
// verdict totals keep counting in-window verdicts. vitest.config.ts includes
// smoke/**/*.test.ts; importing loop-report.ts runs nothing (main is behind
// the direct-run guard). No model calls, no tracker on disk.

const RRA = [
  "### 2026-10-11 @alice",
  "verdict: request-changes",
  "",
  "### 2026-10-12 @alice",
  "verdict: request-changes",
  "",
  "### 2026-10-15 @alice",
  "reviewed: 0abc123",
  "verdict: approve",
].join("\n");

const R_BEFORE_A_AFTER = [
  "### 2026-10-01 @alice",
  "verdict: request-changes",
  "",
  "### 2026-10-15 @alice",
  "verdict: approve",
].join("\n");

describe("loop-report: --since cohort rule (R4)", () => {
  it("an R before the window and an A inside is not a first-pass approval: no cohort, window totals only", () => {
    const m = verdictMetrics([R_BEFORE_A_AFTER], "2026-10-10");
    expect(m.cohortItems).toBe(0);
    expect(m.itemsWithVerdictInWindow).toBe(1);
    expect(m.total).toBe(1);
    expect(m.approve).toBe(1);
    expect(m.requestChanges).toBe(0);
    expect(m.firstPassApprovals).toBe(0);
    expect(m.firstPassRequestChanges).toBe(0);
    expect(m.firstPassApprovalRate).toBe(0);
    expect(m.sequences).toEqual({});
    expect(m.denominators).toEqual({ verdictsInWindow: 1, firstPassCohort: 0 });
  });

  it("without --since the same item is in the cohort and first-pass is request-changes", () => {
    const m = verdictMetrics([R_BEFORE_A_AFTER], undefined);
    expect(m.cohortItems).toBe(1);
    expect(m.itemsWithVerdictInWindow).toBe(1);
    expect(m.total).toBe(2);
    expect(m.firstPassRequestChanges).toBe(1);
    expect(m.firstPassRequestChangesRate).toBe(1);
    expect(m.firstPassApprovals).toBe(0);
    expect(m.firstPassApprovalRate).toBe(0);
    expect(m.sequences).toEqual({ RA: 1 });
    expect(m.itemsWithMultipleVerdicts).toBe(1);
  });

  it("multi-round counts use complete history for cohort items only; pre-window history never inflates them", () => {
    const preWindowOnly = [
      "### 2026-09-01 @bob",
      "verdict: request-changes",
      "",
      "### 2026-09-02 @bob",
      "verdict: request-changes",
      "",
      "### 2026-09-03 @bob",
      "verdict: request-changes",
    ].join("\n");
    const m = verdictMetrics([RRA, preWindowOnly], "2026-10-10");
    expect(m.cohortItems).toBe(1);
    expect(m.itemsWithTwoOrMoreRequestChangesRounds).toBe(1);
    expect(m.maxRequestChangesRounds).toBe(2);
    expect(m.sequences).toEqual({ RRA: 1 });
    expect(m.firstPassRequestChanges).toBe(1);
    expect(m.total).toBe(3);
    expect(m.reviewedBindingCount).toBe(1);
    expect(m.reviewedShare).toBe(0.3333);
    expect(m.denominators).toEqual({ verdictsInWindow: 3, firstPassCohort: 1 });
  });

  it("reviewed bindings count over in-window verdicts of non-cohort items too", () => {
    const nonCohortWithWindowVerdict = [
      "### 2026-09-20 @carol",
      "verdict: request-changes",
      "",
      "### 2026-10-15 @carol",
      "reviewed: deadbeef",
      "verdict: request-changes",
    ].join("\n");
    const m = verdictMetrics([nonCohortWithWindowVerdict], "2026-10-10");
    expect(m.cohortItems).toBe(0);
    expect(m.itemsWithVerdictInWindow).toBe(1);
    expect(m.total).toBe(1);
    expect(m.requestChanges).toBe(1);
    expect(m.reviewedBindingCount).toBe(1);
    expect(m.reviewedShare).toBe(1);
  });
});

describe("loop-report: CLI arguments (R6)", () => {
  it("accepts --json and --since <date>", () => {
    expect(parseCliArgs(["--json", "--since", "2026-10-10"])).toEqual({
      json: true,
      since: "2026-10-10",
    });
    expect(parseCliArgs([])).toEqual({ json: false, since: undefined });
  });

  it("rejects unknown or incomplete arguments with a one-line usage", () => {
    expect(() => parseCliArgs(["--jsn"])).toThrow(/usage: npm run loop:report/);
    expect(() => parseCliArgs(["--since"])).toThrow(/usage: npm run loop:report/);
  });
});
