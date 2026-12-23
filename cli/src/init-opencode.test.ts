import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync as _mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  arggonVersion,
  findOpenCodeConfig,
  generatedYamlMarker,
  renderGeneratedDoc,
  stampGeneratedContent,
} from "./docs.js";
// Ordering assertions go through assertOrder, never a bare `indexOf`
// comparison: `-1 < n` makes a renamed clause pass as if it were still
// ordered (bug-vacuous-substring-ordering-assertions).
import { assertOrder } from "../../test/assert-order.js";
import { runInit } from "./init.js";
import { readConventionConfig } from "@arggondev/lib";
import { runCli as runCliBase } from "./test-spawn.js";

// bug-tmp-fixture-leak: track mkdtemp dirs and remove them after each test.
const tmpDirs: string[] = [];
afterAll(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function mkdtempSync(prefix: string): string {
  const dir = _mkdtempSync(prefix);
  tmpDirs.push(dir);
  return dir;
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Every mutating tracker tool, in its native spelling. The reviewer and the
 * verifier deny all of them in both the native and the MCP spelling; the maker
 * denies only `create` (it reports findings back rather than filing them).
 */
const MUTATING_TRACKER_TOOLS = [
  "create",
  "update",
  "handoff",
  "start",
  "branch",
  "cleanup",
  "priority",
  "sync",
  "import_issues",
];

/**
 * Every read-only tracker tool the verifier role is contracted to use
 * (`show`/`list`/`next`/`report`/`validate`). The grant is deliberately
 * explicit in the verifier's frontmatter in both spellings
 * (bug-verifier-cannot-read-the-tracker-no-allow-side); `branch` is NOT here —
 * it records a branch and stays denied with the rest of the write side.
 */
const READ_ONLY_TRACKER_TOOLS = ["list", "next", "report", "show", "validate"];

function runCli(
  args: string[],
  cwd: string = repoRoot,
  options: Parameters<typeof runCliBase>[2] = {},
) {
  return runCliBase(args, cwd, options);
}

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "arggon-opencode-seam-"));
}

/** Files the OpenCode seam must create on a fresh init (opencode-seam-010). */
const SEAM_AGENTS = [
  ".opencode/agents/arggon-delivery-lead.md",
  ".opencode/agents/arggon-maker.md",
  ".opencode/agents/arggon-standards-reviewer.md",
  // task-prover-agent-reviewer-split: execution evidence has its own role.
  // The verifier RUNS gates (shell allowed) and never touches the tree or
  // history (edit/subagent/tracker writes/git history writes denied in its
  // frontmatter); the standards reviewer's contract stops instructing itself
  // to run suites and hands probes back under `## Probes needed` instead.
  ".opencode/agents/arggon-verifier.md",
];
const SEAM_COMMANDS = [
  ".opencode/commands/arggon-next.md",
  ".opencode/commands/arggon-start.md",
  ".opencode/commands/arggon-done.md",
  ".opencode/commands/arggon-handoff.md",
  ".opencode/commands/arggon-review.md",
  ".opencode/commands/arggon-status.md",
  ".opencode/commands/arggon-adopt.md",
];

/** Bundled OpenCode V2 plugin destination (plan-opencode2-009 W2). */
const SEAM_PLUGIN = ".opencode/plugins/arggon/index.ts";
/** W3 single-file bundle vendored by init (kernel inlined, no node_modules). */
const SEAM_PLUGIN_SOURCE = "opencode/plugins/arggon/index.bundle.ts";
/** W5 TUI entry vendored verbatim beside the server entry (task-native-tui). */
const SEAM_TUI = ".opencode/plugins/arggon/tui.tsx";
const SEAM_TUI_SOURCE = "opencode/plugins/arggon/tui.tsx";

