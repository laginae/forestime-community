// SPDX-License-Identifier: MPL-2.0
import { cloudChain, wetlandLift } from './outeranchors.js';
import * as T from './three.module.min.js';
import {Batch,TAU,rgb,tint,tone,buildTree,makeSign,disposeGroup} from './geometry.js';
import {northLandmark,sanctuaryZ,track,terrain,clamp,smooth,mix,random} from './atlas.js';

export const extraSanctuaryDefs=[
  {id:'meadow',name:'风车花海原野',mood:'治愈',hint:'主路东侧远坡，随风车指引前行',
    desc:'十一米高的白墙木翼风车在阳光山坡缓缓转动，三色花浪随风起伏，微风拂过带来大片蒲公英绒球。',
    x:37.5,z:-38.0,r:10.5,deckR:7.6,deckLift:.22,tile:0,
    visit:{x:35.5,z:-27.2,yaw:.18,pitch:.24},
    altVisits:[{x:37.5,z:-28.5,yaw:0,pitch:.18},{x:29.5,z:-34.5,yaw:1.15,pitch:.16}],
    seat:{x:35.2,z:-32.8,yaw:.48,pitch:.12},
    framing:{camDist:5.2,camHeight:.32,camLateral:-.85,lookAtOffset:[.65,1.45,3.0],pitchOffset:.08,releaseDist:4.8}},
  {id:'mirror',name:'绯樱水镜花廊',mood:'美丽',hint:'北段林径西侧静谷，沿步石穿过林缘',
    desc:'澄澈如天空之镜的圆形水池倒映霞色与星河，青玉步石通往水心月门花廊，四株垂枝花树轻拂水面。',
    x:-38.5,z:-29.8,r:10.4,deckR:7.4,deckLift:.08,tile:0,
    visit:{x:-29.4,z:-29.8,yaw:-1.57,pitch:.02},
    altVisits:[{x:-30.4,z:-28.6,yaw:-1.42,pitch:.04},{x:-30.4,z:-31.0,yaw:-1.72,pitch:.04}],
    seat:{x:-38.5,z:-28.1,yaw:0,pitch:.06},
    framing:{camDist:4.5,camHeight:.32,camLateral:.72,lookAtOffset:[-.45,.95,2.8],pitchOffset:-.02,releaseDist:4.2}},
  {id:'grotto',name:'星萤水晶秘窟',mood:'梦幻',hint:'湖泊以北深谷西侧，循微光岩径进入',
    desc:'苍苔玄武岩穹拱内耸立着泛光晶簇与荧光苔藓，轻触共鸣母晶可奏响水晶竖琴并唤起满窟极光光浪。',
    x:-37.0,z:-84.0,r:10.0,deckR:7.6,deckLift:.32,tile:2,
    visit:{x:-27.8,z:-84.0,yaw:-1.57,pitch:.05},
    altVisits:[{x:-28.4,z:-82.6,yaw:-1.42,pitch:.06},{x:-28.4,z:-85.4,yaw:-1.72,pitch:.06}],
    seat:{x:-34.8,z:-82.2,yaw:-.95,pitch:.08},
    framing:{camDist:4.1,camHeight:.22,camLateral:.55,lookAtOffset:[-.35,.95,2.5],pitchOffset:.04,releaseDist:3.8}},
  {id:'cliff',name:'天门绝壁 · 听云古钟',mood:'壮观',hint:'山谷北段东侧沿云梯栈道拾级而上',
    desc:'高踞云海之上的石筑天门与千年青铜古钟，猎猎风幡临风翻飞；撞响古钟余韵回荡全谷、音波散入云海。',
    x:37.0,z:-92.0,r:11.0,deckR:7.4,deckLift:7.2,tile:2,
    visit:{x:31.6,z:-92.0,yaw:1.57,pitch:.05},
    altVisits:[{x:32.4,z:-90.6,yaw:1.36,pitch:.04},{x:32.4,z:-93.4,yaw:1.78,pitch:.04}],
    seat:{x:39.8,z:-92.0,yaw:1.57,pitch:-.08},
    framing:{camDist:4.4,camHeight:.28,camLateral:.58,lookAtOffset:[-.35,1.35,2.8],pitchOffset:.06,releaseDist:4.0}},
  {id:'worldtree',name:'千年世界树圣殿',mood:'壮观',hint:'深谷尽头西北高地，远眺可见参天树冠',
    desc:'高达二十八米的远古神木盘根化门，金色灵藤垂落圣石广场；轻抚树心可点亮整树流金脉络、光叶升空。',
    x:-38.0,z:-112.0,r:16.5,deckR:9.2,deckLift:.85,tile:2,
    visit:{x:-30.5,z:-124.2,yaw:-2.56,pitch:.24},
    altVisits:[{x:-33.5,z:-98.0,yaw:-.31,pitch:.27},{x:-29.5,z:-102.5,yaw:-.75,pitch:.25}],
    seat:{x:-32.8,z:-107.2,yaw:-.86,pitch:.24},
    framing:{camDist:13,camHeight:6.4,camLateral:.85,lookAtOffset:[.4,5.8,6.0],pitchOffset:.20,releaseDist:8.5,targetTotalDist:35.0}},
  {id:'skybridge',name:'星穹云殿与虹桥',mood:'壮观',hint:'自云端浮岛沿星光虹桥展翼爬升至 39m',
    desc:'高悬三十九米云巅的白石星穹殿堂，星光虹桥遥连云端浮岛；摇响星辰风铃可唤来流星雨或云海霓虹。',
    x:24.0,y:38.5,z:-66.0,r:10.6,deckR:8.6,sky:2,tile:-1,
    visit:{x:19.6,y:38.5,z:-61.2,yaw:.58,pitch:.06},
    seat:{x:18.15,y:38.5,z:-64.1,yaw:-1.88,pitch:-.24},
    framing:{camDist:4.5,camHeight:.28,camLateral:.82,lookAtOffset:[-.55,1.05,2.6],pitchOffset:.05,releaseDist:4.0}}
].map(northLandmark);

export const updraftDefs=[
  {id:'up_entry',name:'谷口翠风气旋',x:25.0,z:-7.8,tile:0,targetAlt:29.5},
  {id:'up_meadow',name:'花海上升风柱',x:24.5,z:-29.5,tile:0,targetAlt:31.5},
  {id:'up_cliff',name:'云崖凌空风柱',x:23.5,z:-84.0,tile:2,targetAlt:41.5}
].map(northLandmark);

export const waystoneDefs=[
  {id:'ws_entry',name:'入口风铃石碑',x:-4.6,z:-5.8,tile:0},
  {id:'ws_cabin',name:'林径中转石碑',x:-6.8,z:-27.2,tile:0},
  {id:'ws_bamboo',name:'竹径风铃石碑',x:7.6,z:-52.0,tile:1},
  {id:'ws_north',name:'北谷云崖石碑',x:14.5,z:-89.0,tile:2}
].map(northLandmark);

export const REGION_LANDMARK_DEFS=Object.freeze([
  Object.freeze({
    id:'hotspring',region:'hotspring',name:'雪山温泉 · 听雪汤池',mood:'治愈',
    hint:'北谷沿盘山石道登雪峰，松林暖雾处即是汤池',
    desc:'苍劲雪松环抱的天然梯级岩石温泉池，竹筒引泉、温润石灯与木质廊檐相映；可入池泡温泉赏雪，或登雪峰眺望台远望湖海与木屋。',
    x:56.0,z:-158.0,sky:0,r:13.5,discoverR:13.5,hintR:17.0,heightTol:6.5,tile:-1,
    visit:{x:49.5,z:-149.5,yaw:.58,pitch:.06},
    altVisits:[{x:52.0,z:-147.0,yaw:.36,pitch:.05},{x:48.0,z:-156.0,yaw:1.32,pitch:.06}],
    seat:{x:57.2,z:-157.9,yaw:.35,pitch:-.05},
    framing:{camDist:5.2,camHeight:.35,camLateral:-.75,lookAtOffset:[.5,1.35,3.0],pitchOffset:.08,releaseDist:5.0}
  }),
  Object.freeze({
    id:'coast',region:'coast',name:'海滨小镇 · 潮声灯塔',mood:'美丽',
    hint:'沿南口海滨大道或金秋山路东行，望见红白灯塔即是',
    desc:'弧形金色沙滩上伫立着红白条纹高耸灯塔与三座临海彩顶木屋，灯柱长廊通往伸入浪花的栈桥码头与系泊小木舟，入暮灯塔旋转暖光照耀百米山海。',
    x:132.0,z:34.0,sky:0,r:16.0,discoverR:16.5,hintR:20.0,heightTol:6.5,tile:-1,
    visit:{x:118.5,z:36.8,yaw:1.28,pitch:.06},
    altVisits:[{x:122.0,z:34.0,yaw:1.57,pitch:.04},{x:123.5,z:41.5,yaw:1.32,pitch:.04}],
    seat:{x:137.8,z:46.2,yaw:2.35,pitch:-.04},
    framing:{camDist:6.2,camHeight:.25,camLateral:.85,lookAtOffset:[-.6,1.72,3.6],pitchOffset:.03,releaseDist:5.6}
  }),
  Object.freeze({
    id:'wetland',region:'wetland',name:'萤火湿地 · 荷塘木栈',mood:'梦幻',
    hint:'从林地南口向西南步行，循暖光竹灯踏上水上木栈道',
    desc:'蜿蜒曲折的水上木栈道架空于粉白荷塘之上，低矮木栏伴暖光竹灯通向观星临水方台；暮色降临后满塘流萤轻盈飞舞，白鹤栖水清幽如画。',
    x:-38.0,z:62.0,sky:0,r:14.5,discoverR:19.0,hintR:22.0,heightTol:5.5,tile:-1,
    visit:{x:-25.5,z:49.5,yaw:-2.35,pitch:.04},
    altVisits:[{x:-28.0,z:52.0,yaw:-2.35,pitch:.04},{x:-33.0,z:57.0,yaw:-2.35,pitch:.04}],
    seat:{x:-49.2,z:72.2,yaw:.94,pitch:.10},
    framing:{camDist:5.0,camHeight:.32,camLateral:.65,lookAtOffset:[-.45,.95,2.8],pitchOffset:.04,releaseDist:4.6}
  }),
  Object.freeze({
    id:'ruins',region:'ruins',name:'古老遗迹 · 藤蔓望塔',mood:'壮观',
    hint:'从北谷西支或溶洞北上峡谷高台，古石望塔隐于青藤间',
    desc:'青苔与垂藤盘绕的沧桑石砌古望塔、残破巨石拱门与三座山水哲思古石碑阵；逐块研读铭文点亮符文微光，全数点亮将唤起沉睡千年的遗迹光华。',
    x:-96.0,z:-158.0,sky:0,r:14.5,discoverR:15.5,hintR:19.0,heightTol:8.0,tile:-1,
    visit:{x:-85.5,z:-147.2,yaw:-.68,pitch:.12},
    altVisits:[{x:-88.0,z:-152.0,yaw:-1.10,pitch:.10},{x:-91.0,z:-146.0,yaw:-.45,pitch:.12}],
    seat:{x:-96.0,z:-152.5,yaw:-2.55,pitch:-.06},
    framing:{camDist:6.4,camHeight:.32,camLateral:-.82,lookAtOffset:[.55,1.85,3.6],pitchOffset:.05,releaseDist:5.8}
  }),
  Object.freeze({
    id:'sakurabridge',region:'sakura',name:'樱花拱桥与泛舟码头',mood:'美丽',
    hint:'樱花湖畔向西漫步，越过朱栏木拱桥即见泛舟码头',
    desc:'朱栏木拱桥飞架西湖樱湾，桥畔伸出的泛舟木码头系着一叶轻舟与铜风铃，春樱飘落水面、锦鲤穿莲而过。',
    x:-74.0,z:-52.0,sky:0,r:11.0,discoverR:12.0,hintR:15.0,heightTol:5.0,tile:-1,
    visit:{x:-64.5,z:-52.0,yaw:-1.57,pitch:.04},
    altVisits:[{x:-63.2,z:-50.8,yaw:-1.68,pitch:.04},{x:-63.2,z:-53.2,yaw:-1.46,pitch:.04}],
    seat:{x:-79.0,z:-46.5,yaw:.95,pitch:-.03},
    framing:{camDist:4.8,camHeight:.30,camLateral:.65,lookAtOffset:[-.4,1.1,2.8],pitchOffset:.04,releaseDist:4.4}
  }),
  Object.freeze({
    id:'bamboospring',region:'bamboo',name:'深竹山泉古亭',mood:'治愈',
    hint:'沿竹海东径深入，闻山泉叮咚处见听雨小亭',
    desc:'万竿翠竹合抱一泓清冽山泉石潭，古雅读书听雨小亭临泉而立，案上书卷半展、清泉叠落石槽。',
    x:78.0,z:-76.0,sky:0,r:10.5,discoverR:11.0,hintR:14.0,heightTol:5.0,tile:-1,
    visit:{x:72.5,z:-70.5,yaw:.90,pitch:.05},
    altVisits:[{x:70.0,z:-74.0,yaw:1.35,pitch:.05},{x:71.5,z:-78.5,yaw:1.05,pitch:.05}],
    seat:{x:78.0,z:-74.2,yaw:.42,pitch:-.02},
    framing:{camDist:4.6,camHeight:.18,camLateral:-.60,lookAtOffset:[.35,.80,2.6],pitchOffset:.02,releaseDist:4.2}
  }),
  Object.freeze({
    id:'autumnridge',region:'autumn',name:'银杏麦田与风筝坡',mood:'治愈',
    hint:'穿过风车花海向东登坡，金黄麦浪与高空彩鸢随风轻曳',
    desc:'铺展在阳光高原上的金色麦田与高大银杏坡道，数只彩色纸鸢随清风轻曳晴空，高原眺望长椅前海天与麦浪尽收眼底。',
    x:96.0,z:-24.0,sky:0,r:12.0,discoverR:12.5,hintR:15.5,heightTol:5.5,tile:-1,
    visit:{x:86.5,z:-24.0,yaw:1.57,pitch:.06},
    altVisits:[{x:88.5,z:-20.5,yaw:1.95,pitch:.06},{x:88.5,z:-27.5,yaw:1.18,pitch:.06}],
    seat:{x:99.5,z:-21.5,yaw:2.15,pitch:-.06},
    framing:{camDist:5.0,camHeight:.22,camLateral:-.70,lookAtOffset:[.45,1.05,2.9],pitchOffset:.03,releaseDist:4.6}
  }),
  Object.freeze({
    id:'deepcavern',region:'underground',name:'幽邃晶湖溶洞大厅',mood:'梦幻',
    hint:'自星萤水晶秘窟向西沿幽光岩径深入地下溶洞大厅',
    desc:'宏伟苍苔穹顶下悬垂千姿钟乳石柱，一汪幽蓝发光地下晶湖静静回映星辉晶柱，轻触共鸣石柱可荡起满窟流光波纹。',
    x:-74.0,z:-92.0,sky:0,r:12.5,discoverR:13.5,hintR:16.5,heightTol:6.0,tile:-1,
    visit:{x:-63.0,z:-90.0,yaw:-1.42,pitch:.05},
    altVisits:[{x:-64.5,z:-87.5,yaw:-1.78,pitch:.05},{x:-64.5,z:-94.5,yaw:-1.12,pitch:.05}],
    seat:{x:-71.5,z:-88.5,yaw:-.85,pitch:.06},
    framing:{camDist:4.5,camHeight:.18,camLateral:.55,lookAtOffset:[-.35,.72,2.8],pitchOffset:.02,releaseDist:4.2}
  }),
  Object.freeze({
    id:'cloudchain',region:'clouds',name:'云海浮岛链与天瀑',mood:'壮观',
    hint:'展翼起飞向西北穿云而行，穿过金色风环降落于 33.5m 青石浮岛链',
    desc:'高悬三十三米云海的青石浮岛链与悬空小石岛相连，两道凌空穿云风环与飞流天空瀑布点缀晴空，凭栏可一览十大区域山海全貌。',
    ...cloudChain,sky:1,r:10.5,deckR:8.2,discoverR:9.2,hintR:14.5,heightTol:6.5,tile:-1,
    framing:{camDist:4.8,camHeight:.32,camLateral:.72,lookAtOffset:[-.45,1.05,2.8],pitchOffset:.04,releaseDist:4.4}
  })
]);
export const regionLandmarkDefs=REGION_LANDMARK_DEFS;

