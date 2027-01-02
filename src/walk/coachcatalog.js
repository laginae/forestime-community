// SPDX-License-Identifier: MPL-2.0
// 动作签名与选课信息分开。目录条目只引用已登记的 ID，不接受来自偏好的姿势、时长或许可。
import { COACH_CLIPS, verifyClipGate } from './coachclips.js';

export const DEMO_SPEEDS = Object.freeze([85,100,115,130,145,160,180,200]);
export function demoSpeed(clip, requested) {
  if (clip?.clipId?.startsWith('standing-pole')||clip?.clipId==='baduanjin-full') return 100;
  const gentle = !clip || ['A_seated','B_standing'].includes(clip.category);
  return Math.min(gentle ? 200 : 145, DEMO_SPEEDS.includes(requested) ? requested : 100);
}
export const realMs=(sourceMs,pct)=>Math.ceil(Math.max(0,sourceMs)*100/pct);
// 原片时间仍是所有骨架、字幕、口令的公共坐标。需要摆位/支撑的动作只缩放重复段。
// 轻柔徒手动作沿用已确认的整体演示速度，静持站桩和完整八段锦保持原速。
function activeSource(clip,ms) {
  if (!clip || ['A_seated','B_standing'].includes(clip.category)) return ms;
  return Math.max(0,Math.min(ms-clip.prepSec*1000,clip.activeSec*1000));
}
export function realDurationBetween(clip,startMs,endMs,speedPct) {
  const pct=demoSpeed(clip,speedPct);
  const active=activeSource(clip,endMs)-activeSource(clip,startMs);
  const span=endMs-startMs-active+active*100/pct;
  return Math.sign(span)*Math.ceil(Math.abs(span)-1e-7);
}
export function sourceOffset(clip,sourceAtMs,elapsedRealMs,speedPct) {
  const pct=demoSpeed(clip,speedPct);
  const offset=sourceAtMs+elapsedRealMs+activeSource(clip,sourceAtMs)*(100/pct-1);
  if(!clip||['A_seated','B_standing'].includes(clip.category))return offset*pct/100;
  const start=clip.prepSec*1000,active=clip.activeSec*1000;
  const scaled=Math.max(0,Math.min(offset-start,active*100/pct));
  return offset+scaled*(pct/100-1);
}
export const requiredMs=(clip,pct)=>realDurationBetween(clip,0,Math.max(clip.minRestSec,clip.durationSec)*1000,pct);
export const clipSeconds=(clip,pct)=>Math.ceil(requiredMs(clip,pct)/1000);

export const names = Object.freeze({
  all:['全部','All'],any:['不限','Any'],free:['徒手','Bodyweight'],
  mobility:['舒展灵活','Mobility','拉伸 放松 灵活 stretch'],
  strength:['力量抗阻','Strength','抗阻 力量 resistance'],
  cardio:['轻有氧','Light cardio','燃脂 心肺 走路 低冲击 low impact'],
  calm:['身心放松','Mind & body','静心 太极与站桩 calm'],
  full:['全身','Full body'],back:['肩背','Shoulders & back'],chest:['胸肩','Chest & shoulders'],
  arms:['手臂','Arms'],hands:['手部','Hands'],torso:['腰腹躯干','Core','躯干 torso'],
  legs:['髋腿','Hips & legs','下肢 大腿'],ankles:['小腿脚踝','Calves & ankles'],
  seated:['坐姿','Seated'],standing:['站姿','Standing'],floor:['垫上','Floor'],
  chair:['稳固无轮座椅','Stable, non-rolling chair','椅子 凳子 座椅'],
  wall:['实墙','Solid wall','墙面 靠墙'],mat:['地垫','Mat','防滑垫 瑜伽垫'],
  long:['长弹力带','Long band','长带'],loop:['环形弹力带','Loop band','环带'],ring:['握力圈','Grip ring'],
});
export const facets = Object.freeze({
  goal:['all','mobility','strength','cardio','calm'],
  part:['all','full','back','chest','arms','hands','torso','legs','ankles'],
  post:['any','seated','standing','floor'], gear:['any','free','long','loop','ring'],
  kit:['chair','wall','mat','long','loop','ring']
});

