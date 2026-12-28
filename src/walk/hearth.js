// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,tone,makeSign,clearGroup} from './geometry.js';
import {Joinery,wood,cedar,shade,honey,oak,deep,fern,ink,gold,paper,clay,group,own,sheet,luminous,
  finish,glowAt,softShadow,cushion,plant,lantern,logStack} from './craft.js';
import {keepsakeList} from './delight.js';

const hues=['#a54435','#21655f','#b37636','#507985','#e9bd7c','#813a38','#5c774d','#533344'];
const stones=['#735851','#a4775a','#856455','#956958','#775952','#9e7453'];

// 低矮的炭床、分层的火焰和少量飘起的火星。室内材质同时接收随火光变化的暖色反射。
function fire(park,h,b,lit){
  for(let j=0;j<6;j++){
    const forward=j/6;
    const sx=j%2?-.7:-.52,sy=.35+.11*Math.sin(j*1.8);
    b.branch([sx,sy,-2.967+forward*.37],[.7,.38+.11*Math.cos(j*1.45),-2.776-.43*(forward-.45)],.102,.085,shade,8);
  }
  for(let i=0;i<34;i++){
    const x=b.rand()*1.36-.68,z=-3.18+b.rand()*.42;
    lit.ell(x,.31+b.rand()*.155,z,.083,.058,.09,b.rand()<.52?'#d84315':'#ee8c24');
  }
  const fireBoost={value:0};
  const nightDim=h.night?(h.snow?.80:.86):h.evening?.94:1;
  for(let j=0;j<3;j++){
    const mat=new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,
      uniforms:{time:park.time,phase:{value:j*13.7},boost:fireBoost,dim:{value:nightDim}},
      vertexShader:`varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 t;
        uniform float time,phase,boost,dim;
        float random2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){
          vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
          return mix(mix(random2(a),random2(a+vec2(1,0)),u.x),
            mix(random2(a+vec2(0,1)),random2(a+vec2(1,1)),u.x),u.y);
        }
        void main(){
          float time2=time*(1.77+.45*boost)+phase;
          float y=t.y,x=t.x-.5;
          x+=y*(.054*sin(y*9.-time2*3.)+.059*cos(y*5.-time2*2.+x*9.));
          vec2 p=vec2(6.*x+phase,1.96*y-time2);
          float m=n(p)+.50*n(p*2.23)+.20*n(p*4.01);
          float f=.68+.12*boost+.49*(m-.73)-pow(abs(x)*2.,2.)*.79-y*(1.16-.18*boost);
          float a=smoothstep(-.045,.093,f)*smoothstep(0.,.126,y);
          vec3 c=mix(vec3(.96,.08,.012),vec3(.98,.36,.024),smoothstep(0.,.24,f));
          c=mix(c,vec3(.98,.78,.26),smoothstep(.22,.48,f));
          c+=vec3(.07,.05,.03)*smoothstep(.50,.78,f)*(1.+.22*boost);
          gl_FragColor=vec4(c*dim,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const flame=sheet(h.inside,mat,0,.953-j*.092,-2.987+j*.177,1.65-j*.149,1.53-j*.183,[0,j===1?-.28:.13,0]);
    flame.renderOrder=3+j;
  }
  const auraBase=h.night?(h.snow?.21:.25):h.evening?.29:.33;
  const aura=glowAt(h,h.inside,0,.78,-2.62,2.75,2.18,'#e5601e',auraBase);
  aura.renderOrder=6;
  const geo=new T.BufferGeometry(),points=[];
  for(let i=0;i<31;i++)points.push((b.rand()-.5)*1.22,b.rand(),b.rand());
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const sparks=own(new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:park.time,sparkAlpha:{value:h.night?.70:.90}},
    vertexShader:`uniform float time;varying float a;void main(){
      float t=fract(time*(.53+position.z)+position.y);
      vec3 p=vec3(position.x+.09*t*sin(7.*t+position.z*13.),.39+t*1.2,-2.73+position.z*.24);
      vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;
      a=(1.-t)*(.7+.3*sin(t*18.));gl_PointSize=min(4.,11./max(.1,-view.z));}`,
    fragmentShader:`uniform float sparkAlpha;varying float a;void main(){gl_FragColor=vec4(1.,.49,.09,sparkAlpha*a*(1.-smoothstep(.16,.5,length(gl_PointCoord-.5))));}`
  })));
  sparks.frustumCulled=false;sparks.renderOrder=7;h.inside.add(sparks);
  park.animate((t,dt)=>{
    const target=park.elapsed<park.fireBoostUntil?1:0;
    fireBoost.value+=(target-fireBoost.value)*Math.min(1,dt*3.2);
    aura.material.opacity=(auraBase+.018*Math.cos(5*t)+.024*Math.cos(9*t))*(1+.20*fireBoost.value);
  });
}

function clockFace(park,h,b){
  const y=2.86,z=-2.937,r=.48;
  for(const [rad,d,c] of [[r+.065,.202,shade],[r+.022,.216,gold],[r,.236,deep],[r-.056,.245,'#ffe6ac']]){
    b.tube(0,y,z,rad,d,rad,c,32,[Math.PI/2,0,0]);
  }
  for(let j=0;j<60;j++){
    const a=TAU*j/60;
    b.box(Math.sin(a)*.376,y+Math.cos(a)*.376,z+.131,j%5===0?.033:.009,j%5===0?.082:.025,.014,deep,[0,0,-a]);
  }
  const hands=[];
  for(const length of [.232,.34]){
    const pivot=group(h.inside,0,y,z+.15+length*.055);
    const rod=new Joinery();
    rod.box(0,length*.45,0,length>.28?.025:.038,length*1.13,.017,deep);
    rod.mesh(pivot,h.inner,false,false);hands.push(pivot);
  }
  b.ell(0,y,z+.195,.045,.045,.034,clay);
  let last=-1,lastCheck=-99;
  park.animate(()=>{
    if(!h.inside.visible)return;
    if(park.elapsed-lastCheck<5)return;
    lastCheck=park.elapsed;
    const now=new Date(),m=now.getMinutes()+60*now.getHours();
    if(m===last)return;
    hands[0].rotation.z=-m*TAU/720;hands[1].rotation.z=-m*TAU/60;last=m;
  });
}

function stackBooks(b,x,y,z,count,scale=1){
  for(let i=0;i<count;i++){
    const a=(b.rand()-.5)*.56,r=[0,a,0],c=hues[Math.floor(b.rand()*hues.length)];
    const h=.082*scale,cy=y+(i+.5)*h;
    b.box(x,cy,z,.542*scale,.064*scale,.36*scale,paper,r);
    for(let s of [-1,1])b.box(x,cy+.037*s*scale,z,.56*scale,.012*scale,.387*scale,c,r);
    b.box(x+Math.sin(a)*.184*scale,cy,z+.182*Math.cos(a)*scale,.56*scale,.081*scale,.028*scale,c,r);
    for(const side of [-1,1]){
      const gap=side*.197*scale;
      b.box(x+gap*Math.cos(a)+.202*scale*Math.sin(a),cy,z-gap*Math.sin(a)+.202*scale*Math.cos(a),.014*scale,.068*scale,.008*scale,gold,r);
    }
  }
}

function mantelshelf(park,h,b,lit){
  const rand=b.rand;
  b.slate(0,1.056,-3.565,2.634,2.11,.749,'#4c382f');
  b.slate(0,2.99,-3.574,1.95,1.98,.695,'#4a413a');
  b.slate(0,4.805,-3.618,1.57,1.97,.58,'#4a3d31');
  for(let row=0;row<18;row++){
    const half=row<7?1.32:row<12?.985:.778;
    const n=row<7?5+(row%2):3+(row%2);
    const depth=row<7?-3.193:row<12?-3.218:-3.35;
    for(let j=0;j<n;j++){
      const size=half*2/n;
      const x=-half+(j+.5)*size;
      b.slate(x,.167+row*.31,depth,size-.018,.286,.133+.059*rand(),stones[Math.floor(rand()*stones.length)]);
    }
  }
  b.slate(0,.67,-3.039,1.65,1.12,.201,'#1e1512');
  const r=.825;
  for(let i=0;i<14;i++){
    const a=i*Math.PI/14,aa=(i+1)*Math.PI/14;
    b.tri([0,1.033,-2.94],[Math.cos(a)*r,1.033+Math.sin(a)*r*.75,-2.94],[Math.cos(aa)*r,1.033+Math.sin(aa)*r*.75,-2.94],'#201612');
  }
  for(let k=0;k<11;k++){
    const a=(k+.5)*Math.PI/11;
    b.slate(Math.cos(a)*.968,1.043+Math.sin(a)*.79,-3.015,.27,k===5?.38:.32,.427,
      k===5?'#c69665':stones[(k*7)%6],[0,0,a-Math.PI*.5]);
  }
  for(const side of [-1,1])for(let j=0;j<3;j++)b.slate(side*.968,.358+j*.299,-2.988,.318,.29,.423,stones[j+1]);
  b.slate(0,.104,-2.924,2.949,.208,1.29,'#56403b');
  for(let j=0;j<5;j++)b.slate((j-2)*.565,.215,-2.92,.555,.095,1.27,stones[(j*3)%5]);
  b.box(0,2.067,-3.026,3.06,.226,.809,cedar);
  b.box(0,2.193,-3.02,3.18,.073,.89,honey);
  b.box(0,1.94,-2.87,2.78,.055,.442,wood);
  for(const side of [-1,1])b.beam([side*1.209,1.55,-3.03],[side*1.209,1.97,-2.72],.133,.138,wood);
  plant(b,1.106,2.235,-2.901,.177,false,.99);
  for(let i=0;i<3;i++){
    const x=-1.288+i*.173,y=2.24,z=-2.888-.08*(i%2),cHeight=.225+i%2*.183;
    b.tube(x,y+cHeight/2,z,.074,cHeight,.073,paper,10);
    lit.ell(x,y+cHeight+.078,z,.033,.101,.036,'#ffdc7e');
    glowAt(h,h.inside,x,y+cHeight+.06,z,.42,.48,'#ffb866',h.night?.28:.38);
  }
  const lanternY=1.38;
  b.tube(-1.62,.598,-2.62,.062,1.185,.058,ink);
  b.tube(-1.62,.088,-2.62,.279,.117,.208,ink);
  lantern(b,lit,-1.62,lanternY,-2.62,.84);
  glowAt(h,h.inside,-1.62,lanternY,-2.51,1.08,1.16,'#ffaa4c',h.night?.32:.40);
  logStack(b,1.836,0,-2.735,4,3);
  b.beam([-.757,.359,-2.431],[.757,.359,-2.431],.042,.049,ink);
  for(let i=-4;i<=4;i++){
    const y=.437+.094*Math.abs(i)/4;
    b.tube(i*.176,y-.126,-2.437,.023,.282,.019,ink,7);
    b.ell(i*.176,y+.016,-2.437,.031,.036,.031,i%2===0?gold:ink);
  }
  fire(park,h,b,lit);clockFace(park,h,b);
  h.hit('fire','在壁炉边坐下',0,1.08,-2.834,1.1);
  h.hit('stoke','给壁炉添一根柴',1.836,.48,-2.735,.74);
  h.block(0,-3.05,1.73,1.07);h.block(1.86,-2.76,.6,.59);
}

function wovenRug(park,h){
  const canvas=document.createElement('canvas');canvas.width=896;canvas.height=576;
  const ctx=canvas.getContext('2d');
  const pool=h.library?['#1c4f55','#c37544','#153437','#9c4634']:['#983d31','#e29659','#224e49','#b85537'];
  const ivory='#f2cb8b';
  const poly=(points,c)=>{
    ctx.fillStyle=c;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();
  };
  const diamond=(x,y,a,b,c)=>poly([[x-a,y],[x,y-b],[x+a,y],[x,y+b]],c);
  const frame=(i,c)=>{ctx.fillStyle=c;ctx.fillRect(i,i,896-i*2,576-i*2);};
  function rosette(x,y,r,n,angle,color,inner){
    const pts=[];
    for(let j=0;j<n*2;j++){
      const a=j*Math.PI/n+angle;
      const size=r*(j%2?.534:1);
      pts.push([x+size*Math.sin(a),y+size*Math.cos(a)]);
    }
    poly(pts,color);diamond(x,y,r*.324,r*.324,inner);
  }
  frame(0,pool[2]);frame(6,ivory);frame(11,pool[0]);frame(18,pool[2]);
  frame(53,ivory);frame(57,pool[3]);frame(65,ivory);frame(68,pool[0]);
  for(let i=0;i<23;i++)for(const y of [35,541])
    rosette(42+i*36.9,y,i%2?13:16,i%2?4:6,0,i%2?ivory:pool[1],pool[3]);
  for(let i=1;i<14;i++)for(const x of [35,861])
    rosette(x,36+i*36,14,i%2?4:6,0,i%2?ivory:pool[1],pool[3]);
  for(let j=0;j<7;j++)for(let i=0;i<12;i++){
    const x=110+i*60+(j%2)*29,y=107+j*60;
    diamond(x,y,8,13,pool[1]);diamond(x,y,4,7,pool[3]);
  }
  for(const x of [205,691]){
    diamond(x,288,118,173,pool[2]);diamond(x,288,108,161,ivory);
    diamond(x,288,98,148,pool[3]);rosette(x,288,91,8,0,pool[2],pool[1]);
    rosette(x,288,54,8,.396,ivory,pool[0]);
  }
  for(const sign of [-1,1])for(const side of [-1,1]){
    rosette(448+sign*125,288+side*139,43,8,0,pool[1],pool[2]);
    rosette(448+sign*315,288+side*152,41,6,0,ivory,pool[0]);
  }
  diamond(448,288,161,215,ivory);diamond(448,288,157,205,pool[2]);
  rosette(448,288,143,12,0,pool[1],pool[0]);rosette(448,288,104,10,0,pool[0],ivory);
  rosette(448,288,63,6,0,ivory,pool[2]);
  for(let y=0;y<576;y+=3){ctx.fillStyle='#260c0814';ctx.fillRect(0,y,896,1);}
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=finish(park,h,true);mat.map=map;
  const rug=sheet(h.inside,mat,0,.024,.116,5.84,3.758,[-Math.PI/2,0,0]);
  rug.geometry.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(1),3));
  rug.geometry.setAttribute('sway',new T.Float32BufferAttribute(Array(4).fill(4),1));
  const sides=new Joinery(15);
  for(const sign of [-1,1])for(let j=0;j<83;j++)
    sides.fabric(sign*2.963,.015,-1.73+j*.045,.15+sides.rand()*.077,.017,.022,paper,[0,sides.rand()*.17,0]);
  sides.mesh(h.inside,h.inner,false);
}

function chair(h,x,z,a,wide,c,accent){
  const base=group(h.inside,x,0,z,a),b=new Joinery(410),d=1.08;
  const arms=wide*.5-.108;
  for(const ex of [-1,1])for(const ez of [-1,1]){
    const sx=ex*(arms-.1),sz=ez*.393;
    b.branch([sx*1.05,.018,sz*1.12],[sx,.35,sz],.061,.078,cedar,7);
  }
  cushion(b,0,.304,0,wide-.102,.208,d,.079,cedar);
  cushion(b,0,.886,-.406,wide-.068,1.086,.273,.119,c,[.165,0,0]);
  cushion(b,0,.541,.041,wide-.353,.31,.919,.118,tone(c,1.37));
  for(const sign of [-1,1]){
    cushion(b,sign*arms,.672,.041,.235,.679,1.13,.11,c);
    b.box(sign*arms,.514,.608,.141,.337,.068,oak);
  }
  const count=wide>1.5?2:1;
  for(let i=0;i<count;i++){
    const dx=wide>1.5?(i-.5)*.74:0;
    cushion(b,dx,1.119,-.197,(wide-.372)/count-.023,.675,.232,.112,tone(c,1.23),[.205,0,0]);
    for(const side of [-1,1])b.ell(dx+side*.118,1.15,-.073,.021,.021,.016,c);
  }
  const px=-arms+.337;
  cushion(b,px,.979,.072,.551,.532,.257,.109,accent,[.32,.156,.27]);
  for(let k=0;k<7;k++){
    const dx=(k-3)*.047;
    b.fabric(px+dx,.975+dx*.24,.203,.018,.26-Math.abs(dx)*1.5,.021,paper,[.301,.21,.28]);
  }
  if(count===2){
    cushion(b,arms-.392,.953,.136,.57,.482,.211,.105,paper,[.14,-.38,-.28]);
    b.fabric(arms-.036,1.028,.256,.306,.062,.642,clay);
    b.fabric(arms+.124,.707,.256,.067,.681,.642,clay);
    for(let i=0;i<13;i++){
      b.fabric(arms+.124,.361,-.038+i*.049,.073,.115+b.rand()*.047,.03,paper);
      b.fabric(arms+.16,.544,-.038+i*.049,.021,.067,.028,gold);
    }
  }
  softShadow(base,0,.032,0,wide*1.27,1.48,.58);
  b.mesh(base,h.inner,false,true);
}
function curtains(h,x,z,yaw,width){
  const base=group(h.inside,x,0,z,yaw),b=new Joinery(841);
  b.beam([-width*.5-.412,3.141,0],[width*.5+.412,3.141,0],.071,.067,cedar);
  for(const s of [-1,1]){
    const edge=s*width*.5;
    b.ell(edge+.41*s,3.141,0,.098,.083,.081,gold);
    for(let i=0;i<5;i++){
      const off=(i-2)*.096;
      const dx=edge+off*s;
      const c=tone(h.library?deep:'#bc5b3e',i%2?.76:1.2);
      b.ell(dx-.071*s,3.112,.018,.049,.072,.044,gold);
      b.fabric(dx+.018*s,2.266,i%2?.018:.102,.172,1.665,.119,c,[0,0,s*(.178-i*.032)]);
      b.fabric(dx+.06*s,1.056,i%2?.018:.112,.158,.842,.114,c,[0,0,-s*.112]);
    }
    b.fabric(edge+.102*s,1.476,.24,.523,.095,.086,gold);
    b.fabric(edge-.101*s,1.322,.209,.072,.258,.086,gold);
  }
  b.mesh(base,h.inner,false);
  return base;
}
function books(h,x,z,width,yaw,label,action){
  const base=group(h.inside,x,0,z,yaw),b=new Joinery(231+x*237);
  const half=width/2;
  b.box(0,1.491,-.225,width,2.98,.141,shade);
  for(const side of [-1,1])b.box(side*(half-.049),1.516,0,.103,3.031,.596,wood);
  for(let i=0;i<2;i++){
    const offset=(i-.5)*(half-.128);
    b.box(offset,.412,.034,half-.13,.737,.465,cedar);
    b.box(offset,.403,.284,half-.182,.638,.092,oak);
    b.box(offset,.403,.334,half-.318,.503,.03,wood);
    b.ell(offset+(i?-.25:.25),.422,.376,.052,.046,.048,gold);
  }
  const libMonthBands=[
    {badge:'#5e9471',sp:['#3d6f5c','#527f63','#2e5c52','#738e66']},
    {badge:'#498699',sp:['#2c5d6f','#3e7382','#214d5c','#57828d']},
    {badge:'#c78642',sp:['#a66332','#bd7e3e','#8c4b2d','#c9944d']},
    {badge:'#9e5158',sp:['#7d393d','#5d394a','#964a42','#6e4a52']}
  ];
  for(let j=0;j<=4;j++){
    const y=.81+.537*j;
    b.box(0,y,0,width,.077,.65,oak);
    b.box(0,y+.019,.325,width,.026,.037,honey);
    if(j===4)continue;
    let u=-half+.136;
    if(h.library){
      // 图书馆书架按周/月分段：每层前沿嵌色带标示月段，书群间设铜顶周标分隔牌。
      const band=libMonthBands[j];
      b.box(-half+.19,y+.019,.342,.20,.028,.018,band.badge);
      b.box(-half+.31,y+.019,.343,.018,.030,.020,gold);
      let weekIdx=0, inWeek=0;
      const weekTarget=width>2?4:3;
      while(u<half-.286){
        const thick=.068+b.rand()*.092,height=.268+.152*b.rand();
        const spine=band.sp[(weekIdx+inWeek)%band.sp.length];
        const d=.276+b.rand()*.048;
        const tilt=u>half-.46?-.14:0;
        const rot=[0,0,tilt];
        const dx=u+thick/2;
        b.box(dx,y+.043+height*.5,d-.179,thick-.009,height,.352,spine,rot);
        b.box(dx,y+.042+height,d-.16,thick*.8,.006,.304,paper,rot);
        b.box(dx-tilt*(height*.5-.04),y+height-.017,d,thick*.721,.016,.009,gold,rot);
        if(inWeek===0||b.rand()<.65)b.box(dx+tilt*.09,y+.092,d,.78*thick,.017,.009,inWeek===0?band.badge:gold,rot);
        u+=thick+(tilt?.055:0);
        inWeek++;
        if(inWeek>=weekTarget && u<half-.46){
          // 周分隔牌与前缘周刻度
          b.box(u+.014,y+.215,.145,.020,.34,.345,paper);
          b.box(u+.014,y+.395,.25,.024,.024,.15,gold);
          b.box(u+.014,y+.019,.342,.042,.024,.016,tone(band.badge,weekIdx%2?1.15:.85));
          u+=.038;
          weekIdx++;
          inWeek=0;
        }
      }
      continue;
    }
    if(j===0||j===3){
      stackBooks(b,u+.289,y+.054,.079,4,.94);
      u+=.643;
    }
    while(u<half-.286){
      const thick=.068+b.rand()*.108,height=.259+.173*b.rand();
      const spine=hues[Math.floor(b.rand()*hues.length)],d=.276+b.rand()*.054;
      const tilt=u>half-.488?-.167:0;
      const rot=[0,0,tilt];
      const dx=u+thick/2;
      b.box(dx,y+.043+height*.5,d-.179,thick-.009,height,.352,spine,rot);
      b.box(dx,y+.042+height,d-.16,thick*.8,.006,.304,paper,rot);
      b.box(dx-tilt*(height*.5-.04),y+height-.017,d,thick*.721,.016,.009,gold,rot);
      if(b.rand()<.72)b.box(dx+tilt*.09,y+.092,d,.78*thick,.017,.009,gold,rot);
      u+=thick+(tilt?.062:0);
    }
  }
  b.box(0,3.014,0,width+.102,.137,.705,cedar);
  b.box(0,3.058,0,width+.187,.065,.745,honey);
  plant(b,.298*width,3.103,0,.136,false,.65);
  stackBooks(b,-.223*width,3.113,0,2,.83);
  if(label){
    b.box(0,1.882,.363,1.475,.432,.084,shade);
    makeSign(base,[label],[0,1.884,.417],0,1.424,false);
  }
  b.mesh(base,h.inner,false);
  if(action)h.hit(action,label||'查看成长收藏',x,1.65,z+.335,1.31);
  if(Math.abs(yaw)>1)h.block(x,z,.538,width/2+.147);
  else h.block(x,z,width/2+.19,.559);
}

function teaTable(park,h){
  // 桌沿压到坐姿膝上，打开的本子朝向门口。
  const table=group(h.inside,.202,0,.079),b=new Joinery(825),lit=new Batch();
  const z=.39;
  for(const side of [-1,1]){
    for(const depth of [-1,1])b.box(side*.909,.282,z+depth*.372,.137,.52,.132,cedar);
    b.box(side*.909,.13,z,.126,.105,.858,wood);
    b.box(side*.909,.375,z,.151,.172,.933,wood);
  }
  b.box(0,.191,z,1.774,.089,.135,cedar);
  b.box(0,.482,z,2.12,.1,1,shade);
  for(let i=0;i<5;i++)b.box(0,.561,z+(i-2)*.22,2.256,.104,.216,tone(wood,.9+.21*b.rand()));
  b.box(0,.526,z+.55,2.204,.054,.042,honey);
  softShadow(table,0,.035,z,2.828,1.6,.57);
  stackBooks(b,.343,.618,.047,2,.829);
  softShadow(table,.343,.617,.047,.697,.494,.41);
  const book=group(table,-.308,.624,.499,-.139),notebook=new Joinery();
  for(const s of [-1,1]){
    notebook.box(s*.186,.025,0,.378,.036,.482,deep);
    notebook.box(s*.184,.075,0,.351,.071,.446,paper,[0,0,s*.073]);
    notebook.box(s*.185,.112,0,.354,.009,.45,'#fff6d7',[0,0,s*.073]);
    for(let j=0;j<7;j++){
      notebook.box(s*.182,.119,-.143+j*.041,.217+.037*b.rand(),.006,.005,'#9b674f',[0,0,s*.073]);
    }
  }
  notebook.box(-.145,.131,.103,.041,.008,.392,clay,[0,0,-.066]);
  notebook.box(.158,.14,-.022,.016,.017,.358,ink,[0,-.48,0]);
  notebook.box(.235,.141,-.166,.019,.02,.05,gold,[0,-.48,0]);
  notebook.mesh(book,h.inner,false);
  softShadow(book,0,.001,0,.93,.638,.49);
  // 有茶汤、杯把和升起的热气。
  const cx=.571,cz=.644;
  softShadow(table,cx,.618,cz,.497,.455,.57);
  b.tube(cx,.641,cz,.149,.035,.205,'#96aca0',16);
  b.tube(cx,.761,cz,.084,.224,.114,'#f0dbac',16);
  b.tube(cx,.864,cz,.117,.026,.117,deep,16);
  b.tube(cx,.875,cz,.102,.009,.102,'#703c1c',16);
  let last=null;
  for(let i=0;i<=10;i++){
    const a=Math.PI*i/10,pt=[cx+.098+.094*Math.sin(a),.763+.071*Math.cos(a),cz];
    if(last)b.branch(pt,last,.018,.018,paper);
    last=pt;
  }
  if(!park.soft){
    const wisps=[];
    for(let j=0;j<5;j++)wisps.push(glowAt(h,table,0,0,0,.155,.348,'#fff7dd',.15));
    park.animate(t=>{
      if(!h.inside.visible)return;
      const hot=park.elapsed<park.teaSteamUntil?1.95:1;
      const rate=.51+.18*(hot-1),rise=.46+.20*(hot-1),op=.19*hot,czOff=cz+.048*Math.cos(t*.7);
      for(let j=0;j<5;j++){
        const f=(j*.21+t*rate)%1;
        const wisp=wisps[j];
        wisp.position.set(cx+.055*Math.sin(f*9.+t*.65),.919+rise*f,czOff);
        wisp.material.opacity=op*Math.sin(f*Math.PI);
      }
    });
  }
  lantern(b,lit,.797,.86,.123,.61,deep);
  glowAt(h,table,.797,.87,.177,.85,1.06,'#ffb757',.415);
  b.mesh(table,h.inner,false);luminous(lit,table);
  h.block(.202,z+.079,1.291,.723);
  h.hit('tea','抿一口热茶',.202+cx,.82,.079+cz,.42);
  h.hit(h.library?'shelf':'calendar',h.library?'打开书架':'翻开种树日历',.202,.712,.59,.774);
}

function hangingLights(park,h,b,lit){
  for(const side of [-1,1]){
    const x=side*2.643,z=side===1?.93:-1.23;
    b.tube(x,3.327,z,.019,1.32,.019,ink);
    b.tube(x,2.776,z,.369,.32,.122,deep,12);
    b.tube(x,2.613,z,.391,.037,.385,gold,12);
    lit.tube(x,2.596,z,.373,.033,.371,'#ffce7b',12);
    lit.ell(x,2.552,z,.129,.147,.129,'#ffedb0',null,0,true);
    b.tube(x,2.98,z,.089,.114,.071,gold);
    glowAt(h,h.inside,x,2.491,z,1.52,1.26,'#ffb560',h.night?.36:.24);
  }
  if(!park.soft){
    // 细微尘光只在室内靠近窗户时显现（按四档画质缩放）。
    const pts=[];
    const dustCount=park.quality===1?32:park.quality>=3?150:park.quality===2?128:104;
    for(let j=0;j<dustCount;j++)pts.push(b.rand()*8-4,b.rand()*2.7+.45,b.rand()*6-3);
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    const dust=own(new T.Points(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:park.time},
      vertexShader:`uniform float time;varying float alpha;void main(){
        vec3 p=position+vec3(.21*sin(time*.34+position.y),.13*cos(time*.57+position.x),.09*sin(.4*time));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(8./max(.2,-v.z),1.,3.);
        alpha=(.24+.24*sin(time*.67+position.z*23.))*smoothstep(.3,1.53,-v.z);
      }`,
      fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(1.,.82,.55,alpha*(1.-smoothstep(.2,.5,length(gl_PointCoord-.5))));}`
    })));
    dust.userData.noOcclude=true;
    h.inside.add(dust);
  }
}
// 炉前橘猫窝与兼容兜底：当 v1.31 唯一伙伴系统（park.companion）接管后，只保留炉边猫窝与碰撞体，
// 绝不渲染第二只静态橘猫，也不留静态点击区，严格保障「开启=1只、关闭/安静=0只」。
function catByFire(park,h){
  const cx=-1.487,cz=-1.046;
  const pad=group(h.inside,cx,.041,cz,.53),bed=new Joinery(180);
  pad.scale.setScalar(.934);
  softShadow(pad,0,-.01,0,1.56,1.28,.523);
  bed.ell(0,.092,0,.682,.128,.533,deep,null,0,true);
  bed.ell(0,.124,0,.626,.117,.479,fern,null,0,true);
  bed.mesh(pad,h.inner,false);
  h.catBed={x:cx,y:.24,z:cz,yaw:.53,pad};
  h.block(cx,cz,.519);
  if(park.companion)return;
  const staticCat=group(pad,0,0,0);
  staticCat.name='StaticHearthCat';
  const coat='#d97831',cream='#ffe4b9',stripe='#894128',eye='#392525';
  const body=group(staticCat,.032,.351,-.047),b=new Joinery(152);
  b.ell(-.064,.02,-.023,.457,.259,.317,coat,[0,.17,0],0,true);
  b.ell(-.223,.026,.078,.27,.221,.296,'#dc8635',[0,.46,.43],0,true);
  // 虎斑沿着身体的弧线分布，不在背部叠加凸起。
  for(let j=0;j<b.p.length;j+=3){
    const [x,y,z]=[b.p[j],b.p[j+1],b.p[j+2]];
    const f=.5+.5*Math.sin(x*34+z*3-y*4);
    const k=1-.39*Math.pow(f,4)*Math.min(1,Math.max(0,8*(y+.03)));
    for(let c=0;c<3;c++)b.c[j+c]*=k;
  }
  b.mesh(body,h.inner,false);
  const tail=group(staticCat,-.336,.271,.148),t=new Joinery(23);
  let last=[-.037,.022,-.12];
  for(let j=1;j<=12;j++){
    const a=.27*j,pt=[.14-.255*Math.cos(a),.003+.028*Math.sin(a),.254*Math.sin(a)-.049];
    t.branch(last,pt,.09-j*.002,.088-j*.002,j>=11?cream:j%3===1?stripe:coat,8);
    last=pt;
  }
  t.ell(...last,.078,.07,.068,cream);t.mesh(tail,h.inner,false);
  const head=group(staticCat,.263,.434,.132,-.087),face=new Joinery(114),ears=[],eyes=[];
  face.ell(0,.014,0,.255,.217,.216,coat,[0,0,.043],0,true);
  face.ell(0,-.058,.044,.231,.146,.173,cream,null,0,true);
  for(const s of [-1,1]){
    const ear=group(head,s*.139,.157,0),e=new Joinery();
    const l=[s*-.092,-.047,.105],r=[s*.097,-.063,.079],tip=[s*.067,.152,-.037],rear=[s*.006,-.022,-.118];
    e.tri(l,r,tip,coat);e.tri(l,rear,tip,coat);e.tri(r,tip,rear,stripe);
    e.tri([s*-.054,.001,.113],[s*.064,-.006,.113],[s*.057,.119,.013],'#e08d70');
    e.mesh(ear,h.inner,false);ears.push(ear);
    face.ell(s*.057,-.051,.199,.084,.054,.042,cream);
    face.ell(s*.063,.149,.149,.017,.053,.016,stripe,[-.739,0,.278*s]);
    const pupil=new Joinery();
    pupil.ell(0,0,0,.043,.057,.021,eye,null,0,true);
    pupil.ell(.011,.019,.017,.011,.012,.008,paper);
    const blink=group(head,s*.11,.016,.185);
    blink.rotation.y=s*.38;
    pupil.mesh(blink,h.inner,false);eyes.push(blink);
    face.branch([s*.083,-.002,.202],[s*.137,-.009,.174],.011,.009,eye,5);
    face.branch([s*.137,-.009,.174],[s*.163,.008,.154],.01,.006,eye,5);
    for(let j=0;j<3;j++)face.branch([s*.104,-.056-j*.014,.197],[s*.286,-.041-j*.044,.191],.004,.002,cream,3);
  }
  face.ell(0,.151,.149,.02,.063,.018,stripe,[-.739,0,0]);
  face.ell(0,-.028,.245,.032,.019,.019,'#753f34');
  face.mesh(head,h.inner,false);
  const paws=new Joinery();
  for(const s of [-1,1])paws.ell(.28+.082*s,.253,.302,.083,.057,.093,cream,[0,s*.14,0]);
  paws.mesh(staticCat,h.inner,false);
  let awake=0;
  park.animate((t,dt)=>{
    if(park.companion){staticCat.visible=false;return;}
    staticCat.visible=true;
    if(!h.inside.visible)return;
    const dx=park.x-h.x-cx,dz=park.z-h.z-cz;
    const petted=park.elapsed<park.catUntil;
    const active=petted||(dx*dx+dz*dz)<2.1316;
    awake=park.soft?Number(active):awake+(Number(active)-awake)*(1-Math.exp(-dt*(active?4.5:1.73)));
    const slow=Math.sin(t*1.74),wake=awake*.91;
    const happy=petted?1:0;
    body.scale.y=1+.035*slow+happy*.03*Math.sin(t*3.2);
    head.position.y=.404+.013*slow+.167*wake;
    head.rotation.y=-.354*awake-.054+.057*Math.sin(.96*t)+happy*.14*Math.sin(t*2.4);
    head.rotation.z=-.13+wake*.16+happy*((park.catPets%2===0?1:-1)*.18);
    head.rotation.x=-.034+awake*-.305;
    tail.rotation.y=.083*Math.sin(t*1.44)+(.058+.11*happy)*wake*Math.sin(t*(happy?6.5:4));
    ears[0].rotation.z=-.051+(.167*Math.pow(Math.max(0,Math.sin(.711*t)),16)+.12*happy)*Math.sin(t*14);
    const eyeSy=.056+.924*wake*(1-Math.pow(Math.max(0,Math.sin(2.4*t)),34));
    eyes[0].scale.y=eyeSy;eyes[1].scale.y=eyeSy;
  });
  h.hit('cat','轻抚橘猫',cx,.485,cz,.48);
}

