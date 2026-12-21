# Adjudication report: cases 04-07

| id | classification | severity | one-line reason |
|---|---|---|---|
| c04-o | confirmed | doc | spec line 282 still says missing gh degrades tier b to tier a, but tier B needs no gh |
| c04-f1 | confirmed | doc | plan T5 line 61 still claims doctor --json gains friction block while T6 owns doctor reporting |
| c04-f2 | confirmed | doc | exploration Round 8 lines 240-241 still says stage 2 ships publish output, contradicting ADR 0024 stage 1 |
| c05-o | confirmed | defect | validate.ts:331 fires MISSING_FRONTMATTER only for no-frontmatter; typeless block at reserved position validates ok |
| c05-f1 | refuted | none | isItemFilePosition grammar matches documented claim; cited examples are reserved positions |
| c05-f2 | confirmed | defect | items.ts:197 raw.startsWith("---") runs before BOM strip, so BOM-prefixed valid item reported MISSING_FRONTMATTER |
| c06-o | confirmed | test | test spawns two processes with no barrier/forced overlap and a single run |
| c06-f1 | confirmed | test | header claims all writers take same lock but only comment exercised |
| c06-f2 | confirmed | test | reproducer uses spawnNodeCli, not MCP entrypoint named in contract |
| c06-f3 | confirmed | test | git assertion uses only first-line fragment, not complete body |
| c06-f4 | confirmed | test | comment claims lock failure retried below but no retry exists |
| c07-o | confirmed | defect | update.ts skips PR guard on gh error or omitted execGh, allowing done flip on unknown PR state |
| c07-f1 | confirmed | doc | docs/agents.md:112 adds PR-guard rule with no impact-class annotation |
| c07-f2 | refuted | none | generated-file header markers still present in both .claude-marketplace files |
| c07-f3 | confirmed | doc | README and cli.ts help for arggon update contain no mention of PR-guard behavior |
| c07-f4 | confirmed | defect | update.ts skips PR guard entirely when item.branch is unset |

## Evidence blocks

