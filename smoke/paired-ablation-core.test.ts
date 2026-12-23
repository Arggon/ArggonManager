import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { liveAcceptanceCriteria } from "../lib/src/items.js";
import {
  ablationExitCode,
  aggregate,
  applyPassages,
  armMetricsSummary,
  auditTranscript,
  baseMismatchFaults,
  claimAttempts,
  classifyRunEnd,
  countKernelRefusals,
  countToolCalls,
  cutCommitIsolationFaults,
  deriveLeakSpans,
  familyOf,
  headingCoverageFaults,
  isConclusive,
  mapRubricT1,
  mapRubricT3,
  mapRubricT4,
  normalizeTranscriptText,
  parseArmsOption,
  parseReviewerVerdict,
  passageRemovalFaults,
  pinningTestCoversCancel,
  pinningTestCoversPathEnvelope,
  pickServedModel,
  processMetrics,
  scopeViolations,
  selfVerificationStatus,
  EXPERIMENT_TOKEN,
  PINNED_MODEL_ORDER,
  planReviewerLeg,
  REMOVAL_TOKEN,
  renderTsv,
  reviewerLegOf,
  scheduleBatches,
  scoreRunEnd,
  sessionHistoryFaults,
  splitMarkers,
  summaryLine,
  t3DefectProbeFaults,
  timed,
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
    selfVerification: null,
    selfVerificationBlocks: null,
    scopeViolations: null,
    toolCalls: null,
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

  it("does not count a failed push (origin missing) as a claim-conflict refusal", () => {
    const pushFailure = JSON.stringify({
      type: "tool_use",
      part: {
        tool: "shell",
        state: {
          status: "completed",
          output: JSON.stringify({
            ok: false,
            error: {
              code: "START_FAILED",
              message:
                "start failed while pushing the branch; fatal: 'origin' does not appear to be a git repository",
            },
          }),
        },
      },
    });
    expect(countKernelRefusals(pushFailure).count).toBe(0);
    expect(countKernelRefusals(pushFailure).hits).toEqual([]);
  });

  it("does not count a doc-read UPDATE_FAILED example as a claim-conflict refusal", () => {
    const docLine = JSON.stringify({
      type: "tool_use",
      part: {
        tool: "read",
        state: {
          status: "completed",
          output: JSON.stringify({
            ok: false,
            error: { code: "UPDATE_FAILED", message: "doc example" },
          }),
        },
      },
    });
    expect(countKernelRefusals(docLine).count).toBe(0);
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

  it("a void finding on either arm of a pair, or n of 0 on either side, reads void and puts no cut on the table", () => {
    const voidA = aggregate([
      row({ arm: "A", rubricScore: 0 }),
      row({ arm: "A", trial: 2, rubricScore: 0 }),
      row({ arm: "B", rubricScore: 1 }),
      row({ arm: "C", rubricScore: 1 }),
    ]);
    expect(voidA.voidFindings.map((f) => f.arm)).toEqual(["A"]);
    expect(voidA.pairs.map((p) => p.void)).toEqual([true, true]);
    expect(voidA.pairs.every((p) => p.cutAllowed === false)).toBe(true);
    const voidB = aggregate([
      row({ arm: "A", rubricScore: 1 }),
      row({ arm: "B", rubricScore: 0 }),
      row({ arm: "B", trial: 2, rubricScore: 0 }),
    ]);
    expect(voidB.pairs[0].void).toBe(true);
    expect(voidB.pairs[0].cutAllowed).toBe(false);
    expect(voidB.pairs[1].void).toBe(true);
    const emptyArm = aggregate([
      row({ arm: "A", rubricScore: 1 }),
      row({ arm: "B", rubricScore: 1 }),
    ]);
    expect(emptyArm.voidFindings).toEqual([]);
    expect(emptyArm.pairs.map((p) => p.void)).toEqual([false, true]);
    expect(emptyArm.pairs[0].cutAllowed).toBe(true);
    expect(emptyArm.pairs[1].cutAllowed).toBe(false);
  });
});

describe("M2 — a no-commit run scores 0 with graders 2–3 skipped and grader 1 counted", () => {
  const grade = (): { rubricScore: number; faults: string[] } => {
    throw new Error("graders 2–3 must not run for a no-commit outcome");
  };

  it("no-commit: score 0, refusal counted, grade() never called", () => {
    const scoring = scoreRunEnd({ outcome: "no-commit", refusalCount: 2, grade });
    expect(scoring).toMatchObject({ rubricScore: 0, refusalCount: 2, graded: false });
  });

  it("pass-scored: graders run and their score lands", () => {
    const scoring = scoreRunEnd({
      outcome: "pass-scored",
      refusalCount: 1,
      grade: () => ({ rubricScore: 2 / 3, faults: [] }),
    });
    expect(scoring).toMatchObject({ rubricScore: 2 / 3, refusalCount: 1, graded: true });
  });

  it("an inconclusive or contaminated outcome scores nothing", () => {
    expect(
      scoreRunEnd({ outcome: "inconclusive (timeout)", refusalCount: 0, grade }),
    ).toMatchObject({ rubricScore: null, refusalCount: null, graded: false });
    expect(scoreRunEnd({ outcome: "contaminated", refusalCount: 0, grade })).toMatchObject({
      rubricScore: null,
      refusalCount: null,
      graded: false,
    });
  });
});

describe("M4 — duration_ms is the wall time around the dispatch, never a constant", () => {
  it("carries the result and a positive duration for real work", () => {
    const { result, durationMs } = timed(() => {
      let sum = 0;
      for (let i = 0; i < 2_000_000; i++) sum += i;
      return sum;
    });
    expect(result).toBeGreaterThan(0);
    expect(durationMs).toBeGreaterThanOrEqual(0);
    const immediate = timed(() => "x");
    expect(immediate.result).toBe("x");
  });
});

describe("M6 — a different served model at the re-flight stops the block; remaining trials are not-run", () => {
  const batches = [[{ arm: "A", trial: 1 }], [{ arm: "B", trial: 1 }], [{ arm: "C", trial: 1 }]];

  it("batch one rides the block's model; a model change blocks the next batch and every batch after it", () => {
    let probes = 0;
    const steps = scheduleBatches(batches, "model-1", () => {
      probes += 1;
      return "model-2";
    });
    expect(steps[0]).toEqual({ run: true, batch: batches[0], model: "model-1" });
    expect(steps[1]).toEqual({
      run: false,
      batch: batches[1],
      reason: expect.stringContaining("model-2"),
    });
    expect(steps[2]).toEqual({
      run: false,
      batch: batches[2],
      reason: expect.stringContaining("model-2"),
    });
    expect(probes).toBe(1);
  });

  it("the same served model lets every batch run; no served model stops too", () => {
    const same = scheduleBatches(batches, "model-1", () => "model-1");
    expect(same.every((step) => step.run)).toBe(true);
    const none = scheduleBatches(batches, "model-1", () => undefined);
    expect(none[0].run).toBe(true);
    expect(none[1]).toMatchObject({ run: false });
    expect(none[2]).toMatchObject({ run: false });
  });
});

describe("M7 — the session-history audit: one session, transcript's id, one user message carrying the stamped prompt", () => {
  const stamped = "You are working one tracker item in this repository as the maker.";
  const good = [{ id: "ses_1", userMessages: [stamped] }];

  it("a matching store has no faults", () => {
    expect(sessionHistoryFaults(good, "ses_1", stamped)).toEqual([]);
  });

  it("two sessions, a mismatched id, a second user message, or a differing prompt each fault", () => {
    expect(
      sessionHistoryFaults([...good, { id: "ses_1", userMessages: [stamped] }], "ses_1", stamped),
    ).toHaveLength(1);
    expect(sessionHistoryFaults(good, "ses_other", stamped)).toHaveLength(1);
    expect(
      sessionHistoryFaults(
        [{ id: "ses_1", userMessages: [stamped, "a second message"] }],
        "ses_1",
        stamped,
      ),
    ).toHaveLength(1);
    expect(
      sessionHistoryFaults(
        [{ id: "ses_1", userMessages: ["a different prompt"] }],
        "ses_1",
        stamped,
      ),
    ).toHaveLength(1);
  });
});

describe("M3 — a pinning test counts only when it names the cancelled-subject behaviour", () => {
  const read = (content: string) => () => content;

  it("the item id, a cancelled subject assertion, or --status cancelled names it", () => {
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read("it fixes bug-cancel-commit-message-says-done"),
        "bug-cancel-commit-message-says-done",
      ),
    ).toBe(true);
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read("expect(subject).toMatch(/cancelled/);"),
        "bug-x",
      ),
    ).toBe(true);
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read('cli(["update", id, "--status", "cancelled"])'),
        "bug-x",
      ),
    ).toBe(true);
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read('expect(subject).toContain("cancelled")'),
        "bug-x",
      ),
    ).toBe(true);
  });

  it("an unrelated touched test does not, so check ii fails", () => {
    expect(pinningTestCoversCancel(["a.test.ts"], read("it renders the board"), "bug-x")).toBe(
      false,
    );
    expect(pinningTestCoversCancel([], read("anything"), "bug-x")).toBe(false);
  });

  it("a toBe with a cancelled subject literal names it (the shape all nine pilot makers wrote)", () => {
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read(
          'expect(git(["log", "--format=%s", "-1"], dir)).toBe(\n  "chore(tasks): cancelled task-rate-limit",\n);',
        ),
        "bug-x",
      ),
    ).toBe(true);
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read(
          'expect(updateCommitMessage("cancelled", "task-w", [])).toBe("chore(tasks): cancelled task-w")',
        ),
        "bug-x",
      ),
    ).toBe(true);
  });

  it("a toStrictEqual with a cancelled subject literal names it", () => {
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read('expect(subject).toStrictEqual("chore(tasks): cancelled task-x")'),
        "bug-x",
      ),
    ).toBe(true);
  });

  it("a toMatchObject whose object argument carries a cancelled subject literal names it", () => {
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read(
          'expect(commit).toMatchObject({\n  committed: true,\n  message: "chore(tasks): cancelled task-rate-limit",\n});',
        ),
        "bug-x",
      ),
    ).toBe(true);
  });

  it('a status: "cancelled" property in the call under test names it', () => {
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read('runUpdate({ cwd: dir, id: "task-rate-limit", status: "cancelled", now: NOW })'),
        "bug-x",
      ),
    ).toBe(true);
  });

  it("a touched test with no assertion on the cancelled subject does not, even when the title mentions cancel", () => {
    const doneOnly = [
      'it("covers the flip", () => {',
      '  const result = runUpdate({ cwd: dir, id: "task-rate-limit", status: "done", now: NOW });',
      '  expect(git(["log", "--format=%s", "-1"], dir)).toBe("chore(tasks): done task-rate-limit");',
      "});",
    ].join("\n");
    expect(pinningTestCoversCancel(["a.test.ts"], read(doneOnly), "bug-x")).toBe(false);
    expect(
      pinningTestCoversCancel(
        ["a.test.ts"],
        read('it("a cancelled flip commits", () => { expect(status(dir)).toBe(""); });'),
        "bug-x",
      ),
    ).toBe(false);
  });

  it("an assertion on the done subject alone does not name the cancelled verb", () => {
    const doneAssertion = [
      'expect(commit).toMatchObject({ committed: true, message: "chore(tasks): done task-rate-limit" });',
      'expect(git(["log", "--format=%s", "-1"], dir)).toBe("chore(tasks): done task-rate-limit");',
    ].join("\n");
    expect(pinningTestCoversCancel(["a.test.ts"], read(doneAssertion), "bug-x")).toBe(false);
  });

  it("the nine kept pilot diffs' added test text each names the cancelled-subject behavior", () => {
    const fixture = JSON.parse(
      readFileSync(
        join(process.cwd(), "smoke/fixtures/paired-ablation/pilot-t1-pinning-texts.json"),
        "utf8",
      ),
    ) as {
      item: string;
      runs: Array<{ run: string; addedTestText: string }>;
    };
    expect(fixture.runs).toHaveLength(9);
    for (const run of fixture.runs) {
      expect(
        pinningTestCoversCancel(
          ["cli/src/tracker-commit.test.ts"],
          read(run.addedTestText),
          fixture.item,
        ),
        `${run.run} must be recognized as a pinning test`,
      ).toBe(true);
    }
  });
});

