// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch, TAU, rgb, tint, tone} from './geometry.js';

// 木纹沿最长的边排列。沿用批量几何的第四个属性，单独的材质负责解读。
export class Joinery extends Batch {
  box(x,y,z,w,h,d,c,rot,type){
    const start=this.w.length;
    super.box(x,y,z,w,h,d,c,rot);
    const axis=type??(h>w&&h>d?2:d>w?3:1);
    this.w.fill(axis,start);
    return this;
  }
  fabric(x,y,z,w,h,d,c,rot){return this.box(x,y,z,w,h,d,c,rot,4);}
  slate(x,y,z,w,h,d,c,rot){return this.box(x,y,z,w,h,d,c,rot,5);}
}
export const shade='#42271f',wood='#885035',honey='#c6804b',oak='#aa663d',cedar='#643a2a',
  ink='#232f32',deep='#153f3c',fern='#357560',gold='#d6a050',paper='#f9e2b5',clay='#aa553b';
export function group(parent,x=0,y=0,z=0,yaw=0){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);return g;
}
export function own(mesh){
  if(mesh)mesh.userData.ownMaterial=true;
  return mesh;
}
export function luminous(batch,parent){
  if(!batch.p.length)return;
  return own(batch.mesh(parent,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),false,false));
}
export function sheet(parent,material,x,y,z,w,h,rotation){
  const mesh=own(new T.Mesh(new T.PlaneGeometry(w,h),material));
  mesh.position.set(x,y,z);
  if(rotation)mesh.rotation.set(...rotation);
  parent.add(mesh);return mesh;
}

const grain=`
  float hash21(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float softNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
      mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
  }
  float surface(vec3 p,vec3 n,float kind){
    if(kind<.5)return 1.;
    vec3 a=abs(n);
    vec2 uv=(a.y>max(a.x,a.z))?p.xz:(a.x>a.z?p.zy:p.xy);
    float fine=1.-smoothstep(.008,.038,length(fwidth(uv)));
    if(kind>4.5)return .87+.19*softNoise(uv*8.)+.10*softNoise(uv*24.);
    if(kind>3.5)return .96+fine*.058*cos(uv.x*480.)*sin(uv.y*460.);
    if(kind<1.5)uv=vec2(p.x,a.z>a.y?p.y:p.z);
    else if(kind<2.5)uv=vec2(p.y,a.x>a.z?p.z:p.x);
    else uv=vec2(p.z,a.x>a.y?p.y:p.x);
    float t=uv.y*34.+.43*sin(uv.x*2.1+uv.y*7.)+.16*sin(uv.x*6.+uv.y*18.);
    float k=softNoise(vec2(uv.x*1.6,t*.59));
    float l=softNoise(vec2(uv.x*3.1,t*2.15+k*.66));
    return .85+.25*k+(.14*l-.025-.094*pow(.5+.5*sin(5.8*t+5.*k),4.))*fine;
  }
`;

