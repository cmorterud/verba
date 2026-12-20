# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
# Turns the merged Haiku + Sonnet answers into tools/corrections.json entries (reorder = move the supported
# meaning to the front; add = put a Douay-Rheims word first), and writes the lists for the report.
#   python3 apply.py MERGED.json DATA.json SKIP.txt ADD.json      (see tools/audit/README.md)
import json,sys
merged=json.load(open(sys.argv[1]));data=json.load(open(sys.argv[2]))['e']
skip=set(open(sys.argv[3]).read().split())          # entry ids not to apply (left for Cody)
adds=json.load(open(sys.argv[4]))                   # {id: "gloss to put first"} for entries no meaning fits
corr=json.load(open('tools/corrections.json'))
have={(c['match']['stem'],c['match']['pos'],c['match'].get('mean_starts','')) for c in corr['corrections']}
def entry(i): return data[int(i)]
def hits(st,pos,start): return [e for e in data if e[0][0]==st and e[1]==pos and e[4].startswith(start)]
new=[];log=[]
for r in merged:
    it=r['it'];i=it['id'];s=r['s']
    if i in skip: continue
    if int(i)>=len(data): continue
    e=entry(i);stem,pos,mean=e[0][0],e[1],e[4]
    parts=[p.strip() for p in mean.split(';') if p.strip()]
    if r['cat']=='reorder_agree':
        k=s['pick']-1
        if k>=len(parts) or parts[k][:1] in '[(' : continue
        newparts=[parts[k]]+parts[:k]+parts[k+1:]
        why=f"Douay-Rheims audit (Dec 2026): the Vulgate verses ({it['uses']} uses) read '{parts[k][:60]}'; the popup showed '{it['shown'][0]}'. Moved to the front, no new text. Haiku first read, Sonnet second read."
    elif r['cat']=='missing_agree' and i in adds:
        newparts=[adds[i]]+parts
        why=f"Douay-Rheims audit (Dec 2026): in the Vulgate verses ({it['uses']} uses) the Douay-Rheims renders this word '{adds[i]}', which none of Whitaker's meanings has; put first. Haiku first read, Sonnet second read."
    else: continue
    start=mean[:40]
    n=len(hits(stem,pos,start))
    if n!=1:
        # lengthen until unique
        for L in range(41,len(mean)+1,10):
            start=mean[:L]
            if len(hits(stem,pos,start))==1: break
        n=len(hits(stem,pos,start))
    if n!=1 and len({e2[4] for e2 in hits(stem,pos,start)})==1 and n>1: n=1   # twins with the same meaning get the same fix
    if n!=1: log.append(('ambiguous',i,it['h']));continue
    key=(stem,pos,start)
    if key in {(x['match']['stem'],x['match']['pos'],x['match']['mean_starts']) for x in new}: continue   # a twin already covered by the first
    new.append({'match':{'stem':stem,'pos':pos,'mean_starts':start},'set':{'mean':'; '.join(newparts)+';'},'why':why});log.append(('ok',i,it['h'],it['uses']))
corr['corrections']+=new
json.dump(corr,open('tools/corrections.json','w'),indent=2,ensure_ascii=False);open('tools/corrections.json','a').write('\n')
print(len(new),'applied');print([l for l in log if l[0]!='ok'])
json.dump([l[1] for l in log if l[0]=='ok'],open('applied-ids.json','w'))
