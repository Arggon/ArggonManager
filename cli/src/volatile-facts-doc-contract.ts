/**
 * Volatile-fact scanner for the methodology carriers — the pure half of
 * `cli/src/volatile-facts-doc-contract.test.ts`.
 *
 * The carriers restate facts whose authority lives elsewhere (a budget in
 * `measure.ts`, a tool count in the registry, a date in a tracker item). Every
 * restatement of a volatile fact in prose is a second source of truth that
 * must be re-edited by hand — the drift class behind
 * `bug-agents-md-says-nine-mcp-tools`, `bug-mcp-budget-contradicted-across-docs`
 * and `task-engineering-doc-restates-more-drifted-facts`. This module
 * CLASSIFIES such facts; it never judges truth. A finding means "a carrier
 * states a number/date/reference in prose", not "this number is wrong" — the
 * remediation (PR #618 decision) is to delete the restatement and point at the
 * authority, or make a check read the authority, never to correct the number.
 *
 * Pure over its input: files are passed in as `{ file, text }` pairs, so the
 * test feeds it repo files and the historical-revision probe in the evidence
 * directory feeds it `git show <rev>:<file>` output unchanged. No clock, no
 * filesystem, no environment reads — a re-run over the same bytes is
 * byte-identical, which is what makes the committed allowlist diff cleanly.
 */

export type VolatileFactKind =
  | "iso-date"
  | "size-figure"
  | "digit-count"
  | "pr-ref"
  | "commit-id"
  | "line-ref"
  | "version-triplet";

export interface VolatileFactFinding {
  /** Repo-relative path as passed in, e.g. `ArggonManager/docs/agents.md`. */
  file: string;
  /** 1-based line of the flagged text. */
  line: number;
  kind: VolatileFactKind;
  /**
   * The flagged line's whitespace-normalized text, windowed around the first
   * match of this kind and capped at 80 characters. The identity of a finding
   * is (file, kind, excerpt) — the line number is reported but deliberately
   * NOT part of the identity, so an unrelated edit above the line does not
   * churn the committed allowlist.
   */
  excerpt: string;
}

/** `ArggonManager/spec-analyze-baseline.json`'s shape: stable, committable. */
export const VOLATILE_FACTS_ALLOWLIST_SCHEMA_VERSION = 1;

export interface VolatileFactAllowlistEntry {
  file: string;
  kind: VolatileFactKind;
  excerpt: string;
  /** The tracker item that tracks this finding (filed id, never empty). */
  item: string;
}

/**
 * The fact kinds and their patterns. Tuning notes live in the test file header
 * — each widening or narrowing here must be justified there against real text.
 */
