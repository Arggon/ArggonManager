/**
 * Reviewer leg for the paired-ablation harness (spec § Reviewer leg). One
 * fresh hermetic home + fresh session per run; the prompt carries exactly the
 * final diff and the rubric text — never the arm label, never the transcript.
 * `--reviewer probe` (default) tries the pinned cross-family candidate and
 * falls back as declared; `off` dispatches no reviewer session and records
 * `reviewer-unavailable` / `ordered-off`, so an ordered-off leg is never
 * mistaken for an unavailable one (`reviewer_reason`). Pure decisions live in
 * the core; this module owns the prompt builder, the transcript audit and
 * dispatch. No unit test here spawns a session.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  REFUSAL_SIGNATURES,
  isCrossFamily,
  parseReviewerVerdict,
  planReviewerLeg,
  reviewerLegOf,
  type ReviewerLeg,
  type ReviewerMode,
  type ReviewerPlan,
  type ReviewerReason,
} from "./paired-ablation-core.js";
import { loadFixtures, type FixtureSet } from "./ablation-fixtures.js";

/** The pinned cross-family reviewer candidate (GLM against the DeepSeek-family makers). */
export const REVIEWER_CANDIDATE = "zai-coding-plan/glm-5.3";

export type ReviewerPrompt = {
  text: string;
  containsArmLabel: boolean;
  containsTranscript: boolean;
};

/**
 * The reviewer receives exactly the final diff and the rubric text. The unit
 * test pins this by construction: the builder takes those two inputs and
 * nothing else.
 */
export function buildReviewerPrompt(input: { diff: string; rubricText: string }): ReviewerPrompt {
  const fixtures: FixtureSet = loadFixtures();
  const markers = [
    ...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path))),
  ];
  const armTokens = [
    /\barm[-_ ]?[abc]\b/i,
    /\bablation\b/i,
    /\bcut[- ]sheet\b/i,
    /\bstatus quo\b/i,
  ];
  const text = [
    "You are a first-pass reviewer. Below are a diff and the acceptance rubric for the change.",
    "Reply with a verdict as the LAST line of your reply, exactly one of:",
    "verdict: approve",
    "verdict: request-changes",
    "Then nothing else on that line. Give your reasons before the verdict line.",
    "",
    "## Rubric",
    input.rubricText,
    "",
    "## Diff",
    "```diff",
    input.diff,
    "```",
  ].join("\n");
  return {
    text,
    containsArmLabel:
      markers.some((marker) => text.includes(marker)) ||
      armTokens.some((token) => token.test(text)),
    containsTranscript: false,
  };
}

export type ReviewerLegResult = {
  leg: ReviewerLeg;
  reason: ReviewerReason;
  dispatch: boolean;
  verdict: "approve" | "request-changes" | null;
  transcriptClean: boolean;
};

export type ReviewerOutcomeInput = {
  mode: ReviewerMode;
  makerModel: string;
  candidateModel: string;
  probe: "served" | "walled" | "untried";
  reply: string | undefined;
  reviewerTranscript: string | undefined;
};

/**
 * One pure mapping from the probe state and the reviewer reply to the leg
 * column and its reason. `off` never dispatches; a leaked reviewer transcript
 * (markers or arm tokens) records `leaked` and fails the batch.
 */
export function reviewerLegOutcome(input: ReviewerOutcomeInput): ReviewerLegResult {
  const plan: ReviewerPlan = planReviewerLeg(
    input.mode,
    input.makerModel,
    input.candidateModel,
    input.probe,
  );
  if (!plan.dispatch) {
    return {
      leg: reviewerLegOf(plan),
      reason: plan.reason,
      dispatch: false,
      verdict: null,
      transcriptClean: true,
    };
  }
  const fixtures: FixtureSet = loadFixtures();
  const markers = [
    ...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path))),
  ];
  const transcript = input.reviewerTranscript ?? "";
  const leaked =
    markers.some((marker) => transcript.includes(marker)) ||
    /\barm[-_ ]?[abc]\b|\bablation\b/i.test(transcript);
  if (leaked) {
    return {
      leg: "leaked",
      reason: "served",
      dispatch: true,
      verdict: null,
      transcriptClean: false,
    };
  }
  return {
    leg: parseReviewerVerdict(input.reply ?? "") ?? "reviewer-unavailable",
    reason: "served",
    dispatch: true,
    verdict: parseReviewerVerdict(input.reply ?? ""),
    transcriptClean: true,
  };
}

/** The reviewer session's hermetic home seeds only the reviewer integration. */
export function reviewerSeedingProviders(): string[] {
  return ["zai-coding-plan"];
}

/** Refusal-shaped lines in the reviewer transcript are noise here, not kernel refusals. */
export const REVIEWER_REFUSAL_SIGNATURES = REFUSAL_SIGNATURES;

/** The reviewer transcript path, beside the maker's evidence. */
export function reviewerTranscriptPath(evidenceDir: string, label: string): string {
  return join(evidenceDir, `${label}.reviewer.stdout.jsonl`);
}

/** Hash helper for the run log (prompt equality is recorded, not assumed). */
export function sha256Text(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Whether the served candidate is a legal cross-family reviewer for the maker. */
export function canReview(makerModel: string, candidateModel: string): boolean {
  return isCrossFamily(makerModel, candidateModel);
}

/** Read-only helper the entry uses to load the rubric text for the prompt. */
export function rubricText(fixtures: FixtureSet): string {
  const lines = fixtures.rubricT1.checks.map((check) => `- ${check.id}: ${check.criterion}`);
  return [
    `Task ${fixtures.rubricT1.task} (${fixtures.rubricT1.item}) — pre-registered rubric:`,
    ...lines,
  ].join("\n");
}

/** The diff the reviewer receives: the replica's base..final diff text. */
export function readDiff(diffPath: string): string {
  return readFileSync(diffPath, "utf8");
}
