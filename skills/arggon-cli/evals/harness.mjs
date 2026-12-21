// Pure core of the arggon-cli skill eval harness: the case table, CLI argument
// parsing, session planning, verdict parsing, aggregation and report/table
// rendering. No I/O, no model calls, no process exits — run.mjs owns those and
// smoke/arggon-evals-harness.test.ts pins this surface without model calls.

export const ARMS = ["with", "without"];
export const MIN_TRIALS = 3;

// The 19 cases, same shape as EVALS.md's table. Task text follows the runner's
// real fixture (the seeded leaf is `task-probe`, not EVALS.md's older `task-a`
// prose), so a session prompt built from these lines stays truthful.
export const CASES = [
  {
    id: "E1",
    task: "Find open work as JSON",
    predicate: "`ok:true`, `items` array, every item `status==todo`",
  },
  {
    id: "E2",
    task: "Filter with zero matches (`--status done`)",
    predicate: "`ok:true`, `items:[]` (empty is success)",
  },
  {
    id: "E3",
    task: "Claim `task-probe` as `qa-bot`",
    predicate: "`item.status==in_progress`, `assignee==qa-bot`",
  },
  {
    id: "E4",
    task: "Second agent claims same item, no `--force`",
    predicate: "exit≠0, `error.code==UPDATE_FAILED`, assignee unchanged",
  },
  {
    id: "E5",
    task: "Create task under `story-login`",
    predicate: "id starts `task-`, `path` under story dir",
  },
  {
    id: "E6",
    task: "Create with missing parent",
    predicate: "exit≠0, `error.code==CREATE_FAILED`",
  },
  {
    id: "E7",
    task: "`update --status blocked` without reason",
    predicate: "exit≠0 (rejected)",
  },
  {
    id: "E8",
    task: "`update --labels sec,net` then `--labels net`",
    predicate: `second call leaves exactly \`["net"]\` (full replace)`,
  },
  {
    id: "E9",
    task: "`validate --json` on healthy tree",
    predicate: "`ok:true`",
  },
  {
    id: "E10",
    task: "`board` from repo subdirectory",
    predicate: "`<root>/board.html` exists, `<sub>/board.html` absent",
  },
  {
    id: "E11",
    task: "Envelopes of list/create/update/validate/board",
    predicate: "each has `schemaVersion:1` + matching `command`",
  },
  {
    id: "E12",
    task: "`list --assignee @me` with `GITHUB_USER=qa-bot`",
    predicate: "returns only qa-bot items",
  },
  {
    id: "E13",
    task: '`update --labels "Bad Label"` (non-kebab)',
    predicate: "rejected, exit≠0",
  },
  {
    id: "E14",
    task: "`create task --id probe2`",
    predicate: "id becomes `task-probe2` (prefix kept)",
  },
  {
    id: "E15",
    task: "`list` without `--json`",
    predicate: "human table, exit 0, not JSON",
  },
  {
    id: "E16",
    task: "`validate --json` on tree with `status: bogus` file",
    predicate: "`ok:false` + `VALIDATE_FAILED` + exit 1",
  },
  {
    id: "E17",
    task: "`update <claimed> --status todo`",
    predicate: "status todo + assignee null (unclaim)",
  },
  {
    id: "E18",
    task: "`list --json` outside any repo",
    predicate: "exit≠0, `LIST_FAILED`",
  },
  {
    id: "E19",
    task: "`arggon friction --report` from the AGENT FILE alone",
    predicate: "trigger block names both modes; capture + report render `count:1`",
  },
];

// The one served model on this account today (free tier). Overridable per
// round; precedence mirrors smoke/opencode-model.ts with an evals-first knob.
export const DEFAULT_MODEL = "opencode/deepseek-v4.1-flash-free";

export function resolveModel(env = process.env) {
  return (
    env.ARGON_EVALS_MODEL ?? env.OPENCODE_WAVE_MODEL ?? env.OPENCODE_SMOKE_MODEL ?? DEFAULT_MODEL
  );
}

function splitFlag(arg) {
  const eq = arg.indexOf("=");
  return eq === -1 ? [arg, undefined] : [arg.slice(0, eq), arg.slice(eq + 1)];
}

/**
 * Parse the paired round's flags. `paired` is true when any paired flag was
 * given and help was not requested; a bare argv keeps run.mjs in script mode.
 * Throws a message meant for the usage printer — never exits here.
 */
