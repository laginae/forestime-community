// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,tint,tone} from './geometry.js';
import {random,smooth,mix} from './atlas.js';
import {addWall} from './sagewall.js';
import {growBamboo} from './sageinscriptions.js';
import {observatory} from './starstudy.js';

const PI=Math.PI;
const G=(x,z)=>.025+.08*Math.sin(x*.48+z*.18)+.06*Math.sin(z*.55)-1.24*(1-smooth(2.12,3.37,Math.abs(z-4.4-.5*Math.sin(x*.47))))+.44*smooth(7,17,Math.abs(x))+.48*smooth(11,22,-z);
const route=z=>Math.sin((z+6)*.295)*.61;
const trunkInk='#563f35', stoneInk='#909480';
const shaderSky={
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 v;uniform vec3 top,rim,disk;uniform float night;void main(){vec3 d=normalize(v);vec3 sl=normalize(vec3(.245,.297,-1.));float dist=length(sl-d);vec3 col=mix(rim,top,smoothstep(-.05,.58,d.y));float q=sin(d.x*16.+d.z*5.)*.011+sin(d.x*26.)*.014;col=mix(col,rim,.3*(1.-smoothstep(.002,.026,abs(d.y-.24+q))));col+=disk*((1.-smoothstep(.047,.049,dist))*.99+.5*exp(-12.*dist)+.16*exp(-4.*dist));if(night>.5){vec2 st=d.xz/(.055+abs(d.y))*106.;vec2 u=floor(st);float n=fract(sin(dot(u,vec2(13.21,67.143)))*54531.);col+=vec3(.8,.92,1.)*step(.966,n)*smoothstep(.1,.5,d.y)*(1.-smoothstep(.0,.15,length(fract(st)-.5)));}gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}'
};

