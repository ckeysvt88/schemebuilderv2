import pickle,json,numpy as np
from scipy.optimize import linear_sum_assignment
from collections import Counter,defaultdict
AL=json.load(open('align.json'))
def label(fm,ms):
    A=AL[fm]; m=np.array([[q[0],q[1]] for q in ms],float); n=len(m)
    dl=[i for i,a in enumerate(A) if a[2]>=60]; rest=[i for i in range(11) if i not in dl]
    order=np.argsort(-m[:,1]); d=sorted(order[:len(dl)],key=lambda i:m[i,0]); out={}
    for i,a in zip(d,sorted(dl,key=lambda i:A[i][1])): out[int(i)]=A[a][0]
    r=[i for i in range(n) if i not in d]
    ax=np.array([500+(A[a][1]-50)*(8 if abs(A[a][1]-50)<22 else 9.6) for a in rest]); ay=np.array([np.interp(A[a][2],[8,15,30,43,52,60],[165,200,262,310,330,362]) for a in rest])
    C=np.abs(m[r][:,None,0]-ax)+1.3*np.abs(m[r][:,None,1]-ay)
    i,j=linear_sum_assignment(C)
    for a,b in zip(i,j): out[int(r[a])]=A[rest[b]][0]
    return out,float(C[i,j].mean()),float(m[d,1].min()) if d else 0
DLRE=lambda l:l.startswith(('DT','NT','REDG','LEDG','RE','LE','RRE','RLE','LRE'))
