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

- [ ] The OpenCode standards-reviewer and verifier templates accept an opt-in per-role `model` line, with no default value in the template; an adopter with no model configured gets the same generated agent files as today
- [ ] The seam/config wiring reads the per-role model from this repository's own configuration and renders it into the generated reviewer/verifier agent frontmatter; an invalid model value is rejected by validation/parse; `arggon init` regenerates the agent file and provenance state
- [ ] This repository's own config sets the reviewer model to `opencode-go/deepseek-v4.1-flash` (reversible default, not a decision) and its generated `.opencode/agents/arggon-standards-reviewer.md` carries that model line
- [ ] Docs state the opt-in rule, no default in the template, the second-family reviewer role, that the verdict stays the delivery lead's, and the pre-registered adoption measure (coverage ≥ 27 of 30 reviews carried by the second family; every finding adjudicated by execution on `main`)
- [ ] Pinning tests cover the no-config default (no model line, byte-identical agent files), the configured model render, invalid-value rejection, and generated copies byte-equal (`npm run skills:sync`, `npm run workflow:sync`, `arggon init`)
- [ ] Adoption measure pre-registered on this item before merge; PR states Behavioral impact class (ADR 0016) and names this item; `arggon validate`, tests, lint, structure and build pass
