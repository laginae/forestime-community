// SPDX-License-Identifier: MPL-2.0
// P02 + P05: Single-Entity Companion State Machine, Indoor/Outdoor Perch Registry,
// Rate-Limited Navigation, Single-File Door/Bridge Crossing, Non-Pushing Yield,
// ModeHub / Flight / Teleport / Break-Reminder Handoff, Compact CSP-Safe UI & Paper Nature Notebook.
// Strict CSP: ZERO runtime style tags, pure textContent DOM ONLY, WebView->Host commands <= 240 chars.

import * as T from './three.module.min.js';
import {
  clamp, mix, smooth, random, track, terrain, floorY, riverS, lakeRadius,
  dwellings, roomAt, clearOfWalls
} from './atlas.js';
import { disposeGroup } from './geometry.js';
import { Joinery, deep, fern, group, softShadow } from './craft.js';
import { OPEN_WORLD_BOUNDS, openWorldWalkableOverride, isOpenWorldBlockedWater } from './openworld.js';
import { walkableOverride, isBlockedSanctuaryWater, blockedLedge } from './sanctuaries.js';
import { LIVE_MODES, TOP_SURFACES } from './modehub.js';
import { rememberDrawer } from './home.js';
import { OrangeCatRig, CatMotionController, CAT_APPEARANCES, CAT_STATES } from './petmotion.js';
import { catResponses } from './delight.js';
import { getLeisurePetWaitSpot } from './leisurenav.js';

export const MAX_PET_COMMAND_LEN = 240;
export const MAX_NICKNAME_LEN = 24;
export const MAX_NOTE_LEN = 60;

export const COMPANION_MODES = Object.freeze(['follow', 'roam', 'bed']);
export const WILDLIFE_MODES = Object.freeze(['full', 'reduced', 'ambient-only', 'off']);
export const KNOWN_SPECIES_KEYS = Object.freeze(['orange-cat']);
export const OBSERVATION_SPECIES = Object.freeze([
  'orange-cat', 'deer', 'chickadee', 'squirrel', 'crane', 'koi', 'fox', 'firefly'
]);
export const OBSERVATION_REGIONS = Object.freeze([
  'cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring',
  'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove'
]);
export const OBSERVATION_WEATHERS = Object.freeze(['clear', 'mist', 'rain', 'snow', 'after-rain']);
export const OBSERVATION_TIMES = Object.freeze(['dawn', 'day', 'dusk', 'night']);

// 两条无进度门槛的短径。经过桥身时沿中心线纵列行走，树木数量只改变途中的风景。
export const CAT_WALKS = Object.freeze([
  Object.freeze({key:'porch', title:'去看木屋', start:1, end:31, side:-1, desc:'从林口出发，去看窗灯'}),
  Object.freeze({key:'pines', title:'穿过松林', start:32, end:61, side:1, desc:'从木屋出发，去听松风'})
]);

const NOTE_LOCATIONS = Object.freeze({
  cabin:'hut',porch:'hut',valley:'home',sakura:'sakurabridge',bamboo:'bamboospring',
  autumn:'autumnridge',hotspring:'hotspring',coast:'coast',wetland:'wetland',
  clouds:'cloudchain',underground:'deepcavern',ruins:'ruins',library:'library',grove:'home'
});
const WALK_LEFT=[-.76,-.35,0,.5],WALK_RIGHT=[.76,.35,0,-.5];
const BRIDGE_LEFT=[-.64,-.32,0],BRIDGE_RIGHT=[.64,.32,0];

function noteWeather(key) {
  const paths={
    clear:'M16 10a6 6 0 1 1-12 0a6 6 0 0 1 12 0M10 1v1m0 16v1M1 10h1m16 0h1M3 3l1 1m12 12 1 1M3 17l1-1M16 4l1-1',
    mist:'M2 5h11M6 9h12M2 13h12M8 17h8',
    rain:'M5 12a4 4 0 0 1 0-8a5 5 0 0 1 9 2a3 3 0 0 1 1 6H5M6 15l-1 3m6-3-1 3m6-3-1 3',
    snow:'M10 1v18M2 5l16 10m0-10L2 15M7 3l3 2 3-2m-6 14 3-2 3 2M3 8l2-1V4m12 4-2-1V4M3 12l2 1v3m12-4-2 1v3',
    'after-rain':'M2 15a8 8 0 0 1 16 0M5 15a5 5 0 0 1 10 0M8 15a2 2 0 0 1 4 0'
  };
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d',paths[key]||paths.clear);
  svg.append(path);return svg;
}

const SPECIES_LABELS = Object.freeze({
  'orange-cat': '橘猫',
  deer: '梅花鹿',
  chickadee: '山雀',
  squirrel: '小松鼠',
  crane: '白鹤',
  koi: '锦鲤',
  fox: '林狐',
  firefly: '萤火虫'
});

const REGION_LABELS = Object.freeze({
  cabin: '林间木屋',
  porch: '木屋门廊',
  valley: '晨曦山谷',
  sakura: '樱花湖畔',
  bamboo: '幽深竹海',
  autumn: '金秋高原',
  hotspring: '雪山温泉',
  coast: '海滨小镇',
  wetland: '萤火湿地',
  clouds: '云上群岛',
  underground: '地下世界',
  ruins: '古老遗迹',
  library: '个人图书馆',
  grove: '工作林径'
});

const WEATHER_LABELS = Object.freeze({
  clear: '晴朗',
  mist: '薄雾',
  rain: '轻雨',
  snow: '飘雪',
  'after-rain': '雨后'
});

const TIME_LABELS = Object.freeze({
  dawn: '清晨',
  day: '白天',
  dusk: '黄昏',
  night: '夜晚'
});

const APPEARANCE_LABELS = Object.freeze({
  'classic-tabby': '经典橘虎斑',
  'ginger-cream': '奶橘奶油',
  'winter-scarf': '冬日暖围巾'
});

const WILDLIFE_MODE_LABELS = Object.freeze({
  full: '丰富',
  reduced: '适中',
  'ambient-only': '仅远景',
  off: '关闭'
});

// ---------------------------------------------------------------------------
// Exact Cabin & Porch Perches (matched to hearth.js, cabin.js, home.js, atlas.js)
// ---------------------------------------------------------------------------
export const CABIN_PERCHES = Object.freeze({
  hearthBed: Object.freeze({
    id: 'hearthBed',
    label: '壁炉暖垫',
    local: Object.freeze([-1.487, 0.248, -1.046]),
    takeoffLocal: Object.freeze([-0.68, 0.0, -0.82]),
    yaw: 2.62,
    elevated: true,
    indoor: true,
    wallSideHint: 0,
    surface: 'hearth-bed',
    restState: CAT_STATES.SLEEP
  }),
  hearthRug: Object.freeze({
    id: 'hearthRug',
    label: '炉前织毯',
    local: Object.freeze([-0.18, 0.024, -1.35]),
    takeoffLocal: Object.freeze([-0.18, 0.024, -1.35]),
    yaw: 0.12,
    elevated: false,
    indoor: true,
    wallSideHint: 0,
    surface: 'hearth-rug',
    restState: CAT_STATES.SIT
  }),
  eastSill: Object.freeze({
    id: 'eastSill',
    label: '东窗沿',
    // Cabin East window opening lo=0.88 + inside oak sill half-height 0.068 = 0.948; x=4.40 sits squarely on oak sill (4.395..4.745) with >=0.11m glass clearance!
    local: Object.freeze([4.40, 0.948, -0.28]),
    takeoffLocal: Object.freeze([3.24, 0.0, -0.28]),
    yaw: 0.72,
    elevated: true,
    indoor: true,
    wallSideHint: 1,
    surface: 'windowsill',
    restState: CAT_STATES.WATCH_RAIN
  }),
  neSill: Object.freeze({
    id: 'neSill',
    label: '北窗沿',
    // Cabin NE window opening lo=0.85 + inside oak sill half-height 0.068 = 0.918; z=-3.59 sits on sill with >=0.12m glass clearance!
    local: Object.freeze([2.22, 0.918, -3.59]),
    takeoffLocal: Object.freeze([2.56, 0.0, -2.55]),
    yaw: 0.62,
    elevated: true,
    indoor: true,
    wallSideHint: -1,
    surface: 'windowsill',
    restState: CAT_STATES.WATCH_RAIN
  }),
  westSill: Object.freeze({
    id: 'westSill',
    label: '西窗沿',
    local: Object.freeze([-4.40, 0.948, 0.92]),
    takeoffLocal: Object.freeze([-3.22, 0.0, 0.92]),
    yaw: -0.72,
    elevated: true,
    indoor: true,
    wallSideHint: -1,
    surface: 'windowsill',
    restState: CAT_STATES.WATCH_RAIN
  }),
  porchWait: Object.freeze({
    id: 'porchWait',
    label: '木屋门廊',
    // Sheltered right porch deck, clear of outward-swinging left door hinge (-0.93, 4.0) & porch posts (±1.56, 6.08)
    local: Object.freeze([2.42, 0.0, 5.08]),
    takeoffLocal: Object.freeze([2.42, 0.0, 5.08]),
    yaw: 2.86,
    elevated: false,
    indoor: false,
    wallSideHint: 0,
    surface: 'porch',
    restState: CAT_STATES.SIT
  })
});

// Verified obstacle-free cabin + porch waypoint graph (strictly clears all home.js PROTECTED_ZONES & hearth.js h.block!)
const CABIN_NODES = Object.freeze([
  { id: 'bedEdge', x: -0.68, z: -0.82 },        // 0
  { id: 'rugNorth', x: 0.0, z: -1.35 },         // 1
  { id: 'rugWest', x: -1.48, z: -0.10 },        // 2
  { id: 'rugNE', x: 1.58, z: -1.35 },           // 3
  { id: 'neGap', x: 1.76, z: -2.14 },           // 4 (clears fireplace, armchair & log stack)
  { id: 'neTakeoff', x: 2.56, z: -2.55 },       // 5
  { id: 'eastCorridor', x: 1.85, z: -0.28 },    // 6
  { id: 'eastTakeoff', x: 3.24, z: -0.28 },     // 7
  { id: 'westCorridor', x: -1.45, z: 0.92 },    // 8
  { id: 'westTakeoff', x: -3.22, z: 0.92 },     // 9
  { id: 'westSouth', x: -1.45, z: 1.95 },       // 10
  { id: 'centerSouth', x: 0.0, z: 1.95 },       // 11
  { id: 'eastSouth', x: 1.72, z: 1.95 },        // 12
  { id: 'doorIn', x: 0.0, z: 2.78 },            // 13
  { id: 'doorMid', x: 0.0, z: 4.00 },           // 14 (exact doorway centerline |x|<=0.685)
  { id: 'doorOut', x: 0.0, z: 5.15 },           // 15
  { id: 'porchWait', x: 2.42, z: 5.08 },        // 16
  { id: 'porchStairs', x: 0.0, z: 7.65 }        // 17 (foot of front stairs)
]);

const CABIN_EDGES = Object.freeze([
  [1, 2],       // 0 bedEdge
  [0, 3],       // 1 rugNorth
  [0, 8],       // 2 rugWest
  [1, 4, 6],    // 3 rugNE
  [3, 5],       // 4 neGap
  [4],          // 5 neTakeoff
  [3, 7, 12],   // 6 eastCorridor
  [6],          // 7 eastTakeoff
  [2, 9, 10],   // 8 westCorridor
  [8],          // 9 westTakeoff
  [8, 11],      // 10 westSouth
  [10, 12, 13], // 11 centerSouth
  [6, 11],      // 12 eastSouth
  [11, 14],     // 13 doorIn
  [13, 15],     // 14 doorMid
  [14, 16, 17], // 15 doorOut
  [15],         // 16 porchWait
  [15]          // 17 porchStairs
]);

// Reusable pathfinding scratch buffers (zero per-frame heap allocations)
const _bfsQueue = new Int16Array(CABIN_NODES.length);
const _bfsPrev = new Int16Array(CABIN_NODES.length);
const _bfsVis = new Uint8Array(CABIN_NODES.length);
const _owWalkBuf = { walkable: true, y: 0, wood: false, surface: '' };
const _acSurfBuf = { hit: false, y: 0, surface: '', normalY: 1 };
const _posOut = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, indoor: true, active: false };
const _headScratch = new T.Vector3();

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function toSafeInt(v) {
  return Number.isSafeInteger(v) && v >= 0 ? v : 0;
}

function sanitizeInlineText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\x00-\x1f\x7f|]/g, '').trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

// ---------------------------------------------------------------------------
// Frozen v1.31 WebView -> Host Short Command Builders (ALL <= 240 chars, #286)
// ---------------------------------------------------------------------------
function finishCmd(parts) {
  const cmd = parts.join('|');
  return cmd.length <= MAX_PET_COMMAND_LEN ? cmd : null;
}

export function buildPetSyncCommand(session, rev, seq) {
  return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'sync']);
}

export function buildPetModeCommand(session, rev, seq, mode) {
  if (!COMPANION_MODES.includes(mode)) return null;
  return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'mode', mode]);
}

export function buildPetCallCommand(session, rev, seq) {
  return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'call']);
}

export function buildPetQuietCommand(session, rev, seq, quiet) {
  return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'quiet', quiet ? 1 : 0]);
}

export function buildPetPrefsCommand(session, rev, seq, enabled, soundEnabled, wildlifeMode, appearance) {
  if (!WILDLIFE_MODES.includes(wildlifeMode)) return null;
  if (!CAT_APPEARANCES.includes(appearance)) return null;
  return finishCmd([
    'pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'prefs',
    enabled ? 1 : 0, soundEnabled ? 1 : 0, wildlifeMode, appearance
  ]);
}

export function buildPetNicknameCommand(session, rev, seq, shortText = null) {
  if (shortText === null || shortText === undefined) {
    return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'nickname']);
  }
  const clean = sanitizeInlineText(String(shortText), MAX_NICKNAME_LEN);
  return finishCmd(['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'nickname', clean]);
}

export function buildPetNoteCommand(session, rev, seq, speciesKey, regionKey, weather, timeOfDay, shortNote = '') {
  if (!OBSERVATION_SPECIES.includes(speciesKey)) return null;
  const reg = OBSERVATION_REGIONS.includes(regionKey) ? regionKey : 'valley';
  const wea = OBSERVATION_WEATHERS.includes(weather) ? weather : 'clear';
  const tod = OBSERVATION_TIMES.includes(timeOfDay) ? timeOfDay : 'day';
  const parts = ['pet', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'note', speciesKey, reg, wea, tod];
  const clean = sanitizeInlineText(shortNote, MAX_NOTE_LEN);
  if (clean) parts.push(clean);
  return finishCmd(parts);
}

// ---------------------------------------------------------------------------
// Prefs Normalization (aligned 1:1 with #286 contract)
// ---------------------------------------------------------------------------
export function normalizeCompanionPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const speciesKey = typeof src.speciesKey === 'string' && src.speciesKey.length > 0
    ? src.speciesKey
    : 'orange-cat';
  const speciesKnown = KNOWN_SPECIES_KEYS.includes(speciesKey);
  const enabled = src.enabled !== undefined ? !!src.enabled : true;
  const quietMode = !!src.quietMode;
  const soundEnabled = src.soundEnabled !== undefined ? !!src.soundEnabled : true;
  const appearance = CAT_APPEARANCES.includes(src.appearance) ? src.appearance : 'classic-tabby';
  const mode = COMPANION_MODES.includes(src.mode) ? src.mode : 'roam';
  const wildlifeMode = WILDLIFE_MODES.includes(src.wildlifeMode) ? src.wildlifeMode : 'full';
  const nickname = typeof src.nickname === 'string'
    ? sanitizeInlineText(src.nickname, MAX_NICKNAME_LEN)
    : '小橘';
  const revision = Number.isSafeInteger(src.revision) && src.revision >= 0 ? src.revision : 0;
  const updatedUtcTicks = Number.isFinite(src.updatedUtcTicks) ? src.updatedUtcTicks : 0;

  const enabledEffective = enabled && speciesKnown && !quietMode;
  const soundEffective = soundEnabled && !quietMode;
  const fallbackReason = !speciesKnown
    ? 'unknown-species'
    : quietMode
      ? 'quiet-mode'
      : !enabled
        ? 'disabled'
        : '';

  return {
    schemaVersion: Number.isInteger(src.schemaVersion) ? src.schemaVersion : 1,
    enabled,
    speciesKey,
    speciesKnown,
    nickname,
    appearance,
    mode,
    quietMode,
    wildlifeMode,
    soundEnabled,
    revision,
    updatedUtcTicks,
    enabledEffective,
    soundEffective,
    fallbackReason
  };
}

function normalizeNatureNotes(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const it = rawList[i];
    if (!it || typeof it !== 'object') continue;
    if (typeof it.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(it.dateKey)) continue;
    if (!OBSERVATION_SPECIES.includes(it.speciesKey)) continue;
    out.push({
      dateKey: it.dateKey,
      speciesKey: it.speciesKey,
      regionKey: OBSERVATION_REGIONS.includes(it.regionKey) ? it.regionKey : 'valley',
      weather: OBSERVATION_WEATHERS.includes(it.weather) ? it.weather : 'clear',
      timeOfDay: OBSERVATION_TIMES.includes(it.timeOfDay) ? it.timeOfDay : 'day',
      note: typeof it.note === 'string' ? sanitizeInlineText(it.note, MAX_NOTE_LEN) : ''
    });
  }
  return out;
}

