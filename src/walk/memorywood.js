// SPDX-License-Identifier: MPL-2.0
// 纪念林是回看镜头中的临时景观。无工作树写入、无新存档字段，不发送项目正文。
import * as T from './three.module.min.js';
import {SceneBatch,buildTree,disposeGroup,tint} from './geometry.js';
import {random} from './atlas.js';
import {macroTerrainY} from './openworld.js';
import {L} from './walklang.js';

export const keepsakeSites=Object.freeze({
  sakura:{x:-85.6,z:-34.1,eye:10.8},
  bamboo:{x:98,z:-60.2,eye:11.2}
});
const pageSize=8;
const pattern=[[0,.55],[-2.62,-.85],[2.62,-1.2],[-4.6,.52],[4.5,.66],[-4.2,-3.92],[-1.1,-4.74],[2.32,-4.39]];

// 令牌仅在当前项目版本有效。严格按项目索引、显示范围和日期交集取原树，
// 不依据同名文本或数组中的临时排序推断归属。
export function memoryRows(grove,map,token,through,from){
  if(!grove?.canFilter||!Number.isSafeInteger(token)||token<=0||!map||!through)return [];
  const entries=[],seen=new Set();
  const clusters=grove.getProjectDayClusters(token,through);
  for(let i=clusters.length-1;i>=0;i--){
    const day=clusters[i];
    if(day.day>through||from&&day.day<from)continue;
    for(const id of day.treeIds){
      if(seen.has(id))continue;
      const t=map.trees.get(id);
      if(!t||t.day!==day.day)continue;
      seen.add(id);entries.push({id,day:t.day,species:t.species});
    }
  }
  return entries;
}

function cairn(b,x,y,z,bronze,night){
  b.tube(x,y+.12,z,.235,.61,.196,'#767763',7);
  b.box(x,y+.43,z,.55,.07,.55,bronze);
  b.box(x,y+.62,z,.36,.33,.36,night?'#ffce72':'#ffe5a7');
  for(const i of [-.17,.17])for(const j of [-.17,.17])b.box(x+i,y+.62,z+j,.036,.34,.036,bronze);
  b.tube(x,y+.87,z,.395,.2,.14,bronze,4,[0,Math.PI*.25,0]);
  b.ell(x,y+.98,z,.072,.1,.072,'#d8ba76');
}

