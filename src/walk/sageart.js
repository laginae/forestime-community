// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {smooth,mix,clamp} from './atlas.js';
import {TAU} from './geometry.js';
import {grove} from './sagegroveart.js';
import {chamber} from './sageroomart.js';
import {inscription,wallDetail,highlightVerse,pickVerse} from './sagewall.js';
import {bambooStone,folio,replySheet,markJoy,turnPaper,turnLetter,pickReading} from './sageinscriptions.js';

const inside=new Set(['tea','room','object','sage','paper','letter']);
const modes=new Set(['path','door','air','trees','wall','stele','court',...inside]);
const species=arr=>Array.isArray(arr)?arr.slice(0,12).map(x=>Number.isInteger(x)&&x>=0&&x<=3?x:null):[];
const site=n=>Number.isInteger(n)&&n>=0&&n<=4?n:0;
const finite=x=>Number.isFinite(x)?x:0;
function clear(s){
  if(!s)return;
  const materials=new Set(),geo=new Set(),maps=new Set();
  s.scene.traverse(x=>{
    if(x.geometry)geo.add(x.geometry);
    if(x.material)materials.add(x.material);
    if(x.material?.map)maps.add(x.material.map);
    x.shadow?.dispose();
  });
  s.scene.clear();
  for(const g of geo)g.dispose();
  for(const m of materials)m.dispose();
  for(const t of maps)t.dispose();
}
function glowBatch(s,night){
  const pos=[],sizes=[];
  for(const [x,y,z,size] of s.glows){pos.push(x,y,z);sizes.push(size)}
  if(!sizes.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('scale',new T.Float32BufferAttribute(sizes,1));
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:{value:night?.6:.37},screenH:{value:600}},
    vertexShader:'attribute float scale;uniform float screenH;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.z+=min(scale*.21,-p.z*.23);gl_Position=projectionMatrix*p;gl_PointSize=clamp(scale*screenH/max(.01,-p.z),2.,480.);}',
    fragmentShader:'uniform float power;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.64,.19,power*pow(max(0.,1.-r),3.));}'
  });
  s.scene.add(new T.Points(g,m));s.glow=m;
}