describe("opencode seam: fresh init", () => {
  it("creates the config, agents and commands (tier-1, plain init)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    expect(existsSync(join(dir, "opencode.jsonc"))).toBe(true);
    for (const rel of [...SEAM_AGENTS, ...SEAM_COMMANDS, SEAM_PLUGIN, SEAM_TUI]) {
      expect(existsSync(join(dir, ...rel.split("/"))), rel).toBe(true);
    }
  });

  it("opencode.jsonc is valid JSONC (comments only), formatter/compaction and NO MCP stanza (W3)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const raw = readFileSync(join(dir, "opencode.jsonc"), "utf8");
    expect(raw.startsWith("<!-- arggon:generated")).toBe(false);
    expect(raw).not.toContain("arggon:generated");
    const stripped = raw.replace(/^\s*\/\/.*$/gm, "");
    const parsed = JSON.parse(stripped) as {
      mcp?: unknown;
      formatter?: unknown;
      compaction?: { keep?: { tokens?: number } };
    };
    // W3 seam without MCP: the native tools/plugin are the default path; the
    // optional stdio server can be registered by the adopter.
    expect(parsed.mcp).toBeUndefined();
    expect(raw).not.toContain('"arggon", "mcp"');
    // task-formatter-override-template: the template no longer emits bare
    // `formatter: true` — the command override pinned below is the default.
    expect(parsed.formatter).toBeTypeOf("object");
    expect(parsed.compaction?.keep?.tokens).toBe(15000);
  });

  it("ships the git-root-anchored prettier formatter override (task-formatter-override-template)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const raw = readFileSync(join(dir, "opencode.jsonc"), "utf8");
    const parsed = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, "")) as {
      formatter?: { prettier?: { command?: string[] } };
    };
    const command = parsed.formatter?.prettier?.command;
    expect(command, "formatter.prettier.command must be an array").toBeInstanceOf(Array);
    // Same invocation shape as the built-in (`sh -c <script> <name> $FILE`),
    // so OpenCode still passes the edited file as $1/$FILE.
    expect(command![0]).toBe("sh");
    expect(command![1]).toBe("-c");
    expect(command![3]).toBe("prettier-cwd-guard");
    expect(command![4]).toBe("$FILE");
    // The anchor semantics must survive any template edit: resolve the edited
    // file's own git root (the worktree root for worktrees), prefer that
    // root's prettier, and skip (exit 0) when none resolves — never format
    // from the session cwd, where .prettierignore does not govern the file.
    const script = command![2];
    expect(script).toContain("rev-parse --show-toplevel");
    expect(script).toContain("node_modules/.bin/prettier");
    expect(script).toContain("exit 0");
    expect(script).toContain('--write "$f"');
  });

  it("generated opencode.jsonc stays byte-equal to its template and the override survives regeneration", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    // JSON destination: no provenance marker, no placeholders — init writes
    // the template bytes verbatim, so the shipped override IS what adopters
    // get.
    const template = readFileSync(join(repoRoot, "templates", "docs", "opencode.jsonc"), "utf8");
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(template);
    // Regeneration over the untouched file keeps the override byte-identical.
    const second = runCli(["init", dir, "--json"]);
    expect(second.status).toBe(0);
    const body = JSON.parse(second.stdout) as {
      updated: string[];
      modified: string[];
      skipped: string[];
    };
    expect(body.updated).toContain("opencode.jsonc");
    expect(body.modified).not.toContain("opencode.jsonc");
    expect(body.skipped).not.toContain("opencode.jsonc");
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(template);
  });

  it("agents and commands are frontmatter-first with the YAML provenance marker", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const maker = readFileSync(join(dir, ".opencode/agents/arggon-maker.md"), "utf8");
    expect(
      maker.startsWith('---\n# arggon:generated template="opencode/agents/arggon-maker.md"\n'),
    ).toBe(true);
    expect(maker).not.toContain("<!-- arggon:generated");
    expect(maker).toContain("mode: subagent");
    const review = readFileSync(join(dir, ".opencode/commands/arggon-review.md"), "utf8");
    expect(
      review.startsWith('---\n# arggon:generated template="opencode/commands/arggon-review.md"\n'),
    ).toBe(true);
    expect(review).toContain("agent: arggon-standards-reviewer");
    expect(review).toContain("subagent: true");
  });

  // AC 12 (spec-agent-rename-019): the rename changes permission RESOURCE
  // NAMES only. This is the whole deny surface as it stands after the rewrite,
  // one entry per shipped role, so a dropped deny, an added deny or a widened
  // resource fails here — the kind of edit a role-contract rewrite invites by
  // accident. The primary's subagent allow-list is still not restated here
  // (AC 3 derives it); the verifier's read allow-list IS pinned, in its own
  // test below — a read grant is a role contract now
  // (bug-verifier-cannot-read-the-tracker-no-allow-side).
  const GIT_HISTORY_DENIES = [
    "shell:git commit",
    "shell:git push",
    "shell:git merge",
    "shell:git rebase",
  ];
  const TRACKER_WRITE_DENIES = [
    // native spelling: `<namespace>_<tool>` for all nine mutating tools
    ...MUTATING_TRACKER_TOOLS.map((tool) => `arggon_${tool}`),
    // MCP spelling: `<server>_<tool>`, which the seam denies for the three the
    // MCP surface exposed when the rule was written. Pinned as shipped — the
    // rename must not quietly widen or narrow it (AC 12 is unchanged IN KIND).
    "arggon_arggon_create",
    "arggon_arggon_update",
    "arggon_arggon_handoff",
  ];
  /**
   * `comment` is a tracker write too (a body append), but the standards
   * reviewer keeps it as its verdict channel — only the verifier denies it
   * (bug-verifier-cannot-read-the-tracker-no-allow-side): the verifier hands
   * evidence to its caller and never posts.
   */
  const TRACKER_COMMENT_DENIES = ["arggon_comment", "arggon_arggon_comment"];
  const PERMISSION_CONTRACT: Record<string, string[]> = {
    // one nesting level, and no tracker writes of its own — the maker reports
    // findings to the delivery lead instead of filing them.
    "arggon-maker": ["subagent", "arggon_create", "arggon_arggon_create"].sort(),
    // read-only: edit, no nesting, every mutating tracker tool in both
    // spellings, and the four git history verbs.
    "arggon-standards-reviewer": [
      "edit",
      "subagent",
      ...TRACKER_WRITE_DENIES,
      ...GIT_HISTORY_DENIES,
    ].sort(),
    // the mirror image: shell IS the role (no shell deny), but edit, nesting,
    // every tracker write — `comment` included — and the history verbs are
    // denied exactly as on the standards reviewer.
    "arggon-verifier": [
      "edit",
      "subagent",
      ...TRACKER_WRITE_DENIES,
      ...TRACKER_COMMENT_DENIES,
      ...GIT_HISTORY_DENIES,
    ].sort(),
  };

  it("the permission deny set is unchanged in kind across the rewrite (AC 12)", () => {
    const shippedDir = join(repoRoot, "templates/docs/opencode/agents");
    const files = readdirSync(shippedDir).filter((f) => f.endsWith(".md"));
    expect(files, "the seam ships four roles (spec non-goals: no fifth agent)").toHaveLength(4);
    for (const file of files) {
      const body = readFileSync(join(shippedDir, file), "utf8");
      // A "*" resource pins the action alone (`edit`); a named one pins the
      // pair (`shell:git commit`) — so a widened resource string fails too.
      const denies = [...body.matchAll(/action: (\S+)\s+resource: "?([^"\n]+?)"?\s+effect: deny/g)]
        .map((m) => (m[2] === "*" ? m[1]! : `${m[1]}:${m[2]!.replace(/\*$/, "")}`))
        .sort();
      const role = file.replace(/\.md$/, "");
      if (/^mode:\s*primary$/m.test(body)) {
        // The delivery lead's deny surface is the subagent catch-all; its
        // allow-list is AC 3's business.
        expect(denies, `${role}: the lead gates nothing but subagent nesting`).toEqual([
          "subagent",
        ]);
        continue;
      }
      const expected = PERMISSION_CONTRACT[role];
      expect(expected, `${role} has no pinned permission contract`).toBeDefined();
      expect(denies, `${role}: the deny set changed in kind`).toEqual(expected);
    }
  });

  /**
   * The verifier's read grant (bug-verifier-cannot-read-the-tracker-no-allow-side).
   * The role is contracted to read the items it verifies ("runs the gates a
   * review verdict needs and returns expected-vs-observed evidence"), so its
   * reads are granted EXPLICITLY in both spellings and nothing else is granted:
   * a read that silently loses its allow leaves the verifier unable to do half
   * its job, and an allow that widens to a mutating tool would open a write
   * path. The drift guard is this test; the live negative control is the
   * verifier probe in `smoke/opencode-smoke.ts`.
   */
  const VERIFIER_READ_ALLOWS = [
    ...READ_ONLY_TRACKER_TOOLS.map((tool) => `arggon_${tool}`),
    ...READ_ONLY_TRACKER_TOOLS.map((tool) => `arggon_arggon_${tool}`),
  ].sort();

  it("the verifier grants exactly the read-only tracker tools, in both spellings", () => {
    const allowsOf = (body: string): string[] =>
      [...body.matchAll(/action: (\S+)\s+resource: "?([^"\n]+?)"?\s+effect: allow/g)]
        .map((m) => m[1]!)
        .sort();
    const template = readFileSync(
      join(repoRoot, "templates/docs/opencode/agents/arggon-verifier.md"),
      "utf8",
    );
    expect(allowsOf(template)).toEqual(VERIFIER_READ_ALLOWS);
    // No allow entry may name a mutating or maintenance tool: the read grant
    // must not open a write path (`branch` records a branch; `comment` appends
    // to an item body; `create`/`update`/`handoff`/`start`/`cleanup`/`priority`/
    // `sync`/`import_issues` mutate).
    const mutating = new Set([...TRACKER_WRITE_DENIES, ...TRACKER_COMMENT_DENIES]);
    expect(allowsOf(template).filter((action) => mutating.has(action))).toEqual([]);
    // This tree's shipped seam IS the template's rendered bytes (marker
    // inserted by `stampGeneratedContent`), so the grant above is the one this
    // repo's own verifier sessions load — not merely what new adopters get.
    // Render through the real path so the optional `{{AGENT_MODEL_LINE}}`
    // placeholder resolves exactly as `arggon init` would (task-reviewer-per-
    // role-model); the verifier has no model configured in this repo.
    const seam = readFileSync(join(repoRoot, ".opencode/agents/arggon-verifier.md"), "utf8");
    expect(seam).toBe(
      renderGeneratedDoc({
        templatesDir: join(repoRoot, "templates"),
        root: repoRoot,
        template: "docs/opencode/agents/arggon-verifier.md",
        dest: ".opencode/agents/arggon-verifier.md",
        projectName: "ArggonManager",
      }),
    );
  });

  it("agents deny nested subagents and the standards reviewer denies edits (W4 probes)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const maker = readFileSync(join(dir, ".opencode/agents/arggon-maker.md"), "utf8");
    const reviewer = readFileSync(
      join(dir, ".opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    // One nesting level: makers and standards reviewers never launch subagents.
    expect(maker).toMatch(/action: subagent\s+resource: "\*"\s+effect: deny/);
    expect(reviewer).toMatch(/action: subagent\s+resource: "\*"\s+effect: deny/);
    expect(reviewer).toMatch(/action: edit\s+resource: "\*"\s+effect: deny/);
  });

  it("the verifier runs gates; the standards reviewer only reads and hands probes back (task-prover-agent-reviewer-split)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const reviewer = readFileSync(
      join(dir, ".opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    const verifier = readFileSync(join(dir, ".opencode/agents/arggon-verifier.md"), "utf8");

    // The reviewer's contract stops sending it to the terminal for evidence.
    expect(reviewer).not.toContain("read, run tests and inspect freely");
    expect(reviewer).toContain("Do not execute gates");
    expect(reviewer).toContain("Probes needed");

    // The verifier is shell-capable — that is the role — but never a writer of
    // the tree, the history, the tracker or other agents.
    expect(verifier).not.toMatch(/action: shell\s+resource: "\*"/);
    for (const command of ["git commit\\*", "git push\\*", "git merge\\*", "git rebase\\*"]) {
      expect(verifier, command).toMatch(new RegExp(`resource: "${command}"\\s+effect: deny`));
    }
    expect(verifier).toMatch(/action: edit\s+resource: "\*"\s+effect: deny/);
    expect(verifier).toMatch(/action: subagent\s+resource: "\*"\s+effect: deny/);
    for (const action of ["arggon_update", "arggon_start", "arggon_cleanup"]) {
      expect(verifier, action).toMatch(
        new RegExp(`action: ${action}\\s+resource: "\\*"\\s+effect: deny`),
      );
    }
    // Tracker WRITES are denied in both spellings, `comment` included — the
    // verifier hands evidence to its caller instead of posting it.
    for (const action of ["arggon_comment", "arggon_arggon_comment"]) {
      expect(verifier, action).toMatch(
        new RegExp(`action: ${action}\\s+resource: "\\*"\\s+effect: deny`),
      );
    }
    // Tracker READS are granted in both spellings (bug-verifier-cannot-read-
    // the-tracker-no-allow-side) — and the prompt points at the permission
    // block, so "read-only" is config-enforced rather than prose-protected.
    for (const action of VERIFIER_READ_ALLOWS) {
      expect(verifier, action).toMatch(
        new RegExp(`action: ${action}\\s+resource: "\\*"\\s+effect: allow`),
      );
    }
    // The evidence contract a verdict depends on: expected vs observed, and the
    // boundary of what a green gate does not prove.
    expect(verifier).toContain("expected:");
    expect(verifier).toContain("observed:");
    expect(verifier).toContain("does NOT prove");
    expect(verifier).toContain("Never post to the tracker");
  });

  it("agents deny tracker mutations at the tool level, native and MCP spellings (W4 probe)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const maker = readFileSync(join(dir, ".opencode/agents/arggon-maker.md"), "utf8");
    const reviewer = readFileSync(
      join(dir, ".opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    // Probe-verified on real V2 sessions: a native tool action is the
    // normalized `<namespace>_<tool>` (namespace `arggon`), an MCP tool action
    // the normalized `<server>_<tool>` (server `arggon`, tools `arggon_*`).
    for (const action of ["arggon_create", "arggon_arggon_create"]) {
      expect(maker, action).toMatch(
        new RegExp(`action: ${action}\\s+resource: "\\*"\\s+effect: deny`),
      );
    }
    for (const action of [
      "arggon_create",
      "arggon_update",
      "arggon_handoff",
      "arggon_start",
      "arggon_branch",
      "arggon_cleanup",
      "arggon_priority",
      "arggon_sync",
      "arggon_import_issues",
      "arggon_arggon_create",
      "arggon_arggon_update",
      "arggon_arggon_handoff",
    ]) {
      expect(reviewer, action).toMatch(
        new RegExp(`action: ${action}\\s+resource: "\\*"\\s+effect: deny`),
      );
    }
    // arggon_comment is the reviewer's one tracker write: never denied.
    expect(reviewer).not.toMatch(/action: arggon_comment|action: arggon_arggon_comment/);
    expect(maker).not.toMatch(
      /action: arggon_comment|action: arggon_update|action: arggon_handoff|action: arggon_arggon_comment|action: arggon_arggon_update|action: arggon_arggon_handoff/,
    );
    // W4 review: the reviewer cannot run the worktree lifecycle either.
    expect(reviewer).not.toMatch(/action: arggon_comment|action: arggon_arggon_comment/);
  });

  it("the standards reviewer never mutates history: minimal shell gates (W4)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const reviewer = readFileSync(
      join(dir, ".opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    for (const resource of ["git commit*", "git push*", "git merge*", "git rebase*"]) {
      expect(reviewer, resource).toMatch(
        new RegExp(`action: shell\\s+resource: "${resource.replace("*", "\\*")}"\\s+effect: deny`),
      );
    }
    // Read-only inspection stays allowed: only the mutating git verbs are gated.
    expect(reviewer).not.toMatch(/resource: "git (status|diff|log|show)/);
  });

  it("the delivery lead subagent allow-list stays explicit (W4 default)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const lead = readFileSync(join(dir, ".opencode/agents/arggon-delivery-lead.md"), "utf8");
    expect(lead).toMatch(/action: subagent\s+resource: "\*"\s+effect: deny/);
    for (const agent of ["arggon-maker", "arggon-standards-reviewer", "explore"]) {
      expect(lead, agent).toMatch(
        new RegExp(`action: subagent\\s+resource: ${agent}\\s+effect: allow`),
      );
    }
  });

  // AC 3 (spec-agent-rename-019): the allow-list is resource NAMES, so the
  // rename could leave it naming ids that no longer ship — the lead would then
  // be denied every subagent it is supposed to delegate to, with no failure
  // anywhere. Both sides are derived from the shipped templates: the ids from
  // the templates dir, the allow-list from the lead's own frontmatter. Adding a
  // role without allow-listing it (or allow-listing one twice) fails here.
  it("the allow-list cannot drift from the shipped subagent ids (AC 3)", () => {
    const shippedDir = join(repoRoot, "templates/docs/opencode/agents");
    const shipped = readdirSync(shippedDir)
      .filter((f) => f.endsWith(".md"))
      .map((f) => ({
        id: f.replace(/\.md$/, ""),
        isPrimary: /^mode:\s*primary$/m.test(readFileSync(join(shippedDir, f), "utf8")),
      }));
    const primaries = shipped.filter((a) => a.isPrimary);
    expect(primaries, "exactly one shipped agent is the primary").toHaveLength(1);
    const leadId = primaries[0]!.id;

    const dir = tempDir();
    runInit({ dir, force: false });
    const lead = readFileSync(join(dir, ".opencode/agents", `${leadId}.md`), "utf8");
    // Every shipped subagent is dispatchable, plus the read-only `explore`
    // agent — which ships with the client, not with us, so it is named here.
    const expected = [...shipped.filter((a) => a.id !== leadId).map((a) => a.id), "explore"].sort();
    const allowed = [...lead.matchAll(/action: subagent\s+resource: (\S+)\s+effect: allow/g)].map(
      (m) => m[1]!,
    );
    expect(allowed.sort(), "the lead's allow-list must be exactly the shipped subagents").toEqual(
      expected,
    );
    // …and the catch-all deny is still there, so an unlisted id is refused.
    expect(lead).toMatch(/action: subagent\s+resource: "\*"\s+effect: deny/);
    // The lead never delegates to itself.
    expect(allowed).not.toContain(leadId);
  });

  it("the delivery lead contract claims through native start BEFORE dispatch (task-coordinator-claims-through-native-start)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    // Whitespace-flattened so the pins survive any re-wrap of the prose: the
    // contract is a prompt, its wording is not formatting.
    const lead = readFileSync(
      join(dir, ".opencode/agents/arggon-delivery-lead.md"),
      "utf8",
    ).replace(/\s+/g, " ");
    // The claim duty exists at all — this is the step the template used to
    // omit entirely, which left delivery leads hand-rolling worktrees on items
    // that stayed `todo`/unclaimed.
    expect(lead).toContain("**Claim before dispatch.**");
    // …through the NATIVE start with the worktree flag, not the headless CLI
    // and not a bare `update --status in_progress` (that claims no worktree).
    expect(lead).toMatch(/tools\.arggon\.start\(\{\s*id,\s*assignee:[^}]*worktree: true\s*\}\)/);
    expect(lead).not.toMatch(/arggon start <id>/);
    // ORDERING: the claim duty precedes the maker-launch duty, so a delivery
    // lead that reads the duties top-down claims first.
    assertOrder(
      lead,
      "**Claim before dispatch.**",
      "**One maker per item, one worktree per maker.**",
    );
    // The worktree path in the launch prompt is the item's RECORDED path.
    expect(lead).toContain("worktree_path` on the item");
    expect(lead).toContain("as recorded on the item");
    // Prohibitions: no hand-rolled worktree, no maker-first claim, no idle
    // claim — each phrased so a regex cannot pass on a negated quote.
    expect(lead).toContain("Never hand-roll `git worktree add` for a claim");
    expect(lead).toContain("never dispatch a maker as the first claimant");
    expect(lead).toContain("never claim an item you are not dispatching");
    // A start refusal is evidence, not a retry (native refusal semantics).
    expect(lead).toContain("refusal is evidence, not a retry");
    // Router, not a second carrier: the full contract stays in the playbook.
    expect(lead).toContain("`ArggonManager/docs/agents.md` §Orchestration");
    // Pre-existing duty drift the same review caught: background children
    // outlive a headless run, and the verifier role #583 shipped must be both
    // mentioned (duty 4) and dispatchable (allow-list, per docs/agents.md).
    expect(lead).toContain("Launch them **foreground**");
    expect(lead).not.toContain("foreground or background");
    expect(lead).toContain("arggon-verifier");
    expect(lead).toMatch(/action: subagent\s+resource: arggon-verifier\s+effect: allow/);
  });

  it("the docs carrier keeps the claim duty the delivery lead template summarizes", () => {
    // task-coordinator-claims-through-native-start: the template is a summary,
    // `ArggonManager/docs/agents.md` §Orchestration carries the rules. The two
    // must not drift into contradicting each other (the template used to omit
    // the claim entirely, the playbook used to assign it to the maker).
    const flat = readFileSync(join(repoRoot, "ArggonManager/docs/agents.md"), "utf8").replace(
      /\s+/g,
      " ",
    );
    expect(flat).toContain("**Claim before dispatch:**");
    expect(flat).toContain("tools.arggon.start({ id, assignee, worktree: true })");
    expect(flat).not.toContain("each worker claims its item");
    expect(flat).not.toContain("Claim **your** item (`in_progress` + assignee)");
  });

  it("no other carrier tells an agent to claim without a worktree, or to hand-roll one", () => {
    // task-coordinator-claims-through-native-start (review round 2): the claim
    // duty lives in four carriers, and the LAST-loaded ones used to say the
    // opposite. A contract fix in one carrier while the others still say
    // "claim your item" / "git worktree add" manufactures the next drift — the
    // skill reference and AGENTS.md are read BEFORE the first tool call.
    const flat = (rel: string): string =>
      readFileSync(join(repoRoot, ...rel.split("/")), "utf8").replace(/\s+/g, " ");
    const nativeClaim = /tools\.arggon\.start\(\{\s*id,\s*assignee:[^}]*worktree: true\s*\}\)/;

    // 1. the skill reference both agent templates load first
    const skill = flat("skills/arggon-cli/references/orchestration.md");
    // The skill now routes to the canonical contract, not a divergent copy.
    expect(skill).toContain("`ArggonManager/docs/agents.md` §Orchestration");
    const core = flat("ArggonManager/docs/agents.md");
    expect(core).toContain("**Claim before dispatch:**");
    expect(core).toContain("tools.arggon.start({ id, assignee, worktree: true })");
    expect(skill).not.toContain("Claim **your** item (`in_progress` + assignee)");
    // 2. the maker contract: dispatched means already-claimed, never re-claim
    const maker = flat("templates/docs/opencode/agents/arggon-maker.md");
    expect(maker).toContain("Your item is **already claimed**");
    expect(maker).toContain("never re-claim");
    expect(maker).toContain("`ArggonManager/docs/agents.md` §Orchestration");
    expect(maker).not.toContain("Claim your item (`tools.arggon.update`");
    // 3. the ZCode seam (MCP spelling, same duty): the lead role is NOT
    // materialized there anymore (task-zcode-lead-role-belongs-to-the-main-
    // session — ZCode plugin agents are all subagents; the main session IS
    // the delivery lead, per the seam README), so its maker contract is the
    // carrier that keeps the claim duty on the dispatched side.
    const zcodeMaker = flat("templates/docs/zcode/arggon/agents/arggon-maker.md");
    expect(zcodeMaker).toContain("Your item is **already claimed**");
    expect(zcodeMaker).toContain("never re-claim");
    expect(zcodeMaker).not.toContain("Claim your item (`arggon_update`");
    // The agent DESCRIPTION is a carrier too — "claims exactly one item" is what
    // told a reader the maker is the claimant.
    expect(maker).not.toContain("claims exactly one item");
    expect(zcodeMaker).not.toContain("claims exactly one item");
    // 4. this repo's own AGENTS.md — the bare-update claim bullet and the
    // hand-rolled `git worktree add` bullet are what every session here loads.
    const agents = flat("AGENTS.md");
    expect(agents).toMatch(nativeClaim);
    expect(agents).toContain("worktree_path");
    // The INSTRUCTION is gone, not the string: the replacement still names
    // `git worktree add` in order to forbid it.
    expect(agents).not.toContain("git worktree add ../<repo>-<item-id>");
    expect(agents).not.toContain("create one per item with");
    expect(agents).not.toContain("--status in_progress --assignee");
  });

  it("the generated seam carries the minimal shell gates without breaking ordinary sessions (W4)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const raw = readFileSync(join(dir, "opencode.jsonc"), "utf8");
    const parsed = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, "")) as {
      permissions?: Array<{ action?: string; resource?: string; effect?: string }>;
    };
    // The deny/allow ordering is load-bearing: OpenCode selects rules with
    // `findLast`, so the lease-checked spellings are re-allowed AFTER the broad
    // `git push --force*` deny (bug-force-push-gate-blocks-the-rebase-path-the-
    // lead-must-use). The discriminator itself — what each spelling resolves to
    // — is pinned in `opencode-force-push.test.ts`; this test pins the shipped
    // list and its order.
    expect(parsed.permissions).toEqual([
      { action: "shell", resource: "git commit --no-verify*", effect: "deny" },
      { action: "shell", resource: "git push --force*", effect: "deny" },
      { action: "shell", resource: "git push -f*", effect: "deny" },
      // bug-force-push-gate-blocks-the-rebase-path-the-lead-must-use: the
      // lease-checked spellings a rebase push needs — permitted, but only
      // after the deny above, never by narrowing it.
      { action: "shell", resource: "git push --force-with-lease *", effect: "allow" },
      { action: "shell", resource: "git push --force-with-lease=*", effect: "allow" },
      { action: "shell", resource: "git push --force-if-includes *", effect: "allow" },
      // bug-force-push-gate-misses-refspec-plus: `git push origin +main` is a
      // force push in refspec spelling; mid-pattern glob, best-effort like
      // its siblings — and last, so it stays refused even next to a lease flag.
      { action: "shell", resource: "git push *+*", effect: "deny" },
    ]);
    // Non-breaking by construction: the base policy stays allow-all — a global
    // `ask`/deny-all would block ordinary and headless sessions.
    for (const rule of parsed.permissions ?? []) {
      expect(rule.resource, JSON.stringify(rule)).not.toBe("*");
      expect(["allow", "deny"], JSON.stringify(rule)).toContain(rule.effect);
    }
  });

  it("records x-generated provenance for every seam file", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const config = readConventionConfig(dir);
    expect(config.generated["opencode.jsonc"]?.template).toBe("docs/opencode.jsonc");
    expect(config.generated[".opencode/agents/arggon-delivery-lead.md"]?.template).toBe(
      "docs/opencode/agents/arggon-delivery-lead.md",
    );
    expect(config.generated[".opencode/commands/arggon-next.md"]?.template).toBe(
      "docs/opencode/commands/arggon-next.md",
    );
  });
});

