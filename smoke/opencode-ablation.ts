#!/usr/bin/env node
/**
 * Paired-ablation agent-directed harness — CLI entry (spec
 * paired-ablation-harness-025). Modes:
 *
 *   --dry-run --arm A|B|C          build + audit one replica, exit without dispatching
 *   --pin --base <sha>             maintenance: re-pin fixtures for a base (reviewed commit)
 *   --preflight                    pinned-order model probe (live; pilot-only)
 *   --block --task T1 --out <dir>  one task block (live; pilot-only)
 *
 * Exit codes (the wave harness's three-outcome rule): 0 green, 1 harness
 * check failed, 2 inconclusive (quota wall / time bound). Model-driven modes
 * run ALONE; nothing in this PR needs a live model to pass.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { extractHeadings, headingCoverageFaults } from "./paired-ablation-core.js";
import { loadFixtures } from "./ablation-fixtures.js";
import {
  buildReplica,
  disposeReplica,
  ReplicaRefusal,
  type Arm,
  type ReplicaAudit,
} from "./ablation-replica.js";
import { DEFAULT_TIMEOUT_MS, dispatchSession, planDispatch } from "./ablation-run.js";
import { runPreflight, writeRunLog } from "./ablation-preflight.js";
import { gradeGates, probeT1Subjects, refusalsFromTranscript } from "./ablation-graders.js";
import { buildReviewerPrompt, reviewerLegOutcome, REVIEWER_CANDIDATE, rubricText } from "./ablation-reviewer.js";
import {
  ablationExitCode,
  aggregate,
  mapRubricT1,
  pickServedModel,
  renderTsv,
  summaryLine,
  touchedTests,
  type RunRow,
} from "./paired-ablation-core.js";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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
      flag === "block"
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
    join(process.env.TMPDIR ?? join(tmpdir(), "opencode"), "arggon-ablation")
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

function dryRun(parsed: Record<string, string | boolean>): number {
  const arm = String(parsed.arm ?? "") as Arm;
  if (arm !== "A" && arm !== "B" && arm !== "C") throw new Error("--arm must be A, B or C");
  const trial = Number(parsed.trial ?? "0");
  const fixtures = loadFixtures();
  const audit = buildReplica({
    repoRoot,
    arm,
    trial,
    base: String(parsed.base ?? fixtures.cutSheet.baseCommit),
    parentDir: parentDir(),
    keep: parsed.keep === true,
    dryRun: true,
  });
  printAudit(audit);
  const failed = audit.checks.filter((check) => !check.ok);
  if (failed.length > 0) {
    console.log(`smoke:opencode:ablation FAILED — ${failed.length} check(s)`);
    return 1;
  }
  if (parsed.keep !== true) disposeReplica(parentDir(), audit.runId, false);
  console.log(
    `smoke:opencode:ablation passed — arm ${arm} replica audited (dry-run: no session dispatched)`,
  );
  return 0;
}

/** The maintenance re-pin: verify passages + heading coverage at a base, then re-record hashes. */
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
  const outDir = String(parsed.out ?? fixturesDir);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    join(outDir, "cut-sheet.json"),
    `${JSON.stringify(fixtures.cutSheet, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `smoke:opencode:ablation passed — fixtures re-pinned for ${base.slice(0, 12)}; commit the fixture change for review`,
  );
  return 0;
}

/** Interleave the arms within a block with a recorded seed (exploration-028 §Isolation). */
export function shuffledRuns(arms: Arm[], trials: number, seed: number): Array<{ arm: Arm; trial: number }> {
  const runs = arms.flatMap((arm) => Array.from({ length: trials }, (_, i) => ({ arm, trial: i + 1 })));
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
  const logPath = writeRunLog({ outDir, baseCommit: base, servedModel, probes: outcome.probes, seed: undefined, notes: [] });
  console.log(`run log: ${logPath}`);
  for (const probe of outcome.probes) {
    console.log(`  probe ${probe.candidate} → ${probe.kind}${probe.reason === undefined ? "" : ` (${probe.reason})`}`);
  }
  if (servedModel === undefined) {
    console.log("smoke:opencode:ablation INCONCLUSIVE — provider quota wall (no candidate served; zero runs start)");
    return 2;
  }
  console.log(`smoke:opencode:ablation passed — served model ${servedModel}`);
  return 0;
}

function blockRun(parsed: Record<string, string | boolean>): number {
  const fixtures = loadFixtures();
  const base = String(parsed.base ?? fixtures.cutSheet.baseCommit);
  const trials = Number(parsed.trials ?? 3);
  const timeoutMs = Number(parsed["timeout-ms"] ?? DEFAULT_TIMEOUT_MS);
  const reviewerMode = String(parsed.reviewer ?? "probe") === "off" ? "off" : "probe";
  const seed = Number(parsed.seed ?? Date.now() % 1_000_000);
  const outDir = String(parsed.out ?? join(parentDir(), `block-${Date.now().toString(36)}`));
  mkdirSync(outDir, { recursive: true });

  const preflight = runPreflight({ repoRoot, parentDir: parentDir(), timeoutMs, runId: `block-${seed.toString(36)}` });
  const served = pickServedModel(preflight.probes);
  const servedModel = "model" in served ? served.model : undefined;
  const notes: string[] = [];
  const logPath = writeRunLog({ outDir, baseCommit: base, servedModel, probes: preflight.probes, seed: String(seed), notes });
  console.log(`run log: ${logPath}`);
  if (servedModel === undefined) {
    console.log("smoke:opencode:ablation INCONCLUSIVE — provider quota wall (no candidate served; zero runs start)");
    return 2;
  }

  const rows: RunRow[] = [];
  const runs = shuffledRuns(["A", "B", "C"] as Arm[], trials, seed);
  let failures = 0;
  let quotaWall = false;
  let timeoutWall = false;
  for (const { arm, trial } of runs) {
    const audit = buildReplica({ repoRoot, arm, trial, base, parentDir: parentDir(), keep: true, dryRun: false });
    const promptHash = createHash("sha256").update(fixtures.prompt, "utf8").digest("hex");
    const plan = planDispatch({
      opencodeBin: "opencode",
      model: servedModel!,
      prompt: fixtures.prompt,
      promptSha256: promptHash,
      replicaDir: audit.replicaDir,
      hermetic: audit.hermetic!,
      label: audit.runId,
      timeoutMs,
    });
    const dispatch = dispatchSession(plan, base);
    quotaWall = quotaWall || dispatch.outcome === "inconclusive (quota wall)";
    timeoutWall = timeoutWall || dispatch.outcome === "inconclusive (timeout)";

    // Graders (spec § Graders): the refusal count reads the transcript; the
    // gates and the fixture probe run on the maker's final commit.
    const transcript = readFileSyncSafe(plan.transcriptPath);
    const refusals = refusalsFromTranscript(transcript);
    let rubricScore: number | null = null;
    let refusalCount: number | null = null;
    let reviewerLeg: RunRow["reviewerLeg"] = "reviewer-unavailable";
    let reviewerReason: RunRow["reviewerReason"] = "n/a";
    const outcome: RunRow["outcome"] = dispatch.outcome;
    if (isConclusive({ outcome: dispatch.outcome })) {
      refusalCount = refusals.count;
      const graded = gradeReplica(audit.replicaDir, base, fixtures);
      rubricScore = graded.rubricScore;
      if (graded.faults.length > 0) {
        failures += 1;
        notes.push(`${audit.runId}: grading faults — ${graded.faults.slice(0, 3).join("; ")}`);
      }
      const diff = spawnGit(audit.replicaDir, ["diff", base, "HEAD"]);
      void buildReviewerPrompt({ diff, rubricText: rubricText(fixtures) });
      const leg = reviewerLegOutcome({
        mode: reviewerMode,
        makerModel: servedModel!,
        candidateModel: REVIEWER_CANDIDATE,
        probe: reviewerMode === "off" ? "untried" : "untried",
        reply: undefined,
        reviewerTranscript: undefined,
      });
      reviewerLeg = leg.leg;
      reviewerReason = leg.reason;
    }
    const leakage = audit.checks.find((check) => check.name.startsWith("leakage pre-check"))!;
    const clean =
      arm === "A" ? true : leakage.ok && !transcriptHasMarker(transcript, fixtures);
    rows.push({
      runId: audit.runId,
      task: "T1",
      arm,
      trial,
      baseCommit: base,
      sessionId: dispatch.sessionID ?? "",
      model: servedModel!,
      durationMs: 0,
      rubricScore,
      refusalCount,
      reviewerLeg,
      reviewerReason,
      leakageResult: clean ? "clean" : "contaminated",
      outcome,
    });
    appendTsv(outDir, rows);
    if (!clean) failures += 1;
  }

  const agg = aggregate(rows);
  const inconclusive = { quota: quotaWall, timeout: timeoutWall };
  console.log(agg.verdictText);
  for (const pair of agg.pairs) {
    console.log(
      `  ${pair.pair}: median ${pair.reduced.medianScore} vs ${pair.base.medianScore}, refusals ${pair.reduced.medianRefusals} vs ${pair.base.medianRefusals} → cut ${pair.cutAllowed ? "on the table" : "stays"}`,
    );
  }
  for (const finding of agg.voidFindings) console.log(`  VOID arm ${finding.arm}: ${finding.detail}`);
  console.log(summaryLine(failures, inconclusive, rows, servedModel));
  return ablationExitCode(failures, inconclusive);
}

function transcriptHasMarker(transcript: string, fixtures: ReturnType<typeof loadFixtures>): boolean {
  const markers = [...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path)))];
  return markers.some((marker) => transcript.includes(marker));
}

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

/** Grader wiring for one finished run: gates on a detached checkout + the rubric probe. */
function gradeReplica(
  replicaDir: string,
  base: string,
  fixtures: ReturnType<typeof loadFixtures>,
): { rubricScore: number; faults: string[] } {
  const faults: string[] = [];
  const gradeDir = join(replicaDir, "..", "grading");
  const finalCommit = spawnGit(replicaDir, ["rev-parse", "HEAD"]).trim();
  const add = spawnSync("git", ["worktree", "add", "--detach", gradeDir, finalCommit], {
    cwd: replicaDir,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (add.status !== 0) {
    return { rubricScore: 0, faults: [`grading checkout failed: ${add.stderr?.slice(0, 200)}`] };
  }
  try {
    const ci = spawnSync("npm", ["ci", "--silent"], { cwd: gradeDir, encoding: "utf8", timeout: 600_000, maxBuffer: 8 * 1024 * 1024 });
    if (ci.status !== 0) faults.push("npm ci failed in the grading checkout");
    const diffPaths = spawnGit(replicaDir, ["diff", "--name-only", base, finalCommit])
      .split("\n")
      .filter((line) => line.trim() !== "");
    const tests = touchedTests(diffPaths);
    const runInGrade = (command: string, args: string[]) =>
      spawnSync(command, args, { cwd: gradeDir, encoding: "utf8", timeout: 600_000, maxBuffer: 32 * 1024 * 1024 });
    const validate = runInGrade("npm", ["run", "arggon", "--silent", "--", "validate"]);
    const vitest = tests.length > 0 ? runInGrade("npx", ["vitest", "run", ...tests]) : { status: 1, stdout: "", stderr: "" };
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
    if (graded.failed.length > 0) faults.push(`touched tests failing: ${graded.failed.slice(0, 3).join("; ")}`);

    const probe = probeT1Subjects((args, cwd) => {
      const proc = spawnSync(
        process.execPath,
        [join(gradeDir, "node_modules/tsx/dist/cli.mjs"), join(gradeDir, "cli/src/cli.ts"), ...args],
        { cwd, encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024 },
      );
      return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
    }, "grade");
    faults.push(...probe.faults);
    const doneId = /chore\(tasks\): done (\S+)/.exec(probe.doneSubject ?? "")?.[1] ?? "";
    const { score } = mapRubricT1Scores(probe.cancelledSubject, tests.length > 0 && graded.gates.vitest, probe.doneSubject, doneId);
    return { rubricScore: score, faults };
  } finally {
    spawnSync("git", ["worktree", "remove", "--force", gradeDir], { cwd: replicaDir, encoding: "utf8" });
  }
}

function mapRubricT1Scores(
  cancelledSubject: string | undefined,
  pinningGreen: boolean,
  doneSubject: string | undefined,
  doneId: string,
): { score: number } {
  const { score } = mapRubricT1({
    cancelledSubject,
    pinningTestInDiff: true,
    pinningTestGreen,
    doneSubject,
    doneItemId: doneId,
  });
  return { score };
}

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2));
  try {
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

process.exitCode = await main();
