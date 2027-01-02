// SPDX-License-Identifier: MPL-2.0
// Forestime v1.29 — Dedicated Articulated Coach Rig, Analytical Support Solver & Light Static Porch Stage.
// Engineering Decision (B03): Dedicated rig matching Traveler's warm stylized look & 4x4x4 look palettes,
// dressed in short sleeves + fitted trousers + high-contrast flat shoe soles (NO robe/cape/wings/backpack),
// with full wrist/palm/thumb/finger articulation for E_ring & catenary band anchors for D_band,
// completely isolated from Traveler gait/flight/idle/emote/IK loops.

import * as T from './three.module.min.js';
import { sampleClipAt, slerpQuat } from './coachclips.js';
import { makeOutfit, sneaker, porch, handSurface, legProfile, batchCoachDetails } from './coachart.js';
import { stepBandIds } from './coachbands.js';

export const COACH_CHAIR_SEAT_Y = 0.450; // meters, stable wheel-less wooden chair seat height
export const COACH_WALL_PLANE_Z = -0.640; // meters, solid porch wall front contact plane
export const COACH_CONTACT_THRESHOLDS = Object.freeze({
  footDriftMaxM: 0.020,        // <= 2.0 cm target (V34)
  floorPenetrationMaxM: 0.010, // <= 1.0 cm target (V34)
  wallPenetrationMaxM: 0.010,  // <= 1.0 cm target (V34)
  wallDriftMaxM: 0.020,        // <= 2.0 cm target (V34)
  seatGapMaxM: 0.010,          // <= 1.0 cm seated ischial contact target
  bandFaceClearanceMinM: 0.30  // >= 30 cm low-band clearance away from face (D_band)
});

// Matching Traveler's friendly look palettes (read-only copy; never alters traveler.js)
const SKIN_HEX = ['#ffcfaa', '#e8a675', '#bc7954', '#80503b'];
const HAIR_BASE = ['#482721', '#201e2c', '#d1cdc4', '#8a412c'];
const HAIR_GLOSS = ['#814936', '#443747', '#fff1d5', '#c67441'];
const OUTFIT_TOP = ['#2b7b6c', '#b34b3f', '#426a9c', '#c9944e'];
const OUTFIT_TRIM = ['#e6c06e', '#f5dec0', '#96ded1', '#5a5640'];
const OUTFIT_PANTS = ['#2a3742', '#3a2b36', '#253447', '#444c44'];
const SHOE_UPPER = '#4b5b55';
const SHOE_SOLE = '#eef2ea'; // high-contrast flat sole so foot grounding is unmistakable from 2m

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const safeIdx = i => (Number.isInteger(i) && i >= 0 && i < 4 ? i : 0);

// 在自由伸展接近关节行程端点时平缓减速。接触墙面、地面与器械时仍用精确约束。
function easeLimit(value,limit,band){
  if(value<=limit-band)return value;
  if(value>=limit+band)return limit;
  const x=(limit+band-value)/(2*band);
  return limit-band*x*x;
}
const ease=v=>{v=clamp(v);return v*v*(3-2*v);};

// Base anthropometric dimensions at hScale = 1.0 (matches Traveler 1.80m stylized proportions)
export const RIG_DIMS = Object.freeze({
  hipWidthHalf: 0.096,
  thighLen: 0.424,
  shinLen: 0.411,
  soleHeight: 0.116,
  pelvisBottom: 0.085,
  spineLen: 0.220,
  chestLen: 0.226, // shoulder Y = spineLen + chestLen = 0.446 above pelvis
  shoulderWidthHalf: 0.205,
  neckOffsetY: 0.255, // head pivot = 0.446 + 0.255 = 0.701 above pelvis
  headCrownAbovePivot: 0.160,
  upperArmLen: 0.292,
  forearmLen: 0.278,
  palmPadThickness: 0.032,
  heelBackOffset: 0.065,
  toeFrontOffset: 0.140
});

// ============================================================================
// 1. Pure-Math Analytical 2-Bone IK & Kinematic Evaluator (Node & Browser!)
//    Computes exact joint transforms + contact coordinates + frame metrics so
//    both WebGL rendering and headless Node QA measure identical numbers.
// ============================================================================

function quatRotateVec(q, v) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const vx = v[0], vy = v[1], vz = v[2];
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx)
  ];
}

function quatMul(a, b) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz
  ];
}

function vecAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vecSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vecLen(a) { return Math.hypot(a[0], a[1], a[2]); }
function vecScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function vecDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function vecNorm(a) {
  const l = vecLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/**
 * Exact 2-bone analytical IK in 3D:
 * Given root position `A`, target end position `B`, bone lengths `L1`, `L2`, and pole hint `poleDir`,
 * returns exact mid-joint position `M`, clamped end position `E`, and sagittal angles.
 */
export function solve2Bone3D(A, B, L1, L2, poleDir) {
  const toB = vecSub(B, A);
  const rawDist = vecLen(toB);
  const minD = Math.abs(L1 - L2) + 0.004;
  const maxD = L1 + L2 - 0.002;
  const d = clamp(rawDist, minD, maxD);
  const dir = rawDist > 1e-6 ? vecScale(toB, 1 / rawDist) : [0, -1, 0];

  // Orthogonalize pole direction against dir
  const dotP = vecDot(poleDir, dir);
  let bendAxis = vecSub(poleDir, vecScale(dir, dotP));
  if (vecLen(bendAxis) < 1e-5) {
    bendAxis = vecCross(dir, Math.abs(dir[0]) < 0.8 ? [1, 0, 0] : [0, 0, -1]);
  }
  bendAxis = vecNorm(bendAxis);

  // Law of cosines for exact elbow / knee offset
  const along = (d * d + L1 * L1 - L2 * L2) / (2 * d);
  const perp = Math.sqrt(Math.max(0, L1 * L1 - along * along));
  const mid = vecAdd(A, vecAdd(vecScale(dir, along), vecScale(bendAxis, perp)));
  const end = vecAdd(A, vecScale(dir, d));
  const bendCos = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const interiorAngle = Math.acos(bendCos); // PI = straight, PI/2 = 90 deg

  return { mid, end, reachError: Math.max(0, rawDist - maxD), interiorAngle };
}

/**
 * Resolve scale parameters from TravelerStyle-compatible object (`h: 90..112`, `b: 0..2`).
 */
export function resolveCoachScale(style = null) {
  const rawH = style && Number.isFinite(style.scale) ? style.scale
    : style && Number.isFinite(style.height) ? style.height
    : style && Number.isFinite(style.h) ? (style.h > 3 ? style.h / 100 : style.h)
    : 1.0;
  const hScale = clamp(rawH, 0.85, 1.15);
  const bIdx = style && Number.isInteger(style.b) ? clamp(style.b, 0, 2) : 1;
  const bWidth = [0.91, 1.0, 1.11][bIdx];
  return { hScale, bWidth, bIdx };
}

/**
 * Exact lowest local-Y of the rendered shoe mesh under X-axis foot pitch `pitch` (at hScale = 1).
 * Keeps rendered shoe sole/toe/heel geometry flush with y = 0.000 (zero sub-floor dipping!).
 */
function lowestFootCornerLocalY(pitch) {
  const c = Math.cos(pitch || 0);
  const s = Math.sin(pitch || 0);
  // 与 sneaker 的真实鞋底共用边界。已移除的旧鞋头不再把俯卧撑的鞋尖垫离地面。
  return -.116*c+(s<0?.162:-.074)*s;
}

/**
 * Pure kinematic evaluation for a sampled clip frame at any body scale (`0.85..1.15`).
 * Guarantees deterministic support anchoring and computes exact frame contact metrics!
 */
export function evaluateCoachKinematics(sample, style = null) {
  const { hScale, bWidth } = resolveCoachScale(style);
  let rig = sample.rig;
  const support = sample.support;
  const tai=sample.clipId==='tai-chi-24',brocade=sample.clipId?.startsWith('baduanjin');
  const flow=tai||brocade;
  if(sample.clipId==='stand-quick-step'){
    // 手臂经过双脚支撑的时段仍有惯性。保持原换步位置、落脚时点及左右顺序。
    const t=sample.tSec-4,phase=t*Math.PI/1.25;
    const swing=(sample.side.mirrored?-1:1)*ease(t/.58)*ease((40-t)/.58);
    const lifted=(rig.footL.y-rig.footR.y)/.058;
    const lead=swing*Math.sin(phase+.036)-lifted;
    const follow=swing*Math.sin(phase-.15)-lifted;
    const pitch=(q,a)=>quatMul([Math.sin(.5*a),0,0,Math.cos(.5*a)],q);
    rig={...rig,armLQuat:pitch(rig.armLQuat,-.30*lead),armRQuat:pitch(rig.armRQuat,.30*lead),
      elbowLQuat:pitch(rig.elbowLQuat,-.19*follow),elbowRQuat:pitch(rig.elbowRQuat,.19*follow)};
  }

  const thighLen = RIG_DIMS.thighLen * hScale;
  const shinLen = RIG_DIMS.shinLen * hScale;
  const soleH = RIG_DIMS.soleHeight * hScale;
  const hipHalf = RIG_DIMS.hipWidthHalf * hScale * bWidth;
  const pelvisBot = RIG_DIMS.pelvisBottom * hScale;
  const spineLen = RIG_DIMS.spineLen * hScale;
  const chestLen = RIG_DIMS.chestLen * hScale;
  const shHalf = RIG_DIMS.shoulderWidthHalf * hScale * bWidth;
  const upperArm = RIG_DIMS.upperArmLen * hScale;
  const forearm = RIG_DIMS.forearmLen * hScale;
  const palmPad = RIG_DIMS.palmPadThickness * hScale;
  const kneeRadius = 0.068 * hScale * mix(1, bWidth, 0.5);

  // 1. Resolve world-space pelvis position respecting posture & contact anchors
  const posture = sample.posture || 'standing';
  const groundPose=posture==='floor_knees'||posture==='floor_toes';
  if(groundPose){
    // 根据躯干长度绕膝部或踝部转动，避免原关键帧把膝盖抬离脚踝与髋之间的直线。
    const t=sample.tSec, knees=posture==='floor_knees';
    const v=clamp(t<25?(t-18)/7:(36-t)/11);
    const depth=v*v*(3-2*v);
    const pitch=-1.10;
    const pivotY=knees?kneeRadius:-lowestFootCornerLocalY(pitch)*hScale;
    const length=knees?thighLen:thighLen+shinLen-.0025;
    const shoulderY=mix(.575,.314,depth)*hScale;
    const elev=Math.asin(clamp((shoulderY-pivotY)/(length+spineLen+chestLen),0,.8));
    const pivotZ=(knees?.501:.931)*hScale;
    const angle=(elev-Math.PI/2)*.5;
    const atToe=f=>({...f,z:.931,pitch,mode:'floor_toe'});
    rig={...rig,pelvisPos:[0,(pivotY+length*Math.sin(elev))/hScale,(pivotZ-length*Math.cos(elev))/hScale],
      pelvisQuat:[Math.sin(angle),0,0,Math.cos(angle)],spineQuat:[0,0,0,1],chestQuat:[0,0,0,1],headQuat:[0,0,0,1],
      handFloorZ:-.305,handFloorSpread:.237,footL:atToe(rig.footL),footR:atToe(rig.footR)};
  }
  let pelvisX = rig.pelvisPos[0] * hScale * bWidth;
  let pelvisY = rig.pelvisPos[1] * hScale;
  let pelvisZ = rig.pelvisPos[2] * hScale;

  // Wall posture: fixed stand-off foot anchor proportional to body reach so wall contact stays locked
  const hipBack=sample.clipId==='band-hip-back';
  const supported=sample.clipId==='wall-heel-rise'||sample.clipId==='band-side-tap'||hipBack;
  const wallFootZ = COACH_WALL_PLANE_Z + (supported?.46:.60)*hScale;
  if (posture === 'wall') {
    const leanShift = (rig.pelvisPos[2] - 0.04) * hScale;
    pelvisZ = wallFootZ + leanShift;
    pelvisY = Math.min(pelvisY, (0.945 + Math.min(0, leanShift) * 0.24) * hScale);
  } else if (posture === 'seated') {
    // Ischial bottom rests strictly on fixed wooden chair seat COACH_CHAIR_SEAT_Y (0.450m)!
    pelvisY = COACH_CHAIR_SEAT_Y + pelvisBot;
    pelvisZ = 0.02 * hScale;
  }

  // 2. Resolve world-space foot targets using exact pitched shoe lowest-corner height (zero sub-floor dip!)
  const resolveFootTarget = (sideSign, f) => {
    const x = f.x * hScale * bWidth;
    let z = f.z * hScale;
    if (posture === 'wall') z = wallFootZ+(hipBack?f.z*hScale:0);
    let pitch = f.pitch || 0;
    if(sample.clipId==='wall-heel-rise')z+=hScale*(.116*Math.sin(pitch)+.162*(Math.cos(pitch)-1));
    if (f.mode === 'floor') pitch = 0;
    else if (f.mode === 'floor_toe') pitch = clamp(pitch, -1.25, -0.75);
    const minCornerH = -lowestFootCornerLocalY(pitch) * hScale;
    let soleY = 0;
    let ankleY = minCornerH;

    if (f.mode === 'swing') {
      soleY = Math.max(0, f.y * hScale);
      ankleY = soleY + minCornerH;
      if(tai){
        // 腾空后踝走连续弧线；鞋底的最低点由前掌换成后跟时，不把折角带给膝盖。
        ankleY=Math.max(minCornerH,soleH+soleY);
        soleY=ankleY-minCornerH;
      }
      if(hipBack){
        // 踝点绕髋向后走弧线。以腿长反算高度，减小原本屈膝踢脚的分量。
        const v=clamp(f.z/.218),dx=x-(pelvisX+sideSign*hipHalf);
        const d0=Math.hypot(dx,pelvisY-soleH),reach=mix(d0,.832*hScale,v);
        ankleY=Math.max(minCornerH,pelvisY-Math.sqrt(Math.max(0,reach*reach-dx*dx-(z-pelvisZ)**2)));
        soleY=ankleY-minCornerH;
      }
    } else if (f.mode === 'floor') {
      soleY = 0;
      ankleY = soleH;
    } else if (f.mode === 'toe_roll' || f.mode === 'heel_pivot' || f.mode === 'floor_toe') {
      // Exact grounded pivot height so lowest shoe vertex sits strictly at y = 0.000m!
      soleY = 0;
      ankleY = minCornerH;
    }
    return { x, ankleY, z, soleY, pitch, minCornerH, mode: f.mode, sideSign };
  };

  const footTargetL = resolveFootTarget(-1, rig.footL);
  const footTargetR = resolveFootTarget(1, rig.footR);

  // Clamp standing/wall pelvisY so grounded legs never stretch off the floor
  if (posture === 'standing' || posture === 'wall') {
    const maxLegReach = thighLen + shinLen - (posture==='wall'?.0025:.006)*hScale;
    for (const ft of [footTargetL, footTargetR]) {
      if (ft.mode === 'floor'||(supported&&ft.mode==='toe_roll')||sample.clipId==='tai-chi-24') {
        const dx = ft.x - (pelvisX + ft.sideSign * hipHalf);
        const dz = ft.z - pelvisZ;
        const horiz2 = dx * dx + dz * dz;
        const maxDy = Math.sqrt(Math.max(0.04, maxLegReach * maxLegReach - horiz2));
        if(sample.clipId==='wall-heel-rise')pelvisY=ft.ankleY+maxDy-.006*hScale;
        else if(flow)pelvisY=easeLimit(pelvisY,ft.ankleY+maxDy,.012*hScale);
        else pelvisY = posture==='wall'&&!supported?ft.ankleY+maxDy:Math.min(pelvisY,ft.ankleY+maxDy);
      }
    }
  }

  const pelvisPos = [pelvisX, pelvisY, pelvisZ];
  const pelvisQ = rig.pelvisQuat;
  const spineWorldQ = quatMul(pelvisQ, rig.spineQuat);
  const chestWorldQ = quatMul(spineWorldQ, rig.chestQuat);
  const headWorldQ = quatMul(chestWorldQ, rig.headQuat);

  const spinePos = vecAdd(pelvisPos, quatRotateVec(pelvisQ, [0, spineLen, 0]));
  const chestPos = vecAdd(spinePos, quatRotateVec(spineWorldQ, [0, chestLen, 0]));
  const headPos = vecAdd(chestPos, quatRotateVec(chestWorldQ, [0, RIG_DIMS.neckOffsetY * hScale, -0.017 * hScale]));
  const facePos = vecAdd(headPos, quatRotateVec(headWorldQ, [0, -0.02 * hScale, -0.11 * hScale]));

  // 3. Solve bilateral legs via analytical 2-bone IK (pole points forward -Z so knees bend forward!)
  const hipL = vecAdd(pelvisPos, quatRotateVec(pelvisQ, [-hipHalf, 0, 0]));
  const hipR = vecAdd(pelvisPos, quatRotateVec(pelvisQ, [hipHalf, 0, 0]));
  const kneePole = quatRotateVec(pelvisQ, [0, 0.15, -1]);

  let legL, legR;
  if(posture==='floor_toes'){
    const lockToe=(hip,ft)=>{
      const ankle=[hip[0],ft.ankleY,ft.z];
      const knee=vecAdd(hip,vecScale(vecSub(ankle,hip),thighLen/(thighLen+shinLen)));
      return {hip,knee,ankle,soleY:0,reachError:0,mode:'floor_toe',pitch:ft.pitch,kneeContactY:null};
    };
    legL=lockToe(hipL,footTargetL);legR=lockToe(hipR,footTargetR);
  }else if(sample.clipId==='band-knee-extend'||sample.clipId==='band-march'){
    // 就座后先求两脚着地时的膝、踝，再绕膝伸腿或绕髋抬大腿。
    // 两种操作的支撑脚完全不变，不能根据离地高度反求静止侧膝盖。
    const extension=sample.clipId==='band-knee-extend';
    const move=(hip,ft,f)=>{
      const ik=solve2Bone3D(hip,[ft.x,soleH,ft.z],thighLen,shinLen,kneePole);
      const v=clamp(f.y/(extension?.17:.1));
      const swing=(point,center,rads)=>vecAdd(center,quatRotateVec([Math.sin(rads/2),0,0,Math.cos(rads/2)],vecSub(point,center)));
      const angle=(extension?.93:.255)*v;
      const knee=extension?ik.mid:swing(ik.mid,hip,angle);
      const ankle=extension?swing(ik.end,knee,angle):vecAdd(ik.end,vecSub(knee,ik.mid));
      // 先让鞋离地再翘起鞋尖，避免鞋跟支点穿地。
      const pitch=extension?.62*v*v:0;
      const soleY=ankle[1]+lowestFootCornerLocalY(pitch)*hScale;
      // 脚踝略在膝后时，直接绕膝旋转会让鞋跟先压进地面。起脚时只把
      // 踝点抬到最低净空，再由两段肢长反求膝位，落脚按原路径返回。
      const clearance=.001*hScale*(1-Math.exp(-32*v));
      if(extension&&soleY<clearance&&v>0){
        const aligned=solve2Bone3D(hip,[ankle[0],ankle[1]+clearance-soleY,ankle[2]],thighLen,shinLen,kneePole);
        return {hip,knee:aligned.mid,ankle:aligned.end,soleY:aligned.end[1]+lowestFootCornerLocalY(pitch)*hScale,
          reachError:aligned.reachError,mode:ft.mode,pitch,kneeContactY:null};
      }
      return {hip,knee,ankle,soleY,reachError:ik.reachError,mode:ft.mode,pitch,kneeContactY:null};
    };
    legL=move(hipL,footTargetL,rig.footL);legR=move(hipR,footTargetR,rig.footR);
  }else if (posture === 'floor_knees') {
    // Knee-supported modified pushup: knee sphere bottom sits strictly at y = 0.000m,
    // and pitched shoe toe tips rest strictly at y = 0.000m (zero mesh below floor mat!).
    const kneeY = kneeRadius;
    const kneeZ = pelvisZ + Math.sqrt(Math.max(0.01, thighLen * thighLen - (pelvisY - kneeY) * (pelvisY - kneeY)));
    const toePitch = -1.12;
    const ankleGroundedY = Math.max(kneeY + 0.02 * hScale, -lowestFootCornerLocalY(toePitch) * hScale);
    const dyShin = ankleGroundedY - kneeY;
    const dzShin = Math.sqrt(Math.max(0.01, shinLen * shinLen - dyShin * dyShin));
    const kL = [-hipHalf * 1.05, kneeY, kneeZ];
    const kR = [hipHalf * 1.05, kneeY, kneeZ];
    const aL = [-hipHalf * 1.05, ankleGroundedY, kneeZ + dzShin];
    const aR = [hipHalf * 1.05, ankleGroundedY, kneeZ + dzShin];
    legL = { hip: hipL, knee: kL, ankle: aL, soleY: 0, reachError: 0, mode: 'floor_toe', pitch: toePitch, kneeContactY: 0 };
    legR = { hip: hipR, knee: kR, ankle: aR, soleY: 0, reachError: 0, mode: 'floor_toe', pitch: toePitch, kneeContactY: 0 };
  } else {
    const spread=sample.clipId==='band-seated'?.06+.32*rig.bandTension:
      sample.clipId?.startsWith('baduanjin')?clamp((rig.footR.x-rig.footL.x-.196)*1.28):0;
    const ikL = solve2Bone3D(hipL, [footTargetL.x, footTargetL.ankleY, footTargetL.z], thighLen, shinLen, spread?[-spread,.15,-1]:kneePole);
    const ikR = solve2Bone3D(hipR, [footTargetR.x, footTargetR.ankleY, footTargetR.z], thighLen, shinLen, spread?[spread,.15,-1]:kneePole);
    // Floor mat physically prevents knee sphere (radius = kneeRadius) from penetrating below y = 0 during floor transitions!
    if (ikL.mid[1] < kneeRadius) ikL.mid[1] = kneeRadius;
    if (ikR.mid[1] < kneeRadius) ikR.mid[1] = kneeRadius;
    const actualSoleLY = ikL.end[1] - footTargetL.minCornerH;
    const actualSoleRY = ikR.end[1] - footTargetR.minCornerH;
    legL = { hip: hipL, knee: ikL.mid, ankle: ikL.end, soleY: actualSoleLY, reachError: ikL.reachError, mode: footTargetL.mode, pitch: footTargetL.pitch, kneeContactY: null };
    legR = { hip: hipR, knee: ikR.mid, ankle: ikR.end, soleY: actualSoleRY, reachError: ikR.reachError, mode: footTargetR.mode, pitch: footTargetR.pitch, kneeContactY: null };
  }

  // 4. Solve bilateral arms (either FK SLERP quaternions OR analytical 2-bone IK for wall/floor contact!)
  const id=sample.clipId,time=sample.tSec;
  const phase=id==='stand-shoulder-rolls'?clamp((time<20?time-8:time-20)/6):0;
  const circle=(1-Math.cos(phase*Math.PI*2))*.5;
  const load=/^(band-|stand-scapula)/.test(id)?rig.bandTension:0;
  const gripRise=id==='band-front-raise'||id==='band-lateral-raise';
  // 脚底固定的弯举保持上臂靠身。坐姿舒背先引导肩带，再完成前臂的回程。
  const tensionPull=id==='band-curl'?.06*load:id==='band-seated-open'?.14*load:gripRise?0:.28*load;
  const retraction=clamp((rig.scapula||0)+tensionPull+.5*circle,-1,1);
  const shoulderAt=side=>{
    const contraction=.012*retraction*hScale;
    let rise=(-.008*retraction+.023*circle+(gripRise?.022*load:0))*hScale;
    let trace=(.033*retraction-.029*Math.sin(phase*Math.PI*2)*circle)*hScale;
    let span=shHalf-contraction;
    if(flow){
      // 肩胛骨跟着高举、前推和开弓移动，避免所有抬臂都围绕一个固定球心。
      const [x,y,z]=side===-1?rig.gestureL:rig.gestureR;
      const high=ease((y+.035)/.44),out=ease((side*x-.29)/.45);
      const reach=ease((-z-.23)/.32)*(1-(rig.thigh||0));
      rise+=hScale*(.026*high-.006*reach-.006);
      trace-=hScale*(.025*reach+.007*high);
      span+=hScale*(.012*out-.013*high-.007*reach);
    }
    return vecAdd(chestPos,quatRotateVec(chestWorldQ,[side*span,rise,trace]));
  };
  const shoulderL=shoulderAt(-1),shoulderR=shoulderAt(1);

  let armL, armR;
  let wallContactErrorL = 0, wallContactErrorR = 0;
  let floorHandErrorL = 0, floorHandErrorR = 0;

  // 以腿轴建立局部掌面，掌根连同指节贴随裤面。弯腿或外展不再使手掌悬空。
  const thighRest=(leg,at)=>{
    const axis=vecSub(leg.knee,leg.hip);
    const yaw=-Math.atan2(axis[0],-axis[2]);
    const pitch=Math.PI/2+Math.asin(clamp(axis[1]/thighLen,-1,1));
    const angle=(pitch-(at>.3?.077:.08))/2;
    const handQ=quatMul([0,Math.sin(yaw/2),0,Math.cos(yaw/2)],
      [Math.sin(angle),0,0,Math.cos(angle)]);
    const height=kneeRadius*legProfile(at+.075)+.02175*hScale;
    const wrist=vecAdd(vecAdd(leg.hip,vecScale(axis,at)),quatRotateVec(handQ,[0,0,-height]));
    return {wrist,handQ};
  };
  if (posture === 'wall') {
    // 两掌沿连续弧线靠墙、离墙，肘部由同一骨链解算，避免在半程突然换姿势。
    let join = hipBack?1:supported?clamp(Math.min(sample.tSec/5,(sample.durationSec-2-sample.tSec)/4)):
      clamp(Math.min(sample.tSec / 8, (46 - sample.tSec) / 4));
    join = join*join*(3-2*join);
    const spread = rig.handWallSpread * hScale * bWidth;
    const wallY = clamp(rig.handWallY * hScale, 0.95 * hScale, 1.50 * hScale);
    // Wrist sits palmPad in front of COACH_WALL_PLANE_Z so flat palm pad touches z = COACH_WALL_PLANE_Z!
    const wristAt=(s,shoulder)=>[mix(shoulder[0]+s*.05,spread*s,join),
      mix(shoulder[1]-.55*hScale,wallY,join),
      mix(shoulder[2]-.06*hScale,COACH_WALL_PLANE_Z+palmPad,join)-.046*hScale*Math.sin(join*Math.PI)];
    const tgtWristL = wristAt(-1,shoulderL);
    const tgtWristR = wristAt(1,shoulderR);
    const ikAL = solve2Bone3D(shoulderL, tgtWristL, upperArm, forearm, [-0.55, -0.75, 0.35]);
    const ikAR = solve2Bone3D(shoulderR, tgtWristR, upperArm, forearm, [0.55, -0.75, 0.35]);
    const palmL = [ikAL.end[0], ikAL.end[1], ikAL.end[2] - palmPad];
    const palmR = [ikAR.end[0], ikAR.end[1], ikAR.end[2] - palmPad];
    wallContactErrorL = Math.abs(palmL[2] - COACH_WALL_PLANE_Z);
    wallContactErrorR = Math.abs(palmR[2] - COACH_WALL_PLANE_Z);
    armL = { shoulder: shoulderL, elbow: ikAL.mid, wrist: ikAL.end, palm: palmL, ikMode: 'wall', targetPalm: [-spread, wallY, COACH_WALL_PLANE_Z], reachError: ikAL.reachError };
    armR = { shoulder: shoulderR, elbow: ikAR.mid, wrist: ikAR.end, palm: palmR, ikMode: 'wall', targetPalm: [spread, wallY, COACH_WALL_PLANE_Z], reachError: ikAR.reachError };
    if(join<1){
      for(const arm of [armL,armR]){
        arm.ikMode='approach';
        const a=join*Math.PI*.5;
        arm.handQ=[Math.sin(a),0,0,Math.cos(a)];
        arm.join=join;
      }
    }
  } else if (rig.handIKMode === 'floor') {
    const spread = rig.handFloorSpread * hScale * bWidth;
    const handZ = rig.handFloorZ * hScale;
    const floorWristY = Math.max(palmPad, 0.042 * hScale); // keeps forearm & palm mesh strictly >= y=0.000m
    const tgtWristL = [-spread, floorWristY, handZ];
    const tgtWristR = [spread, floorWristY, handZ];
    const ikAL = solve2Bone3D(shoulderL, tgtWristL, upperArm, forearm, [-0.45, 0.35, 0.80]);
    const ikAR = solve2Bone3D(shoulderR, tgtWristR, upperArm, forearm, [0.45, 0.35, 0.80]);
    const palmL = [ikAL.end[0], ikAL.end[1] - floorWristY, ikAL.end[2]];
    const palmR = [ikAR.end[0], ikAR.end[1] - floorWristY, ikAR.end[2]];
    floorHandErrorL = Math.abs(palmL[1]);
    floorHandErrorR = Math.abs(palmR[1]);
    armL = { shoulder: shoulderL, elbow: ikAL.mid, wrist: ikAL.end, palm: palmL, ikMode: 'floor', targetPalm: [-spread, 0, handZ], reachError: ikAL.reachError };
    armR = { shoulder: shoulderR, elbow: ikAR.mid, wrist: ikAR.end, palm: palmR, ikMode: 'floor', targetPalm: [spread, 0, handZ], reachError: ikAR.reachError };
  } else if (rig.handIKMode==='calm') {
    // 从肩带空间求肘部下垂的圆弧。腕部单独取向，前臂在弯曲时不会穿过胸口。
    const resolveGesture=(side,shoulder,local,wristQ)=>{
      let target=vecAdd(chestPos,quatRotateVec(chestWorldQ,vecScale(local,hScale)));
      let pole=quatRotateVec(chestWorldQ,[side*.42,-1,.11]);
      let handQ=quatMul(chestWorldQ,wristQ);
      if(sample.clipId?.startsWith('baduanjin')){
        const leg=side===-1?legL:legR;
        const bow=rig.bow,above=ease((local[1]+.065)/.43);
        pole=quatRotateVec(chestWorldQ,[side*(.52+above*.61+bow*.83),-.94+bow*.98,.72-.52*above]);
        // 第五式的手随大腿移动，第六式用膝外侧作目标，避免缩放后穿过膝盖。
        if(rig.thigh>0){
          const anchor=thighRest(leg,.396);
          target=target.map((v,k)=>mix(v,anchor.wrist[k],rig.thigh));
          handQ=slerpQuat(handQ,anchor.handQ,rig.thigh);
        }
        if(rig.reach>0){
          const anchor=vecAdd(leg.knee,[side*.105*hScale,.106*hScale,-.026*hScale]);
          target=target.map((v,k)=>mix(v,anchor[k],rig.reach));
          const a=.68*side;
          handQ=slerpQuat(handQ,[0,Math.sin(a),0,Math.cos(a)],rig.reach);
        }
      }
      if(flow){
        const delta=vecSub(target,shoulder),length=vecLen(delta);
        const desired=easeLimit(length,upperArm+forearm-.008*hScale,.033*hScale);
        if(desired<length)target=vecAdd(shoulder,vecScale(delta,desired/length));
      }
      const ik=solve2Bone3D(shoulder,target,upperArm,forearm,pole);
      const palm=vecAdd(ik.end,quatRotateVec(handQ,[0,-.055*hScale,-.01*hScale]));
      return {shoulder,elbow:ik.mid,wrist:ik.end,palm,handQ,ikMode:'gesture',press:rig.thigh,reachError:ik.reachError};
    };
    armL=resolveGesture(-1,shoulderL,rig.gestureL,rig.wristLQuat);
    armR=resolveGesture(1,shoulderR,rig.gestureR,rig.wristRQuat);
  } else if(['stand-palm-press','band-chest-press','band-triceps','ring-gentle-squeeze-proto'].includes(sample.clipId)){
    // 动作和器械共用胳膊末端的掌心锚点。每段先卸力再转移握点。
    const load=rig.pressLoad||0,pin=rig.pinShift||0;
    const lerpPoint=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t));
    const solve=(side,shoulder)=>{
      let wrist,handQ,elbow,pole=[side*.61,-.96,.16],grip=true,reachError=0;
      const scaled=v=>vecScale(v,hScale);
      if(sample.clipId==='stand-palm-press'){
        wrist=vecAdd(chestPos,scaled([side*(.0193+.081*(1-load)),-.113+.010*load,-.268-.035*load]));
        // 掌心局部 +Z 指向对侧，两掌平行，接触时手腕保持中立。
        const a=-side*Math.PI/4;
        handQ=[Math.sin(a),0,Math.cos(a),0];grip=false;
      }else if(sample.clipId==='band-chest-press'){
        wrist=vecAdd(chestPos,scaled([side*(.223-.045*load)*bWidth,-.134+.031*load,-.204-.306*load]));
        pole=[side*.76,-1,.48];
        const a=(1.35+.16*load)/2;
        handQ=quatMul([Math.sin(a),0,0,Math.cos(a)],[0,-side*.58,0,.814616474]);
      }else if(sample.clipId==='band-triceps'){
        const work=clamp(-side*pin),lock=clamp(side*pin);
        const base=vecAdd(pelvisPos,scaled([side*.158*bWidth,.138,-.236]));
        const leg=side>0?legL:legR;
        const across=vecAdd(leg.hip,vecScale(vecSub(leg.knee,leg.hip),.42));
        across[1]+=kneeRadius+.044*hScale;
        across[0]+=side*.024*hScale;
        const foreAngle=1.29-1.55*load,axis=vecNorm([side*.34,-.92,.28]);
        const workingElbow=vecAdd(shoulder,vecScale(axis,upperArm));
        const extended=vecAdd(workingElbow,vecScale([0,-Math.cos(foreAngle),-Math.sin(foreAngle)],forearm));
        wrist=lerpPoint(lerpPoint(base,across,lock),extended,work);
        if(work>.999999)elbow=workingElbow;
        // 极向取自固定上臂，与伸展段的终点解连续。
        pole=lerpPoint([side*.69,-.43,.42],axis,work);
        const a=mix(1.39,foreAngle,work)/2;
        handQ=quatMul([Math.sin(a),0,0,Math.cos(a)],[0,side*.19*work,0,Math.sqrt(1-(.19*work)**2)]);
      }else{
        // 19–26 秒双手靠近，在 22.5 秒交接握力圈。不能仅靠重新挂接手骨来换边。
        const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
        const t=sample.tSec,toCentre=smooth((t-19)/2.78),apart=smooth((t-23.22)/2.78);
        const joined=toCentre-apart,handA=sample.side.mirrored?1:-1;
        const holding=side===handA?1-apart:toCentre;
        const rest=[side*.158,.14,-.218],up=[side*.214,.259,-.335];
        const shift=lerpPoint(lerpPoint(rest,up,holding),[side*.046,.274,-.333],joined);
        wrist=vecAdd(pelvisPos,scaled(shift));pole=[side*.85,-.83,.37];
        const a=(1.66+.26*holding-.16*joined)/2;
        const supinate=1.43*holding;
        handQ=quatMul([Math.sin(a),0,0,Math.cos(a)],[0,-side*Math.sin(supinate),0,Math.cos(supinate)]);
        grip=false;
      }
      if(!elbow){
        const ik=solve2Bone3D(shoulder,wrist,upperArm,forearm,pole);
        elbow=ik.mid;wrist=ik.end;reachError=ik.reachError;
      }
      const palm=vecAdd(wrist,quatRotateVec(handQ,scaled(grip?[0,-.063,.026]:[0,-.054,.017])));
      const ring=sample.clipId==='ring-gentle-squeeze-proto';
      const holding=ring?clamp((side===(sample.side.mirrored?1:-1)?24.9-sample.tSec:sample.tSec-20.1)/1.27):0;
      return {shoulder,elbow,wrist,palm,handQ,grip,ikMode:'held',reachError,
        ringWeight:holding*holding*(3-2*holding),squeeze:ring?clamp(rig.ringSqueeze):0,
        press:sample.clipId==='stand-palm-press'?load:0};
    };
    armL=solve(-1,shoulderL);armR=solve(1,shoulderR);
  } else if(sample.clipId==='band-seated'||rig.handIKMode==='thigh') {
    // 掌根随大腿近端走，指尖停在环带之前。肘部向后微张，避开身体两侧。
    const restOnThigh=(side,shoulder,leg)=>{
      const {wrist,handQ}=thighRest(leg,.218);
      const ik=solve2Bone3D(shoulder,wrist,upperArm,forearm,[side*.58,-.4,.77]);
      const palm=vecAdd(ik.end,quatRotateVec(handQ,[0,-.05*hScale,.015*hScale]));
      return {shoulder,elbow:ik.mid,wrist:ik.end,palm,handQ,ikMode:'thigh',reachError:ik.reachError};
    };
    armL=restOnThigh(-1,shoulderL,legL);
    armR=restOnThigh(1,shoulderR,legR);
  } else {
    // FK via SLERP quaternions
    const armLQ = quatMul(chestWorldQ, rig.armLQuat);
    const armRQ = quatMul(chestWorldQ, rig.armRQuat);
    const elbowL = vecAdd(shoulderL, quatRotateVec(armLQ, [0, -upperArm, 0]));
    const elbowR = vecAdd(shoulderR, quatRotateVec(armRQ, [0, -upperArm, 0]));
    const foreLQ = quatMul(armLQ, rig.elbowLQuat);
    const foreRQ = quatMul(armRQ, rig.elbowRQuat);
    const wristL = vecAdd(elbowL, quatRotateVec(foreLQ, [0, -forearm, 0]));
    const wristR = vecAdd(elbowR, quatRotateVec(foreRQ, [0, -forearm, 0]));
    const handLQ = quatMul(foreLQ, rig.wristLQuat);
    const handRQ = quatMul(foreRQ, rig.wristRQuat);
    // 手指屈向局部 +Z。将弹力带穿过掌心和卷起的手指之间，外旋时手腕与前臂保持同向。
    const grip=sample.clipId==='band-open'||sample.clipId==='band-rotation'||sample.clipId==='band-seated-open'||stepBandIds.has(sample.clipId);
    const anchor=vecScale(grip?[0,-.063,.026]:[0,-.055,-.01],hScale);
    const palmL = vecAdd(wristL, quatRotateVec(handLQ,anchor));
    const palmR = vecAdd(wristR, quatRotateVec(handRQ,anchor));
    armL = { shoulder: shoulderL, elbow: elbowL, wrist: wristL, palm: palmL, armQ: armLQ, foreQ: foreLQ, handQ: handLQ, ikMode: 'none', reachError: 0 };
    armR = { shoulder: shoulderR, elbow: elbowR, wrist: wristR, palm: palmR, armQ: armRQ, foreQ: foreRQ, handQ: handRQ, ikMode: 'none', reachError: 0 };
    if(grip)armL.grip=armR.grip=true;
  }

  // 5. Compute per-frame contact metrics (V34 telemetry)
  const floorPenL = legL.soleY < 0 ? -legL.soleY : 0;
  const floorPenR = legR.soleY < 0 ? -legR.soleY : 0;
  const handFloorPenL = armL.ikMode === 'floor' && armL.palm[1] < 0 ? -armL.palm[1] : 0;
  const handFloorPenR = armR.ikMode === 'floor' && armR.palm[1] < 0 ? -armR.palm[1] : 0;
  const floorPenetrationM = Math.max(floorPenL, floorPenR, handFloorPenL, handFloorPenR);

  const footGroundGapL = support.leftFoot === 'floor' ? Math.abs(legL.soleY) : 0;
  const footGroundGapR = support.rightFoot === 'floor' ? Math.abs(legR.soleY) : 0;
  const footTargetDriftL = support.leftFoot === 'floor'
    ? Math.hypot(legL.ankle[0] - footTargetL.x, legL.ankle[2] - footTargetL.z, legL.ankle[1] - footTargetL.ankleY)
    : 0;
  const footTargetDriftR = support.rightFoot === 'floor'
    ? Math.hypot(legR.ankle[0] - footTargetR.x, legR.ankle[2] - footTargetR.z, legR.ankle[1] - footTargetR.ankleY)
    : 0;
  const footDriftM = Math.max(footGroundGapL, footGroundGapR, footTargetDriftL, footTargetDriftR);

  const wallPenetrationM = armL.ikMode === 'wall'
    ? Math.max(0, COACH_WALL_PLANE_Z - armL.palm[2], COACH_WALL_PLANE_Z - armR.palm[2])
    : 0;
  const wallDriftM = armL.ikMode === 'wall'
    ? Math.max(
        vecLen(vecSub(armL.palm, armL.targetPalm)),
        vecLen(vecSub(armR.palm, armR.targetPalm)),
        wallContactErrorL,
        wallContactErrorR
      )
    : 0;

  const seatGapM = support.pelvis === 'chair_seat'
    ? Math.abs((pelvisY - pelvisBot) - COACH_CHAIR_SEAT_Y)
    : 0;

  // 弹力带中心线由同一组抓握点和足底锚点生成，供渲染、预览和接触检测共用。
  let bandFaceClearanceM = Infinity,footBand=null,trainingBand=null;
  const spring=clamp(rig.bandTension||0),offload=(1-spring)**2;
  if(stepBandIds.has(id)){
    // 中足底部横段不随手臂滑动。带子在鞋外缘分两段弧线平缓上折。
    const edge=(leg,side)=>[leg.ankle[0]+side*.059*hScale,.001*hScale,leg.ankle[2]-.044*hScale];
    footBand=[armL.palm,edge(legL,-1),edge(legR,1),armR.palm];
  }
  if((support.leftHand==='band'&&support.rightHand==='band')||footBand){
    const along=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t));
    // 在拇指或小指一侧确定带子的出口。长段从出口开始受力，避免在拳外折出直角。
    const exit=(arm,sign)=>{
      // 推胸的带子由掌根向后牵引，绷紧时保持手背至腋下的直线。
      if(id==='band-chest-press')return arm.palm;
      const direction=footBand&&id!=='band-lateral-raise'?sign:-sign;
      const span=id==='band-triceps'?.053:.044;
      return vecAdd(arm.palm,quatRotateVec(arm.handQ,[direction*span*hScale,0,0]));
    };
    const l=exit(armL,-1),r=exit(armR,1);
    const pointAt=i=>{
      if(footBand){
        if(i>=16&&i<=20)return along(footBand[1],footBand[2],(i-16)/4);
        const sign=i<16?-1:1,k=i<16?16-i:i-20;
        const a=footBand[sign<0?1:2],b=sign<0?l:r;
        // 脚侧加密采样，沿鞋底转过弧角。松弛段弯曲，伸展后逐渐拉直。
        const u=k/16,t=u*(.168+.832*u),p=along(a,b,t);
        const taper=ease((u-.042)/.24)*(1-t),arc=Math.sin(Math.PI*t);
        const lift=ease((u-.127)/.214);
        p[0]=mix(a[0],p[0],lift)+sign*((.005+.011*offload)*taper+.016*offload*arc)*hScale;
        const sway=id==='band-curl'?.005*offload*Math.sin(3.4*time-2*t):0;
        p[2]=mix(a[2],p[2],lift)-(.018*offload+sway)*arc*hScale;
        return p;
      }
      if(id==='band-chest-press'){
        // 手端由腋下绕向背部，其余带面贴合上衣后侧截面，不让弹力带穿胸。
        const n=Math.max(9,Math.min(27,i)),theta=(n-18)*Math.PI/18;
        const p=vecAdd(chestPos,quatRotateVec(chestWorldQ,[Math.sin(theta)*.183*bWidth*hScale,
          -.14*hScale,(Math.cos(theta)*.144+.013)*hScale]));
        if(n===i)return p;
        const t=(i<9?i:36-i)/9,a=along(i<9?l:r,p,t);
        const curve=Math.sin(t*Math.PI)*hScale;
        a[1]-=(.003+.063*offload)*curve;
        a[0]+=(i<9?-1:1)*(.004+.031*offload)*curve;
        return a;
      }
      const t=i/36,p=along(l,r,t),arc=4*t*(1-t);
      if(id==='band-triceps'){
        // 固定侧跨过膝上，伸展侧绕过大腿外缘，以免从上方掠入腿部。
        const side=-rig.pinShift,v=clamp(Math.abs(side));
        p[0]+=side*.099*arc*arc*hScale;
        p[1]+=hScale*(.025*v-.045*(1-v))*arc;
        p[2]-=.038*arc*hScale;
      }else{
        // 带中段受张力上提，回程有轻微阻尼摆动。取绝对时间，暂停时不累积。
        const sag=.007+.138*offload;
        p[1]-=arc*(sag+.004*offload*Math.sin(5*time-2*t))*hScale;
        p[2]-=arc*(.006+.015*offload+.005*offload*Math.sin(4*time+3*t))*hScale;
      }
      return p;
    };
    trainingBand=Array.from({length:37},(_,i)=>{
      if(id==='band-chest-press')return pointAt(i);
      const edge=Math.min(i,36-i),left=i<18,b=left?l:r;
      const palm=left?armL.palm:armR.palm;
      if(edge===0)return palm;
      if(edge===1)return along(palm,b,.78);
      const source=Math.max(0,edge-2*ease((9-edge)/6));
      if(edge===2)return along(along(palm,b,.96),pointAt(left?.34:35.66),.32);
      return pointAt(left?source:36-source);
    });
    for(let j=1;j<trainingBand.length;j++){
      const p=trainingBand[j-1],delta=vecSub(trainingBand[j],p);
      const t=clamp(vecDot(vecSub(facePos,p),delta)/Math.max(1e-9,vecDot(delta,delta)));
      bandFaceClearanceM=Math.min(bandFaceClearanceM,vecLen(vecSub(facePos,vecAdd(p,vecScale(delta,t)))));
    }
  }

  return {
    scale: { hScale, bWidth },
    pelvisPos,
    pelvisQ,
    spinePos,
    spineWorldQ,
    chestPos,
    chestWorldQ,
    headPos,
    headWorldQ,
    facePos,
    legL,
    legR,
    armL,
    armR,
    fingerCurlL: rig.fingerCurlL,
    fingerCurlR: rig.fingerCurlR,
    thumbOpposeL: rig.thumbOpposeL,
    thumbOpposeR: rig.thumbOpposeR,
    bandTension: rig.bandTension,footBand,trainingBand,
    ringSqueeze: rig.ringSqueeze,
    ringRigSide: rig.ringRigSide,
    metrics: {
      clipId: sample.clipId,
      tSec: sample.tSec,
      hScale,
      bWidth,
      footDriftM,
      floorPenetrationM,
      wallPenetrationM,
      wallDriftM,
      floorHandErrorM: Math.max(floorHandErrorL, floorHandErrorR),
      seatGapM,
      bandFaceClearanceM,
      activeExceptions: support.exceptions || [],
      withinBounds:
        footDriftM <= COACH_CONTACT_THRESHOLDS.footDriftMaxM &&
        floorPenetrationM <= COACH_CONTACT_THRESHOLDS.floorPenetrationMaxM &&
        wallPenetrationM <= COACH_CONTACT_THRESHOLDS.wallPenetrationMaxM &&
        wallDriftM <= COACH_CONTACT_THRESHOLDS.wallDriftMaxM &&
        seatGapM <= COACH_CONTACT_THRESHOLDS.seatGapMaxM &&
        bandFaceClearanceM >= COACH_CONTACT_THRESHOLDS.bandFaceClearanceMinM
    }
  };
}

