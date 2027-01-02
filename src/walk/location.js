// SPDX-License-Identifier: MPL-2.0
// 纯 JS 共享位置解析、序列化与投影模块（零 DOM / 零 Three.js 依赖）。
// 统一服务于 worldmap.js、park.js、walk.js、web-share 与 Node 离线断言测试。
import {cloudChain} from './outeranchors.js';
import {track, clamp, mix, dateText, monthText, weekKey, dwellings, northLandmark, sanctuaryTrailEnd} from './atlas.js';

export const LEGACY_PLACES = [
  'pavilion', 'waterfall', 'camp', 'bamboo', 'observatory', 'skyisland',
  'meadow', 'mirror', 'grotto', 'worldtree', 'cliff', 'skybridge'
];
export const REGION_LANDMARK_IDS = [
  'hotspring', 'coast', 'wetland', 'ruins',
  'sakurabridge', 'bamboospring', 'autumnridge', 'deepcavern', 'cloudchain'
];
export const PLACES = [...LEGACY_PLACES, ...REGION_LANDMARK_IDS];
export const SKY_PLACES = ['skyisland', 'skybridge', 'cloudchain'];
export const GROUND_PLACES = PLACES.filter(id => !SKY_PLACES.includes(id));
export const HUBS = ['home', 'hut', 'bridge', 'lake', 'library'];
export const REGIONS = [
  'valley', 'sakura', 'bamboo', 'autumn', 'hotspring',
  'coast', 'wetland', 'clouds', 'underground', 'ruins'
];
export const SLOT_NAMES = ['归途风铃 · 甲', '归途风铃 · 乙', '归途风铃 · 丙'];
export const SLOT_SHORT = ['甲', '乙', '丙'];

const PLACE_SET = new Set(PLACES);
const GROUND_PLACE_SET = new Set(GROUND_PLACES);
const SKY_PLACE_SET = new Set(SKY_PLACES);
const HUB_SET = new Set(HUBS);
const REGION_SET = new Set(REGIONS);

// 十大开放世界区域纯数据元信息（零 DOM / 零 Three.js，与 openworld.js REGION_DEFS 逐项一致）
export const REGION_META = [
  {id: 'valley', name: '晨曦山谷', subtitle: '溪桥木屋 · 初心林径', center: [0, -22], bounds: [-28, 28, -46, 16], color: '#7db874'},
  {id: 'sakura', name: '樱花湖畔', subtitle: '水镜落樱 · 轻舟花湾', center: [-62, -46], bounds: [-152, -20, -78, 16], color: '#e7a4bc'},
  {id: 'bamboo', name: '幽深竹海', subtitle: '翠篁山泉 · 听雨藏书', center: [58, -74], bounds: [8, 140, -116, -44], color: '#4f9c76'},
  {id: 'autumn', name: '金秋高原', subtitle: '风车麦浪 · 追风银杏', center: [86, -26], bounds: [26, 160, -48, 10], color: '#ddb25e'},
  {id: 'hotspring', name: '雪山温泉', subtitle: '苍松暖泉 · 踏雪远眺', center: [56, -158], bounds: [22, 174, -235, -116], color: '#c8e0ee'},
  {id: 'coast', name: '海滨小镇', subtitle: '潮声灯塔 · 落日栈桥', center: [132, 34], bounds: [64, 185, 6, 120], color: '#6cb7d4'},
  {id: 'wetland', name: '萤火湿地', subtitle: '曲桥荷塘 · 夏夜流萤', center: [-38, 62], bounds: [-152, 64, 16, 120], color: '#5fa89c'},
  {id: 'clouds', name: '云上群岛', subtitle: '浮岛虹桥 · 穿云天瀑', center: [0, -56], bounds: [-185, 185, -235, 120], color: '#a9cef4', sky: true},
  {id: 'underground', name: '地下世界', subtitle: '星萤晶洞 · 幽湖石钟', center: [-64, -92], bounds: [-140, -24, -126, -72], color: '#6b84b8'},
  {id: 'ruins', name: '古老遗迹', subtitle: '断门石碑 · 藤蔓望塔', center: [-96, -158], bounds: [-185, -36, -235, -122], color: '#9c9684'}
];
const REGION_MAP = new Map(REGION_META.map(r => [r.id, r]));

export const HUB_DEFS = {
  home: {id: 'home', name: '林地入口', region: 'valley', x: 0, z: 0, y: 0, sky: 0, unlock: 0, visit: {x: 0, z: 0, yaw: .12, pitch: .03}},
  hut: {id: 'hut', name: '林间木屋', region: 'valley', x: dwellings.hut.x, z: dwellings.hut.z, y: dwellings.hut.y, sky: 0, unlock: 0, visit: {x: -8.9, z: -21.5, yaw: -.35, pitch: .16}},
  bridge: {id: 'bridge', name: '溪流木桥', region: 'valley', x: track(21), z: -21, y: 0, sky: 0, unlock: 50, visit: {x: track(12), z: -12, yaw: -.07, pitch: -.01}},
  lake: {id: 'lake', name: '湖畔观景台', region: 'sakura', x: -20, z: -55, y: .13, sky: 0, unlock: 365, visit: {x: -16.2, z: -55, yaw: -1.45, pitch: -.04}},
  library: {id: 'library', name: '个人图书馆', region: 'bamboo', x: dwellings.library.x, z: dwellings.library.z, y: dwellings.library.y, sky: 0, unlock: 1000, visit: {x: 12.64, z: -52.35, yaw: .30, pitch: .14}}
};

// 与 sanctuaries.js / realms.js 保持逐项一致的纯数据几何定义，使 Node 测试无需加载 Three.js
const originalSites = [
  {id: 'pavilion', region: 'valley', name: '东坡听风茶亭', x: 16.8, z: -11.5, y: 0, r: 6.8, sky: 0, visit: {x:20.0,z:-4.2,yaw:-.44,pitch:.18}},
  {id: 'observatory', region: 'valley', name: '西坡观星台', x: -17.5, z: -10.5, y: 0, r: 7.0, sky: 0, visit: {x:-16.21,z:-7.82,yaw:-.43,pitch:.08}},
  {id: 'waterfall', region: 'valley', name: '溪畔飞瀑水车', x: 21.5, z: -22.2, y: 0, r: 8.2, sky: 0, visit: {x:18.6,z:-27.2,yaw:2.52,pitch:.05}},
  {id: 'camp', region: 'valley', name: '松林秘密营地', x: 16.5, z: -34.5, y: 0, r: 7.4, sky: 0, visit: {x:14.4,z:-30.3,yaw:.34,pitch:.03}},
  {id: 'bamboo', region: 'bamboo', name: '幽篁竹径', x: 16.5, z: -50.5, y: 0, r: 7.8, sky: 0, visit: {x:13.4,z:-50.5,yaw:1.57,pitch:.04}},
  {id: 'skyisland', region: 'clouds', name: '云端浮岛', x: -4.5, y: 27.5, z: -42.0, r: 9.8, deckR: 7.8, sky: 1, visit: {x:-8.6,y:27.5,z:-40.8,yaw:1.02,pitch:.02}},
  {id: 'meadow', region: 'autumn', name: '风车花海原野', x: 37.5, z: -38.0, y: 0, r: 10.5, sky: 0, visit: {x:35.5,z:-27.2,yaw:.18,pitch:.24}},
  {id: 'mirror', region: 'sakura', name: '绯樱水镜花廊', x: -38.5, z: -29.8, y: 0, r: 10.4, sky: 0, visit: {x:-29.4,z:-29.8,yaw:-1.57,pitch:.02}},
  {id: 'grotto', region: 'underground', name: '星萤水晶秘窟', x: -37.0, z: -84.0, y: 0, r: 10.0, sky: 0, visit: {x:-27.8,z:-84.0,yaw:-1.57,pitch:.05}},
  {id: 'cliff', region: 'bamboo', name: '天门绝壁 · 听云古钟', x: 37.0, z: -92.0, y: 0, r: 11.0, sky: 0, visit: {x:31.6,z:-92.0,yaw:1.57,pitch:.05}},
  {id: 'worldtree', region: 'underground', name: '千年世界树圣殿', x: -38.0, z: -112.0, y: 0, r: 16.5, sky: 0, visit: {x:-30.5,z:-124.2,yaw:-2.56,pitch:.24}},
  {id: 'skybridge', region: 'clouds', name: '星穹云殿与虹桥', x: 24.0, y: 38.5, z: -66.0, r: 10.6, deckR: 8.6, sky: 2, visit: {x:19.6,y:38.5,z:-61.2,yaw:.58,pitch:.06}}
];

export const DEFAULT_SANCTUARIES=originalSites.map(northLandmark);

// 与 regions.js REGION_LANDMARK_DEFS 逐项一致的 9 处开放世界新增地标纯数据定义
export const REGION_LANDMARKS = [
  {id: 'hotspring', region: 'hotspring', name: '雪山温泉 · 听雪汤池', mood: '治愈', x: 56.0, z: -158.0, y: 12.5, r: 13.5, sky: 0, visit: {x: 49.5, z: -149.5, yaw: .58, pitch: .06}},
  {id: 'coast', region: 'coast', name: '海滨小镇 · 潮声灯塔', mood: '美丽', x: 132.0, z: 34.0, y: .28, r: 16.0, sky: 0, visit: {x: 118.5, z: 36.8, yaw: 1.28, pitch: .06}},
  {id: 'wetland', region: 'wetland', name: '萤火湿地 · 荷塘木栈', mood: '梦幻', x: -38.0, z: 62.0, y: .1, r: 14.5, sky: 0, visit: {x: -25.5, z: 49.5, yaw: -2.35, pitch: .04}},
  {id: 'ruins', region: 'ruins', name: '古老遗迹 · 藤蔓望塔', mood: '壮观', x: -96.0, z: -158.0, y: 10.5, r: 14.5, sky: 0, visit: {x: -85.5, z: -147.2, yaw: -.68, pitch: .12}},
  {id: 'sakurabridge', region: 'sakura', name: '樱花拱桥与泛舟码头', mood: '美丽', x: -74.0, z: -52.0, y: .42, r: 11.0, sky: 0, visit: {x: -64.5, z: -52.0, yaw: -1.57, pitch: .04}},
  {id: 'bamboospring', region: 'bamboo', name: '深竹山泉古亭', mood: '治愈', x: 78.0, z: -76.0, y: 3.2, r: 10.5, sky: 0, visit: {x: 72.5, z: -70.5, yaw: .90, pitch: .05}},
  {id: 'autumnridge', region: 'autumn', name: '银杏麦田与风筝坡', mood: '治愈', x: 96.0, z: -24.0, y: 7.5, r: 12.0, sky: 0, visit: {x: 86.5, z: -24.0, yaw: 1.57, pitch: .06}},
  {id: 'deepcavern', region: 'underground', name: '幽邃晶湖溶洞大厅', mood: '梦幻', x: -74.0, z: -92.0, y: 1.2, r: 12.5, sky: 0, visit: {x: -63.0, z: -90.0, yaw: -1.42, pitch: .05}},
  {id: 'cloudchain', region: 'clouds', name: '云海浮岛链与天瀑', mood: '壮观', ...cloudChain, r: 10.5, deckR: 8.2, sky: 1}
];
export const ALL_DEFAULT_LANDMARKS = [...DEFAULT_SANCTUARIES, ...REGION_LANDMARKS];