// 只在观察镜头下出现，每一棵有原记录，八棵一页。使用当前季节、树种和
// 地表高度，地面禁止玩家进入该展示姿态，因此不用在世界里另设永久碰撞。
export function buildMemoryWood(park,site,list,accent){
  const group=new T.Group(),b=new SceneBatch(83163),rng=random(2842);
  const hill=(x,z)=>macroTerrainY(x,z,park.total);
  const winter=park.season===4,sakura=site===keepsakeSites.sakura;
  const brass=sakura?'#884b32':'#376452',leaf=sakura?'#ea9389':'#7cb997';
  const slate=winter?'#cee2e4':'#828c7c',floor=winter?'#dcebee':sakura?'#8ea055':'#6a935c';
  group.name='ProjectMemorial';group.userData.noOcclude=true;
  const centres=[];
  for(const [i,item] of list.entries()){
    const [dx,dz]=pattern[i],x=site.x+dx,z=site.z+dz,y=hill(x,z);
    const geo=buildTree(item.species,park.season,item.id%24,false,3);
    const tree=new T.Mesh(geo,park.mat);
    geo.computeBoundingBox();
    const max=geo.boundingBox.max,min=geo.boundingBox.min;
    const size=Math.min((i===0?3.55:i>4?3.95:3.1+rng()*.54)/max.y,3.08/Math.max(max.x-min.x,max.z-min.z));
    tree.scale.setScalar(size);tree.position.set(x,y+.16,z);tree.rotation.y=item.id*.62;
    tree.castShadow=park.getQualityProfile()?.shadows!==false;tree.receiveShadow=true;group.add(tree);
    const rootY=y+.18;
    b.ell(x,y-.13,z,.91,.33,.83,tint(floor,leaf,.08));
    for(let j=0;j<9;j++){
      const a=j*2.39996,rad=.52+.47*rng(),u=x+Math.sin(a)*rad,v=z+Math.cos(a)*rad;
      const hue=tint(slate,floor,rng()*.83),h=hill(u,v);
      const n=.09+rng()*.135;
      b.ell(u,h-.03,v,n,n*.67,n*.8,hue,[.045,a,0]);
      if(!winter&&j%3===0)b.ell(u,h+n*.61,v,.06,.038,.057,j%2?'#ffeab9':leaf);
    }
    b.tube(x,rootY+.33,z,.16,.085,.16,accent,9);
    centres.push({x,y:rootY,z,top:rootY+max.y*size});
  }
  for(const sign of [-1,1]){
    for(let n=0;n<14;n++){
      const a=.18+.118*n,dx=sign*6.25*Math.sin(a),dz=3.76*Math.cos(a)-.29;
      const x=site.x+dx,z=site.z+dz,y=hill(x,z);
      b.ell(x,y-.063,z,.38,.14,.29,tint(slate,brass,.12+rng()*.21),[0,a*sign,.02]);
      if(n===1||n===10)cairn(b,x,y,z,brass,park.light>=3);
    }
  }
  for(let n=0;n<5;n++){
    const x=site.x+.22*Math.sin(n*1.4),z=site.z+1.4+n*.76;
    b.ell(x,hill(x,z)-.015,z,.54,.12,.38,tint(slate,'#f6e5be',.22),[0,.15*Math.sin(n),0]);
  }
  const mesh=b.mesh(group,park.mat,true,true);mesh.userData.noOcclude=true;
  const gold=new T.MeshBasicMaterial({color:'#ffe18a',side:T.DoubleSide});
  const ring=new T.Mesh(new T.TorusGeometry(.57,.033,5,30),gold);
  ring.userData.ownMaterial=true;ring.rotation.x=Math.PI*.5;
  group.add(ring);
  const marker=new T.Mesh(new T.OctahedronGeometry(.13),gold);
  marker.scale.set(.82,1.4,.82);group.add(marker);
  park.outdoors.add(group);
  return {group,centres,mark(i){
    const t=centres[i];if(!t)return;
    ring.position.set(t.x,t.y+.086,t.z);
    marker.position.set(t.x,t.top+.27,t.z);
  }};
}

function control(panel,tag,label){
  const e=document.createElement(tag);
  if(tag==='button'){e.type='button';e.textContent=label;}
  e.setAttribute('aria-label',label);panel.append(e);return e;
}
function addChoice(el,value,text){
  const option=document.createElement('option');
  option.value=value;option.textContent=text;el.append(option);
}

