// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,tone,TAU} from './geometry.js';
import {random} from './atlas.js';

// 采用森时书院中宗宝本的简体断句。碑面为传统竖排，右起逐列读，每列十字。
export const PRAJNA_SOURCE='《六祖大师法宝坛经》· 般若品第二 · 宗宝本（T48 no. 2008，简体分句）';
export const PRAJNA_VERSE=Object.freeze([
  '说通及心通，如日处虚空。', '唯传见性法，出世破邪宗。',
  '法即无顿渐，迷悟有迟疾。', '只此见性门，愚人不可悉。',
  '说即虽万般，合理还归一。', '烦恼暗宅中，常须生慧日。',
  '邪来烦恼至，正来烦恼除。', '邪正俱不用，清净至无余。',
  '菩提本自性，起心即是妄。', '净心在妄中，但正无三障。',
  '世人若修道，一切尽不妨。', '常自见己过，与道即相当。',
  '色类自有道，各不相妨恼。', '离道别觅道，终身不见道。',
  '波波度一生，到头还自懊。', '欲得见真道，行正即是道。',
  '自若无道心，暗行不见道。', '若真修道人，不见世间过。',
  '若见他人非，自非却是左。', '他非我不非，我非自有过。',
  '但自却非心，打除烦恼破。', '憎爱不关心，长伸两脚卧。',
  '欲拟化他人，自须有方便。', '勿令彼有疑，即是自性现。',
  '佛法在世间，不离世间觉。', '离世觅菩提，恰如求兔角。',
  '正见名出世，邪见是世间。', '邪正尽打却，菩提性宛然。',
  '此颂是顿教，亦名大法船。', '迷闻经累劫，悟则刹那间。'
]);

