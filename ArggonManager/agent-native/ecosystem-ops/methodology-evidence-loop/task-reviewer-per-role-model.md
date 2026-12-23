---
type: task
status: in_progress
id: task-reviewer-per-role-model
title: Reviewer per-role model
assignee: arggon-delivery-lead
branch: feat/task-reviewer-per-role-model
parent: methodology-evidence-loop
labels: [review, methodology]
created: "2026-12-23"
updated: "2026-12-23"
claimed_at: "2026-12-23T00:00:15.563Z"
worktree_path: /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model
---
## Context

Owner decision d7, recorded 2026-12-22 on `task-multi-model-review-spike` (Planboard plan rev 32, semanticRev 19): **option A, a per-role `model` for the reviewer**. The owner's answer: the reviewer is a second model family (the d4 measurement showed a flash-tier second family agreed with 3 of 17 verdicts and its 56 findings were confirmed by execution, 17 product defects confirmed twice); OpenCode's schema accepts a model per agent, so this is an adapter capability, not a new rule.

Classification per ADR 0017: **bounded** — an existing adapter/config seam and its templates, tests and docs; not greenfield, no new subsystem. Impact class: **Behavioral (ADR 0016)** — the reviewer role's contract changes for adopters (a second model family may review maker changes before the lead's verdict); adopters regenerate templates and generated copies stay byte-equal.

Conditions fixed by the decision (1) opt-in and no default in the template — an adopter with one provider is unchanged; this repository sets the reviewer's model in its own config; (2) starts after the 17 d4 defects are merged or parked (done: PRs #935-#946, #949, #951, #955, #956, #959, #961); (3) adoption measure pre-registered below before merge; (4) the verdict stays the delivery lead's. This repository's own reviewer model default (reversible, recorded as a default and not a decision): `opencode-go/deepseek-v4.1-flash`.

**Adoption measure, pre-registered 2026-12-22 before any run and before merge:** over the next 30 reviews after this change is enabled, coverage of at least 27 of 30 reviews carried by the second family (`opencode-go/deepseek-v4.1-flash`), and every finding adjudicated by execution on `main`. If the coverage threshold is not met, the result is recorded with its n and named under-covered, never as a pass.

## Acceptance

- [x] The OpenCode standards-reviewer and verifier templates accept an opt-in per-role `model` line, with no default value in the template; an adopter with no model configured gets the same generated agent files as today
- [x] The seam/config wiring reads the per-role model from this repository's own configuration and renders it into the generated reviewer/verifier agent frontmatter; an invalid model value is rejected by validation/parse; `arggon init` regenerates the agent file and provenance state
- [x] This repository's own config sets the reviewer model to `opencode-go/deepseek-v4.1-flash` (reversible default, not a decision) and its generated `.opencode/agents/arggon-standards-reviewer.md` carries that model line
- [x] Docs state the opt-in rule, no default in the template, the second-family reviewer role, that the verdict stays the delivery lead's, and the pre-registered adoption measure (coverage ≥ 27 of 30 reviews carried by the second family; every finding adjudicated by execution on `main`)
- [x] Pinning tests cover the no-config default (no model line, byte-identical agent files), the configured model render, invalid-value rejection, and generated copies byte-equal (`npm run skills:sync`, `npm run workflow:sync`, `arggon init`)
- [x] Adoption measure pre-registered on this item before merge; PR states Behavioral impact class (ADR 0016) and names this item; `arggon validate`, tests, lint, structure and build pass

