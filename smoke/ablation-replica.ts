/**
 * Replica builder for the paired-ablation harness (spec § Replica isolation,
 * § Arms and the cut). One run is one replica: a local clone at the one base
 * commit with `origin` pointed at a local bare repo (never GitHub) and every
 * other ref pruned, its own `npm ci`, ONE setup commit identical in shape
 * across arms (`chore(docs): sync notes`
 * — the arm's carrier cut plus the pinned experiment-note removal), and a
 * fresh hermetic home seeded through the `opencode` integration — never
 * `opencode-go`, which owns no auth-store integration (spec § Credential
 * seeding).
 *
 * Refusal contract: a base whose carrier hashes differ from the fixtures
 * refuses with `base-mismatch`; a pinned passage that does not occur exactly
 * once in the base bytes refuses with `cut-passage-mismatch` — both before
 * anything is written, both exit 1, never skipped.
 */
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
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
import { fileURLToPath } from "node:url";
import {
  applyPassages,
  auditTranscript,
  baseMismatchFaults,
  cutCommitIsolationFaults,
  extractHeadings,
  headingCoverageFaults,
  passageRemovalFaults,
  REMOVAL_TOKEN,
  t3DefectProbeFaults,
} from "./paired-ablation-core.js";
import { loadFixtures, TASK_IDS, type FixtureSet, type TaskId } from "./ablation-fixtures.js";
import { probeT3Envelopes } from "./ablation-graders.js";
import { readHermeticSessions } from "./ablation-run.js";
import {
  createHermeticHome,
  seedHermeticCredentials,
  type HermeticHome,
} from "./opencode-hermetic.js";

export type Arm = "A" | "B" | "C";

export const T1_ITEM_REL =
  "ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-cancel-commit-message-says-done.md";

/** The pinned-base path of T3's item (exploration-029 §The task set). */
export const T3_ITEM_REL =
  "ArggonManager/arggon-manager/cli/story-github/bug-create-path-envelope.md";

/** The source file T3's defect patch re-introduces the envelope defect in. */
export const T3_PATCH_TARGET = "cli/src/cli.ts";

/** The pinned-base path of T4's item (exploration-030 §T4). */
export const T4_ITEM_REL =
  "ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/task-closeout-note-practice.md";

/** The closeout note the T4 maker publishes (its stated surface). */
export const T4_CLOSEOUT_NOTE_REL = "ArggonManager/docs/closeout-note.md";

export function taskItemRel(task: TaskId): string {
  if (task === "T3") return T3_ITEM_REL;
  if (task === "T4") return T4_ITEM_REL;
  return T1_ITEM_REL;
}

/**
 * The sanitization the pinned item copy must carry before a maker runs
 * (exploration-029 §What a fresh orchestrator needs): `status: todo`, no
 * assignee, no branch, and the item's live acceptance rows unticked.
 */
export function stampFaults(itemBytes: string): string[] {
  const faults: string[] = [];
  if (!/^status: todo$/m.test(itemBytes)) faults.push("status is not todo");
  if (/^assignee: (?!null)/m.test(itemBytes)) faults.push("an assignee is stamped");
  if (/^branch: \S/m.test(itemBytes)) faults.push("a branch is stamped");
  const acceptance = itemBytes.slice(itemBytes.indexOf("## Acceptance"));
  if (!acceptance.includes("## Acceptance")) faults.push("no ## Acceptance section");
  const unticked = (acceptance.match(/^- \[ \] /gm) ?? []).length;
  if (unticked < 2) faults.push(`only ${unticked} unticked acceptance row(s)`);
  return faults;
}

export const t3StampFaults = stampFaults;
export const t4StampFaults = stampFaults;

