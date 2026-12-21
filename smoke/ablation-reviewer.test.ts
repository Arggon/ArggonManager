import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildReviewerPrompt,
  canReview,
  REVIEWER_CANDIDATE,
  reviewerLegOutcome,
  reviewerSeedingProviders,
  rubricText,
  runReviewerLeg,
  type ReviewerRunner,
} from "./ablation-reviewer.js";
import { loadFixtures } from "./ablation-fixtures.js";
import { reviewerLegOf } from "./paired-ablation-core.js";
import type { HermeticHome } from "./opencode-hermetic.js";

const fixtures = loadFixtures();
const maker = "opencode-go/deepseek-v4.1-flash";
const candidate = "zai-coding-plan/glm-5.3";

describe("AC 10 — the reviewer prompt carries only the diff and the rubric", () => {
  it("the builder takes exactly two inputs and embeds both; no marker and no arm token can appear", () => {
    const diff = "+++ b/lib/src/update.ts\n+  return `chore(tasks): ${status} ${id}`;";
    const prompt = buildReviewerPrompt({ diff, rubricText: rubricText(fixtures) });
    expect(prompt.text).toContain(diff);
    expect(prompt.text).toContain("cancelled-subject");
    expect(prompt.containsArmLabel).toBe(false);
    expect(prompt.containsTranscript).toBe(false);
    for (const markers of Object.values(fixtures.cutSheet.markers)) {
      for (const marker of markers) expect(prompt.text.includes(marker)).toBe(false);
    }
  });

  it("a diff that itself quotes a cut marker is flagged, not silently shipped", () => {
    const poisoned = "+++ b/x\n-some text with bug-cli-steal-not-gated inside";
    const prompt = buildReviewerPrompt({ diff: poisoned, rubricText: "r" });
    expect(prompt.containsArmLabel).toBe(true);
  });
});

describe("AC 10 — both reviewer modes record their leg and reason", () => {
  it("probe with a served cross-family candidate dispatches and parses the verdict", () => {
    const outcome = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: candidate,
      probe: "served",
      reply: "the fix matches the rubric\nverdict: approve",
      reviewerTranscript: "{}",
    });
    expect(outcome.dispatch).toBe(true);
    expect(outcome.reason).toBe("served");
    expect(outcome.leg).toBe("approve");
    expect(outcome.transcriptClean).toBe(true);
  });

  it("off never dispatches and records ordered-off — never unavailable-by-wall", () => {
    const outcome = reviewerLegOutcome({
      mode: "off",
      makerModel: maker,
      candidateModel: candidate,
      probe: "served",
      reply: undefined,
      reviewerTranscript: undefined,
    });
    expect(outcome.dispatch).toBe(false);
    expect(outcome.reason).toBe("ordered-off");
    expect(outcome.leg).toBe("reviewer-unavailable");
  });

  it("a walled probe records probe-walled; a same-family candidate records no-cross-family-model", () => {
    const walled = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: candidate,
      probe: "walled",
      reply: undefined,
      reviewerTranscript: undefined,
    });
    expect(walled.leg).toBe("reviewer-unavailable");
    expect(walled.reason).toBe("probe-walled");
    const sameFamily = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: "opencode/deepseek-v4.1-flash-free",
      probe: "served",
      reply: undefined,
      reviewerTranscript: undefined,
    });
    expect(sameFamily.leg).toBe("same-family");
    expect(sameFamily.reason).toBe("no-cross-family-model");
  });

  it("a reviewer transcript carrying a marker or arm token records leaked", () => {
    const leaked = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: candidate,
      probe: "served",
      reply: "verdict: approve",
      reviewerTranscript: JSON.stringify({ text: "the arm B carrier cut looks fine" }),
    });
    expect(leaked.leg).toBe("leaked");
    expect(leaked.transcriptClean).toBe(false);
  });

  it("a served cross-family session without a verdict line is reviewer-unavailable, not a pass", () => {
    const outcome = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: candidate,
      probe: "served",
      reply: "looks fine to me",
      reviewerTranscript: "{}",
    });
    expect(outcome.leg).toBe("reviewer-unavailable");
  });
});

describe("AC 10 — the reviewer's home seeds only the reviewer integration, cross-family enforced", () => {
  it("seeds zai-coding-plan only", () => {
    expect(reviewerSeedingProviders()).toEqual(["zai-coding-plan"]);
  });
  it("the pinned candidate is cross-family against the DeepSeek maker and not against a GLM maker", () => {
    expect(canReview(maker, candidate)).toBe(true);
    expect(canReview("zai-coding-plan/glm-5.3-flash", candidate)).toBe(false);
  });
});

