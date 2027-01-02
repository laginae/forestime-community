// SPDX-License-Identifier: MPL-2.0
// 星穹书斋。第五处只有林中建筑、书信和器物，不构建人物。
// 静态雕花使用合批几何，前景星盘的活动部件单独绕黄铜轴转动。
import * as T from './three.module.min.js';
import {Batch,TAU,tint,tone} from './geometry.js';
import {random} from './atlas.js';
import {addPaper} from './sageinscriptions.js';
import {L} from './walklang.js';

const PI=Math.PI,half=PI/2,cos=Math.cos,sin=Math.sin;
const ink='#142e39',jade='#2f635d',verdigris='#457c74',ivory='#e2d4af',stone='#b5aa91',
      gold='#ca9045',bronze='#905626',shine='#f6d98a',bay='#223e48',wood='#653522',bark='#3e241d';

function surface(root,name,x,y,z,w,h,n,m,draw,disc=false){
  const cv=document.createElement('canvas');
  cv.width=n;cv.height=m;
  draw(cv.getContext('2d'),n,m);
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const obj=new T.Mesh(disc?new T.CircleGeometry(w/2,64):new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
  obj.position.set(x,y,z);obj.name=name;root.add(obj);return obj;
}
function poly(c,points,color,fill=false){
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
}
function circ(c,x,y,r,color,fill=false){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
}
function path(b,at,start,end,n,w,col){
  let p=at(start);
  for(let i=1;i<=n;i++){
    const q=at(start+(end-start)*i/n);
    b.branch(p,q,w,w,col,5);p=q;
  }
}
function circle(b,x,y,z,r,w,col,n=36){
  path(b,a=>[x+r*cos(a),y+r*sin(a),z],0,TAU,n,w,col);
}
function rosette(b,x,y,z,r,metal=gold){
  for(let j=0;j<8;j++){
    const a=j*PI/4,q=j%2?.57:1;
    const top=[x+r*q*cos(a),y+r*q*sin(a),z];
    const mid=[x,y,z+r*.27];
    for(const d of [-1,1])b.tri(mid,top,[x+r*.26*cos(a+d*PI/8),y+r*.26*sin(a+d*PI/8),z],d>0?metal:shine);
  }
}
function clockwork(c,w){
  c.save();c.scale(w/512,w/512);
  const bg=c.createRadialGradient(220,185,2,244,231,308);
  bg.addColorStop(0,'#364c61');bg.addColorStop(.76,'#152e42');bg.addColorStop(1,'#1a1e32');
  c.fillStyle=bg;c.fillRect(0,0,512,512);
  c.lineWidth=4;for(const r of [241,212,150,145,120])circ(c,256,256,r,'#e0be77');
  c.font='bold 38px Georgia,serif';c.textBaseline='middle';c.textAlign='center';
  for(const [i,t] of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].entries()){
    c.fillStyle='#ffdfa4';const a=i*TAU/12;
    c.fillText(t,256+sin(a)*181,256-cos(a)*181);
  }
  for(let j=0;j<60;j++){
    const a=j*TAU/60;
    c.lineWidth=j%5?1.9:5.3;
    poly(c,[218,236].map(r=>[256+sin(a)*r,256-cos(a)*r]),'#f2c975');
  }
  c.lineWidth=10;c.lineCap='round';
  for(const [a,r] of [[-.88,113],[1.05,167]]){
    poly(c,[-24,r].map(s=>[256+sin(a)*s,256-cos(a)*s]),'#fce8ac');
    circ(c,256+sin(a)*r*.78,256-cos(a)*r*.78,10,'#fce8ac',true);
  }
  circ(c,256,256,17,'#e2af50',true);circ(c,256,256,7,'#472a1b',true);
  c.restore();
}
function lancet(b,l,x,y,z,w,h,night){
  const r=w/2,top=y+h-r;
  const shade=night?'#ffcd77':'#91b4ba';
  b.box(x,y+(h-r)/2,z,w+.21,h-r+.21,.19,ivory);
  l.box(x,y+(h-r)/2,z+.11,w,h-r,.04,shade);
  for(let j=0;j<12;j++){
    const pt=i=>[x+cos(i*PI/12)*r,top+sin(i*PI/12)*r,z+.14];
    l.tri([x,top,z+.14],pt(j),pt(j+1),shade);
    if(j%3===0)b.branch([x,top,z+.16],pt(j),.021,.021,ink,4);
  }
  path(b,a=>[x+r*cos(a),top+r*sin(a),z+.16],0,PI,16,.091,ivory);
  for(const d of [-1,0,1])b.box(x+d*r,(y+top)/2,z+.165,d?.087:.054,h-r,.086,d?ink:bay);
  for(let j=0;j<4;j++)b.box(x,y+(h-r)*j/3,z+.17,w,.048,.09,bay);
  b.box(x,y-.083,z+.09,w+.37,.148,.40,ivory);
  b.box(x,y-.185,z+.04,w+.15,.059,.304,gold);
}
export function observatory(s,b,l,night,eco,ground){
  const r=random(53184),z=-9.95,front=-6.48,stucco='#bf8352',brick='#99553c';
  s.anchors.door=[0,2.24,-5.97,1.75];
  b.box(0,.28,z,13.81,.96,8.28,'#76685d');
  b.box(0,.746,z,14.19,.217,8.46,stone);
  b.box(0,.868,z,14.27,.115,8.5,ivory);
  for(let j=0;j<6;j++){
    const tz=-3.48-j*.414,y=.187+j*.142;
    b.box(0,y-.218,tz,4.76-j*.143,.43,.64,tint('#868072',stone,r()));
    b.box(0,y,tz,4.87-j*.143,.08,.668,ivory);
  }
  // 两侧书库及带折线屋檐的铜板屋面。
  for(const d of [-1,1]){
    const x=d*4.81,zFront=z+2.78;
    b.box(x,2.728,z,3.81,3.66,5.56,brick);
    for(let i=0;i<3;i++){
      const dz=z-1.87+i*1.87;
      b.box(x+d*1.93,2.765,dz,.084,2.515,1.25,ivory);
      l.box(x+d*1.986,2.765,dz,.047,2.292,1.078,night?'#ffb45b':'#739a9e');
      for(let row=-2;row<=2;row++)b.box(x+d*2.017,2.765+row*.419,dz,.065,.052,1.13,ink);
      b.box(x+d*2.019,2.765,dz,.067,2.365,.048,ink);
    }
    for(const sign of [-1,1]){
      lancet(b,l,x+sign*.91,1.522,zFront+.045,1.09,2.403,night);
      for(let i=0;i<13;i++)b.box(x+sign*1.775,1.1+i*.267,zFront,.294+i%2*.18,.232,.19,stone);
    }
    for(const [y,h,span,col] of [[1.14,.25,.11,stone],[4.278,.16,.24,ivory],[4.51,.215,.40,ink],[4.657,.112,.54,gold]])
      b.box(x,y,z,3.81+span,h,5.56+span,col);
    for(const dir of [-1,1]){
      b.quad([x-2.29,4.708,z+dir*3.22],[x+2.29,4.708,z+dir*3.22],[x+1.635,5.899,z+dir*.544],[x-1.635,5.899,z+dir*.544],jade);
      b.quad([x+dir*2.29,4.708,z+3.22],[x+dir*2.29,4.708,z-3.22],[x+dir*1.635,5.899,z-.544],[x+dir*1.635,5.899,z+.544],verdigris);
      for(let j=0;j<10;j++)b.beam([x-2.25+j*.5,4.72,z+dir*3.22],[x-1.616+j*.359,5.91,z+dir*.544],.036,.04,'#315654');
    }
    b.box(x,5.941,z,3.33,.105,1.18,ink);
    b.box(x+d*.91,5.81,z-1.08,.677,2.61,.805,brick);
    b.box(x+d*.91,7.088,z-1.08,.908,.24,1.004,ivory);
    for(let k=0;k<4;k++){
      const px=d*(2.91+.96*k),pz=-5.18+.23*cos(k);
      b.tube(px,.39,pz,.463,.78,.614,'#86533b',8);
      b.tube(px,.726,pz,.643,.147,.643,ivory,8);
      b.ell(px,1.11,pz,.654,.67,.65,tint('#264535','#477547',r()),[0,r(),.17],0,true);
    }
    for(let j=0;j<11;j++){
      const px=d*(3.48+r()*3.13),pz=-4.37+r()*1.14;
      const y=ground(px,pz);
      b.ell(px,y+.16,pz,.425,.34,.52,tint('#274044','#698642',r()));
      const c=j%2?'#e37c50':'#ece3a2';
      for(let k=0;k<4;k++)b.ell(px+r()*.42-.21,y+.407+r()*.08,pz+r()*.41-.205,.08,.075,.08,c);
    }
  }
  b.box(0,3.05,z,6.19,4.31,6.94,stucco);
  for(const [y,w,h,col] of [[1.15,6.33,.38,stone],[4.86,6.55,.24,ivory],[5.16,6.82,.251,bay],[5.31,6.99,.104,gold]])
    b.box(0,y,z+.21,w,h,w+1.19,col);
  // 门廊。铜星纹和拱窗呼应书房内的星盘。
  for(const d of [-1,1]){
    lancet(b,l,d*1.92,1.47,front+.033,.992,2.745,night);
    for(const k of [1.24,2.643]){
      const x=d*k;
      b.tube(x,2.871,-5.71,.179,3.853,.147,ivory,10);
      for(const [cy,rad,h] of [[1.078,.319,.288],[1.31,.245,.113],[4.592,.208,.135],[4.706,.313,.122]])b.tube(x,cy,-5.71,rad,h,rad,stone,10);
      for(const cy of [1.4,4.49])b.tube(x,cy,-5.71,.192,.062,.192,gold,10);
    }
    const side=d*.456;
    b.box(side,2.205,front+.134,.88,2.62,.283,ink);
    for(let j=0;j<2;j++){
      b.box(side,1.592+j*1.185,front+.303,.721,1.05,.094,jade);
      b.box(side,1.592+j*1.185,front+.354,.617,.94,.024,bay);
    }
    b.ell(d*.156,2.03,front+.39,.059,.059,.065,gold);
    const lx=d*2.21;
    b.tube(lx,.645,-3.87,.244,1.39,.124,ink,8);
    l.tube(lx,1.623,-3.87,.162,.535,.182,'#ffdb88',8);
    b.tube(lx,1.98,-3.87,.276,.202,.052,ink,8);
    s.glows.push([lx,1.59,-3.85,1.36]);
  }
  b.box(0,4.923,-5.746,6.33,.349,1.174,ivory);
  b.tri([-3.14,5.06,-5.285],[3.14,5.06,-5.285],[0,6.77,-5.285],bay);
  for(const d of [-1,1]){
    b.beam([0,6.77,-5.215],[d*3.29,5.03,-5.215],.185,.231,ivory);
    b.quad([0,6.8,-5.297],[d*3.27,5.042,-5.297],[d*3.27,5.042,-7.35],[0,6.8,-7.35],ink);
  }
  surface(s.scene,'PorticoClock',0,5.74,-5.193,1.12,1.12,eco?256:512,eco?256:512,clockwork,true);
  circle(b,0,5.74,-5.192,.586,.046,gold);
  for(const d of [-1,1])rosette(b,d*1.13,5.405,-5.26,.219);
  surface(s.scene,'StudyLintel',0,4.112,-6.006,2.04,.64,672,208,(c,w,h)=>{
    c.fillStyle='#173443';c.fillRect(0,0,w,h);c.strokeStyle='#d6b471';c.lineWidth=7;c.strokeRect(8,8,w-16,h-16);
    c.fillStyle='#f2d690';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 102px KaiTi,Georgia,serif';c.fillText(L('星穹书斋','STARRY STUDY'),w*.5,h*.5+5,w*.83);
  });
  b.box(0,4.112,-6.254,2.175,.742,.466,gold);
  // 十六面采光鼓座、覆铜穹顶、金属经线与立体星芒。
  b.tube(0,5.943,z,2.976,1.336,2.865,brick,16);
  for(const cy of [5.527,6.37,6.59])b.tube(0,cy,z,3.095,.124,3.095,cy===6.37?gold:jade,32);
  for(let j=0;j<16;j++){
    const a=(j+.5)*TAU/16;
    l.box(sin(a)*2.878,5.951,z+cos(a)*2.878,.65,.648,.094,night?'#ffc875':'#a3bab8',[0,a,0]);
    b.box(sin(a)*2.94,5.951,z+cos(a)*2.94,.046,.662,.064,ink,[0,a,0]);
  }
  const n=eco?20:32,m=eco?6:10;
  function dome(a,f){const rad=3.058*cos(f*1.42);return [sin(a)*rad,6.651+2.858*sin(f*1.42),z+cos(a)*rad]}
  for(let j=0;j<n;j++){
    const a=j*TAU/n,c=(j+1)*TAU/n;
    const color=tint('#235152','#508a76',.5+.27*sin(a*2)+r()*.23);
    for(let k=0;k<m;k++){
      const top=dome(a,(k+1)/m),base=dome(a,k/m);
      b.quad(base,top,dome(c,(k+1)/m),dome(c,k/m),tone(color,.945+.091*r()));
      if(!(j%2))b.branch(base,top,.042,.038,k===0?gold:ink,5);
    }
  }
  b.tube(0,9.517,z,.604,.11,.619,gold,16);
  l.tube(0,9.819,z,.345,.53,.345,night?'#ffc35e':'#c1dfdc',12);
  for(let k=0;k<8;k++)b.tube(.36*cos(k*PI/4),9.82,z+.36*sin(k*PI/4),.041,.58,.038,bay,5);
  b.tube(0,10.294,z,.563,.496,.086,ink,16);
  b.tube(0,10.865,z,.047,.869,.03,gold,6);
  circle(b,0,11.162,z,.425,.025,gold,24);
  rosette(l,0,11.162,z,.576,shine);s.glows.push([0,11.162,z,1.085]);
  if(night){
    const a=new T.PointLight('#ffb66b',8.7,8,2);a.position.set(0,3.87,-3);s.scene.add(a);
  }
}

