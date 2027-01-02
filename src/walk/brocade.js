// SPDX-License-Identifier: MPL-2.0
// 八段锦站式短练。全部位置在练习者自身的局部坐标中书写，左右映射交给 sampleClipAt。
// 名称作传统招式索引。缩小开步、马步和前屈幅度，采用左右各一遍、七次轻提踵的短练节奏。
import { shapeTrack } from './calmflow.js';
const source='https://wjw.panjin.gov.cn/2026_06/11_10/content-565060.html';
const forms=[
  ['两手托天理三焦','双掌上托','Support the sky','Lift both palms'],
  ['左右开弓似射雕','侧推开弓','Draw the bow','Press and draw'],
  ['调理脾胃须单举','单掌上举','Separate heaven and earth','Lift one palm'],
  ['五劳七伤往后瞧','舒展回望','Look back','Open and turn'],
  ['摇头摆尾去心火','移重心画弧','Sway the head and hips','Shift and arc'],
  ['两手攀足固肾腰','屈髋下行','Reach down the legs','Hinge from the hips'],
  ['攒拳怒目增气力','缓缓送拳','Clench and extend the fists','Extend a fist'],
  ['背后七颠百病消','轻提脚跟','Seven heel rises','Lift the heels']
];
// 每组文字只在同一动作段落开始时出现一次。插值用的小帧不另计步或发提示音。
const phrases=[
  [0,-1,'both','先看示范，呼吸自然','Watch first. Breathe freely.'],
  [8,0,'both','掌心向上，舒适范围内上托','Turn palms up and lift within reach.'],
  [24,1,'left','推掌侧看，另一手拉弓','Look along the pressing hand. Draw with the other.'],
  [34,1,'right','换边开弓，肩膀保持放松','Change sides and keep shoulders relaxed.'],
  [44,2,'left','一手上托，另一手下按','Lift one palm and press the other down.'],
  [52,2,'right','换手上托，肘部保持柔和','Switch hands. Keep elbows soft.'],
  [60,3,'left','转头看向斜后方，不仰头','Turn within your range. Keep your chin level.'],
  [68,3,'right','换侧回望，不勉强转颈','Look to the other side. Avoid forcing the turn.'],
  [76,4,'right','先向右移，双手轻扶大腿','Shift right first. Rest your hands on your thighs.'],
  [86,4,'left','换向画小弧，头随躯干动','Reverse the small arc. Let your head follow.'],
  [96,5,'both','手顺腿下行，不必碰脚','Glide down your legs. No need to reach your feet.'],
  [112,6,'left','慢慢出拳，旋腕收回','Extend slowly, open your hand and circle back.'],
  [122,6,'right','换手出拳，手肘不锁死','Switch arms. Avoid locking the elbow.'],
  [132,7,'both','轻提轻落七次，也可全脚着地','Rise and lower gently seven times, or keep feet flat.'],
  [148,8,'both','双手叠于腹前，再缓缓放下','Rest your hands over your abdomen, then lower them.']
];
const stepTitle=i=>i<0?'预备势 · 松肩抱圆':i===8?'收势 · 叠掌还原':String(i+1).padStart(2,'0')+'　'+forms[i][1];
const text={
  '预备势 · 松肩抱圆':'Prepare · Round your arms',
  '收势 · 叠掌还原':'Finish · Rest your hands',
  '八段锦 · 八式连贯示意':'Baduanjin · Eight Brocades',
  '站式缩幅 · 左右各一遍':'Reduced standing sequence · Once per side',
  '脚下平坦防滑，头顶和两侧有伸臂空间':'Use a level non-slip floor with room above and beside you.',
  '能独立站稳，疼痛、头晕或不适立即停下':'Stand only if steady. Stop if you feel pain, dizziness or discomfort.',
  '原地短练，先看示范，不追求下蹲和弯腰幅度':'Watch first. The stance and forward bend are shallow.',
  '自然呼吸，不强扭颈背，脚跟轻落不震地':'Breathe freely. Avoid forced twists. Set heels down softly.',
  '双脚踩稳，身体缓缓回正，双臂放松。':'Steady both feet, return upright slowly and relax your arms.'
};
for(const [i,f] of forms.entries()){
  text[stepTitle(i)]=String(i+1).padStart(2,'0')+'  '+f[3];
  text[String(i+1).padStart(2,'0')+'　'+f[0]]=String(i+1).padStart(2,'0')+'  '+f[2];
}
for(const row of phrases)text[row[3]]=row[4];
text['八段锦 · 完整次数']='Baduanjin · Full counts';
text['八段锦全练']='Full counts';
text['站式缩幅 · 上下六次、左右各三次、轻提踵七次']='Reduced range · Six lifts, three per side, seven heel rises';
for(let i=0;i<8;i++){
  const count=i===7?7:i===0||i===5?6:3;
  for(let n=1;n<=count;n++)text[stepTitle(i)+' · '+n+'/'+count]=text[stepTitle(i)]+' · '+n+'/'+count;
}
export const brocadeWords=Object.freeze(text);

