// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CoachController} from '../../src/walk/coach.js';
import {permissions,readPrefs,freshFilters,suggest,shortPick,checkPlan,simpleTransition,repeatedSetup,entry} from '../../src/walk/coachcatalog.js';
import {catalog,DEMO_SPEEDS,demoSpeed,realDurationBetween,sourceOffset} from '../../src/walk/coachcatalog.js';
// The desktop loader, offline phone pages and browser catalog must agree about each clip.
const savedWindow=globalThis.window;
globalThis.window={};
await import('../../mobile/www/moves.js');
const mobile=globalThis.window.ForestMoves;
if(savedWindow===undefined)delete globalThis.window;else globalThis.window=savedWindow;
assert.equal(mobile.length,catalog.length);
assert.equal(new Set(mobile.map(m=>m.id)).size,mobile.length);
const gear={chair:'stable seat',wall:'wall',mat:'mat',ring:'grip ring',long:'long band',loop:'loop band'};
for(const m of mobile){
  const item=catalog.find(x=>x.id===m.id);
  assert.ok(item?.clip&&m.tip&&m.tipEn&&m.gear&&m.gearEn&&m.en,m.id);
  assert.equal(m.kind,item.goal,m.id);
  assert.equal(m.title,item.title,m.id);
  assert.equal(m.seconds,item.clip.durationSec,m.id);
  for(const [k,label] of Object.entries(gear))assert.equal(item.needs.includes(k),m.gearEn.toLowerCase().includes(label),m.id+' '+k);
}
console.log('PASS shared training fields, duration and equipment for '+mobile.length+' moves');
const cueMs=JSON.parse(readFileSync(new URL('durations.txt',import.meta.url),'utf8'));
assert.equal(Object.keys(cueMs).length,233);
let emitted=0,expected=0,maxLate=0,plays=0;
function host(clip,pct=160,offset=0,mirrored=true,english=false){
 const events=[];const a=new CoachController({send:(...parts)=>events.push(parts)});
 const speed=demoSpeed(clip,pct);
 Object.assign(a,{selectedClip:clip,voiceStyle:'settings',density:0,voiceAvailable:true,voiceOn:true,
  mirrored,speechEnglish:english,cueMs:english?{}:cueMs,cueOffsetMs:offset,guideTechnique:true,guideCounts:true,guideNext:true,
  view:'player',active:true,encourageOn:true,cheerIndex:0,playId:1,speedPct:speed,previewPct:speed,
  machine:{playheadMs:0,speedPct:speed,mode:'play',clipDurationMs:clip.durationSec*1000,restSession:71,
   getDisplayRemainingMs:()=>800000},
  playFence:true,canWarm:true,commandSeq:0,_syncTopButtons:()=>{}});
 const step=ms=>{a.machine.playheadMs=ms;a._renderVoice(clip,ms/1000)};
 a._prepareGuide(true);return {a,events,step};
}
for(const {clip,id} of catalog)for (const speed of DEMO_SPEEDS)for(const mirrored of [true,false])for(const en of [true,false])for(const offset of [-300,0,300]){
 const {a,events,step}=host(clip,speed,offset,mirrored,en),track=a.guideTrack;
 if(!track){assert(false,id+' guide empty');}
 expected+=track.events.length;plays++;
 // 模拟 30 Hz 动作时钟。只拦截页面发送的指令，不连接声音设备或在线模型。
 const last=realDurationBetween(clip,0,clip.durationSec*1000,speed);
 for(let i=0;i*1000/30<last;i++){
   const at=Math.floor(sourceOffset(clip,0,i*1000/30,speed));
   step(at);
 }
 const cues=events.filter(e=>e[1]==='guide');
 assert.equal(cues.length,track.events.length,'missed cue '+[id,speed,offset,en]);
 const hints=new Set();
 let seq=0;
 for(const event of events){
   assert(+event.at(-1)>seq);seq=+event.at(-1);
   if(event[1]==='warm'){
     const ids=event.slice(4,-2);
     assert(ids.length>=1&&ids.length<=3);
     ids.forEach(k=>hints.add(k));
   }else if(event[1]==='guide'){
     assert(hints.has(event[4]),'guide must be prewarmed: '+event[4]);
   }
 }
 const stamps=new Set();
 for(let i=0;i<cues.length;i++){
   const [_,cmd,session,clipId,cue,at,until,shown,plan,anchor]=cues[i];
   assert.equal(cue,track.events[i].id);
   assert.equal(clipId,id);assert(!stamps.has(at));stamps.add(at);
   let lag=realDurationBetween(clip,+at,+shown,speed);
   assert(lag>=0&&lag<=35,id+' late '+lag);maxLate=Math.max(maxLate,lag);
   assert(Math.abs(realDurationBetween(clip,+at,+anchor,speed))<=301);
   assert(+plan<=realDurationBetween(clip,+shown,+until,speed)-150);
   emitted++;
 }
}
console.log('PASS 30 Hz synthetic clock, '+plays+' sessions, '+emitted+'/'+expected+' on-time events, largest simulated dispatch delay '+maxLate+' ms');
console.log('PASS 233 measured audio durations');
const c=catalog.find(x=>x.id==='band-march').clip;
const {a,events,step}=host(c);
step(0);step(4050);
let cues=()=>events.filter(e=>e[1]==='guide');
assert.equal(cues().length,2);
const notched=()=>cues().map(e=>e[4]);
assert.equal(notched()[1],'coach-left-1');
a.machine.mode='paused';step(14000);assert.equal(cues().length,2);
a.machine.mode='play';a.machine.speedPct=100;a._prepareGuide(false);step(14050);assert.equal(cues().length,2);
step(24020);assert.equal(notched().at(-1),'coach-left-3');
a.machine.hidden=true;step(34010);assert(!notched().includes('coach-right-4'));
a.machine.hidden=false;a._prepareGuide(false);step(34200);assert(!notched().includes('coach-right-4'));
a.silentCaption({playId:0,restSession:71});assert(!a.largeText);
a.silentCaption({playId:1,restSession:70});assert(!a.largeText);
a.silentCaption({playId:1,restSession:71});assert(a.largeText);
a.machine.playheadMs=0;a.playId=2;a.largeText=false;a._prepareGuide(true);step(10);step(4000);
assert.equal(notched().filter(x=>x==='coach-left-1').length,2);
a.silentCaption({playId:1,restSession:71});assert(!a.largeText);
console.log('PASS pause, speed change, hidden and re-entry, current playId-only large caption fallback');
const ids=catalog.map(c=>c.id),allow=permissions(ids,true);
const quick=(ms,extra={})=>{
 const ctx={ms,allow,pct:160,prefs:readPrefs(),f:freshFilters(),rates:{},...extra};
 const selected=shortPick(ctx,suggest(ctx).auto);
 assert.ok(selected.every(id=>!entry(id).manual&&allow.has(id)));
 const plan=checkPlan(selected,ctx);
 assert.ok(!selected.length||plan.ok);
 return [selected,plan.total];
};
assert.equal(quick(45000,{eyeMs:20000})[0].length,0);
assert.equal(quick(30000)[0].length,0);
assert.deepEqual(quick(180000),[['stand-heel-tap','stand-shoulder-rolls'],68]);
assert.ok(new Set([45,60,180,300,900].map(t=>quick(t*1000)[0].join(','))).size>=3);
assert.equal(quick(300000,{prefs:readPrefs({favorites:['stand-scapula']})})[0][0],'stand-scapula');
assert.equal(quick(300000,{theme:'meeting'})[0].length,0);
assert.ok(simpleTransition(entry('stand-scapula'),entry('stand-heel-tap'),allow));
assert.ok(!simpleTransition(entry('stand-scapula'),entry('stand-heel-tap'),new Set(['stand-scapula'])));
assert.ok(repeatedSetup(entry('band-curl'),entry('band-curl'),allow));
assert.ok(!repeatedSetup(entry('band-curl'),entry('band-seated-open'),allow));
assert.ok(!repeatedSetup(entry('band-side-tap'),entry('band-side-tap'),allow));
assert.ok(!repeatedSetup(entry('band-curl'),entry('band-curl'),new Set()));
console.log('PASS V197 short break recommendations, time limits, familiar actions and band repeats');
// v1.99.6 Route B checks: body guardrails, sedentary boost, 1-12 cues, and audio cue helpers
const {COACH_LINES}=await import('../../src/walk/coachlines.js');
for(let n=1;n<=12;n++)assert.ok(Array.isArray(COACH_LINES['coach-'+n])&&COACH_LINES['coach-'+n].length===2,'missing coach-'+n);
const guardedCtx={ms:300000,allow,pct:160,prefs:readPrefs({avoid:['knee','wrist','back','quiet']}),f:freshFilters(),rates:{}};
const guarded=suggest(guardedCtx).auto.map(x=>x.id);
assert.ok(!guarded.includes('stand-mini-squat')&&!guarded.includes('stand-gentle-march')&&!guarded.includes('seated-wrist-flex')&&!guarded.includes('stand-side-bend'),'body guardrails block restricted moves');
const deskCtx={ms:300000,allow,pct:160,prefs:readPrefs(),f:freshFilters(),rates:{},sedentaryRounds:3,lastFocusMinutes:55};
const deskTop=suggest(deskCtx).auto[0];
assert.ok(deskTop&&deskTop.parts.some(p=>['neck','shoulders','wrists','back'].includes(p)),'sedentary boost prioritizes upper-body/desk relief');
const {CoachCueAudio}=await import('../../src/walk/coach.js');
const cueAudio=new CoachCueAudio({muted:false});
assert.equal(cueAudio.countdownTick(3),true);
assert.equal(cueAudio.breathCue(true),true);
assert.equal(cueAudio.finishChime(),true);
cueAudio.setAmbience(true,false);
const toggle=()=>CoachController.prototype.toggleAudio.call({audio:cueAudio,_syncTopButtons(){},_savePref(){}});
toggle();toggle();
assert.equal(cueAudio.muted,false);
assert.equal(cueAudio.ambienceOn,false,'unmuting cue sounds must not enable wind');
cueAudio.setAmbience(false);
cueAudio.dispose();
console.log('PASS V1996 guardrails, sedentary boost, 1-12 cues and audio cue helpers');
{
  const {CourseDesk}=await import('../../src/walk/coachcourses.js');
  const {guardrailBlocks,expandCourse,planCourse}=await import('../../src/walk/coachcatalog.js');
  const {CoachLibrary}=await import('../../src/walk/coachlibrary.js');
  for(const care of ['knee','wrist','quiet','back']){
    const move=catalog.find(x=>allow.has(x.id)&&guardrailBlocks(x,[care]));
    const h={previewUnreviewed:true,speedPct:145,machine:{getDisplayRemainingMs:()=>600000}};
    const lib=new CoachLibrary(h,{catalogClipIds:[move.id],catalogPrefs:{avoid:[care],templates:[[move.id]]}});
    assert(CoachController.prototype._hasAnyPlayableContent.call({library:lib}));
    assert(!lib.allow.size&&lib.permitted.has(move.id));
    const saved=checkPlan([move.id],lib.context());
    assert(!saved.ok&&saved.complete&&saved.rows[0].x===move&&saved.rows[0].issue==='avoid');
    assert.equal(checkPlan(['missing-clip'],lib.context()).rows[0].issue,'missing');
    assert.equal(checkPlan([move.id],{...lib.context(),permitted:new Set()}).rows[0].issue,'missing');
    lib.prefs=readPrefs({});lib.updateAllowed();
    assert(lib.allow.has(move.id)&&!checkPlan([move.id],lib.context()).avoided.length);
    const prefs=readPrefs({avoid:[care]});
    for(const ms of [60000,180000,300000,600000,1500000]){
      const ctx={...guardedCtx,ms,prefs};
      const c=new CourseDesk({host:{playFence:true},format:1,allow,context:()=>ctx});
      c.reserve();
      assert(!c.current.steps.some(s=>guardrailBlocks(entry(s.id),prefs.avoid)),'conflict in '+care+' default');
      assert(!suggest(ctx).auto.some(x=>guardrailBlocks(x,prefs.avoid)));
      for(const x of catalog.filter(v=>guardrailBlocks(v,prefs.avoid))){
        const lesson={v:1,name:'custom',rest:10,steps:[{id:x.id,n:1}]};
        assert(!planCourse(lesson,ctx).ok,'blocked move in routine '+x.id);
      }
    }
  }
  const kneeAuto=suggest({...guardedCtx,prefs:readPrefs({avoid:['knee']})}).auto;
  assert(!kneeAuto.some(x=>x.id==='seated-knee-lift'||x.id==='stand-gentle-march'));
  console.log('PASS avoidance in all four groups, five budgets, suggested routines and custom plans');
  // 真正经过预热、变速与逐帧派发。计数累积只适用于同一动作，不能丢掉换边提示。
  let sent=0;
  for(const [id,of] of [['stand-scapula',3],['band-curl',3],['stand-arm-lift',2]]){
    const clip=entry(id).clip;
    for(const pct of DEMO_SPEEDS)for(const en of [false,true])for(const offset of [-300,0,300]){
      const series={steps:expandCourse({steps:[{id,n:of}]}),outcomes:[]};
      const ids=[];
      for(let index=0;index<of;index++){
        const {a,events,step}=host(clip,pct,offset,true,en);
        events.length=0;a.series=series;a.planIndex=index;a._prepareGuide(true);
        for(let frame=0;;frame++){
          const ms=Math.floor(sourceOffset(clip,0,frame*1000/30,a.machine.speedPct));
          if(ms>=clip.durationSec*1000)break;
          step(ms);
        }
        const warmed=new Set(events.filter(e=>e[1]==='warm').flatMap(e=>e.slice(4,-2)));
        for(const e of events.filter(x=>x[1]==='guide'&&/^coach-\d+$/.test(x[4]))){
          const available=realDurationBetween(clip,+e[7],+e[6],a.machine.speedPct);
          assert(+e[8]<=available-150,'count overlap '+e[4]);
          if(!en)assert(+e[8]*1.4>=cueMs[e[4]],'count too tight '+[id,pct,offset,e[4],e[8]]);
          assert(Math.abs(realDurationBetween(clip,+e[5],+e[9],a.machine.speedPct))<=301);
          assert(warmed.has(e[4]),'not warmed '+e[4]);ids.push(e[4]);sent++;
        }
        series.outcomes.push('played');
      }
      assert.deepEqual(ids,Array.from({length:12},(_,i)=>'coach-'+(i+1)),id+' cumulative count');
    }
  }
  const clip=entry('band-curl').clip;
  const {a}=host(clip);
  a.series={steps:expandCourse({steps:[{id:'band-curl',n:3}]}),outcomes:['played','skipped']};
  a.planIndex=2;a._prepareGuide(true);
  assert.deepEqual(a.guideTrack.events.filter(e=>e.kind==='count').map(e=>e.id),['coach-1','coach-2','coach-3','coach-4']);
  console.log('PASS '+sent+' linked count dispatches, 1–12, skip resets count');
}
{
  const node=()=>({dataset:{},children:[],setAttribute(){},appendChild(b){this.children.push(b)},reportValidity(){return true}});
  const oldDocument=globalThis.document;
  globalThis.document={createElement:node};
  try{
    for(const [played,budget,value] of [[40000,104000,'1'],[20000,128000,''],[0,129000,'']]){
      const c=Object.create(CoachController.prototype),messages=[];
      Object.assign(c,{smartRest:true,view:'finished',active:true,machine:{restSession:1},send:(...args)=>messages.push(args)});
      const card=node();
      c._inlineReport(card);
      c._acceptUsage({readyForReport:true,playedMs:played,spentMs:budget,courseSkipped:true});
      const [,line,summary]=card.children[0].children,[minutes,watched,partial,all]=line.children;
      assert.equal(minutes.value,value);assert(summary.textContent.includes('00:'+String(played/1000).padStart(2,'0')));
      all.onclick();assert.equal(messages.at(-1)[1],'activity');
      minutes.value='';minutes.oninput();
      c._refreshReport();assert.equal(minutes.value,'');
      partial.onclick();assert.equal(messages.at(-1)[3],'partial');assert.equal(messages.at(-1)[4],'');
      assert(partial.disabled);
      c._acceptUsage({readyForReport:true,reportStatus:'retry'});
      assert(!line.hidden&&!partial.disabled);
      partial.onclick();c._acceptUsage({readyForReport:false,reportStatus:'partial'});
      assert(line.hidden&&partial.disabled);
    }
    console.log('PASS report minutes exclude setup and breaks, manual edits, journal review and partial retry');
  }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
}
