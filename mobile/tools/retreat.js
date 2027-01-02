// SPDX-License-Identifier: MPL-2.0
import * as T from '../../src/walk/three.module.min.js';
import {SageArt} from '../../src/walk/sageart.js';
import {JOY_LINES,JOY_SOURCE,JOY_EN,DESK_QUOTES} from '../../src/walk/sagereadings.js';
import {PRAJNA_VERSE,PRAJNA_SOURCE} from '../../src/walk/sagewall.js';
import {verseMeaning} from '../../src/walk/versegloss.js';
// 每次点按时读取最新的本机语音列表。没有可用音色时保留文字，不调用浏览器默认音色。
export function readingVoice(voices,english){
 const preferred=english?'en-us':'zh-cn',lang=preferred.slice(0,2);
 const tag=v=>String(v.lang||'').toLowerCase().replaceAll('_','-');
 const local=voices.filter(v=>v.localService===true);
 return local.find(v=>tag(v)===preferred)||local.find(v=>tag(v)===lang||tag(v).startsWith(lang+'-'));
}
export function start(root,{en,soft,trees,visited,tokens,choose,exit,toast,speak,stop:stopNative}){
 const stop=()=>{stopNative();try{window.speechSynthesis?.cancel()}catch{}};
 const l=(zh,eng)=>en?eng:zh;
 const people=l(['惠能','王阳明','斯宾诺莎','罗素'],['Huineng','Wang','Spinoza','Russell']);
 const sites=l(['松月禅院','竹影书斋','磨镜小屋','海崖书房'],['Moonpine Temple','Bamboo Studio','Lens Workshop','Cliffside Study']);
 const reading=l(['无相颂禅壁','竹林石刻','案头稿纸','案头稿纸'],['Verse wall','Inscription','Manuscript','Manuscript']);
 const create=(el,tag,cls='',txt='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;el.append(n);return n};
 const btn=(p,name,fn,cls='')=>{const n=create(p,'button',cls,name);n.onclick=fn;return n};
 const bar=create(root,'div','glass bar');btn(bar,l('‹ 返回','‹ Back'),exit);
 const timeLabel=create(bar,'span');timeLabel.hidden=true;
 const canvas=create(root,'canvas'),page=create(root,'div','scroll');
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power',alpha:false});
 renderer.setPixelRatio(Math.min(1.35,devicePixelRatio||1));
 renderer.setSize(canvas.clientWidth||380,canvas.clientHeight||370,false);
 let id=0,mode='path',night=false,index=0,joy=0,hidden=false,last=0,frame=null,drag=null,dead=false;
 const letter=l('案头书信','Letter');
 const trail=()=>trees.slice(-12);
 const art=new SageArt(renderer,{index:0,night,soft,eco:true,trees:trail()});
 const light=btn(bar,l('月色','Night'),()=>{night=!night;art.setNight(night);light.textContent=night?l('晨光','Day'):l('月色','Night')});
 function view(next){
   stop();mode=next;art.view(mode);
   if(['paper','wall','stele','letter'].includes(mode)){index=id===1?joy:0;hidden=false}
   render();
 }
 const unlocked=()=>visited.includes(id);
 function enter(){
  if(!unlocked()&&!choose(id))return;
  view('room');
 }
 function render(){
   page.replaceChildren();
   const detail=['wall','paper','stele','letter'].includes(mode);
   if(detail){
     const back=mode==='paper'||mode==='letter'?'room':'path';
     if(id===1)joy=index;
     const header=create(page,'div','bar');btn(header,l('‹ 回到居所','‹ Return'),()=>view(back),'plain');
     const texts=id===0?PRAJNA_VERSE:id===1?JOY_LINES:DESK_QUOTES[id].map(q=>en?q.en:q.zh);
     const note=id===0?(en?'Platform Sutra · Prajñā':PRAJNA_SOURCE):id===1?(en?'Reply to Lu Yuanjing':JOY_SOURCE):DESK_QUOTES[id][index][en?'sourceEn':'source'];
     create(header,'small','',(mode==='letter'?letter:reading[id])+'  '+(index+1)+' / '+texts.length);
     if(id===0)art.selectVerse(index,hidden);else if(id===1)art.selectPassage(index,hidden);else art.showPage(index);
     create(page,'div','reading',hidden?'•••••　•••••':id===0?texts[index].replace('，','，\n'):texts[index]);
     if(!hidden&&en&&id<2)create(page,'p','dim',id===0?verseMeaning[index]:JOY_EN[index]);
     create(page,'small','',note);
     const move=d=>{index=(index+d+texts.length)%texts.length;stop();render()};
     const ops=create(page,'div','row gap');
     btn(ops,'‹',()=>move(-1));
     if(id<2)btn(ops,hidden?l('揭晓','Reveal'):l('背诵','Hide'),()=>{hidden=!hidden;render()});
     btn(ops,l('朗读','Listen'),()=>{
       const readEnglish=id>1&&!!en;
       if(speak(texts[index],readEnglish))return;
       try{
         const engine=window.speechSynthesis,voice=readingVoice(engine?.getVoices()||[],readEnglish);
         if(voice){
           const u=new SpeechSynthesisUtterance(texts[index]);
           u.voice=voice;u.lang=voice.lang;engine.cancel();engine.speak(u);return;
         }
       }catch{}
       toast(l('暂无对应的本机音色，可稍后重试或安装系统语音。','No local voice yet. Try later or install a voice.'));
     });btn(ops,'›',()=>move(1));
   }else{
     const list=create(page,'div','pills tight');
     people.forEach((n,i)=>btn(list,n,()=>{if(i===id)return;id=i;art.setSite(i,trail());view('path')}).setAttribute('aria-pressed',String(i===id)));
     const title=create(page,'div','bar');create(title,'h2','',sites[id]);create(title,'small','',tokens()+l(' 枚木签',' tokens'));
     const row=create(page,'div','row gap');
     const inside=['room','tea','sage','object'].includes(mode);
     if(!inside){
       if(id===0)btn(row,l('入西院','Court'),()=>view('court'));
       if(id<2)btn(row,reading[id],()=>view(id===0?'wall':'stele'));
       btn(row,l('俯瞰','Above'),()=>view('air'));
       if(mode!=='path')btn(row,l('林径','Trail'),()=>view('path'));
       const go=btn(page,unlocked()?l('进屋拜访','Visit'):tokens()?l('用一枚木签开路','Use one token'):l('累计 12、36、72、120 棵各得一签','Tokens at 12, 36, 72 and 120 trees'),enter,'primary wide gap');
       go.disabled=!unlocked()&&tokens()<=0;
     }else{
       for(const [v,n] of [['path',l('林径','Trail')],['sage',l('近看','Portrait')],['tea',l('茶席','Tea')],['object',l('器物','Object')]])btn(row,n,()=>{view(v);if(v==='tea'||v==='object')art.touch(v)});
       btn(page,id===1?letter:reading[id],()=>view(['wall','letter','paper','paper'][id]),'primary wide gap');
     }
   }
   page.scrollTop=0;
 }
 canvas.onpointerdown=ev=>{canvas.setPointerCapture(ev.pointerId);drag=[ev.clientX,ev.clientY,0]};
 canvas.onpointermove=ev=>{if(!drag)return;const x=ev.clientX-drag[0],y=ev.clientY-drag[1];drag=[ev.clientX,ev.clientY,drag[2]+Math.abs(x)+Math.abs(y)];if(drag[2]>5)art.drag(x,y)};
 canvas.onpointercancel=()=>drag=null;
 canvas.onpointerup=ev=>{
   if(drag&&drag[2]<6){
     const r=canvas.getBoundingClientRect(),hit=art.pick((ev.clientX-r.left)/r.width,(ev.clientY-r.top)/r.height);
     if(hit==='letter'&&unlocked()){
       if(mode==='letter'){stop();index=(index+1)%JOY_LINES.length;render()}else view('letter');
     }else if(['wall','stele','court'].includes(hit)||hit==='paper'&&unlocked())view(hit);
     else if(hit==='door'){if(unlocked())enter();else toast(l('请先用木签开路','Unlock with a token first'))}
     else if(hit==='object'||hit==='tea')art.touch(hit);
     else if(typeof hit==='string'&&/^(joy|verse):\d+$/.test(hit)){index=Number(hit.split(':')[1]);render()}
   }
   drag=null;
 };
 canvas.onwheel=ev=>art.zoom(ev.deltaY);
 function resize(){if(!dead&&canvas.clientWidth&&canvas.clientHeight){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);art.dirty=true}}
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 function draw(t){
  if(dead)return;
  try{if(!document.hidden&&t-last>=42){art.tick(t);last=t}frame=requestAnimationFrame(draw)}
  catch{exit();toast(l('绘制已中止，可继续二维计时。','The forest view closed. Your timer is still running.'))}
 }
 render();frame=requestAnimationFrame(draw);
 return {time(text){timeLabel.hidden=!text;timeLabel.textContent=text},dispose(){dead=true;cancelAnimationFrame(frame);observer.disconnect();stop();art.dispose();renderer.dispose();renderer.forceContextLoss()}};
}
