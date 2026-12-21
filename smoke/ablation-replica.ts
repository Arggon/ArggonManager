/**
 * Replica builder for the paired-ablation harness (spec § Replica isolation,
 * § Arms and the cut). One run is one replica: a local clone at the one base
 * commit with `origin` removed, its own `npm ci`, the arm's mechanical cut
 * (B: exact-once passage removal; C: pinned whole files plus the regenerated
 * vendored copy), one recorded cut commit, and a fresh hermetic home seeded
 * through the `opencode` integration — never `opencode-go`, which owns no
 * auth-store integration (spec § Credential seeding).
 *
 * Refusal contract: a base whose carrier hashes differ from the fixtures
 * refuses with `base-mismatch`; a pinned passage that does not occur exactly
 * once in the base bytes refuses with `cut-passage-mismatch` — both before
 * anything is written, both exit 1, never skipped.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  applyPassages,
  baseMismatchFaults,
  cutCommitIsolationFaults,
  extractHeadings,
  headingCoverageFaults,
  passageRemovalFaults,
} from "./paired-ablation-core.js";
import { loadFixtures, type FixtureSet } from "./ablation-fixtures.js";
import {
  createHermeticHome,
  seedHermeticCredentials,
  type HermeticHome,
} from "./opencode-hermetic.js";

export type Arm = "A" | "B" | "C";

export type ReplicaOptions = {
  repoRoot: string;
  arm: Arm;
  trial: number;
  base: string;
  parentDir: string;
  keep: boolean;
  /** Model-free dry run: build and audit, never dispatch (no maker session). */
  dryRun: boolean;
  seedingProviders?: readonly string[];
};

export type ReplicaAudit = {
  runId: string;
  arm: Arm;
  base: string;
  replicaDir: string;
  cutCommit: string | undefined;
  hermetic: HermeticHome | undefined;
  seeding: { ok: boolean; credentials?: number; error?: string };
  checks: Array<{ name: string; ok: boolean; detail: string }>;
};

export class ReplicaRefusal extends Error {
  readonly code: "base-mismatch" | "cut-passage-mismatch" | "harness-fault";
  constructor(code: ReplicaRefusal["code"], message: string) {
    super(message);
    this.code = code;
  }
}

type Run = { status: number | null; stdout: string; stderr: string };

function run(cwd: string, command: string, args: string[], timeoutMs = 300_000): Run {
  const proc = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    status: proc.status,
    stdout: proc.stdout ?? "",
    stderr: proc.stderr ?? "",
  };
}

function must(
  cwd: string,
  command: string,
  args: string[],
  what: string,
  timeoutMs = 300_000,
): Run {
  const result = run(cwd, command, args, timeoutMs);
  if (result.status !== 0) {
    throw new ReplicaRefusal(
      "harness-fault",
      `${what} failed (exit ${result.status}): ${result.stderr.trim().slice(0, 400)}`,
    );
  }
  return result;
}

function walkMarkdownFiles(root: string, rel = ""): string[] {
  const absolute = join(root, rel);
  if (!statSync(absolute).isDirectory()) return [];
  const out: string[] = [];
  for (const entry of readdirSync(absolute)) {
    const nextRel = rel === "" ? entry : `${rel}/${entry}`;
    const stats = statSync(join(root, nextRel));
    if (stats.isDirectory()) out.push(...walkMarkdownFiles(root, nextRel));
    else if (/\.(md|json|jsonc|ts|tsx)$/.test(entry)) out.push(nextRel);
  }
  return out;
}

/** Files the leakage audit's marker grep reads (spec § Leakage audit 1). */
export function contextSurfaceFiles(replicaDir: string): string[] {
  const out: string[] = [];
  const agents = "AGENTS.md";
  if (existsSync(join(replicaDir, agents))) out.push(agents);
  for (const dir of [".opencode", ".claude-marketplace", ".zcode-marketplace"]) {
    const root = join(replicaDir, dir);
    if (!existsSync(root)) continue;
    for (const rel of walkMarkdownFiles(root)) out.push(`${dir}/${rel}`);
  }
  return out;
}

function checkoutCarriers(replicaDir: string, carrierPaths: string[]): Record<string, string> {
  const bytes: Record<string, string> = {};
  for (const path of carrierPaths) {
    const absolute = join(replicaDir, path);
    if (!existsSync(absolute)) {
      throw new ReplicaRefusal("harness-fault", `carrier ${path} absent from the base checkout`);
    }
    bytes[path] = readFileSync(absolute, "utf8");
  }
  return bytes;
}

