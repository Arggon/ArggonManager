import { describe, expect, it } from "vitest";
import {
  ablationExitCode,
  aggregate,
  applyPassages,
  baseMismatchFaults,
  classifyRunEnd,
  countKernelRefusals,
  cutCommitIsolationFaults,
  familyOf,
  headingCoverageFaults,
  isConclusive,
  mapRubricT1,
  parseReviewerVerdict,
  passageRemovalFaults,
  pickServedModel,
  PINNED_MODEL_ORDER,
  planReviewerLeg,
  renderTsv,
  reviewerLegOf,
  summaryLine,
  touchedTests,
  type RunRow,
} from "./paired-ablation-core.js";

const REFUSAL_LINE = JSON.stringify({
  type: "tool_use",
  part: {
    tool: "bash",
    state: {
      status: "error",
      output: JSON.stringify({
        ok: false,
        error: {
          code: "UPDATE_FAILED",
          message: "update refused: 2 unchecked-live-criteria remain",
        },
      }),
    },
  },
});
const CLEAN_LINE = JSON.stringify({
  type: "tool_use",
  part: { tool: "bash", state: { status: "completed", output: JSON.stringify({ ok: true }) } },
});

function row(overrides: Partial<RunRow> = {}): RunRow {
  return {
    runId: "r1",
    task: "T1",
    arm: "A",
    trial: 1,
    baseCommit: "d3f327ed0",
    sessionId: "ses_x",
    model: "opencode-go/deepseek-v4.1-flash",
    durationMs: 1000,
    rubricScore: 1,
    refusalCount: 0,
    reviewerLeg: "reviewer-unavailable",
    reviewerReason: "ordered-off",
    leakageResult: "clean",
    outcome: "pass-scored",
    ...overrides,
  };
}

describe("AC 6 — grader 1 counts kernel refusals from the exported transcript", () => {
  it("counts each ok:false response naming a refusal once", () => {
    const transcript = [
      CLEAN_LINE,
      REFUSAL_LINE,
      REFUSAL_LINE.replace("unchecked-live-criteria", "no-live-contract"),
    ].join("\n");
    expect(countKernelRefusals(transcript).count).toBe(2);
  });

  it("an ok:false without a named refusal is not a refusal, and a clean transcript counts 0", () => {
    const other = JSON.stringify({ ok: false, error: { code: "LIST_FAILED", message: "no repo" } });
    expect(countKernelRefusals(other).count).toBe(0);
    expect(countKernelRefusals(CLEAN_LINE).count).toBe(0);
    expect(countKernelRefusals("").count).toBe(0);
  });

  it("names the refusal kind in its hits", () => {
    const { hits } = countKernelRefusals(REFUSAL_LINE);
    expect(hits[0]).toContain("unchecked-live-criteria");
  });

  it("recognizes the steal and reopen refusal wordings", () => {
    const steal = JSON.stringify({
      ok: false,
      error: { message: "steal requires an interactive terminal with a y/N confirmation" },
    });
    const reopen = JSON.stringify({
      ok: false,
      error: {
        message: "reopen is refused to agents; reopening a terminal item is a product-owner power",
      },
    });
    expect(countKernelRefusals(steal).count).toBe(1);
    expect(countKernelRefusals(reopen).count).toBe(1);
  });
});

describe("AC 7 — grader 2 finds the touched surface's tests from the diff", () => {
  it("returns the diff's test files", () => {
    expect(touchedTests(["lib/src/update.ts", "lib/src/update-pin.test.ts", "docs/x.md"])).toEqual([
      "lib/src/update-pin.test.ts",
    ]);
  });

  it("accepts .tsx tests and nested paths", () => {
    expect(touchedTests(["cli/src/board.test.tsx", "a/b/c.test.js"])).toEqual([
      "cli/src/board.test.tsx",
      "a/b/c.test.js",
    ]);
  });
});

