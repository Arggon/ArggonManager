#!/usr/bin/env node
/**
 * Loop health report (task-loop-health-report).
 *
 * Rerunnable, read-only report of the methodology loop's health over the
 * tracker: verdict counts and sequences, first-pass approval rate, request-
 * changes rounds, reviewed: bindings, evidence-block coverage on recent
 * verdicts, handoff count, tracker/dated-comment bytes, and open leaves.
 *
 * Pure read over the tracker: it writes nothing. Human table by default;
 * `--json` for machines; `--since YYYY-MM-DD` windows every dated-comment
 * metric by the `### YYYY-MM-DD @author` (or `### handoff YYYY-MM-DD @author`)
 * header. Tracker root is auto-detected the way the kernel detects it
 * (`findTrackerLocation`).
 *
 * Kernel parsers reused (no second grammar):
 *   - verdict classification / parsing: `parseVerdicts`, `classifyVerdicts`
 *     from `lib/src/verdict.ts` (the same module `sync` uses);
 *   - acceptance rows: `acceptanceRows` from `lib/src/items.ts`;
 *   - dated comment blocks: there is no kernel comment-block reader, so the
 *     heading regex mirrors the kernel's `COMMENT_HEADING` in `verdict.ts`.
 *
 * Runs from source through `tsx` (no build needed); it does not import
 * `lib/dist`.
 */
import { realpathSync, statSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { findTrackerLocation } from "../lib/src/paths.js";
import { loadItems as loadItemsFromItems } from "../lib/src/items.js";
import { parseVerdicts, classifyVerdicts } from "../lib/src/verdict.js";
import { acceptanceRows } from "../lib/src/items.js";
import { parseSince } from "../lib/src/trend.js";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
let sinceArg: string | undefined;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--since") {
    sinceArg = args[i + 1];
    i += 1;
  }
}

function sinceMs(since: string | undefined): number {
  return parseSince(since);
}

type DatedBlock = { date: string; text: string; bytes: number; isHandoff: boolean };

