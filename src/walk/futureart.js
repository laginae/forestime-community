// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {SceneBatch as Batch,TAU,tint,tone,flatNormals} from './geometry.js';
import {random} from './atlas.js';
import {english} from './walklang.js';

const V=(...a)=>new T.Vector3(...a);
const {sin,cos,min,max,abs}=Math;
const timber='#794538',cream='#ffedbf',gold='#eeb05b',dark='#263e43';
const path=i=>[3.45+sin(i*.38)*1.32, .27+.12*sin(i*.24),-4-i*1.19];
const spot=i=>[(i%2?1:-1)*(1.49+.2*sin(i*1.4)),.12,3.55-Math.floor(i/2)*1.78];
const stair=v=>[3.67+sin(v*9.42)*1.87-(1-v)*1.6,.24+7.34*v,-23.99+(1-v)*4.84];
export {path as dayLanding,spot as planter,stair as summitStep};
const shades=['#9ccd70','#eeae54','#65b997','#ff9894'];


// 独立轮次的岛壳与动植物属于同一个 Three 场景，只共享卷轴贴图。
// ?legacyGarden=1 仅供与上一版比对，包含合批、装载和整页刷新行为。
export const legacyGarden=typeof location!=='undefined'&&new URLSearchParams(location.search).get('legacyGarden')==='1';
// 对照开关只改变庭园的提交路径，保留 1.55 的分区、材质和随机序列。
export const legacyNursery=legacyGarden||typeof location!=='undefined'&&new URLSearchParams(location.search).get('legacyNursery')==='1';
const testFlags=new URLSearchParams(globalThis.location?.search||'');
const indexWays=Number(testFlags.get('gardenSlots'));
const cacheSlots=[1,2,4,6].includes(indexWays)?indexWays:2;
const poolPlants=!legacyNursery&&testFlags.get('poolPlants')!=='0';
const papers=new Map();

// 苗圃模型都是已经变换好的连续 Float32 顶点。一次求出盒与球的共同中心，
// 再求准确的最远半径，沿用 Three.js 的中心与排序。花盆只读本次有效的顶点。
function fitGardenBounds(g){
 const attr=g.attributes.position,p=attr.array,end=attr.count*3;
 let lx=Infinity,ly=Infinity,lz=Infinity,hx=-Infinity,hy=-Infinity,hz=-Infinity;
 for(let i=0;i<end;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2];
   lx=min(lx,x);ly=min(ly,y);lz=min(lz,z);
   hx=max(hx,x);hy=max(hy,y);hz=max(hz,z);
 }
 const box=g.boundingBox??=new T.Box3(),sphere=g.boundingSphere??=new T.Sphere();
 box.min.set(lx,ly,lz);box.max.set(hx,hy,hz);
 const c=box.getCenter(sphere.center);
 let r2=0;
 for(let i=0;i<end;i+=3){
   const x=c.x-p[i],y=c.y-p[i+1],z=c.z-p[i+2];
   r2=max(r2,x*x+y*y+z*z);
 }
 sphere.radius=Math.sqrt(r2);
 box.expandByScalar(.035);
}

export function disposeGarden(root){
 if(!root)return;
 const mats=new Set(),geos=new Set();
 root.traverse(o=>{
   if(o.material)mats.add(o.material);
   if(o.geometry)geos.add(o.geometry);
   o.shadow?.dispose();
 });
 for(const m of mats){
   if(m.map){
     const owner=papers.get(m.map.userData.scroll);
     if(owner?.texture===m.map){
       if(--owner.refs===0){papers.delete(m.map.userData.scroll);m.map.dispose();}
     }else m.map.dispose();
   }
   m.dispose();
 }
 for(const geo of geos)geo.dispose();
 root.removeFromParent();root.clear();
}

// 从苗圃可达的相机范围内，检验整片三角形是否始终被实体地面或愿景山挡住。
// 在不透明的台地上层和山体内部选保守截面，预留外沿、离散柱面和浮点误差。
// 仅当视区八角到三角形三个顶点的射线都经过同一凸截面，才可跳过该面。
// 这同时覆盖两个凸包之间的所有线段。其余方向与阴影帧使用原始面。
const nurseryEye=new T.Box3(V(-2.8,1.05,-.1),V(2.8,6.2,12.5));
const terraces=[[0,0,5.6],[-4.5,-3.8,4.2],[3,-3.6,3.55]];
// summit() 的九层相叠十三棱柱中心在 (3.36,-26)，下列截面均在柱体内切半径以内。
// 每行为 z、最低 y、最高 y、底部半宽和每上升一米收窄的宽度。
const slopes=[[-26,-.18,7.34,5,.545],[-24.5,-.18,5.5,4.6,.645],[-23,-.18,2.8,3.80,.775],[-21.8,-.18,1.2,2.4,1.05]];
function groundDistance(dx,dz,x,z,k,lo,hi){
 const u=abs(dx-x*k)+hi.x*k,v=max(abs(dz+(lo.z-z)*k),abs(dz+(hi.z-z)*k));
 return u*u+v*v;
}
function behindGround(x,y,z){
 if(y>=.03)return 0;
 const {min:lo,max:hi}=nurseryEye;
 const s=(.06-y)/(lo.y-y),t=(.06-y)/(hi.y-y);
 let result=0;
 for(let i=0;i<terraces.length;i++){
   const a=terraces[i],dx=x-a[0],dz=z-a[1],r=a[2]*.915;
   if(groundDistance(dx,dz,x,z,s,lo,hi)<r*r&&groundDistance(dx,dz,x,z,t,lo,hi)<r*r)result|=1<<i;
 }
 return result;
}
function behindPeak(x,y,z){
 if(z>=-21.8)return 0;
 const {min:lo,max:hi}=nurseryEye;
 let result=0;
 for(let i=0;i<slopes.length;i++){
   const a=slopes[i];
   if(z>=a[0]-.05)continue;
   const near=(a[0]-z)/(lo.z-z),far=(a[0]-z)/(hi.z-z);
   const high=y+max((hi.y-y)*near,(hi.y-y)*far);
   const low=y+min((lo.y-y)*near,(lo.y-y)*far);
   if(high>a[2]||low<a[1])continue;
   const reach=max(abs(x*(1-near)-3.36)+hi.x*near,abs(x*(1-far)-3.36)+hi.x*far);
   if(reach<a[3]-a[4]*max(high,0))result|=8<<i;
 }
 return result;
}
function nurseryFaces(g){
 const pos=g.attributes.position.array,skip=new Uint8Array(pos.length/9);
 let removed=0;
 for(let i=0,j=0;i<pos.length;i+=9,j++){
   let mask=127;
   for(let k=i;k<i+9&&mask;k+=3){
     const x=pos[k],y=pos[k+1],z=pos[k+2];
     mask&=behindPeak(x,y,z)|behindGround(x,y,z);
   }
   if(mask){skip[j]=1;removed++;}
 }
 return removed?skip:null;
}

// 山石、台阶和莲叶彼此穿插，单独保留原来的深度排序。双索引直接切换完整和裁剪段，
// 不重复上传。标准庭园材质没有风摆，移除闲置的 sway 属性即可容纳两套 16 位索引。
function singleStatic(mesh){
 const g=mesh.geometry,skip=mesh.userData.nurserySkip;
 delete mesh.userData.nurserySkip;
 if(!skip)return mesh;
 g.deleteAttribute('sway');
 const total=g.attributes.position.count;
 const indices=new Uint16Array(total*2);
 let p=total;
 for(let j=0;j<total;j++)indices[j]=j;
 for(let i=0,j=0;i<skip.length;i++,j+=3)if(!skip[i]){
   indices[p++]=j;indices[p++]=j+1;indices[p++]=j+2;
 }
 g.setIndex(new T.BufferAttribute(indices,1));
 mesh.userData.clipGarden=(frustum,shadow,near)=>{
   g.setDrawRange(near?total:0,near?p-total:total);
   return shadow||frustum.intersectsBox(g.boundingBox);
 };
 return mesh;
}

