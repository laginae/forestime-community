// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,rgb,tint,tone,buildTree,makeSign,disposeGroup,clearGroup} from './geometry.js';
import {sanctuaryZ,sanctuaryShift,northLandmark,track,terrain,riverS,streamY,clamp,smooth,mix,random} from './atlas.js';
import {haloMap} from './craft.js';
import {extraSanctuaryDefs,updraftDefs,waystoneDefs,cliffRampHeight,buildExtraSanctuary,buildSkyBridge,buildUpdrafts,buildWaystones,REGION_LANDMARK_DEFS,OPEN_WORLD_UPDRAFTS} from './realms.js';

export const DISCOVERY_DWELL_SECONDS=.35;

const discoveryZoneOverrides={
  pavilion:{discoverR:4.8,hintR:8.8,heightTol:4.5},
  observatory:{discoverR:5.8,hintR:7.8,heightTol:4.5},
  waterfall:{discoverR:6.6,hintR:8.8,heightTol:4.5},
  camp:{discoverR:5.4,hintR:8.0,heightTol:4.5},
  bamboo:{discoverR:6.4,hintR:8.6,heightTol:4.5},
  skyisland:{discoverR:8.4,hintR:13.8,heightTol:6.0},
  meadow:{discoverR:12.5,hintR:13.8,heightTol:5.0},
  mirror:{discoverR:9.4,hintR:11.2,heightTol:4.5},
  grotto:{discoverR:9.5,hintR:11.0,heightTol:5.5},
  cliff:{discoverR:8.6,hintR:11.8,heightTol:4.5},
  worldtree:{discoverR:17.0,hintR:24.5,heightTol:6.5},
  skybridge:{discoverR:9.2,hintR:14.6,heightTol:6.0}
};

function attachDiscoveryZone(def){
  const z=discoveryZoneOverrides[def.id];
  return z?{...def,...z}:{...def,discoverR:Math.max(3,def.r-1.2),hintR:def.r+.8,heightTol:def.sky?6.0:4.5};
}

export const sanctuaryDefs=[
  {id:'pavilion',name:'东坡听风茶亭',mood:'治愈',hint:'木屋北侧林径右手边，沿青石阶上坡',
    desc:'飞檐八角木亭立于东坡，凭栏可俯瞰林径、木桥与木屋，石桌上置有一张古琴与青瓷香炉。',
    x:16.8,z:-11.5,r:6.8,deckR:4.2,deckLift:.55,tile:0,
    visit:{x:20.0,z:-4.2,yaw:-.44,pitch:.18},
    altVisits:[{x:16.8,z:-5.4,yaw:0,pitch:.06},{x:16.8,z:-17.2,yaw:Math.PI,pitch:.06},{x:22.4,z:-11.5,yaw:-1.57,pitch:.06}],
    seat:{x:15.1,z:-11.5,yaw:-1.65,pitch:-.05},
    framing:{camDist:4.3,camHeight:.24,camLateral:.55,lookAtOffset:[-.35,1.45,2.4],pitchOffset:.10,releaseDist:4.0}},
  {id:'observatory',name:'西坡观星台',mood:'梦幻',hint:'木屋北侧林径左手边，沿石径登高坡',
    desc:'星盘刻纹圆石台中央立着黄铜日晷浑仪，台边架有天文望远镜，昼观远山，夜望星月。',
    x:-17.5,z:-10.5,r:7.0,deckR:4.8,deckLift:.55,tile:0,
    visit:{x:-16.21,z:-7.82,yaw:-.43,pitch:.08},
    altVisits:[{x:-14.2,z:-9.1,yaw:-1.16,pitch:.06},{x:-14.2,z:-11.9,yaw:-1.98,pitch:.06},{x:-17.5,z:-4.4,yaw:0,pitch:.08}],
    seat:{x:-16.3,z:-11.8,yaw:1.12,pitch:.16},
    framing:{camDist:3.87,camHeight:.65,camLateral:-1.1,lookAtOffset:[.25,.95,1.8],pitchOffset:.06,releaseDist:3.5}},
  {id:'waterfall',name:'溪畔飞瀑水车',mood:'治愈',hint:'沿北段林径东行到飞瀑潭',
    desc:'青石叠瀑从苍苔林岩倾泻入潭，拱桥横卧潭口，木质水车吱呀慢转，晴日可见水雾彩虹。',
    x:21.5,z:-22.2,r:8.2,deckR:0,deckLift:0,tile:0,
    visit:{x:18.6,z:-27.2,yaw:2.52,pitch:.05},
    altVisits:[{x:16.4,z:-17.2,yaw:.78,pitch:.05},{x:17.3,z:-27.4,yaw:2.35,pitch:.04}],
    seat:{x:17.3,z:-27.2,yaw:2.35,pitch:.04},
    framing:{camDist:4.2,camHeight:.32,camLateral:.62,lookAtOffset:[-.45,.85,2.4],pitchOffset:.04,releaseDist:3.8}},
  {id:'camp',name:'松林秘密营地',mood:'治愈',hint:'飞瀑以北的东侧松林空地',
    desc:'暖光帆布帐篷、野餐垫与石圈篝火隐在松林间，挂着暖光灯串，树桩旁倚着一把木吉他。',
    x:16.5,z:-34.5,r:7.4,deckR:0,deckLift:0,tile:0,
    visit:{x:14.4,z:-30.3,yaw:.34,pitch:.03},
    altVisits:[{x:15.6,z:-30.0,yaw:.24,pitch:.03},{x:16.5,z:-29.4,yaw:0,pitch:.03},{x:21.4,z:-34.5,yaw:-1.57,pitch:.04}],
    seat:{x:14.55,z:-33.55,yaw:2.15,pitch:-.06},
    framing:{camDist:4.1,camHeight:.24,camLateral:-.68,lookAtOffset:[.52,.65,2.2],pitchOffset:.01,releaseDist:3.6}},
  {id:'bamboo',name:'幽篁竹径',mood:'治愈',hint:'北段林径右侧翠竹岔路',
    desc:'青翠竹林深处藏着祈愿木牌廊与定时轻叩的山泉惊鹿竹筒，清幽宁静。',
    x:16.5,z:-50.5,r:7.8,deckR:0,deckLift:0,tile:1,
    visit:{x:13.4,z:-50.5,yaw:1.57,pitch:.04},
    altVisits:[{x:13.2,z:-49.2,yaw:1.85,pitch:.04},{x:13.2,z:-51.8,yaw:1.25,pitch:.04}],
    seat:{x:15.1,z:-48.6,yaw:2.62,pitch:-.02},
    framing:{camDist:4.1,camHeight:.08,camLateral:.48,lookAtOffset:[-.3,.50,2.0],pitchOffset:.02,releaseDist:3.5}},
  {id:'skyisland',name:'云端浮岛',mood:'梦幻',hint:'展翼起飞爬升至约 28m 云端',
    desc:'悬浮在云环之间的青石古樱浮岛，岛边垂落云端天瀑，可降落漫步与俯瞰整座山谷。',
    x:-4.5,y:27.5,z:-42.0,r:9.8,deckR:7.8,sky:1,tile:-1,
    visit:{x:-8.6,y:27.5,z:-40.8,yaw:1.02,pitch:.02},
    seat:{x:-4.5,y:27.5,z:-35.5,yaw:Math.PI,pitch:-.32},
    framing:{camDist:4.3,camHeight:.32,camLateral:.65,lookAtOffset:[-.35,.95,2.8],pitchOffset:.02,releaseDist:4.2}},
].map(northLandmark).concat(extraSanctuaryDefs).map(attachDiscoveryZone);
export const allLandmarkDefs=Object.freeze([...sanctuaryDefs,...REGION_LANDMARK_DEFS]);
export {updraftDefs,waystoneDefs,REGION_LANDMARK_DEFS,OPEN_WORLD_UPDRAFTS};

export const wishPhrases=[
  '挂上一枚心愿签：「按自己的节奏，把今天慢慢走好。」',
  '挂上一枚心愿签：「愿这片林子陪我长出更多从容的时刻。」',
  '挂上一枚心愿签：「不急不躁，先做好眼前这一件小事。」',
  '挂上一枚心愿签：「把烦恼留在风里，把专注留在当下。」',
  '挂上一枚心愿签：「愿今晚睡个好觉，明天有新的好风景。」',
  '挂上一枚心愿签：「每一次静下心来，都是一颗小小的种子。」'
];

export const sundialLines=[
  '日晷铜针静静指向此时 · 光阴不催人，只记下你专注的影子。',
  '观星台上微风拂面 · 抬头看看远山和云，思绪也跟着开阔了。',
  '铜环映着天光 · 忙完这一段，记得好好犒劳一下自己。',
  '昼夜交替自有节律 · 休息与专注原是一枚硬币的两面。'
];

export function nearGroundSanctuary(x,z){
  const local=z+sanctuaryShift;
  if(x>=16&&x<=32&&Math.abs(local+92.0)<3.6)return true;
  // 为到达机位与镜头走廊保留干净视野，避免背景松树生在旅人与镜头之间
  if(Math.hypot(x-16.8,local+3.2)<4.4)return true; // 茶亭南入镜走廊
  if(Math.hypot(x-19.6,local+4.4)<4.6)return true; // 茶亭右前方 25° 入镜走廊
  if(Math.hypot(x-21.0,local+2.2)<4.4)return true; // 茶亭远景入镜走廊
  if(Math.hypot(x-15.4,local+28.2)<4.4)return true; // 营地南入镜走廊
  if(Math.hypot(x-15.2,local+16.0)<4.2)return true; // 飞瀑南岸入镜走廊
  if(Math.hypot(x+11.5,z-sanctuaryZ(-8.5,'observatory'))<4.2)return true; // 观星台东侧入镜走廊
  if(Math.hypot(x-31.8,z-sanctuaryZ(-26.8,'meadow'))<5.2)return true; // 风车花海低坡远望走廊
  if(Math.hypot(x-35.0,z-sanctuaryZ(-24,'meadow'))<5.6)return true; // 风车花海南坡相机走廊
  if(Math.hypot(x+27.0,local+29.8)<4.6)return true; // 水镜东岸入镜走廊
  if(Math.hypot(x+26.0,local+84.0)<5.2)return true; // 秘窟洞口前空地
  if(Math.hypot(x+32.0,local+95.5)<6.0)return true; // 世界树南望全景空地
  if(x>=-62&&x<=-36&&local>=-108&&local<=-80)return true; // 世界树西南远景无遮挡视野走廊
  if(x>=-38&&x<=-13&&local>=-150&&local<=-118)return true; // 世界树东北全景视野走廊（避开秘窟岩背与个人林带）
  for(const u of updraftDefs)if((x-u.x)**2+(z-u.z)**2<10.5)return true;
  for(const w of waystoneDefs)if((x-w.x)**2+(z-w.z)**2<4.2)return true;
  for(const d of sanctuaryDefs){
    if(d.sky)continue;
    if((x-d.x)**2+(z-d.z)**2<(d.r+2.2)**2)return true;
    const s=-z,tx=track(s);
    if(Math.abs(z-d.z)<2.15){
      const lo=Math.min(tx,d.x),hi=Math.max(tx,d.x);
      if(x>=lo&&x<=hi)return true;
    }
  }
  return false;
}

// 供地表网格(biome.js)与脚底高度共用的平滑地貌整形：消除花海/水镜硬台壁与秘窟草坡穿洞，不改动主径/木屋/溪流/湖泊。
export function sanctuaryGroundY(x,z,total){
  const natural=terrain(x,z,total);
  let y=natural;
  const local=z+sanctuaryShift;
  // 1. 风车花海原野：低缓花坡自然过渡
  {
    const d=Math.hypot(x-37.5,z-sanctuaryZ(-38,'meadow'));
    if(d<15.2){
      const lvl=terrain(37.5,sanctuaryZ(-38.0, 'meadow'),total)+.22;
      y=mix(y,lvl,1-smooth(7.4,15.2,d));
    }
  }
  // 2. 绯樱水镜花廊：水池嵌入草坡，池沿温和收边
  {
    const d=Math.hypot(x+38.5,local+29.8);
    if(d<14.5){
      const lvl=terrain(-38.5,sanctuaryZ(-29.8),total)+.08;
      y=mix(y,lvl,1-smooth(7.6,14.5,d));
    }
  }
  // 3. 星萤水晶秘窟：削平洞口东侧草坡，确保洞口畅通不穿模
  {
    const segX=clamp(x,-37.0,-23.5);
    const d=Math.hypot(x-segX,local+84.0);
    if(d<12.5){
      const lvl=terrain(-37.0,sanctuaryZ(-84.0),total)+.32;
      y=mix(y,lvl,1-smooth(8.3,12.5,d));
    }
  }
  // 4. 千年世界树圣殿：缓丘与圣坛平缓衔接 + 东北远望草坪平缓收坡，确保首镜视线畅通无遮挡
  {
    const d=Math.hypot(x+38.0,local+112.0);
    if(d<17.0){
      const lvl=terrain(-38.0,sanctuaryZ(-112.0),total)+.85;
      y=mix(y,lvl,1-smooth(9.38,17.0,d));
    }
    const dNe=Math.hypot(x+24.5,local+132.0);
    if(dNe<14.0){
      const k=1-smooth(6.0,14.0,dNe);
      y=mix(y,Math.min(y,2.25),k);
    }
  }
  // 5. 松林秘密营地：帐篷与篝火落在同一块平坦林间空地（扩宽平坡覆盖落点，消除地形高差）
  {
    const d=Math.hypot(x-16.5,local+34.5);
    if(d<10.4){
      const lvl=terrain(16.5,sanctuaryZ(-34.5),total);
      y=mix(y,lvl,1-smooth(5.6,10.4,d));
    }
  }
  // 北谷新水潭与原木桥下的溪水独立。视觉与足底共享盆地、浅岸及两端高程。
  const pool=Math.hypot(x-21.5,local+22.2);
  if(pool<9){
    const water=streamY+.02;
    const edge=mix(water-.64,water+.22,smooth(3.4,5.0,pool));
    y=mix(edge,y,smooth(5.25,9,pool));
  }
  // 观瀑椅与两侧落脚处留出小片平台，坡面在桥头和潭岸前收回。
  if(pool>5.25&&pool<10.5){
    const seat=Math.hypot(x-17.3,local+27.2);
    if(seat<3.85)y=mix(y,waterfallBenchY(total),(1-smooth(.91,3.85,seat))*smooth(5.25,6.12,pool));
  }
  const bamboo=Math.hypot(x-16.5,local+50.5);
  if(bamboo<9)y=mix(terrain(16.5,sanctuaryZ(-50.5),total),y,smooth(4.7,9,bamboo));
  // 林径两侧真实工作树的最外行距中心 9.8 米。地标裙坡在树根之外再开始过渡。
  return y===natural?natural:mix(natural,y,smooth(9.9,11.8,Math.abs(x-track(-z))));
}

