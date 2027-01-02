// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {buildLodge} from './cabin.js';
import {SceneBatch as Batch, tint, tone, rgb, TAU} from './geometry.js';
import {track, terrain, deckY, riverS, lakeY, streamY, clamp} from './atlas.js';
import {haloMap} from './craft.js';

let sharedLanternHalo=null;
function lanternHaloTexture(){
  if(!sharedLanternHalo)sharedLanternHalo=haloMap();
  return sharedLanternHalo;
}

const timber='#885534', post='#65402e', lightWood='#c78651', pine='#305c50', ochre='#d0a568', brass='#dfad52';
const ink='#313d3e';
const local=(parent,x,y,z,yaw=0)=>{
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);return g;
};
function bright(batch,parent){
  const mesh=batch.mesh(parent,new T.MeshBasicMaterial({vertexColors:true}),false,false);
  if(mesh)mesh.userData.ownMaterial=true;
}

function water(park,parent,points,lake) {
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const night=park.light===4,dusk=park.light===3;
  const prof=park.getQualityProfile?.();
  const clearUnder=prof?!!prof.underwaterDetail:park.quality!==1;
  const track21=track(21).toFixed(5);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:true,
    uniforms:{clock:park.time, lake:{value:lake?1:0},
      hasMirror:{value:0},mirrorVP:{value:new T.Matrix4()},mirrorTex:{value:null},
      sun:{value:park.rig.sunDir},sunColor:park.atmo.sunColor,
      mistColor:park.atmo.mistColor,mistStrength:park.atmo.mistStrength,
      night:park.atmo.night,quality:{value:park.quality},
      rainRipples:park.atmo.rainRipples||{value:park.weatherChoice===3?1:0},
      moonIntensity:park.atmo.moonIntensity||{value:night?1:0},
      windRippleAmp:park.atmo.windRippleAmp||{value:1},
      clearUnder:{value:clearUnder?1:0},
      uRipples:park.waterRipples,
      deep:{value:rgb(night?'#163d5a':lake?'#22687b':'#2f888f')},
      shallow:{value:rgb(night?'#24566c':dusk?'#568a84':lake?'#499f9b':'#59b3a3')},
      foamColor:{value:rgb(night?'#9dc0d4':dusk?'#ffe4c6':'#eef8f3')},
      shine:{value:rgb(night?'#9bbcd0':dusk?'#ffd29a':'#dcf6ea')},
      sky:{value:park.scene.background}},
    vertexShader:`
      uniform float clock;
      uniform float lake;
      varying vec3 pos;
      void main(){
        pos=position;
        float sway=sin(position.x*1.75+clock*1.15)*.019+sin(position.z*3.8-clock*1.32)*.013;
        pos.y+=sway*(lake>.5?.78:1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 pos;
      uniform float clock,hasMirror,lake,mistStrength,night,quality,rainRipples,moonIntensity,windRippleAmp,clearUnder;
      uniform vec3 deep,shallow,foamColor,sky,shine,sun,sunColor,mistColor;
      uniform vec4 uRipples[4];
      uniform sampler2D mirrorTex;
      uniform mat4 mirrorVP;
      float hash2(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float n2(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),u.x),
                   mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),u.x),u.y);
      }
      float fbm(vec2 p){
        mat2 rot=mat2(.8,.6,-.6,.8);
        float v=n2(p)*.58;
        p=rot*p*2.04+vec2(11.3,7.1);
        v+=n2(p)*.30;
        if(quality<.5||quality>1.5){
          p=rot*p*2.11+vec2(4.7,19.4);
          v+=n2(p)*.12;
        }
        return v;
      }
      float waveHeight(vec2 p,float t){
        if(lake>.5){
          vec2 warp=vec2(n2(p*.42+vec2(t*.18,-t*.13)),n2(p*.42+vec2(-t*.15,t*.19)+6.4))-.5;
          float a=fbm((p+warp*.85)*.64+vec2(t*.24,-t*.17));
          float b=fbm((p-warp*.55)*1.42+vec2(-t*.21,t*.26)+3.7);
          return a*.62+b*.38;
        }else{
          vec2 flow=vec2(-t*.86,0.);
          vec2 warp=vec2(n2(p*.55+flow*.55),n2(p*.65+flow*.42+8.2))-.5;
          float a=fbm((p*vec2(.52,1.18)+warp*.72)+flow);
          float b=fbm((p*vec2(1.05,2.15)-warp*.45)+flow*1.38+5.1);
          return a*.58+b*.42;
        }
      }
      float streamCenter(float x){
        float rs=21.+2.6*sin((x-${track21})*.14)-1.52*exp(-((x+11.)*(x+11.))/36.);
        float ext=smoothstep(70.,158.,abs(x))*(8.*sin(.075*x)+5.*cos(.11*x));
        return rs+ext;
      }
      void main(){
        vec2 p=pos.xz;
        vec3 look=normalize(cameraPosition-pos);
        float t=clock*.74;
        float h0=waveHeight(p,t);
        float eps=.14;
        float hx=waveHeight(p+vec2(eps,0.),t);
        float hz=waveHeight(p+vec2(0.,eps),t);
        vec2 grad=vec2(hx-h0,hz-h0)/eps;
        // 定向风动细波纹
        grad+=vec2(sin(p.x*3.6+p.y*1.9+clock*2.4),cos(p.y*3.2-p.x*1.6+clock*2.1))*.14*windRippleAmp;
        float ringGlow=0.;
        if(lake>.5&&abs(quality-1.)>.25){
          for(int i=0;i<3;i++){
            vec2 c=i==0?vec2(-26.4,-51.5):i==1?vec2(-32.6,-56.8):vec2(-23.8,-58.6);
            float age=fract(clock*.145+float(i)*.337);
            float rad=.25+age*2.85;
            float d=length(p-c);
            float ring=exp(-pow((d-rad)/.155,2.))*sin(age*3.14159)*(1.-age);
            vec2 rdir=(p-c)/max(d,.01);
            grad+=rdir*(d-rad)*ring*1.45;
            ringGlow+=ring;
          }
        }
        // 轻雨天气水面扩展雨滴同心圆
        if(rainRipples>.5){
          vec2 cell=floor(p*.92);
          vec2 lv=fract(p*.92)-.5;
          float ph=fract(clock*.95+hash2(cell));
          float d=length(lv);
          float ring=exp(-pow((d-ph*.44)/.05,2.))*(1.-ph);
          grad+=normalize(lv+vec2(1e-4))*ring*1.15;
          ringGlow+=ring*.42;
        }
        // 互动水漂 / 涉水 / 掠水 / 河灯实时激起的同心水波涟漪
        for(int i=0;i<4;i++){
          vec4 rp=uRipples[i];
          if(rp.w>.001){
            float age=clock-rp.z;
            if(age>0.&&age<4.8){
              float u=age/4.8;
              float d=length(p-rp.xy);
              float rad=.12+age*1.45;
              float env=sin(min(1.,u*6.)*1.5708)*(1.-u)*(1.-u)*rp.w;
              float wv=sin((d-rad)*11.)*exp(-pow((d-rad)/.38,2.))*env;
              float ring=exp(-pow((d-rad)/.16,2.))*env;
              vec2 rdir=(p-rp.xy)/max(d,.01);
              grad+=rdir*wv*2.2;
              ringGlow+=ring*.68;
            }
          }
        }
        vec3 wNormal=normalize(vec3(-grad.x*.16,1.,-grad.y*.16));
        float wave=(h0-.5)*2.;
        float fresnel=pow(1.-max(0.,dot(look,wNormal)),3.2);
        vec3 mirror=reflect(-look,wNormal);
        float glare=pow(max(0.,dot(mirror,sun)),68.)+pow(max(0.,dot(mirror,sun)),16.)*.16;
        float moonGlint=night*moonIntensity*(pow(max(0.,dot(mirror,sun)),34.)*.85+pow(max(0.,dot(mirror,sun)),8.)*.24);
        float shore=0.,foamBand=0.;
        if(lake>.5){
          float lr=length(vec2((pos.x+29.)/16.,(pos.z+55.)/16.5));
          shore=smoothstep(.74,.99,lr);
          foamBand=smoothstep(.905,.968,lr+wave*.024)*(1.-smoothstep(.995,1.055,lr));
        }else{
          float bd=abs(-pos.z-streamCenter(pos.x));
          float nearMask=1.-smoothstep(46.,76.,abs(pos.x));
          shore=smoothstep(1.45,2.95,bd);
          foamBand=smoothstep(2.15,2.82,bd+wave*.26)*(1.-smoothstep(3.15,3.48,bd))*nearMask;
        }
        float lap=.58+.42*sin(t*2.15+h0*5.6-shore*4.2);
        float foam=foamBand*smoothstep(.34,.74,h0*.68+lap*.42)*(.56-.20*night);
        float creekSheen=(1.-lake)*smoothstep(.70,.92,h0)*.14*(1.-.45*night);
        vec3 baseWater=mix(deep,shallow,shore*.66);
        vec3 water=mix(baseWater,sky,.06+fresnel*.62+max(0.,wave)*.06);
        float ridge=.08+.05*cos(mirror.z*13.)+.046*sin(mirror.z*17.4+1.);
        water*=1.-.26*(1.-smoothstep(ridge-.02,ridge+.03,mirror.y));
        if(hasMirror>.5){
          vec4 rt=mirrorVP*vec4(pos,1.);
          vec2 tex=rt.xy/max(rt.w,.001)*.5+.5;
          float inside=smoothstep(0.,.085,min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)));
          tex+=vec2(grad.x*.013,grad.y*.026+wave*.006);
          vec3 reflected=texture2D(mirrorTex,tex).rgb;
          vec3 bluegreen=baseWater*.20+shine*.03;
          water=mix(water,reflected*.84+bluegreen,(.46+.34*fresnel)*inside*(1.-foam*.65));
        }
        float sparkle=smoothstep(.66,.86,h0)*.18+glare*(.34+.62*smoothstep(.45,.82,h0))+ringGlow*.24+creekSheen;
        vec3 result=mix(water,shine,clamp(sparkle+.018,0.,1.));
        result+=sunColor*glare*.28*(1.-.72*night);
        result+=vec3(.76,.90,1.)*moonGlint*(.55+.45*smoothstep(.42,.82,h0));
        result=mix(result,foamColor,clamp(foam,0.,.62));
        float distanceToEye=distance(pos,cameraPosition);
        float lowMist=clamp(smoothstep(12.,64.,distanceToEye)*mistStrength*.78,0.,.44);
        result=mix(result,mistColor,lowMist);
        // 浅水清透见底（卵石/水草/锦鲤），深水与掠射柔滑过渡至倒影实面；省电档也保留轻柔菲涅尔透感
        float depthAlpha=mix(.86,.56,shore);
        float lowAlpha=clamp(.82+fresnel*.16,0.82,0.97);
        float alpha=mix(lowAlpha,clamp(max(depthAlpha,fresnel*.88+foam*.5+lowMist),0.56,0.97),clearUnder);
        gl_FragColor=vec4(result,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 fogOut=linearToOutputTexel(vec4(sky,1.)).rgb;
        float fogK=1.-exp(-mix(.00036,.000144,smoothstep(8.,32.,cameraPosition.y))*distanceToEye*distanceToEye);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogOut,fogK);
      }`
  });
  const mesh=new T.Mesh(geo,mat);mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;parent.add(mesh);
  mesh.userData.level=lake?lakeY:streamY;park.building.water=mesh;
}
function stone(b,x,y,z,r) {
  b.ell(x,y,z,r,r*(.52+b.rand()*.3),r*.9,tint('#635e57','#c2b9a3',b.rand()*.73),[0,b.rand()*TAU,.13]);
}
function creek(park,parent,b){
  const p=[];
  for(let j=-50;j<50;j++){
    const a=-riverS(j),d=-riverS(j+1),y=streamY;
    p.push(j,y,a-3.3, j+1,y,d-3.3, j,y,a+3.3, j,y,a+3.3, j+1,y,d-3.3, j+1,y,d+3.3);
    for(let k=0;k<3;k++){
      const r=b.rand(),x=j+r,z=a+(b.rand()>.5?1:-1)*(2.24+b.rand()*.32);
      if(Math.abs(x-track(-z))>2 && r<.55)stone(b,x,y-.08,z,.18+b.rand()*.55);
    }
  }
  water(park,parent,p,false);
  // Arched wooden footbridge follows the curve of the trail.
  for(let i=0;i<36;i++){
    const s=15+(i+.5)/3;
    const slope=Math.atan((deckY(s+.16)-deckY(s-.16))/.32);
    b.box(track(s),deckY(s)-.09,-s,3.67,.19,.319,tone(i%3?lightWood:'#bf7e47',.87+b.rand()*.31),[slope,0,0]);
    if(i%3===0)for(const side of [-1,1])b.tube(track(s)+side*1.39,deckY(s)+.01,-s,.037,.018,.037,post);
  }
  for(const side of [-1,1]) {
    for(let i=0;i<=8;i++){
      const s=15+i*1.5,x=track(s)+side*1.68,y=deckY(s);
      b.box(x,y-.06,-s,.15,2.33,.17,post);
      b.box(x,y+1.1,-s,.22,.095,.22,ochre);
      if(i>0)for(const h of [1.01,.51,-.21])
        b.beam([x,y+h,-s],[track(s-1.5)+side*1.68,deckY(s-1.5)+h,-s+1.5],h<0?.26:.11,.15,h>.92?lightWood:timber);
    }
  }
  // 木桥两端桥头暖灯，黄昏与夜晚柔和照亮桥面木板
  const bridgeLit=new Batch(511);
  for(const s of [15,27]){
    const x=track(s)+1.68,y=deckY(s);
    b.box(x,y+1.30,-s,.24,.26,.24,ink);
    bridgeLit.box(x,y+1.29,-s,.18,.20,.18,park.light>=3?'#ffe28a':'#fff0c7');
    if(park.light>=3)park.lamp(x,y+1.35,-s,1.7,'#ffc96e',.06);
  }
  bright(bridgeLit,parent);
}

