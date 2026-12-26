import { leverageSVG, zoneLeverageSVG, leverageText, DEFAULT_LEVERAGE, leverageAxes, hasCoverageLeverage } from '../../engine/leverageVisual.js';
import '../leverage.css';
import { callAssignments } from '../../data/authoredPlayArt.js';
import { summarizeResponsibilities, safetyPresentation } from '../../engine/defensiveSetup.js';
import { isRush, selectedContainIds, stuntRoutes, assessRushCompatibility } from './front.js';
import { applyMacroToFormation } from './transfer.js';
import { buildMacroComparison } from './comparison.js';
import { dropNames, dropTargets, layoutCoverageZones } from './zoneLayout.js';
import { PLAY_ART_FORMATIONS, FORMATION_FAMILIES, familyOf, formationDepth, shiftLinebacker } from './catalog.js';
import { buildBugReportUrl } from './feedback.js';
import { readPlayArtStorage, writePlayArtStorage } from './storage.js';

export function mountPlayArt(root, { initialFormation, onResponsibilities, library = null, onStart = () => {} } = {}) {
const formations=PLAY_ART_FORMATIONS;
let formation='Nickel Over',players=formations[formation];
const options={standardRush:['Rush','rush'],rush:['Blitz','rush'],contain:['QB contain','contain'],spy:['QB spy','spy'],hook:['Hook Curl','under'],vertical:['Vertical hook','under'],middle:['Middle Read','under'],seam:['Seam Flat','under'],rec3:['3 Rec Hook','under'],bluff:['Bluff Blitz','under'],curl:['Curl flat','under'],hard:['Hard flat','under'],cloud:['Cloud flat','under'],soft:['Soft squat','under'],third:['Deep third','deep'],half:['Deep half','deep'],quarter:['Deep quarter','deep'],man:['Man · label only','man'],blank:['Choose assignment','blank']};
// Position menus transcribed from the user's AceMadden reference screenshots.
// These are macro overrides. A stock play can carry an assignment absent from its override menu.
const positionMenus={
 cb:[['third_outside','Outside Third'],['quarter','Inside Quarter'],['cloud','Cloud Flat'],['hard','Hard Flat'],['curl','Curl Flat'],['half','Deep Half'],['rush','Blitz'],['soft','Soft Squat']],
 slot:[['half','Deep Half'],['seam','Seam Flat'],['vertical','Vertical Hook'],['hard','Hard Flat'],['curl','Curl Flat'],['rush','Blitz'],['spy','QB Spy'],['hook','Hook Curl']],
 s:[['middle','Middle Read'],['hook','Hook Curl'],['curl','Curl Flat'],['half','Deep Half'],['rush','Blitz'],['third_middle','Inside Third'],['third_outside','Outside Third'],['quarter','Inside Quarter']],
 outsideLB:[['seam','Seam Flat'],['vertical','Vertical Hook'],['hard','Hard Flat'],['curl','Curl Flat'],['half','Deep Half'],['rush','Blitz'],['spy','QB Spy'],['hook','Hook Curl']],
 insideLB:[['hook','Hook Curl'],['hard','Hard Flat'],['curl','Curl Flat'],['middle','Middle Read'],['third_middle','Middle Third'],['rush','Blitz'],['spy','QB Spy'],['rec3','3 Rec Hook']],
 edge:[['standardRush','Rush'],['vertical','Vertical Hook'],['hook','Hook Curl'],['hard','Hard Flat'],['curl','Curl Flat'],['soft','Soft Squat'],['rush','Blitz'],['spy','QB Spy'],['rec3','3 Rec Hook']],
 dl:[['standardRush','Rush'],['hook:left','Hook Curl Left'],['hook:right','Hook Curl Right'],['curl:left','Curl Left'],['curl:right','Curl Right'],['bluff','Bluff Blitz'],['rush','Blitz'],['spy','QB Spy'],['rec3','3 Rec Hook']]
};
const menuGroup=p=>p[3]==='lb'?(/^(MIKE|SLB)/.test(p[0])?'insideLB':'outsideLB'):p[3];
// Menu names: AceMadden CFB27. Paths: schematic stunt concepts, not animation timing.
const stuntMenu=[['none','None'],...['left','right'].flatMap(side=>[['exit','Exit 2 Man'],['tex','Tex 2 Man'],['tom','Tom 2 Man'],['pirate','Pirate 3 Man'],['tempe','Tempe 4 Man']].map(([key,label])=>[side+'_'+key,side[0].toUpperCase()+side.slice(1)+' '+label])),['elpaso','El Paso 4 Man'],['texas','Texas 4 Man']];
const stuntNotes={exit:'The end goes inside first; the tackle loops outside.',tex:'The tackle goes first; the end loops inside.',tom:'One tackle goes first; the other crosses behind him.',pirate:'Two linemen go inside; the opposite tackle loops behind them.',tempe:'An inside loop on one side and an outside loop on the other.',elpaso:'Both ends go inside; both tackles loop outside.',texas:'Both tackles go first; both ends loop inside.'};
const names={sky:'Cover 3 Sky',two:'Tampa 2',quarters:'Cover 4 Quarters',cover3:'Cover 3',blank:'Custom'};
const formationCalls={'Nickel Over':['sky','two','quarters'],'4-3 Over Wide':['sky','two','quarters'],'3-4 Over':['sky','quarters'],'3-3-5 Stack':['cover3']};
for(const name of Object.keys(formations))formationCalls[name]=[...(formationCalls[name]||[]),'blank'];
const formationMenu=()=>Object.keys(formations).filter(n=>familyOf(n)===familyOf(formation)).map(n=>[n,n.replace(familyOf(n)+' ','')]);
const dropKinds={flats:'hard flat, cloud flat or soft squat',curls:'curl flat, seam flat or quarter flat',hooks:'hook'};
const zoneMenu=[['default','Default'],...Array.from({length:7},(_,i)=>[String(i*5),i*5+' yards'])];
const jobColor=job=>({hard:'flat',cloud:'flat',soft:'flat',curl:'curl',hook:'hook',vertical:'vertical',middle:'vertical',rec3:'hook',seam:'seam',quarterflat:'seam',bluff:'hook'}[job]||options[job][1]);
const explanations={standardRush:'Rush straight ahead from the defensive line. Stunts and point of attack can change the rush lane.',rush:'Rush toward the quarterback. Showing pressure is a separate setting.',contain:'Keep the outside rush lane. Contain is counted as a rusher, not an extra defender.',spy:'Watch the quarterback. You are giving up a rusher or coverage defender for this job.',hook:'Work in an inside underneath passing lane.',vertical:'Work the inside vertical lane.',middle:'Protect the middle seam from the underneath coverage.',curl:'Work outside underneath, between the short flat and deeper sideline routes.',hard:'Attack the short outside throw. Space opens behind this defender.',cloud:'Cover the outside underneath window. Short throws can open in front of you.',soft:'Read the outside receiver from the flat. Route releases affect what you carry.',third:'Protect one of the three deep areas you select.',half:'Protect the selected deep half.',quarter:'Protect the selected quarter of the deep field.',man:'Man coverage noted. Choose the receiver in game; no matchup is assumed here.'};
Object.assign(explanations,{hook:'Work the inside underneath lane. In a matching call, take the receiver entering the #3 responsibility after releases exchange.',vertical:'Work the inside vertical lane. In a matching call, the #3 pickup follows the release distribution, not a fixed pre-snap receiver.',middle:'Cover 2 middle-read responsibility: protect the middle seam from underneath. This is separate from the #3 match rules of Hook Curl, Vertical Hook and 3 Rec Hook.',seam:'Carry the outside seam, then work toward the flat as routes develop.',rec3:'Read and take the receiver entering the #3 responsibility first, then work the hook area when that match responsibility clears. The original #3 can become another defender’s pickup after the releases exchange.',bluff:'Show an initial rush, then drop back underneath.'});
const clone=x=>JSON.parse(JSON.stringify(x));
// Coverage locations are call responsibilities, not inferred from a player's starting x.
// Example assignments transcribed from CFB Labs' referenced play art. Other formations start blank.
options.quarterflat=['Quarter Flat','under'];
explanations.quarterflat='Match the outside underneath routes, with the deep quarter behind you.';
function underneathArea(p,call,job){
 // Keep the position's interior lane when reapplying an interior zone.
 // Explicit DL Left/Right selections are handled separately by the editor.
 if(['hook','vertical'].includes(job)){
  const responsibility=callAssignments[formation]?.[call]?.[p[0]];
  if(responsibility&&['hook','vertical','middle'].includes(responsibility[0]))return responsibility[1];
  return p[1]===50?'middle':p[1]<50?'left':'right';
 }
 if(['middle','rec3'].includes(job))return 'middle';
 return p[1]<50?'left':'right';
}
function preset(key,sourceFormation=formation){
 const a={};
 formations[sourceFormation].forEach(([id,x,y,group])=>{
  const [job,area]=(key==='blank'?[y>=63&&['dl','edge'].includes(group)?'standardRush':'blank',x<50?'left':'right']:callAssignments[sourceFormation]?.[key]?.[id])||[['dl','edge'].includes(group)?'standardRush':'rush',x<50?'left':'right'];
  a[id]={job,area,shade:'default'};
 });
 return{formation:sourceFormation,template:key,a,stunt:'none',front:{technique:'default',attack:'default',contain:'none'},zones:{flats:'default',curls:'default',hooks:'default',shading:'default'},team:{cbDepth:'default',sDepth:'default',cbWidth:'default',sWidth:'default',lbShift:'default',show:'none'},view:'assignments'};
}

// A macro started from a real play keeps that play as its Before picture, so
// only the user's own edits count as changes or transfer to another front.
function baselineOf(s){const base=preset(s.template,s.formation);if(s.base)base.a=clone(s.base);return base;}
const titleOf=s=>s.play||names[s.template];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const menu=(values,value)=>values.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join('');
function assignmentLabel(a){if(a.job==='man')return 'Man · receiver set in game';if(['third','half','quarter'].includes(a.job))return options[a.job][0]+' · '+a.area;return options[a.job][0];}
function validState(s){
 if(s?.zones&&s.zones.shading===undefined)s.zones.shading='default';
 if(s?.team&&s.team.lbShift===undefined)s.team.lbShift='default';
 if(!s||!Object.hasOwn(formations,s.formation)||!formationCalls[s.formation].includes(s.template)||!s.a)return false;
 if(!formations[s.formation].every(([id])=>{const a=s.a[id];return a&&Object.hasOwn(options,a.job)&&['left','middle','right','innerRight'].includes(a.area)&&['default','inside','outside'].includes(a.shade);}))return false;
 if(s.base&&(typeof s.play!=='string'||s.play.length>60||!formations[s.formation].every(([id])=>Object.hasOwn(options,s.base[id]?.job??'')&&['left','middle','right','innerRight'].includes(s.base[id].area)))){delete s.base;delete s.play;}
 const allowed={zones:{shading:['default','inside','outside','underneath','overtop'],flats:zoneMenu.map(v=>v[0]),curls:zoneMenu.map(v=>v[0]),hooks:zoneMenu.map(v=>v[0])},front:{technique:['default','pinch','right','left','spread'],attack:['default','outside','left','right','inside'],contain:['none','left','right','both']},team:{cbDepth:['default','press','3','5','7','9','12','20'],sDepth:['default','5','9','12','16','25','32'],cbWidth:['default','inside','outside'],sWidth:['default','pinch','spread','wide'],lbShift:['default','left','right','pinch','spread'],show:['none','lb','secondary','both']}};
 return Object.entries(allowed).every(([group,fields])=>s[group]&&Object.entries(fields).every(([key,values])=>values.includes(s[group][key])))&&stuntMenu.some(([key])=>key===s.stunt)&&['assignments','alignment'].includes(s.view);
}
function createApp(app,index){
const persisted=readPlayArtStorage(validState);
let teamLeverage={...DEFAULT_LEVERAGE,choice:'none',visible:false};
const currentLeverage=()=>({...teamLeverage,choice:state.zones.shading==='default'?'none':state.zones.shading,visible:teamLeverage.visible&&state.zones.shading!=='default'});
if(persisted.current){formation=persisted.current.formation;players=formations[formation];}
if(initialFormation&&Object.hasOwn(formations,initialFormation)){formation=initialFormation;players=formations[formation];}

const layout=app.dataset.layout;let state=persisted.drafts[formation]?.template==='blank'?clone(persisted.drafts[formation]):preset('blank'),selected=players[0][0],open=false,comparing=false,comparisonMode='after',showChanges=false,keyboardMode=false,tab='players',step=0,saved=persisted.saved,history=[];let width=450;const uid='nm'+index;
app.innerHTML='<header class="nm-header app-page-header"><div class="nm-brand">Scheme Builders</div><h1>Play Builder</h1></header><main class="nm-main"><div class="nm-pickers"><label>Family<select class="nm-family">'+menu(FORMATION_FAMILIES.map(n=>[n,n]),familyOf(formation))+'</select></label><label class="nm-formation-picker">Formation<select class="nm-formation-select">'+menu(formationMenu(),formation)+'</select></label></div><div class="nm-start-slot"></div>'+(layout==='guided'?'<div class="nm-steps" aria-label="Builder steps"><button type="button" data-step="0" aria-pressed="true">1 · Assign</button><button type="button" data-step="1" aria-pressed="false">2 · Align</button><button type="button" data-step="2" aria-pressed="false">3 · Review</button></div>':'')+'<div class="nm-compare" role="group" aria-label="Before and after macro"><button type="button" data-compare="before" aria-pressed="false">Before</button><button type="button" data-compare="after" aria-pressed="true">After</button><button type="button" data-action="reset">Reset</button></div><div class="nm-restore" role="status" hidden><span>Started fresh.</span><button type="button" data-action="restore">Bring back my last edits</button></div><div class="nm-comparison-summary"><div class="nm-compare-status" aria-live="polite"></div><label class="nm-show-changes" hidden><input type="checkbox"> Show changes</label></div><div class="nm-field-feedback nm-sub" role="status" hidden></div><div class="nm-hint">'+(layout==='board'?'Select a player below, or tap a marker on the field.':'Tap a defender to change his job.')+'</div><div class="nm-field-wrap"><div class="nm-field"><svg role="img" aria-label="Nickel Over custom defensive assignments"></svg><div class="nm-markers"></div></div></div><div class="nm-change-legend" hidden><span><i class="nm-change-ring"></i>Changed</span><span><i class="nm-change-ghost"></i>Before</span></div><details class="nm-setup-check"><summary>Setup &amp; responsibilities</summary><p class="nm-setup-summary"></p><p class="nm-setup-caution"></p></details><div class="nm-custom-note">Coverage areas, not fixed stopping points. Numbered drops show your set depth.</div><button type="button" class="nm-responsibilities" data-action="responsibilities">Match Responsibilities</button><div class="nm-art-tools"><details class="nm-art-key"><summary>Play-art key</summary><div class="nm-legend"><span><i class="nm-swatch"></i>Deep zone</span><span><i class="nm-swatch" style="background:var(--nm-flat)"></i>Hard / cloud / soft squat</span><span><i class="nm-swatch" style="background:var(--nm-curl)"></i>Curl flat</span><span><i class="nm-swatch" style="background:var(--nm-hook)"></i>Hook / 3 Rec hook</span><span><i class="nm-swatch" style="background:var(--nm-vertical)"></i>Read / vertical hook</span><span><i class="nm-swatch" style="background:var(--nm-seam)"></i>Seam / quarter flat</span><span><i class="nm-swatch" style="background:var(--nm-rush)"></i>Rush</span><span><i class="nm-swatch" style="background:var(--nm-contain)"></i>Contain</span><span><i class="nm-swatch" style="background:var(--nm-spy);height:8px;border-radius:50%"></i>QB spy</span><span><i class="nm-swatch" style="background:none;height:12px;width:12px;border:1px dashed var(--nm-man);border-radius:50%"></i>Man · label only</span></div></details><div class="nm-toggle-row"><label><span class="nm-sr">Diagram</span><select class="nm-view" aria-label="Diagram">'+menu([['assignments','Assignments'],['alignment','Pre-snap']],'assignments')+'</select></label></div></div>'+(layout==='board'?'<div class="nm-tabbar"><button type="button" data-tab="players" aria-pressed="true">Players</button><button type="button" data-tab="team" aria-pressed="false">Alignment</button></div>':'')+'<div class="nm-roster"'+(layout==='field'?' hidden':'')+'></div><div class="nm-editor" role="dialog" aria-modal="false" hidden></div><details class="nm-zone"><summary>Zone drops &amp; shading</summary><div class="nm-details-body"><div class="nm-zone-grid"><label>Coverage shading<select aria-label="Coverage shading" data-zone="shading"><option value="default">None</option><option value="inside">Inside</option><option value="outside">Outside</option><option value="underneath">Underneath</option><option value="overtop">Overtop</option></select></label>'+['flats','curls','hooks'].map(k=>'<div class="nm-drop"><label><span><i class="nm-drop-dot" style="background:var(--nm-'+({flats:'flat',curls:'curl',hooks:'hook'}[k])+')"></i>'+dropNames[k]+'</span><select data-zone="'+k+'" aria-describedby="'+uid+'-drop-'+k+'">'+menu(zoneMenu,'default')+'</select></label><p class="nm-drop-who" id="'+uid+'-drop-'+k+'" data-drop-who="'+k+'"></p></div>').join('')+'</div><div class="nm-drop-note" role="status" hidden></div><p class="nm-sub">Numeric drops keep their set depth. Underneath / Overtop slightly shifts default-depth LB Hook Curl zones. Show leverage reveals the directional tradeoff for any shading selection.</p></div></details><details class="nm-front"><summary>Defensive line</summary><div class="nm-details-body"><label>Stunt<select data-stunt>'+menu(stuntMenu,'none')+'</select></label><p class="nm-stunt-note nm-sub" aria-live="polite"></p><div class="nm-grid"><label>Technique<select data-front="technique">'+menu([['default','Default'],['pinch','Pinch'],['right','Right'],['left','Left'],['spread','Spread']],'default')+'</select></label><label>Point of attack<select data-front="attack">'+menu([['default','Default'],['outside','Outside'],['left','Left'],['right','Right'],['inside','Inside']],'default')+'</select></label><label class="nm-wide">QB contain<select data-front="contain">'+menu([['none','Off'],['left','Left edge'],['right','Right edge'],['both','Both edges']],'none')+'</select></label></div><p class="nm-front-message nm-sub" aria-live="polite"></p><details><summary>About stunt arrows</summary><p class="nm-sub">Arrows illustrate rush lanes, not timing or guaranteed pressure. Check the exact path in game before saving a competitive setup.</p></details></div></details><details class="nm-team"><summary>Player alignment &amp; show blitz</summary><div class="nm-details-body"><div class="nm-grid"><label>Outside CB depth<select data-team="cbDepth">'+menu([['default','Formation default'],['press','Press'],['3','3 yards'],['5','5 yards'],['7','7 yards'],['9','9 yards'],['12','12 yards'],['20','20 yards']],'default')+'</select></label><label>Safety depth<select data-team="sDepth">'+menu([['default','Formation default'],['5','5 yards'],['9','9 yards'],['12','12 yards'],['16','16 yards'],['25','25 yards'],['32','32 yards']],'default')+'</select></label><label>Outside CB width<select data-team="cbWidth">'+menu([['default','Default'],['inside','Tight'],['outside','Wide']],'default')+'</select></label><label>Safety width<select data-team="sWidth">'+menu([['default','Default'],['pinch','Pinch'],['spread','Spread'],['wide','Wide']],'default')+'</select></label><label>Linebacker shift<select data-team="lbShift">'+menu([['default','Default'],['left','Left'],['right','Right'],['pinch','Pinch'],['spread','Spread']],'default')+'</select></label><label>Show blitz<select data-team="show">'+menu([['none','Off'],['lb','Linebackers'],['secondary','Secondary'],['both','Linebackers + secondary']],'none')+'</select></label></div><p class="nm-sub">Depth moves the starting alignment. Secondary Show Blitz sets safeties to 6 yards; corners stay put. Linebacker and line rushes point straight ahead unless adjusted; secondary blitzes angle toward the QB.</p></div></details><div class="nm-review" hidden></div>'+(layout==='guided'?'<div class="nm-step-footer"><button type="button" data-action="back">Back</button><button type="button" data-action="next" class="nm-primary">Next · Alignment</button></div>':'')+'<div class="nm-save-row"><label>Macro name (20 characters max)<input type="text" class="nm-name" maxlength="20" value="'+esc(formation.slice(0,20))+'"></label><button type="button" class="nm-primary" data-action="save">Save macro</button></div><div class="nm-status" aria-live="polite"></div><div class="nm-footer-actions"><details class="nm-saved"><summary>Saved macros <span class="nm-saved-count">(0)</span></summary><div class="nm-details-body nm-saved-list"><div class="nm-empty">Saved macros stay on this device.</div></div></details><a class="nm-report" href="mailto:help@schemebuilders.com" aria-label="Report a Play Builder bug by email">Report a bug</a></div><div class="nm-storage-notice" role="status" hidden></div></main>';
const popup=app.querySelector('.nm-editor');popup.id=uid+'-popup';popup.setAttribute('aria-labelledby',uid+'-popup-title');app.append(popup);
const markers=app.querySelector('.nm-markers');
function buildMarkers(){markers.innerHTML='';players.forEach(([id,,,group,desc])=>{const b=document.createElement('button');b.type='button';b.className='nm-player';b.dataset.player=id;b.dataset.group=group;b.innerHTML='<span class="nm-glyph" aria-hidden="true"></span><span class="nm-player-label">'+id+'</span>';b.setAttribute('aria-label',id+' · '+desc+' · edit assignment');b.setAttribute('aria-pressed','false');b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',uid+'-popup');b.setAttribute('aria-expanded','false');b.addEventListener('click',()=>{selected=id;open=true;tab='players';if(layout==='guided')step=0;refresh();revealField();if(keyboardMode)popup.querySelector('[data-job]').focus();});markers.append(b);});}
buildMarkers();
function snapshot(){history.push(clone(state));if(history.length>30)history.shift();}
function mutate(fn){snapshot();comparing=false;comparisonMode='after';fn();refresh();persist();app.querySelector('.nm-status').textContent='';}
// Same proportions as the stock play diagrams: 1000 across, 450 deep with the
// line at 390 and 16 units to a yard. The field is drawn taller for tapping.
const STOCK_YARDS=390/16;
let fieldHeight=Math.max(300,Math.min(450,Math.round(width*.82))),LOS=fieldHeight*390/450,scale=LOS/STOCK_YARDS;
const home=()=>library?.start(formation,state.play)||null;
const yardY=depth=>LOS-Number(depth)*scale;
function comparisonData(){
 return buildMacroComparison(baselineOf(state),state,players,assignmentLabel,key=>stuntMenu.find(([value])=>value===key)?.[1]||key);
}
function displayedState(){
 if(!comparing)return state;
 const data=comparisonData();
 const shown=data.baseline;
 return {...shown,view:state.view};
}
function coords(p,shown=displayedState()){
 const [id,bx,by,g]=p,spot=home()?.[id];let x=spot?spot.x/10:bx,depth=spot?(390-spot.y)/16:formationDepth(by);
 if(g==='lb')x=shiftLinebacker(x,shown.team.lbShift);
 if(g==='cb'&&shown.team.cbDepth!=='default')depth=shown.team.cbDepth==='press'?.6:Number(shown.team.cbDepth);
 if(g==='s'&&shown.team.sDepth!=='default')depth=Number(shown.team.sDepth);
 const setting=g==='cb'?shown.team.cbWidth:g==='s'?shown.team.sWidth:'default';
 if(setting==='inside')x+=x<50?5:-5;if(setting==='outside')x+=x<50?-4:4;
 if(x!==50){if(setting==='pinch')x+=x<50?6:-6;if(setting==='spread')x+=x<50?-5:5;if(setting==='wide')x+=x<50?-10:10;}
 if(['dl','edge'].includes(g)){
  const t=shown.front.technique;
  if(t==='pinch')x+=(50-x)*.23;if(t==='spread')x+=(x-50)*.22;
  if(t==='left')x-=5;if(t==='right')x+=5;
 }
 const show=shown.team.show;
 if((show==='secondary'||show==='both')&&g==='s')depth=6;
 if((show==='lb'||show==='both')&&g==='lb')depth=Math.min(depth,1);
 return{x:width*Math.max(2.5,Math.min(97.5,x))/100,y:yardY(depth),depth};
}
function frontPositions(shown){return Object.fromEntries(players.map(p=>[p[0],coords(p,shown)]));}
function isContained(p,shown){return isRush(shown.a[p[0]].job)&&selectedContainIds(players,frontPositions(shown),shown.front.contain).includes(p[0]);}
function stuntPlan(shown,positions){
 return assessRushCompatibility(players,positions,width,shown);
}
// A defender still doing his job from the starting play keeps that play's exact art.
function stockSpot(id,shown){
 const base=state.base?.[id],now=shown.a[id];
 return base&&base.job===now.job&&base.area===now.area?home()?.[id]:null;
}
function rushPath(p,shown,positions,plan){
 const q=positions[p[0]],x=q.x,y=q.y,entry=plan.map[p[0]],back=fieldHeight-LOS,front=shown.front;
 const spot=stockSpot(p[0],shown),contained=isContained(p,shown);
 if(!contained&&!entry&&spot?.ex!==undefined&&front.technique==='default'&&front.attack==='default'){
  return{kind:shown.a[p[0]].job==='contain'?'contain':'rush',d:`M ${x} ${y} L ${spot.ex*width/1000} ${LOS+back*.63}`};
 }
 if(contained||shown.a[p[0]].job==='contain'){
  const target=Math.max(14,Math.min(width-14,x+(p[1]<50?-22:22)));
  return{kind:'contain',d:`M ${x} ${y} Q ${target} ${LOS-4} ${target} ${LOS+back*.4} L ${target} ${LOS+back*.72}`};
 }
 if(entry){
  return{kind:'rush',stunt:true,loop:entry.loop,d:entry.loop?`M ${x} ${y} C ${x} ${y-back*.5} ${entry.target} ${y-back*.5} ${entry.target} ${LOS+back*.2} L ${entry.target} ${LOS+back*.8}`:`M ${x} ${y} L ${entry.target} ${LOS+back*.3} L ${entry.target} ${LOS+back*.66}`};
 }
 let target=['cb','slot','s'].includes(p[3])?x+(width/2-x)*.45:x;
 // Aim a linebacker at the gap beside a lineman, not through his arrow.
 if(p[3]==='lb'){
  const lineman=players.find(o=>['dl','edge'].includes(o[3])&&Math.abs(positions[o[0]].x-x)<10);
  if(lineman)target+=x<=positions[lineman[0]].x&&x<=width/2||x<positions[lineman[0]].x?-14:14;
 }
 if(['dl','edge'].includes(p[3])&&front.attack!=='default'){
  const attack=front.attack;
  if(attack==='left')target-=17;if(attack==='right')target+=17;
  if(attack==='inside')target+=x<width/2?17:-17;if(attack==='outside')target+=x<width/2?-17:17;
 }
 return{kind:'rush',d:`M ${x} ${y} L ${target} ${LOS+back*.63}`};
}
// Circles, squares and X marks match the stock diagrams.
function markerArt(p,{x,y}){
 const m=Math.max(1,Math.min(1.5,width/400)),r=5*m;
 if(['dl','edge'].includes(p[3]))return '<rect x="'+(x-r)+'" y="'+(y-r)+'" width="'+2*r+'" height="'+2*r+'" rx="1.5" fill="#fff"/>';
 if(p[3]==='lb')return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#fff"/>';
 return '<path d="M'+(x-r)+' '+(y-r)+'L'+(x+r)+' '+(y+r)+'M'+(x+r)+' '+(y-r)+'L'+(x-r)+' '+(y+r)+'" stroke="#fff" stroke-width="'+3.2*m+'" stroke-linecap="round" fill="none"/>';
}
function assignmentArt(shown,positions,plan){
 let lines='',shapes='';const zones=shown.view==='assignments'?layoutCoverageZones(players,shown,positions,width,scale,LOS,{margin:4,stretch:Math.max(1,Math.min(1.3,fieldHeight/width*1.55)),
  landmarks:Object.fromEntries(players.map(([id])=>[id,stockSpot(id,shown)]).filter(([,spot])=>spot?.ex!==undefined).map(([id,spot])=>[id,{x:spot.ex*width/1000,depth:(390-spot.ey)/16}]))}):[],rushes=[],playerArt={};
 const zoneById=new Map(zones.map(zone=>[zone.id,zone]));
 if(shown.view==='assignments')players.forEach(p=>{
  const [id]=p,a=shown.a[id],{x,y}=positions[id],kind=options[a.job][1];
  if(a.job==='blank')return;
  const lineStart=lines.length,shapeStart=shapes.length;
  const tampahook=(shown.template==='two'||['3-4 Over','3-3-5 Stack'].includes(formation))&&a.job==='hook'&&!a.custom;
  const color='var(--nm-'+(tampahook?'tampa':jobColor(a.job))+')',sw=Math.max(3,Math.min(4.5,width/125));
  const attrs=' data-assignment="'+a.job+'" data-defender="'+id+'" stroke-linecap="round" stroke-linejoin="round"'+(open&&!comparing&&id!==selected?' opacity=".3"':'');
  if(kind==='deep'||kind==='under'){
   const {group,depth,x:zx,y:zy,rx,ry}=zoneById.get(id);
   const line=a.job==='bluff'?`M ${x} ${y} L ${x} ${LOS+14} Q ${x+16} ${LOS-3} ${zx} ${zy}`:`M ${x} ${y} L ${zx} ${zy}`;
   lines+='<path'+attrs+' d="'+line+'" fill="none" stroke="'+color+'" stroke-width="'+sw+'"'+(a.job==='bluff'?' stroke-dasharray="4 3"':'')+'/>';
   shapes+='<ellipse'+attrs+' data-zone-group="'+(group||'deep')+'" data-depth="'+depth+'" cx="'+zx+'" cy="'+zy+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'" fill-opacity=".3" stroke="'+color+'" stroke-opacity=".75" stroke-width="1.4"/>';
  }else if(kind==='spy')shapes+='<ellipse'+attrs+' data-symbol="spy" cx="'+x+'" cy="'+y+'" rx="14" ry="14" fill="'+color+'" fill-opacity=".32" stroke="'+color+'" stroke-width="1.5"/>';
  else if(kind==='man')shapes+='<circle'+attrs+' data-symbol="man-label" cx="'+x+'" cy="'+y+'" r="'+Math.max(10,Math.min(15,width*.027))+'" fill="none" stroke="'+color+'" stroke-opacity=".75" stroke-width="1.5" stroke-dasharray="4 3"/>';
  else{
   const route=rushPath(p,shown,positions,plan);rushes.push({id,...route});
   const stroke=sw;
   lines+='<path'+attrs+' data-rush-path="'+(route.stunt?'stunt':route.kind)+'" d="'+route.d+'" fill="none" stroke="var(--nm-'+route.kind+')" stroke-width="'+stroke+'"/>';
   // Draw arrowheads directly so mobile SVG fragment references cannot hide them.
   const points=route.d.match(/-?\d+(?:\.\d+)?/g).map(Number),tx=points.at(-2),ty=points.at(-1),dx=tx-points.at(-4),dy=ty-points.at(-3),length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
   const hx=tx+6*ux,hy=ty+6*uy,bx=tx-3*ux,by=ty-3*uy;
   shapes+='<polygon'+(open&&!comparing&&id!==selected?' opacity=".3"':'')+' data-rush-arrowhead="'+id+'" points="'+hx+','+hy+' '+(bx-5.5*uy)+','+(by+5.5*ux)+' '+(bx+5.5*uy)+','+(by-5.5*ux)+'" fill="var(--nm-'+route.kind+')"/>';
  }
  playerArt[id]=lines.slice(lineStart)+shapes.slice(shapeStart);
 });
 return {lines,shapes,zones,rushes,playerArt};
}
function draw(){
 const svg=app.querySelector('.nm-field svg');if(!width)return;
 const data=comparisonData();
 const shown=displayedState();
 // Keep one coordinate scale across Before and After.
 // A drop with no matching zone moves nothing, so it must not rescale the field.
 const movable=[state,data.baseline].map(s=>[s,dropTargets(players,s.a)]);
 const numericDrops=['flats','curls','hooks'].flatMap(k=>movable.filter(([,who])=>who[k].length).map(([s])=>s.zones[k])).filter(v=>v!=='default').map(Number);
 const numericAlign=[state.team.cbDepth,state.team.sDepth,data.baseline.team.cbDepth,data.baseline.team.sDepth].filter(v=>!['default','press'].includes(v)).map(Number);
 const deepest=state.team.sDepth==='default'?0:Number(state.team.sDepth);
 fieldHeight=Math.max(300,Math.min(450,Math.round(width*.82)));LOS=fieldHeight*390/450;
 app.querySelector('.nm-field').style.height=fieldHeight+'px';
 const maxDepth=Math.max(STOCK_YARDS,...numericDrops.map(n=>n+5),...numericAlign.map(n=>n+6),deepest&&deepest+9);
 scale=LOS/maxDepth;
 const positions=Object.fromEntries(players.map(p=>[p[0],coords(p,shown)])),labels=[];
 const plan=stuntPlan(shown,positions),showYards=numericDrops.length>0||numericAlign.length>0;
 const art=assignmentArt(shown,positions,plan),{zones,rushes}=art;
 const responsibilities=summarizeResponsibilities(shown.a);
 const presentation=safetyPresentation(players,positions);
 app.querySelector('.nm-setup-summary').textContent=`Pre-snap: ${presentation.label}. Post-snap: ${responsibilities.deep} deep zones · ${responsibilities.underneath} underneath · ${responsibilities.rush} rush · ${responsibilities.man} man · ${responsibilities.spy} spy · ${responsibilities.unassigned} unassigned.`;
 app.querySelector('.nm-setup-caution').textContent=[responsibilities.man?'Man is a defender label only; select the receiver in game. No receiver matchup is inferred.':'',responsibilities.unassigned?'Complete the unassigned positions before evaluating this setup.':'',plan.conflicts.length?'Stunt paused: a participant has a conflicting coverage or contain job.':'', 'Starting alignment and zone count describe different things. Paths and coverage areas are schematic.'].filter(Boolean).join(' ');
 const reference={...data.baseline,view:state.view};
 const beforePositions=frontPositions(reference),beforeArt=assignmentArt(reference,beforePositions,stuntPlan(reference,beforePositions));
 // Rendering can affect more than the directly edited group (for example a
 // depth setting or a stunt partner), so highlight actual geometry differences.
 const candidates=comparisonMode==='before'?[]:players.map(p=>p[0]);
 const changedIds=candidates.filter(id=>Math.abs(positions[id].x-beforePositions[id].x)>.1||Math.abs(positions[id].y-beforePositions[id].y)>.1
  ||art.playerArt[id]!==beforeArt.playerArt[id]||['job','area','shade'].some(key=>shown.a[id][key]!==reference.a[id][key]));
 const highlightIds=showChanges?changedIds:[];
 let overlay='';
 for(const id of highlightIds){
  const from=beforePositions[id],to=positions[id];
  if(Math.abs(from.x-to.x)>.1||Math.abs(from.y-to.y)>.1){
   overlay+='<path class="nm-comparison-move" d="M '+from.x+' '+from.y+' L '+to.x+' '+to.y+'"/><circle class="nm-comparison-ghost" data-original-position="'+id+'" cx="'+from.x+'" cy="'+from.y+'" r="7"/>';
  }
  if(beforeArt.playerArt[id]&&beforeArt.playerArt[id]!==art.playerArt[id])overlay+='<g class="nm-comparison-original" aria-hidden="true">'+beforeArt.playerArt[id]+'</g>';
 }
 svg.setAttribute('viewBox','0 0 '+width+' '+fieldHeight);
 let base='<rect width="'+width+'" height="'+fieldHeight+'" fill="var(--nm-turf)"/>',text='';
 const band=5*scale;
 for(let i=0;i*band<LOS;i+=2)base+='<rect y="'+(LOS-(i+1)*band)+'" width="'+width+'" height="'+band+'" fill="var(--nm-stripe)"/>';
 for(let depth=5;depth<maxDepth;depth+=5){
  const y=yardY(depth);
  base+='<line x1="0" x2="'+width+'" y1="'+y+'" y2="'+y+'" stroke="var(--nm-line)"/>';
  if(showYards)base+='<text x="4" y="'+(y-3)+'" style="fill:#a9c0b4;font-size:11px">'+depth+'</text>';
 }
 for(const x of [.33,.67])for(let depth=1;depth<maxDepth;depth++)base+='<line x1="'+(x*width-3)+'" x2="'+(x*width+3)+'" y1="'+yardY(depth)+'" y2="'+yardY(depth)+'" stroke="var(--nm-line)"/>';
 base+='<line x1="0" x2="'+width+'" y1="'+LOS+'" y2="'+LOS+'" stroke="var(--nm-field-gold)" stroke-width="2"/>';

 // Names sit above each marker. A tight neighbor's name steps up one row.
 const taken=[];
 [...players].sort((a,b)=>positions[a[0]].x-positions[b[0]].x).forEach(p=>{
  const q=positions[p[0]],half=p[0].length*3.1+1,ringed=['man','spy'].includes(shown.a[p[0]].job);
  let labelY=q.y-(ringed?16:10);
  while(taken.some(t=>Math.abs(t.y-labelY)<10&&Math.abs(t.x-q.x)<t.half+half))labelY-=10;
  taken.push({x:q.x,y:labelY,half});labels.push({id:p[0],x:q.x,y:labelY});
  text+='<g'+(open&&!comparing&&p[0]!==selected?' opacity=".55"':'')+'>'+markerArt(p,q)+'<text data-player-label="'+p[0]+'" x="'+q.x+'" y="'+labelY+'" text-anchor="middle" class="nm-name-tag">'+p[0]+'</text></g>';
 });
 // Depth tags take the first spot on their zone that is clear of names and marks.
 const busy=[...taken,...Object.values(positions).map(q=>({x:q.x,y:q.y+4,half:8}))];
 for(const z of zones)if(z.explicit){
  const label=z.depth+' yd',half=label.length*3+1,side=z.rx*.55;
  const spots=[[0,z.ry-3],[0,-z.ry+10],[side,3],[-side,3],[0,z.ry+10],[0,-z.ry-3]].map(([dx,dy])=>({x:z.x+dx,y:z.y+dy,half}));
  const at=spots.find(s=>s.y>10&&!busy.some(t=>Math.abs(t.y-s.y)<11&&Math.abs(t.x-s.x)<t.half+half))||spots[0];
  busy.push(at);text+='<text class="nm-depth-tag" data-depth-tag="'+z.id+'" x="'+at.x+'" y="'+at.y+'" text-anchor="middle">'+label+'</text>';
 }
 const lv=currentLeverage(),axes=leverageAxes(lv.choice);
 const impact=lv.visible&&lv.scope!=='none'&&!comparing?(lv.scope==='all'?players:players.filter(p=>p[0]===selected)).filter(p=>hasCoverageLeverage(shown.a[p[0]].job)).map(p=>{const point=positions[p[0]],opts={...lv,...axes,center:width/2,sideX:point.x};
  const zone=zones.find(z=>z.id===p[0]);
  return '<g data-leverage-owner="'+p[0]+'">'+(zone?'<g data-leverage-zone="'+p[0]+'">'+zoneLeverageSVG(uid+'-zone-leverage-'+p[0],zone,opts)+'</g>':leverageSVG(uid+'-leverage-'+p[0],{...opts,x:point.x,y:point.y,radius:Math.min(52,width*.14)}))+'</g>';}).join(''):'';
 const focus=app.querySelector('[data-leverage-defender]');if(focus){focus.parentElement.hidden=lv.scope!=='selected';focus.innerHTML=players.map(p=>'<option value="'+p[0]+'">'+p[0]+' · '+p[4]+'</option>').join('');focus.value=selected;}
 const selectedZone=zones.find(z=>z.id===selected);
 const selectedRushing=isRush(shown.a[selected].job)||shown.a[selected].job==='contain';
 const centered=lv.scope==='selected'&&Math.abs((selectedZone||positions[selected]).x-width/2)<.1&&Math.abs(positions[selected].x-width/2)<.1&&['inside','outside'].includes(lv.choice);
 const explanation=app.querySelector('.lv-explain');if(explanation)explanation.textContent=(lv.scope==='selected'?selected+' · ':'')+(comparing?'Before preview: select After to view leverage.':lv.choice==='none'?'Choose coverage shading to show its benefit and tradeoff.':lv.scope==='selected'&&!hasCoverageLeverage(shown.a[selected].job)&&!selectedRushing?'No coverage assignment: no coverage leverage overlay.':lv.scope==='selected'&&selectedRushing?'Rushing and contain assignments do not receive coverage shading.':centered?'This coverage reference is on the center line; inside/outside needs a side reference. Choose an off-center defender or vertical shading.':leverageText(axes.horizontal,axes.vertical));
 app.querySelectorAll('[data-leverage-setting]').forEach(el=>{const key=el.dataset.leverageSetting;if(key==='visible'){el.checked=lv.visible&&!comparing;el.disabled=comparing||lv.choice==='none';}else{el.value=lv[key];el.disabled=comparing;}});
 svg.innerHTML=base+'<g aria-hidden="true">'+overlay+'</g>'+art.lines+art.shapes+impact+text;
 svg.setAttribute('aria-label',formation+' · '+(comparisonMode==='before'?'Before':'After')+' · '+titleOf(state));
 app.artLayout={labels,zones,positions,rushes,stunt:plan,scale,los:LOS,mode:comparisonMode==='before'?'base':'macro',changedIds,changeCount:data.steps.length};
 players.forEach(p=>{
  const b=markers.querySelector('[data-player="'+p[0]+'"]'),q=positions[p[0]];
  const nearest=Math.min(...players.filter(other=>other[0]!==p[0]).map(other=>{const t=positions[other[0]];return Math.max(Math.abs(t.x-q.x),Math.abs(t.y-q.y));}));
  const hit=Math.min(44,Math.max(12,nearest));b.style.width=hit+'px';b.style.height=hit+'px';b.style.minHeight=hit+'px';b.style.left=(100*q.x/width)+'%';b.style.top=q.y+'px';b.dataset.kind=options[shown.a[p[0]].job][1];b.disabled=comparing;b.classList.toggle('nm-changed',highlightIds.includes(p[0]));b.classList.toggle('nm-leverage-focus',lv.visible&&lv.scope==='selected'&&p[0]===selected);
  b.setAttribute('aria-pressed',String(open&&!comparing&&p[0]===selected));b.setAttribute('aria-expanded',String(open&&!comparing&&p[0]===selected));b.setAttribute('aria-label',p[0]+' · '+assignmentLabel(shown.a[p[0]])+(changedIds.includes(p[0])?' · changed':'')+(comparing?' · preview':' · edit'));
 });
 renderComparison(data,highlightIds);
}
function renderComparison(data,highlightIds){
 const count=data.steps.length,source=state.play||(state.template==='blank'?'custom canvas':'saved call');
 app.querySelectorAll('[data-compare]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.compare===comparisonMode)));
 app.querySelector('.nm-compare-status').textContent=comparisonMode==='before'?'Before · '+(state.play||(state.template==='blank'?'Custom canvas':names[state.template])):count?'After · '+count+' change'+(count===1?'':'s'):'No changes from '+source;
 app.querySelector('.nm-show-changes').hidden=!count||comparisonMode==='before';
 app.querySelector('.nm-show-changes input').checked=showChanges;
 app.querySelector('.nm-change-legend').hidden=!highlightIds.length;
 app.querySelector('.nm-hint').textContent=comparing?'Preview only. Select After to edit your macro.':layout==='board'?'Select a player below, or tap a marker on the field.':'Tap a defender to change his job.';
}

function counts(){const c={rush:0,contain:0,deep:0,under:0,man:0,spy:0,blank:0};const shown=displayedState();players.forEach(p=>{const a=shown.a[p[0]],contained=isContained(p,shown);c[contained?'contain':options[a.job][1]]++;});return c;}
function closeEditor(restoreFocus=false){
 open=false;const pane=app.querySelector('.nm-editor');if(!keyboardMode&&pane.contains(document.activeElement))document.activeElement.blur();pane.hidden=true;draw();
 if(restoreFocus&&keyboardMode)markers.querySelector('[data-player="'+selected+'"]').focus();
}
// The editor is a sheet above the bottom menu. Scroll just enough to keep the
// field visible over it.
function revealField(){
 const field=app.querySelector('.nm-field').getBoundingClientRect(),sheet=popup.getBoundingClientRect();
 const room=field.top-app.querySelector('.nm-header').getBoundingClientRect().bottom-8,overlap=field.bottom-sheet.top+8;
 if(overlap>0&&room>0)(document.getElementById('root')||window).scrollBy({top:Math.min(overlap,room),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function editor(){
 const pane=app.querySelector('.nm-editor');if(!open){pane.hidden=true;return;}
 pane.hidden=false;
 const p=players.find(p=>p[0]===selected),a=state.a[selected],isSafety=p[3]==='s',isDB=['cb','slot','s'].includes(p[3]);
 const jobs=positionMenus[menuGroup(p)];
 const current=a.job==='third'?(a.area==='middle'?'third_middle':'third_outside'):p[3]==='dl'&&['hook','curl'].includes(a.job)?a.job+':'+a.area:a.job;
 const currentInMenu=jobs.some(([key])=>key===current)&&!(a.job==='quarter'&&['left','right'].includes(a.area));
 let description=a.job==='blank'?'Choose an assignment to draw this defender’s play art.':explanations[a.job];
 if(isSafety&&a.job==='third')description=a.area==='middle'?'Protect the deep middle.':'Protect the deep '+(p[1]<50?'left':'right')+' side automatically.';
 const swatch=job=>options[job]?.[1]==='man'?'':'style="background:var(--nm-'+jobColor(job)+')"';
 pane.innerHTML='<div class="nm-editor-head"><div><h3 id="'+uid+'-popup-title">'+selected+' <span class="nm-sub">'+p[4]+'</span></h3><p class="nm-selected-desc"><b>'+esc(a.job==='blank'?'No job yet':currentInMenu?jobs.find(([key])=>key===current)[1]:assignmentLabel(a))+'.</b> '+description+'</p></div><button type="button" data-close aria-label="Close '+selected+' assignment">Done</button></div>'
  +'<div class="nm-jobs" role="group" aria-label="Assignment for '+selected+'">'+jobs.map(([key,label])=>'<button type="button" data-job="'+key+'" aria-pressed="'+(currentInMenu&&key===current)+'"><i '+swatch(key.startsWith('third_')?'third':key.split(':')[0])+'></i>'+label+'</button>').join('')+'</div>'
  +(isDB&&a.job==='man'?'<label>Man leverage<select data-edit="shade">'+menu([['default','Default'],['inside','Inside'],['outside','Outside']],a.shade)+'</select></label>':'')
  +(isSafety?'<div class="nm-safety-align"><div class="nm-sub">Safety alignment</div><div class="nm-align-buttons" role="group" aria-label="Safety alignment">'+[['default','Default'],['pinch','Pinch'],['spread','Spread'],['wide','Wide']].map(([v,l])=>'<button type="button" data-safety-width="'+v+'" aria-pressed="'+(state.team.sWidth===v)+'">'+l+'</button>').join('')+'</div></div>':'')
  +(state.base&&!(state.base[selected].job===a.job&&state.base[selected].area===a.area)?'<button type="button" data-clear-art>Back to his job in '+esc(state.play)+'</button>':!state.base&&state.template==='blank'&&a.job!=='blank'&&!(a.job==='standardRush'&&p[2]>=63)?'<button type="button" data-clear-art>'+(p[2]>=63&&['dl','edge'].includes(p[3])?'Back to a standard rush':'Clear his job')+'</button>':'');
 const change=(field,value)=>{
  if(field==='job'&&!jobs.some(([v])=>v===value))return;
  mutate(()=>{
   const a=state.a[selected];
   if(field==='job'&&value.startsWith('third_')){a.job='third';a.area=value==='third_middle'?'middle':p[1]<50?'left':'right';}
   else if(field==='job'&&value.includes(':')){const [job,area]=value.split(':');a.job=job;a.area=area;}
   else a[field]=value;
   if(field==='job'){
    a.shade='default';a.custom=true;
    if(a.job==='half')a.area=p[1]<50?'left':'right';
    if(a.job==='quarter')a.area=p[1]<50?'middle':'innerRight';
    if(p[3]!=='dl'&&['curl','hook','hard','cloud','soft','seam','vertical','middle','rec3'].includes(a.job))a.area=underneathArea(p,state.template,a.job);
    if(a.job==='half'&&!['left','right'].includes(a.area))a.area=p[1]<50?'left':'right';
    if(a.job==='third'&&a.area==='innerRight')a.area='right';
   }
  });
  // Stay open so the new art is visible and the next defender is one tap away.
  (pane.querySelector(field==='job'?'[data-job="'+value+'"]':'[data-edit="'+field+'"]')||pane.querySelector('[data-close]')).focus({preventScroll:true});
  revealField();
 };
 pane.querySelectorAll('[data-job]').forEach(b=>b.addEventListener('click',()=>change('job',b.dataset.job)));
 pane.querySelectorAll('[data-edit]').forEach(el=>el.addEventListener('change',()=>change(el.dataset.edit,el.value)));
 pane.querySelectorAll('[data-safety-width]').forEach(b=>b.addEventListener('click',()=>{
  const value=b.dataset.safetyWidth;mutate(()=>state.team.sWidth=value);
  pane.querySelector('[data-safety-width="'+value+'"]').focus();
 }));
 pane.querySelector('[data-clear-art]')?.addEventListener('click',()=>{mutate(()=>{state.a[selected]=state.base?clone(state.base[selected]):{job:p[2]>=63&&['dl','edge'].includes(p[3])?'standardRush':'blank',area:p[1]<50?'left':'right',shade:'default'};});pane.querySelector('[data-close]').focus({preventScroll:true});});
 pane.querySelector('[data-close]').addEventListener('click',()=>closeEditor(true));
}
function roster(){const list=app.querySelector('.nm-roster');list.innerHTML=players.map(([id])=>'<button type="button" data-roster="'+id+'" aria-pressed="'+(id===selected)+'"><strong>'+id+'</strong><span>'+esc(assignmentLabel(state.a[id]))+'</span></button>').join('');list.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.roster;open=true;refresh();}));}
function review(){app.querySelector('.nm-review').innerHTML='<h3>Assignment checklist</h3><div class="nm-review-list">'+players.map(([id])=>'<div class="nm-review-line"><b>'+id+'</b><span>'+esc(assignmentLabel(state.a[id]))+(state.a[id].shade!=='default'?' · '+state.a[id].shade+' leverage':'')+'</span></div>').join('')+'</div><div class="nm-sub">'+Object.entries(state.team).filter(([,v])=>v!=='default'&&v!=='none').map(([k,v])=>({cbDepth:'Outside CB depth',sDepth:'Safety depth',cbWidth:'Outside CB width',sWidth:'Safety width',show:'Show blitz'}[k])+': '+(k.endsWith('Depth')?v+' yards':v)).join(' · ')+'</div>';}
function refresh(){
app.querySelector('.nm-report').href=buildBugReportUrl(state,titleOf(state));app.querySelector('.nm-family').value=familyOf(formation);app.querySelector('.nm-formation-select').innerHTML=menu(formationMenu(),formation);onStart({slot:app.querySelector('.nm-start-slot'),formation,play:state.play||''});draw();editor();roster();review();app.querySelectorAll('[data-team]').forEach(el=>{el.value=displayedState().team[el.dataset.team];el.disabled=comparing;});app.querySelectorAll('[data-zone]').forEach(el=>{el.value=displayedState().zones[el.dataset.zone];el.disabled=comparing;});refreshDrops();refreshFront();app.querySelector('.nm-view').value=state.view;const team=app.querySelector('.nm-team'),rosterEl=app.querySelector('.nm-roster'),editorEl=app.querySelector('.nm-editor'),reviewEl=app.querySelector('.nm-review');if(layout==='board'){team.hidden=tab!=='team';team.open=tab==='team';rosterEl.hidden=tab!=='players';editorEl.hidden=tab!=='players'||!open;app.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));}if(layout==='guided'){rosterEl.hidden=step!==0;editorEl.hidden=step!==0;team.hidden=step!==1;team.open=step===1;reviewEl.hidden=step!==2;app.querySelectorAll('[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.step)===step)));app.querySelector('[data-action=back]').disabled=step===0;app.querySelector('[data-action=next]').textContent=step===0?'Next · Alignment':step===1?'Next · Review':'Back to assignments';}root.querySelectorAll('.nm-app button,.nm-app select,.nm-app summary').forEach(e=>e.classList.add('cursor-interaction'));}
function savedRender(){
 app.querySelector('.nm-saved-count').textContent='('+saved.length+')';
 app.querySelector('.nm-saved-list').innerHTML=saved.length?'<p class="nm-sub">Load opens the saved formation. Apply here transfers matching adjustments to your current formation.</p>'+saved.map((s,i)=>'<div class="nm-save-item"><span title="'+esc(s.name+' · '+s.state.formation)+'"><strong>'+esc(s.name)+'</strong></span><div class="nm-inline"><button type="button" data-load="'+i+'">Load</button><button type="button" data-apply="'+i+'" aria-label="Apply '+esc(s.name)+' to current formation">Apply here</button><button type="button" data-delete="'+i+'" aria-label="Delete '+esc(s.name)+'">Delete</button></div></div>').join(''):'<div class="nm-empty">Saved macros stay on this device.</div>';
 app.querySelectorAll('[data-load]').forEach(b=>b.addEventListener('click',()=>{
  const savedMacro=saved[Number(b.dataset.load)];switchFormation(savedMacro.state.formation);teamLeverage.visible=false;teamLeverage.scope='all';mutate(()=>state=clone(savedMacro.state));app.querySelector('.nm-name').value=savedMacro.name;app.querySelector('.nm-status').textContent='Saved macro loaded.';
 }));
 app.querySelectorAll('[data-apply]').forEach(b=>b.addEventListener('click',()=>{
  const source=saved[Number(b.dataset.apply)].state;
  const result=applyMacroToFormation(source,baselineOf(source),state);
  closeEditor();teamLeverage.visible=false;teamLeverage.scope='all';mutate(()=>state=result.state);
  const message=(result.applied.length?'Applied to '+formation+': '+result.applied.join(', ')+'.':'No compatible adjustments to apply.')+(result.skipped.length?' Skipped: '+result.skipped.join('; ')+'.':'');
  app.querySelector('.nm-transfer-status').textContent=message;
 }));
 app.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>{saved.splice(Number(b.dataset.delete),1);savedRender();persist();}));
 const status=document.createElement('p');status.className='nm-transfer-status nm-sub';status.setAttribute('role','status');app.querySelector('.nm-saved-list').append(status);
}

const drafts=persisted.drafts,undoByFormation={},namesByFormation={};
function switchFormation(next){
 if(next===formation)return;
 drafts[formation]=clone(state);undoByFormation[formation]=history;namesByFormation[formation]=app.querySelector('.nm-name').value;
 teamLeverage.scope='all';formation=next;players=formations[formation];state=clone(drafts[formation]?.template==='blank'?drafts[formation]:preset('blank'));history=undoByFormation[formation]||[];selected=players[0][0];open=false;comparing=false;comparisonMode='after';
 previous=null;app.querySelector('.nm-restore').hidden=true;
 buildMarkers();app.querySelector('.nm-name').value=namesByFormation[formation]||formation.slice(0,20);refresh();persist();
}
// Say who each drop menu moves. A menu with no matching zone does nothing, so
// name the one that would.
function refreshDrops(){
 const shown=displayedState(),who=dropTargets(players,shown.a),note=app.querySelector('.nm-drop-note');
 for(const [key,ids] of Object.entries(who)){
  const line=app.querySelector('[data-drop-who="'+key+'"]');
  line.textContent=ids.length?'Moves '+ids.join(', '):'None in this setup';line.classList.toggle('nm-none',!ids.length);
 }
 const idle=comparing?[]:Object.keys(who).filter(key=>shown.zones[key]!=='default'&&!who[key].length);
 note.hidden=!idle.length;
 note.innerHTML=idle.map(key=>{
  const other={flats:'curls',curls:'flats'}[key],yards=shown.zones[key];
  return '<p>'+dropNames[key]+' is set to '+yards+' yards, but nobody here has a '+dropKinds[key]+' zone, so nothing moves.</p>'
   +(who[other]?.length&&shown.zones[other]!==yards?'<button type="button" data-drop-swap="'+key+'">Set '+dropNames[other]+' to '+yards+' yards instead</button>':'');
 }).join('');
 note.querySelectorAll('[data-drop-swap]').forEach(b=>b.addEventListener('click',()=>{
  const key=b.dataset.dropSwap,other={flats:'curls',curls:'flats'}[key];
  mutate(()=>{state.zones[other]=state.zones[key];state.zones[key]='default';});
  app.querySelector('[data-zone="'+other+'"]').focus({preventScroll:true});
 }));
}
function refreshFront(){
 const shown=displayedState(),plan=app.artLayout.stunt,positions=frontPositions(shown);
 const select=app.querySelector('[data-stunt]');
 select.innerHTML=stuntMenu.map(([key,label])=>{const reason=stuntRoutes(players,positions,width,key).reason;return '<option value="'+key+'"'+(reason?' disabled':'')+'>'+label+(reason?' — '+reason:'')+'</option>';}).join('');
 select.value=shown.stunt;select.disabled=comparing;
 app.querySelectorAll('[data-front]').forEach(el=>{el.value=shown.front[el.dataset.front];el.disabled=comparing;});
 app.querySelector('.nm-stunt-note').textContent=shown.stunt==='none'?'Selecting a stunt sets its participating linemen to Rush.':(stuntNotes[plan.type]||'');
 const messages=[];
 if(comparing)messages.push('Preview only. Select After to edit your macro.');
 if(plan.reason)messages.push(plan.reason);
 if(plan.conflicts.length)messages.push('Stunt paused: '+plan.conflicts.join(', ')+'. Select the stunt again to restore its rush assignments.');
 if(plan.active)messages.push('Stunt rushers: '+plan.participants.join(', ')+'.');
 const containIDs=selectedContainIds(players,positions,shown.front.contain),containConflicts=containIDs.filter(id=>!isRush(shown.a[id].job));
 if(containIDs.length>containConflicts.length)messages.push('Contain: '+containIDs.filter(id=>!containConflicts.includes(id)).join(', ')+'.');
 if(containConflicts.length)messages.push('Contain paused: '+containConflicts.join(', ')+'. Select contain again to restore the outside rush.');
 app.querySelector('.nm-front-message').textContent=messages.join(' ');
 const feedback=app.querySelector('.nm-field-feedback');
 feedback.hidden=shown.stunt==='none'&&shown.front.contain==='none';
 feedback.textContent=plan.reason|| (containConflicts.length?'Contain paused: '+containConflicts.join(', ')+' has another assignment.':plan.conflicts.length?'Stunt paused: '+plan.conflicts.join(', ')+' has another assignment.':shown.view==='alignment'?'Pre-snap view hides rush arrows. Select Assignments to see them.':plan.active?(stuntMenu.find(([key])=>key===shown.stunt)?.[1]||'')+' · rush paths shown':'QB contain · outside rush lanes shown');
}
app.querySelector('[data-stunt]').addEventListener('change',e=>{
 const key=e.target.value,routes=stuntRoutes(players,frontPositions(state),width,key);
 if(routes.reason)return;
 closeEditor();mutate(()=>{
  state.stunt=key;
  if(key==='none')return;
  const ids=Object.keys(routes.map),edges=selectedContainIds(players,frontPositions(state),state.front.contain);
  ids.forEach(id=>{state.a[id]={...state.a[id],job:'standardRush',custom:true};});
  const remaining=edges.filter(id=>!ids.includes(id));
  if(remaining.length!==edges.length){const left=selectedContainIds(players,frontPositions(state),'left')[0];state.front.contain=remaining.length?(remaining[0]===left?'left':'right'):'none';}
  state.view='assignments';
 });
});
app.querySelectorAll('[data-front]').forEach(el=>el.addEventListener('change',()=>mutate(()=>{
 const field=el.dataset.front;state.front[field]=el.value;
 if(field==='contain'&&el.value!=='none'){
  const positions=frontPositions(state),ids=selectedContainIds(players,positions,el.value),stunt=stuntRoutes(players,positions,width,state.stunt);
  ids.forEach(id=>{const p=players.find(p=>p[0]===id);state.a[id]={...state.a[id],job:p[3]==='lb'?'rush':'standardRush',custom:true};});
  if(ids.some(id=>stunt.map[id]))state.stunt='none';
  state.view='assignments';
 }
 if(field==='attack'&&el.value!=='default'){state.stunt='none';state.view='assignments';}
})));
// Every catalog play can be the starting point. Starting over keeps the edits it
// replaced for this visit, so a stray tap never loses a macro in progress.
// Team settings carry to the next play, as they do in the game. Stunts, contain
// and point of attack do not: they belong to one play's rushers.
let previous=null;
function startFrom(call,{keepTeam=false}={}){
 const a=call?library?.assignments(formation,call):null;
 if(call&&!a)return false;
 const name=app.querySelector('.nm-name').value;
 previous=comparisonData().steps.length?{state:clone(state),name}:null;
 teamLeverage.visible=false;teamLeverage.scope='all';closeEditor();
 const {zones,team,front}=clone(state);
 mutate(()=>{state=preset('blank');if(keepTeam){state.zones=zones;state.team=team;state.front.technique=front.technique;}if(a){state.a=clone(a);state.base=clone(a);state.play=call;}});
 app.querySelector('.nm-name').value=(call||formation).slice(0,20);
 app.querySelector('.nm-restore').hidden=!previous;
 const kept=keepTeam&&comparisonData().steps.length>0;
 app.querySelector('.nm-restore span').textContent=kept?'New play. Your drops and alignment carried over.':'Started fresh.';
 return true;
}
app.querySelector('[data-action=restore]').addEventListener('click',()=>{
 if(!previous)return;
 const back=previous;previous=null;app.querySelector('.nm-restore').hidden=true;
 mutate(()=>state=back.state);app.querySelector('.nm-name').value=back.name;
});
app.querySelector('.nm-family').addEventListener('change',e=>switchFormation(Object.keys(formations).find(n=>familyOf(n)===e.target.value)));
app.querySelector('.nm-formation-select').addEventListener('change',e=>switchFormation(e.target.value));
app.addEventListener('pointerdown',e=>{keyboardMode=false;if(open&&!e.target.closest('.nm-editor,.nm-player'))closeEditor();});
app.addEventListener('keydown',e=>{keyboardMode=true;if(open&&e.key==='Escape'){e.preventDefault();closeEditor(true);}});
app.querySelectorAll('[data-zone]').forEach(el=>el.addEventListener('change',()=>{if(el.dataset.zone==='shading')teamLeverage.visible=el.value!=='default';mutate(()=>state.zones[el.dataset.zone]=el.value);}));
app.querySelectorAll('[data-compare]').forEach(b=>b.addEventListener('click',()=>{
 closeEditor();comparisonMode=b.dataset.compare;comparing=comparisonMode!=='after';refresh();
}));
app.querySelector('.nm-show-changes input').addEventListener('change',e=>{showChanges=e.target.checked;draw();});
app.querySelector('[data-action=responsibilities]').addEventListener('click',()=>{closeEditor();persist();onResponsibilities?.(formation);});
app.querySelector('.nm-view').addEventListener('change',e=>{state.view=e.target.value;draw();refreshFront();persist();});
app.querySelectorAll('[data-team]').forEach(el=>el.addEventListener('change',()=>mutate(()=>state.team[el.dataset.team]=el.value)));
app.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;refresh();}));
app.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>{step=Number(b.dataset.step);refresh();}));