// 合批后仍保留原分区的包围盒。仅在可见区、投影顺序、阴影或观察区改变时更新索引。
// 每批限制在 16 位索引范围内。近景的开放山体、标牌与独立盆栽保持各自的更新周期。
function packStatic(parts,parent,material,stats){
 if(parts.length===1)return singleStatic(parts[0]);
 const geometry=new T.BufferGeometry();
 const total=parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
 for(const key of ['position','normal','color']){
   const array=new Float32Array(total*3);
   let offset=0;
   for(const o of parts){
     const src=o.geometry.attributes[key].array;
     array.set(src,offset);offset+=src.length;
   }
   geometry.setAttribute(key,new T.BufferAttribute(array,3));
 }
 // 一个索引缓冲，多个固定区间。转头和阴影切换命中旧序列时只换 drawRange。
 const slots=Array.from({length:cacheSlots},(_,i)=>({offset:i*total,key:-1,last:-1,count:0,order:new Uint8Array(parts.length)}));
 const indices=new Uint16Array(total*slots.length);
 const all=new Uint16Array(total);
 for(let j=0;j<total;j++)all[j]=j;
 stats.sourceBytes+=all.byteLength;
 stats.slotBytes+=indices.byteLength;
 let cursor=0;
 const ranges=parts.map((o,i)=>{
   const g=o.geometry,from=cursor;
   cursor+=g.attributes.position.count;
   const end=cursor,skip=o.userData.nurserySkip;
   o.removeFromParent();g.dispose();
   const full=all.subarray(from,end);
   let cropped=null;
   if(skip){
     cropped=new Uint16Array(end-from);
     let n=0;
     for(let j=from,k=0;j<end;j+=3,k++)if(!skip[k]){
       cropped[n++]=j;cropped[n++]=j+1;cropped[n++]=j+2;
     }
     stats.sourceBytes+=cropped.byteLength;
     cropped=cropped.subarray(0,n);
   }
   return {box:g.boundingBox,center:g.boundingSphere.center,full,cropped,order:o.id,z:0,id:i+1};
 });
 const index=new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage);
 geometry.setIndex(index);
 fitGardenBounds(geometry);
 const mesh=new T.Mesh(geometry,material);
 mesh.name=parts.map(o=>o.name).join('+');
 mesh.castShadow=mesh.receiveShadow=true;
 let current=null,serial=0;
 const projected=V();
 const compare=(a,b)=>a.z-b.z||a.order-b.order;
 mesh.userData.clipGarden=(frustum,shadow,near,pv)=>{
   if(pv&&ranges.length>1){
     for(const r of ranges)r.z=projected.copy(r.center).applyMatrix4(pv).z;
     for(let i=1;i<ranges.length;i++)if(compare(ranges[i-1],ranges[i])>0){ranges.sort(compare);break;}
   }
   // 按本次相机重新决定可见集合。16 进制逐位编码稳定区号，顺序和近景状态均参与匹配。
   let mask=0,token=Number(near);
   for(let i=0;i<ranges.length;i++)if(shadow||frustum.intersectsBox(ranges[i].box)){
     mask|=1<<i;token=token*16+ranges[i].id;
   }
   if(!mask)return false;
   if(current?.key===token)return true;
   let slot=slots[0];
   for(const s of slots){
     if(s.key===token){slot=s;break;}
     if(s.last<slot.last)slot=s;
   }
   if(slot.key!==token){
     let p=slot.offset,prefix=true,changed=slot.offset,rank=0;
     for(let i=0;i<ranges.length;i++)if(mask&(1<<i)){
       const item=ranges[i],cropped=near&&item.cropped;
       const src=cropped||item.full,code=item.id+(cropped?16:0);
       if(prefix&&slot.order[rank]===code)changed+=src.length;
       else{prefix=false;indices.set(src,p);}
       slot.order[rank++]=code;p+=src.length;
     }
     slot.order.fill(0,rank);
     slot.key=token;slot.count=p-slot.offset;
     // 刚建立的缓冲会整体上传一次。保留同一帧产生的未上传区间，不让反射覆盖主相机。
     if(current&&p>changed){
       if(!index.updateRanges.some(r=>r.start<=changed&&r.start+r.count>=p))
         index.addUpdateRange(changed,p-changed);
       index.needsUpdate=true;
       stats.writes++;stats.indexBytes+=(p-changed)*2;
     }
   }else stats.hits++;
   slot.last=++serial;current=slot;
   geometry.setDrawRange(slot.offset,slot.count);
   return true;
 };
 mesh.userData.clipGarden(null,true,false);
 parent.add(mesh);
 return mesh;
}

