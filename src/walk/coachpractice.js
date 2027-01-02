// SPDX-License-Identifier: MPL-2.0
// 个人原型按每十秒一段组织。位移由固定足底接触点和重心变化共同决定。
const words={};
function tr(a,b){words[a]=b;return a;}
const range=tr('先看一遍，按舒适幅度练习，不适时立即停下','Watch first. Use a comfortable range. Stop if uncomfortable.');
const balance=tr('站立和移重心时能保持平稳，身边有足够空间，鞋底防滑','Use non-slip footwear. Make sure you can stand and shift weight steadily with space around you.');
const safety=tr('轻阻力带完好、握持可靠，回弹避开面部，材质与使用方式符合说明','Check the light band for wear and fit. Follow its instructions and keep recoil clear of your face.');
const chair=tr('使用稳固无轮、无扶手的座椅，两脚能踏实地面','Use a stable armless chair without wheels. Keep both feet supported.');
const unclench=tr('慢慢卸力再松带，不要跟着倒数抢拍','Release the tension first. Take your time.');
const reset=tr('双脚落稳，放松手臂','Plant both feet and relax your arms');
const landing=tr('重心移稳，再让另一脚跟上','Shift your weight before the other foot follows');
const sideStep=tr('向侧面小步迈出','Take a small step to the side');
const feet=tr('双脚踩稳，留出两侧空间','Plant both feet with space to either side');
const track=tr('脚尖向前，膝盖随脚尖方向，不交叉','Point toes forward. Keep knees aligned. Do not cross your feet.');
const bandEnd=tr('站稳后坐下，放松再取下环带','Stand steady, then sit and remove the relaxed loop');
const description=tr('动画仅示意运动方向与衔接。速度、幅度和重复次数不是个人处方。','Illustration of direction and transitions. Pace, range and repetitions are illustrative.');
const relax=tr('保持呼吸，慢慢放松','Breathe naturally and relax slowly');
const strength=tr('原地力量 · 徒手','Stationary strength · No equipment');
const cardio=tr('小步活动 · 徒手','Gentle steps · No equipment');
const sitting=tr('长带与座椅','Long band and chair');
const loopKit=tr('环带与座椅','Loop band and chair');
const fallback=tr('站姿肩胛轻收','Shoulder blade squeeze');
const none=tr('也可以只休息。','You can also rest.');
const sources={
 march:['NHS','March on the spot','https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/'],
 walk:['Royal Wolverhampton NHS Trust','Sideways walking','https://www.royalwolverhampton.nhs.uk/wp-content/uploads/2025/06/Stay-Strong-Stay-Steady.pdf#page=20'],
 bend:['Royal National Orthopaedic Hospital','Squat development · Mini squat','https://www.rnoh.nhs.uk/patients-and-visitors/patient-information-guides/functional-fitness-exercise-pack'],
 palms:['Physitrack','Isometric chest press','https://uk.physitrack.com/home-exercise-video/isometric-chest-press'],
 press:['British Heart Foundation','Chest press','https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands'],
 elbow:['British Heart Foundation','Triceps extension','https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands'],
 lateral:['Worcestershire Acute Hospitals NHS','Lateral band walking','https://www.worcsacute.nhs.uk/~documents/documents/patient-information-leaflets-a-z/lower-back-pain-a-self-management-guide/?layout=file#page=19']
};
const specs=[
 {id:'stand-quick-step',key:'march',title:tr('原地小步','Small marching steps'),label:cardio,camera:'standing_oblique',
  begin:tr('两脚踩实，手臂放松','Set both feet down and relax your arms'),
  cue:tr('左右交替，小步轻抬','Alternate small steps in place'),
  down:tr('轻轻落脚，跟着自己的节奏','Step down softly, at your own pace'),
  tip:tr('脚离地少许，对侧手自然前摆，不弹跳','Lift the foot just a little. Swing the opposite arm without bouncing.')},
 {id:'stand-step-touch',key:'walk',title:tr('低冲击侧并步','Low-impact side step'),label:cardio,camera:'front_standing',
  begin:feet,cue:sideStep,down:landing,tip:track,pair:true},
 {id:'stand-mini-squat',key:'bend',title:tr('浅幅屈膝','Shallow squat'),label:strength,camera:'side_squat',
  begin:tr('双脚分开，先确认站稳','Stand with feet apart, steady and balanced'),
  cue:tr('髋向后，膝盖轻弯','Shift your hips back and soften both knees'),
  down:tr('脚掌不动，慢慢站回','Keep both feet flat and rise gently'),
  tip:tr('屈膝幅度自选，膝盖不向内扣','Use a small comfortable bend. Keep knees aligned.')},
 {id:'stand-palm-press',key:'palms',title:tr('徒手静力推掌','Isometric palm press'),label:strength,camera:'standing_oblique',
  begin:tr('放松双肩，两手在胸前相对','Relax shoulders and face palms toward each other'),
  cue:tr('掌心轻轻互推，手腕放松','Gently press palms together and relax wrists'),
  down:tr('慢慢松力，双掌分开','Release pressure and separate your palms'),
  tip:tr('用小力，不憋气，保持肩颈放松','Press lightly. Keep breathing. Relax neck and shoulders.')},
 {id:'band-chest-press',key:'press',title:tr('长带 · 坐姿推胸','Seated band chest press'),label:sitting,camera:'side_press',
  begin:tr('带子平贴上背，从腋下到胸侧','Lay the band flat across the upper back and under the arms'),
  cue:tr('双手轻轻向前推','Press both hands forward gently'),
  down:tr('弯肘缓收，控制回弹','Bend elbows slowly, controlling the return'),
  tip:tr('带子远离脖颈，肘留余量，背不后仰','Keep the band below your neck. Keep elbows soft, back upright.'),
  finish:tr('双手收回，卸力后取下长带','Draw hands in, relax the band and remove it'),
  anchor:tr('长带从腋下绕上背，带子不会滑向颈部或脸部','The band sits below the armpits and cannot slip toward your neck or face.'),seat:true},
 {id:'band-triceps',key:'elbow',title:tr('长带 · 坐姿单臂伸肘','Seated single-arm triceps extension'),label:sitting,camera:'side_elbow',
  begin:tr('一手按稳带子，另一手握牢带端','Anchor one end on the thigh and grasp the other end'),
  cue:tr('肘朝后，前臂缓慢伸展','Hold the elbow back and gently extend your forearm'),
  down:tr('手臂回位，卸力后再换边','Return under control. Unload the band before switching sides'),
  tip:tr('大腿上的固定手不滑动，伸肘时不甩手','Keep your anchoring hand steady. Avoid swinging the arm.'),
  finish:tr('双手回到腿上，带子放松再松手','Rest hands on your thighs. Release only after the band relaxes'),
  anchor:tr('带子可牢靠按在大腿上，试过卸力后再换手','Check that the band stays pinned to the thigh. Rehearse switching hands with no tension.'),seat:true,pair:true},
 {id:'band-loop-step',key:'lateral',title:tr('环带 · 侧向小步','Lateral band walk'),label:loopKit,camera:'front_standing',
  begin:tr('坐着套带，再站稳，带子摊平在膝盖上方','Fit the loop seated. Stand steadily with it flat above your knees'),
  cue:sideStep,down:landing,tip:track,finish:bandEnd,anchor:tr('坐着套带和取带，带子不压关节，双侧留足小步空间','Fit and remove the loop while seated, clear of joints. Leave room for small steps on both sides.'),loop:true,pair:true}
];
export const practiceWords=Object.freeze(words);

