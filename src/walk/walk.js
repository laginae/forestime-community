// SPDX-License-Identifier: MPL-2.0
import {Forest} from './park.js';
import {ScenePump,drawerVisible} from './eco.js';
import {buildFavoriteSpot,parseFavoriteSpot} from './location.js';
import {sanctuaryDefs} from './sanctuaries.js';
import {REGION_LANDMARK_DEFS} from './regions.js';
import {WoodlandAudio,soundscapes} from './audio.js';
import {Panels,$,icon} from './panels.js';
import {WorldMap} from './worldmap.js';
import {dateText,seasons,lights,clamp,track,lakeY} from './atlas.js';
import {OCEAN_Y,WETLAND_Y,coastShoreX} from './openworld.js';
import {FramePacer,resolveTargetFps} from './pacing.js';
import {
  GroveAssembler,
  createAtlasOnlyGroveIndex,
  buildGroveCommand,
  buildLabelsCommand,
  buildNoteCommand,
  buildTaskCommand,
  buildRefreshCommand,
  normalizeFeatureFlags,
  DEFAULT_FEATURE_FLAGS,
  TOKEN_UNKNOWN,
  TOKEN_UNCLASSIFIED
} from './grove.js';
import {ReplayController} from './replay.js';
import {GrovePanel} from './grovepanel.js';
import {TreeJourney} from './treejourney.js';
import {CoachController} from './coach.js';
import {diffCalendarDays,treeStage} from './growth.js';
import {ModeHub,TOP_SURFACES} from './modehub.js';
import {CabinHome} from './home.js';
import {StudyDesk} from './study.js';
import {WorldPortal} from './worlds.js';
import {SageVisit} from './sages.js';
import {FutureVisit} from './future.js';
import {english,setEnglish,uiText,L} from './walklang.js';
import {CompanionController} from './companion.js';
import {EcologyController} from './ecology.js';
import {AcademyReader} from './academy.js';
import {sampleAcademySurface} from './shanshui.js';
import {WatercraftController} from './watercraft.js';
import {AnglingController} from './angling.js';
import {CyclingController} from './cycling.js';
import {LeisureController} from './leisureui.js';

let sprintPress=null;
const sprintButtons=[];
const ALL_LANDMARK_DEFS=[...sanctuaryDefs,...REGION_LANDMARK_DEFS];
const _hudAcSurf={hit:false,y:0,surface:'',normalY:1};
const cascade=sanctuaryDefs.find(site=>site.id==='waterfall');
function detectWaterSite(p){
  if(!p||p.indoor||p.flight?.active||p.onSkyIsland)return null;
  if(p.garden?.here)return null;
  if(p.total>=365&&p.x<-8&&Math.abs(p.z+55)<4.2)return 'lake';
  if(cascade&&Math.hypot(p.x-cascade.x,p.z-cascade.z)<9.5)return 'waterfall';
  if(p.total>=50&&Math.abs(p.z+21)<5.5&&Math.abs(p.x-track(-p.z))<3)return 'creek';
  if(p.z>-45&&p.x>coastShoreX(p.z)-8.5)return 'coast';
  if(Math.hypot((p.x+38.0)/29.0,(p.z-62.0)/23.0)<1.0)return 'wetland';
  if(Math.hypot((p.x+74.0)/14.0,(p.z+52.0)/16.0)<1.0)return 'sakura';
  return null;
}
function skipStoneAtSite(p,site){
  if(!p?.delight||!site)return;
  p.delight.skipStone(site);
  if(site!=='coast'&&site!=='wetland'&&site!=='sakura')return;
  const stone=p.delight.stones?.[p.delight.stones.length-1];
  if(!stone)return;
  const waterY=site==='coast'?OCEAN_Y:site==='wetland'?WETLAND_Y:lakeY;
  let dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw);
  if(site==='coast'){
    if(dx<.25){dx=.88;dz=.32;}
  }else if(site==='wetland'){
    const px=p.x+dx*6,pz=p.z+dz*6;
    if(Math.hypot((px+38)/22,(pz-62)/16)>=1){dx=-38-p.x;dz=62-p.z;}
  }else if(site==='sakura'){
    const px=p.x+dx*5,pz=p.z+dz*5;
    if(Math.hypot((px+74)/8,(pz+52)/12)>=1){dx=-74-p.x;dz=-52-p.z;}
  }
  const len=Math.hypot(dx,dz)||1;
  dx/=len;dz/=len;
  let curX=p.x+dx*1.1,curZ=p.z+dz*1.1,curY=p.y-.35;
  stone.mesh.position.set(curX,curY,curZ);
  stone.isLake=true;
  const hops=stone.hops;
  for(let i=0;i<hops.length;i++){
    const step=i===0?3.4:Math.max(1.3,2.85-i*.42);
    const nx=curX+dx*step,nz=curZ+dz*step;
    const h=hops[i];
    h.x0=curX;h.z0=curZ;h.y0=curY;
    h.x1=nx;h.z1=nz;h.y1=waterY+.03;
    h.peak=i===0?Math.max(curY+.25,waterY+1.15):waterY+.65*Math.pow(.72,i-1);
    curX=nx;curZ=nz;curY=waterY+.03;
  }
}

const bridge=window.chrome?.webview;
const canvas=$('scene');
const audio=new WoodlandAudio();
const MANUAL_FLIGHT_MODES=new Set(['free','glide','wind','sword']);
const ALL_FLIGHT_MODES=['free','glide','wind','sword','cruise'];
function send(...parts){if(isDone)return;bridge?.postMessage(parts.join('|'));}
function sendRaw(cmd){
  if(isDone||!bridge||typeof cmd!=='string'||!cmd.length||cmd.length>240)return false;
  try{bridge.postMessage(cmd);return true}catch{return false}
}
function example(data){
  // 独立的示例地图。只沿用安全显示偏好，绝不复制个人风铃、秘境进度、拾遗、任务、日志和报告。
  const days=[],d=new Date(data.today+'T12:00:00Z');
  for(let i=0;i<1000;){
    const trees=[];
    for(let n=0;n<6&&i<1000;n++,i++){
      const species=[3,2,1,0,0,3,1,2][i%8];
      trees.push([999-i,species,species]);
    }
    trees.reverse();
    days.push({date:d.toISOString().slice(0,10),trees});
    d.setUTCDate(d.getUTCDate()-1);
  }
  return {
    kind:'atlas',revision:-1,today:data.today,total:1000,mode:'free',days,
    season:data.season,light:data.light,soft:data.soft,quality:data.quality,
    sound:data.sound,level:data.level,preset:data.preset,mixes:data.mixes,
    look:data.look?{...data.look}:{hair:0,skin:0,outfit:0},travelerStyle:data.travelerStyle||null,first:!!data.first,
    names:data.names,categories:data.categories,
    wings:false,trailStyle:0,bestSkips:0,keepsakes:[],places:[],waypoints:[],rares:[],
    favoriteSpot:null,recentDays:null
  };
}
let gpuLost=false,gpuTimeout=0,dimmed=false,ecoMode=false;
let isDone=false, hudTime=0, lastSeason=0, blocked=false, dragging=null;
let shooting=false,captureTimer=0,firstFrame=true,guideTimer=0,tipTimer=0,lastInput=performance.now();
// A slow GPU must not reset the quality governor on every callback. Visibility
// changes still reset the pacer explicitly, and movement remains dt-capped.
const pacer=new FramePacer({wakeGapMs:850});
function revealControls(){
  lastInput=performance.now();
  $('hud').classList.remove('quiet','idle-fade');
}
for(const event of ['pointermove','pointerdown','keydown','focusin'])
  window.addEventListener(event,revealControls,{capture:true,passive:true});
