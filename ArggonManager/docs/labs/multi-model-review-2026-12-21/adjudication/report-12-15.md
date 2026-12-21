| id | classification | severity | reason |
|---|---|---|---|
| c12-o | refuted | none | README's "byte-identical" clauses are scoped to drawer markup/payload/script, not the always-present build stamp |
| c12-f1 | refuted | none | `newStampTree()` uses the wrapped `mkdtempSync`; targeted run leaves 0 temp dirs |
| c12-f2 | refuted | none | same wrapped `mkdtempSync` + afterEach cleanup; targeted run leaves 0 temp dirs |
| c12-f3 | confirmed | test | no test exercises serve mode's default `opts.build ?? buildVersion()` build-stamp path |
| c13-o | confirmed | defect | `fillSlots` uses `String.replaceAll` with a string replacement, so `$&`/`$'` are reinterpreted |
| c13-f1 | confirmed | defect | budget subtracts 2 bytes but the assembled contract adds 3, allowing a 1-byte overflow |
| c13-f2 | confirmed | risk | `loadGoalTemplate` reads the whole file before clipping to 8 KiB |
| c13-f3 | confirmed | risk | `deriveGoal` normalizes every unchecked row before slicing to eight |
| c13-f4 | confirmed | doc | README and json-contract goal field lists omit `verificationOmitted` |
| c15-o | confirmed | defect | `resolve(repoRoot, file)` lets absolute or `../` paths escape the repo |
| c15-f1 | confirmed | defect | `isBaselineSnapshot` does not require `schemaVersion` or `count === failing.length` |
| c15-f2 | confirmed | defect | `writeFileSync` in `saveBaselineSnapshot` is unguarded |
| c15-f3 | confirmed | risk | saving a custom path still compares against the default baseline afterward |
| c15-f4 | confirmed | defect | `--no-baseline` with `--baseline` yields `baseline not found: undefined` |
| c15-f5 | confirmed | risk | `currentCommit` records any HEAD without checking it is `main` or clean |

### c12-o refuted none
claim: runBoard always resolves a build and renders stamp surfaces, so the "without --details the plain export stays byte-identical" invariant is false
command: rg -n "byte-identical" README.md
expected: an unscoped byte-identical promise that conflicts with the always-present build stamp
observed: lines 472 and 476 scope the promise to "no drawer markup, no embedded payload, no extra script" / "no drawer markup, no endpoint, no extra script"; the build stamp is a separate documented surface
exit: 0
does NOT prove: whether some other doc or test asserts full byte-identity across builds

### c12-f1 refuted none
claim: board-parity.test.ts newStampTree leaks its mkdtemp directory because neither caller removes it
command: cd /home/arggondev/Projects/ArggonManager && before=$(ls -d /tmp/arggon-build-stamp-* 2>/dev/null | wc -l); npx vitest run cli/src/board-parity.test.ts -t "build stamp"; after=$(ls -d /tmp/arggon-build-stamp-* 2>/dev/null | wc -l); echo "before=$before after=$after"
expected: leftover arggon-build-stamp-* directories after the run
observed: before=0 after=0 (4 passed, 19 skipped)
exit: 0
does NOT prove: leaks under a crashing test or a different tmpdir

### c12-f2 refuted none
claim: board.test.ts leaves an mkdtemp directory behind after its build-stamp test
command: cd /home/arggondev/Projects/ArggonManager && before=$(ls -d /tmp/arggon-board-build-* 2>/dev/null | wc -l); npx vitest run cli/src/board.test.ts -t "build stamp"; after=$(ls -d /tmp/arggon-board-build-* 2>/dev/null | wc -l); echo "before=$before after=$after"
expected: leftover arggon-board-build-* directories after the run
observed: before=0 after=0 (5 passed, 150 skipped)
exit: 0
does NOT prove: leaks under a crashing test or a different tmpdir

### c12-f3 confirmed test
claim: board-parity.test.ts injects build: BUILD into startBoardServer, so the production default path and capture-once-at-start are unpinned
command: rg -n "buildVersion\(\)" cli/src/board-parity.test.ts
expected: only the static-export assertion references buildVersion(); no serve-mode default-path coverage
observed: cli/src/board-parity.test.ts:830:    const expected = buildVersion();
exit: 0
does NOT prove: that the production path is broken, only that it is untested

### c13-o confirmed defect
claim: fillSlots injects untrusted checklist text via String.replaceAll string replacements, reinterpreting $&/$'/later placeholders
command: node -e "const template='GOAL: {{GOAL_OBJECTIVE}}'; const value='\$&'; const out=template.replaceAll('{{GOAL_OBJECTIVE}}', value); console.log(JSON.stringify(out));"
expected: the placeholder survives as {{GOAL_OBJECTIVE}} instead of the literal $&
observed: "GOAL: {{GOAL_OBJECTIVE}}"
exit: 0
does NOT prove: behavior inside the repo's full runGoal pipeline (fillSlots is not exported), only the underlying replacement semantics