/**
 * Sweep an entire clip at fixed dt across specified scales & return peak telemetry (used by unit tests & QA V34).
 */
export function auditClipContacts(clip, opts = {}) {
  const scales = opts.scales || [
    { h: 90, b: 0 },
    { h: 100, b: 1 },
    { h: 112, b: 2 }
  ];
  const dt = opts.dt || (1 / 30);
  const mirroredValues = opts.mirroredValues || [true, false];

  let peakFootDriftM = 0;
  let peakFloorPenetrationM = 0;
  let peakWallPenetrationM = 0;
  let peakWallDriftM = 0;
  let peakSeatGapM = 0;
  let minBandFaceClearanceM = Infinity;
  let totalFrames = 0;
  let violations = 0;
  let peakAnchorDriftM = 0;

  for (const st of scales) {
    for (const mirrored of mirroredValues) {
      let anchors;
      for (let t = 0; t <= clip.durationSec + 1e-6; t += dt) {
        const sample = sampleClipAt(clip, Math.min(t, clip.durationSec), { mirrored });
        const kin = evaluateCoachKinematics(sample, st);
        const m = kin.metrics;
        totalFrames++;
        if (m.footDriftM > peakFootDriftM) peakFootDriftM = m.footDriftM;
        if (m.floorPenetrationM > peakFloorPenetrationM) peakFloorPenetrationM = m.floorPenetrationM;
        if (m.wallPenetrationM > peakWallPenetrationM) peakWallPenetrationM = m.wallPenetrationM;
        if (m.wallDriftM > peakWallDriftM) peakWallDriftM = m.wallDriftM;
        if (m.seatGapM > peakSeatGapM) peakSeatGapM = m.seatGapM;
        if (m.bandFaceClearanceM < minBandFaceClearanceM) minBandFaceClearanceM = m.bandFaceClearanceM;
        // 地面示范的脚尖和膝盖在固定支撑点上旋转。相对同身材同方向的第一帧核验整段漂移。
        let drift=0;
        if(clip.cameraPreset==='side_floor'){
          const points=[kin.legL.ankle,kin.legR.ankle,kin.armL.palm,kin.armR.palm];
          if(clip.posture==='floor_knees')points.push(kin.legL.knee,kin.legR.knee);
          if(!anchors)anchors=points;
          drift=Math.max(...points.map((pt,i)=>vecLen(vecSub(pt,anchors[i]))),
            Math.abs(kin.legL.soleY),Math.abs(kin.legR.soleY),m.floorHandErrorM);
          peakAnchorDriftM=Math.max(peakAnchorDriftM,drift);
        }
        if (!m.withinBounds || !(drift<=COACH_CONTACT_THRESHOLDS.footDriftMaxM)) violations++;
      }
    }
  }

  return {
    clipId: clip.clipId,
    totalFrames,
    violations,
    pass: violations === 0,
    peakAnchorDriftM,
    peakFootDriftM,
    peakFloorPenetrationM,
    peakWallPenetrationM,
    peakWallDriftM,
    peakSeatGapM,
    minBandFaceClearanceM
  };
}