// 精修旧课时保留每个字幕时点、左右提示和支撑事件。仅改构图或材质无需迁移课程。
// 以下改变轨迹的 18 项提升签名版本，以便审核或旧确认能识别差异。
export function refreshPractice(clips){
  const core=new Set(['stand-scapula','stand-side-tap','seated-forearm','stand-gentle-march','stand-shoulder-rolls','ring-gentle-squeeze-proto']);
  for(const c of clips){
    if(!core.has(c.clipId)&&!c.clipId.startsWith('band-'))continue;
    c.version='1.76.0';
    if(c.clipId==='band-seated')c.supportEvents=c.supportEvents.map(s=>({...s,pelvis:'chair_seat'}));
    c.keyframes=c.keyframes.map(f=>{
      const pose={...f.pose},id=c.clipId;
      if(id==='stand-gentle-march'){
        const sign=f.userSide==='left'?1:f.userSide==='right'?-1:0;
        // 由支撑脚侧承重，收势后回到中立。原动作曾借采样阶段翻转横坐标来补偿。
        if(sign){
          pose.pelvisPos=[.085*sign,.929,.004];
          pose.headRot=[-.022,-.067*sign,.025*sign];
          pose.chestRot=[.012,.094*sign,-.023*sign];
          pose[sign>0?'footL':'footR']={outX:.115,liftY:.118,fwdZ:-.079,pitch:-.094,mode:'swing'};
        }else if(f.t>=8&&f.t<=32)pose.pelvisPos=[0,.935,.002];
      }
      if(id==='stand-side-tap'){
        const w=pose.pelvisPos[0]/.074;
        pose.headRot=[.018,-.052*w,.036*w];
        pose.fingerCurlL=.18+.07*w;pose.fingerCurlR=.18-.07*w;
      }
      if(id==='stand-scapula'){
        const s=pose.scapula||0;
        pose.spineRot=[.032*s,0,0];pose.headRot=[-.041*s,0,0];
        pose.fingerCurlL=pose.fingerCurlR=.23-.13*s;
      }
      if(id==='seated-forearm'){
        const supinate=(pose.elbowL[1]-.44)/2.26;
        pose.fingerCurlL=pose.fingerCurlR=.19-.13*Math.max(0,supinate);
        pose.thumbOpposeL=pose.thumbOpposeR=.22-.09*supinate;
      }
      if(id==='stand-shoulder-rolls'&&f.phase==='active'){
        pose.fingerCurlL=pose.fingerCurlR=.095;pose.headRot=[.015,0,0];
      }
      if(id==='ring-gentle-squeeze-proto'){
        const side=f.t<=19?'left':'right';
        pose.ringHandUserSide=side;
        const a=side==='left'?'L':'R',b=a==='L'?'R':'L';
        pose['fingerCurl'+a]=.215+.8*pose.ringSqueeze;
        pose['thumbOppose'+a]=.52+.48*pose.ringSqueeze;
        pose['fingerCurl'+b]=.15;pose['thumbOppose'+b]=.165;
      }
      if(id.startsWith('band-')&&['band-open','band-rotation','band-curl','band-front-raise','band-lateral-raise','band-seated-open','band-low-pull-proto'].includes(id)){
        const v=Math.min(1,pose.bandTension||0);
        pose.fingerCurlL=pose.fingerCurlR=.912+.078*v;
        pose.thumbOpposeL=pose.thumbOpposeR=.872+.108*v;
        if(id==='band-curl'){
          // 弯举保持手肘在躯干旁，轻缓翻掌与伸肘的回程同时发生。
          pose.wristL=[-.045,.31+.42*v,.02];
          pose.wristR=[-.045,-.31-.42*v,-.02];
        }
      }
      return {...f,pose};
    });
  }
}