const status=(value)=>{
  // 自动运镜激活时由 #cinematicBanner 承担唯一醒目提示，避免与 #notice 重复叠字
  if(app.park?.flight?.cinematic?.active&&typeof value==='string'&&value.startsWith('自动运镜')&&$('cinematicBanner')&&!$('cinematicBanner').hidden)return;
  $('notice').hidden=false;$('notice').textContent=value;
  clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('notice').hidden=true,3600);
};
function modeChanged(mode){
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode?'true':'false'));
}
const currentSeat=p=>p.seated==='sofa'?'fire':p.seated==='west'?'window':p.seated;
function roomChanged(room){
  $('guide').hidden=true;
  $('modes').hidden=!!room;$('roomControls').hidden=!room;
  document.body.classList.toggle('inside',!!room);
  $('goCabin').hidden=!!room;
  $('roomBooks').querySelector('span').textContent=room==='library'?'阅读藏书':'翻开手记';
  $('roomBooks').title=room==='library'?'阅读日志和工作报告':'打开种树日历';
  modeChanged('free');
}
function flightChanged(phase){
  const active=phase!=='ground';
  canvas.title='';$('hud').classList.toggle('flying',active);
  $('skyBar').hidden=$('skyInfo').hidden=!active;
  if($('flightModeBar'))$('flightModeBar').hidden=!active;
  if(!active)$('courseInfo').hidden=true;
  $('modes').hidden=active||!!app.park.room;
  $('guide').hidden=true;
  if(phase==='launch'){
    clearTimeout(guideTimer);
    $('guide').textContent='WASD 飞行　·　Shift 加速　·　空格 / C 升降　·　[ / ] 换模式　·　F 降落';
    $('guide').hidden=false;
    guideTimer=setTimeout(()=>$('guide').hidden=true,7600);
  }
}
function flightHUD(p){
  const f=p.flight;
  if(!f.active)return;
  const fm=f.getFlightMode?.()||'free';
  syncFlightModeUI(fm);
  const modeTags={free:'',glide:'滑翔 ',wind:'御风 ',sword:'御剑 ',cruise:'巡游 '};
  $('height').textContent='高度 '+Math.max(0,Math.round(p.y-1))+' m';
  $('velocity').textContent=f.phase==='landing'?'降落中':f.phase==='launch'?'起飞中':f.glide?'虹桥滑翔':(modeTags[fm]||'')+Math.round(f.speed*3.6)+' km/h';
  if($('cruise'))$('cruise').setAttribute('aria-pressed',String(f.cruise));
  $('downLook').setAttribute('aria-pressed',String(f.downLook||p.pitch<-.94));
  if($('obliqueLook')){
    $('obliqueLook').hidden=typeof f.toggleOblique!=='function';
    $('obliqueLook').setAttribute('aria-pressed',String(!!f.oblique));
    $('obliqueLook').disabled=f.phase!=='flying';
  }
  $('quest').setAttribute('aria-pressed',String(!!f.course));
  $('quest').lastElementChild.textContent=f.course?'结束寻光':'寻光';
  $('courseInfo').hidden=!f.course;
  if(f.course){
    const {score,distance=0,delta=0}=f.course;
    const arrow=Math.abs(delta)<.22?'↑':Math.abs(delta)>2.61?'↶':delta>0?'→':'←';
    $('courseInfo').textContent='金叶 '+score+'/5　'+arrow+' '+distance+' m';
  }
  for(const id of ['cruise','higher','lower','downLook','quest'])if($(id))$(id).disabled=f.phase!=='flying';
  $('land').disabled=f.phase==='landing';
}
const app={
  send,audio,preview:false,park:null,source:null,worldMap:null,
  features:{...DEFAULT_FEATURE_FLAGS},
  groveAsm:new GroveAssembler(),
  modeHub:null,home:null,study:null,_savedHomeState:null,
  companion:null,ecology:null,_savedCompanionState:null,
  shanshui:null,academy:null,_savedReadingState:null,
  watercraft:null,angling:null,cycling:null,leisure:null,_savedLeisureState:null,leisureEnabled:true,
  replayCtrl:null,grovePanel:null,coach:null,
  _groveReqSeq:0,_labelsReqSeq:0,_noteReqSeq:0,
  _pendingAtlasRebuild:false,_pendingFocus:null,_pendingRefreshReplay:false,
  _liveCarryMs:null,_groveStatsDirty:false,
  favoriteSpot:null,_confirmedFavoriteSpot:null,_savedFavoriteSpot:undefined,_pendingFav:null,_bgPendingFav:null,_favReqSeq:0,
  _confirmedTravelerStyle:null,_savedTravelerStyle:undefined,_pendingStyle:null,_bgPendingStyle:null,_styleReqSeq:0,
  _savedFlightMode:undefined,
  hudStyle:'compact',satchelOpen:false,emoteBarOpen:false,postcardFlags:1,postcardScope:0,inBreak:false,sessionGen:0,
  get inReplay(){return !!this.replayCtrl?.isReplay;},
  openAtlas(){panels.atlas();},
  showTree(id){panels.tree(id);},
  closePanel(){panels.close();},
  setFeatureFlag(key,value){
    if(!(key in this.features))return;
    this.features[key]=!!value;
    this.park?.groveView?.setFlags({
      growthStages:this.features.growthStages!==false,
      growthAnim:this.features.growthAnim!==false,
      projectMarkers:this.features.projectMarkers!==false
    });
    this.park?.markDirty();
    if(key==='replayUi'&&!this.features.replayUi&&this.replayCtrl?.isReplay){
      this.exitReplay();
    }
    syncGrovePanelUI();
  },
  getTreeGroveInfo(id){
    const g=this.replayCtrl?.activeGrove||this.groveAsm.activeIndex;
    const asOf=this.replayCtrl?.effectiveAsOfDay||this.source?.today||this.park?.atlas?.today||null;
    const filter=this.replayCtrl?.effectiveFilter??null;
    const tree=this.park?.map?.trees?.get(id);
    if(g){
      if(g.canFilter&&!g.labelsLoaded&&!g.sample)requestGroveLabels();
      const info=g.getTreeInfo(id,asOf,filter,{fallbackDay:tree?.day||null,enableGrowth:this.features.growthStages!==false});
      return {
        ...info,
        sample:!!g.sample,
        canFilter:!!g.canFilter,
        inReplay:!!this.replayCtrl?.isReplay
      };
    }
    const day=tree?.day||null;
    const age=day&&asOf?diffCalendarDays(day,asOf):null;
    const rawStage=day&&asOf?treeStage(day,asOf):-2;
    const unknownAge=rawStage===-2;
    const stage=unknownAge?3:(this.features.growthStages!==false?Math.max(0,rawStage):3);
    return {
      treeIndex:id,day,stage,ageDays:age,unknownAge,shares:[],flags:0,
      sample:false,canFilter:false,inReplay:!!this.replayCtrl?.isReplay
    };
  },
  openReplay(opts={}){
    if(this.features.replayUi===false){status('时光回看功能当前已关闭');return false;}
    if(!this.park||!this.source||this.coach?.active)return false;
    if(this.preview){status('请先返回我的林地，再打开时光回看');return false;}
    const p=this.park;
    panels.close();worldMap.close();
    $('topTools')?.classList.remove('more-open');
    $('moreTools')?.setAttribute('aria-expanded','false');
    p.stopCinematic?.('replay');
    p.cancelEmote?.('replay');
    p.cancelWarp();
    p.stopWeekTour();
    this._clearTemporaryProps();
    this.emoteBarOpen=false;

    const already=!!this.replayCtrl.isReplay;
    const checkpoint=already?null:{
      x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,
      mode:p.mode,room:p.room,seated:p.seated,skyPlace:p.skyPlace,
      wasFlying:!!p.flight?.active,flightAlt:p.flight?.active?Math.max(p.y,p.flight.alt||22):0,
      quality:p.quality,soundIntent:audio.enabled
    };

    if(!this.replayCtrl.activeGrove){
      this.replayCtrl.setLiveData(this.source,this.groveAsm.activeIndex||createAtlasOnlyGroveIndex(this.source));
    }

    const res=this.replayCtrl.enterReplay({
      atlas:this.source,
      grove:this.groveAsm.activeIndex||createAtlasOnlyGroveIndex(this.source),
      checkpoint,
      asOfDay:opts.asOfDay,
      filterToken:opts.filterToken
    });
    if(!res.ok)return false;

    if(!already&&res.cameraDirective?.action==='move-to-safe-trail'&&p.indoor){
      p.leave(false);
    }
    p.replayLocked=true;
    p.keys.clear();
    this.modeHub?.setSurface(TOP_SURFACES.REPLAY,{reason:'replay'});
    document.body.classList.add('replay-active');

    const meta=this.groveAsm.latestMeta;
    if(this._groveStatsDirty&&meta?.canFilter&&!meta.sample){
      requestSnapshotUpdate();
    }else if(meta&&(!this.groveAsm.activeIndex||this.groveAsm.activeIndex.projectRev!==meta.projectRev||this.groveAsm.activeIndex.revision!==meta.revision)){
      requestGroveBatch();
    }
    if((meta?.canFilter||this.replayCtrl.activeGrove?.canFilter)&&!this.replayCtrl.activeGrove?.labelsLoaded){
      requestGroveLabels();
    }

    syncGroveScene({immediate:true});
    syncGrovePanelUI();
    this.grovePanel.show(true);
    syncSatchel();
    updateHUD();
    return true;
  },
  exitReplay(opts={}){
    this.journey?.reset();
    if(!this.replayCtrl?.isReplay){
      this.grovePanel?.hide(opts.restoreFocus!==false);
      document.body.classList.remove('replay-active');
      return false;
    }
    if(panels.open)panels.close();
    const res=this.replayCtrl.exitReplay({clearFilter:opts.clearFilter!==false});
    this._pendingFocus=null;
    this._pendingRefreshReplay=false;
    this.grovePanel?.hide(opts.restoreFocus!==false);
    document.body.classList.remove('replay-active');
    if(this.modeHub?.surface===TOP_SURFACES.REPLAY)
      this.modeHub.setSurface(this.preview?TOP_SURFACES.SAMPLE:TOP_SURFACES.LIVE,{reason:'replay-exit'});

    const p=this.park;
    if(p){
      p.cancelWarp();
      p.replayInspect=false;
      p.replayMemorial=false;
      p.replayOverview=false;
      p.replayTreeId=null;
      p.replayLocked=false;
      if(opts.clearFilter!==false)p.groveView?.clearFilter();
      const cp=res.restoreTarget;
      if(this._pendingAtlasRebuild&&this.source){
        this._pendingAtlasRebuild=false;
        p.setAtlas(this.source);
        worldMap.setup(this.source);
        this.groveAsm.setAtlasContext(this.source.revision,this.source.total);
      }
      if(cp){
        if(cp.room){
          p.enter(cp.room,false);
          if(cp.seated)p.seat(cp.seated);
        }else if(cp.wasFlying){
          if(!p.flight.active){
            p.flight.launchAt(cp.x,cp.z,cp.flightAlt||24,cp.yaw,cp.pitch);
          }else{
            p.x=cp.x;p.y=cp.y;p.z=cp.z;p.yaw=cp.yaw;p.pitch=cp.pitch;
            p.syncCells();p.detailLevel();p.flight.camera(0,p.time.value);
          }
        }else if(cp.skyPlace){
          p.setAt(-cp.z,cp.x,cp.yaw,cp.pitch,cp.skyPlace);
        }else{
          p.setAt(-cp.z,cp.x,cp.yaw,cp.pitch,false);
          if(!p.canStand(p.x,p.z)){
            const safe=p.findSafeStand(p.x,p.z);
            p.setAt(-safe.z,safe.x,cp.yaw,cp.pitch,false);
          }
          if(cp.mode==='auto'||cp.mode==='sit'){
            p.mode=cp.mode;
            modeChanged(cp.mode);
          }
        }
      }
      syncGroveScene({immediate:true});
      const meta=this.groveAsm.latestMeta, idx=this.groveAsm.activeIndex;
      if(meta?.canFilter&&(!idx||idx.revision!==meta.revision||idx.projectRev!==meta.projectRev))requestGroveBatch();
      p.markDirty();
    }
    syncGrovePanelUI();
    syncSatchel();
    updateHUD();
    return true;
  },
  _clearTemporaryProps(){
    const p=this.park;if(!p)return;
    p.spyglassMode=false;p.telescopeMode=false;
    const pr=p.props;if(!pr)return;
    if(pr.lanternOn){
      pr.lanternOn=false;
      pr.detachLanternVisual?.();
      if(pr.handLamp){
        const idx=p.globalLamps.indexOf(pr.handLamp);
        if(idx>=0)p.globalLamps.splice(idx,1);
        pr.handLamp=null;
      }
    }
    pr.stopMelody?.();
    if(pr.ocarinaOn)pr.ocarinaOn=false;
    pr.removePicnic?.(true);
    pr.clearCompass?.();
    pr.clearPlanes?.();
  },
  sample(value){
    this.sessionGen++;
    if(value){
      this._bgPendingFav=this._pendingFav||this._bgPendingFav;
      this._pendingFav=null;
      this._bgPendingStyle=this._pendingStyle||this._bgPendingStyle;
      this._pendingStyle=null;
    }else{
      this._pendingFav=null;
      this._bgPendingFav=null;
      this._pendingStyle=null;
      this._bgPendingStyle=null;
    }
    panels.close();worldMap.close();
    if(value&&this.replayCtrl?.isReplay)this.exitReplay({restoreFocus:false});
    this.park?.cancelWarp();
    this.park?.stopWeekTour();
    this._clearTemporaryProps();
    this.emoteBarOpen=false;
    const wasPreview=this.preview;
    this.preview=!!value;$('sample').hidden=!value;
    if(value){
      if(!wasPreview){
        this._savedFavoriteSpot=this._confirmedFavoriteSpot;
        this._savedTravelerStyle=this._confirmedTravelerStyle;
        const curFm=this.source?.flightMode||this.park?.getFlightMode?.()||'free';
        this._savedFlightMode=MANUAL_FLIGHT_MODES.has(curFm)?curFm:'free';
      }
      this.favoriteSpot=null;
      worldMap.enterPreview();
      this.park.home();
      this.modeHub?.setSurface(TOP_SURFACES.SAMPLE,{reason:'sample'});
      this.replayCtrl?.enterSample();
      this.park.garden.hideStones(true);
      this.park.setAtlas(example(this.source),{syncTraveler:true});
      const sampleHomePayload={
        kind:'home-state',schema:1,session:0,rev:0,seq:0,sampleMode:true,readOnly:true,
        readOnlyReason:'示例模式仅供预览，不写入真实存档。',photoPrivacyDefault:true,hideProjectEntry:false,
        layout:{schemaVersion:1,roomKey:'cabin-study',themeKey:'morning-oak',revision:0,
          slots:{deskLeft:'lamp-warm',deskRight:'bookend-oak',windowSill:'plant-fern',wallFrame:'board-blank',rug:'rug-linen',curtain:'curtain-linen'},
          visualSlots:{deskLeft:'lamp-warm',deskRight:'bookend-oak',windowSill:'plant-fern',wallFrame:'board-blank',rug:'rug-linen',curtain:'curtain-linen'},
          unknownSlots:[]},
        studyProjects:[],milestones:[],canUndoMilestone:false,
        studyCard:{closedByDefault:true,mode:'empty',dateKey:'',heading:'桌面手账',text:'示例模式不展示个人手账与项目。',hasContent:false,canEdit:false,noteId:''},
        activePreset:{hasPreset:false,hasPausedWork:false,durationText:'25 分钟',durationSec:1500,needsReplaceConfirm:false}
      };
      this.home?.handleState(sampleHomePayload);
      this.study?.handleState(sampleHomePayload);
      this.companion?.setSampleMode?.(true);
      this.ecology?.clearObservations?.();
      this.ecology?.setSampleMode?.(true);
      this.academy?.setSampleMode?.(true);
      this.leisure?.forceExitToBreakEnd?.('sample');
      this.leisure?.setSampleMode?.(true);
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      this.park.home();
      status('这里有 1,000 棵示例树，独立于个人进度与风铃，可随时返回我的林地');
    }else{
      const latestFav=parseFavoriteSpot(this.source?.favoriteSpot)?.normalized??this._savedFavoriteSpot??null;
      this.favoriteSpot=this._confirmedFavoriteSpot=latestFav;
      this._savedFavoriteSpot=undefined;
      if(this._savedTravelerStyle!==undefined&&this.source&&this.source.travelerStyle===undefined)
        this.source.travelerStyle=this._savedTravelerStyle;
      this._savedTravelerStyle=undefined;
      const restoreFm=MANUAL_FLIGHT_MODES.has(this.source?.flightMode)?this.source.flightMode:(this._savedFlightMode||'free');
      this._savedFlightMode=undefined;
      this.park.home();
      this.modeHub?.setSurface(TOP_SURFACES.LIVE,{reason:'sample-exit'});
      this.replayCtrl?.exitSample();
      this.park.garden.hideStones(false);
      this.park.setAtlas(this.source,{syncTraveler:true});
      if(this._savedHomeState){
        this.home?.handleState(this._savedHomeState);
        this.study?.handleState(this._savedHomeState);
      }
      this.companion?.setSampleMode?.(false);
      this.ecology?.setSampleMode?.(false);
      if(this._savedCompanionState){
        this.companion?.handleState(this._savedCompanionState);
        syncCompanionEffects(this._savedCompanionState);
      }
      this.academy?.setSampleMode?.(false);
      if(this._savedReadingState){
        this.academy?.handleState(this._savedReadingState);
      }
      this.leisure?.forceExitToBreakEnd?.('sample-exit');
      this.leisure?.setSampleMode?.(false);
      if(this._savedLeisureState){
        this.leisure?.handleState(this._savedLeisureState);
      }
      this.park.flight?.modeCtrl?.setMode?.(restoreFm);
      syncFlightModeUI(this.park.getFlightMode?.());
      worldMap.exitPreview(this.source);
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      this.park.home();
      status('已返回我的林地');
    }
    syncSatchel();
    updateHUD();
  },
  setFavoriteSpot(){
    const p=this.park;
    if(!p)return false;
    if(this.preview){status('示例林地仅作预览，不会保存个人喜欢的视角');return false;}
    if(p.indoor){status('请先走出室内，再设为喜欢的休息视角');return false;}
    if(p.flight.active){status('请先平稳降落，再设为喜欢的休息视角');return false;}
    if(this._pendingFav){status('喜欢的视角正在保存中，请稍候');return false;}
    const sanc=p.sanctuaries?.placeAt(p.x,p.y,p.z);
    const reg=p.getRegionAt?.(p.x,p.z,(p.flight?.active||p.skyPlace)?p.y:0);
    const built=buildFavoriteSpot({
      x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,
      skyPlace:p.skyPlace,placeId:sanc&&!sanc.sky?sanc.id:null,
      regionId:reg?.id||null
    },{map:p.map,total:p.total,sanctuaries:ALL_LANDMARK_DEFS});
    if(!built.ok){status(built.reason||'当前位置无法保存为喜欢的视角');return false;}
    const prev=this._confirmedFavoriteSpot;
    this.favoriteSpot=built.normalized;
    if(bridge){
      const reqId='f'+this.sessionGen+'-'+(++this._favReqSeq);
      this._pendingFav={reqId,sessionGen:this.sessionGen,op:'set',prev,next:built.normalized};
      send('fav','set',...built.normalized.split('|'),'r:'+reqId);
      status('正在保存喜欢的休息视角…');
    }else{
      this._confirmedFavoriteSpot=built.normalized;
      if(this.source)this.source.favoriteSpot=built.normalized;
      status('已保存喜欢的休息视角');
    }
    return true;
  },
  clearFavoriteSpot(){
    if(this.preview)return false;
    if(this._pendingFav){status('喜欢的视角正在处理中，请稍候');return false;}
    const prev=this._confirmedFavoriteSpot;
    this.favoriteSpot=null;
    if(bridge){
      const reqId='f'+this.sessionGen+'-'+(++this._favReqSeq);
      this._pendingFav={reqId,sessionGen:this.sessionGen,op:'del',prev,next:null};
      send('fav','del','r:'+reqId);
      status('正在移除喜欢的休息视角…');
    }else{
      this._confirmedFavoriteSpot=null;
      if(this.source)this.source.favoriteSpot=null;
      status('已移除喜欢的休息视角');
    }
    return true;
  },
  gotoFavoriteSpot(){
    if(this.preview||!this.favoriteSpot||!this.park)return false;
    const parsed=parseFavoriteSpot(this.favoriteSpot);
    if(!parsed){status('收藏视角格式无效，请重新收藏');return false;}
    return this.park.visitFavoriteSpot(parsed);
  },
  saveScene(){
    const p=this.park;
    Object.assign(this.source,{season:p.seasonChoice,light:p.lightChoice,soft:p.soft,quality:p.quality});
    send('scene',p.seasonChoice,p.lightChoice,p.soft?1:0,p.quality);
  },
  saveLook(){
    if(this.preview)return;
    const f=this.park.flight,l=f.look;
    send('traveler',l.hair,l.skin,l.outfit,f.first?1:0,f.earned?1:0);
    Object.assign(this.source,{look:l,first:f.first,wings:f.earned});
  },
  saveStyle(serialized){
    if(this.preview)return;
    const isReset=(serialized===null||serialized==='');
    if(!isReset&&!(typeof serialized==='string'&&serialized.startsWith('style|v1|')))return;
    const nextRaw=isReset?null:serialized;
    const prev=this._pendingStyle?this._pendingStyle.prev:this._confirmedTravelerStyle;
    if(this.source)this.source.travelerStyle=nextRaw;
    if(bridge){
      const reqId='s'+this.sessionGen+'-'+(++this._styleReqSeq);
      this._pendingStyle={reqId,sessionGen:this.sessionGen,op:isReset?'reset':'set',prev,next:nextRaw};
      if(isReset)send('style','reset','r:'+reqId);
      else send(serialized,'r:'+reqId);
    }else{
      this._confirmedTravelerStyle=nextRaw;
    }
  },
  mix(){audio.configure(this.preset,this.mixes[this.preset]);},
  saveSound(){
    Object.assign(this.source,{sound:audio.enabled,level:audio.volume});
    icon($('soundIcon'),audio.enabled?'sound':'mute');send('sound',audio.enabled?1:0,audio.volume,this.preset,...this.mixes[this.preset]);
  },
  async sound(on,level){
    const ok=await audio.switch(on,level);this.saveSound();return ok;
  }
};
const panels=new Panels(app);
const worldMap=app.worldMap=new WorldMap(app);
const sages=new SageVisit(app,{
  send:sendRaw,
  quiet:()=>{setMoreTools(false);dragging=null;panels.close();audio.hush(true);},
  wake:()=>{pacer.reset();if(!isDone){audio.hush(blocked||!!app.coach?.active);revealControls();schedule();}}
});
const portal=new WorldPortal(app,{
  send:sendRaw,
  quiet:()=>{dragging=null;audio.hush(true);},
  wake:()=>{pacer.reset();if(!isDone){audio.hush(blocked||!!app.coach?.active);revealControls();schedule();}}
});

const future=new FutureVisit(app,{
  send:sendRaw,
  quiet:()=>{setMoreTools(false);endWindowRest(false);dragging=null;panels.close();},
  wake:()=>{pacer.reset();if(!isDone){revealControls();schedule();}}
});
function visitFuture(mode,index=null,page=0){
  if(portal.open||sages.open||shooting||app.coach?.active)return;
  if(app.park)app.park.garden.stroll=null;
  try{future.show(mode,index,page);}catch(err){future.leave();status('未来林地暂时无法打开');console.error(err);}
}
app.gardenAction=action=>{
  const g=app.park.garden;
  if(!g.enabled)return;
  if(action.mode==='cross')g.travel('shore',g.page);
  else visitFuture(action.mode,action.index,action.mode==='seeds'?g.page:0);
};
app.showGarden=()=>visitFuture('seeds');
function getGroveIds(){
  const meta=app.groveAsm.latestMeta;
  const idx=app.groveAsm.activeIndex;
  const session=meta?.session??idx?.session??app.groveAsm.session??0;
  const revision=app.source?.revision??meta?.revision??idx?.revision??0;
  const projectRev=meta?.projectRev??idx?.projectRev??app.groveAsm.minProjectRev??0;
  return {session,revision,projectRev};
}
function requestGroveBatch(page=0,existingReq=null){
  const {session,revision,projectRev}=getGroveIds();
  if(revision<0)return;
  const req=existingReq!==null?existingReq:(++app._groveReqSeq);
  const cmd=buildGroveCommand(session,revision,projectRev,req,page,0);
  if(cmd)sendRaw(cmd);
}
function requestGroveLabels(){
  const {session,revision,projectRev}=getGroveIds();
  if(revision<0)return;
  const req=++app._labelsReqSeq;
  const cmd=buildLabelsCommand(session,revision,projectRev,req);
  if(cmd)sendRaw(cmd);
}
function requestGroveNote(treeIndex,token){
  const {session,revision,projectRev}=getGroveIds();
  if(revision<0)return;
  const req=++app._noteReqSeq;
  const cmd=buildNoteCommand(session,revision,projectRev,req,treeIndex,token);
  if(cmd)sendRaw(cmd);
}
function requestGroveTask(treeIndex,token){
  const {session,revision,projectRev}=getGroveIds();
  if(revision<0)return;
  const cmd=buildTaskCommand(session,revision,projectRev,treeIndex,token);
  if(cmd)sendRaw(cmd);
}
function requestSnapshotUpdate(){
  const {session,revision,projectRev}=getGroveIds();
  if(revision<0)return;
  const req=++app._groveReqSeq;
  const cmd=buildRefreshCommand(session,revision,projectRev,req);
  if(cmd){
    app._pendingRefreshReplay=req;
    app._groveStatsDirty=false;
    sendRaw(cmd);
  }
}

