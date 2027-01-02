// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {dwellings,track,terrain,smooth,mix} from './atlas.js';
import {Batch,TAU,tone,tint,makeSign} from './geometry.js';
import {Joinery,wood,cedar,shade,honey,oak,deep,fern,ink,gold,paper,group,own,luminous,
  finish,haloMap,glowAt,leaf,daisy,plant,lantern,logStack} from './craft.js';
import {furnish} from './hearth.js';

const skylight=3.74, ridge=6.65;
const keyhole=.93;

// 分段拼装实墙，门窗都是真正的开口，室内外共用同一组立柱和窗框。
export function windowVista(h){
  const innerTop=h.night?'#7aa8d8':h.light===3?'#ffad6b':h.light===1?'#ffe0a8':h.snow?'#d8eefc':'#c8ebf0';
  const innerBot=h.night?'#35537a':h.light===3?'#ffd2a2':h.light===1?'#fff0cc':h.snow?'#eef8ff':'#f7f3df';
  const innerAlpha=h.night?.15:h.light===3?.14:h.light===1?.13:h.snow?.12:.095;
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.FrontSide,
    uniforms:{
      topCol:{value:new T.Color(innerTop)},
      botCol:{value:new T.Color(innerBot)},
      alpha:{value:innerAlpha},
      frost:{value:h.snow?1:0}
    },
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform vec3 topCol,botCol;uniform float alpha,frost;
      void main(){
        vec2 edge=abs(vUv-.5)*2.;
        float rim=smoothstep(.42,1.,max(edge.x,edge.y));
        float topGlow=smoothstep(.45,1.,vUv.y)*.65;
        float cornerFrost=frost*smoothstep(.76,1.35,length(edge))*.24;
        vec3 col=mix(botCol,topCol,smoothstep(.15,.92,vUv.y));
        col=mix(col,vec3(.92,.97,1.),cornerFrost*2.2);
        float a=alpha*(.22+.78*max(rim,topGlow))+cornerFrost;
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function wall(h,x,z,yaw,length,openings){
  const base=group(h.root,x,0,z,yaw);
  const b=new Joinery(243+x*124+z*7),inside=new Joinery(365);
  const corner=h.library?'#543327':'#5b3222';
  const filling=h.library?'#688779':'#e6bf8f';
  const solid=(a,c,bottom,top)=>{
    if(c-a<.002||top-bottom<.002)return;
    const mid=(a+c)/2,width=c-a,height=top-bottom;
    b.box(mid,(top+bottom)/2,0,width,height,.208,corner);
    for(let j=0;j<18;j++){
      const hi=Math.min((j+1)*skylight/18,top),lo=Math.max(bottom,j*skylight/18);
      if(hi-lo<.006)continue;
      b.box(mid,(hi+lo)/2,.132,width,hi-lo-.005,.08,tone(h.library?'#85503c':'#b4673f',.8+.38*b.rand()),[.058,0,0],1);
    }
    if(top>.84){
      const lo=Math.max(.84,bottom);
      inside.slate(mid,(lo+top)/2,-.131,width,top-lo,.066,tone(filling,.96+.07*b.rand()));
    }
    if(bottom<.85){
      const hi=Math.min(.85,top);
      const n=Math.ceil(width/.227);
      for(let i=0;i<n;i++)
        inside.box(a+width/n*(i+.5),(hi+bottom)/2,-.15,width/n-.009,hi-bottom,.093,tone(wood,.81+.34*b.rand()));
      inside.box(mid,.10,-.22,width,.19,.08,cedar);
      inside.box(mid,.854,-.21,width,.096,.12,oak);
    }
  };
  let left=-length;
  const glazing=[];
  for(const [cx,width,lo,hi] of openings){
    const from=cx-width/2,to=cx+width/2;
    solid(left,from,0,skylight);solid(from,to,0,lo);solid(from,to,hi,skylight);
    left=to;
    for(const side of [-1,1]){
      const edge=cx+side*(width/2+.03);
      b.box(edge,(lo+hi)/2,.075,.157,hi-lo+.22,.39,corner);
      b.box(edge,(lo+hi)/2,.289,.09,hi-lo+.25,.035,oak);
      inside.box(edge,(lo+hi)/2,-.146,.161,hi-lo+.195,.202,wood);
      inside.box(edge+side*.047,(lo+hi)/2,-.259,.03,hi-lo+.219,.02,honey);
    }
    b.box(cx,hi+.054,.088,width+.37,.14,.41,corner);
    inside.box(cx,hi+.04,-.182,width+.33,.157,.19,wood);
    if(!lo)continue;
    const mid=(lo+hi)/2;
    b.box(cx,lo,.10,width+.41,.145,.56,wood);
    b.box(cx,lo+.055,.22,width+.44,.049,.42,honey);
    inside.box(cx,lo,-.23,width+.38,.136,.35,oak);
    const n=width>2.32?3:2;
    for(let j=1;j<n;j++){
      const t=from+j*width/n;
      b.box(t,mid,.073,.068,hi-lo,.159,cedar);inside.box(t,mid,-.028,.061,hi-lo,.067,honey);
    }
    for(const y of [mid+.11,hi-.34]){
      b.box(cx,y,.075,width,.066,.126,cedar);inside.box(cx,y,-.024,width,.043,.074,oak);
    }
    glazing.push([cx,mid,width,hi-lo]);
    if(yaw===0 && !h.library){
      const sign=Math.sign(cx),sx=cx+sign*(width/2+.41);
      for(let j=-1;j<=1;j++)b.box(sx+.165*j,mid,.21,.159,hi-lo+.03,.08,tone(fern,.69+b.rand()*.35));
      for(const dy of [-.64,.67])b.box(sx,mid+dy,.292,.52,.095,.096,deep);
      b.beam([sx-.21*sign,mid-.63,.285],[sx+.21*sign,mid+.65,.285],.08,.077,deep);
    }
  }
  solid(left,length,0,skylight);
  for(const side of [-1,1]){
    b.box(side*(length-.01),1.83,.002,.255,3.87,.46,corner);
    inside.box(side*(length-.17),1.88,-.242,.207,3.8,.169,cedar);
  }
  b.box(0,skylight-.115,.08,length*2+.4,.272,.4,shade);
  inside.box(0,skylight-.113,-.193,length*2,.26,.294,wood);
  b.mesh(base,h.outer);inside.mesh(base,h.inner,false);
  // 外侧留随时间变化的窗面反光与黄昏夜晚琥珀暖透光，内侧加轻透窗景柔光与冬季窗角微霜。
  if(glazing.length){
    const pane=new Batch();
    for(const [cx,y,w,t] of glazing)pane.quad([cx-w/2,y-t/2,.005],[cx+w/2,y-t/2,.005],[cx+w/2,y+t/2,.005],[cx-w/2,y+t/2,.005],'#ffffff');
    const outCol=h.night?'#ffb65e':h.light===3?'#ffa24c':h.light===1?'#ffd294':h.snow?'#b4dce9':'#9ad3d9';
    const outOp=h.night?.54:h.light===3?.38:h.light===1?.19:.135;
    const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:outOp,color:outCol,side:T.FrontSide});
    own(pane.mesh(base,material,false,false));
    if(h.evening){
      for(const [cx,y,w,t] of glazing){
        const haloW=w*1.55, haloH=t*1.45;
        const glow=glowAt(h,base,cx,y,.26,haloW,haloH,h.night?'#ffb052':'#ffa248',h.night?.38:.24);
        glow.userData.noOcclude=true;
      }
    }
    const vistaMat=windowVista(h);
    for(let gi=0;gi<glazing.length;gi++){
      const [cx,y,w,t]=glazing[gi];
      const innerPane=new T.Mesh(new T.PlaneGeometry(w,t),vistaMat);
      innerPane.position.set(cx,y,-.012);
      innerPane.rotation.y=Math.PI;
      innerPane.renderOrder=2;
      innerPane.userData.noOcclude=true;
      if(gi===0)own(innerPane);
      base.add(innerPane);
    }
  }
}

