// SPDX-License-Identifier: MPL-2.0
// 桌面今日清单。清单和反馈独立于手机的备份恢复，不向远程请求任何数据。
(function(root,make){
  'use strict';
  const api=make();
  if(root)root.ForestPocket=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:null,function(){
  'use strict';
  const MAX=2*1024*1024, FORMAT='forestime-plans-day', REPLY='forestime-plans-result';
  const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
  const title=(s,max)=>typeof s==='string'&&s.length<=max&&!!s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
  const check=b=>{if(!b)throw new Error('Invalid plan packet')};
  const exact=(x,names)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===names.length&&names.every(k=>Object.prototype.hasOwnProperty.call(x,k));
  function read(bytes){
    if(bytes[0]===80&&bytes[1]===75||bytes.length>MAX)return null;
    const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!doc||!doc.Format)return null;
    check(exact(doc,['Format','Version','Day','Origin','Plans'])&&doc.Format===FORMAT&&doc.Version===2&&digest(doc.Origin)&&
      typeof doc.Day==='string'&&/^\d{4}-\d\d-\d\d$/.test(doc.Day)&&new Date(doc.Day+'T12:00Z').toISOString().slice(0,10)===doc.Day&&
      Array.isArray(doc.Plans)&&doc.Plans.length>0&&doc.Plans.length<=200);
    const ids=new Set();let stepCount=0;
    for(const p of doc.Plans){
      check(exact(p,['Id','Stamp','Title','Category','Minutes','Steps'])&&/^[a-f0-9]{32}$/.test(p.Id)&&!ids.has(p.Id)&&digest(p.Stamp)&&title(p.Title,120)&&
        Number.isSafeInteger(p.Category)&&p.Category>=0&&p.Category<=3&&Number.isSafeInteger(p.Minutes)&&p.Minutes>0&&p.Minutes<=5999&&
        Array.isArray(p.Steps)&&p.Steps.length<=500);
      ids.add(p.Id);stepCount+=p.Steps.length;
      check(stepCount<=2500&&p.Steps.reduce((n,x)=>n+(x?.Text?.length||0)+1,0)<=32001);
      for(const s of p.Steps){check(exact(s,['Key','Text'])&&digest(s.Key)&&!ids.has(s.Key)&&title(s.Text,400));ids.add(s.Key)}
    }
    return doc;
  }
  const key=(origin,id)=>origin+'_'+id;
  function inbox(s){return s?.pocket||[]}
  function find(s,origin,id){return inbox(s).find(p=>p.Id===id&&p.Origin===origin)}
  function merge(s,doc,ids){
    const next=inbox(s).slice();
    for(const p of doc.Plans){
      if(!ids.has(p.Id))continue;
      const old=find(s,doc.Origin,p.Id);
      if(old&&old.Day>doc.Day)continue;
      const row={...p,Origin:doc.Origin,Day:doc.Day,Done:!!old?.Done,
        Checked:p.Steps.filter(step=>old?.Checked.includes(step.Key)&&old.Steps.some(x=>x.Key===step.Key&&x.Text===step.Text)).map(x=>x.Key),
        Group:old?.Group||('pp_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)+'_'+Math.random().toString(36).slice(2))};
      if(old)next[next.indexOf(old)]=row;else next.push(row);
    }
    check(next.length<=400&&next.reduce((n,p)=>n+p.Steps.length,0)<=5000);
    return next;
  }
  function runs(s,p){return s.records.filter(r=>r.groupId===p.Group&&r.status!=='active')}
  function marks(s,p){
    const found=new Set(p.Checked),labels=new Map(p.Steps.map(x=>[x.Key,x.Text]));
    for(const r of runs(s,p))for(const x of r.plan)if(x.done&&!x.cancelled&&labels.get(x.id)===x.text)found.add(x.id);
    return found;
  }
  function start(e,p){
    const s=e.s;
    if(p.Done||s.timer||s.suspended||!inbox(s).includes(p))return false;
    const done=marks(s,p);
    const previous=s.draft,held=s.inheritance;
    const result=e.start({name:p.Title,category:p.Category,duration:p.Minutes*60000,mode:'countdown',groupId:p.Group,project:'',
      plan:p.Steps.filter(x=>!done.has(x.Key)).map(x=>({id:x.Key,text:x.Text,done:false,cancelled:false}))});
    // 原有手动草稿继续保留，避免本次接续将另一项工作挤掉。
    if(result&&held?.manual){s.draft=previous;s.inheritance=held}
    return result;
  }
  // 只投影用户选中的变更。时段用 UTC 毫秒，重命名、项目、自由文本及提醒状态均不外发。
  function feedback(s,p,checked,finish,selected){
    check(inbox(s).includes(p)&&checked.every(k=>p.Steps.some(x=>x.Key===k)));
    const sessions=[];
    const spans=new Map();
    for(const x of s.spans){
      if(x.kind!=='work'||!selected.has(x.recordId))continue;
      if(!spans.has(x.recordId))spans.set(x.recordId,[]);
      spans.get(x.recordId).push({Start:x.start,End:x.end});
    }
    for(const r of runs(s,p)){
      if(!selected.has(r.id)||!spans.has(r.id))continue;
      const work=spans.get(r.id).sort((a,b)=>a.Start-b.Start);
      const status=selected.get(r.id);check(Number.isInteger(status)&&status>=0&&status<=3);
      sessions.push({Id:r.id,Category:r.category,Status:status,Work:work});
    }
    check(sessions.length<=600&&sessions.reduce((n,r)=>n+r.Work.length,0)<=6000);
    if(!finish&&!checked.length&&!sessions.length)return null;
    const text=JSON.stringify({Format:REPLY,Version:2,Origin:p.Origin,Reports:[{Id:p.Id,Stamp:p.Stamp,Done:finish,Checked:checked,Sessions:sessions}]});
    check(new TextEncoder().encode(text).length<=MAX);return text;
  }
  return {read,inbox,find,merge,runs,marks,start,feedback};
});