function paintedHarbor(c,w,h,night){
  const r=random(83449);
  c.save();c.scale(w/1600,h/1180);
  const gradient=c.createLinearGradient(0,0,0,1180);
  for(const [i,color] of (night?['#0c1738','#153465','#45578a','#6c8098','#1c3858']:['#4077ad','#83b4d1','#f4cca1','#fff2b4','#6b9aa3']).entries())gradient.addColorStop([0,.35,.64,.72,1][i],color);
  c.fillStyle=gradient;c.fillRect(0,0,1600,1180);
  for(let i=0;i<1150;i++){
    const x=r()*1600,y=488-x*.215+(r()+r()-1)*174;
    const mist=c.createRadialGradient(x,y,0,x,y,27+r()*76);
    const col=night?'143,158,220':'255,244,222';
    mist.addColorStop(0,'rgba('+col+','+(night?.046:.076)+')');mist.addColorStop(1,'rgba('+col+',0)');
    c.fillStyle=mist;c.fillRect(x-100,y-100,200,200);
  }
  if(night){
    for(let i=0;i<1250;i++){
      const x=1600*r(),y=825*r(),bright=r();
      circ(c,x,y,.6+bright**7*2.3,bright<.4?'#d2dfef91':'#fff0c5',true);
    }
    c.lineWidth=1.3;
    for(const pts of [[[457,469],[562,411],[627,412],[694,364],[737,273],[849,275],[836,376],[694,364]],[[864,453],[935,503],[971,461],[1028,467],[1084,411]]]){
      poly(c,pts,'#9bd8ecb0');
      for(const [x,y] of pts){
        circ(c,x,y,16,'#e3ffff2e',true);
        circ(c,x,y,5,'#ffefc2',true);
        poly(c,[[x,y-14],[x,y+14]],'#fffce0');
        poly(c,[[x-10,y],[x+10,y]],'#fffce0');
      }
    }
  }else{
    c.lineWidth=4;
    for(let j=0;j<8;j++){
      const x=420+r()*384,y=402+r()*106;
      poly(c,[[x-16,y-9],[x-6,y-6],[x,y],[x+9,y-8],[x+24,y-10]],'#42435396');
    }
  }
  const sunX=1080,sunY=night?332:556;
  const halo=c.createRadialGradient(sunX,sunY,40,sunX,sunY,304);
  halo.addColorStop(0,night?'#c0defd71':'#fff5ddec');halo.addColorStop(1,'#ffe7b700');
  c.fillStyle=halo;c.fillRect(0,0,1600,1110);
  circ(c,sunX,sunY,64,night?'#eff1fd':'#fff4c6',true);
  const far=night?['#3b5080','#243f60','#182d49']:['#cfa596','#898b8e','#546d70'];
  for(let j=0;j<3;j++){
    const pts=[[0,938]];
    for(let i=0;i<=80;i++){
      const x=i*20,y=718+44*j+54*sin(x*.01+j)+39*sin(.004*x+j)+r()*21;
      pts.push([x,y]);
    }
    pts.push([1600,958]);poly(c,pts,far[j],true);
  }
  for(let i=0;i<29;i++){
    const x=i*60-15,y=752+r()*98,w=48+r()*43,tower=i===6||i===19||i===23;
    const wall=night?'#223851':i%2?'#c2875d':'#dfb179';
    const roof=night?'#142635':i%2?'#604841':'#4c5960';
    c.fillStyle=wall;c.fillRect(x,y,w,223);
    poly(c,[[x-4,y],[x+w/2,y-(tower?149:26)],[x+w+4,y]],tower&&!night?jade:roof,true);
    if(tower){c.fillStyle=roof;c.fillRect(x+w/2-2,y-170,4,41);circ(c,x+w/2,y-153,6,'#f7d69c',true)}
    for(let j=0;j<3;j++)for(let k=0;k<3;k++){
      c.fillStyle=night&&r()>.42?'#ffc77d':roof;c.fillRect(x+11+k*(w-18)/3,y+13+j*30,8,14);
    }
  }
  c.fillStyle=night?'#21415d':'#638b94';c.fillRect(0,901,1600,279);
  for(let i=0;i<690;i++){
    const x=r()*1600,y=901+r()*279;
    c.fillStyle=Math.abs(x-1070)<90+r()*60?(night?'#ffd28b6a':'#fff09e88'):(i%2?'#bfd4e62a':'#18344b37');
    c.fillRect(x,y,8+35*r(),1+r()*3);
  }
  for(const d of [-1,1])for(let k=0;k<13;k++){
    const x=800+d*(375+r()*484),y=1082+140*r(),height=r()*360+156;
    c.fillStyle=night?'#112639':'#314d42';c.fillRect(x-5,y-height,12,height+125);
    for(let i=0;i<6;i++){
      const width=30+i*12,level=y-height+i*.13*height;
      poly(c,[[x,level-76],[x-width,level+62],[x+width*.96,level+52]],c.fillStyle,true);
    }
  }
  c.restore();
}

