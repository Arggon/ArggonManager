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

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2));
  try {
    if (parsed.pin === true) return pin(parsed);
    if (parsed.preflight === true || parsed.block === true) {
      console.log(
        "smoke:opencode:ablation FAILED — the live modes need a served model; they belong to the pilot, run by the lead after this merges",
      );
      return 1;
    }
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
