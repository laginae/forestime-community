// SPDX-License-Identifier: MPL-2.0
// H01, H03, H06: Cabin window-corner study layout, 3 cohesive themes, 6 slots x 2 variants
// (12 handcrafted procedural 3D items + low-quality LOD), decorate preview/undo/redo/apply/cancel/reset,
// 3 curated study cameras, and protected-zone collision safety.
// Strict CSP: zero runtime <style>, pure textContent DOM only, zero external URLs.

import * as T from './three.module.min.js';
import { dwellings, clamp, mix, smooth } from './atlas.js';
import { Batch, TAU, tone, tint, disposeGroup, clearGroup } from './geometry.js';
import {
  Joinery, wood, cedar, shade, honey, oak, deep, fern, ink, gold, paper, clay,
  group, own, sheet, luminous, haloMap, glowAt, softShadow
} from './craft.js';
import { LIVE_MODES } from './modehub.js';

export const HOME_ROOM_KEY = 'cabin-study';
export const MAX_HOME_COMMAND_LEN = 240;

// 三个侧栏共用。重绘后保留同一页的阅读位置与键盘焦点，换页时从顶部开始。
// 只保留结构和滚动量，不缓存可能含有私人信息的旧节点。
export function rememberDrawer(panel, view) {
  const bodySelector = '.homeDrawerBody,.studyCardBody,.petDrawerBody';
  const samePage = panel.dataset.drawerView === view;
  const scroll = samePage ? panel.querySelector(bodySelector)?.scrollTop || 0 : 0;
  const active = panel.ownerDocument.activeElement;
  const control = 'button,select';
  const keepFocus = panel.contains(active) && active.matches(control) &&
    (samePage || active.getAttribute('role') === 'tab');
  const index = keepFocus ? Array.from(panel.querySelectorAll(control)).indexOf(active) : -1;
  const signature = el => el.tagName + '|' + el.className + '|' + JSON.stringify(el.dataset);
  const previous = keepFocus ? signature(active) : '';
  panel.dataset.drawerView = view;
  return body => {
    if (scroll) body.scrollTop = scroll;
    if (index < 0) return;
    const target = panel.querySelectorAll(control)[index];
    if (target && !target.disabled && signature(target) === previous) target.focus({ preventScroll: true });
  };
}

export const HOME_THEME_KEYS = Object.freeze(['morning-oak', 'rainy-study', 'bamboo-zen']);
export const HOME_SLOT_KEYS = Object.freeze(['deskLeft', 'deskRight', 'windowSill', 'wallFrame', 'rug', 'curtain']);

export const HOME_THEMES = Object.freeze({
  'morning-oak': Object.freeze({
    key: 'morning-oak',
    label: '晨光原木',
    shortDesc: '浅橡木、亚麻窗帘、低彩绿植',
    deskTop: '#c49763',
    deskFrame: '#a67746',
    deskTrim: '#d8b787',
    blotter: '#dfd1b6',
    stoolWood: '#b58450',
    stoolPad: '#cfc6b0',
    metal: '#b59254',
    lampGlow: '#f2be72',
    lampPoolOpacity: 0.16,
    rainSheen: false,
    shojiScreen: false
  }),
  'rainy-study': Object.freeze({
    key: 'rainy-study',
    label: '雨夜书房',
    shortDesc: '暖桌灯、雨窗微光、深胡桃木',
    deskTop: '#563827',
    deskFrame: '#3e271b',
    deskTrim: '#75503a',
    blotter: '#2e3b38',
    stoolWood: '#4b3123',
    stoolPad: '#4c5752',
    metal: '#c59852',
    lampGlow: '#eda956',
    lampPoolOpacity: 0.21,
    rainSheen: true,
    shojiScreen: false
  }),
  'bamboo-zen': Object.freeze({
    key: 'bamboo-zen',
    label: '竹影清斋',
    shortDesc: '竹编卷帘、留白纸屏、青瓷器皿',
    deskTop: '#b79c6d',
    deskFrame: '#8d754d',
    deskTrim: '#cfb98c',
    blotter: '#dcd8ca',
    stoolWood: '#9d8458',
    stoolPad: '#d5d0c0',
    metal: '#8d8b74',
    lampGlow: '#e8bd7a',
    lampPoolOpacity: 0.15,
    rainSheen: false,
    shojiScreen: true
  })
});

export const HOME_RECOMMENDED = Object.freeze({
  'morning-oak': Object.freeze({
    deskLeft: 'lamp-warm',
    deskRight: 'bookend-oak',
    windowSill: 'plant-fern',
    wallFrame: 'board-blank',
    rug: 'rug-linen',
    curtain: 'curtain-linen'
  }),
  'rainy-study': Object.freeze({
    deskLeft: 'lamp-warm',
    deskRight: 'bookend-oak',
    windowSill: 'tray-moss',
    wallFrame: 'frame-shanshui',
    rug: 'rug-indigo',
    curtain: 'curtain-linen'
  }),
  'bamboo-zen': Object.freeze({
    deskLeft: 'vase-celadon',
    deskRight: 'brushpot-bamboo',
    windowSill: 'plant-fern',
    wallFrame: 'frame-shanshui',
    rug: 'rug-linen',
    curtain: 'blind-bamboo'
  })
});

export const HOME_SLOTS = Object.freeze({
  deskLeft: Object.freeze({
    key: 'deskLeft',
    label: '桌面左侧',
    items: Object.freeze(['lamp-warm', 'vase-celadon']),
    rotatable: true,
    minRotDeg: -30,
    maxRotDeg: 30,
    contactSurface: 'desk-top',
    localPos: Object.freeze([-0.54, 0, -0.14])
  }),
  deskRight: Object.freeze({
    key: 'deskRight',
    label: '桌面右侧',
    items: Object.freeze(['bookend-oak', 'brushpot-bamboo']),
    rotatable: true,
    minRotDeg: -30,
    maxRotDeg: 30,
    contactSurface: 'desk-top',
    localPos: Object.freeze([0.54, 0, -0.14])
  }),
  windowSill: Object.freeze({
    key: 'windowSill',
    label: '窗沿绿意',
    items: Object.freeze(['plant-fern', 'tray-moss']),
    rotatable: false,
    minRotDeg: 0,
    maxRotDeg: 0,
    contactSurface: 'east-sill',
    cabinPos: Object.freeze([4.56, 0.948, 1.05])
  }),
  wallFrame: Object.freeze({
    key: 'wallFrame',
    label: '墙面挂饰',
    items: Object.freeze(['frame-shanshui', 'board-blank']),
    rotatable: false,
    minRotDeg: 0,
    maxRotDeg: 0,
    contactSurface: 'east-north-wall',
    cabinPos: Object.freeze([4.62, 1.98, -2.62])
  }),
  rug: Object.freeze({
    key: 'rug',
    label: '书房地毯',
    items: Object.freeze(['rug-linen', 'rug-indigo']),
    rotatable: false,
    minRotDeg: 0,
    maxRotDeg: 0,
    contactSurface: 'cabin-floor',
    cabinPos: Object.freeze([2.68, 0.031, 1.45])
  }),
  curtain: Object.freeze({
    key: 'curtain',
    label: '东窗窗帘',
    items: Object.freeze(['curtain-linen', 'blind-bamboo']),
    rotatable: false,
    minRotDeg: 0,
    maxRotDeg: 0,
    contactSurface: 'east-window-header',
    cabinPos: Object.freeze([4.44, 0, -0.05])
  })
});

export const HOME_ITEMS = Object.freeze({
  'lamp-warm': Object.freeze({ key: 'lamp-warm', slot: 'deskLeft', label: '暖光台灯', desc: '亚麻灯罩，黄铜拉绳' }),
  'vase-celadon': Object.freeze({ key: 'vase-celadon', slot: 'deskLeft', label: '青瓷花瓶', desc: '温润青瓷瓶与两枝清雅细枝' }),
  'bookend-oak': Object.freeze({ key: 'bookend-oak', slot: 'deskRight', label: '原木书挡', desc: '浅橡木书挡与精装参考书' }),
  'brushpot-bamboo': Object.freeze({ key: 'brushpot-bamboo', slot: 'deskRight', label: '竹节笔筒', desc: '老竹笔筒与三支毛笔纸卷' }),
  'plant-fern': Object.freeze({ key: 'plant-fern', slot: 'windowSill', label: '文竹小盆', desc: '纤细羽叶文竹，借窗光透绿' }),
  'tray-moss': Object.freeze({ key: 'tray-moss', slot: 'windowSill', label: '苔景微盆', desc: '石盘青苔与迷你太湖山石' }),
  'frame-shanshui': Object.freeze({ key: 'frame-shanshui', slot: 'wallFrame', label: '山水挂画', desc: '淡青水墨远山卷轴框画' }),
  'board-blank': Object.freeze({ key: 'board-blank', slot: 'wallFrame', label: '留白软木板', desc: '干净软木与素白纸卡，不露隐私' }),
  'rug-linen': Object.freeze({ key: 'rug-linen', slot: 'rug', label: '亚麻编织毯', desc: '自然本色人字纹亚麻地毯' }),
  'rug-indigo': Object.freeze({ key: 'rug-indigo', slot: 'rug', label: '靛蓝围炉毯', desc: '深靛蓝几何暗纹暖地毯' }),
  'curtain-linen': Object.freeze({ key: 'curtain-linen', slot: 'curtain', label: '亚麻柔帘', desc: '柔和垂坠亚麻双开窗帘' }),
  'blind-bamboo': Object.freeze({ key: 'blind-bamboo', slot: 'curtain', label: '竹编卷帘', desc: '自然细竹上卷窗帘，不遮林景' })
});

// Exact study desk geometry in cabin-local coordinates (hut w=4.8, d=4.0, floor top y=0).
// Desk faces +X (East Window looking straight out to the real forest path).
export const STUDY_DESK_SPEC = Object.freeze({
  x: 2.82,
  y: 0,
  z: 1.45,
  yaw: -Math.PI / 2,
  w: 1.44,
  d: 0.72,
  h: 0.76,
  blockR: 0.40,
  blockDepth: 0.74,
  standX: 1.88,
  standZ: 1.45
});

// Protected zones in cabin-local space: door, fireplace, cat bed, seats, keepsake shelf, tea table, stairs.
export const PROTECTED_ZONES = Object.freeze([
  Object.freeze({ id: 'door', x: 0, z: 3.35, rx: 1.25, rz: 0.95 }),
  Object.freeze({ id: 'fireplace', x: 0, z: -2.95, rx: 1.90, rz: 1.25 }),
  Object.freeze({ id: 'catBed', x: -1.49, z: -1.05, rx: 0.72, rz: 0.72 }),
  Object.freeze({ id: 'eastWindowSeat', x: 4.10, z: -0.06, rx: 0.62, rz: 1.66 }),
  Object.freeze({ id: 'westWindowSeat', x: -4.10, z: -0.06, rx: 0.62, rz: 1.66 }),
  Object.freeze({ id: 'keepsakeShelf', x: 4.26, z: 2.72, rx: 0.52, rz: 0.82 }),
  Object.freeze({ id: 'teaTable', x: 0.20, z: 0.47, rx: 1.32, rz: 0.75 }),
  Object.freeze({ id: 'armchair', x: 2.66, z: -1.38, rx: 0.90, rz: 0.86 }),
  Object.freeze({ id: 'sofa', x: -2.84, z: -0.62, rx: 0.96, rz: 1.24 }),
  Object.freeze({ id: 'porchStairs', x: 0, z: 6.75, rx: 1.85, rz: 1.20 })
]);

export function checkProtectedZoneClearance(x, z, rx, rz) {
  const conflicts = [];
  for (let i = 0; i < PROTECTED_ZONES.length; i++) {
    const z0 = PROTECTED_ZONES[i];
    const overlapX = (rx + z0.rx) - Math.abs(x - z0.x);
    const overlapZ = (rz + z0.rz) - Math.abs(z - z0.z);
    if (overlapX > 0 && overlapZ > 0) {
      conflicts.push(z0.id);
    }
  }
  return { ok: conflicts.length === 0, conflicts };
}

// 3 curated study cameras + per-slot decorate focus cameras (in cabin-local coordinates).
// Cam2 places the desk sandtable cleanly in the lower foreground with the unobstructed East window
// real forest path behind it; camera eye y=1.26 stays cleanly below the y=2.03 transom and above y=0.95 sill.
export const STUDY_CAMERAS = Object.freeze({
  'entry-glide': Object.freeze({
    id: 'entry-glide',
    label: '镜头一 · 入室',
    fromPos: Object.freeze([0.18, 1.54, 3.08]),
    fromTarget: Object.freeze([3.35, 1.26, 0.72]),
    pos: Object.freeze([1.18, 1.48, 2.04]),
    target: Object.freeze([3.36, 1.16, 0.96]),
    fov: 64,
    duration: 1.35
  }),
  'desk-vista': Object.freeze({
    id: 'desk-vista',
    label: '镜头二 · 案头望林',
    pos: Object.freeze([1.86, 1.26, 1.52]),
    target: Object.freeze([3.40, 1.12, 0.96]),
    fov: 62,
    duration: 0.85
  }),
  'return-path': Object.freeze({
    id: 'return-path',
    label: '镜头三 · 返回',
    pos: Object.freeze([0.18, 1.59, 3.05]),
    target: Object.freeze([0.38, 1.48, 1.10]),
    fov: 67,
    duration: 1.05,
    releaseToWalk: true
  })
});

export const SLOT_FOCUS_CAMERAS = Object.freeze({
  keepsake: Object.freeze({ pos: [2.81, 2.20, 2.98], target: [4.26, 2.27, 2.72], fov: 44 }),
  deskLeft: Object.freeze({ pos: [1.86, 1.30, 1.24], target: [2.98, 0.96, 0.90], fov: 58 }),
  deskRight: Object.freeze({ pos: [1.86, 1.30, 1.72], target: [2.98, 0.94, 1.98], fov: 58 }),
  windowSill: Object.freeze({ pos: [2.08, 1.34, 1.34], target: [4.56, 1.10, 1.04], fov: 56 }),
  wallFrame: Object.freeze({ pos: [1.86, 1.68, -0.58], target: [4.62, 1.98, -2.58], fov: 58 }),
  rug: Object.freeze({ pos: [1.15, 1.54, 2.38], target: [2.72, 0.22, 1.45], fov: 64 }),
  curtain: Object.freeze({ pos: [1.46, 1.64, 0.96], target: [4.46, 1.92, -0.05], fov: 64 })
});

