# Splits the Douay-Rheims text (Project Gutenberg #8300) into verses: dr.txt -> dr.json.
#   python3 parse_dr.py [dr.txt] [dr.json]
import re,json,sys
SRC=sys.argv[1] if len(sys.argv)>1 else '/tmp/douay-work/dr.txt'
DST=sys.argv[2] if len(sys.argv)>2 else '/tmp/douay-work/dr.json'
t=open(SRC,encoding='utf8').read().split('\n')
heads=[(i,m.group(1),int(m.group(2))) for i,l in enumerate(t) if (m:=re.match(r'^([A-Za-z0-9 ]+?) Chapter (\d+)$',l))]
books=[]  # ordered unique
for i,b,c in heads:
    if not books or books[-1]!=b: books.append(b)
out={}
for k,(i,b,c) in enumerate(heads):
    end=heads[k+1][0] if k+1<len(heads) else len(t)
    if k+1==len(heads):
        for j in range(i,len(t)):
            if 'End of the Project Gutenberg' in t[j] or 'END OF THIS PROJECT' in t[j]: end=j;break
    txt='\n'.join(t[i+1:end])
    parts=re.split(r'\n(\d+):(\d+)\. ',"\n"+txt)
    d={}
    for p in range(1,len(parts),3):
        v=int(parts[p+1]);d[v]=re.sub(r'\s+',' ',parts[p+2]).strip()
    out.setdefault(b,{})[c]=d
json.dump({'order':books,'b':out},open(DST,'w'))
print(len(books),books)
print(sum(len(v) for b in out.values() for v in b.values()))
