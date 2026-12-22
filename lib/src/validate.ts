import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { CONVENTION_VERSION, readConventionConfig, readConventionVersion } from "./convention.js";
import { assertValidId, BRANCH_PATTERN } from "./ids.js";
import { isPriority } from "./priority.js";
import { softTryLoadItem, walkTasksTree, type WorkItem } from "./items.js";
import { placeholderSections } from "./placeholder.js";
import { findTrackerLocation, newItemPath, type TrackerLayout } from "./paths.js";
import { assertParentEdge, expectedParentType } from "./relations.js";
import { sanitizeHumanError } from "./sanitize.js";
import { ASSIGNEE_PATTERN, assertClaimAndBlocked } from "./status.js";
import type { Issue } from "./types.js";

export type ValidateOptions = {
  cwd: string;
};

export type ValidateResult = {
  root: string;
  conventionVersion: number;
  /** Detected tracker layout (ADR 0012, additive): v5 or legacy `tasks/`. */
  layout: TrackerLayout;
  errors: Issue[];
  warnings: Issue[];
};

type SoftItem = WorkItem & { relPath: string };

function posixRel(root: string, abs: string): string {
  return relative(root, abs).split(sep).join("/");
}

function push(bucket: Issue[], path: string, message: string, code: string): void {
  bucket.push({ path, message, code });
}

/**
 * The file positions the v0 layout RESERVES for a work item: a container index
 * (`<dir>/<dir>.md`, the one shape every initiative/epic/story uses) or a leaf
 * (`task-*.md` / `bug-*.md`, the only names allowed directly inside a container
 * dir — the same vocabulary `UNKNOWN_STORY_CHILD` enforces from the other
 * direction).
 *
 * This is the predicate that makes the frontmatter-presence rule SAFE to
 * enforce (bug-validate-does-not-check-frontmatter-present). `validate` already
 * owns "which `.md` files may exist here", so demanding that those files carry
 * a frontmatter block cannot invent a requirement for any other file: a stray
 * `.md` that is not in an item position stays an ignored non-item document,
 * while a `task-*.md` whose block was destroyed can no longer pass as one.
 * Position is decided from the PATH alone, never from the file's contents —
 * a file that lost its frontmatter has no contents left to ask.
 */
function isItemFilePosition(filePath: string): boolean {
  const name = basename(filePath);
  if (!name.endsWith(".md")) return false;
  const stem = name.slice(0, -".md".length);
  if (stem === basename(dirname(filePath))) return true;
  return stem.startsWith("task-") || stem.startsWith("bug-");
}

function checkItemShape(item: SoftItem, errors: Issue[]): void {
  const { relPath: rel, filePath, type, id, status, assignee, blockedReason, data } = item;

  try {
    assertValidId(id);
  } catch (err) {
    push(errors, rel, err instanceof Error ? err.message : String(err), "INVALID_ID");
  }

  if (type !== "task" && type !== "bug") {
    if (id.startsWith("task-") || id.startsWith("bug-")) {
      push(
        errors,
        rel,
        `container id '${id}' must not start with task- or bug-`,
        "INVALID_ID_PREFIX",
      );
    }
  } else {
    const prefix = type === "task" ? "task-" : "bug-";
    if (!id.startsWith(prefix)) {
      push(errors, rel, `${type} id must start with ${prefix}`, "INVALID_ID_PREFIX");
    }
  }

  const stem = basename(filePath, ".md");
  if (stem !== id) {
    push(errors, rel, `filename stem '${stem}' must equal id '${id}'`, "ID_FILENAME_MISMATCH");
  }
  if (type === "task" && !stem.startsWith("task-")) {
    push(errors, rel, "task filename must start with task-", "TYPE_FILENAME_MISMATCH");
  }
  if (type === "bug" && !stem.startsWith("bug-")) {
    push(errors, rel, "bug filename must start with bug-", "TYPE_FILENAME_MISMATCH");
  }

  if (data.assignee === "") {
    push(errors, rel, "assignee must not be an empty string", "INVALID_ASSIGNEE");
  }
  if (assignee && !ASSIGNEE_PATTERN.test(assignee)) {
    push(errors, rel, `invalid assignee '${assignee}'`, "INVALID_ASSIGNEE");
  }

  if (item.branch !== undefined && !BRANCH_PATTERN.test(item.branch)) {
    push(
      errors,
      rel,
      `invalid branch name ${JSON.stringify(item.branch)} (must be a single non-blank token)`,
      "INVALID_BRANCH",
    );
  }

  try {
    assertClaimAndBlocked({ type, status, assignee, blockedReason });
  } catch (err) {
    push(errors, rel, err instanceof Error ? err.message : String(err), "CLAIM_OR_BLOCKED");
  }

  for (const field of ["created", "updated"] as const) {
    const value = item[field];
    if (value !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      push(
        errors,
        rel,
        `${field} must be YYYY-MM-DD (got ${JSON.stringify(value)})`,
        "INVALID_DATE",
      );
    }
  }

  const labelPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const seenLabels = new Set<string>();
  for (const label of item.labels) {
    if (!labelPattern.test(label)) {
      push(
        errors,
        rel,
        `label must be kebab-case ASCII (got ${JSON.stringify(label)})`,
        "INVALID_LABELS",
      );
    }
    if (seenLabels.has(label)) {
      push(errors, rel, `duplicate label ${JSON.stringify(label)}`, "INVALID_LABELS");
    }
    seenLabels.add(label);
  }

  // Convention v4 (spec-priority-field-008): optional on every type, enum
  // p0|p1|p2|p3, lowercase, exact. Enforced regardless of tree version — the
  // same additive, version-gate-free rule as `depends_on` in v3 (absent stays
  // absent; nothing here demands the field or backfills a default).
  if (item.priority !== undefined && item.priority !== null && !isPriority(item.priority)) {
    push(
      errors,
      rel,
      `priority must be one of p0, p1, p2, p3 (got ${JSON.stringify(item.priority)})`,
      "PRIORITY_INVALID",
    );
  }
}

