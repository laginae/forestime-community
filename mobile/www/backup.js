// SPDX-License-Identifier: MPL-2.0
'use strict';
// 文件只在本机处理。Windows interval ticks 读作十进制字符串，避免 JSON 数字转换损失最后几位。
(function(root){
const MiB=1048576,offset=621355968000000000n,E=root.ForestEngine;
const enc=s=>new TextEncoder().encode(s);
const unpack=s=>new TextDecoder('utf-8',{fatal:true}).decode(s);
const pairs=m=>Array.from(m,([Key,Value])=>({Key,Value}));
const entries=a=>Array.isArray(a)?a.map(x=>[x.Key,x.Value]):Object.entries(a||{});
const dict=a=>new Map(entries(a));
function check(test){if(!test)throw Error('文件内容或版本不受支持。 / Invalid or unsupported backup.')}
function parse(s){
 let depth=0,slash=false,quote=false;
 for(const c of s){
   if(slash){slash=false;continue}
   if(c==='\\'&&quote){slash=true;continue}
   if(c==='"')quote=!quote;
   else if(!quote){if(c==='{'||c==='[')depth++;if(c==='}'||c===']')depth--;check(depth<=48&&depth>=0)}
 }
 const raw=s.replace(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,v=>/^\d{16,20}$/.test(v)?'"'+v+'"':v);
 return JSON.parse(raw,(k,v)=>{check(!['__proto__','constructor','prototype'].includes(k));return v});
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc(a){let n=-1;for(const b of a)n=crcTable[(n^b)&255]^(n>>>8);return (n^-1)>>>0}
function unzip(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=i=>view.getUint32(i,true),w=i=>view.getUint16(i,true);
 let x=bytes.length-22;while(x>=0&&x>=bytes.length-65557&&u(x)!==0x06054b50)x--;
 check(x>=0&&u(x)===0x06054b50&&w(x+4)===0&&w(x+6)===0&&w(x+10)<=4&&w(x+8)===w(x+10));
 const files={},limits={'manifest.json':.5,'state.json':32,'three-lines.json':16,'home-state.json':8};
 let p=u(x+16);check(p+u(x+12)===x);
 for(let i=0;i<w(x+10);i++){
  check(u(p)===0x02014b50&&!(w(p+8)&1));
  const len=w(p+28),name=unpack(bytes.subarray(p+46,p+46+len)),size=u(p+24),compressed=u(p+20),method=w(p+10),pos=u(p+42);
  check(Object.hasOwn(limits,name)&&!Object.hasOwn(files,name)&&size>0&&size<=limits[name]*MiB&&[0,8].includes(method));
  check(u(pos)===0x04034b50&&w(pos+8)===method&&unpack(bytes.subarray(pos+30,pos+30+w(pos+26)))===name);
  const start=pos+30+w(pos+26)+w(pos+28);check(start+compressed<=u(x+16));
  const input=bytes.subarray(start,start+compressed),out=method?fflate.inflateSync(input,{out:new Uint8Array(size+1)}):input;
  check(out.length===size&&crc(out)===u(p+16));files[name]=out;
  p+=46+len+w(p+30)+w(p+32);
 }
 check(p===x&&files['state.json']&&files['manifest.json']);
 const manifest=parse(unpack(files['manifest.json']));check(manifest.App==='Forestime'&&manifest.Format===1);
 return files;
}
function time(dt){
 if(dt==null)return null;
 const m=/^\/Date\((-?\d+)(?:[-+]\d{4})?\)\/$/.exec(dt.DateTime||dt);
 return m?Number(m[1]):Date.parse(dt);
}
function fromTicks(v){
 check(/^\d{1,19}$/.test(String(v)));return Number((BigInt(v)-offset)/10000n);
}
function fromDesktop(a,diary){
 check(a.Version===1&&a.Work&&Array.isArray(a.Work.Trees)&&Array.isArray(a.Notebook?.Entries||[]));
 const s=new E().s,w=a.Work,b=a.ProjectBook||{},P=dict(b.SessionToProject),N=dict(b.NoteToSession),S=dict(b.SpanToSession);
 check(!b.Schema||b.Schema===1);
 const projects=new Map((b.Projects||[]).map(x=>[x.Id,x.Name]));
 const pid=(note,span)=>projects.get(P.get(S.get(span)||N.get(note)))||'';
 if(Array.isArray(w.SpeciesForCategory))s.settings.species=w.SpeciesForCategory;
 const cat=n=>Number.isInteger(n)&&n>=0&&n<=3?n:0;
 for(const n of a.Notebook?.Entries||[]){
  if(n.Mode===1)continue;
  const plan=(n.Plan||'').split(/\r?\n/).concat(n.additions||[]).filter(Boolean).map((text,i)=>({id:'p'+i+'-'+n.Id,text,done:(n.checkedItems||[]).includes(i),cancelled:(n.cancelledItems||[]).includes(i)}));
  s.records.push({id:n.Id,name:n.TaskName||'',groupId:n.RoundGroupId||n.Id,category:cat(n.ReviewCategory??n.StartCategory),project:pid(n.Id),
    mode:n.Mode===2?'stopwatch':'countdown',actual:Math.floor(Number(n.WorkTicks||0)/10000),planned:n.PlannedMs||0,plan,result:n.Result||'',start:time(n.Started),end:time(n.Ended)||time(n.Started),status:n.Outcome===1?'finished':'early'});
 }
 const legacy=(k,work,rest,ts)=>{s.legacy[k]={work:Math.floor(work.reduce((a,b)=>a+Number(b),0)/10000),rest:Math.floor(Number(rest||0)/10000),workTicks:work.map(String),restTicks:String(rest||0),category:cat(work.indexOf(Math.max(...work.map(Number)))),trees:(ts||[]).map(t=>({species:cat(t.Species),category:cat(t.Category),recordId:t.TaskId||''}))}};
 if(w.Timeline){
   for(const [k,v] of entries(w.Timeline.Legacy))legacy(k,v.Work||[0,0,0,0],v.Rest,v.Trees);
   for(const [key,x] of entries(w.Timeline.Spans)){
     const start=fromTicks(x.Start),end=fromTicks(x.End);check(end>=start&&end-start<=172800000);
     if(start===end)continue;
     s.spans.push({id:key,start,end,originalStart:String(x.Start),originalEnd:String(x.End),kind:x.Category===-1?'rest':'work',category:x.Category,recordId:x.TaskId||'',species:cat(x.Species),project:pid(x.TaskId,key)});
   }
 }else{
   const days=dict(w.Days),rests=dict(w.RestDays),trees=new Map();
   for(const t of w.Trees){if(!trees.has(t.Day))trees.set(t.Day,[]);trees.get(t.Day).push(t)}
   for(const k of new Set([...days.keys(),...rests.keys()]))legacy(k,days.get(k)||[0,0,0,0],rests.get(k),trees.get(k));
 }
 for(const [k,t] of entries(diary?.Entries))s.diary[k]={status:'done',lines:[t.Best||'',t.Improve||'',t.Priority||''],started:true,due:0};
 for(const n of a.Ideas?.Entries||[])s.ideas.push({id:n.Id,text:n.Text,at:time(n.Created),done:!!n.Handled});
 for(const [id,r] of entries(a.Reminders?.Rules)){
    const at=fromTicks(r.FirstUtc);if(at<0)continue;
    s.reminders.push({id,text:r.Text,at,enabled:false,repeat:['once','once','daily','weekdays','weekly'][r.Repeat]||'once',days:[0,1,2,3,4,5,6].filter(d=>r.WeekMask&(1<<d)),rev:0});
 }
 return s;
}
const allowed=['version','draft','records','spans','diary','ideas','reminders','legacy','settings','guests'];
function clean(s){
 const out=new E().s;
 for(const k of allowed)if(s[k]!=null)out[k]=s[k];
 check(E.validate(out));
 out.settings=Object.fromEntries(['diary','inherit','species','en','soft','speech','sound','dark','noticeAsked','cue'].filter(k=>Object.hasOwn(out.settings,k)).map(k=>[k,out.settings[k]]));
 check(out.reminders.length<=200&&out.records.length<=60000&&out.spans.length<=150000);
 out.guests=Array.isArray(s.guests)?[...new Set(s.guests.filter(x=>[0,1,2,3].includes(x)))]:[];
 for(const key of ['diary','inherit','en','soft','speech','sound','dark','noticeAsked'])if(key in out.settings)check(typeof out.settings[key]==='boolean');
 check(typeof (out.settings.cue??'')==='string');
 for(const r of out.records){if(r.status==='active')r.status='early';if(!r.end)r.end=r.start+r.actual}
 for(const d of Object.values(out.diary))d.due=0;
 out.reminders.forEach(r=>r.enabled=false);
 return out;
}
function input(bytes,en=false){
 check(bytes.length>0&&bytes.length<=16*MiB);
 const files=bytes[0]===80&&bytes[1]===75?unzip(bytes):null;
 const data=parse(unpack(files?files['state.json']:bytes));
 if(data.app==='ForestimeMobile'||data.app==='ForestimeCommunityMobile'){
   check(data.version===1&&E.validate(data.state)&&!data.state.timer&&!data.state.suspended);
   check(!/"(?:api[-_]?key|credential|privatekey|token|password|secret|bearer)"\s*:/i.test(JSON.stringify(data.state)));
   return {data:clean(data.state),message:data.app==='ForestimeCommunityMobile'?
     (en?'Community mobile backup':'社区移动版备份'):
     (en?'Personal mobile backup. Importing copies its tasks and notes to Community.':'这是个人移动版备份。确认后将把其中的任务和随手记复制到社区版。')};
 }
 const diary=files?.['three-lines.json']?parse(unpack(files['three-lines.json'])):null;
 const s=fromDesktop(data,diary);
 return {data:clean(s),message:en?'Windows data. Home, AI reports and device settings stay on the original device.':'来自 Windows。桌面家园、报告及设备配置请保留原文件，不会导入。'};
}
function windows(s,diary,ideas){
 const stamp=ms=>({DateTime:'/Date('+ms+')/',OffsetMinutes:-new Date(ms).getTimezoneOffset()});
 const mark=new Map(),draw=v=>{const key='__ft'+Math.random().toString(36).slice(2)+'_'+mark.size;check(/^\d{1,19}$/.test(String(v)));mark.set(key,String(v));return key};
 const raw=(ms,old)=>draw(old&&fromTicks(old)===ms?old:BigInt(ms)*10000n+offset);
 const day=E.day,legacy=new Map(),spans=new Map(),keys=new Map(),pids=new Map(),sid=new Map(),nid=new Map(),ss=new Map();
 const id=()=>{const a=crypto.getRandomValues(new Uint8Array(16));return Array.from(a,n=>n.toString(16).padStart(2,'0')).join('')};
 const ident=k=>{if(!keys.has(k))keys.set(k,id());return keys.get(k)};
 function session(k,project){const v=ident('sess'+k);if(project){if(!pids.has(project))pids.set(project,id());ss.set(v,pids.get(project))}return v}
 for(const [k,d] of Object.entries(s.legacy)){
   const totals=[0,0,0,0];totals[d.category||0]=d.work*10000;
   const stored=d.workTicks;
   legacy.set(k,{Work:stored?.length===4&&Math.floor(stored.reduce((a,x)=>a+Number(x),0)/1e4)===d.work?stored.map(draw):totals,Rest:d.rest*10000,Trees:d.trees.map(t=>({Day:k,Category:t.category,Species:t.species,TaskId:t.recordId?ident(t.recordId):null}))});
 }
 for(const x of s.spans){
   for(let start=x.start;start<x.end;){
    const mid=new Date(start);mid.setHours(24,0,0,0);const end=Math.min(mid.getTime(),x.end);check(end>start);
    const i=id(),work=x.kind==='work';spans.set(i,{Id:i,Category:work?x.category:-1,Species:x.species??0,Day:day(start),EndDay:day(end),Start:raw(start,start===x.start?x.originalStart:null),End:raw(end,end===x.end?x.originalEnd:null),TaskId:x.recordId?ident(x.recordId):null});
    if(work)sid.set(i,session(x.recordId||x.id,x.project));
    start=end;
   }
 }
 const notes=s.records.map(r=>{
   const k=ident(r.id);nid.set(k,session(r.id,r.project));
   return {Id:k,TaskName:r.name,ExplicitName:!!r.name,Mode:r.mode==='stopwatch'?2:0,StartCategory:r.category,Started:stamp(r.start),Ended:stamp(r.end||r.start+r.actual),Outcome:r.status==='finished'?1:2,WorkTicks:r.actual*10000,PlannedMs:r.planned||null,RoundGroupId:ident('group'+(r.groupId||k)),Plan:r.plan.map(p=>p.text).join('\n'),checkedItems:r.plan.map((p,i)=>p.done?i:-1).filter(i=>i>=0),cancelledItems:r.plan.map((p,i)=>p.cancelled?i:-1).filter(i=>i>=0),Result:r.result};
 });
 const stats=new E(s).stats();
 const work={Category:s.draft.category,SpeciesForCategory:s.settings.species,ReviewId:id(),Timeline:{Legacy:pairs(legacy),Spans:pairs(spans),Choices:[],Coverage:[]},
  Days:Object.entries(stats.days).map(([Key,d])=>({Key,Value:d.categories.map(x=>x*1e4)})),RestDays:Object.entries(stats.days).filter(([k,d])=>d.rest).map(([Key,d])=>({Key,Value:d.rest*1e4})),
  Trees:stats.trees.map(t=>({Day:t.day,Category:t.category,Species:t.species,PlantedUtc:t.at?raw(t.at):0,TaskId:t.recordId?ident(t.recordId):null}))};
 const pr=Array.from(pids,([Name,Id],i)=>({Name:Name.slice(0,60),Id,ColorIndex:i%8,SymbolIndex:i%8,CreatedUtcTicks:raw(Date.now())}));
 const state={Version:1,WorkflowVersion:1,SoundEnabled:true,Work:work,Notebook:{Enabled:true,Entries:notes},Ideas:{Entries:ideas?s.ideas.map(x=>({Id:ident(x.id),Text:x.text,Created:stamp(x.at),Handled:x.done?stamp(x.at):null})):[]},
 ProjectBook:{Schema:1,Projects:pr,SessionToProject:pairs(ss),SpanToSession:pairs(sid),NoteToSession:pairs(nid)}};
 const stateText=JSON.stringify(state).replace(/"__ft[a-z0-9]+_\d+"/g,x=>mark.get(x.slice(1,-1))||x);
 const log={Entries:Object.entries(s.diary).filter(([d,x])=>x.status==='done').map(([Key,v])=>({Key,Value:{Best:v.lines[0],Improve:v.lines[1],Priority:v.lines[2]}})),Prompts:[]};
 const manifest={App:'Forestime',Format:1,ExportedUtc:new Date().toISOString(),Trees:stats.trees.length,Tasks:notes.length,DiaryDays:diary?log.Entries.length:0,Projects:pr.length,IncludesProjects:true};
 const files={'manifest.json':enc(JSON.stringify(manifest)),'state.json':enc(stateText)};
 if(diary)files['three-lines.json']=enc(JSON.stringify(log));
 return new Blob([fflate.zipSync(files,{level:3})],{type:'application/zip'});
}
function output(engine,win,diary,ideas){
 const copy=JSON.parse(JSON.stringify(engine.s));
 if(copy.timer||copy.suspended){const c=new E(copy);c.reset();Object.assign(copy,c.s)}
 const data=clean(copy);
 if(!diary)data.diary={};if(!ideas)data.ideas=[];
 if(win)return windows(data,diary,ideas);
 return new Blob([JSON.stringify({app:'ForestimeCommunityMobile',version:1,state:data})],{type:'application/json'});
}
root.ForestBackup={input,output};
})(window);
