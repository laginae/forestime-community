// SPDX-License-Identifier: MPL-2.0
import {FutureArt,legacyGarden} from './futureart.js';
import {L} from './walklang.js';
import {insetCache} from './eco.js';
import {ProjectWalk,trailSeasons,keepsakes,trailKey} from './futuretrail.js';

function el(parent,tag,style,text){
 const e=document.createElement(tag);e.className=style;
 if(text!=null)e.textContent=text;parent.append(e);return e;
}
function btn(parent,txt,act,style=''){
 const b=el(parent,'button',style,txt);b.type='button';b.onclick=act;return b;
}
const labels=()=>[L('计划苗圃','Nursery'),L('时光回廊','Time walk'),L('愿景山','Summit'),L('林间书桌','Desk'),L('项目小径','Project trail')];
const modes=['seeds','days','peak','desk','trail'];
function mask(model){
 if(!model)return;
 for(const row of [...model.plots,...(model.trail?.nodes||[])])row.title=null;
}
const $=id=>document.getElementById(id);
const stages=()=>[L('种子','Seed'),L('萌芽','Sprout'),L('幼树','Sapling'),L('花开','Bloom')];
export class FutureVisit{
 constructor(app,actions){
   this.app=app;Object.assign(this,actions);this.open=false;this.serial=0;this.version=0;
   this.layer=el(document.body,'section','futureLayer');
   this.layer.hidden=true;this.layer.setAttribute('data-preserve-text','');
   this.layer.setAttribute('role','dialog');this.layer.setAttribute('aria-modal','true');
 }
 show(mode='seeds',index=null,page=0){
   const a=this.app,p=a.park;
   if(this.open||!p||!a.source?.futureHost)return;
   if(a.inReplay||a.preview||a.leisure?.activeMode||a.coach?.active||a.replayCtrl?.liveUpdatePending||a.inBreak&&a.restLeft<=10000){
     p.events.notice?.(L('请先退出其他活动，或等本次休息结束。','Leave the current activity or wait for this break to end.'));return;
   }
   a.worldMap.close();p.cancelWarp();p.stopCinematic('future');p.stopWeekTour();p.cancelFlightWork();p.keys.clear();
   a.modeHub?.closeAllLayers?.('future');this.quiet();
   this.open=true;this.mode=mode;this.selected=index??(mode==='days'?6:0);this.closeView=false;
   this.revisiting=false;this.rememberFirst=mode==='seeds'&&index!=null;
   this.night=p.light===4;this.shown=false;this.tour=false;this.model=null;
   this.releaseStep=e=>{const w=this.walk;if(w){w.keys.delete(e.code);if(e.code==='ArrowUp')w.keys.delete('KeyW');if(e.code==='ArrowDown')w.keys.delete('KeyS');}};
   this.stopWalk=()=>this.walk?.stop();
   window.addEventListener('keyup',this.releaseStep);
   window.addEventListener('blur',this.stopWalk);
   document.body.classList.add('atPortal');$('hud').inert=true;
   const ui=this.layer;ui.hidden=false;ui.setAttribute('aria-label',L('未来林地','Future grove'));
   this.stage=el(ui,'div','fgStage');
   const top=el(ui,'div','fgTop');
   this.exit=btn(top,L('‹   返回原处','‹   Return'),()=>this.leave(),'fgExit');
   this.time=el(top,'span','fgTime',a.inBreak?$('clock').textContent:'');this.time.hidden=!a.inBreak;
   const nav=el(top,'div','fgNav');
   this.tabs=labels().map((name,i)=>btn(nav,name,()=>this.switch(modes[i])));
   this.light=btn(top,this.night?L('晨光','Dawn'):L('夜色','Night'),()=>{
     this.night=!this.night;this.light.textContent=this.night?L('晨光','Dawn'):L('夜色','Night');
     if(this.walk)this.trailView(true);else if(this.model){if(legacyGarden)this.rebuild();else this.art?.setNight(this.night);}
   });
   this.card=el(ui,'section','fgCard');
   this.stage.onpointerdown=e=>{
      if(e.button!==0)return;if(this.tour){this.tour=false;this.redraw();}
      this.stage.setPointerCapture(e.pointerId);this.drag={x:e.clientX,y:e.clientY,d:0};
   };
   this.stage.onpointermove=e=>{
      if(!this.drag)return;
      const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;
      this.drag={x:e.clientX,y:e.clientY,d:this.drag.d+Math.abs(dx)+Math.abs(dy)};
      if(this.drag.d>4)(this.walk||this.art)?.drag(dx,dy);
   };
   this.stage.onpointercancel=()=>{this.drag=null};
   this.stage.onpointerup=e=>{
     const d=this.drag;this.drag=null;
     if(this.walk&&d&&d.d<=5){
       const r=p.renderer.domElement.getBoundingClientRect();
       const i=this.walk.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
       if(i>=0)this.visitStop(i);return;
     }
     if(!d||d.d>5||!this.art||!['days','seeds'].includes(this.mode))return;
     const r=p.renderer.domElement.getBoundingClientRect();
     const hit=this.art.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
     if(hit>=0)this.select(hit,true);
   };
   this.stage.onwheel=e=>{e.preventDefault();if(this.walk){this.walk.stop();this.walk.walk(e.deltaY*.006);}else this.art?.wheel(e.deltaY)};
   this.tools=el(ui,'div','fgTools');
   this.measures=insetCache(()=>{
     const narrow=innerWidth<770;
     return narrow?{right:0,bottom:Math.max(0,innerHeight-this.tools.getBoundingClientRect().top),top:top.getBoundingClientRect().bottom}
       :{right:this.card.offsetWidth+14,bottom:0,top:0};
   },top,this.card,this.tools,this.stage);
   ui.tabIndex=-1;ui.focus({preventScroll:true});
   this.read(page);
 }
 request(page,poll=false){
    this.refresh=performance.now()+16000;
    const command=this.mode==='trail'&&this.shown?'readTrail':'read';
    this.send('future|'+command+'|'+page+'|'+Number(this.shown)+'|'+Number(this.mode==='peak')+'|'+(++this.serial)+'|'+(poll?this.version:0));
 }
 read(page){
    this.build?.dispose();this.build=null;
    if(this.model?.reveal)mask(this.model);
    this.walk?.stop();
    this.waiting=true;this.tour=false;this.card.replaceChildren();this.tools.replaceChildren();
    el(this.card,'p','',L('正在翻开计划…','Opening plans…'));
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(this.waiting&&this.open){
      this.card.replaceChildren();el(this.card,'p','',L('尚未取得计划。','Plans unavailable.'));
      btn(this.card,L('重试','Retry'),()=>this.read(page));
    }},5000);
    if(this.revisiting&&this.model){
      this.refresh=performance.now()+16000;
      this.send('future|resume|'+this.model.version+'|'+(++this.serial));
    }else this.request(page);
 }
 receive(model){
   if(!this.open||!Array.isArray(model.plots)||!Array.isArray(model.days)||model.days.length!==14)return;
   if((model.request&&model.request!==this.serial)||model.version<=this.version||
      (model.revision!=null&&model.revision!==this.app.park.atlas.revision))return;
   this.version=model.version;
   const before=this.model;
   if(before?.reveal)mask(before);
   if(model.trail&&(!Array.isArray(model.trail.nodes)||model.trail.nodes.length>12))model.trail=null;
   model.reveal=!!this.shown&&model.reveal===true;
   if(!model.reveal)mask(model);
   clearTimeout(this.timer);this.model=model;this.shown=model.reveal;this.waiting=false;
   if(Number.isInteger(model.focusSlot)&&model.focusSlot>=0&&model.plots[model.focusSlot]){
     this.mode='seeds';this.selected=model.focusSlot;this.tour=false;this.closeView=true;
   }else if(model.visitTrail){this.mode='trail';this.tour=false;}
   else if(this.mode==='seeds'&&before?.page===model.page&&before.plots[this.selected]?.key!=null){
     const k=before.plots[this.selected].key,match=model.plots.findIndex(x=>x.key===k);
     if(match>=0)this.selected=match;
     else{this.closeView=false;this.selected=0;model.notice=L('当前位置有变，请重新选择。','The list changed. Please choose again.');}
   }
   if(this.mode==='trail'&&model.trail){this.trailView();return;}
   if(this.mode==='trail')this.mode='seeds';
   this.clearTrail();
   if(this.revisiting){
     this.revisiting=false;
     this.closeView=Number.isInteger(model.returnSlot)&&!!model.plots[model.returnSlot];
     this.selected=this.closeView?model.returnSlot:0;
   }
   if(this.rememberFirst){
     this.rememberFirst=false;
     if(model.plots[this.selected])this.command('mark',this.selected);
   }
   if(this.mode!=='days')this.selected=Math.min(this.selected,Math.max(0,model.plots.length-1));
   if(!this.art||legacyGarden){this.rebuild();return;}
   this.art.refresh(model);
   if(this.art.mode!==this.mode||this.art.idx!==this.selected||before?.page!==model.page||this.art.close!==this.closeView)
      this.art.move(this.mode,this.selected,this.closeView);
   const buttons=this.card.querySelectorAll('button'),at=[...buttons].indexOf(document.activeElement);
   this.redraw();
   if(at!==-1)this.card.querySelectorAll('button')[at]?.focus({preventScroll:true});
 }
 rebuild(){
   this.art?.dispose();this.art=null;
   this.build?.dispose();this.build=null;
   const p=this.app.park;
   if(!legacyGarden){
     this.build=FutureArt.prepare(p.renderer,this.model,{night:this.night,low:p.quality===1,soft:p.soft});
     this.stage.setAttribute('aria-busy','true');
     this.redraw();return;
   }
   this.art=new FutureArt(p.renderer,this.model,{night:this.night,low:p.quality===1,soft:p.soft});
   this.art.move(this.mode,this.selected,this.closeView,true);this.redraw();
 }
 switch(mode){
   if(!this.model||this.waiting)return;
   const changed=(mode==='peak')!==this.model.annual;
   const old=this.mode;
   if(mode==='trail'&&!this.model.trail&&!this.model.annual)return;
   if(mode==='trail'&&old!=='trail')this.shown=false;
   if(old==='trail'&&mode!=='trail'){this.clearTrail();this.shown=false;mask(this.model);this.model.reveal=false;}
   this.mode=mode;this.selected=mode==='days'?6:0;this.closeView=false;this.tour=false;
   if(changed||mode==='trail'&&old!=='trail'){this.read(0);return;}
   if(mode==='trail'){this.trailView();return;}
   if(old==='trail'){this.rebuild();return;}
   this.art?.move(mode,this.selected);this.redraw();
 }
 select(i,close=false){
   if(!this.model||this.waiting)return;
   if(this.mode==='seeds'&&!this.tour&&this.model?.plots[i]){
     this.command('mark',i);this.model.canReturn=true;
   }
   this.selected=i;this.closeView=close;
   this.art?.move(this.mode,i,close);this.redraw();
 }
 overview(){
   if(!this.model||this.waiting)return;
   this.tour=false;this.closeView=false;
   this.art?.move(this.mode,this.selected,false);this.redraw();
 }
 command(kind,n=0){if(!this.waiting&&this.model)this.send('future|'+kind+'|'+this.model.version+'|'+n);}
 shift(step){
   const count=this.mode==='days'?14:this.model?.plots.length;
   if(count)this.select((this.selected+step+count)%count,this.closeView);
 }
 clearTrail(){
   this.walk?.dispose();this.walk=null;this.bar=null;this.activeTrail=null;
   this.layer.classList.remove('atTrail');
 }
 trailView(rebuild=false){
   const t=this.model?.trail;if(!t)return;
   this.build?.dispose();this.build=null;
   this.art?.dispose();this.art=null;
   this.stage.removeAttribute('aria-busy');
   this.layer.classList.add('atTrail');
   const p=this.app.park,key=trailKey(t);
   if(!this.walk||rebuild||this.activeTrail!==key){
      const last=this.walk,keep=last&&last.trail.nodes.map(n=>n.key).join(',')===t.nodes.map(n=>n.key).join(',');
      const cursor=keep?{dist:last.dist,side:last.side,yaw:last.yaw,tilt:last.tilt}:null;
      last?.dispose();
      this.walk=new ProjectWalk(p.renderer,t,{low:p.quality===1,soft:p.soft,night:this.night},cursor);
      this.activeTrail=key;
   }else this.walk.trail=t;
   this.redraw();
 }
 visitStop(i){
   if(this.walk&&!this.waiting){this.walk.goto(i);this.redraw();}
 }
 drawWeek(){
   const a=this.app,g=a.park?.garden,w=g?.week;
   if(!w||!g.enabled||a.preview||a.inReplay||g.capture||a.coach?.active)return;
   const c=el(this.card,'section','fgWeek');
   const n=w.active.filter(Boolean).length;
   el(c,'b','',L('本周叶签　'+n+' 天','This week · '+n+' active days'));
   el(c,'small','',L('按日期回看已确认的练习','Open a day in your exercise journal'));
   const days=el(c,'div','fgWeekDays');
   for(let i=0;i<7;i++){
     const date=new Date(Date.parse(w.week)+i*86400000).toISOString().slice(0,10);
     const b=btn(days,L('一二三四五六日'[i],['M','T','W','T','F','S','S'][i]),()=>{
       if(!this.open||g.week!==w||g.capture||a.inReplay||a.preview||!g.enabled||i>w.today)return;
       this.walk?.stop();this.tour=false;
       this.send('keepsake|day|'+i);
     },w.active[i]?'marked':'');
     b.dataset.day=date;b.disabled=i>w.today;
     b.title=date+(w.active[i]?L(' · 已确认练习',' · Active day'):'');
     b.setAttribute('aria-label',b.title);
     if(i===w.today)b.setAttribute('aria-current','date');
   }
 }
 drawTrail(){
   const c=this.card,m=this.model,t=m.trail,w=this.walk;
   this.selected=w.current;this.playing=w.auto;this.endMarked=w.atEnd;
   const node=t.nodes[this.selected],season=t.season||1;
   const head=el(c,'div','fgTrailHead');
   el(head,'h2','',L('项目小径','Project trail'));
   el(head,'span','',trailSeasons()[season-1]);
   if(t.nodes.length){
      el(c,'p','fgLead',(t.current?L('本周','This week'):L('所选周','Selected week'))+L('  ·  自选节点 ','  ·  Stops ')+t.nodes.length+L('  ·  完成 ','  ·  Done ')+t.nodes.filter(n=>n.stage===3).length);
      const grid=el(c,'div','fgTrailGrid');
      t.nodes.forEach((n,i)=>{
         const b=btn(grid,String(i+1).padStart(2,'0')+(n.stage===3?' ✓':''),()=>this.visitStop(i),this.selected===i?'picked':'');
         b.title=stages()[n.stage];b.setAttribute('aria-pressed',String(this.selected===i));
      });
      if(node){
        el(c,'h3','',m.reveal&&node.title?node.title:L('节点 ','Stop ')+String(this.selected+1).padStart(2,'0')+'  ·  '+stages()[node.stage]);
        const b=btn(c,L('定位这盆计划','Find this planter'),()=>this.command('trailPlot',node.slot),'fgPrimary');
        b.dataset.action='trailPlot';
      }
      if(t.missing)el(c,'p','',L('已隐藏失效节点 ','Hidden unavailable stops: ')+t.missing);
      const row=el(c,'div','fgTrailOptions');
      btn(row,L('调整小径','Edit trail'),()=>this.command('trailSettings')).dataset.action='trailSettings';
      btn(row,m.reveal?L('隐藏名称','Hide titles'):L('显示名称','Show titles'),()=>{this.shown=!this.shown;this.read(m.page)});
   }else{
      const text=t.error?L('本机小径存档暂不可读。','Trail data unavailable.'):
          t.blocked?L('项目入口已隐藏。','Projects are hidden.'):
          t.detached?L('这周的小径已解除关联，可在设置中恢复。','This week was detached. Restore it in settings.'):
          t.missing?L('所选节点已移除或改换项目，请重新选择。','The chosen stops changed project or were removed.'):
          L('先选一个项目，再勾选路旁想保留的计划。也可以先走一圈。','Choose a project and the plans you want to see. Or just explore.');
      el(c,'p','fgLead',text);
      if(!t.blocked)btn(c,t.detached?L('恢复或重选','Restore or edit'):L('选择项目与节点','Choose project & stops'),()=>this.command('trailSettings'),'fgPrimary').dataset.action='trailSettings';
   }
   this.bar=el(c,'progress','fgTrailProgress');this.bar.max=1;this.bar.value=w.dist/w.limit;
   this.bar.setAttribute('aria-label',L('小径进度','Trail position'));
   if(w.atEnd&&node&&!(t.kept&(1<<(season-1)))){
       btn(c,L('收藏 · ','Collect · ')+keepsakes()[season-1],()=>this.command('trailCollect',season),'fgPrimary').dataset.action='trailCollect';
   }else if(!w.atEnd&&node&&!(t.kept&(1<<(season-1))))
       el(c,'p','fgInfo',L('终点纪念 · ','Finish · ')+keepsakes()[season-1]);
   const shelf=el(c,'div','fgTrailShelf');
   for(let i=1;i<=4;i++){
      const owned=!!(t.kept&(1<<(i-1)));
      const b=btn(shelf,keepsakes()[i-1],()=>this.command('trailDisplay',t.placed===i?0:i),t.placed===i?'picked':'');
      b.disabled=!owned;b.setAttribute('aria-pressed',String(t.placed===i));b.title=!owned?L('在对应季节走到终点收藏','Collect at the end in this season'):L('摆在入口或收起','Place at gate or put away');
   }
   el(c,'p','fgFoot',t.kept?L('点已收藏的纪念装点入口，再点收起。仅作摆设。','Select a keepsake for the gate. Tap again to remove.'):L('收藏只作摆设，不增加工时和树木。','Collect decorations only. No work time or trees added.'));
   const tools=this.tools;
   btn(tools,L('入口','Gate'),()=>this.visitStop(-1));
   btn(tools,L('后退','Back'),()=>{w.stop();w.walk(-1.55);this.redraw()});
   if(!w.soft)btn(tools,w.auto?L('停下','Pause'):L('沿路走','Stroll'),()=>{const paused=w.auto;w.stop();if(!paused){if(w.atEnd)w.goto(-1);w.auto=true;}this.redraw()},'fgGo');
   btn(tools,L('前进','Forward'),()=>{w.stop();w.walk(1.55);this.redraw()});
   btn(tools,L('终点','Finish'),()=>this.visitStop(w.spots.length)).dataset.action='trailEnd';
   el(tools,'small','fgTrailHint',L('W/S 行走 · 拖动看景','W/S · Drag to look'));
 }
 redraw(){
   const c=this.card,m=this.model,mode=this.mode; c.replaceChildren();this.tools.replaceChildren();
   this.tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===modes[i])));
   const cap=el(c,'div','fgCap');
   el(cap,'span','',L('森时   /   未来林地','FORESTIME   /   FUTURE'));
   btn(cap,'↻',()=>this.read(m.page),'fgRefresh').title=L('刷新计划','Refresh');
   if(m.notice)el(c,'p','fgTrailNotice',m.notice);
   if(mode==='trail'&&this.walk){this.drawTrail();this.drawWeek();return;}
   if(mode==='days'){
      const d=m.days[this.selected];
      el(c,'h2','',d.date.replace(/-/g,'.'));
      el(c,'p','fgLead',d.offset===0?L('今天 · 此刻的足迹','Today · here and now'):
         d.offset<0?L('回望 · 每盏灯是一日的投入','Looking back · a lantern for each workday'):L('往前走 · 盆栽标记待办截止日','Ahead · each bud marks a deadline'));
      const grid=el(c,'div','fgDays');
      m.days.forEach((day,i)=>{
        const b=btn(grid,day.offset===0?L('今','Now'):day.date.slice(-2),()=>{this.tour=false;this.select(i);},i===this.selected?'picked':'');
        if(day.minutes||day.due)b.classList.add('dot');b.title=day.date;
      });
      el(c,'p','fgInfo',d.offset<=0?d.minutes+L(' 分钟专注  ·  ',' min  ·  ')+d.trees+L(' 棵工作树',' trees'):d.due+L(' 项到期',' due'));
      if(d.offset<=0)el(c,'p','',L('完成计划 ','Completed ')+d.done+L(' 项   ·   未完到期 ','  ·  Open due ')+d.due);
      btn(c,d.offset<0?L('查看当日复盘','Review day'):L('打开当日计划','Open day'),()=>this.command('day',d.offset),'fgPrimary');
   }else if(mode==='desk'){
      el(c,'h2','',L('林间书桌','The writing desk'));
      el(c,'p','fgLead',L('留一页空白，写下明天最想完成的事。','Leave a page for what matters tomorrow.'));
      const d=m.days[6];
      el(c,'p','fgInfo',L('今日专注 ','Today ')+d.minutes+L(' 分钟',' min'));
      el(c,'p','',L('已完成 ','Completed ')+d.done+L(' 项  ·  明天到期 ','  ·  Due tomorrow ')+m.days[7].due);
      btn(c,L('收工与复盘','Review the day'),()=>this.command('review'),'fgPrimary');
      btn(c,L('对话定计划  ›','Plan together  ›'),()=>this.command('chat'),'fgSecondary');
      btn(c,L('AI 计划助手  ›','Planning assistant  ›'),()=>this.command('plan'),'fgSecondary');
      btn(c,L('写下新计划  ›','New plan  ›'),()=>this.command('create'),'fgSecondary');
   }else{
      const vision=mode==='peak',p=m.plots[this.selected];
      el(c,'h2','',vision?L('愿景山','Summit'):m.filtered?L('项目苗圃','Project nursery'):L('计划苗圃','The nursery'));
      if(vision){
        el(c,'p','fgLead',L('年度目标  ','Yearly goals  ')+m.achieved+' / '+m.goals+'    ·    '+Math.round(m.progress*100)+'%');
        el(c,'p','',L('沿途灯火跟随年度目标的子计划或清单进度亮起。','Trail lamps follow the steps or subplans of annual goals.'));
      }else el(c,'p','fgLead',m.gardenComplete?L('这片苗圃的计划全部完成。花拱门为你而开。','All plans in this garden are done. Enjoy the blossom arch.'):
        L('计划化作种子，投入让它萌芽，完成时花开。','Plans are seeds. Work sprouts leaves. Completion brings flowers.'));
      if(p){
        if(!vision&&m.canReturn){
          const last=btn(c,L('↩ 回到上次看的那一盆','↩ Return to last planter'),()=>{
            this.shown=false;this.revisiting=true;this.read(0);
          },'fgReturn');
          last.title=L('只记住当天手选的盆栽，自动漫游不覆盖','Only today’s manual selection is saved');
        }
        const grid=el(c,'div','fgPlots');
        m.plots.forEach((plot,i)=>{
          const b=btn(grid,String(plot.number).padStart(2,'0'),()=>{this.tour=false;this.select(i);},this.selected===i?'picked':'');
          el(b,'small','',stages()[plot.stage]);
          b.setAttribute('aria-pressed',String(i===this.selected));
          b.title=plot.title||stages()[plot.stage];
        });
        if(m.pages>1){
          const pages=el(c,'div','fgPages');
          btn(pages,'‹',()=>{this.selected=0;this.read(m.page-1)}).disabled=!m.page;
          el(pages,'span','',(m.page+1)+' / '+m.pages);
          btn(pages,'›',()=>{this.selected=0;this.read(m.page+1)}).disabled=m.page+1>=m.pages;
        }
        const title=el(c,'h3','',(p.priority?'★  ':'')+(p.title||L('计划 ','Plan ')+p.number));title.title=p.title||'';
        el(c,'p','',p.due?(p.start===p.due?p.due:p.start+'  —  '+p.due):L('待安排','Unscheduled'));
        el(c,'p','fgInfo',p.minutes+(p.estimate?' / '+p.estimate:'')+L(' 分钟',' min')+
          (p.sub?'   ·   '+p.doneSub+'/'+p.sub+L(' 子计划',' subplans'):p.steps?'   ·   '+p.checkedSteps+'/'+p.steps+L(' 项',' steps'):''));
        if(p.queueable){
          const queue=btn(c,L('设为下一项 · '+p.sessionMinutes+' 分钟','Queue next · '+p.sessionMinutes+' min'),()=>this.command('queue',p.slot),'fgPrimary');
          queue.dataset.action='queue';
          queue.title=L('只预填未完成步骤，不启动计时','Prepare unfinished steps without starting the timer');
        }
        btn(c,L('查看计划与工作记录','Plan & work log'),()=>this.command('item',p.slot),p.queueable?'fgSecondary':'fgPrimary');
        if(p.stage<3)btn(c,L('对话拆成小步骤','Discuss smaller steps'),()=>this.command('discuss',p.slot),'fgSecondary');
        btn(c,m.reveal?L('隐藏计划名称','Hide titles'):L('本次显示计划名称','Reveal titles for this visit'),()=>{this.shown=!this.shown;this.read(m.page);},'fgSecondary');
      }else{
        el(c,'p','fgInfo',vision?L('今年还未设定年度目标','No annual goals yet'):L('第一粒种子，等你来种。','Plant your first seed.'));
        btn(c,vision?L('写下年度目标','New yearly goal'):L('新建计划','New plan'),()=>this.command(vision?'annual':'create'),'fgPrimary');
        btn(c,L('对话定计划  ›','Plan together  ›'),()=>this.command('chat'),'fgSecondary');
      }
      el(c,'p','fgFoot',L('已种工作树 ','Actual forest · ')+m.trees+L(' 棵  ·  苗圃不计入树数',' trees · previews excluded'));
      const g=this.app.park.garden;
      if(!vision&&g?.week&&g.enabled&&!g.capture&&!this.app.inReplay&&!this.app.preview){
        btn(c,L('去看本周叶签　›','Visit weekly leaves ›'),()=>this.switch('days'),'fgSecondary').dataset.action='weekLeaves';
      }
   }
   if(mode==='days'||mode==='desk')this.drawWeek();
   const tools=this.tools;
   if(this.app.park.garden?.enabled){
     btn(tools,L('入岛行走','Walk'),()=>{this.leave(true);this.app.park.garden.travel('shore',m.annual?0:m.page)},'fgGo');
     btn(tools,L('飞抵上空','Fly'),()=>{this.leave(true);this.app.park.garden.travel('fly',m.annual?0:m.page)},'fgGo');
   }
   if(mode==='days'||mode==='seeds'&&m.plots.length){
     btn(tools,'‹',()=>{this.tour=false;this.shift(-1)}).title=L('上一项','Previous');
     btn(tools,this.tour?L('暂停漫游','Pause'):L('自动漫游','Tour'),()=>{this.tour=!this.tour;this.next=performance.now()+3400;this.redraw()});
     btn(tools,'›',()=>{this.tour=false;this.shift(1)}).title=L('下一项','Next');
   }
   if(mode!=='desk')btn(tools,this.closeView?L('全景','Overview'):mode==='peak'?L('登顶','Ascend'):L('靠近','Closer'),()=>this.select(this.selected,!this.closeView));
   const reset=btn(tools,L('复位','Reset'),()=>this.overview());
   reset.title=L('返回全景 · Home','Overview · Home');reset.setAttribute('aria-keyshortcuts','Home');
 }
 key(e){
   if(!this.open)return false;
   if(e.key==='Escape')this.leave();
   else if(this.walk&&e.key!=='Tab'){
      const w=this.walk,k=e.code;
      if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown'].includes(k)){
         if(!this.waiting){
           const code=k==='ArrowUp'?'KeyW':k==='ArrowDown'?'KeyS':k;
           w.auto=false;w.keys.add(k);if(code!==k)w.keys.add(code);
           if(w.soft||!e.repeat){
             if(code==='KeyW'||code==='KeyS')w.walk(code==='KeyW'?1.3:-1.3);
             else w.drag(code==='KeyA'?34:-34,0);
           }
         }
      }else if(k==='Home')this.visitStop(-1);
      else if(k==='End')this.visitStop(w.spots.length);
      else if(k==='ArrowRight'||k==='ArrowLeft')this.visitStop(w.current+(k==='ArrowRight'?1:-1));
      else if(k==='KeyE'&&w.current>=0)this.command('trailPlot',w.current);
      else return true;
   }
   else if(e.key==='Home')this.overview();
   else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){this.tour=false;this.shift(e.key==='ArrowRight'?1:-1);}
   else if(e.key==='Tab'){
      const nodes=[...this.layer.querySelectorAll('button:not(:disabled)')];
      const at=nodes.indexOf(document.activeElement);
      nodes[(at+(e.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus();
   }else return true;
   e.preventDefault();return true;
 }
 clock(info){
   if(!this.open)return;
   if(info.expired||this.app.inBreak&&!info.rest){this.leave();return;}
   this.time.hidden=!info.rest;this.time.textContent=info.time||'';
 }
 tick(t){
   if(this.build){
     this.art=this.build.advance();
     if(!this.art)return;
     this.build=null;this.stage.removeAttribute('aria-busy');
     this.art.setNight(this.night);
     this.art.move(this.mode,this.selected,this.closeView,true);
   }
   if(this.walk){
     if(this.waiting)return;
     if(t>=this.refresh)this.request(this.model.page,true);
     const {right,bottom,top}=this.measures.current(),w=this.walk;
     w.tick(t,right,bottom,top);
     if(w.current!==this.selected||w.atEnd!==this.endMarked||w.auto!==this.playing)this.redraw();
     if(this.bar)this.bar.value=w.dist/w.limit;
     return;
   }
   if(!this.art)return;
   if(!this.waiting&&t>=this.refresh)this.request(this.model.page,true);
   if(this.tour&&t>=this.next){this.next=t+3400;this.shift(1);}
   const {right,bottom,top}=this.measures.current();
   this.art.tick(t,right,bottom,top,this.app.park.weatherChoice);
 }
 leave(explore=false){
   if(!this.open)return;
   window.removeEventListener('keyup',this.releaseStep);
   window.removeEventListener('blur',this.stopWalk);
   this.clearTrail();
   clearTimeout(this.timer);this.send(explore?'future|explore':'future|leave');
   this.serial++;this.app.park.garden.request++;
   this.app.park.garden.refresh=0;
   if(this.model?.reveal)mask(this.model);
   this.shown=this.waiting=false;
   this.build?.dispose();this.build=null;
   this.measures?.dispose();this.measures=null;
   this.open=false;this.art?.dispose();this.art=null;this.model=null;
   this.layer.hidden=true;this.layer.replaceChildren();
   this.card=this.stage=this.tools=this.time=this.light=this.exit=this.tabs=this.drag=null;
   document.body.classList.remove('atPortal');$('hud').inert=false;
   const p=this.app.park;p?.keys.clear();p?.shadows(true);p?.markDirty();
   $('scene').focus({preventScroll:true});this.wake();
 }
 dispose(){this.leave();this.layer.remove();}
}