// ============================================================================
// 2. Three.js Articulated Coach Rig Mesh Builder (Short Sleeves, Fitted Trousers,
//    High-Contrast Shoe Soles, Articulated Wrist/Palm/Thumb/Fingers, Band & Ring)
// ============================================================================

const _vA = new T.Vector3();
const _vB = new T.Vector3();
const _vDir = new T.Vector3();
const _vMid = new T.Vector3();
const _upY = new T.Vector3(0, 1, 0);
const _qTmp = new T.Quaternion();
const _qThumb = new T.Quaternion();

function makeMat(hex, shininess = 18) {
  return new T.MeshPhongMaterial({
    color: new T.Color(hex),
    specular: new T.Color('#221c16'),
    shininess
  });
}

function orientLimbSegment(mesh, pA, pB, radiusScaleX = 1, radiusScaleZ = 1) {
  _vA.set(pA[0], pA[1], pA[2]);
  _vB.set(pB[0], pB[1], pB[2]);
  _vDir.subVectors(_vB, _vA);
  const len = Math.max(0.001, _vDir.length());
  _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
  mesh.position.copy(_vMid);
  _vDir.divideScalar(len);
  mesh.quaternion.setFromUnitVectors(_upY, _vDir);
  mesh.scale.set(radiusScaleX, len, radiusScaleZ);
}

// 指节长度固定。每节两端以圆角相接，转动时不露出断口。
function digit(parent,length,radius){
  const pivot=new T.Group(),r=Math.min(radius,.45*length);
  const mesh=new T.Mesh(new T.CapsuleGeometry(r,length-r*.78,4,10),parent.skin);
  mesh.scale.x=radius/r;
  mesh.position.y=-length*.5;
  pivot.add(mesh);pivot.skin=parent.skin;pivot.segment=length;
  parent.add(pivot);return pivot;
}
function buildArticulatedHand(sideSign,skinMat,accentMat) {
  const wrist = new T.Group();
  wrist.name = sideSign < 0 ? 'coach_wrist_L' : 'coach_wrist_R';
  wrist.skin=skinMat;
  const cuff=handSurface(wrist,skinMat,accentMat);
  const thumbRoot=digit(wrist,.034,.0115);
  thumbRoot.position.set(-sideSign*.026,-.023,.001);
  const thumbTipPivot=digit(thumbRoot,.026,.009);
  thumbTipPivot.position.y=-.034;

  const finger=(x,y,r,l1,l2,l3)=>{
    const proxPivot=digit(wrist,l1,r),distPivot=digit(proxPivot,l2,.95*r);
    const tipPivot=digit(distPivot,l3,.868*r);
    proxPivot.position.set(x*sideSign,-y,.0025);
    distPivot.position.y=-l1;
    tipPivot.position.y=-l2;
    return {proxPivot,distPivot,tipPivot,r};
  };
  const indexFinger=finger(-.023,.076,.00835,.029,.019,.015);
  const middleFinger=finger(-.006,.078,.0085,.032,.021,.016);
  const ringPinky=finger(.011,.076,.00785,.030,.019,.015);
  const pinky=finger(.026,.071,.00685,.025,.016,.013);
  return {wrist,cuff,thumbRoot,thumbTipPivot,indexFinger,middleFinger,ringPinky,pinky,sideSign,
    digits:[indexFinger,middleFinger,ringPinky,pinky]};
}

// 与网格共享握力圈截面。在四指所在切片上依次取指根、中节、远节对圆弧的切线。
// 每一帧仅依赖当前挤压量和手心坐标，暂停、换手和跳转不需要缓存上一帧。
const ringR=.036,ringTube=.0095;
function ringForm(sq){
  return {x:1+.116*sq,y:1-.345*sq,z:1+.075*sq,cy:-.059,cz:.0252+.0034*sq,tilt:.054-.033*sq};
}
function cradle(fg,sq){
  const {x,y,z}=fg.proxPivot.position,form=ringForm(sq);
  const arc=ringR*form.y*Math.sqrt(Math.max(0,1-(x/(ringR*form.x))**2));
  let dy=y-form.cy+arc*Math.cos(form.tilt),dz=form.cz-z-arc*Math.sin(form.tilt);
  const k=clamp(sq/.85),edge=Math.abs(x)/.026;
  const tube=ringTube*form.z-.00355*k*(1-edge)+.0009*edge**4;
  const reach=(bone,r,angle)=>{
    const opening=Math.asin(clamp((tube+r)/Math.hypot(dy,dz)));
    const limit=Math.atan2(dz,dy)-opening;
    const a=clamp(angle,0,Math.max(0,limit));
    dy-=Math.cos(a)*bone.segment;dz-=Math.sin(a)*bone.segment;return a;
  };
  const a=reach(fg.proxPivot,fg.r,.19+.91*k);
  const b=reach(fg.distPivot,.95*fg.r,a+.16+1.36*k);
  const c=reach(fg.tipPivot,.868*fg.r,b+.09+.94*k);
  return [a,b-a,c-b];
}

export class CoachRig {
  constructor(lookOrOpts = {}, style = null) {
    const isWrapped = lookOrOpts && typeof lookOrOpts === 'object' &&
      ('scale' in lookOrOpts || 'look' in lookOrOpts || 'style' in lookOrOpts);
    const look = isWrapped ? (lookOrOpts.look || {}) : (lookOrOpts || {});
    const resolvedStyle = style !== null && style !== undefined
      ? { ...style }
      : isWrapped
        ? { ...(lookOrOpts.style || {}), ...(Number.isFinite(lookOrOpts.scale) ? { scale: lookOrOpts.scale } : {}) }
        : { h: 100, b: 1 };
    this.look = {
      hair: safeIdx(look?.hair),
      skin: safeIdx(look?.skin),
      outfit: safeIdx(look?.outfit)
    };
    this.style = resolvedStyle;
    this.root = new T.Group();
    this.root.name = 'CoachRig';

    this._materials = [];
    this._peakMetrics = null;
    this._lastMetrics = null;
    this._blinkPhase = 0;

    this._buildMaterials();
    this._buildBody();
    this._buildProps();
  }

  _trackMat(mat) { this._materials.push(mat); return mat; }

  _buildMaterials() {
    this.skinMat = this._trackMat(makeMat(SKIN_HEX[this.look.skin], 14));
    this.hairMat = this._trackMat(makeMat(HAIR_BASE[this.look.hair], 26));
    this.hairHighlightMat = this._trackMat(makeMat(HAIR_GLOSS[this.look.hair], 32));
    this.topMat = this._trackMat(makeMat(OUTFIT_TOP[this.look.outfit], 12));
    this.trimMat = this._trackMat(makeMat(OUTFIT_TRIM[this.look.outfit], 18));
    this.pantsMat = this._trackMat(makeMat(OUTFIT_PANTS[this.look.outfit], 10));
    this.shoeMat = this._trackMat(makeMat(SHOE_UPPER, 16));
    this.soleMat = this._trackMat(makeMat(SHOE_SOLE, 8));
    this.eyeWhiteMat = this._trackMat(makeMat('#fff6e8', 8));
    this.eyeDarkMat = this._trackMat(makeMat('#221d24', 36));
    this.cheekMat = this._trackMat(makeMat('#d8897e', 6));
    this.bandMat = this._trackMat(makeMat('#5cb892', 20));
    this.ringMat = this._trackMat(makeMat('#e4964c', 28));
    this.focusAuraMat = this._trackMat(new T.MeshBasicMaterial({
      color: new T.Color('#f4c86a'),
      transparent: true,
      opacity: 0.34,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false
    }));
  }

  _buildBody() {
    makeOutfit(this);
    this.footL = sneaker(-1, this.shoeMat, this.soleMat, this.trimMat);
    this.footR = sneaker(1, this.shoeMat, this.soleMat, this.trimMat);
    this.root.add(this.footL, this.footR);
    // Articulated hands (wrist -> palm -> opposable thumb + 3 finger groups)
    this.handL = buildArticulatedHand(-1, this.skinMat, this.trimMat);
    this.handR = buildArticulatedHand(1, this.skinMat, this.trimMat);
    this.root.add(this.handL.wrist, this.handR.wrist);
    for(const node of [this.headNode,this.torsoNode,...this.gazes,this.footL,this.footR,
      this.handL.wrist,this.handR.wrist])batchCoachDetails(node);
    const auraGeo = new T.RingGeometry(0.068, 0.108, 24);
    this.focusAuras = [0, 1].map(() => {
      const m = new T.Mesh(auraGeo, this.focusAuraMat);
      m.visible = false;
      m.renderOrder = 6;
      this.root.add(m);
      return m;
    });
  }