function roof(h,b,inside,lit){
  const {w,d}=h, height=ridge-skylight;
  const angle=Math.atan2(height,w),run=Math.hypot(w,height);
  const roofColor=h.library?'#385c62':'#73392b',snow='#e2f1f5';
  const shingles=h.library?['#305359','#446361','#3e585b','#365e6b']:['#8e3f2b','#914f33','#ae5637','#9e4327'];
  const front=d+.83;
  // 山墙上的八角玫瑰窗和榫接木梁。
  for(const sign of [1,-1]){
    b.tri([-w,skylight,sign*d],[w,skylight,sign*d],[0,ridge,sign*d],oak);
    b.tri([-w,skylight,sign*(d-.07)],[w,skylight,sign*(d-.07)],[0,ridge,sign*(d-.07)],h.library?'#69503c':'#a36d44');
    for(let i=-10;i<=10;i++){
      const x=i*.41,ht=height*(1-(Math.abs(x)+.2)/w);
      b.box(x,skylight+ht/2,sign*(d+.04),.392,ht,.11,tone(h.library?wood:oak,.75+.44*b.rand()));
    }
    b.box(0,skylight,sign*(d+.26),w*2+.85,.214,.53,shade);
    b.box(0,skylight+.16,sign*(d+.28),w*2+.88,.08,.35,honey);
    b.box(0,skylight+height*.5,sign*(d+.14),.2,height,.29,cedar);
    for(const side of [-1,1]){
      b.beam([side*.31,skylight+.12,sign*(d+.13)],[side*2.34,skylight+1.45,sign*(d+.13)],.18,.19,cedar);
      b.box(side*2.33,skylight+.78,sign*(d+.13),.18,1.38,.20,cedar);
    }
    if(sign!==1)continue;
    const y=skylight+1.34;
    b.tube(0,y,d+.32,.86,.28,.87,shade,16,[Math.PI/2,0,0]);
    b.tube(0,y,d+.472,.763,.07,.767,honey,16,[Math.PI/2,0,0]);
    lit.tube(0,y,d+.508,.675,.035,.677,h.evening?'#ffd083':'#a0d7c6',16,[Math.PI/2,0,0]);
    for(let k=0;k<8;k++){
      const a=k*TAU/8;
      b.beam([0,y,d+.563],[Math.cos(a)*.72,y+Math.sin(a)*.72,d+.564],.058,.054,shade);
    }
    b.tube(0,y,d+.58,.145,.072,.15,gold,8,[Math.PI/2,0,0]);
    if(h.evening)glowAt(h,h.root,0,y,d+.644,3.6,3.6,'#ff9e51',.31);
  }
  for(const sign of [-1,1]){
    const rot=[0,0,-sign*angle];
    b.box(sign*(w/2+.36),skylight+height/2-.21,0,run+.99,.28,2*front,roofColor,rot);
    const side=run+.89, rows=14;
    for(let r=0;r<rows;r++){
      const dist=(r+.5)*side/rows;
      const x=sign*dist*Math.cos(angle), y=ridge-dist*Math.sin(angle)+.212;
      const stride=.92, start=-front-((r%2)*stride*.5);
      for(let j=start;j<front;j+=stride){
        const a=Math.max(j,-front), end=Math.min(j+stride,front);
        if(end-a<.05)continue;
        const hue=shingles[Math.floor(b.rand()*shingles.length)];
        b.slate(x,y,(a+end)/2,side/rows+.054,.075,end-a-.014,tone(hue,.84+b.rand()*.27),[0,0,-sign*(angle-.065)]);
      }
    }
    if(h.snow){
      b.slate(sign*(w/2+.35),skylight+height/2+.14,0,run+1.13,.255,2*front+.16,snow,rot);
      for(let j=0;j<20;j++){
        const a=(j+.5)/20*(run+1);
        b.ell(sign*a*Math.cos(angle),ridge-a*Math.sin(angle)+.36,front+.045,.29,.13+b.rand()*.12,.16,snow,rot);
      }
    }
    for(const e of [-1,1]){
      b.beam([sign*(w+.85),skylight-.49,e*(front+.031)],[0,ridge+.13,e*(front+.031)],.255,.219,shade);
      b.beam([sign*(w+.84),skylight-.43,e*(front+.151)],[0,ridge+.206,e*(front+.151)],.095,.08,honey);
    }
    for(let j=0;j<21;j++)
      inside.box(sign*2.35,skylight+height/2-.188,-d+j*d/10,run+.22,.09,.387,tone(wood,.79+b.rand()*.38),rot,1);
    for(let i=-3;i<=3;i++)inside.beam([sign*4.75,3.42,i*1.18],[0,ridge-.22,i*1.18],.224,.25,cedar);
    b.box(sign*(w+.71),skylight-.45,0,.34,.3,2*front+.21,shade);
    for(let j=-3;j<=3;j++)b.beam([sign*w,2.93,j*1.2],[sign*(w+.69),skylight-.4,j*1.2],.15,.15,wood);
  }
  for(let j=-3;j<=3;j+=2){
    inside.box(0,3.61,j*1.04,w*2,.285,.255,cedar);
    for(const s of [-1,1])
      inside.beam([s*(w-.14),2.63,j*1.04],[s*(w-1.48),3.62,j*1.04],.182,.18,wood);
  }
  b.box(0,ridge+.22,0,.39,.26,2*front+.42,shade);
  if(h.snow)b.slate(0,ridge+.42,0,.51,.19,2*front+.46,snow);
  // 排烟道与屋顶相交，顶端由两圈石砖收边。
  for(let k=0;k<11;k++)for(let m=0;m<2;m++){
    const x=-1.52+(m-.5)*.478,y=5.56+k*.221;
    b.slate(x,y,-2.63,.472,.215,.84,tint('#594033','#9a7055',b.rand()));
  }
  b.slate(-1.52,7.95,-2.63,1.23,.18,1.1,ink);
  if(h.snow)b.slate(-1.52,8.09,-2.63,1.23,.12,1.16,snow);
  b.box(-1.52,8.18,-2.63,.66,.28,.62,shade);
}