function makeEl(tag, cls = '', text = null, parent = null) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  if (parent) parent.append(el);
  return el;
}

function makePawSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = [
    'M12 13.2c-2.9 0-5.2 2.1-5.2 4.3 0 1.4 1.1 2.2 2.4 2.2 1 0 1.8-.4 2.8-.4s1.8.4 2.8.4c1.3 0 2.4-.8 2.4-2.2 0-2.2-2.3-4.3-5.2-4.3Z',
    'M6.2 11.4c.9 0 1.6-.9 1.6-2s-.7-2-1.6-2-1.6.9-1.6 2 .7 2 1.6 2Z',
    'M9.8 8.6c.9 0 1.6-.9 1.6-2s-.7-2-1.6-2-1.6.9-1.6 2 .7 2 1.6 2Z',
    'M14.2 8.6c.9 0 1.6-.9 1.6-2s-.7-2-1.6-2-1.6.9-1.6 2 .7 2 1.6 2Z',
    'M17.8 11.4c.9 0 1.6-.9 1.6-2s-.7-2-1.6-2-1.6.9-1.6 2 .7 2 1.6 2Z'
  ];
  for (let i = 0; i < paths.length; i++) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', paths[i]);
    svg.append(p);
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Main Single-Entity Companion Controller
// ---------------------------------------------------------------------------
export class CompanionController {
  constructor(park, opts = {}) {
    this.park = park;
    this.modeHub = opts.modeHub || null;
    this.sendRaw = typeof opts.sendRaw === 'function' ? opts.sendRaw : null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onAudio = typeof opts.onAudio === 'function' ? opts.onAudio : null;
    this.onPrefsChange = typeof opts.onPrefsChange === 'function' ? opts.onPrefsChange : null;
    this.onWildlifeModeChange = typeof opts.onWildlifeModeChange === 'function' ? opts.onWildlifeModeChange : null;

    // Seeded deterministic PRNG
    this.seed = Number.isFinite(opts.seed) ? (opts.seed >>> 0) : 2026131;
    this._rand = random(this.seed || 1);

    // Persisted & host-synced state (#286 contract)
    this.session = 0;
    this.sampleMode = false;
    this.readOnly = false;
    this.readOnlyReason = '';
    this.photoMasked = false;
    this.prefs = normalizeCompanionPrefs(opts.initialPrefs || null);
    this.natureNotes = [];
    this.todayDateKey = '';
    this.observedToday = new Set();

    // Pending host request tracking & rollback
    this._localSeq = 0;
    this._pendingReq = null;
    this._saveTimer = 0;
    this.saveState = 'idle'; // 'idle' | 'saving' | 'saved' | 'error'
    this.saveMessage = '';

    // Single Orange Cat entity (created on mount, disposed cleanly when inactive/quiet/disposed)
    this.rig = null;
    this.motion = null;
    this.cabin = null;
    this._fallbackBedGroup = null;
    this._hits = [];

    // Navigation & behavior state
    this.activePerch = 'hearthBed';
    this.targetPerch = null;
    this.singleFile = false;
    this.yielding = false;
    this.yieldReason = '';
    this._waitPerch = null;

    this._waypoints = [];
    this._waypointCount = 0;
    this._waypointIdx = 0;
    for (let i = 0; i < 24; i++) this._waypoints.push({ x: 0, z: 0 });
    this._repathAccum = 0;
    this.repathCount = 0;
    this._roamTimer = 0;
    this._perchWeather = -1;
    this._weatherHeld = 0;
    this._perchRefresh = false;
    this._roamStage = 0;
    this._playerPrevX = NaN;
    this._playerPrevZ = NaN;
    this._playerSpeed = 0;
    this._playerStoppedDur = 0;
    this._wasFlying = false;
    this._teleportSettleTimer = 0;
    this._audioEventsCount = 0;
    this._lastStepAudioAt = -99;
    this._lastPurrAudioAt = -99;
    this._pendingCall = false;
    this._petTimer = 0;
    this._petCooldown = 0;
    this._simAccum = 0;

    // UI elements
    this.panelOpen = false;
    this.activeTab = 'companion'; // 'companion' | 'notes'
    this._topBtn = null;
    this._panelEl = null;
    this._unsubs = [];
    this._disposed = false;
    this.walkState=null;
    this._walkBlocked=false;
    this._interestAt=0;
    this._watchUntil=0;
    this._interestPoint=new T.Vector3();
    this._shelfBusy=false;
    this._shelfMessage='';

    this._registerModeHub();
    if (typeof document !== 'undefined') {
      this._mountTopButton();
      const shelf=e=>{
        this._shelfBusy=false;
        this._shelfMessage=e.detail?.message||'';
        if(this.panelOpen&&this.activeTab==='notes')this._renderPanel();
      };
      document.addEventListener('forestime-keepsake',shelf);
      this._unsubs.push(()=>document.removeEventListener('forestime-keepsake',shelf));
    }
    this._syncEntityLifecycle();
  }

  _registerModeHub() {
    if (!this.modeHub) return;
    this._unsubs.push(this.modeHub.registerLayer('pet-walk',{
      priority:18,
      isOpen:()=>!!this.walkState,
      close:({reason})=>this.stopWalk(reason)
    }));
    this._unsubs.push(this.modeHub.onHook('blur',()=>this.manualWalk()));
    this._unsubs.push(this.modeHub.registerLayer('pet-panel', {
      priority: 34,
      isOpen: () => this.panelOpen,
      close: ({ immediate }) => this.closePanel({ immediate: !!immediate })
    }));
    this._unsubs.push(this.modeHub.onHook('before-mode-change', ({ to, parkPet }) => {
      if (parkPet || to !== LIVE_MODES.WALK) {
        this.closePanel({ immediate: true });
        this._enterYield('mode:' + to);
      }
    }));
    this._unsubs.push(this.modeHub.onHook('after-mode-change', ({ to, parkPet }) => {
      if (!parkPet && to === LIVE_MODES.WALK) {
        this._exitYield();
      }
    }));
    this._unsubs.push(this.modeHub.onHook('surface-change', ({ to }) => {
      this.stopWalk('surface');
      if (to === TOP_SURFACES.COACH || to === TOP_SURFACES.REPLAY) {
        this.closePanel({ immediate: true });
        this._enterYield('surface:' + to);
      } else if (to === TOP_SURFACES.LIVE || to === TOP_SURFACES.SAMPLE) {
        this._exitYield();
      }
    }));
    this._unsubs.push(this.modeHub.onHook('break-end', () => {
      // Break reminder ALWAYS takes absolute priority!
      this.closePanel({ immediate: true });
      this._enterYield('break-end');
      this._blurIfFocusedInside();
    }));
    this._unsubs.push(this.modeHub.onHook('privacy-change', ({ active }) => {
      this.setPhotoPrivacy(!!active);
    }));
    this._unsubs.push(this.modeHub.onHook('context-lost', () => {
      this.closePanel({ immediate: true });
    }));
  }

  receiveClock(info) {
    const blocked = !!(info.expired || (info.rest && Number.isFinite(info.remainingMs) && info.remainingMs<=10000));
    if (blocked) this.stopWalk('time');
    if (!blocked && this.yieldReason==='break-end' && this.modeHub?.surface===TOP_SURFACES.LIVE && this.modeHub.liveMode===LIVE_MODES.WALK) this._exitYield();
    const today = info.today;
    if (today && this.todayDateKey !== today && !this.sampleMode) {
      this.todayDateKey=today;
      this.observedToday=new Set(this.natureNotes.filter(n=>n.dateKey===today).map(n=>n.speciesKey));
      this.park?.ecology?.syncObservedToday?.(today,Array.from(this.observedToday));
      if(this.panelOpen && this.activeTab==='notes') this._renderPanel();
    }
    if (blocked !== this._walkBlocked) {
      this._walkBlocked=blocked;
      if(this.panelOpen&&this.activeTab==='companion')this._renderPanel();
    }
  }

  _canStartWalk() {
    const p=this.park;
    return p && this.isEffectivelyActive() && this.motion && !this.sampleMode && !this.photoMasked &&
      !this._walkBlocked && !p.flight?.active && !p.skyPlace && !p.leisure?.activeMode && !this.yielding &&
      !p.replayLocked && (!this.modeHub || this.modeHub.surface===TOP_SURFACES.LIVE && this.modeHub.liveMode===LIVE_MODES.WALK);
  }

  startWalk(key) {
    const route=CAT_WALKS.find(r=>r.key===key);
    if (!route || !this._canStartWalk() || this.walkState) return false;
    const p=this.park;
    const origin={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,room:p.room,seat:p.seated,returnTo:p.returnTo};
    this.closePanel({immediate:true});
    p.keys.clear();
    const walk=this.walkState={route,origin,phase:'arriving',auto:false,wait:false,stuck:0,velocity:0};
    const begin=()=>{
      if(this.walkState!==walk)return;
      if(!this._canStartWalk()){this.stopWalk('interrupt');return;}
      const s=route.start, x=track(s)-route.side*.48;
      p.setMode('free');p.setAt(s,x,Math.atan2(track(s+4)-track(s),4),-.22,false);
      const next=s+2.55;
      const startX=track(next)+route.side*.76;
      if(!p.canWalkAway(x,-s)||!this.isPointReachable(startX,-next,false)){
        this.stopWalk('return');this.onNotice?.('小径入口暂时不通，先回原处。');return;
      }
      this._playerPrevX=x;this._playerPrevZ=-s;this._playerSpeed=0;
      this._pendingCall=false;this._petTimer=0;
      this.teleportTo(startX,null,-next,Math.atan2(track(next+3)-track(next),3),CAT_STATES.IDLE);
      walk.phase='leading';
      this._syncWalkBar(true);
      p.canvas?.focus?.({preventScroll:true});
    };
    if(p.soft){p.cancelWarp();begin();}
    else p.teleportTransition(begin,'');
    walk.seq=p._warpSeq;
    return true;
  }

  stopWalk(reason='stop') {
    const w=this.walkState;
    if(!w)return false;
    this.walkState=null;
    const p=this.park;
    this._walkBar?.remove();this._walkBar=null;
    this._walkText=this._walkAssist=null;
    if(typeof document!=='undefined')document.body.classList.remove('pet-leading');
    this._waypointCount=0;this._waypointIdx=0;this._repathAccum=1;
    if(w.phase==='arriving'&&p._warpSeq===w.seq)p.cancelWarp?.();
    if(reason==='return' && p && !p.replayLocked && !p.leisure?.activeMode && !p.flight?.active){
      const o=w.origin;
      p.setMode('free');
      if(o.room){
        p.enter(o.room,false);
        p.returnTo=o.returnTo;
        if(o.seat)p.seat(o.seat);
        else if(p.room===o.room&&p.canStand(o.x,o.z))p.setAt(-o.z,o.x,o.yaw,o.pitch,false);
      }else{
        const spot=p.findSafeStand(o.x,o.z);
        p.setAt(-spot.z,spot.x,o.yaw,o.pitch,false);
      }
    }
    if(reason==='return'||reason==='stop'||reason==='esc')p.canvas?.focus?.({preventScroll:true});
    p.markDirty?.();
    return true;
  }

  manualWalk(){
    if(this.walkState?.auto){
      this.walkState.auto=false;this.walkState.velocity=0;this._syncWalkBar();
    }
  }

  toggleWalkAssist(){
    const w=this.walkState;
    if(!w||w.phase!=='leading')return;
    if(w.auto)this.manualWalk();
    else{
      w.auto=true;w.velocity=0;this.park.keys.clear();this._syncWalkBar();
    }
    this.park.canvas?.focus?.({preventScroll:true});
  }

  // 只有用户明确点「同行」后才把位移交给这条分支。每步使用与键盘相同的地形碰撞。
  advanceWalk(dt) {
    const w=this.walkState,p=this.park;
    if(!w?.auto || w.phase!=='leading')return false;
    if(!this._canStartWalk()||p.mode!=='free'||p.weekTour||p._warpSeq!==w.seq){
      this.stopWalk('interrupt');return false;
    }
    if(p.keys.size||p.worldMap?.open||this.panelOpen){this.manualWalk();return false;}
    const step=clamp(dt,0,.08),m=this.motion;
    // 分列在主径两侧，避免跟拍时小猫被旅人的身体完全遮挡。
    const dz=m.z-p.z,dx=track(-m.z)-w.route.side*.48-p.x;
    const dist=Math.hypot(dx,dz),remain=w.route.end+p.z;
    const targetSpeed=clamp((dist-1.8)*1.1,0,1.44)*smooth(.9,2.1,remain);
    w.velocity=mix(w.velocity,targetSpeed,1-Math.exp(-step*5));
    const len=Math.min(w.velocity*step,Math.max(0,dist-1.34));
    const scale=dist>.0001?len/dist:0;
    const nx=p.x+dx*scale,nz=p.z+dz*scale;
    if(!p.canStand(nx,nz)){this._walkBlockedAhead();return true;}
    p.x=nx;p.z=nz;
    const aim=Math.atan2(track(3.2-p.z)-p.x-w.route.side*.12,3.2);
    p.yaw+=clamp(wrapAngle(aim-p.yaw),-1.45*step,1.45*step);
    p.pitch=mix(p.pitch,-.225,1-Math.exp(-step*3));
    return true;
  }

  _walkBlockedAhead(){
    const w=this.walkState;
    if(!w)return;
    w.phase='blocked';w.auto=false;w.velocity=0;
    this.motion.speed=0;this.motion.setState(CAT_STATES.SIT);
    this._syncWalkBar();
  }

  _walkCommand(out,dt,px,pz){
    const w=this.walkState,m=this.motion,r=w.route;
    const s=-m.z,dist=Math.hypot(m.x-px,m.z-pz);
    out.moveSpeed=0;out.targetYaw=Math.atan2(px-m.x,-(pz-m.z));
    const atEnd=s>=r.end-.15;
    if(w.phase==='leading' && atEnd && dist<3.2){
      w.phase='resting';w.auto=false;
      if(!this.park.soft)this.park.delight?.burst?.(m.x,m.y+.26,m.z,'#ffdc8a',7,{spread:.4,life:1.2,size:20});
      this._syncWalkBar();
    }
    if(w.phase!=='leading'||atEnd||w.wait&&dist>3.1||dist>5.4){
      if(w.phase==='leading'&&!w.wait){w.wait=true;this._syncWalkBar();}
      m.setState(CAT_STATES.SIT);
      if(this.park.soft&&m.speed>.005)this.park.markDirty?.();
      return out;
    }
    if(w.wait){w.wait=false;this._syncWalkBar();}
    // 遇障时用短前探找平行通道，全部不可达就原地等候。
    const ahead=Math.min(s+.78,r.end),narrow=this.park.total>=50&&ahead>=14&&ahead<=28;
    let goal=null;
    const candidates=r.side<0?(narrow?BRIDGE_LEFT:WALK_LEFT):(narrow?BRIDGE_RIGHT:WALK_RIGHT);
    for(const offset of candidates){
      const x=track(ahead)+offset;
      if(this.isPointReachable(x,-ahead,false)&&this.park.canStand(x,-ahead)){goal=x;break;}
    }
    if(goal===null){this._walkBlockedAhead();return out;}
    const target=Math.atan2(goal-m.x,ahead-s);
    const sharp=Math.abs(wrapAngle(target-m.yaw));
    out.targetYaw=target;
    out.moveSpeed=(dist<1.8?2.4:1.39)*clamp(1-sharp*.62,0,1)*smooth(.10,.95,r.end-s);
    m.setState(out.moveSpeed>1.6?CAT_STATES.TROT:CAT_STATES.WALK);
    if(w.lastS==null||s>w.lastS+.025){w.stuck=0;w.lastS=s;}
    else w.stuck+=dt;
    if(w.stuck>2.5){out.moveSpeed=0;this._walkBlockedAhead();}
    if(this.park.soft)this.park.markDirty?.();
    return out;
  }

  _syncWalkBar(create=false){
    if(typeof document==='undefined')return;
    const w=this.walkState;
    if(!w)return;
    if(create){
      const footer=document.querySelector('#hud footer');
      if(!footer)return;
      const bar=this._walkBar=makeEl('div','petWalkBar glass',null,footer);
      bar.id='petWalkBar';bar.append(makePawSvg());
      this._walkText=makeEl('span','',null,bar);this._walkText.setAttribute('role','status');
      const button=(key,label,fn)=>{
        const b=makeEl('button','',label,bar);
        b.type='button';b.dataset.petTrailAction=key;b.onclick=fn;return b;
      };
      this._walkAssist=button('assist','同行',()=>this.toggleWalkAssist());
      button('stay','留在这里',()=>this.stopWalk('stop'));
      button('return','回原处',()=>this.stopWalk('return'));
      document.body.classList.add('pet-leading');
    }
    if(this._walkText){
      const end=w.route.key==='porch'?'一起望望木屋':'在松林听风';
      this._walkText.textContent=w.phase==='blocked'?'前方不通，在此歇脚':w.phase==='resting'?end:
        w.wait?'小猫在等你':w.auto?w.route.title+' · 一起慢走':w.route.title+' · 按 W 跟上';
      this._walkAssist.hidden=w.phase!=='leading';
      this._walkAssist.setAttribute('aria-pressed',String(w.auto));
      this._walkAssist.textContent=w.auto?'自己走':'同行';
      this._walkAssist.title=w.auto?'关闭自动慢行':'沿路跟随小猫，移动或拖动视角即可接管';
    }
  }

