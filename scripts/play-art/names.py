import json,re,glob,os,cv2,numpy as np,subprocess,difflib,sys
from concurrent.futures import ThreadPoolExecutor
from cards import cards
P=json.load(open('plays.json'))
M={'25_overwide':'2-5 Over Wide','34_Bear':'3-4 Bear','34_Even':'3-4 Even','34_Grizzly':'3-4 Grizzly','34_Odd':'3-4 Odd','34_Under':'3-4 Under','34_over':'3-4 Over','34_overED':'3-4 Over Ed','34_tite':'3-4 Tite','34_tite5tech':'3-4 Tite 5 Tech','34_under4tech':'3-4 Under 4 Tech','335_3high':'3-3-5 3 High','335_3high_odd':'3-3-5 3 High Odd','335_3high_over':'3-3-5 3 High Over','335_3high_penny':'3-3-5 3 High Penny','335_mint':'3-3-5 Mint','335_oddghost':'3-3-5 Odd Ghost','335_overflex':'3-3-5 Over Flex','335_penny':'3-3-5 Penny','335_split':'3-3-5 Split','335_stack':'3-3-5 Stack','425_3high':'4-2-5 3 High','425_even':'4-2-5 Even','425_overG':'4-2-5 Over G','425_under':'4-2-5 Under','43_Even61':'4-3 Even 6-1','43_Over':'4-3 Over','43_odd':'4-3 Odd','43_oversolid':'4-3 Over Solid','43_overwalk':'4-3 Over Walk','43_overwide':'4-3 Over Wide','43_titeleo':'4-3 Tite Leo','43_under':'4-3 Under','43_underwide':'4-3 Under Wide','44_split':'4-4 Split','46_Bear':'46 Bear','52_normal':'5-2 Normal','dime_236':'Dime 2-3-6','dime_23_odd':'Dime 2-3 Odd','dime_32':'Dime 3-2','dime_32_singlemug':'Dime 3-2 Single Mug','dime_loadweak':'Dime Load Weak','dime_normal':'Dime Normal','dime_rush':'Dime Rush','dime_singlemug':'Dime Single Mug','dollar_32':'Dollar 3-2','dollar_sugar32':'Dollar Sugar 3-2','goaline_53':'Goal Line 5-3','goalline_62':'Goal Line 6-2','nickel_24':'Nickel 2-4','nickel_24_dblmug':'Nickel 2-4 Dbl Mug','nickel_24_load':'Nickel 2-4 Load','nickel_24_load_dblmug':'Nickel 2-4 Load Dbl Mug','nickel_24_load_mug':'Nickel 2-4 Load Mug','nickel_24_singlemug':'Nickel 2-4 Single Mug','nickel_33_cub':'Nickel 3-3 Cub','nickel_33_dblmug':'Nickel 3-3 Dbl Mug','nickel_33_load_dblmug':'Nickel 3-3 Load Dbl Mug','nickel_33_load_mug':'Nickel 3-3 Load Mug','nickel_33_mint':'Nickel 3-3 Mint','nickel_33_overjack':'Nickel 3-3 Over Jack','nickel_33_singlemug':'Nickel 3-3 Single Mug','nickel_33_stack':'Nickel 3-3 Stack','nickel_33_widejack':'Nickel 3-3 Wide Jack','nickel_dblmug':'Nickel Double Mug','nickel_load':'Nickel Load','nickel_load_dblmug':'Nickel Load Dbl Mug','nickel_load_mug':'Nickel Load Mug','nickel_over':'Nickel Over','nickel_single_mug':'Nickel Single Mug','nickel_wide':'Nickel Wide'}
os.makedirs('ocr',exist_ok=True)
def ocr(a):
    f,i,crop=a; p=f'ocr/{f}_{i}.png'
    g=cv2.cvtColor(crop,cv2.COLOR_BGR2GRAY); g=cv2.resize(g,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC); g=cv2.copyMakeBorder(g,20,20,20,20,cv2.BORDER_CONSTANT,value=230)
    _,g=cv2.threshold(g,95,255,cv2.THRESH_BINARY); cv2.imwrite(p,g)
    return subprocess.run(['tesseract',p,'-','--psm','7'],capture_output=True,text=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.strip()
norm=lambda s:re.sub(r'[^A-Z0-9]','',s.upper()).replace('O','0').replace('I','1').replace('L','1').replace('S','5').replace('B','8')
rows=[]
for path in sorted(glob.glob('grids/*.png')):
    f=os.path.basename(path)[:-4]; base=f if f in M else re.sub(r'_\d$','',f); fm=M.get(base)
    if not fm: print('NO MAP',f); continue
    if fm not in P: print('NO PLAYS',fm); continue
    im,b=cards(path)
    ys=sorted({c[1] for c in b}); pitch=int(np.median([y2-y1 for y1,y2 in zip(ys,ys[1:]) if y2-y1>60])) if len(ys)>1 else 199
    for i,(x,y,w,h) in enumerate(b): rows.append(dict(file=f,fm=fm,i=i,x=x,y=y,w=w,h=h,pitch=pitch,H=im.shape[0],crop=im[max(0,y+3):y+h-2,x+int(w*.03):x+int(w*.93)]))
with ThreadPoolExecutor(3) as ex: txt=list(ex.map(ocr,[(r['file'],r['i'],r['crop']) for r in rows]))
for r,t in zip(rows,txt): r.pop('crop'); r['ocr']=t
byf={}
for r in rows: byf.setdefault(r['fm'],[]).append(r)
un=0;missing=0
for fm,rs in byf.items():
    names=[p['n'] for p in P[fm]]; 
    sc=[]
    for a,r in enumerate(rs):
        for n in names: sc.append((difflib.SequenceMatcher(None,norm(r['ocr']),norm(n)).ratio(),a,n))
    sc.sort(key=lambda t:-t[0]); ua=set();un_=set()
    for s,a,n in sc:
        if a in ua: continue
        r=rs[a]
        if n in un_:
            if s>.97: r['name']=n;r['score']=s;r['dup']=1;ua.add(a)
            continue
        if s<.72: break
        r['name']=n;r['score']=s;ua.add(a);un_.add(n)
    miss=[n for n in names if n not in un_]; left=[r['ocr'] for r in rs if 'name' not in r]
    missing+=len(miss)
    if miss or left: print(fm,'| missing',miss,'| unmatched cards',left)
json.dump(rows,open('rows.json','w')); print('cards',len(rows),'matched plays',sum(1 for r in rows if 'name' in r and 'dup' not in r),'missing plays',missing)
