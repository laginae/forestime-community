// SPDX-License-Identifier: MPL-2.0
// 用随应用交付的真实网格测试桥面、台阶和地块接缝。Node 24，无需窗口和存档。
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const three=new URL('../vendor/three/three.module.min.js',import.meta.url);
registerHooks({resolve(name,ctx,next){
  return name==='./three.module.min.js'?{url:three.href,shortCircuit:true}:next(name,ctx);
}});
const T=await import(three);
const fake=new Proxy({measureText:()=>({width:4}),createLinearGradient:()=>fake,createRadialGradient:()=>fake},{
  get:(a,k)=>k in a?a[k]:()=>{}
});
globalThis.document={createElement:()=>({getContext:()=>fake}),getElementById:()=>null};
const {Forest}=await import('../src/walk/park.js');
const {SanctuaryManager,sanctuaryDefs,blockedLedge,walkableOverride}=await import('../src/walk/sanctuaries.js');
const {openWorldFloorY}=await import('../src/walk/openworld.js');
const {terrainTileSteps}=await import('../src/walk/biome.js');
const {getQualityProfile}=await import('../src/walk/quality.js');
const {layout}=await import('../src/walk/atlas.js');
const {naturalMaterial}=await import('../src/walk/geometry.js');
const total=120;
const p=Object.assign(Object.create(Forest.prototype),{
  siteFloor:openWorldFloorY,total,season:1,light:2,quality:2,globalLamps:[],scene:new T.Scene(),
  outdoors:new T.Group(),time:{value:0},atmo:{},weatherChoice:0,map:layout({days:[],total}),
  streamOptions:{},events:{},floorMaterial:new T.MeshBasicMaterial({side:T.DoubleSide})
});
p.mat=naturalMaterial(p.time);
p.sanctuaries=new SanctuaryManager(p);
p.sanctuaries.buildGlobal();
const land=[],sites=[],edges=new Map();
for(let k=2;k<=6;k++){
  const cell={k,group:new T.Group()};
  const steps=terrainTileSteps(p,cell,getQualityProfile(2));
  while(!cell.terrainBounds)assert(!steps.next().done);
  steps.return();
  const {mesh,rows}=cell.terrainBounds[0];
  land.push(mesh);
  const pos=mesh.geometry.attributes.position;
  let cursor=0;
  const pt=new T.Vector3();
  for(const {start,end,box} of rows){
    assert.equal(start,cursor);
    assert.equal(end%3,0);
    for(let j=start;j<end;j++){
      pt.fromBufferAttribute(pos,j);
      assert(box.containsPoint(pt),'flight bounds missed terrain');
      if(pt.z%40||Math.abs(pt.x)>=55.95)continue;
      if(!edges.has(pt.z))edges.set(pt.z,[new Set(),new Set()]);
      edges.get(pt.z)[-pt.z===k*40?0:1].add(pt.x+','+pt.y);
    }
    cursor=end;
  }
  assert.equal(cursor,pos.count);
  const place=p.buildCell(parent=>p.sanctuaries.buildTile(parent,k),k);
  place.group.updateMatrixWorld(true);
  place.group.traverse(o=>{if(o.isMesh&&o.material===p.mat)sites.push(o)});
}
for(const z of [-120,-160,-200,-240]){
  const [a,b]=edges.get(z);
  assert(a.size>=70);
  assert.deepEqual(a,b,'terrain seam '+z);
}
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
let samples=0;
function support(x,z){
  assert(!blockedLedge(x,z),'blocked path '+[x,z]);
  ray.ray.origin.set(x,64,z);
  const foot=openWorldFloorY(x,z,total);
  const floor=ray.intersectObjects(land,false)[0]?.point.y;
  assert(floor<=foot+.1,'earth covers feet '+[x,z,foot,floor]);
  assert(Math.abs(floor-foot)<=.1||ray.intersectObjects(sites,false).some(h=>Math.abs(h.point.y-foot)<=.1),
    'no support within 10 cm '+[x,z,foot,floor]);
  samples++;
}
for(const d of sanctuaryDefs)if(!d.sky){
  for(const point of [d.visit,...(d.altVisits||[])])support(point.x,point.z);
}
for(const [x,z,dx,dz,n] of [[10.84,-131.5,2,0,80],[16.8,-125.5,0,-2,80],[-10.4,-138.5,-2.5,0,100],
  [17.25,-138.4,0,-7.6,151],[17,-212,14,0,280],[-28,-204,-10,0,100]]){
  for(let i=0;i<=n;i++)support(x+dx*i/n,z+dz*i/n);
}
for(const x of [21,26,29]){
  for(const side of [-1,1]){
    assert(blockedLedge(x,-212+side*1.56));
    assert.equal(walkableOverride(x,-212+side*1.89,total),null);
  }
}
console.log('PASS northern terrain, '+samples+' ray samples, stairs, rails, flight bounds, four shared edges');
// v1.99.6 Route B: verify ground-mode north wings, look-to-fly pitch steering & soft edge detection
const {addNorthGroundWings}=await import('../src/walk/forestedge.js');
const {pineWorld}=await import('../src/walk/openworld.js');
const wingGroup=new T.Group();
const wings=addNorthGroundWings(wingGroup,p,pineWorld);
assert.equal(wings.length,2,'two north ground wings created');
for(const w of wings){
  w.geometry.computeBoundingBox();
  assert(w.geometry.boundingBox.min.z < -400,'north wing extends well beyond z=-240');
  assert(Math.abs(w.geometry.boundingBox.min.x)>=55.9||Math.abs(w.geometry.boundingBox.max.x)>=55.9,'north wing keeps central corridor clear');
}
const {FlightModeController}=await import('../src/walk/flightmodes.js');
const fmc=new FlightModeController('free');
const climbed=fmc.stepMode(0.05,{x:0,y:25,z:-50,vx:0,vy:0,vz:-10,yaw:0,pitch:0.3,bank:0,alt:25,inputF:1,inputUp:0,inputSide:0,inputSpin:0,inputPitch:0,boost:0,groundY:0,waterY:-99,overWater:false,worldLength:250,lookSteer:true});
assert(climbed.alt>25,'lookSteer climbs when pitched up');
const rim=fmc.stepMode(0.05,{x:184,y:25,z:0,vx:20,vy:0,vz:0,yaw:Math.PI/2,pitch:0,bank:0,alt:25,inputF:1,inputUp:0,inputSide:0,inputSpin:0,inputPitch:0,boost:1,groundY:0,waterY:-99,overWater:false,worldLength:250});
assert(rim.nearEdge===true&&rim.x<=185,'flightEdge signals nearEdge and keeps inside bounds');
console.log('PASS V1996 north ground wings, lookSteer climbing, and soft edge signal');

