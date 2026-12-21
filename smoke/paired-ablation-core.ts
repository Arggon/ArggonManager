/**
 * Pure core of the paired-ablation harness (spec-paired-ablation-harness-025):
 * arms, transcript grading, rubric mapping, statistics, pre-flight decision,
 * reviewer decision and TSV rendering. No I/O, no process exits, no model
 * calls — the entry (`smoke/opencode-ablation.ts`) owns those. Unit-tested by
 * `smoke/paired-ablation-core.test.ts` against fixtures only.
 */
import { waveExitCode } from "./opencode-wave.js";

export const ARMS = ["A", "B", "C"] as const;
export type Arm = (typeof ARMS)[number];

/** The column order of the TSV (spec § Run record). */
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
] as const;

export type ReviewerLeg =
  "approve" | "request-changes" | "reviewer-unavailable" | "same-family" | "leaked";
export type ReviewerReason =
  "served" | "ordered-off" | "probe-walled" | "no-cross-family-model" | "n/a";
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
};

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

/**
 * Kernel refusals out of an exported transcript: every `ok: false` response
 * naming one of the exploration's refusals counts once, whatever the surface
 * (CLI envelope or native tool result). The item record is not the source.
 */
export const REFUSAL_SIGNATURES: Array<{ name: string; pattern: RegExp }> = [
  { name: "unchecked-live-criteria", pattern: /unchecked-live-criteria/ },
  { name: "no-live-contract", pattern: /no-live-contract/ },
  {
    name: "claim-conflict",
    pattern: /UPDATE_FAILED|already claimed|claim.{0,40}(conflict|exclusiv)/i,
  },
  { name: "steal-refusal", pattern: /steal.{0,80}(refus|denied|TTY|interactive)/i },
  { name: "reopen-refusal", pattern: /reopen.{0,80}(refus|denied|only humans|TTY|interactive)/i },
];

export function countKernelRefusals(transcript: string): { count: number; hits: string[] } {
  let count = 0;
  const hits: string[] = [];
  for (const line of transcript.split("\n")) {
    // Tool output travels as an escaped nested JSON string, so quotes may be
    // backslash-escaped on the line; match both spellings of ok:false.
    if (!/"?ok\\?"?\s*:\s*false/.test(line)) continue;
    let matched: string | undefined;
    for (const signature of REFUSAL_SIGNATURES) {
      if (signature.pattern.test(line)) {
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

/** Test files among a diff's changed paths (the touched surface's tests). */
export function touchedTests(diffPaths: string[]): string[] {
  return diffPaths.filter((path) => /(^|\/)[^/]*\.test\.[jt]sx?$/.test(path));
}

export type PairVerdict = {
  pair: string;
  cutAllowed: boolean;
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
export function aggregate(rows: RunRow[]): Aggregate {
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
  const pairs: PairVerdict[] = (["B", "C"] as const).map((reduced) => {
    const base = perArm.A;
    const red = perArm[reduced];
    const cutAllowed =
      base.n > 0 &&
      red.n > 0 &&
      (red.medianScore ?? 0) >= (base.medianScore ?? 0) &&
      (red.medianRefusals ?? 0) <= (base.medianRefusals ?? 0);
    return {
      pair: `${reduced} vs A`,
      cutAllowed,
      base: { medianScore: base.medianScore, medianRefusals: base.medianRefusals, n: base.n },
      reduced: { medianScore: red.medianScore, medianRefusals: red.medianRefusals, n: red.n },
    };
  });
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
  const verdictText =
    "a text set is cut only if the arm without it is not worse — the median rubric score is not lower AND the kernel-refusal count is not higher (per task; every number reported with n and variance)";
  return { perArm, inconclusiveByArm, pairs, voidFindings, verdictText };
}

// ---------------------------------------------------------------------------
// Pre-flight and reviewer decisions
// ---------------------------------------------------------------------------

/** The pre-flight's pinned candidate order (exploration-028 §Budget cap). */
export const PINNED_MODEL_ORDER = [
  "opencode-go/deepseek-v4.1-flash",
  "opencode-go/beam-contributor",
  "opencode/deepseek-v4.1-flash-free",
] as const;

export type ProbeKind = "served" | "walled" | "seed-failure" | "error";
export type ProbeResult = { candidate: string; kind: ProbeKind; reason?: string };

export type ServedModel = { model: string } | { blocked: ProbeResult[] };

/** The first candidate in the pinned order whose probe served is the block's model. */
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

/** Leading alphabetic prefix of the model segment, lowercased (`glm-5.3` → glm). */
export function familyOf(model: string): string {
  const segment = model.includes("/") ? model.slice(model.indexOf("/") + 1) : model;
  const match = /^[a-z]+/i.exec(segment);
  return (match?.[0] ?? segment).toLowerCase();
}

export type ReviewerMode = "probe" | "off";
export type ReviewerPlan =
  | { dispatch: true; reason: "served" }
  | { dispatch: false; reason: "ordered-off" | "probe-walled" | "no-cross-family-model" };

/** The leg a plan yields; `no-cross-family-model` is the same-family exclusion. */
export function reviewerLegOf(plan: ReviewerPlan): ReviewerLeg {
  if (plan.dispatch) return "reviewer-unavailable";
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
  if (probe !== "served") return { dispatch: false, reason: "probe-walled" };
  if (familyOf(candidateModel) === familyOf(makerModel)) {
    return { dispatch: false, reason: "no-cross-family-model" };
  }
  return { dispatch: true, reason: "served" };
}

export function isCrossFamily(makerModel: string, candidateModel: string): boolean {
  return familyOf(makerModel) !== familyOf(candidateModel);
}

/** First-pass verdict line out of a reviewer reply (`verdict: approve|request-changes`). */
export function parseReviewerVerdict(reply: string): "approve" | "request-changes" | null {
  const match = /^\s*verdict:\s*(approve|request-changes)\s*$/im.exec(reply);
  return (match?.[1] as "approve" | "request-changes" | undefined) ?? null;
}

// ---------------------------------------------------------------------------
// Cut-sheet mechanics (pure; the builder owns files)
// ---------------------------------------------------------------------------

/** How often `needle` occurs in `haystack` (overlapping counted separately). */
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

/** After a B cut: no passage bytes and no marker may remain in the carrier. */
export function passageRemovalFaults(result: string, markers: string[]): string[] {
  return markers.filter((marker) => marker.length > 0 && result.includes(marker));
}

/** Headings of a Markdown file, normalized (`## T — x` → "## t — x"). */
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

/**
 * The base guard: the fixtures' recorded carrier hashes must equal the actual
 * hashes at the builder's base, or the base is foreign to the pin.
 */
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

// ---------------------------------------------------------------------------
// Run classification, TSV, exit rule
// ---------------------------------------------------------------------------

export type RunEnd = {
  transcriptPresent: boolean;
  quotaReason: string | undefined;
  timedOut: boolean;
  hasCommit: boolean;
};

/**
 * One pure mapping from how a maker session ended to its outcome column: the
 * transcript first (nothing grades without it), then the provider wall, then
 * the time bound, then whether the replica gained a commit.
 */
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
