import cv2,numpy as np,pickle
from collections import Counter
from ext import R,body,S
from rays import samp,ANG,RR,bestmarkers
def cand(b,m):
    b=b.astype(np.float32); x0,y0=m[0],m[1]
    A,Rr=np.meshgrid(ANG,RR,indexing='ij'); cx,sx=np.cos(A),np.sin(A); X=x0+Rr*cx; Y=y0+Rr*sx
    c=samp(b,X,Y); l=samp(b,X-sx*10,Y+cx*10); r=samp(b,X+sx*10,Y-cx*10)
    lin=np.minimum(np.linalg.norm(c-l,axis=-1),np.linalg.norm(c-r,axis=-1)); ok=lin>32
    out=[]
    for i in range(len(ANG)):
        o=ok[i]
        if o[:6].sum()<3: continue
        # allow multiple stop points: every gap>=3 samples is a possible end
        last=0;gap=0;hit=0;idx=[]
        ends=[]
        for j in range(len(RR)):
            if o[j]:
                if gap>=3: ends.append((last,hit,list(idx)))
                last=j;gap=0;hit+=1;idx.append(j)
            else:
                gap+=1
                if gap>9: break
        ends.append((last,hit,list(idx)))
        for last,hit,idx in ends[-3:]:
            if hit<3: continue
            fr=hit/(last+1)
            if fr<.55: continue
            L=float(RR[last]); cc=c[i][idx[2:]] if len(idx)>4 else c[i][idx]
            out.append((L*fr**2*(.4+.6*min(1,np.mean(lin[i][idx])/80)),float(ANG[i]),L,np.median(cc,0),fr))
    out.sort(key=lambda t:-t[0]); keep=[]
    for q in out:
        if all(min(abs(q[1]-k[1]),2*np.pi-abs(q[1]-k[1]))>np.deg2rad(7) or abs(q[2]-k[2])>30 for k in keep): keep.append(q)
        if len(keep)>=7: break
    ring=[]
    for rad in (20,27):
        a=np.linspace(0,2*np.pi,36,endpoint=False); ring.append(np.median(samp(b,x0+rad*np.cos(a),y0+rad*np.sin(a)),0))
    return [dict(s=float(s),L=L,ex=x0+L*np.cos(a),ey=y0+L*np.sin(a),col=[float(v) for v in col],fr=float(fr)) for s,a,L,col,fr in keep],[r.tolist() for r in ring]
if __name__=='__main__':
    from multiprocessing import Pool
    rows={}
    for r in R:
        if 'name' in r and body(r) is not None: rows.setdefault((r['fm'],r['name']),r)
    def one(k):
        b=body(rows[k]); ms=bestmarkers(b); return k,[(m,)+cand(b,m) for m in ms]
    with Pool(2) as p: out=dict(p.map(one,list(rows),chunksize=20))
    pickle.dump(out,open('rays2.pkl','wb')); print(len(out))
