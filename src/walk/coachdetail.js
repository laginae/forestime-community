// SPDX-License-Identifier: MPL-2.0
// 小镜头只观察动作，不改变播放头或课程。窄屏和减少动态使用固定示意。
import { L } from './walklang.js';
import { stepBandIds } from './coachbands.js';
const descriptions={
  wall:['扶墙','Support','双手的支撑位置','Hand position at the wall.'],
  ground:['撑地','Hands','从侧面观察掌根与地面的接触','Side view of palm contact.'],
  stance:['足跟','Heels','脚跟的起落与脚掌支撑','Heel motion and sole contact.'],
  arc:['手势','Arms','观察两手的前后位置与弧线','Watch the spacing and arcs of both hands.'],
  grip:['握法','Grip','拇指包住带端，腕线与前臂对齐','Thumb wraps the band. Keep the wrist in line.'],
  sole:['脚下','Soles','带子压在鞋底中段，双脚踩稳','Band under both mid-soles. Keep both feet planted.'],
  thigh:['膝上','Thighs','环带平展在大腿上，不压膝盖','Loop flat on the thighs, clear of knees.'],
  ankle:['踝上','Shins','环带在脚踝上方，不压关节','Place the loop above the ankles, off the joints.'],
  back:['背侧','Back','带子贴上背，从腋下穿过','Band across upper back, under the arms.'],
  pin:['固定','Anchor','一手按稳，另一手握带，先卸力再换边','Pin one end. Relax tension before switching.'],
  ring:['手掌','Palm','握力圈放在掌心，轻握后慢慢松开','Hold in the palm. Squeeze, then release slowly.'],
  wrist:['手腕','Wrist','翻转前臂，手腕保持平直','Rotate the forearm, keeping the wrist straight.'],
  steps:['落脚','Footwork','重心移稳后，再让另一只脚移动','Transfer weight before moving the other foot.'],
  neck:['肩线','Shoulders','肩胛轻轻靠拢，肩颈放松','Gently draw the shoulder blades together.'],
  palm:['掌心','Hands','轻轻相抵，保持自然呼吸','Press lightly and breathe naturally.'],
  squat:['侧面','Side','脚掌踩稳，髋向后，双膝自然弯曲','Feet flat. Hips back and knees soft.']
};
export function detailKinds(id){
  if(id==='wall-heel-rise')return ['stance','wall'];
  if(id.startsWith('floor-'))return ['ground'];
  if(id.startsWith('wall-'))return ['wall'];
  if(id.startsWith('baduanjin')||id==='tai-chi-24')return ['arc','steps'];
  if(id.startsWith('standing-pole'))return ['arc'];
  if(id==='seated-heel-toe')return ['steps'];
  if(id==='seated-hand-wave'||id==='seated-wrist-flex')return ['wrist'];
  if(stepBandIds.has(id))return ['grip','sole'];
  if(id==='band-chest-press')return ['back','grip'];
  if(id==='band-triceps')return ['pin'];
  if(['band-seated','band-march','band-loop-step'].includes(id))return ['thigh'];
  if(['band-side-tap','band-hip-back'].includes(id))return ['ankle','wall'];
  if(id==='band-knee-extend')return ['ankle'];
  if(id.startsWith('band-'))return ['grip'];
  if(id.startsWith('ring-'))return ['ring'];
  if(id==='seated-forearm')return ['wrist'];
  if(id==='stand-shoulder-rolls'||id==='stand-scapula')return ['neck'];
  if(id==='stand-palm-press')return ['palm'];
  if(id==='stand-mini-squat')return ['squat'];
  return ['stand-gentle-march','stand-step-touch','stand-quick-step','stand-side-tap','stand-heel-tap'].includes(id)?['steps']:[];
}
function drawHint(canvas,id){
  const g=canvas.getContext('2d');if(!g)return;
  g.setTransform(2,0,0,2,0,0);
  g.clearRect(0,0,110,64);g.lineCap='round';g.lineJoin='round';
  const ink='#b1d9d3',skin='#ffcea3',gold='#eda653',dark='#28483f',cream='#fff5d8';
  function line(c,w,...coords){
    g.beginPath();g.strokeStyle=c;g.lineWidth=w;
    for(let i=0;i<coords.length;i+=2)if(i===0)g.moveTo(coords[i],coords[i+1]);else g.lineTo(coords[i],coords[i+1]);
    g.stroke();
  }
  function ring(x,y,r,c,w){g.beginPath();g.strokeStyle=c;g.lineWidth=w;g.arc(x,y,r,0,Math.PI*2);g.stroke();}
  function belt(x,y,dx,dy){line(gold,7,x,y,dx,dy);line(cream,1,x,y-2,dx,dy-2);}
  if(id==='wall'||id==='ground'){
    if(id==='ground'){g.translate(89,-18);g.rotate(Math.PI/2);}
    line(cream,4,78,3,78,61);line(ink,13,12,57,32,30);line(skin,11,32,30,67,42,71,24);
    for(let i=0;i<4;i++)line(skin,3,62+i*3,26,64+i*3,10+Math.abs(i-2)*2);
    line(gold,2,73,44,75,20);
  }else if(id==='arc'){
    ring(55,12,9,skin,4);line(ink,23,55,34,55,52);line(ink,11,27,40,37,29,76,29,85,42);
    line(skin,9,27,40,46,21);line(skin,9,85,42,62,50);
    g.beginPath();g.strokeStyle=gold;g.lineWidth=2;g.arc(54,30,23,-1,1);g.stroke();
  }else if(id==='stance'){
    line(ink,14,46,8,42,36);
    line(cream,10,40,34,58,46,77,48);
    line(gold,2,26,47,26,26,20,32,26,26,32,32);line(cream,2,15,54,94,54);
  }else if(id==='thigh'||id==='ankle'){
    for(const s of [-1,1]){
      line(ink,12,55+s*13,7,55+s*19,32,55+s*21,54);
      line(cream,7,55+s*23,54,55+s*31,56);
      ring(55+s*19,32,3,dark,1.8);
    }
    const y=id==='thigh'?20:44;belt(29,y,81,y);
  }else if(id==='sole'||id==='steps'){
    line(ink,13,31,9,29,45);line(ink,13,78,9,76,45);
    if(id==='sole'){line(gold,5,14,6,16,55,94,55,96,6);line(cream,1,12,6,14,57,96,57,98,6);}
    for(let i=0;i<2;i++){
      const x=i?80:33,y=i&&id==='steps'?39:52;
      line(cream,9,x-8,y-3,x+8,y-3);
      line(dark,2,x-12,y,x+13,y);
    }
    if(id==='steps')line(gold,2,84,16,77,9,71,16);
  }else if(id==='back'||id==='neck'){
    ring(55,13,9,skin,5);line(ink,25,55,34,55,51);line(ink,11,21,48,34,29,76,29,89,48);
    if(id==='back')belt(32,40,78,40);
    else for(let s of [-1,1])line(gold,2,55+s*14,33,55+s*8,39,55+s*14,45);
  }else if(id==='squat'){
    line(ink,12,52,16,36,32,65,38,58,55);ring(54,10,7,skin,3);line(cream,6,54,58,75,58);line(gold,2,30,32,19,32,24,27,19,32,24,37);
  }else if(id==='pin'){
    line(ink,20,27,48,72,48);belt(34,36,91,50);
    line(skin,12,20,9,34,32);line(skin,11,95,11,91,47);
  }else if(id==='palm'){
    for(const s of [-1,1])line(skin,12,55+s*36,50,55+s*7,38,55+s*7,12);
    line(gold,2,54,8,54,41);
  }else{
    line(skin,16,17,45,54,34,68,32);line(ink,18,13,46,39,39);
    if(id==='ring')ring(72,27,15,gold,5);
    if(id==='grip')belt(60,8,87,55);
    for(let i=0;i<4;i++){
      const x=61+i*6;
      line(skin,5,x,34-i,x+(id==='wrist'?18:3),id==='wrist'?22-i*3:24-i);
    }
    line(skin,7,56,30,66,19,71,21);
    if(id==='wrist')line(gold,2,57,13,50,18,56,20);
  }
}
export function detailTools(host,clip,capBox,phaseRow){
  host._motionDetail=null;
  host.canvasWrap?.querySelector?.('.kitDetailFrame')?.remove();
  const choices=detailKinds(clip.clipId);
  if(host.textOnly||!phaseRow?.ownerDocument)return;
  const d=phaseRow.ownerDocument;
  if(!host.staticFallback){
    const camera=d.createElement('select');
    camera.dataset.key='lesson-angle';camera.className='kitSwitch kitAngle';
    camera.setAttribute('aria-label',L('切换示范机位，不改变左右提示','Camera only. Left and right cues stay the same.'));
    for(const [n,zh,en] of [[0,'推荐机位','Auto view'],[1,'左侧机位','Left view'],[-1,'右侧机位','Right view']]){
      const op=d.createElement('option');op.value=String(n);op.textContent=L(zh,en);camera.appendChild(op);
    }
    camera.value=String(host.inspection||0);
    camera.onchange=()=>{
      if(!host.active||host.selectedClip!==clip||host.view!=='player')return;
      host.inspection=Number(camera.value);
      host.stage?.resetOrbit?.();
      host._renderCurrentFrame();
    };
    phaseRow.appendChild(camera);
    const resetOrbit=d.createElement('button');
    resetOrbit.type='button';resetOrbit.className='kitSwitch';resetOrbit.dataset.key='reset-orbit';
    resetOrbit.textContent=L('回正视角','Reset view');
    resetOrbit.title=L('拖动画布可自由旋转，滚轮缩放，双击或点此回正','Drag to rotate, scroll to zoom, double-click or click here to reset');
    resetOrbit.hidden=true;
    resetOrbit.onclick=()=>{
      host.stage?.resetOrbit?.();
      resetOrbit.hidden=true;
      host._renderCurrentFrame();
    };
    host._resetOrbitBtn=resetOrbit;
    phaseRow.appendChild(resetOrbit);
  }
  if(!choices.length)return;
  const frame=d.createElement('div'),caption=d.createElement('span');
  frame.className='kitDetailFrame';frame.hidden=true;frame.append(caption);
  if(host.canvasWrap)host.canvasWrap.appendChild(frame);
  const card=d.createElement('div'),pic=d.createElement('canvas'),hint=d.createElement('span');
  pic.width=220;pic.height=128;pic.setAttribute('aria-hidden','true');
  card.className='kitDiagram';card.hidden=true;card.append(pic,hint);capBox.append(card);
  const wNow=host.canvasWrap?.clientWidth||0,hNow=host.canvasWrap?.clientHeight||0;
  const wideNow=!host.soft&&!host.staticFallback&&wNow>=920&&hNow>=500&&wNow/hNow>1.26;
  const autoDetail=choices[0]==='ring'?'ring':(wideNow&&['grip','wrist','pin'].includes(choices[0])?choices[0]:'');
  let choice=host._motionLast?.id===clip.clipId?host._motionLast.kind:autoDetail;
  const buttons=choices.map(kind=>{
    const b=d.createElement('button');b.type='button';b.className='kitSwitch';b.dataset.key='detail-'+kind;
    const [zh,en,tip,tipEN]=descriptions[kind];
    b.textContent=L(zh,en)+' ⊕';b.title=L(tip,tipEN);b.setAttribute('aria-label',L(zh+'局部观察',en+' detail'));
    b.onclick=()=>{
      choice=choice===kind?'':kind;
      host._motionLast={id:clip.clipId,kind:choice};
      change();host._renderCurrentFrame();
    };
    phaseRow.appendChild(b);return b;
  });
  let priorWidth=0,priorHeight=0,detail=null;
  function change(){
    priorWidth=0;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(choice===choices[i])));
    card.hidden=frame.hidden=true;
    if(!choice)return;
    const desc=descriptions[choice];
    hint.textContent=caption.textContent=choice==='steps'&&(clip.clipId==='seated-heel-toe'||clip.clipId.startsWith('baduanjin')||clip.clipId==='tai-chi-24')?
      L('观察双脚接触地面的位置','Watch where each foot meets the ground.'):L(desc[2],desc[3]);
    drawHint(pic,choice);
    if(host.soft||host.staticFallback||!host.canvasWrap)card.hidden=false;
  }
  host._motionDetail=(w,h)=>{
    if(!choice)return null;
    if(w===priorWidth&&h===priorHeight)return detail;
    priorWidth=w;priorHeight=h;
    const large=!host.soft&&!host.staticFallback&&w>=920&&h>=500&&w/h>1.26&&!!host.canvasWrap;
    card.hidden=large;frame.hidden=!large;
    if(!large){detail=null;return null;}
    const size=Math.round(Math.min(w*.212,h*.32,284)),x=w-size-23,y=Math.round(h*.51-size/2);
    Object.assign(frame.style,{left:x+'px',top:(h-y-size)+'px',width:size+'px',height:size+'px'});
    detail={kind:choice,x,y,size};
    return detail;
  };
  change();
}
