confirmed again: 17 / refuted: 0 / not-checkable: 0

| id | target file | first classification | second classification | reason |
|---|---|---|---|---|
| c01-f1 | smoke/opencode-wave.ts | confirmed defect | confirmed again | probe: a scoped deny (`resource: docs/**`) returns true; the parser pairs action+effect and never reads `resource` |
| c01-f2 | smoke/opencode-wave.ts | confirmed defect | confirmed again | quoted main: phase-2 quota wall returns from assertWavePhase2; main issues phase 3/4 prompts with no quota guard |
| c01-f3 | smoke/opencode-wave.ts | confirmed defect | confirmed again | probe: a transcript tool error "rate limit reached in tool" is returned by quotaReason as a quota wall |
| c03-f4 | lib/src/json.ts | confirmed defect | confirmed again | probe: hostile payload overwrites ok/schemaVersion/conventionVersion/command in both envelope builders |
| c05-o | lib/src/validate.ts | confirmed defect | confirmed again | probe: typeless block at a reserved task position yields no error; no-block control at the same position is flagged |
| c05-f2 | lib/src/items.ts | confirmed defect | confirmed again | probe: BOM + valid frontmatter at a reserved position reports MISSING_FRONTMATTER; sans-BOM control is clean |
| c07-o | lib/src/update.ts | confirmed defect | confirmed again | gh exiting nonzero returns null from prOpenForBranch; repo's own vitest: flip allowed on gh failure and on omitted execGh (behavior present, documented as graceful degradation) |
| c07-f4 | lib/src/update.ts | confirmed defect | confirmed again | repo's own vitest: flip allowed with branch unset and gh never called; guard condition requires truthy item.branch |
| c11-f2 | lib/src/cleanup.ts | confirmed defect | confirmed again | probe: done item with unmerged branch is releasable (release), same item refused by prune's merge gate |
| c11-f3 | cli/src/cleanup.ts + opencode/plugins/arggon/index.ts | confirmed defect | confirmed again | executed: CLI release throws to the outer catch and leaves the record; quoted: native contains the failure and still clears the record |
| c11-f4 | lib/src/cleanup.ts + cli/src/cleanup.ts | confirmed defect | confirmed again | probe: unanswered porcelain probe leaves release releasable (dirty probe control refuses); CLI unlinks env/link before removal (quoted) |
| c13-o | cli/src/goal-mode.ts | confirmed defect | confirmed again | end-to-end runGoal: `$&` re-expands the placeholder into the objective; `$'` collapses a criterion to "pay" |
| c13-f1 | cli/src/goal-mode.ts | confirmed defect | confirmed again | end-to-end runGoal with a reachable state (uncapped branch token): contract = 12289 bytes = cap + 1 |
| c15-o | smoke/opencode-smoke.ts | confirmed defect | confirmed again | resolve(repoRoot, absolute/`../`) escapes the repo (executed with the real repoRoot); write at 2621-2622 is unchecked (quoted) |
| c15-f1 | smoke/opencode-smoke.ts | confirmed defect | confirmed again | parseSmokeBaseline accepts a snapshot without schemaVersion and count=5 vs 1 failing key; missing-model control is rejected |
| c15-f2 | smoke/opencode-smoke.ts | confirmed defect | confirmed again | quoted: writeFileSync at 2622 has no try/catch; sole caller (main:2563) is unguarded; function not exported, nothing else runnable |
| c15-f4 | smoke/opencode-smoke.ts | confirmed defect | confirmed again | flags parse together (executed); main wiring maps --no-baseline to file=undefined while explicit stays set, so the failure prints `undefined` (quoted) |

## Evidence blocks

### c01-f1 confirmed again
claim: `reviewerEditDenyRule` accepts a scoped deny (e.g. `resource: 'docs/**'`) because it never checks the rule's resource.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-wave.mts` (imports `reviewerEditDenyRule` from `smoke/opencode-wave.ts`; feeds a `permissions:` block with `- action: edit` / `resource: docs/**` / `effect: deny`, the same block with `resource: '*'`, and a `resource: docs/**` + `effect: allow` control)
expected: if the claim is true, the scoped deny reads as a deny (`true`), indistinguishable from the universal deny; the allow control reads `false`.
observed: `scoped deny (docs/**) -> true` / `universal deny ('*')  -> true` / `scoped allow control  -> false`
exit: 0
does NOT prove: that any shipped template uses a scoped resource (the shipped reviewer template uses `resource: "*"`); only that the structural check cannot tell a scoped deny from a universal one.

