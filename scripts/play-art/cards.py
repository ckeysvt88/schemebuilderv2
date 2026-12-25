import cv2,numpy as np,glob,os
def runs(m,minlen):
    out=[];s=None
    for i,v in enumerate(list(m)+[False]):
        if v and s is None:s=i
        if not v and s is not None:
            if i-s>=minlen: out.append((s,i))
            s=None
    return out
def cards(path):
    im=cv2.imread(path); f=im.astype(int); mx=f.max(2); mn=f.min(2)
    light=(mn>135)&(mx-mn<45); H,W=light.shape
    k=cv2.morphologyEx(light.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((25,5),np.uint8)).astype(bool)
    # segments per row that are card-width: find rows where long light runs exist
    segs={}
    for y in range(H):
        for a,b in runs(k[y],int(W*.2)):
            if b-a<W*.5: segs.setdefault((round(a/6),),[]).append((y,a,b))
    out=[]
    for ss in segs.values():
        ys=sorted(ss); cur=[ys[0]]
        for r in ys[1:]+[(10**9,0,0)]:
            if r[0]-cur[-1][0]<=3: cur.append(r)
            else:
                h=cur[-1][0]-cur[0][0]+1
                if 18<=h<=62: out.append((int(np.median([c[1] for c in cur])),cur[0][0],int(np.median([c[2]-c[1] for c in cur])),h))
                cur=[r]
    # merge dup buckets
    out.sort(key=lambda r:(r[1],r[0])); res=[]
    for r in out:
        if not any(abs(r[0]-q[0])<14 and abs(r[1]-q[1])<18 for q in res): res.append(r)
    res.sort(key=lambda r:(round(r[1]/40),r[0]))
    return im,res
if __name__=='__main__':
    tot=0
    for f in sorted(glob.glob('grids/*.png')):
        im,b=cards(f); tot+=len(b); xs=sorted({round(x[0]/20)*20 for x in b}); print(os.path.basename(f),im.shape[:2],len(b),xs,sorted({x[2] for x in b}))
    print(tot)