// 每个相机重新判断当前静态分区。阴影刷新的那一帧保留投影物，
// 交给阴影相机独立剔除。反射相机与主相机互不继承 visible 状态。
function clipGarden(scene,root,bounds,stats){
 const frustum=new T.Frustum(),pv=new T.Matrix4(),previous=scene.onBeforeRender;
 const origin=new T.Matrix4(),eye=V();
 function clip(renderer,world,camera,...args){
   previous.call(this,renderer,world,camera,...args);
   if(!root.visible)return;
   const diag=renderer.userData?.gardenDiagnostic,started=diag?.sample?performance.now():0;
   const bytes=stats.indexBytes,writes=stats.writes,hits=stats.hits;
   pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   if(scene!==root)pv.multiply(origin.makeTranslation(root.position.x,root.position.y,root.position.z));
   frustum.setFromProjectionMatrix(pv);
   const shadow=renderer.shadowMap.enabled&&(renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate);
   const near=!shadow&&camera.isPerspectiveCamera&&camera.near<=.15&&camera.aspect<=3&&camera.fov<=100&&
     nurseryEye.containsPoint(eye.setFromMatrixPosition(camera.matrixWorld).sub(root.position));
   for(const mesh of bounds){
     const packed=mesh.userData.clipGarden;
     mesh.visible=packed?packed(frustum,shadow,near,pv):mesh.geometry.drawRange.count!==0&&((shadow&&mesh.castShadow)||frustum.intersectsBox(mesh.geometry.boundingBox));
   }
   if(started)diag.clip(performance.now()-started,stats.indexBytes-bytes,stats.writes-writes,stats.hits-hits,near,shadow);
 }
 scene.onBeforeRender=clip;
 return ()=>{if(scene.onBeforeRender===clip)scene.onBeforeRender=previous;};
}
class GardenLayers{
 constructor(scene,b,material,world){
   this.scene=scene;this.material=material;this.Type=b.constructor;
   this.bounds=new Set();this.keys=new Map();this.dynamic=new Map();
   this.builds={static:0,plots:0,days:0,peak:0,arch:0,lights:0};
   this.chunks=[];this.coast=!!world;
   this.stats={writes:0,hits:0,indexBytes:0,slotBytes:0,sourceBytes:0,plantAllocations:0,plantWrites:0,plantBytes:0};
   this.unclip=clipGarden(world||scene,scene,this.bounds,this.stats);
 }
 mount(name,b,cast=true){
   // 庭园使用独立的静态材质，不读取风摆。直接复制最终属性，避免创建后立即删除。
   if(!legacyNursery&&b instanceof Batch){
     if(!b.count)return null;
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
     g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
     flatNormals(g);fitGardenBounds(g);
     const mesh=new T.Mesh(g,this.material);
     mesh.name='Garden.'+name;mesh.castShadow=cast;mesh.receiveShadow=true;
     this.scene.add(mesh);this.bounds.add(mesh);
     return mesh;
   }
   const mesh=b.mesh(this.scene,this.material,cast);
   if(mesh){
     mesh.name='Garden.'+name;
     if(!legacyNursery)mesh.geometry.deleteAttribute('sway');
     mesh.geometry.computeBoundingBox();
     mesh.geometry.boundingBox.expandByScalar(.035);
     this.bounds.add(mesh);
   }
   return mesh;
 }
 flush(name,b,cast=true){
   const mesh=this.mount(name,b,cast);
   if(mesh){
     this.builds.static++;
     if(!legacyNursery&&cast&&name!=='horizon'&&name!=='jetty'&&name!=='summit-pavilion'&&(this.coast||name!=='summit-rock')){
       mesh.userData.nurserySkip=nurseryFaces(mesh.geometry);
       // 独立近景使用更密的峰石与偏移取景。保留原来的绘制顺序、峰石和每段桥的包围球，
       // 避免窄取景下多绘桥段，也避免小于像素的岩石边缘出现深度竞争。
       if(this.coast)this.chunks.push(mesh);
       else singleStatic(mesh);
     }
   }
   // 沿用同一随机流，不从动态植物或计划内容抽取静态建筑的随机数。
   if(b.resetBuffers)b.resetBuffers();
   else {b.p=[];b.w=[];b.c=[];}
   return mesh;
 }
 *sealSteps(){
   if(!this.chunks.length)return;
   let batch=[],count=0;
   const flush=()=>{
     if(!batch.length)return;
     const mesh=packStatic(batch,this.scene,this.material,this.stats);
     this.bounds.add(mesh);
     batch=[];count=0;
   };
   for(const part of this.chunks){
     const n=part.geometry.attributes.position.count;
     if(n>65535)continue;
     const lone=['Garden.summit-rock','Garden.steps','Garden.lotus'].includes(part.name);
     if(batch.length&&(count+n>65535||batch.length===11||lone)){flush();yield;}
     this.bounds.delete(part);
     batch.push(part);count+=n;
     if(lone){flush();yield;}
   }
   flush();this.chunks.length=0;
 }
 // 八个种植位独立保留顶点缓冲，不改变其它盆的几何、顺序和共享材质。
 writePlant(name,b,mesh){
   const count=b.p.length/3;
   if(!count){
     if(mesh){mesh.geometry.setDrawRange(0,0);mesh.visible=false;}
     return mesh;
   }
   if(!mesh||count>mesh.geometry.attributes.position.array.length/3){
     if(mesh){this.bounds.delete(mesh);mesh.removeFromParent();mesh.geometry.dispose();}
     const g=new T.BufferGeometry();
     const capacity=max(count,this.Type.plantCapacity||3840);
     for(const key of ['position','normal','color']){
       g.setAttribute(key,new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage));
     }
     mesh=new T.Mesh(g,this.material);mesh.name='Garden.'+name;
     mesh.castShadow=mesh.receiveShadow=true;this.scene.add(mesh);
     this.bounds.add(mesh);this.stats.plantAllocations++;
   }
   const g=mesh.geometry;
   // BufferAttribute.count 限定参与法线、包围盒和投影计算的范围，底层数组长度保持不变。
   for(const attr of Object.values(g.attributes)){
     attr.count=count;attr.clearUpdateRanges();attr.addUpdateRange(0,count*3);
   }
   const {position,color}=g.attributes;
   position.array.set(b.p);color.array.set(b.c);position.needsUpdate=color.needsUpdate=true;
   g.setDrawRange(0,count);flatNormals(g);fitGardenBounds(g);
   mesh.visible=true;
   this.stats.plantWrites++;this.stats.plantBytes+=count*36;
   return mesh;
 }
 change(section,i,key,draw,seed){
   const name=section+i;
   if(this.keys.get(name)===key)return false;
   const prev=this.dynamic.get(name);
   const plantPool=poolPlants&&section==='plots';
   if(prev?.mesh&&!plantPool){
     this.bounds.delete(prev.mesh);prev.mesh.removeFromParent();prev.mesh.geometry.dispose();
   }
   this.keys.set(name,key);
   const b=new this.Type(seed);b.lights=[];
   draw(b);
   const mesh=plantPool?this.writePlant(name,b,prev?.mesh):this.mount(name,b);
   this.dynamic.set(name,{mesh,lights:b.lights});
   this.builds[section]++;
   this.lightDirty ||= !!(prev?.lights.length||b.lights.length);
   return true;
 }
 update(data){
   const steps=this.updateSteps(data,false);
   for(;;){const step=steps.next();if(step.done)return step.value;}
 }
 *updateSteps(data,staging){
   let dirty=this.change('arch',0,!!data.gardenComplete&&!data.annual,b=>{
     if(data.gardenComplete&&!data.annual)blossom(b);
   },143);
   if(staging&&data.gardenComplete&&!data.annual)yield;
   for(let i=0;i<8;i++){
     const p=data.plots[i];
     if(this.change('plots',i,p?(p.stage+':'+p.category+':'+!!p.major):'',b=>{
       if(p)plant(b,i,p,random(1172+i));
     },911+i))dirty=true;
     if(staging&&p&&i%2===1)yield;
   }
   if(staging)yield;
   for(let i=0;i<14;i+=5){
     const end=min(14,i+5);
     let key='';
     for(let k=i;k<end;k++){
       const d=data.days[k];
       key+=(d?.minutes||Number(!!d?.trees))+':'+Number(!!d?.due)+' ';
     }
     if(this.change('days',i,key,b=>{
       for(let k=i;k<end;k++)dateMarker(b,k,data.days[k]);
     },287+i))dirty=true;
     if(staging&&data.days.length)yield;
   }
   if(staging)yield;
   let lamps=0;
   for(let i=1;i<50;i+=4)if(i/53<=data.progress)lamps++;
   if(this.change('peak',0,lamps,b=>{
     for(let i=1;i<50;i+=4){
       const v=i/53,[x,y,z]=stair(v);
       lantern(b,x+(cos(v*9.42)>0?-.52:.52),y+.07,z+.27,.85,v<=data.progress);
     }
   },331))dirty=true;
   if(this.glow&&this.lightDirty)this.syncLights();
   return dirty;
 }
 syncLights(){
   const lights=this.staticLights.slice();
   for(const {lights:extra} of this.dynamic.values())lights.push(...extra);
   const pos=this.glow.attributes.position,size=this.glow.attributes.size;
   for(let i=0;i<lights.length;i++){
     const [x,y,z,d]=lights[i];pos.setXYZ(i,x,y,z);size.setX(i,d);
   }
   this.glow.setDrawRange(0,lights.length);
   pos.needsUpdate=size.needsUpdate=true;
   this.glow.computeBoundingSphere();this.builds.lights++;this.lightDirty=false;
 }
 // 高画质下离开苗圃时优先释放动态花盆，保留最耗时的静态岛体。
 trimPlants(){
   for(let i=0;i<8;i++){
     const id='plots'+i,mesh=this.dynamic.get(id)?.mesh;
     if(!mesh)continue;
     mesh.removeFromParent();mesh.geometry.dispose();this.bounds.delete(mesh);
     this.keys.delete(id);this.dynamic.delete(id);
   }
   this.lightDirty=true;
 }
 dispose(){
   this.unclip();this.keys.clear();this.bounds.clear();this.dynamic.clear();
 }
}