export function grove(space,focus,trees,night,eco){
 const {scene}=space,trail=space.trail=[];
 const seed=25231+focus*19,r=random(seed),b=new Batch(seed),l=new Batch(382),sh=new Batch(99),clouds=new Batch(34);

 const east=focus<2,scholar=focus===1,lens=focus===2,sea=focus===3;
 const blue=night?(focus===4?'#0a1736':'#152845'):['#74a5ac','#6c9fbc','#8cb2b7','#778eaf','#426997'][focus],haze=night?(focus===4?'#334865':'#40506c'):['#ffe0b2','#ffeecc','#f6d7b0','#eec7b6','#f2d6b9'][focus];
 const sky=new T.Mesh(new T.SphereGeometry(178,48,32),new T.ShaderMaterial({...shaderSky,depthWrite:false,side:T.BackSide,
  uniforms:{top:{value:new T.Color(blue)},rim:{value:new T.Color(haze)},disk:{value:new T.Color(night?'#d3e8ff':'#ffdfaa')},night:{value:Number(night)}}}));
 sky.renderOrder=-5;scene.add(sky);scene.background=new T.Color(haze);scene.fog=new T.FogExp2(haze,night?.020:.0165);
 const sun=new T.DirectionalLight(night?'#a4c7ff':'#ffe0a3',night?1.18:2.32);
 sun.position.set(13,18,6);sun.target.position.set(0,0,-4);
 sun.castShadow=!eco;sun.shadow.mapSize.set(1536,1536); Object.assign(sun.shadow.camera,{left:-23,right:23,bottom:-21,top:21,near:.4,far:72});
 sun.shadow.normalBias=.032;sun.shadow.bias=-.00038;sun.shadow.camera.updateProjectionMatrix();
 scene.add(sun,sun.target,new T.HemisphereLight(night?'#8aafff':'#fdf6e4',night?'#514b72':'#9ea594',night?1.05:1.62));
 const rim=new T.DirectionalLight(night?'#ae98d1':'#ffbf69',night?.47:.85);rim.position.set(-6,8,-13);scene.add(rim);
 const glows=space.glows=[];
 function fire(x,y,z,w=1){glows.push([x,y,z,w])}
 function lamp(x,y,z,u=1,hang=false){
   const red=hang?'#ad4424':'#6a6251';
   if(!hang){
     b.tube(x,y+.38*u,z,.102*u,.83*u,.09*u,red,6);
     b.tube(x,y+.12*u,z,.31*u,.24*u,.27*u,stoneInk,6);
   }
   b.tube(x,y+.8*u,z,.25*u,.08*u,.26*u,red,8);
   l.tube(x,y+1.04*u,z,.16*u,.4*u,.16*u,night?'#ffd989':'#ffdd84',10);
   b.tube(x,y+1.35*u,z,.4*u,.22*u,.08*u,'#30434a',6);
   b.ell(x,y+1.51*u,z,.073*u,.11*u,.073*u,'#c19a4d');
   for(let j=0;j<4;j++)b.tube(x+Math.cos(j*PI/2)*.163*u,y+1.03*u,z+Math.sin(j*PI/2)*.163*u,.018*u,.51*u,.016*u,red,4);
   fire(x,y+1.06*u,z,1.95*u);
 }
 const mtn=['#33706c','#567a72','#6d8e89','#69828d','#53777b'];
 // 三层山脊，间隙处可见远水与天光。
 for(let k=0;k<3;k++){
   let prev=[];
   for(let i=0;i<=86;i++){
    const a=i/86*4.4-2.2,rad=43+k*20+Math.sin(i*.34)*2.1;
    const v=Math.sin(i*.245+k*1.24)*6+Math.sin(i*.82+k*6.6)*2+r()*2.7;
    const h=(k*5+7+v+6*Math.abs(Math.sin(a*1.5)))*(sea?.46:1);
    const pt=(ang,dist,y)=>[Math.sin(ang)*dist,y,-Math.cos(ang)*dist];
    const section=[pt(a,rad-10,-3),pt(a+.01,rad,h*.67),pt(a,r()*3+rad+1,h)];
    if(i){
     const c=tint(mtn[focus],'#a1adb3',k*.18+r()*.14);
     for(let j=0;j<2;j++)clouds.quad(prev[j],section[j],section[j+1],prev[j+1],tone(c,.76+r()*.34));
    }
    prev=section;
   }
 }
 clouds.mesh(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),false,false);
 // 河床与两岸
 const earth=scholar?'#819451':sea?'#7e986a':'#829052';
 for(let i=-36;i<36;i++)for(let j=-38;j<32;j++){
   const x=i*.8,z=j*.8;
   const vert=(a,d)=>[a,G(a,d),d];
   let c=G(x,z)<-.38?'#536b63':tint(earth,'#315943',r()*.53+smooth(6,18,Math.abs(x))*.36);
   if(sea&&x>10)continue;
   b.quad(vert(x,z),vert(x,z+.8),vert(x+.8,z+.8),vert(x+.8,z),c);
 }
 const water=space.water=new T.Mesh(new T.PlaneGeometry(175,142),new T.ShaderMaterial({
   uniforms:{time:{value:0},low:{value:new T.Color(night?'#25455e':'#327479')},high:{value:new T.Color(night?'#7295ad':'#93c6be')},mist:{value:new T.Color(haze)}},
   vertexShader:'varying vec3 w;void main(){vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}',
   fragmentShader:'varying vec3 w;uniform vec3 low,high,mist;uniform float time;void main(){float a=sin(w.z*13.+w.x*2.+sin(w.x*3.+time*.7)+time*.9);float m=sin(w.x*2.5+w.z*6.-time)+sin(w.z*32.+sin(w.x*1.8+time)*3.-time*1.3);float f=pow(1.-max(0.,normalize(cameraPosition-w).y),3.);vec3 c=mix(low,high,.25+.08*a+.054*m+.43*f);c+=smoothstep(2.28,2.87,m+a)*vec3(.52,.45,.28);c=mix(c,mist,smoothstep(18.,79.,distance(w,cameraPosition))*.94);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
 }));
 water.rotation.x=-PI/2;water.position.y=-.46;scene.add(water);
 function rock(x,y,z,w,h=1){
   b.ell(x,y-w*.12,z,w,w*h*.75,w*(.68+.34*r()),tint('#677772','#beb99d',r()*.57),[.23,r()*TAU,.16]);
   b.ell(x,y+w*h*.36,z,.74*w,.25*w,.64*w,tint('#34583e','#899755',r()),[.22,r()*3,0]);
 }
 for(let i=0;i<105;i++){
   const x=(r()-.5)*39,z=4.4+(i%2?-1:1)*(2.13+r()*1.24)+.5*Math.sin(x*.47);
   if(Math.abs(x-route(z))<2.1||sea&&x>10)continue;
   rock(x,G(x,z)-.1,z,.35+r()*.85);
 }
 // 石板与一座有弧度的小桥
 for(let j=0;j<35;j++){
   const z=19-j*.73,x=route(z);if(z>1.05&&z<7.65)continue;
   for(let n=0;n<2;n++)b.box(x+(n?.67:-.67),G(x,z)-.012,z,1.28+r()*.1,.17,.68+r()*.05,tint('#9d9c82','#e5cfaa',r()),[.012,r()*.034,.005]);
 }
 const bridge=z=>.235+.49*(1-((z-4.4)/3.6)**2),w=1.55;
 for(let i=0;i<=21;i++){
   const z=.86+i*.332,x=route(z),y=bridge(z),wood=east?'#9a3f26':'#755344';
   b.box(x,y,z,3.44,.2,.32,tint('#9f7253','#e2b684',r()*.5),[(z-4.4)*.074,0,0]);
   for(const d of [-1,1]){
    if(i%3===0){
     b.box(x+w*d,y+.34,z,.128,.96,.128,wood);
     b.tube(x+w*d,y+.87,z,.13,.13,.045,'#d39847',7);
    }
    if(i)for(const v of [.69,.3,-.18])b.beam([x+w*d,y+v,z],[route(z-.332)+w*d,bridge(z-.332)+v,z-.332],.125,v<0?.27:.1,wood);
   }
 }
 for(const z of [-4.7,-.55,8.55,13.25,17.6])for(const d of [-1,1]){
   const x=route(z)+d*(z<0?2.45:2.2);lamp(x,G(x,z),z,z<0?1.4:1.11);
 }
 function dark(x,z,u){sh.ell(x,G(x,z)+.06,z,u,.048,u*.83,'#15211e')}
 function tree(x,z,h,kind,col,ground=G(x,z)){
   const angle=r()*TAU,dx=Math.cos(angle)*h*.086,dz=Math.sin(angle)*h*.086,tip=[x+dx,ground+h*.86,z+dz];
   const bark=tint('#402c25','#6c5343',r());
   b.branch([x,ground-.18,z],tip,h*.04,h*.008,bark,7);
   dark(x,z,.21*h);
   if(kind===0){
    const leaf=col||tint('#1c4543','#466745',r());
    for(let j=0;j<5;j++){
      const t=j/5;
      b.tube(x+dx*(t*.65+.38),ground+h*(.39+t*.64),z+dz*(t*.65+.38),h*(.235-t*.155),h*(.36-t*.14),.001,tone(leaf,.82+.37*t),7,[.025,angle+.15*j,-.012]);
    }
    return;
   }
   const leaf=col||tint('#a64929','#edaa35',r()*.94);
   for(let j=0;j<(eco?5:7);j++){
     const a=angle+j*2.40,w=h*(j===6?.055:.14+r()*.19),tt=j/7;
     const branchStart=[x+dx*.45,ground+h*(.31+.32*tt),z+dz*.45];
     const end=[x+dx+Math.cos(a)*w,ground+h*(.59+.36*tt),z+dz+Math.sin(a)*w];
     const mid=[mix(branchStart[0],end[0],.61),mix(branchStart[1],end[1],.38),mix(branchStart[2],end[2],.61)];
     b.branch(branchStart,mid,h*.018,h*.013,bark,5);b.branch(mid,end,h*.013,h*.005,bark,5);
     for(let n=0;n<(eco?2:4);n++){
       const q=n*2.4+a,rad=(n===0?.19:.112)*h;
       b.ell(end[0]+Math.cos(q)*n*h*.046,end[1]+r()*.06*h,end[2]+Math.sin(q)*n*h*.041,rad,rad*(kind===2?.45:.68),rad,tone(leaf,.65+.42*tt+r()*.42),[.14,q,.09],0,n===0);
     }
   }
 }
 for(let j=0;j<(eco?88:164);j++){
   let x=(r()-.5)*58,z=-28+r()*43;
   if((Math.abs(x)<13&&z>-16.3)||Math.abs(z-4.4)<2.92||sea&&x>8||!focus&&Math.abs(x)<15&&z>-23)continue;
   tree(x,z,4+r()*8.8,0);
 }
 for(const d of [-1,1]){
   for(const [j,z] of [-4.4,.35,8.4,11.8,15.35,19.2].entries()){
     const x=d*((focus===0?(d>0?[11.4,11.48,8.01,7.32,7.35,7.91]:[14.42,14.54,8.01,7.32,7.35,7.91]):scholar&&d<0?[10.67,9.46,6.92,5.73,5.69,5.54]:[8.1,6.06,5.9,5.42,5.68,5.5])[j]+r()*1.2);
     const autumn=focus===0?(d<0?'#f4ab31':'#ce5427'):focus===1?(d<0?'#dda9ab':'#8fa63e'):focus===2?'#cc912d':'#bf8c37';
     const goldLeaf=j%3===0||j===1&&d<0;
     const high=5.2+r()*3+(j>2?(focus===0?1:2.8):0);
     const index=(5-j)*2+(d<0?0:1),kind=trees[index],color=goldLeaf?autumn:tint('#18534b','#598046',r());
     const species=[['#255449',0],['#568238',1],['#e9ab38',1],['#fc9aa3',1]][kind];
     tree(x,z,high,species?species[1]:(goldLeaf?1:2),species?species[0]:color);
     trail[index]={x,y:G(x,z)+high*.57,z,index};
     if(species){
       const tx=x-d*.5,ty=G(x,z)+1.54;
       b.box(tx,ty,z+.27,.49,.66,.09,'#795037',[0,-d*.45,.04]);
       l.box(tx,ty,z+.34,.41,.55,.05,'#ffe5a9',[0,-d*.45,.04]);
       b.ell(tx,ty,z+.41,.121,.168,.04,species[0],[0,-d*.45,-.49]);
     }
   }
   for(let i=0;i<22;i++){
    let x=d*(9+r()*5),z=r()*26-12;
    if(Math.abs(z-4.4)<3||sea&&d>0||!focus&&x<0&&z>-8.9&&z<10)continue;
    if(scholar){
      const y=G(x,z),h=4+r()*7;
      b.branch([x,y,z],[x+.6*d,y+h,z],.092,.042,'#6f9246');
      for(let n=1;n<8;n++)b.ell(x+.5*d+Math.sin(n),y+h*(.49+n*.068),z,.84,.21,.39,tint('#3c6844','#9dab3b',r()),[.11,n,-d*.26]);
    }else tree(x,z,4+r()*6,0);
   }
 }
 for(let i=0;i<(eco?640:2330);i++){
   const x=r()*29-14.5,z=r()*31-10.7,y=G(x,z);
   if(focus===4&&z< -2.15&&Math.abs(x)<7.45)continue;
   if(Math.abs(x-route(z))<1.53||y<-.25||z<-5.2&&Math.abs(x)<7.8||sea&&x>9.5||!focus&&x>-14&&x<10&&z<1.5||scholar&&x<0&&x>-9&&z<.28)continue;
   const col=tint('#34583f','#babe5f',r()),h=.1+r()*.41;
   for(let k=0;k<4;k++)b.tri([x-.05,y-.06,z],[x+.045,y-.06,z-.03],[x+Math.cos(1.61*k)*h*.75,y+r()*.21+h,z+Math.sin(1.61*k)*h*.74],col);
   if(i%7===0)b.ell(x,y+h,z,.085,.064,.081,i%3?'#ffda7c':'#fff1cf');
   if(i%18===0)b.ell(x,y+.01,z,.55,.29,.43,tint('#286050','#92a045',r()));
   if(i%27===0)rock(x,y,z,.3+r()*.55);
 }
 for(let i=0;i<(eco?56:175);i++){
   const z=r()*20-5,x=route(z)+(r()-.5)*5.5;
   if(z>1&&z<7.72)continue;
   b.ell(x,G(x,z)+.11,z,.092,.012,.046,i%3?'#e9a23b':'#c46027',[0,i,0]);
 }
 // 每条路通向不同的屋檐。所有名称均为虚构的林中居所。
 const timber=scholar?'#644038':'#923a24',ink='#233941',gold='#d59843',ivory='#eddeb8';
 const zHouse=-9.65;
 function sill(x,y,z,s=1){
   b.tube(x,y+.14*s,z,.31*s,.28*s,.265*s,stoneInk,8);
   b.tube(x,y+.29*s,z,.265*s,.075*s,.27*s,ivory,8);
 }
 function plaque(x,y,z,text,w,h,fill='#2b4945'){
   const tmp=document.createElement('canvas');tmp.width=720;tmp.height=214;
   const pen=tmp.getContext('2d');pen.fillStyle=fill;pen.fillRect(0,0,720,214);
   pen.strokeStyle='#d5aa63';pen.lineWidth=6;pen.strokeRect(9,9,702,196);
   pen.lineWidth=2;pen.strokeRect(19,19,682,176);
   pen.font='bold 128px KaiTi,STKaiti,SimSun,serif';pen.fillStyle='#ffdc8f';pen.textBaseline='middle';pen.textAlign='center';
   [...text].forEach((s,i)=>pen.fillText(s,360+(i-(text.length-1)/2)*146,113));
   const map=new T.CanvasTexture(tmp);map.colorSpace=T.SRGBColorSpace;
   const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));obj.position.set(x,y,z);scene.add(obj);
 }
 function steps(y,x,z,width){
  for(let i=0;i<5;i++){
    const h=(i+1)*y/5;
    b.box(x,h-.12,z-i*.42,width-i*.076,.25,.58,tint('#85877e','#c2b999',r()*.9));
    b.box(x,h-.052,z-i*.42+.265,width-i*.076,.09,.07,'#dfcba2');
  }
 }
 // 歇山顶的瓦垄沿抛物线出檐，脊线压住四面屋瓦。上檐与下檐之间留出斗拱层。
 function roof(x,y,z,w,d,h,tile=ink){
  const length=w-d*.83;
  for(let side=0;side<4;side++){
   const sign=side%2===0?1:-1;
   function at(t,j){
    const u=mix(w,length,j),v=d*(1-j),k=side<2?t:1;
    const a=side<2?t*u:sign*u,c=side<2?sign*v:t*v;
    const lift=(Math.pow(Math.abs(k),4)*(side<2?1:Math.pow(Math.abs(t),4)))*h*.23*(1-j)+h*.085*Math.pow(Math.abs(k),5);
    return [x+a,y+h*(.30*j+.7*j*j)+lift,z+c];
   }
   // 塔身、偏殿和正殿共用轮廓，远处屋面只保留脊线与较疏的瓦垄。
   const small=w<4;
   const count=small?(eco?8:14):eco?(side<2?22:14):(side<2?48:28);
   const strips=small?3:eco?4:6;
   for(let n=0;n<count;n++){
     const a=2*n/count-1,m=2*(n+1)/count-1;
     for(let j=0;j<strips;j++){
       const top=at(a,j/strips),p=at(m,j/strips),q=at(m,(j+1)/strips),en=at(a,(j+1)/strips);
       b.quad(top,p,q,en,tone(tile,1.13+(n%2)*.12+r()*.09));
       if(n%2===0&&(!small||!eco))b.branch(top,en,.047,.046,'#4d6161',5);
     }
     const low=at(a,0),other=at(m,0);
     b.beam(low,other,.126,.164,ink);
     b.ell(low[0],low[1]-.012,low[2],.061,.062,.073,scholar?'#8b958c':gold);
   }
  }
  b.box(x,y-.09,z,w*1.74,.21,d*1.74,timber);
  b.box(x,y-.216,z,w*1.58,.081,d*1.62,gold);
  for(let s of [-1,1]){
    b.branch([x,y+h+.073,z],[x+length*s,y+h*1.1,z],.126,.123,tile,8);
    b.branch([x+length*s,y+h*1.09,z],[x+length*1.025*s,y+h*1.23,z],.146,.067,tile,6);
    for(let c of [-1,1]){
      const edge=[x+s*w,y+h*.322,z+c*d];
      b.branch(edge,[x+s*w*1.043,y+h*.53,z+c*d*1.04],.119,.036,'#344b51',7);
      b.branch([x+s*length,y+h*1.10,z],[x+s*(w*.55+length*.45),y+h*.449,z+d*.55*c],.103,.086,'#344b51',7);
      b.branch([x+s*(w*.55+length*.45),y+h*.449,z+d*.55*c],edge,.085,.095,'#344b51',7);
      if(!scholar){
       b.tube(edge[0],edge[1]-.2,edge[2],.011,.46,.011,trunkInk,4);
       b.tube(edge[0],edge[1]-.47,edge[2],.107,.15,.052,gold,7);
       l.ell(edge[0],edge[1]-.61,edge[2],.035,.094,.035,'#ff9f3d');
      }
    }
  }
 }
 function lattice(x,y,z,w,h,n=6){
   l.box(x,y,z,w,h,.085,night?'#f6b554':scholar?'#ffe2a1':'#f3b65f');
   for(let j=0;j<=n;j++)b.box(x+w*(j/n-.5),y,z+.06,.047,h,.065,timber);
   for(let j of [-.5,-.37,-.225,.22,.37,.5])b.box(x,y+h*j,z+.061,w,.06,.07,timber);
 }
 function hall(x,z){
  const front=z+3.12,y=.96;
  const wall=scholar?'#ecddbf':'#c8703b';
  b.box(x,.4,z,13,.88,8.35,'#746e60');
  b.box(x,.89,z,13.12,.22,8.56,'#ccbf9d');
  b.box(x,2.56,z,10.7,3.2,5.09,wall);
  for(const k of [-4.9,-2.18,2.18,4.9]){
   const cx=x+k;
   for(const d of [-3.16,3.16]){
    b.tube(cx,2.78,z+d,.21,3.56,.17,timber,10);sill(cx,y,z+d,.96);
    for(const j of [1.39,3.88,4.16])b.tube(cx,j,z+d,.212,.083,.212,gold,9);
    for(let n=0;n<3;n++){
     b.box(cx,3.92+n*.175,z+d,.55+n*.42,.17,.61+n*.3,n===1?ink:timber);
     for(const i of [-1,1])b.beam([cx,3.63,z+d],[cx+.85*i,4.24,z+d],.135,.18,timber);
    }
   }
  }
  const panel=z+2.58;
  b.box(x,2.18,panel,2.93,2.58,.13,'#46231c');
  for(const k of [-4.44,-2.69,2.69,4.44])lattice(x+k,2.58,panel+.04,1.52,2.1);
  for(let side of [-1,1]){
    b.box(x+side*.69,2.25,panel+.14,1.30,2.47,.19,timber);
    lattice(x+side*.69,2.64,panel+.3,1.15,1.5,5);
    b.ell(x+side*.19,1.92,panel+.41,.073,.073,.061,gold);
    lamp(x+side*3.48,2.08,front+1,1.24,true);
    b.tube(x+side*3.48,4.22,front+1,.023,.64,.023,timber,5);
    for(let i=0;i<5;i++){
      const xx=x+side*(2.3+i*.92);
      b.box(xx,1.37,front+.74,.104,.91,.114,timber);
      b.box(xx,1.84,front+.74,.166,.097,.16,gold);
    }
    b.box(x+side*4.22,1.67,front+.74,3.97,.10,.13,timber);
    b.box(x+side*4.22,1.25,front+.74,3.93,.085,.11,timber);
  }
  b.box(x,4.07,front,11,.48,.24,timber);
  plaque(x,3.97,front+.64,scholar?'竹影书斋':'松月禅院',2.74,.78);
  steps(y,x,front+3.09,4.4);
  {
   roof(x,4.56,z,7.32,4.58,2.91,'#25323b');
   for(const side of [-1,1]){
    b.box(side*9.23,1.27,z+3.47,5.7,2.58,.6,'#f0daba');
    b.box(side*9.23,2.61,z+3.47,5.9,.21,.91,ink);
    const cx=side*8.32;
    b.ell(cx,1.54,z+3.82,.95,.95,.07,'#273e38');
    for(let i=0;i<18;i++){
     const at=q=>[cx+.95*Math.cos(q*TAU/18),1.54+.95*Math.sin(q*TAU/18),z+3.88];
     b.branch(at(i),at(i+1),.09,.09,'#627474',6);
    }
    if(side>0)tree(side*7.4,z+5.37,4.81,1,'#c46561');
   }
  }
 }
 if(focus===4){
  observatory(space,b,l,night,eco,G);
 }else if(east){
  if(scholar){hall(0,zHouse);growBamboo(space,b,l,night,eco)}
  else{
   addWall(space,night,eco);
   templeCourt(b,l,{plaque,steps,lattice,fire,eco,night,rock});
  }
 }else{
  const gable=(x,z,w,h,d,top,color,stepRoof=false)=>{
   const y=.66,face=z+d/2;
   b.box(x,y+h*.5,z,w,h,d,color);
   for(const side of [-1,1]){
     const f=z+side*d/2;
     b.tri([x-w*.5,y+h,f],[x+w*.5,y+h,f],[x,y+h+top,f],color);
     b.quad([x,y+h+top,z-d*.57],[x,y+h+top,z+d*.57],[x+side*w*.569,y+h-.25,z+d*.57],[x+side*w*.569,y+h-.25,z-d*.57],lens?'#703d34':ink);
     b.beam([x,y+h+top,z+d*.575],[x+side*w*.58,y+h-.31,z+d*.575],.17,.145,ivory);
     b.box(x+w*side*.54,y+h-.26,z,.19,.18,d*1.16,ink);
     for(let i=0;i<18;i++)b.beam([x,y+h+top,z+d*(i/17-.5)],[x+side*w*.55,y+h-.25,z+d*(i/17-.5)],.092,.105,lens?'#ad5639':'#455666');
     if(stepRoof)for(let i=0;i<5;i++){
       const wid=w*(1.1-i*.219),j=y+h+i*top*.218;
       b.box(x,j+.225,face+.56,wid,.68,.4,color);
       b.box(x,j+.59,face+.56,wid+.15,.12,.49,ivory);
     }
   }
   b.box(x,y+h,z+d*.515,w*1.04,.129,.16,ivory);
  }
  const frame=(x,y,z,w,h)=>{
    b.box(x,y,z,w+.25,h+.27,.19,ivory);
    l.box(x,y,z+.13,w,h,.12,night?'#ffcb73':'#ffc577');
    for(let j=0;j<4;j++)b.box(x+w*(j/3-.5),y,z+.23,.055,h,.064,ink);
    for(let j=0;j<5;j++)b.box(x,y+h*(j/4-.5),z+.23,w,.052,.066,ink);
    b.box(x,y-h*.5-.11,z+.17,w+.53,.157,.43,ivory);
    fire(x,y,z+.29,w*1.48);
  };
  const brick=lens?'#a35338':'#b7a787';
  b.box(0,.29,-9.8,13,.77,8.84,'#917c65');steps(.84,0,-3.65,3.2);
  gable(0,-9.6,6.17,6.2,6.51,2.95,brick,lens);
  for(const d of [-1,1]){
    gable(d*4.53,-10.42,3.56,4.17,5.3,1.95,lens?'#8b5142':'#b8a884');
    b.box(d*4.81,6.55,-11.37,.87,3.55,1.13,brick);
    b.box(d*4.81,8.33,-11.37,1.13,.26,1.36,ink);
    frame(d*4.54,2.56,-7.74,1.78,2.32);
    b.box(d*2.94,3.69,-6.32,.21,6.11,.16,ivory);
    for(const y of [2.53,5.27])frame(d*1.97,y,-6.27,1.16,1.9);
    lamp(d*1.17,1.69,-5.83,.86,true);
    for(let k=0;k<18;k++)b.box(d*2.72,.95+.316*k,-6.29,.29+r()*.15,.127,.106,tint(brick,ivory,.22));
  }
  frame(0,5.27,-6.26,1.21,1.92);
  b.box(0,2.1,-6.21,1.9,2.87,.38,ivory);
  b.box(0,2.04,-5.98,1.51,2.71,.22,ink);
  for(let j=0;j<5;j++)b.box((j-2)*.26,2.14,-5.85,.04,2.27,.04,'#4b6564');
  plaque(0,3.68,-5.75,lens?'磨镜小屋':'海崖书房',2.03,.6,ink);
  const circ=(x,y,z,s,k,w,color)=>{
    for(let i=0;i<k;i++){
       const at=u=>[x+s*Math.cos(u*TAU/k),y+s*Math.sin(u*TAU/k),z];
       b.branch(at(i),at(i+1),w,w,color,6);
    }
  };
  l.ell(0,7.89,-5.68,.632,.632,.084,'#ffcb83');circ(0,7.89,-5.55,.65,24,.09,ivory);
  for(let i=0;i<6;i++)b.branch([0,7.89,-5.48],[.66*Math.cos(i*PI/3),7.89+.66*Math.sin(i*PI/3),-5.48],.027,.027,ink,5);
  fire(0,7.89,-5.49,2.21);
  if(lens){
    const x=-5.9;
    circ(x,1.71,-2.14,1.89,36,.105,trunkInk);
    circ(x,1.71,-1.56,1.89,36,.105,trunkInk);
    for(let j=0;j<12;j++){
      const a=j*PI/6,m=x+1.85*Math.cos(a),n=1.71+1.85*Math.sin(a);
      b.beam([x,1.71,-1.5],[m,n,-1.5],.09,.098,'#733d2c');
      b.box(m,n,-1.85,.38,.14,1.02,'#975d3c',[0,0,a]);
    }
    b.tube(x,1.72,-1.81,.28,1.22,.27,gold,12,[PI/2,0,0]);
  }else{
   const foot=[4.21,2.39,-2.75];
   for(let n=0;n<3;n++)b.branch([4.21+Math.sin(n*2.09)*1.42,.11,-2.75+Math.cos(n*2.09)*1.42],foot,.086,.07,trunkInk,7);
   b.branch([3.66,2.07,-2.39],[5.94,3.47,-3.61],.142,.256,gold,12);
   b.branch([5.94,3.47,-3.61],[6.17,3.61,-3.74],.317,.31,ink,12);
   for(let i=0;i<9;i++){
    b.box(-5.28+i*.47,.8,-1.93,.228,1.74,.156,ivory);
    if(i<8)b.box(-5.06+i*.47,.96,-1.93,.58,.164,.13,trunkInk);
   }
  }
 }
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 b.mesh(scene,material,true,true);
 l.mesh(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),false,false);
 sh.mesh(scene,new T.MeshBasicMaterial({transparent:true,opacity:.31,depthWrite:false}),false,false);

 const pos=[];
 for(let i=0;i<(eco?60:220);i++)pos.push((r()-.5)*23,.5+4*r(),r()*27-10);
 const points=new T.BufferGeometry();points.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 space.specks=new T.Points(points,new T.PointsMaterial({color:'#ffde8d',size:night?.05:.025,transparent:true,opacity:.84,blending:T.AdditiveBlending,depthWrite:false}));
 scene.add(space.specks);
}

