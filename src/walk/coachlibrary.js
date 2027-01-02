// SPDX-License-Identifier: MPL-2.0
// 本页只管理选课与本机偏好。倒计时、确认、口令和 3D 渲染仍由同一 CoachController 管理。
import { L, english } from './walklang.js';
import {CourseDesk} from './coachcourses.js';
import { formName, tx } from './coachlabels.js';
import { sampleClipAt } from './coachclips.js';
import { formTools } from './coachforms.js';
import { practiceDay, validCourse, copyCourse, catalog, entry, names, facets, themes, permissions, readPrefs, freshFilters, suggest, arrange,
  assess, checkPlan, fitSet, replacements, demoSpeed, clipSeconds, PREPARE, TRANSITION, RESERVE, usableMs, timeChoices,
  DEMO_SPEEDS, realDurationBetween, shortPick, simpleTransition, GUARDRAIL_KEYS,guardrailBlocks } from './coachcatalog.js';

const label=k=>names[k][english()?1:0];
export const lessonName=x=>x?L(x.title,x.en):L('动作已移除','Missing demo');
const time=n=>n<60?n+L(' 秒','s'):Math.floor(n/60)+L(' 分','m')+(n%60?' '+n%60+L(' 秒','s'):'');
const titleCase=k=>({
  drawing:L('绘图','Drawing'),meeting:L('会议','Meeting'),lab:L('实验后','After lab'),
  writing:L('写作间歇','Writing break'),shift:L('久坐后换姿','After sitting'),easy:L('轻松站立','Easy standing'),
  bands:L('弹力带','Bands'),calm:L('安静放松','Wind down'),cardio:L('轻有氧','Light cardio')
})[k];
const mk=(p,tag,cls='',text='')=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  p.appendChild(node);return node;
};
function button(p,key,text,handler,cls='',pressed){
  const b=mk(p,'button',cls,text);
  b.type='button';b.dataset.key=key;b.onclick=handler;
  if(pressed!=null)b.setAttribute('aria-pressed',String(pressed));
  return b;
}
function icon(p,key,text,description,handler,pressed){
  const b=button(p,key,text,handler,'libIcon',pressed);
  b.title=description;b.setAttribute('aria-label',description);
  return b;
}
const reason=v=>v.issue==='missing'?L('此版本没有这项示范','Unavailable on this device'):
  v.issue==='avoid'?L('已按偏好避开，可替换或调整避让','Excluded by preference. Replace or change preferences'):
  v.issue==='filter'?L('与当前筛选条件不符','Outside current filters'):
  v.issue==='gear'?L('还需 ','Needs ')+v.missing.map(label).join(L('、',', ')):
  v.issue==='budget'?L('超出选时 ','Over your limit by ')+time(v.short):
  v.issue==='short'?L('还差 ','Short by ')+time(v.short):'';