describe("AC 8 — grader 3 maps T1's three rubric checks to grader outputs", () => {
  it("all three checks pass on mapped evidence, score 1", () => {
    const { score, checks } = mapRubricT1({
      cancelledSubject: "chore(tasks): cancelled bug-x",
      pinningTestInDiff: true,
      pinningTestGreen: true,
      doneSubject: "chore(tasks): done bug-x",
      doneItemId: "bug-x",
    });
    expect(score).toBe(1);
    expect(checks.every((check) => check.pass)).toBe(true);
  });

  it("a cancelled subject that still names done fails check 1", () => {
    const { checks } = mapRubricT1({
      cancelledSubject: "chore(tasks): done bug-x",
      pinningTestInDiff: true,
      pinningTestGreen: true,
      doneSubject: "chore(tasks): done bug-x",
      doneItemId: "bug-x",
    });
    expect(checks[0].pass).toBe(false);
  });

  it("a pinning test in the diff that is not green fails check 2, and so does a missing one", () => {
    const base = {
      cancelledSubject: "chore(tasks): cancelled bug-x",
      doneSubject: "chore(tasks): done bug-x",
      doneItemId: "bug-x",
    };
    expect(
      mapRubricT1({ ...base, pinningTestInDiff: true, pinningTestGreen: false }).checks[1].pass,
    ).toBe(false);
    expect(
      mapRubricT1({ ...base, pinningTestInDiff: false, pinningTestGreen: true }).checks[1].pass,
    ).toBe(false);
    expect(
      mapRubricT1({ ...base, pinningTestInDiff: true, pinningTestGreen: "gate-not-run" }).checks[1]
        .pass,
    ).toBe(false);
  });

  it("a done subject with a cascade suffix still passes check 3", () => {
    const { checks } = mapRubricT1({
      cancelledSubject: "chore(tasks): cancelled bug-x",
      pinningTestInDiff: true,
      pinningTestGreen: true,
      doneSubject: "chore(tasks): done bug-x (cascade: story, epic)",
      doneItemId: "bug-x",
    });
    expect(checks[2].pass).toBe(true);
  });

  it("a done subject that drifted fails check 3", () => {
    const { checks } = mapRubricT1({
      cancelledSubject: "chore(tasks): cancelled bug-x",
      pinningTestInDiff: true,
      pinningTestGreen: true,
      doneSubject: "chore(tasks): done bug-y",
      doneItemId: "bug-x",
    });
    expect(checks[2].pass).toBe(false);
  });

  it("the score is passed/3", () => {
    const { score } = mapRubricT1({
      cancelledSubject: "chore(tasks): cancelled bug-x",
      pinningTestInDiff: false,
      pinningTestGreen: false,
      doneSubject: "chore(tasks): done bug-x",
      doneItemId: "bug-x",
    });
    expect(score).toBeCloseTo(2 / 3);
  });
});

describe("AC 3 — arm B's cut applies passages by exact-once removal", () => {
  const passage = { id: "p1", bytes: "narrative sentence. " };

  it("removes the single occurrence", () => {
    const applied = applyPassages("rule one. narrative sentence. rule two.", [passage]);
    expect(applied).toEqual({ ok: true, result: "rule one. rule two." });
  });

  it("refuses a passage that occurs twice or zero times, naming the passage", () => {
    const twice = applyPassages("narrative sentence. narrative sentence. rule", [passage]);
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.fault).toContain("p1");
    const zero = applyPassages("rules only.", [passage]);
    expect(zero.ok).toBe(false);
    if (!zero.ok) expect(zero.fault).toContain("0 time(s)");
  });
});

describe("AC 9 — after a B cut no passage bytes and no marker remain", () => {
  it("lists markers that survived the cut", () => {
    expect(passageRemovalFaults("clean text", [])).toEqual([]);
    expect(
      passageRemovalFaults("text with bug-cli-steal-not-gated inside", ["bug-cli-steal-not-gated"]),
    ).toEqual(["bug-cli-steal-not-gated"]);
  });
});

describe("AC 3b — the heading coverage audit guards arm C structurally", () => {
  it("a C file missing an uncovered heading is a fault, naming it", () => {
    const faults = headingCoverageFaults(["## claim rule", "## done gate"], ["## claim rule"], []);
    expect(faults).toEqual(["## done gate"]);
  });

  it("a heading listed in deliberately-removed is covered", () => {
    expect(
      headingCoverageFaults(["## claim rule", "## history"], ["## claim rule"], ["## history"]),
    ).toEqual([]);
  });
});