export const OPEN_WORLD_UPDRAFTS=Object.freeze([
  Object.freeze({id:'up_hotspring',name:'雪峰暖流风柱',x:44.0,z:-146.0,radius:9.0,baseY:8,topY:50.0,lift:7.4,targetAlt:44.0}),
  Object.freeze({id:'up_coast',name:'海湾信风气旋',x:120.0,z:42.0,radius:9.5,baseY:0,topY:44.0,lift:7.0,targetAlt:38.0}),
  Object.freeze({id:'up_wetland',name:'荷塘夏夜风柱',...wetlandLift,targetAlt:34.0}),
  Object.freeze({id:'up_ruins',name:'古塔峡谷风柱',x:-82.0,z:-146.0,radius:9.0,baseY:6,topY:50.0,lift:7.4,targetAlt:44.0})
]);

export const VISTA_POINTS=Object.freeze([
  Object.freeze({id:'vista_hotspring',region:'hotspring',name:'雪山眺望台',x:66.0,z:-176.0,lookAt:[20,4,-20]}),
  Object.freeze({id:'vista_ruins',region:'ruins',name:'古塔远望台',x:-92.2,z:-148.0,lookAt:[-25,6,-55]}),
  Object.freeze({id:'vista_autumn',region:'autumn',name:'银杏风筝高坡',x:102.8,z:-22.0,lookAt:[132,6,34]}),
  Object.freeze({id:'vista_coast',region:'coast',name:'海角灯塔栈桥',x:138.0,z:47.5,lookAt:[0,8,-34]})
]);

// 只有两道扶手之间能踏上云梯。楼梯口、梯板和石台共用同一条高程曲线。
const stairZ=sanctuaryZ(-92),stairX=17.7,stairEnd=30,stairWidth=1.36;
function stairY(x,bottom,top){
  return mix(bottom,top,smooth(stairX,stairEnd,x));
}
export function cliffRampHeight(x,z,total){
  if(x<stairX||x>stairEnd+.5||Math.abs(z-stairZ)>stairWidth)return null;
  return stairY(x,terrain(stairX,stairZ,total),terrain(37,stairZ,total)+7.3);
}

function glowSprite(halo,color,opacity,scale,x,y,z,parent){
  const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));
  s.userData.ownMaterial=s.userData.shared=s.userData.noOcclude=true;
  s.position.set(x,y,z);s.scale.set(scale,scale,1);
  parent.add(s);return s;
}

// 确定性多面体位移玄武岩点阵缓存（告别原始未雕刻黑 D20 正二十面体）
const basaltCache=[];
function basaltPoints(variant){
  const idx=Math.abs(variant)%6;
  if(!basaltCache[idx]){
    const g=new T.IcosahedronGeometry(1,1);
    const nonIdx=g.index?g.toNonIndexed():g;
    const arr=new Float32Array(nonIdx.getAttribute('position').array);
    const seed=idx*19.7+3.1;
    for(let i=0;i<arr.length;i+=3){
      const x=arr[i],y=arr[i+1],z=arr[i+2];
      const n=Math.sin(x*3.7+seed)*Math.cos(y*3.1-seed)*.16+Math.sin(z*4.3+x*2.1+seed)*.12;
      const k=1+n;
      arr[i]=x*k;arr[i+1]=y*(k+(y<0?.08:-.04));arr[i+2]=z*k;
    }
    g.dispose();if(nonIdx!==g)nonIdx.dispose();
    basaltCache[idx]=arr;
  }
  return basaltCache[idx];
}
function addBasaltRock(b,x,y,z,rx,ry,rz,col,mossCol,rot,variant=0){
  b.add(basaltPoints(variant),x,y,z,rx,ry,rz,col,rot,0,.14);
  if(mossCol)b.add(basaltPoints(variant+2),x,y+ry*.52,z,rx*.76,ry*.28,rz*.74,mossCol,rot,0,.10);
}

function steppingTrail(park,floorFn,b,x0,z0,x1,z1,seed){
  const rand=random(seed);
  const dist=Math.hypot(x1-x0,z1-z0);
  const steps=Math.max(4,Math.floor(dist/1.18));
  const snow=park.season===4;
  for(let i=1;i<steps;i++){
    const u=i/steps;
    const x=mix(x0,x1,u)+(rand()-.5)*.26;
    const z=mix(z0,z1,u)+Math.sin(u*Math.PI)*.45+(rand()-.5)*.22;
    const y=floorFn(x,z,park.total);
    const c=tint(snow?'#9baab4':'#84796a',snow?'#e8f1f8':'#d2c3a6',rand()*.65);
    b.ell(x,y+.025,z,.38+rand()*.13,.07,.31+rand()*.11,c,[0,rand()*TAU,0]);
  }
}

function branchPost(park,parent,x,z,lines,action){
  const y=terrain(x,z,park.total);
  const yaw=x<track(-z)?.48:-.48;
  const b=new Batch(819+Math.round(Math.abs(x*13+z*7)));
  b.box(x,y+.74,z,.12,1.68,.12,'#6b452d',[0,yaw,0]);
  b.box(x,y+1.34,z,1.66,.46,.13,'#4e3426',[0,yaw,0]);
  b.box(x,y+1.61,z,1.76,.08,.22,park.season===4?'#e2f2fa':'#5d3d29',[0,yaw,0]);
  b.mesh(parent,park.mat);
  makeSign(parent,lines,[x+.09*Math.sin(yaw),y+1.34,z+.09*Math.cos(yaw)],yaw,1.6,true);
  park.hit(action,x,y+1.34,z,.9);
  park.solid(x,z,.32);
}