function bench(park,parent,x,y,z,angle){
  const group=local(parent,x,y,z,angle);
  const b=new Batch(78);
  for(let j=0;j<4;j++)b.box(0,.52,j*.178-.27,2.38,.095,.166,tone(lightWood,.87+b.rand()*.22));
  for(let i=0;i<3;i++)b.box(0,.77+i*.185,-.34-.03*i,2.38,.15,.08,timber,[.15,0,0]);
  for(const side of [-1,1]){
    b.box(side*.89,.25,.25,.12,.61,.14,ink);
    b.box(side*.89,.63,-.35,.115,1.36,.125,ink,[.1,0,0]);
    b.box(side*.89,.425,0,.12,.10,.76,ink);
    for(let i=0;i<3;i++)b.tube(side*.89,.77+i*.185,-.294-.03*i,.024,.024,.026,brass,7,[1.57,0,0]);
  }
  b.mesh(group,park.mat);
  park.hit({type:'sit',title:'在林间长椅坐下'},x,y+.82,z,1.22);
}

function lantern(park,parent,x,y,z,scale=1){
  const b=new Batch(), lights=new Batch();
  const g=local(parent,x,y,z);g.scale.setScalar(scale);
  b.box(0,1.21,0,.142,2.60,.142,post);
  b.box(.22,2.51,0,.77,.1,.13,timber);
  b.beam([0,2,0],[.45,2.5,0],.078,.088,timber);
  b.tube(.48,2.35,0,.019,.31,.018,ink);
  b.tube(.48,2.26,0,.29,.18,.05,ink,4);
  b.tube(.48,1.83,0,.13,.13,.235,ink,4);
  lights.tube(.48,2.056,0,.19,.345,.225,park.light>=3?'#ffde83':'#ffe8b9',4);
  for(const sign of [-1,1])b.box(.48+sign*.13,2.03,.13,.02,.40,.02,ink);
  b.mesh(g,park.mat);bright(lights,g);
  park.solid(x,z,.36);
  if(park.light>=3){
    const halo=new T.Sprite(new T.SpriteMaterial({map:lanternHaloTexture(),color:0xffd980,transparent:true,depthWrite:false,opacity:.32,blending:T.AdditiveBlending}));
    halo.position.set(.48,2.05,0);halo.scale.set(2.25,2.25,1);halo.userData.ownMaterial=true;halo.userData.shared=true;halo.userData.noOcclude=true;g.add(halo);
    park.lamp(x+.48*scale,y+2.05*scale,z,1.9,'#ffc96e',.05);
  }
}