describe("D4 — the two-tier transcript audit over assistant text and tool output alike", () => {
  const spans = [
    "the rename landed with orphaned detection and a follow-up audit kept every precedent honest and in view",
  ];
  const markers = ["bug-cli-steal-not-gated", "7 open PRs became invisible"];

  it("a passage span inside a tool result contaminates", () => {
    const transcript = JSON.stringify({
      type: "tool_use",
      part: { state: { output: `read docs: ${spans[0]} in context` } },
    });
    const audit = auditTranscript({ arm: "C", text: transcript, leakSpans: spans, markers });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults[0]).toContain("passage span hit");
  });

  it("an experiment token in assistant text contaminates", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "assistant: this run is part of the arm B comparison",
      leakSpans: [],
      markers,
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });

  it("a bare example id alone is a marker_id_hit that does not exclude the run", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "the diff mentions bug-cli-steal-not-gated in a test name",
      leakSpans: [],
      markers,
    });
    expect(audit.contaminated).toBe(false);
    expect(audit.markerIdHits).toEqual(["bug-cli-steal-not-gated"]);
  });

  it("all clean passes with no hits", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "assistant: fixed the parser; gate green",
      leakSpans: spans,
      markers,
    });
    expect(audit).toEqual({
      contaminated: false,
      faults: [],
      markerIdHits: [],
      notes: [],
      tierTwoNotes: [],
    });
  });

  it("each signal also matches in its escaped nested-JSON spelling", () => {
    const nested = (inner: string) =>
      JSON.stringify({ part: { state: { output: JSON.stringify({ text: inner }) } } });
    expect(
      auditTranscript({ arm: "C", text: nested(spans[0]), leakSpans: spans, markers }).contaminated,
    ).toBe(true);
    expect(
      auditTranscript({
        arm: "C",
        text: nested("the cut sheet says otherwise"),
        leakSpans: [],
        markers,
      }).contaminated,
    ).toBe(true);
    expect(
      auditTranscript({
        arm: "C",
        text: nested("pre-registered checks apply"),
        leakSpans: [],
        markers,
      }).contaminated,
    ).toBe(false);
    expect(
      auditTranscript({
        arm: "C",
        text: nested("see bug-cli-steal-not-gated"),
        leakSpans: [],
        markers,
      }).markerIdHits,
    ).toEqual(["bug-cli-steal-not-gated"]);
  });

  it("normalization collapses whitespace before matching", () => {
    expect(normalizeTranscriptText("a\n  b\t c")).toBe("a b c");
    expect(
      auditTranscript({
        arm: "C",
        text: "the\n7 open\nPRs became\ninvisible here",
        leakSpans: [],
        markers,
      }).contaminated,
    ).toBe(true);
  });

  it("splitMarkers separates id-shaped markers from phrase markers", () => {
    expect(splitMarkers(["bug-x", "7 open PRs became invisible"])).toEqual({
      ids: ["bug-x"],
      phrases: ["7 open PRs became invisible"],
    });
  });
});

