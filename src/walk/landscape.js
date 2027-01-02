// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch, TAU, rgb, tint, tone} from './geometry.js';
import {clamp, mix, smooth, random, dwellings} from './atlas.js';

// 地平线分为远雪山、中景山脊和近处的杉林。v1.28.1 扩展至 [410, 365, 320] 适配 ±216m 开放世界与 camera.far=490，
// 并在东南海岸扇区 atan2(x,z)∈[-0.32,2.08] 缓坡压低山脊至海平面以下，彻底打开「海天一线」开阔视野。
function escarpment(parent,park,p){
  const mountains=new Batch(487),rand=mountains.rand;
  const night=park.light===4,dusk=park.light===3;
  const colors=night?['#495687','#354b74','#112c46']:
    dusk?['#ad7190','#794e71','#424962']:park.light===1?['#be9fa2','#7986a6','#465f74']:
    park.season===4?['#99bbde','#769ec1','#4b7495']:park.season===3?['#b0a3ae','#8687a1','#475b66']:
    park.season===2?['#669dc5','#487f99','#205b64']:['#86adc6','#66979a','#426a70'];
  const seaOpenFactor=a=>{
    const aa=a>Math.PI?a-TAU:a;
    return smooth(-.28,.36,aa)*(1-smooth(1.42,2.18,aa));
  };
  const seaSmoothAtten=a=>{
    const aa=a>Math.PI?a-TAU:a;
    // Preserve a scalloped headland instead of a straight wedge at each end of the sea.
    return 1-.43*smooth(-.36,.15,aa)*(1-smooth(1.75,2.25,aa));
  };
  for(let layer=0;layer<3;layer++){
    const radius=[410,365,320][layer],steps=[156,136,112][layer];
    const shift=layer*1.638;
    const altitude=a=>[.196,.126,.074][layer]+(.034*Math.cos(a*3+shift)+
      (.042*Math.sin(7*a-shift)+.024*Math.cos(a*13+shift)+.019*Math.sin(27*a+.8)+
      .010*Math.sin(a*59+layer)+.007*Math.sin(a*71))*seaSmoothAtten(a))*(1-layer*.304);
    const depthMix=night?[.43,.62,.80][layer]:[.58,.78,.94][layer];
    const shade=tint(p[2],colors[layer],depthMix);
    const haze=tint(p[1],colors[layer],[.12,.20,.28][layer]);
    const snow=tint(p[2],night?'#83a7bf':dusk?'#ffdbc5':'#ffffff',.84);
    const point=(a,height,dist)=>[Math.sin(a)*dist,height*radius,Math.cos(a)*dist];
    const left=[];
    for(let j=0;j<steps;j++){
      const a=j*TAU/steps;
      const openK=seaOpenFactor(a+.045*Math.sin(12*a+shift)+.015*Math.cos(26*a+shift));
      const rawMax=Math.max(.036,altitude(a));
      const max=mix(rawMax,-.055,openK);
      const r=radius*(.99+rand()*.02);
      const cap=[park.season===4?.142:.198,.168,.182][layer]+rand()*.044;
      const midH=mix(max*.52,-.065,openK);
      const footH=mix(.006,-.075,openK);
      left.push([
        point(a,max,r),
        point(a,max>cap?cap:max,r),
        point(a+.009+rand()*.016,midH,r-7-rand()*6),
        point(a-.016,footH,r-18),
        point(a-.016,-.18,r-18)
      ]);
    }
    for(let j=0;j<steps;j++){
      const a=left[j],b=left[(j+1)%steps];
      const sunny=clamp(.499+(b[0][1]-a[0][1])*.055,0,1);
      const slope=tint(shade,p[1],(night?.044:.16)*sunny);
      const stripe=tint(snow,shade,.36*(1-sunny));
      mountains.tri(a[0],a[1],b[1],stripe);mountains.tri(a[0],b[1],b[0],tone(stripe,.85+.14*sunny));
      // 同一面从山顶逐渐淡入谷底与地平线雾气。
      for(let row=1;row<4;row++){
        const c=tint(slope,haze,[0,0,.32,.88][row]),under=tint(slope,haze,[0,.34,.88,1.0][row]);
        const k=.87+rand()*.18;
        mountains.vertex(...a[row],c);mountains.vertex(...a[row+1],under);mountains.vertex(...b[row+1],under);
        mountains.vertex(...a[row],tone(c,k));mountains.vertex(...b[row+1],under);mountains.vertex(...b[row],tone(c,k));
      }
    }
    if(layer===2){
      // 远景剪影成簇起伏。根部向山色渐隐，背光处的树梢略浅。
      for(let i=0;i<440;i++){
        const a=(i+.76*rand())*TAU/440;
        if(seaOpenFactor(a)>.22)continue;
        const grove=.5+.26*Math.sin(a*19)+.18*Math.cos(a*42)+.06*Math.cos(a*89);
        const base=Math.max(.018,altitude(a)*.74), h=(.009+.023*rand())*(.48+grove);
        const width=h*(.32+.18*rand()),r=radius-14-5*rand();
        const stem=tint(shade,haze,.34+.18*rand());
        const foot=tint(shade,haze,.71);
        // 一大一小两层树冠，避免同高度的三角锯齿横贯整条山脊。
        for(let whorl=0;whorl<2;whorl++){
          const w=width*(1-.27*whorl),lower=base-(.80-.56*whorl)*h;
          const c=whorl?stem:foot;
          mountains.vertex(...point(a-w,lower,r),c);
          mountains.vertex(...point(a+w,lower,r),c);
          mountains.vertex(...point(a+.1*w,base+h*(.63+.37*whorl),r),stem);
        }
      }
    }
  }
  const mesh=mountains.mesh(parent,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}),false,false);
  mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;
}