function waterfallBenchY(total){
  return mix(streamY+.24,terrain(17.3,sanctuaryZ(-27.2),total),.285);
}
// 两个桥头、桥拱、桥板与脚下高度同时使用这一条剖面。
const fallsZ=sanctuaryZ(-22.2);
function bridgeY(dz,total){
  const d=Math.abs(dz);
  if(d<2.3)return streamY+.38+.52*Math.cos(d*Math.PI/4.6);
  const end=sanctuaryGroundY(17.25,fallsZ+Math.sign(dz)*3.8,total);
  return mix(streamY+.38,end,clamp((d-2.3)/1.5,0,1));
}
// 限制在台基、扶手和实岩之外，防止从侧面一步登上高台。入口只留在合适的踏面上。
export function blockedLedge(x,z){
  if(z> -124||z< -224||Math.abs(x)>48)return false;
  if(Math.abs(z-fallsZ)<3.61&&Math.abs(x-17.25)>.56&&Math.abs(x-17.25)<.95)return true;
  const dz=Math.abs(z-sanctuaryZ(-92));
  if(dz<11&&x>17){
    if(x>=17.7&&x<30.55&&dz<=1.36)return false;
    if(x>=17.7&&x<30.55&&dz<2.05)return true;
    const r=Math.hypot(x-37,dz);
    if(r>7.04&&r<9.84)return true;
  }
  const px=x-16.8,pz=z-sanctuaryZ(-11.5);
  if(Math.abs(px)<6&&Math.abs(pz)<6){
    if(px< -4.15&&Math.abs(pz)>=1.02&&Math.abs(pz)<1.32||
       pz>4.15&&Math.abs(px)>=1.02&&Math.abs(px)<1.32)return true;
    const r=Math.hypot(px,pz);
    if(r>3.82&&r<4.58&&!(px<0&&Math.abs(pz)<1.02||pz>0&&Math.abs(px)<1.02))return true;
  }
  const ox=x+17.5,oz=z-sanctuaryZ(-10.5,'observatory');
  if(Math.abs(ox)<7.04&&Math.abs(oz)<5.4){
    const r=Math.hypot(ox,oz);
    if(ox>4.45&&Math.abs(oz)<1.02)return false;
    if(r>4.53&&r<5.29||ox>4.55&&Math.abs(oz)<1.39)return true;
  }
  return false;
}
export function walkableOverride(x,z,total){
  if(Math.abs(x-17.25)<=.56&&Math.abs(z-fallsZ)<=3.80001)
    return {walkable:true,y:bridgeY(z-fallsZ,total),wood:false,surface:'waterfall-bridge'};
  // 2. 绯樱水镜东岸入池步石与水心月门台（严格贴合实体石台与 10 枚青玉步石顶面轮廓）
  {
    const cx=-38.5,cz=sanctuaryZ(-29.8),dx=x-cx,dz=z-cz;
    const baseY=terrain(cx,cz,total)+.08;
    if(Math.hypot(dx,dz)<=2.08)return {walkable:true,y:baseY+.12,wood:false,surface:'mirror-island'};
    if(dx>=6.86&&dx<=7.92&&Math.abs(dz)<=.74)return {walkable:true,y:baseY+.12,wood:false,surface:'mirror-landing'};
    if(dx>=1.7&&dx<=7.4&&dz>=-.5&&dz<=1.7){
      for(let i=0;i<10;i++){
        const u=(i+.5)/10,sx=mix(7.2,2.0,u),sz=Math.sin(u*Math.PI)*1.15;
        if(Math.hypot(dx-sx,dz-sz)<=.44)return {walkable:true,y:baseY+.14,wood:false,surface:'mirror-stones'};
      }
    }
  }
  // 3. 东坡茶亭西侧与南侧石阶
  {
    const cx=16.8,cz=sanctuaryZ(-11.5),topY=terrain(cx,cz,total)+.55+.10;
    if(x>=cx-5.95&&x<=cx-4.10&&Math.abs(z-cz)<=1.10){
      const footY=sanctuaryGroundY(cx-5.95,cz,total);
      const u=clamp((x-(cx-5.95))/1.85,0,1);
      return {walkable:true,y:mix(footY,topY,u),wood:false,surface:'pavilion-west-stairs'};
    }
    if(z>=cz+4.10&&z<=cz+5.95&&Math.abs(x-cx)<=1.10){
      const footY=sanctuaryGroundY(cx,cz+5.95,total);
      const u=clamp(((cz+5.95)-z)/1.85,0,1);
      return {walkable:true,y:mix(footY,topY,u),wood:false,surface:'pavilion-south-stairs'};
    }
  }
  // 4. 西坡观星台东侧落地石阶
  {
    const cx=-17.5,cz=sanctuaryZ(-10.5,'observatory'),topY=terrain(cx,cz,total)+.55+.1;
    if(x>=cx+4.70&&x<=cx+7.05&&Math.abs(z-cz)<=1.10){
      const footY=sanctuaryGroundY(cx+7.05,cz,total);
      const u=clamp(((cx+7.05)-x)/2.35,0,1);
      return {walkable:true,y:mix(footY,topY,u),wood:false,surface:'observatory-stairs'};
    }
  }
  // 5. 天门绝壁云梯栈道
  const ramp=cliffRampHeight(x,z,total);
  if(ramp!==null)return {walkable:true,y:ramp,wood:true,surface:'cliff-ramp'};
  return null;
}

export function isBlockedSanctuaryWater(x,z){
  // 绯樱水镜水面禁行（步石与中心月岛由 walkableOverride 放行）
  if(Math.hypot(x-21.5,z-sanctuaryZ(-22.2))<4.55)return true;
  const dMirror=Math.hypot(x+38.5,z-sanctuaryZ(-29.8));
  if(dMirror<6.95&&dMirror>2.08)return true;
  return false;
}

export function sanctuaryFloorY(x,z,total){
  const over=walkableOverride(x,z,total);
  if(over)return over.y;
  const y=sanctuaryGroundY(x,z,total);
  if(z> -124||z< -243)return y;
  // 实体台基以外直接落在坡地。外沿护栏单独参与碰撞，不能在空气中沿隐形裙坡行走。
  for(const d of sanctuaryDefs){
    if(d.sky||!d.deckR||Math.abs(z-d.z)>d.deckR+.4)continue;
    const dist=Math.hypot(x-d.x,z-d.z);
    if(d.id==='meadow')continue;
    if(d.id==='mirror'){
      if(dist>=6.95&&dist<=7.75)return terrain(d.x,d.z,total)+.2;
    }else if(d.id==='grotto'){
      if(dist<=7.75)return terrain(d.x,d.z,total)+d.deckLift+.067;
    }else if(d.id==='worldtree'){
      // 石坛是十八边形，取所在扇区到外边的法向距离，避免圆形判定伸出边沿。
      const half=Math.PI/18;
      const offset=(Math.atan2(x-d.x,z-d.z)+Math.PI)%(half*2)-half;
      const extent=dist*Math.cos(offset)/Math.cos(half);
      if(extent<=9.2)return terrain(d.x,d.z,total)+d.deckLift+(extent<=7.2?.14:.11);
    }else if(dist<=d.deckR+.04){
      return terrain(d.x,d.z,total)+d.deckLift+(d.id==='pavilion'&&dist<3.18?.125:.10);
    }
  }
  return y;
}

function glowSprite(halo,color,opacity,scale,x,y,z,parent){
  const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));
  s.userData.ownMaterial=s.userData.shared=s.userData.noOcclude=true;
  s.position.set(x,y,z);s.scale.set(scale,scale,1);
  parent.add(s);return s;
}

function steppingTrail(park,b,x0,z0,x1,z1,seed){
  const rand=random(seed);
  const dist=Math.hypot(x1-x0,z1-z0);
  const steps=Math.max(4,Math.floor(dist/1.05));
  const snow=park.season===4;
  for(let i=1;i<steps;i++){
    const u=i/steps;
    const x=mix(x0,x1,u)+(rand()-.5)*.28;
    const z=mix(z0,z1,u)+Math.sin(u*Math.PI)*.45+(rand()-.5)*.22;
    const y=sanctuaryFloorY(x,z,park.total);
    const c=tint(snow?'#9baab4':'#7e7468',snow?'#e8f1f8':'#cbbca0',rand()*.65);
    b.ell(x,y+.025,z,.38+rand()*.14,.07,.31+rand()*.11,c,[0,rand()*TAU,0]);
  }
}

// 茶亭岔路与重合的日期牌共用立柱。上方指路牌常驻，日期层按回看日期独立开关。
const teaPostS=-sanctuaryZ(-11.7);
export const atTeaPost=s=>Math.abs(s-teaPostS)<.001;
export const dayPostX=s=>track(s)+(atTeaPost(s)?2.24:2.70);

function branchPost(park,parent,x,z,lines,action){
  const y=sanctuaryGroundY(x,z,park.total);
  const joint=action.place==='pavilion'&&park.map?.chunks.get(3)?.signs.some(sign=>atTeaPost(sign.s));
  const yaw=joint?-.26:x<track(-z)?.48:-.48;
  const center=joint?2.32:1.34;
  const b=new Batch(219+Math.round(Math.abs(x*13+z*7)));
  b.box(x,y+center*.5,z,.138,center+.15,.151,'#6b452d',[0,yaw,0]);
  b.tube(x,y+.11,z,.15,.33,.115,'#524636',7);
  b.box(x,y+center,z,1.56,.46,.13,'#4e3426',[0,yaw,0]);
  b.box(x,y+center+.27,z,1.66,.08,.22,park.season===4?'#e2f2fa':'#5d3d29',[0,yaw,0]);
  if(joint){
    b.box(x,y+center-.27,z,1.60,.058,.19,'#ad8454',[0,yaw,0]);
    b.tube(x,y+center+.37,z,.095,.15,.07,'#cd9951',7);
  }
  b.mesh(parent,park.mat);
  makeSign(parent,lines,[x+.09*Math.sin(yaw),y+center,z+.09*Math.cos(yaw)],yaw,1.5,true);
  park.hit(action,x,y+center,z,.88);
  park.solid(x,z,.32);
}

// 1. 东坡听风茶亭（曲面飞檐挑角 + 檐角风铃灯 + 石桌香炉与古琴）
function buildPavilion(park,parent,def,halo){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const winter=park.season===4,evening=park.light>=3,autumn=park.season===3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(601),lit=new Batch(602);
  // 石筑底座深嵌入山坡，西/南两面青石台阶严格贴合实际地面高度
  b.tube(0,-1.22,0,4.42,2.44,4.20,'#6a675f',8);
  b.tube(0,.02,0,4.30,.16,4.26,'#aca18d',8);
  b.tube(0,.10,0,3.25,.05,3.25,'#c2b69f',8);
  // 楼梯与八边台基的交接处补两块门槛石，盖住斜边留下的三角缝。
  b.box(-4.02,-.15,0,.62,.48,2.24,'#a99e89');
  b.box(0,-.15,4.02,2.24,.48,.62,'#a99e89');
  const westFoot=sanctuaryGroundY(cx-5.95,cz,park.total)-baseY;
  const westDrop=Math.max(.35,.08-westFoot);
  const wSteps=clamp(Math.ceil(westDrop/.22),3,8);
  for(let i=0;i<wSteps;i++){
    const u=(i+.5)/wSteps,sx=-4.18-u*1.74,top=mix(.06,westFoot,u),h=Math.max(.26,top-westFoot+.65);
    b.box(sx,top-h*.5,0,1.74/wSteps+.08,h,2.24,i%2?'#a29682':'#8c8273');
  }
  const southFoot=sanctuaryGroundY(cx,cz+5.95,park.total)-baseY;
  const southDrop=Math.max(.35,.08-southFoot);
  const sSteps=clamp(Math.ceil(southDrop/.22),3,8);
  for(let i=0;i<sSteps;i++){
    const u=(i+.5)/sSteps,sz=4.18+u*1.74,top=mix(.06,southFoot,u),h=Math.max(.26,top-southFoot+.65);
    b.box(0,top-h*.5,sz,2.24,h,1.74/sSteps+.08,i%2?'#a29682':'#8c8273');
  }
  const red='#923d2d',wood='#6a432d',roofC=winter?'#e4f1f9':'#31464d',roofDark=winter?'#c5dce8':'#24353c',trim='#d6a759',ink='#2e3839';
  const rPillar=3.36,hPillar=3.26;
  for(let i=0;i<8;i++){
    const a=i*TAU/8+Math.PI/8,a2=(i+1)*TAU/8+Math.PI/8;
    const px=Math.cos(a)*rPillar,pz=Math.sin(a)*rPillar;
    const nx=Math.cos(a2)*rPillar,nz=Math.sin(a2)*rPillar;
    b.tube(px,hPillar*.5,pz,.13,hPillar,.11,red,8);
    b.tube(px,.12,pz,.21,.22,.19,'#7e796e',8);
    b.beam([px,hPillar-.08,pz],[nx,hPillar-.08,nz],.16,.16,wood);
    // 檐下镂空斜撑雀替
    const mx=(px+nx)*.5,mz=(pz+nz)*.5;
    b.beam([px,hPillar-.52,pz],[mix(px,mx,.42),hPillar-.10,mix(pz,mz,.42)],.08,.08,trim);
    b.beam([nx,hPillar-.52,nz],[mix(nx,mx,.42),hPillar-.10,mix(nz,mz,.42)],.08,.08,trim);
    if(i!==3&&i!==1){
      b.beam([px,.86,pz],[nx,.86,nz],.10,.11,red);
      b.beam([px,.44,pz],[nx,.44,nz],.07,.08,wood);
      b.box(mx,.44,mz,.08,.82,.08,red);
      park.solid(cx+px,cz+pz,.28);
    }
    // 曲面挑角飞檐：三段微凹瓦坡 + 上翘翼尖
    const pt=(r,y,ang)=>[Math.cos(ang)*r,hPillar+y,Math.sin(ang)*r];
    const outerR=5.22,midR=3.55,inR=1.78,topR=.14;
    const p1a=pt(outerR,.46,a),p1b=pt(outerR,.46,a2);
    const p2a=pt(midR,.54,a),p2b=pt(midR,.54,a2);
    const p3a=pt(inR,1.42,a),p3b=pt(inR,1.42,a2);
    const tipA=pt(topR,2.85,a),tipB=pt(topR,2.85,a2);
    b.quad(p1a,p1b,p2b,p2a,tone(roofC,i%2?.95:1.03));
    b.quad(p2a,p2b,p3b,p3a,tone(roofDark,i%2?.96:1.05));
    b.quad(p3a,p3b,tipB,tipA,tone(roofC,i%2?1.02:.94));
    // 飞檐金脊与翘角宝珠
    b.beam(p3a,p2a,.10,.11,trim);
    b.beam(p2a,p1a,.09,.10,trim);
    b.ell(p1a[0],p1a[1]+.09,p1a[2],.10,.10,.10,trim);
    // 隔角垂挂 4 枚精巧檐角暖灯风铃
    if(i%2===0){
      const lx=Math.cos(a)*4.95,lz=Math.sin(a)*4.95,ly=hPillar+.38;
      b.tube(lx,ly-.20,lz,.012,.38,.012,ink,4);
      lit.tube(lx,ly-.48,lz,.11,.19,.09,evening?'#ffdf8a':'#f7e6bf',6);
      if(evening)glowSprite(halo,0xffca6b,.34,1.3,lx,ly-.48,lz,g);
    }
  }
  b.tube(0,hPillar+2.84,0,.28,.16,.18,trim,8);
  b.ell(0,hPillar+3.12,0,.20,.28,.20,trim);
  // 石桌、青瓷茶具、青瓷香炉与七弦古琴
  b.tube(0,.36,0,.38,.72,.30,'#7c7a72',8);
  b.tube(0,.74,0,1.12,.12,1.12,'#aba497',12);
  b.tube(.44,.89,.16,.11,.19,.08,'#6a9d8e',8);
  b.tube(.24,.84,.36,.05,.08,.04,'#e8efe7',6);
  b.tube(.36,.86,-.28,.095,.14,.11,'#5e9183',8); // 香炉
  b.box(-.22,.84,0,.34,.065,1.28,'#4f2c1e',[0,.18,0]);
  b.box(-.22,.88,0,.24,.012,1.16,'#d8b36c',[0,.18,0]);
  // 亭外台阶两旁青苔景石与花丛
  for(const sz of [-1.75,1.75]){
    b.ell(-4.55,-.35,sz,.65,.42,.58,'#6d6a62',[0,sz,0]);
    if(!winter)b.ell(-4.2,-.05,sz*1.12,.45,.36,.44,autumn?'#d98d36':'#f8a9be',undefined,.035);
  }
  // 亭心主暖灯
  b.tube(0,hPillar-.28,0,.02,.65,.02,ink,5);
  lit.tube(0,hPillar-.74,0,.22,.36,.19,evening?'#ffdf87':'#fff0c9',6);
  if(evening)glowSprite(halo,0xffcb72,.58,3.0,0,hPillar-.74,0,g);
  park.lamp(cx,baseY+hPillar-.74,cz,2.2,'#ffc76e',.06);
  // 香炉细丝轻烟 + 青瓷茶壶袅袅茶汽
  if(!park.soft){
    const wisps=[],teaWisps=[];
    for(let j=0;j<4;j++)wisps.push(glowSprite(halo,0xf4f7f2,.15,.22,.36,.98,-.28,g));
    for(let j=0;j<3;j++)teaWisps.push(glowSprite(halo,0xfff7e2,.16,.24,.44,1.02,.16,g));
    park.animate(t=>{
      for(let j=0;j<wisps.length;j++){
        const f=(t*.34+j*.25)%1;
        wisps[j].position.set(.36+.09*Math.sin(f*7+t),.96+f*.92,-.28+.06*Math.cos(f*6));
        wisps[j].scale.setScalar(.16+f*.32);
        wisps[j].material.opacity=.18*Math.sin(f*Math.PI);
      }
      for(let j=0;j<teaWisps.length;j++){
        const f=(t*.42+j/3)%1;
        teaWisps[j].position.set(.44+.06*Math.sin(f*6+t),.98+f*.68,.16+.05*Math.cos(f*5));
        teaWisps[j].scale.setScalar(.14+f*.26);
        teaWisps[j].material.opacity=.20*Math.sin(f*Math.PI);
      }
    });
  }
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;
  park.solid(cx,cz,1.18);
  park.hit({type:'guqin',title:'轻抚亭中古琴',point:{x:cx,y:baseY+1.0,z:cz}},cx-.22,baseY+.92,cz,.95);
  park.hit({type:'seat-place',place:'pavilion',title:'在茶亭凭栏远眺'},cx-2.1,baseY+.9,cz-1.8,1.25);
  const pathB=new Batch(603);
  steppingTrail(park,pathB,track(-sanctuaryZ(-11.5))+1.9,sanctuaryZ(-11.5),cx-4.5,cz,604);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,dayPostX(teaPostS),-teaPostS,['东坡茶亭 ↗'],{type:'visit-place',place:'pavilion',title:'前往东坡听风茶亭'});
}