// 房内用与建筑坐标绑定的漫反射、炉火和窗格投影，不需要为每一盏灯构建阴影贴图。
const lamplight=`
  uniform float warmth;
  uniform float side;
  uniform vec3 sky;
  uniform vec3 sunshine;
  uniform float clock;
  uniform float library;
  float glow(vec3 source,vec3 pt,vec3 n,float radius){
    vec3 v=source-pt;
    float d=dot(v,v);
    return radius/(radius+d)*(.21+.79*max(0.,dot(n,normalize(v))));
  }
  float pane(vec2 p){
    vec2 f=abs(p);
    float cut=(1.-smoothstep(1.40,1.50,f.x))*(1.-smoothstep(.89,1.01,f.y));
    float v=abs(mod(p.x+.5,1.)-.5);
    return cut*smoothstep(.008,.077,abs(v-.5))*smoothstep(.01,.085,f.y);
  }
  vec3 lamplight(vec3 pos,vec3 n,vec3 albedo){
    float height=clamp(pos.y/3.6,0.,1.);
    float up=max(n.y,0.);
    float distanceToWall=min(4.79-abs(pos.x),4.-abs(pos.z));
    float corner=mix(.60,1.,smoothstep(.06,.95,distanceToWall));
    float flicker=1.+.049*sin(clock*5.81)+.027*sin(clock*13.)+.022*cos(clock*2.7);
    vec3 light=(vec3(.23,.165,.137)+sky*.21)*(.7+.46*up+.26*height);
    light*=mix(1.,.45,smoothstep(2.65,5.7,pos.y));
    light+=vec3(1.,.435,.133)*glow(vec3(0,.67,-2.32),pos,n,1.83)*3.4*flicker;
    light+=vec3(1.,.59,.28)*(glow(vec3(-2.64,2.53,-1.26),pos,n,3.3)+glow(vec3(2.7,2.5,.98),pos,n,3.15))*1.35;
    light+=vec3(1.,.62,.23)*glow(vec3(-1.64,1.33,-2.74),pos,n,.42)*1.68;
    light+=vec3(1.,.54,.17)*glow(vec3(.81,1.09,.13),pos,n,.32)*1.34;
    light+=sky*(glow(vec3(4.53,2.,-.3),pos,n,5.8)+glow(vec3(-4.53,2.,-.3),pos,n,4.1)
              +glow(vec3(2.94,2.,-3.95),pos,n,2.9)*(1.-library))*.97;
    light+=sky*glow(vec3(-1.36,2.,3.97),pos,n,5.)*.56;
    if(up>.3 && pos.y<1.5){
      // 阳光从侧窗投到地板上。书桌和扶手椅下面保留接触影。
      vec2 projected=vec2(pos.z+.35-.38*(4.8-pos.x*side),pos.y+.584*(4.8-pos.x*side)-1.9);
      light+=sunshine*pane(projected)*up*2.44;
      vec2 under=(pos.xz-vec2(0,.08))/vec2(1.39,.8);
      float ground=smoothstep(.35,.89,pos.y);
      light*=mix(.40+.60*smoothstep(.59,1.34,length(under)),1.,ground);
      light*=mix(.55+.45*smoothstep(.33,1.25,length((pos.xz-vec2(2.92,-1.74))/vec2(1.38,1.21))),1.,ground);
      light*=mix(corner,1.,ground);
    }
    light*=.56+.44*smoothstep(-.07,.68,pos.y);
    light*=1.-warmth*.288-.32*smoothstep(2.68,5.48,pos.y);
    light+=vec3(.45,.10,.016)*warmth*glow(vec3(0,.75,-2.53),pos,n,.784)*flicker;
    vec3 c=light*albedo*1.12;
    vec3 hot=c/(1.+.16*c);
    return hot+max(vec3(0.),hot-.68)*.08;
  }
`;
export function finish(park,h,indoors){
  const night=park.light===4,dusk=park.light===3,day=park.light===2;
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // 采用 Three 的常规灯光和雾处理屋外。地板、书桌等另有室内光照。
  mat.customProgramCacheKey=()=>indoors?'cabin-interior':'cabin-exterior';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      origin:{value:new T.Vector3(h.x,h.y,h.z)},clock:park.time,
      warmth:{value:night?1:dusk?.85:.31},library:{value:h.id==='library'?1:0},
      sky:{value:rgb(night?'#678fba':dusk?'#ffbe9c':day?'#e6faff':'#fde7bd')},
      sunshine:{value:rgb(night?'#364d77':dusk?'#ff993e':day?'#ffe7a4':'#ffca7c')},
      side:{value:dusk?-1:1}
    });
    const varying='varying vec3 lodgePoint; varying vec3 lodgeNormal; varying float woodKind;\n';
    shader.vertexShader=varying+'attribute float sway;uniform vec3 origin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lodgePoint=(modelMatrix*vec4(position,1.)).xyz-origin;
      lodgeNormal=normalize(mat3(modelMatrix)*normal);woodKind=sway;
    `);
    const shade=indoors?`
      outgoingLight=lamplight(lodgePoint,N,diffuseColor.rgb*grainAmount);
    `:`
      outgoingLight*=grainAmount;
      vec3 p=lodgePoint;
      float eave=1.-smoothstep(3.,3.56,p.y);
      float under=step(-4.13,p.z)*step(p.z,6.35)*step(3.98,p.z)*step(abs(p.x),4.99);
      outgoingLight*=mix(1.,.68+.3*eave,under);
      float lamp=glow(vec3(-1.55,2.16,4.82),p,N,.91)+glow(vec3(1.55,2.16,4.82),p,N,.91);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.48,.11)*lamp*warmth*3.;
      outgoingLight*=.68+.32*smoothstep(-.45,.16,p.y);
    `;
    shader.fragmentShader=varying+grain+lamplight+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 N=normalize(lodgeNormal)*(gl_FrontFacing?1.:-1.);
      float grainAmount=surface(lodgePoint,N,woodKind);
      `+shade+`
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// 复用微光和炊烟的渐变贴图，一个房间只有一套纹理。
export function haloMap(){
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [pos,a] of [[0,1],[.12,.73],[.32,.35],[.64,.08],[1,0]])grad.addColorStop(pos,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(c);
}
export function glowAt(h,parent,x,y,z,w,height,tint,opacity){
  const mat=new T.SpriteMaterial({map:h.halo,color:tint,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
  const light=own(new T.Sprite(mat));light.userData.shared=true;
  light.scale.set(w,height,1);light.position.set(x,y,z);parent.add(light);
  return light;
}
export function softShadow(parent,x,y,z,width,depth,strong=.45){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:strong}},
    vertexShader:`varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 t;uniform float strength;void main(){
      float a=smoothstep(0.,.25,min(min(t.x,t.y),min(1.-t.x,1.-t.y)));
      gl_FragColor=vec4(.076,.035,.022,a*strength);}`
  });
  return sheet(parent,material,x,y,z,width,depth,[-Math.PI/2,0,0]);
}

// 室内的椅垫、软包和鹅卵石共用这种略圆的棱角。
export function cushion(b,x,y,z,w,h,d,r,c,rot){
  const verts=[],band=[-1,-.71,0,.71,1],half=[w/2,h/2,d/2];
  r=Math.min(r,...half);
  function corner(axis,s,a,b2){
    const p=[0,0,0];p[axis]=s;p[(axis+1)%3]=a;p[(axis+2)%3]=b2;
    const l=Math.hypot(...p);
    return p.map((v,i)=>(Math.sign(v)*(half[i]-r)+r*v/l)/(half[i]*2));
  }
  for(let axis=0;axis<3;axis++)for(const s of [-1,1]){
    const grid=band.map(v=>band.map(u=>corner(axis,s,u,v)));
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      const a=grid[row][col],b2=grid[row][col+1],c2=grid[row+1][col+1],d2=grid[row+1][col];
      if(s===1)verts.push(...a,...b2,...c2,...a,...c2,...d2);
      else verts.push(...c2,...b2,...a,...d2,...c2,...a);
    }
  }
  b.add(verts,x,y,z,w,h,d,c,rot,4,.042);
}
// 分层的叶片和花簇代替球形灌木。分叉处使用同一根茎，近看也能辨认出叶脉走向。
export function leaf(b,base,tip,wide,tintColor,tilt=0){
  const [x,y,z]=base;
  const mx=(x+tip[0])*.5,my=(y+tip[1])*.5,mz=(z+tip[2])*.5;
  const angle=Math.atan2(tip[2]-z,tip[0]-x);
  const dx=Math.sin(angle)*wide,dz=-Math.cos(angle)*wide;
  const l=[mx+dx,my+wide*tilt,mz+dz],r=[mx-dx,my-wide*tilt,mz-dz],spine=[mx,my+wide*.63,mz];
  b.tri(base,l,spine,tintColor);b.tri(l,tip,spine,tintColor);
  const dark=tone(tintColor,.69);
  b.tri(base,spine,r,dark);b.tri(r,spine,tip,dark);
}
export function daisy(b,x,y,z,r,c,lean=.5){
  const petals=6;
  for(let i=0;i<petals;i++){
    const a=TAU*i/petals,l=a-.41,m=a+.41;
    const pt=(t,f)=>[x+Math.cos(t)*r*f,y+Math.sin(t)*r*f*lean+r*.26,z+Math.sin(t)*r*f*(1-lean)];
    b.tri([x,y,z],pt(l,1),pt(a,1.14),c);
    b.tri([x,y,z],pt(a,1.14),pt(m,1),tone(c,.86));
  }
  b.ell(x,y+r*.29,z+r*.17,r*.36,r*.31,r*.37,'#ffc559');
}
export function plant(b,x,y,z,r,flower=false,scale=1){
  const h=r*1.45;
  b.tube(x,y+h*.5,z,r*.74,h,r,clay,12);
  b.tube(x,y+h-.043,z,r*1.06,r*.29,r*1.09,oak,12);
  b.tube(x,y+h,z,r*.91,.04,r*.93,'#462921',12);
  b.tube(x,y+h*.58,z,r*.9,r*.086,r*.91,paper,12);
  for(let j=0;j<16;j++){
    const a=2.4*j,t=j/16;
    const length=r*(2.37-t*1.28)*(.84+b.rand()*.36);
    const dx=length*Math.sin(a),dz=length*Math.cos(a);
    const top=y+h+r*(.38+3.1*t)*scale;
    const root=[x,y+h,z],joint=[x+dx*.46,y+h+(top-y-h)*.76,z+dz*.46];
    b.branch(root,joint,r*.042,.008,'#344734',4);
    leaf(b,joint,[x+dx,top,z+dz],r*(.26+b.rand()*.37),tint('#225741','#84a948',b.rand()*.83),Math.cos(a));
    if(flower&&j%3===1)daisy(b,x+dx,top+r*.11,z+dz,r*.45,j%2?'#fcbd73':'#ffcab9',.68);
  }
}
export function lantern(b,lit,x,y,z,scale,metal=ink){
  const r=.23*scale;
  // 层次更清晰的手工铜框架、穹顶檐盖、底座压条与提环
  b.tube(x,y+.35*scale,z,r*1.30,.17*scale,.058*scale,metal,8);
  b.tube(x,y+.25*scale,z,r*1.12,.045*scale,r*1.12,gold,8);
  b.tube(x,y-.27*scale,z,r*.72,.12*scale,r*1.04,metal,8);
  b.tube(x,y-.20*scale,z,r*1.02,.04*scale,r*1.02,gold,8);
  lit.tube(x,y,z,r*.88,.48*scale,r*.96,'#ffdf9e',8);
  b.tube(x,y+.49*scale,z,r*.21,.19*scale,r*.18,gold,8);
  b.ell(x,y+.60*scale,z,r*.12,r*.10,r*.12,gold);
  for(let j=0;j<6;j++){
    const sx=Math.sin(j*TAU/6),cz=Math.cos(j*TAU/6);
    b.branch([x+r*.90*sx,y-.235*scale,z+r*.90*cz],[x+r*1.02*sx,y+.265*scale,z+r*1.02*cz],.017*scale,.016*scale,metal,4);
  }
}
export function logStack(b,x,y,z,w,rows){
  for(let j=0;j<rows;j++){
    for(let k=0;k<w-j;k++){
      const px=x+(k-(w-j-1)/2)*.207,py=y+.109+j*.18,pz=z+b.rand()*.07;
      b.tube(px,py,pz,.106,.498,.105,tone(shade,.75+b.rand()*.65),9,[1.57,0,0]);
      b.tube(px,py,pz+.25,.088,.005,.087,tone(honey,.85+b.rand()*.4),9,[1.57,0,0]);
      b.tube(px,py,pz+.254,.041,.005,.043,oak,8,[1.57,0,0]);
    }
  }
}