function entryDoor(h,b,lit){
  const hinge=h.door=group(h.root,-keyhole,0,h.d);hinge.name='hingedDoor';
  const door=new Joinery(316),fill=h.library?'#395865':'#286054';
  door.box(keyhole,1.325,0,1.853,2.65,.141,shade);
  for(let a=0;a<10;a++)for(const side of [-1,1])
    door.box(.097+a*.185,1.32,side*.082,.176,2.592,.037,tone(fill,.83+door.rand()*.28));
  for(const side of [-1,1]){
    for(const y of [.18,1.31,2.50])door.box(keyhole,y,side*.12,1.84,.153,.072,deep);
    for(const x of [.105,1.76])door.box(x,1.32,side*.115,.128,2.604,.07,deep);
    for(const y of [.31,2.36]){
      door.box(.25,y,side*.159,.48,.08,.036,ink);
      for(const i of [0,1])door.ell(.122+i*.216,y,side*.185,.022,.022,.023,gold);
    }
    door.box(1.59,1.14,side*.162,.14,.34,.052,ink);
    door.ell(1.59,1.18,side*.262,.092,.09,.087,gold,null,0,true);
    door.tube(keyhole,1.89,side*.13,.44,.10,.44,shade,16,[1.57,0,0]);
    door.tube(keyhole,1.89,side*.185,.38,.041,.38,gold,16,[1.57,0,0]);
    door.tube(keyhole,1.89,side*.211,.333,.032,.333,deep,16,[1.57,0,0]);
    for(let j=0;j<3;j++)door.tri([.93-.16+j*.024,1.73+j*.105,side*.236],[.93+.16-j*.024,1.73+j*.105,side*.236],[.93,1.997+j*.085,side*.236],paper);
    door.box(.93,1.732,side*.238,.03,.099,.017,paper);
  }
  door.mesh(hinge,h.outer,true,true);
  for(const sign of [-1,1]){
    const x=sign*1.48;
    b.box(x,2.53,4.26,.113,.118,.48,ink);
    b.box(x,2.47,4.192,.129,.48,.074,ink);
    lantern(b,lit,x,2.052,4.45,.93);
    glowAt(h,h.root,x,2.052,4.58,1.63,1.73,'#ffb865',h.evening?.71:.25);
  }
}

