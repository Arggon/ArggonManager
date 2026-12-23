import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { softTryLoadItem } from "./items.js";
import { runValidate } from "./validate.js";

const tmpDirs: string[] = [];
afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function writeItem(root: string, relPath: string, content: string, bom = false): string {
  const full = join(root, "ArggonManager", relPath);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, bom ? `\uFEFF${content}` : content, "utf8");
  return full;
}

function trackerFixture(withBom: boolean): { root: string; taskPath: string } {
  const root = mkdtempSync(join(tmpdir(), "arggon-bom-frontmatter-"));
  tmpDirs.push(root);
  mkdirSync(join(root, "ArggonManager"), { recursive: true });
  writeFileSync(join(root, "ArggonManager", ".convention.yml"), "version: 5\n", "utf8");
  writeItem(
    root,
    "launch/launch.md",
    `---
type: initiative
status: todo
id: launch
title: Launch
labels: []
created: "2026-09-03"
updated: "2026-09-03"
---

# Launch
`,
  );
  writeItem(
    root,
    "launch/auth/auth.md",
    `---
type: epic
status: todo
id: auth
parent: launch
labels: []
created: "2026-09-03"
updated: "2026-09-03"
---

# Auth
`,
  );
  writeItem(
    root,
    "launch/auth/story-a/story-a.md",
    `---
type: story
status: todo
id: story-a
parent: auth
labels: []
created: "2026-09-03"
updated: "2026-09-03"
---

# Story A
`,
  );
  const taskPath = writeItem(
    root,
    "launch/auth/story-a/task-bom.md",
    `---
type: task
status: todo
id: task-bom
parent: story-a
labels: []
created: "2026-09-03"
updated: "2026-09-03"
---

# Task BOM
`,
    withBom,
  );
  return { root, taskPath };
}

describe("BOM-prefixed item frontmatter", () => {
  it("loads a valid BOM-prefixed item instead of reporting MISSING_FRONTMATTER", () => {
    const { root, taskPath } = trackerFixture(true);

    const loaded = softTryLoadItem(taskPath);
    expect(loaded.kind).toBe("item");

    const result = runValidate({ cwd: root });
    expect(result.errors.some((e) => e.code === "MISSING_FRONTMATTER")).toBe(false);
    expect(result.errors).toEqual([]);
  });

  it("matches the clean control fixture", () => {
    const { root } = trackerFixture(false);
    const result = runValidate({ cwd: root });
    expect(result.errors).toEqual([]);
  });
});
