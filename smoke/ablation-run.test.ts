import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_TIMEOUT_MS, planDispatch } from "./ablation-run.js";

const home = {
  root: "/tmp/h",
  env: {
    HOME: "/tmp/h",
    XDG_CONFIG_HOME: "/tmp/h/.config",
    XDG_DATA_HOME: "/tmp/h/.local/share",
    XDG_STATE_HOME: "/tmp/h/.local/state",
    XDG_CACHE_HOME: "/tmp/h/.cache",
  },
};

describe("AC 2/5 — one session plan is one standalone run with the pinned prompt", () => {
  const plan = planDispatch({
    opencodeBin: "opencode",
    model: "opencode-go/deepseek-v4.1-flash",
    prompt: "You are working one tracker item in this repository as the maker.",
    promptSha256: "abc123",
    replicaDir: "/tmp/r/repo",
    hermetic: home,
    label: "T1-A-t1",
  });

  it("one --standalone session: exactly one run argv with the model pinned and the prompt as one element", () => {
    expect(plan.argv[0]).toBe("run");
    expect(plan.argv.filter((arg) => arg === "run")).toHaveLength(1);
    expect(plan.argv).toContain("--standalone");
    expect(plan.argv).toContain("--format");
    expect(plan.argv[plan.argv.indexOf("--model") + 1]).toBe("opencode-go/deepseek-v4.1-flash");
    expect(plan.argv[plan.argv.indexOf("--auto") + 1]).toContain(
      "You are working one tracker item",
    );
  });

  it("the session runs under the hermetic env with HOME/XDG redirected and PWD at the replica", () => {
    expect(plan.env.HOME).toBe("/tmp/h");
    expect(plan.env.XDG_DATA_HOME).toBe("/tmp/h/.local/share");
    expect(plan.env.PWD).toBe("/tmp/r/repo");
    expect(plan.cwd).toBe("/tmp/r/repo");
  });

  it("the time bound defaults to 1200000 and the flag overrides it", () => {
    expect(plan.timeoutMs).toBe(DEFAULT_TIMEOUT_MS);
    expect(DEFAULT_TIMEOUT_MS).toBe(1_200_000);
    const bounded = planDispatch({
      opencodeBin: "opencode",
      model: "m",
      prompt: "p",
      promptSha256: "h",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "x",
      timeoutMs: 60_000,
    });
    expect(bounded.timeoutMs).toBe(60_000);
  });

  it("the prompt hash is carried for the run log's cross-arm equality check", () => {
    const hash = createHash("sha256")
      .update("You are working one tracker item in this repository as the maker.")
      .digest("hex");
    expect(plan.promptHashNote).toBe("abc123");
    expect(hash.length).toBe(64);
  });
});
