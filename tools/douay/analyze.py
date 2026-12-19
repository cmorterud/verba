# Which of a dictionary entry's meanings show up in the Douay-Rheims English of the verses where the
# entry's word occurs: aligned.json -> sense-stats.json, cands1.json (entries whose first meaning scores low).
#   python3 analyze.py [workdir]      (default /tmp/douay-work)
import json,re,collections,random,sys,os
W=sys.argv[1] if len(sys.argv)>1 else '/tmp/douay-work'
A=json.load(open(os.path.join(W,'aligned.json')))
STOP=set("a an the of to be is are was were been it its he she they them his her their him one who whom whose which that this these those with by for from on in at or and not no as if so than then there here also any some all each other another into over upon out up off down about after before under between against through do does did have has had having make made may can will shall let you your i me my we us our thou thee thy ye what when where how why very more most much many such only own same too just etc esp usu eg pass act pl sg med medieval late classical christian text w/ w abb something someone anyone anything one's oneself ones be/become become becomes".split())
def stem(w):
    w=w.lower()
    for suf in ("eth","ing","est","ied","ies","ed","es","s","d","ly"):
        if len(w)>len(suf)+3 and w.endswith(suf): w=w[:-len(suf)];break
    return w[:5]
def toks(s):
    s=re.sub(r'\([^)]*\)|\[[^\]]*\]',' ',s)
    return {stem(x) for x in re.findall(r"[a-z]+",s.lower()) if x not in STOP and len(x)>2}
def senses(mean):
    out=[]
    for p in mean.split(';'):
        p=p.strip()
        if p: out.append(p)
    return out
vst=[toks(v['en']) for v in A]
N=len(A)
random.seed(1)
# per entry id: stats
S=collections.defaultdict(lambda:{'h':None,'pos':None,'mean':None,'n':0,'occ':[]})
for i,v in enumerate(A):
    for w,r in v['w']:
        if not r or r['id'] is None: continue
        s=S[r['id']];s['h']=r['h'];s['pos']=r['pos'];s['mean']=r['mean'];s['n']+=1;s['occ'].append(i)
def alt_key(a): return (a['h'],a['mean'])
res=[]
for id_,s in S.items():
    if s['n']<8: continue
    sn=senses(s['mean'])[:8]
    st=[toks(x) for x in sn]
    if not any(st): continue
    row={'id':id_,'h':s['h'],'pos':s['pos'],'n':s['n'],'mean':s['mean'][:160],'senses':[]}
    occ=s['occ'][:400]
    for k,t in enumerate(st):
        if not t: row['senses'].append(None);continue
        hit=sum(1 for i in occ if t&vst[i])/len(occ)
        base=sum(1 for i in occ if t&vst[random.randrange(N)])/len(occ)
        row['senses'].append((round(hit,3),round(base,3)))
    res.append(row)
json.dump(res,open(os.path.join(W,'sense-stats.json'),'w'))
# candidate: first usable sense hit-base low, some later sense strongly better
cands=[]
for r in res:
    ss=r['senses']
    first=next((k for k,x in enumerate(ss) if x),None)
    if first is None: continue
    f=ss[first];lift1=f[0]-f[1]
    best=max(((x[0]-x[1],k) for k,x in enumerate(ss) if x and k>first),default=None)
    r['first']=first;r['lift1']=round(lift1,3)
    if best and best[0]>lift1+0.12 and lift1<0.15:
        r['bestk']=best[1];r['bestlift']=round(best[0],3);cands.append(r)
print(len(res),len(cands))
cands.sort(key=lambda r:-r['n'])
json.dump(cands,open(os.path.join(W,'cands1.json'),'w'),ensure_ascii=False)
# overall agreement: share of entries with lift1>0.1
tot=sum(r['n'] for r in res if 'lift1' in r);good=sum(r['n'] for r in res if r.get('lift1',0)>=0.1)
print('weighted share first sense supported',good/tot, 'entries',len(res))
for r in cands[:40]: print(r['h'],r['n'],r['lift1'],'->',r['bestk'],r['bestlift'],'|',r['mean'][:90])
