// SPDX-License-Identifier: MPL-2.0
// 分式学习与正式播放使用同一模型，只有读权限。没有课程指令、语音、完成回执或偏好写入。
import {L} from './walklang.js';
import {formName,tx} from './coachlabels.js';
import {sampleClipAt} from './coachclips.js';
const mk=(p,tag,cls='',label='')=>{const node=document.createElement(tag);if(cls)node.className=cls;
  if(label)node.textContent=label;p.append(node);return node;};
const click=(p,key,label,fn,cls='')=>{const b=mk(p,'button',cls,label);b.type='button';b.dataset.key=key;b.onclick=fn;return b;};
const badge=n=>String(n).padStart(2,'0');
const stamp=n=>badge(Math.floor(n/60))+':'+badge(Math.floor(n%60));
const views=['front','left','right','feet','hands'];
const paired=new Set([1,2,3,4,6]);

// 以原片中同一式的左、右完整重复为单位。最后一式保留连续七次起落。
export function studySections(clip){
  const forms=clip.forms||[],brocade=clip.cameraPreset==='brocade';
  return forms.map((f,i)=>{
    const b=forms[i+1]?.at??clip.prepSec+clip.activeSec;
    const repeats=f.cycles||1;
    const length=(b-f.at)/repeats;
    return {title:formName(f,i),angle:brocade?[1,0,0,2,1,1,1,1][i]:[0,0,0,1,0,2,1,2,0,0,0,1,1,0,2,1,2,0,1,0,2,1,0,0][i],
      start:f.at,end:b,pair:brocade&&paired.has(i),repeats,length};
  });
}

export function formTools(library,p,x,compact=false){
  const h=library.host;
  if(!library.allow.has(x.id))return;
  if(x.id.startsWith('standing-pole')){
    if(compact)return;
    const wrap=mk(p,'div','poleLength');
    mk(wrap,'strong','',L('抱圆保持','Hold'));
    for(const n of [26,60,90]){
      const id=n===26?'standing-pole':'standing-pole-'+n;
      if(!library.allow.has(id))continue;
      const b=click(wrap,'hold-'+n,L(n+' 秒',n+'s'),()=>{library.view('home',id);});
      b.setAttribute('aria-pressed',String(id===x.id));
    }
    mk(wrap,'small','',L('起势与抬手 14 秒，收势 8 秒。仅保持段变化。','14s to prepare and lift, 8s to finish. Only the hold changes.'));
    return;
  }
  if(!x.clip.forms?.length)return;
  const btn=click(p,'study-'+x.id,L('分式学习','Form study'),()=>openFormStudy(h,x.clip,btn),'formStudyLink');
  btn.setAttribute('aria-label',L('分式学习 · '+x.title,'Form study · '+x.en));
}

// WebGL 不可用或采用减少动态时，只绘制由原动作骨架投影得到的定格小样。
function poster(pic,kin,angle){
  if(!kin)return;
  const ctx=pic.getContext('2d'),w=pic.width,h=pic.height;
  const theta=angle==='left'? .55:angle==='right'?-.55:angle==='feet'? .35:0;
  const cs=Math.cos(theta),sn=Math.sin(theta);
  const upper=angle==='hands';
  const scale=Math.min(w/2.12,h/(angle==='feet'?1.08:upper?1.61:2.37))/kin.scale.hScale;
  const project=([x,y,z])=>[w/2-scale*(x*cs+z*sn),(upper?h*.5+1.325*kin.scale.hScale*scale:h*.91)-scale*(y+(z*cs-x*sn)*.115)];
  const line=(points,color,size)=>{
    ctx.beginPath();for(const point of points)ctx.lineTo(...project(point));
    ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=size*scale*kin.scale.hScale;ctx.stroke();
  };
  const s=kin.scale.hScale;
  const disc=(a,r,col,ry=r)=>{
    const [x,y]=project(a);ctx.beginPath();ctx.ellipse(x,y,r*s*scale,ry*s*scale,0,0,2*Math.PI);
    ctx.fillStyle=col;ctx.fill();
  };
  const mat=ctx.createLinearGradient(0,0,0,h);mat.addColorStop(0,'#f4f5ea');mat.addColorStop(1,'#d9e8d6');
  ctx.fillStyle=mat;ctx.fillRect(0,0,w,h);
  // 用髋、肩和鞋的真实接触点画轮廓，即使 WebGL 失效也可辨认支撑。
  for(const leg of [kin.legL,kin.legR])disc([leg.ankle[0],0,leg.ankle[2]],.145,'#bed4bf',.025);
  line([[-1,0,0],[1,0,0]],'#afc6ad',.009);
  const leg=(v,col)=>{
    line([v.hip,v.knee],col,.126);
    line([v.knee,v.ankle],col,.098);
    const a=v.ankle,b=[a[0],a[1]-.055*s,a[2]-.108*s];
    line([[a[0],a[1]-.051*s,a[2]+.008*s],b],'#f8f2d5',.093);
    line([[a[0],a[1]-.04*s,a[2]+.008*s],[b[0],b[1]+.025*s,b[2]]],'#365349',.088);
  };
  const arm=(v,skin,coat)=>{
    line([v.shoulder,v.elbow],coat,.094);
    line([v.elbow,v.wrist],skin,.073);
    line([v.wrist,v.palm],skin,.06);disc(v.palm,.043,skin);
    const end=v.palm.map((x,i)=>x+(x-v.wrist[i])*.87);
    line([v.palm,end],skin,.046);
  };
  const far=sn>=0?'L':'R',close=sn>=0?'R':'L';
  leg(kin['leg'+far],'#4d6372');leg(kin['leg'+close],'#324855');
  line([kin.chestPos,kin.headPos],'#c68961',.094);
  line([kin.pelvisPos,kin.chestPos],'#2d6655',.255);
  line([kin.armL.shoulder,kin.armR.shoulder],'#31725f',.139);
  const head=kin.headPos;
  disc(head,.114,'#644131',.129);
  disc([head[0]+.018*s*sn,head[1]-.015*s,head[2]-.036*s],.094,'#d99970',.10);
  disc([head[0],head[1]+.12*s,head[2]+.048*s],.048,'#5b3e33');
  for(const dx of [-.041,.041])disc([head[0]+dx*s,head[1]-.012*s,head[2]-.116*s],.009,'#3d453c',.013);
  arm(kin['arm'+far],'#bb7754','#276351');
  arm(kin['arm'+close],'#e3a675','#287562');
}

