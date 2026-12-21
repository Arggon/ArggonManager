/**
 * Carrier ↔ volatile-facts doc contract
 * (task-carrier-lint-no-volatile-facts, story methodology-evidence-loop).
 *
 * A methodology carrier restates facts whose authority lives elsewhere — a
 * byte budget in `measure.ts`/ADR 0006, a runtime pin in the playbook, a date
 * in a tracker item, a PR number in the git log. Every such restatement is a
 * second source of truth that must be re-edited by hand, and the repo's own
 * history shows what happens: the OpenCode pin sat stale in
 * `docs/agents.md` across three refresh waves (`3f835c674`, `a8e267b35` —
 * v2.0.8 → v2.0.10 → v2.0.12, each corrected in place by hand); the smoke
 * scenarios count drifted 11 → 12 at `339e3decd` and was finally deleted by
 * the cut (`20eaca42c`) instead of being corrected again; and the open items
 * `bug-agents-md-says-nine-mcp-tools`, `bug-mcp-budget-contradicted-across-docs`,
 * `task-engineering-doc-restates-more-drifted-facts` and
 * `task-adr-index-parity-status-classes-line-ref-stale` are the same class.
 *
 * THE RULE (decided at Gate A of task-carrier-lint-no-volatile-facts): a
 * carrier may not state a volatile fact in prose outside exempt regions. A
 * finding means "a restatement exists here", never "this number is wrong" —
 * the remediation is the PR #618 decision: delete the restatement and point
 * at the authority, or make a check read the authority. NEVER correct the
 * number. No big-bang rewrite (exploration-014 C5): the rule ships with a
 * committed allowlist of the existing findings and fails only on NEW volatile
 * facts.
 *
 * Fact kinds, and why each shape is in:
 * - `iso-date` — an absolute date claims "as of now" and goes stale silently
 *   (the baseline-date mismatch of `bug-context-report-baseline-date-mismatch`
 *   is this class on a code surface).
 * - `size-figure` — byte figures move on every re-measure: the ADR 0006 core
 *   budget in `agents.md` ("120 KiB (122,880 bytes)") is restated prose, and
 *   `bug-mcp-budget-contradicted-across-docs` is the same class drifted on
 *   README/json-output.
 * - `digit-count` — digit-based counts with a drift-prone noun. The noun list
 *   (tests, items, tools, workflows, files, scenarios, enforcement points) is
 *   tuned to the classes that actually drifted here: scenarios 11 → 12
 *   (`339e3decd`), tools nine → fifteen (`bug-agents-md-says-nine-mcp-tools`,
 *   whose simulated drift is exactly `says "9 tools"`), workflows "2 of 5"
 *   (`task-engineering-doc-restates-more-drifted-facts`). Spelled-out counts
 *   ("sixteen Code Mode tools") are deliberately OUT: `mcp-doc-contract.test.ts`
 *   already pins those against the registry, and a second scanner over the
 *   same words would be a third source of truth. Counts whose noun never
 *   drifted here ("3 candidates", "2 phases") stay out until one does — the
 *   list widens on evidence, never on plausibility.
 * - `pr-ref` — `#NNN`; the renumber waves and squash history make PR/issue
 *   numbers a restatement that review cannot eyeball (`convention.md` cites
 *   #49/#50/#870/PR #228 in prose today).
 * - `commit-id` — 7–40 hex characters with at least one digit. ZERO live
 *   findings today: the carriers learned to put commit ids in code spans
 *   (`engineering.md` §status-flip cites `171f43b3` backticked). The kind
 *   stays armed because the drift is real (bare ids existed pre-cut) and the
 *   premise test below pins that it detects, so it cannot rot into a no-op.
 * - `line-ref` — `file.ts:NNN`; `task-adr-index-parity-status-classes-line-ref-stale`
 *   is exactly this class (PR #618 cited `adr-index-parity.test.ts:125-131`,
 *   #620 moved the constant to `:191`). That instance lives in a test header,
 *   outside this lint's markdown scope — the kind is armed for the carriers,
 *   pinned by the premise test, zero live findings today.
 * - `version-triplet` — dependency/runtime versions; the pin refresh waves
 *   above are the proof. TUNING, measured not asserted: lookarounds exclude a
 *   dotted quad (`127.0.0.1` in `references/json-contract.md` was a measured
 *   false positive), and dropping `\b` for the leading lookbehind means
 *   `v2.0.12` matches where the old pattern missed it (both pinned in the
 *   premise test).
 *
 * Exempt regions, each justified:
 * - YAML frontmatter — machine-parsed metadata and the AUTHORITY for its own
 *   fields (`SKILL.md`'s `version:` is stated there and nowhere else; that is
 *   the source, not a restatement, and deleting it breaks the skill loader).
 * - Fenced code blocks and inline code spans — commands, JSON examples and
 *   grammars, and the carriers' deliberate shape for volatile identifiers
 *   (the backticked commit ids in `engineering.md`): a scanner reading them
 *   flags documentation, not prose restatements.
 * - Link anchors (text and target of `[a](b)`) — a navigation label pointing
 *   at its authority; the fact lives at the target, and the link checker and
 *   the doc-contract suites own the targets. Reference-style links are not
 *   exempt because the scope carries none (measured: zero `[x][y]` shapes).
 * - Dated amendment/status-note blockquotes and their continuation lines — a
 *   blockquote run carrying an ISO date is a dated record (an amendment or
 *   status note), the repo's correction mechanism
 *   (`task-dated-correction-not-self-verifying`); it is history, not current
 *   state. An UNDATED blockquote is scanned (the carriers' own header
 *   blockquotes are undated and scanned).
 * - Dated comment headings through the next heading — the dated reviewer/
 *   amendment comment sections (`engineering.md` has four) are verbatim
 *   history per `docs/agents.md` §0 and the PR #586 ruling; the next heading
 *   ends the exemption and is scanned itself.
 *
 * The allowlist: `ArggonManager/volatile-facts-allowlist.json`, the
 * `spec-analyze --save-baseline` shape (stable, committable, sorted, NO
 * timestamps): `{ schemaVersion, conventionVersion, count, findings[] }` with
 * entries `{ file, kind, excerpt, item }`. Identity is (file, kind, excerpt)
 * — the line number is reported but not identity, so an unrelated edit above
 * a line does not churn the committed file. Each entry cites the tracker item
 * that tracks it, and the suite resolves every cited id through the kernel's
 * own loader (`loadItems` — one path grammar, the kernel's) so a citation to
 * an unfiled item fails the suite instead of pointing at a ghost.
 * The shrink-only rule: a NEW finding fails the gate (grow is refused); an
 * allowlist entry that no longer matches a live finding fails the shrink pin
 * (the allowlist only ever shrinks, so remediated facts must REMOVE their
 * entry — a stale entry is an over-grown allowlist, not history). Mirrors
 * `spec analyze --baseline` semantics: resolved findings do not pass silently,
 * they require the allowlist to shrink in the same change.
 *
 * Past-drift proof: the probe at
 * `/tmp/opencode/arggon-evidence/task-carrier-lint-no-volatile-facts/`
 * (`inventory.ts rev <commit> <file>`) feeds historical revisions into the
 * same exported scanner: `git show 3f835c674~1:ArggonManager/docs/agents.md`
 * flags `opencode v2.0.8` at :295 (version-triplet) — absent from the whole
 * scope today; `a8e267b35~1` flags `opencode v2.0.10` at :306 — absent today;
 * `339e3decd` flags `12 scenarios` at :295 (digit-count) — the count is gone
 * from today's text (the cut deleted it, "the context/hygiene scenarios").
 * Today's text is NOT clean overall — the 33 live findings are exactly the
 * committed allowlist, which is the premise this suite rests on.
 *
 * Scope is the Gate A list: the three carriers, `docs/references/*.md`,
 * `docs/runbooks/*.md`, `skills/arggon-cli/SKILL.md` + its `references/*.md`,
 * the root `AGENTS.md` and `templates/docs/AGENTS.md` — but NOT the
 * per-adapter `templates/docs/<adapter>/agents/` trees (generated seams owned
 * by their own suites) and
 * not ADRs/specs/plans/explorations/tracker items: dated records of what was
 * true when written, superseded rather than rewritten.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadItems } from "@arggondev/lib";
import {
  VOLATILE_FACTS_ALLOWLIST_SCHEMA_VERSION,
  diffAgainstAllowlist,
  scanVolatileFacts,
  volatileFactIdentity,
  type VolatileFactAllowlistEntry,
  type VolatileFactFinding,
} from "./volatile-facts-doc-contract.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ALLOWLIST_FILE = "ArggonManager/volatile-facts-allowlist.json";

/** The Gate A scope, pinned so a file can only join by editing this list. */
const SCOPE_FILES: readonly string[] = [
  "ArggonManager/docs/agents.md",
  "ArggonManager/docs/engineering.md",
  "ArggonManager/docs/convention.md",
  "ArggonManager/docs/references/agent-runtime.md",
  "ArggonManager/docs/references/convention.md",
  "ArggonManager/docs/references/documentation.md",
  "ArggonManager/docs/references/engineering.md",
  "ArggonManager/docs/references/orchestration.md",
  "ArggonManager/docs/runbooks/README.md",
  "ArggonManager/docs/runbooks/agent-recovery.md",
  "ArggonManager/docs/runbooks/release.md",
  "skills/arggon-cli/SKILL.md",
  "skills/arggon-cli/references/exploration.md",
  "skills/arggon-cli/references/friction.md",
  "skills/arggon-cli/references/json-contract.md",
  "skills/arggon-cli/references/methodology.md",
  "skills/arggon-cli/references/orchestration.md",
  "skills/arggon-cli/references/pitfalls.md",
  "AGENTS.md",
  "templates/docs/AGENTS.md",
];