export function makeHorizon(park,p,sunDir){
  const horizon=new T.Group(),night=park.light===4;
  const prof=park.getQualityProfile?.();
  const detailVal=prof?(prof.tier===1?0:prof.tier>=3?2:1):(park.quality===1?0:park.quality>=3?2:1);
  const milkyVal=prof?(prof.milkyWay?(prof.tier>=3?1.28:1.0):0):(park.quality===1?0:1.0);
  const meteorVal=park.soft?0:prof?(prof.meteors?1:0):(park.quality===1?0:1);
  const dome=new T.Mesh(new T.SphereGeometry(450,48,32),
    new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,customProgramCacheKey:()=>'horizon-dome-v4',
      defines:park.streamOptions?.legacySea?{COAST_LEGACY:1}:{},uniforms:{
      seaHaze:{value:rgb(p[2]).clone()},
      top:{value:rgb(p[0]).clone()},bottom:{value:rgb(p[1]).clone()},sun:{value:sunDir},sunColor:{value:rgb(p[5]).clone()},
      night:{value:night?1:0},winter:{value:park.season===4?1:0},
      cloudShape:{value:[1,1.05,.81,1.32,1.56][park.season]||1},
      twilight:{value:park.light===3?1:park.light===1?.54:0},
      dusk:{value:park.light===3?1:0},
      time:park.soft?{value:0}:park.time,
      cloudCover:{value:0},
      detail:{value:detailVal},
      milkyWay:{value:milkyVal},
      meteors:{value:meteorVal}
    },vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,fragmentShader:`
      uniform vec3 top,bottom,sun,sunColor,seaHaze;
      uniform float night,winter,twilight,dusk,time,detail,milkyWay,meteors,cloudCover,cloudShape;
      varying vec3 dir;
      float hash(vec2 a){
        vec3 p=fract(a.xyx*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec2 pos){
        vec2 u=fract(pos),i=floor(pos);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      float starfield(vec2 pos,float threshold){
        vec2 c=floor(pos);
        float v=hash(c),rare=smoothstep(threshold,1.,v);
        if(rare<=0.)return 0.;
        vec2 offset=fract(pos)-.5+vec2(hash(c*.741)-.5,hash(c*1.79)-.5)*.58;
        float light=1.-smoothstep(.014,.11+.05*rare,length(offset));
        return light*rare*(.88+.12*sin(1.8*time+412.*v));
      }
      float shootingStar(vec3 d,float t,float period,float seedOff){
        float cyc=floor(t/period),ph=fract(t/period);
        if(ph>.095)return 0.;
        float u=ph/.095;
        float az=hash(vec2(cyc+seedOff,1.7))*6.28318;
        float el=.34+hash(vec2(cyc+seedOff,4.3))*.38;
        vec3 start=normalize(vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)));
        vec3 tang=normalize(cross(start,vec3(0.,1.,0.)));
        vec3 down=normalize(cross(tang,start));
        float dirSign=hash(vec2(cyc+seedOff,8.9))>.5?1.:-1.;
        vec3 travel=normalize(tang*dirSign*.86+down*.51);
        vec3 head=normalize(start+travel*(u*.27));
        vec3 rel=d-head;
        float along=dot(rel,-travel);
        float tailLen=.092;
        float clamped=clamp(along,0.,tailLen);
        float dist=length(rel+travel*clamped);
        float core=exp(-dist*dist*210000.);
        float trail=pow(max(0.,1.-clamped/tailLen),1.65);
        float env=sin(u*3.14159);
        return core*trail*env*smoothstep(.20,.38,d.y);
      }
      vec3 aurora(vec3 d,float t){
        float north=1.-smoothstep(-.35,.45,d.z);
        float bandH=smoothstep(.12,.28,d.y)*(1.-smoothstep(.46,.68,d.y));
        if(north*bandH<.002)return vec3(0.);
        vec2 uv=vec2(d.x/(d.y+.42),d.z/(d.y+.42));
        float fold=noise(uv*1.85+vec2(t*.045,-t*.022));
        float wave1=sin(uv.x*3.4+fold*4.2+t*.16);
        float wave2=sin(uv.x*6.1-fold*2.8-t*.11);
        float curtain=smoothstep(.15,.92,wave1*.62+wave2*.38);
        float rays=.68+.32*noise(vec2(uv.x*16.+t*.08,d.y*4.));
        float alt=clamp((d.y-.16)/.38,0.,1.);
        vec3 col=mix(vec3(.24,.88,.70),vec3(.36,.55,.94),alt);
        return col*curtain*rays*north*bandH*.36;
      }
      void main(){
        vec3 d=normalize(dir);
        float height=max(d.y,0.);
        #ifndef COAST_LEGACY
          // 只在面向海面的窄角带里把 max(y,0) 换成端点斜率连续的正部近似。
          // 避免后续的夜色 0.4 次幂把零高度处的折角放大成细横线。
          float reach=clamp((cameraPosition.y+.52)/max(-d.y,.001),0.,380.);
          vec2 seaXZ=cameraPosition.xz+d.xz*reach;
          float coast=smoothstep(105.,205.,seaXZ.x);
          coast=max(coast,smoothstep(112.,218.,seaXZ.y)*smoothstep(8.,95.,seaXZ.x));
          const float band=.068;
          float easeY=clamp(d.y+band,0.,2.*band);
          height=mix(height,max(d.y-band,0.)+easeY*easeY/(4.*band),coast);
        #endif
        float h=clamp(height*1.28,0.,1.);
        vec3 sky=mix(bottom,top,pow(h,mix(.54,.40,night)))*mix(1.02,1.,night);
        float a=distance(d,sun);
        // 黄昏橙红落日霞光：太阳方位低空浓烈橙红与紫霞过渡
        sky+=.18*twilight*vec3(.64,.085,.185)*exp(-abs(.26-height)*6.8);
        if(dusk>.001){
          float sunSide=max(0.,dot(normalize(vec2(d.x,d.z)),normalize(vec2(sun.x,sun.z))));
          float sunsetBand=exp(-height*4.4)*pow(sunSide,1.75);
          sky+=vec3(1.0,.36,.12)*sunsetBand*.45*dusk;
          sky+=vec3(1.0,.62,.24)*exp(-a*2.8)*.27*dusk;
        }
        sky+=sunColor*(.27*exp(-a*4.2)+.60*exp(-a*13.)+.77*exp(-a*32.))*(1.-.94*night);
        float disc=1.-smoothstep(.035,.040,a);
        if(night>.001){
          vec3 daySky=sky;
          disc*=smoothstep(.04,.043,distance(d,normalize(sun+vec3(.025,.008,0.))));
          // 柔和月晕与大气冰环
          sky+=vec3(.20,.29,.44)*exp(-a*11.)*.74;
          float ringDist=(a-.145)/.042;
          sky+=vec3(.13,.20,.34)*exp(-ringDist*ringDist)*.17;
          sky+=vec3(.06,.11,.19)*exp(-a*3.6);
          // 星空与银河从 .05 以上才有贡献。北斗最低仰角远高于此处，光斑已衰减到浮点零。
          if(d.y>.05){
            vec2 ss=(d.xz/max(.55,d.y+.41)+d.y*.4)*124.;
            float stars=starfield(ss,.981)+.46*starfield(ss*1.95,.960);
            // 观星台夜空西北方向可辨北斗七星小星群
            float dipper=0.;
            // 以七个星点单位方向的包围盒向每侧再放宽 .13；其外光斑指数项低于 exp(-152)。
            if(d.x<-.14&&d.z<-.50&&d.y>.14&&d.y<.66){
              dipper+=exp(-pow(distance(d,normalize(vec3(-.56,.44,-.70)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.50,.47,-.73)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.44,.46,-.77)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.38,.43,-.82)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.36,.37,-.86)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.28,.36,-.89)))*95.,2.));
              dipper+=exp(-pow(distance(d,normalize(vec3(-.28,.43,-.86)))*95.,2.));
            }
            // 璀璨斜跨夜空银河星带（从西南升起，横贯西湖、西北世界树与北林径上空，柔滑星云与细密微星海）
            vec3 galN=normalize(vec3(.42,.80,.42));
            float galCoord=dot(d,galN);
            float galBand=exp(-galCoord*galCoord*16.)*smoothstep(.05,.26,d.y);
            float galCore=exp(-galCoord*galCoord*54.)*smoothstep(.09,.32,d.y);
            vec3 galU=normalize(cross(vec3(0.,1.,0.),galN));
            vec3 galV=cross(galN,galU);
            vec2 gUv=vec2(dot(d,galU)*3.4,galCoord*3.8+dot(d,galV)*.45);
            float dustA=noise(gUv*1.8)*.55+noise(gUv*3.9+vec2(2.3,1.7))*.30+noise(gUv*8.2+vec2(6.1,3.4))*.15;
            float dustB=noise(gUv*4.6+vec2(4.1,2.7))*.65+noise(gUv*10.4+vec2(1.2,7.3))*.35;
            float rift=smoothstep(.35,.78,noise(vec2(gUv.x*2.6,gUv.y*5.2)+vec2(9.2,1.5)));
            float mwCloud=smoothstep(.24,.82,dustA*.62+dustB*.38)*(1.-rift*.28);
            float mwStars=(starfield(ss*2.25,.915)+.65*starfield(ss*3.45,.900))*galBand;
            vec3 mwCol=mix(vec3(.24,.40,.78),vec3(.82,.89,1.0),galCore*.62+dustB*.38);
            mwCol=mix(mwCol,vec3(.68,.54,.92),smoothstep(.44,.82,dustA)*.28);
            sky+=mwCol*(galBand*mwCloud*.30+galCore*.16)*milkyWay;
            sky+=vec3(.92,.96,1.)*(stars+mwStars*1.35*milkyWay)*smoothstep(.06,.24,d.y);
            sky+=vec3(1.,.96,.84)*min(1.,dipper)*(.85+.15*sin(time*1.6));
            if(meteors>.5){
              sky+=vec3(1.,.96,.88)*shootingStar(d,time,10.5,0.)*1.45;
              if(detail>1.5)sky+=vec3(.88,.95,1.)*shootingStar(d,time+4.7,14.2,37.)*1.25;
            }
            if(detail>.5&&winter>.5)sky+=aurora(d,time);
          }
          sky=mix(daySky,sky,night);
        }
        sky=mix(sky,night>.5?vec3(1.,.985,.94):vec3(1.52,1.40,1.23),disc);
        // 在穹顶上绘制平缓飘动的云，晨昏增加橙红霞底与金边亮缘，保持低画质下的远山轮廓。
        // 云层与阴云渐变的下界不同，均在其权重为零时略过噪声求值。
        if(d.y>(cloudCover>.001?-.03:.033)){
          vec2 p=d.xz/max(.081,height+.115);
          p.y*=cloudShape;
          p+=vec2(.004,-.0024)*time;
          float cloud=.596*noise(p*1.43)+.284*noise(p*3.42+1.9);
          if(detail>.5)cloud+=.119*noise(p*9.+.009*time)+.048*noise(p*18.1);
          else cloud+=.071;
          float rim=smoothstep(.57,.64,cloud);
          float cover=smoothstep(.51,.75,cloud)*.60+rim*.29;
          cover*=smoothstep(.033,.205,d.y)*(1.-.786*night)*(1.-.68*exp(-a*6.7));
          vec3 sunsetCloud=mix(vec3(1.,.54,.30),vec3(1.,.80,.52),rim);
          vec3 white=mix(mix(bottom,top,.34),mix(vec3(1.),dusk>.5?sunsetCloud:sunColor,.45*twilight+.28*dusk),.40+.49*rim);
          if(night>.5){
            white=mix(top,bottom,.41)+vec3(.10,.15,.22)*exp(-a*4.5);
          }else if(detail>.5){
            vec2 sunStep=normalize(sun.xz+vec2(1e-4))*.16;
            float cSun=.596*noise((p+sunStep)*1.43)+.284*noise((p+sunStep)*3.42+1.9);
            float edgeLit=smoothstep(.0,.16,cloud-cSun)*smoothstep(.48,.66,cloud);
            float sunProx=exp(-a*2.2);
            vec3 silver=mix(vec3(1.,.98,.94),dusk>.5?vec3(1.15,.52,.22):sunColor*vec3(1.22,.96,.78),.38+.62*twilight);
            white+=silver*edgeLit*(.24+.72*twilight)*(.32+.68*sunProx);
          }
          sky=mix(sky,white,cover);
          if(cloudCover>.001){
            float depth=smoothstep(.27,.78,cloud);
            vec3 ceiling=mix(vec3(.44,.58,.67),vec3(.17,.26,.34),depth);
            if(night>.5)ceiling=mix(bottom,top,.22+.55*depth);
            else if(twilight>.1)ceiling=mix(ceiling,vec3(.48,.31,.34),.43*(1.-depth));
            float overcast=cloudCover*(.50+.46*depth)*smoothstep(-.03,.085,d.y);
            sky=mix(sky,ceiling,overcast);
          }
        }
        #ifdef COAST_LEGACY
        float seaAz=atan(d.x,d.z);
        float seaMask=smoothstep(-.32,.22,seaAz)*(1.-smoothstep(1.38,2.08,seaAz))*(1.-smoothstep(-.06,.045,d.y));
        vec3 seaHoriz=mix(night>.5?vec3(.07,.17,.29):(dusk>.5?vec3(.30,.40,.54):vec3(.22,.52,.70)),bottom,.48);
        sky=mix(sky,seaHoriz,seaMask*.85);
        #else
        // 用射线向海面延伸的位置决定雾层权重。正东与东南连续，无方位角分支。
        float seaMask=coast*(1.-smoothstep(-.235,.095,d.y));
        vec3 saltMist=mix(seaHaze,sky,.12+.26*smoothstep(-.14,.025,d.y));
        sky=mix(sky,saltMist,seaMask);
        #endif
        gl_FragColor=vec4(sky+vec3(.023,.009,.0)*exp(-a*4.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifndef COAST_LEGACY
          // 天际过渡外圈也保留少量固定抖动，避免整屏缩放或高处俯视时出现一圈阶梯。
          float mistGrain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
          gl_FragColor.rgb+=mistGrain*max(seaMask,.55*(1.-smoothstep(.01,.21,abs(d.y))))/255.;
        #endif
      }`}));
  // 让前景先写深度，穹顶只着色未覆盖的像素。保持在透明海面和云层之前，不写入深度。
  dome.userData.ownMaterial=true;dome.userData.noOcclude=true;dome.renderOrder=1;horizon.add(dome);
  horizon.userData.cloudCover=dome.material.uniforms.cloudCover;
  horizon.userData.skyUniforms=dome.material.uniforms;
  escarpment(horizon,park,p);
  return horizon;
}

