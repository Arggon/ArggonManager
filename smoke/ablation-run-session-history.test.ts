import { DatabaseSync } from "node:sqlite";
import { mkdirSync, rmSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readHermeticSessions } from "./ablation-run.js";

describe("readHermeticSessions reads what opencode v2.6.6 writes", () => {
  it("returns the session id and the user message from a v2.6.6-shaped store", () => {
    const dataHome = mkdtempSync(join(tmpdir(), "ablation-sh-"));
    try {
      const dbDir = join(dataHome, "opencode");
      mkdirSync(dbDir, { recursive: true });
      const db = new DatabaseSync(join(dbDir, "opencode.db"));
      db.exec(`
        CREATE TABLE session_v2 (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, slug TEXT NOT NULL, directory TEXT NOT NULL, version TEXT NOT NULL, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL);
        CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT NOT NULL, type TEXT NOT NULL, seq INTEGER NOT NULL, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL, data TEXT NOT NULL);
      `);
      db.prepare(
        "INSERT INTO session_v2 (id, project_id, slug, directory, version, time_created, time_updated) VALUES (?,?,?,?,?,?,?)",
      ).run("ses_abc", "p", "s", "/", "1", 1, 1);
      db.prepare(
        "INSERT INTO session_message (id, session_id, type, seq, time_created, time_updated, data) VALUES (?,?,?,?,?,?,?)",
      ).run(
        "m1",
        "ses_abc",
        "user",
        1,
        1,
        1,
        JSON.stringify({ text: "You are working one tracker item." }),
      );
      db.close();

      const sessions = readHermeticSessions(dataHome);
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.id).toBe("ses_abc");
      expect(sessions[0]?.userMessages).toEqual(["You are working one tracker item."]);
    } finally {
      rmSync(dataHome, { recursive: true, force: true });
    }
  });

  it("returns an empty list when the store is absent", () => {
    const dataHome = mkdtempSync(join(tmpdir(), "ablation-sh-"));
    try {
      expect(readHermeticSessions(dataHome)).toEqual([]);
    } finally {
      rmSync(dataHome, { recursive: true, force: true });
    }
  });
});
