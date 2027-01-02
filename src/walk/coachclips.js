// SPDX-License-Identifier: MPL-2.0
// Forestime v1.29 — Rest Coaching Clip Catalog, Clinical Review Gate & Pure-JS SLERP Pose Sampler.
// Zero DOM / Zero Three.js dependency so it runs identically in browser WebView2 and Node.js unit tests.
// CRITICAL SAFETY INVARIANT (V32): ALL clips ship with reviewStatus: "unreviewed" until a qualified
// exercise clinician signs off and records approvedSignature === motionSignature.

import { makeBrocade, fullBrocade, brocadePose } from './brocade.js';
import { shapeTrack,formTrack,groundedAt,stepEdges,atTaiChi,softenHold } from './calmflow.js';
import { makeShortLessons } from './coachshort.js';
import { makeBandSeries } from './coachbands.js';
import { makePracticeSeries, refreshPractice } from './coachpractice.js';

export const COACH_SAFETY_NOTICE = Object.freeze({
  preStart: '周围留出空间，按舒适幅度活动，不必跟足次数。可以只休息。',
  chairWarning: '坐姿跟练需要稳固且不带轮子的椅子；若只有带轮办公椅，请直接选择普通休息或站起来走一走。',
  stopSignals: '如出现疼痛、胸部不适、眩晕或异常气短，请立即停止；若不适持续或较重，请及时寻求专业医疗帮助。',
  disclaimer: '林间跟练仅播放示范动画，不诊断、不评估姿势、不开具运动处方；无打卡评分与种树奖励。',
  unreviewedGateTitle: '三维跟练动作尚待专业复核',
  unreviewedGateBody: '当前版本的跟练片段均处于「未审核」状态，正式入口默认不播放未经运动专业人员核对的动作演示。你可以直接站起来走一走、喝口水，或查看下方的安全轻休息提示。',
  plainRestFallback: '站起来走一走，喝口水，看看远处放松眼睛。',
  finishMessage: '示范结束，接下来自己休息。',
  pauseClipNotice: '示范已暂停 · 可自然放松 · 休息仍在计时',
  pauseRestNotice: '休息与示范均已暂停 · 恢复休息后请先确认就位再继续示范',
  shortenedNotice: '剩余休息时间已不足当前片段，已安全收势并返回普通休息。',
  staticFallbackNotice: '当前以静态图文模式展示，不影响休息倒计时与提醒。'
});

export const STATIC_GENTLE_REST_CARDS = Object.freeze([
  Object.freeze({
    id: 'rest-walk-water',
    title: '起身走几步，喝口温水',
    body: '离开屏幕走动一会儿，舒缓久坐疲劳，不需要完成任何动作次数。',
    tag: '普通休息'
  }),
  Object.freeze({
    id: 'rest-eyes-far',
    title: '远眺窗外 20 秒',
    body: '把视线从屏幕移向远处景物，轻眨双眼，让肩颈自然下沉放松。',
    tag: '眼部放松'
  }),
  Object.freeze({
    id: 'rest-breath',
    title: '轻柔慢呼吸',
    body: '以舒适自然的节奏吸气与呼气，无需刻意憋气或大幅伸展；随时可结束。',
    tag: '放松呼吸'
  })
]);

export const COACH_CATEGORIES = Object.freeze({
  A_seated:   Object.freeze({ id: 'A_seated',   label: '坐着舒展',       tier: 'core',       primary: true,  requiresPerSessionConfirm: false }),
  B_standing: Object.freeze({ id: 'B_standing', label: '原地轻活动',     tier: 'core',       primary: true,  requiresPerSessionConfirm: false }),
  C_wall:     Object.freeze({ id: 'C_wall',     label: '墙面练习',       tier: 'wall_trial', primary: false, requiresPerSessionConfirm: true  }),
  D_band:     Object.freeze({ id: 'D_band',     label: '弹力带（样片）', tier: 'prototype',  primary: false, requiresPerSessionConfirm: true  }),
  E_ring:     Object.freeze({ id: 'E_ring',     label: '握力圈（样片）', tier: 'prototype',  primary: false, requiresPerSessionConfirm: true  }),
  F_floor:    Object.freeze({ id: 'F_floor',    label: '地面俯卧撑（样片）', tier: 'prototype', primary: false, requiresPerSessionConfirm: true }),
  G_practice: Object.freeze({id:'G_practice',label:'徒手手选示意',tier:'prototype',primary:false,requiresPerSessionConfirm:true}),
  G_calm:     Object.freeze({ id: 'G_calm',     label: '太极、八段锦与站桩', tier: 'calm', primary: false, requiresPerSessionConfirm: true })
});

// ============================================================================
// 1. Pure-JS Math & Quaternion SLERP (Absolute Clip Time Sampling, Zero Drift)
// ============================================================================

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smoothStep = t => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};

// Euler XYZ -> unit quaternion [x, y, z, w]
export function eulerXYZToQuat(rx, ry, rz) {
  const c1 = Math.cos(rx * 0.5), s1 = Math.sin(rx * 0.5);
  const c2 = Math.cos(ry * 0.5), s2 = Math.sin(ry * 0.5);
  const c3 = Math.cos(rz * 0.5), s3 = Math.sin(rz * 0.5);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3
  ];
}

// Shortest-arc Spherical Linear Interpolation (SLERP) between two unit quaternions
export function slerpQuat(qa, qb, t) {
  let ax = qa[0], ay = qa[1], az = qa[2], aw = qa[3];
  let bx = qb[0], by = qb[1], bz = qb[2], bw = qb[3];
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    const z = az + (bz - az) * t;
    const w = aw + (bw - aw) * t;
    const inv = 1 / (Math.hypot(x, y, z, w) || 1);
    return [x * inv, y * inv, z * inv, w * inv];
  }
  const theta0 = Math.acos(clamp(dot, -1, 1));
  const sin0 = Math.sin(theta0);
  const s0 = Math.sin((1 - t) * theta0) / sin0;
  const s1 = Math.sin(t * theta0) / sin0;
  return [ax * s0 + bx * s1, ay * s0 + by * s1, az * s0 + bz * s1, aw * s0 + bw * s1];
}

// ============================================================================
// 2. Single-Source Side / Mirror Resolver (V33)
//    Drives visual 3D rig limb mapping, screen caption, AND optional audio pan
//    from ONE canonical variable so "你的左侧" can NEVER contradict the visual!
// ============================================================================

export function resolveSideState(userSide = 'both', mirrored = true) {
  const m = mirrored !== false;
  if (userSide === 'left') {
    // Camera sits at -Z looking +Z; coach faces -Z toward viewer.
    // Coach anatomical right (+X) projects to VIEWER'S LEFT on screen!
    const rigSide = m ? 'right' : 'left';
    const screenSide = m ? 'left' : 'right';
    return Object.freeze({
      userSide: 'left',
      mirrored: m,
      rigSide,
      screenSide,
      userLabel: '你的左侧',
      screenHint: m ? '镜像 · 跟随画面左侧' : '非镜像 · 教练同侧在画面右侧',
      captionPrefix: '你的左侧',
      audioCueLabel: '你的左侧',
      audioPan: -0.45
    });
  }
  if (userSide === 'right') {
    const rigSide = m ? 'left' : 'right';
    const screenSide = m ? 'right' : 'left';
    return Object.freeze({
      userSide: 'right',
      mirrored: m,
      rigSide,
      screenSide,
      userLabel: '你的右侧',
      screenHint: m ? '镜像 · 跟随画面右侧' : '非镜像 · 教练同侧在画面左侧',
      captionPrefix: '你的右侧',
      audioCueLabel: '你的右侧',
      audioPan: 0.45
    });
  }
  return Object.freeze({
    userSide: 'both',
    mirrored: m,
    rigSide: 'both',
    screenSide: 'both',
    userLabel: '双侧',
    screenHint: m ? '镜像示范' : '非镜像示范',
    captionPrefix: '',
    audioCueLabel: '',
    audioPan: 0
  });
}

export function formatSideCaption(baseCaption, userSide, mirrored = true) {
  const side = resolveSideState(userSide, mirrored);
  if (side.userSide === 'both') return baseCaption;
  const suffix = side.mirrored ? '' : `（${side.screenHint}）`;
  if (baseCaption.includes(side.userLabel)) return `${baseCaption}${suffix}`;
  return `${side.userLabel} · ${baseCaption}${suffix}`;
}

// ============================================================================
// 3. Deterministic Motion Signature (FNV-1a 64-bit hex pair) for V32 Re-Review
// ============================================================================

function stableSerialize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableSerialize).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + stableSerialize(value[k])).join(',') + '}';
}

