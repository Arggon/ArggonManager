#!/usr/bin/env node
/**
 * Model-free re-audit of a kept paired-ablation run (or a block directory
 * holding several runs): reads the stamped prompt, the transcript's session id
 * and the hermetic store, then runs the corrected session-history audit. No
 * session is started and no model is called.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadFixtures } from "./ablation-fixtures.js";
import { firstSessionID, readHermeticSessions } from "./ablation-run.js";
import { auditTranscript, claimAttempts, sessionHistoryFaults } from "./paired-ablation-core.js";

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

function main(): void {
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