// 手绘程序化星盘地面贴图（金色星轨、十二方位刻线与北斗/猎户星座连线）
function starChartTexture(winter,night){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),cx=256,cy=256;
  const bg=ctx.createRadialGradient(cx,cy,18,cx,cy,256);
  bg.addColorStop(0,winter?'#7c8d9e':'#6d747d');
  bg.addColorStop(.62,winter?'#8da0b2':'#7a8086');
  bg.addColorStop(1,winter?'#9eb2c2':'#8a8e91');
  ctx.fillStyle=bg;ctx.fillRect(0,0,512,512);
  ctx.strokeStyle=night?'rgba(255,224,146,0.72)':'rgba(232,202,130,0.65)';
  for(const [r,w] of [[236,3.5],[218,1.5],[172,2.4],[116,1.6],[58,2.2]]){
    ctx.lineWidth=w;ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    ctx.lineWidth=i%3===0?2.6:1.2;
    ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*58,cy+Math.sin(a)*58);
    ctx.lineTo(cx+Math.cos(a)*236,cy+Math.sin(a)*236);ctx.stroke();
  }
  // 两组精致星座连线与金星点
  const constellations=[
    [[-140,-90],[-102,-74],[-68,-88],[-34,-62],[-18,-18],[24,-10],[22,-54]],
    [[86,78],[124,62],[152,96],[112,126],[142,158]]
  ];
  ctx.strokeStyle=night?'rgba(170,220,255,0.62)':'rgba(245,224,166,0.52)';
  ctx.lineWidth=1.6;
  for(const chain of constellations){
    ctx.beginPath();
    chain.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(cx+x,cy+y);else ctx.lineTo(cx+x,cy+y);});
    ctx.stroke();
    ctx.fillStyle='#fff3c4';
    for(const [x,y] of chain){ctx.beginPath();ctx.arc(cx+x,cy+y,4.2,0,TAU);ctx.fill();}
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// 2. 西坡观星台与日晷石阵（星盘刻纹圆石台 + 旋转星轨光环 + 望远镜）
function buildObservatory(park,parent,def,halo){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total)+def.deckLift;
  const night=park.light===4,evening=park.light>=3,winter=park.season===4;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(611),lit=new Batch(612);
  b.tube(0,-1.25,0,5.08,2.5,4.88,'#65696f',16);
  b.tube(0,.03,0,4.86,.14,4.86,winter?'#b8c6d0':'#91969a',16);
  // 石阶从真实台面逐级下探至地面，下方实心砌筑不悬空、不穿身
  const obsFoot=sanctuaryGroundY(cx+7.05,cz,park.total)-baseY;
  const obsDrop=Math.max(.42,.10-obsFoot);
  const obsSteps=clamp(Math.ceil(obsDrop/.16),3,16);
  for(let i=0;i<obsSteps;i++){
    const u=(i+.5)/obsSteps,sx=4.70+u*2.35,top=mix(.10,obsFoot,u),h=Math.max(.26,top-obsFoot+.75);
    b.box(sx,top-h*.5,0,2.35/obsSteps+.02,h,2.28,i%2?'#989b99':'#84888a');
  }
  // 矮石栏弧段（留出东侧石阶入口）
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    if(Math.cos(a)>.82)continue;
    b.box(Math.cos(a)*4.62,.36,Math.sin(a)*4.62,.42,.56,.78,'#787c82',[0,-a,0]);
  }
  // 四个方位石柱与暖火盆（注册真实动态点光源）
  for(let i=0;i<4;i++){
    const a=i*TAU/4+Math.PI/4;
    const px=Math.cos(a)*4.25,pz=Math.sin(a)*4.25;
    b.tube(px,.68,pz,.26,1.36,.22,'#707479',6);
    b.tube(px,1.42,pz,.34,.14,.28,'#8c9094',6);
    if(evening){
      lit.ell(px,1.56,pz,.16,.22,.16,'#ffca6c');
      glowSprite(halo,0xffb85c,.50,2.2,px,1.62,pz,g);
      park.lamp(cx+px,baseY+1.65,cz+pz,1.45,'#ffae54',.12);
    }
    park.solid(cx+px,cz+pz,.42);
  }
  for(let i=-2;i<=2;i++){
    const a=i*.32+Math.PI*.72;
    b.box(Math.cos(a)*3.55,.42,Math.sin(a)*3.55,.88,.14,.48,'#9d9c97',[0,-a+Math.PI*.5,0]);
    b.box(Math.cos(a)*3.55,.20,Math.sin(a)*3.55,.52,.36,.32,'#6e7276',[0,-a+Math.PI*.5,0]);
  }
  const brass='#dba94e',darkBrass='#8f6829';
  b.tube(0,.52,0,.56,1.04,.44,'#787b80',10);
  b.tube(0,1.08,0,.78,.12,.76,'#b3ab97',12);
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  // 铺设星盘刻纹圆石阵贴图
  const chartGeo=new T.CircleGeometry(4.52,36);chartGeo.rotateX(-Math.PI/2);
  const chartMat=new T.MeshLambertMaterial({map:starChartTexture(winter,night)});
  const chart=new T.Mesh(chartGeo,chartMat);
  chart.position.y=.125;chart.receiveShadow=true;chart.userData.ownMaterial=true;g.add(chart);

  // 中央黄铜日晷浑仪 + 夜晚浮现的旋转淡蓝星轨光环
  const armillary=new T.Group();armillary.position.set(0,1.90,0);g.add(armillary);
  const ringMat=new T.MeshLambertMaterial({color:brass,side:T.DoubleSide});
  const r1=new T.Mesh(new T.TorusGeometry(.72,.042,8,32),ringMat);r1.userData.ownMaterial=true;armillary.add(r1);
  const r2=new T.Mesh(new T.TorusGeometry(.58,.034,8,28),ringMat);r2.rotation.x=Math.PI*.35;r2.rotation.y=.5;armillary.add(r2);
  const r3=new T.Mesh(new T.TorusGeometry(.44,.026,6,24),ringMat);r3.rotation.y=Math.PI*.5;r3.rotation.x=.42;armillary.add(r3);
  const needle=new T.Mesh(new T.CylinderGeometry(.016,.024,1.65,6),new T.MeshLambertMaterial({color:darkBrass}));
  needle.userData.ownMaterial=true;needle.rotation.z=.58;armillary.add(needle);
  let astroRing=null;
  if(evening){
    const aMat=new T.MeshBasicMaterial({color:night?'#8ed2ff':'#ffe09e',transparent:true,opacity:night?.42:.25,blending:T.AdditiveBlending,depthWrite:false});
    astroRing=new T.Mesh(new T.TorusGeometry(1.18,.018,6,48),aMat);
    astroRing.rotation.x=Math.PI*.38;astroRing.userData.ownMaterial=true;armillary.add(astroRing);
    glowSprite(halo,night?0x8dc8ff:0xffd890,.40,2.8,0,1.90,0,g);
  }
  park.animate((t,dt)=>{
    if(!park.soft){
      armillary.rotation.y+=dt*.14;
      r2.rotation.z+=dt*.22;
      if(astroRing)astroRing.rotation.z-=dt*.36;
    }
  });
  const scope=new T.Group();scope.position.set(2.25,0,-2.35);scope.rotation.y=-.52;scope.name='ObservatoryTelescope';g.add(scope);
  const sb=new Batch(613);
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    sb.beam([0,1.18,0],[Math.cos(a)*.52,.04,Math.sin(a)*.52],.045,.045,'#5e3e29');
  }
  sb.tube(0,1.31,0,.052,.28,.048,darkBrass,8);
  sb.mesh(scope,park.mat);
  // 主镜筒、物镜遮光罩与目镜统一装入同轴旋转子组，确保精确同心且物镜斜指外空、目镜朝向观测台
  const tubeGrp=new T.Group();tubeGrp.name='ObservatoryTelescopeTube';
  tubeGrp.position.set(0,1.44,0);tubeGrp.rotation.x=-1.22;scope.add(tubeGrp);
  const tb=new Batch(616);
  tb.tube(0,0,0,.09,1.25,.135,brass,10);
  tb.tube(0,.64,0,.148,.18,.152,darkBrass,10);
  tb.tube(0,-.58,0,.092,.05,.092,darkBrass,10);
  tb.tube(0,-.67,0,.055,.16,.062,'#2f353b',8);
  tb.mesh(tubeGrp,park.mat);
  park.solid(cx,cz,.95);
  park.hit({type:'sundial',title:'查看日晷时辰'},cx,baseY+1.65,cz,1.15);
  park.hit({type:'telescope',title:'透过望远镜观星望山',point:{x:cx+2.25,y:baseY+1.52,z:cz-2.35}},cx+2.25,baseY+1.35,cz-2.35,1.05);
  park.hit({type:'seat-place',place:'observatory',title:'在观星台小憩'},cx-2.4,baseY+.65,cz+2.2,1.25);
  const pathB=new Batch(614);
  steppingTrail(park,pathB,track(-sanctuaryZ(-10.5,'observatory'))-1.9,sanctuaryZ(-10.5,'observatory'),cx+5.1,cz,615);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-9.9,'observatory'))-2.45,sanctuaryZ(-9.9,'observatory'),['↖ 西坡观星台'],{type:'visit-place',place:'observatory',title:'前往西坡观星台'});
}

