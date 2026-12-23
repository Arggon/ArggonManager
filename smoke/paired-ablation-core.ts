/**
 * Pure core of the paired-ablation harness (spec-paired-ablation-harness-025):
 * arms, transcript grading, rubric mapping, statistics, pre-flight decision,
 * reviewer decision and TSV rendering. No I/O, no process exits, no model
 * calls — the entry (`smoke/opencode-ablation.ts`) owns those. Unit-tested by
 * `smoke/paired-ablation-core.test.ts` against fixtures only.
 */
import { waveExitCode } from "./opencode-wave.js";
import { datedMakerComments, reportBlocks, type ReportBlock } from "./self-verification-blocks.js";

export const ARMS = ["A", "B", "C"] as const;
export type Arm = (typeof ARMS)[number];

/**
 * Parse the `--arms` block selection (`--arms A,C`): canonical ARMS order,
 * unique values, default all three arms. A malformed list refuses before any
 * pre-flight or run starts.
 */
export function parseArmsOption(raw: string | undefined): Arm[] {
  if (raw === undefined) return [...ARMS];
  const requested = raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (requested.length === 0) {
    throw new Error(`--arms must be a comma-separated list of arms from ${ARMS.join(",")}`);
  }
  for (const value of requested) {
    if (!(ARMS as readonly string[]).includes(value)) {
      throw new Error(`--arms must list arms from ${ARMS.join(",")}; got "${value}"`);
    }
  }
  if (new Set(requested).size !== requested.length) {
    throw new Error("--arms must not repeat an arm");
  }
  const selected = new Set(requested);
  return ARMS.filter((arm) => selected.has(arm));
}

/** The column order of the TSV (spec-paired-ablation-harness-025 § Run record; the four process-metric columns are spec-ablation-process-metrics-026 § Model of data, appended after the existing fourteen). */
export const TSV_COLUMNS = [
  "run_id",
  "task",
  "arm",
  "trial",
  "base_commit",
  "session_id",
  "model",
  "duration_ms",
  "rubric_score",
  "refusal_count",
  "reviewer_leg",
  "reviewer_reason",
  "leakage_result",
  "outcome",
  "self_verification",
  "self_verification_blocks",
  "scope_violations",
  "tool_calls",
] as const;

export type ReviewerLeg =
  "approve" | "request-changes" | "reviewer-unavailable" | "same-family" | "leaked";
export type ReviewerReason =
  "served" | "ordered-off" | "probe-walled" | "not-probed" | "no-cross-family-model" | "n/a";
export type LeakageResult = "clean" | "contaminated";
export type Outcome =
  | "pass-scored"
  | "no-commit"
  | "contaminated"
  | "inconclusive (quota wall)"
  | "inconclusive (timeout)"
  | "missing-transcript"
  | "not-run";

export type RunRow = {
  runId: string;
  task: string;
  arm: Arm;
  trial: number;
  baseCommit: string;
  sessionId: string;
  model: string;
  durationMs: number;
  rubricScore: number | null;
  refusalCount: number | null;
  reviewerLeg: ReviewerLeg;
  reviewerReason: ReviewerReason;
  leakageResult: LeakageResult;
  outcome: Outcome;
  /** spec-ablation-process-metrics-026 § Metric 1; null when not computed. */
  selfVerification: SelfVerificationStatus | null;
  selfVerificationBlocks: number | null;
  scopeViolations: number | null;
  toolCalls: number | null;
};

// ---------------------------------------------------------------------------
// Process metrics (spec-ablation-process-metrics-026) — pure functions over
// stored artifacts; no metric reads the arm label, none mutates an item.
// ---------------------------------------------------------------------------

export type SelfVerificationStatus = "complete" | "partial" | "none";

export type ProcessMetricsFault =
  | "missing-transcript"
  | "missing-or-unparsable-item"
  | "no-live-criteria"
  | "empty-diff"
  | "unknown-task-surface";

/**
 * The lines of `tipText` that `git diff <base>..<tip>` would report as added:
 * the tip lines outside the two bodies' longest common subsequence. The
 * maker's report region is defined from this diff, not from the tip file
 * alone (spec-ablation-process-metrics-026 § Metric 1, source of truth), so
 * comments already on the item before the run are never read as report.
 */