  _blurIfFocusedInside() {
    if (typeof document === 'undefined' || !this._panelEl) return;
    const ae = document.activeElement;
    if (ae && this._panelEl.contains(ae) && typeof ae.blur === 'function') {
      ae.blur();
    }
  }

  _nextSeq() {
    if (this.modeHub) return this.modeHub.nextRequestSeq();
    this._localSeq += 1;
    return this._localSeq;
  }

  setSeed(seed) {
    this.seed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : 2026131;
    this._rand = random(this.seed || 1);
    return this.seed;
  }

  setObservationSeed(seed) {
    return this.setSeed(seed);
  }

  isEffectivelyActive() {
    return !this._disposed && !!this.prefs.enabledEffective;
  }

  isSoundAllowed() {
    if (!this.isEffectivelyActive() || !this.prefs.soundEffective) return false;
    if (this.modeHub) {
      if (this.modeHub.surface === TOP_SURFACES.COACH) return false;
      if (this.modeHub.liveMode === LIVE_MODES.READ) return false;
    }
    if (this.yieldReason === 'break-end') return false;
    return true;
  }

  // -------------------------------------------------------------------------
  // Single Orange Cat Entity Lifecycle (Strict 0-Leak Create & Dispose)
  // -------------------------------------------------------------------------
  _syncEntityLifecycle() {
    if (!this.isEffectivelyActive()) {
      this._teardownEntity();
      this._syncTopButton();
      return;
    }

    const lowQ = this.park?.quality === 1;
    if (!this.rig) {
      this.rig = new OrangeCatRig({
        appearance: this.prefs.appearance,
        lowQuality: lowQ
      });
      const hut = dwellings.hut;
      const bed = CABIN_PERCHES.hearthBed;
      const startX = hut.x + bed.local[0];
      const startY = hut.y + bed.local[1];
      const startZ = hut.z + bed.local[2];

      this.motion = new CatMotionController(this.rig, {
        x: startX,
        y: startY,
        z: startZ,
        yaw: bed.yaw,
        initialState: CAT_STATES.SLEEP,
        sampleSurfaceY: (wx, wz) => this._sampleSurfaceY(wx, wz),
        onStep: (kind, wx, wy, wz) => this._handlePawStepAudio(kind, wx, wy, wz)
      });
      this.activePerch = 'hearthBed';
      this.targetPerch = null;

      if (this.park?.scene) {
        this.park.scene.add(this.rig.root);
        this.park.scene.add(this.rig.shadow);
      }
      this._updateHitbox();
    } else {
      this.rig.setAppearance(this.prefs.appearance);
      this.rig.setLowQuality(lowQ);
      this.motion.setActive(true);
      if (this.park?.scene) {
        if (this.rig.root.parent !== this.park.scene) this.park.scene.add(this.rig.root);
        if (this.rig.shadow.parent !== this.park.scene) this.park.scene.add(this.rig.shadow);
      }
      this._updateHitbox();
    }

    this._syncTopButton();
    this.park?.markDirty?.();
  }

  _teardownEntity() {
    this.stopWalk('quiet');
    this._hits.length = 0;
    this._waypointCount = 0;
    this._waypointIdx = 0;
    this.targetPerch = null;
    this._pendingCall = false;
    if (this.motion) {
      this.motion.setActive(false);
      this.motion = null;
    }
    if (this.rig) {
      this.rig.dispose();
      this.rig = null;
    }
    this.park?.markDirty?.();
  }

  attachCabin(cabin) {
    if (this._disposed || !cabin) return;
    this.detachCabin();
    this.cabin = cabin;
    // Fallback cushion bed ONLY if hearth.js did not already provide h.catBed
    if (!cabin.catBed && !cabin.hasCatBed && cabin.inside) {
      const pad = group(cabin.inside, -1.487, 0.041, -1.046, 0.53);
      pad.name = 'CompanionHearthBed';
      pad.scale.setScalar(0.934);
      const sh = softShadow(pad, 0, -0.01, 0, 1.56, 1.28, 0.523);
      if (sh) sh.userData.noOcclude = true;
      const bed = new Joinery(180);
      bed.ell(0, 0.092, 0, 0.682, 0.128, 0.533, deep, null, 0, true);
      bed.ell(0, 0.124, 0, 0.626, 0.117, 0.479, fern, null, 0, true);
      const m = bed.mesh(pad, cabin.inner, false);
      if (m) m.userData.noOcclude = true;
      this._fallbackBedGroup = pad;
    }
    this._syncEntityLifecycle();
  }

  detachCabin() {
    if (this._fallbackBedGroup) {
      disposeGroup(this._fallbackBedGroup);
      this._fallbackBedGroup = null;
    }
    this.cabin = null;
  }

  onRoomChange(room) {
    if(room&&this.walkState?.phase==='leading')this.stopWalk('room');
    if (!this.isEffectivelyActive() || !this.motion) return;
    const p = this.park;
    if (!p) return;
    const hut = dwellings.hut;
    if (room === 'hut') {
      const distToHut = Math.hypot(this.motion.x - hut.x, this.motion.z - hut.z);
      if (distToHut > 20) {
        // Traveler warped directly into cabin from far away -> place cat quietly in preferred cabin perch (out of center pop)
        const perchId = this._pickPreferredCabinPerch();
        this._snapToPerch(perchId);
      }
      this._recordCatObservationIfNeeded();
    } else if (!room && this.prefs.mode === 'follow' && !p.flight?.active && !p.skyPlace) {
      // Traveler stepped outside cabin in follow mode -> trigger repath to follow out through doorway
      this._repathAccum = 1.0;
    }
    this._updateHitbox();
  }

  // -------------------------------------------------------------------------
  // Surface Height, Reachability, Single-File & Obstacle Avoidance
  // -------------------------------------------------------------------------
  _isInsideCabin(wx, wz) {
    const hut = dwellings.hut;
    if (!hut) return false;
    return Math.abs(wx - hut.x) < hut.w && Math.abs(wz - hut.z) < hut.d;
  }

  _isOnPorchOrCabin(wx, wz) {
    const hut = dwellings.hut;
    if (!hut) return false;
    const lx = wx - hut.x, lz = wz - hut.z;
    return Math.abs(lx) <= hut.w + 0.25 && lz >= -hut.d - 0.15 && lz <= 7.5;
  }

  _sampleSurfaceY(wx, wz) {
    const hut = dwellings.hut;
    if (hut && this._isInsideCabin(wx, wz)) {
      const lx = wx - hut.x, lz = wz - hut.z;
      // Check active elevated perches first
      const validPerch = this._getValidActivePerch();
      if (validPerch && validPerch.elevated) {
        if (Math.hypot(lx - validPerch.local[0], lz - validPerch.local[2]) < 0.42) {
          return hut.y + validPerch.local[1];
        }
      }
      // Woven rug slight thickness (0.024m)
      if (Math.abs(lx) <= 2.90 && lz >= -1.75 && lz <= 1.98) {
        return hut.y + 0.024;
      }
      return hut.y;
    }
    if (this.park && typeof this.park.groundHeight === 'function') {
      return this.park.groundHeight(wx, wz);
    }
    return floorY(wx, wz, this.park?.total || 0);
  }

  _isNarrowPassage(wx, wz) {
    const hut = dwellings.hut;
    if (hut) {
      const lx = wx - hut.x, lz = wz - hut.z;
      // Cabin front doorway corridor & porch stairs
      if (Math.abs(lx) <= 1.35 && lz >= 2.55 && lz <= 7.55) return true;
    }
    const p = this.park;
    const total = p?.total || 0;
    const s = -wz;
    // Core creek wooden bridge (s in [14.5, 27.5], width ~3.5m)
    if (total >= 50 && s >= 14.2 && s <= 27.8 && Math.abs(wx - track(s)) <= 2.35) return true;
    // Core lake pier/dock
    if (total >= 365 && wx >= -21.0 && wx <= -7.2 && Math.abs(s - 55) <= 2.6) return true;
    // Sanctuary bridges / narrow stone stairs
    const sancOv = walkableOverride(wx, wz, total);
    if (sancOv && sancOv.walkable) return true;
    // Open world bridges & boardwalks
    const owOv = openWorldWalkableOverride(wx, wz, total, _owWalkBuf);
    if (owOv && owOv.walkable) return true;
    return false;
  }

  _narrowCenterlineX(wx, wz) {
    const hut = dwellings.hut;
    if (hut) {
      const lx = wx - hut.x, lz = wz - hut.z;
      if (Math.abs(lx) <= 1.5 && lz >= 2.5 && lz <= 7.6) return hut.x;
    }
    const total = this.park?.total || 0;
    const s = -wz;
    if (total >= 50 && s >= 14.2 && s <= 27.8 && Math.abs(wx - track(s)) <= 2.5) {
      return track(s);
    }
    return wx;
  }

  isPointReachable(wx, wz, allowCabinInterior = true) {
    if (!Number.isFinite(wx) || !Number.isFinite(wz)) return false;
    const p = this.park;
    const total = p?.total || 0;
    const b = OPEN_WORLD_BOUNDS;
    if (wx < b.minX + 1 || wx > b.maxX - 1 || wz > b.maxZ - 1) return false;
    const maxNorth = Math.max(-b.minZ, (p?.worldLength?.() || 94) + 0.5);
    if (-wz > maxNorth) return false;

    const hut = dwellings.hut;
    if (hut && this._isInsideCabin(wx, wz)) {
      if (!allowCabinInterior) return false;
      const lx = wx - hut.x, lz = wz - hut.z;
      if (Math.abs(lx) > hut.w - 0.36 || lz < -hut.d + 0.36) return false;
      if (lz > hut.d - 0.34 && Math.abs(lx) > 0.64) return false;
      // Avoid core cabin obstacles with cat-sized margin (cat shoulder half-width ~0.13m)
      if (Math.abs(lx) < 1.58 && lz < -2.20) return false; // fireplace hearth
      if (Math.hypot(lx - 1.84, lz + 2.74) < 0.44) return false; // log stack
      if (Math.abs(lx - 0.20) < 1.24 && Math.abs(lz - 0.47) < 0.72) return false; // teaTable
      if (Math.abs(lx - 2.67) < 0.72 && Math.abs(lz + 1.38) < 0.70) return false; // armchair
      if (Math.abs(lx + 2.84) < 0.88 && Math.abs(lz + 0.62) < 1.12) return false; // sofa
      if (Math.abs(lx - 2.82) < 0.48 && Math.abs(lz - 1.45) < 0.76) return false; // studyDesk
      if (Math.abs(lx - 4.10) < 0.52 && Math.abs(lz + 0.06) < 1.56) return false; // eastWindowSeat
      if (Math.abs(lx + 4.10) < 0.52 && Math.abs(lz + 0.06) < 1.56) return false; // westWindowSeat
      if (Math.abs(lx - 4.26) < 0.50 && Math.abs(lz - 2.72) < 0.80) return false; // keepsakeShelf
      return true;
    }

    if (!clearOfWalls(wx, wz, total) || blockedLedge(wx, wz)) return false;
    // 书院地板也在纸窗和书桌的正下方。复用书院墙体、柱子、案几的碰撞体，
    // 在跟随、避让和传送后的落点都为猫的头部及转身留出空间。
    if (p?.shanshui?.canStandAcademy?.(wx, wz, 0.38) === false) return false;

    const inCore = wx >= b.coreMinX && wx <= b.coreMaxX && wz >= b.coreMinZ && wz <= b.coreMaxZ;
    const acSurf = p?.shanshui?.sampleAcademySurface?.(wx, wz, _acSurfBuf);
    // 北侧秘境已越过旧核心矩形。与人物共用桥、步石和栈道的可行走表面。
    const over = walkableOverride(wx, wz, total) ||
      (!inCore && openWorldWalkableOverride(wx, wz, total, _owWalkBuf));
    if ((!over || !over.walkable) && !(acSurf && acSurf.hit)) {
      const s = -wz, dx = Math.abs(wx - track(s));
      if (wx >= b.coreMinX && wx <= b.coreMaxX && total >= 50 && Math.abs(s - riverS(wx)) < 3.45 && dx > 1.35) {
        return false;
      }
      if (total >= 365 && lakeRadius(wx, wz) < 1.05 && !(wx >= -20.3 && wx <= -7.4 && Math.abs(s - 55) < 2.1)) {
        return false;
      }
      if (isBlockedSanctuaryWater(wx, wz)) return false;
      if (!inCore && isOpenWorldBlockedWater(wx, wz, total)) return false;
    }

    // Check nearby tree/rock/post solid blocks (cat radius = 0.18m)
    if (p && typeof p.getLocalBlocks === 'function') {
      const blocks = p.getLocalBlocks(wx, wz);
      for (let i = 0; i < blocks.length; i++) {
        const bl = blocks[i];
        const rx = (bl.r || 0.3) + 0.16;
        const rz = (bl.depth || bl.r || 0.3) + 0.16;
        const dx = wx - bl.x, dz = wz - bl.z;
        if (Math.abs(dx) < rx && Math.abs(dz) < rz) {
          if (bl.depth || (dx * dx + dz * dz < rx * rx)) return false;
        }
      }
    }
    return true;
  }

  _findSafeOutdoorRecoveryPoint(px, pz, pyaw, behindCameraOnly = true) {
    // Select a reachable ground point BEHIND or to the SIDE of the camera (never popping in camera center!)
    const fwdX = Math.sin(pyaw), fwdZ = -Math.cos(pyaw);
    const rightX = Math.cos(pyaw), rightZ = Math.sin(pyaw);
    const offsets = behindCameraOnly
      ? [
        [-2.8, 1.4], [-2.8, -1.4], [-3.6, 1.8], [-3.6, -1.8],
        [-2.2, 2.2], [-2.2, -2.2], [-4.4, 0.8], [-4.4, -0.8],
        [-1.8, 1.2], [-1.8, -1.2], [0.0, 2.8], [0.0, -2.8]
      ]
      : [
        [-1.6, 0.7], [-1.6, -0.7], [-2.2, 1.1], [-2.2, -1.1],
        [0.4, 1.5], [0.4, -1.5], [-2.8, 0.0]
      ];
    for (let i = 0; i < offsets.length; i++) {
      const back = offsets[i][0], side = offsets[i][1];
      const cx = px + fwdX * back + rightX * side;
      const cz = pz + fwdZ * back + rightZ * side;
      if (this.isPointReachable(cx, cz, false)) {
        return { x: cx, z: cz, y: this._sampleSurfaceY(cx, cz) };
      }
    }
    // Fallback to nearest trail point behind player or porchWait
    const hut = dwellings.hut;
    if (Math.hypot(px - hut.x, pz - hut.z) < 28) {
      const pw = CABIN_PERCHES.porchWait;
      return { x: hut.x + pw.local[0], z: hut.z + pw.local[2], y: hut.y + pw.local[1] };
    }
    const s = clamp(-pz - 2.2, 0, this.park?.worldLength?.() || 94);
    const tx = track(s), tz = -s;
    return { x: tx, z: tz, y: this._sampleSurfaceY(tx, tz) };
  }