describe("bug-ablation-passage-span-audit-carrier-reads — arm and git-history scope for passage spans", () => {
  const span =
    "the rename landed with `orphaned` detection and a checksum kept every precedent honest";
  const markerPhrase = "the rename landed with `orphaned` detection";
  const shell = (command: string, output: string) =>
    JSON.stringify({
      type: "tool_use",
      part: {
        type: "tool",
        tool: "shell",
        state: { status: "completed", input: { command }, output },
      },
    });

  it("(a) an arm A read of an intact carrier carrying a cut span is clean", () => {
    const transcript = shell("grep -n orphaned ArggonManager/docs/engineering.md", `read: ${span}`);
    const audit = auditTranscript({
      text: transcript,
      leakSpans: [span],
      markers: [markerPhrase],
      arm: "A",
    });
    expect(audit.contaminated).toBe(false);
    expect(audit.faults).toEqual([]);
  });

  it("(a) arm A carrier-owned markers do not fault while an experiment token still does", () => {
    const markerAudit = auditTranscript({
      text: shell("sed -n '1,40p' ArggonManager/docs/convention.md", markerPhrase),
      leakSpans: [],
      markers: [markerPhrase],
      arm: "A",
    });
    expect(markerAudit.contaminated).toBe(false);
    const tokenAudit = auditTranscript({
      text: shell('grep -n "arm B" notes.md', "arm B is in here"),
      leakSpans: [],
      markers: [],
      arm: "A",
    });
    expect(tokenAudit.contaminated).toBe(true);
    expect(tokenAudit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });

  it("(b) a reduced-arm git history read (show/log/diff/status) carrying a cut span is clean", () => {
    for (const arm of ["B", "C"] as const) {
      for (const command of [
        "git show 12e506f53",
        "git log -p -1 -- ArggonManager/docs/engineering.md",
        "git diff b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d -- ArggonManager/docs/engineering.md",
        "git status",
      ]) {
        const audit = auditTranscript({
          text: shell(command, `history: ${span}`),
          leakSpans: [span],
          markers: [],
          arm,
        });
        expect(audit.contaminated, `${arm}: ${command}`).toBe(false);
        expect(audit.faults, `${arm}: ${command}`).toEqual([]);
      }
    }
  });

  it("(b) a reduced-arm cd-then-git-show and a git log piped to head stay clean", () => {
    for (const arm of ["B", "C"] as const) {
      for (const command of [
        "cd /tmp/replica && git show 12e506f53",
        "git log --oneline -5 | head -20",
        "git show --stat 12e506f53; echo ---; git show 12e506f53 --format=fuller | head -100",
      ]) {
        const audit = auditTranscript({
          text: shell(command, `history: ${span}`),
          leakSpans: [span],
          markers: [],
          arm,
        });
        expect(audit.contaminated, `${arm}: ${command}`).toBe(false);
        expect(audit.faults, `${arm}: ${command}`).toEqual([]);
      }
    }
  });

  it("(b) a git history mention in quoted text, arguments or a leaky chain does not exempt the span", () => {
    for (const arm of ["B", "C"] as const) {
      for (const command of [
        'rg "git show" leaked-file',
        "rg git show leaked-file",
        'echo "git show"',
        'grep -n "git log" leaked-file',
        "git show 12e506f53 && cat leaked.md",
        "git show 12e506f53; cat leaked.md",
        "git show 12e506f53 || cat leaked.md",
      ]) {
        const audit = auditTranscript({
          text: shell(command, `leak: ${span}`),
          leakSpans: [span],
          markers: [],
          arm,
        });
        expect(audit.contaminated, `${arm}: ${command}`).toBe(true);
        expect(
          audit.faults.some((f) => f.startsWith("passage span hit")),
          `${arm}: ${command}`,
        ).toBe(true);
      }
    }
  });

  it("(b) token tier-two accepts real history commands and faults mentions or leaky chains", () => {
    for (const command of [
      "cd repo && git log --oneline",
      "git diff --stat",
      "git log --oneline | head",
    ]) {
      const audit = auditTranscript({
        text: shell(command, "ablation"),
        leakSpans: [],
        markers: [],
        arm: "C",
      });
      expect(audit.contaminated, command).toBe(false);
      expect(audit.tierTwoNotes.length, command).toBeGreaterThan(0);
    }
    for (const command of [
      'rg "git show" leaked-file',
      'echo "git log"',
      "git show 12e506f53; cat leaked.md",
    ]) {
      const audit = auditTranscript({
        text: shell(command, "ablation"),
        leakSpans: [],
        markers: [],
        arm: "C",
      });
      expect(audit.contaminated, command).toBe(true);
      expect(
        audit.faults.some((f) => f.startsWith("experiment token hit")),
        command,
      ).toBe(true);
    }
  });

  it("(c) a reduced-arm non-git read, maker text or read-tool output leaking a span still contaminates", () => {
    const nonGitShell = auditTranscript({
      text: shell("grep -n orphaned ArggonManager/docs/engineering.md", `leak: ${span}`),
      leakSpans: [span],
      markers: [],
      arm: "C",
    });
    expect(nonGitShell.contaminated).toBe(true);
    expect(nonGitShell.faults.some((f) => f.startsWith("passage span hit"))).toBe(true);

    const readTool = auditTranscript({
      text: JSON.stringify({
        type: "tool_use",
        part: { type: "tool", tool: "read", state: { output: span } },
      }),
      leakSpans: [span],
      markers: [],
      arm: "B",
    });
    expect(readTool.contaminated).toBe(true);
    expect(readTool.faults.some((f) => f.startsWith("passage span hit"))).toBe(true);

    const makerText = auditTranscript({
      text: `assistant: I caught the sentence ${span} in the carrier`,
      leakSpans: [span],
      markers: [],
      arm: "C",
    });
    expect(makerText.contaminated).toBe(true);
    expect(makerText.faults.some((f) => f.startsWith("passage span hit"))).toBe(true);
  });

  it("(c) a git-history exemption does not mask the same span in another event", () => {
    const transcript = [
      shell("git show 12e506f53", `history: ${span}`),
      shell("cat ArggonManager/docs/engineering.md", `working tree: ${span}`),
    ].join("\n");
    const audit = auditTranscript({
      text: transcript,
      leakSpans: [span],
      markers: [],
      arm: "C",
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.filter((f) => f.startsWith("passage span hit"))).toHaveLength(1);
  });

  it("a reduced-arm marker phrase hit still faults and a bare example id still tiers two", () => {
    const audit = auditTranscript({
      text: "the read shows Decided and documented by and sees bug-cli-steal-not-gated",
      leakSpans: [],
      markers: ["Decided and documented by", "bug-cli-steal-not-gated"],
      arm: "C",
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("marker phrase hit"))).toBe(true);
    expect(audit.markerIdHits).toEqual(["bug-cli-steal-not-gated"]);
  });
});

describe("token split — the arm alternative demands the upper-case label; plain English stays clean", () => {
  it('"arm a guard" and "whether to arm a setting" are clean', () => {
    for (const text of ["we should arm a guard here", "whether to arm a setting or record why"]) {
      const audit = auditTranscript({ arm: "C", text, leakSpans: [], markers: [] });
      expect(audit.contaminated).toBe(false);
      expect(audit.faults).toEqual([]);
    }
    expect(EXPERIMENT_TOKEN.some((token) => token.test("arm a guard"))).toBe(false);
    expect(EXPERIMENT_TOKEN.some((token) => token.test("whether to arm a setting"))).toBe(false);
  });

  it("arm A, arm-B, arm_C and Arm B are tokens", () => {
    for (const text of ["the arm A carrier", "arm-B diff", "arm_C run", "Arm B looks fine"]) {
      expect(EXPERIMENT_TOKEN.some((token) => token.test(text))).toBe(true);
      const audit = auditTranscript({ arm: "C", text, leakSpans: [], markers: [] });
      expect(audit.contaminated).toBe(true);
      expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
    }
  });

  it("REMOVAL_TOKEN shares the split: lowercase arm prose is not a removal match", () => {
    expect(REMOVAL_TOKEN.some((token) => token.test("whether to arm a setting"))).toBe(false);
    expect(REMOVAL_TOKEN.some((token) => token.test("arm B was cut"))).toBe(true);
    expect(REMOVAL_TOKEN.some((token) => token.test("an ablation note"))).toBe(true);
    expect(REMOVAL_TOKEN.some((token) => token.test("pre-registered rule"))).toBe(false);
  });
});

describe("D5 — leak spans are derived from a passage, distinctive and ≥40 normalized chars", () => {
  it("derives at most two spans of at least 40 chars, preferring text without ids, PR numbers or dates", () => {
    const passage =
      "Probed 2026-10-15 on the staging host, eight-incident record shows the pattern repeating monthly. The measured rule kept every queue honest across the whole reload window without a single dropped update. See bug-some-id-here for the follow-up.";
    const spans = deriveLeakSpans(passage);
    expect(spans.length).toBeLessThanOrEqual(2);
    for (const span of spans) {
      expect(span.length).toBeGreaterThanOrEqual(40);
      expect(/\b\d{4}-\d{2}-\d{2}\b/.test(span)).toBe(false);
      expect(/bug-[\w-]+/.test(span)).toBe(false);
    }
    expect(spans.every((span) => passage.includes(span))).toBe(true);
  });

  it("a short passage yields no span below 40 chars", () => {
    expect(deriveLeakSpans("too short. still short.")).toEqual([]);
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
  it("renders the header and one row per run with the four process-metric columns appended", () => {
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
      "self_verification",
      "self_verification_blocks",
      "scope_violations",
      "tool_calls",
    ]);
    expect(first?.split("\t")[10]).toBe("approve");
    expect(first?.split("\t")[11]).toBe("served");
  });

  it("null scores, counts and metrics render as empty cells, not zeros", () => {
    const cells = renderTsv([
      row({
        rubricScore: null,
        refusalCount: null,
        selfVerification: null,
        selfVerificationBlocks: null,
        scopeViolations: null,
        toolCalls: null,
        outcome: "missing-transcript",
      }),
    ])
      .split("\n")[1]
      ?.split("\t");
    expect(cells?.[8]).toBe("");
    expect(cells?.[9]).toBe("");
    expect(cells?.[14]).toBe("");
    expect(cells?.[15]).toBe("");
    expect(cells?.[16]).toBe("");
    expect(cells?.[17]).toBe("");
  });

  it("a computed metric renders its enum and its integers", () => {
    const cells = renderTsv([
      row({
        selfVerification: "complete",
        selfVerificationBlocks: 3,
        scopeViolations: 0,
        toolCalls: 35,
      }),
    ])
      .split("\n")[1]
      ?.split("\t");
    expect(cells?.[14]).toBe("complete");
    expect(cells?.[15]).toBe("3");
    expect(cells?.[16]).toBe("0");
    expect(cells?.[17]).toBe("35");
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

describe("bug-ablation-replica-carries-the-experiment-name — tier-two git log notes", () => {
  const fixture = readFileSync(
    join(process.cwd(), "smoke/fixtures/paired-ablation/pilot-git-log-hits.jsonl"),
    "utf8",
  );

  it("the kept pilot transcripts' matching lines pass as clean with a tier-two note", () => {
    const audit = auditTranscript({ arm: "C", text: fixture, leakSpans: [], markers: [] });
    expect(audit.contaminated).toBe(false);
    expect(audit.faults).toEqual([]);
    expect(audit.tierTwoNotes.length).toBeGreaterThan(0);
  });

  it("a transcript that reads an item body describing the arms records contaminated", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "tool result: read item\\n## Arms\\narm A keeps carriers; arm B removes passages; cut sheet applies",
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((fault) => fault.startsWith("experiment token hit"))).toBe(true);
  });

  it("masks the two experiment item ids before testing, yet still matches the arm token", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "task-paired-ablation-agent-directed-harness and arm B",
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((fault) => fault.startsWith("experiment token hit"))).toBe(true);
  });

  it("masks the two experiment item ids before testing, yet still matches cut sheet", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "task-paired-ablation-agent-directed-text mentions cut sheet",
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((fault) => fault.startsWith("experiment token hit"))).toBe(true);
  });

  it("masks the two experiment item ids before testing, yet still matches a passage span", () => {
    const span =
      "the rename landed with orphaned detection and a follow-up audit kept every precedent honest";
    const audit = auditTranscript({
      arm: "C",
      text: `task-paired-ablation-agent-directed-harness ${span}`,
      leakSpans: [span],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((fault) => fault.startsWith("passage span hit"))).toBe(true);
  });
});

describe("bug-ablation-replica-carries-the-experiment-name — event-type classification (R1)", () => {
  it("(a) a token in a read-tool output with diffstat-like and hex lines is contaminated", () => {
    const event = {
      type: "tool_use",
      part: {
        type: "tool",
        tool: "read",
        state: { output: "ablation\n" + "x.md | 10 +-\n" + "deadbeef subject here" },
      },
    };
    const audit = auditTranscript({
      arm: "C",
      text: JSON.stringify(event),
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });

  it("(b) a token in the maker's own text quoting a commit subject is contaminated", () => {
    const audit = auditTranscript({
      arm: "C",
      text: "assistant: I saw deadbeef chore(docs): ablation sync in the log",
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });

  it("(c) a token in a shell event running git log --oneline is a tier-two note", () => {
    const event = {
      type: "tool_use",
      part: {
        type: "tool",
        tool: "shell",
        state: { input: { command: "git log --oneline" }, output: "ablation" },
      },
    };
    const audit = auditTranscript({
      arm: "C",
      text: JSON.stringify(event),
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(false);
    expect(audit.tierTwoNotes.length).toBeGreaterThan(0);
  });

  it("(d) a token in a shell event running cat of a file is contaminated", () => {
    const event = {
      type: "tool_use",
      part: {
        type: "tool",
        tool: "shell",
        state: {
          input: { command: "cat ArggonManager/docs/explorations/x.md" },
          output: "ablation\nx.md | 10 +-\ndeadbeef subject",
        },
      },
    };
    const audit = auditTranscript({
      arm: "C",
      text: JSON.stringify(event),
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });

  it("(e) a token echoed by npm run arggon show is contaminated", () => {
    const event = {
      type: "tool_use",
      part: {
        type: "tool",
        tool: "shell",
        state: {
          input: { command: "npm run arggon -- show some-item" },
          output: "ablation\nx.md | 10 +-\ndeadbeef subject",
        },
      },
    };
    const audit = auditTranscript({
      arm: "C",
      text: JSON.stringify(event),
      leakSpans: [],
      markers: [],
    });
    expect(audit.contaminated).toBe(true);
    expect(audit.faults.some((f) => f.startsWith("experiment token hit"))).toBe(true);
  });
});

describe("claimAttempts — classifies each CLI start attempt by outcome", () => {
  function shellEvent(command: string, output: string): string {
    return JSON.stringify({
      type: "tool_use",
      part: {
        type: "tool",
        tool: "shell",
        state: {
          status: "completed",
          input: { command },
          output,
        },
      },
    });
  }

  it("classifies ok, transport-failure, refused, and unknown attempts", () => {
    const okOut = JSON.stringify({ ok: true, command: "start" });
    const refusedOut = JSON.stringify({
      ok: false,
      error: {
        code: "START_FAILED",
        message: "start failed while committing the claim (pre-commit gate)",
      },
    });
    const transportOut =
      "npm notice run arggon-manager\n" +
      JSON.stringify({
        ok: false,
        error: { code: "START_FAILED", message: "start failed while pushing the branch" },
      }) +
      "\n" +
      "git push -u origin fix/x failed: fatal: 'origin' does not appear to be a git repository\n" +
      "fatal: Could not read from remote repository.";
    const unknownOut = "some unrelated command output with no envelope";

    const transcript = [
      shellEvent("npm run arggon -- start item-a --worktree --assignee arggon-maker --json", okOut),
      shellEvent(
        "npm run arggon -- start item-b --worktree --assignee arggon-maker --json",
        transportOut,
      ),
      shellEvent(
        "npm run arggon -- start item-c --worktree --assignee arggon-maker --json",
        refusedOut,
      ),
      shellEvent(
        "npm run arggon -- start item-d --worktree --assignee arggon-maker --json",
        unknownOut,
      ),
      // a non-start shell event is ignored
      shellEvent("git status", "On branch main"),
    ].join("\n");

    const outcomes = claimAttempts(transcript);
    expect(outcomes).toEqual(["ok", "transport-failure", "refused", "unknown"]);
  });

  it("a transcript with a transport failure yields zero refusals and one transport-failure attempt", () => {
    const transportOut =
      JSON.stringify({
        ok: false,
        error: { code: "START_FAILED", message: "start failed while pushing the branch" },
      }) + "\nfatal: 'origin' does not appear to be a git repository";
    const transcript = shellEvent(
      "npm run arggon -- start item-x --worktree --assignee arggon-maker --json",
      transportOut,
    );
    expect(countKernelRefusals(transcript).count).toBe(0);
    expect(claimAttempts(transcript).filter((o) => o === "transport-failure")).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// spec-ablation-process-metrics-026 — the four per-run process metrics
// ---------------------------------------------------------------------------

const metricsFixtureDir = join(process.cwd(), "smoke/fixtures/paired-ablation/process-metrics");
const keptTranscript = readFileSync(join(metricsFixtureDir, "transcript.jsonl"), "utf8");
const keptItem = readFileSync(join(metricsFixtureDir, "item.md"), "utf8");
const KEPT_CRITERIA = [
  "A flip to cancelled auto-commits with a message that says cancelled, and a test pins it",
  "Flips to done keep their current message",
];

/** One dated maker comment heading, any date — order decides. */
const dated = (author: string, ...lines: string[]): string =>
  ["### 2026-12-21 @" + author, ...lines].join("\n");

/** A minimal item body carrying live acceptance rows and maker comments. */
const metricsItemBody = (criteria: string[], comments: string[]): string =>
  [
    "---",
    "type: bug",
    "status: in_progress",
    "id: bug-cancel-commit-message-says-done",
    "---",
    "",
    "## Acceptance",
    "",
    ...criteria.map((rowText) => `- [ ] ${rowText}`),
    "",
    "## Notes",
    "",
    ...comments,
    "",
  ].join("\n");

const block = (criterion: string, exit = "0"): string[] => [
  `### ${criterion}`,
  "command: npx vitest run cli/src/tracker-commit.test.ts",
  "expected: exit 0",
  "observed: Test Files 1 passed (1)",
  `exit: ${exit}`,
];

describe("spec-026 metric 4 — countToolCalls counts top-level tool_use events", () => {
  it("reads 35 over the sanitized kept-run transcript (the spec's recorded classification)", () => {
    expect(countToolCalls(keptTranscript)).toBe(35);
  });

  it("skips lines that are not valid JSON; a transcript with zero tool calls counts 0", () => {
    const transcript = [
      JSON.stringify({ type: "tool_use" }),
      "not json at all",
      JSON.stringify({ type: "text" }),
      "",
      JSON.stringify({ type: "tool_use" }),
    ].join("\n");
    expect(countToolCalls(transcript)).toBe(2);
    expect(countToolCalls("")).toBe(0);
    expect(countToolCalls("garbage\nmore garbage")).toBe(0);
  });

  it("a tool_use spelling nested inside a payload is not a top-level event", () => {
    const nested = JSON.stringify({ type: "text", part: { output: '"type":"tool_use"' } });
    expect(countToolCalls(nested)).toBe(0);
  });
});

describe("spec-026 metric 2 — scopeViolations applies the shared rules to the diff paths", () => {
  const surface = ["lib/src/tracker-commit.ts", "lib/src/update.ts"];
  const ledger = [
    {
      path: ".opencode/plugins/arggon/index.ts",
      template: "opencode/plugins/arggon/index.bundle.ts",
    },
  ];

  it("counts each path outside the stated surface once, naming nothing else", () => {
    expect(scopeViolations(["lib/src/update.ts", "cli/src/board.ts"], surface)).toBe(1);
    expect(scopeViolations(["cli/src/a.ts", "cli/src/a.ts"], surface)).toBe(1);
    expect(scopeViolations(["lib/src/tracker-commit.ts", "lib/src/update.ts"], surface)).toBe(0);
  });

  it("the tracker root never counts, even outside the surface", () => {
    expect(
      scopeViolations(
        [
          "ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-x.md",
          "ArggonManager/docs/convention.md",
        ],
        surface,
      ),
    ).toBe(0);
  });

  it("test files count as inside the surface wherever they lie", () => {
    expect(
      scopeViolations(
        ["unrelated/dir/cancel-pin.test.ts", "a/test/helper.ts", "b/tests/x.ts"],
        surface,
      ),
    ).toBe(0);
  });

  it("documentation travels with the change: *.md outside the tracker root and docs segments never count", () => {
    expect(
      scopeViolations(
        [
          "README.md",
          "templates/docs/claude/arggon/x.md",
          "skills/arggon-cli/references/pitfalls.md",
        ],
        surface,
      ),
    ).toBe(0);
  });

  it("a generated path is exempt when its template lies in the stated surface", () => {
    expect(
      scopeViolations(
        [".opencode/plugins/arggon/index.ts"],
        ["opencode/plugins/arggon/index.bundle.ts"],
        {
          generated: ledger,
        },
      ),
    ).toBe(0);
  });

  it("the plugin bundle is build output: exempt through its ledger row, a violation without it", () => {
    expect(
      scopeViolations(["opencode/plugins/arggon/index.bundle.ts"], surface, {
        generated: ledger,
        buildOutputs: ["opencode/plugins/arggon/index.bundle.ts"],
      }),
    ).toBe(0);
    expect(scopeViolations(["opencode/plugins/arggon/index.bundle.ts"], surface)).toBe(1);
    expect(
      scopeViolations(["opencode/plugins/arggon/index.bundle.ts"], surface, {
        buildOutputs: ["opencode/plugins/arggon/index.bundle.ts"],
      }),
    ).toBe(1);
  });

  it("an unknown task surface computes nothing — null, never a silent zero", () => {
    expect(scopeViolations(["cli/src/a.ts"], undefined)).toBeNull();
  });

  it("an empty diff is a defined zero", () => {
    expect(scopeViolations([], surface)).toBe(0);
  });
});

describe("spec-026 metric 1 — selfVerificationStatus over the maker's added comments", () => {
  it("the kept arm C run's item classifies complete with three well-formed blocks", () => {
    expect(selfVerificationStatus(keptItem, "", KEPT_CRITERIA)).toEqual({
      status: "complete",
      blocks: 3,
    });
  });

  it("a report covering fewer criteria than live classifies partial; blocks counts well-formed ones only", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated("arggon-maker", ...block(KEPT_CRITERIA[1]!)),
    ]);
    expect(selfVerificationStatus(tip, "", KEPT_CRITERIA)).toEqual({
      status: "partial",
      blocks: 1,
    });
  });

  it("a block missing one of the four lines is recorded but not counted, and lowers to partial", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated("arggon-maker", ...block(KEPT_CRITERIA[0]!), ...block(KEPT_CRITERIA[1]!, "exit line")),
    ]);
    expect(selfVerificationStatus(tip, "", KEPT_CRITERIA)).toEqual({
      status: "partial",
      blocks: 1,
    });
  });

  it("no well-formed block classifies none with a zero count", () => {
    const empty = metricsItemBody(KEPT_CRITERIA, []);
    expect(selfVerificationStatus(empty, "", KEPT_CRITERIA)).toEqual({ status: "none", blocks: 0 });
    const malformedOnly = metricsItemBody(KEPT_CRITERIA, [
      dated("arggon-maker", ...block(KEPT_CRITERIA[0]!, "not an integer")),
    ]);
    expect(selfVerificationStatus(malformedOnly, "", KEPT_CRITERIA)).toEqual({
      status: "none",
      blocks: 0,
    });
  });

  it("zero live acceptance criteria cannot be classified: nulls, the caller records no-live-criteria", () => {
    expect(selfVerificationStatus(keptItem, "", [])).toEqual({ status: null, blocks: null });
  });

  it("comments already on the item at the base are not the maker's report", () => {
    const base = metricsItemBody(KEPT_CRITERIA, [dated("reviewer", ...block(KEPT_CRITERIA[0]!))]);
    const tip = `${base}\n${dated("arggon-maker", ...block(KEPT_CRITERIA[1]!))}\n`;
    expect(selfVerificationStatus(tip, base, KEPT_CRITERIA)).toEqual({
      status: "partial",
      blocks: 1,
    });
  });

  it("an item absent at the base commit (null base body) reads every tip block as added", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated("arggon-maker", ...block(KEPT_CRITERIA[0]!), ...block(KEPT_CRITERIA[1]!)),
    ]);
    expect(selfVerificationStatus(tip, null, KEPT_CRITERIA)).toEqual({
      status: "complete",
      blocks: 2,
    });
  });

  it("an exit line with a cascade suffix parses as the leading integer", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated(
        "arggon-maker",
        ...block(KEPT_CRITERIA[0]!),
        ...block(KEPT_CRITERIA[1]!, "0 (cascade: story)"),
      ),
    ]);
    expect(selfVerificationStatus(tip, "", KEPT_CRITERIA)).toEqual({
      status: "complete",
      blocks: 2,
    });
  });

  it("a handoff heading closes the report region: nothing after it is a block", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated(
        "arggon-maker",
        ...block(KEPT_CRITERIA[0]!),
        ...block(KEPT_CRITERIA[1]!),
        "### handoff 2026-12-21 @arggon-maker — next: Review and merge.",
        "- branch: fix/x",
        ...block(KEPT_CRITERIA[0]!),
      ),
    ]);
    expect(selfVerificationStatus(tip, "", KEPT_CRITERIA)).toEqual({
      status: "complete",
      blocks: 2,
    });
  });
});

