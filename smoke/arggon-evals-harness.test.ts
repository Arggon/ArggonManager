import { describe, expect, it } from "vitest";
import {
  ARMS,
  CASES,
  DEFAULT_MODEL,
  MIN_TRIALS,
  aggregate,
  parseArgs,
  parseVerdicts,
  captureEvalFailures,
  planSessions,
  quotaReason,
  renderEvalsTable,
  resolveModel,
} from "../skills/arggon-cli/evals/harness.mjs";

const MODEL = "opencode/deepseek-v4.1-flash-free";

function verdictsFor(passIds: string[]): Record<string, string> {
  const verdicts: Record<string, string> = {};
  for (const c of CASES) verdicts[c.id] = passIds.includes(c.id) ? "pass" : "fail";
  return verdicts;
}

function allPass(): Record<string, string> {
  return verdictsFor(CASES.map((c) => c.id));
}

describe("evals harness: session planning", () => {
  it("plans one session per arm per trial, arm-then-trial, 19 cases each", () => {
    const plans = planSessions({ trials: 3, arms: [...ARMS], model: MODEL });
    expect(plans).toHaveLength(6);
    expect(plans.map((p) => `${p.arm}·t${p.trial}`)).toEqual([
      "with·t1",
      "with·t2",
      "with·t3",
      "without·t1",
      "without·t2",
      "without·t3",
    ]);
    for (const plan of plans) {
      expect(plan.cases).toBe(19);
      expect(plan.model).toBe(MODEL);
      expect(plan.provider).toBe("opencode");
    }
  });

  it("a single arm plans only that arm's sessions", () => {
    const plans = planSessions({ trials: 3, arms: ["without"], model: MODEL });
    expect(plans).toHaveLength(3);
    expect(plans.every((p) => p.arm === "without")).toBe(true);
  });

  it("rejects trials below the floor, non-integers and a missing model", () => {
    expect(() => planSessions({ trials: 2, arms: [...ARMS], model: MODEL })).toThrow(
      /integer >= 3/,
    );
    expect(() => planSessions({ trials: 2.5, arms: [...ARMS], model: MODEL })).toThrow();
    expect(() => planSessions({ trials: MIN_TRIALS, arms: [...ARMS], model: "" })).toThrow(
      /model is required/,
    );
    expect(() => planSessions({ trials: MIN_TRIALS, arms: ["both"], model: MODEL })).toThrow(
      /subset of with\|without/,
    );
  });
});

describe("evals harness: --trials validation and flags", () => {
  it("the floor is accepted, below it is a usage error", () => {
    expect(parseArgs(["--trials", "3"]).trials).toBe(3);
    expect(() => parseArgs(["--trials", "2"])).toThrow(/at least 3/);
    expect(() => parseArgs(["--trials", "abc"])).toThrow(/integer/);
    expect(() => parseArgs(["--trials", "2.5"])).toThrow(/integer/);
    expect(() => parseArgs(["--trials"])).toThrow(/needs a value/);
  });

  it("a bare run stays in script mode; any paired flag selects the paired round", () => {
    expect(parseArgs([]).paired).toBe(false);
    expect(parseArgs(["--trials", "3"]).paired).toBe(true);
    expect(parseArgs(["--arm", "without"]).paired).toBe(true);
    expect(parseArgs(["--arm", "without"]).trials).toBe(MIN_TRIALS);
    expect(parseArgs(["--arm", "without"]).arms).toEqual(["without"]);
    expect(parseArgs(["--arm", "both"]).arms).toEqual(["with", "without"]);
    expect(parseArgs(["--help"]).help).toBe(true);
    expect(parseArgs(["--help"]).paired).toBe(false);
  });

  it("unknown flags and malformed models are usage errors", () => {
    expect(() => parseArgs(["--frobnicate"])).toThrow(/unknown argument/);
    expect(() => parseArgs(["--arm", "sideways"])).toThrow(/with\|without\|both/);
    expect(() => parseArgs(["--model", "deepseek-flash-free"])).toThrow(/providerID\/modelID/);
    expect(parseArgs(["--model", `${MODEL}`]).model).toBe(MODEL);
    expect(parseArgs(["--trials=4"]).trials).toBe(4);
  });

  it("the model override precedence is --model, then evals, wave, smoke envs, then the default", () => {
    expect(resolveModel({})).toBe(DEFAULT_MODEL);
    expect(resolveModel({ OPENCODE_SMOKE_MODEL: "a/1" })).toBe("a/1");
    expect(resolveModel({ OPENCODE_SMOKE_MODEL: "a/1", OPENCODE_WAVE_MODEL: "b/2" })).toBe("b/2");
    expect(
      resolveModel({
        OPENCODE_SMOKE_MODEL: "a/1",
        OPENCODE_WAVE_MODEL: "b/2",
        ARGON_EVALS_MODEL: "c/3",
      }),
    ).toBe("c/3");
  });
});