  // BFS shortest path on cabin/porch waypoint graph (zero heap allocations!)
  _planCabinWaypoints(fromLocalX, fromLocalZ, toLocalX, toLocalZ) {
    const hut = dwellings.hut;
    let startIdx = 0, bestStartD = Infinity;
    let endIdx = 0, bestEndD = Infinity;
    for (let i = 0; i < CABIN_NODES.length; i++) {
      const n = CABIN_NODES[i];
      const ds = Math.hypot(n.x - fromLocalX, n.z - fromLocalZ);
      const de = Math.hypot(n.x - toLocalX, n.z - toLocalZ);
      if (ds < bestStartD) { bestStartD = ds; startIdx = i; }
      if (de < bestEndD) { bestEndD = de; endIdx = i; }
    }

    _bfsVis.fill(0);
    _bfsPrev.fill(-1);
    let head = 0, tail = 0;
    _bfsQueue[tail++] = startIdx;
    _bfsVis[startIdx] = 1;

    while (head < tail) {
      const cur = _bfsQueue[head++];
      if (cur === endIdx) break;
      const nbrs = CABIN_EDGES[cur];
      for (let i = 0; i < nbrs.length; i++) {
        const nx = nbrs[i];
        if (!_bfsVis[nx]) {
          _bfsVis[nx] = 1;
          _bfsPrev[nx] = cur;
          _bfsQueue[tail++] = nx;
        }
      }
    }

    // Reconstruct path into pre-allocated _waypoints
    const rev = [];
    let cur = endIdx;
    let guard = 0;
    while (cur !== -1 && guard++ < CABIN_NODES.length) {
      rev.push(cur);
      if (cur === startIdx) break;
      cur = _bfsPrev[cur];
    }
    rev.reverse();

    this._waypointCount = 0;
    this._waypointIdx = 0;
    for (let i = 0; i < rev.length && this._waypointCount < this._waypoints.length - 1; i++) {
      const n = CABIN_NODES[rev[i]];
      // Skip starting node if cat is already on top of it or already past it toward rev[1]
      if (i === 0 && rev.length > 1) {
        const d0 = Math.hypot(n.x - fromLocalX, n.z - fromLocalZ);
        const n1 = CABIN_NODES[rev[1]];
        const segX = n1.x - n.x, segZ = n1.z - n.z;
        const pastFirst = (fromLocalX - n.x) * segX + (fromLocalZ - n.z) * segZ > 0;
        if (d0 < 0.30 || (pastFirst && d0 < 1.25)) continue;
      }
      this._waypoints[this._waypointCount].x = hut.x + n.x;
      this._waypoints[this._waypointCount].z = hut.z + n.z;
      this._waypointCount++;
    }
    // Append exact final target
    if (this._waypointCount < this._waypoints.length) {
      const last = this._waypointCount > 0 ? this._waypoints[this._waypointCount - 1] : null;
      const wx = hut.x + toLocalX, wz = hut.z + toLocalZ;
      if (!last || Math.hypot(last.x - wx, last.z - wz) > 0.14) {
        this._waypoints[this._waypointCount].x = wx;
        this._waypoints[this._waypointCount].z = wz;
        this._waypointCount++;
      }
    }
    this.repathCount += 1;
  }

  _setSingleWaypoint(wx, wz) {
    this._waypoints[0].x = wx;
    this._waypoints[0].z = wz;
    this._waypointCount = 1;
    this._waypointIdx = 0;
    this.repathCount += 1;
  }

  // -------------------------------------------------------------------------
  // Perch Selection, Transitions & Continuous Sequences
  // -------------------------------------------------------------------------
  _pickPreferredCabinPerch() {
    const p = this.park;
    const season = p?.season || 1;
    const light = p?.light || 2;
    const weather = p?.weatherChoice || 0;
    // Cold / winter / night / rainy night -> cozy hearth bed!
    if (season === 4 || light === 4 || weather === 4) return 'hearthBed';
    // Rainy daytime / dusk -> watch rain from East windowsill!
    if (weather === 3) return 'eastSill';
    if (weather === 5) return 'neSill';
    // Daytime sunny -> prefers sunny East windowsill (dusk alternates West/East sill)
    if (light === 3) return 'westSill';
    return 'eastSill';
  }

  _getValidActivePerch() {
    if (!this.activePerch || !this.motion) return null;
    const pr = CABIN_PERCHES[this.activePerch];
    if (!pr) {
      this.activePerch = null;
      return null;
    }
    const hut = dwellings.hut;
    const d = Math.hypot(this.motion.x - (hut.x + pr.local[0]), this.motion.z - (hut.z + pr.local[2]));
    if (d > 1.25) {
      this.activePerch = null;
      return null;
    }
    return pr;
  }

  teleportTo(wx, wy, wz, yaw = 0, state = CAT_STATES.SIT) {
    if (!this.motion) return false;
    this.activePerch = null;
    this.targetPerch = null;
    this._waypointCount = 0;
    this._waypointIdx = 0;
    const y = Number.isFinite(wy) ? wy : this._sampleSurfaceY(wx, wz);
    this.motion.setPoseImmediate(wx, y, wz, yaw, state);
    this._updateHitbox();
    return true;
  }

  _snapToPerch(perchId) {
    const pr = CABIN_PERCHES[perchId] || CABIN_PERCHES.hearthBed;
    const hut = dwellings.hut;
    const wx = hut.x + pr.local[0];
    const wy = hut.y + pr.local[1];
    const wz = hut.z + pr.local[2];
    this.activePerch = pr.id;
    this.targetPerch = null;
    this._waypointCount = 0;
    this._waypointIdx = 0;
    const restState = (pr.surface === 'windowsill' && (this.park?.weatherChoice === 3 || this.park?.weatherChoice === 5))
      ? CAT_STATES.WATCH_RAIN
      : pr.restState;
    this.motion?.setPoseImmediate(wx, wy, wz, pr.yaw, restState);
  }

  goToPerch(perchId) {
    if (!this.isEffectivelyActive() || !this.motion) return false;
    const pr = CABIN_PERCHES[perchId];
    if (!pr) return false;
    const curPerch = this._getValidActivePerch();
    if (curPerch && curPerch.id === perchId && this._waypointCount === 0 && !this.motion.jumpArc.active) {
      this.targetPerch = null;
      return true;
    }
    this.targetPerch = perchId;
    this._roamTimer = 0;
    const hut = dwellings.hut;

    // If currently sleeping, gracefully wake -> stretch -> stepDown -> walk -> target!
    if (this.motion.state === CAT_STATES.SLEEP) {
      this.motion.setState(CAT_STATES.WAKE);
      return true;
    }

    // If currently perched on an elevated surface (hearth bed or windowsill), step down first!
    if (curPerch && curPerch.elevated && !this.motion.jumpArc.active) {
      const tx = hut.x + curPerch.takeoffLocal[0];
      const ty = hut.y + curPerch.takeoffLocal[1];
      const tz = hut.z + curPerch.takeoffLocal[2];
      this.activePerch = null;
      this.motion.startJump({
        kind: CAT_STATES.STEP_DOWN,
        toX: tx, toY: ty, toZ: tz,
        apexLift: curPerch.surface === 'windowsill' ? 0.16 : 0.14,
        duration: curPerch.surface === 'windowsill' ? 0.62 : 0.52,
        nextState: CAT_STATES.WALK,
        onComplete: () => {
          this._routeToPerchTakeoff(perchId);
        }
      });
      return true;
    }

    this._routeToPerchTakeoff(perchId);
    return true;
  }

  _routeToPerchTakeoff(perchId) {
    const pr = CABIN_PERCHES[perchId];
    if (!pr || !this.motion) return;
    const hut = dwellings.hut;
    const lx = this.motion.x - hut.x;
    const lz = this.motion.z - hut.z;
    if (this._isOnPorchOrCabin(this.motion.x, this.motion.z)) {
      this._planCabinWaypoints(lx, lz, pr.takeoffLocal[0], pr.takeoffLocal[2]);
    } else {
      // Coming back from outdoors -> route to front stairs first
      this._setSingleWaypoint(hut.x, hut.z + 7.65);
    }
    if (this.motion.state !== CAT_STATES.WALK && this.motion.state !== CAT_STATES.TROT) {
      this.motion.setState(CAT_STATES.WALK);
    }
  }