// 需要手选的动作可被明确加入组合，绝不参与自动推荐、随机替换或换组。
const records = [
  ["stand-shoulder-rolls","Shoulder rolls","mobility","back chest","",false,""],
  ["stand-side-reach","Alternating side reach","mobility","back arms","",false,"back"],
  ["stand-side-bend","Gentle side bends","mobility","torso","",false,"back"],
  ["stand-gentle-march","Easy march","cardio","full legs","",false,"knee quiet"],
  ["seated-chest-open","Seated chest opener","mobility","back chest","chair",false,""],
  ["seated-heel-toe","Seated heel and toe lifts","mobility","ankles","chair",false,""],
  ["seated-knee-extend","Seated leg extensions","mobility","legs","chair",false,"knee"],
  ["seated-knee-lift","Seated knee lifts","mobility","legs","chair",false,"knee"],
  ["seated-turn","Seated trunk turns","mobility","torso","chair",false,"back"],
  ["seated-hand-wave","Open and close hands","mobility","hands","chair",false,"wrist"],
  ["stand-elbow-curl","Alternating curls","mobility","arms","",false,""],
  ["stand-arm-lift","Front arm lifts","mobility","chest arms","",false,""],
  ["band-rotation","Band external rotation","strength","back arms","long",false,"wrist"],
  ["band-open","Band pull-apart","strength","back arms","long",false,"wrist"],
  ["band-low-pull-proto","Low band pull","strength","back arms","long",false,"wrist"],
  ["band-seated","Seated loop knee openings","strength","legs","loop chair",false,"knee"],
  ["wall-heel-rise","Wall-supported heel raises","mobility","ankles","wall",true,"wrist"],
  ["band-side-tap","Wall-supported loop side taps","strength","legs","loop wall chair",true,"knee wrist quiet"],
  ["band-seated-open","Seated long-band pull-apart","strength","back chest","long chair",true,"wrist"],
  ["ring-gentle-squeeze-proto","Grip ring squeeze","strength","hands","ring chair",false,"wrist"],
  ["wall-pushup-proto","Wall push-up","strength","chest arms","wall",true,"wrist"],
  ["floor-pushup-modified-proto","Kneeling push-up","strength","chest arms torso","mat",true,"knee wrist back"],
  ["floor-pushup-standard-proto","Standard push-up","strength","chest arms torso","mat",true,"wrist back"],
  ["standing-pole","Standing meditation","calm","full","",false,"knee"],
  ["standing-pole-60","Standing meditation · 60 s hold","calm","full","",true,"knee"],
  ["standing-pole-90","Standing meditation · 90 s hold","calm","full","",true,"knee"],
  ["tai-chi-24","Tai Chi · 24 forms","calm","full","",false,"knee back"],
  ["baduanjin","Baduanjin · Eight Brocades","calm","full back legs torso arms","",false,"knee back"],
  ["baduanjin-full","Baduanjin · Full counts","calm","full back legs torso arms","",true,"knee back"],
  ["stand-side-tap","Side toe taps","cardio","legs full","",false,"knee quiet"],
  ["stand-heel-tap","Alternating heel taps","cardio","legs ankles","",false,"knee quiet"],
  ["seated-rhythm","Seated rhythm march","cardio","legs","chair",false,"knee"],
  ["seated-wrist-flex","Gentle wrist bends","mobility","hands arms","chair",false,"wrist"],
  ["stand-scapula","Shoulder blade squeeze","mobility","back","",false,""],
  ["seated-forearm","Forearm rotations","mobility","arms","chair",false,"wrist"],
  ["band-curl","Seated band curl","strength","arms","long chair",true,"wrist"],
  ["band-front-raise","Seated band front raise","strength","chest back arms","long chair",true,"wrist"],
  ["band-lateral-raise","Seated band lateral raise","strength","back arms","long chair",true,"wrist"],
  ["band-knee-extend","Seated loop knee extension","strength","legs","loop chair",true,"knee"],
  ["band-march","Seated loop march","strength","legs torso","loop chair",true,"knee quiet"],
  ["band-hip-back","Wall-supported loop hip extension","strength","legs","loop wall chair",true,"wrist back"],
  ["stand-quick-step","Small marching steps","cardio","legs full","",true,"knee quiet"],
  ["stand-step-touch","Low-impact side step","cardio","legs full","",true,"knee quiet"],
  ["stand-mini-squat","Shallow squat","strength","legs torso","",true,"knee"],
  ["stand-palm-press","Isometric palm press","strength","chest arms","",true,"wrist"],
  ["band-chest-press","Seated band chest press","strength","chest arms","long chair",true,"wrist"],
  ["band-triceps","Seated single-arm triceps extension","strength","arms","long chair",true,"wrist"],
  ["band-loop-step","Lateral band walk","strength","legs full","loop chair",true,"knee quiet"]
];
const tools = ['long','loop','ring'];
const clipMap = new Map(COACH_CLIPS.map(c=>[c.clipId,c]));
export const catalog = Object.freeze(records.filter(([id])=>clipMap.has(id)).map(([id,en,goal,body,kit='',manual=false,avoid=''],rank)=>{
  const clip=clipMap.get(id), parts=body.split(' '), needs=kit?kit.split(' '):[];
  // 站姿扶墙侧点在准备时需坐稳套带，不能由座椅反推全程坐姿。
  const post=clip.posture==='seated'?'seated':needs.includes('mat')?'floor':'standing';
  const tool=needs.find(n=>tools.includes(n))||'free';
  const title=clip.title.replace(/（.*?）/g,'');
  const aliases=clip.cameraPreset==='brocade'?['八段錦','导引','气功','气功操','ba duan jin','qigong','eight brocades',...clip.forms.flatMap(f=>[f.name,f.action,f.english])]:[];
  const index=[title,en,id,...aliases,...[goal,...parts,post,tool,...needs].flatMap(k=>names[k])].join(' ').toLowerCase();
  return Object.freeze({id,title,en,clip,rank,goal,parts:Object.freeze(parts),needs:Object.freeze(needs),post,tool,manual,index,
    avoid:Object.freeze(avoid?avoid.split(' '):[])});
}));
const byId = new Map(catalog.map(c=>[c.id,c]));
export const entry = id=>byId.get(id);
export function permissions(ids,preview=false) {
  const allow=new Set(Array.isArray(ids)?ids:[]);
  return new Set(catalog.filter(x=>allow.has(x.id)&&x.clip.reviewStatus!=='rejected'&&
    verifyClipGate(x.clip,{remainingSec:9999,previewUnreviewed:preview,confirmedEquipment:true}).playable).map(x=>x.id));
}

