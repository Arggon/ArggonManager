---
type: bug
status: todo
id: bug-d4-c07-o-update-ts-allows-a-done-flip-whenever-gh-errors-or
title: "update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole. (d4 review finding c07-o)"
parent: story-tracker-hygiene
labels: [review, d4, risk-security]
created: "2026-12-21"
updated: "2026-12-21"
---
## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case 07, item `bug-auto-merge-armed-not-merged`, group E, landing `4319aaf56`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **defect**.

The adjudicator's evidence, verbatim:

```
claim: update.ts allows a done flip whenever gh errors or execGh is omitted, recreating the unlinked flip/merge hole.
command: sed -n '624,637p' /home/arggondev/Projects/ArggonManager/lib/src/update.ts
expected: prGuard is null when execGh is undefined or prOpenForBranch returns null on catch
observed:
629: const prGuard =
630:   flippingToDone && gatedLeaf && item.branch && opts.execGh !== undefined
631:     ? prOpenForBranch(item.branch, opts.cwd, opts.execGh)
632:     : null;
633: if (prGuard?.open) { throw ... }
634: // prOpenForBranch returns null on catch (gh error/unauth/unavailable)
exit: 0
does NOT prove: that the acceptance-checklist gate also fails; it only shows the PR guard is bypassed on unknown PR state
```

## Acceptance

- [ ] The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new
- [ ] The pull request names this item and the d4 finding `c07-o` in its body
