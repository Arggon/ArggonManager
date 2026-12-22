---
type: bug
status: in_progress
id: bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no
title: "`--no-baseline` with --baseline <file> prints \"baseline not found: undefined\" (d4 review finding c15-f4)"
assignee: arggon-delivery-lead
branch: fix/bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no
parent: tooling-and-environment
labels: [review, d4]
created: "2026-12-21"
updated: "2026-12-22"
claimed_at: "2026-12-22T22:02:19.394Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-d4-c15-f4-no-baseline-with-baseline-file-prints-baseline-no
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 15, item `task-file-smoke-opencode-red-on-main`, group E, landing `bb59e4c3e`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: --no-baseline with --baseline <file> prints "baseline not found: undefined"
command: sed -n '2500,2520p' smoke/opencode-smoke.ts
expected: resolveBaseline prints undefined when file is undefined but explicit is set
observed:
if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(`smoke:opencode FAILED — baseline not found: ${file}`); process.exit(1); } }
exit: 0
does NOT prove: that the flags are commonly combined
```

## Acceptance

- [x] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [x] The pull request names this item and the d4 finding `c15-f4` in its body

### 2026-12-21 @arggon-delivery-lead
second adjudication (delivery lead, Stage 4, 2026-12-21): confirmed again. The first adjudication in this item's body stands unchanged; this one was settled beside it, by a fresh execution on merged `main` at `19cad36ac`, by a worker on its agent definition's model (`build`: `zai-coding-plan/glm-5.3-flash#high`; the session's model column was not read individually). Its evidence, verbatim:

### c15-f4 confirmed again
claim: `--no-baseline` with `--baseline <file>` prints "baseline not found: undefined".
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts && sed -n '2562,2567p' smoke/opencode-smoke.ts && sed -n '2596,2600p' smoke/opencode-smoke.ts`
expected: if the claim is true, the flags parse together, main passes `file = undefined` (noBaseline wins) while `explicit` stays set, and resolveBaseline's failure branch prints `${file}` → "undefined".
observed: `parsed args: {"noBaseline":true,"baseline":"/tmp/opencode/arggon-stage4/recheck/adj/definitely-missing.json"}` — quoted main: `resolveBaseline(baselineArgs.noBaseline ? undefined : (baselineArgs.baseline ?? DEFAULT_BASELINE_PATH), baselineArgs.baseline)` and `if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(\`smoke:opencode FAILED — baseline not found: ${file}\`); process.exit(1); } }` → renders "baseline not found: undefined" and exits 1.
exit: 0
does NOT prove: that the flags are commonly combined; the message branch itself was not executed (reachable only through `main()`, which runs the model harness) — the wiring is verbatim main and fully determines the output.

## Second-pass notes
- Executed on merged main (`19cad36acde7ac4ccd99e95517763af0710e596a`) via the repo's own tsx + vitest; all probes written fresh under /tmp/opencode/arggon-stage4/recheck/adj/ (none reused from the first adjudication).
- Findings whose paths could only run through model-driving entrypoints (c01-f2, c15-f2's write, c15-f4's message branch) are evidenced by verbatim quoted `main` plus the nearest executable unit, per the brief's escalation order.
- The three degradation behaviors that the record documents as intended (c07-o, c07-f4, c11-f4's probe half) are classified on the behavior, as instructed: present on main, intent noted.

```
?? .archify/
?? .arggon/
?? .opencode/planboard/
```
nothing edited in the repository; scratch under /tmp/opencode/arggon-stage4/recheck/adj/
