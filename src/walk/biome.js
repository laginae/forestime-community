// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {makeHorizon,fir,lightVeils,undergrowth} from './landscape.js';
import {createDaylight} from './seasonlight.js';
import {Batch, buildTree, tone, tint, TAU, rgb, makeSign, disposeGroup} from './geometry.js';
import {getTreeModelKey, normalizeStage} from './growth.js';
import {clamp, mix, smooth, random, track, terrain, floorY, riverS, lakeRadius, streamY, tileLength, monthText, dateText, houses} from './atlas.js';
import {nearGroundSanctuary,sanctuaryGroundY,atTeaPost,dayPostX} from './sanctuaries.js';
import {macroTerrainY,isOpenWorldRoad,OPEN_WORLD_BOUNDS,openWorldMask,terrainColorAt} from './openworld.js';

export const fields=[
  null,
  ['#8fbb69','#70ac57','#387654','#debc8e','#eab66b','#8fb753','#f9d1c4'],
  ['#6ba958','#79ab5c','#296649','#d4b17d','#e2aa59','#699b42','#fff7cf'],
  ['#c39b52','#b48244','#6c653c','#e7b67a','#f0ab58','#b46c2b','#ffdd88'],
  ['#e0f3f7','#d4e7f1','#b8d4e2','#c4c8bb','#ebd4a9','#91aab1','#ffffff']
];
const skies=[null,
  ['#508a9e','#ffdab4','#eddbc2','#ffeacd','#677781','#ffe4a8',1.90,2.32,.33],
  ['#347daf','#e8f4e8','#b6d5d5','#fff9ed','#859198','#fff0bf',2.03,2.44,.66],
  ['#514882','#ff9972','#efa084','#ffd6b5','#756789','#ffc37c',1.69,2.42,.24],
  ['#081731','#345370','#274664','#b6d5f4','#506284','#e3f2ff',1.06,1.31,.48]
];