function blossom(b){
   for(const side of [-1,1]){
     b.tube(side*1.24,1.14,-2.49,.085,2.1,.09,timber,9);
     lantern(b,side*.96,1.15,-2.48,.77);
   }
   for(let i=0;i<=36;i++){
     const a=i*Math.PI/36,x=cos(a)*1.24,h=2.18+sin(a)*.98;
     b.ell(x,h,-2.5,.21,.19,.21,'#3c714b');
     for(let n=0;n<3;n++)b.ell(x+sin(n*2+i)*.1,h+cos(i+n)*.14,-2.34,.086,.084,.093,
       ['#ffc89a','#ee9886','#ffeece'][n],null,0,true);
   }
}
function plant(b,i,p,rand){
    const [x,y,z]=spot(i);
    const color=shades[p.category]||shades[0];
    if(p.stage===0){
      b.ell(x,y+.47,z,.15,.21,.13,'#edb757',[0,0,.47],0,true);
      b.ell(x-.08,y+.58,z,.13,.09,.135,'#ae683b');
      b.branch([x-.1,y+.62,z],[x-.17,y+.76,z],.03,.019,timber);
    }else if(p.stage===1){
      b.branch([x,y+.32,z],[x,y+.91,z],.036,.024,'#537b44');
      for(const s of [-1,1]) b.ell(x+s*.15,y+.86+s*.071,z,.265,.055,.135,color,[0,.2,s*.58],0,true);
    }else{
      spreading(b,x,y+.34,z,p.stage===3?1.38:1.06,color,rand);
      if(p.stage===3)for(let j=0;j<16;j++){
        const a=j*2.4;
        b.ell(x+cos(a)*.46,y+1.37+sin(a*3)*.22,z+sin(a)*.46,.092,.094,.09,j%2?'#fff6dc':'#ffbac0');
      }
    }
    if(p.major)lantern(b,x+Math.sign(x)*.7,.14,z,1.17);
}
function dateMarker(b,i,day){
   const [x,y,z]=path(i);
   if(day?.trees||day?.minutes)lantern(b,x-.72,y+.09,z,1.1+min(.67,day.minutes/185));
   if(day?.due){
      b.tube(x+.7,y+.19,z,.14,.23,.2,'#945339');
      b.ell(x+.7,y+.48,z,.19,.29,.19,'#b5cd65');
   }
}
function lantern(b,x,y,z,size,on=true){
 if(on)b.lights.push([x,y+.5*size,z,size]);
 const p=(h,r,t,c)=>b.tube(x,y+h*size,z,r*size,t*size,r*size,c,8);
 p(.18,.045,.36,timber);p(.36,.17,.05,dark);p(.50,.135,.24,on?'#ffe59e':'#b8beb0');
 b.tube(x,y+.70*size,z,.23*size,.17*size,.04*size,dark,8);
 for(const i of [-1,1])for(const j of [-1,1])b.box(x+i*.1*size,y+.51*size,z+j*.1*size,.021*size,.27*size,.021*size,timber);
 p(.81,.028,.08,gold);
}
function fir(b,x,y,z,h,c){
 b.tube(x,y+h*.23,z,.047*h,h*.52,.026*h,'#694938',6);
 for(let k=0;k<4;k++){
   const r=h*(.245-.039*k);
   b.tube(x+.03*sin(k),y+h*(.39+.15*k),z,r,h*.39,.009,tone(c,.76+k*.13),8,[0,k*.39,0]);
 }
}
function spreading(b,x,y,z,h,c,rand){
 const lean=h*(rand()-.5)*.32,top=[x+lean,y+h*.68,z];
 b.branch([x,y,z],top,h*.063,h*.024,timber,8);
 for(let i=0;i<9;i++){
   const a=i*2.4,f=i/9,dist=h*(.32-.23*f);
   const tip=[top[0]+cos(a)*dist,y+h*(.5+.43*f),z+sin(a)*dist];
   b.branch([x+lean*.58,y+h*(.28+f*.34),z],tip,.024*h,.01*h,timber);
   b.ell(...tip,h*.26,h*.134,h*.22,tone(c,.66+.45*f),[0,a,.1],0,true);
   b.ell(tip[0]-.04*h,tip[1]+h*.057,tip[2],h*.205,h*.11,h*.185,tone(c,.84+.46*f),[0,a,-.08]);
 }
}
// Pitched tile roofs with graduated eaves, upturned corners, ridge caps and exposed rafters.
function pavilion(b,x,y,z,k,tall=false){
 const box=(u,v,w,a,d,f,c,rot)=>b.box(x+u*k,y+v*k,z+w*k,a*k,d*k,f*k,c,rot);
 for(let j=0;j<3;j++)box(0,.10+j*.14,0,4.7-j*.27,.19,3.95-j*.22,['#7f8982','#a4a397','#c2b199'][j]);
 for(let j=0;j<3;j++)box(0,.05+j*.145,2.32-j*.24,2.25,.17,.33,'#bcaf98');
 const levels=tall?3:1;
 for(let level=0;level<levels;level++){
   const s=1-level*.21,oy=level*2.13;
   for(const sx of [-1,1])for(const sz of [-1,1]){
     const xx=1.68*s*sx,zz=1.26*s*sz;
     box(xx,oy+1.58,zz,.17,2.47,.17,'#9e4631');
     box(xx,oy+.54,zz,.24,.23,.24,dark);
     box(xx,oy+2.51,zz,.31,.16,.31,gold);
     box(xx,oy+2.68,zz,.68,.16,.4,timber);
     box(xx,oy+2.86,zz,.49,.21,.68,timber);
     if(sx>0)box(0,oy+2.68,zz,3.48*s,.23,.16,timber);
     if(sz>0)box(xx,oy+2.68,0,.16,.25,2.6*s,timber);
   }
   if(tall||level===0){
     for(let i=-4;i<=4;i++){
       box(i*.37*s,oy+1.56,-1.23*s,.35*s,1.98,.045,cream);
       box(i*.37*s-.17*s,oy+1.56,-1.19*s,.035,1.98,.052,timber);
     }
     for(let i=0;i<5;i++)box(0,oy+.58+i*.45,-1.18*s,3.35*s,.04,.068,timber);
   }
   for(let side of [-1,1]){
     for(let j=0;j<2;j++){
       box(side*1.68*s,oy+.75+j*.35,0,.075,.077,2.65*s,'#ab5536');
       for(let n=-3;n<=3;n++)box(side*1.68*s,oy+.78,n*.35*s,.047,.68,.065,timber);
     }
     if(level===0){
       b.lights.push([x+side*1.25*k,y+2.16*k,z+1.3*k,1.36*k]);
       box(side*1.25,2.42,1.3,.025,.51,.025,timber);
       b.ell(x+side*1.25*k,y+2.16*k,z+1.3*k,.177*k,.234*k,.177*k,'#ffa544',null,0,true);
       box(side*1.25,1.88,1.3,.03,.18,.03,gold);
     }
     const point=(u,v)=>[x+u*2.47*s*k,y+(oy+2.86+.98*s*(1-v)**2+.41*s*abs(u)**5*v)*k,z+side*2.07*s*v*k];
     for(let i=-10;i<10;i++)for(let j=0;j<4;j++){
       const a=point(i/10,j/4),d=point(i/10,(j+1)/4),e=point((i+1)/10,(j+1)/4),f=point((i+1)/10,j/4);
       b.quad(a,d,e,f,'#2c4b53');b.beam(a,d,.05*k,.053*k,'#48666a');
       if(j===3)b.beam(d,e,.085*k,.13*k,gold);
     }
   }
   box(0,oy+2.92+.98*s,0,5*s,.13,.17,'#536263');
   for(const sign of [-1,1])box(sign*2.45*s,oy+3.05+.98*s,0,.14,.34,.16,gold,[0,0,-sign*.43]);
 }
 if(!tall){
   box(0,.81,.46,2.05,.106,.77,'#995c34');
   for(let sign of [-1,1])box(.77*sign,.61,.46,.105,.37,.52,timber);
   box(0,.88,.48,1.08,.021,.57,cream);
   // Unrolled notes, cinnabar seal, inkstone and water cup.
   for(const s of [-1,1]){
      box(s*.524,.926,.48,.084,.079,.61,'#ede0b0');
      for(const j of [-1,1])box(s*.524,.926,.48+.338*j,.063,.06,.08,'#74402b');
   }
   box(-.44,.895,.65,.079,.005,.078,'#ce4c39');
   for(let i=0;i<3;i++){
     box(-.758,.914+.081*i,.51,.34,.072,.43,i%2?'#bc8156':'#305457',[0,i*.09,0]);
     box(-.758,.914+.081*i,.515,.329,.05,.432,'#dec495',[0,i*.09,0]);
   }
   box(-.76,1.122,.49,.12,.008,.28,'#f7e5b2');
   b.tube(x+.75*k,y+.921*k,z+.68*k,.088*k,.119*k,.101*k,'#dee3ce',16);
   b.tube(x+.75*k,y+.982*k,z+.68*k,.081*k,.006*k,.08*k,'#9c6430',16);
   box(.73,1,.55,.14,.29,.14,dark);box(.71,1.26,.55,.022,.49,.022,timber,[0,0,-.17]);
 }
}
function mountain(b,x,z,r,h,rand){
 const n=17,noise=Array.from({length:n},()=>.86+rand()*.28);
 const pt=(i,v)=>[x+r*(cos(i*TAU/n)*noise[i]*(1-v)**.69+.25*v),-.57+h*v,z+r*sin(i*TAU/n)*noise[i]*(1-v)**.69];
 const bands=[0,.36,.61,.79,.9,1];
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){
   const v=bands[j],u=bands[j+1],next=(i+1)%n;
   const a=pt(i,v),d=pt(next,v),e=pt(next,u),f=pt(i,u);
   const col=['#305e57','#496d64','#697973','#a9a499','#ffeada'][j];
   b.tri(a,d,f,tone(col,.79+rand()*.25));b.tri(f,d,e,j===3&&i%2?'#fff1d1':col);
 }
}

