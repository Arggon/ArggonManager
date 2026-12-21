#!/usr/bin/env bash
# d4-prep.sh: build blind review packets for the 17 reviewable items, in the pre-registered order.
# Each packet: change.diff (completing range minus every tracker root), contract.md (context and live
# acceptance as ticked at landing, comment history stripped), bar.md (review bar + verdict convention).
set -euo pipefail
REPO=/home/arggondev/Projects/ArggonManager; OUT=/tmp/opencode/arggon-stage4/d4; MAP=/tmp/opencode/arggon-stage4/d4-map.tsv
cd "$REPO"
items=(
 [1]="bug-convention-md-acceptance-terminator-framing ea9b3adde merge"
 [2]="bug-engineering-doc-stale-adr-statuses bbe1f4eb9 merge"
 [3]="bug-three-acceptance-parsers-diverging 143f74c5d merge"
 [4]="bug-unclaim-leaves-worktree-record-without-reaper 4e1693837 squash"
 [5]="bug-validate-does-not-check-frontmatter-present 8f7f2f3a8 merge"
 [6]="task-cli-start-remediation-tail-clipped-on-human-channel f5f6e16d0 merge"
 [7]="task-explore-adopter-feedback-channel 12df1ee0d merge"
 [8]="task-seam-footprint-config-inline-evaluation 9c11c9301 merge"
 [9]="task-zcode-goal-mode 6bc995bab merge"
 [10]="bug-wave-probe-file-check-model-dependent 4ef31c785 squash"
 [11]="task-file-smoke-opencode-red-on-main bb59e4c3e squash"
 [13]="bug-auto-merge-armed-not-merged 4319aaf56 merge"
 [14]="bug-native-comment-lost-update 32c487a1f merge"
 [15]="task-board-columns-sort-cards-by-most-recently-modified 8ca095279 merge"
 [16]="task-columns-view-shows-only-task-and-bug-leaves 41aca76a9 merge"
 [17]="task-adr-0019-resolve-proposed-status 487ab3372 merge"
 [18]="task-board-build-stamp 91f2ebe7c merge"
)
order=(10 15 6 7 5 14 13 1 17 16 4 18 9 8 11 3 2)
rm -rf "$OUT"; mkdir -p "$OUT"; : > "$MAP"
awk '/^## Review bar \(blocks merge\)/{p=1} /^### UI \(verifier\)/{p=0} p' ArggonManager/docs/engineering.md > "$OUT/bar.md"
printf 'pos\titem\tsha\tkind\tgroup\tdiff_bytes\tdiff_files\tcontract_bytes\n' >> "$MAP"
pos=0
for n in "${order[@]}"; do
  pos=$((pos+1)); read -r id sha kind <<<"${items[$n]}"
  if [ "$kind" = merge ]; then range="$sha^1..$sha"; else range="$sha^..$sha"; fi
  dir=$(printf '%s/case-%02d' "$OUT" "$pos"); mkdir -p "$dir"
  git diff "$range" -- . ':(exclude)ArggonManager/adopter-feedback' ':(exclude)ArggonManager/agent-native' ':(exclude)ArggonManager/arggon-manager' ':(exclude)ArggonManager/delivery-rollout' ':(exclude)ArggonManager/methodology-productization' ':(exclude)ArggonManager/product-delivery' ':(exclude)ArggonManager/scale-adoption' > "$dir/change.diff"
  f=$(git ls-tree -r --name-only "$sha" | grep "/$id.md$" | head -1)
  git show "$sha:$f" | python3 -c '
import sys,re
s=sys.stdin.read(); s=re.sub(r"<!--.*?-->","",s,flags=re.S)
i=s.find("## Context"); j=s.find("## Notes"); j=len(s) if j<0 else j
m=re.search(r"^# .*$",s,re.M); t=m.group(0) if m else ""
sys.stdout.write(t+"\n\n"+s[i:j].rstrip()+"\n")' > "$dir/contract.md"
  cp "$OUT/bar.md" "$dir/bar.md"
  group=H; [ "$n" -ge 10 ] && group=E
  printf '%02d\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$pos" "$n" "$sha" "$kind" "$group" "$(wc -c < "$dir/change.diff")" "$(grep -c '^diff --git' "$dir/change.diff")" "$(wc -c < "$dir/contract.md")" >> "$MAP"
done
column -t -s $'\t' "$MAP"
echo "bar bytes: $(wc -c < "$OUT/bar.md")"
