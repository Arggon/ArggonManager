/**
 * Maker self-verification contract: template pin
 * (`task-maker-self-verification-contract`, Behavioral per ADR 0016).
 *
 * The rule: a dispatched maker on a non-trivial item posts, before handoff,
 * one self-verification comment in the verifier's existing grammar — per live
 * acceptance criterion one block, `### <criterion>` / `command:` / `expected:`
 * / `observed:` / `exit:`, on a bug item a red-to-green pair. Its only home is
 * `ArggonManager/docs/references/orchestration.md` §Maker self-verification;
 * the three maker templates carry it (one per seam), `arggon init` renders the
 * opencode copy, and ADR 0021 §6 records the amendment. This suite pins the
 * rule's exact presence so a template can drop it silently, and pins the
 * dropped first-action restatement's absence (decision d5 on the item) so the
 * prose cannot return without touching this pin.
 *
 * Fragments are matched against whitespace-normalized text, so a re-wrap never
 * disarms the pin and a reword of the contract does.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { bundledTemplatesDir } from "./package-assets.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const templates = bundledTemplatesDir();

/** One maker template per seam; `arggon init` copies each byte-for-byte. */
const MAKER_TEMPLATES = [
  "docs/opencode/agents/arggon-maker.md",
  "docs/zcode/arggon/agents/arggon-maker.md",
  "docs/claude/arggon/agents/arggon-maker.md",
];

/** The committed generated copy the opencode seam runs (refreshed by init). */
const GENERATED_MAKER = ".opencode/agents/arggon-maker.md";

const RULE_HOME = "ArggonManager/docs/references/orchestration.md";
const ADR_0021 = "ArggonManager/docs/adr/0021-agents-primary-workers-human-product-owner.md";

/** The duty, as the templates must state it: one self-verification comment,
 * before the handoff, on a non-trivial item only. */
const DUTY_RULE = [
  "**non-trivial** item",
  "only an item the lead handles inline is trivial and stays untouched",
  "an item you are dispatched on is never trivial",
  "post one self-verification comment",
  "before the handoff",
  "in the verifier's existing grammar",
];

/** The dropped first-action duty (decision d5 on the item): the maker contract
 * neither requires nor forbids a restatement, and its prose must not return. */
const DROPPED_RESTATEMENT = [
  "**first action**",
  "restating the problem in your own words",
  "Problem, in my words",
];

/** The before-handoff half: the verifier's grammar, reused, plus the bug pair. */
const REPORT_RULE = [
  "no second format, no new tool",
  "every live acceptance row gets one block",
  "title-derived statements included",
  "repeat a command when two rows share one check",
  "`### <criterion>`",
  "`command:`",
  "`expected:`",
  "`observed:`",
  "`exit:`",
  "one `exit:` line carries one value",
  "`type: bug`",
  "red-to-green pair is two blocks with the same criterion heading",
  "suffixed `(pre-fix)` and `(post-fix)`",
  "§Maker self-verification",
];

const normalize = (text: string): string => text.replace(/\s+/g, " ").trim();

function carries(text: string, fragments: readonly string[]): string[] {
  const flat = normalize(text);
  return fragments.filter((fragment) => !flat.includes(normalize(fragment)));
}

describe("maker self-verification contract: template pin", () => {
  it("all three maker templates carry the before-handoff self-verification duty", () => {
    expect(MAKER_TEMPLATES.length).toBe(3);
    for (const rel of MAKER_TEMPLATES) {
      const source = readFileSync(join(templates, rel), "utf8");
      expect(source.length, rel).toBeGreaterThan(0);
      expect(carries(source, DUTY_RULE), rel).toEqual([]);
    }
  });

  it("all three maker templates carry the before-handoff report grammar", () => {
    for (const rel of MAKER_TEMPLATES) {
      const source = readFileSync(join(templates, rel), "utf8");
      expect(carries(source, REPORT_RULE), rel).toEqual([]);
    }
  });

  it("the generated opencode copy carries the duty and grammar too", () => {
    const generated = readFileSync(join(repoRoot, GENERATED_MAKER), "utf8");
    expect(carries(generated, DUTY_RULE)).toEqual([]);
    expect(carries(generated, REPORT_RULE)).toEqual([]);
  });

  it("the rule home states the contract once, in orchestration.md", () => {
    const home = readFileSync(join(repoRoot, RULE_HOME), "utf8");
    expect(carries(home, ["### Maker self-verification (dispatched makers)"])).toEqual([]);
    expect(
      carries(home, [
        "posts **one** self-verification comment",
        "before handoff",
        "only an item the lead handles inline is trivial and stays untouched",
        "a dispatched item is never trivial",
        "one grammar, no second format, no new tool, no new command",
        "every live acceptance row gets one block",
        "title-derived statements included",
        "repeat a command when two rows share one check",
        "one `exit:` line carrying one value",
        "trimmed to the decisive lines",
        "red-to-green pair is two blocks with the same criterion heading",
        "suffixed `(pre-fix)` and `(post-fix)`",
      ]),
    ).toEqual([]);
  });

  it("ADR 0021 section 6 records the amendment, dated", () => {
    const adr = readFileSync(join(repoRoot, ADR_0021), "utf8");
    expect(
      carries(adr, [
        "Amendment (2026-12-21, `task-maker-self-verification-contract`)",
        "gained a self-verification contract",
        "the rule lives in `docs/references/orchestration.md` §Maker self-verification",
      ]),
    ).toEqual([]);
  });

  it("ADR 0021 section 6 records the split that withdrew the restatement, dated", () => {
    const adr = readFileSync(join(repoRoot, ADR_0021), "utf8");
    expect(
      carries(adr, [
        "withdrawn from the maker contract",
        "`task-maker-restatement-first-action`",
        "1 of 8 sessions",
        "default drop, 2027-01-17",
      ]),
    ).toEqual([]);
  });

  it("the pin fires on the pre-fix template bytes (the check can fail)", () => {
    // The opencode maker template's final bullet before the contract existed:
    // template bytes without the report grammar. Every pinned fragment is
    // missing, so a template that drops the contract trips this suite.
    const preFix = [
      "- Before finishing, leave context on the item: `tools.arggon.handoff` with the branch,",
      "  the next concrete step and open questions, plus `tools.arggon.comment` for evidence",
      "  the standards reviewer will need (commands run, expected vs observed).",
    ].join("\n");
    expect(carries(preFix, DUTY_RULE)).toEqual(DUTY_RULE);
    expect(carries(preFix, REPORT_RULE)).toEqual(REPORT_RULE);
  });

  it("no maker template and no rule home carries the dropped restatement rule", () => {
    const sources = [
      ...MAKER_TEMPLATES.map((rel) => [rel, readFileSync(join(templates, rel), "utf8")] as const),
      [GENERATED_MAKER, readFileSync(join(repoRoot, GENERATED_MAKER), "utf8")] as const,
      [RULE_HOME, readFileSync(join(repoRoot, RULE_HOME), "utf8")] as const,
    ];
    for (const [name, text] of sources) {
      expect(carries(text, DROPPED_RESTATEMENT), name).toEqual(DROPPED_RESTATEMENT);
    }
  });
});
