// SPDX-License-Identifier: MPL-2.0
// Standalone mobile movement studio. Never starts, resumes, or extends the work clock.
(function(w){
'use strict';
w.ForestTraining=function(u){
 const {$,L,english,esc,clock,header,field,button:B,tick,icon,modal,closeSheet,toast,ask,saveFile,
  native,nativeHost,platform,render,openPage,wp,pick,engine,coach}=u;
 const R=w.ForestRoutine,D=R.open(),moves=R.moves,h=()=>D.value;
 const move=id=>moves.get(id),M=x=>english()?x.en:x.title,G=x=>english()?x.gearEn:x.gear,T=x=>english()?x.tipEn:x.tip;
 const total=p=>clock(R.total(p)*1000),stepName=p=>M(move(p.steps[0].id));
 const gear=p=>[...new Set(p.steps.map(x=>G(move(x.id))))].join(' · ');
 const full=p=>p.steps.map(x=>M(move(x.id))+(x.n>1?' × '+x.n:'')).join('  ›  ');
 const scenes=()=>L(['素色','窗边','湖畔','竹庭'],['Plain','Window','Lake','Bamboo']);
 const byDate=d=>d.slice(5).replace('-','.');
 const labels=()=>L(['练完','练了一部分','仅观看','跳过','中断','待核对'],['Completed','Partly done','Watched','Skipped','Interrupted','Unconfirmed']);
 const status=r=>labels()[R.outcomes.indexOf(r.outcome)];
 const practiced=r=>['done','partial'].includes(r.outcome);
 const when=p=>p.when==='next'?L('下次休息','Next break'):p.when==='week'?L('当周任选','Flexible'):L('指定日','Scheduled');
 const date=r=>new Date(r.started+r.offset*60000).toISOString().slice(0,16).replace('T',' ');
 const category=k=>({all:L('全部','All'),mobility:L('舒展','Mobility'),cardio:L('有氧','Cardio'),strength:L('力量','Strength'),calm:L('调息','Calm'),band:L('弹力带','Bands')})[k];
 const quality=()=>engine().s.settings.soft||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const quick=(id,n=1,sec=move(id).seconds)=>({solo:true,steps:[{id,n,v:1,seconds:sec}],rest:15});
 const select=(id,labels,at)=>'<select id="'+id+'">'+labels.map((s,i)=>'<option value="'+i+'" '+(i===at?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select>';
 const fieldSelect=(title,id,values,n)=>'<label>'+esc(title)+select(id,values,n)+'</label>';
 const group=(t,hint='')=>'<div class="bar exHeading"><b>'+esc(t)+'</b><small>'+esc(hint)+'</small></div>';
 const canvas=id=>'<canvas id="'+id+'" width="720" height="464" aria-hidden="true"></canvas>';
 const graphic=(id,key,at,style=h().scene)=>{try{const draw=w.ForestMotion.mount($(id),style);draw(key,at);return draw}catch{$(id).hidden=true;return null}};
 const page=(id)=>{tab=id;openPage('exercise')};
 const badge=(s,cls='')=>'<span class="exBadge '+cls+'">'+esc(s)+'</span>';
 function save(patch){
  try{D.update(patch);return true}catch(err){
   toast(err.message==='changed'?L('另一页面改动了档案，请重新核对。','Another tab made changes. Review again.'):L('运动数据未能保存，请先导出已有档案。','Could not save. Export existing entries first.'));
   return false;
  }
 }
 let tab='practice',kind='all',take=10,showRows=16,run=null,spot='',rawDay='',month='',filters={limit:0,part:0,gear:0},currentView=0,offerKey='';
 let mirrored=false,autoFlow=true,customDraft=[],customGap=15,tones=false;
 const gaps=[5,10,15,20,30,45,60];
 const routineKey='ftc.v1.exercise.draft.1';
 try{
  const a=JSON.parse(localStorage.getItem(routineKey));
  if(a&&Array.isArray(a.ids)&&a.ids.length>0&&a.ids.length<=6&&gaps.includes(a.gap)&&
     a.ids.every(pair=>Array.isArray(pair)&&pair.length===2&&moves.has(pair[0])&&[1,2,3].includes(pair[1]))&&
     new Set(a.ids.map(x=>x[0])).size===a.ids.length){
    customDraft=a.ids.map(([id,n])=>({id,n,v:1,seconds:move(id).seconds}));
    customGap=a.gap;
  }
 }catch{}
 try{tones=localStorage.getItem('ftc.v1.exercise.tones')==='on'}catch{}
 try{mirrored=localStorage.getItem('ftc.v1.exercise.mirror')==='on'}catch{}
 try{autoFlow=localStorage.getItem('ftc.v1.exercise.autoflow')!=='off'}catch{}
 let markHours=false;
 try{markHours=localStorage.getItem('ftc.v1.exercise.hours')==='on'}catch{}
 let keepScreen=false,screenSequence=0;
 try{keepScreen=localStorage.getItem('ftc.v1.exercise.screen')==='on'}catch{}
 const screenSupported=()=>nativeHost()?platform().activityScreen===true:typeof navigator.wakeLock?.request==='function';
 const screenChoice=(id)=>screenSupported()?tick(id,L('跟练播放时保持屏幕常亮','Keep screen on during playback'),keepScreen):'';
 function screenState(r,enabled){
  if(run!==r||r.paused||!r.ticket)return;
  const label=$('exDisplay');
  if(label)label.textContent=enabled?L('本次跟练常亮','Screen stays on'):L('常亮不可用，按系统设置休眠','Screen follows system timeout');
 }
 function releaseScreen(r){
  const ticket=r.ticket;
  r.ticket=0;clearTimeout(r.noReply);
  if(!ticket)return;
  const label=$('exDisplay');if(label)label.textContent='';
  if(r.nativeScreen)native('activityScreen',{active:false,id:ticket});
  if(r.lock){r.lock.release().catch(()=>{});r.lock=null}
 }
 function receiveScreen(msg){
  const r=run;if(!r||!r.ticket||r.ticket!==msg.id)return;
  clearTimeout(r.noReply);
  r.renew=msg.active===true?performance.now()+5000:Infinity;
  screenState(r,msg.active===true);
 }
 function renewScreen(r){
  r.renew=Infinity;
  r.noReply=setTimeout(()=>screenState(r,false),3000);
  native('activityScreen',{active:true,id:r.ticket});
 }
 async function startScreen(r){
  if(!r.stay||r.paused||document.hidden||run!==r)return;
  const ticket=r.ticket=++screenSequence;
  r.nativeScreen=nativeHost();
  if(r.nativeScreen)return renewScreen(r);
  try{
   const lock=await navigator.wakeLock.request('screen');
   if(run!==r||r.ticket!==ticket||document.hidden||r.paused){await lock.release();return}
   r.lock=lock;screenState(r,!lock.released);
   lock.addEventListener('release',()=>{if(r.ticket===ticket)screenState(r,false)},{once:true});
  }catch{if(r.ticket===ticket)screenState(r,false)}
 }
 const dayOf=r=>date(r).slice(0,10);
 const sectionTitle=p=>stepName(p)+(p.steps.length>1?L(' 等 '+p.steps.length+' 项',' + '+(p.steps.length-1)+' more'):'');
 const minutes=x=>x+L(' 分',' min');
 const kitIndex=['all','free','chair','band','loop','ring','wall','mat'];
 const partIndex=['all','body','arms','legs','back','hands'];
 // Stable gear keys are generated from the shared catalog. Unknown setups require a manual check.
 function sameSetup(a,b){
  const posture=R.tracks[a]?.post,gearKey=move(a)?.gearKey;
  return !!posture&&!!gearKey&&posture===R.tracks[b]?.post&&gearKey===move(b)?.gearKey;
 }
 function includesMove(x,part,tool){
  const id=x.id;
  const parts=({body:/^(baduanjin|standing-pole|tai-chi|stand-(gentle|quick|step-touch)|floor-|wall-pushup|seated-rhythm)/,
    arms:/(arm-|shoulder|curl|raise|band-open|band-rotation|triceps|scapula|press|chest|pull|pushup|seated-open|side-reach)/,
    legs:/(heel|knee|tap|step|march|hip|band-seated$|rhythm|squat)/,
    back:/(turn|shoulder|scapula|side-bend|side-reach|seated-open|band-open|rotation|chest|pull)/,
    hands:/(wrist|hand|forearm|ring-|palm)/})[partIndex[part]];
  const kit=kitIndex[tool];
  if(parts&&!parts.test(id))return false;
  return !tool||(x.gearKey||'').split(' ').includes(kit);
 }
 const caps=[Infinity,60,180,300,600];
 const partNames=()=>L(['全身','肩臂','下肢','肩背与躯干','手腕与手掌'],['Whole body','Arms','Lower body','Back & torso','Hands & wrists']);
 const kitNames=()=>L(['徒手无支撑','稳固座椅','长弹力带','环带','握力圈','实墙','地垫'],['No equipment','Seat','Long band','Loop band','Grip ring','Wall','Mat']);
 const filtered=()=>Array.from(moves.values()).filter(x=>(kind==='all'||(kind==='band'?x.id.startsWith('band-'):x.kind===kind))&&
    R.total(quick(x.id))<=caps[filters.limit]&&includesMove(x,filters.part,filters.gear));
 const filterLabel=()=>[filters.limit?minutes(caps[filters.limit]/60):'',partNames()[filters.part-1],kitNames()[filters.gear-1]].filter(Boolean);
 function selectFilters(){
  modal(L('筛选动作','Filter moves'),
   fieldSelect(L('可用时间（包含准备与收尾）','Time including setup and finish'),'exLimit',[L('不限','Any'),...caps.slice(1).map(s=>minutes(s/60))],filters.limit)+
   fieldSelect(L('主要活动部位','Body area'),'exPart',[L('全部部位','All areas'),...partNames()],filters.part)+
   fieldSelect(L('按器材或支撑查找','Equipment or support'),'exTools',[L('不限','Any'),...kitNames()],filters.gear)+
   '<p class="dim">'+L('有些练习同时需要多项支撑，开练前请核对完整清单。','Some moves need more than one support. Check the complete setup before starting.')+'</p>'+
   B(L('应用筛选','Apply filters'),()=>{filters={limit:+$('exLimit').value,part:+$('exPart').value,gear:+$('exTools').value};take=10;closeSheet();render()},'primary wide gap')+
   B(L('全部重设','Clear filters'),()=>{closeSheet();resetFilters()},'plain wide gap'),null,'coach');
 }
 function resetFilters(){filters={limit:0,part:0,gear:0};kind='all';take=10;render()}
 function offer(){
  const e=engine(),current=e.s.timer,rest=current?.kind==='rest',remaining=room();
  const p=R.recommend(h().plans,h().rows,e.day(),remaining,rest);
  const q=quick('stand-shoulder-rolls'),short=quick('stand-scapula');
  const best=p||(R.total(q)*1000<=remaining?q:R.total(short)*1000<=remaining?short:null);
  return {best,rest,waiting:!!current&&!rest,signature:e.day()+'|'+(best?.id||best?.steps[0].id||'')+'|'+(current?.status||'')};
 }
 function updateOffer(){
  if(wp()!=='exercise'||tab!=='practice'||run||$('sheet').open)return;
  const next=offer().signature;if(next===offerKey)return;
  if(document.activeElement?.closest('.exHero,.exOff')&&document.activeElement.matches(':focus-visible'))return;
  render();
 }
 function home(){
  const me=h(),list=me.plans.slice().sort((a,b)=>a.day.localeCompare(b.day));
  const tabs=[['practice',L('轻课','Move')],['plans',L('训练单','Plans')+(list.length?' · '+list.length:'')],['history',L('运动档案','Journal')]];
  let s=header(L('林间跟练 · 实验','Movement'),B(L('导入','Import'),pick,'exPick')+B(L('偏好','Options'),settings,'exPick'));
  s+='<div class="exNav">'+tabs.map(([key,label])=>B(label,()=>page(key),'','',tab===key)).join('')+'</div>';
  if(D.damaged)s+='<p class="call">'+L('运动存储不可用，原有档案未被覆盖。','Exercise storage unavailable. Existing data was preserved.')+'</p>';
  if(tab==='history')return s+history();
  if(tab==='plans')return s+plans(list);
  const {best,waiting,signature}=offer();offerKey=signature;
  if(best){
   spot=best.steps[0].id;
   s+='<section class="exHero">'+canvas('exScenery')+'<span class="exTag">'+esc(best.id?L('来自电脑','From desktop'):L('今日轻课','Today’s pause'))+'</span>'+
    '<div class="exCaption"><div><strong>'+esc(sectionTitle(best))+'</strong><small>'+L('共 ','Total ')+total(best)+'  ·  '+R.sets(best.steps)+L(' 组',' sets')+'  ·  '+esc(gear(best))+'</small></div>'+
    B(L('预览','Preview'),()=>previewCourse(best),'primary exPreview')+'</div></section>';
  }else{
   spot='';
   const resting=engine().s.timer?.kind==='rest'&&engine().s.timer?.status==='running';
   s+='<section class="exOff"><strong>'+(waiting?L('先把手上这件事做完','Focus first'):resting?L('留点时间，只休息','A quiet break'):L('休息计时已暂停','Break paused'))+'</strong><small>'+
    (resting?L('余时放不下完整短练，保留休息时间。','No complete session fits the remaining break.'):L('此刻可以查看动作，暂不开始。','You can browse now and start later.'))+
    '</small>'+B(resting?L('只休息','Just rest'):L('回到计时','Back to timer'),()=>openPage('today'),'wide gap')+'</section>';
  }
  const pool=filtered(),tags=filterLabel();
  s+='<div class="bar exHeading"><b>'+L('动作库','Movement library')+' <small>'+pool.length+' / '+moves.size+'</small></b>'+
   '<div class="row exHeadTools">'+B(L('自建多动作课','Build routine'),openBuilder,'exFilter')+
   B(icon('timer',16)+L('筛选','Filter'),selectFilters,'exFilter')+'</div></div>';
  s+='<div class="pills exPills">'+['all','mobility','strength','cardio','calm','band'].map(k=>B(category(k),()=>{kind=k;take=10;render()},'','',kind===k)).join('')+'</div>';
  if(tags.length)s+=B(esc(tags.join(' · '))+'  ×',resetFilters,'plain exClear');
  if(!pool.length)s+='<p class="call">'+L('暂无符合条件的动作，换个时长或部位试试。','No match. Try a different duration or area.')+'</p>'+B(L('清除筛选','Clear filters'),resetFilters,'wide');
  else s+='<div class="exList">'+pool.slice(0,take).map(x=>B('<i class="exGlyph '+x.kind+'">'+icon(x.kind==='calm'?'leaf':x.kind==='strength'?'check':x.kind==='cardio'?'play':'pine',18)+'</i><span><b>'+esc(M(x))+'</b><small>'+esc(G(x))+'</small></span><em>'+L('共 ','Total ')+total(quick(x.id))+'<small>'+L('动作 ','Move ')+clock(x.seconds*1000)+'</small></em>'+icon('next',14),()=>previewCourse(quick(x.id)),'exItem')).join('')+'</div>';
  if(pool.length>take)s+=B(L('再看 10 项','More moves'),()=>{take+=10;render()},'wide gap');
  s+=B(L('只看四张静态活动卡','Four static stretch cards'),coach,'plain wide gap');
  return s;
 }
 function paint(){if($('exScenery'))graphic('exScenery',spot,R.tracks[spot].raw*.35,h().scene)}
 function openBuilder(){
  if(!customDraft.length)customDraft=[{id:'stand-shoulder-rolls',n:1,v:1,seconds:move('stand-shoulder-rolls').seconds}];
  let gapSec=customGap;
  let storageOK=true;
  const draw=()=>{
   customGap=gapSec;
   try{localStorage.setItem(routineKey,JSON.stringify({ids:customDraft.map(x=>[x.id,x.n]),gap:gapSec}))}
   catch{storageOK=false}
   const draftPlan={steps:customDraft.map(x=>({...x})),rest:gapSec};
   const listHtml=customDraft.map((s,i)=>'<div class="exBuildRow"><span><b>'+(i+1)+'. '+esc(M(move(s.id)))+'</b><small>'+s.n+L(' 组 · ',' sets · ')+s.seconds+'s · '+esc(G(move(s.id)))+'</small></span>'+
    '<div class="row">'+B('-',()=>{if(s.n>1){s.n--;draw()}},'plain')+B('+',()=>{if(s.n<3){s.n++;draw()}},'plain')+
    B('×',()=>{if(customDraft.length>1){customDraft.splice(i,1);draw()}},'plain danger')+'</div></div>').join('');
   const candidates=Array.from(moves.values()).filter(m=>!customDraft.some(s=>s.id===m.id));
   const addHtml=customDraft.length<6&&candidates.length?
    '<div class="exBuildAdd">'+select('exAddMove',candidates.map(m=>M(m)+' ('+m.seconds+'s)'),0)+
    B(L('＋ 加入动作','＋ Add'),()=>{
     const picked=candidates[+$('exAddMove').value];
     if(picked&&customDraft.length<6){customDraft.push({id:picked.id,n:1,v:1,seconds:picked.seconds});draw()}
    },'primary')+'</div>':'';
   const restChoices=gaps;
   modal(L('自建多动作课程','Build a routine'),
    '<p class="dim">'+L('最多组合 6 个动作，每项 1–3 组。不需从电脑导出即可在手机连续跟练。','Combine up to 6 moves (1–3 sets each) directly on your phone.')+'</p>'+
    '<small>'+(storageOK?L('下次打开将接着编辑本机这份草稿。','This draft stays on this device.'):L('无法保存草稿，本次仍可练习。','Draft storage unavailable. You can still practise.'))+'</small>'+
    listHtml+addHtml+
    fieldSelect(L('同动作组间休息','Rest between sets'),'exBuildGap',restChoices.map(v=>v+'s'),restChoices.indexOf(gapSec))+
    '<p class="exGear">'+L('预计总时长 · ','Estimated total · ')+'<b>'+total(draftPlan)+'</b></p>'+
    B(L('核对并开始课程','Review & start'),()=>{
     const finalPlan={steps:customDraft.map(x=>({...x})),rest:restChoices[+$('exBuildGap').value]||15};
     previewCourse(finalPlan);
    },'primary wide gap')+
    B(L('清空重选','Reset'),()=>{gapSec=15;customDraft=[{id:'stand-shoulder-rolls',n:1,v:1,seconds:move('stand-shoulder-rolls').seconds}];draw()},'plain wide'),null,'coach');
   $('exBuildGap').onchange=()=>{gapSec=restChoices[+$('exBuildGap').value]||15;draw()};
  };
  draw();
 }
 function settings(){
  const d=h();
  modal(L('跟练偏好','Movement options'),
   '<p class="dim">'+L('背景只使用离线画布。素色关闭环境绘制，减少动态可在「我的」开启。','Offline scenery. Plain turns off the backdrop. Choose Reduce motion under Settings.')+'</p>'+
   fieldSelect(L('练习背景','Setting'),'exStyle',scenes(),d.scene)+
   tick('exVoice',L('跟练时播报本机口令','Local spoken cues'),d.voice)+
   '<small>'+L('仅使用可用的本机离线声音。没有对应声音时只显示字幕。','Uses an offline voice when available, otherwise captions only.')+'</small>'+
   tick('exTonesPref',L('准备倒数与收尾提示音','Countdown and finish tones'),tones)+
   tick('exMirrorPref',L('镜像显示示范动作','Mirror demonstration'),mirrored)+
   tick('exAutoFlowPref',L('同器材同姿势换项自动连播（不强制暂停）','Auto-continue transitions with same posture & gear'),autoFlow)+
   screenChoice('exStay')+
   '<small>'+(screenSupported()?L('常亮会增加耗电。暂停、结束或切到后台时释放，课前可为本次单独调整。','Uses more power. Released on pause, exit or background. Change it per session before you begin.'):L('当前设备暂不支持跟练常亮。','Keeping the screen awake is unavailable on this device.'))+'</small>'+
   tick('exAuto',L('自动保留播放进度，供我事后核对','Save playback status for later review'),d.auto)+
   '<p class="dim">'+L('默认关闭。仅存在本机应用或浏览器存储，不进入常规备份、云同步或电脑端报告。确认练过后才计入活动天数。','Off by default. Stored in this app or browser only. Excluded from ordinary backups, cloud and desktop reports. Only confirmed practice counts.')+'</p>'+
   tick('exHours',L('工作月历标记练习开始小时','Mark exercise start hours in the work calendar'),markHours)+
   B(L('保存偏好','Save settings'),()=>{if(storePrefs()){closeSheet();render()}},'primary wide gap')+
   B(L('重新查看试用说明','Review lab notice'),()=>{if(save({accepted:false}))notice()},'plain wide'),
   null,'coach');
 }
 function storePrefs(){
  if(!save({auto:$('exAuto').checked,scene:+$('exStyle').value,voice:$('exVoice').checked}))return false;
  markHours=$('exHours').checked;
  tones=!!$('exTonesPref')?.checked;
  try{localStorage.setItem('ftc.v1.exercise.tones',tones?'on':'off')}catch{toast(L('提示音偏好仅本次有效。','This tone preference applies only now.'))}
  if($('exMirrorPref')){mirrored=$('exMirrorPref').checked;try{localStorage.setItem('ftc.v1.exercise.mirror',mirrored?'on':'off')}catch{}}
  if($('exAutoFlowPref')){autoFlow=$('exAutoFlowPref').checked;try{localStorage.setItem('ftc.v1.exercise.autoflow',autoFlow?'on':'off')}catch{}}
  if($('exStay')){
   keepScreen=$('exStay').checked;
   try{localStorage.setItem('ftc.v1.exercise.screen',keepScreen?'on':'off')}catch{toast(L('常亮偏好仅这次有效。','This screen preference applies only now.'))}
  }
  try{localStorage.setItem('ftc.v1.exercise.hours',markHours?'on':'off')}catch{toast(L('时段标记仅这次有效。','Hour marks apply only this time.'))}
  return true;
 }
 function plans(list){
  let s='<section class="pane"><h3>'+L('从电脑带一节课','Bring a workout')+'</h3><p class="dim gap">'+L('用文件接收训练单或电脑只读摘要。按手机当地日期推荐，过期安排单独保留。','Import a plan or read-only summary. Expired plans stay separate. Dates follow this device.')+'</p>'+B(L('选择训练单或档案摘要','Choose plan or summary'),pick,'wide primary gap')+'</section>';
  const today=engine().day(),rest=engine().s.timer?.kind==='rest';
  let past=false;
  for(const p of list.slice().sort((a,b)=>R.rank(a,today,rest)-R.rank(b,today,rest)||a.day.localeCompare(b.day))){
   const stamp=R.attemptKey(p),attempts=h().rows.filter(r=>r.planId===p.id&&R.attemptKey(r)===stamp);
   const row=attempts.find(r=>r.outcome==='done')||attempts.find(practiced)||attempts[0];
   const state=R.planState(p,today);
   if(state==='past'&&!past){past=true;s+=group(L('过期安排','Expired plans'),L('不再主动推荐','No longer suggested'))}
   const hint=state==='past'?L('已过期','Expired'):state==='future'?L('稍后','Upcoming'):L('可预览','Ready');
   s+='<section class="pane exPlan" data-plan-day="'+p.day+'"><div class="bar"><strong>'+esc(p.day)+' · '+when(p)+'</strong>'+badge(row?status(row):hint)+'</div><p>'+esc(full(p))+'</p><small>'+total(p)+' · '+esc(gear(p))+'</small>'+
    '<small>'+L('来自电脑 · ','From desktop · ')+'#'+p.id.slice(0,6)+(p.rev?' · '+L('版本 ','Rev ')+p.rev:'')+(attempts.length?' · '+attempts.length+L(' 次尝试',' attempts'):'')+'</small><div class="row gap exPlanActions">'+
    B(L('移出手机','Remove'),()=>ask(L('只移除这份训练单，运动记录保留。','Remove this plan only? Your exercise journal is kept.'),()=>{if(save({plans:h().plans.filter(x=>x.id!==p.id)}))page('plans')}),'plain')+
    (row?B(L('查看记录','Open entry'),()=>review(row)):'')+
    B(state==='past'?L('独立再练','Repeat solo'):row?L('再练一次','Try again'):L('核对跟练','Review'),()=>{
     if(R.planState(p,engine().day())==='past'||row?.outcome==='done')previewCourse({steps:p.steps,rest:p.rest});
     else previewCourse(p);
    },'primary')+'</div>'+
    (state==='past'?'<small>'+L('可按原动作独立练习，改期请从电脑重新导出。','Repeat independently or export a revised date on your desktop.')+'</small>':'')+'</section>';
  }
  return s;
 }
 function preview(doc){
  if(run){pause();toast(L('请先结束当前跟练。','Finish the current workout first.'));return}
  if(doc.kind==='forestime.exercise.backup')return restorePreview(doc,false);
  if(doc.days){
   const days=doc.days.slice().sort((a,b)=>b.day.localeCompare(a.day));
   let merged;const old=h().desktop;
   try{merged=R.replaceDays(h().desktop,doc)}
   catch{return toast(L('合并后超过 366 天。请先核对旧摘要，手动移除后再导入。','This would exceed 366 days. Review and remove old totals first.'))}
   const scope=doc.v===2?
    doc.from+' – '+doc.through+' · '+L('仅替换这段日期，其他日期保留。','Only this range will be replaced.')+
     (!days.length?L('这份摘要为空，将清除该范围的旧汇总。','The empty summary clears this interval.'):''):
     L('旧版文件将替换全部电脑摘要。','The legacy file replaces all desktop totals.');
   modal(L('电脑运动摘要','Desktop summary'),'<p class="call">'+esc(scope)+' '+L('只读，不并入本机次数，不再回传。','Read only. Kept apart from phone totals and exports.')+'</p>'+
    summary(days)+B(L('保存只读摘要','Save read-only summary'),()=>{if(old!==h().desktop)return preview(doc);if(save({desktop:merged}))page('history')},'primary wide gap'),null,'coach');
   return;
  }
  const items=doc.plans.map((p,i)=>{
   const prior=h().plans.find(x=>x.id===p.id),state=R.compare(prior,p),blocked=['old','same','invalid'].includes(state);
   const tag={same:L('已导入','Already here'),newer:L('新版本','New revision'),old:L('低版本，保留手机安排','Older version · skipped'),
    invalid:L('标识与内容不符，已跳过','Content mismatch · skipped'),compare:L('内容变化，请核对','Check changes')}[state];
   const info=(x)=>esc(full(x))+' · '+total(x)+' · '+esc(gear(x))+(x.rev?' · v'+x.rev:'');
   const label=p.day+' · '+when(p)+' · #'+p.id.slice(0,6);
   return '<section class="pocketBox">'+(blocked?'<b>'+label+'</b>':tick('exp'+i,label))+
    (tag?badge(tag):'')+(prior&&!blocked?'<small>'+L('手机现有　','On phone · ')+prior.day+' · '+info(prior)+'</small>':'')+
    '<p>'+(prior&&!blocked?L('导入后　','After · '):'')+info(p)+'</p>'+
    (state==='compare'&&p.rev&&p.rev===prior.rev?'<small>'+L('版本号相同，单组速度或时长可能不同。只选择需要的版本。','Same revision, possibly different timing. Select only if wanted.')+'</small>':'')+'</section>';
  });
  const old=h().plans;
  modal(L('预览训练单','Preview workout plan'),'<p class="dim">'+L('勾选后才写入。原练习记录保留，不影响工作清单和计时。','Only selected workouts are saved. Your records and timer stay unchanged.')+'</p>'+items.join('')+
   B(L('导入所选训练','Import selected'),()=>{
    if(old!==h().plans)return preview(doc);
    const chosen=doc.plans.filter((_,i)=>$('exp'+i)?.checked);
    if(!chosen.length)return toast(L('请先选择新安排。','Select a new plan first.'));
    try{if(save({plans:R.merge(h().plans,chosen,true)}))page('plans')}catch{toast(L('请核对版本与训练单容量。','Check the versions and plan limit.'))}
   },'primary wide gap'),null,'coach');
 }
 function backupSettings(){
  const x=h();
  modal(L('运动档案保管','Exercise backups'),
   '<p class="call">'+L('运动档案独立保存在本机，没有额外加密。导出文件仅含手机训练单、练习和电脑只读摘要，不含账户或工作内容。文件为明文，请私下保管。','Exercise records are stored locally without additional encryption. The plain file contains plans, movement results and desktop totals only. Keep it private.')+'</p>'+
   '<p>'+L('当前手机　','On device · ')+counts(x)+'</p>'+
   (!D.damaged?B(L('导出运动备份','Export exercise backup'),()=>saveFile('Forestime-Community-exercise-'+engine().day()+'.json',new Blob([R.backup(h())],{type:'application/json'})),'wide primary gap'):'')+
   B(L('选择运动备份','Choose exercise backup'),pick,'wide gap')+
   (D.canUndo?B(L('预览上次替换前的档案','Before last restore'),()=>{try{restorePreview(D.rollback(),true)}catch{toast(L('回退点不可读，当前档案保留。','Recovery copy unavailable. Current data retained.'))}},'wide gap')+
     B(L('仅清除回退点','Clear recovery copy only'),()=>ask(L('清除上一次恢复前的副本？当前档案不变。','Remove the previous recovery copy? Current entries stay.'),()=>{D.dropRollback();backupSettings()}),'plain wide danger gap'):'')+
   '<p class="dim gap">'+L('电脑的文件互通与手机备份分开。卸载应用或清空网页数据前，请把需要的备份另存到安全位置。','This backup is separate from desktop files. Keep a copy elsewhere before uninstalling or clearing data.')+'</p>',null,'coach');
 }
 const counts=x=>x.plans.length+L(' 场训练 · ',' plans · ')+x.rows.length+L(' 条练习 · ',' entries · ')+x.desktop.length+L(' 日只读摘要',' summary days');
 function restorePreview(doc,rollback){
  const old=h();
  modal(L('恢复运动档案','Restore exercise data'),
   '<p class="call">'+L('替换本机运动档案。只保留一份替换前副本，不改变已有权限、跟练偏好、工作记录或计时。','Replace the exercise archive with one recovery point. Settings, permissions, work and timers stay unchanged.')+'</p>'+
   '<section class="pocketBox"><b>'+L('当前','Currently')+'</b><p>'+counts(old)+'</p><b>'+L('替换为','Replace with')+'</b><p>'+counts(doc)+'</p></section>'+
   tick('exReplace',L('我已核对数量，同意替换运动档案','I checked the totals and agree to replace exercise data'))+
   B(rollback?L('恢复上个版本','Restore previous'):L('确认恢复运动档案','Restore exercise archive'),()=>{
    if(!$('exReplace').checked)return toast(L('请先核对并勾选。','Review and check the box first.'));
    if(h()!==old)return toast(L('档案已更新，请重新预览。','Archive changed. Preview again.'));
    try{D.restore(doc);month=rawDay='';showRows=16;page('history');toast(L('已恢复运动档案。','Exercise data restored.'))}
    catch{toast(L('未能写入，原档案保留。请检查本机空间。','Save failed. Original retained. Check storage.'))}
   },'wide primary gap')+B(L('取消','Cancel'),closeSheet,'plain wide gap'),null,'coach');
 }
 function summary(days){
  return group(L('电脑 · 只读','Desktop · read only'),days.length+L(' 天',' days'))+'<div class="exList exSummary">'+days.map(d=>'<div class="exDay"><b>'+d.day+'</b><span>'+d.done+L(' 完成',' done')+' · '+d.partial+L(' 部分',' partial')+'</span><small>'+(d.timed?d.minutes+L(' 分钟',' min'):'—')+'</small></div>').join('')+'</div>';
 }
 function remember(scene){
  return scene?'<i class="exMark m'+[0,1,2,0][scene]+'" role="img" aria-label="'+L(['','叶签','涟漪','小石'],['','Leaf','Ripple','Stone'])[scene]+'"></i>':'';
 }
 function browseDay(day){month=day.slice(0,7);rawDay=day;showRows=16;page('history')}
 function activityAt(day){
  if(!markHours)return [];
  return h().rows.filter(x=>practiced(x)&&dayOf(x)===day).map(x=>+date(x).slice(11,13));
 }
 function calendar(){
  const now=engine().day();
  month ||=rawDay?.slice(0,7)||now.slice(0,7);
  const origin=Date.parse(month+'-01'),first=(new Date(origin).getUTCDay()+6)%7,
    end=new Date(origin+32*86400000),n=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth(),0)).getUTCDate();
  function adjust(by){
   const d=new Date(origin);d.setUTCMonth(d.getUTCMonth()+by);
   if(d.getUTCFullYear()<1970||d.getUTCFullYear()>9999)return;
   rawDay='';month=d.toISOString().slice(0,7);showRows=16;render();
  }
  const groups=new Map();
  h().rows.forEach(x=>{
   const day=dayOf(x);if(!day.startsWith(month))return;
   if(!groups.has(day))groups.set(day,[]);
   groups.get(day).push(x);
  });
  let html='<section class="pane exDates"><div class="bar">'+B(icon('prev'),()=>adjust(-1),'plain',L('上月','Previous month'))+
   '<b>'+esc(month.replace('-','.'))+'</b>'+B(L('今天','Today'),()=>browseDay(now),'plain')+
   B(icon('next'),()=>adjust(1),'plain',L('下月','Next month'))+'</div>';
  html+='<div class="exDays">'+L(['一','二','三','四','五','六','日'],['M','T','W','T','F','S','S']).map(x=>'<small>'+x+'</small>').join('')+'<i></i>'.repeat(first);
  let marked=0;
  for(let i=1;i<=n;i++){
   const d=month+'-'+String(i).padStart(2,'0'),activity=groups.get(d)||[],total=activity.filter(practiced).length;
   const hasPlan=h().plans.some(p=>p.day===d);
   if(total)marked++;
   const info=d+' '+(total?total+L(' 次练习',' confirmed'):activity.length?L('有记录','Has entries'):hasPlan?L('有安排','Scheduled'):L('无练习','No practice'));
   html+=B('<span>'+i+'</span>'+(total?remember(h().scene):activity.length?'<i class="exDot"></i>':hasPlan?'<i class="exDash"></i>':''),
     ()=>{rawDay=d===rawDay?'':d;showRows=16;render()},(total?'done ':'')+(d===now?'today':''),info,d===rawDay);
  }
  return html+'</div><small class="exLegend">'+L('本月确认 ','Confirmed days · ')+marked+L(' 天　· 仅有记录　– 安排','　· Entry only　– Plan')+'</small></section>';
 }
 function history(){
  const rows=h().rows.slice().sort((a,b)=>b.started-a.started),active=rows.filter(practiced),timed=active.filter(r=>r.minutes!=null);
  const tiles=[[new Set(active.map(dayOf)).size,L('活动日','Days')],[active.length,L('已确认','Practised')],[timed.length?timed.reduce((n,r)=>n+r.minutes,0):'—',L('自报分','Minutes')]];
  let s='<div class="exStats">'+tiles.map(([n,t])=>'<div><strong>'+n+'</strong><small>'+t+'</small></div>').join('')+'</div>';
  s+='<small>'+L('本机累计 · 按开始地日期统计。仅确认练过才计次，播放时间单独记录。','Phone totals by local start date. Only confirmed practice counts. Playback is separate.')+'</small>';
  if(rows.length)s+=B(L('选择记录回传电脑','Select entries to return'),exportList,'wide primary gap');
  if(rows.length||h().plans.length||rawDay)s+=calendar();
  const shown=rawDay?rows.filter(x=>dayOf(x)===rawDay):rows;
  s+='<div class="bar exHeading"><b>'+esc(rawDay||L('手机练习','On this phone'))+' · '+shown.length+'</b>'+
   (rawDay?B(L('全部日期','All dates'),()=>{rawDay='';showRows=16;render()},'plain'):'')+'</div>';
  if(!shown.length)s+='<p class="call">'+(rawDay?L('当天没有手机练习记录。','No phone entries this day.'):L('练习结束时选择实际结果并保存，或在偏好里开启自动保留。','Save your result after a routine or enable playback history in Options.'))+'</p>';
  if(rawDay&&h().plans.some(x=>x.day===rawDay))s+=B(L('查看这天的训练安排','View this day’s plans'),()=>{page('plans');document.querySelector('[data-plan-day="'+rawDay+'"]')?.scrollIntoView({block:'start'})},'wide gap');
  for(const r of shown.slice(0,showRows)){
   const source=r.planId?L('电脑安排','From desktop'):L('自主练习','Solo');
   s+=B('<span><b>'+esc(sectionTitle(r))+'</b><small>'+date(r)+' · '+(r.minutes==null?L('未填时长','No time logged'):r.minutes+L(' 分钟',' min'))+
     '</small><small>'+source+' · '+R.sets(r.steps)+L(' 组',' sets')+(r.planId?' · #'+r.planId.slice(0,6):'')+'</small></span>'+
     badge(status(r),practiced(r)?'ok':''),()=>review(r),'exItem exLog');
  }
  if(shown.length>showRows)s+=B(L('更多记录','Older entries'),()=>{showRows+=16;render()},'wide gap');
  if(h().desktop.length)s+=summary(h().desktop)+B(L('移除电脑摘要','Clear desktop summary'),()=>ask(L('移除手机上的只读摘要？','Clear this read-only summary?'),()=>{if(save({desktop:[]}))page('history')}),'danger plain wide');
  return s+B(L('导入电脑运动摘要','Import desktop summary'),pick,'wide gap')+B(L('运动备份与恢复','Exercise backups'),backupSettings,'wide gap');
 }
 function exportList(){
  const rows=h().rows;
  modal(L('核对并回传','Return to desktop'),'<p class="call">'+L('只导出勾选的运动记录，最多 128 条。包含关联编号、开始结束时间与时区、内置动作与组数、播放时长和本人核对结果。明文文件请妥善保管。','Select up to 128 entries. This readable file contains IDs, timestamps, time zone, move IDs, sets, playback and your report. Keep it private.')+'</p>'+
   rows.map((r,i)=>tick('exOut'+i,date(r)+' · '+stepName(r)+' · '+status(r))).join('')+
   B(L('预览回传内容','Preview file'),()=>{
    const selected=rows.filter((_,i)=>$('exOut'+i)?.checked);
    if(!selected.length||selected.length>128)return toast(L('请选择 1 至 128 条。','Choose 1–128 entries.'));
    const text=R.feedback(selected);
    modal(L('回传预览','File preview'),'<p class="call">'+selected.length+L(' 条 · 传到电脑后再次预览并确认。重复回传不增加次数。',' entries · Confirm again on desktop. Repeated imports do not add sessions.')+'</p>'+
     selected.map(r=>'<p>'+date(r)+' · '+esc(full(r))+' · '+status(r)+' · '+r.confirmed+'/'+R.sets(r.steps)+' · '+(r.minutes??'—')+L(' 分',' min')+'</p>').join('')+
     '<details class="gap"><summary>JSON</summary><pre class="exCode">'+esc(text)+'</pre></details>'+
     B(L('导出运动记录','Save file'),()=>saveFile('Forestime-Community-activity-'+engine().day()+'.json',new Blob([text],{type:'application/json'})),'primary wide gap')+
     B(L('重新选择','Reselect'),exportList,'plain wide'),null,'coach');
   },'primary wide gap'),null,'coach');
 }
 function update(row){return save({rows:[row,...h().rows.filter(x=>x.eventId!==row.eventId)].sort((a,b)=>b.started-a.started)})}
 function review(row){
  const existing=h().rows.find(x=>x.eventId===row.eventId),n=R.sets(row.steps),done=row.steps.reduce((a,x)=>a+x.played,0);
  modal(L('核对本次练习','Review practice'),
   '<div class="exPlan pocketBox"><strong>'+esc(full(row))+'</strong><small>'+date(row)+' · '+L('播放 ','Playback ')+clock(row.playedMs)+' · '+done+'/'+n+L(' 组播完',' sets played')+'</small></div>'+
   '<p class="dim">'+L('示范播完不等于练完。按实际情况选择，时长可以留空。','Playback alone does not count. Choose what you actually did. Minutes are optional.')+'</p>'+
   fieldSelect(L('实际结果','Result'),'exResult',labels(),R.outcomes.indexOf(row.outcome))+
   '<div id="exDone">'+field(L('练过的整组数','Full sets practised'),'exSets',row.confirmed,'','number','min="0" max="'+n+'" step="1"')+'</div>'+
   '<div id="exTime">'+field(L('自报练习分钟（可选）','Minutes practised (optional)'),'exMinutes',row.minutes??(row.playedMs>=30000?Math.max(1,Math.round(row.playedMs/60000)):'' ),'','number','min="1" max="1440" step="1"')+'</div>'+
   B(L('保存到运动档案','Save to journal'),()=>{
    if(h().rows.find(x=>x.eventId===row.eventId)!==existing)return toast(L('档案有更新，请重新核对。','Record changed. Reopen to compare.'));
    const result=R.outcomes[+$('exResult').value],actual=['done','partial'].includes(result);
    const record={...row,outcome:result,confirmed:result==='done'?n:actual?+$('exSets').value:0,minutes:actual&&$('exMinutes').value!==''?+$('exMinutes').value:null};
    try{R.validateEvent(record)}catch{return toast(L('请核对分钟或组数。','Check minutes or sets.'))}
    if(update(record))page('history');
   },'primary wide gap')+
   (existing?B(L('删除这条记录','Delete entry'),()=>ask(L('仅删除本机这一条。已回传的内容不会改变。','Remove this local entry? Desktop records stay unchanged.'),()=>{if(!h().rows.includes(existing))return toast(L('记录已更新，请重新核对。','Entry changed. Review again.'));if(save({rows:h().rows.filter(x=>x.eventId!==row.eventId)}))page('history')}),'danger plain wide'):
    B(L('暂不保存','Discard'),()=>page('practice'),'plain wide')),null,'coach');
  $('exResult').onchange=()=>{$('exDone').hidden=$('exResult').value!=='1';$('exTime').hidden=+$('exResult').value>1};$('exResult').onchange();
 }
 function notice(next){
  modal(L('社区实验跟练','Movement lab'),
   '<p class="call">'+L('以下是缩幅动作示意与节奏提示，未经过专业动作认证。请量力选择，不适时停止。','Experimental movement demonstrations. They are not professionally reviewed. Choose within your limits and stop if uncomfortable.')+'</p>'+
    '<p class="call">'+L('八段锦、太极和站桩动作可能不准确，不建议完全照做。请跟随专业人士和可靠教学视频学习。','Baduanjin, Tai Chi and standing poses may be inaccurate. Do not copy them exactly. Learn from qualified instructors and reliable videos.')+'</p>'+
   tick('exConsent',L('我了解这是实验示范','I understand this is an experimental demo'))+
   tick('exConsentAuto',L('自动保留播放结果（可选）','Save playback results (optional)'),h().auto)+
   B(L('继续预览','Continue'),()=>{
    if(!$('exConsent').checked)return toast(L('请先阅读并确认。','Please review and confirm.'));
    if(!D.damaged&&!save({accepted:true,auto:$('exConsentAuto').checked}))return;
    if(next)next();else closeSheet();
   },'primary wide gap'),null,'coach');
 }
 function room(){
  const e=engine(),t=e.s.timer;
  return !t?Infinity:t.kind==='rest'&&t.status==='running'?Math.max(0,e.remaining()):0;
 }
 function changeMirror(b,draw){
  mirrored=!mirrored;
  try{localStorage.setItem('ftc.v1.exercise.mirror',mirrored?'on':'off')}catch{}
  b.textContent=mirrorLabel();b.setAttribute('aria-pressed',String(mirrored));draw();
 }
 const mirrorLabel=()=>mirrored?L('镜像 · 开','Mirror · On'):L('镜像 · 关','Mirror · Off');
 function previewCourse(p,confirmed=false,selection={}){
  if(!confirmed&&!h().accepted)return notice(()=>previewCourse(p,true));
  if(p.id&&R.planState(p,engine().day())==='past'){
   toast(L('原安排已过期。请核对后按独立练习开始。','Plan expired. Review this as a solo session.'));
   return previewCourse({steps:p.steps,rest:p.rest},true);
  }
  const x=move(p.steps[0].id),need=R.total(p),available=room();
  const enough=available>=need*1000;
  const draw=()=>still?.(x.id,x.seconds*.37,currentView,mirrored);
  const reselect=(n,seconds)=>previewCourse(quick(x.id,n,seconds),true,{
   voice:$('exSay')?.checked,tones:$('exTones')?.checked,stay:$('exStayOnce')?.checked
  });
  let body=(p.steps.some(t=>/^(baduanjin|tai-chi|standing-pole)/.test(t.id))?'<p class="call">'+L('实验示意可能不准确，请勿完全照做。请跟随专业人士和教学视频学习。','Illustration only. Movements may be inaccurate. Learn from a qualified teacher and reliable videos.')+'</p>':'')+'<div class="exPreviewArt">'+canvas('exStill')+
   B(mirrorLabel(),()=>changeMirror(document.querySelector('.exFlip'),draw),'exFlip','',mirrored)+'</div>'+viewButtons()+
   '<small class="exCompass">'+L('方向按练习者。侧视看幅度，镜像跟练看默认视角。','Sides refer to you. Use the main view to mirror the coach.')+'</small>'+
    '<div class="exHeading bar"><h3>'+esc(stepName(p))+'</h3>'+badge(total(p))+'</div>'+
    '<small>'+L('含准备 4 秒、收尾 7 秒','Includes 4s prep and 7s cool-down')+
      (p.steps.length>1?L('、换项 12 秒',', 12s between moves'):'')+
      (R.sets(p.steps)>p.steps.length?L('、组间 ',' · rests ')+p.rest+'s':'')+'</small>';
  if(p.solo){
   body+='<div class="pills exRepeats">'+[1,2,3].map(n=>B(n+L(' 组',' sets'),()=>reselect(n,p.steps[0].seconds),'','',p.steps[0].n===n)).join('')+'</div>';
   const paces=[...new Set(R.tracks[x.id].seconds)].sort((a,b)=>b-a);
   if(paces.length>1){
    const rawSec=R.tracks[x.id].raw;
    body+='<div class="pills exRepeats">'+paces.map(sec=>{
     const ratio=Math.round((rawSec/sec)*20)/20;
     const lbl=sec===x.seconds?L('原速 ','1× ')+sec+'s':ratio.toFixed(ratio%1?2:0)+'× '+sec+'s';
     return B(lbl,()=>reselect(p.steps[0].n,sec),'','',p.steps[0].seconds===sec);
    }).join('')+'</div>';
   }
  }
  body+=p.steps.map((s,i)=>'<div class="exLine"><b>'+(i+1)+' · '+esc(M(move(s.id)))+' × '+s.n+'　'+s.seconds+'s</b><small>'+esc(T(move(s.id)))+'</small></div>').join('');
  body+='<p class="exGear">'+esc(gear(p))+'</p>';
  if(p.steps.some(s=>s.id.startsWith('band-')))body+='<small>'+L('先检查弹力带，无裂口、滑脱或磨损。','Check bands for wear, tears or slipping first.')+'</small>';
  if(!enough)body+='<p class="call">'+(available===0?L('请先结束当前计时，或在休息时开始。','Finish your timer or start on a break.'):L('余时不够，可换一项短练或稍后再练。','Choose a shorter routine or return later.'))+'</p>';
  else body+=tick('exReady',L('已核对器材、支撑和活动空间','I checked the equipment, support and space'))+
   tick('exSay',L('用本机声音播报动作与口令','Use offline spoken cues'),selection.voice??h().voice)+
   tick('exTones',L('准备倒数与收尾提示音','Countdown and finish tones'),selection.tones??tones)+
   screenChoice('exStayOnce')+
   B(L('开始跟练','Start routine'),()=>{
    if(!$('exReady').checked)return toast(L('请先核对现场条件。','Check your setup first.'));
    if(p.id&&!h().plans.some(x=>x.id===p.id&&R.compare(x,p)==='same'))return toast(L('训练单有变化，请重新核对。','Plan changed. Please review again.'));
    if(room()<need*1000||p.id&&R.planState(p,engine().day())==='past')return previewCourse(p,true);
    start(p,$('exSay').checked,$('exStayOnce')?.checked===true,$('exTones').checked);
   },'primary wide exBegin');
  modal(L('课前核对','Before you start'),body,null,'coach');
  if(selection.stay!==undefined&&$('exStayOnce'))$('exStayOnce').checked=selection.stay;
  const still=graphic('exStill',x.id,x.seconds*.37);
  bindViews(draw);
 }
 function viewButtons(){
  const options=L(['默认','换角度','手部放大','脚部放大'],['Main','Angle','Hands','Feet']);
  return '<div role="group" aria-label="'+L('示范视角','Demo view')+'" class="exViews">'+options.map((t,i)=>'<button type="button" data-view="'+i+'" aria-pressed="'+(i===currentView)+'">'+t+'</button>').join('')+'</div>';
 }
 function bindViews(draw){
  const nodes=Array.from(document.querySelectorAll('.exViews button'));
  nodes.forEach((n,i)=>{n.onclick=()=>{
   currentView=i;nodes.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
   draw();
  }});
  draw();
 }
 function audioControls(r){
  if(!r||r!==run)return;
  const status=$('exVoiceState');
  if(status)status.textContent=r.wantVoice&&!r.speaker?
   L('本机没有可用的离线声音，跟随字幕练习。','No offline voice available. Follow the captions.'):'';
  for(const [cls,on,label] of [
   ['.exMute',r.wantVoice,L('口令','Voice')],['.exTone',r.tones,L('提示音','Tones')]
  ]){
   const b=document.querySelector(cls);
   if(b){
    b.textContent=label+' · '+(on?L('开','On'):L('关','Off'));
    b.setAttribute?.('aria-pressed',String(on));
   }
  }
 }
 function refreshVoices(){
  if(!run||!run.wantVoice||nativeHost())return;
  const voice=offlineVoice();
  if(!voice&&run.speaker)quiet(run);
  run.speaker=voice;audioControls(run);
 }
 try{w.speechSynthesis?.addEventListener?.('voiceschanged',refreshVoices);}catch{}
 function offlineVoice(){
  if(nativeHost())return platform().activityVoice===true?'native':null;
  const lang=english()?'en':'zh';
  try{
   return w.speechSynthesis?.getVoices?.().find(v=>v.localService===true&&
     v.lang?.toLowerCase().split(/[-_]/)[0]===lang)||null;
  }catch{return null}
 }
 // Open audio during an explicit tap. Never queue a delayed countdown on a suspended context.
 let toneCtx=null;
 function releaseTone(){
  const ctx=toneCtx;toneCtx=null;
  if(ctx)try{ctx.close().catch(()=>{})}catch{}
 }
 function enableTone(){
  try{
   const AC=w.AudioContext||w.webkitAudioContext;if(!AC)return;
   if(!toneCtx||toneCtx.state==='closed')toneCtx=new AC();
   if(toneCtx.state==='suspended')toneCtx.resume().catch(()=>{});
  }catch{}
 }
 function playTone(freq,dur=.16,peak=.045){
  if(!toneCtx||toneCtx.state!=='running'||document.hidden)return;
  try{
   const t=toneCtx.currentTime,o=toneCtx.createOscillator(),g=toneCtx.createGain();
   o.type='sine';o.frequency.setValueAtTime(freq,t);
   g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.02);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
   o.connect(g);g.connect(toneCtx.destination);o.start(t);o.stop(t+dur+.02);
  }catch{}
 }
 function quiet(r){
  if(!r?.speaking)return;
  if(r.speaker==='native')native('stopSpeak');else w.speechSynthesis?.cancel();
  r.speaking=false;
 }
 function speak(r,text){
  if(!r.wantVoice||r.paused||document.hidden||run!==r||!text)return;
  if(!nativeHost()){
   const fresh=offlineVoice();
   if(r.speaker!==fresh){
    if(!fresh&&r.speaker)quiet(r);
    r.speaker=fresh;audioControls(r);
   }
  }
  if(!r.speaker)return;
  quiet(r);
  try{
   if(r.speaker==='native')native('activityCue',{text,en:english()});
   else{
    const utterance=new SpeechSynthesisUtterance(text);utterance.voice=r.speaker;
    utterance.lang=r.speaker.lang;w.speechSynthesis.speak(utterance);
   }
   r.speaking=true;
  }catch{r.speaker=null;audioControls(r)}
 }
 function snapshot(r,outcome){
  const now=Math.min(r.entry.started+86400000,Date.now());
  return {...r.entry,ended:Math.max(r.entry.started,now),playedMs:Math.max(0,Math.min(Math.floor(r.played),now-r.entry.started)),
    steps:r.entry.steps.map(s=>({...s})),outcome};
 }
 function checkpoint(r){
  if(r.keep&&!update(snapshot(r,'interrupted')))r.keep=false;
 }
 function dismiss(){
  if(!run)return;
  const r=run;run=null;clearInterval(r.timer);releaseScreen(r);quiet(r);releaseTone();checkpoint(r);
 }
 function end(finished){
  const r=run;if(!r)return;
  run=null;clearInterval(r.timer);releaseScreen(r);quiet(r);releaseTone();
  const status=finished?(r.entry.steps.some(x=>x.skipped)?'skipped':'pending'):'interrupted';
  const row=snapshot(r,status);
  if(r.keep)update(row);
  render();review(row);
 }
 function pause(reason){
  const r=run;
  if(!r||r.paused)return;
  r.paused=true;r.last=0;releaseScreen(r);quiet(r);releaseTone();checkpoint(r);
  $('exPause').textContent=L('继续','Resume');
  $('exReason').textContent=reason||L('已暂停，手动继续','Paused · resume when ready');
  $('exSkip').disabled=true;$('exReplay').disabled=true;
 }
 function resume(){
  const r=run;
  if(!r||!r.paused||document.hidden)return;
  if(room()<=0)return end(false);
  if(room()<r.length-r.offset[r.i]-r.elapsed){
    $('exReason').textContent=L('休息余时不够，请结束并核对本次练习。','Not enough break time. End and review this session.');
    return;
  }
  r.paused=false;r.last=performance.now();r.wall=Date.now();$('exPause').textContent=L('暂停','Pause');
  if(r.tones)enableTone();
  $('exReason').textContent='';startScreen(r);refresh(r,true);
 }
 function restartSet(){
  const r=run;
  if(!r||document.hidden||r.paused||r.phases[r.i].stage!=='move')return;
  if(room()<r.length-r.offset[r.i])return toast(L('休息时间不够重看本组。','Not enough break time to replay.'));
  quiet(r);r.elapsed=0;r.cue=-1;r.last=performance.now();r.wall=Date.now();
  refresh(r,true);
 }
 function advance(r,skip){
  const phase=r.phases[r.i];
  if(phase.stage==='move'){
   r.entry.steps[phase.i][skip?'skipped':'played']++;checkpoint(r);
  }
  quiet(r);
  r.i++;r.elapsed=0;r.cue=-1;
  if(r.i===r.phases.length)return end(true);
  const next=r.phases[r.i];
  if(skip&&next.stage==='settle')return end(true);
  if(next.stage==='settle'&&r.tones)playTone(587.33,.36,.05);
  if(next.stage==='change'){
   if(!sameSetup(phase.id,next.id))pause(L('请核对器材、姿势和空间，准备好后继续。','Check your gear, posture and space. Resume when ready.'));
   else if(!autoFlow)pause(L('已暂停换项，准备好后继续。','Ready for the next move? Resume when ready.'));
  }
  refresh(r,true);
 }
 function refresh(r,initial){
  const s=r.phases[r.i],x=move(s.id),line=r.entry.steps[s.i],active=s.stage==='move';
  const pos=active?R.source(line,r.elapsed/1000):s.stage==='settle'?R.tracks[s.id].raw:0;
  const seq=R.tracks[s.id].seq;
  let cue=-1;
  if(active)for(let i=0;i<seq.length&&seq[i][0]<=pos;i++)cue=i;
  const changed=cue!==r.cue;
  if(initial||changed){
   $('exTitle').textContent=M(x);
   const phase=({prepare:L('准备','Ready'),move:L('跟练','Move'),change:L('换项','Switch'),rest:L('组间休息','Rest'),settle:L('收尾','Finish')})[s.stage];
   $('exStage').textContent=phase+'  ·  '+L('第 '+(s.i+1)+'/'+r.entry.steps.length+' 项','Move '+(s.i+1)+'/'+r.entry.steps.length)+'  ·  '+L('第 '+s.n+'/'+line.n+' 组','Set '+s.n+'/'+line.n);
   const gapStage=s.stage==='rest'||s.stage==='change';
   $('exSkip').textContent=gapStage?L('立即继续','Continue now'):L('跳过本组','Skip set');
   $('exSkip').disabled=(!active&&!gapStage)||r.paused;
   $('exReplay').disabled=!active||r.paused;
   $('exReplay').hidden=!active;
   const text=cue>=0?seq[cue][english()?3:2]:({prepare:T(x),change:L('下一项：','Next: ')+M(x)+' · '+G(x),rest:L('放松一下，准备下一组。','Take a moment before the next set.'),settle:L('慢慢收势，放好器材。','Finish gently and put equipment away.')})[s.stage]||T(x);
   $('exCue').textContent=text;
   $('exHint').textContent=cue>=0&&seq[cue][1]==='count'?T(x):G(x);
   if(active&&changed&&cue>=0&&pos-seq[cue][0]<.7)speak(r,text);
   if(!active&&['change','prepare'].includes(s.stage)&&initial&&!r.named.has(r.i)){
    if(!r.paused){speak(r,M(x));r.named.add(r.i)}
   }
   r.cue=cue;
  }
  const seconds=Math.ceil((s.sec*1000-r.elapsed)/1000);
  if(initial||r.digits!==seconds){
   r.digits=seconds;$('exClock').textContent=clock(seconds*1000);
   const tickKey=r.i+'-'+seconds;
   if(!r.paused&&r.tones&&r.lastTone!==tickKey&&seconds>0&&seconds<=3&&['rest','change','prepare'].includes(s.stage)){
    r.lastTone=tickKey;
    playTone(seconds===1?523.25:seconds===2?440:392,.14,.04);
   }
  }
  const done=r.offset[r.i]+r.elapsed;
  $('exFill').style.width=(100*done/r.length)+'%';
  if(r.draw&&(initial||(!r.soft&&active)||(r.soft&&changed))){
   try{r.draw(s.id,r.soft&&active?Math.min(R.tracks[s.id].raw,(seq[cue]?.[0]||0)+1):pos,currentView,mirrored)}
   catch{r.draw=null;$('exMotion').hidden=true}
  }
 }
 function pulse(){
  const r=run;if(!r||r.paused)return;
  if(document.hidden||!$('exClock'))return pause();
  const mono=performance.now(),wall=Date.now(),delta=mono-r.last;
  if(room()<=0)return dismiss();
  if(delta>1400||delta<0||Math.abs(wall-r.wall-delta)>900||wall-r.entry.started>=86400000||wall<r.entry.started)return pause();
  if(r.ticket&&r.nativeScreen&&mono>=r.renew)renewScreen(r);
  r.last=mono;r.wall=wall;
  const current=r.phases[r.i],ms=Math.min(current.sec*1000-r.elapsed,delta);
  r.elapsed+=ms;
  if(current.stage==='move'){
   // Rewinding never creates a new attempt. Retain the most advanced position in each step once.
   const last=r.progress[r.i]||0;
   if(r.elapsed>last){r.played+=r.elapsed-last;r.progress[r.i]=r.elapsed}
  }
  if(r.elapsed>=current.sec*1000)advance(r,false);else refresh(r,false);
 }
 function start(plan,voice,stay,tonesOn){
  if(run||document.hidden||room()<R.total(plan)*1000)return;
  let speaker=null;
  try{speaker=voice?offlineVoice():null}catch{}
  const r={progress:[],entry:R.start(plan),phases:R.timeline(plan),keep:h().auto,speaker,tones:!!tonesOn,wantVoice:!!voice,soft:quality(),i:0,cue:-1,elapsed:0,played:0,named:new Set(),length:R.total(plan)*1000};
  if(r.tones)enableTone();
  let off=0;r.offset=r.phases.map(s=>{const before=off;off+=s.sec*1000;return before});
  modal(L('林间跟练 · 实验','Movement'),
   '<div class="exPlayer"><section><div class="exFrame">'+canvas('exMotion')+'</div>'+viewButtons()+'</section><section class="exControl">'+
   '<div class="exTimer"><div><small id="exStage"></small><h3 id="exTitle"></h3></div><strong id="exClock"></strong></div>'+
   '<div class="exBar"><span id="exFill"></span></div><p id="exCue" aria-live="polite"></p><small id="exHint"></small><div id="exReason" role="status"></div>'+
   '<div class="row gap">'+B(L('暂停','Pause'),()=>r.paused?resume():pause(),'primary exPause')+
   B(L('跳过本组','Skip set'),()=>{
    if(r.paused)return;
    const st=r.phases[r.i]?.stage;
    if(st==='move')advance(r,true);
    else if(st==='rest'||st==='change')advance(r,false);
   },'exSkip')+
   B(L('结束','End'),()=>end(false),'plain exEnd')+'</div>'+
   '<div class="exSecondary">'+B(L('重看本组','Replay set'),restartSet,'plain exReplay')+
   B(mirrorLabel(),()=>changeMirror(document.querySelector('.exMirror'),()=>refresh(r,true)),'plain exMirror','',mirrored)+
   B(L('口令','Voice'),()=>{
    if(r.wantVoice)quiet(r);
    r.wantVoice=!r.wantVoice;r.speaker=r.wantVoice?offlineVoice():null;audioControls(r)
   },'plain exMute','',r.wantVoice)+
   B(L('提示音','Tones'),()=>{
    r.tones=!r.tones;if(!r.tones)releaseTone();else if(!r.paused)enableTone();audioControls(r)
   },'plain exTone','',r.tones)+
   '</div><small role="status" id="exVoiceState"></small><small role="status" id="exDisplay"></small></section></div>',dismiss,'coach');
  document.querySelector('.exPause').id='exPause';document.querySelector('.exSkip').id='exSkip';
  document.querySelector('.exReplay').id='exReplay';
  run=r;audioControls(r);r.draw=graphic('exMotion',r.phases[0].id,0);
  r.stay=stay;startScreen(r);
  bindViews(()=>refresh(r,true));
  r.last=performance.now();r.wall=Date.now();refresh(r,true);checkpoint(r);
  r.timer=setInterval(pulse,r.soft?100:42);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 for(const event of ['pagehide','freeze'])w.addEventListener(event,()=>pause());
 w.addEventListener('storage',e=>{if(e.key===R.DATA||e.key===null){
  if(run){run.keep=false;pause()}D.reload();if(engine()&&wp()==='exercise'&&!$('sheet').open)render();
 }});
 function voiceUnavailable(){
  if(!run||!run.speaker)return;
  quiet(run);run.speaker=null;
  audioControls(run);
 }
 return {home,paint,preview,pause,dismiss,voiceUnavailable,receiveScreen,updateOffer,browseDay,activityAt,backupSettings};
};
})(window);
