import pickle,json,numpy as np,re
from collections import Counter,defaultdict
F=pickle.load(open('final.pkl','rb')); P=json.load(open('plays.json')); AL=json.load(open('align.json'))
def fix(k,drop=(),**kw):
    d=[a for a in F[k] if a[0] not in kw and a[0] not in drop]
    for l,v in kw.items():
        old=next((a for a in F[k] if a[0]==l),None); x,y,t,ex,ey=v if len(v)==5 else (old[1],old[2],*v); d.append([l,x,y,t,ex,ey])
    F[k]=d; assert len(d)==11 and len({a[0] for a in d})==11,(k,len(d))
fix(('3-3-5 Penny','Cover 3 Sky'),REDG=('hook',341,228),MIKE=('hook',659,226))
fix(('3-4 Odd','SS 2 Trap'),FS=(523,192,'deep',765,72),SS=(682,342,'rush',682,425))
fix(('3-4 Odd','Tampa 2'),FS=(392,207,'deep',236,73),SS=(609,207,'deep',765,72),CB1=(170,266,'flat',130,297),CB2=(835,266,'flat',873,293))
fix(('4-3 Under','Cover 3 Hard Flat'),SS=(356,222,'flat',132,271)); fix(('4-3 Under','Cover 3 Sky Wk'),SS=(356,222,'curl',131,245))
fix(('4-4 Split','Zone Blitz'),FS=('hook',500,248))
fix(('Dime 2-3 Odd','Cover 3 Cloud'),SLB=(436,312,'hook',341,228),CB2=(864,266,'flat',873,293))
fix(('Dime 2-3 Odd','Okie Eagle 3'),SLB=(440,314,'curl',131,245),SLCB2=(710,328,'rush',689,427),SLCB=(631,308,'rush',631,427),CB2=(864,266,'flat',873,293))
fix(('Dime 3-2','Okie Eagle 3'),SLB2=(440,314,'curl',131,245))
fix(('Dollar 3-2','Okie Roll 3'),SLB=(440,314,'curl',131,245),SS=(632,311,'rush',632,424),CB2=(866,266,'flat',873,293))
fix(('Dime Rush','Mug Sim Pressure'),SLCB1=(315,362,'rush',430,425))
fix(('Nickel 2-4','Roll Cover 2 Invert'),FS=(440,163,'deep',765,72),SS=(657,326,'hookw',681,259)); fix(('Nickel Over','Roll Cover 2 Invert'),SS=(657,326,'hookw',681,259))
for f in ('Nickel 2-4 Load Dbl Mug','Nickel Load Dbl Mug'): fix((f,'Nickel Sim 2'),FS=(656,323,'flat',873,293))
fix(('5-2 Normal','Smash Blitz'),CB1=(160,306,'deep',236,73),SS=(647,262,'rush',622,425),MIKE=(544,330,'rush',520,425),NT=(502,371,'hookw',681,259))
# Checked by eye, 2026-12-25: this man stands over a teammate's arrow and has none of his own.
BARE=[["4-3 Under", "1 Robber Press", ["SAM"]], ["4-3 Under", "Cover 1 Robber Press", ["SAM"]], ["46 Bear", "46 Mid Blitz", ["SAM", "WILL"]], ["Dime 3-2 Single Mug", "Cover 1 Robber Press", ["SLB"]], ["Dime 3-2 Single Mug", "Dbl Safety Blitz", ["SLB"]], ["Dime Load Weak", "Pinch Blitz", ["SLB1"]], ["Dime Single Mug", "Cover 1 Robber Press", ["SLB"]], ["Dime Single Mug", "Dbl Safety Blitz", ["SLB"]], ["Dollar Sugar 3-2", "Dbl Safety Go", ["SLB2"]], ["Nickel 2-4 Load Dbl Mug", "Blitz Loop 0", ["SLB2"]], ["Nickel 2-4 Load Dbl Mug", "Cover 1 LB Blitz", ["SLB2"]], ["Nickel 2-4 Load Mug", "Cover 2 Man", ["SLB2"]], ["Nickel 2-4 Load Mug", "Nickel Blitz 1", ["SLB2"]], ["Nickel 3-3 Cub", "1 Sam SS Blitz", ["RLE"]], ["Nickel 3-3 Load Dbl Mug", "Blitz Loop 0", ["SLB2"]], ["Nickel 3-3 Load Dbl Mug", "Cover 1 LB Blitz", ["SLB2"]], ["Nickel 3-3 Load Mug", "Cover 2 Man", ["SLB2"]], ["Nickel 3-3 Load Mug", "Nickel Blitz 1", ["SLB2"]], ["Nickel Load Dbl Mug", "Blitz Loop 0", ["SLB2"]], ["Nickel Load Dbl Mug", "Cover 1 LB Blitz", ["SLB2"]], ["Nickel Load Mug", "Cover 2 Man", ["SLB2"]], ["Nickel Load Mug", "Nickel Blitz 1", ["SLB2"]], ["4-3 Even 6-1", "Mike Will Blitz", ["SAM"]], ["Nickel 2-4 Load Mug", "Cover 6 Willie", ["SLB2"]], ["Nickel 3-3 Load Mug", "Cover 6 Willie", ["SLB2"]], ["Nickel Load Mug", "Cover 6 Willie", ["SLB2"]]]
for fm,n,labs in BARE:
    for a in F[(fm,n)]:
        if a[0] in labs: a[3:]=['none',a[1],a[2]]
