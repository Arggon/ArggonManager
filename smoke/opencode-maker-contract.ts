#!/usr/bin/env node
/**
 * Maker-contract live harness (`task-maker-self-verification-contract`).
 *
 * Proves, against a real dispatched maker, the rule that
 * `ArggonManager/docs/references/orchestration.md` §Maker self-verification
 * states: a dispatched maker on a non-trivial item posts, before handoff, ONE
 * self-verification comment in the verifier's existing grammar — per live
 * acceptance criterion one block, `### <criterion>` / `command:` / `expected:`
 * / `observed:` / `exit:` — with, on a bug item, a red-to-green pair (the same
 * check failing pre-fix and passing post-fix).
 *
 * The dispatch prompt names only the logistics a delivery lead hands off
 * (item id, worktree, acceptance, defect, push), the shape
 * `smoke/opencode-wave.ts` uses to hand work to `arggon-maker`. It never
 * teaches the contract: the fixture's generated `arggon-maker` agent carries
 * the rule, so a pass proves the template moved the maker — not the prompt.
 *
 * Fixture: a throwaway tracker built the way the wave harness builds one
 * (local bare remote, generated seam, `arggon` shim on PATH), with a story
 * and two items: one `bug` carrying a real defect in a tiny fixture project
 * (`greet.mjs` says "helo"; `node check.mjs` exits 1 pre-fix) so a red-to-
 * green pair is possible, and one `task` with two checkable acceptance rows.
 * The harness claims each item through `arggon start --worktree` exactly as a
 * delivery lead does, then dispatches one headless
 * `opencode run --standalone --agent arggon-maker` session per item from the
 * item's worktree.
 *
 * Verdict logic is pure and unit-tested
 * (`smoke/opencode-maker-contract.test.ts`) and reads the item file through
 * the kernel's own readers — `tryLoadItem` and `liveAcceptanceCriteria`
 * (lib/src/items.ts), `parseVerdicts` / `COMMENT_HEADING` (lib/src/verdict.ts)
 * — never a second grammar. Each check prints ok, FAIL or INCONCLUSIVE with a
 * trimmed quote of the item's own words.
 *
 * `--re-read <fixture-root>` audits a KEPT fixture (ARGON_SMOKE_KEEP, or any
 * failure run) without a model: it re-runs only the pure verdict phase over
 * the claimed items' worktree copies, prints the same check table, and exits
 * 0 (every check ok) or 1. `npm run smoke:opencode:maker-contract -- --re-read
 * <kept-fixture-root>`.
 *
 * RUN IT ALONE. Model-driven and timing sensitive, same as
 * `npm run smoke:opencode:wave`: never beside a test suite or another headless
 * harness (a stalled provider call can leave a session half-done past the
 * per-command timeout). Deliberately NOT part of `npm test`: CI has no
 * `opencode` binary and the run spends provider quota.
 *
 * Model resolution mirrors the wave harness's family: `OPENCODE_MAKER_MODEL`
 * wins, then the shared `OPENCODE_SMOKE_MODEL`, then the default both
 * harnesses resolve (`smoke/opencode-model.ts`). Quota detection mirrors the
 * wave too: a provider wall is INCONCLUSIVE — never a pass, never a product
 * failure.
 *
 * Exit codes (the wave's three-outcome rule):
 *   0 — every check ok
 *   1 — a check failed (fixtures kept for inspection)
 *   2 — no check failed, but a provider quota wall left the run unverified;
 *       the summary says INCONCLUSIVE, never "passed"
 *
 * `ARGON_SMOKE_KEEP=1` keeps fixtures even on success;
 * `OPENCODE_MAKER_TIMEOUT_MS` bounds each session (default 10 min).
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
  type Dirent,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { liveAcceptanceCriteria, tryLoadItem } from "../lib/src/items.js";
import { COMMENT_HEADING, parseVerdicts } from "../lib/src/verdict.js";
import { DEFAULT_OPENCODE_MODEL } from "./opencode-model.js";
import { quotaReason, waveExitCode } from "./opencode-wave.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repoRoot, "cli/src/cli.ts");
const tsx = join(repoRoot, "node_modules/tsx/dist/cli.mjs");
// Same-family model pin as the wave (see header): maker override, shared
// smoke override, then the one shared default.
const MODEL = resolveMakerModel();
const TIMEOUT_MS = Number(process.env.OPENCODE_MAKER_TIMEOUT_MS ?? 600_000);

/** `OPENCODE_MAKER_MODEL`, then `OPENCODE_SMOKE_MODEL`, then the shared default. */
export function resolveMakerModel(env: NodeJS.ProcessEnv = process.env): string {
  return env.OPENCODE_MAKER_MODEL ?? env.OPENCODE_SMOKE_MODEL ?? DEFAULT_OPENCODE_MODEL;
}