function book(b,x,y,z,w,h,d,color){
  b.box(x,y,z,w,h,d,color);
  for(const t of [-.39,-.295,.30,.39])b.box(x,y+t*h,z+d*.505,w*.96,.009,.009,gold);
  b.box(x,y+.059*h,z+d*.507,w*.78,h*.21,.009,ink);
  b.box(x,y+.079*h,z+d*.546,w*.56,.009,.005,ivory);
}
function library(s,b,night,eco){
  const r=random(17549),scene=s.scene,winZ=-2.714;
  const hue=['#8d4540','#35585a','#67443a','#986441','#263c4c','#594244','#654128','#375044','#a2674e'];
  b.box(0,1.77,-2.96,7.64,3.64,.19,bay);
  for(const d of [-1,1]){
    b.box(3.798*d,1.77,.64,.19,3.67,7.62,bay);
    for(let h of [.23,.75,3.21,3.48])b.box(3.666*d,h,.248,.137,.097,6.2,wood);
    for(const z of [-1.62,.23,1.864,3.55])b.box(d*3.666,1.86,z,.182,3.52,.168,bark);
    b.box(2.737*d,1.73,-2.644,1.82,3.47,.193,bark);
    for(const cx of [1.827,2.755,3.628]){
      b.box(d*cx,1.72,-2.448,.123,3.44,.557,wood);
      b.box(d*cx,1.77,-2.161,.041,3.06,.043,gold);
    }
    for(const h of [.29,.76,1.19,1.63,2.08,2.53,2.98,3.43]){
      b.box(2.72*d,h,-2.4,1.94,.072,.541,wood);
      b.box(2.72*d,h+.009,-2.124,1.96,.019,.024,bronze);
    }
    for(const start of [1.91,2.827])for(const y of [.33,.8,1.229,1.67,2.12,2.57,3.02]){
      let x=start;
      while(x<start+.62){
        const w=.061+r()*.061,h=.234+r()*.125,depth=.189+r()*.096;
        const c=hue[Math.floor(r()*hue.length)];
        if(eco)b.box((x+w*.5)*d,y+h/2,-2.35,w,h,depth,c);
        else book(b,(x+w*.5)*d,y+h/2,-2.35,w,h,depth,c);
        x+=w+.011;
      }
    }
    b.box(2.705*d,3.45,-2.4,2.016,.138,.807,bark);
    b.box(2.705*d,3.378,-2.4,1.997,.069,.795,gold);
  }
  for(const x of [-3.51,-2.68,-1.82,-.93,0,.93,1.82,2.68,3.51])b.box(x,3.57,.26,.154,.128,6.49,wood);
  b.box(0,3.665,0,7.6,.142,7.68,ink);
  for(let i=-14;i<=14;i++)b.box(i*.277,-.05,.47,.269,.105,6.84,tint(wood,bronze,.08+r()*.24));
  b.box(0,.008,0,3.77,.016,3.85,'#574330');
  b.box(0,.018,0,3.73,.013,3.81,jade);
  for(const d of [-1,1]){
    for(const v of [0,.052,.164]){
      b.box(d*(1.811-v),.026,0,.019,.006,3.71-2*v,gold);
      b.box(0,.026,d*(1.856-v),3.623-2*v,.006,.019,gold);
    }
    for(let j=0;j<17;j++)b.box((j-8)*.2,.026,d*1.745,.049,.005,.049,ivory,[0,.78,0]);
  }
  // 临河圆拱窗口。木框与弧顶用真实几何，层叠山城和星图共用一张远景画布。
  const y=1.746,radius=1.583;
  surface(scene,'StudyHarborWindow',0,1.982,winZ,3.236,2.80,eco?800:1600,eco?590:1180,(c,w,h)=>paintedHarbor(c,w,h,night));
  for(let i=0;i<36;i++){
    const edge=a=>[cos(a)*radius,y+sin(a)*radius,winZ+.031];
    const u=edge(PI*i/36),v=edge(PI*(i+1)/36);
    b.quad(u,v,[v[0],3.441,v[2]],[u[0],3.441,u[2]],bay);
  }
  for(const d of [-1,1]){
    b.box(1.728*d,1.94,winZ+.026,.307,2.988,.215,bay);
    b.tube(radius*d,1.105,winZ+.102,.069,1.31,.069,wood,12);
    b.box((radius+.14)*d,1.105,winZ+.143,.016,1.293,.05,gold);
    for(let i=0;i<3;i++){
      const x=d*(.308+i*.54);
      const h=y-.62+Math.sqrt(radius*radius-x*x);
      b.box(x,.62+h/2,winZ+.085,.043,h,.059,wood);
    }
    for(let i=0;i<5;i++){
      const x=d*(1.709+i*.038),end=.81+.097*cos(i*1.28);
      b.tube(x,(3.39+end)/2,winZ+.16+.045*sin(i*1.22),.11,3.39-end,.184,i%2?'#1a4248':'#22555a',9);
      b.tube(x,1.17,winZ+.17,.135,.075,.135,gold,10);
    }
  }
  for(const [dr,width,col] of [[0,.082,wood],[.119,.02,gold],[.181,.049,wood]])path(b,a=>[(radius+dr)*cos(a),y+(radius+dr)*sin(a),winZ+.11],0,PI,40,width,col);
  for(const h of [.63,1.51,2.404]){
    const w=h<=y?2*radius:2*Math.sqrt(radius*radius-(h-y)**2);
    b.box(0,h,winZ+.075,w,.041,.07,wood);
  }
  b.box(0,.275,winZ+.026,3.701,.691,.251,bark);
  b.box(0,.599,winZ+.17,3.697,.097,.409,wood);
  b.box(0,.547,winZ+.24,3.624,.031,.365,gold);
  for(let i=0;i<9;i++){
    const a=(i+.5)*PI/9;
    rosette(b,1.698*cos(a),y+1.698*sin(a),winZ+.199,.068);
  }
}

