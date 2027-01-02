// SPDX-License-Identifier: MPL-2.0
import { wetlandLift } from './outeranchors.js';
import * as T from './three.module.min.js';
import {addStele,springStele} from './sageinscriptions.js';
import {Batch,TAU,tone,tint,disposeGroup} from './geometry.js';
import {random,lakeY,clamp,mix,smooth} from './atlas.js';
import {WETLAND_Y,openWorldWalkableOverride,macroTerrainY} from './openworld.js';

// 三处近景使用相同的绘制预算。树和栏杆轮廓在各档保留，地被、花瓣和饰件按距离剔除。
function lantern(b,lit,x,y,z,r,evening,cord=0){
  const cap='#354647',silk=evening?'#ffb458':'#db6040';
  if(cord)b.tube(x,y+r*1.24+cord*.5,z,.011,cord,.011,'#473720',4);
  for(const side of [-1,1]){
    b.tube(x,y+r*1.22*side,z,r*.55,r*.27,r*.52,cap,8);
    b.tube(x,y+r*1.02*side,z,r*.75,r*.11,r*.75,'#dca651',8);
  }
  lit.tube(x,y,z,r,r*1.44,r,silk,10);
  lit.tube(x,y+r*.85,z,r,r*.34,r*.71,silk,10);
  lit.tube(x,y-r*.85,z,r*.71,r*.34,r,silk,10);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    b.tube(x+r*Math.sin(a),y,z,.009,r*1.5,.01,evening?'#ab602f':'#783d31',3);
  }
  b.tube(x,y-r*1.86,z,r*.14,r*.93,r*.06,'#bd442b',5,undefined,.03);
}

function sprig(b,x,y,z,a,h,c,wind=.05){
  const r=Math.cos(a),s=Math.sin(a),w=h*.115;
  const mid=[x+r*h*.34,y+h*.62,z+s*h*.34];
  const p=[mid[0]-s*w,mid[1]-.04,mid[2]+r*w],q=[mid[0]+s*w,mid[1]-.06,mid[2]-r*w];
  const tip=[x+r*h*.92,y+h*.88,z+s*h*.92];
  b.tri([x,y,z],p,mid,tone(c,.72));
  b.tri([x,y,z],mid,q,tone(c,.90));
  b.tri(mid,p,tip,c,wind);b.tri(q,mid,tip,tone(c,1.16),wind);
}

function azalea(b,x,y,z,season,rand,scale=1){
  const winter=season===4,base=['','#448854','#27664c','#99783b','#a5bbbc'][season];
  const flower=['','#f6b4ca','#ede393','#e18d43','#ebf4f9'][season];
  for(let i=0;i<3;i++){
    const bx=x+Math.cos(i*2)*.21*scale,bz=z+Math.sin(i*2)*.21*scale;
    const h=scale*(.24+rand()*.28);
    b.ell(bx,y+h*.38,bz,.38*scale,h,.40*scale,tone(base,.75+.38*rand()),[.12,i,.16]);
    for(let j=0;j<4;j++){
      const a=j*2.4,hue=tone(flower,.93+rand()*.35);
      if(winter&&j>1)continue;
      const r=(winter?.22:.068)*scale;
      b.ell(bx+Math.cos(a)*.2*scale,y+h*1.24,bz+Math.sin(a)*.22*scale,r,winter?.065:r*.7,r,hue,undefined,.018);
    }
  }
}

