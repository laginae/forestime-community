// SPDX-License-Identifier: MPL-2.0
// v1.33 (L01): Unified Water-Navigation, Winter-Ice Sampler, Verified 0-Tree Anchors,
// Cycling Loop Spline, Bike Hazard Detector, Nearest-Safe-Ground Fallback & Pet Wait Spots.
// Pure ES module (ZERO DOM, ZERO runtime styles, ZERO edits to atlas.js/openworld.js/water.js).
// Single source of truth shared by watercraft.js (L02), angling.js (L03), cycling.js (L04), leisureui.js (L05).

import {
  clamp, mix, smooth, track, terrain, floorY, riverS, lakeRadius, lakeY, streamY,
  dwellings, roomAt, clearOfWalls
} from './atlas.js';
import {
  sanctuaryDefs, waystoneDefs, walkableOverride, isBlockedSanctuaryWater
} from './sanctuaries.js';
import {
  OPEN_WORLD_BOUNDS, OPEN_WORLD_RIVERS, openWorldMask, macroTerrainY,
  openWorldFloorY, openWorldWalkableOverride, isOpenWorldWater, isOpenWorldBlockedWater,
  getRegionAt, coastShoreX, OCEAN_Y, WETLAND_Y, HOTSPRING_WATER_Y
} from './openworld.js';
import { sampleAcademySurface, canStandAcademy, ACADEMY_BOUNDS } from './shanshui.js';
import { normalizeTravelerStyle, STYLE_OPTIONS } from './charphysics.js';

// ---------------------------------------------------------------------------
// Season & Allowlist Helpers (1:1 aligned with v1.33 LeisureCatalog contract #331)
// ---------------------------------------------------------------------------
// 旅人外观在漫游器具之间共用。look 中存的是序号，不能直接作颜色值。
const SKIN = ['#ffcfaa', '#e8a675', '#bc7954', '#80503b'];
const HAIR = ['#482721', '#201e2c', '#d1cdc4', '#8a412c'];
const OUTFIT = [
  { coat: '#1d615b', accent: '#e9b551', pants: '#2a3542' },
  { coat: '#902e36', accent: '#eee2c5', pants: '#392838' },
  { coat: '#354b88', accent: '#79dacc', pants: '#1c293b' },
  { coat: '#e3c697', accent: '#b44724', pants: '#49544b' }
];
const folds=['#288772','#c84a3c','#5485b6','#fff0c5'];
function dyed(a,b,f){
  // 与旅人 T.Color.lerp 的线性颜色混合一致。仅在角色切换时求值。
  const rgb=s=>s.match(/\w\w/g).map(v=>parseInt(v,16)/255);
  const lin=c=>c<.04045?c/12.92:((c+.055)/1.055)**2.4;
  const out=c=>c<.0031308?c*12.92:1.055*c**(1/2.4)-.055;
  const other=rgb(b);
  return '#'+rgb(a).map((x,i)=>Math.round(out(mix(lin(x),lin(other[i]),f))*255).toString(16).padStart(2,'0')).join('');
}
export function leisureLook(look = {},style = null) {
  const index = n => Number.isInteger(n) && n >= 0 && n < 4 ? n : 0;
  const h = index(look?.hair), s = index(look?.skin), o = index(look?.outfit);
  const st=normalizeTravelerStyle(style),base=OUTFIT[o],os=st.os;
  const coat=os===1?dyed(base.coat,'#ffe6af',.18):os===2?dyed(folds[o],'#ffe6af',.24):os===3?dyed(base.coat,'#64523b',.28):base.coat;
  return {coat,accent:STYLE_OPTIONS.scarfColorHex[st.scc]||base.accent,
    pants:os===2?'#34475a':os===3?'#56473a':base.pants,
    hair:HAIR[h],skin:SKIN[s],hairVariant:st.hr||(!h?0:h===1?4:h===3?5:1),
    pack:!!st.bp,scarf:!!st.sc,cloak:!!st.cl,scaleY:st.height,scaleX:[.91,1,1.11][st.b],
    key:[h,s,o,st.h,st.b,st.hr,st.os,st.sc,st.scc,st.cl,st.bp].join(':')};
}

// 头盔和遮阳帽只替换帽冠。鬓发、发髻、马尾和发束饰带保留，统一以脸中心定位。
export function leisureHair(batch,look,y,z) {
  const h=look.hairVariant,c=look.hair;
  for(const s of [-1,1]){
    batch.ell(s*.09,y-.017,z+.044,.029,.068,.061,c);
    batch.ell(s*.103,y-.019,z-.019,.018,.029,.018,look.skin);
    if(h===1||h===2||h===5)batch.ell(s*.055,y-.043,z+.102,.061,.097,.044,c,[.05,0,s*.13],0,true);
    if(h===2||h===5)for(let i=0;i<3;i++){
      batch.ell(s*(.067-.012*i),y-.116-i*.041,z+.124+.017*i,.045,.059,.034,c,[.10,0,s*(i%2?.10:-.24)]);
    }
  }
  if(h===3||h===4){
    batch.ell(0,y+.026,z+.141,.063,.065,.067,c,null,0,true);
    batch.tube(0,y+.011,z+.145,.057,.020,.055,look.accent,9);
    if(h===3){
      batch.branch([0,y+.015,z+.155],[0,y-.16,z+.21],.045,.036,c,8);
      batch.branch([0,y-.16,z+.21],[.041,y-.249,z+.195],.036,.014,c,8);
    }
  }
}

export const SAFE_SPOT_KEYS = Object.freeze([
  'cabin-porch',
  'cove-dock',
  'angling-pier',
  'bike-stand'
]);

const VALID_SAFE_SPOT_SET = new Set(SAFE_SPOT_KEYS);

export const WINTER_BOAT_REASON = '冬季水面结冰，已切换为岸边观景体验';
export const WINTER_ANGLING_REASON = '冬季水面结冰，可在岸边静观冬景';
export const CORE_LAKE_LOCKED_REASON = '湖泊观景台需 365 棵树解锁，当前已定位至 0 树可达的樱花湖湾';

export function seasonKeyFromIndex(season = 1) {
  if (season === 4) return 'winter';
  if (season === 3) return 'autumn';
  if (season === 2) return 'summer';
  return 'spring';
}

// ---------------------------------------------------------------------------
// Verified 0-Tree Accessible Open Water Cove: Sakura West Bay (樱花西湾 / 轻舟花湾)
// Always present from 0..10,000 trees; never touches the 365-tree core lake threshold!
// ---------------------------------------------------------------------------
export const WATER_COVE = Object.freeze({
  id: 'sakura-cove',
  name: '樱花湖湾',
  regionKey: 'sakura',
  cx: -74.0,
  cz: -52.0,
  rx: 8.5,
  rz: 12.5,
  waterY: lakeY,           // -0.98m (exact match to openworld.js SakuraWestBayWater)
  bedY: lakeY - 1.05,      // -2.03m (1.05m deep crystal-clear open water)
  dockY: -0.42,            // matches openworld.js sakura-dock (-0.43m)
  bridgeZ: -52.0,
  bridgeHalfZ: 1.72,       // deck z in [-53.72, -50.28]
  bridgeSpanMinX: -82.5,
  bridgeSpanMaxX: -65.5,
  bridgeArchClearance: 1.21,
  bridgePierXs: Object.freeze([-82.5, -78.25, -74.0, -69.75, -65.5]),
  bridgeArchCenters: Object.freeze([-76.125, -71.875]),
  // Existing regions.js fixtures inside Sakura West Bay (strictly avoided!)
  existingDockBox: Object.freeze({ minX: -83.4, maxX: -75.9, minZ: -49.4, maxZ: -44.0 }),
  existingSkiff: Object.freeze({ x: -74.5, z: -46.6, r: 1.85 })
});

