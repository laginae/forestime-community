// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {rgb,tint,TAU} from './geometry.js';
import {mix} from './atlas.js';
const PI=Math.PI;

// 一件木雕的所有曲面合为一个索引网格。叠衣、面部、须发与手指均固定在同一局部坐标系。
class Carving {
  constructor(eco){
    this.p=[];this.c=[];this.i=[];this.eco=eco;
  }
  shell(n,rows,at,color){
    const start=this.p.length/3;
    for(let j=0;j<=rows;j++){
      for(let i=0;i<n;i++){
        const p=at(i*TAU/n,j),c=typeof color==='function'?color(i*TAU/n,j,p):rgb(color);
        this.p.push(...p);this.c.push(c.r,c.g,c.b);
        if(!j)continue;
        const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;
        this.i.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  // 横截面 [高度，半宽，前后半径，前移，左右偏心]。收尾的微小断面用于连续高光。
  rings(profiles,color,n=24,mod=null){
    this.shell(this.eco?Math.max(10,Math.round(n*.65)):n,profiles.length-1,(a,j)=>{
      const [y,w,d,z=0,x=0]=profiles[j],p=[x+w*Math.sin(a),y,z+d*Math.cos(a)];
      return mod?mod(p,a,j):p;
    },color);
  }
  oval(x,y,z,w,h,d,color,rot=null,n=14){
    const sides=this.eco?Math.max(8,Math.ceil(n*.67)):n,rows=Math.max(6,Math.ceil(sides*.66));
    const m=rot&&new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const v=new T.Vector3();
    this.shell(sides,rows,(a,j)=>{
      const t=(j/rows-.5)*Math.PI,r=Math.max(.001,Math.cos(t));
      v.set(Math.sin(a)*r*w,Math.sin(t)*h,Math.cos(a)*r*d);
      if(m)v.applyQuaternion(m);
      return [x+v.x,y+v.y,z+v.z];
    },color);
  }
  // 按曲线的平行移动标架雕刻衣褶与须发，细笔画越过前额时也不会突然翻转。
  cord(pts,r,color,tip=.5,n=7,detail=3){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),
      rows=(pts.length-1)*(this.eco?Math.max(1,detail-1):detail);
    const dir=curve.getTangent(0),vx=new T.Vector3(Math.abs(dir.x)<.8?1:0,Math.abs(dir.x)<.8?0:1,0),vz=new T.Vector3(),center=new T.Vector3(),v=new T.Vector3();
    const start=this.p.length/3,sides=this.eco?Math.max(4,n-2):n;
    this.shell(sides,rows,(a,j)=>{
      const t=j/rows;
      if(a===0){
        curve.getTangent(t,dir);curve.getPoint(t,center);
        vx.addScaledVector(dir,-dir.dot(vx)).normalize();vz.crossVectors(vx,dir).normalize();
      }
      const size=typeof r==='function'?r(t):r*mix(1,tip,t);
      return v.copy(center).addScaledVector(vx,Math.sin(a)*size).addScaledVector(vz,Math.cos(a)*size).toArray();
    },color);
    // 端面也封口，尤其是横向观看的袖口和发梢。
    const last=start+sides*rows;
    for(let j=1;j<sides-1;j++){
      this.i.push(start,start+j+1,start+j,last,last+j,last+j+1);
    }
  }
  mesh(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.015,side:T.DoubleSide}));
    m.castShadow=true;m.receiveShadow=true;m.name='SageCarving';
    return m;
  }
}

