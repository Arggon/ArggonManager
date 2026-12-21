import { describe, expect, it } from "vitest";
import {
  buildReviewerPrompt,
  canReview,
  reviewerLegOutcome,
  reviewerSeedingProviders,
  rubricText,
} from "./ablation-reviewer.js";
import { loadFixtures } from "./ablation-fixtures.js";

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