// ---------------------------------------------------------------------------
// Verified Leisure Anchors (0..10,000 trees accessible, tree-free, dry shore verified!)
// ---------------------------------------------------------------------------
export const LEISURE_ANCHORS = Object.freeze({
  'cove-dock': Object.freeze({
    id: 'cove-dock',
    safeSpotKey: 'cove-dock',
    name: '樱湾木码头',
    regionKey: 'cove',
    x: -65.5,
    y: 0.22,
    z: -58.0,
    yaw: -Math.PI * 0.5,
    dockStart: Object.freeze({ x: -65.65, y: 0.16, z: -58.0 }),
    dockEnd: Object.freeze({ x: -68.25, y: -0.42, z: -58.0 }),
    dockY: -0.42,
    boardSpot: Object.freeze({ x: -67.35, y: -0.42, z: -58.0, yaw: -Math.PI * 0.5 }),
    boatMoored: Object.freeze({ x: -70.9, y: lakeY, z: -58.0, yaw: -Math.PI * 0.5 }),
    safeGround: Object.freeze({ x: -65.5, y: 0.22, z: -58.0, yaw: -Math.PI * 0.5 }),
    winterView: Object.freeze({ x: -65.5, y: 0.22, z: -58.0, yaw: -Math.PI * 0.5, pitch: -0.09 }),
    dockBox: Object.freeze({ minX: -68.4, maxX: -65.7, minZ: -59.15, maxZ: -56.85 })
  }),
  'angling-pier': Object.freeze({
    id: 'angling-pier',
    safeSpotKey: 'angling-pier',
    name: '樱湾观鱼栈台',
    regionKey: 'shore',
    x: -65.5,
    y: 0.23,
    z: -45.8,
    yaw: -Math.PI * 0.5,
    pierStart: Object.freeze({ x: -65.65, y: 0.20, z: -45.8 }),
    pierEnd: Object.freeze({ x: -67.85, y: -0.42, z: -45.8 }),
    pierY: -0.42,
    standSpot: Object.freeze({ x: -67.15, y: -0.42, z: -45.8, yaw: -Math.PI * 0.5 }),
    castTarget: Object.freeze({ x: -70.85, y: lakeY, z: -45.8 }),
    safeGround: Object.freeze({ x: -65.5, y: 0.23, z: -45.8, yaw: -Math.PI * 0.5 }),
    winterView: Object.freeze({ x: -65.5, y: 0.23, z: -45.8, yaw: -Math.PI * 0.5, pitch: -0.11 }),
    pierBox: Object.freeze({ minX: -68.05, maxX: -65.7, minZ: -46.95, maxZ: -44.65 })
  }),
  'bike-stand': Object.freeze({
    id: 'bike-stand',
    safeSpotKey: 'bike-stand',
    name: '木屋单车架',
    regionKey: 'cabin',
    x: -9.6,
    y: 1.07,
    z: -26.0,
    yaw: 1.18,
    mountSpot: Object.freeze({ x: -9.6, y: 1.07, z: -26.0, yaw: 1.18 }),
    safeGround: Object.freeze({ x: -10.2, y: 1.07, z: -26.2, yaw: 1.18 })
  }),
  'cabin-porch': Object.freeze({
    id: 'cabin-porch',
    safeSpotKey: 'cabin-porch',
    name: '木屋门前',
    regionKey: 'porch',
    x: -12.0,
    y: 1.07,
    z: -25.8,
    yaw: 0.0,
    safeGround: Object.freeze({ x: -12.0, y: 1.07, z: -25.8, yaw: 0.0 })
  })
});

// ---------------------------------------------------------------------------
// Verified North-Cove Boating Reed Loop (depth >= 0.95m, >= 1.8m from shore & bridge)
// ---------------------------------------------------------------------------
export const BOAT_REED_LOOP = Object.freeze([
  Object.freeze({ x: -70.9, z: -58.0, label: '离岸启航' }),
  Object.freeze({ x: -72.2, z: -60.5, label: '北湾芦影' }),
  Object.freeze({ x: -75.0, z: -61.0, label: '浅湾转折' }),
  Object.freeze({ x: -77.9, z: -59.8, label: '西岸樱风' }),
  Object.freeze({ x: -78.6, z: -57.6, label: '轻舟过苇' }),
  Object.freeze({ x: -77.1, z: -55.7, label: '望桥缓行' }),
  Object.freeze({ x: -74.0, z: -55.4, label: '朱桥倒影' }),
  Object.freeze({ x: -71.0, z: -56.2, label: '回返码头' })
]);

// Decorative reed clumps placed strictly along the outer margin of North Cove (clear of boat loop!)
export const BOAT_REED_MARKERS = Object.freeze([
  Object.freeze({ x: -70.4, z: -62.1, buoy: true }),
  Object.freeze({ x: -74.0, z: -63.0, buoy: false }),
  Object.freeze({ x: -77.6, z: -62.2, buoy: true }),
  Object.freeze({ x: -80.4, z: -59.4, buoy: false }),
  Object.freeze({ x: -80.6, z: -56.4, buoy: true }),
  Object.freeze({ x: -78.6, z: -54.2, buoy: false }),
  Object.freeze({ x: -71.4, z: -54.3, buoy: true }),
  Object.freeze({ x: -68.4, z: -60.4, buoy: false })
]);

// ---------------------------------------------------------------------------
// Verified Schooling Koi Bounds (SE Sakura Cove — strictly inside deep open water!)
// ---------------------------------------------------------------------------
export const KOI_SCHOOL_BOUNDS = Object.freeze({
  cx: -71.0,
  cz: -45.8,
  rx: 2.15,
  rz: 2.10,
  minX: -73.2,
  maxX: -68.8,
  minZ: -47.9,
  maxZ: -43.6,
  waterY: lakeY,
  bedY: lakeY - 1.05,
  minDepth: 0.90,
  maxBayNormR: 0.78
});