# Two arrows that crossed or overlapped were read as one end point.
for fm,n,x0,x1 in (('46 Bear','46 Mid Blitz',502,570),('4-3 Even 6-1','Mike Will Blitz',467,495),('Dime 3-2 Single Mug','Dbl Safety Blitz',566,461),('Dime Single Mug','Dbl Safety Blitz',566,461)):
    a=min((a for a in F[(fm,n)] if a[3]=='rush' and a[2]>340),key=lambda a:abs(a[1]-x0)); assert abs(a[1]-x0)<9,(fm,n,a); a[4]=x1
# Read by eye from cfb.fan, 2026-12-25: not in the screenshot set. `ref` lends
# the starting spots; `moved` lists men who start somewhere else.
def hand(fm,n,ref,moved={},**jobs):
    F[(fm,n)]=[[a[0],*moved.get(a[0],a[1:3]),*(('rush',jobs[a[0]],425) if type(jobs[a[0]]) is int else jobs[a[0]])] for a in F[(fm,ref)]]
L3,M3,R3=('deep',155,73),('deep',500,73),('deep',844,73); Q1,Q2,Q3,Q4=('deep',129,73),('deep',379,72),('deep',622,74),('deep',870,73); LH,RH=('deep',236,73),('deep',765,72)
CL,CR,QL,QR,MID=('curl',131,245),('curl',871,242),('qflat',131,245),('qflat',871,242),('hook',500,248); HL,HR,WL,WR=('hook',341,228),('hook',659,225),('hook',320,260),('hook',681,259)
FL,FR,FR2=('flat',130,297),('flat',873,293),('flat',872,271); G='3-3-5 Odd Ghost'; DL=dict(DT1=460,NT=481,DT2=498)
hand(G,'Bear Claw 3','Cover 3 Sky',FS=M3,CB1=L3,SS1=CL,SS2=CR,CB2=R3,WILL=MID,MIKE=615,SAM=540,**DL)
hand(G,'Razor 3','Cover 3 Sky',FS=M3,CB1=L3,SS1=CL,SS2=R3,CB2=824,WILL=MID,MIKE=CR,SAM=547,**DL)
hand(G,'Stinger 3','Cover 3 Sky',FS=M3,CB1=L3,SS1=CL,SS2=569,CB2=R3,WILL=MID,MIKE=CR,SAM=542,**DL)
for n in ('Cover 4 Palms','Cover 4 Quarters'): hand(G,n,'Cover 3 Sky',FS=Q2,CB1=Q1,SS1=QL,SS2=Q3,CB2=Q4,WILL=MID,MIKE=484,SAM=QR,**{**DL,'DT2':542})
hand(G,'Cover 6 Invert','Cover 3 Sky',FS=Q2,CB1=Q1,SS1=QL,SS2=FR,CB2=RH,WILL=MID,MIKE=484,SAM=('hook',712,286),**{**DL,'DT2':542})
W='4-3 Under Wide'; U=dict(REDG=376,DT=452,NT=527,LEDG=605)
hand(W,'2 Invert Hard Flat','Cover 4 Quarters',{'FS':(523,192)},SS=FL,FS=RH,CB1=LH,CB2=FR2,WILL=WL,MIKE=('mid',500,159),SAM=WR,**U)
hand(W,'FS Fires','Cover 4 Quarters',{'SS':(326,312),'FS':(502,163)},SS=380,FS=M3,CB1=L3,CB2=R3,WILL=CL,MIKE=MID,SAM=CR,**{**U,'REDG':475,'DT':500})
hand(W,'Wk Corner Blitz','Cover 4 Quarters',SS=L3,FS=M3,CB1=221,CB2=R3,WILL=CL,MIKE=MID,SAM=CR,**{**U,'REDG':399})
BUZZ=dict(FS=M3,SS=HR,CB1=L3,CB2=R3)
hand('Dime 3-2 Single Mug','Cov 3Buzz Show 1','Cover 2 Man',{'FS':(502,163)},**BUZZ,SLCB1=CL,SLCB2=CR,SLB=HL,RRE=378,NT=440,DT=565,RLE=627)
hand('Dime Normal','Cov 3Buzz Show 1','Cover 2 Man',{'FS':(502,163)},**BUZZ,SLCB1=CL,SLCB2=CR,SLB=HL,RRE=388,NT=481,DT=551,RLE=615)
QTR=dict(FS=Q2,SS=Q3,CB1=Q1,CB2=Q4)
hand('Dime 3-2','Press Quarters','Cover 4 Quarters',**QTR,SLCB1=QL,SLCB2=QR,SLB1=MID,SLB2=570,RRE=428,DT=502,RLE=581)
J='Nickel 3-3 Wide Jack'; JL=dict(RRE=362,NT=450,DT=554,RLE=642)
hand(J,'Cover 4 Zone','Cover 4 Quarters',**QTR,SLCB=QL,SLB1=MID,SLB2=QR,**JL)
hand(J,'Cover 6 Zone','Cover 4 Quarters',FS=Q2,SS=RH,CB1=Q1,CB2=FR,SLCB=CL,SLB1=HL,SLB2=HR,**JL)
hand(J,'Cover 9 Zone','Cover 4 Quarters',FS=LH,SS=Q3,CB1=FL,CB2=Q4,SLCB=WL,SLB1=HR,SLB2=CR,**JL)
hand('Nickel Over','Press Quarters','Cover 4 Quarters',**QTR,SLCB=QL,SLB1=MID,SLB2=QR,RRE=388,NT=481,DT=551,RLE=615)
hand('Nickel Wide','Press Quarters','Cover 4 Quarters',**QTR,SLCB=QL,SLB1=MID,SLB2=QR,**JL)
hand('Nickel Wide','Cov 3Buzz Match Wk','Cover 4 Quarters',**BUZZ,SLCB=CL,SLB1=HL,SLB2=CR,**JL)
T={'deep':'deep','curl':'curl','curlm':'curl','qflat':'quarterFlat','flat':'flat','mid':'middle','hook':'hook','hookw':'hook'}
# One flat color can shift where a line crosses another zone. The shell settles it.
for (fm,n),v in F.items():
    deep=[round(a[4]) for a in v if a[3]=='deep']; q=any(min(abs(x-c) for c in (129,379,622,870))<9 for x in deep); thirds=len(deep)==3 and not q
    side=[a for a in v if a[3] in('curl','curlm','qflat')]
    if thirds:
        for a in side: a[3]='curl'
    elif len(side)==2 and (side[0][3]=='qflat')!=(side[1][3]=='qflat'):
        for a in side: a[3]='curl' if 'Drop' in n else 'qflat'
