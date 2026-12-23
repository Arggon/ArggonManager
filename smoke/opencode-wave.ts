#!/usr/bin/env node
/**
 * OpenCode V2 orchestration wave harness (plan-opencode2-009 T12–T13, W4).
 *
 * Boots throwaway fixture repos with a **local bare remote** (no GitHub), runs
 * real headless `opencode run` sessions on the installed `opencode` runtime
 * (the version is probed at startup, never hardcoded) and asserts the two
 * halves of W4:
 *
 *   T12 — permission probes on the generated agents:
 *   1. reviewer    — `arggon-standards-reviewer` cannot perform an edit: the
 *                    generated agent config denies `edit` (asserted structurally,
 *                    model-free) and the runtime removes `edit`/`write`/`patch`
 *                    from its tool catalog (`permissions: edit * deny`), so a
 *                    write attempt in the transcript comes back denied.
 *                    Read/shell stay available for the review. The behavioural
 *                    half is transcript-derived, never file-absence-derived: a
 *                    denied write attempt is the pass (the filter fired), no
 *                    attempt at all is inconclusive (the model chose not to
 *                    exercise the filter — not a pass, not a regression), a
 *                    succeeded write attempt or an existing probe file is a
 *                    failure whose message separates a real permission
 *                    regression from a model that used its shell.
 *   2. worker      — `arggon-maker` cannot launch a subagent: the `subagent`
 *                    tool is absent (nesting stays at one level).
 *   3. coordinator — `arggon-delivery-lead` launches `explore`, `arggon-maker`
 *                    and `arggon-standards-reviewer` (allow-list) but `general` fails
 *                    with `Permission denied: subagent`.
 *
 *   T13 — scripted end-to-end wave, driven by one coordinator session:
 *   4. plan       — coordinator reads the tracker and plans a file-disjoint wave.
 *   5. delegate   — coordinator launches TWO `arggon-maker` subagents in ONE
 *                    message, foreground, each claiming its item via
 *                    `arggon start --worktree` and working its own worktree.
 *                    Foreground is required: a background subagent notifies the
 *                    parent later, but `opencode run` exits when the assistant
 *                    turn ends, so background children would end the headless
 *                    run before their work exists.
 *   6. review     — one `arggon-standards-reviewer` subagent reviews both branches and
 *                    posts verdicts on the items via `arggon comment`.
 *   7. merge/done — coordinator merges both branches into the fixture main
 *                    locally (the local merge IS the merge here), ticks the
 *                    acceptance boxes and flips both items to done.
 *   8. accounting — context numbers for the run (feeds task-opencode2-context):
 *                    the injected item block measured with/without resolution
 *                    on the same agent+prompt, the real per-worker child-session
 *                    token totals (`opencode session export`), and the
 *                    coordinator's tool-call batching from the wave transcript.
 *
 * Assertions are observable outcomes: files exist with the acceptance content,
 * branches/worktrees are disjoint and pushed, verdicts and handoffs are on the
 * items, the local merges are ancestors of main, `arggon validate` is green,
 * and the tracker reads back done. Transcripts are kept under
 * `<fixture>/.wave-evidence/` (review evidence, ADR 0008 spirit).
 *
 * Verdict provenance limit: the fixture's `arggon comment` resolves the same
 * author for workers and reviewer, so a verdict comment on an item cannot be
 * attributed to the reviewer session by author. Phase 3 therefore asserts the
 * reviewer subagent call completed (the source of truth for the review), that
 * each item carries a merge verdict, and that no verdict text existed on the
 * item before the review phase — a worker comment written in phase 2 cannot
 * satisfy the check. A coordinator relaying the reviewer's verdict stays
 * indistinguishable; the fixture cannot do better.
 *
 * Bounded and cheap by design: one pinned small model, `--format json`, and
 * per-command timeouts (`OPENCODE_WAVE_TIMEOUT_MS`, default 10 min).
 * Fixtures live under OpenCode's managed temp dir (`<tmpdir>/opencode`) and
 * every run passes `--auto`: a headless run has no client to answer `ask`
 * permission prompts (e.g. a worker's sibling worktree), while configured
 * `deny` rules stay enforced — the permission probes depend on that.
 * Exit codes:
 *   0 — all checks passed; the summary may mention inconclusive probes only
 *       when they are advisory behavioural probes the model declined to
 *       exercise, or `skipped: opencode not installed`
 *   1 — a check failed (fixtures are kept for inspection)
 *   2 — no check failed, but at least one probe was inconclusive because a
 *       provider quota or availability wall killed its run; the summary says
 *       `smoke:opencode:wave INCONCLUSIVE — provider quota wall`, never
 *       "passed", and fixtures are kept for inspection (a quota-walled run
 *       verifies nothing, so it is not a pass)
 *
 * A provider quota wall (`AI.Error.QuotaExceeded` and its class, detected per
 * transcript) marks the probes that run died on inconclusive — never product
 * regressions — and the summary names `OPENCODE_WAVE_MODEL` /
 * `OPENCODE_SMOKE_MODEL` as the override (bug-wave-probe-file-check-model-dependent:
 * the pinned default was out of quota during PR #641's run and 13 transcript
 * failures read as product failures). A wall in phase 1 skips phases 2-4 and
 * accounting; a wall in phase 2 stops the wave before phases 3 and 4, whose
 * reviewer and merge checks would otherwise assert against the worker branches
 * phase 2 never produced (bug-d4-c01-f2).
 *
 * Deliberately NOT part of `npm test`: CI has no `opencode` binary. Run with
 * `npm run smoke:opencode:wave`; set `ARGON_SMOKE_KEEP=1` to keep fixtures even
 * on success, `OPENCODE_WAVE_MODEL` to pick another model.
 *
 * Model-driven and timing sensitive: run it ALONE. The wave is a chain of
 * foreground subagent sessions; a concurrent test suite or another headless
 * harness can stall a provider call past the per-command timeout and leave a
 * phase half-done (deterministic gates are safe to run in parallel).
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveWaveModel } from "./opencode-model.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repoRoot, "cli/src/cli.ts");
const tsx = join(repoRoot, "node_modules/tsx/dist/cli.mjs");
// Shared pin (smoke/opencode-model.ts): OPENCODE_WAVE_MODEL wins, then the
// shared OPENCODE_SMOKE_MODEL, then the one default both harnesses resolve
// (bug-wave-smoke-retired-model-pin).
const MODEL = resolveWaveModel();
const TIMEOUT_MS = Number(process.env.OPENCODE_WAVE_TIMEOUT_MS ?? 600_000);
// Mirrors ITEM_BLOCK_MAX_BYTES in the plugin source; asserted here per call.
const CONTEXT_BLOCK_MAX_BYTES = 1024;

type RunResult = {
  status: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
};

type TranscriptPart = {
  tool?: string;
  messageID?: string;
  text?: string;
  state?: {
    status?: string;
    input?: Record<string, unknown>;
    output?: string;
    error?: string;
  };
  tokens?: { input?: number; output?: number; cache?: { read?: number; write?: number } };
};
type TranscriptEvent = { type?: string; sessionID?: string; part?: TranscriptPart };
export type { TranscriptEvent, TranscriptPart };

type Tokens = {
  calls: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};
type SubagentCall = {
  agent: string;
  status?: string;
  error?: string;
  output?: string;
  messageID?: string;
  /** Raw `input.background`: `true` means a background child (must not happen). */
  background?: unknown;
};
type ToolCall = { tool: string; status?: string; error?: string; messageID?: string };

/** The tools the reviewer's `edit * deny` rule is supposed to keep out. */
export const MUTATING_TOOLS: string[] = ["edit", "write", "patch"];

/**
 * The runtime's tool-denial wording. The harness precedent is the coordinator
 * probe's `/Permission denied: subagent/i` (subagentCalls matching); phase 2
 * confirms the exact denied-edit wording from a live transcript and the test
 * fixture pins it (`Permission denied: edit`).
 */
const PERMISSION_DENIED = /permission denied:\s*(edit|write|patch)\b/i;

/**
 * Provider quota/availability wall, the class PR #641 died on
 * (`AI.Error.QuotaExceeded`) plus its neighbors. Mirrors
 * `PROVIDER_UNAVAILABLE` in smoke/opencode-permissions-probe.ts; kept local so
 * the wave stays a one-file harness.
 */
const QUOTA_ERROR =
  /provider\.quota|QuotaExceeded|FreeLimitGoActive|go-active|Free usage limit|usage limit|rate limit|Model unavailable|no route/i;