describe("opencode seam: conditional config", () => {
  // All four shapes V2 discovers: any non-arggon config at any of them wins
  // (MAJOR-1 + MINOR-3, PR #322 review).
  const ADOPTER_SHAPES = [
    "opencode.json",
    "opencode.jsonc",
    ".opencode/opencode.json",
    ".opencode/opencode.jsonc",
  ];

  for (const shape of ADOPTER_SHAPES) {
    it(`does not write opencode.jsonc when the adopter has ${shape}`, () => {
      const dir = tempDir();
      mkdirSync(dirname(join(dir, shape)), { recursive: true });
      const adopterBytes = `{ "adopter": "${shape}" }\n`;
      writeFileSync(join(dir, ...shape.split("/")), adopterBytes, "utf8");
      const proc = runCli(["init", dir, "--json"]);
      expect(proc.status).toBe(0);
      const body = JSON.parse(proc.stdout) as {
        created: string[];
        updated: string[];
        skipped: string[];
      };
      expect(body.created).not.toContain("opencode.jsonc");
      expect(body.updated).not.toContain("opencode.jsonc");
      expect(body.skipped).toContain("opencode.jsonc");
      // The adopter's config keeps its exact bytes, wherever it lives.
      expect(readFileSync(join(dir, ...shape.split("/")), "utf8")).toBe(adopterBytes);
      if (shape !== "opencode.jsonc") {
        expect(existsSync(join(dir, "opencode.jsonc"))).toBe(false);
      }
      // The rest of the seam is still generated.
      expect(body.created).toContain(".opencode/agents/arggon-maker.md");
      expect(readConventionConfig(dir).generated["opencode.jsonc"]).toBeUndefined();
    });
  }

  // MAJOR-1 regression (PR #322 review): an adopter `.opencode/` config added
  // AFTER init used to be shadowed by our own root `opencode.jsonc`
  // (findOpenCodeConfig returned the first existing candidate), so generation
  // continued and the adopter config was ignored. It must present-skip and
  // leave every byte untouched.
  for (const shape of [".opencode/opencode.json", ".opencode/opencode.jsonc"]) {
    it(`present-skips ${shape} added after init while our root opencode.jsonc exists`, () => {
      const dir = tempDir();
      runInit({ dir, force: false });
      const ours = readFileSync(join(dir, "opencode.jsonc"), "utf8");
      expect(ours).toContain("generated by `arggon init`");
      mkdirSync(join(dir, ".opencode"), { recursive: true });
      const adopterBytes = `{ "adopter": "${shape}" }\n`;
      writeFileSync(join(dir, ...shape.split("/")), adopterBytes, "utf8");
      const proc = runCli(["init", dir, "--json"]);
      expect(proc.status).toBe(0);
      const body = JSON.parse(proc.stdout) as { updated: string[]; skipped: string[] };
      expect(body.updated).not.toContain("opencode.jsonc");
      expect(body.skipped).toContain("opencode.jsonc");
      expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(ours);
      expect(readFileSync(join(dir, ...shape.split("/")), "utf8")).toBe(adopterBytes);
    });
  }

  it("present-skips our generated config once the signature is removed (bytes untouched)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const generated = readFileSync(join(dir, "opencode.jsonc"), "utf8");
    const rewritten = generated.replace(
      "generated by `arggon init`",
      "hand-written by the adopter",
    );
    expect(rewritten).not.toBe(generated);
    writeFileSync(join(dir, "opencode.jsonc"), rewritten, "utf8");
    const proc = runCli(["init", dir, "--json"]);
    expect(proc.status).toBe(0);
    const body = JSON.parse(proc.stdout) as {
      updated: string[];
      modified: string[];
      skipped: string[];
    };
    expect(body.skipped).toContain("opencode.jsonc");
    expect(body.updated).not.toContain("opencode.jsonc");
    expect(body.modified).not.toContain("opencode.jsonc");
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(rewritten);
  });

  it("does not claim an adopter config that merely mentions the signature (NIT-12)", () => {
    const dir = tempDir();
    // The phrase sits in a string value, NOT on the leading comment line. The
    // old substring-anywhere check claimed this file as arggon's, so
    // findOpenCodeConfig returned null and the destination degraded to
    // `modified-skip` instead of the adopter-present `present-skip`.
    const adopterBytes = [
      "{",
      "  // hand-written adopter config",
      '  "note": "not generated by `arggon init`",',
      '  "formatter": false',
      "}",
      "",
    ].join("\n");
    writeFileSync(join(dir, "opencode.jsonc"), adopterBytes, "utf8");
    const dry = runCli(["init", dir, "--dry-run", "--json"]);
    expect(dry.status).toBe(0);
    const body = JSON.parse(dry.stdout) as {
      plan: Array<{ dest: string; decision: string }>;
      skipped: string[];
    };
    expect(body.plan.find((e) => e.dest === "opencode.jsonc")?.decision).toBe("present-skip");
    expect(body.skipped).toContain("opencode.jsonc");
    // A real run leaves the adopter's bytes untouched.
    const real = runCli(["init", dir, "--json"]);
    expect(real.status).toBe(0);
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(adopterBytes);
  });

  // F1 (PR #332 review, restored by bug-seam-signature-anchor-regressed): the
  // anchor only trusts the signature within the file's first two lines — the
  // generated template is `{` on line 1 with its signature comment on line 2.
  // A config whose ONLY signature mention sits in a comment below JSON content
  // is an adopter config, not ours.
  it("does not claim a config whose signature comment sits below JSON content (F1)", () => {
    const dir = tempDir();
    const adopterBytes = [
      "{",
      '  "adopter": true,',
      '  // "generated by `arggon init`" is what arggon writes; this file is mine',
      '  "formatter": false',
      "}",
      "",
    ].join("\n");
    writeFileSync(join(dir, "opencode.jsonc"), adopterBytes, "utf8");
    expect(findOpenCodeConfig(dir)).toBe("opencode.jsonc");
    const dry = runCli(["init", dir, "--dry-run", "--json"]);
    expect(dry.status).toBe(0);
    const body = JSON.parse(dry.stdout) as {
      plan: Array<{ dest: string; decision: string }>;
      skipped: string[];
    };
    expect(body.plan.find((e) => e.dest === "opencode.jsonc")?.decision).toBe("present-skip");
    expect(body.skipped).toContain("opencode.jsonc");
    // A real run leaves the adopter's bytes untouched.
    const real = runCli(["init", dir, "--json"]);
    expect(real.status).toBe(0);
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(adopterBytes);
  });

  // bug-seam-signature-anchor-regressed literal repro: the signature comment
  // sits on line 2 but BELOW JSON content on line 1, so it is inside the
  // two-line window yet is not the generated shape (`{` on line 1). The merged
  // two-line anchor alone still claimed this file; the opener guard must not.
  it("does not claim the 2-line below-JSON repro: JSON on line 1, signature on line 2", () => {
    const dir = tempDir();
    const adopterBytes = ['{ "formatter": true }', "// generated by `arggon init`", ""].join("\n");
    writeFileSync(join(dir, "opencode.jsonc"), adopterBytes, "utf8");
    expect(findOpenCodeConfig(dir)).toBe("opencode.jsonc");
    const dry = runCli(["init", dir, "--dry-run", "--json"]);
    expect(dry.status).toBe(0);
    const body = JSON.parse(dry.stdout) as {
      plan: Array<{ dest: string; decision: string }>;
      skipped: string[];
    };
    expect(body.plan.find((e) => e.dest === "opencode.jsonc")?.decision).toBe("present-skip");
    expect(body.skipped).toContain("opencode.jsonc");
    const real = runCli(["init", dir, "--json"]);
    expect(real.status).toBe(0);
    expect(readFileSync(join(dir, "opencode.jsonc"), "utf8")).toBe(adopterBytes);
  });

  // F1 positive half: the generated shape (line-1 `{`, line-2 signature
  // comment) stays inside the window, so arggon's own file is still
  // recognized and silently regenerated rather than present-skipped — on LF
  // and CRLF alike.
  for (const eol of ["\n", "\r\n"]) {
    it(`still claims the generated line-2 signature comment (${eol === "\n" ? "LF" : "CRLF"})`, () => {
      const dir = tempDir();
      runInit({ dir, force: false });
      const generated = readFileSync(join(dir, "opencode.jsonc"), "utf8");
      const crlf = generated.replace(/\r?\n/g, eol);
      writeFileSync(join(dir, "opencode.jsonc"), crlf, "utf8");
      expect(crlf.split(/\r?\n/, 2)[1]).toContain("generated by `arggon init`");
      expect(findOpenCodeConfig(dir)).toBeNull();
      const proc = runCli(["init", dir, "--json"]);
      expect(proc.status).toBe(0);
      const body = JSON.parse(proc.stdout) as { updated: string[]; skipped: string[] };
      expect(body.updated).toContain("opencode.jsonc");
      expect(body.skipped).not.toContain("opencode.jsonc");
    });
  }

  it("generates opencode.jsonc again when the adopter config disappears", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "opencode.json"), "{}\n", "utf8");
    runCli(["init", dir, "--json"]);
    rmSync(join(dir, "opencode.json"));
    const proc = runCli(["init", dir, "--json"]);
    expect(proc.status).toBe(0);
    expect(existsSync(join(dir, "opencode.jsonc"))).toBe(true);
  });

  it("findOpenCodeConfig detects root and .opencode shapes in order", () => {
    const dir = tempDir();
    expect(findOpenCodeConfig(dir)).toBeNull();
    mkdirSync(join(dir, ".opencode"), { recursive: true });
    writeFileSync(join(dir, ".opencode/opencode.json"), "{}\n", "utf8");
    expect(findOpenCodeConfig(dir)).toBe(".opencode/opencode.json");
    writeFileSync(join(dir, "opencode.jsonc"), "{}\n", "utf8");
    expect(findOpenCodeConfig(dir)).toBe("opencode.jsonc");
  });
});

