import cv2,json,numpy as np,sys
from scipy.ndimage import map_coordinates
R=json.load(open('rows.json'));IM={}
S=1000
def body(r):
    im=IM.setdefault(r['file'],cv2.imread(f"grids/{r['file']}.png"))
    y0=r['y']+r['h']; y1=min(im.shape[0],r['y']+r['pitch']-1)
    c=im[y0:y1,r['x']:r['x']+r['w']]
    if c.shape[0]<.36*c.shape[1]: return None
    return cv2.resize(c,(S,int(round(S*c.shape[0]/c.shape[1]))),interpolation=cv2.INTER_CUBIC)
def markers(b,thr=205):
    mn=b.min(2); m=(mn>thr).astype(np.uint8); H=b.shape[0]
    m[int(.375*S):,:190]=0; m[:int(.012*S)]=0; m[int(.42*S):]=0
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,l,s,c=cv2.connectedComponentsWithStats(m); out=[]
    for i in range(1,n):
        x,y,w,h,a=s[i]
        if a<18: continue
        L=np.hypot(w,h)
        if L<30: out.append((float(x+w/2),float(y+h/2),int(a),0))
        else:
            ys,xs=np.where(l==i); P=np.stack([xs,ys],1).astype(float); q=P-P.mean(0); u=np.linalg.svd(q,full_matrices=False)[2][0]; t=q@u
            e=[P[t<t.min()+9].mean(0),P[t>t.max()-9].mean(0)]
            # marker end = fatter end, centre end = surrounded by grey fill
            def ring(p):
                a=np.linspace(0,2*np.pi,24,endpoint=False); v=[mn[int(np.clip(p[1]+14*np.sin(k),0,H-1)),int(np.clip(p[0]+14*np.cos(k),0,S-1))] for k in a]; return np.median(v)
            r0,r1=ring(e[0]),ring(e[1]); k=0 if r0<r1 else 1
            out.append((float(e[k][0]),float(e[k][1]),int(a),1))
    return out
if __name__=='__main__':
    from collections import Counter
    C=Counter(); bad={}
    for r in R:
        if 'name' not in r: continue
        b=body(r)
        if b is None: C['cut']+=1; bad.setdefault('CUT',[]).append((r['fm'],r['name'],r.get('dup'))); continue
        k=len(markers(b)); C[k]+=1
        if k!=11: bad.setdefault(r['fm'],[]).append((r['name'],k))
    print(dict(C)); print(bad.get('CUT'));print({k:len(v) for k,v in sorted(bad.items(),key=lambda t:-len(t[1]))[:25]})
