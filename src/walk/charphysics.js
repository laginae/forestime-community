// SPDX-License-Identifier: MPL-2.0
// Pure-JS, zero-DOM, zero-Three.js character physics, style schema & emote state machine for Forestime v1.27.
// Covers: TravelerStyle canonical serialization, dual-foot terrain/stair IK, spring-damper secondary motion,
// 4-segment hierarchical turn lag, gentle trunk/wall shoulder avoidance, 3-speed gait blending, and 7 interruptible emotes.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ============================================================================
// 1. Canonical Local-Only TravelerStyle Serialization (Contract Section 3.1)
// ============================================================================

export const STYLE_KEYS = Object.freeze([
  'h', 'b', 'f', 'hr', 'os', 'sc', 'scc', 'cl', 'ht', 'bp', 'wg', 'wgc'
]);

export const STYLE_SPEC = Object.freeze({
  h:   Object.freeze({ prop: 'height100',   min: 90, max: 112, def: 100 }),
  b:   Object.freeze({ prop: 'build',       min: 0,  max: 2,   def: 1 }),
  f:   Object.freeze({ prop: 'face',        min: 0,  max: 2,   def: 1 }),
  hr:  Object.freeze({ prop: 'hairVariant', min: 0,  max: 5,   def: 0 }),
  os:  Object.freeze({ prop: 'outfitStyle', min: 0,  max: 3,   def: 0 }),
  sc:  Object.freeze({ prop: 'scarf',       min: 0,  max: 1,   def: 1 }),
  scc: Object.freeze({ prop: 'scarfColor',  min: 0,  max: 5,   def: 0 }),
  cl:  Object.freeze({ prop: 'cloak',       min: 0,  max: 1,   def: 1 }),
  ht:  Object.freeze({ prop: 'hat',         min: 0,  max: 3,   def: 0 }),
  bp:  Object.freeze({ prop: 'backpack',    min: 0,  max: 1,   def: 1 }),
  wg:  Object.freeze({ prop: 'wingType',    min: 0,  max: 3,   def: 0 }),
  wgc: Object.freeze({ prop: 'wingColor',   min: 0,  max: 5,   def: 0 })
});

export const STYLE_OPTIONS = Object.freeze({
  build: Object.freeze(['纤细', '匀称', '宽厚']),
  buildIds: Object.freeze(['slim', 'balanced', 'broad']),
  face: Object.freeze(['柔和', '经典', '清俊']),
  faceIds: Object.freeze(['soft', 'classic', 'refined']),
  hairVariant: Object.freeze(['经典发型', '层次波波', '飘逸长发', '高马尾', '文雅发髻', '温柔波浪']),
  hairVariantIds: Object.freeze(['legacy', 'layered_bob', 'long_flowing', 'high_ponytail', 'scholar_bun', 'soft_waves']),
  outfitStyle: Object.freeze(['森林行装', '古风长袍', '现代休闲服', '探险服']),
  outfitStyleIds: Object.freeze(['classic', 'hanfu', 'casual', 'explorer']),
  scarfColor: Object.freeze(['随衣配色', '枫红', '暖金', '松青', '月白', '晴蓝']),
  scarfColorHex: Object.freeze([null, '#c6463b', '#e6b754', '#2c7a6c', '#eef3f7', '#5a94c8']),
  hat: Object.freeze(['无帽', '遮阳草帽', '软呢贝雷帽', '竹编斗笠']),
  hatIds: Object.freeze(['none', 'sunhat', 'beret', 'bamboo_conical']),
  wingType: Object.freeze(['森羽叶翼', '晶叶琉璃', '东方鹤羽', '星光丝带']),
  wingTypeIds: Object.freeze(['feathered', 'crystal_leaf', 'crane_plume', 'starlight_ribbon']),
  wingColor: Object.freeze(['随衣配色', '翠玉', '金霞', '月蓝', '樱粉', '鹤雪']),
  wingColorPalettes: Object.freeze([
    null,
    ['#2a8f75', '#8be4b8', '#dffcf0'],
    ['#d98032', '#ffd168', '#fff4cc'],
    ['#3d7ec2', '#8ed4ff', '#e4f6ff'],
    ['#d97296', '#ffbdd5', '#fff0f6'],
    ['#d6e2ea', '#f7fafc', '#ffffff']
  ])
});

export const DEFAULT_TRAVELER_STYLE = Object.freeze({
  h: 100, b: 1, f: 1, hr: 0, os: 0, sc: 1, scc: 0, cl: 1, ht: 0, bp: 1, wg: 0, wgc: 0
});

const ENUM_LOOKUP = {
  b: { slim: 0, balanced: 1, broad: 2 },
  f: { soft: 0, classic: 1, refined: 2 },
  hr: { legacy: 0, layered_bob: 1, long_flowing: 2, high_ponytail: 3, scholar_bun: 4, soft_waves: 5 },
  os: { classic: 0, hanfu: 1, casual: 2, explorer: 3 },
  ht: { none: 0, sunhat: 1, beret: 2, bamboo_conical: 3 },
  wg: { feathered: 0, crystal_leaf: 1, crane_plume: 2, starlight_ribbon: 3 }
};

function parseStrictUnsignedInt(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return NaN;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : NaN;
}

export function serializeTravelerStyle(style) {
  const s = normalizeTravelerStyle(style);
  return 'style|v1|' + STYLE_KEYS.map(k => `${k}=${s[k]}`).join('|');
}

export function isDefaultTravelerStyle(style) {
  if (!style) return true;
  const s = normalizeTravelerStyle(style);
  for (const k of STYLE_KEYS) {
    if (s[k] !== DEFAULT_TRAVELER_STYLE[k]) return false;
  }
  return true;
}