function plate(c,w){
  const rnd=random(1932);c.save();c.scale(w/900,w/900);c.translate(450,450);
  const blue=c.createRadialGradient(-97,-131,45,0,0,475);
  blue.addColorStop(0,'#255f6b');blue.addColorStop(.57,'#133c51');blue.addColorStop(.97,'#081f33');
  c.fillStyle=blue;c.fillRect(-450,-450,900,900);
  const line='#cfa665',light='#fde09e',faint='#7aa3a2';
  for(let j=0;j<224;j++){
    const a=rnd()*TAU,d=360*Math.sqrt(rnd());
    circ(c,d*cos(a),d*sin(a),.8+rnd()**5*2.7,'#fff5c8',true);
  }
  for(let i=0;i<360;i++){
    const a=TAU*i/360;
    c.lineWidth=i%10===0?4:i%5===0?2:1.4;
    poly(c,[i%10===0?401:i%5===0?415:426,440].map(r=>[r*cos(a),r*sin(a)]),i%10?line:light);
  }
  c.textAlign='center';c.textBaseline='middle';c.font='bold 24px Georgia,serif';c.fillStyle=light;
  for(let i=0;i<24;i++){
    const a=i*PI/12;c.save();c.rotate(a);c.fillText(String((i+23)%24+1),0,-389);c.restore();
  }
  for(const rad of [32,95,166,234,294,353,362,405,441]){
    c.lineWidth=rad>300?3:1.7;circ(c,0,0,rad,rad>300?light:line);
  }
  c.lineWidth=2;
  for(let i=0;i<18;i++){
    const a=i*TAU/36;poly(c,[[-352*cos(a),-352*sin(a)],[352*cos(a),352*sin(a)]],faint);
  }
  for(let j=0;j<10;j++){
    c.beginPath();c.ellipse(0,79+j*5,332-j*19,238-j*17,0,0,TAU);
    c.strokeStyle='#d2b7809f';c.stroke();
  }
  for(const p of [[[-263,-70],[-225,45],[-170,80],[-101,61]],[[91,186],[167,104],[189,37],[251,3]],[[41,-263],[129,-210],[174,-120]]]){
    poly(c,p,light);for(const [x,y] of p)circ(c,x,y,5,light,true);
  }
  c.restore();
}
function planet(c,w,h){
  c.save();c.scale(w/960,h/480);c.fillStyle='#275568';c.fillRect(0,0,960,480);
  for(const rough of [
    [[71,136],[117,61],[231,44],[321,81],[267,159],[261,223],[324,257],[180,233],[158,171]],
    [[253,252],[340,269],[381,301],[344,363],[298,425],[271,344],[242,314]],
    [[347,27],[419,39],[372,113],[345,90]],
    [[428,114],[509,65],[679,48],[819,69],[890,121],[792,148],[732,219],[694,170],[645,246],[577,172],[546,136],[486,157]],
    [[430,179],[493,151],[584,232],[550,319],[509,358],[486,280],[409,231]],
    [[734,319],[798,286],[830,333],[772,372],[722,359]]
  ])poly(c,rough,'#bc9962',true);
  c.lineWidth=1.3;
  for(let j=0;j<24;j++)poly(c,[[j*40,0],[j*40,480]],'#edd59177');
  for(let j=0;j<12;j++)poly(c,[[0,j*40],[960,j*40]],'#edd59177');
  c.restore();
}
const axis=[-.702,1.003,-.042];
function astrolabe(s,b,eco){
  const [x,y,z]=axis;
  // 固定的母盘、刻度面，与独立旋转的星网、指针。都共享同一条中心轴。
  b.tube(x,.569,z,.219,.061,.207,bark,24);
  b.tube(x,.604,z,.176,.019,.168,gold,24);
  b.tube(x,.642,z,.086,.071,.054,bronze,14);
  b.tube(x,y,z-.02,.301,.045,.301,bronze,56,[half,0,0]);
  circle(b,x,y,z+.009,.298,.019,gold,52);
  circle(b,x,y,z+.018,.279,.004,shine,48);
  circle(b,x,y+.347,z,.041,.012,gold,16);
  for(const d of [-1,1]){
    b.branch([x+d*.125,.603,z],[x+d*.228,y-.19,z],.019,.009,gold);
    b.branch([x,y-.28,z],[x+d*.08,.629,z],.021,.021,bronze);
    b.ell(x+d*.23,y-.192,z+.02,.017,.017,.008,shine);
  }
  surface(s.scene,'AstrolabeTympan',x,y,z+.013,.575,.575,eco?450:900,eco?450:900,plate,true);
  const rete=new Batch(8151);
  circle(rete,0,0,0,.223,.006,gold,40);
  circle(rete,.031,-.036,.001,.17,.005,gold,32);
  for(let i=0;i<12;i++){
    const a=i*PI/6,c=a+.31;
    const u=[.219*cos(a),.219*sin(a),.005],v=[.154*cos(c),.154*sin(c),.005];
    rete.branch(u,v,.0038,.0027,shine,5);rete.ell(...v,.007,.007,.004,'#ffde76');
    if(i%3===0)rete.branch(v,[0,0,.006],.004,.0046,gold,5);
  }
  const angle=.72;
  rete.beam([-.237*cos(angle),-.237*sin(angle),.012],[.235*cos(angle),.235*sin(angle),.012],.014,.011,gold);
  rete.tri([.259*cos(angle),.259*sin(angle),.019],[.170,.127,.018],[.143,.157,.018],shine);
  rete.tube(0,0,.022,.028,.027,.024,shine,14,[half,0,0]);
  rete.ell(0,0,.037,.015,.015,.012,'#1a6c70');
  const obj=rete.mesh(s.scene,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.19}),false,false);
  obj.name='AstrolabeRete';obj.position.set(x,y,z+.025);
  s.object=obj;s.objectBase=obj.position.clone();s.anchors.object=[x,y,z,.314];
}
function globe(s,b,eco){
  const x=-1.736,z=-1.274,y=1.33,r=.339;
  for(let d of [-1,1])for(let k of [-1,1]){
    b.tube(x+.354*d,.399,z+.227*k,.049,.8,.036,bark,8);
    b.tube(x+.354*d,.698,z+.227*k,.052,.051,.052,gold,8);
  }
  b.box(x,.755,z,.872,.166,.625,wood);
  b.box(x,.842,z,.898,.037,.658,gold);
  b.tube(x,.876,z,.248,.055,.232,bark,20);
  b.tube(x,.934,z,.137,.059,.088,gold,14);
  circle(b,x,y,z,.389,.016,gold,44);
  const tilt=.406;
  b.branch([x-.426*sin(tilt),y-.426*cos(tilt),z],[x+.426*sin(tilt),y+.426*cos(tilt),z],.018,.018,gold);
  b.ell(x+.426*sin(tilt),y+.426*cos(tilt),z,.024,.024,.024,shine);
  path(b,a=>[x+.426*cos(a),y-.095*sin(a),z+.378*sin(a)],0,TAU,40,.011,gold);
  const cv=document.createElement('canvas');cv.width=eco?480:960;cv.height=eco?240:480;
  planet(cv.getContext('2d'),cv.width,cv.height);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const obj=new T.Mesh(new T.SphereGeometry(r,eco?16:32,eco?12:20),new T.MeshLambertMaterial({map}));
  obj.name='TerrestrialGlobe';obj.position.set(x,y,z);obj.rotation.set(.066,3.72,-tilt,'ZXY');s.scene.add(obj);
}
function pot(s,b){
  const glaze='#8bb9ad',x=.683,z=.174;
  b.tube(x,.584,z,.108,.093,.151,glaze,24);
  b.tube(x,.658,z,.151,.062,.149,glaze,24);
  b.tube(x,.728,z,.149,.088,.071,glaze,24);
  b.tube(x,.772,z,.087,.014,.075,gold,24);
  b.tube(x,.791,z,.077,.026,.028,glaze,24);b.ell(x,.816,z,.026,.023,.026,gold);
  path(b,t=>[x+.127+.087*cos(t),.657+.079*sin(t),z],-1.74,1.74,19,.016,glaze);
  const spout=[[x-.1,.648,z],[x-.18,.671,z],[x-.227,.752,z],[x-.269,.77,z]];
  for(let i=0;i<3;i++)b.branch(spout[i],spout[i+1],.043-.009*i,.041-.01*i,glaze,9);
  for(let j=0;j<10;j++){
    const a=j*TAU/10;
    b.ell(x+.151*sin(a),.651,z+.151*cos(a),.005,.024,.005,gold);
  }
  const cx=.465,cz=.429;
  b.tube(cx,.549,cz,.108,.018,.14,glaze,28);
  b.tube(cx,.572,cz,.042,.039,.058,gold,18);
  b.tube(cx,.617,cz,.057,.082,.092,glaze,28);
  b.tube(cx,.662,cz,.093,.009,.093,shine,28);
  b.tube(cx,.668,cz,.086,.005,.086,'#98532a',30);
  path(b,a=>[cx+.078+.042*cos(a),.621+.032*sin(a),cz],-2.05,1.86,13,.008,glaze);
  s.anchors.tea=[.565,.686,.301,.253];
}
function lamp(s,b,l,night){
  const x=.872,z=-.159;
  b.tube(x,.571,z,.147,.069,.117,bark,21);b.tube(x,.611,z,.12,.025,.096,gold,22);
  b.tube(x,.883,z,.025,.536,.021,bronze,12);
  b.tube(x,1.091,z,.093,.066,.041,gold,17);
  l.tube(x,1.158,z,.174,.194,.12,night?'#ffda8e':'#ffe5b8',24);
  for(const [y,r] of [[1.06,.177],[1.254,.127]])b.tube(x,y,z,r,.017,r,bronze,26);
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    b.branch([x+.174*cos(a),1.06,z+.174*sin(a)],[x+.12*cos(a),1.254,z+.12*sin(a)],.005,.004,gold,5);
  }
  b.tube(x,1.283,z,.093,.05,.03,jade,12);
  b.ell(x,1.326,z,.024,.027,.024,gold);
  s.glows.push([x,1.143,z,.677]);s.glows.push([x,1.108,z+.021,1.05]);
  const light=new T.PointLight('#ffc474',night?1.17:.59,2.05,2);
  light.position.set(x-.057,1.001,z+.117);s.scene.add(light);
}
function letter(s,b,night,eco){
  // 星盘左前的藏书与未启封信笺。桌面中央三张摘句复用既有翻页事件。
  const x=-.788,z=.441;
  b.box(x,.569,z,.472,.057,.299,'#234846',[0,.06,0]);
  b.box(x,.59,z,.461,.023,.282,'#e2c391',[0,.06,0]);
  b.box(x,.607,z,.477,.012,.306,jade,[0,.06,0]);
  for(let d of [-1,1])b.box(x+d*.118,.573,z+.153,.013,.059,.014,gold);
  b.box(x,.633,z,.386,.025,.219,'#dabb89',[0,-.116,0]);
  b.box(x,.652,z,.389,.014,.222,'#f3dfba',[0,-.116,0]);
  b.tri([x-.171,.669,z-.116],[x+.196,.669,z-.067],[x-.016,.668,z+.052],'#e2c59e');
  b.tube(x,.675,z+.025,.037,.014,.038,'#932922',16);b.tube(x,.683,z+.025,.026,.005,.028,'#b34227',14);
  s.anchors.sage=[x,.669,z,.183];
  const u=.239,v=-.09;
  b.tube(u,.566,v,.072,.045,.062,bronze,8);b.tube(u,.603,v,.057,.042,.042,'#243344',8);
  b.tube(u,.635,v,.038,.018,.037,bronze,12);
  b.branch([u,.635,v],[u+.102,.944,v-.123],.008,.004,shine,6);
  const q=t=>[u+.071+t*.157+.063*t*t,.849+t*.349,v-.084-t*.126];
  const plume=(t,dir,notch)=>{
    const [a,h,z0]=q(t),w=sin(t*PI)**.76*(dir>0?.049:.066)*(notch?.69:1);
    return [a+dir*w,h+(.91-dir*.48)*w,z0-.004];
  };
  for(let j=0;j<20;j++){
    const t=j/20,t1=(j+1)/20;
    b.branch(q(t),q(t1),.004-.002*t,.004-.002*t1,'#b3884f',5);
    for(const d of [-1,1]){
      const hue=d>0?'#edd7ab':'#fff1cf';
      b.quad(q(t),q(t1),plume(t1,d,false),plume(t,d,j%7===0),tone(hue,j%4?.94:1.08));
    }
  }
  addPaper(s,b,4,night,eco);
}
function desk(s,b,night,eco){
  for(const side of [-1,1])for(const d of [-1,1]){
    const x=side*1.001,z=.172+d*.417;
    b.tube(x,.276,z,.048,.51,.058,wood,10);
    b.tube(x,.231,z,.057,.14,.065,bark,8);
    for(const h of [.075,.163,.317,.402])b.tube(x,h,z,.067,.021,.067,gold,10);
    b.ell(x,.107,z,.077,.034,.077,wood);
  }
  b.box(0,.418,.187,2.118,.135,1.033,bark);
  for(let x of [-.693,0,.693]){
    b.box(x,.414,.703,.654,.112,.032,wood);
    b.ell(x,.414,.735,.026,.026,.023,gold);
  }
  b.box(0,.494,.179,2.302,.081,1.147,wood);
  b.box(0,.48,.756,2.241,.009,.008,gold);
  b.box(0,.536,.18,2.206,.003,1.062,jade);
  for(const d of [-1,1]){
    b.box(d*1.086,.538,.18,.009,.002,1.028,gold);
    b.box(0,.538,.18+d*.516,2.18,.002,.009,gold);
  }
  // 案前的回信折成三叠，以藏青色丝带束好。
  for(let i=0;i<4;i++){
    const x=-.103+.006*i;
    b.box(x,.543+.009*i,-.12,.389,.008,.211,i%2?'#f4dfae':'#cbac7b',[0,.04+.012*i,0]);
  }
  b.box(-.091,.576,-.118,.036,.006,.215,ink,[0,.07,0]);
  b.box(-.091,.576,-.118,.389,.006,.015,ink,[0,.07,0]);
  b.tube(-.091,.584,-.118,.024,.011,.023,'#9a3927',17);
  // 靠窗矮柜、装订册和一小枝银杏。右边留出提灯轮廓。
  const cx=1.867,cz=-1.458;
  b.box(cx,.422,cz,1.038,.762,.567,bark);
  b.box(cx,.836,cz,1.109,.063,.628,wood);
  b.box(cx,.794,cz,1.05,.013,.606,gold);
  for(let i=0;i<3;i++){
    b.box(cx,.177+.241*i,cz+.286,.926,.192,.041,wood);
    for(const d of [-1,1])b.ell(cx+.292*d,.177+.241*i,cz+.322,.034,.034,.028,gold);
  }
  for(let i=0;i<3;i++){
    const x=cx-.215,y=.909+i*.085,cover=[ink,'#89332b',jade][i],w=.458-.03*i;
    b.box(x,y,cz,w,.068,.349,ivory);
    for(let side of [-1,1])b.box(x,y+.037*side,cz,w+.017,.012,.361,cover);
    b.box(x,y,cz+.175,w,.069,.012,cover);
    for(let side of [-1,1])b.box(x+.407*w*side,y,cz+.183,.012,.072,.008,gold);
  }
  const vase=cx+.216;
  b.tube(vase,.887,cz,.097,.039,.116,gold,15);
  b.tube(vase,.988,cz,.106,.166,.136,'#427975',16);
  b.tube(vase,1.099,cz,.138,.06,.059,'#427975',16);
  b.tube(vase,1.187,cz,.054,.12,.053,'#427975',13);
  b.tube(vase,1.252,cz,.066,.015,.067,gold,14);
  for(const d of [-1,1]){
    const base=[vase,1.219,cz],tip=[vase+d*.189,d===1?1.81:1.679,cz+.06];
    b.branch(base,tip,.012,.004,bark,6);
    for(let k=1;k<=5;k++){
      const t=k/5,side=(k%2?1:-1)*d,x=vase+d*.189*t,y=base[1]+(tip[1]-base[1])*t,z=cz+.06*t;
      const leaf=k%2?'#d4a455':'#d4992c';
      const p=[x+.045*side,y+.034,z];
      b.branch([x,y,z],p,.005,.003,wood,5);
      for(let j=0;j<5;j++){
        const end=n=>[p[0]+side*.129*cos(.042+n*.23),p[1]+.116*sin(.042+n*.23),z+n*.011];
        b.tri(p,end(j),end(j+1),tone(leaf,.72+.085*j));
      }
    }
  }
  letter(s,b,night,eco);
}

