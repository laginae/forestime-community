// SPDX-License-Identifier: MPL-2.0
// 只在模拟宿主内执行真实页面消息，不访问个人资料与网络。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../web-share/app/app.js',import.meta.url),'utf8');
const origin='https://community.forestime.invalid', replies=[], frames={postMessage:m=>replies.push(m.data)};
const host={location:{origin},addEventListener(e,f){this[e]=f;}};
let saved, fail=false;
const app=runInNewContext(source.slice(0,source.indexOf('(async function init()'))+`
state={Work:{Trees:[],Days:[],RestDays:[],Category:1},Notebook:{Entries:[]},TreeRoundSession:'source1',TreeRoundMs:300000};
diary={Entries:[]};
walkSessionId=19; walkReady=true;
({get:()=>state,set:s=>state=s,resolveTreeMemory,latestTreeRound,sendTreeMemory,timer})
`,{window:host,document:{querySelector:()=>({content:"test-community"}),addEventListener(){},getElementById:id=>id==='walkFrame'?{contentWindow:frames}:{}},
  setInterval(){},clearTimeout(){},fetch:async(url,{body})=>{
    assert.equal(url,'/api/community/save');if(fail)throw Error('disk');
    saved=JSON.parse(body).state;return {ok:true,json:async()=>({ok:true})};
  }});
const send=async cmd=>{
  host.message({origin,source:frames,data:{__forestimeWalk:true,msg:'remember|'+cmd}});
  await new Promise(r=>setImmediate(r));
  const data=replies.at(-1);assert.equal(data.kind,'tree-memory');
  assert(!JSON.stringify(data).includes('source1'));return data;
};
const day='2026-12-01',tree=i=>({Day:day,TaskId:i%2?'source2':'source1',PlantedUtc:638000000000000000+i*15000000000});
app.get().Work.Trees.push(tree(0),tree(1),tree(2));
const ack=await send('19|1|set|2');
assert(ack.ok);assert.equal(ack.remembered.match,'exact');
assert.equal(ack.latest.workMs,300000);
assert.equal(JSON.stringify(ack.latest.treeIds),'[0,2]');
app.set(saved);app.get().Work.Trees.unshift({Day:'2026-11-30'});
assert.equal(app.resolveTreeMemory().treeIndex,3);
assert.equal((await send('19|0|clear')).ok,false);
assert.equal((await send('20|1|set|1')).ok,false);
assert.equal((await send('19|1|set|999')).ok,false);
fail=true;assert.equal((await send('19|1|clear')).ok,false);
assert.equal(app.resolveTreeMemory().match,'exact');fail=false;
app.get().Work.Trees.push(tree(2));assert.equal(app.resolveTreeMemory().match,'ambiguous');
assert.equal((await send('19|1|set|0')).remembered.match,'day');
assert.equal((await send('19|1|clear')).remembered,null);
app.get().Work.Trees=Array.from({length:300},(_,i)=>tree(i));
assert.equal(app.latestTreeRound().treeIds.length,128);
assert.equal(app.latestTreeRound().treeIds[0],44);
assert.equal(app.latestTreeRound().treeIndex,298);
app.get().Work.Trees=[];
assert.equal(app.latestTreeRound().treeIndex,-1);
console.log('Tree memory PASS: reindex, source matching, stale revision/session, write rollback, non-contiguous and capped round IDs, day fallback, clear and message privacy.');