function* summit(b,rand,progress,compact=false,layers=null,staging=false){
 // The rocks share the same radial profile as the winding path.
 const center=3.67,depth=-26;
 for(let j=0;j<9;j++){
   const v=j/9,r=5.94-4.13*v;
   b.tube(center-.31,.13+v*7.4,depth,r,1.65,r-.33,j%2?'#76776a':'#676e65',13,[0,v*.5,0]);
   const samples=compact?10:16;
   for(let i=0;i<samples;i++){
     const a=i*TAU/samples+rand()*.22,x=center+cos(a)*(r-.09),z=depth+sin(a)*(r-.09),h=.67+rand()*.65;
     const y=.62+v*7.27;
     if(sin(a)>.42&&abs(x-stair(v)[0])<2.1)continue;
     b.ell(x,y-.68,z,1.41,h,1.07,i%2?'#726f62':'#819081',[.3,a,.1]);
     b.ell(x,y+.23,z,1.31,.39,.99,'#758948',[.05,a,.1]);
     if(j<8&&rand()<.51)fir(b,x,y+.41,z,1.1+1.76*rand(),i%3?'#236457':'#78a161');
     else if(j<7) b.ell(x,y+.47,z,.78,.44,.72,i%2?'#e08752':'#9db754');
   }
   if(staging)yield;
 }
 b.tube(center,7.18,depth,2.66,.82,2.24,'#8d906b',18);
 layers?.flush('summit-rock',b);
 if(staging)yield;
 pavilion(b,center,7.57,depth,.67,true);
 layers?.flush('summit-pavilion',b);
 if(staging)yield;
 for(let i=0;i<54;i++){
   const v=i/53,[x,y,z]=stair(v);
   b.box(x,y-.75,z-.35,1.38,1.48,1.34,i%2?'#7a736a':'#888577');
   b.box(x,y,z,1.22,.15,.93,'#ccac83');
   b.box(x,y+.072,z+.46,1.24,.041,.046,'#ebcb92');
   if(!layers&&i%4===1 && i<50)lantern(b,x+(cos(v*9.42)>0?-.52:.52),y+.07,z+.27,.85,v<=progress);
 }
 for(const s of [-1,1]){
   const x=center+s*1.64;
   lantern(b,x,7.62,depth+1.17,.87,true);
   spreading(b,x,7.55,depth-1.37,1.64,s<0?'#dc7660':'#71a45a',rand);
 }
 for(let j=0;j<21;j++){
    const a=j*2.39,sz=.41+rand()*.75;
    b.ell(center+cos(a)*6.23,-.08,depth+sin(a)*6.12,sz,.35*sz,sz,'#868776');
 }
}