describe("opencode seam: provenance on re-runs", () => {
  it("re-runs refresh untouched seam files and skip adopter-modified ones", () => {
    const dir = tempDir();
    runCli(["init", dir, "--json"]);
    const agentPath = join(dir, ".opencode/agents/arggon-maker.md");
    const original = readFileSync(agentPath, "utf8");
    // Untouched: a second run reports it as updated (regenerated silently).
    const second = runCli(["init", dir, "--json"]);
    const secondBody = JSON.parse(second.stdout) as { updated: string[]; modified: string[] };
    expect(secondBody.updated).toContain(".opencode/agents/arggon-maker.md");
    expect(secondBody.modified).toEqual([]);
    // Adopter-modified: kept as-is and reported.
    writeFileSync(agentPath, `${original}\n<!-- mine -->\n`, "utf8");
    const third = runCli(["init", dir, "--json"]);
    const thirdBody = JSON.parse(third.stdout) as { modified: string[]; skipped: string[] };
    expect(thirdBody.modified).toContain(".opencode/agents/arggon-maker.md");
    expect(thirdBody.skipped).toContain(".opencode/agents/arggon-maker.md");
    expect(readFileSync(agentPath, "utf8")).toBe(`${original}\n<!-- mine -->\n`);
  });

  it("--backup round-trips a modified seam file (archive + regenerate)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const rel = ".opencode/agents/arggon-maker.md";
    const dest = join(dir, ...rel.split("/"));
    const original = readFileSync(dest, "utf8");
    const edited = `${original}\nADOPTER EDIT\n`;
    writeFileSync(dest, edited, "utf8");
    const proc = runCli(["init", dir, "--backup", "--json"]);
    expect(proc.status).toBe(0);
    const body = JSON.parse(proc.stdout) as {
      updated: string[];
      modified: string[];
      backedUp: string[];
      skipped: string[];
    };
    expect(body.modified).toContain(rel);
    expect(body.backedUp).toContain(rel);
    expect(body.updated).not.toContain(rel);
    expect(body.skipped).not.toContain(rel);
    // The adopter's bytes survive in the dated archive...
    const date = new Date().toISOString().slice(0, 10);
    expect(readFileSync(join(dir, "backup", date, ...rel.split("/")), "utf8")).toBe(edited);
    // ...and the destination is regenerated from the template.
    expect(readFileSync(dest, "utf8")).toBe(original);
  });
});