// ---------------------------------------------------------------------------
// Layout normalization & <=240-char command builders (strict contract #267)
// ---------------------------------------------------------------------------
const displaySpecies = new Set(['orange-cat','deer','chickadee','squirrel','crane','koi','fox','firefly']);
const safeAngle = n => Number.isInteger(n) && n >= -30 && n <= 30 && n % 15 === 0 ? n : 0;
const rotations = raw => ({ deskLeft:safeAngle(raw?.deskLeftDeg), deskRight:safeAngle(raw?.deskRightDeg) });

export function normalizeHomeLayout(raw, allowPresets = true) {
  const themeKey = raw && typeof raw.themeKey === 'string' && HOME_THEMES[raw.themeKey]
    ? raw.themeKey
    : 'morning-oak';
  const rec = HOME_RECOMMENDED[themeKey];
  const rawSlots = raw && raw.slots && typeof raw.slots === 'object' ? raw.slots : {};
  const rawVisual = raw && raw.visualSlots && typeof raw.visualSlots === 'object' ? raw.visualSlots : null;
  const slots = {};
  const visualSlots = {};
  const unknownSlots = [];

  for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
    const sk = HOME_SLOT_KEYS[i];
    const allowed = HOME_SLOTS[sk].items;
    const diskVal = typeof rawSlots[sk] === 'string' && rawSlots[sk].length ? rawSlots[sk] : rec[sk];
    slots[sk] = diskVal;
    if (allowed.includes(diskVal)) {
      visualSlots[sk] = diskVal;
    } else {
      const vis = rawVisual && typeof rawVisual[sk] === 'string' && allowed.includes(rawVisual[sk])
        ? rawVisual[sk]
        : rec[sk];
      visualSlots[sk] = vis;
      unknownSlots.push(sk);
    }
  }

  const presets = {};
  if (allowPresets) for (const id of ['p1','p2','p3']) {
    const set = raw?.presets?.[id];
    if (set && HOME_THEME_KEYS.includes(set.themeKey) && set.slots)
      presets[id] = normalizeHomeLayout(set, false);
  }
  return {
    schemaVersion: Number.isInteger(raw?.schemaVersion) ? raw.schemaVersion : 1,
    deskLeftDeg: safeAngle(raw?.deskLeftDeg),
    deskRightDeg: safeAngle(raw?.deskRightDeg),
    displaySpecies: displaySpecies.has(raw?.displaySpecies) ? raw.displaySpecies : '',
    presets,
    roomKey: HOME_ROOM_KEY,
    themeKey,
    revision: Number.isSafeInteger(raw?.revision) && raw.revision >= 0 ? raw.revision : 0,
    updatedUtcTicks: Number.isFinite(raw?.updatedUtcTicks) ? raw.updatedUtcTicks : 0,
    slots,
    visualSlots,
    unknownSlots
  };
}

function cloneLayout(layout) {
  return {
    deskLeftDeg: layout.deskLeftDeg,
    deskRightDeg: layout.deskRightDeg,
    presets: {...layout.presets},
    displaySpecies: layout.displaySpecies,
    schemaVersion: layout.schemaVersion,
    roomKey: layout.roomKey,
    themeKey: layout.themeKey,
    revision: layout.revision,
    updatedUtcTicks: layout.updatedUtcTicks,
    slots: { ...layout.slots },
    visualSlots: { ...layout.visualSlots },
    unknownSlots: layout.unknownSlots ? layout.unknownSlots.slice() : []
  };
}

function toSafeInt(v) {
  return Number.isSafeInteger(v) && v >= 0 ? v : 0;
}

export function buildHomeSyncCommand(session, rev, seq) {
  const cmd = `home|${toSafeInt(session)}|${toSafeInt(rev)}|${toSafeInt(seq)}|sync`;
  return cmd.length <= MAX_HOME_COMMAND_LEN ? cmd : null;
}

export function buildHomeSlotCommand(session, rev, seq, slotKey, itemKey) {
  const slotDef = HOME_SLOTS[slotKey];
  if (!slotDef || !slotDef.items.includes(itemKey)) return null;
  const cmd = `home|${toSafeInt(session)}|${toSafeInt(rev)}|${toSafeInt(seq)}|slot|${slotKey}|${itemKey}`;
  return cmd.length <= MAX_HOME_COMMAND_LEN ? cmd : null;
}

export function buildHomeApplyCommand(session, rev, seq, themeKey, slots, baseSlots = null, angles = null, preset = 0) {
  if (!HOME_THEMES[themeKey]) return null;
  const pairs = [];
  for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
    const sk = HOME_SLOT_KEYS[i];
    const item = slots && slots[sk];
    if (!item || !HOME_SLOTS[sk].items.includes(item)) continue;
    if (baseSlots && baseSlots[sk] === item) continue;
    pairs.push(`${sk}=${item}`);
  }
  const head = `home|${toSafeInt(session)}|${toSafeInt(rev)}|${toSafeInt(seq)}|apply|${themeKey}`;
  if (!Number.isInteger(preset) || preset < 0 || preset > 3) return null;
  if (angles && (safeAngle(angles.deskLeft)!==angles.deskLeft || safeAngle(angles.deskRight)!==angles.deskRight)) return null;
  const cmd = angles ? `${head}|${pairs.join(',')}|${angles.deskLeft},${angles.deskRight},${preset}`
    : pairs.length ? `${head}|${pairs.join(',')}` : head;
  return cmd.length <= MAX_HOME_COMMAND_LEN ? cmd : null;
}

export function buildHomeResetCommand(session, rev, seq, themeKey = null) {
  const base = `home|${toSafeInt(session)}|${toSafeInt(rev)}|${toSafeInt(seq)}|reset`;
  const cmd = themeKey && HOME_THEMES[themeKey] ? `${base}|${themeKey}` : base;
  return cmd.length <= MAX_HOME_COMMAND_LEN ? cmd : null;
}

// ---------------------------------------------------------------------------
// Procedural Canvas Textures (zero external URLs, strictly disposed via ownMaterial)
// ---------------------------------------------------------------------------
function createShanshuiTexture(lowQ) {
  const w = lowQ ? 256 : 512, h = lowQ ? 192 : 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm muted xuan-paper background (luminance intentionally capped <= 0.84 to prevent night blowout)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#d8cfb8');
  bg.addColorStop(0.58, '#cfc5ac');
  bg.addColorStop(1, '#c2b89e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper fiber lines
  ctx.fillStyle = 'rgba(92,76,56,0.045)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);

  // Soft misty sun / moon disc
  ctx.fillStyle = 'rgba(224,205,162,0.52)';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.25, h * 0.11, 0, TAU);
  ctx.fill();

  // Layered celadon-indigo ink-wash mountains
  const layers = [
    { col: 'rgba(98,118,112,0.34)', baseY: 0.56, amp: 0.16, freq: 1.4, phase: 0.6 },
    { col: 'rgba(67,92,88,0.52)', baseY: 0.66, amp: 0.14, freq: 2.1, phase: 1.9 },
    { col: 'rgba(42,63,62,0.78)', baseY: 0.77, amp: 0.11, freq: 2.7, phase: 0.2 }
  ];
  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    ctx.fillStyle = L.col;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      const u = x / w;
      const ridge = Math.sin(u * Math.PI * L.freq + L.phase) * L.amp
        + Math.sin(u * Math.PI * (L.freq * 2.3) + li * 1.4) * (L.amp * 0.35);
      ctx.lineTo(x, h * (L.baseY - Math.abs(ridge)));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // Calm mist band over lake
  const mist = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.84);
  mist.addColorStop(0, 'rgba(216,207,184,0)');
  mist.addColorStop(0.5, 'rgba(216,207,184,0.48)');
  mist.addColorStop(1, 'rgba(216,207,184,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.62, w, h * 0.22);

  // Foreground ink pine silhouette on left promontory
  ctx.strokeStyle = '#2b3936';
  ctx.lineWidth = Math.max(2, w * 0.008);
  ctx.beginPath();
  ctx.moveTo(w * 0.17, h * 0.90);
  ctx.quadraticCurveTo(w * 0.19, h * 0.72, w * 0.22, h * 0.56);
  ctx.stroke();
  ctx.fillStyle = '#2d413b';
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.ellipse(w * (0.20 + k * 0.028), h * (0.57 + k * 0.045), w * 0.062, h * 0.028, -0.18, 0, TAU);
    ctx.fill();
  }

  // Tiny decorative cinnabar seal (abstract geometric mark, zero user text)
  ctx.fillStyle = '#9e3e34';
  const sz = Math.round(w * 0.036);
  ctx.fillRect(w * 0.85, h * 0.78, sz, sz);
  ctx.strokeStyle = '#d8cfb8';
  ctx.lineWidth = Math.max(1, sz * 0.14);
  ctx.strokeRect(w * 0.85 + 2, h * 0.78 + 2, sz - 4, sz - 4);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = lowQ ? 1 : 4;
  return tex;
}

