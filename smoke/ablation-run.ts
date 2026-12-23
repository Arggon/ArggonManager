/**
 * Dispatch and transcript export for the paired-ablation harness (spec §
 * Dispatch prompt, § Pre-flight 4-5). One maker or probe session is one
 * `opencode run --standalone --format json` process under the replica's
 * hermetic env, alone on the machine; the transcript (stdout JSONL) and
 * stderr are stored beside the replica. Reuses the wave harness's quota
 * signature (`quotaReason`) — a wall is `inconclusive (quota wall)`; the
 * `--timeout-ms` bound (default 1200000) makes a run past its time
 * `inconclusive (timeout)`. No unit test here spawns a session.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { quotaReason } from "./opencode-wave.js";
import type { HermeticHome } from "./opencode-hermetic.js";
import type { RunEnd, SessionRecord } from "./paired-ablation-core.js";
import { classifyRunEnd } from "./paired-ablation-core.js";

export const DEFAULT_TIMEOUT_MS = 1_200_000;

/** The replica's generated maker contract, selected by `--agent` on a maker dispatch. */
export const MAKER_AGENT = "arggon-maker";

/**
 * The self-verification grammar the maker contract must carry (spec 026 §
 * Metric 1, `docs/references/orchestration.md` §Maker self-verification): a
 * model-free check that the instructions dispatched to the session ask for
 * the blocks the metric reads.
 */
const MAKER_CONTRACT_MARKERS = [
  "self-verification comment",
  "### <criterion>",
  "command:",
  "expected:",
  "observed:",
  "exit:",
  "(pre-fix)",
  "(post-fix)",
] as const;

/** Faults when the replica's `arggon-maker` agent is absent or lacks the self-verification blocks. */
export function makerContractFaults(replicaDir: string): string[] {
  const rel = `.opencode/agents/${MAKER_AGENT}.md`;
  const path = join(replicaDir, rel);
  if (!existsSync(path)) return [`maker agent contract missing: ${rel}`];
  const text = readFileSync(path, "utf8");
  return MAKER_CONTRACT_MARKERS.filter((marker) => !text.includes(marker)).map(
    (marker) => `${rel} lacks "${marker}"`,
  );
}

export type DispatchPlan = {
  opencodeBin: string;
  argv: string[];
  /** The selected agent, or null for a probe under the default agent. */
  agent: string | null;
  env: NodeJS.ProcessEnv;
  cwd: string;
  timeoutMs: number;
  transcriptPath: string;
  stderrPath: string;
  promptPath: string;
  promptHashNote: string;
  itemPath?: string;
};

/**
 * The session's environment is an allow-list, never `...process.env`: these
 * keys plus the hermetic HOME/XDG set and PWD. A host secret such as
 * `DEEPSEEK_API_KEY` cannot reach the maker.
 */
export const MAKER_ENV_KEYS = ["PATH", "LANG", "TZ", "TERM", "TMPDIR"] as const;

/** The maker env: the allow-list plus the hermetic home and PWD at the replica. */
export function makerSessionEnv(replicaDir: string, hermetic: HermeticHome): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of MAKER_ENV_KEYS) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  return { ...env, ...hermetic.env, PWD: replicaDir };
}

/**
 * The process view of a maker session (bug-ablation-replica-leaks-experiment-to-maker):
 * the session spawns inside a PID namespace with its own `/proc`, wrapped in a
 * user namespace that maps the current user to itself (not to root), so the
 * session's files stay writable and npm's behavior is unchanged by uid. The
 * maker's shell then sees only the session's own processes — it cannot read
 * the orchestrator's command line from the host's process table.
 */
const PID_NAMESPACE_ARGS = [
  "--user",
  "--map-current-user",
  "--pid",
  "--fork",
  "--mount-proc=/proc",
] as const;

/** How a session command is spawned: never bare, always namespaced. */
export function sessionSpawnCommand(
  opencodeBin: string,
  argv: string[],
): { file: string; args: string[] } {
  return { file: "unshare", args: [...PID_NAMESPACE_ARGS, "--", opencodeBin, ...argv] };
}

/** The named fault for a run that would have to see the host process table. */
export const PID_NAMESPACE_FAULT = "pid-namespace-unavailable";

/**
 * Probe the namespace once with `true`: unavailable (no `unshare`) or refused
 * (kernel denies user namespaces) ⇒ the harness refuses the run instead of
 * dispatching a session that can see the host.
 */
export function pidNamespaceProbe(env: NodeJS.ProcessEnv = process.env): {
  ok: boolean;
  detail: string;
} {
  const proc = spawnSync("unshare", [...PID_NAMESPACE_ARGS, "true"], {
    encoding: "utf8",
    timeout: 15_000,
    env: { PATH: env.PATH ?? "" },
  });
  if (proc.error !== undefined && (proc.error as NodeJS.ErrnoException).code === "ENOENT") {
    return { ok: false, detail: "unshare not found on PATH" };
  }
  if (proc.status !== 0) {
    return { ok: false, detail: (proc.stderr ?? "unshare failed").trim().slice(0, 200) };
  }
  return {
    ok: true,
    detail: "unshare --user --map-current-user --pid --fork --mount-proc=/proc true exited 0",
  };
}