export function parseTravelerStyle(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 180) return null;
  const parts = raw.split('|');
  if (parts.length < 3 || parts[0] !== 'style' || parts[1] !== 'v1') return null;
  const seen = new Set();
  const vals = { ...DEFAULT_TRAVELER_STYLE };
  for (let i = 2; i < parts.length; i++) {
    const seg = parts[i];
    const eq = seg.indexOf('=');
    if (eq <= 0 || eq !== seg.lastIndexOf('=')) return null;
    const key = seg.slice(0, eq);
    const valStr = seg.slice(eq + 1);
    const spec = STYLE_SPEC[key];
    if (!spec || seen.has(key)) return null;
    const n = parseStrictUnsignedInt(valStr);
    if (!Number.isInteger(n) || n < spec.min || n > spec.max) return null;
    seen.add(key);
    vals[key] = n;
  }
  const normalized = 'style|v1|' + STYLE_KEYS.map(k => `${k}=${vals[k]}`).join('|');
  return enrichStyleObject(vals, normalized);
}

function coerceField(key, rawVal) {
  const spec = STYLE_SPEC[key];
  if (rawVal === undefined || rawVal === null) return spec.def;
  if (key === 'h' && typeof rawVal === 'number' && Number.isFinite(rawVal)) {
    if (rawVal > 0 && rawVal <= 2.5) return clamp(Math.round(rawVal * 100), spec.min, spec.max);
    return clamp(Math.round(rawVal), spec.min, spec.max);
  }
  if ((key === 'sc' || key === 'cl' || key === 'bp') && typeof rawVal === 'boolean') {
    return rawVal ? 1 : 0;
  }
  if (typeof rawVal === 'string') {
    const map = ENUM_LOOKUP[key];
    if (map && Object.prototype.hasOwnProperty.call(map, rawVal)) return map[rawVal];
    const num = Number(rawVal);
    if (Number.isFinite(num)) {
      if (key === 'h' && num > 0 && num <= 2.5) return clamp(Math.round(num * 100), spec.min, spec.max);
      return clamp(Math.round(num), spec.min, spec.max);
    }
    return spec.def;
  }
  if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
    return clamp(Math.round(rawVal), spec.min, spec.max);
  }
  return spec.def;
}

function enrichStyleObject(vals, serialized = null) {
  const out = {
    h: vals.h, b: vals.b, f: vals.f, hr: vals.hr, os: vals.os,
    sc: vals.sc, scc: vals.scc, cl: vals.cl, ht: vals.ht, bp: vals.bp,
    wg: vals.wg, wgc: vals.wgc,
    height: +(vals.h / 100).toFixed(2),
    height100: vals.h,
    build: STYLE_OPTIONS.buildIds[vals.b],
    face: STYLE_OPTIONS.faceIds[vals.f],
    hairVariant: STYLE_OPTIONS.hairVariantIds[vals.hr],
    outfitStyle: STYLE_OPTIONS.outfitStyleIds[vals.os],
    scarf: vals.sc === 1,
    scarfColor: vals.scc,
    cloak: vals.cl === 1,
    hat: STYLE_OPTIONS.hatIds[vals.ht],
    backpack: vals.bp === 1,
    wingType: STYLE_OPTIONS.wingTypeIds[vals.wg],
    wingColor: vals.wgc
  };
  out.isDefault = STYLE_KEYS.every(k => out[k] === DEFAULT_TRAVELER_STYLE[k]);
  out.normalized = serialized || ('style|v1|' + STYLE_KEYS.map(k => `${k}=${out[k]}`).join('|'));
  return out;
}

export function normalizeTravelerStyle(input) {
  if (!input) return enrichStyleObject({ ...DEFAULT_TRAVELER_STYLE });
  if (typeof input === 'string') {
    return parseTravelerStyle(input) || enrichStyleObject({ ...DEFAULT_TRAVELER_STYLE });
  }
  if (typeof input !== 'object') return enrichStyleObject({ ...DEFAULT_TRAVELER_STYLE });
  const vals = { ...DEFAULT_TRAVELER_STYLE };
  const aliases = {
    h: ['h', 'height100', 'height'],
    b: ['b', 'build'],
    f: ['f', 'face'],
    hr: ['hr', 'hairVariant'],
    os: ['os', 'outfitStyle'],
    sc: ['sc', 'scarf'],
    scc: ['scc', 'scarfColor'],
    cl: ['cl', 'cloak'],
    ht: ['ht', 'hat'],
    bp: ['bp', 'backpack'],
    wg: ['wg', 'wingType'],
    wgc: ['wgc', 'wingColor']
  };
  for (const key of STYLE_KEYS) {
    for (const alias of aliases[key]) {
      if (input[alias] !== undefined && input[alias] !== null) {
        vals[key] = coerceField(key, input[alias]);
        break;
      }
    }
  }
  return enrichStyleObject(vals);
}

// ============================================================================
// 2. Seven Interruptible Contextual Emotes & Postures (Contract Section 3.3)
// ============================================================================

export const EMOTE_IDS = Object.freeze([
  'inspect', 'sit_grass', 'lean_read', 'tea_stretch', 'pet', 'pick_leaf', 'cliff_gaze'
]);

export const EMOTE_META = Object.freeze({
  inspect: Object.freeze({
    id: 'inspect', label: '蹲察花草', shortLabel: '蹲察',
    propKind: 'none', propSocket: 'right', duration: 0, loop: true, allowIndoor: false,
    notice: '蹲下轻看身旁的野花与枝叶 · 移动或按 Esc 随时起身'
  }),
  sit_grass: Object.freeze({
    id: 'sit_grass', label: '草地静坐', shortLabel: '草地坐',
    propKind: 'none', propSocket: 'right', duration: 0, loop: true, allowIndoor: false,
    notice: '在柔软草坡上放松坐下小憩 · 移动或按 Esc 随时起身'
  }),
  lean_read: Object.freeze({
    id: 'lean_read', label: '靠树阅读', shortLabel: '靠树读',
    propKind: 'book', propSocket: 'left', duration: 0, loop: true, allowIndoor: true,
    notice: '倚树翻开随身手卷静静阅读 · 移动或按 Esc 随时收卷'
  }),
  tea_stretch: Object.freeze({
    id: 'tea_stretch', label: '品茶舒展', shortLabel: '喝茶',
    propKind: 'teacup', propSocket: 'right', duration: 6.4, loop: false, allowIndoor: true,
    notice: '轻啜一口热茶，舒展肩背与双臂'
  }),
  pet: Object.freeze({
    id: 'pet', label: '轻抚生灵', shortLabel: '抚摸',
    propKind: 'none', propSocket: 'right', duration: 4.8, loop: false, allowIndoor: true,
    notice: '半蹲探手，轻柔安抚身旁的小生灵'
  }),
  pick_leaf: Object.freeze({
    id: 'pick_leaf', label: '拾叶赏瓣', shortLabel: '拾叶',
    propKind: 'leaf', propSocket: 'right', duration: 5.4, loop: false, allowIndoor: false,
    notice: '俯身拾起一片季风落叶，举至微光下细看'
  }),
  cliff_gaze: Object.freeze({
    id: 'cliff_gaze', label: '临风眺望', shortLabel: '眺望',
    propKind: 'none', propSocket: 'right', duration: 0, loop: true, allowIndoor: false,
    notice: '迎着山风远眺云海与群峰 · 移动或按 Esc 随时结束'
  })
});

