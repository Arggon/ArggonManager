import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync as _mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { checksumOf, renderDocPlaceholders, renderGeneratedDoc } from "./docs.js";
import { runInit } from "./init.js";
import {
  assertValidOpenCodeModel,
  InvalidOpenCodeModelError,
  readOpenCodeAgentModels,
} from "./opencode-agent-model.js";
import { readConventionConfig } from "@arggondev/lib";
import { runCli as runCliBase } from "./test-spawn.js";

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
const REVIEWER_MODEL = "opencode-go/deepseek-v4.1-flash";
const REVIEWER_DEST = ".opencode/agents/arggon-standards-reviewer.md";
const VERIFIER_DEST = ".opencode/agents/arggon-verifier.md";

/** Pre-change (origin/main) generated agent bytes, pinned by sha256. */
const BASE_AGENT_HASHES: Record<string, string> = {
  ".opencode/agents/arggon-delivery-lead.md":
    "5d8cf11ee4eb13290444e681a3310bf279ab181412de1f4481fc21bbe9ab5f24",
  ".opencode/agents/arggon-maker.md":
    "a475fbd0d5cca6bf513acb4cbd421d1eda7d7b031d09e14fcaaed4cad3b2ea26",
  ".opencode/agents/arggon-standards-reviewer.md":
    "6f191213547e0fbf245b2c4338c6d5ff304d678a6af2eef81d16ddd0218b67f7",
  ".opencode/agents/arggon-verifier.md":
    "9e24ab68b5648fb4b5389cc06d2ee861f93475793087874a8dd83fa36883052e",
};

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "arggon-reviewer-model-"));
}

function writeOpenCodeConfig(dir: string, content: string, rel = "opencode.jsonc"): void {
  const abs = join(dir, ...rel.split("/"));
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, "utf8");
}

function runCli(args: string[], cwd: string = repoRoot) {
  return runCliBase(args, cwd);
}