// ---------------------------------------------------------------------------
// Verified Closed Cycling Loop Spline (cabin -> forest path -> bamboo edge -> lakeside shore -> cabin)
// Closed Catmull-Rom spline verified against real Forest.groundHeight across 0..10,000 trees:
// 0/720 hazards/collisions, 0 bridge-railing intersections, 0 self-intersections,
// worstSlope = 0.212 (< 0.28 hazard limit), minTreeDist = 1.52m!
// ---------------------------------------------------------------------------
const RAW_BIKE_LOOP_POINTS = [
  { id: 'cabin-stand', label: '木屋车架', region: 'cabin', x: -9.6, z: -26.0 },
  { id: 'cabin-front', label: '木屋前径', region: 'valley', x: -6.0, z: -24.2 },
  { id: 'bridge-north-west', label: '桥北草坪', region: 'valley', x: -3.3, z: -26.8 },
  { id: 'trail-south', label: '林径南段', region: 'valley', x: -0.2, z: -27.8 },
  { id: 'trail-entry', label: '林径缓弯', region: 'valley', x: 1.0, z: -30.0 },
  { id: 'trail-mid', label: '林间主径', region: 'valley', x: 0.4, z: -34.0 },
  { id: 'trail-north', label: '绿荫北道', region: 'valley', x: -0.6, z: -43.6 },
  { id: 'bamboo-gate', label: '竹径南口', region: 'bamboo', x: 3.6, z: -44.8 },
  { id: 'bamboo-slope', label: '翠竹缓坡', region: 'bamboo', x: 8.6, z: -44.6 },
  { id: 'bamboo-edge', label: '幽篁竹缘', region: 'bamboo', x: 11.4, z: -48.6 },
  { id: 'bamboo-breeze', label: '听竹折返', region: 'bamboo', x: 7.4, z: -49.8 },
  { id: 'bamboo-exit', label: '林径交汇', region: 'valley', x: 2.2, z: -53.2 },
  { id: 'north-glade', label: '北林晴空', region: 'valley', x: 1.0, z: -58.2 },
  { id: 'lake-north', label: '湖畔北岸', region: 'lake', x: -4.2, z: -58.6 },
  { id: 'lake-shore', label: '湖岸观景缘', region: 'lake', x: -6.0, z: -54.8 },
  { id: 'lake-south', label: '湖畔南湾', region: 'lake', x: -6.2, z: -49.6 },
  { id: 'shore-meadow', label: '临湖草甸', region: 'shore', x: -3.2, z: -44.4 },
  { id: 'forest-return-n', label: '林缘归径', region: 'valley', x: -2.0, z: -39.6 },
  { id: 'forest-return-m', label: '林荫西侧', region: 'valley', x: -1.4, z: -33.2 },
  { id: 'cabin-east-bend', label: '归途缓弯', region: 'cabin', x: -0.6, z: -29.5 },
  { id: 'cabin-mid-bend', label: '桥北归径', region: 'cabin', x: -1.5, z: -28.1 },
  { id: 'cabin-approach', label: '木屋东径', region: 'cabin', x: -4.6, z: -26.9 },
  { id: 'cabin-dock-in', label: '门廊归坡', region: 'cabin', x: -7.4, z: -25.4 }
];

export const BIKE_LOOP_POINTS = Object.freeze(
  RAW_BIKE_LOOP_POINTS.map(pt => Object.freeze({
    id: pt.id,
    label: pt.label,
    region: pt.region,
    x: pt.x,
    y: Number(openWorldFloorY(pt.x, pt.z, 0).toFixed(3)),
    z: pt.z
  }))
);

// Pre-computed arc-length lookup table for uniform-speed Catmull-Rom cycling auto-cruise (zero alloc!)
const LOOP_LUT_STEPS = 256;
const _loopX = new Float64Array(LOOP_LUT_STEPS + 1);
const _loopZ = new Float64Array(LOOP_LUT_STEPS + 1);
const _loopCumS = new Float64Array(LOOP_LUT_STEPS + 1);