function porch(h,b,lit){
  const roofTint=h.library?'#355962':'#7c4033',eave=6.51;
  b.slate(0,-.32,0,9.82,.53,8.27,'#62544e');
  for(let i=-11;i<=11;i++){
    const x=i*.431;
    b.box(x,-.084,5.16,.423,.159,2.3,tone(wood,.86+.32*b.rand()));
    b.slate(x,-.34,6.245,.421,.441,.13,tint('#624334','#846450',b.rand()));
  }
  b.box(0,-.082,6.32,10,.145,.13,honey);
  for(let j=0;j<3;j++){
    b.box(0,-.188-j*.11,6.5+j*.35,3.13,.155,.36,j===1?oak:wood);
    b.box(0,-.126-j*.11,6.678+j*.35,3.15,.053,.042,honey);
  }
  b.box(0,3.44,5.12,10.61,.188,2.97,roofTint,[.27,0,0]);
  for(let j=-12;j<=12;j++){
    b.slate(j*.421,3.567,5.12,.415,.095,3.02,tone(roofTint,.93+.28*b.rand()),[.27,0,0]);
    if(h.snow)b.ell(j*.418,3.267,6.53,.297,.13+b.rand()*.114,.32,'#f3f8ff');
    if(h.snow&&b.rand()>.62)b.tube(j*.418,3.075,6.633,.006,.36+b.rand()*.41,.084,'#cfe3eb',5);
  }
  if(h.snow)b.slate(0,3.693,5.13,10.65,.184,3.08,'#f0f8ff',[.27,0,0]);
  b.box(0,3.048,eave,10.66,.239,.16,cedar);
  b.box(0,3.148,eave+.086,10.73,.072,.087,honey);
  for(const s of [-1,1]){
    const x=s*3.12;
    for(const dx of [1.56,4.72]){
      const end=s*dx;
      b.box(end,1.543,6.079,.229,3.11,.25,cedar);
      b.slate(end,.248,6.079,.4,.489,.425,'#62524a');
      b.box(end,.519,6.079,.42,.10,.447,honey);
      b.box(end,2.84,6.079,.371,.148,.384,wood);
      b.beam([end,2.12,6.079],[end+(dx===1.56?1:-1)*s*.87,3.09,6.079],.161,.152,wood);
      b.beam([end,2.22,6.079],[end,3.36,5.28],.145,.158,wood);
    }
    for(const y of [.19,.92]){
      b.box(x,y,6.045,3.12,.108,.123,shade);
      b.box(4.68*s,y,5.12,.125,.11,1.82,shade);
    }
    b.box(x,1.011,6.03,3.22,.088,.218,honey);
    for(let j=0;j<11;j++)b.box(s*(1.81+j*.256),.535,6.05,.079,.723,.073,oak);
    for(let j=0;j<6;j++)b.box(4.68*s,.535,4.39+j*.275,.077,.74,.079,oak);
    if(h.snow)b.slate(x,1.08,6.056,3.14,.078,.244,'#e4effc');
    b.box(s*.87,2.908,6.531,.041,.506,.045,ink);
  }
  b.box(0,2.698,6.559,2.56,.684,.105,shade);
  makeSign(h.root,[h.library?'林 间 藏 书 馆':'林 间 木 屋'],[0,2.705,6.62],0,2.41,false);
  logStack(b,-3.53,-.414,6.7,7,5);
  for(const sign of [-1,1]){
    plant(b,sign*1.78,-.418,6.84,.306,!h.snow,.65);
    if(!h.snow){
      plant(b,3.15,-.416,6.66,.281,true,.86);
      plant(b,3.68,-.419,6.76,.187,false,.59);
    }
  }
  // 没有种树记录也能歇脚。花园和灯串是累计一百棵时的额外景物。
  if(h.garden||h.library){
    for(const s of [-1,1]){
      let last=null;
      for(let j=0;j<=16;j++){
        const phase=j/16,a=1.46+phase*3.48,drop=.48*Math.sin(phase*Math.PI);
        const pos=[s*a,2.999-drop,6.54];
        if(last)b.branch(last,pos,.018,.014,ink,5);
        last=pos;
        if(j%2===1){
          lit.ell(pos[0],pos[1]-.091,pos[2],.073,.087,.074,j%4===1?'#ffe489':'#ffb566');
          b.tube(pos[0],pos[1]-.036,pos[2],.026,.072,.027,ink,5);
          if(h.evening)glowAt(h,h.root,pos[0],pos[1]-.09,pos[2]+.055,.77,.77,'#ffc46a',.56);
        }
      }
      // 窗台向下垂落的花藤，冬天换成红果。
      b.box(s*3.14,.81,6.257,2.38,.33,.394,wood);
      b.box(s*3.14,.954,6.282,2.41,.094,.458,honey);
      for(let j=0;j<31;j++){
        const x=s*(2.07+j*.069),z=6.5+b.rand()*.11;
        const stem=.18+b.rand()*.529;
        for(let k=0;k<6;k++){
          const y=1.111-stem*k*.20;
          leaf(b,[x,y,z],[x+(k%2?.151:-.149),y+.072,z+.072],.076,tint('#0e5239','#8db34d',b.rand()));
        }
        if(h.snow)b.ell(x,1.14,z,.12,.072,.128,'#f1f9fa');
        for(let k=0;k<2;k++){
          const y=1.05+b.rand()*.34-stem*k*.55;
          if(h.snow)b.ell(x,y,z+.123,.059,.061,.06,'#ce3231');
          else daisy(b,x,y,z+.118,.076+b.rand()*.061,['#ffe080','#ff958a','#df4c5d','#fee8de'][j%4],.92);
        }
      }
    }
  }
}

