// SPDX-License-Identifier: MPL-2.0
// 异境 v1/v2：只允许已知构件和有界数值。外部数据不进入资源路径、着色器或 HTML。
import * as T from './three.module.min.js';
import {Batch,TAU,tint,tone} from './geometry.js';
import {random,clamp,smooth} from './atlas.js';
import {L} from './walklang.js';

const themes={
  tide:{name:'星潮',top:'#101439',horizon:'#8ccfd1',water:'#1a5477',hill:'#385d75',lawn:'#448283',leaf:'#479e96',moon:'#fff1be',bloom:'#ffbd90',ink:'#1b3941'},
  dawn:{name:'杏霞',top:'#6778af',horizon:'#ffd6a1',water:'#917a94',hill:'#a37985',lawn:'#9aa46d',leaf:'#eca843',moon:'#ffffc7',bloom:'#ff9470',ink:'#70423e'},
  mist:{name:'青岚',top:'#719ea3',horizon:'#f4ecbc',water:'#5daca4',hill:'#729f92',lawn:'#9fba6d',leaf:'#629568',moon:'#fff2c9',bloom:'#f1a7ac',ink:'#334d49'}
};
// 预算表示预先约定的构件开销。名称、材质、颜色均不能转为资源名或着色器。
const materials={
  jade:{wood:'#214758',roof:'#295763',stone:'#d3e0d4',gold:'#f1c37d',pillars:'#79403c',bamboo:'#599780',lotus:'#ffb1a4'},
  lacquer:{wood:'#552d35',roof:'#272538',stone:'#edcfb0',gold:'#ffd771',pillars:'#bc4031',bamboo:'#54744a',lotus:'#fc806f'},
  porcelain:{wood:'#365381',roof:'#284879',stone:'#e8eee7',gold:'#e6bd80',pillars:'#f8eed8',bamboo:'#3d9385',lotus:'#d1d4ff'}
};
const price={shrine:16,moon:10,beacon:8,blossom:7,bamboo:5,lotus:5,arch:3,pine:2,lantern:2,crystal:2,stone:1};
const safeText=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&
  !/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|[a-z][a-z0-9+.-]*\s*:|[\\/]{2}|\.\.[\\/]/iu.test(s);