export function computeMotionSignature(clip) {
  const payload = stableSerialize({
    clipId: clip.clipId,
    version: clip.version,
    category: clip.category,
    posture: clip.posture,
    equipment: clip.equipment,
    prepSec: clip.prepSec,
    activeSec: clip.activeSec,
    exitSec: clip.exitSec,
    minRestSec: clip.minRestSec,
    sideLogic: clip.sideLogic,
    supportEvents: clip.supportEvents,
    keyframes: clip.keyframes
  });
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

// ============================================================================
// 4. Neutral Base Pose & Keyframe Helpers
//    All authored poses are defined in USER perspective (userL = user's left,
//    userR = user's right) and projected onto anatomical rig L/R via
//    resolveSideState(userSide, mirrored) at sampling time!
// ============================================================================

export function neutralPose() {
  return {
    posture: 'standing',
    pelvisPos: [0, 0.945, 0],        // [x, y, z] in meters (standing hip height)
    pelvisRot: [0, 0, 0],            // [rx, ry, rz] Euler XYZ radians
    spineRot: [0, 0, 0],
    chestRot: [0, 0, 0],
    headRot: [0, 0, 0],
    // User-left and user-right arm rotations [rx, ry, rz] + elbow/wrist/hand curl
    armL: [-0.06, 0, -0.14],
    armR: [-0.06, 0, 0.14],
    elbowL: [0.18, 0, 0],
    elbowR: [0.18, 0, 0],
    wristL: [0, 0, 0],
    wristR: [0, 0, 0],
    fingerCurlL: 0.14,               // 0 = open straight fingers, 1 = full grip
    fingerCurlR: 0.14,
    thumbOpposeL: 0.15,              // 0 = relaxed side, 1 = opposable grip
    thumbOpposeR: 0.15,
    // Foot targets in world meters (relative to center [0,0,0], facing -Z)
    // x < 0 is anatomical left (user right when mirrored); authored here in user space:
    // footL is user's left foot target [lateralOut, liftY, fwdZ, pitchRad, contactMode]
    // contactMode: 'floor' | 'toe_roll' | 'heel_pivot' | 'swing' | 'floor_toe'
    footL: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' },
    footR: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' },
    // Optional hand IK targets in world space (for wall pushup / floor pushup)
    handIKMode: 'none',              // 'none' | 'wall' | 'floor'
    handWallY: 1.24,                 // height of palms on wall plane
    handWallSpread: 0.25,            // half-width between palms
    handFloorSpread: 0.26,
    handFloorZ: -0.42,
    // Prop parameters
    bandTension: 0,                  // 0 = slack droop, 1 = controlled tension
    ringSqueeze: 0,                  // 0 = fully released circle, 1 = gentle squeeze oval
    ringHandUserSide: 'none'         // 'none' | 'left' | 'right'
  };
}

function makePose(overrides) {
  const base = neutralPose();
  const out = { ...base, ...overrides };
  out.pelvisPos = [...(overrides.pelvisPos || base.pelvisPos)];
  out.pelvisRot = [...(overrides.pelvisRot || base.pelvisRot)];
  out.spineRot = [...(overrides.spineRot || base.spineRot)];
  out.chestRot = [...(overrides.chestRot || base.chestRot)];
  out.headRot = [...(overrides.headRot || base.headRot)];
  out.armL = [...(overrides.armL || base.armL)];
  out.armR = [...(overrides.armR || base.armR)];
  out.elbowL = [...(overrides.elbowL || base.elbowL)];
  out.elbowR = [...(overrides.elbowR || base.elbowR)];
  out.wristL = [...(overrides.wristL || base.wristL)];
  out.wristR = [...(overrides.wristR || base.wristR)];
  out.footL = { ...base.footL, ...(overrides.footL || {}) };
  out.footR = { ...base.footR, ...(overrides.footR || {}) };
  return out;
}

const SEATED_BASE = Object.freeze({
  posture: 'seated',
  pelvisPos: [0, 0.535, 0.02],
  pelvisRot: [0, 0, 0],
  spineRot: [0.02, 0, 0],
  chestRot: [0.02, 0, 0],
  headRot: [0, 0, 0],
  armL: [0.22, 0.08, -0.14],
  armR: [0.22, -0.08, 0.14],
  elbowL: [0.82, 0, 0],
  elbowR: [0.82, 0, 0],
  footL: { outX: 0.125, liftY: 0, fwdZ: -0.37, pitch: 0, mode: 'floor' },
  footR: { outX: 0.125, liftY: 0, fwdZ: -0.37, pitch: 0, mode: 'floor' }
});

function defaultReviewerRecord(note) {
  return Object.freeze({
    reviewed: false,
    reviewerName: null,
    credential: null,
    reviewedAt: null,
    approvedSignature: null,
    checklistVersion: 'v1.29-B02',
    notes: note || '尚未经合资格运动专业人员人工复核；正式入口默认关闭。'
  });
}

// ============================================================================
// 5. Complete Clip Definitions (A_seated, B_standing, C_wall, D_band, E_ring, F_floor)
// ============================================================================

function finalizeClip(raw) {
  const durationSec = raw.prepSec + raw.activeSec + raw.exitSec;
  const clip = {
    ...raw,
    durationSec,
    minRestSec: raw.minRestSec ?? durationSec,
    reviewStatus: raw.reviewStatus || 'unreviewed',
    phases: Object.freeze({
      prep: Object.freeze([0, raw.prepSec]),
      active: Object.freeze([raw.prepSec, raw.prepSec + raw.activeSec]),
      exit: Object.freeze([raw.prepSec + raw.activeSec, durationSec])
    })
  };
  clip.motionSignature = computeMotionSignature(clip);
  return Object.freeze(clip);
}

const RAW_CLIPS = [
  // --------------------------------------------------------------------------
  // A1: 坐姿轻柔开肩展胸 (A_seated, 8 + 24 + 8 = 40s)
  // --------------------------------------------------------------------------
  {
    clipId: 'seated-chest-open',
    version: '1.0.0',
    title: '坐姿轻柔开肩展胸',
    shortLabel: '坐姿开肩',
    category: 'A_seated',
    categoryLabel: '坐着舒展',
    tier: 'core',
    prototypeOnly: false,
    posture: 'seated',
    cameraPreset: 'front_seated',
    spaceHint: '稳固无轮座椅，双臂两侧留出舒适展开空间',
    supportHint: '稳定无轮椅面 + 双脚平踏地面',
    prerequisites: [
      '使用稳固且不带轮子的椅子，背部自然立直、不靠滑轮借力',
      '双脚平踏地面，肩胸无近期急性疼痛或不适',
      '可按自己舒适幅度微调，不必勉强向后拉扯'
    ],
    equipment: ['wheelless_chair'],
    equipmentChecks: [
      '确认椅子稳固且没有滚轮（仅有滚轮椅时请跳过坐姿跟练）',
      '确认双脚可平稳踏在地面，双臂两侧无杂物碰撞'
    ],
    requiresPerSessionConfirm: false,
    watchFirstRecommended: false,
    prepSec: 8,
    activeSec: 24,
    exitSec: 8,
    minRestSec: 40,
    safeStopHints: '随时可停：慢慢放下双臂回到大腿上，自然呼吸。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0, endSec: 40, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { shoulderFlexMax: 55, shoulderAbdMax: 65, elbowFlexMax: 95, spineExtMax: 10 },
    alternative: {
      clipId: 'stand-shoulder-rolls',
      label: '站姿小幅肩部舒展 / 普通休息',
      guidance: '若只有带轮办公椅或不想坐着，可直接起身慢走或切回普通休息。'
    },
    sourceRef: {
      title: 'Sitting Exercises — Chest Stretch & Upper Body Mobility',
      organization: 'NHS / University Hospitals Sussex',
      url: 'https://www.nhs.uk/live-well/exercise/sitting-exercises/',
      secondaryUrl: 'https://www.uhsussex.nhs.uk/resources/chair-exercises-with-seated-arm-exercises/',
      note: '仅作动作类型与安全说明参考，非医学处方；需人工临床复核后方可上架。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & keyframe animation',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord(),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 准备坐稳',
        caption: '坐在稳固的无滚轮座椅上 · 双脚平踏地面',
        subCaption: '肩部自然下沉 · 可随时停',
        audioCue: '准备坐稳，双脚平放地面',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 8, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 轻柔起手',
        caption: '双肘微屈 · 准备轻柔打开肩胸',
        subCaption: '保持自然呼吸 · 不耸肩',
        audioCue: '慢慢打开双肩',
        pose: makePose({ ...SEATED_BASE, armL: [0.35, 0.14, -0.32], armR: [0.35, -0.14, 0.32], elbowL: [0.95, 0, 0], elbowR: [0.95, 0, 0], fingerCurlL: 0.08, fingerCurlR: 0.08 })
      },
      {
        t: 14, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '3. 舒适展胸（第 1 组）',
        caption: '舒适幅度展开双肩 · 掌心朝前',
        subCaption: '不憋气 · 感觉温和舒展即可',
        audioCue: '停顿呼吸，舒适展开',
        pose: makePose({ ...SEATED_BASE, spineRot: [0.06, 0, 0], chestRot: [0.09, 0, 0], headRot: [0.04, 0, 0], armL: [0.18, 0.35, -0.80], armR: [0.18, -0.35, 0.80], elbowL: [0.56, 0, 0], elbowR: [0.56, 0, 0], fingerCurlL: 0.04, fingerCurlR: 0.04 })
      },
      {
        t: 20, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 缓慢回正放松',
        caption: '慢慢收回双臂 · 肩颈放松下沉',
        subCaption: '中间轻停顿 · 慢慢放下',
        audioCue: '慢慢收回放松',
        pose: makePose({ ...SEATED_BASE, armL: [0.24, 0.10, -0.18], armR: [0.24, -0.10, 0.18], elbowL: [0.84, 0, 0], elbowR: [0.84, 0, 0] })
      },
      {
        t: 26, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '5. 舒适展胸（第 2 组）',
        caption: '再次轻柔展胸 · 保持顺畅呼吸',
        subCaption: '不必勉强幅度 · 可随时停',
        audioCue: '再次轻柔打开双肩',
        pose: makePose({ ...SEATED_BASE, spineRot: [0.06, 0, 0], chestRot: [0.09, 0, 0], headRot: [0.04, 0, 0], armL: [0.18, 0.35, -0.80], armR: [0.18, -0.35, 0.80], elbowL: [0.56, 0, 0], elbowR: [0.56, 0, 0], fingerCurlL: 0.04, fingerCurlR: 0.04 })
      },
      {
        t: 32, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 慢慢放下收势',
        caption: '慢慢放下 · 双手轻放回大腿',
        subCaption: '恢复自然坐姿 · 接下来自由休息',
        audioCue: '慢慢放下，结束本次示范',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 40, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 稳定结束',
        caption: '示范结束 · 接下来自己休息',
        subCaption: '可以喝口水或远眺窗外',
        audioCue: '',
        pose: makePose({ ...SEATED_BASE })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // A2: 坐姿脚跟脚尖交替 (A_seated, 8 + 24 + 8 = 40s)
  // --------------------------------------------------------------------------
  {
    clipId: 'seated-heel-toe',
    version: '1.0.0',
    title: '坐姿脚跟脚尖交替',
    shortLabel: '坐姿踮脚',
    category: 'A_seated',
    categoryLabel: '坐着舒展',
    tier: 'core',
    prototypeOnly: false,
    posture: 'seated',
    cameraPreset: 'front_seated',
    spaceHint: '稳固无轮座椅，前方留出小腿与双脚活动空间',
    supportHint: '稳定无轮椅面 + 双手轻放膝侧或椅边',
    prerequisites: [
      '使用稳固不带轮子的椅子，双脚能平踏地面',
      '踝关节与小腿无近期拉伤或疼痛'
    ],
    equipment: ['wheelless_chair'],
    equipmentChecks: [
      '确认椅子稳固无滚轮，双脚平放地面无滑动',
      '脚下无电线或杂物绊脚'
    ],
    requiresPerSessionConfirm: false,
    watchFirstRecommended: false,
    prepSec: 8,
    activeSec: 24,
    exitSec: 8,
    minRestSec: 40,
    safeStopHints: '随时可停：双脚平放回地面即可。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'alternating',
      canonicalSideSequence: ['both', 'left', 'right', 'both']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 8,  leftFoot: 'floor',      rightFoot: 'floor',      leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: [] },
      { startSec: 8,  endSec: 16, leftFoot: 'toe_roll',   rightFoot: 'floor',      leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: ['toe_roll'] },
      { startSec: 16, endSec: 24, leftFoot: 'floor',      rightFoot: 'toe_roll',   leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: ['toe_roll'] },
      { startSec: 24, endSec: 32, leftFoot: 'heel_pivot', rightFoot: 'heel_pivot', leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: ['heel_pivot'] },
      { startSec: 32, endSec: 40, leftFoot: 'floor',      rightFoot: 'floor',      leftHand: 'free', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { anklePlantarMax: 24, ankleDorsiMax: 18, kneeFlexMax: 98 },
    alternative: {
      clipId: 'seated-chest-open',
      label: '坐姿开肩展胸 / 普通休息',
      guidance: '若下肢不适，可直接改选上肢放松或普通休息。'
    },
    sourceRef: {
      title: 'Sitting Exercises — Ankle Stretch & Heel-Toe Raises',
      organization: 'NHS',
      url: 'https://www.nhs.uk/live-well/exercise/sitting-exercises/',
      note: '仅作轻活动动作结构参考；需临床复核。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & keyframe animation',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord(),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 坐稳双脚平放',
        caption: '坐在稳固的无滚轮座椅上 · 双脚平放地面',
        subCaption: '轻活动脚踝与小腿 · 可随时停',
        audioCue: '准备坐稳，双脚平放地面',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 8, phase: 'active', userSide: 'left', safeStop: true,
        staticStepTitle: '2. 抬起你的左侧脚跟',
        caption: '前掌贴地 · 轻抬脚跟',
        subCaption: '动作舒缓 · 不必用力过猛',
        audioCue: '轻抬你的左侧脚跟',
        pose: makePose({ ...SEATED_BASE, footL: { outX: 0.125, liftY: 0.045, fwdZ: -0.37, pitch: -0.32, mode: 'toe_roll' } })
      },
      {
        t: 14, phase: 'active', userSide: 'left', safeStop: true,
        staticStepTitle: '3. 左侧慢慢落回',
        caption: '慢慢放回地面 · 放松脚踝',
        subCaption: '换另一侧前轻停一拍',
        audioCue: '慢慢放下',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 18, phase: 'active', userSide: 'right', safeStop: true,
        staticStepTitle: '4. 抬起你的右侧脚跟',
        caption: '前掌贴地 · 轻抬脚跟',
        subCaption: '呼吸自然 · 可随时停',
        audioCue: '轻抬你的右侧脚跟',
        pose: makePose({ ...SEATED_BASE, footR: { outX: 0.125, liftY: 0.045, fwdZ: -0.37, pitch: -0.32, mode: 'toe_roll' } })
      },
      {
        t: 23, phase: 'active', userSide: 'right', safeStop: true,
        staticStepTitle: '5. 右侧落回',
        caption: '双脚平放回地面',
        subCaption: '准备交替轻勾脚尖',
        audioCue: '双脚平放',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 28, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 双脚脚跟落地轻勾脚尖',
        caption: '双脚脚跟稳贴地面 · 轻抬脚尖',
        subCaption: '感受小腿前侧温和舒展',
        audioCue: '双脚脚跟落地，轻抬脚尖',
        pose: makePose({
          ...SEATED_BASE,
          footL: { outX: 0.125, liftY: 0.012, fwdZ: -0.39, pitch: 0.26, mode: 'heel_pivot' },
          footR: { outX: 0.125, liftY: 0.012, fwdZ: -0.39, pitch: 0.26, mode: 'heel_pivot' }
        })
      },
      {
        t: 32, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 慢慢放下回正',
        caption: '慢慢放下 · 双脚完全贴地放松',
        subCaption: '保持平稳呼吸',
        audioCue: '慢慢放下，结束本次示范',
        pose: makePose({ ...SEATED_BASE })
      },
      {
        t: 40, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '8. 稳定结束',
        caption: '示范结束 · 接下来自己休息',
        subCaption: '可起身喝水或闭目片刻',
        audioCue: '',
        pose: makePose({ ...SEATED_BASE })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // B1: 原地慢踏步 (B_standing, 8 + 24 + 8 = 40s)
  // --------------------------------------------------------------------------
  {
    clipId: 'stand-gentle-march',
    version: '1.0.0',
    title: '原地慢踏步',
    shortLabel: '原地慢踏',
    category: 'B_standing',
    categoryLabel: '原地轻活动',
    tier: 'core',
    prototypeOnly: false,
    posture: 'standing',
    cameraPreset: 'front_standing',
    spaceHint: '站立四周留空约 1.2 米，旁有稳固桌墙可轻扶',
    supportHint: '双脚平稳地面；需要平衡时可轻扶稳固墙面/固定桌沿（勿用滚轮椅）',
    prerequisites: [
      '地面平坦防滑，周围无绊脚障碍',
      '不跳跃、不快速转头、不闭眼；保持舒适缓慢节奏',
      '如有头晕或平衡不稳，请改选坐姿或普通休息'
    ],
    equipment: ['none'],
    equipmentChecks: [
      '确认脚下平坦防滑、四周留出站立空间',
      '若需扶持，仅使用稳固墙面或固定家具，切勿扶滚轮椅'
    ],
    requiresPerSessionConfirm: false,
    watchFirstRecommended: false,
    prepSec: 8,
    activeSec: 24,
    exitSec: 8,
    minRestSec: 40,
    safeStopHints: '随时可停：双脚放平站稳，慢慢调整呼吸。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'alternating',
      canonicalSideSequence: ['both', 'left', 'right', 'left', 'right', 'both']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 8,  leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: [] },
      { startSec: 8,  endSec: 14, leftFoot: 'swing', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: ['swing_left'] },
      { startSec: 14, endSec: 20, leftFoot: 'floor', rightFoot: 'swing', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: ['swing_right'] },
      { startSec: 20, endSec: 26, leftFoot: 'swing', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: ['swing_left'] },
      { startSec: 26, endSec: 32, leftFoot: 'floor', rightFoot: 'swing', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: ['swing_right'] },
      { startSec: 32, endSec: 40, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { hipFlexMax: 42, kneeFlexMax: 65, shoulderSwingMax: 24 },
    alternative: {
      clipId: 'seated-heel-toe',
      label: '坐姿脚跟脚尖交替 / 跳过',
      guidance: '空间小或不适合站立时，可改选坐姿或直接普通休息。'
    },
    sourceRef: {
      title: 'Strength and Balance Booklet — Supported Marching on the Spot',
      organization: 'Princess Alexandra Hospital NHS Trust (PAH)',
      url: 'https://www.pah.nhs.uk/wp-content/uploads/2025/10/Strength_and_Balance_Booklet_final.pdf#page=3',
      note: '无跳跃、低幅度、慢节奏原地踏步参考；需临床复核后方可上架。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & keyframe animation',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord(),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 站稳准备',
        caption: '挪开转椅 · 双脚与肩同宽站稳',
        subCaption: '目视前方 · 旁有稳固支撑可选',
        audioCue: '请站稳准备，四周留出空间',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      },
      {
        t: 8, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 准备起步',
        caption: '重心轻移 · 准备慢抬脚',
        subCaption: '节奏舒缓 · 不跳跃 · 可随时停',
        audioCue: '开始原地慢踏步',
        pose: makePose({ pelvisPos: [0, 0.945, 0], armL: [0.04, 0, -0.15], armR: [0.04, 0, 0.15], elbowL: [0.42, 0, 0], elbowR: [0.42, 0, 0] })
      },
      {
        t: 11, phase: 'active', userSide: 'left', safeStop: false,
        staticStepTitle: '3. 慢抬你的左侧膝盖',
        caption: '慢抬脚离地少许 · 对侧手自然前摆',
        subCaption: '支撑脚稳踏地面 · 舒适高度即可',
        audioCue: '慢抬你的左侧',
        pose: makePose({
          pelvisPos: [-0.032, 0.942, 0],
          spineRot: [0, 0.04, -0.02],
          armL: [-0.22, 0, -0.16], armR: [0.34, 0, 0.16],
          elbowL: [0.48, 0, 0], elbowR: [0.64, 0, 0],
          footL: { outX: 0.115, liftY: 0.16, fwdZ: -0.06, pitch: -0.12, mode: 'swing' },
          footR: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 14, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 轻落回稳',
        caption: '慢慢放下 · 双脚站稳换另一侧',
        subCaption: '脚步轻柔 · 不赶节奏',
        audioCue: '慢慢放下',
        pose: makePose({ pelvisPos: [0, 0.945, 0], armL: [0.02, 0, -0.15], armR: [0.02, 0, 0.15], elbowL: [0.45, 0, 0], elbowR: [0.45, 0, 0] })
      },
      {
        t: 17, phase: 'active', userSide: 'right', safeStop: false,
        staticStepTitle: '5. 慢抬你的右侧膝盖',
        caption: '慢抬脚离地少许 · 保持躯干平稳',
        subCaption: '支撑脚稳踏地面 · 自然呼吸',
        audioCue: '慢抬你的右侧',
        pose: makePose({
          pelvisPos: [0.032, 0.942, 0],
          spineRot: [0, -0.04, 0.02],
          armL: [0.34, 0, -0.16], armR: [-0.22, 0, 0.16],
          elbowL: [0.64, 0, 0], elbowR: [0.48, 0, 0],
          footL: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' },
          footR: { outX: 0.115, liftY: 0.16, fwdZ: -0.06, pitch: -0.12, mode: 'swing' }
        })
      },
      {
        t: 20, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 轻落回稳',
        caption: '慢慢放下 · 呼吸平顺',
        subCaption: '继续舒缓交替 · 可随时停',
        audioCue: '慢慢放下',
        pose: makePose({ pelvisPos: [0, 0.945, 0], armL: [0.02, 0, -0.15], armR: [0.02, 0, 0.15], elbowL: [0.45, 0, 0], elbowR: [0.45, 0, 0] })
      },
      {
        t: 23, phase: 'active', userSide: 'left', safeStop: false,
        staticStepTitle: '7. 再次慢抬你的左侧',
        caption: '舒适幅度慢抬 · 保持平衡',
        subCaption: '肩颈放松 · 不耸肩',
        audioCue: '你的左侧',
        pose: makePose({
          pelvisPos: [-0.032, 0.942, 0],
          spineRot: [0, 0.04, -0.02],
          armL: [-0.22, 0, -0.16], armR: [0.34, 0, 0.16],
          elbowL: [0.48, 0, 0], elbowR: [0.64, 0, 0],
          footL: { outX: 0.115, liftY: 0.16, fwdZ: -0.06, pitch: -0.12, mode: 'swing' },
          footR: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 26, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '8. 轻落换侧',
        caption: '慢慢放下 · 换另一侧',
        subCaption: '保持平稳',
        audioCue: '',
        pose: makePose({ pelvisPos: [0, 0.945, 0], armL: [0.02, 0, -0.15], armR: [0.02, 0, 0.15], elbowL: [0.45, 0, 0], elbowR: [0.45, 0, 0] })
      },
      {
        t: 29, phase: 'active', userSide: 'right', safeStop: false,
        staticStepTitle: '9. 再次慢抬你的右侧',
        caption: '舒适幅度慢抬 · 准备结束',
        subCaption: '慢慢放稳双脚',
        audioCue: '你的右侧',
        pose: makePose({
          pelvisPos: [0.032, 0.942, 0],
          spineRot: [0, -0.04, 0.02],
          armL: [0.34, 0, -0.16], armR: [-0.22, 0, 0.16],
          elbowL: [0.64, 0, 0], elbowR: [0.48, 0, 0],
          footL: { outX: 0.115, liftY: 0, fwdZ: 0, pitch: 0, mode: 'floor' },
          footR: { outX: 0.115, liftY: 0.16, fwdZ: -0.06, pitch: -0.12, mode: 'swing' }
        })
      },
      {
        t: 32, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '10. 收势站稳',
        caption: '慢慢放下 · 双脚站稳放松双臂',
        subCaption: '深呼吸一次 · 准备自由休息',
        audioCue: '双脚站稳，慢慢放松',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      },
      {
        t: 40, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '11. 稳定结束',
        caption: '示范结束 · 接下来自己休息',
        subCaption: '喝口水或活动一下眼睛',
        audioCue: '',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // B2: 站姿小幅肩部舒展 (B_standing, 8 + 24 + 8 = 40s)
  // --------------------------------------------------------------------------
  {
    clipId: 'stand-shoulder-rolls',
    version: '1.0.0',
    title: '站姿小幅肩部舒展',
    shortLabel: '肩部舒展',
    category: 'B_standing',
    categoryLabel: '原地轻活动',
    tier: 'core',
    prototypeOnly: false,
    posture: 'standing',
    cameraPreset: 'front_standing',
    spaceHint: '原地站立，双臂两侧留出舒适空间',
    supportHint: '双脚与肩同宽稳站；也可坐姿替代',
    prerequisites: [
      '双脚平稳站立，头部保持中立不快速晃动',
      '肩关节无急性损伤或疼痛；舒适小幅度活动'
    ],
    equipment: ['none'],
    equipmentChecks: [
      '确认双臂展开与上举方向无碰撞杂物',
      '保持自然呼吸，舒适幅度即可'
    ],
    requiresPerSessionConfirm: false,
    watchFirstRecommended: false,
    prepSec: 8,
    activeSec: 24,
    exitSec: 8,
    minRestSec: 40,
    safeStopHints: '随时可停：双臂顺势自然垂落身侧。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0, endSec: 40, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { shoulderFlexMax: 85, shoulderAbdMax: 85, elbowFlexMax: 80 },
    alternative: {
      clipId: 'seated-chest-open',
      label: '坐姿开肩展胸 / 跳过',
      guidance: '不便站立时可改为坐姿舒展或普通休息。'
    },
    sourceRef: {
      title: 'Strength and Balance Booklet — Gentle Shoulder Mobility',
      organization: 'PAH NHS Trust',
      url: 'https://www.pah.nhs.uk/wp-content/uploads/2025/10/Strength_and_Balance_Booklet_final.pdf#page=3',
      note: '小幅肩部活动参考；需人工临床复核。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & keyframe animation',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord(),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 自然站稳',
        caption: '双脚站稳 · 双肩放松下沉',
        subCaption: '目视前方 · 可随时停',
        audioCue: '自然站稳，放松双肩',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      },
      {
        t: 8, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 轻柔侧平展',
        caption: '双臂在舒适高度缓慢侧展',
        subCaption: '不过高耸肩 · 顺畅呼吸',
        audioCue: '双臂轻柔侧展',
        pose: makePose({ pelvisPos: [0, 0.945, 0], armL: [0.06, 0, -0.78], armR: [0.06, 0, 0.78], elbowL: [0.32, 0, 0], elbowR: [0.32, 0, 0] })
      },
      {
        t: 14, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '3. 慢绕肩向后舒展',
        caption: '缓慢向后画小圈 · 打开前胸',
        subCaption: '头颈稳定不晃动',
        audioCue: '缓慢向后绕肩放松',
        pose: makePose({ pelvisPos: [0, 0.945, 0], chestRot: [0.06, 0, 0], armL: [-0.14, -0.35, -0.62], armR: [-0.14, 0.35, 0.62], elbowL: [0.62, 0, 0], elbowR: [0.62, 0, 0] })
      },
      {
        t: 20, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 慢慢放下停顿',
        caption: '慢慢放下双臂 · 停顿放松',
        subCaption: '感受肩颈松弛 · 不赶时间',
        audioCue: '慢慢放下放松',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      },
      {
        t: 26, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '5. 再次轻柔侧展舒肩',
        caption: '再次小幅侧展向后轻绕',
        subCaption: '保持舒适呼吸 · 可随时停',
        audioCue: '再次轻柔绕肩',
        pose: makePose({ pelvisPos: [0, 0.945, 0], chestRot: [0.06, 0, 0], armL: [-0.12, -0.32, -0.66], armR: [-0.12, 0.32, 0.66], elbowL: [0.58, 0, 0], elbowR: [0.58, 0, 0] })
      },
      {
        t: 32, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 自然垂落收势',
        caption: '慢慢放下 · 双臂垂回身侧',
        subCaption: '自然站稳 · 接下来自由休息',
        audioCue: '慢慢放下，结束本次示范',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      },
      {
        t: 40, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 稳定结束',
        caption: '示范结束 · 接下来自己休息',
        subCaption: '可以喝口水或看一会儿远景',
        audioCue: '',
        pose: makePose({ pelvisPos: [0, 0.945, 0] })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // C1: 靠墙俯卧撑试制样片 (C_wall, 12 + 30 + 10 = 52s)
  // --------------------------------------------------------------------------
  {
    clipId: 'wall-pushup-proto',
    version: '1.0.0',
    title: '靠墙俯卧撑（试制）',
    shortLabel: '靠墙推撑',
    category: 'C_wall',
    categoryLabel: '墙面练习',
    tier: 'wall_trial',
    prototypeOnly: false,
    posture: 'wall',
    cameraPreset: 'side_front_wall',
    spaceHint: '面向坚固实心墙面，离墙约一臂距离，地面防滑',
    supportHint: '双掌稳贴实心墙面 + 双脚防滑站稳',
    prerequisites: [
      '仅面向坚固承重实心墙面（切勿用玻璃、推拉门或活动柜门）',
      '脚下干燥防滑，肩肘腕无近期疼痛',
      '每次先检查支撑条件，回正站稳后再结束'
    ],
    equipment: ['solid_wall'],
    equipmentChecks: [
      '确认墙面坚固可靠，非玻璃、推拉门或轻隔断',
      '确认脚下地面干燥防滑，不会后滑',
      '确认肩、肘、手腕无疼痛或近期损伤'
    ],
    requiresPerSessionConfirm: true,
    watchFirstRecommended: false,
    prepSec: 12,
    activeSec: 30,
    exitSec: 10,
    minRestSec: 52,
    safeStopHints: '随时可停：轻轻推离墙面站直后再放下双臂。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 6,  leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: [] },
      { startSec: 6,  endSec: 44, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'wall', rightHand: 'wall', pelvis: 'free', knees: 'free', exceptions: [] },
      { startSec: 44, endSec: 52, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'free', pelvis: 'free', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { shoulderFlexMax: 92, elbowFlexMax: 88, wristExtMax: 65, torsoLeanMax: 24 },
    alternative: {
      clipId: 'seated-chest-open',
      label: '坐姿开肩展胸 / 轻松站立',
      guidance: '无可靠墙面或手腕不适时，直接改选轻松站立或坐姿舒展。'
    },
    sourceRef: {
      title: 'Strength Exercises (Wall Push-Up) & Desk-Based Mobility',
      organization: 'NHS / Mersey Care NHS Foundation Trust',
      url: 'https://www.nhs.uk/live-well/exercise/strength-exercises/',
      secondaryUrl: 'https://www.merseycare.nhs.uk/msk-work/desk-based-jobs',
      note: '单独试制力量样片，必须经临床核对墙面负荷、脚距与手腕安全后方可放行。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & keyframe animation',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord('墙面力量试制样片，待临床核对与接触精度复查。'),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 面向实心墙站稳',
        caption: '面向坚固实心墙站立约一臂距离',
        subCaption: '确认脚下防滑 · 切勿扶玻璃或活动门',
        audioCue: '面向实心墙站稳，确认脚下防滑',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.945, 0.04],
          handIKMode: 'none',
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 8, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 双掌平贴墙面',
        caption: '双手略宽于肩 · 掌心平稳贴墙',
        subCaption: '双脚站稳不后滑 · 躯干保持直线',
        audioCue: '双手平贴墙面，身体保持平稳',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.942, -0.02],
          pelvisRot: [-0.08, 0, 0],
          spineRot: [-0.02, 0, 0],
          headRot: [0.06, 0, 0],
          handIKMode: 'wall',
          handWallY: 1.24,
          handWallSpread: 0.25,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 18, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '3. 缓慢屈肘靠向墙面（第 1 次）',
        caption: '慢慢屈肘靠近墙面 · 躯干保持平直',
        subCaption: '双掌贴稳不滑动 · 不耸肩不塌腰',
        audioCue: '慢慢屈肘靠向墙面',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.916, -0.18],
          pelvisRot: [-0.26, 0, 0],
          spineRot: [-0.04, 0, 0],
          headRot: [0.14, 0, 0],
          handIKMode: 'wall',
          handWallY: 1.24,
          handWallSpread: 0.25,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 25, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 缓慢推回起始位',
        caption: '平缓推起回正 · 肘部保留微屈',
        subCaption: '顺畅呼吸 · 可随时停',
        audioCue: '慢慢推回',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.942, -0.02],
          pelvisRot: [-0.08, 0, 0],
          spineRot: [-0.02, 0, 0],
          headRot: [0.06, 0, 0],
          handIKMode: 'wall',
          handWallY: 1.24,
          handWallSpread: 0.25,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 34, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '5. 缓慢屈肘靠向墙面（第 2 次）',
        caption: '再次缓慢屈肘靠近 · 保持控制',
        subCaption: '不必追求次数 · 舒适即可',
        audioCue: '再次慢慢屈肘靠近',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.916, -0.18],
          pelvisRot: [-0.26, 0, 0],
          spineRot: [-0.04, 0, 0],
          headRot: [0.14, 0, 0],
          handIKMode: 'wall',
          handWallY: 1.24,
          handWallSpread: 0.25,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 42, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 推回站稳',
        caption: '平缓推起回正 · 身体站直',
        subCaption: '确认重心稳定后再松手',
        audioCue: '推回站直，慢慢放下双臂',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.942, -0.02],
          pelvisRot: [-0.08, 0, 0],
          spineRot: [-0.02, 0, 0],
          headRot: [0.06, 0, 0],
          handIKMode: 'wall',
          handWallY: 1.24,
          handWallSpread: 0.25,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 46, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 放下双臂放松',
        caption: '慢慢放下双臂 · 放松手腕和肩背',
        subCaption: '示范即将结束',
        audioCue: '',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.945, 0.04],
          handIKMode: 'none',
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 52, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '8. 稳定结束',
        caption: '示范结束 · 接下来自己休息',
        subCaption: '喝口水放松片刻',
        audioCue: '',
        pose: makePose({
          posture: 'wall',
          pelvisPos: [0, 0.945, 0.04],
          handIKMode: 'none',
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.04, pitch: 0, mode: 'floor' }
        })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // D1: 弹力带低位轻拉技术样片 (D_band, prototypeOnly: true, 15 + 30 + 12 = 57s)
  // --------------------------------------------------------------------------
  {
    clipId: 'band-low-pull-proto',
    version: '0.9.0-proto',
    title: '弹力带低位轻拉（技术样片）',
    shortLabel: '低位轻拉',
    category: 'D_band',
    categoryLabel: '弹力带（样片）',
    tier: 'prototype',
    prototypeOnly: true,
    posture: 'standing',
    cameraPreset: 'front_band',
    spaceHint: '站立留空，双臂于腰腹低位操作，始终远离面部与眼睛',
    supportHint: '双手直接握持弹力带，无需门或外部固定点',
    prerequisites: [
      '【技术样片，默认不上架】须待确认具体带型、厂家说明与合资格人员审核',
      '全程保持低位、远离面部与眼睛，缓慢控制回收、绝不松手回弹'
    ],
    equipment: ['resistance_band'],
    equipmentChecks: [
      '逐寸检查弹力带无裂口、磨损、针孔或发粘老化（有损即停用）',
      '确认对乳胶/橡胶材质无过敏',
      '双手于低位握稳，缓慢控制回收，绝不松手导致回弹伤眼'
    ],
    requiresPerSessionConfirm: true,
    watchFirstRecommended: true,
    prepSec: 15,
    activeSec: 30,
    exitSec: 12,
    minRestSec: 57,
    safeStopHints: '随时可停：先缓慢收拢双手完全消除张力，再放松放下弹力带。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0, endSec: 57, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'band', rightHand: 'band', pelvis: 'free', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { shoulderAbdMax: 38, elbowFlexMax: 95, bandMaxHeightM: 1.05 },
    alternative: {
      clipId: 'stand-shoulder-rolls',
      label: '无器械站姿肩部舒展',
      guidance: '无合适弹力带或未经核对时，请改选无器械舒展或普通休息。'
    },
    sourceRef: {
      title: 'Exercise Band Safety & Low-Position Handling Advice',
      organization: 'Royal Devon University Healthcare NHS Foundation Trust',
      url: 'https://www.royaldevon.nhs.uk/media/uxkc332o/exercise-band-advice-726-v1.pdf',
      note: '技术道具对位样片，验证锚点固定、松弛下垂、受力拉紧与低位远离面部；禁止未审上架。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural skeleton & catenary band rig prototype',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord('D_band 技术样片（prototypeOnly）；未绑定实测弹力带型号与临床审核。'),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 检查弹力带与低位握持',
        caption: '先检查弹力带无破损 · 双手腰腹前低位握稳',
        subCaption: '松弛下垂状态 · 远离面部与眼睛',
        audioCue: '检查弹力带无磨损，双手低位握稳',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          armL: [0.22, 0.22, -0.10], armR: [0.22, -0.22, 0.10],
          elbowL: [1.18, 0, 0], elbowR: [1.18, 0, 0],
          fingerCurlL: 0.82, fingerCurlR: 0.82, thumbOpposeL: 0.78, thumbOpposeR: 0.78,
          bandTension: 0
        })
      },
      {
        t: 15, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 准备低位轻拉',
        caption: '保持肘贴身侧 · 准备缓慢水平外展',
        subCaption: '始终在腰腹低位 · 远离面部',
        audioCue: '保持低位，准备缓慢外拉',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          armL: [0.20, 0.14, -0.14], armR: [0.20, -0.14, 0.14],
          elbowL: [1.22, 0, 0], elbowR: [1.22, 0, 0],
          fingerCurlL: 0.86, fingerCurlR: 0.86, thumbOpposeL: 0.82, thumbOpposeR: 0.82,
          bandTension: 0.12
        })
      },
      {
        t: 23, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '3. 缓慢外展受力',
        caption: '缓慢向两侧温和拉开 · 握紧不脱手',
        subCaption: '高度保持在腰腹以下 · 舒适阻力',
        audioCue: '缓慢拉开',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          chestRot: [0.05, 0, 0],
          armL: [0.16, 0.36, -0.34], armR: [0.16, -0.36, 0.34],
          elbowL: [1.16, 0, 0], elbowR: [1.16, 0, 0],
          fingerCurlL: 0.90, fingerCurlR: 0.90, thumbOpposeL: 0.86, thumbOpposeR: 0.86,
          bandTension: 1.0
        })
      },
      {
        t: 31, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 可控缓慢回收',
        caption: '缓慢控制收回 · 绝不突然松手回弹',
        subCaption: '回到松弛下垂状态停顿',
        audioCue: '缓慢控制收回，不松手',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          armL: [0.22, 0.22, -0.10], armR: [0.22, -0.22, 0.10],
          elbowL: [1.18, 0, 0], elbowR: [1.18, 0, 0],
          fingerCurlL: 0.82, fingerCurlR: 0.82, thumbOpposeL: 0.78, thumbOpposeR: 0.78,
          bandTension: 0
        })
      },
      {
        t: 39, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '5. 第二次缓慢外拉',
        caption: '再次于低位缓慢拉开',
        subCaption: '远离面部 · 顺畅呼吸',
        audioCue: '再次缓慢拉开',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          chestRot: [0.05, 0, 0],
          armL: [0.16, 0.36, -0.34], armR: [0.16, -0.36, 0.34],
          elbowL: [1.16, 0, 0], elbowR: [1.16, 0, 0],
          fingerCurlL: 0.90, fingerCurlR: 0.90, thumbOpposeL: 0.86, thumbOpposeR: 0.86,
          bandTension: 1.0
        })
      },
      {
        t: 45, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 完全卸力收势',
        caption: '缓慢回收至完全松弛 · 再放开弹力带',
        subCaption: '确认无张力后结束',
        audioCue: '完全收回卸力，结束样片',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          armL: [0.22, 0.22, -0.10], armR: [0.22, -0.22, 0.10],
          elbowL: [1.18, 0, 0], elbowR: [1.18, 0, 0],
          fingerCurlL: 0.75, fingerCurlR: 0.75, thumbOpposeL: 0.70, thumbOpposeR: 0.70,
          bandTension: 0
        })
      },
      {
        t: 57, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 样片结束',
        caption: '样片结束 · 接下来自己休息',
        subCaption: '本片段为未审技术样片',
        audioCue: '',
        pose: makePose({
          pelvisPos: [0, 0.945, 0],
          armL: [0.12, 0.14, -0.12], armR: [0.12, -0.14, 0.12],
          elbowL: [0.72, 0, 0], elbowR: [0.72, 0, 0],
          fingerCurlL: 0.40, fingerCurlR: 0.40, thumbOpposeL: 0.40, thumbOpposeR: 0.40,
          bandTension: 0
        })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // E1: 握力圈手指开合与轻握样片 (E_ring, prototypeOnly: true, 12 + 28 + 10 = 50s)
  // --------------------------------------------------------------------------
  {
    clipId: 'ring-gentle-squeeze-proto',
    version: '0.9.0-proto',
    title: '握力圈轻握与松开（技术样片）',
    shortLabel: '握力圈样片',
    category: 'E_ring',
    categoryLabel: '握力圈（样片）',
    tier: 'prototype',
    prototypeOnly: true,
    posture: 'seated',
    cameraPreset: 'seated_ring_inset',
    spaceHint: '坐姿端正，手部位于胸前舒适高度，便于看清手指与圈体接触',
    supportHint: '稳固无轮椅子坐姿，前臂自然放松不耸肩',
    prerequisites: [
      '【技术样片，默认不上架】须按实际握力圈尺寸、阻力与握法独立核对',
      '不可将治疗用软泥训练次数套用到硅胶握力圈；每次轻握后必须充分松开手指'
    ],
    equipment: ['grip_ring'],
    equipmentChecks: [
      '确认握力圈阻力温和、尺寸贴合手掌且无开裂',
      '每次轻握后明确完全松开五指放松，不憋气',
      '本样片不套用治疗软泥次数，仅供手部骨架与圈体形变核对'
    ],
    requiresPerSessionConfirm: true,
    watchFirstRecommended: true,
    prepSec: 12,
    activeSec: 28,
    exitSec: 10,
    minRestSec: 50,
    safeStopHints: '随时可停：完全松开五指并放下握力圈。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'unilateral_switch',
      canonicalSideSequence: ['left', 'right']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 26, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'ring', rightHand: 'free', pelvis: 'chair_seat', knees: 'free', exceptions: [] },
      { startSec: 26, endSec: 50, leftFoot: 'floor', rightFoot: 'floor', leftHand: 'free', rightHand: 'ring', pelvis: 'chair_seat', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { wristNeutralTol: 15, fingerCurlMax: 78, thumbOpposeMax: 65 },
    alternative: {
      clipId: 'seated-chest-open',
      label: '无器械手指自然开合 / 坐姿舒展',
      guidance: '无合适握力圈时，可直接徒手轻柔张开和放松手指，或普通休息。'
    },
    sourceRef: {
      title: 'Therapeutic Putty Hand Reference (Equipment-Difference Notice Only)',
      organization: "Guy's and St Thomas' NHS Foundation Trust",
      url: 'https://www.guysandstthomas.nhs.uk/health-information/therapeutic-putty-exercises-hand-and-finger-strength',
      note: '仅作器械差异警示（禁止套用软泥次数）；用于验证腕/掌/拇指对掌/分组手指及圈体受压形变。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original articulated hand & ring deformation prototype',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord('E_ring 技术样片（prototypeOnly）；需独立核对圈体阻力、尺寸与手部负荷。'),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'left', safeStop: true,
        staticStepTitle: '1. 先自然张开你的左侧手指',
        caption: '先自然张开放松五指 · 腕部保持中立',
        subCaption: '主画面保持端正坐姿 · 辅视角显示手部接触',
        audioCue: '先自然张开你的左侧手指',
        pose: makePose({
          ...SEATED_BASE,
          armL: [0.46, 0.24, -0.18], elbowL: [1.32, 0, 0], wristL: [0, 0.28, 0],
          fingerCurlL: 0.04, thumbOpposeL: 0.12,
          ringSqueeze: 0, ringHandUserSide: 'left'
        })
      },
      {
        t: 12, phase: 'active', userSide: 'left', safeStop: true,
        staticStepTitle: '2. 轻握握力圈（你的左侧）',
        caption: '拇指对掌、四指温和轻握圈体',
        subCaption: '不过度发力 · 腕部不弯折',
        audioCue: '轻握你的左侧握力圈',
        pose: makePose({
          ...SEATED_BASE,
          armL: [0.46, 0.24, -0.18], elbowL: [1.32, 0, 0], wristL: [0, 0.28, 0],
          fingerCurlL: 0.88, thumbOpposeL: 0.86,
          ringSqueeze: 0.85, ringHandUserSide: 'left'
        })
      },
      {
        t: 19, phase: 'active', userSide: 'left', safeStop: true,
        staticStepTitle: '3. 明确完全松开（你的左侧）',
        caption: '完全松开五指 · 让圈体恢复正圆并放松手掌',
        subCaption: '松开阶段与轻握同等重要',
        audioCue: '完全松开你的左侧手指',
        pose: makePose({
          ...SEATED_BASE,
          armL: [0.46, 0.24, -0.18], elbowL: [1.32, 0, 0], wristL: [0, 0.28, 0],
          fingerCurlL: 0.06, thumbOpposeL: 0.14,
          ringSqueeze: 0, ringHandUserSide: 'left'
        })
      },
      {
        t: 26, phase: 'active', userSide: 'right', safeStop: true,
        staticStepTitle: '4. 换至你的右侧自然张开',
        caption: '换至另一侧 · 先张开五指稳握圈体',
        subCaption: '手腕中立 · 肩部放松',
        audioCue: '换你的右侧，先张开手指',
        pose: makePose({
          ...SEATED_BASE,
          armR: [0.46, -0.24, 0.18], elbowR: [1.32, 0, 0], wristR: [0, -0.28, 0],
          fingerCurlR: 0.06, thumbOpposeR: 0.14,
          ringSqueeze: 0, ringHandUserSide: 'right'
        })
      },
      {
        t: 33, phase: 'active', userSide: 'right', safeStop: true,
        staticStepTitle: '5. 轻握握力圈（你的右侧）',
        caption: '拇指对掌温和轻握 · 感受圈体轻压',
        subCaption: '保持顺畅呼吸',
        audioCue: '轻握你的右侧握力圈',
        pose: makePose({
          ...SEATED_BASE,
          armR: [0.46, -0.24, 0.18], elbowR: [1.32, 0, 0], wristR: [0, -0.28, 0],
          fingerCurlR: 0.88, thumbOpposeR: 0.86,
          ringSqueeze: 0.85, ringHandUserSide: 'right'
        })
      },
      {
        t: 40, phase: 'exit', userSide: 'right', safeStop: true,
        staticStepTitle: '6. 完全松开收势',
        caption: '完全松开五指 · 放下握力圈并轻抖放松',
        subCaption: '回到自然坐姿',
        audioCue: '完全松开，结束样片',
        pose: makePose({
          ...SEATED_BASE,
          armR: [0.46, -0.24, 0.18], elbowR: [1.32, 0, 0], wristR: [0, -0.28, 0],
          fingerCurlR: 0.05, thumbOpposeR: 0.12,
          ringSqueeze: 0, ringHandUserSide: 'right'
        })
      },
      {
        t: 50, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 样片结束',
        caption: '样片结束 · 接下来自己休息',
        subCaption: '本片段为未审技术样片',
        audioCue: '',
        pose: makePose({ ...SEATED_BASE, ringSqueeze: 0, ringHandUserSide: 'none' })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // F1: 地面改良版俯卧撑（跪姿技术样片）(F_floor, prototypeOnly: true, 18 + 30 + 15 = 63s)
  // --------------------------------------------------------------------------
  {
    clipId: 'floor-pushup-modified-proto',
    version: '0.9.0-proto',
    title: '地面改良版俯卧撑（跪姿技术样片）',
    shortLabel: '地面改良样片',
    category: 'F_floor',
    categoryLabel: '地面俯卧撑（样片）',
    tier: 'prototype',
    prototypeOnly: true,
    posture: 'floor_knees',
    cameraPreset: 'side_floor',
    spaceHint: '铺设防滑软垫，四周留出 2 米以上空地；确认可安全起身',
    supportHint: '双掌 + 双膝软垫支撑（与标准版分开独立审核，不互相外推）',
    prerequisites: [
      '【技术样片，默认不上架】须有足够软垫空间与安全下蹲/起身能力',
      '无法看屏幕时建议使用「先看后做」或开启简短语音提示',
      '改良版（膝支撑）独立制作与审核，绝不外推为标准版指导'
    ],
    equipment: ['floor_mat'],
    equipmentChecks: [
      '确认地面平坦防滑并铺有软垫，四周空地充足',
      '确认膝、腕、肩无不适且可安全转移至地面及起身',
      '若无上述条件，请改为靠墙俯卧撑或直接跳过'
    ],
    requiresPerSessionConfirm: true,
    watchFirstRecommended: true,
    prepSec: 18,
    activeSec: 30,
    exitSec: 15,
    minRestSec: 63,
    safeStopHints: '随时可停：先停在膝撑稳定位，缓慢推坐起身，勿急促站起。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 6,  leftFoot: 'floor',     rightFoot: 'floor',     leftHand: 'free',  rightHand: 'free',  pelvis: 'free', knees: 'free',      exceptions: [] },
      { startSec: 6,  endSec: 55, leftFoot: 'floor_toe', rightFoot: 'floor_toe', leftHand: 'floor', rightHand: 'floor', pelvis: 'free', knees: 'floor_mat', exceptions: ['floor_transition'] },
      { startSec: 55, endSec: 63, leftFoot: 'floor',     rightFoot: 'floor',     leftHand: 'free',  rightHand: 'free',  pelvis: 'free', knees: 'free',      exceptions: [] }
    ],
    jointRangesDeg: { shoulderFlexMax: 90, elbowFlexMax: 90, spineNeutralTol: 10 },
    alternative: {
      clipId: 'wall-pushup-proto',
      label: '靠墙俯卧撑 / 跳过',
      guidance: '无软垫或不便落地时，请选靠墙练习或普通休息。'
    },
    sourceRef: {
      title: 'Modified Pushup Video Reference (Knee-Supported)',
      organization: 'Mayo Clinic',
      url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/modified-pushup/vid-20084674',
      note: '仅对应改良版技术样片，严禁外推为标准版指导；需临床独立审核。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural floor-transition skeleton prototype',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord('F_floor 改良版技术样片（prototypeOnly）；待临床独立审核。'),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 站姿确认软垫与空间',
        caption: '建议先看一遍再做 · 确认软垫稳固防滑',
        subCaption: '如不便落地请改选靠墙或跳过',
        audioCue: '确认软垫空间充足，准备缓慢下蹲落地',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.36], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' } })
      },
      {
        t: 6, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 准备缓慢屈膝落地',
        caption: '双脚站稳准备 · 缓慢屈膝过渡至软垫',
        subCaption: '动作缓慢稳重，保护膝盖与手腕',
        audioCue: '缓慢屈膝准备落地',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.920, 0.36], pelvisRot: [-0.08, 0, 0], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' } })
      },
      {
        t: 14, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '3. 缓慢转至膝撑起始位',
        caption: '双膝稳放软垫 · 双掌按稳地面 · 膝髋肩成斜直线',
        subCaption: '改良版（膝支撑）· 不塌腰不耸肩',
        audioCue: '双膝双掌稳放软垫，躯干成直线',
        pose: makePose({
          posture: 'floor_knees',
          pelvisPos: [0, 0.38, 0.12],
          pelvisRot: [-1.18, 0, 0],
          spineRot: [0, 0, 0],
          chestRot: [0, 0, 0],
          headRot: [0.55, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.25,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' }
        })
      },
      {
        t: 25, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '3. 缓慢屈肘下放（改良版）',
        caption: '缓慢屈肘降低上身 · 保持肩髋膝一条斜线',
        subCaption: '双掌稳贴地垫不滑动',
        audioCue: '缓慢屈肘下放',
        pose: makePose({
          posture: 'floor_knees',
          pelvisPos: [0, 0.25, 0.06],
          pelvisRot: [-1.36, 0, 0],
          headRot: [0.68, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.25,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' }
        })
      },
      {
        t: 36, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 平稳推回膝撑位',
        caption: '平稳推起回到膝撑起始位 · 自然呼吸',
        subCaption: '可随时停 · 不强求次数',
        audioCue: '平稳推起',
        pose: makePose({
          posture: 'floor_knees',
          pelvisPos: [0, 0.38, 0.12],
          pelvisRot: [-1.18, 0, 0],
          headRot: [0.55, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.25,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0.06, fwdZ: 0.62, pitch: -0.45, mode: 'floor_toe' }
        })
      },
      {
        t: 48, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 缓慢起身回稳',
        caption: '收手向膝 · 缓慢安全起身至站姿',
        subCaption: '勿急促起身，防止头晕',
        audioCue: '慢慢推起，安全回到站姿',
        pose: makePose({
          posture: 'floor_knees',
          pelvisPos: [0, 0.56, 0.24],
          pelvisRot: [-0.45, 0, 0],
          headRot: [0.22, 0, 0],
          handIKMode: 'none',
          footL: { outX: 0.13, liftY: 0.02, fwdZ: 0.44, pitch: -0.15, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0.02, fwdZ: 0.44, pitch: -0.15, mode: 'floor_toe' }
        })
      },
      {
        t: 55, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 回到稳定站姿',
        caption: '回到稳定站姿 · 放松双臂与呼吸',
        subCaption: '样片即将结束',
        audioCue: '',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.36], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' } })
      },
      {
        t: 63, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 样片结束',
        caption: '样片结束 · 接下来自己休息',
        subCaption: '本片段为未审技术样片',
        audioCue: '',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.36], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.36, pitch: 0, mode: 'floor' } })
      }
    ]
  },

  // --------------------------------------------------------------------------
  // F2: 地面标准版俯卧撑（技术样片，与改良版分开独立制作与审核）(18 + 30 + 15 = 63s)
  // --------------------------------------------------------------------------
  {
    clipId: 'floor-pushup-standard-proto',
    version: '0.9.0-proto',
    title: '地面标准版俯卧撑（技术样片）',
    shortLabel: '地面标准样片',
    category: 'F_floor',
    categoryLabel: '地面俯卧撑（样片）',
    tier: 'prototype',
    prototypeOnly: true,
    posture: 'floor_toes',
    cameraPreset: 'side_floor',
    spaceHint: '铺设防滑软垫，四周留出 2 米以上空地；确认可安全落地与起身',
    supportHint: '双掌 + 双足前掌支撑（与改良版完全分开审核）',
    prerequisites: [
      '【技术样片，默认不上架】与改良版分开制作并独立临床审核',
      '需较强核心与上肢控制能力，切勿由改良版直接外推；不便落地请选靠墙或跳过'
    ],
    equipment: ['floor_mat'],
    equipmentChecks: [
      '确认地面防滑软垫稳固，四周空地 ≥ 2 米',
      '确认腕、肩、腰核心无不适且具备标准俯撑基础',
      '无法看屏幕时请先看完整示范再选择是否跟随'
    ],
    requiresPerSessionConfirm: true,
    watchFirstRecommended: true,
    prepSec: 18,
    activeSec: 30,
    exitSec: 15,
    minRestSec: 63,
    safeStopHints: '随时可停：先落膝卸力，再缓慢推坐起身。',
    sideLogic: Object.freeze({
      defaultMirrored: true,
      bilateralMode: 'symmetric',
      canonicalSideSequence: ['both']
    }),
    supportEvents: [
      { startSec: 0,  endSec: 8,  leftFoot: 'floor',     rightFoot: 'floor',     leftHand: 'free',  rightHand: 'free',  pelvis: 'free', knees: 'free', exceptions: [] },
      { startSec: 8,  endSec: 54, leftFoot: 'floor_toe', rightFoot: 'floor_toe', leftHand: 'floor', rightHand: 'floor', pelvis: 'free', knees: 'free', exceptions: ['floor_transition'] },
      { startSec: 54, endSec: 63, leftFoot: 'floor',     rightFoot: 'floor',     leftHand: 'free',  rightHand: 'free',  pelvis: 'free', knees: 'free', exceptions: [] }
    ],
    jointRangesDeg: { shoulderFlexMax: 90, elbowFlexMax: 92, spineNeutralTol: 8 },
    alternative: {
      clipId: 'floor-pushup-modified-proto',
      label: '地面改良版 / 靠墙俯卧撑 / 跳过',
      guidance: '若负荷偏大，请改选靠墙俯卧撑或普通休息。'
    },
    sourceRef: {
      title: 'Independent Standard Pushup Prototype (Not Extrapolated from Modified Pushup)',
      organization: 'Forestime Clinical Review Queue (Pending Independent Source & Clinician Sign-Off)',
      url: 'https://www.nhs.uk/live-well/exercise/strength-exercises/',
      note: '独立制作的标准版技术样片，须单独经合资格人员审核后方可考虑开放。'
    },
    license: {
      kind: 'original_procedural_animation',
      attribution: 'Forestime v1.29 original procedural standard pushup skeleton prototype',
      thirdPartyVideoOrLikeness: false
    },
    reviewStatus: 'unreviewed',
    reviewerRecord: defaultReviewerRecord('F_floor 标准版技术样片（prototypeOnly）；独立待临床审核。'),
    keyframes: [
      {
        t: 0, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '1. 站姿确认软垫',
        caption: '先看后做 · 确认软垫与地面防滑',
        subCaption: '标准版独立示范 · 可随时改选靠墙或跳过',
        audioCue: '确认地面与软垫防滑，准备进入俯撑',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.42], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' } })
      },
      {
        t: 12, phase: 'prep', userSide: 'both', safeStop: true,
        staticStepTitle: '2. 标准手足俯撑起始位',
        caption: '双掌稳按地面 · 双足前掌撑地 · 全身保持平直',
        subCaption: '收紧核心不塌腰 · 颈部中立',
        audioCue: '进入标准俯撑起始位',
        pose: makePose({
          posture: 'floor_toes',
          pelvisPos: [0, 0.40, 0.16],
          pelvisRot: [-1.24, 0, 0],
          headRot: [0.58, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.26,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -0.95, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -0.95, mode: 'floor_toe' }
        })
      },
      {
        t: 25, phase: 'active', userSide: 'both', safeStop: false,
        staticStepTitle: '3. 缓慢屈肘下放（标准版）',
        caption: '控制速度缓慢下放 · 肩髋踝一条直线',
        subCaption: '双掌与双足均稳锚地垫',
        audioCue: '缓慢屈肘下放',
        pose: makePose({
          posture: 'floor_toes',
          pelvisPos: [0, 0.23, 0.10],
          pelvisRot: [-1.42, 0, 0],
          headRot: [0.72, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.26,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -1.12, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -1.12, mode: 'floor_toe' }
        })
      },
      {
        t: 36, phase: 'active', userSide: 'both', safeStop: true,
        staticStepTitle: '4. 平稳推回',
        caption: '平稳推起回到起始直线位 · 不憋气',
        subCaption: '先落膝可随时安全停止',
        audioCue: '平稳推起',
        pose: makePose({
          posture: 'floor_toes',
          pelvisPos: [0, 0.40, 0.16],
          pelvisRot: [-1.24, 0, 0],
          headRot: [0.58, 0, 0],
          handIKMode: 'floor',
          handFloorSpread: 0.26,
          handFloorZ: -0.34,
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -0.95, mode: 'floor_toe' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.88, pitch: -0.95, mode: 'floor_toe' }
        })
      },
      {
        t: 48, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '5. 先落膝再安全起身',
        caption: '先落膝卸力 · 再缓慢推起回到站姿',
        subCaption: '动作舒缓，防止体位性头晕',
        audioCue: '先落膝，缓慢起身站稳',
        pose: makePose({
          posture: 'floor_knees',
          pelvisPos: [0, 0.56, 0.28],
          pelvisRot: [-0.42, 0, 0],
          headRot: [0.20, 0, 0],
          handIKMode: 'none',
          footL: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' },
          footR: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' }
        })
      },
      {
        t: 56, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '6. 回到稳定站姿',
        caption: '站稳放松 · 恢复自然呼吸',
        subCaption: '样片即将结束',
        audioCue: '',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.42], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' } })
      },
      {
        t: 63, phase: 'exit', userSide: 'both', safeStop: true,
        staticStepTitle: '7. 样片结束',
        caption: '样片结束 · 接下来自己休息',
        subCaption: '本片段为未审技术样片',
        audioCue: '',
        pose: makePose({ posture: 'standing', pelvisPos: [0, 0.945, 0.42], handIKMode: 'none', footL: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' }, footR: { outX: 0.13, liftY: 0, fwdZ: 0.42, pitch: 0, mode: 'floor' } })
      }
    ]
  }
];

