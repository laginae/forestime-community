// SPDX-License-Identifier: MPL-2.0
// 主页面只传入声音设置，无计时任务、日志或工作记录。
import {WoodlandAudio} from './audio.js';
import {lightAt,seasonAt} from './atlas.js';
const link=window.chrome?.webview, audio=new WoodlandAudio();
let revision=0, pulse=null,closed=false;
const emit=value=>{if(!closed)link?.postMessage(value)};
function mix(){
  const now=new Date();
  audio.update({x:0,y:0,z:0,total:0,season:seasonAt(now),light:lightAt(now)});
}
async function change({data:s}){
  if(closed||!s||s.kind!=='mix'||!Number.isInteger(s.preset)||s.preset<1||s.preset>5)return;
  const token=++revision;
  try{
    if(!s.play){
      clearInterval(pulse);pulse=null;
      await audio.switch(false,0);
      return;
    }
    mix();
    audio.configure(s.preset);
    audio.setReminderActive(!!s.lower);
    const good=await audio.switch(true,Math.max(0,Math.min(Number(s.volume)||0,100)));
    if(token!==revision||closed)return;
    if(!good||audio.waiting||[...audio.channels.values()].some(c=>c.failed)){
      emit('sound-error');return;
    }
    mix();if(!pulse)pulse=setInterval(mix,340);
    emit('sound-playing');
  }catch(e){if(!closed&&token===revision)emit('sound-error')}
}
link?.addEventListener('message',change);
window.addEventListener('pagehide',()=>{
  closed=true;revision++;clearInterval(pulse);
  link?.removeEventListener('message',change);audio.dispose();
},{once:true});
emit('sound-ready');