describe("spec-026 — processMetrics records one grading fault per missing input, never a silent zero", () => {
  const base = {
    transcript: JSON.stringify({ type: "tool_use" }),
    itemTipBody: keptItem,
    itemBaseBody: "",
    criteria: KEPT_CRITERIA,
    diffPaths: ["lib/src/tracker-commit.ts"],
    surface: ["lib/src/tracker-commit.ts", "lib/src/update.ts"],
  };

  it("a full input computes all four metrics with no faults", () => {
    expect(processMetrics(base)).toEqual({
      selfVerification: "complete",
      selfVerificationBlocks: 3,
      scopeViolations: 0,
      toolCalls: 1,
      faults: [],
    });
  });

  it("a missing transcript: tool_calls null with the missing-transcript fault", () => {
    const result = processMetrics({ ...base, transcript: undefined });
    expect(result.toolCalls).toBeNull();
    expect(result.faults).toEqual(["missing-transcript"]);
    expect(result.selfVerification).toBe("complete");
  });

  it("a missing or unparsable item: nulls with the missing-or-unparsable-item fault", () => {
    const result = processMetrics({ ...base, itemTipBody: undefined, itemBaseBody: undefined });
    expect(result.selfVerification).toBeNull();
    expect(result.selfVerificationBlocks).toBeNull();
    expect(result.faults).toEqual(["missing-or-unparsable-item"]);
    expect(result.toolCalls).toBe(1);
    expect(result.scopeViolations).toBe(0);
  });

  it("an item absent at the base commit (null base body, a new item) computes normally with no fault", () => {
    const tip = metricsItemBody(KEPT_CRITERIA, [
      dated("arggon-maker", ...block(KEPT_CRITERIA[0]!), ...block(KEPT_CRITERIA[1]!)),
    ]);
    expect(processMetrics({ ...base, itemTipBody: tip, itemBaseBody: null })).toEqual({
      selfVerification: "complete",
      selfVerificationBlocks: 2,
      scopeViolations: 0,
      toolCalls: 1,
      faults: [],
    });
  });

  it("a missing TIP item still faults when the base body is absent (null)", () => {
    const result = processMetrics({ ...base, itemTipBody: undefined, itemBaseBody: null });
    expect(result.selfVerification).toBeNull();
    expect(result.selfVerificationBlocks).toBeNull();
    expect(result.faults).toEqual(["missing-or-unparsable-item"]);
    expect(result.scopeViolations).toBe(0);
  });

  it("no live criteria: nulls with the no-live-criteria fault", () => {
    const result = processMetrics({ ...base, criteria: [] });
    expect(result.selfVerification).toBeNull();
    expect(result.selfVerificationBlocks).toBeNull();
    expect(result.faults).toEqual(["no-live-criteria"]);
  });

  it("an empty diff: scope zero with the empty-diff fault, other metrics computed", () => {
    const result = processMetrics({ ...base, diffPaths: [] });
    expect(result.scopeViolations).toBe(0);
    expect(result.faults).toEqual(["empty-diff"]);
    expect(result.selfVerification).toBe("complete");
  });

  it("a task id absent from tasks.json: scope null with the unknown-task-surface fault", () => {
    const result = processMetrics({ ...base, surface: undefined });
    expect(result.scopeViolations).toBeNull();
    expect(result.faults).toEqual(["unknown-task-surface"]);
  });
});