function read(relative: string): string {
  return readFileSync(join(repoRoot, relative), "utf8");
}

/** The committed allowlist, verbatim. */
function readAllowlist(): {
  schemaVersion: number;
  conventionVersion: number;
  count: number;
  findings: VolatileFactAllowlistEntry[];
} {
  return JSON.parse(read(ALLOWLIST_FILE));
}

/** Scan the real scope, sorted deterministically. */
function scanScope(): VolatileFactFinding[] {
  return scanVolatileFacts(SCOPE_FILES.map((file) => ({ file, text: read(file) })));
}

describe("volatile-facts scanner (premise: it detects, and it exempts)", () => {
  it("finds each fact kind in prose (premise)", () => {
    const one = (text: string, kind: string) =>
      scanVolatileFacts([{ file: "t.md", text }]).filter((f) => f.kind === kind);
    expect(one("budget is 120 KiB hard.\n", "size-figure")).toHaveLength(1);
    expect(one("122,880 bytes combined.\n", "size-figure")).toHaveLength(1);
    expect(one("probed on 2026-10-15 at the site.\n", "iso-date")).toHaveLength(1);
    expect(one("the suite runs 12 scenarios today.\n", "digit-count")).toHaveLength(1);
    expect(one("shipped in PR #615 last week.\n", "pr-ref")).toHaveLength(1);
    expect(one("the accept commit 3d612032 landed.\n", "commit-id")).toHaveLength(1);
    expect(one("read measure.ts:352 for the bound.\n", "line-ref")).toHaveLength(1);
    expect(one("pinned 2.0.12 in the playbook.\n", "version-triplet")).toHaveLength(1);
    expect(one("pinned v2.0.12 in the playbook.\n", "version-triplet")).toHaveLength(1);
  });

  it("tuned version-triplet both ways on measured text (premise)", () => {
    // 127.0.0.1 is an address, not a version — the measured false positive.
    const hits = (text: string) => scanVolatileFacts([{ file: "t.md", text }]).map((f) => f.kind);
    expect(hits("binds 127.0.0.1 only.\n")).toEqual([]);
    expect(hits("binds 127.0.0.1:8080 only.\n")).toEqual([]);
    // …and the lookbehind must not blind it to v-prefixed pins.
    expect(hits("runtime v2.0.29 here.\n")).toEqual(["version-triplet"]);
  });

  it("exempts code, frontmatter, links and dated records — and nothing else (premise)", () => {
    const kinds = (text: string) =>
      scanVolatileFacts([{ file: "t.md", text }]).map((f) => `${f.kind}@${f.line}`);
    // inline code spans and fenced blocks are machine-read shapes
    expect(kinds("the budget `120 KiB` is code.\n")).toEqual([]);
    expect(kinds("```bash\narggon doctor --budget # 120 KiB\n```\n")).toEqual([]);
    // frontmatter is the authority for its own fields
    expect(kinds("---\nversion: 0.5.0\n---\n\nprose stays scanned: 2 files.\n")).toEqual([
      "digit-count@5",
    ]);
    // link anchors are navigation labels
    expect(kinds("see [the 120 KiB budget](./budget.md) for the bound.\n")).toEqual([]);
    // a DATED blockquote is a record — the run and its continuation lines too
    const datedQuote = kinds(
      "> amended 2026-10-06: the cap is 120 KiB now\n> still quoting: 15 tools\n\ntext. PR #618\n",
    );
    expect(datedQuote).toEqual(["pr-ref@4"]);
    // an UNDATED blockquote is scanned
    expect(kinds("> the cap is 120 KiB\n")).toEqual(["size-figure@1"]);
    // a dated comment heading exempts its body through the next heading;
    // the next heading itself is scanned again
    const section = kinds(
      "### 2026-10-04 @gonzalo\n\nthe cap is 120 KiB.\n\n## Next\n\nthe cap is 120 KiB again.\n",
    );
    expect(section).toEqual(["size-figure@7"]);
  });

  it("identity ignores the line number, so edits above do not churn the allowlist (premise)", () => {
    const a = scanVolatileFacts([{ file: "t.md", text: "first.\n\ncap is 120 KiB.\n" }]);
    const b = scanVolatileFacts([{ file: "t.md", text: "first.\n\n\n\ncap is 120 KiB.\n" }]);
    expect(a[0]!.line).not.toBe(b[0]!.line);
    expect(volatileFactIdentity(a[0]!)).toBe(volatileFactIdentity(b[0]!));
  });

  it("a throwaway volatile fact outside the allowlist fails the gate (premise)", () => {
    // An in-memory document (never written to the repo) carrying one ISO date
    // the allowlist has never seen: the gate must refuse it, naming it.
    const doc = {
      file: "ArggonManager/docs/runbooks/release.md",
      text: "Scratch probe recorded 2027-01-05 for the gate premise.\n",
    };
    const { added } = diffAgainstAllowlist(scanVolatileFacts([doc]), readAllowlist().findings);
    expect(added).toHaveLength(1);
    expect(added[0]!.kind).toBe("iso-date");
    expect(added[0]!.excerpt).toContain("2027-01-05");
  });

  it("is deterministic: same bytes, same findings, sorted", () => {
    const text = "2026-10-06 and PR #618 and 120 KiB.\n";
    expect(scanVolatileFacts([{ file: "t.md", text }])).toEqual(
      scanVolatileFacts([{ file: "t.md", text }]),
    );
  });

  it("the shrink-only rule fails in both directions (premise)", () => {
    const finding: VolatileFactFinding = {
      file: "t.md",
      line: 3,
      kind: "size-figure",
      excerpt: "cap is 120 KiB",
    };
    const covered: VolatileFactAllowlistEntry[] = [
      { file: finding.file, kind: finding.kind, excerpt: finding.excerpt, item: "task-t" },
    ];
    // a NEW fact with no entry is the gate's failure (grow refused)
    expect(diffAgainstAllowlist([finding], []).added).toHaveLength(1);
    expect(diffAgainstAllowlist([finding], covered).added).toEqual([]);
    // an entry whose fact is gone is the shrink pin's failure (shrink required)
    expect(diffAgainstAllowlist([], covered).stale).toEqual(covered);
    // a changed excerpt is a NEW fact, not a rebranded entry
    const moved = { ...finding, excerpt: "cap is 120 KiB (122,880 bytes)" };
    expect(diffAgainstAllowlist([moved], covered).added).toHaveLength(1);
    expect(diffAgainstAllowlist([moved], covered).stale).toEqual(covered);
  });
});

