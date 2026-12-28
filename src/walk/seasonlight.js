// SPDX-License-Identifier: MPL-2.0
// 同一个大气时钟供光、雨、植物、水纹、环境声取样。切换季节只保留数值，绝不持有上一套场景引用。
import {smooth,clamp,mix} from './atlas.js';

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
    rig.key.color,park.scene.fog.color,atmo.mistColor.value,atmo.coolMist.value,atmo.sunColor.value,atmo.skyColor.value];
  const values=[[rig.fill,'intensity'],[rig.key,'intensity'],[dome.night,'value'],[dome.dusk,'value'],
    [dome.twilight,'value'],[dome.milkyWay,'value'],[atmo.night,'value'],[atmo.sssStrength,'value'],[atmo.rimStrength,'value']];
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
      const t=smooth(0,1.2,(park.elapsed||0)-start);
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