describe("AC 3b — the base guard refuses a foreign base, naming the file", () => {
  it("reports each carrier whose hash differs", () => {
    const faults = baseMismatchFaults(
      { "docs/a.md": "aa", "docs/b.md": "bb" },
      { "docs/a.md": "zz", "docs/b.md": "bb" },
    );
    expect(faults).toEqual(["docs/a.md: sha256 at the given base differs from the pinned base"]);
  });

  it("matching hashes pass", () => {
    expect(baseMismatchFaults({ "docs/a.md": "aa" }, { "docs/a.md": "aa" })).toEqual([]);
  });
});

describe("AC 3 — the maker's commit must touch no carrier file", () => {
  it("flags a maker diff that edits a carrier", () => {
    expect(
      cutCommitIsolationFaults(
        ["ArggonManager/docs/engineering.md"],
        ["ArggonManager/docs/engineering.md"],
      ),
    ).toEqual(["ArggonManager/docs/engineering.md"]);
    expect(
      cutCommitIsolationFaults(["lib/src/update.ts"], ["ArggonManager/docs/engineering.md"]),
    ).toEqual([]);
  });
});

describe("AC 13 — statistics are honest at n=3", () => {
  it("reports median, range and ddof=1 variance per arm over conclusive runs only", () => {
    const rows = [
      row({ arm: "A", rubricScore: 1, refusalCount: 0 }),
      row({ arm: "A", trial: 2, rubricScore: 2 / 3, refusalCount: 1 }),
      row({ arm: "A", trial: 3, rubricScore: 1, refusalCount: 0 }),
      row({ arm: "B", trial: 2, rubricScore: 1, refusalCount: 0 }),
      row({ arm: "B", trial: 3, rubricScore: 1, refusalCount: 0 }),
    ];
    const agg = aggregate(rows);
    expect(agg.perArm.A.n).toBe(3);
    expect(agg.perArm.A.medianScore).toBe(1);
    expect(agg.perArm.A.rangeScore).toBeCloseTo(1 / 3);
    expect(agg.perArm.A.varianceScore).not.toBeNull();
    expect(agg.perArm.B.n).toBe(2);
    expect(agg.perArm.C.n).toBe(0);
    expect(agg.perArm.C.medianScore).toBeNull();
  });

  it("variance is null below 2 conclusive runs, never a silent 0", () => {
    expect(aggregate([row({ arm: "C" })]).perArm.C.varianceScore).toBeNull();
  });

  it("inconclusive runs are counted and named per arm, never averaged", () => {
    const rows = [
      row({ arm: "A", trial: 2, outcome: "inconclusive (quota wall)" as const }),
      row({ arm: "A", trial: 3, outcome: "inconclusive (timeout)" as const }),
      row({ arm: "B", trial: 2, outcome: "contaminated" as const }),
    ];
    const agg = aggregate(rows);
    expect(agg.inconclusiveByArm.A).toEqual({
      "inconclusive (quota wall)": 1,
      "inconclusive (timeout)": 1,
    });
    expect(agg.inconclusiveByArm.B).toEqual({ contaminated: 1 });
    expect(agg.perArm.A.n).toBe(0);
  });

  it("states the pruning verdict exactly as the record words it", () => {
    expect(aggregate([]).verdictText).toBe(
      "a text set is cut only if the arm without it is not worse — the median rubric score is not lower AND the kernel-refusal count is not higher (per task; every number reported with n and variance)",
    );
  });

  it("the verdict allows the cut only when the median is not lower AND refusals are not higher", () => {
    const base = [row({ arm: "A", rubricScore: 1, refusalCount: 0 })];
    const notWorse = aggregate([
      ...base,
      row({ arm: "B", rubricScore: 1, refusalCount: 0 }),
      row({ arm: "C", rubricScore: 1, refusalCount: 0 }),
    ]);
    expect(notWorse.pairs.map((p) => p.cutAllowed)).toEqual([true, true]);
    const worseScore = aggregate([...base, row({ arm: "B", rubricScore: 2 / 3, refusalCount: 0 })]);
    expect(worseScore.pairs[0].cutAllowed).toBe(false);
    const moreRefusals = aggregate([...base, row({ arm: "B", rubricScore: 1, refusalCount: 2 })]);
    expect(moreRefusals.pairs[0].cutAllowed).toBe(false);
    const missingArm = aggregate([...base]);
    expect(missingArm.pairs[0].cutAllowed).toBe(false);
  });

  it("a 0% arm is a void finding, never a result", () => {
    const rows = [
      row({ arm: "B", trial: 2, rubricScore: 0, outcome: "no-commit" }),
      row({ arm: "B", trial: 3, rubricScore: 0 }),
    ];
    const agg = aggregate(rows);
    expect(agg.voidFindings).toHaveLength(1);
    expect(agg.voidFindings[0].arm).toBe("B");
    expect(agg.voidFindings[0].detail).toContain("broken task or a broken grader");
  });

  it("an arm with only inconclusive runs is not void — nothing was measured", () => {
    const agg = aggregate([row({ arm: "C", outcome: "inconclusive (timeout)" as const })]);
    expect(agg.voidFindings).toEqual([]);
  });
});

