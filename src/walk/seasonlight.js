// SPDX-License-Identifier: MPL-2.0
// 同一个大气时钟供光、雨、植物、水纹、环境声取样。切换季节只保留数值，绝不持有上一套场景引用。
import {smooth,clamp,mix} from './atlas.js';

// 光照按季节、时段两维独立取色。天空、远山、低雾、透光、海面反射共用同一套线性混色输入。
// [天顶、天际、雾底、天空散射、地表回光、直射光、山谷暖雾、远山背光、亮度系数]
const daylightGrades=[null,
  [null,
    ['#618fae','#ffd5af','#f8d7c8','#ffdfd0','#767589','#ffe197','#ffd1b2','#979abd',.98],
    ['#337cb1','#b9e4e9','#bcd9d7','#fff1e6','#708e92','#ffefc4','#ffe5cb','#85bad1',1],
    ['#6366a3','#f9a891','#edb096','#ffe0cc','#786e8f','#ffd58e','#f9ae92','#726e98',1],
    ['#111d43','#506491','#374f71','#a9c9fb','#565f84','#e6f1ff','#405a78','#253159',1]],
  [null,
    ['#2585a4','#ffd2a5','#dbd9bf','#ffead1','#537e82','#ffdb96','#ffe2af','#75a6b1',1],
    ['#0960a8','#8ddbed','#90cbd7','#dcf6ff','#437877','#fff6d7','#bce4db','#5c9ec6',1.05],
    ['#48448a','#ff865d','#f9ab83','#ffdbbe','#62678a','#ffb85e','#ff9959','#66639a',1.04],
    ['#06122e','#215173','#1e4264','#86b8f5','#345465','#d4eaff','#2d5875','#0d2649',.97]],
  [null,
    ['#598cad','#ffc995','#efcdaf','#ffe4c9','#856c73','#ffc887','#ffcf9e','#8d86ac',.98],
    ['#3c77b1','#f0e4ce','#d2d8ce','#fff0d7','#887581','#ffde9f','#ffd8a7','#978bb2',.99],
    ['#474578','#ff9954','#e69973','#ffcfab','#585786','#ffb062','#fe9b5d','#655687',.94],
    ['#151c40','#675475','#414670','#9cb7e6','#6a577b','#e1eaff','#4b5176','#262347',1]],
  [null,
    ['#586f9a','#ffdfcc','#dedce3','#ffe2d6','#838aae','#ffcaab','#ffdcc4','#7a95b4',.95],
    ['#3986bd','#d9f1fc','#c6dfea','#e8f5ff','#839fc2','#fff3db','#d5edf4','#7eabc9',1],
    ['#52579a','#ffb58d','#cda5af','#ffcfbf','#70649a','#ffd99b','#ffc0aa','#6f74a7',.96],
    ['#0a183a','#395681','#284575','#8eb7eb','#475c8c','#bfdfff','#395473','#142746',.98]]
];

export function seasonalLight(season,light) {
  return (daylightGrades[season]||daylightGrades[1])[light]||daylightGrades[1][2];
}

export function localWeather(x,z){
  const grove=1-smooth(8,30,Math.hypot(x-87,z+82));
  const shore=Math.max(1-smooth(6,18,Math.hypot(x+74,z+52)),
                       1-smooth(12,33,Math.hypot(x+38,z-62)));
  const eaves=Math.max(1-smooth(1.7,3.5,Math.hypot(x-78,z+76)),
                       1-smooth(2.8,5.8,Math.hypot(x-105.5,z+86)));
  return {grove,shore,eaves};
}

// 每次主题/天气改变时才创建过渡。光色在线性空间混合，夜色的远山与云带不共用材质引用。
export function createDaylight(park,rig){
  const dome=rig.horizon.userData.skyUniforms,atmo=park.atmo;
  const colors=[dome.top.value,dome.bottom.value,dome.sunColor.value,rig.fill.color,rig.fill.groundColor,
    rig.key.color,park.scene.fog.color,atmo.mistColor.value,atmo.coolMist.value,atmo.sunColor.value,atmo.skyColor.value,park.scene.background];
  const values=[[rig.fill,'intensity'],[rig.key,'intensity'],[dome.night,'value'],[dome.dusk,'value'],
    [dome.twilight,'value'],[dome.milkyWay,'value'],[dome.winter,'value'],[dome.cloudShape,'value'],[atmo.night,'value'],[atmo.sssStrength,'value'],[atmo.rimStrength,'value']];
  const sun=dome.sun.value;
  const capture=()=>({colors:colors.map(c=>c.clone()),values:values.map(([o,k])=>o[k]),sun:sun.clone(),density:rig.baseFogDensity});
  let from=null,to=null,start=0;
  const clear=()=>{
    if(!to)return;
    for(let i=0;i<colors.length;i++)colors[i].copy(to.colors[i]);
    for(let i=0;i<values.length;i++)values[i][0][values[i][1]]=to.values[i];
    sun.copy(to.sun);atmo.sunDir.value.copy(sun);
    rig.baseFogDensity=to.density;
    from=to=null;
  };
  return {
    reset(){
      const prev=capture();clear();return prev;
    },
    capture,
    transition(previous){
      if(!previous||park.soft)return;
      from=previous;to=capture();start=park.elapsed||0;
      this.tick();
    },
    tick(){
      if(!from)return;
      const t=smooth(0,1.5,(park.elapsed||0)-start);
      if(t>=1||park.soft||(park.elapsed||0)<start){clear();return;}
      for(let i=0;i<colors.length;i++)colors[i].lerpColors(from.colors[i],to.colors[i],t);
      for(let i=0;i<values.length;i++)values[i][0][values[i][1]]=mix(from.values[i],to.values[i],t);
      sun.lerpVectors(from.sun,to.sun,t).normalize();
      atmo.sunDir.value.copy(sun);
      rig.baseFogDensity=mix(from.density,to.density,t);
    }
  };
}

export function advanceWeather(a,dt){
  const rain=a.weather===3, snow=a.weather===4, mist=a.weather===2;
  const approach=a.soft||!dt?1:1-Math.exp(-dt*3.6);
  a.wetAir=mix(a.wetAir,rain?1:snow?.67:mist?.52:0,approach);
  a.wetGround=mix(a.wetGround,rain?.68:a._afterRainFactor(),approach);
  if(!a.soft){
    a.windPhase=(a.windPhase+dt*(.77+.43*a.wetAir))%(Math.PI*200);
  }
  const gust=.48+.34*Math.sin(a.windPhase*.28)+.18*Math.sin(a.windPhase*.63+.8);
  a.windGain=a.soft?0:clamp(.70+.34*gust+.38*a.wetAir,.58,1.49);
  if(a.park?.atmo?.windGain)a.park.atmo.windGain.value=a.windGain;
}