// 木屋四季拾遗实体纪念架：按季节 4 层共 12 个木格，仅陈列已拾取的真实信物微雕。
const shelfTierY=[1.565,1.185,.805,.425];
const shelfColX=[-.37,0,.37];
const shelfSeasonTint=['#e4a8b8','#63a67c','#cf8d46','#92b6cc'];

function addKeepsakeMiniature(id,b,lit){
  switch(id){
    case 'spring_petal':
      // 樱瓣书签：浅米色纸签 + 五瓣早春粉樱 + 金蕊 + 丝穗
      b.box(0,.095,-.02,.085,.17,.014,paper,[.18,0,0]);
      b.box(0,.185,-.032,.014,.04,.014,'#d96c88');
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        b.ell(Math.cos(a)*.032,.108+Math.sin(a)*.032,.008,.024,.018,.012,'#ffadc9',[0,0,a]);
      }
      lit.ell(0,.108,.018,.012,.012,.009,'#ffe485');
      break;
    case 'spring_dew':
      // 晨露琉璃珠：三足深木小托架 + 透亮青碧露珠球
      b.tube(0,.016,0,.048,.026,.042,cedar,8);
      for(let i=0;i<3;i++){
        const a=i*TAU/3;
        b.branch([Math.cos(a)*.032,.025,Math.sin(a)*.032],[Math.cos(a)*.042,.075,Math.sin(a)*.042],.008,.007,gold,5);
      }
      b.ell(0,.095,0,.058,.062,.058,'#7fdcc9',null,0,true);
      lit.ell(.016,.116,.024,.024,.024,.024,'#d6fff7',null,0,true);
      break;
    case 'spring_sprout':
      // 嫩蕨标本：陶土小钵 + 舒展的拳卷蕨芽
      b.tube(0,.032,0,.048,.062,.036,clay,8);
      b.tube(0,.064,0,.052,.012,.050,'#5d3b27',8);
      b.branch([0,.06,0],[-.018,.125,.006],.011,.008,'#4f8f47',6);
      b.branch([-.018,.125,.006],[.015,.162,.014],.008,.006,'#78be5a',6);
      b.ell(.024,.154,.016,.020,.020,.016,'#98d97c',null,0,true);
      for(const s of [-1,1]){
        b.ell(s*.036,.106,.008,.034,.012,.018,'#6fb458',[0,0,s*.48]);
        b.ell(s*.028,.134,.010,.028,.010,.015,'#8ad16c',[0,0,s*.35]);
      }
      break;
    case 'summer_firefly':
      // 萤火玻璃瓶：软木塞小瓶 + 瓶中暖黄微光萤火
      b.tube(0,.014,0,.056,.022,.056,cedar,10);
      b.tube(0,.082,0,.050,.115,.046,'#5c8d84',10);
      b.tube(0,.150,0,.032,.022,.034,'#78a99e',10);
      b.tube(0,.168,0,.026,.026,.024,honey,8);
      for(const [fx,fy,fz] of [[-.016,.078,.020],[.018,.102,.014],[0,.062,.024],[.010,.120,-.010]]){
        lit.ell(fx,fy,fz,.014,.014,.014,'#fff082',null,0,true);
      }
      break;
    case 'summer_feather':
      // 白鹤翎羽：斜置木托 + 弧形象牙羽管与层叠雪白羽片
      b.box(0,.014,0,.11,.022,.048,cedar);
      b.branch([-.065,.025,0],[.068,.168,.008],.008,.004,'#d9ceb8',5);
      for(let i=0;i<6;i++){
        const u=(i+1)/7;
        const x=-.055+u*.125,y=.035+u*.135;
        b.ell(x-.010,y+.008,.006,.032,.014,.009,i%2?'#eef8ff':'#d7edf8',[0,0,.78]);
      }
      lit.ell(.055,.156,.010,.024,.014,.008,'#ffffff',[0,0,.72]);
      break;
    case 'summer_clover':
      // 四叶草书签：木框立牌 + 翠绿四叶幸运草
      b.box(0,.012,0,.115,.020,.055,cedar);
      b.box(0,.098,-.014,.118,.154,.016,paper,[.14,0,0]);
      b.branch([0,.042,.004],[0,.104,.004],.007,.006,'#3f874d',5);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+Math.PI/4;
        b.ell(Math.cos(a)*.026,.114+Math.sin(a)*.026,.008,.024,.018,.010,i%2?'#7fd486':'#5eb96a',[0,0,a]);
      }
      break;
    case 'autumn_maple':
      // 霜红枫叶：黄铜细柱底座 + 五裂朱红霜枫
      b.tube(0,.014,0,.045,.022,.042,cedar,8);
      b.tube(0,.054,0,.008,.062,.008,gold,6);
      for(const [ang,len,col] of [[0,.068,'#e55635'],[.62,.058,'#f06c44'],[-.62,.058,'#f06c44'],[1.24,.044,'#d6472c'],[-1.24,.044,'#d6472c']]){
        b.ell(Math.sin(ang)*len*.62,.102+Math.cos(ang)*len*.62,0,.022,len*.58,.010,col,[0,0,-ang]);
      }
      b.ell(0,.095,.006,.024,.024,.010,'#ff9452');
      break;
    case 'autumn_ginkgo':
      // 银杏折扇：木底座 + 展开的金黄银杏扇面与扇骨
      b.box(0,.014,0,.10,.022,.046,cedar);
      for(let i=-3;i<=3;i++){
        const a=i*.26;
        b.branch([0,.032,0],[Math.sin(a)*.115,.032+Math.cos(a)*.115,0],.006,.005,wood,4);
        b.ell(Math.sin(a)*.088,.032+Math.cos(a)*.088,.006,.022,.042,.009,i%2?'#f7cc4f':'#f2b938',[0,0,-a]);
      }
      break;
    case 'autumn_acorn':
      // 橡果小铃：圆润栗色橡果身 + 深褐纹理果帽 + 铜环
      b.ell(0,.066,0,.054,.064,.054,'#d6985c',null,0,true);
      b.ell(0,.106,0,.062,.034,.062,cedar,null,0,true);
      b.tube(0,.144,0,.010,.030,.008,wood,6);
      b.ell(0,.162,0,.016,.016,.012,gold);
      break;
    case 'winter_pinecone':
      // 落雪松塔：层叠松鳞塔身 + 顶部白雪微点
      b.ell(0,.048,0,.058,.048,.058,cedar);
      b.ell(0,.088,0,.050,.044,.050,wood);
      b.ell(0,.124,0,.038,.036,.038,oak);
      b.ell(0,.152,0,.024,.024,.024,'#e4f2fb');
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        b.ell(Math.cos(a)*.044,.082,Math.sin(a)*.044,.020,.016,.020,i%2?'#d7e8f4':honey);
      }
      break;
    case 'winter_crystal':
      // 六角雪晶：深木小座 + 晶莹六芒冰星
      b.tube(0,.014,0,.048,.024,.044,deep,8);
      b.tube(0,.042,0,.008,.036,.008,gold,6);
      for(let i=0;i<3;i++){
        const a=i*Math.PI/3;
        lit.box(0,.112,0,.015,.124,.014,'#d6f0ff',[0,0,a]);
      }
      lit.ell(0,.112,.008,.024,.024,.018,'#ffffff',null,0,true);
      break;
    case 'winter_amber':
      // 暖炉松脂：木托座 + 切面琥珀暖石
      b.tube(0,.015,0,.052,.026,.048,cedar,8);
      b.ell(0,.076,0,.056,.068,.048,'#d9872b',[.14,.42,.18]);
      lit.ell(.006,.082,.016,.038,.046,.034,'#ffcf75',[.14,.42,.18]);
      break;
  }
}

