// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {GardenDiagnostics} from './gardendiag.js';
import {GardenMotion,FlightMotion,FlightBudget} from './pacing.js';
import {AirMaterials} from './airmaterials.js';
import {drawAirCrowns,finishAirCrowns} from './aircrowns.js';
import {clamp,mix,layout,track,facing,terrain,riverS,lakeRadius,floorY,tileLength,sanctuaryTrailEnd,seasonAt,lightAt,roomAt,dwellings,clearOfWalls,dateText} from './atlas.js';
import {naturalMaterial,disposeGroup,replaceSeason,finishSeason} from './geometry.js';
import {lightRig,populateTile,terrainTileSteps,getTreeGeometry} from './biome.js';
import {addLandmarks} from './places.js';
import {addLife,pruneWildlifeRegistry,unloadChunk as unloadWildlifeChunk,disposeWildlife} from './wildlife.js';
import {Flight} from './flight.js';
import {CoastGarden,islandHeight,islandStand} from './futureisland.js';
import {WaterView} from './reflection.js';
import {Delight} from './delight.js';
import {SanctuaryManager,sanctuaryDefs,sanctuaryFloorY,walkableOverride,isBlockedSanctuaryWater,blockedLedge} from './sanctuaries.js';
import {TravelerProps} from './props.js';
import {QualityGovernor,resolveTargetFps,pickPrewarmTile} from './pacing.js';
import {getQualityProfile,normalizeQualityTier,resolveRenderBudget} from './quality.js';
import {AtmosphereSystem} from './atmosphere.js';
import {VegetationLayer} from './vegetation.js';
import {LivingWaterSystem} from './water.js';
import {parseFavoriteSpot,projectFavoriteSpot,buildRangeTourPlan,sampleRangeTourPlan,rebindRangeTourPlan} from './location.js';
import {OPEN_WORLD_BOUNDS,getRegionAt,getRegionWeights,openWorldFloorY,openWorldWalkableOverride,isOpenWorldBlockedWater,ensureOpenWorldChunks,updateOpenWorld,disposeOpenWorldChunks} from './openworld.js';
import {chunkIndexX,chunkIndexZ,chunkBoundsX,chunkBoundsZ,cancelOpenWorldWork,advanceOpenWorldWork,planOpenWorldWarp,openWorldStats} from './openworld.js';
import {RegionWorldManager,REGION_LANDMARK_DEFS} from './regions.js';
import {GroveViewManager} from './groveview.js';
import {ShanshuiAcademy,ACADEMY_PLACES,sampleAcademySurface,canStandAcademy} from './shanshui.js';

export {parseFavoriteSpot};

const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const glanceNear=(s,autoSign,at,range)=>Math.exp(-Math.pow((s-at+autoSign*2.5)/range,2));
function considerLamp(obj,x,y,z,intensity,color,flicker,seed,always,cx,cy,cz,t,evening,duskScale,prev,best,count){
  if(!always&&!evening)return count;
  const d2=(x-cx)*(x-cx)+(y-cy)*(y-cy)+(z-cz)*(z-cz);
  if(d2>1600)return count;
  const eff=intensity*(always?1:duskScale)*(flicker?1+flicker*(.55*Math.sin(t*6.4+seed)+.35*Math.cos(t*11.9+seed*1.7)):1);
  if(eff<.02)return count;
  const score=(eff/(1+d2*.035))*(prev.has(obj)?1.15:1);
  if(count<6||score>best[5].score){
    let pos=count<6?count++:5;
    const slot=best[pos];
    while(pos>0&&score>best[pos-1].score){
      best[pos]=best[pos-1];
      pos--;
    }
    slot.obj=obj;slot.score=score;slot.x=x;slot.y=y;slot.z=z;slot.eff=eff;slot.color=color;
    slot.intensity=intensity;slot.flicker=flicker;slot.seed=seed;slot.always=always;
    best[pos]=slot;
  }
  return count;
}
const vec=new T.Vector3(),direction=new T.Vector3();
const newCell=k=>({k,group:new T.Group(),hits:[],blocks:[],loops:[],lamps:[]});
const ray=new T.Raycaster(),pointer=new T.Vector2();
const faceHit=new T.Vector3();
const lanternColor=new T.Color('#ffbe64');
const scenicBounds=Object.freeze({
  RegionHotSpring:[56,-158,24],RegionCoastTown:[132,34,28],RegionWetland:[-38,62,33],
  RegionAncientRuins:[-96,-158,25],RegionSakuraBridge:[-74,-52,20],RegionBambooSpring:[58,-74,19],
  RegionAutumnRidge:[86,-26,25],RegionDeepCavern:[-64,-92,28]
});

