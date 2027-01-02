// SPDX-License-Identifier: MPL-2.0
// Offline integration checks for the generated mobile catalog, learner controls and packaging.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import vm from 'node:vm';
const home=new URL('../',import.meta.url),read=path=>readFileSync(new URL(path,home),'utf8');
const www=path=>read('www/'+path);
const ctx={AbortController,TextEncoder,TextDecoder,URL};
vm.runInNewContext(www('retreat.js'),ctx);
const voiceFor=ctx.ForestRetreat.readingVoice;
assert.equal(voiceFor([{lang:'zh-CN',localService:false}],false),undefined);
assert.equal(voiceFor([{lang:'en-GB',localService:true}],true).lang,'en-GB');
let voices=[],voiceEvent,toneEvents=[],spoken=[],nodes={},buttons={},shell='',engineLanguage=false;
const noop=()=>{},store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
function node(k){return nodes[k]??={style:{},dataset:{},setAttribute(a,v){this[a]=v;}}}
const window={addEventListener:noop,localStorage,crypto:webcrypto,
 speechSynthesis:{getVoices:()=>voices,addEventListener:(k,f)=>{if(k==='voiceschanged')voiceEvent=f},
 speak:u=>{assert.equal(u.voice.localService,true);spoken.push(u.voice.lang)},cancel:noop}};
window.AudioContext=class {
 state='running';currentTime=0;
 close(){this.state='closed';return Promise.resolve()}
 createGain(){return {gain:{setValueAtTime:noop,exponentialRampToValueAtTime:noop},connect:noop}}
 createOscillator(){return {frequency:{setValueAtTime:f=>toneEvents.push(f)},connect:noop,start:noop,stop:noop}}
};
const document={hidden:false,addEventListener:noop,querySelector:node,querySelectorAll:()=>[]};
const sc=vm.createContext({window,document,localStorage,performance,crypto:webcrypto,console,TextEncoder,TextDecoder,
 clearTimeout:noop,setInterval:noop,clearInterval:noop,matchMedia:()=>({matches:false}),
 SpeechSynthesisUtterance:class{constructor(t){this.text=t}}});
for(const n of ['moves','motion-data','routine'])vm.runInContext(www(n+'.js'),sc);
const hook='return {home,paint,preview,';
assert.ok(www('training.js').includes(hook));
vm.runInContext(www('training.js').replace(hook,
 'return {current:()=>run,draft:()=>[customDraft,customGap],openBuilder,inject:x=>{run=x},sameSetup,advance,refresh,start,resume,speak,home,paint,preview,'),sc);
const R=window.ForestRoutine,ids=[...R.moves.keys()];
const create=()=>window.ForestTraining({$:node,L:(a,b)=>engineLanguage?b:a,english:()=>engineLanguage,
 clock:String,nativeHost:()=>false,engine:()=>({s:{settings:{}}}),esc:String,modal:(title,body)=>{shell=body},
 button:(title,fn,cls)=>{for(const k of (cls||'').split(' '))buttons[k]=fn;return title},render:noop});
const lesson=(a,n=1)=>({steps:a.map(id=>({id,n,v:1,seconds:R.moves.get(id).seconds})),rest:15});
const fixture=p=>{const phases=R.timeline(p);return {entry:R.start(p),phases,offset:phases.map(()=>0),i:0,named:new Set(),elapsed:0,played:0,length:R.total(p)*1000}};
const batch=fixture(lesson(ids.slice(0,6),3));R.validateEvent(batch.entry);
assert.equal(R.sets(batch.entry.steps),18);assert.equal(ids.length,48);
const a=create();
let pairs=0;
for(const id of ids){
 const x=R.moves.get(id);assert.ok(x.gearKey&&R.tracks[id].post);
 for(const other of ids){
   const y=R.moves.get(other);
   const same=x.gear===y.gear&&R.tracks[id].post===R.tracks[other].post;
   assert.equal(a.sameSetup(id,other),same,id+' vs '+other);
   if(same&&x.gearEn.toLowerCase()===y.gearEn.toLowerCase()&&x.gearEn!==y.gearEn&&id<other)pairs++;
 }
}
assert.equal(pairs,8);assert.equal(a.sameSetup('unknown','unknown'),false);
for(const enabled of [true,false]){
 store.set('ftc.v1.exercise.autoflow',enabled?'on':'off');
 const t=create();
 for(const [id,next,permitted] of [
  ['stand-scapula','stand-shoulder-rolls',true],['stand-scapula','seated-chest-open',false],
  ['band-curl','band-triceps',true],['band-curl','band-march',false],
  ['floor-pushup-modified-proto','floor-pushup-standard-proto',false]
 ]){
  const r=fixture(lesson([id,next]));t.inject(r);r.i=1;t.advance(r,false);
  assert.equal(!!r.paused,!enabled||!permitted);assert.equal(r.entry.steps[0].played,1);
 }
}
console.log('PASS 48 movements, 2304 setup pairs,',pairs,'previous label mismatches, 10 transitions, valid six-move routine');
const p=lesson(['stand-scapula']);
const online={localService:false,lang:'zh-CN'},zh={localService:true,lang:'zh-CN'},en={localService:true,lang:'en-GB'};
a.start(p,true,false,false);
const r=a.current();
assert.equal(r.speaker,null);assert.equal(r.wantVoice,true);assert.equal(r.tones,false);
assert.ok(shell.includes('口令')&&shell.includes('提示音'));
voices=[online,en];voiceEvent();a.speak(r,'示例');assert.equal(spoken.length,0);
voices=[online,en,zh];voiceEvent();a.speak(r,'示例');assert.deepEqual(spoken,['zh-CN']);
voices=[online];a.speak(r,'示例');assert.equal(spoken.length,1);
buttons.exMute();voices=[zh];voiceEvent();a.speak(r,'示例');assert.equal(spoken.length,1);
r.elapsed=1000;a.refresh(r,true);assert.equal(toneEvents.length,0);
buttons.exTone();assert.equal(r.tones,true);
a.refresh(r,true);a.refresh(r,true);assert.equal(toneEvents.length,1);
r.elapsed=2000;a.refresh(r,false);assert.equal(toneEvents.length,2);
a.pause();a.resume();assert.equal(toneEvents.length,2);
r.elapsed=3000;a.refresh(r,false);assert.equal(toneEvents.length,3);
document.hidden=true;a.refresh(r,true);assert.equal(toneEvents.length,3);document.hidden=false;
a.advance(r,false);a.advance(r,false);assert.equal(toneEvents.length,4);
a.dismiss();engineLanguage=true;voices=[en,online];a.start(p,false,false,false);buttons.exMute();
a.speak(a.current(),'Example');assert.equal(spoken.at(-1),'en-GB');a.dismiss();
console.log('PASS captions, offline-only voice, late and removed voices, cue toggles, pause/resume and countdown de-duplication');
a.openBuilder();node('exBuildGap').value=6;node('exBuildGap').onchange();
assert.equal(create().draft()[1],60);
store.set('ftc.v1.exercise.draft.1',JSON.stringify({ids:[['unknown',2]],gap:15}));assert.equal(create().draft()[0].length,0);
store.set('ftc.v1.exercise.draft.1','{');assert.equal(create().draft()[0].length,0);
console.log('PASS draft restore, invalid and malformed drafts ignored');