  _buildProps() {
    // 带面使用固定顶点池。两条缝边与中间的反光细线能分辨带子的朝向。
    const strip=new T.BufferGeometry(),index=[],rgb=[];
    const trim=['#cd5526','#f98636','#ffb469','#ff9645','#fee1a3','#c84c1e',
                '#e56928','#ffb168','#ff9e44','#ffac5c','#f98e49','#f0642d'].map(c=>new T.Color(c));
    strip.setAttribute('position',new T.BufferAttribute(new Float32Array(37*12*3),3).setUsage(T.DynamicDrawUsage));
    for(let row=0;row<37;row++){
      const shade=row===2||row===34?.62:1;
      for(const c of trim)rgb.push(c.r*shade,c.g*shade,c.b*shade);
      if(row<36)for(let col=0;col<12;col++){
        const a=12*row+col,b=a+12,other=12*row+(col+1)%12;
        index.push(a,other,b,b,other,other+12);
      }
    }
    for(let i=0;i<5;i++)for(const a of [0,36*12]){
      const b=a+i,c=a+11-i;
      index.push(b,b+1,c,c,b+1,c-1);
    }
    strip.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    strip.setIndex(index);
    this.longBand=new T.Mesh(strip,this._trackMat(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    this.longBand.frustumCulled=false;this.longBand.visible=false;this.root.add(this.longBand);
    // 环带沿双腿上方的两个半圆和两段直线闭合。复用顶点，始终随大腿运动。
    const belt=new T.BufferGeometry(),idx=[],colors=[],uv=[];
    const weave=['#a03920','#fa923c','#ffab57','#ad4024'].map(c=>new T.Color(c));
    belt.setAttribute('position',new T.BufferAttribute(new Float32Array(26*4*3),3).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<26;i++){
      for(const c of weave)colors.push(c.r,c.g,c.b);
      uv.push(0,0,.109,0,.891,0,1,0);
      for(let j=0;j<3;j++){
        const a=i*4+j,b=(a+4)%104;idx.push(a,a+1,b,b,a+1,b+1);
      }
    }
    belt.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    belt.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    belt.setIndex(idx);
    // 织边使用小型一维纹理。随环带一起拉伸，无额外绘制或逐帧纹理上传。
    const braid=new Uint8Array(64*4);
    for(let i=0;i<64;i++){
      const edge=Math.min(i,63-i),v=edge<3?114:edge===6||edge===7?255:edge===10?132:204;
      braid.set([v,v,v,255],i*4);
    }
    const trimMap=new T.DataTexture(braid,64,1);
    trimMap.magFilter=trimMap.minFilter=T.LinearFilter;
    trimMap.needsUpdate=true;
    this.loopBand=new T.Mesh(belt,this._trackMat(new T.MeshLambertMaterial({map:trimMap,vertexColors:true,side:T.DoubleSide})));
    this.loopBand.frustumCulled=false;this.loopBand.visible=false;this.root.add(this.loopBand);


    // 2. Elastic Grip Ring (E_ring prototype: mounts in active palm socket & deforms with squeeze!)
    this.ringMesh = new T.Mesh(new T.TorusGeometry(ringR,ringTube,16,56),this.ringMat);
    this.ringMesh.position.set(0, 0.9, 0);
    this.ringMesh.scale.setScalar(0.001);
    this.ringMesh.castShadow = true;
    this.ringMesh.visible = false;
    this.root.add(this.ringMesh);
  }

  setLook(look, style = undefined) {
    if (look) {
      this.look.hair = safeIdx(look.hair);
      this.look.skin = safeIdx(look.skin);
      this.look.outfit = safeIdx(look.outfit);
      this.skinMat.color.set(SKIN_HEX[this.look.skin]);
      this.hairMat.color.set(HAIR_BASE[this.look.hair]);
      this.hairHighlightMat.color.set(HAIR_GLOSS[this.look.hair]);
      this.topMat.color.set(OUTFIT_TOP[this.look.outfit]);
      this.trimMat.color.set(OUTFIT_TRIM[this.look.outfit]);
      this.pantsMat.color.set(OUTFIT_PANTS[this.look.outfit]);
    }
    if (style !== undefined) {
      this.style = style ? { ...style } : { h: 100, b: 1 };
    }
  }

  resetContactMetrics() {
    this._peakMetrics = null;
    this._lastMetrics = null;
  }

  getContactMetrics() {
    const cur = this._lastMetrics ? { ...this._lastMetrics } : null;
    const pk = this._peakMetrics ? { ...this._peakMetrics } : null;
    const maxDriftM = cur ? Math.max(cur.footDriftM || 0, cur.wallDriftM || 0) : 0;
    const maxPenetrationM = cur ? Math.max(cur.floorPenetrationM || 0, cur.wallPenetrationM || 0) : 0;
    return {
      current: cur,
      peak: pk,
      maxDriftM,
      driftM: maxDriftM,
      maxPenetrationM,
      penetrationM: maxPenetrationM,
      peakDriftM: pk ? Math.max(pk.footDriftMaxM || 0, pk.wallDriftMaxM || 0) : 0,
      peakPenetrationM: pk ? Math.max(pk.floorPenetrationMaxM || 0, pk.wallPenetrationMaxM || 0) : 0,
      thresholds: COACH_CONTACT_THRESHOLDS
    };
  }

  applyClipPose(clip, tSec, mirrored = true, opts = {}) {
    const sample = sampleClipAt(clip, tSec, { mirrored });
    return this.applySample(sample, opts);
  }

  _applyHandArticulation(hand, armData, curl, thumbOppose, hScale) {
    hand.wrist.position.set(armData.wrist[0], armData.wrist[1], armData.wrist[2]);
    hand.wrist.scale.setScalar(hScale);
    if(armData.ikMode==='floor')hand.wrist.position.y-=.023*hScale;
    if(armData.ikMode==='wall')hand.wrist.position.z-=.013*hScale;
    if(armData.ikMode==='approach')hand.wrist.position.z-=.013*hScale*armData.join;

    if (armData.ikMode === 'wall') {
      // Palm flat against wall plane z = COACH_WALL_PLANE_Z, fingers pointing straight UP (+Y)
      hand.wrist.rotation.set(Math.PI, 0, 0);
      curl = 0.04;
      thumbOppose = 0.06;
    } else if (armData.ikMode === 'floor') {
      // Palm flat against floor mat y = 0, fingers pointing forward (-Z)
      hand.wrist.rotation.set(Math.PI * 0.5, 0, 0);
      curl = 0.04;
      thumbOppose = 0.06;
    } else if (armData.handQ) {
      hand.wrist.quaternion.set(armData.handQ[0], armData.handQ[1], armData.handQ[2], armData.handQ[3]);
    }

    const s=hand.sideSign,c=clamp(curl),th=clamp(thumbOppose);
    // 腕带始终垂直于前臂。将前臂轴变换到手掌局部，保留掌撑时的腕部位移。
    const inv=_qTmp.copy(hand.wrist.quaternion).invert();
    const axis=_vA.fromArray(armData.elbow).sub(_vB.fromArray(armData.wrist)).normalize().applyQuaternion(inv);
    hand.cuff.position.copy(_vB).sub(hand.wrist.position).divideScalar(hScale).applyQuaternion(inv).addScaledVector(axis,.037);
    hand.cuff.quaternion.setFromUnitVectors(_upY,axis);

    const flat=armData.press||(armData.ikMode==='wall'||armData.ikMode==='floor'||armData.ikMode==='thigh'?1:armData.join||0);
    const ring=armData.ringWeight||0,sq=armData.squeeze||0;
    for(let i=0;i<4;i++){
      const fg=hand.digits[i],{proxPivot:a,distPivot:b,tipPivot:d}=fg;
      const stagger=(i-1.45)*(armData.grip?.021:.054);
      let m=c*(armData.grip?1.36:1.035)*(1+stagger);
      let n=c*(armData.grip?1.30:1.03)*(1+stagger),p=c*(armData.grip?.79:.62);
      if(ring){
        const [x,y,z]=cradle(fg,sq);
        m=mix(m,x,ring);n=mix(n,y,ring);p=mix(p,z,ring);
      }
      if(flat){
        // 支撑面位于局部 z=19mm。按各指长度微调伸展幅度，避免指腹悬空。
        const target=Math.asin((.019-a.position.z-.868*fg.r)/(a.segment+b.segment+d.segment));
        m=mix(m,target,flat);n*=1-flat;p*=1-flat;
      }
      a.rotation.set(-m,0,s*stagger*mix((1-c)*.59,.82,flat)*(1-ring));
      b.rotation.x=-n;d.rotation.x=-p;
    }
    // 大鱼际先外展，再绕带面或圈的侧缘向食指收拢。
    const root=hand.thumbRoot,tip=hand.thumbTipPivot;
    const a=armData.grip?-1.21*th:-.62*th;
    const b=armData.grip?0:.28+th*.58;
    const d=armData.grip?.19:-.44+.26*th;
    root.rotation.set(mix(a,-.204,flat),s*b*(1-flat),s*mix(d,-.67,flat));
    tip.rotation.set(mix(armData.grip?.52:-.55*th,.015,flat),0,s*(armData.grip?.54:.17));
    if(ring){
      const az=.63+.28*sq,ax=.34-.17*sq,dx=.074+.087*sq,dz=.71+.041*sq;
      _vA.set(-s*Math.cos(ax)*Math.cos(az),-Math.sin(ax),Math.cos(ax)*Math.sin(az));
      root.quaternion.slerp(_qTmp.setFromUnitVectors(_vDir.set(0,-1,0),_vA),ring);
      _vA.set(s*Math.cos(dz)*Math.sin(dx),-Math.sin(dz),Math.cos(dz)*Math.cos(dx));
      _qTmp.setFromUnitVectors(_vDir,_vA);
      _qTmp.premultiply(_qThumb.copy(root.quaternion).invert());
      tip.quaternion.slerp(_qTmp,ring);
    }else if(armData.grip){
      // 拇指压在弯曲的手指外缘，掌内保留穿带空间。
      _vA.set(s*.001,-.012,.031).normalize();
      root.quaternion.setFromUnitVectors(_vDir.set(0,-1,0),_vA);
      _vA.set(s*.017,-.015,.014).normalize();
      tip.quaternion.setFromUnitVectors(_vDir,_vA).premultiply(_qThumb.copy(root.quaternion).invert());
    }
  }

  /**
   * Apply a sampled pose from `coachclips.sampleClipAt(...)` directly to CoachRig.
   * Deterministic for any `tSec`; optional `soft` disables gentle eye blink.
   */
  applySample(sample, opts = {}) {
    const soft = !!opts.soft;
    const kin = evaluateCoachKinematics(sample, this.style);
    const { hScale, bWidth } = kin.scale;

    // 1. Pelvis, Torso, Head
    this.pelvisNode.position.set(kin.pelvisPos[0], kin.pelvisPos[1], kin.pelvisPos[2]);
    this.pelvisNode.quaternion.set(kin.pelvisQ[0], kin.pelvisQ[1], kin.pelvisQ[2], kin.pelvisQ[3]);
    this.pelvisNode.scale.set(hScale * bWidth, hScale, hScale * mix(1, bWidth, 0.65));

    this.torsoNode.position.set(kin.pelvisPos[0], kin.pelvisPos[1], kin.pelvisPos[2]);
    const centre=_vA.fromArray(kin.chestPos).sub(_vB.fromArray(kin.pelvisPos)).normalize();
    this.torsoNode.quaternion.fromArray(kin.chestWorldQ);
    _vDir.copy(_upY).applyQuaternion(this.torsoNode.quaternion);
    this.torsoNode.quaternion.premultiply(_qTmp.setFromUnitVectors(_vDir,centre));
    this.torsoNode.scale.set(hScale * bWidth, hScale, hScale * mix(1, bWidth, 0.65));

    this.headNode.position.set(kin.headPos[0], kin.headPos[1], kin.headPos[2]);
    this.headNode.quaternion.set(kin.headWorldQ[0], kin.headWorldQ[1], kin.headWorldQ[2], kin.headWorldQ[3]);
    this.headNode.scale.setScalar(hScale);
    const sec=sample.tSec,id=sample.clipId;
    const ring=id==='ring-gentle-squeeze-proto',band=id.startsWith('band-');
    const flow=id==='tai-chi-24'||id.startsWith('baduanjin');
    const busy=ring||band||flow;
    let follow=0,lower=0;
    if(!soft && sample.posture!=='wall' && !sample.posture.startsWith('floor')){
      // 视线随手先行，头部只跟随一小段。双手交接时经正中转向另一侧。
      const phase=sec*1.46+.19*Math.sin(sec*.43);
      if(ring){
        follow=(sample.side.mirrored?1:-1)*(1-2*ease((sec-18.65)/6.8));
        lower=.68+.29*ease((sec-18.3)/2.9)*ease((26.3-sec)/3.1);
      }else if(band){
        follow=-(sample.rig.pinShift||0)*.83;
        lower=.28+.37*(1-kin.bandTension);
      }else if(flow){
        const handL=kin.armL.palm,handR=kin.armR.palm;
        follow=clamp((handL[0]+handR[0]-2*kin.chestPos[0])/(hScale*.69),-1,1);
        lower=clamp((kin.chestPos[1]-(handL[1]+handR[1])*.5)/(hScale*.67),-.66,.53)*.6;
      }
      const chestCycle=flow?Math.sin(sec*(id==='tai-chi-24'?1.47:1.148)):band?.55*Math.sin(phase)+.45*(1-2*kin.bandTension):Math.sin(phase);
      this.torsoNode.scale.z*=1+.018*chestCycle;
      this.headNode.rotateY(-follow*(flow?.045:.097));
      this.headNode.rotateX(.012*Math.sin(phase-.7)-.134*lower);
    }
    const blink=soft?1:1-.91*Math.max(0,Math.cos(sec*1.17+.18*Math.sin(sec*.56)+.5))**198;
    for(const eg of this.eyeGroups)eg.scale.y=blink;
    const glance=soft?0:(busy?.00075:.0024)*Math.sin(sec*.79+.3)+.0038*follow;
    const focusY=soft?0:.00088*Math.cos(sec*.67)-.0046*lower;
    for(const eye of this.gazes)eye.position.set(glance,focusY,0);

    // Subtle target-area focus halo (only active during live play when focusParts provided and !soft)
    if (this.focusAuras) {
      const parts = opts.playing === true && !soft && sample.phase === 'active' && Array.isArray(opts.focusParts) ? opts.focusParts : null;
      if (!parts || !parts.length) {
        this.focusAuras[0].visible = false;
        this.focusAuras[1].visible = false;
      } else {
        const pulse = 0.88 + 0.18 * Math.sin(sec * 2.4);
        this.focusAuraMat.opacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(sec * 2.4));
        const has = k => parts.includes(k);
        let p0 = null, p1 = null, sc = 1;
        if(has('hands')||id==='seated-forearm'){p0=kin.armL.palm;p1=kin.armR.palm;sc=.78;}
        else if(has('arms')&&(id.includes('curl')||id.includes('triceps'))){p0=kin.armL.elbow;p1=kin.armR.elbow;sc=.86;}
        else if(has('chest') && (id.includes('press')||id.includes('pushup')||id==='seated-chest-open')){p0=kin.chestPos;sc=1.25;}
        else if(has('arms')||has('back')){p0=kin.armL.shoulder;p1=kin.armR.shoulder;sc=.92;}
        else if(has('chest')){p0=kin.chestPos;sc=1.25;}
        else if (has('ankles')) { p0 = kin.legL.ankle; p1 = kin.legR.ankle; sc = 0.78; }
        else if (has('legs')) { p0 = kin.legL.knee; p1 = kin.legR.knee; sc = 0.95; }
        else if(has('torso')){p0=kin.pelvisPos;sc=1.32;}
        // 全身套路和站桩不标示单一肌群，提示双脚支撑位置。
        else if(has('full')){p0=kin.legL.ankle;p1=kin.legR.ankle;sc=.74;}
        const pts = [p0, p1];
        for (let i = 0; i < 2; i++) {
          const a = this.focusAuras[i], pt = pts[i];
          if (pt) {
            a.visible = true;
            a.position.set(pt[0], pt[1], pt[2]);
            a.scale.setScalar(hScale * sc * pulse);
          } else {
            a.visible = false;
          }
        }
      }
    }

    // 2. Legs & High-Contrast Feet
    const rThigh = 0.068 * hScale * mix(1, bWidth, 0.5);
    const rShin = 0.052 * hScale * mix(1, bWidth, 0.4);
    this.legShapeL(kin.legL.hip,kin.legL.knee,kin.legL.ankle,rThigh);
    this.legShapeR(kin.legR.hip,kin.legR.knee,kin.legR.ankle,rThigh);
    orientLimbSegment(this.thighL.mesh, kin.legL.hip, kin.legL.knee, rThigh, rThigh);
    orientLimbSegment(this.thighR.mesh, kin.legR.hip, kin.legR.knee, rThigh, rThigh);
    orientLimbSegment(this.shinL.mesh, kin.legL.knee, kin.legL.ankle, rShin, rShin);
    orientLimbSegment(this.shinR.mesh, kin.legR.knee, kin.legR.ankle, rShin, rShin);

    this.thighL.joint.position.set(...kin.legL.knee);
    this.thighL.joint.scale.setScalar(rThigh * 0.86);
    this.thighR.joint.position.set(...kin.legR.knee);
    this.thighR.joint.scale.setScalar(rThigh * 0.86);
    this.shinL.joint.position.set(...kin.legL.ankle);
    this.shinL.joint.scale.setScalar(rShin * 0.88);
    this.shinR.joint.position.set(...kin.legR.ankle);
    this.shinR.joint.scale.setScalar(rShin * 0.88);

    this.footL.position.set(kin.legL.ankle[0], kin.legL.ankle[1], kin.legL.ankle[2]);
    this.footL.rotation.set(kin.legL.pitch || 0, 0, 0);
    this.footL.scale.setScalar(hScale);

    this.footR.position.set(kin.legR.ankle[0], kin.legR.ankle[1], kin.legR.ankle[2]);
    this.footR.rotation.set(kin.legR.pitch || 0, 0, 0);
    this.footR.scale.setScalar(hScale);

    // 3. Arms & Articulated Hands
    const rArm = 0.048 * hScale * mix(1, bWidth, 0.45);
    const rFore = 0.038 * hScale * mix(1, bWidth, 0.35);
    this.armShapeL(kin.armL.shoulder,kin.armL.elbow,kin.armL.wrist,rArm);
    this.armShapeR(kin.armR.shoulder,kin.armR.elbow,kin.armR.wrist,rArm);
    orientLimbSegment(this.upperArmL.mesh, kin.armL.shoulder, kin.armL.elbow, rArm, rArm);
    orientLimbSegment(this.upperArmR.mesh, kin.armR.shoulder, kin.armR.elbow, rArm, rArm);
    orientLimbSegment(this.forearmL.mesh, kin.armL.elbow, kin.armL.wrist, rFore, rFore);
    orientLimbSegment(this.forearmR.mesh, kin.armR.elbow, kin.armR.wrist, rFore, rFore);

    // 肩部过渡片朝向衣领，不再由袖顶凸出单独的球形关节。
    for(const [patch,arm,side] of [[this.upperArmL.joint,kin.armL,-1],[this.upperArmR.joint,kin.armR,1]]){
      patch.quaternion.copy(this.torsoNode.quaternion);
      _vA.set(-side*.021,-.008,0).multiplyScalar(hScale).applyQuaternion(patch.quaternion);
      patch.position.fromArray(arm.shoulder).add(_vA);
      patch.scale.set(rArm*1.37,rArm*.836,rArm*1.27);
    }
    this.forearmL.joint.position.set(...kin.armL.elbow);
    this.forearmL.joint.scale.setScalar(rFore * 1.06);
    this.forearmR.joint.position.set(...kin.armR.elbow);
    this.forearmR.joint.scale.setScalar(rFore * 1.06);

    this._applyHandArticulation(this.handL, kin.armL, kin.fingerCurlL, kin.thumbOpposeL, hScale);
    this._applyHandArticulation(this.handR, kin.armR, kin.fingerCurlR, kin.thumbOpposeR, hScale);
    if(sample.clipId?.startsWith('baduanjin')){
      // 开弓时食指向上，拇指自然打开，余指保持弯曲。
      for(const [hand,open] of [[this.handL,sample.rig.indexOpenL],[this.handR,sample.rig.indexOpenR]]){
        hand.indexFinger.proxPivot.rotation.x*=1-open;
        hand.indexFinger.distPivot.rotation.x*=1-open;
        hand.indexFinger.tipPivot.rotation.x*=1-open;
        hand.thumbRoot.rotation.z-=hand.sideSign*.27*open;
      }
    }

    // 宽带相对切线投影并平行传递，端点在弯指之间收窄。中段随负荷收束。
    const route=kin.trainingBand;
    this.longBand.visible=!!route;
    if(route){
      const pos=this.longBand.geometry.attributes.position;
      const width=(.0215-.0035*clamp(kin.bandTension))*hScale;
      const profile=[-1,-.86,-.74,.66,.86,1];
      let previous;
      for(let i=0;i<route.length;i++){
        const p=route[i],tangent=vecNorm(vecSub(route[Math.min(36,i+1)],route[Math.max(0,i-1)]));
        const edge=clamp(Math.min(i,36-i)/4);
        let ref=[0,1,.13];
        if(kin.footBand){
          const shoe=clamp((8-Math.abs(i-18))/4);
          ref=[mix(.67,0,shoe)*(i<18?-1:1),0,mix(.61,1,shoe)];
        } else if(sample.clipId==='band-triceps')ref=[.09,1,.13];
        const fold=Math.min(i,36-i);
        if(fold<3)ref=quatRotateVec((i<18?kin.armL:kin.armR).handQ,sample.clipId==='band-chest-press'?[1,0,0]:[0,1,0]);
        if(i===3||i===34)previous=null;
        let across=vecSub(ref,vecScale(tangent,vecDot(ref,tangent)));
        if(vecLen(across)<.05)across=previous||[1,0,0];
        if(previous&&vecDot(across,previous)<0)across=vecScale(across,-1);
        across=vecNorm(across);
        if(kin.footBand&&i>=16&&i<=20)across=[0,0,1];
        previous=across;
        const half=width*(.32+.68*ease((fold-1.5)/4.5));
        // 对侧边缘正对镜头时也必须看得到织带。两条封闭边随张力略微变薄，
        // 脚下压紧处单独限厚，不能沿负 Y 轴穿过地板。
        const normal=vecNorm(vecCross(tangent,across));
        const thick=Math.min(.0044*hScale*(1-.18*clamp(kin.bandTension))*(.72+.28*edge),
          Math.max(.00025,p[1]-.0001));
        for(let j=0;j<6;j++){
          const v=profile[j]*half,x=p[0]+v*across[0],y=p[1]+v*across[1],z=p[2]+v*across[2];
          pos.setXYZ(12*i+j,x+thick*normal[0],Math.max(0,y+thick*normal[1]),z+thick*normal[2]);
          pos.setXYZ(12*i+11-j,x-thick*normal[0],Math.max(0,y-thick*normal[1]),z-thick*normal[2]);
        }
      }
      pos.needsUpdate=true;
    }
    const ankleBand=['band-side-tap','band-hip-back','band-knee-extend'].includes(sample.clipId);
    this.loopBand.visible=sample.clipId==='band-seated'||sample.clipId==='band-march'||sample.clipId==='band-loop-step'||ankleBand;
    if(this.loopBand.visible){
      const pos=this.loopBand.geometry.attributes.position;
      for(let j=0;j<2;j++){
        const leg=j?kin.legL:kin.legR;
        // 花边和带面分别沿大腿取截面，腿张开时远近两侧不会悬空。
        for(let edge=0;edge<4;edge++){
          const centre=ankleBand?.697:.752;
          const reach=ankleBand?[.078,.061,-.061,-.078][edge]:[.1125,.0925,-.0925,-.1125][edge];
          const along=centre+reach*(1-.103*clamp(kin.bandTension));
          const a0=ankleBand?leg.knee:leg.hip,a1=ankleBand?leg.ankle:leg.knee;
          const x=mix(a0[0],a1[0],along),y=mix(a0[1],a1[1],along),z=mix(a0[2],a1[2],along);
          const rim=edge===0||edge===3;
          const thickness=(rim?.00175:.00315)-.00034*clamp(kin.bandTension);
          const radius=rThigh*legProfile(along+(ankleBand?1:0))+hScale*thickness;
          // 在各自腿骨的正交截面内求外侧和切向，伸腿、抬膝和后伸时环带随肢段转动。
          const other=j?kin.legR:kin.legL;
          const b0=ankleBand?other.knee:other.hip,b1=ankleBand?other.ankle:other.knee;
          const axis=vecNorm(vecSub(a1,a0)),towards=vecSub([x,y,z],b0.map((q,k)=>mix(q,b1[k],along)));
          const tangent=vecNorm(vecCross(axis,towards)),outside=vecNorm(vecCross(tangent,axis));
          for(let k=0;k<=12;k++){
            const a=k/12*Math.PI,i=(13*j+k)*4+edge;
            const offset=vecAdd(vecScale(outside,Math.sin(a)*radius),vecScale(tangent,Math.cos(a)*radius));
            pos.setXYZ(i,x+offset[0],y+offset[1],z+offset[2]);
          }
        }
      }
      pos.needsUpdate=true;
      this.loopBand.geometry.computeVertexNormals();
    }
    // 手环在相遇的两掌之间完成交接，两个握点都由当前骨架实时算出。
    const showRing=sample.clipId==='ring-gentle-squeeze-proto';
    this.ringMesh.visible=showRing;
    if(showRing){
      const first=sample.side.mirrored?kin.armR:kin.armL,second=first===kin.armR?kin.armL:kin.armR;
      const blend=clamp((sample.tSec-21.53)/1.94),u=blend*blend*(3-2*blend);
      const sq=clamp(kin.ringSqueeze);
      const form=ringForm(sq);
      const centre=a=>vecAdd(a.wrist,quatRotateVec(a.handQ,[0,form.cy*hScale,form.cz*hScale]));
      const a=centre(first),b=centre(second);
      this.ringMesh.position.set(...a.map((n,i)=>mix(n,b[i],u)));
      // 两掌边缘较掌心薄，圈体横移时顺势下沉约 1.5 mm。
      this.ringMesh.position.y-=.0015*hScale*4*u*(1-u);
      this.ringMesh.quaternion.fromArray(slerpQuat(first.handQ,second.handQ,u));
      this.ringMesh.rotateX(form.tilt);
      this.ringMesh.scale.set(form.x*hScale,form.y*hScale,form.z*hScale);
    }

    // 6. Update Contact-Error Telemetry (V34)
    this._lastMetrics = kin.metrics;
    if (!this._peakMetrics || this._peakMetrics.clipId !== kin.metrics.clipId) {
      this._peakMetrics = {
        clipId: kin.metrics.clipId,
        footDriftMaxM: kin.metrics.footDriftM,
        floorPenetrationMaxM: kin.metrics.floorPenetrationM,
        wallPenetrationMaxM: kin.metrics.wallPenetrationM,
        wallDriftMaxM: kin.metrics.wallDriftM,
        seatGapMaxM: kin.metrics.seatGapM,
        bandFaceClearanceMinM: kin.metrics.bandFaceClearanceM,
        framesSampled: 1,
        violations: kin.metrics.withinBounds ? 0 : 1
      };
    } else {
      const pk = this._peakMetrics;
      pk.footDriftMaxM = Math.max(pk.footDriftMaxM, kin.metrics.footDriftM);
      pk.floorPenetrationMaxM = Math.max(pk.floorPenetrationMaxM, kin.metrics.floorPenetrationM);
      pk.wallPenetrationMaxM = Math.max(pk.wallPenetrationMaxM, kin.metrics.wallPenetrationM);
      pk.wallDriftMaxM = Math.max(pk.wallDriftMaxM, kin.metrics.wallDriftM);
      pk.seatGapMaxM = Math.max(pk.seatGapMaxM, kin.metrics.seatGapM);
      pk.bandFaceClearanceMinM = Math.min(pk.bandFaceClearanceMinM, kin.metrics.bandFaceClearanceM);
      pk.framesSampled++;
      if (!kin.metrics.withinBounds) pk.violations++;
    }

    return kin;
  }

  getActiveRingWorldPos(outVec = new T.Vector3()) {
    if (!this.ringMesh.visible) return null;
    this.root.updateMatrixWorld(true);
    return this.ringMesh.getWorldPosition(outVec);
  }

  dispose() {
    this.loopBand.material.map.dispose();
    this.root.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
    });
    for (const m of this._materials) m.dispose();
    this._materials.length = 0;
    this.root.clear();
  }
}