// 只存 ID 和显式选择。未知模板项原样保留用于替换，不以其他动作顶替。
export function practiceDay(now=new Date()){
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(v=>String(v).padStart(2,'0')).join('-');
}
export const GUARDRAIL_KEYS = Object.freeze(['knee', 'wrist', 'back', 'quiet']);
export function guardrailBlocks(x, avoid) {
  return !!x?.avoid?.length && Array.isArray(avoid) && avoid.some(k=>x.avoid.includes(k));
}
export function readPrefs(input){
  const p=input||{}, arr=a=>Array.isArray(a)?a:[], valid=id=>typeof id==='string'&&/^[a-z0-9-]{1,32}$/.test(id);
  return {
    courses:arr(p.courses).filter(c=>validCourse(c)).slice(0,8).map(copyCourse),
    partFirst:p.partFirst===true, legacy:p.legacy===true, track:p.track===true,
    feedbackEnabled:p.feedbackEnabled===true,
    avoid:[...new Set(arr(p.avoid).filter(k=>GUARDRAIL_KEYS.includes(k)))],
    quietDay:practiceDay(),
    quietMoves:p.quietDay===practiceDay()?[...new Set(arr(p.quietMoves).filter(valid))].slice(0,48):[],
    passes:p.quietDay===practiceDay()?arr(p.passes).filter(valid).slice(0,12):[],
    feedback:p.feedbackEnabled===true?arr(p.feedback).filter(r=>valid(r?.id)&&Number.isSafeInteger(r.at)&&r.at>0&&r.at<=8640000000000000&&
      ['fit','rushed','change','none'].includes(r.rating)&&typeof r.practiced==='boolean'&&(r.practiced||r.rating!=='none'))
      .slice(0,12).map(({id,at,rating,practiced})=>({id,at,rating,practiced})):[],
    favorites:[...new Set(arr(p.favorites).filter(valid))].slice(0,40),
    templates:arr(p.templates).filter(a=>Array.isArray(a)&&a.length>=1&&a.length<=3&&a.every(valid)&&new Set(a).size===a.length).slice(0,8).map(a=>a.slice()),
    recent:p.track===true?arr(p.recent).filter(x=>valid(x?.id)&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<=8640000000000000&&
      ['played','skipped'].includes(x.state)).slice(0,12).map(({id,at,state})=>({id,at,state})):[]
  };
}

