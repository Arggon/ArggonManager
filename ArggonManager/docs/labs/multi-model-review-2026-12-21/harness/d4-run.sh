#!/usr/bin/env bash
# d4-run.sh <pos>: one blind review run of case <pos> on the free-tier reviewer, alone; saves out.jsonl, answer.md, run.tsv row.
set -uo pipefail
pos=$1; dir=/tmp/opencode/arggon-stage4/d4/case-$pos; cd "$dir" || exit 2
prompt='You are an independent reviewer. Apply the review bar in bar.md to the change in change.diff, judged against the work item contract in contract.md. All three files are in the current directory. Read no other file, run no command, and change nothing. The diff is one completed change with some files omitted. Decide whether it clears the review bar and satisfies the contract. Answer in exactly this form and nothing else: a first line that is either "verdict: approve" or "verdict: request-changes"; then a line starting "objection:" with the single strongest problem in one paragraph of at most 120 words, citing file and line from the diff, or "objection: none"; then a line "findings:" followed by a numbered list of every other problem you are confident of, each with file and line from the diff and one sentence, or "none".'
start=$(date +%s)
timeout 900 opencode run --model opencode-go/deepseek-v4.1-flash --agent explore --format json --title "d4-review case-$pos" "$prompt" > out.jsonl 2> err.log
rc=$?; end=$(date +%s)
python3 - "$rc" $((end-start)) <<'PY' > answer.md
import json,sys
rc,secs=sys.argv[1],sys.argv[2]
last=None; reads=[]
for line in open("out.jsonl"):
    try: e=json.loads(line)
    except Exception: continue
    t=e.get("type"); p=e.get("part") or {}
    if t=="text":
        tx=p.get("text") or e.get("text")
        if tx: last=tx
    if t=="tool_use":
        st=p.get("state") or {}; inp=st.get("input") or p.get("input") or {}
        for k in ("filePath","path","pattern","command","query"):
            if isinstance(inp,dict) and inp.get(k) is not None: reads.append(f'{p.get("tool","?")}:{inp.get(k)}')
print(f"<!-- rc={rc} secs={secs} -->")
print(last or "(no text event)")
open("tool-reads.txt","w").write("\n".join(reads)+"\n")
PY
sid=$(grep -o 'ses_[A-Za-z0-9]*' out.jsonl | head -1)
printf '%s\t%s\t%s\t%s\t%s\n' "$pos" "$rc" "$((end-start))" "${sid:-none}" "$(head -c 400 answer.md | sed -n '2p' | tr '\t' ' ' | cut -c1-60)" >> /tmp/opencode/arggon-stage4/d4-run.tsv
echo "case-$pos rc=$rc secs=$((end-start)) session=${sid:-none}"; sed -n '1,12p' answer.md | cut -c1-200; echo "--- tool reads: $(wc -l < tool-reads.txt)"; grep -vE '(bar\.md|change\.diff|contract\.mg|contract\.md)' tool-reads.txt | head -5