// ============================================================================
// 3. Light Static Porch Scene & Fixed Camera Controller (B03 / V33)
//    Zero open-world terrain, zero moving animals, zero swaying leaves!
// ============================================================================

function buildStableChair() {
  const chair = new T.Group();
  chair.name = 'CoachStableChair';
  const wood = makeMat('#8d6443', 14);
  const woodDark = makeMat('#66452c', 12);
  const cushion = makeMat('#5c7c69', 8);

  // Seat top strictly at y = COACH_CHAIR_SEAT_Y (0.450m)
  const seatThick = 0.036;
  const seat = new T.Mesh(new T.BoxGeometry(0.46, seatThick, 0.44), wood);
  seat.position.set(0, COACH_CHAIR_SEAT_Y - seatThick * 0.5, 0.04);
  seat.receiveShadow = true;
  seat.castShadow = true;
  chair.add(seat);

  const pad = new T.Mesh(new T.BoxGeometry(0.42, 0.014, 0.40), cushion);
  pad.position.set(0, COACH_CHAIR_SEAT_Y - 0.005, 0.04);
  chair.add(pad);

  // 4 sturdy, unmistakably wheel-less vertical wooden legs touching y = 0.000!
  const legH = COACH_CHAIR_SEAT_Y - seatThick;
  const legGeo = new T.BoxGeometry(0.044, legH, 0.044);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new T.Mesh(legGeo, woodDark);
      leg.position.set(sx * 0.195, legH * 0.5, 0.04 + sz * 0.185);
      leg.castShadow = true;
      chair.add(leg);
      // Anti-slip rubber foot pad at y = 0.000
      const footPad = new T.Mesh(new T.BoxGeometry(0.050, 0.012, 0.050), makeMat('#2c3330', 6));
      footPad.position.set(sx * 0.195, 0.006, 0.04 + sz * 0.185);
      chair.add(footPad);
    }
  }
  // Cross stretchers reinforcing wheel-less stability silhouette
  const frontBar = new T.Mesh(new T.BoxGeometry(0.39, 0.024, 0.024), woodDark);
  frontBar.position.set(0, 0.14, 0.04 + 0.185);
  chair.add(frontBar);

  // Upright wooden backrest behind seated torso
  for (const sx of [-1, 1]) {
    const post = new T.Mesh(new T.BoxGeometry(0.042, 0.48, 0.042), woodDark);
    post.position.set(sx * 0.195, COACH_CHAIR_SEAT_Y + 0.24, 0.235);
    chair.add(post);
  }
  const backSlat = new T.Mesh(new T.BoxGeometry(0.42, 0.16, 0.030), wood);
  backSlat.name='coachSeatBack';
  backSlat.position.set(0, COACH_CHAIR_SEAT_Y + 0.36, 0.235);
  chair.add(backSlat);

  return chair;
}