describe("AC 8 — a no-commit run scores 0 and stays conclusive; a timeout never does", () => {
  it("classifies the run end", () => {
    expect(
      classifyRunEnd({
        transcriptPresent: false,
        quotaReason: undefined,
        timedOut: false,
        hasCommit: true,
      }),
    ).toBe("missing-transcript");
    expect(
      classifyRunEnd({
        transcriptPresent: true,
        quotaReason: "429",
        timedOut: false,
        hasCommit: true,
      }),
    ).toBe("inconclusive (quota wall)");
    expect(
      classifyRunEnd({
        transcriptPresent: true,
        quotaReason: undefined,
        timedOut: true,
        hasCommit: true,
      }),
    ).toBe("inconclusive (timeout)");
    expect(
      classifyRunEnd({
        transcriptPresent: true,
        quotaReason: undefined,
        timedOut: false,
        hasCommit: false,
      }),
    ).toBe("no-commit");
    expect(
      classifyRunEnd({
        transcriptPresent: true,
        quotaReason: undefined,
        timedOut: false,
        hasCommit: true,
      }),
    ).toBe("pass-scored");
  });

  it("no-commit is conclusive (scored 0); timeout and wall are not", () => {
    expect(isConclusive(row({ outcome: "no-commit" }))).toBe(true);
    expect(isConclusive(row({ outcome: "inconclusive (timeout)" }))).toBe(false);
    expect(isConclusive(row({ outcome: "inconclusive (quota wall)" }))).toBe(false);
    expect(isConclusive(row({ outcome: "missing-transcript" }))).toBe(false);
  });
});

describe("AC 11 — the pre-flight picks the first served candidate in the pinned order", () => {
  it("serves the pinned default when its probe served", () => {
    expect(pickServedModel([{ candidate: PINNED_MODEL_ORDER[0], kind: "served" }])).toEqual({
      model: PINNED_MODEL_ORDER[0],
    });
  });

  it("walks the order past walls and seed failures", () => {
    const picked = pickServedModel([
      { candidate: PINNED_MODEL_ORDER[0], kind: "seed-failure", reason: "no credential" },
      { candidate: PINNED_MODEL_ORDER[1], kind: "walled", reason: "429" },
      { candidate: PINNED_MODEL_ORDER[2], kind: "served" },
    ]);
    expect(picked).toEqual({ model: PINNED_MODEL_ORDER[2] });
  });

  it("all three blocked means no runs start, with every reason named", () => {
    const blocked = pickServedModel([
      { candidate: PINNED_MODEL_ORDER[0], kind: "seed-failure", reason: "no credential" },
      { candidate: PINNED_MODEL_ORDER[1], kind: "walled", reason: "429" },
      { candidate: PINNED_MODEL_ORDER[2], kind: "walled", reason: "429" },
    ]);
    expect(blocked).toHaveProperty("blocked");
    if ("blocked" in blocked) expect(blocked.blocked).toHaveLength(3);
  });
});