### c01-f2 confirmed again
claim: a quota wall in phase 2 records an inconclusive and returns from `assertWavePhase2`, but `main` still runs phases 3 and 4.
command: `sed -n '1191,1200p' smoke/opencode-wave.ts && sed -n '1533,1561p' smoke/opencode-wave.ts`
expected: if the claim is true, `assertWavePhase2` records the quota inconclusive and returns before its checks, and the code after `assertWavePhase2(f, chain, delegate)` issues the phase-3 and phase-4 prompts unconditionally.
observed: 1192-1200: `const quota = quotaOf(result); if (quota !== undefined) { inconclusive("phase 2 acceptance checks (provider quota wall)", ..., true); return; }` — and 1539-1561: `assertWavePhase2(f, chain, delegate); scenarioWorkerSessionStats(f, delegate); scenario("wave: phase 3 — reviewer verdicts on the items"); ... const review = f.runPrompt("wave-3-review", ...); assertWavePhase3(f, chain, review, preReview); scenario("wave: phase 4 — merge verification and done flips"); const merge = f.runPrompt("wave-4-merge", ...); assertWavePhase4(f, chain, merge);` — no quota check between phase 2 and the later phases.
exit: 0
does NOT prove: that the phase-3/4 runs would produce wrong verdicts in a given run (they may hit the same wall and record their own inconclusives); only that nothing stops them from being issued after a phase-2 wall. Not executable without model runs, which this recheck does not run.

### c01-f3 confirmed again
claim: `quotaReason` inspects `event.part?.state?.error`, so an ordinary tool error matching `QUOTA_ERROR` is misclassified as a quota wall.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-wave.mts` (feeds `quotaReason` one transcript JSON line `{"part":{"type":"tool","tool":"bash","state":{"status":"error","error":"rate limit reached in tool"}}}` plus three controls)
expected: if the claim is true, the tool-error line is returned as a quota reason; a provider-shaped error classifies too; a non-quota tool error and a clean run return `undefined`.
observed: `tool-error line quotaReason -> "\"rate limit reached in tool\""` / `provider line (control) -> "\"AI.Error.QuotaExceeded: provider wall (PR #641 class)\""` / `plain tool error (control) -> undefined` / `clean run (control) -> undefined`
exit: 0
does NOT prove: that such a tool error occurred in a real run; the caller chain is `Fixture.runPrompt` (`smoke/opencode-wave.ts:523`) → `quotaByRun` → `assertWavePhase2`'s quota inconclusive, so any transcript tool error carrying quota-ish text would turn the phase inconclusive.

### c03-f4 confirmed again
claim: spreading `opts.payload` after the identity fields lets a caller overwrite envelope identity fields (and `ok`).
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-json.mts` (calls `failEnvelope({command:"list", message:"boom", payload:{ok:true, schemaVersion:999, conventionVersion:42, command:"EVIL"}})` and `successEnvelope("list", {ok:false, schemaVersion:999, command:"EVIL"})` from `lib/src/json.ts`)
expected: if the claim is true, the hostile payload keys replace the identity fields in both envelopes.
observed: `failEnvelope: {"ok":true,"schemaVersion":999,"conventionVersion":42,"command":"EVIL","error":{"message":"boom"}}` and `successEnvelope: {"ok":false,"schemaVersion":999,"conventionVersion":0,"command":"EVIL"}` (schemaVersion constant is 1)
exit: 0
does NOT prove: that any shipped caller passes a hostile payload (none is known); the kernel API permits a failure envelope to print `ok: true` with a foreign `command`/`schemaVersion`.

