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

- [ ] A maker session runs under the `arggon-maker` contract: the dispatch selects the replica's maker agent (or the harness states and tests an equivalent way the contract reaches the session), proven by a model-free check that the session's agent is the maker agent and that its instructions carry the self-verification blocks
- [ ] The stamped prompt and the contract agree: the prompt asks for what the contract asks, or for less, and neither contradicts the other
- [ ] The harness spec states which contract a maker session runs under, and record 029's metrics section carries a dated note that the self-verification metric was not applicable in the pilots of 2026-12-21
