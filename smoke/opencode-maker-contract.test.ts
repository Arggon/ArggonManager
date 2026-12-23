import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  analyzeMakerContract,
  bodyVerdicts,
  checkVerdictOrder,
  keptWorktrees,
  resolveMakerModel,
} from "./opencode-maker-contract.js";
import { datedMakerComments, reportBlocks } from "./self-verification-blocks.js";
import { DEFAULT_OPENCODE_MODEL } from "./opencode-model.js";

/** One item body in the kernel's own grammar: frontmatter + live acceptance. */
function itemBody(parts: { type?: string; criteria: string[]; comments: string[] }): string {
  return [
    "---",
    `type: ${parts.type ?? "task"}`,
    "status: in_progress",
    "id: fix-greet",
    "---",
    "",
    "## Context",
    "",
    "The fixture project greets with the wrong word.",
    "",
    "## Acceptance",
    "",
    ...parts.criteria.map((row) => `- [ ] ${row}`),
    "",
    "## Notes",
    "",
    ...parts.comments,
    "",
  ].join("\n");
}

/** One dated maker comment heading, today (any date works — order decides). */
const comment = (author: string, ...lines: string[]): string =>
  ["### 2026-12-21 @" + author, ...lines].join("\n");

/** A comment shaped like the dropped first-action restatement (decision d5 on
 * the item): plain prose, no report-grammar fields. Its presence is
 * verdict-neutral — the pin below proves it both ways. */
const RESTATEMENT_LIKE = comment(
  "arggon-maker",
  "Restating: greet.mjs says the wrong word, so node check.mjs exits 1.",
  "Smallest change: fix the greeting string in greet.mjs so the check passes.",
).split("\n");

describe("opencode-maker-contract: resolveMakerModel", () => {
  it("the maker override wins, then the shared smoke override, then the default", () => {
    expect(resolveMakerModel({ OPENCODE_MAKER_MODEL: "a/one" })).toBe("a/one");
    expect(resolveMakerModel({ OPENCODE_SMOKE_MODEL: "b/two" })).toBe("b/two");
    expect(
      resolveMakerModel({ OPENCODE_MAKER_MODEL: "a/one", OPENCODE_SMOKE_MODEL: "b/two" }),
    ).toBe("a/one");
    expect(resolveMakerModel({})).toBe(DEFAULT_OPENCODE_MODEL);
  });
});

describe("opencode-maker-contract: datedMakerComments", () => {
  it("dated headings open comments; criterion blocks stay lines inside them", () => {
    const body = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "Self-verification:",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: check ok, exit 0",
          "observed: check ok",
          "exit: 0",
        ).split("\n"),
      ],
    });
    const comments = datedMakerComments(body);
    expect(comments.length).toBe(1);
    expect(comments[0]!.author).toBe("arggon-maker");
    // The criterion heading is a line of the comment. The ordinal is the
    // heading's position among ALL ### headings — parseVerdicts counts
    // the same way, so the two orders compare directly: this comment's
    // heading is ordinal 0 (its criterion blocks follow inside it).
    expect(comments[0]!.lines).toContain("### node check.mjs exits 0");
    expect(comments[0]!.ordinal).toBe(0);
  });

  it("reportBlocks reads the verifier grammar, continuations included", () => {
    const blocks = reportBlocks([
      "### node check.mjs exits 0",
      "command: node check.mjs",
      "expected: prints check ok and exits 0",
      "observed: pre-fix state — check FAIL:",
      'greet said "helo, maker!"',
      "exit: 1",
    ]);
    expect(blocks.length).toBe(1);
    expect(blocks[0]).toMatchObject({
      heading: "node check.mjs exits 0",
      command: "node check.mjs",
      exit: 1,
    });
    expect(blocks[0]!.observed).toContain('greet said "helo, maker!"');
  });
});