const MAX_RAW_LEN = 96;
const MAX_LEGACY_FAV_LEN = 56;
const X10_MIN = -550, X10_MAX = 550;
const OPEN_X10_MIN = -2200, OPEN_X10_MAX = 2200;
const Y10_MIN = -50, Y10_MAX = 600, OPEN_Y10_MAX = 900;
const LEGACY_Z10_MIN = -300000, Z10_MAX = 100;
const OPEN_Z10_MIN = -300000, OPEN_Z10_MAX = 1600;
const DATE_Z10_MIN = -2000000;
const DS10_MIN = -400, DS10_MAX = 400;
const DX10_MIN = -550, DX10_MAX = 550;
const PLACE_OFF10_MIN = -250, PLACE_OFF10_MAX = 250;
const SKY_OFF10_MIN = -120, SKY_OFF10_MAX = 120;
const YAW100_MIN = -629, YAW100_MAX = 629;
const PITCH100_MIN = -155, PITCH100_MAX = 155;

function parseStrictInt(raw, signed = true) {
  if (typeof raw !== 'string') return NaN;
  if (!(signed ? /^[+-]?\d+$/ : /^\d+$/).test(raw)) return NaN;
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) return NaN;
  return n === 0 ? 0 : n;
}

function normZero(n) {
  return n === 0 ? 0 : n;
}

function skyLayerForId(skyId) {
  if (skyId === 'skyisland' || skyId === 'cloudchain') return 1;
  if (skyId === 'skybridge') return 2;
  return 0;
}

export function detectRegionId(x, z, y = 0, airborne = false) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'valley';
  const isAir = airborne === true || (typeof airborne === 'number' && airborne > 0) ||
    (!!y && typeof y === 'object' && (!!y.airborne || Number(y.sky) > 0));
  const altY = typeof y === 'number' ? y : Number(y?.y);
  if (isAir && (!Number.isFinite(altY) || altY === 0 || altY >= 22)) return 'clouds';
  if (z < -235 && Math.abs(x - track(-z)) <= 42) return 'valley';
  if (x >= 22 && z <= -116) return 'hotspring';
  if (x <= -36 && z <= -122) return 'ruins';
  if (x >= 64 && z >= 6) return 'coast';
  if (z >= 16 && x < 64) return 'wetland';
  if (x <= -24 && z <= -72 && z >= -126) return 'underground';
  if (x >= 26 && z >= -48 && z <= 10) return 'autumn';
  if (x >= 8 && z >= -116 && z <= -44) return 'bamboo';
  if (x <= -20 && z >= -78 && z <= 16) return 'sakura';
  if (x >= -28 && x <= 28 && z >= -46 && z <= 16) return 'valley';
  let best = 'valley', bestD = Infinity;
  for (const r of REGION_META) {
    if (r.sky) continue;
    const d = Math.hypot(x - r.center[0], z - r.center[1]);
    if (d < bestD) { bestD = d; best = r.id; }
  }
  return best;
}

function resolveSanctuaryList(contextOrList) {
  let base = null;
  if (Array.isArray(contextOrList)) base = contextOrList;
  else if (Array.isArray(contextOrList?.sanctuaryList)) base = contextOrList.sanctuaryList;
  else if (Array.isArray(contextOrList?.sanctuaries)) base = contextOrList.sanctuaries;
  if (!base) return ALL_DEFAULT_LANDMARKS;
  const seen = new Set(base.map(d => d && d.id).filter(Boolean));
  let needsExtra = false;
  for (const lm of REGION_LANDMARKS) {
    if (!seen.has(lm.id)) { needsExtra = true; break; }
  }
  if (!needsExtra) return base;
  return [...base, ...REGION_LANDMARKS.filter(lm => !seen.has(lm.id))];
}

function findPlaceDef(id, sanctuaryList = ALL_DEFAULT_LANDMARKS) {
  if (!id) return null;
  if (Array.isArray(sanctuaryList)) {
    const found = sanctuaryList.find(d => d && d.id === id);
    if (found) return found;
  }
  const def = ALL_DEFAULT_LANDMARKS.find(d => d.id === id);
  if (def) return def;
  return HUB_DEFS[id] || null;
}

