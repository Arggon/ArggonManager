---
type: bug
status: todo
id: bug-eval-harness-quotareason-misreads-tool-errors-as-quota-walls
title: eval harness quotaReason misreads tool errors as quota walls
parent: methodology-evidence-loop
labels: [methodology, telemetry]
created: "2026-12-22"
updated: "2026-12-22"
---
## Context

While fixing `bug-d4-c01-f3-quotareason-inspects-event-part-state-error-so-an` in `smoke/opencode-wave.ts`, the maker noted a mirrored `quotaReason` in `skills/arggon-cli/evals/harness.mjs` (around lines 362-377) with the same defect: it inspects `event.error ?? event.part?.state?.error`, so a tool-error event whose text matches `QUOTA_ERROR` is read as a provider quota wall. That file is a bundled skill source, outside the smoke-harness item's scope; this follow-up carries the fix to the mirror.

## Acceptance

- [ ] `skills/arggon-cli/evals/harness.mjs` `quotaReason` matches the `smoke/opencode-wave.ts` rule: only a provider/assistant `type: "error"` event carries the wall; tool-result errors (`part.state.error` or non-error events) are ignored
- [ ] A regression test covers a tool-result error matching the quota text as not-a-wall and a provider error as a wall, and fails before the fix
- [ ] Generated copies stay byte-equal (`npm run skills:sync`), and the PR states the methodology impact class (Advisory or Behavioral with ADR 0016) and names this item
- [ ] `npm run arggon -- validate`, targeted tests, lint/structure and build pass
