// SPDX-License-Identifier: MPL-2.0
// 森时 · 太极的肩带轨迹、支撑脚与重心彼此独立，采样只依赖原片时间。
// 原地缩幅演示，未使用视频帧。手型和转身取方向轮廓，不要求练习者做单腿或深蹲动作。
const unit=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=unit(x);return x*x*x*(10+x*(6*x-15));};
const lerp=(a,b,q)=>a+(b-a)*q;

// 每式八秒。中间姿态用于让掌、腕、肘走弧线，不增加文字和口令次数。
const patterns=[
  [[1.65,'rest'],[4.12,'raise'],[5,'float'],[7.85,'press']],
  [[1.42,'gather'],[2.38,'partWay'],[3.58,'part'],[5.11,'gatherR'],[6.36,'partWayR'],[7.91,'partR']],
  [[1.79,'gatherR'],[3.35,'gather'],[5.36,'wing'],[7.95,'crane']],
  [[1.42,'wind'],[2.66,'brushWay'],[3.74,'brush'],[5.34,'windR'],[6.52,'brushWayR'],[7.9,'brushR']],
  [[1.91,'open'],[3.8,'drawR'],[5.76,'lute'],[7.8,'luteSoft']],
  [[1.87,'roll'],[3.64,'rollWay'],[5.5,'rollR'],[7.88,'rollWayR']],
  [[1.35,'gather'],[2.72,'ward'],[4.46,'draw'],[5.84,'join'],[7.86,'pushL']],
  [[1.35,'gatherR'],[2.72,'wardR'],[4.46,'drawR'],[5.84,'joinR'],[7.86,'pushLR']],
  [[1.75,'draw'],[3.55,'hook'],[5.25,'openHook'],[7.79,'whip']],
  [[1.6,'cloud'],[3.05,'cloudIn'],[4.67,'cloudR'],[6.14,'cloudInR'],[7.89,'cloud']],
  [[1.74,'cloudIn'],[3.16,'hook'],[5.2,'openHook'],[7.85,'whip']],
  [[1.61,'whip'],[3.04,'lute'],[4.55,'gatherR'],[6.1,'highWay'],[7.86,'high']],
  [[1.5,'open'],[3.06,'cross'],[4.77,'kickPrepR'],[5.73,'kickR'],[6.65,'kickPrepR'],[7.88,'open']],
  [[1.51,'open'],[3.17,'foldFist'],[4.65,'sweep'],[6.99,'twin'],[7.81,'twin']],
  [[1.51,'open'],[3.18,'cross'],[4.77,'kickPrep'],[5.73,'kick'],[6.65,'kickPrep'],[7.9,'open']],
  [[1.36,'hook'],[3.33,'low'],[4.96,'balanceWay'],[6.5,'balance'],[7.91,'lute']],
  [[1.46,'hookR'],[3.24,'lowR'],[4.97,'balanceWayR'],[6.42,'balanceR'],[7.87,'luteR']],
  [[1.6,'gather'],[3.63,'shuttle'],[5.5,'gatherR'],[7.91,'shuttleR']],
  [[1.86,'lute'],[3.71,'draw'],[5.15,'needleWay'],[6.93,'needle'],[7.78,'needle']],
  [[1.86,'needleWay'],[3.25,'gatherR'],[4.78,'wing'],[7.78,'fan']],
  [[1.76,'foldFist'],[3.36,'block'],[5.2,'bar'],[7.8,'punch']],
  [[1.56,'join'],[3.68,'pull'],[5.08,'press'],[7.86,'push']],
  [[1.78,'pull'],[3.46,'open'],[5.34,'collect'],[7.88,'cross']],
  [[2.01,'raise'],[3.21,'float'],[5.31,'press'],[7.8,'rest']]
];