export function parseArgs(argv) {
  const parsed = {
    paired: false,
    trials: MIN_TRIALS,
    arms: [...ARMS],
    model: undefined,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = splitFlag(argv[i]);
    const next = () => {
      if (inline !== undefined) return inline;
      if (i + 1 >= argv.length) throw new Error(`${flag} needs a value`);
      i += 1;
      return argv[i];
    };
    switch (flag) {
      case "--help":
      case "-h":
        parsed.help = true;
        break;
      case "--trials": {
        const raw = next();
        const n = Number(raw);
        if (!Number.isInteger(n)) {
          throw new Error(`--trials must be an integer, got "${raw}"`);
        }
        if (n < MIN_TRIALS) {
          throw new Error(
            `--trials must be at least ${MIN_TRIALS} (got ${n}); fewer sessions per arm cannot support a variance estimate`,
          );
        }
        parsed.trials = n;
        break;
      }
      case "--arm": {
        const raw = next();
        if (raw === "both") parsed.arms = [...ARMS];
        else if (ARMS.includes(raw)) parsed.arms = [raw];
        else throw new Error(`--arm must be with|without|both, got "${raw}"`);
        break;
      }
      case "--model": {
        const raw = next();
        if (!raw.includes("/")) {
          throw new Error(`--model must be providerID/modelID, got "${raw}"`);
        }
        parsed.model = raw;
        break;
      }
      default:
        throw new Error(`unknown argument "${argv[i]}"`);
    }
  }
  parsed.paired = !parsed.help && argv.length > 0;
  return parsed;
}

/** One session plan per arm per trial, in arm-then-trial order. */
export function planSessions({ trials, arms = [...ARMS], model }) {
  if (!Number.isInteger(trials) || trials < MIN_TRIALS) {
    throw new Error(`trials must be an integer >= ${MIN_TRIALS}, got ${trials}`);
  }
  if (!Array.isArray(arms) || arms.length === 0 || arms.some((a) => !ARMS.includes(a))) {
    throw new Error(
      `arms must be a non-empty subset of ${ARMS.join("|")}, got ${JSON.stringify(arms)}`,
    );
  }
  if (typeof model !== "string" || model.length === 0) {
    throw new Error("model is required (providerID/modelID)");
  }
  const provider = model.includes("/") ? model.slice(0, model.indexOf("/")) : "unknown";
  const plans = [];
  for (const arm of arms) {
    for (let trial = 1; trial <= trials; trial++) {
      plans.push({ arm, trial, model, provider, cases: CASES.length });
    }
  }
  return plans;
}

const VERDICT_LINE = /^\s*EVAL\s+(E\d+)\s+(PASS|FAIL)\b.*$/i;

/** `EVAL <ID> PASS|FAIL <detail>` marker lines out of a session reply; last wins. */
export function parseVerdicts(text) {
  const verdicts = {};
  for (const line of String(text ?? "").split("\n")) {
    const match = VERDICT_LINE.exec(line);
    if (match) verdicts[match[1].toUpperCase()] = match[2].toLowerCase();
  }
  return verdicts;
}

/** Sample variance (ddof=1); null below 2 values, reported as such. */
function sampleVariance(values) {
  if (values.length < 2) return null;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
}

/**
 * Aggregate session rows into per-arm per-case pass counts, per-arm pass
 * rates, the with−without difference in percentage points, n (conclusive
 * sessions per arm) and the variance of per-trial pass rates. A walled row is
 * inconclusive: excluded from n, counts and rates, named in `walled`.
 * Rows: { arm, trial, model, provider, walled, reason?, verdicts? }.
 */
export function aggregate(rows) {
  const perArm = {};
  for (const arm of ARMS) {
    const armRows = rows.filter((row) => row.arm === arm);
    // Per-trial rates follow the trial number, never the row arrival order.
    const conclusive = armRows.filter((row) => !row.walled).sort((a, b) => a.trial - b.trial);
    const passes = {};
    const fails = {};
    for (const c of CASES) {
      passes[c.id] = 0;
      fails[c.id] = 0;
    }
    let noVerdicts = 0;
    for (const row of conclusive) {
      for (const c of CASES) {
        const verdict = row.verdicts?.[c.id];
        if (verdict === "pass") passes[c.id] += 1;
        else if (verdict === "fail") fails[c.id] += 1;
        else noVerdicts += 1;
      }
    }
    const total = CASES.length * conclusive.length;
    const passedTotal = CASES.reduce((sum, c) => sum + passes[c.id], 0);
    const trialRates = conclusive.map(
      (row) => CASES.filter((c) => row.verdicts?.[c.id] === "pass").length / CASES.length,
    );
    perArm[arm] = {
      sessions: armRows.length,
      n: conclusive.length,
      walled: armRows.length - conclusive.length,
      passes,
      fails,
      noVerdicts,
      passedTotal,
      total,
      rate: total > 0 ? passedTotal / total : null,
      trialRates,
      variance: sampleVariance(trialRates),
    };
  }
  let diff = { pp: null, byCase: null };
  if (perArm.with.rate !== null && perArm.without.rate !== null) {
    const byCase = {};
    for (const c of CASES) {
      byCase[c.id] = perArm.with.passes[c.id] - perArm.without.passes[c.id];
    }
    diff = { pp: (perArm.with.rate - perArm.without.rate) * 100, byCase };
  }
  const failTotal = ARMS.reduce(
    (sum, arm) => sum + CASES.reduce((s, c) => s + perArm[arm].fails[c.id], 0),
    0,
  );
  const walledTotal = ARMS.reduce((sum, arm) => sum + perArm[arm].walled, 0);
  return { perArm, diff, failTotal, walledTotal };
}

