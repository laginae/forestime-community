// SPDX-License-Identifier: MPL-2.0
// 社区版实验手选短课。支撑、动作字幕、预览和方向都取同一套时标。
// 4 秒先核对姿势，器材安装在进入演示前完成。每轮末留出落稳再换边的时间。
const words={};
function text(zh,en){ words[zh]=en;return zh; }
const stability=text('座椅稳固无轮、无扶手，双脚能踩实防滑地面','Use a stable chair without wheels or armrests. Both feet can rest flat on a non-slip floor.');
const inspect=text('轻阻力带无破损，材质适合，长度与用法符合说明','Check for wear. Use light resistance, a suitable length and material, and follow the maker’s directions.');
const stop=text('保持呼吸，不适就停止。先慢慢卸力再松手或取带','Breathe freely. Stop if uncomfortable. Ease the tension before releasing or removing the band.');
const planted=text('带子展平压在两只防滑鞋的中段，踏稳不滑，两端握牢','Lay the band flat under both shoe mid-soles. Check for slipping and hold both ends securely.');
const space=text('坐正，前方和两侧留空，带子避开面部','Sit tall with room in front and on either side. Keep the band away from your face.');
const lower=text('手握带端，慢慢放低','Keep both ends in hand and lower slowly');
const start=text('坐稳，两脚踩牢带子中部','Sit tall. Pin the middle of the band firmly under both shoes');
const unload=text('双手放低卸力，再把带子从脚下取出','Lower both hands to release tension before removing the band');
const ankles=text('就座后套好环带，放在脚踝上方的小腿处，不压关节','Fit the loop while seated, above your ankles and off the joints.');
const thighs=text('坐稳后把环带放在双膝上方的大腿处','Fit the loop around both thighs above the knees while seated.');
const setDown=text('缓慢回落，双脚放稳再换边','Return slowly. Set both feet down before switching.');
const sitEnd=text('双脚落稳，坐着放松并取下环带','Set both feet down and remove the relaxed loop while seated');
const legSpace=text('坐正，鞋底防滑，双腿前方留空','Sit tall. Check your shoes and keep the area in front of your feet clear.');
const wallEnd=text('站稳后坐下，再放松取带','Steady yourself, then sit before removing the loop');
const bandTitle=text('长带与座椅','Long band and chair');
const loopTitle=text('环带与座椅','Loop band and chair');
const wallTitle=text('环带、实墙与座椅','Loop, wall and chair');
const references={
  curl:['Seated bicep curl','NHS Active Against Cancer','https://activeagainstcancer.nhs.uk/wp-content/uploads/2023/10/Active-Against-Cancer-Exercise-Diary.pdf#page=22'],
  front:['Front raise','MD Anderson Cancer Center','https://www.mdanderson.org/content/dam/mdanderson/documents/publications/focused-on-health/ExerciseInstructions.pdf#page=1'],
  lateral:['Lateral raise','Alabama Cooperative Extension System','https://www.aces.edu/blog/topics/for-you/stronger-every-move-resistance-band-exercises/'],
  knee:['Seated banded quadriceps · SBQ','Frontiers in Medicine','https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2024.1435277/full'],
  march:['Seated marching with elastic band','National Association For Continence','https://nafc.org/s/Seated-Marching-with-Elastic-Band.pdf'],
  hip:['Standing hip extension','Trinity Health · Grand Valley State University','https://www.gvsu.edu/cms4/asset/FFC13A3B-9BB9-F6D5-B74C859EEF3EED6D/glut_max_strengthening_exercises_1.pdf#page=1']
};
const rows=[
  {id:'band-curl',key:'curl',name:text('长带 · 坐姿弯举','Seated band curl'),
   cue:text('上臂贴近身体，屈肘提起','Keep the upper arms close. Bend both elbows'),
   tip:text('手腕平直，双脚不抬，肩膀放松','Keep wrists neutral, feet planted and shoulders relaxed'),
   ranges:{elbowFlexMax:114}},
  {id:'band-front-raise',key:'front',name:text('长带 · 坐姿前举','Seated band front raise'),
   cue:text('双臂向前抬，低于肩膀','Lift both arms forward, below shoulder level'),
   tip:text('肘部微弯，不后仰，两脚踩稳','Keep elbows soft and feet planted. Do not lean back'),
   ranges:{shoulderFlexMax:68}},
  {id:'band-lateral-raise',key:'lateral',name:text('长带 · 坐姿侧举','Seated band lateral raise'),
   cue:text('向两侧轻抬，停在肩下','Lift out to both sides, below shoulder level'),
   tip:text('手肘微弯，肩放松，双脚不抬','Soft elbows, relaxed shoulders. Keep both feet down'),
   ranges:{shoulderAbdMax:65}},
  {id:'band-knee-extend',key:'knee',name:text('环带 · 坐姿伸膝','Seated loop knee extension'),
   cue:text('大腿放稳，小腿向前伸','Keep the thigh steady. Extend the lower leg forward'),
   tip:text('另一脚踩实，膝盖保持微弯','Plant the other foot. Avoid locking the knee'),
   ranges:{kneeExtensionArcMax:55}},
  {id:'band-march',key:'march',name:text('环带 · 坐姿抬膝','Seated loop march'),
   cue:text('屈膝轻抬，另一脚踩实','Lift the bent knee gently. Plant the other foot'),
   tip:text('躯干坐正，避免偏向一侧','Sit tall without leaning to the side'),
   ranges:{hipFlexArcMax:16}},
  {id:'band-hip-back',key:'hip',name:text('环带 · 扶墙后伸','Wall-supported loop hip extension'),
   cue:text('手扶实墙，整条腿轻轻后伸','Keep hands on the wall. Move the leg gently back'),
   tip:text('脚尖朝前，骨盆朝正前方，不要弓腰','Keep toes and hips forward. Avoid arching your back'),
   ranges:{backwardTravelM:.22}}
];
const wallSpace=text('面向实墙，站稳后身后留空，取带座椅放在侧面','Face a solid wall. Keep the area behind you clear and the chair to one side.');
const steady=text('坐着套带后能安全扶墙站稳，双手支撑时双脚不滑','Fit the band seated. Only proceed if you can safely stand with both hands on the wall and stable footing.');
const rearStart=text('双手扶实墙，确认踝上环带稳固','Both hands on the wall. Check the loop above your ankles');
const ankleStart=text('双脚踩稳，确认环带在脚踝上方','Plant both feet. Check the loop above your ankles');
const altName=text('坐姿脚踝活动','Seated ankle movements');
const rest=text('也可以只休息。','You can also rest.');
const release=text('放松手臂和双腿','Relax your arms and legs');
const note=text('仅参考动作方向，幅度、支撑和时间由本程序另行设计。','Movement reference only. Range, support and timing are adapted for this demo.');
export const bandWords=Object.freeze(words);
export const stepBandIds=new Set(rows.slice(0,3).map(r=>r.id));