// 两脚间保持适宜的最小间距。每步仅一脚移动，支撑脚在世界空间原位不动。
// 式序、起落秒数、侧别、目标横距、目标纵距、脚抬高、额外低位探脚深度。
const steps=[
 [1,1.05,2.45,-1,.173,0,.042],[1,3.22,4.46,1,.173,0,.041],
 [2,1.18,2.54,-1,.192,-.139,.046],[2,5.1,6.31,1,.198,-.171,.05],
 [3,1.44,2.78,-1,.146,-.014,.044],[3,4.83,6.06,1,.169,.005,.038],
 [4,1.37,2.64,-1,.186,-.175,.047],[4,5.22,6.54,1,.183,-.129,.042],
 [5,1.81,3.16,1,.138,.033,.041],
 [6,1.09,2.42,-1,.168,.105,.052],[6,5.04,6.32,1,.166,.068,.046],
 [7,1.21,2.44,-1,.211,-.105,.047],[8,1.14,2.43,1,.206,-.125,.054],
 [9,4.05,5.68,-1,.216,.025,.047],
 [10,1.35,2.56,1,.087,.016,.044],[10,4.53,5.96,-1,.16,-.021,.045],
 [11,1.58,3.07,1,.199,.006,.054],[12,3.66,5.07,-1,.139,-.082,.04],
 [13,3.73,7.27,1,.169,-.074,.093,.295],
 [14,2.2,3.57,-1,.166,.022,.044],
 [15,3.73,7.27,-1,.182,-.04,.091,.290],
 [16,1.58,3.03,-1,.236,-.069,.036],[16,5.42,7.35,1,.132,.039,.061],
 [17,1.43,2.99,1,.238,-.064,.037],[17,5.26,7.25,-1,.153,.038,.064],
 [18,1.32,2.49,-1,.188,-.101,.042],[18,5.43,6.64,1,.18,-.131,.041],
 [19,2.23,3.61,1,.137,.056,.041],[20,4.1,5.6,-1,.181,-.176,.038],
 [21,1.49,2.76,1,.173,-.027,.046],[21,4.31,5.67,-1,.207,-.165,.04],
 [22,2.92,4.52,-1,.172,-.063,.036],
 [23,1.22,2.64,1,.162,0,.037],[23,4.68,6.03,-1,.162,0,.037],
 [24,2.13,3.3,1,.095,0,.035],[24,4.83,6.09,-1,.095,0,.035]
].map(([n,a,b,sign,x,z,h,k=0])=>({a:10+(n-1)*8+a,b:10+(n-1)*8+b,sign,x,z,h,k}));

function leg(t,sign){
  let x=.095,z=0;
  for(const s of steps){
    if(t<=s.a)break;
    if(s.sign!==sign)continue;
    if(t>=s.b){x=s.x;z=s.z;continue;}
    const a=(t-s.a)/(s.b-s.a),q=ease((a-.073)/.854),lift=Math.sin(Math.PI*a)**2;
    // 低位点伸先抬脚，再伸出，收回后落脚。脚尖略回勾，避免踝部突然转向。
    const point=ease((a-.19)/.35)*(1-ease((a-.6)/.25));
    return {outX:lerp(x,s.x,q),fwdZ:lerp(z,s.z,q)-s.k*point,liftY:s.h*lift,
      pitch:s.k ? .103*point:.064*lift*Math.sin(Math.PI*2*a),mode:'swing'};
  }
  return {outX:x,fwdZ:z,liftY:0,pitch:0,mode:'floor'};
}

