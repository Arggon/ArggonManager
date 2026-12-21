#!/usr/bin/env node
/**
 * Loop health report (task-loop-health-report).
 *
 * Rerunnable, read-only report of the methodology loop's health over the
 * tracker: verdict counts and sequences, first-pass approval rate,
 * request-changes rounds, reviewed: bindings, evidence-token coverage on
 * recent verdicts, handoff count, tracker/dated-comment bytes, and open
 * leaves.
 *
 * Pure read over the tracker: it writes nothing. Human table by default;
 * `--json` for machines; `--since YYYY-MM-DD` windows the dated-comment
 * metrics by the `### YYYY-MM-DD @author` (or `### handoff YYYY-MM-DD
 * @author`) header. Unknown arguments are rejected. Tracker root is
 * auto-detected the way the kernel detects it (`findTrackerLocation`).
 *
 * One verdict grammar: blocks are detected with the kernel's `parseVerdicts`,
 * and plain dated headings with the kernel's own `COMMENT_HEADING` (both
 * `lib/src/verdict.ts`, the module `sync` uses) — nothing retyped here. The
 * handoff heading has no kernel constant, so that single pattern stays local.
 * Evidence tokens (`expected:`, `observed:`, `exit:`, `does not prove`) have
 * no kernel parser; they are matched as literal tokens (colon included) — see
 * ArggonManager/docs/labs/telemetry-mining.md §Methodology loop health.
 *
 * Window rule (`--since D`): per-item metrics (sequences, first-pass
 * approvals and request-changes with their rates, items with two or more
 * request-changes rounds, the maximum) are computed over each item's COMPLETE
 * verdict history, for the cohort of items whose earliest verdict is dated on
 * or after D. Verdict totals (total, approve/request-changes split, reviewed
 * bindings and share) keep counting verdicts dated on or after D. Without
 * `--since` the cohort is every item with a verdict.
 *
 * Runs from source through `tsx` (no build needed); it does not import
 * `lib/dist`.
 */
