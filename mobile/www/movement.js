// SPDX-License-Identifier: MPL-2.0
// Local 2D projection of the Forestime joint tracks. Only the displayed move is decompressed.
(function(w){
'use strict';
let id='',track=null;
function sample(key,t,alternate){
 const m=w.ForestTracks[key];
 if(id!==key){
  const bytes=w.fflate.inflateSync(Uint8Array.from(atob(m.track),c=>c.charCodeAt(0)));
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const data=new Int16Array(bytes.length/2);
  for(let i=0;i<data.length;i++)data[i]=v.getInt16(i*2,true)+(data[i-m.stride]||0);
  track=data;id=key;
 }
 const n=Math.max(0,Math.min(t,m.raw))*m.hz,a=Math.floor(n)*m.stride,b=Math.min(track.length-m.stride,a+m.stride);
 const value=i=>(track[a+i]+(track[b+i]-track[a+i])*(n-Math.floor(n)))/240;
 const floor=m.post.startsWith('floor'),wall=m.post==='wall',sit=m.post==='seated';
 const angle=alternate?(floor?.68:wall?.65:sit?1.16:1.08):(floor?1.31:wall?1.17:sit?.48:.22);
 const s=Math.sin(angle),c=Math.cos(angle);
 const scale=floor?244:sit?259:key==='baduanjin'||key==='baduanjin-full'?188:204;
 const points=[];
 for(let i=0;i<m.stride-2;i+=3){
  const x=value(i),y=value(i+1),z=value(i+2),depth=x*s-z*c;
  points.push([(wall?310:floor?393:345)-(x*c+z*s)*scale,(floor?372:414)-y*scale+depth*scale*.088,depth]);
 }
 return {points,scale,sit,wall,floor,angle,curl:[value(m.stride-2)*2.4,value(m.stride-1)*2.4]};
}
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function art(g){
 const disc=(p,rx,ry,f,a=0)=>{g.beginPath();g.ellipse(p[0],p[1],rx,ry,a,0,Math.PI*2);g.fillStyle=f;g.fill()};
 const bar=(a,b,d,f)=>{g.lineCap='round';g.lineJoin='round';g.lineWidth=d;g.strokeStyle=f;g.beginPath();g.moveTo(...a.slice(0,2));g.lineTo(...b.slice(0,2));g.stroke()};
 const trim=(a,b,t,d,weight,color)=>{
  const x=b[0]-a[0],y=b[1]-a[1],n=Math.hypot(x,y);
  if(n<d*.9)return;
  const c=mix(a,b,t),dx=y*d*.5/n,dy=-x*d*.5/n;
  bar([c[0]-dx,c[1]-dy],[c[0]+dx,c[1]+dy],weight,color);
 };
 const poly=(p,f)=>{g.beginPath();for(const a of p)g.lineTo(a[0],a[1]);g.closePath();g.fillStyle=f;g.fill()};
 const path=(p,d,f)=>{g.lineCap='round';g.lineJoin='round';g.beginPath();for(const a of p)g.lineTo(a[0],a[1]);g.lineWidth=d;g.strokeStyle=f;g.stroke()};
 return {disc,bar,poly,path,trim};
}
function landscape(style){
 const paper=document.createElement('canvas');paper.width=720;paper.height=464;
 const g=paper.getContext('2d'),{disc,bar,poly,path}=art(g);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 rect(0,0,720,464,'#ebf1e6');
 if(!style)return paper;
 const sky=g.createLinearGradient(0,0,0,310);
 sky.addColorStop(0,style===2?'#addadf':style===1?'#f4d4a0':'#c2d6b7');sky.addColorStop(1,'#fff5d8');rect(0,0,720,348,sky);
 disc([535,117],49,49,'#fffbe2');
 for(let j=0;j<3;j++){
  const hill=[[0,392]];
  for(let x=0;x<=720;x+=30)hill.push([x,199+j*47+44*Math.sin(x/120+j*3.3)+17*Math.sin(x/56+j)+6*Math.cos(x/17)]);
  hill.push([720,392]);poly(hill,['#b0c8b5','#8cb5a4','#639785'][j]);
 }
 if(style===2){
  rect(0,268,720,140,'#92c3c2');
  for(let i=0;i<23;i++)bar([535-15*Math.cos(i*5)-i*2,271+i*4],[535+19*Math.sin(i*7)+i*1.5,271+i*4],2,'#ffedbf');
  for(let i=0;i<27;i++){const x=i*477%735,y=279+i*79%84;bar([x,y],[x+17+(i%3)*19,y],2,'#d8eadf')}
  for(let i=0;i<3;i++){let x=137+i*35,y=129-i*23%39;path([[x-9,y-4],[x,y],[x+10,y-6]],2,'#527e74')}
 }
 if(style===3){
  rect(0,0,720,378,'#eeeec339');
  for(let i=0;i<16;i++){
   const x=i<8?i*23:555+(i-8)*23,c=['#749875','#567967','#366454'][i%3],d=x<260?58:-43;
   bar([x,370],[x+d,-24],i%3===2?12:8,c);
   for(let j=0;j<6;j++){
    const y=340-j*72-(i*37)%67,a=x+d*(370-y)/394;
    bar([a-5,y],[a+5,y],3,'#a8bb7d');
    if(j%2){const sign=x<260?1:-1;
     bar([a,y],[a+36*sign,y-24],2,c);
     for(let k=0;k<4;k++)disc([a+(28+11*k)*sign,y-23+6*Math.sin(k*2)],21,4,c,sign*(k%2?-.9:.6));
    }
   }
  }
 }
 if(style===1){
  for(const x of [0,124,595,709])rect(x,0,12,328,'#a66d47');
  for(const x of [9,601])for(const y of [56,130,204,278])rect(x,y,110,5,'#c3946d');
  rect(0,316,720,26,'#b58056');rect(0,311,720,8,'#ffe1af');rect(0,341,720,27,'#efdabe');
  for(const side of [1,-1]){
   const x=360+side*290;
   for(let i=0;i<8;i++){const dx=(i%4-1.5)*19;
    bar([x,350],[x+dx,226+i*9],3,'#628571');
    disc([x+dx,226+i*9],14,44,i%2?'#417863':'#6f9775',dx*.037)}
   poly([[x-27,324],[x+27,324],[x+19,378],[x-17,378]],'#a56847');bar([x-27,326],[x+27,326],8,'#d99364');
  }
 }
 rect(0,367,720,97,style===3?'#d9d4b6':'#e9c79e');
 for(const x of [0,183,361,543,720])bar([x,367],[x+(x-360)*.41,464],2,'#67522f20');
 for(const y of [381,411,451])rect(0,y,720,2,'#91654626');
 rect(0,0,720,464,'#fffdea16');return paper;
}
function mount(canvas,style){
 const g=canvas.getContext('2d',{alpha:false}),{disc,bar,poly,path,trim}=art(g);
 const image=landscape(style);
 function draw(key,time,view=0,mirrored=false){
  const {points:p,scale,sit,wall,floor,angle,curl}=sample(key,time,view===1);
  const size=scale/205,skin='#efa878',skin2='#ffc296',hair='#40302b',shirt='#237162',accent='#f6b55d';
  const add=(v,x,y)=>[v[0]+x,v[1]+y];
  g.drawImage(image,0,0);
  if(mirrored){g.save();g.translate(720,0);g.scale(-1,1);}
  if(floor)poly([[88,363],[629,363],[665,415],[64,415]],'#7caaa2');
  const shadow=floor?[364,379]:[345,419];
  disc(shadow,floor?223:126,16,'#314b3d2a');
  if(sit){
   const bottom=add(p[3],0,23);
   for(const dx of [-45,29])bar(add(bottom,dx,0),add(bottom,dx+Math.sign(dx)*14,96),13,'#76533c');
   bar(add(bottom,-48,-119),add(bottom,-43,0),14,'#835337');
   bar(add(bottom,-40,3),add(bottom,59,3),15,'#ae6d3e');
  }
  if(wall){
   const x=310+.64*Math.sin(angle)*scale;
   poly([[x-25,0],[x+48,0],[x+48,445],[x-25,404]],'#ae8865');
   for(const i of [-22,-8,6,20])bar([x+i,0],[x+i,404],8,'#cca97e');
   bar([x-23,0],[x-23,403],4,'#f6d9ac');
  }
  const h=p[0],ch=p[2],base=p[3],rear=4,front=12;
  const ring=key.startsWith('ring-')&&Math.max(...curl)>.18;
  function leg(i){
   const [hip,knee,ankle,toe]=p.slice(i+4,i+8);
   const fabric=i===rear?'#233942':'#345059';
   bar(hip,knee,size*33,fabric);bar(knee,ankle,size*22,fabric);
   bar(knee,mix(knee,ankle,.64),size*26,fabric);
   bar(mix(knee,ankle,.915),ankle,size*19,'#f9ebc9');
   const shoe=add(toe,i===4?-5:4,-4);
   bar(add(ankle,0,12),add(shoe,0,4),size*14,'#feecd1');bar(add(ankle,0,7),shoe,size*16,i===rear?'#5a4941':'#714d39');
   trim(knee,ankle,.73,size*17,2.3,'#87a898');
   trim(add(ankle,0,6),shoe,.52,size*10,2,'#f3d9ac');
  }
  function arm(i){
   const [shoulder,elbow,wrist,palm]=p.slice(i,i+4);
   const c=i===rear?skin:skin2;
   bar(shoulder,elbow,size*20,c);bar(elbow,wrist,size*16,c);
   const sleeve=i===rear?'#236b5d':'#2a7d6a';
   bar(shoulder,mix(shoulder,elbow,.33),size*28,sleeve);
   trim(shoulder,elbow,.41,size*20,2.4,accent);
   const clamped=Math.min(1,curl[i===4?0:1]);
   bar(wrist,palm,size*15,c);bar(palm,mix(wrist,palm,1.9-clamped*.89),size*13,c);
   const grip=mix(wrist,palm,1.22-clamped*.15);
   if(ring&&((curl[0]>=curl[1])===(i===rear))){
    const q=add(grip,0,-4*size),tilt=Math.atan2(palm[1]-wrist[1],palm[0]-wrist[0]);
    g.beginPath();g.ellipse(q[0],q[1],10*size,(8-clamped*3)*size,tilt,0,Math.PI*2);
    g.lineWidth=4.4*size;g.strokeStyle='#d9672f';g.stroke();
    for(let f=-1;f<=1;f++){
     const finger=add(grip,Math.cos(tilt)*f*4*size,Math.sin(tilt)*f*4*size);
     bar(finger,add(finger,size*1.7,(1-clamped*6)*size),3.4*size,c);
    }
   }
  }
  leg(rear);
  const far=p[7][2]<p[3][2]-.07;
  if(far)arm(rear);
  leg(front);
  bar(base,ch,size*(floor?60:65),shirt);
  bar(p[8],p[16],size*31,'#2c4649');
  bar(p[4],p[12],size*25,shirt);
  bar(mix(base,ch,.24),mix(base,ch,.78),size*62,shirt);
  trim(ch,base,.80,size*55,4,'#418d79');
  bar(mix(ch,h,.05),mix(ch,h,.63),size*19,skin);
  trim(ch,h,.27,size*14,2,'#fac7a6');
  const mark=add(mix(ch,base,.28),-8,0);
  disc(mark,5.5,2.9,'#f9e8a6',-.83);disc(add(mark,-6,-1),3.4,2,'#ecbd7c',.8);
  g.save();g.translate(...h.slice(0,2));
  g.rotate(Math.atan2(ch[1]-h[1],ch[0]-h[0])-Math.PI/2);
  g.scale(size,size);
  disc([-7,-26],13,13,hair);disc([-8,-25],11,3,'#a35d46',-.27);disc([0,-4],27,29,hair);
  const face=Math.min(1,Math.max(-1,(p[1][0]-h[0])/24));
  disc([face*6,4],23,24,skin2);disc([-9+face*2,-11],18,8,hair,-.72);disc([12,-13],16,7,hair,.56);
  for(const i of [-1,1]){
   const x=face*14+i*(9-Math.abs(face)*3);
   disc([x,6],2.1,2.4,'#392c26');disc([x+i*2,11],4.4,2,'#f69a7e');
   bar([x-2,1],[x+3,1],1.6,'#57372d');
  }
  path([[face*14-4,15],[face*14,16.5],[face*14+4,15]],1.7,'#914f3f');g.restore();
  if(!far)arm(rear);
  arm(front);
  if(p.length>20){
   // 双层带宽和握点遮挡，保持器材紧贴手势。中段路径来自桌面骨骼，不按画面宽度拉伸。
   const ribbon=p.slice(20);
   path(ribbon,size*6.4,'#b96a33');
   path(ribbon,size*3.8,'#ffb461');
   for(const i of [rear,front]){
    const hand=p[i+3],wrist=p[i+2],skinTone=i===rear?skin:skin2;
    const tip=ribbon.reduce((a,b)=>Math.hypot(a[0]-hand[0],a[1]-hand[1])<Math.hypot(b[0]-hand[0],b[1]-hand[1])?a:b);
    if(Math.hypot(tip[0]-hand[0],tip[1]-hand[1])<22*size)bar(mix(wrist,hand,.85),mix(hand,tip,.72),size*8,skinTone);
   }
  }
  else if(key.startsWith('band-')){
   const above=['band-seated','band-loop-step','band-side-tap'].includes(key);
   const l=above?mix(p[8],p[9],.79):mix(p[9],p[10],.86);
   const r=above?mix(p[16],p[17],.79):mix(p[17],p[18],.86);
   const [a,b]=l[0]<r[0]?[l,r]:[r,l];
   const ext=(above?14:9)*size;
   const wrap=[add(a,-ext,-1),a,mix(a,b,.5),b,add(b,ext,-1)];
   path(wrap,11*size,'#ba6a36');path(wrap,8*size,'#ffb15f');
  }
  if(mirrored)g.restore();
  if(view===2||view===3){
   // 取同一时刻的局部特写，避免切换预览引起重复口令。左右位置不随镜头自动翻转。
   const selected=view===2?[p[7],p[15]]:[mix(p[9],p[11],.55),mix(p[17],p[19],.55)];
   let limb=1;
   for(const row of w.ForestTracks[key].seq){
    if(row[0]>time)break;
    if(/^(左|先用左)/.test(row[2]))limb=1;
    if(/^(右|先用右)/.test(row[2]))limb=0;
   }
   if(key.startsWith('ring-'))limb=curl[0]>curl[1]?0:curl[1]>curl[0]?1:limb;
   const handFocus=view===2?mix(selected[limb],p[6+limb*8],.12):selected[limb];
   const d=view===2?92:156;
   const fx=mirrored?720-handFocus[0]:handFocus[0];
   const cy=Math.max(d/2,Math.min(464-d/2,handFocus[1])),cx=Math.max(d/2,Math.min(720-d/2,fx));
   const side=limb===1?600:120,top=126;
   g.save();
   g.beginPath();g.arc(side,top,106,0,Math.PI*2);g.lineWidth=6;g.strokeStyle='#fffce8';g.stroke();
   g.beginPath();g.arc(side,top,103,0,Math.PI*2);g.clip();
   g.drawImage(canvas,cx-d/2,cy-d/2,d,d,side-103,top-103,206,206);g.restore();
   g.beginPath();g.arc(side,top,110,0,Math.PI*2);g.lineWidth=2;g.strokeStyle='#295949';g.stroke();
  }
 }
 return draw;
}
w.ForestMotion={mount};
})(window);