export function isValidDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const d = Number(day.slice(8, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function nearestDayInMap(map, s) {
  const list = map?.days;
  if (!Array.isArray(list) || !list.length || !Number.isFinite(s)) return null;
  let low = 0, high = list.length;
  while (low < high) {
    const n = (low + high) >> 1;
    if (list[n].s - 5.25 <= s) low = n + 1;
    else high = n;
  }
  return list[Math.max(0, low - 1)];
}

function parseAnchorToken(anchor, sky) {
  if (typeof anchor !== 'string' || !anchor) return null;
  const parts = anchor.split(':');
  const tag = parts[0];

  if (tag === 'd') {
    if (sky !== 0) return null;
    if (parts.length !== 2 && parts.length !== 4) return null;
    const date = parts[1];
    if (!isValidDay(date)) return null;
    if (parts.length === 2) {
      return {
        kind: 'date',
        date,
        ds10: null,
        dx10: null,
        hasOffset: false,
        normalized: 'd:' + date
      };
    }
    const ds10 = parseStrictInt(parts[2], true);
    const dx10 = parseStrictInt(parts[3], true);
    if (!Number.isSafeInteger(ds10) || ds10 < DS10_MIN || ds10 > DS10_MAX) return null;
    if (!Number.isSafeInteger(dx10) || dx10 < DX10_MIN || dx10 > DX10_MAX) return null;
    return {
      kind: 'date',
      date,
      ds10,
      dx10,
      hasOffset: true,
      normalized: `d:${date}:${ds10}:${dx10}`
    };
  }

  if (tag === 'p') {
    if (parts.length !== 2 && parts.length !== 4) return null;
    if (sky !== 0) return null;
    const id = parts[1];
    if (!GROUND_PLACE_SET.has(id) && !HUB_SET.has(id)) return null;
    if (parts.length === 2) {
      return {
        kind: 'place',
        placeId: id,
        dx10: null,
        dz10: null,
        hasOffset: false,
        normalized: 'p:' + id
      };
    }
    const dx10 = parseStrictInt(parts[2], true);
    const dz10 = parseStrictInt(parts[3], true);
    if (!Number.isSafeInteger(dx10) || dx10 < PLACE_OFF10_MIN || dx10 > PLACE_OFF10_MAX) return null;
    if (!Number.isSafeInteger(dz10) || dz10 < PLACE_OFF10_MIN || dz10 > PLACE_OFF10_MAX) return null;
    return {
      kind: 'place',
      placeId: id,
      dx10,
      dz10,
      hasOffset: true,
      normalized: `p:${id}:${dx10}:${dz10}`
    };
  }

  if (tag === 's') {
    if (parts.length !== 2 && parts.length !== 4) return null;
    const skyId = parts[1];
    const expectedSky = skyLayerForId(skyId);
    if (!expectedSky || sky !== expectedSky) return null;
    if (parts.length === 2) {
      return {
        kind: 'sky',
        skyId,
        placeId: skyId,
        dx10: null,
        dz10: null,
        hasOffset: false,
        normalized: 's:' + skyId
      };
    }
    const dx10 = parseStrictInt(parts[2], true);
    const dz10 = parseStrictInt(parts[3], true);
    if (!Number.isSafeInteger(dx10) || dx10 < SKY_OFF10_MIN || dx10 > SKY_OFF10_MAX) return null;
    if (!Number.isSafeInteger(dz10) || dz10 < SKY_OFF10_MIN || dz10 > SKY_OFF10_MAX) return null;
    return {
      kind: 'sky',
      skyId,
      placeId: skyId,
      dx10,
      dz10,
      hasOffset: true,
      normalized: `s:${skyId}:${dx10}:${dz10}`
    };
  }

  if (tag === 'w') {
    if (sky !== 0 || parts.length !== 2) return null;
    const regionId = parts[1];
    if (!REGION_SET.has(regionId)) return null;
    return {
      kind: 'world',
      regionId,
      normalized: 'w:' + regionId
    };
  }

  return null;
}

export function describeAnchor(anchor, sky = 0, sanctuaryList = ALL_DEFAULT_LANDMARKS) {
  if (!anchor) return sky === 2 ? '星穹云殿上空' : sky === 1 ? '云端浮岛' : '林间风景处';
  const parts = String(anchor).split(':');
  const tag = parts[0];
  if (tag === 'p' || tag === 's') {
    const def = findPlaceDef(parts[1], sanctuaryList);
    if (def) return def.name;
  }
  if (tag === 'w') {
    const reg = REGION_MAP.get(parts[1]);
    if (reg) return reg.name;
  }
  if (tag === 'd' && isValidDay(parts[1])) return dateText(parts[1]) + '林径';
  return sky === 2 ? '星穹云殿上空' : sky === 1 ? '云端浮岛' : '林间风景处';
}

export function parseWaypoint(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_RAW_LEN) return null;
  const parts = raw.split(',');
  if (parts.length !== 4 && parts.length !== 5) return null;
  const slot = parseStrictInt(parts[0], false);
  const x10 = parseStrictInt(parts[1], true);
  const z10 = parseStrictInt(parts[2], true);
  const sky = parseStrictInt(parts[3], false);
  if (!Number.isSafeInteger(slot) || slot < 0 || slot > 2) return null;
  if (!Number.isSafeInteger(sky) || sky < 0 || sky > 2) return null;

  let anchorInfo = null;
  let anchorNorm = '';
  if (parts.length === 5) {
    anchorInfo = parseAnchorToken(parts[4], sky);
    if (!anchorInfo) return null;
    anchorNorm = anchorInfo.normalized;
  }

  const isOpenAnchor = anchorInfo && (anchorInfo.kind === 'place' || anchorInfo.kind === 'sky' || anchorInfo.kind === 'world');
  const minX10 = isOpenAnchor ? OPEN_X10_MIN : X10_MIN;
  const maxX10 = isOpenAnchor ? OPEN_X10_MAX : X10_MAX;
  const minZ10 = anchorInfo?.kind === 'date' ? DATE_Z10_MIN : (isOpenAnchor ? OPEN_Z10_MIN : LEGACY_Z10_MIN);
  const maxZ10 = isOpenAnchor ? OPEN_Z10_MAX : Z10_MAX;
  if (!Number.isSafeInteger(x10) || x10 < minX10 || x10 > maxX10) return null;
  if (!Number.isSafeInteger(z10) || z10 < minZ10 || z10 > maxZ10) return null;

  const normalized = `${slot},${x10},${z10},${sky}${anchorNorm ? ',' + anchorNorm : ''}`;
  if (normalized.length > MAX_RAW_LEN) return null;

  return {
    slot,
    x10,
    z10,
    x: normZero(x10 / 10),
    z: normZero(z10 / 10),
    sky,
    anchor: anchorNorm,
    kind: anchorInfo ? anchorInfo.kind : 'legacy',
    date: anchorInfo?.date || null,
    placeId: anchorInfo?.placeId || null,
    skyId: anchorInfo?.skyId || null,
    regionId: anchorInfo?.regionId || null,
    ds10: anchorInfo?.ds10 ?? null,
    dx10: anchorInfo?.dx10 ?? null,
    dz10: anchorInfo?.dz10 ?? null,
    hasOffset: !!anchorInfo?.hasOffset,
    name: SLOT_NAMES[slot],
    placeLabel: describeAnchor(anchorNorm, sky),
    raw: normalized,
    normalized
  };
}

export function parseWaypoints(list) {
  const out = [null, null, null];
  if (!Array.isArray(list)) return out;
  for (const raw of list) {
    const parsed = parseWaypoint(raw);
    if (parsed) out[parsed.slot] = parsed;
  }
  return out;
}

export function serializeWaypoint(desc) {
  if (!desc || typeof desc !== 'object') {
    return {ok: false, reason: '风铃位置数据无效'};
  }
  const slot = Number(desc.slot);
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) {
    return {ok: false, reason: '风铃槽位无效（仅支持甲/乙/丙三槽）'};
  }
  const sky = desc.sky == null ? 0 : Number(desc.sky);
  if (!Number.isInteger(sky) || sky < 0 || sky > 2) {
    return {ok: false, reason: '风铃所在层无效'};
  }
  const xVal = desc.x10 != null ? Number(desc.x10) : Math.round(Number(desc.x) * 10);
  const zVal = desc.z10 != null ? Number(desc.z10) : Math.round(Number(desc.z) * 10);
  if (!Number.isFinite(xVal) || !Number.isFinite(zVal)) {
    return {ok: false, reason: '风铃坐标不是有限数值'};
  }
  const x10 = normZero(Math.round(xVal));
  const z10 = normZero(Math.round(zVal));
  const anchor = typeof desc.anchor === 'string' ? desc.anchor : '';
  const candidate = `${slot},${x10},${z10},${sky}${anchor ? ',' + anchor : ''}`;
  const parsed = parseWaypoint(candidate);
  if (!parsed) {
    const outOfOpen = x10 < OPEN_X10_MIN || x10 > OPEN_X10_MAX || z10 > OPEN_Z10_MAX;
    const outOfLegacy = !anchor && (x10 < X10_MIN || x10 > X10_MAX || z10 < LEGACY_Z10_MIN || z10 > Z10_MAX);
    if (outOfOpen || outOfLegacy) {
      return {ok: false, reason: '当前坐标超出归途风铃可保存范围，未能安放'};
    }
    return {ok: false, reason: '风铃锚点格式或范围无效，未能保存'};
  }
  return {
    ok: true,
    raw: parsed.normalized,
    slot: parsed.slot,
    x10: parsed.x10,
    z10: parsed.z10,
    sky: parsed.sky,
    anchor: parsed.anchor,
    parsed
  };
}

function detectGroundPlaceId(x, z, explicitPlaceId, sanctuaryList, hasDays) {
  if (explicitPlaceId && (GROUND_PLACE_SET.has(explicitPlaceId) || HUB_SET.has(explicitPlaceId))) {
    return explicitPlaceId;
  }
  let bestId = null, bestDist = Infinity;
  for (const d of sanctuaryList) {
    if (!d || d.sky || !GROUND_PLACE_SET.has(d.id)) continue;
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist <= (d.r || 8) && dist < bestDist) {
      bestDist = dist;
      bestId = d.id;
    }
  }
  if (bestId) return bestId;
  // 入口区：z >= -2.7 避免吞掉第 0 天（day0.s=8 -> visit s=3, z=-3）
  if ((Math.abs(x) < 4.5 && z >= -2.7 && z <= 6) || (!hasDays && Math.abs(x) < 6 && Math.abs(z) < 6)) {
    return 'home';
  }
  return null;
}

export function buildWaypointAnchor(pos, context = {}) {
  if (!pos || typeof pos !== 'object' || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) {
    return {ok: false, reason: '当前位置坐标无效，未能安放归途风铃'};
  }
  const sanctuaryList = resolveSanctuaryList(context);
  const sky = pos.skyPlace === 'skybridge' || pos.sky === 2 ? 2
    : (pos.skyPlace === 'skyisland' || pos.skyPlace === 'cloudchain' || pos.sky === 1 ? 1 : 0);
  const x10 = normZero(Math.round(pos.x * 10));
  const z10 = normZero(Math.round(pos.z * 10));
  if (x10 < OPEN_X10_MIN || x10 > OPEN_X10_MAX) {
    return {ok: false, reason: '当前位置横向坐标超出开放世界范围，未能安放归途风铃'};
  }
  if (z10 > OPEN_Z10_MAX) {
    return {ok: false, reason: '当前位置超出开放世界南缘边界，未能安放归途风铃'};
  }
  const rx = normZero(x10 / 10);
  const rz = normZero(z10 / 10);

  // 1. 云端平台优先（s:<skyId>:dx10:dz10）
  if (sky === 1 || sky === 2) {
    if (z10 < OPEN_Z10_MIN) {
      return {ok: false, reason: '云端坐标超出有效范围，未能安放归途风铃'};
    }
    const skyId = pos.skyPlace === 'cloudchain' || pos.placeId === 'cloudchain'
      ? 'cloudchain'
      : (sky === 2 ? 'skybridge' : 'skyisland');
    const def = findPlaceDef(skyId, sanctuaryList);
    if (!def) return {ok: false, reason: '未找到云端平台定义'};
    const dx10 = normZero(Math.round((rx - def.x) * 10));
    const dz10 = normZero(Math.round((rz - def.z) * 10));
    if (dx10 < SKY_OFF10_MIN || dx10 > SKY_OFF10_MAX || dz10 < SKY_OFF10_MIN || dz10 > SKY_OFF10_MAX) {
      return {ok: false, reason: '当前位置超出云端平台有效范围，请移至平台内再立归途铃'};
    }
    const anchor = `s:${skyId}:${dx10}:${dz10}`;
    return {
      ok: true, x10, z10, x: rx, z: rz, sky, anchor,
      kind: 'sky', skyId, placeId: skyId, dx10, dz10,
      placeLabel: describeAnchor(anchor, sky, sanctuaryList)
    };
  }

  // 2. 地面固定地点 / 开放世界地标 / 枢纽（p:<id>:dx10:dz10）
  const hasDays = !!(context?.map?.days?.length);
  const placeId = detectGroundPlaceId(rx, rz, pos.placeId, sanctuaryList, hasDays);
  if (placeId) {
    const def = findPlaceDef(placeId, sanctuaryList);
    if (def && z10 >= OPEN_Z10_MIN) {
      const dx10 = normZero(Math.round((rx - def.x) * 10));
      const dz10 = normZero(Math.round((rz - def.z) * 10));
      if (dx10 >= PLACE_OFF10_MIN && dx10 <= PLACE_OFF10_MAX && dz10 >= PLACE_OFF10_MIN && dz10 <= PLACE_OFF10_MAX) {
        const anchor = `p:${placeId}:${dx10}:${dz10}`;
        return {
          ok: true, x10, z10, x: rx, z: rz, sky: 0, anchor,
          kind: 'place', placeId, dx10, dz10,
          placeLabel: describeAnchor(anchor, 0, sanctuaryList)
        };
      }
    }
  }

  // 3. 日期林径（d:YYYY-MM-DD:ds10:dx10，支持超远历史至 200km，仅限中央核心走廊 X 区间）
  if (x10 >= X10_MIN && x10 <= X10_MAX && z10 <= Z10_MAX) {
    const s = -rz;
    const nearDay = nearestDayInMap(context?.map, s);
    if (nearDay && isValidDay(nearDay.day)) {
      const ds10 = normZero(Math.round((s - nearDay.s) * 10));
      const dx10 = normZero(Math.round((rx - track(s)) * 10));
      const withinTrailGrove = Math.abs(dx10) <= 240 || z10 < LEGACY_Z10_MIN;
      if (withinTrailGrove && ds10 >= DS10_MIN && ds10 <= DS10_MAX && dx10 >= DX10_MIN && dx10 <= DX10_MAX) {
        if (z10 < DATE_Z10_MIN) {
          return {ok: false, reason: '当前位置超出归途风铃最大可保存距离（200 km），未能安放'};
        }
        const anchor = `d:${nearDay.day}:${ds10}:${dx10}`;
        return {
          ok: true, x10, z10, x: rx, z: rz, sky: 0, anchor,
          kind: 'date', date: nearDay.day, ds10, dx10,
          placeLabel: describeAnchor(anchor, 0, sanctuaryList)
        };
      }
    }
  }

  // 4. 开放世界非地标地面（w:<regionId>，零截断覆盖全十大区域）
  const explicitRegion = typeof pos.regionId === 'string' && REGION_SET.has(pos.regionId) && pos.regionId !== 'clouds'
    ? pos.regionId : null;
  if (x10 < X10_MIN || x10 > X10_MAX || z10 > Z10_MAX || z10 < -1300 || (explicitRegion && explicitRegion !== 'valley')) {
    if (z10 < OPEN_Z10_MIN) {
      return {ok: false, reason: '当前坐标超出归途风铃可保存范围，且附近无可绑定日期，未能安放'};
    }
    const regionId = explicitRegion || detectRegionId(rx, rz, 0, false);
    const anchor = `w:${regionId}`;
    return {
      ok: true, x10, z10, x: rx, z: rz, sky: 0, anchor,
      kind: 'world', regionId,
      placeLabel: describeAnchor(anchor, 0, sanctuaryList)
    };
  }

  // 5. 核心山谷普通无锚点地面（严格有界，绝不静默截断）
  if (z10 < LEGACY_Z10_MIN) {
    return {ok: false, reason: '当前坐标超出归途风铃可保存范围，且附近无可绑定日期，未能安放'};
  }
  return {
    ok: true, x10, z10, x: rx, z: rz, sky: 0, anchor: '',
    kind: 'legacy',
    placeLabel: describeAnchor('', 0, sanctuaryList)
  };
}