function approach(park,h,b){
  const r=b.rand,sign=h.library?-1:1;
  const ground=(x,z)=>terrain(x+h.x,z+h.z,park.total)-h.y;
  const point=(v)=>{
    const length=h.library?14.2:11.52,t=v/length;
    return [sign*(v<1.32?0:v-1.32),7.64+1.08*Math.sin(Math.PI*t)-1.79*t];
  };
  const n=h.library?23:18;
  for(let j=0;j<n;j++){
    const [x,z]=point(j*.626);
    if(j===1)continue;
    for(const s of [-1,1]){
      const dx=x+(j<3?s*.289:r()*.133),dz=z+(j<3?0:s*.26)+r()*.099;
      const dy=ground(dx,dz);
      b.ell(dx,dy+.023,dz,.442+r()*.139,.082,.326+r()*.101,
        tint(h.snow?'#9eacb6':'#75665a',h.snow?'#ebeae0':'#dcc9a0',r()*.91),[0,r()*.61,0],0,true);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<24;j++){
      const x=s*(1.87+r()*4.48),z=7.14+r()*2.25;
      if(s===sign && z>7.59 && Math.abs(x)<5.98)continue;
      const y=ground(x,z),size=.21+r()*.56;
      b.ell(x,y+.038,z,size,.69*size,.946*size,tint('#275239',h.snow?'#75909b':'#a5bd62',r()*.71),[0,r(),0],0,true);
      if(h.snow)b.ell(x,y+.345*size,z,size*.93,.47*size,.91*size,'#f2f7fb');
      else if(h.garden||h.library)for(let k=0;k<7;k++){
        const dx=x+(r()-.5)*size,dz=z+size*.327;
        daisy(b,dx,y+(.32+r()*.43)*size,dz,.058+.069*r(),['#ff8584','#ffcb68','#ebc3ff','#f0f6d3'][j%4],.78);
      }
    }
  }
  if(h.library)return;
  const tx=track(29)-2.67,hz=-29.57,ty=terrain(tx,hz,park.total);
  b.tube(tx-h.x,ty+.88-h.y,hz-h.z,.09,1.98,.078,wood,6);
  const signBase=group(h.root,tx-h.x,ty+1.52-h.y,hz-h.z,.23);
  const plank=new Joinery(132);
  plank.box(0,0,0,1.82,.53,.13,shade);
  plank.tri([-.91,.265,.056],[-1.23,0,.056],[-.91,-.265,.056],shade);
  plank.mesh(signBase,h.outer);
  makeSign(signBase,['←  林 间 木 屋'],[0,0,.073],0,1.72,false);
  park.hit({type:'hut',title:'走进林间木屋'},tx,ty+1.5,hz,1.06);
  park.solid(tx,hz,.37);
}

