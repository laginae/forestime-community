// SPDX-License-Identifier: MPL-2.0
'use strict';
const E=require(process.argv[2]||'../www/engine.js');
const assert=require('node:assert/strict');
const M=60000,T=M*25,day=Date.parse('2026-02-21T00:00:00');
let now=day,e=new E(null,()=>now),n=0;
const eq=(x,y)=>{assert.deepEqual(x,y);n++};
const next=()=>{e=new E(JSON.parse(JSON.stringify(e.s)),()=>now);eq(E.validate(e.s),true)};
let rec=e.start({plan:'甲\n乙\n丙',category:1,name:'文章',project:'P1'});
now+=T;e.tick();e.edit(rec.id,{result:'复盘',plan:[{...rec.plan[0],done:true},...rec.plan.slice(1)]});
eq(e.s.draft.plan.map(x=>x.text),['乙','丙']);e.rest(M);now+=M;next();e.tick();
eq(e.s.timer.status,'completed');e.start();eq(e.s.records[1].groupId,rec.groupId);
now+=T;e.tick();
eq(e.removeRecord(e.s.records[1].id),true);next();eq(e.stats().work,T*2);eq(e.stats().trees.length,2);
e.start({name:'文章',project:'P1',duration:T});now+=2*M;e.rest(M);
e.setDraft({category:2,project:'P2',plan:'做图',duration:45*M});next();
now+=M;e.tick();e.resumeWork();next();eq(e.remaining(),23*M);
now+=23*M;e.tick();eq(e.s.draft.project,'P2');eq(e.s.draft.plan[0].text,'做图');
e.start();eq(e.remaining(),45*M);eq(e.s.records.at(-1).groupId===rec.groupId,false);next();
now+=M;e.pause();now+=31*M;e.rest(M);now+=2*M;e.tick();e.dismiss();next();
eq(e.s.timer.status,'paused');eq(e.remaining(),44*M);eq(e.resume(),true);now+=44*M;e.tick();next();
eq(e.stats().work,3*T+45*M);eq(e.stats().rest,3*M);
const anchor=day+11*60*M;
now=anchor;let mono=120000;
const platform={mono:()=>mono,boot:()=>1};
e=new E(null,()=>now,platform);e.start();
now+=13*M;mono+=13*M;e=new E(JSON.parse(JSON.stringify(e.s)),()=>now,platform);
e.tick();eq(e.remaining(),12*M);
mono=0;now+=6*M;platform.boot=()=>2;
e=new E(JSON.parse(JSON.stringify(e.s)),()=>now,platform);e.tick();eq(e.remaining(),6*M);
now+=7*M;mono+=7*M;e.tick();eq(e.stats().work,T);eq(e.s.timer.status,'completed');
e=new E();e.s.legacy['2026-02-21']={work:T*4,rest:M,workTicks:[T,T,T,T].map(k=>String(k*10000)),category:0};
eq(e.stats().categories,[T,T,T,T]);eq(e.stats().unlocated,4*T);
console.log('app handoff/restore',n);
let seed=4312501;const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
for(let test=0;test<160;test++){
 e=new E();const slots=Array(720).fill(null);
 for(let j=0;j<32;j++){
  const m=Math.floor(rand()*646),len=Math.floor(rand()*70)+1;
  const x={id:'id'+j,start:day+m*M,end:day+(m+len)*M,category:j%4,kind:rand()<.66?'work':'rest',project:'P'+j%4};
  e.s.spans.push(x);
  for(let i=m;i<m+len;i++)if(!slots[i]||x.kind==='work'&&slots[i].kind!=='work'||
    x.kind===slots[i].kind&&(x.start<slots[i].start||x.start===slots[i].start&&x.id<slots[i].id))slots[i]=x;
 }
 const work=slots.filter(x=>x?.kind==='work').length*M,rest=slots.filter(x=>x?.kind==='rest').length*M;
 const st=e.stats();eq(st.work,work);eq(st.rest,rest);eq(st.trees.length,Math.floor(work/T));eq(st.carry,work%T);
 eq(st.days['2026-02-21'].hours.reduce((a,b)=>a+b),work);
 for(let c=0;c<4;c++)eq(st.categories[c],slots.filter(x=>x?.kind==='work'&&x.category===c).length*M);
 eq(st.trees.reduce((s,t)=>s+t.shares.reduce((a,b)=>a+b.ms,0),0)+st.carry,work);
}
console.log('160 random overlapping workloads',n);
e=new E(null,()=>now);
for(let i=0;i<10000;i++)e.s.spans.push({id:'s'+i,kind:'work',recordId:'r'+i,start:day+i*T,end:day+(i+1)*T,category:i%4,project:'p'+i%11});
now=day+10010*T;e.start();const t=performance.now();eq(e.stats().trees.length,10000);
const a=performance.now();
for(let i=0;i<500;i++){now+=1000;eq(e.stats().work,10000*T+(i+1)*1000)}
const b=performance.now();console.log('10,000 trees, cold ms',Math.round(a-t),'500 live projections ms',Math.round(b-a));
console.log('PASS',n);
