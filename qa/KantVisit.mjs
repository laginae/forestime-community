// SPDX-License-Identifier: MPL-2.0
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const three=new URL('../vendor/three/three.module.min.js',import.meta.url);
registerHooks({resolve(n,c,next){if(n==='./three.module.min.js')return {url:three.href,shortCircuit:true};return next(n,c);}});
const walk=f=>import(new URL('../src/walk/'+f+'.js',import.meta.url));
await import(three);
const fake=new Proxy({measureText:()=>({width:3}),createLinearGradient:()=>fake,createRadialGradient:()=>fake},{get(a,k){return k in a?a[k]:()=>{};}});
globalThis.document={createElement:()=>({getContext:()=>fake}),getElementById:()=>null};
// Test the local/browser fallback without any personal state or network.
const {SageVisit}=await walk('sages');
const {DESK_QUOTES}=await walk('sagereadings');
const {setEnglish}=await walk('walklang');
Object.assign(document,{documentElement:{},body:{},querySelector:()=>({})});
globalThis.MutationObserver=class {observe(){} disconnect(){}};
const visit=Object.create(SageVisit.prototype);
for(const en of [false,true]){
  setEnglish(en);
  assert.deepEqual(visit.hosts.map(h=>h.name),en?
    ['Huineng','Wang Yangming','Baruch Spinoza','Bertrand Russell','Immanuel Kant']:
    ['惠能','王阳明','斯宾诺莎','罗素','康德']);
  for(const h of visit.hosts){
    assert.equal(h.answers.length,3);
    for(const s of h.answers)assert.ok(s.trim()&&s.length<=160,h.name+' reading exceeds device limit: '+s.length);
  }
  assert.equal(DESK_QUOTES[4].length,3);
  for(const q of DESK_QUOTES[4])assert.ok(q.de&&q.zh&&q.en&&q.source.includes('AA ')&&q.en.length<=160);
}
for(const [count,tokens] of [[0,0],[11,0],[12,1],[35,1],[36,2],[72,3],[120,4],[179,4],[180,5]]){
 const trees=Array.from({length:count},(_,index)=>[index,index%4,index%4]);
 Object.assign(visit,{id:4,earned:0,total:count,opened:[],app:{source:{days:[{date:'2026-12-31',trees}]}}});
 visit.receive=m=>{visit.earned=m.earned;visit.trail=m.trees;};
 visit.local('show');assert.equal(visit.tokens,tokens);
 visit.local('enter');visit.local('enter');
 assert.equal(visit.claimed,count>=12);
 if(count>=12) assert.deepEqual(visit.trail.map(t=>t.index),Array.from({length:12},(_,i)=>i));
 if(count===180){
   visit.opened=[1,0,3,2];visit.local('enter');
   assert.deepEqual(visit.opened,[1,0,3,2,4]);
   assert.equal(visit.tokens,0);assert.equal(visit.trail[0].index,168);
 }
}
setEnglish(false);
console.log('PASS five bilingual guides, offline choice, milestones, excerpts and existing trail order');
const {Batch}=await walk('geometry');
for(const op of ['vertex','quad','tri','box','tube','beam','branch','ell','add']){
 const fn=Batch.prototype[op];
 Batch.prototype[op]=function(...args){
   let n=this.p.length;
   const result=fn.call(this,...args);
   for(let i=n;i<this.p.length;i++)if(!Number.isFinite(this.p[i])){
     throw Error(op+" wrote a non-finite coordinate at "+i);
   }
   return result;
 };
}
const {SageArt}=await walk('sageart');
const renderer={domElement:{clientWidth:980,clientHeight:690,width:980,height:690},shadowMap:{needsUpdate:true},render(scene,camera){scene.updateMatrixWorld()}};
for(const eco of [true,false])for(const night of [false,true]){
 const art=new SageArt(renderer,{index:4,night,eco,soft:true,trees:Array.from({length:12},(_,i)=>i%4)});
 let checks=0,verts=0;
 for(const name of ['path','door','trees','air','room','sage','tea','object','paper']){
  art.view(name);art.tick(1);
  assert.equal(art.index,4);assert.equal(art.mode,name);
  art.space.scene.traverse(o=>{
    assert(!/face|sculpt|figure/i.test(o.name),'Unexpected figure '+o.name);
    assert(o.matrixWorld.elements.every(Number.isFinite));
    if(!o.geometry)return;
    for(const a of Object.values(o.geometry.attributes)){
      assert(a.array.every(Number.isFinite),name+' '+o.name);
      verts+=a.array.length;
    }
    checks++;
  });
  if(name==='trees')assert.equal(art.treePins().length,12);
  if(name==='paper')for(let i=0;i<3;i++){art.showPage(i);assert.equal(art.space.paper.userData.page,i)}
 }
 art.dispose();assert(!art.space&& !art.renderer);
 console.log('PASS',{eco,night,checks,verts});
}