function reeds(park,b){
  const grasses=park.season===4?'#bfb095':park.season===3?'#a78141':'#5f8742';
  const r=b.rand;
  for(let i=0;i<54;i++){
    const a=r()*TAU;
    const x=-29+Math.cos(a)*14.35, z=-55+Math.sin(a)*15.15;
    if(x> -24 && Math.abs(z+55)<4)continue;
    for(let j=0;j<14;j++){
      const dx=x+r()-.5,dz=z+r()-.5;
      const h=.46+r()*.95, shift=(r()-.5)*.43;
      b.tri([dx-.035,lakeY-.33,dz],[dx+.035,lakeY-.33,dz],[dx+shift,lakeY+h,dz+.27],tone(grasses,.81+r()*.48),.09);
      if(j%6===0){
        b.tube(dx,lakeY+.32,dz,.017,1.18,.013,grasses,4);
        b.tube(dx,lakeY+1,dz,.045,.28,.045,'#83583a',5);
      }
    }
  }
  if(park.season!==4){
    for(let i=0;i<34;i++){
      const side=i%2===0?1:-1;
      const x=-22-r()*7, z=-55+side*(2+r()*7);
      const rad=.18+r()*.26;
      b.tube(x,lakeY+.04,z,rad,.028,rad,tone('#588744',r()*.32+.86),9);
      if(i%4===1){
        for(let j=0;j<6;j++){
          const ang=j*TAU/6;
          b.ell(x+.088*Math.sin(ang),lakeY+.12,z+.088*Math.cos(ang),.068,.057,.13,'#ffddd4',[.25,ang,0]);
        }
        b.ell(x,lakeY+.152,z,.069,.071,.069,'#ffdb69');
      }
    }
  }
}