export class Forest {
  constructor(canvas,callbacks) {
    this.canvas=canvas;this.events=callbacks;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.06;
    this.camera=new T.PerspectiveCamera(67,1,.065,490);
    this.camera.rotation.order='YXZ';
    this.scene=new T.Scene();
    this.reflection=new WaterView();
    this.flight=new Flight(this);
    this.delight=new Delight(this);
    this.sanctuaries=new SanctuaryManager(this);
    this.regions=new RegionWorldManager(this);
    this.props=new TravelerProps(this);
    this._allLandmarks=[...sanctuaryDefs,...REGION_LANDMARK_DEFS];
    this._baseFogDensity=null;
    this._owSyncOpts={force:false,cinematic:false,flying:false,lookAt:null};
    this._owWalkOut={walkable:true,y:0,wood:false,surface:''};
    this._acSurfOut={hit:false,y:0,surface:'',normalY:1};
    this._ghX=new Float64Array(64);this._ghZ=new Float64Array(64);this._ghT=new Int32Array(64);this._ghY=new Float64Array(64);this._ghT.fill(-1);this._ghSlot=0;
    this._prewarmSustainDir=0;this._prewarmSustainDur=0;this._prewarmCooldowns=new Map();this._cellCooldowns=new Map();this._prewarmLastElapsed=undefined;
    this._owRefX=undefined;this._owRefZ=undefined;this._cellsPending=false;
    this._airPrep=null;this._airLabelsLimited=false;
    this._airTicket=0;this._airMetrics={trees:0,turns:0,discarded:0,manualCancel:0};
    // Independent regression switches. No code or remote preferences are loaded here.
    this.streamOptions={legacy:false,horizon:1.5,coast:true,seaClip:true,seaFoam:false,singlePass:true};
    const airArgs=new URLSearchParams(globalThis.location?.search||'');
    this.streamOptions.legacySea=airArgs.get('legacySea')==='1';
    this.streamOptions.legacyWarm=airArgs.get('legacyWarm')==='1';
    this.streamOptions.legacyAir=airArgs.get('legacyAir')==='1';
    this.airMotion=new FlightMotion(!this.streamOptions.legacyAir&&airArgs.get('airBoost')!=='0');
    this.steadyFlight=false;
    this.airMaterials=new AirMaterials();
    this.siteFloor=openWorldFloorY;
    this.flightBudget=new FlightBudget();
    this._skippedDraws=[];
    this._skippedCasters=[];
    this._clippedFloors=[];
    this._cellGeneration=0;
    this._lastOwCx=NaN;this._lastOwCz=NaN;this._lastOwFly=null;this._lastOwQual=-1;this._lastOwCine=null;this._lastOwLookX=NaN;this._lastOwLookZ=NaN;
    this._pickSources=[null,null,null,null,null,null,null,null,null,null,null,null,null];
    this.replayLocked=false;
    this.time={value:0};this.catUntil=-1;this.catPets=0;this.fireBoostUntil=-1;this.teaSteamUntil=-1;
    this.campBoostUntil=-1;this.skyPlace=null;this.telescopeMode=false;this.spyglassMode=false;this.spyglassFov=28;
    this.worldMap=null;this._warpTimer=0;this._warpSeq=0;
    this.weekTour=null;this._cabinKeepsakeRefresh=null;
    this.natureObserve=false;this.bridgeGlideEnabled=true;
    this._natureCooldowns=new Map();this._natureCheckAt=0;this._natureGlobalCooldown=0;
    this.rareMap=new Map();
    this.travelerPos={value:new T.Vector3()};
    this.waterRipples={value:[new T.Vector4(),new T.Vector4(),new T.Vector4(),new T.Vector4()]};
    this.rippleSlot=0;
    this.atmo={
      sunDir:{value:new T.Vector3(.42,.52,-.74).normalize()},
      sunColor:{value:new T.Color('#fff3c4')},
      skyColor:{value:new T.Color('#c5dedc')},
      mistColor:{value:new T.Color('#c5dedc')},
      coolMist:{value:new T.Color('#8cb7cc')},
      mistStrength:{value:.24},
      rimStrength:{value:.24},
      sssStrength:{value:.28},
      dappleStrength:{value:.28},
      windPhase:{value:0},
      duskGlow:{value:0},
      milkyWay:{value:0},
      moonIntensity:{value:0},
      afterRain:{value:0},
      rainRipples:{value:0},
      windRippleAmp:{value:1},
      night:{value:0},
      lampPos:{value:Array.from({length:6},()=>new T.Vector4(0,-999,0,0))},
      lampCol:{value:Array.from({length:6},()=>new T.Color('#ffbe6b'))}
    };
    this.mat=naturalMaterial(this.time,false,this.atmo);
    this.floorMaterial=naturalMaterial(this.time,true,this.atmo);
    this.outdoors=new T.Group();this.scene.add(this.outdoors);
    this.garden=new CoastGarden(this);
    this.atmosphere=new AtmosphereSystem(this);
    this.vegetation=new VegetationLayer(this);
    this.water=new LivingWaterSystem(this);
    this.groveView=new GroveViewManager(this);
    this.shanshui=new ShanshuiAcademy(this);
    this.models=new Map();this.cells=new Map();this.openChunks=new Map();this.indoor=null;this.room=null;
    this.keys=new Set();
    this.sprintLocked=false;this.runBlend=0;this.groundSpeed=0;
    this.x=0;this.z=0;this.y=1.64;this.yaw=facing(0);this.pitch=.016;
    this.yawVel=0;this.pitchVel=0;this.stepDist=0;
    this.mode='free';this.speed=1.12;this.autoSign=1;this.turn=0;
    this.governor=new QualityGovernor({windowFrames:20,wakeWarmupFrames:4,modeWarmupFrames:3,recoverWindows:5});
    this._coverFrustum=new T.Frustum();this._coverProjection=new T.Matrix4();
    this.lastQuality=-1;this.lastDay='';this.elapsed=0;
    this.weatherChoice=0;this._animTick=0;this._prevLamps=new Set();
    this._createdAtMs=performance.now();this._atlasSetAtMs=null;this._warmStartRecorded=false;
    this._baselineMem=null;this._shadowFrame=0;this._reflectFrame=0;
    this._wasCineActive=false;this._cineLookTile=null;
    this._bestLamps=Array.from({length:6},()=>({obj:null,score:0,x:0,y:0,z:0,eff:0,color:null,intensity:0,flicker:0,seed:0,always:false}));
    this._cellList=[];
    this._localCellBlocks=[];this._localRegBlocks=[];
    this._lbX=NaN;this._lbZ=NaN;this._lbDirty=true;this._lbRegLen=-1;
    this._atmoState={x:0,y:0,z:0,indoor:false,soft:false,qualityProfile:null};
    this._vegState={x:0,z:0,qualityProfile:null,soft:false};
    this._waterState={x:0,y:0,z:0,speed:0,air:0,indoor:false,soft:false,weather:0,qualityProfile:null};
    this._govSample={nowMs:0,targetIntervalMs:0,rawDeltaMs:0,workMs:0,quality:0,passive:false,hidden:false,soft:false,vSyncIntervalMs:16.6667,modeKey:''};
    this.lodZ=Infinity;this.lodX=Infinity;this.lodY=Infinity;this.lodLayer='';
    this.interactive=[];this.obstacles=[];this.crowns=[];this.lamps=[];this.globalLamps=[];
    this._diag={renders:0,rebuilds:0};this.dirty=true;
    this.gardenMotion=new GardenMotion();
    this.gardenMeter=null;
  }
  get fpsScale(){return this.governor.scale;}
  get renderPolicy(){return this.governor.policy;}
  setRenderPolicy(value){
    const rebuild=this.dynamicLevel>0;
    if(!this.governor.setPolicy(value))return;
    if(this.atlas&&this.quality===0){
      if(rebuild)this.sceneOptions(this.seasonChoice,this.lightChoice,true);
      else this.resize();
      this.markDirty();
    }
  }
  restoreClarity(){
    if(this.quality===0&&this.renderPolicy==='quality'&&this.governor.restoreClarity()){
      this.resize();this.markDirty();return true;
    }
    return false;
  }
  // 抓图时保留拍摄瞬间的姿态，只临时恢复所选画质对应的像素密度与原有细节。
  preparePhoto(){
    this.airMotion.reset();
    this.gardenMotion.reset();
    if(this.quality===0&&this.governor.restoreClarity()){
      this.resize();
      this.lodZ=Infinity;
      this.detailLevel();
    }
    // 不推进游戏时钟。第三人称自动回正、姿态和 FOV 都保留在按键时的那一帧。
    this.shadows(true);
    this.trimScenery();
    if(!this.flight.active&&this.getQualityProfile().waterReflection)this.reflection.update(this);
    this.renderMain();
    this.markDirty();
  }
  set fpsScale(v){
    this.governor.scale=clamp(Number(v)||1,this.governor.minScale,this.governor.maxScale);
    if(this.governor.scale>=1)this.governor.dynamicLevel=0;
  }
  get dynamicLevel(){return this.quality===0?this.governor.dynamicLevel:0;}
  set dynamicLevel(v){this.governor.dynamicLevel=clamp(Math.round(Number(v)||0),0,this.governor.maxDynamicLevel);}
  get _scaleCool(){return this.governor._cooldown;}
  set _scaleCool(v){this.governor._cooldown=v;}
  get _goodWindows(){return this.governor._goodWindows;}
  set _goodWindows(v){this.governor._goodWindows=v;}
  get frames(){return this.governor._winFrames;}
  set frames(v){
    if(v===0){this.governor._resetWindow();this.governor.clearWarmup?.();}
    else this.governor._winFrames=v;
  }
  get frameSeconds(){return this.governor._winRawMs/1000;}
  set frameSeconds(v){this.governor._winRawMs=v*1000;}
  getTelemetry(){return this.governor.getTelemetry();}
  getQualityProfile(){
    const tier=normalizeQualityTier(this.quality);
    const prof=getQualityProfile(tier,tier===0?this.governor.dynamicLevel:0);
    if(this._buildLiteProfile){
      if(!this._liteProfCache||this._liteProfBase!==prof){
        this._liteProfBase=prof;
        this._liteProfCache={...prof,grassBlades:0,vergeItems:0,pineCount:Math.min(prof.pineCount||170,28),treeVariants:Math.min(prof.treeVariants||24,12)};
      }
      return this._liteProfCache;
    }
    return prof;
  }
  resetPerfBaseline(){
    const info=this.renderer?.info;
    this._baselineMem={
      geometries:info?.memory?.geometries||0,
      textures:info?.memory?.textures||0,
      programs:info?.programs?info.programs.length:0
    };
    return {...this._baselineMem};
  }
  setGardenDiagnostics(enabled,overlay=false){
    this.gardenMeter?.dispose();
    this.gardenMeter=enabled?new GardenDiagnostics(this.renderer,overlay):null;
    return this.gardenMeter;
  }
  getPerfReport(){
    const profile=this.getQualityProfile();
    const tel=this.governor.getTelemetry();
    const info=this.renderer?.info;
    const geometries=info?.memory?.geometries||0;
    const textures=info?.memory?.textures||0;
    const programs=info?.programs?info.programs.length:0;
    const base=this._baselineMem||{geometries,textures,programs};
    const heapBytes=typeof performance!=='undefined'&&performance.memory?performance.memory.usedJSHeapSize:null;
    return {
      tier:profile.tier,
      tierKey:profile.key,
      tierLabel:profile.label,
      dynamicLevel:profile.dynamicLevel,
      degradedStep:profile.degradedStep,
      fpsScale:this.fpsScale,
      renderPolicy:this.renderPolicy,
      gardenSamples:this.gardenMeter?.summary()||null,
      islandBuffers:this.garden.layers?.stats||null,
      islandPreparation:{...this.garden.prep,waiting:!!this.garden.pending},
      gardenBoost:this.gardenMotion.on,
      flightBoost:this.airMotion.on,flightBoostFrames:this.airMotion.boosted,flightFallbacks:this.airMotion.fallbacks,
      steadyFlight:this.steadyFlight,
      airMaterials:this.airMaterials.stats(),
      airWork:{...this._airMetrics},
      streaming:openWorldStats(this),
      drawWidth:this.canvas.width,drawHeight:this.canvas.height,
      shadowSize:profile.shadowMapSize,shadowStride:profile.shadowUpdateStride,
      reflectionSize:profile.reflectionSize,foliageDensity:profile.foliageDensity,
      drawCalls:info?.render?.calls||0,
      triangles:info?.render?.triangles||0,
      geometries,
      textures,
      programs,
      frameP50Ms:tel.p50IntervalMs,
      frameP95Ms:tel.p95IntervalMs,
      frameP99Ms:tel.p99IntervalMs,
      workP50Ms:tel.p50WorkMs,
      workP95Ms:tel.p95WorkMs,
      over100msCount:tel.over100msCount,
      warmStartMs:tel.warmStartMs,
      tileBuildAvgMs:tel.tileBuildAvgMs,
      memoryHeapMB:Number.isFinite(heapBytes)?+(heapBytes/1048576).toFixed(2):null,
      resourceDelta:{
        geometries:geometries-base.geometries,
        textures:textures-base.textures,
        programs:programs-base.programs
      }
    };
  }
  markDirty(){this.dirty=true;this.lastStill=null;}
  setWeather(mode){
    const next=clamp(Math.round(mode||0),0,5);
    if(next===this.weatherChoice)return;
    const prev=this.weatherChoice;
    this.weatherChoice=next;
    // 增量更新天气：仅刷新雾/曝光/降水与大气活水状态，绝不触发 clearWorld() 与全地块重建
    if(this.rig&&typeof this.rig.applyWeather==='function'){
      this.rig.applyWeather(this);
      const eye=this.camera.position;
      this.rig.update(eye.x,eye.y,eye.z,this.time.value);
    }else if(this.atlas){
      if(this.rig){this.rig.dispose();this.rig=null;}
      this.rig=lightRig(this);
      const prof=this.getQualityProfile();
      if(this.rig?.key?.shadow){
        this.rig.key.castShadow=prof.shadows;
        if(this.rig.key.shadow.mapSize.x!==prof.shadowMapSize){
          this.rig.key.shadow.mapSize.setScalar(prof.shadowMapSize);
          if(this.rig.key.shadow.map){this.rig.key.shadow.map.dispose();this.rig.key.shadow.map=null;}
        }
        if(Number.isFinite(prof.shadowFrustum)&&this.rig.key.shadow.camera){
          const fr=prof.shadowFrustum;
          Object.assign(this.rig.key.shadow.camera,{left:-fr,right:fr,bottom:-fr,top:fr});
          this.rig.key.shadow.camera.updateProjectionMatrix();
        }
        this.rig.key.shadow.radius=prof.shadowSoft?1:0;
      }
      const eye=this.camera.position;
      this.rig.update(eye.x,eye.y,eye.z,this.time.value);
      this.shadows(true);
    }
    this.atmosphere?.setWeather(next,{fromRain:prev===3});
    this.water?.setWeather(next);
    this.shanshui?.setTheme?.({weather:next});
    this.watercraft?.setTheme?.();
    this.angling?.setTheme?.();
    this.cycling?.setTheme?.();
    this.leisure?.setTheme?.();
    this._baseFogDensity=this.scene.fog?.density??this._baseFogDensity;
    this.markDirty();
  }
  _findLandmark(id){
    if(!id)return null;
    for(let i=0;i<this._allLandmarks.length;i++){
      if(this._allLandmarks[i].id===id)return this._allLandmarks[i];
    }
    return null;
  }
  _resolveSkyPlace(sky,x=this.x,z=this.z){
    if(!sky)return null;
    if(sky===2||sky==='skybridge')return 'skybridge';
    if(sky==='cloudchain')return 'cloudchain';
    if(sky==='skyisland')return 'skyisland';
    if(sky===1||sky===true){
      const chain=this._findLandmark('cloudchain');
      if(chain&&Math.hypot(x-chain.x,z-chain.z)<=(chain.r||10.5)+8)return 'cloudchain';
      return 'skyisland';
    }
    return null;
  }
  getRegionAt(x=this.x,z=this.z,y=(this.flight?.active||this.skyPlace)?this.y:0){return getRegionAt(x,z,y);}
  getRegionWeights(x=this.x,z=this.z,y=(this.flight?.active||this.skyPlace)?this.y:0){return getRegionWeights(x,z,y);}
  get layer(){return this.flight?.active?'air':this.skyPlace?this.skyPlace:this.indoor?'indoor':'ground';}
  get cinematic(){return this.flight?.cinematic||null;}
  setFlightMode(modeId){
    if(this.weekTour?.oblique)this.stopWeekTour(false,false,true);
    return this.flight?.setFlightMode?.(modeId);
  }
  getFlightMode(){return this.flight?.getFlightMode?.()||'free';}
  triggerEmote(emoteId,context={}){return this.flight?.triggerEmote?.(emoteId,context);}
  cancelEmote(reason='manual'){return this.flight?.cancelEmote?.(reason);}
  getEmoteState(){return this.flight?.getEmoteState?.()||{active:false,id:null};}
  startCinematic(routeId,opts={}){
    const res=this.flight?.startCinematic?.(routeId,opts);
    if(res?.ok){
      this._wasCineActive=true;
      this.centre=undefined;this.lodZ=Infinity;
      this.syncCells(true);this.detailLevel();this.syncAirscape(0);
    }
    return res;
  }
  stopCinematic(reason='manual'){
    const res=this.flight?.stopCinematic?.(reason);
    if(res?.stopped){
      this._wasCineActive=false;this._cineLookTile=null;
      this.centre=undefined;this.lodZ=Infinity;
      if(this.atlas){this.syncCells(true);this.detailLevel();this.syncAirscape(0);}
    }
    return res;
  }
  getCinematicState(){return this.flight?.getCinematicState?.()||{active:false,routeId:null};}
  applyTravelerStyle(styleObj){return this.flight?.applyStyle?.(styleObj);}
  resize(){
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
    const tier=normalizeQualityTier(this.quality);
    const budget=resolveRenderBudget({
      tier,
      dynamicLevel:tier===0?this.governor.dynamicLevel:0,
      fpsScale:tier===0&&this.renderPolicy==='quality'?1:this.fpsScale,
      width:w,height:h,
      devicePixelRatio:typeof devicePixelRatio==='number'?devicePixelRatio:1
    });
    const output=tier!==0?budget.pixelRatio:this.renderPolicy==='quality'
      ? Math.min(budget.pixelRatio,1.25)*this.fpsScale
      : Math.min(budget.pixelRatio,Math.min(1.25,globalThis.devicePixelRatio||1)*Math.max(.77,this.fpsScale));
    if(this.renderer.getPixelRatio()!==output)this.renderer.setPixelRatio(output);
    const size=this.renderer.getSize(new T.Vector2());
    if(size.x!==w||size.y!==h)this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    if(this.rig?.key?.shadow)this.rig.key.shadow.radius=budget.shadowSoft?1:0;
    this.shadows(true);
  }
  shadows(force=false){
    if(force){this.renderer.shadowMap.needsUpdate=true;return;}
    const stride=this.getQualityProfile().shadowUpdateStride||1;
    this._shadowFrame=(this._shadowFrame+1)&1023;
    if(stride<=1||this._shadowFrame%stride===0)this.renderer.shadowMap.needsUpdate=true;
  }
  pushRipple(x,z,strength=.8){
    this.waterRipples.value[this.rippleSlot].set(x,z,this.time.value,strength);
    this.rippleSlot=(this.rippleSlot+1)%4;
  }
  solid(x,z,r,depth) {this.building.blocks.push({x,z,r,depth});}
  hit(action,x,y,z,r) {this.building.hits.push({action,point:new T.Vector3(x,y,z),r});}
  animate(update) {this.building.loops.push(update);}
  lamp(x,y,z,intensity=1.2,color='#ffb860',flicker=0,always=false){
    const item={x,y,z,intensity,color:new T.Color(color),flicker,always,seed:Math.abs(x*13.7+z*7.3)};
    if(this.building)this.building.lamps.push(item);
    else this.globalLamps.push(item);
    return item;
  }
  buildCell(factory,k=0,cell=newCell(k)) {
    this.building=cell;
    this.outdoors.add(cell.group);
    try{factory(cell.group);}finally{this.building=null;}
    return cell;
  }
  _dropAirPrep(){
    const prep=this._airPrep;
    if(!prep)return;
    this._airPrep=null;
    prep.steps.return();
    this._discardAirSites(prep.cell);
    prep.cell.waitingCover?.return();
    disposeGroup(prep.cell.group);
  }
  _discardAirSites(cell){
    if(cell?.airSites){
      for(const site of cell.airSites.values())disposeGroup(site.group);
      cell.airSites=null;cell.airShaders=null;
    }
  }
  _airCurrent(prep){
    if(this.streamOptions.legacyAir)return true;
    return prep===this._airPrep&&prep.ticket===this._airTicket&&
      this.flight.phase==='flying'&&!this.flight.cinematic?.active&&!this.replayLocked&&
      prep.sign*this.flight.vz>0&&!this._warpPending;
  }
  _warmAirTrees(prep,limit){
    if(this.streamOptions.legacyAir||!prep?.ready||prep.end||!this._airCurrent(prep))return;
    const trees=this.map.chunks.get(prep.cell.k)?.trees;
    if(!trees?.length){prep.end=true;return;}
    const n=trees.length*2;
    // 只预热共用树形，沿用正式生成的变体池。碰撞、交互与树牌在地块真正到达后再注册。
    while(prep.next<n&&performance.now()<limit){
      const index=prep.next++,tree=trees[index>>1];
      const growth=this.groveView?.resolveInitialTree(tree);
      getTreeGeometry(this,tree,growth?.visible?growth.stage:3,!!(index&1),prep.profile.treeVariants||24);
      this._airMetrics.trees++;
    }
    prep.end=prep.next>=n;
  }
  _prepareAirTerrain(centre,radius,maxK,vz,profile){
    // 仅预备行进方向的下一块。单独的 group 不挂到场景，因而不会提前出现碰撞、路牌或重复计树。
    const speed=Math.abs(vz),dir=vz<0?1:-1;
    const k=centre+dir*(radius+1);
    const gap=dir>0?(centre+1)*tileLength+this.z:-this.z-centre*tileLength;
    if(speed<1.5||k< -1||k>maxK||this.cells.has(k)){
      this._dropAirPrep();return;
    }
    if(this._airPrep?.cell.k!==k){
      this._dropAirPrep();
      if(gap>Math.min(tileLength-3,12+speed*2.2))return;
      const cell=newCell(k);
      if(k===5&&this.quality!==1&&!this.soft&&!this.streamOptions.legacyAir&&!this.streamOptions.legacyWarm){
        cell.airSites=new Map();cell.airShaders=[];
      }
      this._airPrep={cell,profile,steps:terrainTileSteps(this,cell,profile,true),ready:false,
        ticket:this._airTicket,sign:Math.sign(vz),next:0,end:false};
    }
    const prep=this._airPrep;
    if(prep.cell.airSites&&!prep.landmarksReady&&!this._wasOverBudget&&!prep.sitesIdle){
      prep.landmarksReady=!this.sanctuaries.prepareAirSite(prep.cell);
      if(!prep.landmarksReady)return;
    }
    prep.sitesIdle=false;
    if(prep.ready){
      if(!this._wasOverBudget&&gap<speed*.9)this._warmAirTrees(prep,performance.now()+.35);
      return;
    }
    if(prep.idleProgress&&gap>speed*.62){prep.idleProgress=false;return;}
    // 尽量一帧只做一段。高速或低刷新率下临近边界时再逐渐补齐。
    // 把余下工作分散到越界前的时间里，只有不足 0.3 秒时才加快生成。
    const until=performance.now()+(gap<speed*.3 ? 1.4 : gap<speed*.74 ? .47 : 0);
    do{prep.ready=prep.steps.next().done;}while(!prep.ready&&performance.now()<until);
  }
  // 只在实际渲染之后借用帧间空闲时间；同步后备路径适用于低刷新率和不支持空闲回调的浏览器。
  queueFlightWork(){
    if(this._airIdle!=null||this.flight.phase!=='flying'||this.flight.cinematic?.active||this.replayLocked||
      this._flightSlack===0||
      typeof requestIdleCallback!=='function'||(!this._airPrep&&!this.garden?.pending?.steps&&!this._cellList.some(c=>c.waitingCover)&&!this._openWorld?.stream.plan.length))return;
    const ticket=this._airTicket;
    const job=this._airIdle=requestIdleCallback(deadline=>{
      if(job!==this._airIdle||ticket!==this._airTicket){this._airMetrics.discarded++;return;}
      this._airIdle=null;
      if(document.hidden||this.flight.phase!=='flying'||this.flight.cinematic?.active||this.replayLocked)return;
      const start=performance.now(),prep=this._airPrep;
      if(deadline.timeRemaining()<2.5||this._warpPending||this._flightSlack===0)return;
      if(prep&&!this._airCurrent(prep)){this._dropAirPrep();return;}
      if(prep?.cell.airSites&&!prep.landmarksReady&&deadline.timeRemaining()>5){
        prep.landmarksReady=!this.sanctuaries.prepareAirSite(prep.cell);
        prep.sitesIdle=true;
      }else if(prep&&!prep.ready){
        do{prep.ready=prep.steps.next().done;prep.idleProgress=true;}
        while(!prep.ready&&performance.now()-start<1.35&&deadline.timeRemaining()>2.5);
      }else if(prep&&!prep.end&&!this.streamOptions.legacyAir){
        this._warmAirTrees(prep,start+1.15);
      }else{
        const c=this._cellList.find(o=>o.waitingCover);
        if(c)this._finishCover(c,1);
        else if(!this.garden?.advanceIdle?.(deadline))advanceOpenWorldWork(this,Math.min(1.1,deadline.timeRemaining()-1.5),true);
      }
    });
  }
  cancelFlightWork(flush=true){
    finishSeason(this);
    this._flightSlack=undefined;
    if(this._airIdle!=null){cancelIdleCallback(this._airIdle);this._airIdle=null;}
    this._airTicket++;
    this.garden?.cancel();
    this.airMaterials.reset();
    this.flightBudget.reset();
    this.airMotion.reset();
    this._dropAirPrep();
    cancelOpenWorldWork(this,flush);
  }
  _finishCover(cell,budget){
    const until=performance.now()+budget;
    do{
      if(cell.waitingCover.next().done){
        cell.waitingCover=null;
        if(cell.details)cell.details.visible=false;
        this.lodZ=Infinity;
        break;
      }
    }while(performance.now()<until);
  }
  _showAirEffects(cell,all){
    const pending=cell.airEffects;
    if(!pending)return;
    const count=all?pending.length:1;
    for(let i=0;i<count;i++){
      const group=pending.pop();
      for(const obj of group)obj.layers.enable(0);
    }
    if(!pending.length)cell.airEffects=null;
  }
  get onSkyIsland(){return !!this.skyPlace;}
  set onSkyIsland(v){this.skyPlace=v?(typeof v==='string'?v:'skyisland'):null;}
  worldLength(){return Math.max(sanctuaryTrailEnd,this.map?.length||94);}
  _pruneDetachedWildlife(){
    pruneWildlifeRegistry(this);
  }
  syncCells(force=false){
    const streamStart=performance.now();
    const cineActive=!!this.flight?.cinematic?.active;
    const isFlying=!!this.flight?.active;
    const refX=cineActive?this.camera.position.x:this.x;
    const refZ=cineActive?this.camera.position.z:this.z;
    const rawCentre=Math.floor(-refZ/tileLength);
    const jumped=this.centre!==undefined&&Math.abs(rawCentre-this.centre)>=2;
    let centre=rawCentre;
    if(!force&&!jumped&&this.centre!==undefined&&Math.abs(rawCentre-this.centre)===1){
      const bZ=rawCentre>this.centre?-rawCentre*tileLength:-this.centre*tileLength;
      if(Math.abs(refZ-bZ)<2.4)centre=this.centre;
    }
    let owRefX=refX,owRefZ=refZ;
    if(!force&&!jumped){
      if(this._owRefX!==undefined&&Math.abs(refX-this._owRefX)<6){
        const cNewX=chunkIndexX(refX),cPrevX=chunkIndexX(this._owRefX);
        if(Math.abs(cNewX-cPrevX)===1){
          const bX=chunkBoundsX(Math.max(cNewX,cPrevX))[0];
          if(Math.abs(refX-bX)<2.4)owRefX=this._owRefX;
        }
      }
      if(this._owRefZ!==undefined&&Math.abs(refZ-this._owRefZ)<6){
        const cNewZ=chunkIndexZ(refZ),cPrevZ=chunkIndexZ(this._owRefZ);
        if(Math.abs(cNewZ-cPrevZ)===1){
          const bZ=chunkBoundsZ(Math.max(cNewZ,cPrevZ))[0];
          if(Math.abs(refZ-bZ)<2.4)owRefZ=this._owRefZ;
        }
      }
    }
    this._owRefX=owRefX;this._owRefZ=owRefZ;
    const profile=this.getQualityProfile();
    const radius=(isFlying||cineActive)?Math.min(profile.tileRadius,1):profile.tileRadius;
    const flyAhead=!force&&!jumped&&!cineActive&&!this.replayLocked&&this.flight.phase==='flying'&&!this._warpPending;
    if(this._airPrep&&!this._airCurrent(this._airPrep)){
      this._airMetrics.turns++;
      this._dropAirPrep();
    }
    for(const c of this._cellList){
      if(c.airEffects)this._showAirEffects(c,!flyAhead||Math.abs((c.k+.5)*tileLength+refZ)<tileLength/2+30);
      if(c.waitingCover&&!flyAhead){
        if(!force&&this.flight.phase==='landing'&&this.flight.air>.42)this._finishCover(c,1.0);
        else this._finishCover(c,Infinity);
      }
    }
    if(this._airPrep&&(!flyAhead||this._airPrep.profile!==profile))this._dropAirPrep();
    if(this._airLabelsLimited&&(!isFlying||cineActive||this.replayLocked)){
      for(const c of this._cellList)if(c.airLabels){
        for(const label of c.airLabels){
          if(label.isMesh)label.material.visible=true;
          else label.userData.airVisible=true;
        }
        c.refreshPlates?.();
      }
      this._airLabelsLimited=false;
      this.lodZ=Infinity;
    }
    const vz=cineActive?0:(isFlying?this.flight.vz:(this.mode==='auto'?-this.autoSign*this.speed:this._prevZ!==undefined?(this.z-this._prevZ)*30:0));
    const simNow=this.elapsed||0;
    const simDt=this._prewarmLastElapsed===undefined?0:clamp(simNow-this._prewarmLastElapsed,0,.25);
    this._prewarmLastElapsed=simNow;
    let extra=null;
    if(cineActive||isFlying||Math.abs(refX)>64){
      this._prewarmSustainDir=0;this._prewarmSustainDur=0;
    }else{
      const dir=vz<=-2.2?1:vz>=2.2?-1:0;
      if(dir===0){
        this._prewarmSustainDir=0;this._prewarmSustainDur=0;
      }else if(dir===this._prewarmSustainDir){
        this._prewarmSustainDur+=simDt;
      }else{
        this._prewarmSustainDir=dir;this._prewarmSustainDur=simDt;
      }
      if(this._prewarmSustainDir!==0&&this._prewarmSustainDur>=.4&&typeof pickPrewarmTile==='function'){
        extra=pickPrewarmTile(refZ,vz,tileLength,this.worldLength(),radius);
      }
    }
    const maxK=Math.ceil(this.worldLength()/tileLength)+1;
    let lookTile=null,lookAtPos=null;
    if(cineActive){
      const lookAt=this.flight?.cinematic?._lastSample?.lookAt;
      if(Array.isArray(lookAt)&&Number.isFinite(lookAt[2])){
        lookAtPos=lookAt;
        if(!Number.isFinite(lookAt[0])||Math.abs(lookAt[0])<=64){
          lookTile=clamp(Math.floor(-lookAt[2]/tileLength),-1,maxK);
        }
      }
    }
    const skipCine1D=cineActive&&!force&&Math.abs(refX)>64;
    let cooldownExpired=false;
    if(!skipCine1D){
      if(this._prewarmCooldowns.size){
        for(const [k,exp] of this._prewarmCooldowns){
          if(simNow>=exp||Math.abs(k-centre)>radius+2){cooldownExpired=true;break;}
        }
      }
      if(!cooldownExpired&&this._cellCooldowns.size){
        for(const [k,exp] of this._cellCooldowns){
          if(simNow>=exp||Math.abs(k-centre)>radius+1){cooldownExpired=true;break;}
        }
      }
    }
    let evicted=false,builtAny=false,cellsPending=false;
    if(!skipCine1D&&(this._cellsPending || this.centre!==centre || this._prewarmTile!==extra || this._cineLookTile!==lookTile || force || cooldownExpired)){
      this.centre=centre;
      const prevPrewarm=this._prewarmTile;
      this._prewarmTile=extra;
      this._cineLookTile=lookTile;
      const keep=new Set();
      for(let k=Math.max(-1,centre-radius);k<=Math.min(maxK,centre+radius);k++)keep.add(k);
      if(extra!==null&&extra!==undefined&&extra>=-1)keep.add(extra);
      if(lookTile!==null)keep.add(lookTile);
      for(const k of keep){this._prewarmCooldowns.delete(k);this._cellCooldowns.delete(k);}
      if(!force&&!jumped){
        if(prevPrewarm!==null&&prevPrewarm!==undefined&&prevPrewarm>=-1&&!keep.has(prevPrewarm)&&this.cells.has(prevPrewarm)&&Math.abs(prevPrewarm-centre)<=radius+2){
          if(!this._prewarmCooldowns.has(prevPrewarm))this._prewarmCooldowns.set(prevPrewarm,simNow+4.8);
        }
        for(const k of this.cells.keys()){
          if(!keep.has(k)&&k>=-1&&k<=maxK&&Math.abs(k-centre)<=radius+1&&!this._prewarmCooldowns.has(k)){
            if(!this._cellCooldowns.has(k))this._cellCooldowns.set(k,simNow+4.8);
          }
        }
        for(const [k,exp] of this._prewarmCooldowns){
          if(simNow>=exp||Math.abs(k-centre)>radius+2||k<-1||k>maxK||!this.cells.has(k)){
            this._prewarmCooldowns.delete(k);
          }else{
            keep.add(k);
          }
        }
        for(const [k,exp] of this._cellCooldowns){
          if(simNow>=exp||Math.abs(k-centre)>radius+1||k<-1||k>maxK||!this.cells.has(k)){
            this._cellCooldowns.delete(k);
          }else{
            keep.add(k);
          }
        }
      }else{
        this._prewarmCooldowns.clear();
        this._cellCooldowns.clear();
        // 航点跳到林径相邻区时，最多复用一行已有地块。短期折返不必重建整个水镜与街区。
        if(!this.streamOptions.legacyAir&&this.flight.phase==='flying'&&!cineActive&&!this.replayLocked){
          for(const k of [centre+radius+1,centre-radius-1]){
            if(!this.cells.has(k)||keep.has(k)||k< -1||k>maxK)continue;
            this._cellCooldowns.set(k,simNow+4.8);
            keep.add(k);
            break;
          }
        }
      }
      let liveCells=this.cells.size;
      for(const [k,cell] of this.cells)if(!keep.has(k)||(cell._cineLite&&(force||(!cineActive&&!isFlying&&Math.abs(k-centre)<=1&&!evicted)))){
        if(keep.has(k)?false:(cineActive&&liveCells<=10))continue;
        this.groveView?.disposeChunk(cell.group);
        this.vegetation?.disposeChunk(cell.group);
        if(this.ecology)this.ecology.unloadChunk('tile:'+k);
        else unloadWildlifeChunk(this,'tile:'+k);
        if(cell.airEffects)this._showAirEffects(cell,true);
        cell.waitingCover?.return();
        disposeGroup(cell.group);this.cells.delete(k);
        liveCells--;
        evicted=true;
      }
      if(evicted)this._pruneDetachedWildlife();
      for(const k of keep)if(!this.cells.has(k)){
        if(cineActive&&!force&&builtAny){cellsPending=true;break;}
        const t0=performance.now();
        const useCineLite=cineActive&&!force&&this.camera.position.y>=18;
        const prepared=this._airPrep?.cell.k===k&&this._airCurrent(this._airPrep)?this._airPrep:null;
        if(prepared){
          this._airPrep=null;
          // 极快转身或低帧率来不及预备时，这一帧补齐，绝不展示半个地块。
          while(!prepared.ready)prepared.ready=prepared.steps.next().done;
        }
        this._buildLiteProfile=useCineLite;
        let cell;
        try{
          cell=this.buildCell(parent=>{
            populateTile(this,parent,k,!!prepared);
            addLandmarks(this,parent,k);
            addLife(this,parent,k);
          },k,prepared?.cell);
        }finally{
          this._buildLiteProfile=false;
          this._discardAirSites(prepared?.cell);
        }
        if(useCineLite)cell._cineLite=true;
        if(prepared&&flyAhead){
          // 最远地块的初次着色器编译错开，最近 30 米内、落地、回看、传送均立即显示。
          const families=new Map();
          cell.group.traverse(o=>{
            const m=o.material;
            if(!m?.isShaderMaterial||!o.layers.isEnabled(0))return;
            let group=families.get(m.vertexShader);
            if(!group){
              if(families.size>=5)return;
              group=[];families.set(m.vertexShader,group);
            }
            group.push(o);o.layers.disable(0);
          });
          if(families.size)cell.airEffects=Array.from(families.values());
        }
        this.cells.set(k,cell);
        this.governor.recordTileBuild(performance.now()-t0);
        builtAny=true;
      }
      this._cellsPending=cellsPending;
    }
    const owState=this._openWorld;
    const owCx=chunkIndexX(owRefX),owCz=chunkIndexZ(owRefZ);
    const owFlying=isFlying||!!this.skyPlace||cineActive;
    const owLookX=Array.isArray(lookAtPos)&&Number.isFinite(lookAtPos[0])?chunkIndexX(lookAtPos[0]):NaN;
    const owLookZ=Array.isArray(lookAtPos)&&Number.isFinite(lookAtPos[2])?chunkIndexZ(lookAtPos[2]):NaN;
    const owThemeSame=!!owState&&owState.root?.parent&&
      owState.season===this.season&&owState.light===this.light&&owState.quality===this.quality&&
      (owState.total>=50)===(this.total>=50)&&(owState.total>=365)===(this.total>=365);
    const owLookSame=(Number.isNaN(owLookX)&&Number.isNaN(this._lastOwLookX))||(owLookX===this._lastOwLookX&&owLookZ===this._lastOwLookZ);
    const nearCore=isFlying&&Math.abs(owRefX)<60&&owRefZ> -200;
    const needOwSync=(force||!builtAny||jumped||this._warpApplying)&&(force||!owThemeSame||(owState.buildQueue&&owState.buildQueue.length>0)||
      this._lastOwCore!==nearCore||
      this._lastOwCx!==owCx||this._lastOwCz!==owCz||this._lastOwFly!==owFlying||
      this._lastOwQual!==this.quality||this._lastOwCine!==cineActive||!owLookSame);
    let owChanged=false;
    if(needOwSync){
      const owOpts=this._owSyncOpts;
      // 起飞前脚下地形已经就绪，远处新进入的边界区块沿用每帧预算。
      owOpts.force=force&&(this.streamOptions.legacyAir||!owThemeSame||
        !(this.flight.phase==='launch'||this._warpApplying&&isFlying));
      owOpts.cinematic=cineActive;owOpts.flying=isFlying;owOpts.lookAt=lookAtPos;
      owChanged=ensureOpenWorldChunks(this,owRefX,owRefZ,owOpts);
      this._lastOwCore=nearCore;
      this._lastOwCx=owCx;this._lastOwCz=owCz;this._lastOwFly=owFlying;
      this._lastOwQual=this.quality;this._lastOwCine=cineActive;
      this._lastOwLookX=owLookX;this._lastOwLookZ=owLookZ;
    }
    if(evicted||builtAny){
      this._cellGeneration++;this.collect();this.lodZ=Infinity;
    }
    if(evicted||builtAny||owChanged)this.shadows(true);
    if(flyAhead&&!builtAny&&!owChanged&&simDt>0)this._prepareAirTerrain(centre,radius,maxK,vz,profile);
    if(!this.streamOptions.legacy&&this._openWorld){
      const spare=(this.quality>=2?1.6:2.0)-(performance.now()-streamStart);
      const budget=(this._wasOverBudget&&!this._openWorld.stream.lease)||!simDt||builtAny||owChanged?0:Math.min(1,spare);
      advanceOpenWorldWork(this,budget);
    }
  }
  detailLevel(){
    const cineActive=!!this.flight?.cinematic?.active;
    const refX=cineActive?this.camera.position.x:this.x;
    const refY=cineActive?this.camera.position.y:this.y;
    const refZ=cineActive?this.camera.position.z:this.z;
    const curLayer=cineActive?'cinematic':this.layer;
    const high=!this.indoor&&(this.flight.active||cineActive||this.replayOverview);
    for(const c of this._cellList)if(c.updateAerial)c.updateAerial(this.camera.position,high);
    if(Math.abs(refZ-this.lodZ)<1.2 && Math.abs(refX-this.lodX)<1.2 && Math.abs(refY-this.lodY)<1.5 && this.lodLayer===curLayer)return;
    this.lodZ=refZ;this.lodX=refX;this.lodY=refY;this.lodLayer=curLayer;
    const profile=this.getQualityProfile();
    const radius=cineActive?Math.max(profile.crownNearRadius,26):(this.flight.air>.4||this.skyPlace?8:this.indoor?(this.quality===1?13:22):profile.crownNearRadius);
    if(this._cellList.length!==this.cells.size)this.collect();
    const crowns=this.crowns;
    const radSq=radius*radius;
    for(let i=0;i<crowns.length;i++){
      const tree=crowns[i];
      const dx=tree.position.x-refX,dz=tree.position.z-refZ;
      tree.geometry=(dx*dx+dz*dz<radSq)?tree.userData.near:tree.userData.far;
    }
    const distance=profile.detailDistance;
    const groupDist=profile.groupDistance;
    const cells=this._cellList;
    for(let i=0;i<cells.length;i++){
      const c=cells[i],k=c.k;
      // 仅延迟远处不可读的文字纹理。木牌、工作树和拾取保持原样，回看筛选继续由 GroveView 控制。
      if(c.airLabels&&this.flight.active&&!cineActive&&!this.replayLocked){
        this._airLabelsLimited=true;
        const extra=this.flight.phase==='landing'?(1-this.flight.air)*105:0;
        let relabel=false;
        for(const label of c.airLabels){
          const wasVisible=label.isMesh?label.material.visible:label.userData.airVisible;
          const radius=(!label.isMesh||label.geometry.parameters.width<1?25:42)+extra+(wasVisible?1.5:0);
          const visible=label.position.distanceToSquared(this.camera.position)<radius*radius;
          if(label.isMesh)label.material.visible=visible;
          else if(visible!==wasVisible){label.userData.airVisible=visible;relabel=true;}
        }
        if(relabel)c.refreshPlates?.();
      }
      const gap=Math.abs((k+.5)*tileLength+refZ)-tileLength/2;
      const gdx=Math.max(0,Math.abs(refX)-56),gdz=Math.max(0,gap);
      const dist2D=Math.sqrt(gdx*gdx+gdz*gdz);
      if(c.details)c.details.visible=cineActive?(refY<18&&gap<Math.max(distance,45)):(this.flight.air<=.35&&!this.skyPlace&&gap<(this.indoor?18:distance));
      c.group.visible=cineActive||!!this.skyPlace||(this.flight.active?(dist2D<groupDist+10):gap<(this.indoor?38:groupDist));
    }
  }
  collect(){
    const current=Array.from(this.cells.values());
    for(let ci=0;ci<current.length;ci++){
      const c=current[ci],blocks=c.blocks;
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
      for(let i=0;i<blocks.length;i++){
        const b=blocks[i],rx=b.r||0,rz=b.depth||rx;
        if(b.x-rx<minX)minX=b.x-rx;
        if(b.x+rx>maxX)maxX=b.x+rx;
        if(b.z-rz<minZ)minZ=b.z-rz;
        if(b.z+rz>maxZ)maxZ=b.z+rz;
      }
      c.bMinX=minX;c.bMaxX=maxX;c.bMinZ=minZ;c.bMaxZ=maxZ;
    }
    this._cellList=current;
    this._lbDirty=true;
    this.interactive=current.flatMap(c=>c.hits);
    this.obstacles=current.flatMap(c=>c.blocks);
    this.crowns=current.flatMap(c=>c.group.children.filter(o=>o.userData.action));
    this.lamps=current.flatMap(c=>c.lamps);
  }
  getLocalBlocks(x,z){
    const rBlocks=this.regions?.extraBlocks?.();
    const rLen=rBlocks?rBlocks.length:0;
    const dx=x-this._lbX,dz=z-this._lbZ;
    if(this._lbDirty||this._lbRegLen!==rLen||!(dx*dx+dz*dz<25)){
      this._lbX=x;this._lbZ=z;this._lbDirty=false;this._lbRegLen=rLen;
      const outC=this._localCellBlocks,outR=this._localRegBlocks;
      outC.length=0;outR.length=0;
      const rad=15.0;
      const cl=this._cellList;
      if(cl&&cl.length){
        for(let ci=0;ci<cl.length;ci++){
          const c=cl[ci];
          if(x+rad<c.bMinX||x-rad>c.bMaxX||z+rad<c.bMinZ||z-rad>c.bMaxZ)continue;
          const blocks=c.blocks;
          for(let i=0;i<blocks.length;i++){
            const b=blocks[i],r=(b.depth||b.r||0)+rad;
            if(Math.abs(x-b.x)<=r&&Math.abs(z-b.z)<=r)outC.push(b);
          }
        }
      }else{
        const obs=this.obstacles;
        for(let i=0;i<obs.length;i++){
          const b=obs[i],r=(b.depth||b.r||0)+rad;
          if(Math.abs(x-b.x)<=r&&Math.abs(z-b.z)<=r)outC.push(b);
        }
      }
      if(rLen){
        for(let i=0;i<rLen;i++){
          const b=rBlocks[i],r=(b.depth||b.r||0)+rad;
          if(Math.abs(x-b.x)<=r&&Math.abs(z-b.z)<=r)outR.push(b);
        }
      }
    }
    return this._localCellBlocks;
  }
  clearWorld(retainGarden=false){
    this.memorial?.clear();
    this.replayMemorial=false;
    this.airMaterials.clearPasses();
    if(this._warpPending)this._invalidateWarp();
    if(!retainGarden)this.garden.clear();
    this._dropAirPrep();
    this._airLabelsLimited=false;
    this.cabinHome?.detachCabin?.();this.study?.detachDesk?.();this.companion?.detachCabin?.();
    if(this.ecology)this.ecology.resetWorld();
    else disposeWildlife(this);
    this.flight.cleanSky();this.reflection.dispose();this.delight.resetWorld();this.sanctuaries.resetWorld();this.regions?.resetWorld();this.shanshui?.resetWorld?.();this.cycling?.resetWorld?.();this.props.resetWorld();this.groveView?.resetWorld();this.stillRig=null;
    this._cabinKeepsakeRefresh=null;this._natureCooldowns.clear();this._natureCheckAt=0;this._natureGlobalCooldown=0;
    this._wildlifeActors={deer:[],birds:[],cranes:[],chickadees:[],squirrels:[],foxes:[],koi:[],fireflies:[],rabbits:[],butterflies:[],swans:[]};
    this._cellList=[];
    this._localCellBlocks.length=0;this._localRegBlocks.length=0;
    this._lbX=NaN;this._lbZ=NaN;this._lbDirty=true;this._lbRegLen=-1;
    this._prevLamps.clear();
    this._prewarmCooldowns.clear();
    this._cellCooldowns.clear();
    this._prewarmSustainDir=0;this._prewarmSustainDur=0;this._prewarmLastElapsed=undefined;this._prewarmTile=null;
    this._animTick=-1;this._reflectFrame=-1;this._owRefX=undefined;this._owRefZ=undefined;this._cellsPending=false;
    this._lampCx=NaN;this._lampCy=NaN;this._lampCz=NaN;this._lampLight=-1;this._lampTotalCount=-1;this._lampResCount=0;this._lampHasFlicker=false;
    this._ghT.fill(-1);this._ghSlot=0;
    this._lastOwCx=NaN;this._lastOwCz=NaN;this._lastOwFly=null;this._lastOwQual=-1;this._lastOwCine=null;this._lastOwLookX=NaN;this._lastOwLookZ=NaN;
    this.interactive=[];this.obstacles=[];this.crowns=[];this.lamps=[];this.globalLamps=[];
    this.cancelFlightWork();
    this.cells.forEach(c=>{this._showAirEffects(c,true);c.waitingCover?.return();this.groveView?.disposeChunk(c.group);this.vegetation?.disposeChunk(c.group);disposeGroup(c.group);});this.cells.clear();
    disposeOpenWorldChunks(this);
    this.models.forEach(g=>g.dispose());this.models.clear();
    if(this.rig){this.rig.dispose();this.rig=null;}
  }
  refreshCabinKeepsakes(){
    if(this._cabinKeepsakeRefresh)this._cabinKeepsakeRefresh();
    this.markDirty();
  }
  setAtlas(data,opts={}){
    const first=!this.atlas;
    this._invalidateWarp();
    document.getElementById('warpVeil')?.classList.remove('active');
    if(!first&&this.flight?.cinematic?.active)this.stopCinematic('atlas');
    if(this.indoor&&data.total<this.indoor.unlock)this.leave(false);
    const anchor=-this.z;
    const stamp=first||this.indoor||this.skyPlace||this.flight.active||this.mode==='sit'||anchor<6?null:this.nearestDay(anchor);
    this.atlas=data;this.total=data.total;
    if(first)this._atlasSetAtMs=performance.now();
    this.delight.setup(data);
    this.sanctuaries.setup(data);
    this.map=layout(data);
    this.quality=normalizeQualityTier(data.quality);this.soft=!!data.soft;
    if(first||data.renderPolicy!==undefined)this.governor.setPolicy(data.renderPolicy);
    if(first||data.steadyFlight!==undefined)this.steadyFlight=data.steadyFlight===true;
    if(this.weekTour){
      if(!this.total||!this.map.days.length){
        this.stopWeekTour(false,false);
        this.events.notice?.('林地记录已更新，已停止林径漫游');
      }else if(this.weekTour.plan){
        const rebound=rebindRangeTourPlan(this.weekTour.plan,{map:this.map,worldLength:this.worldLength()},this.weekTour.activeDay?.day||null);
        if(!rebound.ok||rebound.stopped){
          this.stopWeekTour(false,false);
          this.events.notice?.(rebound.message||'当前漫游日期已变化，已停止林径漫游');
        }else{
          this.weekTour.plan=rebound.plan;
          this.weekTour.stops=rebound.plan.stops;
          this.weekTour.knots=rebound.plan.knots;
          this.weekTour.index=rebound.index;
          this.weekTour.activeDay=rebound.activeDay;
          this.weekTour.totalDur=rebound.plan.totalDur;
          this.weekTour.elapsed=rebound.elapsed;
          this.weekTour.softStep=rebound.plan.softStep;
        }
      }else{
        this.stopWeekTour(false,false);
      }
    }
    if(!first&&!this.indoor&&!this.skyPlace&&!this.flight.active){
      const inTrailCorridor=this.z<=12&&Math.abs(this.x-track(Math.max(0,anchor)))<=48;
      if(inTrailCorridor){
        const next=stamp&&this.map.days.find(d=>d.day===stamp.day);
        const s=clamp(next&&Math.abs(anchor-stamp.s)<40?next.s+anchor-stamp.s:anchor,-6,this.worldLength());
        this.x=track(s)+(this.mode==='auto'?0:this.x-track(anchor));this.z=-s;
      }
    }
    this.sceneOptions(data.season,data.light,true);
    if(first||opts.syncTraveler)this.flight.setup(data);
    if(first)this.setMode(data.mode||'free',true);
  }
  sceneOptions(season,light,force=false){
    this.seasonChoice=season;this.lightChoice=light;
    const now=new Date(), s=season||seasonAt(now), l=light||lightAt(now);
    if(!force && this.season===s && this.light===l && this.quality===this.lastQuality)return;
    return replaceSeason(this,()=>this._replaceTheme(s,l));
  }
  _replaceTheme(s,l){
    if(this.quality!==this.lastQuality)this.governor.restoreClarity();
    this._diag.rebuilds++;
    this.clearWorld(this.garden.retainTheme(s,l));
    this.season=s;this.light=l;this.quality=normalizeQualityTier(this.quality);this.lastQuality=this.quality;
    const profile=this.getQualityProfile();
    this.renderer.shadowMap.enabled=profile.shadows;
    this.rig=lightRig(this);
    this._baseFogDensity=this.scene.fog?.density??null;
    if(this.rig?.key?.shadow){
      this.rig.key.castShadow=profile.shadows;
      if(this.rig.key.shadow.mapSize.x!==profile.shadowMapSize){
        this.rig.key.shadow.mapSize.setScalar(profile.shadowMapSize);
        if(this.rig.key.shadow.map){this.rig.key.shadow.map.dispose();this.rig.key.shadow.map=null;}
      }
      if(Number.isFinite(profile.shadowFrustum)&&this.rig.key.shadow.camera){
        const fr=profile.shadowFrustum;
        Object.assign(this.rig.key.shadow.camera,{left:-fr,right:fr,bottom:-fr,top:fr});
        this.rig.key.shadow.camera.updateProjectionMatrix();
      }
      this.rig.key.shadow.radius=profile.shadowSoft?1:0;
    }
    this.airMaterials.prime(this,profile);
    this.resize();this.syncCells(true);
    this.sanctuaries.buildGlobal();
    this.sanctuaries.prepareNorth();
    this.regions.buildAll();
    this.airMaterials.primeArrival(this);
    this.shanshui?.setTheme?.({season:this.season,light:this.light,weather:this.weatherChoice,quality:this.quality,soft:this.soft});
    this.watercraft?.setTheme?.();
    this.angling?.setTheme?.();
    this.cycling?.setTheme?.();
    this.leisure?.setTheme?.();
    this.atmosphere?.setTheme({season:this.season,light:this.light,weather:this.weatherChoice,qualityProfile:profile,soft:this.soft});
    this.water?.buildGlobal({season:this.season,light:this.light,weather:this.weatherChoice,qualityProfile:profile,total:this.total});
    this.delight.spawnKeepsakes();
    this.props.rebindAfterWorldRebuild?.();
    if(this.flight.active){this.flight.ensureSky();this.flight.map?.update(0);return;}
    this.updateRoom(this.walkHeight(this.x,this.z));
    this.y=this.walkHeight(this.x,this.z)+this.eye();
    if(!this.seated&&!this.canStand(this.x,this.z)){
      if(this.skyPlace){
        const sky=this._findLandmark(this.skyPlace);
        if(sky)this.setAt(-sky.visit.z,sky.visit.x,sky.visit.yaw,sky.visit.pitch,sky.id);
      }else{
        const safe=this.findSafeStand(this.x,this.z);
        this.setAt(-safe.z,safe.x,this.yaw,this.pitch,false);
      }
    }
    this.syncAirscape(0);
  }
  syncAirscape(dt=0){
    const cineActive=!!this.flight?.cinematic?.active;
    const need=this.flight.active||!!this.skyPlace||cineActive;
    if(this._openWorld?.northWings){
      for(const wing of this._openWorld.northWings)wing.visible=!need;
    }
    if(need){
      this.flight.ensureSky();
      this.flight.map?.update(dt);
    }else if(this.flight.map){
      this.flight.cleanSky();
    }
  }
  nearestDay(s=-this.z){
    const list=this.map.days;
    if(!list.length)return null;
    let low=0, high=list.length;
    while(low<high){
      const n=(low+high)>>1;
      if(list[n].s-5.25<=s)low=n+1;else high=n;
    }
    return list[Math.max(0,low-1)];
  }
  groundHeight(x,z){
    if(x>146&&this.garden.enabled){
      const deck=islandHeight(x,z);
      if(deck!==null)return deck;
    }
    const tot=this.total|0;
    const gx=this._ghX,gz=this._ghZ,gt=this._ghT,gy=this._ghY;
    for(let i=0;i<64;i++){
      if(gt[i]===tot&&gx[i]===x&&gz[i]===z)return gy[i];
    }
    const b=OPEN_WORLD_BOUNDS;
    let res;
    const ac=sampleAcademySurface(x,z,tot,this._acSurfOut);
    if(ac.hit){
      res=ac.y;
    }else if(x>=b.coreMinX&&x<=b.coreMaxX&&z>=b.coreMinZ&&z<=b.coreMaxZ){
      const fy=floorY(x,z,tot);
      res=fy===terrain(x,z,tot)?sanctuaryFloorY(x,z,tot):fy;
    }else{
      const owOver=openWorldWalkableOverride(x,z,tot,this._owWalkOut);
      res=(owOver&&owOver.walkable&&Number.isFinite(owOver.y))?owOver.y:openWorldFloorY(x,z,tot);
    }
    const slot=this._ghSlot;
    gx[slot]=x;gz[slot]=z;gt[slot]=tot;gy[slot]=res;
    this._ghSlot=(slot+1)&63;
    return res;
  }
  walkHeight(x,z){
    if(this.skyPlace==='skybridge')return 38.5;
    if(this.skyPlace==='skyisland')return 27.5;
    if(this.skyPlace==='cloudchain')return 33.5;
    return this.groundHeight(x,z);
  }
  // Jump only to an existing landmark or day. The timer belongs to the native host.
  setAt(s,x=track(s),yaw=facing(s),pitch=.01,sky=false) {
    this._vistaTurn=null;
    this.interruptWarp();
    this.garden.stroll=null;
    this.flight.stopCinematic?.('move');this.flight.cancelEmote?.('move');
    this.flight.end();this.flight.resetOrbit();this.flight.back=0;this.flight.heading=yaw;
    this.seated=null;this.standAt=null;this.outdoorStandAt=null;this.yawVel=0;this.pitchVel=0;
    if(this.regions)this.regions._activeSoak=false;
    const b=OPEN_WORLD_BOUNDS;
    this.skyPlace=this._resolveSkyPlace(sky,x,-s);
    this.telescopeMode=false;this.spyglassMode=false;
    const maxS=Math.max(-b.minZ,this.worldLength()+1);
    const clampedS=clamp(s,-b.maxZ,maxS);
    this.x=clamp(x,b.minX,b.maxX);
    this.z=-clampedS;
    if(this.z<b.minZ&&Math.abs(this.x-track(clampedS))>50)this.z=b.minZ;
    this.yaw=yaw;this.pitch=pitch;
    this.syncCells();this.shadows();this.keys.clear();this.resetSprint();
    const footY=this.walkHeight(this.x,this.z);
    this.updateRoom(footY);
    this.y=this.walkHeight(this.x,this.z)+this.eye();this.turn=0;
    this.lodZ=Infinity;this.lastStill=null;
    if(this.rig){this.flight.camera(0,this.time.value);this.syncAirscape(0);}
    this.events.moved?.();
  }
  _invalidateWarp(){
    this._warpPending=false;
    this._warpSeq++;
    clearTimeout(this._warpTimer);this._warpTimer=0;
    document.getElementById('warpVeil')?.classList.remove('active');
  }
  interruptWarp(){
    if(this._warpPending&&!this._warpApplying){
      this._airMetrics.manualCancel++;
      this._invalidateWarp();
      this.cancelFlightWork(false);
    }
  }
  cancelWarp(){
    this._invalidateWarp();
    this.cancelFlightWork();
    this.stopWeekTour();
    this.flight?.stopCinematic?.('warp');
    this.flight?.cancelEmote?.('warp');
  }
  setReplayCamera(x,z,yaw,pitch,opts={}){
    // 快速连点近处目标或退出时，不能让上一段淡入的异步回调把镜头拉回去。
    this.cancelWarp();
    const apply=()=>{
      if(!this.replayLocked)return;
      this.replayInspect=true;
      this.replayMemorial=Number.isFinite(opts.memorialY);
      this.replayTreeId=opts.treeId;
        this.replayOverview=!!opts.overview;
      const b=OPEN_WORLD_BOUNDS;
      const maxS=Math.max(-b.minZ,this.worldLength()+1);
      const clampedS=clamp(-z,-b.maxZ,maxS);
      this.x=clamp(x,b.minX,b.maxX);
      this.z=-clampedS;
      this.yaw=yaw;
      this.pitch=clamp(pitch,this.flight.active?-1.49:-1.17,this.flight.active?.38:1.16);
      this.yawVel=0;this.pitchVel=0;
      this.keys.clear();
      this.syncCells();
      this.y=this.replayMemorial?opts.memorialY:this.walkHeight(this.x,this.z)+(opts.overview?22:opts.pot?1.24:3.35);
      const tree=this.map?.trees.get(opts.treeId);
      if(tree){
        const distance=Math.hypot(tree.x-this.x,tree.z-this.z);
        this.pitch=Math.atan2(this.groundHeight(tree.x,tree.z)+(opts.overview?1.1:1.75)-this.y,Math.max(1,distance));
      }
      this.detailLevel();
      this.flight.camera(0,this.time.value);
      this.shadows(true);
      this.markDirty();
      this.events.replayFocused?.();
    };
    if(opts.fadeTransition&&!this.soft){
      const veil=document.getElementById('warpVeil');
      if(veil){
        const seq=++this._warpSeq;
        clearTimeout(this._warpTimer);
        veil.classList.add('active');
        this._warpTimer=setTimeout(()=>{
          if(seq!==this._warpSeq){veil.classList.remove('active');return;}
          apply();
          this._warpTimer=setTimeout(()=>{if(seq===this._warpSeq)veil.classList.remove('active');},180);
        },140);
        return;
      }
    }
    apply();
  }
  startWeekTour(treeDays,opts={}){
    const plan=buildRangeTourPlan(treeDays,{map:this.map,worldLength:this.worldLength()},{
      maxStops:7,
      oblique:!!opts.oblique,
      quietSitOnSingle:!!opts.quietSitOnSingle,
      soft:this.soft,
      range:opts.range||'week'
    });
    if(!plan.ok){
      this.events.notice?.(plan.message||'这段时间还没有已种下的树可供漫游');
      return false;
    }
    this.cancelWarp();
    if(this.flight.active)this.flight.end();
    if(this.indoor)this.leave(false);
    if(this.seated)this.stand();
    this.setMode('free');

    const firstSample=sampleRangeTourPlan(plan,0);
    if(plan.oblique&&firstSample.y!=null){
      this.flight.launchAt(firstSample.x,firstSample.z,firstSample.y,firstSample.yaw,firstSample.pitch);
      this.flight.setCameraMode?.('oblique');
    }else{
      this.setAt(firstSample.s,firstSample.x,firstSample.yaw,firstSample.pitch,false);
    }
    this.weekTour={
      plan,stops:plan.stops,knots:plan.knots,index:0,activeDay:plan.stops[0],
      elapsed:0,totalDur:plan.totalDur,stepTimer:0,softStep:plan.softStep,
      oblique:!!plan.oblique,quietSit:!!plan.quietSit
    };
    const prefix=plan.quietSit?'林下静坐':plan.oblique?'斜俯视漫游':'林径漫游';
    this.events.notice?.(prefix+' (1/'+plan.stops.length+') · '+dateText(plan.stops[0].day)+' · '+plan.stops[0].count+' 棵树');
    this.events.moved?.();
    this.markDirty();
    return true;
  }
  startShortBreakRoute(){
    this.cancelWarp();
    if(this.flight.active)this.flight.end();
    if(this.indoor)this.leave(false);
    if(this.seated)this.stand();
    this.setMode('free');
    const todayRow=this.map?.days?.[0];
    const startS=todayRow?clamp(todayRow.s-4.2,0,this.worldLength()):0;
    const endS=this.total>=50?21:Math.min(this.worldLength(),Math.max(18,startS+16));
    this.setAt(startS,track(startS),facing(startS),.04,false);
    this.mode='auto';this.autoSign=endS>=startS?1:-1;
    this.events.mode?.('auto');
    this.events.notice?.('5 分钟林间短游 · 按移动键、拖动或 Esc 随时停步');
    this.markDirty();
    return true;
  }
  stopWeekTour(completed=false,notify=false,keepView=false){
    if(!this.weekTour)return false;
    const wasOblique=!!this.weekTour.oblique;
    const wasQuiet=!!this.weekTour.quietSit;
    this.weekTour=null;
    const veil=document.getElementById('warpVeil');
    if(veil){veil.classList.remove('active');veil.style.opacity='';}
    if(wasOblique&&this.flight.active&&!keepView){this.flight.setCameraMode?.('follow');}
    this.markDirty();
    if(completed)this.events.notice?.(wasOblique?'斜俯视漫游结束 · 可自由飞行，按 F 降落':wasQuiet?'林下小憩已结束，随时可继续漫步':'林径漫游已走完，已停在最近一天的树下');
    else if(notify)this.events.notice?.(wasOblique?'已改为自由飞行 · 按 F 降落':'已停止林径漫游');
    this.events.moved?.();
    return true;
  }
  _weekAirPose(pose){
    // 与 launchAt 相同的地形净空。换镜时同时写入目标和实际高度，避免接手第一帧突然下坠。
    this.y=this.flight.alt=clamp(Math.max(pose.y,this.walkHeight(this.x,this.z)+12),13,68);
    this.flight.heading=pose.yaw;
  }
  advanceWeekTour(dt){
    const tour=this.weekTour;
    if(!tour)return;
    if(!this.total||!this.map?.days?.length||(!tour.oblique&&this.flight.active)||this.indoor||this.seated){this.stopWeekTour();return;}
    if(this.soft){
      tour.stepTimer+=dt;
      if(tour.stepTimer<tour.softStep)return;
      tour.stepTimer-=tour.softStep;
      tour.index++;
      if(tour.index>=tour.stops.length){this.stopWeekTour(true);return;}
      const st=tour.stops[tour.index];
      tour.activeDay=st;
      const pose=tour.oblique?st.aerial:st;
      this.x=pose.x;this.z=pose.z;this.yaw=pose.yaw;this.pitch=pose.pitch;
      this.yawVel=0;this.pitchVel=0;
      this.flight.heading=pose.yaw;this.flight.resetOrbit();
      this.syncCells();
      if(tour.oblique)this._weekAirPose(pose);
      else this.y=this.walkHeight(this.x,this.z)+this.eye();
      this.lodZ=Infinity;
      this.markDirty();
      this.events.notice?.((tour.oblique?'斜俯视漫游':'林径漫游')+' ('+(tour.index+1)+'/'+tour.stops.length+') · '+dateText(st.day)+' · '+st.count+' 棵树');
      this.events.moved?.();
      return;
    }
    tour.elapsed+=dt;
    const sample=sampleRangeTourPlan(tour.plan,tour.elapsed);
    if(!sample){this.stopWeekTour(true);return;}
    const veil=document.getElementById('warpVeil');
    if(veil){
      if(sample.fading){
        veil.classList.add('active');
        veil.style.opacity=String(clamp(sample.fadeAlpha,0,1));
      }else if(veil.style.opacity){
        veil.classList.remove('active');
        veil.style.opacity='';
      }
    }
    this.x=sample.x;this.z=sample.z;
    if(sample.y!=null)this._weekAirPose(sample);
    if(sample.jumped){
      this.yaw=sample.yaw;this.pitch=sample.pitch;
      this.flight.heading=sample.yaw;
      this.syncCells();
    }else if(!tour.quietSit){
      this.yaw+=deltaAngle(this.yaw,sample.yaw)*Math.min(1,dt*2.8);
      const targetPitch=sample.y!=null?sample.pitch:(.085+clamp(Math.atan((routeYFor(this,clamp(sample.s-2,0,this.worldLength()))-routeYFor(this,sample.s))/2)*.25,-.06,.06));
      this.pitch=mix(this.pitch,targetPitch,Math.min(1,dt*2.4));
    }
    if(sample.index!==tour.index){
      tour.index=sample.index;
      tour.activeDay=sample.activeDay;
      this.events.notice?.((tour.oblique?'斜俯视漫游':'林径漫游')+' ('+(sample.index+1)+'/'+tour.stops.length+') · '+dateText(tour.activeDay.day)+' · '+tour.activeDay.count+' 棵树');
      this.events.moved?.();
    }
    if(sample.completed)this.stopWeekTour(true);
  }
  visitFavoriteSpot(spot){
    const parsed=typeof spot==='string'?parseFavoriteSpot(spot):spot;
    if(!parsed){this.events.notice?.('收藏视角格式无效，请重新收藏');return false;}
    const proj=projectFavoriteSpot(parsed,{map:this.map,total:this.total,sanctuaries:this._allLandmarks});
    if(!proj.ok||proj.missing){
      this.events.notice?.(proj.message||'这一天的林地已变化，原收藏视角已不存在');
      return false;
    }
    this.stopWeekTour();
    const sky=proj.skyId||(proj.layer===2?'skybridge':proj.layer===1?this._resolveSkyPlace(1,proj.x,proj.z):false);
    this.teleportTransition(()=>{
      let fallback=false;
      this.setMode('free');
      this.setAt(-proj.z,proj.x,proj.yaw,proj.pitch,sky);
      if(!this.canWalkAway(this.x,this.z)){
        if(this.skyPlace){
          const sc=this._findLandmark(this.skyPlace);
          if(sc)this.setAt(-sc.visit.z,sc.visit.x,sc.visit.yaw,sc.visit.pitch,sc.id);
          fallback=true;
        }else{
          const safe=this.findSafeStand(this.x,this.z);
          this.setAt(-safe.z,safe.x,proj.yaw,proj.pitch,false);
          fallback=true;
        }
      }else if(!sky&&Math.hypot(this.x-proj.x,this.z-proj.z)>.5){
        const safe=this.findSafeStand(this.x,this.z);
        this.setAt(-safe.z,safe.x,proj.yaw,proj.pitch,false);
        fallback=true;
      }
      this.events.notice?.(fallback?'原收藏视角已不可站立，已停靠在附近空地':'已回到喜欢的休息视角');
    },'',proj.x,proj.z);
    return true;
  }
  teleportTransition(applyFn,noticeText,x,z){
    if(this.leisure?.activeMode)this.leisure.stopActive('teleport');
    this.cancelWarp();
    const seq=this._warpSeq;
    this.events.sfx?.('warp',0);
    this.delight?.burst(this.x,this.y-.2,this.z,'#ffe79c',26,{spread:1.4,up:1.6,gravity:.2,life:1.8,size:48,additive:true});
    const veil=document.getElementById('warpVeil');
    const finish=()=>{
      if(seq!==this._warpSeq)return;
      this._warpPending=false;
      this._warpApplying=true;
      if(this._openWorld)this._openWorld.stream.lease=null;
      try{applyFn();}finally{this._warpApplying=false;cancelOpenWorldWork(this);}
      this.delight?.burst(this.x,this.y-.2,this.z,'#a8fce8',28,{spread:1.5,up:1.7,gravity:.2,life:2.0,size:48,additive:true});
      if(noticeText)this.events.notice?.(noticeText);
      this.events.propsChanged?.();
    };
    if(this.soft||!veil){finish();return;}
    this._warpPending=true;
    planOpenWorldWarp(this,x,z);
    veil.classList.add('active');
    this._warpTimer=setTimeout(()=>{
      if(seq!==this._warpSeq)return;
      finish();
      if(seq===this._warpSeq)this._warpTimer=setTimeout(()=>{
        if(seq===this._warpSeq){this._warpTimer=0;veil.classList.remove('active');}
      },240);
    },220);
  }
  teleportToPlace(id){
    const def=this._findLandmark(id);
    if(!def)return;
    this.teleportTransition(()=>{
      this.visit(id);
      const newlyDiscovered=!!this.sanctuaries?.registerTeleportArrival(def);
      if(!newlyDiscovered)this.events.notice?.('风铃清鸣 · 已抵达「'+def.name+'」');
    },'',def.visit?.x??def.x,def.visit?.z??def.z);
  }
  teleportToCoords(x,z,yaw=0,pitch=.02,sky=0){
    this.teleportTransition(()=>{
      this.setMode('free');
      this.setAt(-z,x,yaw,pitch,sky);
      if(!this.canWalkAway(this.x,this.z)){
        if(this.skyPlace){
          const sc=this._findLandmark(this.skyPlace);
          if(sc)this.setAt(-sc.visit.z,sc.visit.x,sc.visit.yaw,sc.visit.pitch,sc.id);
        }else{
          const safe=this.findSafeStand(this.x,this.z);
          this.setAt(-safe.z,safe.x,yaw,pitch,false);
          if(safe.fallback)this.events.notice?.('原坐标已不可站立，已安全停靠在附近空地');
        }
      }
    },'风铃清鸣 · 已回到归途信标风景处',x,z);
  }
  teleportToHub(id){
    if(id==='future'){this.garden.travel('shore');return;}
    const names={home:'林地入口',hut:'林间木屋',bridge:'溪流木桥',lake:'湖畔观景台',library:'个人图书馆'};
    this.teleportTransition(()=>this.visit(id),'风铃清鸣 · 已抵达「'+(names[id]||'林间地标')+'」');
  }
  teleportToAcademyPlace(id='waterside-academy'){
    const place=ACADEMY_PLACES.find(pl=>pl.id===id)||ACADEMY_PLACES[ACADEMY_PLACES.length-1];
    if(!place||!place.visit)return false;
    this.teleportTransition(()=>{
      this.setMode('free');
      this.setAt(-place.visit.z,place.visit.x,place.visit.yaw,place.visit.pitch,false);
    },'竹径清风 · 已抵达「'+place.name+'」',place.visit.x,place.visit.z);
    return true;
  }
  teleportToSkyAbove(x,z,alt=24,name='目标上空'){
    const b=OPEN_WORLD_BOUNDS;
    this.teleportTransition(()=>{
      this.flight.launchAt(clamp(x,b.minX,b.maxX),clamp(z,-Math.max(-b.minZ,this.worldLength()+1),b.maxZ),alt,0,-.28);
    },'展翼凌空 · 已飞抵「'+name+'」上空',x,z);
  }
  home(){this.setMode('free');this.setAt(0,0,.125,.035);}
  canWalkAway(x,z){
    if(!this.canStand(x,z))return false;
    let exits=0;
    for(const [dx,dz] of [[.42,0],[-.42,0],[0,.42],[0,-.42]])if(this.canStand(x+dx,z+dz))exits++;
    return exits>=2;
  }
  findSafeStand(x,z,sanc=null){
    if(this.canWalkAway(x,z))return {x,z,fallback:false};
    const b=OPEN_WORLD_BOUNDS;
    const inCore=x>=b.coreMinX&&x<=b.coreMaxX&&z>=b.coreMinZ&&z<=b.coreMaxZ;
    const radii=inCore?[.55,1.1,1.75,2.5,3.4,4.5]:[.55,1.1,1.75,2.5,3.4,4.5,6,9,13];
    for(const r of radii){
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;
        if(this.canWalkAway(nx,nz))return {x:nx,z:nz,fallback:true};
      }
    }
    if(sanc&&!sanc.sky){
      for(const v of [sanc.visit,...(sanc.altVisits||[])])if(v&&this.canWalkAway(v.x,v.z))return {x:v.x,z:v.z,fallback:true};
    }
    const reg=getRegionAt(x,z,0);
    if(reg&&reg.id!=='valley'){
      let bestLm=null,bestD=Infinity;
      for(let i=0;i<this._allLandmarks.length;i++){
        const lm=this._allLandmarks[i];
        if(lm.sky||lm.region!==reg.id||!lm.visit)continue;
        const d=Math.hypot(lm.visit.x-x,lm.visit.z-z);
        if(d<bestD&&this.canWalkAway(lm.visit.x,lm.visit.z)){bestD=d;bestLm=lm;}
      }
      if(!bestLm){
        for(let i=0;i<this._allLandmarks.length;i++){
          const lm=this._allLandmarks[i];
          if(lm.sky||!lm.visit)continue;
          const d=Math.hypot(lm.visit.x-x,lm.visit.z-z);
          if(d<bestD&&this.canWalkAway(lm.visit.x,lm.visit.z)){bestD=d;bestLm=lm;}
        }
      }
      if(bestLm)return {x:bestLm.visit.x,z:bestLm.visit.z,fallback:true};
    }
    const s=clamp(-z,0,this.worldLength());
    const tx=track(s);
    if(this.canWalkAway(tx,-s))return {x:tx,z:-s,fallback:true};
    return {x:0,z:0,fallback:true};
  }
  visit(destination){
    this.stopWeekTour();
    this.setMode('free');
    const sanc=this._findLandmark(destination);
    if(sanc){
      if(sanc.sky){
        this.setAt(-sanc.visit.z,sanc.visit.x,sanc.visit.yaw,sanc.visit.pitch,sanc.id);
        this.events.notice?.('已来到'+sanc.name+' · 可自由漫步或按 F 展翼飞回山谷');
      }else{
        const candidates=[sanc.visit,...(sanc.altVisits||[])];
        let chosen=candidates[0];
        this.setAt(-chosen.z,chosen.x,chosen.yaw,chosen.pitch,false);
        if(!this.canWalkAway(this.x,this.z)){
          const alt=candidates.slice(1).find(v=>this.canWalkAway(v.x,v.z));
          if(alt){
            this.setAt(-alt.z,alt.x,alt.yaw,alt.pitch,false);
          }else{
            const safe=this.findSafeStand(chosen.x,chosen.z,sanc);
            this.setAt(-safe.z,safe.x,chosen.yaw,chosen.pitch,false);
            if(safe.fallback)this.events.notice?.('已就近停在「'+sanc.name+'」旁的可通行干岸');
          }
        }
      }
      this.flight.setArrivalFraming?.(sanc);
      return;
    }
    const row=this.map.days.find(r=>r.day===destination);
    if(row){this.setAt(row.s-5,track(row.s-5),facing(row.s-5),.08);return;}
    if(destination==='first'&&this.map.trees.has(0)){
      const tree=this.map.trees.get(0),s=tree.s-4.4,x=track(s);
      this.setAt(s,x,Math.atan2(tree.x-x,4.4),.075);return;
    }
    if(destination==='bridge' && this.total>=50)this.setAt(12,track(12),-.07,-.01);
    else if(destination==='hut')this.setAt(21.5,-8.9,-.351,.249);
    else if(destination==='deer' && this.total>=200)this.setAt(37,track(37),.8,-.03);
    else if(destination==='lake' && this.total>=365)this.setAt(55,-16.2,-1.45,-.04);
    else if(destination==='library' && this.total>=1000)this.setAt(52.35,12.64,.298,.172);
    else if(destination==='flowers' && this.total>=25)this.setAt(5.4,track(5.4),-.72,-.19);
    else if(destination==='bench')this.setMode('sit',true);
    else this.home();
  }
  // 门洞两侧是连续的世界坐标。跨门槛只换提示、操作与声音，视野中的林地不重置。
  roomFor(x,z,footY=null){
    if(this.skyPlace||this.flight.active)return null;
    const next=roomAt(x,z,this.total);
    if(!next)return null;
    if(footY!==null&&Math.abs(footY-next.y)>3.2)return null;
    return next;
  }
  updateRoom(footY=null){
    const fy=footY!==null?footY:this.walkHeight(this.x,this.z);
    const next=this.roomFor(this.x,this.z,fy);
    if(next===this.indoor)return;
    this.indoor=next;this.lodZ=Infinity;
    this.room=next?.id??null;
    if(next&&this.mode==='auto')this.setMode('free');
    if(!next){this.seated=null;this.returnTo=null;}
    this.cabinHome?.onRoomChange?.(this.room);
    this.study?.onRoomChange?.(this.room);
    this.companion?.onRoomChange?.(this.room);
    this.academy?.onRoomChange?.(this.room);
    if(next){
      if(this.watercraft?.root&&!this.watercraft.active)this.watercraft.root.visible=false;
      if(this.angling?.root&&!this.angling.active)this.angling.root.visible=false;
      if(this.cycling?.root&&!this.cycling.active)this.cycling.root.visible=false;
    }
    this.events.room?.(this.room);
  }
  enter(room,direct=false){
    this.stopWeekTour();
    const site=dwellings[room];
    if(!site||this.total<site.unlock||this.room===room)return;
    const from=direct&&!this.indoor?{
      s:-this.z,x:this.x,y:this.y,z:this.z,yaw:this.yaw,pitch:this.pitch,
      mode:this.mode==='sit'?'free':this.mode,autoSign:this.autoSign,
      skyPlace:this.skyPlace,wasFlying:this.flight.active,flightAlt:this.flight.active?Math.max(this.y,this.flight.alt||22):0
    }:null;
    if(this.mode==='sit'){
      this.outdoorStandAt=null;
      if(this.regions)this.regions._activeSoak=false;
    }
    this.setMode('free');
    this.setAt(-site.z-3.26,site.x,0,-.026,false);
    this.returnTo=from;
  }
  leave(restore=true){
    const h=this.indoor;
    if(!h)return;
    const p=restore?this.returnTo:null;
    this.returnTo=null;
    this.setMode('free');
    if(p&&p.skyPlace){
      const sky=this._findLandmark(p.skyPlace);
      this.setAt(-p.z,p.x,p.yaw,p.pitch,p.skyPlace);
      if(!this.canStand(this.x,this.z)&&sky)this.setAt(-sky.visit.z,sky.visit.x,sky.visit.yaw,sky.visit.pitch,sky.id);
    }else if(p&&p.wasFlying){
      const b=OPEN_WORLD_BOUNDS;
      this.flight.launchAt(clamp(p.x,b.minX,b.maxX),clamp(p.z,-Math.max(-b.minZ,this.worldLength()+1),b.maxZ),p.flightAlt||24,p.yaw,clamp(p.pitch,-1.2,-.2));
    }else if(p&&p.s<=Math.max(-OPEN_WORLD_BOUNDS.minZ,this.worldLength())){
      this.setAt(p.s,p.x,p.yaw,p.pitch,false);
      if(!this.canStand(this.x,this.z)){
        const safe=this.findSafeStand(p.x,p.z);
        this.setAt(-safe.z,safe.x,p.yaw,p.pitch,false);
      }
      if(p.mode==='auto'||p.mode==='sit'){this.mode=p.mode;this.autoSign=p.autoSign;this.events.mode?.(p.mode);}
    }else this.setAt(-h.z-5.04,h.x,Math.PI,-.064,false);
  }
  seat(place){
    this.stopWeekTour();
    const h=this.indoor;
    if(!h)return;
    if(!this.seated)this.standAt={x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch};
    this.keys.clear();this.yawVel=0;this.pitchVel=0;this.mode='sit';this.seated=place;
    if(place==='window'||place==='west'){
      const side=place==='west'?-1:1;
      this.x=h.x+side*3.812;this.z=h.z+.08;this.yaw=side*1.492;this.pitch=.061;
    }else if(place==='sofa'){
      this.x=h.x-2.552;this.z=h.z-.212;this.yaw=.721;this.pitch=-.016;
    }else{
      this.x=h.x+2.144;this.z=h.z-.792;this.yaw=-.808;this.pitch=-.052;
    }
    this.y=h.y+this.eye();this.shadows();this.events.mode?.('sit');
  }
  stand(){
    if(!this.seated)return;
    const from=this.standAt;
    this.seated=null;this.standAt=null;
    if(from)Object.assign(this,from);
    this.mode='free';this.events.mode?.('free');
  }
  seatAtPlace(id){
    this.stopWeekTour();
    const sanc=this._findLandmark(id);
    if(!sanc||!sanc.seat)return;
    const prev=this.canWalkAway(this.x,this.z)?{x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch,sky:this.skyPlace}:null;
    this.setAt(-sanc.seat.z,sanc.seat.x,sanc.seat.yaw,sanc.seat.pitch,sanc.sky?sanc.id:false);
    const fallbackStand=sanc.sky?{x:sanc.visit.x,z:sanc.visit.z,yaw:sanc.visit.yaw,pitch:sanc.visit.pitch,sky:sanc.id}:
      {...this.findSafeStand(sanc.seat.x,sanc.seat.z,sanc),yaw:sanc.seat.yaw,pitch:.04,sky:false};
    this.outdoorStandAt=prev&&prev.sky===this.skyPlace&&Math.hypot(prev.x-sanc.seat.x,prev.z-sanc.seat.z)<6?prev:fallbackStand;
    this.mode='sit';this.events.mode?.('sit');
  }
  enterTelescope(){
    this.stopWeekTour();
    const obs=sanctuaryDefs.find(d=>d.id==='observatory');
    if(!obs)return;
    const prev=this.canWalkAway(this.x,this.z)?{x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch,sky:false}:
      {x:obs.visit.x,z:obs.visit.z,yaw:obs.visit.yaw,pitch:obs.visit.pitch,sky:false};
    const baseY=terrain(obs.x,obs.z,this.total)+obs.deckLift;
    this.setAt(-(obs.z-2.35),obs.x+2.25,-.52,this.light===4?.34:.14,false);
    this.outdoorStandAt=prev;
    this.y=baseY+1.54;
    this.mode='sit';this.telescopeMode=true;this.events.mode?.('sit');
    this.events.notice?.('透过黄铜望远镜远眺星山 · 拖动微调视野，按 W 离开');
  }
  setMode(mode,init=false){
    this._vistaTurn=null;
    this.garden.stroll=null;
    this.stopWeekTour();
    const wasSit=this.mode==='sit'&&!this.indoor;
    const standBack=wasSit?this.outdoorStandAt:null;
    this.telescopeMode=false;this.spyglassMode=false;
    if(this.flight.active){this.flight.end();this.setAt(-this.z);}
    if(init&&mode==='flight'){this.home();this.flight.launch();this.flight.setFlightMode?.('cruise');this.flight.cruise=true;return;}
    if(init&&(mode==='fire'||mode==='window')){
      this.home();this.enter('hut',true);this.seat(mode);return;
    }
    if(!['auto','free','sit'].includes(mode))mode='free';
    if(this.seated)this.stand();
    if(this.indoor&&mode==='sit'&&!init){this.seat('fire');return;}
    if(this.indoor && mode!=='free')this.leave(false);
    this.mode=mode;this.turn=0;this.keys.clear();this.resetSprint();
    if(wasSit&&mode==='free'&&!init){
      this.outdoorStandAt=null;
      if(this.regions)this.regions._activeSoak=false;
      if(!this.canWalkAway(this.x,this.z)){
        if(standBack&&this.canWalkAway(standBack.x,standBack.z)){
          this.x=standBack.x;this.z=standBack.z;
          this.y=this.walkHeight(this.x,this.z)+this.eye();
        }else if(!this.skyPlace){
          const safe=this.findSafeStand(this.x,this.z);
          this.x=safe.x;this.z=safe.z;
          this.y=this.walkHeight(this.x,this.z)+this.eye();
        }
      }
      this.lastStill=null;
    }
    if(mode==='auto'){
      this.autoSign=1;
      const s=init||-this.z>=this.map.length-1?0:clamp(-this.z,0,this.map.length);
      this.setAt(s,track(s),facing(s),.035);
    }
    if(mode==='sit'){
      const dock=this.total>=365&&this.x< -8&&Math.abs(this.z+55)<2.45;
      if(!init&&dock)this.setAt(56.16,-19.62,-1.45,.035);
      else if(init || -this.z<7){
        if(this.total>=10)this.setAt(6.6,track(6.6)+3.95,-.9,.075);
        else this.setAt(2.1,track(2.1)+1.26,-.075,.082);
      }
    }
    if(mode==='free' && init)this.home();
    this.events.mode?.(mode);
  }
  eye(){return this.seated?(['window','west'].includes(this.seated)?1.507:1.334):this.mode==='sit'?1.23:this.indoor?1.59:1.66;}
  canStand(x,z){
    if(x>146&&this.garden.enabled&&!this.skyPlace){
      const ok=islandStand(x,z);
      if(ok!==null)return ok;
    }
    if(this.skyPlace){
      const sky=this._findLandmark(this.skyPlace);
      if(!sky)return false;
      const deckR=sky.deckR||Math.max(4.5,(sky.r||8)-2.0);
      const rlim=deckR-.3,sdx=x-sky.x,sdz=z-sky.z,sd2=sdx*sdx+sdz*sdz;
      const inRim=sd2<=rlim*rlim;
      if(this.skyPlace==='skybridge')return inRim&&sd2>=2.1025;
      if(this.skyPlace==='skyisland'){const idz=z-(sky.z-1.2);return inRim&&(sdx*sdx+idz*idz)>=1.1664;}
      return inRim;
    }
    if(!clearOfWalls(x,z,this.total)||blockedLedge(x,z))return false;
    {
      const b=OPEN_WORLD_BOUNDS;
      const s=-z, dx=Math.abs(x-track(s));
      const maxNorth=Math.max(-b.minZ,this.worldLength()+1.5);
      if(z>b.maxZ||s>maxNorth)return false;
      if(z>=b.minZ){
        if(x<b.minX||x>b.maxX)return false;
      }else if(dx>50){
        return false;
      }
      if(!canStandAcademy(x,z,0.32))return false;
      const inCore=x>=b.coreMinX&&x<=b.coreMaxX&&z>=b.coreMinZ&&z<=b.coreMaxZ;
      const acStand=sampleAcademySurface(x,z,this.total,this._acSurfOut);
      const over=(inCore||z < -119&&Math.abs(x)<52 ? walkableOverride(x,z,this.total):null) || (!inCore&&openWorldWalkableOverride(x,z,this.total,this._owWalkOut));
      if(!over?.walkable&&!acStand.hit){
        const inCoreX=x>=b.coreMinX&&x<=b.coreMaxX;
        if(inCoreX&&this.total>=50 && Math.abs(s-riverS(x))<3.55 && dx>1.39)return false;
        if(this.total>=365 && lakeRadius(x,z)<1.053 && !(x>=-20.32&&x<=-7.4&&Math.abs(s-55)<2.1))return false;
        if(isBlockedSanctuaryWater(x,z))return false;
        if(!inCore&&isOpenWorldBlockedWater(x,z,this.total))return false;
      }
    }
    if(Math.abs(x-this.x)<=5.0&&Math.abs(z-this.z)<=5.0){
      const lCells=this.getLocalBlocks(this.x,this.z);
      for(let i=0;i<lCells.length;i++){
        const block=lCells[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
      const lReg=this._localRegBlocks;
      for(let i=0;i<lReg.length;i++){
        const block=lReg[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
      if(!this._clearOfLeisureBlocks(x,z))return false;
      return true;
    }
    const cl=this._cellList;
    if(cl&&cl.length){
      for(let ci=0;ci<cl.length;ci++){
        const c=cl[ci];
        if(x<c.bMinX||x>c.bMaxX||z<c.bMinZ||z>c.bMaxZ)continue;
        const blocks=c.blocks;
        for(let i=0;i<blocks.length;i++){
          const block=blocks[i],r=block.r,dx=x-block.x;
          if(dx>=r||dx<=-r)continue;
          const d=block.depth||r,dz=z-block.z;
          if(dz>=d||dz<=-d)continue;
          if(block.depth||(dx*dx+dz*dz<r*r))return false;
        }
      }
    }else{
      for(let i=0;i<this.obstacles.length;i++){
        const block=this.obstacles[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
    }
    const rBlocks=this.regions?.extraBlocks?.();
    if(rBlocks&&rBlocks.length){
      for(let i=0;i<rBlocks.length;i++){
        const block=rBlocks[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
    }
    if(!this._clearOfLeisureBlocks(x,z))return false;
    return true;
  }
  _clearOfLeisureBlocks(x,z){
    if(this.indoor)return true;
    const wb=this.watercraft?.extraBlocks?.();
    if(wb&&wb.length){
      for(let i=0;i<wb.length;i++){
        const block=wb[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
    }
    const ab=this.angling?.extraBlocks?.();
    if(ab&&ab.length){
      for(let i=0;i<ab.length;i++){
        const block=ab[i],r=block.r,dx=x-block.x;
        if(dx>=r||dx<=-r)continue;
        const d=block.depth||r,dz=z-block.z;
        if(dz>=d||dz<=-d)continue;
        if(block.depth||(dx*dx+dz*dz<r*r))return false;
      }
    }
    return true;
  }
  // 远眺只转动视线，脚下位置、飞行高度、镜头焦距都不变。
  // 用最短弧跨过 ±π，起止角速度和角加速度均为零。再次拖转或行走时立刻交回控制。
  lookAtVista(yaw,pitch){
    if(this.mode==='auto'&&!this.flight?.active)this.setMode('free');
    this.yawVel=this.pitchVel=0;
    const arc=deltaAngle(this.yaw,yaw),tilt=pitch-this.pitch;
    this._vistaTurn=null;
    if(this.soft||this.flight?.active||this.mode!=='free'||this.indoor||this.seated){
      this.yaw=yaw;this.pitch=pitch;
    }else{
      this._vistaTurn={yaw:this.yaw,pitch:this.pitch,arc,tilt,time:0,
        duration:.60+.83*Math.min(1,Math.hypot(arc,tilt)/Math.PI)};
    }
    this.markDirty();
  }
  _advanceVista(dt){
    const v=this._vistaTurn;
    if(!v)return;
    if(this.mode!=='free'||this.indoor||this.seated||this.weekTour||this.replayLocked||
       this.flight?.active||this.flight?.cinematic?.active||this.garden?.stroll||this.companion?.walkState||
       this.leisure?.activeMode||this.keys?.size){
      this._vistaTurn=null;
      return;
    }
    const u=this.soft?1:Math.min(1,(v.time+=dt)/v.duration);
    const f=u*u*u*(10+u*(-15+6*u));
    this.yaw=v.yaw+v.arc*f;this.pitch=v.pitch+v.tilt*f;
    if(u===1)this._vistaTurn=null;
    this.markDirty();
  }
  turnBy(dx,dy){
    this._vistaTurn=null;
    this.interruptWarp();
    this.garden.stroll=null;
    this.companion?.manualWalk?.();
    if(this.weekTour)this.stopWeekTour(false,true);
    if(this.flight?.cinematic?.active)this.flight.stopCinematic('drag');
    this.flight.resetOrbit();
    if(this.flight.active){this.flight.steer(Math.abs(dy)>1e-4);this.flight.bank=clamp(this.flight.bank+dx*1.57,-1,1);}

    if(this.mode==='auto')this.setMode('free');
    if(this.soft){
      this.yaw+=dx;this.pitch=clamp(this.pitch+dy,this.flight.active?-1.49:-1.17,this.flight.active?.38:1.16);
      this.yawVel=0;this.pitchVel=0;
      return;
    }
    this.yawVel+=dx;this.pitchVel+=dy;
  }
  // 加速只在自由移动期间生效。触屏按住使用独立方向，不会抬起键盘上的 W。
  get sprintRequested(){
    return this.sprintLocked||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.keys.has('SprintHold');
  }
  get onGardenDeck(){
    // 栈桥下是海面，向前探测时不能把下一块转弯桥板旁的落差当成悬崖。
    return this.garden?.enabled&&(this.garden.here||(this.x>=139&&this.x<=147&&Math.abs(this.z-48)<2));
  }
  get sprintAvailable(){
    return this.mode==='free'&&!this.indoor&&!this.seated&&!this.weekTour&&!this.garden?.stroll&&
      !this.replayLocked&&!this.flight?.cinematic?.active&&!this.flight?.glide&&
      (!this.flight?.active||this.flight.phase==='flying'&&!this.flight.cruise)&&
      !this.spyglassMode&&!this.telescopeMode&&!this.leisure?.activeMode&&!this.companion?.walkState;
  }
  resetSprint(){
    this.sprintLocked=false;this.runBlend=0;this.groundSpeed=0;
    this.keys?.delete('SprintHold');this.keys?.delete('SprintForward');
    if(this.flight)this.flight.boost=0;
  }
  // 正常行走的起步与距离保持不变。只平滑额外速度，松开方向键立刻停步。
  _strideSpeed(dt,vx,vz){
    const fast=this.sprintAvailable&&this.sprintRequested;
    if(!this.sprintAvailable)this.resetSprint();
    if(this.indoor)return 2.15;
    if(!fast&&this.runBlend<.001){this.runBlend=0;return 2.85;}
    const k=fast?5.4:10.2;
    const blend=this.runBlend;
    this.runBlend=blend+((fast?1:0)-blend)*(1-Math.exp(-k*dt));
    const w=(blend+this.runBlend)*.5;
    let top=6.8;
    if(this.skyPlace)top=4.15;
    else if(this.onGardenDeck)top=this.z<30?3.55:4.35;
    else {
      const s=-this.z,x=this.x;
      if((this.total>=50&&Math.abs(s-riverS(x))<4.8&&Math.abs(x-track(s))<2.3)||
         (this.total>=365&&x>=-21&&x<=-7.25&&Math.abs(s-55)<2.25))top=4.35;
      const ahead=this.walkHeight(x+vx*.92,this.z+vz*.92);
      const slope=Math.abs(ahead-this.walkHeight(x,this.z));
      if(slope>.15)top=mix(top,3.7,clamp((slope-.15)*2.6,0,1));
    }
    return 2.85+(top-2.85)*w;
  }
  key(code,down) {
    if(!down){this.keys.delete(code);return;}
    this._vistaTurn=null;
    this.interruptWarp();
    if(code==='ShiftLeft'||code==='ShiftRight'){
      this.keys.add(code);return;
    }
    this.garden.stroll=null;
    if(code.startsWith('Arrow')||['KeyW','KeyA','KeyS','KeyD'].includes(code))this.companion?.manualWalk?.();
    if(this.weekTour)this.stopWeekTour(false,true);
    if(this.flight?.cinematic?.active)this.flight.stopCinematic('key');
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','SprintForward'].includes(code))this.flight?.cancelEmote?.('move');
    this.flight.resetOrbit();
    const shiftLeft=this.keys.has('ShiftLeft'),shiftRight=this.keys.has('ShiftRight');
    if(this.mode==='auto')this.setMode('free');
    if(this.mode!=='free'&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].includes(code))this.setMode('free');
    if(shiftLeft)this.keys.add('ShiftLeft');
    if(shiftRight)this.keys.add('ShiftRight');
    this.keys.add(code);
  }
  advance(dt) {
    this.elapsed+=dt;
    if(this._vistaTurn)this._advanceVista(dt);
    const t=this.soft?0:this.elapsed;this.time.value=t;
    if(dt>0&&(Math.abs(this.yawVel)>1e-5||Math.abs(this.pitchVel)>1e-5)){
      const k=this.soft?1:1-Math.exp(-18*dt);
      const dyaw=this.yawVel*k,dpitch=this.pitchVel*k;
      this.yaw+=dyaw;this.yawVel-=dyaw;
      this.pitch=clamp(this.pitch+dpitch,this.flight.active?-1.49:-1.17,this.flight.active?.38:1.16);
      this.pitchVel-=dpitch;
      if(Math.abs(this.yawVel)<1e-5)this.yawVel=0;
      if(Math.abs(this.pitchVel)<1e-5)this.pitchVel=0;
    }
    if(this.replayLocked){
      this.syncCells();
      this.flight.camera(0,t);
      this.shanshui?.update?.(t,dt);
      this.detailLevel();
      this.travelerPos.value.set(this.x,this.y,this.z);
      const eye=this.camera.position;
      this.updateLamps(eye.x,eye.y,eye.z,t);
      this.rig.update(eye.x,eye.y,eye.z,t);
      const profile=this.getQualityProfile();
      const indoor=!!this.indoor;
      if(this.atmosphere){
        const as=this._atmoState;
        as.x=eye.x;as.y=eye.y;as.z=eye.z;as.indoor=indoor;as.soft=this.soft;as.qualityProfile=profile;
        this.atmosphere.update(t,dt,as);
      }
      if(this.vegetation){
        const vs=this._vegState;
        vs.x=eye.x;vs.z=eye.z;vs.qualityProfile=profile;vs.soft=this.soft;
        this.vegetation.update(t,dt,vs);
      }
      if(this.water){
        const ws=this._waterState;
        ws.x=this.x;ws.y=this.y;ws.z=this.z;ws.speed=0;ws.air=this.flight?.air||0;
        ws.indoor=indoor;ws.soft=this.soft;ws.weather=this.weatherChoice;ws.qualityProfile=profile;
        this.water.update(t,dt,ws);
      }
      this.groveView?.update(t,dt);
      updateOpenWorld(this,t,dt);
      this.syncAirscape(0);
      return;
    }
    const keys=this.keys;
    const cineBefore=!!this.flight?.cinematic?.active;
    const leisureBefore=!!(this.watercraft?.active||this.angling?.active||this.cycling?.active);
    // 脚本直接请求起降也要交还轨迹控制，不能继续用漫游坐标覆盖降落曲线。
    if(this.weekTour&&(cineBefore||leisureBefore||(this.weekTour.oblique?this.flight.phase!=='flying':this.flight.active)))this.stopWeekTour(false,false,true);
    if(this.weekTour?.oblique&&!cineBefore&&this.flight.active){
      this.advanceWeekTour(dt);
    }else if(this.flight.active){
      if(!cineBefore)this.flight.advance(dt);
    }
    else if(leisureBefore){
      // Boat / fish / bike controller exclusively owns locomotion & camera
    }
    else if(this.weekTour)this.advanceWeekTour(dt);
    else if(this.garden.advance(dt)){ /* Stroll follows the same safe ground as manual movement. */ }
    else if(this.mode==='free'&&this.companion?.advanceWalk?.(dt)){ /* 同行路线接管步行，不改变时钟。 */ }
    else if(this.mode==='auto'){
      const span=this.map.length;
      if(this.turn>0){
        this.turn=Math.max(0,this.turn-dt);
        this.yaw+=deltaAngle(this.yaw,this.targetYaw)*Math.min(1,dt*3);
      }else{
        let s=clamp(-this.z+this.autoSign*this.speed*dt,0,span);
        const reverse=(this.autoSign>0&&s>=span)||(this.autoSign<0&&s<=0);
        if(reverse){this.autoSign*=-1;this.turn=1.65;}
        this.z=-s;this.x=track(s);
        // 靠近路边景物时稍稍侧望，减少动态模式下始终朝前。
        let glance=0;
        if(!this.soft){
          if(this.total>=50)glance-=.20*glanceNear(s,this.autoSign,22,3.2);
          glance-=.87*glanceNear(s,this.autoSign,31,4.6);
          if(this.total>=200)glance+=.68*glanceNear(s,this.autoSign,43,3.8);
          if(this.total>=365)glance-=.98*glanceNear(s,this.autoSign,55,3.4);
          if(this.total>=1000)glance+=.78*glanceNear(s,this.autoSign,62,4.1);
        }
        this.targetYaw=facing(s)+(this.autoSign<0?Math.PI:0)+this.autoSign*glance;
        this.yaw+=deltaAngle(this.yaw,this.targetYaw)*Math.min(1,dt*2.35);
        this.pitch=mix(this.pitch,.03+Math.atan((routeYFor(this,s+4*this.autoSign)-routeYFor(this,s))/4)*.65,Math.min(1,dt*2));
      }
    }else if(!this.modeHub||this.modeHub.owns('locomotion','walk')){
      const yawDir=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
      const pitchDir=(keys.has('KeyR')?1:0)-(keys.has('KeyT')?1:0);
      if(yawDir!==0)this.yaw+=yawDir*dt*1.36;
      if(pitchDir!==0)this.pitch=clamp(this.pitch+dt*pitchDir,-1.17,1.16);
      if(this.mode==='free'){
        const f=((keys.has('KeyW')||keys.has('ArrowUp')||keys.has('SprintForward'))?1:0)-((keys.has('KeyS')||keys.has('ArrowDown'))?1:0);
        const r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
        if(f!==0||r!==0){
          const norm=(f!==0&&r!==0)?1.4142135623730951:1;
          const c=Math.cos(this.yaw),sn=Math.sin(this.yaw);
          const vx=(sn*f+c*r)/norm,vz=(-c*f+sn*r)/norm;
          const speed=dt*this._strideSpeed(dt,vx,vz);
          const dx=speed*vx,dz=speed*vz;
          const av=this.flight?.computeGroundAvoidance?.(this.x,this.z,dx,dz);
          const mx=dx+(av?.steerX||0)*dt;
          const mz=dz+(av?.steerZ||0)*dt;
          // 掉帧时分段采样，贴近桌角、栏杆也逐轴滑行。避免高速一步穿过障碍。
          const pieces=Math.max(1,Math.ceil(Math.hypot(mx,mz)/.105));
          const sx=mx/pieces,sz=mz/pieces;
          let blockedOuter=false;
          for(let i=0;i<pieces;i++){
            if(Math.abs(sx)>1e-7){
              if(this.canStand(this.x+sx,this.z))this.x+=sx;
              else if(Math.abs(this.x+sx)>=OPEN_WORLD_BOUNDS.maxX-.5)blockedOuter=true;
            }
            if(Math.abs(sz)>1e-7){
              if(this.canStand(this.x,this.z+sz))this.z+=sz;
              else if(this.z+sz>=OPEN_WORLD_BOUNDS.maxZ-.5||this.z+sz<=OPEN_WORLD_BOUNDS.minZ+.5&&Math.abs(this.x-track(-this.z))>48)blockedOuter=true;
            }
          }
          if(blockedOuter&&this.elapsed-(this._walkEdgeNoticeAt||-99)>6.5){
            this._walkEdgeNoticeAt=this.elapsed;
            this.events.notice?.('外林雾深林密 · 沿林径转向折返吧');
          }
        }else this.runBlend=0;
      }
    }
    if(!cineBefore)this.syncCells();
    let moveSpeed=this.flight.active?this.flight.speed:leisureBefore?Math.abs(this.cycling?.active?this.cycling.speed:this.watercraft?.active?this.watercraft.speed:0):0;
    if(!this.flight.active&&!leisureBefore){
      const px=this.x,pz=this.z;
      const footY=this.walkHeight(px,pz);
      this.updateRoom(footY);
      if(!this.telescopeMode)this.y=mix(this.y,footY+this.eye(),Math.min(1,dt*11));
      const mx=this._prevX!==undefined?px-this._prevX:0,mz=this._prevZ!==undefined?pz-this._prevZ:0;
      const moved=this._prevX!==undefined?Math.sqrt(mx*mx+mz*mz):0;
      if(dt>1e-4&&moved<2.0)moveSpeed=moved/dt;
      this.groundSpeed=moveSpeed;
      if(this.indoor)this.resetSprint();
      if(!this.soft&&dt>0&&!this.seated&&this.mode!=='sit'){
        if(moved>0&&moved<1.2){
          this.stepDist+=moved;
          const stride=clamp(.58+moveSpeed*.154,.8,1.66);
          if(this.stepDist>=stride){
            this.stepDist%=stride;
            const over=(Math.abs(this.x)<=45&&this.z>=-96&&this.z<=-10?walkableOverride(this.x,this.z,this.total):null)||openWorldWalkableOverride(this.x,this.z,this.total,this._owWalkOut);
            const acFoot=sampleAcademySurface(this.x,this.z,this.total,this._acSurfOut);
            const onWood=this.indoor||over?.wood||(acFoot.hit&&(acFoot.surface==='bridge'||acFoot.surface==='pavilion'||acFoot.surface==='academy'))||(this.total>=50&&Math.abs(-this.z-21)<6.2&&Math.abs(this.x-track(-this.z))<1.8)||
              (this.total>=365&&this.x>=-20.6&&this.x<=-7.5&&Math.abs(this.z+55)<2.5);
            const reg=getRegionAt(this.x,this.z,(this.flight?.active||this.skyPlace)?this.y:0);
            const surface=onWood?'wood':(this.season===4||reg?.id==='hotspring')?'snow':'earth';
            this.events.step?.(surface);
          }
        }
      }
      this._prevX=px;this._prevZ=pz;
    }
    if(!leisureBefore)this.flight.camera(dt,t);
    this.cabinHome?.update?.(t,dt);
    this.study?.update?.(t,dt);
    this.shanshui?.update?.(t,dt);
    this.academy?.update?.(t,dt);
    if(!this.indoor||leisureBefore){
      this.watercraft?.update?.(t,dt);
      this.angling?.update?.(t,dt);
      this.cycling?.update?.(t,dt);
    }
    if(leisureBefore||this.leisure?.activeMode||this.leisure?.drawerOpen){
      this.leisure?.update?.(t,dt);
    }
    if(leisureBefore&&!(this.watercraft?.active||this.angling?.active||this.cycling?.active)){
      this.flight.camera(0,t);
    }
    const cineNow=!!this.flight?.cinematic?.active;
    if(cineNow||this._wasCineActive){
      if(!cineNow&&this._wasCineActive){this.centre=undefined;this._cineLookTile=null;this.lodZ=Infinity;}
      this.syncCells(!cineNow&&this._wasCineActive);
    }
    this._wasCineActive=cineNow;
    this.detailLevel();
    this.travelerPos.value.set(this.x,this.y,this.z);
    const eye=this.camera.position;
    this.updateLamps(eye.x,eye.y,eye.z,t);
    this.rig.update(eye.x,eye.y,eye.z,t);
    const profile=this.getQualityProfile();
    const indoor=!!this.indoor;
    if(this.atmosphere){
      const as=this._atmoState;
      as.x=eye.x;as.y=eye.y;as.z=eye.z;as.indoor=indoor;as.soft=this.soft;as.qualityProfile=profile;
      this.atmosphere.update(t,dt,as);
    }
    if(this.vegetation){
      const vs=this._vegState;
      vs.x=cineNow?eye.x:this.x;vs.z=cineNow?eye.z:this.z;vs.qualityProfile=profile;vs.soft=this.soft;
      this.vegetation.update(t,dt,vs);
    }
    if(this.water){
      const ws=this._waterState;
      ws.x=this.x;ws.y=this.y;ws.z=this.z;ws.speed=moveSpeed;ws.air=this.flight?.air||0;
      ws.indoor=indoor;ws.soft=this.soft;ws.weather=this.weatherChoice;ws.qualityProfile=profile;
      this.water.update(t,dt,ws);
    }
    this.groveView?.update(t,dt);
    this._animTick=(this._animTick+1)&1023;
    const farStride=Math.max(1,profile.farLoopStride||2);
    const airStride=(!cineNow&&this.flight.active&&this.flight.air>.35&&this.y>14)?(this.y>18?4:2):1;
    const loopRefZ=cineNow?eye.z:this.z;
    const cells=this._cellList;
    for(let ci=0;ci<cells.length;ci++){
      const cell=cells[ci];
      const gap=Math.abs((cell.k+.5)*tileLength+loopRefZ)-tileLength*.5;
      if(!cell.group.visible&&gap>42)continue;
      const loops=cell.loops;
      const stride=gap>32?Math.max(farStride,airStride):airStride;
      if(stride>1){
        if(((this._animTick+Math.abs(cell.k))%stride)!==0)continue;
        const stepDt=Math.min(.10,dt*stride);
        for(let li=0;li<loops.length;li++)loops[li](t,stepDt);
      }else{
        for(let li=0;li<loops.length;li++)loops[li](t,dt);
      }
    }
    updateOpenWorld(this,t,dt);
    this.delight.update(t,dt);
    this.sanctuaries.update(t,dt);
    const loopRefX=cineNow?eye.x:this.x;
    const inDeepCore=!cineNow&&!this.regions?._activeSoak&&Math.abs(loopRefX)<=44&&loopRefZ>=-116&&loopRefZ<=8;
    if(!inDeepCore){
      this.regions.update(t,dt);
    }else if((this._animTick&3)===0){
      this.regions.update(t,Math.min(.1,dt*4));
    }
    this.props.update(t,dt);
    this.companion?.update?.(t,dt);
    this.ecology?.update?.(t,dt);
    this.updateNatureObserve(dt);
    this.syncAirscape(dt);
    // 登高与开放世界远眺雾距统一动态放宽（与 airscape.js 协同）：
    // 核心山谷低处（y <= 5.0）严格保持 1.0x 基础雾距，零漂移守护 verify-s5
    const baseFog=this.rig?.baseFogDensity??this._baseFogDensity;
    if(this.scene.fog&&Number.isFinite(baseFog)){
      const elevT=eye.y<=5.0?0:clamp((eye.y-5.0)/14.0,0,1);
      const farOpen=(eye.y<=5.0&&Math.abs(eye.x)<=62&&eye.z<=24&&eye.z>=-136)?0:Math.max(
        clamp((Math.abs(eye.x)-62)/56,0,1),
        clamp((eye.z-24)/40,0,1),
        clamp((-136-eye.z)/36,0,1)
      );
      const vistaT=Math.max(elevT,farOpen*.65);
      if(vistaT>0){
        const weatherPreserve=this.weatherChoice===2?.62:this.weatherChoice===3?.68:.34;
        const vistaCap=baseFog*mix(1.0,weatherPreserve,vistaT);
        this.scene.fog.density=this.flight.map?Math.min(this.scene.fog.density,vistaCap):vistaCap;
      }else if(!this.flight.map){
        this.scene.fog.density=baseFog;
      }
    }
  }
  setObservationSeed(seed){this.companion?.setObservationSeed?.(seed);this.ecology?.resetSeed?.(seed);return this.delight.setObservationSeed(seed);}
  updateNatureObserve(dt){return this.delight.updateNatureObserve(dt);}
  updateLamps(cx,cy,cz,t){
    const evening=this.light>=3,lowQ=this.quality===1;
    const posArr=this.atmo.lampPos.value,colArr=this.atmo.lampCol.value;
    if(lowQ){
      for(let i=0;i<6;i++)posArr[i].set(0,-999,0,0);
      this._prevLamps.clear();
      this._lampCx=NaN;
      return;
    }
    const lamps=this.lamps,globals=this.globalLamps;
    const rLamps=this.regions?.extraLamps?.();
    const acLamps=this.shanshui?.extraLamps?.();
    const wcLamps=this.indoor?null:this.watercraft?.extraLamps?.();
    const angLamps=this.indoor?null:this.angling?.extraLamps?.();
    const cycLamps=this.indoor?null:this.cycling?.extraLamps?.();
    const lanterns=this.delight?.lanterns;
    const totalCount=lamps.length+globals.length+(rLamps?rLamps.length:0)+(acLamps?acLamps.length:0)+(wcLamps?wcLamps.length:0)+(angLamps?angLamps.length:0)+(cycLamps?cycLamps.length:0)+(lanterns?lanterns.length:0);
    const samePos=Math.abs(cx-this._lampCx)<.30&&Math.abs(cy-this._lampCy)<.30&&Math.abs(cz-this._lampCz)<.30;
    if(samePos&&this._lampLight===this.light&&this._lampTotalCount===totalCount&&(this._animTick&7)!==0){
      if(!this._lampHasFlicker)return;
      const duskScale=this.light===4?1.25:this.light===3?.82:.22;
      const best=this._bestLamps;
      for(let i=0;i<this._lampResCount;i++){
        const b=best[i];
        if(b.flicker){
          posArr[i].w=b.intensity*(b.always?1:duskScale)*(1+b.flicker*(.55*Math.sin(t*6.4+b.seed)+.35*Math.cos(t*11.9+b.seed*1.7)));
        }
      }
      return;
    }
    const duskScale=this.light===4?1.25:this.light===3?.82:.22;
    const prev=this._prevLamps;
    const best=this._bestLamps;
    let count=0;
    for(let i=0;i<lamps.length;i++){
      const l=lamps[i];
      if(!l.always&&!evening)continue;
      count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
    }
    for(let i=0;i<globals.length;i++){
      const l=globals[i];
      if(!l.always&&!evening)continue;
      count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
    }
    if(rLamps&&rLamps.length){
      for(let i=0;i<rLamps.length;i++){
        const l=rLamps[i];
        if(!l.always&&!evening)continue;
        count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    if(acLamps&&acLamps.length){
      for(let i=0;i<acLamps.length;i++){
        const l=acLamps[i];
        if(!l.always&&!evening)continue;
        count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    if(wcLamps&&wcLamps.length){
      for(let i=0;i<wcLamps.length;i++){
        const l=wcLamps[i];
        if(!l.always&&!evening)continue;
        count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    if(angLamps&&angLamps.length){
      for(let i=0;i<angLamps.length;i++){
        const l=angLamps[i];
        if(!l.always&&!evening)continue;
        count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    if(cycLamps&&cycLamps.length){
      for(let i=0;i<cycLamps.length;i++){
        const l=cycLamps[i];
        if(!l.always&&!evening)continue;
        count=considerLamp(l,l.x,l.y,l.z,l.intensity,l.color,l.flicker,l.seed,l.always,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    if(lanterns&&lanterns.length){
      for(let i=0;i<lanterns.length;i++){
        const ln=lanterns[i];
        count=considerLamp(ln,ln.x,ln.y+.25,ln.z,1.35,lanternColor,.14,ln.seed,true,cx,cy,cz,t,evening,duskScale,prev,best,count);
      }
    }
    let same=prev.size===count;
    for(let i=0;i<count&&same;i++)if(!prev.has(best[i].obj))same=false;
    if(!same){
      prev.clear();
      for(let i=0;i<count;i++)prev.add(best[i].obj);
    }
    let hasFlicker=false;
    for(let i=0;i<6;i++){
      if(i<count){
        const b=best[i];
        if(b.obj?.flicker||lanterns?.length)hasFlicker=true;
        posArr[i].set(b.x,b.y,b.z,b.eff);
        colArr[i].copy(b.color);
      }else posArr[i].set(0,-999,0,0);
    }
    this._lampCx=cx;this._lampCy=cy;this._lampCz=cz;
    this._lampLight=this.light;this._lampTotalCount=totalCount;
    this._lampResCount=count;this._lampHasFlicker=hasFlicker;
  }
  trimScenery(){
    const eye=this.camera.position,high=!!this.flight.active||this.replayOverview||this.flight.cinematic.active;
    const profile=this.getQualityProfile();
    this.camera.updateMatrixWorld();
    const fr=this._coverFrustum.setFromProjectionMatrix(this._coverProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
    const reach=this.quality>=2?profile.detailDistance:(this.indoor?15:profile.tier===1?17:29);
    for(const cell of this._cellList){
      if(!cell.group.visible||!cell.details?.visible)continue;
      for(const strip of cell.details.children){
        const box=strip.geometry.boundingBox;
        strip.visible=fr.intersectsBox(box)&&box.distanceToPoint(eye)<reach;
      }
    }
    // Fog makes distant structures imperceptible before their many individual
    // meshes would fail the camera's conservative bounding-sphere test.
    if(this.regions?.root){
      const cutoff=this.quality>=2?Infinity:Math.min(high?210:158,2.10/Math.max(.004,this.scene.fog?.density||.015));
      for(const child of this.regions.root.children){
        const area=scenicBounds[child.name];if(!area)continue;
        const dx=area[0]-eye.x,dz=area[1]-eye.z,r=area[2]+cutoff+(child.visible?5:0);
        child.visible=dx*dx+dz*dz<r*r;
      }
    }
  }
  _cullMain(items,shadow){
    if(!items)return;
    for(const {mesh,box,rows} of items){
      if(!mesh.visible)continue;
      if(shadow&&mesh.castShadow){
        if(shadow===true||shadow.intersectsBox(box))continue;
        // 可见但不能向当前阴影图投影的远景仍画本体，省掉包围球过大的额外投影。
        mesh.castShadow=false;
        this._skippedCasters.push(mesh);
      }
      if(this._coverFrustum.intersectsBox(box)){
        if(!rows||!this.flight.active||mesh.castShadow)continue;
        const geo=mesh.geometry;
        if(geo.index||geo.drawRange.start!==0||geo.drawRange.count!==Infinity)continue;
        let first=0,last=rows.length-1;
        while(first<=last&&!this._coverFrustum.intersectsBox(rows[first].box))first++;
        if(first<=last){
          while(last>first&&!this._coverFrustum.intersectsBox(rows[last].box))last--;
          if(first||last!==rows.length-1){
            this._clippedFloors.push(geo);
            geo.setDrawRange(rows[first].start,rows[last].end-rows[first].start);
          }
          continue;
        }
      }
      mesh.visible=false;
      this._skippedDraws.push(mesh);
    }
  }
  renderMain(){
    if(this.airMaterials?.primePending)this.airMaterials.resolvePasses(this);
    let shadow=this.renderer.shadowMap.enabled&&this.renderer.shadowMap.needsUpdate;
    try{
      // 飞行时先确认太阳的投影范围。只处理已有保守世界包围盒的静态批次。
      // 主视锥外、太阳视锥内的物体仍然投影。没有太阳数据时沿用 Three 的球测试。
      const sun=this.rig?.key;
      if(shadow&&this.flight.active&&sun?.isDirectionalLight&&sun.castShadow&&sun.shadow?.getFrustum){
        sun.updateWorldMatrix(true,false);
        sun.target.updateWorldMatrix(true,false);
        sun.shadow.updateMatrices(sun);
        shadow=sun.shadow.getFrustum();
      }
      if(this.regions?.coastBounds&&this.streamOptions.coast)this._cullMain(this.regions.coastBounds,shadow);
      if(!this.streamOptions.legacy){
        if(this.flight.active)this._cullMain(this.regions?.landmarkBounds,shadow);
        if(this.flight.active)this._cullMain(this.flight.map?.drawBounds,shadow);
        this._cullMain(this._openWorld?.hills,shadow);
        if(this.flight.active)this._openWorld?.canopy?.clip(this._coverFrustum);
        for(const cell of this._cellList)if(cell.group.visible)this._cullMain(cell.terrainBounds,shadow);
        for(const chunk of this.openChunks.values())this._cullMain(chunk.drawBounds,shadow);
      }
      this._diag.clipped=this._skippedDraws.length;
      drawAirCrowns(this,shadow);
      this.renderer.render(this.scene,this.camera);
    }finally{
      this._openWorld?.canopy?.restore();
      for(const geo of this._clippedFloors)geo.setDrawRange(0,Infinity);
      this._clippedFloors.length=0;
      finishAirCrowns(this);
      for(const mesh of this._skippedCasters)mesh.castShadow=true;
      this._skippedCasters.length=0;
      for(const mesh of this._skippedDraws)mesh.visible=true;
      this._skippedDraws.length=0;
      finishSeason(this);
    }
  }
  tick(dt,pacingMeta=null){
    const workStart=performance.now();
    const prevX=this.x,prevZ=this.z,prevY=this.y;
    this.advance(dt);
    const protect=this.quality===0&&this.renderPolicy==='quality'&&(
      !dt||this.soft||this.seated||this.spyglassMode||this.telescopeMode||this.flight.phase==='landing'||
      !this.flight.cinematic.active&&Math.abs(prevX-this.x)+Math.abs(prevZ-this.z)+Math.abs(prevY-this.y)<dt*.18);
    if(protect)this.restoreClarity();
    if(this.flight.active||this.flight.cinematic.active)this.garden.stroll=null;
    this.garden.update();
    this.trimScenery();
    // 静态光景和打开面板时保留上一帧；任何视角、FOV、道具、天气、层、模式或显式交互变化均立刻重绘。
    if(this.soft||dt===0){
      const f=this.flight,pr=this.props;
      const stamp=[
        this.x.toFixed(4),this.y.toFixed(4),this.z.toFixed(4),
        this.yaw.toFixed(4),this.pitch.toFixed(4),this.camera.fov.toFixed(2),
        f.turn.toFixed(4),f.tilt.toFixed(4),f.distance.toFixed(3),f.first?1:0,f.phase,
        f.getFlightMode?.()||'free',f.getEmoteState?.()?.id||'',f.getCinematicState?.()?.softStepIndex??-1,f.style?.normalized||'',
        this.soft?1:0,this.weatherChoice||0,this.skyPlace||'',this.room||'',this.mode,this.seated||'',
        this.spyglassMode?1:0,this.telescopeMode?1:0,
        pr?.lanternOn?1:0,pr?.picnic?1:0,pr?.compass?1:0,pr?.planes?.length||0,
        this.groveView?.getEffectiveAsOfDay()||'',this.groveView?._filterToken??'',
        this.groveView?.enableGrowth?1:0,this.groveView?.enableProjectMarkers?1:0,this.groveView?._carryMs||0,
        this.cabinHome?.activeCamId||'',this.cabinHome?.decorateOpen?1:0,this.study?.cardOpen?1:0,this.study?.rotorYaw?.toFixed(3)||0,
        this.companion?.panelOpen?1:0,this.companion?.motion?.state||'',this.companion?.prefs?.quietMode?1:0,
        this.academy?.panelOpen?1:0,this.academy?.activeCamId||'',this.shanshui?.isShanshuiStyleEnabled?.()?1:0,
        this.leisure?.getStillStamp?.()||'',
        this.catUntil>this.elapsed?1:0,this.canvas.width,this.canvas.height,Math.floor(Date.now()/60000)
      ].join('/');
      if(!this.dirty&&this.lastStill===stamp&&this.stillRig===this.rig&&(!this.renderer.shadowMap.enabled||!this.renderer.shadowMap.needsUpdate))return;
      this.dirty=false;this.stillRig=this.rig;this.lastStill=stamp;
    }else{this.dirty=false;this.lastStill=null;this.stillRig=null;}
    const profile=this.getQualityProfile();
    const targetMs=pacingMeta?.targetIntervalMs||1000/36;
    if(dt>0&&this.flight.active)this.airMaterials.beforeDraw(this,performance.now()-workStart,targetMs);
    const meter=this.gardenMeter;
    if(meter){
      meter.begin(pacingMeta,workStart);
      meter.sample.updateMs=performance.now()-workStart;
    }
    if(this.flight.active||!profile.waterReflection){
      this.reflection.clear();
    }else{
      const rStride=Math.max(1,profile.reflectionStride||1);
      this._reflectFrame=(this._reflectFrame+1)&1023;
      if(rStride<=1||this._reflectFrame%rStride===0)this.reflection.update(this);
    }
    const submitting=meter?performance.now():0;
    if(meter)meter.sample.reflectionMs=submitting-workStart-meter.sample.updateMs;
    try{this.renderMain();}
    finally{if(meter){meter.sample.submitMs=performance.now()-submitting;meter.end();}}
    this._diag.renders++;
    if(!this._warmStartRecorded){
      this._warmStartRecorded=true;
      this.governor.markWarmStart(performance.now()-(this._atlasSetAtMs??this._createdAtMs));
      if(!this._baselineMem)this.resetPerfBaseline();
    }
    // 让并行编译落在已提交绘制后的余量内。用时仍计入本帧，过载自动暂停。
    if(dt>0){
      if(!this.garden.changedFrame&&!this.garden.prepare(performance.now()-workStart,targetMs))
        this.airMaterials.update(this,performance.now()-workStart,targetMs);
    }
    const workMs=performance.now()-workStart;
    // 按上次实际主线程开销判断能否继续做可选预备。精美档给绘制提交留更多余量，
    // 标准固定档按自己的 36 Hz 间隔判断；均衡提速时使用当帧目标。
    if(this.flight.phase==='flying'&&dt>0)this.flightBudget.sample(workMs,targetMs,pacingMeta);
    else this.flightBudget.reset();
    this._flightSlack=this.flight.phase==='flying'&&dt>0?
      Math.min(this.flightBudget.scale,clamp(((this.quality>=2?.82:.87)-workMs/targetMs)*3,0,1)):undefined;
    if(this.garden.near)this.gardenMotion.sample(pacingMeta,workMs);
    if(this.flight.phase==='flying')this.airMotion.sample(pacingMeta,workMs);
    // 在 30 Hz 远程桌面上，稳定的 31–34 ms 回调间隔不等于 CPU 过载。
    // 只让实际帧间隔与近期节奏一致、且主线程有明显余量的飞行帧继续预热。
    // 此处不改变画质、渲染频率、动画时钟或调节器采样。
    const cadence=pacingMeta?.vSyncIntervalMs||0;
    const steadySlow=this.flight.phase==='flying'&&dt>0&&!pacingMeta?.hidden&&!pacingMeta?.passive&&
      cadence>=24&&cadence<=35&&Math.abs(pacingMeta.rawDeltaMs-cadence)<2.2&&workMs<targetMs*.52;
    this._wasOverBudget=!!pacingMeta&&(workMs>targetMs*.85||(!steadySlow&&pacingMeta.rawDeltaMs>targetMs*1.65));
    if(pacingMeta){
      const gs=this._govSample;
      gs.nowMs=pacingMeta.nowMs;gs.targetIntervalMs=pacingMeta.targetIntervalMs;
      gs.rawDeltaMs=pacingMeta.rawDeltaMs;gs.workMs=workMs;gs.quality=this.quality;
      gs.passive=protect||pacingMeta.passive||!!pacingMeta.gardenBoost||!!pacingMeta.flightBoost;gs.hidden=!!pacingMeta.hidden;gs.soft=this.soft;
      gs.vSyncIntervalMs=pacingMeta.vSyncIntervalMs;gs.modeKey=pacingMeta.modeKey;
      const res=this.governor.recordFrame(gs);
      if(res.changed){this.lodZ=Infinity;this.resize();}
    }else if(dt>0){
      const cfg=resolveTargetFps({
        quality:this.quality,seated:!!this.seated,soft:this.soft,weekTour:!!this.weekTour,
        flying:!!this.flight?.active,moving:this.keys.size>0,autoMode:this.mode==='auto'
      });
      const gs=this._govSample;
      gs.nowMs=performance.now();gs.targetIntervalMs=cfg.targetFps>0?1000/cfg.targetFps:Infinity;
      gs.rawDeltaMs=dt*1000;gs.workMs=0;gs.quality=this.quality;
      gs.passive=protect||cfg.passive;gs.hidden=false;gs.soft=this.soft;
      gs.vSyncIntervalMs=16.6667;gs.modeKey=cfg.modeKey;
      const res=this.governor.recordFrame(gs);
      if(res.changed){this.lodZ=Infinity;this.resize();}
    }
  }
  // 单击屋身也能进门。树冠挡住门面时优先返回前方的树。
  pickBuilding(){
    let found=null;
    for(const h of Object.values(dwellings)){
      if(h.unlock>this.total)continue;
      const house=this.cells.get(Math.floor(-h.z/tileLength))?.facade;
      if(!house||!ray.ray.intersectBox(house,faceHit))continue;
      const distance=faceHit.distanceTo(ray.ray.origin);
      if(distance<42&&(!found||distance<found.distance))
        found={type:h.id,title:h.id==='hut'?'进入木屋':'走进图书馆',distance};
    }
    return found;
  }
  pick(u=0,v=0,near=true){
    if(near&&this.x>146){const action=this.garden.action();if(action)return action;}
    const origin=this.camera.position;
    direction.set(u,v,.5).unproject(this.camera).sub(origin).normalize();
    if(this.flight.active){
      if(near)return null;
      ray.setFromCamera(pointer.set(u,v),this.camera);ray.far=86;
      const home=this.replayLocked?null:this.pickBuilding();
      const crowns=ray.intersectObjects(this.crowns,false).filter(h=>h.object.visible);
      return crowns.length&&(!home||home.distance>crowns[0].distance)?crowns[0].object.userData.action:home;
    }
    let best=Infinity,found=null;
    const sources=this._pickSources;
    sources[0]=this.interactive;
    sources[1]=this.delight.extraHits();
    sources[2]=this.sanctuaries.skyHits();
    sources[3]=this.regions?.extraHits?.()||null;
    sources[4]=this.props.extraHits();
    sources[5]=this.groveView?.extraHits?.()||null;
    sources[6]=this.cabinHome?.extraHits?.()||null;
    sources[7]=this.study?.extraHits?.()||null;
    sources[8]=this.companion?.extraHits?.()||null;
    sources[9]=this.shanshui?.extraHits?.()||null;
    sources[10]=this.indoor?null:(this.watercraft?.extraHits?.()||null);
    sources[11]=this.indoor?null:(this.angling?.extraHits?.()||null);
    sources[12]=this.indoor?null:(this.cycling?.extraHits?.()||null);
    const maxDist=near?(this.flight.actor.root.visible?10.2:6.8):25;
    for(let si=0;si<sources.length;si++){
      const list=sources[si];
      if(!list||!list.length)continue;
      for(let ii=0;ii<list.length;ii++){
        const item=list[ii];
        if(this.replayLocked&&item.action.type!=='tree'&&item.action.type!=='day'&&item.action.type!=='carry-pot')continue;
        if((item.action.room??null)!==(this.room??null))continue;
        if((item.action.sky??null)!==(this.skyPlace??null))continue;
        if(this.seated&&item.action.type===this.seated)continue;
        vec.copy(item.point).sub(origin);
        const along=vec.dot(direction);
        if(along<.05||along>maxDist)continue;
        const cross=Math.sqrt(Math.max(0,vec.lengthSq()-along*along));
        const size=item.r+Math.min(.28,along*.016);
        if(cross>size)continue;
        const score=cross/size+along*.047-(item.action.type==='cat'?.25:0);
        if(score<best){best=score;found=item.action;}
      }
    }
    if(!this.indoor && !this.skyPlace && !near && (!found || ['tree','hut','library'].includes(found.type))){
      ray.setFromCamera(pointer.set(u,v),this.camera);ray.far=24;
      const building=this.replayLocked?null:this.pickBuilding();
      const visible=ray.intersectObjects(this.crowns,false).filter(h=>h.object.visible);
      if(visible.length&&(!building||visible[0].distance<building.distance))return visible[0].object.userData.action;
      if(building)return building;
    }
    if(this.mode==='sit'&&(found?.type==='sit'||found?.type==='lake'))return null;
    if(found&&!found.title&&found.label)found.title=found.label;
    return found;
  }
  dispose(){
    finishSeason(this);
    this.setGardenDiagnostics(false);
    this.cancelWarp();
    this.leisure?.dispose?.();
    this.cycling?.dispose?.();
    this.watercraft?.dispose?.();
    this.angling?.dispose?.();
    this.academy?.dispose?.();
    this.study?.dispose?.();
    this.cabinHome?.dispose?.();
    this.companion?.dispose?.();
    if(this.ecology)this.ecology.dispose();
    else disposeWildlife(this);
    this.shanshui?.dispose?.();
    this.groveView?.dispose();
    this.flight.dispose();this.delight.dispose();this.sanctuaries.dispose();this.regions?.dispose();this.props.dispose();this.atmosphere?.dispose();this.vegetation?.dispose();this.water?.dispose();this.clearWorld();this.mat.dispose();this.floorMaterial.dispose();this.renderer.dispose();this.renderer.forceContextLoss();
  }
}
function routeYFor(park,s){return floorY(track(s),-s,park.total);}