// 3. 溪畔飞瀑与水车（苍苔叠岩 + 垂蕨鸢尾 + 青石小拱桥 + 水车飞珠 + 晴日水雾彩虹）
function buildWaterfall(park,parent,def,halo){
  const cx=def.x,cz=def.z,poolY=streamY+.02;
  const winter=park.season===4,night=park.light===4,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,poolY,cz);parent.add(g);
  const b=new Batch(621),lit=new Batch(625);
  const rockA=winter?'#6d7b85':'#575c55',rockB=winter?'#a9bcc8':'#848478';
  const cliffCoords=[
    [4.6,2.8,-2.1,2.6,3.8,2.9],[4.6,2.8,2.3,2.5,3.6,2.8],[4.8,5.5,-2.5,2.7,3.4,2.8],
    [4.7,5.2,2.6,2.6,3.2,2.9],[3.2,1.5,-3.7,2.1,2.1,2.3],[2.9,1.4,3.6,2.1,1.9,2.4],
    [5.8,6.6,.1,3.2,2.6,4.6],[3.9,5.7,.0,1.4,1.2,1.6]
  ];
  for(const [rx,ry,rz,rw,rh,rd] of cliffCoords){
    b.ell(rx,ry,rz,rw,rh,rd,tint(rockA,rockB,b.rand()*.65),[b.rand()*.2,b.rand()*TAU,.1]);
    if(winter)b.ell(rx-.2,ry+rh*.56,rz,rw*.86,rh*.32,rd*.86,'#eaf5fc');
    else b.ell(rx-.15,ry+rh*.55,rz,rw*.76,rh*.22,rd*.76,'#4d7e4a'); // 青苔帽
  }
  // 岩壁垂挂蕨叶（严格扎根于水幕两侧实岩面 z<-1.95 与 z>2.25，零悬空浮片）与水边紫色鸢尾（避开青石拱桥）
  const hitsBridge=(px,pz,padX=0,padZ=0)=>Math.abs(px+4.25)<1.38+padX&&Math.abs(pz)<4.25+padZ;
  if(!winter){
    const fernSpots=[
      [2.85,1.8,-2.15],[3.05,2.7,-2.45],[2.95,3.5,-2.90],[2.75,1.6,-3.35],[3.15,2.4,-3.85],[2.90,3.2,-1.98],
      [2.85,1.7,2.30],[3.05,2.6,2.65],[2.90,3.4,3.05],[2.65,1.5,3.55],[3.00,2.3,3.95],[3.10,3.8,2.28]
    ];
    for(const [fx,fy,fz] of fernSpots){
      for(let f=0;f<3;f++){
        const spread=(f-1)*.26;
        const tipX=fx-.62-b.rand()*.24,tipY=fy-.42-f*.12,tipZ=fz+spread;
        const midX=fx-.30,midY=fy-.08,midZ=fz+spread*.55;
        const c=tint('#377242','#7fb156',b.rand());
        b.tri([fx+.18,fy+.06,fz],[midX,midY,midZ-.14],[tipX,tipY,tipZ],c,.042);
        b.tri([fx+.18,fy+.06,fz],[tipX,tipY,tipZ],[midX,midY,midZ+.14],tone(c,.84),.042);
      }
    }
    const irisAngles=[1.72,1.88,2.04,2.20,2.36,3.90,4.06,4.22,4.38,4.54];
    for(let i=0;i<irisAngles.length;i++){
      const a=irisAngles[i],rad=4.45+b.rand()*.65;
      const ix=Math.cos(a)*rad,iz=Math.sin(a)*rad;
      if(hitsBridge(ix,iz,.25,.25)||Math.hypot(ix+4.2,iz+5.0)<1.45)continue;
      const iy=Math.max(-.04,sanctuaryGroundY(cx+ix,cz+iz,park.total)-poolY-.04);
      for(let k=-1;k<=1;k++)b.tri([ix,iy,iz],[ix+k*.12,iy+.58,iz+.08],[ix+k*.22,iy+.92,iz-.05],'#47824c',.04);
      b.ell(ix,iy+.88,iz,.11,.14,.11,i%2?'#8c82e8':'#cbbaff',undefined,.045);
    }
  }
  for(let i=0;i<16;i++){
    const a=Math.PI*.52+i*Math.PI*.96/15;
    const rad=4.7+b.rand()*1.3,rx=Math.cos(a)*rad,rz=Math.sin(a)*rad;
    const s=.45+b.rand()*.68;
    if(hitsBridge(rx,rz,s*1.05,s*.85))continue;
    if(Math.hypot(rx+.15,rz-2.05)<1.95||Math.hypot(rx+4.2,rz+5.0)<1.6)continue;
    b.ell(rx,.12,rz,s*1.2,s*.65,s,tint(rockA,winter?'#d2e6f2':'#577851',b.rand()*.55),[0,b.rand()*TAU,0]);
  }
  // 独立石板共用接边顶点，保留完整的桥面和拱腹。桥台落在两端的实地上。
  const stone='#8d8a80',shade='#706e67';
  function bridgeSpan(a,d,color){
    const start=bridgeY(a,park.total)-poolY,end=bridgeY(d,park.total)-poolY;
    const at=(x,z,y)=>[x-4.25,y,z];
    const l=at(-.81,a,start),r=at(.81,a,start),f=at(-.81,d,end),h=at(.81,d,end);
    const L=at(-.81,a,start-.185),R=at(.81,a,start-.185),F=at(-.81,d,end-.185),H=at(.81,d,end-.185);
    b.quad(l,f,h,r,color);b.quad(L,R,H,F,shade);b.quad(l,L,F,f,stone);b.quad(r,h,H,R,stone);
    // 窄石缝沿拱面缓升，嵌入石板边缘。
    if(a> -3.79)b.box(-4.25,start-.009,a,1.60,.028,.018,'#6e695d');
    if(a<=-3.8)b.quad(l,r,R,L,shade);
    if(d>=3.8)b.quad(f,F,H,h,shade);
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const a=2.3+i*.375;
      bridgeSpan(s<0?-a-.375:a,s<0?-a:a+.375,tone(stone,i%2?.94:1));
    }
    b.box(-4.25,bridgeY(s*3.4,park.total)-poolY-.56,s*3.4,1.62,1,.64,shade);
  }
  for(let i=0;i<=10;i++){
    const a=-2.3+i*.46;
    const color=tone('#8e8b82',.92+b.rand()*.15);
    if(i<10)bridgeSpan(a,a+.46,color);
    if(i%2===0)for(const sx of [-.72,.72])b.box(-4.25+sx,bridgeY(a,park.total)-poolY+.22,a,.15,.52,.16,'#727069');
  }
  // 桥头小暖灯
  b.box(-4.95,.88,-2.2,.18,.34,.18,'#64635d');
  lit.ell(-4.95,1.12,-2.2,.10,.13,.10,evening?'#ffdf8a':'#f2e9cf');
  if(evening){
    glowSprite(halo,0xffca6e,.45,1.8,-4.95,1.12,-2.2,g);
    park.lamp(cx-4.95,poolY+1.15,cz-2.2,1.5,'#ffc66a',.07);
  }
  // 椅脚分别取样，靠坡侧、靠水侧各自入土。
  const benchY=sanctuaryGroundY(cx-4.2,cz-5.0,park.total)-poolY;
  b.box(-4.2,benchY+.44,-5.0,1.95,.12,.52,'#9c673d',[0,.62,0]);
  for(const s of [-1,1]){
    const x=-4.2+.55*s,z=-5-.39*s;
    const base=sanctuaryGroundY(cx+x,cz+z,park.total)-poolY-.36;
    b.box(x,(base+benchY+.4)*.5,z,.22,benchY+.4-base,.42,'#5f3b26',[0,.62,0]);
  }
  // 轴承架固定在潭底，轮盘围绕同轴旋转。两侧支撑在叶片扫掠范围外。
  const axle=[-.15,1.38,2.05],axisYaw=-.36;
  const frame=(x,y,z)=>[axle[0]+Math.cos(axisYaw)*x+Math.sin(axisYaw)*z,
    y,axle[2]-Math.sin(axisYaw)*x+Math.cos(axisYaw)*z];
  b.beam(frame(0,1.38,-.85),frame(0,1.38,.85),.18,.18,'#4a3528');
  for(const z of [-.61,.61]){
    b.box(...frame(0,1.38,z),.37,.34,.29,'#755234',[0,axisYaw,0]);
    for(const x of [-.66,.66]){
      b.beam(frame(x,-.82,z),frame(0,1.36,z),.15,.17,'#694631');
      b.tube(...frame(x,-.52,z),.24,.73,.20,'#68635a',7);
    }
    b.beam(frame(-.49,.09,z),frame(.49,.09,z),.13,.12,'#91623c');
  }
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;
  park.solid(cx+3.4,cz,3.2);

  // 动态瀑布水幕着色器
  const fallMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{
      clock:park.time,
      deep:{value:rgb(night?'#2f6282':'#5eb6bd')},
      foam:{value:rgb(night?'#b5d6eb':'#f2fcfa')}
    },
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 vUv;uniform float clock;uniform vec3 deep,foam;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
      void main(){
        vec2 uv=vUv;
        float flow=n(vec2(uv.x*7.5,uv.y*3.2+clock*2.55))*.62+n(vec2(uv.x*16.,uv.y*6.5+clock*4.1))*.38;
        float streak=smoothstep(.38,.82,flow);
        float edge=smoothstep(0.,.16,uv.x)*(1.-smoothstep(.84,1.,uv.x));
        float splash=smoothstep(.26,0.,uv.y)*.65+smoothstep(.86,1.,uv.y)*.4;
        vec3 col=mix(deep,foam,clamp(streak*.76+splash,0.,1.));
        float a=edge*(.62+.34*streak)*(1.-smoothstep(.92,1.,uv.y));
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const curtain1=new T.Mesh(new T.PlaneGeometry(2.65,5.9,1,8),fallMat);
  curtain1.position.set(1.95,2.85,-.25);curtain1.rotation.y=-Math.PI*.48;curtain1.rotation.z=-.12;
  curtain1.userData.ownMaterial=true;curtain1.userData.noOcclude=true;g.add(curtain1);
  const curtain2=new T.Mesh(new T.PlaneGeometry(1.45,4.4,1,6),fallMat);
  curtain2.position.set(2.15,2.15,1.22);curtain2.rotation.y=-Math.PI*.56;curtain2.rotation.z=-.14;
  curtain2.userData.noOcclude=true;g.add(curtain2);

  // 春夏晴日水雾上方浮现半透明七彩小彩虹
  if((park.season===1||park.season===2)&&(park.light===1||park.light===2)&&park.quality!==1){
    const bowGeo=new T.PlaneGeometry(5.6,3.2);
    const bowMat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;void main(){
        vec2 p=(vUv-vec2(.5,.05))*vec2(1.9,1.25);
        float r=length(p);
        float band=smoothstep(.62,.74,r)*(1.-smoothstep(.88,1.,r))*smoothstep(.02,.28,vUv.y);
        float t=clamp((r-.64)/.32,0.,1.);
        vec3 col=mix(vec3(.45,.62,1.),vec3(.35,.95,.72),smoothstep(0.,.35,t));
        col=mix(col,vec3(1.,.92,.42),smoothstep(.32,.66,t));
        col=mix(col,vec3(1.,.48,.42),smoothstep(.64,1.,t));
        gl_FragColor=vec4(col,band*.24);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    });
    const bow=new T.Mesh(bowGeo,bowMat);
    bow.position.set(.45,1.85,-.35);bow.rotation.y=-Math.PI*.42;bow.userData.ownMaterial=true;bow.userData.noOcclude=true;g.add(bow);
  }

  const poolGeo=new T.CircleGeometry(4.9,28);poolGeo.rotateX(-Math.PI/2);
  const poolMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:park.time,deep:{value:rgb(night?'#102e44':'#1a5662')},foam:{value:rgb(night?'#b2d4e8':'#f4fdfb')}},
    vertexShader:`varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vP;uniform float clock;uniform vec3 deep,foam;void main(){
      float r=length(vP);
      float ring=sin(r*4.6-clock*3.4)*.5+.5;
      float f=smoothstep(2.3,0.,length(vP-vec2(1.7,0.)))*(.38+.28*ring);
      float edge=1.-smoothstep(3.15,4.85,r);
      vec3 c=mix(deep,foam,clamp(f+smoothstep(3.6,4.5,r)*.08,0.,1.));
      gl_FragColor=vec4(c,.78*edge);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const pool=new T.Mesh(poolGeo,poolMat);pool.position.y=0;pool.userData.ownMaterial=true;pool.userData.noOcclude=true;g.add(pool);

  // 缓缓转动的木质水车（北移至开放水潭槽 z=2.05，彻底避开南岸泥坡）+ 叶片甩落水珠粒子
  const wheel=new T.Group();wheel.name='WaterfallWaterwheel';wheel.position.set(...axle);wheel.rotation.y=axisYaw;g.add(wheel);
  const wb=new Batch(622);
  for(const dz of [-.24,.24]){
    for(let i=0;i<10;i++){
      const a=i*TAU/10,a2=(i+1)*TAU/10;
      wb.beam([0,0,dz],[Math.cos(a)*1.42,Math.sin(a)*1.42,dz],.08,.07,'#7d4e31');
      wb.beam([Math.cos(a)*1.38,Math.sin(a)*1.38,dz],[Math.cos(a2)*1.38,Math.sin(a2)*1.38,dz],.10,.08,'#643c26');
    }
  }
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    wb.box(Math.cos(a)*1.34,Math.sin(a)*1.34,0,.22,.08,.56,'#9b673e',[0,0,a]);
  }
  wb.tube(0,0,0,.16,.72,.16,'#4d3121',8,[Math.PI/2,0,0]);
  wb.mesh(wheel,park.mat);
  const dropGeo=new T.BufferGeometry(),dropPts=[];
  for(let i=0;i<24;i++)dropPts.push((i/24)*TAU,Math.random(),Math.random());
  dropGeo.setAttribute('position',new T.Float32BufferAttribute(dropPts,3));
  const drops=new T.Points(dropGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:park.time},
    vertexShader:`uniform float clock;varying float vA;void main(){
      float u=fract(clock*1.1+position.y);
      float a=position.x;
      vec3 p=vec3(-.15+cos(a)*1.28-u*.45,1.38+sin(a)*1.28-u*u*2.1,2.05+(position.z-.5)*.45);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      vA=sin(u*3.14159)*.72;gl_PointSize=clamp(22./max(1.,-mv.z),1.5,7.);}`,
    fragmentShader:`varying float vA;void main(){
      float d=length(gl_PointCoord-.5)*2.;
      if(d>1.)discard;gl_FragColor=vec4(.88,.98,1.,(1.-d)*vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  }));
  drops.userData.ownMaterial=true;drops.userData.noOcclude=true;drops.frustumCulled=false;g.add(drops);

  // 当 LivingWaterSystem 启用飞瀑水雾羽流时，移除重叠光球雾团，仅保留极省电档柔和底雾
  const prof=park.getQualityProfile?.();
  const hasLivingMist=prof?!!prof.waterfallMist:park.quality!==1;
  const mists=[];
  const mCount=hasLivingMist?0:2;
  for(let i=0;i<mCount;i++)mists.push(glowSprite(halo,0xe8f9fa,.16,2.0,1.6,.45,(i-.5)*.7,g));
  park.animate((t,dt)=>{
    if(!park.soft){
      wheel.rotation.z-=dt*.72;
      for(let i=0;i<mists.length;i++){
        const f=(t*.38+i/mists.length)%1;
        mists[i].position.set(1.55-f*1.45,.25+f*1.65,(i-mCount*.5)*.58+Math.sin(t+i)*.25);
        mists[i].scale.setScalar(1.4+f*1.8);
        mists[i].material.opacity=.18*Math.sin(f*Math.PI);
      }
    }
  });
  park.hit({type:'seat-place',place:'waterfall',title:'在飞瀑潭边听水'},cx-4.2,poolY+benchY+.75,cz-5.0,1.35);
  const pathB=new Batch(623);
  steppingTrail(park,pathB,track(-sanctuaryZ(-20.5))+2.2,sanctuaryZ(-20.5),cx-5.2,cz+1.4,624);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-18.2))+2.55,sanctuaryZ(-18.2),['飞瀑水车 →'],{type:'visit-place',place:'waterfall',title:'前往溪畔飞瀑水车'});
}

