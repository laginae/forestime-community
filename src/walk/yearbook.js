// SPDX-License-Identifier: MPL-2.0
// 森时 1.39 · 本地年轮书房。短笺文字只在主动打开时取回，关闭即清除。
import {weekKey,seasons,lights} from './atlas.js';
import {projectOldView} from './location.js';
import {addCalendarDays} from './growth.js';

function node(parent,tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  parent?.append(el);return el;
}
function button(parent,text,fn,cls=''){
  const b=node(parent,'button',cls,text);
  b.type='button';b.onclick=fn;return b;
}
function pick(parent,label,values,active,fn){
  const l=node(parent,'label','ybPick',label),s=node(l,'select');
  s.setAttribute('aria-label',label);
  for(const [v,t] of values){const o=node(s,'option','',t);o.value=String(v);}
  s.value=String(active);s.onchange=()=>fn(s.value);return s;
}
const when=date=>date.slice(5).replace('-',' / ');
const fmt=ms=>ms<60000?(ms>0?'不足 1 分':'0 分'):ms>=3600000?Math.floor(ms/3600000)+' 小时 '+Math.floor(ms/60000)%60+' 分':Math.floor(ms/60000)+' 分';
const labels={week:'本周成林',pages:'年轮册',letters:'纸飞机',poem:'诗路',views:'同景四季'};
const weather=['随季','晴朗','薄雾','轻雨','飘雪','雨后'];