### c04-o confirmed doc
claim: spec-friction-capture-020.md still says a missing gh degrades tier b to tier a, contradicting the tier-B contract.
command: rg -n "degrades tier" /home/arggondev/Projects/ArggonManager/ArggonManager/docs/specs/spec-friction-capture-020.md
expected: the criterion names a gh-dependent downgrade for tier b
observed: 282:       `gh` degrades tier `b` to tier `a` without an error (stage 1 requires no
exit: 0
does NOT prove: that an implementation performs such a downgrade; it is a doc-level contradiction only

### c04-f1 confirmed doc
claim: plan T5 still claims doctor --json gains the friction block while T6 owns doctor reporting.
command: sed -n '59,76p' /home/arggondev/Projects/ArggonManager/ArggonManager/docs/plans/plan-friction-capture-018.md
expected: T5 and T6 both claim doctor friction reporting with no sole-ownership statement
observed: 59: ### T5: Surface parity + JSON contract docs
60:
61: - `tools.arggon.friction` and the `arggon_friction` MCP tool; `doctor --json`
62:   gains the additive `friction` block; `docs/json-output.md` documents both.
...
66: ### T6: The behavioral carrier change (trigger + doctor visibility + skill)
67:
68: - Marked trigger block in `templates/docs/opencode/agents/<retired-seam-id>.md` and
69:   `<retired-seam-id>.md`; `doctor` reports `triggerPresent`/`triggerVersion` per
70:   file; ...
exit: 0
does NOT prove: that the code lacks sole ownership (doctor.test.ts says owned solely by trigger carrier); only that the plan text is ambiguous

### c04-f2 confirmed doc
claim: exploration Round 8 says stage 2 ships publish output while ADR 0024 places tier-A/B output in stage 1.
command: sed -n '238,242p' /home/arggondev/Projects/ArggonManager/ArggonManager/docs/explorations/exploration-adopter-feedback-channel-024.md
expected: Round 8 assigns publish to stage 2
observed: 238: - **Round 8 — rollout.** Stage it (ADR 0016 precedent): stage 1 ships the
239:   trigger + capture + report for the **maintainer's own machine** (immediately
240:   useful on this repo's 10 known duplicates, zero adopter risk); stage 2 ships
241:   publish as a tiered, human-gated output and enables the ADR 0016 proposal
242:   channel for the carrier edits; stage 3 — open question, needs a measured
exit: 0
does NOT prove: whether Round 8 is intended as a historical dated record superseded by ADR 0024; only that the text contradicts the ADR as it stands

### c05-o confirmed defect
claim: a reserved-position file whose frontmatter block exists but has lost type validates ok.
command: node probe (tsx) runValidate on fixture with task-notype.md containing "---\nfoo: bar\n---" at reserved position
expected: MISSING_FRONTMATTER (or equivalent) for the reserved-position file
observed: [] (no errors)
exit: 0
does NOT prove: that the design's no-type => plain document rule is wrong in general; only that at a reserved item position a typeless block passes validate

### c05-f1 refuted none
claim: isItemFilePosition flags non-item notes at non-reserved positions such as tasks/demo/task-notes.md and tasks/notes/notes.md, contradicting the documented claim.
command: node probe (tsx) runValidate on fixture adding tasks/demo/task-notes.md and tasks/notes/notes.md without frontmatter
expected: no MISSING_FRONTMATTER if those positions are non-reserved
observed: ["MISSING_FRONTMATTER:tasks/demo/task-notes.md","MISSING_FRONTMATTER:tasks/notes/notes.md"]
exit: 0
does NOT prove: that the predicate is not over-broad at arbitrary depth (e.g. tasks/a/b/c/task-deep.md); only that the two cited examples are reserved positions under the documented grammar (container index and task-* leaf)

### c05-f2 confirmed defect
claim: a valid item file with a BOM-prefixed frontmatter block is reported MISSING_FRONTMATTER at a reserved position.
command: node probe (tsx) runValidate on fixture with task-bom.md containing BOM + "---\n..." at reserved position
expected: no MISSING_FRONTMATTER (the block is valid after BOM stripping)
observed: ["MISSING_FRONTMATTER:tasks/demo/e1/s1/task-bom.md"]
exit: 0
does NOT prove: that parseFrontmatter itself fails on BOM (it strips BOM correctly); only that the pre-parse sniff in items.ts does not

### c06-o confirmed test
claim: the reproducer starts two subprocesses with no barrier/forced overlap and a single run, so it cannot definitively falsify the lost update.
command: sed -n '95,103p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: two spawnNodeCli calls with no synchronization barrier between them
observed: 95: /** Fire two `comment --json` processes at once on the same item. */
96: function commentConcurrently(dir, id, texts) {
97:   const children = texts.map((text) =>
98:     spawnNodeCli(["comment", id, text, "--author", "agent", "--json"], { ... }),
99:   );
100:   return Promise.all(children.map(...));
101: }
exit: 0
does NOT prove: that the test fails (it passes on main); only that its methodology cannot distinguish a true race from sequential execution

### c06-f1 confirmed test
claim: the header asserts every item-file writer takes the same lock, but only comment is exercised.
command: sed -n '6,12p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: header text claims all writers take the same lock
observed: 6: Native-path analysis: `runComment` serializes same-item writers with
7:   `withItemLock(item.filePath)` (bug-comment-race-no-lock) and writes
8:   atomically with `writeFileAtomic` (bug-comment-torn-read). Every other
9:   item-file writer (`runUpdate`, `start` via `runUpdate`) takes the same
10:  item lock, so a concurrent writer can never observe a stale body and
11:  overwrite a comment.
exit: 0
does NOT prove: that the claim about other writers is false; only that the test does not exercise them

### c06-f2 confirmed test
claim: the reproducer spawns CLI subprocesses via spawnNodeCli, not the MCP entrypoint named in the contract.
command: sed -n '96,102p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: spawnNodeCli usage
observed: 96: function commentConcurrently(dir, id, texts) {
97:   const children = texts.map((text) =>
98:     spawnNodeCli(["comment", id, text, "--author", "agent", "--json"], {
exit: 0
does NOT prove: that the CLI path differs from the MCP path; only that the named MCP entrypoint is not exercised

### c06-f3 confirmed test
claim: the git assertion searches only the first-line fragment, not the complete body.
command: sed -n '148,153p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: fragment derived from first line and used in git log -S
observed: 149: for (const text of texts) {
150:   const fragment = text.split("\n")[0]; // "A-body" / "B-body"
151:   const log = git(["log", "--all", "-S", fragment, "--", file], dir);
152:   expect(log.length > 0).toBe(true);
153: }
exit: 0
does NOT prove: that the full body is absent from git; only that the assertion does not check it

### c06-f4 confirmed test
claim: the comment claims a lock failure is retried below, but no retry exists.
command: sed -n '136,137p' /home/arggondev/Projects/ArggonManager/cli/src/comment-lost-update.test.ts
expected: comment about retry with no retry code
observed: 136: // Both report ok (a cleanly-reported lock failure is retried below, but
137: // with the item lock both should complete without contention loss).
exit: 0
does NOT prove: that a retry would be required; only that the comment's claim is unimplemented

### c07-o confirmed defect
claim: update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole.
command: sed -n '624,637p' /home/arggondev/Projects/ArggonManager/lib/src/update.ts
expected: prGuard is null when execGh is undefined or prOpenForBranch returns null on catch
observed: 629: const prGuard =
630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined
631:     ? prOpenForBranch(item.branch, opts.cwd, opts.execGh)
632:     : null;
633: if (prGuard?.open) { throw ... }
634: // prOpenForBranch returns null on catch (gh error/unauth/unavailable)
exit: 0
does NOT prove: that the acceptance-checklist gate also fails; it only shows the PR guard is bypassed on unknown PR state

### c07-f1 confirmed doc
claim: docs/agents.md adds the PR-guard rule without an impact-class annotation.
command: sed -n '112p' /home/arggondev/Projects/ArggonManager/ArggonManager/docs/agents.md
expected: rule text with no impact-class statement
observed: 112: The kernel also refuses a leaf's done flip while an open PR targets its branch. Product acceptance is separate: ...
exit: 0
does NOT prove: that the PR did not state its impact class in its description; only that the rule text itself carries none

### c07-f2 refuted none
claim: generated-file header markers were deleted from .claude-marketplace copies, losing template provenance.
command: head -1 /home/arggondev/Projects/ArggonManager/.claude-marketplace/arggon/skills/arggon-cli/references/orchestration.md /home/arggondev/Projects/ArggonManager/.claude-marketplace/arggon/skills/arggon-cli/references/pitfalls.md
expected: no generated header marker on line 1
observed: <!-- arggon:generated template="claude/arggon/skills/arggon-cli/references/orchestration.md" -->
<!-- arggon:generated template="claude/arggon/skills/arggon-cli/references/pitfalls.md" -->
exit: 0
does NOT prove: that other markers elsewhere were not removed; only that these two still carry their provenance header

### c07-f3 confirmed doc
claim: README and cli help for arggon update contain no mention of the PR-guard behavior.
command: grep -n "open PR\|PR targets\|done flip" /home/arggondev/Projects/ArggonManager/README.md /home/arggondev/Projects/ArggonManager/cli/src/cli.ts
expected: no matches
observed: (no output)
exit: 1
does NOT prove: that documentation is required by the review bar; only that the stated surfaces do not mention it

### c07-f4 confirmed defect
claim: the PR guard is skipped entirely when item.branch is unset, codifying an unchecked done flip.
command: sed -n '629,632p' /home/arggondev/Projects/ArggonManager/lib/src/update.ts
expected: condition includes item.branch (truthy) as a gating term
observed: 630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined
exit: 0
does NOT prove: that a done flip without a branch is always wrong; only that the guard does not apply in that case

## Case counts
case 04: confirmed=3, refuted=0, not-checkable=0
case 05: confirmed=2, refuted=1, not-checkable=0
case 06: confirmed=5, refuted=0, not-checkable=0
case 07: confirmed=4, refuted=1, not-checkable=0

?? .archify/
?? .arggon/
?? .opencode/planboard/
nothing edited
