// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {SceneBatch as Batch,makeSign} from './geometry.js';
import {buildGardenSite,gardenSiteSteps,gardenLight,primeGardenMap,planter,dayLanding,summitStep,legacyGarden,disposeGarden} from './futureart.js';
import {L} from './walklang.js';

// Local garden coordinates, shared by the coast, the minimap and the landing solver.
export const isle={x:162,z:48,y:.55};
const {hypot,abs,sin,cos,PI,min,max}=Math;
const coastCacheBytes=10*1024*1024;
const clamp=v=>min(1,max(0,v));
const route=x=>{const f=clamp((x-148)/13.8);return 48+4.68*f*f*(3-2*f)};
const bed=Array.from({length:8},(_,i)=>planter(i));
const trees=[[-4.55,.85],[-4.5,2.1],[-7.1,-4.65],[.31,-6],[5.15,-2.57],[5.45,-4.29],[-1.6,-7.35],[-5.9,-7.19]];
// 七枚桥畔叶签只由本地已确认的日期驱动。没有标题、动作、分钟、存档或额外计时器。
function weeklyPost(i){
  const x=147+5*i*.347;
  const a=-Math.atan((route(x+.15)-route(x-.15))/.30);
  return {x:x-1.18*sin(a),z:route(x)-1.18*cos(a)};
}
const dayStones=Array.from({length:7},(_,i)=>{
  // 与木栏真实直梁共用立柱端点。周三避开山门竖梁，托底始终压在栏杆上。
  const a=weeklyPost(i),b=weeklyPost(i+1),u=i===2 ? .316 : .5;
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,a:-Math.atan2(b.z-a.z,b.x-a.x)};
});
const terraces=[[0,0,5.02],[-4.5,-3.8,3.69],[3,-3.6,3.05]];
const includes=(x,z)=>x>=146.5&&x<174&&z>=18&&z<=55;
export function gardenPath(t){
 if(t<=1){const x=147+15*t;return [x,route(x)]}
 if(t<=2)return [162,route(162)*(2-t)+46*(t-1)];
 if(t<=3)return [162+3.45*(t-2),46-2*Math.sqrt(t-2)];
 const [x,,z]=t<=4?dayLanding((t-3)*12.72):summitStep(clamp(t-4));
 return [isle.x+x,isle.z+z];
}
function steps(x,z){
 const at=clamp((-z-19.15)/4.84);
 const [cx,h]=summitStep(at);
 if(abs(x-cx)>.78)return null;
 return h+.10;
}
// null: normal terrain. A numeric deck height always wins over the ocean below.
export function islandHeight(wx,wz){
 if(!includes(wx,wz))return null;
 const x=wx-isle.x,z=wz-isle.z;
 if(wx<=162.8&&abs(wz-route(wx))<=1.12)return .65;
 if(z<-23.57&&hypot(x-3.67,z+26)<2.44){
   const a=abs(x-3.67),d=z+26;
   // Blend the last 40 cm into the pavilion's circular landing, including the centre.
   const top=a<1.52&&d<1.42?7.99:d>1.96?7.70:7.84;
   return isle.y+min(top,7.07+max(0,-23.57-z)*1.53);
 }
 if(z<=-19.12&&z>=-24.1){
   const h=steps(x,z);
   if(h!==null)return isle.y+h;
 }
 if(z<=-3.7&&z>=-19.7){
   const i=clamp((-z-4)/(1.19*13))*13;
   const [u,h]=dayLanding(i);
   if(abs(x-u)<.81)return isle.y+h+.077;
 }
 for(const [u,v,r] of terraces)if(hypot(x-u,z-v)<r){
   const a=abs(x+3.69),d=abs(z+4.10);
   if(a<2.36&&d<1.98)return isle.y+.61;
   if(a<1.29&&d<2.8)return isle.y+.12+(.46*clamp((2.80-d)/.82));
   return isle.y+.11;
 }
 return null;
}
export function islandStand(x,z){
 if(!includes(x,z))return null;
 const y=islandHeight(x,z);
 if(y===null)return null;
 if(x<155)return true;
 const u=x-isle.x,v=z-isle.z;
 if(v<-23.91&&abs(u-3.67)<2.4){
   if(v<-27||abs(u-3.67)>1.05&&v<-24.56)return false;
   return true;
 }
 if(v<-7)return true;
 if(u<-1.55&&v<-1.8){
   if(v<-5.13&&abs(u+3.69)<2.22)return false;
   if(abs(u+3.69)<1.50&&abs(v+3.61)<.72)return false;
   if(abs(abs(u+3.69)-1.82)<.38&&abs(v+4.1)<1.84)return false;
 }
 if(trees.some(([a,b])=>hypot(a-u,b-v)<.54))return false;
 return !bed.some(([a,,b])=>hypot(a-u,b-v)<.81);
}
export function islandFlightFloor(x,z){
 if(!includes(x,z))return -Infinity;
 const dx=x-165.67,dz=z-22;
 const r=hypot(dx,dz);
 if(r<8)return r<2.6?14.3:max(0,12-r*1.25);
 if(abs(x-158.31)<2.82&&abs(z-43.9)<2.3)return 5.15;
 const y=islandHeight(x,z);
 return y==null?-Infinity:y+(z<44?2.72:.14);
}
// Keep silhouettes along the shore, with fewer facets on distant foliage and
// thin rails. The dedicated close-up viewer keeps its high-resolution models.
class ShoreBatch extends Batch {
 static plantCapacity=2976;
 ell(x,y,z,w,h,d,c,rot,wind=0,fine=false){
   return super.ell(x,y,z,w,h,d,c,rot,wind,fine&&z>-6&&w>.7);
 }
 tube(x,y,z,r,h,top,c,n=7,rot,wind=0){
   const sides=r<.14?4:r<.45?min(n,6):r<1.8?min(n,10):n;
   return super.tube(x,y,z,r,h,top,c,sides,rot,wind);
 }
}
function jetty(group,b){
 const wood='#925937',ink='#493d30',rim='#d89d5a';
 for(let i=0;i<=43;i++){
   const wx=147+i*.347,x=wx-isle.x,z=route(wx)-isle.z;
   const yaw=-Math.atan((route(wx+.15)-route(wx-.15))/.30);
   b.box(x,.026,z,.429,.147,2.51,i%3===1?'#ba8156':'#ab744b',[0,yaw,0]);
   if(i%5===0&&i<40)for(const s of [-1,1]){
      const a=x+s*1.18*sin(yaw),c=z+s*1.18*cos(yaw);
      b.tube(a,-.49,c,.082,2.68,.076,ink,7);
      b.tube(a,.86,c,.105,.091,.108,rim,8);
      if(i%10===0){
        b.tube(a,1.02,c,.096,.24,.104,'#fff0ab',7);
        b.tube(a,1.19,c,.164,.11,.038,'#294748',7);
        b.lights.push([a,1.02,c,.78]);
      }
      if(i>=5){
        const px=wx-5*.347,pY=-Math.atan((route(px+.15)-route(px-.15))/.30);
        b.beam([px-isle.x+s*1.18*sin(pY),.62,route(px)-isle.z+s*1.18*cos(pY)],[a,.62,c],.062,.06,wood);
      }
   }
 }
 const x=-10,z=route(152)-48;
 for(const side of [-1,1]){
   b.tube(x,1.46,z+1.30*side,.1,2.92,.098,'#874732',9);
   b.tube(x,2.55,z+1.30*side,.13,.14,.13,rim,8);
   b.tube(x,2.03,z+1.22*side,.13,.32,.14,'#ffbe61',8);
   b.lights.push([x,2.03,z+1.22*side,1.3]);
 }
 b.box(x,2.86,z,.22,.21,3.51,wood);
 b.box(x,3.14,z,.44,.17,3.83,'#314541');
 b.box(x,3.01,z,.46,.07,3.84,rim);
 return makeSign(group,[L('未 来 林 地','Future grove')],[x-.14,2.7,z],-PI/2,1.71,false);
}
export class CoastGarden{
 constructor(park){
   this.request=0;this.version=0;this.counts={mount:0,reuse:0,change:0,skip:0,discard:0};
   this.park=park;this.model={plots:[],days:[],progress:0};this.token='';this.refresh=0;this.page=0;
   this.prep={started:0,slices:0,prepared:0,mounted:0,abandoned:0,maxMs:0,compiled:0,polled:0,maps:0};
   this.range=Infinity;
 }
 travel(kind,page=0){
   if(!this.enabled)return;
   const p=this.park;
   this.page=page;this.refresh=0;this.request++;
   const pier=kind==='pier'||kind==='walk';
   p.stopWeekTour();p.stopCinematic('garden');
   p.teleportTransition(()=>{
     if(!this.enabled)return;
     if(kind==='fly')p.flight.launchAt(162,52.35,14,0,-.75);
     else {
       p.setMode('free');
       if(pier){
         p.setAt(-48,142,1.61,-.03);
         if(kind==='walk'&&!p.soft)this.startWalk();
       }
       else p.setAt(-52.44,162,0,-.16);
     }
     p.markDirty();
   },kind==='fly'?L('未来林地上空 · F 降落','Above the grove · F to land'):
     kind==='walk'&&!p.soft?L('沿桥漫游 · 移动或按 Esc 接管','Garden stroll · Move or Esc to take over'):
     pier?L('沿木桥穿过金边山门，前往未来林地','Follow the pier through the gate to the grove'):
     L('未来林地 · E 翻看计划，F 起飞','Future grove · E to explore, F to fly'),pier?142:162,pier?48:kind==='fly'?52.35:52.44);
   if(p._warpPending)this.travelTicket=p._warpSeq;
 }
 startWalk(){
   const nodes=[[142,48]],lengths=[0];
   // Arc length keeps the traveller at a steady pace through the bend and on the climb.
   for(let n=0;n<=500;n++){
     const point=gardenPath(n/100),prev=nodes.at(-1);
     const dy=islandHeight(...point)-(islandHeight(...prev)??.65);
     lengths.push(lengths.at(-1)+hypot(point[0]-prev[0],point[1]-prev[1],dy));
     nodes.push(point);
   }
   this.stroll={nodes,lengths,s:0,i:1};
 }
 advance(dt){
   const p=this.park,a=this.stroll;
   if(!a)return false;
   if(!this.enabled||p.flight.active||p.seated||p.mode!=='free'||p.soft||p.weekTour||p.leisure?.activeMode){
     this.stroll=null;return false;
   }
   if(a.arrived!==undefined){
     a.arrived=Math.min(1,a.arrived+dt*.65);
     const s=a.arrived*a.arrived*(3-2*a.arrived);
     p.yaw=a.yaw+(PI-a.yaw)*s;p.pitch=a.pitch+(-.23-a.pitch)*s;
     if(a.arrived===1){
       this.stroll=null;
       p.events.notice?.(L('已登愿景山 · E 查看年度目标','Summit reached · E for yearly goals'));
     }
     return true;
   }
   const {nodes,lengths}=a,end=lengths.at(-1);
   a.s=min(end,a.s+dt*(p.z<30?1.65:2.35));
   const sample=(s,main)=>{
     let i=a.i;
     while(i<nodes.length-1&&s>lengths[i])i++;
     if(main)a.i=i;
     const f=clamp((s-lengths[i-1])/(lengths[i]-lengths[i-1]));
     return [nodes[i-1][0]*(1-f)+nodes[i][0]*f,nodes[i-1][1]*(1-f)+nodes[i][1]*f];
   };
   const [x,z]=sample(a.s,true),[tx,tz]=sample(a.s+1.38,false);
   if(!p.canStand(x,z)){this.stroll=null;return false;}
   p.x=x;p.z=z;
   const angle=end-a.s<.4?0:Math.atan2(tx-x,z-tz);
   const k=1-Math.exp(-dt*5);
   p.yaw+=Math.atan2(sin(angle-p.yaw),cos(angle-p.yaw))*k;
   p.pitch+=((z<29.5?.41:z<40?.02:-.105)-p.pitch)*k;
   if(a.s>=end){
     a.arrived=0;a.yaw=Math.atan2(sin(p.yaw),cos(p.yaw));a.pitch=p.pitch;
     if(a.yaw<0)a.yaw+=2*PI;
   }
   return true;
 }
 get enabled(){return !!this.park.atlas?.futureHost&&!this.park.replayLocked&&this.park.atlas.revision>=0}
 setWeek(data){
   const stamp=data?.week;
   const valid=typeof stamp==='string'&&/^\d{4}-\d\d-\d\d$/.test(stamp)&&Number.isFinite(Date.parse(stamp))&&
     new Date(stamp).getUTCDay()===1&&new Date(stamp).toISOString().slice(0,10)===stamp&&
     Array.isArray(data.active)&&data.active.length===7&&data.active.every(x=>typeof x==='boolean')&&
     Number.isInteger(data.today)&&data.today>=0&&data.today<7;
   const next=valid?{week:stamp,today:data.today,active:data.active.map((x,i)=>x&&i<=data.today)}:null;
   if(JSON.stringify(this.week||null)===JSON.stringify(next))return false;
   this.week=next;
   this.dropStones();this.park.markDirty();
   return true;
 }
 dropStones(){
   if(this.stones)disposeGarden(this.stones);
   this.stones=null;
 }
 hideStones(hidden){
   this.capture=hidden;
   if(this.stones)this.stones.visible=!hidden;
   this.park.markDirty();
 }
 showStones(near){
   if(!this.week||!this.enabled||!near){if(this.stones)this.dropStones();return;}
   if(this.capture||this.stones)return;
   const b=new Batch(186),root=new T.Group();
   root.name='WeeklyLeaves';root.position.set(isle.x,isle.y,isle.z);
   const leaf=['#8bba68','#4dac8d','#df994b','#85b2bb'][this.park.season-1]||'#71a782';
   for(let i=0;i<dayStones.length;i++){
     const point=dayStones[i],x=point.x-isle.x,z=point.z-isle.z,y=.706;
     // 搁在外侧木栏顶面的托盘，不挡通行，也不改变碰撞边界。
     b.tube(x,y-.044,z,.155,.049,.19,'#6b4938',10);
     b.tube(x,y-.012,z,.187,.018,.189,i===this.week.today?'#ffdc8a':'#c99863',10);
     b.ell(x,y+.026,z,.164,.059,.131,'#718784',[.04,point.a,.075]);
     if(!this.week.active[i])continue;
     b.ell(x,y+.094,z,.124,.059,.103,'#d9bf8b',[-.03,point.a,-.15]);
     b.tube(x,y+.19,z,.012,.153,.008,'#536c46',6);
     b.ell(x-.067,y+.211,z,.096,.037,.056,leaf,[0,point.a,-.5]);
     b.ell(x+.057,y+.247,z,.084,.034,.05,'#bdd67c',[0,point.a,.55]);
     b.ell(x,y+.298,z,.037,.044,.037,'#f6cc74');
   }
   const mesh=b.mesh(root,new T.MeshLambertMaterial({vertexColors:true}),false,true);
   if(mesh)mesh.userData.noOcclude=true;
   this.stones=root;this.park.outdoors.add(root);
 }
 get here(){const p=this.park;return p.x>146&&this.enabled&&islandHeight(p.x,p.z)!==null}
 receive(data){
   if(!this.enabled||data.revision!==this.park.atlas.revision||!Array.isArray(data.plots)||data.plots.length>8||
      !Array.isArray(data.days)||data.days.length!==14||!data.plots.every(p=>p&&Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=3)||
      !data.days.every(d=>d&&typeof d==='object'))return;
   if((data.request&&data.request!==this.request)||(data.version&&data.version<this.version)){this.counts.discard++;return;}
   // 主世界只接收渲染标记。即使传入完整卡片，也不会在场景中持有任何文字。
   const model={page:Number.isInteger(data.page)?max(0,data.page):0,revision:data.revision,
     progress:Number.isFinite(data.progress)?clamp(data.progress):0,gardenComplete:!!data.gardenComplete,
     plots:data.plots.map(({stage,category,major})=>({stage,category:Number.isInteger(category)?category:0,major:!!major})),
     days:data.days.map(({minutes,trees,due})=>({minutes:Number.isFinite(minutes)?max(0,minutes):0,trees:Number(!!trees),due:Number(!!due)}))};
   const token=JSON.stringify(model);
   this.page=model.page;
   if(data.version)this.version=data.version;
   if(this.token===token){this.counts.skip++;return;}
   this.token=token;this.model=model;this.invalid=true;
   this.park.markDirty();
 }
 // 仅为静态岛体做准备。计划、实际时长和树数仍须等镜头到原来的 60 米入口才请求。
 // 预备组不加入场景，不创建第二份缓存。挂接时用最新一批状态更新动态部分。
 *assemble(stage){
   const p=this.park,night=p.light===4;
   const b=p.quality<=1?new ShoreBatch(432):new Batch(432);b.lights=[];
   stage.light=gardenLight(night);
   const proxy=new T.Points(new T.BufferGeometry(),stage.light);
   this.compile(proxy,stage);
   proxy.geometry.dispose();
   yield;
   if(p._warpPending){
     const river=p._openWorld?.sharedMats?.river;
     if(river){
       const water=new T.Mesh(new T.BufferGeometry(),river);
       this.compile(water,stage);water.geometry.dispose();
       yield;
     }
     const ridge=p.scene.getObjectByName('RegionAutumnRidge');
     const line=ridge?.children.find(o=>o.material?.isLineBasicMaterial);
     if(line)this.compile(line,stage);
     yield;
   }
   const sign=jetty(stage.root,b);
   yield;stage.warm(sign);
   yield;stage.prime(sign);
   yield;
   const site=yield* gardenSiteSteps(stage.root,{plots:[],days:[],progress:0,winter:p.season===4},
     night,true,b,undefined,undefined,true,p.scene,stage);
   stage.glow=site.glow;
   this.prep.staticBytes=this.footprint(stage.root,stage.layers);
   this.prep.prepared++;
 }
 compile(object,stage){
   const p=this.park,r=p.renderer;
   if(!r.compile||!r.extensions?.has?.('KHR_parallel_shader_compile')||!r.properties?.has)return;
   try{
     // 已加载的材质即使换了实例也常共用同一程序。重复查询驱动可能同步等待整帧。
     const before=r.info?.programs?.length;
     r.compile(object,p.camera,p.scene);
     const m=object.material,program=r.properties.get(m).currentProgram;
     if((before==null||r.info.programs.length>before)&&program?.isReady&&program.getUniforms&&program.getAttributes&&!p.airMaterials?.indexed?.has(program))stage.programs.push({m,program,after:performance.now()+48});
     this.prep.compiled++;
   }catch{/* 保留 Three.js 正常首绘路径。 */}
 }
 // 分帧检查编译结果。禁止同步等待未就绪程序，旧版 WebGL 直接交给正常渲染。
 poll(stage){
   const r=this.park.renderer,item=stage.programs[0];
   // 编译后至少间隔几个刷新周期再查询，避免传送特效与程序反射同时等图形驱动。
   if(!item||performance.now()<item.after)return;
   const {m,program}=item;
   try{
     if(r.properties.has(m)&&r.properties.get(m).currentProgram===program&&program.usedTimes){
       if(!program.isReady())return;
       program.getUniforms();program.getAttributes();this.park.airMaterials?.indexed?.add(program);this.prep.polled++;
     }
   }catch{}
   stage.programs.shift();
 }
 prepare(work,target){
   const p=this.park,warping=p._warpPending&&this.travelTicket===p._warpSeq;
   if(!this.enabled||p.soft||p.indoor||legacyGarden||p.streamOptions.legacyAir||
      this.cache||this.group&&this.near||this.noStage||p._warpPending&&!warping)return false;
   const high=p.quality>=2,spare=p._flightSlack??1;
   // 接近入口时继续完成本帧必要工作，非紧迫准备按上一帧的余量逐级减小。
   if(!warping&&this.range>70**2&&(spare===0||this.facingAway||work>target*(high?.52:.60)))return false;
   // 只在即将看见远景标志时提交其实际材质，越过入口后转交可见物体。
   if(!warping&&!this.group&&this.approach&&this.range<148**2&&this.range>120**2&&work<target*.60){
     if(!this.marker){
       const marker=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true}));
       this.marker={material:marker.material,programs:[]};this.compile(marker,this.marker);marker.geometry.dispose();
     }else if(this.marker.programs.length)this.poll(this.marker);
     else return false;
     return true;
   }
   const imminent=this.approach&&this.range<=76**2&&this.range>=60**2;
   if(!warping&&(!this.pending&&(!this.approach||this.range>108**2||this.range<60**2)||
      work>Math.min(10,target*.60)||p._wasOverBudget&&!imminent))return false;
   const start=performance.now();
   let stage=this.pending;
   if(!stage){
     const root=new T.Group();root.name='FutureCoast';root.position.set(isle.x,isle.y,isle.z);root.visible=false;
     stage=this.pending={root,style:this.style,programs:[],best:this.range,expiry:start+18000,
       warm:o=>this.compile(o,stage),prime:o=>{if(primeGardenMap(p.renderer,o))this.prep.maps++;}};
     stage.steps=this.assemble(stage);this.prep.started++;
   }
   if(!stage.steps&&!stage.programs.length)return false;
   try{
     // 飞行时把程序查询与建模错开，避免图形驱动等待叠加在几何生成的同一帧。
     // 传送有短暂遮罩，可在到达前的几帧同时处理。
     if(warping||!stage.steps)this.poll(stage);
     const budget=imminent&&p._wasOverBudget ? .34 : p.quality===1?.78:high?Math.min(1.05,target*.062):Math.min(1.18,target*.065);
     const deadline=start+(warping?Math.min(3.2,max(1,target*.85-work)):budget*(this.range<70**2?1:.4+.6*spare));
     while(stage.steps&&performance.now()<deadline){
       if(stage.steps.next().done){
         stage.steps=null;
         if(this.prep.staticBytes>coastCacheBytes){this.cancel();this.noStage=true;}
       }
     }
   }catch{
     this.cancel();this.noStage=true;
   }
   this.prep.maxMs=max(this.prep.maxMs,performance.now()-start);this.prep.slices++;
   return true;
 }
 // 借用引擎已有的空闲回调，不增加调度器。只构造静态岛体，不读取计划或提前挂接。
 advanceIdle(deadline){
   const s=this.pending,p=this.park;
   if(!s?.steps||this.facingAway||!this.enabled||p.soft||p.indoor||p._warpPending||
      this.range<=60**2||this.range>108**2||s.style!==this.style||deadline.timeRemaining()<3)return false;
   const start=performance.now();
   try{
     do{
       if(s.steps.next().done){
         s.steps=null;
         if(this.prep.staticBytes>coastCacheBytes){this.cancel();this.noStage=true;}
         break;
       }
     }while(performance.now()-start<.85&&deadline.timeRemaining()>2.3);
   }catch{this.cancel();this.noStage=true;}
   this.prep.idle=(this.prep.idle||0)+1;this.prep.maxMs=max(this.prep.maxMs,performance.now()-start);
   return true;
 }
 // 岛屿在春夏秋共享材质和几何。光照、冬季覆雪和资料版本各自核对；用户切换存档不得沿用。
 retainTheme(season,light){
   const p=this.park;
   if(!this.enabled||!this.near||!this.layers||!this.group||this._atlas!==p.atlas||
      (p.season===4)!==(season===4)||p.quality!==p.lastQuality||this.locale!==L(0,1))return false;
   this.stroll=null;this.dropStones();
   if(this.glow)this.glow.uniforms.strength.value=light===4?1:.36;
   this.counts.retained=(this.counts.retained||0)+1;
   return true;
 }
 cancel(){
   this.travelTicket=null;this.range=Infinity;
   this.marker?.material.dispose();this.marker=null;
   const stage=this.pending;
   if(!stage)return;
   this.pending=null;this.prep.abandoned++;
   stage.steps?.return();stage.layers?.dispose();stage.light?.dispose();disposeGarden(stage.root);
 }
 update(){
   this.changedFrame=false;
   const p=this.park,cam=p.camera.position;
   const d=(cam.x-isle.x)**2+(cam.z-36)**2;
   const now=performance.now();
   const direction=p.camera.matrixWorld?.elements;
   // 镜头在空中转离且距离在增大时，不继续生成远处的独立岛体。倒飞接近仍要准备。
   this.facingAway=p.flight?.phase==='flying'&&direction&&d>this.range+1&&
      (cam.x-isle.x)*direction[8]+(cam.z-36)*direction[10]<-Math.sqrt(d)*.12;
   this.approach=this.range-d>1;this.range=d;
   if(this.marker&&(!this.enabled||d>150**2||this.facingAway)){this.marker.material.dispose();this.marker=null;}
   const stage=this.pending;
   if(stage){
     const warping=p._warpPending&&this.travelTicket===p._warpSeq;
     stage.best=min(stage.best,d);
     if(!this.enabled||stage.style!==this.style||now>stage.expiry||!warping&&(p.indoor||d>112**2||
       d>stage.best+1200||this.facingAway&&d>stage.best+180))this.cancel();
   }
   if(!this.enabled||d>136**2){if(this.group||this.cache)this.release();this.dropStones();return}
   if(this.cache&&(this.cache.until<now||this.cache.style!==this.style))this.dropCache();
   if(!this.group&&d>120**2)return;
   const near=d<(this.near?69:60)**2;
   if(near && (this.refresh<now||this.revision!==p.atlas.revision)){
      this.revision=p.atlas.revision;this.refresh=now+16000;
      p.events.garden?.(this.revision,this.page,++this.request,this.model.page===this.page?this.version:0);
   }
   if(near&&this.pending){
     const s=this.pending;
     try{
       if(s.steps)while(!s.steps.next().done){}
       s.layers.update(this.model);
     }catch{
       this.cancel();this.noStage=true;
     }
     if(this.pending){
       this.pending=null;
       disposeGarden(this.group);
       this.group=s.root;this.layers=s.layers;this.glow=s.glow;
       this.near=true;this.invalid=false;this.group.visible=true;this.changedFrame=true;
       this.measure();this.prep.mounted++;this.counts.mount++;
       p.outdoors.add(this.group);p.shadows(true);p.markDirty();
     }
   }
   if(near&&this.cache&&this.cache.style===this.style){
     const c=this.cache;this.cache=null;
     disposeGarden(this.group);
     this.group=c.root;this.layers=c.layers;this.glow=c.glow;this.near=true;
     if(c.trimmed)this.invalid=true;
     this.group.visible=true;p.outdoors.add(this.group);
     this.counts.reuse++;this.changedFrame=true;p.shadows(true);p.markDirty();
   }
   if(this.invalid&&near&&this.near&&this.layers){
     if(this.layers.update(this.model)){this.measure();this.counts.change++;this.changedFrame=true;p.shadows(true);p.markDirty();}
     this.invalid=false;
   }
   if(!this.group||near!==this.near||this.invalid&&near){
      let trimmed=false;
      const marker=!near?this.marker:null;if(marker)this.marker=null;
      if(!near&&this.near&&this.layers&&this.bytes>coastCacheBytes){
        this.layers.trimPlants();trimmed=true;this.measure();
      }
      if(!near&&this.near&&this.layers&&this.bytes<=coastCacheBytes){
        this.group.visible=false;this.group.removeFromParent();
        this.cache={root:this.group,layers:this.layers,glow:this.glow,style:this.style,until:now+18000,trimmed};
        this.group=this.glow=this.layers=null;
      }else this.release();
      const root=this.group=new T.Group();
      root.name='FutureCoast';root.position.set(isle.x,isle.y,isle.z);this.near=near;
      const b=p.quality<=1?new ShoreBatch(432):new Batch(432);b.lights=[];
      if(near){
        jetty(root,b);
        const site=buildGardenSite(root,{...this.model,winter:p.season===4},p.light===4,true,b,undefined,undefined,true,p.scene);
        this.glow=site.glow;this.layers=site.layers;
        this.measure();
        this.counts.mount++;
        this.invalid=false;
      }else{
        // A low-cost landmark for navigating by air. No plan data is requested here.
        b.tube(0,-.68,0,6,1.55,5.55,'#778956',12);
        b.tube(3.5,3.2,-26,6.43,8.4,2.4,'#6b785c',10);
        for(let i=0;i<3;i++){
          b.box(3.67,8.5+i*1.4,-26,2.6-i*.46,1.65,2.33-i*.4,'#b0855f');
          b.tube(3.67,9.4+i*1.4,-26,2.61-i*.4,.95,.48,'#2c5451',4,[0,.785,0]);
        }
        for(let i=0;i<13;i++){
          const a=dayLanding(i),c=dayLanding(i+1);b.beam(a,c,2.22,.15,'#a87951');
        }
        b.beam([-14,.1,0],[0,.1,4.68],2.33,.16,'#a87951');
        for(let i=0;i<9;i++)b.ell(4.6*cos(i*.39+PI),1.4,4.23*sin(i*.39+PI),1.47,1.62,1.4,i%2?'#4b774a':'#83a254');
        b.mesh(root,marker?.material||new T.MeshLambertMaterial({vertexColors:true}),false,false);
      }
      this.changedFrame=true;p.outdoors.add(root);p.shadows(true);p.markDirty();
   }
   if(this.near&&this.group&&this._atlas!==p.atlas){this._atlas=p.atlas;this.locale=L(0,1);}
   this.showStones(near);
   if(this.glow)this.glow.uniforms.scale.value=p.renderer.domElement.height*1.44;
 }
 action(){
    const p=this.park;
    if(!this.enabled||p.indoor||p.flight.active||p.seated||p.skyPlace||p.leisure?.activeMode)return null;
    let x=p.x-isle.x,z=p.z-isle.z;
    if(islandHeight(p.x,p.z)===null)return null;
    if(this.week&&this.stones&&!this.capture&&p.x>=147&&p.x<160){
      let best=-1,d=1.48**2;
      for(let i=0;i<=this.week.today;i++){
        const a=dayStones[i],dist=(p.x-a.x)**2+(p.z-a.z)**2;
        if(dist<d){best=i;d=dist;}
      }
      if(best>=0&&this.week.active[best])return {type:'future',mode:'days',index:6+best-this.week.today,
        title:L('回看周'+'一二三四五六日'[best]+'的叶签','See '+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][best]+' keepsake')};
    }
    let mode='seeds',index=0,title=L('翻看计划苗圃','Inspect the nursery');
    if(z<-18.9){mode='peak';title=L('查看年度愿景','View annual goals')}
    else if(z<-3.2&&x>1.4){mode='days';index=Math.round(13*clamp((-z-4)/(1.19*13)));title=L('翻看这一天','Visit this date')}
    else if(z<-1.65&&x<-1.68){mode='desk';title=L('打开林间书桌','Open writing desk')}
    else if(x<-5.2){mode='cross';title=L('穿越至苗圃','Cross to the nursery')}
    else {
      let best=2.14;
      for(let i=0;i<this.model.plots.length;i++){
         const [a,,b]=bed[i],d=hypot(a-x,b-z);
         if(d<best){best=d;index=i;title=L('查看计划 ','Inspect plan ')+(this.page*8+i+1)}
      }
    }
    return {type:'future',mode,index,title};
 }
 get style(){const p=this.park;return [p.atlas?.revision,p.light,p.season,p.quality,L(0,1)].join('/');}
 measure(){this.bytes=this.footprint(this.group,this.layers);}
 footprint(root,layers){
   // 仅保留一份近岛缓存，动态内容替换后重新计入贴图、缓冲及 mipmaps 的预算。
   let bytes=layers?.stats.sourceBytes||0;
   root.traverse(o=>{
     if(o.geometry){
       for(const a of Object.values(o.geometry.attributes))bytes+=a.array.byteLength;
       bytes+=o.geometry.index?.array.byteLength||0;
     }
     const image=o.material?.map?.image;
     if(image)bytes+=Math.ceil(image.width*image.height*16/3);
   });
   return bytes;
 }
 dropCache(){
   if(!this.cache)return;
   this.cache.layers.dispose();disposeGarden(this.cache.root);this.cache=null;
 }
 release(){
   this.cancel();this.dropCache();this.layers?.dispose();disposeGarden(this.group);
   this.group=this.glow=this.layers=null;this.bytes=0;this.near=false;
 }
 clear(){
   this._atlas=null;this.dropStones();
   this.stroll=null;this.release();this.noStage=false;this.refresh=this.version=this.page=0;this.token='';this.request++;
   this.model={plots:[],days:[],progress:0};this.invalid=false;
 }
}
