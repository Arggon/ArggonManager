#!/usr/bin/env node
/**
 * Model-free re-audit of a kept paired-ablation run (or a block directory
 * holding several runs): reads the stamped prompt, the transcript's session id
 * and the hermetic store, then runs the corrected session-history audit
 * (`--reaudit`). `--regrade-t1` re-grades T1's three rubric checks over the
 * kept runs model-free — checks i/iii from the pilot's recorded fixture-probe
 * subjects (`--rubric-json`), check ii re-decided from the replica's final
 * diff with the current pinning-test detector. No session is started and no
 * model is called.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { loadFixtures } from "./ablation-fixtures.js";
import { firstSessionID, readHermeticSessions } from "./ablation-run.js";
import {
  auditTranscript,
  claimAttempts,
  mapRubricT1,
  pinningTestCoversCancel,
  sessionHistoryFaults,
  touchedTests,
  type RubricCheck,
} from "./paired-ablation-core.js";

export type ReauditInput = {
  stampedPrompt: string;
  sessionId: string | undefined;
  sessions: ReturnType<typeof readHermeticSessions>;
  transcriptText?: string;
  leakSpans?: string[];
  markers?: string[];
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
  const result = reauditOne({
    stampedPrompt,
    sessionId,
    sessions,
    transcriptText: transcript,
    leakSpans: fixtures.allLeakSpans,
    markers,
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

function main(): void {
  if (process.argv.includes("--regrade-t1")) {
    regradeMain(process.argv.slice(2));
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
