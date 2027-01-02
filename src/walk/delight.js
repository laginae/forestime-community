// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,rgb,disposeGroup} from './geometry.js';
import {sanctuaryZ, track,terrain,riverS,streamY,lakeY,clamp,random,dwellings} from './atlas.js';
import {haloMap} from './craft.js';
import {isPointVisibleInCamera,isAttachedToScene,pruneWildlifeRegistry,triggerValleyBirdLift,createSkyCranes} from './wildlife.js';

export const keepsakeList=[
  {id:'spring_petal',season:1,name:'樱瓣书签',color:'#ffadc9',poem:'夹进旧书里的一瓣早春'},
  {id:'spring_dew',season:1,name:'晨露琉璃珠',color:'#a8f0e4',poem:'草尖滚落的一点微凉晨光'},
  {id:'spring_sprout',season:1,name:'嫩蕨标本',color:'#98d97c',poem:'山坡刚舒展的一卷新绿'},
  {id:'summer_firefly',season:2,name:'萤火玻璃瓶',color:'#ffe97d',poem:'盛着仲夏夜里一缕微光'},
  {id:'summer_feather',season:2,name:'白鹤翎羽',color:'#eef8ff',poem:'山风掠过云端留下的轻羽'},
  {id:'summer_clover',season:2,name:'四叶草书签',color:'#7fd486',poem:'林荫草坡偶遇的一点好运'},
  {id:'autumn_maple',season:3,name:'霜红枫叶',color:'#f06c44',poem:'秋晨被霜色染透的掌心叶'},
  {id:'autumn_ginkgo',season:3,name:'银杏折扇',color:'#f7cc4f',poem:'金风里轻轻晃动的小扇子'},
  {id:'autumn_acorn',season:3,name:'橡果小铃',color:'#d6985c',poem:'林径落叶间拾起的圆润果实'},
  {id:'winter_pinecone',season:4,name:'落雪松塔',color:'#d7e8f4',poem:'挂着一层松雪的温润木果'},
  {id:'winter_crystal',season:4,name:'六角雪晶',color:'#bfe4ff',poem:'落在袖口片刻未融的雪花'},
  {id:'winter_amber',season:4,name:'暖炉松脂',color:'#ffbe66',poem:'带着松木与火光香气的琥珀'}
];

export const wingStyles=[
  {id:0,name:'星光金',need:0,needPlaces:0,a:[1.0,.86,.40],b:[1.0,.96,.72]},
  {id:1,name:'樱瓣粉',need:3,needPlaces:0,a:[1.0,.66,.80],b:[1.0,.91,.95]},
  {id:2,name:'月影蓝',need:6,needPlaces:0,a:[.52,.84,1.0],b:[.88,.96,1.0]},
  {id:3,name:'枫林金',need:9,needPlaces:0,a:[1.0,.52,.26],b:[1.0,.85,.42]},
  {id:4,name:'虹彩星尘',need:12,needPlaces:0,a:[.98,.78,1.0],b:[.76,.98,.94],prism:true},
  {id:5,name:'极光苍翠',need:0,needPlaces:8,a:[.26,.94,.76],b:[.56,.78,1.0]},
  {id:6,name:'云霞幻紫',need:0,needPlaces:12,a:[.88,.54,1.0],b:[1.0,.82,.58]}
];

export const teaFortunes=[
  '捧起温热的茶杯抿了一口 · 记得放松一下肩膀和眉心。',
  '茶雾袅袅升起 · 看看窗外远处的树梢，让眼睛歇一会儿。',
  '热茶暖手，慢吸一口气再缓缓吐出，节奏就回到自己手里。',
  '茶汤清润 · 已经走过的路都种在窗外的林子里了。',
  '炉火微暖，茶烟轻摇 · 休息本身也是专注的一部分。',
  '歇这一刻，下一段工作会更从容、更清晰。'
];

export const catResponses=[
  '橘猫睁开眼望了望你，尾巴轻轻拍了拍垫子。',
  '橘猫发出一阵轻轻的呼噜声，似乎很喜欢炉火和你。',
  '橘猫歪了歪头，伸了个小小的懒腰又蜷回暖垫里。',
  '橘猫眯起眼睛蹭了蹭火光，呼噜声更稳了。'
];

// 惊鹿竹筒三段动作纯函数：蓄水 (fill) -> 倾倒 (tip) -> 回正轻叩 (reset)；减少动态下给清晰静态半倾态
export function shishiOdoshiStage(t,trigger=-99,soft=false){
  if(soft)return {stage:'static',angle:-.18,fill:0.5,pouring:false,knocked:false};
  const cycle=9.2;
  const triggered=trigger>=0&&t>=trigger&&t<trigger+2.4;
  if(triggered){
    const u=(t-trigger)/2.4;
    if(u<.48){
      const k=u/.48;
      return {stage:'tip',angle:-.32+Math.sin(k*Math.PI*.5)*.92,fill:1-k,pouring:k>.25,knocked:false};
    }
    const k=(u-.48)/.52;
    const bounce=k>.72?Math.sin(((k-.72)/.28)*Math.PI)*.10:0;
    return {stage:'reset',angle:.60-(.92*k)+bounce,fill:0,pouring:false,knocked:k>.72};
  }
  const local=((t%cycle)+cycle)%cycle;
  if(local<6.4){
    const u=local/6.4;
    return {stage:'fill',angle:-.35+u*u*.24,fill:u,pouring:false,knocked:false};
  }
  if(local<7.55){
    const u=(local-6.4)/1.15;
    return {stage:'tip',angle:-.11+Math.sin(u*Math.PI*.5)*.74,fill:1-u,pouring:u>.18,knocked:false};
  }
  const u=(local-7.55)/1.65;
  const bounce=u>.62?Math.sin(((u-.62)/.38)*Math.PI)*.11:0;
  return {stage:'reset',angle:.63-(.98*Math.min(1,u*1.12))+bounce,fill:0,pouring:false,knocked:u>.62};
}