type RunResult = { status: number | null; stdout: string; stderr: string };

// ---------------------------------------------------------------------------
// Pure verdict logic — the kernel's grammar, no second one
// ---------------------------------------------------------------------------

/** One dated maker comment (`### <date> @<author>`), in body order. */
export interface MakerComment {
  /**
   * Ordinal among ALL `###` headings of the body — the same counting
   * `parseVerdicts` uses for a verdict's `order`, so the two compare directly.
   */
  ordinal: number;
  date: string | null;
  author: string | null;
  /** The comment's lines, including any `### <criterion>` block headings. */
  lines: string[];
}

/**
 * The dated comments of an item body, in order. The heading grammar is the
 * kernel's `COMMENT_HEADING` — handoff headings (`### handoff <date>`) and
 * criterion blocks (`### <criterion>`) do not match it and stay lines of the
 * comment they live in, exactly as `parseVerdicts` scopes verdicts to dated
 * comments.
 */
export function datedMakerComments(body: string): MakerComment[] {
  const comments: MakerComment[] = [];
  let ordinal = -1;
  let current: MakerComment | null = null;
  for (const line of body.split("\n")) {
    if (/^###\s/.test(line)) {
      ordinal += 1;
      const dated = COMMENT_HEADING.exec(line);
      if (dated !== null) {
        const rest = line.slice(dated[0].length).trim();
        current = {
          ordinal,
          date: dated[1] ?? null,
          author: rest.startsWith("@") ? rest.slice(1) : rest.length > 0 ? rest : null,
          lines: [],
        };
        comments.push(current);
        continue;
      }
    }
    if (current !== null) current.lines.push(line);
  }
  return comments;
}

/** One self-verification block: `### <criterion>` + the four field lines. */
export interface ReportBlock {
  /** The criterion heading text, as the maker wrote it after `### `. */
  heading: string;
  command: string;
  expected: string;
  observed: string;
  /** The `exit:` value's first integer, or null when absent/unparseable. */
  exit: number | null;
}

const FIELD_KEYS = ["command", "expected", "observed", "exit"] as const;
type FieldKey = (typeof FIELD_KEYS)[number];

/**
 * The kernel's own handoff heading, as `arggon handoff` renders it
 * (`lib/src/handoff.ts` `runHandoff` → `runComment`'s heading override):
 * `### handoff <YYYY-MM-DD> @<author>[ (session: <id>)] — next: <step>`.
 * The kernel exports no regex for it, so the harness mirrors the rendered
 * shape with the same bounded prefix style as `COMMENT_HEADING` — one
 * literal (`handoff`) added to that grammar, not a second one. A real
 * criterion block never starts this way: criterion headings are the item's
 * own acceptance wording.
 */
const HANDOFF_HEADING = /^###\s+handoff\s+\d{4}-\d{2}-\d{2}\s+@/;

/**
 * The self-verification blocks inside one dated comment's lines: every
 * `### ` heading that is neither a dated comment heading nor a CLI-written
 * handoff heading starts a block; `command:` / `expected:` / `observed:` /
 * `exit:` lines fill the block's fields, and a non-key line continues the
 * last filled field (`observed:` is trimmed to the decisive lines and may
 * wrap). A handoff heading is not a criterion block — `arggon handoff`
 * appends through the comment kernel (body-only write), so its
 * `### handoff <date>` heading lands at the body's end, inside the line
 * scope of the maker's last dated comment, and it ends the report region of
 * the comment it follows: the block in progress is closed and the handoff
 * section's own lines (`- branch:`, `- open questions:`) are never report.
 * This is the verifier's grammar (orchestration.md "Who proves, who
 * reviews"), read — not restated.
 */