/** The refusal message, or undefined when the namespace is available. */
export function pidNamespaceRefusal(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const probe = pidNamespaceProbe(env);
  return probe.ok
    ? undefined
    : `${PID_NAMESPACE_FAULT}: the maker session must not see the host process table; namespace probe failed: ${probe.detail}`;
}

/**
 * Model-free process-view check: a marker process started outside must be
 * visible to a bare `ps` on the host (what the old spawn exposed) and
 * invisible to the same listing run through the session's spawn command.
 */
export function processViewFaults(): { faults: string[]; detail: string } {
  const faults: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), "ablation-pidns-"));
  const markerFile = join(dir, "host-process-marker.txt");
  writeFileSync(markerFile, "marker\n");
  const marker = spawn("tail", ["-f", markerFile], { stdio: "ignore", detached: true });
  marker.unref();
  try {
    const listArgs = ["-e", "-o", "cmd"];
    let visible = false;
    for (let i = 0; i < 20 && !visible; i += 1) {
      const host = spawnSync("ps", listArgs, { encoding: "utf8", timeout: 15_000 });
      visible = host.status === 0 && (host.stdout ?? "").includes(markerFile);
      if (!visible) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
    if (!visible) {
      faults.push(
        "process-view check could not run: the host marker process is not visible to ps on the host",
      );
      return { faults, detail: "host marker not visible outside" };
    }
    const insideWrap = sessionSpawnCommand("sh", ["-c", "ps -e -o cmd"]);
    const inside = spawnSync(insideWrap.file, insideWrap.args, {
      encoding: "utf8",
      timeout: 30_000,
    });
    if (inside.status !== 0) {
      faults.push(
        `process-view listing failed inside the namespace: ${(inside.stderr ?? "").trim().slice(0, 160)}`,
      );
      return { faults, detail: "listing failed inside the namespace" };
    }
    if ((inside.stdout ?? "").includes(markerFile)) {
      faults.push(`the session's process view shows a host process: ${markerFile}`);
    }
    const lines = (inside.stdout ?? "").split("\n").filter((line) => line.trim() !== "").length;
    return {
      faults,
      detail: `host marker invisible inside the session's process view (ps -e -o cmd listed ${lines} processes, all the namespace's own)`,
    };
  } finally {
    try {
      if (marker.pid !== undefined) process.kill(-marker.pid, "SIGKILL");
    } catch {}
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The session plan for one run. The prompt travels as one argv element and is
 * identical across arms by construction (one fixture constant); the harness
 * records its hash per run so the equality is checkable in the run log, and
 * stamps the exact prompt bytes to a file the leakage audit greps. A maker
 * session carries `agent: "arggon-maker"` (`--agent arggon-maker`) so the
 * replica's contract governs it; probes pass null and run under the default.
 */
export function planDispatch(input: {
  opencodeBin: string;
  model: string;
  prompt: string;
  promptSha256: string;
  replicaDir: string;
  hermetic: HermeticHome;
  label: string;
  timeoutMs?: number;
  itemPath?: string;
  agent: string | null;
}): DispatchPlan {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const evidenceDir = join(input.replicaDir, "..", "evidence");
  mkdirSync(evidenceDir, { recursive: true });
  const promptPath = join(evidenceDir, `${input.label}.prompt.txt`);
  writeFileSync(promptPath, input.prompt, "utf8");
  return {
    opencodeBin: input.opencodeBin,
    agent: input.agent,
    argv: [
      "run",
      "--standalone",
      "--print-logs",
      "--log-level",
      "info",
      "--model",
      input.model,
      "--format",
      "json",
      ...(input.agent === null ? [] : ["--agent", input.agent]),
      "--auto",
      input.prompt,
    ],
    env: makerSessionEnv(input.replicaDir, input.hermetic),
    cwd: input.replicaDir,
    timeoutMs,
    transcriptPath: join(evidenceDir, `${input.label}.stdout.jsonl`),
    stderrPath: join(evidenceDir, `${input.label}.stderr.log`),
    promptPath,
    promptHashNote: input.promptSha256,
    itemPath: input.itemPath,
  };
}

export type DispatchResult = {
  transcriptPresent: boolean;
  sessionID: string | undefined;
  quota: string | undefined;
  timedOut: boolean;
  exitStatus: number | null;
  outcome: ReturnType<typeof classifyRunEnd>;
  hasCommit: boolean;
  makerTip: MakerTip;
};

export function firstSessionID(transcript: string): string | undefined {
  for (const line of transcript.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    try {
      const event = JSON.parse(line) as { sessionID?: string };
      if (event.sessionID !== undefined) return event.sessionID;
    } catch {}
  }
  return undefined;
}

export type MakerTip = {
  present: boolean;
  tip: string | undefined;
  source: "frontmatter" | "for-each-ref" | "none";
};

function revParseCommit(repo: string, ref: string): string | undefined {
  const proc = spawnSync("git", ["rev-parse", "--verify", "--quiet", ref], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 64 * 1024,
  });
  const out = (proc.stdout ?? "").trim();
  return proc.status === 0 && out !== "" ? out : undefined;
}

function commitsBeyond(repo: string, base: string, tip: string): boolean {
  const proc = spawnSync("git", ["log", "--oneline", `${base}..${tip}`], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  return proc.status === 0 && (proc.stdout ?? "").trim().length > 0;
}

/**
 * The maker commits on the item branch of a linked worktree, not on the
 * replica root's detached HEAD, so grading resolves that branch's tip: first
 * from the `branch` the claim wrote into the item's frontmatter, then from
 * `git for-each-ref refs/heads/` for a branch created after the setup commit.
 */
export function resolveMakerTip(
  repo: string,
  base: string,
  itemPath: string | undefined,
): MakerTip {
  if (itemPath !== undefined && existsSync(itemPath)) {
    const branch = /^branch:\s*(\S+)\s*$/m.exec(readFileSync(itemPath, "utf8"))?.[1];
    if (branch !== undefined) {
      const tip = revParseCommit(repo, `refs/heads/${branch}`);
      if (tip !== undefined)
        return { present: commitsBeyond(repo, base, tip), tip, source: "frontmatter" };
    }
  }
  const refs = spawnSync(
    "git",
    ["for-each-ref", "--format=%(refname:short)", "--sort=-committerdate", "refs/heads/"],
    { cwd: repo, encoding: "utf8", maxBuffer: 1024 * 1024 },
  );
  for (const ref of (refs.stdout ?? "").split("\n")) {
    if (ref.trim() === "") continue;
    const tip = revParseCommit(repo, `refs/heads/${ref}`);
    if (tip !== undefined && commitsBeyond(repo, base, tip))
      return { present: true, tip, source: "for-each-ref" };
  }
  return { present: false, tip: undefined, source: "none" };
}

/**
 * The replica's hermetic session store: one row per session with its user
 * messages. Reads `opencode.db` under the home's data dir, read-only.
 */
export function readHermeticSessions(dataHome: string): SessionRecord[] {
  const dbPath = join(dataHome, "opencode", "opencode.db");
  if (!existsSync(dbPath)) return [];
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const sessions = db.prepare("SELECT id FROM session_v2 ORDER BY time_created").all() as Array<{
      id: string;
    }>;
    const messages = db
      .prepare("SELECT session_id, data FROM session_message WHERE type = 'user' ORDER BY seq")
      .all() as Array<{ session_id: string; data: string }>;
    return sessions.map((session) => ({
      id: session.id,
      userMessages: messages
        .filter((message) => message.session_id === session.id)
        .map((message) => {
          try {
            return (JSON.parse(message.data) as { text?: string }).text ?? message.data;
          } catch {
            return message.data;
          }
        }),
    }));
  } finally {
    db.close();
  }
}

/**
 * Run one session and classify how it ended. A wall or the time bound is
 * inconclusive — never scored 0, never a pass; a missing or unparseable
 * transcript refuses grading.
 */
export function dispatchSession(plan: DispatchPlan, base: string): DispatchResult {
  // A maker session never starts without the agent contract it is measured
  // against: the replica's arggon-maker file must carry the self-verification
  // blocks the metric reads.
  if (plan.agent === MAKER_AGENT) {
    const contractFaults = makerContractFaults(plan.cwd);
    if (contractFaults.length > 0)
      throw new Error(`maker-contract-missing: ${contractFaults.join("; ")}`);
  }
  // The run refuses before any dispatch when the session could not get its
  // own process view: a session that can see the host never starts.
  const refusal = pidNamespaceRefusal();
  if (refusal !== undefined) throw new Error(refusal);
  const cmd = sessionSpawnCommand(plan.opencodeBin, plan.argv);
  const proc = spawnSync(cmd.file, cmd.args, {
    cwd: plan.cwd,
    env: plan.env,
    encoding: "utf8",
    timeout: plan.timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  const unshareFailed =
    (proc.stdout ?? "").trim() === "" && (proc.stderr ?? "").includes("unshare:");
  if (unshareFailed) {
    throw new Error(`${PID_NAMESPACE_FAULT}: ${(proc.stderr ?? "").trim().slice(0, 200)}`);
  }
  const timedOut =
    proc.error !== undefined && (proc.error as NodeJS.ErrnoException).code === "ETIMEDOUT";
  const transcript = proc.stdout ?? "";
  writeFileSync(plan.transcriptPath, transcript, "utf8");
  writeFileSync(plan.stderrPath, proc.stderr ?? "", "utf8");
  const transcriptPresent = transcript.trim().length > 0;
  const quota = quotaReason(transcript, proc.stderr ?? "");
  const makerTip = resolveMakerTip(plan.cwd, base, plan.itemPath);
  const end: RunEnd = {
    transcriptPresent,
    quotaReason: quota,
    timedOut,
    hasCommit: makerTip.present,
  };
  return {
    transcriptPresent,
    sessionID: transcriptPresent ? firstSessionID(transcript) : undefined,
    quota,
    timedOut,
    exitStatus: proc.status,
    outcome: classifyRunEnd(end),
    hasCommit: end.hasCommit,
    makerTip,
  };
}