function createPinboardTexture(lowQ) {
  const w = lowQ ? 256 : 512, h = lowQ ? 192 : 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm muted cork-linen texture (strictly blank decorative swatches, ZERO raw user text)
  ctx.fillStyle = '#b4946b';
  ctx.fillRect(0, 0, w, h);
  let seed = 48173;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const dots = lowQ ? 420 : 1400;
  for (let i = 0; i < dots; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(92,66,39,0.16)' : 'rgba(232,208,172,0.16)';
    ctx.fillRect(rand() * w, rand() * h, 3, 2);
  }

  // Subtle decorative blank swatches pinned cleanly
  const cards = [
    { x: 0.14, y: 0.18, cw: 0.26, ch: 0.34, col: '#ded3bc', rot: -0.04 },
    { x: 0.45, y: 0.24, cw: 0.22, ch: 0.28, col: '#ced7c5', rot: 0.03 },
    { x: 0.68, y: 0.42, cw: 0.20, ch: 0.30, col: '#d8cbb4', rot: -0.02 }
  ];
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    ctx.save();
    ctx.translate(w * (c.x + c.cw * 0.5), h * (c.y + c.ch * 0.5));
    ctx.rotate(c.rot);
    ctx.fillStyle = 'rgba(42,28,16,0.18)';
    ctx.fillRect(-w * c.cw * 0.5 + 3, -h * c.ch * 0.5 + 4, w * c.cw, h * c.ch);
    ctx.fillStyle = c.col;
    ctx.fillRect(-w * c.cw * 0.5, -h * c.ch * 0.5, w * c.cw, h * c.ch);
    // Brass pushpin
    ctx.fillStyle = '#c99b4f';
    ctx.beginPath();
    ctx.arc(0, -h * c.ch * 0.36, Math.max(3, w * 0.012), 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = lowQ ? 1 : 4;
  return tex;
}

function createStudyRugTexture(variant, lowQ) {
  const w = lowQ ? 128 : 384, h = lowQ ? 160 : 480;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (variant === 'rug-indigo') {
    ctx.fillStyle = '#253949';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d7c6a0';
    ctx.lineWidth = Math.max(2, w * 0.022);
    ctx.strokeRect(w * 0.07, h * 0.06, w * 0.86, h * 0.88);
    ctx.strokeStyle = '#a57947';
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.strokeRect(w * 0.12, h * 0.10, w * 0.76, h * 0.80);
    // Subtle diamond weave grid
    ctx.strokeStyle = 'rgba(215,198,160,0.20)';
    ctx.lineWidth = Math.max(1, w * 0.006);
    const step = Math.max(16, Math.round(w / 8));
    for (let y = h * 0.16; y < h * 0.84; y += step) {
      for (let x = w * 0.18; x < w * 0.82; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - step * 0.34);
        ctx.lineTo(x + step * 0.34, y);
        ctx.lineTo(x, y + step * 0.34);
        ctx.lineTo(x - step * 0.34, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else {
    // Natural woven linen herringbone
    ctx.fillStyle = '#cbbba0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(130,112,86,0.14)';
    const stride = lowQ ? 6 : 5;
    for (let y = 0; y < h; y += stride) {
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += stride * 2) {
      ctx.fillStyle = 'rgba(244,235,216,0.12)';
      ctx.fillRect(x, 0, 2, h);
    }
    // Calm sage & cedar end bands
    ctx.fillStyle = '#5f7765';
    ctx.fillRect(0, h * 0.08, w, h * 0.032);
    ctx.fillRect(0, h * 0.888, w, h * 0.032);
    ctx.fillStyle = '#8b6e4e';
    ctx.fillRect(0, h * 0.125, w, h * 0.012);
    ctx.fillRect(0, h * 0.863, w, h * 0.012);
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = lowQ ? 1 : 4;
  return tex;
}

function makeCabinTexturedMaterial(tex, h, extra = {}) {
  const tintCol = h.night ? '#d4c2a7' : h.evening ? '#eed8be' : '#f0eadc';
  const emissive = h.night ? '#1a130c' : h.evening ? '#120d08' : '#000000';
  return new T.MeshLambertMaterial({
    map: tex,
    color: tintCol,
    emissive,
    side: extra.side ?? T.FrontSide,
    polygonOffset: !!extra.polygonOffset,
    polygonOffsetFactor: extra.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: extra.polygonOffsetUnits ?? 0
  });
}

// ---------------------------------------------------------------------------
// Procedural 3D Builders: Study Desk, Stool, Theme Accents & 12 Slot Items
// ---------------------------------------------------------------------------
function buildDeskAndAccents(parent, h, theme, lowQ) {
  const b = new Joinery(711);
  const { w, d, h: deskH } = STUDY_DESK_SPEC;
  const topThick = 0.038;
  const apronH = 0.102;
  const legH = deskH - topThick;

  // Tabletop resting with exact top surface at y = deskH (0.760)
  b.box(0, deskH - topThick * 0.5, 0, w, topThick, d, theme.deskTop);
  // Subtle front bevel trim facing sitter (+Z local)
  b.box(0, deskH - topThick * 0.55, d * 0.5 + 0.005, w + 0.012, topThick * 0.72, 0.012, theme.deskTrim);
  // Recessed drawer apron
  b.box(0, deskH - topThick - apronH * 0.5, 0, w - 0.12, apronH, d - 0.10, theme.deskFrame);
  // Two neat drawer fronts + pulls on sitter side (+Z)
  for (const s of [-1, 1]) {
    const dx = s * 0.31;
    b.box(dx, deskH - topThick - apronH * 0.52, (d - 0.10) * 0.5 + 0.008, 0.54, apronH - 0.022, 0.016, theme.deskTop);
    b.box(dx, deskH - topThick - apronH * 0.52, (d - 0.10) * 0.5 + 0.024, 0.095, 0.015, 0.016, theme.metal);
  }
  // 4 mortise legs touching floor cleanly at y = 0.000
  const lx = w * 0.5 - 0.075, lz = d * 0.5 - 0.068;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(sx * lx, legH * 0.5, sz * lz, 0.056, legH, 0.056, theme.deskFrame);
    }
    // Side stretcher
    b.box(sx * lx, 0.175, 0, 0.034, 0.038, lz * 2 - 0.04, theme.deskFrame);
  }
  // Back stretcher (facing East window)
  b.box(0, 0.175, -lz, lx * 2 - 0.04, 0.038, 0.034, theme.deskFrame);

  // Matte desk blotter pad (capped albedo so night lamp never clips paper to white)
  b.fabric(0, deskH + 0.0018, 0.02, 0.80, 0.0036, 0.48, theme.blotter);

  // Tucked-in low scholar stool on sitter side (+Z local = cabin -X)
  // Backrest stays at y=0.705 (< deskH 0.760) so sightline stays completely open
  const cz = 0.48;
  const seatY = 0.445;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(sx * 0.165, seatY * 0.5, cz + sz * 0.145, 0.036, seatY, 0.036, theme.stoolWood);
    }
    b.box(sx * 0.165, 0.14, cz, 0.024, 0.026, 0.28, theme.stoolWood);
  }
  b.box(0, seatY, cz, 0.40, 0.032, 0.36, theme.stoolWood);
  b.fabric(0, seatY + 0.024, cz, 0.35, 0.024, 0.31, theme.stoolPad);
  // Low curved backrest posts & top rail on outer edge of stool (cz + 0.16)
  for (const sx of [-1, 1]) {
    b.box(sx * 0.165, seatY + 0.125, cz + 0.155, 0.030, 0.25, 0.030, theme.stoolWood);
  }
  b.box(0, seatY + 0.245, cz + 0.155, 0.39, 0.056, 0.034, theme.deskTrim);
  if (!lowQ) {
    b.box(0, seatY + 0.145, cz + 0.155, 0.33, 0.026, 0.020, theme.stoolWood);
  }

  const mesh = b.mesh(parent, h.inner, false, true);
  if (mesh) mesh.userData.noOcclude = true;

  // Soft contact shadow directly above study rug (y=0.037)
  const sh = softShadow(parent, 0, 0.037, 0.08, w * 1.14, d * 1.42, 0.42);
  if (sh) sh.userData.noOcclude = true;
}

function buildShojiCornerScreen(parent, h, lowQ) {
  // Flush along bare East-North plaster pier BELOW wallFrame (y=0..1.54, z in [-3.05,-2.19], x=4.52).
  // 100% clear of CabinKeepsakeShelf (z=2.72), eastWindowSeat (z>=-1.56), armchair (x<=3.52), and wallFrame (y>=1.67)!
  const screen = group(parent, 4.515, 0, -2.62, -Math.PI / 2);
  const b = new Joinery(739);
  const W = 0.86, H = 1.54;
  // Base feet resting flush on cabin floor y = 0.000
  for (const sx of [-1, 1]) {
    b.box(sx * (W * 0.42), 0.018, 0, 0.044, 0.036, 0.10, '#7d6644');
    b.box(sx * (W * 0.5 - 0.02), H * 0.5, 0, 0.036, H, 0.034, '#8d754d');
  }
  b.box(0, 0.055, 0, W, 0.042, 0.034, '#8d754d');
  b.box(0, H - 0.02, 0, W, 0.040, 0.034, '#8d754d');
  b.box(0, 0.25, 0, W - 0.04, 0.35, 0.018, '#a68c5f');
  // Warm translucent washi backing (matte muted cream, never pure white)
  b.fabric(0, 0.96, 0, W - 0.06, 1.02, 0.008, '#dfd9c6');
  // Bamboo kumiko lattice bars
  const rows = lowQ ? 3 : 5;
  for (let r = 1; r <= rows; r++) {
    b.box(0, 0.45 + r * (1.02 / (rows + 1)), 0, W - 0.06, 0.012, 0.020, '#9c8357');
  }
  for (const sx of [-0.21, 0, 0.21]) {
    b.box(sx, 0.96, 0, 0.012, 1.02, 0.020, '#9c8357');
  }
  const m = b.mesh(screen, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
}

function buildRainWindowSheen(parent, park) {
  // Subtle rain-sheen glass glaze just inside East window (x=4.74, z=0.07, y=1.92)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSoft: { value: park?.soft ? 1 : 0 },
      uTint: { value: new T.Color('#b8d8e6') },
      uAmount: { value: 0 }
    },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uSoft, uAmount;
      uniform vec3 uTint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        // 每列下滑速度错开，雾气只积在窗框，留下可辨的林地。
        vec2 uv=vUv*vec2(39.,14.);
        uv.y+=hash(vec2(floor(uv.x),.5))*.95;
        vec2 id=floor(uv);
        vec2 gv=fract(uv)-.5;
        float n=hash(id);
        float phase=hash(id+vec2(17.,37.));
        float t=fract(phase+uTime*(.043+n*.18)*(1.-uSoft));
        float dropY=mix(.39,-.38,smoothstep(.12,.93,t));
        vec2 beadUV=(gv-vec2((n-.5)*.52,dropY))*vec2(1.,1.48);
        float d=length(beadUV);
        float r=.04+.089*phase;
        float bead=1.-smoothstep(r*.60,r,d);
        float shine=1.-smoothstep(.0,r*.68,length(beadUV-vec2(.025,-.022)));
        float trail=(1.-smoothstep(.014,.044,abs(beadUV.x)))*smoothstep(.0,.08,beadUV.y)*(1.-smoothstep(.08,.30,beadUV.y));
        float fade=smoothstep(.0,.09,t)*(1.-smoothstep(.9,1.,t))*(1.-smoothstep(.35,.5,abs(gv.y)));
        float edgeSheen=smoothstep(.72,1.,max(abs(vUv.x-.5),abs(vUv.y-.5))*2.)*.13;
        float a=((bead*.22+shine*.45+trail*.08)*fade*step(.36,n)+edgeSheen)*uAmount;
        gl_FragColor=vec4(mix(uTint,vec3(1.,.99,.82),shine),min(a,.54));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = own(new T.Mesh(new T.PlaneGeometry(3.16, 2.02), mat));
  mesh.visible = false;
  mesh.position.set(4.74, 1.92, 0.07);
  mesh.rotation.y = -Math.PI / 2;
  mesh.renderOrder = 3;
  mesh.userData.noOcclude = true;
  parent.add(mesh);
  return mesh;
}

function buildSlotItem(slotKey, itemKey, parent, h, theme, lowQ, sharedHalo) {
  const b = new Joinery(801 + slotKey.length * 37 + itemKey.length * 19);
  const lit = new Batch(913);
  const seg = lowQ ? 6 : 12;
  let lampGlowSprite = null;
  let lampPoolSprite = null;

  switch (itemKey) {
    case 'lamp-warm': {
      // Base rests cleanly at y = 0.000
      b.tube(0, 0.012, 0, 0.088, 0.024, 0.076, theme.deskFrame, seg);
      b.tube(0, 0.027, 0, 0.068, 0.008, 0.062, theme.metal, seg);
      // Graceful curved stem
      if (lowQ) {
        b.tube(0, 0.18, 0, 0.011, 0.31, 0.009, theme.metal, 5);
      } else {
        b.branch([0, 0.028, 0], [-0.024, 0.20, -0.012], 0.012, 0.010, theme.metal, 6);
        b.branch([-0.024, 0.20, -0.012], [0.010, 0.34, 0.010], 0.010, 0.009, theme.metal, 6);
      }
      // Conical woven-linen / bamboo shade (rBottom=0.125 wider, rTop=0.066 narrower)
      const sx = lowQ ? 0 : 0.010, sz = lowQ ? 0 : 0.010;
      const shadeCol = theme.key === 'bamboo-zen' ? '#cfb787' : '#d8c39b';
      b.tube(sx, 0.335, sz, 0.125, 0.138, 0.066, shadeCol, seg);
      b.tube(sx, 0.404, sz, 0.068, 0.010, 0.064, theme.metal, seg);
      b.tube(sx, 0.266, sz, 0.126, 0.010, 0.124, theme.metal, seg);
      // 灯骨和拉绳共用木作批次。非对称的小配件也能看出旋转角度。
      if (!lowQ) {
        for (let i = 0; i < seg; i++) {
          const a = i * TAU / seg, dx = Math.cos(a), dz = Math.sin(a);
          b.branch([sx + .125 * dx, .266, sz + .125 * dz],
                   [sx + .066 * dx, .404, sz + .066 * dz], .0016, .0013, '#b39a71', 4);
        }
        b.branch([sx + .077, .276, sz + .023], [sx + .077, .172, sz + .023], .002, .002, '#7a5738', 4);
        b.ell(sx + .077, .165, sz + .023, .008, .012, .008, theme.metal);
        b.tube(sx, .413, sz, .011, .009, .009, theme.metal, 8);
      }
      // Warm controlled bulb core (never pure white)
      lit.ell(sx, 0.315, sz, 0.026, 0.032, 0.026, '#f6cf84');
      const haloTex = sharedHalo || h.halo;
      if (!lowQ && haloTex) {
        const glowMat = new T.SpriteMaterial({
          map: haloTex,
          color: theme.lampGlow,
          transparent: true,
          opacity: h.night ? 0.32 : 0.18,
          depthWrite: false,
          blending: T.AdditiveBlending
        });
        lampGlowSprite = own(new T.Sprite(glowMat));
        lampGlowSprite.userData.shared = true;
        lampGlowSprite.userData.noOcclude = true;
        lampGlowSprite.scale.set(0.56, 0.52, 1);
        lampGlowSprite.position.set(sx, 0.31, sz);
        parent.add(lampGlowSprite);

        // Soft downward light pool on tabletop capped so paper never clips white
        const poolMat = new T.MeshBasicMaterial({
          map: haloTex,
          color: theme.lampGlow,
          transparent: true,
          opacity: h.night ? theme.lampPoolOpacity : theme.lampPoolOpacity * 0.55,
          depthWrite: false,
          blending: T.AdditiveBlending
        });
        lampPoolSprite = own(new T.Mesh(new T.PlaneGeometry(0.62, 0.62), poolMat));
        lampPoolSprite.userData.noOcclude = true;
        lampPoolSprite.rotation.x = -Math.PI / 2;
        lampPoolSprite.position.set(0.06, 0.005, 0.04);
        lampPoolSprite.renderOrder = 3;
        parent.add(lampPoolSprite);
      }
      break;
    }

    case 'vase-celadon': {
      const glaze = '#88afa2', rim = '#a6c7bb', foot = '#687f78';
      // Multi-ring celadon bottle vase resting cleanly at y = 0.000
      b.tube(0, 0.008, 0, 0.044, 0.016, 0.048, foot, seg);
      b.tube(0, 0.056, 0, 0.048, 0.080, 0.072, glaze, seg);
      b.tube(0, 0.130, 0, 0.072, 0.068, 0.034, glaze, seg);
      b.tube(0, 0.194, 0, 0.034, 0.060, 0.024, rim, seg);
      b.tube(0, 0.236, 0, 0.024, 0.024, 0.037, rim, seg);
      // Graceful arching twigs
      b.branch([0, 0.22, 0], [0.055, 0.36, -0.028], 0.006, 0.003, cedar, 4);
      b.ell(0.058, 0.365, -0.028, 0.022, 0.014, 0.016, '#84b078');
      if (!lowQ) {
        b.branch([0, 0.22, 0], [-0.048, 0.39, 0.026], 0.005, 0.003, cedar, 4);
        b.ell(-0.050, 0.395, 0.026, 0.018, 0.016, 0.015, '#e8d0b8');
        b.ell(0.028, 0.315, -0.014, 0.018, 0.012, 0.014, '#739e6c');
      }
      break;
    }

    case 'bookend-oak': {
      const endCol = theme.key === 'rainy-study' ? '#6c4935' : '#bf915c';
      // Left & right L-shaped wooden bookends flush on y = 0.000
      b.box(-0.105, 0.008, 0, 0.065, 0.016, 0.14, endCol);
      b.box(-0.130, 0.082, 0, 0.018, 0.164, 0.14, endCol);
      b.box(0.105, 0.008, 0, 0.065, 0.016, 0.14, endCol);
      b.box(0.130, 0.082, 0, 0.018, 0.164, 0.14, endCol);
      // Standing bound volumes
      const vols = lowQ
        ? [[-0.072, 0.044, 0.185, '#3b6457'], [-0.018, 0.048, 0.205, '#8f523a'], [0.046, 0.050, 0.175, '#465e79']]
        : [[-0.086, 0.036, 0.185, '#3b6457'], [-0.044, 0.038, 0.212, '#8f523a'], [0.004, 0.044, 0.195, '#465e79'], [0.058, 0.046, 0.172, '#9a7a44']];
      for (let i = 0; i < vols.length; i++) {
        const [vx, vw, vh, vc] = vols[i];
        b.box(vx, vh * 0.5, 0, vw, vh, 0.145, vc);
        b.box(vx, vh - 0.004, 0, vw * 0.78, 0.006, 0.132, '#dfd3ba');
        b.box(vx, vh * 0.72, 0.074, vw * 0.85, 0.010, 0.004, gold);
      }
      break;
    }

    case 'brushpot-bamboo': {
      // Natural bamboo node cylinder flush at y = 0.000
      b.tube(0, 0.076, 0, 0.056, 0.152, 0.058, '#8d9b5e', seg);
      b.tube(0, 0.052, 0, 0.061, 0.012, 0.061, '#6f7c48', seg);
      b.tube(0, 0.148, 0, 0.059, 0.010, 0.059, '#a9b377', seg);
      b.tube(0, 0.150, 0, 0.046, 0.006, 0.046, '#2e241b', seg);
      // Calligraphy brushes & rolled scroll
      const brushes = lowQ
        ? [[0.012, 0.008, 0.036, 0.27, '#c9ab72'], [-0.016, -0.010, -0.034, 0.25, '#8a5d3b']]
        : [[0.014, 0.008, 0.040, 0.28, '#c9ab72'], [-0.018, -0.006, -0.042, 0.255, '#8a5d3b'], [0.002, -0.016, 0.016, 0.235, '#594233']];
      for (let i = 0; i < brushes.length; i++) {
        const [bx, bz, tipX, topY, shaftCol] = brushes[i];
        b.branch([bx, 0.09, bz], [tipX, topY, bz * 1.4], 0.006, 0.005, shaftCol, 5);
        b.tube(tipX, topY + 0.018, bz * 1.4, 0.008, 0.036, 0.002, i === 0 ? '#dfd6c2' : '#3a322d', 5);
      }
      // Small tied paper scroll beside pot
      b.tube(-0.088, 0.020, 0.018, 0.018, 0.145, 0.018, '#dcd2bb', 7, [0, 0.22, Math.PI / 2]);
      b.tube(-0.088, 0.020, 0.018, 0.020, 0.012, 0.020, '#8d4d3e', 7, [0, 0.22, Math.PI / 2]);
      break;
    }

    case 'plant-fern': {
      // Ceramic planter resting flush on sill (y=0.000)
      b.tube(0, 0.052, 0, 0.064, 0.104, 0.088, '#d4ccb9', seg);
      b.tube(0, 0.102, 0, 0.090, 0.014, 0.092, '#c5bba6', seg);
      b.tube(0, 0.104, 0, 0.076, 0.008, 0.076, '#483528', seg);
      // Airy tiered asparagus fern fronds (distinct plumes, never a solid blob)
      const count = lowQ ? 4 : 9;
      for (let i = 0; i < count; i++) {
        const a = i * 2.399 + 0.4;
        const reach = 0.075 + (i % 3) * 0.042;
        const hTop = 0.19 + (i % 4) * 0.042;
        const tipX = Math.cos(a) * reach, tipZ = Math.sin(a) * reach;
        const midX = tipX * 0.48, midZ = tipZ * 0.48;
        b.branch([0, 0.104, 0], [midX, hTop * 0.72, midZ], 0.004, 0.0025, '#3b6641', 4);
        b.branch([midX, hTop * 0.72, midZ], [tipX, hTop, tipZ], 0.0025, 0.0015, '#4b7e4f', 4);
        const plumeCol = i % 2 ? '#598d56' : '#73a668';
        b.ell(tipX, hTop, tipZ, 0.048, 0.014, 0.032, plumeCol, [0.12, a, 0.08]);
        if (!lowQ) {
          b.ell(midX * 1.35, hTop * 0.88, midZ * 1.35, 0.038, 0.012, 0.026, '#4d7f4b', [0.06, a + 0.5, 0]);
        }
      }
      break;
    }

    case 'tray-moss': {
      // Shallow stoneware suiban tray flush on sill (y=0.000)
      b.box(0, 0.016, 0, 0.23, 0.032, 0.165, '#4c4d49');
      b.box(0, 0.028, 0, 0.206, 0.012, 0.142, '#3d342a');
      // Rolling moss mounds
      b.ell(-0.035, 0.046, 0.012, 0.068, 0.026, 0.052, '#4d7c45', null, 0, !lowQ);
      b.ell(0.042, 0.042, -0.014, 0.056, 0.022, 0.046, '#629051', null, 0, !lowQ);
      if (!lowQ) {
        b.ell(0.004, 0.040, 0.034, 0.042, 0.016, 0.032, '#56854a');
      }
      // Miniature Taihu scholar rocks
      b.ell(-0.045, 0.078, -0.012, 0.028, 0.052, 0.024, '#747a78', [0.12, 0.4, -0.15]);
      if (!lowQ) {
        b.ell(0.028, 0.062, -0.022, 0.022, 0.032, 0.018, '#666c6b', [-0.1, 0.8, 0.1]);
        for (let k = 0; k < 5; k++) {
          b.ell(0.048 + (k - 2) * 0.016, 0.036, 0.038 + (k % 2) * 0.012, 0.009, 0.005, 0.008, '#cfc9ba');
        }
      }
      break;
    }

    case 'frame-shanshui':
    case 'board-blank': {
      const isScroll = itemKey === 'frame-shanshui';
      const fw = 0.86, fh = isScroll ? 0.62 : 0.58;
      const frameCol = theme.deskFrame;
      // Frame backing & perimeter rails flush to wall
      b.box(0, 0, -0.008, fw, fh, 0.014, frameCol);
      b.box(0, fh * 0.5 - 0.016, 0.005, fw, 0.032, 0.022, theme.deskTrim);
      b.box(0, -fh * 0.5 + 0.016, 0.005, fw, 0.032, 0.022, theme.deskTrim);
      b.box(-fw * 0.5 + 0.016, 0, 0.005, 0.032, fh, 0.022, theme.deskTrim);
      b.box(fw * 0.5 - 0.016, 0, 0.005, 0.032, fh, 0.022, theme.deskTrim);
      if (isScroll) {
        // Subtle brass hanging peg above frame
        b.ell(0, fh * 0.5 + 0.072, -0.006, 0.012, 0.012, 0.010, theme.metal);
        b.branch([-0.24, fh * 0.5, -0.002], [0, fh * 0.5 + 0.070, -0.004], 0.003, 0.003, theme.metal, 4);
        b.branch([0.24, fh * 0.5, -0.002], [0, fh * 0.5 + 0.070, -0.004], 0.003, 0.003, theme.metal, 4);
      }
      const tex = isScroll ? createShanshuiTexture(lowQ) : createPinboardTexture(lowQ);
      const artMat = makeCabinTexturedMaterial(tex, h);
      const art = own(new T.Mesh(new T.PlaneGeometry(fw - 0.068, fh - 0.068), artMat));
      art.position.set(0, 0, 0.004);
      art.userData.noOcclude = true;
      parent.add(art);
      break;
    }

    case 'rug-linen':
    case 'rug-indigo': {
      const rw = 1.68, rd = 2.12;
      const baseCol = itemKey === 'rug-indigo' ? '#1f303e' : '#b7a68a';
      // Thin bevel base (y=-0.004..+0.004 relative to anchor y=0.031 -> top 0.035, safely above wovenRug 0.024)
      b.fabric(0, 0, 0, rw, 0.008, rd, baseCol);
      if (!lowQ) {
        const fringeCol = itemKey === 'rug-indigo' ? '#d4c4a2' : '#d8ccb4';
        for (const sz of [-1, 1]) {
          for (let j = -10; j <= 10; j++) {
            b.fabric(j * 0.076, -0.001, sz * (rd * 0.5 + 0.036), 0.016, 0.005, 0.068, fringeCol);
          }
        }
      }
      const tex = createStudyRugTexture(itemKey, lowQ);
      const rugMat = makeCabinTexturedMaterial(tex, h, {
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const topPlane = own(new T.Mesh(new T.PlaneGeometry(rw - 0.02, rd - 0.02), rugMat));
      topPlane.rotation.x = -Math.PI / 2;
      topPlane.position.y = 0.005;
      topPlane.userData.noOcclude = true;
      parent.add(topPlane);
      break;
    }

    case 'curtain-linen': {
      const span = 3.19;
      const rodCol = theme.deskFrame;
      const clothA = theme.key === 'rainy-study' ? '#b8a995' : '#dfd5be';
      const clothB = theme.key === 'rainy-study' ? '#9c8d7a' : '#cbc0a7';
      b.beam([-span * 0.5 - 0.40, 3.14, 0], [span * 0.5 + 0.40, 3.14, 0], 0.064, 0.060, rodCol);
      const pleats = lowQ ? 3 : 5;
      for (const s of [-1, 1]) {
        const edge = s * span * 0.5;
        b.ell(edge + 0.40 * s, 3.14, 0, 0.092, 0.078, 0.076, theme.metal);
        for (let i = 0; i < pleats; i++) {
          const off = (i - (pleats - 1) * 0.5) * (lowQ ? 0.14 : 0.092);
          const dx = edge + off * s;
          const col = i % 2 ? clothB : clothA;
          b.ell(dx - 0.06 * s, 3.11, 0.018, 0.044, 0.065, 0.040, theme.metal);
          b.fabric(dx + 0.016 * s, 2.27, i % 2 ? 0.02 : 0.096, 0.165, 1.66, 0.112, col, [0, 0, s * (0.16 - i * 0.028)]);
          b.fabric(dx + 0.056 * s, 1.06, i % 2 ? 0.02 : 0.106, 0.152, 0.84, 0.106, col, [0, 0, -s * 0.10]);
        }
        b.fabric(edge + 0.098 * s, 1.48, 0.23, 0.50, 0.088, 0.082, theme.metal);
      }
      break;
    }

    case 'blind-bamboo': {
      const span = 3.24;
      // Top header beam & rolled upper bamboo blind (y=2.38..3.06) keeping lower eye-level forest vista 100% open!
      b.box(0, 3.06, -0.10, span + 0.24, 0.072, 0.082, theme.deskFrame);
      const slats = lowQ ? 6 : 14;
      const topY = 2.99, botY = 2.40;
      const stepY = (topY - botY) / slats;
      for (let i = 0; i < slats; i++) {
        const sy = topY - (i + 0.5) * stepY;
        const slatCol = i % 2 ? '#b89b66' : '#c7ac78';
        b.box(0, sy, -0.10, span + 0.08, stepY * 0.78, 0.018, slatCol);
      }
      // Rolled bamboo bundle at bottom edge of blind
      b.tube(0, botY - 0.025, -0.09, 0.046, span + 0.12, 0.046, '#b0915a', lowQ ? 6 : 10, [0, 0, Math.PI / 2]);
      // Woven vertical cotton lift tapes
      for (const sx of [-1.15, 0, 1.15]) {
        b.fabric(sx, (topY + botY) * 0.5, -0.082, 0.026, topY - botY + 0.05, 0.012, '#625646');
      }
      // Side pull cord + wooden acorn tassel
      b.branch([span * 0.47, 3.02, -0.06], [span * 0.47, 1.72, -0.06], 0.005, 0.005, '#7a6c56', 4);
      b.tube(span * 0.47, 1.69, -0.06, 0.014, 0.048, 0.008, theme.deskFrame, 6);
      break;
    }
  }

  const m = b.mesh(parent, h.inner, false, true);
  if (m) m.userData.noOcclude = true;
  const lm = luminous(lit, parent);
  if (lm) lm.userData.noOcclude = true;

  return { lampGlowSprite, lampPoolSprite };
}

// ---------------------------------------------------------------------------
// DOM Helpers (strictly textContent only, zero raw HTML parsing, zero runtime style elements)
// ---------------------------------------------------------------------------
function makeEl(tag, cls = '', text = null, parent = null) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  if (parent) parent.append(el);
  return el;
}

// Scratch vectors for zero-allocation per-frame camera updates
const _camPos = new T.Vector3();
const _camTarget = new T.Vector3();

// 纪念架顶面 y=2.176。每件取自同一只铜圈木座，动物只用几何剪影，不刻文字。
function addKeepsake(parent,h,key,theme) {
  if(!displaySpecies.has(key))return;
  const base=group(parent,4.26,2.176,2.72,-Math.PI/2);
  base.name='CabinNaturalSouvenir';
  const b=new Batch(137), brass='#d9ab58', light='#fae5bb', dark='#382618', ink='#303d43';
  const jewel=(x,y,z,w,t,d,color,rx=0,ry=0,rz=0)=>b.ell(x,y,z,w,t,d,color,[rx,ry,rz],0,true);
  const branch=(x,y,z,X,Y,Z,r,R,c)=>b.branch([x,y,z],[X,Y,Z],r,R,c,7);
  b.tube(0,.022,0,.183,.044,.190,'#634327',24);
  b.tube(0,.048,0,.19,.008,.19,brass,24);
  b.tube(0,.06,0,.18,.018,.17,'#365744',24);
  for(let i=0;i<16;i++) {
    const t=i*TAU/16;
    jewel(.286*Math.cos(t),.293+.286*Math.sin(t),-.127,.009,.015,.011,brass,0,0,t);
    branch(.286*Math.cos(t),.293+.286*Math.sin(t),-.127,.286*Math.cos(t+TAU/16),.293+.286*Math.sin(t+TAU/16),-.127,.006,.006,brass);
  }
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const a=i*.73, x=side*(.22+.07*i), z=.075*Math.cos(a);
      jewel(x,.036+.018*Math.sin(a),z,.082,.042,.07,i%2?theme.deskFrame:'#587156',0,a,.22*side);
      jewel(x,.091,z,.015,.018,.018,i%2?'#db8556':light);
    }
  }
  if(key==='koi'){
    jewel(0,.246,.036,.167,.072,.074,'#fff4d9',0,0,.38);
    for(const q of [-1,1]){
      jewel(-.175,.17+q*.029,.038,.078,.029,.025,'#db6642',0,0,.38+q*.61);
      jewel(.066,.246,.036+q*.054,.056,.023,.041,brass,0,0,.4);
    }
    jewel(.076,.316,.048,.054,.042,.058,'#d55837');
    jewel(.111,.29,.09,.013,.013,.01,ink);
    branch(0,.068,0,0,.26,0,.017,.009,brass);
    for(let i=0;i<3;i++) jewel(.147+i*.02,.359+i*.04,.038,.011,.011,.011,'#80c4cf');
  }else if(key==='crane'||key==='chickadee'||key==='firefly'){
    const crane=key==='crane',bug=key==='firefly';
    branch(0,.068,0,0,.21,0,.011,.008,brass);
    jewel(0,.22,0,.081,.112,.064,bug?brass:light,0,0,-.32);
    const headY=crane?.412:.325, cx=crane?.072:.026;
    if(crane)branch(0,.243,0,cx,headY,0,.023,.013,light);
    jewel(cx,headY,0,.053,.052,.046,crane?'#e16a44':ink);
    if(!bug)branch(cx+.023,headY,.023,cx+(crane?.13:.074),headY-.015,.044,.017,.001,brass);
    for(const q of [-1,1]){
      const wing=crane?.205:.139;
      jewel(q*.107,.278,-.016,.055,wing,.037,bug?'#c6e8ce':crane?light:'#567981',0,0,-q*.84);
      jewel(cx+q*.026,headY,.042,.008,.008,.01,crane?ink:light);
    }
    if(bug)jewel(0,.155,.028,.072,.063,.064,'#ffeb7a');
  }else{
    const deer=key==='deer',cat=key==='orange-cat',squirrel=key==='squirrel';
    const coat=deer?'#ab7449':cat?'#dc8739':squirrel?'#915333':'#c6642f';
    jewel(.10,.192,-.013,.064,squirrel?.16:.088,.059,coat,0,0,-.43);
    jewel(0,.176,.012,.087,.116,.076,coat);
    jewel(0,.165,.063,.061,.085,.031,light);
    jewel(0,.318,.031,.109,.09,.081,coat);
    for(const side of [-1,1]){
      jewel(side*.057,.096,.079,.037,.026,.05,light);
      if(squirrel)jewel(side*.067,.387,.023,.035,.041,.029,coat);
      else branch(side*.067,.365,.014,side*.098,.453,.026,.044,.003,coat);
      if(deer){
        branch(side*.047,.37,0,side*.073,.5,-.04,.011,.008,brass);
        branch(side*.061,.438,-.015,side*.126,.485,-.03,.009,.005,brass);
      }
      jewel(side*.045,.329,.106,.011,.014,.009,dark);
      jewel(side*.025,.292,.111,.037,.024,.019,light);
    }
    if(cat)for(const dx of [-1,0,1])jewel(dx*.024,.384,.082,.007,.023,.008,'#9b522a');
    jewel(0,.306,.131,.011,.007,.009,dark);
  }
  b.mesh(base,h.inner,false,true);
}

