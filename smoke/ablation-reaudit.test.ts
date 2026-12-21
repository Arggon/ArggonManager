import { describe, expect, it } from "vitest";
import { reauditOne } from "./ablation-reaudit.js";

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