describe("reviewer per-role model: template placeholder default", () => {
  it("renders the placeholder line away byte-identically when no model is configured", () => {
    const template = readFileSync(
      join(repoRoot, "templates/docs/opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    expect(template).toContain("{{AGENT_MODEL_LINE}}");
    const rendered = renderDocPlaceholders(template, { projectName: "acme", year: 2026 });
    expect(rendered).not.toContain("{{AGENT_MODEL_LINE}}");
    expect(rendered).not.toContain("\n\npermissions:");
    expect(rendered).toBe(template.replace("{{AGENT_MODEL_LINE}}\n", ""));
    expect(rendered).not.toContain("model:");
  });

  it("renders a configured model as a frontmatter model line", () => {
    const template = readFileSync(
      join(repoRoot, "templates/docs/opencode/agents/arggon-standards-reviewer.md"),
      "utf8",
    );
    const rendered = renderDocPlaceholders(template, {
      projectName: "acme",
      year: 2026,
      agentModel: REVIEWER_MODEL,
    });
    expect(rendered).toContain(`mode: subagent\nmodel: ${REVIEWER_MODEL}\npermissions:`);
    expect(rendered).not.toContain("{{AGENT_MODEL_LINE}}");
  });

  it("fresh init with no model configured produces byte-identical agent files to origin/main", () => {
    const dir = tempDir();
    runInit({ dir, force: false });
    for (const [dest, hash] of Object.entries(BASE_AGENT_HASHES)) {
      const bytes = readFileSync(join(dir, ...dest.split("/")), "utf8");
      expect(sha256(bytes), `${dest} must stay byte-identical with no model configured`).toBe(hash);
      expect(bytes).not.toMatch(/^model:/m);
    }
    const reviewer = readFileSync(join(dir, ...REVIEWER_DEST.split("/")), "utf8");
    const verifier = readFileSync(join(dir, ...VERIFIER_DEST.split("/")), "utf8");
    expect(reviewer).not.toContain("{{AGENT_MODEL_LINE}}");
    expect(verifier).not.toContain("{{AGENT_MODEL_LINE}}");
  });
});

describe("reviewer per-role model: OpenCode config seam", () => {
  it("accepts provider/model and provider/model#variant, rejects invalid values", () => {
    for (const valid of [
      "opencode-go/deepseek-v4.1-flash",
      "opencode-go/deepseek-v4.1-flash#high",
      "openrouter/anthropic/claude-3.5-sonnet:free",
    ]) {
      expect(assertValidOpenCodeModel(valid)).toBe(valid);
    }
    for (const invalid of [
      "",
      "not-a-model",
      "opencode-go/",
      "/deepseek",
      "opencode-go/deep seek",
      "opencode-go/deepseek#",
      "opencode-go/deepseek#high#x",
      42,
    ]) {
      expect(() => assertValidOpenCodeModel(invalid as string), String(invalid)).toThrow(
        InvalidOpenCodeModelError,
      );
    }
  });

  it("reads agents.<id>.model from JSONC, tolerating comments and trailing commas, later config wins", () => {
    const dir = tempDir();
    writeOpenCodeConfig(
      dir,
      `{
        // root config
        "agents": {
          "arggon-standards-reviewer": { "model": "${REVIEWER_MODEL}" },
        },
      }\n`,
      "opencode.jsonc",
    );
    writeOpenCodeConfig(
      dir,
      `{
        // nearer config overrides the root
        "agents": {
          "arggon-verifier": { "model": "opencode-go/kimi-k3.2-flash" },
        },
      }\n`,
      ".opencode/opencode.jsonc",
    );
    expect(readOpenCodeAgentModels(dir)).toEqual({
      "arggon-standards-reviewer": REVIEWER_MODEL,
      "arggon-verifier": "opencode-go/kimi-k3.2-flash",
    });
  });

  it("renders the configured reviewer model into the generated reviewer agent and provenance state", () => {
    const dir = tempDir();
    writeOpenCodeConfig(
      dir,
      `{
  // adopter-owned OpenCode config
  "agents": {
    "arggon-standards-reviewer": { "model": "${REVIEWER_MODEL}" }
  }
}\n`,
      ".opencode/opencode.jsonc",
    );
    runInit({ dir, force: false });
    const reviewer = readFileSync(join(dir, ...REVIEWER_DEST.split("/")), "utf8");
    expect(reviewer).toContain(`mode: subagent\nmodel: ${REVIEWER_MODEL}\npermissions:`);
    expect(reviewer).not.toContain("{{AGENT_MODEL_LINE}}");
    const verifier = readFileSync(join(dir, ...VERIFIER_DEST.split("/")), "utf8");
    expect(verifier).not.toMatch(/^model:/m);
    // Provenance records the exact rendered bytes.
    const state = readConventionConfig(dir).generated;
    expect(state[REVIEWER_DEST]?.checksum).toBe(checksumOf(reviewer));
    expect(state[VERIFIER_DEST]?.checksum).toBe(checksumOf(verifier));
    // The generated bytes match the generator's own render of the current
    // template + config (the same comparison init/doctor/audit use).
    expect(reviewer).toBe(
      renderGeneratedDoc({
        templatesDir: join(repoRoot, "templates"),
        root: dir,
        template: "docs/opencode/agents/arggon-standards-reviewer.md",
        dest: REVIEWER_DEST,
        projectName: "acme",
      }),
    );
  });

  it("supports verifier opt-in independently of the reviewer", () => {
    const dir = tempDir();
    writeOpenCodeConfig(
      dir,
      JSON.stringify(
        { agents: { "arggon-verifier": { model: "opencode-go/kimi-k3.2-flash" } } },
        null,
        2,
      ) + "\n",
      "opencode.json",
    );
    runInit({ dir, force: false });
    const verifier = readFileSync(join(dir, ...VERIFIER_DEST.split("/")), "utf8");
    expect(verifier).toContain("mode: subagent\nmodel: opencode-go/kimi-k3.2-flash\npermissions:");
    const reviewer = readFileSync(join(dir, ...REVIEWER_DEST.split("/")), "utf8");
    expect(reviewer).not.toMatch(/^model:/m);
  });

  it("rejects an invalid configured model value at parse time and through init/CLI", () => {
    const dir = tempDir();
    writeOpenCodeConfig(
      dir,
      JSON.stringify(
        { agents: { "arggon-standards-reviewer": { model: "not a valid model" } } },
        null,
        2,
      ) + "\n",
      "opencode.jsonc",
    );
    expect(() => readOpenCodeAgentModels(dir)).toThrow(InvalidOpenCodeModelError);
    expect(() => readOpenCodeAgentModels(dir)).toThrow(
      /opencode\.jsonc: agents\.arggon-standards-reviewer\.model: invalid OpenCode model "not a valid model"/,
    );
    expect(() => runInit({ dir, force: false })).toThrow(InvalidOpenCodeModelError);
    expect(existsSync(join(dir, ...REVIEWER_DEST.split("/")))).toBe(false);
    const proc = runCli(["init", dir, "--json"]);
    expect(proc.status).not.toBe(0);
    const output = `${proc.stdout}\n${proc.stderr}`;
    expect(output).toContain("INIT_FAILED");
    expect(output).toContain("invalid OpenCode model");
  });

  it("this repository's own config sets the reviewer model and the generated seam carries it", () => {
    const repoConfig = readOpenCodeAgentModels(repoRoot);
    expect(repoConfig["arggon-standards-reviewer"]).toBe(REVIEWER_MODEL);
    expect(readFileSync(join(repoRoot, "opencode.jsonc"), "utf8")).toContain(
      `"model": "${REVIEWER_MODEL}"`,
    );
    const reviewer = readFileSync(join(repoRoot, ...REVIEWER_DEST.split("/")), "utf8");
    expect(reviewer).toContain(`mode: subagent\nmodel: ${REVIEWER_MODEL}\npermissions:`);
    expect(reviewer).toBe(
      renderGeneratedDoc({
        templatesDir: join(repoRoot, "templates"),
        root: repoRoot,
        template: "docs/opencode/agents/arggon-standards-reviewer.md",
        dest: REVIEWER_DEST,
        projectName: "ArggonManager",
      }),
    );
    // Verifier stays opt-in and unconfigured here (no model line).
    const verifier = readFileSync(join(repoRoot, ...VERIFIER_DEST.split("/")), "utf8");
    expect(verifier).not.toMatch(/^model:/m);
    // Both generated rows match their on-disk bytes.
    const state = readConventionConfig(repoRoot).generated;
    expect(state[REVIEWER_DEST]?.checksum).toBe(checksumOf(reviewer));
    expect(state[VERIFIER_DEST]?.checksum).toBe(checksumOf(verifier));
  });

  it("a second init over the configured seam leaves the generated agent bytes byte-equal", () => {
    const dir = tempDir();
    writeOpenCodeConfig(
      dir,
      JSON.stringify(
        { agents: { "arggon-standards-reviewer": { model: REVIEWER_MODEL } } },
        null,
        2,
      ) + "\n",
      "opencode.jsonc",
    );
    runInit({ dir, force: false });
    const before = readFileSync(join(dir, ...REVIEWER_DEST.split("/")), "utf8");
    const proc = runCli(["init", dir, "--json"]);
    expect(proc.status).toBe(0);
    const body = JSON.parse(proc.stdout) as { updated: string[]; modified: string[] };
    expect(body.updated).toContain(REVIEWER_DEST);
    expect(body.modified).not.toContain(REVIEWER_DEST);
    expect(readFileSync(join(dir, ...REVIEWER_DEST.split("/")), "utf8")).toBe(before);
  });
});