function syncGroveScene(opts={}){
  const p=app.park;
  if(!p||!p.groveView)return;
  if(app.preview){
    p.groveView.setFlags({enableGrowth:false,enableGrowthAnim:false,enableProjectMarkers:false});
    p.groveView.setState({groveIndex:null,asOfDay:null,filterToken:null,carryMs:0,immediate:true});
    p.markDirty();
    return;
  }
  const rc=app.replayCtrl;
  const g=rc.activeGrove||app.groveAsm.activeIndex;
  const asOfDay=rc.effectiveAsOfDay;
  const filterToken=rc.effectiveFilter;
  const snap=g?g.getSnapshotAt(asOfDay,filterToken):null;
  const carryMs=!rc.isReplay&&app._liveCarryMs!==null?app._liveCarryMs:(snap?snap.carryMs:(app.groveAsm.latestMeta?.carryMs||0));
  const pendingMidnight=!!snap?.pendingMidnight;
  p.groveView.setFlags({
    growthStages:app.features.growthStages!==false,
    growthAnim:app.features.growthAnim!==false,
    projectMarkers:app.features.projectMarkers!==false
  });
  p.groveView.setState({
    groveIndex:g,
    rangeStart:app.journey?.start()||null,
    asOfDay,
    filterToken,
    carryMs,
    pendingMidnight,
    rapidScrub:rc.isRapidScrubbing,
    defer:!!opts.defer,
    immediate:!!opts.immediate
  });
  p.markDirty();
}

function syncGrovePanelUI(extra={}){
  const rc=app.replayCtrl;
  if(!rc||!app.grovePanel)return;
  const st=rc.getState();
  const g=rc.activeGrove;
  const activeDays=rc.getActiveNavigationDays({respectFilter:false});
  const filter=st.projectFilter;
  const clusters=g&&filter!==null?app.journey.clusters():[];
  const snap=st.snapshot;
  const tokens=g?.tokens||[];
  const hasUnknownBucket=tokens.includes(TOKEN_UNKNOWN);
  const hasUncatBucket=tokens.includes(TOKEN_UNCLASSIFIED);

  let summary=null;
  if(snap){
    const flt=snap.filtered;
    summary={
      visibleTrees:snap.totalTrees,
      participatedTrees:flt?flt.treeCount:snap.totalTrees,
      coCultivatedTrees:flt?flt.coCultivatedCount:snap.coCultivatedTrees,
      workMs:flt?flt.workMs:snap.totalWorkMs,
      dayWorkMs:flt?flt.dayWorkMs:snap.dayWorkOnDateMs,
      dayTreeCount:flt?flt.dayTreesOnDate:snap.dayTreesOnDate,
      carryMs:snap.carryMs,
      hasIncomplete:!!flt?.hasIncomplete
    };
  }

  app.journey?.limitSummary(summary);
  const btn=$('openReplay');
  if(btn){
    btn.hidden=app.features.replayUi===false||app.preview||!!app.coach?.active;
    btn.setAttribute('aria-pressed',String(rc.isReplay));
  }

  app.grovePanel.sync({
    mode:st.mode,
    canFilter:st.canFilter,
    canReplay:app.groveAsm.latestMeta?app.groveAsm.latestMeta.canReplay:true,
    sample:!!(st.sample||app.groveAsm.latestMeta?.sample),
    projectRev:g?.projectRev??app.groveAsm.latestMeta?.projectRev??0,
    selectedToken:filter===null?'all':filter,
    activeDays,
    asOfDay:st.asOfDay||'',
    today:st.today||app.source?.today||'',
    playing:st.playing,
    skipNotice:extra.skipNotice!==undefined?extra.skipNotice:(st.playing?app.grovePanel.skipNotice:''),
    pendingUpdate:st.liveUpdatePending,
    hasUnknownBucket,
    hasUncatBucket,
    segmentIndex:rc.activeClusterIndex,
    segmentCount:clusters.length,
    summary
  });
  app.journey?.sync();
}

function applyPendingFocus(index){
  const pf=app._pendingFocus, rc=app.replayCtrl, p=app.park;
  if(!pf||!rc?.isReplay||!p||!index||index.revision!==pf.revision||index.projectRev!==pf.projectRev)return;
  app._pendingFocus=null;
  if(rc.activeGrove!==index)rc.refreshSnapshot({atlas:app.source,grove:index});
  rc.setProjectFilter(pf.token);
  if(pf.asOfDay)rc.setDate(pf.asOfDay,{source:'focus'});
  const opts={trackFn:track,soft:p.soft};
  // 月历指定了某一天时精确定位那一天，包括只有工时、没种树的日子。
  const target=pf.asOfDay||pf.token===null
    ?rc.resolveDayFocus(rc.effectiveAsOfDay,p.map,p.camera?.position,opts)
    :rc.stepProjectCluster(-1,p.map,p.camera?.position,opts);
  if(target.moved)focusReplayTarget(target);
}
function focusReplayTarget(focusRes){
  const p=app.park;
  if(!p||!focusRes||!focusRes.moved)return;
  p.setReplayCamera(focusRes.x,focusRes.z,focusRes.yaw,focusRes.pitch,{treeId:focusRes.targetTreeId,fadeTransition:!!focusRes.fadeTransition});
  app.journey?.reset();
  app.journey?.sync();
}

app.replayCtrl=new ReplayController({
  now:()=>performance.now(),
  onNotice:status,
  onChange:ev=>{
    if(!app.park)return;
    if(ev.kind==='date'||ev.kind==='filter'||ev.kind==='refresh'||ev.kind==='revoke'){
      // 进入回看后宿主会异步补交同一林地的项目明细，保留已选的本轮与查看机位。
      if(ev.kind!=='refresh'&&ev.extra?.source!=='compare')app.journey?.reset();
      syncGroveScene({immediate:ev.kind!=='date'||ev.extra?.source!=='play'});
      syncGrovePanelUI({skipNotice:ev.extra?.gapNotice||''});
      updateHUD();
    }else if(ev.kind==='play-start'||ev.kind==='play-pause'||ev.kind==='play-stop'||ev.kind==='live-update-pending'){
      syncGrovePanelUI();
    }
  }
});

app.grovePanel=new GrovePanel({
  onRequestLabels:()=>requestGroveLabels(),
  onSelectProject:tok=>{
    const val=tok==='all'?null:tok;
    app.replayCtrl.setProjectFilter(val);
    syncGroveScene({immediate:true});
    syncGrovePanelUI({skipNotice:''});
    updateHUD();
  },
  onStepSegment:delta=>{
    const p=app.park;if(!p)return;
    const res=app.replayCtrl.stepProjectCluster(delta,p.map,p.camera?.position,{trackFn:track,soft:p.soft,rangeStart:app.journey.start()});
    if(res.moved)focusReplayTarget(res);
    syncGrovePanelUI();
  },
  onRefresh:()=>{
    if(!app.replayCtrl.isReplay)return;
    app.journey.reset();
    if(app._pendingAtlasRebuild&&app.source&&app.park){
      app._pendingAtlasRebuild=false;
      app.park.cancelWarp();
      app.park.replayTreeId=null;
      app.park.setAtlas(app.source);
      worldMap.setup(app.source);
      app.groveAsm.setAtlasContext(app.source.revision,app.source.total);
    }
    const meta=app.groveAsm.latestMeta;
    const cur=app.replayCtrl.activeGrove;
    if(meta?.canFilter&&!meta.sample){
      requestSnapshotUpdate();
      if(meta.canFilter)requestGroveLabels();
    }else{
      app.replayCtrl.refreshSnapshot({atlas:app.source,grove:app.groveAsm.activeIndex||cur});
      syncGroveScene({immediate:true});
      syncGrovePanelUI({skipNotice:''});
    }
  },
  onExit:()=>app.exitReplay(),
  onStepDay:delta=>{
    app.replayCtrl.stopPlayback('step');
    const res=app.replayCtrl.stepActiveDay(delta,{source:'step',emitGapNotice:true});
    syncGrovePanelUI({skipNotice:res?.gapNotice||''});
  },
  onJumpMonths:months=>{
    app.replayCtrl.stopPlayback('jump');
    app.replayCtrl.jumpMonths(months);
    syncGrovePanelUI({skipNotice:''});
  },
  onJumpDays:deltaDays=>{
    app.replayCtrl.stopPlayback('jump');
    app.replayCtrl.jumpDays(deltaDays);
    syncGrovePanelUI({skipNotice:''});
  },
  onScrubDay:ymd=>{
    app.replayCtrl.stopPlayback('scrub');
    app.replayCtrl.requestScrub(ymd);
  },
  onPickDate:ymd=>{
    app.replayCtrl.stopPlayback('pick');
    app.replayCtrl.setDate(ymd,{source:'pick',allowBeforeMin:true});
    syncGrovePanelUI({skipNotice:''});
  },
  onTogglePlay:()=>{
    if(app.replayCtrl.playing)app.replayCtrl.stopPlayback('manual');
    else app.replayCtrl.startPlayback({skipEmpty:true});
    syncGrovePanelUI();
  },
  onJumpToday:()=>{
    app.replayCtrl.goToToday();
    syncGrovePanelUI({skipNotice:''});
  },
  onLookAtDay:()=>{
    const p=app.park;if(!p)return;
    const res=app.replayCtrl.resolveDayFocus(app.replayCtrl.effectiveAsOfDay,p.map,p.camera?.position,{trackFn:track,soft:p.soft});
    if(res.moved)focusReplayTarget(res);
  },
  onRequestTreeNote:(treeIndex,token)=>requestGroveNote(treeIndex,token),
  onOpenTreeTask:(treeIndex,token)=>requestGroveTask(treeIndex,token)
});

app.journey=new TreeJourney(app,{send:sendRaw,status,refresh:()=>{
  syncGroveScene({immediate:true});syncGrovePanelUI();updateHUD();
}});
app.modeHub=new ModeHub({
  onReleaseInputs:()=>{cancelSprint();app.park?.keys.clear();dragging=null;},
  onAudioDuck:duck=>{
    audio.setDuck(duck);
    app.ecology?.setAudioGate?.({
      coachActive:app.modeHub?.surface===TOP_SURFACES.COACH,
      audioDuck:duck
    });
  },
  onBreakEnd:()=>{
    app.home?.stopCamera?.();
    app.academy?.forceExitToBreakEnd?.('break-end');
    app.leisure?.forceExitToBreakEnd?.('break-end');
    audio.stopLeisureAudio?.();
    audio.setReminderActive(true);
    app.ecology?.setAudioGate?.({breakReminderActive:true});
  }
});

function syncCompanionEffects(msg){
  if(!msg)return;
  const pr=msg.prefs||msg;
  const enabledEff=pr.enabledEffective!==undefined?!!pr.enabledEffective:(pr.enabled!==false&&!pr.quietMode);
  const soundOn=pr.soundEnabled!==false;
  const quietOn=!!pr.quietMode;
  const wildMode=typeof pr.wildlifeMode==='string'?pr.wildlifeMode:'full';
  audio.setCompanionAudio({enabled:enabledEff,soundEnabled:soundOn,quietMode:quietOn,wildlifeMode:wildMode});
  app.ecology?.setWildlifeMode?.(wildMode);
  app.ecology?.setQuietMode?.(quietOn);
  app.ecology?.setSoundEnabled?.(soundOn);
  if(msg.todayDateKey&&Array.isArray(msg.observedToday)){
    app.ecology?.syncObservedToday?.(msg.todayDateKey,msg.observedToday);
  }
  app.ecology?.setSampleMode?.(!!msg.sampleMode||app.preview);
}

app.coach=new CoachController({
  send,
  onRendered:()=>{
    $('load').hidden=true;
    send('rendered');
  },
  onSwitchToWalk:()=>{
    document.body.classList.remove('coach-active');
    app.modeHub?.setSurface(TOP_SURFACES.LIVE,{reason:'coach-to-walk'});
    app.replayCtrl?.exitCoach();
    app.ecology?.setAudioGate?.({coachActive:false});
    audio.hush(blocked);
    if(gpuLost){fail('WebGL context unavailable');return;}
    if(app.park){schedule();updateHUD();}
  },
  onReturnPlain:()=>{
    document.body.classList.remove('coach-active');
    app.modeHub?.setSurface(TOP_SURFACES.LIVE,{reason:'coach-to-plain'});
    app.replayCtrl?.exitCoach();
    app.ecology?.setAudioGate?.({coachActive:false});
  }
});

function syncFlightModeUI(mode){
  const bar=$('flightModeBar');
  if(!bar)return;
  const cur=mode||app.park?.getFlightMode?.()||'free';
  for(const btn of bar.querySelectorAll('[data-flight-mode]')){
    btn.setAttribute('aria-pressed',String(btn.dataset.flightMode===cur));
  }
}
function syncEmoteUI(activeId){
  const bar=$('emoteBar');
  if(!bar)return;
  const cur=activeId!==undefined?activeId:(app.park?.getEmoteState?.()?.id||null);
  for(const btn of bar.querySelectorAll('[data-emote]')){
    btn.setAttribute('aria-pressed',String(!!cur&&btn.dataset.emote===cur));
  }
}
function syncCinematicUI(info){
  const banner=$('cinematicBanner');
  if(!banner)return;
  const st=info||app.park?.getCinematicState?.()||{active:false};
  const on=!!st.active;
  banner.hidden=!on;
  document.body.classList.toggle('cinematic-active',on);
  for(const id of ['modes','quickBreak','satchel','emoteBar','skyBar','flightModeBar']){
    const el=$(id);
    if(el)el.inert=on;
  }
  if(on&&$('cinematicLabel')){
    $('cinematicLabel').textContent='自动运镜 · '+(st.label||'山谷巡礼');
  }
}
// 宽屏直达木屋和书院。只移动原按钮，让键盘顺序与视觉顺序一致。
const roomForPlaces=matchMedia('(min-width: 934px)');
const roomForTools=matchMedia('(min-width: 1430px)');
const pocketTools=matchMedia('(max-width: 810px)');
function setMoreTools(open,restore=false){
  const button=$('moreTools'),bar=$('topTools');
  if(bar.classList.contains('more-open')===open)return;
  if(open){
    app.park?.keys.clear();
    dragging=null;
  }
  bar.classList.toggle('more-open',open);
  button.setAttribute('aria-expanded',String(open));
  if(restore&&!button.hidden)button.focus({preventScroll:true});
}
function arrangeTools(){
  const fold=app.hudStyle!=='full'||!roomForTools.matches;
  const tray=$('moreToolsTray'),bar=$('topTools'),active=document.activeElement;
  const inline=fold&&roomForPlaces.matches;
  const target=inline?bar:tray;
  const anchor=inline?$('satchelTop'):tray.querySelector('[data-open="traveler"]');
  if($('goAcademy').parentNode!==target){
    for(const id of ['goCabin','goAcademy'])target.insertBefore($(id),anchor);
  }
  document.body.classList.toggle('hud-calm',fold);
  // 较小窗口同样保留明信片、拍照与净景入口。
  const pocket=pocketTools.matches;
  const host=pocket?tray:$('hud');
  if($('photo').parentNode!==host){
    for(const [id,label] of [['postcard','明信片'],['photo','留影'],['clean','净景']]){
      const action=$(id);
      if(pocket){
        const caption=document.createElement('span');
        caption.textContent=label;
        action.append(caption);
      }else action.querySelector('span')?.remove();
      action.classList.toggle('corner',!pocket);
      action.classList.toggle('glass',!pocket);
      host.append(action);
    }
  }
  $('moreTools').hidden=!fold;
  if(!fold)setMoreTools(false);
  if(active===document.body)return;
  if(fold&&!bar.classList.contains('more-open')&&tray.contains(active))$('moreTools').focus({preventScroll:true});
  else if(active===$('goAcademy')||active===$('goCabin'))active.focus({preventScroll:true});
}
roomForPlaces.addEventListener('change',arrangeTools);
// 穿过多个断点时只在实际发生变化的布局上重排。
pocketTools.addEventListener('change',arrangeTools);
roomForTools.addEventListener('change',arrangeTools);
let arrangedStyle=null;
function syncSatchel(){
  const p=app.park;if(!p)return;
  const pr=p.props,flying=!!p.flight.active;
  const canShow=!p.indoor&&!p.seated&&p.mode!=='sit'&&!p.telescopeMode&&!app.replayCtrl?.isReplay&&!app.leisure?.activeMode;
  const activeProp=!!(pr?.lanternOn||pr?.compass||p.spyglassMode||pr?.ocarinaOn||pr?.picnic);
  const showBar=canShow&&(app.hudStyle==='full'||app.satchelOpen||flying&&activeProp);
  const ocarinaShowing=!!(pr?.ocarinaOn&&!p.indoor&&!flying);
  const emoteState=p.getEmoteState?.();
  const showEmotes=canShow&&!flying&&!p.flight?.cinematic?.active&&!ocarinaShowing&&(app.emoteBarOpen||!!emoteState?.active);
  $('propLantern')?.setAttribute('aria-pressed',String(!!pr?.lanternOn));
  $('propCompass')?.setAttribute('aria-pressed',String(!!pr?.compass));
  $('propSpyglass')?.setAttribute('aria-pressed',String(!!p.spyglassMode));
  $('propOcarina')?.setAttribute('aria-pressed',String(!!pr?.ocarinaOn));
  $('propPicnic')?.setAttribute('aria-pressed',String(!!pr?.picnic));
  if($('propOcarina'))$('propOcarina').hidden=flying;
  if($('propPicnic'))$('propPicnic').hidden=flying;
  if($('ocarinaBar'))$('ocarinaBar').hidden=!ocarinaShowing;
  if($('satchel'))$('satchel').hidden=!showBar;
  if($('emoteBar'))$('emoteBar').hidden=!showEmotes;
  syncEmoteUI(emoteState?.active?emoteState.id:null);
  if($('emoteToggle')){
    $('emoteToggle').hidden=!canShow||flying;
    const expanded=!!(app.emoteBarOpen||emoteState?.active);
    $('emoteToggle').setAttribute('aria-expanded',String(expanded));
    $('emoteToggle').setAttribute('aria-pressed',String(expanded));
  }
  if($('satchelToggle')){
    $('satchelToggle').hidden=app.hudStyle==='full'||!canShow||flying;
    $('satchelToggle').setAttribute('aria-pressed',String(app.satchelOpen));
  }
  if($('satchelTop')){
    $('satchelTop').hidden=app.hudStyle==='full'||!canShow||!flying;
    $('satchelTop').setAttribute('aria-pressed',String(app.satchelOpen));
  }
  if(arrangedStyle!==app.hudStyle){arrangedStyle=app.hudStyle;arrangeTools();}
}

