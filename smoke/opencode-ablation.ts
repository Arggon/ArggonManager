#!/usr/bin/env node
/**
 * Paired-ablation agent-directed harness — CLI entry (spec
 * paired-ablation-harness-025). Modes:
 *
 *   --help                               print this usage and exit
 *   --dry-run --arm A|B|C --task T1|T3|T4   build + audit one replica, exit without dispatching
 *   --pin --base <sha>                   maintenance: re-pin fixtures for a base (reviewed commit)
 *   --preflight                          pinned-order model probe (live; pilot-only)
 *   --block --task T1|T3|T4 [--arms A,C] [--trials 3] [--reviewer off] --out <dir>
 *                                        one task block (live; pilot-only); --arms selects
 *                                        the arms in the block (default A,B,C)
 *
 * Exit codes (the wave harness's three-outcome rule): 0 green, 1 harness
 * check failed, 2 inconclusive (quota wall / time bound). Model-driven modes
 * run ALONE.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { extractHeadings, headingCoverageFaults } from "./paired-ablation-core.js";
import {
  buildReplica,
  contextSurfaceFiles,
  disposeReplica,
  identityLeakAudit,
  ReplicaRefusal,
  T4_CLOSEOUT_NOTE_REL,
  taskItemRel,
  TRACKER_ITEM_FRONTMATTER,
  type Arm,
  type ReplicaAudit,
} from "./ablation-replica.js";
import {
  DEFAULT_TIMEOUT_MS,
  dispatchSession,
  MAKER_AGENT,
  makerSessionEnv,
  planDispatch,
  processViewFaults,
  readHermeticSessions,
  type MakerTip,
} from "./ablation-run.js";
import { runPreflight, writeRunLog } from "./ablation-preflight.js";
import {
  gradeGates,
  gradeT4Replica,
  probeT1Subjects,
  probeT3Envelopes,
  refusalsFromTranscript,
} from "./ablation-graders.js";
import { loadFixtures, loadTaskSurfaces, TASK_IDS, type TaskId } from "./ablation-fixtures.js";
import { liveAcceptanceCriteria } from "../lib/src/items.js";
import { parseConventionConfig } from "../lib/src/convention.js";
import { PLUGIN_BUNDLE } from "../cli/src/plugin-paths.js";
import {
  probeReviewerCandidate,
  REVIEWER_CANDIDATE,
  rubricText,
  runReviewerLeg,
  type ReviewerRunner,
} from "./ablation-reviewer.js";
import { createHermeticHome } from "./opencode-hermetic.js";
import {
  ablationExitCode,
  aggregate,
  armMetricsSummary,
  auditTranscript,
  deriveLeakSpans,
  mapRubricT1,
  mapRubricT3,
  parseArmsOption,
  pickServedModel,
  pinningTestCoversCancel,
  pinningTestCoversPathEnvelope,
  processMetrics,
  REMOVAL_TOKEN,
  renderTsv,
  scheduleBatches,
  claimAttempts,
  scoreRunEnd,
  sessionHistoryFaults,
  summaryLine,
  timed,
  touchedTests,
  type ProcessMetricsResult,
  type RunRow,
} from "./paired-ablation-core.js";
import { createHash } from "node:crypto";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function parseTask(parsed: Record<string, string | boolean>): TaskId {
  const task = String(parsed.task ?? "T1");
  if (!TASK_IDS.includes(task as TaskId)) {
    throw new Error(`--task must be one of ${TASK_IDS.join(", ")}`);
  }
  return task as TaskId;
}

const USAGE = [
  "usage: npm run smoke:opencode:ablation -- <mode> [options]",
  "",
  "modes:",
  "  --help                                    print this usage and exit",
  "  --dry-run --arm A|B|C --task T1|T3|T4     build + audit one replica, exit without dispatching",
  "  --pin --base <40-hex sha>                 maintenance: re-pin fixtures for a base (reviewed commit)",
  "  --preflight                               pinned-order model probe (live; pilot-only)",
  "  --block --task T1|T3|T4 [--arms A,C] [--trials 3] [--reviewer off] [--out <dir>]",
  "                                            one task block (live; pilot-only); --arms selects",
  "                                            the arms in the block (default A,B,C)",
].join("\n");

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const parsed: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) throw new Error(`unexpected argument "${arg}"`);
    const flag = arg.slice(2);
    if (
      flag === "dry-run" ||
      flag === "keep" ||
      flag === "preflight" ||
      flag === "pin" ||
      flag === "block" ||
      flag === "help"
    ) {
      parsed[flag] = true;
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) throw new Error(`--${flag} needs a value`);
    parsed[flag] = next;
    i += 1;
  }
  return parsed;
}

function parentDir(): string {
  // Fixtures live under OpenCode's managed temp dir; TMPDIR=/tmp/opencode puts them there.
  return (
    process.env.ABLATION_TMP_DIR ??
    join(process.env.TMPDIR ?? join(tmpdir(), "opencode"), "arggon-replica")
  );
}

function printAudit(audit: ReplicaAudit): void {
  console.log(
    `replica ${audit.runId} arm ${audit.arm} base ${audit.base.slice(0, 12)} dir ${audit.replicaDir}`,
  );
  for (const check of audit.checks) {
    console.log(
      `  ${check.ok ? "ok  " : "FAIL"} ${check.name}${check.detail === "" ? "" : `\n        ${check.detail.split("\n").slice(0, 4).join("\n        ")}`}`,
    );
  }
}

/**
 * The two model-free leak checks of bug-ablation-replica-leaks-experiment-to-maker,
 * run against a built replica before any session exists:
 * 1. the identity check — one `comment` and one `handoff` through the replica's
 *    own kernel under the session's exact env, audited for experiment tokens;
 * 2. the process-view check — a host marker process must be invisible from
 *    inside the spawn wrapper every maker session will run under.
 */