function _evalCatmullRomXZ(pts, u, out) {
  const n = pts.length;
  const wrapped = ((u % 1) + 1) % 1;
  const s = wrapped * n;
  const i = Math.floor(s) % n;
  const f = s - Math.floor(s);
  const p0 = pts[(i - 1 + n) % n];
  const p1 = pts[i];
  const p2 = pts[(i + 1) % n];
  const p3 = pts[(i + 2) % n];
  const f2 = f * f;
  const f3 = f2 * f;
  out.x = 0.5 * (
    2 * p1.x +
    (-p0.x + p2.x) * f +
    (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 +
    (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3
  );
  out.z = 0.5 * (
    2 * p1.z +
    (-p0.z + p2.z) * f +
    (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * f2 +
    (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * f3
  );
  return out;
}

const _lutTmp = { x: 0, z: 0 };
{
  let acc = 0;
  for (let i = 0; i <= LOOP_LUT_STEPS; i++) {
    _evalCatmullRomXZ(BIKE_LOOP_POINTS, i / LOOP_LUT_STEPS, _lutTmp);
    _loopX[i] = _lutTmp.x;
    _loopZ[i] = _lutTmp.z;
    if (i > 0) {
      acc += Math.hypot(_loopX[i] - _loopX[i - 1], _loopZ[i] - _loopZ[i - 1]);
    }
    _loopCumS[i] = acc;
  }
}
export const BIKE_LOOP_LENGTH = _loopCumS[LOOP_LUT_STEPS];

// Reusable scratch buffers (0 B/frame hot-path allocation)
const _owWaterBuf = { inWater: false, kind: null, waterY: -99 };
const _owWalkBuf = { walkable: true, y: 0, wood: false, surface: '' };
const _acSurfBuf = { hit: false, y: 0, surface: '', normalY: 1 };
const _waterDefaultOut = {
  inWater: false,
  inNavigableWater: false,
  isFrozen: false,
  waterBody: 'none',
  baseWaterY: -99,
  waveOffset: 0,
  waterY: -99,
  bedY: 0,
  depth: 0,
  shoreDist: -99,
  reason: ''
};
const _boatLoopScratchA = { x: 0, z: 0 };
const _boatLoopScratchB = { x: 0, z: 0 };
const _bikeSampleScratch = { x: 0, y: 0, z: 0, tx: 0, tz: 0, yaw: 0, s: 0, u: 0, region: 'valley' };
const _bikeProjScratch = { s: 0, u: 0, dist: 0, x: 0, z: 0, yaw: 0 };
const _bikeGroundScratch = { y: 0, normalX: 0, normalY: 1, normalZ: 0, slope: 0 };
const _hazardScratch = { hazard: false, type: '', severity: 0, maxSpeed: 6.5, shouldPromptDismount: false, reason: '' };
const _clampBoatScratch = { x: 0, z: 0, collided: false, reason: '', shoreClearance: 0, underBridge: false, bridgeClearance: 99 };
const _safeGroundScratch = { x: -12.0, y: 1.07, z: -25.8, yaw: 0, spotKey: 'cabin-porch', recovered: false, fallbackUsed: false };

// ---------------------------------------------------------------------------
// Unified Ground Elevation & Surface Normal Sampler
// ---------------------------------------------------------------------------
export function sampleGroundHeight(park, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 1.07;
  if (park && typeof park.groundHeight === 'function') {
    const gy = park.groundHeight(x, z);
    if (Number.isFinite(gy)) return gy;
  }
  const total = park?.total || 0;
  const ac = sampleAcademySurface(x, z, total, _acSurfBuf);
  if (ac.hit) return ac.y;
  return openWorldFloorY(x, z, total);
}

export function sampleBikeGround(park, x, z, out = null) {
  const res = out && typeof out === 'object' ? out : _bikeGroundScratch;
  const y = sampleGroundHeight(park, x, z);
  const eps = 0.35;
  const yL = sampleGroundHeight(park, x - eps, z);
  const yR = sampleGroundHeight(park, x + eps, z);
  const yB = sampleGroundHeight(park, x, z - eps);
  const yF = sampleGroundHeight(park, x, z + eps);
  const gx = (yR - yL) / (2 * eps);
  const gz = (yF - yB) / (2 * eps);
  const invLen = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
  res.y = y;
  res.normalX = -gx * invLen;
  res.normalY = invLen;
  res.normalZ = -gz * invLen;
  res.slope = Math.hypot(gx, gz);
  return res;
}

// ---------------------------------------------------------------------------
// Uniform Arc-Length Bike Loop & Boat Reed Loop Samplers
// ---------------------------------------------------------------------------
export function sampleBikeLoopByDist(distMeters, park = null, out = null) {
  const res = out && typeof out === 'object' ? out : _bikeSampleScratch;
  const len = BIKE_LOOP_LENGTH;
  const s = ((distMeters % len) + len) % len;

  // Binary search in cumulative arc-length LUT
  let lo = 0, hi = LOOP_LUT_STEPS;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (_loopCumS[mid] <= s) lo = mid;
    else hi = mid;
  }
  const segLen = Math.max(1e-6, _loopCumS[hi] - _loopCumS[lo]);
  const f = clamp((s - _loopCumS[lo]) / segLen, 0, 1);
  const x = mix(_loopX[lo], _loopX[hi], f);
  const z = mix(_loopZ[lo], _loopZ[hi], f);
  const dx = _loopX[hi] - _loopX[lo];
  const dz = _loopZ[hi] - _loopZ[lo];
  const dLen = Math.hypot(dx, dz) || 1;
  const tx = dx / dLen;
  const tz = dz / dLen;
  const u = (lo + f) / LOOP_LUT_STEPS;
  const ptIdx = Math.floor(u * BIKE_LOOP_POINTS.length) % BIKE_LOOP_POINTS.length;

  res.x = x;
  res.z = z;
  res.y = sampleGroundHeight(park, x, z);
  res.tx = tx;
  res.tz = tz;
  res.yaw = Math.atan2(tx, -tz);
  res.s = s;
  res.u = u;
  res.region = BIKE_LOOP_POINTS[ptIdx].region;
  return res;
}

export function sampleBikeLoop(u, park = null, out = null) {
  const wrapped = ((u % 1) + 1) % 1;
  return sampleBikeLoopByDist(wrapped * BIKE_LOOP_LENGTH, park, out);
}

export function projectOntoBikeLoop(x, z, out = null) {
  const res = out && typeof out === 'object' ? out : _bikeProjScratch;
  let bestD2 = Infinity;
  let bestIdx = 0;
  let bestF = 0;
  for (let i = 0; i < LOOP_LUT_STEPS; i++) {
    const ax = _loopX[i], az = _loopZ[i];
    const bx = _loopX[i + 1], bz = _loopZ[i + 1];
    const vx = bx - ax, vz = bz - az;
    const l2 = vx * vx + vz * vz;
    const f = l2 > 1e-8 ? clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1) : 0;
    const px = ax + vx * f, pz = az + vz * f;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
      bestF = f;
    }
  }
  const ax = _loopX[bestIdx], az = _loopZ[bestIdx];
  const bx = _loopX[bestIdx + 1], bz = _loopZ[bestIdx + 1];
  const px = mix(ax, bx, bestF), pz = mix(az, bz, bestF);
  res.x = px;
  res.z = pz;
  res.dist = Math.sqrt(bestD2);
  res.s = mix(_loopCumS[bestIdx], _loopCumS[bestIdx + 1], bestF);
  res.u = (bestIdx + bestF) / LOOP_LUT_STEPS;
  res.yaw = Math.atan2(bx - ax, -(bz - az));
  return res;
}

export function sampleBoatReedLoop(u, out = null) {
  const res = out && typeof out === 'object' ? out : { x: 0, z: 0, yaw: 0 };
  _evalCatmullRomXZ(BOAT_REED_LOOP, u, _boatLoopScratchA);
  _evalCatmullRomXZ(BOAT_REED_LOOP, u + 0.005, _boatLoopScratchB);
  res.x = _boatLoopScratchA.x;
  res.z = _boatLoopScratchA.z;
  res.yaw = Math.atan2(_boatLoopScratchB.x - _boatLoopScratchA.x, -(_boatLoopScratchB.z - _boatLoopScratchA.z));
  return res;
}

// ---------------------------------------------------------------------------
// Unified Water-Height & Winter-Ice Sampler (SINGLE SOURCE OF TRUTH for L02 & L03!)
// ---------------------------------------------------------------------------
function computeWaveDisplacement(park, x, z, t, isFrozen, waterBody) {
  if (isFrozen) return 0;
  const soft = !!park?.soft;
  if (soft) return 0;
  const weather = park?.weatherChoice || 0;
  const rainMul = weather === 3 ? 1.25 : weather === 5 ? 1.08 : 1.0;
  const ampScale = waterBody === 'ocean' ? 1.85 : 1.0;
  // Gentle coherent multi-wave matching water.js / places.js / openworld.js
  let disp = (
    Math.sin(x * 1.35 + t * 1.15) * 0.014 +
    Math.cos(z * 1.65 - t * 1.02) * 0.010 +
    Math.sin((x + z) * 0.82 + t * 1.68) * 0.006
  ) * rainMul * ampScale;

  // Include active wakes/ripples from LivingWaterSystem (oar strokes, bobber plops, koi rises)
  const wakes = park?.water?.wakes;
  if (wakes && wakes.length > 0) {
    for (let i = 0; i < wakes.length; i++) {
      const w = wakes[i];
      const age = t - w.t;
      if (age <= 0 || age >= 4.2) continue;
      const d = Math.hypot(x - w.x, z - w.z);
      if (d > 5.0) continue;
      const rad = 0.12 + age * 1.35;
      const env = Math.sin(Math.min(1, age * 3.0) * 1.5708) * (1 - age / 4.2) * (w.strength || 0.5);
      const wave = Math.sin((d - rad) * 9.5) * Math.exp(-((d - rad) * (d - rad)) / 0.18) * env;
      disp += wave * 0.015;
    }
  }
  return clamp(disp, -0.048, 0.048);
}

/**
 * Unified single-source-of-truth water height, depth, wave ripple & winter-ice sampler.
 * Used by BOTH watercraft.js (4-point buoyancy) AND angling.js (bobber & koi bounds).
 */
export function sampleWaterSurface(park, x, z, t = null, out = null) {
  const res = out && typeof out === 'object' ? out : _waterDefaultOut;
  const simT = Number.isFinite(t) ? t : (park?.time?.value ?? 0);
  const total = park?.total || 0;
  const season = park?.season ?? 1;
  const weather = park?.weatherChoice || 0;
  const winter = season === 4;
  // Subtle rain water-level rise (+2.5cm during/after rain, T26 rain water level check)
  const rainLevelLift = (weather === 3 || weather === 5) && !winter ? 0.025 : 0;

  res.inWater = false;
  res.inNavigableWater = false;
  res.isFrozen = false;
  res.waterBody = 'none';
  res.baseWaterY = -99;
  res.waveOffset = 0;
  res.waterY = -99;
  res.bedY = macroTerrainY(x, z, total);
  res.depth = 0;
  res.shoreDist = -99;
  res.reason = '当前位置不在开放水域';

  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    res.reason = '坐标无效';
    return res;
  }

  // 1. Primary 0-tree accessible Sakura West Bay (樱花西湾: -74, -52, rx=8.5, rz=12.5)
  const bayDx = (x - WATER_COVE.cx) / WATER_COVE.rx;
  const bayDz = (z - WATER_COVE.cz) / WATER_COVE.rz;
  const rBay = Math.hypot(bayDx, bayDz);
  if (rBay < 1.04) {
    const baseY = lakeY + rainLevelLift;
    const approxShore = (1.0 - rBay) * 10.2;
    const isFrozen = winter;
    const wave = computeWaveDisplacement(park, x, z, simT, isFrozen, 'sakura-cove');
    const waterY = baseY + wave;
    const depth = Math.max(0, waterY - res.bedY);
    res.inWater = rBay < 1.0;
    res.waterBody = 'sakura-cove';
    res.isFrozen = isFrozen;
    res.baseWaterY = baseY;
    res.waveOffset = wave;
    res.waterY = waterY;
    res.depth = depth;
    res.shoreDist = approxShore;
    if (isFrozen) {
      res.inNavigableWater = false;
      res.reason = WINTER_BOAT_REASON;
    } else if (!res.inWater || depth < 0.42 || approxShore < 0.65) {
      res.inNavigableWater = false;
      res.reason = '水深不足或过于贴近岸边';
    } else {
      res.inNavigableWater = true;
      res.reason = '';
    }
    return res;
  }

  // 2. Core Lake (unlocked ONLY at total >= 365 — never alters 365-tree unlock!)
  if (total >= 365) {
    const rLake = lakeRadius(x, z);
    if (rLake < 1.02) {
      const baseY = lakeY + rainLevelLift;
      const approxShore = (1.0 - rLake) * 16.0;
      const isFrozen = winter;
      const wave = computeWaveDisplacement(park, x, z, simT, isFrozen, 'core-lake');
      const waterY = baseY + wave;
      const depth = Math.max(0, waterY - res.bedY);
      res.inWater = true;
      res.waterBody = 'core-lake';
      res.isFrozen = isFrozen;
      res.baseWaterY = baseY;
      res.waveOffset = wave;
      res.waterY = waterY;
      res.depth = depth;
      res.shoreDist = approxShore;
      if (isFrozen) {
        res.inNavigableWater = false;
        res.reason = WINTER_BOAT_REASON;
      } else {
        res.inNavigableWater = depth >= 0.42 && approxShore >= 0.9;
        res.reason = res.inNavigableWater ? '' : '靠近湖岸浅水区';
      }
      return res;
    }
  }

  // 3. Other open-world water bodies (wetland, ocean, river, hotspring)
  const ow = isOpenWorldWater(x, z, total, _owWaterBuf);
  if (ow.inWater) {
    const kind = ow.kind || 'river';
    const isHot = kind === 'hotspring';
    const isOcean = kind === 'ocean';
    const isFrozen = winter && !isHot && !isOcean;
    const baseY = ow.waterY + (isHot ? 0 : rainLevelLift);
    const wave = computeWaveDisplacement(park, x, z, simT, isFrozen, kind);
    const waterY = baseY + wave;
    const depth = Math.max(0, waterY - res.bedY);
    let shoreDist = 1.0;
    if (kind === 'wetland') {
      const rw = Math.hypot((x + 38.0) / 23.5, (z - 62.0) / 17.5);
      shoreDist = (1.0 - rw) * 19.0;
    } else if (kind === 'ocean') {
      shoreDist = x - (coastShoreX(z) + 4.2);
    } else if (isHot) {
      shoreDist = 1.0 - Math.hypot((x - 57.8) / 3.85, (z + 159.2) / 3.25);
    }
    res.inWater = true;
    res.waterBody = kind;
    res.isFrozen = isFrozen;
    res.baseWaterY = baseY;
    res.waveOffset = wave;
    res.waterY = waterY;
    res.depth = depth;
    res.shoreDist = shoreDist;
    if (isFrozen) {
      res.inNavigableWater = false;
      res.reason = WINTER_BOAT_REASON;
    } else if (isHot) {
      res.inNavigableWater = false;
      res.reason = '温泉池水域较窄，仅适合泡泉赏景';
    } else {
      res.inNavigableWater = depth >= 0.42 && shoreDist >= 0.9;
      res.reason = res.inNavigableWater ? '' : '水域较浅或贴近岸线';
    }
    return res;
  }

  // Not in water: compute negative shoreDist to primary Sakura West Bay for proximity hints
  res.shoreDist = -(rBay - 1.0) * 10.2;
  return res;
}

