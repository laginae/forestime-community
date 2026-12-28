// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {random, mix, clamp} from './atlas.js';

export const TAU=Math.PI*2;
const unit={}, identity=new T.Quaternion(), vector=new T.Vector3(), q=new T.Quaternion(), up=new T.Vector3(0,1,0), euler=new T.Euler();
const tmp=new T.Matrix4(), position=new T.Vector3(), scale=new T.Vector3(), normal=new T.Vector3();
const colors=new Map();
export function rgb(c) {
  if(c && c.isColor) return c;
  if(!colors.has(c))colors.set(c,new T.Color(c));
  return colors.get(c);
}
export function tint(c, dark, k) { return rgb(c).clone().lerp(rgb(dark),k); }
export function tone(c,k) { return rgb(c).clone().multiplyScalar(k); }
function primitive(type,sides=6,ratio=1) {
  const name=type+':'+sides+':'+ratio;
  if (!unit[name]) {
    const g=type==='box'?new T.BoxGeometry(1,1,1):
      type==='lump'?new T.IcosahedronGeometry(1,0):
      type==='round'?new T.DodecahedronGeometry(1,0):
      new T.CylinderGeometry(ratio,1,1,sides);
    unit[name]=(g.index?g.toNonIndexed():g).getAttribute('position').array;
  }
  return unit[name];
}