function makeBurstPoints(count,colorHex,size,additive=false){
  const pos=new Float32Array(count*3);
  const col=new Float32Array(count*3);
  const base=rgb(colorHex);
  for(let i=0;i<count;i++){
    const k=.86+Math.random()*.28;
    col[i*3]=clamp(base.r*k,0,1);col[i*3+1]=clamp(base.g*k,0,1);col[i*3+2]=clamp(base.b*k,0,1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('color',new T.BufferAttribute(col,3));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,
    blending:additive?T.AdditiveBlending:T.NormalBlending,
    uniforms:{alpha:{value:1},size:{value:size}},
    vertexShader:`
      uniform float size;
      varying vec3 vCol;
      void main(){
        vCol=color;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size/max(.6,-mv.z),2.,22.);
      }`,
    fragmentShader:`
      uniform float alpha;
      varying vec3 vCol;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float s=1.-smoothstep(.25,1.,d);
        if(s*alpha<.01)discard;
        gl_FragColor=vec4(vCol,s*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pts=new T.Points(geo,mat);
  pts.frustumCulled=false;pts.userData.ownMaterial=true;
  return {pts,pos,mat};
}

export class Delight{
  constructor(park){
    this.park=park;
    this.root=new T.Group();this.root.name='Delight';
    park.scene.add(this.root);
    this.collected=new Set();
    this.trailStyle=0;
    this.bestSkips=0;
    this.teaIndex=0;
    this.shakes=[];
    this.bursts=[];
    this.stones=[];
    this.lanterns=[];
    this.treasures=[];
    this.petals=[];
    this.ripples=[];
    this.skyCranes=null;
    this.spawnedDay='';this.spawnedSeason=0;
    this.halo=haloMap();
    this.halo.userData.shared=true;

    // 共享微小波纹环与樱瓣几何（在 dispose 时统一释放，避免频繁分配几何造成内存曲线上漂）
    this._ringGeo=new T.RingGeometry(.84,1.0,24);
    this._ringGeo.rotateX(-Math.PI/2);
    this._petalGeo=new T.PlaneGeometry(.13,.09);

    // 确定性自然观察种子（供 QA 精准复现）
    this.obsSeed=20261224;
    this._obsRand=random(this.obsSeed);
    park._obsSeedPhase=(this._obsRand()*TAU);
    if(typeof park.setObservationSeed!=='function'){
      park.setObservationSeed=seed=>this.setObservationSeed(seed);
    }
    if(typeof park.triggerValleyBirdLift!=='function'){
      park.triggerValleyBirdLift=(x,z)=>triggerValleyBirdLift(park,x,z);
    }
  }
  setObservationSeed(seed){
    const s=Number.isFinite(Number(seed))?(Number(seed)>>>0):20261224;
    this.obsSeed=s;
    this._obsRand=random(s||1);
    this.park._obsSeedPhase=this._obsRand()*TAU;
    this.park._natureCheckAt=0;
    this.park._natureGlobalCooldown=0;
    this.park._natureCooldowns?.clear?.();
    return s;
  }
  _ensureSkyCranes(){
    if(!this.skyCranes&&this.park.mat){
      this.skyCranes=createSkyCranes(this.park,this.root);
    }
    return this.skyCranes;
  }
  setup(data){
    this.collected=new Set(Array.isArray(data.keepsakes)?data.keepsakes:[]);
    this.trailStyle=Number.isInteger(data.trailStyle)?clamp(data.trailStyle,0,6):0;
    this.bestSkips=Number.isInteger(data.bestSkips)?Math.max(0,data.bestSkips):0;
    const rares=new Map();
    if(Array.isArray(data.rares))for(const pair of data.rares){
      if(Array.isArray(pair)&&pair.length>=2)rares.set(pair[0],pair[1]);
    }
    this.park.rareMap=rares;
  }
  isStyleUnlocked(spec){
    if(!spec)return false;
    const places=this.park.sanctuaries?.discovered?.size||0;
    return this.collected.size>=(spec.need||0)&&places>=(spec.needPlaces||0);
  }
  maxUnlockedStyle(){
    let best=0;
    for(const s of wingStyles)if(this.isStyleUnlocked(s))best=s.id;
    return best;
  }
  styleSpec(){
    const chosen=wingStyles[this.trailStyle]||wingStyles[0];
    return this.isStyleUnlocked(chosen)?chosen:wingStyles[0];
  }
  setStyle(id){
    const spec=wingStyles[id];
    if(!this.isStyleUnlocked(spec))return false;
    this.trailStyle=id;
    this.park.events.trail?.(id);
    return true;
  }
  _clearTransientVignettes(){
    for(const pt of this.petals){pt.mesh.removeFromParent();pt.mat.dispose();}
    this.petals=[];
    for(const rp of this.ripples){rp.mesh.removeFromParent();rp.mat.dispose();}
    this.ripples=[];
    if(this.skyCranes){
      disposeGroup(this.skyCranes.root);
      this.skyCranes=null;
    }
  }
  // 飞行火花通常刚好在急转时第一次出现。空模板不生成粒子，也不绘制或上传顶点。
  // 只让渲染器持有一份共用着色程序，避免上次粒子消失后下次又同步编译。
  warmFlightBurst(){
    if(this._airBurst)return this._airBurst;
    const {pts}=makeBurstPoints(0,'#ffffff',46,true);
    pts.visible=false;
    pts.name='FlightBurstPrewarm';
    this.root.add(pts);
    return this._airBurst=pts;
  }
  resetWorld(){
    if(this._airBurst){
      this._airBurst.removeFromParent();
      this._airBurst.geometry.dispose();this._airBurst.material.dispose();
      this._airBurst=null;
    }
    this.shakes=[];
    for(const b of this.bursts){b.pts.removeFromParent();b.pts.geometry.dispose();b.mat.dispose();}
    this.bursts=[];
    for(const s of this.stones){s.mesh.removeFromParent();s.mesh.geometry.dispose();s.mesh.material.dispose();}
    this.stones=[];
    for(const l of this.lanterns)disposeGroup(l.group);
    this.lanterns=[];
    for(const tr of this.treasures)disposeGroup(tr.group);
    this.treasures=[];
    this._clearTransientVignettes();
  }
  dispose(){
    this.resetWorld();
    this.root.removeFromParent();
    this._ringGeo?.dispose();this._ringGeo=null;
    this._petalGeo?.dispose();this._petalGeo=null;
    this.halo?.dispose();this.halo=null;
  }
  burst(x,y,z,colorHex,count=24,opts={}){
    // 天门绝壁敲钟爆发时同步抬升远谷鸟群，静音状态下同样有明确视觉回响
    if(colorHex==='#ffe48f'&&count>=40&&Math.hypot(x-37.2,z-sanctuaryZ(-94.2))<6){
      triggerValleyBirdLift(this.park,x,z);
    }
    const {pts,pos,mat}=makeBurstPoints(count,colorHex,opts.size||46,!!opts.additive);
    const vel=[];
    const spread=opts.spread??1.6,up=opts.up??1.4,gravity=opts.gravity??1.6,life=opts.life??2.2,swirl=opts.swirl??.4;
    for(let i=0;i<count;i++){
      const a=Math.random()*TAU,r=Math.random()*(opts.radius||.35);
      pos[i*3]=x+Math.cos(a)*r;
      pos[i*3+1]=y+(Math.random()-.3)*(opts.height||.4);
      pos[i*3+2]=z+Math.sin(a)*r;
      const spd=(.35+Math.random()*.85)*spread;
      vel.push([Math.cos(a)*spd,(Math.random()*.7+.3)*up,Math.sin(a)*spd,Math.random()*TAU]);
    }
    pts.geometry.attributes.position.needsUpdate=true;
    this.root.add(pts);
    this.bursts.push({pts,pos,vel,mat,age:0,life,gravity,swirl,drag:opts.drag??.96});
  }
  // 惊鹿竹筒倾倒时的清水溅落与钵内微小涟漪（减少动态下保持克制）
  shishiTipSplash(x,y,z){
    const p=this.park;
    if(p.soft)return;
    this.burst(x,y+.08,z,'#d8f6fb',10,{radius:.12,height:.08,spread:.42,up:.65,gravity:3.4,life:.72,size:26});
    this._spawnClampedRipple(x,y+.02,z,.38,x,z,.40,'#dff7fa',1.2);
  }
  // v1.27 穿林掠冠落叶微粒（减少动态与极致省电下克制关闭，防粒子堆积）
  canopyLeafFlutter(x,y,z,season=1){
    const p=this.park;
    if(!p||p.soft||p.quality===1)return;
    if(this.bursts.length>=10)return;
    const col=season===4?'#eaf6ff':season===3?'#f3a43b':season===1?'#ffb7d0':'#8fd274';
    this.burst(x,y,z,col,14,{radius:1.6,height:1.1,spread:1.35,up:.55,gravity:.72,life:2.1,size:52,swirl:1.2});
  }
  // v1.27 旅人互动动作环境回应（绝不改动工时与种树数；pet 严格校验 3.5m 近距接触）
  reactToEmote(emoteId, context = null){
    const p=this.park;
    if(!p)return;
    if(emoteId==='pet'){
      if(context?.variant==='wave')return;
      if(p.room==='hut'){
        const cp=p.catWorldPos||{x:dwellings.hut.x-1.487,y:dwellings.hut.y+.52,z:dwellings.hut.z-1.046};
        if(Math.hypot(p.x-cp.x,p.z-cp.z)>3.5)return;
        p.catUntil=Math.max(p.catUntil||0,p.elapsed+5.5);
        p.catPets=(p.catPets||0)+1;
        if(!p.soft)this.burst(cp.x,cp.y+.25,cp.z,'#ffdf9e',10,{spread:.45,up:.75,gravity:.15,life:1.5,size:30,additive:true});
      }else if(p._wildlifeActors?.deer?.length){
        for(const d of p._wildlifeActors.deer){
          if(d?.pos&&Math.hypot(p.x-d.pos.x,p.z-d.pos.z)<=3.5){
            d.triggerGreet?.(p.elapsed);
            if(!p.soft)this.burst(d.pos.x,d.pos.y+.2,d.pos.z,'#ffe8a6',10,{spread:.55,up:.85,gravity:.18,life:1.6,size:32,additive:true});
            break;
          }
        }
      }
    }else if(emoteId==='pick_leaf'&&!p.soft){
      const col=p.season===4?'#dff2ff':p.season===3?'#f0863a':p.season===1?'#ffb7d0':'#8ad476';
      this.burst(p.x+Math.sin(p.yaw)*.45,p.y-.65,p.z-Math.cos(p.yaw)*.45,col,8,{
        spread:.48,up:.65,gravity:.45,life:1.8,size:38,swirl:.9
      });
    }else if(emoteId==='tea_stretch'&&!p.soft){
      this.burst(p.x+Math.sin(p.yaw)*.35,p.y-.2,p.z-Math.cos(p.yaw)*.35,'#fff6df',6,{
        spread:.25,up:.55,gravity:-.18,life:1.6,size:28,additive:true
      });
    }
  }
  _spawnClampedRipple(x,y,z,maxRadius,poolX,poolZ,poolLimitR,colorHex='#e8f8fb',life=2.1){
    const distFromCenter=Math.hypot(x-poolX,z-poolZ);
    const clampedMax=Math.max(.08,Math.min(maxRadius,poolLimitR-distFromCenter));
    if(clampedMax<=.08||!this._ringGeo)return;
    while(this.ripples.length>=14){
      const old=this.ripples.shift();
      old.mesh.removeFromParent();old.mat.dispose();
    }
    const mat=new T.MeshBasicMaterial({color:colorHex,transparent:true,opacity:.58,depthWrite:false,side:T.DoubleSide});
    const mesh=new T.Mesh(this._ringGeo,mat);
    mesh.position.set(x,y+.012,z);
    mesh.scale.setScalar(.06);
    mesh.userData.ownMaterial=true;mesh.userData.shared=true;mesh.userData.noOcclude=true;
    this.root.add(mesh);
    this.ripples.push({mesh,mat,age:0,life,maxR:clampedMax});
  }
  // W28(d) 水镜樱瓣飘落与严格钳制在池内的微小波纹环（永不越岸）
  spawnMirrorPetalRipples(cx=-38.5,waterY=0,cz=sanctuaryZ(-29.8),count=7,season=1){
    const p=this.park;
    const rand=this._obsRand||Math.random;
    const col=season===4?'#eaf6ff':season===3?'#f8cf5c':season===2?'#b6ecc4':'#ffb7d0';
    const ringCol=season===4?'#d8f0ff':season===3?'#ffe9ad':'#f4f9fc';
    if(p.soft){
      // 减少动态：仅留 2 圈柔和静态水环，无连续飘动粒子
      for(let i=0;i<2;i++){
        const a=rand()*TAU,rr=2.7+rand()*2.4;
        this._spawnClampedRipple(cx+Math.cos(a)*rr,waterY,cz+Math.sin(a)*rr,.46,cx,cz,6.75,ringCol,2.0);
      }
      return;
    }
    while(this.petals.length>18){
      const old=this.petals.shift();
      old.mesh.removeFromParent();old.mat.dispose();
    }
    for(let i=0;i<count;i++){
      const a=rand()*TAU,rr=2.45+rand()*3.55; // 严格落在中心月岛外 (r>2.2) 且池沿内 (r<6.2)
      const tx=cx+Math.cos(a)*rr,tz=cz+Math.sin(a)*rr;
      const startY=waterY+1.65+rand()*1.85;
      const mat=new T.MeshBasicMaterial({color:col,transparent:true,opacity:.92,side:T.DoubleSide,depthWrite:false});
      const mesh=new T.Mesh(this._petalGeo,mat);
      mesh.position.set(tx+(rand()-.5)*.6,startY,tz+(rand()-.5)*.6);
      mesh.rotation.set(rand()*TAU,rand()*TAU,rand()*TAU);
      mesh.userData.ownMaterial=true;mesh.userData.shared=true;mesh.userData.noOcclude=true;
      this.root.add(mesh);
      this.petals.push({
        mesh,mat,tx,tz,waterY,poolX:cx,poolZ:cz,poolLimitR:6.78,ringCol,
        fallSpeed:.48+rand()*.32,swayPhase:rand()*TAU,landed:false,restAge:0
      });
    }
  }
  // W28 实视锥可见的自然观察主调度：绝不对着背面或未加载角色虚报“看见某物”；关闭开关 100% 静默；绝不改动工时/树数
  updateNatureObserve(dt){
    const p=this.park;
    if(!p.natureObserve||dt<=0||p.weekTour||p.flight?.active)return;
    if(p.elapsed<p._natureCheckAt||p.elapsed<p._natureGlobalCooldown)return;
    p._natureCheckAt=p.elapsed+.35;
    const cooldown=20;
    const canFire=id=>p.elapsed-(p._natureCooldowns.get(id)??-999)>=cooldown;
    const fire=(id,msg,fx)=>{
      p._natureCooldowns.set(id,p.elapsed);
      p._natureGlobalCooldown=p.elapsed+6.5;
      if(fx)fx();
      p.events.notice?.(msg);
      p.markDirty?.();
    };
    const cam=p.camera;
    pruneWildlifeRegistry(p);

    // (a) 木屋壁炉前橘猫：仅当在木屋内、距离近且橘猫实际处于相机视锥画幅内时触发
    if(p.room==='hut'){
      const h=dwellings.hut;
      const catPos=p.catWorldPos||{x:h.x-1.487,y:h.y+.52,z:h.z-1.046};
      const dist=Math.hypot(p.x-catPos.x,p.z-catPos.z);
      if(dist<6.5&&canFire('hearth')&&isPointVisibleInCamera(cam,catPos.x,catPos.y,catPos.z,{maxDist:7.8})){
        p.catUntil=Math.max(p.catUntil,p.elapsed+6.0);
        fire('hearth','自然观察 · 炉前橘猫慢悠悠伸了个懒腰，抬起头在暖火光里轻轻打起呼噜',()=>{
          if(!p.soft)this.burst(catPos.x,catPos.y+.24,catPos.z,'#ffdca0',10,{spread:.40,up:.68,gravity:.14,life:1.7,size:30,additive:true});
        });
      }
      return;
    }
    if(p.indoor)return;

    // (c) 云端浮岛 / 星穹云殿白鹤滑翔：校验实体 3D 白鹤确实已加载且正处于视锥画面内
    if(p.skyPlace==='skyisland'||p.skyPlace==='skybridge'){
      const cranes=this._ensureSkyCranes();
      cranes?.update(p.time.value,0);
      if(canFire('sky')&&cranes){
        const visCrane=cranes.isVisibleInCamera(cam);
        if(visCrane){
          cranes.triggerPass(p.skyPlace,p.elapsed);
          const pos=visCrane.pos;
          fire('sky','自然观察 · 远空一对白鹤舒展双翼，正掠过云台前方的晴空',()=>{
            if(!p.soft){
              this.burst(pos.x,pos.y,pos.z,'#fff0b5',p.quality===1?8:14,{radius:1.8,height:.8,spread:.9,up:.35,gravity:.08,life:2.4,size:38,additive:true});
            }
          });
        }
      }
      return;
    }

    // (d) 绯樱水镜花廊：校验水镜池面真实处于相机前方视锥内（背对水池绝不触发），触发樱瓣落水+限界涟漪环
    if(Math.hypot(p.x+38.5,p.z-sanctuaryZ(-29.8))<12.5&&canFire('mirror')){
      const baseY=terrain(-38.5,sanctuaryZ(-29.8),p.total)+.08;
      const waterY=baseY+.065;
      const visiblePool=isPointVisibleInCamera(cam,-38.5,waterY+.35,sanctuaryZ(-29.8),{maxDist:18.5})||
        isPointVisibleInCamera(cam,-34.8,waterY+.20,sanctuaryZ(-29.8),{maxDist:16.5});
      if(visiblePool){
        const winter=p.season===4,autumn=p.season===3,summer=p.season===2;
        const msg=winter?'自然观察 · 几片细雪落在水镜池面，漾开一圈圈极浅的微纹':
          autumn?'自然观察 · 几片银杏金叶轻落水镜，在水面漾开细碎柔纹':
          summer?'自然观察 · 微风吹落嫩叶点在水镜上，池心荡开一圈轻漪':
          '自然观察 · 几瓣早春樱花轻落水镜池面，漾开一圈圈细小波纹';
        fire('mirror',msg,()=>{
          this.spawnMirrorPetalRipples(-38.5,waterY,sanctuaryZ(-29.8),p.quality===1?4:7,p.season);
        });
        return;
      }
    }

    // (b) 林间梅花鹿步入空地低头饮水：校验真实加载的鹿角色在视锥内
    if(canFire('deer')&&p._wildlifeActors?.deer?.length){
      let bestDeer=null,bestDist=Infinity;
      for(const d of p._wildlifeActors.deer){
        if(!isAttachedToScene(d.node,p.scene))continue;
        const dist=Math.hypot(p.x-d.pos.x,p.z-d.pos.z);
        if(dist>22||dist>=bestDist)continue;
        if(isPointVisibleInCamera(cam,d.pos.x,d.pos.y,d.pos.z,{maxDist:23})){
          bestDeer=d;bestDist=dist;
        }
      }
      if(bestDeer){
        bestDeer.triggerDrink(p.elapsed);
        fire('deer','自然观察 · 林间梅花鹿缓步走出空地，在水岸边轻轻低头饮水',()=>{
          if(!p.soft){
            p.pushRipple?.(bestDeer.waterPos.x,bestDeer.waterPos.z,.52);
            this._spawnClampedRipple(bestDeer.waterPos.x,bestDeer.waterPos.y+.03,bestDeer.waterPos.z,.65,bestDeer.waterPos.x,bestDeer.waterPos.z,1.8,'#e2f6fa',1.8);
          }
        });
        return;
      }
    }

    // 水岸微漪观察：同样严格要求水面落点在当前相机视锥内
    const nearLake=p.total>=365&&p.x<-7&&Math.abs(p.z+55)<6.5;
    const nearFalls=Math.hypot(p.x-21.5,p.z-sanctuaryZ(-22.2))<9.8;
    const nearCreek=p.total>=50&&Math.abs(-p.z-21)<5.5&&Math.abs(p.x-track(-p.z))<4.5;
    if((nearLake||nearFalls||nearCreek)&&canFire('shore')){
      const nightOrDusk=p.light>=3;
      const rx=nearLake?-20.2:nearFalls?19.6:p.x+1.2;
      const rz=nearLake?-55.0:nearFalls?sanctuaryZ(-22.2):-riverS(rx);
      const ry=(nearLake?lakeY:nearFalls?streamY+.02:streamY)+.35;
      if(isPointVisibleInCamera(cam,rx,ry,rz,{maxDist:18})){
        const msg=nightOrDusk?'自然观察 · 水面泛起轻漪，几尾萤火正贴着水光翩然掠过':
          '自然观察 · 碧波漾开微纹，薄翅蜻蜓在水岸轻点又飞远';
        fire('shore',msg,()=>{
          if(!p.soft){
            p.pushRipple?.(rx,rz,.72);
            this.burst(rx,ry+.15,rz,nightOrDusk?'#ffe982':'#a6f4ee',p.quality===1?10:18,{
              radius:1.4,height:.65,spread:.95,up:.55,gravity:.10,life:2.5,size:40,swirl:1.1,additive:true
            });
          }
        });
      }
    }
  }
  shakeTree(id){
    const p=this.park;
    const mesh=p.crowns.find(m=>m.userData.action?.id===id);
    const tree=p.map?.trees.get(id);
    if(!tree)return;
    const y=terrain(tree.x,tree.z,p.total);
    if(mesh&&!p.soft){
      const existing=this.shakes.find(s=>s.mesh===mesh);
      if(existing)existing.age=0;
      else this.shakes.push({mesh,age:0,life:1.45,baseX:mesh.rotation.x,baseZ:mesh.rotation.z});
    }
    const winter=p.season===4,autumn=p.season===3;
    const palette=winter?'#eef8ff':tree.species===3?'#ffb7d0':tree.species===2?(autumn?'#ffd147':'#d7e874'):
      tree.species===1?(autumn?'#e88b3a':'#8ac95c'):'#67a87d';
    this.burst(tree.x,y+3.8*tree.scale,tree.z,palette,p.quality===1?18:36,{
      radius:1.65*tree.scale,height:1.4,spread:.95,up:.45,gravity:.85,life:3.6,size:64,swirl:1.25,drag:.97
    });
    if(p.rareMap?.get(id)){
      this.burst(tree.x,y+3.5*tree.scale,tree.z,'#fff0a6',18,{
        radius:1.4,height:1.8,spread:.7,up:1.1,gravity:.12,life:2.6,size:54,additive:true
      });
    }
    p.events.sfx?.('note',id);
    const msg=winter?'轻晃枝梢，抖落一阵细碎松雪':tree.species===3?'轻晃樱枝，落下一阵温柔花雨':
      tree.species===2?'轻晃银杏，金叶打着旋缓缓飘落':'微风与树影轻颤，叶片簌簌落下';
    p.events.notice?.(msg);
  }
  skipStone(site){
    const p=this.park;
    const isLake=site==='lake',isFalls=site==='waterfall';
    const waterY=isLake?lakeY:isFalls?streamY+.02:streamY;
    const bounces=2+Math.floor(Math.random()*4);
    let sx=p.x,sz=p.z,dx,dz;
    if(isLake){
      sx=Math.min(p.x,-18.8);sz=clamp(p.z,-56.5,-53.5);
      const ang=Math.PI+(Math.random()-.5)*.78;
      dx=Math.cos(ang);dz=Math.sin(ang);
    }else if(isFalls){
      sx=17.4;sz=sanctuaryZ(-22.2);
      dx=.94;dz=(Math.random()-.5)*.28;
      const len=Math.hypot(dx,dz);dx/=len;dz/=len;
    }else{
      const dir=Math.sin(p.yaw)>=0?1:-1;
      dx=dir*.94;dz=(Math.random()-.5)*.22;
      const len=Math.hypot(dx,dz);dx/=len;dz/=len;
      sx=p.x+dx*.8;sz=-riverS(sx);
    }
    const geo=new T.IcosahedronGeometry(.085,0);
    geo.scale(1.25,.42,1.05);
    const mat=new T.MeshLambertMaterial({color:'#77736c'});
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(sx,p.y-.35,sz);
    this.root.add(mesh);
    const hops=[];
    let curX=sx,curZ=sz,curY=p.y-.35;
    for(let i=0;i<=bounces;i++){
      const step=isFalls?(i===0?1.7:Math.max(.8,1.35-i*.18)):(i===0?3.4:Math.max(1.3,2.85-i*.42));
      const nx=curX+dx*step;
      const nz=isLake||isFalls?curZ+dz*step:-riverS(nx)+(Math.random()-.5)*.7;
      hops.push({
        x0:curX,z0:curZ,y0:curY,x1:nx,z1:nz,y1:waterY+.03,
        peak:i===0?Math.max(curY+.25,waterY+1.15):waterY+.65*Math.pow(.72,i-1),
        dur:i===0?.46:Math.max(.24,.38-i*.035)
      });
      curX=nx;curZ=nz;curY=waterY+.03;
    }
    this.stones.push({mesh,hops,hopIndex:0,t:0,bounces,isLake,done:false});
    p.events.sfx?.('note',bounces);
  }
  launchWaterLantern(site){
    const p=this.park;
    const isLake=site==='lake'||site==='sakura',isFalls=site==='waterfall';
    const isCoast=site==='coast',isWetland=site==='wetland';
    const waterY=isCoast?-0.52:isWetland?-0.38:isLake?lakeY:isFalls?streamY+.02:streamY;
    const g=new T.Group(),b=new Batch(119);
    b.tube(0,.02,0,.22,.04,.20,'#6e472d',8);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      b.ell(Math.sin(a)*.17,.10,Math.cos(a)*.17,.085,.095,.14,i%2?'#ffd2a6':'#ffab96',[.48,a,0]);
    }
    b.mesh(g,p.mat,false,false);
    const core=new T.Mesh(new T.SphereGeometry(.075,8,8),new T.MeshBasicMaterial({color:'#fff2b8'}));
    core.userData.ownMaterial=true;core.position.y=.12;g.add(core);
    const glow=new T.Sprite(new T.SpriteMaterial({map:this.halo,color:0xffb85c,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false}));
    glow.userData.ownMaterial=glow.userData.shared=true;glow.position.y=.18;glow.scale.set(1.75,1.75,1);g.add(glow);

    let x,z,vx,vz;
    if(isCoast){
      x=p.x+Math.sin(p.yaw)*2.2;z=p.z-Math.cos(p.yaw)*2.2;
      vx=.34;vz=.22+(Math.random()-.5)*.18;
    }else if(isWetland){
      x=p.x+Math.sin(p.yaw)*1.8;z=p.z-Math.cos(p.yaw)*1.8;
      const ang=Math.random()*TAU;vx=Math.cos(ang)*.18;vz=Math.sin(ang)*.18;
    }else if(site==='sakura'){
      x=p.x+Math.sin(p.yaw)*1.8;z=p.z-Math.cos(p.yaw)*1.8;
      const ang=Math.random()*TAU;vx=Math.cos(ang)*.22;vz=Math.sin(ang)*.22;
    }else if(site==='lake'){
      x=-21.1;z=-55+(Math.random()-.5)*1.8;
      const ang=Math.PI+(Math.random()-.5)*.9;
      vx=Math.cos(ang)*.34;vz=Math.sin(ang)*.34;
    }else if(site==='waterfall'){
      x=19.8;z=sanctuaryZ(-22.2)+(Math.random()-.5)*1.2;
      vx=-.025;vz=(Math.random()-.5)*.072;
    }else{
      const dir=Math.sin(p.yaw)>=0?1:-1;
      x=p.x+dir*1.6;z=-riverS(x);
      vx=dir*.56;vz=0;
    }
    g.position.set(x,waterY+.03,z);
    this.root.add(g);
    this.pushCapLantern({kind:'water',isLake:isLake||isCoast||isWetland||site==='waterfall',group:g,glow,x,y:waterY+.03,z,vx,vz,age:0,life:38,seed:Math.random()*TAU});
    p.pushRipple?.(x,z,.65);
    p.events.sfx?.('chime',0);
    p.events.notice?.(isCoast?'一盏暖黄海灯顺着暮潮缓缓漂向海面':isWetland?'一盏莲花河灯在荷塘与流萤间轻漾':site==='sakura'?'一盏花灯漂入樱花湖湾':site==='lake'?'一盏暖黄河灯轻轻漂入湖心':site==='waterfall'?'一盏莲花河灯在飞瀑深潭里随波轻漾':'一盏莲花河灯顺着溪水缓缓漂远');
  }
  launchSkyLantern(){
    const p=this.park;
    const g=new T.Group(),b=new Batch(213);
    b.tube(0,.34,0,.25,.56,.34,'#ffd889',8);
    b.tube(0,.04,0,.22,.03,.22,'#6b4528',8);
    const body=b.mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.92}),false,false);
    if(body)body.userData.ownMaterial=true;
    const glow=new T.Sprite(new T.SpriteMaterial({map:this.halo,color:0xffbe63,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false}));
    glow.userData.ownMaterial=glow.userData.shared=true;glow.position.y=.24;glow.scale.set(2.4,2.4,1);g.add(glow);
    const x=p.x+Math.sin(p.yaw)*2.2,z=p.z-Math.cos(p.yaw)*2.2;
    const floor=p.regions?.groundY?p.regions.groundY(x,z):terrain(x,z,p.total);
    const y=Math.max(p.y+.15,floor+1.2);
    g.position.set(x,y,z);
    this.root.add(g);
    this.pushCapLantern({kind:'sky',group:g,glow,body,x,y,z,vx:(Math.random()-.5)*.28+.18,vz:(Math.random()-.5)*.22-.16,vy:.58,age:0,life:46,seed:Math.random()*TAU});
    this.burst(x,y,z,'#ffdc82',14,{spread:.5,up:.7,gravity:-.15,life:1.8,size:40,additive:true});
    p.events.sfx?.('chime',1);
    p.events.notice?.('放飞了一盏孔明灯，暖光正缓缓升向夜空');
  }
  pushCapLantern(item){
    while(this.lanterns.length>=6){
      const old=this.lanterns.shift();
      disposeGroup(old.group);
    }
    this.lanterns.push(item);
  }
  checkDayRollover(today){
    if(!today||!this.park.atlas||this.park.atlas.revision===-1)return;
    if(this.spawnedDay&&this.spawnedDay!==today){
      this.park.atlas.today=today;
      this.spawnKeepsakes();
    }
  }
  spawnKeepsakes(){
    for(const tr of this.treasures)disposeGroup(tr.group);
    this.treasures=[];
    const p=this.park;
    if(!p.atlas||p.atlas.revision===-1)return;
    const today=p.atlas.today||'2026-12-24';
    this.spawnedDay=today;this.spawnedSeason=p.season;
    let seed=0;
    for(let i=0;i<today.length;i++)seed=(seed*31+today.charCodeAt(i))>>>0;
    seed^=(p.season*2654435761)>>>0;
    const rand=random(seed);

    const seasonal=keepsakeList.filter(k=>k.season===p.season&&!this.collected.has(k.id));
    const others=keepsakeList.filter(k=>k.season!==p.season&&!this.collected.has(k.id));
    const picks=[];
    if(seasonal.length){
      picks.push(...seasonal.slice(0,2));
    }else if(others.length){
      picks.push(others[Math.floor(rand()*others.length)]);
    }
    if(!picks.length)return;

    const spots=[
      {x:track(6.8)-2.4,z:-6.8},
      {x:track(12.8)+3.2,z:-12.8},
      {x:-7.8,z:-27.2},
      {x:16.8,z:sanctuaryZ(-7.2)},
      {x:-14.6,z:sanctuaryZ(-9.8,'observatory')},
      {x:18.2,z:sanctuaryZ(-27.4)},
      {x:15.4,z:sanctuaryZ(-31.2)},
      {x:14.2,z:sanctuaryZ(-49.8)},
      {x:32.8,z:sanctuaryZ(-30.5,'meadow')},
      {x:-29.8,z:sanctuaryZ(-29.8)},
      {x:-28.5,z:sanctuaryZ(-84.0)},
      {x:-33.0,z:sanctuaryZ(-98.5)},
      {x:-6.8,z:sanctuaryZ(-40.0),sky:true}
    ];
    if(p.total>=50)spots.push({x:track(14.3)+2.2,z:-14.3},{x:track(27.5)-2.3,z:-27.5});
    if(p.total>=200)spots.push({x:track(41.5)+3.2,z:-41.5});
    if(p.total>=365)spots.push({x:-13.2,z:-53.4});
    for(let i=spots.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [spots[i],spots[j]]=[spots[j],spots[i]];
    }
    for(let i=0;i<picks.length&&i<spots.length;i++){
      const item=picks[i],spot=spots[i];
      let sx=spot.x,sz=spot.z;
      if(!spot.sky&&p.canStand&&!p.canStand(sx,sz)){
        const safe=p.findSafeStand(sx,sz);sx=safe.x;sz=safe.z;
      }
      const y=spot.sky?28.15:p.walkHeight(sx,sz)+.62;
      const g=new T.Group();g.position.set(sx,y,sz);
      const gem=new T.Mesh(new T.OctahedronGeometry(.21,0),new T.MeshBasicMaterial({color:item.color}));
      gem.userData.ownMaterial=true;gem.scale.set(.82,1.28,.82);g.add(gem);
      const ring=new T.Mesh(new T.TorusGeometry(.34,.022,6,28),new T.MeshBasicMaterial({color:'#fff2bc',transparent:true,opacity:.72}));
      ring.userData.ownMaterial=true;ring.rotation.x=Math.PI/2.4;g.add(ring);
      const glow=new T.Sprite(new T.SpriteMaterial({map:this.halo,color:item.color,transparent:true,opacity:.62,blending:T.AdditiveBlending,depthWrite:false}));
      glow.userData.ownMaterial=glow.userData.shared=true;glow.scale.set(1.5,1.5,1);g.add(glow);
      this.root.add(g);
      this.treasures.push({item,group:g,gem,ring,glow,x:sx,y,z:sz,seed:i*2.1});
    }
  }
  collectKeepsake(id){
    const idx=this.treasures.findIndex(t=>t.item.id===id);
    if(idx<0)return false;
    const tr=this.treasures[idx],p=this.park;
    this.treasures.splice(idx,1);
    disposeGroup(tr.group);
    const prevUnlock=this.maxUnlockedStyle();
    this.collected.add(id);
    p.refreshCabinKeepsakes?.();
    const nextUnlock=this.maxUnlockedStyle();
    this.burst(tr.x,tr.y,tr.z,tr.item.color,28,{spread:1.5,up:1.7,gravity:.65,life:2.4,size:52,additive:true});
    p.events.sfx?.('discover',0);
    p.events.keepsake?.(id);
    const extra=nextUnlock>prevUnlock?' · 解锁新翼迹「'+wingStyles[nextUnlock].name+'」！':'';
    p.events.notice?.('拾得「'+tr.item.name+'」· '+tr.item.poem+'（'+this.collected.size+'/12）'+extra);
    return true;
  }
  extraHits(){
    if(!this.treasures.length)return this._emptyHits||(this._emptyHits=[]);
    if(!this._hitsCache)this._hitsCache=[];
    this._hitsCache.length=this.treasures.length;
    for(let i=0;i<this.treasures.length;i++){
      const tr=this.treasures[i];
      let slot=this._hitsCache[i];
      if(!slot||slot.action.id!==tr.item.id){
        slot={action:{type:'keepsake',id:tr.item.id,title:'拾取「'+tr.item.name+'」'},point:new T.Vector3(tr.x,tr.y,tr.z),r:1.05};
        this._hitsCache[i]=slot;
      }else{
        slot.point.set(tr.x,tr.y,tr.z);
      }
    }
    return this._hitsCache;
  }
  update(t,dt){
    const p=this.park;
    // 更新云台白鹤
    if(p.skyPlace==='skyisland'||p.skyPlace==='skybridge'||(p.flight?.active&&p.y>20)){
      this._ensureSkyCranes()?.update(t,dt);
    }else if(this.skyCranes){
      this.skyCranes.root.visible=false;
    }
    // 1. 树冠摇动回弹
    for(let i=this.shakes.length-1;i>=0;i--){
      const s=this.shakes[i];s.age+=dt;
      if(s.age>=s.life||!s.mesh.parent){
        s.mesh.rotation.x=s.baseX;s.mesh.rotation.z=s.baseZ;
        this.shakes.splice(i,1);
      }else{
        const k=Math.exp(-s.age*3.6)*.046;
        s.mesh.rotation.z=s.baseZ+Math.sin(s.age*23)*k;
        s.mesh.rotation.x=s.baseX+Math.cos(s.age*19)*k*.65;
      }
    }
    // 2. 粒子爆发（落花、水花、星芒、火星）
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i];b.age+=dt;
      if(b.age>=b.life){
        b.pts.removeFromParent();b.pts.geometry.dispose();b.mat.dispose();
        this.bursts.splice(i,1);continue;
      }
      const n=b.vel.length;
      for(let j=0;j<n;j++){
        const v=b.vel[j];
        v[0]*=b.drag;v[2]*=b.drag;v[1]-=b.gravity*dt;
        b.pos[j*3]+=(v[0]+Math.sin(t*2.4+v[3])*b.swirl*.35)*dt;
        b.pos[j*3+1]+=v[1]*dt;
        b.pos[j*3+2]+=(v[2]+Math.cos(t*2.1+v[3])*b.swirl*.35)*dt;
      }
      b.pts.geometry.attributes.position.needsUpdate=true;
      const u=b.age/b.life;
      b.mat.uniforms.alpha.value=Math.sin(Math.min(1,u*5)*Math.PI*.5)*(1-u*u);
    }
    // 2b. 水镜樱瓣飘落与触水生成钳制波纹环
    for(let i=this.petals.length-1;i>=0;i--){
      const pt=this.petals[i];
      if(!pt.landed){
        pt.mesh.position.y-=pt.fallSpeed*dt;
        pt.mesh.position.x+=(pt.tx-pt.mesh.position.x)*Math.min(1,dt*1.2)+Math.sin(t*2.3+pt.swayPhase)*.18*dt;
        pt.mesh.position.z+=(pt.tz-pt.mesh.position.z)*Math.min(1,dt*1.2)+Math.cos(t*1.9+pt.swayPhase)*.16*dt;
        pt.mesh.rotation.x+=dt*1.6;pt.mesh.rotation.y+=dt*2.1;
        if(pt.mesh.position.y<=pt.waterY+.014){
          // 钳制到池内安全半径，绝不落在岸上
          const dx=pt.mesh.position.x-pt.poolX,dz=pt.mesh.position.z-pt.poolZ;
          const r=Math.hypot(dx,dz);
          if(r>pt.poolLimitR-.35){
            const s=(pt.poolLimitR-.35)/r;
            pt.mesh.position.x=pt.poolX+dx*s;pt.mesh.position.z=pt.poolZ+dz*s;
          }
          pt.mesh.position.y=pt.waterY+.014;
          pt.mesh.rotation.set(-Math.PI/2,0,pt.swayPhase);
          pt.landed=true;pt.restAge=0;
          this._spawnClampedRipple(pt.mesh.position.x,pt.waterY,pt.mesh.position.z,.52,pt.poolX,pt.poolZ,pt.poolLimitR,pt.ringCol,1.9);
          p.pushRipple?.(pt.mesh.position.x,pt.mesh.position.z,.35);
        }
      }else{
        pt.restAge+=dt;
        pt.mat.opacity=.92*(1-clamp(pt.restAge/3.2,0,1));
        if(pt.restAge>=3.2){
          pt.mesh.removeFromParent();pt.mat.dispose();
          this.petals.splice(i,1);
        }
      }
    }
    // 2c. 钳制水面波纹环扩展与淡出
    for(let i=this.ripples.length-1;i>=0;i--){
      const rp=this.ripples[i];
      rp.age+=dt;
      if(rp.age>=rp.life){
        rp.mesh.removeFromParent();rp.mat.dispose();
        this.ripples.splice(i,1);continue;
      }
      const u=rp.age/rp.life;
      rp.mesh.scale.setScalar(.08+u*rp.maxR);
      rp.mat.opacity=.55*(1-u)*(1-u);
    }
    // 3. 打水漂石子
    for(let i=this.stones.length-1;i>=0;i--){
      const st=this.stones[i],hop=st.hops[st.hopIndex];
      st.t+=dt;
      const u=clamp(st.t/hop.dur,0,1);
      const x=hop.x0+(hop.x1-hop.x0)*u;
      const z=hop.z0+(hop.z1-hop.z0)*u;
      const y=hop.y0+(hop.y1-hop.y0)*u+4*(hop.peak-(hop.y0+hop.y1)*.5)*u*(1-u);
      st.mesh.position.set(x,y,z);
      st.mesh.rotation.y+=dt*14;st.mesh.rotation.z=.22*Math.sin(u*Math.PI);
      if(u>=1){
        p.pushRipple?.(hop.x1,hop.z1,st.hopIndex===st.hops.length-1?.85:.62);
        this.burst(hop.x1,hop.y1+.04,hop.z1,'#e6f8ff',12,{spread:.95,up:1.3,gravity:3.6,life:.75,size:34});
        p.events.sfx?.('plop',st.hopIndex);
        st.hopIndex++;st.t=0;
        if(st.hopIndex>=st.hops.length){
          st.mesh.removeFromParent();st.mesh.geometry.dispose();st.mesh.material.dispose();
          this.stones.splice(i,1);
          const rec=st.bounces>this.bestSkips;
          if(rec){this.bestSkips=st.bounces;p.events.skip?.(st.bounces);}
          p.events.notice?.('石子在水面轻跃 '+st.bounces+' 下'+(rec?' · 新纪录！':'（最高 '+this.bestSkips+' 下）'));
        }
      }
    }
    // 4. 河灯与孔明灯
    for(let i=this.lanterns.length-1;i>=0;i--){
      const l=this.lanterns[i];l.age+=dt;
      if(l.age>=l.life){disposeGroup(l.group);this.lanterns.splice(i,1);continue;}
      const fade=Math.min(1,l.age/1.2)*(1-Math.max(0,(l.age-(l.life-6))/6));
      if(l.kind==='water'){
        l.x+=l.vx*dt;
        l.z=l.isLake?l.z+l.vz*dt:-riverS(l.x)+Math.sin(t*.7+l.seed)*.25;
        const bob=Math.sin(t*2.1+l.seed)*.022;
        l.group.position.set(l.x,l.y+bob,l.z);
        l.group.rotation.y+=dt*.22;
      }else{
        l.x+=(l.vx+Math.sin(t*.45+l.seed)*.18)*dt;
        l.z+=(l.vz+Math.cos(t*.38+l.seed)*.14)*dt;
        l.y+=l.vy*dt;
        l.group.position.set(l.x,l.y,l.z);
        l.group.rotation.y+=dt*.18;
        l.group.rotation.z=Math.sin(t*.9+l.seed)*.06;
        if(l.body)l.body.material.opacity=.92*fade;
      }
      l.glow.material.opacity=(.66+.12*Math.sin(t*4.5+l.seed))*fade;
    }
    // 5. 季节信物悬浮与靠近自动拾取
    for(let i=this.treasures.length-1;i>=0;i--){
      const tr=this.treasures[i];
      if(!p.soft){
        tr.group.position.y=tr.y+Math.sin(t*2.2+tr.seed)*.11;
        tr.gem.rotation.y+=dt*1.15;
        tr.ring.rotation.z+=dt*.85;
        tr.glow.material.opacity=.50+.16*Math.sin(t*3.1+tr.seed);
      }
      if(!p.indoor&&Math.hypot(p.x-tr.x,p.z-tr.z)<1.25&&Math.abs(p.y-tr.y)<2.1){
        this.collectKeepsake(tr.item.id);
      }
    }
  }
}