const _IDLE_POSE = Object.freeze({
  hipDrop: 0, torsoPitch: 0, torsoYaw: 0, torsoRoll: 0,
  headPitch: 0, headYaw: 0, headRoll: 0,
  leftArm: Object.freeze([0, 0, 0]), rightArm: Object.freeze([0, 0, 0]),
  leftElbow: 0, rightElbow: 0,
  leftLeg: 0, rightLeg: 0, leftLegZ: 0, rightLegZ: 0,
  leftKnee: 0, rightKnee: 0,
  leftAnkle: 0, rightAnkle: 0,
  cloakSpread: 0, windBoost: 1, propVisible: false
});

function neutralEmotePose() {
  return {
    hipDrop: 0, torsoPitch: 0, torsoYaw: 0, torsoRoll: 0,
    headPitch: 0, headYaw: 0, headRoll: 0,
    leftArm: [0, 0, 0], rightArm: [0, 0, 0],
    leftElbow: 0, rightElbow: 0,
    leftLeg: 0, rightLeg: 0, leftLegZ: 0, rightLegZ: 0,
    leftKnee: 0, rightKnee: 0,
    leftAnkle: 0, rightAnkle: 0,
    cloakSpread: 0, windBoost: 1, propVisible: false
  };
}

// Exact 2-bone leg IK matching traveler.js bone lengths (thigh=0.424, shin=0.411, sole=0.116)
// so squatting/crouching/standing emotes keep boot soles flush on y=0.00m (zero underground burial!).
function solveEmoteLegFK(hipY, ankleZ) {
  const a = 0.424, b = 0.411, sole = 0.116;
  const maxY = Math.sqrt(Math.max(0.002, (a + b - 0.002) * (a + b - 0.002) - ankleZ * ankleZ));
  const y = clamp(hipY - sole, 0.16, maxY);
  const d2 = y * y + ankleZ * ankleZ;
  const bend = Math.acos(clamp((d2 - a * a - b * b) / (2 * a * b), -1, 1));
  const thigh = Math.atan2(-ankleZ, y) + Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
  const knee = -bend;
  const ankle = -(thigh + knee);
  return { thigh, knee, ankle };
}