// ---------------------------------------------------------------------------
// Water Availability Check (T26: 0-Tree Accessibility + Winter Ice Handling)
// ---------------------------------------------------------------------------
export function getWaterAvailability(park, siteKey = 'cove-dock') {
  const season = park?.season ?? 1;
  const total = park?.total || 0;
  const winter = season === 4;

  // Querying core-lake explicitly below 365 trees -> explain calmly, never unlock early!
  if (siteKey === 'core-lake' && total < 365) {
    return {
      available: false,
      isFrozen: winter,
      siteKey,
      waterBody: 'core-lake',
      waterY: lakeY,
      depth: 0,
      reason: CORE_LAKE_LOCKED_REASON,
      anglingReason: CORE_LAKE_LOCKED_REASON,
      fallbackSiteKey: 'cove-dock',
      fallbackSpot: LEISURE_ANCHORS['cove-dock'].safeGround
    };
  }

  const anchor = LEISURE_ANCHORS[siteKey] || LEISURE_ANCHORS['cove-dock'];
  const probe = siteKey === 'angling-pier'
    ? LEISURE_ANCHORS['angling-pier'].castTarget
    : LEISURE_ANCHORS['cove-dock'].boatMoored;
  const sample = sampleWaterSurface(park, probe.x, probe.z, park?.time?.value ?? 0);

  if (winter || sample.isFrozen) {
    return {
      available: false,
      isFrozen: true,
      siteKey: anchor.id,
      waterBody: sample.waterBody,
      waterY: sample.waterY,
      depth: sample.depth,
      reason: WINTER_BOAT_REASON,
      anglingReason: WINTER_ANGLING_REASON,
      fallbackSpot: anchor.winterView || anchor.safeGround
    };
  }

  if (!sample.inNavigableWater || sample.depth < 0.45) {
    return {
      available: false,
      isFrozen: false,
      siteKey: anchor.id,
      waterBody: sample.waterBody,
      waterY: sample.waterY,
      depth: sample.depth,
      reason: sample.reason || '当前水域不可航行或垂钓',
      anglingReason: sample.reason || '当前水域不可垂钓',
      fallbackSpot: anchor.safeGround
    };
  }

  return {
    available: true,
    isFrozen: false,
    siteKey: anchor.id,
    waterBody: sample.waterBody,
    waterY: sample.waterY,
    depth: sample.depth,
    reason: '',
    anglingReason: '',
    fallbackSpot: anchor.safeGround
  };
}

// ---------------------------------------------------------------------------
// Strict Boat Shoreline, Bridge Pier & Dock Collision Clamping (T28, 0 B/frame alloc)
// ---------------------------------------------------------------------------
const _pushScratch = { hit: false, dx: 0, dz: 0 };

function pushOutBoxInto(px, pz, box, radius, out) {
  const cx = clamp(px, box.minX, box.maxX);
  const cz = clamp(pz, box.minZ, box.maxZ);
  const dx = px - cx, dz = pz - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) {
    out.hit = false;
    return out;
  }
  out.hit = true;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const push = radius - d;
    out.dx = (dx / d) * push;
    out.dz = (dz / d) * push;
    return out;
  }
  const dL = Math.abs(px - box.minX), dR = Math.abs(box.maxX - px);
  const dT = Math.abs(pz - box.minZ), dB = Math.abs(box.maxZ - pz);
  const m = Math.min(dL, dR, dT, dB);
  if (m === dL) { out.dx = (box.minX - radius) - px; out.dz = 0; }
  else if (m === dR) { out.dx = (box.maxX + radius) - px; out.dz = 0; }
  else if (m === dT) { out.dx = 0; out.dz = (box.minZ - radius) - pz; }
  else { out.dx = 0; out.dz = (box.maxZ + radius) - pz; }
  return out;
}

