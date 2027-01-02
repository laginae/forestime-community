// SPDX-License-Identifier: MPL-2.0
// 课程编排只引用内置动作，启动及计时由宿主复核。
// 只记录动作编号、重复次数、组间休息和名称。播放令牌、器材与连播授权均不写进收藏。
import {L,english} from './walklang.js';
import {catalog,entry,names,copyCourse,validCourse,planCourse,fitCourse,expandCourse,groupPauses,
  TRANSITION,clipSeconds,usableMs,simpleTransition,repeatedSetup,guardrailBlocks} from './coachcatalog.js';
const tr=x=>x?L(x.title,x.en):L('已移除的示范','Unavailable demo');
const part=k=>names[k]?.[english()?1:0]||k;
const tm=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const words=s=>s.map(t=>part(t)).join(L('、',', '));
const el=(node,tag,cls='',s='')=>{
  const n=document.createElement(tag);n.className=cls;if(s)n.textContent=s;node.append(n);return n;
};
function control(p,k,text,act,cls='libLink',disable=false){
  const b=el(p,'button',cls,text);b.type='button';b.dataset.key='course-'+k;b.disabled=disable;
  b.onclick=e=>{if(!b.disabled)act(b,e);};return b;
}
function select(p,k,items,current,act,aria){
  const picker=el(p,'select','courseField');picker.dataset.key='course-'+k;picker.setAttribute('aria-label',aria);
  for(const [value,label,blocked=false] of items){
    const o=el(picker,'option','',label);o.value=String(value);o.disabled=blocked;
  }
  picker.value=String(current);picker.onchange=()=>act(picker.value);return picker;
}
function checkbox(p,k,caption,on,run){
  const label=el(p,'label','courseCheck'),input=el(label,'input');input.type='checkbox';input.checked=on;
  input.dataset.key='course-'+k;input.onchange=()=>run(input.checked);el(label,'span','',caption);
  return input;
}
function make(name,rest,...steps){return {v:1,name,rest,steps:steps.map(r=>({id:r[0],n:r[1]||1}))};}

