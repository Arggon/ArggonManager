import { describe, expect, it } from "vitest";
import { parseCliArgs, verdictMetrics } from "./loop-report.js";
import { parseVerdicts } from "../lib/src/verdict.js";

// Pins the --since window rule on minimal fixtures: per-item metrics come
// from each item's COMPLETE verdict history for the cohort whose earliest
// verdict is in the window; verdict totals keep counting in-window verdicts.
// Importing loop-report.ts runs nothing (main is behind the direct-run guard).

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

describe("loop-report: --since cohort rule", () => {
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

describe("loop-report: CLI arguments", () => {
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

import { anchoredToken, recentVerdictMetrics } from "./loop-report.js";

describe("loop-report: evidence tokens are line-anchored", () => {
  it("a verdict whose only expected: is inside a sentence is not counted", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "",
      "- R2 (lines 205 to 221): prose expected: mentioned in a bullet",
      "and observed: also in prose",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.expectedBlockCount).toBe(0);
    expect(r.observedBlockCount).toBe(0);
  });

  it("a verdict with a line starting with expected: is counted", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "",
      "expected: foo",
      "observed: bar",
      "exit: 0",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.expectedBlockCount).toBe(1);
    expect(r.observedBlockCount).toBe(1);
    expect(r.exitBlockCount).toBe(1);
  });

  it("bulleted evidence lines count", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "",
      "- expected: foo",
      "* observed: bar",
      "  exit: 0",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.expectedBlockCount).toBe(1);
    expect(r.observedBlockCount).toBe(1);
    expect(r.exitBlockCount).toBe(1);
  });

  it("anchoredToken unit", () => {
    expect(anchoredToken("prose expected: here", "expected:")).toBe(false);
    expect(anchoredToken("expected: here", "expected:")).toBe(true);
    expect(anchoredToken("  - expected: here", "expected:")).toBe(true);
    expect(anchoredToken("exit code 1", "exit:")).toBe(false);
  });
});

describe("loop-report: evidence under headings inside a verdict comment", () => {
  it("a verdict carrying one evidence block under a ### heading counts all four fields", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "reviewed: abc1234",
      "",
      "### what it proves",
      "command: foo",
      "expected: bar",
      "observed: baz",
      "exit: 0",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.total).toBe(1);
    expect(r.commandBlockCount).toBe(1);
    expect(r.expectedBlockCount).toBe(1);
    expect(r.observedBlockCount).toBe(1);
    expect(r.exitBlockCount).toBe(1);
    expect(r.commandExpectedObservedExitCount).toBe(1);
    expect(r.expectedObservedExitCount).toBe(1);
  });

  it("two dated comments back to back count as two blocks with their own evidence", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "reviewed: abc1234",
      "",
      "### what it proves",
      "command: foo1",
      "expected: bar1",
      "observed: baz1",
      "exit: 0",
      "",
      "### 2026-10-12 @alice",
      "verdict: approve",
      "reviewed: def5678",
      "",
      "### what it proves",
      "command: foo2",
      "expected: bar2",
      "observed: baz2",
      "exit: 1",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.total).toBe(2);
    expect(r.commandBlockCount).toBe(2);
    expect(r.expectedBlockCount).toBe(2);
    expect(r.observedBlockCount).toBe(2);
    expect(r.exitBlockCount).toBe(2);
    expect(r.commandExpectedObservedExitCount).toBe(2);
    expect(r.expectedObservedExitCount).toBe(2);
  });

  it("a handoff heading still ends the comment", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "reviewed: abc1234",
      "",
      "### handoff 2026-10-12 @alice",
      "command: should not count",
      "expected: x",
      "observed: y",
      "exit: 0",
    ].join("\n");
    const r = recentVerdictMetrics([body], "2026-10-10");
    expect(r.total).toBe(1);
    expect(r.commandBlockCount).toBe(0);
    expect(r.expectedBlockCount).toBe(0);
    expect(r.observedBlockCount).toBe(0);
    expect(r.exitBlockCount).toBe(0);
  });

  it("kernel classification is unchanged on the same fixture", () => {
    const body = [
      "### 2026-10-11 @alice",
      "verdict: approve",
      "reviewed: abc1234",
      "",
      "### what it proves",
      "command: foo",
      "expected: bar",
      "observed: baz",
      "exit: 0",
    ].join("\n");
    const vs = parseVerdicts(body);
    expect(vs).toHaveLength(1);
    expect(vs[0]!.value).toBe("approve");
    expect(vs[0]!.reviewed).toBe("abc1234");
  });
});