function projectDateAnchor(date, ds10, dx10, context, extras = {}) {
  const days = context?.map?.days;
  const idx = Array.isArray(days) ? days.findIndex(d => d && d.day === date) : -1;
  if (idx < 0) {
    return {
      ok: false,
      missing: true,
      reason: 'missing-date',
      message: '这一天的林地已变化，原日期已不存在',
      date,
      x: 0,
      z: 0,
      y: 0,
      sky: 0,
      layer: 0,
      yaw: extras.yaw ?? 0,
      pitch: extras.pitch ?? .02,
      placeLabel: dateText(date) + '林径（已变化）',
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  const row = days[idx];
  const rawS = ds10 !== null && ds10 !== undefined ? row.s + ds10 / 10 : row.s - 5;
  const minS = Math.max(0, row.s - 5.2);
  const maxS = idx < days.length - 1
    ? days[idx + 1].s - 5.3
    : Math.max(row.s + 4, context.map.length || row.s + 10);
  const targetS = clamp(rawS, minS, Math.max(minS, maxS));
  const dx = dx10 !== null && dx10 !== undefined ? dx10 / 10 : 0;
  const targetX = clamp(track(targetS) + dx, -55, 55);
  const targetZ = normZero(-targetS);
  return {
    ok: true,
    missing: false,
    x: normZero(targetX),
    z: targetZ,
    s: targetS,
    y: extras.y ?? 0,
    sky: 0,
    layer: 0,
    yaw: extras.yaw ?? 0,
    pitch: extras.pitch ?? .02,
    date: row.day,
    placeLabel: dateText(row.day) + '林径',
    clampedToDaySpan: Math.abs(targetS - rawS) > 1e-4,
    legacyEntrance: ds10 === null || ds10 === undefined
  };
}

// 旧版有少量带地标编号的绝对坐标。仅当落在旧地点范围内时保留相对位置。
// 不修改原记录。普通地面机位和已按新地标写入的收藏保持不变。
const originalAnchors=new Map([...originalSites,{id:'cloudchain',x:-66,z:-72}].map(d=>[d.id,d]));
export function projectOldView(placeId,x,z,sites=ALL_DEFAULT_LANDMARKS){
  const old=originalAnchors.get(placeId);
  if(!old)return {x,z};
  const now=sites.find(d=>d.id===placeId);
  if(!now||Math.hypot(x-old.x,z-old.z)>(now.deckR||now.r||10)+6)return {x,z};
  return {x:x+(now.x-old.x),z:z+(now.z-old.z)};
}

function projectPlaceAnchor(placeId, dx10, dz10, legacyCoords, context, extras = {}) {
  const sanctuaryList = resolveSanctuaryList(context);
  const def = findPlaceDef(placeId, sanctuaryList);
  if (!def) {
    return {
      ok: false,
      missing: true,
      reason: 'missing-place',
      message: '原地点已不存在',
      placeId,
      x: 0, z: 0, y: 0, sky: 0, layer: 0,
      yaw: extras.yaw ?? 0,
      pitch: extras.pitch ?? .02,
      placeLabel: '已变化地点',
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  if (def.unlock && typeof context?.total === 'number' && context.total < def.unlock) {
    return {
      ok: false,
      missing: true,
      reason: 'locked-place',
      message: `「${def.name}」尚未解锁（需要 ${def.unlock} 棵树）`,
      placeId: def.id,
      x: 0, z: 0, y: 0, sky: 0, layer: 0,
      yaw: extras.yaw ?? 0,
      pitch: extras.pitch ?? .02,
      placeLabel: `${def.name}（未解锁）`,
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  if(legacyCoords)legacyCoords=projectOldView(placeId,legacyCoords.x,legacyCoords.z,sanctuaryList);
  let x, z;
  if (dx10 !== null && dx10 !== undefined && dz10 !== null && dz10 !== undefined) {
    x = clamp(def.x + dx10 / 10, -220, 220);
    z = clamp(def.z + dz10 / 10, -30000, 160);
  } else if (legacyCoords && Number.isFinite(legacyCoords.x) && Number.isFinite(legacyCoords.z) &&
      Math.hypot(legacyCoords.x - def.x, legacyCoords.z - def.z) <= (def.r || 10) + 6) {
    x = legacyCoords.x;
    z = legacyCoords.z;
  } else {
    x = def.visit ? def.visit.x : def.x;
    z = def.visit ? def.visit.z : def.z;
  }
  return {
    ok: true,
    missing: false,
    x: normZero(x),
    z: normZero(z),
    y: extras.y ?? (def.y || 0),
    sky: 0,
    layer: 0,
    yaw: extras.yaw ?? (def.visit?.yaw ?? 0),
    pitch: extras.pitch ?? (def.visit?.pitch ?? .02),
    placeId: def.id,
    placeLabel: def.name
  };
}

function projectSkyAnchor(skyId, dx10, dz10, legacyCoords, context, extras = {}) {
  const sanctuaryList = resolveSanctuaryList(context);
  const resolvedId = (skyId === 'skybridge' || skyId === 'skyisland' || skyId === 'cloudchain')
    ? skyId
    : (extras.sky === 2 ? 'skybridge' : 'skyisland');
  const sky = resolvedId === 'skybridge' ? 2 : 1;
  const def = findPlaceDef(resolvedId, sanctuaryList);
  if (!def) {
    return {
      ok: false,
      missing: true,
      reason: 'missing-sky',
      message: '未找到对应的云端平台',
      skyId: resolvedId,
      x: 0, z: 0, y: 0, sky: 0, layer: 0,
      yaw: extras.yaw ?? 0,
      pitch: extras.pitch ?? .05,
      placeLabel: '云端平台',
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  if(legacyCoords)legacyCoords=projectOldView(resolvedId,legacyCoords.x,legacyCoords.z,sanctuaryList);
  let x, z;
  if (dx10 !== null && dx10 !== undefined && dz10 !== null && dz10 !== undefined) {
    x = def.x + dx10 / 10;
    z = def.z + dz10 / 10;
  } else if (legacyCoords && Number.isFinite(legacyCoords.x) && Number.isFinite(legacyCoords.z)) {
    x = legacyCoords.x;
    z = legacyCoords.z;
  } else {
    x = def.visit ? def.visit.x : def.x;
    z = def.visit ? def.visit.z : def.z;
  }
  const maxR = (def.deckR || 7.8) - .35;
  let edgeAdjusted = false;
  if (Math.hypot(x - def.x, z - def.z) > maxR && def.visit) {
    x = def.visit.x;
    z = def.visit.z;
    edgeAdjusted = true;
  }
  return {
    ok: true,
    missing: false,
    x: normZero(x),
    z: normZero(z),
    y: extras.y ?? def.y,
    sky,
    layer: sky,
    yaw: extras.yaw ?? (def.visit?.yaw ?? 0),
    pitch: extras.pitch ?? (def.visit?.pitch ?? .05),
    skyId: def.id,
    placeId: def.id,
    placeLabel: def.name,
    edgeAdjusted
  };
}

export function projectWaypoint(wpOrRaw, context = {}) {
  const wp = typeof wpOrRaw === 'string' ? parseWaypoint(wpOrRaw) : wpOrRaw;
  if (!wp || typeof wp !== 'object') {
    return {
      ok: false,
      missing: false,
      reason: 'invalid-waypoint',
      message: '归途风铃数据无效',
      x: 0, z: 0, y: 0, sky: 0, layer: 0,
      placeLabel: '无效风铃',
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  const sanctuaryList = resolveSanctuaryList(context);
  if (wp.kind === 'date' && wp.date) {
    return projectDateAnchor(wp.date, wp.ds10, wp.dx10, context, {yaw: 0, pitch: .02});
  }
  if (wp.kind === 'sky') {
    return projectSkyAnchor(wp.skyId || wp.placeId, wp.dx10, wp.dz10, {x: wp.x, z: wp.z}, context, {sky: wp.sky});
  }
  if (wp.kind === 'place' && wp.placeId) {
    return projectPlaceAnchor(wp.placeId, wp.dx10, wp.dz10, {x: wp.x, z: wp.z}, context, {});
  }
  if (wp.kind === 'world' && wp.regionId) {
    if (!Number.isFinite(wp.x) || !Number.isFinite(wp.z) || wp.x < -220 || wp.x > 220 || wp.z < -30000 || wp.z > 160 || wp.sky !== 0) {
      return {
        ok: false,
        missing: false,
        reason: 'out-of-range',
        message: '风铃坐标超出开放世界有效范围',
        x: 0, z: 0, y: 0, sky: 0, layer: 0,
        placeLabel: describeAnchor(wp.anchor, wp.sky, sanctuaryList),
        fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
      };
    }
    return {
      ok: true,
      missing: false,
      x: normZero(wp.x),
      z: normZero(wp.z),
      y: 0,
      sky: 0,
      layer: 0,
      yaw: 0,
      pitch: .02,
      regionId: wp.regionId,
      placeLabel: describeAnchor(wp.anchor, 0, sanctuaryList)
    };
  }
  // Legacy unanchored 4-part waypoint
  if (!Number.isFinite(wp.x) || !Number.isFinite(wp.z) || wp.x < -55 || wp.x > 55 || wp.z < -30000 || wp.z > 10 || wp.sky < 0 || wp.sky > 2) {
    return {
      ok: false,
      missing: false,
      reason: 'out-of-range',
      message: '风铃坐标超出山谷有效范围',
      x: 0, z: 0, y: 0, sky: 0, layer: 0,
      placeLabel: describeAnchor(wp.anchor, wp.sky, sanctuaryList),
      fallback: {x: 0, z: 0, y: 0, sky: 0, label: '林地入口'}
    };
  }
  const mapped=projectOldView(wp.sky===2?'skybridge':wp.sky===1?'skyisland':'',wp.x,wp.z,sanctuaryList);
  const y = wp.sky === 2 ? 38.5 : wp.sky === 1 ? 27.5 : 0;
  return {
    ok: true,
    missing: false,
    x: normZero(mapped.x),
    z: normZero(mapped.z),
    y,
    sky: wp.sky,
    layer: wp.sky,
    yaw: 0,
    pitch: .02,
    placeLabel: describeAnchor(wp.anchor, wp.sky, sanctuaryList)
  };
}

export function parseFavoriteSpot(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_RAW_LEN) return null;

  if (raw.startsWith('v2|')) {
    const parts = raw.split('|');
    const kind = parts[1];

    if (kind === 'd' && parts.length === 9) {
      const date = parts[2];
      if (!isValidDay(date)) return null;
      const ds10 = parseStrictInt(parts[3], true);
      const dx10 = parseStrictInt(parts[4], true);
      const y10 = parseStrictInt(parts[5], true);
      const yaw100 = parseStrictInt(parts[6], true);
      const pitch100 = parseStrictInt(parts[7], true);
      const layer = parseStrictInt(parts[8], false);
      if (!Number.isSafeInteger(ds10) || ds10 < DS10_MIN || ds10 > DS10_MAX) return null;
      if (!Number.isSafeInteger(dx10) || dx10 < DX10_MIN || dx10 > DX10_MAX) return null;
      if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > Y10_MAX) return null;
      if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
      if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
      if (layer !== 0) return null;
      const normalized = `v2|d|${date}|${ds10}|${dx10}|${y10}|${yaw100}|${pitch100}|0`;
      if (normalized.length > MAX_RAW_LEN) return null;
      return {
        version: 2, kind: 'd', date, ds10, dx10,
        y10, yaw100, pitch100, layer: 0, sky: 0,
        y: normZero(y10 / 10), yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
        placeLabel: dateText(date) + '林径',
        normalized, raw: normalized
      };
    }

    if (kind === 'p' && parts.length === 9) {
      const placeId = parts[2];
      if (!GROUND_PLACE_SET.has(placeId) && !HUB_SET.has(placeId)) return null;
      const dx10 = parseStrictInt(parts[3], true);
      const dz10 = parseStrictInt(parts[4], true);
      const y10 = parseStrictInt(parts[5], true);
      const yaw100 = parseStrictInt(parts[6], true);
      const pitch100 = parseStrictInt(parts[7], true);
      const layer = parseStrictInt(parts[8], false);
      if (!Number.isSafeInteger(dx10) || dx10 < PLACE_OFF10_MIN || dx10 > PLACE_OFF10_MAX) return null;
      if (!Number.isSafeInteger(dz10) || dz10 < PLACE_OFF10_MIN || dz10 > PLACE_OFF10_MAX) return null;
      if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > OPEN_Y10_MAX) return null;
      if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
      if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
      if (layer !== 0) return null;
      const normalized = `v2|p|${placeId}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|0`;
      if (normalized.length > MAX_RAW_LEN) return null;
      return {
        version: 2, kind: 'p', placeId, dx10, dz10,
        y10, yaw100, pitch100, layer: 0, sky: 0,
        y: normZero(y10 / 10), yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
        placeLabel: describeAnchor('p:' + placeId, 0),
        normalized, raw: normalized
      };
    }

    if (kind === 's' && parts.length === 9) {
      const skyId = parts[2];
      const expectedLayer = skyLayerForId(skyId);
      const dx10 = parseStrictInt(parts[3], true);
      const dz10 = parseStrictInt(parts[4], true);
      const y10 = parseStrictInt(parts[5], true);
      const yaw100 = parseStrictInt(parts[6], true);
      const pitch100 = parseStrictInt(parts[7], true);
      const layer = parseStrictInt(parts[8], false);
      if (!expectedLayer || layer !== expectedLayer) return null;
      if (!Number.isSafeInteger(dx10) || dx10 < SKY_OFF10_MIN || dx10 > SKY_OFF10_MAX) return null;
      if (!Number.isSafeInteger(dz10) || dz10 < SKY_OFF10_MIN || dz10 > SKY_OFF10_MAX) return null;
      if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > OPEN_Y10_MAX) return null;
      if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
      if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
      const normalized = `v2|s|${skyId}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|${layer}`;
      if (normalized.length > MAX_RAW_LEN) return null;
      return {
        version: 2, kind: 's', skyId, placeId: skyId, dx10, dz10,
        y10, yaw100, pitch100, layer, sky: layer,
        y: normZero(y10 / 10), yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
        placeLabel: describeAnchor('s:' + skyId, layer),
        normalized, raw: normalized
      };
    }

    if (kind === 'g' && parts.length === 8) {
      const x10 = parseStrictInt(parts[2], true);
      const y10 = parseStrictInt(parts[3], true);
      const z10 = parseStrictInt(parts[4], true);
      const yaw100 = parseStrictInt(parts[5], true);
      const pitch100 = parseStrictInt(parts[6], true);
      const layer = parseStrictInt(parts[7], false);
      if (!Number.isSafeInteger(x10) || x10 < OPEN_X10_MIN || x10 > OPEN_X10_MAX) return null;
      if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > OPEN_Y10_MAX) return null;
      if (!Number.isSafeInteger(z10) || z10 < OPEN_Z10_MIN || z10 > OPEN_Z10_MAX) return null;
      if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
      if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
      if (!Number.isSafeInteger(layer) || layer < 0 || layer > 2) return null;
      const normalized = `v2|g|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
      if (normalized.length > MAX_RAW_LEN) return null;
      return {
        version: 2, kind: 'g',
        x10, y10, z10, yaw100, pitch100, layer, sky: layer,
        x: normZero(x10 / 10), y: normZero(y10 / 10), z: normZero(z10 / 10),
        yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
        placeLabel: describeAnchor('', layer),
        normalized, raw: normalized
      };
    }

    if (kind === 'w' && parts.length === 9) {
      const regionId = parts[2];
      if (!REGION_SET.has(regionId)) return null;
      const x10 = parseStrictInt(parts[3], true);
      const y10 = parseStrictInt(parts[4], true);
      const z10 = parseStrictInt(parts[5], true);
      const yaw100 = parseStrictInt(parts[6], true);
      const pitch100 = parseStrictInt(parts[7], true);
      const layer = parseStrictInt(parts[8], false);
      if (!Number.isSafeInteger(x10) || x10 < OPEN_X10_MIN || x10 > OPEN_X10_MAX) return null;
      if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > OPEN_Y10_MAX) return null;
      if (!Number.isSafeInteger(z10) || z10 < OPEN_Z10_MIN || z10 > OPEN_Z10_MAX) return null;
      if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
      if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
      if (!Number.isSafeInteger(layer) || layer < 0 || layer > 2) return null;
      const normalized = `v2|w|${regionId}|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
      if (normalized.length > MAX_RAW_LEN) return null;
      return {
        version: 2, kind: 'w', regionId,
        x10, y10, z10, yaw100, pitch100, layer, sky: layer,
        x: normZero(x10 / 10), y: normZero(y10 / 10), z: normZero(z10 / 10),
        yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
        placeLabel: describeAnchor('w:' + regionId, layer),
        normalized, raw: normalized
      };
    }

    return null;
  }

  // Legacy 6-part favorite spot (no pipes, max 56 chars, NO silent clamping)
  if (raw.includes('|') || raw.length > MAX_LEGACY_FAV_LEN) return null;
  const parts = raw.split(',');
  if (parts.length !== 6) return null;
  const x10 = parseStrictInt(parts[0], true);
  const y10 = parseStrictInt(parts[1], true);
  const z10 = parseStrictInt(parts[2], true);
  const yaw100 = parseStrictInt(parts[3], true);
  const pitch100 = parseStrictInt(parts[4], true);
  const layer = parseStrictInt(parts[5], false);
  if (!Number.isSafeInteger(x10) || x10 < X10_MIN || x10 > X10_MAX) return null;
  if (!Number.isSafeInteger(y10) || y10 < Y10_MIN || y10 > Y10_MAX) return null;
  if (!Number.isSafeInteger(z10) || z10 < LEGACY_Z10_MIN || z10 > Z10_MAX) return null;
  if (!Number.isSafeInteger(yaw100) || yaw100 < YAW100_MIN || yaw100 > YAW100_MAX) return null;
  if (!Number.isSafeInteger(pitch100) || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) return null;
  if (!Number.isSafeInteger(layer) || layer < 0 || layer > 2) return null;
  const normalized = `${x10},${y10},${z10},${yaw100},${pitch100},${layer}`;
  return {
    version: 1, kind: 'legacy',
    x10, y10, z10, yaw100, pitch100, layer, sky: layer,
    x: normZero(x10 / 10), y: normZero(y10 / 10), z: normZero(z10 / 10),
    yaw: normZero(yaw100 / 100), pitch: normZero(pitch100 / 100),
    placeLabel: describeAnchor('', layer),
    normalized, raw: normalized
  };
}

export function buildFavoriteSpot(pos, context = {}) {
  if (!pos || typeof pos !== 'object' ||
      !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z) ||
      !Number.isFinite(pos.yaw) || !Number.isFinite(pos.pitch)) {
    return {ok: false, reason: '当前视角数值无效，未能保存喜欢的视角'};
  }
  const sanctuaryList = resolveSanctuaryList(context);
  const normYaw = Math.atan2(Math.sin(pos.yaw), Math.cos(pos.yaw));
  const x10 = normZero(Math.round(pos.x * 10));
  const y10 = normZero(Math.round(pos.y * 10));
  const z10 = normZero(Math.round(pos.z * 10));
  const yaw100 = normZero(Math.round(normYaw * 100));
  const pitch100 = normZero(Math.round(pos.pitch * 100));
  const layer = pos.skyPlace === 'skybridge' || pos.layer === 2 || pos.sky === 2 ? 2
    : (pos.skyPlace === 'skyisland' || pos.skyPlace === 'cloudchain' || pos.layer === 1 || pos.sky === 1 ? 1 : 0);

  if (x10 < OPEN_X10_MIN || x10 > OPEN_X10_MAX) {
    return {ok: false, reason: '横向坐标超出开放世界范围，未能保存喜欢的视角'};
  }
  if (y10 < Y10_MIN || y10 > OPEN_Y10_MAX) {
    return {ok: false, reason: '海拔高度超出可保存范围，未能保存喜欢的视角'};
  }
  if (z10 > OPEN_Z10_MAX) {
    return {ok: false, reason: '坐标超出开放世界南缘边界，未能保存喜欢的视角'};
  }
  if (yaw100 < YAW100_MIN || yaw100 > YAW100_MAX || pitch100 < PITCH100_MIN || pitch100 > PITCH100_MAX) {
    return {ok: false, reason: '视角朝向角度超出范围，未能保存喜欢的视角'};
  }

  let raw = null;
  // 1. 云端平台
  if (layer === 1 || layer === 2) {
    const skyId = pos.skyPlace === 'cloudchain' || pos.placeId === 'cloudchain'
      ? 'cloudchain'
      : (layer === 2 ? 'skybridge' : 'skyisland');
    const def = findPlaceDef(skyId, sanctuaryList);
    if (!def) return {ok: false, reason: '未找到云端平台信息，未能保存喜欢的视角'};
    const dx10 = normZero(Math.round((pos.x - def.x) * 10));
    const dz10 = normZero(Math.round((pos.z - def.z) * 10));
    if (dx10 < SKY_OFF10_MIN || dx10 > SKY_OFF10_MAX || dz10 < SKY_OFF10_MIN || dz10 > SKY_OFF10_MAX) {
      return {ok: false, reason: '当前位置超出云端平台范围，未能保存喜欢的视角'};
    }
    raw = `v2|s|${skyId}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|${layer}`;
  } else {
    // 2. 地面固定地点 / 开放世界地标 / 枢纽
    const hasDays = !!(context?.map?.days?.length);
    const placeId = detectGroundPlaceId(pos.x, pos.z, pos.placeId, sanctuaryList, hasDays);
    if (placeId) {
      const def = findPlaceDef(placeId, sanctuaryList);
      if (def) {
        const dx10 = normZero(Math.round((pos.x - def.x) * 10));
        const dz10 = normZero(Math.round((pos.z - def.z) * 10));
        if (dx10 >= PLACE_OFF10_MIN && dx10 <= PLACE_OFF10_MAX && dz10 >= PLACE_OFF10_MIN && dz10 <= PLACE_OFF10_MAX) {
          raw = `v2|p|${placeId}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|0`;
        }
      }
    }
    // 3. 日期林径（支持超长历史远日，零静默截断，仅限核心走廊范围）
    if (!raw && x10 >= X10_MIN && x10 <= X10_MAX && y10 <= Y10_MAX && z10 <= Z10_MAX) {
      const s = -pos.z;
      const nearDay = nearestDayInMap(context?.map, s);
      if (nearDay && isValidDay(nearDay.day)) {
        const ds10 = normZero(Math.round((s - nearDay.s) * 10));
        const dx10 = normZero(Math.round((pos.x - track(s)) * 10));
        const withinTrailGrove = Math.abs(dx10) <= 240 || z10 < LEGACY_Z10_MIN;
        if (withinTrailGrove && ds10 >= DS10_MIN && ds10 <= DS10_MAX && dx10 >= DX10_MIN && dx10 <= DX10_MAX) {
          raw = `v2|d|${nearDay.day}|${ds10}|${dx10}|${y10}|${yaw100}|${pitch100}|0`;
        }
      }
    }
    // 4. 开放世界区域 / 一般有界地面
    if (!raw) {
      if (z10 < OPEN_Z10_MIN) {
        return {ok: false, reason: '当前位置超出收藏视角可保存范围，且附近无可绑定日期，未能保存'};
      }
      const explicitRegion = typeof pos.regionId === 'string' && REGION_SET.has(pos.regionId) && pos.regionId !== 'clouds'
        ? pos.regionId : null;
      if (x10 < X10_MIN || x10 > X10_MAX || z10 > Z10_MAX || z10 < -1300 || explicitRegion) {
        const regionId = explicitRegion || detectRegionId(pos.x, pos.z, 0, false);
        raw = `v2|w|${regionId}|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|0`;
      } else {
        raw = `v2|g|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|0`;
      }
    }
  }

  const parsed = parseFavoriteSpot(raw);
  if (!parsed) {
    return {ok: false, reason: '视角描述符校验未通过，未能保存喜欢的视角'};
  }
  return {
    ok: true,
    raw: parsed.normalized,
    normalized: parsed.normalized,
    parsed
  };
}

export function projectFavoriteSpot(parsedOrRaw, context = {}) {
  const parsed = typeof parsedOrRaw === 'string' ? parseFavoriteSpot(parsedOrRaw) : parsedOrRaw;
  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      missing: false,
      reason: 'invalid-favorite',
      message: '收藏视角格式无效，请重新收藏',
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, layer: 0, sky: 0,
      fallback: {x: 0, y: 0, z: 0, sky: 0, label: '林地入口'}
    };
  }
  const extras = {y: parsed.y, yaw: parsed.yaw, pitch: parsed.pitch, sky: parsed.layer};
  if (parsed.kind === 'd') {
    return projectDateAnchor(parsed.date, parsed.ds10, parsed.dx10, context, extras);
  }
  if (parsed.kind === 'p') {
    return projectPlaceAnchor(parsed.placeId, parsed.dx10, parsed.dz10, null, context, extras);
  }
  if (parsed.kind === 's') {
    return projectSkyAnchor(parsed.skyId || parsed.placeId, parsed.dx10, parsed.dz10, null, context, extras);
  }
  if (parsed.kind === 'w' || parsed.kind === 'g') {
    if (!Number.isFinite(parsed.x) || !Number.isFinite(parsed.z) ||
        parsed.x < -220 || parsed.x > 220 || parsed.z < -30000 || parsed.z > 160 ||
        parsed.layer < 0 || parsed.layer > 2) {
      return {
        ok: false,
        missing: false,
        reason: 'out-of-range',
        message: '收藏视角坐标超出开放世界有效范围',
        x: 0, y: 0, z: 0, yaw: 0, pitch: 0, layer: 0, sky: 0,
        fallback: {x: 0, y: 0, z: 0, sky: 0, label: '林地入口'}
      };
    }
    return {
      ok: true,
      missing: false,
      x: normZero(parsed.x),
      y: normZero(parsed.y),
      z: normZero(parsed.z),
      yaw: normZero(parsed.yaw),
      pitch: normZero(parsed.pitch),
      layer: parsed.layer,
      sky: parsed.layer,
      regionId: parsed.regionId || null,
      placeLabel: parsed.kind === 'w'
        ? describeAnchor('w:' + parsed.regionId, parsed.layer, resolveSanctuaryList(context))
        : describeAnchor('', parsed.layer, resolveSanctuaryList(context))
    };
  }
  // Legacy 6-part
  if (!Number.isFinite(parsed.x) || !Number.isFinite(parsed.z) ||
      parsed.x < -55 || parsed.x > 55 || parsed.z < -30000 || parsed.z > 10 ||
      parsed.layer < 0 || parsed.layer > 2) {
    return {
      ok: false,
      missing: false,
      reason: 'out-of-range',
      message: '收藏视角坐标超出山谷有效范围',
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, layer: 0, sky: 0,
      fallback: {x: 0, y: 0, z: 0, sky: 0, label: '林地入口'}
    };
  }
  const mapped=projectOldView(parsed.layer===2?'skybridge':parsed.layer===1?'skyisland':'',parsed.x,parsed.z,resolveSanctuaryList(context));
  return {
    ok: true,
    missing: false,
    x: normZero(mapped.x),
    y: normZero(parsed.y),
    z: normZero(mapped.z),
    yaw: normZero(parsed.yaw),
    pitch: normZero(parsed.pitch),
    layer: parsed.layer,
    sky: parsed.layer,
    placeLabel: describeAnchor('', parsed.layer, resolveSanctuaryList(context))
  };
}

// =========================================================================
// W27: 范围漫游（today / week / recent7 / custom）、部分工时小叶标记与多公里短淡变计划
// =========================================================================
export const TOUR_RANGES = ['today', 'week', 'recent7', 'custom'];
export const TOUR_LABELS = {
  today: '漫游今日林径',
  week: '漫游本周林径',
  recent7: '漫游近七日林径',
  custom: '漫游所选林径'
};
export const TREE_WORK_SECONDS = 1500; // 25 分钟 = 1,500 秒

export function addDaysYMD(ymd, delta) {
  if (!isValidDay(ymd) || !Number.isFinite(delta)) return null;
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(delta)));
  return dt.toISOString().slice(0, 10);
}

