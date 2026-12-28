// SPDX-License-Identifier: MPL-2.0
// Forestime v1.29 — Dedicated Articulated Coach Rig, Analytical Support Solver & Light Static Porch Stage.
// Engineering Decision (B03): Dedicated rig matching Traveler's warm stylized look & 4x4x4 look palettes,
// dressed in short sleeves + fitted trousers + high-contrast flat shoe soles (NO robe/cape/wings/backpack),
// with full wrist/palm/thumb/finger articulation for E_ring & catenary band anchors for D_band,
// completely isolated from Traveler gait/flight/idle/emote/IK loops.

import * as T from './three.module.min.js';
import { sampleClipAt } from './coachclips.js';
import { makeOutfit, sneaker, porch } from './coachart.js';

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
  let minY = Infinity;
  // Profile extents of buildFootMesh: sole (-0.116, z in [-0.162, +0.074]), toe cap (-0.100, -0.178), ankle collar
  const corners = [
    [-0.116, -0.162],
    [-0.116,  0.074],
    [-0.100, -0.178],
    [-0.036,  0.069],
    [-0.041, -0.052],
    [-0.041,  0.052]
  ];
  for (let i = 0; i < corners.length; i++) {
    const ry = corners[i][0] * c - corners[i][1] * s;
    if (ry < minY) minY = ry;
  }
  return minY;
}

/**
 * Pure kinematic evaluation for a sampled clip frame at any body scale (`0.85..1.15`).
 * Guarantees deterministic support anchoring and computes exact frame contact metrics!
 */