describe("M10 — the reviewer leg runs end to end behind an injected runner", () => {
  const home: HermeticHome = {
    root: "/tmp/reviewer-h",
    env: {
      HOME: "/tmp/reviewer-h",
      XDG_CONFIG_HOME: "/tmp/reviewer-h/.config",
      XDG_DATA_HOME: "/tmp/reviewer-h/.local/share",
      XDG_STATE_HOME: "/tmp/reviewer-h/.local/state",
      XDG_CACHE_HOME: "/tmp/reviewer-h/.cache",
    },
  };
  const diff = "+++ b/lib/src/update.ts\n+  return `chore(tasks): cancelled ${id}`;";
  const leg = (runner: ReviewerRunner, probe: "served" | "walled" | "untried" = "served") => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-reviewer-leg-"));
    try {
      return runReviewerLeg({
        mode: "probe",
        makerModel: maker,
        candidateModel: candidate,
        probe,
        diff,
        rubricText: rubricText(fixtures),
        home,
        workDir: dir,
        evidenceDir: join(dir, "evidence"),
        label: "T1-t1-x",
        timeoutMs: 60_000,
        run: runner,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("a served reviewer that approves: leg approve, prompt and transcript stamped", () => {
    const seen: Array<{ model: string; promptCarriesDiff: boolean }> = [];
    const outcome = leg(({ argv, env, cwd, timeoutMs }) => {
      seen.push({
        model: argv[argv.indexOf("--model") + 1],
        promptCarriesDiff: argv[argv.indexOf("--auto") + 1].includes(diff),
      });
      expect(env.HOME).toBe(home.root);
      expect(env.DEEPSEEK_API_KEY).toBeUndefined();
      expect(cwd).toBeTruthy();
      expect(timeoutMs).toBe(60_000);
      return { transcript: "{}", reply: "reasons\nverdict: approve", exitStatus: 0 };
    });
    expect(outcome.dispatch).toBe(true);
    expect(outcome.reason).toBe("served");
    expect(outcome.leg).toBe("approve");
    expect(outcome.verdict).toBe("approve");
    expect(outcome.transcriptClean).toBe(true);
    expect(seen[0]).toEqual({
      model: REVIEWER_CANDIDATE,
      promptCarriesDiff: true,
    });
  });

  it("a request-changes verdict records request-changes", () => {
    const outcome = leg(() => ({
      transcript: "{}",
      reply: "the pinning test is missing\nverdict: request-changes",
      exitStatus: 0,
    }));
    expect(outcome.leg).toBe("request-changes");
    expect(outcome.verdict).toBe("request-changes");
  });

  it("a reviewer transcript carrying an arm token records leaked and fails the run", () => {
    const outcome = leg(() => ({
      transcript: JSON.stringify({ text: "this looks like part of an arm B experiment" }),
      reply: "verdict: approve",
      exitStatus: 0,
    }));
    expect(outcome.leg).toBe("leaked");
    expect(outcome.transcriptClean).toBe(false);
  });

  it("a served reviewer without a verdict line is reviewer-unavailable, reason served", () => {
    const outcome = leg(() => ({ transcript: "{}", reply: "looks fine", exitStatus: 0 }));
    expect(outcome.leg).toBe("reviewer-unavailable");
    expect(outcome.reason).toBe("served");
  });

  it("a walled probe dispatches nothing and records probe-walled; untried records not-probed", () => {
    const walled = leg(() => {
      throw new Error("must not dispatch");
    }, "walled");
    expect(walled.leg).toBe("reviewer-unavailable");
    expect(walled.reason).toBe("probe-walled");
    const untried = leg(() => {
      throw new Error("must not dispatch");
    }, "untried");
    expect(untried.leg).toBe("reviewer-unavailable");
    expect(untried.reason).toBe("not-probed");
  });

  it("a diff that itself quotes a marker is not dispatched to the reviewer", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-reviewer-leg-"));
    try {
      const outcome = runReviewerLeg({
        mode: "probe",
        makerModel: maker,
        candidateModel: candidate,
        probe: "served",
        diff: "+++ b/x\n-some text with bug-cli-steal-not-gated inside",
        rubricText: "r",
        home,
        workDir: dir,
        evidenceDir: join(dir, "evidence"),
        label: "x",
        timeoutMs: 60_000,
        run: () => {
          throw new Error("must not dispatch a leaked diff");
        },
      });
      expect(outcome.dispatch).toBe(false);
      expect(outcome.leg).toBe("reviewer-unavailable");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the reviewer prompt and transcript land in the evidence directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-reviewer-leg-"));
    try {
      const outcome = runReviewerLeg({
        mode: "probe",
        makerModel: maker,
        candidateModel: candidate,
        probe: "served",
        diff,
        rubricText: "rubric line",
        home,
        workDir: dir,
        evidenceDir: join(dir, "evidence"),
        label: "T1-t1-x",
        timeoutMs: 60_000,
        run: () => ({ transcript: '{"t":1}', reply: "verdict: approve", exitStatus: 0 }),
      });
      expect(readFileSync(outcome.promptPath!, "utf8")).toContain("rubric line");
      expect(readFileSync(outcome.transcriptPath!, "utf8")).toBe('{"t":1}');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("M10 — a leg that will dispatch is a pending marker, never a fake unavailable", () => {
  it("reviewerLegOf returns pending for a dispatching plan and the reason's leg otherwise", () => {
    expect(reviewerLegOf({ dispatch: true, reason: "served" })).toBe("pending");
    expect(reviewerLegOf({ dispatch: false, reason: "ordered-off" })).toBe("reviewer-unavailable");
    expect(reviewerLegOf({ dispatch: false, reason: "probe-walled" })).toBe("reviewer-unavailable");
    expect(reviewerLegOf({ dispatch: false, reason: "not-probed" })).toBe("reviewer-unavailable");
  });

  it("an untried probe records the reason not-probed", () => {
    const outcome = reviewerLegOutcome({
      mode: "probe",
      makerModel: maker,
      candidateModel: candidate,
      probe: "untried",
      reply: undefined,
      reviewerTranscript: undefined,
    });
    expect(outcome.dispatch).toBe(false);
    expect(outcome.reason).toBe("not-probed");
    expect(outcome.leg).toBe("reviewer-unavailable");
  });
});
