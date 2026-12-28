// SPDX-License-Identifier: MPL-2.0
// 异境 v1：只允许已知构件和有界数值。外部数据不进入资源路径、着色器或 HTML。
import * as T from './three.module.min.js';
import {Batch,TAU,tint,tone} from './geometry.js';
import {random,clamp,smooth} from './atlas.js';

const themes={
  tide:{name:'星潮',top:'#101439',horizon:'#8ccfd1',water:'#1a5477',hill:'#385d75',lawn:'#448283',leaf:'#479e96',moon:'#fff1be',bloom:'#ffbd90',ink:'#1b3941'},
  dawn:{name:'杏霞',top:'#6778af',horizon:'#ffd6a1',water:'#917a94',hill:'#a37985',lawn:'#9aa46d',leaf:'#eca843',moon:'#ffffc7',bloom:'#ff9470',ink:'#70423e'},
  mist:{name:'青岚',top:'#719ea3',horizon:'#f4ecbc',water:'#5daca4',hill:'#729f92',lawn:'#9fba6d',leaf:'#629568',moon:'#fff2c9',bloom:'#f1a7ac',ink:'#334d49'}
};
const prefabs=['beacon','shrine','arch','pine','blossom','stone','lantern','crystal'];
const safeText=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
const num=(n,r)=>Number.isFinite(n)&&Math.abs(n)<=r;
export function parseWorld(raw){
  if(typeof raw!=='string'||raw.length>32768)throw Error('文件过大');
  const w=JSON.parse(raw),keys=['format','version','name','caption','theme','seed','objects'];
  if(!w||w.format!=='forestime-world'||w.version!==1||Object.keys(w).some(k=>!keys.includes(k))||
    !safeText(w.name,20)||!safeText(w.caption,60)||!Object.hasOwn(themes,w.theme)||typeof w.theme!=='string'||
    !Number.isSafeInteger(w.seed)||!num(w.seed,10000000)||!Array.isArray(w.objects)||!w.objects.length||w.objects.length>64)throw Error('请检查版本、世界名称、主题和构件数');
  let marks=0,large=0;
  for(const o of w.objects){
    if(!Array.isArray(o)||o.length<4||o.length>5||!prefabs.includes(o[0])||!num(o[1],26)||!num(o[2],26)||!num(o[3],1.65)||o[3]<.45||
       Math.hypot(o[1],o[2])>26||Math.hypot(o[1],o[2]-18)<4||o.length===5&&!safeText(o[4],18))throw Error('构件的类型、位置、缩放或名称不合适');
    if(o.length===5)marks++;
    if(['shrine','beacon','blossom'].includes(o[0]))large++;
  }
  if(marks<1||marks>8||large>12)throw Error('需要 1–8 处命名地标，复杂构件最多 12 个');
  return w;
}
const world=(name,caption,theme,seed,objects)=>parseWorld(JSON.stringify({format:'forestime-world',version:1,name,caption,theme,seed,objects}));
export const nativeWorlds=[
  world('星潮灯屿','沿着萤灯走向白塔，飞到潮汐和星光之间。','tide',573,[
    ['beacon',-5,-7,1.17,'望潮灯塔'],['arch',5,6,.98,'星门'],['crystal',13,-7,1.5,'蓝晶滩'],
    ['pine',-10,-7,1.6],['pine',-10,-3,1.04],['pine',-8,-4,1.36],['pine',9,4,1.4],
    ['lantern',-2,13,1],['lantern',2,13,1],['lantern',-3,6,1],['lantern',2,6,1],
    ['lantern',-4,1,1],['lantern',1,1,1],['stone',-9,9,1.3],['crystal',-9,9,1],
    ['blossom',-6,12,1.03],['crystal',9,11,1.21],['stone',10,9,1.12],['stone',-11,2,1.45]
  ]),
  world('云上杏庭','越过朱门，沿杏林寻一处看日出的高台。','dawn',977,[
    ['shrine',0,-7,1.35,'听云亭'],['arch',-5,5,.95,'流霞门'],['shrine',14,1,.76,'东望台'],
    ['blossom',7,9,1.22],['blossom',-8,8,1.26],['blossom',6,1,1.05],['blossom',-7,-6,1.48],['blossom',9,-4,.96],
    ['stone',-11,-5,1.6],['pine',-11,-6,1.4],['pine',-13,-7,1.6],['lantern',-2.8,11,.9],['lantern',2.8,11,.9],
    ['lantern',-2.4,1,.94],['lantern',2.4,1,.94],['stone',-4,11,1],['stone',-6,12,.84],['stone',6,13,.9]
  ])
];
function hill(x,z,s){
  const d=Math.hypot(x,z),a=Math.atan2(z,x);
  return .35+.21*Math.sin(x*.17+s)*Math.cos(z*.28)+.065*Math.sin(z*.85+x*.41)+
   .93*smooth(3,16,Math.abs(x))-.026*z-5*smooth(25,35,d+Math.sin(a*5+s)*1.7+Math.sin(a*9));
}
function buildObject(b,light,o,ground,t,r){
  const [type,x,z,s]=o, y=ground(x,z),wood=t.ink,gold='#f3c773',roof=t.theme==='dawn'?'#593448':'#28506a';
  const box=(a,h,c,u,v,w,col,rot)=>b.box(x+a*s,y+h*s,z+c*s,u*s,v*s,w*s,col,rot);
  const pole=(a,h,c,r,l,top,col,n=9)=>b.tube(x+a*s,y+h*s,z+c*s,r*s,l*s,top*s,col,n);
  const lamp=(a,h,c,u,col=t.moon)=>light.ell(x+a*s,y+h*s,z+c*s,u*s,u*1.35*s,u*s,col);
  if(type==='beacon'){
    pole(0,.23,0,2.35,1,1.87,'#697688',16);
    for(let i=0;i<6;i++)pole(0,1.32+i*1.48,0,1.84-.13*i,1.5,1.71-.13*i,i===4||i===1?'#bd5340':'#ece3cb',16);
    for(const h of [2.4,5.7,8.64])box(0,h,1.8-h*.087,.58,.85,.14,wood),lamp(0,h,1.9-h*.087,.21);
    box(0,1.48,1.9,.92,1.94,.18,wood);box(0,2.47,1.98,1.4,.16,.62,roof);
    for(const h of [9.56,9.95,10.45,12.26])pole(0,h,0,1.72,.15,1.72,wood,16);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;pole(Math.sin(a)*1.56,10,Math.cos(a)*1.56,.045,.94,.045,gold,6);
      if(i%2===0)pole(Math.sin(a),11.24,Math.cos(a),.083,2.08,.083,wood,6);
    }
    lamp(0,11.34,0,.89);pole(0,13,0,1.65,1.46,.14,'#b1523a',12);pole(0,14,0,.09,1.2,.05,gold);lamp(0,14.7,0,.16);
  }else if(type==='shrine'){
    for(let j=0;j<3;j++)box(0,.1+j*.18,0,6.3-j*.53,.22,5.9-j*.53,'#c6ae87');
    for(let a of [-2,2])for(let c of [-1.8,1.8]){
      pole(a,2.15,c,.168,3.9,.15,'#a44431');
      pole(a,.86,c,.25,.45,.23,wood);pole(a,3.78,c,.27,.18,.26,gold);
      lamp(a*1.2,3.3,c*1.2,.24);pole(a*1.2,3.3,c*1.2,.035,1.12,.035,'#db6949');
    }
    for(const side of [-1,1])box(side*2.08,1.08,0,.21,.29,3.85,wood);
    for(let j=0;j<2;j++){
      const a=j?2.3:3.78,h=j?5.48:4.14;
      for(let k=0;k<4;k++){
        const angle=k*Math.PI/2;
        const p=(u,v,w)=>[x+(u*Math.cos(angle)+w*Math.sin(angle))*s,y+v*s,z+(w*Math.cos(angle)-u*Math.sin(angle))*s];
        for(let i=0;i<10;i++){
          const u=-1+i/5,v=u+.2;
          const edge=q=>p(q*a,h+.45*q*q,a*.86);
          const apex=p(0,h+1.75,0);
          b.tri(edge(u),edge(v),apex,i%2?roof:tone(roof,1.2));
          b.branch(edge(u),edge(v),.082*s,.08*s,gold);
          b.branch(edge(u),apex,.035*s,.019*s,wood);
        }
      }
      box(0,h-.1,0,a*1.62,.35,a*1.63,wood);
    }
    pole(0,7,0,.14,1.8,.025,gold);lamp(0,7.7,0,.15);
  }else if(type==='arch'){
    for(const a of [-1,1]){
      box(1.91*a,2.06,0,.45,4.8,.52,'#b5553d');box(a*1.91,.36,0,.68,1.1,.72,wood);
      box(a*1.91,3.88,0,.84,.28,.92,gold);lamp(a*2.45,3.57,0,.28);
    }
    box(0,3.38,0,4.95,.24,.32,'#9b4433');box(0,4.33,0,5.85,.38,.74,'#c76946');
    for(let j=-4;j<=4;j++)box(j*.73,4.65+.022*j*j,0,.79,.23,1.07,roof,[0,0,j*.059]);
    box(0,3.82,.22,.66,.98,.31,wood);lamp(0,3.84,.41,.145);
  }else if(type==='pine'){
    pole(0,1.7,0,.23,4.5,.082,wood);
    for(let j=0;j<5;j++)pole(0,2.36+j*.82,0,1.68-j*.253,2.57,.07,tint(t.ink,t.leaf,.38+.14*j),8);
  }else if(type==='blossom'){
    pole(0,1.23,0,.28,3.15,.18,wood);
    for(let i=0;i<8;i++){
      const a=TAU*i/8,d=i===7?.3:1.34+r()*.61,h=i===7?5.24:3.28+r()*1.19;
      const tip=[x+s*Math.cos(a)*d,y+h*s,z+s*Math.sin(a)*d];
      b.branch([x,y+1.9*s,z],tip,.16*s,.077*s,wood);
      b.ell(...tip,(1.12+r()*.62)*s,s*.75,s*1.42,tint(t.leaf,t.bloom,.22+r()*.76),[r()*.2,a,0],0,true);
      if(i%2)lamp(Math.cos(a)*d,h-.91,Math.sin(a)*d,.11);
    }
  }else if(type==='stone'){
    b.ell(x,y+.38*s,z,s*1.68,s*1.34,s*1.11,t.hill,[.11,r()*3,.33]);
  }else if(type==='lantern'){
    pole(0,.8,0,.135,2.1,.115,wood);box(0,1.87,0,.66,.17,.66,wood);
    lamp(0,2.28,0,.326);pole(0,2.85,0,.69,.51,.06,roof,6);pole(0,2.63,0,.54,.09,.54,gold);
  }else{
    for(let j=-1;j<=1;j++){
      const h=(j===0?3:1.64)*s;
      b.tube(x+.58*j*s,y+h*.44,z,.56*s,h,.31*s,'#5dcfd8',5,[0,0,-j*.34]);
      light.tube(x+.81*j*s,y+h*.94,z,.32*s,.64*s,.01*s,'#adfff0',5,[0,0,-j*.34]);
    }
  }
}
function landscape(w,ground,eco){
  const t={...themes[w.theme],theme:w.theme},night=w.theme==='tide',r=random(w.seed),scene=new T.Scene();
  scene.background=new T.Color(t.horizon);scene.fog=new T.FogExp2(t.horizon,night?.011:.014);
  const clock={value:0},sun=new T.Vector3(.18,.31,-1).normalize();
  const sky=new T.Mesh(new T.SphereGeometry(195,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{sun:{value:sun},topTint:{value:new T.Color(t.top)},rim:{value:new T.Color(t.horizon)},disc:{value:new T.Color(t.moon)}},
    vertexShader:'varying vec3 dir;void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform vec3 sun,topTint,rim,disc;void main(){
    vec3 p=normalize(dir);float f=length(p-sun);
    vec3 c=mix(rim,topTint,smoothstep(-.20,.47,p.y));
    float mist=sin(p.x*42.+sin(15.*p.z)*1.3+p.y*23.)*.014+sin(p.z*12.-p.x*6.)*.024;
    c=mix(c,rim,.18*(1.-smoothstep(0.,.09,abs(p.y-.205+mist))));
    c+=disc*(.32*exp(-f*6.)+.51*exp(-f*18.)+1.-smoothstep(.068,.071,f));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`
  }));sky.renderOrder=-10;scene.add(sky);
  const land=new Batch(w.seed),light=new Batch(w.seed+1);
  const size=eco?54:82;
  for(let i=0;i<size;i++){
    const coords=(k,j)=>{const x=76*k/size-38,z=76*j/size-38;return [x,ground(x,z),z]};
    for(let j=0;j<size;j++){
      const a=coords(i,j),b=coords(i+1,j),c=coords(i+1,j+1),d=coords(i,j+1);
      const col=tint(t.lawn,t.hill,smooth(24,31,Math.hypot(a[0],a[2]))*.84);
      land.quad(a,d,c,b,tone(col,.91+.13*r()));
    }
  }
  for(let i=0;i<58;i++){
    const a=i*2.4,dist=46+84*r(),x=dist*Math.sin(a),z=dist*Math.cos(a),h=6+r()*21;
    land.tube(x,h*.5-4,z,7+r()*14,h+5,1+r()*2.8,tone(t.hill,.76+r()*.4),7,[.03,a,.13]);
    if(i%3===0)land.ell(x,h-1,z,7,3,7,tint(t.hill,t.horizon,.28));
  }
  for(let j=0;j<34;j++){
    const z=21-j*1.14,x=Math.sin(z*.36)*.68,y=ground(x,z);
    land.box(x,y+.015,z,2.41+r()*.63,.13,1.08,tint(t.hill,'#ffe8c9',.36+r()*.21),[0,r()*.06,.009]);
  }
  for(let i=0;i<(eco?550:1550);i++){
    const a=r()*TAU,d=Math.sqrt(r())*26,x=d*Math.cos(a),z=d*Math.sin(a);
    if(Math.abs(x)<2.4)continue;
    const y=ground(x,z),w=.06+.22*r();
    land.tri([x-w,y-.04,z],[x,y+.22+r()*.4,z-.11],[x+w,y-.04,z],tint(t.leaf,t.lawn,r()));
    if(i%6===0)light.ell(x,y+.25,z,.07,.062,.075,i%3===0&&r()>.5?t.bloom:t.moon);
  }
  for(let i=0;i<70;i++){
    const a=i*2.4,d=19+r()*9,x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(Math.abs(x)<6||Math.hypot(x,z-18)<7)continue;
    buildObject(land,light,[i%4?'pine':'stone',x,z,.52+r()*.68],ground,t,r);
  }
  const halos=[];
  for(const o of w.objects){
    buildObject(land,light,o,ground,t,r);
    const [kind,x,z,s]=o;
    if(kind==='beacon'||kind==='lantern')halos.push(x,ground(x,z)+(kind==='beacon'?11.34:2.28)*s,z);
    if(kind==='shrine')for(const a of [-1,1])for(const c of [-1,1])
      halos.push(x+a*2.4*s,ground(x,z)+3.3*s,z+c*2.16*s);
  }
  if(halos.length){
    const glow=new T.BufferGeometry();
    glow.setAttribute('position',new T.Float32BufferAttribute(halos,3));
    const lights=new T.Points(glow,new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:'void main(){vec4 m=modelViewMatrix*vec4(position,1.);m.z+=min(.37,abs(m.z)*.07);gl_Position=projectionMatrix*m;gl_PointSize=clamp(2450./max(1.,-m.z),18.,480.);}',
      fragmentShader:'void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.56,.18,.57*pow(max(0.,1.-d),3.));}'
    }));scene.add(lights);
  }
  const shade=new Batch();
  for(const [,x,z,s] of w.objects)shade.ell(x,ground(x,z)+.058,z,s*1.67,.044,s*1.3,'#12201a');
  shade.mesh(scene,new T.MeshBasicMaterial({transparent:true,opacity:.19,depthWrite:false}),false,false);
  land.mesh(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),!eco,true);
  light.mesh(scene,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false);
  const water=new T.Mesh(new T.PlaneGeometry(300,300),new T.ShaderMaterial({uniforms:{time:clock,ink:{value:new T.Color(t.water)},haze:{value:new T.Color(t.horizon)}},
    vertexShader:'varying vec3 point;void main(){vec4 p=modelMatrix*vec4(position,1.);point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 point;uniform vec3 ink,haze;uniform float time;void main(){
      vec3 ray=normalize(point-cameraPosition);float d=length(point-cameraPosition);
      float glint=pow(max(0.,dot(normalize(ray.xz),normalize(vec2(.45,-1.)))),35.);
      float line=sin(3.*point.z+time+sin(.5*point.x+time*.2))+cos(1.7*point.x-time*.6);
      vec3 c=mix(ink,haze,smoothstep(24.,116.,d))+.065*line*ink+vec3(1.,.67,.35)*glint*(.08+.44*smoothstep(.52,1.8,line));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}));
  water.rotation.x=-Math.PI/2;water.position.y=-1.37;scene.add(water);
  const dots=[],col=[];
  for(let i=0;i<(eco?155:420);i++){
    const x=r()*58-29,z=r()*58-29;
    dots.push(x,ground(x,z)+r()*6+.2,z);col.push(...new T.Color(i%3?t.moon:t.bloom).toArray());
  }
  if(night)for(let i=0;i<620;i++){
    const a=r()*TAU,h=.2+r()*.8,d=Math.sqrt(1-h*h)*135;
    dots.push(Math.cos(a)*d,h*135,Math.sin(a)*d);col.push(.8,.9,1);
  }
  const cloud=new T.BufferGeometry();
  cloud.setAttribute('position',new T.Float32BufferAttribute(dots,3));cloud.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const dust=new T.Points(cloud,new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 lum;void main(){lum=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(126./max(1.,-p.z),2.4,16.);}',
    fragmentShader:'varying vec3 lum;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(lum,1.-smoothstep(0.,1.,d));}'
  }));
  scene.add(dust);
  scene.add(new T.HemisphereLight(night?'#c1defa':'#ffeaba','#978682',night?1.45:1.74));
  const key=new T.DirectionalLight(night?'#e4f5ff':'#fff0b7',night?1.83:2.08);
  key.position.set(-21,29,19);key.castShadow=!eco;
  if(!eco){
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:.5,far:119});
    key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.081;key.shadow.bias=-.0006;
  }
  scene.add(key);
  return {scene,sky,dust,clock};
}

function add(parent,tag,name,txt){
  const n=document.createElement(tag);if(name)n.className=name;
  if(txt!=null)n.textContent=txt;parent.append(n);return n;
}
function btn(parent,text,run,cls=''){
  const b=add(parent,'button',cls,text);b.type='button';b.onclick=run;return b;
}
export class WorldPortal{
  constructor(app,{send,quiet,wake}){
    this.app=app;this.send=send;this.quiet=quiet;this.wake=wake;
    this.keys=new Set();this.installed=[];this.open=false;this.native=false;
    this.panel=add(document.body,'div','worldPortal');this.panel.hidden=true;
    this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-modal','true');
    this.panel.setAttribute('aria-label','山谷绘卷 · 异境');this.panel.tabIndex=-1;
    document.getElementById('mapPortal').onclick=()=>this.show();
    const drag=this.panel;
    drag.onpointerdown=e=>{
      if(!this.space||e.target!==drag)return;
      this.origin=[e.clientX,e.clientY];drag.setPointerCapture(e.pointerId);
    };
    drag.onpointermove=e=>{
      if(!this.origin||!this.space)return;
      this.yaw-=(e.clientX-this.origin[0])*.005;
      this.pitch=clamp(this.pitch-(e.clientY-this.origin[1])*.004,-1.28,1.21);
      this.origin=[e.clientX,e.clientY];this.dirty=true;
    };
    drag.onpointerup=drag.onpointercancel=drag.onlostpointercapture=()=>this.origin=null;
    this.blur=()=>{this.keys.clear();this.origin=null;this.last=0;};
    window.addEventListener('blur',this.blur);
  }
  show(){
    const a=this.app,p=a.park;
    a.worldMap.close();
    if(a.inReplay||a.preview||a.leisure?.activeMode||a.coach?.active||a.inBreak&&a.restLeft<=10000){
      p.events.notice?.('请先结束当前活动，或等下次休息再来');return;
    }
    p.cancelWarp();p.stopCinematic('portal');p.stopWeekTour();p.companion?.manualWalk?.();p.keys.clear();
    p.cancelFlightWork();this.open=true;this.pending=null;this.quiet();
    this.panel.hidden=false;document.body.classList.add('atPortal');
    document.getElementById('hud').inert=true;
    this.menu();this.send('world|list');
  }
  receive(msg){
    if(!this.open)return;
    if(msg.error){if(this.note)this.note.textContent=msg.error;return;}
    if(msg.preview){this.preview(msg.preview,msg.key);return;}
    if(Array.isArray(msg.items)){
      this.native=true;this.installed=[];
      for(const item of msg.items)try{
        if(/^[0-9a-f]{64}$/.test(item.key))this.installed.push({key:item.key,w:parseWorld(item.raw)});
      }catch{}
      if(!this.space)this.menu();
    }
  }
  preview(raw,key){
    try{this.pending={w:parseWorld(raw),key};this.menu('检查后可先进入预览，满意再安装。');}
    catch{this.pending=null;this.menu('无法载入。请选择符合森时异境 v1 格式的 JSON 文件。');}
  }
  menu(notice){
    this.release();
    const layer=this.panel;layer.replaceChildren();layer.classList.remove('worldView');
    const sheet=add(layer,'section','portalSheet');
    const head=add(sheet,'div','portalHead');
    add(head,'small',null,'森时　/　山谷绘卷');
    this.time=add(head,'b','worldClock',this.app.inBreak?document.getElementById('clock').textContent:'');this.time.hidden=!this.app.inBreak;
    const quit=btn(head,'返回山谷',()=>this.leave());
    add(sheet,'h1',null,'穿越异境');
    add(sheet,'p',null,'选择一片想去的天地。回来时，你仍在出发的地方。');
    const list=add(sheet,'div','worldCards');
    const tile=(w,key,pending=false)=>{
      const card=add(list,'article','worldCard theme-'+w.theme);
      const place=btn(card,'',()=>this.enter(w,pending),'worldArt');
      place.setAttribute('aria-label',(pending?'预览':'进入')+w.name);
      const graphic=add(place,'canvas');graphic.width=520;graphic.height=166;
      paintPostcard(graphic,w);
      const description=add(place,'span','worldCardTitle');
      add(description,'b',null,w.name);add(description,'small',null,pending?'预览 ↗':key?'已安装 ↗':'去看看 ↗');
      add(place,'span','worldDesc',w.caption);
      if(pending){
        const row=add(card,'div','worldRow');
        btn(row,'取消',()=>{this.pending=null;this.menu()});
        btn(row,this.native?'安装异境':'本次使用',()=>{
          this.pending=null;
          if(this.native)this.send('world|install|'+key);
          else{this.installed=[{w,key},...this.installed.filter(v=>v.key!==key)].slice(0,12);this.menu('已添加到本次漫步。');}
        },'gold');
      }else if(key){
        const row=add(card,'div','worldRow');
        btn(row,'移除',()=>{
          row.replaceChildren();
          btn(row,'取消',()=>this.menu());
          btn(row,'确认移除',()=>{
            if(this.native)this.send('world|remove|'+key);
            else{this.installed=this.installed.filter(v=>v.key!==key);this.menu();}
          },'gold');
        });
      }
    };
    if(this.pending)tile(this.pending.w,this.pending.key,true);
    for(const w of nativeWorlds)tile(w);
    for(const {w,key} of this.installed)tile(w,key);
    const foot=add(sheet,'div','portalFoot');
    const file=add(foot,'input');file.type='file';file.hidden=true;file.accept='.json';
    file.onchange=async()=>{
      const selected=file.files?.[0];if(!selected)return;
      if(selected.size>32768){this.note.textContent='文件不能超过 32 KB。';return;}
      try{const raw=await selected.text();if(this.open&&!this.space)this.preview(raw,'web-'+Date.now());}
      catch{this.menu('没有读到文件，请重新选择。');}
    };
    btn(foot,'＋ 导入异境',()=>this.native?this.send('world|import'):file.click());
    this.note=add(foot,'small',null,notice||(this.native?'仅安装本机 JSON 数据包，最多 12 份。':'支持本地 JSON，浏览器版只保留到本次漫步结束。'));
    quit.focus({preventScroll:true});
  }
  enter(w,preview){
    this.release();this.blur();this.world=w;
    this.cam=new T.PerspectiveCamera(63,1,.07,275);this.cam.rotation.order='YXZ';
    this.pos=this.cam.position;
    this.ground=(x,z)=>hill(x,z,w.seed%37);
    this.space=landscape(w,this.ground,this.app.park.quality===1);
    this.app.park.shadows(true);
    this.sites=w.objects.filter(o=>o[4]);this.anchor=-1;
    this.fly=false;this.yaw=0;this.pitch=.097;
    this.pos.set(0,this.ground(0,18)+2.17,18);
    this.height=1.76;this.dirty=true;
    this.panel.replaceChildren();this.panel.classList.add('worldView');
    const row=add(this.panel,'div','otherBar');
    const name=add(row,'div','worldLabel');
    add(name,'b',null,w.name);this.detail=add(name,'small',null,preview?'预览中 · 返回后安装':'异境 · '+themes[w.theme].name);
    this.time=add(row,'b','worldClock',this.app.inBreak?document.getElementById('clock').textContent:'');this.time.hidden=!this.app.inBreak;
    btn(row,'换一处',()=>this.menu());btn(row,'回山谷',()=>this.leave(),'gold');
    const bar=add(this.panel,'div','otherBottom');
    this.tip=add(bar,'small',null,'WASD 移动　拖动环视　F 起降　空格上升　Shift 下降');
    const ops=add(bar,'div','worldRow');
    this.air=btn(ops,'飞起来',()=>this.lift());
    btn(ops,'下个地标',()=>this.visit());
    btn(ops,'回起点',()=>this.enter(w,preview));
    this.panel.focus({preventScroll:true});
  }
  visit(){
    this.anchor=(this.anchor+1)%this.sites.length;
    const [kind,x,z,s,name]=this.sites[this.anchor];
    const gap=(kind==='beacon'?17:kind==='shrine'?11:8)*s;
    const side=z>12?-1:1;
    this.pos.set(x,0,z+side*gap);this.yaw=side>0?0:Math.PI;
    this.height=kind==='beacon'?6:3.1;this.fly=true;
    this.pos.y=Math.max(this.ground(this.pos.x,this.pos.z),.1)+this.height;
    this.pitch=Math.atan2(this.ground(x,z)+(kind==='beacon'?6:kind==='shrine'?2.8:1.6)*s-this.pos.y,gap);
    this.detail.textContent=name+'　'+(this.anchor+1)+' / '+this.sites.length;
    this.air.textContent='落地';this.dirty=true;
  }
  free(x,z){
    if(Math.hypot(x,z)>23.5||this.ground(x,z)<-1)return false;
    return !this.world.objects.some(([kind,a,b,s])=>{
      const radius=({pine:.53,beacon:2.25,shrine:3.06,stone:1.6,arch:0,blossom:.51,lantern:.53,crystal:1.18})[kind]*s;
      return kind==='arch'?Math.abs(Math.abs(x-a)-1.91*s)<.5&&Math.abs(b-z)<.62:Math.hypot(x-a,z-b)<radius+.1;
    });
  }
  lift(){
    if(this.fly&&!this.free(this.pos.x,this.pos.z)){this.detail.textContent='请移向空地再落下';return;}
    this.fly=!this.fly;this.height=this.fly?9:1.76;
    this.air.textContent=this.fly?'落地':'飞起来';this.pitch=this.fly?-.185:.06;
    this.detail.textContent=this.fly?'从空中看 · '+this.world.name:'沿小径慢慢走';this.dirty=true;
  }
  key(e){
    if(!this.open)return false;
    const code=e.code;
    if(code==='Tab'){
      const list=Array.from(this.panel.querySelectorAll('button'));const n=list.indexOf(document.activeElement);
      if(n<0||n===0&&e.shiftKey||n===list.length-1&&!e.shiftKey){
        e.preventDefault();(e.shiftKey?list.at(-1):list[0])?.focus();
      }
      return true;
    }
    if(code==='Escape'){e.preventDefault();if(!e.repeat)this.space&&this.pending?this.menu():this.leave();return true;}
    if(this.space&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
      if(code==='Space'&&e.target.tagName==='BUTTON')return true;
      if(code==='KeyF'&&!e.repeat)this.lift();
      if(code==='KeyE'&&!e.repeat)this.visit();
      if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(code)){
        e.preventDefault();this.keys.add(code);
      }
    }
    return true;
  }
  tick(now){
    if(!this.space)return;
    const p=this.app.park,dt=this.last?Math.min(.062,(now-this.last)/1000):0;
    if(this.last&&now-this.last<1000/(p.quality===1?23:p.soft?30:48)-1)return;
    this.last=now;
    const k=this.keys,pos=this.pos;
    this.yaw+=dt*1.45*(Number(k.has('ArrowLeft'))-Number(k.has('ArrowRight')));
    this.pitch=clamp(this.pitch+dt*(Number(k.has('ArrowUp'))-Number(k.has('ArrowDown'))),-1.28,1.21);
    const u=Number(k.has('KeyW'))-Number(k.has('KeyS')),v=Number(k.has('KeyD'))-Number(k.has('KeyA'));
    const step=dt*(this.fly?10:4.7)/Math.max(1,Math.hypot(u,v)),sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    const x=pos.x+(v*cos-u*sin)*step,z=pos.z-(u*cos+v*sin)*step;
    if(this.fly?Math.hypot(x,z)<50:this.free(x,z)){pos.x=x;pos.z=z;}
    if(this.fly)this.height=clamp(this.height+dt*8*(Number(k.has('Space'))-Number(k.has('ShiftLeft')||k.has('ShiftRight'))),3,32);
    const desired=this.fly?Math.max(.1,this.ground(pos.x,pos.z))+this.height:this.ground(pos.x,pos.z)+1.76;
    pos.y+=(desired-pos.y)*(1-Math.exp(-dt*6.8));
    this.cam.rotation.set(this.pitch,this.yaw,0,'YXZ');
    const aspect=p.canvas.clientWidth/Math.max(1,p.canvas.clientHeight);
    if(this.cam.aspect!==aspect){this.cam.aspect=aspect;this.cam.updateProjectionMatrix();this.dirty=true;}
    if(p.soft&&!this.dirty&&!k.size&&Math.abs(desired-pos.y)<.003)return;
    const s=this.space;
    if(!p.soft){s.clock.value+=dt;s.dust.position.y=Math.sin(s.clock.value*.87)*.47;s.dust.position.x=Math.cos(s.clock.value*.4)*.5;}
    s.sky.position.copy(pos);
    const prev=p.renderer.toneMappingExposure;
    try{p.renderer.toneMappingExposure=1.08;p.renderer.render(s.scene,this.cam);}
    finally{p.renderer.toneMappingExposure=prev;}
    this.dirty=false;
  }
  release(){
    this.blur();
    if(!this.space)return;
    this.space.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.shadow?.dispose();});
    this.space.scene.clear();this.space=null;this.world=null;this.time=null;
  }
  leave(){
    if(!this.open)return;
    this.open=false;this.release();this.pending=null;
    this.panel.hidden=true;this.panel.replaceChildren();
    document.body.classList.remove('atPortal');document.getElementById('hud').inert=false;
    const p=this.app.park;p?.keys.clear();p?.shadows(true);p?.markDirty();
    document.getElementById('scene').focus({preventScroll:true});this.wake();
  }
  dispose(){this.leave();this.panel.remove();window.removeEventListener('blur',this.blur);}
}
function paintPostcard(canvas,w){
  const ctx=canvas.getContext('2d'),t=themes[w.theme],r=random(w.seed);
  const grad=ctx.createLinearGradient(0,0,0,166);grad.addColorStop(0,t.top);grad.addColorStop(.76,t.horizon);grad.addColorStop(1,t.water);
  ctx.fillStyle=grad;ctx.fillRect(0,0,520,166);
  ctx.fillStyle=t.moon;ctx.beginPath();ctx.arc(362,60,29,0,TAU);ctx.fill();
  for(let i=0;i<3;i++){
    ctx.fillStyle=i===2?t.ink:i===1?t.hill:t.water;ctx.globalAlpha=.45+.24*i;
    ctx.beginPath();ctx.moveTo(0,166);
    for(let j=0;j<=20;j++)ctx.lineTo(j*26,83+i*26+Math.sin(j*.8+i)*25-40*r());
    ctx.lineTo(520,166);ctx.closePath();ctx.fill();
  }
  ctx.fillStyle=t.ink;ctx.strokeStyle=t.ink;ctx.lineWidth=6;
  if(w.objects.some(o=>o[0]==='beacon')){
    ctx.beginPath();ctx.moveTo(117,145);ctx.lineTo(124,60);ctx.lineTo(147,60);ctx.lineTo(154,145);ctx.fill();
    ctx.fillRect(114,58,43,7);ctx.fillRect(121,37,29,25);ctx.fillStyle=t.moon;ctx.fillRect(126,41,19,14);
    ctx.fillStyle=t.ink;ctx.beginPath();ctx.moveTo(110,37);ctx.lineTo(135,16);ctx.lineTo(160,37);ctx.fill();
  }else{
    ctx.fillRect(130,62,7,73);ctx.fillRect(205,62,7,73);ctx.fillRect(118,74,105,6);
    ctx.beginPath();ctx.moveTo(93,40);ctx.quadraticCurveTo(173,78,249,40);ctx.lineTo(233,60);ctx.lineTo(109,60);ctx.fill();
  }
}