app.querySelector('[data-action=reset]').addEventListener('click',()=>{teamLeverage.visible=false;teamLeverage.scope='all';app.querySelector('.nm-restore span').textContent='Started fresh.';mutate(()=>{const {base,play}=state;state=preset('blank');if(base){state.a=clone(base);state.base=base;state.play=play;}});});
app.querySelector('[data-action=back]')?.addEventListener('click',()=>{step=Math.max(0,step-1);refresh();});
app.querySelector('[data-action=next]')?.addEventListener('click',()=>{step=(step+1)%3;refresh();});
app.querySelector('[data-action=save]').addEventListener('click',()=>{const status=app.querySelector('.nm-status'),name=app.querySelector('.nm-name').value.trim();if(!name){status.textContent='Give your macro a name first.';return;}if(name.length>20){status.textContent='Keep new macro names to 20 characters or fewer.';return;}if(saved.length>=50){status.textContent='You have 50 saved macros. Delete one before saving another.';return;}saved.push({name,state:clone(state)});savedRender();app.querySelector('.nm-saved').open=true;status.textContent=persist()?'Macro saved on this device.':'Macro kept for this visit only; device storage is unavailable.';});
function persist(){
 drafts[formation]=clone(state);
 const ok=writePlayArtStorage({current:state,saved,drafts});
 const notice=app.querySelector('.nm-storage-notice');notice.hidden=ok;
 notice.textContent=ok?'':'This browser could not save your setup. Keep this page open to retain your changes.';
 return ok;
}
const leveragePanel=document.createElement('div');leveragePanel.className='nm-leverage-content';
leveragePanel.innerHTML='<div class="nm-grid"><label>Display concept<select aria-label="Gradient display" data-leverage-setting="scope"><option value="all">All defenders</option><option value="selected">Selected defender</option></select></label><div class="lv-row"><label>Intensity <input aria-label="Leverage intensity" type="range" data-leverage-setting="strength" min=".15" max=".8" step=".05" value=".65"></label></div></div><label class="nm-leverage-defender" hidden>Selected defender<select aria-label="Leverage defender" data-leverage-defender></select></label><p class="lv-explain" role="status"></p><p class="nm-leverage-note">Green = benefit · Red = tradeoff, at the zone, or at the defender when no zone is displayed. Colors illustrate direction, not a change in zone size. Rush, blitz, contain, spy and unassigned players are excluded. Centered zones use the defender’s side when available.</p>';
const leverageToggle=document.createElement('label');leverageToggle.className='nm-leverage-toggle';leverageToggle.innerHTML='<input type="checkbox" data-leverage-setting="visible" aria-label="Show leverage"> Show leverage';
leveragePanel.prepend(leverageToggle);
app.querySelector('.nm-zone .nm-details-body').append(leveragePanel);
app.querySelector('[data-leverage-defender]').addEventListener('change',e=>{selected=e.target.value;open=false;refresh();});
app.querySelectorAll('[data-leverage-setting]').forEach(el=>el.addEventListener('input',()=>{const key=el.dataset.leverageSetting;teamLeverage={...currentLeverage(),[key]:key==='visible'?el.checked:key==='strength'?Number(el.value):el.value};draw();}));
const resize=new ResizeObserver(entries=>{const next=entries[0].contentRect.width;if(next>0&&next!==width){width=next;draw();}});resize.observe(app.querySelector('.nm-field'));refresh();savedRender();
return {destroy(){persist();resize.disconnect();},startFrom,getMenu:id=>clone(positionMenus[menuGroup(players.find(p=>p[0]===id))]),getState:()=>clone(state),getLayout:()=>clone(app.artLayout),switchFormation,counts,select:id=>{selected=id;open=true;refresh();},getSaved:()=>clone(saved)};
}
const apps=Array.from(root.querySelectorAll('.nm-app')).map(createApp);
return { apps, destroy(){apps.forEach(app=>app.destroy());root.replaceChildren();} };
}