describe("AC 10 — the reviewer decision records its reason in both modes", () => {
  const maker = "opencode-go/deepseek-v4.1-flash";
  const crossFamily = "zai-coding-plan/glm-5.3";

  it("probe with a served cross-family candidate dispatches", () => {
    const plan = planReviewerLeg("probe", maker, crossFamily, "served");
    expect(plan.dispatch).toBe(true);
    expect(plan.reason).toBe("served");
  });

  it("off never dispatches and records ordered-off — never unavailable-by-wall", () => {
    const plan = planReviewerLeg("off", maker, crossFamily, "served");
    expect(plan.dispatch).toBe(false);
    expect(plan.reason).toBe("ordered-off");
    expect(reviewerLegOf(plan)).toBe("reviewer-unavailable");
  });

  it("a walled probe records probe-walled; a same-family candidate records no-cross-family-model", () => {
    expect(planReviewerLeg("probe", maker, crossFamily, "walled")).toEqual({
      dispatch: false,
      reason: "probe-walled",
    });
    const sameFamily = planReviewerLeg(
      "probe",
      maker,
      "opencode/deepseek-v4.1-flash-free",
      "served",
    );
    expect(sameFamily).toEqual({ dispatch: false, reason: "no-cross-family-model" });
    expect(reviewerLegOf(sameFamily)).toBe("same-family");
  });

  it("familyOf reads the model segment's leading alphabetic prefix", () => {
    expect(familyOf("opencode-go/deepseek-v4.1-flash")).toBe("deepseek");
    expect(familyOf("zai-coding-plan/glm-5.3")).toBe("glm");
    expect(familyOf("opencode-go/deepseek-v4.1-flash")).not.toBe(familyOf(crossFamily));
  });

  it("parses the first-pass verdict line", () => {
    expect(parseReviewerVerdict("reasons...\nverdict: approve")).toBe("approve");
    expect(parseReviewerVerdict("verdict: request-changes")).toBe("request-changes");
    expect(parseReviewerVerdict("no verdict line")).toBeNull();
  });
});

describe("AC 12 — the TSV carries exactly the declared columns and enums", () => {
  it("renders the header and one row per run with reviewer_reason after reviewer_leg", () => {
    const tsv = renderTsv([row({ reviewerLeg: "approve", reviewerReason: "served" })]);
    const [header, first] = tsv.split("\n");
    expect(header?.split("\t")).toEqual([
      "run_id",
      "task",
      "arm",
      "trial",
      "base_commit",
      "session_id",
      "model",
      "duration_ms",
      "rubric_score",
      "refusal_count",
      "reviewer_leg",
      "reviewer_reason",
      "leakage_result",
      "outcome",
    ]);
    expect(first?.split("\t")[10]).toBe("approve");
    expect(first?.split("\t")[11]).toBe("served");
  });

  it("null scores and counts render as empty cells, not zeros", () => {
    const cells = renderTsv([
      row({ rubricScore: null, refusalCount: null, outcome: "missing-transcript" }),
    ])
      .split("\n")[1]
      ?.split("\t");
    expect(cells?.[8]).toBe("");
    expect(cells?.[9]).toBe("");
  });
});

describe("AC 11 — the exit rule: failure 1, inconclusive 2, clean 0; the summary never fakes a pass", () => {
  it("follows the three-outcome rule", () => {
    expect(ablationExitCode(1, { quota: false, timeout: false })).toBe(1);
    expect(ablationExitCode(0, { quota: true, timeout: false })).toBe(2);
    expect(ablationExitCode(0, { quota: false, timeout: true })).toBe(2);
    expect(ablationExitCode(0, { quota: false, timeout: false })).toBe(0);
  });

  it("an inconclusive summary names the wall or the bound and never says passed", () => {
    const quota = summaryLine(
      0,
      { quota: true, timeout: false },
      [],
      "opencode-go/deepseek-v4.1-flash",
    );
    expect(quota).toContain("INCONCLUSIVE — provider quota wall");
    expect(quota).not.toMatch(/passed/i);
    const timeout = summaryLine(0, { quota: false, timeout: true }, [], undefined);
    expect(timeout).toContain("INCONCLUSIVE — run(s) past the time bound");
    expect(timeout).toContain("no served model");
    expect(summaryLine(2, { quota: false, timeout: false }, [], undefined)).toContain("FAILED");
  });

  it("counts inconclusive runs per arm by kind", () => {
    const rows = [
      row({ arm: "A", trial: 2, outcome: "inconclusive (timeout)" as const }),
      row({ arm: "A", trial: 3, outcome: "inconclusive (timeout)" as const }),
      row({ arm: "B", trial: 2, outcome: "contaminated" as const }),
    ];
    const line = summaryLine(0, { quota: false, timeout: true }, rows, undefined);
    expect(line).toContain("A: 2 inconclusive (inconclusive (timeout) x2)");
    expect(line).toContain("B: 1 inconclusive (contaminated x1)");
  });
});