function populateCabinKeepsakes(park,h,itemsGroup){
  if(!itemsGroup)return;
  let root=itemsGroup;
  while(root.parent)root=root.parent;
  if(root!==park.scene)return;
  clearGroup(itemsGroup);
  const collected=park.delight?.collected;
  if(!collected||!collected.size)return;
  const perSeason=[0,0,0,0];
  for(const item of keepsakeList){
    const tier=Math.max(0,Math.min(3,(item.season||1)-1));
    const col=perSeason[tier]++;
    if(!collected.has(item.id)||col>2)continue;
    const slot=group(itemsGroup,shelfColX[col],shelfTierY[tier],.02);
    slot.name='keepsake-'+item.id;
    const b=new Joinery(900+tier*31+col*17),lit=new Batch(940+tier*29+col*13);
    addKeepsakeMiniature(item.id,b,lit);
    b.mesh(slot,h.inner,false);
    luminous(lit,slot);
  }
}

function keepsakeShelf(park,h){
  // 安放在木屋东墙前段无窗实墙（x=4.26, z=2.72，朝向室内 -X），彻底避开窗框、窗帘、窗台椅、扶手椅与门洞。
  const sx=4.26,sz=2.72,yaw=-Math.PI/2;
  const cabinet=group(h.inside,sx,0,sz,yaw);
  cabinet.name='CabinKeepsakeShelf';
  const b=new Joinery(571);
  const W=1.36,H=2.08,D=.42;
  // 背板、两侧立框、底台与顶檐
  b.box(0,H*.5,-.175,W-.04,H-.04,.05,shade);
  for(const side of [-1,1]){
    b.box(side*(W*.5-.04),H*.5,0,.08,H,D,wood);
    b.box(side*(W*.5-.04),H*.5,D*.5-.01,.045,H-.06,.024,honey);
  }
  b.box(0,.14,0,W+.04,.28,D+.02,cedar);
  b.box(0,.285,.01,W+.08,.045,D+.05,oak);
  b.box(0,H+.02,0,W+.08,.085,D+.05,cedar);
  b.box(0,H+.075,.01,W+.14,.042,D+.09,honey);
  // 顶部木质小铭牌
  b.box(0,1.91,.185,.78,.17,.035,shade);
  makeSign(cabinet,['四 季 拾 遗 架'],[0,1.91,.206],0,.74,true);
  // 四层季节木搁板 + 12 个温润空木格（无锁头、无红点）
  for(let tier=0;tier<4;tier++){
    const sy=shelfTierY[tier];
    b.box(0,sy-.022,0,W-.14,.044,D-.04,oak);
    b.box(0,sy-.012,D*.5-.022,W-.14,.024,.024,honey);
    // 左侧温润季节木饰点
    b.box(-(W*.5-.11),sy+.11,.175,.026,.12,.016,shelfSeasonTint[tier]);
    for(let col=0;col<3;col++){
      const cx=shelfColX[col];
      b.box(cx,sy+.007,.015,.26,.014,.22,cedar);
      b.box(cx,sy+.004,.12,.26,.012,.014,honey);
    }
  }
  softShadow(cabinet,0,.028,0,W*1.12,D*1.5,.45);
  b.mesh(cabinet,h.inner,false);

  const itemsGroup=group(cabinet,0,0,0);
  itemsGroup.name='CabinKeepsakeItems';
  const refresh=()=>populateCabinKeepsakes(park,h,itemsGroup);
  park._cabinKeepsakeRefresh=refresh;
  refresh();

  h.block(sx,sz,.44,.78);
  h.hit('keepsake-shelf','查看木屋纪念架',sx-.16,1.25,sz,1.05);
}

