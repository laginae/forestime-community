// SPDX-License-Identifier: MPL-2.0
/* 森时 · 离线移动计时。浏览器、WebView 和 Node 使用同一份代码。
 * 时刻及长度均用毫秒。引擎只读写当前状态对象，调用方负责一次性持久化和替换系统提醒。
 */
(function (root, build) {
  'use strict';
  const api = build();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ForestEngine = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const MIN = 60000, HOUR = MIN * 60, TREE = MIN * 25, DAY = HOUR * 24;
  const MAX_TIME = 253402300799999;
  const number = Number.isSafeInteger;
  const time = x => number(x) && x >= 0 && x <= MAX_TIME;
  const object = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const str = (v, n) => typeof v === 'string' && v.length <= n;
  const idOK = x => str(x, 256) && x.length > 0 && !/[\0-\x1f]/.test(x);
  const cat = c => number(c) && c >= 0 && c < 4;
  const dur = d => number(d) && d >= 1000 && d <= 100 * HOUR;
  const text = v => typeof v === 'string' ? v.trim() : '';
  const pad = n => String(n).padStart(2, '0');
  const repeatTypes = ['once', 'daily', 'weekdays', 'weekly'];
  let seq = 0;
  function uid(prefix) {
    const key = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') :
      Date.now().toString(36) + '_' + (++seq).toString(36) + '_' + Math.random().toString(36).slice(2);
    return prefix + '_' + key;
  }
  function day(ms) {
    const d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function isDay(s) {
    return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && day(Date.parse(s + 'T12:00:00')) === s;
  }
  function planRows(input, old) {
    const values = typeof input === 'string' ? input.split(/\r\n|\n|\r/) : input;
    if (!Array.isArray(values)) return null;
    const rows = [], prev = new Map(), used = new Set();
    for (const p of old || []) {
      if (!prev.has(p.text)) prev.set(p.text, []);
      prev.get(p.text).push(p);
    }
    let size = 0;
    for (const v of values) {
      if (typeof v !== 'string' && !object(v)) return null;
      const t = text(typeof v === 'string' ? v : v.text);
      if (!t) continue;
      if ((size += t.length + 1) > 32001 || rows.length >= 1500) return null;
      const before = prev.get(t)?.shift();
      const explicit = object(v) && idOK(v.id);
      const id = explicit ? v.id : before?.id || uid('p');
      const prior = before?.id === id ? before : null;
      const item = {
        id: used.has(id) ? uid('p') : id, text:t,
        done:!!(v.done ?? prior?.done), cancelled:!!(v.cancelled ?? prior?.cancelled)
      };
      if (item.cancelled) item.done = false;
      used.add(item.id);
      rows.push(item);
    }
    return rows;
  }
  function emptyDraft() {
    return {name:'',category:0,project:'',plan:[],duration:TREE,mode:'countdown',groupId:''};
  }
  function cleanDraft(input, from) {
    if (!object(input)) return null;
    const d = {...from,...input};
    if (!str(d.name,512) || !str(d.project,256) || !cat(d.category) ||
        !['countdown','stopwatch'].includes(d.mode) || !dur(d.duration)) return null;
    const changed = text(d.name) !== text(from.name) || text(d.project) !== text(from.project);
    let groupId = idOK(d.groupId) ? d.groupId : '';
    if (changed && groupId === from.groupId) groupId = '';
    const plan = planRows(d.plan, changed ? null : from.plan);
    return plan && {name:d.name,category:d.category,project:d.project,plan,duration:d.duration,mode:d.mode,groupId};
  }
  function fresh() {
    return {version:1, timer:null, suspended:null, draft:emptyDraft(), records:[], spans:[],
      diary:{}, ideas:[], reminders:[], due:[], snoozed:[], legacy:{},
      settings:{diary:true,inherit:true,species:[0,1,2,3]}, revision:0, clockWarning:false};
  }
  function unique(arr,derived=false) {
    return Array.isArray(arr) && arr.every(v=>object(v)&&(idOK(v.id)||
      derived&&str(v.id,320)&&v.id.length>0&&!/[\0-\x1f]/.test(v.id))) && new Set(arr.map(v=>v.id)).size === arr.length;
  }
  function validPlan(rows) {
    return unique(rows) && rows.length <= 1500 && rows.every(r=>str(r.text,32000) &&
      typeof r.done === 'boolean' && (r.cancelled == null || typeof r.cancelled === 'boolean')) &&
      rows.reduce((n,r)=>n+r.text.length+1,0) <= 32001;
  }
  function validReminder(r) {
    return time(r.at) && str(r.text,2048) && !!r.text.trim() && typeof r.enabled === 'boolean' &&
      repeatTypes.includes(r.repeat) && (r.days == null || Array.isArray(r.days) && r.days.length <= 7 &&
        r.days.every(i=>number(i)&&i>=0&&i<7)) &&
      (r.repeat!=='weekly'||r.days?.length>0) && (r.wall == null || number(r.wall)&&r.wall>=0&&r.wall<DAY);
  }
  function validTimer(t) {
    return t == null || object(t) && idOK(t.id) && ['work','rest','delay'].includes(t.kind) &&
      ['running','paused','completed'].includes(t.status) && time(t.start) && time(t.anchor) &&
      time(t.elapsed) && time(t.deadline) && number(t.rev) && t.rev>=1 &&
      (t.mode==='stopwatch' ? t.kind==='work' && !t.deadline :
        t.mode==='countdown' && dur(t.duration) && t.elapsed<=t.duration &&
        (t.status!=='running'||t.deadline===t.anchor+t.duration-t.elapsed));
  }
  function validate(s) {
    if (!object(s) || s.version !== 1 || !object(s.settings) || !object(s.diary) ||
        !unique(s.records) || !unique(s.spans) || !unique(s.ideas) || !unique(s.reminders) ||
        !unique(s.due,true) || !unique(s.snoozed||[]) || !validTimer(s.timer) || !validTimer(s.suspended) ||
        !object(s.draft) || !validPlan(s.draft.plan) || !cleanDraft(s.draft,emptyDraft())) return false;
    if (s.suspended && (s.suspended.kind!=='work' || s.suspended.status!=='paused' ||
        !s.timer || s.timer.kind==='work')) return false;
    if (s.settings.species != null && (!Array.isArray(s.settings.species) || s.settings.species.length!==4 ||
        !s.settings.species.every(cat))) return false;
    for (const r of s.records) {
      if (!str(r.name,512) || !str(r.project,256) || !cat(r.category) || !str(r.result,64000) ||
          !time(r.start) || (r.end!=null && !time(r.end)) || !time(r.actual) ||
          !['active','finished','early'].includes(r.status) || !['countdown','stopwatch'].includes(r.mode) ||
          !validPlan(r.plan) || r.planned!=null && !time(r.planned) || r.groupId && !idOK(r.groupId)) return false;
    }
    for (const t of [s.timer,s.suspended]) {
      if(t?.kind==='work' && !s.records.some(r=>r.id===t.recordId)) return false;
    }
    let total=0;
    for(const x of s.spans) {
      if(!time(x.start)||!time(x.end)||x.end<=x.start||!['work','rest'].includes(x.kind) ||
        x.kind==='work'&&(!cat(x.category)||x.species!=null&&!cat(x.species)) ||
        x.recordId && !idOK(x.recordId) || x.project!=null&&!str(x.project,256)) return false;
      total+=x.end-x.start;
    }
    if (s.legacy != null) {
      if(!object(s.legacy))return false;
      for(const [date,x] of Object.entries(s.legacy)){
        if(!isDay(date)||!object(x)||!time(x.work)||!time(x.rest)||x.work>2*DAY||x.rest>2*DAY ||
            x.category!=null&&!cat(x.category) || x.project!=null&&!str(x.project,256) ||
            x.trees!=null && (!Array.isArray(x.trees)||x.trees.length>120||x.trees.some(v=>!object(v)||!cat(v.species)||!cat(v.category)))) return false;
        total+=x.work+x.rest;
      }
    }
    // 导入体积上限之外，再约束时段总长度，防止错误日期耗尽页面。
    if(total>130*366*DAY)return false;
    for (const [date,row] of Object.entries(s.diary)) {
      if (!isDay(date) || !object(row) || !Array.isArray(row.lines) || row.lines.length!==3 ||
          !row.lines.every(l=>str(l,32000)) || !['draft','skip','done'].includes(row.status) ||
          row.due!=null&&!time(row.due)) return false;
    }
    if (!s.ideas.every(x=>str(x.text,32000)&&typeof x.done==='boolean'&&time(x.at)) ||
        !s.reminders.every(validReminder))return false;
    return s.due.concat(s.snoozed||[]).every(x=>time(x.at)&&idOK(x.ruleId)&&str(x.text,2048));
  }
  function wallTime(at) {
    const d=new Date(at);
    return ((d.getHours()*60+d.getMinutes())*60+d.getSeconds())*1000+d.getMilliseconds();
  }
  function nextOccurrence(rule,after) {
    const d=new Date(after),wall=rule.wall??wallTime(rule.at);
    for(let k=0;k<=7;k++) {
      const a=new Date(d.getFullYear(),d.getMonth(),d.getDate()+k,0,0,0,wall);
      const i=a.getDay(),matches=rule.repeat==='daily'||(rule.repeat==='weekdays'&&i>=1&&i<=5)||
        (rule.repeat==='weekly'&&rule.days.includes(i));
      if(matches && a.getTime()>after)return a.getTime();
    }
    return null;
  }
  class Engine {
    constructor(saved,nowFn=Date.now,platform={}) {
      this.now=typeof nowFn==='function'?nowFn:Date.now;
      this.platform=platform||{};
      const initial=fresh();
      this.s=saved?{...initial,...saved,settings:{...initial.settings,...saved.settings}}:initial;
      if(saved&&!validate(this.s))throw new Error('Invalid Forestime mobile state');
    }
    static validate(s){return validate(s)}
    validate(s){return validate(s)}
    day(ms=this.now()){return day(ms)}
    _changed(){this.s.revision=(Number(this.s.revision)||0)+1;return true}
    _record(id){
      const list=this.s.records,last=list[list.length-1];
      return last?.id===id?last:list.find(r=>r.id===id);
    }
    _anchor(t,n) {
      t.anchor=n;t.deadline=t.mode==='stopwatch'?0:n+t.duration-t.elapsed;
      t.status='running';t.rev++;
      const {mono,boot}=this.platform;
      t.mono=typeof mono==='function'?mono():null;
      t.boot=typeof boot==='function'?boot():null;
    }
    _delta(t,n) {
      if(!t||t.status!=='running')return 0;
      let delta=n-t.anchor;
      if(t.mono!=null&&typeof this.platform.mono==='function'&&
         (t.boot==null||this.platform.boot?.()===t.boot)) {
        const elapsed=Math.round(this.platform.mono()-t.mono);
        if(Number.isFinite(elapsed)&&elapsed>=0)delta=elapsed;
      }
      return Math.max(0, Math.min(delta,t.mode==='stopwatch'?MAX_TIME:t.duration-t.elapsed));
    }
    elapsed(){
      const t=this.s.timer;
      return t?t.elapsed+this._delta(t,this.now()):0;
    }
    remaining(){
      const t=this.s.timer;
      return t&&t.mode!=='stopwatch'&&t.status!=='completed'?Math.max(0,t.duration-this.elapsed()):0;
    }
    _span(t,ms){
      if(!ms||t.kind==='delay')return null;
      const entry=t.recordId?this._record(t.recordId):null;
      const c=entry?entry.category:-1;
      return {id:t.id+'_'+t.rev,kind:t.kind,start:t.anchor,end:t.anchor+ms,recordId:entry?.id||'',
        category:c,project:entry?.project||'',species:this.s.settings.species[c]??0};
    }
    _flush(t,n){
      if(!t||t.status!=='running')return;
      const delta=this._delta(t,n),span=this._span(t,delta);
      if(span)this.s.spans.push(span);
      t.elapsed+=delta;t.anchor+=delta;t.rev++;
      if(t.kind==='work')this._record(t.recordId).actual=t.elapsed;
    }
    _finishRecord(t,n){
      if(t?.kind!=='work')return;
      const record=this._record(t.recordId);
      if(!record||record.status!=='active')return;
      record.end=Math.max(record.start,n);
      record.actual=t.elapsed;
      record.status=t.mode==='stopwatch'||t.elapsed>=t.duration?'finished':'early';
      this._inherit(record);
    }
    _finish(t,n) {
      if(!t||t.status==='completed')return false;
      this._flush(t,n);
      t.status='completed';t.end=t.mode==='countdown'&&t.elapsed>=t.duration?t.deadline:n;t.rev++;
      this._finishRecord(t,t.end);
      return this._changed();
    }
    _begin(kind,mode,duration,recordId,n) {
      const t={kind,mode,id:uid('t'),recordId:recordId||'',duration,elapsed:0,start:n,rev:0};
      this._anchor(t,n);
      this.s.timer=t;
      return t;
    }
    tick(){
      const s=this.s,t=s.timer,n=this.now();let changed=false;
      if(t?.status==='running') {
        const canCompare=t.mono!=null&&typeof this.platform.mono==='function'&&
            (t.boot==null||this.platform.boot?.()===t.boot);
        const diff=canCompare?Math.round(this.platform.mono()-t.mono):null;
        if(n<t.anchor-2000 || n<(this.lastObserved||0)-2000 ||
            (canCompare&&(!Number.isFinite(diff)||diff<0||Math.abs(diff-(n-t.anchor))>60000))) {
          // 手动改钟时，待用户核对再继续；不凭跳变补造时段。
          if(this.lastObserved>t.anchor){
            const accepted=Math.min(this.lastObserved-t.anchor,t.mode==='stopwatch'?MAX_TIME:t.duration-t.elapsed);
            const span=this._span(t,accepted);
            if(span)s.spans.push(span);
            t.elapsed+=accepted;t.anchor+=accepted;
          }
          t.status='paused';t.rev++;s.clockWarning=true;changed=true;
        } else if(t.mode!=='stopwatch'&&this._delta(t,n)+t.elapsed>=t.duration){
          this._finish(t,n);changed=true;
        } else if(t.kind==='work'){
          this._record(t.recordId).actual=t.elapsed+this._delta(t,n);
        }
      }
      this.lastObserved=n;
      for(const r of s.reminders){
        if(!r.enabled||r.at>n)continue;
        const id=r.id+'_'+(r.rev||0)+'_'+r.at;
        if(!s.due.some(x=>x.id===id))s.due.push({id,ruleId:r.id,at:r.at,text:r.text});
        const next=r.repeat==='once'?null:nextOccurrence(r,n);
        if(next)r.at=next;else r.enabled=false;
        changed=true;
      }
      for(let i=s.snoozed.length-1;i>=0;i--){
        const item=s.snoozed[i];
        if(item.at<=n){s.due.push(item);s.snoozed.splice(i,1);changed=true}
      }
      if(changed){s.due.sort((a,b)=>a.at-b.at);this._changed()}
      return changed;
    }
    _inherit(record) {
      if(!this.s.settings.inherit)return;
      const held=this.s.inheritance;
      if(held&&held.manual||held&&!held.manual&&held.stamp!==JSON.stringify(this.s.draft))return;
      const resolved=new Set();
      if(record.groupId)for(const r of this.s.records)if(r.groupId===record.groupId)
        for(const item of r.plan)if(item.done||item.cancelled)resolved.add(item.id);
      const draft={name:record.name,project:record.project,category:record.category,
        plan:record.plan.filter(x=>!x.done&&!x.cancelled&&!resolved.has(x.id)).map(x=>({...x})),
        duration:record.planned||this.s.draft.duration||TREE,mode:record.mode,groupId:record.groupId||record.id};
      this.s.draft=draft;
      this.s.inheritance={id:record.id,stamp:JSON.stringify(draft)};
    }
    setDraft(patch){
      const next=cleanDraft(patch,this.s.draft);
      if(!next)return false;
      if(JSON.stringify(next)===JSON.stringify(this.s.draft))return true;
      this.s.draft=next;this.s.inheritance={manual:true};return this._changed();
    }
    _opening(date,n){
      if(!this.s.settings.diary)return;
      const row=this.s.diary[date];
      if(!row)this.s.diary[date]={status:'draft',lines:['','',''],due:n,started:true};
      else if(row.status==='draft'&&!row.started&&!row.due){row.started=true;row.due=n}
    }
    start(input){
      this.tick();
      const s=this.s,n=this.now();
      if(s.timer?.kind==='work'&&s.timer.status!=='completed')return false;
      const draft=cleanDraft(input??s.draft,s.draft);
      if(!draft)return false;
      this._flush(s.timer,n);
      if(s.suspended)this._finishRecord(s.suspended,s.suspended.anchor);
      s.suspended=null;
      const id=uid('r'),groupId=draft.groupId||uid('g');
      const entry={id,groupId,name:text(draft.name),project:text(draft.project),category:draft.category,
        mode:draft.mode,start:n,end:null,status:'active',planned:draft.mode==='stopwatch'?0:draft.duration,
        actual:0,result:'',plan:draft.plan,startedPlan:draft.plan.map(x=>({...x}))};
      s.records.push(entry);
      this._begin('work',draft.mode,draft.duration,id,n);
      s.draft={...emptyDraft(),category:entry.category,duration:draft.duration,mode:draft.mode};
      s.inheritance=null;this._opening(day(n),n);this._changed();return entry;
    }
    pause(){
      this.tick();const t=this.s.timer;
      if(t?.status!=='running')return false;
      this._flush(t,this.now());t.status='paused';return this._changed();
    }
    resume(){
      const t=this.s.timer;
      if(t?.status!=='paused')return false;
      const n=this.now();this._anchor(t,n);
      if(t.kind==='work')this._opening(day(n),n);
      return this._changed();
    }
    extend(ms=5*MIN){
      this.tick();const t=this.s.timer;
      if(!t||t.mode==='stopwatch'||t.status==='completed'||!dur(ms)||!dur(t.duration+ms))return false;
      t.duration+=ms;t.deadline+=ms;t.rev++;return this._changed();
    }
    finish(){
      this.tick();
      return this._finish(this.s.timer,this.now());
    }
    _break(kind,ms){
      if(!dur(ms))return false;
      this.tick();const n=this.now(),s=this.s,t=s.timer;
      if(t?.kind==='work'&&t.status!=='completed'){
        if(kind==='delay')return false;
        this._flush(t,n);t.status='paused';s.suspended=t;
        this._inherit(this._record(t.recordId));
      }else this._flush(t,n);
      this._begin(kind,'countdown',ms,'',n);return this._changed();
    }
    rest(ms=5*MIN){return this._break('rest',ms)}
    delay(ms=5*MIN){return this._break('delay',ms)}
    resumeWork(){
      this.tick();const s=this.s;
      if(!s.suspended)return false;
      this._flush(s.timer,this.now());
      s.timer=s.suspended;s.suspended=null;
      return this.resume();
    }
    reset(){
      this.tick();const s=this.s,n=this.now();
      if(!s.timer&&!s.suspended)return false;
      this._flush(s.timer,n);this._finishRecord(s.timer,n);
      if(s.suspended)this._finishRecord(s.suspended,s.suspended.anchor);
      s.suspended=null;s.timer=null;return this._changed();
    }
    dismiss(){
      if(this.s.timer?.status!=='completed')return false;
      if(this.s.suspended){
        this.s.timer=this.s.suspended;this.s.suspended=null;
      }else this.s.timer=null;
      return this._changed();
    }
    edit(id,patch){
      const r=this._record(id);
      if(!r||!object(patch))return false;
      const next={...r};
      for(const [key,n] of [['name',512],['project',256],['result',64000]]){
        if(key in patch){if(!str(patch[key],n))return false;next[key]=patch[key]}
      }
      if('category' in patch){if(!cat(patch.category))return false;next.category=patch.category}
      if('plan' in patch){next.plan=planRows(patch.plan,r.plan);if(!next.plan)return false}
      if(next.name!==r.name||next.project!==r.project){
        if(this.s.records.some(x=>x!==r&&x.groupId===r.groupId))next.groupId=uid('g');
      }
      for(const span of this.s.spans)if(span.recordId===id&&span.kind==='work'){
        if(r.category!==next.category){span.category=next.category;span.species=this.s.settings.species[next.category]}
        if(r.project!==next.project)span.project=next.project;
      }
      Object.assign(r,next);
      const source=this._record(this.s.inheritance?.id);
      if(source&&(source.id===id||source.groupId===r.groupId))this._inherit(source);
      return this._changed();
    }
    removeRecord(id){
      const r=this._record(id);
      if(!r||r.status==='active')return false;
      // 到时卡尚未关闭时删除已结束的文字记录，不可让下一次恢复指向已不存在的轮次。
      if(this.s.timer?.recordId===id&&this.s.timer.status==='completed')this.s.timer=null;
      this.s.records=this.s.records.filter(x=>x!==r);
      for(const span of this.s.spans)if(span.recordId===id)span.recordId='';
      for(const old of Object.values(this.s.legacy)){
        for(const tree of old.trees||[])if(tree.recordId===id)tree.recordId='';
      }
      if(this.s.inheritance?.id===id){
        if(this.s.inheritance.stamp===JSON.stringify(this.s.draft))this.s.draft=emptyDraft();
        this.s.inheritance=null;
      }
      return this._changed();
    }
    journal(date,lines,action='done'){
      if(!isDay(date)||!['skip','done','draft','later'].includes(action))return false;
      const row=this.s.diary[date];
      lines=lines??row?.lines??['','',''];
      if(!Array.isArray(lines)||lines.length!==3||!lines.every(x=>str(x,32000)))return false;
      if(action==='done'&&!lines.some(x=>x.trim()))return false;
      this.s.diary[date]={...row,lines:lines.slice(),status:action==='later'?'draft':action,
        due:action==='later'?this.now()+HOUR:0,started:!!row?.started||action!=='draft'};
      return this._changed();
    }
    prompt(){
      if(!this.s.settings.diary)return '';
      const now=this.now(),diary=this.s.diary;
      return Object.keys(diary).filter(k=>diary[k].status==='draft'&&(diary[k].due>0||now===0)&&diary[k].due<=now)
        .sort((a,b)=>diary[a].due-diary[b].due)[0]||'';
    }
    idea(body,id,done){
      const old=this.s.ideas.find(v=>v.id===id);
      if(id&&!old)return false;
      body=body??old?.text;
      if(!str(body,32000)||!body.trim())return false;
      const item=old||{id:uid('i'),at:this.now()};
      item.text=body;item.done=!!(done??old?.done);
      if(!old)this.s.ideas.push(item);
      this._changed();return item;
    }
    removeIdea(id){
      const i=this.s.ideas.findIndex(x=>x.id===id);
      if(i<0)return false;
      this.s.ideas.splice(i,1);return this._changed();
    }
    remind(rule){
      if(!object(rule))return false;
      const old=this.s.reminders.find(v=>v.id===rule.id);
      const next={repeat:'once',enabled:true,...old,...rule,id:old?.id||uid('a'),rev:(old?.rev||0)+1};
      if(!time(next.at))return false;
      next.text=text(next.text);
      next.wall=old&&old.at===next.at&&old.wall!=null?old.wall:wallTime(next.at);
      if(!next.days?.length)next.days=[new Date(next.at).getDay()];
      if(!validReminder(next))return false;
      const n=this.now(),weekday=new Date(next.at).getDay();
      if(next.enabled){
        if(next.repeat==='once'&&next.at<=n)return false;
        if(next.at<=n||next.repeat==='weekly'&&!next.days.includes(weekday)||
           next.repeat==='weekdays'&&(weekday===0||weekday===6)){
          next.at=nextOccurrence(next,Math.max(n,next.at));
        }
      }
      if(old){
        if(!next.enabled)this._removeAlerts(next.id);
        Object.assign(old,next);
      }else this.s.reminders.push(next);
      this._changed();return old||next;
    }
    _removeAlerts(id){
      this.s.due=this.s.due.filter(x=>x.ruleId!==id);
      this.s.snoozed=this.s.snoozed.filter(x=>x.ruleId!==id);
    }
    removeReminder(id){
      const i=this.s.reminders.findIndex(x=>x.id===id);
      if(i<0)return false;
      this.s.reminders.splice(i,1);this._removeAlerts(id);return this._changed();
    }
    ack(id,snoozeMs=0){
      const i=this.s.due.findIndex(x=>x.id===id);
      if(i<0||snoozeMs!==0&&!dur(snoozeMs))return false;
      const item=this.s.due.splice(i,1)[0];
      if(snoozeMs)this.s.snoozed.push({...item,id:uid('z'),at:this.now()+snoozeMs});
      return this._changed();
    }
    alarms(){
      const s=this.s,t=s.timer,rows=[];
      if(t?.status==='running'&&t.mode==='countdown')rows.push({id:t.id+'_'+t.rev,at:t.deadline,kind:t.kind==='work'?'focus':t.kind});
      if(s.settings.diary)for(const date of Object.keys(s.diary)){
        const e=s.diary[date];
        if(e.status==='draft'&&e.due>this.now())rows.push({id:'d_'+date+'_'+e.due,at:e.due,kind:'diary'});
      }
      for(const r of s.reminders)if(r.enabled)rows.push({id:r.id+'_'+(r.rev||0)+'_'+r.at,at:r.at,kind:'reminder'});
      for(const r of s.snoozed)rows.push({id:r.id,at:r.at,kind:'reminder'});
      return rows.sort((a,b)=>a.at-b.at);
    }
    stats(project){
      const s=this.s,t=s.timer,at=this.now();
      const current=t?.status==='running'?this._span(t,this._delta(t,at)):null;
      // 没有额外重叠时只投影未封口的最后一段。修改标签、暂停、到期、换项目或时区后重建。
      const zone=new Date(at).getTimezoneOffset(),old=this.summary;
      if(!old || old.project!==project || old.revision!==s.revision || old.zone!==zone ||
         old.spans!==s.spans || old.legacy!==s.legacy || old.length!==s.spans.length){
        const base=statistics(s,null,project);
        this.summary={base,project,revision:s.revision,zone,spans:s.spans,legacy:s.legacy,length:s.spans.length};
      }
      const {base}=this.summary;
      if(!current)return base.view;
      return statistics(s,current,project,current.start>=base.until?base:null).view;
    }
  }
  Engine.TREE=TREE;
  Engine.day=day;
  // 对同一瞬间只结算一份。与桌面 WorkTimeline.Choose 一致，工作优先，
  // 同类取最早开始的会话，再以稳定 id 排序。原始任务和原时段始终保留。
  function intervals(spans,consume) {
    const sorted=spans.filter(x=>x.end>x.start).sort((a,b)=>
      a.start-b.start || (a.id===b.id?0:a.id<b.id?-1:1));
    const ends=sorted.map(x=>x.end).sort((a,b)=>a-b);
    const queues=[[],[]],head=[0,0];
    let i=0,j=0,workCount=0;
    const workEnd=sorted.filter(x=>x.kind==='work').map(x=>x.end).sort((a,b)=>a-b);
    let wi=0;
    while(i<sorted.length||j<ends.length) {
      const now=Math.min(sorted[i]?.start??Infinity,ends[j]??Infinity);
      while(i<sorted.length&&sorted[i].start===now){
        const x=sorted[i++],type=x.kind==='work'?0:1;
        queues[type].push(x);
        if(!type)workCount++;
      }
      while(j<ends.length&&ends[j]===now)j++;
      while(wi<workEnd.length&&workEnd[wi]===now){wi++;workCount--}
      for(const type of [0,1]){
        const q=queues[type];
        while(head[type]<q.length&&q[head[type]].end<=now)head[type]++;
      }
      const winner=queues[0][head[0]]||queues[1][head[1]];
      const until=Math.min(sorted[i]?.start??Infinity,ends[j]??Infinity);
      if(winner&&until>now&&Number.isFinite(until))consume(winner,now,until,workCount);
    }
  }
  function statistics(s,current,project,base) {
    const past=base?.view;
    const view=past?{...past,trees:past.trees.slice(),days:{...past.days},categories:past.categories.slice()}:
      {work:0,rest:0,carry:0,globalCarry:0,trees:[],days:{},categories:[0,0,0,0],
      overlaps:0,unlocated:0,globalCount:0};
    const visible=pid=>project==null||pid===project;
    function obtain(date) {
      const row=past?.days[date];
      if(row&&row===view.days[date]){
        view.days[date]={...row,trees:row.trees.slice(),hours:row.hours.slice(),
          restHours:row.restHours.slice(),categories:row.categories.slice()};
      }
      return view.days[date]||(view.days[date]={day:date,work:0,rest:0,trees:[],hours:Array(24).fill(0),
        restHours:Array(24).fill(0),categories:[0,0,0,0],unlocated:0,overlaps:0});
    }
    let carry=past?.globalCarry||0,shares=new Map(base?.shares),records=new Set(base?.records),until=base?.until||0;
    function apply(span,date,hour,amount,at,legacy,overlap) {
      const pid=span.project||'',shown=visible(pid),row=shown?obtain(date):null;
      if(span.kind==='rest'){
        if(shown){row.rest+=amount;view.rest+=amount;if(hour!==null)row.restHours[hour]+=amount}
        return;
      }
      const category=cat(span.category)?span.category:0,recordId=span.recordId||'';
      if(shown){
        view.work+=amount;row.work+=amount;
        row.categories[category]+=amount;view.categories[category]+=amount;
        if(hour===null){row.unlocated+=amount;view.unlocated+=amount}
        else row.hours[hour]+=amount;
        if(overlap){view.overlaps+=amount;row.overlaps+=amount}
      }
      let consumed=0;
      while(consumed<amount){
        const chunk=Math.min(amount-consumed,TREE-carry);
        shares.set(pid,(shares.get(pid)||0)+chunk);
        if(recordId)records.add(recordId);
        consumed+=chunk;carry+=chunk;
        if(carry!==TREE)continue;
        const prior=legacy?.trees?.[legacy.next++];
        const moment=at==null?null:at+consumed;
        // 原日期缺失时不为旧树捏造时分。正好在午夜完成归入次日。
        const planted=moment==null?date:day(moment);
        if(project==null||shares.has(project)){
          const tree={index:view.globalCount,at:moment,day:planted,recordId:prior?.recordId||recordId,
            category:prior?.category??category,species:prior?.species??span.species??category,
            project:prior?.project??pid,recordIds:Array.from(records),
            shares:Array.from(shares,([project,ms])=>({project,ms}))};
          view.trees.push(tree);obtain(planted).trees.push(tree);
        }
        view.globalCount++;carry=0;shares=new Map();records=new Set();
      }
    }
    if(!base)for(const date of Object.keys(s.legacy||{}).sort()){
      const row=s.legacy[date];
      if(row.work){
        apply({...row,kind:'work'},date,null,row.work,null,{trees:row.trees,next:0},false);
        // 日汇总的原四类工时仍可按类显示。只在总量吻合时采用，零头按累计毫秒分配。
        if(visible(row.project||'')&&Array.isArray(row.workTicks)&&row.workTicks.length===4){
          const ticks=row.workTicks.map(Number),sum=ticks.reduce((a,b)=>a+b,0);
          if(ticks.every(v=>number(v)&&v>=0)&&Math.floor(sum/10000)===row.work){
            const assigned=obtain(date).categories;
            assigned[row.category??0]-=row.work;view.categories[row.category??0]-=row.work;
            let prefix=0;
            ticks.forEach((v,i)=>{
              const ms=Math.floor((prefix+v)/10000)-Math.floor(prefix/10000);
              assigned[i]+=ms;view.categories[i]+=ms;prefix+=v;
            });
          }
        }
      }
      if(row.rest)apply({...row,kind:'rest'},date,null,row.rest,null,null,false);
    }
    const spans=base?[current]:current?s.spans.concat(current):s.spans;
    intervals(spans,(span,start,end,workCount)=>{
      until=end;
      for(let pos=start;pos<end;){
        const t=new Date(pos),hour=t.getHours();
        const cut=Math.min(end,pos+HOUR-(t.getMinutes()*MIN+t.getSeconds()*1000+t.getMilliseconds()));
        apply(span,day(pos),hour,cut-pos,pos,null,workCount>1);
        pos=cut;
      }
    });
    view.globalCarry=carry;
    view.carry=project==null?carry:shares.get(project)||0;
    return {view,shares,records,until};
  }
  return Engine;
});
