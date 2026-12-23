#!/usr/bin/env python3
"""Aggregate the d4 review answers into one numbered finding list with stable ids (<case>-o, <case>-fN)."""
import os,re,sys
D="/tmp/opencode/arggon-stage4/d4"; M="/tmp/opencode/arggon-stage4/d4-map.tsv"
meta={}
for line in open(M).read().splitlines()[1:]:
    p,item,sha,kind,group,db,df,cb=line.split("\t"); meta[int(p)]=(int(item),sha,kind,group)
out=["| case | item | group | landing sha | reviewer verdict | objection | findings | seconds |","|---|---|---|---|---|---|---|---|"]
findings=[]; tot={}
for p in sorted(meta):
    a=f"{D}/case-{p:02d}/answer.md"
    if not os.path.exists(a): continue
    t=open(a).read(); m=re.search(r"<!-- rc=(\d+) secs=(\d+) -->",t); rc,secs=m.group(1),m.group(2)
    body=t[m.end():].strip()
    v=re.search(r"verdict:\s*(approve|request-changes)",body); verdict=v.group(1) if v else "UNPARSED"
    ob=re.search(r"objection:\s*(.*?)(?:\nfindings:|\Z)",body,re.S); objection=" ".join(ob.group(1).split()) if ob else ""
    fl=re.search(r"findings:\s*(.*)\Z",body,re.S); flist=[]
    if fl:
        for ln in fl.group(1).splitlines():
            ln=ln.strip()
            if re.match(r"^\d+[\.\)]\s",ln): flist.append(ln)
    item,sha,kind,group=meta[p]
    out.append(f"| {p:02d} | {item} | {group} | {sha} | {verdict} | {len(objection.split())} words | {len(flist)} | {secs} |")
    findings.append(f"## case {p:02d} (item {item}, group {group}, landing {sha}) verdict {verdict}\n")
    findings.append(f"- **c{p:02d}-o** (objection) {objection}\n")
    for k,f in enumerate(flist,1): findings.append(f"- **c{p:02d}-f{k}** {f}\n")
    findings.append("")
    tot[group]=tot.get(group,0)+[0,1][verdict=="approve"]
print("\n".join(out)); print()
open("/tmp/opencode/arggon-stage4/d4-findings.md","w").write("# d4 findings (aggregated)\n\n"+"\n".join(findings))
print("agreed(approve) per group so far:",tot)