describe("evals harness: aggregation", () => {
  // Hand-computed fixture: with arm is 19/19, 19/19, 18/19 (E7 fails in t3);
  // without arm is 13/19, 15/19, 15/19 plus one walled fourth trial.
  function rows() {
    const withPass = allPass();
    const withT3 = verdictsFor(CASES.filter((c) => c.id !== "E7").map((c) => c.id));
    const withoutT1 = verdictsFor(
      CASES.filter((c) => !["E5", "E7", "E10", "E11", "E16", "E18"].includes(c.id)).map(
        (c) => c.id,
      ),
    );
    const withoutT2 = verdictsFor(
      CASES.filter((c) => !["E5", "E7", "E13", "E16"].includes(c.id)).map((c) => c.id),
    );
    const withoutT3 = verdictsFor(
      CASES.filter((c) => !["E5", "E7", "E13", "E16"].includes(c.id)).map((c) => c.id),
    );
    return [
      {
        arm: "with",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withPass,
      },
      {
        arm: "with",
        trial: 2,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withPass,
      },
      {
        arm: "with",
        trial: 3,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withT3,
      },
      {
        arm: "without",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withoutT1,
      },
      {
        arm: "without",
        trial: 2,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withoutT2,
      },
      {
        arm: "without",
        trial: 3,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: withoutT3,
      },
      {
        arm: "without",
        trial: 4,
        model: MODEL,
        provider: "opencode",
        walled: true,
        reason: "FreeLimitGoActive",
      },
    ];
  }

  it("per-case pass counts per arm count conclusive sessions only", () => {
    const agg = aggregate(rows());
    expect(agg.perArm.with.n).toBe(3);
    expect(agg.perArm.without.n).toBe(3);
    expect(agg.perArm.without.walled).toBe(1);
    expect(agg.walledTotal).toBe(1);
    expect(agg.perArm.with.passes.E7).toBe(2);
    expect(agg.perArm.with.passes.E1).toBe(3);
    expect(agg.perArm.without.passes.E5).toBe(0);
    expect(agg.perArm.without.passes.E10).toBe(2);
    expect(agg.perArm.without.passes.E13).toBe(1);
    expect(agg.perArm.without.noVerdicts).toBe(0);
  });

  it("rates, the pp difference and variance match the hand-computed fractions", () => {
    const agg = aggregate(rows());
    expect(agg.perArm.with.rate).toBeCloseTo(56 / 57, 12);
    expect(agg.perArm.without.rate).toBeCloseTo(43 / 57, 12);
    expect(agg.diff.pp).toBeCloseTo((13 / 57) * 100, 12);
    expect(agg.perArm.with.variance).toBeCloseTo(1 / 1083, 12);
    expect(agg.perArm.without.variance).toBeCloseTo(4 / 1083, 12);
    expect(agg.diff.byCase.E7).toBe(2);
    expect(agg.diff.byCase.E5).toBe(3);
    expect(agg.diff.byCase.E16).toBe(3);
    expect(agg.diff.byCase.E1).toBe(0);
    expect(agg.failTotal).toBe(1 + 6 + 4 + 4);
  });

  it("row order does not change the aggregate", () => {
    expect(aggregate([...rows()].reverse())).toEqual(aggregate(rows()));
  });

  it("a walled session never counts as a pass or a fail", () => {
    const agg = aggregate([
      {
        arm: "with",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: true,
        reason: "rate limit",
      },
    ]);
    expect(agg.perArm.with.n).toBe(0);
    expect(agg.perArm.with.rate).toBeNull();
    expect(agg.perArm.with.variance).toBeNull();
    expect(agg.diff.pp).toBeNull();
    expect(agg.walledTotal).toBe(1);
  });

  it("variance is null below 2 conclusive trials and stated as such", () => {
    const agg = aggregate([
      {
        arm: "with",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: allPass(),
      },
    ]);
    expect(agg.perArm.with.variance).toBeNull();
    expect(agg.perArm.without.variance).toBeNull();
  });
});

