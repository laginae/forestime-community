// SPDX-License-Identifier: MPL-2.0
// node qa/CoachMotionTests.mjs，使用 Node 24 和随源码交付的 Three.js，无需联网。
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {COACH_CLIPS,computeMotionSignature,verifyClipGate,sampleClipAt} from '../src/walk/coachclips.js';
import {COACH_LINES} from '../src/walk/coachlines.js';
import {buildGuide,estimateCueSeconds,breathPhase} from '../src/walk/coachguide.js';
import {catalog,demoSpeed,DEMO_SPEEDS,requiredMs,realDurationBetween,sourceOffset} from '../src/walk/coachcatalog.js';
registerHooks({resolve(specifier,context,next){
  if(specifier==='./three.module.min.js')return {url:new URL('../vendor/three/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(specifier,context);
}});
const {auditClipContacts,evaluateCoachKinematics,CoachRig}=await import('../src/walk/coachrig.js');
{
 const rig=new CoachRig();
 for(const {clip,parts,id} of catalog){
   for(const mirrored of [false,true]){
     const sample=sampleClipAt(clip,clip.prepSec+1,{mirrored});
     rig.applySample(sample,{soft:false,playing:true,focusParts:parts});
     assert.equal(sample.phase,'active',id);
     assert(rig.focusAuras.some(a=>a.visible),id+' no movement markers');
     assert(rig.focusAuras.every(a=>a.position.toArray().every(Number.isFinite)),id+' marker position');
     if(id.includes('pushup')||id==='band-chest-press'||id==='stand-palm-press'||id==='seated-chest-open'){
       assert.deepEqual(rig.focusAuras[0].position.toArray(),evaluateCoachKinematics(sample).chestPos,id);
       assert(!rig.focusAuras[1].visible,id+' double chest marker');
     }
     rig.applySample(sample,{soft:false,playing:false,focusParts:parts});
     assert(!rig.focusAuras.some(a=>a.visible),id+' paused');
     rig.applySample(sample,{soft:true,playing:true,focusParts:parts});
     assert(!rig.focusAuras.some(a=>a.visible),id+' reduced motion');
   }
 }
 rig.dispose();
 // 与原片逐段核对。r 为不要求呼吸，e 为呼气，i 为吸气。
 const phases=new Map();
 for(const [ids,pattern] of [
   ['stand-shoulder-rolls seated-chest-open','rieierr'],
   ['stand-side-bend seated-turn','r'+'ei'.repeat(4)+'rr'],
   ['stand-scapula','r'+'ie'.repeat(4)+'rr'],
   ['band-rotation band-open band-seated','r'+'erir'.repeat(2)+'rr'],
   ['wall-heel-rise','r'+'eei'.repeat(4)+'rr'],
   ['band-seated-open','rr'+'eei'.repeat(3)+'rr'],
   ['band-curl band-front-raise band-lateral-raise band-knee-extend band-march stand-palm-press band-chest-press','r'+'eeii'.repeat(4)+'rr'],
   ['band-hip-back','r'+'eeeii'.repeat(4)+'rr'],
   ['stand-mini-squat','r'+'iiee'.repeat(4)+'rr'],
   ['band-triceps','r'+'eeeiii'.repeat(4)+'rr']
 ])for(const id of ids.split(' '))phases.set(id,pattern);
 assert.equal(phases.size,20);
 for(const {clip,id} of catalog)for(const mirrored of [false,true]){
   const a=clip.keyframes.map((k,i,frames)=>{
     const t=(k.t+(frames[i+1]?.t??k.t))/2;
     const sample=sampleClipAt(clip,t,{mirrored});
     if(id.startsWith('band-'))assert.equal(breathPhase(sample,85),'rest');
     return breathPhase(sample,145)[0];
   }).join('');
   assert.equal(a,phases.get(id)??'r'.repeat(a.length),id+' breath');
 }
 const cue=(id,t)=>breathPhase(sampleClipAt(catalog.find(x=>x.id===id).clip,t),145);
 assert.equal(cue('band-curl',4.01),'exhale');
 assert.equal(cue('band-curl',9.01),'inhale');
 assert.equal(cue('band-curl',14.01),'exhale');
 assert.equal(cue('band-curl',46),'rest');
 assert.equal(cue('stand-scapula',4.1),'inhale');
 assert.equal(cue('stand-scapula',7.1),'exhale');
 assert.equal(cue('tai-chi-24',90),'rest');
 console.log('PASS keyframe breath cues, 48 routines × both mirror settings, reduced motion hides focus markers');
}
const host=readFileSync(new URL('../src/CoachCatalog.cs',import.meta.url),'utf8');
const old=new URL('upgrade177/before/src/walk/coachclips.js',import.meta.url);
if(existsSync(old)){
 const prior=await import(old.href);
 const audited=['tai-chi-24','standing-pole','baduanjin','baduanjin-full','stand-shoulder-rolls','stand-gentle-march','seated-forearm','stand-side-tap','stand-scapula','ring-gentle-squeeze-proto'];
 const changed=[];
 for(const clip of prior.COACH_CLIPS){
   const updated=COACH_CLIPS.find(x=>x.clipId===clip.clipId);
   assert.ok(updated,'missing original '+clip.clipId);
   if(updated.motionSignature!==clip.motionSignature){
     assert.ok(audited.includes(clip.clipId)||clip.clipId.startsWith('band-'),'unexpected motion change '+clip.clipId);
     assert.equal(updated.reviewStatus,'unreviewed');
     changed.push(clip.clipId);
   }
 }
 const original=await import(new URL('./coachlines.js',old).href);
 for(const [id,pair] of Object.entries(original.COACH_LINES))assert.deepEqual(COACH_LINES[id],pair,id);
 console.log('Original motions retained; approved edits',changed,'unchanged bilingual voice keys',Object.keys(original.COACH_LINES).length);
}
assert.equal(catalog.length,48);
assert.equal(Object.keys(COACH_LINES).length,218);
for(const id of ['stand-quick-step','stand-step-touch','stand-mini-squat','stand-palm-press','band-chest-press','band-triceps','band-loop-step','standing-pole-60','standing-pole-90']){
 const c=catalog.find(x=>x.id===id);
 assert(c&&c.manual,'manual only: '+id);
 assert.equal(demoSpeed(c.clip,200),id.startsWith('standing-pole')?100:145,id);
 assert.equal(c.clip.durationSec,id==='standing-pole-60'?82:id==='standing-pole-90'?112:48,id);
}
assert.equal(new Set(catalog.map(c=>c.id)).size,catalog.length);
let samples=0,checks=0,short=0;
const issues=[],timings=[],contacts=[];
for(const clip of COACH_CLIPS){
 const id=clip.clipId;
 assert.ok(host.includes('ClipId="'+id+'"'),id);
 assert.equal(computeMotionSignature(clip),clip.motionSignature);
 assert.equal(verifyClipGate(clip,{remainingSec:400}).playable,false);
 const report=auditClipContacts(clip);
 samples+=report.totalFrames;
 contacts.push(report);
 if(!report.pass)issues.push(report);
 const voice=id==='baduanjin-full'?'baduanjin':id.startsWith('standing-pole-')?'standing-pole':id;
 assert.ok(COACH_LINES['coach-tip-'+voice]&&COACH_LINES['coach-next-'+voice]);
 for(const mirrored of [true,false]){
  if(id==='seated-forearm'||id==='seated-wrist-flex'){
   const a=evaluateCoachKinematics(sampleClipAt(clip,4,{mirrored}));
   const b=evaluateCoachKinematics(sampleClipAt(clip,6,{mirrored}));
   for(const side of ['armL','armR']){
    const palmY=([x,y,z,w])=>2*(y*z-x*w);
    if(id==='seated-forearm'){
     assert.ok(palmY(a[side].handQ)<-.7&&palmY(b[side].handQ)>.7,'palm normal flips');
     assert.ok(Math.hypot(...a[side].wrist.map((v,i)=>v-b[side].wrist[i]))<.001);
    }else assert.ok(b[side].palm[1]-a[side].palm[1]>.025,'hand lifts from wrist');
   }
  }
  for(const percent of DEMO_SPEEDS){
   const pct=demoSpeed(clip,percent);
   const protectedTime=['A_seated','B_standing'].includes(clip.category)?0:clip.prepSec+clip.exitSec;
   const wanted=Math.ceil((Math.max(clip.durationSec,clip.minRestSec)-protectedTime)*100000/pct)+protectedTime*1000;
   assert.equal(requiredMs(clip,percent),wanted);
   for(const frame of clip.keyframes){
     const src=frame.t*1000;
     assert(Math.abs(sourceOffset(clip,0,realDurationBetween(clip,0,src,percent),percent)-src)<2.001);
   }
   for(const english of [true,false])for(const flags of [1,2,3]){
    const list=buildGuide(clip,{speedPct:pct,counts:!!(flags&1),technique:!!(flags&2),mirrored,english,nextClip:'stand-scapula'});
    checks++;
    assert.equal(list.at(-1).id,'coach-next-stand-scapula');
    if(id==='tai-chi-24'||id.startsWith('standing-pole')||id==='stand-quick-step'||id==='baduanjin'||id.startsWith('floor-'))assert.ok(list.every(e=>e.kind!=='count'&&e.kind!=='side'));
    if((flags&2)&&['stand-step-touch','band-triceps','band-loop-step'].includes(id)){
      const s=list.filter(e=>e.kind==='count'||e.kind==='side');
      assert.deepEqual(s.map(e=>e.at),[4,14,24,34]);
      for(const e of s)assert.ok(e.id.includes(sampleClipAt(clip,e.at+.1,{mirrored}).side.userSide),id+' direction '+e.at);
    }
    if(id==='baduanjin'&&(flags&2))assert.equal(list.filter(e=>e.kind==='technique').length,15);
    if(id==='baduanjin-full'&&flags===3){
      const spoken=list.filter(e=>e.kind!=='next');
      assert.equal(spoken.length,45);
      const paired=clip.brocadeCues.filter(f=>f.side==='left'||f.side==='right');
      assert.equal(paired.length,30);
      for(const f of paired){
        const cue=spoken.find(e=>e.at===f.at);
        assert.ok(cue&& (f.rep===1?cue.kind==='technique':cue.id==='coach-'+f.side||cue.id==='coach-'+f.side+'-'+f.rep));
      }
    }
    if((flags&2)&&['stand-side-tap','stand-heel-tap','seated-rhythm'].includes(id)){
      const sides=list.filter(e=>e.kind==='count'||e.kind==='side');
      assert.deepEqual(sides.map(e=>e.at),[4,8,12,16,20,24]);
      for(const e of sides)assert.ok(e.id.includes(sampleClipAt(clip,e.at,{mirrored}).side.userSide));
    }
    for(let i=0;i<list.length;i++){
      const e=list[i],end=list[i+1]?.at??clip.durationSec,sec=realDurationBetween(clip,Math.round(e.at*1000),Math.round(end*1000),pct)/1000;
      assert.ok(e.at>=0&&sec>=.35&&COACH_LINES[e.id],id+' '+JSON.stringify(e));
      const full=Math.ceil(estimateCueSeconds(e.id,english)*1000);
      assert.ok(e.playMs>0&&e.playMs<=full&&e.playMs*1.4>=full,'bounded voice tempo: '+e.id);
      if(sec*1000<e.playMs+150){short++;if(percent===160&&flags===3&&mirrored)timings.push({id:e.id,english,sec:+sec.toFixed(2)});}
    }
   }
  }
 }
 if(id==='stand-side-tap'||id==='stand-heel-tap'){
    for(const mirrored of [true,false]){
      for(const beat of [4,8,12,16,20,24]){
        const sample=sampleClipAt(clip,beat+2,{mirrored}),k=evaluateCoachKinematics(sample);
        assert.ok(k.metrics.withinBounds);
        assert.ok(Math.max(Math.abs(k.legL.soleY),Math.abs(k.legR.soleY))<.005);
      }
    }
 }
}
console.log(JSON.stringify({samples,checks,short,timings,cues:Object.keys(COACH_LINES).length,issues}));
assert.deepEqual(issues,[]);
assert.equal(short,0,'estimated voice windows leave at least 150 ms before the next beat');
console.log('PASS 48 clips, motion, support, gates and guide schedules');