// 树冠用不规则的多层垂枝。不同树高和树幅打散整齐的轮廓，背景树没有编号。
export function fir(batch,x,y,z,h,r,shade,winter,jitter,near){
  const rand=random(jitter),tiers=near?5:4,parts=near?9:6;
  const bark=tint('#472e2c','#855b46',rand());
  // 北谷的树干延入坡面，树梢与树冠保持原高，斜坡一侧也有根基。
  const root=z< -119&&z> -253?.38:0;
  batch.tube(x,y+h*.294-root*.5,z,.094+r*.052,h*.68+root,.069,bark,6);
  const lean=(rand()-.5)*.47;
  for(let layer=0;layer<tiers;layer++){
    const f=layer/(tiers-1),angle=TAU*rand();
    const radius=r*(1-f*.621)*(.88+rand()*.17);
    const height=(.82+.34*rand())*h*(.391-.12*f);
    const base=y+h*(.158+f*.543),mid=x+f*lean;
    const top=[x+(f+.18)*lean,base+height,z];
    const tintTop=tint(shade,winter?'#89aabd':'#b1c368',.039+f*(winter?.295:.155));
    const rim=[];
    for(let k=0;k<parts;k++){
      const a=angle+TAU*k/parts;
      const radiusAt=radius*(.73+rand()*.35);
      rim.push([mid+Math.sin(a)*radiusAt,base+height*rand()*.092,z+Math.cos(a)*radiusAt]);
    }
    for(let k=0;k<parts;k++){
      const a=rim[k],b=rim[(k+1)%parts];
      const shade=tone(tintTop,.64+.67*rand());
      const peak=tone(shade,1.31);
      if(near){
        const c=[(a[0]+b[0])*.5*1.16-.16*mid,base-height*(.027+.035*rand()),(a[2]+b[2])*.58-.16*z];
        batch.vertex(...a,shade);batch.vertex(...c,shade);batch.vertex(...top,peak,.015);
        batch.vertex(...c,shade);batch.vertex(...b,tone(shade,.847));batch.vertex(...top,peak,.015);
      }else batch.tri(a,b,top,shade);
      if(winter){
        const cap=pt=>[mix(pt[0],top[0],.131),mix(pt[1],top[1],.197+rand()*.063),mix(pt[2],top[2],.131)];
        batch.tri(cap(a),cap(b),[top[0],top[1]+.064,top[2]],tone('#e5f3f7',.784+.273*rand()),.013);
      }
    }
  }
}