const num=(n,r)=>Number.isFinite(n)&&Math.abs(n)<=r;
export function worldBudget(w){
  let marks=0,large=0,points=0;
  for(const o of w.objects){
    if(o.length===5)marks++;
    if(price[o[0]]>=7)large++;
    points+=price[o[0]];
  }
  return {marks,large,points};
}
export function parseWorld(raw){
  if(typeof raw!=='string'||raw.length>32768||new TextEncoder().encode(raw).length>32768)throw Error(L('文件超过 32 KiB。','Map exceeds 32 KiB.'));
  const w=JSON.parse(raw),v2=w?.version===2,keys=['format','version','name','caption','theme','seed','objects'];
  if(v2)keys.push('author','material');
  // 只允许顶层对象。不允许重复字段（包括使用 Unicode 转义的同名字段）。
  const fields=new Set();
  for(const m of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*(:)?/gu)){
    if(!m[1])continue;
    const k=JSON.parse(m[0].slice(0,-1));
    if(!keys.includes(k)||fields.has(k))throw Error(L('字段未知或重复。','Unknown or duplicate field.'));
    fields.add(k);
  }
  if(!w||w.format!=='forestime-world'||(!v2&&w.version!==1)||fields.size!==keys.length||!keys.every(k=>Object.hasOwn(w,k))||
    !safeText(w.name,20)||!safeText(w.caption,60)||typeof w.theme!=='string'||!Object.hasOwn(themes,w.theme)||
    !Number.isSafeInteger(w.seed)||!num(w.seed,10000000)||!Array.isArray(w.objects)||!w.objects.length||w.objects.length>64)
    throw Error(L('请检查版本、世界名称、主题和构件数。','Check the version, map name, theme and number of objects.'));
  if(v2&&(!safeText(w.author,24)||!/^[\p{L}\p{Nd}· _-]+$/u.test(w.author)||typeof w.material!=='string'||!Object.hasOwn(materials,w.material)))
    throw Error(L('请检查署名与材质模板。','Check the author and material preset.'));
  for(const o of w.objects){
    if(!Array.isArray(o)||o.length<4||o.length>5||typeof o[0]!=='string'||!Object.hasOwn(price,o[0])||
       !v2&&['moon','lotus','bamboo'].includes(o[0])||!num(o[1],26)||!num(o[2],26)||!num(o[3],1.65)||o[3]<.45||
       o[1]**2+o[2]**2>676||o[1]**2+(o[2]-18)**2<16||o.length===5&&!safeText(o[4],18))
      throw Error(L('请检查构件类型、位置、缩放和地标名。','Check object type, position, scale and landmark name.'));
  }
  const {marks,large,points}=worldBudget(w);
  if(marks<1||marks>8||large>12)throw Error(L('需要 1–8 处命名地标，复杂构件最多 12 个。','Use 1–8 landmarks and at most 12 large objects.'));
  if(v2&&points>160)throw Error(L('构件预算超出 160 点。','Object budget exceeds 160 points.'));
  return w;
}
// 随包示例使用和本地导入相同的读取与绘制流程，试游不写入安装目录。
const moonStudio={
  "format": "forestime-world",
  "version": 2,
  "name": "月过竹庭",
  "author": "森时工坊",
  "caption": "月色穿过石环，竹影落在水上。沿灯而行，在亭前听一会儿风。",
  "theme": "tide",
  "material": "jade",
  "seed": 812,
  "objects": [
    ["moon",0,7,1.14,"望月门"],
    ["lotus",-4.2,3.2,1.3,"碧水浮灯"],
    ["shrine",0,-8.1,1.2,"听竹亭"],
    ["blossom",8,-2.6,1.39,"花下听潮"],
    ["lantern",-2.1,13,0.93],
    ["lantern",2.1,13,0.93],
    ["lantern",-2.3,0,0.84],
    ["lantern",2.3,0,0.84],
    ["lantern",-2.8,-4.4,1.06],
    ["lantern",2.8,-4.4,1.06],
    ["stone",-3.4,7.3,0.82],
    ["stone",3.6,6.7,1.07],
    ["stone",5.25,7.2,0.62],
    ["stone",-6.4,8.6,1.17],
    ["bamboo",-5.9,6.8,1.28],
    ["bamboo",6,6.5,1.45],
    ["bamboo",-4.8,10.6,1.34],
    ["bamboo",5.5,11.6,1.03],
    ["bamboo",7,9.8,0.94],
    ["bamboo",-9,3.8,0.93],
    ["bamboo",7,-10.4,1.42],
    ["bamboo",-4.7,-9,1.54],
    ["lotus",4.45,2,1.24],
    ["blossom",-8.1,-4.85,1.36],
    ["pine",11.7,1.1,1.26],
    ["pine",13.5,0,1.44],
    ["pine",-10,-8,1.16],
    ["pine",9.8,-7,1.36],
    ["pine",-5,-13.6,1.45],
    ["pine",4,-16,1.49],
    ["pine",-9,-10.5,1.16],
    ["crystal",-7,6.2,1.05],
    ["crystal",4.2,6.5,1.1]
  ]
};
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
  const [type,x,z,s]=o,y=ground(x,z),mat=t.mat;
  const wood=mat?.wood??t.ink,gold=mat?.gold??'#f3c773',roof=mat?.roof??(t.theme==='dawn'?'#593448':'#28506a');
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
    for(let j=0;j<3;j++)box(0,.1+j*.18,0,6.3-j*.53,.22,5.9-j*.53,mat?.stone??'#c6ae87');
    for(let a of [-2,2])for(let c of [-1.8,1.8]){
      pole(a,2.15,c,.168,3.9,.15,mat?.pillars??'#a44431');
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
      box(1.91*a,2.06,0,.45,4.8,.52,mat?.pillars??'#b5553d');box(a*1.91,.36,0,.68,1.1,.72,wood);
      box(a*1.91,3.88,0,.84,.28,.92,gold);lamp(a*2.45,3.57,0,.28);
    }
    box(0,3.38,0,4.95,.24,.32,'#9b4433');box(0,4.33,0,5.85,.38,.74,'#c76946');
    for(let j=-4;j<=4;j++)box(j*.73,4.65+.022*j*j,0,.79,.23,1.07,roof,[0,0,j*.059]);
    box(0,3.82,.22,.66,.98,.31,wood);lamp(0,3.84,.41,.145);
  }else if(type==='moon'){
    // 白石月洞门，两道石箍、金色细线、侧翼瓦檐。门内通行区域留空。
    const ring=(radius,zoff,width,h,depth,col)=>{
      for(let j=0;j<36;j++){
        const a=TAU*j/36,dx=radius*Math.cos(a),dy=2.08+radius*Math.sin(a);
        if(dy>.095)box(dx,dy,zoff,width,h,depth,col,[0,0,a]);
      }
    };
    ring(2.3,0,.43,.45,.65,mat.stone);
    ring(2.1,0,.12,.39,.73,roof);
    for(const side of [-1,1]){
      ring(2.41,.346*side,.045,.43,.048,gold);
      box(3.04*side,1.03,0,1.45,2.82,.52,mat.stone);
      box(3.04*side,.12,0,1.56,.45,.66,wood);
      for(let j=0;j<7;j++)box((2.48+j*.2)*side,2.5+.063*(j-2),0,.24,.17,.91,roof,[0,0,side*.23]);
      pole(3.71*side,1.54,0,.137,3.45,.137,wood,8);
      lamp(3.71*side,3.37,0,.22);
      pole(3.71*side,3.72,0,.42,.26,.02,roof,8);
      box(3.05*side,1.46,.294,.26,.26,.11,gold,[0,0,Math.PI/4]);
    }
  }else if(type==='bamboo'){
    // 每丛五竿。枝叶共用同一批次，远景无单独材质和动态纹理。
    for(let i=0;i<5;i++){
      const a=TAU*i/5,dx=Math.sin(a),dz=Math.cos(a),H=4.2+2.7*r(),hue=tone(mat.bamboo,.75+r()*.6);
      const point=u=>[x+s*dx*(.48+.65*u),y+s*(u*H-.32),z+s*dz*(.48+.65*u)];
      b.branch(point(0),point(1),.078*s,.039*s,hue,6);
      for(let j=1;j<=6;j++){
        const u=j/6,q=point(u);
        b.branch(point(u-.009),q,.094*s,.092*s,wood,5);
        if(j===1)continue;
        const angle=a+j*2.3,cs=Math.cos(angle),sn=Math.sin(angle);
        const tip=[q[0]+s*.58*cs,q[1]+s*.34,q[2]+s*.58*sn];
        b.branch(q,tip,.021*s,.01*s,hue,4);
        for(let k=-2;k<=2;k++){
          const turn=angle+k*.52,ex=Math.cos(turn)*s,ez=Math.sin(turn)*s;
          const from=[tip[0]-.126*ex,tip[1]-.06*s,tip[2]-.126*ez];
          const mid=[tip[0]+.35*ex,tip[1]+.16*s,tip[2]+.35*ez];
          const end=[tip[0]+ex*.87,tip[1]-s*(.034+.3*r()),tip[2]+ez*.87];
          b.quad(from,[mid[0]-.09*ez,mid[1],mid[2]+.09*ex],end,[mid[0]+.09*ez,mid[1]-.04*s,mid[2]-.09*ex],tint(hue,t.moon,r()*.34));
        }
      }
    }
  }else if(type==='lotus'){
    pole(0,.015,0,1.32,.79,1.53,mat.stone,16);
    pole(0,.415,0,1.53,.052,1.53,roof,16);
    pole(0,.46,0,1.41,.044,1.41,t.water,16);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      pole(.92*Math.cos(a),.49,.92*Math.sin(a),.39,.026,.39,tone(mat.bamboo,.9+.3*r()),9);
    }
    for(let i=0;i<14;i++){
      const a=i*TAU/7+.34*(i%2),d=i<7?.34:.2;
      b.ell(x+d*s*Math.sin(a),y+(i<7?.66:.83)*s,z+d*s*Math.cos(a),.16*s,.11*s,(i<7?.48:.35)*s,
        tint(mat.lotus,t.moon,i<7?.08:.33),[-(i<7?.34:.89),a,0]);
    }
    lamp(0,1.12,0,.125);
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
function landscape(w,ground,eco,scene){
  const t={...themes[w.theme],theme:w.theme,mat:materials[w.material]},night=w.theme==='tide',r=random(w.seed);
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
  const bodies=[];
  for(let i=0;i<70;i++){
    const a=i*2.4,d=19+r()*9,x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(Math.abs(x)<6||Math.hypot(x,z-18)<7)continue;
    const o=[i%4?'pine':'stone',x,z,.52+r()*.68];
    bodies.push(o);
    buildObject(land,light,o,ground,t,r);
  }
  const halos=[];
  for(const o of w.objects){
    buildObject(land,light,o,ground,t,r);
    const [kind,x,z,s]=o;
    if(kind==='beacon'||kind==='lantern')halos.push(x,ground(x,z)+(kind==='beacon'?11.34:2.28)*s,z);
    if(kind==='lotus')halos.push(x,ground(x,z)+1.12*s,z);
    if(kind==='moon')for(const side of [-1,1])halos.push(x+side*3.71*s,ground(x,z)+3.37*s,z);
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
  return {scene,sky,dust,clock,bodies:bodies.concat(w.objects)};
}

// 仅切换地标时计算取景。近处竹丛、门墙和树冠都要避让，保留没有遮挡时的正面机位。
const boxView={
  beacon:[2.25,15,6.6,17],shrine:[3.8,8,3.35,11.6],arch:[2.9,5.1,2.2,9],moon:[4,4.6,2.13,9.2],
  blossom:[3.1,6,3.3,8.5],pine:[1.76,7,3.2,9],bamboo:[1.95,7,3.25,8.5],
  lantern:[.66,3.2,1.9,5.3],crystal:[1.4,3.4,1.6,5.5],stone:[1.68,1.8,.62,4.5],lotus:[1.59,1.35,.66,3.35]
};
function frameStop(site,bodies,ground){
  const [type,x,z,size]=site,[,,center,radius]=boxView[type];
  const aim=ground(x,z)+center*size;
  const front=z>12?Math.PI:0,base=Math.max(2,radius*size);
  let best;
  for(const elevation of [0,3,7])for(const distance of [1,.86,1.25])for(let j=0;j<24;j++){
    const a=front+Math.ceil(j/2)*(j%2?1:-1)*TAU/24;
    const dx=Math.sin(a),dz=Math.cos(a),gap=base*distance;
    const cx=x+dx*gap,cz=z+dz*gap,cy=Math.max(.1,ground(cx,cz));
    const h=Math.min(31,Math.max(3,aim-cy+gap*(type==='lotus'?.57:.063))+elevation);
    const pitch=Math.atan2(aim-cy-h,gap);
    let score=j*.08+Math.abs(distance-1)*3+elevation*.48;
    if(Math.hypot(cx,cz)>47||best&&score>=best.score)continue;
    for(const o of bodies){
      if(o===site)continue;
      const [kind,ox,oz,scale]=o,[width,high]=boxView[kind];
      const along=clamp((ox-x)*dx+(oz-z)*dz,0,gap),f=along/gap;
      const clearance=Math.hypot(x+along*dx-ox,z+along*dz-oz)-width*scale;
      const spread=Math.min(1.2,.28+gap*.074*(1-f));
      if(clearance>spread)continue;
      if(aim+(cy+h-aim)*f>ground(ox,oz)+high*scale+spread)continue;
      score+=clearance<.1?28+f*16:2*(1-clearance/spread);
      if(best&&score>=best.score)break;
    }
    if(!best||score<best.score)best={score,cx,cz,y:cy+h,h,pitch,a};
  }
  return best;
}

function add(parent,tag,name,txt){
  const n=document.createElement(tag);if(name)n.className=name;
  if(txt!=null)n.textContent=txt;parent.append(n);return n;
}
function btn(parent,text,run,cls=''){
  const b=add(parent,'button',cls,text);b.type='button';b.onclick=run;return b;
}
const presetName=id=>({
  jade:L('青玉','Jade'),lacquer:L('朱漆','Lacquer'),porcelain:L('青花','Porcelain')
})[id]||L('原色','Classic');
const themeName=id=>({mist:L('青岚','Mist'),dawn:L('杏霞','Dawn'),tide:L('星潮','Tide')})[id];
const readableSize=n=>n<1024?n+' B':(n/1024).toFixed(1)+' KiB';
const te=new TextEncoder();
const demoJSON=JSON.stringify(moonStudio);
const byteSize=w=>te.encode(JSON.stringify(w)).length;
function paintPlan(canvas,w){
  const g=canvas.getContext('2d'),t=themes[w.theme];
  g.fillStyle=t.water;g.fillRect(0,0,240,240);
  g.beginPath();
  for(let i=0;i<120;i++){
    const a=TAU*i/120,d=114+2.7*Math.cos(6*a)+2.2*Math.sin(5*a+w.seed);
    g.lineTo(120+d*Math.cos(a),120+d*Math.sin(a));
  }
  g.fillStyle=t.hill;g.fill();
  g.strokeStyle='#ffedb18c';g.lineWidth=1.5;g.stroke();
  g.beginPath();g.moveTo(120,192);g.setLineDash([4,5]);
  for(const o of w.objects)if(o.length===5)g.lineTo(120+4*o[1],120+4*o[2]);
  g.stroke();g.setLineDash([]);
  for(const [type,x,z,s,n] of w.objects){
    if(n)continue;
    g.fillStyle=['pine','bamboo','blossom'].includes(type)?t.ink:t.moon;
    g.beginPath();g.arc(120+4*x,120+4*z,s*2.5,0,TAU);g.fill();
  }
  let i=0;
  for(const [,x,z,,title] of w.objects){
    if(!title)continue;
    g.fillStyle='#ffe2a5';g.beginPath();g.arc(120+4*x,120+4*z,10.5,0,TAU);g.fill();
    g.font='bold 14px Segoe UI';g.textAlign='center';g.fillStyle='#1e3739';g.fillText(++i,120+4*x,125+4*z);
  }
  g.beginPath();g.moveTo(120,182);g.lineTo(128,199);g.lineTo(120,195);g.lineTo(112,199);
  g.fillStyle='#fffbec';g.fill();
}
export class WorldPortal{
  constructor(app,{send,quiet,wake}){
    this.app=app;this.send=send;this.quiet=quiet;this.wake=wake;
    this.keys=new Set();this.installed=[];this.open=false;this.native=false;
    this.panel=add(document.body,'div','worldPortal');this.panel.hidden=true;
    this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-modal','true');
    this.panel.setAttribute('aria-label',L('山谷绘卷 · 异境','Valley map · Other worlds'));this.panel.tabIndex=-1;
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
      p.events.notice?.(L('请先结束当前活动，或等下次休息再来','Finish this activity first or try again next break.'));return;
    }
    p.cancelWarp();p.stopCinematic('portal');p.stopWeekTour();p.companion?.manualWalk?.();p.keys.clear();
    p.cancelFlightWork();this.open=true;this.pending=null;this.quiet();
    this.panel.hidden=false;document.body.classList.add('atPortal');
    document.getElementById('hud').inert=true;
    this.menu();this.send('world|list');
  }
  receive(msg){
    if(!this.open)return;
    if(msg.error){
      // 保留已安装的清单。错误与损坏不应使说明卡或确认按钮继续指向旧的预览。
      this.pending=null;
      if(!this.space)this.menu(L(msg.error,'Cannot open the world. Check the JSON, file integrity and space. Max 32 KiB and 160 points for v2.'));
      return;
    }
    if(msg.preview){if(!this.space)this.preview(msg.preview,msg.key);return;}
    if(Array.isArray(msg.items)){
      this.native=true;this.installed=[];
      this.undoKey=/^[a-f0-9]{64}$/.test(msg.undo)?msg.undo:null;
      for(const item of msg.items){
        if(!/^[0-9a-f]{64}$/.test(item.key)||this.installed.length>=12)continue;
        const invalid={key:item.key,disabled:true,invalid:true,name:L('无法读取的异境','Unreadable world')};
        try{
          if(item.invalid)this.installed.push(invalid);
          else if(item.disabled)this.installed.push({key:item.key,disabled:true,bytes:item.bytes,
            name:safeText(item.name,20)?item.name:invalid.name});
          else this.installed.push({key:item.key,w:parseWorld(item.raw),bytes:te.encode(item.raw).length});
        }catch{this.installed.push(invalid);}
      }
      if(!this.space)this.menu();
    }
  }
  discard(){
    if(this.native&&this.pending&&!this.pending.sample)this.send('world|cancel');
    this.pending=null;
  }
  preview(raw,key,sample=false){
    try{
      if(this.native&&!sample&&!/^[a-f0-9]{64}$/.test(key))throw Error();
      const w=parseWorld(raw);
      this.pending={w,key,sample,bytes:te.encode(raw).length,raw};
      this.menu(sample?L('切换材质，再点「试游」或地标。示例不会占用安装位置。','Choose a material, then explore or pick a landmark. The sample uses no installation slot.'):
        this.native?L('先试游，再决定是否安装。','Explore before installing.'):L('预览后可添加至本次漫步。','After preview, you can keep the map for this walk.'));
    }catch(e){
      if(this.native)this.send('world|cancel');
      this.pending=null;
      this.menu(e instanceof SyntaxError||!e.message?L('无法读取。请选择森时异境 JSON 文件。','Choose a valid Forestime world JSON file.'):e.message);
    }
  }
  openScene(w,preview=false,index=-1){
    try{
      this.enter(w,preview);
      if(index>=0){this.anchor=index-1;this.visit();}
    }catch{
      this.leave();
      this.app.park.events.notice?.(L('场景载入失败，已回到山谷。','Unable to open this world. Back in the valley.'));
    }
  }
  menu(notice){
    this.release();
    const layer=this.panel;layer.replaceChildren();layer.classList.remove('worldView');
    const sheet=add(layer,'section','portalSheet');
    const head=add(sheet,'div','portalHead');
    add(head,'small',null,L('森时　/　山谷绘卷','FORESTIME  /  VALLEY MAP'));
    this.time=add(head,'b','worldClock',this.app.inBreak?document.getElementById('clock').textContent:'');this.time.hidden=!this.app.inBreak;
    const quit=btn(head,L('返回山谷','Return to valley'),()=>this.leave());
    add(sheet,'h1',null,L('穿越异境','Other worlds'));
    const foot=add(sheet,'div','portalFoot');
    const file=add(foot,'input');file.type='file';file.hidden=true;file.accept='.json';
    file.onchange=async()=>{
      const selected=file.files?.[0];if(!selected)return;
      this.discard();
      if(selected.size>32768||!/\.json$/i.test(selected.name)){
        this.menu(L('请选择不超过 32 KiB 的 .json 文件。','Select a .json file no larger than 32 KiB.'));return;
      }
      try{
        const raw=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
        if(this.open&&!this.space&&file.isConnected)this.preview(raw,'web-'+Date.now());
      }catch{if(file.isConnected)this.menu(L('文件读取失败，请检查 UTF-8 编码。','Cannot read the file. Check UTF-8 encoding.'));}
    };
    btn(foot,L('＋ 导入异境','+ Import world'),()=>{
      if(this.native){this.discard();this.menu();this.send('world|import');}else file.click();
    },'portalImport');
    btn(foot,L('试游示例','Try sample'),()=>{this.discard();this.preview(demoJSON,'example',true);});
    if(!this.native&&this.removed&&this.installed.length<12){
      btn(foot,L('撤销上次移除','Undo removal'),()=>{
        const item=this.removed;
        if(!item||this.installed.some(x=>x.key===item.key||x.raw===item.raw))return;
        this.installed.push(item);this.removed=null;this.menu();
      });
    }
    if(this.native&&this.undoKey){
      const undo=this.undoKey;
      const restore=btn(foot,L('撤销上次移除','Undo removal'),()=>{if(this.undoKey===undo)this.send('world|undo|'+undo);});
      restore.disabled=this.installed.length>=12;
      restore.title=L('仅本次漫步可恢复上一个有效文件','Restore the last valid removal during this walk')+' · #'+undo.slice(0,8);
    }
    const n=this.installed.length;
    const bytes=this.installed.reduce((a,v)=>a+(Number.isInteger(v.bytes)?v.bytes:0),0);
    add(foot,'small','portalCount',(this.native?L('本机 ','Installed '):L('本次漫步 ','This walk '))+n+'/12  ·  '+readableSize(bytes)+
      (this.installed.some(v=>v.invalid)?L('（不含损坏）',' (excl. invalid)'):''));
    this.note=add(sheet,'small','worldStatus',notice||L('仅使用内置构件。导入不会运行脚本或连接网络。','Built-in parts only. Imported maps run no scripts and use no network.'));
    this.note.setAttribute('role','status');
    const list=add(sheet,'div','worldCards');
    const tile=(w,key,pending=false,bytes=byteSize(w))=>{
      const sample=pending&&this.pending.sample;
      const card=add(list,'article','worldCard theme-'+w.theme+(pending?' worldPending':''));
      const place=btn(card,'',()=>this.openScene(w,pending),'worldArt');
      place.setAttribute('aria-label',(pending?L('预览 ','Preview '):L('进入 ','Visit '))+w.name);
      const graphic=add(place,'canvas');graphic.width=520;graphic.height=166;
      paintPostcard(graphic,w);
      const description=add(place,'span','worldCardTitle');
      add(description,'b',null,sample?L(w.name,'Moonlit Bamboo'):w.name);
      add(description,'small',null,pending?L('预览 ↗','Preview ↗'):key?L('已安装 ↗','Installed ↗'):L('去看看 ↗','Explore ↗'));
      add(place,'span','worldDesc',sample?L(w.caption,'Walk through the moon gate and follow the lights to a quiet pavilion.'):w.caption);
      const info=add(card,'div','worldFacts');
      const src=sample?L('内置示例','Built-in sample'):pending?L('本地导入','Local file'):key?(this.native?L('本机副本','Local copy'):L('临时副本','Temporary')):L('森时内置','Built-in');
      add(info,'small',null,src+'  ·  v'+w.version+'  ·  '+themeName(w.theme)+' / '+presetName(w.material));
      if(key&&!sample){
        add(info,'small','worldAuthor',(w.author?L('文件署名（未核实） ','Unverified author · ')+w.author:L('文件未署名','Unsigned map'))+
          (/^[a-f0-9]{64}$/.test(key)?'  ·  #'+key.slice(0,8):''));
      }
      const {marks,large,points}=worldBudget(w);
      const limits=add(card,'div','worldLimits');
      add(limits,'small',null,readableSize(bytes)+' / 32 KiB  ·  '+w.objects.length+L('/64 构件','/64 objects')+
        '  ·  '+marks+L('/8 地标','/8 landmarks')+'  ·  '+large+L('/12 大型','/12 large'));
      if(w.version===2){
        const line=add(limits,'div','worldCost');
        const gauge=add(line,'meter');gauge.min=0;gauge.max=160;gauge.value=points;
        gauge.setAttribute('aria-label',L('构件预算','Object budget'));
        add(line,'small',null,points+L(' / 160 点',' / 160 pts'));
      }
      if(pending){
        const plan=add(card,'div','worldPlan');
        const plot=add(plan,'canvas');plot.width=240;plot.height=240;
        plot.setAttribute('aria-label',L('地标示意图 · 白色箭头为起点','Landmark map. The white arrow marks the start.'));
        paintPlan(plot,w);
        const stops=add(plan,'div','worldStops');
        add(stops,'small',null,L('地标速览　·　点选抵达','Jump to a landmark'));
        w.objects.filter(x=>x.length===5).forEach((o,i)=>{
          const label=sample?L(o[4],['Moon Gate','Lotus Lights','Bamboo Pavilion','Tidal Blossom'][i]):o[4];
          btn(stops,(i+1)+'　'+label,()=>this.openScene(w,true,i));
        });
        if(sample){
          const variants=add(info,'div','worldMaterials');
          variants.setAttribute('role','group');
          variants.setAttribute('aria-label',L('试换材质，仅本次有效','Try a material for this visit'));
          for(const material of Object.keys(materials)){
            const button=btn(variants,presetName(material),()=>{
              this.preview(JSON.stringify({...w,material}),'example',true);
              this.panel.querySelector('.worldMaterials [aria-pressed=true]')?.focus();
            });
            button.setAttribute('aria-pressed',String(w.material===material));
          }
        }
        const row=add(card,'div','worldRow');
        btn(row,L('取消','Cancel'),()=>{this.discard();this.menu()});
        btn(row,L('试游','Explore'),()=>this.openScene(w,true));
        if(!sample){
          const collision=this.installed.some(x=>x.key!==key&&(x.w?.name||x.name)===w.name);
          if(collision)add(info,'small','worldAuthor',L('本机有同名异境，安装会保留两份。请先核对署名与编号。','Same name, different map. Both will be kept. Check the author and ID.'));
          const install=btn(row,this.native?L('安装异境','Install'):L('本次使用','For this visit'),()=>{
            install.disabled=true;
            const raw=this.pending.raw;
            this.pending=null;
            if(this.native)this.send('world|install|'+key);
            else{this.installed.push({w,key,bytes,raw});this.menu(L('已添加到本次漫步。','Added for this walk.'));}
          },'gold');
          const duplicate=this.installed.some(x=>x.key===key||x.raw&&x.raw===this.pending.raw);
          if(duplicate||this.installed.length>=12){
            install.disabled=true;install.textContent=duplicate?L('已安装','Installed'):L('容量已满','Full');
          }
        }
      }else if(key){
        const row=add(card,'div','worldRow');
        if(this.native)btn(row,L('停用','Disable'),()=>this.send('world|disable|'+key));
        btn(row,L('移除','Remove'),()=>{
          row.replaceChildren();
          btn(row,L('取消','Cancel'),()=>this.menu());
          btn(row,L('确认移除','Confirm removal'),()=>{
            if(this.native)this.send('world|remove|'+key);
            else{this.removed=this.installed.find(v=>v.key===key);this.installed=this.installed.filter(v=>v.key!==key);this.menu();}
          },'gold');
        });
      }
    };
    if(this.pending)tile(this.pending.w,this.pending.key,true,this.pending.bytes);
    for(const w of nativeWorlds)tile(w);
    for(const item of this.installed){
      if(!item.disabled){tile(item.w,item.key,false,item.bytes);continue;}
      const card=add(list,'article','worldCard disabledWorld');
      add(card,'b',null,item.name);
      add(card,'p',null,item.invalid?L('文件无法通过检查，已隔离。','Invalid file. Cannot load.'):L('已停用 · 不加载场景','Disabled · Not loaded'));
      add(card,'small',null,L('本机副本','Local copy')+'  ·  #'+item.key.slice(0,8)+(item.bytes?'  ·  '+readableSize(item.bytes):''));
      const row=add(card,'div','worldRow');
      if(!item.invalid)btn(row,L('重新启用','Enable'),()=>this.send('world|enable|'+item.key));
      btn(row,L('移除','Remove'),()=>{
        row.replaceChildren();
        btn(row,L('取消','Cancel'),()=>this.menu());
        btn(row,L('确认移除','Confirm removal'),()=>this.send('world|remove|'+item.key),'gold');
      });
    }
    (this.pending?list.querySelector('.worldArt'):quit).focus({preventScroll:true});
  }
  enter(w,preview){
    this.release();this.blur();this.world=w;
    this.cam=new T.PerspectiveCamera(63,1,.07,275);this.cam.rotation.order='YXZ';
    this.pos=this.cam.position;
    this.ground=(x,z)=>hill(x,z,w.seed%37);
    // 先登记场景，以便构件生成过程中发生异常时也可逐项释放。
    this.space={scene:new T.Scene()};
    this.space=landscape(w,this.ground,this.app.park.quality===1,this.space.scene);
    this.app.park.shadows(true);
    this.sites=w.objects.filter(o=>o[4]);this.anchor=-1;
    this.fly=false;this.yaw=0;this.pitch=.097;
    this.pos.set(0,this.ground(0,18)+2.17,18);
    this.height=1.76;this.dirty=true;
    this.panel.replaceChildren();this.panel.classList.add('worldView');
    const row=add(this.panel,'div','otherBar');
    const name=add(row,'div','worldLabel');
    const isSample=this.pending?.sample&&preview;
    this.isSample=isSample;
    add(name,'b',null,isSample?L(w.name,'Moonlit Bamboo'):w.name);
    this.detail=add(name,'small',null,isSample?L('内置示例 · 本次试游','Sample · Temporary'):preview?
      (this.native?L('预览中 · 返回后安装','Preview · Go back to install'):L('预览中 · 仅本次有效','Preview · This walk only')):
      themeName(w.theme)+' · '+presetName(w.material));
    this.time=add(row,'b','worldClock',this.app.inBreak?document.getElementById('clock').textContent:'');this.time.hidden=!this.app.inBreak;
    btn(row,'换一处',()=>this.menu());btn(row,'回山谷',()=>this.leave(),'gold');
    const bar=add(this.panel,'div','otherBottom');
    this.tip=add(bar,'small',null,'WASD 移动　拖动环视　F 起降　空格上升　Shift 下降');
    const ops=add(bar,'div','worldRow');
    this.air=btn(ops,'飞起来',()=>this.lift());
    btn(ops,'下个地标',()=>this.visit());
    btn(ops,L('回起点','Start'),()=>this.openScene(w,preview));
    this.panel.focus({preventScroll:true});
  }
  visit(){
    this.anchor=(this.anchor+1)%this.sites.length;
    const name=this.sites[this.anchor][4];
    const frame=frameStop(this.sites[this.anchor],this.space.bodies,this.ground);
    this.pos.set(frame.cx,frame.y,frame.cz);this.yaw=frame.a;
    this.height=frame.h;this.fly=true;this.pitch=frame.pitch;
    const where=this.isSample?L(name,['Moon Gate','Lotus Lights','Bamboo Pavilion','Tidal Blossom'][this.anchor]):name;
    this.detail.textContent=where+'　'+(this.anchor+1)+' / '+this.sites.length;
    this.air.textContent=L('落地','Land');this.dirty=true;
  }
  free(x,z){
    if(Math.hypot(x,z)>23.5||this.ground(x,z)<-1)return false;
    return !this.world.objects.some(([kind,a,b,s])=>{
      if(kind==='moon')return Math.abs(z-b)<.48*s+.18&&Math.abs(x-a)<3.95*s+.1&&Math.abs(x-a)>1.16*s-.1;
      const radius=({bamboo:1.15,lotus:1.57,pine:.53,beacon:2.25,shrine:3.06,stone:1.6,arch:0,blossom:.51,lantern:.53,crystal:1.18})[kind]*s;
      return kind==='arch'?Math.abs(Math.abs(x-a)-1.91*s)<.5&&Math.abs(b-z)<.62:Math.hypot(x-a,z-b)<radius+.1;
    });
  }
  lift(){
    if(this.fly&&!this.free(this.pos.x,this.pos.z)){this.detail.textContent=L('请移向空地再落下','Move to an open spot to land');return;}
    this.fly=!this.fly;this.height=this.fly?9:1.76;
    this.air.textContent=this.fly?L('落地','Land'):L('飞起来','Fly');this.pitch=this.fly?-.185:.06;
    this.detail.textContent=this.fly?L('从空中看 · ','In flight · ')+(this.isSample?L(this.world.name,'Moonlit Bamboo'):this.world.name):L('沿小径慢慢走','Along the path');this.dirty=true;
  }
  key(e){
    if(!this.open)return false;
    const code=e.code;
    if(code==='Tab'){
      const list=Array.from(this.panel.querySelectorAll('button:not(:disabled)'));const n=list.indexOf(document.activeElement);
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
    this.space.scene.clear();this.space=null;this.world=null;this.time=null;this.sites=null;
    this.ground=null;this.cam=null;this.pos=null;this.detail=null;this.tip=null;this.air=null;
  }
  leave(){
    if(!this.open)return;
    this.open=false;this.release();this.discard();this.time=null;this.note=null;
    if(this.native)this.installed=[];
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
  if(w.objects.some(o=>o[0]==='moon')){
    ctx.lineWidth=11;ctx.beginPath();ctx.arc(146,106,52,0,TAU);ctx.stroke();
    ctx.fillRect(49,86,49,72);ctx.fillRect(193,86,47,72);
    ctx.fillStyle=t.moon;ctx.lineWidth=1.5;ctx.strokeStyle=t.moon;
    ctx.beginPath();ctx.arc(146,106,47,0,TAU);ctx.stroke();
    ctx.fillStyle=t.ink;ctx.strokeStyle=t.ink;ctx.lineWidth=3;
    for(let i=0;i<7;i++){
      const x=442+i*12,h=20+32*r();
      ctx.beginPath();ctx.moveTo(x,166);ctx.lineTo(x-28,h);ctx.stroke();
      for(let j=0;j<6;j++){
        const a=j%2?1:-1,u=x-28+j*4,v=h+j*13;
        ctx.beginPath();ctx.moveTo(u,v);ctx.quadraticCurveTo(u+a*16,v-18,u+a*34,v-7);ctx.lineTo(u,v+2);ctx.fill();
      }
    }
    ctx.fillStyle=t.moon;ctx.beginPath();ctx.arc(54,80,5,0,TAU);ctx.arc(235,80,5,0,TAU);ctx.fill();
  }else if(w.objects.some(o=>o[0]==='beacon')){
    ctx.beginPath();ctx.moveTo(117,145);ctx.lineTo(124,60);ctx.lineTo(147,60);ctx.lineTo(154,145);ctx.fill();
    ctx.fillRect(114,58,43,7);ctx.fillRect(121,37,29,25);ctx.fillStyle=t.moon;ctx.fillRect(126,41,19,14);
    ctx.fillStyle=t.ink;ctx.beginPath();ctx.moveTo(110,37);ctx.lineTo(135,16);ctx.lineTo(160,37);ctx.fill();
  }else{
    ctx.fillRect(130,62,7,73);ctx.fillRect(205,62,7,73);ctx.fillRect(118,74,105,6);
    ctx.beginPath();ctx.moveTo(93,40);ctx.quadraticCurveTo(173,78,249,40);ctx.lineTo(233,60);ctx.lineTo(109,60);ctx.fill();
  }
}