export function mondayOfYMD(ymd) {
  if (!isValidDay(ymd)) return null;
  return weekKey(ymd);
}

export function resolveDateRange({range = 'week', today = '', customStart = '', customEnd = '', map = null} = {}) {
  const safeRange = TOUR_RANGES.includes(range) ? range : 'week';
  const fallbackToday = isValidDay(today) ? today : (map?.days?.[0]?.day && isValidDay(map.days[0].day) ? map.days[0].day : '2026-01-01');
  if (safeRange === 'today') {
    return {range: 'today', start: fallbackToday, end: fallbackToday, label: '今天', tourLabel: TOUR_LABELS.today};
  }
  if (safeRange === 'week') {
    const start = mondayOfYMD(fallbackToday) || fallbackToday;
    return {range: 'week', start, end: fallbackToday, label: '本周', tourLabel: TOUR_LABELS.week};
  }
  if (safeRange === 'recent7') {
    const start = addDaysYMD(fallbackToday, -6) || fallbackToday;
    return {range: 'recent7', start, end: fallbackToday, label: '近七日', tourLabel: TOUR_LABELS.recent7};
  }
  let start = isValidDay(customStart) ? customStart : (addDaysYMD(fallbackToday, -6) || fallbackToday);
  let end = isValidDay(customEnd) ? customEnd : fallbackToday;
  if (start > end) [start, end] = [end, start];
  const label = start === end ? dateText(start) : `${dateText(start)} – ${dateText(end)}`;
  return {range: 'custom', start, end, label, tourLabel: TOUR_LABELS.custom};
}

