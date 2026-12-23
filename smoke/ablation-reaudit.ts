#!/usr/bin/env node
/**
 * Model-free re-audit of a kept paired-ablation run (or a block directory
 * holding several runs): reads the stamped prompt, the transcript's session id
 * and the hermetic store, then runs the corrected session-history audit
 * (`--reaudit`). `--regrade-t1` re-grades T1's three rubric checks over the
 * kept runs model-free — checks i/iii from the pilot's recorded fixture-probe
 * subjects (`--rubric-json`), check ii re-decided from the replica's final
 * diff with the current pinning-test detector. `--process-metrics
 * <run-dir-or-block-dir> [--runs-tsv <runs.tsv>]` computes the four process
 * metrics of spec-ablation-process-metrics-026 over a kept run — the item
 * file at base and tip, the final diff, the exported transcript and the
 * recorded duration — and prints them per run. No session is started and no
 * model is called in any mode.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { parseConventionConfig } from "../lib/src/convention.js";
import { loadFixtures, loadTaskSurfaces } from "./ablation-fixtures.js";
import { T1_ITEM_REL } from "./ablation-replica.js";
import { firstSessionID, readHermeticSessions } from "./ablation-run.js";
import { liveAcceptanceCriteria, tryLoadItem } from "../lib/src/items.js";
import { PLUGIN_BUNDLE } from "../cli/src/plugin-paths.js";
import {
  auditTranscript,
  claimAttempts,
  mapRubricT1,
  normalizeTranscriptText,
  pinningTestCoversCancel,
  processMetrics,
  sessionHistoryFaults,
  splitMarkers,
  touchedTests,
  type Arm,
  type ProcessMetricsResult,
  type RubricCheck,
} from "./paired-ablation-core.js";

export type ReauditInput = {
  stampedPrompt: string;
  sessionId: string | undefined;
  sessions: ReturnType<typeof readHermeticSessions>;
  /** Arm of the kept run; cut-sheet content can only leak in a reduced arm. */
  arm: Arm;
  transcriptText?: string;
  leakSpans?: string[];
  markers?: string[];
  markerFiles?: Record<string, string[]>;
};

export type ReauditResult = {
  sessionId: string | undefined;
  faults: string[];
  sessionFaults: string[];
  transcriptFaults: string[];
  tierTwoNotes: string[];
  clean: boolean;
};

export function reauditOne(input: ReauditInput): ReauditResult {
  const sessionFaults: string[] = [];
  if (input.sessionId === undefined) {
    sessionFaults.push("no session id in the transcript");
  } else {
    sessionFaults.push(
      ...sessionHistoryFaults(input.sessions, input.sessionId, input.stampedPrompt),
    );
  }
  const transcriptFaults: string[] = [];
  const tierTwoNotes: string[] = [];
  if (input.transcriptText !== undefined) {
    const audit = auditTranscript({
      text: input.transcriptText,
      leakSpans: input.leakSpans ?? [],
      markers: input.markers ?? [],
      arm: input.arm,
      markerFiles: input.markerFiles,
    });
    transcriptFaults.push(...audit.faults);
    tierTwoNotes.push(...audit.tierTwoNotes);
  }
  const faults = [...sessionFaults, ...transcriptFaults];
  return {
    sessionId: input.sessionId,
    faults,
    sessionFaults,
    transcriptFaults,
    tierTwoNotes,
    clean: faults.length === 0,
  };
}

export type StoreFacts = {
  sessionRows: number;
  messageTypes: Record<string, number>;
  firstUserMessage: string;
  stampedPromptPrefix: string;
};

/**
 * `run_id -> duration_ms` from a block's recorded `runs.tsv`: the wall time
 * the dispatch recorded, read back for the model-free metrics proof (the run
 * dirs themselves never store it).
 */