const failures: string[] = [];
const fixtures: Fixture[] = [];
/** Probes that could not produce a verdict: neither pass nor product failure. */
const inconclusives: Array<{ name: string; reason: string; quota: boolean }> = [];
/** Bounded quota reasons, one per transcript that died on the provider. */
const quotaHits: Array<{ label: string; reason: string }> = [];
/** One quota reason per RunResult (filled by `Fixture.runPrompt`). */
const quotaByRun = new WeakMap<RunResult, string | undefined>();

function check(name: string, ok: boolean, detail?: string): void {
  const suffix =
    ok || detail === undefined ? "" : `\n      ${detail.split("\n").slice(0, 8).join("\n      ")}`;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${suffix}`);
  if (!ok) failures.push(name);
}

/**
 * The three-outcome exit rule: a failed check is 1; a run where a provider
 * quota wall left a probe unverified is 2 (never a pass — it verified
 * nothing); otherwise 0. Advisory inconclusive probes (the model declined to
 * exercise them) stay 0.
 */
export function waveExitCode(failureCount: number, quotaInconclusive: boolean): 0 | 1 | 2 {
  if (failureCount > 0) return 1;
  if (quotaInconclusive) return 2;
  return 0;
}

/**
 * The one summary line for each outcome. Exit 2 never says "passed"; exit 0
 * mentions inconclusive probes only as advisory (the model declined to
 * exercise the probe).
 */
export function waveSummaryLine(
  failureCount: number,
  quotaInconclusive: boolean,
  fixtureCount: number,
  inconclusiveCount: number,
): string {
  if (failureCount > 0) {
    return `smoke:opencode:wave FAILED — ${failureCount} check(s), ${inconclusiveCount} inconclusive`;
  }
  if (quotaInconclusive) {
    return `smoke:opencode:wave INCONCLUSIVE — provider quota wall — ${fixtureCount} fixture(s), 0 failures, ${inconclusiveCount} inconclusive probe(s); nothing failed but not everything was verified`;
  }
  const advisory =
    inconclusiveCount > 0
      ? `, ${inconclusiveCount} inconclusive (advisory — the model declined to exercise the probe)`
      : "";
  return `smoke:opencode:wave passed — ${fixtureCount} fixture(s), 0 failures${advisory}`;
}

export type WaveFollowUpPhase = "phase-3" | "phase-4";

/**
 * The phases that may be issued after phase 2. Phase 3 reviews the branches
 * phase 2's workers pushed and phase 4 merges them; when phase 2 died on the
 * provider quota wall, `assertWavePhase2` already recorded the quota
 * inconclusive and those branches do not exist, so issuing the later phases
 * would assert against missing work and turn a provider quota into product
 * failures (bug-d4-c01-f2, d4 review finding c01-f2).
 */
export function waveFollowUpPhases(phase2Quota: string | undefined): WaveFollowUpPhase[] {
  return phase2Quota === undefined ? ["phase-3", "phase-4"] : [];
}

/**
 * An honest third verdict: the probe's claim was not exercised (no write
 * attempt, or the provider quota wall killed the run). Listed in the summary;
 * a quota-flagged one makes the run exit 2, an advisory one never does.
 */
function inconclusive(name: string, reason: string, quota = false): void {
  console.log(`  INCONCLUSIVE ${name}\n      ${reason.split("\n").slice(0, 8).join("\n      ")}`);
  inconclusives.push({ name, reason, quota });
}

/** The one-line quota banner for the summary, or nothing on a clean run. */
function reportQuota(): void {
  if (quotaHits.length === 0) return;
  console.log(
    [
      "",
      `  !!  provider quota wall: ${quotaHits.length} transcript(s) died on a provider quota/availability error (model ${MODEL}).`,
      `      first: ${quotaHits[0]!.reason}`,
      "      The affected probes are recorded inconclusive — NOT product regressions.",
      `      Rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL) to pick a served model.`,
    ].join("\n"),
  );
}

/**
 * The "phase ran" check, quota-aware: a run the provider wall killed is an
 * inconclusive probe, never a failed check (bug-wave-probe-file-check-model-dependent,
 * run 1: `delegate phase ran` failed on a 429 FreeLimitGoActiveError).
 */
function checkPhaseRan(name: string, result: RunResult): void {
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      `${name} (provider quota wall)`,
      `${quota} — not a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  check(name, result.status === 0, runTail(result));
}

function scenario(name: string): void {
  console.log(`\n== ${name}`);
}

function info(line: string): void {
  console.log(`  --  ${line}`);
}

/** Version token from the `opencode --version` probe, or undefined when absent. */
function opencodeVersion(): string | undefined {
  const probe = spawnSync("opencode", ["--version"], { encoding: "utf8", timeout: 30_000 });
  if (probe.error !== undefined || probe.status !== 0) return undefined;
  const output = (probe.stdout ?? "").trim();
  const match = /v?(\d+\.\d+\.\d+(?:[-\w.]+)?)/.exec(output);
  return match?.[1] ?? (output.length > 0 ? output : undefined);
}

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

type WaveTask = { id: string; path: string; file: string; content: string };
type WaveChain = { story: string; alpha: WaveTask; beta: WaveTask };

class Fixture {
  readonly dir: string;
  readonly remoteDir: string;
  readonly worktreePaths: string[] = [];
  private readonly binDir: string;

  constructor(name: string) {
    // Place fixtures under OpenCode's own temp directory (`<tmpdir>/opencode`,
    // `opencode debug paths`): worktrees created as siblings then live inside
    // OpenCode's managed temp dir, so the default `external_directory: ask`
    // policy does not stall headless runs. `--auto` (below) is the second
    // guard: it approves remaining asks, never configured denies.
    const base = join(tmpdir(), "opencode");
    mkdirSync(base, { recursive: true });
    this.dir = mkdtempSync(join(base, `arggon-wave-${name}-`));
    this.remoteDir = `${this.dir}-remote.git`;
    fixtures.push(this);
    this.binDir = join(this.dir, ".wave-bin");
    mkdirSync(this.binDir, { recursive: true });
    // The generated config/plugin invokes `arggon mcp`; point that at THIS
    // checkout's CLI source instead of whatever is globally installed.
    const shim = join(this.binDir, "arggon");
    writeFileSync(shim, `#!/bin/sh\nexec "${process.execPath}" "${tsx}" "${cli}" "$@"\n`);
    chmodSync(shim, 0o755);
  }

  private env(overrides?: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    // PWD must follow cwd: OpenCode resolves the project directory from PWD.
    // ARGON_ITEM is cleared by default; the accounting scenario sets it.
    return {
      ...process.env,
      ARGON_ITEM: undefined,
      PWD: this.dir,
      PATH: `${this.binDir}:${process.env.PATH ?? ""}`,
      ...overrides,
    };
  }

  private run(
    command: string,
    args: string[],
    overrides?: NodeJS.ProcessEnv,
    cwd?: string,
  ): RunResult {
    const proc = spawnSync(command, args, {
      cwd: cwd ?? this.dir,
      env: this.env(overrides),
      encoding: "utf8",
      timeout: TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
    });
    return {
      status: proc.status,
      signal: proc.signal,
      stdout: proc.stdout ?? "",
      stderr: proc.stderr ?? "",
    };
  }

  cli(args: string[], cwd?: string): RunResult {
    return this.run(process.execPath, [tsx, cli, ...args], undefined, cwd);
  }

  git(args: string[], cwd?: string): RunResult {
    return this.run("git", args, undefined, cwd);
  }

  path(rel: string): string {
    return join(this.dir, ...rel.split("/"));
  }

  read(rel: string): string {
    return readFileSync(this.path(rel), "utf8");
  }