// 利用保形三次插值走过连续关键帧。闭合掌形时控制两前臂错层，避免交叉穿透。
export function shapeTrack(keys,i,j,t){
  const a=keys[i],b=keys[j],prev=keys[i-1]||a,next=keys[j+1]||b;
  const dt=b.t-a.t;
  if(dt<=0)return a.pose;
  const u=(t-a.t)/dt,c=u*u*(3-2*u),l=u*(u-1)**2,r=u*u*(u-1);
  const slope=(m,n)=>m*n<=0?0:2*m*n/(m+n);
  const blend=(p,x,y,q)=>{
    const d=(y-x)/dt;
    return x+(y-x)*c+dt*(l*slope((x-p)/(a.t-prev.t||1),d)+r*slope(d,(q-y)/(next.t-b.t||1)));
  };
  const out={...a.pose};
  for(const k of ['pelvisPos','pelvisRot','spineRot','chestRot','headRot','gestureL','gestureR'])
    out[k]=a.pose[k].map((v,n)=>blend(prev.pose[k][n],v,b.pose[k][n],next.pose[k][n]));
  for(const k of ['thigh','reach','bow','indexOpenL','indexOpenR','fingerCurlL','fingerCurlR','thumbOpposeL','thumbOpposeR'])
    if(Number.isFinite(a.pose[k]))out[k]=blend(prev.pose[k],a.pose[k],b.pose[k],next.pose[k]);
  return out;
}
export function formTrack(i){return patterns[i];}
export function atTaiChi(p,t){
  const l=leg(t,-1),r=leg(t,1),pos=p.pelvisPos.slice();
  let support=0,bias=0,depth=0;
  for(const s of steps){
    if(t<s.a-1.1)break;
    if(t>s.b+1.15)continue;
    const w=ease((t-s.a+1.1)/1.1)*(1-ease((t-s.b)/1.15));
    const anchor=s.sign>0?l:r;
    if(!w)continue;
    // 连续两步的双支撑过渡会重叠。不能用新一步的零权重覆盖上一脚。
    const total=support+w;
    bias=(bias*support-s.sign*anchor.outX*(s.k ? .82 : .7)*w)/total;
    depth=(depth*support+anchor.fwdZ*w)/total;
    support=total;
  }
  support=Math.min(1,support);
  const breathe=Math.sin(t*1.47+.18*Math.sin(t*.62));
  pos[0]=lerp(pos[0],bias,support);
  pos[1]=lerp(pos[1],.871+.008*breathe,support*.84);
  pos[2]+=lerp(.36*(l.fwdZ+r.fwdZ),depth*.65,support);
  const roll=(.013*Math.sin(1.57*t)-pos[0]*.2)*ease((t-10)/2)*ease((202-t)/2);
  const chest=p.chestRot.slice();chest[2]+=roll;chest[0]+=.008*breathe;
  const head=p.headRot.slice();head[1]+=p.chestRot[1]*.44;head[2]-=roll*.48;
  // 双掌交错时让内外手前后错层。修正随横向和高度间距平滑淡出，不按帧切换深度方向。
  const left=p.gestureL.slice(),right=p.gestureR.slice();
  // 较早预留两掌交错的前后距离。平方距离的有理曲线在双手重合处也连续。
  const distance2=(right[0]-left[0])**2+(right[1]-left[1])**2;
  const together=1/(1+(distance2/.0315)**2);
  left[2]=lerp(left[2],-.287,together);
  right[2]=lerp(right[2],-.421,together);
  return {...p,pelvisPos:pos,footL:l,footR:r,chestRot:chest,headRot:head,gestureL:left,gestureR:right};
}
export function groundedAt(t){return [leg(t,-1).mode,leg(t,1).mode];}
export function stepEdges(){
  return steps.flatMap(s=>[s.a,s.b]);
}

// 站桩只改变中段长度。保持段不绑定用户呼吸或强制节奏；轻微起伏取绝对时间，暂停后无漂移。
export function softenHold(p,t,duration){
  const u=t-14,w=ease(u/2)*ease((duration-8-t)/2);
  if(!w)return p;
  const phase=1.206*u-.14*Math.sin(.62*u)+.13*Math.sin(.167*u);
  const c=Math.sin(phase)*w,v=Math.sin(phase-.84)*w;
  const shift=.0028*Math.sin(.64*u)*w;
  const out={...p,pelvisPos:p.pelvisPos.slice(),chestRot:p.chestRot.slice(),headRot:p.headRot.slice()};
  out.pelvisPos[0]+=shift;
  out.pelvisPos[1]+=.0018*c;
  out.chestRot[0]+=.011*c;
  out.headRot[0]-=.008*c;
  out.headRot[1]+=.02*Math.sin(.238*u)*w;
  for(const [key,sign] of [['gestureL',-1],['gestureR',1]]){
    out[key]=p[key].slice();out[key][1]+=.005*v;out[key][2]-=.005*v;
    out[key][0]+=sign*.003*c;
  }
  return out;
}
