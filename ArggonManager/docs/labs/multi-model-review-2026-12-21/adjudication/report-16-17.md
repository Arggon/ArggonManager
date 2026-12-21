# Adjudication report — cases 16 & 17 (merged main)

| id | classification | severity | one-line reason |
|---|---|---|---|
| c16-o | refuted | none | On `main`, `convention.md` now states the row grammar (marker) separately from the gating rule (non-whitespace after the box); the old "row iff followed by non-whitespace" sentence is gone. |
| c16-f1 | confirmed | test | The comment claims the native block "accepted a glued box the gate rejects", but `preFixPluginRows("- [ ]x")` returns `["[ ] x"]` and the gate also treats `- [ ]x` as a row; the assertion only checks `preFixPluginRows("no list here\n")` is empty. |
| c17-o | confirmed | doc | `spec-opencode2-009.md:87` and `plan-opencode2-009.md:24` still restate "ADR 0010 Proposed" while the ADR reads "Partially superseded"; engineering.md was corrected but these two remain. |
| c17-f1 | confirmed | test | `reference.target` is rebuilt from the same regex capture as `reference.number`, so `stem.startsWith(`${reference.number}-`)` is tautologically true and a mislabeled link like `[ADR 0004](./adr/0003-milestone-field.md)` passes. |
| c17-f2 | confirmed | doc | `engineering.md:289` says adding/accepting/superseding/renaming an ADR "needs no documentation edit elsewhere", but renaming breaks carrier links that rule 2 pins, so the statement is overbroad. |
| c17-f3 | confirmed | doc | `engineering.md:289` lists `skills/arggon-cli/**` among carriers while `STATUS_CARRIERS`/`LINK_CARRIERS` exclude it, so the prose claims coverage the suite does not have. |
| c17-f4 | confirmed | risk | The head region splits only on `·`/`|`/newline, so an earlier sentence containing a status word (e.g. "accepted") before a link leaks into that ADR's label — demonstrated: "accepted" attributed to ADR 0003. |
| c17-f5 | confirmed | test | De-duplication compares exact strings, so "Partially superseded" yields both "Partially superseded" and "superseded" despite the longest-first comment. |

### c16-o refuted none
claim: The normative rule in convention.md says a checkbox line is an acceptance row "when — and only when" it is followed by at least one non-whitespace character, contradicting the code/table where bare `- [ ]` is a row with criterion:false.
command: grep -n "when — and only when — it is followed by at least one non-whitespace" ArggonManager/docs/convention.md; echo "exit:$?"; sed -n '138,140p' ArggonManager/docs/convention.md
expected: If the claim holds on main, the grep finds the sentence.
observed: grep prints nothing and `exit:1`; sed shows the corrected sentence: "A checkbox line is an acceptance ROW when — and only when — it starts with the marker `^[ \t]*[-*] \[( |x|X)\][ \t]*`; it GATES the `done` flip when — and only when — the first character after the box, after any spaces or tabs, is non-whitespace."
exit: 1
does NOT prove: That the original landing diff had the contradiction (it did, per the packet); only that main no longer does.

### c16-f1 confirmed test
claim: The comment says the native detail block "accepted a glued box the gate rejects", but the gate and kernel both accept `- [ ]x`, and the assertion only checks `preFixPluginRows("no list here\n")` is empty, proving nothing about the claimed divergence.
command: sed -n '536,538p' cli/src/acceptance-parity.test.ts && node /tmp/opencode/arggon-stage4/adj/c16-f1/probe.mjs
expected: If the claim holds, the comment is present and the probe shows `preFixPluginRows("- [ ]x")` returns a row while the assertion only exercises empty input.
observed: comment present at lines 536-537; probe prints `glued: ["[ ] x"]` and `empty: []`.
exit: 0
does NOT prove: That the native block ever disagreed with the gate on real items; only that this particular assertion does not test the glued-box shape.

