// SPDX-License-Identifier: MPL-2.0
// 只运行产物中的手机数据读写逻辑，不开启音频、网络和 UI。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.window=global;
for(const f of ['moves','motion-data','routine'])require('../../mobile/www/'+f+'.js');
const [mode,dir]=process.argv.slice(2);
const h=global.ForestRoutine;
assert(h&&h.moves.size===48);
const files=fs.readdirSync(dir),one=key=>fs.readFileSync(path.join(dir,files.find(x=>x.startsWith('Forestime-plans-'+key+'-')&&x.endsWith('.json'))));
if(mode==='days'){
 const summary=h.read(one('exercise-days'));
 assert.equal(summary.kind,'forestime.activity.days');
 const days=summary.days;
 assert.equal(days.reduce((s,x)=>s+x.done,0),1);
 assert.equal(days.reduce((s,x)=>s+x.partial,0),1);
 assert.equal(days.reduce((s,x)=>s+x.minutes,0),4);
 assert.equal(days.reduce((s,x)=>s+x.timed,0),1);
 console.log('OK mobile summary',JSON.stringify(days));process.exit(0);
}
assert.equal(mode,'plans');
const handoff=one('training');
const packet=h.read(handoff);
assert.equal(packet.kind,'forestime.training');
assert.equal(packet.plans.length,3);
const outputs=packet.plans.map((p,i)=>{
 assert.equal(p.steps[0].id,'stand-scapula');
 assert.equal(p.steps[0].n,2);
 assert.equal(p.steps.length,1);
 assert(h.total(p)<=p.budget);
 const e=h.start(p,Date.now()-600000*(i+1));
 e.steps[0].played=2;e.playedMs=e.steps[0].seconds*2e3;
 e.offset=i===0?-720:480;e.ended=e.started+e.playedMs+26000;
 e.outcome=['done','partial','pending'][i];e.confirmed=2-i;e.minutes=i===0?4:null;
 return e;
});
const stand=h.start({steps:[packet.plans[0].steps[0]]},Date.now()-2200000);
stand.steps[0].skipped=2;stand.outcome='skipped';stand.ended=stand.started+7000;
outputs.push(stand);
fs.writeFileSync(path.join(dir,'feedback.json'),h.feedback(outputs));
fs.writeFileSync(path.join(dir,'repeated.json'),h.feedback([{...outputs[0],eventId:'66666666666666666666666666666666'}]));
const all=Array.from(h.moves.values()).map((x,i)=>{
 const e=h.start({steps:[{id:x.id,v:1,n:1,seconds:h.tracks[x.id].seconds.at(-1)}]},Date.now()-9e6-i*2000);
 e.ended=e.started+300;e.playedMs=200;return e;
});
fs.writeFileSync(path.join(dir,'all.json'),h.feedback(all));
console.log('OK mobile receipt',outputs.length,all.length);
