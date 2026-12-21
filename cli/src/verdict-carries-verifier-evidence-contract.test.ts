/**
 * Verdict carries the verifier's evidence contract (task-verdict-carries-verifier-evidence).
 *
 * The rule: below the `verdict:` and `reviewed:` lines, a verdict comment carries
 * the verifier's evidence blocks verbatim, one per probe, in the verifier's
 * existing output contract (`### <what it proves>`, `command:`, `expected:`,
 * `observed:`, `exit:`, `does NOT prove:`); the lead pastes and does not
 * retype, summarize or edit them; when no verifier ran, the verdict says so in
 * one line. Its home is `ArggonManager/docs/engineering.md` §Review verdicts.
 * This suite pins the rule's exact presence so the prose cannot drop it.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { assertOrder } from "../../test/assert-order.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const RULE_HOME = "ArggonManager/docs/engineering.md";

const normalize = (text: string): string => text.replace(/\s+/g, " ").trim();

function carries(text: string, fragments: readonly string[]): string[] {
  const flat = normalize(text);
  return fragments.filter((fragment) => !flat.includes(normalize(fragment)));
}

describe("verdict carries the verifier's evidence: doc contract", () => {
  it("engineering.md verdict section carries the rule sentence", () => {
    const home = readFileSync(join(repoRoot, RULE_HOME), "utf8");
    expect(
      carries(home, [
        "**The verdict carries the verifier's evidence.**",
        "Below the `verdict:` and `reviewed:` lines",
        "carries the verifier's evidence blocks verbatim",
        "one per probe",
        "in the verifier's existing output contract",
        "The lead pastes them; it does not retype, summarize or edit them.",
        "When no verifier ran, the verdict says so in one line.",
        "Evidence under the verdict is what lets a verdict be checked later",
        "`npm run loop:report` counts it by lines that start with the grammar tokens.",
        "No new format ships, and the verifier still has no tracker write.",
      ]),
    ).toEqual([]);
  });

  it("engineering.md verdict section carries the six grammar tokens in order", () => {
    const home = readFileSync(join(repoRoot, RULE_HOME), "utf8");
    const flat = normalize(home);
    const tokens = [
      "`### <what it proves>`",
      "`command:`",
      "`expected:`",
      "`observed:`",
      "`exit:`",
      "`does NOT prove:`",
    ];
    for (const token of tokens) {
      expect(flat, token).toContain(normalize(token));
    }
    assertOrder(flat, ...tokens);
  });

  it("engineering.md verdict section carries a complete verdict example", () => {
    const home = readFileSync(join(repoRoot, RULE_HOME), "utf8");
    expect(
      carries(home, [
        "### 2026-09-29 @Reviewer",
        "verdict: approve",
        "reviewed: abc1234",
        "### <what it proves>",
        "command: <the exact command, with the cwd>",
        "expected: <what the change claims>",
        "observed: <verbatim output, trimmed>",
        "exit: <code>",
        "does NOT prove: <the boundary>",
      ]),
    ).toEqual([]);
  });
});
