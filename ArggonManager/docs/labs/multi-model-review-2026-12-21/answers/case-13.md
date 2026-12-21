<!-- rc=0 secs=482 -->
verdict: request-changes
objection: `fillSlots` injects untrusted checklist text through `String.replaceAll` string replacements (`cli/src/goal-mode.ts:443`, change.diff:1332), so criteria containing `$&`, `$'`, or a later `{{SLOT}}` placeholder are re-interpreted: `$&` restores `{{GOAL_OBJECTIVE}}`, `$'` duplicates the rest of the template into the objective, and later passes substitute inside earlier values, corrupting the derived contract and breaching the bar's untrusted-content rule. Use a single-pass replacer function returning literal slot values and add a test.
findings:
1. `cli/src/goal-mode.ts:504` (change.diff:1393): `templateBudget` subtracts only 2 bytes while the assembled contract adds three (`\n\n` before and `\n` after `block`), so a filled template clipped to the budget can exceed `MAX_GOAL_CONTRACT_BYTES` by one byte.
2. `cli/src/goal-mode.ts:345` (change.diff:1234): `loadGoalTemplate` reads the entire adopter or packaged template with `readFileSync` before clipping it to 8 KiB, an unbounded read that contradicts the bar's bounded-read requirement.
3. `cli/src/goal-mode.ts:263` (change.diff:1152): `deriveGoal` maps `oneLine` over every unchecked row before slicing to eight, so a huge tampered item is normalized and retained in memory in full despite the claimed row bound.
4. `README.md:392` (change.diff:145): the documented `--json` goal field list omits `verificationOmitted`, which the implementation returns (the same omission appears in `skills/arggon-cli/references/json-contract.md`).