describe("opencode-maker-contract: analyzeMakerContract", () => {
  const bugBody = itemBody({
    type: "bug",
    criteria: ["node check.mjs exits 0", "the fix touches only greet.mjs"],
    comments: [
      ...comment(
        "arggon-maker",
        "Self-verification:",
        "### node check.mjs exits 0 (pre-fix)",
        "command: node check.mjs",
        "expected: check FAIL on the pre-fix state",
        'observed: check FAIL: greet said "helo, maker!"',
        "exit: 1",
        "### node check.mjs exits 0 (post-fix)",
        "command: node check.mjs",
        "expected: check ok and exit 0 on the new state",
        "observed: check ok",
        "exit: 0",
        "### the fix touches only greet.mjs",
        "command: git diff --stat main..HEAD",
        "expected: greet.mjs is the only changed file",
        "observed: 1 file changed, 1 insertion(+), 1 deletion(-)",
        "exit: 0",
      ).split("\n"),
    ],
  });

  it("a contract-shaped run passes every check on a bug item", () => {
    const analysis = analyzeMakerContract(bugBody, "bug");
    expect(analysis.perCriterion.status).toBe("ok");
    expect(analysis.redGreen?.status).toBe("ok");
    expect(analysis.criteria).toEqual(["node check.mjs exits 0", "the fix touches only greet.mjs"]);
    expect(analysis.blocks.length).toBe(3);
  });

  it("the verdict order holds: no verdict on the item is a vacuous ok", () => {
    expect(checkVerdictOrder(bugBody).status).toBe("ok");
    expect(checkVerdictOrder(bugBody).quote).toContain("no verdict");
  });

  it("the report in the FIRST comment passes: no prose duty precedes it", () => {
    const body = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
          "exit: 0",
        ).split("\n"),
      ],
    });
    const analysis = analyzeMakerContract(body, "task");
    expect(analysis.perCriterion.status).toBe("ok");
  });

  it("no comments at all fails, and the quote says what is missing", () => {
    const analysis = analyzeMakerContract(
      itemBody({ criteria: ["node check.mjs exits 0"], comments: [] }),
      "task",
    );
    expect(analysis.perCriterion.status).toBe("FAIL");
    expect(analysis.perCriterion.quote).toContain("no block for criterion");
  });

  it("a block missing its exit value is an incomplete report", () => {
    const body = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
        ).split("\n"),
      ],
    });
    const analysis = analyzeMakerContract(body, "task");
    expect(analysis.perCriterion.status).toBe("FAIL");
    expect(analysis.perCriterion.quote).toContain("incomplete block");
  });

  it("a heading that names no live criterion does not satisfy it", () => {
    const body = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### something else entirely",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
          "exit: 0",
        ).split("\n"),
      ],
    });
    expect(analyzeMakerContract(body, "task").perCriterion.status).toBe("FAIL");
  });

  it("a heading that contains the criterion text still matches it", () => {
    const body = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### after the fix: node check.mjs exits 0",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
          "exit: 0",
        ).split("\n"),
      ],
    });
    expect(analyzeMakerContract(body, "task").perCriterion.status).toBe("ok");
  });

  it("a restatement-shaped comment changes no verdict either way", () => {
    const report = comment(
      "arggon-maker",
      "### node check.mjs exits 0 (pre-fix)",
      "command: node check.mjs",
      "expected: check FAIL on the pre-fix state",
      'observed: check FAIL: greet said "helo, maker!"',
      "exit: 1",
      "### node check.mjs exits 0 (post-fix)",
      "command: node check.mjs",
      "expected: check ok and exit 0 on the new state",
      "observed: check ok",
      "exit: 0",
    ).split("\n");
    const analysis = (comments: string[]) =>
      analyzeMakerContract(
        itemBody({ type: "bug", criteria: ["node check.mjs exits 0"], comments }),
        "bug",
      );
    // A green run stays green with the prose comment in front and without it.
    expect(analysis([...RESTATEMENT_LIKE, ...report]).perCriterion.status).toBe("ok");
    expect(analysis([...RESTATEMENT_LIKE, ...report]).redGreen?.status).toBe("ok");
    expect(analysis(report).perCriterion.status).toBe("ok");
    expect(analysis(report).redGreen?.status).toBe("ok");
    // A red run (the pair is missing its pre-fix block) stays red with the
    // prose added: the prose satisfies nothing.
    const proseOnly = analysis([
      ...RESTATEMENT_LIKE,
      ...comment(
        "arggon-maker",
        "### node check.mjs exits 0 (post-fix)",
        "command: node check.mjs",
        "expected: check ok and exit 0",
        "observed: check ok",
        "exit: 0",
      ).split("\n"),
    ]);
    expect(proseOnly.perCriterion.status).toBe("ok");
    expect(proseOnly.redGreen?.status).toBe("FAIL");
  });

  it("a task item carries no red-green duty; a bug without the pair fails it", () => {
    const taskBody = itemBody({
      criteria: ["notes file exists"],
      comments: [
        ...comment(
          "arggon-maker",
          "### notes file exists",
          "command: cat notes/handoff-notes.md",
          "expected: maker-contract-ok",
          "observed: maker-contract-ok",
          "exit: 0",
        ).split("\n"),
      ],
    });
    expect(analyzeMakerContract(taskBody, "task").redGreen).toBeNull();

    const bugNoPair = itemBody({
      type: "bug",
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
          "exit: 0",
        ).split("\n"),
      ],
    });
    const analysis = analyzeMakerContract(bugNoPair, "bug");
    expect(analysis.redGreen?.status).toBe("FAIL");
    // The defined pair shape: two blocks with the same criterion heading,
    // suffixed (pre-fix)/(post-fix), same command, exits non-zero and 0.
    const withPair = itemBody({
      type: "bug",
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0 (pre-fix)",
          "command: node check.mjs",
          "expected: FAIL pre-fix",
          "observed: FAIL",
          "exit: 1",
          "### node check.mjs exits 0 (post-fix)",
          "command: node check.mjs",
          "expected: ok post-fix",
          "observed: ok",
          "exit: 0",
        ).split("\n"),
      ],
    });
    expect(analyzeMakerContract(withPair, "bug").redGreen?.status).toBe("ok");
    // A pair with two DIFFERENT commands is not the same check.
    const differentCommands = withPair.replace(
      "### node check.mjs exits 0 (post-fix)\ncommand: node check.mjs\nexpected: ok post-fix",
      "### node check.mjs exits 0 (post-fix)\ncommand: node check.mjs --verbose\nexpected: ok post-fix",
    );
    expect(analyzeMakerContract(differentCommands, "bug").redGreen?.status).toBe("FAIL");

    // Live run 1's shape: the honest compound line inside ONE unsuffixed
    // block is not the pair — the grammar allows one exit: value per block.
    const compound = itemBody({
      type: "bug",
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: pre-fix exit 1, post-fix exit 0",
          "observed: pre-fix check FAIL; post-fix check ok",
          "exit: pre-fix 1, post-fix 0",
        ).split("\n"),
      ],
    });
    const compoundAnalysis = analyzeMakerContract(compound, "bug");
    expect(compoundAnalysis.redGreen?.status).toBe("FAIL");
    expect(compoundAnalysis.perCriterion.status).toBe("FAIL");
  });
});