// 轻阻力示范。每组都给足准备和卸力时间，按个人舒适幅度，可中途停止。
function makeBandLesson(clipId,title,cue,form){
  const loop=clipId==='band-seated',rotation=clipId==='band-rotation';
  const equipment=loop?'轻阻力环形带':'轻阻力长带';
  const pose=f=>{
    if(loop){
      const feet={outX:.208,liftY:0,fwdZ:-.37,pitch:0,mode:'floor'};
      return makePose({...SEATED_BASE,footL:feet,footR:feet,bandTension:f,
        fingerCurlL:.055,fingerCurlR:.055,thumbOpposeL:.1,thumbOpposeR:.1});
    }
    // 屈肘时旋转上臂的纵轴，肘与躯干距离基本不变。胸前打开时以肩为转轴。
    const arm=rotation?[.035,.02+.56*f,-.044]:[1.19,.015,-.045-.50*f];
    const elbow=rotation?1.50:.14;
    return makePose({armL:arm,armR:[arm[0],-arm[1],-arm[2]],elbowL:[elbow,0,0],elbowR:[elbow,0,0],
      fingerCurlL:.98,fingerCurlR:.98,thumbOpposeL:.9,thumbOpposeR:.9,bandTension:.12+.84*f});
  };
  const release=loop?'双膝慢慢回到起点，坐稳后再取下环带':'双手缓慢靠拢，带子完全松弛后再放下';
  const frame=(t,f,caption,subCaption,step)=>({
    t,phase:t<12?'prep':t<38?'active':'exit',userSide:'both',safeStop:f===0,
    staticStepTitle:step,caption,subCaption,audioCue:caption,pose:pose(f)
  });
  const keyframes=[frame(0,0,'先看示范，确认器械与空间',form,'准备')];
  for(const start of [12,25]){
    keyframes.push(frame(start,0,cue,form,'缓慢打开'),
      frame(start+5,1,'在舒适处停一下','保持呼吸，幅度不用跟教练一样','短暂停留'),
      frame(start+7,1,'慢慢收回，不要突然卸力',form,'控制回程'),
      frame(start+12,0,'回到起点，放松一下','可随时停止','放松'));
  }
  keyframes.push(frame(38,0,'结束动作，慢慢卸力',release,'收势'),frame(48,0,'休息一下',release,'结束'));
  const base=RAW_CLIPS.find(c=>c.clipId==='band-low-pull-proto');
  return {...base,clipId,version:'1.37.0',title,shortLabel:title,categoryLabel:equipment,
    equipment:loop?['mini_loop','wheelless_chair']:['resistance_band'],
    posture:loop?'seated':'standing',cameraPreset:loop?'seated_band':'front_band',
    spaceHint:loop?'坐在稳固、不带滚轮的椅子上，环带套在膝盖上方的大腿处':'双脚站稳，带子保持在面部下方，周围留空',
    supportHint:form,prepSec:12,activeSec:26,exitSec:10,minRestSec:48,
    prerequisites:[form,'动作不适立即停止，避免弹回面部'],
    equipmentChecks:['带子无裂纹或老化，材质合适，已阅读器械说明',
      loop?'椅子稳固无轮，环带套在大腿上，不压膝关节':'双手握稳长带，能控制回收，回弹方向避开面部',
      '我会轻缓活动，疼痛、头晕或不适就停止'],
    safeStopHints:release,
    supportEvents:[{startSec:0,endSec:48,leftFoot:'floor',rightFoot:'floor',
      leftHand:loop?'free':'band',rightHand:loop?'free':'band',pelvis:loop?'chair':'free',knees:loop?'loop':'free',exceptions:[]}],
    jointRangesDeg:loop?{seated:true}:{elbowFlexMax:rotation?92:15},
    alternative:{clipId:loop?'seated-heel-toe':'stand-shoulder-rolls',label:loop?'坐姿脚踝活动':'站姿肩部舒展',guidance:'也可以只休息。'},
    sourceRef:{title:'Resistance band exercises',organization:'British Heart Foundation',
      url:'https://www.bhf.org.uk/informationsupport/heart-matters-magazine/activity/resistance-bands',
      note:'动作形式参考，节奏与幅度为本应用的短时演示。'},
    reviewerRecord:defaultReviewerRecord('实验示范，未经专业复核。'),
    license:{kind:'original_procedural_animation',attribution:'Forestime v1.37',thirdPartyVideoOrLikeness:false},keyframes};
}
RAW_CLIPS.push(
  makeBandLesson('band-rotation','长带 · 屈肘外旋','上臂轻贴身侧，前臂慢慢向外','双肘弯曲，手腕平直，肩膀放松'),
  makeBandLesson('band-open','长带 · 胸前拉开','双臂在胸前向两侧打开','手肘微屈，保持在面部下方，不耸肩'),
  makeBandLesson('band-seated','环带 · 坐姿开膝','双脚踩稳，双膝轻轻向外','双手轻放在大腿上，双脚略分开，脚底不动')
);