// 7. 风车花海原野（治愈 · 宫崎骏风）
function buildMeadow(park,parent,def,halo,floorFn){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const winter=park.season===4,autumn=park.season===3,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(711),lit=new Batch(712),rand=b.rand;

  // 平缓草坡与风车基础石环（将风车主塔与周围花海/栅栏/路灯分批构建，保持各物体紧凑准确的包围盒）
  const hillCol=winter?'#e1f2f9':autumn?'#caa254':'#84bb62';
  const meadowB=new Batch(716),lampB=new Batch(717),lampLit=new Batch(718);
  meadowB.tube(0,-.08,0,3.25,.24,3.45,'#7e7b72',12);
  meadowB.tube(0,-.04,0,7.4,.12,8.1,hillCol,20);

  // 11.5米高白墙木翼风车主体（位于局部 z=-1.8）
  const mx=0,mz=-1.8;
  const plaster=winter?'#e9f1f5':'#f4eee0',roof=winter?'#dcebf5':'#4b6b7d',wood='#6f472c',trim='#b8814a';
  b.tube(mx,1.1,mz,2.42,2.3,2.14,'#7c7a74',8);
  b.tube(mx,4.8,mz,2.12,5.3,1.56,plaster,8);
  // 环绕木廊与栏杆
  b.tube(mx,4.45,mz,2.55,.16,2.55,wood,8);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,a2=(i+1)*TAU/8;
    const px=mx+Math.cos(a)*2.42,pz=mz+Math.sin(a)*2.42;
    b.box(px,4.96,pz,.10,.92,.10,wood);
    b.beam([px,5.36,pz],[mx+Math.cos(a2)*2.42,5.36,mz+Math.sin(a2)*2.42],.08,.09,trim);
  }
  // 屋檐与八角攒尖顶
  b.tube(mx,7.55,mz,1.72,.24,1.64,wood,8);
  b.tube(mx,8.85,mz,1.88,2.45,.18,roof,8);
  b.tube(mx,10.55,mz,.05,1.2,.03,'#374247',6);
  b.box(mx+.22,10.82,mz,.52,.22,.03,'#e2b454');
  // 拱门、木风闸与暖光圆窗
  b.box(mx,1.15,mz+2.18,1.18,2.15,.22,wood);
  b.box(mx,1.15,mz+2.25,.88,1.88,.14,'#533420');
  b.box(mx+1.38,.78,mz+2.05,.18,1.15,.18,'#5d3b24');
  b.beam([mx+1.38,1.15,mz+2.05],[mx+1.78,1.62,mz+2.35],.07,.07,'#d8a452');
  for(const [wx,wy,wz,ry] of [[mx,5.8,mz+1.84,0],[mx-1.76,3.4,mz+.4,-1.3],[mx+1.76,3.4,mz+.4,1.3]]){
    b.box(wx,wy,wz,.78,.82,.16,wood,[0,ry,0]);
    lit.box(wx,wy,wz+.04,.56,.60,.08,evening?'#ffdf8a':'#fff3d4',[0,ry,0]);
  }
  if(evening){
    glowSprite(halo,0xffcb70,.52,2.8,mx,5.8,mz+2.15,g);
    park.lamp(cx+mx,baseY+5.5,cz+mz+2.5,2.2,'#ffc76a',.05);
  }
  park.solid(cx+mx,cz+mz,2.55);

  // 旋转四叶帆布木翼风轮：轮毂主轴自塔壁前伸至 z=mz+2.78（+斜撑木托），360° 旋转全程彻底越过木廊与栏杆（零穿模）
  b.tube(mx,7.48,mz+2.14,.25,1.34,.23,wood,8,[Math.PI/2,0,0]);
  b.beam([mx,6.72,mz+1.64],[mx,7.36,mz+2.56],.16,.16,wood);
  const rotor=new T.Group();rotor.name='WindmillRotor';rotor.position.set(mx,7.48,mz+2.78);g.add(rotor);
  const rb=new Batch(713);
  rb.tube(0,0,0,.28,.55,.22,'#543726',8,[Math.PI/2,0,0]);
  rb.ell(0,0,.28,.22,.22,.16,'#d8a852');
  for(let i=0;i<4;i++){
    const a=i*TAU/4;
    const dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;
    rb.beam([0,0,.18],[dx*4.30,dy*4.30,.18],.13,.11,'#6b4226');
    for(let k=1;k<=5;k++){
      const u=.82+k*.67;
      rb.beam([dx*u,dy*u,.18],[dx*u+px*1.10,dy*u+py*1.10,.14],.05,.05,'#8d5c37');
    }
    const sailCol=winter?'#eef6fb':'#faf0d8';
    const p0=[dx*.85+px*.12,dy*.85+py*.12,.17];
    const p1=[dx*4.22+px*.12,dy*4.22+py*.12,.17];
    const p2=[dx*4.22+px*1.10,dy*4.22+py*1.10,.11];
    const p3=[dx*.85+px*1.10,dy*.85+py*1.10,.11];
    rb.quad(p0,p1,p2,p3,sailCol);
    rb.quad(p0,p3,p2,p1,tone(sailCol,.90));
  }
  rb.mesh(rotor,park.mat,true,false);

  // 顺风向生成的自然花带、草地露白、踏出的泥土小路与两簇近景野花（独立放入 meadowB，不拉伸风车塔包围盒）
  const pathCol=winter?'#c2d2dc':'#b69d79';
  for(let i=2;i<11;i++){
    const u=i/10;
    const px=mix(-5.1,0,u)+Math.sin(u*Math.PI)*1.1,pz=mix(9.8,.8,u);
    const py=floorFn(cx+px,cz+pz,park.total)-baseY;
    meadowB.ell(px,py+.008,pz,.60+rand()*.16,.032,.46+rand()*.12,tone(pathCol,.92+rand()*.14),[0,rand()*TAU,0]);
  }
  const flowerCount=park.quality===1?130:275;
  const palettes=winter?['#e9f4fa','#d5c79e','#c7dce8']:autumn?['#f4b542','#e87938','#ffe08a']:['#ffd54f','#a684e8','#fff6dd','#ff9ab8'];
  for(let i=0;i<flowerCount;i++){
    const a=rand()*TAU,rr=3.3+Math.pow(rand(),.72)*8.6;
    const fx=Math.cos(a)*rr,fz=Math.sin(a)*rr;
    if(Math.hypot(fx-mx,fz-mz)<3.1||(fx<-3.8&&Math.abs(fz)<2.3)||Math.hypot(fx+2.0,fz-10.8)<1.45)continue;
    // 避开被踩出的斜坡小路，并按风向留出自然草地露白与不规则静止区
    const pathX=mix(-5.1,0,clamp((9.8-fz)/9.0,0,1))+Math.sin(clamp((9.8-fz)/9.0,0,1)*Math.PI)*1.1;
    if(fz>.5&&fz<10.5&&Math.abs(fx-pathX)<1.15)continue;
    const bandWave=Math.sin(fx*.36+fz*.28+Math.sin(fz*.18)*1.1);
    if(bandWave<-.34)continue; // 草地露白带
    const fy=floorFn(cx+fx,cz+fz,park.total)-baseY;
    const band=Math.floor(((bandWave+1)*.5)*palettes.length)%palettes.length;
    const col=palettes[band];
    const calmZone=Math.sin(fx*.21-fz*.19)>.55;
    const swayAmt=calmZone?.015:(.065+rand()*.035);
    const h=.30+rand()*.34,lean=.08+rand()*.06;
    const leafCol=winter?'#7e96a2':autumn?'#8c7a38':'#3f7d3c';
    meadowB.branch([fx,fy-.06,fz],[fx+lean,fy+h,fz+lean*.4],.02,.012,winter?'#8ea2ad':'#4d8c42',3,swayAmt*.65);
    for(let lf=0;lf<3;lf++){
      const la=lf*TAU/3+a;
      meadowB.tri([fx,fy-.03,fz],[fx+Math.cos(la-.35)*.08,fy+.06,fz+Math.sin(la-.35)*.08],[fx+Math.cos(la)*.20,fy+.12,fz+Math.sin(la)*.20],leafCol,.02);
    }
    meadowB.ell(fx+lean,fy+h+.05,fz+lean*.4,.14+rand()*.09,.09+rand()*.05,.14+rand()*.09,col,undefined,swayAmt);
  }
  // 近景斜坡两侧野花丛（为首镜增加柔和前景层次，避开旅人到达站位(-2.0,10.8)不垫脚不遮挡通道）
  if(!winter){
    for(const [cxF,czF,colF] of [[-7.2,8.4,'#ffd866'],[.8,10.4,'#b99bf0']]){
      for(let k=0;k<8;k++){
        const ox=cxF+(rand()-.5)*1.4,oz=czF+(rand()-.5)*1.2,h=.32+rand()*.24;
        const fy0=floorFn(cx+ox,cz+oz,park.total)-baseY;
        meadowB.branch([ox,fy0-.06,oz],[ox+.06,fy0+h,oz+.03],.02,.012,'#4a8840',3,.04);
        for(let lf=0;lf<2;lf++){
          const la=lf*Math.PI+k;
          meadowB.tri([ox,fy0-.03,oz],[ox+Math.cos(la-.4)*.07,fy0+.06,oz+Math.sin(la-.4)*.07],[ox+Math.cos(la)*.18,fy0+.11,oz+Math.sin(la)*.18],'#3e7c3c',.02);
        }
        meadowB.ell(ox+.06,fy0+h+.04,oz+.03,.15+rand()*.06,.09,.15+rand()*.06,k%2?colF:'#fff6dd',undefined,.06);
      }
    }
  }
  // 田园木栅栏（沿东缘点缀，留出西南花坡开阔入口）、信箱与观花长椅
  for(let i=0;i<6;i++){
    const a=-.35+i*.34,a2=-.35+(i+1)*.34;
    const px=Math.cos(a)*7.6,pz=Math.sin(a)*7.6;
    meadowB.box(px,.44,pz,.11,.88,.11,wood);
    if(i<5){
      const nx=Math.cos(a2)*7.6,nz=Math.sin(a2)*7.6;
      meadowB.beam([px,.72,pz],[nx,.72,nz],.07,.08,trim);
      meadowB.beam([px,.36,pz],[nx,.36,nz],.06,.07,trim);
    }
  }
  // 观花长椅
  meadowB.box(-2.3,.46,5.2,2.1,.10,.54,trim,[0,.42,0]);
  meadowB.box(-2.1,.78,5.48,2.1,.38,.08,wood,[.14,.42,0]);
  for(const o of [-.75,.75])meadowB.box(-2.3+o*.9,.22,5.2-o*.4,.12,.44,.44,'#4f3424',[0,.42,0]);
  // 田园暖灯柱（独立批次）
  for(const [lx,lz] of [[-5.6,3.2],[5.8,2.6]]){
    const ly=floorFn(cx+lx,cz+lz,park.total)-baseY;
    lampB.box(lx,ly+1.1,lz,.12,2.2,.12,wood);
    lampLit.tube(lx,ly+2.25,lz,.16,.28,.16,evening?'#ffe084':'#fff3ce',6);
    if(evening)glowSprite(halo,0xffc76e,.42,2.0,lx,ly+2.25,lz,g);
  }

  const towerM=b.mesh(g,park.mat);if(towerM)towerM.name='WindmillTower';
  const meadowM=meadowB.mesh(g,park.mat,false,true);if(meadowM)meadowM.userData.noOcclude=true;
  lampB.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm){lm.userData.ownMaterial=true;lm.userData.noOcclude=true;}
  const llm=lampLit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(llm){llm.userData.ownMaterial=true;llm.userData.noOcclude=true;}

  // 漫坡飘荡的金色蒲公英花绒微粒
  if(park.quality!==1){
    const pGeo=new T.BufferGeometry(),pts=[],seed=[];
    for(let i=0;i<36;i++){
      const a=rand()*TAU,rr=1.5+rand()*9.2;
      pts.push(Math.cos(a)*rr,.8+rand()*5.2,Math.sin(a)*rr);
      seed.push(rand()*TAU);
    }
    pGeo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    pGeo.setAttribute('aSeed',new T.Float32BufferAttribute(seed,1));
    const fluff=new T.Points(pGeo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{clock:park.time,col:{value:rgb(winter?'#e4f5ff':'#fff5c8')}},
      vertexShader:`attribute float aSeed;uniform float clock;varying float vA;void main(){
        vec3 p=position+vec3(sin(clock*.45+aSeed)*1.6,cos(clock*.6+aSeed)*.55,cos(clock*.38+aSeed)*1.2);
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        vA=(.42+.35*sin(clock*1.5+aSeed*2.))*(1.-smoothstep(18.,56.,-mv.z));
        gl_PointSize=clamp(42./max(1.,-mv.z),2.,12.);}`,
      fragmentShader:`uniform vec3 col;varying float vA;void main(){
        float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        gl_FragColor=vec4(col,pow(1.-d,1.8)*vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    }));
    fluff.userData.ownMaterial=true;fluff.userData.noOcclude=true;fluff.frustumCulled=false;g.add(fluff);
  }

  const millState={mode:0,speeds:[.45,.96,.14],names:['和风轻转','盛风疾转','静风慢转'],cx,baseY,cz};
  park.animate((t,dt)=>{if(!park.soft)rotor.rotation.z-=dt*millState.speeds[millState.mode];});
  park.hit({type:'windmill',state:millState,title:'拨动风车木闸 · 拂散花海绒球'},cx+mx+1.55,baseY+1.35,cz+mz+2.25,1.25);
  park.hit({type:'seat-place',place:'meadow',title:'在花海长椅沐浴微风'},cx-2.3,baseY+.72,cz+5.2,1.25);

  const pathB=new Batch(714);
  steppingTrail(park,floorFn,pathB,track(-sanctuaryZ(-38.0,'meadow'))+2.1,sanctuaryZ(-38.0,'meadow'),cx-8.4,cz,715);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-37.2,'meadow'))+2.55,sanctuaryZ(-37.2,'meadow'),['风车花海 →'],{type:'visit-place',place:'meadow',title:'前往风车花海原野'});
}

// 8. 绯樱水镜花廊（美丽 · 天空之镜）
function buildMirror(park,parent,def,halo,floorFn){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const winter=park.season===4,autumn=park.season===3,night=park.light===4,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(721),lit=new Batch(722),rand=b.rand;

  // R11/T11 硬不变量守恒：环形池沿 + 下沉雕琢池底(y=-.58)，透亮水体下可见鹅卵石、摇曳水草与游动锦鲤。
  // 环形石沿内缘 6.95m 与通行边界一致，外缘 7.8m，顶面 y=.12；内壁顺延至池底 -.58，步石石柱稳立池底。
  const WATER_Y=.065,RIM_IN=6.95,RIM_OUT=7.8,RIM_TOP=.12,BED_Y=-.58;
  const rimStone=winter?'#d9e2e6':'#b9b2a3',rimDark=winter?'#9fb0b9':'#7d776c';
  const bedOuter=night?'#1c323a':winter?'#38515c':'#506964';
  const bedMid=night?'#132630':winter?'#2a414c':'#2e5358';
  const bedDeep=night?'#0d1c26':winter?'#1f333e':'#1d3b42';
  b.tube(0,BED_Y-.18,0,7.75,.36,7.6,bedOuter,28);
  b.tube(0,BED_Y+.01,0,5.25,.03,5.25,bedMid,24);
  b.tube(0,BED_Y+.02,0,3.35,.03,3.35,bedDeep,20);
  {
    const seg=48,P=(r,y,a)=>[Math.cos(a)*r,y,Math.sin(a)*r];
    for(let i=0;i<seg;i++){
      const a=i*TAU/seg,a2=(i+1)*TAU/seg;
      const shade=i%2?rimStone:tone(rimStone,.95);
      // 顶面（逆时针朝上，法线 +Y）
      b.quad(P(RIM_IN,RIM_TOP,a),P(RIM_IN,RIM_TOP,a2),P(RIM_OUT,RIM_TOP,a2),P(RIM_OUT,RIM_TOP,a),shade);
      // 内壁：从石沿顶面下探到池底，水下依然完整无接缝
      b.quad(P(RIM_IN,BED_Y,a),P(RIM_IN,BED_Y,a2),P(RIM_IN,RIM_TOP,a2),P(RIM_IN,RIM_TOP,a),rimDark);
      // 外壁：埋入草坡
      b.quad(P(RIM_OUT,RIM_TOP,a),P(RIM_OUT,RIM_TOP,a2),P(RIM_OUT,BED_Y,a2),P(RIM_OUT,BED_Y,a),tone(rimStone,.82));
    }
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    if(Math.abs(a)<.22)continue; // 留出东岸步石入口
    b.ell(Math.cos(a)*7.85,-.04,Math.sin(a)*7.85,.68+rand()*.32,.26+rand()*.12,.58+rand()*.28,
      tint('#6d736e',winter?'#cfdce6':'#5c7c56',rand()*.6),[0,a,0]);
  }
  // 中央水心台：顶面 y=.12 高出水面，基柱下探池底，水下透视无悬空薄片
  b.tube(0,-.23,0,2.24,.70,2.16,winter?'#e3e8ea':'#d7d9d6',20);
  b.tube(0,.075,0,2.25,.03,2.25,'#3b4b4f',20);
  // 东岸青石踏阶与 10 枚扎根池底的水上青玉步石（奇偶交错 ±0.008m 消除共面闪烁，全部严格高于水面守恒 R11 104/104）
  b.box(7.45,-.12,0,1.25,.48,1.65,'#c8d0cb');
  for(let i=0;i<10;i++){
    const u=(i+.5)/10;
    const sx=mix(7.2,2.0,u),sz=Math.sin(u*Math.PI)*1.15;
    const dh=i%2?.008:-.008;
    b.tube(sx,-.22+dh,sz,.51,.72,.47,i%2?'#c7d4cf':'#d9e1dc',12);
    b.tube(sx,.075+dh*.5,sz,.525,.03,.525,'#3b4b4f',12);
  }
  // 水心月门花廊（4.6m 雕花圆月拱门，面向东岸步石入口，步过青玉步石正穿月门）
  const red='#a84239',ivory='#f0ebe0',gold='#dfb25c';
  const archG=new T.Group();archG.rotation.y=Math.PI*.5;g.add(archG);
  const ab=new Batch(725),alit=new Batch(726);
  for(const s of [-1,1]){
    ab.box(s*1.85,.95,0,.32,1.9,.32,ivory);
    ab.box(s*1.85,.12,0,.46,.24,.46,'#9a9c9e');
  }
  for(let i=0;i<=18;i++){
    const a=-.22+i*(Math.PI+0.44)/18;
    const ax=Math.cos(a)*1.88,ay=1.88+Math.sin(a)*1.88;
    ab.box(ax,ay,0,.28,.26,.30,i%3===0?gold:red,[0,0,a-Math.PI*.5]);
  }
  // 顶冠微翘檐顶与玉磬风铃
  ab.box(0,4.06,0,2.45,.16,.58,winter?'#e4f1f8':'#394b54');
  ab.box(0,4.20,0,1.55,.12,.42,gold);
  ab.tube(0,3.55,0,.018,.52,.018,'#2e3839',4);
  alit.ell(0,3.26,0,.14,.22,.14,'#d8fff4');
  // 两侧暖灯笼
  for(const s of [-1,1]){
    ab.box(s*2.25,2.38,0,.55,.08,.08,red);
    alit.tube(s*2.42,2.08,0,.15,.26,.13,evening?'#ffdd88':'#fff2cf',6);
    if(evening)glowSprite(halo,0xffc770,.48,2.1,s*2.42,2.08,0,archG);
  }
  ab.mesh(archG,park.mat);
  const alm=alit.mesh(archG,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(alm)alm.userData.ownMaterial=true;
  park.lamp(cx,baseY+2.4,cz,2.2,night?'#b9e8ff':'#ffcf86',.05,true);

  // 四株拱垂池畔的樱花 / 银杏古树
  const treeSpecies=autumn?2:3;
  const treeGeo=buildTree(treeSpecies,park.season,2,false);
  for(const [tx,tz,ang,sc] of [[-5.6,-4.8,.8,1.08],[5.4,-5.1,2.2,1.02],[-5.8,4.6,4.1,.96],[4.8,5.4,5.4,.92]]){
    b.ell(tx,-.1,tz,1.35,.58,1.28,'#6c706b',[0,ang,0]);
    const tm=new T.Mesh(treeGeo,park.mat);
    tm.position.set(tx,.12,tz);tm.rotation.y=ang;tm.scale.setScalar(sc);
    tm.castShadow=true;tm.receiveShadow=true;tm.userData.shared=true;g.add(tm);
    park.solid(cx+tx,cz+tz,.55);
  }
  // 释放共享树几何由第一个挂载拥有
  const ownHolder=g.children.find(o=>o.isMesh&&o.geometry===treeGeo);
  if(ownHolder)ownHolder.userData.shared=false;

  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  // 天空之镜活水着色器：清透水下层次 + 菲涅尔天光/月门/花树倒影 + 风涟/雨滴同心圆/涉水锦鲤波纹 + 夜间月影柱（严格守恒 R11 depthTest=true）
  const pulseTime={value:-99};
  const mirrorGeo=new T.CircleGeometry(7.12,48);mirrorGeo.rotateX(-Math.PI/2);
  const deepHex=winter?'#93b4c2':night?'#0c1c2a':park.light===3?'#3e4a62':park.light===1?'#3f6c78':'#2f6a76';
  const treeSph=[[-5.6,-4.8,1.08],[5.4,-5.1,1.02],[-5.8,4.6,.96],[4.8,5.4,.92]].map(([tx,tz,sc])=>new T.Vector4(tx,(2.7*sc)+.12-WATER_Y,tz,1.75*sc));
  const prof=park.getQualityProfile?.();
  const clearUnder=prof?!!prof.underwaterDetail:park.quality!==1;
  const mirrorMat=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:true,
    uniforms:{
      clock:park.time,pulseTime,
      sun:park.atmo.sunDir,sunColor:park.atmo.sunColor,
      skyTop:{value:rgb(night?'#132a4c':park.light===3?'#7a5a8c':park.light===1?'#6a9bb3':'#4d9fd1')},
      skyBot:{value:rgb(night?'#3d6182':park.light===3?'#ff9860':park.light===1?'#ffddb0':'#e9f6ea')},
      petal:{value:rgb(autumn?'#ffcf64':winter?'#e4f4ff':'#ffb8d0')},
      night:park.atmo.night,
      rainRipples:park.atmo.rainRipples||{value:park.weatherChoice===3?1:0},
      moonIntensity:park.atmo.moonIntensity||{value:night?1:0},
      windRippleAmp:park.atmo.windRippleAmp||{value:1},
      uRipples:park.waterRipples,
      clearUnder:{value:clearUnder?1:0},
      deepCol:{value:rgb(deepHex)},
      iceAmt:{value:winter?1:0},
      centerW:{value:new T.Vector3(cx,baseY+WATER_Y,cz)},
      reflOn:{value:(prof?prof.tier!==1:park.quality!==1)?1:0},
      gateCol:{value:rgb(night?'#4a1d1c':'#b8473c')},
      lampCol:{value:rgb(evening?'#ffc46a':'#000000')},
      treeCol:{value:rgb(autumn?'#e9a23c':winter?'#dfeaf0':'#f3a9c2')},
      treeSph:{value:treeSph}
    },
    vertexShader:`varying vec3 vW;varying vec2 vL;void main(){
      vL=position.xz;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 vW;varying vec2 vL;
      uniform float clock,pulseTime,night,iceAmt,reflOn,rainRipples,moonIntensity,windRippleAmp,clearUnder;
      uniform vec3 sun,sunColor,skyTop,skyBot,petal,deepCol,centerW,gateCol,lampCol,treeCol;
      uniform vec4 treeSph[4];
      uniform vec4 uRipples[4];
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
      void main(){
        float r=length(vL);
        float age=clock-pulseTime;
        float ripple=0.,glow=0.;
        if(age>0.&&age<6.5){
          float rad=age*1.45;
          float env=sin(min(1.,age*2.2)*1.5708)*(1.-age/6.5);
          ripple=sin((r-rad)*10.)*exp(-pow((r-rad)/.55,2.))*env;
          glow=exp(-pow((r-rad)/.26,2.))*env;
        }
        // 风动定向微涟漪
        vec2 windUv=vL*1.6+vec2(clock*.18,-clock*.12);
        vec2 nGrad=vec2(n(windUv)-.5,n(windUv*1.35+4.2)-.5)*(.024+.014*windRippleAmp);
        nGrad+=vec2(sin(vL.x*4.2+vL.y*2.4+clock*2.2),cos(vL.y*3.8-vL.x*1.9+clock*1.9))*.008*windRippleAmp*(1.-iceAmt*.7);
        vec2 rDir=vL/max(r,.01);
        vec2 wakeGrad=rDir*ripple*.09;
        // 涉水 / 锦鲤近表 / 掠水实时同心波纹
        for(int i=0;i<4;i++){
          vec4 rp=uRipples[i];
          if(rp.w>.001){
            float wa=clock-rp.z;
            if(wa>0.&&wa<4.4){
              float d=length(vW.xz-rp.xy);
              if(d<5.2){
                float rad=.12+wa*1.25;
                float env=sin(min(1.,wa*3.)*1.5708)*(1.-wa/4.4)*rp.w;
                float wv=sin((d-rad)*12.)*exp(-pow((d-rad)/.32,2.))*env;
                vec2 wd=(vW.xz-rp.xy)/max(d,.01);
                wakeGrad+=wd*wv*.075;
                glow+=exp(-pow((d-rad)/.15,2.))*env*.32;
              }
            }
          }
        }
        // 轻雨天气水镜同心雨滴涟漪
        if(rainRipples>.5&&iceAmt<.5){
          vec2 cell=floor(vL*1.15);
          vec2 lv=fract(vL*1.15)-.5;
          float ph=fract(clock*.92+hash(cell));
          float d=length(lv);
          float ring=exp(-pow((d-ph*.44)/.048,2.))*(1.-ph);
          wakeGrad+=normalize(lv+vec2(1e-4))*ring*.065;
          glow+=ring*.14;
        }
        vec3 N=normalize(vec3(-(nGrad.x+wakeGrad.x),1.,-(nGrad.y+wakeGrad.y)));
        vec3 V=normalize(cameraPosition-vW);
        vec3 R=reflect(-V,N);
        float h=clamp(max(R.y,0.)*1.25,0.,1.);
        vec3 sky=mix(skyBot,skyTop,pow(h,.65));
        float sa=distance(normalize(R),sun);
        sky+=sunColor*(.55*exp(-sa*6.)+.95*exp(-sa*28.))*(1.-.65*night);
        if(night>.5){
          vec2 sc=floor(R.xz/(max(.3,R.y+.35))*46.);
          float st=smoothstep(.968,1.,hash(sc));
          sky+=vec3(.92,.96,1.)*st*(.7+.3*sin(clock*2.+sc.x));
          // 夜间水面月光反射柱
          float moonSpec=pow(max(0.,dot(normalize(R),sun)),38.)+pow(max(0.,dot(normalize(R),sun)),10.)*.22;
          sky+=vec3(.78,.90,1.)*moonSpec*moonIntensity*.95;
        }
        // 解析式倒影：月门竖直平面(x=0) + 四株花树冠球体。
        if(reflOn>.5){
          vec3 P=vec3(vW.x-centerW.x,0.,vW.z-centerW.z);
          if(abs(R.x)>.001){
            float tg=-P.x/R.x;
            if(tg>0.){
              vec3 Q=P+R*tg;
              float fade=1.-smoothstep(10.,18.,tg);
              float ring=abs(length(vec2(Q.z,Q.y-1.82))-1.88);
              float arch=(1.-smoothstep(.10,.17,ring))*step(1.4,Q.y);
              float pillar=(1.-smoothstep(.14,.2,abs(abs(Q.z)-1.85)))*step(Q.y,1.85);
              float cap=(1.-smoothstep(1.15,1.25,abs(Q.z)))*(1.-smoothstep(.06,.12,abs(Q.y-4.0)));
              sky=mix(sky,gateCol*(.55+.45*(1.-night)),clamp(max(max(arch,pillar),cap),0.,1.)*fade*.82);
              vec2 l1=vec2(Q.z-2.42,Q.y-2.02),l2=vec2(Q.z+2.42,Q.y-2.02);
              sky+=lampCol*(exp(-dot(l1,l1)*18.)+exp(-dot(l2,l2)*18.))*fade*.9;
            }
          }
          for(int i=0;i<4;i++){
            vec3 oc=P-treeSph[i].xyz;
            float bb=dot(oc,R),cc=dot(oc,oc)-treeSph[i].w*treeSph[i].w,disc=bb*bb-cc;
            if(disc>0.&&-bb-sqrt(disc)>0.){
              float soft=smoothstep(0.,treeSph[i].w*treeSph[i].w*.35,disc);
              sky=mix(sky,treeCol*(.62+.38*(1.-night)),soft*.58);
            }
          }
        }
        // 青灰水体与天光按菲涅尔混合：俯看清透见底（卵石/水草/锦鲤），掠射化作明镜；极致省电档保留廉价解析天光菲涅尔透感
        float fres=clamp(.16+.84*pow(1.-max(dot(N,V),0.),3.),0.,1.);
        fres=mix(fres,.35+.25*fres,iceAmt);
        vec3 depthTint=mix(deepCol*.72,deepCol,smoothstep(2.2,6.4,r));
        vec3 col=mix(depthTint,sky,fres);
        // 冬季薄冰纹路
        col=mix(col,col+vec3(.10,.12,.14)*smoothstep(.62,.66,n(vL*5.5)),iceAmt*.6);
        float rim=smoothstep(5.9,7.05,r);
        col=mix(col,mix(col,petal,.32),.2*smoothstep(.76,.92,n(vL*3.2+vec2(clock*.06,-clock*.04)))*(1.-iceAmt));
        col=mix(col,deepCol*.62,rim*.42);
        col+=mix(petal,vec3(1.,.96,.82),.5)*glow*.62;
        float baseAlpha=mix(.30,.92,clamp(fres*.86+rim*.26,0.,1.));
        float lowAlpha=mix(.64,.92,clamp(fres*.84+rim*.28,0.,1.));
        float finalAlpha=mix(mix(lowAlpha,.86,iceAmt),mix(baseAlpha,.86,iceAmt),clearUnder);
        gl_FragColor=vec4(col,finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
  });
  const waterDisc=new T.Mesh(mirrorGeo,mirrorMat);
  waterDisc.position.y=WATER_Y;waterDisc.userData.ownMaterial=true;waterDisc.userData.surface='mirror-water';
  waterDisc.name='MirrorWater';waterDisc.receiveShadow=false;g.add(waterDisc);

  const mirrorState={pulseTime,cx,baseY,cz};
  park.hit({type:'mirrorchime',state:mirrorState,title:'轻敲月门玉磬 · 荡开水镜光漪'},cx,baseY+2.4,cz-.35,1.25);
  park.hit({type:'seat-place',place:'mirror',title:'在水镜花廊静坐赏倒影'},cx,baseY+.65,cz+1.0,1.15);

  const pathB=new Batch(723);
  steppingTrail(park,floorFn,pathB,track(-sanctuaryZ(-29.8))-2.2,sanctuaryZ(-29.8),cx+7.6,cz,724);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-29.2))-2.45,sanctuaryZ(-29.2),['← 绯樱水镜'],{type:'visit-place',place:'mirror',title:'前往绯樱水镜花廊'});
}

