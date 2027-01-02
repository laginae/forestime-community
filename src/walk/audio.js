// SPDX-License-Identifier: MPL-2.0
import {sanctuaryZ, clamp, dwellings, lakeRadius, riverS, smooth} from './atlas.js';
import {localWeather} from './seasonlight.js';

// 六列依次是风、鸟鸣与虫声、水、炉火、雨、轻琴。只在用户开启环境音后加载录音。
export const soundscapes = [
  {name:'随景而变',info:'风随飞行与海拔变化，白天疏落鸟鸣，夜间虫声轻起；走近飞瀑、营地篝火、木屋或云端浮岛时，水声、炉火与空灵微响自然接替。',levels:[66,44,73,78,0,0]},
  {name:'林间清晨',info:'微风拂过树梢，远处的鸟偶尔应和，适合开启新一天的专注。',levels:[62,68,0,0,0,0]},
  {name:'溪水潺潺',info:'小溪与飞瀑从身边流过，偶尔听见一点林间鸟鸣。',levels:[42,25,82,0,0,0]},
  {name:'雨落窗前',info:'隔窗听雨，只有柔和的风与雨滴，没有惊雷。',levels:[27,0,0,0,77,0]},
  {name:'围炉小憩',info:'炉火轻轻噼啪，窗外落着细雨，温暖安静。',levels:[22,0,0,87,24,0]},
  {name:'林间轻琴',info:'随晨昏与季节变换调性的原创轻琴乐句，搭配柔和空间混响与温润底垫。',levels:[30,14,0,0,0,82]}
];
const tracks=['wind','birds','insects','brook','waves','hearth','rain','piano'];
const amount=x=>clamp(Number.isFinite(x)?x:0,0,100);
const origin={x:0,z:0,total:0,light:2,season:1};
const cutoff=[3700,5250,3700,6350,4300,5500,5250,6500];
const rate=[.91,.94,.753,.913,.89,.937,.908,1];
const slots=[43,50,57,64,71,78];

// 四种光景调性的原创轻琴乐句：清晨明亮、白天温润、黄昏怀旧、星夜空灵。
const suites={
  dawn:[
    [48,55,64,67,74,72], [45,52,60,67,71,69], [41,53,60,64,69,76], [43,55,62,67,74,71],
    [48,55,62,67,72,76], [45,57,64,67,72,69], [41,53,60,67,69,72], [43,55,62,64,67,74]
  ],
  day:[
    [48,55,64,67,72,69], [43,55,62,67,64,62], [45,52,60,64,69,72], [41,53,60,67,64,60],
    [50,57,65,69,72,76], [40,52,59,67,64,62], [41,53,60,64,69,67], [43,50,62,60,55,62],
    [48,55,60,64,67,64], [47,55,62,67,69,72], [45,52,60,64,67,62], [41,53,60,62,64,60]
  ],
  dusk:[
    [45,52,60,64,67,71], [41,53,60,64,69,67], [48,55,62,64,67,72], [43,50,59,64,67,62],
    [50,57,60,64,69,67], [46,53,60,62,65,69], [41,53,57,64,67,60], [43,55,60,62,67,64]
  ],
  night:[
    [45,57,64,72,76,71], [41,53,64,69,72,67], [48,55,67,74,76,72], [43,55,62,71,74,67],
    [50,57,65,72,76,74], [45,52,64,69,72,67], [41,53,60,67,72,69], [48,55,64,71,72,67]
  ]
};
const rhythm=[
  [0,.79,1.52,3.2,4.38,5.16], [0,1.07,1.87,4.21,5.46], [0,.68,2.23,3.04,4.86,6.03],
  [0,.96,1.72,3.97], [0,.7,1.62,2.84,3.74,5.61]
];

export function levelsFor(park,index,levels,t,animalGate=1){
  const [wind,life,water,hearth,rain,piano]=levels.map(n=>amount(n)/100);
  const {x=0,z=0,season=1,light=2,total=0}=park;
  const auto=index===0, room=!!park.indoor;
  const atWindow=park.seated==='window'||park.seated==='west';
  const air=clamp(park.flight?.air||0,0,1);
  const skyHeight=park.onSkyIsland?1:air*smooth(3,22,park.y||0);
  const speed=air*smooth(0,22,Math.max(0,park.flight?.speed||0));
  const night=auto&&light===4;
  const high=skyHeight;
  const falls=1-smooth(2.5,17,Math.hypot(x-21.5,z-sanctuaryZ(-22.2)));
  const mirror=1-smooth(2.5,13,Math.hypot(x+38.5,z-sanctuaryZ(-29.8)));
  const grotto=1-smooth(2.5,14,Math.hypot(x+37.0,z-sanctuaryZ(-84.0)));
  const cliff=1-smooth(3.0,16,Math.hypot(x-37.0,z-sanctuaryZ(-92.0)));
  const wtree=1-smooth(3.0,18,Math.hypot(x+38.0,z-sanctuaryZ(-112.0)));
  const meadow=1-smooth(3.0,16,Math.hypot(x-37.5,z-sanctuaryZ(-38,'meadow')));
  const {grove,shore,eaves}=localWeather(x,z);
  const rainDepth=auto?clamp((park.atmosphere?.wetAir??Number(park.weatherChoice===3)),0,1):0;
  const windy=auto?park.atmosphere?.windGain??1:1;
  const spring=1-smooth(1,14,Math.hypot(x-82.8,z+75.6));
  const creek=Math.max(falls,mirror*.45,spring*.53,total>=50?1-smooth(1.1,16.4,Math.abs(-z-riverS(x))):0);
  const lake=total>=365?1-smooth(1,2.24,lakeRadius(x,z)):0;
  const breeze=.947+.061*Math.sin(t*.18)+.044*Math.sin(t*.31+1.26)+meadow*.12+cliff*.16;
  // 从门廊到屋内、再到窗台，沿门窗距离连续调节室外环境声和低通。只作用于随景模式。
  const site=room?(dwellings[park.room]||dwellings.hut):null;
  const windowSide=room?Math.abs(x-site.x):0;
  const atPane=room?(atWindow?1:smooth(2.15,4.42,windowSide)*(1-smooth(1.55,2.92,Math.abs(z-site.z)))):0;
  const byDoor=room?1-smooth(.35,2.35,Math.hypot(x-site.x,z-site.z-site.d)):0;
  const aperture=auto&&room?Math.max(.55*atPane,.84*byDoor):1;
  const open=auto&&room ? .13+.87*aperture : 1;
  const movement=.077*air+.34*speed+(park.onSkyIsland?.16:0)+cliff*.10;
  const wildlife=life*clamp(animalGate,0,1)*(1-.797*high)*open*(1-.65*grotto);
  const near=auto?(1-.7*high)*(room?0:1):1;
  let porch=0,campPan=0;
  if(auto&&!room&&high<.5){
    for(const site of Object.values(dwellings)){
      if(total<site.unlock)continue;
      const d=Math.hypot(x-site.x,z-site.z-site.d);
      porch=Math.max(porch,.51*(1-smooth(.1,3.8,d))*(1-high*2));
    }
    const campD=Math.hypot(x-16.5,z-sanctuaryZ(-34.5));
    const camp=1-smooth(1.2,10.5,campD);
    if(camp>0){
      porch=Math.max(porch,.82*camp*(1-high*2));
      const ang=Math.atan2(16.5-x,sanctuaryZ(-34.5)-z)-(park.yaw||0);
      campPan=clamp(Math.sin(ang)*.42,-.42,.42);
    }
  }
  const glow=auto?(room?(atWindow?.554:park.seated==='fire'?1:.848):porch):1;
  const bank=clamp(park.flight?.bank||0,-1,1);
  const waterPan=auto?(falls>.35?clamp(Math.sin(Math.atan2(21.5-x,sanctuaryZ(-22.2)-z)-(park.yaw||0))*.36,-.36,.36):
    clamp(.26*(z+riverS(x))/13,-.22,.22)*Math.sin(park.yaw||0)):.043;
  const balance=[
    wind*(breeze*open*(1-.796*porch)*(.88+.12*windy)+movement),
    night?0:wildlife*.535*(auto?(season===4?.39:light===3?.65:1):1),
    night&&season!==4?wildlife*(season===2?.237:.13)*(.73+.24*Math.sin(.31*t)):0,
    water*near*(auto?creek:1)*.84,water*near*(auto?Math.max(lake,shore*(season===4?.04:.29)):0)*.911,
    hearth*glow, rain*.843*(auto?(.48+.52*aperture)*(.49+.51*rainDepth+.13*grove+.05*shore)*(1-.28*eaves):1),piano
  ];
  const power=Math.sqrt(balance.reduce((sum,v)=>sum+v*v,0));
  const trim=.4/Math.sqrt(1+Math.max(0,power*power-.66)*.68);
  return {
    amplitudes:balance.map(v=>trim*v),
    windRate:.875+.083*air+.156*speed+(park.onSkyIsland?.08:0)+cliff*.07,
    windPan:.106*Math.sin(t*.198)-.086*bank*air,
    windCutoff:(auto&&room?1280+1850*aperture:light===4?2570:3510)+479*speed+cliff*380,
    rainCutoff:auto?1580+(2890+1190*grove-1910*eaves-810*shore)*aperture:5250,
    rainRate:auto?.90+.058*grove-.093*eaves-.06*shore:.908,
    rainPan:auto?.15*Math.sin((park.yaw||0)+.52)*aperture:0,
    waterPan,heatPan:room?-.095:campPan||.028,dawn:index===1,
    reverbCutoff:room?1850:grotto>.35?3950:high>.5?3550:2650,
    reverbWet:room?.22:grotto>.35?.58:high>.5||wtree>.4||cliff>.4?.44:.30,
    ethereal:auto&&(park.onSkyIsland||high>.65||!!park.seated||grotto>.4||wtree>.4||cliff>.4)
  };
}