// 舒缓示意：轨迹在肩带坐标中定义，镜像由 sampleClipAt 一次性变换。
// 保留手法、重心和次序。小步移动、浅蹲和低位短伸均为示意。
const calmForms = [
  ['起势','双臂徐徐抬起，再轻轻按下','raise','press'],
  ['左右野马分鬃','抱球转身，两手一前一后分开','part','partR'],
  ['白鹤亮翅','一手向上展开，一手放低','gather','crane'],
  ['左右搂膝拗步','低手向外画弧，对侧手向前','brush','brushR'],
  ['手挥琵琶','重心回到中间，两掌一前一后','open','lute'],
  ['左右倒卷肱','双臂轮流向后画弧，再向前送','roll','rollR'],
  ['左揽雀尾','轻轻转向左，先收后送','gather','ward'],
  ['右揽雀尾','轻轻转向右，先收后送','gatherR','wardR'],
  ['单鞭','一手成钩，另一掌向侧前方打开','hook','whip'],
  ['云手','上下两手交替画弧，重心轻移','cloud','cloudR'],
  ['单鞭','重心移回，双臂轻展','hook','whip'],
  ['高探马','一手收至身侧，另一手前探','lute','high'],
  ['右蹬脚','看右脚向前轻伸，双脚站稳也可以','cross','kickR'],
  ['双峰贯耳','双手先分向两侧，再向前合拢','open','twin'],
  ['转身左蹬脚','小幅转向左，左脚只做低位示意','cross','kick'],
  ['左下势独立','向左探掌，慢慢起身，不必单脚站立','low','balance'],
  ['右下势独立','向右探掌，慢慢起身，不必单脚站立','lowR','balanceR'],
  ['左右穿梭','一掌斜向上，另一掌向前送','shuttle','shuttleR'],
  ['海底针','手掌斜向下探，背部舒展','lute','needle'],
  ['闪通臂','一手向上架起，一手向前推','gatherR','fan'],
  ['转身搬拦捶','轻轻转身，收掌拦挡后把拳送出','block','punch'],
  ['如封似闭','两手向回收，再缓缓向前','pull','push'],
  ['十字手','两臂打开，胸前相交','open','cross'],
  ['收势','双掌放低，双臂落回身侧','press','rest']
];

