// SPDX-License-Identifier: MPL-2.0
import { cloudChain } from './outeranchors.js';
import {sanctuaryTrailEnd,sanctuaryZ,track,riverS,dwellings,clamp,dateText} from './atlas.js';
import {uiText} from './walklang.js';
import {sanctuaryDefs,updraftDefs} from './sanctuaries.js';
import {
  REGION_DEFS,OPEN_WORLD_ROADS,OPEN_WORLD_RIVERS,COASTLINE_POINTS,getRegionAt,coastShoreX
} from './openworld.js';
import {REGION_LANDMARK_DEFS,OPEN_WORLD_UPDRAFTS} from './regions.js';
import {
  parseWaypoint,parseWaypoints,serializeWaypoint,buildWaypointAnchor,projectWaypoint,
  computeMapAggregation,SLOT_NAMES,SLOT_SHORT
} from './location.js';
import {LEISURE_ANCHORS,getWaterAvailability} from './leisurenav.js';

export {parseWaypoints};

const moodColors={治愈:'#6ad49a',美丽:'#ff9fc4',梦幻:'#7ce4ff',壮观:'#ffd36b',地标:'#e8e0b8',信标:'#ffcf66',日期:'#b9f0c8',活动:'#7ee6d2'};

const LEGACY_REGION_OF={
  home:'valley',hut:'valley',bridge:'valley',lake:'sakura',library:'bamboo',
  pavilion:'valley',observatory:'valley',waterfall:'valley',camp:'valley',
  bamboo:'bamboo',skyisland:'clouds',meadow:'autumn',mirror:'sakura',
  grotto:'underground',cliff:'bamboo',worldtree:'underground',skybridge:'clouds'
};

const REGION_PRIMARY_ENTRY={
  valley:'home',sakura:'sakurabridge',bamboo:'bamboospring',autumn:'autumnridge',
  hotspring:'hotspring',coast:'coast',wetland:'wetland',clouds:'cloudchain',
  underground:'deepcavern',ruins:'ruins'
};

const REGION_LABEL_POS={
  valley:[-30,12],
  sakura:[-94,-32],
  bamboo:[84,-98],
  autumn:[116,-38],
  hotspring:[84,-178],
  coast:[158,20],
  wetland:[-44,92],
  clouds:[cloudChain.x-7,cloudChain.z-19],
  underground:[-106,-106],
  ruins:[-118,-180]
};

const FEATURED_LANDMARKS=new Set([
  'home','hut','hotspring','coast','wetland','ruins',
  'sakurabridge','bamboospring','autumnridge','deepcavern','cloudchain',
  'worldtree','skyisland','skybridge','mirror','waterfall'
]);

const REGION_HIT_ORDER=['valley','sakura','bamboo','autumn','underground','hotspring','coast','wetland','ruins'];
const CLOUD_SPOTS=[[-4.5,sanctuaryZ(-42),16],[24,sanctuaryZ(-66),18],[cloudChain.x,cloudChain.z,17]];

const REGION_MAP=new Map((REGION_DEFS||[]).map(r=>[r.id,r]));

function ptXZ(pt){
  return Array.isArray(pt)?[pt[0],pt[1]]:[pt?.x||0,pt?.z||0];
}

function flattenPoints(pts){
  if(!Array.isArray(pts)||pts.length<2)return null;
  const out=new Float32Array(pts.length*2);
  for(let i=0;i<pts.length;i++){
    const pt=pts[i];
    out[i*2]=Array.isArray(pt)?pt[0]:(pt?.x||0);
    out[i*2+1]=Array.isArray(pt)?pt[1]:(pt?.z||0);
  }
  return out;
}

// 预缓存只读几何表与地标总表，确保小地图每帧零临时数组/Set 分配
const ALL_LANDMARK_DEFS=(()=>{
  const seen=new Set(),out=[];
  for(const d of sanctuaryDefs){if(d&&!seen.has(d.id)){seen.add(d.id);out.push(d);}}
  if(Array.isArray(REGION_LANDMARK_DEFS)){
    for(const d of REGION_LANDMARK_DEFS){if(d&&!seen.has(d.id)){seen.add(d.id);out.push(d);}}
  }
  return out;
})();
const COAST_FLAT=flattenPoints(Array.isArray(COASTLINE_POINTS)&&COASTLINE_POINTS.length>=2?COASTLINE_POINTS:[[124,10],[130,34],[126,62],[110,96]]);
const RIVER_FLATS=(Array.isArray(OPEN_WORLD_RIVERS)?OPEN_WORLD_RIVERS:[]).map(rv=>flattenPoints(rv?.points)).filter(Boolean);
const ROAD_FLATS=(Array.isArray(OPEN_WORLD_ROADS)?OPEN_WORLD_ROADS:[]).map(rd=>{
  const pts=flattenPoints(rd?.points);
  return pts?{kind:rd.kind||'road',pts}:null;
}).filter(Boolean);

