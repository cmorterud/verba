#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
"""Word-by-word disagreements between the two scans of the Leonine Summa, for Thomas's text only.

compare_copies.py diffs the two OCRs as text blocks, which pairs words badly where a page has
notes, margins or a second column. This places every word of Thomas's text (the reader's scan
maps, summa/scan/aquinas-st/*.json) on the second copy's page instead: for each page pair in
crosscheck-copy2.json, an affine map from one scan to the other is fitted on words printed once on
both pages (outliers dropped), and the second copy's words that overlap the mapped box are its
reading there. Writes every word whose two readings differ (letters only) with both boxes.

usage: python3 tools/aquinas/copy2_words.py out.json   (after summa.py build and
       bulk.py fetch ocr/aquinas-st ocr/aquinas-st-copy2)
The review of these places is described in ocr/aquinas-st/copy2-review-rest.md.
"""
import json, re, os, collections, sys
import numpy as np
from multiprocessing import Pool
ROOT=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
WORD=re.compile(r"[^\W\d_]+")
d=json.load(open(f'{ROOT}/ocr/aquinas-st/crosscheck-copy2.json'))
pairs=[(a,b) for v in d['volumes'] for a,b,_ in v['pairs']]
# thomas keys per leaf
thomas=collections.defaultdict(dict)
idx=json.load(open(f'{ROOT}/summa/index.json'))
for p in idx['parts']:
    for q,*_ in p['qs']:
        dd=json.load(open(f"{ROOT}/summa/{p['id']}/{q}.json"))
        sm=json.load(open(f"{ROOT}/summa/scan/aquinas-st/{p['id']}-{q}.json"))['words']
        secs=[]
        if 'intro' in dd: secs.append(('i',dd['intro']))
        for a in dd['arts']:
            for k,t in a['secs']: secs.append((f"a{a['n']}.{k}",t))
        for k,t in secs:
            for w,e in zip(WORD.findall(t),sm.get(k,[])):
                thomas[e[0]].setdefault((e[1],e[2]),[]).append(w)
def words(path):
    p=json.load(open(path)); out=[]
    for ln in p['lines']:
        for w in ln['words']: out.append((w[0],w[1],w[2],w[3],w[4]))
    return out,p['size']
norm=lambda s: re.sub(r"[^\w]","",s).lower()
def fit(A,B):
    ca=collections.Counter(norm(w[0]) for w in A); cb=collections.Counter(norm(w[0]) for w in B)
    ba={norm(w[0]):w for w in B if cb[norm(w[0])]==1}
    P=[];Q=[]
    for w in A:
        n=norm(w[0])
        if len(n)>=4 and ca[n]==1 and n in ba:
            b=ba[n]; P.append(((w[1]+w[3])/2,(w[2]+w[4])/2)); Q.append(((b[1]+b[3])/2,(b[2]+b[4])/2))
    if len(P)<8: return None
    P=np.array(P);Q=np.array(Q)
    X=np.c_[P,np.ones(len(P))]
    keep=np.ones(len(P),bool)
    for _ in range(4):
        M,*_=np.linalg.lstsq(X[keep],Q[keep],rcond=None)
        r=np.linalg.norm(X@M-Q,axis=1)
        thr=max(15,np.median(r[keep])*3)
        keep=r<thr
        if keep.sum()<8: return None
    return M, int(keep.sum())
def run(pair):
    a,b=pair
    pa=f'{ROOT}/ocr/aquinas-st/{a:04d}.json'; pb=f'{ROOT}/ocr/aquinas-st-copy2/{b:04d}.json'
    if a not in thomas or not os.path.exists(pa) or not os.path.exists(pb): return []
    A,_=words(pa); B,_=words(pb)
    f=fit(A,B)
    if not f: return [('nofit',a,b)]
    M,n=f
    Bc=np.array([((w[1]+w[3])/2,(w[2]+w[4])/2) for w in B]) if B else np.zeros((0,2))
    scale=np.sqrt(abs(np.linalg.det(M[:2,:2])))
    out=[]
    for w in A:
        key=(w[1],w[2])
        if key not in thomas[a]: continue
        c=np.array([(w[1]+w[3])/2,(w[2]+w[4])/2,1])@M
        # B words overlapping transformed A box horizontally on same line
        x0,y0=np.array([w[1],w[2],1])@M; x1,y1=np.array([w[3],w[4],1])@M
        h=y1-y0
        cand=[j for j,bw in enumerate(B) if abs((bw[2]+bw[4])/2-c[1])<h*0.6 and bw[3]>x0+3 and bw[1]<x1-3]
        cand.sort(key=lambda j:B[j][1])
        bt=' '.join(B[j][0] for j in cand)
        if norm(bt)==norm(w[0]): continue
        out.append(dict(leaf=a,bbox=list(w[1:5]),ocr=w[0],site=thomas[a][key],second=bt,leaf_b=b,
                        bbox_b=[list(map(int,B[j][1:5])) for j in cand], tb=[round(float(v)) for v in (x0,y0,x1,y1)]))
    return out
if __name__=='__main__':
    with Pool(4) as pool: res=pool.map(run,pairs,chunksize=20)
    allr=[r for rr in res for r in rr]
    nofit=[r for r in allr if isinstance(r,tuple)]
    D=[r for r in allr if isinstance(r,dict)]
    print('pairs',len(pairs),'nofit',len(nofit),'diffs',len(D))
    print('thomas leaves',len(thomas), 'paired thomas leaves', len({a for a,b in pairs if a in thomas}))
    json.dump(D,open(sys.argv[1],'w'),ensure_ascii=False)