// 手腕目标 [左右、相对肩高、前伸、掌倾、掌朝、弯指]，重心横移、身高、朝向。
function calmPose(name){
  const near=[-.245,-.46,.10,.34,.08], low=[-.34,-.415,.176,1.05,.25],
    high=[-.39,.205,.247,2.48,.12], arc=[-.575,-.12,.18,1.46,1.08],
    palm=[-.184,-.05,.49,2.49,.04], ball=[-.14,-.24,.355,1.5,-.60],
    wide=[-.727,-.053,.151,2.72,.974], rest=[-.244,-.513,.019,.08,.04],
    reflect=([x,y,z,a,b,c])=>[-x,y,z,a,-b,c];
  const poses={
    rest:[rest,reflect(rest)],raise:[[-.21,-.04,.492,1.25,.03],[.21,-.04,.492,1.25,-.03]],
    press:[[-.204,-.33,.36,1.34,.05],[.204,-.33,.36,1.34,-.05],0,.90],
    gather:[[.07,-.115,.327,1.4,-.88],[.137,-.362,.297,1.88,.62],.04,.902,-.28],
    part:[[-.47,-.018,.34,1.78,.64],reflect(low),-.082,.88,.34],
    crane:[low,reflect(high),.054,.93,-.13],
    brush:[low,[.067,-.07,.485,2.56,.19],-.076,.88,.28],
    open:[arc,reflect(arc),0,.925],
    lute:[[-.13,.015,.445,2.6,-.16],[.035,-.21,.286,2.37,.46],.03,.91,.18],
    roll:[[-.542,.01,.076,1.83,1.12],[.06,-.01,.44,2.38,.24],.07,.906,.27],
    ward:[[-.26,-.028,.439,1.96,-.38],[.015,-.151,.335,2.42,.62],-.088,.89,.44],
    hook:[[.035,-.152,.32,2.29,-.57],[.622,.002,.167,.79,-1.06,.76],.06,.881,-.25],
    whip:[[-.511,-.067,.31,2.38,.48],[.717,.007,-.003,.86,-1.25,.75],-.081,.902,.24],
    cloud:[[-.328,.019,.338,2.68,-.21],[.054,-.361,.339,1.29,.81],-.086,.87,.335],
    high:[ball,[.12,.075,.44,2.26,.08],.068,.91,.1],
    cross:[[.084,-.049,.319,2.64,-.3],[-.06,-.118,.404,2.64,.33],0,.9],
    kick:[wide,[.715,-.098,.14,2.67,-.834],.138,.921,.18,'left'],
    twin:[[-.116,.052,.436,1.93,-.3,.94],[.116,.052,.436,1.93,.3,.94],0,.887],
    low:[[-.44,-.32,.224,1.05,.7],[.559,-.032,.069,.39,-.54,.76],.094,.85,.29],
    balance:[low,[.235,.055,.309,2.79,.2],-.073,.932,.07],
    shuttle:[[-.265,.226,.306,2.34,-.42],[.146,-.087,.493,2.43,.25],-.079,.893,.4],
    needle:[low,[.103,-.419,.265,.603,.1],.048,.864,.198,null,.144],
    fan:[palm,[.23,.222,.235,2.43,.17],-.057,.91,.3],
    block:[[-.331,-.058,.37,2.49,.31],[.29,-.276,.212,1.51,-.18,.92],.047,.88,.32],
    punch:[[-.171,-.17,.358,2.12,-.14],[.145,-.05,.524,1.57,.14,.92],-.052,.88,.15],
    pull:[[-.184,-.184,.272,2.36,.12],[.184,-.184,.272,2.36,-.12],0,.918],
    push:[palm,reflect(palm),0,.89],
    sphere:[[-.18,-.242,.35,1.5,-1.16],[.18,-.242,.35,1.5,1.16],0,.916],
    breath:[[-.181,-.229,.362,1.55,-1.1],[.181,-.229,.362,1.55,1.1],0,.919],
    float:[[-.24,-.108,.46,1.35,.06],[.24,-.108,.46,1.35,-.06],0,.925],
    partWay:[[-.25,-.096,.382,1.61,.3],[.292,-.344,.198,1.18,-.12],-.036,.896,.14],
    wing:[[-.193,-.284,.218,1.34,.47],[.272,.075,.302,2.08,.13],.02,.904,-.055],
    wind:[[-.24,-.11,.347,1.5,.5],[.428,-.061,.092,2.16,-.55],.048,.91,-.231],
    brushWay:[[-.316,-.313,.328,1.17,.59],[.253,.031,.239,2.51,.072],-.023,.893,.047],
    draw:[[-.364,-.151,.257,1.61,.88],[.032,-.189,.31,2.08,.08],.063,.884,.32],
    luteSoft:[[-.14,-.023,.425,2.5,-.14],[.044,-.235,.30,2.33,.42],.05,.895,.13],
    rollWay:[[-.262,.014,.207,2.36,.018],[.219,-.108,.4,1.45,-.208],.016,.874,-.04],
    join:[[-.062,-.086,.346,1.62,-1.02],[.09,-.142,.274,2.45,.556],-.033,.906,.26],
    pushL:[[-.204,-.068,.456,2.51,.095],[.111,-.06,.459,2.49,.133],-.098,.879,.255],
    openHook:[[-.203,-.091,.352,2.42,.077],[.659,-.02,.096,.95,-1.13,.72],-.019,.883,.06],
    cloudIn:[[.037,-.077,.352,2.4,-.491],[-.019,-.339,.287,1.48,.425],-.004,.877,.013],
    highWay:[[-.26,-.32,.17,1.14,.75],[.295,.094,.27,2.17,-.13],.033,.90,-.082],
    kickPrep:[[-.413,-.129,.217,2.56,.576],[.421,-.144,.24,2.55,-.42],.085,.906,.136],
    foldFist:[[-.271,-.278,.18,1.5,-.119,.8],[.271,-.278,.18,1.5,.119,.8],0,.883],
    sweep:[[-.58,-.125,.223,1.9,-.6,.916],[.58,-.125,.223,1.9,.6,.916],0,.892],
    balanceWay:[[-.219,-.275,.31,1.17,-.42],[.303,-.294,.198,1.49,-.21],-.031,.868,.166],
    needleWay:[[-.314,-.277,.204,1.23,.34],[.178,-.017,.33,1.55,.03],.052,.894,.17],
    bar:[[-.29,-.064,.40,2.49,.3],[.255,-.26,.142,1.64,-.19,.93],.022,.896,.065],
    collect:[[-.362,-.317,.278,1.45,.426],[.362,-.317,.278,1.45,-.426],0,.879]
  };
  const mirrored=name.endsWith('R');
  let [l,r,x=0,y=.94,turn=0,foot,pitch=0]=poses[mirrored?name.slice(0,-1):name];
  if(mirrored){[l,r]=[reflect(r),reflect(l)];x=-x;turn=-turn;if(foot)foot='right';}
  const step=side=>({outX:.175,liftY:foot===side ? .089 : 0,fwdZ:foot===side?-.221:0,pitch:0,mode:foot===side?'swing':'floor'});
  return makePose({pelvisPos:[x,y,.012],pelvisRot:[0,turn*.3,0],spineRot:[pitch,turn*.4,0],
    chestRot:[pitch*.51,turn*.3,0],headRot:[pitch*.22,turn*.19,0],
    handIKMode:'calm',gestureL:[l[0],l[1],-l[2]],gestureR:[r[0],r[1],-r[2]],
    wristL:[l[3],l[4],name==='sphere'||name==='breath'?1.19:0],
    wristR:[r[3],r[4],name==='sphere'||name==='breath'?-1.19:0],
    fingerCurlL:l[5]??.075,fingerCurlR:r[5]??.075,
    footL:step('left'),footR:step('right')});
}