// 在清晨或傍晚、枝叶间距较大的地方留几条与太阳同向的柔和林间光束（四档画质缩放，极致省电关闭）。
export function lightVeils(park,parent,k){
  const prof=park.getQualityProfile?.();
  if((prof?!prof.sunbeams:park.quality===1)||park.light===4||k<0)return;
  // Tiles 0..2 are already covered by AtmosphereSystem sunbeams; avoid duplicate beams & indoor clipping.
  if(park.atmosphere&&k<=2)return;
  const count=prof?Math.max(2,Math.min(6,Math.round((prof.sunbeamCount||5)*.6))):4;
  const rand=random(9291+k*285);
  const sd=park.atmo?.sunDir?.value||new T.Vector3(0.45,0.55,-0.70);
  const sy=Math.max(.34,sd.y);
  const shiftX=clamp(-sd.x/sy,-1.35,1.35)*5.4;
  const shiftZ=clamp(-sd.z/sy,-1.35,1.35)*5.4;
  const hitsHouse=(bx,bz,pad)=>{
    for(const h of Object.values(dwellings)){
      if(Math.abs(bx-h.x)<h.w+pad&&Math.abs(bz-h.z)<h.d+pad+2.4)return true;
    }
    return false;
  };
  const verts=[],tex=[];
  for(let i=0;i<count;i++){
    const x=(rand()-.5)*19,z=-k*40-4-i*(34/count);
    const w=.75+1.35*rand();
    if((x<-4&&Math.abs(z+34)<10)||(x>5&&Math.abs(z+64)<11)||(x>4&&Math.abs(z+21)<12))continue;
    if(hitsHouse(x,z,w+1.8)||hitsHouse(x+shiftX*.5,z+shiftZ*.5,w+1.6)||hitsHouse(x+shiftX,z+shiftZ,w+1.6))continue;
    const y=.29+rand()*.62;
    const left=[x-w,y,z],right=[x+w,y,z],p=[x+shiftX-w*.42,12,z+shiftZ],q=[x+shiftX+w*.42,12,z+shiftZ];
    verts.push(...left,...right,...q,...left,...q,...p);
    tex.push(0,0,1,0,1,1,0,0,1,1,0,1);
  }
  if(!verts.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  const mat=veilMaterial(park);
  const beams=new T.Mesh(g,mat);beams.userData.ownMaterial=true;beams.userData.noOcclude=true;
  beams.visible=!park.indoor;
  parent.add(beams);
  park.animate(()=>{beams.visible=!park.indoor;});
}

export function veilMaterial(park){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    customProgramCacheKey:()=>'landscape-light-veils-v1',
    uniforms:{
      time:park.time,
      amount:{value:park.light===2?.028:.052},
      tint:{value:rgb(park.light===3?'#ffa65e':park.light===1?'#ffdf9e':'#fff1c2')}
    },
    vertexShader:`varying vec2 p;varying float d;void main(){
      p=uv;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 p;varying float d;uniform float time,amount;uniform vec3 tint;void main(){
      float f=sin(.27*time+p.x*23.);
      float mote=.90+.10*sin(p.y*26.-time*1.3+p.x*11.);
      float shape=pow(max(0.,1.-abs(p.x-.5)*2.),2.1)+.14*(1.-smoothstep(.0,.12,abs(p.x-.78)));
      float opacity=shape*(.84+.16*f)*mote*smoothstep(.0,.18,p.y)*(1.-smoothstep(.46,1.,p.y));
      opacity*=smoothstep(1.6,6.5,d)*(1.-smoothstep(24.,52.,d));
      gl_FragColor=vec4(tint,opacity*amount);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`
  });
}