// 南华禅寺的水院、钟与塔，佛光寺木构的深檐和柱头出跳。松月禅院为虚构场景。
// 统一坐标中的瓦沟只画朝上的折面，远处不使用成百上千根封口圆管。
function templeCourt(b,l,{plaque,steps,lattice,fire,eco,night,rock}){
  const red='#913821',iron='#324c51',wood='#683325',jade='#255854',blue='#2d4949',rockInk='#837963',
        honey='#d4a353',ecru='#ebd1a0',dark='#392825',tile='#233c44',edge='#4d716d';
  const r=random(74216),glow=night?'#ffc355':'#f4cb78';
  // 两段升起的檐口与鸱尾。正脊、四垂脊和瓦面由同一组折线定位。
  function hip(x,z,y,w,d,h,main){
    const peak=w-d*.9;
    const elevations=(u,t)=>y+h*(.32*t+.68*t*t)+Math.pow(Math.abs(u),4)*h*(.197-.17*t);
    const ridge=(u,t)=>[x+u*mix(w,peak,t),elevations(u,t),z];
    for(let side=0;side<4;side++){
      const front=side<2,dir=side%2===0?1:-1;
      const pt=(u,t,offset=0)=>[x+mix(w,peak,t)*(front?u:dir),elevations(u,t)+offset,z+d*(front?dir:u)*(1-t)];
      const count=main?(front?(eco?36:68):(eco?21:42)):(eco?12:18);
      const steps=main?(eco?4:7):3;
      for(let i=0;i<count;i++){
        const u=i*2/count-1,v=u+2/count;
        for(let j=0;j<steps;j++){
          const a=j/steps,c=(j+1)/steps;
          const A=pt(u,a),B=pt(v,a),C=pt(v,c),D=pt(u,c);
          const tintTile=tone(tile,.98+(i%2)*.17+r()*.09);
          if(!front&&j===steps-1)b.tri(A,B,C,tintTile);else b.quad(A,B,C,D,tintTile);
          const lo=pt(u+.64/count,a,.052),hi=pt(u+.64/count,c,.052);
          if(main||i%2===0){
            b.quad(A,lo,hi,D,edge);b.quad(lo,pt(u+1/count,a),pt(u+1/count,c),hi,iron);
          }
        }
        b.quad(pt(u,0),pt(v,0),pt(v,0,-.171),pt(u,0,-.171),blue);
        b.quad(pt(u,0,-.135),pt(v,0,-.135),pt(v,.22,-.33),pt(u,.22,-.33),wood);
        if(!main||i%2)continue;
        b.beam(pt(u,0,-.16),pt(u,.22,-.31),.085,.096,red);
        const [a,q,c]=pt(u,0,-.085);
        if(front)b.tube(a,q,c,.082,.07,.082,'#526763',7,[PI/2,0,0]);
        if(front&&dir===1)b.ell(a,q,c+.057,.032,.033,.022,honey);
      }
      if(front)for(const k of [-1,1]){
        for(let j=0;j<steps;j++)b.branch(pt(k,j/steps,.056),pt(k,(j+1)/steps,.056),.088,.089,iron,6);
        const [u,v,a]=pt(k,0);
        b.branch([u,v,a],[u+.21*k,v+.29,a+dir*.16],.11,.041,edge,7);
        if(main){
          b.tube(u,v-.35,a,.018,.79,.018,wood,5);
          b.tube(u,v-.79,a,.137,.216,.058,honey,7);
          b.ell(u,v-.98,a,.045,.115,.038,'#ba5335');
          for(let j=1;j<4;j++){
            const [a1,a2,a3]=pt(k,j*.053,.148);
            b.ell(a1,a2,a3,.073,.107,.107,j===1?honey:edge);
          }
        }
      }
    }
    for(let k of [-1,1]){
      const origin=ridge(k,1);
      b.branch([x,y+h+.091,z],[origin[0],origin[1]+.09,z],.145,.137,iron,8);
      b.branch([x,y+h+.157,z],[origin[0],origin[1]+.156,z],.04,.048,honey,5);
      if(main){
        for(let i=0;i<8;i++){
          const q=t=>[origin[0]+k*(.06+.396*Math.sin(t*1.45)),origin[1]+.15+.8*t*t,z];
          b.branch(q(i/8),q((i+1)/8),.223-i*.022,.198-i*.022,i%2?edge:iron,8);
        }
        b.ell(origin[0]+k*.107,origin[1]+.245,z+.183,.106,.118,.063,honey);
      }
    }
    b.box(x,y-.228,z,w*1.73,.178,d*1.61,wood);
    b.box(x,y-.315,z,w*1.71,.09,d*1.6,blue);
  }
  // 斗、拱、昂由方材构成。中央三间为门，次间和梢间置棂窗。
  function bracket(x,y,z,side){
    b.box(x,y,z,.61,.28,.67,wood);
    for(let n=0;n<3;n++){
      const face=z+side*n*.38,yy=y+.15+.236*n,w=.81+n*.284;
      b.box(x,yy,face,w,.151,.203,n===1?jade:red);
      b.box(x,yy+.113,face+side*.162,.263,.147,.701,n===1?wood:jade);
      b.box(x,yy+.121,face+side*.513,.159,.095,.033,honey);
      for(let d of [-1,1]){
        b.box(x+w*.394*d,yy+.126,face,.203,.168,.22,n===1?honey:wood);
        b.beam([x+.181*d,yy-.039,face],[x+w*.481*d,yy+.151,face],.112,.143,red);
      }
    }
    b.beam([x,y-.38,z],[x,y+.617,z+side*1.016],.216,.165,wood);
  }
  function auspice(x,y,z,s){
    b.box(x,y,z,.73*s,.088*s,.054,honey);
    for(let d of [-1,1])b.box(x+d*.329*s,y,z,.09*s,.09*s,.086,'#e7c478',[0,0,PI/4]);
    b.box(x,y,z+.018,.22*s,.22*s,.09,honey,[0,0,PI/4]);
    b.box(x,y,z+.079,.119*s,.119*s,.042,'#317269',[0,0,PI/4]);
  }
  const z=-11.153;
  const front=-7.02,sy=1.087;
  b.box(0,.394,z,15.66,1.042,10.65,'#7f7663');
  for(let i=0;i<14;i++)b.box(-7.15+i*1.1,.537,-5.79,1.075,.456,.155,tint(rockInk,ecru,r()*.5));
  for(const [h,w,d] of [[.109,15.97,10.98],[.793,15.77,10.98],[.965,16,11.15]])
    b.box(0,h,z,w,.176,d,tone(ecru,h<.9?.71:.93));
  steps(sy,0,-3.739,4.58);
  for(let d of [-1,1]){
    b.beam([d*2.23,.22,-3.5],[d*2.078,1.058,-5.65],.223,.315,'#c1b394');
    b.tube(2.16*d,.348,-3.807,.145,.504,.145,'#e3cb9a');
    b.ell(2.16*d,.65,-3.807,.164,.143,.164,'#d8bf8c');
  }
  b.box(0,2.86,z,13.93,3.766,6.71,'#89432c');
  const pillars=[-6.8,-5,-3.2,-1.39,1.39,3.2,5,6.8];
  for(const d of [-1,1]){
    const p=d===1?front:2*z-front;
    b.box(0,4.232,p,14.19,.519,.352,red);
    b.box(0,4.072,p+d*.19,13.91,.039,.02,honey);
    b.box(0,4.434,p+d*.19,13.91,.038,.02,honey);
    for(let k=0;k<pillars.length;k++){
      const x=pillars[k];
      b.tube(x,2.693,p,.197,3.42,.16,'#9a3826',12);
      b.tube(x,1.298,p,.298,.44,.24,'#958568',8);
      for(const y of [1.186,1.463,1.604,3.938,4.027])b.tube(x,y,p,y<1.5?.282:.197,.074,y<1.5?.282:.197,honey,8);
      bracket(x,4.457,p,d);
      if(!k)continue;
      const u=(pillars[k-1]+x)/2,span=x-pillars[k-1];
      b.box(u,4.259,p+d*.199,span-.393,.256,.064,jade);
      auspice(u,4.259,p+d*.246,.84);
      if(d===1){
       for(let n=0;n<3;n++){
         b.box(u,4.638+.238*n,p+.118+.375*n,span,.159,.227,n===1?jade:wood);
         if(n===2)b.box(u,4.691+.238*n,p+.242+.375*n,span,.021,.043,honey);
       }
      }
    }
  }
  const doorPlane=z+3.407;
  for(const q of [-5.916,-4.12,-2.291,2.291,4.12,5.916]){
    b.box(q,2.503,doorPlane,1.66,2.938,.143,dark);
    lattice(q,2.73,doorPlane+.123,1.51,1.873,6);
    b.box(q,1.443,doorPlane+.101,1.44,.484,.064,red);
    auspice(q,1.443,doorPlane+.142,.68);
    b.box(q,2.751,doorPlane+.181,.075,1.948,.091,jade);
  }
  for(const d of [-1,1]){
    b.box(d*.632,2.47,doorPlane+.038,1.237,2.783,.179,red);
    b.box(d*.633,2.491,doorPlane+.119,1.06,2.57,.076,'#b64126');
    for(let c=0;c<3;c++)for(let v=0;v<6;v++)
      b.ell(d*(.236+.398*c),1.423+.412*v,doorPlane+.169,.04,.041,.026,honey);
    b.tube(.241*d,2.521,doorPlane+.224,.128,.058,.128,honey,12,[PI/2,0,0]);
    for(let i=0;i<12;i++){
      const p=t=>[.241*d+.123*Math.sin(t*TAU/12),2.417+.123*Math.cos(t*TAU/12),doorPlane+.283];
      b.branch(p(i),p(i+1),.014,.014,'#6a421e',5);
    }
    for(let k=0;k<6;k++){
      const x=d*(2.61+.917*k);
      b.box(x,1.526,-5.933,.116,.919,.125,red);b.box(x,2.004,-5.933,.188,.12,.187,blue);
      b.ell(x,2.094,-5.933,.075,.077,.075,honey);
    }
    b.box(d*4.914,1.851,-5.931,4.696,.104,.151,red);
    b.box(d*4.914,1.359,-5.931,4.696,.135,.137,jade);
    for(let j=0;j<15;j++)b.box(d*(2.718+j*.307),1.578,-5.931,.042,.43,.053,'#855331');
  }
  for(const sign of [-1,1])for(const u of [2.3,5.925]){
    const x=sign*u,y=3.213,zz=front+.647;
    b.tube(x,4.177,zz,.017,1.913,.017,'#4c3123',5);
    l.ell(x,y,zz,.275,.37,.275,night?'#ff9442':'#d95329',null,0,true);
    for(let j=-2;j<=2;j++){
      const rad=.276*Math.sqrt(1-(j*.31)**2);
      b.tube(x,y+.105*j,zz,rad,.013,rad,'#a23521',12);
    }
    for(const n of [-1,1])b.tube(x,y+.335*n,zz,.167,.063,.169,honey,10);
    b.tube(x,y-.495,zz,.066,.242,.026,'#cc4524',7);
    b.ell(x,y-.406,zz,.039,.068,.039,honey);
    fire(x,y,zz,night?1.85:.65);
  }
  b.box(0,4.104,front+.688,3.307,1.057,.186,dark);
  b.box(0,4.104,front+.775,3.216,1,.089,honey);
  plaque(0,4.104,front+.824,'松月禅院',3.124,.927);
  hip(0,z,5.831,8.615,5.995,3.106,true);
  // 过桥入院，西侧以矮墙、门廊、铺地围出一方读偈的小院。
  const gate=-5.74,gz=-.43;
  b.box(-7.261,.054,-4.431,9.004,.195,8.12,'#988e77');
  for(let j=-4;j<7;j++)for(let k=0;k<9;k++){
    const x=-8.064+j*.801,cz=-.79-k*.891;
    b.box(x,.139,cz,.77,.063,.855,tint('#a29278','#d6c4a3',r()*.82));
  }
  for(const d of [-1,1]){
    const x=gate+d*1.28;
    b.tube(x,1.38,gz,.143,2.94,.118,red,10);
    b.tube(x,.275,gz,.22,.513,.215,rockInk,7);
    for(const vy of [.596,2.35]) b.tube(x,vy,gz,.155,.073,.159,honey,9);
    b.beam([x,2.17,gz],[x-.47*d,2.568,gz],.115,.121,wood);
    const u=x+d*1.011;
    b.box(u,.844,gz-.146,1.995,1.74,.23,'#ebd5ac');
    for(const h of [.195,1.719])b.box(u,h,gz-.146,2.103,.158,.41,h===.195?rockInk:iron);
    b.box(u,1.837,gz-.146,2.171,.132,.612,tile);
    for(let k=0;k<16;k++)b.branch([u-1.013+k*.134,1.902,gz-.457],[u-1.013+k*.134,1.902,gz+.147],.041,.044,edge,5);
    const lx=gate+d*1.629;
    b.tube(lx,2.255,gz+.362,.012,.793,.013,dark,5);
    l.ell(lx,2.161,gz+.364,.155,.217,.155,night?'#ffcc6b':'#d75833',null,0,true);
    for(const vy of [1.939,2.382])b.tube(lx,vy,gz+.362,.109,.044,.12,honey,8);
    b.tube(lx,1.847,gz+.36,.035,.177,.031,red,7);
    fire(lx,2.155,gz+.421,night?1.168:.37);
  }
  b.box(gate,2.692,gz,3.673,.267,.396,red);
  b.box(gate,2.546,gz,3.749,.076,.409,jade);
  hip(gate,gz,3.072,2.134,.921,.689,false);
  plaque(gate,2.558,gz+.25,'西院读偈',1.644,.51);
  b.box(-10.68,.845,-.57,3.15,1.74,.23,'#ebd5ac');
  for(const h of [.195,1.719])b.box(-10.68,h,-.57,3.21,.158,.41,h===.195?rockInk:iron);
  b.box(-10.68,1.837,-.57,3.26,.132,.612,tile);
  for(let k=0;k<24;k++)b.branch([-12.23+k*.134,1.902,-.881],[-12.23+k*.134,1.902,-.277],.041,.044,edge,5);
  // 院门两旁嵌花窗，给行人一个向院内转身的视觉提示。
  for(const side of [-1,1]){
    const x=gate+side*2.291;
    b.tube(x,.963,-.416,.488,.067,.487,iron,20,[PI/2,0,0]);
    b.tube(x,.963,-.374,.431,.053,.43,jade,20,[PI/2,0,0]);
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      const at=(du,dv)=>[x+du*Math.sin(a)+dv*Math.cos(a),.963+du*Math.cos(a)-dv*Math.sin(a),-.336];
      b.branch(at(.04,0),at(.261,.108),.024,.021,honey,5);
      b.branch(at(.04,0),at(.261,-.108),.024,.021,honey,5);
      for(let d of [-1,1]) b.branch(at(.261,d*.108),at(.412,0),.021,.014,honey,5);
    }
  }
  for(let i=0;i<6;i++){
    const x=-8.05+i*.923,cz=-.165+r()*.403;
    if(Math.abs(x-gate)>1.13)rock(x,.018,cz,.298+r()*.189);
  }
  // 钟亭在庭院东侧，出檐、小钟、控木和照壁前的石灯形成景深。
  const bx=6.013,bz=-3.01;
  b.box(bx,.157,bz,4.28,.416,3.17,'#908577');b.box(bx,.411,bz,4.441,.122,3.26,'#d7c697');
  for(const u of [-1,1])for(const d of [-1,1]){
    const x=bx+u*1.577,p=bz+d*1.03;
    b.tube(x,1.738,p,.127,2.733,.103,red,8);
    b.tube(x,.601,p,.199,.255,.182,ecru,7);
    b.box(x,2.941,p,.47,.169,.59,wood);b.box(x,3.129,p,.784,.216,.839,jade);
  }
  b.box(bx,2.78,bz,3.868,.266,.304,red);b.tube(bx,2.545,bz,.087,.62,.076,honey,7);
  const patina='#576350';
  b.tube(bx,1.75,bz,.598,1.249,.429,patina,20);
  b.tube(bx,2.385,bz,.431,.191,.164,patina,20);
  for(const [cy,rad] of [[1.138,.672],[1.306,.594],[2.019,.489],[2.289,.469]])b.tube(bx,cy,bz,rad,.054,rad,'#b78740',20);
  for(let j=0;j<12;j++)b.ell(bx+.489*Math.cos(j*TAU/12),2.093,bz+.484*Math.sin(j*TAU/12),.044,.044,.044,honey);
  b.tube(bx+.975,1.369,bz+.612,.094,1.26,.087,wood,9,[0,.23,PI/2]);
  for(const x of [.64,1.34])b.branch([bx+x,1.369,bz+.612],[bx+x,2.828,bz+.287],.015,.015,'#a28654');
  hip(bx,bz,3.519,2.673,2.088,1.379,false);
  // 远处五级塔。轻量档保留轮廓，去掉壁龛之外的檐下饰件。
  const tx=-9.92,tz=-17.941;
  b.tube(tx,.608,tz,3.147,1.251,2.78,'#8d8372',8);
  for(let j=0;j<5;j++){
    const radius=2.516-j*.192,y=1.028+j*2.507;
    b.tube(tx,y+1.161,tz,radius*.83,2.386,radius*.73,'#b68550',8);
    b.tube(tx,y+1.873,tz,radius,.253,radius*.97,red,8);
    b.tube(tx,y+2.182,tz,radius*1.179,.724,radius*.69,iron,8);
    for(let q=0;q<8;q++){
      const a=TAU*(q+.5)/8,az=u=>tx+Math.sin(a)*u,bz=u=>tz+Math.cos(a)*u;
      l.box(az(radius*.727),y+1.104,bz(radius*.727),.38,.804,.078,glow,[0,a,0]);
      b.box(az(radius*.723),y+1.104,bz(radius*.723),.504,.955,.071,wood,[0,a,0]);
      const angle=TAU*q/8;
      const at=(radiusFactor,level)=>[tx+Math.sin(angle)*radius*radiusFactor,y+level,tz+Math.cos(angle)*radius*radiusFactor];
      b.branch(at(.69,2.543),at(1.166,1.911),.082,.069,edge,5);
      b.branch(at(1.166,1.911),at(1.28,2.015),.069,.031,edge,5);
      if(!eco)b.tube(az(radius*.88),y+1.756,bz(radius*.88),.035,.262,.046,honey,6);
    }
  }
  b.tube(tx,14.706,tz,.159,3.006,.017,honey,8);
  for(let j=0;j<5;j++)b.tube(tx,13.567+.303*j,tz,.513-j*.073,.191,.408-j*.056,iron,8);
  b.ell(tx,16.302,tz,.128,.198,.128,honey);

  const foot=G;
  for(let j=0;j<17;j++){
    const x=-8.618+j*.992;
    for(const z of [-1.22,-.54]){
      if(Math.abs(x)<1.88||foot(x,z)<-.05)continue;
      b.box(x,foot(x,z)+.015,z,.944,.084,.602,tint('#9d9a86','#cabfa4',r()*.64),[0,r()*.022,.009]);
    }
  }
  // 水中睡莲开口保留桥身倒影，浮叶和花瓣各自具有体积。
  for(let j=0;j<(eco?32:80);j++){
    const x=(r()>.5?1:-1)*(2.37+r()*8),zz=4.4+r()*3.03-1.524;
    const radius=.102+r()*.244,angle=TAU*r();
    if(G(x,zz)>-.704)continue;
    for(let n=0;n<9;n++){
      const pt=k=>[x+Math.sin(angle+k*.632)*radius,-.437+r()*.032,zz+Math.cos(angle+k*.632)*radius];
      b.tri([x,-.446,zz],pt(n),pt(n+1),tint('#4d905c','#a5b65b',r()*.474));
    }
    if(j%4===0){
      b.ell(x,-.381,zz,.103,.081,.094,'#f2c775');
      for(let q=0;q<7;q++){
        const a=q*TAU/7;
        b.ell(x+.082*Math.cos(a),-.359,zz+.082*Math.sin(a),.112,.079,.071,q%2?'#f5b7ac':'#fbe2d8',[0,-a,.41]);
      }
    }
  }
  for(let d of [-1,1])for(let i=0;i<23;i++){
    const x=d*(2.46+r()*7.36),zz=-.011+r()*1.813,y=foot(x,zz);
    if(y<-.27)continue;
    if(i%4===0)rock(x,y-.11,zz,r()*.4+.2);
    for(let q=0;q<5;q++)b.ell(x+.15*r(),y-.04+r()*.09,zz+.176*r(),.31,.17,.21,tint('#275746','#9baf55',r()),[.18,r()*PI,.11]);
  }
}
