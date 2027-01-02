// SPDX-License-Identifier: MPL-2.0
// 只编排内置动作的固定短句。at 一律指原动画秒数，播放位置已由主时钟换算过速度。
import { COACH_LINES } from './coachlines.js';
import { getClipById, resolveSideState } from './coachclips.js';
import { demoSpeed, realDurationBetween, sourceOffset } from './coachcatalog.js';

const hasLine = id => Object.prototype.hasOwnProperty.call(COACH_LINES, id);

// 节拍依据当前提示段原片帧，变速、暂停和重看时不另起一只时钟。
// 只为能辨认展开与回程的动作配对。快节奏、静持和连续套路保持自然呼吸。
export function breathPhase(sample, speedPct=100) {
  if(sample.phase!=='active')return 'rest';
  const i=sample.cueFrameIndex??sample.keyframeIndex;
  if(!Number.isInteger(i))return 'rest';
  let inhale;
  switch(sample.clipId){
    case 'stand-scapula':inhale=i%2===1;break;
    case 'seated-chest-open':
    case 'stand-shoulder-rolls':inhale=i%2===0;break;
    case 'seated-turn':case 'stand-side-bend':inhale=i%2===0;break;
    case 'wall-heel-rise':inhale=i%3===0;break;
    case 'band-seated-open':inhale=i%3===1;break;
    case 'band-curl':case 'band-lateral-raise':case 'band-front-raise':
    case 'band-knee-extend':case 'band-march':
    case 'band-chest-press':case 'stand-palm-press':
      inhale=(i-1)%4>=2;break;
    case 'stand-mini-squat':inhale=(i-1)%4<2;break;
    // 后伸的每侧为三帧展开、两帧回落，左右换侧仍沿用原片节拍。
    case 'band-hip-back':inhale=(i-1)%5>=3;break;
    case 'band-triceps':inhale=(i-1)%6>=3;break;
    case 'band-rotation':case 'band-seated':case 'band-open':
      if(i%2===0)return 'rest';
      inhale=i%4===3;break;
    default:return 'rest';
  }
  // 两端慢放和快速档都不要求刻意配合过长或过密的呼吸。
  if(speedPct<100&&sample.clipId.startsWith('band-'))return 'rest';
  if(speedPct>180&&sample.clipId==='stand-shoulder-rolls')return 'rest';
  return inhale?'inhale':'exhale';
}

// 在重复的同一行内连续计数。左右交替、套路、跳过的组、超过词库上限的组合保持组内计数。
function linkRepetitions(events,run){
  if(!Number.isInteger(run?.n)||!Number.isInteger(run.of)||run.n<=1||run.n>run.of||run.of>3)return;
  const beats=events.filter(e=>e.kind==='count');
  if(beats.length*run.of>12||!beats.length||beats.some((e,i)=>e.id!=='coach-'+(i+1)))return;
  const offset=(run.n-1)*beats.length;
  for(let i=0;i<beats.length;i++)beats[i].id='coach-'+(offset+i+1);
}

// 用于给鼓励、响铃等低优先级提示留白。只做排期估算，不用它驱动动作或判断是否练完。
export function estimateCueSeconds(id, english = false) {
  if (!hasLine(id)) return 0;
  const text = COACH_LINES[id][english ? 1 : 0];
  const syllables = english ? text.trim().split(/\s+/).length : text.replace(/[，。！？、：\s]/g, '').length;
  const breaks = (text.match(english ? /[,.!?]\s/g : /[，。！？、：](?=.)/g) || []).length;
  return Math.max(.75, .34 + syllables / (english ? 2.95 : 4.65) + breaks * .11);
}