function buildPrecipitation(park,weather,prof){
  if(weather!==3&&weather!==4)return null;
  const isRain=weather===3;
  const count=prof?(isRain?prof.rainCount:prof.snowCount):(park.quality===1?(isRain?140:100):park.quality===3?(isRain?640:440):park.quality===2?(isRain?520:360):(isRain?320:220));
  const rnd=random(isRain?8821:9937);
  const anchor=new Float32Array(count*3),seed=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    anchor[i*3]=(rnd()-.5)*28;
    anchor[i*3+1]=rnd()*18;
    anchor[i*3+2]=(rnd()-.5)*28;
    seed[i*2]=rnd()*TAU;
    seed[i*2+1]=.75+rnd()*.55;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(anchor,3));
  geo.setAttribute('aSeed',new T.BufferAttribute(seed,2));
  const eyeU={value:new T.Vector3()};
  const night=park.light===4;
  const grottoTopY=terrain(-37.0,-84.0,park.total)+7.9;
  const pavTopY=terrain(16.8,-11.5,park.total)+4.35;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    customProgramCacheKey:()=>'biome-precip-v2',
    uniforms:{
      clock:park.time,wind:park.atmo.windPhase,eye:eyeU,isRain:{value:isRain?1:0},
      grottoY:{value:grottoTopY},pavY:{value:pavTopY},
      col:{value:rgb(isRain?(night?'#9cc2de':'#dbeff7'):(night?'#cfe3f5':'#f5fbff'))},
      alpha:{value:isRain?(night?.42:.48):(night?.72:.82)}
    },
    vertexShader:`
      attribute vec2 aSeed;
      uniform float clock,wind,isRain,grottoY,pavY;
      uniform vec3 eye;
      varying float vA;
      void main(){
        vec3 span=vec3(28.,18.,28.);
        vec3 rel=position;
        float speed=isRain>.5?11.5*aSeed.y:1.55*aSeed.y;
        rel.y-=clock*speed;
        rel.x+=isRain>.5?-clock*1.25+.32*sin(wind):sin(wind*.75+aSeed.x)*1.25;
        rel.z+=isRain>.5?clock*.4:cos(wind*.62+aSeed.x)*.85;
        vec3 world=eye+mod(rel-eye+span*.5,span)-span*.5;
        // 严格遮蔽木屋、图书馆、水晶秘窟穹洞、溶洞大厅、茶亭、竹亭、温泉廊檐、海滨木屋与营地帐篷，绝不穿顶落雨/飘雪
        bool inHut=world.x>-17.4&&world.x<-6.6&&world.z>-39.5&&world.z<-25.5&&world.y<8.8;
        bool inLib=world.x>9.6&&world.x<20.4&&world.z>-69.5&&world.z<-55.5&&world.y<8.8;
        vec2 grottoD=world.xz-vec2(-37.8,-84.0);
        bool inGrotto=dot(grottoD,grottoD)<58.0&&world.x<-30.8&&world.y<grottoY;
        vec2 cavD=world.xz-vec2(-74.0,-92.0);
        bool inCavern=dot(cavD,cavD)<110.0&&world.x<-65.5&&world.y<11.2;
        vec2 pavD=world.xz-vec2(16.8,-11.5);
        bool inPav=dot(pavD,pavD)<18.5&&world.y<pavY;
        bool inBambooPav=abs(world.x-78.)<3.1&&abs(world.z+76.)<3.1&&world.y<9.3;
        bool inReading=(abs(world.x-105.6)<4.4&&abs(world.z+86.4)<3.3&&world.y<11.4);
        bool inHotEaves=world.x>52.0&&world.x<56.8&&world.z>-162.7&&world.z<-157.9&&world.y<16.1;
        bool inCampTent=(abs(world.x-16.5)<2.4&&abs(world.z+34.5)<2.4||abs(world.x-19.05)<1.3&&abs(world.z+36.05)<1.6)&&world.y<4.5;
        bool inCoast1=false;
        {
          vec2 d=world.xz-vec2(121.8,22.8);
          float cs=cos(-0.45),sn=sin(-0.45);
          vec2 loc=vec2(d.x*cs-d.y*sn,d.x*sn+d.y*cs);
          inCoast1=abs(loc.x)<2.55&&abs(loc.y)<2.55&&world.y<6.2;
        }
        bool inCoast2=false;
        {
          vec2 d=world.xz-vec2(118.8,43.2);
          float cs=cos(1.28),sn=sin(1.28);
          vec2 loc=vec2(d.x*cs-d.y*sn,d.x*sn+d.y*cs);
          inCoast2=abs(loc.x)<2.55&&abs(loc.y)<2.55&&world.y<6.2;
        }
        bool inCoast3=false;
        {
          vec2 d=world.xz-vec2(126.2,50.8);
          float cs=cos(0.62),sn=sin(0.62);
          vec2 loc=vec2(d.x*cs-d.y*sn,d.x*sn+d.y*cs);
          inCoast3=abs(loc.x)<2.55&&abs(loc.y)<2.55&&world.y<6.2;
        }
        vec4 mv=modelViewMatrix*vec4(world,1.);
        float d=-mv.z;
        vA=(inHut||inLib||inGrotto||inCavern||inPav||inBambooPav||inReading||inHotEaves||inCampTent||inCoast1||inCoast2||inCoast3)?0.:smoothstep(.8,2.6,d)*(1.-smoothstep(14.,24.,d));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((isRain>.5?55.:42.)/max(1.,d),1.5,isRain>.5?20.:12.);
      }`,
    fragmentShader:`
      uniform vec3 col;uniform float isRain,alpha;varying float vA;
      void main(){
        if(vA<.01)discard;
        vec2 uv=gl_PointCoord-.5;
        float s=0.;
        if(isRain>.5){
          float slant=uv.x+uv.y*.16;
          s=(1.-smoothstep(.03,.11,abs(slant)))*(1.-smoothstep(.22,.50,abs(uv.y)));
        }else{
          float d=length(uv)*2.;
          s=pow(max(0.,1.-d),1.6);
        }
        if(s<.02)discard;
        gl_FragColor=vec4(col,s*vA*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pts=new T.Points(geo,mat);
  pts.frustumCulled=false;pts.userData.ownMaterial=true;pts.userData.noOcclude=true;
  return {pts,eyeU};
}

export function lightRig(park) {
  const {scene,light,season}=park, p=skies[light],night=light===4;
  const prof=park.getQualityProfile?.();
  const winterNoon=season===4&&light===2;
  const sunrise = light===1, sunX=sunrise?-.43:.52;
  const sunDir = (light===3?new T.Vector3(-1,.287,-.31):
    new T.Vector3(sunX,light===2?.39:p[8]*.73,-1)).normalize();
  const horizon=makeHorizon(park,p,sunDir);
  const fill = new T.HemisphereLight(night?'#95bcea':p[3],winterNoon?'#8195a8':p[4],p[6]*(winterNoon?.92:1));
  const key = new T.DirectionalLight(p[5],winterNoon?2.08:p[7]);
  const dir=new T.Vector3(sunrise||light===3?-24:24,38*p[8]+12,light===3?-8:11);
  key.position.copy(dir);
  key.castShadow=prof?!!prof.shadows:park.quality!==1;
  key.shadow.mapSize.setScalar(prof?prof.shadowMapSize:(park.quality>=2?2048:1024));
  Object.assign(key.shadow.camera,{left:-26,right:26,bottom:-26,top:26,near:.6,far:112});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00038;key.shadow.normalBias=.045;
  scene.add(horizon,fill,key,key.target);

  const rig={
    horizon,fill,key,sunDir,precip:null,
    applyWeather(targetPark=park){
      const previous=rig.daylight?.reset()||park._lastSkySample;
      park._lastSkySample=null;
      const curProf=targetPark.getQualityProfile?.();
      const curLowQ=curProf?!curProf.shadows:targetPark.quality===1;
      const weather=targetPark.weatherChoice||0;
      const baseFog=night?.025:light===1?.0235:light===3?.0205:.0185;
      const fogMul=weather===1?.84:weather===2?1.46:weather===3?1.24:weather===4?1.15:weather===5?.90:1;
      const skyCol=weather===3?tint(p[2],night?'#1d3247':'#9eb5bf',.32):
        weather===2?tint(p[2],night?'#2c4864':'#dce8e7',.26):
        weather===5?tint(p[2],night?'#234060':'#cce8ee',.18):p[2];
      const fogColor=rgb(skyCol);
      const fogDensity=baseFog*fogMul;
      rig.baseFogDensity=fogDensity;
      targetPark.baseFogDensity=fogDensity;
      scene.background=fogColor;
      if(scene.fog&&scene.fog.isFogExp2){
        scene.fog.color.copy(fogColor);
        scene.fog.density=fogDensity;
      }else{
        scene.fog=new T.FogExp2(skyCol,fogDensity);
      }
      if(targetPark.flight?.map){
        targetPark.flight.map.groundFog=fogDensity;
      }
      // 冬日正午室外（weather=0）严格保持 0.98 曝光（verify-s5 硬不变量）
      const baseExp=night?1.18:light===3?1.10:light===1?1.10:winterNoon?.98:1.06;
      if(!targetPark.indoor){
        targetPark.renderer.toneMappingExposure=weather===3?baseExp*.94:weather===5&&!winterNoon?baseExp*1.02:baseExp;
      }
      if(targetPark.atmo){
        targetPark.atmo.sunDir.value.copy(sunDir);
        targetPark.atmo.sunColor.value.copy(rgb(p[5]));
        targetPark.atmo.skyColor.value.copy(rgb(night?'#8fbbe8':p[3]));
        const mistHex=night?(season===4?'#314e70':'#284664'):light===3?'#f69e6a':sunrise?'#f9d6a7':season===4?'#d5e9f0':'#c7e0dc';
        const coolHex=night?'#162d4e':light===3?'#624d84':sunrise?'#7da6bd':season===4?'#a0c6df':'#87b7cb';
        targetPark.atmo.mistColor.value.copy(rgb(weather===3?tint(mistHex,'#9eb4c2',.35):mistHex));
        targetPark.atmo.coolMist.value.copy(rgb(coolHex));
        const baseMist=curLowQ?.11:night?.36:light===3?.40:sunrise?.44:.25;
        targetPark.atmo.mistStrength.value=clamp(weather===1?baseMist*.78:weather===2?baseMist+.18:weather===3?baseMist+.10:weather===5?baseMist*.88:baseMist,.08,.62);
        targetPark.atmo.rimStrength.value=curLowQ?.12:night?.32:light===3?.34:sunrise?.26:.22;
        targetPark.atmo.sssStrength.value=curLowQ?.12:night?.14:weather===3?.12:light===3?.44:sunrise?.36:weather===5?.34:.28;
        const dappleMul=curProf?(curProf.dapple?(curProf.dappleStrength??1):.25):(curLowQ?.25:1);
        targetPark.atmo.dappleStrength.value=clamp((night?.14:weather===3?.10:light===2?.36:.30)*dappleMul,.06,.50);
        targetPark.atmo.night.value=night?1:0;
        if(targetPark.atmo.duskGlow)targetPark.atmo.duskGlow.value=light===3&&(curProf?curProf.duskGlow!==false:true)?1:0;
        if(targetPark.atmo.afterRain)targetPark.atmo.afterRain.value=weather===5?1:0;
        if(targetPark.atmo.rainRipples)targetPark.atmo.rainRipples.value=weather===3&&(curProf?curProf.waterRipples!==false:targetPark.quality!==1)?1:0;
      }
      fill.intensity=p[6]*(winterNoon?.92:1)*(weather===3?.92:weather===5?1.04:1);
      key.intensity=(winterNoon?2.08:p[7])*(weather===3?.74:weather===2?.86:weather===5?1.06:1);
      fill.color.set(night?'#95bcea':p[3]);
      key.color.set(p[5]);
      if(weather===3||weather===4){
        const amt=weather===3?.42:.25;
        fill.color.lerp(rgb('#a3c6de'),amt);
        key.color.lerp(rgb('#bed7ed'),amt);
      }
      rig.daylight??=createDaylight(park,rig);
      rig.daylight.transition(previous);
      if(rig.precip){
        rig.precip.pts.removeFromParent();
        rig.precip.pts.geometry.dispose();
        rig.precip.pts.material.dispose();
        rig.precip=null;
      }
      rig.precip=buildPrecipitation(targetPark,weather,curProf);
      if(rig.precip){
        scene.add(rig.precip.pts);
        rig.precip.pts.visible=!targetPark.soft;
        const eye=targetPark.camera?.position;
        if(eye)rig.precip.eyeU.value.copy(eye);
      }
    },
    update(x,y,z,time){
      rig.daylight.tick();
      horizon.position.set(x,y,z);
      if(rig.precip){
        // 室内外均保持渲染雨雪（由 GLSL inHut/inLib 剔除屋顶与室内），窗边静坐可赏窗外雨雪
        rig.precip.pts.visible=!park.soft;
        rig.precip.eyeU.value.set(x,y,z);
      }
      const tx=Math.round(x/1.6)*1.6,tz=Math.round(z/1.6)*1.6;
      if (key.target.position.x!==tx || key.target.position.z!==tz){
        key.target.position.set(tx,0,tz);key.position.copy(key.target.position).add(dir);
        park.shadows();
      }
    },
    dispose(){
      park._lastSkySample=rig.daylight.capture();
      disposeGroup(horizon);scene.remove(fill,key,key.target);key.shadow.dispose();
      if(rig.precip){rig.precip.pts.removeFromParent();rig.precip.pts.geometry.dispose();rig.precip.pts.material.dispose();rig.precip=null;}
    }
  };
  rig.applyWeather(park);
  return rig;
}

function plaza(x,z,total) {
  if(nearGroundSanctuary(x,z)) return true;
  if(total>=50 && Math.abs(-z-riverS(x))<4.55) return true;
  if(x<-3.6 && x>-19.3 && z<-21.2 && z>-40) return true;
  if(total>=365 && (lakeRadius(x,z)<1.12 || x<-6&&Math.abs(z+55)<4))return true;
  if(total>=1000 && x>6 && x<23 && z<-48 && z>-72)return true;
  return x>1 && x<8 && Math.abs(z+5.6)<3 || x<0 && x>-8 && z<1 && z>-5;
}

// 把树根和路灯附近的明暗直接烘入地面顶点，省电模式也保留层次。
function* shadeTile(park,group,k){
  const floor=group.children[0].geometry;
  const pos=floor.getAttribute('position'), ink=floor.getAttribute('color');
  const centres=[];
  for(let tile=k-1;tile<=k+1;tile++){
    const portion=park.map.chunks.get(tile);
    if(!portion)continue;
    for(const tree of portion.trees)centres.push([tree.x,tree.z,2.65*tree.scale,.44]);
    for(const sign of portion.signs)centres.push([dayPostX(sign.s),-sign.s,1.12,.33]);
  }
  const lamps=[];
  if(k===0){
    lamps.push([-3.14,-5.23]);
    if(park.total>=50)lamps.push([track(15)-1.87,-15]);
    if(park.total>=10)centres.push([track(6.6)+3.95,-6.6,1.9,.46]);
    lamps.push([-12,-27.45]);
  }
  if(k===1 && park.total>=1000)lamps.push([17.6,-57.84]);
  if(k>1&&k%2)lamps.push([track(k*40+3)-1.97,-k*40-3]);
  const values=new Map(),lit=park.light>=3;
  for(let j=0;j<pos.count;j++){
    if(j&&j%3072===0)yield;
    const x=pos.getX(j),z=pos.getZ(j);
    const key=Math.round(x*100)+(z+k*tileLength)*16000;
    let pair=values.get(key);
    if(!pair){
      let dim=1,glow=0;
      for(const [cx,cz,r,power] of centres){
        const dz=cz-z;
        if(Math.abs(dz)>r)continue;
        const d=((cx-x)*(cx-x)+dz*dz)/(r*r);
        if(d<1)dim*=1-(1-d)*(1-d)*power;
      }
      if(lit)for(const [cx,cz] of lamps){
        const d=((cx-x)**2+(cz-z)**2)/12.5;
        glow+=Math.max(0,1-d)**2*(park.light===4?.70:.26);
      }
      pair=[dim,glow];values.set(key,pair);
    }
    const [shade,g]=pair;
    ink.setXYZ(j,ink.getX(j)*shade+g,ink.getY(j)*shade+g*.54,ink.getZ(j)*shade+g*.065);
  }
}

function isGrass(x,z,total) {
  return Math.abs(x-track(-z))>1.7 && !plaza(x,z,total) && !(z>12&&isOpenWorldRoad(x,z));
}

function visualTerrainY(x,z,total) {
  let y=macroTerrainY(x,z,total);
  // 绯樱水镜、飞瀑水车潭与水晶秘窟仅作视觉盆地下沉，绝不改变物理通行高度；守恒 R11 48/48 与 104/104 步石
  const dm=Math.hypot(x+38.5,z+29.8);
  if(dm<7.2) y-=.74*smooth(7.1,6.2,dm);
  const dw=Math.hypot(x-16.0,z+21.0);
  if(dw<4.4) y-=.45*smooth(4.35,2.45,dw);
  const dwWheel=Math.hypot(x-21.35,z+20.15);
  if(dwWheel<3.4) y=Math.min(y,streamY-.12-.36*smooth(3.35,1.75,dwWheel));
  const dg=Math.hypot(x+37.0,z+84.0);
  if(dg<7.65) y-=.18*smooth(7.6,6.2,dg);
  return y;
}

// 同一条随机序列，步行/跳转同步执行，飞行可在未挂入场景的单个地块上分帧完成。
// 预备阶段只写局部几何与碰撞物，工作树、生态和可点击对象留到正式挂接时注册。
export function* terrainTileSteps(park,cell,prof,deferCover=false) {
  const {group:parent,k}=cell;
  const {total,season}=park, [grass,meadow,deep,soil,ochre,leaf,petal]=fields[season];
  const start=k*tileLength, b=new Batch(k*232+312);
  const inc=tileLength/40;
  let rand=b.rand;
  const stripX=OPEN_WORLD_BOUNDS.stripX;
  const inOpenZ=start<240;
  const inTransZ=start===240;
  // Align the trail and both verges with the same vertices as the sloping ground.
  // 在开放世界 Z 范围 [-240, 40] 内，左右最外 3 列平滑收束至精确世界坐标 x=±56，与 2D 开放世界区块无缝拼接；k=6 (s∈[240,280]) 平滑过渡至 tx±64。
  const offsets=[-64,-55,-50,-48,-46,-44,-42,-40,-38,-36,-34,-32,-30,-28,-26,-24,-22,-20,-18,-16,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2.05,-1.53,-1.1,-.46,0];
  offsets.push(...offsets.slice(0,-1).reverse().map(v=>-v));
  const lastIdx=offsets.length-1;
  let before=null;
  for(let i=0;i<=40;i++){
    if(i>1&&i%2===1)yield;
    const s=start+inc*i;
    const tx=track(s);
    const snapOuter=inOpenZ&&s<=240;
    const kTrans=inTransZ?smooth(240,280,s):0;
    const row=offsets.map((u,idx)=>{
      let x;
      if((snapOuter||inTransZ)&&idx<=2){
        const inner=tx-48;
        const snapX=idx===0?-stripX:mix(-stripX,inner,idx===1?.33:.67);
        x=inTransZ?mix(snapX,tx+u,kTrans):snapX;
      }else if((snapOuter||inTransZ)&&idx>=lastIdx-2){
        const inner=tx+48;
        const snapX=idx===lastIdx?stripX:mix(stripX,inner,idx===lastIdx-1?.33:.67);
        x=inTransZ?mix(snapX,tx+u,kTrans):snapX;
      }else{
        const verge=Math.abs(Math.abs(u)-1.53)<.02;
        x=tx+u+(verge?.13*Math.sin(s*3.12+u):0);
      }
      return [x,visualTerrainY(x,-s,total),-s];
    });
    // 主径边沿以连续的世界位置混合土色与草色，避免近看时出现两条笔直的色带。
    // 沿用原顶点、分块边界和随机流，不移动实际道路或地标。
    for(let j=0;j<row.length;j++){
      const d=Math.abs(offsets[j]);
      if(d>3)continue;
      const n=row[j],x=n[0],grain=.5+.26*Math.sin(x*1.74+s*.91)+.2*Math.cos(s*2.15-x);
      const green=tint(grass,meadow,clamp(.46+.19*Math.sin(s*.53+x*.28)+.27*Math.cos(x*.35-s*.14),0,1));
      const trail=tint(soil,ochre,.12+.14*grain);
      n.push(tone(tint(trail,green,smooth(.95,2.00,d+.26*(grain-.5))),.94+.055*grain));
    }
    if(before){
      for(let j=0;j<row.length-1;j++){
        const u=offsets[j], v=offsets[j+1], x=(row[j][0]+row[j+1][0])/2;
        const path=Math.abs((u+v)/2)<1.53;
        const rim=(Math.abs((u+v)/2)<2);
        const lateral=smooth(7,33,Math.abs(u));
        const river=total>=50&&Math.abs(s-riverS(x))<3.5;
        const coast=total>=365&&Math.abs(lakeRadius(x,-s)-1)<.09;
        const openRoad=(s<-10||s>118||Math.abs(x)>42)&&isOpenWorldRoad(x,-s);
        const crossing=openRoad||
          (x<track(s)&&x>-13.3&&Math.abs(s-(27.8+.2*x))<1.12)||
          (total>=365&&x<track(s)&&x>-11&&Math.abs(s-55)<1.15)||
          (total>=1000&&x>track(s)&&x<16&&Math.abs(s-(58.6-.15*x))<1.15);
        const wave=.46+.19*Math.sin(s*.53+x*.28)+.27*Math.cos(x*.35-s*.14);
        let c=path||crossing?tint(soil,ochre,.14+.1*rand()):tint(tint(grass,meadow,clamp(wave,0,1)),deep,lateral*.87);
        if(rim&&!path&&!crossing)c=tint(c,soil,.16);
        if(river||coast)c=tint(soil,'#817562',.49);
        const mx=(before[j][0]+row[j+1][0])*.5,mz=(before[j][2]+row[j+1][2])*.5,my=(before[j][1]+row[j+1][1])*.5;
        const owM=openWorldMask(mx,mz);
        let colorBlend=0;
        if(owM>0){
          colorBlend=Math.max(owM,smooth(52,55.2,Math.abs(mx)),mz>12?smooth(12,36,mz):0);
          const slope=Math.hypot((row[j+1][1]-row[j][1])/Math.max(.5,Math.abs(row[j+1][0]-row[j][0])),(row[j][1]-before[j][1])/inc);
          c=tint(c,terrainColorAt(mx,mz,my,slope,season,.5),colorBlend);
        }
        const baseShade=1-(path?.055:.105)*rand();
        const shade=colorBlend>0?mix(baseShade,.985+(rand()-.5)*.03,colorBlend):baseShade;
        const jit=colorBlend>0?mix(.04*rand()-.012,(rand()-.5)*.025,colorBlend):(.04*rand()-.012);
        if(!river&&!coast&&!crossing&&Math.max(Math.abs(u),Math.abs(v))<=3){
          const a=before[j],d=before[j+1],m=row[j],n=row[j+1];
          b.vertex(a[0],a[1],a[2],a[3]);b.vertex(d[0],d[1],d[2],d[3]);b.vertex(m[0],m[1],m[2],m[3]);
          b.vertex(m[0],m[1],m[2],m[3]);b.vertex(d[0],d[1],d[2],d[3]);b.vertex(n[0],n[1],n[2],n[3]);
        }else{
          b.tri(before[j],before[j+1],row[j],tone(c,shade));
          b.tri(row[j],before[j+1],row[j+1],tone(c,shade+jit));
        }
        // k=-1 南缘 z=+40 向下 1.2m 接缝裙边
        if(k===-1&&i===1){
          const a=before[j],d=before[j+1];
          b.quad(a,d,[d[0],d[1]-1.2,d[2]],[a[0],a[1]-1.2,a[2]],tone(c,.88));
        }
      }
      // x=±56 开放世界接缝向下 1.2m 防裂裙边
      if(snapOuter){
        for(const jEdge of [0,lastIdx]){
          const a=before[jEdge],d=row[jEdge];
          const emx=(a[0]+d[0])*.5,emz=(a[2]+d[2])*.5,emy=(a[1]+d[1])*.5;
          const ec=terrainColorAt(emx,emz,emy,.2,season,.5);
          b.quad(a,d,[d[0],d[1]-1.2,d[2]],[a[0],a[1]-1.2,a[2]],tone(ec,.88));
        }
      }
    }
    before=row;
  }
  yield;
  const floorMesh=b.mesh(parent,park.floorMaterial,false,true);
  if(floorMesh)floorMesh.userData.noOcclude=true;
  yield* shadeTile(park,parent,k);
  yield;
  // 飞行时地被本就不可见。只延迟白天的地被，保留夜间可见的萤光蘑菇。
  const cover=groundCoverSteps(park,cell,prof,rand);
  if(deferCover&&park.light<3)cell.waitingCover=cover;
  else yield* cover;
  // A distant fringe frames even an empty grove. It has no plaques and never counts as planted work.
  const pines=new Batch(k*89+309);
  rand=random(9183+k*3727);
  const pineCount=prof?prof.pineCount:(park.quality===1?95:park.quality===3?210:park.quality===2?185:170);
  for(let i=0;i<pineCount;i++){
    if(i&&i%22===0)yield;
    const s=start+rand()*tileLength;
    const x=track(s)+(rand()<.5?-1:1)*(11.5+Math.pow(rand(),1.3)*38);
    if(plaza(x,-s,total)||((s<-10||s>118||Math.abs(x)>42)&&isOpenWorldRoad(x,-s))||houses.some(h=>total>=h.unlock&&Math.abs(x-h.x)<8.67&&Math.abs(-s-h.z)<8.47))continue;
    if(total>=1000&&x>18&&x<29&&Math.abs(-s+64)<5.8)continue;
    if(park.map.chunks.get(k)?.trees.some(t=>(t.x-x)**2+(t.z+s)**2<7.5))continue;
    const y=macroTerrainY(x,-s,total),h=4.4+rand()*9.5, width=1.38+rand()*1.67;
    const mPine=openWorldMask(x,-s);
    const pineWinter=season===4||(mPine>.3&&y>8.5);
    const base=tint('#104d40',pineWinter?'#69879a':season===3?'#967834':'#4d8b55',rand()*.87);
    fir(pines,x,y,-s,h,width,base,pineWinter,k*263+i,Math.abs(x-track(s))<21&&park.quality!==1);
    cell.blocks.push({x,z:-s,r:.35,depth:undefined});
  }
  yield;
  const pineMesh=pines.mesh(parent,park.mat,prof?prof.tier>=2:park.quality>=2,true);
  if(pineMesh)pineMesh.userData.noOcclude=true;
}

function* groundCoverSteps(park,cell,prof,rand){
  const {group:parent,k}=cell,start=k*tileLength;
  const {total,season}=park,[grass,meadow,deep,soil,ochre,leaf,petal]=fields[season];
  const cover=new Batch(k*376+3980);
  const blades=prof?prof.grassBlades:(park.quality===1?960:park.quality===3?4800:park.quality===2?3850:2420);
  for(let i=0;i<blades;i++){
    if(i&&i%180===0)yield;
    const s=start+rand()*tileLength,x=track(s)+(rand()-.5)*(park.quality===1?32:48),y=macroTerrainY(x,-s,total);
    const dist=Math.abs(x-track(s));
    const mGrass=openWorldMask(x,-s);
    if(dist<1.64||plaza(x,-s,total)||((s<-10||s>118||Math.abs(x)>42)&&isOpenWorldRoad(x,-s))||(mGrass>.4&&y>9.0)||season===4&&rand()<.86)continue;
    const h=.105+rand()*.32, green=tint(leaf,deep,rand()*.71),wide=.025+rand()*.035;
    const c=rand()>.75 ? tint(green,'#fff883',.18) : green;
    for(let j=0;j<3;j++){
      const delta=j-1;
      cover.tri([x+delta*.055-wide,y-.052,-s],[x+delta*.055+wide,y-.052,-s],
        [x+delta*h*.44+.036,y+h*(1-.19*Math.abs(delta)),-s+delta*.13],tone(c,.85+rand()*.35),h*.20);
    }
    if(total>=25 && rand()<.115 && season!==4) {
      const color=rand()<.46?petal:rand()<.5?'#ffd473':'#c08dda';
      cover.ell(x,y+h,-s,.09,.065,.084,color,undefined,.046);
    }
  }
  yield;
  // 永久位置不与草叶、积雪、花瓣的随机流共用游标。
  rand=random(k*376+4312);
  for(let i=0;i<140;i++){
    const s=start+rand()*tileLength, x=track(s)+(rand()-.5)*3.1;
    if(total>=50&&Math.abs(s-21)<6) continue;
    const y=terrain(x,-s,total);
    cover.ell(x,y+.008,-s,.026+rand()*.08,.014,.043+rand()*.082,tint(soil,rand()>.5?'#815d43':'#ffecce',.27));
  }
  for(let i=0;i<155;i++){
    const s=start+rand()*tileLength,x=track(s)+(rand()<.5?-1:1)*(2.05+rand()*36);
    if(!isGrass(x,-s,total))continue;
    const y=macroTerrainY(x,-s,total);
    if(rand()>.55){
      const r=.10+rand()*.62;
      cover.ell(x,y-.035,-s,r,r*.72,r*.93,tint('#746d66',season===4?'#e2f6ff':'#d1c6af',rand()*.61),[rand(),rand(),.12]);
      if(season===4)cover.ell(x,y+r*.3,-s,r*.82,r*.51,r*.86,'#eefbff');
    }else{
      let green=season===4?'#b2c9c7':tint(deep,grass,.2+rand()*.61);
      const r=rand()*.446+.287;
      for(let j=-1;j<=1;j++) cover.ell(x+.53*j,y+.15,-s+rand()*.54,r*.83,r*(.64+rand()*.46),r*.88,
        tone(green,.87+rand()*.35),[0,rand(),0],.024);
    }
  }
  const verges=random(94+k*563);
  const mushGlow=new Batch(k*419+88);
  const evening=park.light>=3;
  const vergeCount=prof?prof.vergeItems:(park.quality===1?30:park.quality===3?112:park.quality===2?92:78);
  for(let j=0;j<vergeCount;j++){
    if(j%10===0)yield;
    const s=start+verges()*tileLength, x=track(s)+(1.87+Math.pow(verges(),1.66)*6)*(verges()<.5?1:-1);
    if(!isGrass(x,-s,total)||Math.abs(s-27)<1.8&&x<0)continue;
    const r=.21+verges()*.46;
    const y=terrain(x,-s,total);
    undergrowth(park,cover,x,y,-s,r,j+k*73);
    // 春夏草坡随风轻摇的蒲公英绒球
    if((season===1||season===2)&&j%4===0){
      for(let d=0;d<3;d++){
        const dx=x+(verges()-.5)*.45,dz=-s+(verges()-.5)*.45,h=.24+verges()*.20;
        cover.branch([dx,y,dz],[dx,y+h,dz],.008,.006,'#679948',3,.02);
        cover.ell(dx,y+h+.05,dz,.058,.058,.058,'#f7fcf4',undefined,.055);
      }
    }
    // 林荫树根旁生长的夜光小蘑菇（白天温润乳白，黄昏与夜晚泛出微弱萤绿光）
    if(season!==4&&j%9===1){
      for(let m=0;m<3;m++){
        const mx=x+(m-1)*.13,mz=-s+(m%2?.09:-.07),mh=.09+m*.025,mr=.065+m*.015;
        cover.tube(mx,y+mh*.5,mz,.016,mh,.012,'#dfd6be',5);
        if(evening)mushGlow.ell(mx,y+mh+.02,mz,mr,mr*.62,mr,m%2?'#82ffd4':'#a6f7ff');
        else cover.ell(mx,y+mh+.02,mz,mr,mr*.62,mr,'#f2e3c2');
      }
    }
  }
  if(mushGlow.p.length){
    const gm=mushGlow.mesh(parent,new T.MeshBasicMaterial({vertexColors:true}),false,false);
    if(gm){gm.userData.ownMaterial=true;gm.userData.noOcclude=true;}
  }
  yield;
  const details=cover.mesh(parent,park.mat,false,true);
  if(details)details.userData.noOcclude=true;
  cell.details=details;
  if(details&&cell.waitingCover)details.visible=false;
}

function waypost(park,parent,x,z,lines,primary,action){
  const y=floorY(x,z,park.total), yaw=x<track(-z)?.26:-.26;
  const b=new Batch();
  const shared=action.type==='day'&&atTeaPost(-z);
  if(!shared){
    b.box(x,y+.81,z,.139,1.99,.154,'#775036',[0,yaw,0]);
    b.tube(x,y+.113,z,.142,.364,.118,'#45382e',7);
  }
  b.box(x,y+1.453,z,1.827,lines.length>1?.78:.52,.175,'#583a2d',[0,yaw,0]);
  const roof=park.season===4?'#e3f3fc':'#563927';
  b.box(x,y+1.882,z,1.962,.111,.316,roof,[0,yaw,0]);
  for(const s of [-1,1])b.beam([x,y+.795,z],[x+s*.58*Math.cos(yaw),y+1.144,z-s*.58*Math.sin(yaw)],.06,.081,'#67402c');
  const plaqueMesh=b.mesh(parent,park.mat);
  if(plaqueMesh)plaqueMesh.userData.noOcclude=true;
  const signMesh=makeSign(parent,lines,[x+.123*Math.sin(yaw),y+1.453,z+.123*Math.cos(yaw)],yaw,1.773,!primary);
  park.hit(action,x,y+1.453,z,.969);
  const hitEntry=park.building?.hits?.[park.building.hits.length-1]||null;
  if(!shared)park.solid(x,z,.37);
  const solidEntry=shared?null:park.building?.blocks?.[park.building.blocks.length-1]||null;
  return {plaqueMesh,signMesh,hitEntry,solidEntry,x,y,z,yaw};
}

// 只修剪靠近建筑的枝梢。树干、编号牌和数据坐标不动。两档树冠采用同一条缓冲曲线。
function crownSpace(park,tree,key,geo){
  const {x,z,angle,scale,id}=tree;
  const home=houses.find(h=>park.total>=h.unlock&&Math.abs(x-h.x)<h.w+7&&Math.abs(z-h.z)<h.d+8.65);
  if(!home)return geo;
  const dx=home.x-x,dz=home.z-z;
  const libEastView=home.id==='library'&&dx<0&&Math.abs(dz)<home.d+2.4;
  const clearanceX=Math.abs(dx)-home.w-(libEastView?2.25:.83);
  const clearanceZ=Math.abs(dz)-home.d-(dz<0?2.68:.91);
  const alongX=libEastView||clearanceX>=clearanceZ;
  const gap=(alongX?clearanceX:clearanceZ)/scale;
  if((!libEastView&&gap<=.45)||gap>5.5)return geo;
  const name=key+'@'+id;
  if(park.models.has(name))return park.models.get(name);
  // 将朝向房子的世界轴转换到该树自身的坐标。预留足够的风动空间。
  const sx=alongX?Math.cos(angle)*Math.sign(dx):-Math.sin(angle)*Math.sign(dz);
  const sz=alongX?Math.sin(angle)*Math.sign(dx):Math.cos(angle)*Math.sign(dz);
  const trimmed=geo.clone(),pos=trimmed.getAttribute('position'),swayAttr=trimmed.getAttribute('sway');
  const safeGap=Math.max(.18,gap);
  const start=safeGap*(libEastView?.25:.48),soft=Math.max(.16,safeGap-start);
  const libDirectWindow=libEastView&&Math.abs(dx)<home.w+4.2&&Math.abs(dz)<2.8;
  if(libDirectWindow&&swayAttr){
    // 图书馆东窗正前的高树按三角形整片修高下层低枝（保留光洁原木树干与窗檐上方完整雪冠），杜绝拉伸漏斗或条纹
    for(let j=0;j+2<pos.count;j+=3){
      const isFoliage=swayAttr.getX(j)>.005||swayAttr.getX(j+1)>.005||swayAttr.getX(j+2)>.005;
      if(!isFoliage)continue;
      const y0=pos.getY(j),y1=pos.getY(j+1),y2=pos.getY(j+2);
      if(Math.min(y0,y1,y2)<3.45){
        pos.setXYZ(j,0,4.5,0);pos.setXYZ(j+1,0,4.5,0);pos.setXYZ(j+2,0,4.5,0);
      }
    }
  }
  for(let j=0;j<pos.count;j++){
    let px=pos.getX(j),py=pos.getY(j),pz=pos.getZ(j),d=px*sx+pz*sz;
    if(libEastView&&py>0.85&&py<3.85&&d>-0.2){
      const cut=Math.max(0,d-.18);
      pos.setXYZ(j,px-cut*sx,py,pz-cut*sz);
      continue;
    }
    if(d<=start)continue;
    const cut=d-(start+soft*Math.tanh((d-start)/soft));
    pos.setXYZ(j,px-cut*sx,py,pz-cut*sz);
  }
  trimmed.computeVertexNormals();trimmed.computeBoundingSphere();
  park.models.set(name,trimmed);return trimmed;
}

export function getTreeGeometry(park,tree,stage=3,far=false,variantPool=24){
  const st=normalizeStage(stage);
  const variant=tree.id%variantPool;
  const key=getTreeModelKey(tree.species,variant,far,st);
  if(!park.models.has(key)){
    park.models.set(key,buildTree(tree.species,park.season,variant,far,st));
  }
  return crownSpace(park,tree,key,park.models.get(key));
}

export function populateTile(park,parent,k,terrainReady=false) {
  const prof=park.getQualityProfile?.();
  if(!terrainReady){
    const terrain=terrainTileSteps(park,park.building,prof);
    while(!terrain.next().done){ /* 瞬移与地面模式在显示前构建完整地块 */ }
  }
  lightVeils(park,parent,k);
  const signs=park.building.airLabels=[];
  const variantPool=prof?.treeVariants||(park.quality===1?12:park.quality===3?36:park.quality===2?30:24);
  const section=park.map.chunks.get(k);
  const gv=park.groveView||null;
  if(gv)gv.beginChunk(parent,k,section?.trees?.length||0);
  const b=new Batch(440+k);
  const rarePos=[],rareCol=[],rareSeed=[],rareVis=[];
  if(section){
    for(const tree of section.trees) {
      const {x,z,scale,species,id}=tree, y=terrain(x,z,park.total);
      const rare=park.rareMap?.get(id)||0;
      const variant=id%variantPool;
      const initGrowth=gv?gv.resolveInitialTree(tree):{stage:3,visible:true};
      const initStage=initGrowth.visible?normalizeStage(initGrowth.stage):3;
      const nearGeo=getTreeGeometry(park,tree,initStage,false,variantPool);
      const farGeo=getTreeGeometry(park,tree,initStage,true,variantPool);
      const mesh=new T.Mesh(nearGeo,park.mat);
      mesh.userData.near=nearGeo;
      mesh.userData.far=farGeo;
      mesh.userData.shared=true;mesh.position.set(x,y,z);mesh.scale.setScalar(scale);
      mesh.rotation.y=tree.angle;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
      const yaw=x<track(-z)?Math.PI/2-.44:-Math.PI/2+.44;
      const dx=Math.sin(yaw)*.31,dz=Math.cos(yaw)*.31;
      if(!gv)b.box(x+dx,y+1.24,z+dz,.61,.34,.09,rare?'#8c6734':'#563c29',[0,yaw,0]);
      const signMesh=makeSign(parent,[(rare?'★ #':'# ')+(id+1)],[x+1.34*dx,y+1.24,z+1.34*dz],yaw,.59,false);
      signs.push(signMesh);
      const rarePrefix=rare===1?'✦ 星辉 · ':rare===2?'✦ 晨露 · ':rare===3?'✦ 金叶 · ':'';
      mesh.userData.action={type:'tree',id,rare,title:rarePrefix+namesFor(park,tree)};
      park.hit(mesh.userData.action,x,y+1.35,z,.89);
      const hitEntry=park.building?.hits?.[park.building.hits.length-1]||null;
      park.solid(x,z,.53);
      const solidEntry=park.building?.blocks?.[park.building.blocks.length-1]||null;
      let rareStart=-1,rareCount=0;
      if(rare&&park.quality!==1){
        rareStart=rareVis.length;
        rareCount=8;
        const rcol=rgb(rare===1?'#bfe3ff':rare===2?'#bff5e5':'#ffe47a');
        const rnd=random(id*991+13);
        for(let m=0;m<8;m++){
          const a=rnd()*TAU,rad=(.55+rnd()*1.55)*scale;
          rarePos.push(x+Math.cos(a)*rad,y+(2.2+rnd()*3.4)*scale,z+Math.sin(a)*rad);
          rareCol.push(rcol.r,rcol.g,rcol.b);
          rareSeed.push(rnd()*TAU);
          rareVis.push(1.0);
        }
      }
      if(gv){
        gv.registerTree(parent,{
          tree,mesh,signMesh,hitEntry,solidEntry,x,y,z,yaw,dx,dz,rare,variant,variantPool,
          rareStart,rareCount,
          initialStage:initGrowth.visible?initStage:-1,
          initialVisible:initGrowth.visible,
          getGeometryFn:(st,isFar)=>getTreeGeometry(park,tree,st,isFar,variantPool)
        });
      }
    }
    if(rarePos.length){
      const rg=new T.BufferGeometry();
      const posAttr=new T.Float32BufferAttribute(rarePos,3);
      const visAttr=new T.Float32BufferAttribute(rareVis,1);
      rg.setAttribute('position',posAttr);
      rg.setAttribute('color',new T.Float32BufferAttribute(rareCol,3));
      rg.setAttribute('aSeed',new T.Float32BufferAttribute(rareSeed,1));
      rg.setAttribute('aVis',visAttr);
      const rm=new T.ShaderMaterial({
        transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
        customProgramCacheKey:()=>'biome-rare-stars-v2',
        uniforms:{clock:park.time},
        vertexShader:`attribute float aSeed;attribute float aVis;uniform float clock;varying vec3 vCol;varying float vA;void main(){
          if(aVis<.05){vCol=vec3(0.);vA=0.;gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
          vCol=color;vec3 p=position;
          p.y+=.22*sin(clock*1.25+aSeed);p.x+=.12*cos(clock*.9+aSeed);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          vA=(.52+.42*sin(clock*2.4+aSeed*3.))*(1.-smoothstep(18.,44.,-mv.z))*aVis;
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(42./max(1.,-mv.z),2.,15.);}`,
        fragmentShader:`varying vec3 vCol;varying float vA;void main(){
          float d=length(gl_PointCoord-.5)*2.;
          float s=exp(-d*d*5.5)+pow(max(0.,1.-d),2.)*.45;
          if(s*vA<.01)discard;
          gl_FragColor=vec4(vCol,s*vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>}`
      });
      const rpts=new T.Points(rg,rm);rpts.userData.ownMaterial=true;rpts.userData.noOcclude=true;rpts.frustumCulled=false;
      parent.add(rpts);
      if(gv){
        const baseY=new Float32Array(rareVis.length);
        for(let i=0;i<baseY.length;i++)baseY[i]=rarePos[i*3+1];
        gv.registerRareParticles(parent,{points:rpts,posAttr,visAttr,baseY});
      }
    }
    for(const marker of section.signs) {
      const s=marker.s, x=dayPostX(s);
      if(park.total>=50&&s>15&&s<27)continue;
      const label=marker.first?monthText(marker.day):dateText(marker.day);
      const extra=marker.first ? dateText(marker.day)+' · '+marker.count+' 棵' :
        (marker.newWeek ? '周一 '+marker.week.slice(5).replace('-','/') : marker.count+' 棵');
      const wp=waypost(park,parent,x,-s,[label,extra],false,{type:'day',day:marker.day,title:dateText(marker.day)+'的林地'});
      signs.push(wp.signMesh);
      if(gv)gv.registerDaySign(parent,marker.day,wp);
    }
  }
  const length=park.map.length;
  if(Math.floor((length-1)/tileLength)===k)waypost(park,parent,track(length-1)+2.4,-length+1,['林径尽头','返回入口'],true,{type:'home',title:'回到林地入口'});
  const plaqueMesh=b.mesh(parent,park.mat);
  if(plaqueMesh)plaqueMesh.userData.noOcclude=true;
  park.vegetation?.populateChunk(parent,k,{season:park.season,light:park.light,total:park.total,qualityProfile:prof,map:park.map});
  if(gv)gv.finalizeChunk(parent,k);
  park.water?.populateChunk(parent,k,{season:park.season,light:park.light,weather:park.weatherChoice||0,qualityProfile:prof,total:park.total});
}
function namesFor(park,tree){return (park.atlas.names[tree.species]||'树')+'  ·  '+dateText(tree.day)+'  第 '+tree.ordinal+' 棵';}