export class MemoryWood{
  constructor(journey,row){
    this.journey=journey;this.app=journey.app;
    const site=this.site=control(row,'select',L('项目纪念林','Project grove'));site.id='memoryWood';
    site.className='groveProjectSelect memorialSite';site.hidden=true;
    addChoice(site,'',L('项目纪念林','Project grove'));
    addChoice(site,'sakura',L('樱湾纪念林','Cherry bay'));
    addChoice(site,'bamboo',L('竹海纪念林','Bamboo grove'));
    const panel=this.panel=control(row,'div',L('项目纪念林选项','Project grove options'));
    panel.className='memorialBar';panel.hidden=true;
    this.title=control(panel,'span',L('当前范围','Selection'));
    this.title.setAttribute('role','status');
    this.prev=control(panel,'button','‹');this.prev.setAttribute('aria-label',L('上一片','Previous grove'));
    this.picker=control(panel,'select',L('选择原树','Select an original tree'));
    this.next=control(panel,'button','›');this.next.setAttribute('aria-label',L('下一片','Next grove'));
    this.go=control(panel,'button',L('定位原树','Visit original'));
    this.back=control(panel,'button',L('回到出发点','Return to start'));
    site.onchange=()=>{if(site.value)this.open(site.value);else this.leave();};
    this.picker.onchange=()=>this.highlight();
    this.prev.onclick=()=>this.pageBy(-1);this.next.onclick=()=>this.pageBy(1);
    this.go.onclick=()=>this.visit();
    this.back.onclick=()=>this.app.exitReplay();
    this.page=0;this.items=[];
  }
  eligible(){
    const a=this.app,r=a.replayCtrl;
    return !!(a.inReplay&&!a.preview&&!a._pendingAtlasRebuild&&!r.liveUpdatePending&&
      r.activeGrove?.canFilter&&r.effectiveFilter>0&&!r.activeGrove.sample&&
      r.activeGrove.revision===a.source?.revision&&(!a.inBreak||a.restLeft>10000));
  }
  key(){
    const r=this.app.replayCtrl;
    return [r.activeGrove.revision,r.activeGrove.projectRev,r.effectiveFilter,r.effectiveAsOfDay,this.journey.start()].join('|');
  }
  clear(){
    if(this.garden){
      disposeGroup(this.garden.group);
      this.garden=null;
      this.app.park?.markDirty();
    }
    if(this.app.park?.memorial===this)this.app.park.memorial=null;
    this.panel.hidden=true;
    this.picker.replaceChildren();
    this.items=[];this.title.textContent='';this.site.value='';this.current=null;
  }
  leave(){
    const a=this.app,p=a.park;
    this.clear();
    if(a.inReplay&&p?.replayMemorial){
      p.replayMemorial=false;
      p.setReplayCamera(0,4,0,-.18,{treeId:null});
    }
  }
  sync(){
    this.site.hidden=!this.eligible();
    if(!this.current)return;
    const r=this.app.replayCtrl,p=this.app.park;
    if(!p?.replayMemorial||!this.app.inReplay){this.clear();return;}
    if(this.site.hidden||r.playing||this.current.token!==r.effectiveFilter){this.leave();return;}
    if(this.key()!==this.current.key||r.activeGrove!==this.current.index||!this.garden?.group.parent)this.open(this.current.place);
  }
  open(place){
    if(!Object.hasOwn(keepsakeSites,place)||!this.eligible()){this.leave();return;}
    const a=this.app,r=a.replayCtrl,p=a.park,site=keepsakeSites[place];
    r.stopPlayback('manual');
    const items=memoryRows(r.activeGrove,p.map,r.effectiveFilter,r.effectiveAsOfDay,this.journey.start());
    if(!items.length){this.leave();this.journey.status(L('所选范围还没有这个项目的树。','No project trees in this range.'));return;}
    this.clear();
    this.items=items;this.page=0;this.site.value=place;
    p.memorial=this;
    this.current={token:r.effectiveFilter,key:this.key(),place,index:r.activeGrove};
    this.draw();
    const y=macroTerrainY(site.x,site.z,p.total)+8.4;
    p.setReplayCamera(site.x,site.z+site.eye,0,-.438,{treeId:null,memorialY:y});
  }
  draw(){
    const p=this.app.park;
    if(this.garden)disposeGroup(this.garden.group);
    const offset=this.page*pageSize,list=this.items.slice(offset,offset+pageSize);
    const {index,token,place}=this.current;
    const accent=index.getProjectMeta(token).color||'#d8b187';
    this.garden=buildMemoryWood(p,keepsakeSites[place],list,accent);
    this.prev.hidden=this.next.hidden=this.items.length<=pageSize;
    this.prev.disabled=!this.page;this.next.disabled=offset+pageSize>=this.items.length;
    this.picker.replaceChildren();
    for(const t of list)addChoice(this.picker,String(t.id),t.day+' · #'+(t.id+1));
    const subset=this.items.length>pageSize?' · '+(offset+1)+'–'+(offset+list.length):'';
    this.title.textContent=L('参与 '+this.items.length+' 棵','Contributed to '+this.items.length+' trees')+subset+L(' · 不重复计数',' · Linked only');
    this.panel.hidden=false;
    this.highlight();
  }
  pageBy(delta){
    if(!this.current||!this.eligible()||this.current.key!==this.key())return;
    const next=this.page+delta;
    if(next<0||next*pageSize>=this.items.length)return;
    this.page=next;this.draw();
  }
  highlight(){
    this.garden?.mark(this.picker.selectedIndex);
    this.app.park?.markDirty();
  }
  visit(){
    if(!this.current||!this.eligible()||this.current.key!==this.key()||this.current.index!==this.app.replayCtrl.activeGrove){this.leave();return;}
    const item=this.items[this.page*pageSize+this.picker.selectedIndex];
    if(!item)return;
    const info=this.current.index.getTreeInfo(item.id,this.app.replayCtrl.effectiveAsOfDay,this.current.token);
    this.clear();
    if(info?.matchesFilter&&this.journey.look(item.id,item.day))return;
    if(!this.journey.day(item.day)){
      this.leave();
      this.journey.status(L('原记录已变化，请刷新后查看。','Records changed. Refresh the view.'));
    }
  }
}