// 4. 松林秘密营地（拉绳木桩帐篷 + 织纹野餐垫 + 露营灯与保温杯 + 篝火火星与炊烟）
function buildCamp(park,parent,def,halo){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total);
  const evening=park.light>=3,winter=park.season===4;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(631),lit=new Batch(632);
  const tx=2.55,tz=-1.55,tw=2.18,th=2.32,td=2.95;
  const canvas=winter?'#e9f0f2':'#f2e5cb',canvasDark='#cbb99a';
  const roofA=[tx,th,tz-td*.5],roofB=[tx,th,tz+td*.5];
  const fl=[tx-tw*.5,0,tz+td*.5],fr=[tx+tw*.5,0,tz+td*.5],bl=[tx-tw*.5,0,tz-td*.5],br=[tx+tw*.5,0,tz-td*.5];
  b.quad(fl,bl,roofA,roofB,canvas);b.quad(fr,roofB,roofA,br,canvasDark);
  b.tri(bl,br,roofA,canvasDark);
  b.tri(fl,[tx-.32,0,tz+td*.5],roofB,canvasDark);
  b.tri(fr,roofB,[tx+.32,0,tz+td*.5],canvas);
  b.beam([tx,0,tz+td*.5+.04],roofB,.06,.06,'#65412b');
  // 帐篷斜拉绳与地钉
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const top=[tx+sx*tw*.32,th*.48,tz+sz*td*.42];
    const peg=[tx+sx*(tw*.5+.78),.04,tz+sz*(td*.5+.42)];
    b.branch(top,peg,.012,.012,'#8d7c64',4);
    b.tube(peg[0],.08,peg[2],.03,.18,.02,'#5e3b26',5);
  }
  // 帐篷门前织纹野餐垫
  for(let i=0;i<6;i++){
    b.box(tx-.15,.03,tz+td*.5+.95+(i-2.5)*.22,1.65,.025,.21,i%2?'#b9533e':'#e8d4ad');
  }
  if(evening){
    lit.ell(tx,.65,tz,.38,.45,.38,'#ffd478');
    glowSprite(halo,0xffbe5e,.58,3.4,tx,.95,tz+.7,g);
    park.lamp(cx+tx,baseY+.95,cz+tz+.4,1.5,'#ffce74',.06);
  }
  park.solid(cx+tx,cz+tz,1.45,1.65);

  // 石圈篝火（注册真实呼吸暖光源！）
  for(let i=0;i<11;i++){
    const a=i*TAU/11;
    b.ell(Math.cos(a)*.84,.12,Math.sin(a)*.84,.22,.16,.20,tint('#6a6760','#9b9384',b.rand()*.6));
  }
  for(let j=0;j<5;j++){
    const a=j*TAU/5+.3;
    b.beam([Math.cos(a)*.52,.08,Math.sin(a)*.52],[Math.cos(a+Math.PI)*.25,.42,Math.sin(a+Math.PI)*.25],.09,.09,'#5a3927');
  }
  // 旁置小柴堆与劈柴斧（移到火塘左前清晰可见位置，按 E 添柴前即可一眼辨认）
  for(let j=0;j<4;j++){
    b.tube(-1.42+j*.14,.14,-1.35,.078,.60,.074,'#6b452e',6,[Math.PI/2,.25,0]);
    b.tube(-1.42+j*.14,.14,-1.04,.072,.025,.072,'#e2bc82',6,[Math.PI/2,.25,0]);
  }
  b.beam([-1.05,.08,-1.18],[-.82,.54,-1.08],.038,.038,'#9a6a42');
  b.box(-1.08,.15,-1.20,.20,.12,.045,'#7a838a',[0,.3,.4]);
  // 原木树桩座椅 + 露营手提灯 + 珐琅热杯
  for(const [sx,sz] of [[-1.95,.95],[-1.55,-1.95],[.75,2.05]]){
    b.tube(sx,.26,sz,.36,.52,.33,'#6b452e',9);
    b.tube(sx,.53,sz,.31,.03,.31,'#d5a971',9);
    park.solid(cx+sx,cz+sz,.42);
  }
  // 树桩上的便携露营灯与保温杯
  b.tube(-1.55,.68,-1.95,.11,.24,.10,'#32444a',8);
  lit.tube(-1.55,.69,-1.95,.085,.14,.085,evening?'#ffe48f':'#f2ead0',8);
  if(evening)glowSprite(halo,0xffcf72,winter?.26:.36,1.2,-1.55,.72,-1.95,g);
  b.tube(.62,.62,1.98,.065,.13,.065,'#c75b42',8);

  const gx=.95,gz=1.82;
  b.ell(gx,.38,gz,.20,.26,.09,'#c87d41',[.25,-.62,.16]);
  b.ell(gx-.06,.62,gz+.02,.15,.19,.085,'#d48a48',[.25,-.62,.16]);
  b.ell(gx-.01,.48,gz+.07,.06,.06,.03,'#2a1b14',[.25,-.62,.16]);
  b.beam([gx-.08,.75,gz+.04],[gx-.26,1.38,gz+.12],.055,.03,'#5c3823');
  // 抬高灯串木柱至 3.65m，让暖灯串从视线以上优雅跨过
  for(const [px,pz] of [[-2.75,-2.65],[3.4,2.35]]){
    b.tube(px,1.82,pz,.09,3.65,.07,'#5f3d28',6);
    park.solid(cx+px,cz+pz,.25);
  }
  let last=null;
  for(let i=0;i<=10;i++){
    const u=i/10,px=mix(-2.75,3.4,u),pz=mix(-2.65,2.35,u),py=3.55-.36*Math.sin(u*Math.PI);
    if(last)b.branch(last,[px,py,pz],.014,.014,'#2d3536',4);
    last=[px,py,pz];
    if(i>0&&i<10){
      lit.ell(px,py-.08,pz,.07,.09,.07,i%2?'#ffe289':'#ffb969');
      if(evening)glowSprite(halo,0xffc668,winter?.30:.42,1.0,px,py-.08,pz,g);
    }
  }
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  const boost={value:0};
  for(let j=0;j<2;j++){
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{time:park.time,phase:{value:j*9.4},boost},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;uniform float time,phase,boost;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
          return mix(mix(h(a),h(a+vec2(1,0)),u.x),mix(h(a+vec2(0,1)),h(a+vec2(1,1)),u.x),u.y);}
        void main(){
          float t=time*(1.9+.4*boost)+phase;float x=vUv.x-.5,y=vUv.y;
          x+=y*.07*sin(y*8.-t*3.2);
          float m=n(vec2(5.5*x+phase,2.1*y-t))+.45*n(vec2(11.*x,4.4*y-t*1.5));
          float f=.64+.15*boost+.46*(m-.68)-pow(abs(x)*2.1,2.)*.85-y*(1.12-.18*boost);
          float a=smoothstep(-.04,.1,f)*smoothstep(0.,.14,y);
          vec3 c=mix(vec3(1.,.18,.02),vec3(1.,.86,.28),smoothstep(.04,.46,f));
          gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const flm=new T.Mesh(new T.PlaneGeometry(1.15,1.25),mat);
    if(!j)flm.userData.airFirst=true;
    flm.position.set(0,.66,0);flm.rotation.y=j*Math.PI*.5+.35;
    flm.userData.ownMaterial=true;flm.userData.noOcclude=true;g.add(flm);
  }
  // 营地篝火飞升火星与轻烟
  const spGeo=new T.BufferGeometry(),spPts=[];
  for(let i=0;i<22;i++)spPts.push((b.rand()-.5)*.7,b.rand(),b.rand());
  spGeo.setAttribute('position',new T.Float32BufferAttribute(spPts,3));
  const sparks=new T.Points(spGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:park.time},
    vertexShader:`uniform float time;varying float a;void main(){
      float u=fract(time*(.45+position.z*.4)+position.y);
      vec3 p=vec3(position.x+.24*u*sin(6.*u+position.z*11.),.42+u*2.4,(position.z-.5)*.6);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      a=(1.-u)*(.7+.3*sin(u*16.));gl_PointSize=clamp(14./max(.4,-mv.z),1.5,5.);}`,
    fragmentShader:`varying float a;void main(){
      float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
      gl_FragColor=vec4(1.,.58,.14,(1.-d)*a);}`
  }));
  sparks.userData.ownMaterial=true;sparks.userData.noOcclude=true;sparks.frustumCulled=false;g.add(sparks);

  const baseFireI=evening?(winter?1.85:2.35):1.05;
  const baseGlowA=evening?(winter?.46:.60):.28;
  const fireGlow=glowSprite(halo,0xff7d2b,baseGlowA,3.2,0,.68,0,g);
  const fireLamp=park.lamp(cx,baseY+.85,cz,baseFireI,'#ff8e38',.16,true);
  park.animate((t,dt)=>{
    const want=park.elapsed<park.campBoostUntil?1:0;
    boost.value+=(want-boost.value)*Math.min(1,dt*3.2);
    fireLamp.intensity=baseFireI*(1+.48*boost.value);
    fireGlow.material.opacity=baseGlowA*(1+.28*boost.value)+.03*Math.sin(t*7.2);
  });
  park.solid(cx,cz,.82);
  park.hit({type:'campstoke',title:'给篝火添一根柴',point:{x:cx,y:baseY+.75,z:cz}},cx,baseY+.65,cz,1.05);
  park.hit({type:'guitar',title:'轻拨营地木吉他',point:{x:cx+gx,y:baseY+.75,z:cz+gz}},cx+gx,baseY+.68,cz+gz,.88);
  park.hit({type:'seat-place',place:'camp',title:'围坐营地篝火'},cx-1.95,baseY+.65,cz+.95,1.15);
  const pathB=new Batch(633);
  steppingTrail(park,pathB,track(-sanctuaryZ(-34.5))+1.9,sanctuaryZ(-34.5),cx-3.2,cz,634);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-33.2))+2.5,sanctuaryZ(-33.2),['松林营地 →'],{type:'visit-place',place:'camp',title:'前往松林秘密营地'});
}

