import pickle,json,numpy as np,colorsys
from collections import Counter,defaultdict
from scipy.optimize import linear_sum_assignment
O=pickle.load(open('rays2.pkl','rb')); P=json.load(open('plays.json'))
def hsv(c): h,s,v=colorsys.rgb_to_hsv(c[2]/255,c[1]/255,c[0]/255); return h*360,s,v
def kind(m,q):
    h,s,v=hsv(q['col']); x,y=q['ex'],q['ey']
    if y>395 and y>m[1]+18:
        if (h<30 or h>335) and s>.4: return 'rush'
        if 250<h<=335 and s>.3: return 'contain'
        return None
    if 210<=h<=252 and s>.4 and y<90: return 'deep'
    side=x<200 or x>800
    if 165<=h<=207 and s>.1 and side and 268<y<322: return 'flat'
    if 252<h<335 and s>.1 and side and 226<y<262: return 'curl' if s>.55 else 'curlm' if s>.24 else 'qflat'
    if 48<=h<=115 and s>.045 and 200<x<800:
        if 140<y<182: return 'mid'
        if 212<y<300: return 'hook'
    if v>.72 and s<.09 and 200<x<800 and 212<y<300: return 'hookw'
    return None
LAT=None
def lattice():
    import os
    global LAT
    if LAT is None: LAT=json.load(open('lat.json')) if os.path.exists('lat.json') else {}
    return LAT
GRP=dict(curl='c',curlm='c',qflat='c',flat='f',mid='m',hook='h',hookw='h',deep='d')
def bonus(k,x,y):
    L=lattice().get(GRP[k]);
    if not L: return 0
    d=min(np.hypot(x-a,(y-b)*1.4) for a,b,_ in L); return .35*np.exp(-(d/12)**2)
from lab import label,DLRE
def solve(v,fm):
    LB=label(fm,[q[0] for q in v])[0]
    n=len(v); C=[]
    for m,cs,ring in v:
        L=[]
        for q in cs:
            k=kind(m,q)
            if k in GRP and lattice() and min(np.hypot(q['ex']-a,q['ey']-b) for a,b,_ in lattice()[GRP[k]])>(20 if k!='deep' else 26): k=None
            if k: L.append((k,q['ex'],q['ey'],q['s'],q['fr'],q['L']))
        C.append(L)
    ends=[]  # zone columns
    for i,L in enumerate(C):
        for c in sorted(L,key=lambda c:-bonus(c[0],c[1],c[2]) if c[0] in GRP else 0):
            if c[0] in('rush','contain'): continue
            for e in ends:
                if GRP[e[2]]==GRP[c[0]] and abs(e[0]-c[1])<(70 if c[0]=='deep' else 90) and abs(e[1]-c[2])<45: break
            else: ends.append([c[1],c[2],c[0]])
    Z=len(ends); W=np.zeros((n,Z+2*n)); pick={}
    for i,L in enumerate(C):
        for c in L:
            w=1+.004*min(c[5],200)*c[4]+.002*c[3]
            if c[0] in('rush','contain'):
                j=Z+i; 
                if v[i][0][1]>340: w+=.25
            else: j=min((np.hypot(e[0]-c[1],e[1]-c[2]),jj) for jj,e in enumerate(ends) if GRP[e[2]]==GRP[c[0]])[1]; w+=bonus(c[0],c[1],c[2])
            if w>W[i,j]: W[i,j]=w; pick[(i,j)]=c
        W[i,Z+n+i]=.35
    r,cx=linear_sum_assignment(-W); res=[]
    used=[]
    for i,j in zip(r,cx):
        m,_,ring=v[i]; c=pick.get((i,j)) if W[i,j]>.36 else None
        if c: res.append([m[0],m[1],c[0],c[1],c[2]]); used.append((c[1],c[2]))
        else: res.append([m[0],m[1],'none',m[0],m[1]])
    for i,a in enumerate(res):
        if a[2]!='none': continue
        rc=np.array(v[i][2][0]); h,s,val=hsv(rc)
        if 20<=h<=42 and s>.45 and val>.24: a[2]='spy';continue
        def free(k,pred): return not any(pred(b) for b in res if b is not a)
        x,y=a[0],a[1]
        if False: a[2]='rush';a[4]=424;continue
        if 160<=h<=205 and s>.09 and (x<240 or x>760) and free('flat',lambda b:b[2]=='flat' and abs(b[3]-x)<120): a[2]='flat';a[3]=130 if x<500 else 872;a[4]=292
        elif 255<h<330 and s>.13 and (x<240 or x>760) and free('c',lambda b:b[2] in('curl','curlm','qflat') and abs(b[3]-x)<120): a[2]='curl' if s>.4 else 'qflat';a[3]=130 if x<500 else 872;a[4]=245
        elif 48<=h<=90 and s>.08 and val>.35 and free('h',lambda b:b[2] in('hook','mid','hookw') and np.hypot(b[3]-x,b[4]-y)<75): a[2]='hook'
    return res
def summ(res):
    c=Counter(r[2] for r in res)
    return dict(rush=c['rush']+c['contain'],cont=c['contain'],deep=c['deep'],und=sum(c[k] for k in('curl','curlm','qflat','flat','mid','hook','hookw')),spy=c['spy'],man=c['none'])
KEYS=('rush','deep','und','man','spy','cont')
if __name__=='__main__':
    ok=0;bad=Counter();ex=defaultdict(list);out={}
    for (fm,n),v in O.items():
        p=next(q for q in P[fm] if q['n']==n); res=solve(v,fm); out[(fm,n)]=res; s=summ(res)
        d=tuple(s[k]-p[k] for k in KEYS)
        if not any(d) and len(v)==11: ok+=1
        else: bad[d]+=1; ex[d].append(fm+' · '+n)
    pickle.dump(out,open('sol.pkl','wb'))
    import sys
    if 'lat' in sys.argv:
        from sklearn.cluster import DBSCAN
        E=defaultdict(list)
        for k,res in out.items():
            p=next(q for q in P[k[0]] if q['n']==k[1]); t=summ(res)
            if all(t[x]==p[x] for x in KEYS):
                for a in res:
                    if a[2] in GRP: E[GRP[a[2]]].append((a[3],a[4]))
        lat={}
        for g,e in E.items():
            e=np.array(e); l=DBSCAN(eps=5,min_samples=max(6,len(e)//150)).fit_predict(e); lat[g]=[[float(v) for v in np.median(e[l==i],0)]+[int((l==i).sum())] for i in range(l.max()+1)]
            print(g,[[round(x) for x in q] for q in lat[g]])
        json.dump(lat,open('lat.json','w'))
    print('exact',ok,'of',len(O),KEYS)
    for d,c in bad.most_common(32): print(c,d,ex[d][:5])
