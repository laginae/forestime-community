// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,tint} from './geometry.js';
import {random} from './atlas.js';
import {JOY_LINES,DESK_QUOTES} from './sagereadings.js';
import {L} from './walklang.js';

// 题记使用本机字体和固定材料，数据不写回日志、计时与林地。
export const bambooStone=Object.freeze({x:-6.37,y:1.53,z:-2.3,yaw:.68,w:4.26,h:2.537});
export const folio=Object.freeze({x:0,y:.553,z:.28,w:.421,h:.322});
export const replySheet=Object.freeze({x:0,y:.557,z:.307,w:.394,h:.424});
export const springStele=Object.freeze({x:73.49,z:-76.34,yaw:.145,scale:.61});
const PI=Math.PI;
function paperMesh(root,w,h,name,draw,width,height){
  const cv=document.createElement('canvas');cv.width=width;cv.height=height;
  draw(cv.getContext('2d'),width,height);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
  mesh.name=name;mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;
  root.add(mesh);return mesh;
}
function line(c,x,y,u,v){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function inkBamboo(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(.19);
  c.strokeStyle='#426c5863';c.fillStyle='#446c5549';
  for(let i=0;i<6;i++){
    const cy=-113*i;
    c.lineWidth=12-i;c.lineCap='round';line(c,0,cy,0,cy-104);
    c.lineWidth=5;line(c,-7,cy-107,7,cy-107);
    let sign=i%2?-1:1;
    c.lineWidth=2;
    c.beginPath();c.moveTo(0,cy-3);c.quadraticCurveTo(sign*26,cy-45,sign*104,cy-87);c.stroke();
    for(let j=0;j<6;j++){
      c.save();c.translate(sign*(44+j*10),cy-48-j*6);c.rotate(sign*(.28+j*.38));
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(14,-42,-3,-100+j*4);c.quadraticCurveTo(-13,-40,0,0);c.fill();c.restore();
    }
  }
  c.restore();
}
const steleText=JOY_LINES.map(s=>[...s].filter(v=>!/[\s，。“”]/u.test(v)));
function stoneInk(c,w,h,night){
  c.save();c.scale(w/2016,h/1200);
  const pale=c.createLinearGradient(110,0,1680,1200);
  pale.addColorStop(0,night?'#968b69':'#cec6a1');pale.addColorStop(.44,night?'#ddd09e':'#f6e7be');
  pale.addColorStop(1,night?'#a69e77':'#c6c9a1');
  c.fillStyle=pale;c.fillRect(0,0,2016,1200);
  const r=random(1874);
  for(let i=0;i<2860;i++){
    c.fillStyle=i%2?'#4b614022':'#faf5c54a';c.fillRect(2016*r(),1200*r(),r()*6,r()*3.2);
  }
  inkBamboo(c,88,1332,.92);inkBamboo(c,2034,640,-.71);
  c.strokeStyle='#586949';c.lineWidth=4;c.strokeRect(23,23,1970,1154);
  c.lineWidth=1.3;c.strokeRect(35,35,1946,1130);
  c.textAlign='center';c.textBaseline='middle';
  const glyph=(t,x,y,size,strong=false)=>{
    c.font=(strong?'bold ':'')+size+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif';
    c.fillStyle='#fbefd2';c.fillText(t,x+1.7,y+2);
    c.fillStyle='#273b33';c.fillText(t,x,y);
  };
  [...'乐是心之本体'].forEach((t,i)=>glyph(t,1877,158+i*134,111,true));
  for(let k=0;k<7;k++){
    const x=1646-k*226,set=steleText[k],split=Math.ceil(set.length/2);
    c.strokeStyle='#29493355';c.lineWidth=1.1;line(c,x+113,76,x+113,1119);
    set.forEach((ch,i)=>{
      const col=i>=split?1:0;
      glyph(ch,x+(col?-47:47),140+(i-col*split)*84,74,true);
    });
    c.fillStyle='#984832';c.beginPath();c.arc(x-47,140+(set.length-split-1)*84+58,5,0,TAU);c.fill();
  }
  c.strokeStyle='#636e59';line(c,177,76,177,1119);
  [...'答陆原静书'].forEach((t,i)=>glyph(t,103,117+68*i,56));
  [...'王阳明'].forEach((t,i)=>glyph(t,103,544+68*i,56));
  c.fillStyle='#a34430';c.fillRect(1840,944,81,126);c.strokeStyle='#f8e0b7';c.lineWidth=1.8;c.strokeRect(1845,949,71,116);
  c.fillStyle='#f8e0b7';c.font='bold 46px KaiTi,serif';c.fillText('竹',1881,985);c.fillText('影',1881,1034);
  c.restore();
}
export function addStele(root,night=false,eco=false,world=false){
  const {w,h,y}=bambooStone;
  const frame=new T.Group(),b=new Batch(51984),r=random(1843);
  frame.name='BambooJoyStone';root.add(frame);
  const grey='#6a7866',shale='#526152',moss='#5d7a48',trim='#cfb27e';
  b.box(0,.021,0,w+.71,.425,1.02,shale);
  b.box(0,.174,0,w+.52,.15,.82,grey);
  b.box(0,y,-.07,w+.21,h+.15,.429,grey);
  b.box(0,y,.156,w+.08,h+.08,.049,trim);
  b.box(0,y+h/2+.073,-.052,w+.334,.131,.651,shale);
  for(let i=0;i<19;i++)b.ell((r()-.5)*(w+.18),y+h/2+.133,-.04+r()*.14,r()*.36+.065,.064,.135,tint('#5d723c','#94aa65',r()),[0,r()*.65,.03]);
  for(let d of [-1,1]){
    for(let j=0;j<8;j++){
      const s=.11+r()*.24;
      b.ell(d*(w*.44+r()*.66),.068,.47+r()*.28,s,s*1.13,s*.79,tint(shale,moss,r()),[0,r()*3,r()*.3]);
    }
  }
  const solid=b.mesh(frame,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),!eco,true);
  solid.userData.ownMaterial=true;solid.userData.noOcclude=true;
  const slab=paperMesh(frame,w,h,'YangmingInscription',(c,w,h)=>stoneInk(c,w,h,night),world?756:1008,world?450:600);
  slab.position.set(0,y,.184);
  return {frame,slab,night};
}
export function growBamboo(space,b,l,night,eco){
  const {x,y,z,w,h,yaw}=bambooStone;
  const obj=space.stele=addStele(space.scene,night,eco);
  obj.frame.position.set(x,0,z);obj.frame.rotation.y=yaw;obj.frame.updateMatrixWorld(true);
  const high=obj.highlight=new T.Mesh(new T.PlaneGeometry(220/2016*w,.884*h),new T.MeshBasicMaterial({
    color:'#ae642c',transparent:true,opacity:.175,depthWrite:false,toneMapped:false
  }));
  high.name='JoySelection';obj.frame.add(high);high.position.set(0,y,.193);high.visible=false;
  const r=random(97721);
  const local=(u,v,d)=>[x+u*Math.cos(yaw)+d*Math.sin(yaw),v,z-u*Math.sin(yaw)+d*Math.cos(yaw)];
  for(let k=0;k<(eco?20:36);k++){
    const u=(r()-.5)*8.3,d=-.8-2*r(),size=4+5*r(),lean=(r()-.5)*2,ink=tint('#3e5c41','#738d47',r());
    for(let i=0;i<8;i++){
      const t=i/8,p=local(u+t*lean,t*size-.3,d),q=local(u+(t+.125)*lean,(t+.125)*size-.3,d);
      b.branch(p,q,.074-.024*t,.065-.03*t,ink,6);
      b.tube(q[0],q[1],q[2],.091-.024*t,.057,.086-.024*t,'#a4ad66',6);
      if(q[1]<2.93)continue;
      const sign=r()>.5?1:-1,uu=u+(t+.125)*lean;
      const tip=local(uu+sign*1.15,q[1]+.29,d+.21);
      b.branch(q,tip,.019,.01,ink,4);
      for(let j=0;j<7;j++){
        const f=.34+j*.106,a=uu+sign*f*1.15,v=q[1]+.29*f;
        const pt=local(a,v,d+f*.21);
        const end=local(a+sign*(.18+r()*.34),v+(j%2?.22:-.23),d+f*.21+r()*.25);
        b.tri(pt,local(a+sign*.135,v+.074,d+f*.21-.082),end,tint('#3e6846','#aac269',r()));
      }
    }
  }
  for(const sign of [-1,1]){
    const [lx,,lz]=local(sign*2.765,0,.6);
    b.tube(lx,.45,lz,.143,1.22,.086,'#8c8b75',7);
    b.tube(lx,.891,lz,.31,.162,.23,'#697463',7);
    l.tube(lx,1.174,lz,.148,.425,.159,night?'#ffd278':'#f7dfac',7);
    b.tube(lx,1.533,lz,.39,.276,.05,'#344641',7);
    space.glows.push([lx,1.174,lz,night?1.82:.87]);
  }
  for(let j=0;j<9;j++){
    const u=j/8;
    b.ell(-1.33+u*(x+3.04),.071,-1.0-.45*u+.22*Math.sin(u*PI),.398,.089,.335,tint('#7e907a','#afae8f',r()),[.02,u,.04]);
  }
}
export function markJoy(space,line=-1,conceal=false){
  const s=space?.stele;
  if(!s)return;
  if(!s.sharp&&line>=0){
    const m=s.slab.material.map;
    m.image.width=2016;m.image.height=1200;stoneInk(m.image.getContext('2d'),2016,1200,s.night);
    s.slab.material.map=new T.CanvasTexture(m.image);s.slab.material.map.colorSpace=T.SRGBColorSpace;
    s.slab.material.map.anisotropy=4;s.sharp=true;m.dispose();
  }
  const target=s.highlight;target.visible=line>=0&&line<JOY_LINES.length;
  if(target.visible){
    target.position.x=((1646-line*226)/2016-.5)*bambooStone.w;
    target.material.opacity=conceal?1:.17;target.material.color.set(conceal?'#426348':'#c5762b');
  }
}
function starPage(c,record,n){
  const color='#294759',ink='#182f42',gilt='#ae733d';
  c.strokeStyle=gilt;c.lineWidth=3;c.strokeRect(37,34,1246,932);
  c.lineWidth=1.3;c.strokeRect(52,49,1216,902);
  c.textAlign='left';c.fillStyle=color;c.font='bold 43px Georgia,serif';
  c.fillText('I. KANT',95,128);
  c.textAlign='right';c.font='italic 40px Georgia,serif';c.fillText(record.folio,1221,126);
  c.strokeStyle=gilt;c.lineWidth=2;line(c,94,166,1225,166);line(c,94,793,1225,793);
  c.save();c.translate(244,475);
  for(const r of [71,111,138,151]){
    c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  }
  for(let i=0;i<48;i++){
    const a=i*TAU/48,r=i%4?137:111;
    line(c,r*Math.sin(a),r*Math.cos(a),151*Math.sin(a),151*Math.cos(a));
  }
  c.strokeStyle=color;c.lineWidth=3;
  for(let j=0;j<4;j++){
    c.beginPath();c.ellipse(0,0,112,53,j*PI/4,0,TAU);c.stroke();
  }
  for(let j=0;j<8;j++){
    c.save();c.rotate(j*PI/4);c.fillStyle=j%2?gilt:color;
    c.beginPath();c.moveTo(0,0);c.lineTo(-12,-21);c.lineTo(0,j%2?-49:-88);c.lineTo(12,-21);c.fill();c.restore();
  }
  c.restore();
  function block(words,at,style,fill,lead){
    c.font=style;c.textAlign='left';c.fillStyle=fill;
    const chinese=/[\u3400-\u9fff]/.test(words);
    const width=c.measureText(words).width;
    const limit=chinese&&width>763?Math.min(763,width*.56):763;
    let lines=[],prev='';
    for(const part of words.match(/[^\s\u3400-\u9fff]+\s*|[\u3400-\u9fff]/g)||[]){
      if(prev&&c.measureText(prev+part).width>limit&&!/^[，。！？]/.test(part)){lines.push(prev.trim());prev=''}
      prev+=part;
      if(chinese&&/，$/.test(part)&&width>763&&c.measureText(prev).width>width*.29){
        lines.push(prev.trim());prev='';
      }
    }
    if(prev)lines.push(prev.trim());
    const d=Math.min(lead,244/lines.length);
    lines.forEach((t,i)=>c.fillText(t,442,at+(i-(lines.length-1)/2)*d,770));
  }
  block(record.de||record.en,360,'italic 49px Georgia,serif',ink,65);
  c.strokeStyle=gilt;c.lineWidth=2;line(c,444,496,523,496);
  block(L(record.zh,record.en),641,'43px Georgia,KaiTi,"Microsoft YaHei UI",serif',color,65);
  c.textAlign='left';c.fillStyle=ink;c.font='italic 36px Georgia,"Microsoft YaHei UI",serif';
  c.fillText(L(record.source,record.sourceEn),94,885,952);
  c.fillStyle=color;c.textAlign='right';c.font='bold 37px Georgia,serif';c.fillText('0'+(n+1)+' / 03',1228,886);
}
function drawPage(c,w,h,i,n,night){
  const record=DESK_QUOTES[i][n],spin=i===2;
  c.save();c.scale(w/1320,h/1000);
  const paper=c.createLinearGradient(0,0,1320,720);
  paper.addColorStop(0,night?'#ecce96':'#edd6a6');paper.addColorStop(.35,night?'#f8e7bf':'#fff0d6');paper.addColorStop(1,night?'#d8b27b':'#f1dbb8');
  c.fillStyle=paper;c.fillRect(0,0,1320,1000);
  const r=random(12147);
  for(let j=0;j<4000;j++){
    c.fillStyle=j%2?'#794f2719':'#f2dbad59';
    c.fillRect(r()*1320,r()*1000,r()*9+.5,1);
  }
  if(i===4){starPage(c,record,n);c.restore();return}
  const accent=spin?'#225857':'#863c2a',ink=spin?'#122f39':'#253752';
  c.strokeStyle='#8f6e4482';c.lineWidth=3;c.strokeRect(37,34,1246,932);
  c.fillStyle=accent;c.font='bold 42px Georgia,serif';c.textAlign='left';
  c.fillText(spin?'B. DE SPINOZA':'B. RUSSELL',91,119);
  c.textAlign='right';c.font='italic 38px Georgia,serif';c.fillText(record.folio,1221,118);
  c.strokeStyle=accent;c.lineWidth=3;line(c,87,151,1232,151);
  // 镜片光路与逻辑图分别呼应两间书房。真实出处排在页脚。
  c.strokeStyle=accent;c.lineWidth=3.8;
  if(spin){
    for(const sign of [-1,1]){
      c.beginPath();c.ellipse(210,468,99,172,0,0,TAU);c.stroke();
      line(c,68,468+95*sign,205,468+95*sign);line(c,205,468+95*sign,359,468);
    }
    c.setLineDash([10,8]);line(c,65,468,378,468);line(c,210,247,210,703);c.setLineDash([]);
  }else{
    for(const d of [-1,1]){
      c.beginPath();c.arc(201,449+67*d,113,0,TAU);c.stroke();
      line(c,81,449,317,449);
    }
    c.fillStyle=accent;c.font='italic 41px Georgia,serif';c.textAlign='center';c.fillText('A',202,337);c.fillText('B',202,585);
  }
  c.textAlign='left';c.font='italic 63px Georgia,"Times New Roman",serif';c.fillStyle=ink;
  const lines=[];let lineText='';
  for(const word of record.en.split(' ')){
    const next=lineText?lineText+' '+word:word;
    if(lineText&&c.measureText(next).width>794){lines.push(lineText);lineText=word}else lineText=next;
  }
  if(lineText)lines.push(lineText);
  const gap=Math.min(93,496/lines.length);
  c.fillStyle='#b2864c';c.font='italic 161px Georgia,serif';c.fillText('“',399,303);
  c.font='italic 63px Georgia,"Times New Roman",serif';c.fillStyle=ink;
  lines.forEach((str,k)=>c.fillText(str,406,541+(k-(lines.length-1)/2)*gap,803));
  c.strokeStyle=accent;c.lineWidth=2;line(c,87,808,1232,808);
  c.font='italic 39px Georgia,serif';c.fillStyle=accent;c.fillText(record.sourceEn,89,899,904);
  c.textAlign='right';c.font='bold 38px Georgia,serif';c.fillText('0'+(n+1)+' / 03',1232,899);
  c.restore();
}
export function addPaper(space,b,index,night,eco){
  const {x,y,z,w,h}=folio,spin=index===2;
  const accent=index===4?'#253a4f':spin?'#2d5c57':'#783729';
  const journal=new T.Group();space.scene.add(journal);
  journal.name='ReadingDesk';journal.position.set(x,y,z);journal.rotation.y=spin?.034:-.034;
  const surface=space.paper=paperMesh(journal,w,h,'ReadingLeaf',(c,u,v)=>drawPage(c,u,v,index,0,night),eco?660:1320,eco?500:1000);
  surface.rotation.x=-PI/2;surface.userData.index=index;surface.userData.night=night;surface.userData.page=0;
  journal.updateMatrixWorld(true);
  b.box(x,y-.007,z,w+.026,.009,h+.026,accent,[0,journal.rotation.y,0]);
  for(const d of [-1,1])b.box(.033*d,y-.004,z+.171,.023,.003,.038,'#ceac6d',[0,.05,0]);
  b.box(x-.002,y-.003,z+.002,w,.003,h+.003,'#dbc399',[0,journal.rotation.y+.014,0]);
  // 低矮藏青铜书签，不压字。
  for(const u of [-1,1])b.ell(x+.196*u,y+.0003,z-.148,.009,.002,.009,'#ba8f4f');
}
export function turnPaper(space,page){
  const m=space?.paper;
  if(!m||m.userData.page===page||!DESK_QUOTES[m.userData.index]?.[page])return;
  const cv=m.material.map.image;
  drawPage(cv.getContext('2d'),cv.width,cv.height,m.userData.index,page,m.userData.night);
  m.userData.page=page;m.material.map.needsUpdate=true;
}
// 一则答语分七帧，与屋外竹碑共用原文。笺上保留原句，页码与“竹影”小印均属本作装帧。
function seal(c,x,y,scale=1){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.045);
  c.fillStyle='#a94028';c.fillRect(-48,-46,96,94);
  c.strokeStyle='#f0c692';c.lineWidth=3;c.strokeRect(-42,-40,84,82);
  c.font='bold 35px KaiTi,STKaiti,serif';c.fillStyle='#ffe1b2';
  c.textAlign='center';c.textBaseline='middle';c.fillText('竹',0,-16);c.fillText('影',0,20);c.restore();
}
function sleeveInk(c,w,h,night){
  c.save();c.scale(w/464,h/1200);
  const fabric=c.createLinearGradient(0,0,464,0);
  fabric.addColorStop(0,'#103b37');fabric.addColorStop(.52,night?'#42604c':'#35645a');fabric.addColorStop(1,'#13372f');
  c.fillStyle=fabric;c.fillRect(0,0,464,1200);
  const r=random(7346);
  for(let i=0;i<640;i++){
    c.strokeStyle=i%2?'#ecd79f12':'#27463622';c.lineWidth=.8+r()*1.4;
    const v=1200*r();line(c,0,v,464,v+.34);
  }
  c.strokeStyle='#c79c59';c.lineWidth=4;c.strokeRect(16,14,432,1172);
  c.lineWidth=2;c.strokeRect(26,24,412,1152);
  c.fillStyle='#f9ebc5';c.fillRect(194,71,189,789);
  c.strokeStyle='#c29851';c.lineWidth=4;c.strokeRect(202,80,173,771);
  c.fillStyle='#34382b';c.font='bold 122px KaiTi,STKaiti,SimSun,serif';
  c.textBaseline='middle';c.textAlign='center';
  [...'答陆原静书'].forEach((v,i)=>c.fillText(v,288,194+i*139));
  c.font='61px KaiTi,STKaiti,SimSun,serif';c.fillStyle='#f3db9b';
  [...'阳明手札'].forEach((v,i)=>c.fillText(v,107,564+i*71));
  seal(c,319,1069,1.28);
  c.restore();
}
function replyInk(c,w,h,night,n,conceal){
  c.save();c.scale(w/1200,h/1290);
  const base=c.createLinearGradient(0,0,1150,1210);
  base.addColorStop(0,night?'#d4b484':'#e9d6a9');base.addColorStop(.45,night?'#f1dfb3':'#fff6db');base.addColorStop(1,night?'#e5c691':'#efdaaa');
  c.fillStyle=base;c.fillRect(0,0,1200,1290);
  const r=random(9814+n);
  for(let j=0;j<5800;j++){
    c.fillStyle=j%2?'#74442114':'#fffdf18c';
    c.fillRect(1200*r(),1290*r(),1+r()*8,.8+r()*.9);
  }
  c.strokeStyle='#96582c80';c.lineWidth=2.2;c.strokeRect(37,51,1126,1188);
  c.lineWidth=1;c.strokeRect(47,61,1106,1168);
  for(let j=0;j<5;j++){
    c.strokeStyle='#a061364a';line(c,264+j*189,62,264+j*189,1228);
  }
  c.save();c.globalAlpha=.52;inkBamboo(c,60,1366,1.15);c.restore();
  c.save();c.globalAlpha=.30;inkBamboo(c,1213,458,-.66);c.restore();
  for(const y of [424,856]){
    const crease=c.createLinearGradient(0,y-45,0,y+33);
    for(const [k,v] of [[0,'#6d4b2200'],[.51,'#a6672f12'],[.556,'#86532429'],[.59,'#fff9d582'],[1,'#fff9d500']])crease.addColorStop(k,v);
    c.fillStyle=crease;c.fillRect(0,y-45,1200,80);
  }
  const font='px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif';
  c.textAlign='center';c.textBaseline='middle';c.font='64'+font;c.fillStyle='#686246';
  [...'原静'].forEach((v,i)=>c.fillText(v,1098,155+i*76));
  c.fillStyle='#a94a2d';c.beginPath();c.arc(1097,316,6,0,TAU);c.fill();
  // 把末尾标点作为圈点落在字旁，避免把引号单独压在下一列。
  const text=JOY_LINES[n];
  const chars=steleText[n],cols=Math.ceil(chars.length/7),rows=Math.ceil(chars.length/cols);
  let j=0;
  for(const glyph of text){
    if(/[，。“”]/u.test(glyph)){
      if(conceal)continue;
      const k=glyph==='“'?j:j-1,xy=k%rows;
      const x=925-Math.floor(k/rows)*189,y=176+xy*148;
      c.fillStyle='#ab3a23';c.strokeStyle=c.fillStyle;c.lineWidth=3.3;
      if(glyph==='“'||glyph==='”'){
        const dx=glyph==='“'?66:-66,dy=glyph==='“'?-66:66;
        line(c,x+dx,y+dy,x+dx-Math.sign(dx)*25,y+dy);
        line(c,x+dx,y+dy,x+dx,y+dy-Math.sign(dy)*25);
      }else{
        c.beginPath();c.arc(x+55,y+66,7,0,TAU);
        if(glyph==='。')c.stroke();else c.fill();
      }
      continue;
    }
    const x=925-Math.floor(j/rows)*189,y=176+j%rows*148;
    c.save();c.translate(x+r()*4-2,y+r()*5-2);c.rotate(.042*(r()-.5));
    if(conceal){
      c.fillStyle='#b9ac86';c.beginPath();c.arc(0,0,7,0,TAU);c.fill();
    }else{
      c.fillStyle='#2f372c';c.font='bold '+Math.round(119+r()*5)+font;
      c.fillText(glyph,0,0);
    }
    c.restore();j++;
  }
  c.fillStyle='#3d4939';c.font='75'+font;
  [...'王守仁'].forEach((v,i)=>c.fillText(v,154,653+88*i));seal(c,153,969,1.15);
  c.fillStyle='#825835';c.font='46'+font;
  c.fillText('第'+'一二三四五六七'[n]+'笺',593,1166);
  c.restore();
}
export function addLetter(space,b,night,eco){
  const {x,y,z,w,h}=replySheet;
  const journal=new T.Group();journal.name='BambooCorrespondence';space.scene.add(journal);
  const turn=.029;
  // 三折信笺、错开的底纸和一条朱色丝绦压在案上。
  for(let i=0;i<3;i++)
    b.box(x+.002-i*.002,y-.010+i*.0025,z+.002+i*.001,w,.002,h,i===1?'#c0a26e':'#e5c890',[0,turn+.018*(i-1),0]);
  b.box(-.034,y-.009,z+.236,.023,.003,.10,'#a13a25',[0,.026,0]);
  const m=space.letter=paperMesh(journal,w,h,'ReplyToLu',(c,width,height)=>replyInk(c,width,height,night,0,false),eco?704:1200,eco?757:1290);
  m.userData.night=night;m.userData.page=0;m.userData.conceal=false;
  m.position.set(x,y,z);m.rotation.set(-PI/2,0,turn);
  const g=new T.PlaneGeometry(w,h,8,30),pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)/w+.5,v=pos.getY(i)/h+.5;
    const curl=.012*Math.pow(Math.max(0,u-v-.74)/.26,2);
    pos.setZ(i,.0025*Math.sin(3*PI*v)+.0011*(u-.5)+curl);
  }
  g.computeVertexNormals();m.geometry.dispose();m.geometry=g;
  // 旁边保留一件竹青色笺套，读者点击题签和笺纸有相同效果。
  const sx=-.295,sz=.27,sw=.119,sh=.309,rot=.102;
  b.box(sx,.539,sz,sw+.003,.012,sh+.003,'#273e30',[0,rot,0]);
  const sleeve=space.letterSleeve=paperMesh(journal,sw,sh,'ReplySleeve',(c,w,h)=>sleeveInk(c,w,h,night),eco?232:464,eco?600:1200);
  sleeve.position.set(sx,.546,sz);sleeve.rotation.set(-PI/2,0,rot);
  for(let i=-1;i<=1;i++)b.box(sx+.009,.549,sz+.085+i*.005,sw+.004,.005,.005,i?'#933b2b':'#df8d4c',[0,rot,0]);
  b.ell(sx-.036,.553,sz+.09,.014,.006,.012,'#dba44e');
  // 笺首的白玉镇纸，长度稍短于纸宽。
  b.box(.004,.567,.112,.259,.015,.021,'#90a481',[0,turn,0]);
  b.box(.004,.575,.112,.23,.003,.011,'#c5d4a9',[0,turn,0]);
  for(const d of [-1,1])b.box(.004+.116*d,.567,.112-.003*d,.017,.017,.024,'#b3914f',[0,turn,0]);
  journal.updateMatrixWorld(true);
}
export function turnLetter(space,index,conceal=false){
  const mesh=space?.letter;if(!mesh)return;
  const data=mesh.userData,n=index<0?0:index;
  if(!JOY_LINES[n]||data.page===n&&data.conceal===conceal)return;
  const tex=mesh.material.map,cv=tex.image;
  replyInk(cv.getContext('2d'),cv.width,cv.height,data.night,n,conceal);
  data.page=n;data.conceal=conceal;tex.needsUpdate=true;
}
export function pickReading(space,ray,mode){
  if(space.letter&&(ray.intersectObject(space.letter,false).length||ray.intersectObject(space.letterSleeve,false).length))return 'letter';
  if(space.stele){
    const hit=ray.intersectObject(space.stele.slab,false)[0];
    if(hit){
      const i=Math.round((1646-2016*hit.uv.x)/226);
      return mode==='stele'&&i>=0&&i<7?'joy:'+i:'stele';
    }
  }
  if(space.paper&&ray.intersectObject(space.paper,false).length)return 'paper';
  return null;
}