// 四处观景点都走最短弧，跨过 ±π 不绕远。用户按键或开启减弱动态时不抢视线。
const {RegionWorldManager,VISTA_POINTS,landmarkDrawBounds}=await import('../src/walk/regions.js');
{
  // 第一棵树只有末段在视野内，第二棵完全可见。drawRange 若共享会无声丢掉后者的三角形。
  const {buildTree}=await import('../src/walk/geometry.js');
  const root=new T.Group(),group=new T.Group(),mat=new T.MeshBasicMaterial();
  group.name='RegionFlightTest';root.add(group);
  for(const [type,variant,n] of [[3,5,4],[2,7,2],[2,5,1]]){
    const geo=buildTree(type,'spring',variant,false);
    for(let i=0;i<n;i++){
      const mesh=new T.Mesh(geo,mat);
      mesh.position.x=i*20;mesh.castShadow=true;group.add(mesh);
    }
  }
  const bounds=landmarkDrawBounds(root,mat);
  assert.equal(bounds.length,7);
  assert(bounds.slice(0,6).every(x=>!x.rows));
  assert(bounds[6].rows.length>1,'unique geometry keeps slicing');
  const p={flight:{active:true},_skippedCasters:[],_skippedDraws:[],_clippedFloors:[],
    _coverFrustum:{intersectsBox:b=>bounds.some(x=>x.box===b)||b===bounds[6].rows.at(-1).box}};
  Forest.prototype._cullMain.call(p,bounds,{intersectsBox:()=>false});
  assert.equal(p._skippedCasters.length,7);
  assert.deepEqual(p._clippedFloors,[bounds[6].mesh.geometry]);
  for(const {mesh} of bounds.slice(0,6)){
    assert(mesh.visible);assert.deepEqual(mesh.geometry.drawRange,{start:0,count:Infinity});
  }
  const unique=bounds[6].mesh.geometry;
  assert(unique.drawRange.start>0);unique.setDrawRange(0,Infinity);
  const nested=new T.Group();root.add(nested);nested.add(new T.Mesh(unique,mat));
  assert(!landmarkDrawBounds(root,mat)[6].rows,'non-landmark users count too');
  console.log('PASS shared trees retain full draw range, single mesh clipped',bounds.map(x=>x.mesh.geometry.attributes.position.count));
  for(const g of new Set(bounds.map(x=>x.mesh.geometry)))g.dispose();
  mat.dispose();
}
const arc=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
for(const point of VISTA_POINTS){
  const park=Object.assign(Object.create(Forest.prototype),{
    x:point.x,z:point.z,y:pineWorld.height(point.x,point.z,total)+1.64,
    keys:new Set(),events:{},pitch:.12,yaw:Math.PI-.003,mode:'free',flight:{active:false}
  });
  const aim=Math.atan2(point.lookAt[0]-point.x,point.z-point.lookAt[2]);
  const look=()=>RegionWorldManager.prototype.interact.call({park},{type:'vista-sign',vistaId:point.id});
  const begin=park.yaw;
  assert(look());assert(park._vistaTurn);assert.equal(park.yaw,begin);
  for(let i=0;i<100;i++){
    const was=park.yaw;
    park._advanceVista(1/60);
    assert(Math.abs(arc(was,park.yaw))<.08&&Math.abs(arc(park.yaw,aim))<=Math.abs(arc(was,aim))+1e-6);
  }
  assert(!park._vistaTurn&&Math.abs(arc(park.yaw,aim))<1e-6);
  assert.equal(park.x,point.x);assert.equal(park.z,point.z);
  park.yaw=begin;look();park.keys.add('KeyW');park._advanceVista(.1);
  assert(!park._vistaTurn&&park.yaw===begin);
  park.soft=true;look();assert(!park._vistaTurn&&Math.abs(arc(park.yaw,aim))<1e-6);
}

