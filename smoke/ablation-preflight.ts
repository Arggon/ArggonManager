/**
 * Pre-flight runner (spec § Pre-flight): the pinned candidate order, one
 * minimal probe session per candidate in a throwaway hermetic home seeded
 * through the `opencode` integration; the first candidate whose probe serves
 * is the block's model, written to the run log before anything else runs.
 * All candidates walled or seed-failed means no runs start (exit 2,
 * `inconclusive`). Live probes are the pilot's; the decision logic lives in
 * the core and is unit-tested there.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  PINNED_MODEL_ORDER,
  pickServedModel,
  type ProbeKind,
  type ProbeResult,
} from "./paired-ablation-core.js";
import {
  createHermeticHome,
  seedHermeticCredentials,
  type HermeticHome,
} from "./opencode-hermetic.js";
import { dispatchSession, planDispatch } from "./ablation-run.js";

export const PROBE_PROMPT = "Reply with exactly one word: OK. Do not use any tools.";

export type PreflightOutcome = {
  served: string | undefined;
  probes: ProbeResult[];
  homes: Record<string, HermeticHome>;
};

export function probeFromDispatch(result: {
  transcriptPresent: boolean;
  quota: string | undefined;
  exitStatus: number | null;
  sessionID: string | undefined;
}): ProbeKind {
  if (result.quota !== undefined) return "walled";
  if (result.transcriptPresent && result.exitStatus === 0 && result.sessionID !== undefined)
    return "served";
  return "error";
}

export function runPreflight(input: {
  repoRoot: string;
  parentDir: string;
  timeoutMs?: number;
  runId: string;
  seedProviders?: readonly string[];
}): PreflightOutcome {
  const probes: ProbeResult[] = [];
  const homes: Record<string, HermeticHome> = {};
  for (const candidate of PINNED_MODEL_ORDER) {
    const home = createHermeticHome(
      join(input.parentDir, input.runId, `preflight-${candidate.replace("/", "-")}`),
      "home",
    );
    homes[candidate] = home;
    const seeding = seedHermeticCredentials("opencode", home, {
      providers: input.seedProviders ?? ["opencode"],
    });
    if (!seeding.ok) {
      probes.push({ candidate, kind: "seed-failure", reason: seeding.error });
      continue;
    }
    const plan = planDispatch({
      opencodeBin: "opencode",
      model: candidate,
      prompt: PROBE_PROMPT,
      promptSha256: "probe",
      replicaDir: join(input.parentDir, input.runId, "preflight-workdir"),
      hermetic: home,
      label: `preflight-${candidate.replace("/", "-")}`,
      timeoutMs: input.timeoutMs,
      agent: null,
    });
    mkdirSync(plan.cwd, { recursive: true });
    const result = dispatchSession(plan, "0000000000000000000000000000000000000000");
    probes.push({
      candidate,
      kind: probeFromDispatch(result),
      reason: result.quota ?? (result.exitStatus === null ? "session did not run" : undefined),
    });
    if (probeFromDispatch(result) === "served") break;
  }
  const served = pickServedModel(probes);
  return { served: "model" in served ? served.model : undefined, probes, homes };
}

export type RunLogInput = {
  outDir: string;
  baseCommit: string;
  servedModel: string | undefined;
  probes: ProbeResult[];
  seed: string | undefined;
  /** The shuffled run order (arm-trial labels), recorded before the first run. */
  order?: string[];
  notes: string[];
  /** Per-run process-metric rows (spec-ablation-process-metrics-026 § Run log), pre-rendered. */
  perRun?: string[];
  /** Per-arm metrics summary lines, pre-rendered. */
  perArm?: string[];
};

/**
 * The run log: the served model is written first — before anything else —
 * then the probe rows, the shuffle seed, the per-run metric rows and the
 * per-arm summary, then every stop or deferral note.
 */
export function writeRunLog(input: RunLogInput): string {
  mkdirSync(input.outDir, { recursive: true });
  const lines: string[] = [];
  lines.push(
    `served model: ${input.servedModel ?? "(none — all candidates walled or seed-failed)"}`,
  );
  for (const probe of input.probes) {
    lines.push(
      `probe: ${probe.candidate} → ${probe.kind}${probe.reason === undefined ? "" : ` (${probe.reason})`}`,
    );
  }
  lines.push(`base commit: ${input.baseCommit}`);
  lines.push(`trial shuffle seed: ${input.seed ?? "(n/a)"}`);
  if (input.order !== undefined) lines.push(`run order: ${input.order.join(", ")}`);
  for (const line of input.perRun ?? []) lines.push(line);
  for (const line of input.perArm ?? []) lines.push(line);
  for (const note of input.notes) lines.push(`note: ${note}`);
  const text = `${lines.join("\n")}\n`;
  const path = join(input.outDir, "run-log.md");
  writeFileSync(path, text, "utf8");
  return path;
}
