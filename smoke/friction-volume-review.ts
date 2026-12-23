import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  appendFrictionRecord,
  buildFrictionRecord,
  frictionLogPath,
  readFrictionLog,
  readFrictionDropped,
} from "@arggondev/lib";
import { runFrictionContext } from "@arggondev/lib";
import { updateOperation } from "@arggondev/lib";

const stateDir = process.env.ARGGON_STATE_DIR;
if (!stateDir) {
  console.error("ARGGON_STATE_DIR must be set to a temp directory");
  process.exit(2);
}
process.env.ARGGON_STATE_DIR = stateDir;

const cli = join(process.cwd(), "dist", "cli.js");
const node = process.execPath;

function runCli(args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {}) {
  try {
    const stdout = execFileSync(node, [cli, ...args], {
      encoding: "utf8",
      cwd: opts.cwd,
      env: { ...process.env, ...(opts.env ?? {}) },
    });
    return { status: 0, stdout };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: unknown; stderr?: unknown }; return { status: e.status ?? 1, stdout: String(e.stdout ?? ""), stderr: String(e.stderr ?? "") };
  }
}

import { homedir } from "node:os";
function logPath() {
  return frictionLogPath(process.env, homedir());
}
// reset state
rmSync(join(stateDir, "arggon"), { recursive: true, force: true });

// fixture
const fixture = mkdtempSync(join(tmpdir(), "arggon-vr-"));
runCli(["init", fixture]);
runCli(["create", "task", "Probe", "--parent", /* need story */ "x"], { cwd: fixture });
// simpler: create initiative/epic/story/task via seed
rmSync(fixture, { recursive: true, force: true });
const dir = mkdtempSync(join(tmpdir(), "arggon-vr-"));
runCli(["init", dir]);
runCli(["create", "initiative", "Eval MVP"], { cwd: dir });
runCli(["create", "epic", "Auth", "--parent", "eval-mvp"], { cwd: dir });
runCli(["create", "story", "Login", "--parent", "auth", "--id", "story-login"], { cwd: dir });
runCli(["create", "task", "Probe", "--parent", "story-login"], { cwd: dir });

const id = "task-probe";

// Baseline
const baseCount = readFrictionLog(logPath()).records.length;

// Without dedup: 100 distinct sessions (spawn CLI 100 times)
for (let i = 0; i < 100; i++) {
  runCli(["update", id, "--status", "done", "--json"], { cwd: dir });
}
const afterWithout = readFrictionLog(logPath()).records.length - baseCount;
// classify
const recs1 = readFrictionLog(logPath()).records.slice(baseCount);
const byClass1: Record<string, number> = {};
for (const r of recs1) {
  const k = (r as { refusalClass?: string }).refusalClass ?? "capture";
  byClass1[k] = (byClass1[k] ?? 0) + 1;
}

// Reset for dedup-on measurement
rmSync(join(stateDir, "arggon"), { recursive: true, force: true });
// With dedup: one session, 100 refusals in-process
runFrictionContext({ session: "vr-session", version: "0" }, () => {
  for (let i = 0; i < 100; i++) {
    try {
      updateOperation({ cwd: dir, id, status: "done", agent: true } as unknown as Parameters<typeof updateOperation>[0]);
    } catch {
      // ignore
    }
  }
});
const afterWith = readFrictionLog(logPath()).records.length;
const recs2 = readFrictionLog(logPath()).records;
const byClass2: Record<string, number> = {};
for (const r of recs2) {
  const k = (r as { refusalClass?: string }).refusalClass ?? "capture";
  byClass2[k] = (byClass2[k] ?? 0) + 1;
}

// Line bound: fill to 5000
rmSync(join(stateDir, "arggon"), { recursive: true, force: true });
// append 5000 dummy records
for (let i = 0; i < 5000; i++) {
  const rec = buildFrictionRecord(
    { observation: `line ${i}`, command: "help", kind: "capture" },
    { cwd: dir, version: "0" },
  );
  appendFrictionRecord(rec, logPath());
}
const beforeBound = readFrictionLog(logPath()).records.length;
const droppedBefore = readFrictionDropped(join(stateDir, "arggon", "friction.dropped"));
// append one more via producer-ish: use appendFrictionRecord
const extra = buildFrictionRecord({ observation: "bound", command: "help" }, { cwd: dir, version: "0" });
const app = appendFrictionRecord(extra, logPath());
const afterBound = readFrictionLog(logPath()).records.length;
const droppedAfter = readFrictionDropped(join(stateDir, "arggon", "friction.dropped"));

// Eval run measurement: run script round with ambient state (AR GGON_STATE_DIR already temp)
rmSync(join(stateDir, "arggon"), { recursive: true, force: true });
const beforeEval = readFrictionLog(logPath()).records.length;
try {
  execFileSync(node, [join(process.cwd(), "skills", "arggon-cli", "evals", "run.mjs")], {
    encoding: "utf8",
    cwd: process.cwd(),
    env: { ...process.env },
    stdio: "pipe",
  });
} catch {
  // eval script may exit 0/1; ignore
}
const afterEval = readFrictionLog(logPath()).records.length;
const evalRecs = readFrictionLog(logPath()).records.slice(beforeEval);
const byCase: Record<string, number> = {};
for (const r of evalRecs) {
  if ((r as { harness?: string }).harness === "evals" && (r as { errorCode?: string }).errorCode === "EVAL_FAILED") {
    const m = /^eval\s+(\S+)$/.exec((r as { commandShape?: string }).commandShape ?? "");
    const k = m ? m[1] : "unknown";
    byCase[k] = (byCase[k] ?? 0) + 1;
  }
}

console.log(JSON.stringify({
  withoutDedup: { records: afterWithout, byClass: byClass1 },
  withDedup: { records: afterWith, byClass: byClass2 },
  lineBound: {
    before: beforeBound,
    after: afterBound,
    droppedBefore,
    droppedAfter,
    droppedDelta: app.dropped,
  },
  evalRun: {
    recordsDelta: afterEval - beforeEval,
    byCase,
  },
}, null, 2));

rmSync(dir, { recursive: true, force: true });
rmSync(fixture, { recursive: true, force: true });