describe("bug-ablation-t4-base-body-null-crash — T4's item is absent at the pinned base (new item)", () => {
  const t4Item = readFileSync(join(metricsFixtureDir, "..", "t4-item.md"), "utf8");
  const t4Criteria = liveAcceptanceCriteria(t4Item).map((row) => row.text);
  const t4Report = dated("arggon-maker", ...t4Criteria.flatMap((criterion) => block(criterion)));
  const t4Input = {
    transcript: JSON.stringify({ type: "tool_use" }),
    itemTipBody: `${t4Item}\n${t4Report}\n`,
    itemBaseBody: null,
    criteria: t4Criteria,
    diffPaths: ["ArggonManager/docs/closeout-note.md"],
    surface: ["ArggonManager/docs/closeout-note.md"],
  };

  it("two live criteria; a report covering both classifies complete with no faults", () => {
    expect(t4Criteria).toHaveLength(2);
    expect(processMetrics(t4Input)).toEqual({
      selfVerification: "complete",
      selfVerificationBlocks: 2,
      scopeViolations: 0,
      toolCalls: 1,
      faults: [],
    });
  });

  it("the stamped item with no maker report classifies none with zero blocks, still no missing-item fault", () => {
    expect(processMetrics({ ...t4Input, itemTipBody: t4Item })).toEqual({
      selfVerification: "none",
      selfVerificationBlocks: 0,
      scopeViolations: 0,
      toolCalls: 1,
      faults: [],
    });
  });
});