export function collectRangeTimeline({range = 'week', today = '', customStart = '', customEnd = '', map = null, recentDays = null} = {}) {
  const bounds = resolveDateRange({range, today, customStart, customEnd, map});
  const mapByDate = new Map();
  if (Array.isArray(map?.days)) {
    for (const row of map.days) {
      const dKey = row?.day || row?.date;
      if (row && isValidDay(dKey)) {
        const cnt = typeof row.count === 'number' ? row.count : (Array.isArray(row.trees) ? row.trees.length : 0);
        mapByDate.set(dKey, {...row, day: dKey, count: cnt});
      }
    }
  }
  const byDate = new Map();
  const hasRecent = Array.isArray(recentDays);

  // 1. 纳入 recentDays（秒级精确工时，含未满一棵的工作日）
  if (hasRecent) {
    for (const item of recentDays) {
      const date = typeof item?.date === 'string' ? item.date : '';
      if (!isValidDay(date) || date < bounds.start || date > bounds.end || byDate.has(date)) continue;
      const row = mapByDate.get(date) || null;
      const rawTrees = Math.max(0, Math.round(Number(item.trees) || 0));
      const trees = row ? row.count : rawTrees;
      const hasSeconds = item.seconds !== undefined && item.seconds !== null && Number.isFinite(Number(item.seconds));
      const minRaw = Math.max(0, Math.round(Number(item.minutes) || 0));
      const seconds = hasSeconds ? Math.max(0, Math.floor(Number(item.seconds))) : minRaw * 60;
      byDate.set(date, {
        date,
        seconds,
        minutes: Math.floor(seconds / 60),
        trees,
        hasRow: !!row,
        row,
        hasTime: true
      });
    }
  }

  // 2. 补充 map.days 内落入选定区间的种树日（支撑 custom 历史任意跨度）
  for (const [date, row] of mapByDate) {
    if (date < bounds.start || date > bounds.end || byDate.has(date)) continue;
    byDate.set(date, {
      date,
      seconds: 0,
      minutes: 0,
      trees: row.count,
      hasRow: true,
      row,
      hasTime: false
    });
  }

  const allEntries = [...byDate.values()].map(d => {
    const partialLeaf = d.trees === 0 && d.seconds > 0;
    const leafRatio = partialLeaf ? clamp(d.seconds / TREE_WORK_SECONDS, .08, .99) : (d.trees > 0 ? 1 : 0);
    const kind = d.trees > 0 && d.hasRow ? 'tree-day' : partialLeaf ? 'partial-leaf' : d.trees > 0 ? 'tree-only' : 'idle';
    const s = d.row && typeof d.row.s === 'number' ? d.row.s : null;
    return {
      ...d,
      partialLeaf,
      leafRatio,
      kind,
      s,
      x: s !== null ? normZero(track(s)) : null,
      z: s !== null ? normZero(-s) : null
    };
  });

  const activeDays = allEntries
    .filter(d => d.trees > 0 || d.seconds > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  const timeline = activeDays.slice().reverse(); // oldest -> newest
  const treeDays = timeline.filter(d => d.trees > 0 && d.hasRow);
  const partialLeafDays = timeline.filter(d => d.partialLeaf);
  const totalTrees = activeDays.reduce((sum, d) => sum + d.trees, 0);
  const totalSeconds = activeDays.reduce((sum, d) => sum + d.seconds, 0);
  const hasTime = activeDays.some(d => d.hasTime) || (hasRecent && allEntries.some(d => d.hasTime));

  return {
    ...bounds,
    totalTrees,
    totalSeconds,
    hasTime,
    activeDays,
    timeline,
    treeDays,
    partialLeafDays,
    canTour: treeDays.length > 0,
    hasOnlyPartialWork: treeDays.length === 0 && partialLeafDays.length > 0
  };
}

export function resolveTourDays({range = 'week', today = '', start = '', end = '', recentDays = null, mapDays = null, map = null} = {}) {
  const effectiveMap = map || (Array.isArray(mapDays) ? {days: mapDays} : null);
  const tl = collectRangeTimeline({
    range,
    today,
    customStart: start,
    customEnd: end,
    map: effectiveMap,
    recentDays
  });
  return {
    range: tl.range,
    start: tl.start,
    end: tl.end,
    label: tl.label,
    tourLabel: tl.tourLabel,
    dates: tl.treeDays.map(d => d.date),
    partial: tl.partialLeafDays.map(d => d.date),
    partialEntries: tl.partialLeafDays,
    activeDays: tl.activeDays,
    timeline: tl.timeline,
    totalTrees: tl.totalTrees,
    totalSeconds: tl.totalSeconds,
    hasTime: tl.hasTime,
    canTour: tl.canTour,
    hasOnlyPartialWork: tl.hasOnlyPartialWork
  };
}

function sampleRepresentativeRows(rows, maxStops) {
  if (rows.length <= maxStops) return rows;
  if (maxStops <= 1) return [rows[rows.length - 1]];
  const out = [];
  const used = new Set();
  for (let i = 0; i < maxStops; i++) {
    const idx = Math.round((i / (maxStops - 1)) * (rows.length - 1));
    if (!used.has(idx)) {
      used.add(idx);
      out.push(rows[idx]);
    }
  }
  return out;
}

export function buildRangeTourPlan(input, context = {}, options = {}) {
  const map = context?.map || null;
  const worldLength = Math.max(sanctuaryTrailEnd, Number(context?.worldLength) || Number(map?.length) || 94);
  const maxStops = clamp(Math.round(options.maxStops ?? 7), 1, 7);
  const jumpFadeThreshold = Math.max(40, Number(options.jumpFadeThreshold ?? 180));
  const oblique = !!options.oblique;
  const soft = !!options.soft;

  let rangeMeta = {
    range: TOUR_RANGES.includes(options.range) ? options.range : 'week',
    tourLabel: options.tourLabel || TOUR_LABELS[options.range] || TOUR_LABELS.week,
    partialLeafDays: [],
    timeline: []
  };
  let requestedDays = [];

  if (Array.isArray(input)) {
    const seen = new Set();
    for (const item of input) {
      const d = typeof item === 'string' ? item : (item?.date || item?.day);
      if (isValidDay(d) && !seen.has(d)) {
        seen.add(d);
        requestedDays.push(d);
      }
    }
  } else if (input && typeof input === 'object') {
    const tl = collectRangeTimeline({...input, map});
    rangeMeta = {
      range: tl.range,
      start: tl.start,
      end: tl.end,
      label: tl.label,
      tourLabel: options.tourLabel || tl.tourLabel,
      partialLeafDays: tl.partialLeafDays,
      timeline: tl.timeline
    };
    requestedDays = tl.treeDays.map(d => d.date);
  }

  if (!requestedDays.length || !Array.isArray(map?.days) || !map.days.length) {
    return {
      ok: false,
      reason: rangeMeta.partialLeafDays.length ? 'partial-only' : 'empty',
      message: rangeMeta.partialLeafDays.length
        ? '所选时段已有专注记录但尚未满一棵树，可先回看当日专注卡片'
        : '这段时间还没有已种下的树可供漫游',
      ...rangeMeta,
      stops: [],
      knots: [],
      segments: [],
      totalDur: 0
    };
  }

  const wanted = new Set(requestedDays);
  const matched = map.days
    .filter(r => r && wanted.has(r.day) && Array.isArray(r.trees) && r.trees.length > 0)
    .sort((a, b) => a.day.localeCompare(b.day)); // earliest -> latest

  if (!matched.length) {
    return {
      ok: false,
      reason: 'empty',
      message: '这段时间还没有已种下的树可供漫游',
      ...rangeMeta,
      stops: [],
      knots: [],
      segments: [],
      totalDur: 0
    };
  }

  const chosen = sampleRepresentativeRows(matched, maxStops);
  const stops = chosen.map(r => {
    let sumX = 0, sumZ = 0;
    for (const tr of r.trees) { sumX += tr.x; sumZ += tr.z; }
    const lookX = sumX / r.trees.length;
    const lookZ = sumZ / r.trees.length;
    const s = clamp(r.s - 3.6, 0, worldLength);
    const x = normZero(track(s));
    const z = normZero(-s);
    const yaw = Math.atan2(lookX - x, -(lookZ - z));
    const aerialS = clamp(r.s - 10.5, 0, worldLength);
    const aerialX = clamp(track(aerialS) + 5.8, -46, 46);
    const aerialZ = normZero(-aerialS);
    const aerialY = 17.5;
    const aerialYaw = Math.atan2(lookX - aerialX, -(lookZ - aerialZ));
    return {
      day: r.day,
      count: r.count,
      s, x, z,
      lookX, lookZ,
      yaw,
      pitch: .085,
      aerial: {s: aerialS, x: normZero(aerialX), y: aerialY, z: aerialZ, yaw: aerialYaw, pitch: -.44}
    };
  });

  const quietSit = stops.length === 1 && !!options.quietSitOnSingle;
  const mode = quietSit ? 'sit-single' : (oblique ? 'oblique' : 'ground');
  const knots = quietSit
    ? [stops[0]]
    : stops.length === 1
      ? [
        {...stops[0], s: clamp(stops[0].s + 4.2, 0, worldLength)},
        {...stops[0], s: clamp(stops[0].s - 2.4, 0, worldLength)}
      ]
      : stops.map(st => ({...st}));

  const totalDur = clamp(stops.length === 1 ? 20 : stops.length * 5.5, 20, 40);
  const rawSegments = [];
  let weightSum = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i], b = knots[i + 1];
    const distance = Math.abs(b.s - a.s);
    const fade = distance >= jumpFadeThreshold;
    const weight = fade ? 1.1 : Math.max(1.0, Math.min(2.2, distance / 18 + .85));
    weightSum += weight;
    rawSegments.push({
      index: i,
      fromDay: a.day,
      toDay: b.day,
      fromS: a.s,
      toS: b.s,
      distance,
      fade,
      fadeDuration: fade ? .65 : 0,
      weight
    });
  }

  let acc = 0;
  const segments = rawSegments.map(seg => {
    const dur = weightSum > 0 ? (seg.weight / weightSum) * totalDur : totalDur;
    const tStart = acc;
    const tEnd = acc + dur;
    acc = tEnd;
    return {...seg, tStart, tEnd, dur};
  });

  return {
    ok: true,
    ...rangeMeta,
    requestedDays: chosen.map(r => r.day),
    options: {maxStops, oblique, quietSitOnSingle: !!options.quietSitOnSingle, soft, jumpFadeThreshold, range: rangeMeta.range},
    mode,
    quietSit,
    oblique,
    canQuietSit: stops.length === 1,
    hasFadeJumps: segments.some(s => s.fade),
    stops,
    knots,
    segments,
    totalDur,
    softStep: clamp(totalDur / Math.max(1, stops.length), 2.8, 5.5)
  };
}