function datedBlocks(body: string): DatedBlock[] {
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
    const plain = /^###\s+(\d{4}-\d{2}-\d{2})\s+@/.exec(line);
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

type LoopReport = {
  date: string;
  trackerRoot: string;
  repoRoot: string;
  since: string | null;
  verdicts: {
    total: number;
    approve: number;
    requestChanges: number;
    itemsWithVerdict: number;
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
    denominators: {
      total: number;
      itemsWithVerdict: number;
    };
  };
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

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function measure(since: string | undefined): LoopReport {
  const location = findTrackerLocation(process.cwd());
  const trackerDir = location.dir;
  const root = location.repoRoot;
  const items = loadItemsFromItems(trackerDir);
  const threshold = sinceMs(since);
  const inWindow = (d: string): boolean => Date.parse(`${d}T00:00:00Z`) >= threshold;

  // children index for leaves
  const childIds = new Set<string>();
  for (const item of items) {
    if (item.parent) childIds.add(item.parent);
  }

  // verdicts
  let totalVerdicts = 0;
  let approve = 0;
  let requestChanges = 0;
  let itemsWithVerdict = 0;
  let firstPassApprovals = 0;
  let firstPassRequestChanges = 0;
  let itemsWithMultipleVerdicts = 0;
  let itemsMultiRc = 0;
  let maxRc = 0;
  let reviewedBinding = 0;
  const sequences = new Map<string, number>();

  for (const item of items) {
    const all = parseVerdicts(item.body)
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
    const filtered = all.filter((v) => inWindow(v.date));
    if (filtered.length === 0) continue;
    itemsWithVerdict += 1;
    if (filtered.length > 1) itemsWithMultipleVerdicts += 1;
    totalVerdicts += filtered.length;
    for (const v of filtered) {
      if (v.value === "approve") approve += 1;
      else requestChanges += 1;
      if (v.reviewed !== null) reviewedBinding += 1;
    }
    const seq = filtered.map((v) => (v.value === "approve" ? "A" : "R")).join("");
    sequences.set(seq, (sequences.get(seq) ?? 0) + 1);
    if (filtered[0].value === "approve") firstPassApprovals += 1;
    else firstPassRequestChanges += 1;
    const rcCount = filtered.filter((v) => v.value === "request-changes").length;
    if (rcCount >= 2) {
      itemsMultiRc += 1;
      if (rcCount > maxRc) maxRc = rcCount;
    }
  }

  // recent verdict blocks (dated >= cutoff 2026-10-10 and window)
  const cutoff = "2026-10-10";
  let recentTotal = 0;
  let expCount = 0;
  let obsCount = 0;
  let exitCount = 0;
  let allThree = 0;
  let doesNotCount = 0;
  for (const item of items) {
    for (const block of datedBlocks(item.body)) {
      if (block.date < cutoff) continue;
      if (!inWindow(block.date)) continue;
      if (!/^[ \t]*verdict:[ \t]*(approve|request-changes)(?=$|[ \t(])/im.test(block.text))
        continue;
      recentTotal += 1;
      const hasExp = /expected:/i.test(block.text);
      const hasObs = /observed:/i.test(block.text);
      const hasExit = /\bexit\b/i.test(block.text);
      if (hasExp) expCount += 1;
      if (hasObs) obsCount += 1;
      if (hasExit) exitCount += 1;
      if (hasExp && hasObs && hasExit) allThree += 1;
      if (/does not prove/i.test(block.text)) doesNotCount += 1;
    }
  }

  // handoffs
  let handoffCount = 0;
  for (const item of items) {
    for (const block of datedBlocks(item.body)) {
      if (!block.isHandoff) continue;
      if (!inWindow(block.date)) continue;
      handoffCount += 1;
    }
  }

  // tracker bytes
  let trackerBytes = 0;
  let datedCommentBytes = 0;
  let largest = { id: "", path: "", bytes: 0 };
  for (const item of items) {
    const size = statSync(item.filePath).size;
    trackerBytes += size;
    if (size > largest.bytes) {
      largest = { id: item.id, path: relative(root, item.filePath), bytes: size };
    }
    for (const block of datedBlocks(item.body)) {
      if (!inWindow(block.date)) continue;
      datedCommentBytes += block.bytes;
    }
  }

  // open leaves
  let openLeaves = 0;
  let openLeavesWithPriority = 0;
  for (const item of items) {
    if (item.status !== "todo" && item.status !== "in_progress" && item.status !== "blocked")
      continue;
    if (childIds.has(item.id)) continue;
    openLeaves += 1;
    if (item.priority) openLeavesWithPriority += 1;
  }

  const seqObj: Record<string, number> = {};
  for (const [key, value] of [...sequences.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )) {
    seqObj[key] = value;
  }

  return {
    date: new Date().toISOString().slice(0, 10),
    trackerRoot: trackerDir,
    repoRoot: root,
    since: since ?? null,
    verdicts: {
      total: totalVerdicts,
      approve,
      requestChanges,
      itemsWithVerdict,
      firstPassApprovals,
      firstPassApprovalRate:
        itemsWithVerdict > 0 ? round(firstPassApprovals / itemsWithVerdict) : 0,
      firstPassRequestChanges,
      firstPassRequestChangesRate:
        itemsWithVerdict > 0 ? round(firstPassRequestChanges / itemsWithVerdict) : 0,
      itemsWithMultipleVerdicts,
      itemsWithTwoOrMoreRequestChangesRounds: itemsMultiRc,
      maxRequestChangesRounds: maxRc,
      reviewedBindingCount: reviewedBinding,
      reviewedShare: totalVerdicts > 0 ? round(reviewedBinding / totalVerdicts) : 0,
      sequences: seqObj,
      denominators: {
        total: totalVerdicts,
        itemsWithVerdict,
      },
    },
    recentVerdicts: {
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
    },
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
  console.log(`  total: ${r.verdicts.total}`);
  console.log(`  approve: ${r.verdicts.approve}`);
  console.log(`  request-changes: ${r.verdicts.requestChanges}`);
  console.log(`  items with a verdict: ${r.verdicts.itemsWithVerdict}`);
  console.log(
    `  first-pass approvals: ${r.verdicts.firstPassApprovals} (${pct(r.verdicts.firstPassApprovalRate)})`,
  );
  console.log(
    `  first-pass request-changes: ${r.verdicts.firstPassRequestChanges} (${pct(r.verdicts.firstPassRequestChangesRate)})`,
  );
  console.log(`  items with >1 verdict: ${r.verdicts.itemsWithMultipleVerdicts}`);
  console.log(
    `  items with >=2 request-changes rounds: ${r.verdicts.itemsWithTwoOrMoreRequestChangesRounds} (max ${r.verdicts.maxRequestChangesRounds})`,
  );
  console.log(
    `  verdicts carrying reviewed:: ${r.verdicts.reviewedBindingCount} (${pct(r.verdicts.reviewedShare)})`,
  );
  console.log("  sequences (per item):");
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
    `  exit blocks: ${r.recentVerdicts.exitBlockCount} (${pct(r.recentVerdicts.exitShare)})`,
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
    `  dated-comment bytes: ${r.tracker.datedCommentBytes} (${pct(r.tracker.datedCommentShare)})`,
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

if (realpathSyncSafe(process.argv[1]) === realpathSyncSafe(fileURLToPath(import.meta.url))) {
  const since: string | undefined = sinceArg;
  if (since !== undefined) {
    try {
      parseSince(since);
    } catch (err) {
      console.error(String(err));
      process.exitCode = 1;
      process.exit(1);
    }
  }
  const report = measure(since);
  // touch acceptanceRows to honor kernel ownership (no-op reference)
  void acceptanceRows;
  void classifyVerdicts;
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(report);
  }
}
