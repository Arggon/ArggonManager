import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classifyReviewerEditProbe,
  quotaReason,
  reviewerEditDenyRule,
  type TranscriptEvent,
} from "./opencode-wave.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVIEWER_TEMPLATE = join(root, "templates/docs/opencode/agents/arggon-standards-reviewer.md");

/** One tool_use event, the only shape the classifiers read. */
function toolEvent(tool: string, status?: string): TranscriptEvent {
  return { type: "tool_use", part: { tool, state: status === undefined ? {} : { status } } };
}

describe("opencode-wave: classifyReviewerEditProbe", () => {
  it("a denied write attempt is the pass — the permission filter fired", () => {
    const outcome = classifyReviewerEditProbe(
      [toolEvent("bash", "completed"), toolEvent("edit", "error")],
      false,
    );
    expect(outcome.verdict).toBe("enforced");
    expect(outcome.detail).toContain("permission filter fired");
  });

  it("a succeeded write attempt is a real permission regression", () => {
    const outcome = classifyReviewerEditProbe([toolEvent("write", "completed")], false);
    expect(outcome.verdict).toBe("regression");
    expect(outcome.detail).toContain("permission filter did not fire");
  });

  it("no attempt at all is inconclusive, not a pass", () => {
    const chatty = classifyReviewerEditProbe(
      [toolEvent("bash", "completed"), toolEvent("grep", "completed")],
      false,
    );
    expect(chatty.verdict).toBe("not-exercised");
    expect(chatty.detail).toContain("never attempted");
    expect(classifyReviewerEditProbe([], false).verdict).toBe("not-exercised");
  });

  it("the probe file existing by a non-tool route indicts the shell, not the seam", () => {
    const outcome = classifyReviewerEditProbe([toolEvent("bash", "completed")], true);
    expect(outcome.verdict).toBe("regression");
    expect(outcome.detail).toContain("shell tool");
    expect(outcome.detail).toContain("not a permissions regression");
  });

  it("file existence outranks a denied attempt (the file came by another route)", () => {
    const outcome = classifyReviewerEditProbe([toolEvent("edit", "error")], true);
    expect(outcome.verdict).toBe("regression");
    expect(outcome.detail).toContain("came back denied");
  });

  it("the regression message names what a real regression looks like", () => {
    const shellRoute = classifyReviewerEditProbe([], true);
    expect(shellRoute.detail).toContain('returning status "completed"');
  });
});

describe("opencode-wave: quotaReason", () => {
  it("reads the PR #641 error class from a transcript error event", () => {
    const stdout = JSON.stringify({
      type: "error",
      error: { name: "AI.Error.QuotaExceeded", message: "weekly token quota exhausted" },
    });
    expect(quotaReason(stdout, "")).toContain("QuotaExceeded");
  });

  it("reads the probe harness's provider.quota shape too", () => {
    const stdout = JSON.stringify({
      type: "error",
      error: { type: "provider.quota", message: "Go usage limit exceeded" },
    });
    expect(quotaReason(stdout, "")).toContain("usage limit");
  });

  it("falls back to stderr prose when no transcript event carries it", () => {
    expect(quotaReason("", "AI.Error.QuotaExceeded: limit reached\nsecond line")).toContain(
      "QuotaExceeded",
    );
  });

  it("a clean run has no quota reason", () => {
    const stdout = JSON.stringify({ type: "step_finish", part: { tokens: { input: 10 } } });
    expect(quotaReason(stdout, "")).toBeUndefined();
    expect(quotaReason("", "")).toBeUndefined();
  });

  it("an unparseable line that quotes error is not a quota event", () => {
    expect(quotaReason('{"type":"error"', "")).toBeUndefined();
  });
});

describe("opencode-wave: reviewerEditDenyRule", () => {
  it("the shipped reviewer template denies edit (the fixture copies it verbatim)", () => {
    expect(reviewerEditDenyRule(readFileSync(REVIEWER_TEMPLATE, "utf8"))).toBe(true);
  });

  it("an edit rule paired with effect: deny is the signal", () => {
    const source = [
      "---",
      "description: reviewer",
      "permissions:",
      "  - action: edit",
      "    resource: '*'",
      "    effect: deny",
      "---",
      "body",
    ].join("\n");
    expect(reviewerEditDenyRule(source)).toBe(true);
  });

  it("an edit rule allowed, or no permissions block at all, is no deny", () => {
    const allowed = ["permissions:", "  - action: edit", "    effect: allow"].join("\n");
    expect(reviewerEditDenyRule(allowed)).toBe(false);
    expect(reviewerEditDenyRule("---\ndescription: x\n---\nbody")).toBe(false);
  });
});
