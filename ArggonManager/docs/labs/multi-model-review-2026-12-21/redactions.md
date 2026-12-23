# Redactions

Two elisions were made to the copied record so that no live document under
`ArggonManager/docs/` names a retired agent seam id. One further change, of
a different kind, was made so that the second adjudication's copy passes the
repository's prose-format gate (`cli/src/prose-format.test.ts`).

| File | Line | What was elided | Why |
|---|---|---|---|
| `adjudication/report-04-07.md` | 43 | the retired seam id in `templates/docs/opencode/agents/<retired-seam-id>.md` | The repository's rule that no live doc names a retired agent seam id; enforced by `cli/src/agent-id-doc-contract.test.ts` ("no live doc names a retired seam id, literally or brace-elided"). |
| `adjudication/report-04-07.md` | 44 | the retired seam id in `<retired-seam-id>.md` | Same rule and gate as above. |
| `adjudication-second/report-second.md` | 157 | not an elision: the quoted `resolveBaseline` failure-branch span had its delimiters widened from one backtick to two; the span's content is byte-untouched (before/after fragments in the fenced block below the table) | The prose-format gate (`cli/src/prose-format.test.ts` rules 1 and 2): inside a code span a backslash is not an escape, so the original single-backtick delimiters split the span at each backslash-backtick, and prettier's printer then glued the space at the rebuilt junctions — between the span's close and the following arrow, and between the word before the next span and its opening backtick. Double backticks make the inner backticks content; the line parses as authored. |

The elisions and the delimiter adjustment change no finding, claim, command,
word or exit code; the adjustment exists only so that prettier's parse of the
line is stable. These are the only differences between the record and its
sources.

The delimiter adjustment, verbatim — the tail of line 157 of
`adjudication-second/report-second.md`, before and after. Only the
delimiters around the third span differ; every other byte of the line,
including its head and tail, is identical in the source and the copy:

~~~~
before: and `if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(\`smoke:opencode FAILED — baseline not found: ${file}\`); process.exit(1); } }` → renders "baseline not found: undefined" and exits 1.
after:  and ``if (file === undefined || !existsSync(file)) { if (explicit !== undefined) { console.error(\`smoke:opencode FAILED — baseline not found: ${file}\`); process.exit(1); } }`` → renders "baseline not found: undefined" and exits 1.
~~~~