export function freshFilters(){
  return {goal:'all',part:'all',post:'any',gear:'any',kit:[],supportFree:false,query:'',fav:false,only:false};
}
export function matches(x,f,p){
  return !guardrailBlocks(x,p?.avoid)&&(!f.fav||p.favorites.includes(x.id))&&(f.goal==='all'||x.goal===f.goal)&&
    (f.part==='all'||x.parts.includes(f.part))&&(f.post==='any'||x.post===f.post)&&
    (f.gear==='any'||x.tool===f.gear)&&(!f.supportFree||x.needs.every(n=>tools.includes(n)))&&
    f.query.trim().toLowerCase().split(/\s+/).every(word=>x.index.includes(word));
}

// 单项按毫秒复核。组合按项向上取整，预留换项与末尾缓冲。
// 不可用的条目只能显示原因，不能进入自动组合、替换、启动或下一项。
export const PREPARE=4, TRANSITION=12, RESERVE=7;
export const timeChoices=Object.freeze([45,60,180,300,600,900]);
export const groupPauses=Object.freeze([5,10,15,20,30,45,60]);
export function validCourse(c){
  return c?.v===1&&typeof c.name==='string'&&!!c.name.trim()&&c.name.length<=24&&!/[<>\x00-\x1f\x7f]/u.test(c.name)&&
    groupPauses.includes(c.rest)&&Array.isArray(c.steps)&&c.steps.length>=1&&c.steps.length<=6&&
    c.steps.every(s=>s&&typeof s.id==='string'&&/^[a-z0-9-]{1,32}$/.test(s.id)&&Number.isInteger(s.n)&&s.n>=1&&s.n<=3);
}
export function copyCourse(c){
  return {v:1,name:c.name,rest:c.rest,steps:c.steps.map(s=>({id:s.id,n:s.n}))};
}
export function expandCourse(c){
  return c.steps.flatMap((s,row)=>Array.from({length:s.n},(_,n)=>({id:s.id,row,n:n+1,of:s.n})));
}
export function seriesMessage(course,index){
  const rows=[];
  for(const step of expandCourse(course).slice(index+1)){
    const last=rows.at(-1);
    if(last&&last.row===step.row)last.n++;else rows.push({...step,n:1});
  }
  return course.rest+':'+rows.map(r=>r.n+'*'+r.id).join(',');
}
export function simpleTransition(a,b,confirmed){
  const simple=x=>!!x&&!x.manual&&!x.clip.requiresPerSessionConfirm&&!x.clip.prototypeOnly&&
    ['A_seated','B_standing'].includes(x.clip.category)&&x.tool==='free'&&
    x.needs.every(n=>n==='chair')&&confirmed?.has(x.id);
  return simple(a)&&simple(b)&&a.post===b.post&&a.needs.join(',')===b.needs.join(',');
}

