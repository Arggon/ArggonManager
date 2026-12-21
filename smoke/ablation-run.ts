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
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { quotaReason } from "./opencode-wave.js";
import type { HermeticHome } from "./opencode-hermetic.js";
import type { RunEnd } from "./paired-ablation-core.js";
import { classifyRunEnd } from "./paired-ablation-core.js";

export const DEFAULT_TIMEOUT_MS = 1_200_000;

export type DispatchPlan = {
  argv: string[];
  env: NodeJS.ProcessEnv;
  cwd: string;
  timeoutMs: number;
  transcriptPath: string;
  stderrPath: string;
  promptHashNote: string;
};

/**
 * The session plan for one run. The prompt travels as one argv element and is
 * identical across arms by construction (one fixture constant); the harness
 * records its hash per run so the equality is checkable in the run log.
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
}): DispatchPlan {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const evidenceDir = join(input.replicaDir, "..", "evidence");
  mkdirSync(evidenceDir, { recursive: true });
  return {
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
    env: { ...process.env, ...input.hermetic.env, PWD: input.replicaDir },
    cwd: input.replicaDir,
    timeoutMs,
    transcriptPath: join(evidenceDir, `${input.label}.stdout.jsonl`),
    stderrPath: join(evidenceDir, `${input.label}.stderr.log`),
    promptHashNote: input.promptSha256,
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

/** Whether the replica's item branch gained a commit beyond the given base. */
export function branchHasCommit(replicaDir: string, base: string): boolean {
  const proc = spawnSync("git", ["log", "--oneline", `${base}..HEAD`], {
    cwd: replicaDir,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (proc.status !== 0) return false;
  return (proc.stdout ?? "").trim().length > 0;
}

/**
 * Run one session and classify how it ended. A wall or the time bound is
 * inconclusive — never scored 0, never a pass; a missing or unparseable
 * transcript refuses grading.
 */
export function dispatchSession(plan: DispatchPlan, base: string): DispatchResult {
  const proc = spawnSync(plan.opencodeBin ?? "opencode", plan.argv, {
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
  const end: RunEnd = {
    transcriptPresent,
    quotaReason: quota,
    timedOut,
    hasCommit: branchHasCommit(join(plan.cwd), base),
  };
  return {
    transcriptPresent,
    sessionID: transcriptPresent ? firstSessionID(transcript) : undefined,
    quota,
    timedOut,
    exitStatus: proc.status,
    outcome: classifyRunEnd(end),
    hasCommit: end.hasCommit,
  };
}

/** The maker prompt exactly as stored in the fixtures, for hashing at dispatch time. */
export function readPrompt(promptPath: string): string {
  return readFileSync(promptPath, "utf8");
}
