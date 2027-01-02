// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,tone} from './geometry.js';
import {random} from './atlas.js';
import {disposeGarden,trailMotifs} from './futureart.js';
import {L} from './walklang.js';

const {sin,cos,atan,max,min,hypot}=Math,clamp=(n,a,b)=>max(a,min(b,n));
const seasons=[
 {sky:'#6fbfce',haze:'#ffedd3',water:'#488e92',foam:'#dfefd8',slope:'#a1bc74',grass:'#73965d',leaf:['#eca4ac','#ffded2','#f5b5aa','#adc575'],petal:'#ffcad2',ridge:'#87a99b'},
 {sky:'#4fabc7',haze:'#ffe6b6',water:'#308584',foam:'#afe6c8',slope:'#9fbc5a',grass:'#41835e',leaf:['#4e9165','#a2c956','#2e7964','#91b86a'],petal:'#ffe88f',ridge:'#67968f'},
 {sky:'#78a4bc',haze:'#ffdeb0',water:'#518e93',foam:'#ffe8b4',slope:'#d1a259',grass:'#a67744',leaf:['#be5331','#ed991f','#dd642e','#ffbc49'],petal:'#ff993c',ridge:'#9e8974'},
 {sky:'#6c96bb',haze:'#fbebd3',water:'#6195aa',foam:'#e3fbff',slope:'#e5eef1',grass:'#a0bdc7',leaf:['#e0ebee','#e9f2f4','#86b1b6','#d2e4ec'],petal:'#ffffff',ridge:'#81a2b0'}
];
const wood='#85462e',bronze='#dfaa5e',indigo='#244950',amber='#ffe297';
const X=t=>1.54*sin(t*.19)+.54*sin(t*.31);
const H=t=>.52+.38*sin(t*.21)+.045*sin(t*.57);
const yaw=t=>-atan(.293*cos(.19*t)+.168*cos(.31*t));
const palette=['#9bc174','#ffb454','#63bfab','#e88685'];
const mark=i=>6.1+i*5.45;
const label=i=>String(i+1).padStart(2,'0');
export const trailSeasons=()=>[L('春 · 花信','Spring bloom'),L('夏 · 流萤','Summer lights'),L('秋 · 丹枫','Autumn maple'),L('冬 · 雪晶','Winter frost')];
export const keepsakes=()=>[L('桃花笺','Blossom charm'),L('萤火灯','Glow jar'),L('枫叶签','Maple token'),L('雪晶坠','Snow crystal')];
export function trailKey(t){
 return JSON.stringify([t?.season,t?.placed,(t?.nodes||[]).map(o=>[o.key,o.stage,o.category])]);
}
function badge(scene,x,y,z,index){
 const can=document.createElement('canvas');can.width=can.height=128;
 const ctx=can.getContext('2d');
 ctx.fillStyle='#254c40';ctx.strokeStyle='#ffe7a2';ctx.lineWidth=6;
 ctx.beginPath();ctx.arc(64,64,57,0,TAU);ctx.fill();ctx.stroke();
 ctx.fillStyle='#fff5c9';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 61px "Segoe UI",sans-serif';
 ctx.fillText(label(index),64,61);
 const image=new T.CanvasTexture(can);image.colorSpace=T.SRGBColorSpace;
 const flag=new T.Sprite(new T.SpriteMaterial({map:image,transparent:true,depthWrite:false,alphaTest:.01}));
 flag.position.set(x,y,z);flag.scale.setScalar(.405);flag.userData.stop=index;scene.add(flag);return flag;
}
function charm(b,m,x,y,z,which,size){
 const p=(a,h,d)=>[x+a*size,y+h*size,z+d*size];
 const rod=(a,v,r,col)=>b.branch(p(...a),p(...v),r*size,r*size,col,5);
 const gem=(a,h,d,s,col)=>m.ell(...p(a,h,d),s*size,s*size,s*size,col);
 rod([0,.33,0],[0,.78,0],.017,bronze);
 if(which===1){
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      m.ell(...p(.22*sin(a),.22*cos(a),0),.17*size,.22*size,.081*size,i%2?'#ffccc7':'#f68b9b',[0,0,-a],0,true);
    }
    gem(0,0,.08,.135,amber);
 }else if(which===2){
    for(const h of [-.3,.3])b.tube(...p(0,h,0),.25*size,.08*size,.25*size,bronze,8);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;rod([.222*cos(a),-.3,.222*sin(a)],[.222*cos(a),.3,.222*sin(a)],.019,wood);
    }
    for(let i=0;i<9;i++)gem(.12*sin(2*i),.19*cos(i*3),.12*cos(i*2),.058,'#eaff82');
 }else if(which===3){
    for(let i=-2;i<=2;i++){
      const a=i*.61,r=.64-.076*Math.abs(i),cx=r*sin(a),cy=r*cos(a)-.21;
      m.tri(p(0,-.24,0),p(cx*.62+.13*cos(a),cy*.5-.10*sin(a),.05),p(cx,cy,0),'#ffc450');
      m.tri(p(0,-.24,0),p(cx,cy,0),p(cx*.62-.13*cos(a),cy*.5+.10*sin(a),.05),'#fa702e');
    }
    rod([0,-.17,0],[.09,-.41,0],.027,'#cf4d1c');
 }else if(which===4){
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      m.branch(p(0,0,0),p(.4*sin(a),.4*cos(a),0),.029*size,.026*size,'#abf0ff',6);
      for(const s of [-1,1])m.branch(p(.24*sin(a),.24*cos(a),0),p(.34*sin(a+s*.33),.34*cos(a+s*.33),0),.022*size,.016*size,'#e6fbff');
    }
    gem(0,0,0,.09,'#ffffff');
 }
}
function station(b,m,scene,t,i,entry,spots){
 const side=i%2?1:-1,x=X(t)+side*1.42,y=H(t),z=-t;
 const ink=palette[entry.category]||palette[0],s=clamp(entry.stage|0,0,3);
 b.tube(x,y-.48,z,.11,1.69,.10,wood,8);
 b.tube(x,y+.36,z,.39,.09,.38,indigo,10);
 b.tube(x,y+.524,z,.22,.31,.296,'#b8653f',10);
 b.tube(x,y+.66,z,.308,.059,.31,bronze,10);
 b.tube(x,y+.70,z,.277,.078,.278,'#70423c',10);
 if(!s)m.ell(x,y+.827,z,.11,.16,.115,amber,[0,0,.4],0,true);
 else{
   b.branch([x,y+.65,z],[x,y+1.04+s*.16,z],.034,.019,'#597145');
   for(let j=0;j<s+1;j++)for(let sign of [-1,1]){
      b.ell(x+.13*sign,y+.88+j*.148,z+.05*sin(j),.21,.069,.118,ink,[0,.18*j,sign*.55],0,true);
   }
   if(s===3)for(let j=0;j<6;j++)
       m.ell(x+.111*cos(j*TAU/6),y+1.56+.114*sin(j*TAU/6),z,.089,.084,.061,j%2?'#ffd4bd':'#ff9686',null,0,true);
 }
 spots.push(badge(scene,x,y+2.01,z,i));
}
function build(env,detail,soft,night,limit,trail){
 const {scene}=env,season=clamp((trail.season|0)||1,1,4),c=seasons[season-1],rnd=random(1647);
 const b=new Batch(838),m=new Batch(127),ground=new Batch(934);b.lights=[];
 const haze=night?'#394d73':c.haze;
 scene.background=new T.Color(haze);scene.fog=new T.FogExp2(haze,night?.032:.026);
 const sun=new T.Vector3(.33,.27,-1).normalize();
 const sky=new T.Mesh(new T.SphereGeometry(127,32,18),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{az:{value:sun},topColor:{value:new T.Color(night?'#0e1742':c.sky)},bottomColor:{value:new T.Color(haze)},disc:{value:new T.Color(night?'#c3eeff':'#fffbd9')}},
   vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec3 dir;uniform vec3 az,topColor,bottomColor,disc;void main(){vec3 d=normalize(dir);float a=dot(az,d);vec3 col=mix(bottomColor,topColor,smoothstep(.0,.85,d.y));col=mix(col,disc,.4*pow(max(a,0.),15.)+.6*smoothstep(.9971,.9975,a));gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}'
 }));scene.add(sky);env.sky=sky;
 const fill=new T.HemisphereLight(night?'#aec5fa':'#fff9ea',night?'#526279':'#ccd8ab',night?.98:1.8);scene.add(fill);
 const key=new T.DirectionalLight(night?'#add3ed':'#fff1c1',night?1.04:1.88);
 key.position.set(16,26,-11);scene.add(key);
 const pond=new T.Mesh(new T.PlaneGeometry(230,240),new T.ShaderMaterial({
   uniforms:{clock:env.time,hue:{value:new T.Color(night?'#1c3d54':c.water)},mist:{value:new T.Color(haze)}},
   vertexShader:'varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',
   fragmentShader:'uniform vec3 hue,mist;uniform float clock;varying vec3 v;void main(){vec3 d=v-cameraPosition;float w=sin(v.z*6.+clock+sin(v.x*.7+clock*.3))+.74*cos(v.z*8.3-v.x*.24+clock*.75);float a=pow(max(0.,dot(normalize(d.xz),normalize(vec2(.33,-1.)))),18.);vec3 ink=hue*(1.+w*.095)+vec3(.91,.71,.42)*a*(.07+.53*smoothstep(1.,1.8,w));gl_FragColor=vec4(mix(ink,mist,smoothstep(18.,54.,length(d))),1.);\n#include <colorspace_fragment>\n}'
 }));pond.rotation.x=-Math.PI/2;pond.position.set(0,-.48,-limit/2);scene.add(pond);
 const isWinter=season===4;
 for(let i=0;i<32;i++){
    const x=rnd()*110-55,z=-limit-25-rnd()*29,h=8+rnd()*22;
    b.tube(x,h*.5-2,z,8+rnd()*10,h,.22,tone(c.ridge,.7+rnd()*.5),7,[0,rnd()*4,.028]);
    if(isWinter)b.tube(x,h*.9-2,z,2.4,h*.22,.03,'#fbfbfd');
 }
 for(let s of [-1,1])for(let i=-10;i<limit+22;i+=2){
    const x=X(i)+s*(9.4+1.91*sin(i*.25+s*1.53)+rnd()),y=-2.42+rnd()*.44;
    ground.ell(x,y,-i,5,2.87+rnd()*.73,5.2,c.slope,[0,rnd()*.65,0],0,true);
    for(let j=0;j<3;j++){
       const dx=x+s*(rnd()*12),z=-i+rnd()*2,h=4+rnd()*6;
       trailMotifs.fir(b,dx,-.5,z,h,isWinter?c.leaf[2]:tone('#3e7757',.71+rnd()*.53));
    }
    if(i%4===0){
       const ox=x-s*(2+rnd()*.7),z=-i+rnd();
       const h=3.85+rnd()*3.44;
       if(detail||(i%8===0))trailMotifs.spreading(b,ox,-.29,z,h,c.leaf[Math.floor(rnd()*4)],rnd);
       else trailMotifs.fir(b,ox,-.44,z,h,c.leaf[0]);
    }
    for(let j=0;j<5;j++){
       const xx=x-s*(3.1+rnd()*1.44),z=-i+rnd()*2;
       ground.ell(xx,-.32,z,.25+rnd()*.29,rnd()*.47,.46,c.grass,[0,rnd(),-.29]);
       if(j%2===0)ground.ell(xx*.72,-.459,z,.26+rnd()*.58,.009,.06,c.foam);
    }
 }
 const board=isWinter?'#ab8060':'#ae7753';
 for(let j=-12;j<=Math.ceil((limit+3)*4);j++){
   const s=j*.25,x=X(s),y=H(s),z=-s,a=yaw(s);
   const rot=[atan((H(s+.13)-H(s-.13))/.26),a,0];
   b.box(x,y-.062,z,2.95,.114,.248,tone(board,.94+rnd()*.11),rot);
   for(const side of [-1,1]){
      const v=x+side*1.33*cos(a),d=z-side*1.33*sin(a);
      if((j+8)%16===0){
         b.tube(v,y-.21,d,.085,1.98,.075,wood,7);b.tube(v,y+.78,d,.12,.11,.12,bronze,8);
         if((j+8)%32===0){
            b.tube(v,y+.812,d,.18,.085,.16,indigo,8);m.tube(v,y+.996,d,.119,.32,.108,amber,9);
            b.tube(v,y+1.193,d,.222,.14,.028,indigo,8);b.ell(v,y+1.284,d,.034,.056,.034,bronze);
         }
      }
      if(j%4===0)for(const h of [.24,.67]){
         const x1=X(s+1)+side*1.33*cos(yaw(s+1)),z1=-s-1-side*1.33*sin(yaw(s+1));
         b.branch([v,y+h,d],[x1,H(s+1)+h,z1],.049,.049,h===.67&&isWinter?'#f8f5ea':wood,5);
      }
   }
   if(rnd()<.62){
     const dx=(rnd()-.5)*2.55;
     ground.ell(x+dx,y+.005,z,.032+rnd()*.044,.009,.042,c.petal,[0,rnd(),0]);
   }
 }
 for(let i=0;i<trail.nodes.length;i++)station(b,m,scene,mark(i),i,trail.nodes[i],env.spots);
 for(const p of [3.85,limit+2.2]){
   const x=X(p),y=H(p),z=-p;
   for(const k of [-1,1]){
      b.tube(x+k*1.46,y+1.08,z,.082,3.21,.08,wood);
      b.tube(x+k*1.46,y+.14,z,.158,.35,.15,indigo);
      b.box(x+k*1.46,y+2.72,z,.39,.18,.38,bronze);
   }
   b.box(x,y+2.92,z,3.96,.126,.46,indigo);b.box(x,y+2.64,z,3.5,.131,.17,wood);
   for(let k=-8;k<=8;k++)b.tube(x+k*.222,y+3.05+.12*(k/8)**4,z,.102,.76,.10,indigo,6,[Math.PI/2,0,0]);
   const which=p===3.85?trail.placed:season;
   if(which)charm(b,m,x,y+2.11,z,which,.85);
   else for(const k of [-1,1])m.ell(x+k*1.06,y+2.32,z,.157,.231,.156,amber,null,0,true);
 }
 const ex=X(limit+2);
 ground.ell(ex,H(limit)-1.89,-limit-6,6,2,5.9,c.slope,null,0,true);
 trailMotifs.pavilion(b,ex,H(limit),-limit-6,1.19);
 for(let k of [-1,1])trailMotifs.spreading(b,ex+k*3.75,H(limit),-limit-6,5.2,c.leaf[0],rnd);
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 b.mesh(scene,mat,false,false);ground.mesh(scene,mat,false,false);
 m.mesh(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),false,false);
 const coords=[];
 for(let i=0;i<(detail?490:172);i++){
    const s=rnd()*(limit+21)-8,x=X(s)+(rnd()-.5)*23;
    coords.push(x,rnd()*8-2,-s);
 }
 const dots=new T.BufferGeometry();dots.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 const particles=new T.Points(dots,new T.ShaderMaterial({
    uniforms:{t:env.time,color:{value:new T.Color(c.petal)},speed:{value:season===2?0:season===4?.44:.78}},
    depthWrite:false,transparent:true,
    vertexShader:'uniform float t,speed;void main(){vec3 q=position;q.y=mod(q.y+10.-speed*t,8.)-.5;q.x+=sin(q.z+t*.45)*.37;vec4 p=modelViewMatrix*vec4(q,1.);gl_PointSize=clamp(21./max(.3,-p.z),1.2,11.);gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform vec3 color;void main(){float v=length(gl_PointCoord-.5);gl_FragColor=vec4(color,.91*(1.-smoothstep(.18,.47,v)));\n#include <colorspace_fragment>\n}'
 }));particles.frustumCulled=false;scene.add(particles);
}
export class ProjectWalk{
 constructor(renderer,trail,{low,soft,night},cursor){
   this.r=renderer;this.trail=trail;this.low=low;this.soft=soft;this.night=night;
   this.scene=new T.Scene();this.time={value:0};this.spots=[];
   this.camera=new T.PerspectiveCamera(56,1,.075,160);
   this.limit=mark(max(2,trail.nodes.length)-1)+5.24;
   this.dist=clamp(cursor?.dist??0,0,this.limit);this.side=cursor?.side||0;this.yaw=cursor?.yaw||0;this.tilt=cursor?.tilt||0;
   this.last=0;this.dirty=true;this.keys=new Set();this.auto=false;
   try{build(this,!low,soft,night,this.limit,trail);}catch(e){this.dispose();throw e;}
 }
 get atEnd(){return this.dist>=this.limit-.55}
 get current(){
   if(!this.spots.length)return -1;
   return clamp(Math.round((this.dist+2.7-mark(0))/5.45),0,this.spots.length-1);
 }
 goto(i){
   this.stop();
   if(i<0){this.dist=0;this.yaw=0;}
   else if(i>=this.spots.length){this.dist=this.limit;this.yaw=0;}
   else{this.dist=mark(i)-2.7;this.yaw=(i%2?1:-1)*.29;}
   this.tilt=this.side=0;this.dirty=true;
 }
 stop(){this.keys.clear();this.auto=false;}
 drag(dx,dy){this.yaw=clamp(this.yaw-dx*.005,-1.19,1.19);this.tilt=clamp(this.tilt-dy*.004,-.52,.57);this.dirty=true;}
 walk(step){
   const next=clamp(this.dist+step,0,this.limit);
   if(this.dist===next)return;
   this.dist=next;this.dirty=true;
 }
 pick(x,y){
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),this.camera);
   return ray.intersectObjects(this.spots,false)[0]?.object?.userData.stop??-1;
 }
 tick(t,right,bottom,top){
   const r=this.r,c=this.camera,w=r.domElement.clientWidth||1,h=r.domElement.clientHeight||1;
   if(w!==this.w||h!==this.h||bottom!==this.bottom||top!==this.top||right!==this.right){
     c.aspect=w/h;c.setViewOffset(w,h,right*.5,(bottom-(bottom?top:0))*.5,w,h);c.updateProjectionMatrix();
     Object.assign(this,{w,h,right,bottom,top,dirty:true});
   }
   const dt=this.last?clamp((t-this.last)/1000,0,.06):0;
   if(!this.dirty&&(this.soft||t-this.last<(this.low?46:23)))return;
   this.last=t;
   if(!this.soft){
     this.time.value+=dt;
     const axis=(f,b)=>Number(this.keys.has(f))-Number(this.keys.has(b));
     this.walk(dt*(this.auto?1.69:2.32*axis('KeyW','KeyS')));
     this.side=clamp(this.side+dt*axis('KeyD','KeyA')*1.2,-.78,.78);
     if(this.atEnd)this.auto=false;
   }
   const s=this.dist,k=yaw(s),x=X(s)+this.side*cos(k),y=H(s)+1.49,z=-s-this.side*sin(k);
   c.position.set(x,y,z);this.sky.position.copy(c.position);
   const a=atan((X(s+2)-X(s))/2)+this.yaw-.13*max(0,1-s/4);
   c.lookAt(x+3*sin(a),y+(this.atEnd?.32:-.18)+(H(s+2)-H(s))*1.22+this.tilt*3,z-3*cos(a));
   r.render(this.scene,c);this.dirty=false;
 }
 dispose(){this.stop();disposeGarden(this.scene);this.scene=null;this.spots=[];}
}