export function sampleRangeTourPlan(plan, elapsedSec) {
  if (!plan || !plan.ok || !plan.stops?.length) return null;
  const t = clamp(Number(elapsedSec) || 0, 0, plan.totalDur || 20);
  const progress = plan.totalDur > 0 ? clamp(t / plan.totalDur, 0, 1) : 1;
  const completed = t >= plan.totalDur - 1e-6;

  // 单日静坐模式：稳态停留于当日树下，无镜头漂移
  if (plan.mode === 'sit-single' || !plan.segments?.length) {
    const st = plan.stops[0];
    const useAir = plan.oblique && st.aerial;
    return {
      index: 0,
      segIndex: 0,
      activeDay: st,
      s: useAir ? st.aerial.s : st.s,
      x: useAir ? st.aerial.x : st.x,
      y: useAir ? st.aerial.y : null,
      z: useAir ? st.aerial.z : st.z,
      yaw: useAir ? st.aerial.yaw : st.yaw,
      pitch: useAir ? st.aerial.pitch : st.pitch,
      lookX: st.lookX,
      lookZ: st.lookZ,
      mode: plan.mode,
      fading: false,
      fadeAlpha: 0,
      jumped: false,
      progress,
      completed
    };
  }

  let seg = plan.segments[plan.segments.length - 1];
  for (const item of plan.segments) {
    if (t <= item.tEnd + 1e-6) { seg = item; break; }
  }
  const lu = seg.dur > 1e-6 ? clamp((t - seg.tStart) / seg.dur, 0, 1) : 1;
  const A = plan.knots[seg.index];
  const B = plan.knots[seg.index + 1];
  const useAir = plan.oblique && A.aerial && B.aerial;

  // 多公里跨度使用短淡变切镜（绝不高速狂奔数公里）
  if (seg.fade) {
    let fadeAlpha = 0, jumped = false, cur = A;
    if (lu < .35) {
      fadeAlpha = lu / .35;
      cur = A;
    } else if (lu < .65) {
      fadeAlpha = 1;
      jumped = true;
      cur = B;
    } else {
      fadeAlpha = 1 - (lu - .65) / .35;
      jumped = true;
      cur = B;
    }
    const stopIdx = plan.stops.length <= 1 ? 0 : Math.min(plan.stops.length - 1, jumped ? seg.index + 1 : seg.index);
    const activeDay = plan.stops[stopIdx];
    const s = useAir ? cur.aerial.s : cur.s;
    const x = useAir ? cur.aerial.x : cur.x;
    const z = useAir ? cur.aerial.z : cur.z;
    const y = useAir ? cur.aerial.y : null;
    const yaw = useAir ? cur.aerial.yaw : cur.yaw;
    const pitch = useAir ? cur.aerial.pitch : cur.pitch;
    return {
      index: stopIdx,
      segIndex: seg.index,
      activeDay,
      s, x, y, z, yaw, pitch,
      lookX: cur.lookX,
      lookZ: cur.lookZ,
      mode: plan.mode,
      fading: true,
      fadeAlpha: clamp(fadeAlpha, 0, 1),
      jumped,
      progress,
      completed
    };
  }

  const smoothU = lu * lu * (3 - 2 * lu);
  const ease = mix(lu, smoothU, .55);
  const s = mix(useAir ? A.aerial.s : A.s, useAir ? B.aerial.s : B.s, ease);
  const x = useAir ? mix(A.aerial.x, B.aerial.x, ease) : normZero(track(s));
  const z = normZero(-s);
  const y = useAir ? mix(A.aerial.y, B.aerial.y, ease) : null;
  const lookX = mix(A.lookX, B.lookX, ease);
  const lookZ = mix(A.lookZ, B.lookZ, ease);
  const yaw = Math.atan2(lookX - x, -(lookZ - z));
  const pitch = useAir ? mix(A.aerial.pitch, B.aerial.pitch, ease) : .085;
  const stopIdx = plan.stops.length <= 1 ? 0 : Math.min(plan.stops.length - 1, Math.round(seg.index + ease));
  return {
    index: stopIdx,
    segIndex: seg.index,
    activeDay: plan.stops[stopIdx],
    s, x, y, z, yaw, pitch, lookX, lookZ,
    mode: plan.mode,
    fading: false,
    fadeAlpha: 0,
    jumped: false,
    progress,
    completed
  };
}