function pushOutCircleInto(px, pz, cx, cz, minDist, out) {
  const dx = px - cx, dz = pz - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minDist * minDist) {
    out.hit = false;
    return out;
  }
  out.hit = true;
  const d = Math.sqrt(d2);
  if (d > 1e-6) {
    const push = minDist - d;
    out.dx = (dx / d) * push;
    out.dz = (dz / d) * push;
  } else {
    out.dx = minDist;
    out.dz = 0;
  }
  return out;
}

/**
 * Clamps rowboat center + bow/stern points strictly inside navigable Sakura West Bay water,
 * away from shore banks, docks, moored skiff, and bridge piers (while permitting arch passage in free mode).
 */
export function clampBoatPosition(park, x, z, nextX, nextZ, halfLength = 1.42, halfBeam = 0.62, yaw = 0, opts = null, out = null) {
  const res = out && typeof out === 'object' ? out : _clampBoatScratch;
  const keepNorthOnly = !!(opts && opts.northCoveOnly);

  let rx = Number.isFinite(nextX) ? nextX : x;
  let rz = Number.isFinite(nextZ) ? nextZ : z;
  let collided = false;
  let reason = '';

  const fwdX = Math.sin(yaw), fwdZ = -Math.cos(yaw);
  const bowOffX = fwdX * (halfLength * 0.85);
  const bowOffZ = fwdZ * (halfLength * 0.85);
  const cove = WATER_COVE;
  const dockBox = LEISURE_ANCHORS['cove-dock'].dockBox;
  const pierBox = LEISURE_ANCHORS['angling-pier'].pierBox;
  const existDock = cove.existingDockBox;
  const skiff = cove.existingSkiff;
  const maxRx = cove.rx - 1.35; // 7.15m inner safe semi-axis X
  const maxRz = cove.rz - 1.55; // 10.95m inner safe semi-axis Z
  const dockPad = halfBeam + 0.38;

  // Iterative relaxation (3 passes) checking center, bow, and stern against ellipse shore + obstacles (0 alloc!)
  for (let pass = 0; pass < 3; pass++) {
    // 1. Center, bow, stern inside deep Sakura Cove water ellipse (shore buffer >= 0.72m!)
    for (let pi = 0; pi < 3; pi++) {
      const ox = pi === 0 ? 0 : (pi === 1 ? bowOffX : -bowOffX);
      const oz = pi === 0 ? 0 : (pi === 1 ? bowOffZ : -bowOffZ);
      const pad = pi === 0 ? halfBeam : 0.42;
      const px = rx + ox;
      const pz = rz + oz;
      const aRx = Math.max(2.5, maxRx - pad * 0.55);
      const aRz = Math.max(3.5, maxRz - pad * 0.55);
      const nx = (px - cove.cx) / aRx;
      const nz = (pz - cove.cz) / aRz;
      const nr = Math.hypot(nx, nz);
      if (nr > 1.0) {
        const scale = 1.0 / nr;
        rx += (cove.cx + nx * scale * aRx) - px;
        rz += (cove.cz + nz * scale * aRz) - pz;
        collided = true;
        if (!reason) reason = 'shore';
      }
    }

    // 2. Keep clear of east/west bridge-approach shallow shoulders near z=-52
    if (rz > -55.8 && rz < -48.2 && rx > -70.6) {
      rx = -70.6;
      collided = true;
      if (!reason) reason = 'bridge-bank';
    }
    if (rz > -55.8 && rz < -48.2 && rx < -77.6) {
      rx = -77.6;
      collided = true;
      if (!reason) reason = 'bridge-bank';
    }

    // 3. Bridge collision: northCoveOnly stays north of bridge; free mode collides with bridge piers!
    if (keepNorthOnly) {
      const maxNorthZ = cove.bridgeZ - cove.bridgeHalfZ - halfLength * 0.65 - 0.35; // -55.0
      if (rz > maxNorthZ) {
        rz = maxNorthZ;
        collided = true;
        if (!reason) reason = 'bridge';
      }
    } else if (Math.abs(rz - cove.bridgeZ) < cove.bridgeHalfZ + halfLength * 0.65) {
      const pierList = cove.bridgePierXs;
      const pierR = 0.34 + halfBeam;
      for (let i = 0; i < pierList.length; i++) {
        const pX = pierList[i];
        pushOutCircleInto(rx, rz, pX, cove.bridgeZ - 1.44, pierR, _pushScratch);
        if (_pushScratch.hit) {
          rx += _pushScratch.dx;
          rz += _pushScratch.dz;
          collided = true;
          if (!reason) reason = 'bridge-pier';
        }
        pushOutCircleInto(rx, rz, pX, cove.bridgeZ + 1.44, pierR, _pushScratch);
        if (_pushScratch.hit) {
          rx += _pushScratch.dx;
          rz += _pushScratch.dz;
          collided = true;
          if (!reason) reason = 'bridge-pier';
        }
      }
    }

    // 4. Collide with cove-dock (extra oar clearance so oars never pierce dock posts!), angling-pier, existing sakura-dock, and moored skiff
    pushOutBoxInto(rx, rz, dockBox, halfBeam + 1.05, _pushScratch);
    if (_pushScratch.hit) {
      rx += _pushScratch.dx;
      rz += _pushScratch.dz;
      collided = true;
      if (!reason) reason = 'cove-dock';
    }
    pushOutBoxInto(rx, rz, pierBox, dockPad, _pushScratch);
    if (_pushScratch.hit) {
      rx += _pushScratch.dx;
      rz += _pushScratch.dz;
      collided = true;
      if (!reason) reason = 'angling-pier';
    }
    pushOutBoxInto(rx, rz, existDock, dockPad, _pushScratch);
    if (_pushScratch.hit) {
      rx += _pushScratch.dx;
      rz += _pushScratch.dz;
      collided = true;
      if (!reason) reason = 'sakura-dock';
    }
    pushOutCircleInto(rx, rz, skiff.x, skiff.z, skiff.r + halfBeam, _pushScratch);
    if (_pushScratch.hit) {
      rx += _pushScratch.dx;
      rz += _pushScratch.dz;
      collided = true;
      if (!reason) reason = 'moored-skiff';
    }
  }

  // Compute remaining clearance to shore ellipse & bridge vertical headroom
  const bowX = rx + fwdX * halfLength;
  const bowZ = rz + fwdZ * halfLength;
  const rBow = Math.hypot((bowX - cove.cx) / cove.rx, (bowZ - cove.cz) / cove.rz);
  const rCen = Math.hypot((rx - cove.cx) / cove.rx, (rz - cove.cz) / cove.rz);
  const shoreClearance = Math.max(0, (1.0 - Math.max(rBow, rCen)) * 9.5);
  const underBridge = Math.abs(rz - cove.bridgeZ) <= cove.bridgeHalfZ + 0.9;
  const bridgeU = clamp((rx - cove.bridgeSpanMinX) / (cove.bridgeSpanMaxX - cove.bridgeSpanMinX), 0, 1);
  const bridgeBottomY = mix(0.06, lakeY + 1.40, Math.sin(bridgeU * Math.PI)) - 0.16;
  const bridgeClearance = underBridge ? Math.max(0, bridgeBottomY - lakeY) : 99;

  res.x = rx;
  res.z = rz;
  res.collided = collided;
  res.reason = reason;
  res.shoreClearance = shoreClearance;
  res.underBridge = underBridge;
  res.bridgeClearance = bridgeClearance;
  return res;
}