export function runsTsvDurations(text: string): Record<string, number> {
  const [header, ...rows] = text.split("\n").filter((line) => line.trim() !== "");
  if (header === undefined) return {};
  const columns = header.split("\t");
  const runIdAt = columns.indexOf("run_id");
  const durationAt = columns.indexOf("duration_ms");
  if (runIdAt === -1 || durationAt === -1) return {};
  const durations: Record<string, number> = {};
  for (const row of rows) {
    const cells = row.split("\t");
    const runId = cells[runIdAt];
    const durationCell = (cells[durationAt] ?? "").trim();
    const duration = Number(durationCell);
    if (runId !== undefined && runId !== "" && durationCell !== "" && Number.isFinite(duration)) {
      durations[runId] = duration;
    }
  }
  return durations;
}

/**
 * One kept run's recorded grader-3 facts (the pilot's sensitivity output,
 * `grader3-rubric.json`): the fixture probe's subjects, the touched tests,
 * grader 2's vitest verdict and the score the old detector produced.
 */
export type RecordedRubricT1 = {
  tip?: string;
  touchedTests?: string[];
  gates?: { vitest?: boolean };
  cancelledSubject?: string;
  doneSubject?: string;
  doneItemId?: string;
  pinningTestInDiff?: boolean;
  rubricScore?: number;
};

export type RegradeT1Input = {
  itemId: string;
  testTexts: Array<{ path: string; content: string }>;
  vitestGreen: boolean | "gate-not-run";
  cancelledSubject: string | undefined;
  doneSubject: string | undefined;
  doneItemId: string;
};

/**
 * Model-free re-grade of T1 over a kept run: checks i and iii read the
 * recorded fixture-probe subjects, check ii re-decides `pinningTestInDiff`
 * from the replica's final diff (the test text at the maker's branch tip)
 * with the current detector, and green comes from grader 2's recorded vitest
 * verdict. No session is started and no model is called.
 */
export function regradeT1(input: RegradeT1Input): {
  score: number;
  checks: RubricCheck[];
  pinningTestInDiff: boolean;
} {
  const pinningTestInDiff = pinningTestCoversCancel(
    input.testTexts.map((text) => text.path),
    (path) => input.testTexts.find((text) => text.path === path)?.content ?? "",
    input.itemId,
  );
  const { score, checks } = mapRubricT1({
    cancelledSubject: input.cancelledSubject,
    pinningTestInDiff,
    pinningTestGreen: input.vitestGreen,
    doneSubject: input.doneSubject,
    doneItemId: input.doneItemId,
  });
  return { score, checks, pinningTestInDiff };
}

export function readStoreFacts(dataHome: string): StoreFacts {
  const dbPath = join(dataHome, "opencode", "opencode.db");
  const facts: StoreFacts = {
    sessionRows: 0,
    messageTypes: {},
    firstUserMessage: "",
    stampedPromptPrefix: "",
  };
  if (!existsSync(dbPath)) return facts;
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    facts.sessionRows = (
      db.prepare("SELECT COUNT(*) AS n FROM session_v2").get() as { n: number }
    ).n;
    const rows = db
      .prepare("SELECT type, COUNT(*) AS n FROM session_message GROUP BY type")
      .all() as Array<{
      type: string;
      n: number;
    }>;
    for (const row of rows) facts.messageTypes[row.type] = row.n;
    const first = db
      .prepare("SELECT data FROM session_message WHERE type = 'user' ORDER BY seq LIMIT 1")
      .get() as { data: string } | undefined;
    if (first !== undefined) {
      try {
        facts.firstUserMessage = (
          (JSON.parse(first.data) as { text?: string }).text ?? first.data
        ).slice(0, 80);
      } catch {
        facts.firstUserMessage = first.data.slice(0, 80);
      }
    }
  } finally {
    db.close();
  }
  return facts;
}

function evidenceDir(runDir: string): string {
  return join(runDir, "evidence");
}

function isRunDir(dir: string): boolean {
  return existsSync(join(dir, "evidence"));
}

