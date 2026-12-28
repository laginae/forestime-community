// SPDX-License-Identifier: MPL-2.0
// 仅诊断林地的分区、路面和坐标。运行 node qa/WalkLayoutTests.mjs，无需安装 npm 包。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
const code=await readFile(new URL('../src/walk/atlas.js',import.meta.url));
const {layout,seasonAt,lightAt,weekKey,riverS,lakeRadius,terrain,track,floorY,deckY,prizes,tileLength,dwellings,clearOfWalls,roomAt}=
  await import('data:text/javascript;base64,'+code.toString('base64'));
const fixture=(total,perDay)=>{
  const d=new Date('2026-12-12T12:00:00Z'),days=[];
  for(let i=0;i<total;){
    const n=Math.min(total-i,perDay),trees=[];
    for(let j=0;j<n;j++,i++)trees.unshift([total-i-1,i%4,(i+1)%4]);
    days.push({date:d.toISOString().slice(0,10),trees});
    d.setUTCDate(d.getUTCDate()-1);
  }
  return {days,total};
};
assert.deepEqual(prizes.map(p=>p[0]),[1,10,25,50,100,200,365,1000]);
assert.equal(weekKey('2026-01-01'),'2025-12-29');
assert.equal(weekKey('2024-02-29'),'2024-02-26');
assert.deepEqual([12,1,2,3,5,6,9,11].map(m=>seasonAt(new Date(2026,m-1,2))),[4,4,4,1,1,2,3,3]);
assert.deepEqual([4,5,7,8,16,17,18,19,23].map(h=>lightAt(new Date(2026,0,1,h))),[4,1,1,2,2,3,3,4,4]);
for(let s=15;s<27;s+=.25)assert.equal(floorY(track(s),-s,50),deckY(s));
assert.equal(floorY(-16.2,-55,365),.13);
assert.equal(roomAt(-12,-34,0),dwellings.hut,'wood cabin is available from the start');
assert.equal(roomAt(15,-64,999),null,'a locked library must not be present');
assert.equal(roomAt(15,-64,1000),dwellings.library);
assert.equal(prizes.find(p=>p[0]===100)[1],'木屋花园');
for(const site of Object.values(dwellings)){
  const {x,y,z,d,w,unlock}=site;
  assert.equal(floorY(x,z,unlock),y);
  for(const side of [-1,1]){
    assert.ok(!clearOfWalls(x+side*w,z,unlock),'solid side wall');
    assert.ok(!clearOfWalls(x+side*1.38,z+d,unlock),'solid front wall');
    assert.ok(!clearOfWalls(x+side*2.34,z+6.13,unlock),'porch rail');
  }
  assert.ok(!clearOfWalls(x,z-d,unlock),'solid back wall');
  let previous=terrain(x,z+7.46,unlock);
  for(let i=0;i<228;i++){
    const dz=(7450-i*25)/1000;
    const height=floorY(x,z+dz,unlock);
    assert.ok(clearOfWalls(x,z+dz,unlock),'open central path through the door');
    assert.ok(Math.abs(height-previous)<.127,'stairs and front threshold');
    assert.equal(roomAt(x,z+dz,unlock)?.id??null,dz<d?site.id:null);
    previous=height;
  }
}
console.log('PASS: both doorways, steps, walls and garden milestones.');
let worlds=0,maxSize=0;
for(const count of [0,1,9,10,24,25,49,50,99,100,199,200,364,365,999,1000,10000]){
  for(const rate of [1,4,9,24]){
    const data=fixture(count,rate);
    const start=performance.now(),plan=layout(data);
    if(count===10000&&rate===4)console.log('10k layout (ms): '+Math.round(performance.now()-start));
    const {trees,chunks,days,yearMonths}=plan;
    assert.equal(days.length,Math.ceil(count/rate));
    assert.equal(trees.size,count);
    assert.equal([...chunks.values()].reduce((sum,c)=>sum+c.trees.length,0),count);
    assert.equal([...chunks.values()].reduce((sum,c)=>sum+c.signs.length,0),days.length);
    let last=0;
    for(const item of days){
      assert.ok(item.s>last);
      last=item.s;
      assert.ok(yearMonths.get(item.year).get(item.month).includes(item));
      assert.equal(weekKey(item.day),item.week);
      for(const tree of item.trees){
        assert.equal(trees.get(tree.id),tree);
        assert.equal(item.day,tree.day);
        assert.equal(tree.species,(count-tree.id-1)%4);
        assert.equal(tree.category,(tree.species+1)%4);
        assert.ok(Number.isFinite(terrain(tree.x,tree.z,count)));
        assert.ok(Math.abs(tree.x-track(tree.s))>1.6);
        assert.equal(tree.s,-tree.z);
        assert.ok(chunks.get(Math.floor(tree.s/tileLength)).trees.includes(tree));
        assert.ok(tree.s<plan.length && tree.s>0);
        if(count>=50)assert.ok(Math.abs(tree.s-riverS(tree.x))>3.55,'tree in stream');
        assert.ok(Math.abs(tree.x+12)>5.11||Math.abs(tree.s-34)>6.54,'tree inside cabin or on porch');
        if(count>=365)assert.ok(lakeRadius(tree.x,tree.z)>1.05,'tree in lake');
        if(count>=1000)assert.ok(Math.abs(tree.x-15)>5.5||Math.abs(tree.s-64)>6.54,'tree in library');
      }
    }
    for(const chunk of chunks.values())maxSize=Math.max(maxSize,chunk.trees.length);
    if(count===1000)assert.deepEqual([...layout(data).trees],[...trees]);
    worlds++;
  }
}
assert.ok(maxSize<=28,'too many trees per tile');
console.log('PASS: '+worlds+' layouts, 0–10,000 trees, maximum '+maxSize+' real trees per tile.');