// 两个开关同时开启时，方向和次数共用一次短播报。左右始终以练习者为准。
// 只读取已登记的片段。标题、计划文字和用户输入均无法变成朗读内容。
export function buildGuide(clip, { mirrored = true, speedPct = 100, nextClip = null,
  counts = true, technique = true, announceNext = true, english = false, cueMs = null,
  offsetMs=0, density=0, voiceStyle='settings', announceForms=true,repeat=null } = {}) {
  const spec = getClipById(clip?.clipId);
  const voiceKey=id=>id==='baduanjin-full'?'baduanjin':id?.startsWith('standing-pole')?'standing-pole':id;
  const voiceId=voiceKey(spec?.clipId);
  if (!spec || !hasLine('coach-tip-' + voiceId)) return [];
  const { clipId, keyframes: frames, durationSec, prepSec, activeSec } = spec;
  const result = [];
  if(voiceStyle==='mute'||voiceStyle==='visual')return result;
  const sidesOnly=voiceStyle==='sides';
  if(voiceStyle==='no-count'||sidesOnly)counts=false;
  if(sidesOnly){technique=true;announceNext=false;}
  const add = (at, key, kind) => {
    const id = 'coach-' + key;
    if (hasLine(id) && Number.isFinite(at) && at >= 0 && at < durationSec)
      result.push({ at, id, kind, slot:kind==='next'?'next':'motion-'+at });
  };
  const tip = (at, number = 1) => {
    if (technique && !sidesOnly) add(at, 'tip-' + voiceId + (number > 1 ? '-' + number : ''), 'technique');
  };
  const beat = (at, number, sideFrame = null) => {
    const side = resolveSideState(sideFrame?.userSide, mirrored).userSide;
    const saySide = technique && (side === 'left' || side === 'right');
    if (counts) add(at, (saySide ? side + '-' : '') + number, 'count');
    else if (saySide) add(at, side, 'side');
  };
  const t = i => frames[i].t;
  const exit = prepSec + activeSec;
  tip(0);

  switch (clipId) {
    case 'stand-quick-step':
      // 每段是连续小步，不把段数说成步数。
      tip(9,2);tip(39,3);
      break;
    case 'stand-step-touch':
    case 'stand-mini-squat':
    case 'stand-palm-press':
    case 'band-chest-press':
    case 'band-triceps':
    case 'band-loop-step':
      for(let i=0;i<4;i++)beat(4+i*10,i+1,
        ['stand-step-touch','band-triceps','band-loop-step'].includes(clipId)?{userSide:i%2?'right':'left'}:null);
      tip(9,2);
      tip(clipId==='band-triceps'?29:39,3);
      break;
    case 'baduanjin-full':
      for(const f of spec.brocadeCues){
        const side=f.side==='left'||f.side==='right';
        if(sidesOnly){if(side)add(f.at,f.side,'side');continue;}
        if(f.form<0||f.form===7||f.rep===1&&technique){tip(f.at,f.tip);continue;}
        // 八段锦按每侧单独数。旧音频包缺少左右数字时，宿主只读同侧方向。
        if(counts&&density!==1&&(!side||!technique||hasLine('coach-'+f.side+'-'+f.rep)))beat(f.at,f.rep,{userSide:f.side});
        else if(side&&technique)add(f.at,f.side,'side');
      }
      break;
    case 'band-curl':
    case 'band-front-raise':
    case 'band-lateral-raise':
    case 'band-knee-extend':
    case 'band-march':
    case 'band-hip-back':
      // 跟随实际动作的发力帧；回程提示避开换边拍点。
      frames.filter(f=>f.beat&&f.phase==='active').forEach((f,i)=>{
        beat(f.t,i+1,f);
        if(i===0||i===2)tip(f.t+5,i===0?2:3);
      });
      break;
    case 'wall-heel-rise':
      tip(4,2);
      for(let i=0;i<4;i++)beat(8+i*6,i+1);
      tip(exit,3);
      break;
    case 'band-side-tap':
      tip(5,2);
      for(const [i,frame] of frames.filter(f=>f.beat&&f.phase==='active').entries())beat(frame.t,i+1,frame);
      tip(exit,3);
      break;
    case 'band-seated-open':
      tip(5,2);
      for(let i=0;i<3;i++){beat(10+i*10,i+1);tip(15+i*10,3);}
      break;
    case 'baduanjin':
      if(sidesOnly){
        for(const at of [24,44,60,86,112])add(at,'left','side');
        for(const at of [34,52,68,76,122])add(at,'right','side');
        break;
      }
      // 起势和收势之间依照八式实际换边发口令，不按有氧动作计数。
      [8,24,34,44,52,60,68,76,86,96,112,122,132,148].forEach((at,i)=>tip(at,i+2));
      break;
    case 'stand-side-tap':
    case 'stand-heel-tap':
      frames.filter(f=>f.beat).forEach((f,i)=>beat(f.t,i+1,f));
      break;
    case 'seated-rhythm':
    case 'seated-wrist-flex':
    case 'seated-forearm':
    case 'stand-scapula':
    case 'seated-knee-extend':
    case 'seated-knee-lift':
    case 'seated-turn':
    case 'seated-hand-wave':
    case 'stand-elbow-curl':
    case 'stand-arm-lift':
    case 'stand-side-reach':
    case 'stand-side-bend': {
      // 短课每次有发力与回程两帧。只报发力帧，回程和两端就位均不计数。
      const active = frames.filter(frame => frame.phase === 'active');
      for (let i = 0; i < active.length; i += 2) beat(active[i].t, 1 + i / 2, active[i]);
      break;
    }
    case 'seated-chest-open':
    case 'stand-shoulder-rolls':
      tip(t(1) / 2, 2);
      beat(t(1), 1);
      tip(t(2), 3);
      beat(t(3), 2);
      tip(t(4), 3);
      break;
    case 'seated-heel-toe':
      // 左右各抬跟一次，最后双脚同时勾脚尖一次。旧动画在标注帧之前已开始抬脚。
      beat(t(1) / 2, 1, frames[1]);
      tip(t(1), 2);
      beat(t(2), 2, frames[3]);
      tip(t(3), 2);
      tip(t(4), 3);
      beat(t(5) - 1, 3);
      tip(t(5) + 2, 2);
      break;
    case 'stand-gentle-march':
      // 抬脚标记在最高点，前一帧脚刚离地，此时提示动作方向。
      for (let i = 2; i <= 8; i += 2) beat(t(i - 1), i / 2, frames[i]);
      tip(t(2), 2);
      break;
    case 'wall-pushup-proto':
      tip(t(1) / 2, 2);
      for (const i of [1, 3]) {
        tip(t(i), 3);
        beat(t(i) + 5, i === 1 ? 1 : 2);
        tip(t(i + 1), 4);
      }
      break;
    case 'band-low-pull-proto':
      tip(t(1) - 5, 2);
      beat(t(1), 1);
      tip(t(2), 3);
      beat(t(3), 2);
      tip(t(4), 3);
      break;
    case 'band-rotation':
    case 'band-open':
    case 'band-seated':
      tip(t(1) - 5, 2);
      beat(t(1), 1);
      tip(t(3), 3);
      beat(t(5), 2);
      tip(t(7), 3);
      break;
    case 'ring-gentle-squeeze-proto':
      beat(t(1) / 2, 1, frames[1]);
      tip(t(1), 2);
      tip(t(2), 3);
      beat(t(3), 2, frames[3]);
      tip(t(4), 2);
      break;
    case 'floor-pushup-modified-proto':
    case 'floor-pushup-standard-proto':
      // 侧面地面示范从支撑位开始，切换支撑和起身阶段都不属于重复次数。
      tip(6, 2);
      tip(prepSec, 3);
      tip(25, 4);
      tip(exit, 5);
      break;
    case 'standing-pole-60':
    case 'standing-pole-90':
    case 'standing-pole':
      tip(t(1), 2);
      tip(t(3), 3);
      tip(t(6), 4);
      tip(exit, 5);
      break;
    case 'tai-chi-24':
      // 固定口令逐式对齐动画，不朗读用户输入或重复计数。
      if(announceForms)spec.forms.forEach((form,i)=>tip(form.at,i+2));
      break;
  }

  const next = typeof nextClip === 'string' ? nextClip : nextClip?.clipId;
  if (announceNext && next && getClipById(next)) {
    // 短课的收势只有四秒。其他课先留出放松、卸力的空隙，下一项仅预告，不切换动作。
    const at = exit + Math.max(0, Math.min(5, spec.exitSec - 4));
    add(at, 'next-' + voiceKey(next), 'next');
  }
  result.sort((a, b) => a.at - b.at);
  if(repeat?.id===clipId&&!spec.forms&&frames.every(f=>!['left','right'].includes(f.userSide)))linkRepetitions(result,repeat);
  // 关键提示保留起势、换边和新动作入口。八段锦的每次变换都有独立要领。
  const release=e=>e.kind==='technique'&&(e.at>=exit ||
    ['stand-quick-step','stand-step-touch','stand-mini-squat','stand-palm-press','band-chest-press','band-triceps','band-loop-step'].includes(clipId)&&e.id.endsWith('-3'));
  if(density===1&&voiceId!=='baduanjin'&&voiceId!=='tai-chi-24'){
    for(let i=result.length-1;i>=0;i--)
      if(result[i].kind==='technique'&&result[i].at>0&&!release(result[i]))result.splice(i,1);
  }
  // 计数和换边的拍点不移动。只把下项预告适当前移到最后一次收回动作。
  const pct=demoSpeed(spec,speedPct);
  const duration=id=>Number.isInteger(cueMs?.[id]) && cueMs[id]>=80 && cueMs[id]<=18000
      ? cueMs[id] : Math.ceil(estimateCueSeconds(id,english)*1000);
  // 时间轴保存原片坐标，预算与校准都按实际毫秒，跨准备／重复／收尾边界时也保留反应时间。
  const margin=180;
  const delta=(from,to)=>realDurationBetween(spec,Math.round(from*1000),Math.round(to*1000),pct);
  const step=(from,ms)=>sourceOffset(spec,from*1000,ms,pct)/1000;
  const sideId=e=>e.id.match(/^coach-(left|right)(?:-\d)?$/)?.[1];
  // 换侧与卸力优先于下一项预告。鼓励永远只使用空余时段。
  const rank=e=>sideId(e)?5:release(e)?4:e.kind==='next'?3:e.kind==='technique'?2:1;
  result.sort((a,b)=>a.at-b.at||rank(b)-rank(a));
  for(let i=result.length-1;i>0;i--)if(result[i].at===result[i-1].at)result.splice(i,1);
  // 快档两组各 6 次，较长的两位数可能挤掉下一拍。只利用同组计数之间的余量，
  // 避开换边和要领，留 42ms 调度时间；字幕仍按原拍点，校准偏移也从原拍点算起。
  for(let i=1;i<result.length;i++){
    const prev=result[i-1],e=result[i];
    if(!/^coach-(?:[7-9]|1[01])$/.test(prev.id)||!/^coach-(?:[89]|1[0-2])$/.test(e.id))continue;
    const minMs=Math.ceil(duration(prev.id)/1.38)+margin+42;
    if(delta(prev.at,e.at)>=minMs)continue;
    const shifted=step(prev.at,minMs);
    if(delta(e.at,shifted)>300||delta(shifted,result[i+1]?.at??durationSec)<350+margin)continue;
    e.anchor=e.at;e.at=shifted;
  }
  const tail=result.at(-1);
  if(tail?.kind==='next'){
    const prev=result.at(-2);
    const floor=step(exit,-850);
    const minimum=id=>Math.ceil(duration(id)/1.38)+margin+10;
    const latest=step(durationSec,-minimum(tail.id));
    const first=prev=>Math.max(floor,prev?step(prev.at,minimum(prev.id)):0);
    if(first(prev)>latest&&prev&&prev.kind==='count'&&!sideId(prev)&&prev.at>=floor)result.splice(-2,1);
    const earliest=first(result.at(-2));
    // 宿主单条音频最多开放九秒。超长预告宁可不播，也不遮住卸力与换边。
    if(earliest>latest || minimum(tail.id)>9000)result.pop();
    else tail.at=Math.min(latest,Math.max(earliest,tail.at));
  }
  for(let i=result.length-1;i>=0;i--){
    const cue=result[i];
    const windowMs=Math.min(9000,delta(cue.at,result[i+1]?.at??durationSec));
    if(cue.at===0 && cue.kind==='technique' && duration(cue.id)+margin>windowMs &&
       hasLine(cue.id+'-9') && duration(cue.id+'-9')<duration(cue.id))
      cue.id+='-9';
    const side=sideId(cue);
    if(side&&cue.kind==='count'&&duration(cue.id)>1.35*(windowMs-margin)&&hasLine('coach-'+side)&&
       duration('coach-'+side)<duration(cue.id)){
      cue.id='coach-'+side;cue.kind='side';
    }
    if(duration(cue.id)>1.4*(windowMs-margin)&&!side&&!release(cue)&&cue.kind!=='next'&&voiceId!=='baduanjin'){
      // 过长的普通提示不强行压缩或抢占下一拍。起势若有专用短句，则已在前面替换。
      result.splice(i,1);continue;
    }
    cue.playMs=Math.min(duration(cue.id),Math.max(350,windowMs-margin));
  }
  // 偏移按实际毫秒设置，不随示范速度放大。先给整句话留下空间，再向目标拍点靠拢。
  const offset=Math.max(-300,Math.min(300,Math.round(Number(offsetMs)||0)));
  if(offset){
    const move=(e,at)=>{e.anchor??=e.at;e.at=Math.round(at)/1000;};
    const advance=(pos,ms)=>sourceOffset(spec,pos,ms,pct);
    if(offset<0){
      let edge=0;
      for(const e of result){
        const intended=Math.round(e.at*1000);
        const start=Math.min(intended,Math.max(edge,advance(Math.round((e.anchor??e.at)*1000),offset)));
        move(e,start);edge=Math.ceil(advance(Math.round(start),e.playMs+margin));
      }
    }else{
      let edge=durationSec*1000;
      for(let i=result.length-1;i>=0;i--){
        const e=result[i], intended=Math.round(e.at*1000);
        edge=Math.max(intended,Math.min(Math.floor(advance(edge,-e.playMs-margin)),advance(Math.round((e.anchor??e.at)*1000),offset)));
        move(e,edge);
      }
    }
  }
  return result;
}