function evaluateEmotePose(id, elapsed, progress, soft, context = null) {
  const p = neutralEmotePose();
  const wave = soft ? 0 : Math.sin(elapsed * 2.1);
  const gentle = soft ? 0 : Math.sin(elapsed * 1.35);
  const baseHip = 0.947;

  switch (id) {
    case 'inspect': {
      const hipY = 0.54;
      const L = solveEmoteLegFK(hipY, -0.08);
      const R = solveEmoteLegFK(hipY, 0.06);
      p.hipDrop = baseHip - hipY;
      p.torsoPitch = -0.44 + 0.025 * gentle;
      p.torsoYaw = -0.10;
      p.headPitch = -0.26 + 0.04 * wave;
      p.headYaw = 0.08 * gentle;
      p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
      p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
      p.leftArm = [0.24, 0.14, -0.16]; p.leftElbow = 0.58;
      p.rightArm = [0.68 + 0.06 * wave, -0.18, 0.14]; p.rightElbow = 0.48 + 0.08 * gentle;
      p.cloakSpread = 0.42;
      break;
    }
    case 'sit_grass': {
      // Grounded pelvis (hipY=0.165m <= 0.22m) with relaxed outstretched legs and heels resting cleanly on y>=0.
      const hipY = 0.165;
      p.hipDrop = baseHip - hipY;
      p.torsoPitch = 0.08 + 0.02 * gentle;
      p.headPitch = 0.04 + 0.025 * gentle;
      p.headYaw = 0.14 * (soft ? 0 : Math.sin(elapsed * 0.65));
      p.leftLeg = 1.64; p.leftKnee = -0.26; p.leftAnkle = -0.28; p.leftLegZ = -0.14;
      p.rightLeg = 1.66; p.rightKnee = -0.29; p.rightAnkle = -0.28; p.rightLegZ = 0.16;
      p.leftArm = [0.34, 0.18, -0.26]; p.leftElbow = 0.44;
      p.rightArm = [0.28, -0.16, 0.24]; p.rightElbow = 0.52;
      p.cloakSpread = 0.72;
      break;
    }
    case 'lean_read': {
      const standing = context?.variant === 'stand';
      const hipY = standing ? 0.922 : 0.915;
      const L = solveEmoteLegFK(hipY, standing ? -0.05 : -0.09);
      const R = solveEmoteLegFK(hipY, standing ? 0.05 : 0.08);
      p.hipDrop = baseHip - hipY;
      p.torsoPitch = standing ? -0.04 : 0.11;
      p.torsoRoll = standing ? 0 : 0.05;
      p.headPitch = -0.32 + 0.02 * gentle;
      p.headYaw = -0.05 + 0.05 * (soft ? 0 : Math.sin(elapsed * 0.9));
      p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
      p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
      // Left hand cradles open miniature book at chest height; right hand gently rests/turns page
      p.leftArm = [0.76, 0.26, -0.18]; p.leftElbow = 1.08;
      p.rightArm = [0.66, -0.32, 0.22]; p.rightElbow = 1.04 + 0.08 * (soft ? 0 : Math.max(0, Math.sin(elapsed * 1.1)));
      p.propVisible = true;
      break;
    }
    case 'tea_stretch': {
      // Phase 1 (0..0.52): hold warm teacup & sip; Phase 2 (0.52..1.0): relaxed upper-body stretch!
      const u = soft ? 0.32 : progress;
      const sipEnv = Math.sin(clamp(u / 0.52, 0, 1) * Math.PI);
      const stretchEnv = Math.sin(clamp((u - 0.50) / 0.50, 0, 1) * Math.PI);
      const hipY = 0.945;
      const L = solveEmoteLegFK(hipY, -0.02);
      const R = solveEmoteLegFK(hipY, 0.02);
      p.hipDrop = baseHip - hipY;
      p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
      p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
      p.torsoPitch = 0.03 * sipEnv + 0.14 * stretchEnv;
      p.headPitch = -0.08 * sipEnv + 0.16 * stretchEnv;
      p.leftArm = [0.22 * sipEnv + 1.48 * stretchEnv, 0.15 * sipEnv, -0.16 - 0.56 * stretchEnv];
      p.leftElbow = 0.45 * sipEnv + 0.36 * stretchEnv;
      p.rightArm = [0.88 * sipEnv + 1.48 * stretchEnv, -0.24 * sipEnv, 0.16 + 0.56 * stretchEnv];
      p.rightElbow = 1.24 * sipEnv + 0.36 * stretchEnv;
      p.propVisible = u < 0.56;
      break;
    }
    case 'pet': {
      if (context?.variant === 'wave') {
        // Friendly standing wave fallback when no animal is within 3.5m (never pets thin air!)
        const hipY = 0.945;
        const L = solveEmoteLegFK(hipY, -0.04);
        const R = solveEmoteLegFK(hipY, 0.04);
        const wag = soft ? 0.25 : Math.sin(elapsed * 4.8);
        p.hipDrop = baseHip - hipY;
        p.torsoPitch = 0.02;
        p.headPitch = 0.04 + 0.02 * gentle;
        p.headYaw = 0.06 * gentle;
        p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
        p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
        p.leftArm = [-0.04, 0.08, -0.15]; p.leftElbow = 0.28;
        p.rightArm = [1.28, -0.12, 0.34 + 0.20 * wag]; p.rightElbow = 0.62 + 0.18 * wag;
      } else {
        const stroke = soft ? 0.4 : Math.sin(elapsed * 4.4);
        const hipY = 0.58;
        const L = solveEmoteLegFK(hipY, -0.08);
        const R = solveEmoteLegFK(hipY, 0.06);
        p.hipDrop = baseHip - hipY;
        p.torsoPitch = -0.38;
        p.headPitch = -0.24;
        p.headYaw = 0.06;
        p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
        p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
        p.leftArm = [0.18, 0.12, -0.20]; p.leftElbow = 0.52;
        p.rightArm = [0.84 + 0.12 * stroke, -0.12, 0.12 + 0.05 * stroke];
        p.rightElbow = 0.46 - 0.10 * stroke;
        p.cloakSpread = 0.38;
      }
      break;
    }
    case 'pick_leaf': {
      // Phase 1 (0..0.38): bend down to pick leaf; Phase 2 (0.38..1.0): stand up and admire leaf in sunlight
      const u = soft ? 0.68 : progress;
      const bendEnv = Math.sin(clamp(u / 0.38, 0, 1) * Math.PI);
      const admireEnv = smooth(0.32, 0.52, u) * (1 - smooth(0.86, 1.0, u));
      const hipY = mix(baseHip, 0.56, bendEnv);
      const L = solveEmoteLegFK(hipY, -0.07 * bendEnv);
      const R = solveEmoteLegFK(hipY, 0.05 * bendEnv);
      p.hipDrop = baseHip - hipY;
      p.torsoPitch = -0.50 * bendEnv + 0.04 * admireEnv;
      p.headPitch = -0.32 * bendEnv + 0.14 * admireEnv;
      p.headYaw = -0.14 * admireEnv;
      p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
      p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
      p.leftArm = [0.22 * bendEnv, 0, -0.14]; p.leftElbow = 0.34;
      p.rightArm = [0.92 * bendEnv + 1.18 * admireEnv, -0.18 * admireEnv, 0.14 + 0.12 * admireEnv];
      p.rightElbow = 0.36 * bendEnv + 0.82 * admireEnv;
      p.cloakSpread = 0.34 * bendEnv;
      p.propVisible = u >= 0.24;
      break;
    }
    case 'cliff_gaze': {
      const hipY = 0.927;
      const L = solveEmoteLegFK(hipY, -0.08);
      const R = solveEmoteLegFK(hipY, 0.08);
      p.hipDrop = baseHip - hipY;
      p.torsoPitch = 0.07 + 0.02 * gentle;
      p.torsoYaw = -0.12;
      p.headPitch = 0.15 + 0.03 * gentle;
      p.headYaw = 0.10 + 0.08 * (soft ? 0 : Math.sin(elapsed * 0.55));
      p.leftLeg = L.thigh; p.leftKnee = L.knee; p.leftAnkle = L.ankle;
      p.rightLeg = R.thigh; p.rightKnee = R.knee; p.rightAnkle = R.ankle;
      p.leftArm = [-0.08, 0.12, -0.26]; p.leftElbow = 0.62;
      p.rightArm = [0.16, -0.10, 0.22]; p.rightElbow = 0.34;
      p.windBoost = soft ? 1.0 : 2.35;
      p.cloakSpread = 0.18;
      break;
    }
  }
  return p;
}

// ============================================================================
// 3. Three-Speed Locomotion Gait Helper (Walk / Jog / Sprint)
// ============================================================================