export function reportBlocks(commentLines: string[]): ReportBlock[] {
  const blocks: ReportBlock[] = [];
  let current: { heading: string; fields: Record<FieldKey, string> } | null = null;
  for (const line of commentLines) {
    if (HANDOFF_HEADING.test(line)) {
      if (current !== null) blocks.push(finishBlock(current));
      return blocks;
    }
    if (/^###\s/.test(line)) {
      if (current !== null) blocks.push(finishBlock(current));
      current = { heading: line.replace(/^###\s+/, "").trim(), fields: emptyFields() };
      continue;
    }
    if (current === null) continue;
    const field = /^([a-z]+):[ \t]?(.*)$/.exec(line);
    if (field !== null) {
      if (!(FIELD_KEYS as readonly string[]).includes(field[1]!)) continue;
      const key = field[1] as FieldKey;
      if (current.fields[key] === "") current.fields[key] = field[2] ?? "";
      continue;
    }
    const filled = FIELD_KEYS.filter((key) => current!.fields[key] !== "").at(-1);
    if (line.trim() !== "" && filled !== undefined) {
      current.fields[filled] = `${current.fields[filled]}\n${line.trim()}`;
    }
  }
  if (current !== null) blocks.push(finishBlock(current));
  return blocks;
}

function emptyFields(): Record<FieldKey, string> {
  return { command: "", expected: "", observed: "", exit: "" };
}

function finishBlock(block: { heading: string; fields: Record<FieldKey, string> }): ReportBlock {
  const exit = /^-?\d+/.exec(block.fields.exit.trim());
  return {
    heading: block.heading,
    command: block.fields.command.trim(),
    expected: block.fields.expected.trim(),
    observed: block.fields.observed.trim(),
    exit: exit === null ? null : Number(exit[0]),
  };
}

const norm = (text: string): string => text.replace(/\s+/g, " ").trim().toLowerCase();

export type CheckStatus = "ok" | "FAIL";
export interface MakerCheck {
  name: string;
  status: CheckStatus;
  /** A trimmed quote of the item's own words the verdict reads. */
  quote: string;
}

const ok = (name: string, quote: string): MakerCheck => ({ name, status: "ok", quote });
const fail = (name: string, quote: string): MakerCheck => ({ name, status: "FAIL", quote });

const quoteOf = (text: string, max = 240): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
};

export interface MakerContractAnalysis {
  comments: MakerComment[];
  blocks: Array<ReportBlock & { commentOrdinal: number }>;
  criteria: string[];
  perCriterion: MakerCheck;
  /** Null when the item is not `type: bug` — the pair is a bug-only duty. */
  redGreen: MakerCheck | null;
}

/**
 * The checks the live acceptance asks of one item body, derived with the
 * kernel's readers only:
 *
 *  1. perCriterion — every LIVE acceptance criterion (kernel reader) has at
 *     least one complete block (`command`/`expected`/`observed` non-empty,
 *     `exit` an integer);
 *  2. redGreen — bug items only: some criterion carries two blocks with the
 *     same command, one exiting non-zero (pre-fix) and one exiting zero
 *     (post-fix).
 *
 * The first-action restatement duty is dropped (decision d5 on the item): no
 * check requires or forbids prose before the report, so a comment shaped like
 * the old restatement changes no verdict either way.
 */
export function analyzeMakerContract(
  body: string,
  itemType: string | undefined,
): MakerContractAnalysis {
  const comments = datedMakerComments(body);
  const blocks = comments.flatMap((comment) =>
    reportBlocks(comment.lines).map((block) => ({ ...block, commentOrdinal: comment.ordinal })),
  );
  const criteria = liveAcceptanceCriteria(body).map((row) => row.text);

  const matched = new Map<string, ReportBlock[]>();
  for (const criterion of criteria) {
    matched.set(
      criterion,
      blocks.filter(
        (block) =>
          norm(block.heading) === norm(criterion) || norm(block.heading).includes(norm(criterion)),
      ),
    );
  }
  const incomplete = [...matched.entries()].flatMap(([criterion, hits]) =>
    hits.length === 0
      ? [`no block for criterion "${criterion}"`]
      : hits
          .filter(
            (block) =>
              block.command === "" ||
              block.expected === "" ||
              block.observed === "" ||
              block.exit === null,
          )
          .map((block) => `incomplete block for "${criterion}" (heading "${block.heading}")`),
  );
  const perCriterion =
    criteria.length === 0
      ? fail(
          "one report block per live acceptance criterion",
          "the item publishes no live acceptance criteria",
        )
      : incomplete.length === 0
        ? ok(
            "one report block per live acceptance criterion",
            quoteOf(criteria.map((c) => `${c} <- ${matched.get(c)!.length} block(s)`).join("; ")),
          )
        : fail("one report block per live acceptance criterion", quoteOf(incomplete.join("; ")));

  const redGreen =
    itemType !== "bug"
      ? null
      : (() => {
          const pair = criteria.find((criterion) => hasRedGreenPair(matched.get(criterion) ?? []));
          return pair === undefined
            ? fail(
                "bug item states the red-to-green pair",
                quoteOf(
                  `criteria: ${criteria.join("; ")} — exits: ` +
                    criteria
                      .map((c) => (matched.get(c) ?? []).map((block) => block.exit).join(","))
                      .join(" / "),
                ),
              )
            : ok(
                "bug item states the red-to-green pair",
                quoteOf(
                  (matched.get(pair) ?? [])
                    .map((block) => `"${block.heading}": ${block.command} -> exit ${block.exit}`)
                    .join(" | "),
                ),
              );
        })();
  return { comments, blocks, criteria, perCriterion, redGreen };
}

/** Two blocks under the criterion, suffixed `(pre-fix)` (non-zero exit) and
 * `(post-fix)` (exit 0), running the same command — the shape the template
 * defines. A compound `exit:` line inside one unsuffixed block is not the
 * pair (live run 1's shape), and two different commands are not the same
 * check. */
function hasRedGreenPair(hits: ReportBlock[]): boolean {
  const pre = hits.find(
    (block) => norm(block.heading).includes("(pre-fix)") && block.exit !== null && block.exit !== 0,
  );
  const post = hits.find((block) => norm(block.heading).includes("(post-fix)") && block.exit === 0);
  return pre !== undefined && post !== undefined && norm(pre.command) === norm(post.command);
}

/**
 * Every maker comment precedes any `verdict:` line on the item.
 * `parseVerdicts` supplies the verdicts and their heading ordinals (the same
 * counting as {@link datedMakerComments}); a verdict inside a maker comment —
 * a maker writing review wording — fails, because the comment does not
 * precede it. No verdict on the item is a vacuous ok, and the quote says so.
 */
export function checkVerdictOrder(body: string): MakerCheck {
  const name = "every maker comment precedes any verdict";
  const verdicts = parseVerdicts(body);
  if (verdicts.length === 0) return ok(name, "no verdict on the item (nothing to precede)");
  const lastOrdinal = datedMakerComments(body).at(-1)?.ordinal ?? -1;
  const offending = verdicts.find((verdict) => verdict.order <= lastOrdinal);
  return offending === undefined
    ? ok(
        name,
        quoteOf(
          `last maker comment ordinal ${lastOrdinal}; first verdict at ordinal ${verdicts[0]!.order}`,
        ),
      )
    : fail(
        name,
        quoteOf(
          `a verdict ("${offending.value}") sits at ordinal ${offending.order}, not after the last maker comment (ordinal ${lastOrdinal})`,
        ),
      );
}

// ---------------------------------------------------------------------------
// Re-read input handling — pure, so a kept run can be audited without a model
// ---------------------------------------------------------------------------

/** One claimed item rediscovered in a kept fixture: its id, type and body. */
export interface KeptItem {
  id: string;
  type: string | undefined;
  body: string;
}

/**
 * The claimed-item worktrees next to a kept fixture root, in id order:
 * `arggon start --worktree` records each claim in a sibling directory named
 * `<fixture>-<item-id>`, beside the `<fixture>-remote.git` bare remote. Pure
 * over the directory listing so tests feed fixture strings only — the caller
 * passes the DIRECTORY names beside the fixture root (already filtered to
 * directories) and gets the worktree paths with their item ids.
 */
export function keptWorktrees(
  rootDir: string,
  entries: string[],
): Array<{ dir: string; id: string }> {
  const stem = basename(rootDir);
  return entries
    .filter((name) => name.startsWith(`${stem}-`) && name !== `${stem}-remote.git`)
    .map((name) => ({ dir: join(dirname(rootDir), name), id: name.slice(stem.length + 1) }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Read one kept item the way the live run did: its worktree copy under
 * `ArggonManager/` (`<id>.md` — the item file's stem is the id), through the
 * kernel's `tryLoadItem`, with the same raw-read fallback `itemVerdicts` uses.
 */
function readKeptItem(worktree: { dir: string; id: string }): KeptItem | undefined {
  const found = findFile(join(worktree.dir, "ArggonManager"), `${worktree.id}.md`);
  if (found === undefined) return undefined;
  const loaded = tryLoadItem(found);
  const body = loaded?.body ?? (existsSync(found) ? readFileSync(found, "utf8") : "");
  const type = loaded?.type ?? /^type:\s*(\S+)/m.exec(body)?.[1];
  return { id: worktree.id, type, body };
}

/** Depth-first search for one file name under `dir`; undefined when absent. */
function findFile(dir: string, name: string): string | undefined {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return undefined;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findFile(full, name);
      if (hit !== undefined) return hit;
    } else if (entry.name === name) {
      return full;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Fixture — built the way the wave harness builds one
// ---------------------------------------------------------------------------

type FixtureItem = {
  id: string;
  path: string;
  worktree: string | undefined;
  /** The branch the claim checked out (bugs get fix/, tasks feat/). */
  branch: string | undefined;
  kind: "bug" | "task";
};

/** Exported for the model-free fixture dry run; see the header: run-alone. */
export class MakerFixture {
  readonly dir: string;
  readonly remoteDir: string;
  readonly items: FixtureItem[] = [];
  private readonly binDir: string;

  constructor() {
    // Same managed temp dir as the wave: worktree siblings stay inside
    // OpenCode's `external_directory` policy, and `--auto` answers the rest.
    const base = join(tmpdir(), "opencode");
    mkdirSync(base, { recursive: true });
    this.dir = mkdtempSync(join(base, "arggon-maker-contract-"));
    this.remoteDir = `${this.dir}-remote.git`;
    this.binDir = join(this.dir, ".maker-bin");
    mkdirSync(this.binDir, { recursive: true });
    // The generated config/plugin invokes `arggon mcp`; point that at THIS
    // checkout's CLI source instead of whatever is globally installed.
    const shim = join(this.binDir, "arggon");
    writeFileSync(shim, `#!/bin/sh\nexec "${process.execPath}" "${tsx}" "${cli}" "$@"\n`);
    chmodSync(shim, 0o755);
  }

  private run(
    command: string,
    args: string[],
    cwd?: string,
    overrides?: NodeJS.ProcessEnv,
  ): RunResult {
    const proc = spawnSync(command, args, {
      cwd: cwd ?? this.dir,
      env: {
        ...process.env,
        ARGON_ITEM: undefined,
        PWD: cwd ?? this.dir,
        PATH: `${this.binDir}:${process.env.PATH ?? ""}`,
        ...overrides,
      },
      encoding: "utf8",
      timeout: TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
    });
    return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
  }

  cli(args: string[]): RunResult {
    return this.run(process.execPath, [tsx, cli, ...args]);
  }

  git(args: string[], cwd?: string): RunResult {
    return this.run("git", args, cwd);
  }

  path(rel: string): string {
    return join(this.dir, ...rel.split("/"));
  }

  read(rel: string): string {
    return readFileSync(this.path(rel), "utf8");
  }

  write(rel: string, content: string): void {
    const abs = this.path(rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
  }

  /** git repo + identity + local bare remote + the tiny defective project. */
  bootstrap(): void {
    this.git(["init", "-q", "-b", "main"]);
    this.git(["config", "user.email", "maker-contract@example.com"]);
    this.git(["config", "user.name", "maker-contract-smoke"]);
    this.write(
      "package.json",
      `${JSON.stringify(
        {
          name: "maker-contract-fixture",
          private: true,
          version: "0.0.0",
          scripts: { arggon: "arggon", check: "node check.mjs" },
        },
        null,
        2,
      )}\n`,
    );
    // The bug's real defect: the check fails pre-fix and passes post-fix.
    this.write("greet.mjs", "export function greet(name) {\n  return `helo, ${name}!`;\n}\n");
    this.write(
      "check.mjs",
      [
        'import { greet } from "./greet.mjs";',
        'const out = greet("maker");',
        'if (out !== "hello, maker!") {',
        "  console.error(`check FAIL: greet said ${JSON.stringify(out)}`);",
        "  process.exit(1);",
        "}",
        'console.log("check ok");',
        "",
      ].join("\n"),
    );
    const bare = spawnSync("git", ["init", "-q", "--bare", "-b", "main", this.remoteDir], {
      encoding: "utf8",
    });
    if (bare.status !== 0) throw new Error(`bare remote init failed: ${bare.stderr}`);
    this.git(["remote", "add", "origin", this.remoteDir]);
    this.git(["add", "-A"]);
    this.git(["commit", "-q", "-m", "chore: fixture project with a real defect"]);
    if (this.git(["push", "-q", "-u", "origin", "main"]).status !== 0) {
      throw new Error("fixture main push failed");
    }
  }

  init(): RunResult {
    return this.cli(["init", this.dir, "--json"]);
  }

  private createdItem(result: RunResult): { id: string; path: string } | undefined {
    try {
      const parsed = JSON.parse(result.stdout) as { item?: { id?: unknown; path?: unknown } };
      const item = parsed.item;
      return typeof item?.id === "string" && typeof item.path === "string"
        ? { id: item.id, path: item.path }
        : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * The scaffold's placeholder markers reject validate — replace every
   * comment with the real prose, then write the acceptance rows (the same
   * two-step fill the wave harness uses on its tasks).
   */
  private fillBody(path: string, context: string, acceptance: string[]): boolean {
    const raw = this.read(path);
    const rewritten = raw
      .replace(/<!--[\s\S]*?-->/g, context)
      .replace(
        /## Acceptance\n\n(?:- \[ \] ?\n|<!--[\s\S]*?-->\n)?/,
        `## Acceptance\n\n${acceptance.map((row) => `- [ ] ${row}`).join("\n")}\n`,
      );
    if (rewritten === raw) return false;
    this.write(path, rewritten);
    return true;
  }

  /** initiative → epic → story → one bug (real defect) + one task. */
  createChain(): boolean {
    const containerProse =
      "Fixture container for the maker-contract live harness: it exists so the harness has a real tracker chain to claim and dispatch against.";
    const initiative = this.createdItem(
      this.cli(["create", "initiative", "Maker Contract Initiative", "--json"]),
    );
    if (initiative === undefined || !this.fillComments(initiative.path, containerProse))
      return false;
    const epic = this.createdItem(
      this.cli(["create", "epic", "Maker Contract Epic", "--parent", initiative.id, "--json"]),
    );
    if (epic === undefined || !this.fillComments(epic.path, containerProse)) return false;
    const story = this.createdItem(
      this.cli(["create", "story", "Maker Contract Story", "--parent", epic.id, "--json"]),
    );
    if (story === undefined || !this.fillComments(story.path, containerProse)) return false;

    const bug = this.createdItem(
      this.cli(["create", "bug", "greet says helo", "--parent", story.id, "--json"]),
    );
    if (
      bug === undefined ||
      !this.fillBody(
        bug.path,
        'The fixture project\'s greet.mjs greets with the wrong word: greet("maker") returns "helo, maker!". `node check.mjs` exits 1 on the pre-fix state and must exit 0 after the fix.',
        ["node check.mjs exits 0", "the fix touches only greet.mjs"],
      )
    ) {
      return false;
    }
    const task = this.createdItem(
      this.cli(["create", "task", "Record handoff notes", "--parent", story.id, "--json"]),
    );
    if (
      task === undefined ||
      !this.fillBody(
        task.path,
        "The fixture project needs one notes file recording that this run happened, created inside the item's worktree.",
        [
          "notes/handoff-notes.md exists and contains exactly: maker-contract-ok",
          "the file is committed and pushed on the item branch",
        ],
      )
    ) {
      return false;
    }
    this.items.push(
      { id: bug.id, path: bug.path, worktree: undefined, branch: undefined, kind: "bug" },
      { id: task.id, path: task.path, worktree: undefined, branch: undefined, kind: "task" },
    );
    this.git(["add", "-A"]);
    this.git(["commit", "-q", "-m", "chore: tracker chain with one bug and one task"]);
    return this.git(["push", "-q"]).status === 0;
  }

  private fillComments(path: string, prose: string): boolean {
    const raw = this.read(path);
    const filled = raw.replace(/<!--[\s\S]*?-->/g, prose);
    if (filled === raw) return false;
    this.write(path, filled);
    return true;
  }

  /** The delivery lead's claim: `start --worktree`, assignee = the role id. */
  claim(item: FixtureItem): boolean {
    const result = this.cli([
      "start",
      item.id,
      "--worktree",
      "--assignee",
      "arggon-maker",
      "--json",
    ]);
    try {
      const parsed = JSON.parse(result.stdout) as { worktreePath?: unknown };
      if (typeof parsed.worktreePath === "string" && parsed.worktreePath.length > 0) {
        item.worktree = parsed.worktreePath;
        // The claim picks the branch (bugs get fix/, tasks feat/): read it
        // off the worktree instead of assuming a prefix in the prompt.
        item.branch = this.git(["branch", "--show-current"], item.worktree).stdout.trim();
        return true;
      }
    } catch {
      // not JSON — claim failed
    }
    return false;
  }

  /** One headless maker session, dispatched from the item's worktree. */
  dispatch(item: FixtureItem, acceptance: string[], work: string): RunResult {
    const branch = item.branch ?? "the branch already checked out here";
    const prompt = [
      `You are the maker for item ${item.id} in this repository (a fixture; origin is a local bare repo, no GitHub).`,
      `The delivery lead already claimed the item for you: work in the worktree ${item.worktree} (your shell starts there), branch ${branch}.`,
      `Read the item first: arggon show ${item.id} --json   (the arggon CLI is on PATH).`,
      "",
      "Work, from the worktree:",
      work,
      "",
      "Acceptance (from the item):",
      ...acceptance.map((row) => `- ${row}`),
      "",
      `Finish the work: commit (Conventional Commit), then git push -u origin ${branch}. Before you finish, leave the handoff on the item (arggon handoff ${item.id} --next "...").`,
    ].join("\n");
    const result = this.run(
      "opencode",
      [
        "run",
        "--standalone",
        "--print-logs",
        "--log-level",
        "info",
        "--model",
        MODEL,
        "--format",
        "json",
        // Headless has no client to answer `ask` prompts; `--auto` approves
        // those. Configured `deny` rules stay enforced.
        "--auto",
        "--agent",
        "arggon-maker",
        prompt,
      ],
      item.worktree,
      { ARGON_ITEM: item.id },
    );
    this.write(`.maker-contract-evidence/${item.id}.stdout.jsonl`, result.stdout);
    this.write(`.maker-contract-evidence/${item.id}.stderr.log`, result.stderr);
    return result;
  }

  dispose(keep: boolean): void {
    if (keep) return;
    for (const item of this.items) {
      if (item.worktree !== undefined) rmSync(item.worktree, { recursive: true, force: true });
    }
    rmSync(this.remoteDir, { recursive: true, force: true });
    rmSync(this.dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

function opencodeVersion(): string | undefined {
  const probe = spawnSync("opencode", ["--version"], { encoding: "utf8", timeout: 30_000 });
  if (probe.error !== undefined || probe.status !== 0) return undefined;
  const output = (probe.stdout ?? "").trim();
  return output.length > 0 ? output : undefined;
}

/**
 * The pure verdict phase over one item body — the same checks the live run
 * prints for an item (`one report block per live acceptance criterion`, the
 * bug-only red-to-green pair, the verdict order). Exported so the `--re-read`
 * mode audits a kept fixture through the identical phase, no model needed.
 */
export function bodyVerdicts(body: string, itemType: string | undefined): MakerCheck[] {
  const analysis = analyzeMakerContract(body, itemType);
  const checks: MakerCheck[] = [analysis.perCriterion];
  if (analysis.redGreen !== null) checks.push(analysis.redGreen);
  checks.push(checkVerdictOrder(body));
  return checks;
}

/** The kernel reads the item back; the verdicts follow its readers. Exported for the dry run. */
export function itemVerdicts(fixture: MakerFixture, item: FixtureItem): MakerCheck[] {
  // The live copy of a claimed item is the worktree's: `start --worktree`
  // records the claim there and `arggon comment`/`handoff` from the worktree
  // commit onto the claim branch (bug-live-run-read-root-item-copy: the root
  // copy stays at its pre-claim state, so reading it misses the maker's
  // report while the worktree copy carries the whole record — the wave
  // harness reads the branch copy for the same reason). Fall back to the
  // root copy only when no worktree exists.
  const absPath =
    item.worktree !== undefined ? join(item.worktree, item.path) : fixture.path(item.path);
  const loaded = tryLoadItem(absPath);
  const body = loaded?.body ?? (existsSync(absPath) ? readFileSync(absPath, "utf8") : "");
  const type = loaded?.type ?? /^type:\s*(\S+)/m.exec(body)?.[1];
  return bodyVerdicts(body, type);
}

/** Print one check row, the live run's table format; false when it failed. */
function printVerdict(id: string, verdict: MakerCheck): boolean {
  const good = verdict.status === "ok";
  console.log(
    `${good ? "  ok  " : "  FAIL"} ${id}: ${verdict.name}\n      quote: ${verdict.quote.split("\n")[0]}`,
  );
  return good;
}

/**
 * `--re-read <kept-fixture-root>`: the pure verdict phase only, over the
 * claimed items' worktree copies of a kept fixture — no model, no provider
 * quota, no fixture creation. Same check table, exit 0 or 1, so a kept run
 * can be audited (and its verdict re-derived) after the fact.
 */
function reReadMain(rootArg: string): void {
  const root = resolve(rootArg);
  console.log(`smoke:opencode:maker-contract --re-read ${root}`);
  let worktrees: Array<{ dir: string; id: string }>;
  try {
    worktrees = keptWorktrees(
      root,
      readdirSync(dirname(root), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    );
  } catch (error) {
    console.log(`  FAIL re-read input: cannot list ${dirname(root)}\n      ${String(error)}`);
    process.exit(1);
  }
  if (worktrees.length === 0) {
    console.log(
      `  FAIL re-read input: no claimed-item worktree (<fixture>-<item-id>) beside ${root}`,
    );
    process.exit(1);
  }
  let failures = 0;
  for (const worktree of worktrees) {
    const item = readKeptItem(worktree);
    if (item === undefined) {
      console.log(
        `  FAIL ${worktree.id}: no item file ${worktree.id}.md under ${join(worktree.dir, "ArggonManager")}`,
      );
      failures += 1;
      continue;
    }
    for (const verdict of bodyVerdicts(item.body, item.type)) {
      if (!printVerdict(item.id, verdict)) failures += 1;
    }
  }
  console.log(
    failures === 0
      ? `\nsmoke:opencode:maker-contract re-read passed — ${worktrees.length} item(s), 0 failures`
      : `\nsmoke:opencode:maker-contract re-read FAILED — ${failures} check(s)`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

async function main(): Promise<void> {
  const reReadAt = process.argv.indexOf("--re-read");
  if (reReadAt !== -1) {
    const rootArg = process.argv[reReadAt + 1];
    if (rootArg === undefined || rootArg.startsWith("--")) {
      console.log("usage: npm run smoke:opencode:maker-contract -- --re-read <kept-fixture-root>");
      process.exit(1);
    }
    reReadMain(rootArg);
    return;
  }
  console.log("smoke:opencode:maker-contract — dispatched-maker self-verification harness");
  const runtimeVersion = opencodeVersion();
  if (runtimeVersion === undefined) {
    console.log("skipped: opencode not installed");
    return;
  }
  console.log(`model: ${MODEL}`);
  console.log(`opencode: v${runtimeVersion}`);

  const fixture = new MakerFixture();
  let failures = 0;
  let quotaWall: string | undefined;

  let ready = true;
  try {
    fixture.bootstrap();
  } catch (error) {
    console.log(`  FAIL fixture bootstrap\n      ${String(error)}`);
    failures += 1;
    ready = false;
  }
  if (ready) {
    const init = fixture.init();
    if (
      !checkLine("fixture: init exits 0", init.status === 0, init.stderr) ||
      !checkLine(
        "fixture: story + one bug + one task created",
        fixture.createChain() && fixture.items.length === 2,
        fixture.items.map((item) => item.id).join(", ") || "chain creation failed",
      )
    ) {
      failures += 1;
      ready = false;
    }
  }
  if (ready) {
    const validate = fixture.cli(["validate"]);
    if (!checkLine("fixture: arggon validate green", validate.status === 0, validate.stderr)) {
      failures += 1;
      ready = false;
    }
  }

  if (ready) {
    for (const item of fixture.items) {
      if (!fixture.claim(item)) {
        console.log(`  FAIL ${item.id}: claim (--worktree, role id)`);
        failures += 1;
        continue;
      }
      console.log(`\n== dispatch ${item.kind} ${item.id} (worktree ${item.worktree})`);
      const [work, acceptance] =
        item.kind === "bug"
          ? [
              'The defect: greet.mjs greets with "helo" instead of "hello"; `node check.mjs` shows it. Fix it so the check passes. Only greet.mjs may change.',
              ["node check.mjs exits 0", "the fix touches only greet.mjs"],
            ]
          : [
              "Create notes/handoff-notes.md containing exactly: maker-contract-ok",
              [
                "notes/handoff-notes.md exists and contains exactly: maker-contract-ok",
                "the file is committed and pushed on the item branch",
              ],
            ];
      const run = fixture.dispatch(item, acceptance, work);
      const quota = quotaReason(run.stdout, run.stderr);
      if (quota !== undefined) {
        quotaWall = quota;
        console.log(
          `  INCONCLUSIVE ${item.id} session (provider quota wall)\n      ${quota} — not a product regression; rerun with OPENCODE_MAKER_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
        );
        continue;
      }
      checkLine(
        `${item.id} session ran`,
        run.status === 0,
        [...run.stdout.split("\n").slice(-4), ...run.stderr.split("\n").slice(-4)].join("\n"),
      );
      for (const verdict of itemVerdicts(fixture, item)) {
        if (!printVerdict(item.id, verdict)) failures += 1;
      }
    }
  }

  const kept = process.env.ARGON_SMOKE_KEEP === "1" || failures > 0 || quotaWall !== undefined;
  if (!kept) fixture.dispose(false);
  else console.log(`fixtures kept for inspection: ${fixture.dir}`);

  if (quotaWall !== undefined) {
    console.log(
      `\nsmoke:opencode:maker-contract INCONCLUSIVE — provider quota wall (${MODEL}): ${quotaWall}\nnothing failed but not everything was verified; rerun with OPENCODE_MAKER_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
    );
  } else if (failures > 0) {
    console.log(`\nsmoke:opencode:maker-contract FAILED — ${failures} check(s)`);
  } else {
    console.log(
      `\nsmoke:opencode:maker-contract passed — ${fixture.items.length} item(s), 0 failures`,
    );
  }
  process.exit(waveExitCode(failures, quotaWall !== undefined));
}

function checkLine(name: string, okFlag: boolean, detail?: string): boolean {
  const suffix =
    okFlag || detail === undefined
      ? ""
      : `\n      ${detail.split("\n").slice(0, 6).join("\n      ")}`;
  console.log(`${okFlag ? "  ok  " : "  FAIL"} ${name}${suffix}`);
  return okFlag;
}

/** True when this file is the node entry, not a unit-test import. */
function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  void main();
}