function newScroll(){
 const page=document.createElement('canvas');page.width=1024;page.height=512;
 const ctx=page.getContext('2d');
 ctx.fillStyle='#473b2d';ctx.textAlign='center';
 if(english()){
   ctx.font='italic 58px Georgia, serif';
   ['Tend one small seed today.','Leave space for tomorrow.', 'Let the grove grow slowly.'].forEach((s,i)=>ctx.fillText(s,520,152+i*104));
 }else{
   const columns=['今天埋下一粒籽','明日添一寸青','心有远山','手边有事','森时手记'];
   columns.forEach((line,i)=>{
     ctx.font=i===4?'42px KaiTi, SimSun, serif':'58px KaiTi, SimSun, serif';
     [...line].forEach((ch,j)=>ctx.fillText(ch,846-i*165,(i===4?160:86)+j*59));
   });
 }
 const texture=new T.CanvasTexture(page);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 return texture;
}
function scrollPaper(scene){
 const language=english()?'en':'zh';
 let entry=papers.get(language);
 if(!entry){
   entry={texture:newScroll(),refs:0};
   entry.texture.userData.scroll=language;
   papers.set(language,entry);
 }
 entry.refs++;
 const texture=entry.texture;
 const paper=new T.Mesh(new T.PlaneGeometry(1.04,.58),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
 paper.rotation.x=-Math.PI/2;paper.position.set(-3.69,.11+.895*1.08,-4.1+.48*1.08);scene.add(paper);
 return paper;
}

// 使用将要绘制的原贴图，分帧提交，不做像素回读。丢弃生成任务时由原材质一并释放。
export function primeGardenMap(renderer,mesh){
 const map=mesh?.material?.map;
 if(!map||!renderer?.initTexture)return false;
 try{renderer.initTexture(map);return true;}catch{return false;}
}
function addGlows(scene,lights,night,layers,ready=null){
 const g=new T.BufferGeometry();
 if(layers){
   // 固定容量，含栈桥、两座亭子、花拱、八盆、十四天和登山灯。
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(64*3),3));
   g.setAttribute('size',new T.BufferAttribute(new Float32Array(64),1));
   layers.glow=g;layers.staticLights=lights;layers.syncLights();
 }else{
   g.setAttribute('position',new T.Float32BufferAttribute(lights.flatMap(l=>l.slice(0,3)),3));
   g.setAttribute('size',new T.Float32BufferAttribute(lights.map(l=>l[3]),1));
 }
 const shader=ready||gardenLight(night);
 const lightsMesh=new T.Points(g,shader);lightsMesh.renderOrder=3;scene.add(lightsMesh);
 return shader;
}
export function gardenLight(night){
 return new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{
   strength:{value:night?1:.36},scale:{value:800}},
   vertexShader:`attribute float size;uniform float scale;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(240.,scale*size/max(1.,-p.z));
    p.z+=.15*size;gl_Position=projectionMatrix*p;}`,
   fragmentShader:`uniform float strength;void main(){float d=distance(gl_PointCoord,vec2(.5));
     gl_FragColor=vec4(1.,.63,.19,strength*((1.-smoothstep(.0,.5,d))*.30+exp(-d*d*95.)*.88));}`});
}
function* gardenSteps(data,night,low,stage){
 const scene=new T.Scene(),rand=random(9256),b=new Batch(12),detail=new Batch(77);
 if(stage)stage.scene=scene;
 b.lights=[];
 const sky=new T.Mesh(new T.SphereGeometry(145,32,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,toneMapped:false,
   uniforms:{zenith:{value:new T.Color(night?'#112444':'#66abc8')},haze:{value:new T.Color(night?'#515d85':'#ffdfae')},
     sun:{value:new T.Color(night?'#e5fcff':'#fff5d0')}},
   vertexShader:'varying vec3 dir; void main(){dir = position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir;uniform vec3 zenith,haze,sun;
   void main(){ vec3 d=normalize(dir); float a=distance(d,normalize(vec3(-.474,.248,-1.)));
   vec3 c=mix(haze,zenith,smoothstep(.02,.62,d.y));
   c+=sun*(.26*exp(-7.*a)+.21*exp(-22.*a));
   c=mix(c,sun*1.45,1.-smoothstep(.048,.05,a));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   }`}));
 scene.add(sky);scene.fog=new T.FogExp2(night?'#505c7b':'#f5dfbf',.025);
 const key=new T.DirectionalLight(night?'#acccff':'#ffe4b6',night?1.54:2.46);
 key.position.set(-12,19,6);key.target.position.set(0,0,-5);
 key.castShadow=!low;key.shadow.mapSize.set(1024,1024);
 Object.assign(key.shadow.camera,{top:17,bottom:-17,left:-19,right:19,near:.5,far:62});
 key.shadow.normalBias=.043;key.shadow.bias=-.00065;key.shadow.camera.updateProjectionMatrix();
 const fill=new T.HemisphereLight(night?'#aebcfc':'#fffae1',night?'#665684':'#9dad8d',night?.69:1.88);
 scene.add(key,key.target,fill);
 const lamps=new T.Group();lamps.visible=night;scene.add(lamps);
 for(const [x,y,z] of [[-3,2.1,-3],[1,1,1],[4,2,-9],[4,9,-24]]){
   const lamp=new T.PointLight('#ffb058',9,6);lamp.position.set(x,y,z);lamps.add(lamp);
 }
 const sea=new T.Mesh(new T.PlaneGeometry(200,180),new T.ShaderMaterial({uniforms:{t:{value:0},base:{value:new T.Color(night?'#193754':'#379991')},
    light:{value:new T.Color(night?'#917da1':'#f9da9b')}},vertexShader:`varying vec3 w;void main(){
      vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 w;uniform float t;uniform vec3 base,light;void main(){
      float r=sin(w.z*8.+t*1.4+sin(w.x*2.6+t*.5))+sin(w.z*15.+t*1.6+cos(w.x*4.-t*.7));
      float dist=distance(w,cameraPosition);float g=exp(-abs(w.x+5.+sin(w.z)*1.8)*.16);
      vec3 c=mix(base,light,clamp(dist*.008+.18*g+.027*r+.54*smoothstep(1.57,2.,r)*g,.0,.91));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}));
 sea.name='FutureSea';sea.rotation.x=-Math.PI/2;sea.position.y=-.32;scene.add(sea);
 if(stage){stage.warm(sky);yield;stage.warm(sea);yield;}
 for(let i=0;i<32;i++){
   const angle=i*TAU/32,z=42+rand()*25;
   mountain(b,cos(angle)*z,sin(angle)*z,7+rand()*12,5+rand()*12,rand);
   if(stage&&i%8===7)yield;
 }
 for(let i=0;i<21;i++){
   const angle=i*TAU/21,dist=19+rand()*17,x=cos(angle)*dist,z=sin(angle)*dist;
   if(abs(x)<10&&z<0)continue;
   b.ell(x,-.35,z,5,1.18,4,'#658a62');
   for(let k=0;k<11;k++)fir(b,x+rand()*5-2.5,0,z+rand()*4-2,1.6+rand()*4.2,'#397264');
   if(stage&&i%4===3)yield;
 }
 const {glow,material,layers}=yield* gardenSiteSteps(scene,data,night,low,b,detail,rand,false,null,stage);
 const mark=new T.Group();scene.add(mark);
 const ring=new T.Mesh(new T.TorusGeometry(.71,.024,7,48),new T.MeshBasicMaterial({color:'#ffe187',toneMapped:false}));
 ring.rotation.x=Math.PI/2;mark.add(ring);
 const diamond=new T.Mesh(new T.OctahedronGeometry(.122),new T.MeshBasicMaterial({color:'#fff5ad',toneMapped:false}));
 mark.add(diamond);
 const points=[];
 for(let j=0;j<(low?55:165);j++)points.push(rand()*20-9,rand()*3.8+.4,rand()*22-17);
 const stars=new T.BufferGeometry();
 stars.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const dust=new T.Points(stars,new T.PointsMaterial({color:'#fff4a0',transparent:true,opacity:.78,size:.038,depthWrite:false}));
 scene.add(dust);
 const birds=new T.Group();scene.add(birds);
 const wings=[];
 for(let i=0;i<7;i++){
   const bird=new T.Group();bird.position.set(i*.88,abs(i-3)*.17+rand()*.24,abs(i-3)*1.14);
   for(const side of [-1,1]){
     const wing=new T.Group(),w=new Batch(i);
     w.tri([0,0,-.11],[side*.43,.06,.08],[0,.03,.12],'#395153');
     w.mesh(wing,material,false,false);bird.add(wing);wings.push({wing,side,i});
   }
   birds.add(bird);
 }
 return {scene,sky,sea,mark,ring,diamond,dust,birds,wings,key,fill,lamps,glow,layers};
}

// 庭园和近景浏览共用一份建筑、植栽与台阶坐标。实景只挂载陆地部分，沿用山谷的光照和海面。
export function buildGardenSite(...args){
 const steps=gardenSiteSteps(...args);
 for(;;){const result=steps.next();if(result.done)return result.value;}
}
// 岸边近景和独立浏览共用同一随机流与顺序。只有山谷接近过程会跨帧推进。
export function* gardenSiteSteps(scene,data,night,low,b=new Batch(12),detail=new Batch(77),rand=random(9256),island=false,world=null,stage=null){
 b.lights??=[];
 const mat=island?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,shadowSide:T.BackSide}):new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide,shadowSide:T.BackSide});
 const layers=legacyGarden?null:new GardenLayers(scene,b,mat,world);
 if(stage)stage.layers=layers;
 const base=layers?.flush(island?'jetty':'horizon',b);
 if(stage){yield;if(base)stage.warm(base);yield;}
 // Shoreline and planted terrace
 for(const [x,z,r,d] of [[0,0,5.6,6.4],[-4.5,-3.8,4.2,4],[3,-3.6,3.55,3.5]]){
   b.tube(x,-.72,z,r,1.44,r*.94,'#7c7970',28);
   b.tube(x,-.01,z,r*.945,.21,r*.94,island&&data.winter?'#dce9ed':'#86a75c',28);
   const segments=island?64:90;
   for(let i=0;i<segments;i++){
     const a=i*TAU/segments,u=x+cos(a)*(r-.13),v=z+sin(a)*(r-.13);
     if(Math.hypot(u,v)<4.9||Math.hypot(u+4.5,v+3.8)<3.75||Math.hypot(u-3,v+3.6)<3.14)continue;
     const t=.24+rand()*.45;
   if(island&&u<1&&v>3.55)continue;
   b.ell(u,-.1,v,t,.24+rand()*.26,t*.87,['#647063','#958e7f','#858779'][i%3],[.2,a,.25]);
   }
   if(stage)yield;
 }
 for(let i=0;i<16;i++){
   const v=4.91-i*.62;
   b.tube(sin(v*.8)*.28,.11,v,.52+rand()*.11,.063,.49,'#d1c79f',7,[0,rand(),0]);
 }
 layers?.flush('terrace',b);
 if(stage)yield;
 pavilion(b,-3.69,.11,-4.1,1.08);
 layers?.flush('desk',b);
 if(stage)yield;
 const paper=scrollPaper(scene);
 if(stage){yield;stage.warm(paper);yield;stage.prime(paper);yield;}
 if(data.gardenComplete&&!data.annual){
   if(!layers)blossom(b);
 }
 for(let j=0;j<5;j++)b.tube(-1-j*.55,.12,-1+j*.02,.39,.06,.36,'#ceb993',8);
 for(const [x,z,h] of [[-4.55,.85,4.1],[-4.5,2.1,2.3],[-7.1,-4.65,4.4],[.31,-6,3.1],[5.15,-2.57,3.6],[5.45,-4.29,4.25],[-1.6,-7.35,4.2],[-5.9,-7.19,3.3]]){
   if(h>4.6)fir(b,x,.1,z,h,'#315b4e');
   else spreading(b,x,.08,z,h,x<0?'#e58c60':'#54875e',rand);
   if(stage)yield;
 }
 for(let i=0;i<(low?420:900);i++){
    const x=rand()*10-5,z=rand()*10-5;
   if(Math.hypot(x,z)>5||abs(x)<2.4||x<-2&&z<-1.25||x>2.4&&z<-1.4)continue;
    for(let j=-1;j<=1;j++)detail.tri([x-.039,.09,z],[x+.03,.09,z+.05],[x+j*.12,.18+rand()*.22,z+.03],
      ['#526d37','#acbb5e','#c4c572'][i%3]);
    if(i%3===0)b.ell(x,.33,z,.064,.059,.063,['#fff0b7','#eb8257','#f6cc7c','#fff5ec'][i%4]);
 }
 layers?.flush('grove',b);
 if(stage)yield;
 for(let i=0;i<8;i++){
    const [x,y,z]=spot(i),p=data.plots[i];
    b.tube(x,y+.12,z,.58,.25,.68,'#99755a',12);
    b.tube(x,y+.27,z,.71,.11,.71,'#e2b483',12);
    b.tube(x,y+.33,z,.62,.045,.61,'#664936',12);
    for(let j=0;j<10;j++){
      const a=j*2.4,r=.45+rand()*.1;
      b.ell(x+cos(a)*r,y+.36,z+sin(a)*r,.084,.036,.075,j%2?'#a9b567':'#8b905b');
    }
    if(!layers&&p)plant(b,i,p,rand);
    if(stage&&i%4===3)yield;
 }
 layers?.flush('pottery',b);
 if(stage)yield;
 // Time corridor, one landing per local date. Lamps carry past effort; buds mark deadlines.
 for(let i=0;i<14;i++){
   const [x,y,z]=path(i),prev=path(i-1),day=data.days[i];
   const slope=Math.atan((x-prev[0])/(z-prev[2]));
   for(let j=-2;j<=2;j++)b.box(x+j*(prev[0]-x)/5,y,z+j*.24,2.45,.139,.232,j%2?'#ba8155':'#c7925c',[0,slope,0]);
   for(const s of [-1,1]){
     const X=x+1.04*s;
     b.tube(X,y-.18,z,.079,1.77,.083,timber,7);
     b.tube(X,y+.72,z,.105,.085,.102,gold,7);
     if(i>0)b.beam([X,y+.54,z],[prev[0]+1.04*s,prev[1]+.54,prev[2]],.08,.085,timber);
     if(i%3===0){
        const lift=island ? .82 : 0;
        b.tube(X,y+1.24+lift/2,z,.075,2.42+lift,.07,timber,8);
        if(s>0){
          b.box(x,y+2.37+lift,z,2.87,.124,.15,'#954730');
          b.box(x,y+2.54+lift,z,3.18,.12,.23,dark);
          b.box(x,y+2.48+lift,z,3.16,.038,.23,gold);
        }
     }
   }
   if(!layers)dateMarker(b,i,day);
   if(i===4||i===9||i===13){layers?.flush('bridge'+i,b);if(stage)yield;}
 }
 // Garden peak with a string of lights climbing toward the annual goal.
 yield* summit(b,rand,data.progress,island,layers,!!stage);
 layers?.flush('steps',b);
 if(stage)yield;
 if(layers)yield* layers.updateSteps(data,!!stage);
 const glow=addGlows(scene,b.lights,night,layers,stage?.light);
 if(stage){stage.light=null;yield;}
 // Floating lotus pads and glints
 for(let i=0;i<(island?76:155);i++){
    const x=rand()*25-11,z=rand()*24-19;
    if(Math.hypot(x,z)<5.8||Math.hypot(x+4.5,z+3.8)<4.4||Math.hypot(x-3,z+3.6)<3.8)continue;
    const r=.10+rand()*.25;
    const surface=island?-1.037:-.293;
    b.tube(x,surface,z,r,.02,r,'#638960',9);
    if(i%4===0)for(let j=0;j<6;j++)b.ell(x+.058*sin(j),surface+.067,z+.058*cos(j),.056,.085,.097,'#ffbdc5',[.35,j,.15]);
 }
 if(layers){
   layers.flush('lotus',b);
   layers.flush('grass',detail,false);
   if(stage)yield;
   yield* layers.sealSteps();
 }else{
   b.mesh(scene,mat);detail.mesh(scene,mat,false);
 }
 return {glow,material:mat,layers};
}

