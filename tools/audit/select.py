# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
# Picks the entries the Douay-Rheims check should read (score.py's audit-stats.json -> audit-picks.json):
#  A  the shown English is not in the verses but a later meaning is (a wrong first meaning)
#  B  no meaning is clearly in the verses (a Vulgate sense may be missing: aestimo "think", James 1:7)
# Entries already read in the first Douay pass (cands1.json) are left out, and so are words with no content
# word in the shown English (his, not, all ...).   python3 select.py [workdir] [min-uses]
import json,sys,os,re
sys.path.insert(0,os.path.dirname(__file__))
W=sys.argv[1] if len(sys.argv)>1 else '/tmp/douay-work'
MIN=int(sys.argv[2]) if len(sys.argv)>2 else 8
import importlib.util
spec=importlib.util.spec_from_file_location('score_stub',os.path.join(os.path.dirname(__file__),'score.py'))
src=open(os.path.join(os.path.dirname(__file__),'score.py')).read().split("def senses")[0]
ns={};exec(src.split("forms=json.load")[0]+src[src.index("IRR="):],ns)
toks=ns['toks']
r=json.load(open(os.path.join(W,'audit-stats.json')))
done=set(x['id'] for x in json.load(open(os.path.join(W,'cands1.json'))))
out=[]
for x in r:
    if x['pos'] not in('N','V','ADJ','ADV','VPAR') or x['n']<MIN or x['id'] in done: continue
    if not any(toks(e) for e in x['shown'][:2]): continue
    if x['shown_lift']>=0.10: continue
    bl=x['best_lift']
    kind='A' if (bl is not None and bl>=x['shown_lift']+0.15) else 'B'
    x['kind']=kind;out.append(x)
out.sort(key=lambda x:-x['n'])
json.dump(out,open(os.path.join(W,'audit-picks.json'),'w'),ensure_ascii=False)
for k in 'AB': L=[x for x in out if x['kind']==k];print(k,len(L),sum(x['n'] for x in L))
print(len(out))