function cherryBoughs(b,park,rand){
  // 枝丫与水岸的四对锚点共用地表采样，吊枝收在步行层上方。
  const s=park.season, winter=s===4;
  const shade=['','#d9879a','#568457','#c75527','#a9c0c4'][s];
  const petal=['','#ffdfdb','#93c870','#eba342','#ffffff'][s];
  for(const sx of [-64,-84.7])for(const side of [-1,1]){
    const z=-52+side*(sx===-64?4.6:4.0),x=sx,y=macroTerrainY(x,z,park.total);
    for(let j=0;j<4;j++){
      const hx=x-1.4+1.08*j,hy=y+3.7+rand()*.55,hz=z-side*(2+rand()*.98);
      b.branch([x,y+2.1,z],[hx,hy,hz],.095,.024,'#573935',6);
      for(let k=0;k<6;k++){
        const xx=hx+(rand()-.5)*1.2,yy=hy+(rand()-.5)*.52,zz=hz+side*(rand()-.48);
        const c=tint(shade,petal,rand());
        b.ell(xx,yy,zz,.49,.3,.47,c,[.12,k,.15],.032);
        if(!winter&&k===1){
          for(let m=0;m<5;m++)b.ell(xx-.05*m,yy-.12*m,zz,.136-m*.014,.11,.13-m*.011,
            m>2?petal:c,[.1,k,.2],.038);
        }
      }
    }
    for(let i=0;i<7;i++){
      const x1=x+(rand()-.5)*1.25,z1=z+side*(rand()*2.4-.77);
      azalea(b,x1,macroTerrainY(x1,z1,park.total)-.065,z1,s,rand,.65+rand()*.67);
    }
  }
}

function sakura(m,scene,b,lit,local){
  const p=m.park,s=p.season,r=random(387016),evening=p.light>=3;
  cherryBoughs(b,p,r);
  for(let i=0;i<15;i++){
    const a=3.72+i*.107,bx=-74+Math.cos(a)*10,bz=-52+Math.sin(a)*13.7;
    const y=macroTerrainY(bx,bz,p.total);
    if(y>lakeY&&!openWorldWalkableOverride(bx,bz,p.total,{})){
      azalea(local,bx,y-.13,bz,s,r,1.12+.42*r());
      for(let j=0;j<6;j++)sprig(local,bx,y,bz,2.4*j,.42+r()*.55,s===4?'#ebbfa0':'#708840');
    }
  }
  for(const x of [-82.0,-66.0])for(const side of [-1,1]){
    const z=-52+side*2.02;
    if(x<-80&&side===1)continue;
    b.tube(x,.76,z,.071,3.8,.059,'#783c2e',6);
    b.tube(x,2.64,z,.115,.11,.055,'#c6a25f',6);
    b.beam([x,2.52,z],[x,2.61,z+side*.78],.085,.085,'#714532');
    lantern(b,lit,x,1.95,z+side*.61,.235,evening,.33);
    if(evening)m._addLamp(x,2,z,1.34,'#ffb463',.042,false);
  }
  for(const side of [-1,1]){
    const z=-52+side*1.56;
    for(let i=0;i<8;i++){
      if(side>0&&i===0)continue;
      const point=u=>[-82.5+u*17,.06+.36*Math.sin(u*Math.PI),z];
      const a=point(i/8),c=point((i+1)/8);
      b.beam([a[0],a[1]+.992,z],[c[0],c[1]+.992,z],.042,.11,'#633a35');
      for(let k=1;k<=4;k++){
        const [x,y]=point((i+k/5)/8);
        local.box(x,y+.68,z,.035,.43,.05,'#8f3325');
      }
    }
  }
  for(let i=0;i<320;i++){
    const x=-82.4+r()*16.8,z=-52+(r()-.5)*3.1;
    if(Math.abs(z+52)<.82&&r()<.85)continue;
    const y=.079+.36*Math.sin((x+82.5)/17*Math.PI);
    local.ell(x,y,z,.035,.009,.066,['','#ffd6da','#aec867','#edb245','#e0f1f9'][s],[0,i,.1]);
  }
  if(s!==4)for(let i=0;i<110;i++){
    const a=r()*TAU,radius=.55+.24*r(),x=-74+8.8*Math.cos(a)*radius,z=-52+12.8*Math.sin(a)*radius;
    if(Math.abs(z+52)<2)continue;
    local.ell(x,lakeY+.026,z,.048,.009,.094,s===1?'#f7c3c4':s===2?'#afe79d':'#eb9a43',[0,a,.08]);
  }
  // 桥边供放叶舟处有一片挂在栏杆外侧的木叶。
  b.ell(-66.4,.85,-53.66,.19,.095,.055,'#d4a154',[0,-1.28,.42]);
  m._addHit({type:'leaf-skiff',title:s===4?'在朱桥看雪纹':'放一叶小舟'},-66.35,1.04,-53.56,1.03);
}

