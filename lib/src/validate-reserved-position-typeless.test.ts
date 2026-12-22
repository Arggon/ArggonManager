import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { newItemPath, TRACKER_DIR_NAME } from "./paths.js";
import { runValidate } from "./validate.js";

// bug-d4-c05-o-a-reserved-position-file-whose-frontmatter-block-e: a reserved
// item position whose frontmatter block exists but has lost `type` must not
// validate ok, while an ordinary document with a typeless block stays ignored.

const tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "arggon-reserved-typeless-"));
  tmpDirs.push(dir);
  return dir;
}

type Item = { id: string; type: string; parent?: string };

function writeItem(path: string, item: Item): void {
  mkdirSync(dirname(path), { recursive: true });
  const lines = ["---", `type: ${item.type}`, "status: todo", `id: ${item.id}`];
  if (item.parent) lines.push(`parent: ${item.parent}`);
  lines.push(
    "labels: []",
    'created: "2026-09-03"',
    'updated: "2026-09-03"',
    "---",
    "",
    `# ${item.id}`,
    "",
  );
  writeFileSync(path, lines.join("\n"), "utf8");
}

/** Build a valid v5 tracker and return its root plus the story leaf directory. */
function tracker(): { root: string; tasksDir: string; storyDir: string } {
  const root = tmpDir();
  const tasksDir = join(root, TRACKER_DIR_NAME);
  mkdirSync(tasksDir, { recursive: true });
  writeFileSync(join(tasksDir, ".convention.yml"), "version: 5\n", "utf8");
  const initiative = newItemPath({ tasksDir, type: "initiative", id: "gen-init" });
  const epic = newItemPath({
    tasksDir,
    type: "epic",
    id: "gen-epic",
    parentContainerDir: dirname(initiative),
  });
  const story = newItemPath({
    tasksDir,
    type: "story",
    id: "gen-story",
    parentContainerDir: dirname(epic),
  });
  writeItem(initiative, { id: "gen-init", type: "initiative" });
  writeItem(epic, { id: "gen-epic", type: "epic", parent: "gen-init" });
  writeItem(story, { id: "gen-story", type: "story", parent: "gen-epic" });
  return { root, tasksDir, storyDir: dirname(story) };
}

describe("reserved-position files with a typeless frontmatter block (bug-d4-c05-o)", () => {
  it("reports a typeless block at a reserved task leaf position, naming the file", () => {
    const { root, storyDir } = tracker();
    const file = join(storyDir, "task-notype.md");
    writeFileSync(file, "---\nfoo: bar\n---\n\n# task notype\n", "utf8");
    const result = runValidate({ cwd: root });
    const issue = result.errors.find(
      (e) => e.path === `${TRACKER_DIR_NAME}/gen-init/gen-epic/gen-story/task-notype.md`,
    );
    expect(issue).toBeDefined();
    expect(issue?.code).toBe("MISSING_FRONTMATTER");
    expect(issue?.message).toContain("type");
  });

  it("reports a typeless block at a reserved container index position", () => {
    const { root, tasksDir } = tracker();
    const story = newItemPath({
      tasksDir,
      type: "story",
      id: "gen-story",
      parentContainerDir: dirname(
        newItemPath({
          tasksDir,
          type: "epic",
          id: "gen-epic",
          parentContainerDir: dirname(
            newItemPath({ tasksDir, type: "initiative", id: "gen-init" }),
          ),
        }),
      ),
    });
    writeFileSync(story, "---\nstatus: todo\nid: gen-story\n---\n", "utf8");
    const result = runValidate({ cwd: root });
    const issue = result.errors.find(
      (e) => e.path === `${TRACKER_DIR_NAME}/gen-init/gen-epic/gen-story/gen-story.md`,
    );
    expect(issue).toBeDefined();
    expect(issue?.code).toBe("MISSING_FRONTMATTER");
  });

  it("keeps ignoring a typeless block at a non-reserved document position", () => {
    const { root, tasksDir } = tracker();
    writeFileSync(join(tasksDir, "notes.md"), "---\nfoo: bar\n---\n\nplain prose\n", "utf8");
    const result = runValidate({ cwd: root });
    expect(result.errors).toEqual([]);
  });
});