function waterfront(park,parent,b) {
  const p=[];
  const at=(a,t)=>[-29+16.8*t*Math.cos(a),lakeY,-55+17.32*t*Math.sin(a)];
  for(let i=0;i<80;i++){
    const a=TAU*i/80,a1=TAU*(i+1)/80;
    for(let r=0;r<18;r++){
      const t=r/18,t1=(r+1)/18;
      p.push(...at(a,t),...at(a1,t),...at(a1,t1),...at(a1,t1),...at(a,t1),...at(a,t));
    }
    const [x,y,z]=at(a,.968);
    if(Math.abs(z+55)>2.4)stone(b,x,y+.05,z,.35+b.rand()*.93);
  }
  water(park,parent,p,true);
  reeds(park,b);
  for(let i=0;i<38;i++) b.box(-7.5-(i+.5)*.344,.045,-55,.33,.18,4.84,tone(lightWood,.72+b.rand()*.34));
  for(const sign of [-1,1]){
    for(let j=0;j<8;j++){
      const x=-8.1-1.75*j,z=-55+sign*2.29;
      b.box(x,-.56,z,.18,3.55,.18,post);
      b.box(x,1.25,z,.242,.10,.23,lightWood);
      if(j<7)b.box(x-.88,1.10,z,1.84,.13,.135,timber);
      park.solid(x,z,.21);
    }
  }
  b.box(-20.4,1.01,-55,.13,.13,4.61,timber);
  b.box(-20.4,-.71,-55,.16,3.93,.16,post);
  lantern(park,parent,-12,.13,-53.1);
  park.hit({type:'lake',title:'在湖边静坐'},-19.4,1,-55,1.65);
}

export function addLandmarks(park,parent,k) {
  const b=new Batch(434);
  if(k===0){
    if(park.total>=10) {
      const x=track(6.6)+3.95;
      bench(park,parent,x,terrain(x,-6.6,park.total),-6.6,-2.24);
    }
    if(park.total>=50) creek(park,parent,b);
    buildLodge(park,parent,'hut');
    lantern(park,parent,-3.62,terrain(-3.62,-5.23,park.total),-5.23);
    if(park.total>=50) lantern(park,parent,track(15)-2.35,terrain(track(15)-2.35,-15,park.total),-15);
  }
  if(k===1){
    if(park.total>=365) waterfront(park,parent,b);
    if(park.total>=1000)buildLodge(park,parent,'library');
  }
  if(k>1 && k%2===1) {
    const s=k*40+3;
    lantern(park,parent,track(s)-2.45,terrain(track(s)-2.45,-s,park.total),-s);
  }
  park.sanctuaries?.buildTile(parent,k);
  b.mesh(parent,park.mat);
}