describe("the carriers state no volatile fact outside the committed allowlist", () => {
  it("scope files exist and are non-empty (premise)", () => {
    for (const file of SCOPE_FILES) {
      expect(existsSync(join(repoRoot, file)), file).toBe(true);
      expect(statSync(join(repoRoot, file)).size, file).toBeGreaterThan(0);
    }
  });

  it("no NEW volatile fact beyond the allowlist (the gate)", () => {
    const { added } = diffAgainstAllowlist(scanScope(), readAllowlist().findings);
    expect(added.map((f) => `${f.file}:${f.line} [${f.kind}] ${f.excerpt}`)).toEqual([]);
  });

  it("the allowlist can shrink but not grow (the shrink pin)", () => {
    const allowlist = readAllowlist();
    const findings = scanScope();
    const { stale } = diffAgainstAllowlist(findings, allowlist.findings);
    expect(
      stale.map((e) => `${e.file} [${e.kind}] ${e.excerpt}`),
      "stale allowlist entries: the fact is gone — shrink the allowlist in the same change as the remediation",
    ).toEqual([]);
    // schema: the spec-analyze-baseline shape, no volatile fields
    expect(allowlist.schemaVersion).toBe(VOLATILE_FACTS_ALLOWLIST_SCHEMA_VERSION);
    expect(allowlist.conventionVersion).toBeGreaterThan(0);
    expect(allowlist.count).toBe(allowlist.findings.length);
    expect(Object.keys(allowlist).sort()).toEqual([
      "conventionVersion",
      "count",
      "findings",
      "schemaVersion",
    ]);
    // every entry cites a work item that EXISTS in the tracker, resolved
    // through the kernel's own loader — one path grammar, never a second one
    const trackerIds = new Set(loadItems(join(repoRoot, "ArggonManager")).map((item) => item.id));
    expect(trackerIds.size).toBeGreaterThan(0);
    const uncited = allowlist.findings.filter((entry) => !trackerIds.has(entry.item));
    expect(
      uncited.map((e) => `${e.file} cites "${e.item}", which is not a work item in the tracker`),
    ).toEqual([]);
    // deterministic file: sorted, no duplicate identities
    const identities = allowlist.findings.map(volatileFactIdentity);
    expect(new Set(identities).size).toBe(identities.length);
    const sorted = [...allowlist.findings].sort(
      (a, b) =>
        a.file.localeCompare(b.file) ||
        a.kind.localeCompare(b.kind) ||
        a.excerpt.localeCompare(b.excerpt),
    );
    expect(allowlist.findings).toEqual(sorted);
    // and the allowlist is exactly today's findings — nothing parked for later
    const live = new Set(findings.map(volatileFactIdentity));
    expect(identities.every((id) => live.has(id))).toBe(true);
  });

  it("the live findings distribute over the scope like the committed allowlist says", () => {
    // Guards the premise from both sides: a scanner narrowed to one file (or
    // an allowlist generated over a narrower file list) would still pass the
    // two assertions above while the rule silently stopped covering carriers.
    const findings = scanScope();
    expect(findings.length, "the lint must keep finding the restatements it allows").toBe(
      readAllowlist().count,
    );
    const files = new Set(findings.map((f) => f.file));
    expect(files.size).toBe(new Set(readAllowlist().findings.map((f) => f.file)).size);
    // at least three files carry restatements — the rule is not a single-file gate
    expect(files.size).toBeGreaterThanOrEqual(3);
  });
});

describe("every scope file is read the same way", () => {
  // A file the scanner cannot read (encoding, permissions) would scan as empty
  // and pass vacuously; readdir pins the directory listing to the constant.
  it("references/ and runbooks/ listings match the scope constant", () => {
    for (const [dir, prefix] of [
      ["ArggonManager/docs/references", "ArggonManager/docs/references/"],
      ["ArggonManager/docs/runbooks", "ArggonManager/docs/runbooks/"],
      ["skills/arggon-cli/references", "skills/arggon-cli/references/"],
    ] as const) {
      const onDisk = readdirSync(join(repoRoot, dir))
        .filter((name) => name.endsWith(".md"))
        .map((name) => prefix + name)
        .sort();
      const inScope = SCOPE_FILES.filter((file) => file.startsWith(prefix)).sort();
      expect(inScope).toEqual(onDisk);
    }
  });
});
