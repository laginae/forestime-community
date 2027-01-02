// SPDX-License-Identifier: MPL-2.0
// 跟练拥有自己的启动页。宿主决定是否切换为林地，选课不需要图谱或场景初始化。
import {CoachController} from './coach.js';
import {setEnglish} from './walklang.js';

const bridge=window.chrome?.webview;
const load=document.getElementById('load');
let disposed=false, suspended=false;
function send(...parts){
  if(!disposed)bridge?.postMessage(parts.join('|'));
}
const player=new CoachController({
  send,
  onRendered(){
    load.hidden=true;
    if(suspended||document.hidden)player.setHidden(true);
    send('rendered');
  },
  onSwitchToWalk(){load.hidden=false;},
  onReturnPlain(){load.hidden=false;}
});
function dispose(){
  if(disposed)return;
  disposed=true;
  bridge?.removeEventListener('message',receive);
  player.dispose();
}
function receive({data}){
  if(disposed||!data)return;
  try{
    switch(data.kind){
      case 'language':setEnglish(!!data.english);break;
      case 'coach-boot':player.boot(data);break;
      case 'coach-state':player.receiveState(data);break;
      case 'coachSilent':player.silentCaption(data);break;
      case 'coachHold':
        if(player.active&&data.restSession===player.machine.restSession)
          player.interruptCoach(!!data.active,data.reason);
        break;
      case 'clock':player.receiveClock(data);break;
      case 'sleep':suspended=!!data.hidden;player.setHidden(suspended||document.hidden);break;
      case 'dispose':dispose();break;
    }
  }catch(err){
    console.error(err);
    send('fatal');dispose();
  }
}
window.addEventListener('pagehide',dispose,{once:true});
bridge?.addEventListener('message',receive);
send('ready');