// 长带的两端始终握紧。用肩关节做前举和侧举，弯举主要绕肘转动。
function armPose(which,v,seated){
  const curl=which==='curl',lateral=which==='lateral';
  const arm=curl?[.07,.09,-.105]:lateral?[.23,.012,-.21-.90*v]:[.38+.78*v,.02,-.14];
  const elbow=curl?.75+1.21*v:lateral?.235:.19;
  const wrist=curl?-0.06:.02;
  return {...seated,armL:arm,armR:[arm[0],-arm[1],-arm[2]],
    elbowL:[elbow,curl?-.20:.40,0],elbowR:[elbow,curl?.20:-.40,0],
    wristL:[wrist,0,0],wristR:[wrist,0,0],
    fingerCurlL:.98,fingerCurlR:.98,thumbOpposeL:.91,thumbOpposeR:.91,bandTension:.14+.78*v};
}
function legPose(which,v,sign,w,seated){
  const wall=which==='hip';
  const base=wall?{posture:'wall',pelvisPos:[sign*.066*w,.94+.002*w,.04],
    handIKMode:'wall',handWallY:1.27,handWallSpread:.215,chestRot:[0,0,-sign*.026*w]}:
    {...seated,handIKMode:'thigh',fingerCurlL:.05,fingerCurlR:.05,thumbOpposeL:.1,thumbOpposeR:.1};
  // 坐姿部位绕膝或髋的弧线由骨架解算，避免线性插值将脚底拉进地板。
  const foot=wall?{mode:'swing',outX:.115,liftY:.022*v,fwdZ:.218*v,pitch:-.080*v}:
    {...seated.footL,mode:'swing',liftY:v*(which==='knee'?.17:.1)};
  return {...base,...(v>0?{[sign>0?'footL':'footR']:foot}:{}),bandTension:.08+.78*v};
}