function sculptFace(s,index){
  const monk=index===0,scholar=index===1,lens=index===2,elder=index===3;
  const hair=['#534439','#22222a','#291b1b','#e0dbcc'][index],
    brow=monk?'#573a2f':elder?'#a09893':hair,
    skin=['#d29463','#d9a16d','#d99a73','#dfb18f'][index],ink='#3f271f';
  const warm=tint(skin,'#aa3a24',.22),dark=tint(skin,'#70301d',.57);
  const width=monk?1.055:elder?.937:1,depth=lens?1.03:.997;
  const profile=[
    [1.181,.02,.04,.097],[1.2,.082,.104,.102],[1.23,.135,.146,.080],[1.264,.167,.180,.064],
    [1.312,.19,.216,.037],[1.353,.213,.239,.024],[1.392,.233,.258,.016],
    [1.435,.253,.270,.008],[1.479,.256,.272,.002],[1.515,.258,.272,-.004],[1.552,.262,.28,0],
    [1.602,.266,.277,-.003],[1.666,.267,.272,-.013],[1.717,.252,.254,-.013],
    [1.772,.223,.234,-.022],[1.812,.181,.194,-.019],[1.843,.121,.135,-.019],
    [1.865,.06,.069,-.02],[1.87,.002,.002,-.02]];
  const cheek=tint(skin,'#bd5339',.62);
  s.rings(profile,(a,j,p)=>{
    const k=Math.max(0,Math.cos(a))**4;
    const blush=Math.exp(-(((Math.abs(p[0])-.162)/.056)**2+((p[1]-1.409)/.063)**2));
    const hollow=Math.exp(-(((Math.abs(p[0])-.096)/.085)**2+((p[1]-1.503)/.039)**2));
    return tint(tint(tint(skin,cheek,blush),dark,hollow*.31),dark,(1-k)*.10+(j<4?.11:0));
  },44,(p,a,j)=>{
    p[0]*=width;
    p[2]*=depth;
    if(j===9||j===8)p[2]-=.007*Math.pow(Math.cos(a),2);
    if(elder&&j>=5&&j<=7)p[0]*=.965;
    return p;
  });
  const cord=s.cord.bind(s),oval=s.oval.bind(s);
  for(const d of [-1,1]){
    const earX=d*(width*.252+.01);
    oval(earX,1.434,.005,.052,monk?.116:.092,.045,skin,[0,d*.29,-d*.27]);
    oval(earX+d*.009,1.443,.041,.028,.06,.008,dark,[0,d*.33,-d*.27]);
    cord([[earX,1.475,.051],[earX+.017*d,1.458,.055],[earX-.009*d,1.411,.051]],.008,skin);
    // 额头、眼睑与眉弓沿面部曲率贴合。
    const side=width*(.97+(lens?.04:0));
    function face(u,y,z=0){
      let k=1;while(k<profile.length-1&&y>profile[k][0])k++;
      const a=profile[k-1],b=profile[k],t=(y-a[0])/(b[0]-a[0]);
      const result=mix(a[3],b[3],t)+mix(a[2],b[2],t)*Math.sqrt(Math.max(0,1-(u*side/(mix(a[1],b[1],t)*width))**2));
      return [u*side*d,y,result*depth+z];
    }
    const off=monk?.009:elder?.015:0;
    const eyebrow=[face(.024,1.545+off),face(.061,1.561+off,.006),face(.112,1.567+off+d*.003,.006),face(.161,1.562,.005),face(.203,1.542,-.001)];
    cord(eyebrow,t=>.001+.012*Math.pow(Math.sin(Math.PI*t),.8)*(elder?1.16:1),brow);
    if(monk){
      cord([face(.045,1.489,-.002),face(.088,1.477,.003),face(.127,1.476,.003),face(.171,1.49,-.003)],t=>.0012+.005*Math.sin(t*Math.PI),ink);
      cord([face(.052,1.508,-.004),face(.102,1.504,.001),face(.144,1.507),face(.169,1.514,-.003)],.0027,dark);
    }else{
      oval(d*.102*side,1.486,.237*depth,.054,.022,.016,'#e5c8a9',[0,d*.43,0],20);
      oval(d*.097*side,1.49,.252*depth,.021,.019,.008,lens?'#4b3128':'#486269',[0,d*.33,0]);
      oval(d*.097*side,1.491,.257*depth,.015,.016,.006,'#2e201d');
      oval(d*.097*side-.005,1.498,.263*depth,.0045,.0045,.0025,'#ffeacc',null,9);
      oval(d*.097*side+.004,1.481,.264*depth,.0025,.0021,.0014,'#dec28a',null,8);
      cord([face(.041,1.484),face(.082,1.504,.006),face(.115,1.507,.006),face(.161,1.495,.004),face(.176,1.488)],t=>.001+.0048*Math.sin(Math.PI*t),ink);
      cord([face(.046,1.482),face(.094,1.462,.004),face(.138,1.466,.004),face(.166,1.485)],.0026,dark);
      cord([face(.033,1.502),face(.076,1.523,.003),face(.127,1.527,.003),face(.179,1.496)],t=>.0004+.0015*Math.sin(t*PI),tint(skin,dark,.7));
      if(elder)cord([face(.048,1.461),face(.092,1.451,.001),face(.139,1.451),face(.159,1.463)],.0018,tint(skin,dark,.76));
    }
    if(elder||monk){
      for(let j=0;j<2;j++)cord([face(.169,1.474-j*.012),face(.191,1.471-j*.014,.002),face(.204,1.472-j*.02)],.0019,dark);
      cord([face(.052,1.376),face(.089,1.342,.001),face(.103,1.302)],.002,dark);
    }
  }
  // 从眼眶之间向鼻尖逐渐出锋，鼻翼的外侧回到面颊平面内。
  const nz=elder?.014:lens?.011:monk?-.003:0;
  const ridge=[
    [1.377,.021,.285],[1.386,.034,.302],[1.397,.048,.318+nz],
    [1.408,.051,.324+nz],[1.418,.047,.322+nz],[1.438,.038,.308+nz*.89],
    [1.469,.033,.295+nz*.76],[1.499,.034,.287+nz*.56],
    [1.523,.042,.279+nz*.22],[1.537,.044,.277],[1.548,.045,.27],[1.558,.044,.255]
  ];
  s.shell(30,ridge.length-1,(a,j)=>{
    const [y,w,z]=ridge[j],k=Math.cos(a),u=Math.sin(a),faceDepth=.265-(y<1.4?.017:0);
    const shape=k<0?.228:mix(faceDepth-.006,z,Math.pow(k,j<5?2.4:4.1));
    return [w*u,y,shape];
  },(a,j)=>tint(skin,warm,Math.exp(-(((j-3)/3)**2))*.95));
  for(const d of [-1,1]){
    oval(d*.03,1.395,.269,.021,.016,.025,warm,[.13,d*.21,.21*d],20);
    oval(d*.027,1.386,.294,.009,.003,.005,'#7b4532');
  }
  const smile=monk?.011:lens?.004:elder?.007:.005;
  const lips=lens?.006:0;
  oval(0,1.313,.255+lips,.048,.011,.008,'#bb6e54');
  cord([[-.071,1.329+smile,.24+lips],[-.041,1.325,.258+lips],[0,1.322,.264+lips],[.042,1.325,.258+lips],[.071,1.328+smile*.73,.24+lips]],t=>.001+.0036*Math.sin(Math.PI*t),'#7e4435');
  if(elder){
    for(let k=0;k<2;k++)cord([[-.104,1.646+k*.036,.241-k*.01],[0,1.641+k*.036,.269-k*.009],[.104,1.646+k*.036,.241-k*.01]],.0018,dark);
  }
  if(scholar){
    // 文士巾帻，巾额内外两道织边。
    s.rings([[1.646,.264,.275,-.016],[1.661,.296,.302,-.012],[1.7,.293,.302,-.012],[1.77,.305,.299,-.012],[1.86,.294,.291,-.024],[1.93,.252,.264,-.04],[1.956,.01,.01,-.04]],hair,32);
    s.rings([[1.854,.201,.206,-.105],[1.947,.221,.251,-.091],[2.024,.193,.215,-.102],[2.042,.12,.18,-.101],[2.044,.004,.004,-.10]],'#222934',32);
    for(const y of [1.674,1.744])s.rings([[y,.299,.305,-.012],[y+.011,.302,.305,-.012]],'#465357',32);
    oval(0,1.714,.302,.027,.031,.012,'#d8bf72');
    oval(0,1.714,.312,.021,.025,.009,'#63998a');
    for(const d of [-1,1]){
      cord([[.086*d,1.276,.179],[.077*d,1.171,.234],[.048*d,1.027,.269],[.022*d,.905,.304]],.066,'#272328',.031);
      for(let n=0;n<7;n++){
        const u=.012*n;
        cord([[d*(.002+u),1.278,.24],[d*(.007+u),1.164,.277],[d*(.001+u*.33),1.025,.308],[d*(.005+u*.25),.906+n*.014,.354]],.014,n%2?'#352d2a':'#221e22',.04);
      }
      cord([[d*.001,1.36,.267],[d*.049,1.354,.261],[d*.084,1.324,.242],[d*.108,1.24,.21]],t=>.002+.014*Math.sin(t*Math.PI),hair);
      cord([[d*.225,1.471,.059],[d*.177,1.337,.152],[d*.113,1.246,.201]],.025,hair,.42);
      cord([[d*.256,1.64,.025],[d*.23,1.534,.112],[d*.224,1.45,.09]],.03,hair);
    }
  }
  if(lens){
    const curls=['#271e22','#452a22','#55352a','#322022'];
    oval(0,1.746,.14,.188,.089,.11,hair,null,22);
    for(let d of [-1,1]){
      for(let i=0;i<6;i++){
        const o=i/5,col=curls[i%4];
        cord([[d*(.025+.145*o),1.813+o*.043,.163-.221*o],[d*(.206+.068*o),1.761,.18-.279*o],[d*(.252+.04*o),1.653,.096-.251*o],[d*(.228+.121*o),1.459,.11-.285*o],[d*(.283+.067*o),1.313,.110-.19*o],[d*(.23+.104*o),1.135,.12-.123*o],[d*(.331+.047*o),1.019,.13-.162*o]],t=>(.043+o*.034)*(.68+Math.sin(PI*t)*.48),col,1,10,5);
      }
      for(let n=0;n<7;n++){
        const u=n/6;
        cord([[.007*d,1.757+.088*u,.239-.213*u],[.119*d,1.817+.078*u,.198-.13*u],[d*(.247+.043*u),1.746+.084*u,.159-.175*u],[d*.253,1.62,.092]],t=>.035+.029*Math.sin(PI*t),curls[n%4],1,10);
      }
      for(let j=0;j<5;j++){
        const y=1.612-j*.131;
        oval(d*(.279+.009*j),y,.05,.074,.091,.118,curls[j%4],[.24,-d*.2,.33]);
        cord([[d*.229,y+.074,.104],[d*.305,y+.026,.159],[d*.331,y-.041,.108],[d*.287,y-.045,.112]],.012,'#644138',.17);
      }
    }
    oval(0,1.569,-.147,.311,.345,.208,hair);
  }
  if(elder){
    // 银灰偏分、耳后收束的发梢和细须。顶层分缕与下方发胚保持连续。
    oval(0,1.647,-.125,.286,.262,.191,hair,null,22);
    oval(-.016,1.816,-.017,.214,.098,.206,hair,[0,.08,.056],24);
    for(const d of [-1,1]){
      oval(d*.23,1.672,-.045,.075,.172,.184,hair,[0,d*.08,d*.24],22);
      for(let j=0;j<13;j++){
        const f=j/12,tone=j%3===0?'#b5ae9f':j%3===1?'#ebe2cf':hair;
        cord([[d*.181,1.706+f*.106,.133-.103*f],[d*(.229+f*.04),1.706+.081*f,.128-.177*f],[d*(.279+.024*Math.cos(f*18)),1.637+.132*f,.067-.249*f],[d*(.263+.036*Math.sin(f*9)),1.542+.151*f,-.087-.167*f]],t=>.029*(1-t)+.004,tone);
        if(j<7)cord([[d*(.001+.005*j),1.362,.263],[d*.041,1.35+j*.001,.262],[d*.071,1.342-j*.001,.249],[d*.087,1.333-j*.002,.238]],t=>.001+.0076*Math.sin(PI*t),tone);
        if(j<7)cord([[d*.032,1.56+j*.002,.276],[d*.11,1.578+j*.002,.256],[d*.169,1.552+j*.002,.206]],t=>.001+.0027*Math.sin(PI*t),tone);
      }
      for(let j=0;j<14;j++){
        const f=j/13;
        cord([[d*(.174+.017*f),1.749+f*.031,.139-.085*f],[d*(.242+.011*f),1.748+f*.037,.099-.064*f],[d*(.276+.021*f),1.667+f*.056,.046-.076*f],[d*(.284+.033*f),1.622+f*.053,-.022-.112*f],[d*.28,1.546+f*.019,-.048-.183*f]],t=>.001+.008*Math.sin(t*PI),j%3===1?'#aeaca4':'#f7efe1');
      }
    }
    for(let j=0;j<20;j++){
      const f=j/19;
      cord([[.173+.028*f,1.749,.141-.173*f],[.106,1.806+.096*f,.176-.193*f],[-.057,1.811+.095*f,.202-.203*f],[-.185,1.743+.072*f,.153-.143*f],[-.254,1.677,.062-.155*f]],t=>.002+.016*Math.sin(Math.PI*t),j%4===0?'#bbb5a2':j%2===0?'#f4f0de':'#ddd8c8',1,8,5);
    }
    for(let j=0;j<9;j++){
      const f=j/8;
      cord([[.153,1.761,.165],[.086,1.801+.039*f,.211-.041*f],[-.033,1.792+.063*f,.228-.056*f],[-.161,1.75+.04*f,.196-.039*f],[-.228,1.69,.097]],t=>.001+.0056*Math.sin(PI*t),j%3===0?'#c9c1ad':j%3===1?'#f0e7d3':'#e0d7c7',1,6,5);
    }
  }
}