function joinLoop(buffer){
  const count=Math.min(Math.floor(buffer.length*.19),Math.round(buffer.sampleRate*2.25));
  const end=buffer.length-count;
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const pcm=buffer.getChannelData(channel);
    for(let i=0;i<count;i++){
      const phase=(i/(count-1))*Math.PI*.5;
      pcm[end+i]=pcm[end+i]*Math.cos(phase)+pcm[i]*Math.sin(phase);
    }
  }
  return count/buffer.sampleRate;
}

// 合成温润自然的林谷/木屋立体声空间脉冲响应，无外部依赖且离线渲染可复现。
function buildImpulse(ctx){
  const rate=ctx.sampleRate,len=Math.round(rate*2.25);
  const buf=ctx.createBuffer(2,len,rate);
  let s=18273645;
  const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s/4294967296)*2-1;};
  for(let ch=0;ch<2;ch++){
    const data=buf.getChannelData(ch);
    let lp=0;
    for(let i=0;i<len;i++){
      const u=i/len;
      const env=Math.pow(1-u,2.85)*smooth(0,.012,u);
      lp=lp*.55+rnd()*.45;
      data[i]=lp*env*.52;
    }
  }
  return buf;
}

function buildNoise(ctx){
  const rate=ctx.sampleRate,len=Math.round(rate*.22);
  const buf=ctx.createBuffer(1,len,rate),d=buf.getChannelData(0);
  let s=918273;
  for(let i=0;i<len;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;d[i]=(s/4294967296)*2-1;}
  return buf;
}

function buildLoopNoise(ctx,seconds=4.0,pink=false,seed=314159){
  const sr=ctx.sampleRate,len=Math.max(1024,Math.round(sr*seconds));
  const buf=ctx.createBuffer(2,len,sr);
  let s=seed>>>0;
  const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s/4294967296)*2-1;};
  for(let ch=0;ch<2;ch++){
    const d=buf.getChannelData(ch);
    let b0=0,b1=0,b2=0;
    for(let i=0;i<len;i++){
      const w=rnd();
      if(pink){
        b0=.997*b0+w*.029;
        b1=.985*b1+w*.032;
        b2=.950*b2+w*.048;
        d[i]=clamp((b0+b1+b2+w*.06)*2.4,-1,1);
      }else d[i]=w*.65;
    }
    // Crossfade tail for clickless loop
    const fade=Math.min(Math.floor(len*.12),Math.round(sr*.45));
    for(let i=0;i<fade;i++){
      const u=i/Math.max(1,fade-1);
      d[len-fade+i]=d[len-fade+i]*(1-u)+d[i]*u;
    }
  }
  return buf;
}

const _regionWeightScratch={coast:0,hotspring:0,wetland:0,ruins:0,bamboo:0};

// 计算五大开放世界特色声场权重（优先使用 park.getRegionWeights，离线/单测时自动用坐标距离兜底，复用 scratch 零分配）
function computeRegionSoundWeights(park){
  const hasFlightField=park&&'flight' in park;
  const x=park?.x||0,z=park?.z||0,y=hasFlightField?((park.flight?.active||park.skyPlace||park.onSkyIsland)?(park.y||0):0):(park?.y||0);
  const out=_regionWeightScratch;
  if(typeof park?.getRegionWeights==='function'){
    const w=park.getRegionWeights(x,z,y);
    if(w&&typeof w==='object'){
      out.coast=clamp(w.coast||0,0,1);
      out.hotspring=clamp(w.hotspring||0,0,1);
      out.wetland=clamp(w.wetland||0,0,1);
      out.ruins=clamp(w.ruins||0,0,1);
      out.bamboo=clamp(w.bamboo||0,0,1);
      return out;
    }
  }
  const near=(cx,cz,rIn,rOut)=>1-smooth(rIn,rOut,Math.hypot(x-cx,z-cz));
  out.coast=Math.max(near(132,34,26,64),smooth(105,134,x)*smooth(0,30,z));
  out.hotspring=near(56,-158,24,62);
  out.wetland=near(-38,62,24,58);
  out.ruins=near(-96,-158,24,58);
  out.bamboo=near(78,-76,18,46);
  return out;
}

function streamContext(){
  try{return new AudioContext({sampleRate:32000,latencyHint:'playback'});}
  catch{return new AudioContext();}
}