function pct(rate) {
  return rate === null ? "n/a" : `${(rate * 100).toFixed(1)}%`;
}
function signed(n) {
  return `${n >= 0 ? "+" : ""}${n}`;
}
function fmtVariance(v) {
  return v === null ? "null" : v.toFixed(6);
}

export function renderReport(agg, { model, override, arms = [...ARMS] } = {}) {
  const lines = [];
  lines.push("arggon-cli skill evals — paired round: with skill vs without skill");
  lines.push(`model: ${model ?? "unknown"} (override: ${override ?? "default"})`);
  for (const arm of arms) {
    const a = agg.perArm[arm];
    const spare = a.noVerdicts > 0 ? `, ${a.noVerdicts} case(s) without a verdict` : "";
    lines.push(
      `${arm}: n=${a.n} conclusive, ${a.walled} walled${spare} — pass rate ${pct(a.rate)} (${a.passedTotal}/${a.total})`,
    );
  }
  const pp = agg.diff.pp;
  if (arms.length === 2) {
    lines.push(
      `difference: ${pp === null ? "n/a" : `${signed(pp)} pp`} (with − without), n=${agg.perArm.with.n}/${agg.perArm.without.n}`,
    );
    lines.push(
      `variance: sample variance of per-trial pass rates (ddof=1) — with ${fmtVariance(agg.perArm.with.variance)}, without ${fmtVariance(agg.perArm.without.variance)} (null below 2 conclusive trials)`,
    );
  }
  lines.push("per-case pass counts (Δ = with − without):");
  for (const c of CASES) {
    const w = agg.perArm.with.passes[c.id];
    const o = agg.perArm.without.passes[c.id];
    const d = agg.diff.byCase === null ? "n/a" : signed(agg.diff.byCase[c.id]);
    lines.push(
      `  ${c.id.padEnd(4)} with ${w}/${agg.perArm.with.n}  without ${o}/${agg.perArm.without.n}  Δ ${d}`,
    );
  }
  return lines.join("\n");
}

/**
 * The raw round table in the shape EVALS.md appends: ID, task, pass predicate,
 * then one ✅/❌/— column per session (arm·trial). Walled sessions render —.
 */
export function renderEvalsTable(rows) {
  const columns = rows.map((row) => ({ label: `${row.arm}·t${row.trial}`, row }));
  const pad = ["---", "---", "---", ...columns.map(() => "---")];
  const header = `| ID | Task | Pass predicate | ${columns.map((c) => c.label).join(" | ")} |`;
  const rule = `| ${pad.join(" | ")} |`;
  const body = CASES.map((c) => {
    const cells = columns.map(({ row }) => {
      if (row.walled) return "—";
      const verdict = row.verdicts?.[c.id];
      return verdict === "pass" ? "✅" : verdict === "fail" ? "❌" : "—";
    });
    return `| ${c.id} | ${c.task} | ${c.predicate} | ${cells.join(" | ")} |`;
  });
  return [header, rule, ...body].join("\n");
}

/**
 * Provider quota/availability wall, detected per transcript — the class the
 * wave harness died on (bug-wave-probe-file-check-model-dependent, PR #641's
 * run). Mirrors `quotaReason` in smoke/opencode-wave.ts; kept local so the
 * eval harness stays one directory. A walled session is inconclusive: never a
 * pass, never a product failure.
 */
const QUOTA_ERROR =
  /provider\.quota|QuotaExceeded|FreeLimitGoActive|go-active|Free usage limit|usage limit|rate limit|Model unavailable|no route/i;

export function quotaReason(stdout, stderr) {
  for (const line of String(stdout ?? "").split("\n")) {
    if (!line.includes('"error"')) continue;
    try {
      const event = JSON.parse(line);
      const rendered = JSON.stringify(event.error ?? event.part?.state?.error ?? "");
      if (QUOTA_ERROR.test(rendered)) return rendered.slice(0, 160);
    } catch {
      // A line that merely quotes "error" without parsing is transcript noise.
    }
  }
  const errText = String(stderr ?? "");
  return QUOTA_ERROR.test(errText) ? errText.trim().split("\n")[0].slice(0, 160) : undefined;
}


export function captureEvalFailures(verdicts, options = {}) {
  const env = options.env ?? (typeof process !== "undefined" ? process.env : {});
  const cwd = options.cwd;
  const exec = options.exec;
  if (typeof exec !== "function") {
    throw new Error("captureEvalFailures requires an exec function");
  }
  const cli = options.cli;
  const node = options.node ?? (typeof process !== "undefined" ? process.execPath : "node");
  const spawned = [];
  for (const c of CASES) {
    if (verdicts?.[c.id] !== "fail") continue;
    const caseId = c.id;
    const args = [
      cli,
      "friction",
      `eval case ${caseId} failed`,
      "--command",
      `eval ${caseId}`,
      "--error",
      "EVAL_FAILED",
      "--harness",
      "evals",
      "--json",
    ];
    exec(node, args, { cwd, env, stdio: "ignore" });
    spawned.push(caseId);
  }
  return spawned;
}