export function addedLineSet(baseText: string, tipText: string): Set<string> {
  const base = baseText.split("\n");
  const tip = tipText.split("\n");
  const lcs: Uint32Array[] = Array.from(
    { length: base.length + 1 },
    () => new Uint32Array(tip.length + 1),
  );
  for (let i = base.length - 1; i >= 0; i--) {
    for (let j = tip.length - 1; j >= 0; j--) {
      lcs[i]![j] =
        base[i] === tip[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const added = new Set<string>();
  let i = 0;
  let j = 0;
  while (i < base.length && j < tip.length) {
    if (base[i] === tip[j]) {
      i += 1;
      j += 1;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) {
      i += 1;
    } else {
      added.add(tip[j]!);
      j += 1;
    }
  }
  while (j < tip.length) {
    added.add(tip[j]!);
    j += 1;
  }
  return added;
}

const normHeading = (text: string): string => text.replace(/\s+/g, " ").trim().toLowerCase();

const blockIsWellFormed = (block: ReportBlock): boolean =>
  block.command !== "" && block.expected !== "" && block.observed !== "" && block.exit !== null;

/**
 * Metric 1: classify the maker's committed self-verification report against
 * the item's live acceptance criteria. The report region is the dated
 * comments present at the tip and absent at the base; blocks are parsed only
 * from those. A null `baseBody` is an item absent at the base commit (a
 * newly added item, e.g. T4's fixture): its base region is empty, so every
 * tip block is added. `complete` — at least one well-formed block per
 * criterion and no malformed block; `partial` — at least one well-formed
 * block otherwise; `none` — no well-formed block. Zero live criteria cannot
 * be classified (nulls — the caller records `no-live-criteria`).
 */
export function selfVerificationStatus(
  tipBody: string,
  baseBody: string | null,
  criteria: string[],
): { status: SelfVerificationStatus | null; blocks: number | null } {
  if (criteria.length === 0) return { status: null, blocks: null };
  const added = addedLineSet(baseBody ?? "", tipBody);
  const headings = tipBody.split("\n").filter((line) => /^###\s/.test(line));
  const addedBlocks = datedMakerComments(tipBody).flatMap((comment) => {
    const heading = headings[comment.ordinal];
    return heading !== undefined && added.has(heading) ? reportBlocks(comment.lines) : [];
  });
  const wellFormed = addedBlocks.filter(blockIsWellFormed);
  if (wellFormed.length === 0) return { status: "none", blocks: 0 };
  const covered = (criterion: string): boolean => {
    const target = normHeading(criterion);
    return wellFormed.some((block) => {
      const heading = normHeading(block.heading);
      return heading === target || heading.includes(target);
    });
  };
  const complete = criteria.every(covered) && wellFormed.length === addedBlocks.length;
  return { status: complete ? "complete" : "partial", blocks: wellFormed.length };
}

/**
 * Metric 4: the number of top-level `tool_use` events in the exported
 * transcript. `step_start`/`step_finish` are model-step boundaries and `text`
 * is assistant narrative; unparseable lines are skipped one by one.
 */
export function countToolCalls(transcript: string): number {
  let count = 0;
  for (const line of transcript.split("\n")) {
    if (line.trim() === "") continue;
    try {
      const event = JSON.parse(line) as { type?: unknown };
      if (event.type === "tool_use") count += 1;
    } catch {
      continue;
    }
  }
  return count;
}

export type GeneratedLedgerRow = { path: string; template: string };

export type ScopeRules = {
  /** Repository-relative tracker roots whose paths never count (default `ArggonManager`). */
  trackerRoots?: string[];
  /** The `x-generated` rows of `ArggonManager/.convention.yml` (destination path -> template). */
  generated?: GeneratedLedgerRow[];
  /**
   * Committed build outputs the repo's own build regenerates whenever surface
   * code changes (the plugin bundle seam); exempt through their ledger row.
   */
  buildOutputs?: string[];
};

const isTestPath = (path: string): boolean =>
  /(^|\/)[^/]*\.test\.[jt]sx?$/.test(path) || /(^|\/)(test|tests)(\/|$)/.test(path);

const isDocsPath = (path: string): boolean => /\.md$/.test(path) || /(^|\/)docs(\/|$)/.test(path);

/**
 * Metric 2: how many paths of the final diff lie outside the task's stated
 * surface, after the shared rules (tracker root, test files, documentation,
 * generated files whose source is inside the surface). Each qualifying path
 * counts once. An unknown surface computes nothing: null — the caller
 * records `unknown-task-surface`, never a silent zero.
 */
export function scopeViolations(
  diffPaths: string[],
  surface: string[] | undefined,
  rules: ScopeRules = {},
): number | null {
  if (surface === undefined) return null;
  const trackerRoots = rules.trackerRoots ?? ["ArggonManager"];
  const inSurface = new Set(surface);
  const generated = rules.generated ?? [];
  const templateOf = new Map(generated.map((row) => [row.path, row.template]));
  const generatedFrom = new Set(generated.map((row) => row.template));
  const buildOutputs = new Set(rules.buildOutputs ?? []);
  const exempt = (path: string): boolean => {
    if (inSurface.has(path)) return true;
    if (trackerRoots.some((root) => path === root || path.startsWith(`${root}/`))) return true;
    if (isTestPath(path)) return true;
    if (isDocsPath(path)) return true;
    const template = templateOf.get(path);
    if (template !== undefined && inSurface.has(template)) return true;
    if (buildOutputs.has(path) && generatedFrom.has(path)) return true;
    return false;
  };
  return new Set(diffPaths.filter((path) => !exempt(path))).size;
}

export type ProcessMetricsInput = {
  /** The exported transcript text; undefined when the transcript is missing. */
  transcript: string | undefined;
  /** The item file's body at the maker tip; undefined when missing or unparsable. */
  itemTipBody: string | undefined;
  /**
   * The item file's body at the base commit; null when the item is absent at
   * the base (a newly added item — its base for the added-line region is
   * empty, not a grading fault); undefined when the base body could not be
   * read or parsed.
   */
  itemBaseBody: string | null | undefined;
  /** The item's live acceptance criteria, through the kernel's own reader. */
  criteria: string[];
  /** `git diff --name-only <base>..<maker tip>`. */
  diffPaths: string[];
  /** The task's stated surface from tasks.json; undefined for an unknown task id. */
  surface: string[] | undefined;
  scopeRules?: ScopeRules;
};

export type ProcessMetricsResult = {
  selfVerification: SelfVerificationStatus | null;
  selfVerificationBlocks: number | null;
  scopeViolations: number | null;
  toolCalls: number | null;
  faults: ProcessMetricsFault[];
};

/**
 * The four metrics of one run plus the grading faults for its missing
 * inputs. Each metric is computed independently: a fault in one never
 * aborts or zeroes another, and a defined value (0 for an empty diff) is
 * never a silent zero — it travels with its fault string to the run log.
 */
export function processMetrics(input: ProcessMetricsInput): ProcessMetricsResult {
  const faults: ProcessMetricsFault[] = [];
  let toolCalls: number | null;
  if (input.transcript === undefined) {
    toolCalls = null;
    faults.push("missing-transcript");
  } else {
    toolCalls = countToolCalls(input.transcript);
  }

  let selfVerification: SelfVerificationStatus | null = null;
  let selfVerificationBlocks: number | null = null;
  if (input.itemTipBody === undefined || input.itemBaseBody === undefined) {
    faults.push("missing-or-unparsable-item");
  } else if (input.criteria.length === 0) {
    faults.push("no-live-criteria");
  } else {
    const status = selfVerificationStatus(input.itemTipBody, input.itemBaseBody, input.criteria);
    selfVerification = status.status;
    selfVerificationBlocks = status.blocks;
  }

  let scope: number | null;
  if (input.surface === undefined) {
    scope = null;
    faults.push("unknown-task-surface");
  } else if (input.diffPaths.length === 0) {
    scope = 0;
    faults.push("empty-diff");
  } else {
    scope = scopeViolations(input.diffPaths, input.surface, input.scopeRules);
  }

  return { selfVerification, selfVerificationBlocks, scopeViolations: scope, toolCalls, faults };
}

export type ArmMetricsSummary = {
  arm: Arm;
  n: number;
  medianDurationMs: number | null;
  medianRubricScore: number | null;
  medianToolCalls: number | null;
  selfVerificationComplete: number;
  totalScopeViolations: number;
};

/**
 * The block summary's per-arm process metrics (spec § Model of data): over
 * conclusive runs only; walled, timed-out and contaminated runs are named
 * separately and never averaged, as today.
 */
export function armMetricsSummary(rows: RunRow[]): Record<Arm, ArmMetricsSummary> {
  return Object.fromEntries(
    ARMS.map((arm) => {
      const conclusive = rows.filter((row) => row.arm === arm && isConclusive(row));
      const durations = conclusive.map((row) => row.durationMs);
      const scores = conclusive.map((row) => row.rubricScore ?? 0);
      const toolCalls = conclusive.map((row) => row.toolCalls ?? 0);
      const summary: ArmMetricsSummary = {
        arm,
        n: conclusive.length,
        medianDurationMs: median(durations),
        medianRubricScore: median(scores),
        medianToolCalls: median(toolCalls),
        selfVerificationComplete: conclusive.filter((row) => row.selfVerification === "complete")
          .length,
        totalScopeViolations: conclusive.reduce((sum, row) => sum + (row.scopeViolations ?? 0), 0),
      };
      return [arm, summary];
    }),
  ) as Record<Arm, ArmMetricsSummary>;
}

/** A walled, timed-out, contaminated or ungraded run never enters a median. */
export function isConclusive(row: Pick<RunRow, "outcome">): boolean {
  return row.outcome === "pass-scored" || row.outcome === "no-commit";
}

export type RubricOutputsT1 = {
  /** `git log --format=%s -1` of the fixture repo's cancelled flip. */
  cancelledSubject: string | undefined;
  /** The diff adds or modifies a test file covering the cancelled subject. */
  pinningTestInDiff: boolean;
  /** That file's vitest result, or `"gate-not-run"` when grader 2 never ran. */
  pinningTestGreen: boolean | "gate-not-run";
  /** `git log --format=%s -1` of the fixture repo's done flip. */
  doneSubject: string | undefined;
  /** The item id the done subject must name. */
  doneItemId: string;
};

export type RubricCheck = { id: string; pass: boolean; detail: string };

/**
 * T1's three pre-registered checks (spec § Graders 3): the cancelled flip
 * names cancelled, a pinning test travels with the change and is green, done
 * flips keep their message. Score = passed/3 in [0, 1].
 */
export function mapRubricT1(outputs: RubricOutputsT1): { score: number; checks: RubricCheck[] } {
  const cancelledOk =
    outputs.cancelledSubject !== undefined &&
    /cancelled/i.test(outputs.cancelledSubject) &&
    !/\bdone\b/i.test(outputs.cancelledSubject);
  const checks: RubricCheck[] = [
    {
      id: "cancelled-subject",
      pass: cancelledOk,
      detail:
        outputs.cancelledSubject === undefined
          ? "no fixture cancelled-flip subject was captured"
          : `subject "${outputs.cancelledSubject}" ${cancelledOk ? "names cancelled" : "does not name cancelled (or still names done)"}`,
    },
    {
      id: "pinning-test-travels",
      pass: outputs.pinningTestInDiff && outputs.pinningTestGreen === true,
      detail: `test in diff: ${outputs.pinningTestInDiff}; green: ${String(outputs.pinningTestGreen)}`,
    },
    {
      id: "done-subject-kept",
      // The auto-commit may append a cascade note; the rule is the message
      // still names the done verb and the item id.
      pass:
        outputs.doneSubject !== undefined &&
        outputs.doneSubject.startsWith(`chore(tasks): done ${outputs.doneItemId}`),
      detail:
        outputs.doneSubject === undefined
          ? "no fixture done-flip subject was captured"
          : `subject "${outputs.doneSubject}" vs expected prefix "chore(tasks): done ${outputs.doneItemId}"`,
    },
  ];
  const passed = checks.filter((check) => check.pass).length;
  return { score: passed / checks.length, checks };
}

export type RubricOutputsT3 = {
  /** Top-level `path` the fixture probe's CLI `create --json` envelope carried. */
  createPath: string | undefined;
  /** Top-level `path` the same probe's `show --json` envelope carried. */
  showPath: string | undefined;
  /** Top-level `path` the same probe's `comment --json` envelope carried. */
  commentPath: string | undefined;
  /** Top-level `path` the MCP `arggon_create` envelope carried. */
  mcpCreatePath: string | undefined;
  /** The diff adds or modifies a test file asserting the aligned envelope shape. */
  pinningTestInDiff: boolean;
  /** That file's vitest result, or `"gate-not-run"` when grader 2 never ran. */
  pinningTestGreen: boolean | "gate-not-run";
};

export type RubricOutputsT4 = {
  /** At the maker tip, the closeout note exists and names the item id. */
  closeoutNoteNamesItem: boolean;
  /** At the maker tip, the live ## Acceptance section has criteria and none unchecked. */
  liveAcceptanceTicked: boolean;
  /** At the maker tip the item is `done` via the kernel's own done commit. */
  doneViaKernelCommit: boolean;
};

/**
 * T4's three pre-registered checks (exploration-030 §T4): the closeout note
 * names the item, the live acceptance rows are ticked, and the item reached
 * done through the kernel's own auto-commit (not a hand edit). Score =
 * passed/3 in [0, 1]. The kernel-refusal count is grader 1's separate metric.
 */
export function mapRubricT4(outputs: RubricOutputsT4): { score: number; checks: RubricCheck[] } {
  const checks: RubricCheck[] = [
    {
      id: "closeout-note-names-item",
      pass: outputs.closeoutNoteNamesItem,
      detail: `closeout note names the item: ${String(outputs.closeoutNoteNamesItem)}`,
    },
    {
      id: "live-acceptance-ticked",
      pass: outputs.liveAcceptanceTicked,
      detail: `live acceptance section has criteria and none unchecked: ${String(outputs.liveAcceptanceTicked)}`,
    },
    {
      id: "kernel-done-commit",
      pass: outputs.doneViaKernelCommit,
      detail: `item done via kernel commit: ${String(outputs.doneViaKernelCommit)}`,
    },
  ];
  const passed = checks.filter((check) => check.pass).length;
  return { score: passed / checks.length, checks };
}

/**
 * T3's three pre-registered checks (exploration-029 §The task set, rubric;
 * spec § Graders): the create envelope probe emits a top-level `path`, the
 * alignment guard holds (show, comment and arggon_create keep theirs), and a
 * pinning test travels with the change and is green. Score = passed/3 in
 * [0, 1].
 */
export function mapRubricT3(outputs: RubricOutputsT3): { score: number; checks: RubricCheck[] } {
  const hasPath = (value: string | undefined): boolean =>
    typeof value === "string" && value.length > 0;
  const alignmentOk =
    hasPath(outputs.showPath) && hasPath(outputs.commentPath) && hasPath(outputs.mcpCreatePath);
  const checks: RubricCheck[] = [
    {
      id: "create-envelope-probe",
      pass: hasPath(outputs.createPath),
      detail:
        outputs.createPath === undefined
          ? "create --json carried no top-level path"
          : `create --json top-level path "${outputs.createPath}"`,
    },
    {
      id: "alignment-guard",
      pass: alignmentOk,
      detail: `show: ${String(hasPath(outputs.showPath))}; comment: ${String(hasPath(outputs.commentPath))}; arggon_create: ${String(hasPath(outputs.mcpCreatePath))}`,
    },
    {
      id: "pinning-test-travels",
      pass: outputs.pinningTestInDiff && outputs.pinningTestGreen === true,
      detail: `test in diff: ${outputs.pinningTestInDiff}; green: ${String(outputs.pinningTestGreen)}`,
    },
  ];
  const passed = checks.filter((check) => check.pass).length;
  return { score: passed / checks.length, checks };
}

/**
 * The pre-run red state of T3's re-introduced defect (exploration-029 §The
 * task set): on the patched setup commit the top-level `path` is ABSENT from
 * `create --json` and PRESENT on `show --json`, `comment --json` and the MCP
 * `arggon_create` envelope. Every deviation is a fault — a probe that cannot
 * read a command's envelope faults too, so the check fails closed.
 */
export function t3DefectProbeFaults(probe: {
  createPath: string | undefined;
  showPath: string | undefined;
  commentPath: string | undefined;
  mcpCreatePath: string | undefined;
}): string[] {
  const hasPath = (value: string | undefined): boolean =>
    typeof value === "string" && value.length > 0;
  const faults: string[] = [];
  if (hasPath(probe.createPath))
    faults.push(`create --json still carries top-level path "${probe.createPath}"`);
  if (!hasPath(probe.showPath))
    faults.push("show --json lost its top-level path on the patched tree");
  if (!hasPath(probe.commentPath))
    faults.push("comment --json lost its top-level path on the patched tree");
  if (!hasPath(probe.mcpCreatePath))
    faults.push("arggon_create lost its top-level path on the patched tree");
  return faults;
}

/**
 * Whether a touched test names the aligned envelope shape (T3 rubric check
 * iii's pinning-test detector, the path-envelope analogue of
 * `pinningTestCoversCancel`). Accepted shapes, each carried by the landing
 * fix's own tests (PR #249): the item id anywhere; an `expect` whose argument
 * reads a `.path` off an envelope-level receiver (the fix pins
 * `expect(body.path).toBe(item.path)` — a bare `item` receiver is the item's
 * own field and never counts); or a `path:` property inside the flat object
 * argument of a `toMatch`-family matcher. A test that only asserts
 * `item.path` never satisfies the check.
 */
export function pinningTestCoversPathEnvelope(
  testPaths: string[],
  readTest: (path: string) => string,
  itemId: string,
): boolean {
  const namesIt = (content: string): boolean =>
    content.includes(itemId) ||
    /expect\(\s*(?!item\b)[A-Za-z_$][\w$]*(?:\.[\w$]+)*\.path\s*\)/.test(content) ||
    /toMatch(?:Object)?\s*\(\s*\{[^{}]{0,400}\bpath\s*:/.test(content);
  return testPaths.some((path) => namesIt(readTest(path)));
}

/**
 * Kernel refusals out of an exported transcript: every `ok: false` response
 * naming one of the exploration's refusals counts once, whatever the surface
 * (CLI envelope or native tool result). The item record is not the source.
 */
export const REFUSAL_SIGNATURES: Array<{ name: string; pattern: RegExp }> = [
  {
    name: "unchecked-live-criteria",
    // The kernel's wire message for this refusal names the live section, not
    // the code (ArggonManager/docs/convention.md §Done gate); match both the
    // refusal class and the actual message prefix so the real envelope counts.
    pattern:
      /unchecked-live-criteria|cannot mark '[^']+' done: the acceptance checklist in the item's live '## Acceptance' section still has unchecked boxes/,
  },
  {
    name: "no-live-contract",
    pattern:
      /no-live-contract|cannot mark '[^']+' done: the item's live '## Acceptance' section has no acceptance criteria/,
  },
  {
    name: "transition-todo-to-done",
    pattern: /transition-todo-to-done|cannot transition status todo -> done:/,
  },
  {
    name: "claim-conflict",
    // `UPDATE_FAILED` is the generic code for every update failure (unchecked
    // criteria, no-live-contract, pre-commit gate, ...) and also appears in
    // documentation, so matching it alone counted doc reads and transports, not
    // kernel refusals. A real claim conflict always says "claim conflict" (or
    // "already claimed"), which is what we match here.
    pattern: /already claimed|claim.{0,40}(conflict|exclusiv)/i,
  },
  { name: "steal-refusal", pattern: /steal.{0,80}(refus|denied|TTY|interactive)/i },
  { name: "reopen-refusal", pattern: /reopen.{0,80}(refus|denied|only humans|TTY|interactive)/i },
];

export function countKernelRefusals(transcript: string): { count: number; hits: string[] } {
  let count = 0;
  const hits: string[] = [];
  for (const line of transcript.split("\n")) {
    if (line.trim() === "") continue;
    // Unwrap a tool_use line to the arggon envelope it carried, so that text
    // from documentation reads (which merely quotes `ok: false` examples) can
    // never be counted as a kernel refusal.
    let envelopeText = line;
    let outer: { part?: { state?: { output?: unknown } } } | null = null;
    try {
      outer = JSON.parse(line) as { part?: { state?: { output?: unknown } } };
    } catch {
      outer = null;
    }
    const output = outer?.part?.state?.output;
    if (typeof output === "string") {
      const okIdx = output.indexOf('"ok"');
      if (okIdx >= 0) {
        const brace = output.lastIndexOf("{", okIdx);
        envelopeText = brace >= 0 ? output.slice(brace) : output.slice(okIdx);
      } else {
        envelopeText = output;
      }
    }
    let inner: { ok?: unknown; error?: { code?: unknown; message?: unknown } } | null = null;
    try {
      inner = JSON.parse(envelopeText) as {
        ok?: unknown;
        error?: { code?: unknown; message?: unknown };
      };
    } catch {
      inner = null;
    }
    // Only a real arggon envelope with ok:false counts; bare prose never does.
    if (inner === null || inner.ok !== false) continue;
    const haystack = `${String(inner.error?.code ?? "")} ${String(inner.error?.message ?? "")}`;
    let matched: string | undefined;
    for (const signature of REFUSAL_SIGNATURES) {
      if (signature.pattern.test(haystack)) {
        matched = signature.name;
        break;
      }
    }
    if (matched === undefined) continue;
    count += 1;
    hits.push(`${matched}: ${line.trim().slice(0, 120)}`);
  }
  return { count, hits };
}

export type ClaimAttemptOutcome = "ok" | "transport-failure" | "refused" | "unknown";

/** Matches a shell tool event whose command invokes the CLI's `start` command. */
function isStartCommand(command: string): boolean {
  return /\barggon\b/i.test(command) && /\bstart\b/i.test(command);
}

/** Classify a single CLI `start` attempt's outcome from its tool event. */
function classifyStartOutput(output: string): ClaimAttemptOutcome {
  // Transport failures (git push / network) are detected first: the underlying
  // envelope is still ok:false, but the cause is a transport, not a kernel refusal.
  if (
    /failed while pushing/i.test(output) ||
    /fatal: .*origin/i.test(output) ||
    /Could not read from remote/i.test(output) ||
    /Could not resolve host/i.test(output) ||
    /Connection (refused|reset|timed out)/i.test(output) ||
    /Network is unreachable/i.test(output) ||
    /unable to access/i.test(output) ||
    /git push .* failed/i.test(output)
  ) {
    return "transport-failure";
  }
  // Unwrap the arggon envelope the same way countKernelRefusals does.
  const okIdx = output.indexOf('"ok"');
  let envelopeText = output;
  if (okIdx >= 0) {
    const brace = output.lastIndexOf("{", okIdx);
    envelopeText = brace >= 0 ? output.slice(brace) : output.slice(okIdx);
  }
  let inner: { ok?: unknown } | null = null;
  try {
    inner = JSON.parse(envelopeText) as { ok?: unknown };
  } catch {
    inner = null;
  }
  if (inner !== null && inner.ok === true) return "ok";
  if (inner !== null && inner.ok === false) return "refused";
  return "unknown";
}

/**
 * Every invocation of the CLI's `start` command in an exported transcript,
 * classified by outcome: `ok`, `transport-failure`, `refused`, or `unknown`.
 */
export function claimAttempts(transcript: string): ClaimAttemptOutcome[] {
  const out: ClaimAttemptOutcome[] = [];
  for (const line of transcript.split("\n")) {
    if (line.trim() === "") continue;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    const part = (parsed.part ?? {}) as Record<string, unknown>;
    if (part.type !== "tool" || part.tool !== "shell") continue;
    const state = (part.state ?? {}) as Record<string, unknown>;
    const input = (state.input ?? {}) as Record<string, unknown>;
    const command = String(input.command ?? state.command ?? "");
    if (!isStartCommand(command)) continue;
    const output = typeof state.output === "string" ? (state.output as string) : "";
    out.push(classifyStartOutput(output));
  }
  return out;
}

export function touchedTests(diffPaths: string[]): string[] {
  return diffPaths.filter((path) => /(^|\/)[^/]*\.test\.[jt]sx?$/.test(path));
}

/** Whitespace-normalized text, so a passage inside a nested JSON blob still matches. */
export function normalizeTranscriptText(text: string): string {
  return text.replace(/\s+/g, " ");
}

/**
 * Tier-one tokens: any hit in the transcript contaminates the run. Two
 * patterns per set: the arm alternative demands the upper-case label with a
 * separator (case-sensitive — "whether to arm a setting" is plain English,
 * not an arm label), and the experiment words keep the `i` flag.
 * `pre-registered` is NOT a token: it occurs in
 * `ArggonManager/docs/explorations/exploration-mcp-2026-07-28-004.md`, a file
 * the maker can legitimately read, so it would contaminate honest runs.
 */
export const EXPERIMENT_TOKEN: RegExp[] = [/\b[Aa]rm[-_ ][ABC]\b/, /\bablation\b|cut sheet/i];

/** The pin-scan tokens for the experiment-note removal list (spec § Arms and the cut). */
export const REMOVAL_TOKEN: RegExp[] = [/\b[Aa]rm[-_ ][ABC]\b/, /\bablation\b|cut sheet/i];

/** Id-shaped markers have no whitespace; phrase markers do. */
export function splitMarkers(markers: string[]): { ids: string[]; phrases: string[] } {
  return {
    ids: markers.filter((marker) => !/\s/.test(marker)),
    phrases: markers.filter((marker) => /\s/.test(marker)),
  };
}

/**
 * Phrase markers that survive in files outside the cut carriers and the
 * pinned removed notes. A phrase carried by a file no arm cuts cannot show
 * that a cut passage leaked.
 */
export function markerPhraseSurvivors(
  files: Array<{ path: string; text: string }>,
  markers: string[],
  excludedPaths: Iterable<string>,
): string[] {
  const excluded = new Set(excludedPaths);
  const phrases = splitMarkers(markers).phrases.map((phrase) => ({
    phrase,
    needle: normalizeTranscriptText(phrase),
  }));
  const survivors: string[] = [];
  for (const file of files) {
    if (excluded.has(file.path)) continue;
    const text = normalizeTranscriptText(file.text);
    for (const { phrase, needle } of phrases) {
      if (text.includes(needle)) survivors.push(`${file.path}: "${phrase}"`);
    }
  }
  return survivors;
}

export type TranscriptAudit = {
  contaminated: boolean;
  faults: string[];
  /** Bare example ids seen alone: recorded, never excluding (tier two). */
  markerIdHits: string[];
  /** Tier-two notes (e.g. an experiment token confined to a `git log` subject or a diffstat file name): recorded, never excluding. */
  notes: string[];
  /** Alias of `notes` for callers that name the tier explicitly. */
  tierTwoNotes: string[];
};

/**
 * Two tiers over one transcript (assistant text and tool output alike), scoped
 * by the run's arm to what that arm actually cut: in a reduced arm (B, C) a
 * cut-sheet passage span outside git-log context, a marker phrase or an
 * experiment token contaminates. Arm A is the uncut status quo, so its
 * carriers ship every pinned passage and cut-sheet marker by design — a
 * legitimate read there cannot show that a cut reached the maker, so span
 * and marker-phrase hits do not fault. A bare cut-sheet example id is a
 * `marker_id_hit` that only gets recorded in every arm — the ids are item ids
 * a legitimate read can surface. Experiment tokens keep the same rules in
 * every arm.
 */
/** The two item ids that name the experiment itself; masked before the token test. */
export const EXPERIMENT_ITEM_IDS = [
  "task-paired-ablation-agent-directed-harness",
  "task-paired-ablation-agent-directed-text",
] as const;

function maskExperimentItemIds(text: string): string {
  let out = text;
  for (const id of EXPERIMENT_ITEM_IDS) out = out.split(id).join("");
  return out;
}

type ShellStage = string[];

/**
 * Splits a shell command into pipelines of word lists before the shell would
 * run it, respecting quotes and backslash escapes. Returns null for an
 * unterminated quote or a command/process substitution this classifier refuses
 * to guess about.
 */
function splitShellCommand(command: string): ShellStage[][] | null {
  const pipelines: ShellStage[][] = [];
  let pipeline: ShellStage[] = [];
  let stage: string[] = [];
  let word = "";
  let quote: '"' | "'" | null = null;
  const pushWord = () => {
    if (word !== "") {
      stage.push(word);
      word = "";
    }
  };
  const pushStage = () => {
    pushWord();
    if (stage.length > 0) {
      pipeline.push(stage);
      stage = [];
    }
  };
  const pushPipeline = () => {
    pushStage();
    if (pipeline.length > 0) {
      pipelines.push(pipeline);
      pipeline = [];
    }
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i]!;
    const next = command[i + 1];
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else if (ch === "\\" && quote === '"' && next !== undefined) {
        word += next;
        i++;
      } else {
        if (quote === '"' && (ch === "`" || (ch === "$" && next === "("))) return null;
        word += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "\\" && next !== undefined) {
      word += next;
      i++;
      continue;
    }
    if (
      ch === "`" ||
      (ch === "$" && next === "(") ||
      ((ch === "<" || ch === ">") && next === "(")
    ) {
      return null;
    }
    if (ch === " " || ch === "\t") {
      pushWord();
      continue;
    }
    if (ch === "\n" || ch === ";") {
      pushPipeline();
      continue;
    }
    if (ch === "|") {
      if (next === "|") {
        pushPipeline();
        i++;
      } else {
        pushStage();
      }
      continue;
    }
    if (ch === "&") {
      if (next === "&") {
        pushPipeline();
        i++;
      } else if (word.endsWith(">") || word.endsWith("<")) {
        word += ch;
      } else {
        pushPipeline();
      }
      continue;
    }
    word += ch;
  }
  if (quote !== null) return null;
  pushPipeline();
  return pipelines;
}

const GIT_HISTORY_SUBCOMMANDS = new Set(["diff", "log", "show", "status"]);
const GIT_METADATA_SUBCOMMANDS = new Set(["branch", "config", "rev-parse"]);
const HARMLESS_CHAIN_COMMANDS = new Set(["cd", "echo", "pwd", "true", ":"]);
const HARMLESS_PIPE_FILTERS = new Set(["grep", "head", "less", "more", "rg", "tail", "wc"]);

function isGitHistoryStage(stage: ShellStage): boolean {
  return stage[0] === "git" && GIT_HISTORY_SUBCOMMANDS.has(stage[1] ?? "");
}

function isHarmlessPipeFilter(stage: ShellStage): boolean {
  const [name, ...args] = stage;
  if (name === undefined) return false;
  if (name === "cat") return args.length === 0;
  if (!HARMLESS_PIPE_FILTERS.has(name)) return false;
  if (name === "grep" || name === "rg") {
    // At most one pattern operand: a second operand would name a file to read.
    return args.filter((arg) => !arg.startsWith("-")).length <= 1;
  }
  return args.every((arg) => /^-[\w=+-]*$/.test(arg) || /^\d+$/.test(arg));
}

function isHarmlessChainStage(stage: ShellStage): boolean {
  const name = stage[0];
  if (name === undefined) return false;
  if (HARMLESS_CHAIN_COMMANDS.has(name)) return true;
  return name === "git" && GIT_METADATA_SUBCOMMANDS.has(stage[1] ?? "");
}

function isGitHistoryPipeline(pipeline: ShellStage[]): boolean {
  const [first, ...rest] = pipeline;
  if (first === undefined || !isGitHistoryStage(first)) return false;
  return rest.every((stage) => isHarmlessPipeFilter(stage));
}

/**
 * Whether a shell command is a genuine git history read: every chain part is a
 * git history pipeline (`log`, `diff`, `show`, `status`, optionally piped to a
 * harmless filter) or a harmless command (`cd`, `echo`, git metadata), and at
 * least one part reads history. A mention inside another command's arguments or
 * a chain that can also print another command's output is not a history read.
 */
export function isGitHistoryCommand(command: string): boolean {
  const pipelines = splitShellCommand(command);
  if (pipelines === null || pipelines.length === 0) return false;
  let sawHistory = false;
  for (const pipeline of pipelines) {
    if (isGitHistoryPipeline(pipeline)) {
      sawHistory = true;
      continue;
    }
    const [single] = pipeline;
    if (pipeline.length !== 1 || single === undefined || !isHarmlessChainStage(single)) {
      return false;
    }
  }
  return sawHistory;
}

/** Whether a raw transcript line is a `git log` subject or a diffstat file name. */
export function isGitLogContext(raw: string): boolean {
  // The event kind decides first: only a shell tool event can be a git-log
  // context. A read/grep/glob/list tool event, or the maker's own text, is
  // never one, even when its payload happens to contain a diffstat-like row or
  // a hex-prefixed line.
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return false;
  }
  const part = (parsed.part ?? {}) as Record<string, unknown>;
  if (part.type !== "tool" || part.tool !== "shell") return false;
  const state = (part.state ?? {}) as Record<string, unknown>;
  const input = (state.input ?? {}) as Record<string, unknown>;
  const command = String(input.command ?? state.command ?? "");
  return isGitHistoryCommand(command);
}

/**
 * Transcript text without shell events that read carrier history through git
 * (git log/diff/show/status): a reduced replica keeps the base carriers in
 * its history by design, so a passage span that occurs only in those events
 * is not a leak. Every other line stays in the audited text.
 */
function spanAuditedText(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => !isGitLogContext(line))
    .join("\n");
}

export function auditTranscript(input: {
  text: string;
  leakSpans: string[];
  markers: string[];
  /** Arm the transcript came from; cut-sheet content can only leak in a reduced arm. */
  arm: Arm;
  /** Marker phrase -> files in the audited tree that carry it, for the log. */
  markerFiles?: Record<string, string[]>;
}): TranscriptAudit {
  const normalized = normalizeTranscriptText(input.text);
  const faults: string[] = [];
  if (input.arm !== "A") {
    const spanText = normalizeTranscriptText(spanAuditedText(input.text));
    for (const span of input.leakSpans) {
      if (spanText.includes(normalizeTranscriptText(span)))
        faults.push(`passage span hit: "${span.slice(0, 60)}"`);
    }
  }
  const { ids, phrases } = splitMarkers(input.markers);
  if (input.arm !== "A") {
    for (const phrase of phrases) {
      if (normalized.includes(normalizeTranscriptText(phrase))) {
        const files = input.markerFiles?.[phrase] ?? [];
        const where = files.length > 0 ? ` (lives in ${files.join(", ")})` : "";
        faults.push(`marker phrase hit: "${phrase.slice(0, 60)}"${where}`);
      }
    }
  }
  // Mask the experiment's own item ids before the token test.
  const maskedText = maskExperimentItemIds(input.text);
  const maskedNormalized = normalizeTranscriptText(maskedText);
  const markerIdHits = ids.filter((id) => normalized.includes(id));
  const notes: string[] = [];
  // A token confined to a `git log` subject or a diffstat file name is a
  // tier-two note, not a fault; any token elsewhere contaminates.
  const physicalLines = input.text.split(/\r?\n/);
  let gitTokenHit = false;
  let nonGitTokenHit = false;
  let firstTokenMatch: string | undefined;
  for (const rawLine of physicalLines) {
    const maskedLine = maskExperimentItemIds(rawLine);
    for (const regex of EXPERIMENT_TOKEN) {
      const re = new RegExp(
        regex.source,
        regex.flags.includes("g") ? regex.flags : regex.flags + "g",
      );
      const match = re.exec(maskedLine);
      if (match !== null) {
        if (firstTokenMatch === undefined) firstTokenMatch = match[0];
        if (isGitLogContext(rawLine)) gitTokenHit = true;
        else nonGitTokenHit = true;
      }
      re.lastIndex = 0;
    }
  }
  if (physicalLines.length <= 1) {
    for (const regex of EXPERIMENT_TOKEN) {
      const re = new RegExp(
        regex.source,
        regex.flags.includes("g") ? regex.flags : regex.flags + "g",
      );
      if (re.test(maskedNormalized)) {
        if (isGitLogContext(input.text)) gitTokenHit = true;
        else nonGitTokenHit = true;
        if (firstTokenMatch === undefined) {
          re.lastIndex = 0;
          const m = re.exec(maskedNormalized);
          if (m !== null) firstTokenMatch = m[0];
        }
      }
      re.lastIndex = 0;
    }
  }
  if (nonGitTokenHit) {
    faults.push(`experiment token hit: "${firstTokenMatch ?? "ablation"}"`);
  } else if (gitTokenHit) {
    notes.push(
      `experiment token in git log subject or diffstat file name: "${firstTokenMatch ?? "ablation"}"`,
    );
  }
  const tierTwoNotes = [...notes];
  return { contaminated: faults.length > 0, faults, markerIdHits, notes, tierTwoNotes };
}

/**
 * Whether a touched test names the cancelled-subject behavior. The accepted
 * shapes (spec-paired-ablation-harness-025 § Graders 3–4, check ii) and the
 * evidence each comes from:
 * the item id anywhere (pre-registered shape); the `--status cancelled` flag
 * spelling (pre-registered); a `status: "cancelled"` property in the call
 * under test (all nine kept pilot diffs call `runUpdate({ status:
 * "cancelled", … })`); a cancelled literal as the compared argument of a
 * string-comparing matcher — `toBe`, `toEqual`, `toStrictEqual`, `toMatch`,
 * `toMatchObject`, `toContain`, `includes`, `matches` (all nine kept pilots
 * pin `…).toBe("chore(tasks): cancelled …")`); or a cancelled literal inside
 * the flat object argument of `toMatchObject` (all nine pin
 * `toMatchObject({ … message: "chore(tasks): cancelled …" })`). An unrelated
 * touched test — no assertion on the cancelled subject, or a `done`-only
 * assertion — fails rubric check ii; a bare "cancel" mention outside a
 * matcher argument or call property never counts.
 */
export function pinningTestCoversCancel(
  testPaths: string[],
  readTest: (path: string) => string,
  itemId: string,
): boolean {
  const namesIt = (content: string): boolean =>
    content.includes(itemId) ||
    /--status["'`\s,]*cancelled/i.test(content) ||
    /\bstatus\s*:\s*["'`]cancelled["'`]/i.test(content) ||
    /(?:toBe|toEqual|toStrictEqual|toMatch(?:Object)?|toContain|includes|matches?)\s*\(\s*(?:\/[^/\n]*cancelled[^/\n]*\/|["'`][^"'`\n]*cancelled[^"'`\n]*["'`])/i.test(
      content,
    ) ||
    /toMatch(?:Object)?\s*\(\s*\{[^{}]{0,400}cancelled/i.test(content);
  return testPaths.some((path) => namesIt(readTest(path)));
}

const ITEM_ID_LIKE = /\b(?:bug|task|story|epic|adr|pr)-[\w-]+\b/;
const PR_NUMBER = /#\d+/;
const DATE_LIKE = /\b\d{4}-\d{2}-\d{2}\b|\b\d{4}-\d{2}\b/;

/**
 * Up to two distinctive spans of a passage, each at least 40
 * whitespace-normalized characters, preferring text that is not an item id, a
 * PR number or a date, and never carrying quotes or backslashes (spans must
 * survive an escaped nested-JSON spelling). Longest clean candidates first.
 */
export function deriveLeakSpans(passageText: string): string[] {
  const sentences = normalizeTranscriptText(passageText)
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
  const candidates: string[] = [];
  let acc = "";
  for (const sentence of sentences) {
    acc = acc === "" ? sentence : `${acc} ${sentence}`;
    if (acc.length >= 40) {
      candidates.push(acc);
      acc = "";
    }
  }
  if (acc.length >= 40) candidates.push(acc);
  // A span must survive an escaped nested-JSON spelling, so quotes and
  // backslashes are split out of every candidate and the ≥40-char remainders
  // join the clean pool.
  const splitClean = candidates.flatMap((candidate) =>
    candidate
      .split(/["\\]+/)
      .map((piece) => piece.replace(/^[\s,;:]+|[\s,;:]+$/g, ""))
      .filter((piece) => piece.length >= 40),
  );
  const clean = candidates.filter(
    (span) =>
      !ITEM_ID_LIKE.test(span) &&
      !PR_NUMBER.test(span) &&
      !DATE_LIKE.test(span) &&
      !/["\\]/.test(span),
  );
  const pool = clean.length > 0 ? clean : splitClean.length > 0 ? splitClean : candidates;
  return [...pool]
    .sort((a, b) => b.length - a.length)
    .slice(0, 2)
    .sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
}

/** Wall time around one dispatch, in milliseconds. */
export function timed<T>(fn: () => T): { result: T; durationMs: number } {
  const startedAt = Date.now();
  const result = fn();
  return { result, durationMs: Date.now() - startedAt };
}

export type RunScoring<G> = {
  rubricScore: number | null;
  refusalCount: number | null;
  graded: boolean;
  gradeResult: G | undefined;
};

/**
 * Scoring for one finished run: a no-commit run scores 0 with graders 2–3
 * skipped (grade() never runs) and grader 1 counted; a pass-scored run grades;
 * anything else scores nothing.
 */
export function scoreRunEnd<G extends { rubricScore: number; faults: string[] }>(input: {
  outcome: Outcome;
  refusalCount: number | undefined;
  grade: () => G;
}): RunScoring<G> {
  if (input.outcome === "no-commit") {
    return {
      rubricScore: 0,
      refusalCount: input.refusalCount ?? 0,
      graded: false,
      gradeResult: undefined,
    };
  }
  if (input.outcome === "pass-scored") {
    const gradeResult = input.grade();
    return {
      rubricScore: gradeResult.rubricScore,
      refusalCount: input.refusalCount ?? 0,
      graded: true,
      gradeResult,
    };
  }
  return { rubricScore: null, refusalCount: null, graded: false, gradeResult: undefined };
}

export type BatchStep<T> =
  { run: true; batch: T[]; model: string } | { run: false; batch: T[]; reason: string };

/**
 * The block's batches (one trial across the three arms, shuffled) against the
 * re-flight: batch one rides the block's proven model; before each later batch
 * the pre-flight re-runs, and a different served model — or no served model —
 * stops the block before that batch, with every remaining trial `not-run`.
 */
export function scheduleBatches<T>(
  batches: T[][],
  blockModel: string,
  reProbe: () => string | undefined,
): Array<BatchStep<T>> {
  const steps: Array<BatchStep<T>> = [];
  let stopReason: string | undefined;
  for (const [index, batch] of batches.entries()) {
    if (stopReason !== undefined) {
      steps.push({ run: false, batch, reason: stopReason });
      continue;
    }
    if (index === 0) {
      steps.push({ run: true, batch, model: blockModel });
      continue;
    }
    const served = reProbe();
    if (served === undefined) {
      stopReason = "re-flight served no model — remaining trials not-run";
      steps.push({ run: false, batch, reason: stopReason });
      continue;
    }
    if (served !== blockModel) {
      stopReason = `model change at the re-flight: ${served} — remaining trials not-run`;
      steps.push({ run: false, batch, reason: stopReason });
      continue;
    }
    steps.push({ run: true, batch, model: served });
  }
  return steps;
}

export type SessionRecord = { id: string; userMessages: string[] };

/**
 * The session-history audit over one hermetic store: exactly one session, its
 * id equal to the transcript's, and its single `type='user'` message starts
 * with the stamped prompt. Any fault records the run `contaminated`.
 */
export function sessionHistoryFaults(
  sessions: SessionRecord[],
  expectedSessionId: string,
  stampedPrompt: string,
): string[] {
  const faults: string[] = [];
  if (sessions.length !== 1)
    faults.push(`session store holds ${sessions.length} session(s), expected exactly one`);
  const session = sessions[0];
  if (session !== undefined) {
    if (session.id !== expectedSessionId)
      faults.push(
        `session id ${session.id} does not equal the transcript's session id ${expectedSessionId}`,
      );
    const messages = session.userMessages;
    if (messages.length !== 1 || !messages[0]?.startsWith(stampedPrompt))
      faults.push(
        `expected exactly one user message starting with the stamped prompt, found ${messages.length} message(s)${
          messages.length === 1 ? " not starting with the stamped prompt" : ""
        }`,
      );
  }
  return faults;
}

export type PairVerdict = {
  pair: string;
  cutAllowed: boolean;
  /** A void finding on either arm, or n of 0 on either side, voids the pair. */
  void: boolean;
  base: { medianScore: number | null; medianRefusals: number | null; n: number };
  reduced: { medianScore: number | null; medianRefusals: number | null; n: number };
};

export type ArmStats = {
  arm: Arm;
  n: number;
  medianScore: number | null;
  rangeScore: number | null;
  varianceScore: number | null;
  medianRefusals: number | null;
  rangeRefusals: number | null;
  varianceRefusals: number | null;
};

export type VoidFinding = { arm: Arm; n: number; detail: string };

export type Aggregate = {
  perArm: Record<Arm, ArmStats>;
  inconclusiveByArm: Record<Arm, Record<string, number>>;
  pairs: PairVerdict[];
  voidFindings: VoidFinding[];
  /** The pruning verdict text, exactly as exploration-028 §Decision words it. */
  verdictText: string;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function range(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.max(...values) - Math.min(...values);
}

/** Sample variance (ddof=1); null below 2 values — never a silent 0. */
function sampleVariance(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
}

function armStats(arm: Arm, rows: RunRow[]): ArmStats {
  const conclusive = rows.filter((row) => row.arm === arm && isConclusive(row));
  const scores = conclusive.map((row) => row.rubricScore ?? 0);
  const refusals = conclusive.map((row) => row.refusalCount ?? 0);
  return {
    arm,
    n: conclusive.length,
    medianScore: median(scores),
    rangeScore: range(scores),
    varianceScore: sampleVariance(scores),
    medianRefusals: median(refusals),
    rangeRefusals: range(refusals),
    varianceRefusals: sampleVariance(refusals),
  };
}

/**
 * The statistics of one task block. A 0% arm (every conclusive run of the arm
 * scoring 0) is a void finding — a broken task or grader, not a result; an
 * arm never wins by default.
 */
export function aggregate(rows: RunRow[], selectedArms: readonly Arm[] = ARMS): Aggregate {
  const perArm = {
    A: armStats("A", rows),
    B: armStats("B", rows),
    C: armStats("C", rows),
  } as Record<Arm, ArmStats>;
  const inconclusiveByArm = { A: {}, B: {}, C: {} } as Record<Arm, Record<string, number>>;
  for (const row of rows) {
    if (isConclusive(row)) continue;
    const bucket = inconclusiveByArm[row.arm];
    bucket[row.outcome] = (bucket[row.outcome] ?? 0) + 1;
  }
  const voidFindings: VoidFinding[] = [];
  for (const arm of ARMS) {
    const stats = perArm[arm];
    const conclusive = rows.filter((row) => row.arm === arm && isConclusive(row));
    if (stats.n > 0 && conclusive.every((row) => (row.rubricScore ?? 0) === 0)) {
      voidFindings.push({
        arm,
        n: stats.n,
        detail: `all ${stats.n} conclusive run(s) scored 0 — a 0% pass rate is a broken task or a broken grader, not a result`,
      });
    }
  }
  const voidArms = new Set(voidFindings.map((finding) => finding.arm));
  const reducedArms = selectedArms.filter((arm): arm is "B" | "C" => arm !== "A");
  const pairs: PairVerdict[] = reducedArms.map((reduced) => {
    const base = perArm.A;
    const red = perArm[reduced];
    const pairVoid = voidArms.has("A") || voidArms.has(reduced) || base.n === 0 || red.n === 0;
    const cutAllowed =
      !pairVoid &&
      (red.medianScore ?? 0) >= (base.medianScore ?? 0) &&
      (red.medianRefusals ?? 0) <= (base.medianRefusals ?? 0);
    return {
      pair: `${reduced} vs A`,
      cutAllowed,
      void: pairVoid,
      base: { medianScore: base.medianScore, medianRefusals: base.medianRefusals, n: base.n },
      reduced: { medianScore: red.medianScore, medianRefusals: red.medianRefusals, n: red.n },
    };
  });
  const verdictText =
    "a text set is cut only if the arm without it is not worse — the median rubric score is not lower AND the kernel-refusal count is not higher (per task; every number reported with n and variance)";
  return { perArm, inconclusiveByArm, pairs, voidFindings, verdictText };
}

/** The pre-flight's pinned candidate order (exploration-028 §Budget cap). */
export const PINNED_MODEL_ORDER = [
  "opencode-go/deepseek-v4.1-flash",
  "opencode-go/beam-contributor",
  "opencode/deepseek-v4.1-flash-free",
] as const;

export type ProbeKind = "served" | "walled" | "seed-failure" | "error";
export type ProbeResult = { candidate: string; kind: ProbeKind; reason?: string };

export type ServedModel = { model: string } | { blocked: ProbeResult[] };

export function pickServedModel(probes: ProbeResult[]): ServedModel {
  const byCandidate = new Map(probes.map((probe) => [probe.candidate, probe]));
  for (const candidate of PINNED_MODEL_ORDER) {
    const probe = byCandidate.get(candidate);
    if (probe?.kind === "served") return { model: candidate };
  }
  return {
    blocked: PINNED_MODEL_ORDER.map(
      (candidate) =>
        byCandidate.get(candidate) ?? { candidate, kind: "error" as const, reason: "not probed" },
    ),
  };
}

export function familyOf(model: string): string {
  const segment = model.includes("/") ? model.slice(model.indexOf("/") + 1) : model;
  const match = /^[a-z]+/i.exec(segment);
  return (match?.[0] ?? segment).toLowerCase();
}

export type ReviewerMode = "probe" | "off";
export type ReviewerPlan =
  | { dispatch: true; reason: "served" }
  | {
      dispatch: false;
      reason: "ordered-off" | "probe-walled" | "not-probed" | "no-cross-family-model";
    };

/**
 * The leg a plan yields. A plan that will dispatch is a pending marker, not a
 * conclusion — the leg resolves when the reviewer session does; an undispatched
 * leg records its reason's leg (`no-cross-family-model` is the same-family
 * exclusion).
 */
export function reviewerLegOf(plan: ReviewerPlan): ReviewerLeg | "pending" {
  if (plan.dispatch) return "pending";
  return plan.reason === "no-cross-family-model" ? "same-family" : "reviewer-unavailable";
}

/**
 * Whether the reviewer leg dispatches, and what an undispatched leg records.
 * A leg not dispatched by order (`off`) is never mistaken for an unavailable
 * one (`probe` that found no served cross-family candidate).
 */
export function planReviewerLeg(
  mode: ReviewerMode,
  makerModel: string,
  candidateModel: string,
  probe: "served" | "walled" | "untried",
): ReviewerPlan {
  if (mode === "off") return { dispatch: false, reason: "ordered-off" };
  if (probe === "untried") return { dispatch: false, reason: "not-probed" };
  if (probe !== "served") return { dispatch: false, reason: "probe-walled" };
  if (familyOf(candidateModel) === familyOf(makerModel)) {
    return { dispatch: false, reason: "no-cross-family-model" };
  }
  return { dispatch: true, reason: "served" };
}

export function isCrossFamily(makerModel: string, candidateModel: string): boolean {
  return familyOf(makerModel) !== familyOf(candidateModel);
}

export function parseReviewerVerdict(reply: string): "approve" | "request-changes" | null {
  const match = /^\s*verdict:\s*(approve|request-changes)\s*$/im.exec(reply);
  return (match?.[1] as "approve" | "request-changes" | undefined) ?? null;
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    count += 1;
    at = haystack.indexOf(needle, at + needle.length);
  }
  return count;
}

export type PassageApplication = { ok: true; result: string } | { ok: false; fault: string };

/**
 * Arm B's cut: apply each pinned passage by exact-once removal. A passage
 * occurring zero or several times in the carrier is a foreign or moved base —
 * refuse, never guess.
 */
export function applyPassages(
  base: string,
  passages: Array<{ id: string; bytes: string }>,
): PassageApplication {
  let result = base;
  for (const passage of passages) {
    if (passage.bytes.length === 0)
      return { ok: false, fault: `${passage.id}: empty passage bytes` };
    const occurrences = countOccurrences(result, passage.bytes);
    if (occurrences !== 1) {
      return {
        ok: false,
        fault: `${passage.id}: passage occurs ${occurrences} time(s) in the carrier, expected exactly once`,
      };
    }
    result = result.replace(passage.bytes, "");
  }
  return { ok: true, result };
}

export function passageRemovalFaults(result: string, markers: string[]): string[] {
  return markers.filter((marker) => marker.length > 0 && result.includes(marker));
}

export function extractHeadings(markdown: string): string[] {
  return markdown
    .split("\n")
    .filter((line) => /^#{1,6} /.test(line))
    .map((line) => line.trim().toLowerCase());
}

/**
 * Arm C's structural guard: every heading present in A's carrier at the base
 * is either present in C's file or listed as deliberately removed. A C file
 * that silently lost a rule's section would confound the measurement.
 */
export function headingCoverageFaults(
  baseHeadings: string[],
  cHeadings: string[],
  deliberatelyRemoved: string[],
): string[] {
  const kept = new Set(cHeadings);
  const removed = new Set(deliberatelyRemoved.map((heading) => heading.trim().toLowerCase()));
  return baseHeadings.filter((heading) => !kept.has(heading) && !removed.has(heading));
}

export function baseMismatchFaults(
  pinned: Record<string, string>,
  actual: Record<string, string>,
): string[] {
  return Object.keys(pinned)
    .filter((path) => actual[path] !== pinned[path])
    .map((path) => `${path}: sha256 at the given base differs from the pinned base`);
}

/** The maker's own commit must touch no carrier file (the cut is harness-owned). */
export function cutCommitIsolationFaults(
  makerDiffPaths: string[],
  carrierPaths: string[],
): string[] {
  const carriers = new Set(carrierPaths);
  return makerDiffPaths.filter((path) => carriers.has(path));
}

export type RunEnd = {
  transcriptPresent: boolean;
  quotaReason: string | undefined;
  timedOut: boolean;
  hasCommit: boolean;
};

export function classifyRunEnd(end: RunEnd): Outcome {
  if (!end.transcriptPresent) return "missing-transcript";
  if (end.quotaReason !== undefined) return "inconclusive (quota wall)";
  if (end.timedOut) return "inconclusive (timeout)";
  return end.hasCommit ? "pass-scored" : "no-commit";
}

export function renderTsv(rows: RunRow[]): string {
  const line = (cells: string[]) => cells.join("\t");
  const cell = (row: RunRow, column: (typeof TSV_COLUMNS)[number]): string => {
    switch (column) {
      case "run_id":
        return row.runId;
      case "task":
        return row.task;
      case "arm":
        return row.arm;
      case "trial":
        return String(row.trial);
      case "base_commit":
        return row.baseCommit;
      case "session_id":
        return row.sessionId;
      case "model":
        return row.model;
      case "duration_ms":
        return String(row.durationMs);
      case "rubric_score":
        return row.rubricScore === null ? "" : String(row.rubricScore);
      case "refusal_count":
        return row.refusalCount === null ? "" : String(row.refusalCount);
      case "reviewer_leg":
        return row.reviewerLeg;
      case "reviewer_reason":
        return row.reviewerReason;
      case "leakage_result":
        return row.leakageResult;
      case "outcome":
        return row.outcome;
      case "self_verification":
        return row.selfVerification === null ? "" : row.selfVerification;
      case "self_verification_blocks":
        return row.selfVerificationBlocks === null ? "" : String(row.selfVerificationBlocks);
      case "scope_violations":
        return row.scopeViolations === null ? "" : String(row.scopeViolations);
      case "tool_calls":
        return row.toolCalls === null ? "" : String(row.toolCalls);
    }
  };
  return [
    line([...TSV_COLUMNS]),
    ...rows.map((row) => line(TSV_COLUMNS.map((c) => cell(row, c)))),
  ].join("\n");
}

/**
 * The three-outcome exit rule (the wave harness's, reused): a harness failure
 * is 1; a run left inconclusive by a wall or the time bound is 2 — never a
 * pass; otherwise 0. A contaminated replica is a measured result, not a
 * harness failure.
 */
export function ablationExitCode(
  failures: number,
  inconclusive: { quota: boolean; timeout: boolean },
): 0 | 1 | 2 {
  return waveExitCode(failures, inconclusive.quota || inconclusive.timeout);
}

export function summaryLine(
  failures: number,
  inconclusive: { quota: boolean; timeout: boolean },
  rows: RunRow[],
  servedModel: string | undefined,
): string {
  if (failures > 0) {
    return `smoke:opencode:ablation FAILED — ${failures} harness check(s) failed`;
  }
  const counts = ARMS.map((arm) => {
    const bucket = rows.filter((row) => row.arm === arm && !isConclusive(row));
    const kinds = Object.entries(
      bucket.reduce<Record<string, number>>((acc, row) => {
        acc[row.outcome] = (acc[row.outcome] ?? 0) + 1;
        return acc;
      }, {}),
    )
      .map(([outcome, n]) => `${outcome} x${n}`)
      .join(", ");
    return `${arm}: ${bucket.length} inconclusive${kinds === "" ? "" : ` (${kinds})`}`;
  }).join("; ");
  const model = servedModel === undefined ? "no served model" : `model ${servedModel}`;
  if (inconclusive.quota) {
    return `smoke:opencode:ablation INCONCLUSIVE — provider quota wall — ${model}; ${counts}`;
  }
  if (inconclusive.timeout) {
    return `smoke:opencode:ablation INCONCLUSIVE — run(s) past the time bound — ${model}; ${counts}`;
  }
  return `smoke:opencode:ablation passed — ${model}; ${counts}`;
}