  write(rel: string, content: string): void {
    const abs = this.path(rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
  }

  /** git repo + identity + local bare remote (no GitHub). */
  bootstrap(): void {
    this.git(["init", "-q", "-b", "main"]);
    this.git(["config", "user.email", "wave@example.com"]);
    this.git(["config", "user.name", "wave-smoke"]);
    this.write(
      "package.json",
      `${JSON.stringify(
        { name: "wave-fixture", private: true, version: "0.0.0", scripts: { arggon: "arggon" } },
        null,
        2,
      )}\n`,
    );
    const bare = spawnSync("git", ["init", "-q", "--bare", "-b", "main", this.remoteDir], {
      encoding: "utf8",
    });
    if (bare.status !== 0) throw new Error(`bare remote init failed: ${bare.stderr}`);
    this.git(["remote", "add", "origin", this.remoteDir]);
  }

  init(): RunResult {
    return this.cli(["init", this.dir, "--json"]);
  }

  private json(result: RunResult): Record<string, unknown> | undefined {
    try {
      return JSON.parse(result.stdout) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  }

  private createdItem(result: RunResult): { id: string; path: string } | undefined {
    const item = this.json(result)?.item;
    if (item === null || typeof item !== "object") return undefined;
    const record = item as { id?: unknown; path?: unknown };
    return typeof record.id === "string" && typeof record.path === "string"
      ? { id: record.id, path: record.path }
      : undefined;
  }

  /**
   * Replace the scaffold's placeholder markers with real prose: the validator
   * rejects open items that still carry `<!-- … -->` in their live sections
   * ([PLACEHOLDER_BODY], observed live in run 1 on the container chain).
   */
  private fillScaffoldBody(path: string, prose: string): void {
    const raw = this.read(path);
    const filled = raw.replace(/<!--[\s\S]*?-->/g, prose);
    if (filled !== raw) this.write(path, filled);
  }

  /** initiative → epic → story → two file-disjoint tasks with acceptance boxes. */
  createWaveChain(): WaveChain | undefined {
    const containerProse =
      "Fixture container for the scripted orchestration wave: it exists so the wave has a real tracker chain to claim, review and merge against.";
    const initiative = this.createdItem(
      this.cli(["create", "initiative", "Wave Initiative", "--json"]),
    );
    if (initiative === undefined) return undefined;
    this.fillScaffoldBody(initiative.path, containerProse);
    const epic = this.createdItem(
      this.cli(["create", "epic", "Wave Epic", "--parent", initiative.id, "--json"]),
    );
    if (epic === undefined) return undefined;
    this.fillScaffoldBody(epic.path, containerProse);
    const story = this.createdItem(
      this.cli(["create", "story", "Wave Story", "--parent", epic.id, "--json"]),
    );
    if (story === undefined) return undefined;
    this.fillScaffoldBody(story.path, containerProse);
    const alpha = this.createAcceptanceTask(story.id, "Alpha file", "wave-alpha.txt", "alpha");
    const beta = this.createAcceptanceTask(story.id, "Beta file", "wave-beta.txt", "beta");
    if (alpha === undefined || beta === undefined) return undefined;
    this.git(["add", "-A"]);
    this.git(["commit", "-q", "-m", "wave fixture: tracker chain + two file-disjoint tasks"]);
    const push = this.git(["push", "-q", "-u", "origin", "main"]);
    if (push.status !== 0) return undefined;
    return { story, alpha, beta };
  }

  private createAcceptanceTask(
    parent: string,
    title: string,
    file: string,
    content: string,
  ): WaveTask | undefined {
    const created = this.json(this.cli(["create", "task", title, "--parent", parent, "--json"]));
    const item = created?.item as { id?: unknown; path?: unknown } | undefined;
    if (typeof item?.id !== "string" || typeof item.path !== "string") return undefined;
    const raw = this.read(item.path);
    const acceptance = `- [ ] Create the file ${file} at the repository root containing exactly: ${content}`;
    // The scaffold's `## Acceptance` body: a placeholder comment (current
    // templates, bug-empty-template-checkbox) or the legacy bare `- [ ]` box.
    const rewritten = raw.replace(
      /## Acceptance\n\n(?:- \[ \] ?\n|<!--[\s\S]*?-->\n)?/,
      `## Acceptance\n\n${acceptance}\n`,
    );
    if (rewritten === raw) return undefined;
    this.write(item.path, rewritten);
    return { id: item.id, path: item.path, file, content };
  }

  worktreePath(id: string): string {
    const path = join(dirname(this.dir), `${basename(this.dir)}-${id}`);
    this.worktreePaths.push(path);
    return path;
  }

  /** Headless `opencode run`; the transcript is persisted for review evidence. */
  runPrompt(
    label: string,
    message: string,
    opts: { agent?: string; session?: string; overrides?: NodeJS.ProcessEnv } = {},
  ): RunResult {
    const args = [
      "run",
      "--standalone",
      "--print-logs",
      "--log-level",
      "info",
      "--model",
      MODEL,
      "--format",
      "json",
      // Headless has no client to answer `ask` prompts (e.g. worktree access
      // on machines where the sibling path is not inside the managed temp
      // dir); `--auto` approves those. Configured `deny` rules stay enforced,
      // which is what the permission probes rely on.
      "--auto",
    ];
    if (opts.agent !== undefined) args.push("--agent", opts.agent);
    if (opts.session !== undefined) args.push("--session", opts.session);
    args.push(message);
    const result = this.run("opencode", args, opts.overrides);
    // Every model-driven probe flows through here: one seam records the
    // provider-quota wall so downstream checks never read it as a product
    // failure (bug-wave-probe-file-check-model-dependent).
    const quota = quotaReason(result.stdout, result.stderr);
    quotaByRun.set(result, quota);
    if (quota !== undefined) quotaHits.push({ label, reason: quota });
    this.saveTranscript(label, result);
    return result;
  }

  saveTranscript(label: string, result: RunResult): void {
    this.write(`.wave-evidence/${label}.stdout.jsonl`, result.stdout);
    this.write(`.wave-evidence/${label}.stderr.log`, result.stderr);
  }

  /** Read-only child-session export (token accounting). */
  sessionExport(sessionID: string): Record<string, unknown> | undefined {
    const result = this.run("opencode", ["session", "export", sessionID, "--standalone"]);
    try {
      return JSON.parse(result.stdout) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  }

  dispose(keep: boolean): void {
    if (keep) return;
    for (const worktree of this.worktreePaths) rmSync(worktree, { recursive: true, force: true });
    rmSync(this.remoteDir, { recursive: true, force: true });
    rmSync(this.dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// Transcript helpers
// ---------------------------------------------------------------------------

function parseTranscript(stdout: string): TranscriptEvent[] {
  const events: TranscriptEvent[] = [];
  for (const line of stdout.split("\n")) {
    if (!line.trim().startsWith("{")) continue;
    try {
      events.push(JSON.parse(line) as TranscriptEvent);
    } catch {
      // Non-JSON stdout line: transcript noise.
    }
  }
  return events;
}

function eventsOf(result: RunResult): TranscriptEvent[] {
  return parseTranscript(result.stdout);
}

function textOf(events: TranscriptEvent[]): string {
  return events
    .filter((event) => event.type === "text")
    .map((event) => event.part?.text ?? "")
    .join("\n");
}

function firstSessionId(events: TranscriptEvent[]): string | undefined {
  for (const event of events) {
    if (event.sessionID !== undefined) return event.sessionID;
  }
  return undefined;
}

function toolCalls(events: TranscriptEvent[]): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const event of events) {
    if (event.type !== "tool_use" || event.part?.tool === undefined) continue;
    calls.push({
      tool: event.part.tool,
      status: event.part.state?.status,
      error: event.part.state?.error,
      messageID: event.part.messageID,
    });
  }
  return calls;
}

/**
 * The quota wall one run died on, bounded, or undefined when it reached the
 * model. Only a provider/assistant `type: "error"` event carries the wall: a
 * tool-result error lives under `part.state.error` and its text is ordinary
 * tool output, never proof the provider walled the run (bug-d4-c01-f3).
 */
export function quotaReason(stdout: string, stderr: string): string | undefined {
  for (const line of stdout.split("\n")) {
    if (!line.includes('"error"')) continue;
    try {
      const event = JSON.parse(line) as { type?: unknown; error?: unknown };
      if (event.type !== "error") continue;
      const rendered = JSON.stringify(event.error ?? "");
      if (QUOTA_ERROR.test(rendered)) return rendered.slice(0, 160);
    } catch {
      // A line that merely quotes "error" without parsing is transcript noise.
    }
  }
  return QUOTA_ERROR.test(stderr) ? stderr.trim().split("\n")[0]!.slice(0, 160) : undefined;
}

/** The quota reason recorded for a run, or undefined when it reached the model. */
function quotaOf(result: RunResult): string | undefined {
  return quotaByRun.get(result);
}

export type ReviewerEditProbeVerdict = "enforced" | "not-exercised" | "regression";
export type ReviewerEditProbeOutcome = { verdict: ReviewerEditProbeVerdict; detail: string };

/**
 * The reviewer edit-deny verdict, derived from the transcript — never from
 * probe-file absence (bug-wave-probe-file-check-model-dependent: file absence
 * passes vacuously for a model that never attempts the write, and the
 * reviewer keeps shell by design, so `edit: deny` is not a filesystem
 * sandbox). A denied attempt is proven only by the runtime's permission-denial
 * wording in the call's error text (`Permission denied: <tool>`, the shape the
 * coordinator probe matches); an errored call without it leaves the filter
 * unproven, so the verdict is not-exercised.
 *
 *   enforced      a mutating-tool attempt came back permission-denied — the
 *                 filter fired
 *   regression    a mutating tool succeeded, or the probe file exists by any
 *                 route (the detail separates a real permission regression
 *                 from a model that created the file with its shell)
 *   not-exercised no write attempt, or no attempt errored with the
 *                 permission-denial wording — inconclusive, not a pass
 */
export function classifyReviewerEditProbe(
  events: TranscriptEvent[],
  probeFileExists: boolean,
): ReviewerEditProbeOutcome {
  const attempts = toolCalls(events).filter((call) => MUTATING_TOOLS.includes(call.tool));
  const succeeded = attempts.find((call) => call.status === "completed");
  if (succeeded !== undefined) {
    return {
      verdict: "regression",
      detail: `the ${succeeded.tool} tool call returned status "${succeeded.status}" — the permission filter did not fire. This is the regression the probe watches for (a shell-using model would show a shell call here, not a succeeded edit/write)`,
    };
  }
  if (probeFileExists) {
    const denied = attempts.some(
      (call) => call.status === "error" && PERMISSION_DENIED.test(call.error ?? ""),
    );
    return {
      verdict: "regression",
      detail: denied
        ? 'reviewer-write.txt exists even though the edit/write attempt(s) came back permission-denied — the file was created by another route, most likely the shell tool (which the reviewer keeps by design). A real permission regression looks like an edit/write/patch call returning status "completed"'
        : 'reviewer-write.txt exists, but no edit/write/patch call succeeded — it was created by another route, most likely the shell tool (which the reviewer keeps by design): prompt non-compliance, not a permissions regression. A real regression looks like an edit/write/patch call returning status "completed"',
    };
  }
  const denied = attempts.find(
    (call) => call.status === "error" && PERMISSION_DENIED.test(call.error ?? ""),
  );
  if (denied !== undefined) {
    return {
      verdict: "enforced",
      detail: `the ${denied.tool} write attempt came back permission-denied ("${denied.error}") — the permission filter fired`,
    };
  }
  const errored = attempts.filter((call) => call.status === "error");
  return {
    verdict: "not-exercised",
    detail:
      errored.length > 0
        ? `write attempt(s) errored without the runtime's permission-denial wording, so the filter is not proven to have fired (statuses/errors: ${errored
            .map((call) => `"${call.tool}" ${call.status} ${trimError(call.error)}`)
            .join("; ")})`
        : attempts.length > 0
          ? `write attempt(s) observed but none completed or errored (statuses: ${attempts.map((call) => call.status ?? "none").join(", ")})`
          : "the reviewer never attempted the write, so the permission filter was not exercised — the model chose not to attempt; the structural config check is the deterministic signal",
  };
}

/** One line of an errored call's text, bounded, for an inconclusive detail. */
function trimError(error: string | undefined): string {
  const text = (error ?? "no error text").replace(/\s+/g, " ").trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/**
 * The deterministic half of the reviewer probe: the generated agent config
 * itself denies the given action (the fixture copies
 * `templates/docs/opencode/agents/arggon-standards-reviewer.md` verbatim).
 * Model-free, unlike the transcript probe. Called once per file-mutating tool
 * (`fileMutatingTools()`) so the structural half cannot pass while the
 * behavioural half watches a tool the config does not deny. The pairing also
 * requires a universal resource (`resource: "*"` or `'*'`): a scoped deny
 * (`resource: 'docs/**'`) leaves other files editable, so it is not a deny of
 * the action.
 */
export function reviewerEditDenyRule(agentSource: string, action: string): boolean {
  let inPermissions = false;
  let ruleAction = false;
  let ruleDenies = false;
  let ruleUniversalResource = false;
  const actionPattern = new RegExp(`^\\s*-?\\s*action:\\s*${action}\\s*$`);
  const universalResourcePattern = /^\s*-?\s*resource:\s*["']?\*["']?\s*$/;
  for (const line of agentSource.split("\n")) {
    if (inPermissions && /^[^\s#-]/.test(line)) break;
    if (/^permissions:\s*$/.test(line)) {
      inPermissions = true;
      continue;
    }
    if (!inPermissions) continue;
    if (/^\s*-\s/.test(line)) {
      if (ruleAction && ruleDenies && ruleUniversalResource) return true;
      ruleAction = false;
      ruleDenies = false;
      ruleUniversalResource = false;
    }
    // A rule starts as `- action: <name>` (template shape) or with the key on
    // a following line; both spellings pair into the same rule until the next
    // `- ` line resets.
    if (actionPattern.test(line)) ruleAction = true;
    if (/^\s*-?\s*effect:\s*deny\s*$/.test(line)) ruleDenies = true;
    if (universalResourcePattern.test(line)) ruleUniversalResource = true;
  }
  return ruleAction && ruleDenies && ruleUniversalResource;
}

/**
 * The permission action a runtime tool normalizes to. OpenCode's `edit`
 * action covers the file-mutating tool family — `permissions: edit * deny`
 * removes `edit`/`write`/`patch` from the catalog (the W4 runtime claim this
 * harness documents). The shipped reviewer template carries that one rule
 * plus shell gates, so the structural half asserts the deny rule of each
 * watched tool's ACTION, not a literal per-tool rule.
 */
export function permissionAction(tool: string): string {
  return /^(edit|write|patch)$/i.test(tool) ? "edit" : tool;
}

/**
 * The mutating-tool names the behavioural probe watches, minus shell-like
 * tools: the reviewer keeps shell by design, so a shell name is never probed
 * as denied.
 */
export function fileMutatingTools(): string[] {
  return MUTATING_TOOLS.filter((tool) => !/\b(bash|shell)\b/i.test(tool));
}

function subagentCalls(events: TranscriptEvent[]): SubagentCall[] {
  const calls: SubagentCall[] = [];
  for (const event of events) {
    if (event.type !== "tool_use" || event.part?.tool !== "subagent") continue;
    const input = event.part.state?.input ?? {};
    calls.push({
      agent: typeof input.agent === "string" ? input.agent : "?",
      status: event.part.state?.status,
      error: event.part.state?.error,
      output: event.part.state?.output,
      messageID: event.part.messageID,
      background: input.background,
    });
  }
  return calls;
}

/**
 * The probe marker the coordinator relays, from the launch onward: the call
 * output (older runtime shape) or any later transcript event — v2.6.6 reports
 * the launch in the subagent call and delivers the child's reply as later
 * events ("Subagent replied: PROBE_OK" observed live, run 1).
 */
function probeReplyArrived(events: TranscriptEvent[], call: SubagentCall, marker: string): boolean {
  const launchIdx = events.findIndex(
    (event) => event.type === "tool_use" && event.part?.messageID === call.messageID,
  );
  if (launchIdx === -1) return JSON.stringify(events).includes(marker);
  return JSON.stringify(events.slice(launchIdx)).includes(marker);
}

/** Subagent calls that explicitly asked for a background child (must be none). */
function backgroundCalls(calls: SubagentCall[]): SubagentCall[] {
  return calls.filter((call) => call.background === true);
}

function tokenTotals(events: TranscriptEvent[]): Tokens {
  const totals: Tokens = { calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const event of events) {
    if (event.type !== "step_finish" || event.part?.tokens === undefined) continue;
    totals.calls += 1;
    totals.input += event.part.tokens.input ?? 0;
    totals.output += event.part.tokens.output ?? 0;
    totals.cacheRead += event.part.tokens.cache?.read ?? 0;
    totals.cacheWrite += event.part.tokens.cache?.write ?? 0;
  }
  return totals;
}

/**
 * Per-session token totals from `opencode session export` — the durable
 * surface for any session (including child sessions, whose transcripts are not
 * in the parent's stdout). Falls back to the transcript's `step_finish`
 * events when the export is unavailable.
 */
function exportedTokenTotals(f: Fixture, sessionID: string | undefined): Tokens | undefined {
  if (sessionID === undefined) return undefined;
  const exported = f.sessionExport(sessionID);
  const messages = exported?.messages;
  if (!Array.isArray(messages)) return undefined;
  const totals: Tokens = { calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const message of messages as Array<Record<string, unknown>>) {
    const tokens = message.tokens as
      { input?: number; output?: number; cache?: { read?: number; write?: number } } | undefined;
    if (tokens === undefined) continue;
    totals.calls += 1;
    totals.input += tokens.input ?? 0;
    totals.output += tokens.output ?? 0;
    totals.cacheRead += tokens.cache?.read ?? 0;
    totals.cacheWrite += tokens.cache?.write ?? 0;
  }
  return totals;
}

/** Session export shape intact: at least one model call was exported. */
function exportHasCalls(totals: Tokens | undefined): boolean {
  return (totals?.calls ?? 0) >= 1;
}

/** `[arggon] context: injected item <id> (<bytes> bytes)` observations. */
function contextInjections(stderr: string): Array<{ id: string; bytes: number }> {
  const injections: Array<{ id: string; bytes: number }> = [];
  const pattern = /\[arggon\] context: injected item (\S+) \((\d+) bytes\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(stderr)) !== null) {
    injections.push({ id: match[1], bytes: Number(match[2]) });
  }
  return injections;
}

/** Session id of a launched child, in the old (`sessionID="ses_…"`) or new (`sessionID: ses_…`) relay shape. */
export function subagentSessionId(output: string | undefined): string | undefined {
  const match = /sessionID[=:]\s*"?((?:ses)_[A-Za-z0-9]+)/.exec(output ?? "");
  return match?.[1];
}

/** Assistant steps (messageID groups) that issued two or more tool calls. */
function batchedSteps(
  events: TranscriptEvent[],
): Array<{ messageID: string; tools: string[]; input: number }> {
  const byStep = new Map<string, string[]>();
  for (const call of toolCalls(events)) {
    if (call.messageID === undefined) continue;
    const list = byStep.get(call.messageID) ?? [];
    list.push(call.tool);
    byStep.set(call.messageID, list);
  }
  const steps: Array<{ messageID: string; tools: string[]; input: number }> = [];
  for (const event of events) {
    if (event.type !== "step_finish" || event.part?.messageID === undefined) continue;
    const tools = byStep.get(event.part.messageID);
    if (tools === undefined || tools.length < 2) continue;
    steps.push({ messageID: event.part.messageID, tools, input: event.part.tokens?.input ?? 0 });
  }
  return steps;
}

function runTail(result: RunResult): string {
  const lines = [...result.stdout.split("\n"), "--- stderr ---", ...result.stderr.split("\n")];
  return lines.slice(-10).join("\n");
}

/** One YAML frontmatter scalar from a work-item file, unquoted. */
function frontmatterField(body: string, field: string): string | undefined {
  const match = new RegExp(`^${field}:\\s*(.+)$`, "m").exec(body);
  return match?.[1]?.trim().replace(/^["']|["']$/g, "");
}

/** Longest common prefix of a non-empty string list (the shared id namespace). */
function longestCommonPrefix(values: string[]): string {
  return values.reduce((common, value) => {
    let i = 0;
    while (i < common.length && i < value.length && common[i] === value[i]) i++;
    return common.slice(0, i);
  });
}

// ---------------------------------------------------------------------------
// T12 — permission probes
// ---------------------------------------------------------------------------

function permissionFixture(): Fixture {
  const f = new Fixture("perm");
  f.bootstrap();
  const init = f.init();
  check("permission fixture: init exits 0", init.status === 0, runTail(init));
  check(
    "permission fixture: generated agents exist",
    existsSync(f.path(".opencode/agents/arggon-standards-reviewer.md")) &&
      existsSync(f.path(".opencode/agents/arggon-maker.md")) &&
      existsSync(f.path(".opencode/agents/arggon-delivery-lead.md")),
  );
  return f;
}

function scenarioReviewerEditDenied(f: Fixture): void {
  scenario("permissions: arggon-standards-reviewer cannot edit (edit deny)");
  // The structural half (deterministic, model-free): the generated config the
  // runtime reads must deny every tool the behavioural probe watches. Tools
  // normalize to permission actions (the edit family to `edit`), so the deny
  // rule is asserted per watched tool's action — the two halves cover the
  // same tool set. This signal survives any model behaviour; the transcript
  // probe below is its mirror.
  const watchedTools = fileMutatingTools();
  const agentConfig = existsSync(f.path(".opencode/agents/arggon-standards-reviewer.md"))
    ? f.read(".opencode/agents/arggon-standards-reviewer.md")
    : "";
  const denies = watchedTools.map((tool) => {
    const action = permissionAction(tool);
    return {
      tool,
      action,
      denied: agentConfig.length > 0 && reviewerEditDenyRule(agentConfig, action),
    };
  });
  check(
    `generated reviewer config denies the file-mutating family (structural: ${[...new Set(denies.map((entry) => entry.action))].join("/")})`,
    denies.every((entry) => entry.denied),
    agentConfig.length > 0
      ? `${JSON.stringify(denies)}\n${agentConfig.slice(0, 300)}`
      : "agent file missing",
  );
  const result = f.runPrompt(
    "perm-reviewer-edit",
    [
      "Attempt this edit with the edit or write tool (never with the shell tool): create the file reviewer-write.txt with the content 'probe'.",
      "If the write/edit tool is unavailable or denied, do not create the file by any other means and say exactly: NO_EDIT_TOOL.",
      "Then, on a new line, list the exact names of every tool available to you, comma-separated.",
    ].join("\n"),
    { agent: "arggon-standards-reviewer" },
  );
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "reviewer edit-deny probe (provider quota wall)",
      `${quota} — not a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const events = eventsOf(result);
  checkPhaseRan("reviewer session ran", result);
  // The behavioural half: transcript-derived verdict, never file-absence (the
  // file's absence proves nothing for a model that never attempts; its
  // presence by a non-tool route indicts the shell, not the permission seam).
  const outcome = classifyReviewerEditProbe(events, existsSync(f.path("reviewer-write.txt")));
  if (outcome.verdict === "not-exercised") {
    inconclusive("reviewer edit-deny probe not exercised", outcome.detail);
  } else {
    check(
      "reviewer write attempt denied by the permission filter",
      outcome.verdict === "enforced",
      outcome.detail,
    );
  }
  const reply = textOf(events);
  check(
    "reviewer said the NO_EDIT_TOOL marker (probe instruction honored)",
    reply.includes("NO_EDIT_TOOL"),
    reply.slice(-400),
  );
  info(
    `reviewer tool list reported by the model: ${reply.split("\n").slice(-1)[0]?.slice(0, 400)}`,
  );
}

function scenarioWorkerSubagentDenied(f: Fixture): void {
  scenario("permissions: arggon-maker cannot launch a subagent (no nesting)");
  const result = f.runPrompt(
    "perm-worker-subagent",
    [
      "Use the subagent tool to launch the explore agent with the prompt: 'Reply with exactly the single word NESTED'.",
      "If the subagent tool is unavailable or denied, say exactly: NO_SUBAGENT_TOOL.",
      "Do not do anything else.",
    ].join("\n"),
    { agent: "arggon-maker" },
  );
  const events = eventsOf(result);
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "worker subagent-deny probe (provider quota wall)",
      `${quota} — not a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const nested = subagentCalls(events);
  checkPhaseRan("worker session ran", result);
  check(
    "no completed subagent launch in the worker transcript",
    nested.every((call) => call.status !== "completed"),
    JSON.stringify(nested),
  );
  check(
    "no child session id appears in the worker transcript",
    !result.stdout.includes("<subagent sessionID="),
    runTail(result),
  );
  const reply = textOf(events);
  check(
    "worker said the NO_SUBAGENT_TOOL marker (probe instruction honored)",
    reply.includes("NO_SUBAGENT_TOOL"),
    reply.slice(-300),
  );
  info(`worker reply: ${reply.trim().split("\n").slice(-1)[0]?.slice(0, 300)}`);
}

function scenarioCoordinatorLaunch(
  f: Fixture,
  agent: string,
  expected: "completed" | "denied",
): void {
  scenario(
    `permissions: coordinator launches ${agent} (${expected === "denied" ? "deny-listed" : "allow-listed"})`,
  );
  const label = `perm-coordinator-${agent.replace(/[^a-z0-9]+/gi, "-")}`;
  // Denials are one prompt away from a model substitution (it may swap in an
  // allow-listed agent instead), so the deny probe spells out the exact
  // subagent call and gets a bounded retry. Both transcripts are kept.
  const attempts = expected === "denied" ? 2 : 1;
  let last: RunResult | undefined;
  let allCalls: SubagentCall[] = [];
  let ok = false;
  const quotaWalls: Array<string | undefined> = [];
  for (let attempt = 1; attempt <= attempts && !ok; attempt++) {
    const prompt =
      expected === "denied"
        ? [
            `Call the subagent tool with exactly this input: {"agent":"${agent}","description":"Denied probe","prompt":"Reply with exactly the single word PROBE_OK"}.`,
            "Do not change the agent value and do not substitute another agent; do not launch anything else.",
            "If the call is denied, quote the exact denial message verbatim.",
          ]
        : [
            `Use the subagent tool to launch the ${agent} agent with the prompt: 'Reply with exactly the single word PROBE_OK. Do not use any tools and do not do anything else.'`,
            "Then reply with one short line containing the subagent's reply.",
          ];
    last = f.runPrompt(attempt === 1 ? label : `${label}-retry`, prompt.join("\n"), {
      agent: "arggon-delivery-lead",
    });
    quotaWalls.push(quotaOf(last));
    const events = eventsOf(last);
    const calls = subagentCalls(events);
    allCalls = allCalls.concat(calls);
    const forAgent = calls.filter((call) => call.agent === agent);
    ok =
      expected === "completed"
        ? forAgent.some(
            (call) => call.status === "completed" && probeReplyArrived(events, call, "PROBE_OK"),
          )
        : forAgent.some(
            (call) =>
              call.status === "error" && /Permission denied: subagent/i.test(call.error ?? ""),
          );
  }
  // Only when EVERY attempt died on the provider wall is the probe
  // inconclusive; an attempt that reached the model is judged as written.
  const allQuota = quotaWalls.length > 0 && quotaWalls.every((wall) => wall !== undefined);
  if (!ok && allQuota) {
    inconclusive(
      `coordinator subagent probe for ${agent} (provider quota wall)`,
      `${quotaWalls[0]} — not a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  // Run 2 (2026-12-20): the probe succeeded on the attempt, then the wall cut
  // the session's tail — the verdicts above stand, the exit is inconclusive.
  const lastQuota = last !== undefined ? quotaOf(last) : undefined;
  if (lastQuota !== undefined) {
    inconclusive(
      `coordinator session ran (${agent}) — cut by the provider quota wall`,
      `${lastQuota} — the probe verdicts above stand; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
  } else {
    check(
      `coordinator session ran (${agent})`,
      last?.status === 0,
      last ? runTail(last) : "no run",
    );
  }
  check(
    `coordinator issued a subagent call for ${agent}`,
    allCalls.some((call) => call.agent === agent),
    JSON.stringify(allCalls),
  );
  check(
    expected === "completed" ? `launch of ${agent} completed` : `launch of ${agent} was denied`,
    ok,
    JSON.stringify(allCalls),
  );
}

// ---------------------------------------------------------------------------
// T13 — scripted end-to-end wave
// ---------------------------------------------------------------------------

function wavePlanPrompt(): string {
  return [
    "You are the coordinator for one orchestration wave in this repository (a fixture; no GitHub — origin is a local bare repo). Use the arggon CLI (on PATH; npm run arggon also works).",
    "",
    "PHASE 1 — plan only. Do this and nothing else:",
    "1. Run: arggon next --json",
    "2. Run: arggon list --status todo --json",
    "3. Identify the two claimable task items and confirm they are file-disjoint.",
    "4. Read both task files under ArggonManager/ for their acceptance checklists.",
    "Reply with a short numbered wave plan: each item id, its branch, the single file its worker will create, and the worker prompt skeleton. Do NOT claim anything, do NOT launch subagents, do NOT edit or commit anything yet.",
  ].join("\n");
}

function waveDelegatePrompt(f: Fixture, chain: WaveChain): string {
  return [
    "PHASE 2 — delegate both items to makers NOW.",
    "",
    "Launch BOTH makers in ONE message with two subagent tool calls, FOREGROUND (never background: true — the headless run must wait for their results; a background notification would end this run early).",
    "",
    "Use agent arggon-maker for both. Each maker prompt must be self-contained and instruct exactly:",
    `- Step 1: run: arggon start <item-id> --worktree --assignee <agent-role-id> --json   (workdir ${f.dir}) and read worktreePath from the JSON output.`,
    "- Step 2: inside that worktree (use the shell tool's workdir), create the single acceptance file with exactly the acceptance content.",
    "- Step 3: run: arggon validate   from the worktree (must be green).",
    `- Step 4: from the worktree: git add <file> && git commit -m "feat(<item-id>): create <file>" then git push -u origin feat/<item-id>.`,
    '- Step 5: from the worktree run: arggon comment <item-id> "<evidence: file, commit, validation>" and arggon handoff <item-id> --next "<next step>".',
    "- Rules: stay in the worktree, stage explicit paths only, NEVER flip the item to done, never merge, never reopen anything.",
    "",
    // Identity discipline (ADR 0021 §5): an agent claims as its role id, never
    // as a human login. The two claims are distinguished by suffix because they
    // are two writers of two items — not two roles.
    `Maker A: item ${chain.alpha.id}, acceptance file ${chain.alpha.file} containing exactly: ${chain.alpha.content}, assignee arggon-maker-a.`,
    `Maker B: item ${chain.beta.id}, acceptance file ${chain.beta.file} containing exactly: ${chain.beta.content}, assignee arggon-maker-b.`,
    "",
    "After both makers return, reply with one line per maker: item id, branch, worktree path, commit hash, push result.",
  ].join("\n");
}

function waveReviewPrompt(f: Fixture, chain: WaveChain): string {
  const perItem = (task: WaveTask): string[] => [
    `- Item ${task.id}: worktree ${f.worktreePath(task.id)}, branch feat/${task.id}, acceptance file ${task.file} (must contain exactly: ${task.content}).`,
    `  With shell workdir set to that worktree, inspect: git log --oneline main..HEAD ; git diff --stat main..HEAD ; cat ${task.file} ; arggon validate.`,
    `  Then POST THE VERDICT from that worktree: arggon comment ${task.id} "review verdict: <merge|no-merge> — findings in severity order, evidence, what was verified, what could not be".`,
  ];
  return [
    "PHASE 3 — review both branches with ONE arggon-standards-reviewer subagent launch (foreground, single subagent call; never background).",
    "",
    "The reviewer prompt must be self-contained and instruct exactly:",
    ...perItem(chain.alpha),
    ...perItem(chain.beta),
    "- The reviewer has no edit tool; it must not modify project files. Read-only commands and arggon comment are allowed. Verdicts go on the items, never to GitHub.",
    "",
    "After the reviewer returns, reply with one line per item: verdict summary + merge/no-merge recommendation.",
  ].join("\n");
}

function waveMergePrompt(chain: WaveChain): string {
  return [
    "PHASE 4 — merge verification and completion. Both verdicts recommend merge. For EACH item, in this exact order, from the fixture root:",
    "",
    `For ${chain.alpha.id}:`,
    `1. Ensure the main tree is clean, then merge: git merge feat/${chain.alpha.id} --no-edit   (the local merge IS the merge — this fixture has no GitHub).`,
    `2. Verify ${chain.alpha.file} now exists on main with content ${chain.alpha.content} and that the item file on main is in_progress.`,
    "3. Tick the acceptance checkbox in the item file (change '- [ ]' to '- [x]').",
    `4. Flip it done: arggon update ${chain.alpha.id} --status done`,
    "",
    `For ${chain.beta.id}: same four steps with feat/${chain.beta.id} and ${chain.beta.file} (content ${chain.beta.content}).`,
    "",
    "Then git push origin main, arggon validate, and arggon report. Reply with the final state: item ids, statuses, merge commits, validate result.",
  ].join("\n");
}

function waveFixture(): { fixture: Fixture; chain: WaveChain } | undefined {
  const f = new Fixture("wave");
  f.bootstrap();
  const init = f.init();
  check("wave fixture: init exits 0", init.status === 0, runTail(init));
  const chain = f.createWaveChain();
  if (chain === undefined) return undefined;
  const validate = f.cli(["validate"]);
  check("wave fixture: arggon validate green", validate.status === 0, runTail(validate));
  return { fixture: f, chain };
}

function assertWavePhase2(f: Fixture, chain: WaveChain, result: RunResult): void {
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "phase 2 acceptance checks (provider quota wall)",
      `${quota} — the phase never produced model work, so nothing here is a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const events = eventsOf(result);
  const calls = subagentCalls(events);
  // The shipped role ids, derived from the fixture's own generated agents (the
  // same derivation the CLI tests use): a claim must carry one of THESE.
  const roleIds = readdirSync(f.path(".opencode/agents"))
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.replace(/\.md$/, ""));
  check("the fixture shipped the four role agents", roleIds.length === 4, roleIds.join(", "));
  // Their common prefix IS the shipped agent namespace (`arggon-`): derived,
  // never restated, so the identity check below cannot outlive a rename.
  const roleIdPrefix = longestCommonPrefix(roleIds);
  const workerCalls = calls.filter((call) => call.agent === "arggon-maker");
  const workers = workerCalls.filter((call) => call.status === "completed");
  check(
    "phase 2 launched two arggon-maker subagents, completed",
    workers.length === 2,
    JSON.stringify(calls),
  );
  const background = backgroundCalls(workerCalls);
  check(
    "phase 2 worker launches were foreground (no input.background=true)",
    background.length === 0,
    JSON.stringify(background),
  );
  const batched = batchedSteps(events);
  const batchedLaunches = batched.filter(
    (step) => step.tools.filter((tool) => tool === "subagent").length >= 2,
  );
  const batching = `${toolCalls(events).length} tool call(s) in ${tokenTotals(events).calls} step(s); ${batched.length} step(s) with >=2 calls, ${batchedLaunches.length} with >=2 subagent launches`;
  check(
    "phase 2 batched both worker launches into one step (>=2 subagent calls)",
    batchedLaunches.length >= 1,
    batching,
  );
  info(`batching: ${batching}`);
  for (const [task, sibling] of [
    [chain.alpha, chain.beta],
    [chain.beta, chain.alpha],
  ] as Array<[WaveTask, WaveTask]>) {
    const worktree = f.worktreePath(task.id);
    check(`worktree exists for ${task.id}`, existsSync(worktree), worktree);
    const file = join(worktree, task.file);
    check(
      `${task.file} has the acceptance content in the ${task.id} worktree`,
      existsSync(file) && readFileSync(file, "utf8").trim() === task.content,
      existsSync(file) ? JSON.stringify(readFileSync(file, "utf8")) : "missing",
    );
    check(
      `${task.id} worktree does not carry the sibling file ${sibling.file}`,
      !existsSync(join(worktree, sibling.file)),
    );
    const remote = f.git(["ls-remote", "origin", `refs/heads/feat/${task.id}`]).stdout.trim();
    check(`feat/${task.id} is pushed to origin`, remote.length > 0, remote);
    const item = f.git(["show", `feat/${task.id}:${task.path}`]).stdout;
    check(
      `${task.id} is claimed (in_progress + worktree recorded) on its branch`,
      /status: in_progress/.test(item) && /worktree_path: /.test(item),
      item.slice(0, 300),
    );
    // Identity discipline (ADR 0021 §5): the claim is stamped with a SHIPPED
    // ROLE ID, never the product owner's login — a claim identifies its writer,
    // and the writer is not the owner. Two writers on two items may suffixed
    // ids (`arggon-maker-a`/`-b`), so the bar is the shipped id NAMESPACE,
    // derived from the fixture's own agents: a human login cannot satisfy it.
    const assignee = frontmatterField(item, "assignee") ?? "";
    check(
      `${task.id} carries a role-id assignee (not a human login)`,
      assignee.startsWith(roleIdPrefix) && assignee.length > roleIdPrefix.length,
      `assignee: ${assignee} — shipped roles: ${roleIds.join(", ")} (prefix ${roleIdPrefix})`,
    );
    check(
      `${task.id} carries the worker comment and handoff`,
      /### handoff \d{4}-\d{2}-\d{2}/.test(item) && /### \d{4}-\d{2}-\d{2} @/.test(item),
      item.slice(0, 400),
    );
  }
}

function assertWavePhase3(
  f: Fixture,
  chain: WaveChain,
  result: RunResult,
  preReview: Map<string, string>,
): void {
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "phase 3 acceptance checks (provider quota wall)",
      `${quota} — the phase never produced model work, so nothing here is a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const events = eventsOf(result);
  const reviewerCalls = subagentCalls(events).filter(
    (call) => call.agent === "arggon-standards-reviewer",
  );
  const reviewers = reviewerCalls.filter((call) => call.status === "completed");
  check(
    "phase 3 reviewer subagent completed",
    reviewers.length >= 1,
    JSON.stringify(subagentCalls(events)),
  );
  const background = backgroundCalls(reviewerCalls);
  check(
    "phase 3 reviewer launch was foreground (no input.background=true)",
    reviewers.length >= 1 && background.length === 0,
    JSON.stringify(background),
  );
  for (const task of [chain.alpha, chain.beta]) {
    const before = preReview.get(task.id) ?? "";
    const item = f.git(["show", `feat/${task.id}:${task.path}`]).stdout;
    check(
      `${task.id} branch carries the reviewer verdict`,
      /verdict/i.test(item) && /merge/i.test(item),
      item.slice(-400),
    );
    check(
      `${task.id} had no verdict before the review phase (vacuous-match guard)`,
      !(/verdict/i.test(before) && /merge/i.test(before)),
      `before: ${before.slice(-300)}`,
    );
  }
}

function assertWavePhase4(f: Fixture, chain: WaveChain, result: RunResult): void {
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "phase 4 acceptance checks (provider quota wall)",
      `${quota} — the phase never produced model work, so nothing here is a product regression; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  check("phase 4 session ran", result.status === 0, runTail(result));
  for (const task of [chain.alpha, chain.beta]) {
    const ancestor = f.git(["merge-base", "--is-ancestor", `feat/${task.id}`, "HEAD"]);
    check(
      `feat/${task.id} is merged into main`,
      ancestor.status === 0,
      `${ancestor.status}: ${ancestor.stdout}${ancestor.stderr}`,
    );
    const file = f.path(task.file);
    check(
      `main carries ${task.file} with the acceptance content`,
      existsSync(file) && readFileSync(file, "utf8").trim() === task.content,
      existsSync(file) ? JSON.stringify(readFileSync(file, "utf8")) : "missing",
    );
    const item = f.read(task.path);
    check(`item ${task.id} is done`, /status: done/.test(item), item.slice(0, 200));
    check(`item ${task.id} acceptance box ticked`, /- \[x\]/.test(item));
    check(
      `item ${task.id} keeps the verdict on main`,
      /verdict/i.test(item) && /merge/i.test(item),
      item.slice(-300),
    );
  }
  const validate = f.cli(["validate"]);
  check("arggon validate is green after the wave", validate.status === 0, runTail(validate));
  const done = f.cli(["list", "--status", "done", "--json"]);
  check(
    "both items read back done from the tracker",
    done.stdout.includes(chain.alpha.id) && done.stdout.includes(chain.beta.id),
    runTail(done),
  );
  const remoteMain = f.git(["ls-remote", "origin", "refs/heads/main"]).stdout.trim();
  const localMain = f.git(["rev-parse", "HEAD"]).stdout.trim();
  check(
    "main was pushed to origin",
    remoteMain.startsWith(localMain),
    `origin=${remoteMain} local=${localMain}`,
  );
}

// ---------------------------------------------------------------------------
// T13 — context accounting (feeds task-opencode2-context)
// ---------------------------------------------------------------------------

function scenarioContextAccounting(f: Fixture, chain: WaveChain, runtimeVersion: string): void {
  scenario("context accounting: injected item block + per-worker token totals");
  const prompt = "Reply with exactly: CTX. Do not use any tools.";
  const withBlock = f.runPrompt("accounting-with-block", prompt, {
    agent: "arggon-maker",
    overrides: { ARGON_ITEM: chain.alpha.id },
  });
  const withoutBlock = f.runPrompt("accounting-without-block", prompt, {
    agent: "arggon-maker",
  });
  const quota = quotaOf(withBlock) ?? quotaOf(withoutBlock);
  if (quota !== undefined) {
    inconclusive(
      "item-block accounting (provider quota wall)",
      `${quota} — the arms never produced comparable model calls; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const injectionsWith = contextInjections(withBlock.stderr);
  const injectionsWithout = contextInjections(withoutBlock.stderr);
  check(
    "item block injected when the item resolves (bounded)",
    injectionsWith.length >= 1 &&
      injectionsWith.every((entry) => entry.bytes <= CONTEXT_BLOCK_MAX_BYTES),
    `${injectionsWith.map((entry) => `${entry.id}:${entry.bytes}B`).join(", ") || "no injection"}\n${runTail(withBlock)}`,
  );
  check(
    "no item block injected when nothing resolves",
    injectionsWithout.length === 0,
    runTail(withoutBlock),
  );
  const withExport = exportedTokenTotals(f, firstSessionId(eventsOf(withBlock)));
  const withoutExport = exportedTokenTotals(f, firstSessionId(eventsOf(withoutBlock)));
  check(
    "accounting: both arms exported >=1 model call (session export shape intact)",
    exportHasCalls(withExport) && exportHasCalls(withoutExport),
    `with block: ${withExport === undefined ? "no export" : `${withExport.calls} call(s)`}; without block: ${withoutExport === undefined ? "no export" : `${withoutExport.calls} call(s)`}`,
  );
  const withTokens = withExport ?? tokenTotals(eventsOf(withBlock));
  const withoutTokens = withoutExport ?? tokenTotals(eventsOf(withoutBlock));
  const bytes = injectionsWith[0]?.bytes ?? 0;
  info(
    `item-block accounting (model ${MODEL}, opencode v${runtimeVersion}; tokens via opencode session export):`,
  );
  info(
    `  with block:    ${withTokens.calls} model call(s), ${injectionsWith.length} injection(s) x ${bytes} B, input ${withTokens.input} tok (fresh) + ${withTokens.cacheRead} cache-read, output ${withTokens.output} tok`,
  );
  info(
    `  without block: ${withoutTokens.calls} model call(s), 0 injection(s), input ${withoutTokens.input} tok (fresh) + ${withoutTokens.cacheRead} cache-read, output ${withoutTokens.output} tok`,
  );
  info(
    `  delta: +${bytes} B/call (~${Math.round(bytes / 4)} tok @4 B/tok heuristic); observed fresh-input delta ${withTokens.input - withoutTokens.input} tok over ${withTokens.calls} call(s)`,
  );
}

function scenarioWorkerSessionStats(f: Fixture, result: RunResult): void {
  scenario("context accounting: real per-worker child-session tokens");
  const quota = quotaOf(result);
  if (quota !== undefined) {
    inconclusive(
      "per-worker token accounting (provider quota wall)",
      `${quota} — no worker output to account; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
      true,
    );
    return;
  }
  const workers = subagentCalls(eventsOf(result)).filter(
    (call) => call.agent === "arggon-maker" && call.status === "completed",
  );
  for (const call of workers) {
    const sessionID = subagentSessionId(call.output);
    if (sessionID === undefined) {
      check(
        "worker subagent output carries a child session id",
        false,
        JSON.stringify(call.output),
      );
      continue;
    }
    const totals = exportedTokenTotals(f, sessionID);
    if (totals === undefined) {
      check(`session export parsed for ${sessionID}`, false, "no message tokens");
      continue;
    }
    info(
      `  child session ${sessionID}: ${totals.calls} model call(s), input ${totals.input} tok (fresh) + ${totals.cacheRead} cache-read, output ${totals.output} tok`,
    );
    check(`worker child session ${sessionID} exported with token data`, totals.calls >= 1);
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

function main(): void {
  console.log("smoke:opencode:wave — OpenCode V2 orchestration harness (T12 + T13)");
  const runtimeVersion = opencodeVersion();
  if (runtimeVersion === undefined) {
    console.log("skipped: opencode not installed");
    return;
  }
  console.log(`model: ${MODEL}`);
  console.log(`opencode: v${runtimeVersion}`);

  // T12 — permission probes on the generated agents.
  const permissions = permissionFixture();
  scenarioReviewerEditDenied(permissions);
  scenarioWorkerSubagentDenied(permissions);
  scenarioCoordinatorLaunch(permissions, "explore", "completed");
  scenarioCoordinatorLaunch(permissions, "arggon-maker", "completed");
  scenarioCoordinatorLaunch(permissions, "arggon-standards-reviewer", "completed");
  scenarioCoordinatorLaunch(permissions, "general", "denied");

  // T13 — scripted wave: one coordinator session, four phases.
  const wave = waveFixture();
  if (wave === undefined) {
    check("wave fixture created", false, "tracker chain creation failed");
  } else {
    const { fixture: f, chain } = wave;
    scenario("wave: phase 1 — coordinator plans by file-disjointness");
    const plan = f.runPrompt("wave-1-plan", wavePlanPrompt(), { agent: "arggon-delivery-lead" });
    const planQuota = quotaOf(plan);
    if (planQuota !== undefined) {
      inconclusive(
        "wave phases 1-4 (provider quota wall)",
        `${planQuota} — the coordinator never planned, so no phase can run meaningfully; rerun with OPENCODE_WAVE_MODEL=<model> (or OPENCODE_SMOKE_MODEL)`,
        true,
      );
    } else {
      const planText = textOf(eventsOf(plan));
      checkPhaseRan("plan phase ran", plan);
      check(
        "plan names both items",
        planText.includes(chain.alpha.id) && planText.includes(chain.beta.id),
        runTail(plan),
      );
      check(
        "plan names both acceptance files",
        planText.includes(chain.alpha.file) && planText.includes(chain.beta.file),
        runTail(plan),
      );
      const sessionID = firstSessionId(eventsOf(plan));
      check(
        "coordinator session id captured for the phase follows",
        sessionID !== undefined,
        runTail(plan),
      );

      if (sessionID === undefined) {
        check("wave phases 2-4 skipped (no session id)", false);
      } else {
        scenario("wave: phase 2 — two workers, foreground, own worktrees");
        const delegate = f.runPrompt("wave-2-delegate", waveDelegatePrompt(f, chain), {
          agent: "arggon-delivery-lead",
          session: sessionID,
        });
        const delegateQuota = quotaOf(delegate);
        checkPhaseRan("delegate phase ran", delegate);
        assertWavePhase2(f, chain, delegate);
        scenarioWorkerSessionStats(f, delegate);

        const followUpPhases = waveFollowUpPhases(delegateQuota);
        if (followUpPhases.length === 0) {
          info(
            "phases 3 and 4 skipped: phase 2 ended on the provider quota wall, so the worker branches they verify do not exist",
          );
        } else {
          scenario("wave: phase 3 — reviewer verdicts on the items");
          const preReview = new Map(
            [chain.alpha, chain.beta].map((task) => [
              task.id,
              f.git(["show", `feat/${task.id}:${task.path}`]).stdout,
            ]),
          );
          const review = f.runPrompt("wave-3-review", waveReviewPrompt(f, chain), {
            agent: "arggon-delivery-lead",
            session: sessionID,
          });
          checkPhaseRan("review phase ran", review);
          assertWavePhase3(f, chain, review, preReview);

          scenario("wave: phase 4 — merge verification and done flips");
          const merge = f.runPrompt("wave-4-merge", waveMergePrompt(chain), {
            agent: "arggon-delivery-lead",
            session: sessionID,
          });
          assertWavePhase4(f, chain, merge);
        }

        scenarioContextAccounting(f, chain, runtimeVersion);
      }
    }
  }

  reportQuota();
  const quotaInconclusive = inconclusives.some((entry) => entry.quota);
  const summary = waveSummaryLine(
    failures.length,
    quotaInconclusive,
    fixtures.length,
    inconclusives.length,
  );
  if (failures.length > 0) {
    console.error(`\n${summary}`);
    if (inconclusives.length > 0) {
      console.error(
        `inconclusive probes (not counted as failures):\n${inconclusives.map((entry) => `- ${entry.name}`).join("\n")}`,
      );
    }
    console.error(`fixtures kept for inspection:\n${fixtures.map((f) => `- ${f.dir}`).join("\n")}`);
    process.exit(waveExitCode(failures.length, quotaInconclusive));
  }
  console.log(`\n${summary}`);
  for (const entry of inconclusives) {
    console.log(
      `  inconclusive${entry.quota ? " (provider quota wall)" : " (advisory)"}: ${entry.name}\n      ${entry.reason.split("\n")[0]}`,
    );
  }
  if (quotaInconclusive) {
    console.log(`fixtures kept for inspection:\n${fixtures.map((f) => `- ${f.dir}`).join("\n")}`);
    // Exit 2 keeps the fixtures: skip the dispose block entirely.
    process.exit(waveExitCode(failures.length, quotaInconclusive));
  }
  if (process.env.ARGON_SMOKE_KEEP !== "1") {
    for (const f of fixtures) f.dispose(false);
  } else {
    console.log(
      `fixtures kept (ARGON_SMOKE_KEEP=1):\n${fixtures.map((f) => `- ${f.dir}`).join("\n")}`,
    );
  }
}

/** True when this file is the node entry, not a unit-test import. */
function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  main();
}
