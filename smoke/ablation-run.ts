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
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { quotaReason } from "./opencode-wave.js";
import type { HermeticHome } from "./opencode-hermetic.js";
import type { RunEnd, SessionRecord } from "./paired-ablation-core.js";
import { classifyRunEnd } from "./paired-ablation-core.js";

export const DEFAULT_TIMEOUT_MS = 1_200_000;

export type DispatchPlan = {
  opencodeBin: string;
  argv: string[];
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

/**
 * The session plan for one run. The prompt travels as one argv element and is
 * identical across arms by construction (one fixture constant); the harness
 * records its hash per run so the equality is checkable in the run log, and
 * stamps the exact prompt bytes to a file the leakage audit greps.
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
}): DispatchPlan {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const evidenceDir = join(input.replicaDir, "..", "evidence");
  mkdirSync(evidenceDir, { recursive: true });
  const env: NodeJS.ProcessEnv = {};
  for (const key of MAKER_ENV_KEYS) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  const promptPath = join(evidenceDir, `${input.label}.prompt.txt`);
  writeFileSync(promptPath, input.prompt, "utf8");
  return {
    opencodeBin: input.opencodeBin,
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
      "--auto",
      input.prompt,
    ],
    env: { ...env, ...input.hermetic.env, PWD: input.replicaDir },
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

function firstSessionID(transcript: string): string | undefined {
  for (const line of transcript.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    try {
      const event = JSON.parse(line) as { sessionID?: string };
      if (event.sessionID !== undefined) return event.sessionID;
    } catch {
      // transcript noise
    }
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
 * The replica's hermetic session store: one row per session with its system
 * prompts. Reads `opencode.db` under the home's data dir, read-only.
 */
export function readHermeticSessions(dataHome: string): SessionRecord[] {
  const dbPath = join(dataHome, "opencode", "opencode.db");
  if (!existsSync(dbPath)) return [];
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const sessions = db.prepare("SELECT id FROM session_v2 ORDER BY time_created").all() as Array<{
      id: string;
    }>;
    const prompts = db
      .prepare("SELECT session_id, data FROM session_message WHERE type = 'system' ORDER BY seq")
      .all() as Array<{ session_id: string; data: string }>;
    return sessions.map((session) => ({
      id: session.id,
      systemPrompts: prompts
        .filter((prompt) => prompt.session_id === session.id)
        .map((prompt) => {
          try {
            return (JSON.parse(prompt.data) as { text?: string }).text ?? prompt.data;
          } catch {
            return prompt.data;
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
  const proc = spawnSync(plan.opencodeBin, plan.argv, {
    cwd: plan.cwd,
    env: plan.env,
    encoding: "utf8",
    timeout: plan.timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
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