  // -------------------------------------------------------------------------
  // Yielding (ModeHub, Flight, Teleport, Break Reminder, Academy Waiting Perch)
  // -------------------------------------------------------------------------
  parkAtWaitSpot(spot, reason = 'academy-read') {
    this._externalWaitSpot = spot || null;
    this._externalWaitReason = reason || 'academy-read';
    this.yielding = true;
    this.yieldReason = this._externalWaitReason;
    const lm = typeof reason === 'string' ? (/^(?:mode:|leisure-)(boat|fish|bike)$/.exec(reason)) : null;
    this._waitPerch = lm ? ('leisureWait:' + lm[1]) : 'academyWait';
    if (!this.isEffectivelyActive() || !this.motion) return false;
    if (!spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.z)) {
      this._waypointCount = 0;
      this.targetPerch = null;
      if (!this.motion.jumpArc.active) this.motion.setState(CAT_STATES.SIT);
      return true;
    }
    const targetY = Number.isFinite(spot.y) ? spot.y : this._sampleSurfaceY(spot.x, spot.z);
    const targetYaw = Number.isFinite(spot.yaw) ? spot.yaw : 0.72;
    const catInHut = this._isInsideCabin(this.motion.x, this.motion.z);
    const dist = Math.hypot(this.motion.x - spot.x, this.motion.z - spot.z);
    this.activePerch = null;
    this.targetPerch = null;
    if (catInHut || dist > 10.0 || this.park?.soft) {
      this.teleportTo(spot.x, targetY, spot.z, targetYaw, CAT_STATES.SIT);
      return true;
    }
    if (dist <= 0.75) {
      this._waypointCount = 0;
      this._waypointIdx = 0;
      this.motion.yaw = targetYaw;
      if (!this.motion.jumpArc.active) this.motion.setState(CAT_STATES.SIT);
      return true;
    }
    if (spot.approach && Number.isFinite(spot.approach.x) && Number.isFinite(spot.approach.z) && dist > 1.8) {
      this._waypoints[0].x = spot.approach.x;
      this._waypoints[0].z = spot.approach.z;
      this._waypoints[1].x = spot.x;
      this._waypoints[1].z = spot.z;
      this._waypointCount = 2;
      this._waypointIdx = 0;
    } else {
      this._setSingleWaypoint(spot.x, spot.z);
    }
    if (!this.motion.jumpArc.active && this.motion.state !== CAT_STATES.WALK && this.motion.state !== CAT_STATES.TROT) {
      this.motion.setState(CAT_STATES.WALK);
    }
    return true;
  }

  clearWaitSpot(reason = 'academy-read') {
    if (this._externalWaitSpot && (!reason || this._externalWaitReason === reason || (reason === 'leisure' && this._waitPerch && this._waitPerch.startsWith('leisureWait:')))) {
      this._externalWaitSpot = null;
      this._externalWaitReason = '';
      if (this._waitPerch === 'academyWait' || (this._waitPerch && this._waitPerch.startsWith('leisureWait:'))) this._exitYield();
      return true;
    }
    return false;
  }

  _enterYield(reason) {
    this.stopWalk('yield');
    if ((reason === 'mode:read' || reason === 'academy-read') && typeof this.park?.shanshui?.getPetWaitSpot === 'function') {
      const waitSpot = this.park.shanshui.getPetWaitSpot();
      if (waitSpot) {
        this.parkAtWaitSpot(waitSpot, reason);
        return;
      }
    }
    const leisureMatch = typeof reason === 'string' ? (/^(?:mode:|leisure-)(boat|fish|bike)$/.exec(reason)) : null;
    if (leisureMatch) {
      const waitSpot = getLeisurePetWaitSpot(leisureMatch[1], this.park);
      if (waitSpot) {
        this.parkAtWaitSpot(waitSpot, reason);
        return;
      }
    }
    this.yielding = true;
    this.yieldReason = reason || 'yield';
    if (!this.isEffectivelyActive() || !this.motion) return;
    const hut = dwellings.hut;
    const inHut = this.park?.room === 'hut' || this._isInsideCabin(this.motion.x, this.motion.z);
    if (inHut) {
      // Yield center of cabin & study desk cleanly to hearthBed or eastSill
      if (!this.activePerch || !CABIN_PERCHES[this.activePerch]?.elevated) {
        this.goToPerch('hearthBed');
      }
      this._waitPerch = this.activePerch || 'hearthBed';
    } else if (Math.hypot(this.motion.x - hut.x, this.motion.z - hut.z) < 16) {
      this.goToPerch('porchWait');
      this._waitPerch = 'porchWait';
    } else {
      // Outdoors: sit safely where grounded (never float or follow into mid-air!)
      this._waypointCount = 0;
      this.targetPerch = null;
      this._waitPerch = 'landingWait';
      if (!this.motion.jumpArc.active) {
        this.motion.setState(CAT_STATES.SIT);
      }
    }
  }

  _exitYield() {
    if (!this.yielding) return;
    const wasLeisureWait = !!(this._waitPerch && this._waitPerch.startsWith('leisureWait:'));
    this.yielding = false;
    this.yieldReason = '';
    this._waitPerch = null;
    this._externalWaitSpot = null;
    this._externalWaitReason = '';
    this._repathAccum = 1.0;
    // After boating / angling / cycling exits to dry land, smoothly recover behind player if far away (never cross water!)
    if (wasLeisureWait && this.isEffectivelyActive() && this.motion && this.park && !this.park.indoor && !this.park.flight?.active && !this.park.skyPlace) {
      const dist = Math.hypot((this.park.x || 0) - this.motion.x, (this.park.z || 0) - this.motion.z);
      if (dist > 12.0) {
        this._handleLandingRecovery(this.park.x || 0, this.park.z || 0, this.park.yaw || 0);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Main Per-Frame Update (Fixed 60 Hz Sub-Step -> Identical 15/30/60 fps Trajectories!)
  // -------------------------------------------------------------------------
  update(t, dt) {
    if (!this.isEffectivelyActive() || !this.motion || !this.rig) return;
    const p = this.park;
    if (!p) return;

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.12);
    if(this.walkState && (p._warpSeq!==this.walkState.seq||p.flight?.active||p.skyPlace||
      p.weekTour||p.mode!=='free'&&this.walkState.phase!=='arriving'||p.leisure?.activeMode||
      this.walkState.phase!=='arriving'&&Math.hypot(p.x-this.motion.x,p.z-this.motion.z)>12)){
      this.stopWalk('interrupt');
    }

    // Sync low-quality LOD changes dynamically
    const lowQ = p.quality === 1;
    if (this.rig.lowQuality !== lowQ) {
      this.rig.setLowQuality(lowQ);
    }

    // Track traveler velocity, flight takeoff/landing, and long-range teleports
    const px = p.x || 0, py = p.y || 0, pz = p.z || 0, pyaw = p.yaw || 0;
    const isFlying = !!(p.flight?.active || p.skyPlace);

    if (Number.isFinite(this._playerPrevX) && safeDt > 1e-4) {
      const jumpDist = Math.hypot(px - this._playerPrevX, pz - this._playerPrevZ);
      if (jumpDist > 16.0 && !isFlying) {
        this._handleTeleportRecovery(px, pz, pyaw);
      } else {
        this._playerSpeed = jumpDist / safeDt;
      }
    }
    this._playerPrevX = px;
    this._playerPrevZ = pz;

    if (isFlying && !this._wasFlying) {
      this._wasFlying = true;
      this._enterYield('flight');
    } else if (!isFlying && this._wasFlying) {
      this._wasFlying = false;
      this._exitYield();
      this._handleLandingRecovery(px, pz, pyaw);
    }

    // 旅人已飞远、地面的伙伴安静等候时，暂缓不可见的耳尾、足底和寻路更新。
    // 不累计离屏期间的积分，回到近处后从原姿势继续。
    if(isFlying && !this.panelOpen && this.yielding && !this.motion.jumpArc.active &&
        Math.hypot(px-this.motion.x,pz-this.motion.z)>48 && !this._waypointCount && !this.targetPerch){
      this._simAccum=0;
      return;
    }
    const FIXED_STEP = 1 / 60;
    if (safeDt <= 0) {
      this._stepSimulationTick(0, px, py, pz, pyaw, isFlying);
    } else {
      this._simAccum += safeDt;
      let steps = 0;
      while (this._simAccum >= FIXED_STEP - 1e-7 && steps < 8) {
        this._stepSimulationTick(FIXED_STEP, px, py, pz, pyaw, isFlying);
        this._simAccum = Math.max(0, this._simAccum - FIXED_STEP);
        steps++;
      }
      if (steps === 0 && this._simAccum > 0) {
        this._stepSimulationTick(this._simAccum, px, py, pz, pyaw, isFlying);
        this._simAccum = 0;
      }
    }

    // Sync legacy park.catWorldPos so existing delight/emote helpers always know exact cat position!
    if (!p.catWorldPos) p.catWorldPos = { x: this.motion.x, y: this.motion.y + 0.30, z: this.motion.z };
    else {
      p.catWorldPos.x = this.motion.x;
      p.catWorldPos.y = this.motion.y + 0.30;
      p.catWorldPos.z = this.motion.z;
    }

    this._updateHitbox();

    // 橘猫可能已经从窗台跃下，只更新字幕，别重画整个抽屉。
    if (this.panelOpen && this._activityLabel && t >= (this._activityRefreshAt || 0)) {
      this._activityRefreshAt = t + 0.35;
      const next = this._activitySubtitle();
      if (this._activityLabel.textContent !== next) this._activityLabel.textContent = next;
    }
    const distToPlayer = Math.hypot(px - this.motion.x, pz - this.motion.z);
    if (distToPlayer < 4.5 && !isFlying) {
      this._recordCatObservationIfNeeded();
    }
  }

  _stepSimulationTick(stepDt, px, py, pz, pyaw, isFlying) {
    const p = this.park;
    if (this._playerSpeed < 0.08) this._playerStoppedDur += stepDt;
    else this._playerStoppedDur = 0;

    if (this._teleportSettleTimer > 0) {
      this._teleportSettleTimer = Math.max(0, this._teleportSettleTimer - stepDt);
    }
    if (this._petCooldown > 0) this._petCooldown = Math.max(0, this._petCooldown - stepDt);

    if (this._petTimer > 0) {
      this._petTimer -= stepDt;
      if (this._petTimer <= 0 && this.motion.state === CAT_STATES.PET_REACT) {
        const curPerch = this._getValidActivePerch();
        if (this._waypointIdx < this._waypointCount) {
          this.motion.setState(CAT_STATES.WALK);
        } else {
          const restore = curPerch ? curPerch.restState : CAT_STATES.SIT;
          this.motion.setState(restore);
        }
      }
    }

    this._stepWakeStretchSequence();

    if (!this.motion.jumpArc.active && this.motion.state !== CAT_STATES.PET_REACT && this.motion.state !== CAT_STATES.WAKE && this.motion.state !== CAT_STATES.STRETCH) {
      this._stepBehaviorAndNavigation(stepDt, px, py, pz, pyaw, isFlying);
    }

    this._updateHeadLookTarget(px, py, pz);

    const catIndoor = this._isInsideCabin(this.motion.x, this.motion.z);
    const curPerch = this._getValidActivePerch();
    const moveOut = this._computeMovementCommand(stepDt, px, pz, pyaw, catIndoor);
    moveOut.indoor = catIndoor;
    moveOut.lightTier = p?.light || 2;
    moveOut.soft = !!p?.soft;
    moveOut.wallSideHint = curPerch ? curPerch.wallSideHint : 0;

    this.motion.step(stepDt, moveOut);
  }

  _stepWakeStretchSequence() {
    const st = this.motion.state;
    if (st === CAT_STATES.WAKE && this.motion.stateTime >= 0.90) {
      // Continuous wake -> stretch transition!
      this.motion.setState(CAT_STATES.STRETCH);
      return;
    }
    if (st === CAT_STATES.STRETCH && this.motion.stateTime >= 1.65) {
      const destPerch = this.targetPerch;
      const curPerch = this._getValidActivePerch();
      const hut = dwellings.hut;
      if (curPerch && curPerch.elevated && (destPerch || this._pendingCall || this.prefs.mode === 'follow')) {
        // Step down gracefully from hearth bed / windowsill onto cabin floor!
        this.activePerch = null;
        this.motion.startJump({
          kind: CAT_STATES.STEP_DOWN,
          toX: hut.x + curPerch.takeoffLocal[0],
          toY: hut.y + curPerch.takeoffLocal[1],
          toZ: hut.z + curPerch.takeoffLocal[2],
          apexLift: 0.14,
          duration: 0.54,
          nextState: CAT_STATES.WALK,
          onComplete: () => {
            if (destPerch) this._routeToPerchTakeoff(destPerch);
            else this._repathAccum = 1.0;
          }
        });
      } else {
        this.motion.setState(CAT_STATES.IDLE);
      }
    }
  }

  _stepBehaviorAndNavigation(dt, px, py, pz, pyaw, isFlying) {
    if(this.walkState)return;
    const m = this.motion;
    const hut = dwellings.hut;
    const playerInHut = this.park?.room === 'hut';
    const catInHut = this._isInsideCabin(m.x, m.z);
    const mode = this.prefs.mode;

    // 1. ModeHub / Flight Yielding: stay settled at waiting perch
    if (this.yielding || isFlying) {
      if (this._waypointCount === 0 && !this.targetPerch) {
        if (m.state !== CAT_STATES.SLEEP && m.state !== CAT_STATES.SIT && m.state !== CAT_STATES.WATCH_RAIN) {
          m.setState(this.activePerch === 'hearthBed' ? CAT_STATES.SLEEP : CAT_STATES.SIT);
        }
      }
      return;
    }

    // 2. Bed Mode (`回窝`)
    if (mode === 'bed' && !this._pendingCall) {
      if (this.activePerch === 'hearthBed' && !this.targetPerch) {
        if (m.state !== CAT_STATES.SLEEP) m.setState(CAT_STATES.SLEEP);
        return;
      }
      if (this.targetPerch !== 'hearthBed') {
        this.goToPerch('hearthBed');
      }
      return;
    }

    // 3. Roam Mode (`自己玩`) inside cabin or near porch (when not called)
    if (mode === 'roam' && !this._pendingCall) {
      if (playerInHut || catInHut || Math.hypot(m.x - hut.x, m.z - hut.z) < 18) {
        if (!this.targetPerch && this._waypointCount === 0) {
          this._roamTimer += dt;
        }
        // “自己玩”随天气换栖息点。连续试切预设时只跟随最终选择，不打断正在进行的跳跃或呼唤。
        const climate = (this.park.weatherChoice||0) + 10*(this.park.light||2) + 100*(this.park.season||1);
        if (Number.isFinite(climate) && climate !== this._perchWeather) {
          this._perchWeather = climate;
          this._weatherHeld = 0;
          this._perchRefresh = true;
        }
        this._weatherHeld += dt;
        if (this._perchRefresh && this._weatherHeld >= 2.5 && this._roamTimer >= 3.5 &&
            !this.targetPerch && !this._waypointCount && !m.jumpArc.active) {
          this._perchRefresh = false;
          this._roamTimer = 0;
          this._roamStage = 0;
          this.goToPerch(this._pickPreferredCabinPerch());
          return;
        }
        const distPlayer = Math.hypot(px - m.x, pz - m.z);
        // Glance/wake gently when traveler approaches sleeping cat
        if (m.state === CAT_STATES.SLEEP && distPlayer < 2.2 && !this._perchRefresh && this._roamTimer >= 6) {
          const destination=this._pickPreferredCabinPerch();
          if (destination !== this.activePerch) this.goToPerch(destination);
          return;
        }
        // Periodic calm perch routine (prefer sunny eastSill in daytime, watchRain in rain, hearthBed in winter/night)
        if (!this.targetPerch && this._waypointCount === 0 && !this._perchRefresh && this._roamTimer >= 22.0) {
          this._roamTimer = 0;
          this._roamStage = (this._roamStage + 1) % 3;
          const pref = this._pickPreferredCabinPerch();
          let nextPerch = pref;
          if (this._roamStage === 1 && pref === 'eastSill' && this.park.weatherChoice !== 3) nextPerch = 'hearthRug';
          else if (this._roamStage === 2 && pref === 'eastSill' && (this.park?.weatherChoice !== 3)) nextPerch = 'hearthBed';
          if (nextPerch !== this.activePerch) {
            this.goToPerch(nextPerch);
          }
        }
        return;
      }
    }

    // 4. Follow Mode (`陪我`) OR Active Call (`呼唤`) — Rate-Limited Repath (>= 0.25s!)
    this._repathAccum += dt;
    if (this._repathAccum < 0.25) return;
    this._repathAccum = 0;

    // Wake & step down from any elevated perch before following
    if (m.state === CAT_STATES.SLEEP) {
      m.setState(CAT_STATES.WAKE);
      return;
    }
    const curPerch = this._getValidActivePerch();
    if (curPerch && curPerch.elevated) {
      this.activePerch = null;
      m.startJump({
        kind: CAT_STATES.STEP_DOWN,
        toX: hut.x + curPerch.takeoffLocal[0],
        toY: hut.y + curPerch.takeoffLocal[1],
        toZ: hut.z + curPerch.takeoffLocal[2],
        apexLift: 0.16,
        duration: 0.56,
        nextState: CAT_STATES.WALK
      });
      return;
    }

    // Compute follow / call destination
    const distToPlayer = Math.hypot(px - m.x, pz - m.z);
    this.singleFile = this._isNarrowPassage(px, pz) || this._isNarrowPassage(m.x, m.z);

    // If traveler is inside cabin and cat is inside cabin (or porch)
    if (playerInHut) {
      const pLx = px - hut.x, pLz = pz - hut.z;
      // Never block doorway if player is standing right in doorway!
      if (Math.abs(pLx) < 0.95 && pLz > 3.1) {
        const lastWp = this._waypointIdx < this._waypointCount ? this._waypoints[this._waypointCount - 1] : null;
        if (!lastWp || Math.hypot(lastWp.x - hut.x, lastWp.z - (hut.z + 2.35)) > 0.45) {
          this._planCabinWaypoints(m.x - hut.x, m.z - hut.z, 0.0, 2.35);
        }
        return;
      }
      if (distToPlayer < 1.35 && !this._pendingCall) {
        this._waypointCount = 0;
        return;
      }
      // Pick safe reachable offset near player inside cabin
      const goal = this._pickFollowOffset(px, pz, pyaw, true);
      if (this._isOnPorchOrCabin(m.x, m.z)) {
        const lastWp = this._waypointIdx < this._waypointCount ? this._waypoints[this._waypointCount - 1] : null;
        if (!lastWp || Math.hypot(lastWp.x - goal.x, lastWp.z - goal.z) > 0.45) {
          this._planCabinWaypoints(m.x - hut.x, m.z - hut.z, goal.x - hut.x, goal.z - hut.z);
        }
      } else {
        this._setSingleWaypoint(hut.x, hut.z + 7.65);
      }
      return;
    }

    // Traveler is OUTDOORS:
    // If cat is inside cabin or on raised porch (clear of railings -> route via doorway & front stairs!)
    const catOnPorch = this._isOnPorchOrCabin(m.x, m.z) && (m.z - hut.z) < 7.15;
    if (catInHut || (catOnPorch && !this._isOnPorchOrCabin(px, pz))) {
      this.singleFile = true;
      const stairX = hut.x, stairZ = hut.z + 7.65;
      const lastWp = this._waypointIdx < this._waypointCount ? this._waypoints[this._waypointCount - 1] : null;
      if (!lastWp || Math.hypot(lastWp.x - stairX, lastWp.z - stairZ) > 0.5) {
        this._planCabinWaypoints(m.x - hut.x, m.z - hut.z, 0.0, 7.65);
      }
      return;
    }

    // Both outdoors: if cat was left way behind (> 28m, e.g. sprint/fast travel), quietly relocate behind camera
    if (distToPlayer > 28.0 && this._teleportSettleTimer <= 0) {
      const safe = this._findSafeOutdoorRecoveryPoint(px, pz, pyaw, true);
      m.setPoseImmediate(safe.x, safe.y, safe.z, pyaw, CAT_STATES.WALK);
      this.activePerch = null;
      this._waypointCount = 0;
      return;
    }

    const goal = this._pickFollowOffset(px, pz, pyaw, false);
    const goalDist = Math.hypot(goal.x - m.x, goal.z - m.z);
    const deadband = (m.state === CAT_STATES.SIT || this._playerStoppedDur > 0.6) ? 0.58 : 0.26;
    if (goalDist < deadband && !this._pendingCall) {
      this._waypointCount = 0;
      return;
    }
    this._setSingleWaypoint(goal.x, goal.z);
  }

  _pickFollowOffset(px, pz, pyaw, insideCabin) {
    const fwdX = Math.sin(pyaw), fwdZ = -Math.cos(pyaw);
    const rightX = Math.cos(pyaw), rightZ = Math.sin(pyaw);

    // Narrow bridge or doorway -> strict single-file centerline behind traveler!
    if (this.singleFile) {
      const backDist = 1.75;
      let tx = px - fwdX * backDist;
      const tz = pz - fwdZ * backDist;
      tx = mix(tx, this._narrowCenterlineX(tx, tz), 0.72);
      if (this.isPointReachable(tx, tz, insideCabin)) return { x: tx, z: tz };
    }

    // Standard follow: ~1.60m behind, 0.65m side offset (try right then left then center)
    const candidates = this._pendingCall
      ? [[0.35, 1.15], [0.35, -1.15], [-1.15, 0.75], [-1.15, -0.75]]
      : [[-1.60, 0.65], [-1.60, -0.65], [-1.85, 0.0], [-1.25, 0.95], [-1.25, -0.95]];

    for (let i = 0; i < candidates.length; i++) {
      const back = candidates[i][0], side = candidates[i][1];
      const cx = px + fwdX * back + rightX * side;
      const cz = pz + fwdZ * back + rightZ * side;
      if (this.isPointReachable(cx, cz, insideCabin)) {
        return { x: cx, z: cz };
      }
    }
    return { x: this.motion.x, z: this.motion.z };
  }

  _computeMovementCommand(dt, px, pz, pyaw, catIndoor) {
    const out = this._moveCmd || (this._moveCmd = {
      moveSpeed: 0,
      targetYaw: 0,
      integratePosition: true,
      canMove: (nx, nz) => this.isPointReachable(nx, nz, true),
      indoor: true,
      lightTier: 2,
      soft: false,
      wallSideHint: 0
    });

    const m = this.motion;
    if (m.jumpArc.active || m.state === CAT_STATES.SLEEP || m.state === CAT_STATES.WAKE || m.state === CAT_STATES.STRETCH || m.state === CAT_STATES.PET_REACT) {
      out.moveSpeed = 0;
      out.targetYaw = NaN;
      return out;
    }

    if(this.walkState&&this.walkState.phase!=='arriving')return this._walkCommand(out,dt,px,pz);
    // 1. Personal space & player-facing polite pause/yield (ZERO player pushing!)
    const dxP = m.x - px, dzP = m.z - pz;
    const distP = Math.hypot(dxP, dzP);
    const pFwdX = Math.sin(pyaw), pFwdZ = -Math.cos(pyaw);
    const dotFacingCat = distP > 1e-4 ? ((dxP / distP) * pFwdX + (dzP / distP) * pFwdZ) : 0;
    const approachingPlayer = dotFacingCat > 0.58 && this._playerSpeed > 0.12;
    const yieldRadius = approachingPlayer ? 1.35 : 1.04;

    if (distP < yieldRadius && !this.targetPerch) {
      // Player walked toward cat -> sidestep cleanly aside (or smoothly ahead along narrow bridge/doorway), NEVER push!
      const pRightX = Math.cos(pyaw), pRightZ = Math.sin(pyaw);
      const sideSign = (dxP * pRightX + dzP * pRightZ) >= 0 ? 1 : -1;
      const awayX = distP > 1e-4 ? dxP / distP : pFwdX;
      const awayZ = distP > 1e-4 ? dzP / distP : pFwdZ;
      const yieldCandidates = [
        [m.x + pRightX * sideSign * 0.75 + awayX * 0.55, m.z + pRightZ * sideSign * 0.75 + awayZ * 0.55],
        [m.x - pRightX * sideSign * 0.75 + awayX * 0.55, m.z - pRightZ * sideSign * 0.75 + awayZ * 0.55],
        [m.x + pRightX * sideSign * 0.80, m.z + pRightZ * sideSign * 0.80],
        [this.singleFile ? this._narrowCenterlineX(m.x + awayX * 1.1, m.z + awayZ * 1.1) : (m.x + awayX * 1.1), m.z + awayZ * 1.1]
      ];
      for (let yi = 0; yi < yieldCandidates.length; yi++) {
        const sx = yieldCandidates[yi][0], sz = yieldCandidates[yi][1];
        if (this.isPointReachable(sx, sz, true)) {
          const wantSpd = approachingPlayer ? Math.max(1.25, this._playerSpeed + 0.35) : 0.92;
          out.moveSpeed = clamp(wantSpd, 0.85, 1.85);
          out.targetYaw = Math.atan2(sx - m.x, -(sz - m.z));
          const targetSt = out.moveSpeed > 1.45 ? CAT_STATES.TROT : CAT_STATES.WALK;
          if (m.state !== targetSt) m.setState(targetSt);
          return out;
        }
      }
    }

    if (distP < 1.65 && approachingPlayer && !this.targetPerch) {
      // Player turned toward cat while moving -> pause politely first so we never crowd!
      out.moveSpeed = 0;
      out.targetYaw = Math.atan2(px - m.x, -(pz - m.z));
      if (m.state === CAT_STATES.WALK || m.state === CAT_STATES.TROT) m.setState(CAT_STATES.IDLE);
      return out;
    }

    // 2. Follow current waypoint chain
    if (this._waypointIdx < this._waypointCount) {
      const wp = this._waypoints[this._waypointIdx];
      let dx = wp.x - m.x, dz = wp.z - m.z;
      let dist = Math.hypot(dx, dz);

      const reachTol = this._waypointIdx < this._waypointCount - 1 ? 0.24 : 0.18;
      if (dist <= reachTol) {
        this._waypointIdx++;
        if (this._waypointIdx >= this._waypointCount) {
          this._waypointCount = 0;
          this._onWaypointsArrived();
          out.moveSpeed = 0;
          out.targetYaw = NaN;
          return out;
        }
        const nextWp = this._waypoints[this._waypointIdx];
        dx = nextWp.x - m.x;
        dz = nextWp.z - m.z;
        dist = Math.hypot(dx, dz);
      }

      // Compute obstacle avoidance nudge outdoors (trees, walls, water)
      let dirX = dist > 1e-4 ? dx / dist : 0;
      let dirZ = dist > 1e-4 ? dz / dist : -1;
      if (!catIndoor) {
        const probeX = m.x + dirX * 0.55;
        const probeZ = m.z + dirZ * 0.55;
        if (!this.isPointReachable(probeX, probeZ, true)) {
          // Try slight ±35° / ±65° steer around obstacle
          const baseAng = Math.atan2(dirX, -dirZ);
          const tries = [0.6, -0.6, 1.15, -1.15];
          for (let ti = 0; ti < tries.length; ti++) {
            const ang = baseAng + tries[ti];
            const tx = m.x + Math.sin(ang) * 0.55;
            const tz = m.z - Math.cos(ang) * 0.55;
            if (this.isPointReachable(tx, tz, true)) {
              dirX = Math.sin(ang);
              dirZ = -Math.cos(ang);
              break;
            }
          }
        }
      }

      const desiredYaw = Math.atan2(dirX, -dirZ);
      const yawErr = Math.abs(wrapAngle(desiredYaw - m.yaw));
      const remTotal = dist + (this._waypointCount - 1 - this._waypointIdx) * 1.1;

      // Choose calm walk vs brisk trot (slow down smoothly during sharp turns or final approach)
      const wantTrot = !catIndoor && !this.singleFile && (remTotal > 4.2 || (this._pendingCall && remTotal > 2.2));
      const baseSpeed = wantTrot ? 2.15 : (catIndoor ? 0.92 : 1.18);
      const turnSlow = clamp(1 - yawErr * 0.42, 0.35, 1.0);
      const approachSlow = smooth(0.08, 0.72, remTotal);
      out.moveSpeed = baseSpeed * turnSlow * approachSlow;
      out.targetYaw = desiredYaw;

      const targetLocoState = wantTrot ? CAT_STATES.TROT : CAT_STATES.WALK;
      if (m.state !== targetLocoState && m.state !== CAT_STATES.RETURN_BED) {
        m.setState(targetLocoState);
      }
      return out;
    }

    // 3. Arrived / Stationary: player stopped -> glance & settle smoothly into sit!
    out.moveSpeed = 0;
    if (this._pendingCall && distP < 2.2) {
      this._pendingCall = false;
    }
    if (this.activePerch) {
      const pr = CABIN_PERCHES[this.activePerch];
      out.targetYaw = pr ? pr.yaw : NaN;
    } else if (distP < 3.5) {
      out.targetYaw = Math.atan2(px - m.x, -(pz - m.z));
      if (this._playerStoppedDur > 1.15 && m.state !== CAT_STATES.SIT) {
        m.setState(CAT_STATES.SIT);
      } else if (m.state === CAT_STATES.WALK || m.state === CAT_STATES.TROT) {
        m.setState(CAT_STATES.IDLE);
      }
    } else {
      out.targetYaw = NaN;
      if (m.state === CAT_STATES.WALK || m.state === CAT_STATES.TROT) {
        m.setState(CAT_STATES.SIT);
      }
    }
    return out;
  }

  _onWaypointsArrived() {
    const m = this.motion;
    const hut = dwellings.hut;
    if (this.targetPerch) {
      const perchId = this.targetPerch;
      const pr = CABIN_PERCHES[perchId];
      this.targetPerch = null;
      if (!pr) return;

      // If we just arrived at porch stairs from outdoors, continue indoors to perch takeoff!
      // 门前台阶底部在门廊范围以外，仍须先穿过门洞，不能从台阶外直接跳上窗台。
      if (Math.hypot(m.x - (hut.x + pr.takeoffLocal[0]), m.z - (hut.z + pr.takeoffLocal[2])) > 0.65) {
        this.targetPerch=perchId;
        this._planCabinWaypoints(m.x-hut.x,m.z-hut.z,pr.takeoffLocal[0],pr.takeoffLocal[2]);
        return;
      }

      if (pr.elevated) {
        // Parabolic hop onto windowsill (`jumpSill`) or step onto hearth bed (`returnBed`)!
        const isSill = pr.surface === 'windowsill';
        const weather = this.park?.weatherChoice || 0;
        const restState = isSill
          ? ((weather === 3 || weather === 5 || this.park?.light <= 3) ? CAT_STATES.WATCH_RAIN : CAT_STATES.SIT)
          : pr.restState;
        m.startJump({
          kind: isSill ? CAT_STATES.JUMP_SILL : CAT_STATES.RETURN_BED,
          toX: hut.x + pr.local[0],
          toY: hut.y + pr.local[1],
          toZ: hut.z + pr.local[2],
          toYaw: pr.yaw,
          apexLift: isSill ? 0.30 : 0.16,
          duration: isSill ? 0.84 : 0.58,
          nextState: restState,
          onComplete: () => {
            this.activePerch = pr.id;
            this._roamTimer = 0;
          }
        });
      } else {
        this.activePerch = pr.id;
        this._roamTimer = 0;
        m.setState(pr.restState);
      }
      return;
    }

    // Arrived at follow / call goal
    this._pendingCall = false;
    m.setState(this._playerStoppedDur > 0.8 ? CAT_STATES.SIT : CAT_STATES.IDLE);
  }

  _updateHeadLookTarget(px, py, pz) {
    const m = this.motion;
    if (!m || m.state === CAT_STATES.SLEEP) {
      m?.clearLookTarget();
      return;
    }
    const dist = Math.hypot(px - m.x, pz - m.z);
    const curPerch = this._getValidActivePerch();
    if (m.state === CAT_STATES.WATCH_RAIN && curPerch && curPerch.surface === 'windowsill') {
      // Look gently diagonally out & upward at rain / forest canopy outside window (never clipping glass!)
      const hut = dwellings.hut;
      if (dist < 2.2) {
        m.setLookTarget(px, py - 0.15, pz);
      } else if (curPerch.id === 'eastSill') {
        const rain=this.park?.weatherChoice===3&&!this.park?.soft;
        const t=m.stateTime;
        m.setLookTarget(hut.x + 8.0, hut.y + 2.8 + (rain ? .58*Math.sin(t*1.7) : 0), hut.z - 4.2 + (rain ? 1.1*Math.sin(t*.73) : 0));
      } else if (curPerch.id === 'neSill') {
        m.setLookTarget(hut.x + 5.6, hut.y + 2.7, hut.z - 8.2);
      } else if (curPerch.id === 'westSill') {
        m.setLookTarget(hut.x - 8.0, hut.y + 2.8, hut.z - 3.6);
      }
      return;
    }
    // 小猫歇脚时，偶尔被附近的山雀或松鼠吸引。只缓存短暂的注视位置，不保留区块对象。
    if(!this.park.soft && !this.yielding && !this.walkState && !this._pendingCall &&
      dist>2 && (m.state===CAT_STATES.SIT || m.state===CAT_STATES.IDLE)){
      if(m.elapsed>=this._interestAt){
        this._interestAt=m.elapsed+5.8+this._rand()*3.5;
        const actors=this.park._wildlifeActors;
        let best=9;
        if(actors)for(const list of [actors.chickadees,actors.squirrels]){
          if(!list)continue;
          for(const a of list){
            if(!a?.node?.visible||a.visible===false)continue;
            const pos=a.pos||a.node.position,dx=pos.x-m.x,dz=pos.z-m.z;
            const distance=Math.hypot(dx,dz);
            if(distance<best&&Math.abs(wrapAngle(Math.atan2(dx,-dz)-m.yaw))<1.42){
              this._interestPoint.set(pos.x,pos.y+.15,pos.z);best=distance;
              this._watchUntil=m.elapsed+1.9;
            }
          }
        }
      }
      if(m.elapsed<this._watchUntil){
        const q=this._interestPoint;m.setLookTarget(q.x,q.y,q.z);return;
      }
    }
    if (dist < 5.5) {
      m.setLookTarget(px, py - 0.18, pz);
    } else {
      m.clearLookTarget();
    }
  }

  _handleLandingRecovery(px, pz, pyaw) {
    if (!this.isEffectivelyActive() || !this.motion) return;
    const dist = Math.hypot(px - this.motion.x, pz - this.motion.z);
    if (dist > 14.0 && !this.park?.skyPlace) {
      const safe = this._findSafeOutdoorRecoveryPoint(px, pz, pyaw, true);
      this.activePerch = null;
      this.targetPerch = null;
      this._waypointCount = 0;
      this.motion.setPoseImmediate(safe.x, safe.y, safe.z, pyaw, CAT_STATES.SIT);
      if (this.prefs.mode === 'follow') {
        this._repathAccum = 1.0;
      }
    }
  }

  _handleTeleportRecovery(px, pz, pyaw) {
    if (!this.isEffectivelyActive() || !this.motion) return;
    this._teleportSettleTimer = 0.35;
    if (this.park?.skyPlace) {
      this._enterYield('sky-island');
      return;
    }
    if (this.park?.room === 'hut') {
      const pref = this._pickPreferredCabinPerch();
      this._snapToPerch(pref);
      return;
    }
    if (this.prefs.mode === 'bed') {
      this._snapToPerch('hearthBed');
      return;
    }
    // Ground teleport -> place cleanly on reachable ground BEHIND camera, never flashing across center!
    const safe = this._findSafeOutdoorRecoveryPoint(px, pz, pyaw, true);
    this.activePerch = null;
    this.targetPerch = null;
    this._waypointCount = 0;
    this.motion.setPoseImmediate(safe.x, safe.y, safe.z, pyaw, CAT_STATES.SIT);
    if (this.prefs.mode === 'follow') {
      this._repathAccum = 1.0;
    }
  }

  // -------------------------------------------------------------------------
  // Audio Gate, Hitbox, Petting & Observations
  // -------------------------------------------------------------------------
  _handlePawStepAudio(kind, wx, wy, wz) {
    if (!this.isSoundAllowed()) return;
    const now = this.park?.elapsed || 0;
    if (now - this._lastStepAudioAt < 0.34) return;
    // Only emit subtle close-range step sound when traveler is within 8m
    const px = this.park?.x || 0, pz = this.park?.z || 0;
    const dist = Math.hypot(px - wx, pz - wz);
    if (dist > 8.0) return;
    this._lastStepAudioAt = now;
    this._audioEventsCount += 1;
    const pyaw = this.park?.yaw || 0;
    const relAng = wrapAngle(Math.atan2(wx - px, -(wz - pz)) - pyaw);
    const pan = clamp(Math.sin(relAng) * 0.55, -0.55, 0.55);
    let cue = 'paw-outdoor';
    if (kind === 'indoor-land' || kind === 'outdoor-land') cue = 'sill-land';
    else if (kind === 'indoor-paw') cue = 'paw-indoor';
    else if (this.park?.season === 4) cue = 'paw-snow';
    const opts = { owner: 'companion', distance: dist, pan, sourceId: 'companion:step' };
    if (this.onAudio) {
      this.onAudio(cue, opts);
    } else if (this.park?.events?.animalCue) {
      this.park.events.animalCue(cue, opts);
    }
  }

  _updateHitbox() {
    if (!this.isEffectivelyActive() || !this.motion) {
      this._hits.length = 0;
      return;
    }
    const name = this.photoMasked ? '橘猫' : (this.prefs.nickname || '橘猫');
    const inHut = this._isInsideCabin(this.motion.x, this.motion.z);
    const room = inHut ? 'hut' : null;
    if (this._hits.length === 0) {
      this._hits.push({
        action: { type: 'cat', title: '轻抚' + name, room },
        point: new T.Vector3(this.motion.x, this.motion.y + 0.28, this.motion.z),
        r: 0.46
      });
    } else {
      const h = this._hits[0];
      h.action.title = '轻抚' + name;
      h.action.room = room;
      h.point.set(this.motion.x, this.motion.y + 0.28, this.motion.z);
    }
  }

  extraHits() {
    return this._hits;
  }

  handleAction(action) {
    if (!action || action.type !== 'cat') return false;
    if (!this.isEffectivelyActive()) return false;
    this.pet();
    return true;
  }

  pet() {
    if (!this.isEffectivelyActive() || !this.motion) return false;
    const p = this.park;
    if (p) {
      p.catPets = (p.catPets || 0) + 1;
      p.catUntil = (p.elapsed || 0) + 7.0;
    }
    this._petTimer = 3.8;
    if (!this.motion.jumpArc.active) {
      this.motion.setState(CAT_STATES.PET_REACT);
    }
    const head = this.motion.getHeadWorldPos(_headScratch);
    if (p && !p.soft) {
      p.delight?.burst?.(head.x, head.y + 0.14, head.z, '#ffd882', 12, {
        spread: 0.45, up: 0.85, gravity: 0.18, life: 1.5, size: 34, additive: true
      });
    }
    if (this.isSoundAllowed()) {
      const now = p?.elapsed || 0;
      if (now - this._lastPurrAudioAt >= 0.8) {
        this._lastPurrAudioAt = now;
        this._audioEventsCount += 1;
        const dist = Math.hypot((p?.x || 0) - this.motion.x, (p?.z || 0) - this.motion.z);
        const opts = { owner: 'companion', distance: dist, sourceId: 'companion:purr' };
        if (this.onAudio) this.onAudio('cat-purr', opts);
        else if (p?.events?.animalCue) p.events.animalCue('cat-purr', opts);
        else p?.events?.sfx?.('purr', p?.catPets || 1);
      }
    }
    const name = this.photoMasked ? '橘猫' : (this.prefs.nickname || '橘猫');
    const line = catResponses[((p?.catPets || 1) - 1) % catResponses.length];
    this.onNotice?.(name === '橘猫' ? line : line.replace('橘猫', name));
    this._recordCatObservationIfNeeded();
    return true;
  }

  callCompanion() {
    this.stopWalk('call');
    if (!this.isEffectivelyActive() || !this.motion) {
      this.onNotice?.('橘猫伙伴当前已隐藏，请先关闭安静模式');
      return false;
    }
    const p = this.park;
    if (p?.flight?.active || p?.skyPlace) {
      this.onNotice?.('落地后小橘就会来找你');
      return false;
    }
    this._exitYield();
    this._pendingCall = true;
    this.targetPerch = null;
    this._repathAccum = 1.0;

    // If outdoors far away (> 20m), smoothly position behind camera frustum before trotting over
    if (p && p.room !== 'hut') {
      const dist = Math.hypot(p.x - this.motion.x, p.z - this.motion.z);
      if (dist > 20.0) {
        const safe = this._findSafeOutdoorRecoveryPoint(p.x, p.z, p.yaw || 0, true);
        this.activePerch = null;
        this.motion.setPoseImmediate(safe.x, safe.y, safe.z, p.yaw || 0, CAT_STATES.TROT);
      }
    }

    if (this.sendRaw) {
      const seq = this._nextSeq();
      const cmd = buildPetCallCommand(this.session, this.prefs.revision, seq);
      if (cmd) this.sendRaw(cmd);
    }
    if (this.isSoundAllowed()) {
      this._audioEventsCount += 1;
      const dist = Math.hypot((p?.x || 0) - this.motion.x, (p?.z || 0) - this.motion.z);
      const opts = { owner: 'companion', distance: dist, sourceId: 'companion:chirp' };
      if (this.onAudio) this.onAudio('cat-chirp', opts);
      else if (p?.events?.animalCue) p.events.animalCue('cat-chirp', opts);
    }
    const name = this.photoMasked ? '橘猫' : (this.prefs.nickname || '小橘');
    this.onNotice?.(name + '听见你的呼唤，正小跑过来');
    return true;
  }

  _currentContextTags() {
    const p = this.park;
    const room = p?.room;
    let regionKey = 'valley';
    if (room === 'hut') regionKey = 'cabin';
    else if (room === 'library') regionKey = 'library';
    else if (p && this._isOnPorchOrCabin(p.x, p.z)) regionKey = 'porch';
    else {
      const rId = p?.getRegionAt?.(p.x, p.z, 0)?.id;
      regionKey = OBSERVATION_REGIONS.includes(rId) ? rId : 'valley';
    }
    const wChoice = p?.weatherChoice || 0;
    const weather = wChoice === 2 ? 'mist' : wChoice === 3 ? 'rain' : wChoice === 4 ? 'snow' : wChoice === 5 ? 'after-rain' : (p?.season === 4 ? 'snow' : 'clear');
    const lt = p?.light || 2;
    const timeOfDay = lt === 1 ? 'dawn' : lt === 3 ? 'dusk' : lt === 4 ? 'night' : 'day';
    return { regionKey, weather, timeOfDay };
  }

  _recordCatObservationIfNeeded() {
    if (!this.isEffectivelyActive() || this.sampleMode || this.readOnly) return;
    if (this.observedToday.has('orange-cat')) return;
    const ctx = this._currentContextTags();
    this.recordFirstObservation({
      speciesKey: 'orange-cat',
      regionKey: ctx.regionKey,
      weather: ctx.weather,
      timeOfDay: ctx.timeOfDay
    });
  }

  // Public hook shared with ecology.js (#287 / #292) for daily first-observation paper nature notes!
  recordObservation(entry) {
    return this.recordFirstObservation(entry);
  }

  recordFirstObservation(entry) {
    if (!entry || !OBSERVATION_SPECIES.includes(entry.speciesKey)) return false;
    if (this.sampleMode || this.photoMasked || this.readOnly || this.prefs.quietMode) return false;
    if (this.observedToday.has(entry.speciesKey)) return false;

    const regionKey = OBSERVATION_REGIONS.includes(entry.regionKey) ? entry.regionKey : 'valley';
    const weather = OBSERVATION_WEATHERS.includes(entry.weather) ? entry.weather : 'clear';
    const timeOfDay = OBSERVATION_TIMES.includes(entry.timeOfDay) ? entry.timeOfDay : 'day';
    const note = typeof entry.note === 'string' ? sanitizeInlineText(entry.note, MAX_NOTE_LEN) : '';

    this.observedToday.add(entry.speciesKey);

    if (this.sendRaw) {
      const seq = this._nextSeq();
      const cmd = buildPetNoteCommand(
        this.session, this.prefs.revision, seq,
        entry.speciesKey, regionKey, weather, timeOfDay, note
      );
      if (cmd) this.sendRaw(cmd);
    } else {
      const today = this.todayDateKey || this.park?.atlas?.today || new Date().toISOString().slice(0, 10);
      this.todayDateKey = today;
      const dup = this.natureNotes.some(n => n.dateKey === today && n.speciesKey === entry.speciesKey);
      if (!dup) {
        this.natureNotes.unshift({ dateKey: today, speciesKey: entry.speciesKey, regionKey, weather, timeOfDay, note });
      }
      if (this.panelOpen && this.activeTab === 'notes') this._renderPanel();
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Mutators & Host Persistence Commands (Contract #286)
  // -------------------------------------------------------------------------
  _commitMutation(op, cmd, optimisticPatch, notifyText = '') {
    if (!cmd) return false;
    const prevPrefs = { ...this.prefs };
    const nextPrefs = normalizeCompanionPrefs({ ...this.prefs, ...optimisticPatch });
    this.prefs = nextPrefs;
    this._syncEntityLifecycle();
    this.onPrefsChange?.({ ...this.prefs });
    if (optimisticPatch.wildlifeMode !== undefined) {
      this.onWildlifeModeChange?.(this.prefs.wildlifeMode);
    }

    if (this.sampleMode || this.readOnly || !this.sendRaw) {
      if (this.sampleMode) {
        this.saveState = 'idle';
        this.saveMessage = '示例模式仅预览，不写入个人存档';
      } else if (this.readOnly) {
        this.prefs = prevPrefs;
        this._syncEntityLifecycle();
        this.saveState = 'error';
        this.saveMessage = this.readOnlyReason || '只读保护已拒绝写入';
        if (this.panelOpen) this._renderPanel();
        return false;
      } else {
        this.prefs.revision += 1;
        this.saveState = 'saved';
        this.saveMessage = notifyText || '已更新';
      }
      if (this.panelOpen) this._renderPanel();
      return true;
    }

    const seq = Number(cmd.split('|')[3]) || 0;
    this._pendingReq = { op, seq, session: this.session, prevPrefs };
    this.saveState = 'saving';
    this.saveMessage = '保存中…';
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      if (this._pendingReq && this._pendingReq.seq === seq) {
        this._rollbackMutation('保存超时，已恢复上次设置');
      }
    }, 8000);
    this.sendRaw(cmd);
    if (this.panelOpen) this._renderPanel();
    return true;
  }

  _rollbackMutation(msg, canonicalPrefs = null) {
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    const prev = this._pendingReq?.prevPrefs || this.prefs;
    this._pendingReq = null;
    this.prefs = canonicalPrefs ? normalizeCompanionPrefs(canonicalPrefs) : normalizeCompanionPrefs(prev);
    this.saveState = 'error';
    this.saveMessage = msg || '写入失败，已恢复上次设置';
    this._syncEntityLifecycle();
    this.onPrefsChange?.({ ...this.prefs });
    this.onWildlifeModeChange?.(this.prefs.wildlifeMode);
    if (this.panelOpen) this._renderPanel();
    this.onNotice?.(this.saveMessage);
  }

  setMode(mode) {
    if (!COMPANION_MODES.includes(mode)) return false;
    this.stopWalk('change');
    const seq = this._nextSeq();
    const cmd = buildPetModeCommand(this.session, this.prefs.revision, seq, mode);
    const ok = this._commitMutation('mode', cmd, { mode }, '');
    if (ok && this.isEffectivelyActive()) {
      this._pendingCall = false;
      this._repathAccum = 1.0;
      if (mode === 'bed') this.goToPerch('hearthBed');
      else if (mode === 'roam' && this.park?.room === 'hut') {
        const pref = this._pickPreferredCabinPerch();
        if (pref !== this.activePerch) this.goToPerch(pref);
      }
    }
    return ok;
  }

  setQuietMode(quiet) {
    const next = !!quiet;
    const seq = this._nextSeq();
    const cmd = buildPetQuietCommand(this.session, this.prefs.revision, seq, next);
    const ok = this._commitMutation('quiet', cmd, { quietMode: next }, next ? '已开启安静模式' : '已恢复陪伴');
    if (ok) {
      this.onNotice?.(next ? '已开启安静模式 · 橘猫伙伴与提示音已静默隐藏' : '已退出安静模式 · 橘猫伙伴回到身边');
    }
    return ok;
  }

  setEnabled(enabled) {
    const seq = this._nextSeq();
    const next = !!enabled;
    const cmd = buildPetPrefsCommand(
      this.session, this.prefs.revision, seq,
      next, this.prefs.soundEnabled, this.prefs.wildlifeMode, this.prefs.appearance
    );
    return this._commitMutation('prefs', cmd, { enabled: next });
  }

  setSoundEnabled(soundEnabled) {
    const seq = this._nextSeq();
    const next = !!soundEnabled;
    const cmd = buildPetPrefsCommand(
      this.session, this.prefs.revision, seq,
      this.prefs.enabled, next, this.prefs.wildlifeMode, this.prefs.appearance
    );
    return this._commitMutation('prefs', cmd, { soundEnabled: next });
  }

  setWildlifeMode(wildlifeMode) {
    if (!WILDLIFE_MODES.includes(wildlifeMode)) return false;
    const seq = this._nextSeq();
    const cmd = buildPetPrefsCommand(
      this.session, this.prefs.revision, seq,
      this.prefs.enabled, this.prefs.soundEnabled, wildlifeMode, this.prefs.appearance
    );
    return this._commitMutation('prefs', cmd, { wildlifeMode });
  }

  setAppearance(appearance) {
    if (!CAT_APPEARANCES.includes(appearance)) return false;
    const seq = this._nextSeq();
    const cmd = buildPetPrefsCommand(
      this.session, this.prefs.revision, seq,
      this.prefs.enabled, this.prefs.soundEnabled, this.prefs.wildlifeMode, appearance
    );
    return this._commitMutation('prefs', cmd, { appearance });
  }

  requestNativeNickname() {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不修改伙伴昵称');
      return false;
    }
    if (this.readOnly) {
      this.onNotice?.(this.readOnlyReason || '只读保护状态，无法修改昵称');
      return false;
    }
    if (!this.sendRaw) {
      this.onNotice?.('请在桌面端森时中修改伙伴昵称');
      return false;
    }
    const seq = this._nextSeq();
    const cmd = buildPetNicknameCommand(this.session, this.prefs.revision, seq, null);
    if (!cmd) return false;
    this.sendRaw(cmd);
    return true;
  }

  setNicknameInline(shortText) {
    if (this.sampleMode || this.readOnly) return false;
    const seq = this._nextSeq();
    const clean = sanitizeInlineText(String(shortText || ''), MAX_NICKNAME_LEN);
    const cmd = buildPetNicknameCommand(this.session, this.prefs.revision, seq, clean);
    return this._commitMutation('nickname', cmd, { nickname: clean });
  }

  requestHostSync() {
    if (!this.sendRaw) return false;
    const seq = this._nextSeq();
    const cmd = buildPetSyncCommand(this.session, this.prefs.revision, seq);
    if (cmd) {
      this.sendRaw(cmd);
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Host -> WebView Payload Handlers (#286)
  // -------------------------------------------------------------------------
  handleState(msg) { return this.receiveState(msg); }
  handleAck(ack) { return this.receiveAck(ack); }
  handleRevoke(msg) { return this.receiveRevoke(msg); }

  receiveState(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (Number.isSafeInteger(msg.session) && msg.session >= 0) {
      this.session = msg.session;
    }
    this.sampleMode = !!msg.sampleMode;
    this.readOnly = !!msg.readOnly;
    this.readOnlyReason = typeof msg.readOnlyReason === 'string' ? msg.readOnlyReason : '';
    if (typeof msg.photoMasked === 'boolean') this.photoMasked = msg.photoMasked;

    if (msg.prefs) {
      this.prefs = normalizeCompanionPrefs(msg.prefs);
      if (Number.isSafeInteger(msg.rev) && msg.rev >= 0) {
        this.prefs.revision = msg.rev;
      }
    }
    if (typeof msg.todayDateKey === 'string') this.todayDateKey = msg.todayDateKey;
    if (Array.isArray(msg.observedToday)) {
      this.observedToday = new Set(msg.observedToday.filter(s => OBSERVATION_SPECIES.includes(s)));
    }
    if (Array.isArray(msg.natureNotes)) {
      this.natureNotes = (this.sampleMode || this.photoMasked) ? [] : normalizeNatureNotes(msg.natureNotes);
    }

    this._syncEntityLifecycle();
    this.onPrefsChange?.({ ...this.prefs });
    this.onWildlifeModeChange?.(this.prefs.wildlifeMode);
    if (this.panelOpen) this._renderPanel();
    return true;
  }

  receiveAck(ack) {
    if (!ack || typeof ack !== 'object' || ack.kind !== 'companion-ack') return false;
    if (Number.isSafeInteger(ack.session) && this.session > 0 && ack.session !== this.session) {
      return false;
    }
    const pending = this._pendingReq;
    const sideEffect = ack.op === 'note' || ack.op === 'call';
    if (pending && !sideEffect && ack.seq !== pending.seq) return false;
    if (Number.isSafeInteger(ack.rev) && ack.rev < this.prefs.revision && ack.seq !== pending?.seq) return false;
    if (pending && Number.isSafeInteger(ack.seq) && ack.seq === pending.seq) {
      clearTimeout(this._saveTimer);
      this._saveTimer = 0;
      this._pendingReq = null;
    }
    if (typeof ack.readOnly === 'boolean') this.readOnly = ack.readOnly;

    if (ack.ok) {
      if (ack.prefs && !(pending && sideEffect)) {
        this.prefs = normalizeCompanionPrefs(ack.prefs);
        if (Number.isSafeInteger(ack.rev) && ack.rev >= 0) {
          this.prefs.revision = ack.rev;
        }
      }
      if (typeof ack.todayDateKey === 'string') this.todayDateKey = ack.todayDateKey;
      if (Array.isArray(ack.observedToday)) {
        this.observedToday = new Set(ack.observedToday.filter(s => OBSERVATION_SPECIES.includes(s)));
      }
      if (Array.isArray(ack.natureNotes) && !this.sampleMode && !this.photoMasked) {
        this.natureNotes = normalizeNatureNotes(ack.natureNotes);
      }
      if (!sideEffect) {
        this.saveState = 'saved';
        this.saveMessage = ack.message || (ack.duplicate ? '已同步' : '已保存');
      }
      this._syncEntityLifecycle();
      this.onPrefsChange?.({ ...this.prefs });
      this.onWildlifeModeChange?.(this.prefs.wildlifeMode);
      if (this.panelOpen) this._renderPanel();
      return true;
    }

    if (ack.op !== 'note' && ack.op !== 'call') {
      this._rollbackMutation(ack.message || '未能保存伙伴设置，已恢复上次设置', ack.prefs || null);
    }
    return false;
  }

  receiveRevoke(msg) {
    if (!msg || typeof msg !== 'object') return false;
    this.stopWalk('revoke');
    this._shelfMessage='';
    if (msg.clearNickname !== false) {
      this.prefs = normalizeCompanionPrefs({ ...this.prefs, nickname: '小橘' });
    }
    if (msg.clearNatureNotes !== false) {
      this.natureNotes = [];
      this.observedToday.clear();
    }
    if (msg.reason === 'photo') this.photoMasked = true;
    if (msg.reason === 'sample') this.sampleMode = true;
    this.closePanel({ immediate: true });
    this._updateHitbox();
    this._syncTopButton();
    return true;
  }

  setSampleMode(active) {
    const next = !!active;
    this.stopWalk('sample');
    this._shelfMessage='';
    this.sampleMode = next;
    if (next) {
      this.prefs = normalizeCompanionPrefs({ ...this.prefs, nickname: '小橘' });
      this.natureNotes = [];
      this.observedToday.clear();
      this.closePanel({ immediate: true });
    }
    this._updateHitbox();
    this._syncTopButton();
    if (this.panelOpen) this._renderPanel();
  }

  setPhotoPrivacy(active) {
    this.photoMasked = !!active;
    if (this.photoMasked) {
      this.closePanel({ immediate: true });
    }
    this._updateHitbox();
    this._syncTopButton();
  }

  beginPhotoCapture() {
    this.setPhotoPrivacy(true);
  }

  endPhotoCapture() {
    this.setPhotoPrivacy(false);
  }

  // -------------------------------------------------------------------------
  // Public Telemetry & Interop Hooks (for ecology.js #287 & QA T17–T20)
  // -------------------------------------------------------------------------
  getPosition(out = _posOut) {
    const active = this.isEffectivelyActive() && !!this.motion;
    out.active = active;
    out.x = active ? this.motion.x : 0;
    out.y = active ? this.motion.y : 0;
    out.z = active ? this.motion.z : 0;
    out.yaw = active ? this.motion.yaw : 0;
    out.speed = active ? this.motion.speed : 0;
    out.indoor = active ? this._isInsideCabin(this.motion.x, this.motion.z) : false;
    return out;
  }

  getMotionMetrics() {
    const active = this.isEffectivelyActive() && !!this.motion;
    if (!active) {
      return {
        state: 'hidden',
        prevState: 'hidden',
        transitionBlend: 1,
        pos: { x: 0, y: 0, z: 0 },
        yaw: 0,
        yawRate: 0,
        speed: 0,
        minPawY: 0,
        surfaceY: 0,
        footContactError: 0,
        pawGroundedCount: 0,
        maxFootSlide: 0,
        airborne: false,
        wallClearance: 99,
        stepCount: 0,
        gaitPhase: 0,
        activeEntities: 0,
        hitboxCount: 0,
        shadowCount: 0,
        visible: false,
        mode: this.prefs.mode,
        enabled: this.prefs.enabled,
        quietMode: this.prefs.quietMode,
        enabledEffective: false,
        soundEffective: this.prefs.soundEffective,
        wildlifeMode: this.prefs.wildlifeMode,
        appearance: this.prefs.appearance,
        activePerch: null,
        waitPerch: null,
        singleFile: false,
        yielding: this.yielding,
        repathCount: this.repathCount,
        audioEventsCount: this._audioEventsCount
      };
    }
    const base = this.motion.getMotionMetrics();
    return {
      ...base,
      hitboxCount: this._hits.length,
      shadowCount: this.rig?.shadow?.parent ? 1 : 0,
      mode: this.prefs.mode,
      enabled: this.prefs.enabled,
      quietMode: this.prefs.quietMode,
      enabledEffective: true,
      soundEffective: this.prefs.soundEffective,
      wildlifeMode: this.prefs.wildlifeMode,
      activePerch: this.activePerch,
      waitPerch: this._waitPerch,
      singleFile: this.singleFile,
      yielding: this.yielding,
      repathCount: this.repathCount,
      audioEventsCount: this._audioEventsCount
    };
  }

  // -------------------------------------------------------------------------
  // Compact CSP-Safe Companion UI (Top-Bar Pill + Right-Side Drawer + Paper Notebook)
  // -------------------------------------------------------------------------
  _mountTopButton() {
    if (this._topBtn || typeof document === 'undefined') return;
    const topTools = document.getElementById('topTools');
    if (!topTools) return;

    const btn = document.getElementById('petTopBtn') || makeEl('button', 'petTopBtn', null, null);
    btn.id = 'petTopBtn';
    btn.type = 'button';
    btn.setAttribute('aria-label', '橘猫伙伴与自然笔记');
    btn.setAttribute('aria-pressed', 'false');
    btn.title = '橘猫伙伴、安静模式与纸质自然笔记';
    btn.replaceChildren();
    const ic = makeEl('i', '', null, btn);
    ic.append(makePawSvg());
    makeEl('span', '', '伙伴', btn);
    btn.onclick = () => this.togglePanel();

    const moreBtn = document.getElementById('moreTools');
    if (moreBtn && moreBtn.parentNode === topTools) {
      topTools.insertBefore(btn, moreBtn);
    } else {
      const quitBtn = document.getElementById('quit');
      if (quitBtn && quitBtn.parentNode === topTools) topTools.insertBefore(btn, quitBtn);
      else topTools.append(btn);
    }
    this._topBtn = btn;
    this._syncTopButton();
  }

  _syncTopButton() {
    if (!this._topBtn) return;
    const span = this._topBtn.querySelector('span');
    if (span) {
      span.textContent = this.prefs.quietMode ? '安静' : (this.prefs.enabledEffective ? '伙伴' : '生态');
    }
    this._topBtn.setAttribute('aria-pressed', String(this.panelOpen));
    this._topBtn.classList.toggle('is-quiet', !!this.prefs.quietMode || !this.prefs.enabledEffective);
  }

  _ensurePanel() {
    if (this._panelEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    const el = makeEl('aside', 'petDrawer', null, hud);
    el.id = 'petCompanionDrawer';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '橘猫伙伴与自然笔记');
    this._panelEl = el;
  }

  togglePanel(tab = null) {
    if (this.panelOpen && (!tab || tab === this.activeTab)) {
      this.closePanel();
    } else {
      this.openPanel(tab || this.activeTab);
    }
  }

  openPanel(tab = 'companion') {
    if (this._disposed) return false;
    if (this.modeHub?.surface === TOP_SURFACES.COACH || this.modeHub?.surface === TOP_SURFACES.REPLAY) {
      return false;
    }
    this.modeHub?.selectDrawer?.('pet-panel');

    this.activeTab = tab === 'notes' ? 'notes' : 'companion';
    this.panelOpen = true;
    this._ensurePanel();
    if (this._panelEl) this._panelEl.hidden = false;
    this._syncBodyClasses();
    this._syncTopButton();
    this._renderPanel();
    return true;
  }

  closePanel({ immediate = false } = {}) {
    if (!this.panelOpen && (!this._panelEl || this._panelEl.hidden)) return;
    this._blurIfFocusedInside();
    this.panelOpen = false;
    this._activityLabel = null;
    if (this._panelEl) {
      this._panelEl.hidden = true;
      // Purge all DOM text immediately (guarantees zero private nickname/notes in hidden DOM!)
      this._panelEl.replaceChildren();
    }
    this._syncBodyClasses();
    this._syncTopButton();
    if (!immediate) this.park?.markDirty?.();
  }

  _syncBodyClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('pet-panel-open', this.panelOpen);
    const deco = document.getElementById('homeDecorateDrawer');
    const study = document.getElementById('studyDeskCard');
    const anyOpen = this.panelOpen || !!(deco && !deco.hidden) || !!(study && !study.hidden);
    document.body.classList.toggle('home-panel-open', anyOpen);
  }

  _activitySubtitle() {
    if(this.walkState)return '正在引路 · '+this.walkState.route.title;
    if (!this.prefs.speciesKnown) return '未识别伙伴物种（已保留原档案，当前静默）';
    if (this.prefs.quietMode) return '安静模式已开启 · 伙伴已隐藏静默';
    if (!this.prefs.enabled) return '伙伴陪伴已关闭 · 仅保留林间生态';
    const st = this.motion?.state || 'sleep';
    if (this.yielding && this._waitPerch && this._waitPerch.startsWith('leisureWait:')) return '在码头 / 车架旁安静等你回来';
    if (this.yielding) return '正在一旁安静等候';
    if (st === CAT_STATES.SLEEP) return '蜷在壁炉暖垫上打盹';
    if (st === CAT_STATES.WATCH_RAIN) {
      if (this.park?.weatherChoice === 3) return '守在窗边，看雨珠一颗颗滑下';
      if (this.activePerch === 'neSill') return '在北窗听雨后的鸟鸣';
      if (this.activePerch === 'westSill') return '在西窗晒最后一会儿太阳';
      return '蹲在窗沿抬头看林间天色';
    }
    if (st === CAT_STATES.STRETCH) return '舒舒服服地伸了个大懒腰';
    if (st === CAT_STATES.JUMP_SILL) return '轻巧跃上窗沿';
    if (st === CAT_STATES.PET_REACT) return '眯起眼睛轻轻呼噜';
    if (st === CAT_STATES.WALK || st === CAT_STATES.TROT) {
      return this.prefs.mode === 'follow' ? '正安静地陪在你身旁走' : '正在林间自在溜达';
    }
    if (this.activePerch === 'porchWait') return '在木屋门廊安静歇脚';
    return '正乖乖坐在一旁望着你';
  }

  _renderPanel() {
    if (!this._panelEl) return;
    const restore = rememberDrawer(this._panelEl, this.activeTab);
    this._panelEl.replaceChildren();

    const displayName = (this.photoMasked || this.sampleMode) ? '小橘' : (this.prefs.nickname || '小橘');

    // Header
    const head = makeEl('div', 'petDrawerHead', null, this._panelEl);
    const titleBox = makeEl('div', 'petTitleBox', null, head);
    makeEl('h2', '', displayName + ' · 林间陪伴', titleBox);
    this._activityLabel = makeEl('span', 'petDrawerSub', this._activitySubtitle(), titleBox);
    const closeBtn = makeEl('button', 'petDrawerClose', '✕', head);
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭伙伴面板');
    closeBtn.onclick = () => this.closePanel();

    // 2 Tabs: 伙伴陪伴 / 自然笔记
    const tabBar = makeEl('div', 'petTabs', null, this._panelEl);
    tabBar.setAttribute('role', 'tablist');
    const tabDefs = [
      ['companion', '伙伴陪伴'],
      ['notes', '自然笔记']
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [tk, tl] = tabDefs[i];
      const tb = makeEl('button', '', tl, tabBar);
      tb.type = 'button';
      tb.setAttribute('role', 'tab');
      tb.setAttribute('aria-selected', String(this.activeTab === tk));
      tb.dataset.petTab = tk;
      tb.onclick = () => {
        if (this.activeTab === tk) return;
        this.activeTab = tk;
        this._renderPanel();
      };
    }

    const body = makeEl('div', 'petDrawerBody', null, this._panelEl);

    if (this.activeTab === 'notes') {
      this._renderNotesTab(body);
    } else {
      this._renderCompanionTab(body, displayName);
    }

    // Calm footer with one-click Quiet Mode toggle
    const foot = makeEl('div', 'petDrawerFoot', null, this._panelEl);
    const quietBtn = makeEl(
      'button',
      'petQuietBtn',
      this.prefs.quietMode ? '退出安静模式' : '一键安静模式',
      foot
    );
    quietBtn.type = 'button';
    quietBtn.dataset.petAction = 'quiet';
    quietBtn.setAttribute('aria-pressed', String(this.prefs.quietMode));
    quietBtn.disabled = this.readOnly;
    quietBtn.onclick = () => this.setQuietMode(!this.prefs.quietMode);
    restore(body);
  }

  _renderCompanionTab(body, displayName) {
    // Status badges / read-only / unknown species notice
    if (this.readOnly && this.readOnlyReason) {
      makeEl('div', 'petBanner', this.readOnlyReason, body);
    } else if (this.sampleMode) {
      makeEl('div', 'petBanner muted', '示例模式仅作预览，不读取也不写入你的伙伴偏好与自然笔记。', body);
    } else if (!this.prefs.speciesKnown) {
      makeEl('div', 'petBanner', '检测到未知伙伴物种键，已安全隐藏并无损保留原档案。', body);
    } else if (this.saveState === 'error' && this.saveMessage) {
      makeEl('div', 'petBanner error', this.saveMessage, body);
    }

    // Nickname & Gentle Petting row
    const idRow = makeEl('div', 'petIdentityRow', null, body);
    const nameMeta = makeEl('div', 'petNameMeta', null, idRow);
    makeEl('b', '', displayName, nameMeta);
    makeEl('small', '', APPEARANCE_LABELS[this.prefs.appearance] || '经典橘虎斑', nameMeta);
    const idBtns = makeEl('div', 'petInlineBtns', null, idRow);
    const petBtn = makeEl('button', 'petMiniBtn primary', '轻抚', idBtns);
    petBtn.type = 'button';
    petBtn.dataset.petAction = 'pet';
    petBtn.disabled = !this.isEffectivelyActive();
    petBtn.onclick = () => this.pet();

    const nickBtn = makeEl('button', 'petMiniBtn', '改昵称', idBtns);
    nickBtn.type = 'button';
    nickBtn.dataset.petAction = 'nickname';
    nickBtn.disabled = this.sampleMode || this.readOnly;
    nickBtn.onclick = () => this.requestNativeNickname();

    // Behavior modes: 陪我 / 自己玩 / 回窝 + 呼唤
    makeEl('div', 'petSectionTitle', '陪伴方式', body);
    const modeGrid = makeEl('div', 'petModeGrid', null, body);
    const modeItems = [
      ['follow', '陪我', '沿小径同行'],
      ['roam', '自己玩', '看雨或闲逛'],
      ['bed', '回窝', '在炉边小睡']
    ];
    for (let i = 0; i < modeItems.length; i++) {
      const [mk, ml, md] = modeItems[i];
      const b = makeEl('button', 'petChoiceBtn', null, modeGrid);
      b.type = 'button';
      b.dataset.petMode = mk;
      b.setAttribute('aria-pressed', String(this.prefs.mode === mk));
      b.disabled = this.readOnly;
      makeEl('b', '', ml, b);
      makeEl('small', '', md, b);
      b.onclick = () => this.setMode(mk);
    }

    const callBtn = makeEl('button', 'petCallBtn', '呼唤到身旁 / 门廊', body);
    callBtn.type = 'button';
    callBtn.dataset.petAction = 'call';
    callBtn.disabled = !this.isEffectivelyActive();
    callBtn.onclick = () => this.callCompanion();

    const walkTitle=makeEl('div','petSectionTitle','跟着小猫散步',body);
    makeEl('small','petWalkTime','约半分钟',walkTitle);
    const routes=makeEl('div','petRoutes',null,body);
    for(const r of CAT_WALKS){
      const b=makeEl('button','petRoute',null,routes);
      b.type='button';b.dataset.petRoute=r.key;
      b.disabled=!this._canStartWalk();
      makeEl('b','',r.title,b);
      makeEl('small','',r.desc,b);
      b.onclick=()=>this.startWalk(r.key);
    }
    makeEl('p','petCalmHint',this._walkBlocked?'休息即将结束，下次再散步。':!this._canStartWalk()?'回到真实林地并开启橘猫陪伴，落地后即可出发。':'选路线前往起点。按 W 跟上，或点「同行」自动慢走。',body);

    // Appearance selector (3 handcrafted styles)
    makeEl('div', 'petSectionTitle', '橘猫外观', body);
    const appRow = makeEl('div', 'petSegRow', null, body);
    for (let i = 0; i < CAT_APPEARANCES.length; i++) {
      const ak = CAT_APPEARANCES[i];
      const b = makeEl('button', '', APPEARANCE_LABELS[ak], appRow);
      b.type = 'button';
      b.dataset.petAppearance = ak;
      b.setAttribute('aria-pressed', String(this.prefs.appearance === ak));
      b.disabled = this.readOnly;
      b.onclick = () => this.setAppearance(ak);
    }

    // Companion & Sound toggles
    makeEl('div', 'petSectionTitle', '陪伴与声音偏好', body);
    const toggleList = makeEl('div', 'petToggleList', null, body);

    const addSwitch = (label, on, key, fn) => {
      const row = makeEl('div', 'petSwitchRow', null, toggleList);
      makeEl('span', '', label, row);
      const b = makeEl('button', 'petSwitchBtn', on ? '已开启' : '已关闭', row);
      b.type = 'button';
      b.dataset.petSwitch = key;
      b.setAttribute('aria-pressed', String(on));
      b.disabled = this.readOnly;
      b.onclick = () => fn(!on);
    };
    addSwitch('显示橘猫伙伴', this.prefs.enabled, 'enabled', v => this.setEnabled(v));
    addSwitch('动物与爪垫轻音', this.prefs.soundEnabled, 'sound', v => this.setSoundEnabled(v));

    // Wildlife density selector
    makeEl('div', 'petSectionTitle', '林间野生动物', body);
    const wildRow = makeEl('div', 'petSegRow cols4', null, body);
    for (let i = 0; i < WILDLIFE_MODES.length; i++) {
      const wk = WILDLIFE_MODES[i];
      const b = makeEl('button', '', WILDLIFE_MODE_LABELS[wk], wildRow);
      b.type = 'button';
      b.dataset.wildlifeMode = wk;
      b.setAttribute('aria-pressed', String(this.prefs.wildlifeMode === wk));
      b.disabled = this.readOnly;
      b.onclick = () => this.setWildlifeMode(wk);
    }

    makeEl('p', 'petCalmHint', '不用定时照料。你忙的时候，它会自己找个舒服的地方小憩。', body);
  }

  revisitRegion(key){
    const p=this.park;
    if(!p||!OBSERVATION_REGIONS.includes(key)||this.photoMasked||this.sampleMode||this._walkBlocked)return false;
    this.closePanel({immediate:true});
    p.leisure?.stopActive?.('revisit');
    if(key==='library'&&p.total>=1000||key==='cabin'){
      p.enter(key==='library'?'library':'hut',true);
    }else{
      const dest=key==='library'?'home':NOTE_LOCATIONS[key];
      if(p.soft){p.cancelWarp();p.visit(dest);}
      else p.teleportTransition(()=>{if(!this._walkBlocked&&!this.sampleMode)p.visit(dest);},'来到这片风景，看看今天的变化');
    }
    p.canvas?.focus?.({preventScroll:true});return true;
  }

  _renderNotesTab(body) {
    const paper = makeEl('div', 'petPaperSheet', null, body);
    const pHead = makeEl('div', 'petPaperHead', null, paper);
    makeEl('b', '', '森时 · 纸质自然观察笔记', pHead);
    const countLabel = (this.sampleMode || this.photoMasked)
      ? '预览留白'
      : ('今日偶遇 ' + this.observedToday.size + ' 种');
    makeEl('span', 'petPaperDate', countLabel, pHead);

    if (this.sampleMode || this.photoMasked) {
      makeEl('p', 'petPaperEmpty', '示例模式与留影隐私保护下不展示个人自然笔记。', paper);
      return;
    }

    // Today's observed species strip (purely observational, zero medals/minutes)
    const chips = makeEl('div', 'petSpeciesChips', null, paper);
    for (let i = 0; i < OBSERVATION_SPECIES.length; i++) {
      const sp = OBSERVATION_SPECIES[i];
      const seen = this.observedToday.has(sp);
      const chip = makeEl('span', 'petSpeciesChip' + (seen ? ' seen' : ''), SPECIES_LABELS[sp] || sp, chips);
      chip.dataset.species = sp;
    }

    if(this._shelfMessage)makeEl('div','petShelfStatus',this._shelfMessage,paper);
    if (!this.natureNotes.length) {
      makeEl('p', 'petPaperEmpty', '在木屋或林间静心漫步时，每日首次偶遇的橘猫、梅花鹿、山雀、小松鼠与白鹤会安静记在这一页。', paper);
    } else {
      const list = makeEl('div', 'petNoteList', null, paper);
      const shown = this.natureNotes.slice(0, this._notesLimit || 24);
      for (let i = 0; i < shown.length; i++) {
        const it = shown[i];
        const row = makeEl('div', 'petNoteItem', null, list);
        const top = makeEl('div', 'petNoteTop', null, row);
        makeEl('b', '', SPECIES_LABELS[it.speciesKey] || it.speciesKey, top);
        makeEl('span', 'petNoteDate', it.dateKey, top);
        const metaText = [
          REGION_LABELS[it.regionKey] || it.regionKey,
          WEATHER_LABELS[it.weather] || it.weather,
          TIME_LABELS[it.timeOfDay] || it.timeOfDay
        ].join(' · ');
        const meta=makeEl('small', 'petNoteMeta', metaText, row);
        meta.prepend(noteWeather(it.weather));
        if (it.note) {
          makeEl('p', 'petNoteText', it.note, row);
        }
        const actions=makeEl('div','petNoteTools',null,row);
        const visit=makeEl('button','', '重访这一带',actions);
        visit.type='button';visit.dataset.petVisit=it.regionKey;
        visit.title='前往该区域的代表地点，沿用当前天气和时间';
        visit.disabled=this._walkBlocked||it.regionKey==='library'&&this.park.total<1000;
        visit.onclick=()=>this.revisitRegion(it.regionKey);
        const h=this.park?.cabinHome;
        if(h?.setKeepsake&&h?.getKeepsake){
          const chosen=h.getKeepsake()===it.speciesKey;
          const pin=makeEl('button','',chosen?'从书架取下':'陈列到书架',actions);
          pin.type='button';pin.dataset.petKeepsake=it.speciesKey;
          pin.setAttribute('aria-pressed',String(chosen));
          pin.disabled=this._shelfBusy||this.readOnly;
          pin.title='只摆放动物造型，不展示文字';
          pin.onclick=()=>{
            this._shelfBusy=true;this._shelfMessage='正在摆放…';
            if(!h.setKeepsake(chosen?'':it.speciesKey)){
              this._shelfBusy=false;this._shelfMessage='暂时无法更改书架，请稍后重试。';
            }
            if(this.panelOpen)this._renderPanel();
          };
        }
      }
      if (shown.length < this.natureNotes.length) {
        const older = makeEl('button', 'petMiniBtn primary', '再翻一页', list);
        older.type = 'button';
        older.onclick = () => { this._notesLimit = shown.length + 24; this._renderPanel(); };
      }
    }

    makeEl('p', 'petPaperFoot', '每天只记每种动物的首次相遇。重访会前往区域代表地点，天气与时段沿用当前设置。', paper);
  }

  // -------------------------------------------------------------------------
  // Full Zero-Leak Disposal (0 leaked geometries, materials, listeners, DOM, timers)
  // -------------------------------------------------------------------------
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;

    this.closePanel({ immediate: true });
    this._teardownEntity();
    this.detachCabin();

    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;

    if (this._topBtn) {
      this._topBtn.onclick = null;
      this._topBtn.remove();
      this._topBtn = null;
    }
    if (this._panelEl) {
      this._panelEl.replaceChildren();
      this._panelEl.remove();
      this._panelEl = null;
    }
    this._syncBodyClasses();
  }
}