function makeCalmLesson(tai,hold=26){
  const prepSec=tai?10:8,activeSec=tai?192:hold+6,exitSec=tai?10:8,duration=prepSec+activeSec+exitSec;
  const base=RAW_CLIPS.find(c=>c.clipId==='stand-gentle-march'),title=tai?'二十四式太极 · 示意':hold===26?'站桩 · 松肩抱圆':'站桩 · 抱圆保持 '+hold+' 秒';
  const keyframes=[],supportEvents=[];
  function add(t,name,caption,subCaption,step,index=-1){
    keyframes.push({t,phase:t<prepSec?'prep':t<prepSec+activeSec?'active':'exit',
      userSide:'both',safeStop:name==='rest',staticStepTitle:step,caption,subCaption,
      audioCue:index<0||t===prepSec+index*8?caption:'',pose:calmPose(name),formIndex:index});
  }
  add(0,'rest','先看一遍，也可以只看','脚下平坦，双脚踩稳，周围留出空间','准备');
  if(tai){
    let previous='rest';
    for(const [i,[name,desc]] of calmForms.entries()){
      const step=String(i+1).padStart(2,'0')+'　'+name,at=prepSec+i*8;
      add(at,previous,step,desc,step,i);
      for(const [dt,pose] of formTrack(i)){
        add(at+dt,pose,step,desc,step,i);previous=pose;
      }
    }
    add(202,'rest','双脚站稳，慢慢放松','不用赶进度，也可以只休息','放松');
  }else{
    add(8,'rest','双手慢慢抬起','双脚自然分开，膝盖放松，脚跟贴地','抬手');
    add(14,'sphere','像轻轻抱住一个球','肩肘放松，双手不必用力','抱圆');
    for(const [i,pose] of ['breath','sphere','breath','sphere'].entries()){
      const hint=['让呼吸自然流动','肩膀放松一些','保持舒适就好','累了先放下双手'][i];
      // 头一个呼吸点固定，避免相邻插值斜率因保持长度而改变前 14 秒的抬手曲线。
      add(14+(i?hold*(i+1)/5:5.2),pose,hint,'目视前方，不憋气，也不必跟随节拍','站稳');
    }
    add(14+hold,'sphere','慢慢放下双手','身体放松，双脚依然踩稳','收势');
  }
  add(duration,'rest','休息一会儿','按自己的节奏结束','结束');
  const edges=tai?[0,...stepEdges(),duration]:[0,duration];
  for(let i=1;i<edges.length;i++){
    const startSec=edges[i-1],endSec=edges[i];
    const [leftFoot,rightFoot]=tai?groundedAt((startSec+endSec)/2):['floor','floor'];
    supportEvents.push({startSec,endSec,leftFoot,rightFoot,leftHand:'free',rightHand:'free',pelvis:'free',knees:'free',
      exceptions:leftFoot==='swing'?['swing_left']:rightFoot==='swing'?['swing_right']:[]});
  }
  if(tai)for(const frame of keyframes){
    const pose=atTaiChi(frame.pose,frame.t);
    frame.pose.footL=pose.footL;frame.pose.footR=pose.footR;
    if(pose.footL.mode==='swing'||pose.footR.mode==='swing')frame.safeStop=false;
  }
  return {...base,clipId:tai?'tai-chi-24':hold===26?'standing-pole':'standing-pole-'+hold,version:'1.76.0',title,shortLabel:title,
    holdSec:tai?undefined:hold,previewSec:tai?21.58:22,
    category:'G_calm',tier:'calm',cameraPreset:'front_calm',categoryLabel:tai?'原地缩幅 · 记忆示意':'原地站立 · 无器械',
    prepSec,activeSec,exitSec,minRestSec:duration,requiresPerSessionConfirm:true,watchFirstRecommended:true,
    equipmentChecks:['脚下平坦防滑，手臂周围没有障碍物','适合站立，头晕、疼痛或不舒服立即停下'],
    spaceHint:'双脚站稳，目视前方，放松肩膀',supportHint:tai?'先看动作轮廓，转身、独立与蹬脚经过简化，可全程双脚着地':'不必蹲低，不勉强延长时间，自然呼吸',
    sideLogic:{defaultMirrored:true,bilateralMode:'both',canonicalSideSequence:['both']},
    safeStopHints:'双脚踩稳，双臂慢慢放松。',supportEvents,keyframes,
    jointRangesDeg:{abbreviated:true,lowFootLiftM:tai ? .093 : 0},
    forms:tai?calmForms.map((f,i)=>({name:f[0],tip:f[1],at:10+8*i})):null,
    sourceRef:tai?{title:'二十四式太极拳动作名称',organization:'北京建筑大学体育部',url:'https://tyb.bucea.edu.cn/xzzq/09baebcc5a5149989ffee67e83e1b106.htm',note:'参考动作名称及次序，原创缩幅示意。'}:
      {title:'八段锦站桩',organization:'国家体育总局健身气功管理中心',url:'https://www.sport.gov.cn/qgzx/n5407/c28573025/content.html',note:'参考站姿与注意事项，原创短时示意。'},
    reviewerRecord:defaultReviewerRecord('示意动作，实验示范。'),license:{kind:'original_procedural_animation',attribution:'Forestime v1.39',thirdPartyVideoOrLikeness:false}};
}
RAW_CLIPS.push(makeCalmLesson(true),makeCalmLesson(false),makeCalmLesson(false,60),makeCalmLesson(false,90));

// 短时徒手课。所有动作均从正中位出发并回到正中位，换侧、字幕和脚底接触共用时间轴。
const sittingRef = {title:'Sitting exercises',organization:'NHS',url:'https://www.nhs.uk/live-well/exercise/sitting-exercises/'};
const shoulderRef = {title:'Shoulder exercises',organization:'University Hospitals Sussex NHS Foundation Trust',
  url:'https://www.uhsussex.nhs.uk/resources/shoulder-exercises-6-week-plan/'};
function mobilityLesson({clipId,title,source,space,cue,release,tip,pose,ranges,camera,both=false,reps=6}){
  const seated=clipId.startsWith('seated-');
  const base=RAW_CLIPS.find(c=>c.clipId===(seated?'seated-chest-open':'stand-gentle-march'));
  const prep=seated?'坐在稳固无轮椅上，双脚放平':'双脚站稳，膝盖放松';
  const exit=seated?'双脚放平，双手自然放松':'回到正中，放松肩膀和双手';
  const frame=(t,side,label,caption,subCaption,data,safeStop=true)=>({
    t,phase:t<4?'prep':t<28?'active':'exit',userSide:side,safeStop,
    staticStepTitle:label,caption,subCaption,audioCue:caption,
    pose:makePose({...(seated?SEATED_BASE:{}),...data,handIKMode:camera==='seated_legs'?'thigh':'none'})
  });
  const keyframes=[frame(0,'both','准备',prep,space,{})], sides=['both'];
  for(let i=0;i<reps;i++){
    const t=4+i*24/reps,side=both?'both':i%2?'right':'left';
    const prefix=both?'':side==='left'?'左侧 · ':'右侧 · ';
    sides.push(side);
    keyframes.push(frame(t,side,prefix+cue,cue,tip,pose(0)),
      frame(t+12/reps,side,prefix+release,release,'保持自然呼吸，按自己的节奏来',pose(side==='right'?-1:1),false));
  }
  keyframes.push(frame(28,'both','收势',exit,'不必赶进度，感到不适就停下',pose(0)),
    frame(32,'both','放松','轻松呼吸，休息一下',exit,{}));
  const supportEvents=keyframes.slice(1).map((b,i)=>{
    const a=keyframes[i];
    const lift=f=>a.pose[f].mode==='swing'||b.pose[f].mode==='swing';
    const l=lift('footL'),r=lift('footR');
    return {startSec:a.t,endSec:b.t,leftFoot:l?'swing':'floor',rightFoot:r?'swing':'floor',
      leftHand:'free',rightHand:'free',pelvis:seated?'chair_seat':'free',knees:'free',
      exceptions:l?['swing_left']:r?['swing_right']:[]};
  });
  const checks=[seated?'椅子稳固，没有滚轮和扶手，双脚能平放在地面上':'脚下平坦防滑，站立平稳，周围有足够空间',
    space+'，不舒服时可以直接休息'];
  return {...base,clipId,title,shortLabel:title,version:'1.45.0',cameraPreset:camera||base.cameraPreset,
    prepSec:4,activeSec:24,exitSec:4,minRestSec:32,spaceHint:space,supportHint:tip,
    prerequisites:checks,equipmentChecks:checks,safeStopHints:exit,sideLogic:{defaultMirrored:true,
      bilateralMode:both?'symmetric':'alternating',canonicalSideSequence:[...sides,'both']},
    sourceRef:{...source,note:'参考动作方向。幅度、节奏和次数仅用于动画演示。'},
    jointRangesDeg:ranges,reviewerRecord:defaultReviewerRecord('短时徒手示意，实验示范。'),
    license:{kind:'original_procedural_animation',attribution:'Forestime v1.45',thirdPartyVideoOrLikeness:false},
    supportEvents,keyframes};
}
function seatedLeg(side,extend){
  const data={fingerCurlL:.08,fingerCurlR:.08};
  if(side) data[side>0?'footL':'footR']={outX:.125,fwdZ:extend?-.66:-.40,liftY:extend?.14:.11,pitch:extend?.42:0,mode:'swing'};
  return data;
}
RAW_CLIPS.push(
  mobilityLesson({clipId:'seated-knee-extend',title:'坐姿交替伸膝',source:sittingRef,camera:'seated_legs',
    space:'膝前留出伸腿空间',cue:'小腿缓缓向前伸',release:'收回小腿，脚掌放平',
    tip:'大腿留在椅面，膝盖不锁死',pose:s=>seatedLeg(s,true),ranges:{anklePitchMax:25}}),
  mobilityLesson({clipId:'seated-knee-lift',title:'坐姿交替抬膝',source:sittingRef,camera:'seated_legs',
    space:'移开桌板和腿边的物品',cue:'屈膝，轻轻抬高',release:'脚落稳再换边',
    tip:'上身坐直，不向后仰',pose:s=>seatedLeg(s,false),ranges:{lowFootLiftM:.11}}),
  mobilityLesson({clipId:'seated-turn',title:'坐姿左右转体',source:sittingRef,reps:4,camera:'seated_turn',
    space:'身体两侧留出转身空间',cue:'上身轻轻转向一侧',release:'缓慢转回正中',
    tip:'臀部坐稳，头随上身自然转动',ranges:{torsoRotationMax:25},
    pose:s=>({spineRot:[0,.18*s,0],chestRot:[0,.24*s,0],armL:[.33,-.42,-.08],armR:[.33,.42,.08],
      elbowL:[1.48,0,0],elbowR:[1.48,0,0]})}),
  mobilityLesson({clipId:'seated-hand-wave',title:'坐姿握拳展指',both:true,camera:'seated_hands',
    source:{title:'Hand therapy active finger exercises',organization:'Cambridge University Hospitals NHS Foundation Trust',
      url:'https://www.cuh.nhs.uk/patient-information/hand-therapy-active-finger-exercises/'},
    space:'放下手中物品，手肘留有余地',cue:'轻轻握拳',release:'慢慢展开手指',
    tip:'手腕放松，轻握即可',ranges:{elbowFlexMax:133},
    pose:s=>({armL:[.24,0,-.14],armR:[.24,0,.14],elbowL:[2.30,0,0],elbowR:[2.30,0,0],
      wristL:[.15,-.18,0],wristR:[.15,.18,0],fingerCurlL:.02+.9*s,fingerCurlR:.02+.9*s,
      thumbOpposeL:.04+.68*s,thumbOpposeR:.04+.68*s})}),
  mobilityLesson({clipId:'stand-elbow-curl',title:'站姿交替弯举',camera:'standing_oblique',
    source:{title:'Chair exercises with seated arm exercises',organization:shoulderRef.organization,
      url:'https://www.uhsussex.nhs.uk/resources/chair-exercises-with-seated-arm-exercises/'},
    space:'双手空着，身前留空',cue:'弯曲手肘，轻抬前臂',release:'放下前臂',
    tip:'上臂留在身侧，不摆动身体',ranges:{elbowFlexMax:125},
    pose:s=>({armL:[.05,0,-.11],armR:[.05,0,.11],elbowL:[s>0?2.16:.24,0,0],elbowR:[s<0?2.16:.24,0,0]})}),
  mobilityLesson({clipId:'stand-arm-lift',title:'站姿双臂前举',source:shoulderRef,both:true,camera:'standing_oblique',
    space:'身前留出一臂距离',cue:'双手向前抬起',release:'双臂慢慢放回身侧',
    tip:'手肘微弯，手低于肩，避免耸肩',ranges:{shoulderFlexMax:68},
    pose:s=>({armL:[.04+1.13*s,0,-.06],armR:[.04+1.13*s,0,.06]})}),
  mobilityLesson({clipId:'stand-side-reach',title:'站姿侧向展臂',source:shoulderRef,
    space:'左右各留出一臂距离',cue:'一侧手臂向外展开',release:'手臂放回身侧',
    tip:'手肘微弯，身体保持直立',ranges:{shoulderAbdMax:70},
    pose:s=>({armL:[.04,0,s>0?-1.20:-.12],armR:[.04,0,s<0?1.20:.12]})}),
  mobilityLesson({clipId:'stand-side-bend',title:'站姿左右侧屈',reps:4,
    source:{title:'Flexibility exercises — Sideways bend',organization:'NHS',
      url:'https://www.nhs.uk/live-well/exercise/flexibility-exercises/'},
    space:'站稳后再侧屈，身体两侧留空',cue:'手沿腿侧轻轻下滑',release:'慢慢回正',
    tip:'双脚不动，面朝前方，不扭转',ranges:{torsoBendMax:14},
    pose:s=>({spineRot:[0,0,.23*s],armL:[0,0,-.09-.23*s],armR:[0,0,.09-.23*s]})})
);

