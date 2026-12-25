import cv2,pickle,json,numpy as np,colorsys
from collections import Counter,defaultdict
from ext import R,body
import solve as SV
from lab import label
P=json.load(open('plays.json')); O=pickle.load(open('rays2.pkl','rb')); LAT=json.load(open('lat.json'))
SV_DL=SV.DLRE
SV.DLRE=lambda l:False
rows={}
for r in R:
    if 'name' in r and body(r) is not None: rows.setdefault((r['fm'],r['name']),r)
AL=json.load(open('align.json'))
def patch(b,x,y,rx=8,ry=5): 
    q=b[max(0,int(y-ry)):int(y+ry),max(0,int(x-rx)):int(x+rx)]; return np.median(q.reshape(-1,3),0) if q.size else np.array([40,40,40])
def fill(b,x,y,dx,dy):
    pts=[(x+a*dx,y+c*dy) for a,c in ((-1,-.7),(1,-.7),(-1,.7),(1,.7),(-1.5,0),(1.5,0),(0,-1),(0,1))]
    pts=[p for p in pts if 6<p[0]<994]
    return [SV.hsv(patch(b,*p)) for p in pts]
def zones(b):
    Z=[]
    for x,y,_ in LAT['d']:
        f=fill(b,x,y,60,18); n=sum(215<h<250 and s>.5 and v>.3 for h,s,v in f)
        if n>=len(f)*.75: Z.append(('deep',x,y))
    # deep lattices overlap (half/third/quarter); keep only when used to flag unowned below
    for x,y in ((131,294),(873,294)):
        f=fill(b,x,y,45,18); n=sum(165<h<205 and s>.12 and v>.3 for h,s,v in f)
        if n>=len(f)*.7: Z.append(('flat',x,y))
    for x,y in ((131,244),(871,244)):
        f=fill(b,x,y,45,16); n=sum(255<h<330 and s>.1 and v>.28 for h,s,v in f)
        if n>=len(f)*.7:
            ss=np.median([s for h,s,v in f]); Z.append(('curl' if ss>.42 else 'curlm' if ss>.27 else 'qflat',x,y))
    return Z
# usual pre-snap spots per label
POS=defaultdict(list)
for (fm,n),v in O.items():
    if len(v)!=11: continue
    L=label(fm,[q[0] for q in v])[0]
    for i,l in L.items(): POS[(fm,l)].append(v[i][0][:2])