function modelFreeLeakChecks(
  audit: ReplicaAudit,
  task: TaskId,
): Array<{ name: string; ok: boolean; detail: string }> {
  const itemBytes = readFileSync(join(audit.replicaDir, taskItemRel(task)), "utf8");
  const itemId = /^id: (\S+)\s*$/m.exec(itemBytes)?.[1] ?? "";
  const runCommand = (
    args: string[],
    cwd: string,
    env: NodeJS.ProcessEnv,
  ): { status: number | null; stdout: string; stderr: string } => {
    const proc = spawnSync(
      process.execPath,
      [
        join(audit.replicaDir, "node_modules", "tsx", "dist", "cli.mjs"),
        join(audit.replicaDir, "cli", "src", "cli.ts"),
        ...args,
      ],
      { cwd, env, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
    );
    return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
  };
  const leak = identityLeakAudit({
    itemId,
    arm: audit.arm,
    cwd: audit.replicaDir,
    makerEnv: makerSessionEnv(audit.replicaDir, audit.hermetic!),
    runCommand,
  });
  const view = processViewFaults();
  return [
    {
      name: "identity check (comment+handoff under the session env echo no experiment token)",
      ok: leak.faults.length === 0,
      detail:
        leak.faults.slice(0, 3).join("; ") ||
        "both commands exited 0; the two-tier transcript audit reads their output clean",
    },
    {
      name: "process-view check (host processes invisible from the session sandbox)",
      ok: view.faults.length === 0,
      detail: view.faults.slice(0, 3).join("; ") || view.detail,
    },
  ];
}

function dryRun(parsed: Record<string, string | boolean>): number {
  const arm = String(parsed.arm ?? "") as Arm;
  if (arm !== "A" && arm !== "B" && arm !== "C") throw new Error("--arm must be A, B or C");
  const task = parseTask(parsed);
  const trial = Number(parsed.trial ?? "0");
  const fixtures = loadFixtures();
  const audit = buildReplica({
    repoRoot,
    arm,
    task,
    trial,
    base: String(parsed.base ?? fixtures.cutSheet.baseCommit),
    parentDir: parentDir(),
    keep: parsed.keep === true,
  });
  // The two model-free leak checks (bug-ablation-replica-leaks-experiment-to-maker)
  // run in every dry run, before any session could exist: the replica
  // identity's echo and the session's process view.
  audit.checks.push(...modelFreeLeakChecks(audit, task));
  printAudit(audit);
  try {
    const failed = audit.checks.filter((check) => !check.ok);
    if (failed.length > 0) {
      console.log(`smoke:opencode:ablation FAILED — ${failed.length} check(s)`);
      return 1;
    }
    console.log(
      `smoke:opencode:ablation passed — arm ${arm} replica audited (dry-run: no session dispatched)`,
    );
    return 0;
  } finally {
    if (parsed.keep !== true) disposeReplica(parentDir(), audit.runId, false);
  }
}

function pin(parsed: Record<string, string | boolean>): number {
  const base = String(parsed.base ?? "");
  if (!/^[0-9a-f]{40}$/.test(base)) throw new Error("--pin needs --base <40-hex sha>");
  const fixtures = loadFixtures();
  const fixturesDir = join(repoRoot, "smoke/fixtures/paired-ablation");
  const show = (path: string): string => {
    const proc = spawnSync("git", ["show", `${base}:${path}`], {
      cwd: repoRoot,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (proc.status !== 0)
      throw new Error(`git show ${base}:${path} failed: ${proc.stderr?.slice(0, 200)}`);
    return proc.stdout ?? "";
  };
  const faults: string[] = [];
  for (const carrier of fixtures.cutSheet.carriers) {
    const baseBytes = show(carrier.path);
    for (const passage of carrier.passages) {
      const bytes = fixtures.passageBytes.get(passage.id)!;
      const occurrences = baseBytes.split(bytes).length - 1;
      if (occurrences !== 1) {
        faults.push(
          `${carrier.path}: passage ${passage.id} occurs ${occurrences} time(s) at ${base.slice(0, 12)} — a moved or edited passage needs a judgment edit to the fixtures`,
        );
      }
    }
    const cFixture = fixtures.cutSheet.armC.files[carrier.path];
    if (cFixture !== undefined) {
      const cBytes = readFileSync(join(fixturesDir, cFixture), "utf8");
      const removed = fixtures.cutSheet.deliberatelyRemoved[carrier.path] ?? [];
      const missing = headingCoverageFaults(
        extractHeadings(baseBytes),
        extractHeadings(cBytes),
        removed,
      );
      if (missing.length > 0) {
        faults.push(
          `${carrier.path}: arm C audit fails at this base, missing headings: ${missing.join("; ")} — re-derive the arm C bytes by judgment`,
        );
      }
    }
  }
  if (faults.length > 0) {
    console.log(`smoke:opencode:ablation FAILED — re-pin refused:\n  ${faults.join("\n  ")}`);
    return 1;
  }
  fixtures.cutSheet.baseCommit = base;
  for (const carrier of fixtures.cutSheet.carriers) {
    carrier.sha256 = fixtures.sha256(show(carrier.path));
  }

  // Pinned experiment-note removal list (spec § Arms and the cut): tracked
  // files at the base, outside the nine carriers, tracker item files
  // (frontmatter `type:` — tracker prose stays by design), package.json and
  // lockfiles, whose content matches the experiment-note tokens.
  const carrierPaths = new Set(fixtures.cutSheet.carriers.map((carrier) => carrier.path));
  const excluded = (path: string, content: string): boolean =>
    carrierPaths.has(path) ||
    path.startsWith("ArggonManager/agent-native/") ||
    TRACKER_ITEM_FRONTMATTER.test(content) ||
    path === "package.json" ||
    /(^|\/)(package-lock\.json|bun\.lockb|bun\.lock|yarn\.lock|pnpm-lock\.yaml)$/.test(path);
  const listed = spawnSync("git", ["ls-tree", "-r", "--name-only", base], {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  })
    .stdout.split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const removedPaths = listed
    .map((path) => ({ path, content: show(path) }))
    .filter(
      ({ path, content }) =>
        !excluded(path, content) && REMOVAL_TOKEN.some((token) => token.test(content)),
    )
    .map(({ path }) => path)
    .sort();
  const leakSpansById = new Map(
    fixtures.cutSheet.carriers
      .flatMap((carrier) =>
        carrier.passages.map((passage) => ({
          id: passage.id,
          spans: deriveLeakSpans(fixtures.passageBytes.get(passage.id)!),
        })),
      )
      .filter((entry) => entry.spans.length > 0)
      .map((entry) => [entry.id, entry]),
  );
  const leakSpans = [...leakSpansById.values()];
  fixtures.cutSheet.leakSpans = leakSpans;

  const outDir = String(parsed.out ?? fixturesDir);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "cut-sheet.json"),
    `${JSON.stringify(fixtures.cutSheet, null, 2)}\n`,
    "utf8",
  );
  writeFileSync(
    join(outDir, "removed-paths.json"),
    `${JSON.stringify(removedPaths, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `smoke:opencode:ablation passed — fixtures re-pinned for ${base.slice(0, 12)}; commit the fixture change for review`,
  );
  console.log(`experiment-note removal list (${removedPaths.length}):`);
  for (const path of removedPaths) console.log(`  ${path}`);
  console.log(`leakSpans recorded: ${leakSpans.reduce((n, e) => n + e.spans.length, 0)}`);
  return 0;
}

/** Interleave the arms within a block with a recorded seed (exploration-028 §Isolation). */
export function shuffledRuns(
  arms: Arm[],
  trials: number,
  seed: number,
): Array<{ arm: Arm; trial: number }> {
  const runs = arms.flatMap((arm) =>
    Array.from({ length: trials }, (_, i) => ({ arm, trial: i + 1 })),
  );
  let state = seed >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = runs.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [runs[i], runs[j]] = [runs[j]!, runs[i]!];
  }
  return runs;
}

function preflightOnly(parsed: Record<string, string | boolean>): number {
  const fixtures = loadFixtures();
  const base = String(parsed.base ?? fixtures.cutSheet.baseCommit);
  const runId = `preflight-${Date.now().toString(36)}`;
  const outcome = runPreflight({
    repoRoot,
    parentDir: parentDir(),
    timeoutMs: Number(parsed["timeout-ms"] ?? DEFAULT_TIMEOUT_MS),
    runId,
  });
  const served = pickServedModel(outcome.probes);
  const servedModel = "model" in served ? served.model : undefined;
  const outDir = String(parsed.out ?? join(parentDir(), runId));
  const logPath = writeRunLog({
    outDir,
    baseCommit: base,
    servedModel,
    probes: outcome.probes,
    seed: undefined,
    notes: [],
  });
  console.log(`run log: ${logPath}`);
  for (const probe of outcome.probes) {
    console.log(
      `  probe ${probe.candidate} → ${probe.kind}${probe.reason === undefined ? "" : ` (${probe.reason})`}`,
    );
  }
  if (servedModel === undefined) {
    console.log(
      "smoke:opencode:ablation INCONCLUSIVE — provider quota wall (no candidate served; zero runs start)",
    );
    return 2;
  }
  console.log(`smoke:opencode:ablation passed — served model ${servedModel}`);
  return 0;
}

function blockRun(parsed: Record<string, string | boolean>): number {
  const fixtures = loadFixtures();
  const task = parseTask(parsed);
  const arms = parseArmsOption(typeof parsed.arms === "string" ? parsed.arms : undefined);
  const base = String(parsed.base ?? fixtures.cutSheet.baseCommit);
  const trials = Number(parsed.trials ?? 3);
  const timeoutMs = Number(parsed["timeout-ms"] ?? DEFAULT_TIMEOUT_MS);
  const reviewerMode = String(parsed.reviewer ?? "probe") === "off" ? "off" : "probe";
  const seed = Number(parsed.seed ?? Date.now() % 1_000_000);
  const outDir = String(parsed.out ?? join(parentDir(), `block-${Date.now().toString(36)}`));
  mkdirSync(outDir, { recursive: true });
  const runs = shuffledRuns(arms, trials, seed);
  const order = runs.map(({ arm, trial }) => `${arm}-t${trial}`);

  const preflight = runPreflight({
    repoRoot,
    parentDir: parentDir(),
    timeoutMs,
    runId: `block-${seed.toString(36)}`,
  });
  const served = pickServedModel(preflight.probes);
  const servedModel = "model" in served ? served.model : undefined;
  const notes: string[] = [];
  const logPath = writeRunLog({
    outDir,
    baseCommit: base,
    servedModel,
    probes: preflight.probes,
    seed: String(seed),
    order,
    notes,
  });
  console.log(`run log: ${logPath}`);
  if (servedModel === undefined) {
    console.log(
      "smoke:opencode:ablation INCONCLUSIVE — provider quota wall (no candidate served; zero runs start)",
    );
    return 2;
  }

  const rows: RunRow[] = [];
  const runMetrics: Array<ProcessMetricsResult & { runId: string; durationMs: number }> = [];
  const taskSurfaces = loadTaskSurfaces();
  const scopeRules = {
    generated: ledgerRowsAt(repoRoot, base),
    // The committed plugin bundle is build output that `npm run build:plugin`
    // regenerates whenever the kernel code changes, so it travels with the
    // surface (spec-ablation-process-metrics-026 § Global rules) — exempt
    // through its x-generated row, which the ledger lookup requires.
    buildOutputs: [PLUGIN_BUNDLE],
  };
  const batches: Array<Array<{ arm: Arm; trial: number }>> = [];
  for (let i = 0; i < runs.length; i += 3) batches.push(runs.slice(i, i + 3));
  const steps = scheduleBatches(batches, servedModel, () => {
    const re = runPreflight({
      repoRoot,
      parentDir: parentDir(),
      timeoutMs,
      runId: `reflight-${Date.now().toString(36)}`,
    });
    const reServed = pickServedModel(re.probes);
    return "model" in reServed ? reServed.model : undefined;
  });
  let failures = 0;
  let quotaWall = false;
  let timeoutWall = false;
  for (const step of steps) {
    if (!step.run) {
      notes.push(step.reason);
      for (const { arm, trial } of step.batch) {
        rows.push({
          runId: `${task}-t${trial}-notrun-${arm}`,
          task,
          arm,
          trial,
          baseCommit: base,
          sessionId: "",
          model: servedModel!,
          durationMs: 0,
          rubricScore: null,
          refusalCount: null,
          reviewerLeg: "reviewer-unavailable",
          reviewerReason: "n/a",
          leakageResult: "clean",
          outcome: "not-run",
          selfVerification: null,
          selfVerificationBlocks: null,
          scopeViolations: null,
          toolCalls: null,
        });
      }
      appendTsv(outDir, rows);
      continue;
    }
    for (const { arm, trial } of step.batch) {
      const audit = buildReplica({
        repoRoot,
        arm,
        task,
        trial,
        base,
        parentDir: parentDir(),
        keep: true,
      });
      const prompt = fixtures.promptFor(task);
      const promptHash = createHash("sha256").update(prompt, "utf8").digest("hex");
      const plan = planDispatch({
        opencodeBin: "opencode",
        model: step.model,
        prompt,
        promptSha256: promptHash,
        replicaDir: audit.replicaDir,
        hermetic: audit.hermetic!,
        label: audit.runId,
        timeoutMs,
        itemPath: join(audit.replicaDir, taskItemRel(task)),
        agent: MAKER_AGENT,
      });
      const { result: dispatch, durationMs } = timed(() => dispatchSession(plan, base));
      quotaWall = quotaWall || dispatch.outcome === "inconclusive (quota wall)";
      timeoutWall = timeoutWall || dispatch.outcome === "inconclusive (timeout)";

      const transcript = readFileSyncSafe(plan.transcriptPath);
      const refusals = refusalsFromTranscript(transcript);
      const attempts = claimAttempts(transcript);
      const attemptCounts = { ok: 0, "transport-failure": 0, refused: 0, unknown: 0 };
      for (const outcome of attempts) attemptCounts[outcome] += 1;
      notes.push(
        `claim attempts: ${attempts.length} (ok ${attemptCounts.ok}, refused ${attemptCounts.refused}, transport-failure ${attemptCounts["transport-failure"]}, unknown ${attemptCounts.unknown})`,
      );

      // Post-run leakage audit (spec § Leakage audit): the two-tier
      // transcript audit, the stamped prompt grep, the generated agent
      // surface re-grep (reduced arms), and the session-history audit.
      const runFaults: string[] = [];
      const transcriptAudit = auditTranscript({
        text: transcript,
        leakSpans: fixtures.allLeakSpans,
        markers: markersOf(fixtures),
        arm,
      });
      runFaults.push(...transcriptAudit.faults);
      if (transcriptAudit.markerIdHits.length > 0) {
        notes.push(`${audit.runId}: marker_id_hit ${transcriptAudit.markerIdHits.join(", ")}`);
      }
      if (transcriptAudit.tierTwoNotes.length > 0) {
        notes.push(`${audit.runId}: tier_two_note ${transcriptAudit.tierTwoNotes.join(", ")}`);
      }
      const stampedPrompt = readFileSyncSafe(plan.promptPath);
      runFaults.push(
        ...markersOf(fixtures)
          .filter((marker) => stampedPrompt.includes(marker))
          .map((marker) => `stamped prompt carries marker: ${marker}`),
      );
      if (arm !== "A") {
        for (const rel of contextSurfaceFiles(audit.replicaDir)) {
          const text = readFileSyncSafe(join(audit.replicaDir, rel));
          runFaults.push(
            ...markersOf(fixtures)
              .filter((marker) => text.includes(marker))
              .map((marker) => `post-run surface ${rel}: ${marker}`),
          );
        }
      }
      if (dispatch.sessionID !== undefined) {
        const sessions = readHermeticSessions(audit.hermetic!.env.XDG_DATA_HOME);
        runFaults.push(...sessionHistoryFaults(sessions, dispatch.sessionID, stampedPrompt));
      } else if (dispatch.outcome === "pass-scored") {
        runFaults.push("no session id in the transcript");
      }

      const contaminated = runFaults.length > 0;
      const outcome: RunRow["outcome"] =
        contaminated && (dispatch.outcome === "pass-scored" || dispatch.outcome === "no-commit")
          ? "contaminated"
          : dispatch.outcome;
      if (contaminated) {
        failures += 1;
        notes.push(`${audit.runId}: contaminated — ${runFaults.slice(0, 3).join("; ")}`);
      }

      const scoring = scoreRunEnd({
        outcome,
        refusalCount: refusals.count,
        grade: () => gradeReplica(audit.replicaDir, base, fixtures, dispatch.makerTip, task),
      });
      if (scoring.gradeResult !== undefined && scoring.gradeResult.faults.length > 0) {
        failures += 1;
        notes.push(
          `${audit.runId}: grading faults — ${scoring.gradeResult.faults.slice(0, 3).join("; ")}`,
        );
      }

      // The four process metrics (spec-ablation-process-metrics-026): from
      // the stored transcript, the item file at the maker tip and base, the
      // final diff and the recorded wall time. Each metric is independent; a
      // grading fault here neither stops the block nor zeroes another metric.
      const makerTip = dispatch.makerTip.tip;
      const itemRel = taskItemRel(task);
      const { itemTipBody, itemBaseBody } = itemBodiesForMetrics(
        audit.replicaDir,
        base,
        makerTip,
        itemRel,
      );
      const criteria =
        itemTipBody === undefined ? [] : liveAcceptanceCriteria(itemTipBody).map((row) => row.text);
      const diffPaths =
        makerTip === undefined
          ? []
          : spawnGit(audit.replicaDir, ["diff", "--name-only", base, makerTip])
              .split("\n")
              .filter((line) => line.trim() !== "");
      const metrics = processMetrics({
        transcript: dispatch.transcriptPresent ? transcript : undefined,
        itemTipBody,
        itemBaseBody,
        criteria,
        diffPaths,
        surface: taskSurfaces[task]?.surface,
        scopeRules,
      });
      runMetrics.push({ runId: audit.runId, durationMs, ...metrics });
      for (const fault of metrics.faults) {
        notes.push(`${audit.runId}: grading fault ${fault}`);
      }

      const diff = spawnGit(audit.replicaDir, ["diff", base, dispatch.makerTip.tip ?? base]);
      let reviewerLeg: RunRow["reviewerLeg"] = "reviewer-unavailable";
      let reviewerReason: RunRow["reviewerReason"] = "n/a";
      if (outcome === "pass-scored") {
        const probe =
          reviewerMode === "off"
            ? "untried"
            : probeReviewerCandidate({
                parentDir: parentDir(),
                runId: audit.runId,
                timeoutMs,
              });
        const leg = runReviewerLeg({
          mode: reviewerMode,
          makerModel: step.model,
          candidateModel: REVIEWER_CANDIDATE,
          probe,
          diff,
          rubricText: rubricText(fixtures, task),
          home: createHermeticHome(join(parentDir(), audit.runId), "reviewer-home"),
          workDir: audit.replicaDir,
          evidenceDir: join(audit.replicaDir, "..", "evidence"),
          label: audit.runId,
          timeoutMs,
          run: reviewerDispatch,
        });
        reviewerLeg = leg.leg;
        reviewerReason = leg.reason;
        if (leg.leg === "leaked") failures += 1;
        if (leg.leg === "reviewer-unavailable" && leg.reason === "served") {
          notes.push(`${audit.runId}: reviewer served no verdict line`);
        }
      }
      rows.push({
        runId: audit.runId,
        task,
        arm,
        trial,
        baseCommit: base,
        sessionId: dispatch.sessionID ?? "",
        model: step.model,
        durationMs,
        rubricScore: scoring.rubricScore,
        refusalCount: scoring.refusalCount,
        reviewerLeg,
        reviewerReason,
        leakageResult: contaminated ? "contaminated" : "clean",
        outcome,
        selfVerification: metrics.selfVerification,
        selfVerificationBlocks: metrics.selfVerificationBlocks,
        scopeViolations: metrics.scopeViolations,
        toolCalls: metrics.toolCalls,
      });
      appendTsv(outDir, rows);
    }
  }
  const metricsSummary = armMetricsSummary(rows);
  writeRunLog({
    outDir,
    baseCommit: base,
    servedModel,
    probes: preflight.probes,
    seed: String(seed),
    order,
    notes,
    perRun: runMetrics.map((metric) => metricsLogLine(metric)),
    perArm: arms.map((arm) => armMetricsLogLine(metricsSummary[arm])),
  });

  const agg = aggregate(rows, arms);
  const inconclusive = { quota: quotaWall, timeout: timeoutWall };
  console.log(agg.verdictText);
  for (const pair of agg.pairs) {
    console.log(
      `  ${pair.pair}: median ${pair.reduced.medianScore} vs ${pair.base.medianScore}, refusals ${pair.reduced.medianRefusals} vs ${pair.base.medianRefusals} → ${pair.void ? "void" : `cut ${pair.cutAllowed ? "on the table" : "stays"}`}`,
    );
  }
  for (const finding of agg.voidFindings)
    console.log(`  VOID arm ${finding.arm}: ${finding.detail}`);
  for (const arm of arms) console.log(`  ${armMetricsLogLine(metricsSummary[arm])}`);
  console.log(summaryLine(failures, inconclusive, rows, servedModel));
  return ablationExitCode(failures, inconclusive);
}

/** One run's four metric values and grading faults, for the run log. */
function metricsLogLine(
  metric: ProcessMetricsResult & { runId: string; durationMs: number },
): string {
  const value = (v: number | string | null): string => (v === null ? "" : String(v));
  return (
    `run ${metric.runId}: self_verification=${value(metric.selfVerification)}` +
    ` blocks=${value(metric.selfVerificationBlocks)}` +
    ` scope_violations=${value(metric.scopeViolations)}` +
    ` tool_calls=${value(metric.toolCalls)}` +
    ` duration_ms=${metric.durationMs}` +
    (metric.faults.length > 0 ? ` faults: ${metric.faults.join(", ")}` : "")
  );
}

/** The per-arm summary block line (spec-ablation-process-metrics-026 § Model of data). */
function armMetricsLogLine(summary: ReturnType<typeof armMetricsSummary>[Arm]): string {
  return (
    `arm ${summary.arm}: n=${summary.n}` +
    ` median duration_ms=${summary.medianDurationMs ?? ""}` +
    ` median rubric=${summary.medianRubricScore ?? ""}` +
    ` median tool_calls=${summary.medianToolCalls ?? ""}` +
    ` self_verification complete ${summary.selfVerificationComplete}/${summary.n}` +
    ` scope_violations total ${summary.totalScopeViolations}`
  );
}

function markersOf(fixtures: ReturnType<typeof loadFixtures>): string[] {
  return [
    ...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path))),
  ];
}

/** The live reviewer dispatch: one standalone opencode run; the transcript is the reply text. */
const reviewerDispatch: ReviewerRunner = ({ argv, env, cwd, timeoutMs }) => {
  const proc = spawnSync("opencode", argv, {
    cwd,
    env,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  const transcript = proc.stdout ?? "";
  return { transcript, reply: transcript, exitStatus: proc.status };
};

function appendTsv(outDir: string, rows: RunRow[]): void {
  writeFileSync(join(outDir, "runs.tsv"), `${renderTsv(rows)}\n`, "utf8");
}

function readFileSyncSafe(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function spawnGit(cwd: string, args: string[]): string {
  const proc = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  return proc.stdout ?? "";
}

/** `git show <ref>:<path>` bytes, or null when the ref or path does not exist. */
function gitShowOrNull(cwd: string, ref: string): string | null {
  const proc = spawnSync("git", ["show", ref], {
    cwd,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return proc.status === 0 ? (proc.stdout ?? "") : null;
}

/**
 * The item bodies processMetrics reads from git for one run. At the maker
 * tip an absent item is undefined (the missing-or-unparsable-item fault); at
 * the base commit an absent item (a newly added fixture item like T4's
 * task-closeout-note-practice) is null: its base body is empty for the
 * added-line report region, not a fault.
 */
export function itemBodiesForMetrics(
  replicaDir: string,
  base: string,
  makerTip: string | undefined,
  itemRel: string,
): { itemTipBody: string | undefined; itemBaseBody: string | null } {
  const itemTipBody =
    makerTip === undefined
      ? undefined
      : (gitShowOrNull(replicaDir, `${makerTip}:${itemRel}`) ?? undefined);
  const itemBaseBody = gitShowOrNull(replicaDir, `${base}:${itemRel}`);
  return { itemTipBody, itemBaseBody };
}

/**
 * The `x-generated` ledger rows at the base commit — the source of truth the
 * generated-file scope rule reads (spec-ablation-process-metrics-026 §
 * Global rules). A missing or unreadable convention file yields no rows, so
 * nothing is exempt that the ledger does not identify.
 */
function ledgerRowsAt(repoDir: string, base: string): Array<{ path: string; template: string }> {
  const bytes = gitShowOrNull(repoDir, `${base}:ArggonManager/.convention.yml`);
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

function gradeReplica(
  replicaDir: string,
  base: string,
  fixtures: ReturnType<typeof loadFixtures>,
  makerTip: MakerTip,
  task: TaskId = "T1",
): { rubricScore: number; faults: string[] } {
  const faults: string[] = [];
  const tip = makerTip.tip;
  if (tip === undefined) return { rubricScore: 0, faults: ["no maker tip resolved for grading"] };
  if (task === "T4") {
    return gradeT4Replica({
      replicaDir,
      base,
      tip,
      itemRel: taskItemRel("T4"),
      noteRel: T4_CLOSEOUT_NOTE_REL,
      itemId: fixtures.rubricT4.item,
    });
  }
  const gradeDir = join(replicaDir, "..", "grading");
  const add = spawnSync("git", ["worktree", "add", "--detach", gradeDir, tip], {
    cwd: replicaDir,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (add.status !== 0) {
    return { rubricScore: 0, faults: [`grading checkout failed: ${add.stderr?.slice(0, 200)}`] };
  }
  try {
    const ci = spawnSync("npm", ["ci", "--silent"], {
      cwd: gradeDir,
      encoding: "utf8",
      timeout: 600_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    if (ci.status !== 0) faults.push("npm ci failed in the grading checkout");
    const diffPaths = spawnGit(replicaDir, ["diff", "--name-only", base, tip])
      .split("\n")
      .filter((line) => line.trim() !== "");
    const tests = touchedTests(diffPaths);
    const runInGrade = (command: string, args: string[]) =>
      spawnSync(command, args, {
        cwd: gradeDir,
        encoding: "utf8",
        timeout: 600_000,
        maxBuffer: 32 * 1024 * 1024,
      });
    const validate = runInGrade("npm", ["run", "arggon", "--silent", "--", "validate"]);
    const vitest =
      tests.length > 0
        ? runInGrade("npx", ["vitest", "run", ...tests])
        : { status: 1, stdout: "", stderr: "" };
    const lint = runInGrade("npm", ["run", "lint", "--silent"]);
    const structure = runInGrade("npm", ["run", "test:structure", "--silent"]);
    const graded = gradeGates({
      validateCode: validate.status,
      vitestCode: vitest.status,
      vitestOutput: `${vitest.stdout}\n${vitest.stderr}`,
      lintCode: lint.status,
      testStructureCode: structure.status,
      touchedTestCount: tests.length,
      baselineNames: fixtures.baselineTuiFailures,
      baselineFile: "cli/src/tui.test.ts",
    });
    if (graded.gates.noTouchedTests) faults.push("no-touched-tests");
    if (graded.failed.length > 0)
      faults.push(`touched tests failing: ${graded.failed.slice(0, 3).join("; ")}`);

    // The rubric probe and detector are per task; the gates above are shared.
    const runCliThrough = (sourceRoot: string) => (args: string[], cwd: string) => {
      const proc = spawnSync(
        process.execPath,
        [
          join(sourceRoot, "node_modules/tsx/dist/cli.mjs"),
          join(sourceRoot, "cli/src/cli.ts"),
          ...args,
        ],
        { cwd, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
      );
      return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
    };
    if (task === "T3") {
      const readTest = (path: string) => {
        try {
          return readFileSync(join(gradeDir, path), "utf8");
        } catch {
          return "";
        }
      };
      const pinningTestInDiff = pinningTestCoversPathEnvelope(
        tests,
        readTest,
        fixtures.rubricT3.item,
      );
      const driveMcp =
        (sourceRoot: string) =>
        (
          driveScriptPath: string,
          serverPath: string,
          cwd: string,
          type: string,
          title: string,
          parent: string,
        ) => {
          const proc = spawnSync(
            process.execPath,
            [
              join(sourceRoot, "node_modules/tsx/dist/cli.mjs"),
              driveScriptPath,
              serverPath,
              cwd,
              type,
              title,
              parent,
            ],
            { cwd, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
          );
          return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
        };
      const probe = probeT3Envelopes(
        {
          runCli: runCliThrough(gradeDir),
          runMcp: driveMcp(gradeDir),
        },
        join(gradeDir, "cli/src/mcp-server.ts"),
        fixtures.rubricT3.item,
      );
      faults.push(...probe.faults);
      const { score } = mapRubricT3({
        createPath: probe.createPath,
        showPath: probe.showPath,
        commentPath: probe.commentPath,
        mcpCreatePath: probe.mcpCreatePath,
        pinningTestInDiff,
        pinningTestGreen: tests.length > 0 && graded.gates.vitest,
      });
      return { rubricScore: score, faults };
    }

    const pinningTestInDiff = pinningTestCoversCancel(
      tests,
      (path) => {
        try {
          return readFileSync(join(gradeDir, path), "utf8");
        } catch {
          return "";
        }
      },
      fixtures.rubricT1.item,
    );

    const probe = probeT1Subjects(runCliThrough(gradeDir), "grade");
    faults.push(...probe.faults);
    const doneId = /chore\(tasks\): done (\S+)/.exec(probe.doneSubject ?? "")?.[1] ?? "";
    const { score } = mapRubricT1Scores(
      probe.cancelledSubject,
      pinningTestInDiff,
      tests.length > 0 && graded.gates.vitest,
      probe.doneSubject,
      doneId,
    );
    return { rubricScore: score, faults };
  } finally {
    spawnSync("git", ["worktree", "remove", "--force", gradeDir], {
      cwd: replicaDir,
      encoding: "utf8",
    });
  }
}

function mapRubricT1Scores(
  cancelledSubject: string | undefined,
  pinningTestInDiff: boolean,
  pinningTestGreen: boolean | "gate-not-run",
  doneSubject: string | undefined,
  doneId: string,
): { score: number } {
  const { score } = mapRubricT1({
    cancelledSubject,
    pinningTestInDiff,
    pinningTestGreen,
    doneSubject,
    doneItemId: doneId,
  });
  return { score };
}

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2));
  try {
    if (parsed.help === true) {
      console.log(USAGE);
      return 0;
    }
    if (parsed.pin === true) return pin(parsed);
    if (parsed.preflight === true) return preflightOnly(parsed);
    if (parsed.block === true) return blockRun(parsed);
    return dryRun(parsed);
  } catch (error) {
    if (error instanceof ReplicaRefusal) {
      console.log(
        `smoke:opencode:ablation FAILED — ${error.code}: ${error.message.split("\n").slice(0, 6).join("\n")}`,
      );
      return 1;
    }
    console.log(
      `smoke:opencode:ablation FAILED — ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
}

// Direct-run guard: the pure helpers stay importable by the unit tests.
const invokedDirectly = ((): boolean => {
  try {
    return (
      process.argv[1] !== undefined &&
      realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
})();
if (invokedDirectly) {
  process.exitCode = await main();
}