function hexToRgba(hex,alpha){
  if(typeof hex!=='string'||hex[0]!=='#'||hex.length!==7)return `rgba(140,200,165,${alpha})`;
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export class WorldMap{
  constructor(app){
    this.app=app;
    this.confirmedWaypoints=[null,null,null];
    this.waypoints=[null,null,null];
    this.pinned=null; // {id,name,x,y,z,sky}
    this.open=false;
    this.filter='all';
    this.regionFilter='all';
    this.selected=null;
    this._userSelectedId=null;
    this.hovered=null;
    this.selectedDay=null; // {day,s,x,z,count}
    this.lastLodMode='day';
    this.lastAggregatedCount=0;
    this.listOpen=false;
    this.pendingReplace=null; // 待用户确认替换槽位的候选信标
    this.pendingOps=new Map(); // slot -> {reqId,sessionGen,op,slot,prev,prevRaw,prevSourceWaypoints,prevPinned,hadCompass,next,nextRaw}
    this.pendingSave=this.pendingOps; // 兼容旧属性名
    this._bgPendingReqs=new Map(); // reqId -> {slot,op} 进入预览前尚未回包的真实请求
    this._reqSeq=0;
    this._sessionGen=0;
    this._projectedMapRef=null;
    this._savedRealView=null;
    this.zoom=0.52;
    this.panX=0;this.panZ=-52;
    this.drag=null;
    this.showMini=true;
    this._raf=0;
    this._lastRect={width:0,height:0};
    this._regionLabelBoxes=[];
    this._miniGradCache=new Map();
    this._miniState={x:NaN,z:NaN,yaw:NaN,regId:'',pinId:'',pinX:NaN,pinZ:NaN,discCount:-1,wpMask:0,wpHash:0,total:-1,dpr:0};

    this.modal=document.getElementById('mapModal');
    this.canvasWrap=document.getElementById('mapCanvasWrap');
    this.canvas=document.getElementById('mapCanvas');
    this.ctx=this.canvas?.getContext('2d');
    this.card=document.getElementById('mapCard');
    this.filters=document.getElementById('mapFilters');
    this.regionWrap=document.getElementById('mapRegionsWrap');
    this.regionBar=document.getElementById('mapRegions');
    this.regPrev=document.getElementById('mapRegPrev');
    this.regNext=document.getElementById('mapRegNext');
    this.listPane=document.getElementById('mapListPane');
    this.listToggle=document.getElementById('mapListToggle');
    this.daySelect=document.getElementById('mapDaySelect');
    this.dayGo=document.getElementById('mapDayGo');
    this.miniWrap=document.getElementById('minimap');
    this.miniCanvas=document.getElementById('miniCanvas');
    this.miniCtx=this.miniCanvas?.getContext('2d');
    this.bindUI();
  }
  get park(){return this.app.park;}
  isCompactMode(){return this.app?.hudStyle!=='full';}
  worldLen(){return Math.max(sanctuaryTrailEnd,this.park?.map?.length||132);}
  panBounds(){
    const len=this.worldLen();
    return {minX:-200,maxX:200,minZ:-(Math.max(245,len+18)),maxZ:132};
  }
  clampPan(){
    const b=this.panBounds();
    this.panX=clamp(this.panX,b.minX,b.maxX);
    this.panZ=clamp(this.panZ,b.minZ,b.maxZ);
  }
  centerOn(wx,wz,zoom=null){
    if(zoom!==null)this.zoom=clamp(zoom,.28,3.2);
    this.panX=wx;this.panZ=wz;
    this.clampPan();
    this.scheduleRender();
  }
  fitOpenWorld(){
    const m=this.canvasMetrics();
    const base=Math.max(1.8,Math.min(m.width/112,m.height/142));
    const targetScale=Math.min(m.width/392,m.height/358);
    this.zoom=clamp(targetScale/base,.28,.72);
    this.panX=0;this.panZ=-52;
    this.clampPan();
    this.scheduleRender();
  }
  _syncRegionButtons(){
    if(!this.regionBar)return;
    this.regionBar.querySelectorAll('button[data-region]').forEach(b=>{
      b.setAttribute('aria-pressed',b.dataset.region===this.regionFilter?'true':'false');
    });
  }
  _syncFilterButtons(){
    if(!this.filters)return;
    this.filters.querySelectorAll('button[data-filter]').forEach(b=>{
      b.setAttribute('aria-pressed',b.dataset.filter===this.filter?'true':'false');
    });
  }
  focusRegion(regionId,teleport=false){
    const id=regionId||'all';
    if(id==='all'){
      this.regionFilter='all';
      this._syncRegionButtons();
      this.fitOpenWorld();
      this.render();this.renderCard();if(this.listOpen)this.renderList();
      return true;
    }
    const reg=REGION_MAP.get(id);
    if(!reg)return false;
    this.regionFilter=reg.id;
    this._syncRegionButtons();
    const all=this.entries();
    const primaryId=REGION_PRIMARY_ENTRY[reg.id];
    let pick=all.find(e=>e.id===primaryId)||all.find(e=>e.region===reg.id);
    if(this.filter!=='all'){
      const matching=this.filteredEntries();
      if(!matching.length||(pick&&!matching.some(e=>e.id===pick.id))){
        this.filter='all';
        this._syncFilterButtons();
      }
    }
    if(pick){
      this.selected=pick.id;
      this._userSelectedId=pick.id;
    }
    const cx=Array.isArray(reg.center)?reg.center[0]:(pick?.x||0);
    const cz=Array.isArray(reg.center)?reg.center[1]:(pick?.z||-52);
    const regZoom=reg.id==='clouds'?0.52:reg.id==='valley'?0.96:0.86;
    this.centerOn(cx,cz,regZoom);
    this.render();this.renderCard();if(this.listOpen)this.renderList();
    if(teleport&&pick&&this.park){
      this.close();
      if(pick.kind==='sanctuary'||pick.kind==='landmark')this.park.teleportToPlace(pick.id);
      else if(pick.kind==='hub')this.park.teleportToHub(pick.id);
    }
    return true;
  }
  _allLandmarkDefs(){
    return ALL_LANDMARK_DEFS;
  }
  _currentSessionGen(){
    return typeof this.app?.sessionGen==='number'?this.app.sessionGen:this._sessionGen;
  }
  _nextReqId(){
    return 's'+this._currentSessionGen()+'-'+(++this._reqSeq);
  }
  _locContext(){
    const list=this._allLandmarkDefs();
    return {
      map:this.park?.map||null,
      total:this.park?.total,
      sanctuaries:list,
      sanctuaryList:list
    };
  }
  _withProjection(wp){
    if(!wp)return null;
    const proj=projectWaypoint(wp,this._locContext());
    const py=Number.isFinite(proj.y)&&(proj.y!==0||!proj.sky)
      ?proj.y:(proj.sky===2?38.5:proj.sky===1?27.5:0);
    return {
      ...wp,
      x:proj.x,
      z:proj.z,
      y:py,
      sky:proj.sky,
      skyId:proj.skyId||wp.skyId||null,
      regionId:proj.regionId||wp.regionId||null,
      ok:proj.ok,
      missing:!!proj.missing,
      missingReason:proj.reason||'',
      missingMessage:proj.message||'',
      fallback:proj.fallback||null,
      date:proj.date||wp.date||null,
      placeLabel:proj.placeLabel||wp.placeLabel,
      proj
    };
  }
  _syncProjections(force=false){
    const mapRef=this.park?.map||null;
    if(!force&&this._projectedMapRef===mapRef)return;
    this._projectedMapRef=mapRef;
    for(let i=0;i<3;i++){
      if(this.waypoints[i])this.waypoints[i]=this._withProjection(this.waypoints[i]);
    }
    this._syncSelectedDay(false);
    this._syncPinnedTarget();
  }
  _syncSelectedDay(followPan=false){
    if(!this.selectedDay?.day)return;
    const row=this.park?.map?.days?.find(d=>d.day===this.selectedDay.day);
    if(row){
      const next={day:row.day,s:row.s,x:track(row.s),z:-row.s,count:row.count};
      const shifted=Math.abs(next.s-this.selectedDay.s)>.05;
      this.selectedDay=next;
      if(followPan&&shifted&&this.open&&this.selected==='day_'+row.day){
        this.panX=next.x;this.panZ=next.z;this.clampPan();
      }
    }else{
      if(this.selected==='day_'+this.selectedDay.day)this.selected=null;
      if(this._userSelectedId==='day_'+this.selectedDay.day)this._userSelectedId=null;
      this.selectedDay=null;
    }
  }
  _syncPinnedTarget(){
    if(!this.pinned||!this.pinned.id?.startsWith('wp_'))return;
    const slot=Number(this.pinned.id.slice(3));
    const wp=Number.isInteger(slot)&&slot>=0&&slot<=2?this.waypoints[slot]:null;
    if(!wp||wp.missing||!wp.ok){
      this.pinned=null;
      this.park?.props?.clearCompass();
      return;
    }
    this.pinned={
      ...this.pinned,
      name:wp.name,
      x:wp.x,
      y:wp.sky?wp.y:1.5,
      z:wp.z,
      sky:wp.sky
    };
  }
  _serializeConfirmedList(){
    return this.confirmedWaypoints.filter(Boolean).map(w=>w.raw);
  }
  _syncAppSource(rawList){
    if(!this.app?.preview&&this.app?.source){
      this.app.source.waypoints=Array.isArray(rawList)?rawList.slice():[];
    }
  }
  _applyWaypointRawList(rawList,keepOtherPending=false){
    const parsed=parseWaypoints(rawList);
    for(let i=0;i<3;i++){
      if(keepOtherPending&&this.pendingOps.has(i))continue;
      this.confirmedWaypoints[i]=parsed[i];
      this.waypoints[i]=parsed[i]?this._withProjection(parsed[i]):null;
    }
    this._projectedMapRef=this.park?.map||null;
    this._syncPinnedTarget();
  }
  setup(data){
    this._sessionGen=this._currentSessionGen();
    this.pendingReplace=null;
    this.pendingOps.clear();
    this._bgPendingReqs.clear();
    this._applyWaypointRawList(data?.waypoints||[],false);
    this._syncSelectedDay(true);
    this.populateTrailDays();
    if(this.open){this.render();this.renderCard();if(this.listOpen)this.renderList();}
  }
  enterPreview(){
    if(!this._savedRealView){
      this._savedRealView={
        pinned:this.pinned?{...this.pinned}:null,
        selected:this.selected,
        selectedDay:this.selectedDay?{...this.selectedDay}:null,
        panX:this.panX,panZ:this.panZ,zoom:this.zoom
      };
    }
    this._sessionGen=this._currentSessionGen();
    this._bgPendingReqs.clear();
    for(const op of this.pendingOps.values()){
      if(op&&op.reqId)this._bgPendingReqs.set(op.reqId,{slot:op.slot,op:op.op});
    }
    this.confirmedWaypoints=[null,null,null];
    this.waypoints=[null,null,null];
    this._projectedMapRef=this.park?.map||null;
    this.pinned=null;this.selected=null;this.selectedDay=null;
    this.pendingReplace=null;this.pendingOps.clear();
    this.park?.props?.clearCompass();
    this.populateTrailDays();
  }
  exitPreview(latestSource=null){
    this.pendingReplace=null;
    this.pendingOps.clear();
    this._bgPendingReqs.clear();
    this.park?.props?.clearCompass();
    this._sessionGen=this._currentSessionGen();

    // 始终从最新个人资料重建风铃，绝不回滚到进入预览前的旧槽位
    const src=latestSource||this.app?.source||{waypoints:[]};
    this._applyWaypointRawList(src.waypoints||[],false);

    const saved=this._savedRealView;
    this._savedRealView=null;
    this.pinned=null;
    this.selected=null;
    this.selectedDay=null;

    if(saved){
      this.zoom=clamp(saved.zoom||.52,.28,3.2);
      this.panX=Number.isFinite(saved.panX)?saved.panX:0;
      this.panZ=Number.isFinite(saved.panZ)?saved.panZ:-52;
      this.clampPan();
      if(saved.selectedDay?.day){
        const row=this.park?.map?.days?.find(d=>d.day===saved.selectedDay.day);
        if(row)this.selectedDay={day:row.day,s:row.s,x:track(row.s),z:-row.s,count:row.count};
      }
      const validEntries=this.entries();
      if(saved.selected&&validEntries.some(e=>e.id===saved.selected)){
        this.selected=saved.selected;
      }
      if(saved.pinned?.id){
        const match=validEntries.find(e=>e.id===saved.pinned.id);
        if(match&&!match.missing){
          this.pinned={id:match.id,name:match.name,x:match.x,y:match.sky?match.y:1.5,z:match.z,sky:match.sky};
        }
      }
    }
    this.populateTrailDays();
    if(this.open){this.render();this.renderCard();if(this.listOpen)this.renderList();}
  }
  populateTrailDays(){
    if(!this.daySelect)return;
    const days=this.park?.map?.days||[];
    this.daySelect.replaceChildren();
    const added=new Set();
    const addOpt=(val,label)=>{
      if(val&&added.has(val))return;
      if(val)added.add(val);
      const o=document.createElement('option');o.value=val;o.textContent=label;this.daySelect.append(o);
    };
    if(!days.length){
      addOpt('','暂无种树日期（从入口出发）');
      this.daySelect.disabled=true;if(this.dayGo)this.dayGo.disabled=true;
      return;
    }
    this.daySelect.disabled=false;if(this.dayGo)this.dayGo.disabled=false;
    addOpt(days[0].day,'最新 · '+days[0].day+' ('+days[0].count+'棵)');
    if(days.length>2){
      const mid=days[Math.floor(days.length/2)];
      addOpt(mid.day,'中段 · '+mid.day+' ('+mid.count+'棵)');
    }
    if(days.length>1){
      const oldest=days[days.length-1];
      addOpt(oldest.day,'最早 · '+oldest.day+' ('+oldest.count+'棵)');
    }
    // 按年月聚合代表日，方便在万棵长林径上直达任意月份
    const seenMonth=new Set();
    for(const d of days){
      if(seenMonth.has(d.month))continue;
      seenMonth.add(d.month);
      addOpt(d.day,d.month+' ('+d.day.slice(8)+'日 · '+d.count+'棵)');
    }
    // 切换季节或热更新后，保留用户当前选中的历史日期
    if(this.selectedDay?.day){
      const keep=days.find(d=>d.day===this.selectedDay.day);
      if(keep){
        addOpt(keep.day,'已选 · '+keep.day+' ('+keep.count+'棵)');
        this.daySelect.value=keep.day;
      }
    }
  }
  focusDay(dayStr){
    const row=this.park?.map?.days?.find(d=>d.day===dayStr);
    if(!row)return false;
    const s=row.s,wx=track(s),wz=-s;
    this.selectedDay={day:row.day,s,x:wx,z:wz,count:row.count};
    this.selected='day_'+row.day;
    this._userSelectedId=this.selected;
    if(this.daySelect){
      const hasOpt=Array.from(this.daySelect.options||[]).some(o=>o.value===row.day);
      if(!hasOpt&&typeof document!=='undefined'&&document.createElement){
        const o=document.createElement('option');o.value=row.day;o.textContent='已选 · '+row.day+' ('+row.count+'棵)';
        this.daySelect.append(o);
      }
      this.daySelect.value=row.day;
    }
    this.centerOn(wx,wz,Math.max(this.zoom,1.1));
    this.render();this.renderCard();
    return true;
  }
  centerOnPlayerAndTarget(targetOverride=null){
    const p=this.park;
    if(!p)return {centeredOnPlayer:false,playerVisible:false,targetVisible:false};
    const m=this.canvasMetrics();
    const base=Math.max(1.8,Math.min(m.width/112,m.height/142));
    const padX=Math.min(40,m.width*.14),padY=Math.min(40,m.height*.14);
    const halfW=Math.max(20,m.width*.5-padX),halfH=Math.max(20,m.height*.5-padY);

    let target=targetOverride||this.pinned||null;
    if(!target&&this._userSelectedId){
      const cand=this.entries().find(e=>e.id===this._userSelectedId);
      if(cand&&!(cand.kind==='waypoint'&&cand.missing))target=cand;
    }

    if(target&&Number.isFinite(target.x)&&Number.isFinite(target.z)){
      const dx=Math.abs(target.x-p.x),dz=Math.abs(target.z-p.z);
      if(dx>1||dz>1){
        // 1. 优先保持旅人绝对居中，同时缩放到刚好把目标收入视口
        const zCentered=Math.min(
          dx>0?halfW/(base*dx):3.2,
          dz>0?halfH/(base*dz):3.2
        );
        if(zCentered>=.55){
          this.zoom=clamp(Math.min(Math.max(this.zoom,1.15),zCentered),.55,3.2);
          this.panX=p.x;this.panZ=p.z;this.clampPan();
          this.render();
          return {centeredOnPlayer:true,playerVisible:true,targetVisible:true,panX:this.panX,panZ:this.panZ,zoom:this.zoom};
        }
        // 2. 稍远但在最小缩放可同屏容纳时，取中点让旅人与目标同时可见
        const zPair=Math.min(
          dx>0?(halfW*2)/(base*dx):3.2,
          dz>0?(halfH*2)/(base*dz):3.2
        );
        if(zPair>=.55){
          this.zoom=clamp(zPair,.55,1.15);
          this.panX=(p.x+target.x)*.5;
          this.panZ=(p.z+target.z)*.5;
          this.clampPan();
          const [px,py]=this.toScreen(p.x,p.z,m);
          const [tx,ty]=this.toScreen(target.x,target.z,m);
          const playerVisible=px>=8&&px<=m.width-8&&py>=8&&py<=m.height-8;
          const targetVisible=tx>=8&&tx<=m.width-8&&ty>=8&&ty<=m.height-8;
          this.render();
          return {centeredOnPlayer:false,playerVisible,targetVisible,panX:this.panX,panZ:this.panZ,zoom:this.zoom};
        }
      }
    }

    // 3. 无激活目标或目标相距较远（如万棵远日或跨区）：精准居中旅人
    this.centerOn(p.x,p.z,Math.max(this.zoom,1.15));
    this.render();
    let targetVisible=false;
    if(target&&Number.isFinite(target.x)&&Number.isFinite(target.z)){
      const [tx,ty]=this.toScreen(target.x,target.z,m);
      targetVisible=tx>=8&&tx<=m.width-8&&ty>=8&&ty<=m.height-8;
    }
    return {centeredOnPlayer:true,playerVisible:true,targetVisible,panX:this.panX,panZ:this.panZ,zoom:this.zoom};
  }
  updateRegionScrollCues(){
    const bar=this.regionBar;if(!bar)return;
    const overflow=bar.scrollWidth>bar.clientWidth+2;
    const canLeft=overflow&&bar.scrollLeft>2;
    const canRight=overflow&&bar.scrollLeft+bar.clientWidth<bar.scrollWidth-2;
    if(this.regPrev){this.regPrev.hidden=!overflow;this.regPrev.disabled=!canLeft;}
    if(this.regNext){this.regNext.hidden=!overflow;this.regNext.disabled=!canRight;}
    if(this.regionWrap){
      this.regionWrap.classList.toggle('can-left',canLeft);
      this.regionWrap.classList.toggle('can-right',canRight);
    }
  }
  bindUI(){
    const closeBtn=document.getElementById('closeMap');
    if(closeBtn)closeBtn.onclick=()=>this.close();
    const shade=document.getElementById('mapShade');
    if(shade)shade.onclick=()=>this.close();
    const recenter=document.getElementById('mapCenter');
    if(recenter)recenter.onclick=()=>this.centerOnPlayerAndTarget();
    const dropPin=document.getElementById('mapDropPin');
    if(dropPin)dropPin.onclick=()=>{this.dropWaypointHere();this.render();this.renderCard();if(this.listOpen)this.renderList();};
    const openCal=document.getElementById('mapToCalendar');
    if(openCal)openCal.onclick=()=>{this.close();this.app.openAtlas?.();};
    const openAcademy=document.getElementById('mapToAcademy');
    if(openAcademy)openAcademy.onclick=()=>{this.close();this.park?.teleportToAcademyPlace?.('waterside-academy');};
    if(this.listToggle)this.listToggle.onclick=()=>{
      this.listOpen=!this.listOpen;
      this.listToggle.setAttribute('aria-pressed',String(this.listOpen));
      if(this.listPane)this.listPane.hidden=!this.listOpen;
      if(this.listOpen)this.renderList();
    };
    if(this.dayGo&&this.daySelect){
      const jump=()=>{if(this.daySelect.value)this.focusDay(this.daySelect.value);};
      this.dayGo.onclick=jump;
      this.daySelect.onchange=jump;
    }
    if(this.miniWrap)this.miniWrap.onclick=()=>this.toggle();

    if(this.filters){
      this.filters.querySelectorAll('button[data-filter]').forEach(btn=>{
        btn.onclick=()=>{
          this.filter=btn.dataset.filter;
          this._syncFilterButtons();
          const items=this.filteredEntries();
          if(items.length&&!items.some(e=>e.id===this.selected))this.selected=items[0].id;
          this.render();this.renderCard();if(this.listOpen)this.renderList();
        };
      });
    }
    if(this.regionBar){
      this.regionBar.querySelectorAll('button[data-region]').forEach(btn=>{
        btn.onclick=()=>{
          const rid=btn.dataset.region;
          if(rid!=='all'&&this.regionFilter===rid){
            this.focusRegion('all',false);
          }else{
            this.focusRegion(rid,false);
          }
        };
        btn.ondblclick=()=>{
          const rid=btn.dataset.region;
          if(rid&&rid!=='all')this.focusRegion(rid,true);
        };
      });
      this.regionBar.addEventListener('scroll',()=>this.updateRegionScrollCues(),{passive:true});
    }
    if(this.regPrev&&this.regionBar){
      this.regPrev.onclick=()=>{
        this.regionBar.scrollBy({left:-140,behavior:'smooth'});
        setTimeout(()=>this.updateRegionScrollCues(),180);
      };
    }
    if(this.regNext&&this.regionBar){
      this.regNext.onclick=()=>{
        this.regionBar.scrollBy({left:140,behavior:'smooth'});
        setTimeout(()=>this.updateRegionScrollCues(),180);
      };
    }
    if(typeof ResizeObserver!=='undefined'&&this.canvasWrap){
      this._ro=new ResizeObserver(()=>{if(this.open){this.updateRegionScrollCues();this.scheduleRender();}});
      this._ro.observe(this.canvasWrap);
    }
    window.addEventListener('resize',()=>{if(this.open){this.updateRegionScrollCues();this.scheduleRender();}});
    if(this.canvas){
      if(this.canvas.tabIndex<0)this.canvas.tabIndex=0;
      this.canvas.onpointerdown=e=>{
        if(e.button!==0)return;
        this.canvas.setPointerCapture(e.pointerId);
        this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      };
      this.canvas.onpointermove=e=>{
        if(!this.drag||this.drag.id!==e.pointerId){
          if(!this.open)return;
          const hit=this._groupAt(e)||this._hitTest(e);
          const nextHover=hit?hit.id:null;
          const regHit=!hit?this._hitTestRegion(e):null;
          this.canvas.style.cursor=(nextHover||regHit)?'pointer':'grab';
          if(nextHover!==this.hovered){
            this.hovered=nextHover;
            this.scheduleRender();
          }
          return;
        }
        const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;
        if(!this.drag.moved&&Math.hypot(dx,dy)<4)return;
        this.drag.moved=true;this.drag.x=e.clientX;this.drag.y=e.clientY;
        const scale=this.viewScale();
        this.panX-=dx/scale;this.panZ-=dy/scale;
        this.clampPan();
        this.scheduleRender();
      };
      this.canvas.onpointerleave=()=>{
        if(this.hovered){this.hovered=null;this.canvas.style.cursor='';this.scheduleRender();}
      };
      this.canvas.onpointerup=e=>{
        if(!this.drag||this.drag.id!==e.pointerId)return;
        const wasClick=!this.drag.moved;
        this.drag=null;
        if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
        if(wasClick)this.pickAt(e);
      };
      this.canvas.ondblclick=e=>{
        if(!this.open||!this.park)return;
        if(this.listOpen||this._groupAt(e))return;
        const found=this._hitTest(e,28);
        if(found){
          this._teleportEntry(found);
          return;
        }
        const regId=this._hitTestRegion(e);
        if(regId)this.focusRegion(regId,true);
      };
      this.canvas.onpointercancel=()=>{this.drag=null;};
      const handleZoomKey=e=>{
        if(!this.open||e.ctrlKey||e.metaKey||e.altKey)return false;
        if(e.code==='Equal'||e.code==='NumpadAdd'||e.key==='+'||e.key==='='){
          e.preventDefault();
          this.zoom=clamp(this.zoom*1.2,.28,3.2);
          this.scheduleRender();
          return true;
        }
        if(e.code==='Minus'||e.code==='NumpadSubtract'||e.key==='-'){
          e.preventDefault();
          this.zoom=clamp(this.zoom/1.2,.28,3.2);
          this.scheduleRender();
          return true;
        }
        return false;
      };
      this.canvas.onkeydown=e=>{
        if(!this.open)return;
        if(handleZoomKey(e))return;
        if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.code)){
          e.preventDefault();
          const items=this.filteredEntries().filter(it=>!(it.kind==='waypoint'&&it.missing));
          if(!items.length)return;
          const idx=items.findIndex(it=>it.id===this.selected);
          const step=(e.code==='ArrowRight'||e.code==='ArrowDown')?1:-1;
          const next=items[(idx+step+items.length)%items.length];
          this.selected=next.id;this._userSelectedId=next.id;this.hovered=next.id;
          this.centerOn(next.x,next.z);this.render();this.renderCard();
        }else if(e.code==='Home'){
          e.preventDefault();this.centerOnPlayerAndTarget();
        }else if(e.code==='Enter'){
          e.preventDefault();this.card?.querySelector('.action')?.focus({preventScroll:true});
        }
      };
      if(this.modal){
        this.modal.addEventListener('keydown',e=>{
          if(!this.open||e.target===this.canvas)return;
          handleZoomKey(e);
        });
      }
      this.canvas.addEventListener('wheel',e=>{
        e.preventDefault();
        this.zoom=clamp(this.zoom*(e.deltaY<0?1.16:.86),.28,3.2);
        this.scheduleRender();
      },{passive:false});
    }
  }
  scheduleRender(){
    if(!this.open||this._raf)return;
    this._raf=requestAnimationFrame(()=>{this._raf=0;this.render();});
  }
  entries(){
    this._syncProjections();
    const p=this.park,sm=p?.sanctuaries;
    const isEmpty=!p||!p.total||!p.map?.days?.length;
    const list=[
      {id:'home',kind:'hub',region:'valley',name:'林地入口',mood:'地标',x:0,z:0,y:0,elevY:0,sky:0,discovered:true,
        desc:isEmpty
          ?'你的第一片林地从这里开始。专注满 25 分钟种下第一棵树后，树林会沿主路向北生长；也可以自由探索十大开放世界区域与十二秘境。'
          :'从这里沿林径向北，经过木屋和自己的树林，再往前可到十二秘境。',
        visit:{x:0,z:0,yaw:.12,pitch:.03}},
      {id:'hut',kind:'hub',region:'valley',name:'林间木屋',mood:'治愈',x:dwellings.hut.x,z:dwellings.hut.z,y:1.5,elevY:1.5,sky:0,discovered:true,
        desc:'温暖壁炉、热茶与打盹的橘猫都在这里，随时可推门歇脚。',visit:{x:-8.9,z:-21.5,yaw:-.35,pitch:.16}}
    ];
    if(p?.garden?.enabled)list.push({id:'future',kind:'hub',region:'coast',name:'未来林地',mood:'地标',x:162,z:48,y:.65,elevY:.65,sky:0,discovered:true,
      desc:uiText('从海滨码头沿桥步行，或飞抵苗圃按 F 降落。靠近盆栽、书桌和时光桥按 E。'),visit:{x:162,z:52.44,yaw:0,pitch:-.16}});
    if(p&&p.total>=50)list.push({id:'bridge',kind:'hub',region:'valley',name:'溪流木桥',mood:'地标',x:track(21),z:-21,y:0,elevY:0,sky:0,discovered:true,
      desc:'拱形木桥横跨潺潺溪水，桥边可打水漂，入夜可放莲花河灯。',visit:{x:track(12),z:-12,yaw:-.07,pitch:-.01}});
    if(p&&p.total>=365)list.push({id:'lake',kind:'hub',region:'sakura',name:'湖畔观景台',mood:'美丽',x:-20,z:-55,y:.13,elevY:.13,sky:0,discovered:true,
      desc:'澄澈山谷湖泊，白天鹅与锦鲤轻游，可远眺雪山与晚霞。',visit:{x:-16.2,z:-55,yaw:-1.45,pitch:-.04}});
    if(p&&p.total>=1000)list.push({id:'library',kind:'hub',region:'bamboo',name:'个人图书馆',mood:'地标',x:dwellings.library.x,z:dwellings.library.z,y:1.6,elevY:1.6,sky:0,discovered:true,
      desc:'珍藏历年三行日志与日报周报月报的静谧木构书馆。',visit:{x:12.64,z:-52.35,yaw:.30,pitch:.14}});

    const seenIds=new Set(list.map(e=>e.id));
    for(const d of sanctuaryDefs){
      if(!d||seenIds.has(d.id))continue;
      seenIds.add(d.id);
      list.push({
        id:d.id,kind:'sanctuary',region:d.region||LEGACY_REGION_OF[d.id]||'valley',
        name:d.name,mood:d.mood||'治愈',
        x:d.x,z:d.z,y:d.sky?d.y:0,elevY:d.y||0,sky:d.sky||0,
        discovered:!!sm?.discovered.has(d.id),
        desc:d.desc,hint:d.hint,visit:d.visit,def:d
      });
    }
    if(Array.isArray(REGION_LANDMARK_DEFS)){
      for(const d of REGION_LANDMARK_DEFS){
        if(!d||seenIds.has(d.id))continue;
        seenIds.add(d.id);
        list.push({
          id:d.id,kind:'landmark',region:d.region||'valley',
          name:d.name,mood:d.mood||'治愈',
          x:d.x,z:d.z,y:d.sky?(d.y||33.5):(d.y||0),elevY:d.y||0,sky:d.sky||0,
          discovered:!!sm?.discovered.has(d.id),
          desc:d.desc||'',hint:d.hint||'',visit:d.visit,def:d
        });
      }
    }

    const ctx=this._locContext();
    for(const wp of this.waypoints){
      if(!wp)continue;
      const proj=projectWaypoint(wp,ctx);
      const y=Number.isFinite(proj.y)&&(proj.y!==0||!proj.sky)
        ?proj.y:(proj.sky===2?38.5:proj.sky===1?27.5:0);
      const pendingOp=this.pendingOps.get(wp.slot)?.op||null;
      const wpReg=proj.regionId||wp.regionId||getRegionAt?.(proj.x,proj.z,y)?.id||'valley';
      list.push({
        id:'wp_'+wp.slot,kind:'waypoint',region:wpReg,slot:wp.slot,name:wp.name,mood:'信标',
        x:proj.x,z:proj.z,y,elevY:y,sky:proj.sky,skyId:proj.skyId||wp.skyId||null,anchor:wp.anchor,
        date:proj.date||wp.date||null,
        placeLabel:proj.placeLabel||wp.placeLabel,
        ok:proj.ok,missing:!!proj.missing,missingReason:proj.reason||'',
        missingMessage:proj.message||'',fallback:proj.fallback||null,
        pendingOp,discovered:true,
        desc:proj.missing
          ?(proj.message||'这一天的林地已变化，原日期已不存在，可前往林地入口或收回此风铃。')
          :('位于「'+(proj.placeLabel||wp.placeLabel||'林间')+'」的归途风铃，可一键返回此层风景。'),
        visit:{x:proj.x,z:proj.z,yaw:proj.yaw||0,pitch:proj.pitch??.02,sky:proj.sky}
      });
    }
    if(this.selectedDay){
      const sd=this.selectedDay;
      list.push({
        id:'day_'+sd.day,kind:'day',region:'valley',day:sd.day,name:dateText(sd.day)+'的林地',mood:'日期',
        x:sd.x,z:sd.z,y:0,elevY:0,sky:0,discovered:true,
        desc:sd.day+' 共种下 '+sd.count+' 棵工作树，可直达当日树牌。',
        visit:{x:sd.x,z:sd.z,yaw:0,pitch:.05}
      });
    }
    // v1.33 可选轻度户外活动入口标点：仅在活动启用且水域有效未结冰时展示码头/栈台（绝不指向冰面、干地或空气）
    if(p&&this.app?.leisureEnabled!==false){
      const dockAvail=getWaterAvailability(p,'cove-dock');
      if(dockAvail.available&&!dockAvail.isFrozen){
        const sg=LEISURE_ANCHORS['cove-dock'].safeGround;
        list.push({
          id:'leisure-cove-dock',kind:'leisure',region:'sakura',name:'樱湾木码头 · 划船',mood:'活动',
          x:sg.x,z:sg.z,y:sg.y,elevY:sg.y,sky:0,discovered:true,
          desc:'0 棵树即可前往樱花西湾登舟轻划，沿岸绕芦苇短航，一键安全靠岸。',
          visit:{x:sg.x,z:sg.z,yaw:sg.yaw,pitch:-.06}
        });
      }
      const pierAvail=getWaterAvailability(p,'angling-pier');
      if(pierAvail.available&&!pierAvail.isFrozen){
        const sg=LEISURE_ANCHORS['angling-pier'].safeGround;
        list.push({
          id:'leisure-angling-pier',kind:'leisure',region:'sakura',name:'樱湾观鱼栈台 · 观鱼垂钓',mood:'活动',
          x:sg.x,z:sg.z,y:sg.y,elevY:sg.y,sky:0,discovered:true,
          desc:'在樱花湖湾静赏游动锦鲤，支持零等待纯观鱼与轻垂钓，随时收竿。',
          visit:{x:sg.x,z:sg.z,yaw:sg.yaw,pitch:-.08}
        });
      }
      const bikeSg=LEISURE_ANCHORS['bike-stand'].safeGround;
      list.push({
        id:'leisure-bike-stand',kind:'leisure',region:'valley',name:'木屋单车架 · 林间骑行',mood:'活动',
        x:bikeSg.x,z:bikeSg.z,y:bikeSg.y,elevY:bikeSg.y,sky:0,discovered:true,
        desc:'从木屋旁出发沿「木屋 → 竹缘 → 湖岸」轻骑环线，支持自动巡航与随时下车。',
        visit:{x:bikeSg.x,z:bikeSg.z,yaw:bikeSg.yaw,pitch:.02}
      });
    }
    return list;
  }
  _buildBeaconCandidate(){
    const p=this.park;
    if(!p)return {error:'场景尚未就绪'};
    if(p.indoor)return {error:'请走到户外林间再安放「归途风铃」'};
    const sky=p.skyPlace==='skybridge'?2:(p.skyPlace==='skyisland'||p.skyPlace==='cloudchain')?1:0;
    let x=p.x,z=p.z;
    if(p.flight.active){
      const safe=p.findSafeStand(p.x,p.z);
      x=safe.x;z=safe.z;
    }
    // 禁止落入水面、墙体、越界或上升风柱正中心
    if(!sky&&!p.canStand(x,z)){
      const safe=p.findSafeStand(x,z);
      if(!p.canStand(safe.x,safe.z))return {error:'当前位置不可站立，请移至平缓地面再立归途铃'};
      x=safe.x;z=safe.z;
    }
    const allUpdrafts=Array.isArray(OPEN_WORLD_UPDRAFTS)?[...updraftDefs,...OPEN_WORLD_UPDRAFTS]:updraftDefs;
    if(!sky&&allUpdrafts.some(u=>Math.hypot(x-u.x,z-u.z)<2.1)){
      return {error:'距离上升风柱中心太近，请稍移几步再立归途铃'};
    }
    const sanc=p.sanctuaries?.placeAt(x,p.y,z);
    const regionId=getRegionAt?.(x,z,p.y)?.id||null;
    const built=buildWaypointAnchor({
      x,y:p.y,z,sky,skyPlace:p.skyPlace,
      placeId:sanc&&!sanc.sky?sanc.id:null,
      regionId
    },this._locContext());
    if(!built.ok){
      return {error:built.reason||'当前坐标超出归途风铃可保存范围，未能安放'};
    }
    return {...built,fromAir:p.flight.active};
  }
  _teleportEntry(item){
    const p=this.park;
    if(!p||!item)return false;
    if(item.kind==='sanctuary'||item.kind==='landmark'){
      this.close();p.teleportToPlace(item.id);return true;
    }
    if(item.kind==='hub'){
      this.close();p.teleportToHub(item.id);return true;
    }
    if(item.kind==='waypoint'){
      if(this.pendingOps.has(item.slot)){
        p.events.notice?.('该风铃正在保存处理中，请稍候');return false;
      }
      this.close();
      if(item.missing){
        p.teleportToHub('home');
        p.events.notice?.(item.missingMessage||'这一天的林地已变化，已带你回到林地入口');
        return true;
      }
      return this._teleportToWaypoint(item.slot);
    }
    if(item.kind==='day'){
      this.close();
      p.teleportTransition(()=>p.visit(item.day),'已抵达 '+item.name);
      return true;
    }
    if(item.kind==='leisure'&&item.visit){
      this.close();
      p.teleportToCoords(item.visit.x,item.visit.z,item.visit.yaw||0,item.visit.pitch??0,0);
      return true;
    }
    return false;
  }
  _teleportToWaypoint(slot){
    const p=this.park;
    if(!p||slot<0||slot>2)return false;
    if(this.pendingOps.has(slot)){
      p.events.notice?.('该风铃正在保存处理中，请稍候');
      return false;
    }
    this._syncProjections();
    const wp=this.waypoints[slot];
    if(!wp)return false;
    const proj=projectWaypoint(wp,this._locContext());
    if(!proj.ok||proj.missing){
      p.events.notice?.(proj.message||'这一天的林地已变化，原日期已不存在');
      return false;
    }
    p.teleportToCoords(proj.x,proj.z,proj.yaw||0,proj.pitch??.02,proj.skyId||proj.sky);
    if(proj.edgeAdjusted){
      const edgeNotice='原落点贴近平台边缘，已自动调整至最近安全边界';
      p.events.notice?.(edgeNotice);
      if(!p.soft&&typeof setTimeout==='function'&&typeof document!=='undefined'&&document.getElementById('warpVeil')){
        const seq=p._warpSeq;
        setTimeout(()=>{
          if(p._warpSeq===seq)p.events.notice?.('风铃清鸣 · 已回到安全边界（原落点已微调）');
        },260);
      }
    }
    return true;
  }
  dropWaypointHere(slotOverride=null){
    const p=this.park;
    this._syncProjections();
    const cand=this._buildBeaconCandidate();
    if(cand.error){
      p?.events.notice?.(cand.error);
      return {ok:false,reason:cand.error};
    }
    const freeSlot=this.waypoints.findIndex((w,i)=>!w&&!this.pendingOps.has(i));
    if(slotOverride===null&&freeSlot<0){
      if([0,1,2].every(i=>this.pendingOps.has(i))){
        const reason='归途风铃正在保存中，请稍候';
        p.events.notice?.(reason);
        return {ok:false,pending:true,reason};
      }
      // 三槽已满：绝不静默覆盖甲槽，交由用户明确选择替换哪一槽或取消
      this.pendingReplace=cand;
      if(!this.open)this.show();
      this.card?.classList.add('expanded');
      this.renderCard();
      p.events.notice?.('3 枚归途风铃已满，请在绘卷中选择要替换的槽位或取消');
      return {ok:false,needChoose:true};
    }
    const useSlot=slotOverride!==null?slotOverride:freeSlot;
    if(!Number.isInteger(useSlot)||useSlot<0||useSlot>2)return {ok:false,reason:'无效槽位'};
    // 单槽并发保护：待确认期间禁止重复提交同一槽位
    if(!this.app.preview&&this.pendingOps.has(useSlot)){
      const reason='该风铃槽位正在保存处理中，请稍候';
      p?.events.notice?.(reason);
      return {ok:false,pending:true,reason};
    }
    const ser=serializeWaypoint({
      slot:useSlot,x10:cand.x10,z10:cand.z10,sky:cand.sky,anchor:cand.anchor
    });
    if(!ser.ok){
      p?.events.notice?.(ser.reason||'归途风铃坐标校验失败');
      return {ok:false,reason:ser.reason};
    }
    this.pendingReplace=null;
    const prev=this.confirmedWaypoints[useSlot]?{...this.confirmedWaypoints[useSlot]}:null;
    const prevRaw=prev?.raw||null;
    const prevSourceWaypoints=(this.app.source?.waypoints||[]).slice();
    const prevPinned=this.pinned?.id==='wp_'+useSlot?{...this.pinned}:null;
    const hadCompass=!!(prevPinned&&p.props?.compass?.target?.id==='wp_'+useSlot);
    const next=this._withProjection(ser.parsed);

    this.waypoints[useSlot]=next;
    if(prevPinned){this.pinned=null;p.props?.clearCompass();}
    this.selected='wp_'+useSlot;

    if(this.app.preview){
      this.confirmedWaypoints[useSlot]=ser.parsed;
      p.delight?.burst(p.x,p.y-.4,p.z,'#ffe38e',22,{spread:1.1,up:1.4,gravity:.3,life:2.0,size:44,additive:true});
      p.events.sfx?.('chime',useSlot);
      p.events.notice?.('预览模式临时安放「'+SLOT_NAMES[useSlot]+'」（不写入个人存档）');
    }else if(p.events.waypointSet){
      const hasBridge=!!window.chrome?.webview;
      const reqId=hasBridge?this._nextReqId():'';
      if(hasBridge){
        this.pendingOps.set(useSlot,{
          reqId,sessionGen:this._currentSessionGen(),op:'set',slot:useSlot,
          prev,prevRaw,prevSourceWaypoints,prevPinned,hadCompass,
          next:ser.parsed,nextRaw:ser.raw
        });
      }else{
        this.confirmedWaypoints[useSlot]=ser.parsed;
      }
      p.events.waypointSet(useSlot,ser.x10,ser.z10,ser.sky,ser.anchor,reqId);
      p.delight?.burst(p.x,p.y-.4,p.z,'#ffe38e',22,{spread:1.1,up:1.4,gravity:.3,life:2.0,size:44,additive:true});
      p.events.sfx?.('chime',useSlot);
      if(hasBridge)p.events.notice?.('正在保存「'+SLOT_NAMES[useSlot]+'」…');
      else p.events.notice?.('已安放「'+SLOT_NAMES[useSlot]+'」· '+next.placeLabel);
    }
    this.render();this.renderCard();if(this.listOpen)this.renderList();
    return {ok:true,slot:useSlot,raw:ser.raw,pending:this.pendingOps.has(useSlot),waypoint:next};
  }
  ackWaypoint(msg){
    if(!msg||typeof msg!=='object')return false;
    const p=this.park;
    const curGen=this._currentSessionGen();
    if(msg.sessionGen!=null&&msg.sessionGen!==curGen)return false;
    const srcRev=typeof this.app?.source?.revision==='number'?this.app.source.revision:null;
    if(msg.revision!=null&&srcRev!=null&&msg.revision<srcRev)return false;

    // 预览期间收到真实宿主回包：拒绝过期 revision 或无匹配的 reqId，仅允许进入预览前发出的未决请求同步后台 source
    if(this.app?.preview){
      if(msg.reqId!=null){
        if(!this._bgPendingReqs.has(msg.reqId))return false;
        this._bgPendingReqs.delete(msg.reqId);
      }else if(this._bgPendingReqs.size===0){
        return false;
      }
      if(Array.isArray(msg.waypoints)&&this.app.source){
        this.app.source.waypoints=msg.waypoints.slice();
      }
      return false;
    }

    const slot=Number(msg.slot);
    const hasValidSlot=Number.isInteger(slot)&&slot>=0&&slot<=2;
    const pending=hasValidSlot?this.pendingOps.get(slot):null;

    // 请求匹配：忽略过期或重复的 reqId；兼容不带 reqId 的旧式模拟宿主（如 边界观察.cjs）
    if(msg.reqId!=null){
      if(!pending||pending.reqId!==msg.reqId)return false;
    }else if(pending){
      if(msg.op&&pending.op&&msg.op!==pending.op)return false;
    }
    if(pending&&pending.sessionGen!==curGen){
      if(hasValidSlot)this.pendingOps.delete(slot);
      return false;
    }

    if(hasValidSlot)this.pendingOps.delete(slot);

    const op=msg.op||pending?.op||'';
    if(msg.ok){
      if(Array.isArray(msg.waypoints)){
        this._applyWaypointRawList(msg.waypoints,true);
        this._syncAppSource(msg.waypoints);
      }else if(hasValidSlot){
        if(op==='del'){
          this.confirmedWaypoints[slot]=null;
          this.waypoints[slot]=null;
        }else{
          const rawStr=typeof msg.raw==='string'?msg.raw:pending?.nextRaw;
          const parsed=rawStr?parseWaypoint(rawStr):(pending?.next||null);
          this.confirmedWaypoints[slot]=parsed;
          this.waypoints[slot]=parsed?this._withProjection(parsed):null;
        }
        this._syncAppSource(this._serializeConfirmedList());
      }
      this._syncPinnedTarget();
      if(op==='del'){
        if(hasValidSlot&&this.selected==='wp_'+slot)this.selected=null;
        const delName=pending?.prev?.name||(hasValidSlot?SLOT_NAMES[slot]:'归途风铃');
        p?.events.notice?.('已收回「'+delName+'」');
      }else if(op==='set'){
        const wp=hasValidSlot?this.waypoints[slot]:null;
        p?.events.notice?.('已保存「'+(wp?.name||SLOT_NAMES[slot])+'」· '+(wp?.placeLabel||'林间风景处'));
      }
      if(this.open){this.render();this.renderCard();if(this.listOpen)this.renderList();}
      return true;
    }

    // 后端拒绝或写入失败：同步回滚槽位、app.source.waypoints 与引路状态，绝不假报成功
    if(Array.isArray(msg.waypoints)){
      this._applyWaypointRawList(msg.waypoints,true);
      this._syncAppSource(msg.waypoints);
    }else if(hasValidSlot&&pending){
      this.confirmedWaypoints[slot]=pending.prev;
      this.waypoints[slot]=pending.prev?this._withProjection(pending.prev):null;
      this._syncAppSource(this._serializeConfirmedList());
    }else if(hasValidSlot&&typeof msg.raw==='string'){
      const parsed=parseWaypoint(msg.raw);
      this.confirmedWaypoints[slot]=parsed;
      this.waypoints[slot]=parsed?this._withProjection(parsed):null;
      this._syncAppSource(this._serializeConfirmedList());
    }
    if(pending?.prevPinned&&hasValidSlot&&this.waypoints[slot]&&!this.waypoints[slot].missing){
      const w=this.waypoints[slot];
      this.pinned={...pending.prevPinned,x:w.x,y:w.sky?w.y:1.5,z:w.z,sky:w.sky};
      if(pending.hadCompass&&p?.props&&!p.indoor)p.props.activateCompass(this.pinned);
    }
    this._syncPinnedTarget();
    if(hasValidSlot&&this.selected==='wp_'+slot&&!this.waypoints[slot])this.selected=null;
    const fallbackReason=op==='del'?'未能收回归途风铃，已恢复原信标':'归途风铃未能保存，已恢复原状态';
    p?.events.notice?.(msg.reason||fallbackReason);
    if(this.open){this.render();this.renderCard();if(this.listOpen)this.renderList();}
    return true;
  }
  removeWaypoint(slot){
    if(!Number.isInteger(slot)||slot<0||slot>2||!this.waypoints[slot])return {ok:false,reason:'槽位为空'};
    if(!this.app.preview&&this.pendingOps.has(slot)){
      const reason='该风铃槽位正在处理中，请稍候';
      this.park?.events.notice?.(reason);
      return {ok:false,pending:true,reason};
    }
    const prev=this.confirmedWaypoints[slot]?{...this.confirmedWaypoints[slot]}:{...this.waypoints[slot]};
    const name=prev.name||SLOT_NAMES[slot];
    const prevSourceWaypoints=(this.app.source?.waypoints||[]).slice();
    const prevPinned=this.pinned?.id==='wp_'+slot?{...this.pinned}:null;
    const hadCompass=!!(prevPinned&&this.park?.props?.compass?.target?.id==='wp_'+slot);

    if(prevPinned){this.pinned=null;this.park?.props?.clearCompass();}

    if(this.app.preview){
      this.confirmedWaypoints[slot]=null;
      this.waypoints[slot]=null;
      if(this.selected==='wp_'+slot)this.selected=null;
      this.park?.events.notice?.('预览模式已收回「'+name+'」');
    }else if(window.chrome?.webview){
      const reqId=this._nextReqId();
      this.pendingOps.set(slot,{
        reqId,sessionGen:this._currentSessionGen(),op:'del',slot,
        prev,prevRaw:prev.raw||null,prevSourceWaypoints,prevPinned,hadCompass,
        next:null,nextRaw:null
      });
      this.park?.events.waypointDel?.(slot,reqId);
      // 宿主确认 ok:true 之前绝不报「已收回」
      this.park?.events.notice?.('正在收回「'+name+'」…');
    }else{
      this.confirmedWaypoints[slot]=null;
      this.waypoints[slot]=null;
      this.park?.events.waypointDel?.(slot,'');
      if(this.selected==='wp_'+slot)this.selected=null;
      this.park?.events.notice?.('已收回「'+name+'」');
    }
    this.render();this.renderCard();if(this.listOpen)this.renderList();
    return {ok:true,slot,pending:this.pendingOps.has(slot)};
  }
  toggle(){if(this.open)this.close();else this.show();}
  focusGarden(){
    if(!this.park?.garden?.enabled||this.app.inReplay||this.app.preview)return;
    if(!this.open)this.show();
    this.filter='all';this.regionFilter='coast';this._syncFilterButtons();this._syncRegionButtons();
    this.selected=this._userSelectedId='future';
    this.centerOn(143,40,2.7);this.render();this.renderCard();if(this.listOpen)this.renderList();
  }
  show(){
    if(!this.park||!this.modal)return;
    this.park.stopCinematic?.('map');
    this.app.closePanel?.();
    this.open=true;
    this.hovered=null;
    this.regionFilter='all';
    this._syncRegionButtons();
    this.park.keys.clear();
    this._syncProjections();
    this.populateTrailDays();
    this.modal.hidden=false;
    document.getElementById('hud').inert=true;
    document.getElementById('scene').inert=true;
    if(this.selectedDay&&this.selected==='day_'+this.selectedDay.day){
      this.panX=this.selectedDay.x;this.panZ=this.selectedDay.z;
      this.clampPan();
    }else if(this.park.z<-220){
      this.panX=this.park.x;this.panZ=this.park.z;
      this.clampPan();
    }else{
      this.fitOpenWorld();
    }
    if(!this.selected){
      const isEmpty=!this.park.total||!this.park.map?.days?.length;
      const cur=this.park.sanctuaries?.placeAt(this.park.x,this.park.y,this.park.z);
      if(cur){
        this.selected=cur.id;
      }else if(isEmpty){
        this.selected='home';
      }else{
        const reg=getRegionAt?.(this.park.x,this.park.z,this.park.y);
        this.selected=(reg&&REGION_PRIMARY_ENTRY[reg.id])||'meadow';
      }
    }
    this.renderCard();
    this.render();
    this.updateRegionScrollCues();
    requestAnimationFrame(()=>this.updateRegionScrollCues());
    if(this.listOpen)this.renderList();
    document.getElementById('closeMap')?.focus({preventScroll:true});
  }
  close(){
    if(!this.open)return;
    this.open=false;
    this.listOpen=false;
    if(this.listPane){this.listPane.hidden=true;this.listPane.replaceChildren();}
    this.listToggle?.setAttribute('aria-pressed','false');
    this.hovered=null;
    this.pendingReplace=null;
    if(this._raf){cancelAnimationFrame(this._raf);this._raf=0;}
    this.modal.hidden=true;
    document.getElementById('hud').inert=false;
    document.getElementById('scene').inert=false;
    document.getElementById('scene')?.focus({preventScroll:true});
  }
  canvasMetrics(){
    const el=this.canvasWrap||this.canvas;
    if(!el||typeof el.getBoundingClientRect!=='function'){
      const w=this._lastRect?.width||640,h=this._lastRect?.height||420;
      return {width:w,height:h,left:0,top:0};
    }
    const rect=el.getBoundingClientRect();
    const width=Math.max(10,rect.width),height=Math.max(10,rect.height);
    this._lastRect={width,height};
    return {width,height,left:rect.left,top:rect.top};
  }
  viewScale(metrics=null){
    const m=metrics||this.canvasMetrics();
    const base=Math.min(m.width/112,m.height/142);
    return Math.max(1.8,base)*this.zoom;
  }
  toScreen(wx,wz,metrics=null){
    const m=metrics||this.canvasMetrics();
    const s=this.viewScale(m);
    return [m.width*.5+(wx-this.panX)*s,m.height*.5+(wz-this.panZ)*s];
  }
  screenToWorld(mx,my,metrics=null){
    const m=metrics||this.canvasMetrics();
    const s=this.viewScale(m);
    return [this.panX+(mx-m.width*.5)/s,this.panZ+(my-m.height*.5)/s];
  }
  // 屏幕空间聚合只处理地点。日期林径、已选点与风铃继续使用各自的交互对象。
  _groupPlaces(items,toScreen,w,h,playerX,playerY){
    const fixed=[[playerX,playerY,16],[w-24,24,19]],candidates=[];
    const collapsed=new Set();
    this._placeGroups=[];
    if(this.zoom>=1.45)return collapsed;
    for(const item of items){
      if(item.missing)continue;
      const [x,y]=toScreen(item.x,item.z);
      if(x<-6||x>w+6||y<-6||y>h+6)continue;
      if(item.id===this.selected||item.id===this.pinned?.id||item.kind==='day'||item.kind==='waypoint'){
        fixed.push([x,y,12]);continue;
      }
      candidates.push({item,x,y});
    }
    // 合并最近的两组。按稳定顺序处理相同距离，拖动画面不会随悬停反复拆分。
    const nodes=candidates.map(o=>({x:o.x,y:o.y,items:[o.item]}));
    for(;;){
      let ia=-1,ib=-1,best=h<240?32:27;
      for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
        const a=nodes[i],b=nodes[j],d=Math.hypot(a.x-b.x,a.y-b.y);
        if(d<best){best=d;ia=i;ib=j;}
      }
      if(ia===-1)break;
      const a=nodes[ia],b=nodes.splice(ib,1)[0],f=b.items.length/(a.items.length+b.items.length);
      a.x+=(b.x-a.x)*f;a.y+=(b.y-a.y)*f;a.items.push(...b.items);
    }
    for(const n of nodes)if(n.items.length===1)fixed.push([n.x,n.y,8]);
    for(const n of nodes){
      if(n.items.length<2)continue;
      const ox=n.x,oy=n.y;
      let available=false;
      for(let k=0;k<=32;k++){
        const r=k===0?0:(k<=16?27:42);
        const x=clamp(ox+r*Math.cos(k*Math.PI/8),15,w-15),y=clamp(oy+r*Math.sin(k*Math.PI/8),15,h-15);
        if(fixed.some(([fx,fy,fr])=>Math.hypot(x-fx,y-fy)<fr+14))continue;
        n.x=x;n.y=y;available=true;break;
      }
      if(!available)continue;
      n.id='places:'+n.items.map(it=>it.id).join(',');
      n.ox=ox;n.oy=oy;
      this._placeGroups.push(n);fixed.push([n.x,n.y,15]);
      for(const it of n.items)collapsed.add(it.id);
    }
    return collapsed;
  }
  _groupAt(e){
    const m=this.canvasMetrics();
    return this._placeGroups?.find(g=>Math.hypot(g.x-(e.clientX-m.left),g.y-(e.clientY-m.top))<=14);
  }
  _expandGroup(group){
    if(!this.listPane)return;
    this.listOpen=true;this.listPane.hidden=false;
    this.listToggle?.setAttribute('aria-pressed','true');
    this.renderList(group.items);
    this.listPane.scrollTop=0;
    this.listPane.querySelector('.mlItem')?.focus({preventScroll:true});
  }
  _hitTest(e,radius=28){
    const m=this.canvasMetrics();
    const mx=e.clientX-m.left,my=e.clientY-m.top;
    if(this._groupAt(e))return null;
    let best=radius,found=null;
    for(const item of this.filteredEntries()){
      if(this._groupedIds?.has(item.id)||item.kind==='waypoint'&&item.missing)continue;
      const [sx,sy]=this.toScreen(item.x,item.z,m);
      const d=Math.hypot(sx-mx,sy-my);
      if(d<best){best=d;found=item;}
    }
    return found;
  }
  _hitTestRegion(e){
    const m=this.canvasMetrics();
    const mx=e.clientX-m.left,my=e.clientY-m.top;
    for(const b of this._regionLabelBoxes){
      if(mx>=b.x0&&mx<=b.x1&&my>=b.y0&&my<=b.y1)return b.id;
    }
    const [wx,wz]=this.screenToWorld(mx,my,m);
    for(const [cx,cz,rad] of CLOUD_SPOTS){
      if(Math.hypot(wx-cx,wz-cz)<=rad)return 'clouds';
    }
    // 地图北延处仍属于个人林径；按世界树实际边界接收石台、树心及首镜落点。
    if(wz< -235&&wz>=-this.worldLen()&&Math.abs(wx-track(-wz))<=50)return 'valley';
    if(wx<-185||wx>185||wz<-235||wz>120)return null;
    for(const rid of REGION_HIT_ORDER){
      const reg=REGION_MAP.get(rid);
      const b=reg?.bounds;
      if(b&&wx>=b[0]&&wx<=b[1]&&wz>=b[2]&&wz<=b[3])return rid;
    }
    return null;
  }
  pickAt(e){
    const group=this._groupAt(e);
    if(group){this._expandGroup(group);return;}
    const found=this._hitTest(e,28);
    if(found){
      this.selected=found.id;
      this._userSelectedId=found.id;
      this.render();this.renderCard();if(this.listOpen)this.renderList();
      return;
    }
    const regId=this._hitTestRegion(e);
    if(regId){
      this.focusRegion(regId,false);
    }else if(this.regionFilter!=='all'){
      this.focusRegion('all',false);
    }
  }
  filteredEntries(){
    let all=this.entries();
    if(this.regionFilter&&this.regionFilter!=='all'){
      all=all.filter(e=>e.region===this.regionFilter||e.kind==='waypoint'||e.kind==='day');
    }
    if(this.filter==='all')return all;
    if(this.filter==='信标')return all.filter(e=>e.kind==='waypoint');
    return all.filter(e=>e.mood===this.filter||e.kind==='hub'||e.kind==='day');
  }
  renderList(subset=null){
    if(!this.listPane)return;
    this.listPane.replaceChildren();
    const items=subset||this.filteredEntries();
    if(subset){
      const back=document.createElement('button');
      back.className='minor placeBack';back.textContent='‹ 返回地图　·　附近 '+items.length+' 处';
      back.onclick=()=>{this.listToggle.click();this.canvas.focus({preventScroll:true});};
      this.listPane.append(back);
    }
    if(!items.length){
      const empty=document.createElement('p');empty.textContent='当前筛选下暂无地点';this.listPane.append(empty);return;
    }
    const p=this.park;
    for(const item of items){
      const btn=document.createElement('button');
      btn.className='mlItem';
      if(item.id===this.selected)btn.setAttribute('aria-current','true');
      const left=document.createElement('span');
      const isExplore=item.kind==='sanctuary'||item.kind==='landmark';
      left.textContent=(isExplore&&!item.discovered?'◇ ':item.kind==='landmark'?'✦ ':'● ')+item.name;
      const right=document.createElement('small');
      const regName=REGION_MAP.get(item.region)?.name||'';
      if(item.kind==='waypoint'&&item.missing){
        right.textContent=item.mood+' · 已变化';
      }else{
        const dist=Math.round(Math.hypot(item.x-p.x,item.z-p.z));
        right.textContent=(regName?regName+' · ':'')+item.mood+' · '+dist+'m';
      }
      btn.append(left,right);
      btn.onclick=()=>{
        this.selected=item.id;
        this._userSelectedId=item.id;
        if(!(item.kind==='waypoint'&&item.missing))this.centerOn(item.x,item.z);
        this.listOpen=false;
        this.listToggle?.setAttribute('aria-pressed','false');
        this.listPane.hidden=true;
        this.render();this.renderCard();
        this.card?.querySelector('.action')?.focus({preventScroll:true});
      };
      this.listPane.append(btn);
    }
  }
  _drawCoastAndOcean(ctx,toS,W,H,sc,night,dusk){
    const pts=Array.isArray(COASTLINE_POINTS)&&COASTLINE_POINTS.length>=2
      ?COASTLINE_POINTS.map(ptXZ)
      :(()=>{
        const arr=[];
        for(let z=-16;z<=150;z+=12){
          const x=typeof coastShoreX==='function'?coastShoreX(z):130;
          arr.push([x,z]);
        }
        return arr;
      })();
    const first=pts[0],last=pts[pts.length-1];
    const farEastX=Math.max(460,first[0]+280);
    const farSouthZ=Math.max(260,last[1]+100);
    const neTail=[farEastX,first[1]-26];
    const swTail=[last[0]-58,farSouthZ];
    // 1. 蔚蓝海域填充（沿东北岬角自然延展至东南外海，无硬直角裁切）
    ctx.save();
    ctx.beginPath();
    const [nx,ny]=toS(neTail[0],neTail[1]);
    ctx.moveTo(nx,ny);
    const [cpx,cpy]=toS(first[0]+75,first[1]-22);
    const [fx,fy]=toS(first[0],first[1]);
    ctx.quadraticCurveTo(cpx,cpy,fx,fy);
    for(let i=1;i<pts.length;i++){
      const [sx,sy]=toS(pts[i][0],pts[i][1]);
      ctx.lineTo(sx,sy);
    }
    const [lx,ly]=toS(swTail[0],swTail[1]);
    const [seX,seY]=toS(farEastX,farSouthZ);
    ctx.lineTo(lx,ly);
    ctx.lineTo(seX,seY);
    ctx.closePath();
    const [shoreMidX,shoreMidY]=toS(132,34);
    const [deepX,deepY]=toS(240,104);
    const seaGrd=ctx.createLinearGradient(shoreMidX,shoreMidY,deepX,deepY);
    if(night){
      seaGrd.addColorStop(0,'rgba(44,108,152,0.72)');
      seaGrd.addColorStop(1,'rgba(16,46,82,0.92)');
    }else if(dusk){
      seaGrd.addColorStop(0,'rgba(68,142,174,0.68)');
      seaGrd.addColorStop(1,'rgba(36,72,118,0.88)');
    }else{
      seaGrd.addColorStop(0,'rgba(82,196,216,0.66)');
      seaGrd.addColorStop(0.45,'rgba(42,146,188,0.76)');
      seaGrd.addColorStop(1,'rgba(22,94,142,0.90)');
    }
    ctx.fillStyle=seaGrd;
    ctx.fill();

    // 轻柔海浪纹
    ctx.clip();
    ctx.strokeStyle=night?'rgba(166,220,248,0.16)':'rgba(218,248,255,0.22)';
    ctx.lineWidth=1.1;
    for(let row=0;row<8;row++){
      const wx=146+row*22,wz=-4+row*18;
      const [rx,ry]=toS(wx,wz);
      if(rx<-40||rx>W+40||ry<-40||ry>H+40)continue;
      ctx.beginPath();
      ctx.moveTo(rx-12,ry);
      ctx.quadraticCurveTo(rx-4,ry-3.5,rx+4,ry);
      ctx.quadraticCurveTo(rx+12,ry+3.5,rx+20,ry);
      ctx.stroke();
    }
    ctx.restore();

    // 2. 金色沙滩带与白色浪花海岸线
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    ctx.moveTo(nx,ny);
    ctx.quadraticCurveTo(cpx,cpy,fx,fy);
    for(let i=1;i<pts.length;i++){
      const [sx,sy]=toS(pts[i][0],pts[i][1]);
      ctx.lineTo(sx,sy);
    }
    ctx.lineTo(lx,ly);
    ctx.strokeStyle=night?'rgba(186,166,126,0.28)':'rgba(242,216,154,0.44)';
    ctx.lineWidth=Math.max(4.5,sc*9.2);
    ctx.stroke();

    ctx.strokeStyle=night?'rgba(186,232,250,0.48)':'rgba(236,252,255,0.78)';
    ctx.lineWidth=Math.max(1.5,sc*1.5);
    ctx.stroke();
    ctx.restore();
  }
  _drawRegionsBackdrop(ctx,toS,W,H,sc,night,dusk){
    if(!Array.isArray(REGION_DEFS))return;
    for(const reg of REGION_DEFS){
      if(!reg||reg.id==='clouds')continue;
      const b=reg.bounds||[-40,40,-40,40];
      const cx=(b[0]+b[1])*.5,cz=(b[2]+b[3])*.5;
      const rx=Math.max(24,(b[1]-b[0])*.56),rz=Math.max(24,(b[3]-b[2])*.56);
      const [sx,sy]=toS(cx,cz);
      const srx=rx*sc,srz=rz*sc;
      if(sx+srx<-20||sx-srx>W+20||sy+srz<-20||sy-srz>H+20)continue;

      const isActive=this.regionFilter===reg.id;
      const baseAlpha=isActive?(night?.34:.40):(night?.17:dusk?.19:.23);
      ctx.save();
      ctx.translate(sx,sy);
      ctx.scale(1,srz/Math.max(1,srx));
      const rg=ctx.createRadialGradient(0,0,srx*.08,0,0,srx);
      rg.addColorStop(0,hexToRgba(reg.color,baseAlpha));
      rg.addColorStop(.68,hexToRgba(reg.color,baseAlpha*.52));
      rg.addColorStop(1,hexToRgba(reg.color,0));
      ctx.fillStyle=rg;
      ctx.beginPath();ctx.arc(0,0,srx,0,Math.PI*2);ctx.fill();

      // 高地等高线（雪山温泉 / 古老遗迹 / 金秋高原）
      if(reg.id==='hotspring'||reg.id==='ruins'||reg.id==='autumn'){
        ctx.strokeStyle=hexToRgba(reg.color,isActive?.52:.24);
        ctx.lineWidth=1.0;
        ctx.beginPath();ctx.arc(0,0,srx*.58,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.arc(0,0,srx*.34,0,Math.PI*2);ctx.stroke();
      }
      if(isActive){
        ctx.strokeStyle=hexToRgba(reg.color,.78);
        ctx.lineWidth=1.6;ctx.setLineDash([6,4]);
        ctx.beginPath();ctx.arc(0,0,srx*.84,0,Math.PI*2);ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 云上群岛柔雾云环
    const cloudSpots=CLOUD_SPOTS;
    const cloudActive=this.regionFilter==='clouds';
    for(const [wx,wz,rad] of cloudSpots){
      const [sx,sy]=toS(wx,wz);
      const sr=rad*sc;
      if(sx+sr<-16||sx-sr>W+16||sy+sr<-16||sy-sr>H+16)continue;
      ctx.save();
      ctx.strokeStyle=cloudActive?'rgba(202,234,255,0.72)':'rgba(176,216,248,0.28)';
      ctx.lineWidth=cloudActive?1.8:1.1;ctx.setLineDash([4,4]);
      ctx.beginPath();ctx.arc(sx,sy,sr,0,Math.PI*2);ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }
  render(){
    if(!this.open||!this.canvas||!this.ctx)return;
    const p=this.park;if(!p)return;
    this._syncProjections();
    const m=this.canvasMetrics();
    const dpr=Math.min(devicePixelRatio||1,2);
    const W=Math.round(m.width),H=Math.round(m.height);
    const pw=Math.max(1,Math.round(W*dpr)),ph=Math.max(1,Math.round(H*dpr));
    if(this.canvas.width!==pw||this.canvas.height!==ph){
      this.canvas.width=pw;this.canvas.height=ph;
    }
    const ctx=this.ctx;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const sc=this.viewScale(m);
    const toS=(wx,wz)=>[m.width*.5+(wx-this.panX)*sc,m.height*.5+(wz-this.panZ)*sc];
    const visSMin=Math.max(-132,Math.floor(-(this.panZ+H/(2*sc))-16));
    const visSMax=Math.min(Math.max(240,this.worldLen()+10),Math.ceil(-(this.panZ-H/(2*sc))+16));

    // 1. 底色
    const night=p.light===4,dusk=p.light===3,winter=p.season===4;
    const bgA=night?'#111f32':dusk?'#2b2231':winter?'#1d3140':'#152e26';
    const bgB=night?'#0b1524':dusk?'#1d1622':winter?'#142330':'#0e211b';
    const grd=ctx.createRadialGradient(W*.5,H*.45,20,W*.5,H*.5,Math.max(W,H)*.75);
    grd.addColorStop(0,bgA);grd.addColorStop(1,bgB);
    ctx.fillStyle=grd;ctx.fillRect(0,0,W,H);

    // 2. 可见区域经纬网格（40m 与开放世界区块同频，O(可见行数)）
    ctx.strokeStyle=night?'rgba(166,204,244,0.055)':'rgba(218,242,212,0.055)';
    ctx.lineWidth=1;
    for(let x=-200;x<=200;x+=40){
      const [sx]=toS(x,0);
      if(sx>=-2&&sx<=W+2){ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx,H);ctx.stroke();}
    }
    const sGridStart=Math.floor(visSMin/40)*40;
    for(let s=sGridStart;s<=visSMax;s+=40){
      const [,sy]=toS(0,-s);
      if(sy>=-2&&sy<=H+2){ctx.beginPath();ctx.moveTo(0,sy);ctx.lineTo(W,sy);ctx.stroke();}
    }

    // 3. 十大区域艺术化地形色块
    this._drawRegionsBackdrop(ctx,toS,W,H,sc,night,dusk);

    // 4. 东南蔚蓝大海与金色海岸线
    this._drawCoastAndOcean(ctx,toS,W,H,sc,night,dusk);
    if(p.garden?.enabled){
      ctx.save();ctx.strokeStyle='#e5c795';ctx.lineWidth=Math.max(1.8,sc*1.2);ctx.beginPath();
      ctx.moveTo(...toS(148,48));ctx.bezierCurveTo(...toS(154,48),...toS(156,53),...toS(162,52.6));
      ctx.lineTo(...toS(162,47));ctx.lineTo(...toS(166,43));ctx.lineTo(...toS(164,29));ctx.lineTo(...toS(165.7,22));ctx.stroke();
      for(const [x,z,r] of [[162,48,6],[165.7,22,5]]){
        ctx.fillStyle='#659873';ctx.strokeStyle='#bed3a0';ctx.lineWidth=1;ctx.beginPath();ctx.arc(...toS(x,z),r*sc,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }

    // 5. 湖泊、樱花湖湾、绯樱水镜、萤火湿地荷塘、雪山温泉池与地下晶湖
    // 樱花西湖湾（始终可见，连接核心湖）
    {
      const [bx,by]=toS(-62,-52);
      const brx=22*sc,bry=13.5*sc;
      if(bx+brx>-10&&bx-brx<W+10&&by+bry>-10&&by-bry<H+10){
        ctx.fillStyle=night?'rgba(56,118,166,0.36)':'rgba(82,184,196,0.34)';
        ctx.beginPath();ctx.ellipse(bx,by,brx,bry,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(176,238,242,0.40)';ctx.lineWidth=1.1;ctx.stroke();
      }
    }
    if(p.total>=365&&visSMax>=30&&visSMin<=80){
      const [lx,ly]=toS(-29,-55);
      ctx.fillStyle=night?'rgba(56,118,166,0.42)':'rgba(76,178,186,0.36)';
      ctx.beginPath();ctx.ellipse(lx,ly,16*sc,16.5*sc,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(150,235,235,0.46)';ctx.lineWidth=1.2;ctx.stroke();
    }
    if(visSMax>=-sanctuaryZ(-16)&&visSMin<=-sanctuaryZ(-44)){
      const [mx,my]=toS(-38.5,sanctuaryZ(-29.8));
      ctx.fillStyle='rgba(255,172,208,0.26)';
      ctx.beginPath();ctx.arc(mx,my,7.4*sc,0,Math.PI*2);ctx.fill();
    }
    // 萤火湿地荷塘
    {
      const [wx,wy]=toS(-38,62);
      const wrx=24*sc,wry=18*sc;
      if(wx+wrx>-10&&wx-wrx<W+10&&wy+wry>-10&&wy-wry<H+10){
        ctx.fillStyle=night?'rgba(42,118,128,0.46)':'rgba(66,168,164,0.40)';
        ctx.beginPath();ctx.ellipse(wx,wy,wrx,wry,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(146,232,216,0.44)';ctx.lineWidth=1.2;ctx.stroke();
      }
    }
    // 雪山温泉暖泉池
    {
      const [hx,hy]=toS(56,-158);
      const hr=Math.max(4.5,7.2*sc);
      if(hx+hr>-10&&hx-hr<W+10&&hy+hr>-10&&hy-hr<H+10){
        ctx.fillStyle='rgba(128,236,226,0.48)';
        ctx.beginPath();ctx.ellipse(hx,hy,hr,hr*.78,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(255,242,210,0.62)';ctx.lineWidth=1.3;ctx.stroke();
      }
    }
    // 地下世界晶湖
    {
      const [cx,cy]=toS(-74,-92);
      const cr=Math.max(4,8*sc);
      if(cx+cr>-10&&cx-cr<W+10&&cy+cr>-10&&cy-cr<H+10){
        ctx.fillStyle='rgba(104,158,242,0.38)';
        ctx.beginPath();ctx.ellipse(cx,cy,cr,cr*.76,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(170,218,255,0.50)';ctx.lineWidth=1.1;ctx.stroke();
      }
    }

    // 6. 连续河网（中央主溪 + 东南入海主河 + 西南湿地支河 + 湿地南泄溪）
    const riverGlow=night?'rgba(74,148,204,0.28)':'rgba(94,204,216,0.28)';
    const riverCore=night?'rgba(106,184,238,0.62)':'rgba(120,224,232,0.68)';
    if(visSMax>=12&&visSMin<=30){
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();
      for(let x=-52;x<=52;x+=2){
        const [sx,sy]=toS(x,-riverS(x));
        if(x===-52)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
      }
      ctx.strokeStyle=p.total>=50?riverCore:'rgba(104,212,216,0.26)';
      ctx.lineWidth=Math.max(2.2,sc*2.4);
      ctx.stroke();
      ctx.restore();
    }
    if(Array.isArray(OPEN_WORLD_RIVERS)){
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      for(const rv of OPEN_WORLD_RIVERS){
        if(!rv||!Array.isArray(rv.points)||rv.points.length<2)continue;
        ctx.beginPath();
        for(let i=0;i<rv.points.length;i++){
          const [rx,rz]=ptXZ(rv.points[i]);
          const [sx,sy]=toS(rx,rz);
          if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
        }
        const rw=Math.max(2.2,sc*(rv.width||4.2)*.55);
        ctx.strokeStyle=riverGlow;ctx.lineWidth=rw+3.0;ctx.stroke();
        ctx.strokeStyle=riverCore;ctx.lineWidth=rw;ctx.stroke();
      }
      ctx.restore();
    }

    // 7. 开放世界连接山路、木栈道与桥梁
    if(Array.isArray(OPEN_WORLD_ROADS)){
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      for(const rd of OPEN_WORLD_ROADS){
        if(!rd||!Array.isArray(rd.points)||rd.points.length<2)continue;
        ctx.beginPath();
        for(let i=0;i<rd.points.length;i++){
          const [rx,rz]=ptXZ(rd.points[i]);
          const [sx,sy]=toS(rx,rz);
          if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
        }
        const kind=rd.kind||'road';
        const baseW=Math.max(1.8,sc*(rd.width||2.4)*.55);
        // 深色路缘描边增强清晰度
        ctx.strokeStyle='rgba(12,24,18,0.45)';
        ctx.lineWidth=baseW+2.0;
        ctx.setLineDash([]);
        ctx.stroke();
        if(kind==='boardwalk'){
          ctx.strokeStyle='rgba(222,178,120,0.82)';
          ctx.lineWidth=baseW;
          ctx.setLineDash([4,2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }else if(kind==='bridge'){
          ctx.strokeStyle='rgba(255,238,188,0.92)';
          ctx.lineWidth=baseW+1.0;
          ctx.stroke();
        }else{
          ctx.strokeStyle=dusk?'rgba(244,202,150,0.58)':'rgba(228,212,170,0.56)';
          ctx.lineWidth=baseW;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 8. 种下的树群与缩放分级聚合（保留 A07 与 1k/10k 树高性能渲染；文字标注统一纳入防重叠队列）
    const placedLabels=[];
    const canPlaceLabel=(lx,ly,tw,hUp=11,hDown=4)=>{
      const box={x0:lx-tw*.5-4,x1:lx+tw*.5+4,y0:ly-hUp,y1:ly+hDown};
      if(box.x0<4||box.x1>W-4||box.y0<4||box.y1>H-4)return false;
      for(const b of placedLabels){
        if(box.x0<b.x1&&box.x1>b.x0&&box.y0<b.y1&&box.y1>b.y0)return false;
      }
      placedLabels.push(box);return true;
    };
    const clusterLabels=[];
    const allDays=p.map.days||[];
    const agg=computeMapAggregation(allDays,this.zoom,Math.max(-10,visSMin),visSMax);
    this.lastLodMode=agg.mode;
    this.lastAggregatedCount=agg.clusters.length;
    if(agg.mode==='day'){
      ctx.fillStyle=winter?'rgba(210,238,252,0.50)':'rgba(148,218,142,0.50)';
      for(const day of agg.visibleDays){
        for(const t of day.trees){
          const [tx,ty]=toS(t.x,t.z);
          if(tx<-6||tx>W+6||ty<-6||ty>H+6)continue;
          ctx.fillRect(tx-1.3,ty-1.3,2.6,2.6);
        }
        if(this.zoom>=1.35||(this.selectedDay&&this.selectedDay.day===day.day)){
          const [dx,dy]=toS(track(day.s),-day.s);
          if(dx>=-8&&dx<=W+8&&dy>=-8&&dy<=H+8){
            const isSelDay=this.selectedDay&&this.selectedDay.day===day.day;
            ctx.fillStyle=isSelDay?'#a8f4c6':'rgba(196,238,196,0.55)';
            ctx.beginPath();ctx.arc(dx,dy,isSelDay?5.2:2.2,0,Math.PI*2);ctx.fill();
            ctx.fillStyle=winter?'rgba(210,238,252,0.50)':'rgba(148,218,142,0.50)';
          }
        }
      }
      const recent=this.app?.source?.recentDays;
      if(!this.app?.preview&&Array.isArray(recent)&&recent.some(d=>d&&Number(d.seconds||0)>0&&Number(d.trees||0)===0)){
        const [lx,ly]=toS(track(4),-4);
        if(lx>=-12&&lx<=W+12&&ly>=-12&&ly<=H+12){
          ctx.fillStyle='#96e8a8';
          ctx.beginPath();ctx.ellipse(lx,ly,4.2,2.4,-Math.PI*.25,0,Math.PI*2);ctx.fill();
        }
      }
    }else if(agg.mode==='week'||agg.mode==='month'){
      if(agg.mode==='week'){
        ctx.fillStyle=winter?'rgba(210,238,252,0.22)':'rgba(148,218,142,0.22)';
        for(const day of agg.visibleDays){
          for(const t of day.trees){
            const [tx,ty]=toS(t.x,t.z);
            if(tx<-4||tx>W+4||ty<-4||ty>H+4)continue;
            ctx.fillRect(tx-1,ty-1,2,2);
          }
        }
      }
      for(const c of agg.clusters){
        const [cx,cy]=toS(c.x,c.z);
        if(cx<-28||cx>W+28||cy<-28||cy>H+28)continue;
        const rad=clamp(5+Math.log2(c.treeCount+1)*1.9,6,15);
        ctx.fillStyle=agg.mode==='month'?'rgba(126,214,158,0.28)':'rgba(156,226,166,0.24)';
        ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle=agg.mode==='month'?'rgba(176,240,192,0.72)':'rgba(176,236,184,0.52)';
        ctx.lineWidth=1.2;ctx.stroke();
        clusterLabels.push({label:c.label,cx,cy:cy-rad-4});
      }
    }else{
      const [hx,hy]=toS(0,0);
      if(hx>=-40&&hx<=W+40&&hy>=-40&&hy<=H+40){
        ctx.strokeStyle='rgba(174,238,186,0.42)';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
        ctx.beginPath();ctx.arc(hx,hy,14,0,Math.PI*2);ctx.stroke();
        ctx.setLineDash([]);
        clusterLabels.push({label:'起点 · 等待第一棵树',cx:hx,cy:hy-18});
      }
    }

    // 9. 主林径可见段
    const trailStart=Math.max(-4,Math.floor(Math.max(-4,visSMin)/2)*2);
    const trailEnd=Math.min(this.worldLen(),Math.ceil(visSMax/2)*2);
    if(trailEnd>=trailStart){
      ctx.strokeStyle=dusk?'rgba(248,205,152,0.74)':'rgba(238,224,182,0.72)';
      ctx.lineWidth=Math.max(2.2,sc*1.1);
      ctx.lineCap='round';ctx.beginPath();
      for(let s=trailStart;s<=trailEnd;s+=2){
        const [sx,sy]=toS(track(s),-s);
        if(s===trailStart)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
      }
      ctx.stroke();
    }

    // 10. 秘境支线、星光虹桥、云链弧线与全部上升风柱
    if(visSMin<=140){
      ctx.strokeStyle='rgba(224,238,214,0.20)';ctx.lineWidth=1.0;ctx.setLineDash([3,4]);
      for(const d of sanctuaryDefs){
        if(d.sky)continue;
        const [sx0,sy0]=toS(track(-d.z),d.z),[sx1,sy1]=toS(d.x,d.z);
        ctx.beginPath();ctx.moveTo(sx0,sy0);ctx.lineTo(sx1,sy1);ctx.stroke();
      }
      ctx.setLineDash([]);
      // 浮岛 <-> 星穹云殿 虹桥
      const [a0,b0]=toS(-4.5,sanctuaryZ(-42)),[a1,b1]=toS(24,sanctuaryZ(-66));
      const lg=ctx.createLinearGradient(a0,b0,a1,b1);
      lg.addColorStop(0,'rgba(255,196,220,0.72)');lg.addColorStop(.5,'rgba(146,232,255,0.78)');lg.addColorStop(1,'rgba(255,232,148,0.80)');
      ctx.strokeStyle=lg;ctx.lineWidth=2.2;ctx.setLineDash([5,3]);
      ctx.beginPath();ctx.moveTo(a0,b0);ctx.quadraticCurveTo((a0+a1)*.5,(b0+b1)*.5-14,a1,b1);ctx.stroke();
      // 浮岛 <-> 外围浮岛链
      const [c1,c2]=toS(cloudChain.x,cloudChain.z);
      ctx.strokeStyle='rgba(176,224,255,0.62)';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(a0,b0);ctx.quadraticCurveTo((a0+c1)*.5,(b0+c2)*.5-14,c1,c2);ctx.stroke();
      ctx.setLineDash([]);

      const allUpdrafts=Array.isArray(OPEN_WORLD_UPDRAFTS)?[...updraftDefs,...OPEN_WORLD_UPDRAFTS]:updraftDefs;
      for(const u of allUpdrafts){
        const [ux,uy]=toS(u.x,u.z);
        if(ux<-12||ux>W+12||uy<-12||uy>H+12)continue;
        ctx.strokeStyle='rgba(146,247,224,0.58)';ctx.lineWidth=1.2;
        ctx.beginPath();ctx.arc(ux,uy,4.4,0,Math.PI*1.65);ctx.stroke();
      }
    }

    // 季节拾遗微光
    if(p.delight?.treasures?.length){
      for(const tr of p.delight.treasures){
        const [tx,ty]=toS(tr.x,tr.z);
        if(tx<-8||tx>W+8||ty<-8||ty>H+8)continue;
        ctx.fillStyle='rgba(255,235,140,0.85)';
        ctx.beginPath();ctx.arc(tx,ty,2.8,0,Math.PI*2);ctx.fill();
      }
    }

    // 11. 预先保留比例尺、指北针、旅人坐标与全部可见标记圆点框，确保任何文字不压盖圆点或控件
    let scaleBox=null;
    if(W>=260&&H>=150){
      const meterStep=sc<1.2?100:sc<2.6?50:20;
      const barPx=Math.round(meterStep*sc);
      if(barPx>=28&&barPx<=110){
        scaleBox={bx:14,by:H-14,barPx,label:meterStep+' m'};
        placedLabels.push({x0:8,x1:14+barPx+44,y0:H-28,y1:H-4});
      }
    }
    placedLabels.push({x0:W-44,x1:W-4,y0:4,y1:42});

    const items=this.filteredEntries();
    const [plx,ply]=toS(p.x,p.z);
    if(plx>=-12&&plx<=W+12&&ply>=-12&&ply<=H+12){
      placedLabels.push({x0:plx-12,x1:plx+12,y0:ply-12,y1:ply+12});
    }

    // 12a. 先绘制全部地标/枢纽/风铃标记点并登记点位碰撞框
    const compact=this.isCompactMode();
    const labelQueue=[];
    this._groupedIds=this._groupPlaces(items,toS,W,H,plx,ply);
    ctx.save();
    for(const g of this._placeGroups){
      const x=g.x,y=g.y,hover=g.id===this.hovered;
      if(Math.hypot(x-g.ox,y-g.oy)>8){
        ctx.strokeStyle='#def3d5aa';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(g.ox,g.oy);ctx.lineTo(x,y);ctx.stroke();
      }
      ctx.fillStyle=hover?'#fff0b3':'#d6efba';ctx.strokeStyle='#214638';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,hover?13:11.5,0,2*Math.PI);ctx.fill();ctx.stroke();
      ctx.fillStyle='#173e32';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px "Segoe UI",sans-serif';
      ctx.fillText(String(g.items.length),x,y);
      placedLabels.push({x0:x-14,x1:x+14,y0:y-14,y1:y+14});
    }
    ctx.restore();
    for(const item of items){
      if(this._groupedIds.has(item.id))continue;
      if(item.kind==='waypoint'&&item.missing)continue;
      const [sx,sy]=toS(item.x,item.z);
      if(sx<-24||sx>W+24||sy<-24||sy>H+24)continue;
      const sel=item.id===this.selected;
      const hov=item.id===this.hovered;
      const pin=this.pinned&&this.pinned.id===item.id;
      const col=moodColors[item.mood]||'#d7efc1';
      if(sel||pin||hov){
        ctx.strokeStyle=sel?'#ffffff':hov?'rgba(255,244,196,0.85)':'#ffe28a';ctx.lineWidth=sel?2:1.6;
        ctx.beginPath();ctx.arc(sx,sy,sel?12.5:hov?11:10.5,0,Math.PI*2);ctx.stroke();
      }
      if(item.kind==='waypoint'){
        ctx.fillStyle=item.pendingOp?'rgba(255,214,110,0.55)':'#ffd66e';
        ctx.beginPath();ctx.moveTo(sx,sy-7.5);ctx.lineTo(sx+6.5,sy);ctx.lineTo(sx,sy+7.5);ctx.lineTo(sx-6.5,sy);ctx.closePath();ctx.fill();
        ctx.strokeStyle='#3d2a12';ctx.lineWidth=1.2;ctx.stroke();
      }else if(item.kind==='day'){
        ctx.fillStyle='#a8f4c6';
        ctx.beginPath();ctx.arc(sx,sy,6.2,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#133223';ctx.lineWidth=1.4;ctx.stroke();
      }else if(item.sky){
        ctx.fillStyle=item.discovered?col:'rgba(140,205,245,0.34)';
        ctx.beginPath();ctx.arc(sx,sy,item.discovered?7.2:5.8,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle=item.discovered?'#ffffffdd':col;ctx.lineWidth=1.5;ctx.stroke();
        if(!item.discovered){ctx.fillStyle=col;ctx.beginPath();ctx.arc(sx,sy,2.0,0,Math.PI*2);ctx.fill();}
      }else if(item.kind==='landmark'){
        const r=item.discovered?7.0:(hov||sel?6.6:5.6);
        ctx.fillStyle=item.discovered?col:'rgba(15,36,30,0.84)';
        ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle=item.discovered?'#fff2be':col;ctx.lineWidth=1.6;ctx.stroke();
        ctx.fillStyle=item.discovered?'#132a20':col;
        ctx.beginPath();ctx.arc(sx,sy,2.2,0,Math.PI*2);ctx.fill();
      }else if(!item.discovered){
        const r=hov||sel?6.4:5.0;
        ctx.fillStyle='rgba(16,38,32,0.78)';
        ctx.beginPath();ctx.moveTo(sx,sy-r);ctx.lineTo(sx+r,sy);ctx.lineTo(sx,sy+r);ctx.lineTo(sx-r,sy);ctx.closePath();ctx.fill();
        ctx.strokeStyle=col;ctx.lineWidth=1.4;ctx.stroke();
        ctx.fillStyle=col;ctx.beginPath();ctx.arc(sx,sy,1.7,0,Math.PI*2);ctx.fill();
      }else{
        ctx.fillStyle=col;
        ctx.beginPath();ctx.arc(sx,sy,item.kind==='hub'?5.4:6.4,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(14,32,24,0.85)';ctx.lineWidth=1.4;ctx.stroke();
      }
      placedLabels.push({x0:sx-8,x1:sx+8,y0:sy-8,y1:sy+8});

      const isFeatured=FEATURED_LANDMARKS.has(item.id);
      if(compact&&item.kind==='sanctuary'&&!item.discovered&&!sel&&!hov&&!pin&&!isFeatured&&this.zoom<0.75)continue;
      const prio=sel?0:hov?1:pin?2:item.kind==='waypoint'||item.kind==='day'?3:item.kind==='landmark'?4:isFeatured?5:item.kind==='hub'?6:item.discovered?7:8;
      labelQueue.push({item,sx,sy,sel,hov,prio});
    }

    // 11a-pre. 优先安置当前选中/悬停地标标签，确保区域名与聚合标签避让之
    const drawLandmarkLabel=q=>{
      const {item,sx,sy,sel,hov}=q;
      const isExplore=item.kind==='sanctuary'||item.kind==='landmark';
      const showName=item.discovered||!isExplore||sel||hov||FEATURED_LANDMARKS.has(item.id);
      const label=uiText(showName?item.name:(item.mood+'地标'));
      const tw=ctx.measureText(label).width;
      const force=sel||hov;
      const candidates=[
        [sx,sy+19],
        [sx,sy-13],
        [sx+tw*.5+14,sy+3],
        [sx-tw*.5-14,sy+3]
      ];
      let lx=null,ly=null;
      for(const [cx,cy] of candidates){
        if(canPlaceLabel(cx,cy,tw,10,4)){
          lx=cx;ly=cy;break;
        }
      }
      if(lx===null&&force){
        lx=clamp(sx,tw*.5+8,W-tw*.5-8);
        ly=sy+19>H-8?sy-13:sy+19;
        placedLabels.push({x0:lx-tw*.5-6,x1:lx+tw*.5+6,y0:ly-11,y1:ly+5});
      }
      if(lx!==null){
        if(force){
          ctx.fillStyle='rgba(12,26,22,0.86)';
          ctx.fillRect(lx-tw*.5-5,ly-11,tw+10,16);
        }
        ctx.lineWidth=3.0;
        ctx.strokeStyle='rgba(9,20,16,0.88)';
        ctx.strokeText(label,lx,ly);
        ctx.fillStyle=sel||hov?'#fff6d2':item.discovered||!isExplore?'rgba(244,252,244,0.94)':'rgba(218,236,224,0.86)';
        ctx.fillText(label,lx,ly);
      }
    };
    ctx.save();
    ctx.font='600 11px "Microsoft YaHei UI",system-ui,sans-serif';
    ctx.textAlign='center';
    ctx.lineJoin='round';
    labelQueue.sort((a,b)=>a.prio-b.prio);
    for(const q of labelQueue){
      if(q.sel||q.hov)drawLandmarkLabel(q);
    }
    ctx.restore();

    // 11a. 十大区域中文地图标注（柔和描边 + 避让全部标记点、选中标签与比例尺 + 记录点击命中框）
    this._regionLabelBoxes=[];
    if(Array.isArray(REGION_DEFS)){
      ctx.save();
      const regFontSize=this.zoom<0.75?11.5:12.5;
      ctx.font=`700 ${regFontSize}px "Microsoft YaHei UI",system-ui,sans-serif`;
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineJoin='round';
      const nudges=[[0,0],[0,-14],[0,14],[-18,0],[18,0]];
      for(const reg of REGION_DEFS){
        if(!reg)continue;
        const pos=REGION_LABEL_POS[reg.id]||reg.center||[0,0];
        const [rx0,ry0]=toS(pos[0],pos[1]);
        if(rx0<12||rx0>W-12||ry0<10||ry0>H-10)continue;
        const tw=ctx.measureText(uiText(reg.name)).width;
        const isActive=this.regionFilter===reg.id;
        let placedX=null,placedY=null;
        for(const [ox,oy] of nudges){
          if(canPlaceLabel(rx0+ox,ry0+oy,tw,8,8)){
            placedX=rx0+ox;placedY=ry0+oy;break;
          }
        }
        if(placedX===null&&isActive){
          placedX=clamp(rx0,tw*.5+8,W-tw*.5-8);
          placedY=clamp(ry0,12,H-12);
          placedLabels.push({x0:placedX-tw*.5-5,x1:placedX+tw*.5+5,y0:placedY-9,y1:placedY+9});
        }
        if(placedX!==null){
          this._regionLabelBoxes.push({
            id:reg.id,
            x0:placedX-tw*.5-6,x1:placedX+tw*.5+6,y0:placedY-10,y1:placedY+10
          });
          ctx.lineWidth=3.4;
          ctx.strokeStyle='rgba(9,20,16,0.86)';
          ctx.strokeText(reg.name,placedX,placedY);
          ctx.fillStyle=isActive?'#fff8d6':hexToRgba(reg.color,0.95);
          ctx.fillText(uiText(reg.name),placedX,placedY);
        }
      }
      ctx.restore();
    }

    // 11b. 聚合月/周文字标签（与标记点、比例尺及区域名统一防重叠）
    if(clusterLabels.length){
      ctx.save();
      ctx.font='600 10.5px "Microsoft YaHei UI",system-ui,sans-serif';
      ctx.textAlign='center';
      ctx.lineJoin='round';
      for(const cl of clusterLabels){
        const tw=ctx.measureText(uiText(cl.label)).width;
        if(canPlaceLabel(cl.cx,cl.cy,tw,10,4)){
          ctx.lineWidth=2.8;ctx.strokeStyle='rgba(9,20,16,0.82)';
          ctx.strokeText(cl.label,cl.cx,cl.cy);
          ctx.fillStyle='rgba(232,250,234,0.92)';
          ctx.fillText(uiText(cl.label),cl.cx,cl.cy);
        }
      }
      ctx.restore();
    }

    // 12b. 其余地标文字标签（全量暗色描边 + 四方位自动避让点位与比例尺 + 默认缩放重点地标可见）
    ctx.save();
    ctx.font='600 11px "Microsoft YaHei UI",system-ui,sans-serif';
    ctx.textAlign='center';
    ctx.lineJoin='round';
    for(const q of labelQueue){
      if(!q.sel&&!q.hov)drawLandmarkLabel(q);
    }
    ctx.restore();

    // 13. 旅人实时位置与朝向光锥
    const [px,py]=toS(p.x,p.z);
    if(px>=-28&&px<=W+28&&py>=-28&&py<=H+28){
      ctx.save();ctx.translate(px,py);ctx.rotate(p.yaw);
      const cone=ctx.createRadialGradient(0,0,2,0,-22,24);
      cone.addColorStop(0,'rgba(255,234,154,0.54)');cone.addColorStop(1,'rgba(255,234,154,0)');
      ctx.fillStyle=cone;
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,24,-Math.PI*.72,-Math.PI*.28);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fff4b8';ctx.strokeStyle='#183327';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5.5,6);ctx.lineTo(0,3);ctx.lineTo(-5.5,6);ctx.closePath();
      ctx.fill();ctx.stroke();ctx.restore();
    }

    // 14. 指北针（箭头与 'N' 垂直明确分离，零叠字）与比例尺
    ctx.save();ctx.translate(W-24,24);
    ctx.fillStyle='rgba(10,24,19,0.74)';
    ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(236,246,228,0.55)';ctx.lineWidth=1.2;
    ctx.stroke();
    ctx.fillStyle='#ffe292';
    ctx.beginPath();ctx.moveTo(0,-11.5);ctx.lineTo(3.2,-4.5);ctx.lineTo(-3.2,-4.5);ctx.closePath();ctx.fill();
    ctx.font='700 9.5px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='top';
    ctx.fillText('N',0,-1.5);
    ctx.restore();

    if(scaleBox){
      ctx.save();
      const {bx,by,barPx,label}=scaleBox;
      ctx.strokeStyle='rgba(232,246,230,0.68)';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(bx,by-4);ctx.lineTo(bx,by);ctx.lineTo(bx+barPx,by);ctx.lineTo(bx+barPx,by-4);ctx.stroke();
      ctx.lineWidth=2.6;ctx.strokeStyle='rgba(9,20,16,0.82)';
      ctx.font='600 10px "Segoe UI",sans-serif';ctx.textAlign='left';
      ctx.strokeText(label,bx+barPx+5,by);
      ctx.fillStyle='rgba(232,246,230,0.86)';
      ctx.fillText(label,bx+barPx+5,by);
      ctx.restore();
    }
  }
  renderCard(){
    if(!this.card)return;
    const p=this.park;
    const all=this.entries();
    const item=all.find(e=>e.id===this.selected)||all[0];
    this.card.replaceChildren();
    if(!item)return;

    // 三槽已满替换确认卡片（优先显示，绝不静默覆盖）
    if(this.pendingReplace){
      const box=document.createElement('div');box.className='mcReplace';
      const title=document.createElement('b');
      title.textContent='3 枚归途风铃已满 · 选择替换槽位';
      const sub=document.createElement('small');
      sub.textContent='新位置：'+this.pendingReplace.placeLabel+'（z='+Math.round(this.pendingReplace.z)+'m）';
      const row=document.createElement('div');row.className='mcReplaceRow';
      for(let s=0;s<3;s++){
        const cur=this.waypoints[s];
        const isPend=this.pendingOps.has(s);
        const b=document.createElement('button');b.className='minor';
        b.disabled=isPend;
        b.textContent=isPend?('槽'+SLOT_SHORT[s]+'保存中…'):('替换'+SLOT_SHORT[s]+'('+(cur?.placeLabel?.slice(0,4)||'空')+')');
        b.onclick=()=>this.dropWaypointHere(s);
        row.append(b);
      }
      const cancel=document.createElement('button');cancel.className='minor';cancel.textContent='取消';
      cancel.onclick=()=>{this.pendingReplace=null;this.renderCard();};
      row.append(cancel);
      box.append(title,sub,row);
      this.card.append(box);
    }

    const head=document.createElement('div');head.className='mcHead';
    const tag=document.createElement('span');tag.className='mcTag';
    tag.textContent=item.mood;tag.style.borderColor=moodColors[item.mood]||'#c7edb7';tag.style.color=moodColors[item.mood]||'#c7edb7';
    const rightWrap=document.createElement('div');rightWrap.style.display='flex';rightWrap.style.alignItems='center';rightWrap.style.gap='6px';
    const status=document.createElement('small');
    status.textContent=item.kind==='sanctuary'?(item.discovered?'✓ 已踏访':'◇ 待探索'):
      item.kind==='landmark'?(item.discovered?'✦ 已抵达':'◇ 新区地标'):
      item.kind==='waypoint'?(item.pendingOp==='del'?'正在收回…':item.pendingOp==='set'?'正在保存…':item.missing?'日期已变化':'个人信标'):
      item.kind==='day'?'种树日期':item.kind==='leisure'?'轻度活动':'常驻地标';
    const toggleDesc=document.createElement('button');toggleDesc.className='mcToggleDesc';
    toggleDesc.textContent=this.card.classList.contains('expanded')?'收起详情':'详情';
    toggleDesc.onclick=()=>{
      const exp=this.card.classList.toggle('expanded');
      toggleDesc.textContent=exp?'收起详情':'详情';
    };
    rightWrap.append(status,toggleDesc);
    head.append(tag,rightWrap);

    const title=document.createElement('h3');title.textContent=item.name;
    const regInfo=REGION_MAP.get(item.region);
    let regBadge=null;
    if(regInfo){
      regBadge=document.createElement('div');regBadge.className='mcRegionBadge';
      const dot=document.createElement('i');dot.style.background=regInfo.color||'#9cd6a8';
      const txt=document.createElement('span');txt.textContent=regInfo.name+(regInfo.subtitle?' · '+regInfo.subtitle:'');
      regBadge.append(dot,txt);
    }

    const meta=document.createElement('div');meta.className='mcMeta';
    if(item.kind==='waypoint'&&item.missing){
      meta.textContent=item.missingMessage||'这一天的林地已变化，原日期已不存在';
    }else{
      const dist=Math.round(Math.hypot(item.x-p.x,item.z-p.z));
      meta.textContent=(regInfo?regInfo.name+' · ':'')+'距当前 '+dist+' m'+(item.sky?' · 海拔 '+Math.round(item.y)+' m 云端':'');
    }
    const desc=document.createElement('p');desc.className='mcDesc';
    const isExplore=item.kind==='sanctuary'||item.kind==='landmark';
    desc.textContent=item.discovered||!isExplore?item.desc:((item.hint?item.hint+' · ':'')+item.desc);

    const actions=document.createElement('div');actions.className='mcActions';
    const isMissingWp=item.kind==='waypoint'&&item.missing;
    const isPendingWp=item.kind==='waypoint'&&!!item.pendingOp;

    const warpBtn=document.createElement('button');warpBtn.className='action';
    warpBtn.disabled=isPendingWp;
    warpBtn.textContent=isMissingWp?'前往林地入口':item.sky?'风铃传送至云端':item.kind==='day'?'前往当日树林':item.kind==='leisure'?'前往活动岸点':'风铃传送';
    warpBtn.onclick=()=>{
      this.close();
      if(item.kind==='sanctuary'||item.kind==='landmark')p.teleportToPlace(item.id);
      else if(item.kind==='waypoint'){
        if(item.missing){
          p.teleportToHub('home');
          p.events.notice?.(item.missingMessage||'这一天的林地已变化，已带你回到林地入口');
        }else{
          this._teleportToWaypoint(item.slot);
        }
      }else if(item.kind==='day')p.teleportTransition(()=>p.visit(item.day),'已抵达 '+item.name);
      else if(item.kind==='leisure'&&item.visit)p.teleportToCoords(item.visit.x,item.visit.z,item.visit.yaw||0,item.visit.pitch??0,0);
      else p.teleportToHub(item.id);
    };

    const flyBtn=document.createElement('button');flyBtn.className='minor';
    flyBtn.textContent='飞抵上空';
    flyBtn.disabled=isMissingWp||isPendingWp;
    flyBtn.onclick=()=>{
      if(isMissingWp||isPendingWp)return;
      this.close();
      if(item.id==='future'){p.garden.travel('fly');return;}
      const skyY=item.sky?(item.y+4):Math.max(24,(item.elevY||0)+16);
      p.teleportToSkyAbove(item.x,item.z,skyY,item.name);
    };

    const guideBtn=document.createElement('button');guideBtn.className='minor';
    guideBtn.textContent=this.pinned?.id===item.id?'取消引路':'清风引路';
    guideBtn.disabled=isMissingWp||isPendingWp;
    guideBtn.onclick=()=>{
      if(isMissingWp){
        p.events.notice?.(item.missingMessage||'这一天的林地已变化，无法引路');
        return;
      }
      if(this.pinned?.id===item.id){
        this.pinned=null;p.props?.clearCompass();p.events.notice?.('已取消地图引路标记');
      }else{
        this.pinned={id:item.id,name:item.name,x:item.x,y:item.sky?item.y:((item.elevY||0)+1.5),z:item.z,sky:item.sky};
        this.close();
        p.props?.activateCompass(this.pinned);
        return;
      }
      this.render();this.renderCard();
    };
    actions.append(warpBtn,flyBtn,guideBtn);
    if(item.id==='future'){
      warpBtn.textContent=uiText('穿越入岛');
      const pier=document.createElement('button');pier.className='minor';pier.textContent=uiText('从码头步行');
      pier.onclick=()=>{this.close();p.garden.travel('pier');};
      const inspect=document.createElement('button');inspect.className='minor';inspect.textContent=uiText('近景浏览');
      inspect.onclick=()=>{this.close();this.app.showGarden();};
      actions.prepend(pier);actions.append(inspect);
      if(!p.soft){
        const walk=document.createElement('button');walk.className='minor';walk.textContent=uiText('沿桥漫游');
        walk.onclick=()=>{this.close();p.garden.travel('walk');};actions.append(walk);
      }
    }
    if(item.kind==='waypoint'){
      const del=document.createElement('button');del.className='minor';
      del.disabled=isPendingWp;
      del.textContent=item.pendingOp==='del'?'正在收回…':'收回信标';
      del.onclick=()=>this.removeWaypoint(item.slot);
      actions.append(del);
    }

    // 三枚归途风铃直管槽位栏（统一走 location.js 投影与单槽并发锁）
    const slots=document.createElement('div');slots.className='mcSlots';
    const ctx=this._locContext();
    for(let s=0;s<3;s++){
      const wp=this.waypoints[s];
      const pend=this.pendingOps.get(s);
      const row=document.createElement('div');row.className='mcSlotRow';
      const lbl=document.createElement('span');
      const btns=document.createElement('div');btns.style.display='flex';btns.style.gap='4px';
      if(pend){
        lbl.textContent='风铃'+SLOT_SHORT[s]+'：'+(pend.op==='del'?'正在收回…':'正在保存…');
        const busy=document.createElement('button');busy.className='minor';busy.disabled=true;
        busy.textContent='处理中…';
        btns.append(busy);
      }else if(wp){
        const proj=projectWaypoint(wp,ctx);
        lbl.textContent='风铃'+SLOT_SHORT[s]+'：'+(proj.placeLabel||wp.placeLabel);
        const go=document.createElement('button');go.className='minor';
        go.textContent=proj.missing?'入口':'前往';
        go.onclick=()=>{
          this.close();
          if(proj.missing){
            p.teleportToHub('home');
            p.events.notice?.(proj.message||'这一天的林地已变化，已带你回到林地入口');
          }else{
            this._teleportToWaypoint(s);
          }
        };
        const rm=document.createElement('button');rm.className='minor';rm.textContent='收回';
        rm.onclick=()=>this.removeWaypoint(s);
        btns.append(go,rm);
      }else{
        lbl.textContent='风铃'+SLOT_SHORT[s]+'：空槽';
        const put=document.createElement('button');put.className='minor';put.textContent='安放';
        put.onclick=()=>this.dropWaypointHere(s);
        btns.append(put);
      }
      row.append(lbl,btns);slots.append(row);
    }

    const prog=document.createElement('div');prog.className='mcProg';
    const disc=p.sanctuaries?.discovered;
    const gotSanc=sanctuaryDefs.filter(d=>disc?.has(d.id)).length;
    const regCount=Array.isArray(REGION_LANDMARK_DEFS)?REGION_LANDMARK_DEFS.length:0;
    const gotReg=Array.isArray(REGION_LANDMARK_DEFS)?REGION_LANDMARK_DEFS.filter(d=>disc?.has(d.id)).length:0;
    const totalGot=gotSanc+gotReg,totalAll=sanctuaryDefs.length+regCount;
    const wpCount=this.waypoints.filter(Boolean).length;
    const isEmpty=!p.total||!p.map?.days?.length;
    prog.textContent=(isEmpty?'林地起点 · ':'')+'探索 '+totalGot+'/'+totalAll+'（秘境 '+gotSanc+'/'+sanctuaryDefs.length+' · 新区 '+gotReg+'/'+regCount+'）· 风铃 '+wpCount+'/3'+(this.app.preview?' (预览)':'');

    if(regBadge)this.card.append(head,title,regBadge,meta,actions,desc,slots,prog);
    else this.card.append(head,title,meta,actions,desc,slots,prog);
  }
  renderMinimap(){
    if(!this.miniWrap||!this.miniCanvas||!this.miniCtx)return;
    const p=this.park;
    const visible=!!p&&!p.indoor&&this.showMini&&!this.open;
    if(this.miniWrap.hidden!==!visible)this.miniWrap.hidden=!visible;
    if(!visible)return;
    // 若小地图已被小窗 CSS 隐藏，直接跳过绘制，节省能耗
    if(this.miniWrap.offsetWidth<4||this.miniWrap.offsetHeight<4)return;
    this._syncProjections();

    const dpr=Math.min(devicePixelRatio||1,2);
    const px=p.x,pz=p.z,pyaw=p.yaw;
    const curReg=getRegionAt?.(px,pz,p.y);
    const regId=curReg?.id||'';
    const pin=this.pinned;
    const pinId=pin?pin.id:'';
    const pinX=pin?pin.x:NaN;
    const pinZ=pin?pin.z:NaN;
    const disc=p.sanctuaries?.discovered;
    const discCount=disc?disc.size:0;
    let wpMask=0,wpHash=0;
    for(let i=0;i<3;i++){
      const wp=this.waypoints[i];
      if(wp&&!wp.missing&&wp.ok){
        wpMask|=(1<<i);
        wpHash+=Math.round(wp.x)*131+Math.round(wp.z)*17+i;
      }
    }
    const st=this._miniState;
    if(st.dpr===dpr&&st.total===p.total&&st.regId===regId&&st.pinId===pinId&&
      st.discCount===discCount&&st.wpMask===wpMask&&st.wpHash===wpHash&&
      (!pin||(st.pinX===pinX&&st.pinZ===pinZ))&&
      Math.abs(px-st.x)<0.08&&Math.abs(pz-st.z)<0.08&&Math.abs(pyaw-st.yaw)<0.015){
      return;
    }
    st.x=px;st.z=pz;st.yaw=pyaw;st.regId=regId;st.pinId=pinId;st.pinX=pinX;st.pinZ=pinZ;
    st.discCount=discCount;st.wpMask=wpMask;st.wpHash=wpHash;st.total=p.total;st.dpr=dpr;

    const size=104;
    const bufSize=Math.round(size*dpr);
    if(this.miniCanvas.width!==bufSize){
      this.miniCanvas.width=this.miniCanvas.height=bufSize;
      this._miniGradCache.clear();
    }
    const ctx=this.miniCtx;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,size,size);
    const r=size*.5,scale=0.72,rLim=r-6,rLim2=rLim*rLim;

    ctx.save();
    ctx.beginPath();ctx.arc(r,r,r-1,0,Math.PI*2);ctx.clip();
    ctx.fillStyle='rgba(11,26,21,0.92)';
    ctx.fillRect(0,0,size,size);
    let bg=this._miniGradCache.get(regId);
    if(!bg){
      bg=ctx.createRadialGradient(r,r,6,r,r,r);
      bg.addColorStop(0,curReg?.color?hexToRgba(curReg.color,0.18):'rgba(22,48,38,0.42)');
      bg.addColorStop(1,'rgba(11,26,21,0.92)');
      this._miniGradCache.set(regId,bg);
    }
    ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);

    // 东南海域与海岸线（靠近东南时绘制，全程零数组分配）
    if((px>42||pz>-24)&&COAST_FLAT){
      const cf=COAST_FLAT;
      ctx.beginPath();
      ctx.moveTo(r+(cf[0]+88-px)*scale,r+(cf[1]-68-pz)*scale);
      ctx.quadraticCurveTo(r+(cf[0]+22-px)*scale,r+(cf[1]-20-pz)*scale,r+(cf[0]-px)*scale,r+(cf[1]-pz)*scale);
      for(let i=2;i<cf.length;i+=2){
        ctx.lineTo(r+(cf[i]-px)*scale,r+(cf[i+1]-pz)*scale);
      }
      ctx.lineTo(r+(260-px)*scale,r+(180-pz)*scale);
      ctx.lineTo(r+(260-px)*scale,r+(-68-pz)*scale);
      ctx.closePath();
      ctx.fillStyle='rgba(46,154,196,0.52)';ctx.fill();
      ctx.strokeStyle='rgba(232,248,255,0.65)';ctx.lineWidth=1.2;ctx.stroke();
    }

    // 湿地荷塘、樱花湖湾与温泉池
    if(Math.hypot(px+38,pz-62)<96){
      ctx.fillStyle='rgba(64,170,166,0.42)';
      ctx.beginPath();ctx.ellipse(r+(-38-px)*scale,r+(62-pz)*scale,24*scale,18*scale,0,0,Math.PI*2);ctx.fill();
    }
    if(Math.hypot(px+48,pz+54)<98){
      ctx.fillStyle='rgba(76,184,196,0.38)';
      ctx.beginPath();ctx.ellipse(r+(-60-px)*scale,r+(-52-pz)*scale,20*scale,13*scale,0,0,Math.PI*2);ctx.fill();
      if(p.total>=365){
        ctx.beginPath();ctx.ellipse(r+(-29-px)*scale,r+(-55-pz)*scale,16*scale,16.5*scale,0,0,Math.PI*2);ctx.fill();
      }
    }
    if(Math.hypot(px-56,pz+158)<78){
      ctx.fillStyle='rgba(128,236,226,0.52)';
      ctx.beginPath();ctx.arc(r+(56-px)*scale,r+(-158-pz)*scale,6*scale,0,Math.PI*2);ctx.fill();
    }

    // 雷达同心环
    ctx.strokeStyle='rgba(220,242,216,0.14)';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(r,r,r*.52,0,Math.PI*2);ctx.stroke();

    // 河网（主溪 + 开放世界河道）
    if(p.total>=50&&-pz<92&&Math.abs(px)<95){
      ctx.strokeStyle='rgba(104,216,220,0.56)';ctx.lineWidth=2.0;ctx.beginPath();
      const x0=Math.max(-52,Math.floor(px-72)),x1=Math.min(52,Math.ceil(px+72));
      for(let x=x0;x<=x1;x+=3){
        const mx=r+(x-px)*scale,my=r+(-riverS(x)-pz)*scale;
        if(x===x0)ctx.moveTo(mx,my);else ctx.lineTo(mx,my);
      }
      ctx.stroke();
    }
    if(RIVER_FLATS.length){
      ctx.strokeStyle='rgba(104,216,226,0.56)';ctx.lineWidth=2.0;ctx.lineCap='round';ctx.lineJoin='round';
      for(let j=0;j<RIVER_FLATS.length;j++){
        const pts=RIVER_FLATS[j];
        ctx.beginPath();
        for(let i=0;i<pts.length;i+=2){
          const mx=r+(pts[i]-px)*scale,my=r+(pts[i+1]-pz)*scale;
          if(i===0)ctx.moveTo(mx,my);else ctx.lineTo(mx,my);
        }
        ctx.stroke();
      }
    }

    // 开放世界路网与个人主林径
    if(ROAD_FLATS.length){
      ctx.lineCap='round';ctx.lineJoin='round';
      for(let j=0;j<ROAD_FLATS.length;j++){
        const rd=ROAD_FLATS[j],pts=rd.pts;
        ctx.strokeStyle=rd.kind==='boardwalk'?'rgba(226,184,126,0.68)':'rgba(232,218,176,0.46)';
        ctx.lineWidth=rd.kind==='bridge'?2.2:1.5;
        ctx.beginPath();
        for(let i=0;i<pts.length;i+=2){
          const mx=r+(pts[i]-px)*scale,my=r+(pts[i+1]-pz)*scale;
          if(i===0)ctx.moveTo(mx,my);else ctx.lineTo(mx,my);
        }
        ctx.stroke();
      }
    }
    ctx.strokeStyle='rgba(238,224,182,0.62)';ctx.lineWidth=1.8;ctx.beginPath();
    const sMin=Math.max(-6,Math.floor(-pz-75)),sMax=Math.min(this.worldLen(),Math.ceil(-pz+75));
    for(let s=sMin;s<=sMax;s+=2){
      const mx=r+(track(s)-px)*scale,my=r+(-s-pz)*scale;
      if(s===sMin)ctx.moveTo(mx,my);else ctx.lineTo(mx,my);
    }
    ctx.stroke();

    if(p.garden?.enabled){
      ctx.save();ctx.beginPath();ctx.strokeStyle='#ffdaa4';ctx.lineWidth=2.5;
      for(const [x,z] of [[148,48],[154,50],[162,52.6],[162,48],[166,43],[164,29],[166,22]])ctx.lineTo(r+(x-px)*scale,r+(z-pz)*scale);
      ctx.stroke();ctx.fillStyle='#baff9b';ctx.beginPath();ctx.arc(r+(162-px)*scale,r+(48-pz)*scale,4,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    // 全部 21 处地标点（12 原秘境 + 9 新区地标），避让顶部 'N' 徽标区
    for(let i=0;i<ALL_LANDMARK_DEFS.length;i++){
      const d=ALL_LANDMARK_DEFS[i];
      const dx=(d.x-px)*scale,dy=(d.z-pz)*scale;
      if(dx*dx+dy*dy>rLim2||(dy<-r+18&&Math.abs(dx)<11))continue;
      const got=disc&&disc.has(d.id);
      ctx.fillStyle=got?(moodColors[d.mood]||'#c8f0b8'):'rgba(220,238,228,0.58)';
      ctx.beginPath();ctx.arc(r+dx,r+dy,got?3.1:2.3,0,Math.PI*2);ctx.fill();
    }
    for(let i=0;i<3;i++){
      const wp=this.waypoints[i];
      if(!wp||wp.missing||!wp.ok)continue;
      const dx=(wp.x-px)*scale,dy=(wp.z-pz)*scale;
      if(dx*dx+dy*dy>rLim2||(dy<-r+18&&Math.abs(dx)<11))continue;
      ctx.fillStyle='#ffd86e';ctx.fillRect(r+dx-2.3,r+dy-2.3,4.6,4.6);
    }
    if(pin){
      const ang=Math.atan2(pin.x-px,-(pin.z-pz));
      ctx.save();ctx.translate(r,r);ctx.rotate(ang);
      ctx.fillStyle='#ffe286';
      ctx.beginPath();ctx.moveTo(0,-r+4);ctx.lineTo(4,-r+11);ctx.lineTo(-4,-r+11);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    ctx.save();ctx.translate(r,r);ctx.rotate(pyaw);
    ctx.fillStyle='#fff3b8';ctx.strokeStyle='#142b21';ctx.lineWidth=1.4;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,4.5);ctx.lineTo(0,2.2);ctx.lineTo(-4,4.5);ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 高对比度内框暗边（配合 CSS #d8f4e4 亮环与 #0b1a15 外框）+ 顶部 'N' 暗底衬徽标
    ctx.save();
    ctx.strokeStyle='#0b1a15';ctx.lineWidth=2.0;
    ctx.beginPath();ctx.arc(r,r,r-1.0,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='rgba(207,238,222,0.45)';ctx.lineWidth=1.0;
    ctx.beginPath();ctx.arc(r,r,r-2.2,0,Math.PI*2);ctx.stroke();

    ctx.fillStyle='rgba(9,22,18,0.90)';
    ctx.beginPath();ctx.roundRect?ctx.roundRect(r-7.5,3,15,11,5.5):ctx.arc(r,8.5,6.5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(200,238,216,0.45)';ctx.lineWidth=0.9;ctx.stroke();
    ctx.fillStyle='rgba(244,252,242,0.96)';ctx.font='700 8.5px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('N',r,8.8);
    ctx.restore();
  }
}