export function presets(){
  const arm='stand-scapula',walk='stand-gentle-march',tap='stand-side-tap',roll='stand-shoulder-rolls';
  return [
    [45,make(L('桌边松肩','Shoulder pause'),10,[arm])],
    [60,make(L('两组侧点','Two rounds of taps'),5,[tap,2])],
    [180,make(L('写作间隙','Writing break'),10,[arm,2],[roll],[tap,2])],
    [300,make(L('换换姿势','A change of pace'),15,[walk,2],[tap,2],[arm,2],[roll,2])],
    [600,make(L('八段锦 · 完整次数','Baduanjin · full counts'),30,['baduanjin-full'])],
    [900,make(L('舒展与静心','Move and settle'),30,[roll,2],['baduanjin-full'],['standing-pole'])],
    [1500,make(L('林间慢练','Unhurried movement'),45,[roll,2],[walk,3],[arm,2],['tai-chi-24'],['baduanjin-full'],['standing-pole'])]
  ];
}
export function fromRemaining(c,index){
  const r=copyCourse(c);r.steps=[];
  let row=-1;
  for(const t of expandCourse(c).slice(index)){
    if(row!==t.row){r.steps.push({id:t.id,n:1});row=t.row;}else r.steps.at(-1).n++;
  }return r;
}
export class CourseDesk {
  constructor(lib){
    this.lib=lib;this.h=lib.host;
    this.enabled=this.h.playFence&&lib.format===1;
    this.flow=true;this.gearFlow=false;this.pending=null;this.previous=null;
    this.index=-1;this.dirty=false;this.current=null;
    this._tick=null;this.addId='';
    this.addKind='all';
  }
  reserve(){
    if(this.current)return;
    const ctx=this.lib.context(),limit=usableMs(ctx)/1000;
    const chosen=presets().filter(([t,x])=>t<=limit&&x.steps.every(s=>this.lib.allow.has(s.id)&&!entry(s.id).manual)&&
      planCourse(x,ctx).ok).at(-1);
    const first=catalog.find(x=>this.lib.allow.has(x.id)&&!guardrailBlocks(x,ctx.prefs.avoid)&&!x.manual&&!x.needs.length);
    this.current=chosen?.[1]||make(L('我的课程','My routine'),15,...(first?[[first.id]]:[]));
  }
  announce(message='',reset=false){
    this.lib.refresh(message,reset);
  }
  editRemaining(course,index){
    const h=this.h;
    this.current=fromRemaining(course,index);this.index=-1;this.pending=this.previous=null;this.flow=false;this.gearFlow=false;this.dirty=true;
    if(h.playFence&&h._awaitingNext)h.send('coach','endset',String(h.machine.restSession));
    h._awaitingNext=false;
    h.playlist=null;h.planIndex=0;h.series=null;h.view='selector';h.machine.lastNotice='';
    this.lib.view('courses');this.announce(L('仅带入未播放部分，原收藏保留。','Only remaining steps loaded. Originals kept.'));
  }
  change(fn){
    this.previous=copyCourse(this.current);this.pending=null;
    fn(this.current);this.dirty=true;this.gearFlow=false;
    this.announce();
  }
  propose(next,target=-1,source='load'){
    this.pending={next:copyCourse(next),target,source};this.announce();
    this.lib.body.querySelector('.courseChange')?.scrollIntoView({block:'nearest'});
  }
  accept(){
    const {next,source,target}=this.pending;
    this.previous=source==='load'?null:copyCourse(this.current);
    this.current=copyCourse(next);
    this.index=target;this.gearFlow=false;this.dirty=source!=='load'||target===-1;
    this.pending=null;this.announce(L('已采用，未启动示范。','Applied. Demo has not started.'),true);
  }
  store(replace=false){
    const c=copyCourse(this.current);c.name=c.name.trim();
    if(!validCourse(c)||c.steps.some(x=>!this.lib.allow.has(x.id)))return this.announce(L('名称限 1–24 个字，请先替换不可用的动作。','Use a name of 1–24 characters and available demos.'));
    const list=this.lib.prefs.courses;
    if(replace&&(!list[this.index]||this.index<0))return;
    if(!replace&&list.length>=8)return this.announce(L('已保存 8 门课程，请先移除一门。','Eight routines saved. Remove one first.'));
    if(list.some((v,i)=>v.name===c.name&&(!replace||i!==this.index)))return this.announce(L('同名课程已存在，请改名或更新原课。','Name taken. Rename or update the original.'));
    const n=replace?this.index:list.length;
    if(!this.write(list.concat().map(copyCourse),draft=>{draft[n]=c;}))return;
    this.index=n;this.current=copyCourse(c);
    this.dirty=false;this.pending=null;this.previous=null;
    this.announce(L('已保存到我的课程。','Saved to My routines.'));
  }
  write(list,fn){
    fn(list);
    const prefs={...this.lib.prefs,courses:list};
    if(encodeURIComponent(JSON.stringify(prefs)).length>16250)
      return this.announce(L('课程存储已满，请先移除不需要的内容。','Storage limit. Remove unused items first.'));
    this.lib.prefs.courses=list;this.lib.save();return true;
  }
  stage(c,ids,simple,gear){
    this.h.series={course:copyCourse(c),steps:expandCourse(c),flow:simple||gear,simple,gear,
      confirmed:new Set(this.h.confirmedIds),outcomes:[]};
    this.h.playlist=ids.slice();this.h.planIndex=0;
  }
  start(){
    const h=this.h;const c=this.current;
    const plan=planCourse(c,this.lib.context());
    if(!plan.ok||this.pending||!h.active||h.view!=='selector'||h.interrupted||h.machine.hostPaused||h.machine.hidden||h._pendingPlay||h._pendingSpeed||h._pendingForget)
      return this.announce(L('时间或条件变化，请重新核对。','Review the remaining time and setup.'));
    this.stage(c,plan.ids,this.flow,this.gearFlow);
    if(!h.selectClip(plan.ids[0])){
      h.series=null;h.playlist=null;return;
    }
    this.gearFlow=false;
  }
  tick(ctx){if(this._tick)this._tick(ctx);}
  draw(){
    this.reserve();
    const {lib,h,current:c}=this,body=lib.body;
    const panel=el(body,'section','courseStudio');panel.dataset.scroll='';
    const upper=el(panel,'div','courseTitle'),header=el(upper,'div');
    el(header,'h1','',lib.scheduled&&!this.dirty?L('今天的训练安排','Today’s workout'):L('编排课程','Build a routine'));
    el(header,'small','',this.h.standalone?this.h.machine.waiting?L('编排不扣时，首次准备时才计时。','Clock starts when you first prepare.'):L('训练仍在计时。','Training timer is running.'):
      L('每个动作最多 3 组。主休息持续计时。','Up to 3 sets each. Your break clock keeps running.'));
    const undo=control(upper,'undo',L('↶ 撤回修改','↶ Undo'),()=>{
      this.current=this.previous;this.dirty=true;this.pending=this.previous=null;this.gearFlow=false;this.announce();
    },'libLink',!this.previous);
    undo.hidden=!this.previous;
    const nav=el(panel,'div','courseThemes');
    if(h.standalone){
      if(lib.scheduled)control(nav,'scheduled',L('今日安排','Today'),()=>this.propose(lib.scheduled),'coursePreset');
      for(const [i,fav] of lib.prefs.courses.slice(0,2).entries())control(nav,'fav-'+i,'★ '+fav.name,()=>this.propose(fav,i),'coursePreset');
      control(nav,'shelf',L('收藏与最近','Saved & recent'),()=>lib.view('mine'));
    }
    for(const [duration,w] of presets()){
      if(duration===1500&&!h.standalone)continue;
      if(w.steps.some(s=>!lib.allow.has(s.id)))continue;
      const button=control(nav,'preset-'+duration,(duration<60?duration+L(' 秒',' s'):duration/60+L(' 分',' min'))+'  '+w.name,()=>this.propose(w),'coursePreset');
      button.title=L('标注的是适用时段。载入前先核对实际用时，计时上限不变。','Suggested time slot. Check actual duration before loading. Timer unchanged.');
    }
    lib.guardOptions(panel);
    const grid=el(panel,'div','courseLayout');
    const edit=el(grid,'div','courseBuild');
    const setup=el(edit,'div','courseLine');
    const name=el(setup,'input','courseField courseName');name.value=c.name;name.maxLength=24;
    name.dataset.key='course-name';name.placeholder=L('课程名（本机）','Routine name (local)');
    name.setAttribute('aria-label',name.placeholder);
    name.oninput=()=>{c.name=name.value;this.dirty=true;this.tick(lib.context());};
    const interval=el(setup,'label','courseLine');
    el(interval,'span','',L('组间','Break'));
    select(interval,'rest',groupPauses.map(t=>[t,t+L(' 秒','s')]),c.rest,
      value=>this.change(r=>r.rest=Number(value)),L('同一动作两组之间休息','Pause between sets'));
    const choices=catalog.filter(x=>lib.allow.has(x.id));
    const option=x=>[x.id,tr(x)+(x.manual?L(' · 手选',' · Manual'):'')];
    const rows=el(edit,'div','courseRows');
    c.steps.forEach(({id,n},i)=>{
      const x=entry(id),active=x&&lib.allow.has(id),row=el(rows,'div','courseRow');
      const top=el(row,'div','courseLine');
      el(top,'strong','courseNumber',String(i+1).padStart(2,'0'));
      const items=choices.map(option);
      if(!active)items.unshift([id,L('待替换 · ','Replace · ')+tr(x),true]);
      select(top,'item-'+i,items,id,v=>{
        const draft=copyCourse(c);draft.steps[i].id=v;this.propose(draft,this.index,'replace');
      },L('替换动作 ','Replace move ')+(i+1));
      select(top,'n-'+i,[1,2,3].map(j=>[j,j+L(' 组',j===1?' set':' sets')]),n,v=>this.change(r=>r.steps[i].n=Number(v)),
        L('动作组数 ','Set count ')+(i+1));
      const tools=el(row,'div','courseLine courseDetails');
      el(tools,'small',!active?'libWarn':'',active?
        tm(clipSeconds(x.clip,h.pace(x.clip)))+' × '+n+' · '+(x.needs.length?words(x.needs):part('free'))+' · '+part(x.post):
        x&&lib.permitted.has(id)&&guardrailBlocks(x,lib.prefs.avoid)?L('与避让偏好冲突，请替换或调整偏好。','Excluded by preference. Replace or change preferences.'):L('本版本不可用，请替换。','Unavailable. Replace first.'));
      const move=(dir)=>this.change(r=>{const v=r.steps.splice(i,1)[0];r.steps.splice(i+dir,0,v);});
      for(const [symbol,act,tip,block] of [['↑',()=>move(-1),L('上移','Move up'),!i],['↓',()=>move(1),L('下移','Move down'),i===c.steps.length-1],
        ['×',()=>this.change(r=>r.steps.splice(i,1)),L('移除','Remove'),false]]){
        const key=control(tools,symbol+i,symbol,act,'libLink',block);key.title=tip;
        key.setAttribute('aria-label',tip+' '+tr(x));
      }
    });
    const add=el(edit,'div','courseLine courseAdd');
    const entries=choices.filter(x=>this.addKind==='all'||x.goal===this.addKind);
    if(!entries.some(x=>x.id===this.addId))this.addId=entries[0]?.id||'';
    select(add,'goal',['all','mobility','cardio','strength','calm'].map(k=>[k,part(k)]),this.addKind,v=>{this.addKind=v;this.announce();},L('添加类别','Category'));
    select(add,'move',entries.map(option),this.addId,v=>this.addId=v,L('选择要添加的动作','Choose a movement'));
    control(add,'add',L('＋ 添加','+ Add'),()=>this.change(r=>r.steps.push({id:this.addId,n:1})),'libLink',!this.addId||c.steps.length>=6);
    if(c.steps.length===6)el(edit,'small','libMuted',L('已满 6 项，可增加本项组数或替换。','6 moves. Add sets or replace a move.'));
    const summary=el(grid,'aside','courseAside');
    const hero=el(summary,'div','courseHero');
    el(hero,'small','',L('预计占用 · 含间歇与收尾','Total · includes breaks and finish'));
    const amount=el(hero,'div','courseTotal');
    const section=el(hero,'div','courseMeter');
    const detail=el(hero,'div','courseLegend');
    const times=el(hero,'div','courseFree');
    const budget=el(summary,'div','courseBudget');
    lib.durationStrip(budget,lib.context());
    const accessories=el(summary,'div','courseKit');
    const needs=planCourse(c,lib.context()).setup;
    if(needs.length){
      el(accessories,'strong','',L('请核对本次场地与器材','Check your setup now'));
      for(const k of needs){
        checkbox(accessories,'kit-'+k,part(k),lib.f.kit.includes(k),on=>{
          lib.f.kit=lib.f.kit.filter(v=>v!==k);if(on)lib.f.kit.push(k);
          this.gearFlow=false;this.announce();
        });
      }
    }
    const eligible=expandCourse(c).some((s,i,a)=>i&&simpleTransition(entry(a[i-1].id),entry(s.id),h.confirmedIds));
    if(eligible)checkbox(summary,'handsfree',L('已学过的同姿徒手动作连播','Link familiar moves in the same posture'),this.flow,on=>this.flow=on);
    if(h.guideCounts&&c.steps.some(s=>s.n>1))
      el(summary,'small','courseExplain',L('同一动作可跨组累计报数至 12。换边、跳过或超出 12 次时分组报数。','Counts link across sets up to 12. Alternating moves, skipped sets and longer series count by set.'));
    const repeat=expandCourse(c).some((s,i,a)=>i&&repeatedSetup(entry(a[i-1].id),entry(s.id),h.confirmedIds));
    if(repeat&&h.smartRest)checkbox(summary,'gear-flow',L('本轮同一长带动作重复组连播','Link sets of the same long-band move this run'),this.gearFlow,on=>this.gearFlow=on);
    el(summary,'small','courseExplain',repeat&&h.smartRest?
      L('仅限同姿、同一固定位置。需要重新固定时先暂停。','Same posture and anchor only. Pause before changing setup.'):
      L('首次、换姿势、换器材或中断后等你确认。','New moves, setup changes or interruptions wait for you.'));
    const buttons=el(summary,'div','courseLine courseSaves');
    const store=control(buttons,'save',this.index===-1?L('保存课程','Save routine'):L('另存为','Save as'),()=>this.store(false));
    if(this.index>=0)control(buttons,'replace',L('更新原课','Update saved'),btn=>{
      if(btn.dataset.ask!=='1'){btn.dataset.ask='1';btn.textContent=L('确认覆盖','Confirm update');return;}
      this.store(true);
    });
    const saved=lib.prefs.courses;
    const shelf=el(panel,'section','courseShelves');
    el(shelf,'strong','',L('我的课程','My routines')+'  '+saved.length+' / 8');
    if(!saved.length&&!lib.prefs.templates.length)el(shelf,'small','',L('组数与间歇保存在本机，不保存本次场地和连播选择。','Saved here without setup or hands-free permission.'));
    saved.forEach((template,i)=>{
      const line=el(shelf,'div','courseLine courseStored');
      control(line,'load-'+i,template.name,()=>this.propose(template,i));
      const p=planCourse(template,lib.context());
      el(line,'small','',p.avoided.length?L('已避开 ','Excluded: ')+p.avoided.map(tr).join(' · '):p.complete?tm(p.total)+' · '+p.ids.length+L(' 组',' sets'):L('有失效动作','Unavailable move'));
      control(line,'remove-'+i,L('移除','Remove'),b=>{
        if(b.dataset.ask!=='1'){b.dataset.ask='1';b.textContent=L('确认移除','Confirm');return;}
        if(!this.write(saved.slice(),items=>items.splice(i,1)))return;
        if(this.index===i){this.index=-1;this.dirty=true;}else if(this.index>i)this.index--;
        this.pending=null;this.announce(L('本机课程已移除。','Saved routine removed.'));
      });
    });
    if(lib.prefs.templates.length){
      el(shelf,'small','',L('旧收藏 · 选一组建立副本，原组合保留','Older sets · load as a copy, without changing the original'));
      lib.prefs.templates.forEach((ids,i)=>control(shelf,'legacy-'+i,ids.map(id=>tr(entry(id))).join(' › '),
        ()=>this.propose(make(L('旧组合 · 副本','Set copy')+' '+(i+1),15,...ids.map(id=>[id])))));
    }
    const change=this.pending;
    if(change){
      const target=change.next;
      const compare=el(panel,'section','courseChange');
      grid.before(compare);
      const after=planCourse(target,lib.context()),before=planCourse(c,lib.context());
      el(compare,'strong','',L('改动预览','Preview changes')+' · '+target.name+(this.dirty?L(' · 当前草稿未保存',' · Unsaved edits'):''));
      const describe=t=>t.steps.map(s=>tr(entry(s.id))+' ×'+s.n).join('  ›  ')||'—';
      el(compare,'div','',L('当前 · ','Now · ')+tm(before.total)+' · '+describe(c));
      el(compare,'div','',L('采用 · ','New · ')+tm(after.total)+' · '+describe(target));
      el(compare,'small','',L('组间 ','Rest ')+target.rest+L(' 秒','s')+' · '+(after.missing.length?L('还需 ','Needs ')+words(after.missing)+' · ':'')+
        (after.left<0?L('还差 ','Short ')+tm(-after.left)+' · ':'')+
        L('只换当前草稿，不开播。','Replaces this draft only. Nothing plays.'));
      control(compare,'apply',L('采用这份草稿','Use draft'),()=>this.accept(),'libMain');
      control(compare,'cancel',L('取消','Cancel'),()=>{this.pending=null;this.announce();});
    }
    const foot=el(lib.body,'div','courseLine courseFoot');
    const reason=el(foot,'small');
    const fit=control(foot,'fit',L('按余时减少整组','Fit whole sets'),()=>{
      const v=fitCourse(this.current,lib.context());
      if(v&&v.plan.ids.length<expandCourse(this.current).length)this.propose(v.course,this.index,'fit');
    });
    const start=control(foot,'begin',L('核对并开始','Review & start'),()=>this.start(),'libMain');
    const update=(ctx)=>{
      const p=planCourse(this.current,ctx);
      const label=(n,s)=>tm(n)+' '+s;
      amount.textContent=p.complete?tm(p.total):'—';
      detail.textContent=[label(p.playback,L('示范','move')),label(p.intervals,L('组间','rest')),label(p.total-p.playback-p.intervals,L('转场与预留','switch + margin'))].join('   ');
      times.textContent=L('可用 ','Available ')+tm(Math.floor(usableMs(ctx)/1000))+
        (p.left>=0?L(' · 余 ',' · Spare '):L(' · 差 ',' · Short '))+tm(Math.abs(p.left));
      if(!section.childElementCount){
        const set=(t,cls)=>{const bar=el(section,'span',cls);bar.style.flex=String(t);};
        set(p.playback,'move');set(p.intervals,'rest');set(p.total-p.playback-p.intervals,'tail');
      }
      const blocked=h.interrupted||h.machine.hidden||h.machine.hostPaused||h._pendingSpeed||h._pendingPlay;
      start.disabled=!p.ok||!!blocked||!!this.pending;
      store.disabled=!validCourse(this.current)||saved.length>=8||!p.complete||!!p.avoided.length;
      fit.hidden=!!this.pending||p.left>=0||p.missing.length>0||!fitCourse(this.current,ctx);
      reason.classList.toggle('libWarn',!p.ok||!!blocked);
      reason.textContent=!c.steps.length?L('先添加一个动作。','Add a move first.'):
        !validCourse(this.current)?L('请填写有效课程名。','Enter a valid name.'):
        !p.complete?L('请替换不可用的动作。','Replace unavailable moves.'):
        p.avoided.length?L('请替换已避开的动作或调整避让。','Replace excluded moves or change preferences.'):
        p.missing.length?L('还需确认 ','Check ')+words(p.missing):
        this.pending?L('请确认或取消改动。','Review the change first.'):
        blocked?L('请先恢复当前计时。','Resume the current timer.'):
        p.left<0?L('还差 ','Short ')+tm(-p.left)+L('，可减少整组。',' · trim sets.'):
        p.ids.length+L(' 组 · 每次换项 12 秒，另留 11 秒',' sets · 12s per switch, 11s margin');
    };
    this._tick=update;update(lib.context());
  }
}
