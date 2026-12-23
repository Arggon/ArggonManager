import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMEOUT_MS,
  dispatchSession,
  MAKER_AGENT,
  MAKER_ENV_KEYS,
  makerContractFaults,
  pidNamespaceProbe,
  pidNamespaceRefusal,
  planDispatch,
  processViewFaults,
  resolveMakerTip,
  sessionSpawnCommand,
} from "./ablation-run.js";
import { loadFixtures } from "./ablation-fixtures.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const home = {
  root: "/tmp/h",
  env: {
    HOME: "/tmp/h",
    XDG_CONFIG_HOME: "/tmp/h/.config",
    XDG_DATA_HOME: "/tmp/h/.local/share",
    XDG_STATE_HOME: "/tmp/h/.local/state",
    XDG_CACHE_HOME: "/tmp/h/.cache",
  },
};

describe("AC 2/5 — one session plan is one standalone run with the pinned prompt", () => {
  it("one --standalone session: exactly one run argv with the model pinned and the prompt as one element", () => {
    const plan = planDispatch({
      opencodeBin: "opencode",
      model: "opencode-go/deepseek-v4.1-flash",
      prompt: "You are working one tracker item in this repository as the maker.",
      promptSha256: "abc123",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "T1-t1-x",
      agent: MAKER_AGENT,
    });
    expect(plan.argv[0]).toBe("run");
    expect(plan.argv.filter((arg) => arg === "run")).toHaveLength(1);
    expect(plan.argv).toContain("--standalone");
    expect(plan.argv).toContain("--format");
    expect(plan.argv[plan.argv.indexOf("--model") + 1]).toBe("opencode-go/deepseek-v4.1-flash");
    expect(plan.argv[plan.argv.indexOf("--auto") + 1]).toContain(
      "You are working one tracker item",
    );
    expect(plan.agent).toBe(MAKER_AGENT);
    expect(plan.argv[plan.argv.indexOf("--agent") + 1]).toBe("arggon-maker");
    expect(plan.promptHashNote).toBe("abc123");
    expect(plan.opencodeBin).toBe("opencode");
  });

  it("the session runs under the hermetic env with HOME/XDG redirected and PWD at the replica", () => {
    const plan = planDispatch({
      opencodeBin: "opencode",
      model: "m",
      prompt: "p",
      promptSha256: "h",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "x",
      agent: null,
    });
    expect(plan.env.HOME).toBe("/tmp/h");
    expect(plan.env.XDG_DATA_HOME).toBe("/tmp/h/.local/share");
    expect(plan.env.PWD).toBe("/tmp/r/repo");
    expect(plan.cwd).toBe("/tmp/r/repo");
  });

  it("the time bound defaults to 1200000 and the flag overrides it", () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(1_200_000);
    const bounded = planDispatch({
      opencodeBin: "opencode",
      model: "m",
      prompt: "p",
      promptSha256: "h",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "x",
      timeoutMs: 60_000,
      agent: null,
    });
    expect(bounded.timeoutMs).toBe(60_000);
  });

  it("the prompt hash is carried for the run log's cross-arm equality check", () => {
    const hash = createHash("sha256")
      .update("You are working one tracker item in this repository as the maker.")
      .digest("hex");
    expect(hash.length).toBe(64);
  });
});

