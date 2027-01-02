// SPDX-License-Identifier: MPL-2.0
// 三项社区版实验短课。支撑、姿势、字幕与动作事件都来自同一批关键帧。
export const shortWords={
  '靠墙轻提踵':'Wall heel raises','环带 · 扶墙侧点':'Supported loop side taps','长带 · 坐姿舒背':'Seated band pull-apart',
  '环带与实墙':'Loop band and wall','长带与座椅':'Long band and chair',
  '面向实墙，脚下平坦防滑':'Face a solid wall on a stable, non-slip floor',
  '双脚平行，双手轻扶墙面':'Feet parallel, both hands on the wall',
  '双手轻扶，脚跟慢慢提起':'Keep both hands on the wall and lift your heels slowly',
  '脚跟慢慢落下':'Lower your heels gently','脚跟放稳，再松手':'Set both heels down before letting go',
  '双手能扶稳实墙，双脚有稳定落点':'Both hands can reach a solid wall and both feet have firm footing',
  '扶稳墙面，双脚平放':'Hands on the wall, feet flat',
  '面向实墙，两侧各留一步':'Face a solid wall. Leave a step of space on either side',
  '先坐稳套好轻环带，放在脚踝上方，再扶墙站好':'Fit a light loop above your ankles while seated, then stand with wall support',
  '环带无破损，双脚能在带内稳定站立':'The loop is intact and you can stand steadily with it in place',
  '短步点地，收回后再换边':'Tap to the side and return before switching',
  '脚尖朝前，带子保持轻微张力':'Point toes forward. Keep light tension in the band',
  '站稳，向一侧轻点':'Stay steady and tap to the side','收回，落稳再换边':'Return and settle before switching',
  '站稳后再放松，坐下取带':'Settle first. Sit down before removing the band',
  '稳坐在无轮座椅上，前方与两侧留出空间':'Use a stable, non-rolling chair with space in front and on both sides',
  '长带完好，双手能控制回弹，带子低于面部':'The long band is intact. Control its return and keep it below your face',
  '坐稳，双脚踩实地面':'Sit tall with both feet flat','手臂前伸，保持肘部微弯':'Reach forward, keeping the elbows soft',
  '放松肩膀，向两侧拉开':'Relax your shoulders and pull apart',
  '胸前轻拉，留意肩胛移动':'Pull gently across your chest and notice your shoulder blades',
  '控制回程，不突然松手':'Return slowly without letting go',
  '带子松弛后放下双手':'Lower your hands once the band is slack',
  '幅度自选，不适时直接停止':'Stay within a comfortable range and stop if uncomfortable',
  '手腕放松，坐姿保持稳定':'Relax your wrists and stay seated steadily',
  '保持轻松，不用赶拍':'Move at your own pace',
  '坐姿脚踝活动':'Seated ankle movements','站姿肩胛轻收':'Shoulder blade squeeze',
  '也可以只休息。':'You can also rest.'
};