// 左手腕：胸口原点下的横向、垂直、向前坐标，随后是手掌转角、手指屈曲、食指独立伸展。
const rest=[-.266,-.546,.025,.12,0,0,.10];
const spread=[-.595,-.348,.075,.82,1.40,0];
const ball=[-.18,-.275,.364,1.53,-1.11,1.43];
const lowPress=[-.313,-.502,.104,1.22,.16,0];
const upward=[-.17,.418,.287,2.53,-.02,Math.PI];
const fold=[-.193,-.323,.254,.65,-.4,.36];
const waist=[-.238,-.315,.148,1.54,-.15,2.42,.88];
const reflect=([x,y,z,a,b,c=0,curl=.05,index=0])=>[-x,y,z,a,-b,-c,curl,index];
function hand(h,suffix){
  const [x,y,z,a,b,c=0,curl=.05,index=0]=h;
  return {['gesture'+suffix]:[x,y,-z],['wrist'+suffix]:[a,b,c],
    ['fingerCurl'+suffix]:curl,['thumbOppose'+suffix]:index ? .03 : .06+.64*curl,
    ['indexOpen'+suffix]:index};
}
const feetAt=(t,left)=>{
  // 先移重心，再离地。足部升降与横移同一曲线，支撑脚无平移。
  const narrow=.098,wide=.234,open=left?[1.1,2.45]:[3.55,4.9],close=left?[130.79,131.7]:[129.11,130.02];
  const stride=(range,from,to)=>{
    const a=(t-range[0])/(range[1]-range[0]),q=a*a*(3-2*a);
    return {outX:from+q*(to-from),liftY:.053*Math.sin(Math.PI*a)**2,fwdZ:-.021*Math.sin(Math.PI*a)**2,pitch:0,mode:'swing'};
  };
  if(t>open[0]&&t<open[1])return stride(open,narrow,wide);
  if(t>close[0]&&t<close[1])return stride(close,wide,narrow);
  if(t>132 && t<148){
    const phase=(t-132)*7/16;
    const pitch=-.322*Math.sin(Math.PI*phase)**2;
    // 绕前掌原地转动，踝部同时前移，避免垂直抬脚导致脚尖前后滑动。
    return {outX:narrow,liftY:0,fwdZ:.116*Math.sin(pitch)+.162*(Math.cos(pitch)-1),pitch,mode:'toe_roll'};
  }
  return {outX:t>=open[1]&&t<=close[0]?wide:narrow,liftY:0,fwdZ:0,pitch:0,mode:'floor'};
};

