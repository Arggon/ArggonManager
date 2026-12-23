---
type: bug
status: in_progress
id: bug-ablation-maker-not-under-maker-contract
title: "Paired-ablation harness dispatches the maker session under the default agent, not the arggon-maker contract, so the self-verification metric reads unprompted behaviour"
assignee: arggon-delivery-lead
branch: fix/bug-ablation-maker-not-under-maker-contract
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-23"
claimed_at: "2026-12-23T12:06:48.736Z"
worktree_path: /mnt/datos/Projects/ArggonManager-bug-ablation-maker-not-under-maker-contract
---
## Context

Found at Gate C while settling an accuracy question. The paired-ablation harness dispatches the maker session as `opencode run --standalone --model <model> --format json --auto <prompt>` with no `--agent` (smoke/ablation-run.ts, `planDispatch`). The session therefore runs under the default agent with the stamped prompt, which asks for a plain `comment` carrying the evidence. The `arggon-maker` contract (`.opencode/agents/arggon-maker.md` at the base, mode `subagent`) exists in every replica and is never selected. The process metric "self-verification compliance" (spec 026) reads blocks nobody asked the maker for; in both pilots it is labelled not applicable.

## Acceptance

- [x] A maker session runs under the `arggon-maker` contract: the dispatch selects the replica's maker agent (or the harness states and tests an equivalent way the contract reaches the session), proven by a model-free check that the session's agent is the maker agent and that its instructions carry the self-verification blocks
- [x] The stamped prompt and the contract agree: the prompt asks for what the contract asks, or for less, and neither contradicts the other
- [x] The harness spec states which contract a maker session runs under, and record 029's metrics section carries a dated note that the self-verification metric was not applicable in the pilots of 2026-12-21

### 2026-12-23 @arggon-delivery-lead
verdict: approve (maker sessions dispatch under the arggon-maker contract; prompt, spec and record note travel with it)
reviewed: 251646486

The branch was rebased onto main for strict status checks (pre-rebase code commit c1fd8fea4; rebase only over tracker comment commits on main, so the code tree at 251646486 is unchanged). A verification worker ran the probes below independently in the worktree; its evidence blocks follow verbatim.

### targeted model-free tests pass (62/62)
command: cd /mnt/datos/Projects/ArggonManager-bug-ablation-maker-not-under-maker-contract && npx vitest run smoke/ablation-run.test.ts smoke/paired-ablation-fixtures.test.ts smoke/opencode-maker-contract.test.ts
expected: all pass
observed: Test Files 3 passed (3); Tests 62 passed (62); Duration 256ms
exit: 0
does NOT prove: the session's runtime instructions beyond the pinned-base agent-file unit check; no model/session was run.

### pinned-base generated agent carries the self-verification grammar
command: cd <worktree> && git show b4b1199cbcc60bb7143ad3c86b98dc0979d7c15d:.opencode/agents/arggon-maker.md | grep -cE '...'
expected: >= 8 marker matches (acceptance: pinned-base maker contract has the blocks)
observed: `grep -cE` = 5 lines (the grammar is prose-packed 3-4 markers/line); occurrence count `grep -oE ... | sort | uniq -c` = 13: command:×2, exit:×3, expected:×2, observed:×2, ### <criterion>×1, (pre-fix)×1, (post-fix)×1, self-verification comment×1. New test asserts `makerContractFaults(pinnedBaseDir) === []` and passed.
exit: 0
does NOT prove: the `-c` threshold as written (line count, not occurrences); the marker-presence assertion is covered by the passing test above.

### dispatch argv and refusal are asserted in code/tests
command: read `git diff origin/main...HEAD -- smoke/ablation-run.ts smoke/ablation-run.test.ts`
expected: planDispatch emits `--agent arggon-maker`; dispatchSession refuses when contract lacks blocks
observed: ablation-run.ts adds `MAKER_CONTRACT_MARKERS` (8 markers), `makerContractFaults`, `...(agent===null?[]:["--agent",agent])`, and `dispatchSession` throws `maker-contract-missing` when `plan.agent===MAKER_AGENT` and faults>0. Test asserts `argv[argv.indexOf("--agent")+1] === "arggon-maker"`, `not.toContain("--agent")` for probe, and `toThrow(/maker-contract-missing/)` for missing file and for file lacking blocks. Both passed.
exit: 0
does NOT prove: a live `opencode run` resolves the agent; only argv and pre-dispatch refusal are model-free tested.