describe("evals harness: verdicts and the raw table", () => {
  it("parses EVAL marker lines out of a reply, last occurrence wins", () => {
    const text = [
      "Some prose about running commands.",
      "EVAL E1 PASS",
      "EVAL E2 FAIL no --json flag exists",
      "noise EVAL E3",
      "eval e9 pass",
      "EVAL E2 PASS",
    ].join("\n");
    const verdicts = parseVerdicts(text);
    expect(verdicts.E1).toBe("pass");
    expect(verdicts.E2).toBe("pass");
    expect(verdicts.E9).toBe("pass");
    expect(verdicts.E3).toBeUndefined();
  });

  it("the raw table keeps the EVALS.md shape with one column per session", () => {
    const rows = [
      {
        arm: "with",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: false,
        verdicts: verdictsFor(CASES.filter((c) => c.id !== "E7").map((c) => c.id)),
      },
      {
        arm: "without",
        trial: 1,
        model: MODEL,
        provider: "opencode",
        walled: true,
        reason: "quota",
      },
    ];
    const table = renderEvalsTable(rows);
    const lines = table.split("\n");
    expect(lines[0]).toContain("| ID | Task | Pass predicate |");
    expect(lines[0]).toContain("with·t1");
    expect(lines[0]).toContain("without·t1");
    expect(lines).toHaveLength(2 + CASES.length);
    expect(lines[2]).toContain("E1");
    expect(lines[2]).toContain("✅");
    expect(lines[2]).toContain("—");
    const failRow = lines.find((line) => line.startsWith("| E7 "));
    expect(failRow).toContain("❌");
  });

  it("the quota wall detector mirrors the wave's error classes", () => {
    const line = JSON.stringify({
      type: "error",
      error: { name: "AI.Error.QuotaExceeded", message: "Free usage limit reached" },
    });
    expect(quotaReason(line, "")).toBeDefined();
    expect(quotaReason("all fine", "")).toBeUndefined();
    expect(quotaReason("", "provider.no-route: Model unavailable")).toBeDefined();
  });
});


describe("evals harness: eval producer capture", () => {
  it("spawns exactly the failing cases with the spec's argv", () => {
    const calls: Array<{ file: string; args: string[]; opts: any }> = [];
    const exec = (file: string, args: string[], opts: any) => {
      calls.push({ file, args, opts });
      return Buffer.from("");
    };
    const verdicts = { E1: "fail", E2: "pass", E3: "fail" };
    const spawned = captureEvalFailures(verdicts, {
      env: { ARGGON_STATE_DIR: "/tmp/state" },
      cwd: "/tmp/fixture",
      exec,
      cli: "/tmp/dist/cli.js",
      node: "/usr/bin/node",
    });
    expect(spawned).toEqual(["E1", "E3"]);
    expect(calls).toHaveLength(2);
    expect(calls[0].args).toEqual([
      "/tmp/dist/cli.js",
      "friction",
      "eval case E1 failed",
      "--command",
      "eval E1",
      "--error",
      "EVAL_FAILED",
      "--harness",
      "evals",
      "--json",
    ]);
    expect(calls[1].args[2]).toBe("eval case E3 failed");
  });

  it("lands two records in the temp state dir with stable fields", () => {
    const { mkdtempSync, rmSync } = require("node:fs");
    const { join } = require("node:path");
    const { execFileSync } = require("node:child_process");
    const state = mkdtempSync(join(require("node:os").tmpdir(), "arggon-eval-prod-"));
    try {
      const verdicts = { E1: "fail", E2: "pass", E3: "fail" };
      captureEvalFailures(verdicts, {
        env: { ...process.env, ARGGON_STATE_DIR: state },
        cwd: process.cwd(),
        exec: execFileSync,
        cli: join(process.cwd(), "dist", "cli.js"),
      });
      const { readFrictionLog } = require("@arggondev/lib");
      const read = readFrictionLog(join(state, "arggon", "friction.jsonl"));
      expect(read.records).toHaveLength(2);
      const shapes = read.records.map((r: any) => r.commandShape).sort();
      expect(shapes).toEqual(["eval E1", "eval E3"]);
      for (const r of read.records) {
        expect(r.harness).toBe("evals");
        expect(r.errorCode).toBe("EVAL_FAILED");
      }
    } finally {
      rmSync(state, { recursive: true, force: true });
    }
  });
});