// 限于同一项、相同支点且不需要换带的重复组。换器械、移动脚下固定点、
// 坐下重新套带、地垫及试验片段一律先交回本人确认。宿主独立核对同一白名单。
export function repeatedSetup(a,b,confirmed){
  return !!a && a.id===b?.id && confirmed?.has(a.id) &&
    ['band-curl','band-front-raise','band-lateral-raise','band-seated-open','band-chest-press','band-triceps'].includes(a.id);
}
// 预设是用户这次愿意用于活动的上限。实际休息倒计时独立运行，绝不补时。
export const usableMs=ctx=>Math.max(0,Math.min(ctx.ms-(ctx.eyeMs||0),ctx.budgetMs?ctx.budgetMs-(ctx.spentMs||0):Infinity));
export function assess(x,ctx,filter=true){
  // 目录权限与本人偏好分开。保留被避开的动作名称供替换，绝不放宽开播条件。
  const excluded=x&&guardrailBlocks(x,ctx.prefs?.avoid);
  if(!x||!(ctx.permitted??ctx.allow).has(x.id)||(!excluded&&!ctx.allow.has(x.id)))return {issue:'missing'};
  const ms=requiredMs(x.clip,ctx.rates?.[x.id]||ctx.pct), seconds=Math.ceil(ms/1000);
  const missing=x.needs.filter(k=>!ctx.f.kit.includes(k));
  const setup=ctx.continuing?0:Math.max(0,PREPARE*1000-(ctx.preparedMs||0));
  const totalMs=(seconds+RESERVE)*1000+setup,total=Math.ceil(totalMs/1000);
  const short=Math.max(0,Math.ceil((totalMs-usableMs(ctx))/1000));
  const issue=excluded?'avoid':missing.length?'gear':filter&&(!matches(x,ctx.f,ctx.prefs)||
    (ctx.theme&&!themes[ctx.theme]?.includes(x.id)))?'filter':totalMs>ctx.ms-(ctx.eyeMs||0)?'short':short?'budget':'';
  return {x,issue,missing,short,ms,seconds,total,totalMs};
}
export function checkPlan(ids,ctx){
  const custom=groupPauses.includes(ctx.series);
  const rows=ids.map(id=>assess(entry(id),ctx,!custom));
  const playback=rows.reduce((s,v)=>s+(v.seconds||0),0);
  const repeat=custom?ids.slice(1).filter((id,i)=>id===ids[i]).length:0;
  const intervals=repeat?repeat*ctx.series:0;
  const transitions=TRANSITION*Math.max(0,ids.length-1-repeat)+intervals;
  const prepare=ids.length&&!ctx.continuing?PREPARE:0,tail=ids.length?RESERVE:0,reserve=prepare+tail;
  const totalMs=(playback+transitions+reserve)*1000-Math.min(prepare*1000,ctx.preparedMs||0),total=Math.ceil(totalMs/1000);
  const left=Math.floor((usableMs(ctx)-totalMs)/1000),actualLeft=Math.floor((ctx.ms-(ctx.eyeMs||0)-totalMs)/1000);
  const overBudget=!!ctx.budgetMs&&totalMs>ctx.budgetMs-(ctx.spentMs||0);
  const setupByClip=rows.map(v=>v.x?.needs??[]);
  const setup=[...new Set(setupByClip.flat())], missing=setup.filter(k=>!ctx.f.kit.includes(k));
  const complete=rows.every(v=>!!v.x),avoided=rows.filter(v=>v.issue==='avoid').map(v=>v.x);
  const ok=ids.length>0&&(custom?ids.length<=18:ids.length<=3&&new Set(ids).size===ids.length)&&left>=0&&rows.every(v=>!v.issue);
  return {rows,total,totalMs,left,actualLeft,overBudget,playback,transitions,intervals,prepare,tail,reserve,setup,setupByClip,missing,complete,avoided,ok};
}

export function planCourse(c,ctx){
  const steps=expandCourse(c),ids=steps.map(x=>x.id);
  const plan=checkPlan(ids,{...ctx,series:c.rest,continuing:false});
  return {...plan,steps,ids,ok:plan.ok&&validCourse(c)};
}
// 保持前序与完整动作。按顺序减少最后一组，不从中间删掉站立、换边或卸力阶段。
export function fitCourse(c,ctx){
  if(!validCourse(c))return null;
  const trial=copyCourse(c);
  while(trial.steps.length){
    const plan=planCourse(trial,ctx);
    if(plan.ok)return {course:trial,plan};
    if(--trial.steps.at(-1).n===0)trial.steps.pop();
  }
  return null;
}

// 已存组合最多 3 项。按原顺序枚举完整子集，先看能保留几项，再优先靠前的动作。
// 手选、器材、速度和确认的约束始终来自实时目录，不接受收藏中保存的时长或权限。
export function fitSet(ids,ctx){
  if(!Array.isArray(ids)||!ids.length||ids.length>3||new Set(ids).size!==ids.length)return null;
  const original=checkPlan(ids,ctx);
  let kept=[],plan=null;
  for(let mask=(1<<ids.length)-1;mask>0;mask--){
    const selected=ids.filter((_,i)=>mask&(1<<(ids.length-i-1)));
    if(selected.length<=kept.length||selected.some(id=>entry(id)?.manual))continue;
    const next=checkPlan(selected,ctx);
    if(next.ok){kept=selected;plan=next;}
  }
  const skipped=ids.map((id,i)=>({id,...original.rows[i]})).filter(row=>!kept.includes(row.id));
  return {original,kept,plan,skipped};
}