// 9. 星萤水晶秘窟（梦幻 · 幽邃奇境）
export function crystalDust(park){
  return new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:park.time},
      vertexShader:`attribute float aSeed;uniform float clock;varying float vA;varying float vM;void main(){
        vec3 p=position;p.y=mod(p.y+clock*.32,6.2);p.x+=sin(clock*.7+aSeed)*.28;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        vA=(.5+.42*sin(clock*2.2+aSeed*3.))*(1.-smoothstep(18.,52.,-mv.z));vM=fract(aSeed);
        gl_PointSize=clamp(48./max(1.,-mv.z),2.,14.);}`,
      fragmentShader:`varying float vA;varying float vM;void main(){
        float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        vec3 c=mix(vec3(.42,.98,.94),vec3(.82,.62,1.),vM);
        gl_FragColor=vec4(c,pow(1.-d,1.8)*vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    });
}
function buildGrotto(park,parent,def,halo,floorFn){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(731),rand=b.rand;

  // 苍苔玄武岩天然穹拱：洞内石底抬升至 +0.05（配合 biome.js 洞底地形下沉 -0.18m 杜绝草皮穿洞），洞口步石平顺过渡保鞋底对齐
  const winter=park.season===4;
  const grottoMoss=winter?'#bfd4e0':'#497154';
  b.tube(0,-.52,0,8.25,1.04,8.55,'#353f48',18);
  b.tube(0,-.07,0,7.85,.24,7.85,'#434f58',18); // 顶面 y = +0.05
  b.tube(0,.02,0,8.08,.10,7.92,'#323c44',18);  // 暗玄武岩外沿收边
  // 入口洞口石阶平缓衔接（外缘 x=7.8..10.3 顶面 y=0.00 对齐首镜鞋底，内缘缓升至 +0.05）
  b.box(9.05,-.06,0,2.5,.12,5.0,'#49555d');
  b.box(7.55,-.035,0,.85,.14,4.8,'#455159',[0,0,-.04]);
  // 碎石退到步径外侧（|sz|>=2.35），绝不遮挡鞋底
  for(let i=0;i<10;i++){
    const side=i%2?1:-1;
    const sx=5.4+rand()*5.2,sz=side*(2.35+rand()*1.85);
    addBasaltRock(b,sx,.06,sz,.36+rand()*.28,.12+rand()*.06,.30+rand()*.24,tint('#424f58','#5f6f78',rand()),i%3===0?grottoMoss:null,[0,rand()*TAU,0],i);
  }
  // 多尺度雕刻苍苔玄武岩洞口框柱与岩楣（告别未雕刻纯黑 D20 正二十面体）
  for(const sz of [-3.65,3.65]){
    const sgn=Math.sign(sz);
    addBasaltRock(b,6.2,1.25,sz,1.88,1.85,1.68,'#3a4650',grottoMoss,[0,sz,.14],sgn>0?1:2);
    addBasaltRock(b,6.7,.55,sz*1.12,1.05,.92,1.02,'#495762',grottoMoss,[.1,sz+.6,-.08],sgn>0?3:4);
    addBasaltRock(b,6.45,3.50,sz*.82,1.68,1.78,1.48,'#35424c',grottoMoss,[0,sz,-.12],sgn>0?4:5);
  }
  addBasaltRock(b,5.55,5.32,0,2.15,1.38,4.25,'#36424c',grottoMoss,[.06,0,.18],0);
  addBasaltRock(b,6.15,4.85,-1.85,1.32,.98,1.45,'#44525c',grottoMoss,[.08,.5,.12],2);
  addBasaltRock(b,6.15,4.85,1.85,1.32,.98,1.45,'#44525c',grottoMoss,[-.08,-.5,.12],3);
  // 浅蓝荧光地泉与石步盘（微浮于 +0.05 石底之上）
  b.tube(0,.04,0,2.85,.04,2.85,'#2a6e82',16);
  for(let i=0;i<15;i++){
    const a=Math.PI*.36+i*(Math.PI*1.28)/14;
    const rx=Math.cos(a)*7.35,rz=Math.sin(a)*7.35;
    const h=4.6+Math.sin(i/14*Math.PI)*3.4+rand()*1.0;
    addBasaltRock(b,rx,h*.42,rz,2.15+rand()*.7,h*.64,2.05+rand()*.6,tint('#38444e','#4d5e5c',rand()),i%2===0?grottoMoss:null,[rand()*.2,a,rand()*.2],i);
    // 穹顶斜倾岩拱与密闭岩盖（第一人称仰望洞顶绝不漏天）
    const tx=Math.cos(a)*4.1,tz=Math.sin(a)*4.1;
    addBasaltRock(b,tx,h+.25,tz,2.85,1.55,2.45,tint('#303c46','#425352',rand()),null,[0,a,.32],i+3);
    park.solid(cx+rx,cz+rz,1.2);
  }
  addBasaltRock(b,-1.4,7.1,0,5.6,1.65,5.8,'#2e3a45',grottoMoss,[.1,.2,.15],1);
  addBasaltRock(b,2.6,6.35,0,4.2,1.45,4.8,'#323f4a',grottoMoss,[0,.1,.14],4);
  // 秘窟石座
  b.box(2.2,.42,1.8,1.35,.48,.75,'#5e6972',[0,-.72,0]);
  b.mesh(g,park.mat);

  // 岩缝共鸣荧光脉冲脉络（置于 +0.062 贴合抬升石底）
  const waveTime={value:-99};
  const seamBatch=new Batch(736);
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.25;
    for(let s=0;s<4;s++){
      const r0=1.2+s*1.45,r1=r0+1.35;
      seamBatch.beam([Math.cos(a)*r0,.062,Math.sin(a)*r0],[Math.cos(a+.08)*r1,.062,Math.sin(a+.08)*r1],.08,.025,'#ffffff');
    }
  }
  const seamMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:park.time,waveTime},
    vertexShader:`varying vec3 vL;void main(){vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 vL;uniform float clock,waveTime;void main(){
      float r=length(vL.xz);
      float age=clock-waveTime;
      float wave=(age>0.&&age<4.8)?exp(-pow((r-age*2.2)/.85,2.))*(1.-age/4.8):0.;
      float base=.16+.06*sin(clock*1.4-r*.8);
      vec3 col=mix(vec3(.24,.82,.90),vec3(.78,.96,1.),clamp(wave,0.,1.));
      gl_FragColor=vec4(col,clamp(base+wave*.82,0.,.95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  });
  const seamMesh=seamBatch.mesh(g,seamMat,false,false);
  if(seamMesh){seamMesh.userData.ownMaterial=true;seamMesh.userData.noOcclude=true;}

  // 发光共鸣水晶群（母晶主光鲜明，侧晶柔和弱光）
  const makeCrystalMat=(colA,colB,gain=1)=>new T.ShaderMaterial({
    transparent:true,depthWrite:true,
    uniforms:{clock:park.time,waveTime,gain:{value:gain},colA:{value:rgb(colA)},colB:{value:rgb(colB)}},
    vertexShader:`varying vec3 vN,vV,vL;void main(){
      vL=position;vN=normalize(normalMatrix*normal);
      vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 vN,vV,vL;uniform float clock,waveTime,gain;uniform vec3 colA,colB;
      void main(){
        float fres=pow(1.-max(0.,dot(normalize(vN),normalize(vV))),2.2);
        float r=length(vL.xz);
        float age=clock-waveTime;
        float wave=(age>0.&&age<5.5)?exp(-pow((r-age*2.6)/1.25,2.))*(1.-age/5.5):0.;
        float pulse=.78+.22*sin(clock*1.9+r*.7);
        vec3 base=mix(colA,colB,clamp(fres*.85+vL.y*.16,0.,1.));
        vec3 res=base*(.72+.35*pulse+fres*.95)*gain+vec3(.78,.98,1.)*wave*1.35;
        gl_FragColor=vec4(res,.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
  });
  const cyanMat=makeCrystalMat('#1b8fa6','#8cfcf5',1.02);
  const violetMat=makeCrystalMat('#52369c','#c996f5',.78);
  const cCyan=new Batch(732),cViolet=new Batch(733);
  const addSpire=(batch,x,y,z,rad,h,rot)=>{
    batch.tube(x,y+h*.44,z,rad,h*.88,rad*.82,'#ffffff',6,rot);
    // 尖顶六棱锥
    const e=new T.Euler(...rot),tip=new T.Vector3(0,h,0).applyEuler(e).add(new T.Vector3(x,y,z));
    const basePts=[];
    for(let k=0;k<6;k++){
      const a=k*TAU/6;
      const v=new T.Vector3(Math.cos(a)*rad*.82,h*.88,Math.sin(a)*rad*.82).applyEuler(e).add(new T.Vector3(x,y,z));
      basePts.push(v.toArray());
    }
    for(let k=0;k<6;k++)batch.tri(basePts[k],basePts[(k+1)%6],tip.toArray(),'#ffffff');
  };
  // 中央共鸣母晶簇
  addSpire(cCyan,0,.02,0,.52,3.4,[.04,0,-.05]);
  addSpire(cViolet,-.62,.00,.48,.34,2.15,[.24,.4,.22]);
  addSpire(cCyan,.58,.00,-.42,.30,1.95,[-.22,.2,-.25]);
  park.solid(cx,cz,.95);
  // 环窟 6 组大型发光晶簇
  const clusters=[[-4.4,-2.4,0],[-5.1,1.6,1],[-2.2,-5.0,1],[1.6,-5.4,0],[-2.4,5.2,0],[2.8,4.6,1]];
  for(const [kx,kz,kind] of clusters){
    const target=kind?cViolet:cCyan;
    for(let j=0;j<3;j++){
      const ang=j*2.1+kx;
      addSpire(target,kx+Math.cos(ang)*.55,.02,kz+Math.sin(ang)*.55,.26+rand()*.24,1.8+rand()*3.1,
        [(rand()-.5)*.45,ang,(rand()-.5)*.45]);
    }
  }
  const m1=cCyan.mesh(g,cyanMat,false,false);if(m1)m1.userData.ownMaterial=true;
  const m2=cViolet.mesh(g,violetMat,false,false);if(m2)m2.userData.ownMaterial=true;

  // 母晶为主光、侧晶弱光；东侧洞口留一抹柔和天光引导，暗夜也可辨出口
  park.lamp(cx,baseY+2.3,cz,2.85,'#62f5ea',.06,true);
  park.lamp(cx-4.2,baseY+2.4,cz+1.4,1.35,'#b888f2',.08,true);
  park.lamp(cx-2.0,baseY+2.2,cz-4.4,1.30,'#76d6ff',.07,true);
  glowSprite(halo,0x74fff2,.68,4.6,0,2.2,0,g);
  glowSprite(halo,0xc394ff,.30,3.0,-4.5,2.2,1.5,g);
  glowSprite(halo,0x7ce0ff,.28,2.8,-2.0,2.1,-4.6,g);
  glowSprite(halo,park.light===4?0x9ec6e8:0xfff0d4,park.light===4?.28:.20,3.2,7.2,1.35,0,g);

  // 上升荧光晶尘微粒
  if(park.quality!==1){
    const sGeo=new T.BufferGeometry(),sp=[],ss=[];
    for(let i=0;i<40;i++){
      const a=rand()*TAU,rr=.6+rand()*6.4;
      sp.push(Math.cos(a)*rr,.4+rand()*5.8,Math.sin(a)*rr);ss.push(rand()*TAU);
    }
    sGeo.setAttribute('position',new T.Float32BufferAttribute(sp,3));
    sGeo.setAttribute('aSeed',new T.Float32BufferAttribute(ss,1));
    const spores=new T.Points(sGeo,crystalDust(park));
    spores.userData.ownMaterial=true;spores.userData.noOcclude=true;spores.frustumCulled=false;g.add(spores);
  }

  const grottoState={waveTime,cx,baseY,cz};
  (park.building?.pendingStates||park.sanctuaries).grottoState=grottoState;
  park.hit({type:'crystal',state:grottoState,title:'轻触共鸣母晶 · 奏响水晶竖琴'},cx,baseY+1.8,cz,1.45);
  park.hit({type:'seat-place',place:'grotto',title:'在水晶秘窟静坐观光'},cx+2.2,baseY+.65,cz+1.8,1.15);

  const pathB=new Batch(734);
  steppingTrail(park,floorFn,pathB,track(-sanctuaryZ(-84.0))-2.2,sanctuaryZ(-84.0),cx+10.8,cz,735);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-83.2))-2.55,sanctuaryZ(-83.2),['← 水晶秘窟'],{type:'visit-place',place:'grotto',title:'前往星萤水晶秘窟'});
}

// 10. 天门绝壁 · 听云古钟（壮观 · 苍穹云海）
function buildCliff(park,parent,def,halo,floorFn){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const winter=park.season===4,night=park.light===4,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(741),lit=new Batch(742),rand=b.rand;

  // 巍峨绝壁石台（下探 13m 深入山崖 + 外圈实体岩壁扶垛防止边缘掉头露背面）
  b.tube(0,-6.2,0,8.2,12.4,6.4,'#535b62',12);
  b.tube(0,-.02,0,7.5,.22,7.5,winter?'#cedbe4':'#85898b',12);
  // 铺石分缝条纹（顶面 y=0.105 贴合通行面，显现块石质感）
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    b.box(Math.cos(a)*3.9,.095,Math.sin(a)*3.9,5.4,.025,.08,'#62676b',[0,-a,0]);
  }
  b.tube(0,.095,0,2.4,.025,2.4,winter?'#d8e4ec':'#989c9e',12);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    b.ell(Math.cos(a)*7.1,-3.2-rand()*3.2,Math.sin(a)*7.1,2.6,4.5,2.4,tint('#454e56','#6c747b',rand()),[0,a,.18]);
  }
  // 东侧观云石栏
  for(let i=-4;i<=4;i++){
    const a=i*.24;
    const px=Math.cos(a)*7.05,pz=Math.sin(a)*7.05;
    b.box(px,.56,pz,.24,1.12,.24,'#7a7e82');
    if(i<4){
      const a2=(i+1)*.24;
      b.beam([px,.96,pz],[Math.cos(a2)*7.05,.96,Math.sin(a2)*7.05],.14,.14,'#a4a8ab');
    }
  }
  // 7.2 米古石天门牌坊（屹立绝壁东缘，框住远山与云海）
  const st='#b7bbb9',stDark='#797f82',gold='#d9ab54';
  for(const sz of [-2.45,2.45]){
    b.box(4.8,3.2,sz,.56,6.4,.56,st);
    b.box(4.8,.32,sz,.92,.64,.92,stDark);
    b.box(4.8,6.5,sz,.78,.28,.78,gold);
    park.solid(cx+4.8,cz+sz,.55);
  }
  b.box(4.8,5.55,0,.44,.52,6.2,st);
  b.box(4.8,6.42,0,.58,.44,7.4,winter?'#e2f0f8':'#3d4f58');
  b.box(4.8,6.88,0,.48,.26,5.8,gold);
  b.box(4.8,5.98,0,.52,.62,1.65,'#4c3024'); // 天门石匾

  // 千年青铜古钟亭架与巨钟（位于台心北侧 z=-2.1）
  const bx=0.2,bz=-2.2;
  const cedar='#783629',bronze='#556f64',bronzeRim='#c79f4d';
  for(const sx of [-1.45,1.45]){
    b.box(bx+sx,1.9,bz,.22,3.8,.22,cedar);
    b.beam([bx+sx,.4,bz-1.0],[bx+sx,2.8,bz],.14,.14,cedar);
    b.beam([bx+sx,.4,bz+1.0],[bx+sx,2.8,bz],.14,.14,cedar);
    park.solid(cx+bx+sx,cz+bz,.35);
  }
  b.box(bx,3.72,bz,3.55,.26,.34,cedar);
  b.box(bx,4.08,bz,4.05,.24,2.15,winter?'#e2f1f8':'#354851');
  // 撞钟承托悬臂木梁与前撑（与钟架实体连接，斜看绝无悬空）
  for(const sx of [-.68,.68]){
    b.beam([bx+sx,3.72,bz],[bx+sx,3.72,bz+2.18],.14,.16,cedar);
    b.beam([bx+sx*1.9,2.85,bz+.22],[bx+sx,3.68,bz+1.75],.10,.11,cedar);
  }
  b.box(bx,3.72,bz+1.75,1.62,.16,.18,cedar);
  // 巨型青铜古钟本体
  const bellGroup=new T.Group();bellGroup.position.set(bx,3.52,bz);g.add(bellGroup);
  const bg=new Batch(742);
  bg.tube(0,-.28,0,.16,.44,.14,bronzeRim,8);
  bg.ell(0,-.62,0,.50,.32,.50,bronze);
  bg.tube(0,-1.18,0,.74,1.08,.50,bronze,14);
  bg.tube(0,-1.74,0,.78,.14,.76,bronzeRim,14);
  bg.mesh(bellGroup,park.mat);
  // 双绳吊挂撞钟大木梁（枢轴在悬臂梁 y=3.68，绳索与钟槌连成物理摆体，敲击时自然摆动回摆）
  const strikerPivot=new T.Group();strikerPivot.position.set(bx,3.68,bz+1.75);g.add(strikerPivot);
  const sb=new Batch(743);
  const dropY=-1.43;
  for(const rz of [-.42,.42]){
    sb.tube(0,dropY*.5,rz,.026,-dropY,.024,'#cbb382',6);
    sb.tube(0,dropY,rz,.125,.08,.125,bronzeRim,8,[Math.PI/2,0,0]);
  }
  sb.tube(0,dropY,0,.11,1.65,.10,'#8c5632',8,[Math.PI/2,0,0]);
  sb.tube(0,dropY,-.82,.13,.14,.13,bronzeRim,8,[Math.PI/2,0,0]);
  sb.mesh(strikerPivot,park.mat);

  // 两座石火盆（注册真实暖光点光源）
  for(const sz of [-3.4,3.4]){
    b.tube(3.2,.55,sz,.36,1.1,.28,stDark,8);
    b.tube(3.2,1.16,sz,.48,.16,.40,st,8);
    lit.ell(3.2,1.34,sz,.22,.28,.22,'#ffbc58');
    glowSprite(halo,0xffb454,.62,2.8,3.2,1.42,sz,g);
    park.lamp(cx+3.2,baseY+1.5,cz+sz,2.3,'#ffaf52',.14,true);
  }
  // 绝壁风幡（随高空疾风翻飞）
  const flagCols=['#d44b3e','#efb442','#eef4f7','#4c88b8','#5ca36f'];
  for(let i=0;i<5;i++){
    const fz=-2.0+i*1.0;
    b.box(4.78,4.92,fz,.04,.64,.42,flagCols[i],[0,0,.18],.14);
  }

  // 两侧梁承托每块踏板。增加踏步，按相邻高差补齐踢面，避免上坡时望见板间的天空。
  const rampB=new Batch(744);
  const startY=terrain(stairX,cz,park.total),topY=baseY+.10;
  const steps=72,run=(stairEnd-stairX)/steps;
  let prevY=startY;
  for(let i=0;i<=steps;i++){
    const wx=stairX+i*run,wy=stairY(wx,startY,topY);
    const depth=.105+wy-prevY;
    rampB.box(wx,wy-depth*.5,cz,run+.008,depth,3.5,i%2?'#99643c':'#865432');
    for(const sz of [-1.58,1.58]){
      if(i%12===0){
        const colH=Math.max(.6,wy-terrain(wx,cz+sz,park.total)+.65);
        rampB.box(wx,wy-colH*.5,cz+sz,.18,colH,.18,'#5b3c28');
        rampB.box(wx,wy+.55,cz+sz,.13,1.1,.13,'#6b452c');
      }
      if(i%3===0&&i>0){
        const px=wx-3*run,py=stairY(px,startY,topY);
        rampB.beam([px,py+.98,cz+sz],[wx,wy+.98,cz+sz],.09,.10,'#b57b4a');
        rampB.beam([px,py-.19,cz+sz],[wx,wy-.19,cz+sz],.18,.21,'#674431');
      }
    }
    prevY=wy;
  }
  rampB.mesh(parent,park.mat,false,true);

  // 绝壁东侧翻涌云海（半透明多层立体云浪）
  const cloudGroup=new T.Group();g.add(cloudGroup);
  const cb=new Batch(745);
  const cloudCol=night?'#6482a6':park.light===3?'#ffd2b2':'#f4fafc';
  const cNum=park.quality===1?12:24;
  for(let i=0;i<cNum;i++){
    const cx0=9.5+rand()*18,cz0=(rand()-.5)*30,cy0=-4.6-rand()*2.6;
    for(let k=-1;k<=1;k++)cb.ell(cx0+k*2.1,cy0+Math.abs(k)*-.3,cz0+(k%2)*1.1,3.6-Math.abs(k)*.5,1.35,3.0-Math.abs(k)*.4,cloudCol);
  }
  const cMat=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.68,depthWrite:false});
  const cm=cb.mesh(cloudGroup,cMat,false,false);if(cm){cm.userData.ownMaterial=true;cm.userData.noOcclude=true;}

  // 敲钟释放的 3D 金色音波扩散光环
  const ringMat=new T.MeshBasicMaterial({color:0xffe494,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const waveRing=new T.Mesh(new T.RingGeometry(.8,1.45,48),ringMat);
  waveRing.rotation.x=-Math.PI/2;waveRing.position.set(bx,1.6,bz);waveRing.userData.ownMaterial=true;waveRing.userData.noOcclude=true;g.add(waveRing);

  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  const bellState={rungAt:-99,cx,baseY,cz,bx,bz};
  park.animate((t)=>{
    if(!park.soft){
      cloudGroup.position.z=Math.sin(t*.12)*2.6;
      cloudGroup.position.y=Math.cos(t*.22)*.35;
    }
    const age=t-bellState.rungAt;
    if(age>0&&age<4.8){
      const env=Math.exp(-age*1.1);
      bellGroup.rotation.x=Math.sin(age*5.4)*.14*env;
      strikerPivot.rotation.x=Math.sin(clamp(age*4.4,0,Math.PI))*.38*env+Math.sin(age*3.2)*.06*env;
      const u=age/4.8;
      waveRing.scale.setScalar(1+u*26);
      ringMat.opacity=(1-u)*(1-u)*.68;
      waveRing.visible=true;
    }else{
      bellGroup.rotation.x=0;strikerPivot.rotation.x=0;
      waveRing.visible=false;
    }
  });

  park.hit({type:'bell',state:bellState,title:'撞响天门古钟 · 余音荡云海'},cx+bx,baseY+2.0,cz+bz+1.1,1.6);
  park.hit({type:'seat-place',place:'cliff',title:'在绝壁观云台俯瞰云海'},cx+5.2,baseY+.9,cz,1.45);
  branchPost(park,parent,track(-sanctuaryZ(-92.0))+2.55,sanctuaryZ(-92.0),['天门绝壁 ↗'],{type:'visit-place',place:'cliff',title:'前往天门绝壁 · 听云古钟'});
}

// 预备和直接进入时使用相同的光叶几何与动画参数。
function worldLeaves(park,pGeo){
  const winter=park.season===4;
  const boostU={value:0};
  const leaves=new T.Points(pGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:park.time,boost:boostU,col:{value:rgb(winter?'#c8f4ff':'#ffe78a')}},
    vertexShader:`attribute float aSeed;uniform float clock,boost;varying float vA;void main(){
      float spd=.85+boost*2.2;
      float y=mod(position.y+clock*spd,23.);
      float r=length(position.xz)*(1.+.15*sin(y*.35));
      float a=aSeed+clock*(.22+boost*.4)+y*.12;
      vec3 p=vec3(cos(a)*r,y,sin(a)*r);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      vA=(.48+.42*boost)*sin(y/23.*3.14159)*(1.-smoothstep(32.,115.,-mv.z));
      gl_PointSize=clamp((52.+boost*24.)/max(1.,-mv.z),2.,16.);}`,
    fragmentShader:`uniform vec3 col;varying float vA;void main(){
      float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
      gl_FragColor=vec4(col,pow(1.-d,1.6)*vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  }));
  return leaves;
}
// 11. 千年世界树圣殿（壮观 · 史诗神木，28米参天巨冠）
function buildWorldTree(park,parent,def,halo,floorFn){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const winter=park.season===4,autumn=park.season===3,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(751),lit=new Batch(752),plazaBase=new Batch(759),plazaB=new Batch(755),plazaLit=new Batch(756),lanternB=new Batch(757),lanternLit=new Batch(758),rand=b.rand;

  // 苔石圆形圣坛地基与地面（独立于铭文巨石与神木，避免地下基座拉低地标投影包围盒）
  plazaBase.tube(0,-1.8,0,9.8,3.6,9.2,'#535d58',18);
  plazaBase.tube(0,.03,0,9.2,.16,9.2,winter?'#cfe0eb':'#5c8456',18);
  plazaBase.tube(0,.10,0,7.2,.08,7.2,'#7b847e',18);
  for(let i=0;i<8;i++){
    const a=i*TAU/8+Math.PI/8;
    const sx=Math.cos(a)*8.25,sz=Math.sin(a)*8.25;
    const sh=2.2+rand()*1.3;
    plazaB.box(sx,sh*.5,sz,.85,sh,.55,'#6b7376',[0,-a,.06*(i%2?1:-1)]);
    plazaLit.box(sx*.96,sh*.52,sz*.96,.12,sh*.52,.58,'#8cf7df',[0,-a,.06*(i%2?1:-1)]);
    park.solid(cx+sx,cz+sz,.65);
  }

  // v1.26.0.0 标志性有机古神木：螺旋盘曲多段苍古树干 + 盘根圣拱门 + 苔藓软垫 + 7 条多叉曲折巨枝 + 36+ 层叠错落通透云冠 + 垂落光藤（严守 <= 28.0m 远望构图与 A02 步行空间）
  const bark='#5a3b2a',barkDark='#462d20',barkLight='#7c563b';
  const mossCol=winter?'#c5dde8':autumn?'#6d8546':'#4b8549';
  // 分段扭转苍古主干（4 段自然微曲收分 + 树节圆球平滑过渡 + 树皮棱脊，告别生硬折缝）
  const spine=[[0,-.2,0],[.35,4.2,-.25],[-.22,9.2,.30],[.18,14.2,-.18],[0,18.2,0]];
  const spineR=[2.62,2.18,1.76,1.38,.96];
  for(let i=0;i<spine.length-1;i++){
    b.branch(spine[i],spine[i+1],spineR[i],spineR[i+1],i%2?bark:barkDark,11);
    if(i>0)b.ell(spine[i][0],spine[i][1],spine[i][2],spineR[i]*1.04,spineR[i]*.92,spineR[i]*1.04,i%2?bark:barkDark,undefined,0,true);
  }
  // 环绕树干的苍老螺旋木肋
  for(let i=0;i<5;i++){
    const a0=i*TAU/5+.15;
    let prev=[Math.cos(a0)*2.25,.8,Math.sin(a0)*2.25];
    for(let s=1;s<=4;s++){
      const u=s/4, a=a0+u*.58, rr=mix(2.22,1.15,u);
      const next=[Math.cos(a)*rr+spine[s][0]*.6,u*13.8+.8,Math.sin(a)*rr+spine[s][2]*.6];
      b.branch(prev,next,.46-.07*s,.38-.07*s,s%2?barkLight:bark,6);
      prev=next;
    }
  }
  // 6 条盘根巨拱 + 根肘圆节 + 中段实体碰撞 + 根隙青苔软垫（保留圣坛南北与东北迎径畅通可走！）
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.30;
    const rOut=6.1+rand()*.9;
    const shoulder=[Math.cos(a)*1.75,4.9+rand()*.6,Math.sin(a)*1.75];
    const archPeak=[Math.cos(a)*3.55,2.95+rand()*.35,Math.sin(a)*3.55];
    const foot=[Math.cos(a)*rOut,-.08,Math.sin(a)*rOut];
    b.branch([Math.cos(a)*1.1,5.6,Math.sin(a)*1.1],shoulder,1.02,.82,barkDark,7);
    b.branch(shoulder,archPeak,.82,.60,bark,7);
    b.branch(archPeak,foot,.60,.34,barkLight,6);
    b.ell(shoulder[0],shoulder[1],shoulder[2],.84,.78,.84,barkDark);
    b.ell(archPeak[0],archPeak[1],archPeak[2],.62,.56,.62,bark);
    // 根爪分支抓地 + 苔藓软垫
    for(const s of [-.24,.24]){
      const claw=[Math.cos(a+s)*(rOut+.95),-.10,Math.sin(a+s)*(rOut+.95)];
      b.branch([Math.cos(a)*rOut*.82,.65,Math.sin(a)*rOut*.82],claw,.26,.10,barkLight,5);
    }
    b.ell(Math.cos(a)*4.45,.18,Math.sin(a)*4.45,.88,.24,.72,mossCol,[0,a,0]);
    b.ell(archPeak[0]*.92,archPeak[1]+.42,archPeak[2]*.92,.62,.20,.56,tint(mossCol,'#94c868',.25),[0,a+.5,0]);
    park.solid(cx+Math.cos(a)*4.05,cz+Math.sin(a)*4.05,.62);
    park.solid(cx+Math.cos(a)*4.80,cz+Math.sin(a)*4.80,.62);
    park.solid(cx+foot[0]*.85,cz+foot[2]*.85,.65);
  }
  // 南侧主根门拱（拱腿扎根至广场地面 y=-0.10，拐点补木节球，保留中央树心灵脉宽阔通行！）
  b.branch([-2.45,-.10,3.15],[-2.15,1.65,2.85],.62,.48,barkDark,6);
  b.branch([2.45,-.10,3.15],[2.15,1.65,2.85],.62,.48,barkDark,6);
  b.branch([-2.15,1.65,2.85],[-.95,3.75,2.42],.48,.34,bark,6);
  b.branch([2.15,1.65,2.85],[.95,3.75,2.42],.48,.34,bark,6);
  b.branch([-.95,3.75,2.42],[.95,3.75,2.42],.34,.34,barkLight,6);
  b.ell(-2.15,1.65,2.85,.50,.46,.50,bark);
  b.ell(2.15,1.65,2.85,.50,.46,.50,bark);
  b.ell(-.95,3.75,2.42,.36,.34,.36,barkLight);
  b.ell(.95,3.75,2.42,.36,.34,.36,barkLight);
  park.solid(cx-2.45,cz+3.15,.55);
  park.solid(cx+2.45,cz+3.15,.55);
  park.solid(cx,cz,2.2);

  const leafA=winter?'#86b5c4':autumn?'#e8942e':'#2b7852';
  const leafB=winter?'#e4f5fc':autumn?'#ffd75c':'#7cc760';
  const leafC=winter?'#c2e4f4':autumn?'#ffae42':'#c4e870';
  const blossomHex=winter?'#f2faff':autumn?'#ff7c3a':park.season===1?'#ffc8da':'#e0f592';

  // 分层不对称多簇通透冠团辅助（替代单调规则多面体，带顶暖底阴层次与边缘碎簇）
  const addCanopyCloud=(x,y,z,rx,ry,rz,colMain,colHigh,a)=>{
    b.ell(x,y,z,rx,ry,rz,colMain,[.08,a,-.06],.028,true);
    b.ell(x+Math.cos(a)*rx*.42,y+ry*.28,z+Math.sin(a)*rz*.42,rx*.68,ry*.64,rz*.66,colHigh,[.12,a+1.1,.08],.034);
    b.ell(x-Math.cos(a)*rx*.38,y-ry*.18,z-Math.sin(a)*rz*.38,rx*.64,ry*.56,rz*.62,tone(colMain,.76),[-.08,a+2.2,0],.032);
    b.ell(x-Math.sin(a)*rx*.34,y+ry*.36,z+Math.cos(a)*rz*.34,rx*.52,ry*.46,rz*.54,tint(colHigh,blossomHex,.35),[0,a+3.4,.1],.038);
    if(winter)b.ell(x,y+ry*.56,z,rx*.86,ry*.44,rz*.84,'#eef8fd',[0,a,0],.034);
  };

  // 7 条有机多叉曲折巨枝与 28 组错落侧冠（高度严格封顶在 27.6m 内，远景首镜完整无裁切）
  for(let i=0;i<7;i++){
    const a=i*TAU/7+.44+(rand()-.5)*.14;
    const hStart=11.4+(i%3)*1.6;
    const reach=6.4+rand()*2.3;
    const hTop=16.8+(i%3)*1.75+rand()*.6;
    const elbow=[Math.cos(a)*reach*.52,hStart+(hTop-hStart)*.58,Math.sin(a)*reach*.52];
    const tip=[Math.cos(a)*reach,hTop,Math.sin(a)*reach];
    b.branch([Math.cos(a)*.85,hStart,Math.sin(a)*.85],elbow,.84,.50,bark,7);
    b.branch(elbow,tip,.50,.24,barkLight,6);
    b.ell(elbow[0],elbow[1],elbow[2],.52,.48,.52,bark);
    // 二级分叉枝桠（左右错开高差，打破对称感）
    const aFork=a+(i%2?.48:-.48);
    const subTip=[elbow[0]+Math.cos(aFork)*3.6,hTop+1.9+rand()*.8,elbow[2]+Math.sin(aFork)*3.6];
    b.branch(elbow,subTip,.36,.16,barkLight,5);

    const col1=tint(leafA,leafB,.22+rand()*.45);
    const col2=tint(leafB,leafC,.35+rand()*.50);
    // 中枝下层云簇，自然衔接主干枝叉与高层冠云
    addCanopyCloud(elbow[0]*1.14,elbow[1]+.85,elbow[2]*1.14,2.55,1.45,2.45,leafA,col1,a+.45);
    addCanopyCloud(tip[0],tip[1]+1.35,tip[2],3.8+rand()*.85,2.15+rand()*.5,3.6+rand()*.8,col1,col2,a);
    addCanopyCloud(subTip[0],subTip[1]+1.15,subTip[2],2.95+rand()*.55,1.75+rand()*.4,2.85+rand()*.55,col2,leafC,aFork);

    // 垂落 4 段悬链柔光藤蔓（锚定在冠簇内部，主藤受光照着色避免白天霓虹僵直棒，仅藤梢含柔润微光）
    const vineStemCol=autumn?'#b88c3e':winter?'#7faab8':'#498c58';
    const vineLeafCol=autumn?'#e8b84c':winter?'#c2e5f0':'#7ec468';
    const tipGlowCol=autumn?'#ffe496':winter?'#d2f4ff':evening?'#ffeeb0':'#d8f5c8';
    for(let v=0;v<2;v++){
      const va=a+(v-.5)*.26, vr=reach*(.62+v*.22);
      const vx=Math.cos(va)*vr, vz=Math.sin(va)*vr, vLen=6.6+rand()*3.2;
      const topY=hTop+.35;
      let prevPt=[vx,topY,vz];
      for(let seg=1;seg<=4;seg++){
        const u=seg/4;
        const bow=Math.sin(u*Math.PI)*.42;
        const sideDrift=Math.sin(u*Math.PI*1.3+v*2.1)*.18;
        const nextPt=[
          vx+Math.cos(va)*bow-Math.sin(va)*sideDrift,
          topY-vLen*u,
          vz+Math.sin(va)*bow+Math.cos(va)*sideDrift
        ];
        b.branch(prevPt,nextPt,mix(.040,.016,(seg-1)/4),mix(.040,.016,u),vineStemCol,4,.025+u*.095);
        if(seg>=2){
          const mx=(prevPt[0]+nextPt[0])*.5,my=(prevPt[1]+nextPt[1])*.5,mz=(prevPt[2]+nextPt[2])*.5;
          const lfA=va+seg*1.4;
          b.tri([mx,my,mz],[mx+Math.cos(lfA)*.16,my+.05,mz+Math.sin(lfA)*.16],[mx+Math.cos(lfA+.5)*.24,my-.12,mz+Math.sin(lfA+.5)*.24],vineLeafCol,.035+u*.08);
        }
        prevPt=nextPt;
      }
      lit.ell(prevPt[0],prevPt[1]-.05,prevPt[2],.065,.09,.065,tipGlowCol,undefined,.11);
    }
  }
  // 顶冠多层次不对称苍穹云层（最高 ~27.8m，严守 T09 worldtreeFull 完整入镜！）
  addCanopyCloud(0,21.0,0,7.6,3.4,7.4,leafA,leafB,.4);
  addCanopyCloud(-2.4,23.1,1.6,5.2,2.45,5.0,leafB,leafC,1.3);
  addCanopyCloud(2.5,23.8,-1.5,4.6,2.25,4.5,leafB,leafC,2.4);
  addCanopyCloud(-.4,25.2,.3,4.2,2.05,4.0,leafC,blossomHex,3.6);

  // 远望路径青石古灯（双灯分置南北迎径侧，错开旅人站位，作 28m 世界树尺度参照）
  for(const [lx,lz] of [[-2.2,9.6],[3.2,-9.8]]){
    const ly=floorFn(cx+lx,cz+lz,park.total)-baseY;
    lanternB.tube(lx,ly+.22,lz,.46,.44,.38,'#6c7371',6);
    lanternB.tube(lx,ly+.88,lz,.19,.92,.16,'#7a807e',6);
    lanternB.tube(lx,ly+1.44,lz,.38,.16,.38,'#8c918e',6);
    lanternLit.tube(lx,ly+1.72,lz,.23,.36,.23,evening?'#ffe38e':'#f4ebd0',6);
    lanternB.tube(lx,ly+2.08,lz,.58,.32,.10,winter?'#e4f2fa':'#686f6d',6);
    if(evening){
      glowSprite(halo,0xffd076,.54,2.4,lx,ly+1.72,lz,g);
      park.lamp(cx+lx,baseY+ly+1.72,cz+lz,1.9,'#ffcd70',.06);
    }
    park.solid(cx+lx,cz+lz,.45);
  }

  // 树心灵脉（树干南北两侧温暖发光心核，首镜与近前皆可见）
  lit.ell(0,1.95,2.32,.46,.74,.32,'#ffe999');
  lit.ell(1.18,1.95,-2.02,.40,.68,.30,'#ffe999');
  const coreGlow=glowSprite(halo,0xffdf82,.82,4.4,0,1.95,2.45,g);
  const coreGlowN=glowSprite(halo,0xffdf82,.72,3.8,1.25,1.95,-2.15,g);
  const coreLamp=park.lamp(cx,baseY+2.4,cz+2.8,3.0,'#ffd778',.08,true);

  const treeM=b.mesh(g,park.mat);if(treeM)treeM.name='WorldTreeCrown';
  const pbM=plazaBase.mesh(g,park.mat);if(pbM)pbM.userData.noOcclude=true;
  plazaB.mesh(g,park.mat);
  lanternB.mesh(g,park.mat);
  for(const lb of [lit,plazaLit,lanternLit]){
    const lm=lb.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
    if(lm){lm.userData.ownMaterial=true;lm.userData.noOcclude=true;}
  }

  // 环绕神木螺旋上升的流金光叶微粒
  const pCount=park.quality===1?24:64;
  const pGeo=new T.BufferGeometry(),pos=new Float32Array(pCount*3),ang=new Float32Array(pCount);
  for(let i=0;i<pCount;i++){
    const a=rand()*TAU,rr=3.2+rand()*6.8;
    pos[i*3]=Math.cos(a)*rr;pos[i*3+1]=rand()*22;pos[i*3+2]=Math.sin(a)*rr;
    ang[i]=a;
  }
  pGeo.setAttribute('position',new T.BufferAttribute(pos,3));
  pGeo.setAttribute('aSeed',new T.BufferAttribute(ang,1));
  const leaves=worldLeaves(park,pGeo);
  const boostU=leaves.material.uniforms.boost;
  leaves.userData.ownMaterial=true;leaves.userData.noOcclude=true;leaves.frustumCulled=false;g.add(leaves);

  const treeState={pulseUntil:-1,cx,baseY,cz};
  (park.building?.pendingStates||park.sanctuaries).worldTreeState=treeState;
  park.animate((t)=>{
    const active=t<treeState.pulseUntil?clamp((treeState.pulseUntil-t)/10,0,1):0;
    boostU.value=active;
    coreGlow.scale.setScalar(4.4+active*3.6+Math.sin(t*2.4)*.28);
    coreGlowN.scale.setScalar(3.8+active*3.0+Math.sin(t*2.4+1)*.24);
    coreLamp.intensity=3.0+active*2.4;
  });

  park.hit({type:'worldtree',state:treeState,title:'轻抚世界树心脉 · 唤醒千年灵光'},cx,baseY+1.95,cz+2.45,1.65);
  park.hit({type:'seat-place',place:'worldtree',title:'在千年树荫圣石静坐'},cx+5.2,baseY+.8,cz+4.8,1.35);

  const pathB=new Batch(753);
  steppingTrail(park,floorFn,pathB,track(-sanctuaryZ(-112.0))-2.2,sanctuaryZ(-112.0),cx+9.2,cz,754);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-106.5))-2.55,sanctuaryZ(-106.5),['← 千年世界树'],{type:'visit-place',place:'worldtree',title:'前往千年世界树圣殿'});
}