describe("opencode seam: bundled plugin (W2/W3)", () => {
  it("vendors the single-file dependency-free bundle with provenance (W3)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const raw = readFileSync(join(dir, ...SEAM_PLUGIN.split("/")), "utf8");
    expect(raw.startsWith(`// arggon:generated template="${SEAM_PLUGIN_SOURCE}"\n`)).toBe(true);
    expect(raw).toContain('id: "arggon"');
    // W3: @arggondev/lib is inlined (no npm dependency), the optional
    // @opencode/plugin sugar and the MCP auto-registration are gone.
    expect(raw).toContain('__arggonModules.set("lib/src/index.ts"');
    expect(raw).not.toContain("@opencode/plugin");
    expect(raw).not.toContain('"arggon", "mcp"');
    const config = readConventionConfig(dir);
    expect(config.generated[SEAM_PLUGIN]?.template).toBe(SEAM_PLUGIN_SOURCE);
  });

  it("stays in byte parity with its single source (modulo the generated marker)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const source = readFileSync(join(repoRoot, SEAM_PLUGIN_SOURCE), "utf8");
    const expected = stampGeneratedContent(SEAM_PLUGIN, SEAM_PLUGIN_SOURCE, source);
    expect(readFileSync(join(dir, ...SEAM_PLUGIN.split("/")), "utf8")).toBe(expected);
  });

  it("re-runs refresh the untouched plugin and re-vendor an edited one (derived artifact, bug-stale-vendored-plugin-copy)", () => {
    const dir = tempDir();
    runCli(["init", dir, "--json"]);
    const dest = join(dir, ...SEAM_PLUGIN.split("/"));
    const original = readFileSync(dest, "utf8");
    const second = runCli(["init", dir, "--json"]);
    const secondBody = JSON.parse(second.stdout) as { updated: string[]; modified: string[] };
    expect(secondBody.updated).toContain(SEAM_PLUGIN);
    expect(secondBody.modified).toEqual([]);
    writeFileSync(dest, `${original}\n// adopter edit\n`, "utf8");
    const third = runCli(["init", dir, "--json"]);
    const thirdBody = JSON.parse(third.stdout) as {
      modified: string[];
      skipped: string[];
      updated: string[];
    };
    // The vendored plugin is a gitignored DERIVED copy of the committed
    // bundle: a byte divergence re-vendors it (and refreshes its state)
    // instead of reporting adopter-modified — a stale copy here is what broke
    // the OpenCode TUI load with a missing export.
    expect(thirdBody.updated).toContain(SEAM_PLUGIN);
    expect(thirdBody.modified).not.toContain(SEAM_PLUGIN);
    expect(thirdBody.skipped).not.toContain(SEAM_PLUGIN);
    expect(readFileSync(dest, "utf8")).toBe(original);
  });

  it("--backup does not archive the plugin — it re-vendors like a plain run", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const dest = join(dir, ...SEAM_PLUGIN.split("/"));
    const original = readFileSync(dest, "utf8");
    const edited = `${original}\nADOPTER EDIT\n`;
    writeFileSync(dest, edited, "utf8");
    const proc = runCli(["init", dir, "--backup", "--json"]);
    expect(proc.status).toBe(0);
    const body = JSON.parse(proc.stdout) as {
      updated: string[];
      modified: string[];
      backedUp: string[];
    };
    expect(body.updated).toContain(SEAM_PLUGIN);
    expect(body.modified).not.toContain(SEAM_PLUGIN);
    expect(body.backedUp).not.toContain(SEAM_PLUGIN);
    expect(readFileSync(dest, "utf8")).toBe(original);
  });
});