export function makeBrocade(base,makePose,reviewer){
  const keyframes=[],supportEvents=[];
  const add=(t,l,r=null,opt={})=>{
    const {mirror=false,x=0,y=.91,z=.012,turn=0,bend=0,tilt=0,look=0,nod=0,thigh=0,reach=0,bow=0}=opt;
    if(!r)r=reflect(l);
    if(mirror)[l,r]=[reflect(r),reflect(l)];
    const side=mirror?-1:1;
    const [at,i,userSide,subCaption]=phrases.filter(row=>row[0]<=t).at(-1);
    const caption=stepTitle(i);
    const pose=makePose({
      ...hand(l,'L'),...hand(r,'R'),handIKMode:'calm',
      pelvisPos:[side*x,y,z],pelvisRot:[-bend*.61,side*turn*.12,0],
      spineRot:[-bend*.29,side*turn*.52,side*tilt*.68],
      chestRot:[-bend*.1,side*turn*.36,side*tilt*.32],
      headRot:[nod,side*look,-side*tilt*.18],footL:feetAt(t,true),footR:feetAt(t,false),
      thigh,reach,bow
    });
    keyframes.push({t,phase:t<8?'prep':t<148?'active':'exit',formIndex:i<8?i:-1,
      safeStop:!x&&!bend&&!turn&&t!==132,staticStepTitle:(userSide==='both'?'':userSide==='left'?'左 · ':'右 · ')+caption,
      userSide,caption,subCaption,audioCue:at===t?caption:'',pose});
  };
  const pair=(t,h,opt)=>add(t,h,null,opt);
  // 起势，两步打开，松肩抱圆。
  pair(0,rest,{y:.938});
  pair(1.1,rest,{x:.078,y:.918});
  pair(2.45,[-.319,-.49,.044,.23,.28],{x:.084,y:.875});
  pair(3.55,[-.35,-.48,.059,.3,.53],{x:-.158,y:.869});
  pair(4.9,[-.397,-.446,.069,.37,.73],{x:-.153,y:.856});
  pair(6.35,spread,{y:.901});
  pair(8,ball,{y:.865});
  // 第一式，沿中线托起，掌根翻转，再展开下落。
  // 掌面有厚度，上下错开一掌。投影中两手交叠，保留真实指尖间隙。
  const crossed=(t,y,z,x,opt)=>add(t,
    [-x,y+.017,z,1.57,-1.57,Math.PI],
    [ x,y-.017,z+.054,1.57,1.57,-Math.PI],opt);
  crossed(8.82,-.314,.288,.146,{y:.867});
  crossed(9.7,-.364,.259,.084,{y:.876});
  crossed(12,-.015,.376,.085,{y:.909});
  crossed(14,.314,.282,.097,{y:.918,nod:.19});
  crossed(16,.487,.086,.101,{y:.925,nod:.1});
  crossed(17,.512,.056,.105,{y:.925});
  pair(19.4,[-.551,.361,.095,2.29,1.21,1.61],{y:.915});
  pair(21.2,[-.717,.012,.076,1.45,1.5,.11],{y:.905});
  pair(22.8,spread,{y:.886});
  pair(24,ball,{y:.867});
  // 第二式。推出的一手食指伸展，其余三指屈起；另一臂沉肘，屈指回拉。
  for(const [t,mirror] of [[24,false],[34,true]]){
    const post=(a={})=>({mirror,y:.86,...a});
    add(t+.69,[-.114,-.194,.43,1.96,-1.01,1.31],[.133,-.231,.236,1.84,1.08,-1.35],post({y:.891}));
    add(t+1.65,[.064,-.093,.399,2.6,-1.32,1.4],[-.056,-.13,.285,2.43,1.36,-1.3],post({y:.914}));
    add(t+3,[-.17,-.051,.389,2.99,-.33,.36,.58,1],[.145,-.072,.29,1.6,1.44,-.7,.68],post({look:.36,bow:.43}));
    const front=[-.739,.003,.099,2.84,1.5,-.19,.75,1],rear=[.237,.008,.153,1.6,1.5,-1.54,.72];
    add(t+5.5,front,rear,post({turn:.114,y:.793,look:1.01,bow:1}));
    add(t+6.55,front,rear,post({turn:.115,y:.795,look:1.01,bow:1}));
    add(t+7.9,[-.711,-.057,.087,1.53,1.39,.42],[.691,-.029,.16,1.63,-1.45,-.59],post({y:.861,look:.21}));
    pair(t+9,spread,post({y:.895}));
    pair(t+10,ball,{y:.872});
  }
  // 第三式，手掌一升一降。
  for(const [t,mirror] of [[44,false],[52,true]]){
    const pull=[-.205,.538,.121,1.66,-1.55,Math.PI];
    add(t+2,[-.137,.089,.365,2.46,-.75,2.68],reflect(fold),{mirror,y:.895});
    add(t+4.25,pull,reflect(lowPress),{mirror,y:.927});
    add(t+5.25,pull,reflect(lowPress),{mirror,y:.926});
    add(t+6.5,[-.164,.092,.343,2.4,-.82,2.52],reflect(fold),{mirror,y:.907});
    pair(t+8,ball,{y:.871});
  }
  // 第四式，肩胛展开，目光先行，转颈幅度限定。
  for(const [t,mirror] of [[60,false],[68,true]]){
    pair(t+1.7,[-.36,-.44,.138,.56,.56,.24],{mirror,y:.905,look:.2});
    pair(t+4.05,[-.593,-.336,-.072,.99,1.67,2.64],{mirror,y:.923,turn:.23,look:.91});
    pair(t+5.1,[-.60,-.34,-.086,1.01,1.72,2.76],{mirror,y:.923,turn:.245,look:.93});
    pair(t+6.8,lowPress,{mirror,y:.897,turn:.056,look:.21});
    pair(t+8,ball,{y:.865});
  }
  // 第五式，先右后左。骨盆、脊柱、头分别沿小弧运动，手掌贴随大腿。
  pair(77.45,[-.364,.31,.346,2.187,-.53,2.71],{y:.902});
  pair(78.15,[-.662,.047,.217,1.51,1.32,.59],{y:.875});
  pair(78.88,spread,{y:.848});
  pair(79.7,fold,{y:.79,thigh:1});
  for(const [t,mirror] of [[79.7,false],[86,true]]){
    const hip=(at,x,y,bend,tilt,turn,z,look=0)=>pair(at,fold,{x,y,bend,tilt,turn,z,look,mirror,thigh:1});
    hip(t+1.42,.133,.79,.19,-.255,-.128,.043,-.19);
    hip(t+2.48,.102,.763,.45,-.154,-.248,.064,-.19);
    hip(t+3.44,0,.745,.527,0,.016,.087,.173);
    hip(t+4.6,-.098,.785,.32,.216,.166,.052,.243);
    hip(t+5.47,-.054,.796,.106,.119,.077,.017,.135);
    hip(t+6.3,0,.79,0,0,0,.003);
  }
  pair(93.65,lowPress,{y:.856});
  pair(94.95,spread,{y:.907});
  pair(96,ball,{y:.889});
  // 第六式，髋折叠，沿腿向下，手臂带动起身。只做膝旁缩幅示意。
  pair(98.4,upward,{y:.919});
  pair(99.55,[-.193,.041,.387,1.62,-.91,.52],{y:.913});
  pair(100.7,[-.261,-.249,.041,.52,.42,.67],{y:.899});
  pair(102,[-.191,-.363,-.11,.18,-.48,1.21],{y:.886,z:.049,bend:.22});
  pair(103.4,[-.269,-.414,.099,.22,-.42,.74],{y:.859,bend:.682,z:.114,reach:.52});
  pair(105.15,fold,{y:.84,bend:1.115,z:.137,reach:1,nod:-.037});
  pair(106.1,fold,{y:.84,bend:1.115,z:.137,reach:1,nod:-.037});
  pair(107.6,[-.22,-.21,.402,1.32,0,0],{y:.852,z:.11,bend:.88,reach:.49});
  pair(109.4,[-.19,.458,.28,2.88,0,0],{y:.892,z:.065,bend:.375});
  pair(110.3,upward,{y:.914});
  pair(111.24,[-.219,.022,.42,2.512,-.26,1.82,.28],{y:.884});
  pair(112,waist,{y:.839});
  // 第七式，拳由腰际前送，手指展开，前臂带动旋腕，再收拳。
  for(const [t,mirror] of [[112,false],[122,true]]){
    const beat=(offset,h,b,x=0)=>add(t+offset,h,reflect(waist),{mirror,x,y:.808,turn:-.13*b,look:.18*b});
    beat(1.73,[-.201,-.149,.332,1.85,-.23,1.5,.9],.57);
    beat(3.52,[-.176,-.021,.543,1.67,.035,1.46,.97],1);
    beat(4.56,[-.18,-.018,.546,1.68,.02,.42,.84],1);
    beat(5.35,[-.192,-.02,.524,1.08,.4,.02,.08],.91);
    beat(6.24,[-.154,-.041,.462,1.57,-.255,2.28,.05],.72);
    beat(7.11,[-.162,-.127,.361,1.61,-.4,2.8,.8],.45,mirror ? .157 : 0);
    if(!mirror)pair(122,waist,{y:.837});
  }
  // 第八式，收小站距，用前掌作支点平稳起落，保留七次独立提踵。
  pair(130.02,waist,{x:-.159,y:.861});
  pair(130.79,[-.298,-.428,.115,.82,.35,.48],{x:.071,y:.866});
  pair(131.7,rest,{x:.069,y:.919});
  pair(132,rest,{y:.925});
  for(let i=0;i<7;i++){
    pair(132+16*(i+.5)/7,rest,{y:.972,z:-.034});
    pair(132+16*(i+1)/7,rest,{y:.925});
  }
  pair(150,spread,{y:.915});
  pair(152.3,[-.134,-.337,.197,1.52,-1.44,1.74],[.14,-.341,.258,1.56,1.48,-1.75],{y:.889});
  pair(153.6,[-.134,-.337,.197,1.52,-1.44,1.74],[.14,-.341,.258,1.56,1.48,-1.75],{y:.896});
  pair(156,rest,{y:.937});
  const edges=keyframes.map(k=>k.t);
  for(let i=1;i<edges.length;i++){
    const startSec=edges[i-1],endSec=edges[i],t=(startSec+endSec)/2;
    const leftFoot=feetAt(t,true).mode,rightFoot=feetAt(t,false).mode;
    supportEvents.push({startSec,endSec,leftFoot,rightFoot,leftHand:'free',rightHand:'free',pelvis:'free',knees:'free',
      exceptions:leftFoot==='swing'?['swing_left']:rightFoot==='swing'?['swing_right']:leftFoot==='toe_roll'?['toe_roll']:[]});
  }
  const checks=['脚下平坦防滑，头顶和两侧有伸臂空间','能独立站稳，疼痛、头晕或不适立即停下'];
  return {...base,clipId:'baduanjin',version:'1.76.0',title:'八段锦 · 八式连贯示意',shortLabel:'八段锦',
    category:'G_calm',tier:'calm',cameraPreset:'brocade',categoryLabel:'站式缩幅 · 左右各一遍',
    prepSec:8,activeSec:140,exitSec:8,minRestSec:156,previewSec:29.7,requiresPerSessionConfirm:true,watchFirstRecommended:true,
    prerequisites:checks,equipmentChecks:checks,
    spaceHint:'原地短练，先看示范，不追求下蹲和弯腰幅度',supportHint:'自然呼吸，不强扭颈背，脚跟轻落不震地',
    safeStopHints:'双脚踩稳，身体缓缓回正，双臂放松。',
    forms:forms.map(([name,action,english],i)=>({name,action,english,at:[8,24,44,60,76,96,112,132][i]})),
    supportEvents,keyframes,sideLogic:{defaultMirrored:true,bilateralMode:'alternating',canonicalSideSequence:phrases.map(p=>p[2])},
    jointRangesDeg:{abbreviated:true,heelRiseDeg:19,lowFootLiftM:.053},
    sourceRef:{title:'八段锦站式图解',organization:'盘锦市卫生健康委员会',url:source,note:'参照传统次序，独立制作原地缩幅动画。'},
    license:{kind:'original_procedural_animation',attribution:'Forestime v1.58',thirdPartyVideoOrLikeness:false},
    reviewerRecord:reviewer('原地缩幅示意，实验示范。')};
}