Z=[];zi={}
def zone(t,x,y):
    k=(T[t],round(x),round(y))
    for i,z in enumerate(Z):
        if z[0]==k[0] and abs(z[1]-k[1])<=5 and abs(z[2]-k[2])<=5: return i
    Z.append(list(k)); return len(Z)-1
for k,v in F.items():
    for a in v:
        if a[3] in T: zi[zone(a[3],a[4],a[5])]=1
forms={}
for fm in AL:
    ks=[k for k in F if k[0]==fm]
    if not ks: continue
    labs=[a[0] for a in AL[fm]]; pos={l:[] for l in labs}
    for k in ks:
        assert sorted(a[0] for a in F[k])==sorted(labs),(k,)
        for a in F[k]: pos[a[0]].append((a[1],a[2]))
    base={l:Counter((round(x/8)*8,round(y/8)*8) for x,y in p).most_common(1)[0][0] for l,p in pos.items()}
    base={l:tuple(int(round(v)) for v in np.median([q for q in pos[l] if abs(q[0]-b[0])<12 and abs(q[1]-b[1])<12],0)) for l,b in base.items()}
    plays={}
    for p in P[fm]:
        if (fm,p['n']) not in F: continue
        A={a[0]:a for a in F[(fm,p['n'])]}; tok=[]
        for l in labs:
            _,x,y,t,ex,ey=A[l]; s={'rush':f'r{round(ex)}','contain':f'c{round(ex)}','spy':'s','none':'m'}.get(t) or f'z{zone(t,ex,ey)}'
            if abs(x-base[l][0])>11 or abs(y-base[l][1])>11: s+=f'@{round(x)},{round(y)}'
            tok.append(s)
        plays[p['n']]=' '.join(tok)
    forms[fm]={'p':[[l,*base[l]] for l in labs],'plays':plays}
