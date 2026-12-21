#!/usr/bin/env python3
"""Turn confirmed d4 findings into one tracker item each: generates bodies and a creation plan."""
import re, json, subprocess, sys, os
ADJ="/tmp/opencode/arggon-stage4/adj"; MAP="/tmp/opencode/arggon-stage4/d4-map.tsv"; OUT="/tmp/opencode/arggon-stage4/followups"
os.makedirs(OUT, exist_ok=True)
ITEMS={1:"bug-convention-md-acceptance-terminator-framing",2:"bug-engineering-doc-stale-adr-statuses",3:"bug-three-acceptance-parsers-diverging",4:"bug-unclaim-leaves-worktree-record-without-reaper",5:"bug-validate-does-not-check-frontmatter-present",6:"task-cli-start-remediation-tail-clipped-on-human-channel",7:"task-explore-adopter-feedback-channel",8:"task-seam-footprint-config-inline-evaluation",9:"task-zcode-goal-mode",10:"bug-wave-probe-file-check-model-dependent",11:"task-file-smoke-opencode-red-on-main",13:"bug-auto-merge-armed-not-merged",14:"bug-native-comment-lost-update",15:"task-board-columns-sort-cards-by-most-recently-modified",16:"task-columns-view-shows-only-task-and-bug-leaves",17:"task-adr-0019-resolve-proposed-status",18:"task-board-build-stamp"}
RISK={"c07-o":"risk-security","c07-f4":"risk-security","c03-f4":"risk-compatibility","c11-f2":"risk-destructive"}
ROW={"defect":"The defect is fixed on `main`, proven by a test that fails on the old behavior and passes on the new",
"test":"A test pins the behavior the finding names and fails when that behavior breaks, without asserting implementation details",
"doc":"The statement on `main` is corrected, or the contradiction is resolved by a dated note, in the same pull request as the change that caused it or in a documentation-only one",
"risk":"The fragility is removed, or the owning spec or ADR records with a dated note why the behavior is accepted",
"scope":"The change that rode along is either justified on the item it belonged to or reverted in its own pull request"}
KEYS=("claim:","command:","expected:","observed:","exit:","does NOT prove:")
pos_meta={}
for line in open(MAP).read().splitlines()[1:]:
    p,item,sha,kind,group,*_=line.split("\t"); pos_meta[int(p)]=(int(item),sha,group)
def parent_of(item_no, sha):
    iid=ITEMS[item_no]
    path=subprocess.run(["git","ls-tree","-r","--name-only",sha],capture_output=True,text=True,cwd="/home/arggondev/Projects/ArggonManager").stdout
    f=[l for l in path.splitlines() if l.endswith(f"/{iid}.md")]
    if not f: return None
    body=subprocess.run(["git","show",f"{sha}:{f[0]}"],capture_output=True,text=True,cwd="/home/arggondev/Projects/ArggonManager").stdout
    m=re.search(r"^parent:\s*(\S+)",body,re.M); return m.group(1) if m else None
plan=[]; blocks=[]
for r in sorted(os.listdir(ADJ)):
    if not r.startswith("report-"): continue
    lines=open(os.path.join(ADJ,r),encoding="utf-8").read().splitlines()
    i=0
    while i<len(lines):
        m=re.match(r"^### (c\d{2}-[of]\d*) (\S+) (\S+)$",lines[i])
        if not m: i+=1; continue
        fid,cls,sev=m.groups(); i+=1; fields={}; cur=None
        while i<len(lines) and not lines[i].startswith("### "):
            k=next((k for k in KEYS if lines[i].startswith(k)),None)
            if k: cur=k[:-1]; fields[cur]=[lines[i][len(k):].strip()]
            elif cur: fields[cur].append(lines[i])
            i+=1
        if cls!="confirmed": continue
        pos=int(fid[1:3]); item_no,sha,group=pos_meta[pos]
        claim=" ".join(fields["claim"]).strip()
        slug=re.sub(r"-+","-",re.sub(r"[^a-z0-9]+","-",claim.lower())).strip("-")[:56].rstrip("-")
        stem=f"d4-{fid}-{slug}"
        typ="bug" if sev=="defect" else "task"
        parent=parent_of(item_no,sha) or "methodology-evidence-loop"
        labels="review,d4"+(f",{RISK[fid]}" if fid in RISK else "")
        title=(claim[:150]+("…" if len(claim)>150 else ""))+f" (d4 review finding {fid})"
        ev="\n".join(f"{k}: {' '.join(v).strip()}" if k in("claim","command","expected","exit","does NOT prove") else f"{k}:\n"+"\n".join(v) for k,v in fields.items() if k in KEYS[:-1] or True)
        body=f"""## Context

Found by the independent second-family review of merged diffs (decision d4, `task-multi-model-review-spike`): case {pos:02d}, item `{ITEMS[item_no]}`, group {group}, landing `{sha}`. The reviewer was `opencode-go/deepseek-v4.1-flash`, a flash-tier model; the caveat is recorded on the spike item. Adjudicated by an execution on merged `main` as **confirmed**, severity **{sev}**.

The adjudicator's evidence, verbatim:

```
{ev}
```

## Acceptance

- [ ] {ROW[sev]}
- [ ] The pull request names this item and the d4 finding `{fid}` in its body
"""
        bf=os.path.join(OUT,f"{stem}.md"); open(bf,"w",encoding="utf-8").write(body)
        plan.append({"stem":stem,"type":typ,"title":title,"parent":parent,"labels":labels,"body":bf,"fid":fid,"sev":sev,"item":ITEMS[item_no]})
json.dump(plan,open(os.path.join(OUT,"plan.json"),"w"),indent=1)
from collections import Counter
print("confirmed findings:",len(plan)); print("by type:",dict(Counter(p["type"] for p in plan))); print("by parent:",dict(Counter(p["parent"] for p in plan)))
print("risk labels:",{p["fid"]:p["labels"] for p in plan if "risk-" in p["labels"]})
print("longest stem:",max(len(p["stem"]) for p in plan))
