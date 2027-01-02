// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {FramePacer,FlightBudget,FlightMotion} from '../src/walk/pacing.js';
import {ScenePump} from '../src/walk/eco.js';

const b=new FlightBudget();
let frames=0;
for(const hz of [30,32,60,75,90,120,144]){
  for(const target of [36,60]){
    const p=new FramePacer();
    let t=0,n=0;
    for(let i=0;i<hz*30;i++){
      const meta=p.shouldRender(t,target,'flight');
      t+=1000/hz;
      if(!meta.render)continue;
      n++;
      if(target===60){
        b.sample(6,meta.targetIntervalMs,meta);
        assert.equal(b.scale,1,'consistent display cadence');
      }
      frames++;
    }
    assert.ok(Math.abs(n-Math.min(target,hz)*30)<=2,'pacer '+hz+' / '+target+' produced '+n);
    assert(p.shouldRender(t+20000,target,'flight').dtSec<=.08);
  }
}
const meta={rawDeltaMs:34,vSyncIntervalMs:16.67};
b.sample(5,16.67,meta);assert.equal(b.scale,.5);
b.sample(7,16.67,meta);assert.equal(b.scale,0);
meta.rawDeltaMs=16.67;
for(let i=0;i<4;i++)b.sample(5,16.67,meta);
assert.equal(b.scale,1);
for(const k of ['hidden','passive']){
  b.sample(50,16.67,meta);b.sample(52,16.67,meta);
  assert.equal(b.scale,0);
  b.sample(32,16.67,{...meta,[k]:true});assert.equal(b.scale,1);
}
const boost=new FlightMotion();
const park={quality:0,renderPolicy:'balanced',fpsScale:1,dynamicLevel:0,keys:new Set(),
  flight:{phase:'flying',speed:5,vertical:0},yaw:0,pitch:0};
for(let i=1;i<18;i++)boost.sample({rawDeltaMs:28},4);
const mode={modeKey:'auto-free',targetFps:36};
assert(boost.choose(park,500,mode,false,false,16.67));assert.equal(mode.targetFps,60);
assert.equal(boost.choose(park,550,{modeKey:'auto-free',targetFps:36},true,false,16.67),false);
let i=0;const jobs=new Map();
const add=cb=>{jobs.set(++i,cb);return i},cancel=k=>jobs.delete(k);
const pump=new ScenePump(()=>{},()=>true,{requestAnimationFrame:add,setTimeout:add,cancelAnimationFrame:cancel,clearTimeout:cancel});
for(let j=0;j<200;j++){
  pump.request(150);pump.request();pump.request();assert.equal(jobs.size,1);
  pump.stop();assert.equal(jobs.size,0);
}
console.log('PASS '+frames+' paced frames at 30–144 Hz, flight budget, sleep, boost and 200 pump cancellations');

// 地标收藏跟随迁移，地面绝对机位仍按原始坐标解释。
const places=await import('../src/walk/location.js');
const {dwellings, northLandmark}=await import('../src/walk/atlas.js');
const oldSites={pavilion:[16.8,-11.5],observatory:[-17.5,-10.5],waterfall:[21.5,-22.2],camp:[16.5,-34.5],
  bamboo:[16.5,-50.5],skyisland:[-4.5,-42],meadow:[37.5,-38],mirror:[-38.5,-29.8],
  grotto:[-37,-84],cliff:[37,-92],worldtree:[-38,-112],skybridge:[24,-66],cloudchain:[-66,-72]};
const approx=(v,t)=>assert(Math.abs(v-t)<.0001,v+' vs '+t);
for(const [id,[x,z]] of Object.entries(oldSites)){
  const dest=places.ALL_DEFAULT_LANDMARKS.find(d=>d.id===id);
  assert(dest && Math.hypot(dest.x-dwellings.hut.x,dest.z-dwellings.hut.z)>100,id);
  if(id!=='cloudchain')approx(northLandmark({id,x,z}).z,dest.z);
  const direct=places.projectOldView(id,x+.3,z-.5);
  approx(direct.x,dest.x+.3);approx(direct.z,dest.z-.5);
  assert.deepEqual(places.projectOldView(id,direct.x,direct.z),direct);
  const tag=dest.sky?'s':'p';
  const sp=places.projectFavoriteSpot('v2|'+tag+'|'+id+'|3|-5|10|0|0|'+dest.sky);
  const wp=places.projectWaypoint('0,'+Math.round((x+.3)*10)+','+Math.round((z-.5)*10)+','+dest.sky+','+tag+':'+id+':3:-5');
  for(const pos of [sp,wp]){
    assert(pos.ok,JSON.stringify(pos));approx(pos.x,dest.x+.3);approx(pos.z,dest.z-.5);
  }
}
assert.deepEqual(places.projectOldView('',16.8,-11.5),{x:16.8,z:-11.5});
assert.equal(places.projectFavoriteSpot('v2|g|10|5|-200|0|0|0').z,-20);
assert.equal(places.projectWaypoint('0,-45,-420,1').z,-162);
assert.equal(places.projectWaypoint('0,240,-660,2').z,-186);
console.log('PASS 13 relocated landmarks, legacy camera, favorite and waypoint reprojection');