### c05-o confirmed again
claim: a reserved-position file whose frontmatter block exists but has lost type validates ok.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-validate.mts` (builds a v5 fixture tracker under TMPDIR: init/epic/story containers plus `task-notype.md` = `---\nfoo: bar\n---` at the reserved story-leaf position, `task-noblock.md` with no block as control, and a prose file at a non-item position; runs `runValidate`)
expected: if the claim is true, no error for the typeless block at the reserved position, while the block-less control at the same position reports MISSING_FRONTMATTER.
observed: `error MISSING_FRONTMATTER ArggonManager/gen-init/gen-epic/gen-story/task-bom.md` and `error MISSING_FRONTMATTER .../task-noblock.md` only — no error for `task-notype.md` (typeless block) and none for the non-item prose file.
exit: 0
does NOT prove: that the no-type exemption is wrong for ordinary documents; the record shows it as intended (`validate.ts:329-330`: "`no-type` is NOT an error: a block without `type` is a plain document") — classified on the behavior: a reserved item position whose block lost `type` validates clean.

### c05-f2 confirmed again
claim: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-validate.mts` (same fixture: `task-bom.md` = `\uFEFF` + a complete valid item block at the reserved leaf position; `task-clean.md` = identical bytes without the BOM as control)
expected: if the claim is true, MISSING_FRONTMATTER for the BOM-prefixed item and no error for the clean control.
observed: `error MISSING_FRONTMATTER ArggonManager/gen-init/gen-epic/gen-story/task-bom.md`; no error for `task-clean.md`
exit: 0
does NOT prove: that `parseFrontmatter` mishandles the BOM (it strips it, `lib/src/frontmatter.ts:41`); the pre-parse sniff at `lib/src/items.ts:197` (`raw.startsWith("---")`) sees the BOM first and reports `no-frontmatter`, which validate promotes. Real callers reach it: any editor/OS that saves an item file with a BOM.

### c07-o confirmed again
claim: update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-prguard.mts && TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"` (probe calls the repo's `prOpenForBranch` against a git fixture with a GitHub origin: gh simulated with exit 3 / no-match JSON / open-PR JSON)
expected: if the claim is true, a gh failure returns null (the guard passes) and the flip succeeds; a gh that answers with an open PR is the control that blocks.
observed: `gh fails (exit 3) -> null`; `gh answers, open PR -> {"open":true,"reason":"an open PR (#731, ...) still targets branch 'feat/task-x' ..."}`; vitest: `Tests 5 passed` including "allows the flip when gh fails (graceful degradation)", "allows the flip when execGh is not injected (graceful degradation)" and "refuses the flip when an open PR targets the item's branch".
exit: 0
does NOT prove: that the acceptance-checklist gate fails open too — it still applies (the refusal paths are separate, `lib/src/update.ts:586-622`). The record shows the degradation as intended (`update.ts:54-58` and the test header at `cli/src/update.test.ts:279-283`); classified on the behavior: a done flip proceeds while PR state is unknown. Real callers: `arggon update <id> --status done` (and its MCP/native equivalents) on a machine without gh/auth, or with execGh not injected.

### c07-f4 confirmed again
claim: the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip.
command: `sed -n '629,632p' lib/src/update.ts && TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/vitest run cli/src/update.test.ts -t "done flip merge-ownership guard"`
expected: if the claim is true, the guard condition contains `item.branch` as a required term, and the repo's own test shows the flip succeeding with gh never called when no branch is recorded.
observed: `630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined` — vitest: `Tests 5 passed`, including "allows the flip when the item has no branch and does not call gh" (asserts `expect(execGh).not.toHaveBeenCalled()`).
exit: 0
does NOT prove: that a branchless done flip is always wrong; the record scopes the guard to branched items by design (`update.ts:51`: "and its `branch` is set"). Classified on the behavior: no branch → no PR check. Real callers: any claimed leaf without a worktree branch flipped to done.