describe("opencode seam: vendored TUI entry (W5)", () => {
  it("vendors tui.tsx verbatim with provenance and no package import", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const raw = readFileSync(join(dir, ...SEAM_TUI.split("/")), "utf8");
    expect(raw.startsWith(`// arggon:generated template="${SEAM_TUI_SOURCE}"\n`)).toBe(true);
    // The runtime resolves solid-js itself; the board surface comes from the
    // vendored bundle through a relative import (dependency-less adopter tree).
    expect(raw).toContain('from "solid-js"');
    expect(raw).toContain('from "./index.ts"');
    expect(raw).not.toContain('from "@opencode/plugin');
    expect(raw).not.toContain('from "@arggondev/lib');
    expect(raw).toContain('append: "session.panel"');
    const config = readConventionConfig(dir);
    expect(config.generated[SEAM_TUI]?.template).toBe(SEAM_TUI_SOURCE);
  });

  it("stays in byte parity with its source and refreshes on re-run", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const source = readFileSync(join(repoRoot, SEAM_TUI_SOURCE), "utf8");
    expect(readFileSync(join(dir, ...SEAM_TUI.split("/")), "utf8")).toBe(
      stampGeneratedContent(SEAM_TUI, SEAM_TUI_SOURCE, source),
    );
    const second = runCli(["init", dir, "--json"]);
    const secondBody = JSON.parse(second.stdout) as { updated: string[]; modified: string[] };
    expect(secondBody.updated).toContain(SEAM_TUI);
    expect(secondBody.modified).toEqual([]);
  });
});