export function makeShortLessons(clips,makePose,seated,review){
  const wall=clips.find(x=>x.clipId==='wall-pushup-proto');
  const band=clips.find(x=>x.clipId==='band-open');
  const safety='幅度自选，不适时直接停止', support='双手能扶稳实墙，双脚有稳定落点';
  const lesson=(base,opts,poses)=>{
    const {clipId,title,checks,source,prepSec,activeSec,previewSec,alternative,...body}=opts;
    const end=prepSec+activeSec,stop=end+8;
    const keyframes=poses.map(([t,caption,subCaption,pose,userSide='both',safeStop=true,beat=true])=>({
      t,caption,subCaption,staticStepTitle:(userSide==='left'?'左侧 · ':userSide==='right'?'右侧 · ':'')+caption,
      phase:t<prepSec?'prep':t<end?'active':'exit',userSide,safeStop,beat,
      audioCue:beat?caption:'',pose:makePose(pose)
    }));
    const alternates=clipId==='band-side-tap',sitting=body.posture==='seated';
    const supportEvents=keyframes.slice(1).map((b,i)=>{
      const a=keyframes[i], foot=f=>a.pose[f].mode==='swing'||b.pose[f].mode==='swing'?'swing':
        a.pose[f].mode==='toe_roll'||b.pose[f].mode==='toe_roll'?'toe_roll':'floor';
      return {startSec:a.t,endSec:b.t,leftFoot:foot('footL'),rightFoot:foot('footR'),
        leftHand:sitting?'band':a.t>=prepSec&&a.t<end?'wall':'free',
        rightHand:sitting?'band':a.t>=prepSec&&a.t<end?'wall':'free',
        pelvis:sitting?'chair_seat':'free',knees:'free',exceptions:[]};
    });
    return {...base,...body,clipId,title,shortLabel:title,version:'1.60.0',previewSec,prepSec,activeSec,exitSec:8,
      minRestSec:stop,prerequisites:checks,equipmentChecks:checks,requiresPerSessionConfirm:true,watchFirstRecommended:true,
      safeStopHints:poses.at(-2)[1],keyframes,supportEvents,
      sideLogic:{defaultMirrored:true,bilateralMode:alternates?'alternating':'symmetric',
        canonicalSideSequence:alternates?['both','left','right','left','right','both']:['both']},
      alternative:{clipId:alternative,label:sitting?'站姿肩胛轻收':'坐姿脚踝活动',guidance:'也可以只休息。'},
      sourceRef:{title:source[0],organization:source[1],url:source[2],note:'仅参考动作方向。时长、幅度、支撑和次数为社区版实验动画编排。'},
      reviewStatus:'unreviewed',reviewerRecord:review('实验示范，未经运动专业人员复核。'),
      license:{kind:'original_procedural_animation',attribution:'Forestime v1.60',thirdPartyVideoOrLikeness:false}};
  };
  const stance={posture:'wall',pelvisPos:[0,.94,.04],handWallY:1.28,handWallSpread:.215,handIKMode:'wall'};
  const heelPose=(v=0)=>{
    const foot={outX:.113,mode:v?'toe_roll':'floor',pitch:-.33*v};
    return {...stance,footL:foot,footR:foot};
  };
  const heelTip='双脚平行，双手轻扶墙面',lift='双手轻扶，脚跟慢慢提起';
  const heels=[[0,'扶稳墙面，双脚平放',heelTip,heelPose()]];
  for(let i=0;i<4;i++){
    const t=8+i*6;
    heels.push([t,lift,heelTip,heelPose()],[t+2.45,lift,heelTip,heelPose(1),'both',false,false],
      [t+3.12,'脚跟慢慢落下','保持轻松，不用赶拍',heelPose(1),'both',false,false]);
  }
  heels.push([32,'脚跟放稳，再松手',safety,heelPose()],[40,'休息一下',safety,heelPose()]);
  const loopTip='脚尖朝前，带子保持轻微张力',side='站稳，向一侧轻点',back='收回，落稳再换边';
  const tapPose=(sign=1,weight=0,out=0,liftY=0)=>({...stance,
    pelvisPos:[sign*.07*weight,.94-.044*weight,.04],chestRot:[0,0,-sign*.04*weight],
    bandTension:.07+.8*out,[sign>0?'footL':'footR']:{outX:.115+.139*out,mode:out?'swing':'floor',pitch:-.064*out,liftY}});
  const taps=[[0,'先坐稳套好轻环带，放在脚踝上方，再扶墙站好','短步点地，收回后再换边',tapPose()]];
  for(let i=0;i<4;i++){
    const t=10+i*7.5,sign=i%2?-1:1,who=sign>0?'left':'right';
    for(const [a,w,x,y] of [[0,0,0,0],[1,.93,0,0],[2.2,1,.53,.04],[3.6,1,1,0],[4.95,1,.5,.04],[6.4,.86,0,0]]){
      taps.push([t+a,a<3.6?side:back,loopTip,tapPose(sign,w,x,y),who,a===0,a===0]);
    }
  }
  taps.push([40,'站稳后再放松，坐下取带',safety,tapPose()],[48,'休息一下',safety,tapPose()]);
  const pullPose=(f=0,up=1)=>{
    // 收势仍把带子留在双膝前方，松弛段也不穿过小腿。
    const arm=[.77+up*.39,.14,-.11-.61*f];
    return {...seated,armL:arm,armR:[arm[0],-arm[1],-arm[2]],
      elbowL:[.64-.44*up,.51,0],elbowR:[.64-.44*up,-.51,0],
      fingerCurlL:.93,fingerCurlR:.93,thumbOpposeL:.86,thumbOpposeR:.86,scapula:f,
      bandTension:.09+.86*f};
  };
  const pullTip='胸前轻拉，留意肩胛移动',pullCue='放松肩膀，向两侧拉开';
  const pulls=[[0,'坐稳，双脚踩实地面','手腕放松，坐姿保持稳定',pullPose(0,0)],
    [5,'手臂前伸，保持肘部微弯',pullTip,pullPose()]];
  for(let i=0;i<3;i++){
    const t=10+10*i;
    pulls.push([t,pullCue,pullTip,pullPose()],[t+4,pullCue,pullTip,pullPose(1),'both',false,false],
      [t+5,'控制回程，不突然松手','保持轻松，不用赶拍',pullPose(1),'both',false,false]);
  }
  pulls.push([40,'带子松弛后放下双手',safety,pullPose()],[48,'休息一下',safety,pullPose(0,0)]);
  return [
    lesson(wall,{clipId:'wall-heel-rise',title:'靠墙轻提踵',prepSec:8,activeSec:24,previewSec:10.6,
      posture:'wall',equipment:['solid_wall'],cameraPreset:'side_front_wall',spaceHint:'面向实墙，脚下平坦防滑',
      supportHint:heelTip,checks:[support,safety],alternative:'seated-heel-toe',jointRangesDeg:{anklePitchMax:19},
      source:['Heel raises','Kent Community Health NHS Foundation Trust','https://www.kentcht.nhs.uk/leaflet/lower-limb-strengthening-activities/']},heels),
    lesson(band,{clipId:'band-side-tap',title:'环带 · 扶墙侧点',prepSec:10,activeSec:30,previewSec:13.6,
      posture:'wall',equipment:['mini_loop','solid_wall'],categoryLabel:'环带与实墙',cameraPreset:'rear_tap',
      spaceHint:'面向实墙，两侧各留一步',supportHint:'短步点地，收回后再换边',
      checks:[support,'环带无破损，双脚能在带内稳定站立','先坐稳套好轻环带，放在脚踝上方，再扶墙站好',safety],
      alternative:'seated-heel-toe',jointRangesDeg:{lowFootLiftM:.04},
      source:['Side steps with a band','DynamicHealth NHS','https://www.dynamichealth.nhs.uk/help-and-advice/hip-pain/']},taps),
    lesson(band,{clipId:'band-seated-open',title:'长带 · 坐姿舒背',prepSec:10,activeSec:30,previewSec:14.4,
      posture:'seated',equipment:['resistance_band','wheelless_chair'],categoryLabel:'长带与座椅',cameraPreset:'front_seated',
      spaceHint:'稳坐在无轮座椅上，前方与两侧留出空间',supportHint:pullTip,
      checks:['椅子稳固，没有滚轮和扶手，双脚能平放在地面上','长带完好，双手能控制回弹，带子低于面部',safety],
      alternative:'stand-scapula',jointRangesDeg:{seated:true,elbowFlexMax:38},
      source:['Shoulder rotations / upper back','NHS Active Against Cancer','https://activeagainstcancer.nhs.uk/wp-content/uploads/2023/10/Active-Against-Cancer-Exercise-Diary.pdf#page=19']},pulls)
  ];
}
