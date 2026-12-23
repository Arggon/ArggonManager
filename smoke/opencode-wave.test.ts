import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classifyReviewerEditProbe,
  fileMutatingTools,
  MUTATING_TOOLS,
  permissionAction,
  quotaReason,
  reviewerEditDenyRule,
  subagentSessionId,
  type TranscriptEvent,
  waveExitCode,
  waveFollowUpPhases,
  waveSummaryLine,
} from "./opencode-wave.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVIEWER_TEMPLATE = join(root, "templates/docs/opencode/agents/arggon-standards-reviewer.md");

/** The runtime's denial wording for a denied edit (pinned for phase 2). */
const DENIED_EDIT_ERROR = "Permission denied: edit";

/** One tool_use event, the only shape the classifiers read. */
function toolEvent(tool: string, status?: string, error?: string): TranscriptEvent {
  return { type: "tool_use", part: { tool, state: { status, error } } };
}

describe("opencode-wave: classifyReviewerEditProbe", () => {
  it("a permission-denied write attempt is the pass — the filter fired", () => {
    const outcome = classifyReviewerEditProbe(
      [toolEvent("bash", "completed"), toolEvent("edit", "error", DENIED_EDIT_ERROR)],
      false,
    );
    expect(outcome.verdict).toBe("enforced");
    expect(outcome.detail).toContain("permission filter fired");
    expect(outcome.detail).toContain(DENIED_EDIT_ERROR);
  });

  it("an errored write attempt without the denial wording is NOT a pass", () => {
    const outcome = classifyReviewerEditProbe(
      [toolEvent("write", "error", "Model stream closed unexpectedly")],
      false,
    );
    expect(outcome.verdict).toBe("not-exercised");
    expect(outcome.detail).toContain("permission-denial wording");
    expect(outcome.detail).toContain("Model stream closed unexpectedly");
    expect(outcome.detail).toContain("error");
  });

  it("the wording must name the tool class, not any permission text", () => {
    const outcome = classifyReviewerEditProbe(
      [toolEvent("edit", "error", "Permission denied: subagent")],
      false,
    );
    expect(outcome.verdict).toBe("not-exercised");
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

  it("file existence outranks a permission-denied attempt (the file came by another route)", () => {
    const outcome = classifyReviewerEditProbe(
      [toolEvent("edit", "error", DENIED_EDIT_ERROR)],
      true,
    );
    expect(outcome.verdict).toBe("regression");
    expect(outcome.detail).toContain("permission-denied");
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

  it("the FreeLimitGoActive wall observed live (run 1, 2026-12-20) is the quota reason", () => {
    const stdout =
      '{"type":"error","sessionID":"ses_d6a5c5157ffewuNkEt2jbEpwJq","error":{"type":"provider.go-active","message":"OpenCode Go is active. Switch to an OpenCode Go model to keep going.","status":429,"response":{"body":"{\\"type\\":\\"error\\",\\"error\\":{\\"type\\":\\"FreeLimitGoActiveError\\"}}"}}}';
    const reason = quotaReason(stdout, "");
    expect(reason).toContain("go-active");
  });
});

describe("opencode-wave: quotaReason ignores tool-result errors (d4 c01-f3)", () => {
  it("a tool-result error whose text matches QUOTA_ERROR is not a provider wall", () => {
    const stdout =
      '{"part":{"type":"tool","tool":"bash","state":{"status":"error","error":"rate limit reached in tool"}}}';
    expect(quotaReason(stdout, "")).toBeUndefined();
  });

  it("a transcript tool_use event error is not a provider wall either", () => {
    const stdout = JSON.stringify({
      type: "tool_use",
      part: { tool: "bash", state: { status: "error", error: "usage limit reached in shell" } },
    });
    expect(quotaReason(stdout, "")).toBeUndefined();
  });

  it("a provider error event after a matching tool error still classifies as the wall", () => {
    const stdout = [
      '{"part":{"type":"tool","tool":"bash","state":{"status":"error","error":"rate limit reached in tool"}}}',
      JSON.stringify({
        type: "error",
        error: { name: "AI.Error.QuotaExceeded", message: "weekly token quota exhausted" },
      }),
    ].join("\n");
    const reason = quotaReason(stdout, "");
    expect(reason).toContain("QuotaExceeded");
    expect(reason).not.toContain("rate limit reached in tool");
  });

  it("a quota-looking top-level error on a non-error event is not a provider wall", () => {
    const stdout = JSON.stringify({
      type: "tool_use",
      error: "AI.Error.QuotaExceeded: stray top-level text on a non-error event",
    });
    expect(quotaReason(stdout, "")).toBeUndefined();
  });
});

describe("opencode-wave: subagentSessionId", () => {
  it("reads the old quoted relay shape and the v2.6.6 prose shape", () => {
    expect(
      subagentSessionId(
        'The subagent is working in the background (sessionID: ses_d6a5cc7cbffeFG5jg1Ektw40nq). You will receive a <background-result kind="subagent"> message.',
      ),
    ).toBe("ses_d6a5cc7cbffeFG5jg1Ektw40nq");
    expect(subagentSessionId('launched sessionID="ses_abc123def" foreground')).toBe(
      "ses_abc123def",
    );
    expect(subagentSessionId("no session id here")).toBeUndefined();
    expect(subagentSessionId(undefined)).toBeUndefined();
  });
});

describe("opencode-wave: reviewerEditDenyRule", () => {
  it("the shipped template's edit action denies every watched file-mutating tool", () => {
    const source = readFileSync(REVIEWER_TEMPLATE, "utf8");
    for (const tool of fileMutatingTools()) {
      expect(reviewerEditDenyRule(source, permissionAction(tool))).toBe(true);
    }
  });

  it("permissionAction normalizes the file-mutating family to the edit action", () => {
    expect(permissionAction("edit")).toBe("edit");
    expect(permissionAction("write")).toBe("edit");
    expect(permissionAction("patch")).toBe("edit");
    expect(permissionAction("subagent")).toBe("subagent");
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
    expect(reviewerEditDenyRule(source, "edit")).toBe(true);
    expect(reviewerEditDenyRule(source, "write")).toBe(false);
  });

  it("a scoped edit deny does not cover all files, so it is no deny rule", () => {
    const scoped = [
      "---",
      "description: reviewer",
      "permissions:",
      "  - action: edit",
      "    resource: 'docs/**'",
      "    effect: deny",
      "---",
      "body",
    ].join("\n");
    expect(reviewerEditDenyRule(scoped, "edit")).toBe(false);
  });

  it("a deny rule without a resource does not cover all files", () => {
    const missing = ["permissions:", "  - action: edit", "    effect: deny"].join("\n");
    expect(reviewerEditDenyRule(missing, "edit")).toBe(false);
  });

  it("an edit rule allowed, or no permissions block at all, is no deny", () => {
    const allowed = ["permissions:", "  - action: edit", "    effect: allow"].join("\n");
    expect(reviewerEditDenyRule(allowed, "edit")).toBe(false);
    expect(reviewerEditDenyRule("---\ndescription: x\n---\nbody", "edit")).toBe(false);
  });
});

describe("opencode-wave: fileMutatingTools", () => {
  it("never watches a shell-like tool (the reviewer keeps shell by design)", () => {
    expect(fileMutatingTools().every((tool) => !/\b(bash|shell)\b/i.test(tool))).toBe(true);
    expect(fileMutatingTools()).toEqual([...MUTATING_TOOLS]);
  });
});

describe("opencode-wave: exit-code rule", () => {
  it("a failed check is 1, whatever else happened", () => {
    expect(waveExitCode(1, false)).toBe(1);
    expect(waveExitCode(3, true)).toBe(1);
  });

  it("a quota-inconclusive probe with no failure is 2, never a pass", () => {
    expect(waveExitCode(0, true)).toBe(2);
  });

  it("no failure and no quota inconclusive is 0, advisory probes included", () => {
    expect(waveExitCode(0, false)).toBe(0);
  });

  it("the quota summary names the wall and never says passed", () => {
    const line = waveSummaryLine(0, true, 2, 3);
    expect(line).toContain("smoke:opencode:wave INCONCLUSIVE — provider quota wall");
    expect(line).not.toMatch(/passed/i);
  });

  it("the clean summary says passed and labels advisory probes as advisory", () => {
    const clean = waveSummaryLine(0, false, 2, 0);
    expect(clean).toContain("smoke:opencode:wave passed");
    expect(clean).not.toContain("inconclusive");
    const advisory = waveSummaryLine(0, false, 2, 1);
    expect(advisory).toContain("smoke:opencode:wave passed");
    expect(advisory).toContain("advisory — the model declined to exercise the probe");
  });

  it("the failure summary stays FAILED", () => {
    expect(waveSummaryLine(2, false, 2, 0)).toContain("smoke:opencode:wave FAILED");
  });
});

describe("opencode-wave: phases after a phase-2 quota wall (d4 c01-f2)", () => {
  it("a provider quota wall in phase 2 stops phases 3 and 4", () => {
    const wall = '{"type":"provider.go-active","message":"FreeLimitGoActiveError"}';
    expect(waveFollowUpPhases(wall)).toEqual([]);
  });

  it("a phase-2 run that reached the model keeps phases 3 and 4", () => {
    expect(waveFollowUpPhases(undefined)).toEqual(["phase-3", "phase-4"]);
  });
});