// 高空使用同一栋木屋的合批外壳。轮廓、材质色、交互和坐标沿用原物。
// 仅提取对轮廓有贡献的外表面，屋瓦保留朝上面，不提交瓦底、边缘、室内与小零件。
function buildAerialShell(h,parent,park){
  const b=new Batch(361),p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  const toLocal=new T.Matrix4(),matrix=new T.Matrix4();
  h.root.updateWorldMatrix(true,true);toLocal.copy(h.root.matrixWorld).invert();
  const read=(g,i,out)=>out.fromBufferAttribute(g,i).applyMatrix4(matrix);
  const ink=new T.Color();
  const visit=o=>{
    if(!o.visible||o===h.inside||o.material===h.inner)return;
    if(o.isMesh&&!o.isInstancedMesh&&!o.material?.transparent){
      const geo=o.geometry,pos=geo?.attributes.position,col=geo?.attributes.color;
      if(pos&&col){
        matrix.multiplyMatrices(toLocal,o.matrixWorld);
        const index=geo.index, count=index?index.count:pos.count;
        for(let i=0;i<count;i+=3){
          const a=index?index.getX(i):i,c=index?index.getX(i+1):i+1,d=index?index.getX(i+2):i+2;
          read(pos,a,p);read(pos,c,q);read(pos,d,r);
          u.subVectors(q,p).cross(v.subVectors(r,p));
          const area=u.lengthSq();
          if(area<.0016)continue;
          if(geo.attributes.sway?.getX(a)===5 && u.y<=0)continue;
          b.vertex(p.x,p.y,p.z,ink.fromBufferAttribute(col,a));
          b.vertex(q.x,q.y,q.z,ink.fromBufferAttribute(col,c));
          b.vertex(r.x,r.y,r.z,ink.fromBufferAttribute(col,d));
        }
      }
    }
    for(const child of o.children)visit(child);
  };
  visit(h.root);
  // 远处玻璃遮住视线后的室内家具，无需把木屋变成空洞。
  const glass=h.evening?'#ffcd84':'#514b3f';
  for(const sign of [-1,1]){
    b.box(sign*2.96,1.87,h.d-.14,2.24,2.13,.06,glass);
    b.box(sign*(h.w-.18),1.9,-.07,.07,2.32,3.5,glass);
  }
  b.box(-2.94,1.92,-h.d+.17,2.78,2.24,.09,glass);
  const shell=b.mesh(parent,park.mat,true,true);
  shell.name='CanopyView_'+h.id;shell.position.copy(h.root.position);shell.visible=false;
  shell.userData.noOcclude=true;
  return shell;
}