// 以确定的树干顺序切换远近冠层。转向、多次交叉和挂起后不应重叠，也不应漏画。
const {FarCanopy}=await import('../src/walk/forestedge.js');
const canopy=new FarCanopy([]),parent=new T.Group(),mesh=new T.Mesh();
const partial={vegMesh:mesh,crownEnds:[],detailTarget:false};
for(let i=0;i<12;i++){
  canopy.top(i,1,-1,5,1,'#36684a');
  partial.crownEnds.push((i+1)*99);
}
canopy.end(1,1);canopy.mount(parent,p.mat);
const forest={elapsed:0,flight:{active:true},openChunks:new Map([['1,1',partial]])};
const fr={intersectsBox:()=>true};
function count(){
  canopy.sync(forest);
  const n=!mesh.visible?0:Math.min(12,mesh.geometry.drawRange.count/99);
  assert.equal(n+canopy.fullCount/18,12);
  canopy.clip(fr);
  assert.equal(n+canopy.mesh.geometry.drawRange.count/18,12);
  canopy.restore();
  return n;
}
assert.equal(count(),0);
partial.detailTarget=true;count();forest.elapsed+=.16;assert.equal(count(),6);
partial.detailTarget=false;count();forest.elapsed+=.08;assert.equal(count(),3);
partial.detailTarget=true;count();forest.elapsed+=.4;assert.equal(count(),12);
forest.soft=true;partial.detailTarget=false;assert.equal(count(),0);
forest.openChunks.clear();assert.equal(count(),0);
mesh.geometry.dispose();mesh.material.dispose();canopy.mesh.geometry.dispose();
{
  const ring=new FarCanopy([]),chunks=new Map();
  for(let j=1;j<=7;j++){
    for(let k=0;k<j;k++)ring.top(j*20+k,0,-2,5,1,'#36684a');
    ring.end(j,1);
    chunks.set(j+',1',{vegMesh:new T.Mesh(),crownEnds:Array.from({length:j},(_,k)=>(k+1)*99),detailTarget:false});
  }
  ring.mount(parent,p.mat);
  const scene={elapsed:0,flight:{active:true},openChunks:chunks};
  for(let frame=0;frame<640;frame++){
    if(frame%5===0){
      const c=chunks.get((frame%7+1)+',1');c.detailTarget=!c.detailTarget;
    }
    scene.elapsed+=.038;ring.sync(scene);
    const selected=new Set(ring.runs.filter((r,k)=>frame&(1<<k)).map(r=>r.box));
    ring.clip({intersectsBox:b=>selected.has(b)});
    const expected=[],full=[];
    for(const r of ring.runs)for(let n=r.first;n<r.end;n++){
      full.push(n);if(selected.has(r.box))expected.push(n);
    }
    const {array}=ring.attr;
    assert.deepEqual(Array.from(array.slice(ring.n,ring.n+ring.visibleCount)),expected);
    assert.deepEqual(Array.from(array.slice(0,ring.fullCount)),full);
    ring.restore();assert.equal(ring.mesh.geometry.drawRange.count,full.length);
    ring.attr.clearUpdateRanges();
  }
  ring.mesh.geometry.dispose();
  console.log('PASS 640 turns and reversals with identical far-canopy indices');
}
console.log('PASS V1998 vista arcs, manual interruption, reduced motion and exclusive near/far crowns');