### c11-f2 confirmed again
claim: `classifyReleaseEntry` never rejects done/cancelled items, so `cleanup --release` can force-delete an unmerged branch of a done item.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-cleanup-classify.mts` (calls the repo's `classifyReleaseEntry` on a done item with a live worktree and an unmerged branch, then the repo's `classifyCleanupEntry` on the same item through prune's gates)
expected: if the claim is true, the release entry is releasable with a branch-deleting action; the same item through prune is refused by the merge gate.
observed: `release(done, unmerged): {"status":"done",...,"releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}` — `prune(done, unmerged): {"releasable":false,"reason":"branch 'feat/task-alpha' is not fully merged into 'main'","action":null}`
exit: 0
does NOT prove: that a real run has done this; the release path has no terminal-status gate from CLI wiring down to the classifier (`releaseClaimedWorktree`, `cli/src/cleanup.ts:617-680`, checks only existence/claim/liveness), so a real caller is `arggon cleanup --release <done-id>` (or native `cleanup({release})`) on a done item that still carries a worktree record. Note the type doc itself (`lib/src/cleanup.ts:655-656`) says "A terminal item is therefore NOT this path: its remedy is `--prune`" — the code does not enforce that sentence.

### c11-f3 confirmed again
claim: On branch-delete failure the native release still clears/commits the record with leftoverBranch, while the CLI leaves the record.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-release-cli.mts && sed -n '5579,5598p' opencode/plugins/arggon/index.ts && sed -n '5599,5615p' opencode/plugins/arggon/index.ts` (probe: real git fixture — tracker, live worktree on `feat/rate-limit`, item recording it — runs the CLI's `runCleanup({release})` with only `deleteBranchForce` stubbed to throw)
expected: if the claim is true, the CLI release reports the branch failure and the item keeps `worktree_path`; the native code contains the same failure in its own catch and continues to clear the record.
observed: CLI: `result.failures: ["task-rate-limit: branch -D refused (probe)"]`, release action `failed`, `release.commit: undefined`, `record still has worktree_path: true`, `branch still exists: true` (worktree itself was removed). Native (quoted): 5580-5598 wraps `git.deleteBranchForce` in its own try/catch pushing `{action:"failed", error, leftoverBranch}` with no early return, then 5599-5623 continues into `stale || recordHome` → `kernel.updateOperation({worktreePath: "", ...})` + `commitTrackerMutation` — the record is cleared and committed after the same failure.
exit: 0
does NOT prove: which behavior is preferable (the CLI prune arm deliberately contains the same failure and clears the record, `cli/src/cleanup.ts:454-484`, commenting "a failed branch delete does not make the record useful again") — only that the two release surfaces diverge on the identical failure.

### c11-f4 confirmed again
claim: When the status probe returns undefined the dirty gate is skipped, yet the release still unlinks .arggon.env and the node_modules link before removal.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-cleanup-classify.mts && sed -n '703,720p' cli/src/cleanup.ts` (probe: `classifyReleaseEntry` with `request.status` returning `undefined` vs an answering dirty probe)
expected: if the claim is true, the unanswered probe leaves the entry releasable; an answering dirty probe refuses; and the CLI unlinks the env/link before `removeWorktree`.
observed: `release(probe unanswered): {"releasable":true,"reason":null,"action":"remove the worktree, delete its branch and clear the worktree_path record"}` — `release(probe dirty): {"releasable":false,"reason":"refusing to release the worktree of 'task-alpha': it has 1 uncommitted or untracked file...","blockingPaths":["src/x.ts"]}` — CLI quoted: `unlinkNodeModulesLink(gitRoot, entry.path)` at 709-710, `unlinkWorktreeEnv(entry.path)` at 714, `gitRunner.removeWorktree(...)` at 720, whose throw reaches the outer catch at 768 with the env/link already gone.
exit: 0
does NOT prove: that a probe failed in a real run (double failure: unanswered probe AND failed removal); the probe degradation is documented as intended (`lib/src/cleanup.ts:1068-1071`: "degrades to 'no evidence' for both — never to a refusal"), while the strip-before-possibly-failed-removal consequence is not addressed anywhere in the record.

### c13-o confirmed again
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (fixture tracker under TMPDIR; item's live Acceptance carries `- [ ] inject $& payload now` and `- [ ] pay$'load suffix test`; adopter goal template with `{{GOAL_OBJECTIVE}}`/`{{GOAL_VERIFICATION}}`; calls the repo's own `runGoal`)
expected: if the claim is true, the rendered contract re-expands `$&` to the matched placeholder and mangles the `$'` criterion instead of printing the literal text.
observed: `c13-o OBJ line: "OBJ: inject {{GOAL_OBJECTIVE}} payload now"`; `contains literal $&: false`; VER section: `"1. inject {{GOAL_VERIFICATION}} payload now\n2. pay"` — the second criterion's text ("load suffix test" and the `$'`) is gone from the contract.
exit: 0
does NOT prove: that every template shape mangles identically; only that the repo's own goal pipeline corrupts checklist text containing `$&`/`$'`. Real callers: `arggon goal <id>` on any item whose unchecked criteria contain those sequences (`fillSlots`, `cli/src/goal-mode.ts:453-459`).

### c13-f1 confirmed again
claim: templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-goal.mts` (second half: sets a 4005-char branch token via the product's own `runUpdate` — `BRANCH_PATTERN = /^\S+$/` caps nothing — renders it unclamped through `{{BRANCH}}`, with an adopter template that survives the 8 KiB load clip, then measures the returned contract)
expected: if the claim is true, the contract can reach `MAX_GOAL_CONTRACT_BYTES + 1` bytes: budget = MAX − bytes(block) − 2, contract = filled(trimmed to budget) + "\n\n" + block + "\n".
observed: `c13-f1 block bytes: 2074 implied budget: 10212` / `c13-f1 contract bytes: 12289 MAX_GOAL_CONTRACT_BYTES: 12288` / `c13-f1 exceeds cap by: 1`
exit: 0
does NOT prove: that a typical run hits the boundary (it needs slot values long enough to push the filled template past the budget — here a long branch token, reachable through `arggon update --branch`, which accepts any non-blank token); the off-by-one itself is proven end-to-end on main.

### c15-o confirmed again
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts` (executes the exact `resolve(repoRoot, file)` expression with the smoke file's real repoRoot for an absolute scratch path, a `../` path and a relative control) plus `sed -n '2620,2622p' smoke/opencode-smoke.ts`
expected: if the claim is true, absolute and `../` paths resolve outside the repo and are written unchecked.
observed: `resolve(repoRoot, absolute scratch path): /tmp/opencode/arggon-stage4/recheck/adj/escape-out.json` / `resolve(repoRoot, '../outside-repo.json'): /mnt/datos/Projects/outside-repo.json` / control stays at `/mnt/datos/Projects/ArggonManager/smoke/baseline.json`; quoted main: `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });`
exit: 0
does NOT prove: the write itself (saveBaselineSnapshot is not exported and its only caller is `main()`, which runs the model harness this recheck must not run); the resolution expression and the unchecked write are verbatim main, and the `--save-baseline` CLI flag accepts any path a user (or a wrapper script) passes.

### c15-f1 confirmed again
claim: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length.
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts` (calls the exported `parseSmokeBaseline` — whose gate is `isBaselineSnapshot` — on `{"model":"m","main":"c0ffee","count":5,"failing":["only-one-key"]}` and on a missing-model control)
expected: if the claim is true, the schemaVersion-less, count-inconsistent snapshot is accepted; the control (missing model) is rejected.
observed: `no-schemaVersion snapshot ACCEPTED: {"model":"m","main":"c0ffee","count":5,"failing":["only-one-key"]}` — `no-model snapshot rejected (control): not an opencode smoke baseline snapshot (expected schemaVersion/model/main/count/failing)`
exit: 0
does NOT prove: that a malformed snapshot has been loaded in a real run; the predicate is the load gate for every `--baseline` file and the committed default, so a hand-edited or stale-schema snapshot passes silently.

### c15-f2 confirmed again
claim: writeFileSync in saveBaselineSnapshot is unguarded.
command: `sed -n '2611,2626p' smoke/opencode-smoke.ts && rg -n "saveBaselineSnapshot" smoke/opencode-smoke.ts`
expected: if the claim is true, the function body has no try/catch around the write and its only caller is unguarded too.
observed: the function (2612-2626) does `const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });` with no try/catch; `rg` shows the sole caller is `2563: if (baselineArgs.saveBaseline !== undefined) saveBaselineSnapshot(baselineArgs.saveBaseline);` inside `main()`, itself unguarded.
exit: 0
does NOT prove: a failure has occurred; the function is not exported and the only path to it runs the model harness, so nothing else was executable — a write error (read-only target, missing parent dir, ENOSPC) would abort main uncaught, skipping fixture disposal below.

### c15-f4 confirmed again
claim: `--no-baseline` with `--baseline <file>` prints "baseline not found: undefined".
command: `TMPDIR=/tmp/opencode/arggon-stage4/recheck/adj ./node_modules/.bin/tsx /tmp/opencode/arggon-stage4/recheck/adj/probe-baseline.mts && sed -n '2562,2567p' smoke/opencode-smoke.ts && sed -n '2596,2600p' smoke/opencode-smoke.ts`
expected: if the claim is true, the flags parse together, main passes `file = undefined` (noBaseline wins) while `explicit` stays set, and resolveBaseline's failure branch prints `${file}` → "undefined".
observed: `parsed args: {"noBaseline":true,"baseline":"/tmp/opencode/arggon-stage4/recheck/adj/definitely-missing.json"}` — quoted main: `resolveBaseline(baselineArgs.noBaseline ? undefined : (baselineArgs.baseline ?? DEFAULT_BASELINE_PATH), baselineArgs.baseline)` and ``if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(\`smoke:opencode FAILED — baseline not found: ${file}\`); process.exit(1); } }`` → renders "baseline not found: undefined" and exits 1.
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