// 独立近景诊断试验。仅在 ?gardenStill=1 时创建一份颜色与深度结果。
// 不改触控、拾取或场景结构，动态物件、灯光、卷轴和海面继续走原渲染器。
class GardenStill{
 constructor(r,g,c){
   const {width:w,height:h}=r.domElement;
   this.w=w;this.h=h;
   this.texture=new T.WebGLRenderTarget(w,h,{
     depthTexture:new T.DepthTexture(w,h),colorSpace:T.SRGBColorSpace,
     minFilter:T.NearestFilter,magFilter:T.NearestFilter
   });
   this.camera=new T.Camera();
   this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
     uniforms:{pic:{value:this.texture.texture},zbuf:{value:this.texture.depthTexture}},
     vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`uniform sampler2D pic,zbuf;varying vec2 coord;void main(){
      gl_FragColor=texture2D(pic,coord);gl_FragDepth=texture2D(zbuf,coord).r;
      #include <colorspace_fragment>
     }`,
     depthFunc:T.AlwaysDepth,depthWrite:true,toneMapped:false
   }));
   this.quad.frustumCulled=false;
   this.output=new T.Scene();this.output.add(this.quad);
   this.saved=[];this.ready=false;
   const dynamic=new Set([...g.layers.dynamic.values()].map(p=>p.mesh));
   g.scene.traverse(o=>{
     if(o.isLight||o===g.scene)return;
     if(!o.isMesh&&!o.isPoints)return;
     this.saved.push([o,o.layers.mask]);
     const fixed=g.layers.bounds.has(o)&&!dynamic.has(o)&&!o.material.transparent&&!o.material.map;
     o.layers.mask=fixed?2:1;
   });
 }
 render(r,g,c){
   const old=r.getRenderTarget(),mask=c.layers.mask,auto=r.autoClear;
   try{
     if(!this.ready){
       this.lights=[];
       g.scene.traverse(o=>{if(o.isLight){this.lights.push([o,o.layers.mask]);o.layers.enable(1);}});
       c.layers.set(1);
       r.setRenderTarget(this.texture);r.render(g.scene,c);this.ready=true;
       r.setRenderTarget(old);
     }
     c.layers.set(0);r.render(this.output,this.camera);
     r.autoClear=false;r.render(g.scene,c);
   }finally{
     r.autoClear=auto;c.layers.mask=mask;r.setRenderTarget(old);
   }
 }
 dispose(){
   for(const [o,mask] of this.saved)o.layers.mask=mask;
   for(const [light,mask] of this.lights||[])light.layers.mask=mask;
   this.saved.length=0;this.lights=null;
   this.texture.dispose();this.quad.geometry.dispose();this.quad.material.dispose();
 }
}