export class CoachLibrary {
  constructor(host,data){
    this.host=host;
    const ids=data.catalogClipIds??data.allowedClipIds??(host.previewUnreviewed?catalog.map(x=>x.id):[]);
    this.permitted=permissions(ids,host.previewUnreviewed);
    this.prefs=readPrefs(data.catalogPrefs);
    this.updateAllowed();
    this.saved=data.catalogSaved!==false;
    this.upgraded=data.tempoUpgraded===true;
    this.f=freshFilters();
    this.format=data.courseFormat||0;
    this.desk=new CourseDesk(this);
    this.page=host.standalone&&this.desk.enabled?'courses':'home';
    if(this.desk.enabled&&validCourse(data.plannedCourse)&&data.plannedCourse.steps.every(s=>this.allow.has(s.id))){
      this.scheduled=copyCourse(data.plannedCourse);
      this.desk.current=copyCourse(this.scheduled);
      this.page='courses';
    }
    this.advanced=false;
    this.quickOpen=false;
    this.quickPreview='';
    this.expanded=false;
    this.theme='';
    this._budget=Number.isSafeInteger(data.budgetSeconds)&&data.budgetSeconds>=0&&data.budgetSeconds<=3600?data.budgetSeconds:0;
    this.planned=this.allow.has(data.coursePick)?data.coursePick:'';
    this.limit=2;
    this.rotation=0;
    this.manual=null;
    this.sourceSet=null;
    this.swapping=null;
    this.previous=null;
    this.queue=[];
    this.toast='';
    this.spot=this.planned;
    this.fromLibrary=false;
    this.previewId='';
  }
  updateAllowed(){
    this.allow=new Set([...this.permitted].filter(id=>!guardrailBlocks(entry(id),this.prefs.avoid)));
  }
  guardOptions(parent){
    const labels={knee:L('屈膝抬腿','Knee bends'),wrist:L('手腕用力','Wrist load'),back:L('腰背扭转','Back & turns'),quiet:L('踏步移步','Stepping')};
    const guards=mk(parent,'div','libGuardrails');
    guards.setAttribute('role','group');guards.setAttribute('aria-label',L('按需避开动作','Moves to avoid'));
    mk(guards,'small','',L('避开','Avoid'));
    const active=new Set(this.prefs.avoid);
    for(const key of GUARDRAIL_KEYS){
      const btn=button(guards,'guard-'+key,labels[key],()=>{
        const next=new Set(this.prefs.avoid);
        if(next.has(key))next.delete(key);else next.add(key);
        this.prefs=readPrefs({...this.prefs,avoid:[...next]});
        this.updateAllowed();
        this.spot='';this.rotation=0;this.quickPreview='';
        if(!this.desk.dirty&&!this.scheduled&&this.desk.index<0)this.desk.current=null;
        this.save();
        this.refresh(L('已避开 '+(this.permitted.size-this.allow.size)+' 个动作。已保存的课程不变，冲突项请先替换。',
          'Excluding '+(this.permitted.size-this.allow.size)+' moves. Replace conflicts in saved routines.'));
      },'',active.has(key));
      btn.title=L('避开以下动作：','Exclude: ')+catalog.filter(x=>this.permitted.has(x.id)&&x.avoid.includes(key)).map(lessonName).join(' · ');
    }
  }
  get enabled(){return !this.prefs.legacy||!!this.planned||this.host.standalone;}
  leaveText(){return this.host.standalone?L('结束训练','End training'):L('只休息','Just rest');}
  get budget(){return this._budget;}
  set budget(seconds){
    const value=Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=3600?seconds:0;
    if(value!==this._budget){
      this._budget=value;
      this.host?.changeBudget?.(value);
    }
  }
  context(){
    const h=this.host;
    return {f:this.f,prefs:this.prefs,permitted:this.permitted,allow:this.allow,pct:h.speedPct,rates:h.rates||{},
      ms:h.machine.getDisplayRemainingMs(performance.now()),theme:this.theme,limit:this.limit,
      budgetMs:this.budget*1000,spentMs:h.budgetSpent?.()||0,eyeMs:h.eyeReservedMs||0,
      lastFocusMinutes:h.lastFocusMinutes||0,sedentaryRounds:h.sedentaryRounds||0,
      rotation:this.rotation,continuing:!!h.playlist&&h.planIndex>0&&h.view!=='selector'};
  }
  canStart(id){
    return !this.host.interrupted&&!assess(entry(id),this.context()).issue;
  }
  describeSet(ids,ctx=this.context()){
    const plan=checkPlan(ids,ctx);
    if(!plan.complete)return L('请先替换已移除的动作','Replace missing demos first');
    if(plan.avoided.length)return L('已避开 ','Excluded: ')+plan.avoided.map(lessonName).join(' · ');
    return (plan.prepare?L('准备 '+time(plan.prepare)+' + ','Prep '+time(plan.prepare)+' + '):'')+
      L('示范 '+time(plan.playback),'Demos '+time(plan.playback))+
      (plan.transitions?L(' + 换项 '+time(plan.transitions),' + switches '+time(plan.transitions)):'')+
      L(' + 收尾 '+time(plan.tail),' + finish '+time(plan.tail));
  }
  // 恢复尚未练习的条目。活动是否结束由播放器决定，不在此处修改计时或自动开播。
  replan(ids){
    const h=this.host;
    if(!ids?.length||!this.enabled||!h.active||h.machine.mode==='expired'||h.machine.mode==='play')return false;
    this.manual=ids.slice();this.previous=null;this.sourceSet=null;this.limit=ids.length;
    this.expanded=true;
    this.advanced=!!checkPlan(ids,this.context()).missing.length;
    h.playlist=null;h.planIndex=0;h.machine.lastNotice='';h.view='selector';
    this.view('browse');
    this.refresh(L('保留了剩余动作。可换成短项，或移除暂时练不了的动作。','Unplayed demos kept. Swap for shorter ones or remove any you cannot do now.'));
    return true;
  }
  save(){
    this.host.send('coach','prefs',String(this.host.machine.restSession),encodeURIComponent(JSON.stringify(this.prefs)));
  }
  record(id,state){
    if(!this.enabled||!this.prefs.track||!this.allow.has(id))return;
    this.prefs.recent.unshift({id,at:Date.now(),state});
    this.prefs.recent.length=Math.min(this.prefs.recent.length,12);
    this.save();
  }
  // 只在显式提交时留存反馈，不用计时结束或模拟播放推断用户是否真的完成。
  askOnce(card,id){
    const h=this.host;
    if(!this.enabled||!this.prefs.feedbackEnabled||!this.allow.has(id)||h.skipped||this.responded)return;
    const box=mk(card,'section','libQuestion');
    const row=mk(box,'div','libRow');
    mk(row,'b','',L('这次感觉如何？','How did that feel?'));
    const skip=()=>{this.responded=true;box.remove();};
    button(row,'feedback-pass',L('略过','Pass'),skip,'coachBtn');
    const ratings=mk(box,'div','libEdit');
    for(const [value,name] of [['fit',L('合适','Good fit')],['rushed',L('太赶','Too fast')],['change',L('下次换一个','Try another')]]){
      button(ratings,'rate-'+value,name,()=>{
        this.rating=this.rating===value?'none':value;
        for(const b of ratings.children)b.setAttribute('aria-pressed',String(b.dataset.key==='rate-'+this.rating));
        update();
      },'coachBtn',this.rating===value);
    }
    const line=mk(box,'div','libRow'),track=mk(line,'label','libTrack');
    const done=mk(track,'input');done.type='checkbox';done.dataset.key='practiced';done.checked=this.practiced;
    mk(track,'span','',L('我跟着练了','I followed along'));
    const save=button(line,'submit-feedback',L('记在本机','Save here'),()=>{
      if(this.responded||!this.prefs.feedbackEnabled||save.disabled||!h.active||h.view!=='finished'||id!==h.selectedClip?.clipId)return;
      this.responded=true;
      this.prefs.feedback.unshift({id,at:Date.now(),rating:this.rating,practiced:this.practiced});
      this.prefs.feedback=this.prefs.feedback.slice(0,12);
      this.save();
      box.replaceChildren();
      mk(box,'div','',L('谢谢。反馈可在「我的」查看或清除。','Thank you. Review or clear feedback in My shelf.'));
      if(this.rating==='rushed'&&h.playFence&&typeof h.saveRate==='function'){
        const x=entry(id),pct=demoSpeed(x.clip,h.rates?.[id]||h.speedPct);
        const slow=DEMO_SPEEDS.filter(v=>demoSpeed(x.clip,v)<pct).pop();
        if(slow){
          const apply=button(box,'save-slower',L('下次仅这项用 '+slow/100+'×','Next time, use '+slow/100+'× for this demo'),()=>{
            if(!h.active||h.interrupted||h.view!=='finished'||h.selectedClip?.clipId!==id)return;
            if(h.saveRate(x.clip,slow)!==false)apply.disabled=true;
          },'coachBtn');
          apply.title=L('只调整这项的跟练速度。不会立刻播放。','Change this practice pace only. No playback.');
        }
      }
    },'coachBtn primary');
    const update=()=>{save.disabled=!this.practiced&&this.rating==='none';};
    done.onchange=()=>{this.practiced=done.checked;update();};update();
  }
  resetResponse(){this.practiced=false;this.rating='none';this.responded=false;}
  toggleLayout(){
    const current=this.enabled;
    this.planned='';
    this.prefs.legacy=current;
    this.save();
    this.host.playlist=null;
    this.host.lessonTab='basic';
    this.page='home';
    this.host._renderView();
  }
  commitTemplate(ids){
    if(!ids?.length||ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>!this.allow.has(id)))return L('含不可用示范，请先替换或移除。','Remove unavailable demos first.');
    if(this.prefs.templates.some(t=>t.join(',')===ids.join(',')))return L('这组已经收藏。','Already saved.');
    if(this.prefs.templates.length>=8)return L('已收藏 8 组，请先在「我的」移除一组。','Eight sets saved. Remove one under My shelf first.');
    this.prefs.templates.unshift(ids.slice());this.save();
    return L('已收藏，可在「我的」再次使用。','Saved to My shelf.');
  }
  select(ids,buttonCheck=true){
    const h=this.host,ctx=this.context();
    if(!ids.length||h.machine.hostPaused||h.machine.hidden||h.interrupted||h._pendingSpeed||h._pendingForget||
      (buttonCheck?!checkPlan(ids,ctx).ok:!this.canStart(ids[0]))){
      this.refresh(L('条件或余时已变化，请重新选择。','Conditions or time changed. Choose again.'));
      return;
    }
    this.spot=ids[0];h.playlist=buttonCheck?ids.slice():null;h.planIndex=0;
    if(buttonCheck&&ids.length>1&&this.desk.enabled&&h.smartRest){
      // 普通队列共用课程的宿主时钟和组间复核，未熟悉动作不自动开始。
      const course={v:1,name:L('轻松短课','Short routine'),rest:10,steps:ids.map(id=>({id,n:1}))};
      this.desk.stage(course,ids,this.quickFlow!==false,false);
    }
    h.selectClip(ids[0]);
  }
  remember(){
    this.previous={ids:this.queue.slice(),limit:this.limit,theme:this.theme,budget:this.budget,rotation:this.rotation,sourceSet:this.sourceSet};
  }
  edit(ids,message=''){
    this.remember();
    this.swapping=null;
    this.manual=ids;this.limit=Math.max(ids.length,this.limit);
    this.expanded=true;this.refresh(message);
  }
  updateSaved(ids){
    const i=this.prefs.templates.indexOf(this.sourceSet);
    if(i<0||!ids.length||ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>!this.allow.has(id)))return;
    if(this.prefs.templates.some(t=>t.join(',')===ids.join(','))){
      this.refresh(L('这组已经收藏。','Already saved.'));return;
    }
    this.prefs.templates[i]=this.sourceSet=ids.slice();
    this.save();this.refresh(L('收藏已更新。','Saved set updated.'));
  }
  restoreTemplate(ids){
    this.previous=null;this.swapping=null;
    this.manual=ids.slice();this.sourceSet=ids;this.expanded=true;this.limit=ids.length;
    const plan=checkPlan(ids,this.context());
    this.advanced=plan.missing.length>0;
    this.view('browse');
    if(!plan.ok)this.refresh(L('组合已载入，先核对时间和现场条件。','Set loaded. Check time and setup before starting.'));
  }
  view(page,spot=''){
    this.swapping=null;
    this.quickPreview='';this.quickOpen=false;
    this.page=page;this.spot=spot;this.toast='';this.fromLibrary=!!spot;
    this.host._renderView();
    this.root?.querySelector('[data-key="nav-'+page+'"]')?.focus({preventScroll:true});
  }
  refresh(message='',resetScroll=false){
    this.toast=message;
    if(!this.root?.isConnected||this.host.view!=='selector')return;
    const key=document.activeElement?.dataset?.key;
    const scrolls=resetScroll?[]:[...this.root.querySelectorAll('[data-scroll]')].map(n=>n.scrollTop);
    this.draw();
    [...this.root.querySelectorAll('[data-scroll]')].forEach((n,i)=>n.scrollTop=scrolls[i]||0);
    if(key)[...this.root.querySelectorAll('[data-key]')].find(n=>n.dataset.key===key)?.focus({preventScroll:true});
  }
  render(card){
    this.root=card;
    card.classList.add('practiceMenu','coachLibrary');
    card.dataset.page=this.page;
    const header=mk(card,'div','libHeader'), nav=mk(header,'nav','libTabs');
    const tabs=[['home',L('此刻推荐','For now')],['browse',L('训练库','Library')],['mine',L('我的','My shelf')]];
    if(this.desk.enabled)tabs.splice(2,0,['courses',L('课程','Routines')]);
    for(const [id,text] of tabs){
      button(nav,'nav-'+id,text,()=>this.view(id),'',this.page===id);
    }
    this.host._paceControl(header);
    this.flash=mk(card,'div','libFlash');this.flash.setAttribute('role','status');
    this.body=mk(card,'div','libBody');
    this.draw();
  }
  draw(){
    this.body.replaceChildren();
    this.flash.textContent=this.saved?this.toast:L('本机保存不可用，本次偏好仅临时保留。','Local saving unavailable. Changes will last only for this session.');
    this.flash.hidden=!this.flash.textContent;
    const before=this.previewId;
    this.previewId='';this.clockFields=[];this.guidePanel=null;
    const ctx=this.context(), {auto,list}=suggest(ctx);
    this.queue=this.manual??arrange(ctx,auto);
    this.lastKey=this.key(ctx,auto,list);
    if(this.page==='home')this.home(ctx,auto,list);
    else if(this.page==='courses')this.desk.draw();
    else if(this.page==='mine')this.mine(ctx);
    else this.browse(ctx,auto,list);
    if(this.page==='home'&&(this.host.canvasWrap?.hidden||!this.host.layer?.classList.contains('portrait')||before!==this.previewId))this.host._drawPortrait();
  }
  key(ctx,auto,list){
    const plan=checkPlan(this.manual??arrange(ctx,auto),ctx);
    const options=this.swapping==null?'':replacements(this.queue,this.swapping,ctx).map(v=>v.x.id).join(',');
    const availability=this.page==='home'&&!auto.length?list.map(v=>v.total*1000>ctx.ms-(ctx.eyeMs||0)?'short':v.total*1000>usableMs(ctx)?'budget':v.issue):list.map(v=>v.issue);
    const adapt=this.manual&&fitSet(this.manual,ctx)?.kept.join(',');
    return [this.host.machine.hostPaused,this.host.interrupted,ctx.pct,ctx.budgetMs,JSON.stringify(ctx.rates),adapt,...availability,...auto.map(x=>x.id),plan.ok,plan.left<0,options,...plan.rows.map(v=>v.x?.id+':'+v.issue),
      ...this.prefs.recent.map(r=>assess(entry(r.id),ctx,false).issue)].join('|');
  }
  tick(){
    if(!this.root?.isConnected)return;
    if(this.page==='courses'){
      const ctx=this.context();
      this.desk.tick(ctx);
      for(const fn of this.clockFields)fn(ctx);
      return;
    }
    const ctx=this.context();
    if(this.page==='home'&&this.shortCard){
      // 时间变化只更新原卡。鼠标按下、阅读预告或键盘操作期间不得移走开始按钮。
      this.shortCard(ctx);
      for(const fn of this.clockFields)fn(ctx);
      return;
    }
    const {auto,list}=suggest(ctx);
    if(this.lastKey!==this.key(ctx,auto,list)){
      if(this.page==='mine'){for(const fn of this.clockFields)fn(ctx);return;}
      if(this.page==='browse'&&document.activeElement?.matches('.libSearch')){
        this.updateMatches();return;
      }
      this.refresh(this.toast);return;
    }
    for(const fn of this.clockFields)fn(ctx);
  }
  live(node,fn,ctx){
    const set=c=>{const text=fn(c);if(node.textContent!==text)node.textContent=text;};
    set.node=node;
    this.clockFields.push(set);set(ctx);
  }
  bookmark(p,x){
    const id=x.id,starred=this.prefs.favorites.includes(id);
    icon(p,'star-'+id,starred?'★':'☆',(starred?L('取消收藏 ','Unstar '):L('收藏 ','Star '))+lessonName(x),()=>{
      this.prefs.favorites=starred?this.prefs.favorites.filter(k=>k!==id):[id,...this.prefs.favorites].slice(0,40);
      this.save();this.refresh();
    },starred);
  }
  startButton(p,x,mini=false){
    const h=this.host,ready=h.confirmedIds.has(x.id);
    const text=h.machine.hostPaused?L('休息已暂停','Break paused'):ready?L('开始示范','Start demo'):L('查看准备','Get ready');
    const btn=button(p,'start-'+x.id,text,()=>this.select([x.id],false),mini?'libSmallStart':'libMain');
    btn.dataset.clip=x.id;
    btn.disabled=h.machine.hostPaused||h.interrupted||h._pendingSpeed;
    btn.setAttribute('aria-label',text+' · '+lessonName(x));
    return btn;
  }
  info(x){
    return [label(x.post),...x.needs.map(label),...(!x.needs.length?[label('free')]:[])].join(' · ');
  }
  safety(p){
    mk(p,'small','libDisclaimer',L('实验示范 · 示范未经专业复核。按舒适节奏活动，可随时停止。','Experimental demo · Demos have not been professionally reviewed. Move at your own pace and stop at any time.'));
  }
  durationStrip(panel,ctx){
    const group=mk(panel,'div','libDuration');
    group.setAttribute('role','group');
    group.setAttribute('aria-label',L('活动时间上限，不改变倒计时','Time limit for movement. Does not change the break timer.'));
    const buttons=mk(group,'div','libWindows');
    for(const duration of [0,...timeChoices,...(this.host.standalone?[1500]:[])]){
      const b=button(buttons,'budget-'+duration,duration?time(duration):L('按余时','Time left'),()=>{
        this.budget=duration;this.rotation=0;this.swapping=null;
        if(!this.planned||this.spot!==this.planned)this.spot='';
        this.fromLibrary=false;
        this.refresh('',true);
      },'',duration===this.budget);
      b.title=duration?L('本次活动最多 '+time(duration)+'，不会延长计时','Limit this activity to '+time(duration)+'. Break timer unchanged.'):L('按当前剩余时间推荐','Fit to the time left');
    }
    if(this.budget||ctx.spentMs>0){
      const row=mk(group,'div','libRow libDurationHint');
      const note=mk(row,'small');
      this.live(note,c=>L('还可安排 ','Available ')+time(Math.floor(usableMs(c)/1000))+
        (c.spentMs?L(' · 已用 ',' · Used ')+time(Math.ceil(c.spentMs/1000)):L(' · 不自动加时',' · Timer unchanged')),ctx);
      if(ctx.spentMs>0&&this.budget>0){
        const renew=button(row,'renew-budget',L('另练一轮','Another set'),()=>{
          if(renew.dataset.ask!=='yes'){
            renew.dataset.ask='yes';
            renew.textContent=L('重新计 '+time(this.budget)+'，不加时','Reset '+time(this.budget)+' · no extension');
            return;
          }
          if(this.host.interrupted||this.host.machine.hostPaused||this.host.machine.hidden)return;
          this.host.renewBudget();
          this.refresh(L('已重置本轮活动上限。到期时间不变。','New activity budget. Break deadline unchanged.'));
        },'libLink');
        renew.disabled=!!this.host.interrupted||!!this.host.machine.hostPaused;
      }
    }
  }
  checkKit(p,missing,prefix=''){
    if(!missing?.length)return;
    const checks=mk(p,'div','libChips libVerify');
    mk(checks,'small','',L('确认现场有','Confirm available'));
    for(const k of missing){
      const b=button(checks,prefix+'confirm-'+k,label(k)+' ＋',()=>{
        if(!this.f.kit.includes(k))this.f.kit=[...this.f.kit,k];
        this.rotation=0;this.swapping=null;this.refresh(L('已勾选 '+label(k)+'，仅限本次休息。',label(k)+' selected for this break only.'));
      },'libLink');
      b.setAttribute('aria-label',L('确认现场有 ','Confirm available ')+label(k));
    }
  }
  conditions(p,plan){
    if(!plan.rows.some(v=>v.x))return;
    const detail=mk(p,'details','libConditions');
    const summary=mk(detail,'summary');
    summary.textContent=L('场地与支撑 · ','Setup · ')+(plan.setup.length?plan.setup.map(label).join(L('、',', ')):L('无需器械','No gear'));
    const seen=new Set();
    for(const v of plan.rows){
      if(!v.x)continue;
      const clip=v.x.clip;
      if(seen.has(clip.spaceHint))continue;
      seen.add(clip.spaceHint);
      mk(detail,'small','',tx(clip.spaceHint));
    }
  }
  brocadeSteps(p,ctx,x=entry('baduanjin')){
    const pct=demoSpeed(x.clip,ctx.rates[x.id]||ctx.pct);
    const full=x.id==='baduanjin-full';
    if(full)mk(p,'small','libWarn',L('完整次数 · 原速 8 分 20 秒。余时不足可选八式短练。','Full counts · 8 min 20 s at real time. Choose the short version for a shorter break.'));
    const details=mk(p,'details','libBrocade');
    mk(details,'summary','',L('查看八式与时间','Eight forms and timing'));
    const ol=mk(details,'ol');
    for(const [i,f] of x.clip.forms.entries()){
      const at=Math.round(realDurationBetween(x.clip,0,f.at*1000,pct)/1000);
      const line=mk(ol,'li');
      const rep=i===7?L('七次','7 reps'):i===0||i===5?L('六次','6 reps'):L('左右各三次','3 per side');
      mk(line,'span','',formName(f,i)+(full?' · '+rep:''));
      mk(line,'time','',Math.floor(at/60)+':'+String(at%60).padStart(2,'0'));
    }
    mk(details,'small','',full?L('每式做完再换下一式。仅为缩幅示意，请按自己的节奏量力练习。','Each form repeats before the next. Reduced range. Follow your own pace.'):
      L('短练含预备势和收势。可在训练库搜索「完整次数」查看长练。','Short demo with opening and closing. Search for Full counts to see the longer option.'));
  }
  previewSetup(panel,x,ctx){
    const clip=x.clip,info=mk(panel,'div','libPreview');
    const row=mk(info,'div','libRow libLookPace');
    const speed=mk(row,'label','libTrack');
    mk(speed,'span','',L('预览速度','Preview'));
    const select=mk(speed,'select','paceSelect');
    select.setAttribute('aria-label',L('预览速度，不更改跟练节奏','Preview speed only'));
    select.dataset.key='preview-speed';
    for(const pct of DEMO_SPEEDS)select.add(new Option((pct/100)+'×',String(pct)));
    const notice=mk(row,'small');
    const describe=()=>{
      const preview=demoSpeed(clip,this.host.previewPct||ctx.pct);
      select.value=String(this.host.previewPct||ctx.pct);
      const actual=demoSpeed(clip,ctx.rates[x.id]||ctx.pct);
      notice.textContent=L('预览 '+preview/100+'× · 跟练 '+actual/100+'×',
        'Preview '+preview/100+'× · Practice '+actual/100+'×');
    };
    select.onchange=()=>{this.host.setPreviewSpeed(Number(select.value));describe();this.refreshGuidePreview();};
    describe();
    mk(info,'strong','',L('先看支点与方向','Support & direction'));
    const first=clip.keyframes.find(k=>k.phase==='active'&&['left','right'].includes(k.userSide));
    const direction=first?L('从你的'+(first.userSide==='left'?'左':'右')+'侧开始','Your '+first.userSide+' side first'):
      L('双侧配合','Both sides');
    mk(info,'small','',first?direction+' · '+(this.host.mirrored?L('跟随画面同侧','Follow your screen side'):L('按自己的左右','Use your own left and right')):direction);
    if(x.id==='band-side-tap'||x.id==='band-hip-back')mk(info,'small','libWarn',L('坐稳套带，再扶墙站好。座椅用于准备与取带。','Sit to fit or remove the loop. Stand facing the wall to move.'));
    mk(info,'small','',tx(clip.spaceHint));
    if(clip.supportHint!==clip.spaceHint)mk(info,'small','',tx(clip.supportHint));
    if(this.host.staticFallback||window.innerWidth<870||window.innerHeight<500){
      const diagram=mk(info,'div','libPoseStrip');
      this.stillPreview(diagram,x);
    }
    this.guidePanel=mk(info,'div','libGuideSample');
    this.refreshGuidePreview();
  }
  refreshGuidePreview(){
    const h=this.host,p=this.guidePanel,x=entry(this.previewId);
    // 切换速度时先组装卡片再挂入页面，不能依赖 isConnected。
    if(!p||!x||this.page!=='home'||h.view!=='selector')return;
    const open=p.querySelector('details')?.open;
    p.replaceChildren();
    const cues=h.previewGuide(x.clip);
    if(!cues.length){
      const desc=h.textOnly?L('纯字幕模式，不播放口令和节拍。','Text only. Voice and beats are silent.'):
        !h.voiceAvailable?L('未启用跟练语音，可跟随画面。','Voice guidance is unavailable. Follow the screen.'):
        !h.voiceOn?L('本次语音已关闭。','Voice is off for this break.'):
        h.voiceStyle==='sides'?L('当前只听换边，本项没有单独的换边口令。','Sides only. No side cues for this demo.'):
          L('当前设置下，这个动作没有要领或计数口令。','No technique or counting cues for this demo with these settings.');
      mk(p,'small','',desc);return;
    }
    const heading=mk(p,'div','libRow');
    mk(heading,'strong','',L('口令预览','Cue preview'));
    mk(heading,'small','',h.speechEnglish?L('英语语音','English audio'):L('中文语音','Chinese audio'));
    const draw=(container,lines)=>{
      const list=mk(container,'ol','libGuideRows');
      for(const cue of lines){
        const row=mk(list,'li');
        mk(row,'time','',cue.sec.toFixed(1)+L(' 秒','s'));
        mk(row,'span','',cue.text);
      }
    };
    draw(p,cues.slice(0,3));
    if(cues.length>3){
      const more=mk(p,'details');
      mk(more,'summary','',L('其余 '+(cues.length-3)+' 条口令','Show '+(cues.length-3)+' more cues'));
      draw(more,cues.slice(3));
      more.open=!!open;
    }
    mk(p,'small','libGuideHint',L('按预览节奏估算。跟练会按实际速度重新排期。','Preview timing only. Practice uses your chosen pace.')+
      (english()===h.speechEnglish?'':L('文字为中文译意。','Showing English translations.')));
  }
  quickSetup(panel){
    const f=this.f,wrap=mk(panel,'div','libQuick');
    const bar=mk(wrap,'div','libQuickBar');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label',L('本次休息筛选','Filters for this break'));
    for(const post of ['seated','standing']){
      button(bar,'quick-'+post,label(post),()=>{
        this.f.post=this.f.post===post?'any':post;
        this.changed();
      },'',f.post===post);
    }
    const fav=button(bar,'quick-star',L('★ 收藏','★ Saved'),()=>{
      this.f.fav=!this.f.fav;this.changed();
    },'',f.fav);
    fav.setAttribute('aria-label',L('只看收藏的动作','Only show starred demos'));
    const kit=button(bar,'quick-kit',L('场地器材','Setup')+(f.kit.length?' · '+f.kit.length:'')+(this.quickOpen?' ⌃':' ⌄'),()=>{
      this.quickOpen=!this.quickOpen;this.refresh();
    });
    kit.setAttribute('aria-expanded',String(this.quickOpen));
    const active=[this.theme?titleCase(this.theme):'',f.query.trim(),f.goal==='all'?'':label(f.goal),
      f.part==='all'?'':label(f.part),f.post==='floor'?label(f.post):'',
      f.gear==='any'?'':L('必用 ','Required ')+label(f.gear),f.supportFree?L('不借助支撑','No supports'):''].filter(Boolean);
    if(active.length){
      const details=mk(wrap,'div','libRow libQuickStatus');
      mk(details,'small','',active.join(' · '));
      button(details,'quick-clear',L('清除筛选','Clear filters'),()=>{
        this.f={...freshFilters(),kit:this.f.kit};this.theme='';this.changed();
      },'libLink');
    }
    if(!this.quickOpen)return;
    const box=mk(wrap,'section','libQuickBox');
    mk(box,'small','',L('先勾选现场有的器材，想指定一种再选「必用」。仅限本次休息。','Mark what you have for this break. Use Required to narrow the list.'));
    this.chips(box,'kit',L('现场有','On hand'));
    this.chips(box,'gear',L('必用','Required'));
    const row=mk(box,'div','libRow');
    const clear=button(row,'quick-reset-kit',L('清空勾选','Clear setup'),()=>{
      this.f.kit=[];this.changed();
    },'libLink');
    clear.disabled=!f.kit.length;
    button(row,'quick-done',L('收起','Done'),()=>{
      this.quickOpen=false;this.refresh('',true);
      this.root.querySelector('[data-key=quick-kit]')?.focus({preventScroll:true});
    },'libLink');
  }
  filterSummary(panel,ctx,list){
    const f=this.f;
    const ready=list.filter(v=>!v.issue),manual=ready.filter(v=>v.x.manual).length;
    const missing=list.filter(v=>v.issue==='gear').length,short=list.filter(v=>v.issue==='short'||v.issue==='budget').length;
    const counts=mk(panel,'details','libCriteria');counts.open=this.whyOpen===true;
    counts.ontoggle=()=>{if(counts.isConnected)this.whyOpen=counts.open;};
    mk(counts,'summary','',L('可推荐 '+(ready.length-manual)+' 项','Recommended '+(ready.length-manual))+
      (manual?L(' · 手选 '+manual,' · Manual '+manual):'')+L('　查看条件',' · Why?'));
    const byTime=list.filter(v=>v.total*1000<=usableMs(ctx)).length;
    mk(counts,'small','',L('目录 '+this.allow.size+' 项，符合筛选 '+list.length+' 项，时长合适 '+byTime+' 项。',
      this.allow.size+' demos, '+list.length+' match the filters, '+byTime+' fit the time.'));
    mk(counts,'small','',L('先检查现场条件，缺少器材或支撑 '+missing+' 项；其余有 '+short+' 项超时。手选动作只由你添加。',
      'Missing setup for '+missing+' demos. Of the rest, '+short+' exceed the time. Manual demos need your choice.'));
    const chips=mk(counts,'div','libChips');
    for(const [key,value] of [['theme',this.theme?titleCase(this.theme):''],['budget',this.budget?time(this.budget):''],
      ['goal',f.goal!=='all'&&label(f.goal)],['part',f.part!=='all'&&label(f.part)],['post',f.post!=='any'&&label(f.post)],
      ['gear',f.gear!=='any'&&label(f.gear)],['supportFree',f.supportFree&&L('不借助支撑','No supports')],
      ['query',f.query.trim()],['fav',f.fav&&L('只看收藏','Starred')],['only',f.only&&L('仅看可用','Ready only')]]){
      if(!value)continue;
      const b=button(chips,'unfilter-'+key,value+' ×',()=>{
        if(key==='theme')this.theme='';
        else if(key==='budget')this.budget=0;
        else this.f[key]=freshFilters()[key];
        this.whyOpen=true;this.changed();
        this.root.querySelector('.libCriteria summary')?.focus({preventScroll:true});
      });
      b.setAttribute('aria-label',L('移除筛选 ','Remove filter ')+value);
    }
    if(!chips.childNodes.length)mk(counts,'small','',L('没有限定筛选，器材按本次勾选。','No filters applied. Setup is for this break only.'));
  }
  homeEmpty(panel,ctx,list){
    const empty=mk(panel,'div','libEmpty libHomeEmpty');
    const fitting=list.filter(v=>v.total*1000<=usableMs(ctx));
    const shortest=Math.min(...list.map(v=>v.total*1000));
    if(list.length&&!fitting.length){
      this.live(mk(empty,'div'),c=>(shortest>c.ms-(c.eyeMs||0)?L('加上准备和收尾还差 ','Including setup, short by '):L('超出可用时长 ','Over available time by '))+
        time(Math.max(0,Math.ceil((shortest-usableMs(c))/1000))),ctx);
    }else mk(empty,'div','',this.emptyText(fitting));
    const manual=list.filter(v=>!v.issue&&v.x.manual);
    if(manual.length){
      button(empty,'quick-manual',L('手选动作 · '+manual.length,'Choose manually · '+manual.length),()=>this.view('browse'),'libLink');
    }else{
      // 只建议满足时间限制的候选共同需要的器材。未确认的现场条件不会自动补齐。
      const pending=fitting.filter(v=>v.issue==='gear');
      if(pending.length){
        const common=pending[0].missing.filter(k=>pending.every(v=>v.missing.includes(k)));
        if(common.length)this.checkKit(empty,common,'home-');
        else if(!this.quickOpen)button(empty,'quick-check',L('选择现场器材','Check setup'),()=>{this.quickOpen=true;this.refresh('',true);},'libLink');
      }
      if(!fitting.length&&shortest<=ctx.ms)button(empty,'clear-budget',L('按余时选择','Use break time'),()=>{this.budget=0;this.changed();},'libLink');
    }
    button(empty,'quiet',this.host.standalone?this.leaveText():L('这次只休息','Just rest'),()=>this.host.requestPlain(),'libMain');
  }
  async stillPreview(p,x){
    // 窄窗与减少动态模式也能查看要点。按原示范的骨架采样，无第二个播放器或计时器。
    try{
      const {evaluateCoachKinematics}=await import('./coachrig.js');
      if(!p.isConnected||this.previewId!==x.id)return;
      const clip=x.clip, frames=clip.keyframes.filter(k=>k.phase==='active');
      const both=frames.find(k=>!k.safeStop);
      const peak=clip.previewSec??both?.t??frames[0]?.t;
      const view=sampleClipAt(clip,peak,{mirrored:this.host.mirrored});
      const other=frames.find(k=>k.t>peak&&k.userSide!=='both'&&view.side.userSide!=='both'&&k.userSide!==view.side.userSide);
      const opposite=other&&clip.previewSec&&frames[0].userSide===view.side.userSide?
        other.t+peak-frames[0].t:frames.find(k=>k.t>peak&&!k.safeStop&&k.userSide!=='both'&&view.side.userSide!=='both'&&k.userSide!==view.side.userSide)?.t;
      const draw=(t,title)=>{
        const sample=sampleClipAt(clip,t,{mirrored:this.host.mirrored});
        const kin=evaluateCoachKinematics(sample), box=mk(p,'div');
        const shape=(name,props,parent)=>{
          const el=document.createElementNS('http://www.w3.org/2000/svg',name);
          for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
          parent.appendChild(el);return el;
        };
        const svg=shape('svg',{viewBox:'0 0 122 106','aria-hidden':'true',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},box);
        const side=x.post==='floor'||clip.cameraPreset==='side_front_wall';
        const rear=clip.cameraPreset==='rear_tap'||clip.cameraPreset==='rear_hip';
        const xy=([a,b,c])=>[61+(side?-c+.05:clip.cameraPreset==='rear_hip'?a*.94-(c+.16)*.34:
          rear?a:clip.cameraPreset==='band_oblique'?-a*.75-(c+.15)*.66:-a*.94-c*.34)*43,99-b*43];
        const path=(points,stroke,width)=>shape('polyline',{points:points.map(v=>v.join(',')).join(' '),stroke,'stroke-width':width},svg);
        const dot=(v,fill,r)=>{const [cx,cy]=xy(v);shape('circle',{cx,cy,r,fill},svg);};
        const chair='#9f977d',sage='#6d9883',ink='#2c604c',amber='#ba6c2b';
        path([[12,99],[110,99]],'#b4c4b2',1.8);
        if(x.post==='seated'){
          path([[49,98],[49,80],[74,80],[74,98]],chair,3);
          path([[46,80],[77,80]],chair,4);
        }
        if(x.needs.includes('wall')){
          const a=xy(kin.armL.palm),b=xy(kin.armR.palm),left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]);
          if(side)path([[a[0],24],[a[0],98]],chair,3);
          else path([[left-5,a[1]],[right+5,b[1]]],chair,3);
        }
        const left=sample.side.rigSide==='left',right=sample.side.rigSide==='right';
        const leg=(l,color)=>path([xy(l.hip),xy(l.knee),xy(l.ankle),xy([l.ankle[0],l.soleY+.06,l.ankle[2]-.11])],color,5);
        leg(kin.legL,left?ink:sage);leg(kin.legR,right?ink:sage);
        path([xy(kin.pelvisPos),xy(kin.spinePos),xy(kin.chestPos)],ink,12);
        path([xy(kin.chestPos),xy(kin.headPos)],ink,4);
        path([xy(kin.armL.shoulder),xy(kin.armR.shoulder)],ink,6);
        const arm=(a,color)=>{path([xy(a.shoulder),xy(a.elbow),xy(a.wrist),xy(a.palm)],color,4.5);dot(a.palm,amber,2.4);};
        arm(kin.armL,left?ink:sage);arm(kin.armR,right?ink:sage);
        dot(kin.headPos,'#cc9363',6.5);
        if(x.tool==='long')path((kin.trainingBand||kin.footBand||[kin.armL.palm,kin.armR.palm]).map(xy),amber,2);
        if(x.tool==='loop'){
          const band=l=>(rear&&x.id!=='band-loop-step'||x.id==='band-knee-extend')?l.knee.map((v,i)=>v*.30+l.ankle[i]*.70):l.hip.map((v,i)=>v*.25+l.knee[i]*.75);
          path([xy(band(kin.legL)),xy(band(kin.legR))],amber,3);
        }
        mk(box,'small','',title||(sample.side.userSide==='left'?L('你的左侧','Your left'):
          sample.side.userSide==='right'?L('你的右侧','Your right'):L('动作','Move')));
      };
      draw(0,L('准备','Setup'));draw(peak);
      if(opposite)draw(opposite);
    }catch{p.remove();}
  }
  home(ctx,auto,list){
    this.shortCard=null;
    const panel=mk(this.body,'div','libHome');panel.dataset.scroll='';
    const spot=entry(this.spot);
    const planned=!!spot&&this.planned===spot.id&&!this.fromLibrary;
    const x=spot&&this.allow.has(spot.id)&&(this.fromLibrary||planned||!assess(spot,ctx).issue)?spot:this.fromLibrary?null:auto[0];
    this.previewId=x?.id||'';
    const quick=!this.fromLibrary&&!this.host.standalone;
    const extras=quick?mk(panel,'details','restOptions'):null;
    if(quick){
      mk(extras,'summary','',L('自己挑 · 时长、姿势与器材','Customize · time, posture & setup'));
      extras.open=!!this.optionsOpen;
      extras.ontoggle=()=>{if(extras.isConnected)this.optionsOpen=extras.open;};
    }
    const options=extras||panel;
    const title=mk(options,'div','libRow');
    mk(title,'h1','',this.fromLibrary?L('动作预览','Preview'):planned?L('你的休息预选','Your break pick'):this.host.standalone?L('这次想练什么？','Pick a movement'):L('这次想怎么休息？','Take a moment'));
    if(this.host.experimentalTraining&&!this.fromLibrary)
      button(title,'open-journal',L('运动档案','Journal'),()=>this.host.send('coach','activity',String(this.host.machine.restSession)),'libLink');
    if(this.fromLibrary)button(title,'back',L('返回训练库','Back to library'),()=>this.view('browse'),'libLink');
    else if(auto.length>1||planned)button(title,'shuffle',planned?L('改看推荐','See suggestions'):L('换一个 ↻','Try another ↻'),()=>{
      if(x&&x.id===auto[0]?.id){
        this.rotation++;
        if(!planned&&this.prefs.feedbackEnabled){
          this.prefs=readPrefs(this.prefs);
          this.prefs.passes.unshift(x.id);this.prefs.passes.length=Math.min(12,this.prefs.passes.length);
          this.save();
        }
      }
      this.spot='';this.refresh();
    },'libLink');
    if(!this.fromLibrary){
      this.durationStrip(options,ctx);
      const topics=mk(options,'div','libScenarios');
      topics.setAttribute('role','group');topics.setAttribute('aria-label',L('按情境推荐','Choose a theme'));
      for(const key of ['writing','drawing','meeting','lab','shift','calm']){
        button(topics,'scenario-'+key,titleCase(key),()=>{
          const selected=this.theme===key;
          this.retarget();
          if(!selected)this.theme=key;
          this.changed();
        },'',this.theme===key);
      }
      if(this.theme==='lab')mk(panel,'small','libMuted',L('请先结束操作，离开实验工位后再练。','Finish the task and leave your lab station before starting.'));
      if(this.prefs.quietDay===practiceDay()&&(this.prefs.quietMoves.length||this.prefs.passes.length))
        button(topics,'restore-day',L('恢复今日推荐','Reset today'),()=>{
          this.prefs.quietMoves=[];this.prefs.passes=[];this.rotation=0;this.spot='';this.save();this.refresh();
        },'libLink');
      this.guardOptions(options);
      if(!this.theme&&!this.budget&&(ctx.sedentaryRounds>=2||ctx.lastFocusMinutes>=45)){
        const msg=ctx.sedentaryRounds>=2
          ? L('本次周期已专注 '+ctx.sedentaryRounds+' 轮 · 优先推荐肩背、手腕舒展','After '+ctx.sedentaryRounds+' focus rounds · prioritizing desk relief')
          : L('刚专注 '+ctx.lastFocusMinutes+' 分钟 · 优先舒展久坐紧绷部位','After '+ctx.lastFocusMinutes+' min focus · prioritizing desk-relief moves');
        mk(panel,'small','libSedentaryHint',msg);
      }
    }
    if(x){
      const preview=this.quickPreview===x.id;
      if(!preview)this.quickPreview='';
      const hero=mk(panel,'section','libHero');hero.dataset.goal=x.goal;
      hero.classList.toggle('libExpandedHero',preview);
      const top=mk(hero,'div','libRow');
      const kicker=mk(top,'span','libKicker');
      mk(kicker,'span','libGoal',planned?L('已预选','Your pick'):label(x.goal));
      mk(kicker,'span','',x.parts.map(label).join(' · '));
      this.bookmark(top,x);
      const ids=quick&&!this.spot&&!planned&&this.desk.enabled&&this.host.smartRest?shortPick(ctx,auto):[x.id];
      const group=ids.length>1;
      const plan=checkPlan(ids,ctx);
      if(quick)hero.classList.add('restHero');
      mk(hero,'h2','',group?L('舒展一下 · '+ids.length+' 项','Movement break · '+ids.length):lessonName(x));
      if(group)mk(hero,'div','restOutline',ids.map(id=>lessonName(entry(id))).join(' → '));
      const pct=demoSpeed(x.clip,ctx.rates[x.id]||ctx.pct);
      const availability=assess(x,ctx);
      const meta=mk(hero,'div','libMeta',this.info(x)+' · '+(pct/100)+'×');
      const strip=mk(hero,'div','libStrip');
      mk(strip,'b','',L('共 ','Total ')+time(plan.total));
      if(quick)this.live(mk(strip,'span'),c=>L('自由休息 ','Free time ')+time(Math.max(0,Math.floor((c.ms-(c.eyeMs||0))/1000)-plan.total)),ctx);
      else mk(strip,'span','',L('准备 '+PREPARE+' · 动作 '+availability.seconds+' · 收尾 '+RESERVE+' 秒',
        PREPARE+'s prep · '+availability.seconds+'s move · '+RESERVE+'s end'));
      strip.title=this.describeSet(ids,ctx);
      if(ctx.eyeMs)mk(strip,'span','',L('预留远眺 ','Look-away time ')+time(Math.ceil(ctx.eyeMs/1000)));
      const actions=mk(hero,'div','libRow');
      if(x.id.startsWith('standing-pole')||x.id==='baduanjin-full')meta.textContent+=L(' · 原速',' · Real time');
      else if(ctx.rates[x.id])meta.textContent+=L(' · 本项速度',' · Saved pace');
      else if(pct<ctx.pct)meta.textContent+=L(' · 已限速',' · Capped');
      const detail=mk(quick?hero:actions,'div','libHeroDetails');
      if(!availability.issue){
        const start=this.startButton(actions,x);
        if(quick){
          start.onclick=()=>this.select(ids,group);
          const shuffle=title.querySelector('[data-key="shuffle"]');
          if(shuffle)actions.append(shuffle);
          const ease=button(actions,'pick-short',L('换个短项','Find shorter'),()=>{
            this.rotation=0;this.spot='';this.quickPreview='';this.refresh('',true);
          },'libLink');
          button(actions,'quiet',this.leaveText(),()=>this.host.requestPlain(),'libLink');
          const hint=mk(hero,'small','libWarn');
          const original=this.host.confirmedIds.has(x.id)?L('开始示范','Start demo'):L('查看准备','Get ready');
          this.shortCard=c=>{
            const short=Math.max(0,Math.ceil((plan.totalMs-usableMs(c))/1000));
            const pause=this.host.machine.hostPaused||this.host.interrupted;
            const blocked=short>0||pause||this.host._pendingSpeed;
            if(start.disabled!==!!blocked)start.disabled=!!blocked;
            const caption=pause?L('已暂停','Paused'):original;
            if(start.textContent!==caption)start.textContent=caption;
            if(shuffle)shuffle.hidden=!!short;
            ease.hidden=!short;hint.hidden=!short;
            const msg=short?L('还差 '+short+' 秒，可改选或只休息。',short+'s short. Choose another demo or rest.'):'';
            if(hint.textContent!==msg)hint.textContent=msg;
          };
          this.shortCard(ctx);
          if(group){
            const can=ids.slice(1).some((id,i)=>simpleTransition(entry(ids[i]),entry(id),this.host.confirmedIds));
            if(can){
              const line=mk(hero,'label','libTrack');
              const go=mk(line,'input');go.type='checkbox';go.checked=this.quickFlow!==false;
              go.onchange=()=>{this.quickFlow=go.checked;};
              mk(line,'span','',L('已学过的同姿动作连播','Link familiar moves in the same posture'));
            }else mk(hero,'small','',L('首次或换姿时会等你就位。','New moves or a change of posture wait for you.'));
          }
        }
        if(!this.fromLibrary){
          const toggle=button(detail,'quick-preview',(group?L('首项与口令','First move & cues'):L('动作与口令','Demo & cues'))+(preview?' ⌃':' ⌄'),()=>{
            this.quickPreview=preview?'':x.id;
            this.refresh();
            if(this.quickPreview){
              // 先保留动作名和开始入口，小窗中的长预览再向下滚动查看。
              const hero=this.root.querySelector('.libExpandedHero');
              const info=this.root.querySelector('.libPreview');
              if(hero&&info){
                const tall=info.getBoundingClientRect().bottom-hero.getBoundingClientRect().top>hero.parentElement.clientHeight;
                (tall?hero:info).scrollIntoView({block:tall?'start':'nearest'});
              }
            }
          },'libLink');
          toggle.setAttribute('aria-expanded',String(preview));
        }
        if(quick)mk(detail,'small','',this.describeSet(ids,ctx));
        else this.live(mk(detail,'small'),c=>L('留给休息 ','Free time ')+time(Math.max(0,Math.floor((c.ms-(c.eyeMs||0))/1000)-availability.total)),ctx);
        if(!planned&&!this.fromLibrary){
          const why=mk(options===panel?hero:options,'div','libRow libWhy');
          const support=x.needs.length?L('所需支撑已选','Setup selected'):L('无需器材','No equipment');
          mk(why,'small','',L('余时足够','Fits your time')+' · '+(this.theme?titleCase(this.theme):support));
          button(why,'quiet-today',L('今天不再推荐这项','Hide today'),()=>{
            this.prefs=readPrefs(this.prefs);
            this.prefs.quietMoves=[...new Set([x.id,...this.prefs.quietMoves])].slice(0,48);
            this.spot='';this.rotation=0;this.save();this.refresh(L('仍可从训练库选择。','Still available in Library.'));
          },'libLink');
        }
      }
      else {
        this.live(mk(detail,'small'),c=>reason(assess(x,c)),ctx);
        if(quick){
          const shuffle=title.querySelector('[data-key="shuffle"]');
          if(shuffle)actions.append(shuffle);
        }
        if(availability.issue==='gear')this.checkKit(panel,availability.missing);
        else if(availability.issue==='budget')button(actions,'clear-budget',L('按余时','Time left'),()=>{this.budget=0;this.refresh();},'libLink');
        else button(actions,'quiet',this.leaveText(),()=>this.host.requestPlain(),'libLink');
      }
      if(this.fromLibrary||preview)this.previewSetup(panel,x,ctx);
      if(x.clip.category==='G_calm')formTools(this,panel,x);
      if(x.clip.cameraPreset==='brocade')this.brocadeSteps(panel,ctx,x);
      const others=auto.filter(v=>v!==x).slice(0,1);
      if(others.length&&!this.fromLibrary){
        const alt=mk(options,'div','libAlternate');
        for(const a of others){
          const b=button(alt,'spot-'+a.id,'',()=>{this.spot=a.id;this.fromLibrary=false;this.refresh();},'libAlt');
          mk(b,'small','',L('备选','Also fits'));
          mk(b,'strong','',lessonName(a));
          mk(b,'small','',time(assess(a,ctx).total)+'  ›');
        }
      }
    }else if(this.fromLibrary){
      const empty=mk(panel,'div','libEmpty',L('当前动作已超出余时，可返回训练库。','This demo no longer fits. Return to the library.'));
      button(empty,'quiet',this.host.standalone?this.leaveText():L('这次只休息','Just rest'),()=>this.host.requestPlain(),'libMain');
    }else{
      this.quickPreview='';
      this.homeEmpty(panel,ctx,list);
    }
    if(!this.fromLibrary){
      if(this.planned&&!planned&&this.allow.has(this.planned))button(panel,'revisit-pick',L('再看预选 · ','My pick · ')+lessonName(entry(this.planned)),()=>{
        this.resetFilters();this.spot=this.planned;this.refresh('',true);
      },'libLink libRevisit');
      this.quickSetup(options);
      this.filterSummary(options,ctx,list);
      if(quick)panel.append(extras);
    }
    const shortcuts=mk(panel,'div','libRow libShortcuts');
    button(shortcuts,'all',L('全部动作','All demos'),()=>{this.resetFilters();this.view('browse');},'libLink');
    button(shortcuts,'shoulders',L('肩背','Shoulders'),()=>{this.retarget();this.f.part='back';this.view('browse');},'libLink');
    button(shortcuts,'bands',L('弹力带','Bands'),()=>{this.retarget();this.theme='bands';this.advanced=true;this.view('browse');},'libLink');
    if(this.allow.has('baduanjin'))button(shortcuts,'brocade',L('八段锦','Baduanjin'),()=>{
      this.retarget();
      this.f.query=L('八段锦','Baduanjin');
      if(!assess(entry('baduanjin'),this.context()).issue)this.view('home','baduanjin');
      else this.view('browse');
    },'libLink libBrocadeKey');
    button(shortcuts,'calm',L('放松','Calm'),()=>{this.retarget();this.f.goal='calm';this.view('browse');},'libLink');
    button(shortcuts,'queue',L('排一组 ›','Build a set ›'),()=>{this.expanded=true;this.view('browse');},'libLink');
    if(this.upgraded&&!this.fromLibrary){
      const notice=mk(panel,'div','libUpdate',L('示范节奏已提至 1.6×，可随时切回原速度。','Demo pace now defaults to 1.6×. Use the speed menu to change it.'));
      icon(notice,'close-update','×',L('知道了','Dismiss'),()=>{this.upgraded=false;notice.remove();});
    }
    this.safety(panel);
  }
  retarget(){
    const {post,gear,kit,supportFree}=this.f;
    this.f={...freshFilters(),post,gear,kit,supportFree};
    this.theme='';this.rotation=0;
  }
  resetFilters(resetKit=false){
    this.sortBy='default';
    const kit=this.f.kit;
    this.f=freshFilters();if(!resetKit)this.f.kit=kit;
    this.theme='';this.rotation=0;
  }
  changed(){this.rotation=0;this.spot='';this.swapping=null;this.refresh('',true);}
  chips(p,key,title){
    const row=mk(p,'div','libField');mk(row,'strong','',title);
    const wrap=mk(row,'div','libChips');
    for(const v of facets[key]){
      const kit=key==='kit',chosen=kit?this.f.kit.includes(v):this.f[key]===v;
      button(wrap,key+'-'+v,label(v),()=>{
        if(kit)this.f.kit=chosen?this.f.kit.filter(k=>k!==v):[...this.f.kit,v];
        else this.f[key]=v;
        this.changed();
      },'',chosen);
    }
  }
  fields(left){
    const filters=mk(left,'div','libFilters');
    const row=mk(filters,'div','libRow');
    const input=mk(row,'input','libSearch');
    input.type='search';input.autocomplete='off';input.maxLength=64;
    input.placeholder=L('搜动作、器材或部位','Demo, gear or muscle');
    input.value=this.f.query;input.setAttribute('aria-label',input.placeholder);
    input.oninput=e=>{
      if(e.isComposing)return;
      this.f.query=input.value;this.rotation=0;this.swapping=null;
      this.updateMatches();
    };
    input.oncompositionend=()=>{this.f.query=input.value;this.rotation=0;this.swapping=null;this.updateMatches();};
    button(row,'order',this.prefs.partFirst?L('目标优先 ⇅','Goal first ⇅'):L('部位优先 ⇅','Body first ⇅'),()=>{
      this.prefs.partFirst=!this.prefs.partFirst;this.save();this.refresh();
    },'libLink');
    button(row,'reset',L('重置筛选','Reset filters'),()=>{this.resetFilters();this.changed();},'libLink');
    const topics=mk(filters,'div','libTopics');
    for(const theme of Object.keys(themes)){
      button(topics,'topic-'+theme,titleCase(theme),()=>{
        this.swapping=null;
        this.theme=this.theme===theme?'':theme;
        if(this.theme==='bands'&&!this.f.kit.some(k=>k==='loop'||k==='long'))this.advanced=true;
        this.changed();
      },'',theme===this.theme);
    }
    if(this.theme==='bands'&&window.chrome?.webview?.postMessage)
      button(topics,'bandbook',L('弹力带手册 ↗','Band guide ↗'),()=>this.host.send('coach','bandbook'),'libLink');
    const sequence=this.prefs.partFirst?['part','goal']:['goal','part'];
    for(const key of sequence)this.chips(filters,key,key==='part'?L('部位','Body'):L('目标','Goal'));
    // 器材类别只筛选动作，不代替用户确认现场是否具备支撑与器材。
    this.chips(filters,'gear',L('器材','Gear'));
    const opt=mk(filters,'div','libRow libToggles');
    const count=this.f.kit.length;
    button(opt,'advanced',L('场地、器材与姿势','Setup & posture')+(count?' · '+count:'')+(this.advanced?' ⌃':' ⌄'),()=>{
      this.advanced=!this.advanced;this.refresh();
    },'libLink',this.advanced);
    button(opt,'stars',L('★ 只看收藏','★ Starred'),()=>{this.f.fav=!this.f.fav;this.changed();},'libLink',this.f.fav);
    button(opt,'only',L('仅看可用','Ready only'),()=>{this.f.only=!this.f.only;this.changed();},'libLink',this.f.only);
    if(this.advanced){
      this.chips(filters,'post',L('姿势','Pose'));
      this.chips(filters,'kit',L('现场有','On hand'));
      const line=mk(filters,'div','libField');
      button(line,'support-free',L('不借助支撑','No supports'),()=>{this.f.supportFree=!this.f.supportFree;this.changed();},'libLink',this.f.supportFree);
      mk(line,'small','',L('徒手也可能需要椅子、实墙或地垫。现场条件每次重新选择。','Bodyweight may still need a chair, wall or mat. Set up each break.'));
    }else{
      const active=[this.f.post!=='any'?label(this.f.post):'',this.f.gear!=='any'?L('必用 ','Required ')+label(this.f.gear):'',
        this.f.supportFree?L('不借助支撑','No supports'):'',...this.f.kit.map(label)].filter(Boolean);
      if(active.length)mk(filters,'small','libSelected',active.join(' · '));
    }
  }
  emptyText(list){
    const f=this.f;
    if(!list.length){
      if(f.gear==='loop'&&f.post==='standing'&&!this.allow.has('band-side-tap')&&!this.allow.has('band-hip-back'))return L('当前仅有坐姿环带动作。请修改姿势或必用器材。','Only seated loops are available here. Change posture or gear.');
      if(f.supportFree&&f.post==='seated')return L('所有坐姿动作都需要稳固无轮座椅，请检查支撑筛选。','Seated demos require a stable, non-rolling chair. Check supports.');
      if(f.supportFree&&f.gear==='loop')return L('环带动作需要座椅或实墙，请检查支撑筛选。','Loop exercises need a stable chair or wall. Check support filters.');
      if(f.gear==='ring'&&(f.post==='standing'||f.supportFree))return L('握力圈示范需要坐姿和稳固无轮座椅。','The grip ring demo needs a stable, non-rolling chair.');
      if(this.theme==='bands')return L('弹力带专题与筛选条件冲突。长带、环带需分别选择。','Band filters conflict. Long bands and loops are separate.');
      if(this.theme)return L('「'+titleCase(this.theme)+'」与当前筛选不匹配。',titleCase(this.theme)+' conflicts with the current filters.');
      if(f.fav&&!this.prefs.favorites.length)return L('还没有收藏。点动作旁的星标即可收藏。','No favorites yet. Star a demo to save it here.');
      return L('没有符合全部条件的动作，请修改筛选或清空搜索。','No matching demos. Adjust filters or clear your search.');
    }
    if(this.theme==='bands'&&this.f.gear==='any'&&list.some(v=>v.x.tool==='long')&&list.some(v=>v.x.tool==='loop')&&!f.kit.some(k=>k==='long'||k==='loop')){
      return L('请先选择现场有的带型，长带和环带不能互换。','Choose the band on hand. Long bands and loops are not interchangeable.');
    }
    const free=list.find(r=>!r.issue);
    if(free)return L('这些动作需要手选，或组合预留时间不足。可单独选择。','Pick a demo manually. Some need more time in a set.');
    const timed=list.filter(v=>v.issue==='short'||v.issue==='budget').sort((a,b)=>a.short-b.short);
    if(timed.length)return timed[0].issue==='budget'?reason(timed[0]):L('最短可用示范还差 ','Shortest available demo needs ')+time(timed[0].short)+L('。',' more.');
    const nearest=list.slice().sort((a,b)=>a.missing.length-b.missing.length)[0];
    return reason(nearest)+L('，请核对现场条件。',' · Check your setup.');
  }
  browse(ctx,auto,list){
    const layout=mk(this.body,'div','libGrid');
    layout.classList.toggle('showSet',this.expanded);
    const left=mk(layout,'section','libLeft');left.dataset.scroll='';
    this.durationStrip(left,ctx);
    this.fields(left);
    this.matchesEl=mk(left,'div','libMatches');
    this.queueEl=mk(layout,'aside','libSet');
    this.results(ctx,auto,list);
  }
  updateMatches(){
    const ctx=this.context(), {auto,list}=suggest(ctx);
    this.queue=this.manual??arrange(ctx,auto);
    this.lastKey=this.key(ctx,auto,list);
    this.clockFields=this.clockFields.filter(fn=>fn.node?.isConnected&&!this.matchesEl.contains(fn.node)&&!this.queueEl.contains(fn.node));
    this.matchesEl.replaceChildren();this.queueEl.replaceChildren();
    this.results(ctx,auto,list);
  }
  results(ctx,auto,list){
    const p=this.matchesEl;
    this.filterSummary(p,ctx,list);
    const n=list.filter(v=>!v.issue).length;
    const toolbar=mk(p,'div','libRow');
    mk(toolbar,'strong','',L('匹配 '+list.length+' 项 · 可用 '+n,list.length+' results · '+n+' ready'));
    const sort=mk(toolbar,'select','libSort');sort.dataset.key='order-matches';
    sort.setAttribute('aria-label',L('排列训练结果','Order results'));
    for(const [id,zh,en] of [['default','推荐顺序','Suggested'],['shortest','用时最短','Quickest'],['fewest','器材最少','Least setup']]){
      const o=mk(sort,'option','',L(zh,en));o.value=id;
    }
    sort.value=this.sortBy||'default';
    sort.onchange=()=>{
      this.sortBy=sort.value;this.updateMatches();
      this.matchesEl.querySelector('.libSort')?.focus({preventScroll:true});
    };
    if(this.sortBy==='shortest'||this.sortBy==='fewest'){
      const equipment=this.sortBy==='fewest';
      list=list.slice().sort((a,b)=>Number(!!a.issue)-Number(!!b.issue)||
        (equipment?a.x.needs.length-b.x.needs.length:0)||a.total-b.total);
    }
    if(this.f.goal==='calm'&&this.allow.has('tai-chi-24')){
      const forms=entry('tai-chi-24').clip.forms;
      if(forms?.length){
        const details=mk(p,'details','taijiSheet');
        mk(details,'summary','',L('二十四式顺序 · 缩幅示意','24 forms · reduced range'));
        const ol=mk(details,'ol');
        forms.forEach((f,i)=>mk(ol,'li','',formName(f,i)));
      }
    }
    if(!n){
      const empty=mk(p,'div','libEmpty');
      this.live(mk(empty,'div'),c=>this.emptyText(suggest(c).list),ctx);
      let setup=[...new Set(list.filter(v=>v.issue==='gear').flatMap(v=>v.missing))];
      if(this.theme==='bands'&&setup.includes('long')&&setup.includes('loop'))setup=['long','loop'];
      this.checkKit(empty,setup,'result-');
      if(list.some(v=>v.issue==='budget'))button(empty,'clear-budget',L('按余时选择','Use break time'),()=>{
        this.budget=0;this.changed();
      },'libLink');
      if(this.theme&&!list.length)button(empty,'cancel-theme',L('取消专题','Clear theme'),()=>{this.theme='';this.changed();},'libLink');
      if(this.f.supportFree&&!list.length)button(empty,'allow-support',L('允许支撑','Allow supports'),()=>{this.f.supportFree=false;this.changed();},'libLink');
      if(!this.advanced)button(empty,'edit-setup',L('修改条件','Adjust setup'),()=>{
        this.advanced=true;this.refresh('',true);
        this.root.querySelector('[data-key="advanced"]')?.focus();
      },'libLink');
      button(empty,'quiet',this.host.standalone?this.leaveText():L('这次只休息','Just rest'),()=>this.host.requestPlain(),'libLink');
    }
    for(const v of list){
      if(this.f.only&&v.issue)continue;
      const {x,seconds}=v,chosen=this.queue.includes(x.id);
      const tile=mk(p,'article','libTile');tile.dataset.lesson=x.id;tile.dataset.goal=x.goal;
      const content=mk(tile,'div','libTileBody');
      const title=mk(content,'div','libTitle');
      mk(title,'b','',lessonName(x));
      const cost=mk(title,'span','libCost',L('共 ','Total ')+time(v.total)+L(' · 动作 ',' · Move ')+time(seconds)+' · '+demoSpeed(x.clip,ctx.rates[x.id]||ctx.pct)/100+'×');
      cost.title=this.describeSet([x.id],ctx);
      mk(content,'small','libMeta',[this.info(x),x.parts.map(label).join(L('、',' / ')),x.manual?L('手选','Manual'):'',
        x.clip.reviewStatus!=='approved'?L('试用','Preview'):''].filter(Boolean).join(' · '));
      if(v.issue){
        this.live(mk(content,'small','libWarn'),c=>reason(assess(x,c)),ctx);
      }else{
        mk(content,'small','libReady',x.needs.length?L('场地与余时符合','Fits your setup & time'):L('无需支撑，余时符合','Fits now · no supports'));
      }
      const act=mk(tile,'div','libTileActions');
      if(x.clip.category==='G_calm')formTools(this,act,x,true);
      if(x.clip.cameraPreset==='brocade')this.brocadeSteps(tile,ctx,x);
      this.bookmark(act,x);
      button(act,'preview-'+x.id,L('预览','Preview'),()=>this.view('home',x.id),'libLink');
      if(!v.issue){
        const add=icon(act,'plus-'+x.id,chosen?'✓':'+',(chosen?L('移出组合 ','Remove '):L('加入组合 ','Add '))+lessonName(x),()=>{
          const ids=chosen?this.queue.filter(id=>id!==x.id):this.queue.concat(x.id);
          if(ids.length>3){this.refresh(L('每组最多 3 项，请先移除一项。','A set holds three demos. Remove one first.'));return;}
          this.edit(ids);
        },chosen);
        add.classList.add('libAdd');
        this.startButton(act,x,true);
      }else if(v.issue==='gear'){
        button(act,'need-'+x.id,L('核对场地','Check setup'),()=>{
          this.advanced=true;this.refresh('',true);
          this.root.querySelector('[data-key="kit-'+v.missing[0]+'"]')?.focus();
        },'libLink');
      }
    }
    this.setPanel(ctx,auto,list);
  }
  fitPreview(container,ids,ctx){
    const fit=fitSet(ids,ctx);
    if(!fit||fit.original.ok||!ids.length)return;
    const panel=mk(container,'section','libFit');
    mk(panel,'b','',L('按余时试排','Fit this break'));
    mk(panel,'small','',L('准备 '+PREPARE+' 秒 · 换项 '+TRANSITION+' 秒 · 收尾 '+RESERVE+' 秒',
      PREPARE+'s prep · '+TRANSITION+'s per change · '+RESERVE+'s finish'));
    if(fit.plan)mk(panel,'div','libKept',L('保留 ','Keep ')+fit.kept.map(id=>lessonName(entry(id))).join(' › ')+' · '+time(fit.plan.total));
    for(const v of fit.skipped){
      const why=v.issue==='avoid'?reason(v):v.x?.manual?L('需手选','Manual only'):v.issue==='gear'?reason(v):
        v.issue==='missing'||v.issue==='filter'?reason(v):L('余时或选时不足','Not enough time');
      mk(panel,'small','',L('暂缓 ','Skip ')+lessonName(v.x)+' · '+why);
    }
    if(!fit.plan){
      mk(panel,'small','',L('无合适的自动组合，可手动调整或只休息。','No automatic fit. Edit by hand or rest.'));
      button(panel,'fit-rest',this.leaveText(),()=>this.host.requestPlain(),'libLink');
      return;
    }
    const use=button(panel,'fit-accept',L('仅本次采用 · '+fit.kept.length+' 项','Use '+fit.kept.length+' this time'),()=>{
      const now=fitSet(this.queue,this.context());
      if(!now?.plan||this.host.machine.hostPaused||this.host._pendingSpeed||this.host.machine.hidden||
         ids.join(',')!==this.queue.join(',')||now.kept.join(',')!==fit.kept.join(',')||now.plan.total!==fit.plan.total){
        this.refresh(L('余时或条件已变，请再看一次。','Time or conditions changed. Review again.'));return;
      }
      this.remember();this.manual=now.kept.slice();this.sourceSet=null;this.swapping=null;
      this.refresh(L('仅更改本次，收藏不变。','Only this break changed. Saved set kept.'),true);
      this.root.querySelector('[data-key=undo]')?.focus({preventScroll:true});
    },'libSmallStart');
    use.disabled=this.host.machine.hostPaused||this.host._pendingSpeed;
  }
  undoSet(){
    if(!this.previous)return;
    const {ids,limit,theme,budget,rotation,sourceSet}=this.previous;
    this.manual=ids;Object.assign(this,{limit,theme,budget,rotation,sourceSet});this.previous=null;this.swapping=null;this.refresh('',true);
  }
  setPanel(ctx,auto,list){
    const ids=this.queue, plan=checkPlan(ids,ctx), p=this.queueEl;
    const header=mk(p,'div','libRow');
    const title=L('这次的组合','This set')+' · '+ids.length;
    mk(header,'h2','libDesktop',title);
    const toggle=button(header,'expand',title+(this.expanded?' ⌄':' ⌃'),()=>{
      this.expanded=!this.expanded;this.refresh();
    },'libMobile');
    toggle.setAttribute('aria-expanded',String(this.expanded));
    const rotate=button(header,'rotate',L('换一组 ↻','Shuffle ↻'),()=>{
      this.remember();this.manual=null;this.swapping=null;this.sourceSet=null;
      const old=ids.slice().sort().join(',');
      let next=old;
      for(let i=0;i<auto.length&&next===old;i++){
        this.rotation++;next=arrange(this.context()).sort().join(',');
      }
      this.refresh(old===next?L('当前条件下没有其他组合。','No alternative set fits.'):'' );
    },'libLink');
    rotate.disabled=!auto.length;
    const contents=mk(p,'div','libSetBody');contents.dataset.scroll='';
    if(this.manual&&this.previous)button(contents,'undo',L('↶ 撤销本次调整','↶ Undo last change'),()=>this.undoSet(),'libLink');
    if(this.manual)this.fitPreview(contents,ids,ctx);
    const count=mk(contents,'div','libRow');
    mk(count,'span','libMuted',L('自动编排上限','Auto limit'));
    const max=mk(count,'div','libChips');
    for(let i=1;i<=3;i++)button(max,'limit-'+i,String(i),()=>{
      this.remember();this.limit=i;this.manual=null;this.sourceSet=null;this.swapping=null;this.refresh();
    },'',this.limit===i);
    const card=mk(contents,'div','libTimeline');
    const summary=mk(card,'div','libSummary');
    if(ids.length){
      if(plan.complete){
        mk(summary,'b','',L('预计 ','Total ')+time(plan.total));
        this.live(mk(summary,'span'),c=>{
          const actual=Math.floor((c.ms-(c.eyeMs||0))/1000)-plan.total;
          if(actual<0)return L('还差 ','Short by ')+time(-actual);
          if(plan.total*1000>usableMs(c))return L('超出选时 ','Over limit by ')+time(plan.total-Math.floor(usableMs(c)/1000));
          return L('还余 ','Break spare ')+time(actual);
        },ctx);
        const bar=mk(card,'div','libBar');
        bar.setAttribute('aria-hidden','true');
        const section=(n,cls)=>{
          if(!n)return;
          const seg=mk(bar,'span',cls);seg.style.flex=String(n);
        };
        section(plan.prepare,'buffer');
        for(const [i,v] of plan.rows.entries()){
          if(i)section(TRANSITION,'switch');
          section(v.seconds,'demo');
        }
        section(plan.tail,'buffer');
        mk(card,'small','libBreakdown',this.describeSet(ids,ctx));
      }else mk(summary,'b','',L('有动作需要替换','Missing demos'));
      summary.classList.toggle('warning',!plan.ok);
      this.conditions(card,plan);
      if(plan.missing.length)this.checkKit(card,plan.missing);
      if(plan.rows.some(v=>v.issue==='filter')){
        mk(card,'small','libWarn',L('保留了原组合。有动作不符合当前筛选。','Kept this set. Some demos are outside your filters.'));
        button(card,'set-clear-filters',L('清除筛选后复核','Clear filters & review'),()=>{
          const seconds=this.budget;
          this.resetFilters();this.budget=seconds;this.changed();
        },'libLink');
      }
      if(plan.overBudget&&plan.actualLeft>=0){
        button(card,'set-clear-budget',L('按余时安排','Use break time'),()=>{this.budget=0;this.changed();},'libLink');
      }
      if(!plan.ok&&ids.length>1&&plan.rows.some(v=>!v.issue)){
        const single=plan.rows.find(v=>!v.issue);
        button(card,'use-single',L('单练 ','Just do ')+lessonName(single.x),()=>this.select([single.x.id],false),'libLink')
          .disabled=this.host.machine.hostPaused||this.host.interrupted||this.host._pendingSpeed;
      }
      const route=mk(contents,'ol','libRoute');
      const move=(i,j)=>{
        if(i===j||i<0||j<0||i>=ids.length||j>=ids.length)return;
        const next=ids.slice();next.splice(j,0,...next.splice(i,1));this.edit(next);
      };
      ids.forEach((id,index)=>{
        const row=mk(route,'li','libStep');row.dataset.id=id;row.draggable=true;
        row.ondragstart=e=>{this.dragIndex=index;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(index));};
        row.ondragover=e=>{if(Number.isInteger(this.dragIndex)){e.preventDefault();e.dataTransfer.dropEffect='move';}};
        row.ondragend=()=>{this.dragIndex=null;};
        row.ondrop=e=>{e.preventDefault();if(Number.isInteger(this.dragIndex))move(this.dragIndex,index);this.dragIndex=null;};
        const v=plan.rows[index],name=lessonName(v.x);
        const labelRow=mk(row,'div','libRow');
        mk(labelRow,'b','',(index+1)+' · '+name);
        if(v.x)mk(labelRow,'small','libCost',time(v.seconds));
        if(v.issue)this.live(mk(row,'small','libWarn'),c=>reason(assess(entry(id),c)),ctx);
        const edit=mk(row,'div','libEdit');
        icon(edit,'up-'+id,'↑',L('上移 ','Move up ')+name,()=>move(index,index-1)).disabled=index===0;
        icon(edit,'down-'+id,'↓',L('下移 ','Move down ')+name,()=>move(index,index+1)).disabled=index===ids.length-1;
        if(v.x)button(edit,'review-'+id,L('预览','Preview'),()=>this.view('home',v.x.id),'libLink');
        const replace=button(edit,'replace-'+id,this.swapping===index?L('收起','Close'):L('替换','Swap'),()=>{
          this.swapping=this.swapping===index?null:index;
          if(this.swapping!==null)this.manual=ids.slice();
          this.refresh();
          this.root.querySelector('.libSwaps')?.scrollIntoView({block:'nearest'});
        },'libLink');
        replace.setAttribute('aria-expanded',String(this.swapping===index));
        icon(edit,'remove-'+id,'×',L('移除 ','Remove ')+name,()=>this.edit(ids.filter(k=>k!==id)));
        if(this.swapping===index){
          row.draggable=false;
          const box=mk(row,'div','libSwaps');
          const options=replacements(ids,index,ctx);
          if(!options.length){
            mk(box,'small','libWarn',v.x?.tool&&v.x.tool!=='free'?
              L('同器材没有匹配项。请核对现场条件或移除此项。','No fit with the same equipment. Check setup or remove it.'):
              L('没有符合当前条件的替换项，请移除或调整条件。','No suitable replacements. Remove or adjust filters.'));
          }else{
            mk(box,'small','',L('点选替代动作','Choose a replacement'));
            for(const r of options){
              const b=button(box,'swap-'+index+'-'+r.x.id,'',()=>{
                const checked=replacements(ids,index,this.context()).find(o=>o.x.id===r.x.id);
                if(!checked){this.refresh(L('余时或条件已变化，请重选。','Conditions changed. Pick again.'));return;}
                this.edit(checked.next,L('已换成 ','Replaced with ')+lessonName(checked.x));
                this.root.querySelector('[data-key="replace-'+r.x.id+'"]')?.focus({preventScroll:true});
              },'libSwap');
              mk(b,'b','',lessonName(r.x)+' · '+time(r.seconds));
              mk(b,'small','',this.info(r.x)+(r.x.manual?L(' · 手选',' · Manual'):'')+(r.plan.ok?'':L(' · 仍需调整其他项',' · Review other steps')));
            }
          }
        }
      });
    }else{
      this.live(summary,c=>this.manual?L('点动作旁的 ＋ 添加。','Tap + to add a demo.'):this.emptyText(suggest(c).list),ctx);
      if(!this.manual&&!auto.length){
        const singles=list.filter(v=>!v.issue);
        if(singles.length){
          const x=singles[0].x;
          const b=button(card,'manual-ready',L('查看 ','View ')+lessonName(x),()=>this.view('home',x.id),'libLink');
          b.setAttribute('aria-label',L('查看手选动作 ','Review manual demo ')+lessonName(x));
        }else{
          const nearest=list.filter(v=>v.issue==='gear').sort((a,b)=>a.missing.length-b.missing.length)[0];
          if(nearest){
            const bands=this.theme==='bands'&&this.f.gear==='any'&&list.some(v=>v.missing.includes('loop'))&&list.some(v=>v.missing.includes('long'));
            this.checkKit(card,bands?['long','loop']:nearest.missing,'set-');
          }
        }
      }
    }
    const options=mk(contents,'div','libEdit');
    button(options,'auto',this.manual?L('恢复自动编排','Back to auto'):L('重新编排','Rebuild'),()=>{
      this.remember();this.manual=null;this.sourceSet=null;this.swapping=null;this.rotation=0;this.refresh();
    },'libLink');
    if(this.previous&&!this.manual)button(options,'undo',L('撤销','Undo'),()=>this.undoSet(),'libLink');
    const modified=this.sourceSet&&this.prefs.templates.includes(this.sourceSet)&&ids.join(',')!==this.sourceSet.join(',');
    if(ids.length&&modified){
      const save=button(options,'update-set',L('更新原收藏','Update saved'),()=>this.updateSaved(ids),'libLink');
      save.disabled=!plan.complete||!!plan.avoided.length;
    }
    if(ids.length)button(options,'save',modified?L('另存为新组合','Save a copy'):L('☆ 收藏这组','☆ Save'),()=>this.refresh(this.commitTemplate(ids)),'libLink').disabled=!plan.complete||!!plan.avoided.length;
    const start=button(p,'start-set',this.host.machine.hostPaused?L('休息已暂停','Paused'):
      ids.length?this.host.confirmedIds.has(ids[0])?L('开始第一项','Start set'):L('查看第一项','Review first demo'):this.leaveText(),
      ()=>ids.length?this.select(ids):this.host.requestPlain(),'libMain');
    start.disabled=!!ids.length&&(!plan.ok||this.host.machine.hostPaused||this.host.interrupted||this.host._pendingSpeed);
    if(ids.length&&plan.ok)start.setAttribute('aria-label',start.textContent+' · '+ids.map(id=>lessonName(entry(id))).join(' · ')+' · '+this.describeSet(ids,ctx));
    if(ids.length&&!plan.ok)mk(contents,'small','libWarn',L('请替换、移除或重排，手选内容会保留。','Swap, remove or rebuild. Manual picks stay in place.'));
    if(this.host.smartRest&&this.desk.enabled&&ids.slice(1).some((id,i)=>simpleTransition(entry(ids[i]),entry(id),this.host.confirmedIds))){
      const line=mk(contents,'label','libTrack');
      const go=mk(line,'input');go.type='checkbox';go.checked=this.quickFlow!==false;
      go.onchange=()=>{this.quickFlow=go.checked;};
      mk(line,'span','',L('已学过的同姿动作连播','Link familiar moves in the same posture'));
    }
    mk(contents,'small','libMuted',ids.length?L('首次、换姿或中断后等你确认。暂停示范不暂停主计时。','New moves, posture changes and interruptions wait for you. The main timer keeps running.'):
      L('组合换项预留 '+TRANSITION+' 秒，末尾留 '+RESERVE+' 秒。','Sets allow '+TRANSITION+'s per switch and '+RESERVE+'s at the end.'));
    this.safety(contents);
  }
  mine(ctx){
    const panel=mk(this.body,'div','libMine');panel.dataset.scroll='';
    const headline=mk(panel,'div','libRow');mk(headline,'h1','',L('我的跟练','My shelf'));
    if(!this.host.standalone)button(headline,'legacy',L('切回经典选课','Classic view'),()=>this.toggleLayout(),'libLink');
    const section=(title,key,handler)=>{
      const line=mk(panel,'div','libRow libMineHead');
      mk(line,'b','',title);
      if(handler)button(line,key,L('清空','Clear'),e=>{
        const b=e.currentTarget;
        if(b.dataset.sure!=='yes'){b.textContent=L('确定清空','Confirm clear');b.dataset.sure='yes';return;}
        handler();this.save();this.refresh();
      },'libLink');
      return line;
    };
    if(this.desk.enabled){
      const cs=this.prefs.courses;
      const line=section(L('我的课程','My routines')+' · '+cs.length);
      button(line,'open-courses',L('编排课程 ›','Edit routines ›'),()=>this.view('courses'),'libLink');
      for(const [i,c] of cs.entries()){
        const r=mk(panel,'div','libRow libSaved');
        button(r,'reuse-course-'+i,c.name,()=>{this.view('courses');this.desk.propose(c,i);},'libLink');
        mk(r,'small','',c.steps.reduce((s,r)=>s+r.n,0)+L(' 组 · 组间 ',' sets · Rest ')+time(c.rest));
      }
    }
    const templates=this.prefs.templates;
    section(L('我的组合','Saved sets')+' · '+templates.length,'clear-sets',templates.length?()=>{this.prefs.templates=[];}:null);
    if(!templates.length)mk(panel,'small','libMuted',L('在训练库收藏组合，下次按当时的余时与场地复核。','Save a set in Library. Time and equipment are checked again on reuse.'));
    templates.forEach((ids,i)=>{
      const wrap=mk(panel,'section','libSaved libTemplate');
      const item=mk(wrap,'div','libRow');
      const plan=checkPlan(ids,ctx);
      const names=plan.rows.map(v=>lessonName(v.x)).join('  ›  ');
      button(item,'reuse-'+i,names,()=>this.restoreTemplate(ids),'libLink');
      icon(item,'delete-'+i,'×',L('删除组合 ','Delete set ')+(i+1),()=>{
        templates.splice(i,1);this.save();this.refresh();
      });
      const meta=mk(wrap,'div','libRow');
      if(this.desk.enabled)button(meta,'copy-as-course-'+i,L('复制成课程','Copy to routine'),()=>{this.view('courses');this.desk.propose({v:1,name:L('组合副本','Set copy')+' '+(i+1),steps:ids.map(id=>({id,n:1})),rest:15});},'libLink');
      const status=mk(meta,'small');
      this.live(status,c=>{
        const v=checkPlan(ids,c);
        status.classList.toggle('libWarn',!v.ok);
        return (v.complete?time(v.total)+' · ':'')+(!v.complete?L('动作已移除，需替换','Missing demo · repair'):
          v.avoided.length?L('已避开 ','Excluded: ')+v.avoided.map(lessonName).join(' · ')+L('，请替换或调整避让',' · replace or change preferences'):
          v.missing.length?L('还需 ','Needs ')+v.missing.map(label).join(L('、',', ')):
          v.actualLeft<0?L('还差 ','Short by ')+time(-v.actualLeft):
          v.overBudget?L('超出选时','Over your limit'):
          !v.ok?L('需调整筛选','Adjust filters'):L('符合当前条件','Ready to review'));
      },ctx);
      const pick=button(meta,'load-'+i,'',()=>this.restoreTemplate(ids),'libLink');
      this.live(pick,c=>{
        const test=fitSet(ids,c);
        return test?.original.ok?L('复用并核对 ›','Review & reuse ›'):
          test?.plan?L('按余时试排 ›','Fit to time ›'):L('调整组合 ›','Edit set ›');
      },ctx);
      this.conditions(wrap,plan);
    });
    const fav=this.prefs.favorites;
    section(L('收藏动作','Favorites')+' · '+fav.length,'clear-stars',fav.length?()=>{this.prefs.favorites=[];}:null);
    button(panel,'all-favorites',L('查看收藏动作 ›','Show favorites ›'),()=>{
      this.resetFilters();this.f.fav=true;this.view('browse');
    },'libLink');
    const recent=this.prefs.recent;
    section(L('近期示范','Recent playback'),'clear-recent',recent.length?()=>{this.prefs.recent=[];}:null);
    const box=mk(panel,'label','libTrack');const toggle=mk(box,'input');toggle.type='checkbox';toggle.checked=this.prefs.track;
    toggle.dataset.key='track';
    toggle.onchange=()=>{
      this.prefs.track=toggle.checked;
      if(!toggle.checked)this.prefs.recent=[];
      this.save();this.refresh();
    };
    mk(box,'span','',L('在本机记住最近 12 次播放或跳过，关闭即清空。','Keep 12 played or skipped demos on this device. Turning off clears them.'));
    for(const r of recent){
      const x=entry(r.id);if(!x||!this.allow.has(x.id))continue;
      const when=new Date(r.at).toLocaleString(english()?'en-US':'zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
      const row=mk(panel,'div','libRow libSaved');
      mk(row,'b','',lessonName(x));
      mk(row,'small','',when+' · '+(r.state==='played'?L('示范已播放','Demo played'):L('已跳过','Skipped')));
    }
    const notes=this.prefs.feedback;
    section(L('跟练反馈','My feedback'),'clear-feedback',notes.length?()=>{this.prefs.feedback=[];this.prefs.passes=[];}:null);
    const feedback=mk(panel,'label','libTrack'),ask=mk(feedback,'input');
    ask.type='checkbox';ask.checked=this.prefs.feedbackEnabled;ask.dataset.key='feedback-enabled';
    ask.onchange=()=>{
      this.prefs.feedbackEnabled=ask.checked;if(!ask.checked)this.prefs.feedback=[];
      this.save();this.refresh();
    };
    mk(feedback,'span','',L('示范后询问一次。仅本机保留最近 12 条，关闭即清空。',
      'Ask after a demo. Keep up to 12 replies on this device. Turning off clears them.'));
    if(ask.checked)mk(panel,'small','',L('自愿填写。近期反馈会调整推荐顺序，不改变速度，不计工时。','Optional. Recent replies adjust ranking only, never pace or work time.'));
    for(const r of notes){
      const x=entry(r.id);if(!x||!this.allow.has(x.id))continue;
      const row=mk(panel,'div','libRow libSaved');
      mk(row,'b','',lessonName(x));
      const rating={fit:L('合适','Good fit'),rushed:L('太赶','Too fast'),change:L('下次换一个','Try another'),none:''}[r.rating];
      mk(row,'small','',[rating,r.practiced?L('已跟练','Followed along'):L('未确认跟练','Practice unconfirmed')].filter(Boolean).join(' · '));
    }
    const safety=mk(panel,'div','libSafety');this.host._safetyControl(safety);
    this.safety(panel);
  }
}
