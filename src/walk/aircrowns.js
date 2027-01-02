// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';

// 一块林地通常 15–23 棵树，精美档有 30 种种子。跨树合并不同形状的
// 远景三角形，不减少树种、种子或枝叶。近景、交互、水面倒影仍用原对象。
// 顶点静态上传一次，主相机和太阳各自从同一缓冲中选连续区间，不逐帧上传索引。
const MAX_VERTICES=49152;
const MIN_TREES=4;
const identity=new T.Matrix4();

class CrownRun extends T.Mesh {
  constructor(geo,material){
    super(geo,material);
    this.name='AirCrownRun';
    this.frustumCulled=false; // 根据每棵树的原包围球决定区间。
    this.receiveShadow=true;
    this.userData.noOcclude=true;
    this.mainAt=this.sunAt=this.mainCount=this.sunCount=0;
  }
  onBeforeRender(){this.geometry.setDrawRange(this.mainAt,this.mainCount);}
  onBeforeShadow(){this.geometry.setDrawRange(this.sunAt,this.sunCount);}
}

function candidates(cell){
  const entries=[];
  let total=0;
  for(const mesh of cell.group.children){
    const geo=mesh.userData.far;
    if(mesh.userData.action?.type!=='tree'||!geo||geo.index||!geo.boundingSphere)continue;
    const {position,normal,color,sway}=geo.attributes;
    if(position.itemSize!==3||normal?.itemSize!==3||color?.itemSize!==3||sway?.itemSize!==1||
       mesh.rotation.x||mesh.rotation.z||mesh.scale.x!==mesh.scale.y||mesh.scale.x!==mesh.scale.z)continue;
    const {x,y,z}=mesh.position;
    const matrix=new T.Matrix4().compose(mesh.position,mesh.quaternion,mesh.scale);
    entries.push({mesh,geo,x,y,z,scale:mesh.scale.x,angle:mesh.rotation.y,start:total,
      count:position.count,sphere:geo.boundingSphere.clone().applyMatrix4(matrix)});
    total+=position.count;
  }
  if(entries.length<MIN_TREES||total>MAX_VERTICES)return null;
  return {entries,total,root:null,main:new Int32Array(entries.length*2),sun:new Int32Array(entries.length*2)};
}

function prepare(cell,batch,material){
  const {total,entries}=batch;
  // 让长林径的顶点坐标始终在地块附近，避免远端精度随树数下降。
  const origin=entries[0].z;
  const geometry=new T.BufferGeometry();
  const p=new Float32Array(total*3),n=new Float32Array(total*3);
  const c=new Float32Array(total*3),s=new Float32Array(total*3);
  for(const entry of entries){
    const {geo,start,x,y,z,angle,scale}=entry;
    const a=geo.attributes,src=a.position.array,nrm=a.normal.array,wind=a.sway.array;
    c.set(a.color.array,start*3);
    const cos=Math.cos(angle),sin=Math.sin(angle),dx=scale*(cos-.37*sin)-1,dz=scale*(-sin-.37*cos)+.37;
    for(let j=0,k=start*3;j<src.length;j+=3,k+=3){
      p[k]=x+scale*(cos*src[j]+sin*src[j+2]);
      p[k+1]=y+scale*src[j+1];
      p[k+2]=(z-origin)+scale*(-sin*src[j]+cos*src[j+2]);
      n[k]=cos*nrm[j]+sin*nrm[j+2];
      n[k+1]=nrm[j+1];
      n[k+2]=-sin*nrm[j]+cos*nrm[j+2];
      s[k]=wind[j/3];s[k+1]=dx;s[k+2]=dz;
    }
  }
  geometry.setAttribute('position',new T.BufferAttribute(p,3));
  geometry.setAttribute('normal',new T.BufferAttribute(n,3));
  geometry.setAttribute('color',new T.BufferAttribute(c,3));
  geometry.setAttribute('sway',new T.BufferAttribute(s,3));
  geometry.boundingSphere=new T.Sphere();
  for(const item of entries)geometry.boundingSphere.union(item.sphere);
  geometry.boundingSphere.center.z-=origin;
  const root=batch.root=new T.Group();
  root.position.z=origin;
  root.name='AirCrowns';
  root.visible=false;
  root.add(new CrownRun(geometry,material));
  cell.group.add(root);
}

function append(list,next,at,count){
  if(next&&list[next-2]+list[next-1]===at){
    list[next-1]+=count;
    return next;
  }
  list[next]=at;list[next+1]=count;
  return next+2;
}

function submit(park,cell,batch,shadow,mayBuild){
  const {main,sun,entries}=batch;
  const fr=park._coverFrustum;
  let mc=0,sc=0,visible=0;
  const undo=park._skippedDraws,from=undo.length;
  for(const {mesh,geo,x,y,z,scale,angle,sphere,start,count} of entries){
    // 处于长大动画、摇晃、项目着色、裁剪或回溯状态的树立即回到原渲染路径。
    if(!mesh.visible||mesh.geometry!==geo||mesh.material!==park.mat||
       mesh.layers.mask!==1||!mesh.receiveShadow||!mesh.castShadow||
       mesh.scale.x!==scale||mesh.scale.y!==scale||mesh.scale.z!==scale||
       mesh.rotation.x||mesh.rotation.z||mesh.rotation.y!==angle||
       mesh.position.x!==x||mesh.position.y!==y||mesh.position.z!==z)continue;
    const view=fr.intersectsSphere(sphere),light=shadow&&shadow.intersectsSphere(sphere);
    if(view)mc=append(main,mc,start,count);
    if(light)sc=append(sun,sc,start,count);
    if(view||light)visible++;
    undo.push(mesh);
  }
  if(!visible||(!batch.root&&(!mayBuild||visible<MIN_TREES))){
    undo.length=from;
    return false;
  }
  const built=!batch.root;
  if(built)prepare(cell,batch,park.mat);
  const {root}=batch,runs=root.children;
  const need=Math.max(mc,sc)/2;
  while(runs.length<need)root.add(new CrownRun(runs[0].geometry,park.mat));
  for(let i=0;i<runs.length;i++){
    const run=runs[i],j=i*2;
    run.visible=i<need;
    run.castShadow=j<sc;
    run.mainAt=main[j];run.mainCount=j<mc?main[j+1]:0;
    run.sunAt=sun[j];run.sunCount=j<sc?sun[j+1]:0;
  }
  for(let i=from;i<undo.length;i++)undo[i].visible=false;
  root.visible=true;
  return built;
}

export function drawAirCrowns(park,shadow){
  if(!park.flight.active||park.replayLocked||park.indoor||park.streamOptions.legacyAir||
     shadow===true||park.camera.layers.mask!==1)return;
  // 入口与跨地块逐帧准备；未准备好时本帧直接画原树。
  let mayBuild=true;
  for(const cell of park._cellList){
    if(!cell.group.visible||!cell.group.matrixWorld.equals(identity))continue;
    if(cell.airCrowns===undefined)cell.airCrowns=candidates(cell);
    if(cell.airCrowns&&submit(park,cell,cell.airCrowns,shadow,mayBuild))mayBuild=false;
  }
}

export function finishAirCrowns(park){
  for(const cell of park._cellList)if(cell.airCrowns?.root)cell.airCrowns.root.visible=false;
}