describe("opencode seam: marker stamping", () => {
  it("takes the YAML frontmatter marker from the named helper (NIT-11)", () => {
    const marker = generatedYamlMarker("opencode/agents/example.md");
    expect(marker).toBe('# arggon:generated template="opencode/agents/example.md"');
    const out = stampGeneratedContent(
      ".opencode/agents/example.md",
      "opencode/agents/example.md",
      "---\nmode: subagent\n---\nbody\n",
    );
    expect(out.startsWith(`---\n${marker}\n`)).toBe(true);
  });

  it("shipped OpenCode templates carry no marker — the emitter owns provenance (task-seam-nits-v1-schema-and-marker)", () => {
    // The seam of PR #754 carried the maker/verifier marker twice: both
    // templates had copied generator output back into themselves, and
    // `stampGeneratedContent` stamped a second marker on top. A template is a
    // source, never a provenance carrier — this is the guard at the root,
    // where the emitted bytes alone cannot tell author from stamp.
    for (const sub of ["agents", "commands"]) {
      const dir = join(repoRoot, "templates/docs/opencode", sub);
      for (const file of readdirSync(dir)
        .filter((f) => f.endsWith(".md"))
        .sort()) {
        const markers = readFileSync(join(dir, file), "utf8")
          .split("\n")
          .filter((line) => line.includes("arggon:generated"));
        expect(
          markers,
          `templates/docs/opencode/${sub}/${file}: the emitter owns the marker, not the template`,
        ).toEqual([]);
      }
    }
  });

  it("emits exactly one frontmatter marker per OpenCode agent and command (task-seam-nits-v1-schema-and-marker)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const markerLines = (path: string): string[] =>
      readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.includes("arggon:generated"));
    for (const sub of ["agents", "commands"]) {
      for (const file of readdirSync(join(dir, ".opencode", sub))
        .filter((f) => f.endsWith(".md"))
        .sort()) {
        const rel = `.opencode/${sub}/${file}`;
        // The marker names the template root-relative source (`docs/` stripped
        // by the generator), so `.opencode/…` → `opencode/…`.
        const expected = [generatedYamlMarker(rel.replace(/^\./, ""))];
        expect(markerLines(join(dir, ...rel.split("/"))), `${rel} (fresh init)`).toEqual(expected);
        expect(markerLines(join(repoRoot, ...rel.split("/"))), `${rel} (committed seam)`).toEqual(
          expected,
        );
      }
    }
  });

  it("stamps a TypeScript destination with a // provenance marker (W2 plugin)", () => {
    const out = stampGeneratedContent(SEAM_PLUGIN, SEAM_PLUGIN_SOURCE, "export default {}\n");
    expect(out).toBe(`// arggon:generated template="${SEAM_PLUGIN_SOURCE}"\nexport default {}\n`);
  });

  it("stamps a CRLF frontmatter template frontmatter-first (NIT-9)", () => {
    const out = stampGeneratedContent(
      ".opencode/agents/example.md",
      "opencode/agents/example.md",
      "---\r\nmode: subagent\r\n---\r\nbody\r\n",
    );
    expect(
      out.startsWith(
        '---\r\n# arggon:generated template="opencode/agents/example.md"\r\nmode: subagent\r\n',
      ),
    ).toBe(true);
  });
});

describe("opencode seam: methodology commands and skill references (W5)", () => {
  /** Methodology prompt templates (plan-opencode2-009 T14; adopt W3). */
  const METHODOLOGY_COMMANDS = [
    ".opencode/commands/arggon-adr.md",
    ".opencode/commands/arggon-explore.md",
    ".opencode/commands/arggon-playbook.md",
    ".opencode/commands/arggon-spec.md",
    ".opencode/commands/arggon-adopt.md",
  ];
  /** Bundled arggon-cli skill references (progressive disclosure). */
  const SKILL_REFERENCES = [
    ".agents/skills/arggon-cli/references/exploration.md",
    ".agents/skills/arggon-cli/references/json-contract.md",
    ".agents/skills/arggon-cli/references/methodology.md",
    ".agents/skills/arggon-cli/references/orchestration.md",
    ".agents/skills/arggon-cli/references/pitfalls.md",
  ];
  /** Bundled source -> destination, for the parity assertions. */
  function sourceOf(dest: string): string {
    return dest.replace(".agents/skills/", "skills/");
  }
  function markerOf(rel: string): string {
    // Docs templates are stamped with their templates/docs-relative id.
    return rel.startsWith(".opencode/")
      ? rel.replace(".opencode/", "opencode/")
      : rel.replace(".agents/skills/", "skills/");
  }

  it("creates the four methodology commands frontmatter-first, with provenance and no shell blocks", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const config = readConventionConfig(dir);
    for (const rel of METHODOLOGY_COMMANDS) {
      const raw = readFileSync(join(dir, ...rel.split("/")), "utf8");
      expect(raw.startsWith(`---\n# arggon:generated template="${markerOf(rel)}"\n`), rel).toBe(
        true,
      );
      // Prompt templates only: no shell-substitution blocks with argument
      // placeholders — the agent runs the CLI through its shell tool under
      // permissions.
      expect(raw, rel).not.toMatch(/!`/);
      expect(raw, rel).toContain("$ARGUMENTS");
      expect(config.generated[rel]?.template, rel).toBe(`docs/${markerOf(rel)}`);
    }
  });

  it("drives the native arggon tools, never the headless adapter (W3)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const read = (rel: string): string => readFileSync(join(dir, ...rel.split("/")), "utf8");
    const commands = readdirSync(join(dir, ".opencode/commands"));
    expect(commands.length).toBeGreaterThanOrEqual(11);
    for (const name of commands) {
      const body = read(`.opencode/commands/${name}`);
      expect(body, name).toContain("$ARGUMENTS");
      // Prompt templates only: no V2 shell blocks.
      expect(body, name).not.toMatch(/!`/);
      // No CLI-driving prose in the default path: `arggon <subcommand>`
      // invocations belong to the headless adapter (bootstrap/CI), not here.
      expect(body, name).not.toMatch(
        /(^|[^.\w-])arggon (next|start|done|handoff|review|status|spec|adr|explore|playbook|adopt|stack|branch|create|update|validate|show|list|mcp)\b/,
      );
    }
    expect(read(".opencode/commands/arggon-done.md")).toContain("tools.arggon.update");
    expect(read(".opencode/commands/arggon-spec.md")).toContain("tools.arggon.validate");
    expect(read(".opencode/commands/arggon-explore.md")).toContain("tools.arggon.create");
    expect(read(".opencode/commands/arggon-playbook.md")).toContain("tools.arggon.create");
    expect(read(".opencode/commands/arggon-adopt.md")).toContain("tools.arggon.create");
    expect(read(".opencode/commands/arggon-adr.md")).toContain("docs/engineering.md");
  });

  it("every generated command carries valid V2 frontmatter (description; agent/subagent where they apply)", () => {
    // The smoke harness runs command BODIES as prompts (it cannot exercise the
    // V2 command loader headless); this test closes the frontmatter flank:
    // schema-valid fields, the W3 agent placements and subagent mode.
    const dir = tempDir();
    runInit({ dir, force: false });
    const frontmatter = (rel: string): Record<string, string> => {
      const raw = readFileSync(join(dir, ...rel.split("/")), "utf8");
      const match = /^---\n([\s\S]*?)\n---\n/.exec(raw);
      expect(match, rel).not.toBeNull();
      const fields: Record<string, string> = {};
      for (const line of match![1].split("\n")) {
        const kv = /^([a-z_]+):\s*(.+)$/.exec(line);
        if (kv !== null) fields[kv[1]] = kv[2];
      }
      return fields;
    };
    for (const name of readdirSync(join(dir, ".opencode/commands")).sort()) {
      const rel = `.opencode/commands/${name}`;
      const fields = frontmatter(rel);
      expect(fields.description, rel).toBeTruthy();
      if (fields.agent !== undefined) {
        expect(["arggon-delivery-lead", "arggon-standards-reviewer"], rel).toContain(fields.agent);
      }
      if (fields.subagent !== undefined) expect(fields.subagent, rel).toBe("true");
    }
    expect(frontmatter(".opencode/commands/arggon-done.md").agent).toBe("arggon-delivery-lead");
    expect(frontmatter(".opencode/commands/arggon-adopt.md").agent).toBe("arggon-delivery-lead");
    expect(frontmatter(".opencode/commands/arggon-review.md").agent).toBe(
      "arggon-standards-reviewer",
    );
    expect(frontmatter(".opencode/commands/arggon-review.md").subagent).toBe("true");
  });

  it("creates the skill references with provenance and byte parity against their sources", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const config = readConventionConfig(dir);
    for (const rel of SKILL_REFERENCES) {
      const source = sourceOf(rel);
      const sourceBytes = readFileSync(join(repoRoot, ...source.split("/")), "utf8");
      expect(readFileSync(join(dir, ...rel.split("/")), "utf8"), rel).toBe(
        stampGeneratedContent(rel, source, sourceBytes),
      );
      expect(config.generated[rel]?.template, rel).toBe(source);
    }
    // The umbrella points at every reference (V2 advertises the paths; the
    // model reads them on demand).
    const umbrella = readFileSync(join(dir, ".agents/skills/arggon-cli/SKILL.md"), "utf8");
    for (const rel of SKILL_REFERENCES) {
      expect(umbrella, rel).toContain(rel.split("/").slice(-2).join("/"));
    }
  });

  it("re-runs refresh untouched references and skip adopter-modified ones (--backup round-trip)", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const rel = ".agents/skills/arggon-cli/references/methodology.md";
    const dest = join(dir, ...rel.split("/"));
    const original = readFileSync(dest, "utf8");
    const second = runCli(["init", dir, "--json"]);
    const secondBody = JSON.parse(second.stdout) as { updated: string[]; modified: string[] };
    expect(secondBody.updated).toContain(rel);
    expect(secondBody.modified).toEqual([]);
    const edited = `${original}\nADOPTER EDIT\n`;
    writeFileSync(dest, edited, "utf8");
    const third = runCli(["init", dir, "--json"]);
    const thirdBody = JSON.parse(third.stdout) as { modified: string[]; skipped: string[] };
    expect(thirdBody.modified).toContain(rel);
    expect(thirdBody.skipped).toContain(rel);
    expect(readFileSync(dest, "utf8")).toBe(edited);
    const fourth = runCli(["init", dir, "--backup", "--json"]);
    expect(fourth.status).toBe(0);
    const fourthBody = JSON.parse(fourth.stdout) as { updated: string[]; backedUp: string[] };
    expect(fourthBody.backedUp).toContain(rel);
    expect(fourthBody.updated).not.toContain(rel);
    const date = new Date().toISOString().slice(0, 10);
    expect(readFileSync(join(dir, "backup", date, ...rel.split("/")), "utf8")).toBe(edited);
    expect(readFileSync(dest, "utf8")).toBe(original);
  });
});