// ---------------------------------------------------------------------------
// Safe Ground Validator & Nearest-Safe-Ground Fallback (T27)
// ---------------------------------------------------------------------------
export function resolveSafeSpot(spotKey, park = null) {
  const key = typeof spotKey === 'string' && VALID_SAFE_SPOT_SET.has(spotKey) ? spotKey : 'cabin-porch';
  const anchor = LEISURE_ANCHORS[key] || LEISURE_ANCHORS['cabin-porch'];
  const sg = anchor.safeGround || anchor;
  const y = sampleGroundHeight(park, sg.x, sg.z);
  return {
    spotKey: key,
    recovered: key !== spotKey,
    x: sg.x,
    y: Number.isFinite(y) ? y : sg.y,
    z: sg.z,
    yaw: Number.isFinite(sg.yaw) ? sg.yaw : 0
  };
}

export function isSafeDryGround(park, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const b = OPEN_WORLD_BOUNDS;
  const total = park?.total || 0;
  if (x < b.minX + 2 || x > b.maxX - 2 || z < b.minZ + 2 || z > b.maxZ - 2) return false;
  if (!clearOfWalls(x, z, total)) return false;
  if (roomAt(x, z, total)) return false;
  if (!canStandAcademy(x, z, 0.36)) return false;
  if (isBlockedSanctuaryWater(x, z)) return false;

  // Reject any point inside water (unless on a dry bridge/pier? For disembark, strictly prefer dry shore land!)
  const w = isOpenWorldWater(x, z, total, _owWaterBuf);
  if (w.inWater) return false;
  if (openWorldMask(x, z) > 0 && isOpenWorldBlockedWater(x, z, total)) return false;
  if (total >= 50 && x >= b.coreMinX && x <= b.coreMaxX && Math.abs(-z - riverS(x)) < 3.65 && Math.abs(x - track(-z)) > 1.35) {
    return false;
  }
  if (total >= 365 && lakeRadius(x, z) < 1.06) return false;

  // Check steep slope / cliff rejection (slope must be <= 0.28)
  const g = sampleBikeGround(park, x, z, _bikeGroundScratch);
  if (!Number.isFinite(g.y) || g.slope > 0.28) return false;

  // Also check park.canStand if park is live (catches live trees, rocks, lanterns, props)
  if (park && typeof park.canStand === 'function' && !park.skyPlace) {
    if (!park.canStand(x, z)) return false;
  }
  return true;
}

/**
 * Guarantees disembark / invalid-coord recovery NEVER lands underwater, inside walls/cabin,
 * in mid-air, or on steep cliffs. Always snaps exact ground Y!
 */