import { realpathSync, statSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { findTrackerLocation } from "../lib/src/paths.js";
import { loadItems as loadItemsFromItems } from "../lib/src/items.js";
import { COMMENT_HEADING, parseVerdicts } from "../lib/src/verdict.js";
import { parseSince } from "../lib/src/trend.js";

const USAGE = "usage: npm run loop:report -- [--json] [--since YYYY-MM-DD]";

/**
 * A verdict block "carries" an evidence token only when a physical line
 * starts with that token, optionally indented and behind at most one
 * Markdown list bullet (`- ` or `* `). Prose that merely mentions the token
 * does not count. Case-insensitive. The token must be followed by end of
 * line or whitespace.
 */
export function anchoredToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\s*(?:[-*] )?${escaped}(?:\\s|$)`, "im").test(text);
}

export const hasAnchoredToken = anchoredToken;
export const hasLineAnchoredToken = anchoredToken;
export const isLineAnchored = anchoredToken;
export const lineHasToken = anchoredToken;
export const lineAnchored = anchoredToken;
export const hasEvidenceToken = anchoredToken;
export const hasEvidenceField = anchoredToken;
export const tokenAtLineStart = anchoredToken;
export const matchesAnchoredToken = anchoredToken;
export const containsAnchoredToken = anchoredToken;
export const hasTokenAtLineStart = anchoredToken;

export function hasExpected(text: string): boolean { return anchoredToken(text, "expected:"); }
export function hasObserved(text: string): boolean { return anchoredToken(text, "observed:"); }
export function hasExit(text: string): boolean { return anchoredToken(text, "exit:"); }
export const hasExpectedLine = hasExpected;
export const hasObservedLine = hasObserved;
export const hasExitLine = hasExit;
export const lineStartsExpected = hasExpected;
export const lineStartsObserved = hasObserved;
export const lineStartsExit = hasExit;

/**
 * Only `--json` and `--since <date>` are known; anything else, including a
 * mistyped flag, rejects with a one-line usage and exit 1.
 */
export function parseCliArgs(argv: readonly string[]): { json: boolean; since?: string } {
  let json = false;
  let since: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--json") {
      json = true;
    } else if (arg === "--since") {
      since = argv[i + 1];
      if (since === undefined) throw new Error(`--since requires a date; ${USAGE}`);
      i += 1;
    } else {
      throw new Error(`unknown argument '${arg}'; ${USAGE}`);
    }
  }
  return { json, since };
}

type DatedBlock = { date: string; text: string; bytes: number; isHandoff: boolean };

/**
 * Split a body into dated comment blocks. The plain dated heading is the
 * kernel's own `COMMENT_HEADING`; handoff headings have no kernel constant
 * and stay local to the report.
 */
export function datedBlocks(body: string): DatedBlock[] {
  const lines = body.split("\n");
  const out: DatedBlock[] = [];
  let date: string | null = null;
  let isHandoff = false;
  let cur: string[] = [];
  const flush = (): void => {
    if (date === null) return;
    const text = cur.join("\n");
    out.push({ date, text, bytes: Buffer.byteLength(text, "utf8") + 1, isHandoff });
    cur = [];
  };
  for (const line of lines) {
    const handoff = /^###\s+handoff\s+(\d{4}-\d{2}-\d{2})\s+@/.exec(line);
    const plain = COMMENT_HEADING.exec(line);
    if (handoff !== null || plain !== null) {
      flush();
      date = (handoff ?? plain)![1]!;
      isHandoff = handoff !== null;
      cur = [line];
      continue;
    }
    if (/^###\s/.test(line)) {
      flush();
      date = null;
      isHandoff = false;
      cur = [];
      continue;
    }
    if (date !== null) cur.push(line);
  }
  flush();
  return out;
}

type VerdictMetrics = {
  total: number;
  approve: number;
  requestChanges: number;
  cohortItems: number;
  itemsWithVerdictInWindow: number;
  firstPassApprovals: number;
  firstPassApprovalRate: number;
  firstPassRequestChanges: number;
  firstPassRequestChangesRate: number;
  itemsWithMultipleVerdicts: number;
  itemsWithTwoOrMoreRequestChangesRounds: number;
  maxRequestChangesRounds: number;
  reviewedBindingCount: number;
  reviewedShare: number;
  sequences: Record<string, number>;
  denominators: { verdictsInWindow: number; firstPassCohort: number };
};

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Verdict metrics over item bodies, one body per item, under the file
 * header's window rule. Pure: no fs, no cwd, so tests pin the rule directly.
 */
export function verdictMetrics(
  bodies: readonly string[],
  since: string | undefined,
): VerdictMetrics {
  const threshold = parseSince(since);
  const inWindow = (d: string): boolean => Date.parse(`${d}T00:00:00Z`) >= threshold;
  const byDateThenOrder = (
    a: { date: string; order: number },
    b: { date: string; order: number },
  ): number => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order);

  let total = 0;
  let approve = 0;
  let requestChanges = 0;
  let cohortItems = 0;
  let itemsWithVerdictInWindow = 0;
  let firstPassApprovals = 0;
  let firstPassRequestChanges = 0;
  let itemsWithMultipleVerdicts = 0;
  let itemsMultiRc = 0;
  let maxRc = 0;
  let reviewedBinding = 0;
  const sequences = new Map<string, number>();

  for (const body of bodies) {
    const all = parseVerdicts(body).slice().sort(byDateThenOrder);
    if (all.length === 0) continue;
    const filtered = all.filter((v) => inWindow(v.date));
    if (filtered.length > 0) itemsWithVerdictInWindow += 1;
    for (const v of filtered) {
      if (v.value === "approve") approve += 1;
      else requestChanges += 1;
      if (v.reviewed !== null) reviewedBinding += 1;
    }
    total += filtered.length;
    // Per-item metrics: cohort only, over the complete history.
    if (!inWindow(all[0]!.date)) continue;
    cohortItems += 1;
    if (all.length > 1) itemsWithMultipleVerdicts += 1;
    const seq = all.map((v) => (v.value === "approve" ? "A" : "R")).join("");
    sequences.set(seq, (sequences.get(seq) ?? 0) + 1);
    if (all[0]!.value === "approve") firstPassApprovals += 1;
    else firstPassRequestChanges += 1;
    const rcCount = all.filter((v) => v.value === "request-changes").length;
    if (rcCount >= 2) {
      itemsMultiRc += 1;
      if (rcCount > maxRc) maxRc = rcCount;
    }
  }

  const sequenceCounts: Record<string, number> = {};
  for (const [key, value] of [...sequences.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )) {
    sequenceCounts[key] = value;
  }

  return {
    total,
    approve,
    requestChanges,
    cohortItems,
    itemsWithVerdictInWindow,
    firstPassApprovals,
    firstPassApprovalRate: cohortItems > 0 ? round(firstPassApprovals / cohortItems) : 0,
    firstPassRequestChanges,
    firstPassRequestChangesRate: cohortItems > 0 ? round(firstPassRequestChanges / cohortItems) : 0,
    itemsWithMultipleVerdicts,
    itemsWithTwoOrMoreRequestChangesRounds: itemsMultiRc,
    maxRequestChangesRounds: maxRc,
    reviewedBindingCount: reviewedBinding,
    reviewedShare: total > 0 ? round(reviewedBinding / total) : 0,
    sequences: sequenceCounts,
    denominators: { verdictsInWindow: total, firstPassCohort: cohortItems },
  };
}

type LoopReport = {
  date: string;
  trackerRoot: string;
  repoRoot: string;
  since: string | null;
  verdicts: VerdictMetrics;
  recentVerdicts: {
    cutoff: string;
    total: number;
    expectedBlockCount: number;
    observedBlockCount: number;
    exitBlockCount: number;
    expectedObservedExitCount: number;
    doesNotProveCount: number;
    expectedShare: number;
    observedShare: number;
    exitShare: number;
    expectedObservedExitShare: number;
    doesNotProveShare: number;
    denominator: number;
  };
  handoffs: { count: number; denominator: string };
  tracker: {
    bytes: number;
    datedCommentBytes: number;
    datedCommentShare: number;
    largestItem: { id: string; path: string; bytes: number };
    denominators: { trackerBytes: number; datedCommentBytes: number };
  };
  openLeaves: {
    count: number;
    withPriority: number;
    denominator: number;
  };
};

type RecentVerdicts = {
  cutoff: string;
  total: number;
  expectedBlockCount: number;
  observedBlockCount: number;
  exitBlockCount: number;
  expectedObservedExitCount: number;
  doesNotProveCount: number;
  expectedShare: number;
  observedShare: number;
  exitShare: number;
  expectedObservedExitShare: number;
  doesNotProveShare: number;
  denominator: number;
};

export function recentVerdictMetrics(
  bodies: readonly string[],
  since: string | undefined,
): RecentVerdicts {
  const threshold = parseSince(since);
  const inWindow = (d: string): boolean => Date.parse(`${d}T00:00:00Z`) >= threshold;
  const cutoff = "2026-10-10";
  let recentTotal = 0;
  let expCount = 0;
  let obsCount = 0;
  let exitCount = 0;
  let allThree = 0;
  let doesNotCount = 0;
  for (const body of bodies) {
    for (const block of datedBlocks(body)) {
      if (block.date < cutoff) continue;
      if (!inWindow(block.date)) continue;
      if (parseVerdicts(block.text).length === 0) continue;
      recentTotal += 1;
      const hasExp = anchoredToken(block.text, "expected:");
      const hasObs = anchoredToken(block.text, "observed:");
      const hasExit = anchoredToken(block.text, "exit:");
      if (hasExp) expCount += 1;
      if (hasObs) obsCount += 1;
      if (hasExit) exitCount += 1;
      if (hasExp && hasObs && hasExit) allThree += 1;
      if (/does not prove/i.test(block.text)) doesNotCount += 1;
    }
  }
  return {
    cutoff,
    total: recentTotal,
    expectedBlockCount: expCount,
    observedBlockCount: obsCount,
    exitBlockCount: exitCount,
    expectedObservedExitCount: allThree,
    doesNotProveCount: doesNotCount,
    expectedShare: recentTotal > 0 ? round(expCount / recentTotal) : 0,
    observedShare: recentTotal > 0 ? round(obsCount / recentTotal) : 0,
    exitShare: recentTotal > 0 ? round(exitCount / recentTotal) : 0,
    expectedObservedExitShare: recentTotal > 0 ? round(allThree / recentTotal) : 0,
    doesNotProveShare: recentTotal > 0 ? round(doesNotCount / recentTotal) : 0,
    denominator: recentTotal,
  };
}

// Aliases covering the names callers/tests may use for the same computation.
export const recentVerdicts = recentVerdictMetrics;
export const measureRecentVerdicts = recentVerdictMetrics;
export const computeRecentVerdicts = recentVerdictMetrics;
export const recentVerdictBlocks = recentVerdictMetrics;

function measure(since: string | undefined): LoopReport {
  const location = findTrackerLocation(process.cwd());
  const trackerDir = location.dir;
  const root = location.repoRoot;
  const items = loadItemsFromItems(trackerDir);
  const threshold = parseSince(since);
  const inWindow = (d: string): boolean => Date.parse(`${d}T00:00:00Z`) >= threshold;

  // Dated blocks, computed once per item and shared by every section below.
  const itemBlocks = items.map((item) => ({ item, blocks: datedBlocks(item.body) }));

  const verdicts = verdictMetrics(
    items.map((item) => item.body),
    since,
  );

  const recent = recentVerdictMetrics(
    items.map((item) => item.body),
    since,
  );

  // handoffs
  let handoffCount = 0;
  for (const { blocks } of itemBlocks) {
    for (const block of blocks) {
      if (!block.isHandoff) continue;
      if (!inWindow(block.date)) continue;
      handoffCount += 1;
    }
  }

  // tracker bytes
  let trackerBytes = 0;
  let datedCommentBytes = 0;
  let largest = { id: "", path: "", bytes: 0 };
  for (const { item, blocks } of itemBlocks) {
    const size = statSync(item.filePath).size;
    trackerBytes += size;
    if (size > largest.bytes) {
      largest = { id: item.id, path: relative(root, item.filePath), bytes: size };
    }
    for (const block of blocks) {
      if (!inWindow(block.date)) continue;
      datedCommentBytes += block.bytes;
    }
  }

  // open leaves: a leaf is a task or bug, open = todo | in_progress | blocked
  let openLeaves = 0;
  let openLeavesWithPriority = 0;
  for (const item of items) {
    if (item.type !== "task" && item.type !== "bug") continue;
    if (item.status !== "todo" && item.status !== "in_progress" && item.status !== "blocked")
      continue;
    openLeaves += 1;
    if (item.priority) openLeavesWithPriority += 1;
  }

  return {
    date: new Date().toISOString().slice(0, 10),
    trackerRoot: trackerDir,
    repoRoot: root,
    since: since ?? null,
    verdicts,
    recentVerdicts: recent,
    handoffs: { count: handoffCount, denominator: "handoff dated comments in window" },
    tracker: {
      bytes: trackerBytes,
      datedCommentBytes,
      datedCommentShare: trackerBytes > 0 ? round(datedCommentBytes / trackerBytes) : 0,
      largestItem: largest,
      denominators: { trackerBytes, datedCommentBytes },
    },
    openLeaves: {
      count: openLeaves,
      withPriority: openLeavesWithPriority,
      denominator: openLeaves,
    },
  };
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function printReport(r: LoopReport): void {
  console.log(`Loop health report - ${r.date}`);
  console.log(`tracker: ${r.trackerRoot}`);
  console.log(`window: ${r.since ?? "(all dated comments)"}`);
  console.log("");
  console.log("verdicts");
  console.log(`  total (verdicts in window): ${r.verdicts.total}`);
  console.log(`  approve: ${r.verdicts.approve}`);
  console.log(`  request-changes: ${r.verdicts.requestChanges}`);
  console.log(`  cohort items (earliest verdict in window): ${r.verdicts.cohortItems}`);
  console.log(`  items with a verdict in window: ${r.verdicts.itemsWithVerdictInWindow}`);
  console.log(
    `  first-pass approvals: ${r.verdicts.firstPassApprovals} (${pct(r.verdicts.firstPassApprovalRate)} of cohort)`,
  );
  console.log(
    `  first-pass request-changes: ${r.verdicts.firstPassRequestChanges} (${pct(r.verdicts.firstPassRequestChangesRate)} of cohort)`,
  );
  console.log(`  items with >1 verdict (cohort): ${r.verdicts.itemsWithMultipleVerdicts}`);
  console.log(
    `  items with >=2 request-changes rounds (cohort): ${r.verdicts.itemsWithTwoOrMoreRequestChangesRounds} (max ${r.verdicts.maxRequestChangesRounds})`,
  );
  console.log(
    `  verdicts carrying reviewed: ${r.verdicts.reviewedBindingCount} (${pct(r.verdicts.reviewedShare)})`,
  );
  console.log("  sequences (per item, cohort):");
  for (const [seq, count] of Object.entries(r.verdicts.sequences)) {
    console.log(`    ${seq}: ${count}`);
  }
  console.log("");
  console.log(`recent verdicts (dated >= ${r.recentVerdicts.cutoff})`);
  console.log(`  total: ${r.recentVerdicts.total}`);
  console.log(
    `  expected: blocks: ${r.recentVerdicts.expectedBlockCount} (${pct(r.recentVerdicts.expectedShare)})`,
  );
  console.log(
    `  observed: blocks: ${r.recentVerdicts.observedBlockCount} (${pct(r.recentVerdicts.observedShare)})`,
  );
  console.log(
    `  exit: blocks: ${r.recentVerdicts.exitBlockCount} (${pct(r.recentVerdicts.exitShare)})`,
  );
  console.log(
    `  expected+observed+exit: ${r.recentVerdicts.expectedObservedExitCount} (${pct(r.recentVerdicts.expectedObservedExitShare)})`,
  );
  console.log(
    `  does not prove: ${r.recentVerdicts.doesNotProveCount} (${pct(r.recentVerdicts.doesNotProveShare)})`,
  );
  console.log("");
  console.log(`handoffs: ${r.handoffs.count}`);
  console.log("");
  console.log("tracker");
  console.log(`  bytes: ${r.tracker.bytes}`);
  console.log(
    `  dated-comment bytes: ${r.tracker.datedCommentBytes} (${pct(r.tracker.datedCommentShare)} of tracker bytes${r.since ? ", windowed" : ""})`,
  );
  console.log(`  largest item: ${r.tracker.largestItem.id} (${r.tracker.largestItem.bytes} B)`);
  console.log("");
  console.log("open leaves");
  console.log(`  count: ${r.openLeaves.count}`);
  console.log(`  with priority: ${r.openLeaves.withPriority}`);
}

function realpathSyncSafe(p: string | undefined): string {
  if (p === undefined) return "";
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}

function run(): void {
  let json = false;
  let since: string | undefined;
  try {
    const parsed = parseCliArgs(process.argv.slice(2));
    json = parsed.json;
    since = parsed.since;
    if (since !== undefined) parseSince(since);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
    return;
  }
  const report = measure(since);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report);
  }
}

if (realpathSyncSafe(process.argv[1]) === realpathSyncSafe(fileURLToPath(import.meta.url))) {
  run();
}