/**
 * The behavioral carrier change (ADR 0024 §2, spec-friction-capture-020
 * §The trigger and its visibility, plan task T6 / task-friction-trigger-carrier).
 *
 * The trigger lives in the GENERATED AGENT FILES, not only in a skill reference:
 * `deftai/directive#3633` shipped a sanctioned escalation skill and an agent that
 * was actively escalating and following the rule that pointed at it still missed
 * it — the friction was "absorbed into the session", which is silent loss and
 * looks like success. A capability in the wrong place is absent.
 *
 * Note on the file names: the ADR and the spec were written against the
 * pre-rename ids (`arggon-worker` → `arggon-maker`, `arggon-coordinator` →
 * `arggon-delivery-lead`, ADR 0021 §6.2a′). The seam ships the renamed files, and
 * the family drift guard (cli/src/adopter-template-invariant-drift.test.ts) fails
 * on a retired id, so these two are the ADR's two files at their current ids.
 */
describe("friction trigger in the generated agent files (ADR 0024 §2)", () => {
  const MAKER = ".opencode/agents/arggon-maker.md";
  const LEAD = ".opencode/agents/arggon-delivery-lead.md";

  it("stamps the marked block with the running arggon version in both agent files", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    for (const rel of [MAKER, LEAD]) {
      const text = readFileSync(join(dir, ...rel.split("/")), "utf8");
      expect(text, rel).toContain(
        `<!-- arggon:friction-trigger begin triggerVersion=${arggonVersion()} -->`,
      );
      expect(text, rel).toContain("<!-- arggon:friction-trigger end -->");
      // The carve-out itself: friction in ArggonManager itself is not adoptable
      // work, so an agent must neither work around it nor file it locally.
      expect(text, rel).toContain("not adoptable work");
      expect(text, rel).toContain("do not file it in this repo's tracker");
      // Both modes the trigger names, so the workflow is derivable from this file
      // alone (the EVALS.md E19 case: the `deftai` lesson as a regression test).
      expect(text, rel).toContain('arggon friction "<one line>" --command "<argv shape>"');
      expect(text, rel).toContain("arggon friction --report");
    }
  });

  it("x-friction: false does not strip the trigger from the generated agent file", () => {
    // ADR 0024 §3: opt-out gates CAPTURE, never discoverability. An adopter who
    // turned capture off must still be able to find the channel again, and an
    // agent that cannot see the rule cannot tell the user it exists.
    const dir = tempDir();
    runInit({ dir, force: false });
    const statePath = join(dir, "ArggonManager/.convention.yml");
    appendFileSync(statePath, "\nx-friction: false\n", "utf8");
    // Fresh generation with the opt-out in force: the files are deleted so the
    // next init writes them from the current template, exactly as an adopter's
    // first post-opt-out run would.
    rmSync(join(dir, ...MAKER.split("/")), { force: true });
    rmSync(join(dir, ...LEAD.split("/")), { force: true });
    const second = runCli(["init", dir, "--json"]);
    expect(second.status).toBe(0);
    for (const rel of [MAKER, LEAD]) {
      const text = readFileSync(join(dir, ...rel.split("/")), "utf8");
      expect(text, rel).toContain("arggon:friction-trigger begin");
      expect(text, rel).toContain("arggon friction --report");
    }
    // The opt-out is genuinely in effect — the rule survives it anyway.
    const env = { ARGGON_STATE_DIR: join(dir, "state") };
    const report = runCli(["friction", "--report", "--json"], dir, { env });
    expect(report.status).toBe(0);
    expect(JSON.parse(report.stdout)).toMatchObject({ report: true, optedOut: true });
    const capture = runCli(
      ["friction", "a probe", "--command", "friction --report", "--json"],
      dir,
      {
        env,
      },
    );
    expect(capture.status).toBe(0);
    expect(JSON.parse(capture.stdout)).toMatchObject({ optedOut: true });
  });
});

describe("verdict carries the verifier's evidence (task-verdict-carries-verifier-evidence)", () => {
  const LEAD = ".opencode/agents/arggon-delivery-lead.md";

  it("the rendered lead agent file carries the verdict evidence duty", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    const lead = readFileSync(join(dir, ...LEAD.split("/")), "utf8").replace(/\s+/g, " ");
    expect(lead).toContain("When you post the verdict, paste the verifier's evidence");
    expect(lead).toContain("blocks verbatim below the `verdict:` and `reviewed:` lines");
    expect(lead).toContain("one per probe");
    expect(lead).toContain("`### <what it proves>`, `command:`, `expected:`");
    expect(lead).toContain("`observed:`, `exit:`, `does NOT prove:`");
    expect(lead).toContain("paste, do not retype, summarize");
    expect(lead).toContain("or edit them");
    expect(lead).toContain("when no verifier ran, say so in one line");
    expect(lead).toContain("`npm run loop:report` counts");
    expect(lead).toContain("lines that start with the grammar tokens");
    expect(lead).toContain("No new format, and the");
    expect(lead).toContain("verifier still has no tracker write");
  });
});