// 12. 星穹云殿与云端虹桥（高空第二层 y=38.5m，与云端浮岛以星光虹桥遥连）
export function buildSkyBridge(park,parent,def,halo){
  const cx=def.x,cy=def.y,cz=def.z;
  const night=park.light===4;
  const g=new T.Group();g.position.set(cx,cy,cz);parent.add(g);
  const b=new Batch(761),lit=new Batch(762),rand=b.rand;

  // 白石金边圆形天殿台基（微降明度 #d8e0e4 增强白昼接触影层次 + 放射状金嵌石砖 + 底部锥形浮岩尖峰）
  const marble='#d8e0e4',marbleS='#adb8c0',marbleMid='#e0e7eb',gold='#d8ae54',inlay='#c4a25e';
  b.tube(0,-.28,0,8.7,.56,8.7,marble,24);
  b.tube(0,-.75,0,7.1,.46,8.3,marbleS,24);
  b.tube(0,-1.18,0,5.4,.44,7.2,'#8f9ca6',16);
  b.tube(0,-2.85,0,1.6,3.4,5.6,'#616d7a',12);
  b.tube(0,-5.85,0,.18,3.2,1.65,'#495462',8);
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.3,rr=3.2+rand()*2.4,sh=3.0+rand()*3.2;
    b.tube(Math.cos(a)*rr,-1.4-sh*.5,Math.sin(a)*rr,.12,sh,.92+rand()*.45,tint('#53606e','#798794',rand()),6,[rand()*.1,a,rand()*.1]);
  }
  b.tube(0,.04,0,6.2,.06,6.2,marbleMid,24);
  // 放射状金嵌石纹与同心石环，让白昼云殿台面具有雕刻质感
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    b.box(Math.cos(a)*4.15,.072,Math.sin(a)*4.15,4.9,.012,.065,inlay,[0,-a,0]);
  }
  for(let i=0;i<24;i++){
    const a=i*TAU/24,a2=(i+1)*TAU/24;
    b.beam([Math.cos(a)*2.9,.073,Math.sin(a)*2.9],[Math.cos(a2)*2.9,.073,Math.sin(a2)*2.9],.055,.012,inlay);
    b.beam([Math.cos(a)*5.5,.073,Math.sin(a)*5.5],[Math.cos(a2)*5.5,.073,Math.sin(a2)*5.5],.065,.012,inlay);
  }
  // 10 根雕纹白石柱 + 柱脚金色金属嵌线 + 顶部金环穹冠
  const colR=7.35,colH=5.4;
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    const px=Math.cos(a)*colR,pz=Math.sin(a)*colR;
    b.tube(px,colH*.5,pz,.24,colH,.21,marble,10);
    b.tube(px,.16,pz,.38,.32,.34,marbleS,10);
    b.tube(px,.35,pz,.34,.05,.34,gold,10); // 柱脚金属嵌线
    b.tube(px,.05,pz,.41,.06,.41,gold,10); // 柱座金环
    b.tube(px,colH+.06,pz,.38,.22,.34,gold,10);
    const a2=(i+1)*TAU/10;
    b.beam([px,colH+.24,pz],[Math.cos(a2)*colR,colH+.24,Math.sin(a2)*colR],.30,.24,marble);
    b.beam([px,colH+.48,pz],[Math.cos(a2)*colR,colH+.48,Math.sin(a2)*colR],.14,.14,gold);
  }
  // 中心星辰风铃祭坛与独立剪影金环风铃架（白天亦有清晰星铃轮廓，不与旅人头部重叠）
  b.tube(0,.42,0,1.35,.84,1.12,marbleS,12);
  b.tube(0,.88,0,1.52,.12,1.52,gold,12);
  b.tube(0,3.62,0,.74,.08,.74,gold,16);
  for(let i=0;i<4;i++){
    const a=i*TAU/4+Math.PI/4;
    b.beam([Math.cos(a)*1.12,.92,Math.sin(a)*1.12],[Math.cos(a)*.70,3.62,Math.sin(a)*.70],.055,.055,gold);
    b.tube(Math.cos(a)*.62,3.15,Math.sin(a)*.62,.028,.82,.028,gold,6);
    lit.ell(Math.cos(a)*.62,2.68,Math.sin(a)*.62,.075,.11,.075,'#fff1b8');
  }
  // 白天台面柔淡天光反光嵌环（适度克制避免洗白阴影）
  if(!night){
    const sheenGeo=new T.RingGeometry(1.75,5.95,32);sheenGeo.rotateX(-Math.PI/2);
    const sheenMat=new T.MeshBasicMaterial({color:park.light===3?0xffd0b0:0x8ec5e0,transparent:true,opacity:.13,depthWrite:false});
    const sheen=new T.Mesh(sheenGeo,sheenMat);sheen.position.y=.075;sheen.userData.ownMaterial=true;sheen.userData.noOcclude=true;g.add(sheen);
  }
  // 观景云椅：居中置于 4 号柱(144°) 与 5 号柱(180°) 之间的开阔柱间(162°, r=6.15m)，与两侧柱座保持 >1.0m 净距
  b.box(-5.85,.46,1.90,2.1,.12,.58,marble,[0,-1.257,0]);
  b.box(-5.85,.22,1.90,1.7,.44,.42,marbleS,[0,-1.257,0]);

  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  // 悬空星辰风铃光核与两道缓转金环星仪（校准正午曝光，避免过曝白斑）
  const evening=park.light>=3;
  const starOrb=new T.Mesh(new T.OctahedronGeometry(.52,1),new T.MeshLambertMaterial({
    color:evening?'#ffe8a3':'#e8c468',emissive:evening?'#ffbe55':'#c48e32',emissiveIntensity:evening?.65:.28
  }));
  starOrb.position.set(0,2.35,0);starOrb.userData.ownMaterial=true;g.add(starOrb);
  glowSprite(halo,0xffe494,evening?.66:.26,evening?4.2:2.6,0,2.35,0,g);
  park.lamp(cx,cy+2.4,cz,evening?3.0:1.6,'#ffe496',.06,true);

  const astroA=new T.Mesh(new T.TorusGeometry(4.9,.085,10,48),new T.MeshBasicMaterial({color:0xf3cb72}));
  astroA.position.y=7.2;astroA.rotation.x=Math.PI*.35;astroA.userData.ownMaterial=true;g.add(astroA);
  const astroB=new T.Mesh(new T.TorusGeometry(3.6,.065,10,40),new T.MeshBasicMaterial({color:0xbceeff}));
  astroB.position.y=7.2;astroB.rotation.set(Math.PI*.62,.5,0);astroB.userData.ownMaterial=true;g.add(astroB);

  // 绕殿立体云海环 + 殿底托云裙
  const cloudRing=new T.Group();g.add(cloudRing);
  const cb=new Batch(763);
  const cloudCol=night?'#6c8cb2':park.light===3?'#ffd8be':'#f6fbfe';
  for(let i=0;i<(park.quality===1?6:12);i++){
    const a=i*TAU/(park.quality===1?6:12),rr=11.6+rand()*4.2,yo=-3.4+rand()*2.6;
    for(let k=-1;k<=1;k++)cb.ell(Math.cos(a)*rr+k*1.5,yo,Math.sin(a)*rr+(k%2)*.6,2.5-Math.abs(k)*.4,1.15,2.0,cloudCol);
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.5,rr=3.0+rand()*3.4;
    cb.ell(Math.cos(a)*rr,-5.6-rand()*1.6,Math.sin(a)*rr,2.7+rand()*.9,1.0,2.3+rand()*.8,cloudCol);
  }
  const cMat=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.66,depthWrite:false});
  const cm=cb.mesh(cloudRing,cMat,false,false);if(cm){cm.userData.ownMaterial=true;cm.userData.noOcclude=true;}

  // 连接云端浮岛边缘至星穹云殿边缘的发光星光虹桥（避开两岛中心树与祭坛）
  const raw0=new T.Vector3(-4.5-cx,27.5-cy,sanctuaryZ(-42)-cz),raw1=new T.Vector3(0,0,0);
  const rawDir=raw1.clone().sub(raw0).normalize();
  const p0=raw0.clone().addScaledVector(rawDir,7.6);p0.y=27.5-cy+.15;
  const p1=raw1.clone().addScaledVector(rawDir,-8.2);p1.y=.15;
  const segs=28,verts=[],uvs=[],idx=[];
  const dir=p1.clone().sub(p0).normalize();
  const side=new T.Vector3(-dir.z,0,dir.x).normalize();
  for(let i=0;i<=segs;i++){
    const u=i/segs;
    const pt=p0.clone().lerp(p1,u);
    pt.y+=Math.sin(u*Math.PI)*3.8;
    const w=1.45+.35*Math.sin(u*Math.PI);
    const L=pt.clone().addScaledVector(side,-w),R=pt.clone().addScaledVector(side,w);
    verts.push(L.x,L.y,L.z,R.x,R.y,R.z);
    uvs.push(u,0,u,1);
    if(i<segs)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  }
  const bridgeGeo=new T.BufferGeometry();
  bridgeGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  bridgeGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  bridgeGeo.setIndex(idx);
  const bridgeMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock:park.time},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float clock;void main(){
      float edge=smoothstep(0.,.22,vUv.y)*(1.-smoothstep(.78,1.,vUv.y));
      float endFade=smoothstep(0.,.12,vUv.x)*(1.-smoothstep(.88,1.,vUv.x));
      float band=fract(vUv.y*1.2+vUv.x*.35-clock*.08);
      vec3 c1=vec3(1.,.78,.88),c2=vec3(.65,.92,1.),c3=vec3(1.,.94,.66);
      vec3 col=band<.5?mix(c1,c2,band*2.):mix(c2,c3,(band-.5)*2.);
      float flow=.68+.32*sin(vUv.x*26.-clock*2.2);
      gl_FragColor=vec4(col,edge*endFade*flow*.32);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  });
  const bridgeMesh=new T.Mesh(bridgeGeo,bridgeMat);
  bridgeMesh.userData.ownMaterial=true;bridgeMesh.userData.noOcclude=true;g.add(bridgeMesh);

  // 沿虹桥飘浮的 7 块白石云阶
  const stepBatch=new Batch(764);
  for(let i=1;i<=7;i++){
    const u=i/8;
    const pt=p0.clone().lerp(p1,u);pt.y+=Math.sin(u*Math.PI)*3.8-.32;
    stepBatch.tube(pt.x,pt.y,pt.z,1.15,.26,.95,marble,10);
  }
  stepBatch.mesh(g,park.mat,false,false);

  // 摇响星辰风铃召唤的星雨 / 霓虹粒子群
  const rCount=park.quality===1?24:60;
  const rGeo=new T.BufferGeometry(),rPos=new Float32Array(rCount*3),rSeed=new Float32Array(rCount);
  for(let i=0;i<rCount;i++){
    const a=rand()*TAU,rr=1.5+rand()*12;
    rPos[i*3]=Math.cos(a)*rr;rPos[i*3+1]=2+rand()*12;rPos[i*3+2]=Math.sin(a)*rr;
    rSeed[i]=rand()*TAU;
  }
  rGeo.setAttribute('position',new T.BufferAttribute(rPos,3));
  rGeo.setAttribute('aSeed',new T.BufferAttribute(rSeed,1));
  const showerU={value:0};
  const shower=new T.Points(rGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:park.time,shower:showerU,night:park.atmo.night},
    vertexShader:`attribute float aSeed;uniform float clock,shower;varying float vA;varying float vS;void main(){
      vec3 p=position;
      p.y=mod(p.y-clock*(1.6+shower*4.2),14.);
      p.x+=sin(clock*.9+aSeed)*(.4+shower*1.5);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      vA=(.28+.72*shower)*smoothstep(0.,2.,p.y)*(1.-smoothstep(11.,14.,p.y));vS=fract(aSeed);
      gl_PointSize=clamp((42.+shower*34.)/max(1.,-mv.z),2.,18.);}`,
    fragmentShader:`varying float vA;varying float vS;uniform float night;void main(){
      float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
      vec3 c=night>.5?mix(vec3(1.,.94,.70),vec3(.72,.92,1.),vS):mix(vec3(1.,.76,.88),vec3(.68,.96,.92),vS);
      gl_FragColor=vec4(c,pow(1.-d,1.7)*vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  }));
  shower.userData.ownMaterial=true;shower.userData.noOcclude=true;shower.frustumCulled=false;g.add(shower);

  return {group:g,starOrb,astroA,astroB,cloudRing,showerU,showerUntil:-1};
}

// 上升风柱（翠风气旋）：徒步远望仅留贴地微风丝缕（<=2.2m, opacity<=0.06），走近 6m 内或展翼飞行时舒展升腾
export function buildUpdrafts(park,parent,k,halo){
  for(const def of updraftDefs){
    if(def.tile!==k)continue;
    const y=terrain(def.x,def.z,park.total);
    const g=new T.Group();g.position.set(def.x,y,def.z);parent.add(g);
    const b=new Batch(771+Math.round(Math.abs(def.x*7+def.z)));
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      b.ell(Math.cos(a)*1.65,.06,Math.sin(a)*1.65,.32,.12,.26,'#7c8d86',[0,a,0]);
    }
    const ringM=b.mesh(g,park.mat,false,true);if(ringM)ringM.userData.noOcclude=true;
    const windMat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{clock:park.time,uOpacity:{value:.055}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;uniform float clock,uOpacity;void main(){
        float spiral=sin(vUv.x*18.849-vUv.y*12.+clock*4.4)*.5+.5;
        float ribbon=smoothstep(.68,.97,spiral);
        float fade=smoothstep(0.,.18,vUv.y)*(1.-smoothstep(.62,1.,vUv.y));
        vec3 col=mix(vec3(.62,.94,.86),vec3(.92,.98,.84),vUv.y);
        gl_FragColor=vec4(col,ribbon*fade*uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    });
    const cylGeo=new T.CylinderGeometry(1.05,1.45,1.0,18,1,true);
    cylGeo.translate(0,.5,0);
    const cyl=new T.Mesh(cylGeo,windMat);
    cyl.name='UpdraftWind_'+(def.id||'col');
    cyl.scale.y=2.2;
    cyl.userData.ownMaterial=true;cyl.userData.noOcclude=true;g.add(cyl);
    const spr=glowSprite(halo,0x9cf7e0,.10,2.2,0,.75,0,g);
    park.animate((t,dt)=>{
      if(park.indoor){
        cyl.visible=false;spr.visible=false;return;
      }
      cyl.visible=true;spr.visible=true;
      const airborne=!!park.flight?.active;
      const dx=park.x-def.x,dz=park.z-def.z,d2=dx*dx+dz*dz;
      const near=d2>=38.44?0:(d2<=10.24?1:1-smooth(3.2,6.2,Math.sqrt(d2)));
      const windMode=airborne&&park.getFlightMode?.()==='wind';
      const targetH=airborne?13.5:mix(2.2,5.8,near);
      const targetOp=airborne?(windMode?.13:.17):mix(.055,.15,near);
      const targetSprOp=airborne?.24:mix(.09,.24,near);
      const kLerp=park.soft?1:Math.min(1,Math.max(.08,dt*4.5));
      cyl.scale.y=mix(cyl.scale.y,targetH,kLerp);
      windMat.uniforms.uOpacity.value=mix(windMat.uniforms.uOpacity.value,targetOp,kLerp);
      spr.material.opacity=mix(spr.material.opacity,targetSprOp,kLerp);
    });
    park.hit({type:'updraft',def,title:'借翠风气旋扶摇上云端'},def.x,y+1.3,def.z,1.45);
  }
}

// 实体世界传送风铃石碑：轻触直接展开《森时山谷绘卷》传送
export function buildWaystones(park,parent,k,halo){
  const evening=park.light>=3;
  for(const def of waystoneDefs){
    if(def.tile!==k)continue;
    const y=terrain(def.x,def.z,park.total);
    const g=new T.Group();g.position.set(def.x,y,def.z);parent.add(g);
    const b=new Batch(781+Math.round(Math.abs(def.x*9+def.z*3)));
    const lit=new Batch(782);
    b.tube(0,.14,0,.64,.28,.54,'#6d7270',8);
    b.box(0,1.15,0,.46,1.82,.30,'#828a86');
    b.box(0,2.14,0,.64,.16,.44,'#536661');
    // 顶部铜环与悬垂传送风铃
    b.tube(0,2.38,0,.022,.34,.022,'#d9ad54',5);
    lit.ell(0,1.52,.17,.14,.22,.05,'#9ef8e2');
    lit.tube(0,2.54,0,.13,.22,.10,evening?'#ffe694':'#d4fff2',6);
    b.mesh(g,park.mat);
    const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
    if(lm)lm.userData.ownMaterial=true;
    glowSprite(halo,evening?0xffdc84:0x9ef8e4,evening?.54:.34,2.0,0,2.52,0,g);
    if(evening)park.lamp(def.x,y+2.5,def.z,1.5,'#ffda82',.06);
    park.solid(def.x,def.z,.48);
    park.hit({type:'open-map',title:'轻触风铃石碑 · 展开山谷绘卷传送'},def.x,y+1.45,def.z,1.15);
  }
}

export function buildExtraSanctuary(park,parent,def,halo,floorFn){
  if(def.id==='meadow')buildMeadow(park,parent,def,halo,floorFn);
  else if(def.id==='mirror')buildMirror(park,parent,def,halo,floorFn);
  else if(def.id==='grotto')buildGrotto(park,parent,def,halo,floorFn);
  else if(def.id==='cliff')buildCliff(park,parent,def,halo,floorFn);
  else if(def.id==='worldtree')buildWorldTree(park,parent,def,halo,floorFn);
}