// Combine the small facets of a tile into a handful of draw calls.
export class Batch {
  constructor(seed=42) {
    this.p=[];this.c=[];this.w=[];
    this.rand=random(seed);
  }
  vertex(x,y,z,c,wind=0) {
    this.p.push(x,y,z); this.c.push(c.r,c.g,c.b);this.w.push(wind);
  }
  tri(a,b,c,color,wind=0) {
    const ink=rgb(color);
    this.vertex(a[0],a[1],a[2],ink);
    this.vertex(b[0],b[1],b[2],ink);
    this.vertex(c[0],c[1],c[2],ink,wind);
    return this;
  }
  quad(a,b,c,d,color) {this.tri(a,b,c,color);this.tri(a,c,d,color);return this;}
  add(points,x,y,z,w,h,d,color,rotation,wind=0,noise=0) {
    const ink=rgb(color);
    const rot=!rotation?identity:rotation.isQuaternion?rotation:q.setFromEuler(euler.set(rotation[0],rotation[1],rotation[2]));
    tmp.compose(position.set(x,y,z),rot,scale.set(w,h,d));
    const e=tmp.elements;
    let shade=1;
    for(let i=0;i<points.length;i+=3) {
      let a=points[i],b=points[i+1],c=points[i+2];
      if(i%9===0 && noise)shade=1+noise*(this.rand()-.5);
      this.p.push(e[0]*a+e[4]*b+e[8]*c+x, e[1]*a+e[5]*b+e[9]*c+y, e[2]*a+e[6]*b+e[10]*c+z);
      this.c.push(ink.r*shade,ink.g*shade,ink.b*shade);this.w.push(wind);
    }
    return this;
  }
  box(x,y,z,w,h,d,c,rot) {return this.add(primitive('box'),x,y,z,w,h,d,c,rot);}
  ell(x,y,z,w,h,d,c,rot,wind=0,fine=false) {
    return this.add(primitive(fine?'round':'lump'),x,y,z,w,h,d,c,rot,wind,.105);
  }
  /**
   * Add a tapered cylinder / frustum aligned along +Y.
   * @param {number} x Center X
   * @param {number} y Center Y
   * @param {number} z Center Z
   * @param {number} r Bottom radius (radiusBottom)
   * @param {number} h Height
   * @param {number} top Top radius (radiusTop)
   * @param {string|T.Color} c Color
   * @param {number} [n=7] Radial segments
   * @param {number[]|T.Quaternion} [rot] Rotation Euler [x,y,z] or Quaternion
   * @param {number} [wind=0] Vertex wind sway weight
   */
  tube(x,y,z,r,h,top,c,n=7,rot,wind=0) {
    if(r<.00001) return this;
    return this.add(primitive('tube',n,Math.round(top/r*40)/40),x,y,z,r,h,r,c,rot,wind,.06);
  }
  /**
   * Add a downward-tapering cone/frustum (wider at top, narrower at bottom),
   * useful for floating island undersides and hanging bells.
   * @param {number} x Center X
   * @param {number} y Center Y
   * @param {number} z Center Z
   * @param {number} rTop Top radius (radiusTop, wider end)
   * @param {number} h Height
   * @param {number} rBottom Bottom radius (radiusBottom, narrower end)
   * @param {string|T.Color} c Color
   * @param {number} [n=7] Radial segments
   * @param {number[]|T.Quaternion} [rot] Rotation Euler [x,y,z] or Quaternion
   * @param {number} [wind=0] Vertex wind sway weight
   */
  taperDown(x,y,z,rTop,h,rBottom,c,n=7,rot,wind=0) {
    return this.tube(x,y,z,rBottom,h,rTop,c,n,rot,wind);
  }
  branch(a,b,r,end,c,n=6,wind=0) {
    vector.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=vector.length();
    if (length<1e-5) return this;
    q.setFromUnitVectors(up,vector.normalize());
    return this.tube((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,end,c,n,q,wind);
  }
  beam(a,b,w,d,c) {
    vector.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=vector.length();
    q.setFromUnitVectors(up,vector.normalize());
    return this.box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,length,d,c,q);
  }
  geometry() {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    geo.setAttribute('sway',new T.Float32BufferAttribute(this.w,1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  mesh(parent,material,cast=true,receive=true) {
    if(!this.p.length)return null;
    const m=new T.Mesh(this.geometry(),material);
    m.castShadow=cast;m.receiveShadow=receive;parent.add(m);
    return m;
  }
}

export function naturalMaterial(time,floor=false,atmo=null){
  if(atmo){
    atmo.windPhase ||= {value:0};
    atmo.windGain ||= {value:1};
    atmo.duskGlow ||= {value:0};
    atmo.milkyWay ||= {value:0};
    atmo.moonIntensity ||= {value:0};
    atmo.afterRain ||= {value:0};
    atmo.rainRipples ||= {value:0};
    atmo.windRippleAmp ||= {value:1};
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.customProgramCacheKey=()=>floor?'earth-v4':'forest-v4';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.walkTime=time;
    shader.uniforms.breezeTime=atmo?.windPhase||time;
    shader.uniforms.breezeStrength=atmo?.windGain||{value:1};
    if(atmo){
      shader.uniforms.atmoSunDir=atmo.sunDir;
      shader.uniforms.atmoSunColor=atmo.sunColor;
      shader.uniforms.atmoSkyColor=atmo.skyColor;
      shader.uniforms.atmoMistColor=atmo.mistColor;
      shader.uniforms.atmoCoolMist=atmo.coolMist;
      shader.uniforms.atmoMistStrength=atmo.mistStrength;
      shader.uniforms.atmoRimStrength=atmo.rimStrength;
      shader.uniforms.atmoSssStrength=atmo.sssStrength;
      shader.uniforms.atmoDapple=atmo.dappleStrength;
      shader.uniforms.atmoNight=atmo.night;
      shader.uniforms.atmoWindPhase=atmo.windPhase;
      shader.uniforms.atmoDuskGlow=atmo.duskGlow;
      shader.uniforms.atmoAfterRain=atmo.afterRain;
      shader.uniforms.atmoLampPos=atmo.lampPos;
      shader.uniforms.atmoLampCol=atmo.lampCol;
    }
    shader.vertexShader='varying vec3 world; varying vec3 worldNormal; varying float leafSway; uniform float walkTime,breezeTime,breezeStrength; attribute float sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 wp = (modelMatrix*vec4(position,1.0)).xyz;
      world=wp;
      worldNormal=normalize(mat3(modelMatrix)*objectNormal);
      leafSway=sway;
      float breeze=sin(1.39*breezeTime+wp.x*.51-wp.z*.22)+sin(.84*breezeTime+wp.z*.45+wp.y*.17)*.45;
      transformed.x += sway*breeze*breezeStrength;
      transformed.z -= sway*.37*breeze*breezeStrength;
    `);
    const atmoDecls=atmo?`
      uniform vec3 atmoSunDir,atmoSunColor,atmoSkyColor,atmoMistColor,atmoCoolMist;
      uniform float atmoMistStrength,atmoRimStrength,atmoSssStrength,atmoDapple,atmoNight,atmoWindPhase,atmoDuskGlow,atmoAfterRain;
      uniform vec4 atmoLampPos[6];
      uniform vec3 atmoLampCol[6];
    `:'';
    const lampBlock=atmo?`
      vec3 lampN=normalize(worldNormal)*(gl_FrontFacing?1.:-1.);
      for(int li=0;li<6;li++){
        vec4 lp=atmoLampPos[li];
        if(lp.w>.001){
          vec3 lv=lp.xyz-world;
          float d2=dot(lv,lv);
          if(d2<144.){
            float att=lp.w/(1.+.21*d2+.016*d2*d2);
            float ndl=.36+.64*max(0.,dot(lampN,normalize(lv)));
            outgoingLight+=diffuseColor.rgb*atmoLampCol[li]*att*ndl;
          }
        }
      }
    `:'';
    const mistBlock=atmo?`
      float distCam=distance(cameraPosition,world);
      vec3 rayDir=normalize(world-cameraPosition);
      float sunAlign=dot(rayDir,atmoSunDir);
      float lowBand=exp(-max(0.,world.y+.45)*.27);
      float mistDist=smoothstep(10.,68.,distCam);
      float aerialDist=smoothstep(22.,96.,distCam)*.26;
      float mistAmt=clamp((lowBand*mistDist+aerialDist)*atmoMistStrength,0.,.58);
      float sunMist=pow(clamp(sunAlign,0.,1.),3.5)*(1.-atmoNight);
      vec3 dualMist=mix(atmoCoolMist,atmoMistColor,smoothstep(-.55,.55,sunAlign));
      vec3 finalMist=mix(dualMist,atmoSunColor,.38*sunMist);
      outgoingLight=mix(outgoingLight,finalMist,mistAmt);
    `:'';
    if(floor){
      shader.fragmentShader=`
        varying vec3 world; varying vec3 worldNormal; varying float leafSway;
        uniform float walkTime;
        `+atmoDecls+`
        float scatter(vec2 p){
          vec3 a=fract(p.xyx*vec3(.1315,.1442,.1588));
          a+=dot(a,a.yzx+23.75);
          return fract((a.x+a.y)*a.z);
        }
        float tuft(vec2 p){
          vec2 u=fract(p),i=floor(p);
          u=u*u*(3.-2.*u);
          return mix(mix(scatter(i),scatter(i+vec2(1,0)),u.x),mix(scatter(i+vec2(0,1)),scatter(i+1.),u.x),u.y);
        }
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=world.xz;
        float wPh=walkTime*.52+atmoWindPhase*.35;
        // 随全局风相同步飘移的双层林冠斑驳光影
        vec2 windDrift=vec2(.22*sin(wPh+p.y*.20)+.08*cos(wPh*1.4-p.x*.15),.17*cos(wPh*.86+p.x*.18));
        vec2 canopyUv=p*.46+windDrift;
        float canopyGap=tuft(canopyUv)*.62+tuft(canopyUv*2.35-windDrift*1.15)*.38;
        float leafFleck=smoothstep(.40,.88,canopyGap);
        float crispGap=smoothstep(.64,.96,canopyGap);
        float fiber=tuft(p*15.)-.5;
        float distanceFade=1.-smoothstep(12.,42.,distance(cameraPosition,world));
        vec3 shadeTint=mix(vec3(.62,.72,.78),vec3(.76,.81,.88),atmoNight);
        vec3 sunTint=mix(vec3(1.09,1.04,.96),vec3(1.04,1.06,1.12),atmoNight);
        outgoingLight*=mix(shadeTint,sunTint,mix(.5,leafFleck,.56+atmoDapple*.92));
        outgoingLight+=diffuseColor.rgb*atmoSunColor*crispGap*atmoDapple*.34*(1.-.68*atmoNight)*distanceFade;
        // 雨后地面温润微泽反光
        if(atmoAfterRain>.01){
          vec3 vDir=normalize(cameraPosition-world);
          vec3 nUp=normalize(worldNormal);
          float wetSpec=pow(max(0.,dot(reflect(-vDir,nUp),atmoSunDir)),28.)*atmoAfterRain*.18*distanceFade;
          outgoingLight*=1.-.08*atmoAfterRain;
          outgoingLight+=atmoSunColor*wetSpec*(1.-atmoNight*.65);
        }
        outgoingLight*=1.+(.115*fiber+.050*(scatter(floor(p*82.))-.5))*distanceFade;
        `+lampBlock+mistBlock+`
        #include <opaque_fragment>
      `);
    }else if(atmo){
      shader.fragmentShader=`
        varying vec3 world; varying vec3 worldNormal; varying float leafSway;
        `+atmoDecls+`
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 viewDir=normalize(cameraPosition-world);
        vec3 nrm=normalize(worldNormal)*(gl_FrontFacing?1.:-1.);
        float foliage=smoothstep(0.,.024,leafSway);
        float rim=pow(1.-clamp(dot(nrm,viewDir),0.,1.),2.65);
        float backSun=pow(clamp(dot(-viewDir,atmoSunDir),0.,1.),3.0);
        float sunWrap=smoothstep(-.35,.75,dot(nrm,atmoSunDir));
        vec3 sssColor=mix(diffuseColor.rgb,atmoSunColor,.42);
        outgoingLight+=sssColor*atmoSunColor*backSun*(.22+.78*foliage)*atmoSssStrength*(.45+.55*rim);
        float upRim=smoothstep(-.2,.85,nrm.y);
        vec3 rimTone=mix(atmoSkyColor,atmoSunColor,.35*sunWrap+atmoDuskGlow*.38);
        outgoingLight+=rimTone*rim*(.35+.65*upRim)*(atmoRimStrength+atmoDuskGlow*.14)*(.38+.62*foliage);
        `+lampBlock+mistBlock+`
        #include <opaque_fragment>
      `);
    }
  };
  return mat;
}

// 树冠有方向的枝簇、小叶和明暗分层。近远两种模型使用相同的分枝中心与物种轮廓。
function crown(b,x,y,z,w,h,d,base,rot,twigs,leafTone,snow,blossom,far,style='oak',airiness=1){
  const start=b.p.length;
  const ginkgo=style==='ginkgo', cherry=style==='cherry';
  const mainScale=(cherry?.84:ginkgo?.90:.96)*(.94+.08*airiness);
  b.ell(x,y,z,w*mainScale,h*mainScale,d*mainScale,base,rot,.048,!far&&style!=='oak');
  if(!far){
    const subCount=cherry?4:ginkgo?4:5;
    for(let i=0;i<subCount;i++){
      const ang=TAU*i/subCount+twigs()*(cherry?.72:.92);
      const altitude=ginkgo?(.14+twigs()*.68):cherry?((twigs()-.46)*.56):((twigs()-.50)*1.18);
      const a=Math.cos(ang)*Math.cos(altitude),c=Math.sin(ang)*Math.cos(altitude),sy=Math.sin(altitude);
      const radW=(cherry?.88:ginkgo?.80:.72)*airiness;
      const radH=cherry?.48:ginkgo?.62:.58;
      const cx=x+w*radW*a,cy=y+h*radH*sy+(ginkgo?h*.14:0),cz=z+d*radW*c;
      const size=cherry?(.30+.20*twigs()):ginkgo?(.28+.20*twigs()):(.28+.22*twigs());
      const color=tone(tint(base,leafTone,.16+twigs()*.32),.78+twigs()*.38);
      const sw=w*size*(cherry?1.18:ginkgo?1.10:1.04);
      const sh=h*size*(cherry?.60:ginkgo?.70:.84);
      const sd=d*size*(cherry?1.12:ginkgo?.94:1.00);
      const subRot=ginkgo?[.34*c,ang,-.34*a]:[.22,ang,twigs()*.44];
      b.ell(cx,cy,cz,sw,sh,sd,color,subRot,.050);
      if(snow&&i%2===0)b.ell(cx,cy+sh*(cherry?.58:.50),cz,sw*(cherry?.80:.92),sh*(cherry?.46:.56),sd*(cherry?.78:.92),snow,[.16,ang,0],.052);
      if(!snow){
        const stem=[cx+sw*a*.74,cy+sy*.24,cz+sd*c*.74];
        const twigCount=2;
        for(let j=0;j<twigCount;j++){
          const spread=ginkgo?.58:.82;
          const m=ang+(j-.5)*spread,len=.22+twigs()*.17,dx=Math.cos(m)*len,dz=Math.sin(m)*len;
          const high=ginkgo?(.12+twigs()*.24):cherry?((twigs()-.44)*.22):((twigs()-.54)*.38);
          const l=twigs()*(ginkgo?.12:.095)+(ginkgo?.068:.055);
          const mid=[stem[0]+dx*.51,stem[1]+high*.51,stem[2]+dz*.51];
          const tip=[stem[0]+dx,stem[1]+high,stem[2]+dz];
          const color2=tint(color,blossom?'#ffd9e1':leafTone,.31+twigs()*.46);
          for(const s of [-1,1]){
            const side=[mid[0]+Math.sin(m)*l*s,mid[1]+l*(ginkgo?.70:.56),mid[2]-Math.cos(m)*l*s];
            const ink=s>0?color2:tone(color2,.76);
            for(const p of [stem,side,tip])b.vertex(...p,ink,.050);
          }
        }
      }
    }
  }
  for(let j=start;j<b.p.length;j+=3){
    const dy=(b.p[j+1]-y)/Math.max(h,.1),dx=(b.p[j]-x)/Math.max(w,.1),dz=(b.p[j+2]-z)/Math.max(d,.1);
    const light=clamp(1.03+.29*dy+.07*dx+.08*dz,.52,1.44);
    const bounce=Math.max(0,-dy)*.14;
    b.c[j]=b.c[j]*light+bounce*rgb(base).r;
    b.c[j+1]*=light;b.c[j+2]*=light+.09*bounce;
  }
}

function addSpringBlossoms(b,x,y,z,bw,bh,bd,season,twigs,rot,count){
  for(let j=0;j<count;j++){
    const ang=twigs()*TAU,alt=(twigs()-.48)*1.05;
    const c=season===3?(twigs()>.45?'#e26b4a':'#f39a62'):(twigs()>.38?'#fff2e4':'#ffbdd0');
    const s=.062+twigs()*.068;
    const fx=x+Math.cos(ang)*Math.cos(alt)*bw*.84,fy=y+Math.sin(alt)*bh*.84,fz=z+Math.sin(ang)*Math.cos(alt)*bd*.84;
    if(season===1||season===2){
      const centre=[fx,fy,fz];
      const around=(pa,pr,depth)=>{
        const vv=Math.cos(pa)*s*pr;
        return [fx+vv*Math.sin(ang)+depth*Math.cos(ang)*s,fy+Math.sin(pa)*s*pr,
          fz-vv*Math.cos(ang)+depth*Math.sin(ang)*s];
      };
      const facet=(fa,fm,fd,ink)=>{
        for(const vt of [fa,fm,fd])b.vertex(vt[0],vt[1],vt[2],rgb(ink),.052);
      };
      for(let petal=0;petal<5;petal++){
        const pa=petal*TAU/5;
        facet(centre,around(pa-.48,1.12,.32),around(pa+.48,1.12,.32),c);
      }
      facet(around(0,.58,.26),around(2.09,.58,.26),around(4.18,.58,.26),'#ffba52');
    }else b.ell(fx,fy,fz,s*1.15,s*.72,s*1.05,c,rot,.05);
  }
}

// 幼苗与青年期（0=初植 / 1=抽枝 / 2=展冠）结构化成长几何，严禁整体等比缩放成年树。
function buildYoungTree(b,rand,twigs,species,season,v,far,stage,ctx){
  const {hMul,wMul,leanAz,leanX,leanZ,twist,forked,airiness,bark,leaf,skin,dark,snow,root}=ctx;
  const winter=season===4, autumn=season===3;
  const youngBark=stage===0?tint(bark,'#7f6e4a',winter?.10:.24):stage===1?tint(bark,'#766444',winter?.06:.13):bark;
  const youngLeaf=winter?leaf:tint(leaf,'#d6ee88',stage===0?.26:stage===1?.13:.04);
  const youngSkin=winter?skin:tint(skin,'#eef7a8',stage===0?.22:stage===1?.10:.03);
  const youngDark=tone(youngLeaf,.66);
  // 近看树苗时能看到枝端的新梢。额外种子独立于原枝干生成顺序。
  if(!far){
    const tips=random(5131+v*53+species*79);
    const n=[2,3,5][stage],base=[.31,.62,.94][stage]*hMul;
    const tipShade=winter?snow:species===3&&season===1?'#ffd7d5':tint(youngSkin,'#fff0a6',.29);
    for(let k=0;k<n;k++){
      const a=leanAz+k*2.40,dx=Math.sin(a),dz=Math.cos(a);
      const len=([.24,.39,.59][stage]+tips()*.12)*wMul;
      const y=base*(.83+k*.09);
      const tip=[len*dx,y+.16+.11*stage,len*dz];
      b.branch([0,y,0],tip,.028+.009*stage,.014,youngBark,4);
      for(const side of [-1,1]){
        const dir=a+side*.67,rx=Math.sin(dir),rz=Math.cos(dir);
        const w=species===0?.044:species===2?.13:.09;
        const l=species===0?.20:species===2?.17:.16;
        const [x,h,z]=tip;
        const m=[x+l*rx,h+(species===0?.15:.084),z+l*rz];
        const v1=[x+rx*l*.62-rz*w,h+.086,z+rz*l*.62+rx*w];
        const v2=[x+rx*l*.62+rz*w,h+.076,z+rz*l*.62-rx*w];
        b.tri(tip,v2,m,tipShade,.026);
        b.tri(tip,m,v1,tone(tipShade,.85),.024);
      }
    }
  }

  // 根部基座：初植为新鲜苔土丘，抽枝为纤细浅根，展冠为发育中根颈；全阶段根基深入地下防坡面悬空
  const soilBase=winter?tint('#6f7b84',snow,.64):autumn?tint('#5f432c',leaf,.22):'#553e2b';
  if(stage===0){
    b.ell(0,.03,0,.44,.12,.42,soilBase,[0,leanAz,0]);
    if(!far){
      const clodCol=winter?snow:autumn?tint('#6c4b30',leaf,.34):'#4d7a44';
      for(let k=0;k<3;k++){
        const a=k*(TAU/3)+leanAz+.4;
        b.ell(Math.sin(a)*.27,.06,Math.cos(a)*.27,.13,.065,.11,tone(clodCol,.9+rand()*.18),[0,a,0]);
      }
    }
  }else if(stage===1){
    b.ell(0,.02,0,.46,.11,.44,soilBase,[0,leanAz,0]);
    if(!far){
      const rootCol=winter?snow:autumn?tint(leaf,'#8e572b',.38):season===1&&species===3?'#f8b8c8':'#4f7d47';
      for(let k=0;k<3;k++){
        const a=k*(TAU/3)+leanAz+(rand()-.5)*.35;
        const sp=.42*(.88+rand()*.24);
        const knee=[sp*.54*Math.sin(a),.13+rand()*.06,sp*.54*Math.cos(a)];
        b.branch([leanX*.06,.34,leanZ*.06],knee,.095,.052,youngBark,4);
        b.branch(knee,[sp*Math.sin(a),-.14,sp*Math.cos(a)],.052,.024,youngBark,4);
        b.ell(Math.sin(a)*sp*.62,.05,Math.cos(a)*sp*.62,.11,.048,.10,tone(rootCol,.9+rand()*.18),[0,a,0]);
      }
    }
  }else if(!far){
    const rc=species===1?4:3;
    const rootCol=winter?snow:autumn?tint(leaf,'#8e572b',.38):season===1&&species===3?'#f8b8c8':'#4f7d47';
    for(let k=0;k<rc;k++){
      const a=k*(TAU/rc)+leanAz+(rand()-.5)*.36;
      const sp=(species===1?.64:.56)*(.88+rand()*.24);
      const knee=[sp*.52*Math.sin(a),.21+rand()*.10,sp*.52*Math.cos(a)];
      b.branch([leanX*.11,.54,leanZ*.11],knee,species===1?.165:.145,.082,youngBark,5);
      b.branch(knee,[sp*Math.sin(a),-.14,sp*Math.cos(a)],.082,.034,youngBark,4);
      b.ell(Math.sin(a)*sp*.62,.065,Math.cos(a)*sp*.62,.14,.058,.12,tone(rootCol,.88+rand()*.22),[0,a,0]);
    }
  }

  if(species===0){
    // 云杉：从紧实锥形针叶幼苗 -> 4层清晰下摆抽枝 -> 6层透光展冠伞裙
    const trunkH=(stage===0?1.86:stage===1?3.08:4.62)*hMul;
    const rBot=root*(stage===0?.36:stage===1?.56:.78);
    const rTop=stage===0?.024:stage===1?.034:.046;
    const leanScale=stage===0?.32:stage===1?.58:.82;
    const midPt=[leanX*leanScale*.55,trunkH*.48,leanZ*leanScale*.55];
    const topPt=[leanX*leanScale,trunkH,leanZ*leanScale];
    b.branch([0,-.26,0],midPt,rBot,rBot*.60,youngBark,far?4:6);
    b.branch(midPt,topPt,rBot*.60,rTop,youngBark,far?4:5);
    const tiers=stage===0?(far?2:3):stage===1?(far?3:4):(far?4:6);
    const y0=(stage===0?.62:stage===1?.86:1.02)*hMul;
    const ySpan=(stage===0?1.18:stage===1?2.18:3.58)*hMul;
    const baseR=(stage===0?.64:stage===1?1.18:1.68)*wMul;
    const topR=(stage===0?.26:stage===1?.44:.58)*wMul;
    const sides=stage===0?(far?5:6):stage===1?(far?5:7):(far?6:8);
    for(let i=0;i<tiers;i++){
      const t=tiers>1?i/(tiers-1):0;
      const cx=leanX*leanScale*(.22+.78*t), cz=leanZ*leanScale*(.22+.78*t);
      const y=y0+t*ySpan;
      const r=(baseR+(topR-baseR)*t)*(.94+rand()*.12);
      const h=(stage===0?.82-.18*t:stage===1?1.24-.34*t:1.66-.50*t)*hMul;
      const droop=(1-t*.65)*(stage===0?.12:stage===1?.24:.32);
      const c=tint(youngDark,youngSkin,t*.84+rand()*.10);
      const apex=[cx,y+h,cz], underHub=[cx,y+.05,cz];
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides+i*(.68+twist*.35)+leanAz;
        const a2=TAU*(j+1)/sides+i*(.68+twist*.35)+leanAz, mid=(a+a2)*.5;
        const asym=1+.12*Math.cos(mid-leanAz);
        const innerR=r*.64*asym;
        const vtx=[cx+Math.sin(a)*innerR,y+.14,cz+Math.cos(a)*innerR];
        const wtx=[cx+Math.sin(a2)*innerR,y+.14,cz+Math.cos(a2)*innerR];
        const tipR=r*asym*(.94+rand()*.14);
        const tooth=[cx+Math.sin(mid)*tipR,y-droop+(rand()-.5)*.06,cz+Math.cos(mid)*tipR];
        const col=tone(c,.90+rand()*.16);
        b.tri(apex,vtx,tooth,col,.042);
        b.tri(wtx,apex,tooth,tone(col,.94),.042);
        b.tri(vtx,underHub,tooth,tone(c,.54),.026);
        b.tri(underHub,wtx,tooth,tone(c,.50),.026);
        if(winter&&(stage>0||i>=tiers-2)){
          const sv=[cx+Math.sin(a)*innerR*.94,y+.19,cz+Math.cos(a)*innerR*.94];
          const sw=[cx+Math.sin(a2)*innerR*.94,y+.19,cz+Math.cos(a2)*innerR*.94];
          const stooth=[cx+Math.sin(mid)*tipR*.84,y-droop*.65+.11,cz+Math.cos(mid)*tipR*.84];
          const sapex=[cx,y+h+.05,cz];
          b.tri(sapex,sv,stooth,snow,.034);
          b.tri(sw,sapex,stooth,tone(snow,.95),.034);
        }
      }
    }
    const spireH=(stage===0?.44:stage===1?.62:.78)*hMul;
    const spireR=stage===0?.11:stage===1?.15:.19;
    b.tube(topPt[0],topPt[1]+spireH*.55,topPt[2],spireR,spireH,.016,winter?snow:youngSkin,5,[0,v,0],.038);
  }else if(species===1){
    // 橡树：粗壮低分叉幼苗 -> 清晰 Y 叉枝骨架抽枝 -> 透光穹冠展冠
    const ax=Math.cos(leanAz), az=Math.sin(leanAz);
    const leanScale=stage===0?.30:stage===1?.58:.82;
    const midX=leanX*leanScale, midZ=leanZ*leanScale;
    const height=(stage===0?1.32:stage===1?2.38:3.46)*hMul;
    const midY=height*.52;
    const rBot=root*(stage===0?.44:stage===1?.68:.96);
    b.branch([0,-.28,0],[midX,midY,midZ],rBot,rBot*.62,youngBark,far?5:6);
    b.branch([midX,midY-.03,midZ],[midX*1.25+twist*.18*leanScale,height,midZ*1.25-twist*.18*leanScale],rBot*.60,stage===0?.044:stage===1?.064:.092,youngBark,far?4:6);
    if(stage>=1&&(forked||stage===1)){
      const fx=midX-ax*(stage===1?.44:.60), fz=midZ-az*(stage===1?.44:.60);
      b.branch([midX,midY*.92,midZ],[fx,height*.88,fz],rBot*.44,stage===1?.042:.068,youngBark,4);
    }
    const n=stage===0?(far?2:3):stage===1?(far?3:4):(far?5:6);
    for(let i=0;i<n;i++){
      const a=i*2.399+v*.73+leanAz*.5, t=n>1?i/(n-1):0.5;
      const bias=1+.18*(Math.cos(a)*ax+Math.sin(a)*az);
      const rSpan=stage===0?(.38+t*.18):stage===1?(.74+(1-t*.45)*.34):((1-t*.68)*1.18+.38);
      const r=rSpan*wMul*bias;
      const x=midX*.75+Math.cos(a)*r+ax*(stage===0?.06:.14);
      const z=midZ*.75+Math.sin(a)*r+az*(stage===0?.06:.14);
      const y=height*(stage===0?.84+.34*t:stage===1?.76+.46*t:.78+.48*t)+(rand()-.35)*.18;
      const startY=midY+(height-midY)*t*.58;
      const bR0=stage===0?.056:stage===1?.088:.135-.03*t;
      const bR1=stage===0?.026:stage===1?.042:.052;
      if(stage>=1){
        const joint=[midX*.62+x*.46,startY+(y-startY)*.54,midZ*.62+z*.46];
        b.branch([midX,startY,midZ],joint,bR0,(bR0+bR1)*.52,youngBark,4);
        b.branch(joint,[x,y,z],(bR0+bR1)*.52,bR1,youngBark,4);
      }else{
        b.branch([midX,startY,midZ],[x,y,z],bR0,bR1,youngBark,4);
      }
      const blobBase=stage===0?(.36+rand()*.10):stage===1?(.58+rand()*.15):(.88+rand()*.22-t*.10);
      const blob=blobBase*(winter?(stage===0?.62:.76):1)*(.94+.08*bias);
      const toneLeaf=tint(youngDark,youngSkin,.20+t*.68+rand()*.14);
      const dy=.82+rand()*.08;
      const rot=[rand()*.22,a,(rand()-.5)*.22];
      crown(b,x,y,z,blob*1.04,blob*dy,blob*1.00,toneLeaf,rot,twigs,youngSkin,winter?snow:null,false,far||stage===0,'oak',airiness*(stage<2?1.08:1.04));
      if(winter)b.ell(x,y+blob*dy*.50,z,blob*.88,blob*dy*.48,blob*.84,snow,rot,.045);
    }
    if(stage===0){
      const topR=(winter?.32:.42)*wMul;
      b.ell(midX*.9,height+.26*hMul,midZ*.9,topR,topR*.84,topR*.94,winter?snow:youngSkin,[.1,rand(),0],.044);
    }else if(stage===2){
      b.ell(midX+ax*.16,height+.86*hMul,midZ+az*.16,1.12*wMul,.78*hMul,1.06*wMul,winter?snow:youngSkin,[.12,rand(),0],.048,!far);
    }
  }else if(species===2){
    // 银杏：纤细直立 V 枝幼苗 -> 上扬杯状扇枝抽枝 -> 舒展扇冠展冠
    const leanScale=stage===0?.28:stage===1?.56:.80;
    const curveX=leanX*leanScale, curveZ=leanZ*leanScale;
    const height=(stage===0?1.52:stage===1?2.88:4.30)*hMul;
    const midY=height*.46;
    const rBot=root*(stage===0?.34:stage===1?.58:.84);
    b.branch([0,-.28,0],[curveX,midY,curveZ],rBot,rBot*.60,youngBark,far?4:6);
    b.branch([curveX,midY-.03,curveZ],[curveX*.35,height,curveZ*.35+.04],rBot*.58,stage===0?.032:stage===1?.054:.078,youngBark,far?4:5);
    if(stage>=1&&forked){
      b.branch([curveX,midY,curveZ],[curveX-leanX*leanScale*1.1,height*.88,curveZ-leanZ*leanScale],rBot*.38,.042,youngBark,4);
    }
    const n=stage===0?(far?2:3):stage===1?(far?3:4):(far?5:6);
    for(let i=0;i<n;i++){
      const a=i*2.399+v*.61+leanAz*.4, t=n>1?i/(n-1):0.5;
      const flare=stage===0?(.32+.14*t):stage===1?(.58+Math.sin(t*Math.PI*.85)*.46):(.68+Math.sin(t*Math.PI*.82)*.74+(1-t)*.08);
      const r=flare*wMul*(.92+rand()*.14);
      const x=curveX*(1-t)+Math.cos(a)*r, z=curveZ*(1-t)+Math.sin(a)*r;
      const y=(stage===0?(1.22+t*.68):stage===1?(1.95+t*1.38):(2.62+t*2.42))*hMul+rand()*.16;
      const startY=(stage===0?(.74+t*.48):stage===1?(1.18+t*1.05):(1.55+t*1.65))*hMul;
      const bR0=stage===0?.044:stage===1?.072:.108-.026*t;
      const bR1=stage===0?.020:stage===1?.032:.040;
      if(stage>=1){
        const joint=[x*.45,startY+(y-startY)*.56,z*.45];
        b.branch([curveX*(1-t),startY,curveZ*(1-t)],joint,bR0,(bR0+bR1)*.52,youngBark,4);
        b.branch(joint,[x,y,z],(bR0+bR1)*.52,bR1,youngBark,4);
      }else{
        b.branch([curveX*(1-t),startY,curveZ*(1-t)],[x,y,z],bR0,bR1,youngBark,4);
      }
      const blobBase=stage===0?(.32+rand()*.08):stage===1?(.52+rand()*.14):(.78+rand()*.20+.12*Math.sin(t*Math.PI));
      const blob=blobBase*(winter?.68:1);
      const toneLeaf=tint(youngDark,youngSkin,.20+t*.70+rand()*.14);
      const dy=.60+rand()*.07;
      const rot=[Math.sin(a)*.30,a,-Math.cos(a)*.30];
      crown(b,x,y,z,blob*1.12,blob*dy,blob*.90,toneLeaf,rot,twigs,youngSkin,winter?snow:null,false,far||stage===0,'ginkgo',airiness*1.05);
      if(winter)b.ell(x,y+blob*dy*.48,z,blob*.88,blob*dy*.44,blob*.76,snow,rot,.045);
    }
    const topR=(stage===0?.34:stage===1?.56:.96)*wMul;
    const topH=(stage===0?.24:stage===1?.38:.62)*hMul;
    b.ell(curveX*.28,height+(stage===0?.38:stage===1?.64:1.06)*hMul,curveZ*.28,topR,topH,topR*.92,winter?snow:youngSkin,[.10,rand(),0],.045,!far&&stage===2);
  }else{
    // 樱花：低分叉斜倾暗干幼苗 -> 横展花枝抽枝 -> 双层通透云冠展冠
    const leanScale=stage===0?.34:stage===1?.62:.84;
    const lx=leanX*1.30*leanScale, lz=leanZ*1.12*leanScale;
    const height=(stage===0?1.12:stage===1?1.98:2.82)*hMul;
    const midY=height*.50;
    const rBot=root*(stage===0?.38:stage===1?.62:.88);
    b.branch([0,-.28,0],[lx,midY,lz],rBot,rBot*.62,youngBark,far?4:6);
    b.branch([lx,midY-.03,lz],[lx*.55,height,lz*.55],rBot*.58,stage===0?.040:stage===1?.058:.082,youngBark,far?4:5);
    // 樱花低处特征分叉自初植起就清晰可读
    b.branch([lx*.68,midY*.88,lz*.68],[-lx*(stage===0?.72:.92),height*(stage===0?.84:.92),-lz*(stage===0?.65:.82)],rBot*.42,stage===0?.024:stage===1?.042:.060,youngBark,4);
    const n=stage===0?(far?2:3):stage===1?(far?3:4):(far?5:6);
    for(let i=0;i<n;i++){
      const upper=stage===2?i>=Math.ceil(n*.60):(stage===1?i===n-1:false);
      const ringIdx=upper?i-Math.ceil(n*.60):i;
      const ringLen=upper?Math.max(1,n-Math.ceil(n*.60)):Math.max(1,stage===2?Math.ceil(n*.60):n);
      const a=TAU*ringIdx/ringLen+(upper?.64:.22)+v*.67+(rand()-.5)*.26;
      const rSpan=stage===0?(.54+rand()*.18):stage===1?(upper?.56:.98+rand()*.24):(upper?.90+rand()*.28:1.38+rand()*.36);
      const r=rSpan*wMul;
      const x=lx*.45+Math.cos(a)*r;
      const z=lz*.45+Math.sin(a)*r;
      const y=(stage===0?(1.24+rand()*.26):stage===1?(upper?2.45:1.88+rand()*.32):(upper?3.66+rand()*.42:2.68+rand()*.44))*hMul;
      const forkY=(stage===0?.64:stage===1?(upper?1.45:1.02+ringIdx*.08):(upper?2.00:1.34+ringIdx*.10))*hMul;
      const bR0=stage===0?.048:stage===1?(upper?.060:.084):(upper?.088:.122);
      const bR1=stage===0?.022:stage===1?.032:.038;
      if(stage>=1){
        const mid=[lx*.48+x*.52,forkY+(y-forkY)*.48,lz*.48+z*.52];
        b.branch([lx*(upper?.6:.88),forkY,lz*(upper?.6:.88)],mid,bR0,(bR0+bR1)*.52,youngBark,4);
        b.branch(mid,[x,y,z],(bR0+bR1)*.52,bR1,youngBark,4);
      }else{
        b.branch([lx*.8,forkY,lz*.8],[x,y,z],bR0,bR1,youngBark,4);
      }
      const blobBase=stage===0?(.38+rand()*.09):stage===1?(.64+rand()*.14):((upper?.78:.92)+rand()*.16);
      const bw=blobBase*(winter?.74:1.14), bh=blobBase*(winter?.38:.48), bd=blobBase*(winter?.70:1.02);
      const toneLeaf=tint(youngDark,youngSkin,(upper?.52:.24)+rand()*.26);
      const rot=[(rand()-.5)*.16,a,(rand()-.5)*.16];
      crown(b,x,y,z,bw,bh,bd,toneLeaf,rot,twigs,youngSkin,winter?snow:null,true,far||stage===0,'cherry',airiness*1.04);
      if(winter)b.ell(x,y+bh*.56,z,bw*.76,bh*.40,bd*.74,snow,rot,.045);
      if(!far&&!winter){
        const bc=stage===0?(season===1?3:1):stage===1?(season===1?4:2):(season===1?5:2);
        addSpringBlossoms(b,x,y,z,bw,bh,bd,season,twigs,rot,bc);
      }
    }
    const topW=(stage===0?.40:stage===1?.64:.82)*wMul;
    const topH=(stage===0?.20:stage===1?.32:.42)*hMul;
    b.ell(lx*.3-.10,height+(stage===0?.42:stage===1?.86:1.42)*hMul,lz*.3+.08,topW,topH,topW*.90,winter?snow:youngSkin,[.08,rand(),0],.045,!far&&stage===2);
  }
  return b.geometry();
}

// v1.26.0.0：支持 24–36+ 确定性有机单株变体；v1.29.0.0 向后兼容新增可选 stage（0=初植 / 1=抽枝 / 2=展冠 / 3=成荫，默认 3 逐像素沿用经典成年树）。
export function buildTree(species,season,variant=0,far=false,stage=3) {
  const v=Math.max(0,Math.floor(variant||0));
  const st=(stage===undefined||stage===null)?3:clamp(Math.trunc(Number(stage)),0,3);
  const resolvedStage=Number.isFinite(st)?st:3;
  const b=new Batch(343+v*179+species*37+(resolvedStage<3?(resolvedStage+1)*997:0)), rand=b.rand;
  const traits=random(7919+v*1013+species*313);
  const winter=season===4, autumn=season===3;
  const twigs=random(389+708*v+73*species);

  const hMul=.88+traits()*.26;
  const wMul=.88+traits()*.22;
  const leanAz=traits()*TAU;
  const leanAmp=.08+traits()*.28;
  const leanX=Math.cos(leanAz)*leanAmp;
  const leanZ=Math.sin(leanAz)*leanAmp;
  const twist=(traits()-.5)*.42;
  const forked=traits()<(species===0?.26:species===3?.55:.48);
  const airiness=.92+traits()*.18;
  const hueShift=(traits()-.5)*.14;

  const rawBark=['#634337','#624a3a','#8a6242','#5e3f3c'][species];
  const bark=winter?tint(rawBark,'#8b9aa4',.16):autumn?tint(rawBark,'#7a4c2e',.10):tone(rawBark,.94+traits()*.14);
  const palette=[
    ['#3e8569','#317560','#397363','#49756c'],
    ['#7db647','#408653','#d37d24','#627d80'],
    ['#b4ce5e','#9bbd4a','#eeb33b','#839995'],
    ['#fb9eaf','#de9384','#bf5339','#836874']
  ];
  const baseLeaf=palette[species][season-1];
  const leaf=hueShift>0?tint(baseLeaf,autumn?'#f5b844':'#c6df76',hueShift):tone(baseLeaf,1+hueShift*.5);
  // 远景与近景共享树种和季节配色。
  const skin=tint(leaf,autumn&&species===2?'#ffeb80':'#fff7b0',winter?.05:autumn&&species===2?.28:.16);
  const dark=tone(leaf,.62);
  const snow='#ecf7fc';
  const root=(far?.20:species===1?.30:.26)*(.92+traits()*.16);
  if(resolvedStage<3){
    return buildYoungTree(b,rand,twigs,species,season,v,far,resolvedStage,{
      hMul,wMul,leanAz,leanX,leanZ,twist,forked,airiness,bark,leaf,skin,dark,snow,root
    });
  }
  if(!far){
    const rootCount=species===1?(5+(v%2)):(4+(v%2));
    const rootCol=winter?snow:autumn?tint(leaf,'#8e572b',.38):season===1&&species===3?'#f8b8c8':'#4f7d47';
    for(let k=0;k<rootCount;k++){
      const a=k*(TAU/rootCount)+leanAz+(rand()-.5)*.38;
      const spread=(species===1?.80:.70)*(.86+rand()*.28);
      const knee=[spread*.52*Math.sin(a),.28+rand()*.16,spread*.52*Math.cos(a)];
      b.branch([leanX*.15,.72,leanZ*.15],knee,species===1?.23:.20,.11,bark,5);
      b.branch(knee,[spread*Math.sin(a),-.14,spread*Math.cos(a)],.11,.044,bark,4);
      // 紧贴根颈的四季细节点缀（春苔/夏草/秋落叶/冬积雪），不悬空
      b.ell(Math.sin(a)*spread*.62,.08,Math.cos(a)*spread*.62,.16,.068,.14,tone(rootCol,.88+rand()*.24),[0,a,0]);
    }
  }
  if (species===0) {
    // 云杉：微倾或双尖分叉主干、不对称层叠垂枝伞裙、清晰阴影与冬雪层。
    const trunkH=5.85*hMul;
    const midPt=[leanX*.65,trunkH*.48,leanZ*.65];
    const topPt=[leanX*1.15,trunkH,leanZ*1.15];
    b.branch([0,-.32,0],midPt,root,root*.58,bark,far?5:7);
    b.branch(midPt,topPt,root*.58,.055,bark,far?5:6);
    const tiers=far?5:7;
    for(let i=0;i<tiers;i++){
      const t=i/(tiers-1);
      const cx=leanX*(.25+.9*t), cz=leanZ*(.25+.9*t);
      const y=(1.12+t*4.88)*hMul;
      const r=(2.12-t*1.40)*wMul*(.94+rand()*.14);
      const h=(2.00-.65*t)*hMul;
      const droop=(1-t*.70)*(.38+rand()*.18);
      const c=tint(dark,skin,t*.86+rand()*.10);
      const sides=far?6:8;
      const apex=[cx,y+h,cz], underHub=[cx,y+.08,cz];
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides+i*(.68+twist*.4)+leanAz;
        const a2=TAU*(j+1)/sides+i*(.68+twist*.4)+leanAz, mid=(a+a2)*.5;
        const asym=1+.14*Math.cos(mid-leanAz);
        const innerR=r*.64*asym;
        const vtx=[cx+Math.sin(a)*innerR,y+.22,cz+Math.cos(a)*innerR];
        const wtx=[cx+Math.sin(a2)*innerR,y+.22,cz+Math.cos(a2)*innerR];
        const tipR=r*asym*(.94+rand()*.16);
        const tooth=[cx+Math.sin(mid)*tipR,y-droop+(rand()-.5)*.10,cz+Math.cos(mid)*tipR];
        const col=tone(c,.90+rand()*.18);
        b.tri(apex,vtx,tooth,col,.048);
        b.tri(wtx,apex,tooth,tone(col,.94),.048);
        b.tri(vtx,underHub,tooth,tone(c,.52),.032);
        b.tri(underHub,wtx,tooth,tone(c,.48),.032);
        if(winter){
          const sv=[cx+Math.sin(a)*innerR*.96,y+.29,cz+Math.cos(a)*innerR*.96];
          const sw=[cx+Math.sin(a2)*innerR*.96,y+.29,cz+Math.cos(a2)*innerR*.96];
          const stooth=[cx+Math.sin(mid)*tipR*.86,y-droop*.72+.16,cz+Math.cos(mid)*tipR*.86];
          const sapex=[cx,y+h+.07,cz];
          b.tri(sapex,sv,stooth,snow,.038);
          b.tri(sw,sapex,stooth,tone(snow,.95),.038);
        }
      }
    }
    b.tube(topPt[0],topPt[1]+.95*hMul,topPt[2],.22,.92*hMul,.02,winter?snow:skin,5,[0,v,0],.042);
    if(forked&&!far){
      const fa=leanAz+1.4;
      const fx=topPt[0]+Math.cos(fa)*.52, fz=topPt[2]+Math.sin(fa)*.52;
      b.branch([leanX*.8,trunkH*.72,leanZ*.8],[fx,trunkH*.96,fz],.10,.03,bark,5);
      b.tube(fx,trunkH*.98+.35,fz,.34,.82,.02,winter?snow:skin,5,[0,fa,0],.045);
    }
  }else if(species===1){
    // 橡树：粗壮弯扭/双叉主干与宽圆不对称饱满穹冠。
    const height=4.35*hMul;
    const ax=Math.cos(leanAz), az=Math.sin(leanAz);
    const midX=leanX*.95, midZ=leanZ*.95;
    b.branch([0,-.38,0],[midX,2.00*hMul,midZ],root*1.24,.24,bark,far?6:7);
    b.branch([midX,1.94*hMul,midZ],[midX*1.35+twist*.4,height,midZ*1.35-twist*.4],.23,.11,bark,far?5:6);
    if(forked){
      const fx=midX-ax*.72, fz=midZ-az*.72;
      b.branch([midX,1.85*hMul,midZ],[fx,height*.86,fz],.19,.09,bark,5);
    }
    const n=far?6:8;
    for(let i=0;i<n;i++){
      const a=i*2.399+v*.73+leanAz*.5, t=i/(n-1);
      const bias=1+.20*(Math.cos(a)*ax+Math.sin(a)*az);
      const r=((1-t*.74)*1.56+.44)*wMul*bias;
      const x=midX*.8+Math.cos(a)*r+ax*.22;
      const z=midZ*.8+Math.sin(a)*r+az*.22;
      const y=height-.95+1.72*t*hMul+(rand()-.35)*.34;
      const joint=[midX*.6+x*.46,(1.82+t*1.38)*hMul,midZ*.6+z*.46];
      b.branch([midX,(1.42+t*1.20)*hMul,midZ],joint,.17-.05*t,.11,bark,5);
      b.branch(joint,[x,y,z],.115,.058,bark,5);
      const blob=(1.16+rand()*.32-t*.15)*(winter?.88:1)*(.94+.10*bias);
      const toneLeaf=tint(dark,skin,.16+t*.70+rand()*.16);
      const dy=.80+rand()*.10;
      const rot=[rand()*.26,a,(rand()-.5)*.26];
      crown(b,x,y,z,blob*1.06,blob*dy,blob*1.02,toneLeaf,rot,twigs,skin,winter?snow:null,false,far,'oak',airiness);
      if(winter)b.ell(x,y+blob*dy*.52,z,blob*.94,blob*dy*.54,blob*.90,snow,rot,.051);
      if(!far && !winter && i%2===0){
        for(let j=0;j<3;j++){
          const ang=twigs()*TAU,alt=(twigs()-.45)*1.25;
          const c=tint(skin,'#fff5ad',.20);
          const s=.12+twigs()*.09;
          const fx=x+Math.cos(ang)*Math.cos(alt)*blob*.90,fy=y+Math.sin(alt)*blob*dy*.86,fz=z+Math.sin(ang)*Math.cos(alt)*blob*.90;
          b.ell(fx,fy,fz,s,s*.82,s,c,rot,.05);
        }
      }
    }
    b.ell(midX+ax*.24,height+1.12*hMul,midZ+az*.24,1.50*wMul,1.05*hMul,1.42*wMul,winter?snow:skin,[.14,rand(),0],.05,!far);
  }else if(species===2){
    // 银杏：修长微曲/分叉主干与向上张开的扇状枝群。
    const height=5.38*hMul;
    const curveX=leanX*.85, curveZ=leanZ*.65;
    b.branch([0,-.38,0],[curveX,2.30*hMul,curveZ],root*1.12,.21,bark,far?5:7);
    b.branch([curveX,2.24*hMul,curveZ],[curveX*.35,height,curveZ*.35+.08],.20,.10,bark,far?5:6);
    if(forked){
      b.branch([curveX,2.20*hMul,curveZ],[curveX-leanX*1.4,height*.88,curveZ-leanZ*1.2],.14,.065,bark,5);
    }
    const n=far?6:8;
    for(let i=0;i<n;i++){
      const a=i*2.399+v*.61+leanAz*.4, t=i/(n-1);
      const flare=(.82+Math.sin(t*Math.PI*.82)*.94+(1-t)*.12)*wMul;
      const r=flare*(.92+rand()*.16);
      const x=curveX*(1-t)+Math.cos(a)*r, z=curveZ*(1-t)+Math.sin(a)*r;
      const y=(3.25+t*3.05)*hMul+rand()*.30;
      const startY=(1.92+t*2.10)*hMul;
      const joint=[x*.46,startY+(y-startY)*.55,z*.46];
      b.branch([curveX*(1-t),startY,curveZ*(1-t)],joint,.135-.04*t,.09,bark,5);
      b.branch(joint,[x,y,z],.09,.046,bark,5);
      const blob=(1.00+rand()*.26+.16*Math.sin(t*Math.PI))*(winter?.78:1);
      const toneLeaf=tint(dark,skin,.18+t*.72+rand()*.15);
      const dy=.62+rand()*.08;
      const rot=[Math.sin(a)*.28,a,-Math.cos(a)*.28];
      crown(b,x,y,z,blob*1.12,blob*dy,blob*.92,toneLeaf,rot,twigs,skin,winter?snow:null,false,far,'ginkgo',airiness);
      if(winter)b.ell(x,y+blob*dy*.48,z,blob*.92,blob*dy*.48,blob*.80,snow,rot,.051);
      if(!far && !winter && i%2===0){
        for(let j=0;j<3;j++){
          const ang=twigs()*TAU,alt=.12+twigs()*.68;
          const c=autumn?tint(skin,'#fff29c',.35):tint(skin,'#fff7b8',.18);
          const s=.11+twigs()*.08;
          const fx=x+Math.cos(ang)*Math.cos(alt)*blob*.92,fy=y+Math.sin(alt)*blob*dy*.90,fz=z+Math.sin(ang)*Math.cos(alt)*blob*.92;
          b.ell(fx,fy,fz,s*1.15,s*.68,s*.95,c,rot,.05);
        }
      }
    }
    b.ell(curveX*.25,height+1.38*hMul,curveZ*.25,1.24*wMul,.78*hMul,1.16*wMul,winter?snow:skin,[.12,rand(),0],.05,!far);
  }else{
    // 樱花：低矮雕塑感斜倾/双叉暗干、横展枝桠与通透云层花簇。
    const height=3.45*hMul;
    const lx=leanX*1.35, lz=leanZ*1.15;
    b.branch([0,-.38,0],[lx,1.68*hMul,lz],root*1.16,.22,bark,far?5:7);
    b.branch([lx,1.62*hMul,lz],[lx*.55,height,lz*.55],.20,.10,bark,far?5:6);
    if(forked){
      b.branch([lx*.7,1.45*hMul,lz*.7],[-lx*.95,height*.92,-lz*.85],.16,.075,bark,5);
    }
    const n=far?6:7;
    for(let i=0;i<n;i++){
      const upper=i>=Math.ceil(n*.60);
      const ringIdx=upper?i-Math.ceil(n*.60):i;
      const ringLen=upper?n-Math.ceil(n*.60):Math.ceil(n*.60);
      const a=TAU*ringIdx/ringLen+(upper?.64:.18)+v*.67+(rand()-.5)*.28;
      const r=(upper?(1.14+rand()*.40):(1.76+rand()*.50))*wMul;
      const x=lx*.45+Math.cos(a)*r;
      const z=lz*.45+Math.sin(a)*r;
      const y=(upper?(4.55+rand()*.56):(3.32+rand()*.58))*hMul;
      const forkY=(upper?2.48:1.64+ringIdx*.14)*hMul;
      const mid=[lx*.5+x*.52,forkY+(y-forkY)*.48,lz*.5+z*.52];
      b.branch([lx*(upper?.6:.9),forkY,lz*(upper?.6:.9)],mid,upper?.11:.15,upper?.072:.10,bark,5);
      b.branch(mid,[x,y,z],upper?.072:.10,.044,bark,5);
      const blob=(upper?1.00:1.14)+rand()*.22;
      const bw=blob*(winter?.82:1.14), bh=blob*(winter?.42:.50), bd=blob*(winter?.78:1.04);
      const toneLeaf=tint(dark,skin,(upper?.52:.22)+rand()*.28);
      const rot=[(rand()-.5)*.18,a,(rand()-.5)*.18];
      crown(b,x,y,z,bw,bh,bd,toneLeaf,rot,twigs,skin,winter?snow:null,true,far,'cherry',airiness);
      if(winter)b.ell(x,y+bh*.58,z,bw*.78,bh*.42,bd*.76,snow,rot,.051);
      if(!far && !winter){
        const bloomCount=season===1?7:3;
        for(let j=0;j<bloomCount;j++){
          const ang=twigs()*TAU,alt=(twigs()-.48)*1.05;
          const c=season===3?(twigs()>.45?'#e26b4a':'#f39a62'):(twigs()>.38?'#fff2e4':'#ffbdd0');
          const s=.068+twigs()*.076;
          const fx=x+Math.cos(ang)*Math.cos(alt)*bw*.86,fy=y+Math.sin(alt)*bh*.86,fz=z+Math.sin(ang)*Math.cos(alt)*bd*.86;
          if(season===1||season===2){
            const centre=[fx,fy,fz];
            const around=(pa,pr,depth)=>{
              const vv=Math.cos(pa)*s*pr;
              return [fx+vv*Math.sin(ang)+depth*Math.cos(ang)*s,fy+Math.sin(pa)*s*pr,
                fz-vv*Math.cos(ang)+depth*Math.sin(ang)*s];
            };
            const facet=(fa,fm,fd,ink)=>{
              for(const vt of [fa,fm,fd])b.vertex(vt[0],vt[1],vt[2],rgb(ink),.052);
            };
            for(let petal=0;petal<5;petal++){
              const pa=petal*TAU/5;
              facet(centre,around(pa-.48,1.12,.32),around(pa+.48,1.12,.32),c);
            }
            facet(around(0,.58,.26),around(2.09,.58,.26),around(4.18,.58,.26),'#ffba52');
          }else b.ell(fx,fy,fz,s*1.2,s*.75,s*1.1,c,rot,.05);
        }
      }
    }
    b.ell(lx*.3-.20,height+1.88*hMul,lz*.3+.16,.98*wMul,.50*hMul,.90*wMul,winter?snow:skin,[.10,rand(),0],.05,!far);
  }
  return b.geometry();
}

export function makeSign(parent,lines,point,yaw,width,wood=true) {
  const canvas=document.createElement('canvas');
  const h=lines.length>1?212:146, ratio=width<1?.5:1;
  canvas.width=512*ratio;canvas.height=h*ratio;
  const pen=canvas.getContext('2d');pen.scale(ratio,ratio);
  const stain=pen.createLinearGradient(0,0,0,h);
  stain.addColorStop(0,wood?'#8b5c3e':'#376353');
  stain.addColorStop(1,wood?'#5e3e28':'#123c33');
  pen.fillStyle=stain;pen.fillRect(0,0,512,h);
  pen.strokeStyle=wood?'#c5985c':'#9db790';pen.lineWidth=4;pen.strokeRect(11,11,490,h-22);
  const rand=random(h);
  if (wood){
    pen.globalAlpha=.22;
    for(let j=0;j<12;j++){
      pen.beginPath();const y=rand()*h;pen.moveTo(1,y);pen.bezierCurveTo(180,y-6,355,y+4,510,y-5);pen.lineWidth=1.8;pen.stroke();
    }
    pen.globalAlpha=1;
  }
  for(const x of [28,484])for(const y of (wood?[28,h-28]:[h/2])){
    pen.beginPath();pen.arc(x,y,6,0,TAU);pen.fillStyle='#d4b572';pen.fill();
    pen.strokeStyle='#513723';pen.lineWidth=2;pen.stroke();
  }
  pen.textAlign='center';pen.textBaseline='middle';
  for(let i=0;i<lines.length;i++){
    pen.font=(i===0?(!wood&&lines[i][0]==='#'?'600 82':'600 57'):'500 40')+'px "Microsoft YaHei UI",sans-serif';
    pen.fillStyle=i===0?'#fff5d7':'#f6e4b5';
    pen.fillText(lines[i],256,i===0?(lines.length===1?h*.51:80):149,445);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(width,width*h/512),new T.MeshBasicMaterial({map,side:T.FrontSide}));
  mesh.position.set(...point);mesh.rotation.y=yaw;
  mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;parent.add(mesh);return mesh;
}

export function disposeGroup(group) {
  const geos=new Set(),materials=new Set();
  group.traverse(o=>{
    if(o.geometry && !o.userData.shared)geos.add(o.geometry);
    if(o.material && o.userData.ownMaterial)materials.add(o.material);
    if(o.isInstancedMesh)o.dispose();
  });
  geos.forEach(g=>g.dispose());
  const textures=new Set();
  materials.forEach(m=>{if(m.map&&!m.map.userData?.shared)textures.add(m.map);m.dispose();});
  textures.forEach(map=>map.dispose());
  group.removeFromParent();group.clear();
}

export function clearGroup(group) {
  while(group.children.length)disposeGroup(group.children[0]);
}