/**
 * Scaffold-placeholder pass (task-validate-refuses-placeholder-bodies;
 * `decided: A` on bug-template-only-bodies-ship-green): a template-only body
 * on an OPEN item fails `validate`, it does not warn. Report-only and split
 * were explicitly rejected — the delivery lead owns the backlog, so parking
 * rot there is not an option.
 *
 * The guard reads the item BODY through {@link placeholderSections} (the
 * `<!-- … -->` marker grammar in the live `## Context` / `## Acceptance`
 * sections, quoted prose excluded — never a restated marker copy), and only
 * for OPEN statuses (`todo`/`in_progress`/`blocked`). Done/cancelled items are
 * history, not the contract, and the message says so. One error per item (the
 * sections named inside) so the report stays bounded as the corpus grows.
 */
function checkPlaceholderBodies(items: SoftItem[], errors: Issue[]): void {
  for (const item of items) {
    if (item.status !== "todo" && item.status !== "in_progress" && item.status !== "blocked") {
      continue;
    }
    const sections = placeholderSections(item.body);
    if (sections.length === 0) continue;
    const where = sections.map((section) => `'## ${section}'`).join(" and ");
    push(
      errors,
      item.relPath,
      `open ${item.type} '${item.id}' still carries the scaffold placeholder marker (<!-- … -->) in its live ${where} section — done/cancelled items are excluded (history, not the contract). Write the real prose there (a marker quoted inside code spans or fenced blocks does not count)`,
      "PLACEHOLDER_BODY",
    );
  }
}

/**
 * Dependency graph pass (convention v3, ADR 0004): referential integrity and
 * acyclicity over `depends_on`. Advisory-only semantics — these are validate
 * errors, but dependencies never block updates (see docs/convention.md).
 */
function checkDependencies(items: SoftItem[], byId: Map<string, SoftItem>, errors: Issue[]): void {
  const graph = new Map<string, string[]>();
  for (const item of items) {
    const edges: string[] = [];
    for (const dep of item.dependsOn) {
      if (dep === item.id) {
        push(errors, item.relPath, `item '${item.id}' depends on itself`, "SELF_DEPENDENCY");
        continue; // self-loops are reported once here, not as cycles
      }
      if (!byId.has(dep)) {
        push(
          errors,
          item.relPath,
          `depends_on id '${dep}' does not resolve to an existing item`,
          "UNKNOWN_DEPENDENCY",
        );
        continue;
      }
      edges.push(dep);
    }
    graph.set(item.id, edges);
  }

  // Cycle detection (the graph must be a DAG): DFS with gray/black marking.
  // Each distinct cycle is reported once, anchored at its lexicographically
  // smallest member so the issue path is deterministic.
  const color = new Map<string, "gray" | "black">();
  const stack: string[] = [];
  const reported = new Set<string>();
  const visit = (id: string): void => {
    color.set(id, "gray");
    stack.push(id);
    for (const dep of graph.get(id) ?? []) {
      const state = color.get(dep);
      if (state === "gray") {
        // The stack slice already closes on `dep`; keep the SIMPLE cycle (the
        // slice itself — every member exactly once) so the rotation below can
        // re-append the anchor and close the chain cleanly. (Rotating the
        // closed walk split the repeated entry node across the halves:
        // bug-dependency-cycle-chain-rotation-duplicates-a-node.)
        const cycle = stack.slice(stack.indexOf(dep));
        const key = [...cycle].sort().join("\u0000");
        if (!reported.has(key)) {
          reported.add(key);
          // Rotate the simple cycle so it starts at the smallest id, then
          // close it on that anchor: the message and anchor path stay
          // deterministic (byte-identical) regardless of traversal order.
          const anchorId = cycle.reduce((a, b) => (a < b ? a : b));
          const at = cycle.indexOf(anchorId);
          const chain = [...cycle.slice(at), ...cycle.slice(0, at), anchorId];
          const anchor = byId.get(anchorId);
          if (anchor) {
            push(
              errors,
              anchor.relPath,
              `dependency cycle: ${chain.join(" -> ")}`,
              "DEPENDENCY_CYCLE",
            );
          }
        }
      } else if (state === undefined) {
        visit(dep);
      }
    }
    stack.pop();
    color.set(id, "black");
  };
  for (const item of items) {
    if (!color.has(item.id)) visit(item.id);
  }
}