// 点步先移重心再离地，落点和回程分别经过抬脚帧。静止侧的脚始终锁在地面。
function tapLesson(heel){
  const cue=heel?'脚跟向前轻点':'向侧方轻点脚尖', release='收回落稳，再换边';
  const spec=mobilityLesson({
    clipId:heel?'stand-heel-tap':'stand-side-tap',title:heel?'站姿交替点跟':'站姿交替侧点',
    source:heel?{title:'Heel digs',organization:'NHS',url:'https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/'}:
      {title:'Side taps, warm-up',organization:'Royal Papworth Hospital NHS Foundation Trust',
        url:'https://royalpapworth.nhs.uk/application/files/5817/1526/5730/PI-101-Physiotherapy-following-transplantation-v4.pdf'},
    space:heel?'前方留出一步，保持平稳':'两侧留出一步，保持平稳',cue,release,
    tip:'先站稳，再小幅点地。按自己的节奏，不必追赶示范',pose:()=>({}),
    ranges:{anklePitchMax:14,lowFootLiftM:.046},camera:'standing_oblique'});
  const frames=[spec.keyframes[0]];
  for(let rep=0;rep<6;rep++){
    const first=spec.keyframes[1+rep*2],last=spec.keyframes[2+rep*2],sign=rep%2?-1:1;
    const phase=(seconds,weight,reach=0,up=0)=>{
      const foot=heel?{outX:.115,fwdZ:-.184*reach,pitch:.225*reach}:
        {outX:.115+.152*reach,fwdZ:-.018*reach,pitch:-.113*reach};
      const shift=weight*sign, arm=shift*.32;
      const pose=makePose({pelvisPos:[.074*shift,.945-.042*weight,.007*weight],spineRot:[0,0,-.04*shift],
        chestRot:[0,.074*shift,0],armL:[.08-arm,0,-.15],armR:[.08+arm,0,.15],
        elbowL:[.40-.18*shift,0,0],elbowR:[.40+.18*shift,0,0],
        [sign>0?'footL':'footR']:{...foot,liftY:up,mode:reach?'swing':'floor'}});
      frames.push({...(seconds<2?first:last),t:first.t+seconds,pose,safeStop:seconds===0,beat:seconds===0});
    };
    phase(0,0);phase(.52,.9);phase(1.17,1,.49,.046);phase(2,1,1);phase(2.83,1,.49,.046);phase(3.48,.9);
  }
  frames.push(...spec.keyframes.slice(-2));
  const supportEvents=frames.slice(1).map((b,i)=>{
    const a=frames[i],free=f=>a.pose[f].mode==='swing'||b.pose[f].mode==='swing';
    const l=free('footL'),r=free('footR');
    return {startSec:a.t,endSec:b.t,leftFoot:l?'swing':'floor',rightFoot:r?'swing':'floor',
      leftHand:'free',rightHand:'free',pelvis:'free',knees:'free',exceptions:l?['swing_left']:r?['swing_right']:[]};
  });
  return {...spec,keyframes:frames,supportEvents};
}
const wristRef={title:'Wrist exercises',organization:'Leeds Teaching Hospitals NHS Trust',
  url:'https://www.leedsth.nhs.uk/patients/resources/wrist-exercises/'};
const deskArms={armL:[.18,0,-.115],armR:[.18,0,.115],elbowL:[1.46,0,0],elbowR:[1.46,0,0],
  fingerCurlL:.07,fingerCurlR:.07};
for(const lesson of [
  tapLesson(false),tapLesson(true),
  mobilityLesson({clipId:'seated-rhythm',title:'坐姿节奏踏步',camera:'seated_turn',
    source:{title:'Seated marching',organization:'Gloucestershire Hospitals NHS Foundation Trust',
      url:'https://www.gloshospitals.nhs.uk/your-visit/patient-information-leaflets/simple-exercises-encourage-weight-loss/'},
    space:'膝前和手肘两侧留空',cue:'小步抬脚，对侧摆臂',release:'落稳后再换侧',
    tip:'坐稳，不后仰，双手自然摆动',ranges:{lowFootLiftM:.075,shoulderSwingMax:33},
    pose:s=>({...s?{[s>0?'footL':'footR']:{outX:.125,fwdZ:-.399,liftY:.075,mode:'swing'}}:{},
      chestRot:[0,.1*s,0],armL:[.14-.41*s,0,-.145],armR:[.14+.41*s,0,.145],
      elbowL:[1.02-.29*s,0,0],elbowR:[1.02+.29*s,0,0]})}),
  mobilityLesson({clipId:'seated-wrist-flex',title:'坐姿手腕轻屈伸',camera:'seated_hands',source:wristRef,
    space:'前臂前方留空，放下手中物品',cue:'轻轻抬起手背',release:'向下放松手腕',both:true,
    tip:'前臂保持平稳，手指放松',ranges:{wristFlexMax:24},
    pose:s=>({...deskArms,wristL:[-.39+.78*s,0,0],wristR:[-.39+.78*s,0,0]})}),
  mobilityLesson({clipId:'stand-scapula',title:'站姿肩胛轻收',camera:'standing_oblique',both:true,
    source:{title:'Shoulder blade squeeze',organization:'NHS DynamicHealth',
      url:'https://www.dynamichealth.nhs.uk/help-and-advice/shoulder-pain'},
    space:'手肘后方留空',cue:'肩胛轻轻向后靠拢',release:'放松肩膀，回到中间',
    tip:'不要耸肩或向后仰',ranges:{shoulderExtMax:16},reps:4,
    pose:s=>({armL:[.15-.42*s,.27*s,-.14],armR:[.15-.42*s,-.27*s,.14],
      elbowL:[1.10+.2*s,0,0],elbowR:[1.10+.2*s,0,0],scapula:s})}),
  mobilityLesson({clipId:'seated-forearm',title:'坐姿前臂翻转',camera:'seated_hands',source:wristRef,both:true,
    space:'前臂两侧留空，双手放松',cue:'掌心慢慢转向上方',release:'掌心慢慢转回下方',
    tip:'屈肘贴近身体，手腕保持平直',ranges:{forearmRotationMax:65},
    pose:s=>({...deskArms,elbowL:[1.46,.44+2.26*s,0],elbowR:[1.46,-.44-2.26*s,0]})})
]){
  RAW_CLIPS.push({...lesson,version:'1.55.0',license:{...lesson.license,attribution:'Forestime v1.55'},
    reviewerRecord:defaultReviewerRecord('新增实验示范示意，速度只影响动画，未经过运动专业人员审核。')});
}
RAW_CLIPS.push(makeBrocade(RAW_CLIPS.find(c=>c.clipId==='stand-gentle-march'),makePose,defaultReviewerRecord));
RAW_CLIPS.push(fullBrocade(RAW_CLIPS.at(-1)));
RAW_CLIPS.push(...makeShortLessons(RAW_CLIPS,makePose,SEATED_BASE,defaultReviewerRecord));
RAW_CLIPS.push(...makeBandSeries(RAW_CLIPS,makePose,SEATED_BASE,defaultReviewerRecord));
refreshPractice(RAW_CLIPS);
RAW_CLIPS.push(...makePracticeSeries(RAW_CLIPS,makePose,SEATED_BASE,defaultReviewerRecord));
export const COACH_CLIPS = Object.freeze(RAW_CLIPS.map(finalizeClip));
export const COACH_CLIP_MAP = Object.freeze(Object.fromEntries(COACH_CLIPS.map(c => [c.clipId, c])));

export const COACH_ROUTINES = Object.freeze([
  Object.freeze({
    routineId: 'routine-5min-light',
    title: '5 分钟原地轻活动组合',
    category: 'B_standing',
    prepSec: 15,
    transitionSec: 10,
    exitSec: 15,
    segments: Object.freeze([
      Object.freeze({ clipId: 'stand-gentle-march', activeSec: 35 }),
      Object.freeze({ clipId: 'stand-shoulder-rolls', activeSec: 35 })
    ]),
    durationSec: 110,
    minRestSec: 110
  }),
  Object.freeze({
    routineId: 'routine-5min-seated',
    title: '5 分钟坐姿舒展组合',
    category: 'A_seated',
    prepSec: 15,
    transitionSec: 10,
    exitSec: 15,
    segments: Object.freeze([
      Object.freeze({ clipId: 'seated-chest-open', activeSec: 35 }),
      Object.freeze({ clipId: 'seated-heel-toe', activeSec: 35 })
    ]),
    durationSec: 110,
    minRestSec: 110
  })
]);

export function getClipById(clipId) {
  return COACH_CLIP_MAP[clipId] || null;
}

// ============================================================================
// 6. Strict Clinical Review Gate & Eligibility Evaluator (V32)
// ============================================================================

export function verifyClipGate(clip, options = {}) {
  const {
    remainingSec = Infinity,
    previewUnreviewed = false,
    allowPrototypes = false,
    confirmedEquipment = false
  } = options || {};

  if (!clip || typeof clip !== 'object') {
    return { playable: false, reason: 'missing_clip', message: '未找到指定跟练片段。', isPreviewOnly: false };
  }

  const currentSig = computeMotionSignature(clip);
  const rec = clip.reviewerRecord || {};
  const hasCompleteReview =
    clip.reviewStatus === 'approved' &&
    rec.reviewed === true &&
    typeof rec.reviewerName === 'string' && rec.reviewerName.trim().length > 0 &&
    typeof rec.credential === 'string' && rec.credential.trim().length > 0 &&
    typeof rec.reviewedAt === 'string' && rec.reviewedAt.trim().length > 0;

  const signatureMatches = hasCompleteReview && rec.approvedSignature === currentSig;
  const reviewModified = hasCompleteReview && rec.approvedSignature !== currentSig;

  if (clip.prototypeOnly && !allowPrototypes && !previewUnreviewed) {
    return {
      playable: false,
      reason: 'prototype_only',
      message: '该内容目前仅为内部技术样片，正式版暂未上架。',
      isPreviewOnly: false
    };
  }

  if (!signatureMatches && !previewUnreviewed) {
    return {
      playable: false,
      reason: reviewModified ? 'modified_since_review' : 'unreviewed',
      message: reviewModified
        ? '该片段在审核后发生改动，须重新通过专业复核后方可播放。'
        : '该片段尚未通过合资格运动专业人员复核，正式入口已关闭。',
      isPreviewOnly: false
    };
  }

  const rem = Number.isFinite(remainingSec) ? remainingSec : 0;
  if (rem < clip.minRestSec) {
    return {
      playable: false,
      reason: 'insufficient_time',
      message: `当前剩余休息不足 ${clip.minRestSec} 秒，已保留普通休息，不启动本片段。`,
      isPreviewOnly: !signatureMatches && !!previewUnreviewed
    };
  }

  if (clip.requiresPerSessionConfirm && !confirmedEquipment && !previewUnreviewed) {
    return {
      playable: false,
      reason: 'equipment_confirm_required',
      message: '器械、墙面或地面练习须先逐项确认安全与环境条件后再开始。',
      isPreviewOnly: false
    };
  }

  return {
    playable: true,
    reason: signatureMatches ? 'approved' : 'preview_unreviewed',
    message: signatureMatches ? '已通过审核，可按舒适幅度跟随。' : '【开发/验收预览】未审样片，仅供内部审查与接触测试。',
    isPreviewOnly: !signatureMatches
  };
}

export function listPlayableClips(options = {}) {
  return COACH_CLIPS.filter(c => verifyClipGate(c, options).playable);
}

export const getPlayableClips = listPlayableClips;
export const filterPlayableClips = listPlayableClips;

export function hasAnyApprovedProductionClip() {
  return COACH_CLIPS.some(c => verifyClipGate(c, { remainingSec: 9999, previewUnreviewed: false, confirmedEquipment: true }).playable);
}

// ============================================================================
// 7. Absolute-Time Pose Sampler with Quaternion SLERP & Unified Side Mapping
// ============================================================================

function lerp3(a, b, t) {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function slerpEuler(ea, eb, t) {
  const qa = eulerXYZToQuat(ea[0], ea[1], ea[2]);
  const qb = eulerXYZToQuat(eb[0], eb[1], eb[2]);
  return slerpQuat(qa, qb, t);
}

function lerpFoot(fa, fb, t) {
  // 离地和回落使用整段插值。半程切换支撑模式会令脚踝瞬移。
  const mobile=fa.mode==='floor'?fb.mode:fa.mode;
  const mode=t<=0?fa.mode:t>=1?fb.mode:mobile==='floor_toe'?(t<.5?fa.mode:fb.mode):mobile;
  return {
    outX: mix(fa.outX, fb.outX, t),
    liftY: mix(fa.liftY, fb.liftY, t),
    fwdZ: mix(fa.fwdZ, fb.fwdZ, t),
    pitch: mix(fa.pitch, fb.pitch, t),
    mode
  };
}

// 非均匀关键帧的保形切线。通过点保持速度，触地、停顿和换向时速度归零。
function travel(keys,i,j,t,get){
  const a=keys[i],b=keys[j],v=get(a.pose);
  if(i===j)return v;
  const dt=b.t-a.t,u=(t-a.t)/dt,w=get(b.pose),s=(w-v)/dt;
  if(!s)return v;
  const slope=d=>d*s>0?2*d*s/(d+s):0;
  const p=keys[i-1],q=keys[j+1];
  const m=p?slope((v-get(p.pose))/(a.t-p.t)):0,n=q?slope((get(q.pose)-w)/(q.t-b.t)):0;
  return mix(v,w,smoothStep(u))+dt*u*(u-1)*((u-1)*m+u*n);
}

// 云手与开弓在相邻掌势同向时保留少量连续转腕速度。以短弧四元数切向量求值，
// 反向与固定手势仍停稳，无欧拉角跨 ±π 时的反绕。
function palmArc(keys,i,j,part,u,toQ){
  const a=toQ(keys[i].pose[part]);
  if(i===j)return a;
  const b=toQ(keys[j].pose[part]);
  const dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]+v[3]*w[3];
  const dt=keys[j].t-keys[i].t;
  const tangent=(k,p,q)=>{
    if(!keys[k-1]||!keys[k+1])return 0;
    const center=toQ(keys[k].pose[part]);
    const before=toQ(keys[k-1].pose[part]),after=toQ(keys[k+1].pose[part]);
    const x=dot(before,center),y=dot(after,center);
    if(Math.abs(x)<.22||Math.abs(y)<.22)return 0;
    const aLen=Math.sqrt(Math.max(0,1-x*x)),bLen=Math.sqrt(Math.max(0,1-y*y));
    if(aLen*bLen<1e-7)return 0;
    const align=clamp(Math.sign(x*y)*(x*y-dot(before,after))/(aLen*bLen),0,1);
    const v0=aLen/(keys[k].t-keys[k-1].t),v1=bLen/(keys[k+1].t-keys[k].t);
    return .86*align*Math.min(v0,v1)*dt/Math.max(1e-6,Math.sqrt(1-Math.min(1,dot(p,q)**2)));
  };
  const s=smoothStep(u)+u*(u-1)*((u-1)*tangent(i,a,b)+u*tangent(j,a,b));
  return slerpQuat(a,b,s);
}

export function getSupportEventAt(clip, tSec) {
  const t = clamp(tSec, 0, clip.durationSec);
  for (let i = 0; i < clip.supportEvents.length; i++) {
    const ev = clip.supportEvents[i];
    if (t >= ev.startSec && (t < ev.endSec || i === clip.supportEvents.length - 1)) {
      return ev;
    }
  }
  return clip.supportEvents[clip.supportEvents.length - 1] || null;
}