export function starryStudy(space,night,eco){
  const s=space.scene,b=new Batch(517),l=new Batch(784);
  s.background=new T.Color(night?'#12253e':'#896448');
  const key=new T.DirectionalLight(night?'#ffd695':'#ffe3b9',night?1.52:2.025);
  key.position.set(-1.46,2.84,1.25);key.target.position.set(0,.63,0);key.castShadow=!eco;
  key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00037;key.shadow.normalBias=.009;
  Object.assign(key.shadow.camera,{left:-2.84,right:2.84,bottom:-2.12,top:2.74,near:.6,far:8});
  key.shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(night?'#8bbcf2':'#ffe2b2',night?1.49:2.14);
  rim.position.set(.8,3.2,-3.5);
  s.add(key,key.target,rim,new T.HemisphereLight(night?'#bbc8e3':'#fff4dc',night?'#b88666':'#e6bf89',night?.94:1.12));
  if(night){
    const glow=new T.PointLight('#ffc47e',.75,2.67,2);
    glow.position.set(-1.5,1.367,.827);s.add(glow);
  }
  library(space,b,night,eco);
  globe(space,b,eco);
  desk(space,b,night,eco);
  pot(space,b);
  lamp(space,b,l,night);
  astrolabe(space,b,eco);
  const frame=b.mesh(s,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),true,true);
  frame.name='StarryStudy';
  l.mesh(s,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false);
}