export function runValidate(opts: ValidateOptions): ValidateResult {
  const location = findTrackerLocation(opts.cwd);
  const tasksDir = location.dir;
  const root = location.repoRoot;
  const conventionVersion = readConventionVersion(root);
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const conventionRel = posixRel(root, location.conventionPath);

  if (location.legacy) {
    // ADR 0012 §3: legacy trees keep working, but the location is reported so
    // adopters know the supported migration path exists.
    push(
      warnings,
      location.name,
      "tracker uses the legacy tasks/ layout — run `arggon migrate --layout` to move it to ArggonManager/ (docs included)",
      "LEGACY_LAYOUT",
    );
  }

  if (conventionVersion > CONVENTION_VERSION) {
    push(
      errors,
      conventionRel,
      `convention version ${conventionVersion} is newer than supported ${CONVENTION_VERSION}`,
      "CONVENTION_VERSION",
    );
    return { root, conventionVersion, layout: location.layout, errors, warnings };
  }

  try {
    readConventionConfig(root);
  } catch (err) {
    push(
      errors,
      conventionRel,
      err instanceof Error ? err.message : String(err),
      "INVALID_BRANCH_PATTERN",
    );
  }

  const { files, dirs } = walkTasksTree(tasksDir);
  const items: SoftItem[] = [];

  for (const file of files) {
    if (!file.endsWith(".md")) continue;
    const rel = posixRel(root, file);
    const loaded = softTryLoadItem(file);
    if (loaded.kind === "skip") {
      // The one shape the loader cannot judge: the file has no block at all, so
      // there are no required fields to check and the item checks below have
      // nothing to run on. Reading it as body prose is what made this the WORST
      // possible corruption be the only one accepted — an item file with no id,
      // no status and no parent cannot be listed, claimed, gated on done or
      // resolved by depends_on, while the gate that owns tree integrity reported
      // the tree fine (bug-validate-does-not-check-frontmatter-present). The
      // layout decides whether this file was ever supposed to be an item; the
      // `path` field is what names it in the report.
      //
      // Outside an item position, `no-type` is NOT an error: a block without
      // `type` is a plain document. Inside a reserved position it is the same
      // corruption class as a deleted block — the item lost its required type
      // (bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e).
      if (loaded.reason === "no-frontmatter" && isItemFilePosition(file)) {
        push(
          errors,
          rel,
          "missing required YAML frontmatter: a work item file must start with a `---` block carrying at least `type`, `id` and `status`",
          "MISSING_FRONTMATTER",
        );
      } else if (loaded.reason === "no-type" && isItemFilePosition(file)) {
        push(
          errors,
          rel,
          "missing required frontmatter field `type`: a work item file at a reserved position must carry `type`, `id` and `status` in its `---` block",
          "MISSING_FRONTMATTER",
        );
      }
      continue;
    }
    if (loaded.kind === "fatal") {
      for (const issue of loaded.issues) {
        push(errors, rel, issue.message, issue.code);
      }
      continue;
    }
    for (const issue of loaded.issues) {
      push(errors, rel, issue.message, issue.code);
    }
    // priority is OFFICIAL as of convention v4 (spec-priority-field-008);
    // order/rank, blocked_by and estimate stay reserved for later versions.
    const reserved = new Set(["order", "rank", "blocked_by", "estimate"]);
    for (const key of loaded.unknownKeys) {
      if (reserved.has(key)) {
        push(errors, rel, `reserved frontmatter key '${key}' is invalid in v0`, "RESERVED_KEY");
      } else {
        push(warnings, rel, `unknown unnamespaced frontmatter key '${key}'`, "UNKNOWN_KEY");
      }
    }
    const soft: SoftItem = { ...loaded.item, relPath: rel };
    checkItemShape(soft, errors);
    items.push(soft);
  }

  const byId = new Map<string, SoftItem>();
  for (const item of items) {
    const prev = byId.get(item.id);
    if (prev) {
      push(
        errors,
        item.relPath,
        `duplicate id '${item.id}' (also ${prev.relPath})`,
        "DUPLICATE_ID",
      );
      continue;
    }
    byId.set(item.id, item);
  }

  for (const item of items) {
    const expected = expectedParentType(item.type);
    if (expected === null) {
      if (item.parent) {
        push(errors, item.relPath, "initiative cannot have a parent", "PARENT_FORBIDDEN");
      }
    } else if (!item.parent) {
      push(
        errors,
        item.relPath,
        `${item.type} requires parent type ${expected}`,
        "PARENT_REQUIRED",
      );
    } else {
      const parentItem = byId.get(item.parent);
      if (!parentItem) {
        push(
          errors,
          item.relPath,
          `parent '${item.parent}' does not resolve to an existing item`,
          "PARENT_MISSING",
        );
      } else {
        try {
          assertParentEdge(item.type, parentItem.type);
        } catch (err) {
          push(
            errors,
            item.relPath,
            err instanceof Error ? err.message : String(err),
            "PARENT_TYPE",
          );
        }
        const expectedPath = newItemPath({
          tasksDir,
          type: item.type,
          id: item.id,
          parentContainerDir: parentItem.containerDir,
        });
        if (item.filePath !== expectedPath) {
          push(
            errors,
            item.relPath,
            `path does not match parent '${item.parent}' (expected ${posixRel(root, expectedPath)})`,
            "PARENT_PATH_MISMATCH",
          );
        }
      }
    }

    if (item.type === "initiative") {
      const expectedPath = newItemPath({ tasksDir, type: "initiative", id: item.id });
      if (item.filePath !== expectedPath) {
        push(
          errors,
          item.relPath,
          `initiative path should be ${posixRel(root, expectedPath)}`,
          "TYPE_PATH_MISMATCH",
        );
      }
    }
  }

  for (const dir of dirs) {
    const name = basename(dir);
    if (name.startsWith(".")) continue;
    const index = join(dir, `${name}.md`);
    if (!existsSync(index)) {
      push(errors, posixRel(root, dir), `missing required index ${name}.md`, "MISSING_INDEX");
    }
  }

  checkDependencies(items, byId, errors);

  checkPlaceholderBodies(items, errors);

  for (const item of items) {
    if (item.type !== "story") continue;
    const dir = item.containerDir;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".")) continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        push(
          errors,
          posixRel(root, full),
          "unknown directory under story (v0 allows only task-*.md / bug-*.md)",
          "UNKNOWN_STORY_CHILD",
        );
        continue;
      }
      if (!name.endsWith(".md")) continue;
      if (name === `${item.id}.md`) continue;
      if (name.startsWith("task-") || name.startsWith("bug-")) continue;
      push(
        errors,
        posixRel(root, full),
        "unknown file under story (v0 allows only index + task-*.md / bug-*.md)",
        "UNKNOWN_STORY_CHILD",
      );
    }
  }

  errors.sort((a, b) => a.path.localeCompare(b.path) || a.code.localeCompare(b.code));
  warnings.sort((a, b) => a.path.localeCompare(b.path) || a.code.localeCompare(b.code));
  return { root, conventionVersion, layout: location.layout, errors, warnings };
}