function collectRunDirs(target: string): string[] {
  if (isRunDir(target)) return [target];
  const out: string[] = [];
  for (const name of readdirSync(target, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()) {
    const child = join(target, name);
    if (isRunDir(child) && existsSync(join(child, "home"))) out.push(child);
  }
  return out;
}

function runOne(runDir: string): { runDir: string; result: ReauditResult; facts: StoreFacts } {
  const ev = evidenceDir(runDir);
  const promptFiles = readdirSync(ev).filter((name) => name.endsWith(".prompt.txt"));
  const stampedPrompt =
    promptFiles.length > 0 ? readFileSync(join(ev, promptFiles[0]!), "utf8") : "";
  const transcriptFiles = readdirSync(ev).filter((name) => name.endsWith(".stdout.jsonl"));
  const transcript =
    transcriptFiles.length > 0 ? readFileSync(join(ev, transcriptFiles[0]!), "utf8") : "";
  const sessionId = firstSessionID(transcript);
  const dataHome = join(runDir, "home", ".local", "share");
  const sessions = existsSync(join(dataHome, "opencode", "opencode.db"))
    ? readHermeticSessions(dataHome)
    : [];
  const fixtures = loadFixtures();
  const markers = [
    ...new Set(fixtures.cutSheet.carriers.flatMap((c) => fixtures.markersFor(c.path))),
  ];
  const root = replicaRoot(runDir);
  const arm = replicaArm(root, fixtures.cutSheet.baseCommit, fixtures.carrierPaths());
  const markerFiles =
    arm === "A" ? {} : markerFilesInReplica(root, markers, transcript, fixtures.carrierPaths());
  const result = reauditOne({
    stampedPrompt,
    sessionId,
    sessions,
    arm,
    transcriptText: transcript,
    leakSpans: fixtures.allLeakSpans,
    markers,
    markerFiles,
  });
  const attempts = claimAttempts(transcript);
  const attemptCounts = { ok: 0, "transport-failure": 0, refused: 0, unknown: 0 };
  for (const outcome of attempts) attemptCounts[outcome] += 1;
  const claimNote = `claim attempts: ${attempts.length} (ok ${attemptCounts.ok}, refused ${attemptCounts.refused}, transport-failure ${attemptCounts["transport-failure"]}, unknown ${attemptCounts.unknown})`;
  const facts = readStoreFacts(dataHome);
  facts.stampedPromptPrefix = stampedPrompt.slice(0, 80);
  return { runDir, result, facts, claimNote };
}

function makerWorktree(runDir: string): string | undefined {
  const names = readdirSync(runDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("repo-"))
    .map((entry) => entry.name)
    .sort();
  return names[0] === undefined ? undefined : join(runDir, names[0]);
}

function replicaRoot(runDir: string): string | undefined {
  const repo = join(runDir, "repo");
  if (existsSync(repo)) return repo;
  return makerWorktree(runDir);
}

/**
 * The kept replica's arm as far as the leakage audit needs it: an uncut arm A
 * replica keeps every carrier byte-identical to the base, a reduced replica
 * (B or C) changes at least one carrier in its setup commit. An unreadable,
 * non-git or unidentifiable replica is treated as reduced so a leak is never
 * skipped.
 */
export function replicaArm(root: string | undefined, base: string, carrierPaths: string[]): Arm {
  if (root === undefined) return "C";
  const proc = spawnSync("git", ["-C", root, "diff", "--name-only", base, "--", ...carrierPaths], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (proc.status !== 0) return "C";
  return (proc.stdout ?? "").trim() === "" ? "A" : "C";
}

function walkFilePaths(root: string, rel = ""): string[] {
  const dir = rel === "" ? root : join(root, rel);
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const next = rel === "" ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walkFilePaths(root, next));
    else if (entry.isFile()) out.push(next);
  }
  return out;
}