function marchPose(sign,weight,lift){
  const v=weight*sign,swing=sign*lift;
  const foot={outX:.115,liftY:.058*lift,fwdZ:-.058*lift,pitch:-.095*lift,mode:lift?'swing':'floor'};
  return {pelvisPos:[.070*v,.930-.009*weight+.012*lift,.003],chestRot:[.015,.119*swing,-.021*v],
    spineRot:[.014,0,-.021*v],headRot:[-.018,-.08*swing,.032*v],
    [sign>0?'footL':'footR']:foot,armL:[.015-.30*swing,0,-.126],armR:[.015+.30*swing,0,.126],
    elbowL:[1.04-.19*swing,0,0],elbowR:[1.04+.19*swing,0,0],fingerCurlL:.29,fingerCurlR:.29};
}
// 迈出和跟上的两只脚各有独立锚点。支撑腿落稳后才允许另一脚移动。
function walkPose(sign,a,b,liftA,liftB,balance,loop){
  const step=loop?.127:.148,width=loop?.136:.114;
  const origin=sign>0?0:-step;
  const foot=(side,lead)=>{
    const up=lead?liftA:liftB;
    return {outX:width+side*(origin-sign*step*(lead?a:b)),liftY:.039*up,
      mode:up?'swing':'floor',pitch:-.07*up,fwdZ:-.006*up};
  };
  const shift=sign*balance,arm=sign*(liftA-liftB);
  return {footL:foot(-1,sign>0),footR:foot(1,sign<0),
    pelvisPos:[origin-sign*step*(a+b)/2+.080*shift,loop?.888-.009*(liftA+liftB):.923-.008*(liftA+liftB),loop?.043:.009],
    spineRot:[loop?-.160:-.041,0,-.045*shift],chestRot:[loop?-.062:-.022,.098*arm,.006*shift],headRot:[loop?.187:.044,-.050*arm,.031*shift],
    armL:[.08-.20*arm,.03,-.20],armR:[.08+.20*arm,-.03,.20],elbowL:[.68-.15*arm,.15,0],elbowR:[.68+.15*arm,-.15,0],
    bandTension:loop?.16+.62*(a-b):0};
}
function stillPose(which,v,side,seat){
  if(which==='bend'){
    const feet={outX:.155};
    return {pelvisPos:[0,.929-.102*v,.083*v],spineRot:[-.289*v,0,0],chestRot:[-.081*v,0,0],
      headRot:[.285*v,0,0],footL:feet,footR:feet,armL:[.14+1.13*v,0,-.115],armR:[.14+1.13*v,0,.115],
      elbowL:[.27+.205*v,0,0],elbowR:[.27+.205*v,0,0],fingerCurlL:.16-.08*v,fingerCurlR:.16-.08*v};
  }
  if(which==='palms')return {pelvisPos:[0,.934,0],pressLoad:v,scapula:-v*.25,fingerCurlL:.05,fingerCurlR:.05};
  return {...seat,pressLoad:v,pinShift:side,scapula:which==='press'?-.72*v:.16*v,
    bandTension:.08+.79*v,fingerCurlL:.94,fingerCurlR:.94,thumbOpposeL:.91,thumbOpposeR:.91};
}