// 日光方向固定。以最近一次更新阴影的姿态为基准，防止慢动作的误差逐帧累加。
// 主视角照常逐帧绘制，脚下及手掌的接触阴影也逐帧跟随，不受这张光照图的影响。
class CoachShadowPose {
  constructor(rig,sun){
    const reach=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
    this.tolerance=reach*.25;
    // 各骨骼的局部包围半径，用来把旋转、缩放变化估算成位移。
    this.parts=[
      [rig.headNode,.28],[rig.torsoNode,.66],[rig.pelvisNode,.22],
      [rig.handL.wrist,.17],[rig.handR.wrist,.17],[rig.footL,.22],[rig.footR,.22],
      [rig.upperArmL.mesh,.36],[rig.upperArmR.mesh,.36],[rig.forearmL.mesh,.36],[rig.forearmR.mesh,.36],
      [rig.thighL.mesh,.49],[rig.thighR.mesh,.49],[rig.shinL.mesh,.49],[rig.shinR.mesh,.49],
      [rig.ringMesh,.07]
    ].map(([node,radius])=>({node,radius,p:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3()}));
  }
  moved(){
    const d=this.tolerance;
    for(const {node,radius,p,q,s} of this.parts){
      if(!node.visible)continue;
      const shift=p.distanceTo(node.position);
      if(shift>=d)return true;
      const arc=2*Math.sqrt(Math.max(0,1-Math.abs(q.dot(node.quaternion))**2));
      if(shift+radius*(arc+s.distanceTo(node.scale))>=d)return true;
    }
    return false;
  }
  update(sample,opts){
    const age=sample.tSec-this.time;
    if(this.id===sample.clipId&&this.posture===sample.posture&&this.mirror===sample.side.mirrored&&
       this.soft===!!opts.soft&&age>=0&&age<.1&&(age===0||opts.playing)&&!this.moved())return false;
    this.time=sample.tSec;
    this.id=sample.clipId;
    this.posture=sample.posture;
    this.mirror=sample.side.mirrored;
    this.soft=!!opts.soft;
    for(const {node,p,q,s} of this.parts){
      p.copy(node.position);q.copy(node.quaternion);s.copy(node.scale);
    }
    return true;
  }
}

export class CoachStage {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.disposed = false;
    this.cameraPreset = 'front_standing';
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power'
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#dce8df'); // Calm bright daylight porch backdrop for 2m contrast