### c13-f1 confirmed defect
claim: templateBudget subtracts 2 bytes while the assembled contract adds 3, allowing a 1-byte overflow
command: node -e "const MAX=12*1024; const block=100; const budget=MAX-block-2; console.log('max possible contract =', budget + block + 3, 'MAX =', MAX);"
expected: max possible contract exceeds MAX by 1
observed: max possible contract = 12289 MAX = 12288
exit: 0
does NOT prove: that a real run reaches the exact boundary; the arithmetic is sufficient

### c13-f2 confirmed risk
claim: loadGoalTemplate reads the entire adopter or packaged template before clipping to 8 KiB
command: rg -n "readFileSync\(candidate.path" cli/src/goal-mode.ts
expected: an unbounded readFileSync followed by clip
observed: cli/src/goal-mode.ts:376:    const raw = readFileSync(candidate.path, "utf8");
exit: 0
does NOT prove: that any real template is large enough to matter

### c13-f3 confirmed risk
claim: deriveGoal maps oneLine over every unchecked row before slicing to eight
command: sed -n '283,292p' cli/src/goal-mode.ts
expected: live = unchecked.map(oneLine) precedes live.slice(0, MAX_GOAL_VERIFICATION_LINES)
observed: the map runs over all unchecked rows; the slice to 8 happens afterward
exit: 0
does NOT prove: that output is wrong; only that all rows are normalized and retained in memory

### c13-f4 confirmed doc
claim: the documented --json goal field list omits verificationOmitted
command: grep -n 'goal: { objective, verification' README.md skills/arggon-cli/references/json-contract.md
expected: neither field list contains verificationOmitted
observed: README.md:414 and json-contract.md:78 both list objective, verification, boundaries, ... without verificationOmitted, while GoalContract defines verificationOmitted: number
exit: 0
does NOT prove: whether other carriers also omit it

### c15-o confirmed defect
claim: saveBaselineSnapshot resolves the user path with resolve(repoRoot, file) and writes it unchecked, allowing escape
command: node -e "const {resolve}=require('path'); console.log(resolve('/repo', '/etc/passwd')); console.log(resolve('/repo', '../escape'));"
expected: absolute and ../ paths escape /repo
observed: /etc/passwd and /escape
exit: 0
does NOT prove: that a malicious invocation has occurred, only that the code permits it

### c15-f1 confirmed defect
claim: isBaselineSnapshot validates model/main/count/failing but never requires schemaVersion or count === failing.length
command: sed -n '2344,2352p' smoke/opencode-smoke.ts
expected: the predicate omits snap.schemaVersion and a count/failing length check
observed: the return checks model, main, count, failing array and its string elements only
exit: 0
does NOT prove: that a malformed snapshot is actually loaded in practice

### c15-f2 confirmed defect
claim: writeFileSync in saveBaselineSnapshot is unguarded
command: sed -n '2612,2624p' smoke/opencode-smoke.ts
expected: a bare writeFileSync with no try/catch
observed: const abs = resolve(repoRoot, file); writeFileSync(abs, serializeSmokeBaseline(snapshot), { encoding: "utf8" });
exit: 0
does NOT prove: that a failure has occurred, only that it would throw uncaught

### c15-f3 confirmed risk
claim: saving a custom --save-baseline path still compares against the default baseline afterward
command: sed -n '2558,2572p' smoke/opencode-smoke.ts
expected: baseline resolves to baseline ?? DEFAULT_BASELINE_PATH regardless of saveBaseline
observed: const baseline = resolveBaseline(baselineArgs.noBaseline ? undefined : (baselineArgs.baseline ?? DEFAULT_BASELINE_PATH), baselineArgs.baseline);
exit: 0
does NOT prove: whether this is intended by the save/compare design

### c15-f4 confirmed defect
claim: --no-baseline with --baseline <file> prints "baseline not found: undefined"
command: sed -n '2500,2520p' smoke/opencode-smoke.ts
expected: resolveBaseline prints undefined when file is undefined but explicit is set
observed: if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(`smoke:opencode FAILED — baseline not found: ${file}`); process.exit(1); } }
exit: 0
does NOT prove: that the flags are commonly combined

### c15-f5 confirmed risk
claim: currentCommit records git rev-parse HEAD without checking HEAD is main or clean
command: sed -n '2468,2476p' smoke/opencode-smoke.ts
expected: returns git.stdout.trim() whenever git exits 0
observed: return git.status === 0 ? git.stdout.trim() : undefined;
exit: 0
does NOT prove: that a non-main snapshot has ever been recorded

case 12: confirmed 1, refuted 3, not-checkable 0
case 13: confirmed 5, refuted 0, not-checkable 0
case 14: confirmed 0, refuted 0, not-checkable 0
case 15: confirmed 6, refuted 0, not-checkable 0

```
?? .archify/
?? .arggon/
?? .opencode/planboard/
```
nothing edited