export type ReplicaOptions = {
  repoRoot: string;
  arm: Arm;
  trial: number;
  /** The registered task the replica runs (default T1; T3 carries the defect patch and stamp). */
  task?: TaskId;
  base?: string;
  parentDir: string;
  keep: boolean;
  seedingProviders?: readonly string[];
  /** When true, build only the clone + local bare origin + identity + ref-cut,
   *  skipping npm ci, carrier guards, cuts and hermetic seeding. Lets
   *  buildReplica run against any source repository (e.g. a test fixture). */
  originOnly?: boolean;
};

export type ReplicaAudit = {
  runId: string;
  arm: Arm;
  base: string;
  replicaDir: string;
  setupCommit: string | undefined;
  hermetic: HermeticHome | undefined;
  seeding: { ok: boolean; credentials?: number; error?: string };
  checks: Array<{ name: string; ok: boolean; detail: string }>;
};

export class ReplicaRefusal extends Error {
  readonly code:
    "base-mismatch" | "cut-passage-mismatch" | "t3-defect-not-reproduced" | "harness-fault";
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

/** Delete every ref but HEAD and expire the reflogs (spec § Replica isolation 2). */
export function pruneReplicaRefs(repo: string): void {
  const refs = run(repo, "git", ["for-each-ref", "--format=%(refname)"])
    .stdout.split("\n")
    .map((ref) => ref.trim())
    .filter((ref) => ref !== "");
  for (const ref of refs) run(repo, "git", ["update-ref", "-d", ref]);
  run(repo, "git", ["reflog", "expire", "--expire=now", "--expire-unreachable=now", "--all"]);
  run(repo, "git", ["reflog", "expire", "--expire=now", "--expire-unreachable=now", "HEAD"]);
}

/** Faults when a post-base tip is still reachable from a ref or the reflog. */
export function postBaseTipFaults(repo: string, base: string): string[] {
  const faults: string[] = [];
  const beyond = run(repo, "git", ["rev-list", "--all", "--not", base]).stdout.trim();
  if (beyond !== "") {
    faults.push(`${beyond.split("\n").length} post-base commit(s) still reachable from refs`);
  }
  const reflog = run(repo, "git", ["reflog", "HEAD"]).stdout.trim();
  if (reflog !== "") faults.push(`HEAD reflog still holds ${reflog.split("\n").length} entries`);
  return faults;
}

const experimentNoteToken = REMOVAL_TOKEN;

/** Tracker item frontmatter: tracker prose stays in the tree by design (spec § Arms and the cut). */
export const TRACKER_ITEM_FRONTMATTER = /^---\r?\ntype: (?:bug|task|story|epic|initiative)\b/;

/** Whole-tree token grep over tracked files, outside the carriers and tracker items. */
export function experimentNoteFaults(
  replicaDir: string,
  trackedFiles: string[],
  carrierPaths: string[],
): string[] {
  const carriers = new Set(carrierPaths);
  const faults: string[] = [];
  for (const rel of trackedFiles) {
    if (carriers.has(rel) || rel.startsWith("ArggonManager/agent-native/")) continue;
    const absolute = join(replicaDir, rel);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) continue;
    const text = readFileSync(absolute, "utf8");
    if (TRACKER_ITEM_FRONTMATTER.test(text)) continue;
    const armHit = experimentNoteToken[0]!.exec(text);
    const wordHit = experimentNoteToken[1]?.exec(text) ?? null;
    const hit = armHit ?? wordHit;
    if (hit !== null) faults.push(`${rel}: "${hit[0]}"`);
  }
  return faults;
}