export function makeBandSeries(clips,makePose,seated,review){
  const base=clips.find(x=>x.clipId==='band-open');
  return rows.map(({id:clipId,name:title,key,cue,tip,ranges})=>{
    const upper=stepBandIds.has(clipId),wall=key==='hip',march=key==='march';
    const checks=[inspect,stability,upper?planted:march?thighs:ankles,...(wall?[steady]:[]),stop];
    const spaceHint=upper?space:wall?wallSpace:legSpace;
    const opening=upper?start:wall?rearStart:march?thighs:ankleStart;
    const finish=upper?unload:wall?wallEnd:sitEnd;
    const keyframes=[];
    const put=(t,caption,v=0,userSide='both',beat=false,w=0)=>{
      const sign=userSide==='left'?1:-1;
      keyframes.push({t,caption,userSide,beat,phase:t<4?'prep':t<44?'active':'exit',
        subCaption:t<4?spaceHint:t>=44?stop:tip,safeStop:v===0&&w===0,audioCue:beat?caption:'',
        staticStepTitle:(userSide==='both'?'':userSide==='left'?'左侧 · ':'右侧 · ')+caption,
        pose:makePose(upper?armPose(key,v,seated):legPose(key,v,sign,w,seated))});
    };
    put(0,opening);
    for(let i=0;i<4;i++){
      const t=4+i*10,who=upper?'both':i%2?'right':'left';
      put(t,cue,0,who,true);
      if(wall)put(t+.85,cue,0,who,false,.93);
      put(t+4.25,cue,1,who,false,wall?1:0);
      put(t+5,upper?lower:setDown,1,who,false,wall?1:0);
      put(t+9.15,upper?lower:setDown,0,who,false,wall?.9:0);
    }
    put(44,finish);put(48,release);
    const supportEvents=keyframes.slice(1).map((end,i)=>{
      const first=keyframes[i],hand=wall?'wall':upper?'band':'free';
      const foot=f=>first.pose[f].mode==='swing'||end.pose[f].mode==='swing'?'swing':'floor';
      return {startSec:first.t,endSec:end.t,leftFoot:foot('footL'),rightFoot:foot('footR'),leftHand:hand,rightHand:hand,
        pelvis:wall?'free':'chair_seat',knees:'free',exceptions:[]};
    });
    const [source,organization,url]=references[key];
    return {...base,clipId,title,version:'1.67.0',shortLabel:title,category:'D_band',
      categoryLabel:upper?bandTitle:wall?wallTitle:loopTitle,posture:wall?'wall':'seated',
      cameraPreset:wall?'rear_hip':key==='lateral'?'band_wide':key==='front'?'band_oblique':key==='knee'?'band_knee':march?'seated_band':'front_seated',
      prepSec:4,activeSec:40,exitSec:4,previewSec:8.25,minRestSec:48,spaceHint,supportHint:tip,
      prerequisites:checks,equipmentChecks:checks,equipment:upper?['resistance_band','wheelless_chair']:
        wall?['mini_loop','solid_wall','wheelless_chair']:['mini_loop','wheelless_chair'],
      requiresPerSessionConfirm:true,watchFirstRecommended:true,safeStopHints:finish,keyframes,supportEvents,
      jointRangesDeg:ranges,sideLogic:{defaultMirrored:true,bilateralMode:upper?'symmetric':'alternating',
        canonicalSideSequence:upper?['both']:['both','left','right','left','right','both']},
      alternative:{clipId:'seated-heel-toe',label:altName,guidance:rest},
      sourceRef:{title:source,organization,url,note},reviewStatus:'unreviewed',
      reviewerRecord:review('实验示范示范，未经运动专业人员复核。'),
      license:{kind:'original_procedural_animation',attribution:'Forestime v1.67',thirdPartyVideoOrLikeness:false}};
  });
}