MED={k:np.median(v,0) for k,v in POS.items()}
out={};ok=0;bad=Counter();ex=defaultdict(list);review=[]
for k,v in O.items():
    fm,n=k; b=body(rows[k]); v=list(v)
    if len(v)>11:  # drop the marker furthest from every usual spot
        while len(v)>11:
            d=[min(np.hypot(*(np.array(q[0][:2])-m)) for (f,l),m in MED.items() if f==fm) for q in v]; v.pop(int(np.argmax(d)))
    miss=[]
    if len(v)<11:
        A=[a[0] for a in AL[fm]]; m=np.array([q[0][:2] for q in v]); C=np.array([[np.hypot(*(p-MED[(fm,l)])) for l in A] for p in m]); i,j=SV.linear_sum_assignment(C)
        for l in set(range(11))-set(j): 
            p=MED[(fm,A[l])]; v.append(((float(p[0]),float(p[1]),0,2),[],[[40,40,40]]*2)); miss.append(len(v)-1)
    res=SV.solve(v,fm); LB=label(fm,[q[0] for q in v])[0]
    # rush hidden behind another arrow
    for i,a in enumerate(res):
        if a[2]=='none' and a[1]>345:
            red=0
            for yy in range(int(a[1])+10,int(a[1])+44,3):
                for xx in range(-14,15,3):
                    h,s,vv=SV.hsv(patch(b,a[0]+xx,yy,2,2)); red+=(h<20 or h>340) and s>.5 and vv>.4
            if red>=7: a[2]='rush'; a[4]=424
    for t,x,y in zones(b):
        if t=='deep': continue
        G=SV.GRP
        if any(a[2] in G and G[a[2]]==G[t] and abs(a[3]-x)<90 and abs(a[4]-y)<45 for a in res): continue
        fr=[i for i,a in enumerate(res) if a[2]=='none' and (a[0]<500)==(x<500)]
        if fr:
            i=min(fr,key=lambda i:(i not in miss,np.hypot(res[i][0]-x,res[i][1]-y))); res[i][2]=t;res[i][3]=x;res[i][4]=y
    HK=[(500,248,'hook'),(319,260,'hookw'),(681,259,'hookw'),(341,228,'hook'),(659,226,'hook'),(712,286,'hook'),(293,286,'hook'),(500,159,'mid')]
    for x,y,t in HK:
        if any(a[2] in('hook','hookw','mid') and abs(a[3]-x)<90 and abs(a[4]-y)<48 for a in res): continue
        fl=fill(b,x,y,44,16); g=sum((48<=h<=115 or s<.09) and v>.36 for h,s,v in fl)
        if g<len(fl)*.8: continue
        if t!='mid' and np.median([s for h,s,v in fl])<.06: t='hookw'
        elif t=='hookw': t='hook'
        fr=[i for i,a in enumerate(res) if a[2]=='none' and a[1]<350 and abs(a[0]-x)<330]
        if fr:
            i=min(fr,key=lambda i:(i not in miss,np.hypot(res[i][0]-x,res[i][1]-y))); res[i][2]=t;res[i][3]=x;res[i][4]=y
    CLS={'t':(155,500,844),'h':(236,765),'q':(129,379,622,870)}
    own=[a[3] for a in res if a[2]=='deep']; cl=Counter(c for x in own for c,l in CLS.items() if min(abs(x-q) for q in l)<14 and c!='t' or (c=='t' and min(abs(x-q) for q in l)<14))
    for c,_ in cl.most_common():
        for x in CLS[c]:
            if any(abs(x-o)<(190 if c=='h' else 150) for o in own): continue
            fl=fill(b,x,73,60,18)
            if sum(215<h<250 and s>.5 and v>.3 for h,s,v in fl)<len(fl)*.75: continue
            fr=[i for i,a in enumerate(res) if a[2]=='none' and a[1]<330]
            if fr:
                i=min(fr,key=lambda i:(i not in miss,abs(res[i][0]-x))); res[i][2]='deep';res[i][3]=x;res[i][4]=73;own.append(x)
    for a in res:   # snap ends
        g=SV.GRP.get(a[2])
        if g:
            q=min(LAT[g],key=lambda q:np.hypot(q[0]-a[3],q[1]-a[4]))
            if np.hypot(q[0]-a[3],q[1]-a[4])<40: a[3],a[4]=q[0],q[1]
    out[k]=[[LB[i]]+list(a) for i,a in enumerate(res)]
    p=next(q for q in P[fm] if q['n']==n); s=SV.summ(res); d=tuple(s[x]-p[x] for x in SV.KEYS)
    if not any(d): ok+=1
    else: bad[d]+=1; ex[d].append(fm+' · '+n)
pickle.dump(out,open('sol.pkl','wb')) if False else pickle.dump(out,open('final.pkl','wb'))
pickle.dump({k:[a[1:] for a in v] for k,v in out.items()},open('sol.pkl','wb'))
json.dump({str(d):e for d,e in ex.items()},open('diff.json','w'))
sus=[]
for k,v in out.items():
    c=Counter(a[3] for a in v); p=next(q for q in P[k[0]] if q['n']==k[1])
    zonal=c['deep'] and sum(c[t] for t in('curl','curlm','qflat','flat'))>=1
    if zonal and c['none'] and 'Willie' not in k[1] and 'Sammie' not in k[1]: sus.append(k)
    if p['man']==0 and c['none']>0 and k not in sus and 'Willie' not in k[1]and 'Sammie' not in k[1]: sus.append(k)
json.dump(sus,open('sus.json','w')); print('suspicious',len(sus),sus)
print('exact',ok,'of',len(O))
for d,c in bad.most_common(40): print(c,d,ex[d][:6])