export function furnish(park,h){
  const b=new Joinery(245),lit=new Batch();
  b.box(0,-.096,0,9.71,.137,8.02,shade);
  for(let i=0;i<31;i++){
    const z=-3.903+i*.26;
    const u=-3.18+5.77*b.rand();
    for(const [left,right] of [[-4.83,u],[u,4.83]])
      b.box((left+right)*.5,-.06,z,right-left-.008,.121,.253,tone(oak,.77+.39*b.rand()));
  }
  wovenRug(park,h);
  mantelshelf(park,h,b,lit);
  books(h,-2.98,-3.478,2.635,0,h.library?'三 行 日 志':null,h.library?'diary':'goals');
  if(h.library){
    books(h,2.961,-3.478,2.59,0,'工 作 报 告','report');
    for(const side of [-1,1]) books(h,side*4.28,2.767,1.592,-side*1.57);
  }else{
    curtains(h,2.94,-3.616,0,2.74);
    b.box(3.279,.411,-3.368,1.727,.801,.498,wood);
    b.box(3.279,.838,-3.369,1.828,.074,.607,honey);
    plant(b,3.554,.881,-3.336,.263,true,.85);
    stackBooks(b,2.818,.879,-3.23,3,.961);
    h.block(3.29,-3.432,1.111,.616);
    plant(b,-3.864,0,2.9,.464,false,1.19);
    h.block(-3.864,2.9,.616);
    plant(b,2.95,0,3.42,.34,false,.85);
    h.block(2.95,3.42,.42);
    keepsakeShelf(park,h);
  }
  for(const side of [-1,1]){
    const c=curtains(h,side*4.44,-.05,-side*Math.PI/2,3.19);
    if(side===1)h.eastCurtain=c;
    b.box(side*4.094,.319,-.059,.738,.635,2.992,oak);
    b.box(side*4.094,.602,-.059,.83,.097,3.17,honey);
    for(let j=0;j<3;j++)cushion(b,side*4.078,.714,-.93+j*.911,.68,.159,.902,.063,j===1?'#cf9e57':fern);
    h.block(side*4.17,-.015,.602,1.67);
    h.hit(side===1?'window':'west','坐到窗边',side*4.265,1.596,0,1.177);
  }
  plant(b,-3.956,.023,-2.318,.353,false,1.33);
  b.tube(-3.179,.446,1.843,.305,.86,.333,cedar,9);
  b.tube(-3.179,.918,1.843,.434,.091,.429,oak,12);
  plant(b,-3.225,.965,1.837,.227,true,.903);
  h.block(-3.175,1.825,.494);
  chair(h,-2.837,-.614,1.16,1.931,'#205d54','#dc9842');
  chair(h,2.667,-1.379,-1.177,1.244,'#9f4c2e','#e6bc72');
  h.block(-2.84,-.619,.933,1.216);h.block(2.645,-1.379,.871,.831);
  h.hit('fire','在炉边小憩',2.641,.98,-1.329,.759);
  h.hit('sofa','在沙发上歇一会儿',-2.64,.98,-.623,1.016);
  if(!h.library)catByFire(park,h);
  teaTable(park,h);hangingLights(park,h,b,lit);
  // 随四时段变化的窗景透光：晨曦/晴昼/暮色斜阳与夜色微凉月光
  const winGlowCol=park.light===4?(h.snow?'#a6cff2':'#82b2e0'):park.light===3?'#ffad66':park.light===1?'#ffd898':h.snow?'#dff0fc':'#fff4d6';
  const winGlowAlpha=park.light===4?(h.snow?.075:.11):park.light===3?.15:park.light===1?.14:.12;
  for(const s of [-1,1]){
    const wg=glowAt(h,h.inside,s*4.52,1.94,-.06,2.8,2.1,winGlowCol,winGlowAlpha);
    wg.userData.noOcclude=true;
  }
  if(!h.library){
    const bw=glowAt(h,h.inside,2.94,1.92,-3.68,2.4,1.9,winGlowCol,winGlowAlpha*.9);
    bw.userData.noOcclude=true;
  }
  const prof=park.getQualityProfile?.();
  if(prof?prof.tier!==1:park.quality!==1){
    const side=park.light===3?-1:1;
    const beamCol=park.light===4?(h.snow?'#a8cef2':'#8ab9e8'):park.light===3?'#ff984a':park.light===1?'#ffd492':h.snow?'#e4f3ff':'#fff2ca';
    const beamStr=(park.light===4?.065:park.light===2?.088:.125)*(park.quality>=3?1.18:1);
    const beamMat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{
        clock:park.time,
        tint:{value:new T.Color(beamCol)},
        strength:{value:beamStr}
      },
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;uniform float clock,strength;uniform vec3 tint;void main(){
        float across=pow(max(0.,1.-abs(vUv.x-.5)*2.),1.8);
        float along=smoothstep(0.,.18,vUv.y)*(1.-smoothstep(.38,1.,vUv.y));
        float shimmer=.88+.12*sin(vUv.y*16.-clock*.7+vUv.x*8.);
        gl_FragColor=vec4(tint,across*along*shimmer*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    });
    for(const zOff of [-.75,.55]){
      const beam=sheet(h.inside,beamMat,side*2.45,1.55,zOff,4.4,2.55,[0,0,side*.56]);
      beam.renderOrder=5;
      beam.userData.noOcclude=true;
      if(zOff>.0)beam.userData.ownMaterial=false;
    }
  }
  b.mesh(h.inside,h.inner,false,true);luminous(lit,h.inside);
  if(!h.library)park.companion?.attachCabin?.(h);
}