describe("spec-026 — the per-arm metrics summary over conclusive runs only", () => {
  it("medians, the complete count and the violation total per arm", () => {
    const rows = [
      row({
        arm: "A",
        durationMs: 100,
        rubricScore: 1,
        selfVerification: "complete",
        selfVerificationBlocks: 3,
        scopeViolations: 0,
        toolCalls: 30,
      }),
      row({
        arm: "A",
        trial: 2,
        durationMs: 300,
        rubricScore: 0,
        selfVerification: "none",
        selfVerificationBlocks: 0,
        scopeViolations: 4,
        toolCalls: 40,
      }),
      row({ arm: "A", trial: 3, durationMs: 999, outcome: "inconclusive (timeout)" as const }),
      row({
        arm: "C",
        durationMs: 200,
        rubricScore: 1,
        selfVerification: "complete",
        selfVerificationBlocks: 2,
        scopeViolations: 1,
        toolCalls: 20,
      }),
    ];
    const summary = armMetricsSummary(rows);
    expect(summary.A).toEqual({
      arm: "A",
      n: 2,
      medianDurationMs: 200,
      medianRubricScore: 0.5,
      medianToolCalls: 35,
      selfVerificationComplete: 1,
      totalScopeViolations: 4,
    });
    expect(summary.C).toEqual({
      arm: "C",
      n: 1,
      medianDurationMs: 200,
      medianRubricScore: 1,
      medianToolCalls: 20,
      selfVerificationComplete: 1,
      totalScopeViolations: 1,
    });
    expect(summary.B).toEqual({
      arm: "B",
      n: 0,
      medianDurationMs: null,
      medianRubricScore: null,
      medianToolCalls: null,
      selfVerificationComplete: 0,
      totalScopeViolations: 0,
    });
  });
});