export function makePracticeSeries(clips,makePose,seated,review){
  const base=clips.find(x=>x.clipId==='stand-gentle-march');
  return specs.map(s=>{
    const keyframes=[],band=s.loop||s.seat,finish=s.finish||reset,checks=band?[safety,chair,s.anchor,...(s.loop?[balance]:[]),unclench,range]:[balance,range];
    function put(t,pose,side='both',caption=s.cue,safe=false,beat=false){
      const phase=t<4?'prep':t>=44?'exit':'active';
      keyframes.push({t,pose:makePose(pose),userSide:side,caption,phase,safeStop:safe,beat,
       subCaption:phase==='exit'?(band?unclench:relax):s.tip,audioCue:beat?caption:'',
       staticStepTitle:(side==='both'?'':side==='left'?'左侧 · ':'右侧 · ')+caption});
    }
    const initial=s.key==='march'?marchPose(1,0,0):s.key==='walk'||s.loop?walkPose(1,0,0,0,0,0,s.loop):stillPose(s.key,0,0,seated);
    put(0,initial,'both',s.begin,true);
    for(let i=0;i<4;i++){
      const t=4+10*i,sign=i%2?-1:1,side=s.pair?(sign>0?'left':'right'):'both';
      if(s.key==='march'){
        for(let step=0;step<8;step++){
          const k=step%2?-1:1,f=t+step*1.25;
          put(f,marchPose(k,0,0),'both',step<4?s.cue:s.down,true,step===0);
          put(f+.24,marchPose(k,.82,0),'both',step<4?s.cue:s.down);
          put(f+.61,marchPose(k,1,1),'both',step<4?s.cue:s.down);
          put(f+.98,marchPose(k,.76,0),'both',step<4?s.cue:s.down);
        }
      }else if(s.key==='walk'||s.loop){
        const step=(dt,a,b,h,k,w)=>put(t+dt,walkPose(sign,a,b,h,k,w,s.loop),side,dt<4.7?s.cue:s.down,dt===0||dt>=9,dt===0);
        step(0,0,0,0,0,0);step(1,0,0,0,0,.95);step(2.2,.53,0,1,0,1);
        step(3.58,1,0,0,0,.55);step(4.7,1,0,0,0,0);step(5.77,1,0,0,0,-1);
        step(7.17,1,.52,0,1,-1);step(8.52,1,1,0,0,-.87);step(9.5,1,1,0,0,0);
      }else{
        const arm=s.key==='elbow';
        const motion=(dt,v,anchor=0)=>put(t+dt,stillPose(s.key,v,anchor,seated),side,dt<4.8?s.cue:s.down,!v&&!anchor,dt===0);
        motion(0,0);
        if(arm)motion(1.52,0,sign);
        motion(s.key==='palms'?2.58:4.1,1,arm?sign:0);motion(4.8,1,arm?sign:0);
        if(arm)motion(7.54,0,sign);
        motion(9.42,0);
      }
    }
    put(44,initial,'both',finish,true);put(48,initial,'both',relax,true);
    const supportEvents=keyframes.slice(1).map((k,i)=>{
      const from=keyframes[i].pose,foot=f=>k.pose[f].mode==='swing'||from[f].mode==='swing';
      const a=foot('footL'),b=foot('footR');
      return {startSec:keyframes[i].t,endSec:k.t,leftFoot:a?'swing':'floor',rightFoot:b?'swing':'floor',leftHand:s.seat?'band':'free',
        rightHand:s.seat?'band':'free',pelvis:s.seat?'chair_seat':'free',knees:s.loop?'loop':'free',exceptions:a?['swing_left']:b?['swing_right']:[]};
    });
    const [organization,title,url]=sources[s.key];
    return {...base,clipId:s.id,title:s.title,shortLabel:s.title,version:'1.76.0',category:band?'D_band':'G_practice',
      categoryLabel:s.label,tier:'prototype',posture:s.seat?'seated':'standing',cameraPreset:s.camera,
      prepSec:4,activeSec:40,exitSec:4,minRestSec:48,previewSec:s.key==='march'?4.61:s.loop||s.key==='walk'?6.2:8.1,
      prerequisites:checks,equipmentChecks:checks,requiresPerSessionConfirm:true,watchFirstRecommended:true,
      equipment:band?[s.loop?'mini_loop':'resistance_band','wheelless_chair']:[],prototypeOnly:true,
      sideLogic:{defaultMirrored:true,bilateralMode:s.pair?'alternating':'symmetric',
        canonicalSideSequence:s.pair?['both','left','right','left','right','both']:['both']},
      spaceHint:s.begin,supportHint:s.tip,safeStopHints:finish,keyframes,supportEvents,
      jointRangesDeg:{abbreviated:true},alternative:{clipId:'stand-scapula',label:fallback,guidance:none},
      sourceRef:{title,organization,url,note:description},reviewStatus:'unreviewed',reviewerRecord:review(description),
      license:{kind:'original_procedural_animation',attribution:'Forestime v1.76',thirdPartyVideoOrLikeness:false}};
  });
}
