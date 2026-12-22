#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Looks for verses of bible/en/ that sit beside the wrong Latin: python3 tools/english/check_alignment.py

Learns which English words go with which Latin ones from the verses themselves, then asks of every verse whether
its Latin fits the English of the verse before or after better than its own. Prints the verses to read, as
"<book> <chapter> <verse>:<better neighbor>(own score/its score)". The build's MAP table answers the real ones; what
is left are short verses and lists of names. About half a minute; needs nothing but bible/.
"""
import collections, json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
bs=json.load(open('bible/books.json'))
def st(t,la):
    t=re.sub(r'<[^>]*>',' ',t).lower().replace('æ','e').replace('œ','e').replace('j','i').replace('v','u') if la else t.lower()
    return list(dict.fromkeys(w[:5] for w in re.findall(r"[a-z]+",t) if len(w)>2))
L={};E={}
for b in bs:
    la=json.load(open(f"bible/{b['id']}.json"))['ch'];en=json.load(open(f"bible/en/{b['id']}.json"))
    for c,vs in enumerate(la,1):
        L[b['id'],c]=[(v,t) for v,t in vs]
        E[b['id'],c]=[(int(k.split(':')[1]),x) for k,x in en.items() if k.startswith(f'{c}:')]
co=collections.Counter();cl=collections.Counter();ce=collections.Counter();N=0
SL={};SE={}
for k in L:
    d=dict(E[k])
    for v,t in L[k]:
        SL[k,v]=st(t,1)
    for v,t in E[k]: SE[k,v]=st(t,0)
    for v,t in L[k]:
        if v in d:
            N+=1;a=SL[k,v];e=SE[k,v];cl.update(a);ce.update(e)
            for x in a:
                for y in e: co[x,y]+=1
# how well the Latin words a fit the English words e, not counting what this verse itself taught (skip)
def sim(a,e,skip):
    s=0
    for x in a:
        m=0
        for y in e:
            n=co.get((x,y),0)-skip.get((x,y),0)
            if n>=1: m=max(m,2*n/(cl[x]+ce[y]))
        s+=m
    return s/max(1,len(a))
bad=[]
for k in L:
    ls=L[k];es=E[k]
    # score every latin verse vs own number and neighbours
    ev={v:SE[k,v] for v,_ in es}
    skip=collections.Counter()
    for v,_ in ls:
        if v in ev:
            for x in SL[k,v]:
                for y in ev[v]: skip[x,y]+=1
    for v,t in ls:
        a=SL[k,v]
        if len(a)<3: continue
        sc={d:sim(a,ev[v+d],skip) for d in(-1,0,1) if v+d in ev}
        if 0 not in sc:continue
        bd=max(sc,key=sc.get)
        if bd!=0 and sc[bd]>sc[0]*1.25+.02 or sc[0]<.06: bad.append((k,v,bd,round(sc[0],2),round(sc[bd],2)))
print(len(bad))
g=collections.defaultdict(list)
for k,v,d,a,b in bad: g[k].append((v,d,a,b))
for k,x in g.items(): print(k[0],k[1],' '.join(f'{v}:{d:+d}({a}/{b})' for v,d,a,b in x))
