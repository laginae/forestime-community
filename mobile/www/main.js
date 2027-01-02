// SPDX-License-Identifier: MPL-2.0
'use strict';
(()=>{
const $=s=>document.getElementById(s),root=$('app'),nav=$('nav'),sheet=$('sheet'),scene=$('scene');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const M=60000,T=25*M,colors=['#37755d','#81963b','#ce903a','#d6899b'],pad=n=>String(n).padStart(2,'0');
let e,db,platform={},page='today',tab='tasks',toastJob,leaveDialog=null;
let filter=null,day='',month='',seen='',scheduled='',currentClock=null,storeError=false,booted=false,screen=null;
let fallback=false,storageSequence=0,waitingClock=false,recoveryTimer;
const state=()=>e.s,english=()=>e?.s.settings.en===true,L=(a,b)=>english()?b:a;
const categories=()=>L(['自由专注','事务工作','学习提升','写作实验'],['Focus','Admin','Study','Research']);
const species=()=>L(['云杉','橡树','银杏','樱花'],['Spruce','Oak','Ginkgo','Cherry']);
const format=(t,opt)=>new Date(t).toLocaleString(L('zh-CN','en-GB'),opt);
const hm=t=>format(t,{hour:'2-digit',minute:'2-digit',hour12:false});
const when=t=>format(t,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const local=t=>e.day(t)+'T'+pad(new Date(t).getHours())+':'+pad(new Date(t).getMinutes());
const brief=ms=>{const n=Math.floor((ms||0)/M);return n>=60?Math.floor(n/60)+L('小时','h ')+(n%60? n%60+L('分','m'):''):ms>0&&!n?'<1'+L('分','m'):n+L('分','m')};
const clock=ms=>{const n=Math.max(0,Math.floor(ms/1000));return (n>=3600?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)};
function toast(text){clearTimeout(toastJob);const t=$('toast');t.textContent=text;t.hidden=false;(sheet.open?sheet:document.body).append(t);toastJob=setTimeout(()=>{t.hidden=true;document.body.append(t)},3200)}
function native(type,args={}){
 const message={type,...args};
 if(window.ForestimeCommunityNative){window.ForestimeCommunityNative.postMessage(JSON.stringify(message));return true}
 if(window.webkit?.messageHandlers?.forestimeCommunity){window.webkit.messageHandlers.forestimeCommunity.postMessage(message);return true}
 return false;
}
const nativeHost=()=>!!(window.ForestimeCommunityNative||window.webkit?.messageHandlers?.forestimeCommunity);
function anchor(msg){
 if(Number.isFinite(msg.elapsed)&&msg.boot!=null)currentClock={mono:msg.elapsed,wall:Date.now(),boot:String(msg.boot)};
}
function makeEngine(data){
 return new ForestEngine(data,Date.now,{mono:()=>currentClock?Math.round(currentClock.mono+(Date.now()-currentClock.wall)):null,boot:()=>currentClock?.boot||null});
}
function schedule(force=false){
 const alarms=e.alarms().map(x=>{
   const r=x.kind==='reminder'?e.s.reminders.find(r=>r.enabled&&r.at===x.at&&x.id===r.id+'_'+(r.rev||0)+'_'+r.at):null;
   const extra=r?{ruleId:r.id,rev:r.rev||0,days:r.days||[],repeat:r.repeat,minute:new Date(r.at).getHours()*60+new Date(r.at).getMinutes()}:{};
   return {...x,...extra,kind:x.kind==='work'?'focus':x.kind,en:english(),sound:e.s.settings.sound!==false};
 });
 const signature=JSON.stringify(alarms);
 if(force||signature!==scheduled){if(native('schedule',{alarms,en:english()}))scheduled=signature}
}
async function connect(){
 db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('forestime-community-pocket',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('journal');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
function get(key='main'){
 if(fallback)return Promise.resolve(JSON.parse(localStorage.getItem('ftc.v1.'+key)||'null'));
 return new Promise((resolve,reject)=>{const r=db.transaction('journal').objectStore('journal').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
}
function write(data,prev){
 if(fallback){if(prev)localStorage.setItem('ftc.v1.rollback',JSON.stringify(prev));localStorage.setItem('ftc.v1.main',JSON.stringify(data));return Promise.resolve()}
 return new Promise((resolve,reject)=>{
   const tr=db.transaction('journal','readwrite'),s=tr.objectStore('journal');
   if(prev)s.put(prev,'rollback');
   s.put(data,'main');tr.oncomplete=()=>resolve();tr.onabort=()=>reject(tr.error);tr.onerror=()=>reject(tr.error);
 });
}
function problem(){
 storeError=true;const msg=L('本机保存失败，请立即导出备份。','Could not save. Export a backup now.');
 $('saveWarning').hidden=false;$('saveWarning').textContent=msg;
}
function persist(){
 const id=++storageSequence;
 try{
   const result=write(e.s);schedule();
   result.then(()=>{if(id===storageSequence&&storeError){storeError=false;$('saveWarning').hidden=true}}).catch(problem);
 }catch{problem()}
}
function notify(text){
 if(document.hidden||e.s.settings.sound===false)return;
 if(e.s.settings.speech&&native('speak',{text,en:english()}))return;
 const sound=$('bell');sound.currentTime=0;sound.play().catch(()=>{});
}
function unlock(){
 const b=$('bell');if(b.dataset.ready||e.s.settings.sound===false)return;
 b.muted=true;b.play().then(()=>{b.pause();b.currentTime=0;b.muted=false;b.dataset.ready='1'}).catch(()=>{b.muted=false});
}
let serial=0;const handlers=new Map();
const action=fn=>{const n=++serial;handlers.set(n,fn);return ' data-act="'+n+'" '};
function button(body,fn,cls='',title='',active){
 return '<button type="button" '+action(fn)+'class="'+cls+'"'+(title?' title="'+esc(title)+'" aria-label="'+esc(title)+'"':'')+(active===undefined?'':' aria-pressed="'+!!active+'"')+'>'+body+'</button>';
}
const ico=(name,tip,fn)=>button(icon(name),fn,'',tip);
const mainBtn=(text,fn)=>button(text,fn,'primary wide gap');
const item=(title,caption,fn)=>button('<span><b>'+esc(title)+'</b>'+(caption?'<small>'+esc(caption)+'</small>':'')+'</span>'+icon('next',17),fn,'item');
const opt=(arr,v)=>arr.map((name,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+esc(name)+'</option>').join('');
function field(title,id,value='',ph='',kind='text',extra=''){
 return '<label>'+esc(title)+(kind==='area'?'<textarea rows="3" id="'+id+'" placeholder="'+esc(ph)+'" '+extra+'>'+esc(value)+'</textarea>':'<input type="'+kind+'" id="'+id+'" value="'+esc(value)+'" placeholder="'+esc(ph)+'" '+extra+'>')+'</label>';
}
const tick=(id,txt,on=false,cls='')=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'><span class="'+cls+'">'+esc(txt)+'</span></label>';
const empty=text=>'<div class="empty">'+esc(text)+'</div>';
function gc(){
 const ids=new Set([...document.querySelectorAll('[data-act]')].map(x=>+x.dataset.act));
 for(const n of handlers.keys())if(!ids.has(n))handlers.delete(n);
}
document.addEventListener('click',evt=>{
 const b=evt.target.closest('[data-act]');if(!b||b.disabled||!b.isConnected)return;
 const fn=handlers.get(+b.dataset.act);if(!fn)return;
 try{const ret=fn(evt);if(ret?.catch)ret.catch(err=>toast(err.message||L('未完成','Not completed')))}
 catch(err){console.error(err);toast(L('操作未完成，请再试一次。','Could not finish. Try again.'))}
});
function closeSheet(notify=true){
 if(!sheet.open)return;
 if(sheet.dataset.type==='coach')training.dismiss();
 const f=leaveDialog;leaveDialog=null;if(notify&&f)f();
 if(sheet.contains($('toast')))document.body.append($('toast'));
 sheet.close();sheet.replaceChildren();sheet.removeAttribute('data-type');queueMicrotask(gc);
}
function modal(title,body,onclose,type='dialog'){
 closeSheet(false);leaveDialog=onclose;sheet.dataset.type=type;
 sheet.innerHTML='<div class="dialogTop bar"><h2 id="dialogTitle">'+esc(title)+'</h2>'+button(icon('close'),()=>{closeSheet();render();checkDue()},'plain',L('关闭','Close'))+'</div>'+body;
 sheet.showModal();sheet.scrollTop=0;gc();
}
sheet.addEventListener('cancel',ev=>{ev.preventDefault();closeSheet();render();checkDue()});
function ask(msg,fn){modal(L('请确认','Confirm'),'<p class="call">'+esc(msg)+'</p><div class="row">'+button(L('取消','Cancel'),()=>closeSheet())+button(L('确认','Confirm'),fn,'primary')+'</div>')}
function apply(ok=true,go){
 if(!ok){toast(L('请核对内容或时间。','Check the details or time.'));return}
 closeSheet(false);persist();if(go)page=go;render();checkDue();
}
function openPage(dest){
 closeSheet();page=dest;render();window.scrollTo(0,0);checkDue();
}
const record=id=>e.s.records.find(r=>r.id===id);
const titleOf=r=>r?.name||L('专注任务','Focus session');
const badge=c=>'<span class="category" style="--dot:'+colors[c]+'">'+categories()[c]+' · '+species()[e.s.settings.species[c]]+'</span>';
function header(title,extra=''){
 return '<header class="top bar">'+(title?'<h1>'+title+'</h1>':'<div class="brand"><img src="app-icon.png" alt="">'+L('森时','Forestime')+'</div>')+'<div>'+extra+'</div></header>';
}
function render(){
 if(!e)return;
 const active=document.activeElement;
 const origin=active?.closest('nav,main');
 const prior=origin&&active?.matches(':focus-visible')&&active.tagName==='BUTTON'?{text:active.getAttribute('aria-label')||active.textContent,origin}:null;
 const s=e.s;document.documentElement.lang=english()?'en':'zh-CN';document.body.classList.toggle('night',!!s.settings.dark);
 document.querySelector('meta[name=theme-color]').content=s.settings.dark?'#132923':'#f5f5ee';
 nav.innerHTML=[['today','timer',L('今天','Today')],['log','book',L('记录','Log')],['exercise','leaf',L('跟练','Move')],['forest','pine',L('林地','Forest')],['me','person',L('我的','Settings')]].map(([key,ico,name])=>button('<i>'+icon(ico,21)+'</i>'+name,()=>openPage(key),'','',page===key)).join('');
 root.innerHTML=({today,log:logPage,exercise:training.home,forest:forestPage,me:settings})[page]();
 if(page==='exercise')training.paint();
 if(page==='today')paintTime();
 if(prior&&!sheet.open){
   const candidates=[...prior.origin.querySelectorAll('button')].filter(n=>(n.getAttribute('aria-label')||n.textContent)===prior.text);
   if(candidates.length===1)candidates[0].focus({preventScroll:true});
 }
 gc();
}
function paintTime(){
 const t=e.s.timer,watch=(t||e.s.draft).mode==='stopwatch';
 const n=t?watch?e.elapsed():Math.ceil(e.remaining()/1000)*1000:watch?0:e.s.draft.duration;
 const text=clock(n);
 if(!$('digits'))return;
 $('digits').textContent=text;$('digits').className=text.length>5?'long':'';
 const pct=watch?n%T/T:!t?1:Math.min(1,Math.max(0,e.remaining()/t.duration));
 $('arc').setAttribute('stroke-dasharray',(pct*100).toFixed(3)+' 100');
 if(t?.kind==='work'&&t.status==='running'&&$('daily')){
  const count=e.stats();$('daily').textContent=daily(count);
 }
}
function daily(t){const a=t.days[e.day()];return L('今天 ','Today ')+brief(a?.work||0)+'　·　'+(a?.trees.length||0)+L(' 棵树',' trees')}
function durations(){
 const d=e.s.draft,n=d.duration/M;
 return '<div class="pills">'+[5,15,25,45].map(v=>button(v+L(' 分','m'),()=>apply(e.setDraft({duration:v*M,mode:'countdown'})),'','',n===v&&d.mode!=='stopwatch')).join('')+button([5,15,25,45].includes(n)?L('自定','Other'):clock(d.duration),()=>editDraft(true),'','',![5,15,25,45].includes(n)&&d.mode!=='stopwatch')+'</div>';
}
function nextCard(d,next=false){
 return '<div class="pane task">'+button('<span>'+badge(d.category)+(d.project?'<span class="badge">'+esc(d.project)+'</span>':'')+'<strong>'+esc(d.name||L('这轮想做什么？','What will you work on?'))+'</strong><small>'+esc([next?(d.mode==='stopwatch'?L('秒表','Stopwatch'):clock(d.duration)):'',d.plan[0]?.text||L('添加任务名、项目与计划','Add a task, project and plan')].filter(Boolean).join(' · '))+'</small></span>'+icon('edit'),()=>editDraft(false),'taskHead')+'</div>';
}
// 电脑清单独立于整库迁移。始终由用户挑选任务；不接收删除、提醒或设备交接指令。
const pocket=window.ForestPocket;
function pocketCard(){
 const all=pocket.inbox(e.s);
 const active=all.filter(p=>!p.Done).length;
 return button(icon('leaf',16)+'<b>'+L('电脑清单','Desktop plans')+'</b><span>'+
     (all.length?active+L(' 项待办',' open'):L('导入今天的计划','Import today'))+'</span>'+icon('next',15),
     pocketList,'pocketEntry');
}
function pickPocket(){closeSheet(false);if(!native('import'))$('upload').click()}
function pocketList(){
 const all=pocket.inbox(e.s).slice().sort((a,b)=>Number(a.Done)-Number(b.Done)||b.Day.localeCompare(a.Day));
 modal(L('电脑清单','Desktop plans'),
   '<p class="dim">'+L('电脑端「我的计划 → 导出 → 今日清单给手机」。仅手动传递 JSON。原任务名、日期与步骤只读。','On Windows use My plans → Export → Send today to mobile. Transfer the JSON privately. Names, dates and steps stay read-only.')+'</p>'+
   button(L('导入今日清单','Import day list'),pickPocket,'wide gap primary')+
   (all.length?all.map(p=>{const n=pocket.runs(e.s,p).length,done=pocket.marks(e.s,p).size;
     return item((p.Done?'✓  ':'')+p.Title,p.Day+'　·　'+p.Minutes+L(' 分钟',' min')+'　·　'+done+'/'+p.Steps.length+L(' 步',' steps')+(n?'　·　'+n+L(' 轮',' sessions'):''),()=>pocketPlan(p));
   }).join(''):empty(L('还没有从电脑带来的计划','No plans from Windows yet'))));
}
function pocketImport(doc){
 const prior=doc.Plans.map(p=>pocket.find(e.s,doc.Origin,p.Id));
 const line=doc.Plans.map((p,i)=>{
   const old=prior[i],late=old&&old.Day>doc.Day;
   let tag=late?L('更旧的版本，已跳过','Older copy · skipped'):!old?L('新计划','New'):old.Stamp===p.Stamp?L('更新清单','Refresh'):L('原计划已调整','Revised');
   const changed=old&&old.Stamp!==p.Stamp;
   const info=changed?'<p class="dim">'+L('原任务 ','Previous ')+esc(old.Title)+' · '+old.Minutes+L(' 分钟',' min')+
     '<br>'+L('保留同编号且同内容的勾选和已关联工时，请核对后再接收。','Keeps linked time and checks with identical keys and text. Review before accepting.')+'</p>':'';
   return '<section class="pocketBox">'+(late?'<b>'+esc(p.Title)+'</b>':tick('inPocket'+i,p.Title))+
     '<small>'+tag+' · '+esc(categories()[p.Category])+' · '+p.Minutes+L(' 分钟',' min')+'</small>'+info+
     (p.Steps.length?'<details><summary>'+L('查看步骤','Steps')+' · '+p.Steps.length+'</summary>'+p.Steps.map(x=>'<p>'+esc(x.Text)+'</p>').join('')+'</details>':'')+'</section>';
 }).join('');
 modal(L('核对电脑清单','Review desktop plans'),'<p class="call">'+doc.Day+' · '+doc.Plans.length+L(' 项。仅合并勾选任务，不改当前计时或提醒。不接收不明来源的文件。',' tasks. Selected tasks merge without changing your timer or reminders. Use trusted files only.')+'</p>'+line+
   mainBtn(L('接收所选','Accept selected'),()=>{
     try{
       const ids=new Set(doc.Plans.filter((p,i)=>$('inPocket'+i)?.checked).map(p=>p.Id));
       if(!ids.size)return toast(L('先选择要接收的任务','Choose tasks first'));
       e.s.pocket=pocket.merge(e.s,doc,ids);persist();render();pocketList();
     }catch{toast(L('未导入，请移除旧清单后重试。','Cannot import. Remove old lists first.'))}
   }));
}
function pocketPlan(p){
 if(!pocket.inbox(e.s).includes(p))return pocketList();
 const done=pocket.marks(e.s,p),runs=pocket.runs(e.s,p),timer=e.s.timer;
 const locked=timer||e.s.suspended;
 const edit=(fn)=>{fn();persist();render();pocketPlan(p)};
 let steps=p.Steps.map((x,i)=>button(icon(done.has(x.Key)?'check':'leaf',17)+'<span class="fold">'+(i+1)+' · '+esc(x.Text)+'</span>',()=>{
   if(done.has(x.Key)&&!p.Checked.includes(x.Key))return toast(L('这一步已在关联轮次勾选，请到记录中修改。','This step is checked in a session. Edit it in Records.'));
   edit(()=>{p.Checked=p.Checked.includes(x.Key)?p.Checked.filter(k=>k!==x.Key):p.Checked.concat(x.Key)});
 },'item'+(done.has(x.Key)?' checked':''),'',done.has(x.Key))).join('');
 modal(L('清单详情','Desktop task'),
   '<div class="pocketBox"><small>'+p.Day+'　·　'+badge(p.Category)+'　·　'+p.Minutes+L(' 分钟',' min')+'</small><h2>'+esc(p.Title)+'</h2>'+
   '<small>'+L('已勾选 ','Checked ')+done.size+' / '+p.Steps.length+L(' 步　·　已结束 ',' · Finished ')+runs.length+L(' 轮',' sessions')+'</small></div>'+
   (p.Done?'':locked?'<p class="dim gap">'+L('请先收工，当前休息和计时照常运行。','Finish your current timer before starting here.')+'</p>':
   mainBtn(L('开始本项专注','Start this task'),()=>{unlock();apply(pocket.start(e,p),'today')}))+
   steps+button(p.Done?L('撤回本机完成标记','Clear local completion'):L('标记整项完成','Mark entire task done'),()=>edit(()=>p.Done=!p.Done),'wide gap')+
   button(L('核对并回传','Review feedback'),()=>pocketExport(p),'wide gap primary')+
   button(L('返回清单','Back to list'),pocketList,'plain wide')+
   button(L('从本机清单移除','Remove from this list'),()=>ask(L('移除本机清单项？工作记录保留，但此处将无法回传原轮次。','Remove the local task? Its work log stays, but feedback for those sessions will no longer be available.'),()=>{
      e.s.pocket=e.s.pocket.filter(x=>x!==p);persist();render();pocketList();
   }),'plain wide'));
}
function pocketExport(p){
 const done=pocket.marks(e.s,p),lines=p.Steps.filter(s=>done.has(s.Key)),runs=pocket.runs(e.s,p).filter(r=>r.actual>0);
 const outcomes=L(['不附反馈','已做完','待继续','已顺延'],['No feedback','Finished','Continue','Deferred']);
 modal(L('核对回传内容','Review feedback'),
  '<p class="call">'+L('仅发送你选中的步骤编号、整项完成标记、已结束的工作时段及可选结果。文件未加密，不含任务正文、日志、随手记或提醒。','Send only selected step IDs, completion, finished work intervals and optional outcomes. Plain JSON. No free text, journals, notes or reminders.')+'</p>'+
  '<h3>'+esc(p.Title)+'</h3>'+
  lines.map((x,i)=>tick('stepOut'+i,(p.Steps.indexOf(x)+1)+' · '+x.Text,true)).join('')+(p.Done?tick('doneOut',L('整项完成','Entire task done'),true):'')+
  (runs.length?'<h3 class="gap">'+L('可选 · 工时及本轮反馈','Optional · Work and feedback')+'</h3>':'')+
  runs.map((r,i)=>'<section class="pocketBox">'+tick('runOut'+i,when(r.start)+' · '+brief(r.actual)+' · '+categories()[r.category])+
   '<select id="statusOut'+i+'" aria-label="'+L('本轮结果','Outcome')+'">'+opt(outcomes,0)+'</select></section>').join('')+
  '<small class="dim">'+L('Windows「我的计划 → 导出 → 核对手机回传」勾选并应用。再次导入同一轮不重复计时，不覆盖已接收的结果。','Windows: My plans → Export → Review mobile feedback. Existing rounds and their feedback are not overwritten.')+'</small>'+
  mainBtn(L('导出回传文件','Export feedback'),async()=>{
    let text;try{
      text=pocket.feedback(e.s,p,lines.filter((x,i)=>$('stepOut'+i).checked).map(x=>x.Key),!!$('doneOut')?.checked,
        new Map(runs.map((r,i)=>$('runOut'+i).checked?[r.id,+$('statusOut'+i).value]:null).filter(Boolean)));
    }catch{return toast(L('请减少回传轮次后重试。','Please choose fewer sessions.'))}
    if(!text)return toast(L('至少选择一个步骤或工作时段。','Select a step or a work session.'));
    closeSheet(false);await saveFile('Forestime-Community-Feedback-'+e.day()+'.json',new Blob([text],{type:'application/json'}));
  })+button(L('返回','Back'),()=>pocketPlan(p),'plain wide'));
}
function today(){
 const s=e.s,t=s.timer,work=t?.kind==='work',paused=t?.status==='paused',end=t?.status==='completed',watch=(t||s.draft).mode==='stopwatch',r=work?record(t.recordId):null;
 const info=t?(end?L('已到时间','Time’s up'):paused?L('已暂停','Paused'):work?L('专注中','Focusing'):t.kind==='delay'?L('延后休息','Break soon'):L('休息中','Resting')):watch?L('秒表','Stopwatch'):L('准备专注','Ready');
 const note=t&&!end&&!paused&&!watch?hm(t.deadline)+L(' 结束',' finish'):work?brief(e.elapsed())+L(' 已投入',' elapsed'):L('每 25 分钟种一棵树','A tree every 25 min');
 let h=header('',ico('diary',L('三行日志','Journal'),()=>journal(e.day()))+ico('note',L('随手记','Quick note'),()=>idea())+ico('bell',L('提醒清单','Reminders'),reminderList));
 h+='<section class="hero">'+land([],true)+'<div class="clock"><svg class="dial" viewBox="0 0 204 204"><circle cx="102" cy="102" r="97" fill="#faf9ef" fill-opacity=".90" stroke="#fafff1" stroke-width="5"/><circle id="arc" transform="rotate(-90 102 102)" cx="102" cy="102" r="97" pathLength="100" fill="none" stroke="'+(work||!t?'#497763':'#bc8450')+'" stroke-width="5.5" stroke-linecap="round"/></svg><div class="timebox"><span>'+info+'</span><strong id="digits">25:00</strong><small>'+esc(note)+'</small></div></div>'+button(icon('leaf',15)+'<span id="daily">'+daily(e.stats())+'</span>',()=>openPage('forest'),'heroTag')+'</section>';
 h+=pocketCard();
 if(!t){
   const carry=e.stats().globalCarry;
   const due=e.alarms().find(x=>x.kind==='reminder');
   const cue=due?L('下次提醒 ','Reminder ')+when(due.at):L('还需 ','Next tree in ')+brief(T-carry)+L(' 种下','')+(english()?'':species()[s.settings.species[s.draft.category]]);
   return h+durations()+nextCard(s.draft)+'<div class="focusActions">'+button(icon('play')+L('开始专注','Start focus'),()=>{unlock();apply(e.start())},'primary')+button(icon('clock',18)+(watch?L('倒计时','Timer'):L('秒表','Stopwatch')),()=>apply(e.setDraft({mode:watch?'countdown':'stopwatch'})))+'</div>'+
     button(icon(due?'bell':'pine',15)+'<span>'+esc(cue)+'</span>'+icon('next',14),()=>due?reminderList():openPage('forest'),'plain wide growthLink');
 }
 if(end)return h+mainBtn(L('查看到时卡','Show break options'),finishCard)+(!work?nextCard(s.draft,true):'');
 if(work&&r){
   h+='<div class="pane">'+button('<span>'+badge(r.category)+'<strong>'+esc(titleOf(r))+'</strong></span>'+icon('edit',18),()=>editRecord(r),'taskHead');
   for(const [i,p] of r.plan.entries())if(!p.cancelled)h+=button(icon(p.done?'check':'leaf',15)+'<span class="fold">'+esc(p.text)+'</span>',()=>{const a=r.plan.slice();a[i]={...p,done:!p.done};apply(e.edit(r.id,{plan:a}))},'item'+(p.done?' checked':''));
   h+='</div>';
 }
 h+='<div class="focusActions">'+button(icon('reset'),()=>ask(L('结束这段计时？已经计入的时间会保留。','Stop the timer? Counted time will stay.'),()=>apply(e.reset())),'',L('停止','Stop'))+
 button(icon(paused?'play':'pause')+(paused?L('继续','Resume'):L('暂停','Pause')),()=>apply(paused?e.resume():e.pause()),'primary')+
 (watch?'':button(L('+5 分','+5m'),()=>apply(e.extend())))+'</div>';
 if(work)h+='<div class="under">'+button(icon('mug',18)+L('立即休息','Break now'),()=>apply(e.rest()),'plain')+button(L('提前完成','Finish early'),()=>apply(e.finish()),'plain')+'</div>';
 else{
   if(t.kind==='delay')h+=mainBtn(L('现在休息 5 分钟','Take 5 minutes now'),()=>apply(e.rest()));
   else h+='<div class="under">'+button(L('实验跟练','Move · Lab'),()=>openPage('exercise'),'plain')+button(L('林间问道','Retreat'),enterWorld,'plain')+'</div>';
   h+='<div class="sub"><b>'+L('下一项工作','Next session')+'</b></div>'+nextCard(s.draft,true)+nextActions();
 }
 return h;
}
function nextActions(){
 const s=e.s;
 return '<div class="row">'+(s.suspended?button(L('继续原工作','Resume work'),()=>apply(e.resumeWork(),'today'),'primary'):'')+
 button(L('开始下一项','Start next'),()=>s.suspended?ask(L('原工作将按实际投入结束，开始新任务？','Finish the original session and start a new one?'),()=>apply(e.start(),'today')):apply(e.start(),'today'))+'</div>';
}
function editDraft(duration=false){
 const d=e.s.draft,v=Math.floor(d.duration/1000);
 modal(L('准备下一轮','Plan a session'),field(L('任务名称','Task'),'task',d.name,'','text','maxlength="512"')+categoryForm(d)+
 '<div class="row">'+field(L('分钟','Minutes'),'minutes',Math.floor(v/60),'','number','min="0" max="5999"')+field(L('秒','Seconds'),'seconds',v%60,'','number','min="0" max="59"')+'</div>'+
 '<div class="pills tight">'+[5,15,25,45].map(n=>button(n+L('分','m'),()=>{$('minutes').value=n;$('seconds').value=0})).join('')+'</div>'+
 field(L('开始计划 · 每行一项','Plan · one step per line'),'plan',d.plan.map(p=>p.text).join('\n'),'','area','maxlength="32000"')+
 tick('watch',L('改用正计时秒表','Use stopwatch instead'),!duration&&d.mode==='stopwatch')+
 tick('newGroup',L('作为新任务，不与上轮关联','Start a separate task group'),false)+mainBtn(L('保存安排','Save plan'),()=>{
  let sec=Number($('seconds').value),min=Number($('minutes').value);
  if(!Number.isInteger(sec)||!Number.isInteger(min)||min<0||sec<0||sec>59)return toast(L('请检查时长','Check duration'));
  const patch={name:$('task').value.trim(),category:+$('category').value,project:$('project').value.trim(),plan:$('plan').value,mode:$('watch').checked?'stopwatch':'countdown',duration:(min*60+sec)*1000||($('watch').checked?T:0)};
  if($('newGroup').checked)patch.groupId='';
  apply(e.setDraft(patch));
 }));
}
function categoryForm(r){
 return '<div class="row"><label>'+L('工作类型','Category')+'<select id="category">'+opt(categories(),r.category)+'</select></label>'+
 field(L('项目','Project'),'project',r.project,L('可留空','Optional'),'text','maxlength="256" list="projects"')+'</div><datalist id="projects">'+projects().map(p=>'<option value="'+esc(p)+'"></option>').join('')+'</datalist>';
}
function projects(){return [...new Set(e.s.records.map(r=>r.project).filter(Boolean))]}

function planChecks(r,doneOnly=false){
 return r.plan.map((p,i)=>'<div class="bar">'+tick('c'+i,p.text,p.done,'done')+(doneOnly?'':tick('x'+i,L('取消','Drop'),p.cancelled))+'</div>').join('');
}
function applyChecks(r,doneOnly=false){
 return r.plan.map((p,i)=>({...p,done:!!$('c'+i)?.checked,cancelled:doneOnly?p.cancelled:!!$('x'+i)?.checked}));
}
function finishCard(){
 const s=e.s,t=s.timer,r=t?.kind==='work'?record(t.recordId):null;
 if(!t||t.status!=='completed')return;
 seen=t.id;
 function saveResult(){if(r){e.edit(r.id,{result:$('summary').value,plan:applyChecks(r,true)});persist()}}
 const choose=fn=>()=>{saveResult();apply(fn(),'today')};
 const after=t.kind!=='rest';
 modal(r?L('专注结束','Session complete'):after?L('该休息了','Time to rest'):L('休息结束','Break complete'),
   (r?'<h3 class="exWrapTitle">'+esc(titleOf(r))+'</h3><small>'+L('本轮投入 ','Time spent ')+brief(r.actual)+'</small>':'')+
   (after?'<div class="exFinishActions">'+mainBtn(L('休息 5 分钟','Rest for 5 minutes'),choose(()=>e.rest()))+
     button(L('5 分钟后再休','Break in 5 minutes'),choose(()=>e.delay()),'wide gap')+'</div>'+
     '<p class="call">'+esc(s.settings.cue||L('站起来走一走，喝口水。','Stretch your legs and have some water.'))+'</p>'+
     '<div class="row gap">'+button(L('休息 1 分','1 min'),choose(()=>e.rest(M)))+button(L('休息 15 分','15 min'),choose(()=>e.rest(15*M)))+'</div>'+
     (r?'<details class="exFinishDetails" open><summary>'+L('核对本轮计划与补记','Review this session')+'</summary>'+planChecks(r,true)+field(L('实际完成与补充','What did you finish?'),'summary',r.result,L('可留空','Optional'),'area','maxlength="64000"')+'</details>':'')+
     button(L('直接开始下一轮','Start another session'),choose(()=>e.start()),'plain wide gap')+
     button(L('收工，回到首页','Finish for now'),choose(()=>e.dismiss()),'plain wide')
     :'<div class="call">'+L('准备好下一轮了吗？','Ready for another session?')+'</div>'+nextCard(s.draft,true)+nextActions()+button(L('再休息 5 分钟','Rest 5 more minutes'),()=>apply(e.rest()),'plain wide gap')+
      button(L('稍后开始','Start later'),()=>apply(e.dismiss()),'plain wide')),
 saveResult,'finish');
 if(r)$('summary').addEventListener('change',saveResult);
}
function editRecord(r){
 if(!r)return;
 modal(L('工作记录','Session details'),'<div class="call">'+esc(when(r.start))+' · '+L('计划 ','Plan ')+(r.planned?brief(r.planned):L('秒表','Stopwatch'))+' · '+L('实际 ','Actual ')+brief(r.actual)+'</div>'+
 field(L('任务名称','Task name'),'rename',r.name,'','text','maxlength="512"')+categoryForm(r)+
 (r.plan.length?'<div class="sub"><b>'+L('计划与完成情况','Your plan')+'</b></div>'+planChecks(r):'')+
 field(L('补充计划 · 每行一项','More steps · one per line'),'extras','','','area')+
 field(L('结束记录','Outcome'),'result',r.result,'','area','maxlength="64000"')+
 mainBtn(L('保存修改','Save changes'),()=>apply(e.edit(r.id,{name:$('rename').value.trim(),category:+$('category').value,project:$('project').value.trim(),result:$('result').value,plan:[...applyChecks(r),...$('extras').value.split('\n')]})))+
 (r.status==='active'?'':button(L('删除这条记录','Delete record'),()=>ask(L('删除这轮的任务文字与计划？实际工时与树仍然保留。','Remove the task and notes? Time and trees will remain.'),()=>apply(e.removeRecord(r.id))),'danger wide')));
}
function journal(date,prompt=false){
 const row=e.s.diary[date],lines=row?.lines||['','',''];
 const values=()=>[0,1,2].map(i=>$('j'+i).value);
 const save=kind=>apply(e.journal(date,values(),kind));
 modal(L('每日三行','Three lines'),'<div class="sub"><b>'+date+'</b>'+(prompt?'':button(L('切换日期','Change day'),()=>pickDay(date),'plain'))+'</div>'+
  [L('昨天最重要或感恩的事','What mattered yesterday?'),L('昨天发现可以改进的地方','What could be better?'),L('今天最重要的事','What matters most today?')].map((t,i)=>field(t,'j'+i,lines[i],'','area','maxlength="32000"')).join('')+
  mainBtn(L('保存日志','Save entry'),()=>save('done'))+(date===e.day()||prompt?'<div class="row gap">'+button(L('一小时后提醒','In one hour'),()=>save('later'))+button(L('今天跳过','Skip today'),()=>save('skip'),'plain')+'</div>':''),
  ()=>{if(prompt){e.journal(date,values(),'draft');persist()}},'journal');
}
function pickDay(date){modal(L('按日查看','Browse by date'),field(L('日期','Date'),'which',date,'','date')+mainBtn(L('打开','Open'),()=>{if($('which').value)journal($('which').value)}))}
function idea(v){
 modal(L('随手记','Quick note'),field(L('记下一件事','An idea for later'),'idea',v?.text||'','','area','maxlength="32000"')+tick('handled',L('已经处理','Handled'),v?.done)+
 mainBtn(L('保存','Save'),()=>apply(e.idea($('idea').value,v?.id,$('handled').checked)))+
 (v?button(L('加入下一轮计划','Add to next plan'),()=>{const text=$('idea').value.trim();if(!text)return;const ok=e.setDraft({plan:[...e.s.draft.plan,text]});if(ok)e.idea(text,v.id,true);apply(ok)},'wide gap')+button(L('删除','Delete'),()=>ask(L('删除这条随手记？','Delete this note?'),()=>apply(e.removeIdea(v.id))),'wide danger'):''));
}
function logPage(){
 const s=e.s;
 let h=header(L('记录','Log'),ico('diary',L('写日志','Journal'),()=>journal(e.day()))+ico('note',L('写随手记','New note'),()=>idea()))+
 '<div class="pills">'+['tasks','diary','notes'].map((t,i)=>button(L(['任务','三行日志','随手记'],['Tasks','Journal','Notes'])[i],()=>{tab=t;render()},'','',t===tab)).join('')+'</div>';
 if(tab==='tasks'){
   const groups=new Map();
   for(const r of [...s.records].reverse()){const k=r.groupId||r.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
   h+='<section class="pane">'+(groups.size?[...groups.values()].map(group=>{
     const latest=group[0],steps=new Map();
     for(const r of group)for(const line of r.plan){
       const prev=steps.get(line.id);
       if(!prev||line.done||line.cancelled&&!prev.done)steps.set(line.id,line);
     }
     const open=[...steps.values()].filter(x=>!x.cancelled),done=open.filter(x=>x.done).length;
     const actual=group.reduce((a,v)=>a+v.actual,0),plan=group.reduce((a,v)=>a+(v.planned||0),0);
     const meta=[latest.project,when(latest.start),group.length+L('轮',' sessions'),
       open.length?L('步骤 ','Steps ')+done+'/'+open.length:'',
       plan?L('预留 ','Planned ')+brief(plan):'',L('实际 ','Logged ')+brief(actual)].filter(Boolean).join(' · ');
     return item(titleOf(latest),meta,()=>group.length===1?editRecord(latest):modal(titleOf(latest),group.map(x=>item(when(x.start),brief(x.actual)+' · '+(x.result||categories()[x.category]),()=>editRecord(x))).join('')));
   }).join(''):empty(L('开始第一次专注后，这里会记下每一轮。','Your sessions will appear here.')))+'</section>';
 }else if(tab==='diary'){
   const days=Object.keys(s.diary).sort().reverse();
   h+=button(L('选择日期补写','Choose a date'),()=>pickDay(e.day()),'wide')+'<section class="pane gap">'+(days.length?days.map(k=>item(k,s.diary[k].lines[2]||s.diary[k].lines[0]||L('未写完','Draft'),()=>journal(k))).join(''):empty(L('点右上角写下今天的三行。','Use the journal button to begin.')))+'</section>';
 }else h+='<section class="pane">'+(s.ideas.length?[...s.ideas].reverse().map(x=>item((x.done?'✓  ':'')+x.text,when(x.at),()=>idea(x))).join(''):empty(L('灵感来了，点右上角随手记。','Write an idea when it comes to you.')))+'</section>';
 return h;
}
function reminderList(){
 modal(L('提醒清单','Reminders'),button(icon('plus')+L('添加提醒','Add reminder'),()=>remind(),'primary wide gap')+
 (e.s.reminders.length?e.s.reminders.map(r=>item(r.text,(r.enabled?when(r.at):L('已关闭','Off'))+' · '+repeatLabels()[['once','daily','weekdays','weekly'].indexOf(r.repeat)],()=>remind(r))).join(''):empty(L('独立提醒，不打断主计时。','Independent reminders keep your timer running.'))));
}
const repeatLabels=()=>L(['一次','每天','工作日','每周'],['Once','Daily','Weekdays','Weekly']);
function remind(r){
 const repeat=['once','daily','weekdays','weekly'],at=r?.at||Date.now()+10*M;
 modal(L('设置提醒','Set a reminder'),field(L('提醒事项','Reminder'),'event',r?.text||'','','text','maxlength="2048"')+
 field(L('日期与时间','Date and time'),'at',local(at),'','datetime-local')+
 '<div class="pills tight">'+[5,15,30,60].map(n=>button('+'+n+L(' 分钟','m'),()=>{$('at').value=local(Date.now()+n*M)})).join('')+'</div>'+
 '<label>'+L('重复','Repeat')+'<select id="repeat">'+opt(repeatLabels(),repeat.indexOf(r?.repeat||'once'))+'</select></label>'+
 '<div id="weekdays" class="pills">'+L(['日','一','二','三','四','五','六'],['Su','Mo','Tu','We','Th','Fr','Sa']).map((name,i)=>button(name,ev=>{const x=ev.currentTarget||ev.target;ev.target.setAttribute('aria-pressed',String(ev.target.getAttribute('aria-pressed')!=='true'))},'','',r?.days?.includes(i)||false)).join('')+'</div>'+
 tick('on',L('启用','Enabled'),r?r.enabled:true)+mainBtn(L('保存提醒','Save reminder'),()=>{
   const days=[...$('weekdays').children].map((b,i)=>b.getAttribute('aria-pressed')==='true'?i:-1).filter(i=>i>=0);
   if(!r&&e.s.reminders.length>=48)return toast(L('提醒已达 48 条，请先整理。','There are already 48 reminders.'));
   const ok=e.remind({id:r?.id,text:$('event').value,at:new Date($('at').value).getTime(),repeat:repeat[+$('repeat').value],enabled:$('on').checked,days});
   if(!ok)return toast(L('请填写事项并检查提醒时间。','Check the text and reminder time.'));
   if(nativeHost()&&!(platform.appAllowed??platform.notifications))native('permission');
   apply(ok);if(!sheet.open)reminderList();
 })+(r?button(L('删除提醒','Delete reminder'),()=>ask(L('确定删除这条提醒？','Delete this reminder?'),()=>apply(e.removeReminder(r.id))),'danger wide'):''));
 $('repeat').onchange=()=>$('weekdays').hidden=$('repeat').value!=='3';$('repeat').onchange();
}
function dueAlerts(){
 const now=e.s.due.slice();
 modal(L('有事提醒','Reminders'),now.map(v=>'<div class="call"><b>'+esc(v.text)+'</b><small>　'+esc(when(v.at))+'</small></div><div class="row">'+button(L('5 分钟后','In 5 min'),()=>apply(e.ack(v.id,5*M)))+button(L('知道了','Done'),()=>apply(e.ack(v.id)),'primary')+'</div>').join('')+
 (now.length>1?mainBtn(L('全部确认','Done with all'),()=>{now.forEach(x=>e.ack(x.id));apply()}):''),()=>{now.forEach(x=>e.ack(x.id,5*M));persist()},'due');
}
function coach(){
 const rows=L(['双脚稳稳落地，放松肩膀','慢慢打开双手，再放松','起身走几小步，量力而行','停下来，舒展手指，喝一口水'],['Rest both feet on the ground.','Open your hands and relax.','Take a few steps at your own pace.','Relax your fingers and have some water.']);
 let i=0;
 const draw=()=>modal(L('轻松活动','Move gently'),'<div class="center gap"><svg width="146" height="151" viewBox="0 0 150 151"><circle cx="75" cy="73" r="70" fill="#dce9d5"/><circle cx="75" cy="33" r="13" fill="#c78961"/><path d="M75 57L75 91" stroke="#366655" stroke-width="31" stroke-linecap="round"/><path d="M60 54L'+['50 88','27 51','41 73','45 62'][i]+'M90 54L'+['100 88','123 51','103 85','105 41'][i]+'" stroke="#bc8765" stroke-linecap="round" stroke-width="10"/><path d="M68 96L'+(i===2?'45 128':'65 130')+'M82 96L'+(i===2?'105 123':'85 130')+'" stroke="#304a46" stroke-width="13" stroke-linecap="round"/></svg><h2>'+rows[i]+'</h2><p class="dim">'+L('自在活动，不适时请停下。','Stay comfortable and stop if it hurts.')+'</p></div>'+mainBtn(i===3?L('完成','Done'):L('下一个动作','Next'),()=>{if(++i===4)closeSheet();else draw()}),null,'coach');
 draw();
}


function forestPage(){
 const date=new Date(),today=e.day();day ||=today;month ||=day.slice(0,7);
 const now=e.stats(filter),row=now.days[day]||{},mon=new Date(month+'-01T12:00:00'),wk=new Date(date);
 wk.setDate(date.getDate()-(date.getDay()+6)%7);
 const first=e.day(wk),sum=Object.keys(now.days).filter(d=>first<=d&&d<=today).reduce((v,k)=>v+now.days[k].work,0);
 const stats=[[L('今日','Today'),brief(now.days[today]?.work)],[L('本周','Week'),brief(sum)],[L('累计','Total'),brief(now.work)]];
 const labels=[null,'',...projects()];
 let h=header(L('工作森林','Forest'),ico('cube',L('林间问道','Retreats'),enterWorld)+ico('save',L('保存林地图','Export forest image'),()=>saveGarden(row.trees||[])));
 if(labels.length>2)h+='<div class="pills tight">'+labels.map((k,i)=>button(i===0?L('全部','All'):i===1?L('未归类','Unassigned'):esc(k),()=>{filter=k;render()},'','',k===filter)).join('')+'</div>';
 const patch=e.s.whole?now.trees:(row.trees||[]);
 h+='<section class="pane"><div class="row">'+stats.map(([n,a])=>'<div class="stat"><small>'+n+'</small><b>'+esc(a)+'</b></div>').join('')+'</div><div class="line"></div><div class="bar"><b>'+patch.length+L(' 棵工作树',' trees')+'</b>'+button(e.s.whole?L('查看选中日','Selected day'):L('全部林地','All days'),()=>{e.s.whole=!e.s.whole;render()},'plain')+'</div><div class="arbor">'+land(patch)+'</div><div class="bar"><small>'+L('再专注 ','Next tree in ')+brief(T-now.globalCarry)+(patch.length>32?L(' · 近32棵',' · last 32'):'')+'</small>'+button(L('林间问道','Retreats')+icon('next',14),enterWorld,'plain')+'</div></section>';
 const change=delta=>{mon.setMonth(mon.getMonth()+delta);month=e.day(mon).slice(0,7);day=month+'-01';e.s.whole=false;render()};
 h+='<section class="pane"><div class="bar">'+button(icon('prev'),()=>change(-1),'plain',L('上月','Previous'))+'<b>'+format(mon,{month:'long',year:'numeric'})+'</b>'+button(L('今天','Today'),()=>{month=today.slice(0,7);day=today;render()},'plain')+button(icon('next'),()=>change(1),'plain',L('下月','Next'))+'</div><div class="weekgrid">'+L(['一','二','三','四','五','六','日'],['M','T','W','T','F','S','S']).map(s=>'<small>'+s+'</small>').join('')+'<i></i>'.repeat((mon.getDay()+6)%7);
 const len=new Date(mon.getFullYear(),mon.getMonth()+1,0).getDate();
 for(let i=1;i<=len;i++){
  const k=month+'-'+pad(i),v=now.days[k];
  h+=button(i+'<small>'+(v?.work?Math.ceil(v.work/M)+'m':'·')+'</small>',()=>{day=k;e.s.whole=false;render()},(day===k?'sel ':'')+(v?.work?'has ':'')+(today===k?'today':''),k);
 }
 h+='</div><div class="sub"><b>'+day+'</b><small>'+L('工作 ','Work ')+brief(row.work)+' · '+L('休息 ','Rest ')+brief(row.rest)+'</small></div><div class="heat">';
 const practice=training.activityAt(day);
 for(let j=0;j<24;j++){
   if(j%6===0)h+='<small>'+L(['凌晨','上午','下午','晚上'],['Night','AM','PM','Eve'])[j/6]+'</small>';
   const ms=row.hours?.[j]||0;
   const worked=practice.includes(j);
   h+=button('<i style="--light:'+(ms/3600000).toFixed(2)+'"></i><b>'+pad(j)+(worked?' •':'')+'</b>',()=>{
     const detail=pad(j)+':00　'+L('工作 ','Work ')+clock(ms)+' · '+L('休息 ','Rest ')+clock(row.restHours?.[j]||0);
     if(!worked)return toast(detail);
     modal(day,'<p>'+esc(detail)+'</p>'+mainBtn(L('查看当天运动档案','Open movement journal'),()=>training.browseDay(day)));
   },'',L('时段 ','Hour ')+pad(j)+(worked?L(' · 有练习开始',' · Exercise started'):''));

 }
 h+='</div>'+(practice.length?button(L('• 练习开始时段　查看当天运动','• Exercise start · view journal'),()=>training.browseDay(day),'wide plain'):'')+(row.unlocated?'<small>'+L('历史汇总未分配到具体时段。','Legacy totals have no time slots.')+'</small>':'')+'<div class="sub gap"><h3>'+L('当日树牌','Tree tags')+'</h3><small>'+(row.trees||[]).length+L(' 棵',' trees')+'</small></div>';
 h+=(row.trees||[]).map(t=>item(species()[t.species]+' · '+categories()[t.category]+(t.at?'　'+hm(t.at):''),record(t.recordId)?.name||t.project||L('查看参与记录','See details'),()=>{
   const records=[...new Set([...t.recordIds,t.recordId])].map(record).filter(Boolean);
   modal(L('调整树牌','Edit tree tags'),'<p class="call">'+L('修改会同步到所选整轮。树种由最后种成这棵树的轮次决定。','Edits apply to the whole session. The final session determines the tree species.')+'</p>'+(records.map(r=>item(titleOf(r),when(r.start)+' · '+brief(r.actual),()=>editRecord(r))).join('')||empty(L('没有可核对的工作记录。','No linked sessions.'))));
 })).join('')+button(L('查看这天的三行日志','Journal for this day'),()=>journal(day),'plain wide')+'</section>';
 return h;
}
async function saveGarden(trees){
 const pic=new Image();pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(land(e.s.whole?e.stats(filter).trees:trees).replace('<svg ','<svg width="1200" height="660" '));await pic.decode();
 const c=document.createElement('canvas');c.width=1200;c.height=780;
 const ctx=c.getContext('2d');ctx.fillStyle='#f5f5ee';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(pic,0,0,1200,660);
 ctx.fillStyle='#295e49';ctx.font='40px sans-serif';ctx.fillText('Forestime   ·   '+(e.s.whole?L('我的林地','My forest'):day)+'   ·   '+(e.s.whole?e.stats(filter).trees.length:trees.length)+L(' 棵树',' trees'),48,736);
 c.toBlob(b=>saveFile('Forestime-Community-'+day+'.png',b),'image/png');
}
function alertHealth(sound){
 if(!nativeHost())return '<p class="dim gap">'+L('网页只在前台提醒。锁屏提醒请使用手机应用。','Web alerts work in the foreground. Use the app for lock-screen alerts.')+'</p>';
 const android=platform.platform==='android';
 const row=(name,label,warn=false)=>'<div class="deviceRow"><span>'+name+'</span><b class="'+(warn?'check':'')+'">'+label+'</b></div>';
 const yn=value=>value==null?L('查询中','Checking'):value?L('已允许','Allowed'):L('未开启','Off');
 const allowed=platform.appAllowed??platform.notifications;
 const alerts=android?(sound?platform.notifications:platform.quiet):platform.alertsAllowed;
 let d=row(L('通知权限','Notifications'),yn(allowed),allowed===false);
 if(allowed){
   d+=row(android?(sound?L('有声通知渠道','Sound channel'):L('静默通知渠道','Quiet channel')):L('提醒横幅','Alert banners'),yn(alerts),alerts===false);
   if(sound)d+=row(L('系统提示音','System chime'),yn(platform.soundAllowed),platform.soundAllowed===false);
   else d+=row(L('森时提示音','Forestime chime'),L('关闭','Off'));
   if(android)d+=row(L('预约方式','Scheduling'),platform.exact?L('精准','Exact'):L('可能延迟','Inexact'),!platform.exact);
 }
 const next=e.alarms()[0];
 d+=row(L('本机下次到期','Next due'),next?esc(when(next.at)):L('暂无','None'));
 const check=!allowed?L('锁屏提醒需要系统通知权限。','Enable notifications for lock-screen alerts.'):
  alerts===false||sound&&platform.soundAllowed===false?L('请检查系统中的通知开关和声音。','Check alerts and sounds in system settings.'):
  L('静音、专注模式和系统省电设置可能影响提醒。','Silent mode, Focus or power saving may affect alerts.');
 return '<div class="deviceStatus">'+d+'</div><p class="dim">'+check+'</p>'+
   (allowed?button(L('系统通知设置','System alert settings'),()=>native('channel',{sound}),'plain wide'):'');
}
function settings(){
 const s=e.s.settings;
 const toggle=(name,label,def=true)=>button('<span>'+label+'</span><b>'+(s[name]??def?L('已开','On'):L('已关','Off'))+'</b>',()=>{s[name]=!(s[name]??def);apply()},'item');
 let h=header(L('我的','Settings'),ico('bell',L('提醒清单','Reminders'),reminderList));
 h+='<div class="pane"><div class="bar"><h3>'+L('系统提醒','Alerts')+'</h3>'+button(L('提醒清单','Reminders'),reminderList,'plain')+'</div>'+alertHealth(s.sound!==false)+'<div class="row gap">'+
 (nativeHost()?(!(platform.appAllowed??platform.notifications)?button(L('通知权限','Permission'),()=>native('permission',{en:english()})):'')+(platform.platform==='android'&&platform.exactControl!==false?button(L('精准闹钟','Exact alarms'),()=>native('exact')):''):'')+
 button(L('试响','Test'),()=>{if(!native('test',{en:english(),sound:true})){$('bell').muted=false;$('bell').play().catch(()=>toast(L('请检查设备声音','Check device audio')))}},'primary')+'</div></div>';
 h+='<div class="pane">'+toggle('sound',L('到时提示音','Chime'))+(nativeHost()?toggle('speech',L('前台系统语音','Foreground speech'),false):'')+
 item(L('到时提醒我','Reminder message'),s.cue||L('站起来走一走，喝口水。','Stretch your legs and have water.'),()=>modal(L('到时提醒我','Reminder'),field(L('仅在本机前台显示','In-app only'),'cue',s.cue||'','','area','maxlength="300"')+mainBtn(L('保存','Save'),()=>{s.cue=$('cue').value.trim();apply()})))+
 toggle('inherit',L('继承上轮未完成计划','Carry open steps forward'))+toggle('diary',L('开工提醒写三行','Daily journal prompt'))+
 toggle('dark',L('夜间外观','Dark theme'),false)+toggle('soft',L('减少动态','Reduce motion'),false)+
 item(L('界面语言','Language'),L('简体中文 / English','English / 简体中文'),()=>{s.en=!s.en;apply()})+item(L('树种设置','Tree settings'),'',()=>{
 modal(L('工作类型与树种','Trees by category'),categories().map((x,i)=>'<label>'+x+'<select id="species'+i+'">'+opt(species(),s.species[i])+'</select></label>').join('')+'<p class="dim">'+L('用于今后种下的树。','Applies to future trees.')+'</p>'+mainBtn(L('保存','Save'),()=>{s.species=categories().map((_,i)=>+$('species'+i).value);apply()}))})+'</div>';
 h+='<div class="pane"><h3>'+L('备份与迁移','Backups')+'</h3>'+
 '<p class="dim gap">'+L('仅手动传递明文 JSON 或 ZIP。加密包 .ftsafe 请在 Windows「本机健康与备份 → 加密迁移」中打开。','Manual transfer only. JSON and ZIP are unencrypted. Open .ftsafe on Windows under Local health and backups → Encrypted transfer.')+'</p>'+
 item(L('电脑清单','Desktop plans'),L('导入所选任务，回传步骤和工作时段','Import tasks, return progress and sessions'),pocketList)+
 item(L('训练清单与运动档案','Training & exercise journal'),L('与电脑单独往返，不进入常规备份','Transfer separately from regular backups'),()=>openPage('exercise'))+
 item(L('运动备份与恢复','Exercise backups'),L('独立导出训练单、运动档案与电脑摘要','Separate archive of workouts and results'),training.backupSettings)+
 item(L('导出移动版备份','Mobile backup'),L('导出前确认日志范围','Choose whether to include journal entries'),()=>exportUI(false))+
 item(L('导出到 Windows','Export to Windows'),L('生成森时迁移包 ZIP','Create a Forestime ZIP file'),()=>exportUI(true))+
 item(L('导入备份','Import backup'),L('先预览，确认后替换','Preview before replacing local data'),()=>{if(!native('import'))$('upload').click()})+
 item(L('恢复导入前的版本','Restore previous data'),L('可撤销最近一次导入','Undo the latest import'),rollback)+'</div>';
 const license=L('许可与第三方声明','License and credits');
 h+='<div class="pane">'+item(license,'Forestime Community · MPL 2.0',()=>modal(license,
   '<p style="overflow-wrap:anywhere;user-select:text">'+L('项目源码与各版本下载','Source code and release archives')+'<br>https://github.com/laginae/forestime-community</p>'+
   window.ForestimeCommunityNotices.map((text,i)=>'<details class="gap"'+(i?'':' open')+'><summary>'+
    [L('项目许可','Community license'),L('第三方声明','Third-party notices'),'Three.js','fflate'][i]+
    '</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere;user-select:text">'+esc(text)+'</p></details>').join('')))+'</div>';
 h+='<small class="center" style="display:block">森时社区版　Forestime Community 2.0.0　·　'+L('数据保存在本机，卸载前请先备份。','Stored locally. Back up before uninstalling.')+'</small>';
 return h;
}
function to64(buf){let bin='';for(let i=0;i<buf.length;i+=32768)bin+=String.fromCharCode(...buf.subarray(i,i+32768));return btoa(bin)}
async function saveFile(name,blob){
 if(!blob||!blob.size)return toast(L('未生成文件，请重试。','Empty file. Try again.'));
 const file=new File([blob],name,{type:blob.type});
 if(nativeHost()){
   if(file.size>16*1024*1024)return toast(L('单份备份超过 16 MiB。','File exceeds 16 MiB.'));
   native('export',{name,base64:to64(new Uint8Array(await file.arrayBuffer()))});return;
 }
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(err){if(err.name!=='AbortError')throw err}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3500);
}
function exportUI(win){
 modal(win?L('Windows 迁移包','Windows backup'):L('移动版备份','Mobile backup'),
  '<p class="call">'+L('文件包含任务、计划及统计，未加密，请妥善保管。仅导出已结算的时间，不接管计时和提醒。','This unencrypted file includes tasks, plans and completed time. Keep it private. Active timers do not transfer.')+'</p>'+
  tick('includeDiary',L('包含三行日志','Include journal'))+tick('includeIdeas',L('包含随手记','Include notes'))+
  (win?'<small>'+L('仅导出本机可表示的工时、树木与任务。桌面导入将替换其现有历史，请先另存桌面原备份。','Windows import replaces its history. Back up the original desktop data first.')+'</small>':'')+
  mainBtn(L('导出文件','Export file'),async()=>{
    const file=ForestBackup.output(e,win,$('includeDiary').checked,$('includeIdeas').checked);
    closeSheet();await saveFile('Forestime-Community-'+e.day()+(win?'.zip':'.json'),file);
  }));
}
async function rollback(){
 const data=await get('rollback');if(!data)return toast(L('还没有回退点。','No restore point yet.'));
 previewImport({data,restore:true,message:''});
}
function previewImport(info){
 const {data,message,restore}=info;
 if(!ForestEngine.validate(data))throw Error(L('备份格式不正确。','Invalid backup.'));
 const stats=new ForestEngine(data).stats(),n=Object.keys(data.diary).length,ideas=data.ideas.length;
 const before=e.s,revision=storageSequence;
 let saving=false;
 modal(restore?L('恢复预览','Restore preview'):L('导入预览','Import preview'),
  '<p class="call">'+L('任务 ','Tasks ')+data.records.length+'　·　'+brief(stats.work)+'　·　'+stats.trees.length+L(' 棵树',' trees')+'<br>'+esc(message)+'</p>'+
  (n?tick('bringDiary',L('导入其中的三行日志 · ','Import journal entries · ')+n,!!restore):'')+
  (ideas?tick('bringIdeas',L('导入其中的随手记 · ','Import notes · ')+ideas,!!restore):'')+
  '<p class="dim">'+L('替换工作记录并保留一次回退。未勾选的日志和随手记沿用本机内容，外部导入的提醒默认关闭。运动档案不受影响。','Replaces work history with one undo point. Unchecked journal entries and notes stay local. Imported reminders stay off. Your exercise journal stays unchanged.')+'</p>'+
  mainBtn(L('确认并替换','Replace local history'),async()=>{
     if(saving)return;
     if(e.s.timer||e.s.suspended)return toast(L('请先结束当前计时。','Finish the active timer first.'));
     if(e.s!==before||storageSequence!==revision)return toast(L('本机记录有变化，请重新预览。','Data changed. Preview again.'));
     const next=makeEngine({...data,
       diary:(!n&&!restore||n&&!$('bringDiary')?.checked)?before.diary:data.diary,
       ideas:(!ideas&&!restore||ideas&&!$('bringIdeas')?.checked)?before.ideas:data.ideas});
     saving=true;
     try{await write(next.s,before)}
     catch{saving=false;return toast(L('替换失败，保留原记录。请检查存储空间。','Could not replace local data. Check free space.'))}
     e=next;filter=null;day=month=seen='';schedule(true);closeSheet(false);openPage('today');toast(L('已恢复','Restored'));
  }));
}
async function importBytes(bytes){
 try{
   if(String.fromCharCode(...bytes.subarray(0,8))==='FTSafe01')return modal(L('Windows 加密包','Windows encrypted file'),'<p class="call">'+L('请在 Windows「本机健康与备份 → 加密迁移」打开。手机未读取正文。','Open this file on Windows under Local health and backups → Encrypted transfer. No content was imported.')+'</p>');
   const trainingDoc=window.ForestRoutine.read(bytes);
   if(trainingDoc)return training.preview(trainingDoc);
   const dayList=pocket.read(bytes);
   if(dayList)return pocketImport(dayList);
   previewImport(ForestBackup.input(bytes,english()));
 }
 catch(error){modal(L('未导入','Import canceled'),'<p class="call">'+esc(error.message==='exercise-direction'?L('请在电脑端打开回传文件。','Open result files on the desktop.'):error.message==='exercise-format'?L('训练单格式、版本或动作不匹配。请从电脑重新导出。','Unsupported or invalid course. Export it again from your desktop.'):error.message)+'</p>')}
}
$('upload').onchange=async ev=>{
 const f=ev.target.files[0];ev.target.value='';
 if(f&&f.size<=16777216)await importBytes(new Uint8Array(await f.arrayBuffer()));
 else if(f)toast(L('文件超过 16 MiB。','File exceeds 16 MiB.'));
};


function leaveScene(){
 ++visitNo;
 if(screen){screen.dispose();screen=null}
 scene.hidden=true;scene.replaceChildren();
 native('stopSpeak');
}
let visitNo=0,worldReady;
async function enterWorld(){
 const seq=++visitNo;
 if(!scene.hidden)return;
 scene.hidden=false;scene.innerHTML='<p class="loader">'+L('正在走进林地…','Preparing the forest…')+'</p>';
 try{
   if(!worldReady)worldReady=new Promise((resolve,reject)=>{
     const js=document.createElement('script');js.src='retreat.js';js.onload=resolve;js.onerror=reject;document.body.append(js);
   });
   await worldReady;if(scene.hidden||seq!==visitNo)return;
   scene.replaceChildren();
   const data=e.stats(),goals=[12,36,72,120];
   if(!Array.isArray(e.s.guests))e.s.guests=[];
   const tokens=()=>goals.filter(x=>data.trees.length>=x).length-e.s.guests.length;
   const choose=id=>{
    if(!e.s.guests.includes(id)&&tokens()>0){e.s.guests.push(id);persist()}
    return e.s.guests.includes(id);
   };
   screen=window.ForestRetreat.start(scene,{en:english(),soft:e.s.settings.soft,trees:data.trees.map(t=>t.species),visited:e.s.guests,tokens,choose,exit:leaveScene,toast,speak:(text,readEnglish)=>native('speak',{text,en:english(),readEnglish}),stop:()=>native('stopSpeak')});
 }catch(err){console.warn(err);leaveScene();toast(L('本设备暂时无法绘制 3D，仍可查看二维林地。','3D unavailable. The 2D grove is still available.'))}
}
function checkDue(){
 if(!booted||document.hidden)return;
 const s=e.s,t=s.timer,ended=t?.status==='completed'&&t.id!==seen;
 if(ended||s.due.length){
   if(!scene.hidden)leaveScene();
   if(['coach','journal'].includes(sheet.dataset.type))closeSheet(true);
   if(!sheet.open){if(ended)finishCard();else dueAlerts()}
   return;
 }
 if(!sheet.open&&scene.hidden&&e.prompt())journal(e.prompt(),true);
}
let previouslyHidden=false;
function tickTimer(){
 if(!booted||waitingClock)return;
 const changed=e.tick();
 if(changed){persist();render();
   if(sheet.dataset.type==='coach')training.pause();
   if(e.s.clockWarning){e.s.clockWarning=false;persist();toast(L('设备时间变化，已暂停，请核对本轮时长。','Clock changed. Check this paused session.'))}
   else notify(e.s.timer?.status==='completed'&&e.s.timer.kind==='work'?e.s.settings.cue||L('休息一下，喝点水。','Take a break.'):L('森时提醒','Forestime reminder'));
 }
 if(page==='today')paintTime();
 if(page==='exercise')training.updateOffer();
 if(!scene.hidden&&screen)screen.time(e.s.timer?clock(e.s.timer.mode==='stopwatch'?e.elapsed():Math.ceil(e.remaining()/1000)*1000):'');
 checkDue();
}
let widget=false;
function listen(msg){
 if(!msg)return;
 if(msg.type==='interrupt'||msg.type==='resume')training.pause();
 if(msg.type==='activityScreen')training.receiveScreen(msg);
 if(msg.type==='activityVoice'&&msg.available===false){platform.activityVoice=false;training.voiceUnavailable()}
 if(['status','resume'].includes(msg.type)){
   anchor(msg);platform={...platform,...msg};
   if(booted){
     if(msg.type==='resume'||waitingClock){clearTimeout(recoveryTimer);waitingClock=false;tickTimer();schedule(true)}
     if(page==='me'&&!sheet.open)render();
   }
 }
 if(msg.type==='open'&&msg.kind==='idea')widget=true;
 if(msg.type==='error')toast(msg.message);
 if(msg.type==='export'){
   if(msg.check==='mismatch')toast(L('文件内容不一致，请保留原记录并重新导出。','File mismatch. Keep your original data and export again.'));
   else if(msg.ok)toast(msg.check==='verified'?L('已保存并核对文件内容','Saved and verified'):L('已写入，无法回读核对。请先确认文件再迁移。','Saved without read-back. Check the file before migrating.'));
 }
 if(!booted)return;
 if(msg.type==='open'){tickTimer();if(widget&&!sheet.open){widget=false;idea()}}
 if(msg.type==='import'&&msg.base64){
   try{if(msg.base64.length>22400000)throw Error();const u=atob(msg.base64),bytes=new Uint8Array(u.length);for(let j=0;j<u.length;j++)bytes[j]=u.charCodeAt(j);importBytes(bytes)}
   catch{toast(L('无法读取该文件','Could not read the file'))}
 }
}
window.addEventListener('forest-community-native',ev=>listen(ev.detail));
window.forestCommunityBack=()=>{
 if(sheet.open){closeSheet();render();checkDue();return true}
 if(!scene.hidden){leaveScene();return true}
 if(page!=='today'){openPage('today');return true}
 return false;
};
document.addEventListener('keydown',ev=>{if(!sheet.open&&ev.key==='Escape'&&window.forestCommunityBack())ev.preventDefault()});
document.addEventListener('visibilitychange',()=>{
 if(!booted)return;
 if(document.hidden){
   if(!scene.hidden)leaveScene();
   if(sheet.dataset.type==='journal'&&$('j0')){
     const date=sheet.querySelector('.sub b').textContent;
     if(e.s.diary[date]?.status==='draft'){e.journal(date,[0,1,2].map(i=>$('j'+i).value),'draft');persist()}
   }
   if(sheet.dataset.type==='finish'&&leaveDialog)leaveDialog();
   native('stopSpeak');previouslyHidden=true;
 }else{
   if(nativeHost()){
     waitingClock=true;clearTimeout(recoveryTimer);
     recoveryTimer=setTimeout(()=>{waitingClock=false;tickTimer()},600);native('status');
   }else tickTimer();
   previouslyHidden=false;
 }
});
window.addEventListener('pagehide',()=>{if(!scene.hidden)leaveScene()});
function pwaScope(){
 if(nativeHost()||!/^https?:$/.test(location.protocol)||!('serviceWorker' in navigator))return null;
 const folder=new URL('./',location.href);
 return folder.pathname.endsWith('/forestime-community/')?folder:null;
}
async function prepareWeb(){
 if(nativeHost()||!/^https?:$/.test(location.protocol)||!('serviceWorker' in navigator))return true;
 const sw=navigator.serviceWorker,scope=pwaScope();
 const expected=scope&&new URL('sw.js',scope).href;
 const other=worker=>worker&&worker.scriptURL!==expected;
 const old=await sw.getRegistration(location.href);
 if(other(sw.controller)||old&&(!scope||old.scope!==scope.href||other(old.active)||other(old.waiting)||other(old.installing))){
   root.innerHTML='<section class="pane gap"><h2>森时社区版 · Forestime CE</h2><p class="call">其他离线应用正在管理此页面。请在独立 HTTPS 站点的 /forestime-community/ 目录部署社区版。未打开用户数据，也没有替换旧缓存。<br>Another offline app controls this page. Use a separate HTTPS origin and deploy to /forestime-community/. No database was opened.</p></section>';
   return false;
 }
 return true;
}
async function start(){
 try{if(!await prepareWeb())return}
 catch{root.textContent='无法核对本地站点，尚未打开记录。 / Could not verify site isolation.';return}

 const warning=document.createElement('div');warning.id='saveWarning';warning.hidden=true;warning.className='call';document.body.insertBefore(warning,root);
 native('status');
 try{await connect()}catch{fallback=true}
 try{
   const initial=await get();
   if(nativeHost()&&!currentClock)await new Promise(r=>setTimeout(r,160));
   e=makeEngine(initial);booted=true;
 }catch(err){
   root.innerHTML='<div class="pane gap"><h2>森时社区版 · Forestime Community</h2><p class="call">本地记录无法打开，未覆盖原文件。<br>Local records could not be opened. Nothing was replaced.</p>'+button('重新打开 · Retry',()=>location.reload())+button('导出原始备份 · Backup',async()=>{const value=await get();await saveFile('Forestime-Community-recovery.json',new Blob([JSON.stringify(value)],{type:'application/json'}))},'wide gap')+'</div>';return;
 }
 day=e.day();month=day.slice(0,7);e.tick();persist();render();checkDue();
 if(e.s.clockWarning){e.s.clockWarning=false;persist();toast(L('设备时间变化，已暂停，请核对本轮时长。','Clock changed. Check this paused session.'))}
 if(widget&&!sheet.open){widget=false;idea()}
 if(nativeHost()&&!e.s.settings.noticeAsked&&!sheet.open){
  e.s.settings.noticeAsked=true;persist();
  modal(L('到时提醒','Timer alerts'),'<p class="call">'+L('允许系统通知，锁屏时也能收到提醒。通知不会显示任务和日志正文。','Allow notifications for lock screen alerts. Your task and journal stay private.')+'</p>'+
   mainBtn(L('允许通知','Allow notifications'),()=>{closeSheet();native('permission')})+button(L('暂时不用','Not now'),()=>closeSheet(),'wide plain gap'));
 }
 const folder=pwaScope();
 if(folder)navigator.serviceWorker.register(new URL('sw.js',folder).href,{scope:folder.href}).catch(()=>toast(L('离线安装未完成','Could not enable offline mode')));
 setInterval(()=>{if(!document.hidden)tickTimer()},750);
}
const training=window.ForestTraining({$,L,english,esc,clock,header,field,button,tick,icon,modal,closeSheet,toast,ask,saveFile,
 native,nativeHost,platform:()=>platform,render,openPage,wp:()=>page,pick:pickPocket,engine:()=>e,coach});
start();
})();
