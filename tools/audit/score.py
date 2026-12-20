# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
# Which dictionary entries' SHOWN English (what the popup prints first for the form, e.g. "he/she/it may think",
# "saying", "the contractor (as the subject)") is not found in the Douay-Rheims English of the verses where the
# entry is read?  audit-forms.json + audit-verses.json (extract.js) -> audit-stats.json
#   python3 score.py [workdir] [reviewed.json]
import json,re,collections,random,sys,os
W=sys.argv[1] if len(sys.argv)>1 else '/tmp/douay-work'
forms=json.load(open(os.path.join(W,'audit-forms.json')))
verses=json.load(open(os.path.join(W,'audit-verses.json')))
IRR=dict(x.split('=') for x in "said=say,spoke=speak,spoken=speak,gave=give,given=give,came=come,went=go,gone=go,took=take,taken=take,saw=see,seen=see,knew=know,known=know,made=make,brought=bring,built=build,bore=bear,born=bear,borne=bear,fell=fall,fallen=fall,ate=eat,eaten=eat,drank=drink,drunk=drink,stood=stand,sat=sit,rose=rise,risen=rise,arose=rise,arisen=rise,wrote=write,written=write,found=find,heard=hear,held=hold,left=leave,lay=lie,lain=lie,led=lead,sent=send,slew=slay,slain=slay,sought=seek,thought=think,told=tell,understood=understand,began=begin,begun=begin,did=do,done=do,kept=keep,paid=pay,ran=run,sold=sell,taught=teach,wept=weep,bound=bind,chose=choose,chosen=choose,forgot=forget,forgotten=forget,fled=flee,fought=fight,hid=hide,hidden=hide,struck=strike,swore=swear,sworn=swear,wore=wear,woke=wake,awoke=wake,shook=shake,sung=sing,sang=sing,smote=smite,smitten=smite,begot=beget,begotten=beget,bred=breed,fed=feed,lost=lose,bought=buy,caught=catch,dug=dig,drew=draw,drawn=draw,flew=fly,grew=grow,grown=grow,hung=hang,laid=lay,meant=mean,met=meet,rent=rend,rode=ride,ridden=ride,shot=shoot,slept=sleep,spent=spend,stole=steal,stolen=steal,stuck=stick,swept=sweep,threw=throw,thrown=throw,wove=weave,wept=weep,wrought=work,children=child,men=man,women=woman,feet=foot,people=people".split(','))
STOP=set("a an the of to be is are was were been being it its he she they them his her their him one who whom whose which that this these those with by for from on in at or and not no as if so than then there here also any some all each other another into over upon out up off down about after before under between against through do does did have has had having make may can will shall let you your i me my we us our thou thee thy ye what when where how why very more most much many such only own same too just etc esp usu eg pass act pl sg med medieval late classical christian text w abb something someone anyone anything oneself ones become becomes would might could should must subject object having been being".split())
def stem(w):
    w=IRR.get(w,w)
    for suf in ("eth","ing","est","ied","ies","ed","es","s","d","ly","er"):
        if len(w)>len(suf)+3 and w.endswith(suf): w=w[:-len(suf)];break
    return w[:5]
def toks(s):
    s=re.sub(r'\([^)]*\)|\[[^\]]*\]',' ',s)
    return {stem(x) for x in re.findall(r"[a-z]+",s.lower()) if x not in STOP and len(x)>2}
def senses(mean): return [p.strip() for p in mean.split(';') if p.strip()]
vst=[toks(v['en']) for v in verses]; N=len(verses)
random.seed(2)
S={}
for vi,v in enumerate(verses):
    seen=set()
    for w,fi in v['w']:
        if fi<0: continue
        r=forms[fi];s=S.setdefault(r['id'],{'h':r['h'],'pos':r['pos'],'mean':r['mean'],'n':0,'occ':[],'eng':collections.Counter()})
        s['n']+=1;s['eng'][r['english']]+=1
        s['occ'].append((vi,fi))
res=[]
SKIP={'PREP','CONJ','PRON','INTERJ','PACK','NUM'}
for id_,s in S.items():
    if s['pos'] in SKIP or s['n']<int(os.environ.get('MINN','3')): continue
    occ=s['occ'][:400]
    row={'id':id_,'h':s['h'],'pos':s['pos'],'n':s['n'],'mean':s['mean'][:200],'shown':[e for e,_ in s['eng'].most_common(4)]}
    # shown English: hit when any content word of what the popup prints is in the verse's English
    hit=base=0
    for vi,fi in occ:
        t=toks(forms[fi]['english'])
        if t&vst[vi]: hit+=1
        if t&vst[random.randrange(N)]: base+=1
    row['shown_hit']=round(hit/len(occ),3);row['shown_base']=round(base/len(occ),3);row['shown_lift']=round((hit-base)/len(occ),3)
    sl=[]
    for sn in senses(s['mean'])[:8]:
        t=toks(sn)
        if not t: sl.append(None);continue
        h=sum(1 for vi,_ in occ if t&vst[vi])/len(occ);b=sum(1 for _ in occ if t&vst[random.randrange(N)])/len(occ)
        sl.append(round(h-b,3))
    row['sense_lift']=sl
    ok=[(x,k) for k,x in enumerate(sl) if x is not None]
    row['best']=max(ok)[1] if ok else None
    row['best_lift']=max(ok)[0] if ok else None
    res.append(row)
json.dump(res,open(os.path.join(W,'audit-stats.json'),'w'),ensure_ascii=False)
tot=sum(r['n'] for r in res);good=sum(r['n'] for r in res if r['shown_lift']>=0.1)
print('entries',len(res),'uses',tot,'shown English supported (lift>=0.1), weighted:',round(good/tot,3))