export class WoodlandAudio{
  constructor(){
    this.enabled=false;this.volume=32;this.suspended=false;
    this.ctx=null;this.offline=false;this.closed=false;this.setupId=0;
    this.preset=0;this.levels=soundscapes[0].levels.slice();
    this.place=origin;this.random=Math.random;
    this.wake=()=>this.resume();
    this._sfxCool=new Map();this._activeVoices=0;this._lastSfxMs=0;this._activeNodes=new Set();this._nodeCleanups=new Map();this.quiet=0;
    this._regionPinkBuf=null;this._regionWhiteBuf=null;
    // v1.31 companion & wildlife procedural audio gates (strictly Web Audio — never touches OS volume)
    this.companionAudioEnabled=true;
    this.animalSoundEnabled=true;
    this.quietMode=false;
    this.wildlifeAudioMode='full';
    this.duckLevel=0;
    this.reminderActive=false;
    this._animalSourceCool=new Map();
    this._animalNodes=new Set();
    this._animalCleanups=new Map();
    this._activeAnimalCalls=0;
    this._activeAnimalSteps=0;
    this._lastAnimalCallMs=0;
    this._animalMetrics={companionPlayed:0,wildlifePlayed:0,suppressed:0,lastEvent:null,lastReason:''};
    // v1.33 leisure procedural audio gates (strictly Web Audio — never touches OS volume)
    this.leisureSoundEnabled=true;
    this.leisureActive=false;
    this._leisureCool=new Map();
    this._leisureNodes=new Set();
    this._leisureCleanups=new Map();
    this._leisureMetrics={played:0,suppressed:0,lastEvent:null,lastReason:''};
  }
  _wildlifeAmbientScale(){
    if(!this.animalSoundEnabled)return 0;
    if(this.wildlifeAudioMode==='off')return 0;
    if(this.wildlifeAudioMode==='reduced')return .45;
    if(this.wildlifeAudioMode==='ambient-only')return .65;
    return 1;
  }
  _effectiveDuck(){
    return this.reminderActive?1:clamp(this.duckLevel||0,0,1);
  }
  _applyDuck(){
    const ctx=this.ctx;
    if(!ctx||this.closed||!this.duckGain)return;
    const t=ctx.currentTime;
    const eff=this._effectiveDuck();
    const target=eff>=.99?0:clamp(1-eff,0,1);
    const g=this.duckGain.gain;
    g.cancelScheduledValues(t);
    if(target<=.0001){
      this._stopAnimalNodes('all');
      this.stopLeisureAudio();
      g.setTargetAtTime(0,t,.018);
      g.setValueAtTime(0,t+.09);
    }else{
      g.setTargetAtTime(target,t,.065);
    }
  }
  setDuck(level=0){
    const next=clamp(Number(level)||0,0,1);
    if(Math.abs(next-this.duckLevel)<1e-4)return;
    this.duckLevel=next;
    this._applyDuck();
  }
  setReminderActive(active){
    const next=!!active;
    if(next===this.reminderActive)return;
    this.reminderActive=next;
    if(next){
      this._stopAnimalNodes('all');
      this.stopLeisureAudio();
    }
    this._applyDuck();
  }
  setCompanionAudio(opts={}){
    if(opts.enabled!==undefined)this.companionAudioEnabled=!!opts.enabled;
    if(opts.soundEnabled!==undefined)this.animalSoundEnabled=!!opts.soundEnabled;
    if(opts.quietMode!==undefined)this.quietMode=!!opts.quietMode;
    if(typeof opts.wildlifeMode==='string'&&['full','reduced','ambient-only','off'].includes(opts.wildlifeMode)){
      this.wildlifeAudioMode=opts.wildlifeMode;
    }
    if(this.quietMode||!this.companionAudioEnabled||!this.animalSoundEnabled){
      this._stopAnimalNodes('companion');
    }
    if(this.quietMode){
      this.stopLeisureAudio();
    }
    if(!this.animalSoundEnabled||this.wildlifeAudioMode==='off'||this.wildlifeAudioMode==='ambient-only'){
      this._stopAnimalNodes('wildlife');
    }
    if(!this.animalSoundEnabled){
      this._stopAnimalNodes('all');
    }
    if(this.ctx&&!this.closed&&this.enabled&&!this.suspended&&this.ctx.state==='running'){
      this.update(this.place);
    }
  }
  setQuietMode(value){this.setCompanionAudio({quietMode:!!value});}
  setAnimalSoundEnabled(value){this.setCompanionAudio({soundEnabled:!!value});}
  setWildlifeAudioMode(mode){this.setCompanionAudio({wildlifeMode:mode});}
  _trackAnimalNode(node,owner,isCall,cleanup){
    const entry={node,owner,isCall,cleanup};
    this._animalNodes.add(entry);
    this._animalCleanups.set(node,entry);
    node.onended=()=>{
      if(this._animalCleanups.get(node)!==entry)return;
      this._animalNodes.delete(entry);
      this._animalCleanups.delete(node);
      if(isCall)this._activeAnimalCalls=Math.max(0,this._activeAnimalCalls-1);
      else this._activeAnimalSteps=Math.max(0,this._activeAnimalSteps-1);
      cleanup();
    };
  }
  _stopAnimalNodes(filterOwner='all'){
    for(const entry of Array.from(this._animalNodes)){
      if(filterOwner!=='all'&&entry.owner!==filterOwner)continue;
      this._animalNodes.delete(entry);
      this._animalCleanups.delete(entry.node);
      entry.node.onended=null;
      if(entry.isCall)this._activeAnimalCalls=Math.max(0,this._activeAnimalCalls-1);
      else this._activeAnimalSteps=Math.max(0,this._activeAnimalSteps-1);
      try{entry.node.stop();}catch{}
      try{entry.cleanup();}catch{try{entry.node.disconnect();}catch{}}
    }
    if(filterOwner==='all'){
      this._activeAnimalCalls=0;
      this._activeAnimalSteps=0;
    }
  }
  getAnimalAudioMetrics(){
    return {
      activeAnimalNodes:this._animalNodes.size,
      activeAnimalCalls:this._activeAnimalCalls,
      activeAnimalSteps:this._activeAnimalSteps,
      companionEventsPlayed:this._animalMetrics.companionPlayed,
      wildlifeEventsPlayed:this._animalMetrics.wildlifePlayed,
      suppressedCount:this._animalMetrics.suppressed,
      lastEvent:this._animalMetrics.lastEvent,
      lastReason:this._animalMetrics.lastReason,
      quietMode:this.quietMode,
      animalSoundEnabled:this.animalSoundEnabled,
      companionAudioEnabled:this.companionAudioEnabled,
      wildlifeAudioMode:this.wildlifeAudioMode,
      duckLevel:this._effectiveDuck(),
      reminderActive:this.reminderActive
    };
  }
  setLeisureAudio(opts={}){
    if(opts.soundEnabled!==undefined)this.leisureSoundEnabled=!!opts.soundEnabled;
    if(opts.active!==undefined)this.leisureActive=!!opts.active;
    if(!this.leisureSoundEnabled||opts.active===false||this.quietMode||this.reminderActive){
      this.stopLeisureAudio();
    }
  }
  _trackLeisureNode(node,cleanup){
    const entry={node,cleanup};
    this._leisureNodes.add(entry);
    this._leisureCleanups.set(node,entry);
    this._activeVoices++;
    node.onended=()=>{
      if(this._leisureCleanups.get(node)!==entry)return;
      this._leisureNodes.delete(entry);
      this._leisureCleanups.delete(node);
      this._activeVoices=Math.max(0,this._activeVoices-1);
      cleanup();
    };
  }
  stopLeisureAudio(){
    for(const entry of Array.from(this._leisureNodes)){
      this._leisureNodes.delete(entry);
      this._leisureCleanups.delete(entry.node);
      entry.node.onended=null;
      this._activeVoices=Math.max(0,this._activeVoices-1);
      try{entry.node.stop();}catch{}
      try{entry.cleanup();}catch{try{entry.node.disconnect();}catch{}}
    }
    this._leisureCool.clear();
  }
  getLeisureAudioMetrics(){
    return {
      activeLeisureNodes:this._leisureNodes.size,
      playedCount:this._leisureMetrics.played,
      suppressedCount:this._leisureMetrics.suppressed,
      lastEvent:this._leisureMetrics.lastEvent,
      lastReason:this._leisureMetrics.lastReason,
      soundEnabled:this.leisureSoundEnabled,
      leisureActive:this.leisureActive,
      quietMode:this.quietMode,
      reminderActive:this.reminderActive,
      duckLevel:this._effectiveDuck()
    };
  }
  get waiting(){return !!(this.ctx&&this.enabled&&this.volume>0&&!this.suspended&&this.ctx.state!=='running');}
  configure(index,levels){
    this.preset=Number.isInteger(index)&&index>=0&&index<soundscapes.length?index:0;
    const source=Array.isArray(levels)&&levels.length===6?levels:soundscapes[this.preset].levels;
    this.levels=source.map(amount);
    this.update(this.place);
  }
  init(context){
    if(this.ctx||this.closed)return;
    const ctx=this.ctx=context||streamContext();
    this.offline=!!context;this.targets=new WeakMap();
    this.channels=new Map();this.playing=new Set();
    this.master=ctx.createGain();this.master.gain.value=0;
    this.duckGain=ctx.createGain();
    const effDuck=this._effectiveDuck();
    this.duckGain.gain.value=effDuck>=.99?0:clamp(1-effDuck,0,1);
    const guard=ctx.createDynamicsCompressor();
    guard.threshold.value=-8;guard.knee.value=6;guard.ratio.value=4.5;
    guard.attack.value=.008;guard.release.value=.30;
    this.master.connect(this.duckGain);this.duckGain.connect(guard);guard.connect(ctx.destination);
    this.guard=guard;

    // 立体声空间混响总线：让轻琴、古琴、吉他、风铃和远空鸟鸣拥有空气纵深
    this.reverbIn=ctx.createGain();this.reverbIn.gain.value=1;
    this.convolver=ctx.createConvolver();this.convolver.buffer=buildImpulse(ctx);
    this.reverbFilter=ctx.createBiquadFilter();
    this.reverbFilter.type='lowpass';this.reverbFilter.frequency.value=2650;
    this.reverbWet=ctx.createGain();this.reverbWet.gain.value=.30;
    this.reverbIn.connect(this.convolver);
    this.convolver.connect(this.reverbFilter);
    this.reverbFilter.connect(this.reverbWet);
    this.reverbWet.connect(this.master);
    this.noiseBuf=buildNoise(ctx);

    for(const [i,name] of tracks.entries()){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.frequency.value=cutoff[i];filter.Q.value=-3;
      const volume=ctx.createGain(),pan=ctx.createStereoPanner();volume.gain.value=0;
      filter.connect(pan);pan.connect(volume);volume.connect(this.master);
      this.channels.set(name,{i,name,filter,volume,pan,send:null});
    }
    this.phrase=-1;this.nextBird=0;this.nextChord=0;this.nextWhisper=0;this.bar=0;
    this.nextRegionGrain=0;
    this.regionSynth=null;
    if(!this.offline)this._initRegionSynth();
  }
  _initRegionSynth(){
    const ctx=this.ctx;
    if(!ctx||this.regionSynth)return;
    this.regionSynth={
      surf:{name:'surf',bufKind:'pink',filterType:'lowpass',freq:360,q:.7,panVal:.18,active:false,zeroSince:null,src:null,filter:null,gain:null,pan:null,revSend:null},
      pineWind:{name:'pineWind',bufKind:'pink',filterType:'bandpass',freq:760,q:1.4,panVal:-.12,active:false,zeroSince:null,src:null,filter:null,gain:null,pan:null,revSend:null},
      springFlow:{name:'springFlow',bufKind:'white',filterType:'bandpass',freq:1750,q:2.2,panVal:.14,active:false,zeroSince:null,src:null,filter:null,gain:null,pan:null,revSend:null},
      ruinsWind:{name:'ruinsWind',bufKind:'pink',filterType:'bandpass',freq:285,q:3.2,panVal:-.08,active:false,zeroSince:null,src:null,filter:null,gain:null,pan:null,revSend:null},
      bambooLeaves:{name:'bambooLeaves',bufKind:'white',filterType:'bandpass',freq:2350,q:1.8,panVal:.10,active:false,zeroSince:null,src:null,filter:null,gain:null,pan:null,revSend:null}
    };
  }
  _activateRegionLayer(layer,t){
    const ctx=this.ctx;
    if(!ctx||!layer||layer.active)return;
    let buf;
    if(layer.bufKind==='pink'){
      if(!this._regionPinkBuf)this._regionPinkBuf=buildLoopNoise(ctx,4.2,true,51923);
      buf=this._regionPinkBuf;
    }else{
      if(!this._regionWhiteBuf)this._regionWhiteBuf=buildLoopNoise(ctx,3.6,false,87317);
      buf=this._regionWhiteBuf;
    }
    const src=ctx.createBufferSource();
    src.buffer=buf;src.loop=true;
    const filter=ctx.createBiquadFilter();
    filter.type=layer.filterType;filter.frequency.value=layer.freq;filter.Q.value=layer.q;
    const gain=ctx.createGain();gain.gain.value=0;
    const pan=ctx.createStereoPanner();pan.pan.value=layer.panVal;
    src.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(this.master);
    const revSend=ctx.createGain();revSend.gain.value=.25;
    pan.connect(revSend);revSend.connect(this.reverbIn);
    src.start(t);
    layer.src=src;layer.filter=filter;layer.gain=gain;layer.pan=pan;layer.revSend=revSend;
    layer.active=true;layer.zeroSince=null;
  }
  _deactivateRegionLayer(layer){
    if(!layer||!layer.active)return;
    if(layer.gain)this.targets?.delete(layer.gain.gain);
    if(layer.filter)this.targets?.delete(layer.filter.frequency);
    try{layer.src?.stop();}catch{}
    try{layer.src?.disconnect();}catch{}
    try{layer.filter?.disconnect();}catch{}
    try{layer.gain?.disconnect();}catch{}
    try{layer.pan?.disconnect();}catch{}
    try{layer.revSend?.disconnect();}catch{}
    layer.src=layer.filter=layer.gain=layer.pan=layer.revSend=null;
    layer.active=false;layer.zeroSince=null;
  }
  _driveRegionLayer(layer,weight,targetGain,targetFreq,t,gainFade,freqFade){
    if(!layer)return;
    if(weight>.01&&targetGain>.0001){
      if(!layer.active)this._activateRegionLayer(layer,t);
      layer.zeroSince=null;
      this.approach(layer.gain.gain,targetGain,t,gainFade);
      if(targetFreq>0)this.approach(layer.filter.frequency,targetFreq,t,freqFade);
    }else if(layer.active){
      this.approach(layer.gain.gain,0,t,.45);
      if(layer.zeroSince===null)layer.zeroSince=t;
      else if(t-layer.zeroSince>=5.0)this._deactivateRegionLayer(layer);
    }
  }
  _updateRegionSynth(park,t){
    const rs=this.regionSynth;
    if(!rs||!this.ctx)return;
    const room=!!park?.indoor;
    const atWindow=park?.seated==='window'||park?.seated==='west';
    const air=clamp(park?.flight?.air||0,0,1);
    const open=room?(atWindow?.32:.08):1;
    const altAtten=1-air*smooth(14,42,park?.y||0)*.72;
    const scale=open*altAtten*(this.preset===0?1:.38);
    const w=computeRegionSoundWeights(park);
    const waterSlider=amount(this.levels[2])/100;
    const windSlider=amount(this.levels[0])/100;
    const lifeSlider=amount(this.levels[1])/100;
    const waterMul=waterSlider<=0.001?0:Math.max(.35,waterSlider);
    const windMul=windSlider<=0.001?0:Math.max(.35,windSlider);

    // 1. 海滨潮汐海浪（慢周期浪涌调制）
    const tide=.52+.48*Math.sin(t*.78)+.18*Math.sin(t*1.31+1.2);
    const surfGain=w.coast*scale*waterMul*.145*(.55+.45*clamp(tide,0,1));
    this._driveRegionLayer(rs.surf,w.coast,surfGain,240+460*clamp(tide,0,1),t,.45,.45);

    // 2. 雪山松风 + 温泉细流
    const hsSwell=.76+.24*Math.sin(t*.43+.8);
    const pineGain=w.hotspring*scale*windMul*.082*hsSwell;
    const springGain=w.hotspring*scale*waterMul*.048*(.82+.18*Math.sin(t*1.9));
    this._driveRegionLayer(rs.pineWind,w.hotspring,pineGain,620+260*hsSwell,t,.55,.65);
    this._driveRegionLayer(rs.springFlow,w.hotspring,springGain,0,t,.45,0);

    // 3. 古老遗迹峡谷穿风
    const ruinsSwell=.68+.32*Math.sin(t*.36+2.1);
    const ruinsGain=w.ruins*scale*windMul*.095*ruinsSwell;
    this._driveRegionLayer(rs.ruinsWind,w.ruins,ruinsGain,230+145*ruinsSwell,t,.55,.65);

    // 4. 幽深竹海翠竹沙沙 + 山泉滴沥
    const bambooGain=w.bamboo*scale*windMul*.052*(.75+.25*Math.sin(t*.62));
    this._driveRegionLayer(rs.bambooLeaves,w.bamboo,bambooGain,0,t,.55,0);

    // 5. 萤火湿地夏夜虫鸣蛙韵 & 温泉水滴/竹海清泉偶发粒子音（严守语音上限）
    const lifeGate=this._wildlifeAmbientScale();
    if(this._activeVoices<10&&!room&&altAtten>.35&&t>=this.nextRegionGrain){
      const night=(park?.light||2)>=3,winter=(park?.season||1)===4;
      if(w.wetland>.35&&lifeSlider>.05&&lifeGate>.01&&!winter&&this._effectiveDuck()<.5){
        this.nextRegionGrain=t+(night?1.6:3.2)+this.random()*2.2;
        const ctx=this.ctx;
        const osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner();
        const isChirp=night||this.random()>.35;
        osc.type='sine';
        const baseF=isChirp?(3450+this.random()*780):(420+this.random()*110);
        osc.frequency.setValueAtTime(baseF,t);
        if(!isChirp)osc.frequency.exponentialRampToValueAtTime(baseF*1.28,t+.14);
        const dur=isChirp?.18:.22;
        const vol=w.wetland*scale*lifeSlider*lifeGate*(isChirp?.018:.024);
        pan.pan.value=(this.random()-.5)*.78;
        g.gain.setValueAtTime(.0001,t);
        g.gain.linearRampToValueAtTime(vol,t+.025);
        g.gain.exponentialRampToValueAtTime(.0001,t+dur);
        osc.connect(g);g.connect(pan);pan.connect(this.master);
        this._activeVoices++;
        this._trackNode(osc,()=>{this._activeVoices=Math.max(0,this._activeVoices-1);osc.disconnect();g.disconnect();pan.disconnect();});
        osc.start(t);osc.stop(t+dur+.02);
      }else if((w.bamboo>.4||w.hotspring>.4)&&waterSlider>.05){
        this.nextRegionGrain=t+2.4+this.random()*2.8;
        const ctx=this.ctx;
        const osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner();
        osc.type='sine';
        const f=w.hotspring>w.bamboo?(640+this.random()*280):(860+this.random()*340);
        osc.frequency.setValueAtTime(f,t);
        osc.frequency.exponentialRampToValueAtTime(f*1.38,t+.09);
        const vol=Math.max(w.bamboo,w.hotspring)*scale*waterSlider*.018;
        pan.pan.value=(this.random()-.5)*.56;
        g.gain.setValueAtTime(.0001,t);
        g.gain.linearRampToValueAtTime(vol,t+.012);
        g.gain.exponentialRampToValueAtTime(.0001,t+.14);
        osc.connect(g);g.connect(pan);pan.connect(this.reverbIn);pan.connect(this.master);
        this._activeVoices++;
        this._trackNode(osc,()=>{this._activeVoices=Math.max(0,this._activeVoices-1);osc.disconnect();g.disconnect();pan.disconnect();});
        osc.start(t);osc.stop(t+.16);
      }
    }
  }
  async load(c){
    if(c.ready)return c.ready;
    const ctx=this.ctx;
    const startPhase=c.name==='piano'||c.name==='birds'?0:this.random();
    c.ready=(async()=>{
      const response=await fetch('./'+c.name+'.ogg',{cache:'no-store',credentials:'omit'});
      if(!response.ok)throw new Error('缺失环境音轨 '+c.name);
      const bytes=await response.arrayBuffer();
      if(ctx!==this.ctx)return;
      const decoded=await ctx.decodeAudioData(bytes);
      if(ctx!==this.ctx)return;
      c.buffer=decoded;
      if(c.name==='birds'||c.name==='piano'){
        if(!c.send&&this.reverbIn){
          c.send=ctx.createGain();c.send.gain.value=c.name==='piano'?.55:.28;
          c.volume.connect(c.send);c.send.connect(this.reverbIn);
        }
        return;
      }
      const node=c.loop=ctx.createBufferSource();
      node.buffer=decoded;node.loop=true;
      node.loopStart=joinLoop(decoded);node.loopEnd=decoded.duration;
      node.playbackRate.value=rate[c.i];
      node.connect(c.filter);
      node.start(ctx.currentTime,node.loopStart+startPhase*(decoded.duration-node.loopStart));
    })().catch(error=>{c.failed=true;throw error;});
    return c.ready;
  }
  listen(install){
    if(this.offline||typeof window==='undefined')return;
    for(const name of ['pointerdown','keydown']){
      if(install)window.addEventListener(name,this.wake,true);
      else window.removeEventListener(name,this.wake,true);
    }
  }
  resume(){
    const ctx=this.ctx;
    if(!ctx||this.closed||this.suspended||!this.enabled||this.offline)return;
    if(ctx.state==='running'){this.listen(false);return;}
    this.listen(true);
    ctx.resume().then(()=>{if(ctx===this.ctx&&ctx.state==='running')this.listen(false);}).catch(()=>{});
  }
  async switch(on,volume){
    if(this.closed)return false;
    const version=++this.setupId;
    this.volume=amount(volume);this.enabled=!!on;
    if(!on){this.apply();return true;}
    try{
      this.init();
      for(const c of this.channels.values())if(c.failed){c.ready=null;c.failed=false;}
      this.apply();
      const scene=levelsFor(this.place,this.preset,this.levels,this.ctx.currentTime,this._wildlifeAmbientScale());
      const jobs=[];
      for(const c of this.channels.values())if(scene.amplitudes[c.i]>.0001)jobs.push(this.load(c));
      await Promise.all(jobs);
      if(version===this.setupId&&!this.closed)this.update(this.place);
      return true;
    }catch{
      if(version!==this.setupId||this.closed)return true;
      this.enabled=false;this.apply();return false;
    }
  }
  _trackNode(node,cleanup){
    this._activeNodes.add(node);
    this._nodeCleanups.set(node,cleanup);
    node.onended=()=>{
      this._activeNodes.delete(node);
      this._nodeCleanups.delete(node);
      cleanup();
    };
  }
  _stopTransientNodes(){
    this._stopAnimalNodes('all');
    this.stopLeisureAudio();
    for(const n of this._activeNodes){
      n.onended=null;
      const cleanup=this._nodeCleanups.get(n);
      this._nodeCleanups.delete(n);
      try{n.stop();}catch{}
      if(cleanup){try{cleanup();}catch{}}
      else{try{n.disconnect();}catch{}}
    }
    this._activeNodes.clear();
    this._nodeCleanups.clear();
    this._activeVoices=0;
  }
  apply(){
    const ctx=this.ctx;if(!ctx||this.closed)return;
    clearTimeout(this.quiet);this.quiet=0;
    const audible=this.enabled&&!this.suspended&&this.volume>0;
    const t=ctx.currentTime,out=this.master.gain;
    out.cancelScheduledValues(t);
    if(audible){
      if(this.regionSynth){
        for(const layer of Object.values(this.regionSynth)){
          if(!layer?.active||!layer.gain)continue;
          layer.gain.gain.cancelScheduledValues(t);
          this.targets.delete(layer.gain.gain);
        }
      }
      out.setTargetAtTime(this.volume/100,t,.089);
      this.resume();this.update(this.place);
    }else{
      this.listen(false);
      this._sfxCool.clear();
      this._stopTransientNodes();
      if(this.regionSynth){
        for(const layer of Object.values(this.regionSynth)){
          if(!layer?.active||!layer.gain)continue;
          this.targets.delete(layer.gain.gain);
          layer.gain.gain.cancelScheduledValues(t);
          layer.gain.gain.setTargetAtTime(0,t,.018);
          layer.gain.gain.setValueAtTime(0,t+.12);
        }
      }
      out.setTargetAtTime(0,t,.021);out.setValueAtTime(0,t+.148);
      if(!this.offline)this.quiet=setTimeout(()=>{
        this.quiet=0;
        if(this.ctx===ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});
      },186);
    }
  }
  hush(value){this.suspended=!!value;this.apply();}
  approach(param,v,t,fade){
    const last=this.targets.get(param);
    if(last!==undefined&&Math.abs(v-last)<.00005&&v!==0)return;
    if(v===last)return;
    this.targets.set(param,v);param.setTargetAtTime(v,t,fade);
  }
  play(c,t,offset,seconds,pitch,level,pan){
    const ctx=this.ctx,node=ctx.createBufferSource(),gain=ctx.createGain(),position=ctx.createStereoPanner();
    node.buffer=c.buffer;node.playbackRate.value=pitch;position.pan.value=pan;
    const out=gain.gain,end=t+seconds/pitch;
    out.setValueAtTime(0,t);out.linearRampToValueAtTime(level,t+.018);
    out.setValueAtTime(level,end-.16);out.linearRampToValueAtTime(0,end);
    node.connect(gain);gain.connect(position);position.connect(c.filter);
    this.playing.add(node);
    node.onended=()=>{node.disconnect();gain.disconnect();position.disconnect();this.playing.delete(node);};
    node.start(t,offset,seconds);node.stop(end+.016);
  }
  // 极轻的温润暖底垫（用于林间轻琴段落与云端空灵呼吸）
  playPad(t,midi,dur,vol=.022){
    const ctx=this.ctx;if(!ctx||this.offline)return;
    const freq=440*2**((midi-69)/12);
    const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=580;
    const g=ctx.createGain();
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(vol,t+1.65);
    g.gain.setValueAtTime(vol,t+dur-2.2);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    lp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
    let remaining=2;
    for(const detune of [-4,4]){
      const osc=ctx.createOscillator();
      osc.type='triangle';osc.frequency.value=freq;osc.detune.value=detune;
      osc.connect(lp);
      this._trackNode(osc,()=>{
        osc.disconnect();
        if(--remaining<=0){lp.disconnect();g.disconnect();}
      });
      osc.start(t);osc.stop(t+dur+.05);
    }
  }
  birds(c,t,early){
    if(this.nextBird===0)this.nextBird=t+1.85+this.random()*2.3;
    if(t+.15<this.nextBird)return;
    this.phrase=(this.phrase+1+Math.floor(this.random()*7))%8;
    this.play(c,t+.15,this.phrase*4,3.999,.855+this.random()*.12,.83+this.random()*.16,(this.random()-.5)*.71);
    this.nextBird=t+(early?7.9:13.8)+this.random()*(early?7.4:13.2);
  }
  piano(c,t,park){
    if(t+.34<this.nextChord)return;
    const at=Math.max(t+.26,this.nextChord);
    const light=park?.light||2,season=park?.season||1;
    const pool=light===4||season===4?suites.night:light===3||season===3?suites.dusk:light===1?suites.dawn:suites.day;
    const notes=pool[this.bar%pool.length];
    const steps=rhythm[(this.bar+Math.floor(this.bar/8)*2)%rhythm.length];
    const velocity=[.66,.44,.49,.59,.43,.34];
    const calm=light===4?1.18:1;
    for(let j=0;j<steps.length;j++){
      const midi=notes[j],sample=clamp(Math.round((midi-slots[0])/7),0,slots.length-1);
      const duration=5.929;
      const rubato=(this.random()-.4)*.11;
      this.play(c,at+steps[j]*calm+Math.max(0,rubato),sample*6,duration,2**((midi-slots[sample])/12),
        velocity[j]*(.86+this.random()*.18)*(light===4?.86:1),clamp((midi-59)*.014,-.28,.28));
    }
    if(this.bar%2===0){
      const level=this.channels.get('piano')?.volume.gain.value||0;
      if(level>.03)this.playPad(at,notes[0]+12,7.2,Math.min(.026,level*.12));
    }
    this.bar++;
    this.nextChord=at+(light===4?8.4:7.15)+this.random()*.95+(this.bar%4===0?1.45:0);
  }
  // 云端浮岛或林间静坐时的极轻遥远风铃泛音（不喧宾夺主）
  etherealWhisper(t){
    if(this.offline)return;
    if(this.nextWhisper===0){this.nextWhisper=t+7+this.random()*6;return;}
    if(t<this.nextWhisper)return;
    this.nextWhisper=t+13+this.random()*11;
    const notes=[72,74,76,79,81,84];
    const f=440*2**((notes[Math.floor(this.random()*notes.length)]-69)/12);
    const ctx=this.ctx,osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner();
    osc.type='sine';osc.frequency.value=f;pan.pan.value=(this.random()-.5)*.7;
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(.024,t+.08);
    g.gain.exponentialRampToValueAtTime(.0001,t+2.6);
    osc.connect(g);g.connect(pan);pan.connect(this.reverbIn);pan.connect(this.master);
    this._trackNode(osc,()=>{osc.disconnect();g.disconnect();pan.disconnect();});
    osc.start(t);osc.stop(t+2.65);
  }
  mix(park,t){
    const s=levelsFor(park,this.preset,this.levels,t,this._wildlifeAmbientScale());
    if(this.reverbFilter)this.approach(this.reverbFilter.frequency,s.reverbCutoff,t,.8);
    if(this.reverbWet)this.approach(this.reverbWet.gain,s.reverbWet,t,.8);
    if(s.ethereal)this.etherealWhisper(t);
    this._updateRegionSynth(park,t);
    for(const c of this.channels.values()){
      const level=s.amplitudes[c.i];
      if(level>0&&!c.buffer&&!c.ready)this.load(c).catch(()=>{});
      if(!c.buffer)continue;
      const active=level>.0001;
      this.approach(c.volume.gain,level,t,active?.58:.26);
      if(!active)continue;
      switch(c.name){
        case 'wind':
          this.approach(c.loop.playbackRate,s.windRate,t,.77);
          this.approach(c.filter.frequency,s.windCutoff,t,.57);
          this.approach(c.pan.pan,s.windPan,t,.65);
          break;
        case 'birds':this.birds(c,t,s.dawn);break;
        case 'rain':
          this.approach(c.filter.frequency,s.rainCutoff,t,.55);
          this.approach(c.loop.playbackRate,s.rainRate,t,.9);
          this.approach(c.pan.pan,s.rainPan,t,.56);
          break;
        case 'brook':case 'waves':this.approach(c.pan.pan,s.waterPan,t,.67);break;
        case 'hearth':this.approach(c.pan.pan,s.heatPan,t,.75);break;
        case 'piano':this.piano(c,t,park);break;
      }
    }
  }
  update(park){
    this.place=park||origin;
    const ctx=this.ctx;
    if(!ctx||this.closed||!this.enabled||this.suspended||this.volume<=0||ctx.state!=='running')return;
    this.mix(this.place,ctx.currentTime);
  }
  // 随地表材质变化的轻柔脚步声（泥土草径 / 木桥木屋 / 冬日积雪）
  playStep(surface='earth'){
    const ctx=this.ctx;
    if(!ctx||this.closed||!this.enabled||this.suspended||this.volume<=0||ctx.state!=='running'||!this.noiseBuf)return;
    const t=ctx.currentTime+.005;
    const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
    const bp=ctx.createBiquadFilter();bp.type='bandpass';
    const g=ctx.createGain();
    const jitter=.9+this.random()*.2;
    if(surface==='wood'){
      bp.frequency.value=320*jitter;bp.Q.value=2.4;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.042,t+.008);
      g.gain.exponentialRampToValueAtTime(.0001,t+.075);
    }else if(surface==='snow'){
      bp.frequency.value=2150*jitter;bp.Q.value=1.2;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.034,t+.016);
      g.gain.exponentialRampToValueAtTime(.0001,t+.12);
    }else{
      bp.frequency.value=780*jitter;bp.Q.value=1.5;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.032,t+.012);
      g.gain.exponentialRampToValueAtTime(.0001,t+.095);
    }
    src.connect(bp);bp.connect(g);g.connect(this.master);
    this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
    src.start(t,this.random()*.06,.14);src.stop(t+.15);
  }
  // v1.31 动物生态与伙伴程序化微声：区分室内爪垫与室外落叶声，单声源冷却 + 全局防齐鸣，绝不触碰系统音量
  playPetStep(surface='indoor',opts={}){
    const kind=surface==='indoor'||surface==='wood'||surface==='rug'?'paw-indoor':
      surface==='snow'?'paw-snow':'paw-outdoor';
    return this.playAnimalCue(kind,{owner:'companion',sourceId:opts.sourceId||'companion-step',...opts});
  }
  playAnimalCue(kind,opts={}){
    const owner=opts.owner||(kind==='paw-indoor'||kind==='paw-outdoor'||kind==='paw-snow'||kind==='sill-land'||kind==='cat-purr'||kind==='cat-chirp'?'companion':'wildlife');
    const isCall=kind==='cat-purr'||kind==='cat-chirp'||kind==='chickadee'||kind==='squirrel'||kind==='deer-call';
    const reject=(reason)=>{
      this._animalMetrics.suppressed++;
      this._animalMetrics.lastReason=reason;
      return {played:false,reason};
    };
    const ctx=this.ctx;
    if(this.closed)return reject('closed');
    if(this.reminderActive||this._effectiveDuck()>=.95)return reject('reminder-or-coach');
    if(!this.animalSoundEnabled)return reject('sound-disabled');
    if(owner==='companion'&&(this.quietMode||!this.companionAudioEnabled))return reject('companion-quiet');
    if(owner==='wildlife'&&(this.wildlifeAudioMode==='off'||this.wildlifeAudioMode==='ambient-only'))return reject('wildlife-muted');
    if(isCall&&this._effectiveDuck()>=.5)return reject('reading-ducked');
    if(!ctx||!this.enabled||this.suspended||this.volume<=0||ctx.state!=='running')return reject('audio-off');

    const nowMs=Number.isFinite(opts.nowMs)?opts.nowMs:performance.now();
    const sourceId=String(opts.sourceId||(owner+':'+kind));
    const defaultCool=isCall?(owner==='companion'?1600:(this.wildlifeAudioMode==='reduced'?6500:3800)):(owner==='companion'?260:480);
    const cooldownMs=Number.isFinite(opts.cooldownMs)?Math.max(120,opts.cooldownMs):defaultCool;
    const lastSrc=this._animalSourceCool.get(sourceId)||0;
    if(nowMs-lastSrc<cooldownMs)return reject('source-cooldown');
    if(isCall){
      // 全局防齐鸣：近距离动物叫声任意时刻最多 1 声，且不同声源间至少隔 1.4 秒
      const chorusGap=this.wildlifeAudioMode==='reduced'?2400:1450;
      if(this._activeAnimalCalls>=1||nowMs-this._lastAnimalCallMs<chorusGap)return reject('anti-chorus');
    }else if(this._activeAnimalSteps>=2){
      return reject('step-limit');
    }
    if(this._activeVoices>=12)return reject('voice-limit');

    const dist=Number.isFinite(opts.distance)?Math.max(0,opts.distance):2;
    const distAtten=clamp(1-smooth(3.5,24,dist),0,1);
    if(distAtten<=.04)return reject('too-far');

    this._animalSourceCool.set(sourceId,nowMs);
    if(this._animalSourceCool.size>48){
      for(const [k,ts] of this._animalSourceCool){
        if(nowMs-ts>20000)this._animalSourceCool.delete(k);
      }
    }
    if(isCall)this._lastAnimalCallMs=nowMs;

    const t=ctx.currentTime+.006;
    const panVal=clamp(Number(opts.pan)||0,-.65,.65);
    const gainScale=clamp(Number(opts.gainScale)||1,.2,1.2)*distAtten*(owner==='wildlife'&&this.wildlifeAudioMode==='reduced'?.72:1);
    const jitter=.92+this.random()*.16;

    const emitNoise=(freq,q,dur,attack,vol,slide=1)=>{
      if(!this.noiseBuf)return false;
      const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
      const bp=ctx.createBiquadFilter();bp.type='bandpass';
      bp.frequency.setValueAtTime(freq*jitter,t);
      if(slide!==1)bp.frequency.exponentialRampToValueAtTime(Math.max(90,freq*jitter*slide),t+dur);
      bp.Q.value=q;
      const g=ctx.createGain(),pan=ctx.createStereoPanner();
      pan.pan.value=panVal;
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(Math.max(.0002,vol*gainScale),t+attack);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      src.connect(bp);bp.connect(g);g.connect(pan);pan.connect(this.master);
      this._activeAnimalSteps++;
      this._trackAnimalNode(src,owner,false,()=>{src.disconnect();bp.disconnect();g.disconnect();pan.disconnect();});
      src.start(t,this.random()*.08,Math.min(.20,dur+.02));
      src.stop(t+dur+.025);
      return true;
    };

    const emitTone=(freq,dur,vol,type='sine',slide=1,delay=0,wet=.35)=>{
      const osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner();
      osc.type=type;pan.pan.value=panVal;
      osc.frequency.setValueAtTime(freq*jitter,t+delay);
      if(slide!==1)osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq*jitter*slide),t+delay+dur);
      g.gain.setValueAtTime(.0001,t+delay);
      g.gain.linearRampToValueAtTime(Math.max(.0002,vol*gainScale),t+delay+.016);
      g.gain.exponentialRampToValueAtTime(.0001,t+delay+dur);
      osc.connect(g);g.connect(pan);pan.connect(this.master);
      let send=null;
      if(wet>0&&this.reverbIn){
        send=ctx.createGain();send.gain.value=wet;
        pan.connect(send);send.connect(this.reverbIn);
      }
      this._activeAnimalCalls++;
      this._trackAnimalNode(osc,owner,true,()=>{osc.disconnect();g.disconnect();pan.disconnect();send?.disconnect();});
      osc.start(t+delay);osc.stop(t+delay+dur+.025);
      return true;
    };

    let played=false;
    if(kind==='paw-indoor'){
      // 室内软肉垫轻落木地板/地毯：低中频柔闷短脉冲
      played=emitNoise(390,2.1,.048,.006,.024,.82);
    }else if(kind==='paw-outdoor'||kind==='leaf-rustle'){
      // 室外林径落叶与浅草沙沙声：高频短带通噪声
      played=emitNoise(2250,1.45,.085,.014,.022,.78);
    }else if(kind==='paw-snow'){
      played=emitNoise(2550,1.15,.095,.016,.020,.88);
    }else if(kind==='sill-land'){
      // 轻跃上窗台/落地软垫声
      played=emitNoise(460,1.8,.075,.008,.032,.72);
    }else if(kind==='deer-step'){
      // 小鹿林缘轻步踏叶
      played=emitNoise(1680,1.6,.095,.012,.026,.76);
    }else if(kind==='cat-purr'){
      // 轻抚橘猫温润低沉呼噜声
      played=emitTone(92,.58,.055,'sine',.96,0,.12);
      if(played)emitTone(184,.42,.018,'triangle',1.02,.04,.12);
    }else if(kind==='cat-chirp'){
      // 呼唤橘猫时的轻柔小颤音（不尖锐）
      played=emitTone(540,.16,.032,'sine',1.24,0,.22);
    }else if(kind==='chickadee'){
      // 山雀两音轻鸣
      played=emitTone(2680,.11,.022,'sine',.93,0,.48);
      if(played)emitTone(2240,.14,.019,'sine',.95,.12,.52);
    }else if(kind==='squirrel'){
      // 松鼠林间轻碎短啾与树皮沙沙
      played=emitTone(1680,.075,.018,'triangle',1.16,0,.26);
      emitNoise(2400,1.6,.07,.01,.018,.84);
    }else if(kind==='deer-call'){
      played=emitNoise(1350,1.5,.11,.015,.022,.82);
    }

    if(!played)return reject('unknown-or-no-buffer');
    if(owner==='companion')this._animalMetrics.companionPlayed++;
    else this._animalMetrics.wildlifePlayed++;
    this._animalMetrics.lastEvent={kind,owner,sourceId,at:nowMs};
    this._animalMetrics.lastReason='';
    return {played:true,kind,owner};
  }
  // v1.33 划船 / 观鱼垂钓 / 林间骑行程序化柔和音效：退出/静音/安静模式/提醒/跟练/隐藏时立即清零，绝不触碰系统音量
  playLeisureCue(kind,opts={}){
    const reject=(reason)=>{
      this._leisureMetrics.suppressed++;
      this._leisureMetrics.lastReason=reason;
      return {played:false,reason};
    };
    const ctx=this.ctx;
    if(this.closed)return reject('closed');
    if(this.reminderActive||this._effectiveDuck()>=.95)return reject('reminder-or-coach');
    if(!this.leisureSoundEnabled)return reject('leisure-sound-disabled');
    if(this.quietMode)return reject('quiet-mode');
    if(!ctx||!this.enabled||this.suspended||this.volume<=0||ctx.state!=='running')return reject('audio-off');
    if(this._leisureNodes.size>=6||this._activeVoices>=12)return reject('voice-limit');

    const nowMs=Number.isFinite(opts.nowMs)?opts.nowMs:performance.now();
    const sourceId=String(opts.sourceId||('leisure:'+kind));
    const defaultCools={
      'oar-dip':380,'water-lap':650,'line-cast':480,'bobber-plop':340,
      'reel-click':140,'bike-freewheel':180,'bike-bell':620,'dismount-step':220
    };
    const cooldownMs=Number.isFinite(opts.cooldownMs)?Math.max(80,opts.cooldownMs):(defaultCools[kind]||260);
    const lastAt=this._leisureCool.get(sourceId)||0;
    if(nowMs-lastAt<cooldownMs)return reject('cooldown');
    this._leisureCool.set(sourceId,nowMs);
    if(this._leisureCool.size>32){
      for(const [k,ts] of this._leisureCool){
        if(nowMs-ts>15000)this._leisureCool.delete(k);
      }
    }

    const t=ctx.currentTime+.006;
    const panVal=clamp(Number(opts.pan)||0,-.55,.55);
    const gainScale=clamp(Number(opts.gainScale)||1,.2,1.15);
    const jitter=.94+this.random()*.12;

    const emitNoise=(freq,q,dur,attack,vol,slide=1,delay=0,wet=.18)=>{
      if(!this.noiseBuf)return false;
      const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
      const bp=ctx.createBiquadFilter();bp.type='bandpass';
      bp.frequency.setValueAtTime(freq*jitter,t+delay);
      if(slide!==1)bp.frequency.exponentialRampToValueAtTime(Math.max(80,freq*jitter*slide),t+delay+dur);
      bp.Q.value=q;
      const g=ctx.createGain(),pan=ctx.createStereoPanner();
      pan.pan.value=panVal;
      g.gain.setValueAtTime(.0001,t+delay);
      g.gain.linearRampToValueAtTime(Math.max(.0002,vol*gainScale),t+delay+attack);
      g.gain.exponentialRampToValueAtTime(.0001,t+delay+dur);
      src.connect(bp);bp.connect(g);g.connect(pan);pan.connect(this.master);
      let send=null;
      if(wet>0&&this.reverbIn){
        send=ctx.createGain();send.gain.value=wet;
        pan.connect(send);send.connect(this.reverbIn);
      }
      this._trackLeisureNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();pan.disconnect();send?.disconnect();});
      src.start(t+delay,this.random()*.05,Math.min(.21,dur+.02));
      src.stop(t+delay+dur+.025);
      return true;
    };

    const emitTone=(freq,dur,vol,type='sine',slide=1,delay=0,wet=.35)=>{
      const osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner();
      osc.type=type;pan.pan.value=panVal;
      osc.frequency.setValueAtTime(freq*jitter,t+delay);
      if(slide!==1)osc.frequency.exponentialRampToValueAtTime(Math.max(45,freq*jitter*slide),t+delay+dur);
      g.gain.setValueAtTime(.0001,t+delay);
      g.gain.linearRampToValueAtTime(Math.max(.0002,vol*gainScale),t+delay+.012);
      g.gain.exponentialRampToValueAtTime(.0001,t+delay+dur);
      osc.connect(g);g.connect(pan);pan.connect(this.master);
      let send=null;
      if(wet>0&&this.reverbIn){
        send=ctx.createGain();send.gain.value=wet;
        pan.connect(send);send.connect(this.reverbIn);
      }
      this._trackLeisureNode(osc,()=>{osc.disconnect();g.disconnect();pan.disconnect();send?.disconnect();});
      osc.start(t+delay);osc.stop(t+delay+dur+.025);
      return true;
    };

    let played=false;
    if(kind==='oar-dip'){
      played=emitNoise(560,1.45,.20,.024,.048,.58,0,.28);
      if(played)emitTone(158,.15,.024,'sine',.68,.01,.24);
    }else if(kind==='water-lap'){
      played=emitNoise(350,1.75,.21,.045,.026,1.42,0,.32);
    }else if(kind==='line-cast'){
      played=emitNoise(920,2.05,.19,.018,.034,2.45,0,.22);
    }else if(kind==='bobber-plop'){
      played=emitTone(340,.12,.042,'sine',1.78,0,.48);
      if(played)emitTone(680,.075,.014,'sine',1.32,.018,.48);
    }else if(kind==='reel-click'){
      played=emitTone(1440,.032,.022,'triangle',.66,0,.12);
      emitNoise(2550,2.8,.025,.004,.014,.84,0,.08);
    }else if(kind==='bike-freewheel'){
      played=emitTone(2120,.026,.016,'triangle',.84,0,.08);
      emitNoise(880,1.4,.085,.014,.014,.92,0,.10);
    }else if(kind==='bike-bell'){
      played=emitTone(1174.66,.68,.036,'sine',.998,0,.52);
      if(played){
        emitTone(2354,.36,.014,'triangle',1,0,.55);
        emitTone(1174.66,.52,.022,'sine',.998,.095,.52);
      }
    }else if(kind==='dismount-step'){
      const f=opts.surface==='wood'?340:opts.surface==='snow'?2050:760;
      played=emitNoise(f,1.85,.085,.010,.032,.78,0,.14);
    }

    if(!played)return reject('unknown-or-no-buffer');
    this._leisureMetrics.played++;
    this._leisureMetrics.lastEvent={kind,sourceId,at:nowMs};
    this._leisureMetrics.lastReason='';
    return {played:true,kind};
  }
  playChime(kind,index=0){
    const ctx=this.ctx;
    if(!ctx||this.closed||!this.enabled||this.suspended||this.volume<=0||ctx.state!=='running')return;
    if(kind==='purr'){
      this.playAnimalCue('cat-purr',{owner:'companion',sourceId:'companion-purr',cooldownMs:650});
      return;
    }
    const nowMs=performance.now();
    const rapid=kind==='ocarina'||kind==='plop';
    const cool=rapid?45:(kind==='bell'||kind==='worldtree')?600:(kind==='guqin'||kind==='guitar'||kind==='crystal'||kind==='celestial'||kind==='discover')?320:(kind==='sword')?260:(kind==='ember'||kind==='purr'||kind==='chime'||kind==='bamboo'||kind==='skim')?220:(kind==='emote')?180:140;
    if(nowMs-(this._sfxCool.get(kind)||0)<cool)return;
    if(!rapid&&nowMs-this._lastSfxMs<40)return;
    if(this._activeVoices>=12)return;
    this._sfxCool.set(kind,nowMs);
    this._lastSfxMs=nowMs;
    const t=ctx.currentTime+.01;
    const penta=[60,62,64,67,69,72,74,76];
    const midi=penta[Math.abs(index)%penta.length];
    if(kind==='note'){
      const c=this.channels?.get('piano');
      if(c&&c.buffer){
        const sample=clamp(Math.round((midi-slots[0])/7),0,slots.length-1);
        this.play(c,t,sample*6,3.6,2**((midi-slots[sample])/12),.34,(this.random()-.5)*.3);
        return;
      }
    }
    const tone=(freq,dur,vol,type='sine',slide=1,delay=0,wet=.55,panVal=0)=>{
      if(this._activeVoices>=14)return;
      this._activeVoices++;
      const osc=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
      osc.type=type;pan.pan.value=panVal;
      osc.frequency.setValueAtTime(freq,t+delay);
      if(slide!==1)osc.frequency.exponentialRampToValueAtTime(Math.max(40,freq*slide),t+delay+dur);
      gain.gain.setValueAtTime(.0001,t+delay);
      gain.gain.linearRampToValueAtTime(vol,t+delay+.014);
      gain.gain.exponentialRampToValueAtTime(.0001,t+delay+dur);
      osc.connect(gain);gain.connect(pan);pan.connect(this.master);
      const finish=()=>{this._activeVoices=Math.max(0,this._activeVoices-1);osc.disconnect();gain.disconnect();pan.disconnect();};
      if(wet>0&&this.reverbIn){
        const send=ctx.createGain();send.gain.value=wet;
        pan.connect(send);send.connect(this.reverbIn);
        this._trackNode(osc,()=>{finish();send.disconnect();});
      }else this._trackNode(osc,finish);
      osc.start(t+delay);osc.stop(t+delay+dur+.02);
    };
    if(kind==='plop'){
      const base=330+clamp(index,0,6)*68;
      tone(base,.15,.14,'sine',1.58,0,.45);
      tone(base*1.5,.10,.05,'sine',1.22,.02,.6);
    }else if(kind==='chime'){
      const notes=index%2?[784,988,1175,1568]:[659,880,1046,1318];
      notes.forEach((f,i)=>{
        const p=(i-1.5)*.22;
        tone(f,1.65,.068,'sine',1,i*.09,.75,p);
        tone(f*2.008,.85,.02,'sine',1,i*.09,.85,p);
      });
    }else if(kind==='discover'){
      const arp=[523.25,659.25,783.99,987.77,1174.66];
      arp.forEach((f,i)=>{
        tone(f,1.8,.065,'sine',1,i*.095,.85,(i-2)*.18);
        tone(f*2,.75,.018,'triangle',1,i*.095,.8,(i-2)*.18);
      });
    }else if(kind==='wings'&&this.noiseBuf){
      const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
      const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(280,t);bp.frequency.exponentialRampToValueAtTime(920,t+.28);bp.Q.value=.9;
      const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11,t+.09);g.gain.exponentialRampToValueAtTime(.0001,t+.34);
      src.connect(bp);bp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
      this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
      src.start(t);src.stop(t+.36);
    }else if(kind==='ember'){
      tone(140,.30,.085,'triangle',.66,0,.35);
      tone(440,.12,.038,'sine',1.45,.05,.4);
    }else if(kind==='purr'){
      tone(96,.62,.075,'sine',.96,0,.15);
      tone(192,.46,.024,'triangle',1.02,.04,.15);
    }else if(kind==='guqin'){
      // 丝弦古琴滑音与长余韵
      const q=[293.66,329.63,392.0,440.0,493.88,587.33];
      for(let i=0;i<3;i++){
        const f=q[(Math.abs(index)+i*2)%q.length];
        tone(f*.97,2.2,.075,'triangle',1.031,i*.28,.8,(i-1)*.18);
        tone(f*2,1.1,.022,'sine',1,i*.28,.85,(i-1)*.18);
      }
    }else if(kind==='guitar'){
      const chords=[[196,246.94,293.66,369.99,493.88],[261.63,329.63,392,493.88,587.33],[164.81,246.94,293.66,392,493.88]];
      chords[Math.abs(index)%chords.length].forEach((f,i)=>tone(f,1.85,.055,'triangle',1,i*.07,.65,(i-2)*.14));
    }else if(kind==='bamboo'){
      tone(540,.085,.13,'triangle',.70,0,.55);
      tone(1180,.048,.055,'sine',.84,0,.6);
    }else if(kind==='bell'){
      // 千年青铜古钟：低频嗡鸣 + 泛音群 + 悠长立体声混响余韵
      tone(146.83,4.6,.12,'sine',.996,0,.92,0);
      tone(73.42,4.9,.075,'sine',1,0,.88,0);
      tone(293.66,3.2,.052,'triangle',.998,0,.9,.12);
      tone(352.0,2.4,.034,'sine',1,0,.92,-.14);
      tone(587.33,1.5,.026,'sine',.99,0,.95,.2);
    }else if(kind==='crystal'){
      const chords=[[880,1174.66,1318.51,1760,2093],[783.99,1046.5,1318.51,1567.98,2349.32]];
      chords[Math.abs(index)%2].forEach((f,i)=>{
        const pan=(i-2)*.24;
        tone(f,2.3,.048,'sine',1,i*.075,.95,pan);
        tone(f*2,.95,.014,'triangle',1,i*.075,.9,pan);
      });
    }else if(kind==='worldtree'){
      // 千年神木灵脉低沉大五度和弦 + 升腾金辉泛音
      tone(130.81,3.8,.085,'triangle',1,0,.85,-.15);
      tone(196.0,3.8,.075,'triangle',1,.08,.85,.15);
      [523.25,659.25,783.99,1046.5,1318.51].forEach((f,i)=>tone(f,2.2,.042,'sine',1,.18+i*.11,.9,(i-2)*.18));
    }else if(kind==='celestial'){
      [783.99,987.77,1174.66,1567.98,1760,2093,2349.32].forEach((f,i)=>tone(f,2.1,.045,'sine',1,i*.085,.95,(i-3)*.16));
    }else if(kind==='warp'){
      [523.25,659.25,783.99,1046.5,1318.51].forEach((f,i)=>tone(f,1.2,.052,'sine',1.02,i*.055,.88,(i-2)*.2));
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(520,t);bp.frequency.exponentialRampToValueAtTime(1850,t+.32);bp.Q.value=1.4;
        const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.07,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+.36);
        src.connect(bp);bp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
        src.start(t);src.stop(t+.38);
      }
    }else if(kind==='updraft'){
      tone(392,.95,.055,'sine',1.55,0,.85);
      tone(587.33,.85,.04,'sine',1.48,.06,.9);
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(240,t);bp.frequency.exponentialRampToValueAtTime(1400,t+.45);bp.Q.value=1.1;
        const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.11,t+.12);g.gain.exponentialRampToValueAtTime(.0001,t+.48);
        src.connect(bp);bp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
        src.start(t);src.stop(t+.50);
      }
    }else if(kind==='compass'){
      [659.25,880,1174.66].forEach((f,i)=>tone(f,1.4,.045,'sine',1.01,i*.07,.88,(i-1)*.22));
    }else if(kind==='sword'){
      // 御剑凝霜轻吟：温润五度清鸣 + 柔和破风气流，绝不尖锐刺耳
      tone(587.33,1.25,.052,'sine',1.02,0,.85,-.14);
      tone(880.0,1.05,.036,'triangle',1.015,.045,.90,.14);
      tone(1174.66,.68,.018,'sine',1.0,.09,.92,0);
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(360,t);bp.frequency.exponentialRampToValueAtTime(1280,t+.30);bp.Q.value=1.35;
        const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.085,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+.34);
        src.connect(bp);bp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
        src.start(t);src.stop(t+.36);
      }
    }else if(kind==='skim'){
      // 低空掠水轻拂声：轻盈水汽带通扫频 + 一滴澄明高泛音
      tone(783.99,.28,.034,'sine',1.24,.02,.72,(this.random()-.5)*.28);
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(480,t);bp.frequency.exponentialRampToValueAtTime(1450,t+.22);bp.Q.value=1.6;
        const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.075,t+.045);g.gain.exponentialRampToValueAtTime(.0001,t+.25);
        src.connect(bp);bp.connect(g);g.connect(this.master);g.connect(this.reverbIn);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
        src.start(t);src.stop(t+.27);
      }
    }else if(kind==='emote'){
      // 互动动作轻柔衣袂/落叶声 + 微弱五声点缀
      const eNotes=[523.25,587.33,659.25,783.99,880.0,659.25,783.99];
      const ef=eNotes[Math.abs(index)%eNotes.length];
      tone(ef,.55,.028,'sine',1.01,.02,.65,(this.random()-.5)*.2);
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1180;bp.Q.value=2.0;
        const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.036,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
        src.connect(bp);bp.connect(g);g.connect(this.master);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
        src.start(t,this.random()*.04,.17);src.stop(t+.18);
      }
    }else if(kind==='paper'&&this.noiseBuf){
      const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
      const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(1400,t);bp.frequency.exponentialRampToValueAtTime(620,t+.16);bp.Q.value=1.8;
      const g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.075,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.17);
      src.connect(bp);bp.connect(g);g.connect(this.master);
      this._trackNode(src,()=>{src.disconnect();bp.disconnect();g.disconnect();});
      src.start(t);src.stop(t+.19);
    }else if(kind==='shipbell'){
      // 海滨码头黄铜船铃：清亮明快的海风铜韵
      tone(783.99,2.2,.085,'sine',.998,0,.85,.08);
      tone(1567.98,1.2,.038,'triangle',1,0,.88,-.08);
      tone(2349.32,.65,.018,'sine',1,.01,.9,0);
    }else if(kind==='stele'){
      // 古老遗迹铭文石碑点亮共鸣
      const sc=[293.66,369.99,440.0,587.33,739.99];
      const f=sc[Math.abs(index)%sc.length];
      tone(f,2.6,.075,'triangle',1,0,.92,-.12);
      tone(f*1.5,2.1,.048,'sine',1.005,.09,.95,.12);
      tone(f*2.0,1.4,.026,'sine',1,.18,.95,0);
    }else if(kind==='hotspring'){
      // 雪山温泉暖水微溅与松风轻叹
      tone(440,.42,.055,'sine',1.35,0,.72);
      tone(659.25,.55,.036,'sine',1.15,.08,.78);
    }else if(kind==='kite'){
      // 金秋高原风筝随风清响
      [659.25,783.99,987.77,1174.66].forEach((f,i)=>tone(f,1.1,.038,'sine',1.01,i*.06,.75,(i-1.5)*.18));
    }else if(kind==='ocarina'){
      // 温润陶瓷陶笛：柔滑起音 + 轻颤音 + 淡淡气息声
      this._activeVoices++;
      const scale=[523.25,587.33,659.25,783.99,880.0,1046.5];
      const f=scale[Math.abs(index)%scale.length];
      const osc=ctx.createOscillator(),vib=ctx.createOscillator(),vGain=ctx.createGain(),g=ctx.createGain(),pan=ctx.createStereoPanner();
      osc.type='sine';osc.frequency.setValueAtTime(f*.985,t);osc.frequency.linearRampToValueAtTime(f,t+.05);
      vib.frequency.value=5.1;vGain.gain.value=f*.008;vib.connect(vGain);vGain.connect(osc.frequency);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.095,t+.06);
      g.gain.setValueAtTime(.082,t+.48);g.gain.exponentialRampToValueAtTime(.0001,t+1.05);
      pan.pan.value=(Math.abs(index)%5-2)*.1;
      const send=ctx.createGain();send.gain.value=.78;
      osc.connect(g);g.connect(pan);pan.connect(this.master);pan.connect(send);send.connect(this.reverbIn);
      this._trackNode(osc,()=>{
        this._activeVoices=Math.max(0,this._activeVoices-1);
        try{vib.stop();}catch{}
        osc.disconnect();vGain.disconnect();g.disconnect();pan.disconnect();send.disconnect();
      });
      this._trackNode(vib,()=>vib.disconnect());
      osc.start(t);vib.start(t);osc.stop(t+1.08);vib.stop(t+1.08);
      if(this.noiseBuf){
        const src=ctx.createBufferSource();src.buffer=this.noiseBuf;
        const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f*2.2;bp.Q.value=4.5;
        const ng=ctx.createGain();ng.gain.setValueAtTime(.0001,t);ng.gain.linearRampToValueAtTime(.022,t+.04);ng.gain.exponentialRampToValueAtTime(.0001,t+.16);
        src.connect(bp);bp.connect(ng);ng.connect(this.master);
        this._trackNode(src,()=>{src.disconnect();bp.disconnect();ng.disconnect();});
        src.start(t);src.stop(t+.18);
      }
    }else{
      const f=440*2**((midi-69)/12);
      tone(f,1.4,.085,'sine',1,0,.65);
      tone(f*2,.75,.024,'sine',1,0,.75);
    }
  }
  dispose(){
    if(this.closed)return;
    clearTimeout(this.quiet);this.quiet=0;this.listen(false);
    this._sfxCool.clear();this._animalSourceCool.clear();this._leisureCool.clear();this._stopTransientNodes();
    this.closed=true;this.enabled=false;this.place=origin;
    const ctx=this.ctx;this.ctx=null;
    if(!ctx)return;
    for(const c of this.channels.values()){
      if(c.loop){try{c.loop.stop();}catch{} c.loop.disconnect();}
      c.filter.disconnect();c.volume.disconnect();c.pan.disconnect();c.send?.disconnect();
    }
    for(const n of this.playing){n.onended=null;try{n.stop();}catch{} n.disconnect();}
    this.channels.clear();this.playing.clear();
    if(this.regionSynth){
      for(const layer of Object.values(this.regionSynth))this._deactivateRegionLayer(layer);
      this.regionSynth=null;
    }
    this._regionPinkBuf=null;this._regionWhiteBuf=null;
    this.reverbIn?.disconnect();this.convolver?.disconnect();this.reverbFilter?.disconnect();this.reverbWet?.disconnect();
    this.master.disconnect();this.duckGain?.disconnect();this.duckGain=null;this.guard?.disconnect();this.guard=null;
    if(!this.offline)ctx.close().catch(()=>{});
  }
}

export async function renderAmbience(seconds,route,preset=0,levels=null,volume=75,rate=48000){
  const ctx=new OfflineAudioContext(2,Math.round(seconds*rate),rate);
  const scene=new WoodlandAudio();
  let seed=742067;
  scene.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296;};
  scene.configure(preset,levels);scene.init(ctx);
  try{
    await Promise.all([...scene.channels.values()].map(c=>scene.load(c)));
    const step=1/8,master=scene.master.gain;
    master.setTargetAtTime(amount(volume)/100,0,.16);
    for(let k=0;k*step<seconds;k++)scene.mix(typeof route==='function'?route(k*step):route||origin,k*step);
    master.setTargetAtTime(0,Math.max(seconds*.77,seconds-.77),.152);
    return await ctx.startRendering();
  }finally{scene.dispose();}
}