function garments(s,index){
  const monk=index===0,scholar=index===1,east=monk||scholar;
  const linen=['#bd601d','#295761','#24313a','#354559'][index],
    fold=['#853f21','#193941','#172228','#25303d'][index],
    edge=['#e9b450','#98c4b4','#c3bc9c','#788389'][index],
    inner=monk?'#dda143':'#ece1c6',skin=['#d29463','#d9a16d','#d99a73','#dfb18f'][index];
  const oval=s.oval.bind(s),cord=s.cord.bind(s);
  // 双腿与坐垫。
  oval(0,.135,0,.657,.115,.471,east?'#a04728':'#5a372d',null,24);
  for(const d of [-1,1]){
    oval(d*.327,.305,.17,.348,.16,.283,fold,[.13,-.4*d,-.085*d],20);
    oval(d*.255,.3,.316,.306,.145,.183,linen,[.1,-.35*d,.23*d],20);
  }
  s.rings([[1.004,.138,.12,.018],[1.187,.117,.118,.032],[1.296,.122,.128,.029]],tint(skin,'#4c2116',.25),24);
  s.rings([[.23,.45,.29],[.395,.426,.289],[.54,.341,.254],[.74,.312,.236],[.956,.364,.226],[1.054,.399,.202],[1.136,.315,.17],[1.178,.171,.126],[1.163,.095,.107]],
    (a,j)=>tint(linen,fold,.12+.24*(Math.cos(a*9+j*.26)+1)),
    44,(p,a,j)=>[p[0],p[1],p[2]+Math.cos(9*a+1.05-j*.14)*.011]);
  if(east){
    for(const d of [1,-1]){
      const cloth=[[d*.129,1.148,.079],[d*.112,1.063,.183],[d*.034,.945,.237],[-d*.092,.793,.24],[-d*.25,.591,.178]];
      if(d===-1)cloth.splice(3,2,[-d*.046,.812,.17]);
      cord(cloth,.061,inner,.94,11);
      const outer=cloth.map(([x,y,z],i)=>[x+d*.067,y-.017,z+.009+i*.001]);
      cord(outer,.066,monk?(d===-1?'#9e3618':'#c36b22'):linen,.9,12);
      cord(outer.map(([x,y,z])=>[x-d*.035,y-.019,z+.053]),.009,edge,.89);
    }
    if(monk){
      // 袈裟沿左肩斜搭，缝边和珠串与面部不相连。
      const stole=[[.246,1.112,.08],[.275,1.016,.182],[.205,.867,.224],[.075,.748,.282],[-.11,.636,.286],[-.263,.567,.223]];
      for(let i=0;i<7;i++){
        const u=(i-3)/3;
        cord(stole.map(([x,y,z],j)=>[x+.079*u*(1-j/5),y+.074*u*(j/5),z+.016*Math.cos(u*PI)]),.035,i===0||i===6?'#c28a32':'#9d361a',.95);
      }
      for(let i=0;i<23;i++){
        const a=i/22*2.88+.13;
        oval(.245*Math.cos(a),1.129-.41*Math.sin(a),.133+.213*Math.sin(a),.027,.027,.027,i%6?'#623722':'#b27b32',null,10);
      }
      cord([[0,.695,.353],[0,.657,.378],[0,.578,.386]],.019,'#99502c',.45);
    }else{
      s.rings([[.483,.385,.286],[.567,.35,.274]],'#51322c');
      oval(0,.528,.283,.086,.04,.019,'#bf9d58');
    }
  }else{
    s.rings([[.62,.124,.029,.225],[.98,.139,.044,.207],[1.145,.154,.068,.164],[1.20,.076,.052,.097]],inner,24);
    for(const d of [-1,1]){
      cord([[d*.17,1.134,.084],[d*.18,1.04,.179],[d*.107,.872,.225],[d*.025,.656,.275]],t=>.022+.038*Math.sin(Math.PI*t),fold);
      cord([[d*.188,1.134,.085],[d*.155,1.009,.22],[d*.105,.864,.281],[d*.014,.669,.297]],.006,edge,.8);
      if(index===2){
        oval(d*.096,1.107,.219,.103,.138,.033,inner,[-.34,.17*d,d*.16],20);
        cord([[d*.017,1.181,.19],[d*.036,1.041,.267],[d*.078,.88,.289]],.034,inner,.72);
      }else{
        oval(d*.057,1.082,.248,.079,.042,.042,'#824036',[0,-d*.18,-d*.178]);
      }
    }
    if(index===3)oval(0,1.075,.263,.038,.034,.042,'#643833');
    for(let i=0;i<3;i++)oval(-.044,.63+i*.099,.288,.015,.015,.011,'#a98c54');
  }
  for(const d of [-1,1]){
    const handZ=.493+(d>0?.012:0);
    oval(d*.404,.839,.083,.174,.336,.183,linen,[.174,0,.29*d],24);
    const holding=(index===2&&d>0)||(index===3&&d<0);
    const elbow=[d*.47,.672,.142],mid=monk?[d*.355,.677,.312]:[d*.426,.669,.296],
          wrist=monk?[d*.137,.812,.409]:holding?[d*.274,.706,.412]:[d*.264,.622,.423];
    const rows=s.eco?10:12;
    cord([elbow,mid,wrist],t=>east?.165-.01*t:.146-.045*t,
      (a,j)=>j===rows-2?tint(linen,edge,.65):j===rows?rgb(fold):tint(linen,fold,.16*(1+Math.cos(a*5+j*.15))),.88,18,6);
    // 四位人物在建模时采用不同手势。双手、手持器物和身体仍是一体的静态网格。
    if(monk){
      cord([[d*.208,.769,.392],[d*.174,.788,.405],[d*.138,.816,.419]],.122,inner,.86,16);
      cord([[d*.137,.808,.412],[d*.058,.864,.441]],.056,skin,.88,12);
      oval(d*.044,.921,.449,.046,.094,.067,skin,[.01,0,d*.24],20);
      for(let j=0;j<4;j++){
        const z=.407+j*.029,h=[.125,.137,.123,.089][j];
        cord([[d*.039,.956,z],[d*.028,.989+h*.38,z],[d*.015,.965+h,z-.002]],.016,skin,.84,8);
        oval(d*.015,.965+h,z-.002,.014,.014,.014,skin);
      }
      cord([[d*.077,.882,.439],[d*.073,.92,.402],[d*.047,.965,.374]],.022,skin,.72,8);
      continue;
    }
    if(holding){
      const palm=[d*.192,.721,.503];
      cord([[d*.325,.695,.375],[d*.266,.708,.438],[d*.237,.708,.458]],.084,inner,.89,17);
      cord([[d*.263,.705,.437],palm],.057,skin,.93,12);
      oval(...palm,.063,.058,.07,skin,[0,d*.37,-.76*d],17);
      for(let j=0;j<4;j++){
        const x=.153+j*.021,y=.755-j*.021;
        cord([[d*x,y,.532],[d*(x-.032),y-.009,.562],[d*(x-.027),y-.046,.546]],.0155,skin,.88,8);
      }
      cord([[d*.177,.736,.486],[d*.127,.722,.498],[d*.124,.705,.533]],.022,skin,.69,8);
      if(index===2){
        // 黄铜镜托和石青镜片，拈在右手拇指与食指间。
        cord([[.155,.66,.536],[.132,.82,.522]],.013,'#c48a30',.92);
        const rim=[];
        for(let j=0;j<=18;j++)rim.push([.123+.083*Math.cos(TAU*j/18),.9+.083*Math.sin(TAU*j/18),.521]);
        cord(rim,.007,'#d6a443',1,6,2);
        oval(.123,.9,.521,.081,.08,.005,'#689998',null,24);
        oval(.099,.944,.527,.022,.005,.004,'#eaeac0',[0,0,.47]);
      }else{
        cord([[-.078,.553,.652],[-.139,.715,.526],[-.226,.909,.391]],.01,'#33251e',.92);
        cord([[-.078,.553,.652],[-.093,.591,.619]],.005,'#b88d46',2.12);
        cord([[-.195,.842,.444],[-.199,.854,.431]],.013,'#efc362',1);
      }
      continue;
    }
    const palm=[d*.178,.589,handZ];
    cord([[d*.312,.622,.395],[d*.279,.619,.429],[d*.222,.603,.457]],east?.116:.081,inner,.82,17);
    cord([[d*.251,.615,.432],[d*.22,.604,.452]],east?.106:.073,east?edge:inner,.93,19);
    cord([[d*.24,.6,.447],palm],.058,skin,.93,12);
    oval(...palm,.081,.046,.069,skin,[0,d*.37,.082*d],18);
    for(let n=0;n<4;n++){
      const x=d*(.125+n*.034),z=handZ+.025-.009*n;
      cord([[x,.582,z],[x-.015*d,.566,z+.042],[x-.029*d,.541,z+.077-(n>2?.021:0)]],.018,skin,.78,8);
      oval(x-.029*d,.541,z+.077-(n>2?.021:0),.014,.013,.015,skin);
    }
    cord([[d*.139,.594,handZ-.033],[d*.09,.578,handZ-.015],[d*.065,.552,handZ+.008]],.023,skin,.75,8);
  }
}

export function sageSculpture(index,eco){
  const s=new Carving(eco);
  garments(s,index);sculptFace(s,index);
  return s.mesh();
}
