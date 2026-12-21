# Multi-model review spike (d4)

Lab record of the multi-model review spike decided under item
`task-multi-model-review-spike` (decision d4, option A). Evidence only; no
methodology change ships from this directory.

## What was measured and why

Eighteen completed, merged diffs (9 that took two or more request-changes
rounds, 9 first-pass approvals) were sent one at a time to a reviewer of a
second model family, blind to the recorded verdicts and to which group a diff
was in. The reviewer returned exactly one verdict per diff plus its single
strongest objection. Every finding was then adjudicated by an execution on
merged `main`. The rule, written on the item before the first run: 18 diffs as
recorded, blind reviewer, one run at a time, adjudication by execution on
merged `main`.

## Reviewer and caveat

Reviewer model on all 17 runs: `opencode-go/deepseek-v4.1-flash`. The reviewer
is a flash-tier model: its three agreements are a flash-tier second family
agreeing, not a calibration, and its 13 refuted findings (19 percent of 69)
are the false positives a flash-tier reviewer adds; confirmed findings keep full
weight because each was settled by an execution.

## Outcome (as recorded on the item)

- 17 of 18 reviewed; one tracker-only shortfall (`task-friction-trigger-compliance-resweep`).
- 3 of 17 agreed with the recorded final verdict (all approvals).
- 69 objections/findings: 56 confirmed, 13 refuted, 0 not-checkable.
- By severity: 17 defects, 7 risks, 19 test gaps, 12 doc statements, 1 scope.
- 56 follow-up items filed (17 bugs, 39 tasks).

A second adjudication of the 17 findings classed as defects, by a worker on
its agent definition's model with fresh probes, confirmed all 17 again
(17 `confirmed again`, 0 `refuted`, 0 `not-checkable`); no follow-up was
cancelled (56 open before and after). The PR #918 report is a re-verification
on the configured model; its one finding and the fix round that followed are
recorded on the item `task-friction-machine-producer`.

## Files

Every file is a byte-identical copy of its source except the changes listed in `redactions.md` (the two elisions and one prose-gate delimiter adjustment).

- `runs.tsv` — run log: case, exit, seconds, session id, verdict line.
- `map.tsv` — case position, item number, landing sha, kind, group, sizes.
- `answers/case-NN.md` — the 17 reviewer answers (first line: exit and seconds).
- `answers/case-NN.reads.txt` — what each reviewer read.
- `findings.md` — aggregated objections and findings with ids.
- `redactions.md` — the two elisions made to satisfy the retired-seam-id gate.
- `adjudication/report-01-03.md` … `report-16-17.md` — the five adjudication reports.
- `adjudication-second/report-second.md` — the second adjudication of the 17 findings classed as defects.
- `reverification/pr-918-report.md` — the re-verification of PR #918.
- `harness/d4-prep.sh`, `d4-run.sh`, `d4-aggregate.py`, `d4-followups.py` — the harness.

## Rerun

1. Check out `main` and prepare packets with `harness/d4-prep.sh` (it rebuilds
   `change.diff`, `contract.md`, `bar.md` from the landing shas).
2. Run one case with `harness/d4-run.sh` behind a passed pre-flight.
3. Aggregate and adjudicate with `harness/d4-aggregate.py` and
   `harness/d4-followups.py`.

The scripts hard-code scratch paths under `/tmp/opencode/arggon-stage4`; they
expect that directory to exist.

## Adjudication currency

Findings were adjudicated against `main` as it stood on 2026-12-21. A reader
re-running an adjudication later may see different results.
