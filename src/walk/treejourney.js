// SPDX-License-Identifier: MPL-2.0
// v1.35 · 时间轴、树牌和休息入口共用一份宿主投影。书签只由宿主持久化。
import {track,dateText,weekKey} from './atlas.js';
import {addCalendarDays,treeStage} from './growth.js';
import {MemoryWood} from './memorywood.js';

const $=id=>document.getElementById(id);
const mins=ms=>ms>0&&ms<60000?'不足 1 分钟':Math.floor(ms/60000)+' 分钟';
const stages=['初植','抽枝','展冠','成荫'];
function action(parent,id,text,run){
  const b=document.createElement('button');
  b.type='button';b.id=id;b.textContent=text;b.className='journeyBtn';b.onclick=run;
  parent.append(b);return b;
}
export class TreeJourney{
  constructor(app,{send,status,refresh}){
    this.app=app;this.send=send;this.status=status;
    this.data=null;this.pending=false;this.compareDay='';this.round=null;
    const bar=$('groveBar'),row=document.createElement('div');
    row.className='journeyRow';row.id='journeyRow';bar.append(row);
    this.roundBtn=action($('quickBreak'),'roundGrove','看这轮成果',()=>this.openResult());
    $('quickBreak').prepend(this.roundBtn);this.roundBtn.hidden=true;
    this.latest=action(row,'memoryLatest','最近成果',()=>this.openResult());
    this.back=action(row,'memoryBack','重访收藏',()=>this.goBack());
    this.remove=action(row,'memoryRemove','移除书签',()=>this.pin(null,true));
    this.compare=action(row,'sameView','对照上周',()=>this.toggleDate());
    this.compare.title='同一机位比较今天和七天前，按当前工作记录重建';
    this.height=action(row,'groveHigh','俯看林段',()=>this.changeView());
    this.fly=action(row,'flyWeek','飞过本周',()=>this.flyWeek());
    this.memorial=new MemoryWood(this,row);
    this.fly.title='从本周一看到今天，随时按 Esc 停止。本周没有新树时，短看新芽或木屋';
    this.openTree=action(row,'journeyTree','查看树牌',()=>{const t=this.focused();if(t)this.app.showTree(t.id)});
    this.previous=action(row,'roundPrev','上一棵',()=>this.step(-1));
    this.next=action(row,'roundNext','下一棵',()=>this.step(1));
    this.detail=document.createElement('span');this.detail.className='journeyHint';
    this.detail.setAttribute('role','status');row.append(this.detail);
    this.row=row;
    const period=this.period=document.createElement('select');
    period.id='projectPeriod';period.setAttribute('aria-label','项目足迹范围');
    for(const [key,label] of [['all','全部足迹'],['week','本周足迹'],['month','本月足迹']]){
      const opt=document.createElement('option');opt.value=key;opt.textContent=label;period.append(opt);
    }
    period.title='以回看截止日所在周或月为准。每周从星期一开始。';
    $('grovePrevSpot').parentElement.prepend(period);
    period.onchange=()=>{
      const r=app.replayCtrl;r.stopPlayback('manual');r.activeClusterIndex=-1;
      refresh();
      const list=this.clusters();
      if(list.length)this.look(list.at(-1).firstTreeId);
      else status('这段时间还没有该项目参与的树');
    };
  }
  start(){
    const r=this.app.replayCtrl,d=r.effectiveAsOfDay;
    if(!r.isReplay||!d||r.effectiveFilter===null)return null;
    if(this.period.value==='week')return weekKey(d);
    return this.period.value==='month'?d.slice(0,7)+'-01':null;
  }
  clusters(){
    const r=this.app.replayCtrl,start=this.start();
    const list=r.activeGrove?.getProjectDayClusters(r.effectiveFilter,r.effectiveAsOfDay)||[];
    return start?list.filter(c=>c.day>=start):list;
  }
  limitSummary(summary){
    const r=this.app.replayCtrl,from=this.start();
    if(!summary||!from)return;
    const previous=r.activeGrove.getSnapshotAt(addCalendarDays(from,-1),r.effectiveFilter).filtered;
    if(previous){
      summary.workMs-=previous.workMs;
      summary.participatedTrees-=previous.treeCount;
      summary.coCultivatedTrees-=previous.coCultivatedCount;
    }
    summary.rangeStart=from;
  }
  valid(){
    const a=this.app,d=this.data;
    return !!(d&&!a.preview&&!a.coach?.active&&a.features.replayUi!==false&&
      d.revision===a.source?.revision&&(!a.groveAsm.latestMeta||d.session===a.groveAsm.latestMeta.session)&&
      !a._pendingAtlasRebuild&&!a.replayCtrl.liveUpdatePending);
  }
  receive(d){
    const a=this.app,meta=a.groveAsm.latestMeta;
    if(d.revision!==a.source?.revision||meta&&d.session!==meta.session||!Number.isSafeInteger(d.session))return;
    if(d.action==='set'||d.action==='clear'||d.ok===false){
      clearTimeout(this.timer);this.pending=false;
      this.status(d.message||(d.ok===false?'未能保存，原书签已保留':d.action==='clear'?'已移除树木书签':'已记住这棵树'));
    }
    if(d.ok!==false)this.data=d;
    this.sync();
    if(d.action==='show-result'&&a.inBreak&&!document.body.classList.contains('rest-ending')){
      if(d.latest)this.openResult();
      else this.status('还没有可显示的成果，先在这里歇一歇。');
    }
  }
  clear(){
    clearTimeout(this.timer);this.pending=false;this.data=null;
    this.memorial.leave();
    this.reset();this.sync();
  }
  reset(){
    this.round=null;this.compareDay='';this.detail.textContent='';
  }
  pinControl(container,id){
    if(!this.valid())return;
    const revision=this.data.revision;
    const b=action(container,'memoryPin','',()=>{
      if(this.valid()&&revision===this.data.revision)this.pin(id);
    });
    b.dataset.tree=String(id);
    this.updatePin();
  }
  updatePin(){
    const b=$('memoryPin');if(!b)return;
    const old=this.data?.remembered;
    const same=old?.match==='exact'&&old.treeIndex===Number(b.dataset.tree);
    b.hidden=!this.valid();b.disabled=this.pending;
    b.textContent=this.pending?'正在保存…':same?'已记住 · 移除书签':old?'改为记住这棵树':'记住这棵树';
    b.title='本机只保留一处树木书签。来源不足的旧树按日重访。';
  }
  pin(id,clear=false){
    if(!this.valid()||this.pending)return;
    const {remembered,session,revision}=this.data;
    const remove=clear||remembered?.match==='exact'&&remembered.treeIndex===id;
    if(!remove&&!this.app.park.map.trees.has(id))return;
    this.pending=true;this.updatePin();
    this.timer=setTimeout(()=>{this.pending=false;this.updatePin();this.status('暂未收到保存确认，请稍后重试');},5000);
    this.send('remember|'+session+'|'+revision+'|'+(remove?'clear':'set|'+id));
  }
  focused(){
    const p=this.app.park;
    if(!p?.replayInspect||!this.app.inReplay)return null;
    const t=p.map.trees.get(p.replayTreeId);
    const r=this.app.replayCtrl,start=this.start();
    if(!t||t.day>r.effectiveAsOfDay||start&&t.day<start)return null;
    if(r.effectiveFilter!==null&&!r.activeGrove?.getTreeInfo(t.id,r.effectiveAsOfDay,r.effectiveFilter).matchesFilter)return null;
    return t;
  }
  enter(){
    if(!this.valid())return false;
    const a=this.app,r=a.replayCtrl;
    if(!a.inReplay&&!a.openReplay())return false;
    r.stopPlayback('manual');r.setProjectFilter(null);r.goToToday();
    this.reset();return true;
  }
  openResult(){
    const info=this.data?.latest;if(!info||!this.enter())return;
    $('notice').hidden=true;
    this.round=info;
    if(info.treeIndex>=0&&this.look(info.treeIndex,info.day))return;
    const p=this.app.park;
    if(info.carryMs>0&&this.app.features.growthStages!==false){
      // 将入口陶盆放在控制条上方。
      const x=track(3.6)+2.25,z=-3.6,cz=z+1.32,cx=x-.86;
      const pitch=Math.atan2(p.walkHeight(x,z)+.14-p.walkHeight(cx,cz)-1.24,Math.hypot(x-cx,cz-z));
      p.setReplayCamera(cx,cz,Math.atan2(x-cx,cz-z),pitch,{treeId:null,pot:true});
    }else if(info.day)this.day(info.day);
    this.sync();
  }
  goBack(){
    const b=this.data?.remembered;if(!b||!this.enter())return;
    $('notice').hidden=true;
    if(b.match==='exact'&&this.look(b.treeIndex,b.day))return;
    const hasDay=b.day&&this.day(b.day);
    this.status(!hasDay?'原记录已变化，找不到对应林段':b.match==='ambiguous'?'找到多条可能的记录，请从日期牌核对':'来源不足，已按日期定位');
    this.sync();
  }
  day(day){
    const p=this.app.park,d=p.map.days.find(d=>d.day===day);
    if(!d)return false;
    const s=d.s-6;p.setReplayCamera(track(s),-s,Math.atan2(track(d.s)-track(s),6),-.18,{treeId:null});return true;
  }
  look(id,day){
    const p=this.app.park,t=p.map.trees.get(id);
    if(!t||day&&t.day!==day||t.day>this.app.replayCtrl.effectiveAsOfDay)return false;
    const x=track(t.s),lead=3.25,dx=x-t.x,len=Math.hypot(dx,lead),k=Math.min(1,5.6/len);
    p.setReplayCamera(t.x+dx*k,t.z+lead*k,Math.atan2(-dx,lead),0,{treeId:id});
    this.sync();return true;
  }
  ids(){
    const f=this.round;if(!f?.exactRound)return [];
    if(Array.isArray(f.treeIds))return f.treeIds;
    if(f.firstIndex>=0&&f.count<=128&&f.treeIndex-f.firstIndex+1===f.count)
      return Array.from({length:f.count},(_,i)=>f.firstIndex+i);
    return [];
  }
  step(delta){
    const ids=this.ids(),i=ids.indexOf(this.focused()?.id);
    if(i>=0&&ids[i+delta]!=null)this.look(ids[i+delta]);
  }
  toggleDate(){
    const r=this.app.replayCtrl;
    r.stopPlayback('manual');this.round=null;
    const from=r.activeAtlas?.today||this.app.source?.today;
    if(!from)return;
    const day=this.compareDay?from:addCalendarDays(from,-7);
    this.compareDay=this.compareDay?'':day;
    r.setDate(day,{allowBeforeMin:true,source:'compare'});this.sync();
  }
  flyWeek(){
    const a=this.app,p=a.park,r=a.replayCtrl;
    if(!a.inReplay||!p||a.preview||r.liveUpdatePending||a._pendingAtlasRebuild)return;
    if(a.inBreak&&a.restLeft<=10000){this.status('休息即将结束，稍后再看。');return;}
    const today=a.source.today,monday=weekKey(today),filter=r.effectiveFilter;
    const days=[];
    for(const row of p.map.days){
      if(row.day<monday||row.day>today)continue;
      const trees=filter===null?row.trees:row.trees.filter(t=>r.activeGrove?.getTreeInfo(t.id,today,filter)?.matchesFilter);
      if(trees.length)days.push({day:row.day,s:row.s,count:trees.length,trees});
    }
    a.exitReplay({restoreFocus:false});
    p.companion?.manualWalk?.();
    const res=p.startCinematic('week_forest',{today,days,personalTour:true,project:filter!==null});
    if(!res?.ok)this.status('暂时无法取景，已回到漫步前的位置。');
    $('scene').focus({preventScroll:true});
  }
  changeView(){
    const r=this.app.replayCtrl,p=this.app.park;
    const t=this.focused();
    if(p.replayOverview&&t){this.look(t.id);return;}
    const target=t||p.map.trees.get(this.clusters().at(-1)?.firstTreeId);
    if(!target){this.status('这个范围还没有可俯看的树');return;}
    p.setReplayCamera(track(target.s),target.z+13,0,-1.02,{treeId:target.id,overview:true});
    this.sync();
  }
  sync(){
    const a=this.app,r=a.replayCtrl,valid=this.valid(),d=this.data;
    this.updatePin();
    this.roundBtn.hidden=!(valid&&d.latest&&a.inBreak&&!a.inReplay);
    const roundText=d?.latest?.exactRound?'看这轮成果':'最近成果';
    if(this.roundBtn.textContent!==roundText)this.roundBtn.textContent=roundText;
    this.row.hidden=!a.inReplay;
    this.memorial.sync();
    if(!a.inReplay){this.period.value='all';this.reset();return;}
    if(r.effectiveFilter===null)this.period.value='all';
    const t=this.focused(),b=d?.remembered;
    this.latest.hidden=!valid||!d.latest;
    this.latest.textContent=d?.latest?.exactRound?'看这轮成果':'最近成果';
    this.back.hidden=!valid||!b;
    this.remove.hidden=this.back.hidden||b?.match==='exact';
    this.back.textContent=b?.match==='exact'?'重访收藏':'重访日期';
    this.back.disabled=b?.match==='missing';
    this.back.title=b?.match==='missing'?'原记录已不存在，可移除旧书签':'回到上一次在本机记住的成果';
    this.openTree.hidden=!t||a._pendingAtlasRebuild;
    this.height.hidden=!a.park?.total;
    this.fly.disabled=!!r.liveUpdatePending||!!a._pendingAtlasRebuild||(a.inBreak&&a.restLeft<=10000);
    this.fly.textContent=r.effectiveFilter===null?'飞过本周':'飞过本周项目';
    this.height.textContent=a.park?.replayOverview&&t?'近看这棵树':'俯看林段';
    if(r.effectiveAsOfDay!==this.compareDay)this.compareDay='';
    this.compare.textContent=this.compareDay?'回到今天':'对照上周';
    this.compare.setAttribute('aria-pressed',String(!!this.compareDay));
    const f=this.round;
    const ids=this.ids(),at=ids.indexOf(t?.id);
    this.previous.hidden=this.next.hidden=at<0||ids.length<2;
    this.previous.disabled=at<=0;
    this.next.disabled=at<0||at+1>=ids.length;
    let label='';
    if(f?.exactRound)label='本轮 '+mins(f.workMs)+' · '+(f.count?'种下 '+f.count+' 棵':'未种新树 · 全林余 '+mins(f.carryMs));
    else if(t)label=dateText(t.day)+' · '+(a.source.names?.[t.species]||'树')+' #'+(t.id+1)+' · '+(stages[treeStage(t.day,r.effectiveAsOfDay)]||'');
    else if(this.compareDay)label='上周同日 · 保持当前机位';
    this.detail.textContent=label;
    this.detail.hidden=!label;
  }
}