async function openFormStudy(h,clip,opener){
  if(h.formStudy||!h.active||h.view!=='selector'||h.machine.hostPaused||h.machine.hidden||
      h.interrupted||!h.library.allow.has(clip.clipId))return;
  const forms=studySections(clip);
  if(!forms.length)return;
  const isBrocade=clip.cameraPreset==='brocade';
  const session=h.machine.restSession;
  const dialog=mk(document.body,'dialog','ftForms');
  dialog.setAttribute('aria-label',L('分式学习','Form study'));
  const row=mk(dialog,'header','ffTop');
  const first=mk(row,'div','ffName');
  mk(first,'span','ffBadge',L('分式学习','Form study'));
  mk(first,'strong','',isBrocade?L('八段锦','Baduanjin'):L('二十四式太极','Tai Chi · 24 forms'));
  const remaining=mk(row,'span','ffTime');
  const dismiss=click(row,'study-dismiss',L('返回选课','Back'),()=>close(true),'ffExit');
  const grid=mk(dialog,'div','ffGrid'),main=mk(grid,'div','ffMain');
  const scene=mk(main,'div','ffScene');
  const tone=mk(scene,'div','ffLabels');
  const marker=mk(tone,'strong',''),support=mk(tone,'span','');
  const fallback=mk(scene,'canvas','ffStill');fallback.hidden=true;
  const reader=mk(scene,'div','ffMissing',L('正在加载原动作…','Loading poses…'));
  const progress=mk(main,'div','ffSlider');
  const stampNow=mk(progress,'time',''),seek=mk(progress,'input','ffRange'),stampEnd=mk(progress,'time','');
  seek.type='range';seek.min='0';seek.max='1';seek.step='.01';
  seek.setAttribute('aria-label',L('本式预览进度','Preview position'));
  const controls=mk(main,'div','ffControls');
  const play=click(controls,'study-play',L('播放本式','Play form'),()=>toggle(),'ffPrimary');
  const replay=click(controls,'study-repeat','',()=>restart(),'ffReplay');
  const speed=mk(controls,'select','ffSpeed');
  speed.setAttribute('aria-label',L('分式回看速度','Study speed'));
  for(const ratio of [.5,.75,1])speed.add(new Option(ratio+'×',String(ratio)));
  speed.value=String(h.previewPct>=100?1:.75);
  const mirror=click(controls,'study-mirror','',()=>{mirrored=!mirrored;draw();});
  const options=mk(controls,'select','ffView');
  options.setAttribute('aria-label',L('选择学习角度','Study camera'));
  for(const [i,s] of [L('正面','Front'),L('左斜侧','Left angle'),L('右斜侧','Right angle'),L('看脚步','Footwork'),L('看手法','Hands')].entries())
    options.add(new Option(s,views[i]));
  const aside=mk(grid,'aside','ffAside');
  const number=mk(aside,'small','ffNo');
  const title=mk(aside,'h2');
  const description=mk(aside,'p','ffTip');
  const cycles=mk(aside,'div','ffCycles');
  const nav=mk(aside,'div','ffNav'),list=mk(aside,'div','ffIndex');
  const previous=click(nav,'study-prev',L('上一式','Previous'),()=>load(index-1));
  const next=click(nav,'study-next',L('下一式','Next'),()=>load(index+1));
  const items=forms.map((f,i)=>{
    const b=click(list,'study-form-'+i,'',()=>load(i));
    mk(b,'span','',badge(i+1));mk(b,'strong','',f.title);
    return b;
  });
  const bottom=mk(dialog,'footer');
  mk(bottom,'span','',L('静音缩幅示意 · 只观看，不计入已练。','Silent, reduced-range preview. No exercise logged.'));
  click(bottom,'study-rest',L('退出跟练','Exit demos'),()=>{close(false);h.requestPlain();});
  let index=0,start=0,end=0,position=0,cycle=-1,mirrored=h.mirrored,stage=null,kinFn=null,playing=false,last=0;
  let ended=false,raf=0,tick=0,staticOnly=!!(h.soft||h.staticFallback||h.textOnly),resize=null,angleLocked=false;
  let owned=false;
  const valid=()=>h.formStudy?.dialog===dialog&&h.active&&h.view==='selector'&&h.machine.restSession===session&&
      !h.machine.hidden&&!h.machine.hostPaused&&!h.interrupted&&h.machine.mode!=='expired'&&h.library.allow.has(clip.clipId)&&!document.hidden;
  function close(restore){
    if(ended)return;
    ended=true;playing=false;
    cancelAnimationFrame(raf);clearInterval(tick);
    resize?.disconnect();
    document.removeEventListener('visibilitychange',check);
    window.removeEventListener('blur',pause);
    if(owned&&h.canvas&&h.canvasWrap){
      h.canvasWrap.append(h.canvas);h.canvas.hidden=false;
      if(stage&&!stage.disposed)stage.camera.clearViewOffset();
    }
    dialog.close();dialog.remove();
    if(h.formStudy?.dialog===dialog)h.formStudy=null;
    if(restore&&h.active&&h.view==='selector'){
      h._drawPortrait();
      if(opener.isConnected)opener.focus({preventScroll:true});
    }
  }
  function check(){
    if(!valid())return close(h.active&&h.view==='selector'&&!h.machine.hidden);
    const ms=h.machine.getDisplayRemainingMs(performance.now());
    if(ms<=0)return close(false);
    remaining.textContent=stamp(Math.ceil(ms/1000));
  }
  function pause(){playing=false;cancelAnimationFrame(raf);last=0;buttons();}
  function buttons(){
    play.textContent=staticOnly?L('下一帧','Next pose'):playing?L('暂停','Pause'):position>=end?L('重看','Replay'):L('播放','Play');
    play.setAttribute('aria-pressed',String(playing));
    replay.textContent=forms[index].pair?L('重看这一对','Replay pair'):L('从头看','From start');
    replay.title=forms[index].pair?L('从当前一对的起点看左右两侧','Watch both sides of the current pair'):L('从本段开始重看','Watch from the start');
    speed.hidden=staticOnly;
    mirror.textContent=mirrored?L('镜像开','Mirror on'):L('镜像关','Mirror off');
    mirror.setAttribute('aria-pressed',String(mirrored));
  }
  function draw(){
    if(ended||!valid())return;
    const sample=sampleClipAt(clip,Math.min(position,end-.00001),{mirrored});
    if(stage&&!stage.disposed){
      try{
        stage.renderSample(sample,{soft:true,hideInset:true,formView:options.value});
        reader.hidden=true;
      }catch{
        h.canvas.hidden=true;stage=null;staticOnly=true;
      }
    }
    if(!stage&&kinFn){
      fallback.hidden=false;reader.hidden=true;
      const rect=scene.getBoundingClientRect();
      fallback.width=Math.floor(rect.width*1.5);fallback.height=Math.floor(rect.height*1.5);
      poster(fallback,kinFn(sample),options.value);
    }
    seek.value=String(position-start);
    stampNow.textContent=stamp(Math.floor(position-start+.001));
    const side=sample.side.userSide;
    marker.textContent=side==='both'?badge(index+1):side==='left'?L('你的左侧','Your left'):L('你的右侧','Your right');
    const moving=sample.rig.footL.mode==='swing'?'left':sample.rig.footR.mode==='swing'?'right':'';
    if(moving){
      const userLeft=(moving==='left')!==mirrored;
      support.textContent=userLeft?L('左脚移动','Left foot moving'):L('右脚移动','Right foot moving');
    }else support.textContent=sample.rig.footL.mode==='toe_roll'?L('提踵','Heel raise'):L('双脚落地','Both feet down');
    const cap=tx(sample.subCaption);
    if(description.textContent!==cap)description.textContent=cap;
    if(forms[index].repeats>1){
      const n=Math.min(forms[index].repeats,Math.floor((sample.tSec-forms[index].start)/forms[index].length)+1);
      for(const b of cycles.querySelectorAll('button'))b.classList.toggle('ffCurrent',Number(b.dataset.cycle)===n-1);
    }
    buttons();
  }
  function frame(t){
    if(!playing||ended)return;
    if(!valid())return close(false);
    if(!last)last=t;
    const dt=t-last;
    if(dt>800){pause();return;}
    if(dt>=1000/30-1){
      position=Math.min(end,position+dt*Number(speed.value)/1000);last=t;draw();
      if(position>=end||staticOnly){pause();return;}
    }
    raf=requestAnimationFrame(frame);
  }
  function toggle(){
    if(!valid()||!kinFn)return;
    if(playing){pause();return;}
    if(staticOnly){
      const frame=clip.keyframes.find(k=>k.t>position+.03&&k.t<end);
      position=frame?frame.t:start;draw();return;
    }
    if(position>=end)position=start;
    playing=true;last=0;buttons();raf=requestAnimationFrame(frame);
  }
  function restart(){
    if(forms[index].pair&&cycle<0&&forms[index].repeats>1){
      const n=Math.min(forms[index].repeats-1,Math.floor((position-start)/forms[index].length));load(index,n);
    }
    pause();position=start;draw();if(!staticOnly)toggle();
  }
  function load(i,n=-1){
    if(i<0||i>=forms.length||ended)return;
    pause();index=i;cycle=n;
    const f=forms[i],max=f.repeats;
    start=f.start+(n<0?0:n*f.length);end=n<0?f.end:start+f.length;
    if(!angleLocked)options.value=views[f.angle];
    previous.disabled=i===0;next.disabled=i===forms.length-1;
    number.textContent=L('第 '+(i+1)+' 式','Form '+(i+1))+'  /  '+forms.length+'     ·     '+stamp(end-start);
    title.textContent=f.title;
    cycles.hidden=max<=1;cycles.replaceChildren();
    if(max>1)for(let j=-1;j<max;j++){
      const label=j<0?L('全式','All'):f.pair?L('第 '+(j+1)+' 对','Pair '+(j+1)):String(j+1);
      const b=click(cycles,'study-cycle-'+j,label,()=>load(i,j));b.dataset.cycle=String(j);
      b.setAttribute('aria-pressed',String(n===j));
    }
    items.forEach((b,k)=>{b.setAttribute('aria-pressed',String(i===k));});
    list.scrollTop=Math.max(0,items[i].offsetTop-list.clientHeight*.42);
    list.scrollLeft=Math.max(0,items[i].offsetLeft-(list.clientWidth-items[i].offsetWidth)/2);
    seek.max=String(end-start);stampEnd.textContent=stamp(end-start);
    position=start;draw();
  }
  function key(e){
    e.stopPropagation();
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(e.code==='Escape'){e.preventDefault();close(true);return;}
    if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;
    if(e.code==='KeyP'||e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)toggle();}
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();load(index+(e.code==='ArrowLeft'?-1:1));}
  }
  seek.oninput=()=>{pause();position=Math.min(end,start+Number(seek.value));draw();};
  options.onchange=()=>{angleLocked=true;pause();draw();};
  dialog.onkeydown=key;
  dialog.oncancel=e=>{e.preventDefault();close(true);};
  dialog.onclose=()=>close(true);
  h.portraitRequest++;
  h.formStudy={dialog,close};
  dialog.showModal();
  dismiss.focus();
  document.addEventListener('visibilitychange',check);
  window.addEventListener('blur',pause);
  tick=setInterval(check,250);check();
  load(0);
  try{
    const mod=await import('./coachrig.js');
    if(ended||!valid())return close(false);
    kinFn=mod.evaluateCoachKinematics;
    if(!staticOnly){
      h.canvas.hidden=false;scene.prepend(h.canvas);owned=true;
      if(!h.stage)h._createStage(mod);
      stage=h.stage;stage.camera.clearViewOffset();
      stage.setCameraPreset(clip.cameraPreset);stage.resize();
    }
    resize=new ResizeObserver(()=>{if(!ended){stage?.resize();draw();}});
    resize.observe(scene);
    draw();
  }catch{
    staticOnly=true;
    if(kinFn)draw();
    else{
      reader.textContent=L('无法加载模型，可查看每式名称与说明。','Model unavailable. Browse form names and notes.');
      play.disabled=replay.disabled=true;
    }
  }
}
