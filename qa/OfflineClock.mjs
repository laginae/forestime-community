// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../web-share/app/app.js',import.meta.url),'utf8');
const unit=src.slice(0,src.indexOf('(async function init()'));
const tick=10000000;
function setup(){
  const nodes=new Map();
  const element=()=>({style:{},value:'',querySelectorAll(){return []},replaceChildren(){},append(){},setAttribute(){},addEventListener(){}});
  const node=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  let wall=new Date(2026,11,31,23,59,35).getTime(),mono=0;
  const begin=wall;
  class Clock extends Date {
    constructor(...args){super(...(args.length?args:[wall]));}
    static now(){return wall;}
  }
  const app=runInNewContext(unit+`
    state={Work:{Trees:[],Days:[],RestDays:[],Category:0},Notebook:{Entries:[]}};
    renderForest=()=>{}; playDoneChime=()=>{}; toast=()=>{}; scheduleSave=()=>{};
    bindEvents();
    ({timer,state,sampleTimer,getWorkDayMap,getRestDayMap})
  `,{Date:Clock,performance:{now:()=>mono},window:{addEventListener(){}},document:{
    querySelector:()=>({content:"offline-test-profile"}),querySelectorAll:()=>[],getElementById:node,createElement:element,addEventListener(){}
  },setInterval(){}});
  node('customMinInput').value='1';node('customMinInput').onchange();
  const click=id=>node('btn'+id).onclick();
  const advance=(ms,awake=ms,flush=true)=>{wall+=ms;mono+=awake;if(flush)app.sampleTimer();};
  const sum=rest=>[...(rest?app.getRestDayMap():app.getWorkDayMap()).values()].reduce((a,v)=>a+(rest?v:v[0]),0)/tick;
  return {app,t:app.timer,click,advance,sum,begin};
}
{
  const {app,t,click,advance,sum,begin}=setup();
  t.treeCarrySec=1499.65;
  click('StartPause');advance(250);advance(59750);advance(5000);
  assert.equal(sum(false),60);
  assert.equal(t.remainingSec,60);
  assert.equal(t.running,false);
  assert.equal(app.getWorkDayMap().get('2026-12-31')[0],25*tick);
  assert.equal(app.getWorkDayMap().get('2027-01-01')[0],35*tick);
  assert.equal(app.state.Work.Trees.length,1);
  assert.equal(app.state.Work.Trees[0].Day,'2026-12-31');
  const note=app.state.Notebook.Entries[0];
  assert.equal(note.Started.DateTime,'/Date('+begin+')/');
  assert.equal(note.Ended.DateTime,'/Date('+(begin+60000)+')/');
  click('DelayBreak');
  for(let i=0;i<5;i++)advance(60100);
  assert.equal(sum(false),60);assert.equal(sum(true),0);
  assert.equal(app.state.Notebook.Entries.length,1);
  click('StartPause');advance(1500);assert.equal(t.remainingSec,58.5);
}
{
  const {app,t,click,advance,sum}=setup();
  app.state.AutoBreakMinutes=1;
  click('StartPause');advance(450,450,false);click('StartPause');advance(8000);
  assert.equal(sum(false),0.45);click('StartPause');advance(600);click('BreakNow');
  advance(70000);
  assert.equal(sum(true),60);assert.equal(sum(false),1.05);
  assert.equal(app.getRestDayMap().get('2026-12-31'),15.95*tick);
  assert.ok(t.paused&&!t.running);assert.equal(t.remainingSec,58.95);
  click('StartPause');advance(60000);assert.equal(sum(false),60);
  assert.equal(app.state.Notebook.Entries[0].WorkTicks,60*tick);
}
{
  const {app,t,click,advance,sum}=setup();
  click('StartPause');advance(1000);advance(7200000,550);
  assert.equal(sum(false),1);assert.equal(app.state.Notebook.Entries.length,0);assert.ok(!t.running);
  click('StartPause');advance(7200000);assert.equal(sum(false),1);assert.ok(!t.running);
  t.mode='stopwatch';click('StartPause');advance(30000);click('FinishEarly');
  assert.equal(t.elapsedSec,0);click('DelayBreak');advance(1000);click('BreakNow');
  assert.equal(t.mode,'stopwatch');assert.equal(sum(false),31);
  click('Reset');click('StartPause');advance(1300);assert.equal(t.elapsedSec,1.3);
}
console.log('Background throttling, deadline, midnight, pause, restart, work/rest, delay, tree, sleep gaps and stopwatch passed.');
