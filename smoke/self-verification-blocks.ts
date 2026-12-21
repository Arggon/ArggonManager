/**
 * The one owner of the maker's self-verification comment grammar (spec
 * ablation-process-metrics-026 § Metric 1): the dated-comment reader and the
 * report-block parser, moved verbatim out of
 * `smoke/opencode-maker-contract.ts` so the maker-contract harness and the
 * paired-ablation harness read the same blocks from one implementation. Pure
 * string logic — the kernel's `COMMENT_HEADING` decides what a dated comment
 * is; no I/O, no model.
 */
import { COMMENT_HEADING } from "../lib/src/verdict.js";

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