export class CabinHome {
  constructor(park, opts = {}) {
    this.park = park;
    this.modeHub = opts.modeHub || null;
    this.sendRaw = typeof opts.sendRaw === 'function' ? opts.sendRaw : null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onLayoutChange = typeof opts.onLayoutChange === 'function' ? opts.onLayoutChange : null;
    this.onStudyOpen = typeof opts.onStudyOpen === 'function' ? opts.onStudyOpen : null;
    this.onDecorateChange = typeof opts.onDecorateChange === 'function' ? opts.onDecorateChange : null;
    this.onCameraChange = typeof opts.onCameraChange === 'function' ? opts.onCameraChange : null;

    this.session = 0;
    this.sampleMode = false;
    this.readOnly = false;
    this.readOnlyReason = '';
    this.committed = normalizeHomeLayout(opts.initialLayout || null);
    this.draft = cloneLayout(this.committed);
    this.slotRotDeg = rotations(this.committed);
    this.committedRotDeg = rotations(this.committed);
    this._resetPresetTarget();

    this.decorateOpen = false;
    this.selectedSlot = 'deskLeft';
    this.undoStack = [];
    this.redoStack = [];
    this.saveState = 'idle'; // idle | dirty | saving | saved | error
    this.saveMessage = '';
    this.confirmResetOpen = false;
    this._pendingReq = null;
    this._saveTimer = 0;
    this._localSeq = 0;

    // 3D scene handles
    this.cabin = null;
    this.root = null;
    this.deskGroup = null;
    this.deskTopAnchor = null;
    this.accentGroup = null;
    this.slotGroups = new Map();
    this.selectionRing = null;
    this._rainPane = null;
    this._lampFx = null;
    this._ownHalo = null;
    this._eastCurtainRef = null;
    this._savedEastCurtainVis = null;
    this._hits = [];
    this._blocks = [];
    this._deskListeners = new Set();
    this._themeListeners = new Set();

    // Camera transition state (zero per-frame allocations)
    this.activeCamId = null;
    this._camAnim = null;
    this._cameraOwned = false;
    this._savedWalkPose = null;
    this._heldYaw = 0;
    this._heldPitch = 0;

    // UI DOM handles
    this._drawer = null;
    this._strip = null;
    this._unsubs = [];
    this._disposed = false;

    this._registerModeHub();
    if (typeof document !== 'undefined') {
      this._mountStrip();
    }
  }