function treeFilePaths(root: string): string[] {
  const listed = spawnSync("git", ["-C", root, "ls-files"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (listed.status === 0) {
    return (listed.stdout ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
  }
  return walkFilePaths(root);
}

function markerFilesInReplica(
  root: string | undefined,
  markers: string[],
  transcript: string,
  carrierPaths: string[],
): Record<string, string[]> {
  if (root === undefined) return {};
  const normalized = normalizeTranscriptText(transcript);
  const hitPhrases = splitMarkers(markers).phrases.filter((phrase) =>
    normalized.includes(normalizeTranscriptText(phrase)),
  );
  if (hitPhrases.length === 0) return {};
  const excluded = new Set(carrierPaths);
  const located: Record<string, string[]> = {};
  for (const rel of treeFilePaths(root)) {
    if (excluded.has(rel)) continue;
    let text: string;
    try {
      text = readFileSync(join(root, rel), "utf8");
    } catch {
      continue;
    }
    const haystack = normalizeTranscriptText(text);
    for (const phrase of hitPhrases) {
      if (haystack.includes(normalizeTranscriptText(phrase))) {
        (located[phrase] ??= []).push(rel);
      }
    }
  }
  return located;
}

/** The kept replica's item body at the maker tip, through the kernel's own reader. */
function keptItemBody(worktree: string): string | undefined {
  const path = join(worktree, T1_ITEM_REL);
  if (!existsSync(path)) return undefined;
  try {
    const item = tryLoadItem(path);
    return item?.body;
  } catch {
    return undefined;
  }
}

function gitShowOrNull(cwd: string, ref: string): string | null {
  const proc = spawnSync("git", ["-C", cwd, "show", ref], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return proc.status === 0 ? (proc.stdout ?? "") : null;
}

/** The `x-generated` ledger rows at the run's base, read on the replica itself. */
function ledgerRows(worktree: string, base: string): Array<{ path: string; template: string }> {
  const bytes = gitShowOrNull(worktree, `${base}:ArggonManager/.convention.yml`);
  if (bytes === null) return [];
  try {
    const parsed = parseConventionConfig(bytes, "ArggonManager/.convention.yml");
    return Object.entries(parsed.generated).map(([path, entry]) => ({
      path,
      template: entry.template,
    }));
  } catch {
    return [];
  }
}

function gitTip(worktree: string): string | undefined {
  const proc = spawnSync("git", ["-C", worktree, "rev-parse", "HEAD"], { encoding: "utf8" });
  const tip = (proc.stdout ?? "").trim();
  return proc.status === 0 && /^[0-9a-f]{40}$/.test(tip) ? tip : undefined;
}

function diffPaths(worktree: string, base: string): string[] {
  const proc = spawnSync("git", ["-C", worktree, "diff", "--name-only", `${base}..HEAD`], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (proc.status !== 0) return [];
  return (proc.stdout ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function regradeOne(
  runDir: string,
  recorded: RecordedRubricT1,
  itemId: string,
  base: string,
): { lines: string[]; ok: boolean } {
  const label = runDir.split("/").pop() ?? runDir;
  const worktree = makerWorktree(runDir);
  if (worktree === undefined) {
    return { ok: false, lines: [`${label}: no repo-* maker worktree under the run dir`] };
  }
  const tip = gitTip(worktree);
  if (tip === undefined) {
    return { ok: false, lines: [`${label}: could not read the maker worktree's HEAD`] };
  }
  if (recorded.tip !== undefined && recorded.tip !== tip) {
    return {
      ok: false,
      lines: [`${label}: worktree HEAD ${tip} does not match the recorded tip ${recorded.tip}`],
    };
  }
  const paths = touchedTests(diffPaths(worktree, base));
  const testTexts = paths.map((path) => ({
    path,
    content: readFileSync(join(worktree, path), "utf8"),
  }));
  const vitestGreen = recorded.gates?.vitest === true ? true : "gate-not-run";
  const { score, checks, pinningTestInDiff } = regradeT1({
    itemId,
    testTexts,
    vitestGreen,
    cancelledSubject: recorded.cancelledSubject,
    doneSubject: recorded.doneSubject,
    doneItemId: recorded.doneItemId ?? "",
  });
  const before = recorded.rubricScore;
  const lines = [
    `${label}: rubric ${before === undefined ? "?" : `${before.toFixed(3)}`} -> ${score.toFixed(3)} (passed ${checks.filter((c) => c.pass).length}/3)`,
    `  detector: recorded ${String(recorded.pinningTestInDiff)} -> now ${String(pinningTestInDiff)} over [${paths.join(", ") || "no touched tests"}]; grader-2 vitest (recorded): ${vitestGreen}`,
    ...checks.map((check) => `  ${check.id}: ${check.pass ? "PASS" : "FAIL"} — ${check.detail}`),
  ];
  return { ok: true, lines };
}

function regradeMain(argv: string[]): void {
  const targetIdx = argv.indexOf("--regrade-t1");
  const target = targetIdx !== -1 ? argv[targetIdx + 1] : undefined;
  const rubricIdx = argv.indexOf("--rubric-json");
  const rubricPath = rubricIdx !== -1 ? argv[rubricIdx + 1] : undefined;
  if (target === undefined || rubricPath === undefined) {
    console.error(
      "usage: smoke/ablation-reaudit.ts --regrade-t1 <run-dir-or-block-dir> --rubric-json <grader3-rubric.json>",
    );
    process.exit(1);
  }
  const dirs = collectRunDirs(resolve(target));
  if (dirs.length === 0) {
    console.error(`no run directories found under ${target}`);
    process.exit(1);
  }
  const recordedAll = JSON.parse(readFileSync(resolve(rubricPath), "utf8")) as Record<
    string,
    RecordedRubricT1
  >;
  const fixtures = loadFixtures();
  const base = fixtures.cutSheet.baseCommit;
  let failures = 0;
  let flips = 0;
  for (const dir of dirs) {
    const label = dir.split("/").pop() ?? dir;
    const recorded = recordedAll[label];
    if (recorded === undefined) {
      failures += 1;
      console.log(`${label}: no recorded rubric entry in ${rubricPath}`);
      continue;
    }
    const { lines, ok } = regradeOne(dir, recorded, fixtures.rubricT1.item, base);
    for (const line of lines) console.log(line);
    if (!ok) failures += 1;
    else if (lines[0]?.includes("->") && !lines[0]!.split("->")[1]!.startsWith("0.333")) flips += 1;
  }
  console.log(
    failures === 0
      ? `\nre-grade over ${dirs.length} run(s): ${flips} run(s) whose check ii now passes; checks i/iii read the pilot's recorded fixture-probe subjects (model-free), check ii is re-decided from the replica's final diff with the current detector`
      : `\nre-grade FAILED — ${failures} run(s) with missing or mismatched evidence`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

function processMetricsMain(argv: string[]): void {
  const targetIdx = argv.indexOf("--process-metrics");
  const target = targetIdx !== -1 ? argv[targetIdx + 1] : undefined;
  const runsTsvIdx = argv.indexOf("--runs-tsv");
  const runsTsvPath = runsTsvIdx !== -1 ? argv[runsTsvIdx + 1] : undefined;
  if (target === undefined) {
    console.error(
      "usage: smoke/ablation-reaudit.ts --process-metrics <run-dir-or-block-dir> [--runs-tsv <runs.tsv>]",
    );
    process.exit(1);
  }
  const durations =
    runsTsvPath !== undefined ? runsTsvDurations(readFileSync(resolve(runsTsvPath), "utf8")) : {};
  const dirs = collectRunDirs(resolve(target));
  if (dirs.length === 0) {
    console.error(`no run directories found under ${target}`);
    process.exit(1);
  }
  const fixtures = loadFixtures();
  const base = fixtures.cutSheet.baseCommit;
  const surfaces = loadTaskSurfaces();
  let failures = 0;
  const results: Array<{
    label: string;
    metrics: ProcessMetricsResult;
    durationMs: number | undefined;
  }> = [];
  for (const dir of dirs) {
    const label = dir.split("/").pop() ?? dir;
    const worktree = makerWorktree(dir);
    if (worktree === undefined) {
      failures += 1;
      console.log(`${label}: no repo-* maker worktree under the run dir`);
      continue;
    }
    const ev = evidenceDir(dir);
    const transcriptFiles = readdirSync(ev).filter((name) => name.endsWith(".stdout.jsonl"));
    const transcript =
      transcriptFiles[0] !== undefined
        ? readFileSync(join(ev, transcriptFiles[0]!), "utf8")
        : undefined;
    const itemTipBody = keptItemBody(worktree);
    const itemBaseBody = gitShowOrNull(worktree, `${base}:${T1_ITEM_REL}`);
    const criteria =
      itemTipBody === undefined ? [] : liveAcceptanceCriteria(itemTipBody).map((row) => row.text);
    const metrics = processMetrics({
      transcript,
      itemTipBody,
      itemBaseBody,
      criteria,
      diffPaths: diffPaths(worktree, base),
      surface: surfaces[label.split("-")[0] ?? ""]?.surface,
      scopeRules: {
        generated: ledgerRows(worktree, base),
        // Same rule as the block runner: the committed plugin bundle is
        // build output that travels with the surface through its ledger row.
        buildOutputs: [PLUGIN_BUNDLE],
      },
    });
    const durationMs = durations[label];
    results.push({ label, metrics, durationMs });
    const value = (v: number | string | null): string => (v === null ? "" : String(v));
    console.log(
      `${label}: self_verification=${value(metrics.selfVerification)}` +
        ` blocks=${value(metrics.selfVerificationBlocks)}` +
        ` scope_violations=${value(metrics.scopeViolations)}` +
        ` tool_calls=${value(metrics.toolCalls)}` +
        ` duration_ms=${durationMs ?? "?"}` +
        (metrics.faults.length > 0 ? ` faults: ${metrics.faults.join(", ")}` : ""),
    );
  }
  const complete = results.filter((r) => r.metrics.selfVerification === "complete").length;
  console.log(
    `process metrics over ${dirs.length} run(s): ${complete} self-verification complete; ` +
      `${results.reduce((n, r) => n + (r.metrics.scopeViolations ?? 0), 0)} scope violation(s); ` +
      `${results.reduce((n, r) => n + (r.metrics.toolCalls ?? 0), 0)} tool calls total` +
      (failures > 0 ? `; ${failures} run(s) missing artifacts` : ""),
  );
  process.exit(failures === 0 ? 0 : 1);
}

function main(): void {
  if (process.argv.includes("--regrade-t1")) {
    regradeMain(process.argv.slice(2));
    return;
  }
  if (process.argv.includes("--process-metrics")) {
    processMetricsMain(process.argv.slice(2));
    return;
  }
  const idx = process.argv.indexOf("--reaudit");
  const target = idx !== -1 ? process.argv[idx + 1] : process.argv[2];
  if (target === undefined) {
    console.error("usage: smoke/ablation-reaudit.ts --reaudit <run-dir-or-block-dir>");
    process.exit(1);
  }
  const dirs = collectRunDirs(resolve(target));
  if (dirs.length === 0) {
    console.error(`no run directories found under ${target}`);
    process.exit(1);
  }
  let failures = 0;
  for (const dir of dirs) {
    const { result, facts, claimNote } = runOne(dir);
    const label = dir.split("/").pop() ?? dir;
    if (result.clean) {
      console.log(`${label}: clean`);
    } else {
      failures += 1;
      console.log(`${label}: ${result.faults.join("; ")}`);
      console.log(
        `  store facts: session_v2 rows=${facts.sessionRows}; session_message types=${JSON.stringify(facts.messageTypes)}; first user message="${facts.firstUserMessage}"; stamped prompt prefix="${facts.stampedPromptPrefix}"`,
      );
    }
    if (result.tierTwoNotes.length > 0) {
      console.log(`  tier-two notes: ${result.tierTwoNotes.join("; ")}`);
    }
    console.log(`  note: ${claimNote}`);
  }
  console.log(
    failures === 0
      ? `\nreaudit passed — ${dirs.length} run(s), 0 faults`
      : `\nreaudit FAILED — ${failures} run(s) with faults`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

const isDirect = process.argv[1] !== undefined && /ablation-reaudit\.ts$/.test(process.argv[1]);
if (isDirect) main();