export function computeGait(speed = 0, air = 0, out = null) {
  const v = Math.max(0, Number.isFinite(speed) ? speed : 0);
  const grounded = 1 - smooth(0.05, 0.85, air);
  const move = v > 0.035 ? smooth(0.035, 0.85, v) * grounded : 0;
  const jog = smooth(1.65, 3.1, v) * grounded;
  const sprint = smooth(3.35, 5.1, v) * grounded;
  const walk = Math.max(0, move * (1 - jog * 0.72));
  const tier = grounded < 0.25 ? 'air' : v <= 0.05 ? 'idle' : sprint > 0.45 ? 'sprint' : jog > 0.45 ? 'jog' : 'walk';
  // 用位移决定步幅，快跑时延长腾空而非把脚步动画机械倍速播放。
  const strideLength = clamp(.42+Math.min(v,2.85)*.17+Math.max(v-2.85,0)*.208,.50,1.78);
  const cadence = v > .035 ? v / strideLength * grounded : 0;
  const leanPitch = -(0.038 * walk + 0.095 * jog + 0.17 * sprint + .053*sprint*smooth(5,6.8,v));
  if (out) {
    out.tier = tier; out.move = move; out.walk = walk; out.jog = jog; out.sprint = sprint;
    out.strideLength = strideLength; out.cadence = cadence; out.leanPitch = leanPitch;
    return out;
  }
  return { tier, move, walk, jog, sprint, strideLength, cadence, leanPitch };
}

// ============================================================================
// 4. CharacterPhysics Engine (IK, Springs, Turn Lag, Avoidance, Emotes)
// ============================================================================

function stepSpring(state, target, stiffness, damping, dt) {
  const acc = stiffness * (target - state.val) - damping * state.vel;
  state.vel += acc * dt;
  state.val += state.vel * dt;
  return state.val;
}

export class CharacterPhysics {
  constructor() {
    this.reset();
  }

  reset() {
    // Dual-foot IK state
    this._fL = 0;
    this._fR = 0;
    this._ankleL = 0;
    this._ankleR = 0;
    this._stairBlend = 0;

    // 4-segment turn lag state (head -> shoulder -> torso -> pelvis)
    this.headLag = 0;
    this.shoulderLag = 0;
    this.torsoLag = 0;
    this.pelvisLag = 0;

    // 2nd-order secondary spring states
    this._springs = {
      cloakPitch: { val: 0.04, vel: 0 },
      cloakRoll:  { val: 0, vel: 0 },
      scarfSway:  { val: 0, vel: 0 },
      scarfLift:  { val: 0, vel: 0 },
      sleeveTrail:{ val: 0, vel: 0 },
      sleeveSway: { val: 0, vel: 0 },
      hairSwing:  { val: 0, vel: 0 },
      hairPitch:  { val: 0, vel: 0 }
    };

    // Emote state
    this.emote = {
      active: false,
      id: null,
      blend: 0,
      elapsed: 0,
      progress: 0,
      propKind: 'none',
      propSocket: 'right',
      context: null,
      cancelReason: null
    };
  }

  // Dual-foot terrain & stair IK solver: ankle tilt + pelvis offset + zero knee-through-cloak boost.
  solveDualFootIK(opts = null, out = null) {
    const centerY = opts && opts.centerY !== undefined ? opts.centerY : 0;
    const sampleLeft = opts && opts.sampleLeft !== undefined ? opts.sampleLeft : 0;
    const sampleRight = opts && opts.sampleRight !== undefined ? opts.sampleRight : 0;
    const speed = opts && opts.speed !== undefined ? opts.speed : 0;
    const phase = opts && opts.phase !== undefined ? opts.phase : 0;
    const stance = opts && opts.stance !== undefined ? opts.stance : 0.4;
    const soft = !!(opts && opts.soft);
    const dt = opts && opts.dt !== undefined ? opts.dt : 0.016;
    const sampleLeftFront = opts && opts.sampleLeftFront !== undefined ? opts.sampleLeftFront : null;
    const sampleRightFront = opts && opts.sampleRightFront !== undefined ? opts.sampleRightFront : null;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.1);
    const rawL = clamp((Number.isFinite(sampleLeft) ? sampleLeft : centerY) - centerY, -0.26, 0.24);
    const rawR = clamp((Number.isFinite(sampleRight) ? sampleRight : centerY) - centerY, -0.26, 0.24);

    const k = soft || safeDt === 0 ? 1 : 1 - Math.exp(-15 * safeDt);
    this._fL = mix(this._fL, rawL, k);
    this._fR = mix(this._fR, rawR, k);

    const fL = this._fL;
    const fR = this._fR;
    const pelvisOffsetY = clamp(Math.min(0, fL, fR), -0.24, 0);
    const leftLift = clamp(Math.max(0, fL - pelvisOffsetY), 0, 0.28);
    const rightLift = clamp(Math.max(0, fR - pelvisOffsetY), 0, 0.28);

    const diff = Math.abs(fL - fR);
    const rawStair = smooth(0.055, 0.19, diff);
    this._stairBlend = soft || safeDt === 0 ? rawStair : mix(this._stairBlend, rawStair, 1 - Math.exp(-10 * safeDt));

    // Estimate ankle pitch from forward-vs-heel samples if provided, otherwise from lateral slope delta
    const slopeL = Number.isFinite(sampleLeftFront)
      ? Math.atan2(sampleLeftFront - sampleLeft, 0.24)
      : (fL - fR) * 0.42;
    const slopeR = Number.isFinite(sampleRightFront)
      ? Math.atan2(sampleRightFront - sampleRight, 0.24)
      : (fR - fL) * 0.42;
    const targetAnkleL = clamp(slopeL, -0.32, 0.32);
    const targetAnkleR = clamp(slopeR, -0.32, 0.32);
    this._ankleL = mix(this._ankleL, targetAnkleL, k);
    this._ankleR = mix(this._ankleR, targetAnkleR, k);

    // Extra swing clearance on stairs so feet clear step risers cleanly
    const swingL = Math.max(0, Math.sin(phase)) * this._stairBlend * 0.085;
    const swingR = Math.max(0, -Math.sin(phase)) * this._stairBlend * 0.085;
    const speedFactor = smooth(0.05, 1.5, Math.abs(speed));
    const hemPushBoost = clamp(Math.max(leftLift, rightLift) * 1.9 + this._stairBlend * 0.45 + speedFactor * (1 - clamp(stance, 0.15, 0.5)) * 0.22, 0, 1.25);