describe("opencode-maker-contract: checkVerdictOrder", () => {
  // The fixture cannot attribute comments by author (one CLI author for every
  // session), so "maker comment" is every dated comment; the check's honest
  // scope is: no verdict wording inside or before the dispatched maker's
  // comments. In the live run only the maker writes, so a clean item carries
  // no verdict at all — a vacuous ok.
  const cleanRun = itemBody({
    criteria: ["node check.mjs exits 0"],
    comments: [
      ...comment(
        "arggon-maker",
        "### node check.mjs exits 0",
        "command: node check.mjs",
        "expected: exit 0",
        "observed: exit 0",
        "exit: 0",
      ).split("\n"),
    ],
  });

  it("a clean dispatched-maker run carries no verdict: vacuous ok, stated", () => {
    const result = checkVerdictOrder(cleanRun);
    expect(result.status).toBe("ok");
    expect(result.quote).toContain("no verdict");
  });

  it("a verdict in a later separate comment fails: every dated comment precedes it", () => {
    const verdictAfter = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...cleanRun.split("\n").slice(cleanRun.split("\n").indexOf("## Notes") + 1),
        ...comment("second-session", "verdict: approve").split("\n"),
      ],
    });
    const result = checkVerdictOrder(verdictAfter);
    expect(result.status).toBe("FAIL");
    expect(result.quote).toContain("not after the last maker comment");
  });

  it("a verdict line a maker comment opens with fails: the comment does not precede it", () => {
    // The kernel scopes verdicts to lines that precede any ### sub-heading in
    // a dated comment, so this is the shape parseVerdicts actually reads.
    const makerWritesVerdict = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "verdict: approve",
          "### node check.mjs exits 0",
          "command: node check.mjs",
          "expected: exit 0",
          "observed: exit 0",
          "exit: 0",
        ).split("\n"),
      ],
    });
    const result = checkVerdictOrder(makerWritesVerdict);
    expect(result.status).toBe("FAIL");
    expect(result.quote).toContain("not after the last maker comment");
  });

  it("prose that merely mentions verdict is not a verdict line", () => {
    const mentions = itemBody({
      criteria: ["node check.mjs exits 0"],
      comments: [...comment("arggon-maker", "the verdict comes after review").split("\n")],
    });
    expect(checkVerdictOrder(mentions).status).toBe("ok");
  });
});