describe("bug-ablation-maker-not-under-maker-contract — maker dispatch runs under the arggon-maker contract", () => {
  it("a probe plan carries no --agent while a maker plan selects arggon-maker", () => {
    const probe = planDispatch({
      opencodeBin: "opencode",
      model: "m",
      prompt: "p",
      promptSha256: "h",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "probe",
      agent: null,
    });
    expect(probe.agent).toBeNull();
    expect(probe.argv).not.toContain("--agent");
    const maker = planDispatch({
      opencodeBin: "opencode",
      model: "m",
      prompt: "p",
      promptSha256: "h",
      replicaDir: "/tmp/r/repo",
      hermetic: home,
      label: "maker",
      agent: MAKER_AGENT,
    });
    expect(maker.agent).toBe(MAKER_AGENT);
    expect(maker.argv.filter((arg) => arg === "--agent")).toHaveLength(1);
    expect(maker.argv[maker.argv.indexOf("--agent") + 1]).toBe("arggon-maker");
    expect(maker.argv.at(-1)).toBe("p");
  });

  it("the replica's generated arggon-maker agent at the pinned base carries the self-verification blocks", () => {
    const base = loadFixtures().cutSheet.baseCommit;
    const shown = spawnSync("git", ["show", `${base}:.opencode/agents/arggon-maker.md`], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    expect(shown.status, shown.stderr).toBe(0);
    expect(shown.stdout).toContain("mode: subagent");
    const dir = mkdtempSync(join(tmpdir(), "ablation-maker-contract-"));
    try {
      mkdirSync(join(dir, ".opencode/agents"), { recursive: true });
      writeFileSync(join(dir, ".opencode/agents/arggon-maker.md"), shown.stdout, "utf8");
      expect(makerContractFaults(dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("a replica without the maker agent or without the self-verification blocks is refused before dispatch", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-maker-contract-"));
    try {
      const replicaDir = join(dir, "repo");
      const plan = planDispatch({
        opencodeBin: "opencode",
        model: "m",
        prompt: "p",
        promptSha256: "h",
        replicaDir,
        hermetic: home,
        label: "x",
        agent: MAKER_AGENT,
      });
      expect(makerContractFaults(replicaDir)).toEqual([
        "maker agent contract missing: .opencode/agents/arggon-maker.md",
      ]);
      expect(() => dispatchSession(plan, "0".repeat(40))).toThrow(/maker-contract-missing/);
      mkdirSync(join(replicaDir, ".opencode/agents"), { recursive: true });
      writeFileSync(
        join(replicaDir, ".opencode/agents/arggon-maker.md"),
        "---\nmode: subagent\n---\nMaker without the self-verification blocks.\n",
        "utf8",
      );
      expect(makerContractFaults(replicaDir).length).toBeGreaterThan(0);
      expect(() => dispatchSession(plan, "0".repeat(40))).toThrow(/maker-contract-missing/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("M9 — the maker session's environment is an allow-list, never ...process.env", () => {
  it("a host secret such as DEEPSEEK_API_KEY is absent, while PATH passes through", () => {
    process.env.DEEPSEEK_API_KEY = "host-secret-value";
    try {
      const plan = planDispatch({
        opencodeBin: "opencode",
        model: "m",
        prompt: "p",
        promptSha256: "h",
        replicaDir: "/tmp/r/repo",
        hermetic: home,
        label: "x",
        agent: null,
      });
      expect(plan.env.DEEPSEEK_API_KEY).toBeUndefined();
      for (const key of MAKER_ENV_KEYS) {
        expect(plan.env[key]).toBe(process.env[key]);
      }
      expect(
        Object.keys(plan.env).every((key) =>
          [
            ...MAKER_ENV_KEYS,
            "HOME",
            "XDG_CONFIG_HOME",
            "XDG_DATA_HOME",
            "XDG_STATE_HOME",
            "XDG_CACHE_HOME",
            "PWD",
          ].includes(key),
        ),
      ).toBe(true);
    } finally {
      delete process.env.DEEPSEEK_API_KEY;
    }
  });
});

describe("M8 — the prompt is stamped to a file per run in the evidence directory", () => {
  it("planDispatch writes the exact prompt bytes beside the replica", () => {
    const dir = mkdtempSync(join(tmpdir(), "ablation-stamp-"));
    try {
      const prompt = "You are working one tracker item in this repository as the maker.";
      const plan = planDispatch({
        opencodeBin: "opencode",
        model: "m",
        prompt,
        promptSha256: "h",
        replicaDir: join(dir, "repo"),
        hermetic: home,
        label: "T1-t1-x",
        agent: null,
      });
      expect(readFileSync(plan.promptPath, "utf8")).toBe(prompt);
      expect(plan.promptPath).toContain(join(dir, "evidence"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("M1 — hasCommit resolves the item branch's tip, not the replica root's HEAD", () => {
  const git = (args: string[], cwd: string) =>
    spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });

  function fixtureRepo(): { origin: string; clone: string } {
    const origin = mkdtempSync(join(tmpdir(), "ablation-tip-origin-"));
    const clone = mkdtempSync(join(tmpdir(), "ablation-tip-clone-"));
    git(["init", "-q", "-b", "main"], origin);
    writeFileSync(join(origin, "f.txt"), "base\n");
    git(["add", "f.txt"], origin);
    git(["config", "user.email", "t@example.com"], origin);
    git(["config", "user.name", "t"], origin);
    git(["commit", "-q", "-m", "base"], origin);
    git(["clone", "-q", "--no-hardlinks", origin, clone], origin);
    return { origin, clone };
  }

  it("a commit on a branch from a linked worktree resolves: present, tip is that commit", () => {
    const { origin, clone } = fixtureRepo();
    const worktree = mkdtempSync(join(tmpdir(), "ablation-tip-wt-"));
    try {
      const base = git(["rev-parse", "HEAD"], clone).stdout.trim();
      git(["worktree", "add", "-q", "-b", "task/linked-fix", worktree], clone);
      writeFileSync(join(worktree, "fix.txt"), "fixed\n");
      git(["add", "fix.txt"], worktree);
      git(["config", "user.email", "t@example.com"], worktree);
      git(["config", "user.name", "t"], worktree);
      git(["commit", "-q", "-m", "fix: linked"], worktree);
      const expected = git(["rev-parse", "HEAD"], worktree).stdout.trim();

      const viaForRef = resolveMakerTip(clone, base, undefined);
      expect(viaForRef.present).toBe(true);
      expect(viaForRef.tip).toBe(expected);
      expect(viaForRef.source).toBe("for-each-ref");

      const itemPath = join(clone, "item.md");
      writeFileSync(itemPath, "---\nbranch: task/linked-fix\nworktree_path: X\n---\nbody\n");
      const viaFrontmatter = resolveMakerTip(clone, base, itemPath);
      expect(viaFrontmatter.present).toBe(true);
      expect(viaFrontmatter.tip).toBe(expected);
      expect(viaFrontmatter.source).toBe("frontmatter");
    } finally {
      git(["worktree", "remove", "--force", worktree], clone);
      rmSync(origin, { recursive: true, force: true });
      rmSync(clone, { recursive: true, force: true });
      rmSync(worktree, { recursive: true, force: true });
    }
  });

  it("a branchless replica at the base resolves nothing — no commit", () => {
    const { origin, clone } = fixtureRepo();
    try {
      const base = git(["rev-parse", "HEAD"], clone).stdout.trim();
      const tip = resolveMakerTip(clone, base, join(clone, "missing-item.md"));
      expect(tip.present).toBe(false);
      expect(tip.tip).toBeUndefined();
      expect(tip.source).toBe("none");
    } finally {
      rmSync(origin, { recursive: true, force: true });
      rmSync(clone, { recursive: true, force: true });
    }
  });
});

describe("process view (bug-ablation-replica-leaks-experiment-to-maker)", () => {
  it("the session command is spawned inside its own PID namespace, never bare", () => {
    const cmd = sessionSpawnCommand("opencode", ["run", "--standalone"]);
    expect(cmd.file).toBe("unshare");
    expect(cmd.args).toContain("--user");
    expect(cmd.args).toContain("--map-current-user");
    expect(cmd.args).toContain("--pid");
    expect(cmd.args).toContain("--fork");
    expect(cmd.args).toContain("--mount-proc=/proc");
    expect(cmd.args[cmd.args.indexOf("--") + 1]).toBe("opencode");
    expect(cmd.args[cmd.args.indexOf("--") + 2]).toBe("run");
  });

  it("a refused or missing unshare refuses the session with a named fault", () => {
    expect(pidNamespaceRefusal({ PATH: "/nonexistent-pidns-probe" })).toContain(
      "pid-namespace-unavailable",
    );
  });

  it(
    "a marker process started outside is visible on the host and invisible inside the session's process view",
    { timeout: 60_000 },
    (ctx) => {
      const probe = pidNamespaceProbe();
      if (!probe.ok) {
        ctx.skip(`user namespaces unavailable on this host: ${probe.detail}`);
        return;
      }
      const dir = mkdtempSync(join(tmpdir(), "ablation-pidns-marker-"));
      const markerFile = join(dir, "host-marker.txt");
      writeFileSync(markerFile, "marker\n");
      const marker = spawn("tail", ["-f", markerFile], { stdio: "ignore", detached: true });
      marker.unref();
      try {
        // Present outside: this is exactly what the old bare spawn exposed to
        // the maker's shell — the host's process table with every host argv.
        const host = spawnSync("ps", ["-e", "-o", "cmd"], { encoding: "utf8", timeout: 15_000 });
        expect(host.status, host.stderr).toBe(0);
        expect(host.stdout).toContain(markerFile);
        const view = processViewFaults();
        expect(view.faults).toEqual([]);
        expect(view.detail).toContain("invisible");
      } finally {
        try {
          if (marker.pid !== undefined) process.kill(-marker.pid, "SIGKILL");
        } catch {}
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