// 5. 幽篁竹径与祈愿廊（竹节环 + 青苔汀步 + 红白流苏彩绳 + 竹林微光）
function buildBamboo(park,parent,def,halo){
  const cx=def.x,cz=def.z,baseY=terrain(cx,cz,park.total);
  const winter=park.season===4,evening=park.light>=3;
  const g=new T.Group();g.position.set(cx,baseY,cz);parent.add(g);
  const b=new Batch(641),lit=new Batch(642),rand=b.rand;
  const stalkA=winter?'#4b7a68':'#398047',stalkB=winter?'#7ca496':'#7bb85c',nodeCol=winter?'#b8d4d8':'#b8d986';
  const count=park.quality===1?24:park.quality>=3?52:44;
  for(let i=0;i<count;i++){
    const a=i*TAU/count+rand()*.24;
    const rad=3.6+rand()*3.5;
    // 疏开西侧入口竹竿与北侧通往图书馆方向的视线通廊
    if(Math.cos(a)<-.55&&Math.abs(Math.sin(a))<.58)continue;
    if(Math.sin(a)<-.76&&Math.abs(Math.cos(a))<.42)continue;
    const bx=Math.cos(a)*rad,bz=Math.sin(a)*rad;
    const h=5.0+rand()*3.8,segs=5;
    const col=tint(stalkA,stalkB,rand()*.75);
    const leanX=(rand()-.5)*.48,leanZ=(rand()-.5)*.48;
    for(let s=0;s<segs;s++){
      const y0=s*h/segs,y1=(s+1)*h/segs;
      const t0=s/segs,t1=(s+1)/segs;
      const x1=bx+leanX*t1*t1,z1=bz+leanZ*t1*t1;
      b.branch([bx+leanX*t0*t0,y0,bz+leanZ*t0*t0],[x1,y1,z1],
        .075-.008*s,.068-.008*s,s%2?tone(col,.92):col,5,.018*t1);
      // 浅色竹节环
      if(s<segs-1)b.tube(x1,y1,z1,.086-.008*s,.038,.086-.008*s,nodeCol,5,undefined,.018*t1);
      if(s>=2){
        for(let l=0;l<4;l++){
          const la=rand()*TAU,ll=.60+rand()*.50;
          const tip=[x1+Math.cos(la)*ll,y1+.14+rand()*.20,z1+Math.sin(la)*ll];
          b.tri([x1,y1,z1],[x1+Math.cos(la+.35)*ll*.45,y1+.05,z1+Math.sin(la+.35)*ll*.45],tip,
            winter?'#cbe1e6':tint('#49944c','#b0d968',rand()),.054);
        }
      }
    }
  }
  // 竹院青苔汀步小径（蜿蜒浅石引到水钵，并点缀矮苔与落叶）
  for(const [sx,sz] of [[-2.6,0],[-1.5,.2],[-.4,.5],[.55,.7],[1.25,.85],[.5,-.6],[-.6,-1.4],[-1.0,-2.6]]){
    b.ell(sx,.025,sz,.46,.05,.38,tint('#6a7368','#9aa58e',rand()),[0,rand()*TAU,0]);
  }
  if(!winter){
    for(let i=0;i<14;i++){
      const mx=-2.4+rand()*4.8,mz=-2.2+rand()*4.4;
      b.ell(mx,.02,mz,.30+rand()*.22,.035,.24+rand()*.18,i%3?'#4d7d47':'#b49a58',[0,rand()*TAU,0]);
    }
  }
  const slx=-2.15,slz=1.75;
  b.tube(slx,.16,slz,.38,.32,.32,'#7b7d75',6);
  b.tube(slx,.68,slz,.16,.76,.14,'#6d7169',6);
  b.tube(slx,1.16,slz,.32,.14,.32,'#7d8078',6);
  lit.tube(slx,1.38,slz,.19,.30,.19,evening?'#ffdf8a':'#e8e2c9',6);
  b.tube(slx,1.68,slz,.48,.28,.08,winter?'#e4f1fa':'#6f746c',6);
  if(evening){
    glowSprite(halo,0xffcd72,.52,2.2,slx,1.38,slz,g);
    park.lamp(cx+slx,baseY+1.40,cz+slz,1.85,'#ffc86e',.08);
  }
  // 木质祈愿牌廊 + 红白流苏彩绳
  const rx=.65,rz=-2.15;
  for(const dx of [-1.45,1.45]){
    b.box(rx+dx,1.18,rz,.15,2.36,.15,'#6b442d');
    park.solid(cx+rx+dx,cz+rz,.25);
  }
  b.box(rx,2.24,rz,3.35,.14,.16,'#8d5b3b');
  b.box(rx,2.42,rz,3.62,.16,.88,winter?'#e7f4fc':'#48362a',[.16,0,0]);
  b.box(rx,1.58,rz,2.82,.06,.06,'#9e6e48');
  b.box(rx,1.16,rz,2.82,.06,.06,'#9e6e48');
  // 彩绳与垂挂纸垂/红流苏
  let ropeLast=null;
  for(let i=0;i<=8;i++){
    const u=i/8,px=rx-1.4+u*2.8,py=2.12-.16*Math.sin(u*Math.PI);
    if(ropeLast)b.branch(ropeLast,[px,py,rz+.14],.018,.018,i%2?'#d64d3d':'#f4ead2',4);
    ropeLast=[px,py,rz+.14];
    if(i>0&&i<8&&i%2===0)b.box(px,py-.14,rz+.14,.06,.22,.02,i%4===0?'#d64d3d':'#f7f2e3',[0,0,.08],.03);
  }
  for(let row=0;row<2;row++){
    for(let i=0;i<7;i++){
      const ex=rx-1.14+i*.38,ey=(row?1.02:1.44);
      b.box(ex,ey,rz+.02,.19,.24,.022,i%3===0?'#f0ce86':'#e5bc78',[0,(b.rand()-.5)*.28,(b.rand()-.5)*.08],.018);
    }
  }
  const fx=2.15,fz=1.05;
  b.tube(fx,.22,fz,.56,.44,.48,'#6a7069',10);
  b.tube(fx,.45,fz,.44,.04,.44,'#479296',10);
  for(const s of [-.22,.22])b.tube(fx+s,.48,fz-.38,.045,.96,.04,'#4f7e48',6);
  b.tube(fx,.94,fz-.72,.04,.55,.04,'#4a7d47',6,[1.25,0,0]);
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  // 竹林翠色微光微粒
  if(park.quality!==1){
    const mGeo=new T.BufferGeometry(),mPts=[],mSeed=[];
    for(let i=0;i<18;i++){
      const a=rand()*TAU,rr=1+rand()*4.5;
      mPts.push(Math.cos(a)*rr,.8+rand()*3.8,Math.sin(a)*rr);
      mSeed.push(rand()*TAU);
    }
    mGeo.setAttribute('position',new T.Float32BufferAttribute(mPts,3));
    mGeo.setAttribute('aSeed',new T.Float32BufferAttribute(mSeed,1));
    const mPtsMesh=new T.Points(mGeo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:park.time},
      vertexShader:`attribute float aSeed;uniform float clock;varying float vA;void main(){
        vec3 p=position+vec3(.2*sin(clock*.7+aSeed),.25*cos(clock*.9+aSeed),0.);
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        vA=(.35+.35*sin(clock*1.9+aSeed*2.))*(1.-smoothstep(12.,32.,-mv.z));
        gl_PointSize=clamp(32./max(1.,-mv.z),1.5,10.);}`,
      fragmentShader:`varying float vA;void main(){
        float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        gl_FragColor=vec4(.75,1.,.76,pow(1.-d,1.8)*vA);}`
    }));
    mPtsMesh.userData.ownMaterial=true;mPtsMesh.userData.noOcclude=true;mPtsMesh.frustumCulled=false;g.add(mPtsMesh);
  }

  const rocker=new T.Group();rocker.position.set(fx,.76,fz-.38);g.add(rocker);
  const rb=new Batch(643);
  rb.tube(0,0,0,.055,.86,.055,'#649a52',7,[Math.PI/2,0,0]);
  rb.mesh(rocker,park.mat);
  // 水钵蓄水溪流细柱与倾倒水面涟漪环（静音与减少动态均可清晰辨识动作）
  const trickleMat=new T.MeshBasicMaterial({color:0xbef2f4,transparent:true,opacity:.55,depthWrite:false});
  const trickle=new T.Mesh(new T.CylinderGeometry(.016,.022,.36,6),trickleMat);
  trickle.position.set(fx,.80,fz-.64);trickle.userData.ownMaterial=true;trickle.userData.noOcclude=true;g.add(trickle);
  const basinRingMat=new T.MeshBasicMaterial({color:0xd8fafc,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const basinRing=new T.Mesh(new T.RingGeometry(.08,.16,20),basinRingMat);
  basinRing.rotation.x=-Math.PI/2;basinRing.position.set(fx,.48,fz);basinRing.userData.ownMaterial=true;basinRing.userData.noOcclude=true;g.add(basinRing);
  const shishiState={trigger:-10,tipped:false,knocked:false};
  park.animate(t=>{
    if(park.soft){
      rocker.rotation.x=-.18;trickle.visible=true;basinRing.visible=false;return;
    }
    const manual=t-shishiState.trigger;
    const local=(manual>=0&&manual<2.0)?5.4+manual:(t%7.4);
    if(local<5.5){
      // 阶段 1：蓄水缓倾
      const u=local/5.5;
      rocker.rotation.x=mix(-.36,-.04,u*u);
      trickle.visible=true;basinRing.visible=false;
      shishiState.tipped=false;shishiState.knocked=false;
    }else if(local<6.35){
      // 阶段 2：倾倒出水
      const u=(local-5.5)/.85;
      rocker.rotation.x=mix(-.04,.60,Math.sin(u*Math.PI*.5));
      trickle.visible=false;
      basinRing.visible=true;
      basinRing.scale.setScalar(.8+u*2.4);
      basinRingMat.opacity=(1-u)*.62;
      if(!shishiState.tipped){
        shishiState.tipped=true;
        if(Math.hypot(park.x-(cx+fx),park.z-(cz+fz))<18)park.delight?.shishiTipSplash?.(cx+fx,baseY+.52,cz+fz);
      }
    }else{
      // 阶段 3：回正轻叩
      const u=(local-6.35)/1.05;
      rocker.rotation.x=mix(.60,-.36,smooth(0,1,u));
      trickle.visible=u>.55;
      basinRing.visible=false;
      if(u>.76&&!shishiState.knocked){
        shishiState.knocked=true;
        if(Math.hypot(park.x-(cx+fx),park.z-(cz+fz))<16)park.events.sfx?.('bamboo',0);
      }
    }
  });
  const wishHost=new T.Group();g.add(wishHost);
  const wishState={count:0,host:wishHost,cx,baseY,cz,rx,rz};
  park.hit({type:'wish',state:wishState,title:'挂一枚今日心愿签'},cx+rx,baseY+1.45,cz+rz,1.25);
  park.hit({type:'shishi',state:shishiState,title:'轻触山泉惊鹿竹筒'},cx+fx,baseY+.72,cz+fz,.95);
  park.hit({type:'seat-place',place:'bamboo',title:'在竹林中静坐听风'},cx-1.35,baseY+.65,cz+1.85,1.15);
  const pathB=new Batch(644);
  steppingTrail(park,pathB,track(-sanctuaryZ(-50.5))+1.9,sanctuaryZ(-50.5),cx-3.4,cz,645);
  const pm=pathB.mesh(parent,park.mat,false,true);if(pm)pm.userData.noOcclude=true;
  branchPost(park,parent,track(-sanctuaryZ(-49.2))+2.5,sanctuaryZ(-49.2),['幽篁竹径 →'],{type:'visit-place',place:'bamboo',title:'前往幽篁竹径'});
}

// 6. 云端浮岛秘境（绕岛云环 + 垂落云端天瀑 + 白石观景拱门 + 星辉古树）
function buildSkyIsland(park,parent,def,halo){
  const cx=def.x,cy=def.y,cz=def.z;
  const winter=park.season===4,autumn=park.season===3,night=park.light===4;
  const g=new T.Group();g.position.set(cx,cy,cz);parent.add(g);
  const b=new Batch(651),lit=new Batch(652),rand=b.rand;
  const grass=winter?'#e4f4fa':autumn?'#d6ad5c':'#78b562';
  const rim=winter?'#c6dce8':autumn?'#b88844':'#56914c';
  b.tube(0,-.26,0,8.1,.52,8.25,grass,18);
  b.tube(0,-.62,0,7.6,.36,8.25,rim,18);
  b.tube(0,-2.65,0,2.6,3.8,7.5,'#677078',12);
  b.tube(0,-5.45,0,.35,2.4,2.7,'#4e5760',9);
  // 层次垂挂峭岩尖峰与苍苔岩裙（告别仰视平底圆柱）
  b.tube(0,-7.55,0,.14,3.2,1.25,'#434d56',7);
  for(let i=0;i<7;i++){
    const a=i*TAU/7+.35,rr=2.8+rand()*3.2,hSpire=3.2+rand()*3.8;
    const sx=Math.cos(a)*rr,sz=Math.sin(a)*rr;
    b.tube(sx,-1.2-hSpire*.5,sz,.12,hSpire,1.05+rand()*.65,tint('#4d5760','#74808a',rand()),6,[rand()*.12,a,rand()*.12]);
    if(!winter)b.ell(sx*1.05,-.95,sz*1.05,.95,.42,.88,'#4f7e4b',[0,a,0]);
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8+.2,rr=4.2+rand()*2.8;
    const ry=1.6+rand()*1.5;
    b.ell(Math.cos(a)*rr,-1.6-ry-rand()*.8,Math.sin(a)*rr,1.3+rand()*1.1,ry,1.3+rand()*1.1,
      tint('#58626b','#86919a',rand()),[rand()*.3,a,rand()*.3]);
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16+rand()*.2,len=2.4+rand()*4.2;
    const vx=Math.cos(a)*7.85,vz=Math.sin(a)*7.85;
    b.branch([vx,-.2,vz],[vx+Math.cos(a)*.25,-len,vz+Math.sin(a)*.25],.045,.02,winter?'#b8d4de':'#3f824d',4,.06);
  }
  // 岛上迷你白石观景拱门与花圃
  const stoneW='#e7edf0',stoneS='#bcc6cc';
  for(const sx of [-1.55,1.55]){
    b.box(sx,1.35,4.15,.36,2.7,.38,stoneW);
    b.box(sx,.16,4.15,.50,.32,.52,stoneS);
    b.box(sx,2.72,4.15,.48,.16,.48,stoneS);
  }
  for(let i=0;i<=8;i++){
    const a=i*Math.PI/8,ax=Math.cos(a)*1.55,ay=2.72+Math.sin(a)*1.18;
    b.box(ax,ay,4.15,.36,.24,.38,i===4?'#f7e2a8':stoneW,[0,0,a-Math.PI*.5]);
  }
  // 东缘云泉小石池（云端天瀑源头）
  b.tube(5.9,.08,0,1.65,.22,1.65,'#89949b',10);
  b.tube(5.9,.18,0,1.38,.06,1.38,night?'#3d789e':'#6ad0d6',10);
  // 南侧观景木栏与云端长椅
  for(let i=-3;i<=3;i++){
    const a=Math.PI*.5+i*.19;
    const px=Math.cos(a)*7.3,pz=Math.sin(a)*7.3;
    b.box(px,.48,pz,.12,.96,.12,'#6b452d');
    if(i<3){
      const a2=Math.PI*.5+(i+1)*.19;
      b.beam([px,.88,pz],[Math.cos(a2)*7.3,.88,Math.sin(a2)*7.3],.09,.10,'#9e6c42');
    }
  }
  b.box(0,.44,6.15,2.25,.10,.56,'#be834f');
  b.box(0,.78,5.88,2.25,.42,.08,'#8c5835',[.14,0,0]);
  for(const s of [-.85,.85])b.box(s,.22,6.15,.12,.44,.48,'#4f3424');
  // 引航信标灯柱（柔和缩放光晕，坐看谷底绝不出现过亮白环）
  b.box(-3.6,1.32,5.4,.14,2.64,.14,'#5e3b27');
  b.box(-3.3,2.52,5.4,.75,.10,.12,'#885636');
  lit.tube(-3.05,2.14,5.4,.22,.36,.20,'#ffe799',6);
  glowSprite(halo,0xffdf82,park.light>=3?.48:.18,2.2,-3.05,2.14,5.4,g);
  park.lamp(cx-3.05,cy+2.14,cz+5.4,park.light>=3?2.1:1.3,'#ffe082',.06,true);
  b.mesh(g,park.mat);
  const lm=lit.mesh(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(lm)lm.userData.ownMaterial=true;

  // 云端天瀑：从浮岛东缘倾泻 18 米并在半空云海中散作白雾
  const skyFallMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:park.time,deep:{value:rgb(night?'#4688b5':'#72d5de')},foam:{value:rgb(night?'#d2ebff':'#f7ffff')}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float clock;uniform vec3 deep,foam;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
      void main(){
        float flow=n(vec2(vUv.x*6.,vUv.y*6.5+clock*2.8))*.65+n(vec2(vUv.x*14.,vUv.y*12.+clock*4.2))*.35;
        float edge=smoothstep(0.,.22,vUv.x)*(1.-smoothstep(.78,1.,vUv.x));
        float dissolve=smoothstep(0.,.45,vUv.y)*(1.-smoothstep(.92,1.,vUv.y));
        vec3 c=mix(deep,foam,clamp(smoothstep(.35,.82,flow)*.75+smoothstep(.55,0.,vUv.y)*.55,0.,1.));
        gl_FragColor=vec4(c,edge*dissolve*(.58+.32*flow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
  });
  const skyFallGeo=new T.PlaneGeometry(2.5,18.5,1,10);
  const skyFall=new T.Mesh(skyFallGeo,skyFallMat);
  skyFall.position.set(7.95,-9.1,0);skyFall.rotation.y=Math.PI*.5;
  skyFall.userData.ownMaterial=true;skyFall.userData.noOcclude=true;g.add(skyFall);
  // 交叉水幕增强远望立体水雾感，避免入口正望退化成细线
  const skyFallCross=new T.Mesh(skyFallGeo,skyFallMat);
  skyFallCross.position.set(7.85,-9.1,0);skyFallCross.rotation.y=Math.PI*.5+.62;
  skyFallCross.userData.shared=true;skyFallCross.userData.noOcclude=true;g.add(skyFallCross);
  glowSprite(halo,night?0x9bc4e8:0xf4ffff,.20,4.2,7.95,-14.8,0,g);

  // 绕岛缓慢流动的立体云环带 + 岛底柔云托裙
  const cloudRing=new T.Group();g.add(cloudRing);
  const cb=new Batch(654);
  const cloudCol=night?'#6e8db0':park.light===3?'#ffd8be':'#f5fafc';
  const cCount=park.quality===1?6:park.quality>=3?15:12;
  for(let i=0;i<cCount;i++){
    const a=i*TAU/cCount+rand()*.3,rr=11.5+rand()*4.5,cyOff=-3.8+rand()*3.4;
    const cx0=Math.cos(a)*rr,cz0=Math.sin(a)*rr;
    for(let k=-1;k<=1;k++){
      cb.ell(cx0+k*1.35,cyOff+Math.abs(k)*-.28,cz0+(k%2)*.5,2.2-Math.abs(k)*.4,1.05-Math.abs(k)*.18,1.8-Math.abs(k)*.3,cloudCol);
    }
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.3,rr=3.2+rand()*3.6;
    cb.ell(Math.cos(a)*rr,-6.0-rand()*1.8,Math.sin(a)*rr,2.8+rand()*1.0,1.05,2.4+rand()*.9,cloudCol);
  }
  const cloudMat=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.68,depthWrite:false});
  const clouds=cb.mesh(cloudRing,cloudMat,false,false);
  if(clouds){clouds.userData.ownMaterial=true;clouds.userData.noOcclude=true;}

  const skyTreeGeo=buildTree(autumn?2:3,park.season,1,false);
  const skyTree=new T.Mesh(skyTreeGeo,park.mat);
  skyTree.scale.setScalar(1.38);skyTree.position.set(0,-.05,-1.2);
  skyTree.castShadow=true;skyTree.receiveShadow=true;g.add(skyTree);

  const floaters=[];
  for(let i=0;i<4;i++){
    const a=i*TAU/4+.6;
    const rock=new T.Mesh(new T.IcosahedronGeometry(.85+i*.15,0),park.mat);
    const colAttr=new Float32Array(rock.geometry.attributes.position.count*3);
    const swAttr=new Float32Array(rock.geometry.attributes.position.count);
    for(let k=0;k<colAttr.length;k+=3){colAttr[k]=.45;colAttr[k+1]=.51;colAttr[k+2]=.56;}
    rock.geometry.setAttribute('color',new T.BufferAttribute(colAttr,3));
    rock.geometry.setAttribute('sway',new T.BufferAttribute(swAttr,1));
    rock.scale.set(1.2,.75,1.1);
    rock.position.set(Math.cos(a)*10.8,-.8+(i%2)*1.5,Math.sin(a)*10.8);
    g.add(rock);floaters.push({mesh:rock,a,baseY:rock.position.y,phase:i*1.7});
  }
  const pCount=park.quality===1?16:36;
  const pPos=new Float32Array(pCount*3),pSeed=new Float32Array(pCount);
  for(let i=0;i<pCount;i++){
    const a=rand()*TAU,rr=1.2+rand()*5.8;
    pPos[i*3]=Math.cos(a)*rr;pPos[i*3+1]=1.2+rand()*6.8;pPos[i*3+2]=-1.2+Math.sin(a)*rr;
    pSeed[i]=rand()*TAU;
  }
  const pg=new T.BufferGeometry();
  pg.setAttribute('position',new T.BufferAttribute(pPos,3));
  pg.setAttribute('aSeed',new T.BufferAttribute(pSeed,1));
  const pm=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:park.time,col:{value:rgb(autumn?'#ffe07a':'#ffd4e8')}},
    vertexShader:`attribute float aSeed;uniform float clock;varying float vA;void main(){
      vec3 p=position;p.y+=.35*sin(clock*1.1+aSeed);p.x+=.2*cos(clock*.8+aSeed);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      vA=(.55+.40*sin(clock*2.+aSeed*2.))*(1.-smoothstep(24.,75.,-mv.z));
      gl_PointSize=clamp(52./max(1.,-mv.z),2.,16.);}`,
    fragmentShader:`uniform vec3 col;varying float vA;void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float s=exp(-d*d*5.)+pow(max(0.,1.-d),2.)*.4;
      if(s*vA<.01)discard;
      gl_FragColor=vec4(col,s*vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  });
  const stars=new T.Points(pg,pm);stars.userData.ownMaterial=true;stars.userData.noOcclude=true;stars.frustumCulled=false;g.add(stars);
  return {group:g,tree:skyTree,floaters,cloudRing};
}

export class SanctuaryManager{
  constructor(park){
    this.park=park;
    this.discovered=new Set();
    this.globalRoot=new T.Group();this.globalRoot.name='SkySanctuary';
    park.scene.add(this.globalRoot);
    this.halo=haloMap();
    this.halo.userData.shared=true;
    this.skyObj=null;
    this.bridgeObj=null;
    this._skyLamps=[];
    this.grottoState=null;
    this.worldTreeState=null;
    this.updraftCooldown=-10;
    this.wishIndex=0;
    this.sundialIndex=0;
    this.activePlaceId=null;
    this._teleportLock=null;
    this._mustExitId=null;
    this._dwellId=null;
    this._dwellTime=0;
  }
  setup(data){
    this.discovered=new Set(Array.isArray(data?.places)?data.places:[]);
    this.activePlaceId=null;
    this._teleportLock=null;
    this._mustExitId=null;
    this._dwellId=null;
    this._dwellTime=0;
  }
  _clearSkyLamps(){
    if(!this._skyLamps.length)return;
    for(const l of this._skyLamps){
      const idx=this.park.globalLamps.indexOf(l);
      if(idx>=0)this.park.globalLamps.splice(idx,1);
    }
    this._skyLamps=[];
  }
  resetWorld(){
    if(this.north){
      for(const tile of this.north.values())disposeGroup(tile.group);
      this.north.clear();
    }
    clearGroup(this.globalRoot);
    if(!this.globalRoot.parent&&this.park.scene)this.park.scene.add(this.globalRoot);
    this._clearSkyLamps();
    this.skyObj=null;this.bridgeObj=null;
    this.grottoState=null;this.worldTreeState=null;
    this._dwellId=null;this._dwellTime=0;
  }
  dispose(){
    this.resetWorld();
    this.globalRoot.removeFromParent();
    this.halo?.dispose();this.halo=null;
  }
  buildGlobal(){
    const sky=sanctuaryDefs.find(d=>d.id==='skyisland');
    const bridge=sanctuaryDefs.find(d=>d.id==='skybridge');
    const stage=new T.Group();
    const lampsBefore=this.park.globalLamps.length;
    let nextSky=null,nextBridge=null;
    try{
      nextSky=buildSkyIsland(this.park,stage,sky,this.halo);
      nextBridge=buildSkyBridge(this.park,stage,bridge,this.halo);
    }catch(err){
      disposeGroup(stage);
      this.park.globalLamps.splice(lampsBefore);
      throw err;
    }
    const addedLamps=this.park.globalLamps.slice(lampsBefore);
    this._clearSkyLamps();
    clearGroup(this.globalRoot);
    if(this.globalRoot.parent!==this.park.scene)this.park.scene.add(this.globalRoot);
    this.globalRoot.add(nextSky.group,nextBridge.group);
    this.skyObj=nextSky;this.bridgeObj=nextBridge;
    this._skyLamps=addedLamps;
  }
  // 最先遇到的两组秘境在原版位于出生地块。利用换景建模的时间并行编译，
  // 到达时才把几何、碰撞、动画、交互和灯光移交给地块，不做重复构建。
  prepareNorth(){
    const p=this.park,prior=p.building;
    if(!p.airMaterials?.passes||p.streamOptions.legacyAir||this.north?.size)return;
    this.north=new Map();
    for(const k of [3,4]){
      if(p.cells.has(k))continue;
      const cell={k,group:new T.Group(),hits:[],blocks:[],loops:[],lamps:[],pendingStates:{}};
      try{
        p.building=cell;
        this.buildTile(cell.group,k);
        p.renderer.compile(cell.group,p.camera,p.scene);
        p.airMaterials.keepParticles?.(p,cell);
        this.north.set(k,cell);
      }catch{
        disposeGroup(cell.group);
      }finally{p.building=prior;}
    }
  }
  // 林径的 5 号地块会同时出现水晶秘窟、天门与世界树。接近时每次只做一处，
  // 先放在独立暂存区，抵达地块后按原顺序接入碰撞、交互与局部灯光。
  prepareAirSite(cell){
    const def=extraSanctuaryDefs.find(d=>d.tile===cell.k&&!cell.airSites.has(d.id)&&
      (d.id==='grotto'||d.id==='cliff'||d.id==='worldtree'));
    if(!def)return false;
    const p=this.park,previous=p.building;
    const site={group:new T.Group(),hits:[],blocks:[],loops:[],lamps:[],pendingStates:{}};
    try{
      p.building=site;
      buildExtraSanctuary(p,site.group,def,this.halo,this.park.siteFloor||sanctuaryFloorY);
      site.group.traverse(o=>{
        if(o.material?.isShaderMaterial&&o.userData.ownMaterial)cell.airShaders.push(o);
      });
      cell.airSites.set(def.id,site);
      return true;
    }catch{
      disposeGroup(site.group);
      // 预备失败只撤回本次暂存，抵达时按原来的同步构建路径处理。
      p._discardAirSites(cell);
      return false;
    }finally{p.building=previous;}
  }
  buildTile(parent,k){
    const cell=this.park.building;
    const ready=this.north?.get(k);
    if(ready){
      this.north.delete(k);
      parent.add(...ready.group.children.slice());
      for(const key of ['hits','blocks','loops','lamps'])cell[key].push(...ready[key]);
      Object.assign(this,ready.pendingStates);
      return;
    }
    for(const def of sanctuaryDefs){
      if(def.tile!==k)continue;
      const site=cell?.airSites?.get(def.id);
      if(site){
        parent.add(...site.group.children.slice());
        for(const key of ['hits','blocks','loops','lamps'])cell[key].push(...site[key]);
        Object.assign(this,site.pendingStates);
        cell.airSites.delete(def.id);
        continue;
      }
      if(def.id==='pavilion')buildPavilion(this.park,parent,def,this.halo);
      else if(def.id==='observatory')buildObservatory(this.park,parent,def,this.halo);
      else if(def.id==='waterfall')buildWaterfall(this.park,parent,def,this.halo);
      else if(def.id==='camp')buildCamp(this.park,parent,def,this.halo);
      else if(def.id==='bamboo')buildBamboo(this.park,parent,def,this.halo);
      else buildExtraSanctuary(this.park,parent,def,this.halo,this.park.siteFloor||sanctuaryFloorY);
    }
    buildUpdrafts(this.park,parent,k,this.halo);
    buildWaystones(this.park,parent,k,this.halo);
  }
  skyHits(){
    if(!this.park.skyPlace)return [];
    const glideOn=this.park.bridgeGlideEnabled!==false;
    if(this.park.skyPlace==='cloudchain'){
      const cc=allLandmarkDefs.find(d=>d.id==='cloudchain');
      if(!cc)return [];
      return [
        {action:{type:'cloudchain-tree',sky:'cloudchain',title:'轻晃云海浮岛古樱 · 洒下星光花雨'},point:new T.Vector3(cc.x,cc.y+2.2,cc.z-3.2),r:1.55},
        {action:{type:'seat-place',place:'cloudchain',sky:'cloudchain',title:'在云海浮岛链俯瞰十大区域'},point:new T.Vector3(cc.x,cc.y+.8,cc.z+5.5),r:1.45}
      ];
    }
    if(this.park.skyPlace==='skybridge'){
      const sb=sanctuaryDefs.find(d=>d.id==='skybridge');
      const hits=[
        {action:{type:'celestialbell',sky:'skybridge',title:'摇响星辰风铃 · 唤来星雨霓虹'},point:new T.Vector3(sb.x,sb.y+2.2,sb.z),r:1.55},
        {action:{type:'seat-place',place:'skybridge',sky:'skybridge',title:'在星穹云殿俯瞰山谷'},point:new T.Vector3(sb.x-5.85,sb.y+.8,sb.z+1.90),r:1.45}
      ];
      if(glideOn)hits.splice(1,0,{action:{type:'bridge-glide',target:'skyisland',sky:'skybridge',title:'沿星光虹桥滑翔至云端浮岛'},point:new T.Vector3(sb.x-6.4,sb.y+1.2,sb.z+4.8),r:2.1});
      return hits;
    }
    const sky=sanctuaryDefs.find(d=>d.id==='skyisland');
    const hits=[
      {action:{type:'skytree',sky:'skyisland',title:'轻晃云端神树'},point:new T.Vector3(sky.x,sky.y+2.2,sky.z-1.2),r:1.45},
      {action:{type:'seat-place',place:'skyisland',sky:'skyisland',title:'在云端观景台静坐'},point:new T.Vector3(sky.x,sky.y+.8,sky.z+6.1),r:1.35}
    ];
    if(glideOn)hits.splice(1,0,{action:{type:'bridge-glide',target:'skybridge',sky:'skyisland',title:'沿星光虹桥滑翔至星穹云殿'},point:new T.Vector3(sky.x+5.8,sky.y+1.2,sky.z-4.2),r:2.2});
    return hits;
  }
  hangWish(state){
    if(state.count<6){
      const b=new Batch(700+state.count);
      const col=state.count%2?'#ffe28a':'#ffd4a8';
      const ex=state.rx-1.05+state.count*.42,ey=1.82;
      b.box(ex,ey,state.rz+.06,.21,.27,.025,col,[0,.15*(state.count%2?1:-1),0],.02);
      const m=b.mesh(state.host,this.park.mat,false);
      if(m)m.userData.ownMaterial=false;
    }
    state.count++;
    const p=this.park;
    p.delight.burst(state.cx+state.rx,state.baseY+1.65,state.cz+state.rz,'#ffe599',18,{spread:.9,up:1.1,gravity:.35,life:1.8,size:40,additive:true});
    p.events.sfx?.('chime',state.count);
    p.events.notice?.(wishPhrases[this.wishIndex++%wishPhrases.length]);
  }
  shakeSkyTree(){
    const p=this.park,sky=sanctuaryDefs.find(d=>d.id==='skyisland');
    const col=p.season===4?'#eef8ff':p.season===3?'#ffd452':'#ffb8d2';
    p.delight.burst(sky.x,sky.y+5.2,sky.z-1.2,col,42,{radius:2.2,height:1.8,spread:1.3,up:.6,gravity:.75,life:4.2,size:68,swirl:1.4});
    p.delight.burst(sky.x,sky.y+4.6,sky.z-1.2,'#fff2a8',20,{radius:1.8,height:2.0,spread:.9,up:1.2,gravity:.15,life:2.8,size:52,additive:true});
    p.events.sfx?.('note',4);
    p.events.notice?.('轻晃云端古树，满树花叶与星光向山谷飘散');
  }
  toggleWindmill(state){
    state.mode=(state.mode+1)%3;
    const p=this.park;
    p.delight.burst(state.cx,state.baseY+2.6,state.cz,'#fff7d0',36,{radius:4.2,height:2.4,spread:2.2,up:1.1,gravity:.22,life:3.6,size:56,swirl:1.2});
    p.events.sfx?.('wings',0);
    p.events.notice?.('风车切换为「'+state.names[state.mode]+'」· 漫坡蒲公英随风飞舞');
  }
  chimeMirror(state){
    const p=this.park;
    state.pulseTime.value=p.time.value;
    const col=p.season===3?'#ffd564':p.season===4?'#d8f0ff':'#ffb7d0';
    p.delight.burst(state.cx,state.baseY+3.2,state.cz-.35,col,38,{radius:2.6,height:1.2,spread:1.4,up:.6,gravity:.65,life:3.4,size:58,swirl:1.1});
    p.events.sfx?.('crystal',1);
    p.events.notice?.('月门玉磬清鸣 · 澄澈水镜泛起层层天光涟漪');
  }
  resonateCrystal(state){
    const p=this.park,st=state||this.grottoState;
    if(!st)return;
    st.waveTime.value=p.time.value;
    p.delight.burst(st.cx,st.baseY+2.2,st.cz,'#7bfcf2',34,{radius:1.8,height:2.2,spread:2.2,up:1.4,gravity:.18,life:2.8,size:54,additive:true});
    p.delight.burst(st.cx,st.baseY+2.0,st.cz,'#cca0ff',22,{radius:2.4,height:1.8,spread:1.9,up:1.1,gravity:.12,life:2.6,size:48,additive:true});
    p.events.sfx?.('crystal',Math.floor(p.elapsed));
    p.events.notice?.('共鸣母晶奏响水晶竖琴 · 满窟青紫极光逐层亮起');
  }
  ringBell(state){
    const p=this.park;
    state.rungAt=p.time.value;
    p.delight.burst(state.cx+state.bx,state.baseY+2.2,state.cz+state.bz,'#ffe48f',42,{radius:1.4,height:1.2,spread:3.8,up:1.2,gravity:.12,life:3.6,size:58,additive:true});
    p.delight.burst(state.cx+state.bx,state.baseY+3.8,state.cz+state.bz,'#fff6d0',24,{radius:3.2,height:1.8,spread:5.2,up:2.6,gravity:-.18,life:4.2,size:46,swirl:1.2,additive:true});
    p.triggerValleyBirdLift?.(state.cx+state.bx,state.cz+state.bz);
    p.events.sfx?.('bell',0);
    p.events.notice?.('天门古钟浑厚长鸣 · 金色余音荡过脚下万顷云海');
  }
  awakenWorldTree(state){
    const p=this.park,st=state||this.worldTreeState;
    if(!st)return;
    st.pulseUntil=p.time.value+10;
    p.delight.burst(st.cx,st.baseY+3.2,st.cz+2.2,'#ffe68a',52,{radius:3.5,height:4.0,spread:2.2,up:2.6,gravity:-.35,life:3.8,size:64,additive:true});
    p.events.sfx?.('worldtree',0);
    p.events.notice?.('千年世界树灵脉苏醒 · 满树流金光叶向苍穹升腾');
  }
  ringCelestialBell(){
    const p=this.park,sb=sanctuaryDefs.find(d=>d.id==='skybridge');
    if(this.bridgeObj)this.bridgeObj.showerUntil=p.time.value+15;
    p.delight.burst(sb.x,sb.y+2.8,sb.z,'#ffe99c',46,{radius:3.0,height:2.4,spread:2.5,up:1.8,gravity:.15,life:3.6,size:58,additive:true});
    p.events.sfx?.('celestial',0);
    p.events.notice?.(p.light===4?'星辰风铃清鸣 · 璀璨星雨正从云殿穹顶倾洒':'星辰风铃清鸣 · 虹光花雨掠过云海天殿');
  }
  _resolveDef(defOrId){
    if(!defOrId)return null;
    if(typeof defOrId==='string')return allLandmarkDefs.find(d=>d.id===defOrId)||null;
    return allLandmarkDefs.find(d=>d.id===defOrId.id)||defOrId;
  }
  _currentLayer(){
    const p=this.park;
    if(p.indoor)return 'indoor';
    if(p.flight?.active)return 'air';
    if(p.skyPlace)return p.skyPlace;
    return 'ground';
  }
  _footY(y=this.park.y){
    const eye=typeof this.park.eye==='function'?this.park.eye():1.66;
    return y-eye;
  }
  _refY(def){
    if(def.sky)return def.y;
    const total=this.park.total|0;
    const hasRegionGround=!!(def.region&&typeof this.park.regions?.groundY==='function');
    if(this._floorCacheTotal!==total||this._floorCacheOpen!==hasRegionGround){
      this._floorCacheTotal=total;
      this._floorCacheOpen=hasRegionGround;
      if(!this._floorCache)this._floorCache=new Map();
      else this._floorCache.clear();
    }
    let y=this._floorCache.get(def.id);
    if(y===undefined){
      y=hasRegionGround?this.park.regions.groundY(def.x,def.z):sanctuaryFloorY(def.x,def.z,total);
      this._floorCache.set(def.id,y);
    }
    return y;
  }
  _heightMatches(def,footY){
    const refY=this._refY(def);
    return Math.abs(footY-refY)<=(def.heightTol??(def.sky?6.0:4.5));
  }
  _hasExitedLock(lock){
    const p=this.park,def=this._resolveDef(lock.id);
    if(!def)return true;
    const layer=this._currentLayer();
    if(def.sky)return layer!==def.id;
    if(layer!=='ground')return true;
    const dx=p.x-def.x,dz=p.z-def.z;
    if(dx*dx+dz*dz<=lock.exitRadius*lock.exitRadius&&this._heightMatches(def,this._footY()))return false;
    if(lock.arrivalMinMove>0){
      const adx=p.x-lock.arrivalX,adz=p.z-lock.arrivalZ;
      if(adx*adx+adz*adz<=lock.arrivalMinMove*lock.arrivalMinMove)return false;
    }
    return true;
  }
  _hasExitedSanctuary(id){
    const p=this.park,def=this._resolveDef(id);
    if(!def)return true;
    const layer=this._currentLayer();
    if(def.sky)return layer!==def.id;
    if(layer!=='ground')return true;
    const dx=p.x-def.x,dz=p.z-def.z,r=def.discoverR+.6;
    return dx*dx+dz*dz>r*r||!this._heightMatches(def,this._footY());
  }
  _pickInnerCandidate(x,footY,z,layer){
    if(layer==='indoor'||layer==='air')return null;
    let best=null,bestScore=Infinity;
    for(let i=0;i<allLandmarkDefs.length;i++){
      const d=allLandmarkDefs[i];
      if(d.sky){
        if(layer!==d.id)continue;
      }else if(layer!=='ground'){
        continue;
      }
      const dx=x-d.x,dz=z-d.z,d2=dx*dx+dz*dz;
      const r=d.discoverR;
      if(d2>r*r||!this._heightMatches(d,footY))continue;
      const score=Math.sqrt(d2)/Math.max(.1,r);
      if(score<bestScore){bestScore=score;best=d;}
    }
    return best;
  }
  hintAt(x,y,z){
    const layer=this._currentLayer();
    if(layer==='indoor')return null;
    if(this.park.skyPlace){
      const cur=this._resolveDef(this.park.skyPlace);
      return cur?{def:cur,zone:'inner',dist:Math.hypot(x-cur.x,z-cur.z)}:null;
    }
    if(layer==='air'){
      let best=null,bestDist=Infinity;
      for(const d of allLandmarkDefs){
        if(!d.sky)continue;
        const dist=Math.hypot(x-d.x,z-d.z);
        if(dist<=d.hintR&&Math.abs(y-d.y)<9.5&&dist<bestDist){bestDist=dist;best=d;}
      }
      return best?{def:best,zone:'hint',dist:bestDist}:null;
    }
    const footY=this._footY(y);
    const inner=this._pickInnerCandidate(x,footY,z,'ground');
    if(inner)return {def:inner,zone:'inner',dist:Math.hypot(x-inner.x,z-inner.z)};
    if(this._teleportLock&&!this._teleportLock.sky&&!this._hasExitedLock(this._teleportLock)){
      const locked=this._resolveDef(this._teleportLock.id);
      if(locked)return {def:locked,zone:'hint',dist:Math.hypot(x-locked.x,z-locked.z)};
    }
    let best=null,bestScore=Infinity,bestDist=Infinity;
    for(const d of allLandmarkDefs){
      if(d.sky)continue;
      const dist=Math.hypot(x-d.x,z-d.z);
      if(dist<=d.hintR&&this._heightMatches(d,footY)){
        const score=dist/Math.max(.1,d.hintR);
        if(score<bestScore){bestScore=score;best=d;bestDist=dist;}
      }
    }
    return best?{def:best,zone:'hint',dist:bestDist}:null;
  }
  placeAt(x,y,z){
    return this.hintAt(x,y,z)?.def||null;
  }
  registerTeleportArrival(defOrId){
    const def=this._resolveDef(defOrId);
    if(!def)return false;
    const p=this.park;
    const arrivalDist=Math.hypot(p.x-def.x,p.z-def.z);
    this.activePlaceId=def.id;
    this._dwellId=def.id;
    this._dwellTime=0;
    this._mustExitId=def.id;
    this._teleportLock={
      id:def.id,
      sky:def.sky||0,
      exitRadius:def.discoverR+.6,
      arrivalX:p.x,
      arrivalZ:p.z,
      arrivalMinMove:arrivalDist>def.discoverR?1.8:0
    };
    if(!p.atlas||p.atlas.revision===-1)return false;
    return this.discover(def);
  }
  discover(defOrId,opts={}){
    const def=this._resolveDef(defOrId);
    if(!def)return false;
    const p=this.park;
    if(!p.atlas||p.atlas.revision===-1)return false;
    this.activePlaceId=def.id;
    this._mustExitId=def.id;
    if(this.discovered.has(def.id))return false;
    this.discovered.add(def.id);
    const py=def.sky?def.y+1.8:this._refY(def)+2.0;
    p.delight?.burst(def.x,py,def.z,'#ffe596',32,{spread:1.9,up:2.0,gravity:.5,life:2.6,size:54,additive:true});
    p.events.sfx?.('discover',0);
    p.events.place?.(def.id);
    if(!opts.silent){
      const bonus=this.discovered.size===8?' · 解锁新翼迹「极光苍翠」！':
        this.discovered.size===12?' · 解锁新翼迹「云霞幻紫」！':
        this.discovered.size>=allLandmarkDefs.length?' · 森时山海全境踏遍！':'';
      p.events.notice?.('✦ 发现新地标 · '+def.name+'（巡礼印章 '+this.discovered.size+' / '+allLandmarkDefs.length+'）'+bonus);
    }
    return true;
  }
  update(t,dt){
    const p=this.park;
    if(!p.indoor){
      if(this.skyObj&&!p.soft){
        const floaters=this.skyObj.floaters;
        for(let i=0;i<floaters.length;i++){
          const f=floaters[i];
          f.mesh.position.y=f.baseY+Math.sin(t*.85+f.phase)*.48;
          f.mesh.rotation.y+=dt*.18;
        }
        if(this.skyObj.cloudRing)this.skyObj.cloudRing.rotation.y+=dt*.032;
      }
      if(this.bridgeObj){
        const bo=this.bridgeObj;
        if(!p.soft){
          bo.starOrb.rotation.y+=dt*.85;
          bo.starOrb.position.y=2.35+Math.sin(t*1.6)*.22;
          bo.astroA.rotation.z+=dt*.22;
          bo.astroB.rotation.y-=dt*.34;
          bo.cloudRing.rotation.y-=dt*.026;
        }
        bo.showerU.value=t<bo.showerUntil?clamp((bo.showerUntil-t)/15,0,1):0;
      }
    }
    // 飞行途中穿过上升风柱自动助推爬升（含中央山谷与开放世界 4 大区域风柱）
    if(p.flight.active&&p.flight.phase==='flying'&&!p.indoor&&!p.seated&&p.mode!=='sit'&&p.elapsed>this.updraftCooldown){
      let boosted=false;
      for(let i=0;i<updraftDefs.length;i++){
        const u=updraftDefs[i];
        const dx=p.x-u.x,dz=p.z-u.z;
        if(dx*dx+dz*dz<11.56&&p.y<u.targetAlt+6){
          this.updraftCooldown=p.elapsed+3.2;
          p.flight.nudge(12,false);
          p.delight.burst(p.x,p.y-.8,p.z,'#a6fce8',24,{spread:1.6,up:3.2,gravity:-.3,life:1.8,size:46,additive:true});
          p.events.sfx?.('updraft',1);
          p.events.notice?.('穿过上升风柱 · 清风助你高飞');
          boosted=true;break;
        }
      }
      if(!boosted){
        for(let i=0;i<OPEN_WORLD_UPDRAFTS.length;i++){
          const u=OPEN_WORLD_UPDRAFTS[i];
          const dx=p.x-u.x,dz=p.z-u.z;
          if(dx*dx+dz*dz<18.5&&p.y<(u.topY||42)+6){
            this.updraftCooldown=p.elapsed+3.2;
            p.flight.nudge(12,false);
            p.delight.burst(p.x,p.y-.8,p.z,'#a6fce8',24,{spread:1.6,up:3.2,gravity:-.3,life:1.8,size:46,additive:true});
            p.events.sfx?.('updraft',1);
            p.events.notice?.('穿过「'+u.name+'」· 清风助你扶摇高飞');
            break;
          }
        }
      }
    }
    if(this._teleportLock&&this._hasExitedLock(this._teleportLock))this._teleportLock=null;
    if(this._mustExitId&&this._hasExitedSanctuary(this._mustExitId))this._mustExitId=null;
    const layer=this._currentLayer();
    if(layer==='indoor'||!p.atlas||p.atlas.revision===-1){
      this._dwellId=null;this._dwellTime=0;
      if(layer==='indoor')this.activePlaceId=null;
      return;
    }
    if(this._teleportLock){
      this.activePlaceId=this._teleportLock.id;
      if(this._dwellId!==this._teleportLock.id){this._dwellId=null;this._dwellTime=0;}
      return;
    }
    const best=this._pickInnerCandidate(p.x,this._footY(),p.z,layer);
    this.activePlaceId=best?best.id:null;
    if(!best){
      this._dwellId=null;this._dwellTime=0;
      return;
    }
    if(this._mustExitId&&this._mustExitId!==best.id){
      this._dwellId=null;this._dwellTime=0;
      return;
    }
    if(this.discovered.has(best.id)){
      this._dwellId=best.id;this._dwellTime=0;
      this._mustExitId=best.id;
      return;
    }
    if(this._dwellId!==best.id){
      this._dwellId=best.id;
      this._dwellTime=0;
      return;
    }
    if(Number.isFinite(dt)&&dt>0){
      this._dwellTime+=dt;
      if(this._dwellTime>=DISCOVERY_DWELL_SECONDS){
        this._dwellTime=0;
        this.discover(best);
      }
    }
  }
}