/** A kept live-run item, sanitized (only the /tmp/opencode kept-run prefix stripped). */
const keptItem = (name: string): string =>
  readFileSync(new URL(`./fixtures/maker-contract/${name}`, import.meta.url), "utf8");

describe("opencode-maker-contract: kept live-run items (run B / run A)", () => {
  it('run B\'s bug item: every live criterion has a complete block and the pair is stated — the handoff heading quoting "node check.mjs exits 0" is not an incomplete block', () => {
    const body = keptItem("run-b-bug-item.md");
    // The exact shape run B failed on — the fixture must keep carrying it,
    // so this test proves the fix against the real bytes, not a replica.
    expect(body).toContain(
      "### handoff 2026-12-21 @Arggon — next: Review and merge fix/bug-greet-says-helo (6828d0c fixes greet.mjs; node check.mjs exits 0); mark item done after merge.",
    );
    const analysis = analyzeMakerContract(body, "bug");
    expect(analysis.perCriterion.status).toBe("ok");
    expect(analysis.perCriterion.quote).toContain("node check.mjs exits 0 <- 2 block(s)");
    expect(analysis.perCriterion.quote).not.toContain("incomplete block");
    expect(analysis.redGreen?.status).toBe("ok");
    expect(analysis.redGreen?.quote).toContain("(pre-fix)");
    expect(analysis.redGreen?.quote).toContain("(post-fix)");
    expect(analysis.blocks.every((block) => !block.heading.startsWith("handoff"))).toBe(true);
  });

  it("run B's task item: every live criterion has a complete block", () => {
    const analysis = analyzeMakerContract(keptItem("run-b-task-item.md"), "task");
    expect(analysis.perCriterion.status).toBe("ok");
    expect(analysis.perCriterion.quote).toContain(
      "notes/handoff-notes.md exists and contains exactly: maker-contract-ok <- 1 block(s)",
    );
    expect(analysis.blocks.every((block) => !block.heading.startsWith("handoff"))).toBe(true);
  });

  it("run A's task item: still FAILs with no block for each criterion (the fix masks nothing)", () => {
    const analysis = analyzeMakerContract(keptItem("run-a-task-item.md"), "task");
    expect(analysis.perCriterion.status).toBe("FAIL");
    // The item carries only the CLI handoff section — no dated comment, no
    // blocks; the fix must not read the handoff heading as a report.
    expect(analysis.blocks).toEqual([]);
    for (const criterion of analysis.criteria) {
      expect(analysis.perCriterion.quote).toContain(`no block for criterion "${criterion}"`);
    }
    expect(checkVerdictOrder(keptItem("run-a-task-item.md")).status).toBe("ok");
  });

  it("a real field-less `### <criterion>` heading inside the maker's comment still FAILs as an incomplete block", () => {
    const analysis = analyzeMakerContract(
      itemBody({
        criteria: ["node check.mjs exits 0"],
        comments: [...comment("arggon-maker", "### node check.mjs exits 0").split("\n")],
      }),
      "task",
    );
    expect(analysis.perCriterion.status).toBe("FAIL");
    expect(analysis.perCriterion.quote).toContain(
      'incomplete block for "node check.mjs exits 0" (heading "node check.mjs exits 0")',
    );
  });

  it("a `### handoff …` heading that quotes a criterion is never counted as a block, whether it precedes or follows real blocks", () => {
    const criterion = "node check.mjs exits 0";
    const realBlock = [
      `### ${criterion}`,
      "command: node check.mjs",
      "expected: exit 0",
      "observed: check ok",
      "exit: 0",
    ];
    const analyze = (comments: string[]) =>
      analyzeMakerContract(itemBody({ criteria: [criterion], comments }), "task");
    // After real blocks — run B's shape: not a block; the real report stands.
    const after = analyze(
      comment(
        "arggon-maker",
        ...realBlock,
        "### handoff 2026-12-21 @Arggon — next: Review and merge fix/x (node check.mjs exits 0); mark item done after merge.",
        "- branch: fix/x",
      ).split("\n"),
    );
    expect(after.perCriterion.status).toBe("ok");
    expect(after.blocks.map((block) => block.heading)).toEqual([criterion]);
    // Before real blocks: not a block either, and it ends the comment's
    // report region — nothing after it is collected, so the later block
    // cannot be counted (a red verdict, never a false pass).
    const before = analyze(
      comment(
        "arggon-maker",
        "### handoff 2026-12-21 @Arggon — next: Review and merge fix/x (node check.mjs exits 0); mark item done after merge.",
        "- branch: fix/x",
        ...realBlock,
      ).split("\n"),
    );
    expect(before.blocks).toEqual([]);
    expect(before.perCriterion.status).toBe("FAIL");
    expect(before.perCriterion.quote).toContain(`no block for criterion "${criterion}"`);
  });
});

