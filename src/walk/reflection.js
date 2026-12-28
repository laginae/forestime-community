// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {riverS,lakeRadius} from './atlas.js';

// 两处水面共用一个小型反射缓冲区。只在岸边更新，远处和省电画质使用天光近似。
export class WaterView{
  constructor(){
    this.camera=new T.PerspectiveCamera();
    this.target=null;this.surface=null;this.previous=-100;
    this.plane=new T.Plane();
    this.eq=new T.Vector4();this.corner=new T.Vector4();
    this.lastPos=new T.Vector3();this.lastDir=new T.Quaternion();
    this.stats={updates:0,skipped:0};
  }
  clear(){
    if(this.surface){
      const u=this.surface.material.uniforms;
      u.hasMirror.value=0;u.mirrorTex.value=null;
    }
    this.surface=null;
  }
  dispose(){
    this.clear();
    if(this.target){this.target.dispose();this.target=null;}
  }
  update(park){
    const {camera,renderer,scene,quality,elapsed}=park;
    const prof=park.getQualityProfile?.();
    const {x,z}=camera.position;
    if((prof?!prof.waterReflection:quality===1)||park.indoor||park.total<50){this.clear();return;}
    const lake=park.total>=365 && lakeRadius(x,z)<1.68;
    const stream=Math.abs(-z-riverS(x))<9.45;
    const surface=lake||stream?park.cells.get(lake?1:0)?.water:null;
    const height=surface?.userData.level;
    if(!surface||camera.position.y<height+.18||camera.rotation.x>.42||
      (lake&&Math.sin(park.yaw)>.64&&x>-20)){
      this.stats.skipped++;this.clear();return;
    }
    const changed=this.lastPos.distanceToSquared(camera.position)>.055 || this.lastDir.angleTo(camera.quaternion)>.056;
    const budget=prof?.reflectionIntervalSec??(quality>=3?.055:quality===2?.077:.17);
    const wait=changed?budget:park.soft?1.6:.54;
    if(this.surface===surface&&elapsed-this.previous<wait&&this.ratio===camera.aspect){this.stats.skipped++;return;}
    this.clear();
    const eye=this.camera;
    eye.aspect=camera.aspect;eye.near=camera.near;eye.far=Math.min(camera.far,220);
    eye.fov=Math.min(126,camera.fov+13);
    eye.position.set(x,2*height-camera.position.y,z);
    eye.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
    eye.updateProjectionMatrix();eye.updateMatrixWorld();
    // 水面在镜像相机中的方程替代近裁剪面，避免水下的河床遮住倒影。
    this.plane.setComponents(0,1,0,-height+.027).applyMatrix4(eye.matrixWorldInverse);
    const n=this.plane.normal,clip=this.eq.set(n.x,n.y,n.z,this.plane.constant);
    const q=this.corner.set(n.x<0?-1:1,n.y<0?-1:1,1,1).applyMatrix4(eye.projectionMatrixInverse);
    const dot=clip.dot(q);if(dot<.001)return;
    clip.multiplyScalar(2/dot);
    const p=eye.projectionMatrix.elements;
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const size=prof?.reflectionSize||(quality>=3?1024:quality===2?832:512);
    const heightPx=Math.max(144,Math.min(768,Math.round(size/camera.aspect)));
    if(!this.target)this.target=new T.WebGLRenderTarget(size,heightPx,{depthBuffer:true});
    else this.target.setSize(size,heightPx);
    const prev=renderer.getRenderTarget(),pending=renderer.shadowMap.needsUpdate;
    const water=[];
    try{
      for(const cell of park.cells.values()){
        if(cell.water&&cell.water.visible){water.push(cell.water);cell.water.visible=false;}
        cell.group.traverseVisible(o=>{
          if(o.userData?.surface==='mirror-water'&&o!==cell.water){water.push(o);o.visible=false;}
        });
      }
      renderer.shadowMap.needsUpdate=false;
      park.rig.horizon.position.copy(eye.position);
      renderer.setRenderTarget(this.target);renderer.render(scene,eye);
      this.stats.updates++;
    }finally{
      renderer.setRenderTarget(prev);renderer.shadowMap.needsUpdate=pending;
      park.rig.horizon.position.copy(camera.position);
      for(const mesh of water)mesh.visible=true;
    }
    const u=surface.material.uniforms;
    u.mirrorTex.value=this.target.texture;u.hasMirror.value=1;
    u.mirrorVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    this.lastPos.copy(camera.position);this.lastDir.copy(camera.quaternion);
    this.previous=elapsed;this.surface=surface;this.ratio=camera.aspect;
  }
}