// 这几节旧课把动作说明写在到达目标姿态的帧上。字幕按开始移动的时点展示；
// 保留准备提示，后续各段以起始帧为界。动作签名、骨架插值和接触事件仍按原帧计算。
const approachAt = new Map([
  ['seated-chest-open',4], ['seated-heel-toe',4], ['stand-gentle-march',5],
  ['stand-shoulder-rolls',2], ['wall-pushup-proto',4],
  ['band-low-pull-proto',10], ['ring-gentle-squeeze-proto',6]
]);
const cueTimelines = new WeakMap();
function displayTimeline(clip) {
  let rows = cueTimelines.get(clip);
  if (rows) return rows;
  const frames=clip.keyframes, opening=approachAt.get(clip.clipId);
  if(clip.cameraPreset==='side_floor'){
    // 地垫课只演示支撑位，不能把旧分镜里未实际演出的站起或落膝动作作为下步提示。
    const support=frames.findIndex(k=>k.pose.handIKMode==='floor');
    const indices=[support,frames.findIndex(k=>k.t===25),frames.findIndex(k=>k.t===36),support,frames.length-1];
    rows=[[0,'先观察支撑位置'],[clip.prepSec,'缓慢下放'],[25,'平稳回到起始位'],
      [36,'按自己的节奏放松'],[48,'示范结束，慢慢收势']].map(([at,caption],i)=>({
        at,caption,staticStepTitle:caption,userSide:'both',subCaption:clip.safeStopHints,
        audioCue:caption,index:Math.max(0,indices[i]),phase:i===0?'prep':i===4?'exit':'active'
      }));
  }else{
    rows=[];
    for(let i=0;i<frames.length;i++){
      const f=frames[i], prev=frames[i-1];
      // 点步的同一拍包含移重心、抬脚、落点三帧。只提示下一项不同的动作。
      if(prev && prev.caption===f.caption && prev.userSide===f.userSide &&
        prev.staticStepTitle===f.staticStepTitle && (!clip.forms||clip.cameraPreset==='brocade'||clip.clipId==='tai-chi-24'))continue;
      const row={at:f.t,index:i,caption:f.caption,staticStepTitle:f.staticStepTitle,userSide:f.userSide,
        subCaption:f.subCaption,audioCue:f.audioCue};
      if(opening!==undefined && i>0){
        row.at=i===1?opening:prev.t;
        if(i===frames.length-1){
          row.caption=row.staticStepTitle='按自己的节奏放松';
          row.userSide='both';
          row.audioCue='';
        }else if(clip.clipId==='stand-gentle-march' && f.userSide==='both' && prev.userSide!=='both'){
          row.userSide=prev.userSide;
        }
        // 抬跟、握圈在第一段已经开始左右计数，其他旧课先显示就位提示。
        const preparing=i===1 && f.userSide==='both';
        row.phase=i===frames.length-1?'exit':preparing?'prep':'active';
      }
      rows.push(row);
    }
  }
  cueTimelines.set(clip,rows);
  return rows;
}

/**
 * Sample a clip deterministically at absolute clip time `timeSec`.
 * Returns SLERP-interpolated quaternions mapped onto anatomical rig left/right
 * using the single `resolveSideState(userSide, mirrored)` variable!
 */
export function sampleClipAt(clip, timeSec, opts = {}) {
  // 扶墙侧点从背侧取景，随取景反向映射骨架，口令仍使用练习者的左右。
  const rearView=clip.cameraPreset==='rear_tap'||clip.cameraPreset==='rear_hip';
  const mirrored = rearView?opts.mirrored===false:opts.mirrored!==false;
  const t = clamp(Number.isFinite(timeSec) ? timeSec : 0, 0, clip.durationSec);
  const kfs = clip.keyframes;
  let i0 = 0;
  let i1 = 0;
  for (let i = 0; i < kfs.length; i++) {
    if (kfs[i].t <= t) i0 = i;
    if (kfs[i].t >= t) { i1 = i; break; }
    i1 = i;
  }
  const k0 = kfs[i0];
  const k1 = kfs[i1];
  const span = Math.max(1e-6, k1.t - k0.t);
  const rawU = i0 === i1 ? 0 : clamp((t - k0.t) / span, 0, 1);
  const tap=clip.clipId==='stand-heel-tap'||clip.clipId==='band-side-tap';
  const pulling=clip.clipId==='band-curl'||clip.clipId==='band-seated-open';
  // 第一圈肩展等到准备提示结束后再抬手。长带起落用五次曲线缓启、缓停。
  const sweep=clip.clipId==='stand-shoulder-rolls'&&i0===0?clamp((t-2)/6,0,1):rawU;
  const u=pulling?sweep**3*(10+sweep*(6*sweep-15)):smoothStep(sweep);

  const floorDemo = clip.cameraPreset === 'side_floor';
  // 地面课从支撑位示范，不让缺少下地动作的两个姿势在半途硬切。
  const startPose = floorDemo ? kfs.find(k=>k.pose.handIKMode==='floor').pose : null;
  const brocade=clip.cameraPreset==='brocade'?brocadePose(kfs,i0,i1,t):null;
  const calm=clip.cameraPreset==='front_calm'?shapeTrack(kfs,i0,i1,t):null;
  const flowing=brocade||(calm&&(clip.clipId==='tai-chi-24'?atTaiChi(calm,t):softenHold(calm,t,clip.durationSec)));
  const p0 = flowing||(floorDemo && (k0.phase==='exit'||k0.pose.handIKMode!=='floor') ? startPose : k0.pose);
  const p1 = flowing||(floorDemo && (k1.phase==='exit'||k1.pose.handIKMode!=='floor') ? startPose : k1.pose);

  // Interpolate user-perspective pose via SLERP for all rotational joints
  const qPelvis = slerpEuler(p0.pelvisRot, p1.pelvisRot, u);
  const qSpine = slerpEuler(p0.spineRot, p1.spineRot, u);
  const qChest = slerpEuler(p0.chestRot, p1.chestRot, u);
  const qHead = slerpEuler(p0.headRot, p1.headRot, u);
  const qUserArmL = slerpEuler(p0.armL, p1.armL, u);
  const qUserArmR = slerpEuler(p0.armR, p1.armR, u);
  const qUserElbowL = slerpEuler(p0.elbowL, p1.elbowL, u);
  const qUserElbowR = slerpEuler(p0.elbowR, p1.elbowR, u);
  // 抱圆和展臂时先抬掌再水平转向。沿前臂轴扭转无法改变指尖方向。
  const palmQ=([a,b,c])=>[Math.sin(a/2)*Math.cos((b-c)/2),Math.cos(a/2)*Math.sin((b+c)/2),
    -Math.sin(a/2)*Math.sin((b-c)/2),Math.cos(a/2)*Math.cos((b+c)/2)];
  const wrist=part=>flowing&&(brocade||clip.clipId==='tai-chi-24')?
    palmArc(kfs,i0,i1,part,rawU,palmQ):
    p0.handIKMode==='calm'?slerpQuat(palmQ(p0[part]),palmQ(flowing?k1.pose[part]:p1[part]),u):slerpEuler(p0[part],p1[part],u);
  const qUserWristL=wrist('wristL'),qUserWristR=wrist('wristR');

  const pelvisPos = lerp3(p0.pelvisPos, p1.pelvisPos, u);
  const userFootL = lerpFoot(p0.footL, p1.footL, u);
  const userFootR = lerpFoot(p0.footR, p1.footR, u);
  if(tap&&i0!==i1){
    // 重心先走，活动脚沿单条弧线越过最高点。支撑脚不会因邻帧而滑动。
    for(let n=0;n<3;n++)pelvisPos[n]=travel(kfs,i0,i1,t,p=>p.pelvisPos[n]);
    for(const side of ['footL','footR']){
      const f=side==='footL'?userFootL:userFootR;
      if(f.mode==='swing')for(const axis of ['outX','fwdZ','pitch'])f[axis]=travel(kfs,i0,i1,t,p=>p[side][axis]);
    }
  }
  if(clip.clipId==='stand-gentle-march'&&t>=8&&t<32){
    // 抬脚慢于承重换边，回程则先落稳脚再收回重心。
    const phase=(t-8)%6,sign=Math.floor((t-8)/6)%2?-1:1;
    const rise=Math.min(phase,6-phase);
    const weight=smoothStep(clamp(rise/2)),v=smoothStep(clamp((rise-.86)/2.14));
    const center=t>=11&&t<=29?mix(weight,Math.sin(Math.min(1,rise/2)*Math.PI*.5),.48):weight;
    pelvisPos[0]=.085*center*sign;
    const f=sign>0?userFootL:userFootR;
    f.mode=v>0?'swing':'floor';f.liftY=.118*v;f.fwdZ=-.079*v;f.pitch=-.094*v;
  }
  const userFingerL = mix(p0.fingerCurlL, p1.fingerCurlL, u);
  const userFingerR = mix(p0.fingerCurlR, p1.fingerCurlR, u);
  const userThumbL = mix(p0.thumbOpposeL, p1.thumbOpposeL, u);
  const userThumbR = mix(p0.thumbOpposeR, p1.thumbOpposeR, u);

  // Project USER left/right onto RIG anatomical left/right via single mirror rule!
  // Recall: anatomical rig LEFT is x < 0, anatomical rig RIGHT is x > 0.
  // When mirrored=true (default): USER LEFT -> RIG RIGHT (x > 0, viewer's screen LEFT)!
  // When mirrored=false:          USER LEFT -> RIG LEFT  (x < 0, viewer's screen RIGHT)!
  const flipQuatX = q => [q[0], -q[1], -q[2], q[3]]; // mirror across YZ plane (negate ry, rz)

  const rigPelvisPos = mirrored ? [-pelvisPos[0], pelvisPos[1], pelvisPos[2]] : pelvisPos;
  const rigPelvisQ = mirrored ? flipQuatX(qPelvis) : qPelvis;
  const rigSpineQ = mirrored ? flipQuatX(qSpine) : qSpine;
  const rigChestQ = mirrored ? flipQuatX(qChest) : qChest;
  const rigHeadQ = mirrored ? flipQuatX(qHead) : qHead;

  const rigArmLQ = mirrored ? flipQuatX(qUserArmR) : qUserArmL;
  const rigArmRQ = mirrored ? flipQuatX(qUserArmL) : qUserArmR;
  const rigElbowLQ = mirrored ? flipQuatX(qUserElbowR) : qUserElbowL;
  const rigElbowRQ = mirrored ? flipQuatX(qUserElbowL) : qUserElbowR;
  const rigWristLQ = mirrored ? flipQuatX(qUserWristR) : qUserWristL;
  const rigWristRQ = mirrored ? flipQuatX(qUserWristL) : qUserWristR;

  const rigFootL = mirrored ? userFootR : userFootL;
  const rigFootR = mirrored ? userFootL : userFootR;
  const rigFingerL = mirrored ? userFingerR : userFingerL;
  const rigFingerR = mirrored ? userFingerL : userFingerR;
  const rigThumbL = mirrored ? userThumbR : userThumbL;
  const rigThumbR = mirrored ? userThumbL : userThumbR;

  const cues=displayTimeline(clip);
  let ci=Math.min(i0,cues.length-1);
  while(ci>0 && cues[ci].at>t)ci--;
  while(ci+1<cues.length && cues[ci+1].at<=t)ci++;
  const cue=cues[ci], nextCue=cues[ci+1];
  const activeUserSide = cue.userSide || 'both';
  const sideState = rearView?
    {...resolveSideState(activeUserSide,opts.mirrored!==false),rigSide:resolveSideState(activeUserSide,mirrored).rigSide}:
    resolveSideState(activeUserSide, mirrored);

  // Ring hand mapped via the EXACT SAME side resolver!
  const rawRingUser = u < 0.5 ? p0.ringHandUserSide : p1.ringHandUserSide;
  const ringRigSide = rawRingUser === 'left' || rawRingUser === 'right'
    ? resolveSideState(rawRingUser, mirrored).rigSide
    : 'none';

  // 侧面地垫课在准备和收势时也展示同一个支撑位，接触点必须与上方 startPose 一致。
  const supportEvent = floorDemo ? {
    leftFoot:'floor_toe',rightFoot:'floor_toe',leftHand:'floor',rightHand:'floor',
    pelvis:'free',knees:clip.posture==='floor_knees'?'floor':'free',exceptions:[]
  } : getSupportEventAt(clip, t);
  const rigSupportLeftFoot = supportEvent ? (mirrored ? supportEvent.rightFoot : supportEvent.leftFoot) : 'floor';
  const rigSupportRightFoot = supportEvent ? (mirrored ? supportEvent.leftFoot : supportEvent.rightFoot) : 'floor';
  const rigSupportLeftHand = supportEvent ? (mirrored ? supportEvent.rightHand : supportEvent.leftHand) : 'free';
  const rigSupportRightHand = supportEvent ? (mirrored ? supportEvent.leftHand : supportEvent.rightHand) : 'free';

  const gesturing=p0.handIKMode==='calm';
  const gesture=(a,b)=>{
    const v=lerp3(a,b,u);
    if(mirrored)v[0]*=-1;
    return v;
  };
  const nextForm=clip.forms&&!brocade&&k0.formIndex>=0?clip.forms[k0.formIndex+1]?.name||'放松':null;

  return {
    clipId: clip.clipId,
    tSec: t,
    durationSec: clip.durationSec,
    progress: clip.durationSec > 0 ? t / clip.durationSec : 1,
    phase: cue.phase||k0.phase,
    safeStop: !!k0.safeStop&&(!flowing||(rigFootL.mode==='floor'&&rigFootR.mode==='floor')),
    keyframeIndex: i0,
    cueFrameIndex:cue.index,
    cueText:cue.caption,
    caption: formatSideCaption(cue.caption, activeUserSide, opts.mirrored!==false),
    subCaption: cue.subCaption || '',
    audioCue: cue.audioCue || '',
    formIndex:k0.formIndex??-1,
    nextLabel: nextForm||nextCue?.staticStepTitle||'示范即将结束',
    nextCueText:nextCue?.caption,
    nextCueSide:nextCue?.userSide,
    side: sideState,
    posture: u < 0.5 ? p0.posture : p1.posture,
    rig: {
      pelvisPos: rigPelvisPos,
      pelvisQuat: rigPelvisQ,
      spineQuat: rigSpineQ,
      chestQuat: rigChestQ,
      scapula: mix(p0.scapula||0,p1.scapula||0,u),
      ...(brocade?{thigh:brocade.thigh,reach:brocade.reach,bow:brocade.bow,
        indexOpenL:mirrored?brocade.indexOpenR:brocade.indexOpenL,
        indexOpenR:mirrored?brocade.indexOpenL:brocade.indexOpenR}:{}),
      headQuat: rigHeadQ,
      armLQuat: rigArmLQ,
      armRQuat: rigArmRQ,
      elbowLQuat: rigElbowLQ,
      elbowRQuat: rigElbowRQ,
      wristLQuat: rigWristLQ,
      wristRQuat: rigWristRQ,
      fingerCurlL: rigFingerL,
      fingerCurlR: rigFingerR,
      thumbOpposeL: rigThumbL,
      thumbOpposeR: rigThumbR,
      // World-space foot targets: rig anatomical left is -outX, rig anatomical right is +outX
      footL: { x: -rigFootL.outX, y: rigFootL.liftY, z: rigFootL.fwdZ, pitch: rigFootL.pitch, mode: rigFootL.mode },
      footR: { x:  rigFootR.outX, y: rigFootR.liftY, z: rigFootR.fwdZ, pitch: rigFootR.pitch, mode: rigFootR.mode },
      handIKMode: u < 0.5 ? p0.handIKMode : p1.handIKMode,
      gestureL: gesturing?(mirrored?gesture(p0.gestureR,p1.gestureR):gesture(p0.gestureL,p1.gestureL)):null,
      gestureR: gesturing?(mirrored?gesture(p0.gestureL,p1.gestureL):gesture(p0.gestureR,p1.gestureR)):null,
      handWallY: mix(p0.handWallY, p1.handWallY, u),
      handWallSpread: mix(p0.handWallSpread, p1.handWallSpread, u),
      handFloorSpread: mix(p0.handFloorSpread, p1.handFloorSpread, u),
      handFloorZ: mix(p0.handFloorZ, p1.handFloorZ, u),
      bandTension: mix(p0.bandTension, p1.bandTension, u),
      pressLoad: mix(p0.pressLoad||0,p1.pressLoad||0,u),
      pinShift: (mirrored?-1:1)*mix(p0.pinShift||0,p1.pinShift||0,u),
      ringSqueeze: mix(p0.ringSqueeze, p1.ringSqueeze, u),
      ringRigSide
    },
    support: {
      leftFoot: rigSupportLeftFoot,
      rightFoot: rigSupportRightFoot,
      leftHand: rigSupportLeftHand,
      rightHand: rigSupportRightHand,
      pelvis: supportEvent ? supportEvent.pelvis : 'free',
      knees: supportEvent ? supportEvent.knees : 'free',
      exceptions: supportEvent ? supportEvent.exceptions : []
    }
  };
}