const PATTERNS: ReadonlyArray<readonly [VolatileFactKind, RegExp]> = [
  // `2026-10-06` — an absolute date in prose is a claim about "now" that goes
  // stale silently (bug-context-report-baseline-date-mismatch).
  ["iso-date", /\b\d{4}-\d{2}-\d{2}\b/g],
  // `120 KiB`, `122,880 bytes`, `≤12,288 B` — byte figures move whenever the
  // thing they measure is re-measured (the ADR 0006 budget did, more than once).
  ["size-figure", /\b\d[\d,]*(?:\.\d+)?\s?(?:KiB|MiB|GiB|TiB|[kKMGT]i?B|bytes?)\b/g],
  // `5 workflows`, `16 tools` — the noun list is the classes that actually
  // drifted in this repo (see the test header for the tuning rationale).
  [
    "digit-count",
    /\b\d[\d,]*\s+(?:tests?|items?|tools?|workflows?|files?|scenarios?|enforcement points?)\b/g,
  ],
  // `#618` — a PR/issue number; renumber and squash waves moved these.
  ["pr-ref", /#\d{2,}\b/g],
  // `5d6c504` — 7–40 hex chars with at least one digit (checked in code below,
  // so the regex alone stays readable).
  ["commit-id", /\b[0-9a-f]{7,40}\b/g],
  // `measure.ts:352` — line citations die when the cited file is edited
  // (task-adr-index-parity-status-classes-line-ref-stale).
  ["line-ref", /[A-Za-z0-9_][\w./-]*\.(?:md|mdx|ts|tsx|js|mjs|cjs|json|ya?ml|sh):\d{1,5}\b/g],
  // `2.0.12` — a dependency/runtime version; the pin moves on every upgrade.
  // The lookarounds keep a dotted quad (`127.0.0.1`) from matching: any side of
  // the triplet touching another dotted component means an address, not a
  // version (measured false positive on json-contract.md:68).
  ["version-triplet", /(?<![\d.])\d+\.\d+\.\d+(?!\.\d)/g],
];

const ISO_DATE = /\d{4}-\d{2}-\d{2}/;
const HEADING = /^\s*#{1,6}\s/;
const BLOCKQUOTE = /^\s*>/;
const CODE_SPAN = /`[^`\n]*`/g;
const LINK_ANCHOR = /\[[^\]\n]*\]\([^)\n]*\)/g;
const EXCERPT_MAX = 80;

/**
 * Blank out regions where a fact is either machine-read or a dated record,
 * preserving line structure byte-for-byte (every masked character becomes a
 * space or stays a newline) so line numbers and column arithmetic survive:
 *
 * 1. YAML frontmatter — machine-parsed metadata and the AUTHORITY for its own
 *    fields (`SKILL.md`'s `version:` is stated there and nowhere else; it is
 *    not a restatement, and deleting it breaks the skill loader).
 * 2. Fenced code blocks — commands, JSON examples and grammar tables; a
 *    scanner reading them would flag documentation, not prose restatements.
 */
function maskBlockRegions(text: string): string {
  const lines = text.split("\n");
  let inFrontmatter = lines[0]?.trim() === "---";
  let inFence = false;
  for (const [index, line] of lines.entries()) {
    if (inFrontmatter) {
      if (index > 0 && line.trim() === "---") inFrontmatter = false;
      lines[index] = line.replace(/[^\n]/g, " ");
      continue;
    }
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) lines[index] = line.replace(/[^\n]/g, " ");
  }
  return lines.join("\n");
}

/** Inline code spans and link anchors, masked per line (same space rule). */
function maskInlineRegions(line: string): string {
  return line
    .replace(CODE_SPAN, (m) => " ".repeat(m.length))
    .replace(LINK_ANCHOR, (m) => " ".repeat(m.length));
}

function normalize(line: string): string {
  return line.replace(/\s+/g, " ").trim();
}

/** Windowed excerpt: whole line if short, else ± around the first match. */
function excerptOf(normalized: string, at: number): string {
  if (normalized.length <= EXCERPT_MAX) return normalized;
  const from = Math.max(0, Math.min(at - 30, normalized.length - EXCERPT_MAX));
  return normalized.slice(from, from + EXCERPT_MAX);
}

export interface ScanInput {
  file: string;
  text: string;
}

/**
 * Findings for `files`, in deterministic order (file, line, kind, excerpt).
 * One finding per (file, line, kind): the remediation removes the whole line's
 * restatement, so per-match splitting would only duplicate allowlist entries.
 */
export function scanVolatileFacts(files: readonly ScanInput[]): VolatileFactFinding[] {
  const findings: VolatileFactFinding[] = [];
  for (const { file, text } of files) {
    const masked = maskBlockRegions(text);
    const maskedLines = masked.split("\n");
    // Dated comment headings exempt the lines through the next heading (the
    // next heading itself is NOT exempt — the region ends before it).
    const exemptUntil = new Array<boolean>(maskedLines.length).fill(false);
    for (const [index, raw] of maskedLines.entries()) {
      if (exemptUntil[index] || !HEADING.test(raw) || !ISO_DATE.test(raw)) continue;
      exemptUntil[index] = true; // the dated heading's own date is the region's marker
      for (let to = index + 1; to < maskedLines.length; to++) {
        if (HEADING.test(maskedLines[to]!)) break;
        exemptUntil[to] = true;
      }
    }
    // Dated blockquotes exempt their whole run (the continuation lines too).
    for (const [index, raw] of maskedLines.entries()) {
      if (!BLOCKQUOTE.test(raw) || exemptUntil[index]) continue;
      let dated = false;
      let end = index;
      while (end < maskedLines.length && BLOCKQUOTE.test(maskedLines[end]!)) {
        if (ISO_DATE.test(maskedLines[end]!)) dated = true;
        end++;
      }
      if (dated) for (let to = index; to < end; to++) exemptUntil[to] = true;
    }
    for (const [index, raw] of maskedLines.entries()) {
      if (exemptUntil[index]) continue;
      const normalized = normalize(maskInlineRegions(raw));
      if (normalized === "") continue;
      for (const [kind, pattern] of PATTERNS) {
        const re = new RegExp(pattern.source, pattern.flags);
        const match = re.exec(normalized);
        if (match === null) continue;
        if (kind === "commit-id" && !/\d/.test(match[0])) continue;
        findings.push({
          file,
          line: index + 1,
          kind,
          excerpt: excerptOf(normalized, match.index),
        });
      }
    }
  }
  findings.sort(compareVolatileFindings);
  return findings;
}

/** Deterministic ordering: file, line, kind, excerpt. */
export function compareVolatileFindings(a: VolatileFactFinding, b: VolatileFactFinding): number {
  return (
    a.file.localeCompare(b.file) ||
    a.line - b.line ||
    a.kind.localeCompare(b.kind) ||
    a.excerpt.localeCompare(b.excerpt)
  );
}

/**
 * Comparison identity: file + kind + excerpt. The LINE is deliberately not
 * part of it (see `VolatileFactFinding.excerpt`).
 */
export function volatileFactIdentity(f: { file: string; kind: string; excerpt: string }): string {
  return JSON.stringify([f.file, f.kind, f.excerpt]);
}

export interface AllowlistDiff {
  /** Findings not covered by the allowlist — the gate: these must not exist. */
  added: VolatileFactFinding[];
  /** Allowlist entries that no longer match any live finding — shrink them. */
  stale: VolatileFactAllowlistEntry[];
}

/**
 * The shrink-only rule. `added` failing means a NEW volatile fact appeared
 * (grow — the gate). `stale` failing means the allowlist holds an entry for a
 * fact that is gone — an over-grown allowlist, which the shrink pin refuses
 * (allowlist entries only ever leave, never arrive for facts that do not
 * exist).
 */
export function diffAgainstAllowlist(
  findings: readonly VolatileFactFinding[],
  entries: readonly VolatileFactAllowlistEntry[],
): AllowlistDiff {
  const covered = new Set(entries.map(volatileFactIdentity));
  const live = new Set(findings.map(volatileFactIdentity));
  const added = findings.filter((f) => !covered.has(volatileFactIdentity(f)));
  const stale = entries.filter((e) => !live.has(volatileFactIdentity(e)));
  return { added, stale };
}
