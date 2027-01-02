// SPDX-License-Identifier: MPL-2.0
// node qa/ReadingParity.mjs [--write]
// 复用桌面版内置书库。只读取编译源，不读取任何用户档案或缓存。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const root = new URL('../',import.meta.url);
const file = rel=>new URL(rel,root);
const source = readFileSync(file('src/ReadingBook.cs'),'utf8');
const vars = new Map(Array.from(source.matchAll(/const string (\w+) = ("(?:\\.|[^"\\])*");/g),m=>[m[1],JSON.parse(m[2])]));
const rows = [];
const keys = new Set();
for (const [,ctor] of source.matchAll(/new BuiltinReadingCard\(([\s\S]*?)\)(?=,?\s*(?:\r?\n|$))/g)) {
  const args=ctor.match(/"(?:\\.|[^"\\])*"|\w+/g);
  assert.equal(args.length,14,ctor);
  const [key,version,group,groupName,groupIx,cardIx,...text] = args.map(token=>vars.has(token)?vars.get(token):JSON.parse(token));
  assert.match(key,/^builtin\./);
  assert.equal(version,1);
  assert.ok(!keys.has(key));
  assert.ok(groupIx>=0 && cardIx===rows.filter(row=>row[1]===group).length);
  keys.add(key);
  rows.push([key,group,groupName,...text]);
}
assert.equal(rows.length,37);
for(const name of ['app.js','walk-bridge.js']){
  const path=file('web-share/app/'+name);
  const src=readFileSync(path,'utf8');
  const indent=name==='app.js'?'':'  ';
  const eol=src.includes('\r\n')?'\r\n':'\n';
  const block=/^ *const READ_BUILTIN_CARDS = \[[\s\S]*?^ *\];/m;
  const cards=[indent+'const READ_BUILTIN_CARDS = [',rows.map(row=>indent+'  '+JSON.stringify(row)).join(','+eol),indent+'];'].join(eol);
  assert.match(src,block);
  if(process.argv.includes('--write'))writeFileSync(path,src.replace(block,()=>cards),'utf8');
  assert.equal(readFileSync(path,'utf8').match(block)[0],cards,'请运行 node qa/ReadingParity.mjs --write 同步书库');
}
console.log('Parity OK: 37 built-ins, 4 groups, native text and source notes in both browser hosts.');

// 使用模拟宿主和只在内存里的合成卡片，直接走父页面接收指令与重新绘制计时器的路径。
function element(){
  return {
    children:[],style:{},setAttribute(){},
    set textContent(t){this.text=String(t);this.children=[];},
    get textContent(){return this.text || this.children.map(c=>c.textContent).join('');},
    replaceChildren(){this.children=[];this.text='';},
    append(...items){this.children.push(...items);}
  };
}
const nodes=new Map(), sent=[], saved=[];
function get(id){
  if(!nodes.has(id))nodes.set(id,element());
  return nodes.get(id);
}
get('walkFrame').contentWindow={postMessage:msg=>sent.push(msg)};
const origin='https://community.forestime.invalid';
const host={location:{origin},addEventListener(k,fn){this[k]=fn;}};
const app=readFileSync(file('web-share/app/app.js'),'utf8');
const api=runInNewContext(app.slice(0,app.indexOf('(async function init()'))+`
state={Work:{Trees:[]},Mottos:{Groups:[{Lines:['本地座右铭']}]}};
homeState=defaultWebHomeState();
walkSessionId=1;
const rs=ensureWebReadingState(homeState);
rs.cards.push({cardKey:'builtin.sutra.prajna.14',isBuiltin:true,favorite:true});
rs.cards.push({cardKey:'personal',groupKey:'builtin.sutra.prajna',line1:'PRIVATE_CHECK',line2:'𠮷',userEdited:true});
({renderTimer,syncTimerReading,reading:()=>resolveWebReading(homeState),rs})`,{
  window:host, document:{querySelector:()=>({content:"test-community"}),getElementById:get,createElement:element,addEventListener(){}}, setInterval(){},
  fetch:async(url,{body})=>{assert.equal(url,'/api/community/save');saved.push(JSON.parse(body));return {ok:true,json:async()=>({ok:true})};}
});
assert.equal(api.reading().cards.length,38);
assert.ok(api.reading().cards.find(c=>c.cardKey==='builtin.sutra.prajna.14').favorite);
host.message({origin,data:{__forestimeWalk:true,msg:'read|1|0|1|continue-mini|personal'}});
await new Promise(r=>setImmediate(r));
assert.equal(saved.length,1);
assert.equal(saved[0].homeState.readingState.prefs.miniCursorCardKey,'personal');
assert.ok(sent.at(-1).data.ok);
assert.equal(sent.at(-1).meta.motto,'本地座右铭');
const line=get('mottoLine');
for(let i=0;i<5;i++)api.renderTimer();
assert.match(line.textContent,/PRIVATE_CHECK 𠮷/);
line.children[1].onclick();
assert.doesNotMatch(line.textContent,/PRIVATE_CHECK/);
line.children[1].onclick();
assert.match(line.textContent,/PRIVATE_CHECK/);
api.syncTimerReading();
assert.doesNotMatch(line.textContent,/PRIVATE_CHECK/);
api.rs.cards[1].deleted=true;
api.syncTimerReading();
assert.equal(line.children.length,0);
assert.match(line.textContent,/本地座右铭/);
api.rs.groups.push({groupKey:'custom',groupName:'Test',order:7});
for (const [cardKey,sortOrder] of [['b',4],['c',1],['a',4]]) {
  api.rs.cards.push({groupKey:'custom',line1:cardKey,cardKey,sortOrder});
}
assert.equal(api.reading().cards.filter(c=>c.groupKey==='custom').map(c=>c.cardKey).join(''),'cab');

// 真实桥接脚本配合模拟 walk.js 接收器，确保每条状态消息只交付一次。
const frame={location:{origin},addEventListener:host.addEventListener};
const shim=readFileSync(file('web-share/app/walk-bridge.js'),'utf8');
runInNewContext(shim,{window:frame,document:{querySelector:()=>({content:'test-community'})},HTMLCanvasElement:class {}});
const calls=[];
const names={home:'Home',companion:'Companion',reading:'Reading',leisure:'Leisure'};
for(const name of Object.values(names))frame['__set'+name+'State']=()=>calls.push(name);
frame.chrome.webview.addEventListener('message',({data})=>frame['__set'+names[data.kind.split('-')[0]]+'State'](data));
for(const kind of Object.keys(names))frame.message({origin,data:{__forestimeHost:true,data:{kind:kind+'-state'}}});
assert.deepEqual(calls,Object.values(names));
calls.length=0;
for(const msg of ['home|1|0|1|sync','study|1|2|sync','pet|1|0|3|sync','read|1|0|4|sync','leisure|1|0|5|sync'])frame.chrome.webview.postMessage(msg);
assert.deepEqual(calls,['Home','Home','Companion','Reading','Leisure']);
console.log('Timer continuation, privacy, imported favorite and 9 single-delivery bridge cases passed.');