### prompt/contract agreement
command: cd <worktree> && git diff origin/main...HEAD -- smoke/fixtures/paired-ablation/maker-prompt.txt smoke/fixtures/paired-ablation/maker-prompt-t3.txt; grep -nE 'self-verification comment|### <criterion>|command:|expected:|observed:|exit:|\(pre-fix\)|\(post-fix\)' templates/docs/opencode/agents/arggon-maker.md
expected: prompt step 6 asks only handoff, no plain evidence comment; contract carries self-verification duty
observed: prompt line 6 now `6. From the worktree run: npm run arggon -- handoff bug-cancel-commit-message-says-done --next ...` (t3: `handoff bug-create-path-envelope`); the `arggon comment ... "<evidence: files, commit, gate results>"` clause is removed; step 4 keeps `record what you ran`, rule line keeps `record the failure honestly in your comment`. Contract line 74: `post one self-verification comment`; lines 79-84: `### <criterion>`, `command:`, `expected:`, `observed:`, `exit:`, `(pre-fix)`/`(post-fix)`.
exit: 0
does NOT prove: that a model reads the contract identically to a human; prompt still says "record ... in your comment" for failures, which is weaker/not contradictory.

### spec 025 and record 029 state the contract and dated note
command: cd <worktree> && grep -n -i 'arggon-maker\|contract' ArggonManager/docs/specs/spec-paired-ablation-harness-025.md; grep -n -i '2026-12-23\|not applicable' ArggonManager/docs/explorations/exploration-paired-ablation-re-registration-029.md
expected: spec states which contract a maker session runs under; record has dated note self-verification not applicable in 2026-12-21 pilots
observed: spec lines 324-331 `**Contract:** a maker session runs under the replica's generated argon-maker agent contract ... planDispatch passes --agent arggon-maker ... dispatchSession refuses ... maker-contract-missing`; AC 5 line 596 adds `dispatched with --agent arggon-maker`. Record lines 248-255 `**Note (2026-12-23):** the self_verification metric was not applicable in the pilots of 2026-12-21 ... keep no self_verification reading.`
exit: 0
does NOT prove: anything beyond text presence; no rendering/validation of prose beyond spec validate below.

### repo gates
command: cd <worktree> && npm run lint; npm run lint:structure; npm run test:structure; npm run build; npm run arggon -- validate; npm run arggon -- spec validate
expected: all exit 0
observed: lint 0; lint:structure 0; test:structure `test result: ok. 5 passed; 0 failed` 0; build `52 modules inlined, 610495 bytes` 0; validate `arggon validate: ok (0 warning(s), convention v5)` 0; spec validate `arggon spec: ok (42 doc(s), 0 warning(s))` 0
exit: 0 (each)
does NOT prove: CI runner parity; host-only caveats not exercised.

### full suite
command: cd <worktree> && npm test
expected: passes except known host-only failures; report counts
observed: `Test Files 1 failed | 196 passed (197)`; `Tests 4 failed | 4170 passed | 1 skipped (4175)`; failures all in `cli/src/tui.test.ts` (e.g. line 982). `git diff --name-only origin/main...HEAD` does not touch `cli/src/tui.test.ts` or `cli/src/prose-format.test.ts`. PR body reports 6 failures/4168 passed (2 prose-format); prose-format passed in this run.
exit: 1
does NOT prove: failures pre-exist on `origin/main` — not rerun on a clean base here; only that the failing file is untouched by this PR.

Review-bar read: architecture/boundaries ok (smoke harness one path; probes stay default agent; refusal before dispatch); implementation quality ok (actionable `maker-contract-missing`); non-functional ok (model-free checks, no new dependency); docs ok (spec 025 contract statement + AC 5, record 029 dated note); tests ok (red-before 4 failed / green-after, verifier re-ran 62 passing); impact class Advisory (spec/record/harness only; no carrier, template or skill file); risk labels none (T0). Acceptance rows 1-3 ticked on the branch (commit 2ae2ef9a0, line-anchored flips only). No model-driven smoke session was run.