export function rebindRangeTourPlan(existingPlan, context = {}, activeDate = null) {
  if (!existingPlan || !Array.isArray(context?.map?.days) || !context.map.days.length) {
    return {ok: false, stopped: true, reason: 'empty-forest', message: '林地记录已更新，已停止林径漫游'};
  }
  const sourceDays = Array.isArray(existingPlan.requestedDays) && existingPlan.requestedDays.length
    ? existingPlan.requestedDays
    : (existingPlan.stops || []).map(st => st.day);
  const rebuilt = buildRangeTourPlan(sourceDays, context, existingPlan.options || {});
  if (!rebuilt.ok) {
    return {ok: false, stopped: true, reason: 'no-stops', message: '林地记录已更新，已停止林径漫游'};
  }
  let nextIndex = activeDate ? rebuilt.stops.findIndex(st => st.day === activeDate) : -1;
  if (nextIndex < 0) nextIndex = 0;
  let elapsed = 0;
  if (rebuilt.segments.length && nextIndex > 0) {
    const targetSeg = rebuilt.segments[Math.min(nextIndex - 1, rebuilt.segments.length - 1)];
    elapsed = targetSeg ? targetSeg.tEnd : 0;
  }
  return {
    ok: true,
    stopped: false,
    plan: rebuilt,
    index: nextIndex,
    activeDay: rebuilt.stops[nextIndex],
    elapsed
  };
}

// =========================================================================
// W21: 地图缩放聚合（缩小时按月/周聚合，放大后展示每日与个人树）
// =========================================================================
export function computeMapAggregation(days, zoom = 1.0, visSMin = -Infinity, visSMax = Infinity) {
  if (!Array.isArray(days) || !days.length) {
    return {mode: 'empty', clusters: [], visibleDays: []};
  }
  const visibleDays = [];
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    if (!d) continue;
    if (d.s < visSMin - 16) continue;
    if (d.s > visSMax + 16) break;
    visibleDays.push(d);
  }
  const span = Number.isFinite(visSMin) && Number.isFinite(visSMax) ? Math.max(0, visSMax - visSMin) : 0;
  const mode = zoom < .85 || span > 420 ? 'month' : (zoom < 1.18 || span > 170 ? 'week' : 'day');
  if (mode === 'day') {
    return {mode: 'day', clusters: [], visibleDays};
  }
  const buckets = new Map();
  for (const d of visibleDays) {
    const key = mode === 'month' ? d.month : d.week;
    let b = buckets.get(key);
    if (!b) {
      b = {
        key,
        mode,
        firstDay: d.day,
        lastDay: d.day,
        minS: d.s,
        maxS: d.s,
        dayCount: 0,
        treeCount: 0
      };
      buckets.set(key, b);
    }
    if (d.day < b.firstDay) b.firstDay = d.day;
    if (d.day > b.lastDay) b.lastDay = d.day;
    if (d.s < b.minS) b.minS = d.s;
    if (d.s > b.maxS) b.maxS = d.s;
    b.dayCount++;
    b.treeCount += d.count || d.trees?.length || 0;
  }
  const clusters = [...buckets.values()].map(b => {
    const midS = (b.minS + b.maxS) * .5;
    const label = mode === 'month'
      ? `${monthText(b.firstDay)} · ${b.treeCount}棵`
      : `${dateText(b.key)}周 · ${b.treeCount}棵`;
    return {
      ...b,
      s: midS,
      x: normZero(track(midS)),
      z: normZero(-midS),
      label
    };
  });
  return {mode, clusters, visibleDays};
}
