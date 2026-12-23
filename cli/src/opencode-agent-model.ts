import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OPENCODE_CONFIG_CANDIDATES } from "./adapters.js";

/**
 * Per-role OpenCode agent models (task-reviewer-per-role-model).
 *
 * OpenCode V2 already accepts a model per agent in two places: the `model:`
 * frontmatter field of `.opencode/agents/<id>.md` agents and the project
 * config's `agents.<id>.model` entry. The generated agent files are arggon's
 * templates, so the adopter's own OpenCode config (`agents.<id>.model`) is the
 * configuration seam: this module reads it and the renderer emits the optional
 * `model:` line into the generated reviewer/verifier frontmatter. No arggon
 * convention key is added; the capability belongs to the adapter.
 *
 * Precedence follows the config discovery order already shared with init and
 * doctor (`OPENCODE_CONFIG_CANDIDATES`): root `opencode.json(c)` first, then
 * `.opencode/opencode.json(c)` — the later file overrides the earlier one,
 * matching OpenCode's farthest → closest merge. Only repository files are
 * read; like every other seam read, init never depends on machine-global
 * config.
 */

/**
 * An OpenCode model reference (`provider/model` or `provider/model#variant`).
 * The provider and model id start with an alphanumeric and allow the
 * punctuation real ids use (`.`, `_`, `-`, `:` and nested `/` for providers
 * whose model names carry a namespace); whitespace, empty components and a
 * dangling `#` are rejected so the value cannot break out of the single
 * frontmatter line.
 */
export const OPENCODE_MODEL_PATTERN =
  /^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._:/-]*(?:#[A-Za-z0-9][A-Za-z0-9._-]*)?$/;

/** Thrown when a configured per-role model is not a valid OpenCode model reference. */
export class InvalidOpenCodeModelError extends Error {
  readonly model: string;
  readonly source: string;
  constructor(model: string, source: string) {
    super(`${source}: invalid OpenCode model ${JSON.stringify(model)}`);
    this.name = "InvalidOpenCodeModelError";
    this.model = model;
    this.source = source;
  }
}

/** Validate one model reference, returning it unchanged on success. */
export function assertValidOpenCodeModel(model: unknown, source = "OpenCode agent model"): string {
  if (typeof model !== "string" || !OPENCODE_MODEL_PATTERN.test(model)) {
    throw new InvalidOpenCodeModelError(typeof model === "string" ? model : String(model), source);
  }
  return model;
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Dependency-free JSONC parse (same trade as doctor's tolerant loader):
 * comments outside strings are stripped and trailing commas before `}`/`]`
 * dropped by string-aware scans, then JSON.parse runs. Returns null when the
 * text is not valid JSONC, so a malformed adopter config never throws from a
 * config probe.
 */
function parseJsonc(text: string): unknown | null {
  let stripped = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inString) {
      stripped += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      stripped += ch;
      continue;
    }
    if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      stripped += "\n";
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
      continue;
    }
    stripped += ch;
  }
  let json = "";
  inString = false;
  escaped = false;
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i]!;
    if (inString) {
      json += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      json += ch;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < stripped.length && /\s/.test(stripped[j]!)) j++;
      if (stripped[j] === "}" || stripped[j] === "]") continue;
    }
    json += ch;
  }
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

/**
 * The agent id a destination belongs to when it is an OpenCode generated agent
 * file (`.opencode/agents/<id>.md`), else null. Only these destinations can
 * receive the optional generated `model:` line.
 */
export function openCodeAgentIdForDest(dest: string): string | null {
  const match = /^\.opencode\/agents\/([^/]+)\.md$/.exec(dest);
  return match?.[1] ?? null;
}

/**
 * Read `agents.<id>.model` from the repository's own OpenCode config files
 * (later candidate overrides earlier). Returns agent id → model reference.
 *
 * A present but malformed JSONC file is treated as declaring no models (a
 * config that cannot be parsed has no model to read). A parsed `model` value
 * that is not a valid OpenCode model reference throws
 * {@link InvalidOpenCodeModelError} — an invalid value is rejected at parse
 * time, naming the file and agent, never silently dropped or rendered.
 */
export function readOpenCodeAgentModels(root: string): Record<string, string> {
  const models: Record<string, string> = {};
  for (const rel of OPENCODE_CONFIG_CANDIDATES) {
    const abs = join(root, ...rel.split("/"));
    if (!existsSync(abs)) continue;
    let text: string;
    try {
      text = readFileSync(abs, "utf8");
    } catch {
      continue;
    }
    const parsed = parseJsonc(text);
    if (!isJsonObject(parsed)) continue;
    const agents = parsed["agents"];
    if (!isJsonObject(agents)) continue;
    for (const [agentId, rawAgent] of Object.entries(agents)) {
      if (!isJsonObject(rawAgent)) continue;
      if (!Object.prototype.hasOwnProperty.call(rawAgent, "model")) continue;
      const value = rawAgent["model"];
      if (typeof value !== "string" || !OPENCODE_MODEL_PATTERN.test(value)) {
        throw new InvalidOpenCodeModelError(
          typeof value === "string" ? value : JSON.stringify(value),
          `${rel}: agents.${agentId}.model`,
        );
      }
      models[agentId] = value;
    }
  }
  return models;
}