function floatingLotus(b,x,z,r,s,a,flower){
  const y=WETLAND_Y+.032;
  const c=s===3?'#92a14c':s===2?'#378559':'#629659';
  const rim=tint(c,'#bbcf7a',.44);
  const point=t=>[x+Math.cos(t)*r,y+.043+.032*Math.sin(3*t),z+Math.sin(t)*r*.83];
  for(let i=0;i<10;i++)b.tri([x,y,z],point(a+i*.57),point(a+(i+1)*.57),i%2?c:rim);
  if(!flower)return;
  const h=r*(.82+.4*Math.sin(a)),fy=y+h;
  b.branch([x,y-.24,z],[x,fy,z],.025,.016,'#526735',5);
  if(s===3){
    b.tube(x,fy,z,.056,.13,.112,'#75643c',8);
    return;
  }
  for(let j=0;j<9;j++){
    const angle=a+j*2.4,rad=j>5?.092:.147;
    b.ell(x+Math.sin(angle)*rad,fy+rad*.58,z+Math.cos(angle)*rad,.068,.045,rad*1.22,
          j>5?'#ffeadc':j%2?'#d85e86':'#f7b3c5',[0,angle,0],.015);
  }
  b.ell(x,fy+.12,z,.076,.08,.076,'#ffcb57');
}

function wetland(m,scene,b,lit,local){
  const p=m.park,s=p.season,r=random(383739),evening=p.light>=3;
  // 一簇一簇生长，保留水面负空间及通往中心平台的引导线。
  for(const side of [-1,1]){
    for(const d of [1,4.6,9.8,23.5,27]){
      const offset=d<3?3.7:2.42;
      const cx=-25.5-d*.72+side*offset*.7,cz=49.5+d*.69+side*offset*.72;
      const n=p.quality===1?6:12;
      for(let i=0;i<12;i++){
        const a=i*2.4+r()*.3,rad=i*.19,x=cx+Math.cos(a)*rad,z=cz+Math.sin(a)*rad;
        const size=.34+r()*.28;
        if(i>=n||Math.abs((x+z)-24)<2.9||Math.hypot(x+48,z-71)<3.82||
          Math.hypot((x+38)/24,(z-62)/18)>.98||openWorldWalkableOverride(x,z,p.total,{}))continue;
        if(s!==4)floatingLotus(local,x,z,size,s,a,i%4===0);
        if(i%4===1||s===4){
          for(let j=0;j<7;j++)sprig(local,x,WETLAND_Y-.08,z,j*2.4,.44+.62*Math.abs(Math.sin(a+j*1.73)),
             s===4?'#bead87':s===3?'#a88243':'#68944b');
          local.tube(x,WETLAND_Y+.42,z,.021,1.14,.019,'#81945d',4);
          local.tube(x,WETLAND_Y+1.1,z,.041,.27,.04,'#7e4e32',5);
        }
      }
    }
    for(const d of [0,13,32]){
      const dist=d===0?1.87:d===13?3.04:2.46;
      const x=-25.5-d*.707+side*dist*.707,z=49.5+d*.707+side*dist*.707;
      b.tube(x,.52,z,.076,2.88,.06,'#5c4834',6);
      b.tube(x,1.84,z,.15,.15,.044,'#506553',6);
      b.beam([x,1.64,z],[x+side*.36,1.76,z+side*.36],.056,.067,'#5c4834');
      lantern(b,lit,x+side*.32,1.33,z+side*.32,.173,evening,.2);
      if(evening)m._addLamp(x,1.44,z,1.62,'#ffb269',.02,false);
    }
  }
  // 与栈道连接的台面刻缝和沿边铜钉。
  for(let j=-5;j<=5;j++){
    const d=.332*j,x=-25.5+d*.71,z=49.5+d*.704;
    local.box(x,.106,z,.017,.008,3.97,'#624331',[0,.78,0]);
    for(const k of [-1,1])local.tube(x+k*1.22,.111,z-k*1.24,.024,.008,.024,'#cca461',5);
  }
  for(let i=0;i<24;i++){
    const a=i*TAU/24,x=-38+Math.cos(a)*26.8,z=62+Math.sin(a)*20.3;
    const y=macroTerrainY(x,z,p.total);
    if(y<WETLAND_Y||openWorldWalkableOverride(x,z,p.total,{})||Math.hypot(x+23.5,z-47.5)<8||Math.hypot(x-wetlandLift.x,z-wetlandLift.z)<5)continue;
    for(let j=0;j<3;j++){
      const h=1.7+Math.sin(i*6.4);
      b.ell(x+.75*j,y+.18,z+h*.31*j,1.62,h*.60,1.45,s===4?'#b4cbcb':j===0?'#326e58':'#477a58',[.31,i,.36]);
    }
  }
}