    if (out) {
      out.pelvisOffsetY = pelvisOffsetY;
      out.leftLift = leftLift + swingL;
      out.rightLift = rightLift + swingR;
      out.leftAnklePitch = this._ankleL;
      out.rightAnklePitch = this._ankleR;
      out.stairBlend = this._stairBlend;
      out.footDiffL = fL;
      out.footDiffR = fR;
      out.hemPushBoost = hemPushBoost;
      return out;
    }
    return {
      pelvisOffsetY,
      leftLift: leftLift + swingL,
      rightLift: rightLift + swingR,
      leftAnklePitch: this._ankleL,
      rightAnklePitch: this._ankleR,
      stairBlend: this._stairBlend,
      footDiffL: fL,
      footDiffR: fR,
      hemPushBoost
    };
  }

  // Spring-damper secondary motion chains for cloak/cape, scarf tails, robe sleeves, and hair.
  stepSecondarySprings(dt, opts = null, out = null) {
    const velocityX = opts && opts.velocityX !== undefined ? opts.velocityX : 0;
    const velocityZ = opts && opts.velocityZ !== undefined ? opts.velocityZ : 0;
    const yaw = opts && opts.yaw !== undefined ? opts.yaw : 0;
    const yawRate = opts && opts.yawRate !== undefined ? opts.yawRate : 0;
    const windX = opts && opts.windX !== undefined ? opts.windX : 0.55;
    const windZ = opts && opts.windZ !== undefined ? opts.windZ : 0.25;
    const air = opts && opts.air !== undefined ? opts.air : 0;
    const windBoost = opts && opts.windBoost !== undefined ? opts.windBoost : 1;
    const time = opts && opts.time !== undefined ? opts.time : 0;
    const soft = !!(opts && opts.soft);
    const s = this._springs;
    if (soft || !Number.isFinite(dt) || dt <= 0) {
      s.cloakPitch.vel = 0; s.cloakRoll.vel = 0; s.scarfSway.vel = 0; s.scarfLift.vel = 0;
      s.sleeveTrail.vel = 0; s.sleeveSway.vel = 0; s.hairSwing.vel = 0; s.hairPitch.vel = 0;
      const a0 = clamp(air, 0, 1);
      s.cloakPitch.val = 0.04 + 0.18 * a0;
      s.cloakRoll.val = 0;
      s.scarfSway.val = 0;
      s.scarfLift.val = 0.05 * a0;
      s.sleeveTrail.val = 0.08 * a0;
      s.sleeveSway.val = 0;
      s.hairSwing.val = 0;
      s.hairPitch.val = 0.12 * a0;
      if (out) {
        out.cloakPitch = s.cloakPitch.val; out.cloakRoll = 0; out.scarfSway = 0;
        out.scarfLift = s.scarfLift.val; out.sleeveTrail = s.sleeveTrail.val;
        out.sleeveSway = 0; out.hairSwing = 0; out.hairPitch = s.hairPitch.val;
        return out;
      }
      return {
        cloakPitch: s.cloakPitch.val,
        cloakRoll: s.cloakRoll.val,
        scarfSway: s.scarfSway.val,
        scarfLift: s.scarfLift.val,
        sleeveTrail: s.sleeveTrail.val,
        sleeveSway: s.sleeveSway.val,
        hairSwing: s.hairSwing.val,
        hairPitch: s.hairPitch.val
      };
    }

    const totalDt = clamp(dt, 0, 0.1);
    const boost = clamp(windBoost, 0.5, 3.5);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    // Relative airflow in traveler-local frame (character faces local -Z; forward motion pushes cloth to +Z)
    const relX = (windX * boost) - velocityX;
    const relZ = (windZ * boost) - velocityZ;
    const localSide = relX * cosY + relZ * sinY;
    const localBack = -relX * sinY + relZ * cosY; // positive = wind pushing backward behind traveler
    const horizSpeed = Math.sqrt(velocityX * velocityX + velocityZ * velocityZ);
    const flowMag = clamp((Math.max(0, localBack) + horizSpeed * 0.65) / 10 + clamp(air, 0, 1) * 0.45, 0, 1.35);
    const gust = Math.sin(time * (2.6 + horizSpeed * 0.35)) * (0.04 + 0.055 * flowMag) * boost;
    const flutter = Math.cos(time * (4.1 + horizSpeed * 0.45)) * (0.03 + 0.06 * flowMag) * boost;
    const turnKick = clamp(yawRate, -4.5, 4.5);

    // Targets (strictly positive cloakPitch so cape streams behind, never clips forward into knees)
    const tgtCloakPitch = clamp(0.05 + flowMag * 0.62 + gust * 0.55, 0.02, 0.96);
    const tgtCloakRoll  = clamp(localSide * 0.055 - turnKick * 0.11 + flutter * 0.45, -0.48, 0.48);
    const tgtScarfSway  = clamp(localSide * 0.08 - turnKick * 0.16 + flutter * 1.15, -0.72, 0.72);
    const tgtScarfLift  = clamp(0.06 + flowMag * 0.58 + Math.abs(gust) * 0.65, 0.02, 0.92);
    const tgtSleeveTrail = clamp(0.04 + flowMag * 0.52 + gust * 0.45, 0.0, 0.86);
    const tgtSleeveSway  = clamp(localSide * 0.065 - turnKick * 0.13 + flutter * 0.7, -0.58, 0.58);
    const tgtHairSwing  = clamp(localSide * 0.05 - turnKick * 0.12 + flutter * 0.65, -0.45, 0.45);
    const tgtHairPitch  = clamp(0.03 + flowMag * 0.44 + gust * 0.4, 0.0, 0.78);

    // Sub-step springs (max 0.025s) for unconditional numerical stability
    const steps = Math.max(1, Math.ceil(totalDt / 0.025));
    const h = totalDt / steps;
    for (let i = 0; i < steps; i++) {
      stepSpring(s.cloakPitch,  tgtCloakPitch,  22, 6.6, h);
      stepSpring(s.cloakRoll,   tgtCloakRoll,   20, 6.2, h);
      stepSpring(s.scarfSway,   tgtScarfSway,   30, 5.8, h);
      stepSpring(s.scarfLift,   tgtScarfLift,   26, 6.0, h);
      stepSpring(s.sleeveTrail, tgtSleeveTrail, 28, 6.4, h);
      stepSpring(s.sleeveSway,  tgtSleeveSway,  24, 5.8, h);
      stepSpring(s.hairSwing,   tgtHairSwing,   34, 6.8, h);
      stepSpring(s.hairPitch,   tgtHairPitch,   26, 6.2, h);
    }

    s.cloakPitch.val = clamp(s.cloakPitch.val, 0.01, 1.05);
    s.cloakRoll.val = clamp(s.cloakRoll.val, -0.55, 0.55);
    s.scarfSway.val = clamp(s.scarfSway.val, -0.82, 0.82);
    s.scarfLift.val = clamp(s.scarfLift.val, 0.0, 1.02);
    s.sleeveTrail.val = clamp(s.sleeveTrail.val, 0.0, 0.95);
    s.sleeveSway.val = clamp(s.sleeveSway.val, -0.68, 0.68);
    s.hairSwing.val = clamp(s.hairSwing.val, -0.52, 0.52);
    s.hairPitch.val = clamp(s.hairPitch.val, 0.0, 0.86);

    if (out) {
      out.cloakPitch = s.cloakPitch.val; out.cloakRoll = s.cloakRoll.val;
      out.scarfSway = s.scarfSway.val; out.scarfLift = s.scarfLift.val;
      out.sleeveTrail = s.sleeveTrail.val; out.sleeveSway = s.sleeveSway.val;
      out.hairSwing = s.hairSwing.val; out.hairPitch = s.hairPitch.val;
      return out;
    }
    return {
      cloakPitch: s.cloakPitch.val,
      cloakRoll: s.cloakRoll.val,
      scarfSway: s.scarfSway.val,
      scarfLift: s.scarfLift.val,
      sleeveTrail: s.sleeveTrail.val,
      sleeveSway: s.sleeveSway.val,
      hairSwing: s.hairSwing.val,
      hairPitch: s.hairPitch.val
    };
  }

  // Coordinated head -> shoulder -> torso -> pelvis turn lag hierarchy.
  stepTurnLag(dt, opts = null, out = null) {
    const yawRate = opts && opts.yawRate !== undefined ? opts.yawRate : 0;
    const bank = opts && opts.bank !== undefined ? opts.bank : 0;
    const soft = !!(opts && opts.soft);
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    if (soft || safeDt === 0) {
      this.headLag = 0;
      this.shoulderLag = 0;
      this.torsoLag = 0;
      this.pelvisLag = 0;
      if (out) { out.headLag = 0; out.shoulderLag = 0; out.torsoLag = 0; out.pelvisLag = 0; return out; }
      return { headLag: 0, shoulderLag: 0, torsoLag: 0, pelvisLag: 0 };
    }
    const yr = clamp(Number.isFinite(yawRate) ? yawRate : 0, -4.5, 4.5);
    const bk = clamp(Number.isFinite(bank) ? bank : 0, -1, 1);

    const wantHead = clamp(yr * 0.11 - bk * 0.10, -0.30, 0.30);
    const wantShoulder = clamp(yr * 0.075 - bk * 0.06, -0.22, 0.22);
    const wantTorso = clamp(yr * 0.048, -0.16, 0.16);
    const wantPelvis = clamp(-yr * 0.045, -0.13, 0.13);

    this.headLag = mix(this.headLag, wantHead, 1 - Math.exp(-12.0 * safeDt));
    this.shoulderLag = mix(this.shoulderLag, wantShoulder, 1 - Math.exp(-8.2 * safeDt));
    this.torsoLag = mix(this.torsoLag, wantTorso, 1 - Math.exp(-5.6 * safeDt));
    this.pelvisLag = mix(this.pelvisLag, wantPelvis, 1 - Math.exp(-3.8 * safeDt));

    if (out) {
      out.headLag = this.headLag; out.shoulderLag = this.shoulderLag;
      out.torsoLag = this.torsoLag; out.pelvisLag = this.pelvisLag;
      return out;
    }
    return {
      headLag: this.headLag,
      shoulderLag: this.shoulderLag,
      torsoLag: this.torsoLag,
      pelvisLag: this.pelvisLag
    };
  }

  // Gentle tree-trunk / wall shoulder-avoidance steering when brushing past obstacles.
  computeAvoidance(opts = null, out = null) {
    const x = opts && opts.x !== undefined ? opts.x : 0;
    const z = opts && opts.z !== undefined ? opts.z : 0;
    const moveX = opts && opts.moveX !== undefined ? opts.moveX : 0;
    const moveZ = opts && opts.moveZ !== undefined ? opts.moveZ : 0;
    const obstacles = opts && opts.obstacles ? opts.obstacles : null;
    const radius = opts && opts.radius !== undefined ? opts.radius : 0.38;
    const moveLen = Math.sqrt(moveX * moveX + moveZ * moveZ);
    if (moveLen < 1e-5 || !Array.isArray(obstacles) || obstacles.length === 0) {
      if (out) {
        out.steerX = 0; out.steerZ = 0; out.brushing = false; out.shoulderSide = 0; out.minClearance = Infinity;
        return out;
      }
      return { steerX: 0, steerZ: 0, brushing: false, shoulderSide: 0, minClearance: Infinity };
    }
    const dirX = moveX / moveLen, dirZ = moveZ / moveLen;
    // Right-hand perpendicular to movement direction
    const rightX = -dirZ, rightZ = dirX;
    let steerX = 0, steerZ = 0, brushing = false, shoulderSide = 0, minClearance = Infinity;
    const margin = 0.44;
    const bulk = obstacles.length > 16;
    const quickMax = 2.6;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (!ob) continue;
      if (bulk) {
        const dx0 = x - ob.x, dz0 = z - ob.z;
        if (!ob.depth) {
          if (dx0 > quickMax || dx0 < -quickMax || dz0 > quickMax || dz0 < -quickMax) continue;
        } else {
          const rx = (ob.r > 0 ? ob.r : 0.5) + 1.2, rz = ob.depth + 1.2;
          if (dx0 > rx || dx0 < -rx || dz0 > rz || dz0 < -rz) continue;
        }
      }
      if (!Number.isFinite(ob.x) || !Number.isFinite(ob.z)) continue;
      let ox, oz, effR;
      if (ob.depth) {
        // Rectangular wall/box obstacle: clamp player point onto box surface
        const obR = ob.r > 0 ? ob.r : 0.5;
        const cx = clamp(x, ob.x - obR, ob.x + obR);
        const cz = clamp(z, ob.z - ob.depth, ob.z + ob.depth);
        ox = x - cx;
        oz = z - cz;
        effR = 0.05;
      } else {
        ox = x - ob.x;
        oz = z - ob.z;
        effR = ob.r > 0 ? Math.max(0.1, ob.r) : 0.35;
      }

      const distSq = ox * ox + oz * oz;
      const maxC = margin + effR + radius;
      if (bulk && (distSq >= maxC * maxC || distSq < 1e-10)) continue;
      const dist = Math.sqrt(distSq);
      const clearance = dist - (effR + radius);
      if (clearance < minClearance) minClearance = clearance;
      if (clearance >= margin || dist < 1e-5) continue;

      // Vector from player to obstacle center
      const toObX = -ox, toObZ = -oz;
      const ahead = toObX * dirX + toObZ * dirZ;
      if (ahead < -0.25) continue; // already passed behind

      const weight = smooth(margin, -0.05, clearance);
      const nx = ox / dist, nz = oz / dist; // normal pointing away from obstacle
      const sideDot = toObX * rightX + toObZ * rightZ; // >0 means obstacle is on our right
      const pushSide = sideDot >= 0 ? -1 : 1; // steer away from obstacle side
      const tangX = rightX * pushSide, tangZ = rightZ * pushSide;

      steerX += (tangX * 0.72 + nx * 0.38) * weight * moveLen;
      steerZ += (tangZ * 0.72 + nz * 0.38) * weight * moveLen;
      if (weight > 0.15) {
        brushing = true;
        shoulderSide = clamp(shoulderSide + (sideDot >= 0 ? 1 : -1) * weight, -1, 1);
      }
    }

    // Cap avoidance magnitude so it stays smooth and gentle (never jolts player)
    const steerLen = Math.sqrt(steerX * steerX + steerZ * steerZ);
    const maxSteer = moveLen * 0.88;
    if (steerLen > maxSteer && steerLen > 1e-6) {
      const sc = maxSteer / steerLen;
      steerX *= sc;
      steerZ *= sc;
    }

    if (out) {
      out.steerX = steerX; out.steerZ = steerZ; out.brushing = brushing;
      out.shoulderSide = shoulderSide; out.minClearance = minClearance;
      return out;
    }
    return { steerX, steerZ, brushing, shoulderSide, minClearance };
  }

  // Trigger one of the 7 contextual / user-triggered emotes.
  triggerEmote(emoteId, context = {}) {
    if (typeof emoteId !== 'string' || !Object.prototype.hasOwnProperty.call(EMOTE_META, emoteId)) {
      return { ok: false, reason: 'invalid_emote', id: null };
    }
    const meta = EMOTE_META[emoteId];
    if (context.flying) {
      return { ok: false, reason: 'flying', id: null };
    }
    if (context.indoor && !meta.allowIndoor) {
      return { ok: false, reason: 'indoor', id: null };
    }
    this.emote = {
      active: true,
      id: emoteId,
      blend: context.soft ? 1 : 0,
      elapsed: 0,
      progress: 0,
      propKind: meta.propKind,
      propSocket: meta.propSocket,
      context: { ...context },
      cancelReason: null
    };
    return {
      ok: true,
      id: emoteId,
      meta,
      propKind: meta.propKind,
      propSocket: meta.propSocket,
      notice: context.notice || meta.notice
    };
  }

  // Immediately cancel active emote (called on movement keys, flight, Esc, or break expiry).
  cancelEmote(reason = 'manual') {
    const wasActive = this.emote.active;
    const prevId = this.emote.id;
    this.emote = {
      active: false,
      id: null,
      blend: 0,
      elapsed: 0,
      progress: 0,
      propKind: 'none',
      propSocket: 'right',
      context: null,
      cancelReason: reason
    };
    return { cancelled: wasActive, prevId, reason };
  }

  stepEmote(dt, opts = null, out = null) {
    const moving = !!(opts && opts.moving);
    const flying = !!(opts && opts.flying);
    const indoor = !!(opts && opts.indoor);
    const soft = !!(opts && opts.soft);
    const e = this.emote;
    if (!e.active || !e.id) {
      if (out) {
        out.active = false; out.id = null; out.blend = 0; out.progress = 0;
        out.propKind = 'none'; out.propSocket = 'right'; out.pose = _IDLE_POSE; out.cancelReason = e.cancelReason;
        return out;
      }
      return {
        active: false,
        id: null,
        blend: 0,
        progress: 0,
        propKind: 'none',
        propSocket: 'right',
        pose: neutralEmotePose(),
        cancelReason: e.cancelReason
      };
    }
    const meta = EMOTE_META[e.id];
    if (moving || flying || (indoor && !meta.allowIndoor)) {
      const reason = flying ? 'flight' : moving ? 'move' : 'indoor';
      this.cancelEmote(reason);
      return {
        active: false,
        id: null,
        blend: 0,
        progress: 0,
        propKind: 'none',
        propSocket: 'right',
        pose: neutralEmotePose(),
        cancelReason: reason
      };
    }

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    e.elapsed += safeDt;
    e.blend = soft ? 1 : clamp(e.blend + safeDt * 5.2, 0, 1);

    if (meta.duration > 0) {
      e.progress = clamp(e.elapsed / meta.duration, 0, 1);
      if (e.elapsed >= meta.duration) {
        this.cancelEmote('completed');
        return {
          active: false,
          id: null,
          blend: 0,
          progress: 1,
          propKind: 'none',
          propSocket: 'right',
          pose: neutralEmotePose(),
          cancelReason: 'completed'
        };
      }
    } else {
      e.progress = (e.elapsed % 6.0) / 6.0;
    }

    const pose = evaluateEmotePose(e.id, e.elapsed, e.progress, soft, e.context);
    return {
      active: true,
      id: e.id,
      blend: e.blend,
      progress: e.progress,
      propKind: pose.propVisible ? meta.propKind : 'none',
      propSocket: meta.propSocket,
      pose,
      cancelReason: null
    };
  }
}
