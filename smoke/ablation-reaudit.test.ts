import { describe, expect, it } from "vitest";
import { reauditOne, regradeT1, runsTsvDurations } from "./ablation-reaudit.js";

describe("reauditOne — model-free session-history re-audit", () => {
  const stamped = "You are working one tracker item in this repository as the maker.";

  it("clean when the store has one session whose user message starts with the stamped prompt", () => {
    const result = reauditOne({
      stampedPrompt: stamped,
      sessionId: "ses_1",
      sessions: [{ id: "ses_1", userMessages: [stamped] }],
    });
    expect(result.clean).toBe(true);
    expect(result.faults).toEqual([]);
  });

  it("faults when the session id differs", () => {
    const result = reauditOne({
      stampedPrompt: stamped,
      sessionId: "ses_other",
      sessions: [{ id: "ses_1", userMessages: [stamped] }],
    });
    expect(result.clean).toBe(false);
    expect(result.faults).toHaveLength(1);
  });

  it("faults when there is no session id in the transcript", () => {
    const result = reauditOne({
      stampedPrompt: stamped,
      sessionId: undefined,
      sessions: [{ id: "ses_1", userMessages: [stamped] }],
    });
    expect(result.clean).toBe(false);
    expect(result.faults).toContain("no session id in the transcript");
  });
});

describe("regradeT1 — model-free rubric re-grade over a kept run", () => {
  const base = {
    itemId: "bug-x",
    vitestGreen: true as const,
    cancelledSubject: "chore(tasks): done task-probe-cancel",
    doneSubject: "chore(tasks): done task-probe-done",
    doneItemId: "task-probe-done",
  };
  const pinningText = {
    path: "cli/src/tracker-commit.test.ts",
    content:
      'expect(git(["log", "--format=%s", "-1"], dir)).toBe("chore(tasks): cancelled task-rate-limit");',
  };

  it("a run the old detector missed now passes check ii, so the score rises", () => {
    const result = regradeT1({ ...base, testTexts: [pinningText] });
    expect(result.pinningTestInDiff).toBe(true);
    expect(result.score).toBe(2 / 3);
    expect(result.checks.find((c) => c.id === "pinning-test-travels")?.pass).toBe(true);
    expect(result.checks.find((c) => c.id === "cancelled-subject")?.pass).toBe(false);
    expect(result.checks.find((c) => c.id === "done-subject-kept")?.pass).toBe(true);
  });

  it("a touched test with no cancelled assertion keeps check ii failing", () => {
    const result = regradeT1({
      ...base,
      testTexts: [{ path: "a.test.ts", content: 'expect(render()).toContain("board");' }],
    });
    expect(result.pinningTestInDiff).toBe(false);
    expect(result.score).toBe(1 / 3);
  });

  it("a done-only assertion does not satisfy the cancelled verb", () => {
    const result = regradeT1({
      ...base,
      testTexts: [
        {
          path: "a.test.ts",
          content:
            'expect(git(["log", "--format=%s", "-1"], dir)).toBe("chore(tasks): done task-rate-limit");',
        },
      ],
    });
    expect(result.pinningTestInDiff).toBe(false);
    expect(result.score).toBe(1 / 3);
  });

  it("a pinning test whose vitest gate never ran keeps check ii failing", () => {
    const result = regradeT1({
      ...base,
      vitestGreen: "gate-not-run",
      testTexts: [pinningText],
    });
    expect(result.pinningTestInDiff).toBe(true);
    expect(result.score).toBe(1 / 3);
  });
});

describe("runsTsvDurations — reads the recorded duration column from a block's runs.tsv", () => {
  it("maps run_id to duration_ms and skips missing or non-numeric cells", () => {
    const tsv = [
      "run_id\tarm\tduration_ms\toutcome",
      "T1-t1-a\tA\t1234\tpass-scored",
      "T1-t2-b\tB\t\tnot-run",
      "T1-t3-c\tC\tnot-a-number\tcontaminated",
    ].join("\n");
    expect(runsTsvDurations(tsv)).toEqual({ "T1-t1-a": 1234 });
  });

  it("a runs.tsv without a duration_ms column maps nothing", () => {
    expect(runsTsvDurations("run_id\toutcome\nx\tpass-scored")).toEqual({});
  });
});