function bamboo(m,scene,b,lit,local){
  const p=m.park,s=p.season,evening=p.light>=3,winter=s===4;
  const key=springStele;
  const {frame}=addStele(scene,p.light===4,p.quality===1,true);
  frame.position.set(key.x,m.groundY(key.x,key.z)-.018,key.z);
  frame.rotation.y=key.yaw;frame.scale.setScalar(key.scale);
  const y=m.groundY(78,-76),x=77.6,z=-77.6;
  const blue=winter?'#c7d6dc':'#294653',edge=winter?'#e8f3f4':'#4d716f';
  // 瓦楞向檐角升起，檐下格栅、垂灯为游览者提供尺度。
  for(let i=0;i<4;i++){
    const a=i*Math.PI*.5,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux;
    const pt=(r,d,h)=>[x+r*ux+d*vx,y+h,z+r*uz+d*vz];
    for(let j=-10;j<=10;j++){
      const u=j/10;
      b.branch(pt(2.96,u*2.95,3.18),pt(1.75,u*1.75,3.71),.04,.029,edge,5);
      local.branch(pt(1.75,u*1.75,3.71),pt(.18,.18*u,4.82),.028,.021,blue,5);
    }
    for(const d of [-1,1]){
      b.beam(pt(2.5,d*1.28,3.12),pt(2.44,d*1.88,3.16),.1,.13,edge);
      b.beam(pt(2.95,d*2.95,3.16),pt(3.15,d*3.15,3.55),.11,.13,blue);
      b.beam(pt(1.76,d*1.73,2.43),pt(1.76,d*1.08,2.96),.089,.10,'#713a29');
      for(let j=0;j<4;j++){
        const [bx,by,bz]=pt(1.73,d*(.70+.23*j),2.78);
        local.tube(bx,by,bz,.015,.315,.015,'#d7ad63',4);
      }
    }
    b.beam(pt(2.95,-2.95,3.16),pt(2.95,2.95,3.16),.089,.096,edge);
    b.beam(pt(2.72,-2.72,3.11),pt(2.72,2.72,3.11),.075,.096,'#754531');
    const [bx,by,bz]=pt(2.3,2.3,2.37);
    lantern(b,lit,bx,by,bz,.235,evening,.44);
    if(evening)m._addLamp(bx,by,bz,1.2,'#ffad5a',.04,false);
  }
  const r=random(930284);
  // 竹径两侧留出前进方向和书院进门的视线，竹梢向上部汇合。
  const colors=winter?['#a0b6b1','#e9f4f1']:s===3?['#416346','#bca15f']:['#246254','#8fb448'];
  for(const [cx,cz] of [[67.5,-73.8],[69.2,-75.8],[77.2,-68.2],[79.4,-69.6],[82.0,-68.9],[85.4,-74.7],[79.3,-82.5],[74.4,-81],[109,-90.8],[103,-79.4],[108,-79.5],[97.6,-91.5]]){
    const sy=macroTerrainY(cx,cz,p.total);
    for(let i=0;i<5;i++){
      const a=i*2.4,dx=cx+Math.cos(a)*1.5,dz=cz+Math.sin(a)*1.5;
      if(openWorldWalkableOverride(dx,dz,p.total,{}))continue;
      const y0=macroTerrainY(dx,dz,p.total)-.26,h=4.3+r()*5.9,ln=.38+r()*.95;
      const c=tint(...colors,r()*.78);
      const xx=dx+Math.cos(a+.6)*ln,zz=dz+Math.sin(a+.6)*ln;
      b.branch([dx,y0,dz],[xx,y0+h,zz],.096,.045,c,6);
      for(let j=1;j<8;j++){
        const t=j/8,bx=mix(dx,xx,t),bz=mix(dz,zz,t),by=y0+h*t;
        local.tube(bx,by,bz,.11-t*.056,.04,.11-t*.056,tone(c,1.56),6);
        if(j<4)continue;
        const angle=a+j*2.2,len=.79+.93*r(),vx=Math.cos(angle),vz=Math.sin(angle);
        b.branch([bx,by,bz],[bx+vx*len,by+.44,bz+vz*len],.026,.008,c,4);
        for(let k=1;k<8;k++){
          const tx=bx+vx*len*k/8,tz=bz+vz*len*k/8,ty=by+.44*k/8;
          const q=angle+(k%2?1.14:-1.08),v=.24+r()*.44;
          const ex=Math.cos(q)*v,ez=Math.sin(q)*v;
          const lt=tint(...colors,r());
          const pt=[tx+ex*.56-ez*.116,ty+.038,tz+ez*.56+ex*.116];
          const qt=[tx+ex*.56+ez*.116,ty+.061,tz+ez*.56-ex*.116];
          b.tri([tx,ty,tz],pt,qt,lt);
          b.tri(pt,qt,[tx+ex,ty-.14,tz+ez],tone(lt,1.18),.092);
        }
      }
    }
    for(let j=0;j<9;j++){
      const a=j*2.33,xx=cx+Math.cos(a)*1.4,zz=cz+Math.sin(a)*1.4;
      local.ell(xx,sy-.06,zz,.66,.25,.68,tint(...colors,.25+r()*.42),[0,a,.16]);
      for(let m=0;m<7;m++)sprig(local,xx,sy+.06,zz,a+2.4*m,.3+r()*.53,tint(...colors,r()));
    }
  }
  for(const [bx,bz] of [[74,-72.7],[73.8,-76.7],[76.8,-72.8],[80.4,-72.9],[81.2,-73.7],[84.8,-75.1]]){
    const by=macroTerrainY(bx,bz,p.total);
    azalea(local,bx,by-.06,bz,s,r,1.01);
    for(let i=0;i<10;i++)sprig(local,bx,by+.12,bz,i*2.35,.3+r()*.47,tint(...colors,r()));
  }
}