export class Yearbook {
  constructor(desk,app){
    this.desk=desk;this.app=app;this.p=desk.park;
    this.seq=0;this.native=false;this.views=['','',''];
    this.tempViews=['','',''];
  }
  state(msg){
    // 来源变化时合起旧页，绝不把上一次授权的名称留在画面中。
    const changed=this.dialog&&['pages','week'].includes(this.tab)&&(
      JSON.stringify(msg.studyProjects||[])!==JSON.stringify(this.desk.studyProjects)||
      JSON.stringify(msg.milestones||[])!==JSON.stringify(this.desk.milestones));
    if(msg.sampleMode||msg.hideProjectEntry&&!this.desk.hideProjectEntry||changed||this.desk.session&&msg.session!==this.desk.session){
      this.revoke('home');
    }
    this.native=!!(msg.privateShelf&&!msg.sampleMode&&this.desk.sendRaw);
  }
  revoke(){
    this.close();this.views=['','',''];this.tempViews=['','',''];
  }
  close(){
    this.cancel();
    if(!this.dialog)return;
    this.dialog.close();this.dialog.remove();this.dialog=null;
    this.body=this.note=this.week=this.mark=this.card=this.preview=this.input=null;
    this.slot=null;
    this.p?.keys?.clear();
  }
  cancelCompare(){
    if(!this.compareFrame)return;
    cancelAnimationFrame(this.compareFrame);this.compareFrame=0;this.seq++;
    if(this.dialog&&this.tab==='views')this.drawViews();
  }
  cancel(){
    if(this.compareFrame){cancelAnimationFrame(this.compareFrame);this.compareFrame=0;}
    this.seq++;this.pending=null;clearTimeout(this.timeout);
  }
  intercept(e){
    if(!this.dialog?.open)return false;
    if(e.key==='Escape'&&!e.isComposing){e.preventDefault();this.close();}
    return true;
  }
  openViews(){return this.open('views');}
  open(target='week'){
    const p=this.p,d=this.desk,a=this.app;
    if(d.sampleMode||a?.preview||d.photoPrivacy||a?.inReplay||a?.coach?.active||document.body.classList.contains('capturing')){
      d.onNotice?.('请回到自己的林地再打开。');return false;
    }
    if(p.flight?.active||p.leisure?.activeMode||p.skyPlace&&target!=='views'||a?.companion?.walkState){
      d.onNotice?.('请先结束当前活动，再打开书房。');return false;
    }
    if(a?.inBreak&&a.restLeft<=10000){d.onNotice?.('休息即将结束，下次再看。');return false;}
    this.close();d.close({immediate:true});p.stopCinematic?.('book');p.stopWeekTour?.();p.cancelWarp?.();p.keys.clear();
    d.home?.stopCamera?.();a?.modeHub?.closeAllLayers?.('yearbook');
    if(p.mode==='auto')p.setMode('free');
    const dlg=this.dialog=node(document.body,'dialog','yearbook');
    dlg.setAttribute('aria-label','年轮书房');
    dlg.oncancel=e=>{e.preventDefault();this.close();};
    const title=node(dlg,'div','ybHead');
    node(title,'b','','年轮书房');node(title,'span','','FORESTIME');
    const x=button(title,'×',()=>this.close(),'ybX');x.setAttribute('aria-label','关闭年轮书房');
    this.tabs=node(dlg,'div','ybTabs');
    for(const [key,label] of Object.entries(labels)){
      const b=button(this.tabs,label,()=>this.go(key));b.dataset.view=key;
    }
    this.body=node(dlg,'div','ybBody');
    this.note=node(dlg,'div','ybNote');this.note.setAttribute('role','status');
    dlg.showModal();
    this.token=d.hideProjectEntry?0:d.selectedProjectToken||0;
    this.go(target);return true;
  }
  say(text){if(this.note)this.note.textContent=text;}
  clear(){this.body.replaceChildren();this.body.scrollTop=0;this.say('');}
  go(tab){
    if(!this.dialog)return;
    this.cancel();this.clear();this.tab=tab;
    this.week=this.mark=this.card=this.input=null;
    this.dialog.classList.toggle('verse',tab==='poem');
    for(const b of this.tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===tab));
    if(tab==='week')this.fetchWeek(this.today(),this.token,'');
    if(tab==='pages'||tab==='letters'){
      if(!this.native){
        this.message('仅限 Windows 本机','当前环境不保存私有年轮册或短笺。可以在「本周成林」查看林地记录。');
      }else if(tab==='pages')this.request('pages','','',data=>this.pages(data.pages));
      else this.inbox(false);
    }
    if(tab==='poem')this.startVerse();
    if(tab==='views'){
      this.slot=0;this.profiles=[[1,1,1],[3,3,5]];
      if(this.native)this.request('views','','',data=>{this.views=data.views;this.drawViews();});
      else{this.views=this.tempViews;this.drawViews();}
    }
  }
  today(){return this.desk.getAtlas()?.today||this.app?.source?.today||new Date().toISOString().slice(0,10);}
  message(title,sub){
    node(this.body,'h2','',title);node(this.body,'p','ybHint',sub);
  }
  request(op,id,arg,done){
    if(this.pending||!this.native)return;
    const seq=++this.seq;
    const cmd=['yearbook',this.desk.session,seq,op,id,arg].join('|');
    if(cmd.length>240){this.say('内容太长，请缩短后再试。');return;}
    this.pending={op,seq,done};
    this.say(op==='md'||op==='png'?'请在保存窗口选择文件位置。':'正在读取本机书房…');
    this.timeout=setTimeout(()=>{this.cancel();this.say('未收到确认，请重新打开后核实。');},op==='md'||op==='png'?180000:5000);
    this.desk.sendRaw(cmd);
  }
  receive(msg){
    if(!this.dialog||!this.pending||msg.session!==this.desk.session||msg.seq!==this.pending.seq||msg.op!==this.pending.op)return;
    const task=this.pending;this.cancel();this.say(msg.notice||'');
    if(msg.ok)task.done(msg.payload||{});
    else if(['read-page','week','pages','letters','views'].includes(task.op)){
      this.clear();this.message('暂时无法打开',msg.notice||'稍后再试。');
      button(this.body,'返回本周',()=>this.go('week'));
    }
  }
  fetchWeek(cutoff,token,mark){
    this.cancel();this.clear();
    if(this.native)this.request('week',token,cutoff+','+mark,data=>this.drawWeek(data));
    else{
      const g=this.desk.getGroveIndex(),map=this.p.map;
      const w={start:weekKey(cutoff),end:cutoff,ms:0,trees:0,shared:0,partial:true,days:[]};
      for(let date=w.start;date<=cutoff;date=addCalendarDays(date,1)){
        const row=map.days.find(d=>d.day===date),t=row?.trees||[];
        const ms=g?.getSnapshotAt(date)?.dayWorkOnDateMs||this.desk.getAtlas()?.recentDays?.find(d=>d.date===date)?.seconds*1000||0;
        w.days.push({date,ms,count:t.length,first:t[0]?.id??-1,last:t.at(-1)?.id??-1});
        w.ms+=ms;w.trees+=t.length;
      }
      this.drawWeek({week:w,token:0,mark:''});
    }
  }
  drawWeek({week:w,token,mark,time,changed}){
    this.clear();this.week=w;this.token=token;this.mark=mark;
    const body=this.body,top=node(body,'div','ybTools');
    const last=button(top,'‹ 上周',()=>this.fetchWeek(addCalendarDays(w.start,-1),token,''));
    last.disabled=w.start<'1900-01-08';
    node(top,'b','ybRange',w.start+'　–　'+w.end);
    const current=button(top,'今天',()=>this.fetchWeek(this.today(),token,''));current.disabled=w.end===this.today();
    if(this.native&&!this.desk.hideProjectEntry){
      const items=[[0,'全部项目'],...this.desk.studyProjects.filter(q=>q.token>0).map(q=>[q.token,q.name])];
      pick(top,'项目',items,token,t=>this.fetchWeek(w.end,Number(t),''));
    }
    const stats=node(body,'div','ybStats');
    for(const [label,value] of [['工作投入',fmt(w.ms)],['参与树木',w.trees+' 棵'],['共同培育',w.partial?'信息不足':w.trees?Math.round(100*w.shared/w.trees)+'%':'—']]){
      const s=node(stats,'div');node(s,'small','',label);node(s,'strong','',value);
    }
    const days=node(body,'div','ybDays'),max=Math.max(1,...w.days.map(d=>d.ms));
    for(let i=0;i<7;i++){
      const d=w.days[i],item=node(days,'div','ybDay');
      node(item,'small','',d?d.ms&&d.ms<60000?'<1 分':Math.floor(d.ms/60000)+' 分':'');
      const bar=node(item,'progress');bar.max=max;bar.value=d?.ms||0;
      bar.setAttribute('aria-label',d?d.date+' 工作 '+fmt(d.ms):'本周未到');
      node(item,'b','',d?when(d.date):'—');
      node(item,'small','',d?(d.count?d.count+' 棵':d.ms?'有投入':'·'):'');
    }
    const rows=w.days.filter(d=>d.count);
    const nav=node(body,'div','ybTools');
    if(rows.length){
      const first=rows[0],last=rows.at(-1);
      for(const [title,id,d] of [['首棵',first.first,first],['最近',last.last,last]]){
        if(id<0||this.p.map.trees.get(id)?.day!==d.date)continue;
        button(nav,title+' · '+when(d.date),()=>{this.close();this.desk.jumpToRealTree(id,d.date);});
        if(first.first===last.last)break;
      }
      button(nav,'沿林径回看　›',()=>this.tour(w,token),'ybMain');
    }else node(nav,'b','',w.ms?'这一周已有投入，幼苗还在积累时光。':'本周尚无可显示的投入。');
    node(body,'p','ybHint',(w.partial?'历史归属信息不全。':'')+'工作按投入日汇总，参与树木按种植日计算。'+(time?'装订于 '+time+'，':'')+(changed?'来源已变化，已按当前记录重算。':'按当前记录重算。'));
    if(this.native){
      const marks=this.desk.milestones.filter(m=>m.dateKey>=w.start&&m.dateKey<=w.end&&!['deleted','hidden'].includes(m.projectState)&&(!token||m.projectToken===token));
      const choose=node(body,'div','ybTools ybBinding');
      pick(choose,'进度木签',[['','不附木签'],...marks.map(m=>[m.id,when(m.dateKey)+' · '+m.title])],mark,m=>this.fetchWeek(w.end,token,m));
      button(choose,'装订此页',()=>this.request('bind',token,[w.end,mark,w.version].join(','),()=>this.go('pages')),'ybMain');
      button(choose,'预览导出',()=>this.exportPage(w,marks.find(m=>m.id===mark)));
      if(!marks.length)node(body,'small','ybHint','在「书桌沙盘 → 进度架」添加木签后可选。年轮册只记引用。');
    }
    this.say(this.native?'本机私藏　·　封面不显示项目名。':'离线只读　·　仅展示已有日汇总。');
  }
  tour(w,token){
    if(this.app?.inBreak&&this.app.restLeft<=10000){this.say('休息即将结束。');return;}
    const rows=[];
    for(const d of w.days){
      if(!d.count)continue;
      const row=this.p.map.days.find(r=>r.day===d.date);if(!row)continue;
      const trees=!token?row.trees:row.trees.filter(t=>t.id===d.first||t.id===d.last||this.desk.getGroveIndex()?.getTreeInfo(t.id,w.end,token)?.matchesFilter);
      if(trees.length)rows.push({day:d.date,s:row.s,trees,count:trees.length});
    }
    if(!rows.length){this.say('来源已改变，请刷新。');return;}
    this.close();this.p.startCinematic('week_forest',{today:w.end,days:rows});
  }
  exportPage(w,m){
    const body=this.body,token=this.token,mark=this.mark;
    this.clear();this.message('导出周页',w.start+' — '+w.end+'　·　仅含周汇总和逐日工时、种树数。');
    const frame=node(body,'div','ybProof');
    node(frame,'small','','森时　/　FORESTIME');node(frame,'h2','','一周成林');
    node(frame,'p','',fmt(w.ms)+'　·　'+w.trees+' 棵树　·　'+(w.partial?'共同培育信息不全':'共同培育 '+w.shared+' 棵'));
    node(frame,'p','ybHint',w.days.map(d=>when(d.date)+'　'+fmt(d.ms)+' / '+d.count+' 棵').join('　　 '));
    const line=node(frame,'p','ybMark');
    let choice=null;
    if(m){
      const opt=node(body,'label','ybCheck');choice=node(opt,'input');choice.type='checkbox';
      node(opt,'span','','附上木签文字（可能含私人信息）');
      choice.onchange=()=>{line.textContent=choice.checked?'木签　'+m.title:'';};
    }
    const row=node(body,'div','ybTools');
    for(const [id,label] of [['png','保存图片'],['md','保存 Markdown']]){
      button(row,label,()=>this.request(id,token,[w.end,mark,w.version,choice?.checked?1:0].join(','),()=>{}),'ybMain');
    }
    button(row,'返回周页',()=>this.fetchWeek(w.end,token,mark));
    this.say('导出到本机的文件不会随册页撤回而删除。');
  }
  pages(list){
    this.clear();this.message('我的年轮册','打开时按现有来源重算。撤下册页会保留原始记录。');
    if(!list.length){button(this.body,'去装订本周',()=>this.go('week'),'ybMain');return;}
    for(const page of list){
      const row=node(this.body,'div','ybRow'),cover=node(row,'div','ybMeta');
      node(cover,'b','',weekKey(page.day)+' — '+page.day);
      node(cover,'span','',page.missing?'来源已撤回或隐藏':(page.single?'单个项目':'所有项目')+(page.hasMark?' · 含木签':'')+'　装订于 '+page.time);
      button(row,'翻开',()=>this.request('read-page',page.id,'',data=>{
        this.tab='week';for(const b of this.tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view==='week'));this.drawWeek(data);
      })).disabled=page.missing;
      this.destructive(row,'撤下',()=>this.request('drop-page',page.id,'',data=>this.pages(data.pages)));
    }
  }
  destructive(row,label,fn){
    const b=button(row,label,()=>{if(b.dataset.confirm)fn();else{b.dataset.confirm='1';b.textContent='确认'+label;}});
    b.onblur=()=>{delete b.dataset.confirm;b.textContent=label;};
  }
  inbox(archive){
    this.archive=archive;
    this.request('letters','','',data=>this.letters(data.letters));
  }
  letters(list){
    this.clear();
    this.message('寄给明天','短笺只在这台电脑保存。次日点开阅读，不弹窗、不进入总结。');
    const tools=node(this.body,'div','ybTools');
    button(tools,'折一架纸飞机',()=>this.edit(),'ybMain');
    button(tools,this.archive?'返回信箱':'查看归档',()=>{this.archive=!this.archive;this.letters(list);});
    const subset=list.filter(l=>l.archived===this.archive);
    if(!subset.length)node(this.body,'p','ybHint',this.archive?'还没有归档的信。':'信箱是空的。');
    for(const l of subset){
      const row=node(this.body,'div','ybRow'),meta=node(row,'div','ybMeta');
      node(meta,'b','',l.due);node(meta,'span','',l.ready?'已经送达':'飞行中');
      if(l.ready)button(row,'拆信',()=>this.request('open-letter',l.id,'',data=>this.edit(data.letter,true)));
      button(row,'改写',()=>this.request('edit-letter',l.id,'',data=>this.edit(data.letter)));
      button(row,l.archived?'移回':'归档',()=>this.request(l.archived?'unarchive':'archive',l.id,'',data=>this.letters(data.letters)));
      this.destructive(row,'删除',()=>this.request('remove-letter',l.id,'',data=>this.letters(data.letters)));
    }
    this.say('Windows 当前账户加密　·　本机重置历史时一起清除。');
  }
  edit(letter,read=false){
    this.clear();
    this.message(read?'给此刻的你':letter?'改写纸飞机':'寄给未来的自己',letter?'送达日　'+letter.due:'写下一句话，选好送达日期，到时在木屋或主窗口拆开。');
    let dueInput=null;
    if(!read&&!letter){
      const fmt=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const today=new Date();
      const plus=days=>{const d=new Date(today.getFullYear(),today.getMonth(),today.getDate()+days);return fmt(d);};
      const monthEnd=()=>{let d=new Date(today.getFullYear(),today.getMonth()+1,0);if(d<=today)d=new Date(today.getFullYear(),today.getMonth()+2,0);return fmt(d);};
      const yearEnd=()=>{let d=new Date(today.getFullYear(),11,31);if(d<=today)d=new Date(today.getFullYear()+1,11,31);return fmt(d);};
      const dateBar=node(this.body,'div','ybTools');
      dueInput=node(dateBar,'input','ybDate');
      const limit=new Date(today);
      limit.setDate(1);limit.setFullYear(today.getFullYear()+2);
      limit.setDate(Math.min(today.getDate(),new Date(limit.getFullYear(),limit.getMonth()+1,0).getDate()));
      dueInput.type='date';dueInput.required=true;dueInput.min=plus(1);dueInput.max=fmt(limit);dueInput.value=plus(1);dueInput.setAttribute('aria-label','送达日期');
      for(const [lbl,val] of [['明天',plus(1)],['7 天后',plus(7)],['本月底',monthEnd()],['年底',yearEnd()]]){
        button(dateBar,lbl,()=>{dueInput.value=val;});
      }
    }
    const text=node(this.body,'textarea','ybPaper');
    text.setAttribute('aria-label','短笺内容');text.placeholder='给那天的自己留一句话……';text.maxLength=144;text.rows=5;text.readOnly=read;text.value=letter?.text||'';
    const row=node(this.body,'div','ybTools');
    if(read)button(row,'改写',()=>this.edit(letter));
    else{
      const save=button(row,letter?'确认修改':'确认寄出',()=>{
        if(!text.value.trim() || (dueInput&&!dueInput.reportValidity()))return;
        const payload=dueInput&&dueInput.value?`${dueInput.value}|${text.value}`:text.value;
        this.request('write',letter?.id||'new',payload,data=>{
          this.letters(data.letters);this.say(letter?'已保存修改。':'已折好。届时主动打开纸飞机即可阅读。');
        });
      },'ybMain');
      text.oninput=()=>{save.disabled=!text.value.trim();this.say(text.value.length+' / 144　·　确认后才保存。');};
      text.oninput();text.focus();
    }
    button(row,'回信箱',()=>this.inbox(this.archive));
  }
  startVerse(){
    const ac=this.p.academy;
    if(!ac||ac.sampleMode||ac.photoMasked){this.message('山水诗路','请在书院卡片加载完成后再打开。');return;}
    const {card,list}=ac.getActiveCard('desk');
    const next=card?.line2?card:list.find(c=>c.line2);
    if(!next){this.message('山水诗路','请先在书院选择有上下句的组。');return;}
    this.card=next.cardKey;this.verseStage(0,false);
  }
  verseStage(i,travel){
    const ac=this.p.academy,card=ac?._cardMap?.get(this.card);
    if(!card||ac.photoMasked||ac.sampleMode){this.revoke();return;}
    this.clear();
    const captions=['水榭读上句','竹桥忆下句','书院揭晓'];
    const spots=[ac._findAcademyPlace('waterside-pavilion')?.visit,{x:97.6,z:-86.6,yaw:1.57,pitch:.02},ac._findAcademyPlace('waterside-academy')?.visit];
    if(travel&&spots[i]){
      const p=this.p,v=spots[i];
      p.setMode('free');p.setAt(-v.z,v.x,v.yaw,v.pitch);
      if(!p.canStand(p.x,p.z)){const q=p.findSafeStand(p.x,p.z);p.setAt(-q.z,q.x,v.yaw,v.pitch);}
      p.markDirty();
    }
    node(this.body,'div','ybHint',(i+1)+' / 3　·　'+captions[i]);
    const verse=node(this.body,'div','ybVerse');
    node(verse,'p','',card.line1);node(verse,'p',i<2?'ybMute':'',i<2?'○　○　○　○　○':card.line2);
    const row=node(this.body,'div','ybTools');
    if(i<2){
      button(row,i?'去书院揭晓':travel?'到桥上回想':'去水榭读',()=>this.verseStage(i||travel?i+1:0,true),'ybMain');
      button(row,i?'原地揭晓':'原地回想',()=>this.verseStage(i+1,false));
    }else{
      button(row,'在书院自评',()=>{
        const id=this.card;this.close();
        if(ac.jumpToCardInAcademy(id,{travelToAcademy:travel}))ac.revealNextLine();
      },'ybMain');
    }
    button(row,'跳过',()=>this.close());
    this.say('沿用当前书院卡片。只有在书院明确自评才会记录。');
  }

  // 保存取景而非截图，不改变已有的喜欢视角和风铃。
  captureView(){
    const p=this.p;
    return [p.x.toFixed(3),p.z.toFixed(3),Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)).toFixed(5),p.pitch.toFixed(5),
      p.room||p.skyPlace||'',p.seated||'',p.seasonChoice||0,p.lightChoice||0,p.weatherChoice||0].join(',');
  }
  changeSlot(save){
    const raw=save?this.captureView():'';
    if(this.native){
      this.request(save?'save-view':'drop-view',this.slot,raw,data=>{
        this.views=data.views;this.drawViews();this.say(save?'已存入机位 '+(this.slot+1)+'。':'已移除这个机位。');
      });
    }else{this.tempViews[this.slot]=raw;this.drawViews();}
  }
  visit(raw){
    const p=this.p,[oldX,oldZ,yaw,pitch,place,seat,s,l,w]=raw.split(',').map((v,i)=>i===4||i===5?v:Number(v));
    const {x,z}=projectOldView(place,oldX,oldZ);
    if(![x,z,yaw,pitch,s,l,w].every(Number.isFinite))return;
    p.setMode('free');
    const indoor=place==='hut'||place==='library',sky=indoor?false:place||false;
    p.setAt(-z,x,yaw,pitch,sky);
    let fallback=false;
    if(indoor&&p.room===place&&seat){
      const safe=p.findSafeStand(p.x,p.z);
      p.seat(seat);p.yaw=yaw;p.pitch=pitch;
      if(p.roomFor(safe.x,safe.z)?.id===place)p.standAt={x:safe.x,z:safe.z,yaw,pitch};
    }else if(!p.canWalkAway(p.x,p.z)||indoor&&p.room!==place||sky&&p.skyPlace!==place||Math.hypot(p.x-x,p.z-z)>.5){
      const q=p.findSafeStand(p.x,p.z);
      p.setAt(-q.z,q.x,yaw,pitch,false);fallback=true;
    }
    p.markDirty();this.close();
    this.desk.onNotice?.(fallback?'原机位不可达，已移到附近空地。':'已回到收藏机位，沿用当前光景。');
  }
  drawViews(){
    this.clear();
    node(this.body,'h2','','同一扇窗，四季光景');
    const view=this.views[this.slot],row=node(this.body,'div','ybTools ybPositions');
    for(let i=0;i<3;i++){
      const b=button(row,'机位 '+(i+1)+(this.views[i]?'　●':'　空'),()=>{this.slot=i;this.drawViews();});
      b.setAttribute('aria-pressed',String(i===this.slot));
    }
    if(view){
      const [,,,,place,seat,s,l,w]=view.split(',');
      node(this.body,'div','ybHint',(place==='hut'?'木屋':place==='library'?'图书馆':place?'云端':'林间')+(seat?' · 坐景':'')+'　存入时 '+seasons[s]+' · '+lights[l]+' · '+weather[w]);
    }
    const buttons=node(this.body,'div','ybTools');
    if(view)button(buttons,'回到机位',()=>this.visit(view),'ybMain');
    const b=button(buttons,view?'用当前位置替换':'记下当前位置',()=>{
      if(view&&!b.dataset.ok){b.dataset.ok='1';b.textContent='确认替换';return;}
      this.changeSlot(true);
    });
    if(view)this.destructive(buttons,'移除',()=>this.changeSlot(false));
    const grid=node(this.body,'div','ybPair');
    for(let i=0;i<2;i++){
      const half=node(grid,'div','ybSide');
      node(half,'h3','',i===0?'左景':'右景');
      for(const [idx,label,set] of [[0,'季节',seasons],[1,'时段',lights],[2,'天气',weather]]){
        pick(half,label,set.map((t,j)=>[j,t]),this.profiles[i][idx],v=>this.profiles[i][idx]=Number(v));
      }
    }
    const actions=node(this.body,'div','ybTools');
    button(actions,'对照眼前光景',()=>this.compare(),'ybMain');
    node(actions,'small','ybHint','按当前机位生成两幅模拟光景。');
    this.say(this.native?'机位保存在本机。对照只在内存中显示，不改原收藏。':'浏览器版只在本次漫步中暂存机位。');
  }
  compare(){
    const p=this.p;
    if(this.app?.inBreak&&this.app.restLeft<=10000){this.say('休息即将结束，稍后再看。');return;}
    if(!p.renderer||p.flight.active)return;
    this.cancel();
    const cam=p.camera.clone(),views=this.profiles.map(v=>v.slice());
    const body=this.body,dlg=this.dialog,stamp=++this.seq;
    this.clear();this.message('模拟光景','正在从同一个位置取景…');
    button(body,'取消取景',()=>this.cancelCompare());
    const images=[],eye=cam.position;
    const apply=(s,l,w)=>{
      p.sceneOptions(s,l);p.setWeather(w);
      p.rig?.daylight?.reset();
      p.atmosphere?.update(p.time.value,0,{x:eye.x,y:eye.y,z:eye.z,soft:p.soft,indoor:!!p.indoor});
      p.rig?.update(eye.x,eye.y,eye.z,p.time.value);
      p.regions?.scenery?.update();
    };
    // 每张图独立借用一次 renderer。即使中途取消，真实天气、相机和季节也已恢复。
    const take=()=>{
      this.compareFrame=0;
      if(this.dialog!==dlg||this.seq!==stamp)return;
      if(document.hidden||this.app?.inBreak&&this.app.restLeft<=10000||p.flight.active){
        this.drawViews();this.say('已取消取景，原光景不变。');return;
      }
      const original=[p.seasonChoice,p.lightChoice,p.weatherChoice],soft=p.soft;
      try{
        p.soft=true;
        apply(...views[images.length]);
        p.renderer.render(p.scene,cam);
        const canvas=node(null,'canvas');
        canvas.width=Math.min(p.canvas.width,1280);canvas.height=Math.max(1,Math.round(p.canvas.height*canvas.width/p.canvas.width));
        canvas.getContext('2d').drawImage(p.canvas,0,0,canvas.width,canvas.height);
        images.push(canvas);
      }catch{this.drawViews();this.say('取景暂时不可用，请返回林地再试。');return;}
      finally{
        p.soft=soft;
        try{apply(...original);}finally{p.markDirty();}
      }
      if(this.dialog!==dlg||this.seq!==stamp)return;
      if(images.length<views.length){
        this.say('已完成第一张，正在准备另一处光景…');
        this.compareFrame=requestAnimationFrame(take);return;
      }
      this.clear();node(body,'h2','','模拟光景');
      if(images.length===2){
        const pair=node(body,'div','ybPair ybImages');
        for(let i=0;i<2;i++){
          const [s,l,w]=views[i],fig=node(pair,'figure');fig.append(images[i]);
          node(fig,'figcaption','',seasons[s]+'　·　'+lights[l]+'　·　'+weather[w]);
        }
      }else node(body,'p','ybHint','取景暂时不可用。');
      button(body,'换一组光景',()=>this.drawViews(),'ybMain');
      this.say('以当前记录重现。原光景已恢复，图片不落盘。');
    };
    this.compareFrame=requestAnimationFrame(take);
  }
}