  _registerModeHub() {
    if (!this.modeHub) return;
    this._unsubs.push(this.modeHub.registerLayer('home-decorate', {
      priority: 40,
      isOpen: () => this.decorateOpen,
      close: ({ reason, immediate }) => {
        if (this.confirmResetOpen && reason === 'esc') {
          this.confirmResetOpen = false;
          this._renderDrawer();
          return;
        }
        this.cancel({ immediate: !!immediate, reason: reason || 'close' });
      }
    }));
    this._unsubs.push(this.modeHub.registerLayer('home-camera', {
      priority: 15,
      isOpen: () => !!(this._cameraOwned && !this.decorateOpen && this.modeHub.liveMode === LIVE_MODES.WALK),
      close: ({ immediate }) => {
        if (immediate) this.stopCamera();
        else this.playCamera('return-path');
      }
    }));
    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.DECORATE, {
      onExit: ({ immediate, reason }) => {
        if (this.decorateOpen) {
          this._closeDecorateInternal({ restoreCommitted: true, immediate: !!immediate, reason });
        }
        this.stopCamera();
      },
      onEscape: () => {
        if (this.confirmResetOpen) {
          this.confirmResetOpen = false;
          this._renderDrawer();
          return true;
        }
        return false;
      },
      onBlur: () => {
        // Release pointer/drag safety; keep draft intact while blurred
      },
      onBreakEnd: () => {
        this._closeDecorateInternal({ restoreCommitted: true, immediate: true, reason: 'break-end' });
        this.stopCamera();
      },
      onContextLost: () => {
        this._closeDecorateInternal({ restoreCommitted: true, immediate: true, reason: 'context-lost' });
        this.stopCamera();
      }
    }));
  }

  onDeskReady(fn) {
    if (typeof fn !== 'function') return () => {};
    this._deskListeners.add(fn);
    if (this.deskTopAnchor && this.cabin) fn(this.deskTopAnchor, this.cabin);
    return () => this._deskListeners.delete(fn);
  }

  onThemeVisualChange(fn) {
    if (typeof fn !== 'function') return () => {};
    this._themeListeners.add(fn);
    return () => this._themeListeners.delete(fn);
  }

  getDeskTopAnchor() {
    return this.deskTopAnchor;
  }

  getActiveLayout() {
    return this.decorateOpen ? this.draft : this.committed;
  }

  getTheme() {
    const layout = this.getActiveLayout();
    return HOME_THEMES[layout.themeKey] || HOME_THEMES['morning-oak'];
  }

  // -------------------------------------------------------------------------
  // Attach / Detach to Cabin (`hut` only; never touches `library` or thresholds)
  // -------------------------------------------------------------------------
  attachCabin(h) {
    if (this._disposed || !h || h.library || h.id !== 'hut' || !h.inside) return false;
    this.detachCabin();

    this.cabin = h;
    this.root = group(h.inside, 0, 0, 0);
    this.root.name = 'CabinStudyHome';

    this.deskGroup = group(this.root, STUDY_DESK_SPEC.x, STUDY_DESK_SPEC.y, STUDY_DESK_SPEC.z, STUDY_DESK_SPEC.yaw);
    this.deskGroup.name = 'CabinStudyDesk';

    this.deskTopAnchor = group(this.deskGroup, 0, STUDY_DESK_SPEC.h, 0);
    this.deskTopAnchor.name = 'CabinDeskTopAnchor';

    this.accentGroup = group(this.root, 0, 0, 0);
    this.accentGroup.name = 'CabinStudyAccents';

    if (!this._ownHalo && typeof document !== 'undefined') {
      this._ownHalo = haloMap();
      this._ownHalo.userData = { shared: true };
    }

    const eastCurtain = h.eastCurtain || h.inside.children.find(
      ch => ch !== this.root && Math.abs(ch.position.x - 4.44) < 0.05 && Math.abs(ch.position.z + 0.05) < 0.05
    );
    if (eastCurtain) {
      this._eastCurtainRef = eastCurtain;
      this._savedEastCurtainVis = eastCurtain.visible;
      eastCurtain.visible = false;
    }

    // Create 6 slot groups at exact contact surfaces
    for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
      const sk = HOME_SLOT_KEYS[i];
      const def = HOME_SLOTS[sk];
      let g;
      if (def.localPos) {
        g = group(this.deskTopAnchor, def.localPos[0], def.localPos[1], def.localPos[2]);
      } else {
        const [cx, cy, cz] = def.cabinPos;
        const yaw = (sk === 'windowSill' || sk === 'wallFrame' || sk === 'curtain') ? -Math.PI / 2 : 0;
        g = group(this.root, cx, cy, cz, yaw);
      }
      g.name = 'home-slot-' + sk;
      this.slotGroups.set(sk, g);
    }

    // Selection highlight ring (visible ONLY in Decorate mode)
    const ringGeo = new T.RingGeometry(0.11, 0.145, 24);
    const ringMat = new T.MeshBasicMaterial({
      color: '#ffdf88',
      transparent: true,
      opacity: 0.72,
      side: T.DoubleSide,
      depthWrite: false
    });
    this.selectionRing = own(new T.Mesh(ringGeo, ringMat));
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;
    this.selectionRing.userData.noOcclude = true;
    this.root.add(this.selectionRing);

    // Collision block & interaction hits (in world coordinates)
    this._blocks = [{
      x: h.x + STUDY_DESK_SPEC.x,
      z: h.z + STUDY_DESK_SPEC.z,
      r: STUDY_DESK_SPEC.blockR,
      depth: STUDY_DESK_SPEC.blockDepth
    }];
    if (typeof h.block === 'function' && this.park?.building) {
      h.block(STUDY_DESK_SPEC.x, STUDY_DESK_SPEC.z, STUDY_DESK_SPEC.blockR, STUDY_DESK_SPEC.blockDepth);
    }

    this._hits = [
      {
        action: { type: 'study-desk', title: '坐在窗边书桌前', room: 'hut' },
        point: new T.Vector3(h.x + STUDY_DESK_SPEC.x - 0.15, h.y + 0.92, h.z + STUDY_DESK_SPEC.z),
        r: 0.68
      },
      {
        action: { type: 'home-decorate', title: '布置木屋书房', room: 'hut' },
        point: new T.Vector3(h.x + 2.96, h.y + 0.95, h.z + 0.91),
        r: 0.36
      }
    ];

    this._rebuildAllVisuals();

    for (const fn of this._deskListeners) {
      try { fn(this.deskTopAnchor, h); } catch (err) { console.error('[CabinHome] desk listener error', err); }
    }
    this.park?.markDirty?.();
    return true;
  }

  detachCabin() {
    this._lampFx = null;
    this._rainPane = null;
    if (this._eastCurtainRef && this._savedEastCurtainVis !== null) {
      this._eastCurtainRef.visible = this._savedEastCurtainVis;
    }
    this._eastCurtainRef = null;
    this._savedEastCurtainVis = null;
    if (this.root) {
      disposeGroup(this.root);
    }
    if (this._ownHalo) {
      this._ownHalo.dispose();
      this._ownHalo = null;
    }
    this.root = null;
    this.deskGroup = null;
    this.deskTopAnchor = null;
    this.accentGroup = null;
    this.selectionRing = null;
    this.slotGroups.clear();
    this.cabin = null;
    this._hits = [];
    this._blocks = [];
  }

  extraHits() {
    return this._hits;
  }

  extraBlocks() {
    return this._blocks;
  }

  _rebuildAllVisuals() {
    if (!this.cabin || !this.deskGroup) return;
    const h = this.cabin;
    const layout = this.getActiveLayout();
    const theme = HOME_THEMES[layout.themeKey] || HOME_THEMES['morning-oak'];
    const lowQ = this.park?.quality === 1;

    // Clear desk geometry (preserving deskTopAnchor and its children owned by study.js!)
    for (let i = this.deskGroup.children.length - 1; i >= 0; i--) {
      const ch = this.deskGroup.children[i];
      if (ch === this.deskTopAnchor) continue;
      disposeGroup(ch);
    }
    buildDeskAndAccents(this.deskGroup, h, theme, lowQ);

    // Clear and rebuild theme accents (shoji screen / rain window sheen)
    if (this.accentGroup) clearGroup(this.accentGroup);
    if (this.accentGroup && !this.sampleMode) addKeepsake(this.accentGroup,h,layout.displaySpecies,theme);
    this._rainPane = null;
    if (theme.shojiScreen && this.accentGroup) {
      buildShojiCornerScreen(this.accentGroup, h, lowQ);
    }
    if (this.accentGroup && !lowQ) {
      this._rainPane = buildRainWindowSheen(this.accentGroup, this.park);
      this._rainPane.userData.baseAmount = theme.rainSheen ? .55 : 0;
    }

    // Rebuild all 6 slots
    for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
      this._rebuildSlotVisual(HOME_SLOT_KEYS[i]);
    }
    this._syncSelectionRing();
    for (const fn of this._themeListeners) {
      try { fn(theme); } catch (err) { console.error('[CabinHome] theme listener error', err); }
    }
    this.park?.shadows?.();
    this.park?.markDirty?.();
  }

  _rebuildSlotVisual(slotKey) {
    const sg = this.slotGroups.get(slotKey);
    if (!sg || !this.cabin) return;
    clearGroup(sg);

    const layout = this.getActiveLayout();
    const theme = HOME_THEMES[layout.themeKey] || HOME_THEMES['morning-oak'];
    const lowQ = this.park?.quality === 1;
    const itemKey = layout.visualSlots[slotKey] || HOME_RECOMMENDED[theme.key][slotKey];

    // Apply safe tabletop rotation if applicable
    if (HOME_SLOTS[slotKey].rotatable) {
      const deg = clamp(this.slotRotDeg[slotKey] || 0, HOME_SLOTS[slotKey].minRotDeg, HOME_SLOTS[slotKey].maxRotDeg);
      sg.rotation.y = deg * (Math.PI / 180);
    }

    const fx = buildSlotItem(slotKey, itemKey, sg, this.cabin, theme, lowQ, this._ownHalo);
    if (slotKey === 'deskLeft') {
      this._lampFx = itemKey === 'lamp-warm' ? fx : null;
    }
    this.park?.markDirty?.();
  }

  _syncSelectionRing() {
    if (!this.selectionRing || !this.cabin) return;
    if (!this.decorateOpen) {
      this.selectionRing.visible = false;
      return;
    }
    const sk = this.selectedSlot;
    this.selectionRing.visible = true;
    this.selectionRing.rotation.set(-Math.PI / 2, 0, 0);
    if (sk === 'deskLeft') {
      this.selectionRing.position.set(2.96, 0.766, 0.91);
      this.selectionRing.scale.setScalar(1.25);
    } else if (sk === 'deskRight') {
      this.selectionRing.position.set(2.96, 0.766, 1.99);
      this.selectionRing.scale.setScalar(1.25);
    } else if (sk === 'windowSill') {
      this.selectionRing.position.set(4.56, 0.955, 1.05);
      this.selectionRing.scale.setScalar(1.1);
    } else if (sk === 'wallFrame') {
      this.selectionRing.position.set(4.58, 1.98, -2.62);
      this.selectionRing.rotation.set(0, -Math.PI / 2, 0);
      this.selectionRing.scale.setScalar(3.2);
    } else if (sk === 'rug') {
      this.selectionRing.position.set(2.68, 0.042, 1.45);
      this.selectionRing.scale.setScalar(4.8);
    } else if (sk === 'curtain') {
      this.selectionRing.position.set(4.36, 2.35, -0.05);
      this.selectionRing.rotation.set(0, -Math.PI / 2, 0);
      this.selectionRing.scale.setScalar(3.6);
    }
  }

  // -------------------------------------------------------------------------
  // 3 Curated Study Cameras + Decorate Slot Focus Camera
  // -------------------------------------------------------------------------
  playCamera(camId, opts = {}) {
    const p = this.park;
    const h = this.cabin || dwellings.hut;
    if (!p || !h) return false;

    if (p.room !== 'hut') {
      p.enter('hut', true);
    }

    let spec = null;
    if (camId && camId.startsWith('slot:')) {
      const sk = camId.slice(5);
      const focus = SLOT_FOCUS_CAMERAS[sk];
      if (!focus) return false;
      spec = { id: camId, pos: focus.pos, target: focus.target, fov: focus.fov, duration: 0.55 };
    } else {
      spec = STUDY_CAMERAS[camId];
      if (!spec) return false;
    }

    if (!this._savedWalkPose && !this._cameraOwned) {
      this._savedWalkPose = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
    }

    const fromPos = spec.fromPos
      ? [h.x + spec.fromPos[0], h.y + spec.fromPos[1], h.z + spec.fromPos[2]]
      : [p.camera.position.x, p.camera.position.y, p.camera.position.z];

    let fromTarget;
    if (spec.fromTarget) {
      fromTarget = [h.x + spec.fromTarget[0], h.y + spec.fromTarget[1], h.z + spec.fromTarget[2]];
    } else {
      const dist = 2.0;
      fromTarget = [
        p.camera.position.x + Math.sin(p.yaw) * Math.cos(p.pitch) * dist,
        p.camera.position.y + Math.sin(p.pitch) * dist,
        p.camera.position.z - Math.cos(p.yaw) * Math.cos(p.pitch) * dist
      ];
    }

    const toPos = [h.x + spec.pos[0], h.y + spec.pos[1], h.z + spec.pos[2]];
    const toTarget = [h.x + spec.target[0], h.y + spec.target[1], h.z + spec.target[2]];
    const immediate = !!opts.immediate || !!p.soft;
    const guard = this.modeHub ? this.modeHub.createGuard({ camId }) : null;

    this.activeCamId = camId;
    this._cameraOwned = true;
    this._camAnim = {
      id: camId,
      fromPos,
      fromTarget,
      toPos,
      toTarget,
      fromFov: p.camera.fov || 67,
      toFov: spec.fov || 64,
      elapsed: immediate ? 1 : 0,
      duration: immediate ? 0.001 : (opts.duration || spec.duration || 0.9),
      releaseToWalk: !!spec.releaseToWalk,
      guard,
      done: false
    };

    if (immediate) {
      this._applyCamPose(toPos, toTarget, spec.fov || 64);
      this._finishCamAnim();
    }
    this._syncStripUI();
    this.onCameraChange?.(camId);
    p.markDirty?.();
    return true;
  }

  stopCamera() {
    this._camAnim = null;
    this._cameraOwned = false;
    this.activeCamId = null;
    this._savedWalkPose = null;
    this._syncStripUI();
  }

  _applyCamPose(posArr, targetArr, fov) {
    const p = this.park;
    if (!p || !p.camera) return;
    _camPos.set(posArr[0], posArr[1], posArr[2]);
    _camTarget.set(targetArr[0], targetArr[1], targetArr[2]);
    const dx = _camTarget.x - _camPos.x;
    const dy = _camTarget.y - _camPos.y;
    const dz = _camTarget.z - _camPos.z;
    const horiz = Math.max(1e-4, Math.hypot(dx, dz));
    const yaw = Math.atan2(dx, -dz);
    const pitch = clamp(Math.atan2(dy, horiz), -1.15, 1.15);

    p.x = _camPos.x;
    p.y = _camPos.y;
    p.z = _camPos.z;
    p.yaw = yaw;
    p.pitch = pitch;
    p.yawVel = 0;
    p.pitchVel = 0;
    this._heldYaw = yaw;
    this._heldPitch = pitch;
    p.camera.position.copy(_camPos);
    p.camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    if (Math.abs(p.camera.fov - fov) > 0.05) {
      p.camera.fov = fov;
      p.camera.updateProjectionMatrix();
    }
    p.camera.updateMatrixWorld();
  }

  _finishCamAnim() {
    const anim = this._camAnim;
    if (!anim) return;
    anim.done = true;
    if (anim.releaseToWalk) {
      this._camAnim = null;
      this._cameraOwned = false;
      this.activeCamId = null;
      this._savedWalkPose = null;
      if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.STUDY) {
        this.modeHub.exitLiveMode('cam3-return');
      }
      this._syncStripUI();
    }
  }

  // Called once per frame from park / walk main loop (zero heap allocations)
  update(t, dt) {
    if (this._disposed || !this.cabin || !this.root) return;
    const p = this.park;
    const inHut = p && p.room === 'hut';

    if (this._rainPane) {
      const pane=this._rainPane, uniforms=pane.material.uniforms;
      const wet=p.weatherChoice===3 ? 1 : Math.max(pane.userData.baseAmount, (p.atmo?.afterRain?.value||0)*.34);
      uniforms.uAmount.value=mix(uniforms.uAmount.value,wet,p.soft||dt<=0?1:1-Math.exp(-dt*3));
      pane.visible=!!inHut&&uniforms.uAmount.value>.006;
      uniforms.uSoft.value = p.soft ? 1 : 0;
      if (!p.soft) uniforms.uTime.value = t;
    }

    if (this._lampFx && this._lampFx.lampGlowSprite && inHut) {
      const baseOp = this.cabin.night ? .32 : p.weatherChoice===3 ? .285 : .18;
      this._lampFx.lampGlowSprite.material.opacity = baseOp * (p.soft ? 1 : .984 + .016*Math.sin(t*1.1));
    }

    if (this.selectionRing && this.selectionRing.visible && !p.soft) {
      this.selectionRing.material.opacity = 0.56 + 0.20 * Math.sin(t * 3.8);
    }

    if (this._camAnim) {
      const a = this._camAnim;
      if (a.guard && this.modeHub && this.modeHub.isStaleCallback(a.guard, { matchMode: false })) {
        this._camAnim = null;
        this._cameraOwned = false;
        this.activeCamId = null;
        this._syncStripUI();
        return;
      }
      if (!inHut) {
        this.stopCamera();
        return;
      }
      if (!a.done) {
        a.elapsed = Math.min(a.duration, a.elapsed + Math.max(0, dt));
        const u = a.duration > 0 ? clamp(a.elapsed / a.duration, 0, 1) : 1;
        // Smooth cubic ease-out
        const k = p.soft ? 1 : (1 - Math.pow(1 - u, 3));
        const px = mix(a.fromPos[0], a.toPos[0], k);
        const py = mix(a.fromPos[1], a.toPos[1], k);
        const pz = mix(a.fromPos[2], a.toPos[2], k);
        const tx = mix(a.fromTarget[0], a.toTarget[0], k);
        const ty = mix(a.fromTarget[1], a.toTarget[1], k);
        const tz = mix(a.fromTarget[2], a.toTarget[2], k);
        const fov = mix(a.fromFov, a.toFov, k);
        this._applyCamPose([px, py, pz], [tx, ty, tz], fov);
        if (u >= 1) this._finishCamAnim();
      } else if (this._cameraOwned && !a.releaseToWalk) {
        const lockedByPanel = this.decorateOpen || this.modeHub?.liveMode === LIVE_MODES.STUDY;
        if (!lockedByPanel) {
          const userInteracted = (p.keys && p.keys.size > 0) || !!p.seated
            || Math.abs(p.yawVel || 0) > 1e-4 || Math.abs(p.pitchVel || 0) > 1e-4
            || Math.abs(p.yaw - this._heldYaw) > 0.015 || Math.abs(p.pitch - this._heldPitch) > 0.015;
          if (userInteracted) {
            this.stopCamera();
            return;
          }
        }
        this._applyCamPose(a.toPos, a.toTarget, a.toFov);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Decorate Mode Workflow (Preview, Undo/Redo, Apply, Cancel, Reset)
  // -------------------------------------------------------------------------
  enterDecorate(slotKey = 'deskLeft') {
    if (this._disposed || !this.park) return false;
    if (this._pendingReq) return false;
    this._resetPresetTarget();
    if (this.modeHub) {
      this.modeHub.selectDrawer?.('home-decorate');
      const res = this.modeHub.enterLiveMode(LIVE_MODES.DECORATE, { allowSample: true, reason: 'open-decorate' });
      if (!res.ok) {
        this.onNotice?.('当前模式暂时无法打开木屋布置');
        return false;
      }
    }
    if (this.park.room !== 'hut') {
      this.park.enter('hut', true);
    }

    this.decorateOpen = true;
    this.selectedSlot = HOME_SLOTS[slotKey] ? slotKey : 'deskLeft';
    this.draft = cloneLayout(this.committed);
    this.slotRotDeg = { ...this.committedRotDeg };
    this.undoStack = [];
    this.redoStack = [];
    this.confirmResetOpen = false;
    this.saveState = 'idle';
    this.saveMessage = '';

    this._rebuildAllVisuals();
    this.playCamera('slot:' + this.selectedSlot);
    this._ensureDrawer();
    if (this._drawer) this._drawer.hidden = false;
    this._syncBodyPanelClass();
    this._renderDrawer();
    this._syncStripUI();
    this.onDecorateChange?.(true);
    return true;
  }

  selectSlot(slotKey) {
    if (!HOME_SLOTS[slotKey]) return;
    this.selectedSlot = slotKey;
    this._syncSelectionRing();
    if (this.decorateOpen) {
      this.playCamera('slot:' + slotKey);
      this._renderDrawer();
    }
  }

  _pushUndo() {
    this.undoStack.push({
      layout: cloneLayout(this.draft),
      rot: { ...this.slotRotDeg }
    });
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  _isDraftDirty() {
    if (this.presetTarget || this.slotRotDeg.deskLeft !== this.committedRotDeg.deskLeft ||
       this.slotRotDeg.deskRight !== this.committedRotDeg.deskRight) return true;
    if (this.draft.themeKey !== this.committed.themeKey) return true;
    for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
      const sk = HOME_SLOT_KEYS[i];
      if (this.draft.visualSlots[sk] !== this.committed.visualSlots[sk]) return true;
    }
    return false;
  }

  getKeepsake(){return this.sampleMode?'':this.committed.displaySpecies;}

  _notifyKeepsake(ok,message){
    if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('forestime-keepsake',{
      detail:{ok,key:this.getKeepsake(),message}
    }));
  }

  setKeepsake(key){
    if(this._disposed||this._pendingReq||this.sampleMode||this.readOnly||this.decorateOpen||
       !this.sendRaw||(key!==''&&!displaySpecies.has(key)))return false;
    const seq=this._nextSeq();
    this._pendingReq={op:'keepsake',seq,session:this.session};
    this._saveTimer=setTimeout(()=>{
      if(this._pendingReq?.seq===seq)this._rollbackOnFailure('暂未收到陈列确认，请重试。');
    },8000);
    this.sendRaw(`home|${this.session}|${this.committed.revision}|${seq}|keepsake|${key||'none'}`);
    return true;
  }

  _resetPresetTarget() {
    this.storingPreset = false;
    this.presetTarget = 0;
  }

  choosePreset(index) {
    if (!this.decorateOpen || this._pendingReq || ![1,2,3].includes(index)) return false;
    const set = this.committed.presets['p'+index];
    this.confirmResetOpen = false;
    if (this.storingPreset || !set) {
      if (this.sampleMode || this.readOnly) return false;
      this.storingPreset = false;
      this.presetTarget = index;
      this.saveMessage = set ? '保存后将替换预设 '+index+'，其他预设不变。' : '点下方保存，将当前布置存入预设 '+index+'。';
    } else {
      this._pushUndo();
      this._resetPresetTarget();
      this.draft = cloneLayout(this.committed);
      this.draft.themeKey = set.themeKey;
      // 老应用不能识别的原始物件不参与预设替换。
      for(const key of HOME_SLOT_KEYS){
        if (this.committed.unknownSlots.includes(key) || set.unknownSlots.includes(key)) continue;
        this.draft.slots[key] = this.draft.visualSlots[key] = set.visualSlots[key];
      }
      this.slotRotDeg = rotations(set);
      this.saveMessage = this._isDraftDirty() ? '预设 '+index+' · 预览中，应用保存后生效' : '已与预设 '+index+' 一致';
      this._rebuildAllVisuals();
    }
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this._renderDrawer();
    return true;
  }

  previewTheme(themeKey) {
    if (!this.decorateOpen || this._pendingReq || !HOME_THEMES[themeKey]) return false;
    if (this.draft.themeKey === themeKey) return true;
    this._pushUndo();
    this.draft.themeKey = themeKey;
    const rec = HOME_RECOMMENDED[themeKey];
    for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
      const sk = HOME_SLOT_KEYS[i];
      if (this.draft.unknownSlots.includes(sk)) continue;
      this.draft.slots[sk] = rec[sk];
      this.draft.visualSlots[sk] = rec[sk];
    }
    this.confirmResetOpen = false;
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this.saveMessage = '';
    this._rebuildAllVisuals();
    this._renderDrawer();
    return true;
  }

  previewSlot(slotKey, itemKey) {
    if (!this.decorateOpen || this._pendingReq) return false;
    const def = HOME_SLOTS[slotKey];
    if (!def || !def.items.includes(itemKey)) return false;
    if (this.draft.visualSlots[slotKey] === itemKey) return true;
    this._pushUndo();
    this.draft.slots[slotKey] = itemKey;
    this.draft.visualSlots[slotKey] = itemKey;
    this.draft.unknownSlots = this.draft.unknownSlots.filter(k => k !== slotKey);
    this.confirmResetOpen = false;
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this.saveMessage = '';
    this._rebuildSlotVisual(slotKey);
    this._renderDrawer();
    return true;
  }

  nudgeSlotRotation(slotKey, deltaDeg) {
    const def = HOME_SLOTS[slotKey];
    if (!this.decorateOpen || this._pendingReq || !def || !def.rotatable || ![-15,15].includes(deltaDeg)) return false;
    const cur = this.slotRotDeg[slotKey] || 0;
    const next = clamp(cur + deltaDeg, def.minRotDeg, def.maxRotDeg);
    if (next === cur) return false;
    this._pushUndo();
    this.slotRotDeg[slotKey] = next;
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this.saveMessage = '';
    this._rebuildSlotVisual(slotKey);
    this._renderDrawer();
    return true;
  }

  undo() {
    if (!this.decorateOpen || this._pendingReq || !this.undoStack.length) return false;
    this.confirmResetOpen = false;
    this.redoStack.push({ layout: cloneLayout(this.draft), rot: { ...this.slotRotDeg } });
    const prev = this.undoStack.pop();
    this.draft = prev.layout;
    this.slotRotDeg = prev.rot;
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this.saveMessage = '';
    this._rebuildAllVisuals();
    this._renderDrawer();
    return true;
  }

  redo() {
    if (!this.decorateOpen || this._pendingReq || !this.redoStack.length) return false;
    this.confirmResetOpen = false;
    this.undoStack.push({ layout: cloneLayout(this.draft), rot: { ...this.slotRotDeg } });
    const next = this.redoStack.pop();
    this.draft = next.layout;
    this.slotRotDeg = next.rot;
    this.saveState = this._isDraftDirty() ? 'dirty' : 'idle';
    this.saveMessage = '';
    this._rebuildAllVisuals();
    this._renderDrawer();
    return true;
  }

  _nextSeq() {
    if (this.modeHub) return this.modeHub.nextRequestSeq();
    this._localSeq += 1;
    return this._localSeq;
  }

  apply() {
    if (!this.decorateOpen) return false;
    if (this.saveState === 'saving') return false;
    if (this.sampleMode) {
      this.saveState = 'error';
      this.saveMessage = '示例模式仅作预览，不写入个人存档';
      this._renderDrawer();
      return false;
    }
    if (this.readOnly) {
      this.saveState = 'error';
      this.saveMessage = this.readOnlyReason || '当前存档版本较新，只读保护已拒绝写入';
      this._renderDrawer();
      return false;
    }

    const seq = this._nextSeq();
    // Pass committed.slots as baseSlots so untouched unknown future item keys stay preserved on disk!
    const cmd = buildHomeApplyCommand(
      this.session,
      this.committed.revision,
      seq,
      this.draft.themeKey,
      this.draft.slots,
      this.committed.slots,
      this.slotRotDeg,
      this.presetTarget
    );
    if (!cmd) {
      this.saveState = 'error';
      this.saveMessage = '命令无效，未保存';
      this._renderDrawer();
      return false;
    }

    if (!this.sendRaw) {
      // Offline browser/web-share fallback: commit locally
      this.draft.deskLeftDeg=this.slotRotDeg.deskLeft;
      this.draft.deskRightDeg=this.slotRotDeg.deskRight;
      if (this.presetTarget) this.draft.presets['p'+this.presetTarget]=normalizeHomeLayout(this.draft,false);
      this._resetPresetTarget();
      this.committed = cloneLayout(this.draft);
      this.committed.revision += 1;
      this.committedRotDeg = { ...this.slotRotDeg };
      this.saveState = 'saved';
      this.saveMessage = '已在当前浏览器预览中应用';
      this.onLayoutChange?.(cloneLayout(this.committed));
      this._renderDrawer();
      return true;
    }

    this._pendingReq = {
      op: 'apply',
      preset: this.presetTarget,
      seq,
      session: this.session,
      prevCommitted: cloneLayout(this.committed),
      attemptedDraft: cloneLayout(this.draft),
      attemptedRot: { ...this.slotRotDeg }
    };
    this.saveState = 'saving';
    this.saveMessage = '保存中（未保存，等待宿主确认）…';
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      if (this._pendingReq && this._pendingReq.seq === seq) {
        this._rollbackOnFailure('保存超时，已恢复已确认布置');
      }
    }, 8000);

    this.sendRaw(cmd);
    this._renderDrawer();
    return true;
  }

  requestReset() {
    if (!this.decorateOpen || this._pendingReq) return;
    this._resetPresetTarget();
    this.confirmResetOpen = true;
    this._renderDrawer();
    const box = this._drawer?.querySelector('.homeConfirmBox');
    box?.scrollIntoView({ block: 'nearest' });
    box?.querySelector('.minor')?.focus({ preventScroll: true });
  }

  confirmReset() {
    if (!this.decorateOpen || this._pendingReq || !this.confirmResetOpen) return false;
    this.confirmResetOpen = false;
    const themeKey = this.draft.themeKey;
    const rec = HOME_RECOMMENDED[themeKey] || HOME_RECOMMENDED['morning-oak'];

    if (this.sampleMode || !this.sendRaw) {
      this._pushUndo();
      for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
        const sk = HOME_SLOT_KEYS[i];
        this.draft.slots[sk] = rec[sk];
        this.draft.visualSlots[sk] = rec[sk];
      }
      this.draft.unknownSlots = [];
      this.slotRotDeg = { deskLeft: 0, deskRight: 0 };
      if (!this.sampleMode && !this.sendRaw) {
        this.committed = cloneLayout(this.draft);
        this.committedRotDeg = { ...this.slotRotDeg };
        this.saveState = 'saved';
        this.saveMessage = '已恢复推荐组合';
      } else {
        this.saveState = 'dirty';
        this.saveMessage = '示例模式已预览推荐组合';
      }
      this._rebuildAllVisuals();
      this._renderDrawer();
      return true;
    }

    if (this.readOnly) {
      this.saveState = 'error';
      this.saveMessage = this.readOnlyReason || '只读保护已启用，无法重置存档';
      this._renderDrawer();
      return false;
    }

    const seq = this._nextSeq();
    const cmd = buildHomeResetCommand(this.session, this.committed.revision, seq, themeKey);
    if (!cmd) return false;

    this._pendingReq = {
      op: 'reset',
      seq,
      session: this.session,
      prevCommitted: cloneLayout(this.committed),
      attemptedRot: { deskLeft: 0, deskRight: 0 }
    };
    this.saveState = 'saving';
    this.saveMessage = '正在恢复推荐组合并保存…';
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      if (this._pendingReq && this._pendingReq.seq === seq) {
        this._rollbackOnFailure('恢复推荐超时，已还原旧布置');
      }
    }, 8000);
    this.sendRaw(cmd);
    this._renderDrawer();
    return true;
  }

  cancel(opts = {}) {
    if (!this.decorateOpen) return false;
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.DECORATE) {
      this.modeHub.exitLiveMode(opts.reason || 'cancel-decorate', { immediate: !!opts.immediate });
    } else {
      this._closeDecorateInternal({ restoreCommitted: true, immediate: !!opts.immediate, reason: opts.reason || 'cancel' });
    }
    return true;
  }

  _closeDecorateInternal({ restoreCommitted = true, immediate = false } = {}) {
    this._resetPresetTarget();
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;
    this.decorateOpen = false;
    this.confirmResetOpen = false;
    this.undoStack = [];
    this.redoStack = [];
    this.saveState = 'idle';
    this.saveMessage = '';

    if (restoreCommitted) {
      this.draft = cloneLayout(this.committed);
      this.slotRotDeg = { ...this.committedRotDeg };
      this._rebuildAllVisuals();
    } else {
      this._syncSelectionRing();
    }

    if (this._drawer) {
      this._drawer.hidden = true;
      this._drawer.replaceChildren();
    }
    this._syncBodyPanelClass();
    if (immediate) {
      this.stopCamera();
    } else if (this.park && this.park.room === 'hut') {
      this.playCamera('desk-vista', { immediate: !!this.park.soft });
    }
    this._syncStripUI();
    this.onDecorateChange?.(false);
  }

  _syncBodyPanelClass() {
    if (typeof document === 'undefined' || !document.body) return;
    const studyEl = document.getElementById('studyDeskCard');
    const anyOpen = this.decorateOpen || !!(studyEl && !studyEl.hidden);
    document.body.classList.toggle('home-panel-open', anyOpen);
  }

  _rollbackOnFailure(message, canonicalLayout = null) {
    if (this._pendingReq?.op === 'keepsake') this._notifyKeepsake(false,message);
    this._resetPresetTarget();
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;
    if (canonicalLayout) {
      this.committed = normalizeHomeLayout(canonicalLayout);
      this.committedRotDeg = rotations(this.committed);
    }
    this.draft = cloneLayout(this.committed);
    this.slotRotDeg = { ...this.committedRotDeg };
    this.saveState = 'error';
    this.saveMessage = message || '未保存：写入失败，已恢复已保存布置';
    this._rebuildAllVisuals();
    this._renderDrawer();
    this.onNotice?.(this.saveMessage);
  }

  // -------------------------------------------------------------------------
  // Host -> WebView State & Ack Handlers (strict contract #267)
  // -------------------------------------------------------------------------
  handleState(msg) { return this.receiveState(msg); }
  handleAck(ack) { return this.receiveAck(ack); }

  receiveState(msg) {
    if (!msg || typeof msg !== 'object') return false;
    const changedSession = Number.isSafeInteger(msg.session) && msg.session >= 0 && msg.session !== this.session;
    const keepDraft = this.decorateOpen && !changedSession && this.sampleMode === !!msg.sampleMode && this._isDraftDirty();
    if (changedSession || this.sampleMode !== !!msg.sampleMode) {
      clearTimeout(this._saveTimer);
      this._pendingReq = null;
      this.undoStack = [];
      this.redoStack = [];
      this.confirmResetOpen = false;
      this.saveState = 'idle';
      this.saveMessage = '';
      this.slotRotDeg = { deskLeft: 0, deskRight: 0 };
      this.committedRotDeg = { ...this.slotRotDeg };
    }
    if (Number.isSafeInteger(msg.session) && msg.session >= 0) {
      this.session = msg.session;
    }
    this.sampleMode = !!msg.sampleMode;
    this.readOnly = !!msg.readOnly;
    this.readOnlyReason = typeof msg.readOnlyReason === 'string' ? msg.readOnlyReason : '';

    if (msg.layout) {
      this.committed = normalizeHomeLayout(msg.layout);
      this.committedRotDeg = rotations(this.committed);
      if (Number.isSafeInteger(msg.rev) && msg.rev >= 0) {
        this.committed.revision = msg.rev;
      }
      this.modeHub?.syncRevision(this.committed.revision);
      if (!keepDraft) {
        this._resetPresetTarget();
        this.slotRotDeg = { ...this.committedRotDeg };
        this.draft = cloneLayout(this.committed);
      }
      this._rebuildAllVisuals();
      this.onLayoutChange?.(cloneLayout(this.committed));
    }
    if (this.decorateOpen) this._renderDrawer();
    this._syncStripUI();
    return true;
  }

  receiveAck(ack) {
    if (!ack || typeof ack !== 'object' || ack.kind !== 'home-ack') return false;
    if (Number.isSafeInteger(ack.session) && this.session > 0 && ack.session !== this.session) {
      return false; // Ignore stale session ack
    }
    const pending = this._pendingReq;
    if (!pending) {
      // 关闭面板后可能收到迟来的写入确认。重新读取权威状态，避免覆盖新一轮预览。
      if (ack.ok && ack.rev > this.committed.revision) this.requestHostSync();
      return false;
    }
    if (ack.seq !== pending.seq) {
      return false; // Ignore late/out-of-order ack
    }
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;

    if (typeof ack.readOnly === 'boolean') this.readOnly = ack.readOnly;

    if (ack.ok) {
      if (ack.layout) {
        this.committed = normalizeHomeLayout(ack.layout);
      } else if (pending?.attemptedDraft) {
        this.committed = cloneLayout(pending.attemptedDraft);
      }
      if (Number.isSafeInteger(ack.rev) && ack.rev >= 0) {
        this.committed.revision = ack.rev;
      }
      this.modeHub?.syncRevision(this.committed.revision);
      this.draft = cloneLayout(this.committed);
      this.committedRotDeg = ack.layout && ('deskLeftDeg' in ack.layout || 'deskRightDeg' in ack.layout)
        ? rotations(this.committed) : {...(pending.attemptedRot || this.committedRotDeg)};
      this._resetPresetTarget();
      this.slotRotDeg = { ...this.committedRotDeg };
      this.undoStack = [];
      this.redoStack = [];
      this.saveState = 'saved';
      this.saveMessage = ack.duplicate ? '已保存（重复请求已跳过）' : '已保存书房布置';
      if(pending.preset)this.saveMessage='已应用并保存预设 '+pending.preset;
      if(pending.op==='keepsake'){
        this.saveMessage=this.getKeepsake()?'已陈列在木屋纪念架上':'已收起纪念物';
        this._syncStripUI();
        this._notifyKeepsake(true,this.saveMessage);
      }
      this._rebuildAllVisuals();
      this.onLayoutChange?.(cloneLayout(this.committed));
      if (!ack.duplicate) this.onNotice?.(this.saveMessage);
      if (this.decorateOpen) this._renderDrawer();
      return true;
    }

    const reason = ack.message || (ack.code === 'write-failed'
      ? '写入失败，已恢复已保存布置'
      : ack.code === 'readonly-schema'
        ? '只读保护已拒绝写入'
        : ack.code === 'stale-rev'
          ? '布置版本已变化，已同步最新状态'
          : '未保存，已恢复原布置');
    this._rollbackOnFailure('未保存：' + reason, ack.layout || null);
    if(pending.op==='keepsake')this._notifyKeepsake(false,reason);
    return false;
  }

  requestHostSync() {
    if (!this.sendRaw) return false;
    const seq = this._nextSeq();
    const cmd = buildHomeSyncCommand(this.session, this.committed.revision, seq);
    if (cmd) {
      this.sendRaw(cmd);
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Compact CSP-Safe UI (Footer Study Strip + Right-Side Decorate Drawer)
  // -------------------------------------------------------------------------
  _mountStrip() {
    if (this._strip || typeof document === 'undefined') return;
    const footer = document.querySelector('#hud footer');
    if (!footer) return;
    const strip = document.getElementById('homeStudyStrip') || makeEl('div', 'glass homeStudyStrip', null, null);
    strip.id = 'homeStudyStrip';
    strip.setAttribute('role', 'toolbar');
    strip.setAttribute('aria-label', '木屋书房视角与布置');
    strip.replaceChildren();

    const roomControls = document.getElementById('roomControls');
    if (roomControls && roomControls.parentNode === footer) {
      footer.insertBefore(strip, roomControls);
    } else {
      footer.append(strip);
    }

    const cams = [
      ['entry-glide', '镜头一'],
      ['desk-vista', '案头望林'],
      ['slot:keepsake', '纪念架'],
      ['return-path', '原路返回']
    ];
    for (let i = 0; i < cams.length; i++) {
      const [id, label] = cams[i];
      const btn = makeEl('button', 'homeCamBtn', label, strip);
      btn.type = 'button';
      btn.dataset.homeCam = id;
      btn.setAttribute('aria-pressed', 'false');
      btn.onclick = () => {
        if (this.decorateOpen) this.cancel({ immediate: true });
        this.playCamera(id);
      };
    }

    makeEl('span', 'homeStudyDivider', null, strip);

    const bookBtn = makeEl('button', 'ybEntry', '本周成林', strip);
    bookBtn.type = 'button';
    bookBtn.dataset.homeAction = 'yearbook';
    bookBtn.onclick = () => {
      if(this.decorateOpen)this.cancel({immediate:true});
      this.onStudyOpen?.('yearbook');
    };

    const studyBtn = makeEl('button', '', '书桌沙盘', strip);
    studyBtn.type = 'button';
    studyBtn.dataset.homeAction = 'study';
    studyBtn.onclick = () => {
      if (this.decorateOpen) this.cancel({ immediate: true });
      this.onStudyOpen?.('sandtable');
    };

    const decoBtn = makeEl('button', '', '布置书房', strip);
    decoBtn.type = 'button';
    decoBtn.dataset.homeAction = 'decorate';
    decoBtn.setAttribute('aria-pressed', 'false');
    decoBtn.onclick = () => {
      if (this.decorateOpen) this.cancel();
      else this.enterDecorate(this.selectedSlot);
    };

    this._strip = strip;
    this._syncStripUI();
  }

  _syncStripUI() {
    if (!this._strip) return;
    const inHut = this.park?.room === 'hut';
    this._strip.hidden = !inHut;
    const camBtns = this._strip.querySelectorAll('[data-home-cam]');
    for (let i = 0; i < camBtns.length; i++) {
      const b = camBtns[i];
      if (b.dataset.homeCam==='slot:keepsake')b.hidden=!this.getKeepsake();
      b.setAttribute('aria-pressed', String(this.activeCamId === b.dataset.homeCam));
    }
    const decoBtn = this._strip.querySelector('[data-home-action="decorate"]');
    if (decoBtn) decoBtn.setAttribute('aria-pressed', String(this.decorateOpen));
  }

  _ensureDrawer() {
    if (this._drawer || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    const el = makeEl('aside', 'homeDrawer', null, hud);
    el.id = 'homeDecorateDrawer';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '木屋书房布置');
    this._drawer = el;
  }

  _renderDrawer() {
    if (!this._drawer || !this.decorateOpen) return;
    const restore = rememberDrawer(this._drawer, 'decorate');
    this._drawer.replaceChildren();

    const head = makeEl('div', 'homeDrawerHead', null, this._drawer);
    const titleWrap = makeEl('div', '', null, head);
    makeEl('h2', '', '木屋书房布置', titleWrap);
    makeEl('span', 'homeDrawerSub', '先看看效果，满意后再保存', titleWrap);
    const closeBtn = makeEl('button', 'homeDrawerClose', '✕', head);
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '取消并关闭布置');
    closeBtn.onclick = () => this.cancel();

    const body = makeEl('div', 'homeDrawerBody', null, this._drawer);

    // Status pill row
    const statusRow = makeEl('div', 'homeStatusRow', null, body);
    const dirty = this._isDraftDirty();
    let badgeCls = 'homeBadge';
    let badgeText = '与已保存一致';
    if (this.saveState === 'saving') {
      badgeCls += ' saving';
      badgeText = '保存中 · 未保存';
    } else if (this.saveState === 'error') {
      badgeCls += ' error';
      badgeText = '未保存';
    } else if (dirty) {
      badgeCls += ' dirty';
      badgeText = '预览中 · 未保存';
    } else if (this.saveState === 'saved') {
      badgeText = '已保存';
    }
    makeEl('span', badgeCls, badgeText, statusRow);
    if (this.readOnly) {
      makeEl('span', 'homeBadge readonly', '只读保护', statusRow);
    } else if (this.sampleMode) {
      makeEl('span', 'homeBadge dirty', '示例预览', statusRow);
    }

    if (this.saveMessage) {
      makeEl('div', this.saveState === 'error' ? 'homeBanner error' : 'homeBanner muted', this.saveMessage, body);
    }
    if (this.readOnly && this.readOnlyReason) {
      makeEl('div', 'homeBanner', this.readOnlyReason, body);
    }
    if (this.committed.unknownSlots && this.committed.unknownSlots.length > 0) {
      makeEl('div', 'homeBanner muted', '检测到旧/未知摆件键，已安全保留原值并以默认替代显示。', body);
    }

    // 选择预设只预览，明确应用后才一次性提交主题、位置与朝向。
    if (!this.sampleMode) {
      const row=makeEl('div','homePresetRow',null,body);
      const change=makeEl('button','homeStorePreset',
        this.presetTarget?'取消存入':this.storingPreset?'取消选择':'存为预设',row);
      change.type='button';
      change.disabled=this.readOnly;
      change.setAttribute('aria-pressed',String(this.storingPreset||!!this.presetTarget));
      change.onclick=()=>{
        if(this.presetTarget || this.storingPreset)this._resetPresetTarget();
        else this.storingPreset=true;
        this.saveMessage='';
        this.confirmResetOpen=false;
        this._renderDrawer();
      };
      for(let i=1;i<=3;i++){
        const set=this.committed.presets['p'+i];
        const b=makeEl('button','homePresetBtn',null,row);
        b.type='button';b.dataset.homePreset=String(i);
        makeEl('b','',this.storingPreset?'存到 '+i:'预设 '+i,b);
        makeEl('small','',set?HOME_THEMES[set.themeKey].label:'空位',b);
        b.setAttribute('aria-pressed',String(this.presetTarget===i));
        b.disabled=this.readOnly&&!set;
        b.title=set?'点此预览。如需覆盖，先点「存为预设」':'将当前布置存到这里';
        b.onclick=()=>this.choosePreset(i);
      }
      if(this.storingPreset)makeEl('small','homePresetTip','选一个位置，点下方保存后生效。',body);
    }
    // 3 Themes
    makeEl('div', 'homeSectionTitle', '书房风格', body);
    const themeGrid = makeEl('div', 'homeThemeGrid', null, body);
    for (let i = 0; i < HOME_THEME_KEYS.length; i++) {
      const th = HOME_THEMES[HOME_THEME_KEYS[i]];
      const btn = makeEl('button', 'homeThemeBtn', null, themeGrid);
      btn.type = 'button';
      btn.dataset.homeTheme = th.key;
      btn.setAttribute('aria-pressed', String(this.draft.themeKey === th.key));
      makeEl('b', '', th.label, btn);
      makeEl('small', '', th.shortDesc, btn);
      btn.onclick = () => this.previewTheme(th.key);
    }

    // 6 Slots
    makeEl('div', 'homeSectionTitle', '选择位置', body);
    const slotGrid = makeEl('div', 'homeSlotGrid', null, body);
    for (let i = 0; i < HOME_SLOT_KEYS.length; i++) {
      const sk = HOME_SLOT_KEYS[i];
      const def = HOME_SLOTS[sk];
      const curItem = HOME_ITEMS[this.draft.visualSlots[sk]];
      const btn = makeEl('button', 'homeSlotBtn', null, slotGrid);
      btn.type = 'button';
      btn.dataset.homeSlot = sk;
      btn.setAttribute('aria-pressed', String(this.selectedSlot === sk));
      makeEl('span', '', def.label, btn);
      makeEl('small', '', curItem ? curItem.label : '', btn);
      btn.onclick = () => this.selectSlot(sk);
    }

    // 2 Variants for selected slot
    const curSlotDef = HOME_SLOTS[this.selectedSlot];
    makeEl('div', 'homeSectionTitle', `${curSlotDef.label} · 试换摆件`, body);
    const varList = makeEl('div', 'homeVariantList', null, body);
    for (let i = 0; i < curSlotDef.items.length; i++) {
      const item = HOME_ITEMS[curSlotDef.items[i]];
      const btn = makeEl('button', 'homeVariantBtn', null, varList);
      btn.type = 'button';
      btn.dataset.homeItem = item.key;
      btn.setAttribute('aria-pressed', String(this.draft.visualSlots[this.selectedSlot] === item.key));
      makeEl('b', '', item.label, btn);
      makeEl('small', '', item.desc, btn);
      btn.onclick = () => this.previewSlot(this.selectedSlot, item.key);
    }

    // Safe tabletop rotation control (bounded [-30°, +30°])
    if (curSlotDef.rotatable) {
      const rotRow = makeEl('div', 'homeRotRow', null, body);
      const deg = this.slotRotDeg[this.selectedSlot] || 0;
      makeEl('span', '', `朝向 ${deg > 0 ? '+' + deg : deg}°`, rotRow);
      const grp = makeEl('div', 'studyBucketActions', null, rotRow);
      const leftBtn = makeEl('button', '', '⟲ -15°', grp);
      leftBtn.type = 'button';
      leftBtn.disabled = deg <= curSlotDef.minRotDeg;
      leftBtn.onclick = () => this.nudgeSlotRotation(this.selectedSlot, -15);
      const rightBtn = makeEl('button', '', '+15° ⟳', grp);
      rightBtn.type = 'button';
      rightBtn.disabled = deg >= curSlotDef.maxRotDeg;
      rightBtn.onclick = () => this.nudgeSlotRotation(this.selectedSlot, 15);
    }

    // Inline reset confirmation (zero window.confirm)
    if (this.confirmResetOpen) {
      const box = makeEl('div', 'homeConfirmBox', null, body);
      const themeName = HOME_THEMES[this.draft.themeKey]?.label || '当前主题';
      makeEl('b', '', `恢复「${themeName}」的推荐组合${this.sampleMode ? '' : '并立即保存'}？`, box);
      const acts = makeEl('div', 'homeConfirmActions', null, box);
      const okBtn = makeEl('button', 'action', '确认恢复', acts);
      okBtn.type = 'button';
      okBtn.onclick = () => this.confirmReset();
      const noBtn = makeEl('button', 'minor', '先不恢复', acts);
      noBtn.type = 'button';
      noBtn.onclick = () => {
        this.confirmResetOpen = false;
        this._renderDrawer();
      };
    }

    // Footer actions: Undo / Redo / Reset + Cancel / Apply
    const foot = makeEl('div', 'homeDrawerFoot', null, this._drawer);
    const row1 = makeEl('div', 'homeFootRow', null, foot);
    const undoBtn = makeEl('button', 'minor', '撤销', row1);
    undoBtn.type = 'button';
    undoBtn.disabled = this.undoStack.length === 0 || this.saveState === 'saving';
    undoBtn.onclick = () => this.undo();

    const redoBtn = makeEl('button', 'minor', '重做', row1);
    redoBtn.type = 'button';
    redoBtn.disabled = this.redoStack.length === 0 || this.saveState === 'saving';
    redoBtn.onclick = () => this.redo();

    const resetBtn = makeEl('button', 'minor', '恢复推荐', row1);
    resetBtn.type = 'button';
    resetBtn.disabled = this.saveState === 'saving' || this.readOnly;
    resetBtn.onclick = () => this.requestReset();

    const row2 = makeEl('div', 'homeFootRow', null, foot);
    const cancelBtn = makeEl('button', 'minor', '取消', row2);
    cancelBtn.type = 'button';
    cancelBtn.onclick = () => this.cancel();

    const applyBtn = makeEl('button', 'action', this.saveState === 'saving' ? '保存中…' :
      this.presetTarget ? (this.committed.presets['p'+this.presetTarget]?'应用并覆盖 ':'应用并存为 ')+'预设 '+this.presetTarget : '应用保存', row2);
    applyBtn.type = 'button';
    applyBtn.disabled = this.saveState === 'saving' || this.storingPreset || this.readOnly || this.sampleMode || !dirty;
    applyBtn.onclick = () => this.apply();
    if (this._pendingReq) {
      for (const btn of body.querySelectorAll('button')) btn.disabled = true;
    }
    restore(body);
  }

  onRoomChange(room) {
    if (room !== 'hut') {
      if (this.decorateOpen) {
        this.cancel({ immediate: true, reason: 'leave-room' });
      }
      this.stopCamera();
    }
    this._syncStripUI();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;
    this.stopCamera();
    this.detachCabin();
    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;
    this._deskListeners.clear();
    this._themeListeners.clear();
    if (this._drawer && this._drawer.parentNode) this._drawer.remove();
    if (this._strip && this._strip.parentNode) this._strip.remove();
    this._drawer = null;
    this._strip = null;
    this._syncBodyPanelClass();
  }
}