// 小径与苗圃共用相同的亭檐和树形语汇，几何资源的寿命仍由各个场景管理。
export const trailMotifs={fir,pavilion,spreading};
export class FutureArt{
 // 建模任务由已有绘制循环驱动。只准备当前视图，关窗或更换档案时同步回收中间资源。
 static prepare(renderer,model,{soft,night,low}){
   const camera=new T.PerspectiveCamera(44,1,.06,180);
   const parallel=!!renderer.extensions?.has?.('KHR_parallel_shader_compile');
   const warmed=new Set();
   // 同一份静态材质在整个岛上使用相同的顶点格式，只为首个实例发起编译。
   const stage={scene:null,layers:null,prime:o=>primeGardenMap(renderer,o),warm(o){
     const m=o.material;
     if(!parallel||!m||warmed.has(m))return;
     try{renderer.compile(o,camera,stage.scene);warmed.add(m);}catch{}
   }};
   const steps=gardenSteps(model,night,low,stage);
   let state=null,programs=null,limit=0;
   return {
     advance(){
       const deadline=performance.now()+5;
       if(!state){
         do{
           const step=steps.next();
           if(step.done){state=step.value;break;}
         }while(performance.now()<deadline);
         if(!state)return null;
         if(renderer.properties?.has&&parallel){
           try{
             stage.scene.traverse(stage.warm);
             programs=new Set();
             for(const material of warmed){
               if(!renderer.properties.has(material))continue;
               const p=renderer.properties.get(material).currentProgram;
               if(p?.isReady)programs.add(p);
             }
             limit=performance.now()+200;
           }catch{programs=null;}
         }
       }
       if(programs&&performance.now()<limit){
         for(const p of programs){
           if(performance.now()>=deadline)return null;
           try{
             if(!p.isReady())continue;
             p.getUniforms?.();p.getAttributes?.();
           }catch{}
           programs.delete(p);
         }
         if(programs.size)return null;
       }
       return new FutureArt(renderer,model,{soft,night,low},state);
     },
     dispose(){steps.return();stage.layers?.dispose();disposeGarden(stage.scene);}
   };
 }
 constructor(renderer,model,{soft,night,low},ready=null){
   this.r=renderer;this.soft=soft;this.low=low;
   this.camera=new T.PerspectiveCamera(44,1,.06,180);
   this.look=V(0,0,0);this.pivot=V(0,0,0);this.timer=0;this.last=0;this.yaw=0;this.pitch=0;this.zoom=1;
   this.model=model;
   if(!ready){
     const steps=gardenSteps(model,night,low);
     for(;;){const step=steps.next();if(step.done){ready=step.value;break;}}
   }
   this.g=ready;this.lightDirty=true;this.dirty=true;
   this.stillTrial=testFlags.get('gardenStill')==='1'&&!legacyGarden;
   this.staticSince=0;this._relative=V();this._spherical=new T.Spherical();
 }
 setNight(night){
   const {scene,sky,sea,key,fill,lamps,glow}=this.g;
   if(lamps.visible===night)return;
   const u=sky.material.uniforms,w=sea.material.uniforms;
   u.zenith.value.set(night?'#112444':'#66abc8');
   u.haze.value.set(night?'#515d85':'#ffdfae');
   u.sun.value.set(night?'#e5fcff':'#fff5d0');
   scene.fog.color.set(night?'#505c7b':'#f5dfbf');
   key.color.set(night?'#acccff':'#ffe4b6');key.intensity=night?1.54:2.46;
   fill.color.set(night?'#aebcfc':'#fffae1');fill.groundColor.set(night?'#665684':'#9dad8d');fill.intensity=night?.69:1.88;
   lamps.visible=night;glow.uniforms.strength.value=night?1:.36;
   w.base.value.set(night?'#193754':'#379991');w.light.value.set(night?'#917da1':'#f9da9b');
   this.dirty=true;
 }
 refresh(model){
   this.model=model;
   if(this.g.layers.update(model))this.lightDirty=this.dirty=true;
   if(this.mode==='seeds'){
     const p=model.plots[this.idx];
     this.g.mark.visible=!!p;
     if(p){
       const [x,,z]=spot(this.idx);
       this.g.mark.position.set(x,.47,z);this.g.diamond.position.y=1.04+p.stage*.34;
     }
   }
 }
 move(mode,index,close=false,instant=false){
   const g=this.g; this.mode=mode;this.idx=index;this.close=close;this.yaw=this.pitch=0;this.zoom=1;
   const coord=spot(index),at=path(index);
   let eye,aim;
   g.mark.visible=false;
   if(mode==='seeds'){
     if(close&&this.model.plots[index]){
       eye=[coord[0]*.33,2.34,coord[2]+3.9];aim=[coord[0],1.28,coord[2]];
     }else{eye=[2.55,5.32,12];aim=[-.1,1.48,-1.06];}
     if(this.model.plots[index]){
        g.mark.visible=true;g.mark.position.set(coord[0],.47,coord[2]);
        g.diamond.position.y=1.04+this.model.plots[index].stage*.34;
     }
   }else if(mode==='days'){
     g.mark.visible=true;g.mark.position.set(at[0],at[1]+.105,at[2]);g.diamond.position.y=.55;
     eye=[at[0]+(close?1.32:3.25),close?1.72:3.22,at[2]+(close?2.92:5.4)];
     aim=[at[0],1.12,at[2]-.47];
   }else if(mode==='desk'){
     eye=[-3.18,2.24,-1.08];aim=[-3.69,1.32,-3.48];
   }else{
     eye=close?[9.17,12.2,-17.65]:[9.3,7.64,-2.75];aim=close?[3.6,10,-26]:[3.3,6.5,-24];
   }
   this.a=V(...eye);this.b=V(...aim);
   const hard=instant||this.soft||!this.first||mode==='desk'||this.previous==='desk';
   this.previous=mode;this.first=true;
   this.flight=hard?null:{eye:this.pivot.clone(),aim:this.look.clone(),t:0};
   if(hard){this.pivot.copy(this.a);this.look.copy(this.b)}
   this.dirty=true;
 }
 drag(dx,dy){this.yaw+=dx*.006;this.pitch=max(-.22,min(.67,this.pitch+dy*.004));this.dirty=true;}
 wheel(d){this.zoom=min(1.6,max(.56,this.zoom*Math.exp(d*.001)));this.dirty=true;}
 pick(x,y){
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),this.camera);
   const choices=this.mode==='days'?this.model.days:this.model.plots;
   let distance=Infinity,hit=-1;
   choices.forEach((p,i)=>{
     const [u,v,w]=this.mode==='days'?path(i):spot(i);
     const target=V(u,v+.55,w);
     if(ray.ray.intersectsSphere(new T.Sphere(target,.69))&&this.camera.position.distanceTo(target)<distance){
       distance=this.camera.position.distanceTo(target);hit=i;
     }
   });
   return hit;
 }
 tick(t,right,bottom,top=0,weather=0){
   const r=this.r,g=this.g,c=this.camera,dom=r.domElement;
   const w=dom.clientWidth||1,h=dom.clientHeight||1;
   if(this.weather!==weather){this.weather=weather;this.dirty=true;}
   if(w!==this.w||h!==this.h||right!==this.right||bottom!==this.bottom||top!==this.top||this.ratio!==r.getPixelRatio()){
     // 将窄窗主体投影在工具栏和卡片之间，宽窗维持原来的全景构图。
     c.aspect=w/h;c.setViewOffset(w,h,right*.5,(bottom-(bottom?top:0))*.5,w,h);c.updateProjectionMatrix();
     Object.assign(this,{w,h,right,bottom,top,ratio:r.getPixelRatio(),dirty:true});
   }
   if(!this.dirty&&(this.soft||t-this.last<(this.low?50:33)))return;
   const dt=min(.06,(t-this.last)/1000);this.last=t;this.timer+=dt;
   const time=this.soft?1:this.timer;
   g.glow.uniforms.scale.value=r.domElement.height*1.52;
   const travel=this.flight;
   if(travel){
     travel.t=min(1,travel.t+dt*.87);
     const u=travel.t**2*(3-2*travel.t);
     this.pivot.lerpVectors(travel.eye,this.a,u);this.look.lerpVectors(travel.aim,this.b,u);
     this.pivot.y+=min(5,travel.eye.distanceTo(this.a)*.23)*sin(Math.PI*u);
     if(travel.t===1)this.flight=null;
   }
   if(this.dirty||travel){
     const rel=this._relative.copy(this.pivot).sub(this.look),sphere=this._spherical.setFromVector3(rel);
     sphere.theta+=this.yaw;sphere.phi=min(1.53,max(.31,sphere.phi-this.pitch));sphere.radius*=this.zoom;
     if(top&&bottom&&this.mode==='seeds'&&this.close)
       sphere.radius*=min(1.68,max(1,h*.62/max(1,h-top-bottom)));
     c.position.copy(this.look).add(rel.setFromSpherical(sphere));c.lookAt(this.look);
   }
   g.diamond.rotation.y=time*1.15;g.ring.scale.setScalar(1+.035*sin(time*2));
   g.dust.rotation.y=.025*sin(time*.37);g.dust.position.y=.13*sin(time);
   g.birds.position.set(15*sin(time*.064)-7,10+sin(time*.31),-23+cos(time*.064)*4);
   for(const {wing,side,i} of g.wings)wing.rotation.z=side*.54*sin(time*4+i*2.3);
   g.sea.material.uniforms.t.value=time;
   const before=r.shadowMap.needsUpdate,meter=r.userData?.gardenDiagnostic;
   if(meter)meter.begin({targetIntervalMs:this.low?50:33},performance.now(),'detail');
   try{
     r.shadowMap.needsUpdate=this.lightDirty&&!this.low;
     if(this.stillTrial){
       if(this.dirty||travel||this.lightDirty||this.soft||dom.width*dom.height>1200000||
          (this.still&&(this.still.w!==dom.width||this.still.h!==dom.height))){
         this.staticSince=t;this.still?.dispose();this.still=null;
       }else if(!this.still&&t-this.staticSince>340)this.still=new GardenStill(r,g,c);
     }
     if(this.still)this.still.render(r,g,c);else r.render(g.scene,c);
   }finally{
     if(meter){meter.sample.submitMs=performance.now()-meter.sample.at;meter.end();}
     r.shadowMap.needsUpdate=before;
   }
   this.lightDirty=this.dirty=false;
 }
 dispose(){
   if(!this.g)return;
   this.still?.dispose();this.still=null;
   this.g.layers?.dispose();
   disposeGarden(this.g.scene);
   this.g=this.model=null;
 }
}