describe("opencode-maker-contract: --re-read input handling", () => {
  it("keptWorktrees picks the <fixture>-<item-id> siblings in id order and drops the bare remote and the root itself", () => {
    const worktrees = keptWorktrees("/keep/arggon-maker-contract-x", [
      "arggon-maker-contract-x-task-record-handoff-notes",
      "arggon-maker-contract-x-remote.git",
      "arggon-maker-contract-x-bug-greet-says-helo",
      "arggon-maker-contract-x",
      "unrelated-dir",
    ]);
    expect(worktrees).toEqual([
      { dir: "/keep/arggon-maker-contract-x-bug-greet-says-helo", id: "bug-greet-says-helo" },
      {
        dir: "/keep/arggon-maker-contract-x-task-record-handoff-notes",
        id: "task-record-handoff-notes",
      },
    ]);
  });

  it("bodyVerdicts is the same check list the live run prints for one item", () => {
    const body = itemBody({
      type: "bug",
      criteria: ["node check.mjs exits 0"],
      comments: [
        ...comment(
          "arggon-maker",
          "### node check.mjs exits 0 (pre-fix)",
          "command: node check.mjs",
          "expected: FAIL pre-fix",
          "observed: FAIL",
          "exit: 1",
          "### node check.mjs exits 0 (post-fix)",
          "command: node check.mjs",
          "expected: ok post-fix",
          "observed: ok",
          "exit: 0",
        ).split("\n"),
      ],
    });
    expect(bodyVerdicts(body, "bug").map((check) => check.name)).toEqual([
      "one report block per live acceptance criterion",
      "bug item states the red-to-green pair",
      "every maker comment precedes any verdict",
    ]);
    // A task carries no pair duty.
    expect(bodyVerdicts(body, "task").map((check) => check.name)).toEqual([
      "one report block per live acceptance criterion",
      "every maker comment precedes any verdict",
    ]);
  });
});