function atlas(data){
  if(app.coach?.active){
    app.coach.deactivate();
    document.body.classList.remove('coach-active');
    app.modeHub?.setSurface(TOP_SURFACES.LIVE,{reason:'atlas-from-coach'});
    app.replayCtrl?.exitCoach();
    audio.hush(blocked);
  }
  const init=!app.park;
  if(app.source?.revision!==data.revision)app.journey.clear();
  app.source=data;
  $('goFuture').hidden=$('mapFuture').hidden=!data.futureHost;
  app._liveCarryMs=null;
  app._groveStatsDirty=false;
  if(data.featureFlags){
    Object.assign(app.features,normalizeFeatureFlags(data.featureFlags));
  }
  app.groveAsm.setAtlasContext(data.revision,data.total);
  if(init){
    app.park=new Forest(canvas,{
      garden:(rev,page,request,version)=>send('future','coast',rev,page,request,version),
      replayFocused:()=>app.journey.sync(),
      mode:modeChanged,room:roomChanged,flight:flightChanged,notice:status,look:()=>app.saveLook(),
      flightMode:mode=>{
        syncFlightModeUI(mode);
        if(!app.preview&&MANUAL_FLIGHT_MODES.has(mode)){
          if(app.source)app.source.flightMode=mode;
          send('flightmode',mode);
        }
        if(app.park)updateHUD();
      },
      emote:id=>{
        syncEmoteUI(id);
        syncSatchel();
      },
      cinematic:info=>{
        syncCinematicUI(info);
        if(app.park)updateHUD();
      },
      moved:()=>{if(app.park)updateHUD();},
      sfx:(k,i)=>audio.playChime(k,i),
      step:s=>audio.playStep(s),
      propsChanged:()=>{syncSatchel();updateHUD();},
      keepsake:id=>{
        if(app.source&&!app.preview){
          app.source.keepsakes=[...new Set([...(app.source.keepsakes||[]),id])];
          send('keepsake',id);
        }
      },
      place:id=>{
        if(app.source&&!app.preview){
          app.source.places=[...new Set([...(app.source.places||[]),id])];
          send('place',id);
        }
      },
      waypointSet:(slot,x10,z10,sky,anchor='',reqId='')=>{
        if(app.source&&!app.preview){
          const prefix=slot+',';
          const list=(app.source.waypoints||[]).filter(w=>!w.startsWith(prefix));
          const entry=slot+','+x10+','+z10+','+sky+(anchor?','+anchor:'');
          list.push(entry);
          app.source.waypoints=list;
          if(reqId)send('wp','set',slot,x10,z10,sky,anchor||'','r:'+reqId);
          else if(anchor)send('wp','set',slot,x10,z10,sky,anchor);
          else send('wp','set',slot,x10,z10,sky);
        }
      },
      waypointDel:(slot,reqId='')=>{
        if(app.source&&!app.preview){
          if(reqId)send('wp','del',slot,'r:'+reqId);
          else send('wp','del',slot);
        }
      },
      trail:id=>{
        if(app.source&&!app.preview){app.source.trailStyle=id;send('trail',id);}
      },
      skip:n=>{
        if(app.source&&!app.preview&&n>(app.source.bestSkips||0)){app.source.bestSkips=n;send('skip',n);}
      }
    });
    app.park.worldMap=worldMap;
    app.park.modeHub=app.modeHub;
    app.home=app.park.cabinHome=new CabinHome(app.park,{
      modeHub:app.modeHub,
      sendRaw:bridge?sendRaw:null,
      onNotice:status,
      onStudyOpen:tab=>app.study?.open(tab)
    });
    app.study=app.park.study=new StudyDesk(app.park,app.home,{
      onFuture:()=>visitFuture('desk'),
      app,
      modeHub:app.modeHub,
      sendRaw:bridge?sendRaw:null,
      onNotice:status,
      getGroveIndex:()=>app.replayCtrl?.activeGrove||app.groveAsm.activeIndex,
      getAtlas:()=>app.park?.atlas||app.source,
      onRequestLabels:()=>requestGroveLabels()
    });
    window.__setHomeState=payload=>{if(payload)dispatchExtension({...payload,kind:'home-state'});};
    if(app._savedHomeState&&!app.preview){
      app.home.handleState(app._savedHomeState);
      app.study.handleState(app._savedHomeState);
    }
    app.companion=app.park.companion=new CompanionController(app.park,{
      modeHub:app.modeHub,
      sendRaw:bridge?sendRaw:null,
      onNotice:status,
      onAudio:(cue,opts)=>audio.playAnimalCue(cue,opts),
      onPrefsChange:pr=>{
        if(!pr)return;
        audio.setCompanionAudio({
          enabled:pr.enabledEffective!==undefined?!!pr.enabledEffective:(pr.enabled!==false&&!pr.quietMode),
          soundEnabled:pr.soundEnabled!==false,
          quietMode:!!pr.quietMode,
          wildlifeMode:typeof pr.wildlifeMode==='string'?pr.wildlifeMode:'full'
        });
        app.ecology?.setQuietMode?.(!!pr.quietMode);
        app.ecology?.setSoundEnabled?.(pr.soundEnabled!==false);
      },
      onWildlifeModeChange:m=>{
        audio.setWildlifeAudioMode(m);
        app.ecology?.setWildlifeMode?.(m);
      }
    });
    app.ecology=app.park.ecology=new EcologyController(app.park,{
      seed:20261231,
      wildlifeMode:app.companion.prefs?.wildlifeMode||'full',
      onVocalize:cue=>audio.playAnimalCue(cue.kind,cue),
      onFirstObservation:obs=>app.companion?.recordObservation?.(obs)
    });
    window.__companion=app.companion;
    window.__ecology=app.ecology;
    window.__audio=audio;
    window.__setCompanionState=payload=>{if(payload)dispatchExtension({...payload,kind:'companion-state'});};
    if(app._savedCompanionState&&!app.preview){
      app.companion.handleState(app._savedCompanionState);
      syncCompanionEffects(app._savedCompanionState);
    }
    app.shanshui=app.park.shanshui;
    window.__shanshui=app.shanshui;
    app.academy=app.park.academy=new AcademyReader(app.park,{
      shanshui:app.shanshui,
      modeHub:app.modeHub,
      sendRaw:bridge?sendRaw:null,
      onNotice:status,
      onReturnCabin:()=>app.park?.teleportToHub?.('hut')
    });
    window.__academy=app.academy;
    window.__setReadingState=payload=>{if(payload)dispatchExtension({...payload,kind:'reading-state'});};
    if(app._savedReadingState&&!app.preview){
      app.academy.handleState(app._savedReadingState);
    }
    const leisureSubCbs={
      onNotice:status,
      onAudio:(k,o)=>audio.playLeisureCue?.(k,o),
      onFieldGuide:e=>app.leisure?.recordFieldGuide?.(e),
      onSafeSpot:s=>app.leisure?.recordSafeSpot?.(s)
    };
    app.watercraft=app.park.watercraft=new WatercraftController(app.park,leisureSubCbs);
    app.angling=app.park.angling=new AnglingController(app.park,leisureSubCbs);
    app.cycling=app.park.cycling=new CyclingController(app.park,{
      modeHub:app.modeHub,
      ...leisureSubCbs
    });
    app.leisure=app.park.leisure=new LeisureController(app.park,{
      modeHub:app.modeHub,
      watercraft:app.watercraft,
      angling:app.angling,
      cycling:app.cycling,
      sendRaw:bridge?sendRaw:null,
      onNotice:status,
      onAudio:(k,o)=>audio.playLeisureCue?.(k,o),
      onAudioConfig:cfg=>audio.setLeisureAudio?.(cfg),
      onStopAudio:()=>audio.stopLeisureAudio?.(),
      onExitReplay:()=>app.exitReplay?.({restoreFocus:false}),
      onClosePanels:()=>{panels.close();worldMap.close();},
      onPrefsChange:pr=>{
        if(!pr)return;
        app.leisureEnabled=pr.enabled!==false;
      }
    });
    window.__watercraft=app.watercraft;
    window.__angling=app.angling;
    window.__cycling=app.cycling;
    window.__leisure=app.leisure;
    window.__setLeisureState=payload=>{if(payload)dispatchExtension({...payload,kind:'leisure-state'});};
    if(app._savedLeisureState&&!app.preview){
      app.leisure.handleState(app._savedLeisureState);
    }
    app.preset=data.preset||0;
    app.mixes=soundscapes.map((s,i)=>[...(data.mixes?.[i]||s.levels)]);app.mix();
    audio.volume=data.level;
    if(data.sound){
      icon($('soundIcon'),'sound');
      audio.switch(true,data.level).then(ok=>{
        if(isDone)return;
        if(!ok){icon($('soundIcon'),'mute');status('环境音暂时无法载入，请稍后在「环境音」中重试');}
        send(ok?'sound-loaded':'sound-unavailable');
      });
    }
  }
  const p=app.park;
  const parsedFav=parseFavoriteSpot(data.favoriteSpot);
  const nextFav=parsedFav?parsedFav.normalized:null;
  app._confirmedFavoriteSpot=nextFav;
  app._pendingFav=null;
  app._bgPendingFav=null;
  app._confirmedTravelerStyle=data.travelerStyle||null;
  app._pendingStyle=null;
  app._bgPendingStyle=null;
  if(!app.preview){
    app.favoriteSpot=nextFav;
    if(app.replayCtrl?.isReplay){
      app._pendingAtlasRebuild=true;
      app.replayCtrl.setLiveData(data,null);
      syncGrovePanelUI();
    }else{
      if(panels.open){panels.close();status('林地有了变化，已更新树牌');}
      p.setAtlas(data);
      if(init&&typeof data.flightMode==='string'&&MANUAL_FLIGHT_MODES.has(data.flightMode)){
        p.flight?.modeCtrl?.setMode?.(data.flightMode);
        syncFlightModeUI(p.getFlightMode?.());
      }
      worldMap.setup(data);
      const curIdx=app.groveAsm.activeIndex&&app.groveAsm.activeIndex.revision===data.revision?app.groveAsm.activeIndex:null;
      app.replayCtrl.setLiveData(data,curIdx||createAtlasOnlyGroveIndex(data));
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
    }
  }else{
    app._savedFavoriteSpot=nextFav;
    app._savedTravelerStyle=data.travelerStyle||null;
  }
  if(init){
    canvas.focus({preventScroll:true});
    clearTimeout(guideTimer);guideTimer=setTimeout(()=>$('guide').hidden=true,8500);
    if(data.mode==='flight')$('guide').textContent='沿林径巡航中　·　WASD 自由飞行　·　F 降落';
    else if(data.mode==='sit')$('guide').textContent='拖动看四周　·　按 W 起身行走';
    else if(data.mode==='auto')$('guide').textContent='沿林径慢慢走　·　拖动看四周或按 W 自由行走';
    else if(!data.total)$('guide').textContent='WASD 移动　·　Shift 奔跑　·　M 绘卷　·　F 起飞';
    else $('guide').textContent='WASD 移动　·　Shift 奔跑　·　拖动转向　·　F 起飞　·　V 切视角';
  }
  syncSatchel();
  updateHUD();schedule();
}
function clock(info){
  future.clock(info);
  sages.clock(info);
  if(portal.open){
    if(info.expired||app.inBreak&&!info.rest)portal.leave();
    else if(portal.time){portal.time.hidden=!info.rest;portal.time.textContent=info.time||'';}
  }
  app.park?.regions?.onRestClock?.(info);
  app.companion?.receiveClock?.(info);
  app.restLeft=info.rest&&Number.isFinite(info.remainingMs)?info.remainingMs:Infinity;
  if(app.inReplay&&app.restLeft<=10000)app.journey?.memorial?.sync();
  if(app.journey.fly)app.journey.fly.disabled=app.restLeft<=10000||app.replayCtrl.liveUpdatePending||app._pendingAtlasRebuild;
  const rest=!!info.rest;
  const changed=app.inBreak!==rest;
  app.inBreak=rest;
  if(changed)app.journey.sync();
  if(!rest||info.expired)endWindowRest(false);
  $('timer').hidden=!info.time;$('state').textContent=info.timer||'';
  $('clock').textContent=info.time||'';
  document.body.classList.toggle('long-rest',!!(rest&&info.timer&&info.timer.includes('长休息')));
  $('pause').hidden=$('extend').hidden=$('plain').hidden=!rest;
  syncQuickBreak();
  if(rest){
    const label=info.paused?'继续休息':'暂停休息';
    if($('pause').title!==label){
      $('pause').title=label;$('pause').setAttribute('aria-label',label);
      icon($('pause').firstElementChild,info.paused?'play':'pause');
    }
  }
  if(app.source)app.source.today=info.today||app.source.today;
  if(info.today&&app.park&&!app.preview)app.park.delight?.checkDayRollover(info.today);
  const ending=!!(rest&&!info.paused&&((Number.isFinite(info.remainingMs)&&info.remainingMs<=10000)||(typeof info.time==='string'&&/^00:0[0-9]$/.test(info.time.trim()))));
  document.body.classList.toggle('rest-ending',ending);
  if(ending&&app.replayCtrl?.isReplay)app.replayCtrl.onRestEndingSoon();
  if(info.expired){
    app.park?.stopCinematic?.('expired');app.park?.stopWeekTour?.();
    setMoreTools(false);
    panels.close();worldMap.close();
    audio.setReminderActive(true);
    app.ecology?.setAudioGate?.({breakReminderActive:true});
    app.modeHub?.forceExitToBreakEnd('break-end');
    if(app.replayCtrl?.isReplay)app.exitReplay({restoreFocus:false});
  }else if(rest){
    audio.setReminderActive(false);
    app.ecology?.setAudioGate?.({breakReminderActive:false});
  }
  app.progress=info.progress;
  if(Number.isFinite(info.progress)&&info.progress>=0&&info.progress<=1){
    const ms=Math.round(info.progress*1500000);
    if(ms!==app._liveCarryMs){
      app._liveCarryMs=ms;
      if(!app.preview&&!app.inReplay)app.park?.groveView?.setCarryProgress(ms,false);
    }
  }
}
let windowRest=false,fromOutdoors=false;
function endWindowRest(restore=true){
  if(!windowRest)return;
  windowRest=false;
  $('hud').classList.remove('windowRest','quiet');
  $('endWindowRest').hidden=true;
  if(!restore)return;
  const p=app.park;
  if(fromOutdoors&&p?.room==='hut')p.leave(true);
  else if(p?.seated)p.stand();
  canvas.focus({preventScroll:true});
  revealControls();updateHUD();
}
function watchFromWindow(){
  const p=app.park;
  if(!p||!app.inBreak||app.preview||app.inReplay||app.coach?.active||document.body.classList.contains('rest-ending'))return;
  fromOutdoors=!p.indoor;
  setMoreTools(false);
  app.modeHub.closeAllLayers('window-rest');
  p.stopCinematic?.('window-rest');p.cancelWarp();p.stopWeekTour();
  app.satchelOpen=app.emoteBarOpen=false;
  if(!p.indoor)p.enter('hut',true);
  p.seat('window');
  if(!p.seated)return;
  windowRest=true;
  $('hud').classList.add('windowRest');
  $('endWindowRest').hidden=false;
  $('guide').hidden=true;
  $('notice').hidden=true;
  revealControls();
}
$('endWindowRest').onclick=()=>endWindowRest();
function syncQuickBreak(){
  $('todayCards').hidden=!(app.inBreak&&app.source?.treeEdit&&!app.preview&&!app.inReplay);
  const bar=$('quickBreak');
  if(!bar)return;
  bar.hidden=!app.inBreak||app.preview||!app.park||!!app.replayCtrl?.isReplay;
  const favBtn=bar.querySelector('[data-quick="fav"]');
  if(favBtn)favBtn.disabled=!app.favoriteSpot;
}
function updateHUD(){
  const p=app.park;
  syncSprint(p);
  const lightKey=String(p.light),seasonKey=String(p.season),weatherKey=String(p.weatherChoice||0);
  if(document.body.dataset.light!==lightKey)document.body.dataset.light=lightKey;
  if(document.body.dataset.season!==seasonKey)document.body.dataset.season=seasonKey;
  if(document.body.dataset.weather!==weatherKey)document.body.dataset.weather=weatherKey;
  document.body.classList.toggle('telescope',!!p.telescopeMode);
  document.body.classList.toggle('soft',!!p.soft);
  document.body.classList.toggle('spyglass',!!p.spyglassMode);
  if(windowRest&&(!p.seated||!p.indoor||app.inReplay||app.preview||app.coach?.active))endWindowRest(false);
  syncSatchel();
  syncQuickBreak();
  syncCinematicUI();
  syncFlightModeUI();
  worldMap.renderMinimap();
  const d=p.nearestDay();flightHUD(p);
  const cine=p.getCinematicState?.();
  const sanc=!p.indoor?p.sanctuaries?.placeAt(p.x,p.y,p.z):null;
  const reg=!p.indoor?p.getRegionAt?.(p.x,p.z,(p.flight?.active||p.skyPlace)?p.y:0):null;
  const inOpenRegion=!!(reg&&reg.id!=='valley'&&(Math.abs(p.x)>36||p.z>10||p.z<-128||p.y>=22));
  // 坐下静看时用 quiet，普通无操作时用柔和 idle-fade；键盘聚焦、打开面板/抽屉/行囊/动作/陶笛、拖动镜头或选择风铃时暂停淡出。
  const trayOpen=!!($('topTools')?.classList.contains('more-open')||app.satchelOpen||app.emoteBarOpen||p.props?.ocarinaOn||app.home?.decorateOpen||app.study?.cardOpen||app.companion?.panelOpen||app.companion?.walkState||app.academy?.panelOpen||app.leisure?.drawerOpen||app.leisure?.activeMode);
  const canFade=!windowRest&&!panels.open&&!worldMap.open&&!app.preview&&!app.replayCtrl?.isReplay&&!$('hud').hidden&&!dragging&&!worldMap.pendingReplace&&!cine?.active&&!trayOpen&&
    !document.querySelector('#hud :focus-visible,#timer:hover,#hud button:hover');
  const idleMs=performance.now()-lastInput;
  $('hud').classList.toggle('quiet',!!p.seated&&canFade&&idleMs>7800);
  $('hud').classList.toggle('idle-fade',!p.seated&&!p.keys.size&&!p.flight.active&&!p.weekTour&&canFade&&idleMs>14000);
  const focusTree=app.inReplay&&p.replayInspect?p.map.trees.get(p.replayTreeId):null;
  const focused=focusTree&&focusTree.day<=app.replayCtrl.effectiveAsOfDay?focusTree:null;
  const acSurf=!p.indoor&&!p.flight.active&&!p.skyPlace?sampleAcademySurface(p.x,p.z,p.total,_hudAcSurf):null;
  const acName=acSurf?.hit?((acSurf.surface==='academy'||(p.x>=100.8&&p.z<=-84.0))?'临水书院':acSurf.surface==='pavilion'?'竹径水榭':'竹径石阶'):null;
  const leisureMode=app.leisure?.activeMode||null;
  const here=p.garden.here;
  const location=app.inReplay?(p.replayMemorial?L('项目纪念林','Project grove'):focused?dateText(focused.day)+'种下的树':'时光回看'):cine?.active?(cine.label||'山谷巡礼'):
    here?(p.flight.active?'未来林地上空':p.z<29.2?'愿景山':p.z<44.6&&p.x>163?'时光回廊':p.x<156?'渡海栈桥':'未来林地'):
    leisureMode==='boat'?'樱湾泛舟':leisureMode==='fish'?'樱湾观鱼台':leisureMode==='bike'?'林间骑行':
    p.weekTour?dateText(p.weekTour.activeDay.day)+'的林地':
    p.flight.active?(sanc?.sky?sanc.name+'上空':(reg&&reg.id!=='valley'&&reg.id!=='clouds')?reg.name+'上空':d?dateText(d.day)+'的林地':'飞越林海'):p.room?(p.room==='hut'?'林间木屋':'个人图书馆'):
    acName?acName:
    sanc?sanc.name:
    Math.abs(p.x+12)<6.6&&Math.abs(p.z+28)<7?'木屋门前':
    p.total>=365&&p.x<-8&&Math.abs(p.z+55)<5?'湖畔观景台':
    p.total>=50&&Math.abs(p.z+21)<5?'溪流木桥':
    inOpenRegion?reg.name:
    !d||p.z> -2.8?'林地入口':dateText(d.day)+'的林地';
  const detail=app.inReplay?(focused?'#'+(focused.id+1)+' · '+(p.atlas.names?.[focused.species]||'工作树'):'截至 '+dateText(app.replayCtrl.effectiveAsOfDay)):
    cine?.active?(cine.caption||'静赏林间风貌'):
    here?(p.flight.active?'F 降落 · J 路线':'E 互动 · J 路线'):
    leisureMode==='boat'?'WASD 轻划 · 拖动环视':
    leisureMode==='fish'?'拖动环视 · 随时收竿':
    leisureMode==='bike'?'WASD 骑行 · 空格刹车':
    p.weekTour?(p.weekTour.oblique?'斜俯视漫游 ':'林径漫游 ')+(p.weekTour.index+1)+'/'+p.weekTour.stops.length+'  ·  '+p.weekTour.activeDay.count+' 棵树（按移动键或 Esc 停止）':
    p.flight.active?(sanc?.sky?'按 F 可降落到'+sanc.name:(reg&&reg.id!=='valley'&&reg.id!=='clouds'&&reg.subtitle)?reg.subtitle:d?d.year+' 年 · '+d.count+' 棵树':'俯瞰 · '+seasons[p.season]):
    p.room?(p.seated?'按 W 或点「起身」':p.room==='hut'?'点桌上手记看日历':'点书架或桌面翻阅'):
    p.spyglassMode?'随身观景镜 · 滚轮变焦，K 留影 / Shift+K 明信片':
    p.telescopeMode?'望远镜视角 · 拖动微调，按 W 离开':
    p.onSkyIsland?'云端漫步 · 按 F 展翼飞回山谷':
    sanc?(reg&&reg.id!=='valley'?reg.name+'  ·  '+seasons[p.season]+'  ·  '+lights[p.light]:seasons[p.season]+'  ·  '+lights[p.light]):
    inOpenRegion?(reg.subtitle||(seasons[p.season]+'  ·  '+lights[p.light])):
    p.z<=-2.8&&d&&location.endsWith('的林地')?d.year+' 年  ·  '+d.count+' 棵树':
    seasons[p.season]+'  ·  '+lights[p.light];
  if($('location').textContent!==uiText(location))$('location').textContent=uiText(location);
  if($('locationInfo').textContent!==uiText(detail))$('locationInfo').textContent=uiText(detail);
  const routeEl=$('route');
  const regionTag=p.indoor?'valley':(reg?.id||'valley');
  if(routeEl&&routeEl.dataset.region!==regionTag)routeEl.dataset.region=regionTag;
  const counter=$('counter').lastElementChild;
  const replaySnap=app.replayCtrl?.isReplay?app.replayCtrl.getState().snapshot:null;
  const label=app.preview?'1,000 棵示例树':(replaySnap?('回看 · '+replaySnap.totalTrees.toLocaleString('zh-CN')+' 棵'):(p.total.toLocaleString('zh-CN')+' 棵'+
    (app.progress>=.01?'　下一棵 '+Math.floor(clamp(app.progress,0,.9999)*100)+'%':'')));
  if(counter.textContent!==uiText(label))counter.textContent=uiText(label);
  if(p.room)for(const b of document.querySelectorAll('[data-seat]')){
    const active=currentSeat(p)===b.dataset.seat;
    if(b.getAttribute('aria-pressed')!==String(active)){
      b.setAttribute('aria-pressed',String(active));
      b.querySelector('span').textContent=active?'起身':b.dataset.seat==='fire'?'炉边小憩':'窗边看景';
    }
  }
  $('reticle').hidden=p.flight.actor.root.visible;
  const action=leisureMode?null:p.pick();
  const prompt=$('interact');
  const quietUI=!$('guide').hidden||panels.open||worldMap.open||!!p.seated||$('hud').hidden||!!leisureMode;
  prompt.hidden=!action||quietUI;
  if(action&&action.title!==prompt.dataset.action){
    prompt.dataset.action=action.title;
    prompt.textContent='E　'+action.title;
  }
  const waterSite=detectWaterSite(p);
  const playBtn=$('playBtn');
  if(app.replayCtrl?.isReplay){
    playBtn.hidden=true;
  }else if(!quietUI&&action?.type==='tree'){
    playBtn.hidden=false;playBtn.dataset.kind='shake';playBtn.dataset.id=String(action.id);
    if(playBtn.textContent!=='Q　轻晃树枝')playBtn.textContent='Q　轻晃树枝';
  }else if(!quietUI&&waterSite){
    playBtn.hidden=false;playBtn.dataset.kind='skip';playBtn.dataset.site=waterSite;
    if(playBtn.textContent!=='Q　打个水漂')playBtn.textContent='Q　打个水漂';
  }else playBtn.hidden=true;

  const lanternBtn=$('lanternBtn');
  if(!app.replayCtrl?.isReplay&&!quietUI&&!p.indoor&&!p.flight.active&&p.light>=3){
    lanternBtn.hidden=false;
    const label=waterSite?'L　放一盏河灯':'L　放一盏孔明灯';
    lanternBtn.dataset.site=waterSite||'sky';
    if(lanternBtn.textContent!==label)lanternBtn.textContent=label;
  }else lanternBtn.hidden=true;
}
const pump=new ScenePump(draw,()=>!isDone&&!blocked&&!gpuLost&&!shooting&&app.park&&!app.coach?.active);
function schedule(){pump.request();}
function setBackground(value){
  if(dimmed===value)return;
  dimmed=value;
  if(value){
    cancelSprint();dragging=null;app.park?.keys.clear();app.park?.cancelFlightWork();
    portal.blur();future.walk?.keys?.clear?.();
  }
  else{pacer.reset();app.park?.governor?.onWake();app.park?.markDirty();}
  schedule();
}
function draw(t){
  if(isDone||blocked||gpuLost||app.coach?.active||shooting)return;
  // 失焦时保留最后画面。计时、语音、宿主消息和记录不依赖此绘制循环。
  // 保留首次显示、输入表单和正在装载的视图，避免挡住初次打开的进度。
  if(dimmed&&!firstFrame&&!future.build&&!app.park?.dirty&&!app.park?._warpPending)return;
  if((sprintPress||app.park?.sprintLocked)&&!sprintAllowed(app.park))cancelSprint();
  if(future.open){
    app.park?.cancelFlightWork();
    try{future.tick(t);}catch(err){future.leave();status('未来林地暂时无法绘制');console.error(err);}
    const settled=!future.drag&&!future.build&&!future.walk&&!future.tour&&!future.art?.flight&&!future.art?.dirty;
    if(!dimmed||future.build)pump.request(dimmed?160:settled&&(future.mode==='desk'||future.art?.soft)?360:0);
    return;
  }
  if(sages.open){
    app.park?.cancelFlightWork();
    try{sages.tick(t);}catch(e){sages.leave();status('问道居所暂时无法绘制，已回到原处。');console.error(e);}
    const settled=!sages.drag&&!sages.speakingAt&&!sages.art?.tween&&!sages.art?.dirty;
    if(!dimmed)pump.request(settled&&sages.art?.soft?300:0);
    return;
  }
  if(portal.open){
    app.park?.cancelFlightWork();
    try{portal.tick(t);}catch{portal.leave();status('这个异境暂时无法绘制，已回到山谷。');}
    // 二维目录不再循环申请绘制。打开场景、接收导入消息或用户操作都会重新唤醒。
    if(!dimmed&&portal.open&&portal.space)pump.request();
    return;
  }
  const p=app.park;
  try{
    if(app.replayCtrl?.isReplay){
      const rTick=app.replayCtrl.tick(t);
      if(rTick.scrubbed||rTick.stepped||rTick.stoppedAtEnd){
        syncGroveScene({immediate:!rTick.stepped});
        syncGrovePanelUI({skipNotice:rTick.gapNotice||''});
      }
    }
    // 调整木屋机位或书院镜头时仍按原节奏插值，直到过渡结束再保留静帧。
    const camHome=app.home?._camAnim,camAcademy=app.academy?._camAnim;
    const animating=camHome&&!camHome.done||camAcademy&&!camAcademy.done;
    const panelOpen=panels.open||worldMap.open||!animating&&drawerVisible(app);
    const slow=panelOpen||dimmed;
    if(ecoMode!==slow){ecoMode=slow;pacer.reset();if(!slow)p.governor?.onWake();}
    const cfg=resolveTargetFps({
      quality:p.quality,seated:!!p.seated,panelOpen,soft:p.soft,
      weekTour:!!(p.weekTour||p.flight?.cinematic?.active||app.replayCtrl?.playing),flying:!!p.flight.active,moving:p.keys.size>0||!!app.leisure?.activeMode,
      dragging:!!dragging,autoMode:p.mode==='auto'||!!p.garden.stroll||!!(p.watercraft?.autoCruise||p.cycling?.autoCruise),hidden:blocked
    });
    const passiveView=slow||audio.reminderActive||app.inReplay||!!app.leisure?.activeMode||app.preview||windowRest||!!p.weekTour;
    const gardenBoost=!slow&&p.gardenMotion.choose(p,t,cfg,passiveView,!!dragging?.drag,pacer.vSyncIntervalMs);
    const flightBoost=!slow&&p.airMotion.choose(p,t,cfg,passiveView,!!dragging?.drag,pacer.vSyncIntervalMs);
    const paced=pacer.shouldRender(t,dimmed?8:cfg.targetFps,dimmed?'background':cfg.modeKey);
    p.gardenMeter?.pacing(paced.render,paced.vSyncIntervalMs);
    if(paced.woke)p.governor?.onWake();
    if(paced.modeChanged)p.governor?.onModeChange(cfg.modeKey,cfg.passive);
    if(paced.render||panelOpen&&p.dirty){
      if(t-lastSeason>15000){
        lastSeason=t;p.sceneOptions(p.seasonChoice,p.lightChoice);
      }
      // 未聚焦时保持原机位和自动路径，返回后从当前状态继续，不追赶离开时长。
      p.tick(slow?0:paced.dtSec,{
        nowMs:t,targetIntervalMs:paced.targetIntervalMs,rawDeltaMs:paced.rawDeltaMs,gardenBoost,flightBoost,
        vSyncIntervalMs:paced.vSyncIntervalMs,passive:slow||cfg.passive,hidden:blocked||dimmed,modeKey:dimmed?'background':cfg.modeKey
      });
      if(!slow)p.queueFlightWork();else p.cancelFlightWork();
      if(t-hudTime>150||firstFrame){
        hudTime=t;updateHUD();audio.update(p);
      }
      if(firstFrame){
        firstFrame=false;$('load').hidden=true;send('rendered');
      }
    }
    if(!dimmed||p._warpPending)pump.request(dimmed?450:panelOpen&&!app.replayCtrl?.playing?320:0);
  }catch(err){if(!gpuLost)fail(err);}
}
function resetCapture(){
  clearTimeout(captureTimer);captureTimer=0;
  if(!shooting)return;
  shooting=false;document.body.classList.remove('capturing');schedule();
  if(!app.preview)app.park?.garden.hideStones(false);
  app.study?.endPhotoCapture?.();
  app.companion?.endPhotoCapture?.();
  app.academy?.endPhotoCapture?.();
  app.leisure?.endPhotoCapture?.();
}
function scheduleVisibility(){
  blocked=!!app.sleep||document.hidden;
  if(portal.open)portal.blur();
  if(blocked&&sages.open)sages.leave();
  if(blocked&&future.open)future.leave();
  audio.hush(blocked||!!app.coach?.active||portal.open||sages.open);
  app.coach?.setHidden(blocked);
  app.modeHub?.handleVisibilityChange(blocked);
  app.replayCtrl?.onVisibilityChange(blocked);
  if(app.replayCtrl?.isReplay)syncGrovePanelUI();
  if(blocked){
    cancelSprint();
    app.study?.book?.cancelCompare?.();
    app.park?.cancelFlightWork();
    resetCapture();
    audio.stopLeisureAudio?.();
    app.park?.cancelWarp();
    app.park?.props?.stopMelody?.();
    if(panels.open&&panels.currentView==='traveler')panels.close();
    app.park?.keys.clear();dragging=null;pump.stop();
  }else{
    pacer.reset();
    app.park?.governor?.onWake();
    if(app.park&&!app.preview&&!app.coach?.active)send('stats','refresh');
    schedule();
  }
}
function dispose(){
  if(isDone)return;
  isDone=true;resetCapture();pump.stop();clearTimeout(gpuTimeout);clearTimeout(tipTimer);clearTimeout(guideTimer);
  portal.dispose();
  future.dispose();
  sages.dispose();
  app.park?.cancelWarp();app.park?.stopWeekTour();
  app.leisure?.dispose?.();
  app.companion?.dispose?.();app.ecology?.dispose?.();
  app.academy?.dispose?.();
  app.study?.dispose?.();app.home?.dispose?.();app.modeHub?.dispose?.();
  app.coach?.dispose();app.grovePanel?.dispose();
  worldMap.close();panels.close();audio.dispose();app.park?.dispose();
}
function fail(err){
  if(isDone)return;
  console.error(err);
  send('fatal');dispose();
  $('load').hidden=false;
  $('load').querySelector('p').textContent='无法绘制三维林地，请返回工作森林。';
}
// 宿主是正式存档的唯一来源。预览可以收到新快照，但不能收到真实手账或昵称的界面更新。
// 撤回时记录已发出的请求号，避免在飞的回复经由示例切换把旧内容写回界面。
const revokedThrough=new Map();
function savedKey(scope){return '_saved'+scope[0].toUpperCase()+scope.slice(1)+'State';}
function dispatchExtension(data){
  const [group,op]=data.kind.split('-');
  const scope=group==='study'||group==='sandtable'?'home':group;
  const key=savedKey(scope),saved=app[key];
  const controller={home:app.home,study:app.study,sandtable:app.study,reading:app.academy,companion:app.companion,leisure:app.leisure}[group];
  const staleSession=saved&&Number.isSafeInteger(data.session)&&Number.isSafeInteger(saved.session)&&data.session!==saved.session;
  if(op==='revoke'){
    if(staleSession)return;
    revokedThrough.set(scope,app.modeHub.requestSeq);
    app[key]=null;
    if(scope==='home'){
      // 房间仍保留布置；所有来自项目、任务和日记的字段都丢弃。
      if(saved)app[key]={
        kind:'home-state',session:saved.session,rev:saved.rev,schema:saved.schema,seq:0,
        readOnly:saved.readOnly,layout:saved.layout,catalog:saved.catalog,
        photoPrivacyDefault:true,hideProjectEntry:true,studyProjects:[],milestones:[],
        canUndoMilestone:false,studyCard:{},activePreset:{}
      };
      app.study?.handleRevoke(data);
    }else controller?.handleRevoke(data);
    if(scope==='companion')app.ecology?.clearObservations?.();
    return;
  }
  if(data.seq>0&&data.seq<=revokedThrough.get(scope))return;
  if(op==='state'){
    if(!data.sampleMode){
      if(staleSession&&data.session<saved.session)return;
      app[key]=data;
    }
    if(app.preview&&!data.sampleMode)return;
    controller?.handleState(data);
    if(scope==='home')app.study?.handleState(data);
    if(scope==='companion')syncCompanionEffects(data);
    return;
  }
  if(app.preview||staleSession||(!saved&&revokedThrough.has(scope)))return;
  if(group==='sandtable'){app.study?.handleSandtable(data);return;}
  if(data.ok&&saved&&Number.isSafeInteger(data.rev)&&data.rev<saved.rev)return;
  // 只有控制器接受的回复才会成为下次从示例返回时的还原点。
  if(!controller?.handleAck(data)||!data.ok||!saved)return;
  const next={...saved,rev:data.rev??saved.rev};
  const fields={
    home:['layout'],study:['milestones','canUndoMilestone','studyCard','activePreset'],
    companion:['prefs','natureNotes','todayDateKey','observedToday'],
    reading:['prefs','dailySummary','canUndo','dueCardKeys','todayQueueCardKeys'],
    leisure:['prefs','fieldGuide','todayDateKey']
  };
  for(const field of fields[group])if(data[field]!=null)next[field]=data[field];
  if(group==='reading'&&data.updatedCard?.cardKey&&Array.isArray(saved.cards)){
    next.cards=saved.cards.map(card=>card.cardKey===data.updatedCard.cardKey?data.updatedCard:card);
  }
  if(group==='companion')syncCompanionEffects(controller.prefs);
  app[key]=next;
}
function handle(data){
  if(isDone||!data)return;
  if(data.kind==='walk-activity'){setBackground(!data.active);return;}
  if(data.kind!=='clock'&&data.kind!=='sleep'&&(!dimmed||data.kind==='atlas'||data.kind==='begin'||data.kind==='photo'))schedule();
  if(data.kind==='keepsakes'){
    if(app.park?.garden.setWeek(data)&&future.open&&future.model)future.redraw();
    return;
  }
  if(data.kind==='future-entry'){visitFuture('seeds');return;}
  if(data.kind==='island'){app.park?.garden.receive(data);return;}
  if(data.kind==='future'){
    try{future.receive(data);}catch(err){future.leave();status('未来林地暂时无法绘制');console.error(err);}
    return;
  }
  if(future.open&&(['language','atlas','coach-boot','begin','academy-jump','grove-focus','grove-revoke','home-revoke','reading-revoke'].includes(data.kind)||
    data.kind==='reminder-alert'&&data.active))future.leave();
  if(data.kind==='language'||data.kind==='atlas'&&typeof data.english==='boolean'){
    if(english()!==!!data.english){
      if(sages.open)sages.leave();
      if(portal.open)portal.leave();
      setEnglish(!!data.english);
    }
    if(data.kind==='language')return;
  }
  if(data.kind==='world'){portal.receive(data);return;}
  if(data.treeLabelsUpdated&&sages.open&&sages.page==='trees'){
    const i=sages.trail.findIndex(v=>v.index===sages.current);
    if(i>=0)sages.showTree(i);
    sages.flash(data.text);return;
  }
  if(data.kind==='sage'||data.kind==='sagevoice'){sages.receive(data);return;}
  if(sages.open&&(['atlas','coach-boot','begin','academy-jump','grove-focus','grove-revoke','home-revoke','reading-revoke'].includes(data.kind)||
    data.kind==='reminder-alert'&&data.active))sages.leave();
  if(portal.open&&(['atlas','coach-boot','begin','academy-jump','grove-focus','grove-revoke','home-revoke'].includes(data.kind)||
      data.kind==='reminder-alert'&&data.active))portal.leave();
  const p=app.park;
  if(windowRest&&['begin','coach-boot','academy-jump','grove-focus'].includes(data.kind))endWindowRest(false);
  if(['home-revoke','grove-revoke','reading-revoke','atlas','coach-boot','begin'].includes(data.kind)||data.kind==='clock'&&data.expired)app.study?.book?.revoke(data.kind);
  switch(data.kind){
    case 'atlas':atlas(data);break;
    case 'yearbook':app.study?.book?.receive(data);break;
    case 'tree-memory':app.journey.receive(data);break;
    case 'coach-boot':{
      resetCapture();
      pump.stop();
      audio.hush(true);
      panels.close();worldMap.close();
      if(app.replayCtrl?.isReplay)app.exitReplay({restoreFocus:false});
      if(app.preview)app.sample(false);
      if(data.featureFlags)Object.assign(app.features,normalizeFeatureFlags(data.featureFlags));
      app.modeHub?.setSurface(TOP_SURFACES.COACH,{reason:'coach-boot'});
      app.replayCtrl?.enterCoach();
      app.ecology?.setAudioGate?.({coachActive:true});
      document.body.classList.add('coach-active');
      $('load').hidden=true;
      app.coach.boot(data);
      break;
    }
    case 'coachSilent':
      app.coach?.silentCaption?.(data);
      break;
    case 'coach-state':
      app.coach?.receiveState(data);
      break;
    case 'coachHold':
      if(app.coach?.active&&data.restSession===app.coach.machine.restSession)
        app.coach.interruptCoach?.(!!data.active,data.reason);
      break;
    case 'grove-meta':{
      const res=app.groveAsm.acceptMeta(data);
      if(res.fallbackClassic){
        syncGroveScene({immediate:true});
        syncGrovePanelUI();
        break;
      }
      if(!res.ok)break;
      Object.assign(app.features,res.meta.featureFlags);
      app.park?.groveView?.setFlags({
        growthStages:app.features.growthStages!==false,
        growthAnim:app.features.growthAnim!==false,
        projectMarkers:app.features.projectMarkers!==false
      });
      if(!app.preview&&!app.inReplay)app.park?.groveView?.setCarryProgress(res.meta.carryMs,false);
      if(app.replayCtrl?.isReplay){
        if(res.needsReload){
          app.replayCtrl.liveUpdatePending=true;
          syncGrovePanelUI();
        }
      }else if(!app.preview){
        if((res.meta.canFilter||res.meta.sample)&&(!app.groveAsm.activeIndex||app.groveAsm.activeIndex.projectRev!==res.meta.projectRev||app.groveAsm.activeIndex.revision!==res.meta.revision)){
          requestGroveBatch(0);
        }
        syncGroveScene({immediate:true});
        syncGrovePanelUI();
      }
      break;
    }
    case 'grove':{
      const res=app.groveAsm.acceptPage(data);
      if(res.ok&&!res.committed&&data.page===0&&(data.pages||1)>1){
        for(let pg=1;pg<data.pages;pg++)requestGroveBatch(pg,data.request);
        break;
      }
      if(!res.ok||!res.committed)break;
      // 直达成果时，首批项目数据可能迟于时钟与首帧。同版补齐与重复响应都不算工作更新。
      const rc=app.replayCtrl,prev=rc.activeGrove,next=res.index;
      const sameAtlas=rc.isReplay&&!app._pendingAtlasRebuild&&rc.activeAtlas?.revision===next.revision;
      const sameDetail=sameAtlas&&prev?.session===next.session&&prev.projectRev===next.projectRev&&
        prev.revision===next.revision&&prev.asOfDay===next.asOfDay&&prev.carryMs===next.carryMs&&
        prev.canFilter===next.canFilter;
      if(app._pendingRefreshReplay===data.request&&rc.isReplay){
        app._pendingRefreshReplay=false;
        rc.refreshSnapshot({atlas:app.source,grove:next});
      }else if(sameAtlas&&!rc.liveUpdatePending&&(prev?.atlasOnly||(!prev?.canFilter&&next.canFilter))){
        rc.refreshSnapshot({atlas:app.source,grove:next});
      }else if(!sameDetail)rc.setLiveData(app.source,next);
      applyPendingFocus(res.index);
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      if(app.park)updateHUD();
      break;
    }
    case 'grove-labels':{
      const res=app.groveAsm.acceptLabels(data);
      if(!res.ok)break;
      app.grovePanel?.setLabels(data.items,data.projectRev);
      if(app.replayCtrl?.activeGrove&&app.replayCtrl.activeGrove.projectRev===data.projectRev){
        app.replayCtrl.activeGrove.setLabels(data);
      }
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      break;
    }
    case 'grove-note':{
      if(data.schema!==1)break;
      if(app.groveAsm.session>0&&data.session!==app.groveAsm.session)break;
      if(app.source&&data.revision!==app.source.revision)break;
      if(data.projectRev<app.groveAsm.minProjectRev)break;
      app.grovePanel?.receiveTreeNote(data);
      break;
    }
    case 'grove-revoke':{
      if(!app.groveAsm.acceptRevoke(data).ok)break;
      if(p?.getCinematicState?.()?.routeId==='week_forest')p.stopCinematic('revoke');
      app.journey.clear();
      app._pendingFocus=null;
      app._pendingRefreshReplay=false;
      app.replayCtrl?.handleRevocation(data.reason||'revoke');
      app.grovePanel?.clearLabelsAndNotes();
      app.park?.groveView?.clearFilter();
      if(panels.open)panels.close();
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      if(app.park)updateHUD();
      break;
    }
    case 'grove-focus':{
      if(data.schema!==1||app.coach?.active)break;
      if(data.revision!==app.source?.revision||data.session!==app.groveAsm.session||data.projectRev!==app.groveAsm.latestMeta?.projectRev)break;
      if(app.preview)app.sample(false);
      const tok=Number.isSafeInteger(data.token)?data.token:null;
      const day=typeof data.asOfDay==='string'?data.asOfDay:null;
      app._pendingFocus={token:tok,asOfDay:day,revision:data.revision,projectRev:data.projectRev};
      if(!app.openReplay({filterToken:tok,asOfDay:day})){app._pendingFocus=null;break;}
      applyPendingFocus(app.groveAsm.activeIndex);
      syncGroveScene({immediate:true});
      syncGrovePanelUI();
      break;
    }
    case 'stats':{
      const srcRev=app.source?.revision;
      if(data.revision!=null&&srcRev!=null&&data.revision<srcRev)break;
      if(data.revision!=null&&srcRev!=null&&data.revision===srcRev&&
         Number.isInteger(data.statsVersion)&&Number.isInteger(app.source?.statsVersion)&&
         data.statsVersion<app.source.statsVersion)break;
      if(app.source){
        // 浏览器重获焦点会重发相同版本的统计。仅有实际增量才提示刷新。
        const changedStats=data.statsVersion==null||data.statsVersion!==app.source.statsVersion||
          data.revision!==app.source.revision||data.today!==app.source.today||
          data.recentTotalSeconds!==app.source.recentTotalSeconds;
        if(changedStats)app._groveStatsDirty=true;
        if(changedStats&&app.inReplay&&!app.replayCtrl.liveUpdatePending&&app.groveAsm.latestMeta?.canFilter){
          app.replayCtrl.liveUpdatePending=true;
          syncGrovePanelUI();
        }
        if(Array.isArray(data.recentDays))app.source.recentDays=data.recentDays;
        if(Number.isFinite(Number(data.recentTotalSeconds)))app.source.recentTotalSeconds=Number(data.recentTotalSeconds);
        if(data.today)app.source.today=data.today;
        if(Number.isInteger(data.statsVersion))app.source.statsVersion=data.statsVersion;
      }
      if(!app.preview&&p&&p.atlas){
        if(Array.isArray(data.recentDays))p.atlas.recentDays=data.recentDays;
        if(Number.isFinite(Number(data.recentTotalSeconds)))p.atlas.recentTotalSeconds=Number(data.recentTotalSeconds);
        if(data.today)p.atlas.today=data.today;
        if(Number.isInteger(data.statsVersion))p.atlas.statsVersion=data.statsVersion;
        panels.refreshStats();
      }
      break;
    }
    case 'clock':
      app.coach?.receiveClock(data);
      if(app.coach?.active){
        app.inBreak=!!data.rest;
        app.progress=data.progress;
      }else clock(data);
      break;
    case 'sleep':app.sleep=!!data.hidden;scheduleVisibility();break;
    case 'begin':resetCapture();app.leisure?.forceExitToBreakEnd?.('begin');app.modeHub?.exitLiveMode('begin',{immediate:true});if(app.replayCtrl?.isReplay)app.exitReplay({restoreFocus:false});if(p){p.stopCinematic?.('begin');p.cancelEmote?.('begin');p.cancelWarp();p.stopWeekTour();app._clearTemporaryProps();app.emoteBarOpen=false;worldMap.close();panels.close();if(app.preview)app.sample(false);p.setMode(data.mode,true);syncCinematicUI();syncEmoteUI(null);syncSatchel();}break;
    case 'message':panels.close();status(data.text);break;
    case 'home-state':case 'home-ack':case 'study-ack':case 'sandtable':case 'home-revoke':
    case 'companion-state':case 'companion-ack':case 'companion-revoke':
    case 'reading-state':case 'reading-ack':case 'reading-revoke':
    case 'leisure-state':case 'leisure-ack':case 'leisure-revoke':
      dispatchExtension(data);
      break;
    case 'academy-jump':{
      if(app.preview)app.sample(false);
      if(app.replayCtrl?.isReplay)app.exitReplay({restoreFocus:false});
      app.leisure?.stopActive?.('academy-jump');
      panels.close();worldMap.close();
      app.academy?.jumpToCardInAcademy(data.cardKey||'');
      updateHUD();
      break;
    }
    case 'reminder-alert':{
      const active=!!data.active;
      audio.setReminderActive(active);
      app.ecology?.setAudioGate?.({breakReminderActive:active});
      if(active){
        audio.stopLeisureAudio?.();
        app.companion?.closePanel?.({immediate:true});
        app.academy?.forceExitToBreakEnd?.('reminder-alert');
        app.leisure?.forceExitToBreakEnd?.('reminder-alert');
        app.modeHub?.emitHook?.('break-end',{reason:'reminder-alert'});
      }else{
        app.modeHub?.emitHook?.('after-mode-change',{
          from:app.modeHub.liveMode,to:app.modeHub.liveMode,
          surface:app.modeHub.surface,parkPet:false,reason:'reminder-dismissed'
        });
      }
      break;
    }
    case 'photo-captured':clearTimeout(captureTimer);captureTimer=0;document.body.classList.remove('capturing');app.study?.endPhotoCapture?.();app.companion?.endPhotoCapture?.();app.academy?.endPhotoCapture?.();app.leisure?.endPhotoCapture?.();break;
    case 'photo':resetCapture();status(data.text);break;
    case 'fav-ack':{
      if(data.sessionGen!=null&&data.sessionGen!==app.sessionGen)break;
      const srcRev=app.source?.revision;
      if(data.revision!=null&&srcRev!=null&&data.revision<srcRev)break;
      const pending=app.preview?app._bgPendingFav:app._pendingFav;
      if(data.reqId!=null){
        if(!pending||pending.reqId!==data.reqId)break;
      }else if(app.preview&&!pending){
        break;
      }
      if(app.preview)app._bgPendingFav=null;
      else app._pendingFav=null;
      let nextRaw;
      if(data.raw!==undefined){
        const parsed=parseFavoriteSpot(data.raw);
        nextRaw=parsed?parsed.normalized:null;
      }else if(data.ok){
        nextRaw=pending?pending.next:(data.op==='del'?null:app.favoriteSpot);
      }else{
        nextRaw=pending?pending.prev:app._confirmedFavoriteSpot;
      }
      app._confirmedFavoriteSpot=nextRaw;
      if(app.source)app.source.favoriteSpot=nextRaw;
      if(!app.preview){
        app.favoriteSpot=nextRaw;
        if(data.ok)status(data.op==='del'?'已移除喜欢的休息视角':'已保存喜欢的休息视角');
        else status(data.reason||(data.op==='del'?'未能移除喜欢的休息视角':'未能保存喜欢的休息视角'));
        if(panels.open&&panels.currentView==='weather')panels.weather();
      }else{
        app._savedFavoriteSpot=nextRaw;
      }
      break;
    }
    case 'style-ack':{
      if(data.sessionGen!=null&&data.sessionGen!==app.sessionGen)break;
      const srcRev=app.source?.revision;
      if(data.revision!=null&&srcRev!=null&&data.revision<srcRev)break;
      const pending=app.preview?app._bgPendingStyle:app._pendingStyle;
      if(data.reqId!=null){
        if(!pending||pending.reqId!==data.reqId)break;
      }else if(app.preview&&!pending){
        break;
      }
      if(app.preview)app._bgPendingStyle=null;
      else app._pendingStyle=null;
      const nextRaw=data.raw!==undefined?(data.raw||null):(data.ok?(pending?pending.next:(app.source?.travelerStyle||null)):(pending?pending.prev:app._confirmedTravelerStyle));
      app._confirmedTravelerStyle=nextRaw;
      if(app.source)app.source.travelerStyle=nextRaw;
      if(!app.preview){
        if(!data.ok){
          p?.applyTravelerStyle?.(nextRaw);
          if(panels.open&&panels.currentView==='traveler')panels.traveler(panels._travelerTab||0);
          status(data.reason||'未能保存旅人风貌设置，已恢复上次保存的外观');
        }
      }else{
        app._savedTravelerStyle=nextRaw;
      }
      break;
    }
    case 'wp-ack':
      worldMap.ackWaypoint(data);
      break;
    case 'screen':app.full=!!data.full;break;
    case 'dispose':dispose();break;
    default:panels.receive(data);
  }
}
function clearUI(clean){
  $('hud').hidden=clean;$('restore').hidden=!clean;canvas.focus({preventScroll:true});
}
function snapshot(postcard=false){
  if(shooting||panels.open||worldMap.open||!app.park)return;
  if(!bridge){status('当前环境不支持导出留影');return;}
  shooting=true;cancelSprint();app.park.keys.clear();dragging=null;
  app.park.garden.hideStones(true);
  app.study?.beginPhotoCapture?.();
  app.companion?.beginPhotoCapture?.();
  app.academy?.beginPhotoCapture?.();
  app.leisure?.beginPhotoCapture?.();
  document.body.classList.add('capturing');
  if(app.park.streamOptions.legacyAir){if(app.park.restoreClarity()||app.park.garden.stones)app.park.tick(0);}
  else app.park.preparePhoto();
  clearTimeout(captureTimer);
  captureTimer=setTimeout(()=>{
    if(!shooting||isDone)return;
    resetCapture();
    status('留影等待超时，已恢复画面');
  },12000);
  const p=app.park;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!shooting||isDone)return;
    if(postcard){
      const scope=app.preview?0:(app.postcardScope??0);
      if(scope===2){send('photo');return;}
      // 预览模式强制仅保留单日日期与光景（不带真实棵数和个人座右铭），真实林地按用户明信片字段偏好导出
      const baseFlags=app.preview?1:(app.postcardFlags??1);
      const flags=baseFlags|(scope===1?8:0);
      send('postcard',p.season,p.light,flags);
    }else send('photo');
  }));
}
$('photo').onclick=()=>snapshot(false);
$('postcard').onclick=()=>snapshot(true);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.ondblclick=()=>{if(!app.leisure?.activeMode)app.park?.flight.resetOrbit();};
function toNDC(e){return [e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2];}
canvas.onpointerdown=e=>{
  if(!e.isPrimary||![0,2].includes(e.button)||!app.park||shooting)return;
  canvas.title='';canvas.focus();canvas.setPointerCapture(e.pointerId);
  dragging={orbit:e.button===2,id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
};
canvas.onpointermove=e=>{
  if(!app.park||!e.isPrimary)return;
  if(!dragging){
    if(app.leisure?.activeMode){
      canvas.classList.remove('object');
      canvas.title='';
      return;
    }
    const hit=app.park.pick(...toNDC(e),false);
    canvas.classList.toggle('object',!!hit);
    canvas.title=hit?hit.title+' · 单击查看':'';
    return;
  }
  if(dragging.id!==e.pointerId)return;
  const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y;
  if(!dragging.drag&&Math.hypot(dx,dy)<4)return;
  dragging.drag=true;dragging.x=e.clientX;dragging.y=e.clientY;
  if(app.leisure?.activeMode){
    app.leisure.orbitBy(dx,dy);
    return;
  }
  if(dragging.orbit){
    if(app.park.weekTour)app.park.stopWeekTour(false,true);
    app.park.flight.orbit(dx*.006,-dy*.0041);
  }
  else app.park.turnBy(dx*.0041,-dy*.0038);
};
canvas.onpointerup=e=>{
  if(!dragging||e.pointerId!==dragging.id)return;
  const click=!dragging.drag&&!dragging.orbit;
  dragging=null;
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  if(click&&app.park?.flight?.cinematic?.active){
    app.park.stopCinematic('click');
    syncCinematicUI();updateHUD();
    return;
  }
  if(click&&!$('hud').hidden&&!app.leisure?.activeMode){
    const hit=app.park.pick(...toNDC(e),false);
    if(!app.leisure?.handleAction?.(hit)&&!app.academy?.handleAction?.(hit)&&!app.companion?.handleAction?.(hit)&&!app.study?.handleAction?.(hit))panels.interact(hit);
  }
};
canvas.onpointercancel=canvas.onlostpointercapture=()=>{dragging=null;};
// Three.js 会在同一 renderer 上恢复 GPU 对象。保留 CPU 场景、相机和主机消息序号。
canvas.addEventListener('webglcontextlost',event=>{
  if(isDone)return;
  event.preventDefault();
  if(gpuLost)return;
  gpuLost=true;pump.stop();
  gpuTimeout=setTimeout(()=>{if(gpuLost&&!isDone&&!app.coach?.active)fail('WebGL recovery timed out');},12000);
  sendRaw('graphics|lost');
  app.study?.book?.cancelCompare?.();
  resetCapture();cancelSprint();dragging=null;
  app.park?.keys.clear();app.park?.cancelFlightWork();
  app.modeHub?.handleBlur?.('graphics');
  app.replayCtrl?.onVisibilityChange(true);
  if(!app.coach?.active){
    if(portal.open)portal.leave();
    if(future.open)future.leave();
    if(sages.open)sages.leave();
    audio.hush(true);
    status(L('图形设备正在恢复…','Reconnecting to graphics…'));
  }
});
canvas.addEventListener('webglcontextrestored',()=>{
  // 等 Three.js 的恢复回调重建内部缓存后再提交。
  setTimeout(()=>{
    if(isDone||!gpuLost)return;
    const p=app.park;
    try{
      if(!p||p.renderer.getContext().isContextLost())return;
      p.renderer.resetState();p.shadows(true);p.resize();p.markDirty();
      clearTimeout(gpuTimeout);gpuLost=false;
      pacer.reset();p.governor?.onWake();
      if(!blocked&&!app.coach?.active){
        app.replayCtrl?.onVisibilityChange(false);audio.hush(false);
        status(L('画面已恢复','Graphics restored'));schedule();
      }
      sendRaw('graphics|restored');
    }catch{fail('WebGL restoration failed');}
  },0);
});
// 短按只切换加速档，长按才沿当前方向前进。独立按钮不会冒充物理键。
function sprintAllowed(p){
  return !!p?.sprintAvailable&&!isDone&&!blocked&&!shooting&&!app.inReplay&&!app.coach?.active&&
    !worldMap.open&&!panels.open&&!portal.open&&!sages.open&&!future.open;
}
function releaseSprintHold(){
  const held=sprintPress;
  if(!held)return;
  sprintPress=null;
  clearTimeout(held.timer);
  held.park.key('SprintHold',false);held.park.key('SprintForward',false);
  if(held.btn.hasPointerCapture?.(held.id))held.btn.releasePointerCapture(held.id);
}
function cancelSprint(){
  releaseSprintHold();
  app.park?.resetSprint?.();
}
function syncSprint(p){
  const allowed=sprintAllowed(p);
  if(!allowed&&(sprintPress||p.sprintLocked))cancelSprint();
  for(const btn of sprintButtons){
    const flying=btn.id==='sprintAir', visible=allowed&&!!p.flight.active===flying;
    if(btn.hidden===visible)btn.hidden=!visible;
    if(!visible)continue;
    const on=p.sprintRequested, hold=!!sprintPress?.moving;
    const label=english()?(flying?'Boost':'Run'):(flying?'加速':'奔跑');
    const hint=english()?'Shift + move for speed. Tap or press N to toggle. Hold to move forward, drag to steer.':
      'Shift + 移动加速，点按或按 N 切换。长按前进，左右拖动转向。';
    const speed=flying?p.flight.speed:p.groundSpeed;
    const level=p.soft||!on?0:Math.min(1,Math.round(speed/(flying?29:6.8)*10)/10);
    const state=[label,on,p.sprintLocked,hold,level].join('|');
    if(btn.dataset.state===state)continue;
    btn.dataset.state=state;
    btn.querySelector('span').textContent=label;
    btn.title=hint;
    btn.setAttribute('aria-label',label+' · '+hint);
    btn.setAttribute('aria-pressed',String(!!p.sprintLocked));
    btn.classList.toggle('boosting',!!on);
    btn.classList.toggle('pressing',hold);
    btn.style.setProperty('--boost',String(level));
  }
}
function toggleSprint(){
  const p=app.park;
  if(!sprintAllowed(p))return;
  p.sprintLocked=!p.sprintLocked;
  status(p.sprintLocked?
    (english()?'Fast movement on · WASD to move · N to reset':'加速已开启 · WASD 移动 · 按 N 恢复'):
    (english()?'Normal speed':'已恢复常速'));
  syncSprint(p);
}
for(const flying of [false,true]){
  const btn=document.createElement('button');
  btn.id=flying?'sprintAir':'sprintGround';btn.type='button';btn.className='sprintControl';btn.hidden=true;
  btn.innerHTML='<b aria-hidden="true"></b><span></span><kbd aria-hidden="true">N</kbd>';
  btn.setAttribute('aria-keyshortcuts','N');
  const anchor=$(flying?'higher':'launch');anchor.before(btn);sprintButtons.push(btn);
  btn.oncontextmenu=e=>e.preventDefault();
  btn.onpointerdown=e=>{
    const p=app.park;
    if(e.button!==0||sprintPress||!sprintAllowed(p))return;
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    const held=sprintPress={park:p,id:e.pointerId,btn,x:e.clientX,moving:false};
    held.timer=setTimeout(()=>{
      if(sprintPress!==held||p!==app.park||!sprintAllowed(p)||p.flight.active!==flying){releaseSprintHold();return;}
      held.moving=true;
      p.key('SprintHold',true);
      if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'].some(k=>p.keys.has(k)))p.key('SprintForward',true);
      syncSprint(p);
    },230);
  };
  btn.onpointermove=e=>{
    const held=sprintPress;
    if(held?.id!==e.pointerId)return;
    if(held.moving&&sprintAllowed(held.park))held.park.turnBy(clamp((e.clientX-held.x)*.0065,-.38,.38),0);
    held.x=e.clientX;
  };
  btn.onpointerup=e=>{
    const held=sprintPress;
    if(held?.id!==e.pointerId)return;
    const target=document.elementFromPoint(e.clientX,e.clientY);
    releaseSprintHold();
    if(!held.moving&&btn.contains(target))toggleSprint();
    if(app.park)syncSprint(app.park);
  };
  btn.onlostpointercapture=btn.onpointercancel=e=>{if(sprintPress?.id===e.pointerId)releaseSprintHold();};
  btn.onclick=e=>{if(e.detail===0&&!e.pointerType)toggleSprint();};
}
const movement=['KeyW','KeyA','KeyS','KeyD','KeyR','KeyT','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
const modifierKeys=new Set(['ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight','CapsLock','NumLock','ScrollLock']);
window.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.shiftKey&&!e.altKey&&!e.metaKey&&!e.repeat&&!e.isComposing&&(e.code==='KeyG'||e.code==='KeyB')&&
     app.park&&!app.coach?.active&&!sages.open&&!portal.open&&!shooting&&
     !e.target?.closest?.('input,textarea,select,[contenteditable]')){
    e.preventDefault();
    const p=app.park;
    if(e.code==='KeyG'){
      p.setGardenDiagnostics(!p.gardenMeter,true);p.markDirty();
      if(future.art)future.art.dirty=true;
    }else{
      const b=p.gardenMotion;
      b.enabled=!b.enabled;b.reset();
      p.events.notice?.(english()?(b.enabled?'Nursery turn boost on':'Nursery turn boost off'):
        (b.enabled?'苗圃转身提速已开启':'苗圃转身提速已关闭'));
    }
    return;
  }
  if(future.key(e))return;
  if(portal.key(e))return;
  if(sages.open)return;
  if(app.coach?.active)return;
  if(app.study?.book?.intercept(e))return;
  const p=app.park,k=e.code;
  if(shooting||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.keyCode===229)return;
  const tag=(e.target?.tagName||'').toUpperCase();
  const isEditable=tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||!!e.target?.isContentEditable;
  if(k==='KeyJ'&&!e.repeat&&!isEditable&&!panels.open&&p?.garden?.enabled&&!app.leisure?.activeMode&&!app.preview&&!app.inReplay){
    e.preventDefault();setMoreTools(false);endWindowRest(false);worldMap.focusGarden();return;
  }
  if(k==='Escape'&&p?.garden.stroll&&!panels.open&&!worldMap.open){p.garden.stroll=null;e.preventDefault();return;}
  if(windowRest&&!isEditable){
    if(k==='Escape'){e.preventDefault();if(!e.repeat)endWindowRest();return;}
    if(k==='Tab'||k==='Enter'||k==='Space'&&tag==='BUTTON')return;
    if(k==='KeyK'){if(!e.repeat)snapshot(e.shiftKey);return;}
    if(!modifierKeys.has(k))endWindowRest();
    return;
  }
  if(p?.flight?.cinematic?.active&&!modifierKeys.has(k)){
    e.preventDefault();
    if(!e.repeat){
      p.stopCinematic(k==='Escape'?'esc':'key');
      syncCinematicUI();updateHUD();
      // 首次手动输入就交还控制，不能让首个 F 或方向键只负责结束运镜。
      if(k==='KeyF'&&!p.indoor)p.flight.toggle();
      else if(movement.includes(k)||p.flight.active&&(k==='Space'||k==='KeyC'))p.key(k,true);
    }
    return;
  }
  if(k==='Escape'){
    e.preventDefault();
    if(e.repeat)return;
    const wasTour=p?.weekTour;
    const wasEmote=!!p?.getEmoteState?.()?.active;
    p?.cancelWarp();
    if(worldMap.open)worldMap.close();
    else if(panels.open)panels.close();
    else if($('topTools')?.classList.contains('more-open'))setMoreTools(false,true);
    else if(app.modeHub?.handleEscape().handled){updateHUD();return;}
    else if($('hud').hidden)clearUI(false);
    else if(app.replayCtrl?.isReplay)app.exitReplay();
    else if(wasTour){status(wasTour.oblique?'已改为自由飞行 · 按 F 降落':'已停止林径漫游');updateHUD();}
    else if(app.full)send('screen');
    else if(wasEmote){p.cancelEmote('esc');syncEmoteUI(null);updateHUD();}
    else if(app.emoteBarOpen){app.emoteBarOpen=false;syncSatchel();updateHUD();}
    else if(app.satchelOpen&&!$('satchel').hidden&&!p?.props?.ocarinaOn&&!p?.spyglassMode){app.satchelOpen=false;syncSatchel();canvas.focus();}
    else if(p?.spyglassMode){p.spyglassMode=false;syncSatchel();updateHUD();}
    else if(p?.props?.ocarinaOn){p.props.toggleOcarina();}
    else if(p?.telescopeMode)p.setMode('free');
    else if(p?.flight.active)p.flight.land();
    else if(p?.room)p.leave();
    else if(p?.mode==='sit'){p.setMode('free');updateHUD();}
    else send('exit');
    return;
  }
  if(isEditable)return;
  if($('topTools').classList.contains('more-open')){
    if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(k)){
      const buttons=[...$('moreToolsTray').querySelectorAll('button:not([hidden]):not([disabled])')];
      const n=buttons.length,i=buttons.indexOf(document.activeElement);
      const cols=getComputedStyle($('moreToolsTray')).gridTemplateColumns.split(' ').length;
      const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:cols,ArrowUp:-cols};
      const dest=k==='End'?n-1:k==='Home'||i<0?0:(i+step[k]+n)%n;
      buttons[dest]?.focus();e.preventDefault();return;
    }
    if(k==='Tab'||k==='Enter'||k==='Space')return;
    if(!modifierKeys.has(k))setMoreTools(false);
  }
  if(k==='F11'&&p){e.preventDefault();if(!e.repeat){worldMap.close();panels.close();send('screen');}return;}
  if(app.replayCtrl?.isReplay){
    if(panels.open||!p||e.repeat)return;
    if(k==='KeyH')clearUI(!$('hud').hidden);
    else if(k==='KeyK')snapshot(e.shiftKey);
    else if(k==='KeyE'&&!$('hud').hidden)panels.interact(p.pick());
    return;
  }
  if(k==='KeyM'&&!e.repeat&&p&&!panels.open&&!app.leisure?.activeMode){e.preventDefault();worldMap.toggle();return;}
  if(panels.open||worldMap.open||!p)return;
  if(k==='KeyN'){
    if(sprintAllowed(p)){e.preventDefault();if(!e.repeat)toggleSprint();}
    return;
  }
  if(k==='Space'&&e.target.closest?.('.sprintControl'))return;
  if(k==='Space'&&!p.flight.active&&app.leisure?.activeMode!=='bike'&&e.target.tagName==='BUTTON')return;
  if(movement.includes(k)||(p.flight.active&&['Space','KeyC'].includes(k))||(app.leisure?.activeMode==='bike'&&k==='Space')){
    e.preventDefault();p.key(k,true);return;
  }
  if(e.repeat)return;
  if(app.leisure?.activeMode){
    if(k==='KeyK')snapshot(e.shiftKey);
    else if(k==='KeyH')clearUI(!$('hud').hidden);
    return;
  }
  if(!p.indoor&&p.props?.ocarinaOn&&!p.flight.active){
    const noteKeys=['KeyZ','KeyX','KeyC','KeyV','KeyB'];
    const ni=noteKeys.indexOf(k);
    if(ni>=0){e.preventDefault();p.props.playOcarinaNote(ni);return;}
  }
  if(['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6'].includes(k)&&!p.indoor&&(p.seated||p.mode==='sit'||p.telescopeMode)){
    status('请先起身再使用行囊道具');
    return;
  }
  if(k==='Digit1'&&!p.indoor)p.props.toggleLantern();
  if(k==='Digit2'&&!p.indoor)p.props.activateCompass();
  if(k==='Digit3'&&!p.indoor)p.props.toggleSpyglass();
  if(k==='Digit4'&&!p.indoor)p.props.toggleOcarina();
  if(k==='Digit5'&&!p.indoor)p.props.throwPaperPlane();
  if(k==='Digit6'&&!p.indoor)p.props.togglePicnic();
  if(k==='KeyK')snapshot(e.shiftKey);
  if(k==='KeyH')clearUI(!$('hud').hidden);
  if(k==='Home')p.home();
  // 先释放漫游轨迹，再执行同一次输入。保留当前观察角度，让 U 能从斜俯视直接切回跟随。
  if(p.weekTour&&(k==='KeyF'||(p.weekTour.oblique&&['KeyP','KeyO','KeyU'].includes(k))))p.stopWeekTour(false,false,true);
  if(p.flight.phase==='flying'&&['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(k)){
    e.preventDefault();p.stopWeekTour(false,false,true);
    p.flight.nudge(k==='Equal'||k==='NumpadAdd'?5:-5);
    updateHUD();return;
  }
  if(k==='KeyF'&&!p.indoor)p.flight.toggle();
  if(k==='KeyV'&&!p.indoor)p.flight.view();
  if(k==='KeyP'&&p.flight.phase==='flying'){p.flight.cruiseSwitch();syncFlightModeUI(p.getFlightMode?.());updateHUD();}
  if(k==='KeyO'&&p.flight.phase==='flying')p.flight.topDown();
  if(k==='KeyU'&&p.flight.phase==='flying')p.flight.toggleOblique?.();
  if((k==='BracketLeft'||k==='BracketRight'||k==='KeyX')&&p.flight.active&&p.flight.phase==='flying'){
    e.preventDefault();
    const cur=p.getFlightMode?.()||'free';
    const idx=Math.max(0,ALL_FLIGHT_MODES.indexOf(cur));
    const dir=k==='BracketLeft'?-1:1;
    const next=ALL_FLIGHT_MODES[(idx+dir+ALL_FLIGHT_MODES.length)%ALL_FLIGHT_MODES.length];
    p.setFlightMode?.(next);
    syncFlightModeUI(p.getFlightMode?.());
    updateHUD();
    return;
  }
  if(k==='KeyX'&&!p.indoor&&!p.flight.active&&!p.seated&&p.mode!=='sit'&&!p.telescopeMode){
    e.preventDefault();
    app.emoteBarOpen=!app.emoteBarOpen;
    syncSatchel();updateHUD();
    return;
  }
  if($('hud').hidden)return;
  if(k==='KeyE'){const hit=p.pick();if(!app.leisure?.handleAction?.(hit)&&!app.academy?.handleAction?.(hit)&&!app.companion?.handleAction?.(hit)&&!app.study?.handleAction?.(hit))panels.interact(hit);}
  if(k==='KeyQ'){
    const act=p.pick();
    if(act?.type==='tree')p.delight.shakeTree(act.id);
    else{
      const site=detectWaterSite(p);
      if(site)skipStoneAtSite(p,site);
    }
  }
  if(k==='KeyL'&&!p.indoor&&!p.flight.active&&p.light>=3){
    const site=detectWaterSite(p);
    if(site)p.delight.launchWaterLantern(site);
    else p.delight.launchSkyLantern();
  }
  if(k==='KeyG')panels.goals();
  if(k==='KeyB')p.room?p.leave():p.enter('hut',true);
});
window.addEventListener('keyup',e=>{portal.keys.delete(e.code);if(!portal.open)app.park?.key(e.code,false);});
window.addEventListener('blur',()=>{cancelSprint();app.park?.keys.clear();dragging=null;app.modeHub?.handleBlur?.('blur');});
window.addEventListener('resize',()=>{app.park?.resize();schedule();});
for(const type of ['pointerdown','keydown','wheel','click','focusin'])document.addEventListener(type,schedule,true);
window.addEventListener('focus',()=>setBackground(false));
window.addEventListener('blur',()=>setBackground(true));
window.addEventListener('pagehide',dispose);
document.addEventListener('visibilitychange',scheduleVisibility);
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{app.leisure?.stopActive?.('mode');app.park.setMode(b.dataset.mode);canvas.focus();});
for(const [id,act] of Object.entries({
  launch:f=>{app.leisure?.stopActive?.('flight');f.launch();},land:f=>f.land(),cruise:f=>f.cruiseSwitch(),downLook:f=>f.topDown(),
  obliqueLook:f=>f.toggleOblique?.(),
  higher:f=>f.nudge(5),lower:f=>f.nudge(-5),quest:f=>f.challenge()
})){
  if($(id))$(id).onclick=()=>{app.park.stopWeekTour(false,false,true);act(app.park.flight);canvas.focus();updateHUD();};
}
canvas.addEventListener('wheel',e=>{
  if(!app.park||panels.open||worldMap.open||app.park.indoor||app.leisure?.activeMode||e.ctrlKey)return;
  const f=app.park.flight;e.preventDefault();
  if(app.park.spyglassMode){app.park.spyglassFov=clamp(app.park.spyglassFov+Math.sign(e.deltaY)*2.5,18,44);app.park.markDirty();return;}
  if(f.active){if(e.deltaY!==0)app.park.stopWeekTour(false,false,true);f.nudge(-Math.sign(e.deltaY)*2.5);}
  else f.zoomBy(Math.sign(e.deltaY)*.42);
},{passive:false});
$('openMap').onclick=()=>{app.leisure?.closeDrawer?.({immediate:true});worldMap.toggle();};
if($('openReplay'))$('openReplay').onclick=()=>{if(app.replayCtrl?.isReplay)app.exitReplay();else app.openReplay();};
const toggleSatchel=()=>{app.emoteBarOpen=false;app.satchelOpen=!app.satchelOpen;syncSatchel();canvas.focus();};
if($('satchelToggle'))$('satchelToggle').onclick=toggleSatchel;
if($('satchelTop'))$('satchelTop').onclick=toggleSatchel;
if($('emoteToggle'))$('emoteToggle').onclick=()=>{app.satchelOpen=false;app.emoteBarOpen=!app.emoteBarOpen;syncSatchel();canvas.focus();};
$('moreTools').onclick=()=>setMoreTools(!$('topTools').classList.contains('more-open'));
$('seasonViews').onclick=()=>{setMoreTools(false);app.study?.book?.openViews();};
$('mapSages').onclick=()=>sages.show();
$('mapFuture').onclick=$('goFuture').onclick=()=>{setMoreTools(false);worldMap.focusGarden();};
$('goSages').onclick=()=>sages.show();
$('todayCards').onclick=()=>{setMoreTools(false);panels.todayTrees();};
function dismissToolsOutside(e){
  if(!e.target.closest?.('#moreTools,#moreToolsTray'))setMoreTools(false);
}
document.addEventListener('pointerdown',dismissToolsOutside,true);
document.addEventListener('focusin',dismissToolsOutside,true);
$('moreToolsTray')?.addEventListener('click',e=>{
  if(e.target.closest('button'))setMoreTools(false);
});
document.querySelectorAll('#satchel [data-prop]').forEach(btn=>{
  btn.onclick=()=>{
    const p=app.park;if(!p)return;
    const kind=btn.dataset.prop;
    if(kind==='lantern')p.props.toggleLantern();
    else if(kind==='compass')p.props.activateCompass();
    else if(kind==='spyglass')p.props.toggleSpyglass();
    else if(kind==='ocarina')p.props.toggleOcarina();
    else if(kind==='plane')p.props.throwPaperPlane();
    else if(kind==='picnic')p.props.togglePicnic();
    else if(kind==='beacon')worldMap.dropWaypointHere();
    canvas.focus();
  };
});
document.querySelectorAll('#ocarinaBar [data-note]').forEach(btn=>{
  btn.onclick=()=>{app.park?.props.playOcarinaNote(Number(btn.dataset.note));canvas.focus();};
});
$('ocarinaAuto').onclick=()=>{app.park?.props.playAutoMelody();canvas.focus();};
document.querySelectorAll('#emoteBar [data-emote]').forEach(btn=>{
  btn.onclick=()=>{
    const p=app.park;if(!p)return;
    const id=btn.dataset.emote;
    if(p.getEmoteState?.()?.active&&p.getEmoteState().id===id)p.cancelEmote?.('manual');
    else p.triggerEmote?.(id);
    syncEmoteUI();canvas.focus();
  };
});
document.querySelectorAll('#flightModeBar [data-flight-mode]').forEach(btn=>{
  btn.onclick=()=>{
    const p=app.park;if(!p)return;
    const targetMode=btn.dataset.flightMode;
    if(targetMode==='cruise'&&p.flight?.phase==='flying'){
      p.stopWeekTour(false,false,true);
      p.flight.cruiseSwitch();
    }else{
      p.setFlightMode?.(targetMode);
    }
    syncFlightModeUI(p.getFlightMode?.());
    updateHUD();canvas.focus();
  };
});
if($('stopCinematic'))$('stopCinematic').onclick=()=>{
  app.park?.stopCinematic?.('manual');
  syncCinematicUI();updateHUD();canvas.focus();
};
$('clean').onclick=()=>clearUI(true);$('restore').onclick=()=>clearUI(false);
$('endSample').onclick=()=>app.sample(false);
$('interact').onclick=()=>{const hit=app.park.pick();if(!app.leisure?.handleAction?.(hit)&&!app.academy?.handleAction?.(hit)&&!app.companion?.handleAction?.(hit)&&!app.study?.handleAction?.(hit))panels.interact(hit);};
$('playBtn').onclick=()=>{
  const btn=$('playBtn'),p=app.park;
  if(!p||btn.hidden)return;
  if(btn.dataset.kind==='shake')p.delight.shakeTree(Number(btn.dataset.id));
  else if(btn.dataset.kind==='skip')skipStoneAtSite(p,btn.dataset.site);
  canvas.focus();
};
$('lanternBtn').onclick=()=>{
  const btn=$('lanternBtn'),p=app.park;
  if(!p||btn.hidden)return;
  if(btn.dataset.site==='sky')p.delight.launchSkyLantern();
  else p.delight.launchWaterLantern(btn.dataset.site);
  canvas.focus();
};
$('roomBooks').onclick=()=>app.park.room==='hut'?panels.atlas():panels.shelf();
function visitPlace(destination){
  if(!app.park||app.coach?.active)return;
  setMoreTools(false);
  if(app.replayCtrl?.isReplay)app.exitReplay({restoreFocus:false});
  app.modeHub.closeAllLayers(destination);
  app.leisure?.stopActive?.(destination);
  app.park.stopCinematic?.(destination);
  app.park.keys.clear();
  if(destination==='cabin')app.park.enter('hut',true);
  else app.park.teleportToAcademyPlace('waterside-academy');
  canvas.focus();
}
$('goCabin').onclick=()=>visitPlace('cabin');
$('goAcademy').onclick=()=>visitPlace('academy');
document.querySelectorAll('[data-seat]').forEach(b=>b.onclick=()=>{
  const p=app.park;
  if(currentSeat(p)===b.dataset.seat)p.stand();
  else p.seat(b.dataset.seat);
  updateHUD();canvas.focus();
});
$('leaveRoom').onclick=()=>{app.park.leave();canvas.focus();};
$('quit').onclick=()=>send('exit');
$('pause').onclick=()=>send('pause');
$('extend').onclick=()=>send('extend');
$('plain').onclick=()=>send('plain');
document.querySelectorAll('#quickBreak [data-quick]').forEach(btn=>{
  btn.onclick=()=>{
    const p=app.park;if(!p)return;
    const act=btn.dataset.quick;
    app.leisure?.stopActive?.('quick-break');
    panels.close();worldMap.close();
    if(act==='sit'){
      watchFromWindow();
    }else if(act==='route'){
      p.startShortBreakRoute();
    }else if(act==='fav'){
      if(app.favoriteSpot)app.gotoFavoriteSpot();
      else status('还没有收藏的休息视角，可在「光景」或点「留在这里」收藏');
    }else if(act==='stay'){
      app.setFavoriteSpot();
    }
    syncQuickBreak();canvas.focus();
  };
});
if(bridge){
  bridge.addEventListener('message',event=>{
    try{handle(event.data);}catch(err){
      if(isDone)return;
      if(!app.park||event.data?.kind==='atlas'||event.data?.kind==='coach-boot')fail(err);
      else{status(L('本次操作未完成，请重试。','Could not complete this action. Try again.'));sendRaw('graphics|command');}
    }
  });
  send('ready');
}else $('load').querySelector('p').textContent='请从森时的工作森林进入。';