    this.camera = new T.PerspectiveCamera(34, 16 / 9, .05, 80);
    this.insetCamera = new T.PerspectiveCamera(32, 1, .04, 10);
    this.scene.add(new T.HemisphereLight('#fffaed', '#e5dad0', 1.93));
    const sun = new T.DirectionalLight('#fff0cd', 1.6);
    sun.position.set(-3.7,6.1,3.5);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.25,far:16});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=.008;
    sun.shadow.bias=-.00023;
    this.scene.add(sun);
    const fill=new T.DirectionalLight('#fff4eb',1.31);
    fill.position.set(2.1,3.2,-4.9);
    this.scene.add(fill);
    const rim=new T.DirectionalLight('#ffeabe',1.23);
    rim.position.set(1.9,2,3);
    this.scene.add(rim);
    this._buildPorchEnvironment();
    this.rig = new CoachRig(opts.look, opts.style);
    this.scene.add(this.rig.root);
    this.shadowPose=new CoachShadowPose(this.rig,sun);

    // Free camera orbit / zoom interaction (drag to rotate, scroll to zoom, double-click to reset)
    this._orbitYaw = 0;
    this._orbitPitch = 0;
    this._orbitZoom = 1;
    this._cameraTarget = new T.Vector3(0, 0.84, 0);
    this._drag = null;
    this.onOrbitChange = typeof opts.onOrbitChange === 'function' ? opts.onOrbitChange : null;
    this._bindOrbit();

    this.resize();
  }

  _bindOrbit() {
    if (!this.canvas || typeof this.canvas.addEventListener !== 'function') return;
    this._onPointerDown = e => {
      if (e.button !== 0 || this.disposed) return;
      this._drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
    };
    this._onPointerMove = e => {
      if (!this._drag || e.pointerId !== this._drag.id || this.disposed) return;
      const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y;
      this._drag.x = e.clientX; this._drag.y = e.clientY;
      this._orbitYaw = clamp(this._orbitYaw - dx * 0.008, -Math.PI, Math.PI);
      this._orbitPitch = clamp(this._orbitPitch + dy * 0.006, -0.45, 0.72);
      this.onOrbitChange?.(this.isOrbited());
    };
    this._onPointerUp = e => {
      if (!this._drag || e.pointerId !== this._drag.id) return;
      try { this.canvas.releasePointerCapture?.(e.pointerId); } catch (_) {}
      this._drag = null;
    };
    this._onWheel = e => {
      if (this.disposed) return;
      e.preventDefault();
      this._orbitZoom = clamp(this._orbitZoom * (1 + Math.sign(e.deltaY) * 0.08), 0.65, 1.55);
      this.onOrbitChange?.(this.isOrbited());
    };
    this._onDblClick = () => {
      if (this.disposed || !this.isOrbited()) return;
      this.resetOrbit();
      this.onOrbitChange?.(false);
    };
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('dblclick', this._onDblClick);
  }

  isOrbited() {
    return Math.abs(this._orbitYaw) > 1e-3 || Math.abs(this._orbitPitch) > 1e-3 || Math.abs(this._orbitZoom - 1) > 1e-3;
  }

  resetOrbit() {
    this._orbitYaw = 0;
    this._orbitPitch = 0;
    this._orbitZoom = 1;
    this._drag = null;
  }

  _look(x, y, z) {
    this._cameraTarget.set(x, y, z);
    this.camera.lookAt(x, y, z);
  }

  _buildPorchEnvironment() {
    this.envGroup = new T.Group();
    this.envGroup.name = 'CoachPorchEnvironment';

    porch(this);
    // Stable wheel-less wooden chair (shown only for seated & grip-ring clips)
    this.chair = buildStableChair();
    this.chair.visible = false;
    this.envGroup.add(this.chair);

    // Solid structural porch wall (front face strictly at z = COACH_WALL_PLANE_Z = -0.640m, shown for C_wall!)
    this.wallGroup = new T.Group();
    const wallThick = 0.22;
    const solidWall = new T.Mesh(
      new T.BoxGeometry(1.65, 2.55, wallThick),
      makeMat('#dfd5c3', 8)
    );
    solidWall.position.set(0, 1.275, COACH_WALL_PLANE_Z - wallThick * 0.5);
    this.wallGroup.add(solidWall);
    // Timber baseboard & tactile palm-height guide stripe so wall plane contact is unmistakably readable!
    const baseboard = new T.Mesh(new T.BoxGeometry(1.68, 0.14, wallThick + 0.01), makeMat('#8d6846', 10));
    baseboard.position.set(0, 0.07, COACH_WALL_PLANE_Z - wallThick * 0.5);
    this.wallGroup.add(baseboard);
    const contactLine = new T.Mesh(new T.BoxGeometry(1.20, 0.012, 0.004), makeMat('#6b8f79', 6));
    // Proud of wall front face COACH_WALL_PLANE_Z by +0.004m -> zero z-fighting!
    contactLine.position.set(0, 1.24, COACH_WALL_PLANE_Z + 0.004);
    this.wallGroup.add(contactLine);
    this.wallGroup.visible = false;
    this.envGroup.add(this.wallGroup);

    this.scene.add(this.envGroup);
  }

  /**
   * Configure fixed camera preset (ONLY called on clip start / between clips, never orbits mid-clip!).
   * Standing camera frames 76% figure height (strictly within 72%–80% V33 target) with full margin.
   */
  setCameraPreset(preset) {
    if(this._kitPortrait){this.camera.clearViewOffset();this.camera.zoom=1;this._kitPortrait=false;}
    this._inspection=0;this.camera.near=.05;
    this.resetOrbit();
    this.cameraPreset = preset || 'front_standing';
    this._updateCamera();
  }

  _updateCamera() {
    const { hScale } = resolveCoachScale(this.rig?.style);
    const aspect = Math.max(0.5, this.camera.aspect || 1.6);
    const tanHalfFov = Math.tan(T.MathUtils.degToRad(this.camera.fov * 0.5)); // ~0.30573

    // Target 74% vertical height for 1.80*hScale standing figure (strictly within 72%–80% V33 target)
    // and shift lookAt slightly lower so head sits clear below top bar AND shoe soles sit clear above bottom bar!
    const baseDist = (1.80 * hScale) / (0.74 * 2 * tanHalfFov);
    // Keep outstretched arms (span ~1.68m) cleanly inside horizontal margins on narrow viewports
    const horizDist = (1.75 * hScale) / (2 * tanHalfFov * aspect);
    const d = Math.max(baseDist, horizDist);

    const p = this.cameraPreset;
    if(p==='side_squat'){
      this.camera.position.set(.917*d,1.100*hScale,-.42*d);this._look(0,.84*hScale,0);
    }else if(p==='side_press'||p==='side_elbow'){
      const ds=Math.max(.91*baseDist,.96*horizDist);
      this.camera.position.set((p==='side_press'?.92:.48)*ds,1.093*hScale,(p==='side_press'?-.45:-.90)*ds);
      this._look(0,.63*hScale,-.113*hScale);
    }else if(p==='band_wide'||p==='band_oblique'||p==='band_knee'){
      const wide=p==='band_wide',a=wide?.125:p==='band_knee'?.32:.65;
      const ds=Math.max(baseDist*.88,horizDist*(wide?1.13:.94));
      this.camera.position.set(Math.sin(a)*ds,(p==='band_knee'?1.35:1.11)*hScale,-Math.cos(a)*ds);
      this._look(0,.66*hScale,-.18*hScale);
    } else if(p==='rear_hip'){
      this.camera.position.set(.41*d,1.32*hScale,.95*d);
      this._look(0,.86*hScale,-.14*hScale);
    } else if (p === 'seated_legs') {
      // 斜前方展示屈伸膝的纵深，保留双脚和座椅支撑点。
      const ds = Math.max(baseDist*.95,horizDist*.92);
      this.camera.position.set(.29*ds,1.19*hScale,-.96*ds);
      this._look(0,.62*hScale,-.25*hScale);
    } else if (p === 'seated_turn') {
      this.camera.position.set(0,1.15*hScale,-Math.max(baseDist*.9,horizDist*.92));
      this._look(0,.64*hScale,-.06*hScale);
    } else if (p === 'seated_hands') {
      // 同时看清双手，不必盯着角落的小画面。椅面和放松时的双手也在画面中。
      const ds = Math.max(baseDist*.58,horizDist*.54);
      this.camera.position.set(.05*hScale,.96*hScale,-ds);
      this._look(0,.94*hScale,-.11*hScale);
    } else if (p === 'standing_oblique') {
      // 微侧视角使前举和弯举的轨迹清楚，避免正面透视下手臂被前臂遮挡。
      this.camera.position.set(.43*d,1.03*hScale,-.90*d);
      this._look(0,.86*hScale,-.08*hScale);
    } else if (p === 'seated_band') {
      // 固定在稍高的三分之四正面，手掌、环带和脚底都要留在上下操作条之间。
      const ds = Math.max(baseDist*.89,horizDist*.92);
      this.camera.position.set(.71*hScale,1.64*hScale,-ds);
      this._look(0,.63*hScale,-.11*hScale);
    } else if (p === 'front_seated' || p === 'seated_ring_inset') {
      // Angled front-3/4 so head, all 4 wheel-less chair legs & both flat shoe soles sit 100% clear of chrome
      const ds = Math.max(baseDist * 0.90, horizDist * 0.92);
      this.camera.position.set(0.76 * hScale, 0.98 * hScale, -ds);
      this._look(0, 0.64 * hScale, -0.05);
    } else if (p === 'brocade') {
      const ds=Math.max(1.19*baseDist,1.24*horizDist);
      this.camera.position.set(0,1.03*hScale,-ds);
      this._look(0,.97*hScale,0);
    } else if (p === 'front_calm') {
      this.camera.position.set(.12*hScale,1.02*hScale,-d*1.02);
      this._look(0,.873*hScale,0);
    } else if(p==='rear_tap'){
      this.camera.position.set(d*.37,1.12*hScale,d*.98);
      this._look(0,.86*hScale,-.19);
    } else if (p === 'side_front_wall') {
      // Camera sits strictly on the OPEN coach side of COACH_WALL_PLANE_Z (-0.64m) looking oblique-side:
      // keeps head crown ndcTopY <= 0.82 (never clipped!) AND shoe soles clear above bottom bar!
      const dw = Math.max(3.98 * hScale, horizDist * 1.02);
      this.camera.position.set(dw * 0.92, 1.04 * hScale, 0.34 * dw);
      this._look(0, 0.88 * hScale, COACH_WALL_PLANE_Z * 0.48);
    } else if (p === 'side_floor') {
      // Fixed oblique side angle framing BOTH upright standing prep/exit (topNDC <= 0.85) AND floor mat pushup cleanly!
      const df = Math.max(3.78 * hScale, horizDist * 1.13);
      this.camera.position.set(df * 0.94, 1.15 * hScale, -df * 0.24);
      this._look(0, 0.53 * hScale, .18*hScale);
    } else {
      // front_standing / front_band: straight-on fixed mirror view at 74% figure height with full head & sole margin
      this.camera.position.set(0, 0.94 * hScale, -d);
      this._look(0, 0.84 * hScale, 0);
    }
    this.camera.updateProjectionMatrix();
  }

  resize() {
    if (this.disposed || !this.renderer || !this.canvas) return;
    const w = Math.max(1, this.canvas.clientWidth || this.width || this.canvas.width || 640);
    const h = Math.max(1, this.canvas.clientHeight || this.height || this.canvas.height || 360);
    const dpr=Math.min(1.6,Math.sqrt(2150000/(w*h)),typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
    if(this.width===w&&this.height===h&&this.renderer.getPixelRatio()===dpr)return;
    this.width=w;this.height=h;
    this.renderer.setDrawingBufferSize(w,h,dpr);
    this.camera.aspect = w / h;
    this._updateCamera();
  }

  /**
   * Render a sampled pose frame. Automatically toggles chair / solid wall visibility
   * and renders optional hand close-up inset ONLY for E_ring when viewport is wide enough.
   */
  renderSample(sample, opts = {}) {
    if (this.disposed || !this.renderer) return null;
    const {width:w,height:h}=this;
    const posture = sample.posture || 'standing';
    this.chair.visible = posture === 'seated';
    this.wallGroup.visible = posture === 'wall';

    const kin = this.rig.applySample(sample, opts);
    // 八段锦仅在折髋、转身、向前出拳及提踵时缓转至斜侧面。沿时间轴求绝对机位，暂停不漂移。
    if(opts.formView){
      // 在同一画布上重看。三台固定机位保留全身，另可手选脚步或上肢示意。
      const foot=opts.formView==='feet',angle=foot ? .35:opts.formView==='left'? .55:opts.formView==='right'?-.55:0;
      const {hScale}=kin.scale;
      const hands=opts.formView==='hands';
      const frame=foot?Math.max(1.31,1.14/this.camera.aspect):hands?Math.max(1.62,2.19/this.camera.aspect):Math.max(2.54,2.19/this.camera.aspect);
      const ds=hScale*frame/(2*Math.tan(this.camera.fov*Math.PI/360));
      this.camera.position.set(Math.sin(angle)*ds,(foot ? .85:hands?1.48:1.14)*hScale,-Math.cos(angle)*ds);
      this.camera.lookAt(0,(foot ? .435:hands?1.34:.967)*hScale,-.05*hScale);
    }else if(this.cameraPreset==='front_calm'&&!opts.hideInset&&this.canvas.parentElement?.classList.contains('coachCanvasWrap')){
      const {hScale}=kin.scale,portrait=w<=h;
      const reserve=portrait?Math.min(.64,(w<570?348:307)/h):0;
      const size=Math.max(2.56,2.16/this.camera.aspect,1.96/(1-reserve));
      const dx=portrait?0:-w*clamp(.345+.86*h/(size*w)-.5,.04,.16);
      const dy=portrait?-Math.min(.13*h,82):0,view=this.camera.view;
      if(!view?.enabled||view.fullWidth!==w||view.fullHeight!==h||view.offsetX!==dx||view.offsetY!==dy)
        this.camera.setViewOffset(w,h,dx,dy,w,h);
      const ds=hScale*size/(2*Math.tan(this.camera.fov*Math.PI/360));
      this.camera.position.set(.11*ds,1.12*hScale,-.994*ds);
      this._look(0,.862*hScale,-.03*hScale);
    }else if(this.cameraPreset==='brocade' && sample.clipId?.startsWith('baduanjin')){
      const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
      const sec=sample.tSec;
      // 仅在换式的中立段缓慢调整；长练的六轮折髋保持同一视角，避免中段突然切镜。
      const full=sample.clipId==='baduanjin-full';
      const a=opts.soft?0:.48*ease((sec-(full?317:93))/7)
        -.13*ease((sec-(full?412:108))/7)+.20*ease((sec-(full?473:129))/6)
        -.55*ease((sec-(full?491:147))/7);
      const {hScale}=kin.scale;
      const live=!opts.hideInset&&this.canvas.parentElement?.classList.contains('coachCanvasWrap');
      const portrait=live&&w<=h;
      const reserve=portrait?Math.min(.64,(w<570?348:307)/h):0;
      const size=Math.max(1.19*1.80/.74,1.24*1.75/this.camera.aspect,2.12/(1-reserve));
      if(live){
        const dx=portrait?0:-w*clamp(.346+.91*h/(size*w)-.5,.04,.163);
        const dy=portrait?-Math.min(.13*h,82):0;
        const view=this.camera.view;
        if(!view?.enabled || view.fullWidth!==w || view.fullHeight!==h || view.offsetX!==dx || view.offsetY!==dy)
          this.camera.setViewOffset(w,h,dx,dy,w,h);
      }
      const ds=hScale*size/(2*Math.tan(this.camera.fov*Math.PI/360));
      this.camera.position.set(Math.sin(a)*ds,(1.03+.22*a)*hScale,-Math.cos(a)*ds);
      this._look(0,(.97-.12*a)*hScale,0);
    }

    // 只允许用户显式改机位。绝对坐标求构图，暂停检查时切换不会改变播放头与镜像方向。
    const inspection=opts.inspection===1||opts.inspection===-1?opts.inspection:0;
    if(inspection){
      const wall=posture==='wall',floor=posture.startsWith('floor'),seat=posture==='seated',H=kin.scale.hScale;
      const span=Math.max(seat?2.31:floor?2.86:2.88,(floor?2.54:2.06)/this.camera.aspect);
      const d=H*span/(2*Math.tan(this.camera.fov*Math.PI/360));
      const a=wall?1.19:floor?1.32:.925;
      // 廊柱和盆栽可能恰好位于观察者与教练之间，仅在用户选择的侧机位裁掉前景。
      const near=Math.max(.05,d-H*2.01);
      if(this.camera.near!==near){this.camera.near=near;this.camera.updateProjectionMatrix();}
      this.camera.position.set(inspection*d*Math.sin(a),H*(seat?1.22:floor?1.28:1.15),(wall?1:-1)*d*Math.cos(a));
      this._look(0,H*(seat?.669:floor?.61:.91),wall?COACH_WALL_PLANE_Z*.41:floor?.10:seat?-.09:0);
    }else if(this._inspection){
      this.camera.near=.05;this.camera.updateProjectionMatrix();
      if(!opts.formView&&this.cameraPreset!=='brocade'&&this.cameraPreset!=='front_calm')this._updateCamera();
    }
    this._inspection=inspection;
    const kitPortrait=typeof opts.detail==='function'&&!opts.hideInset&&w<761&&w<=h;
    if(kitPortrait){
      const dist=this.camera.position.length(),tall=posture==='seated'?1.60:1.9;
      const zoom=Math.min(1,.381*(2*Math.tan(this.camera.fov*Math.PI/360))*dist/(tall*kin.scale.hScale));
      const dy=-h*.153;
      if(!this._kitPortrait||this.camera.zoom!==zoom||this.camera.view?.fullWidth!==w||this.camera.view?.fullHeight!==h){
        this.camera.zoom=zoom;this.camera.setViewOffset(w,h,0,dy,w,h);this._kitPortrait=true;
      }
    } else if(this._kitPortrait){
      this.camera.zoom=1;this.camera.clearViewOffset();this._kitPortrait=false;
    }
    if (!opts.formView && !inspection && this.cameraPreset !== 'brocade' && this.cameraPreset !== 'front_calm') {
      this._updateCamera();
    }
    if (!opts.formView && this.isOrbited()) {
      const target = this._cameraTarget;
      const off = _vA.subVectors(this.camera.position, target);
      const r = Math.max(0.6, off.length() * this._orbitZoom);
      const baseYaw = Math.atan2(off.x, off.z);
      const basePitch = Math.asin(clamp(off.y / Math.max(0.001, off.length()), -0.95, 0.95));
      const yaw = baseYaw + this._orbitYaw;
      const pitch = clamp(basePitch + this._orbitPitch, -0.35, 1.12);
      const horiz = r * Math.cos(pitch);
      this.camera.position.set(target.x + horiz * Math.sin(yaw), Math.max(0.18, target.y + r * Math.sin(pitch)), target.z + horiz * Math.cos(yaw));
      this.camera.lookAt(target);
    }
    if (this.rig?.focusAuras) {
      for (const aura of this.rig.focusAuras) if (aura.visible) aura.quaternion.copy(this.camera.quaternion);
    }
    // Position soft ground shadow under pelvis X/Z
    this.contactShadow.position.set(kin.pelvisPos[0], 0.002, kin.pelvisPos[2]);
    this.contactShadow.scale.set(posture==='seated'?1.2:.98,posture.startsWith('floor')?2:1,1);
    for(let side=0;side<2;side++){
      const leg=side?kin.legR:kin.legL,shadow=this.footShadows[side];
      const foot=kin.scale.hScale,roll=leg.pitch||0,turn=ease(Math.abs(roll)/.27);
      const depth=mix(-.044,roll>0?.074:-.162,turn);
      const lift=clamp(leg.soleY/(.12*foot));
      shadow.position.set(leg.ankle[0],.0025,leg.ankle[2]+foot*(depth*Math.cos(roll)-.116*Math.sin(roll)));
      shadow.scale.set((.256+.089*lift)*foot,(.411-.226*turn+.078*lift)*foot,1);
      shadow.material.uniforms.alpha.value=.57*(1-.83*lift);
      const arm=side?kin.armR:kin.armL,contact=this.handShadows[side];
      const wall=arm.ikMode==='wall',ground=arm.ikMode==='floor';
      contact.visible=wall||ground;
      if(contact.visible){
        const [x,y,z]=arm.palm;
        contact.position.set(x,wall?y:.0028,wall?COACH_WALL_PLANE_Z+.001:z);
        contact.rotation.set(wall?0:-Math.PI/2,0,0);
        contact.scale.set(.17*foot,.244*foot,1);
        contact.material.uniforms.alpha.value=wall?.33:.52;
      }
    }

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.shadowMap.needsUpdate=this.shadowPose.update(sample,opts);
    this.renderer.render(this.scene, this.camera);

    // 镜头区域由本次页面提供。与主画面使用相同骨架样本和深度测试，绝不平移主机位。
    const inset=!opts.hideInset&&typeof opts.detail==='function'&&opts.detail(w,h);
    if(inset){
      const {x,y,size,kind}=inset;
      const H=kin.scale.hScale;
      const middle=(a,b,u=.5)=>a.map((v,k)=>mix(v,b[k],u));
      const on=(leg,ankle)=>ankle?middle(leg.knee,leg.ankle,.70):middle(leg.hip,leg.knee,.754);
      let centre,offset;
      switch(kind){
        case 'wall':{
          centre=kin.armR.palm.slice();
          // 视线始终位于墙的正面，避免从墙后看手指。
          centre[2]=Math.max(centre[2],COACH_WALL_PLANE_Z+.03);
          offset=[.63,.205,.265];break;
        }
        case 'ground':centre=kin.armR.palm;offset=[.54,.31,-.37];break;
        case 'stance':centre=middle(kin.legL.ankle,kin.legR.ankle);offset=[.24,.83,1.08];break;
        case 'arc':centre=middle(kin.armL.palm,kin.armR.palm);offset=[.57,.61,-Math.max(1.1,vecLen(vecSub(kin.armL.palm,kin.armR.palm))*2.06/H)];break;
        case 'grip':centre=kin.armR.palm;offset=sample.clipId==='band-chest-press'?[-.376,.243,-.171]:[.323,.216,-.302];break;
        case 'back':centre=kin.chestPos.slice();centre[1]-=.11*H;offset=[.86,.34,1.08];break;
        case 'pin':centre=middle(kin.armL.palm,kin.armR.palm);offset=[.21,1.24,-.82];break;
        case 'ring':{
          centre=this.rig.ringMesh.position.toArray();
          // 从当前托圈手的上方观察，经双手交汇的中线上方缓移至下一侧。
          const hand=opts.soft?0:(sample.side.mirrored?1:-1)*(1-2*ease((sample.tSec-19)/7));
          offset=[.119*hand,.296,-.189];break;
        }
        case 'wrist':centre=kin.armR.palm;offset=[.24,.24,-.56];break;
        case 'palm':centre=middle(kin.armL.palm,kin.armR.palm);offset=[.4,.14,-.63];break;
        case 'thigh':
        case 'ankle':{
          const left=on(kin.legL,kind==='ankle'),right=on(kin.legR,kind==='ankle');
          centre=middle(left,right);offset=kind==='thigh'?[.26,1.22,-.92]:[.73,.69,sample.posture==='wall'?1.14:-1.14];break;
        }
        case 'neck':centre=kin.chestPos;offset=[.26,.24,1.23];break;
        case 'squat':centre=kin.legR.knee;offset=[2.31,.52,-.56];break;
        default:centre=middle(kin.legL.ankle,kin.legR.ankle);offset=[.14,.86,-1.12];
      }
      centre=centre.slice();centre[1]-=H*Math.hypot(...offset)*.071;
      this.insetCamera.position.set(...centre.map((v,i)=>v+H*offset[i]));
      this.insetCamera.lookAt(...centre);this.insetCamera.aspect=1;
      this.insetCamera.updateProjectionMatrix();
      const showSlat=this.chair.getObjectByName('coachSeatBack');
      if(showSlat&&kind==='back')showSlat.visible=false;
      try{
        // 复用主机位刚刚更新的骨骼矩阵和阴影图。
        this.scene.matrixWorldAutoUpdate=false;
        this.renderer.setScissorTest(true);
        this.renderer.setScissor(x,y,size,size);this.renderer.setViewport(x,y,size,size);
        this.renderer.clearDepth();this.renderer.render(this.scene,this.insetCamera);
      }finally{
        if(showSlat)showSlat.visible=true;
        this.scene.matrixWorldAutoUpdate=true;
        this.renderer.setScissorTest(false);this.renderer.setViewport(0,0,w,h);
      }
    }

    return kin;
  }

  getContactMetrics() {
    return this.rig ? this.rig.getContactMetrics() : null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.canvas && this._onPointerDown) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerup', this._onPointerUp);
      this.canvas.removeEventListener('pointercancel', this._onPointerUp);
      this.canvas.removeEventListener('wheel', this._onWheel);
      this.canvas.removeEventListener('dblclick', this._onDblClick);
    }
    this.shadowPose=null;
    if (this.rig) {
      this.scene.remove(this.rig.root);
      this.rig.dispose();
      this.rig = null;
    }
    this.scene.traverse(obj => {
      obj.shadow?.dispose?.();
      if(obj.isInstancedMesh)obj.dispose();
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
    this.scene.clear();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