export function undergrowth(park,cover,x,y,z,r,seed){
  const rand=random(seed*261);
  if(park.season===4){
    for(let j=0;j<4;j++){
      const a=TAU*rand(),q=rand()*.37,dx=x+Math.sin(a)*r*.78,dz=z+Math.cos(a)*r*.73;
      cover.ell(dx,y+r*.39,dz,.095+q,.12+q*.81,.153+q,'#e5f0f6');
    }
    return;
  }
  const autumn=park.season===3;
  for(let j=0;j<10;j++){
    const a=j*TAU/10,dx=Math.cos(a),dz=Math.sin(a),w=rand()*.19+.091;
    const h=(.39+rand()*.66)*r,f=(.58+rand()*.42)*r;
    const joint=[x+dx*f*.52,y+h*.83,z+dz*f*.52];
    const left=[joint[0]-w*dz,joint[1]-.083,joint[2]+w*dx];
    const right=[joint[0]+w*dz,joint[1]-.083,joint[2]-w*dx];
    const tip=[x+dx*f,y+h*.84,z+dz*f];
    const c=tint(autumn?'#773f23':'#1b5536',autumn?'#efb83e':'#acc657',rand()*.9);
    cover.tri([x,y-.04,z],left,joint,c);cover.tri([x,y-.04,z],joint,right,tone(c,.75));
    cover.tri(left,joint,tip,c,.038);cover.tri(joint,right,tip,tone(c,.75),.038);
  }
  if(park.total>=25&&seed%3!==0){
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      const stem=[x+Math.sin(a)*r*.53,y+r*(.74+rand()*.5),z+Math.cos(a)*r*.57];
      const c=i%3===1?'#ffd66f':seed%2?'#ffdacf':'#fffedc';
      cover.branch([x,y,z],stem,.012,.009,'#60933a',3);
      for(let j=0;j<5;j++){
        const p=j*TAU/5;
        const pt=t=>[stem[0]+Math.cos(t)*.112,stem[1]+.042+.067*Math.sin(t),stem[2]+.078*Math.sin(t)];
        cover.tri(stem,pt(p-.55),pt(p+.55),c,.008);
      }
      cover.ell(stem[0],stem[1]+.043,stem[2]+.049,.039,.032,.042,'#ed9030');
    }
  }
}