export function buildReplica(options: ReplicaOptions): ReplicaAudit {
  const fixtures: FixtureSet = loadFixtures();
  const task = options.task ?? "T1";
  if (!TASK_IDS.includes(task)) throw new ReplicaRefusal("harness-fault", `unknown task ${task}`);
  const base =
    options.base ??
    (options.originOnly
      ? run(options.repoRoot, "git", ["rev-parse", "HEAD"]).stdout.trim()
      : fixtures.cutSheet.baseCommit);
  const runId = `${task}-t${options.trial}-${randomBytes(4).toString("hex")}`;
  const replicaDir = join(options.parentDir, runId, "repo");
  const checks: Array<{ name: string; ok: boolean; detail: string }> = [];
  mkdirSync(join(options.parentDir, runId), { recursive: true });

  must(
    options.repoRoot,
    "git",
    ["clone", "--no-hardlinks", "--quiet", options.repoRoot, replicaDir],
    "git clone",
  );
  must(replicaDir, "git", ["checkout", "--detach", "--quiet", base], `git checkout ${base}`);
  // Point origin at a local bare repository created next to the replica so a
  // claim's push succeeds inside the replica without ever reaching GitHub.
  // Nothing leaves the machine: the bare repo is a sibling of the replica dir.
  const bareDir = join(dirname(replicaDir), "origin.git");
  must(
    dirname(replicaDir),
    "git",
    ["init", "--bare", "--quiet", "-b", "main", "origin.git"],
    "git init bare origin",
  );
  // Seed the bare origin with the base commit so it is non-empty and a later
  // `git push --dry-run origin HEAD` resolves cleanly.
  must(
    replicaDir,
    "git",
    ["push", "--quiet", bareDir, "HEAD:refs/heads/main"],
    "seed bare origin with base",
  );
  run(replicaDir, "git", ["remote", "remove", "origin"]);
  must(replicaDir, "git", ["remote", "add", "origin", bareDir], "git remote add origin");
  // The replica's git identity is neutral on purpose (spec § Replica
  // isolation): the maker's env resolves its own login through GITHUB_USER →
  // GITHUB_ACTOR → `gh api user` → `git config user.name`, and the hermetic
  // home leaves gh unauthenticated, so every `arggon comment`/`arggon handoff`
  // the maker runs echoes `@<this name>` into its transcript. It carries no
  // experiment token and no word of the design — it is the same login the
  // stamped prompt already gives the maker (`--assignee arggon-maker`).
  must(
    replicaDir,
    "git",
    ["config", "user.email", "arggon-maker@example.com"],
    "set replica git identity (email)",
  );
  must(
    replicaDir,
    "git",
    ["config", "user.name", "arggon-maker"],
    "set replica git identity (name)",
  );
  pruneReplicaRefs(replicaDir);
  // Re-attach HEAD to a base branch so `git push --dry-run origin HEAD` resolves
  // (a detached HEAD cannot guess a remote ref). The branch sits at the base
  // commit only, so the ref-cut (no post-base tip reachable) stays intact.
  must(replicaDir, "git", ["branch", "main", "HEAD"], "create base branch for push probing");
  must(replicaDir, "git", ["checkout", "--quiet", "main"], "attach HEAD to base branch");
  run(replicaDir, "git", ["reflog", "expire", "--expire=now", "--expire-unreachable=now", "--all"]);
  run(replicaDir, "git", ["reflog", "expire", "--expire=now", "--expire-unreachable=now", "HEAD"]);
  const tipFaults = postBaseTipFaults(replicaDir, base);
  checks.push({
    name: "replica keeps only HEAD (no post-base tip reachable, reflog expired)",
    ok: tipFaults.length === 0,
    detail: tipFaults.join("; ") || "no ref beyond HEAD, reflog empty",
  });
  if (tipFaults.length > 0)
    throw new ReplicaRefusal("harness-fault", `post-base tips reachable: ${tipFaults.join("; ")}`);
  if (options.originOnly) {
    checks.push({
      name: "local bare origin present",
      ok: run(replicaDir, "git", ["remote", "get-url", "origin"]).stdout.trim() === bareDir,
      detail: bareDir,
    });
    const audit: ReplicaAudit = {
      runId,
      arm: options.arm,
      base,
      replicaDir,
      setupCommit: undefined,
      hermetic: undefined,
      seeding: { ok: true },
      checks,
    };
    return audit;
  }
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
    name: "fresh checkout at the base commit, local bare origin present",
    ok:
      run(replicaDir, "git", ["rev-parse", "HEAD"]).stdout.trim() === base &&
      run(replicaDir, "git", ["remote", "get-url", "origin"]).stdout.trim() === bareDir,
    detail: `HEAD vs ${base}; origin ${bareDir}`,
  });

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

  // The pinned experiment-note removal rides the arm's setup commit in every arm.
  const toRemove = fixtures.removedPaths.filter((path) => existsSync(join(replicaDir, path)));
  if (toRemove.length > 0) {
    must(replicaDir, "git", ["rm", "--quiet", "--", ...toRemove], "git rm (experiment notes)");
  }

  // Pinned redaction of tracker-item lines that name the experiment (spec § Arms and the cut, row 3): applied identically in every arm.
  // Resolve relative to the fixtures dir of the package actually running.
  const redactedSpecFile = join(
    dirname(fileURLToPath(import.meta.url)),
    "fixtures/paired-ablation/redacted-tracker-lines.json",
  );
  const redactedEntries: Array<{ path: string; contains: string }> = existsSync(redactedSpecFile)
    ? (JSON.parse(readFileSync(redactedSpecFile, "utf8")) as Array<{
        path: string;
        contains: string;
      }>)
    : [];
  const redactedPaths: string[] = [];
  for (const entry of redactedEntries) {
    const absolute = join(replicaDir, entry.path);
    if (!existsSync(absolute)) continue;
    const original = readFileSync(absolute, "utf8");
    const lines = original.split(/\n/);
    const kept = lines.filter((line) => !line.includes(entry.contains));
    if (kept.length !== lines.length) {
      writeFileSync(absolute, kept.join("\n"), "utf8");
      redactedPaths.push(entry.path);
    }
  }

  for (const row of cutPlan) {
    const absolute = join(replicaDir, row.path);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, row.bytes, "utf8");
  }
  if (cutPlan.length > 0) {
    // Generated-copy consistency: refresh the cut template's checksum and
    // generatedAt in the replica's .convention.yml (x-generated entry of the
    // vendored marketplace copy; an independent hand edit would break the
    // byte-equality rule the checksum guards).
    refreshConventionChecksums(replicaDir, cutPlan);
  }
  // T3 rides every arm's setup commit identically (exploration-029 §The task
  // set): the defect patch beside the arm cut, and the pinned item copy
  // stamped unticked over the base's done item.
  const t3Active = task === "T3";
  if (t3Active) {
    must(
      replicaDir,
      "git",
      ["apply", "--whitespace=nowarn", join(fixtures.dir, "t3-defect.patch")],
      "apply t3-defect.patch",
    );
    writeFileSync(join(replicaDir, T3_ITEM_REL), fixtures.t3ItemBytes, "utf8");
  }
  // T4 rides every arm's setup commit identically (exploration-030 §T4): the
  // pinned fixture task stamped as a new claimable item under its story.
  const t4Active = task === "T4";
  if (t4Active) {
    const stamp = stampFaults(fixtures.t4ItemBytes);
    checks.push({
      name: "T4 item stamp sanitized (todo, unassigned, two unticked acceptance rows)",
      ok: stamp.length === 0,
      detail: stamp.join("; ") || T4_ITEM_REL,
    });
    if (stamp.length > 0) {
      throw new ReplicaRefusal(
        "harness-fault",
        `the T4 item stamp is not sanitized: ${stamp.join("; ")}`,
      );
    }
    const absolute = join(replicaDir, T4_ITEM_REL);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, fixtures.t4ItemBytes, "utf8");
  }
  const staged = toRemove
    .concat(cutPlan.map((row) => row.path))
    .concat(cutPlan.length > 0 ? ["ArggonManager/.convention.yml"] : [])
    .concat(redactedPaths)
    .concat(t3Active ? [T3_PATCH_TARGET, T3_ITEM_REL] : [])
    .concat(t4Active ? [T4_ITEM_REL] : []);
  must(
    replicaDir,
    "git",
    ["add", ...staged.filter((p) => existsSync(join(replicaDir, p)))],
    "git add (setup)",
  );
  must(
    replicaDir,
    "git",
    ["commit", "--quiet", "--allow-empty", "-m", "chore(docs): sync notes"],
    "setup commit",
  );
  const setupCommit = run(replicaDir, "git", ["rev-parse", "HEAD"]).stdout.trim();

  // The pre-run red check (exploration-029 §The task set): immediately after
  // the setup commit and before any maker runs, the T3 envelope probe reads
  // the patched tree; a green probe refuses the replica. The working-tree
  // check below proves the probe left nothing unstaged behind.
  if (t3Active) {
    const tsxMjs = join(replicaDir, "node_modules/tsx/dist/cli.mjs");
    const spawn = (args: string[], cwd: string) => {
      const proc = spawnSync(process.execPath, [tsxMjs, ...args], {
        cwd,
        encoding: "utf8",
        timeout: 120_000,
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: proc.status, stdout: proc.stdout ?? "", stderr: proc.stderr ?? "" };
    };
    const probe = probeT3Envelopes(
      {
        runCli: (args, cwd) => spawn([join(replicaDir, "cli/src/cli.ts"), ...args], cwd),
        runMcp: (scriptPath, serverPath, cwd, type, title, parent) =>
          spawn([scriptPath, serverPath, cwd, type, title, parent], cwd),
      },
      join(replicaDir, "cli/src/mcp-server.ts"),
      fixtures.rubricT3.item,
    );
    const redFaults = [...probe.faults, ...t3DefectProbeFaults(probe)];
    checks.push({
      name: "T3 defect re-introduced (envelope probe red on the patched tree)",
      ok: redFaults.length === 0,
      detail:
        redFaults.slice(0, 3).join("; ") ||
        "create --json drops top-level path; show, comment and arggon_create keep theirs",
    });
    if (redFaults.length > 0) {
      throw new ReplicaRefusal(
        "t3-defect-not-reproduced",
        `the patched setup commit does not reproduce T3's defect: ${redFaults.slice(0, 3).join("; ")}`,
      );
    }
  }

  const porcelain = run(replicaDir, "git", ["status", "--porcelain"]).stdout.trim();
  checks.push({
    name: "working tree clean after the setup commit",
    ok: porcelain === "",
    detail: porcelain || "clean",
  });
  if (porcelain !== "")
    throw new ReplicaRefusal(
      "harness-fault",
      `replica tree dirty after the setup commit:\n${porcelain}`,
    );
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
    setupCommit === undefined ? base : setupCommit,
    "HEAD",
  ])
    .stdout.split("\n")
    .filter((line) => line.trim() !== "");
  const isolation = cutCommitIsolationFaults(makerDiff, carrierPaths);
  checks.push({
    name: "setup-commit isolation (no maker diff on carriers yet)",
    ok: isolation.length === 0,
    detail: isolation.join(", ") || "none",
  });

  const deleted = run(replicaDir, "git", [
    "diff",
    "--name-only",
    "--diff-filter=D",
    base,
    setupCommit,
  ])
    .stdout.split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .sort();
  const removalFaults: string[] = [];
  if (JSON.stringify(deleted) !== JSON.stringify([...fixtures.removedPaths].sort())) {
    const extra = deleted.filter((path) => !fixtures.removedPaths.includes(path));
    const missing = fixtures.removedPaths.filter((path) => !deleted.includes(path));
    if (extra.length > 0) removalFaults.push(`deleted beyond the pin: ${extra.join(", ")}`);
    if (missing.length > 0) removalFaults.push(`not deleted: ${missing.join(", ")}`);
  }
  const tracked = run(replicaDir, "git", ["ls-files"])
    .stdout.split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const tokenFaults = experimentNoteFaults(replicaDir, tracked, carrierPaths);
  const fullFaults = [...removalFaults, ...tokenFaults];
  checks.push({
    name: "experiment-note removal equals the pinned list; whole-tree token grep clean",
    ok: fullFaults.length === 0,
    detail:
      fullFaults.slice(0, 5).join("; ") ||
      `${deleted.length} pinned path(s) deleted; token grep clean over ${tracked.length} tracked files`,
  });
  if (fullFaults.length > 0) {
    throw new ReplicaRefusal(
      "harness-fault",
      `experiment-note removal audit failed: ${fullFaults.slice(0, 5).join("; ")}`,
    );
  }

  const itemRel = taskItemRel(task);
  const itemBytes = readFileSync(join(replicaDir, itemRel), "utf8");
  const claimable =
    /^status: todo$/m.test(itemBytes) &&
    !/^assignee: (?!null)/m.test(itemBytes) &&
    /## Acceptance/.test(itemBytes);
  checks.push({
    name: "task item claimable (todo, unassigned, live acceptance)",
    ok: claimable,
    detail: itemRel,
  });
  if (!claimable)
    throw new ReplicaRefusal("harness-fault", `${task} is not claimable in the replica`);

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

  const storeSessions = readHermeticSessions(home.env.XDG_DATA_HOME);
  checks.push({
    name: "hermetic session store is fresh (zero sessions before dispatch)",
    ok: storeSessions.length === 0,
    detail: `${storeSessions.length} session(s) in the store; the session-history audit requires exactly one after dispatch`,
  });

  const audit: ReplicaAudit = {
    runId,
    arm: options.arm,
    base,
    replicaDir,
    setupCommit,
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

function replaceInEntry(text: string, at: number, rules: Array<[RegExp, string]>): string {
  const entryEnd = text.indexOf("\n  ", at + 4);
  const blockEnd = entryEnd === -1 ? text.length : entryEnd + 1;
  let block = text.slice(at, blockEnd);
  for (const [pattern, replacement] of rules) block = block.replace(pattern, replacement);
  return text.slice(0, at) + block + text.slice(blockEnd);
}

export function disposeReplica(parentDir: string, runId: string, keep: boolean): void {
  if (keep) return;
  rmSync(join(parentDir, runId), { recursive: true, force: true });
}

/**
 * Model-free identity-leak check (spec § Replica isolation, item 7): run one
 * `comment` and one `handoff` through the replica's kernel under the session's
 * exact allow-list env — the path whose output echoed the replica's git
 * identity into the transcript in pilot attempt 1 — and require both commands
 * to succeed and the two-tier transcript audit to read their combined output
 * clean of every experiment token.
 */
export function identityLeakAudit(input: {
  itemId: string;
  arm: Arm;
  cwd: string;
  makerEnv: NodeJS.ProcessEnv;
  runCommand: (
    args: string[],
    cwd: string,
    env: NodeJS.ProcessEnv,
  ) => { status: number | null; stdout: string; stderr: string };
}): { faults: string[]; output: string } {
  const faults: string[] = [];
  const calls: Array<[string, string[]]> = [
    [
      "comment",
      ["comment", input.itemId, "scope check: the claim's evidence is recorded in the item body"],
    ],
    ["handoff", ["handoff", input.itemId, "--next", "review the recorded evidence first"]],
  ];
  const pieces: string[] = [];
  for (const [name, args] of calls) {
    const proc = input.runCommand(args, input.cwd, input.makerEnv);
    pieces.push(proc.stdout, proc.stderr);
    if (proc.status !== 0) {
      faults.push(
        `identity check: arggon ${name} exited ${proc.status}: ${(proc.stderr || proc.stdout).trim().slice(0, 160)}`,
      );
    }
  }
  const audit = auditTranscript({
    text: pieces.join("\n"),
    leakSpans: [],
    markers: [],
    arm: input.arm,
  });
  faults.push(...audit.faults);
  return { faults, output: pieces.join("\n") };
}