// 按式重复，保留一次预备、最后一次收步和完整收势。长练用独立时钟，切勿整体循环短片。
export function fullBrocade(base){
  const offsets=[8,24,44,60,76,96,112,132,148],rounds=[6,3,3,3,3,6,3,1];
  const keyframes=[],supportEvents=[],starts=[],cues=[];
  const push=(f,t,count,max)=>{
    const badge=max?' · '+count+'/'+max:'';
    const frame={...f,t,fullBrocade:true,rep:count,of:max,caption:f.caption+badge,
      staticStepTitle:f.staticStepTitle+badge};
    if(f.audioCue&&t>0)cues.push({at:t,tip:phrases.findIndex(x=>x[0]===f.t)+1,
      side:f.userSide,rep:count,form:f.formIndex});
    keyframes.push(frame);
  };
  for(const f of base.keyframes)if(f.t<8)push(f,f.t,0,0);
  let time=8;
  for(let i=0;i<8;i++){
    const a=offsets[i],b=offsets[i+1];
    starts.push(time);
    for(let n=1;n<=rounds[i];n++){
      for(const f of base.keyframes){
        if(f.t<a||f.t>=b)continue;
        // 拳收腰侧后先稳定，最后一遍才把重心移到单脚并收小站距。
        if(i===6&&n<rounds[i]&&f.t>129){
          if(f.t<130)push({...f,pose:base.keyframes.find(z=>z.t===112).pose},time+f.t-a,n,3);
          continue;
        }
        const heel=Math.min(7,Math.floor((f.t-132)*7/16+1e-6)+1);
        push(f,time+f.t-a,i===7?heel:n,i===7?7:rounds[i]);
      }
      time+=b-a;
    }
  }
  for(const f of base.keyframes)if(f.t>=148)push(f,time+f.t-148,0,0);
  for(let j=1;j<keyframes.length;j++){
    const startSec=keyframes[j-1].t,endSec=keyframes[j].t,t=footTime((startSec+endSec)/2);
    const leftFoot=feetAt(t,true).mode,rightFoot=feetAt(t,false).mode;
    supportEvents.push({startSec,endSec,leftFoot,rightFoot,leftHand:'free',rightHand:'free',pelvis:'free',knees:'free',
      exceptions:leftFoot==='swing'?['swing_left']:rightFoot==='swing'?['swing_right']:leftFoot==='toe_roll'?['toe_roll']:[]});
  }
  if(time!==492||cues.some(c=>c.tip<1))throw Error('Invalid eight-brocades sequence');
  return {...base,clipId:'baduanjin-full',title:'八段锦 · 完整次数',shortLabel:'八段锦全练',version:'1.76.0',
    categoryLabel:'站式缩幅 · 上下六次、左右各三次、轻提踵七次',activeSec:time-8,minRestSec:time+8,previewSec:109.5,
    keyframes,supportEvents,brocadeCues:cues,forms:base.forms.map((f,i)=>({...f,at:starts[i],cycles:rounds[i]})),
    sideLogic:{...base.sideLogic,canonicalSideSequence:['both',...cues.map(c=>c.side)]},
    sourceRef:{title:'健身气功·八段锦为何上下动作做6次、左右动作各做3次？',organization:'国家体育总局健身气功管理中心',
      url:'https://www.sport.gov.cn/qgzx/n5407/c880826/content.html',note:'采用每式常用次数，沿用森时的缩幅站式示范。'}};
}
const footTime=t=>t<8?t:t<473?12:t-344;