/**
 * Human report for `arggon validate` (bug-validate-stdout-injection M1):
 * paths and messages are repo-controlled (a hostile filename or frontmatter
 * value can carry `\nspoof:` + ESC/DEL/C1/LS/PS), so each dynamic field is
 * display-sanitized before it is interpolated. The sanitizer is the
 * composite-diagnostic one (`<path>: <reason>` text): the 200-char report cap
 * would routinely cut deep item paths, and the code stays visible because the
 * fields are capped individually. Display only: the `--json` payload keeps
 * the raw values, byte for byte.
 */
export function formatValidateHuman(result: ValidateResult): string {
  const lines: string[] = [];
  for (const e of result.errors) {
    lines.push(`error ${sanitizeHumanError(e.path)}: ${sanitizeHumanError(e.message)} [${e.code}]`);
  }
  for (const w of result.warnings) {
    lines.push(
      `warning ${sanitizeHumanError(w.path)}: ${sanitizeHumanError(w.message)} [${w.code}]`,
    );
  }
  if (result.errors.length === 0) {
    lines.push(
      `arggon validate: ok (${result.warnings.length} warning(s), convention v${result.conventionVersion})`,
    );
  } else {
    lines.push(
      `arggon validate: failed with ${result.errors.length} error(s), ${result.warnings.length} warning(s)`,
    );
  }
  return `${lines.join("\n")}\n`;
}