export function evaluateCoachKinematics(sample, style = null) {
  const { hScale, bWidth } = resolveCoachScale(style);
  let rig = sample.rig;
  const support = sample.support;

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
  const wallFootZ = COACH_WALL_PLANE_Z + 0.60 * hScale;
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
    if (posture === 'wall') z = wallFootZ;
    let pitch = f.pitch || 0;
    if (f.mode === 'floor') pitch = 0;
    else if (f.mode === 'floor_toe') pitch = clamp(pitch, -1.25, -0.75);
    const minCornerH = -lowestFootCornerLocalY(pitch) * hScale;
    let soleY = 0;
    let ankleY = minCornerH;

    if (f.mode === 'swing') {
      soleY = Math.max(0, f.y * hScale);
      ankleY = soleY + minCornerH;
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
      if (ft.mode === 'floor') {
        const dx = ft.x - (pelvisX + ft.sideSign * hipHalf);
        const dz = ft.z - pelvisZ;
        const horiz2 = dx * dx + dz * dz;
        const maxDy = Math.sqrt(Math.max(0.04, maxLegReach * maxLegReach - horiz2));
        pelvisY = posture==='wall'?ft.ankleY+maxDy:Math.min(pelvisY,ft.ankleY+maxDy);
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
    const spread=sample.clipId==='band-seated'?.06+.32*rig.bandTension:0;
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
  const shoulderL = vecAdd(chestPos, quatRotateVec(chestWorldQ, [-shHalf, 0, 0]));
  const shoulderR = vecAdd(chestPos, quatRotateVec(chestWorldQ, [shHalf, 0, 0]));

  let armL, armR;
  let wallContactErrorL = 0, wallContactErrorR = 0;
  let floorHandErrorL = 0, floorHandErrorR = 0;

  if (posture === 'wall') {
    // 两掌沿连续弧线靠墙、离墙，肘部由同一骨链解算，避免在半程突然换姿势。
    let join = clamp(Math.min(sample.tSec / 8, (46 - sample.tSec) / 4));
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
      const target=vecAdd(chestPos,quatRotateVec(chestWorldQ,vecScale(local,hScale)));
      const pole=quatRotateVec(chestWorldQ,[side*.42,-1,.11]);
      const ik=solve2Bone3D(shoulder,target,upperArm,forearm,pole);
      const handQ=quatMul(chestWorldQ,wristQ);
      const palm=vecAdd(ik.end,quatRotateVec(handQ,[0,-.055*hScale,-.01*hScale]));
      return {shoulder,elbow:ik.mid,wrist:ik.end,palm,handQ,ikMode:'gesture',reachError:ik.reachError};
    };
    armL=resolveGesture(-1,shoulderL,rig.gestureL,rig.wristLQuat);
    armR=resolveGesture(1,shoulderR,rig.gestureR,rig.wristRQuat);
  } else if(sample.clipId==='band-seated') {
    // 掌根随大腿近端走，指尖停在环带之前。肘部向后微张，避开身体两侧。
    const restOnThigh=(side,shoulder,leg)=>{
      const axis=vecSub(leg.knee,leg.hip);
      const wrist=vecAdd(leg.hip,vecScale(axis,.225));
      wrist[0]+=side*.021*hScale;
      wrist[1]+=1.09*kneeRadius+.024*hScale;
      const ik=solve2Bone3D(shoulder,wrist,upperArm,forearm,[side*.58,-.4,.77]);
      const yaw=-Math.atan2(axis[0],-axis[2])*.45;
      const pitch=Math.PI/2+Math.asin(clamp(axis[1]/thighLen,-1,1))-.13;
      const handQ=quatMul([0,Math.sin(yaw/2),0,Math.cos(yaw/2)],
        [Math.sin(pitch/2),0,0,Math.cos(pitch/2)]);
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
    const grip=sample.clipId==='band-open'||sample.clipId==='band-rotation';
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

  // Low-band face clearance (D_band safety metric)
  let bandFaceClearanceM = Infinity;
  if (support.leftHand === 'band' && support.rightHand === 'band') {
    const midBand = vecScale(vecAdd(armL.palm, armR.palm), 0.5);
    const sag = mix(0.16, 0.008, clamp(rig.bandTension, 0, 1)) * hScale;
    midBand[1] -= sag;
    bandFaceClearanceM = Math.min(
      vecLen(vecSub(armL.palm, facePos)),
      vecLen(vecSub(armR.palm, facePos)),
      vecLen(vecSub(midBand, facePos))
    );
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
    bandTension: rig.bandTension,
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

  for (const st of scales) {
    for (const mirrored of mirroredValues) {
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
        if (!m.withinBounds) violations++;
      }
    }
  }

  return {
    clipId: clip.clipId,
    totalFrames,
    violations,
    pass: violations === 0,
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

function buildArticulatedHand(sideSign, skinMat, accentMat) {
  const wrist = new T.Group();
  wrist.name = sideSign < 0 ? 'coach_wrist_L' : 'coach_wrist_R';

  // Palm block + rounded heel of hand (flat palm pad faces local +Z/-Z cleanly for wall/floor contact)
  const palmMesh = new T.Mesh(new T.SphereGeometry(1, 16, 12), skinMat);
  palmMesh.scale.set(.037,.051,.019);
  palmMesh.position.set(0, -0.038, 0);
  palmMesh.castShadow = true;
  wrist.add(palmMesh);

  // Subtle wristband marker so wrist angle is clearly readable at 2m!
  const band = new T.Mesh(new T.CylinderGeometry(0.030, 0.028, 0.024, 12), accentMat);
  band.position.set(0, 0.008, 0);
  wrist.add(band);

  // Articulated Opposable Thumb (2-segment)
  const thumbRoot = new T.Group();
  thumbRoot.position.set(-sideSign * 0.032, -0.026, -0.010);
  const thumbProx = new T.Mesh(new T.CylinderGeometry(0.010, 0.009, 0.034, 8), skinMat);
  thumbProx.position.set(0, -0.017, 0);
  thumbRoot.add(thumbProx);
  const thumbTipPivot = new T.Group();
  thumbTipPivot.position.set(0, -0.034, 0);
  const thumbDist = new T.Mesh(new T.CylinderGeometry(0.0085, 0.007, 0.026, 8), skinMat);
  thumbDist.position.set(0, -0.013, 0);
  thumbTipPivot.add(thumbDist);
  thumbRoot.add(thumbTipPivot);
  wrist.add(thumbRoot);

  // Grouped Articulated Fingers: index, middle, ring+pinky
  const makeFingerGroup = (xOff, width, len1, len2) => {
    const proxPivot = new T.Group();
    proxPivot.position.set(xOff, -0.074, 0);
    const seg1 = new T.Mesh(new T.CapsuleGeometry(.008, len1-.009, 4, 9), skinMat);
    seg1.scale.x=width/.016;
    seg1.position.set(0, -len1 * 0.5, 0);
    proxPivot.add(seg1);
    const distPivot = new T.Group();
    distPivot.position.set(0, -len1, 0);
    const seg2 = new T.Mesh(new T.CapsuleGeometry(.007, len2-.009, 4, 9), skinMat);
    seg2.scale.x=width/.016;
    seg2.position.set(0, -len2 * 0.5, 0);
    distPivot.add(seg2);
    proxPivot.add(distPivot);
    wrist.add(proxPivot);
    return { proxPivot, distPivot };
  };

  const indexFinger = makeFingerGroup(-sideSign * 0.022, 0.016, 0.034, 0.026);
  const middleFinger = makeFingerGroup(-sideSign * 0.003, 0.017, 0.038, 0.028);
  const ringPinky = makeFingerGroup(sideSign * 0.019, 0.026, 0.032, 0.024);

  // Grip ring socket anchored cleanly inside palm between opposable thumb and fingers (E_ring)
  const ringSocket = new T.Group();
  ringSocket.position.set(-sideSign * 0.004, -0.064, -0.030);
  wrist.add(ringSocket);

  return {
    wrist,
    thumbRoot,
    thumbTipPivot,
    indexFinger,
    middleFinger,
    ringPinky,
    ringSocket,
    sideSign
  };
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
    this._geometries = [];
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
  }

  _buildProps() {
    // 1. Anchored Resistance Band (D_band prototype: 16-segment catenary curve between palm anchors)
    this.bandGroup = new T.Group();
    this.bandGroup.visible = false;
    this.bandSegments = [];
    const segGeo = new T.CylinderGeometry(0.011, 0.011, 1, 8);
    this._geometries.push(segGeo);
    for (let i = 0; i < 16; i++) {
      const m = new T.Mesh(segGeo, this.bandMat);
      m.position.set(0, 0.9, 0);
      m.scale.setScalar(0.001);
      m.castShadow = true;
      this.bandGroup.add(m);
      this.bandSegments.push(m);
    }
    this.root.add(this.bandGroup);
    // 环带沿双腿上方的两个半圆和两段直线闭合。复用顶点，始终随大腿运动。
    const belt=new T.BufferGeometry(), idx=[], colors=[];
    const weave=['#be532b','#ffa557','#ffad5f','#d36631'].map(c=>new T.Color(c));
    belt.setAttribute('position',new T.BufferAttribute(new Float32Array(26*4*3),3));
    for(let i=0;i<26;i++){
      for(const c of weave)colors.push(c.r,c.g,c.b);
      for(let j=0;j<3;j++){
        const a=i*4+j,b=(a+4)%104;idx.push(a,a+1,b,b,a+1,b+1);
      }
    }
    belt.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    belt.setIndex(idx);this._geometries.push(belt);
    this.loopBand=new T.Mesh(belt,this._trackMat(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    this.loopBand.frustumCulled=false;this.loopBand.visible=false;this.root.add(this.loopBand);

    // 2. Elastic Grip Ring (E_ring prototype: mounts in active palm socket & deforms with squeeze!)
    this.ringMesh = new T.Mesh(new T.TorusGeometry(0.036, 0.0095, 12, 24), this.ringMat);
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
    if(armData.ikMode==='floor')hand.wrist.position.y-=.019*hScale;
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

    const s = hand.sideSign;
    const c = clamp(curl, 0, 1);
    const th = clamp(thumbOppose, 0, 1);

    // 绕腕部局部 X 轴向掌心收拢，第二指节包住带面。
    const proxAngle = -c * (armData.grip?1.49:1.12);
    const distAngle = -c * (armData.grip?1.69:.95);
    for (const fg of [hand.indexFinger, hand.middleFinger, hand.ringPinky]) {
      fg.proxPivot.rotation.set(proxAngle, 0, 0);
      fg.distPivot.rotation.set(distAngle, 0, 0);
    }
    // Thumb opposes across palm toward index/middle pads
    if(armData.grip){
      hand.thumbRoot.rotation.set(-1.21*th,0,s*.19);
      hand.thumbTipPivot.rotation.set(.52,0,s*.54);
    }else{
      hand.thumbRoot.rotation.set(-th * 0.62, s * (0.28 + th * 0.58), s * (0.24 - th * 0.42));
      hand.thumbTipPivot.rotation.set(-th * 0.55, 0, 0);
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
    if(!soft && sample.posture!=='wall' && !sample.posture.startsWith('floor')){
      this.torsoNode.scale.z*=1+.012*Math.sin(sample.tSec*1.5);
      this.headNode.rotation.x+=.012*Math.sin(sample.tSec*1.5-.7);
    }

    // Gentle calm eye blink (disabled in reduced-motion / soft mode)
    const blink = soft ? 1 : 1 - 0.92 * Math.pow(Math.max(0, Math.cos(sample.tSec * 1.18 + 0.6)), 220);
    for (const eg of this.eyeGroups) eg.scale.y = blink;

    // 2. Legs & High-Contrast Feet
    const rThigh = 0.068 * hScale * mix(1, bWidth, 0.5);
    const rShin = 0.052 * hScale * mix(1, bWidth, 0.4);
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
    orientLimbSegment(this.upperArmL.mesh, kin.armL.shoulder, kin.armL.elbow, rArm, rArm);
    orientLimbSegment(this.upperArmR.mesh, kin.armR.shoulder, kin.armR.elbow, rArm, rArm);
    orientLimbSegment(this.forearmL.mesh, kin.armL.elbow, kin.armL.wrist, rFore, rFore);
    orientLimbSegment(this.forearmR.mesh, kin.armR.elbow, kin.armR.wrist, rFore, rFore);

    this.upperArmL.joint.position.set(...kin.armL.shoulder);
    this.upperArmL.joint.scale.setScalar(rArm * 1.22);
    this.upperArmR.joint.position.set(...kin.armR.shoulder);
    this.upperArmR.joint.scale.setScalar(rArm * 1.22);
    this.forearmL.joint.position.set(...kin.armL.elbow);
    this.forearmL.joint.scale.setScalar(rFore * 1.06);
    this.forearmR.joint.position.set(...kin.armR.elbow);
    this.forearmR.joint.scale.setScalar(rFore * 1.06);

    this._applyHandArticulation(this.handL, kin.armL, kin.fingerCurlL, kin.thumbOpposeL, hScale);
    this._applyHandArticulation(this.handR, kin.armR, kin.fingerCurlR, kin.thumbOpposeR, hScale);

    // 4. D_band Prototype Prop: Anchored Catenary Band between Left & Right Palm Anchors
    const showBand = sample.support.leftHand === 'band' && sample.support.rightHand === 'band';
    this.bandGroup.visible = showBand;
    this.loopBand.visible=sample.clipId==='band-seated';
    if(this.loopBand.visible){
      const pos=this.loopBand.geometry.attributes.position;
      for(let j=0;j<2;j++){
        const leg=j?kin.legL:kin.legR;
        // 花边和带面分别沿大腿取截面，腿张开时远近两侧不会悬空。
        for(let edge=0;edge<4;edge++){
          const along=[.865,.845,.66,.64][edge];
          const x=mix(leg.hip[0],leg.knee[0],along),y=mix(leg.hip[1],leg.knee[1],along),z=mix(leg.hip[2],leg.knee[2],along);
          const radius=rThigh*(1.005+.18*(.865-along))+(edge===0||edge===3?0:.003*hScale);
          for(let k=0;k<=12;k++){
            const a=(k/12+j)*Math.PI,i=(13*j+k)*4+edge;
            pos.setXYZ(i,x+Math.sin(a)*radius*1.07,y+Math.cos(a)*radius,z);
          }
        }
      }
      pos.needsUpdate=true;
    }
    if (showBand) {
      const p0 = kin.armL.palm;
      const p1 = kin.armR.palm;
      const tension = clamp(kin.bandTension, 0, 1);
      const sag = mix(0.16, 0.008, tension) * hScale;
      // Subtle color shift from calm sage (slack) to warm amber-teal (under gentle tension)
      this.bandMat.color.setRGB(.90+.10*tension,.235+.19*tension,.038);
      const N = this.bandSegments.length;
      let prev = p0;
      for (let i = 1; i <= N; i++) {
        const u = i / N;
        const drop = 4 * u * (1 - u) * sag;
        const cur = [
          mix(p0[0], p1[0], u),
          mix(p0[1], p1[1], u) - drop,
          mix(p0[2], p1[2], u) - 0.02 * Math.sin(u * Math.PI) * hScale
        ];
        orientLimbSegment(this.bandSegments[i - 1], prev, cur, 1.0, 0.35);
        prev = cur;
      }
    }

    // 5. E_ring Prototype Prop: Deformable Elastic Grip Ring inside Active Palm Socket
    const showRing = kin.ringRigSide === 'left' || kin.ringRigSide === 'right';
    this.ringMesh.visible = showRing;
    if (showRing) {
      const targetHand = kin.ringRigSide === 'left' ? this.handL : this.handR;
      if (this.ringMesh.parent !== targetHand.ringSocket) {
        targetHand.ringSocket.add(this.ringMesh);
      }
      const sq = clamp(kin.ringSqueeze, 0, 1);
      // Volume-preserving elliptical squeeze matching finger closure & full round release
      this.ringMesh.position.set(0, 0, 0);
      this.ringMesh.rotation.set(-.16, .15, 0);
      this.ringMesh.scale.set(1 + 0.16 * sq, 1 - 0.28 * sq, 1.0);
    } else if (this.ringMesh.parent !== this.root) {
      this.root.add(this.ringMesh);
      this.ringMesh.position.set(0, 0.9, 0);
      this.ringMesh.scale.setScalar(0.001);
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
    this.root.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
    });
    for (const g of this._geometries) g.dispose();
    for (const m of this._materials) m.dispose();
    this._geometries.length = 0;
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
  backSlat.position.set(0, COACH_CHAIR_SEAT_Y + 0.36, 0.235);
  chair.add(backSlat);

  return chair;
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

    this.resize();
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
    if (p === 'seated_band') {
      // 固定在稍高的三分之四正面，手掌、环带和脚底都要留在上下操作条之间。
      const ds = Math.max(baseDist*.89,horizDist*.92);
      this.camera.position.set(.71*hScale,1.64*hScale,-ds);
      this.camera.lookAt(0,.63*hScale,-.11*hScale);
    } else if (p === 'front_seated' || p === 'seated_ring_inset') {
      // Angled front-3/4 so head, all 4 wheel-less chair legs & both flat shoe soles sit 100% clear of chrome
      const ds = Math.max(baseDist * 0.90, horizDist * 0.92);
      this.camera.position.set(0.76 * hScale, 0.98 * hScale, -ds);
      this.camera.lookAt(0, 0.64 * hScale, -0.05);
    } else if (p === 'front_calm') {
      this.camera.position.set(.12*hScale,1.02*hScale,-d*1.02);
      this.camera.lookAt(0,.873*hScale,0);
    } else if (p === 'side_front_wall') {
      // Camera sits strictly on the OPEN coach side of COACH_WALL_PLANE_Z (-0.64m) looking oblique-side:
      // keeps head crown ndcTopY <= 0.82 (never clipped!) AND shoe soles clear above bottom bar!
      const dw = Math.max(3.98 * hScale, horizDist * 1.02);
      this.camera.position.set(dw * 0.92, 1.04 * hScale, 0.34 * dw);
      this.camera.lookAt(0, 0.88 * hScale, COACH_WALL_PLANE_Z * 0.48);
    } else if (p === 'side_floor') {
      // Fixed oblique side angle framing BOTH upright standing prep/exit (topNDC <= 0.85) AND floor mat pushup cleanly!
      const df = Math.max(3.78 * hScale, horizDist * 1.13);
      this.camera.position.set(df * 0.94, 1.15 * hScale, -df * 0.24);
      this.camera.lookAt(0, 0.53 * hScale, .18*hScale);
    } else {
      // front_standing / front_band: straight-on fixed mirror view at 74% figure height with full head & sole margin
      this.camera.position.set(0, 0.94 * hScale, -d);
      this.camera.lookAt(0, 0.84 * hScale, 0);
    }
    this.camera.updateProjectionMatrix();
  }

  resize() {
    if (this.disposed || !this.renderer || !this.canvas) return;
    const w = Math.max(1, this.canvas.clientWidth || this.canvas.width || 640);
    const h = Math.max(1, this.canvas.clientHeight || this.canvas.height || 360);
    this.renderer.setPixelRatio(Math.min(1.6,Math.sqrt(2150000/(w*h)),typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this._updateCamera();
  }

  /**
   * Render a sampled pose frame. Automatically toggles chair / solid wall visibility
   * and renders optional hand close-up inset ONLY for E_ring when viewport is wide enough.
   */
  renderSample(sample, opts = {}) {
    if (this.disposed || !this.renderer) return null;
    const posture = sample.posture || 'standing';
    this.chair.visible = posture === 'seated';
    this.wallGroup.visible = posture === 'wall';

    const kin = this.rig.applySample(sample, opts);

    // Position soft ground shadow under pelvis X/Z
    this.contactShadow.position.set(kin.pelvisPos[0], 0.002, kin.pelvisPos[2]);
    this.contactShadow.scale.set(posture==='seated'?1.2:.98,posture.startsWith('floor')?2:1,1);
    for(let side=0;side<2;side++){
      const leg=side?kin.legR:kin.legL,shadow=this.footShadows[side];
      shadow.position.set(leg.ankle[0],.0025,leg.ankle[2]-.04);
      shadow.material.uniforms.alpha.value=.57*clamp(1-leg.soleY*5);
    }

    const w = Math.max(1, this.canvas.clientWidth || this.canvas.width || 640);
    const h = Math.max(1, this.canvas.clientHeight || this.canvas.height || 360);

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.render(this.scene, this.camera);

    // E_ring auxiliary close-up hand inset (automatically hidden on narrow windows < 760px per 04-休息跟练.md 3.4!)
    const showInset = this.cameraPreset === 'seated_ring_inset' && w >= 760 && h >= 440 && !opts.hideInset;
    if (showInset) {
      const ringPos = this.rig.getActiveRingWorldPos();
      if (ringPos) {
        const insetSize = Math.round(Math.min(w * 0.24, h * 0.30, 220));
        const pad = 18;
        const ix = w - insetSize - pad;
        const iy = pad + 84;
        this.insetCamera.aspect = 1;
        const offset=_vA.set(kin.ringRigSide==='left'?-.086:.086,.035,-.27);
        offset.applyQuaternion((kin.ringRigSide==='left'?this.rig.handL:this.rig.handR).wrist.quaternion);
        this.insetCamera.position.copy(ringPos).add(offset);
        this.insetCamera.lookAt(ringPos);
        this.insetCamera.updateProjectionMatrix();

        this.renderer.setScissorTest(true);
        this.renderer.setScissor(ix, iy, insetSize, insetSize);
        this.renderer.setViewport(ix, iy, insetSize, insetSize);
        this.renderer.clearDepth();
        this.renderer.render(this.scene, this.insetCamera);
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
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