// 同一个透明批次生成数条轻薄的远近雾带，近镜避让，正午与高空不增加屏幕通道。
function lowMists(park,scene,x,z,baseY,blue){
  if(park.quality===1)return null;
  const g=new T.PlaneGeometry(2,2);
  const cloud=new T.InstancedMesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:park.atmo.windPhase,opacity:{value:0},shade:{value:new T.Color(blue)}},
    vertexShader:`
      varying vec2 tex;
      varying float strength;
      uniform float clock;
      void main(){
        vec4 c=instanceMatrix*vec4(0.,0.,0.,1.);
        vec4 ss=viewMatrix*modelMatrix*c;
        float t=c.x*.47+c.z*.39;
        ss.xy+=vec2(position.x*instanceMatrix[0][0]+sin(clock*.17+t)*2.,position.y*instanceMatrix[1][1]);
        strength=smoothstep(5.,18.,-ss.z)*(1.-smoothstep(25.,47.,-ss.z));
        tex=vec2(uv.x,uv.y+sin(uv.x*6.+t+clock*.16)*.088);
        gl_Position=projectionMatrix*ss;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float strength;
      uniform float opacity;
      uniform vec3 shade;
      void main(){vec2 p=tex*2.-1.;float f=max(0.,1.-dot(p,p));gl_FragColor=vec4(shade,strength*f*f*opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  }),16);
  const mat=new T.Matrix4(),rnd=random(25684);
  for(let i=0;i<16;i++){
    const a=TAU*i/16;
    cloud.setMatrixAt(i,mat.makeScale(6+rnd()*6,.61+rnd()*.91,1).setPosition(
      x+Math.cos(a)*(10+12*rnd()),baseY+.44+rnd()*.94,z+Math.sin(a)*(10+rnd()*12)));
  }
  cloud.name='SilkMist';cloud.userData.noOcclude=true;cloud.userData.ownMaterial=true;
  cloud.renderOrder=3;scene.add(cloud);return cloud;
}

export class SeasonalScene{
  constructor(manager){
    this.manager=manager;
    this.sites=[
      {x:-74,z:-52,y:lakeY,id:'Sakura',draw:sakura},
      {x:87,z:-81,y:manager.groundY(78,-76),id:'Bamboo',draw:bamboo},
      {x:-38,z:62,y:WETLAND_Y,id:'Lotus',draw:wetland}
    ];
  }
  build(site){
    const m=this.manager,p=m.park;
    const g=site.group=new T.Group();g.name='FourSeasons'+site.id;
    const b=new Batch(12439),lit=new Batch(483),local=new Batch(4923);
    site.draw(m,g,b,lit,local);
    const all=b.mesh(g,p.mat,p.quality>=2,true);
    site.close=local.mesh(g,p.mat,false,true);
    const softLight=new T.MeshBasicMaterial({vertexColors:true});
    const lamps=lit.mesh(g,softLight,false,false);lamps.userData.ownMaterial=true;
    for(const mesh of [all,site.close,lamps])mesh.userData.noOcclude=true;
    site.mist=lowMists(p,g,site.x,site.z,site.y,p.light===4?'#80a5b6':p.light===3?'#ffbe95':p.light===1?'#f8d6b3':'#c6e5df');
    m.root.add(g);
  }
  update(){
    const p=this.manager.park,cam=p.camera.position;
    for(const site of this.sites){
      const d2=(cam.x-site.x)**2+(cam.z-site.z)**2+(cam.y-site.y)**2;
      const limit=site.id==='Bamboo'?54:43;
      if(!site.group&&d2<limit*limit)this.build(site);
      if(!site.group)continue;
      site.group.visible=d2<(limit+6)**2;
      if(!site.group.visible)continue;
      site.close.visible=d2<(p.quality===1?21:site.id==='Bamboo'?39:34)**2;
      if(site.mist){
        const haze=Math.max(p.light===1?.25:p.light===4?.095:p.light===3?.13:0,
          p.atmosphere?.wetGround*.28||0,p.atmosphere?.wetAir*.28||0);
        site.mist.visible=haze>.01&&site.close.visible&&!p.indoor;
        site.mist.material.uniforms.opacity.value=haze;
      }
    }
  }
}

// 叶片和摄影机是临时取景，不写入真实旅人位置，不接管模式或休息计时。
function makeBoat(ice){
  const group=new T.Group(),hull=new Batch(7321);
  group.name=ice?'SakuraSnowflake':'FoldedLeafBoat';
  if(ice){
    for(let k=0;k<6;k++){
      const a=TAU*k/6,tip=[Math.sin(a)*.75,.016,Math.cos(a)*.75];
      hull.beam([0,.016,0],tip,.019,.013,'#bdd9dc');
      for(const sign of [-1,1])for(const f of [.39,.70])hull.beam(
        [tip[0]*f,.018,tip[2]*f],[tip[0]*f+.174*Math.sin(a+sign),.014,tip[2]*f+.174*Math.cos(a+sign)],.014,.01,'#eaf5fc');
    }
  }else{
    // 以中脉为脊，两片叶缘逐渐上卷，一片金叶作帆。
    for(let i=0;i<12;i++){
      const pt=(f,d)=>[Math.sin(f*Math.PI)*d*.212,.008+.138*(1-Math.sin(f*Math.PI))+.076*Math.abs(d),.52-f*1.04];
      const u=i/12,v=(i+1)/12;
      for(const side of [-1,1]){
        hull.quad(pt(u,0),pt(v,0),pt(v,side),pt(u,side),i%2?'#709431':'#85ac42');
        hull.branch(pt(u,side),pt(v,side),.014,.014,'#efbd57',5);
        if(i%2===1)hull.branch(pt(u,.02*side),pt(v,side),.008,.003,'#dcc662',4);
      }
    }
    hull.branch([0,.107,.41],[.04,.54,-.18],.016,.006,'#85562c',6);
    hull.tri([0,.11,.40],[.04,.54,-.18],[.12,.26,-.16],'#ffe198');
    hull.tri([0,.11,.40],[.12,.26,-.16],[.064,.17,-.28],'#ffbf57');
    hull.tri([0,.11,.40],[.04,.54,-.18],[-.19,.23,.01],'#ffe79d');
    hull.ell(.055,.539,-.18,.03,.025,.027,'#e5683a');
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      hull.ell(.12*Math.cos(a),.091,.12*Math.sin(a),.062,.033,.104,i%2?'#ffbed0':'#fff7d8',[0,a,0]);
    }
  }
  const mat=ice?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#6d3e1d',emissiveIntensity:.23});
  const mesh=hull.mesh(group,mat,false,false);mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;
  if(!ice)for(let i=0;i<3;i++){
    const ring=new T.Mesh(new T.RingGeometry(.90,.94,42),new T.MeshBasicMaterial({color:'#bee7e5',transparent:true,depthWrite:false}));
    ring.renderOrder=3;ring.rotation.x=-Math.PI/2;ring.userData.ownMaterial=true;ring.userData.noOcclude=true;group.add(ring);
  }
  return group;
}

export class LeafJourney{
  constructor(manager,ice){
    this.m=manager;
    const p=manager.park;
    this.ice=ice;
    this.object=makeBoat(ice);manager.root.add(this.object);
    this.time=0;
    this.x=p.x;this.z=p.z;
    this.release=()=>manager.stopLeaf();
    window.addEventListener('keydown',this.release,true);
    window.addEventListener('pointerdown',this.release,true);
    window.addEventListener('wheel',this.release,true);
    window.addEventListener('blur',this.release);
    p.events?.notice?.(ice?'冬水结冰，静看雪纹 · 按任意键返回':'一叶过朱桥 · 按任意键或点击返回');
    p.markDirty?.();
  }
  tick(dt){
    const p=this.m.park;
    if(p.leisure?.activeMode||p.flight?.active||p.indoor||p.replayLocked||p.weekTour||p.flight?.cinematic?.active||
       p.keys.size||Math.hypot(this.x-p.x,this.z-p.z)>.18||p.mode!=='free'){
      this.release();return;
    }
    const soft=p.soft||p.leisure?.prefs?.reducedMotion;
    this.time+=clamp(dt,0,.10);
    if(this.time>=20){this.release();return;}
    const phase=soft?.11:this.time/20,theta=phase*TAU;
    // 过第二跨后向西绕开浮标与北岸泊船。镜头也留在两根桥桩之间。
    const turn=smooth(.49,.95,phase);
    const x=this.ice?-70.8:-71.85+Math.sin(theta)*.47-turn*4.25,z=this.ice?-42.74:-44.4-phase*15.35,y=lakeY;
    const g=this.object;
    g.position.set(x,y+.02+(soft||this.ice?0:.014*Math.sin(5*theta)),z);
    const cam=p.camera;
    if(this.ice){
      cam.position.set(x+1.5,y+1.7,z-.9);cam.lookAt(x,y,z);cam.updateMatrixWorld();return;
    }
    g.rotation.y=-.22*Math.cos(theta)+.66*Math.sin(turn*Math.PI);
    g.rotation.z=soft?0:.057*Math.sin(theta*3);
    for(let j=1;j<4;j++){
      const f=(phase*13+j/3)%1,w=g.children[j];
      w.position.set(0,.018,.16+1.45*f);
      w.scale.set(.28+f*.51,.31+f*.81,1);
      w.material.opacity=.43*(1-f);
    }
    const near=smooth(.17,.39,phase)*(1-smooth(.69,.90,phase));
    const exit=smooth(.75,.96,phase);
    const followX=-71.85+Math.sin(theta)*.47+(.75+.42*Math.cos(theta))*(1-.76*near);
    cam.position.set(mix(followX,x-.61,exit),y+1.24-.62*near+1.5*smooth(.80,1,phase),z+2.05);
    cam.lookAt(x,y+.24+.21*(1-near),z-.42);
    cam.updateMatrixWorld();
  }
  dispose(){
    window.removeEventListener('keydown',this.release,true);
    window.removeEventListener('pointerdown',this.release,true);
    window.removeEventListener('wheel',this.release,true);
    window.removeEventListener('blur',this.release);
    disposeGroup(this.object);
    this.m.park.markDirty?.();
  }
}