export function buildLodge(park,parent,id){
  const site=dwellings[id];
  if(park.total<site.unlock)return;
  const root=group(parent,site.x,site.y,site.z);
  root.name=id;
  park.building.facade=new T.Box3(
    new T.Vector3(site.x-site.w,site.y,site.z-site.d),
    new T.Vector3(site.x+site.w,site.y+4.24,site.z+site.d));
  const h={...site,root,inside:group(root),library:id==='library',garden:park.total>=100,
    light:park.light,night:park.light===4,evening:park.light>=3,snow:park.season===4,halo:haloMap(),opening:0};
  h.outer=finish(park,h,false);h.inner=finish(park,h,true);
  h.hit=(type,title,x,y,z,r)=>park.hit({type,title,room:id},h.x+x,h.y+y,h.z+z,r);
  h.block=(x,z,w,d)=>park.solid(h.x+x,h.z+z,w,d);
  const {w,d}=h;
  const b=new Joinery(268),inside=new Joinery(413),lit=new Batch();
  // 前后墙、山墙与屋顶都为双面几何。侧窗和后窗可以直接看到真实的林木。
  wall(h,0,d,0,w,[[-2.96,2.14,.91,2.82],[0,keyhole*2,0,2.65],[2.96,2.14,.91,2.82]]);
  wall(h,0,-d,Math.PI,w,h.library?[]:[[-2.94,2.74,.85,2.94]]);
  for(const s of [-1,1])wall(h,s*w,0,s*Math.PI/2,d,[[-.07,3.22,.88,2.96]]);
  roof(h,b,inside,lit);entryDoor(h,b,lit);porch(h,b,lit);approach(park,h,b);
  b.mesh(root,h.outer);inside.mesh(root,h.inner,false);luminous(lit,root);
  if(h.evening){
    for(const sx of [-1.55,1.55])park.lamp(h.x+sx,h.y+2.12,h.z+4.52,2.1,'#ffc66a',.06);
    // 窗外琥珀暖光溢射点光源（黄昏与夜晚映照窗外草地与积雪；冬雪与图书馆东窗适度柔化避免雪枝过曝）
    const prof=park.getQualityProfile?.();
    if(!prof||prof.cabinSpill!==false){
      const snowDim=h.snow?.62:1;
      const spI=(h.night?1.85:1.25)*snowDim;
      park.lamp(h.x+w+(h.library?.95:1.4),h.y+1.45,h.z-.07,spI*(h.library?.48:1),'#ffad52',.07);
      park.lamp(h.x-w-1.4,h.y+1.45,h.z-.07,spI,'#ffa848',.07);
      park.lamp(h.x-2.96,h.y+1.45,h.z+d+1.4,spI*.9,'#ffb054',.06);
      park.lamp(h.x+2.96,h.y+1.45,h.z+d+1.4,spI*.9,'#ffb054',.06);
      if(!h.library)park.lamp(h.x+2.94,h.y+1.45,h.z-d-1.4,spI*.85,'#ffa848',.06);
    }
  }

  for(const s of [-1,1]){
    h.block(s*1.56,6.079,.31);h.block(s*4.72,6.079,.32);
    h.block(s*1.78,6.84,.37);
  }
  h.block(-3.53,6.7,.9,.45);
  h.block(3.28,6.7,.64,.4);
  h.hit('outside','推门回到林间',0,1.39,d-.02,1.38);
  park.hit({type:id,title:h.library?'推门进入图书馆':'推门进入木屋'},h.x,h.y+1.45,h.z+d,1.51);
  park.hit({type:id,title:h.library?'进入个人图书馆':'走进林间木屋'},h.x,h.y+2.66,h.z+6.6,1.26);
  // 先登记外壳，首次从空中接近时才分配。随原区块释放。
  const frame=park.building;
  frame.updateAerial=(eye,high)=>{
    const d2=(eye.x-h.x)**2+(eye.z-h.z)**2+(eye.y-h.y)**2;
    const distant=!park.indoor&&park.quality<=1&&d2>(h.airShell?.visible?26*26:31*31);
    const useShell=distant||high&&eye.y>h.y+11&&d2>(h.airShell?.visible?26*26:32*32);
    if(useShell&&!h.airShell)h.airShell=buildAerialShell(h,parent,park);
    if(h.airShell)h.airShell.visible=useShell;
    root.visible=!useShell;
  };
  furnish(park,h);
  if(!h.library)park.cabinHome?.attachCabin?.(h);
  // 室内家具仅在第一人称室内可见，不参与室外第三人称镜头射线遮挡
  h.inside.traverse(o=>{if(o.isMesh)o.userData.noOcclude=true;});
  // 门廊铜风铃：随微风轻晃，进出门廊或点击时会清脆响起。
  const chimeRoot=group(root,1.24,2.88,6.22);
  const chimeBody=new Joinery(512);
  chimeBody.tube(0,-.08,0,.01,.16,.01,ink,5);
  chimeBody.tube(0,-.17,0,.115,.03,.115,gold,10);
  for(let j=0;j<4;j++){
    const a=j*Math.PI*.5+.35,len=.26+j*.045;
    chimeBody.tube(Math.cos(a)*.075,-.19-len*.5,Math.sin(a)*.075,.014,len,.014,gold,6);
  }
  chimeBody.box(0,-.58,0,.065,.18,.012,paper);
  chimeBody.mesh(chimeRoot,h.outer,false);
  const chimeState={ring:0,lastNear:false};
  park.hit({type:'chime',state:chimeState,title:'轻碰铜风铃'},h.x+1.24,h.y+2.52,h.z+6.22,.72);

  const smoke=[];
  const smokeCount=park.quality===1?5:park.quality>=2?12:10;
  const smokeTint=park.light===4?0xebd8be:park.light===3?0xffdfbc:park.light===1?0xfff1dc:0xf2f6f4;
  const smokeAlpha=park.light===4?.28:park.light===3?.34:.30;
  for(let j=0;j<smokeCount;j++){
    const puff=own(new T.Sprite(new T.SpriteMaterial({map:h.halo,color:smokeTint,transparent:true,opacity:smokeAlpha,depthWrite:false})));
    puff.userData.shared=true;puff.userData.noOcclude=true;root.add(puff);smoke.push(puff);
  }
  park.animate((t,dt)=>{
    const dx=park.x-h.x,dz=park.z-h.z,distSq=dx*dx+dz*dz;
    h.inside.visible=distSq<1024&&!park.flight.active;
    const ddx=dx*1.83,ddz=dz-d;
    const opening=park.flight.active?0:1-smooth(1.78,3.21,Math.sqrt(ddx*ddx+ddz*ddz));
    if(Math.abs(h.opening-opening)>.001){
      h.opening=park.soft?opening:mix(h.opening,opening,1-Math.exp(-18*dt));
      h.door.rotation.y=-1.64*h.opening;
      park.shadows();
    }
    const pdx=dx-1.24,pdz=dz-6.22;
    const nearPorch=!park.flight.active&&(pdx*pdx+pdz*pdz)<4.6225;
    if(nearPorch&&!chimeState.lastNear){
      chimeState.ring=1;park.events.sfx?.('chime',h.library?1:0);
    }
    chimeState.lastNear=nearPorch;
    if(!park.soft&&distSq<2025){
      chimeState.ring=Math.max(0,chimeState.ring-dt*.42);
      const amp=.05+.26*chimeState.ring;
      chimeRoot.rotation.z=Math.sin(t*(2.1+chimeState.ring*5.2))*amp;
      chimeRoot.rotation.x=Math.cos(t*(1.7+chimeState.ring*4.1))*amp*.65;
    }
    if(park.indoor||distSq>4225)return;
    const wind=Math.sin(t*.23)*.42;
    for(let i=0;i<smoke.length;i++){
      const f=(t*.115+i/smoke.length)%1;
      const sway=Math.sin(f*6.4+i*1.3+t*.55)*.34*f;
      const drift=(1.1+wind)*f+2.75*f*f;
      smoke[i].position.set(-1.52+drift,8.38+f*6.45,-2.63+sway+.26*f*Math.cos(f*4.2+i));
      const grow=.58+f*2.95+.25*Math.sin(f*5.+i);
      smoke[i].scale.set(grow*(1+.16*f),grow*(1-.08*f),1);
      const fadeIn=smooth(0,.14,f),fadeOut=Math.pow(1-f,1.38);
      smoke[i].material.opacity=smokeAlpha*fadeIn*fadeOut;
    }
  });
}