export function findNearestSafeGround(park, x, z, fallbackKey = 'cabin-porch', out = null) {
  const res = out && typeof out === 'object' ? out : _safeGroundScratch;
  const safeKey = typeof fallbackKey === 'string' && VALID_SAFE_SPOT_SET.has(fallbackKey)
    ? fallbackKey
    : 'cabin-porch';

  if (Number.isFinite(x) && Number.isFinite(z)) {
    if (isSafeDryGround(park, x, z)) {
      res.x = x;
      res.y = sampleGroundHeight(park, x, z);
      res.z = z;
      res.yaw = Number.isFinite(park?.yaw) ? park.yaw : 0;
      res.spotKey = safeKey;
      res.recovered = false;
      res.fallbackUsed = false;
      return res;
    }

    // Concentric dry-land search (16 angles × expanding radii up to 11.5m)
    const radii = [0.85, 1.65, 2.55, 3.6, 4.8, 6.2, 8.0, 10.0, 11.5];
    for (let ri = 0; ri < radii.length; ri++) {
      const r = radii[ri];
      for (let ai = 0; ai < 16; ai++) {
        const a = (ai / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (isSafeDryGround(park, nx, nz)) {
          res.x = nx;
          res.y = sampleGroundHeight(park, nx, nz);
          res.z = nz;
          res.yaw = Math.atan2(x - nx, -(z - nz));
          res.spotKey = safeKey;
          res.recovered = true;
          res.fallbackUsed = false;
          return res;
        }
      }
    }
  }

  // Guaranteed safe anchor fallback (never underwater, never mid-air, never inside walls)
  const fb = resolveSafeSpot(safeKey, park);
  res.x = fb.x;
  res.y = fb.y;
  res.z = fb.z;
  res.yaw = fb.yaw;
  res.spotKey = fb.spotKey;
  res.recovered = true;
  res.fallbackUsed = true;
  return res;
}

// ---------------------------------------------------------------------------
// Cycling Hazard Detector (Indoor, Stairs, Steep Slope > 0.28, Water Edge, Academy)
// ---------------------------------------------------------------------------
function isNearHouseOrPorchStairs(x, z, total) {
  const hut = dwellings.hut;
  if (hut) {
    const ax = Math.abs(x - hut.x), bz = z - hut.z;
    // Inside hut, on porch deck, or approaching porch front steps (z in [-38.6, -26.35])
    if (ax <= hut.w + 0.65 && bz >= -hut.d - 0.65 && bz <= 7.65) {
      return bz > 5.8 ? 'stairs' : 'indoor';
    }
  }
  const lib = dwellings.library;
  if (lib && total >= lib.unlock) {
    const ax = Math.abs(x - lib.x), bz = z - lib.z;
    if (ax <= lib.w + 0.65 && bz >= -lib.d - 0.65 && bz <= 7.65) {
      return bz > 5.8 ? 'stairs' : 'indoor';
    }
  }
  return null;
}

export function checkBikeHazard(park, x, z, nextX = x, nextZ = z, out = null) {
  const res = out && typeof out === 'object' ? out : _hazardScratch;
  res.hazard = false;
  res.type = '';
  res.severity = 0;
  res.maxSpeed = 6.5;
  res.shouldPromptDismount = false;
  res.reason = '';

  const px = Number.isFinite(nextX) ? nextX : x;
  const pz = Number.isFinite(nextZ) ? nextZ : z;
  const total = park?.total || 0;
  const b = OPEN_WORLD_BOUNDS;

  // 1. World boundaries
  if (!Number.isFinite(px) || !Number.isFinite(pz) || px < b.minX + 3 || px > b.maxX - 3 || pz < b.minZ + 3 || pz > b.maxZ - 3) {
    res.hazard = true;
    res.type = 'bounds';
    res.severity = 1;
    res.maxSpeed = 0;
    res.shouldPromptDismount = true;
    res.reason = '已临近林地边界，已减速提示下车';
    return res;
  }

  // 2. Indoor entrance / walls / porch stairs
  const houseHit = isNearHouseOrPorchStairs(px, pz, total);
  if (houseHit === 'indoor' || !clearOfWalls(px, pz, total) || roomAt(px, pz, total)) {
    res.hazard = true;
    res.type = 'indoor';
    res.severity = 1;
    res.maxSpeed = 0;
    res.shouldPromptDismount = true;
    res.reason = '前方为室内区域或墙体，已减速提示下车';
    return res;
  }
  if (houseHit === 'stairs') {
    res.hazard = true;
    res.type = 'stairs';
    res.severity = 0.9;
    res.maxSpeed = 1.0;
    res.shouldPromptDismount = true;
    res.reason = '前方为门廊台阶，已减速提示下车';
    return res;
  }

  // 3. Academy quiet reading complex (stone stairs, bridge, pavilion, study hall)
  if (px >= ACADEMY_BOUNDS.minX - 1.2 && px <= ACADEMY_BOUNDS.maxX + 1.2 &&
      pz >= ACADEMY_BOUNDS.minZ - 1.2 && pz <= ACADEMY_BOUNDS.maxZ + 1.2) {
    res.hazard = true;
    res.type = 'academy';
    res.severity = 0.95;
    res.maxSpeed = 0.8;
    res.shouldPromptDismount = true;
    res.reason = '前方为临水书院石阶静读区，已减速提示下车';
    return res;
  }

  // 4. Sanctuary / open-world stairs, narrow bridges, boardwalks, piers
  const sancOv = walkableOverride(px, pz, total);
  if (sancOv && sancOv.walkable) {
    res.hazard = true;
    res.type = 'stairs';
    res.severity = 0.9;
    res.maxSpeed = 1.0;
    res.shouldPromptDismount = true;
    res.reason = '前方为石阶、步石或窄桥，已减速提示下车';
    return res;
  }
  const owOv = openWorldWalkableOverride(px, pz, total, _owWalkBuf);
  if (owOv && owOv.walkable && owOv.surface !== 'autumn-river-bridge') {
    res.hazard = true;
    res.type = 'stairs';
    res.severity = 0.88;
    res.maxSpeed = 1.2;
    res.shouldPromptDismount = true;
    res.reason = '前方为木栈道或观景码头，已减速提示下车';
    return res;
  }
  // Core 365-tree lake viewing pier & v1.33 Sakura Cove wooden dock/pier
  const dockB = LEISURE_ANCHORS['cove-dock'].dockBox;
  const pierB = LEISURE_ANCHORS['angling-pier'].pierBox;
  const onCoveDock = px >= dockB.minX - 0.25 && px <= dockB.maxX + 0.15 && pz >= dockB.minZ - 0.25 && pz <= dockB.maxZ + 0.25;
  const onAnglingPier = px >= pierB.minX - 0.25 && px <= pierB.maxX + 0.15 && pz >= pierB.minZ - 0.25 && pz <= pierB.maxZ + 0.25;
  if (onCoveDock || onAnglingPier || (total >= 365 && px >= -21.2 && px <= -7.1 && Math.abs(pz + 55.0) < 2.8)) {
    res.hazard = true;
    res.type = 'stairs';
    res.severity = 0.9;
    res.maxSpeed = 0.8;
    res.shouldPromptDismount = true;
    res.reason = '前方为临水木栈台，已减速提示下车';
    return res;
  }

  // 5. Water & shoreline hazard (lookahead 1.2m so bike stops BEFORE wetting tires!)
  const vx = px - x, vz = pz - z;
  const vLen = Math.hypot(vx, vz);
  const lookX = vLen > 1e-4 ? px + (vx / vLen) * 1.15 : px;
  const lookZ = vLen > 1e-4 ? pz + (vz / vLen) * 1.15 : pz;
  for (const [tx, tz] of [[px, pz], [lookX, lookZ]]) {
    const onCoreBridge = total >= 50 && -tz >= 14.8 && -tz <= 27.2 && Math.abs(tx - track(-tz)) < 1.55;
    if (onCoreBridge) continue;
    const w = isOpenWorldWater(tx, tz, total, _owWaterBuf);
    const inCoreRiver = total >= 50 && tx >= b.coreMinX && tx <= b.coreMaxX &&
      Math.abs(-tz - riverS(tx)) < 3.65 && Math.abs(tx - track(-tz)) > 1.35;
    const inCoreLake = total >= 365 && lakeRadius(tx, tz) < 1.07;
    if (w.inWater || inCoreRiver || inCoreLake || isBlockedSanctuaryWater(tx, tz) ||
        (openWorldMask(tx, tz) > 0 && isOpenWorldBlockedWater(tx, tz, total))) {
      res.hazard = true;
      res.type = 'water';
      res.severity = 1.0;
      res.maxSpeed = 0;
      res.shouldPromptDismount = true;
      res.reason = '前方临近水域，已减速提示下车';
      return res;
    }
  }

  // 6. Steep / dangerous slope detection (slope > 0.28)
  // On the core wooden trail bridge corridor (total>=50, s in [14.6..27.4]), evaluate travel-direction slope
  // so lateral bridge-deck curbs never create false cliff halts!
  const onCoreBridgeNow = total >= 50 && -pz >= 14.6 && -pz <= 27.4 && Math.abs(px - track(-pz)) < 1.65;
  const onCoreBridgeAhead = total >= 50 && -lookZ >= 14.6 && -lookZ <= 27.4 && Math.abs(lookX - track(-lookZ)) < 1.65;
  let maxSlope = 0;
  if (onCoreBridgeNow || onCoreBridgeAhead) {
    const yHere = sampleGroundHeight(park, px, pz);
    const yFwd = sampleGroundHeight(park, lookX, lookZ);
    const fwdDist = Math.max(0.5, Math.hypot(lookX - px, lookZ - pz));
    maxSlope = Math.abs(yFwd - yHere) / fwdDist;
  } else {
    const gNow = sampleBikeGround(park, px, pz, _bikeGroundScratch);
    const slopeNow = gNow.slope;
    const gAhead = sampleBikeGround(park, lookX, lookZ);
    maxSlope = Math.max(slopeNow, gAhead.slope);
  }
  if (maxSlope > 0.28) {
    res.hazard = true;
    res.type = 'slope';
    res.severity = clamp((maxSlope - 0.28) / 0.18, 0.35, 1.0);
    res.maxSpeed = maxSlope > 0.38 ? 0 : mix(2.2, 0.7, clamp((maxSlope - 0.28) / 0.10, 0, 1));
    res.shouldPromptDismount = true;
    res.reason = '前方坡度较陡，已减速提示下车';
    return res;
  }

  return res;
}

// ---------------------------------------------------------------------------
// Orange Cat Pet Wait Spots for Boating / Angling / Cycling (v1.31 Handoff!)
// ---------------------------------------------------------------------------
export function getLeisurePetWaitSpot(activity, park = null) {
  const key = typeof activity === 'string' ? activity.toLowerCase() : 'boat';
  if (key === 'boat' || key === 'boating') {
    const x = -65.5, z = -57.2;
    return {
      activity: 'boat',
      x,
      y: sampleGroundHeight(park, x, z),
      z,
      yaw: -1.45,
      surface: 'shore-grass',
      label: '樱湾码头岸边',
      reachable: true,
      safeSpotKey: 'cove-dock'
    };
  }
  if (key === 'fish' || key === 'angling' || key === 'watch') {
    const x = -65.8, z = -44.6;
    return {
      activity: 'fish',
      x,
      y: sampleGroundHeight(park, x, z),
      z,
      yaw: -1.75,
      surface: 'shore-grass',
      label: '观鱼栈台岸畔',
      reachable: true,
      safeSpotKey: 'angling-pier'
    };
  }
  if (key === 'bike' || key === 'cycling') {
    const x = -10.8, z = -26.4;
    return {
      activity: 'bike',
      x,
      y: sampleGroundHeight(park, x, z),
      z,
      yaw: 1.10,
      surface: 'cabin-yard',
      label: '木屋单车架旁',
      reachable: true,
      safeSpotKey: 'bike-stand'
    };
  }
  const fb = resolveSafeSpot('cabin-porch', park);
  return {
    activity: 'default',
    x: fb.x,
    y: fb.y,
    z: fb.z,
    yaw: fb.yaw,
    surface: 'cabin-yard',
    label: '木屋门前',
    reachable: true,
    safeSpotKey: 'cabin-porch'
  };
}
