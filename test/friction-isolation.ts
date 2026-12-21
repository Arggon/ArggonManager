import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

const realEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => k !== "ARGGON_STATE_DIR" && k !== "XDG_STATE_HOME" && k !== "LOCALAPPDATA" && k !== "HOME"),
);
const realStateBase =
  process.platform === "darwin"
    ? join(homedir(), "Library", "Application Support")
    : process.platform === "win32"
      ? (realEnv.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"))
      : (realEnv.XDG_STATE_HOME ?? join(homedir(), ".local", "state"));
const realLogPath = join(realStateBase, "arggon", "friction.jsonl");

function snapshot(): { exists: boolean; sha256: string | null } {
  try {
    const buf = readFileSync(realLogPath);
    return { exists: true, sha256: createHash("sha256").update(buf).digest("hex") };
  } catch {
    return { exists: false, sha256: null };
  }
}

const baseline = snapshot();
const platformStateBase = mkdtempSync(join(tmpdir(), "arggon-friction-platform-"));
process.env.XDG_STATE_HOME = platformStateBase;
process.env.LOCALAPPDATA = platformStateBase;
process.env.HOME = platformStateBase;
const resolved = ((): string => {
  if (process.platform === "darwin") return join(platformStateBase, "Library", "Application Support");
  if (process.platform === "win32") return platformStateBase;
  return platformStateBase;
})();
if (!resolved.startsWith(platformStateBase)) throw new Error("friction isolation: resolved base outside temp");

afterAll(() => {
  const now = ((): { exists: boolean; sha256: string | null } => {
    try {
      const buf = readFileSync(realLogPath);
      return { exists: true, sha256: createHash("sha256").update(buf).digest("hex") };
    } catch {
      return { exists: false, sha256: null };
    }
  })();
  if (now.exists !== baseline.exists || now.sha256 !== baseline.sha256) {
    throw new Error(
      `friction isolation guard: real friction log changed (before: ${JSON.stringify(baseline)}, after: ${JSON.stringify(now)})`,
    );
  }
  rmSync(platformStateBase, { recursive: true, force: true });
});