// 调用方只需在其绘制循环调用 tick。视角与模型均独立，复用画布但不设置主世界的尺寸、曝光或像素比。
export class SageArt {
  constructor(renderer,{index=0,night=false,soft=false,eco=false,trees=[]}={}){
    this.renderer=renderer;this.index=site(index);this.trees=species(trees);
    this.eco=!!eco;this.night=!!night;this.soft=!!soft;
    this.camera=new T.PerspectiveCamera(46,1,.035,240);
    this.width=0;this.height=0;this.right=0;this.bottom=0;
    this.clock=0;this.last=0;this.yaw=0;this.pitch=0;this.distance=1;
    this.mode='path';this.action='';this.elapsed=0;
    this.verse=-1;this.conceal=false;this.passage=-1;this.page=0;this.rebuild();
  }
  rebuild(){
    if(!this.renderer)return;
    clear(this.space);this.space=null;
    const s={scene:new T.Scene(),trail:[],glows:[],anchors:{},soft:this.soft};
    try{
      if(inside.has(this.mode))chamber(s,this.index,this.night,this.eco);
      else{
        grove(s,this.index,this.trees,this.night,this.eco);
        s.anchors.door??=[0,2.35,-6,2.45];
      }
      glowBatch(s,this.night);
    }catch(e){clear(s);throw e}
    this.space=s;this.tween=null;this.shadow=true;this.dirty=true;this.action='';
    if(this.mode==='wall'){
      wallDetail(s,true);highlightVerse(s,this.verse,this.conceal);
    }
    if(this.mode==='stele')markJoy(s,this.passage,this.conceal);
    if(this.mode==='letter')turnLetter(s,this.passage,this.conceal);
    if(s.paper)turnPaper(s,this.page);
    this.updateCamera();
  }
  setSite(index,trees=this.trees){
    const target=site(index),list=species(trees);
    if(target===this.index&&String(list)===String(this.trees)&&list.length===this.trees.length)return;
    this.index=target;this.trees=list;this.mode='path';this.page=0;this.passage=-1;this.verse=-1;this.conceal=false;
    this.yaw=this.pitch=0;this.distance=1;this.rebuild();
  }
  setNight(on){
    if(!!on===this.night)return;
    this.night=!!on;this.rebuild();
  }
  view(id){
    if(!this.space||!modes.has(id)||['wall','court'].includes(id)&&this.index!==0||
      (id==='stele'||id==='letter')&&this.index!==1||id==='paper'&&this.index<2)return;
    const change=inside.has(id)!==inside.has(this.mode),from=this.current;
    this.mode=id;this.tween=null;this.yaw=this.pitch=0;this.distance=1;
    if(change)this.rebuild();
    else if(!this.soft&&from&&!['trees','wall','stele','paper','letter','court'].includes(id)&&this.last){
      this.tween={at:this.clock,from};this.dirty=true;
    }else{this.updateCamera();this.dirty=true}
    if(id==='wall')wallDetail(this.space,true);
    highlightVerse(this.space,id==='wall'?this.verse:-1,this.conceal);
    markJoy(this.space,id==='stele'?Math.max(0,this.passage):-1,this.conceal);
    if(id==='letter')turnLetter(this.space,this.passage,this.conceal);
  }
  selectPassage(index,hide=false){
    this.passage=Number.isInteger(index)&&index>=0&&index<7?index:-1;
    this.conceal=!!hide;
    if(this.mode==='stele'){markJoy(this.space,this.passage,this.conceal);this.dirty=true}
    if(this.mode==='letter'){turnLetter(this.space,this.passage,this.conceal);this.dirty=true}
  }
  showPage(index){
    if(!Number.isInteger(index)||index<0||index>2)return;
    this.page=index;turnPaper(this.space,index);this.dirty=true;
  }
  selectVerse(index,conceal=false){
    this.verse=Number.isInteger(index)&&index>=0&&index<30?index:-1;
    this.conceal=!!conceal;
    if(this.mode==='wall'){highlightVerse(this.space,this.verse,this.conceal);this.dirty=true}
  }
  inset(rightPx=0,bottomPx=0){
    const a=Math.max(0,finite(rightPx)),b=Math.max(0,finite(bottomPx));
    if(this.right===a&&this.bottom===b)return;
    this.right=a;this.bottom=b;this.dirty=true;this.updateCamera();
  }
  drag(dx,dy){
    if(!this.space)return;
    this.tween=null;
    const inner=inside.has(this.mode),cap=this.mode==='trees'?.27:['wall','stele','paper','letter'].includes(this.mode)?.215:inner?.87:.69;
    this.yaw=clamp(this.yaw-.005*finite(dx),-cap,cap);
    const reading=this.mode==='wall'||this.mode==='stele'||this.mode==='paper'||this.mode==='letter';
    this.pitch=clamp(this.pitch+.004*finite(dy),reading?-.04:inner?-.22:-.18,reading?.2:inner?.37:.41);
    this.dirty=true;this.updateCamera();
  }
  zoom(deltaY){
    const trees=this.mode==='trees';
    const reading=this.mode==='wall'||this.mode==='stele';
    this.distance=clamp(this.distance*Math.exp(clamp(finite(deltaY)*.00083,-.26,.26)),trees?.94:reading?.45:.73,reading?1.08:trees?1.25:1.38);
    this.tween=null;this.dirty=true;this.updateCamera();
  }
  updateCamera(){
    if(!this.space)return;
    const canvas=this.renderer.domElement,w=this.width=Math.max(1,canvas.clientWidth||canvas.width),
      h=this.height=Math.max(1,canvas.clientHeight||canvas.height);
    const usableW=Math.max(w*.25,w-this.right),usableH=Math.max(h*.22,h-this.bottom),ratio=usableW/usableH;
    const cam=this.camera,insideNow=inside.has(this.mode),isTree=this.mode==='trees';
    // 观察窗以未遮挡区域为中心，使用不对称投影。不会变更主渲染器 viewport 或 scissor。
    const factor=insideNow?clamp(1.03/ratio,1,1.61):clamp(1.1/ratio,1,1.43);
    // 注视点、半径、水平角、仰角、垂直视场角
    const presets={
      path:[0,2.95,-6.72,25.67*factor,-.062,.018,46],
      door:[0,3.0,-6.5,10.2*factor,0,-.046,46],
      air:this.index===0?[0,1.2,-4.21,34.8*factor,.074,.74,46]:[0,0,-1.91,28*factor,.298,.64,46],
      trees:[0,0,6.28,49*factor,0,1.238,46],
      court:[-9.96,1.44,-4.65,6.25,1.101,.209,58],
      wall:[inscription.x,inscription.y,inscription.z,5.08,inscription.yaw,.02,2*Math.atan(Math.max(4.31,7.18/ratio)/9.7)*180/Math.PI],
      stele:[bambooStone.x,bambooStone.y,bambooStone.z,4.946,bambooStone.yaw,.026,2*Math.atan(Math.max(4.31,5.39/ratio)/9.52)*180/Math.PI],
      paper:[folio.x,folio.y,folio.z,.576,0,1.429,2*Math.atan(Math.max(.469,.545/ratio)/1.152)*180/Math.PI],
      letter:[replySheet.x-.034,replySheet.y,replySheet.z,.62,0,1.467,2*Math.atan(Math.max(.548,.697/ratio)/1.24)*180/Math.PI],
      room:[0,1.182,-.423,3.15,0,.068,40],
      tea:[.315,.693,.234,1.45,.37,.534,41],
      sage:[0,1.447,-.534,1.71,-.063,.074,42],
      object:[-.622,this.index===3?.815:.778,.034,1.23,-.387,.473,42]
    };
    if(this.index===4){
      // 对话沿用宿主的 sage 入口，镜头始终落在案头书信和星盘上。
      const wide=clamp(1.24/ratio,1,1.42);
      presets.path=[0,3.98,-6.7,27.58*factor,-.077,-.019,46];
      presets.door=[0,4.77,-6.76,14.24*factor,.112,-.118,46];
      presets.air=[0,1.4,-4.85,31.3*factor,.42,.697,46];
      presets.room=[0,1.236,-.61,3.758*wide,-.035,.087,45];
      presets.sage=[-.015,.873,.084,2.361*wide,-.041,.237,43];
      presets.object=[-.702,.984,-.042,1.245*wide,-.138,.134,41];
      presets.tea=[.538,.681,.293,1.155*wide,.334,.479,43];
    }
    let pose=presets[this.mode];
    pose[3]*=this.distance;pose[4]+=this.yaw;pose[5]=clamp(pose[5]+this.pitch,-.21,1.52);
    if(insideNow&&this.mode!=='paper'&&this.mode!=='letter')pose[6]+=Math.min(17,(factor-1)*27);
    if(this.mode==='stele'&&this.passage>=0&&this.distance<.99){
      const u=(2.82-this.passage)*.478*(1-this.distance)*1.92;
      pose[0]+=u*Math.cos(bambooStone.yaw);pose[2]-=u*Math.sin(bambooStone.yaw);
    }
    if(this.mode==='wall'&&this.verse>=0&&this.distance<.99){
      const u=inscription.w*(14.5-this.verse)/34*(1-this.distance)*1.04;
      pose[0]+=u*Math.cos(inscription.yaw);pose[2]-=u*Math.sin(inscription.yaw);
    }
    if(this.tween){
      const t=smooth(0,insideNow?.91:1.48,this.clock-this.tween.at);
      pose=pose.map((v,i)=>mix(this.tween.from[i],v,t));
      if(t>=1)this.tween=null;
    }
    this.current=pose;
    const [x,y,z,d,az,elev,fov]=pose,flat=d*Math.cos(elev);
    cam.position.set(x+Math.sin(az)*flat,Math.max(.72,y+d*Math.sin(elev)),z+Math.cos(az)*flat);
    if(insideNow)cam.position.x=clamp(cam.position.x,-2.91,2.91);
    cam.lookAt(x,y,z);
    // 保持纵向视场相对未遮挡区域固定。
    cam.fov=fov;cam.setViewOffset(usableW,usableH,0,0,w,h);cam.updateMatrixWorld();
    if(!insideNow)this.space.scene.fog.density=isTree?.010:(this.night?.02:.0165);
    if(this.space.glow)this.space.glow.uniforms.screenH.value=canvas.height*usableH/h;
    if(this.space.wisp)this.space.wisp.material.uniforms.scale.value=canvas.height*usableH/h;
  }
  project(x,y,z){
    const p=new T.Vector3(x,y,z).project(this.camera);
    return {x:p.x*.5+.5,y:.5-p.y*.5,visible:p.z>-1&&p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1};
  }
  treePins(){
    if(!this.space?.trail.length)return [];
    const pins=this.space.trail.slice(0,this.trees.length).map(({x,y,z,index})=>({index,...this.project(x,y,z)}));
    if(this.mode==='trees'){
      const available=this.height-this.bottom,margin=Math.min(66,available*.225);
      const minSpace=Math.min(34,(available-2*margin)/5)/this.height,previous=[Infinity,Infinity];
      for(const pin of pins){
        const low=margin/this.height+(5-Math.floor(pin.index/2))*minSpace;
        const upper=Math.min((available-margin)/this.height,previous[pin.index%2]-minSpace);
        pin.y=clamp(pin.y,low,upper);
        previous[pin.index%2]=pin.y;
        pin.visible=pin.visible&&pin.y>0;
      }
    }
    return pins;
  }
  pick(x,y){
    if(!this.space||!Number.isFinite(x)||!Number.isFinite(y))return null;
    if(this.mode==='trees'){
      const pins=this.treePins();
      let best=23,match=null;
      for(const p of pins){
        const d=Math.hypot((p.x-x)*this.width,(p.y-y)*this.height);
        if(p.visible&&d<best){best=d;match=p.index}
      }
      return match;
    }
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),this.camera);
    const reading=pickReading(this.space,ray,this.mode);
    if(reading)return reading;
    const verse=pickVerse(this.space,ray,this.mode==='wall');
    if(verse)return verse;
    for(const id of ['object','tea','sage','door','court']){
      const anchor=this.space.anchors[id];if(!anchor)continue;
      const [u,v,w,r]=anchor;
      if(ray.ray.intersectsSphere(new T.Sphere(new T.Vector3(u,v,w),r)))return id;
    }
    return null;
  }
  touch(id){
    if(!this.space?.object||!['tea','object'].includes(id))return;
    this.space.object.position.copy(this.space.objectBase);
    this.space.object.rotation.set(0,0,0);
    this.shadow=true;
    this.elapsed=0;this.action=id;this.dirty=true;
  }
  ambient(dt){
    const s=this.space,t=this.clock;
    if(this.soft){this.action='';return}
    if(s.water){
      s.water.material.uniforms.time.value=t;
      s.specks.position.set(.31*Math.sin(.38*t),.19*Math.cos(.67*t),0);
    }
    if(s.incense){
      if(s.wisp)s.wisp.material.uniforms.time.value=t;
      const pos=s.incense.geometry.attributes.position;
      const bias=this.action==='tea'?Math.sin(Math.min(1,this.elapsed/3)*Math.PI):0;
      for(let j=0;j<pos.count;j++){
        const h=(t*.39+j/pos.count)%1;
        pos.setXYZ(j,.275+.042*Math.sin(h*6+.42*t)+.017*Math.cos(j*2.21),.668+h*(.227+bias*.163),.55+.024*Math.sin(h*4+j));
      }
      pos.needsUpdate=true;
      s.incense.material.opacity=.068+.13*bias;
    }
    if(!this.action)return;
    this.elapsed+=dt;
    if(this.action==='object'){
      const m=s.object;
      const q=Math.min(1,this.elapsed/1.54),bell=Math.sin(Math.PI*q);
      m.position.copy(s.objectBase);m.rotation.set(0,0,0);
      if(this.index===0)m.rotation.z=-.33*bell*Math.sin(q*Math.PI*3);
      if(this.index===1){
        m.position.x+=.054*bell*Math.sin(q*TAU);
        m.position.z+=.043*bell*Math.cos(q*TAU);
      }
      if(this.index===2)m.rotation.x=TAU*q;
      if(this.index===3)m.rotation.y=bell*.77;
      if(this.index===4)m.rotation.z=-TAU*smooth(0,1,q);
      this.shadow=!this.eco;
      if(q>=1){m.position.copy(s.objectBase);m.rotation.set(0,0,0);this.action=''}
    }else if(this.elapsed>=3)this.action='';
  }
  tick(timestampMs){
    if(!this.space)return;
    const r=this.renderer,c=r.domElement,t=finite(timestampMs);
    if(this.width!==(c.clientWidth||c.width)||this.height!==(c.clientHeight||c.height))this.dirty=true;
    if(!this.dirty&&!this.tween&&(this.soft||this.last&&t>=this.last&&t-this.last<1000/(this.eco?21:32)-1))return;
    const dt=this.last?clamp((t-this.last)/1000,0,.075):0;
    this.last=t;this.clock+=dt;
    if(this.dirty||this.tween)this.updateCamera();
    this.ambient(dt);
    const before=r.shadowMap.needsUpdate;
    try{
      r.shadowMap.needsUpdate=this.shadow&&!this.eco;
      r.render(this.space.scene,this.camera);
      this.shadow=false;this.dirty=false;
    }finally{r.shadowMap.needsUpdate=before}
  }
  dispose(){
    clear(this.space);this.space=null;this.tween=null;this.renderer=null;this.trees=[];
  }
}