export function buildReplica(options: ReplicaOptions): ReplicaAudit {
  const fixtures: FixtureSet = loadFixtures();
  const base = options.base ?? fixtures.cutSheet.baseCommit;
  const runId = `T1-${options.arm}-t${options.trial}-${Date.now().toString(36)}`;
  const replicaDir = join(options.parentDir, runId, "repo");
  const checks: Array<{ name: string; ok: boolean; detail: string }> = [];
  mkdirSync(join(options.parentDir, runId), { recursive: true });

  // 1. Fresh checkout: local clone, pinned base, origin stripped (a push
  //    fails loud instead of reaching GitHub).
  must(
    options.repoRoot,
    "git",
    ["clone", "--no-hardlinks", "--quiet", options.repoRoot, replicaDir],
    "git clone",
  );
  must(replicaDir, "git", ["checkout", "--detach", "--quiet", base], `git checkout ${base}`);
  run(replicaDir, "git", ["remote", "remove", "origin"]);
  // 1b. The replica's own install: the maker's gates and the graders run here.
  const ci = run(replicaDir, "npm", ["ci", "--silent"], 600_000);
  checks.push({
    name: "npm ci in the replica",
    ok: ci.status === 0,
    detail: ci.status === 0 ? "install complete" : ci.stderr.trim().slice(0, 200),
  });
  if (ci.status !== 0)
    throw new ReplicaRefusal(
      "harness-fault",
      `npm ci failed in the replica: ${ci.stderr.trim().slice(0, 200)}`,
    );
  checks.push({
    name: "fresh checkout at the base commit, origin removed",
    ok: run(replicaDir, "git", ["rev-parse", "HEAD"]).stdout.trim() === base,
    detail: `HEAD vs ${base}`,
  });

  // 2. Base guard: the fixtures' recorded carrier hashes must match this base.
  const carrierPaths = fixtures.carrierPaths();
  const baseBytes = checkoutCarriers(replicaDir, carrierPaths);
  const actual: Record<string, string> = {};
  for (const [path, bytes] of Object.entries(baseBytes)) actual[path] = fixtures.sha256(bytes);
  const mismatch = baseMismatchFaults(
    Object.fromEntries(fixtures.cutSheet.carriers.map((c) => [c.path, c.sha256])),
    actual,
  );
  checks.push({
    name: "base guard (fixture carrier hashes match this base)",
    ok: mismatch.length === 0,
    detail: mismatch.join("; ") || "all carrier hashes match",
  });
  if (mismatch.length > 0) {
    throw new ReplicaRefusal(
      "base-mismatch",
      `the given base is not the pinned base: ${mismatch.join("; ")}`,
    );
  }

  // 3. The arm's mechanical cut, against the base bytes, before writing.
  const cutPlan: Array<{ path: string; bytes: string }> = [];
  if (options.arm === "B") {
    for (const carrier of fixtures.cutSheet.carriers) {
      if (carrier.passages.length === 0) continue;
      const passages = carrier.passages.map((p) => ({
        id: p.id,
        bytes: fixtures.passageBytes.get(p.id)!,
      }));
      const applied = applyPassages(baseBytes[carrier.path], passages);
      if (!applied.ok)
        throw new ReplicaRefusal("cut-passage-mismatch", `${carrier.path}: ${applied.fault}`);
      const surviving = passageRemovalFaults(applied.result, fixtures.markersFor(carrier.path));
      if (surviving.length > 0) {
        throw new ReplicaRefusal(
          "cut-passage-mismatch",
          `${carrier.path}: markers survived the cut: ${surviving.join(", ")}`,
        );
      }
      cutPlan.push({ path: carrier.path, bytes: applied.result });
    }
    // Derived copy: the vendored marketplace pitfalls equals marker line + cut template bytes.
    const claudePath = "templates/docs/claude/arggon/skills/arggon-cli/references/pitfalls.md";
    const claudeRow = cutPlan.find((row) => row.path === claudePath);
    if (claudeRow !== undefined) {
      const markerLine =
        baseBytes[".claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md"].split(
          "\n",
        )[0];
      cutPlan.push({
        path: ".claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md",
        bytes: `${markerLine}\n${claudeRow.bytes}`,
      });
    }
  } else if (options.arm === "C") {
    for (const [logical, fixtureRel] of Object.entries(fixtures.cutSheet.armC.files)) {
      cutPlan.push({ path: logical, bytes: readFileSync(join(fixtures.dir, fixtureRel), "utf8") });
    }
    const claudePath = "templates/docs/claude/arggon/skills/arggon-cli/references/pitfalls.md";
    const claudeRow = cutPlan.find((row) => row.path === claudePath);
    const baseMarketplace =
      baseBytes[".claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md"];
    if (claudeRow !== undefined && baseMarketplace !== undefined) {
      const markerLine = baseMarketplace.split("\n")[0];
      cutPlan.push({
        path: ".claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md",
        bytes: `${markerLine}\n${claudeRow.bytes}`,
      });
    }
    // Structural guard: every heading present at the base is present in C or listed deliberately.
    for (const carrier of fixtures.cutSheet.carriers) {
      if (fixtures.cutSheet.armC.files[carrier.path] === undefined) continue;
      const cBytes = readFileSync(
        join(fixtures.dir, fixtures.cutSheet.armC.files[carrier.path]),
        "utf8",
      );
      const removed = fixtures.cutSheet.deliberatelyRemoved[carrier.path] ?? [];
      const faults = headingCoverageFaults(
        extractHeadings(baseBytes[carrier.path]),
        extractHeadings(cBytes),
        removed,
      );
      if (faults.length > 0) {
        throw new ReplicaRefusal(
          "cut-passage-mismatch",
          `${carrier.path}: arm C lacks headings present at the base: ${faults.join("; ")}`,
        );
      }
    }
  }

  // 4. Write the cut and commit it mechanically (arm A writes nothing).
  let cutCommit: string | undefined;
  if (cutPlan.length > 0) {
    for (const row of cutPlan) {
      const absolute = join(replicaDir, row.path);
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, row.bytes, "utf8");
    }
    // Generated-copy consistency: refresh the cut template's checksum and
    // generatedAt in the replica's .convention.yml (x-generated entry of the
    // vendored marketplace copy; an independent hand edit would break the
    // byte-equality rule the checksum guards).
    refreshConventionChecksums(replicaDir, cutPlan);
    const staged = cutPlan.map((row) => row.path).concat(["ArggonManager/.convention.yml"]);
    must(
      replicaDir,
      "git",
      ["add", ...staged.filter((p) => existsSync(join(replicaDir, p)))],
      "git add (cut)",
    );
    must(
      replicaDir,
      "git",
      [
        "commit",
        "--quiet",
        "-m",
        `chore(ablation): apply arm ${options.arm} carrier cut (pre-registered)`,
      ],
      "cut commit",
    );
    cutCommit = run(replicaDir, "git", ["rev-parse", "HEAD"]).stdout.trim();
  }

  // 5. Audits: porcelain empty, carrier diff equals the arm's mechanical
  //    consequence, maker-side isolation is checkable from here on.
  const porcelain = run(replicaDir, "git", ["status", "--porcelain"]).stdout.trim();
  checks.push({
    name: "working tree clean after the cut",
    ok: porcelain === "",
    detail: porcelain || "clean",
  });
  if (porcelain !== "")
    throw new ReplicaRefusal("harness-fault", `replica tree dirty after the cut:\n${porcelain}`);
  if (options.arm === "A") {
    const drifted = carrierPaths.filter(
      (path) => readFileSync(join(replicaDir, path), "utf8") !== baseBytes[path],
    );
    checks.push({
      name: "arm A carriers byte-identical to the base",
      ok: drifted.length === 0,
      detail: drifted.join(", ") || "identical",
    });
    if (drifted.length > 0)
      throw new ReplicaRefusal(
        "cut-passage-mismatch",
        `arm A must not change carriers: ${drifted.join(", ")}`,
      );
  }
  const makerDiff = run(replicaDir, "git", [
    "diff",
    "--name-only",
    cutCommit === undefined ? base : cutCommit,
    "HEAD",
  ])
    .stdout.split("\n")
    .filter((line) => line.trim() !== "");
  const isolation = cutCommitIsolationFaults(makerDiff, carrierPaths);
  checks.push({
    name: "cut commit isolation (no maker diff on carriers yet)",
    ok: isolation.length === 0,
    detail: isolation.join(", ") || "none",
  });

  // 6. Claimability of T1 inside the replica (spec § Replica isolation 5).
  const itemRel =
    "ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-cancel-commit-message-says-done.md";
  const itemBytes = readFileSync(join(replicaDir, itemRel), "utf8");
  const claimable =
    /^status: todo$/m.test(itemBytes) &&
    !/^assignee: (?!null)/m.test(itemBytes) &&
    /## Acceptance/.test(itemBytes);
  checks.push({
    name: "T1 claimable (todo, unassigned, live acceptance)",
    ok: claimable,
    detail: itemRel,
  });
  if (!claimable) throw new ReplicaRefusal("harness-fault", "T1 is not claimable in the replica");

  // 7. Leakage pre-check (spec § Leakage audit): the marker grep guards the
  //    reduced arms; the uncut control arm legitimately carries the markers
  //    in its carriers, so its pre-check is the carrier-diff half above.
  const allMarkers = [
    ...new Set(fixtures.cutSheet.carriers.flatMap((carrier) => fixtures.markersFor(carrier.path))),
  ];
  if (options.arm === "A") {
    checks.push({
      name: "leakage pre-check (marker grep)",
      ok: true,
      detail: "n/a for the uncut control arm; its carriers keep the markers by definition",
    });
  } else {
    const surfaceHits: string[] = [];
    for (const rel of contextSurfaceFiles(replicaDir)) {
      const text = readFileSync(join(replicaDir, rel), "utf8");
      for (const marker of allMarkers) {
        if (text.includes(marker)) surfaceHits.push(`${rel}: ${marker}`);
      }
    }
    checks.push({
      name: "leakage pre-check (context surface greps clean of every marker)",
      ok: surfaceHits.length === 0,
      detail: surfaceHits.slice(0, 5).join("; ") || `${allMarkers.length} markers x surface clean`,
    });
    if (surfaceHits.length > 0) {
      throw new ReplicaRefusal(
        "cut-passage-mismatch",
        `markers reached the context surface: ${surfaceHits.slice(0, 3).join("; ")}`,
      );
    }
  }

  // 8. Hermetic home, seeded through the `opencode` integration (never
  //    `opencode-go`: the auth store has no such integration).
  const home = createHermeticHome(join(options.parentDir, runId), "home");
  const opencodeBin = "opencode";
  const seeding = seedHermeticCredentials(opencodeBin, home, {
    providers: options.seedingProviders ?? ["opencode"],
  });
  checks.push({
    name: `hermetic home seeded (${(options.seedingProviders ?? ["opencode"]).join(", ")})`,
    ok: seeding.ok,
    detail: seeding.ok
      ? `${seeding.credentials} credential(s) imported; store at ${home.env.XDG_DATA_HOME}`
      : (seeding.error ?? "seeding failed"),
  });
  if (!seeding.ok)
    throw new ReplicaRefusal("harness-fault", `hermetic seeding failed: ${seeding.error}`);

  const audit: ReplicaAudit = {
    runId,
    arm: options.arm,
    base,
    replicaDir,
    cutCommit,
    hermetic: home,
    seeding: { ok: seeding.ok, credentials: seeding.credentials },
    checks,
  };
  return audit;
}