### c17-o confirmed doc
claim: The contract requires correcting every remaining `Proposed` restatement of ADRs 0003/0010 in docs/engineering.md:230 and spec/plan 009, but spec/plan 009 still say "ADR 0010 Proposed" while the ADR is "Partially superseded".
command: grep -n "Proposed" ArggonManager/docs/specs/spec-opencode2-009.md ArggonManager/docs/plans/plan-opencode2-009.md; echo "---"; grep -n "0003\|0010" ArggonManager/docs/engineering.md
expected: If the claim holds, the two spec/plan lines still contain "Proposed" for ADR 0010.
observed: `spec-opencode2-009.md:87:- [ ] W0 foundation: ADR 0010 Proposed, this spec and plan merged, tracker` and `plan-opencode2-009.md:24:- ADR 0010 (Proposed), spec-opencode2-009, this plan, epic ...`; engineering.md shows ADR 0003/0010 only as neutral links (no status restatement).
exit: 0
does NOT prove: That leaving them is a defect rather than an intentional dated-record exclusion (the suite header at cli/src/adr-status-doc-contract.test.ts:70 declares plans/specs deliberately not pinned); only that the lines remain.

### c17-f1 confirmed test
claim: The filename-number check is tautological because `reference.target` is rebuilt from the same regex captures as `reference.number`, so a mislabeled link like `[ADR 0004](./adr/0003-milestone-field.md)` passes.
command: node /tmp/opencode/arggon-stage4/adj/c17-f1/probe.mjs
expected: If the claim holds, the check passes despite the displayed number (0004) not matching the filename (0003).
observed: `number: 0003 stem: 0003-milestone-field.md check passes: true`.
exit: 0
does NOT prove: That such a mislabeled link exists in any carrier today; only that the check could not catch one.

### c17-f2 confirmed doc
claim: engineering.md claims renaming an ADR "needs no documentation edit elsewhere", contradicting the suite's premise that renaming breaks the build when carriers link the old filename.
command: sed -n '289p' ArggonManager/docs/engineering.md | grep -o "adding, accepting, superseding or renaming an ADR needs no documentation edit elsewhere — only the ADR file and its index row."
expected: If the claim holds, the sentence is present.
observed: `adding, accepting, superseding or renaming an ADR needs no documentation edit elsewhere — only the ADR file and its index row.`
exit: 0
does NOT prove: The author's intended scope of "documentation edit" (status restatement vs. link repair); only that the literal sentence includes "renaming".

### c17-f3 confirmed doc
claim: The doc says "the restatement rule covers every carrier" and lists `skills/arggon-cli/**` as a carrier, while the test scans only engineering.md, agents.md, and convention.md (nine carriers, no skills).
command: grep -o "A carrier (\`agents.md\`, this file, \`convention.md\`, \`skills/arggon-cli/\*\*\`)" ArggonManager/docs/engineering.md; echo "---"; grep -c "skills/arggon-cli" cli/src/adr-status-doc-contract.test.ts
expected: If the claim holds, the prose lists skills as a carrier and the test file contains no skills carrier entry.
observed: `A carrier (\`agents.md\`, this file, \`convention.md\`, \`skills/arggon-cli/**\`)`; grep count in the test file is 0 for a STATUS_CARRIERS/LINK_CARRIERS entry (skills appears only in comments).
exit: 0
does NOT prove: That skills actually carries a status restatement (the suite comment says none of its markdown files has a relative ADR link); only the prose/code scope mismatch.

### c17-f4 confirmed risk
claim: The head region is trimmed only on `·`, `|`, or newline while the tail also stops at sentence/comma/`)`, so an earlier sentence before the first link on a line can be misread as that ADR's status (false positive).
command: node /tmp/opencode/arggon-stage4/adj/c17-f4/probe.mjs
expected: If the claim holds, a status word from a preceding sentence leaks into the label of the ADR linked later on the same line.
observed: label = "a change is accepted only once recorded. milestone field (Proposed): [ADR 0003]" — both "accepted" (from the earlier sentence) and "Proposed" appear for ADR 0003.
exit: 0
does NOT prove: That any real carrier line has this shape (none does today, so main stays green); only the latent false-positive path.

### c17-f5 confirmed test
claim: De-duplication compares exact strings, so "Partially superseded" reports both "Partially superseded" and "superseded" despite the longest-first comment.
command: node /tmp/opencode/arggon-stage4/adj/c17-f5/probe.mjs
expected: If the claim holds, statedStatuses returns both strings.
observed: `statedStatuses: ["Partially superseded","superseded"]`.
exit: 0
does NOT prove: That a carrier currently contains "Partially superseded" (none does, so no false failure today); only the helper's incorrect de-duplication.

Case 16 counts: confirmed 1, refuted 1, not-checkable 0.
Case 17 counts: confirmed 6, refuted 0, not-checkable 0.


```
?? .archify/
?? .arggon/
?? .opencode/planboard/
```
nothing edited