print(len(Z),Z)
js="""// Generated play diagrams. One token per defender, in the order of `p`.
//   zN   drop to ZONES[N]      rX  rush, arrow ends at x     cX  contain rush
//   s    spy the quarterback   m   man coverage              @x,y  moved from the usual spot
// Coordinates sit on a 1000-wide field; y grows toward the line of scrimmage.
// Read from the owner's own play-call screenshots by scripts/play-art. Facts
// only (who starts where and what his job is); no source artwork is stored.
// Eighteen plays were read by eye from the same art on cfb.fan.
"""
js+='export const ZONES = '+json.dumps(Z,separators=(',',':'))+';\nexport const DIAGRAMS = {\n'
for fm,d in forms.items():
    js+=json.dumps(fm)+':{p:'+json.dumps(d['p'],separators=(',',':'))+',plays:{\n'+',\n'.join(json.dumps(n)+':'+json.dumps(s) for n,s in d['plays'].items())+'}},\n'
js+='};\n'
open('../../src/data/playDiagrams.js','w').write(js); import gzip
print(len(js),len(gzip.compress(js.encode())),sum(len(d['plays']) for d in forms.values()))
pickle.dump(F,open('final_fixed.pkl','wb'))
# catalog differences
rows=[]
for k,v in F.items():
    c=Counter(a[3] for a in v); s=dict(rush=c['rush']+c['contain'],deep=c['deep'],und=sum(c[t] for t in T if t!='deep'),man=c['none'],spy=c['spy'],cont=c['contain'])
    p=next(q for q in P[k[0]] if q['n']==k[1])
    t=(s['deep']+1==p['deep'] and s['und']-1==p['und'] and c['mid']==1 and all(s[x]==p[x] for x in('rush','man','spy','cont')))
    if any(s[x]!=p[x] for x in s): rows.append(dict(formation=k[0],play=k[1],tampaConvention=t,stored={x:p[x] for x in s},art=s))
json.dump(rows,open('catalog_diff.json','w'),indent=0); print('diffs',len(rows),'tampa',sum(r['tampaConvention'] for r in rows))
