---
type: bug
status: todo
id: bug-hermetic-seeding-wrong-integration-id
title: Hermetic smoke seeding filters integration opencode-go; the host stores the Go models under opencode
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-21"
updated: "2026-12-21"
---
<!--
  Placement (v0): ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/bug-hermetic-seeding-wrong-integration-id.md
  Leaves live only under a story. id is the filename stem: bug-hermetic-seeding-wrong-integration-id.
  CLI `arggon create bug hermetic-seeding-wrong-integration-id` adds the bug- prefix (do not pass it twice).
  parent MUST be the story id. Omit assignee when unassigned. Omit blocked_reason unless status is blocked.
-->

# Hermetic smoke seeding filters integration opencode-go; the host stores the Go models under opencode

## Context

Requested work: Hermetic smoke seeding filters integration opencode-go; the host stores the Go models under opencode

The story `methodology-evidence-loop` records a pre-flight at 2026-12-21 00:10 UTC in which the pinned default and `opencode-go/beam-contributor` exited 1 at setup with `could not seed the hermetic HOME: the host has no credential for opencode-go`, read as a credential-seeding failure. The same models served four maker runs and an eval round the same day on the non-hermetic harnesses. The spec `ArggonManager/docs/specs/spec-paired-ablation-harness-025.md` on the branch of `task-paired-ablation-agent-directed-harness` measured the cause read-only on 2026-12-21: `opencode auth export` lists the integrations `opencode` and `zai-coding-plan` only, the auth store holds the same two rows and no `opencode-go` row, and `seedHermeticCredentials` in `smoke/opencode-hermetic.ts` filters on the integration id `opencode-go`, which matches nothing. Evidence at filing:

- `smoke/opencode-hermetic.ts:190` — `entries.filter((entry) => options.providers?.includes(String(entry.integrationID)));` inside `seedHermeticCredentials` (declared at line 158); its caller `smoke/opencode-smoke.ts:2506-2508` passes `providers: [MODEL.split("/")[0]]`, i.e. `opencode-go` for the pinned default
- `opencode auth export | jq -r '.[].integrationID'` (2026-12-21) lists only `opencode` and `zai-coding-plan`; `opencode auth list` shows the stored rows `OpenCode` and `Z.AI Coding Plan` (plus a `DEEPSEEK_API_KEY` environment row) and no `opencode-go`
- `ArggonManager/agent-native/ecosystem-ops/methodology-evidence-loop/methodology-evidence-loop.md:117` — `Pinned default opencode-go/deepseek-v4.1-flash: exit 1 at setup, could not seed the hermetic HOME: the host has no credential for opencode-go`

## Acceptance

- [ ] The hermetic seeding seeds the integration the host actually holds for a requested model, or its callers request `opencode` for the `opencode-go` models, and a unit test pins the mapping against a fixture auth export that carries no credential value
- [ ] A seeding miss is reported with the integration ids the host does hold, so a filter miss is never read as a missing credential
- [ ] A dated comment on `methodology-evidence-loop` corrects the recorded cause of the 2026-12-21 00:10 UTC pre-flight: a filter on the wrong integration id, not a missing credential
- [ ] `npm run smoke:opencode` in a hermetic home reaches a model probe on the pinned default and exits by its own rules, never at the seeding step
