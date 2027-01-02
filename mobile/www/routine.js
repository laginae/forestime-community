// SPDX-License-Identifier: MPL-2.0
// Offline transport for built-in movements only. No free text, work state, or device credentials.
(function(w){
'use strict';
const moves=new Map(w.ForestMoves.map(x=>[x.id,x])),tracks=w.ForestTracks;
const DAY=86400000,LIMIT=512*1024,DATA='ftc.v1.exercise.v1';
const SAVED='ftc.v1.exercise.rollback.1',ARCHIVE=10*1024*1024;
const budgets=[45,60,180,300,600,900,1500],gaps=[5,10,15,20,30,45,60];
const hex=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
const check=valid=>{if(!valid)throw Error('exercise-format')};
const unique=(xs,fn)=>new Set(xs.map(fn)).size===xs.length;
const list=(xs,max,min=1)=>Array.isArray(xs)&&int(xs.length,min,max);
const outcomes=['done','partial','watched','skipped','interrupted','pending'];
function validateSteps(lines,result){
 check(list(lines,6));
 for(const x of lines){
  check(shape(x,result?['id','v','n','seconds','played','skipped']:['id','v','n','seconds'])&&x.v===1&&int(x.n,1,3));
  check(moves.has(x.id)&&tracks[x.id]?.seconds.includes(x.seconds));
  if(result)check(int(x.played,0,x.n)&&int(x.skipped,0,x.n-x.played));
 }
 check(unique(lines,s=>s.id));
}
function total(p){return 4+7+(p.steps.length-1)*12+p.steps.reduce((n,x)=>n+x.seconds*x.n+(x.n-1)*p.rest,0)}
const sets=steps=>steps.reduce((n,x)=>n+x.n,0);
function validatePlan(p,version=p?.rev===undefined?1:2){
 const keys=['id','stamp','day','when','budget','rest','steps'];
 check(version===1||version===2);
 if(version===2){keys.push('rev','edition');check(int(p?.rev,1,2147483647)&&hex(p.edition))}
 check(shape(p,keys)&&hex(p.id)&&hex(p.stamp)&&iso(p.day));
 check(['next','date','week'].includes(p.when)&&budgets.includes(p.budget)&&gaps.includes(p.rest));
 validateSteps(p.steps,false);check(total(p)<=p.budget);
}
function validateEvent(r){
 check(shape(r,['eventId','planId','stamp','started','ended','offset','playedMs','steps','outcome','confirmed','minutes']));
 check(hex(r.eventId)&&((hex(r.planId)&&hex(r.stamp))||(r.planId===''&&r.stamp==='')));
 check(int(r.started,1,253402214400000)&&int(r.ended,r.started,r.started+DAY)&&int(r.offset,-840,840));
 validateSteps(r.steps,true);
 const cap=r.steps.reduce((v,x)=>v+x.n*x.seconds*1000,0);
 check(int(r.playedMs,0,Math.min(cap,r.ended-r.started+2000))&&outcomes.includes(r.outcome));
 const count=sets(r.steps),practiced=r.outcome==='done'||r.outcome==='partial';
 check(int(r.confirmed,0,practiced?count:0)&&(r.outcome!=='done'||r.confirmed===count));
 check(r.minutes===null||(practiced&&int(r.minutes,1,1440)));
}
function validateDays(days,from,through){
 if(from!==undefined)check(iso(from)&&iso(through)&&from<=through&&Date.parse(through)-Date.parse(from)<366*DAY);
 check(list(days,366,from===undefined?1:0));
 for(const d of days){
  check(shape(d,['day','done','partial','minutes','timed'])&&iso(d.day)&&int(d.done,0,1e6)&&int(d.partial,0,1e6));
  if(from!==undefined)check(d.day>=from&&d.day<=through);
  check(d.done+d.partial>0&&int(d.timed,0,d.done+d.partial)&&int(d.minutes,d.timed,d.timed*1440));
 }
 check(unique(days,d=>d.day));
}
function read(bytes){
 if(bytes[0]===80&&bytes[1]===75||bytes.length>ARCHIVE)return null;
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),doc=JSON.parse(text);
 if(!doc?.kind)return null;
 // No value in this interchange format needs escapes or punctuation inside a string.
 check(!text.includes('\\')&&(doc.v===1||doc.v===2));
 check(doc.kind==='forestime.exercise.backup'||bytes.length<=LIMIT);
 let names=0;
 JSON.parse(text,(key,value)=>{if(value&&!Array.isArray(value)&&typeof value==='object')names+=Object.keys(value).length;return value});
 check(names===(text.match(/:/g)||[]).length);
 if(doc.kind==='forestime.training'){
  check(shape(doc,['kind','v','plans'])&&list(doc.plans,64));doc.plans.forEach(x=>validatePlan(x,doc.v));check(unique(doc.plans,p=>p.id));
 }else if(doc.kind==='forestime.activity.days'){
  if(doc.v===1){check(shape(doc,['kind','v','days']));validateDays(doc.days)}
  else{check(shape(doc,['kind','v','from','through','days']));check(iso(doc.from));validateDays(doc.days,doc.from,doc.through)}
 }else if(doc.kind==='forestime.exercise.backup'){
  check(doc.v===1&&shape(doc,['kind','v','plans','rows','desktop']));
  archiveData(doc);
 }else throw Error('exercise-direction');
 return doc;
}
function feedback(rows){
 check(list(rows,128));rows.forEach(validateEvent);check(unique(rows,r=>r.eventId));
 const text=JSON.stringify({kind:'forestime.activity',v:1,entries:rows});
 check(new TextEncoder().encode(text).length<=LIMIT);return text;
}
const fresh=()=>({v:1,plans:[],rows:[],desktop:[],scene:2,voice:false,auto:false,accepted:false});
function safe(data){
 check(shape(data,['v','plans','rows','desktop','scene','voice','auto','accepted'])&&data.v===1&&
  int(data.scene,0,3)&&[data.voice,data.auto,data.accepted].every(v=>typeof v==='boolean'));
 check(list(data.plans,256,0)&&list(data.rows,2048,0)&&list(data.desktop,366,0));
 data.plans.forEach(x=>validatePlan(x));data.rows.forEach(validateEvent);
 if(data.desktop.length)validateDays(data.desktop);
 check(unique(data.plans,x=>x.id)&&unique(data.rows,x=>x.eventId));return data;
}
function archiveData(data){
 const {plans,rows,desktop}=data;
 safe({...fresh(),plans,rows,desktop});
 return {plans,rows,desktop};
}
function backup(data){
 const value=JSON.stringify({kind:'forestime.exercise.backup',v:1,...archiveData(data)});
 check(new TextEncoder().encode(value).length<=ARCHIVE);
 return value;
}
// A summary has an explicit coverage interval in v2. Empty, complete intervals clear previous rows.
function replaceDays(existing,packet){
 if(packet.v===1)return packet.days.slice().sort((a,b)=>b.day.localeCompare(a.day));
 check(iso(packet.from));validateDays(packet.days,packet.from,packet.through);
 const next=existing.filter(x=>x.day<packet.from||x.day>packet.through).concat(packet.days);
 if(next.length)validateDays(next);
 return next.sort((a,b)=>b.day.localeCompare(a.day));
}
function open(){
 let data=fresh(),before=null,damaged=false;
 const load=()=>{
  try{before=localStorage.getItem(DATA);data=before===null?fresh():safe(JSON.parse(before));damaged=false}
  catch{damaged=true;data=fresh()}
 };
 load();
 return {
  get value(){return data},get damaged(){return damaged},
  update(patch){
   if(damaged)throw Error('store');
   const next=safe({...data,...patch}),text=JSON.stringify(next);
   if(localStorage.getItem(DATA)!==before){load();throw Error('changed')}
   localStorage.setItem(DATA,text);before=text;data=next;
  },
  get canUndo(){try{return !!localStorage.getItem(SAVED)}catch{return false}},
  rollback(){return read(new TextEncoder().encode(localStorage.getItem(SAVED)||''))},
  restore(packet){
   const next=archiveData(packet);
   if(localStorage.getItem(DATA)!==before){load();throw Error('changed')}
   // Only explicit restores replace exercise rows. Settings, permission flags and work records stay local.
   const old=localStorage.getItem(SAVED),save=damaged?before:backup(data);
   const updated=safe({...data,...next});
   try{
    if(save!==null)localStorage.setItem(SAVED,save);
    const text=JSON.stringify(updated);
    localStorage.setItem(DATA,text);before=text;data=updated;damaged=false;
   }catch(err){
    try{if(old===null)localStorage.removeItem(SAVED);else localStorage.setItem(SAVED,old)}catch{}
    throw err;
   }
  },
  dropRollback(){localStorage.removeItem(SAVED)},
  reload:load
 };
}
function timeline(plan){
 const result=[],add=(stage,i,n,sec)=>result.push({stage,i,n,sec,id:plan.steps[i].id});
 add('prepare',0,1,4);
 plan.steps.forEach((line,i)=>{
  if(i)add('change',i,1,12);
  for(let n=1;n<=line.n;n++){
   if(n>1)add('rest',i,n,plan.rest);
   add('move',i,n,line.seconds);
  }
 });
 const i=plan.steps.length-1;add('settle',i,plan.steps[i].n,7);
 return result;
}
function start(plan,now=Date.now()){
 const eventId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 return {eventId,planId:plan.id||'',stamp:plan.stamp||'',started:now,ended:now,offset:-new Date(now).getTimezoneOffset(),playedMs:0,
   steps:plan.steps.map(x=>({...x,played:0,skipped:0})),outcome:'interrupted',confirmed:0,minutes:null};
}
// Expanding a short clip back onto its source time keeps setup and cool-down at the original pace.
function source(x,sec){
 const m=tracks[x.id],end=x.seconds-m.exit;
 if(sec<=m.prep)return sec;
 if(sec>=end)return Math.min(m.raw,m.raw+sec-x.seconds);
 return m.prep+(sec-m.prep)*(m.raw-m.prep-m.exit)/(end-m.prep);
}
function planState(p,today){
 if(p.day>today)return 'future';
 if(p.when==='date'&&p.day<today)return 'past';
 if(p.when==='week'){
  const start=Date.parse(p.day);
  if(Date.parse(today)>start+(6-(new Date(start).getUTCDay()+6)%7)*DAY)return 'past';
 }
 return 'current';
}
function rank(p,today,rest){
 const state=planState(p,today);
 if(state==='past')return 5;
 if(state==='future')return 4;
 return p.when==='date'?0:p.when==='next'?(rest?1:3):2;
}
function attemptKey(p){
 return (p.planId||p.id)+'|'+p.stamp+'|'+p.steps.map(s=>[s.id,s.v,s.n,s.seconds].join(':')).join(',');
}
function recommend(plans,rows,today,room,onBreak){
 const seen=new Set(rows.filter(r=>r.planId).map(attemptKey));
 return plans.filter(p=>rank(p,today,onBreak)<=2&&total(p)*1000<=room&&!seen.has(attemptKey(p)))
   .sort((a,b)=>rank(a,today,onBreak)-rank(b,today,onBreak)||a.day.localeCompare(b.day))[0]||null;
}
function compare(old,p){
 if(!old)return 'new';
 if(old.rev&&(!p.rev||p.rev<old.rev))return 'old';
 const same=old.stamp===p.stamp&&old.day===p.day&&old.when===p.when&&old.budget===p.budget&&old.rest===p.rest&&
  old.steps.length===p.steps.length&&old.steps.every((s,i)=>['id','v','n','seconds'].every(k=>s[k]===p.steps[i][k]));
 if(old.rev===p.rev&&old.edition===p.edition&&same)return 'same';
 if(old.rev&&old.rev===p.rev&&old.edition===p.edition&&!same)return 'invalid';
 return old.rev&&p.rev&&p.rev>old.rev?'newer':'compare';
}
function merge(saved,proposals,accepted=false){
 const updated=saved.slice();
 for(const p of proposals){
  const at=updated.findIndex(old=>old.id===p.id);
  validatePlan(p);
  const state=compare(updated[at],p);
  if(state==='new')updated.push(p);
  else if(state==='newer'||state==='compare'&&accepted)updated[at]=p;
  else if(state!=='same')throw Error('revision');
 }
 check(updated.length<=256);return updated;
}
w.ForestRoutine={attemptKey,planState,rank,recommend,compare,replaceDays,backup,moves,tracks,sets,total,read,merge,feedback,open,validateEvent,validatePlan,timeline,start,source,outcomes,DATA};
})(window);
