import cv2,json,numpy as np,sys,pickle
from collections import defaultdict,Counter
from scipy.ndimage import map_coordinates
from ext import R,body,markers,S
ANG=np.deg2rad(np.arange(0,360,1.5)); RR=np.arange(8,440,3.0)
def samp(b,x,y): return np.stack([map_coordinates(b[...,k],[y,x],order=1,mode='constant',cval=0) for k in range(3)],-1)
def rays(b,m,others):
    b=b.astype(np.float32); x0,y0=m[0],m[1]
    A,Rr=np.meshgrid(ANG,RR,indexing='ij'); cx,sx=np.cos(A),np.sin(A)
    X=x0+Rr*cx; Y=y0+Rr*sx
    c=samp(b,X,Y); l=samp(b,X-sx*11,Y+cx*11); r=samp(b,X+sx*11,Y-cx*11)
    dl=np.linalg.norm(c-l,axis=-1); dr=np.linalg.norm(c-r,axis=-1); lin=np.minimum(dl,dr)
    ok=lin>38
    best=None
    for i in range(len(ANG)):
        o=ok[i]
        if o[:6].sum()<3: continue
        # colour reference from early samples
        ref=np.median(c[i][:8][o[:8]],axis=0) if o[:8].sum()>=2 else None
        last=0;gap=0;hit=0;cols=[]
        for j in range(len(RR)):
            if o[j]: last=j;gap=0;hit+=1;cols.append(c[i,j])
            else:
                gap+=1
                if gap>7: break
        L=RR[last]
        if hit<4: continue
        frac=hit/(last+1); sc=L*frac**2*(.3+.7*min(1,np.mean(lin[i][:last+1])/90))
        if best is None or sc>best[0]: best=(sc,float(ANG[i]),float(L),np.median(np.array(cols)[2:] if len(cols)>4 else np.array(cols),axis=0),frac,float(np.std(np.array(cols),axis=0).mean()))
    if not best: return None
    sc,a,L,col,fr,sd=best
    return dict(len=L,ex=x0+L*np.cos(a),ey=y0+L*np.sin(a),col=[float(v) for v in col],fr=fr,sd=sd)
def bestmarkers(b):
    best=None
    for t in (205,215,225,235,195,185):
        m=markers(b,t)
        if len(m)==11: return m
        if best is None or abs(len(m)-11)<abs(len(best)-11): best=m
    return best
if __name__=='__main__':
    from multiprocessing import Pool
    rows={}
    for r in R:
        if 'name' in r and body(r) is not None: rows.setdefault((r['fm'],r['name']),r)
    print('usable',len(rows))
    def one(k):
        b=body(rows[k]); ms=bestmarkers(b); return k,[(m,rays(b,m,ms)) for m in ms]
    with Pool(2) as p: out=dict(p.map(one,list(rows),chunksize=20))
    pickle.dump(out,open('rays.pkl','wb')); print(Counter(len(v) for v in out.values()).most_common(8))