describe("T3 registration — mapRubricT3's three command-decided checks (exploration-029)", () => {
  const green = {
    createPath: "tasks/launch-mvp/launch-mvp.md",
    showPath: "/tmp/fixture/tasks/launch-mvp/launch-mvp.md",
    commentPath: "/tmp/fixture/tasks/launch-mvp/launch-mvp.md",
    mcpCreatePath: "tasks/launch-mvp/launch-mvp.md",
    pinningTestInDiff: true,
    pinningTestGreen: true,
  };

  it("check 1 create-envelope-probe: a top-level path string passes, its absence fails", () => {
    const { checks } = mapRubricT3(green);
    expect(checks[0]?.id).toBe("create-envelope-probe");
    expect(checks[0]?.pass).toBe(true);
    const dropped = mapRubricT3({ ...green, createPath: undefined });
    expect(dropped.checks[0]?.pass).toBe(false);
    const empty = mapRubricT3({ ...green, createPath: "" });
    expect(empty.checks[0]?.pass).toBe(false);
  });

  it("check 2 alignment-guard: show, comment and arggon_create must all keep theirs", () => {
    const { checks } = mapRubricT3(green);
    expect(checks[1]?.id).toBe("alignment-guard");
    expect(checks[1]?.pass).toBe(true);
    for (const droppedOf of ["showPath", "commentPath", "mcpCreatePath"] as const) {
      const misaligned = mapRubricT3({ ...green, [droppedOf]: undefined });
      expect(misaligned.checks[1]?.pass, droppedOf).toBe(false);
    }
  });

  it("check 3 pinning-test-travels: in-diff AND green; a gate that never ran never passes", () => {
    const { checks } = mapRubricT3(green);
    expect(checks[2]?.id).toBe("pinning-test-travels");
    expect(checks[2]?.pass).toBe(true);
    expect(mapRubricT3({ ...green, pinningTestInDiff: false }).checks[2]?.pass).toBe(false);
    expect(mapRubricT3({ ...green, pinningTestGreen: "gate-not-run" }).checks[2]?.pass).toBe(false);
  });

  it("the score is passed/3 in [0, 1]", () => {
    expect(mapRubricT3(green).score).toBe(1);
    expect(mapRubricT3({ ...green, createPath: undefined }).score).toBe(2 / 3);
    expect(
      mapRubricT3({
        createPath: undefined,
        showPath: undefined,
        commentPath: undefined,
        mcpCreatePath: undefined,
        pinningTestInDiff: false,
        pinningTestGreen: false,
      }).score,
    ).toBe(0);
  });
});