function refreshConventionChecksums(
  replicaDir: string,
  cutPlan: Array<{ path: string; bytes: string }>,
): void {
  const conventionRel = "ArggonManager/.convention.yml";
  const conventionPath = join(replicaDir, conventionRel);
  if (!existsSync(conventionPath)) return;
  let text = readFileSync(conventionPath, "utf8");
  for (const row of cutPlan) {
    // x-generated records the template relative to the bundled templates dir
    // ("docs/claude/..."); the repo path of the same file carries the
    // templates/ prefix.
    const templateRel = row.path.replace(/^templates\//, "");
    const needle = `template: "${templateRel}"`;
    const at = text.indexOf(needle);
    if (at === -1) continue;
    const digest = `sha256:${createHash("sha256").update(row.bytes, "utf8").digest("hex")}`;
    text = replaceInEntry(text, at, [
      [/checksum: "sha256:[0-9a-f]{64}"/, `checksum: "${digest}"`],
      [/generatedAt: "[^"]*"/, `generatedAt: "${new Date().toISOString()}"`],
    ]);
  }
  writeFileSync(conventionPath, text, "utf8");
}

/** Rewrite matches inside the x-generated entry containing `at` (bounded by the next 2-indent key). */
function replaceInEntry(text: string, at: number, rules: Array<[RegExp, string]>): string {
  const entryEnd = text.indexOf("\n  ", at + 4);
  const blockEnd = entryEnd === -1 ? text.length : entryEnd + 1;
  let block = text.slice(at, blockEnd);
  for (const [pattern, replacement] of rules) block = block.replace(pattern, replacement);
  return text.slice(0, at) + block + text.slice(blockEnd);
}

/** Dispose a replica unless kept. */
export function disposeReplica(parentDir: string, runId: string, keep: boolean): void {
  if (keep) return;
  rmSync(join(parentDir, runId), { recursive: true, force: true });
}