// 西院侧墙朝东，顺着正殿的进深布置，来路因此能望见整座大殿。
export const inscription={x:-10.94,y:1.69,z:-4.04,yaw:1.17,w:6.25,h:2.466};
const column=(i)=>31.5-i, GRID=34;
const charAt=i=>[...PRAJNA_VERSE[i]].filter(c=>c!=='，'&&c!=='。');
const GOLD='#f6d798',JADE='#25423e';
function strokePath(c,points){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function carveMap(night,detail){
  // 内容完全来自本机偈文。近看时才换成高清贴图，不在远景常驻大尺寸纹理。
  const cv=document.createElement('canvas');
  cv.width=detail?2720:1088;cv.height=detail?1072:429;
  const c=cv.getContext('2d');c.scale(cv.width/2720,cv.height/1072);
  const r=random(71529),stone=c.createLinearGradient(0,0,230,1072);
  stone.addColorStop(0,night?'#101824':'#182f36');stone.addColorStop(.34,night?'#142630':'#2a4748');stone.addColorStop(.78,night?'#19313a':'#2e5050');stone.addColorStop(1,'#172f33');
  c.fillStyle=stone;c.fillRect(0,0,2720,1072);
  for(let i=0;i<20;i++){
    const cx=120+2460*r(),cy=1072*r(),g=c.createRadialGradient(cx,cy,1,cx,cy,80+560*r());
    g.addColorStop(0,i%2?'#bdd5c412':'#120e1816');g.addColorStop(1,'#19373c00');
    c.fillStyle=g;c.fillRect(0,0,2720,1072);
  }
  for(let i=0;i<(detail?4300:810);i++){
    c.fillStyle=i%2?'#cee5d11b':'#08090a20';c.fillRect(2720*r(),1072*r(),r()*6,1+r()*1.8);
  }
  // 山影置于碑底，上面留出无干扰的正文。
  for(let j=0;j<3;j++){
    c.fillStyle=['#99baaa26','#96b7a428','#15292474'][j];
    c.beginPath();c.moveTo(0,1072);
    for(let x=0;x<=2722;x+=5)c.lineTo(x,934+j*38+45*Math.cos(.007*x-j*8)+17*Math.sin(.026*x+j*.4)+r()*10);
    c.lineTo(2720,1072);c.closePath();c.fill();
  }
  for(const inset of [16,28]){
    c.strokeStyle=inset===16?'#ddbc75':'#c19659';c.lineWidth=inset===16?3:1.5;
    c.strokeRect(inset,inset,2720-2*inset,1072-2*inset);
  }
  for(const d of [-1,1])for(const e of [-1,1]){
    c.save();c.translate(d<0?0:2720,e<0?0:1072);c.scale(-d,-e);c.lineWidth=3;c.strokeStyle='#f7d896';
    strokePath(c,[[28,125],[60,125],[60,79],[28,79],[28,102],[92,102],[92,52],[43,52],[43,28],[134,28]]);
    c.restore();
  }
  for(let i=0;i<2;i++){
    const cx=i?350:2370,glow=c.createRadialGradient(cx,660,0,cx,660,480);
    glow.addColorStop(0,night?'#e58d2933':'#bf93511f');glow.addColorStop(1,'#d4a85900');
    c.fillStyle=glow;c.fillRect(0,0,2720,1072);
  }
  for(let j=0;j<=30;j++){
    c.strokeStyle=j%2?'#f3d3901a':'#f3d39038';c.lineWidth=j%2?1:1.8;
    strokePath(c,[[160+j*80,112],[160+j*80,947]]);
  }
  c.textAlign='center';c.textBaseline='middle';
  const letter=(text,x,y,size,ink=GOLD,heavy=false)=>{
    c.font=(heavy?'bold ':'')+size+'px KaiTi,STKaiti,"Noto Serif CJK SC",SimSun,serif';
    c.fillStyle='#0c191c';c.fillText(text,x+1.5,y-2.4);
    c.fillStyle=ink;c.fillText(text,x,y);
  };
  for(let i=0;i<30;i++){
    const x=column(i)*80,chars=charAt(i);
    chars.forEach((ch,j)=>letter(ch,x,159+79*j+(j>=5?40:0),67,night?'#ffdf97':'#ffe9b1',true));
    c.fillStyle='#cd9453';c.beginPath();c.arc(x,535,3.2,0,TAU);c.fill();
  }
  [...'般若品'].forEach((s,i)=>letter(s,2620,162+i*59,48,'#e4c58e'));
  [...'无相颂'].forEach((s,i)=>letter(s,2620,430+i*116,91,'#ffdf93',true));
  [...'六祖法宝坛经'].forEach((s,i)=>letter(s,95,348+i*61,45,'#e9d0a0'));
  c.fillStyle='#bd4933';c.fillRect(65,828,70,101);c.strokeStyle='#f2bf87';c.strokeRect(68,831,64,95);
  c.fillStyle='#ffe6c0';c.font='bold 40px KaiTi,STKaiti,serif';
  c.fillText('松',100,861);c.fillText('月',100,904);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
export function wallDetail(space,active){
  if(!space.wall||!active||space.wall.userData.sharp)return;
  const mesh=space.wall,prev=mesh.material.map;
  mesh.material.map=carveMap(mesh.userData.night,true);
  mesh.userData.sharp=true;prev.dispose();
}
export function highlightVerse(space,index,conceal=false){
  if(!space?.highlight)return;
  const high=space.highlight;
  high.visible=Number.isInteger(index)&&index>=0&&index<30;
  if(high.visible){
    high.position.x=(column(index)/GRID-.5)*inscription.w;
    high.material.blending=conceal?T.NormalBlending:T.AdditiveBlending;
    high.material.opacity=conceal?1:.34;high.material.color.set(conceal?'#965338':'#ffaf39');
  }
}
export function pickVerse(space,ray,reading){
  if(!space?.wall)return null;
  const hit=ray.intersectObject(space.wall,false)[0];
  if(!hit||!hit.uv)return null;
  const k=31-Math.floor(hit.uv.x*GRID);
  return reading&&k>=0&&k<30?'verse:'+k:'wall';
}
export function addWall(space,night,eco){
  const {x,y,z,yaw,w,h}=inscription;
  const wall=new T.Group(),b=new Batch(7821),l=new Batch(921);
  wall.name='PrajnaCourt';wall.position.set(x,0,z);wall.rotation.y=yaw;
  const gold='#c28f46',rock='#aaa190',tile='#294551',wood='#733425';
  b.box(0,.13,0,w+.91,.37,1.15,'#635e54');
  b.box(0,.319,0,w+.75,.125,.83,rock);
  b.box(0,y,-.078,w+.6,h+.3,.47,'#d7c8aa');
  b.box(0,y,.144,w+.23,h+.17,.104,'#a48347');
  b.box(0,y,.193,w+.18,h+.129,.053,JADE);
  b.box(0,y+h*.5+.154,0,w+.82,.16,.65,wood);
  const plaque=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:carveMap(night,false),toneMapped:false}));
  plaque.name='PrajnaInscription';plaque.position.set(0,y,.224);plaque.userData.night=night;
  wall.add(plaque);space.wall=plaque;
  const shine=new T.Mesh(new T.PlaneGeometry(w/GRID*.965,h*.795),new T.MeshBasicMaterial({
    color:'#ffaf39',transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  }));
  shine.position.set(0,y,.228);shine.visible=false;
  wall.add(shine);space.highlight=shine;
  const ledge=h/2+y+.29;
  for(const s of [-1,1]){
    const cx=s*(w/2+.294);
    b.box(cx,1.63,0,.277,3.01,.55,wood);
    for(const q of [.32,.59,2.846,3])b.box(cx,q,0,.346,.108,.625,q===.32?rock:gold);
    b.box(cx,1.722,.28,.028,2.16,.022,gold);
    b.box(cx,.385,0,.519,.41,.76,'#847869');
    b.box(cx,3.136,0,.631,.21,.845,tile);
    // 两端护壁小灯，避免占用正文空间。
    const u=cx+s*.36;
    b.tube(u,.658,.375,.104,1.392,.068,'#4e4538',8);
    b.tube(u,1.374,.375,.218,.1,.212,gold,8);
    l.tube(u,1.6,.375,.146,.384,.16,night?'#ffd075':'#ffebb1',8);
    b.tube(u,1.88,.375,.308,.21,.047,tile,8);
    b.ell(u,2.023,.375,.054,.103,.054,gold);
    for(let j=0;j<4;j++)b.tube(u+.16*Math.cos(j*TAU/4),1.617,.375+.16*Math.sin(j*TAU/4),.018,.46,.018,wood,4);
    space.glows.push([x+u*Math.cos(yaw)+.375*Math.sin(yaw),1.6,z-u*Math.sin(yaw)+.375*Math.cos(yaw),1.1]);
    const at=(t,u)=>[t*(w/2+.62),ledge+.35*(1-u)+Math.pow(t,6)*(.176+u*.14),s*u*.7];
    const count=eco?32:58;
    for(let j=0;j<count;j++){
      const u=j/count*2-1,v=(j+1)/count*2-1;
      b.quad(at(u,0),at(u,1),at(v,1),at(v,0),tone(tile,1+.13*(j%2)));
      b.branch(at(u,0),at(u,1),.049,.055,'#456271',5);
      b.beam(at(u,1),at(v,1),.106,.115,tile);
    }
  }
  b.box(0,ledge+.388,0,w+1.24,.136,.135,tile);
  for(const s of [-1,1]){
    const tx=s*(w/2+.619);
    b.ell(tx,ledge+.525,0,.144,.18,.117,tile);
    b.ell(tx,ledge+.703,0,.065,.073,.065,gold);
  }
  const g=b.mesh(wall,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),!eco,true);
  g.name='PrajnaScreen';l.mesh(wall,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  space.scene.add(wall);wall.updateMatrixWorld(true);
  space.anchors.court=[-5.74,1.57,-.43,1.41];
}