// 位置采用局部保形三次插值，通过非极值关键帧时不刹停，不越过设定的关节范围。
export function brocadePose(frames,i,j,t){
  const a=frames[i],v=shapeTrack(frames,i,j,t);
  const pose={...v,headRot:v.headRot.slice(),chestRot:v.chestRot.slice(),pelvisPos:v.pelvisPos.slice()};
  // 开弓时随出掌微移，回望时眼神先于肩带。腰、肩、腕的运动有先后次序。
  // 不为长练叠加累计偏移；只根据原片内绝对时刻求值。
  const end=frames.at(-1).t;
  const fade=Math.min(1,t/4,(end-t)/4),breathe=Math.sin(t*1.148+.12*Math.sin(.82*t))*fade;
  const relaxed=1-Math.max(v.thigh,v.reach,v.bow);
  pose.pelvisPos[0]+=v.bow*(v.indexOpenR-v.indexOpenL)*.038;
  pose.headRot[1]+=.017*Math.sin(.73*t)*relaxed*fade;
  pose.headRot[0]-=.006*breathe;pose.chestRot[0]+=.008*breathe;
  pose.pelvisPos[1]+=.002*relaxed*breathe;
  const rising=Math.min(1,Math.max(0,Math.max(v.gestureL[1],v.gestureR[1])/.42));
  pose.scapula=.09+.07*breathe+.09*rising;
  for(const [key,s] of [['gestureL',-1],['gestureR',1]]){
    pose[key]=v[key].slice();pose[key][1]+=.004*relaxed*breathe;
    pose[key][0]+=s*.0025*breathe;
  }
  const at=a.fullBrocade?footTime(t):t;
  pose.footL=feetAt(at,true);pose.footR=feetAt(at,false);
  return pose;
}