export const themes = Object.freeze({
  drawing:['seated-forearm','seated-hand-wave','stand-shoulder-rolls','stand-scapula','seated-wrist-flex'],
  meeting:['seated-hand-wave','seated-forearm','seated-wrist-flex','seated-rhythm'],
  lab:['stand-shoulder-rolls','stand-scapula','stand-side-tap','stand-heel-tap'],
  writing:['seated-hand-wave','seated-wrist-flex','seated-forearm','stand-scapula','stand-shoulder-rolls','stand-side-reach'],
  shift:['stand-shoulder-rolls','stand-gentle-march','stand-side-tap','stand-heel-tap','stand-side-bend'],
  easy:['stand-scapula','stand-arm-lift','stand-shoulder-rolls','stand-elbow-curl','stand-side-bend'],
  bands:['band-rotation','band-open','band-low-pull-proto','band-seated','band-side-tap','band-seated-open',
    'band-curl','band-front-raise','band-lateral-raise','band-knee-extend','band-march','band-hip-back','band-chest-press','band-triceps','band-loop-step'],
  calm:['baduanjin','baduanjin-full','tai-chi-24','standing-pole','standing-pole-60','standing-pole-90','stand-scapula','seated-chest-open','seated-wrist-flex'],
  cardio:['stand-heel-tap','stand-side-tap','stand-gentle-march','seated-rhythm','stand-quick-step','stand-step-touch']
});
// 用户明确选时间时改变候选的侧重点，余时缩短时仍逐条重查。收藏和专题优先。
const timePicks={
  45:['stand-scapula','stand-side-reach','seated-wrist-flex'],
  60:['stand-heel-tap','stand-side-bend','stand-shoulder-rolls'],
  180:['baduanjin','standing-pole','stand-shoulder-rolls'],
  300:['tai-chi-24','baduanjin','standing-pole']
};
export function timeTier(ctx){
  // 窗口刚打开时已用去若干秒。只改变优先次序，不扩大预算。
  const seconds=usableMs(ctx)/1000;
  if(!ctx.budgetMs)return seconds>=420?900:seconds>=210?300:seconds>=90?180:seconds>=50?60:45;
  return seconds>180?300:seconds>60?180:seconds>45?60:45;
}
const restPicks={
  ...timePicks,180:['stand-heel-tap','stand-shoulder-rolls','stand-scapula'],
  300:['stand-gentle-march','stand-scapula','stand-side-bend'],
  900:['baduanjin','tai-chi-24','standing-pole']
};
// 推荐只消费已通过手选、许可、场地、当日隐藏和本人筛选的列表。
// 仍留一段自由休息，不自动补满余时，不为凑组合改变姿势、器材或倍速。
export function shortPick(ctx,auto){
  const first=auto[0];
  if(!first)return [];
  const ids=[first.id],tier=timeTier(ctx);
  if(ctx.budgetMs||ctx.theme||ctx.f.fav||ctx.prefs.favorites.includes(first.id)||
     tier!==180&&tier!==300||first.needs.length||first.clip.requiresPerSessionConfirm)return ids;
  const n=tier===180?2:3;
  for(const x of auto.slice(1)){
    if(ids.length>=n)break;
    if(x.post!==first.post||x.needs.length||x.manual||x.clip.requiresPerSessionConfirm)continue;
    const p=checkPlan(ids.concat(x.id),ctx);
    if(p.ok&&p.actualLeft>=20)ids.push(x.id);
  }
  return ids;
}
function switchCost(a,b){return !b?0:(a.post!==b.post?2:0)+(a.tool!==b.tool?1:0);}
export function suggest(ctx){
  const {f,prefs,allow,theme}=ctx, themed=themes[theme]||null;
  const today=prefs.quietDay===practiceDay();
  const picks=(ctx.budgetMs?timePicks:restPicks)[timeTier(ctx)]||[];
  const list=catalog.filter(x=>allow.has(x.id)&&matches(x,f,prefs)&&(!themed||themed.includes(x.id))).map(x=>assess(x,ctx));
  const score=({x,seconds})=>{
    const recent=prefs.recent.findIndex(r=>r.id===x.id);
    const fav=prefs.favorites.includes(x.id);
    // 首次优先简单短项，收藏优先，开启记录后降低近期重复。
    const priority=themed?themed.indexOf(x.id):picks.indexOf(x.id);
    const rank=themed?priority*270:priority<0?0:-380+priority*85;
    const response=prefs.feedbackEnabled&&prefs.feedback?.slice(0,3).find(v=>v.id===x.id);
    const preference=response?.rating==='change'?800:response?.rating==='rushed'?110:0;
    const sedentary=(ctx.sedentaryRounds>=2||ctx.lastFocusMinutes>=45)&&!themed&&!ctx.budgetMs;
    const relief=sedentary&&(x.parts.includes('back')||x.parts.includes('hands')||x.id==='seated-wrist-flex'||x.id==='seated-forearm')&&x.goal==='mobility'&&x.post!=='floor'?-140:0;
    return rank+preference+relief+(fav?(themed||ctx.budgetMs?-150:-440):0)+(recent<0?0:(12-recent)*8)+
      (x.tool==='free'?0:30)+(x.post==='floor'?20:0)+(x.goal==='mobility'?0:6)+(picks.length?Math.min(seconds,40):seconds);
  };
  list.sort((a,b)=>Number(!!a.issue)-Number(!!b.issue)||score(a)-score(b)||a.x.rank-b.x.rank);
  const auto=list.filter(v=>!v.issue&&!v.x.manual&&(!today||!prefs.quietMoves?.includes(v.x.id))).map(v=>v.x);
  if(today&&prefs.passes?.length>=2){
    const less=x=>Number(prefs.passes.filter(id=>id===x.id).length>=2);
    auto.sort((a,b)=>less(a)-less(b));
  }
  const turn=Math.max(0,ctx.rotation|0)%Math.max(1,auto.length);
  auto.push(...auto.splice(0,turn));
  return {list,auto};
}
export function arrange(ctx,pool=suggest(ctx).auto){
  const ids=[],limit=Math.min(3,Math.max(1,ctx.limit||2));
  const budget=usableMs(ctx);
  let left=budget/1000-RESERVE-(ctx.continuing?0:PREPARE);
  let rest=pool.slice();
  while(ids.length<limit&&rest.length){
    const prev=entry(ids[ids.length-1]);
    rest.sort((a,b)=>switchCost(a,prev)-switchCost(b,prev));
    const i=rest.findIndex(x=>!ids.includes(x.id)&&!x.manual&&!assess(x,ctx).issue&&clipSeconds(x.clip,ctx.rates?.[x.id]||ctx.pct)<=left);
    if(i<0)break;
    const x=rest.splice(i,1)[0];
    ids.push(x.id);
    left-=clipSeconds(x.clip,ctx.rates?.[x.id]||ctx.pct)+TRANSITION;
  }
  return ids;
}
export function swapOptions(ids,index,ctx){
  if(!Number.isInteger(index)||index<0||index>=ids.length)return [];
  const prior=entry(ids[index]);
  return suggest(ctx).auto.filter(x=>{
    if(ids.includes(x.id)||prior&&x.tool!==prior.tool)return false;
    const candidate=ids.slice(); candidate[index]=x.id;
    return checkPlan(candidate,ctx).ok;
  });
}

// 显式手选替代项。其他行缺器材、ID 已失效时允许逐项修复；开始仍需整组全部通过。
export function replacements(ids,index,ctx){
  if(!Number.isInteger(index)||index<0||index>=ids.length)return [];
  const old=entry(ids[index]),original=checkPlan(ids,ctx);
  const rows=suggest(ctx).list.filter(({x,issue})=>!issue&&!ids.includes(x.id)&&(!old||x.tool===old.tool));
  const options=[];
  for(const {x,seconds} of rows){
    const next=ids.slice();next[index]=x.id;
    const plan=checkPlan(next,ctx);
    if(plan.left<0&&plan.total>=original.total)continue;
    const sameBody=old&&x.parts.some(k=>old.parts.includes(k));
    options.push({x,seconds,next,plan,score:(plan.ok?0:1000)+(sameBody?0:120)+
      (old&&old.post!==x.post?50:0)+(x.manual?40:0)+seconds});
  }
  return options.sort((a,b)=>a.score-b.score);
}