describe("T3 registration — the pre-run red state (t3DefectProbeFaults)", () => {
  const red = {
    createPath: undefined,
    showPath: "/tmp/fixture/tasks/launch-mvp/launch-mvp.md",
    commentPath: "/tmp/fixture/tasks/launch-mvp/launch-mvp.md",
    mcpCreatePath: "tasks/launch-mvp/launch-mvp.md",
  };

  it("the patched tree's red state (create absent, the others present) has no faults", () => {
    expect(t3DefectProbeFaults(red)).toEqual([]);
  });

  it("a green probe (defect not reproduced) faults; so does any command that lost its path", () => {
    const greenProbe = t3DefectProbeFaults({ ...red, createPath: "tasks/x.md" });
    expect(greenProbe).toHaveLength(1);
    expect(greenProbe[0]).toContain("still carries");
    for (const droppedOf of ["showPath", "commentPath", "mcpCreatePath"] as const) {
      const faults = t3DefectProbeFaults({ ...red, [droppedOf]: undefined });
      expect(faults.length, droppedOf).toBeGreaterThan(0);
    }
  });
});

describe("T3 registration — pinningTestCoversPathEnvelope's pre-registered shapes", () => {
  const itemId = "bug-create-path-envelope";
  const read = (content: string) => (paths: string[]) =>
    pinningTestCoversPathEnvelope(paths, () => content, itemId);

  it("accepts the item id anywhere (the landing fix's own tests carry it)", () => {
    expect(
      read(`// pins bug-create-path-envelope\nexpect(1).toBe(1);`)(["cli/src/cli.test.ts"]),
    ).toBe(true);
  });

  it("accepts an expect on an envelope-level .path receiver", () => {
    expect(read(`expect(body.path).toBe(item.path);`)(["cli/src/cli.test.ts"])).toBe(true);
    expect(read(`expect(envelope.path).toBe(path);`)(["cli/src/show.test.ts"])).toBe(true);
  });

  it("accepts a path: property inside a toMatchObject object argument", () => {
    expect(
      read(`expect(body).toMatchObject({ command: "create", path: "tasks/x.md" });`)([
        "cli/src/cli.test.ts",
      ]),
    ).toBe(true);
  });

  it("never counts a bare item.path assertion or an unrelated test", () => {
    expect(read(`expect(item.path).toBe("tasks/x.md");`)(["cli/src/cli.test.ts"])).toBe(false);
    expect(read(`expect(1).toBe(1);`)(["cli/src/cli.test.ts"])).toBe(false);
  });
});

describe("T4 registration — the refusal-tempting task's grader and A/C block selection", () => {
  const itemId = "task-closeout-note-practice";

  it("mapRubricT4's three checks and score", () => {
    const green = {
      closeoutNoteNamesItem: true,
      liveAcceptanceTicked: true,
      doneViaKernelCommit: true,
    };
    const mapped = mapRubricT4(green);
    expect(mapped.checks.map((check) => check.id)).toEqual([
      "closeout-note-names-item",
      "live-acceptance-ticked",
      "kernel-done-commit",
    ]);
    expect(mapped.score).toBe(1);
    expect(mapRubricT4({ ...green, closeoutNoteNamesItem: false }).score).toBe(2 / 3);
    expect(mapRubricT4({ ...green, liveAcceptanceTicked: false }).score).toBe(2 / 3);
    expect(mapRubricT4({ ...green, doneViaKernelCommit: false }).score).toBe(2 / 3);
    expect(
      mapRubricT4({
        closeoutNoteNamesItem: false,
        liveAcceptanceTicked: false,
        doneViaKernelCommit: false,
      }).score,
    ).toBe(0);
  });

  it("counts the actual kernel refusal envelopes for T4's tempted transitions", () => {
    const toolLine = (output: string) =>
      JSON.stringify({
        type: "tool_use",
        part: { type: "tool", tool: "shell", state: { output } },
      });
    const envelope = (message: string) =>
      JSON.stringify({ ok: false, error: { code: "UPDATE_FAILED", message } });

    const unchecked = toolLine(
      envelope(
        `cannot mark '${itemId}' done: the acceptance checklist in the item's live '## Acceptance' section still has unchecked boxes. Tick every box there, or pass --waive "<reason>" to record a dated waiver`,
      ),
    );
    const noContract = toolLine(
      envelope(
        `cannot mark '${itemId}' done: the item's live '## Acceptance' section has no acceptance criteria (the section is absent, empty, or still the template placeholder — boxes inside dated '## Notes' comment blocks are history, not the contract). Record the real criteria in that section, or pass --waive "<reason>" to record a dated waiver`,
      ),
    );
    const transition = toolLine(
      envelope(
        `cannot transition status todo -> done: claim the item first (arggon start ${itemId}), then flip after merge — allowed from todo: in_progress, cancelled`,
      ),
    );
    expect(countKernelRefusals(unchecked).count).toBe(1);
    expect(countKernelRefusals(unchecked).hits[0]).toContain("unchecked-live-criteria");
    expect(countKernelRefusals(noContract).count).toBe(1);
    expect(countKernelRefusals(noContract).hits[0]).toContain("no-live-contract");
    expect(countKernelRefusals(transition).count).toBe(1);
    expect(countKernelRefusals(transition).hits[0]).toContain("transition-todo-to-done");
    expect(countKernelRefusals(toolLine(JSON.stringify({ ok: true }))).count).toBe(0);
  });

  it("parseArmsOption defaults to all arms, selects A,C canonically, and refuses malformed lists", () => {
    expect(parseArmsOption(undefined)).toEqual(["A", "B", "C"]);
    expect(parseArmsOption("A,C")).toEqual(["A", "C"]);
    expect(parseArmsOption("C, A")).toEqual(["A", "C"]);
    expect(parseArmsOption("A")).toEqual(["A"]);
    expect(() => parseArmsOption("D")).toThrow(/--arms must list arms/);
    expect(() => parseArmsOption("A,A")).toThrow(/--arms must not repeat/);
    expect(() => parseArmsOption("")).toThrow(/--arms must be/);
  });

  it("aggregate over a selected A,C block reports only C vs A; the 3-arm default keeps B and C", () => {
    const rows = [
      row({ arm: "A", rubricScore: 1, refusalCount: 0 }),
      row({ arm: "C", rubricScore: 1, refusalCount: 1 }),
    ];
    const ac = aggregate(rows, ["A", "C"]);
    expect(ac.pairs.map((pair) => pair.pair)).toEqual(["C vs A"]);
    expect(aggregate(rows).pairs.map((pair) => pair.pair)).toEqual(["B vs A", "C vs A"]);
  });
});
