# Redactions

Two elisions were made to the copied record so that no live document under
`ArggonManager/docs/` names a retired agent seam id.

| File | Line | What was elided | Why |
|---|---|---|---|
| `adjudication/report-04-07.md` | 43 | the retired seam id in `templates/docs/opencode/agents/<retired-seam-id>.md` | The repository's rule that no live doc names a retired agent seam id; enforced by `cli/src/agent-id-doc-contract.test.ts` ("no live doc names a retired seam id, literally or brace-elided"). |
| `adjudication/report-04-07.md` | 44 | the retired seam id in `<retired-seam-id>.md` | Same rule and gate as above. |

The elision changes no finding, claim, command or exit code, and this is the
only difference between the record and its sources.