### 2026-12-23 @arggon-delivery-lead
verdict: approve (opt-in per-role model for reviewer and verifier through OpenCode's own agents.<id>.model config; no template default; this repo sets the reviewer to the second family)
reviewed: 8c19d827d75e40544dcbdd7157797e9bc4e762b6
impact class: Behavioral (ADR 0016) — the reviewer role's contract changes for adopters that opt into a second-family model; an adopter with no model configured gets byte-identical generated agent files. `skills:sync` and `workflow:sync` ran, `context:report -- --strict` and `workflow:check` pass.
risk triage: none — no auth, secrets, data deletion, wire-format break or destructive migration; no new arggon convention/config schema key; T0.
Adoption measure, pre-registered on this item on 2026-12-22 before any run and before merge: over the next 30 reviews after enabling, coverage of at least 27 of 30 reviews carried by the second family (`opencode-go/deepseek-v4.1-flash`), and every finding adjudicated by execution on `main`. A shortfall is recorded with its n and named under-covered, never as a pass. The verdict stays the delivery lead's.
No separate verifier ran for this verdict; the delivery lead executed the probe below at the reviewed head. The other evidence blocks are the maker's report carried verbatim.

### pinning tests pass at the reviewed head
command: `cd /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model && npx vitest run cli/src/opencode-agent-model.test.ts cli/src/init-opencode.test.ts`
expected: all model-seam and OpenCode init tests pass
observed: `Tests  63 passed (63)`
exit: 0
does NOT prove: the full suite or a live provider run

### OpenCode V2 accepts the per-agent model seam (frontmatter and config)
command: cd /tmp/opencode/oc-probe && timeout 30 opencode debug agents --standalone
expected: probe agent resolves model from `.opencode/agents/probe-agent.md` and from `opencode.jsonc` `agents.probe-agent.model`
observed: `{"id":"probe-agent","model":{"id":"deepseek-v4.1-flash","providerID":"opencode-go"}}` (same for config entry)
exit: 0
does NOT prove: provider credentials/quota for a live review

### Red: pinning test failed before the generated reviewer was refreshed with its model line
command: cd /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model && npx vitest run cli/src/opencode-agent-model.test.ts cli/src/init-opencode.test.ts
expected: generated reviewer carries `model: opencode-go/deepseek-v4.1-flash`
observed: `Test Files 1 failed | 1 passed (2)`, `Tests 1 failed | 62 passed (63)`, failure `cli/src/opencode-agent-model.test.ts:249`
exit: 1
does NOT prove: a base-commit failure (the pinning test is new)

### Green: targeted pinning tests (no-config byte-identical, configured render, verifier opt-in, invalid rejection, provenance)
command: cd /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model && npx vitest run cli/src/opencode-agent-model.test.ts cli/src/init-opencode.test.ts
expected: all pass
observed: `Test Files 2 passed (2)`, `Tests 63 passed (63)`
exit: 0
does NOT prove: the full suite

### Full suite: only the 4 known local TUI PTY failures, matching baseline fixture by name
command: cd /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model && npm test
expected: exit 0, or exactly the 4 `cli/src/tui.test.ts` failures in `smoke/fixtures/paired-ablation/baseline-tui-failures.txt`
observed: `Test Files 1 failed | 195 passed (196)`, `Tests 4 failed | 4163 passed | 1 skipped (4168)`; exact baseline name comparison `match: True`
exit: 1
does NOT prove: CI green (the `cli` job is authority) or absence on another PTY environment; not re-run on base here

### Gates: validate, spec validate, lint, structure, build, plugin, context, workflow, skills sync
command: cd /mnt/datos/Projects/ArggonManager-task-reviewer-per-role-model && npm run arggon -- validate && npm run arggon -- spec validate && npm run context:report -- --strict >/dev/null && npm run workflow:check && npm run skills:sync >/dev/null && npm run workflow:sync >/dev/null && npm run lint && npm run lint:structure && npm run test:structure && npm run build >/dev/null && npm run check:plugin >/dev/null
expected: all exit 0
observed: `arggon validate: ok (0 warning(s), convention v5)`; `arggon spec: ok (42 doc(s), 0 warning(s))`; `Workflow docs are current.`; `test result: ok. 5 passed; 0 failed;`; `GATES_EXIT:0`; direct context report `verdict: all bounds pass`
exit: 0
does NOT prove: model-driven OpenCode smokes (not run by brief) or runtime provider resolution

- read: `cli/src/opencode-agent-model.ts` (JSONC read of `agents.<id>.model` from the repo's OpenCode config, model-id regex, invalid-value error naming file and agent), `cli/src/docs.ts` (placeholder rendered only for `.opencode/agents/*.md`; no config removes the line byte-for-byte), the two templates (placeholder, no default), repo `opencode.jsonc` (`agents.arggon-standards-reviewer.model: opencode-go/deepseek-v4.1-flash`), generated `.opencode/agents/arggon-standards-reviewer.md`, docs in `engineering.md`, `opencode2.md`, `playbooks/opencode.md`, `references/agent-runtime.md`, `references/orchestration.md`, and the item-file diff (claim frontmatter plus six exact acceptance flips only).
- the adoption measure is written on the item body before this merge; it is future work and not claimed as measured here.
