// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {clamp, mix, smooth, random, track, terrain, floorY, riverS, lakeRadius, streamY, lakeY} from './atlas.js';
import {Batch, TAU, rgb, tint, tone, disposeGroup} from './geometry.js';
import {sanctuaryGroundY, sanctuaryFloorY, walkableOverride} from './sanctuaries.js';
import {fir} from './landscape.js';
import {makeIceShelfMaterial, buildIceRibbonGeo} from './water.js';

// 森时 v1.28.0.0 2D 开放世界宏观地形、连通水系、路网桥梁、生物群落与 2D 流式区块系统
// 硬红线守恒：
// 1. 中央核心走廊 x∈[-52,52], z∈[-130,12] 与北延个人林径 |x-track(-z)|<=28 内 openWorldMask === 0，
//    macroTerrainY 与 sanctuaryGroundY / terrain 逐 bit 一致，保 R11 水镜花廊与 0-10k 树零回归。
// 2. 所有新增非遮挡网格（地形、海面、河湖、麦浪、草木、远景壳等）一律设 userData.noOcclude = true。
// 3. 区块卸载与 disposeOpenWorldChunks 100% 释放独有几何与材质（0 泄漏）。

export const OPEN_WORLD_BOUNDS = Object.freeze({
  minX: -185, maxX: 185, minZ: -235, maxZ: 120,
  visualMinX: -216, visualMaxX: 216, visualMinZ: -240, visualMaxZ: 160,
  coreMinX: -52, coreMaxX: 52, coreMinZ: -130, coreMaxZ: 12,
  stripX: 56, stripSouthZ: 40, chunkSize: 40
});

export const OCEAN_Y = -0.52;
export const WETLAND_Y = -0.48;
export const HOTSPRING_WATER_Y = 12.58;

const CHUNK_SIZE = OPEN_WORLD_BOUNDS.chunkSize;
const STRIP_X = OPEN_WORLD_BOUNDS.stripX;

export const REGION_DEFS = Object.freeze([
  Object.freeze({
    id: 'valley', name: '晨曦山谷', subtitle: '溪桥木屋 · 初心林径',
    center: Object.freeze([0, -22]), bounds: Object.freeze([-28, 28, -46, 16]),
    color: '#7db874', audioProfile: 'valley', elevationHint: 1.2
  }),
  Object.freeze({
    id: 'sakura', name: '樱花湖畔', subtitle: '水镜落樱 · 轻舟花湾',
    center: Object.freeze([-62, -46]), bounds: Object.freeze([-152, -20, -78, 16]),
    color: '#e7a4bc', audioProfile: 'sakura', elevationHint: 0.5
  }),
  Object.freeze({
    id: 'bamboo', name: '幽深竹海', subtitle: '翠篁山泉 · 听雨藏书',
    center: Object.freeze([58, -74]), bounds: Object.freeze([8, 140, -116, -44]),
    color: '#4f9c76', audioProfile: 'bamboo', elevationHint: 3.2
  }),
  Object.freeze({
    id: 'autumn', name: '金秋高原', subtitle: '风车麦浪 · 追风银杏',
    center: Object.freeze([86, -26]), bounds: Object.freeze([26, 160, -48, 10]),
    color: '#ddb25e', audioProfile: 'autumn', elevationHint: 7.5
  }),
  Object.freeze({
    id: 'hotspring', name: '雪山温泉', subtitle: '苍松暖泉 · 踏雪远眺',
    center: Object.freeze([56, -158]), bounds: Object.freeze([22, 174, -235, -116]),
    color: '#c8e0ee', audioProfile: 'hotspring', elevationHint: 12.5
  }),
  Object.freeze({
    id: 'coast', name: '海滨小镇', subtitle: '潮声灯塔 · 落日栈桥',
    center: Object.freeze([132, 34]), bounds: Object.freeze([64, 185, 6, 120]),
    color: '#6cb7d4', audioProfile: 'coast', elevationHint: 1.2
  }),
  Object.freeze({
    id: 'wetland', name: '萤火湿地', subtitle: '曲桥荷塘 · 夏夜流萤',
    center: Object.freeze([-38, 62]), bounds: Object.freeze([-152, 64, 16, 120]),
    color: '#5fa89c', audioProfile: 'wetland', elevationHint: 0.1
  }),
  Object.freeze({
    id: 'clouds', name: '云上群岛', subtitle: '浮岛虹桥 · 穿云天瀑',
    center: Object.freeze([0, -56]), bounds: Object.freeze([-185, 185, -235, 120]),
    color: '#a9cef4', audioProfile: 'clouds', elevationHint: 32.0
  }),
  Object.freeze({
    id: 'underground', name: '地下世界', subtitle: '星萤晶洞 · 幽湖石钟',
    center: Object.freeze([-64, -92]), bounds: Object.freeze([-140, -24, -126, -72]),
    color: '#6b84b8', audioProfile: 'underground', elevationHint: 1.5
  }),
  Object.freeze({
    id: 'ruins', name: '古老遗迹', subtitle: '断门石碑 · 藤蔓望塔',
    center: Object.freeze([-96, -158]), bounds: Object.freeze([-185, -36, -235, -122]),
    color: '#9c9684', audioProfile: 'ruins', elevationHint: 10.5
  })
]);

const REGION_BY_ID = Object.freeze(Object.fromEntries(REGION_DEFS.map(r => [r.id, r])));
const GROUND_REGIONS = REGION_DEFS.filter(r => r.id !== 'clouds');

// 东南海岸线折线（精确穿过 (124,10) -> (130,34) -> (126,62) -> (110,96)，按 z 升序）
export const COASTLINE_POINTS = Object.freeze([
  Object.freeze([186, -46]),
  Object.freeze([156, -24]),
  Object.freeze([134, -10]),
  Object.freeze([126, 0]),
  Object.freeze([124, 10]),
  Object.freeze([130, 34]),
  Object.freeze([126, 62]),
  Object.freeze([110, 96]),
  Object.freeze([88, 126]),
  Object.freeze([62, 160])
]);

export function coastShoreX(z) {
  const pts = COASTLINE_POINTS;
  const last = pts.length - 1;
  if (z <= pts[0][1]) return pts[0][0];
  if (z >= pts[last][1]) return pts[last][0];
  for (let i = 0; i < last; i++) {
    const z0 = pts[i][1], z1 = pts[i + 1][1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0);
      const s = t * t * (3 - 2 * t);
      return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * s;
    }
  }
  return 126;
}

// 连通河网折线（与 2D 地图、地表河床、水面与通行检测共用同一份数据）
export const OPEN_WORLD_RIVERS = Object.freeze([
  Object.freeze({
    id: 'se_river',
    width: 4.8,
    yStart: streamY,
    yEnd: OCEAN_Y,
    points: Object.freeze([
      Object.freeze([50, -riverS(50)]),
      Object.freeze([66, -15.5]),
      Object.freeze([82, -2.0]),
      Object.freeze([98, 12.0]),
      Object.freeze([114, 24.5]),
      Object.freeze([126.5, 33.7]),
      Object.freeze([130.5, 31.0]),
      Object.freeze([136.0, 28.5])
    ])
  }),
  Object.freeze({
    id: 'sw_river',
    width: 4.2,
    yStart: streamY,
    yEnd: WETLAND_Y,
    points: Object.freeze([
      Object.freeze([-50, -riverS(-50)]),
      Object.freeze([-64, -4.0]),
      Object.freeze([-62, 20.0]),
      Object.freeze([-52, 42.0]),
      Object.freeze([-54.5, 49.0])
    ])
  }),
  Object.freeze({
    id: 'wetland_outflow',
    width: 4.0,
    yStart: WETLAND_Y,
    yEnd: OCEAN_Y,
    points: Object.freeze([
      Object.freeze([-16, 68.0]),
      Object.freeze([26, 76.0]),
      Object.freeze([78, 70.0]),
      Object.freeze([132, 58.0])
    ])
  }),
  Object.freeze({
    id: 'sakura_channel',
    width: 3.2,
    yStart: -0.465,
    yEnd: lakeY,
    points: Object.freeze([
      Object.freeze([-64, -4.0]),
      Object.freeze([-65, -14.0]),
      Object.freeze([-71, -28.0]),
      Object.freeze([-74, -40.0])
    ])
  })
]);

// 连通全十区的道路、水上木栈道与跨河石拱桥（与 2D 地图共用）
export const OPEN_WORLD_ROADS = Object.freeze([
  Object.freeze({
    id: 'south_wetland', kind: 'road', width: 3.4,
    points: Object.freeze([[0, 12], [-8, 24], [-18, 38], [-25.5, 49.5]])
  }),
  Object.freeze({
    id: 'wetland_boardwalk', kind: 'boardwalk', width: 3.2,
    points: Object.freeze([[-21.0, 45.0], [-25.5, 49.5], [-31.0, 55.2], [-38.0, 62.0], [-43.5, 66.8], [-48.0, 71.0]])
  }),
  Object.freeze({
    id: 'south_coast', kind: 'road', width: 3.6,
    points: Object.freeze([[0, 12], [28, 19], [60, 23], [92, 28], [106, 30], [116, 33], [132, 34]])
  }),
  Object.freeze({
    id: 'coast_pier', kind: 'boardwalk', width: 3.4,
    points: Object.freeze([[132.0, 34.0], [135.5, 41.0], [138.0, 47.5], [148.0, 48.0]])
  }),
  Object.freeze({
    id: 'autumn_coast', kind: 'road', width: 3.4,
    points: Object.freeze([[48, -36], [70, -32], [96, -24], [104, -4], [104.7, 8.8], [106.5, 17.8], [110.2, 27.2], [116, 33]])
  }),
  Object.freeze({
    id: 'bamboo_hotspring', kind: 'road', width: 3.4,
    points: Object.freeze([[46, -66], [64, -72], [78, -76], [76, -108], [66, -138], [52, -150], [51, -162], [56, -172], [66, -176]])
  }),
  Object.freeze({
    id: 'north_hotspring', kind: 'road', width: 3.4,
    points: Object.freeze([[18, -132], [38, -144], [46, -155], [56, -158]])
  }),
  Object.freeze({
    id: 'north_ruins', kind: 'road', width: 3.4,
    points: Object.freeze([[-22, -132], [-56, -144], [-90.5, -152.5]])
  }),
  Object.freeze({
    id: 'sakura_west', kind: 'road', width: 3.2,
    points: Object.freeze([[-46, -50], [-64.5, -52], [-74, -52], [-82.5, -52], [-86, -56]])
  }),
  Object.freeze({
    id: 'cavern_ruins', kind: 'road', width: 3.2,
    points: Object.freeze([[-46, -84], [-44.5, -78.5], [-52, -86], [-61.5, -90], [-63.5, -106], [-74, -126], [-89, -149]])
  }),
  Object.freeze({
    id: 'bridge_autumn_river', kind: 'bridge', width: 3.8,
    points: Object.freeze([[104.7, 8.8], [106.5, 17.8], [110.2, 27.2]])
  }),
  Object.freeze({
    id: 'bridge_coast_mouth', kind: 'bridge', width: 3.8,
    points: Object.freeze([[121.0, 33.3], [126.5, 33.7], [132.0, 34.0]])
  }),
  Object.freeze({
    id: 'bridge_sakura_west', kind: 'bridge', width: 3.4,
    points: Object.freeze([[-65.5, -52.0], [-74.0, -52.0], [-82.5, -52.0]])
  })
]);

export const OPEN_WORLD_BRIDGES = Object.freeze(OPEN_WORLD_ROADS.filter(r => r.kind === 'bridge'));

// 预计算折线包围盒与总长，加速查询（零每帧堆分配）
function preparePolylines(list, pad) {
  return list.map(item => {
    const pts = item.points;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const cumLen = [0];
    let totalLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
      if (i > 0) {
        totalLen += Math.hypot(px - pts[i - 1][0], pz - pts[i - 1][1]);
        cumLen.push(totalLen);
      }
    }
    return {
      item, pts, cumLen, totalLen: Math.max(1e-4, totalLen),
      minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad
    };
  });
}

const RIVER_META = preparePolylines(OPEN_WORLD_RIVERS, 10);
const ROAD_META = preparePolylines(OPEN_WORLD_ROADS, 6);
const WETLAND_BW_META = ROAD_META.find(m => m.item.id === 'wetland_boardwalk');
const COAST_PIER_META = ROAD_META.find(m => m.item.id === 'coast_pier');
const AUTUMN_BR_META = ROAD_META.find(m => m.item.id === 'bridge_autumn_river');
const COAST_BR_META = ROAD_META.find(m => m.item.id === 'bridge_coast_mouth');

// 无分配折线投影与热路径查询复用缓冲（杜绝 advance() 逐帧堆分配）
const _proj = { dist: Infinity, u: 0 };
const _walkProj = { dist: Infinity, u: 0 };
const _emptyOpts = Object.freeze({});
const _weightsBuf = {
  valley: 0, sakura: 0, bamboo: 0, autumn: 0, hotspring: 0,
  coast: 0, wetland: 0, clouds: 0, underground: 0, ruins: 0
};
let _lastWX = NaN, _lastWZ = NaN, _lastWY = NaN;
let _lastRX = NaN, _lastRZ = NaN, _lastRY = NaN, _lastReg = REGION_BY_ID.valley;
const _waterInfoBuf = { inWater: false, kind: null, waterY: -99 };
const _walkOverrideBuf = { walkable: true, y: 0, wood: false, surface: '' };
const _waterOut = { inWater: false, kind: null, waterY: -99 };
const _walkOvOut = { walkable: true, y: 0, wood: false, surface: '' };
function queryPolyline(meta, x, z, out = _proj) {
  if (x < meta.minX || x > meta.maxX || z < meta.minZ || z > meta.maxZ) {
    out.dist = Infinity; out.u = 0;
    return false;
  }
  const pts = meta.pts, cum = meta.cumLen;
  let bestD2 = Infinity, bestDistAlong = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const bx = pts[i + 1][0], bz = pts[i + 1][1];
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz;
    let t = len2 > 1e-8 ? ((x - ax) * vx + (z - az) * vz) / len2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - (ax + vx * t), dz = z - (az + vz * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestDistAlong = cum[i] + Math.sqrt(len2) * t;
    }
  }
  out.dist = Math.sqrt(bestD2);
  out.u = bestDistAlong / meta.totalLen;
  return true;
}

// 9 处开放世界地标避空中心（防止区块植被穿入建筑或遮挡眺望视野）
const LANDMARK_CLEARINGS = Object.freeze([
  [56.0, -158.0, 14.2],   // hotspring
  [66.0, -176.0, 8.2],    // vista_hotspring
  [49.5, -149.5, 5.5],    // hotspring visit
  [132.0, 34.0, 16.5],    // coast
  [122.0, 34.0, 7.2],     // coast visit
  [138.0, 47.5, 6.5],     // coast pier seat
  [-38.0, 62.0, 14.5],    // wetland
  [-25.5, 49.5, 5.5],     // wetland visit
  [-48.0, 71.0, 6.8],     // wetland seat deck
  [-96.0, -158.0, 15.0],  // ruins
  [-86.5, -148.5, 5.5],   // ruins visit
  [-74.0, -52.0, 11.5],   // sakurabridge
  [-64.5, -52.0, 4.8],    // sakurabridge visit
  [78.0, -76.0, 11.2],    // bamboospring
  [70.0, -74.0, 5.0],     // bamboospring visit
  [96.0, -24.0, 12.2],    // autumnridge
  [86.5, -24.0, 5.2],     // autumnridge visit
  [-74.0, -92.0, 13.5],   // deepcavern
  [-63.0, -90.0, 5.5],    // deepcavern visit
  [44.0, -146.0, 4.5],    // up_hotspring
  [120.0, 42.0, 4.5],     // up_coast
  [-24.0, 58.0, 4.5],     // up_wetland
  [-82.0, -146.0, 4.5]    // up_ruins
]);

function nearLandmarkClearing(x, z, pad = 0) {
  for (let i = 0; i < LANDMARK_CLEARINGS.length; i++) {
    const c = LANDMARK_CLEARINGS[i];
    const r = c[2] + pad;
    const dx = x - c[0], dz = z - c[1];
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

// 核心零变形保护罩：核心矩形 [-52,52]x[-130,12] 与北延树廊 |x-track(-z)|<=28 内严格为 0
export function openWorldMask(x, z) {
  if (z >= -130 && z <= 12 && x >= -52 && x <= 52) return 0;
  if (z < -130) {
    const corrDx = Math.abs(x - track(-z));
    if (corrDx <= 28 + 1e-9) return 0;
    const distFromCore = Math.hypot(Math.max(0, Math.abs(x) - 52), -130 - z);
    const distFromCorr = Math.max(0, corrDx - 28);
    return smooth(0, 14, Math.min(distFromCore, distFromCorr));
  }
  const ox = Math.max(0, Math.abs(x) - 52);
  const oz = Math.max(0, z - 12);
  // 溶洞东口峡谷通道（x < -52, z∈[-98,-82]）用较紧的 4.5m 平滑坡收束至平坦谷底，
  // 严格保持核心 x>=-52 为 0，同时确保 visit (-63,-90) 背后镜头无高坡遮挡旅人双靴！
  let rampW = 14;
  if (x < -52 && z > -98 && z < -82) {
    const mouthK = smooth(-98, -93, z) * (1 - smooth(-87, -82, z));
    rampW = mix(14, 4.5, mouthK);
  }
  return smooth(0, rampW, Math.hypot(ox, oz));
}

// 区域平滑权重与区域归属查询（复用模块级缓冲 + 微位移缓存，零堆分配）
export function getRegionWeights(x, z, y = 0) {
  if (Math.abs(x - _lastWX) < 0.05 && Math.abs(z - _lastWZ) < 0.05 && Math.abs(y - _lastWY) < 0.05) {
    return _weightsBuf;
  }
  _lastWX = x; _lastWZ = z; _lastWY = y;
  const weights = _weightsBuf;
  weights.valley = 0; weights.sakura = 0; weights.bamboo = 0; weights.autumn = 0; weights.hotspring = 0;
  weights.coast = 0; weights.wetland = 0; weights.clouds = 0; weights.underground = 0; weights.ruins = 0;
  const cloudW = smooth(18.0, 23.5, y);
  if (cloudW >= 0.999) {
    weights.clouds = 1;
    return weights;
  }
  let sum = 0;
  const shoreX = z > 6 ? coastShoreX(z) : 999;
  for (let i = 0; i < GROUND_REGIONS.length; i++) {
    const r = GROUND_REGIONS[i];
    const b = r.bounds;
    const minX = b[0], maxX = b[1], minZ = b[2], maxZ = b[3];
    const dxBox = x < minX ? minX - x : x > maxX ? x - maxX : 0;
    const dzBox = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
    const boxDist = Math.hypot(dxBox, dzBox);
    const cd = Math.hypot(x - r.center[0], z - r.center[1]);
    let w = Math.exp(-(boxDist * boxDist) / 480) * (0.45 + 0.55 * Math.exp(-(cd * cd) / 6800));
    const id = r.id;
    if (id === 'valley') {
      if (x >= -24 && x <= 24 && z >= -42 && z <= 12) w *= 2.4;
      else if (x >= -28 && x <= 28 && z >= -46 && z <= 16) w *= 1.35;
    } else if (id === 'coast' && x > shoreX - 24 && z > 6) {
      w *= 1.85;
    } else if (id === 'hotspring' && z < -124 && x > 20) {
      w *= 1.75;
    } else if (id === 'ruins' && z < -124 && x < -42) {
      w *= 1.75;
    } else if (id === 'wetland' && z > 24 && x < 54) {
      w *= 1.65;
    } else if (id === 'underground' && x < -32 && z < -74 && z > -122) {
      w *= 1.55;
    } else if (id === 'sakura' && x < -26 && z >= -74 && z <= 10) {
      w *= 1.45;
    }
    weights[id] = w;
    sum += w;
  }
  const groundShare = 1 - cloudW;
  if (sum > 1e-8) {
    const inv = groundShare / sum;
    for (let i = 0; i < GROUND_REGIONS.length; i++) {
      weights[GROUND_REGIONS[i].id] *= inv;
    }
  } else {
    weights.valley = groundShare;
  }
  weights.clouds = cloudW;
  return weights;
}

export function getRegionAt(x, z, y = 0) {
  if (Math.abs(x - _lastRX) < 0.05 && Math.abs(z - _lastRZ) < 0.05 && Math.abs(y - _lastRY) < 0.05) {
    return _lastReg;
  }
  _lastRX = x; _lastRZ = z; _lastRY = y;
  if (y >= 22) { _lastReg = REGION_BY_ID.clouds; return _lastReg; }
  if (x >= -23 && x <= 23 && z >= -40 && z <= 12) { _lastReg = REGION_BY_ID.valley; return _lastReg; }
  let best = REGION_BY_ID.valley, bestScore = -1;
  const shoreX = z > 6 ? coastShoreX(z) : 999;
  for (let i = 0; i < GROUND_REGIONS.length; i++) {
    const r = GROUND_REGIONS[i];
    const b = r.bounds;
    const minX = b[0], maxX = b[1], minZ = b[2], maxZ = b[3];
    const dxBox = x < minX ? minX - x : x > maxX ? x - maxX : 0;
    const dzBox = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
    const boxDist = Math.hypot(dxBox, dzBox);
    const cd = Math.hypot(x - r.center[0], z - r.center[1]);
    let w = Math.exp(-(boxDist * boxDist) / 480) * (0.45 + 0.55 * Math.exp(-(cd * cd) / 6800));
    const id = r.id;
    if (id === 'valley' && boxDist === 0) w *= 1.65;
    else if (id === 'coast' && x > shoreX - 24 && z > 6) w *= 1.85;
    else if (id === 'hotspring' && z < -124 && x > 20) w *= 1.75;
    else if (id === 'ruins' && z < -124 && x < -42) w *= 1.75;
    else if (id === 'wetland' && z > 24 && x < 54) w *= 1.65;
    else if (id === 'underground' && x < -32 && z < -74 && z > -122) w *= 1.55;
    else if (id === 'sakura' && x < -26 && z >= -74 && z <= 10) w *= 1.45;
    if (w > bestScore) { bestScore = w; best = r; }
  }
  _lastReg = best;
  return best;
}

// 内部：计算道路距离（返回最近道路距离，可选是否忽略栈道/桥）
function nearestRoadDist(x, z, includeBoardwalk = true) {
  let best = Infinity;
  for (let i = 0; i < ROAD_META.length; i++) {
    const meta = ROAD_META[i];
    if (!includeBoardwalk && meta.item.kind !== 'road') continue;
    if (queryPolyline(meta, x, z, _proj)) {
      const margin = _proj.dist - meta.item.width * 0.5;
      if (margin < best) best = margin;
    }
  }
  return best;
}

export function isOpenWorldRoad(x, z) {
  return nearestRoadDist(x, z, true) <= 0;
}

// 内部：计算最近开放世界河道信息
const _riverRes = { inRiver: false, dist: Infinity, halfW: 2.2, waterY: streamY, id: null };
function queryOpenWorldRiver(x, z, out = _riverRes) {
  out.inRiver = false; out.dist = Infinity; out.halfW = 2.2; out.waterY = streamY; out.id = null;
  for (let i = 0; i < RIVER_META.length; i++) {
    const meta = RIVER_META[i];
    if (!queryPolyline(meta, x, z, _proj)) continue;
    const item = meta.item;
    // 河宽在小镇入海口平滑收束至 2.05m（避免侵入 coast.visit (122,34) 与海角沙滩 (132,34)，零阶跃）
    const halfW = item.id === 'se_river'
      ? mix(item.width * 0.5, 2.05, smooth(0.65, 0.84, _proj.u))
      : item.width * 0.5;
    if (_proj.dist < out.dist) {
      out.dist = _proj.dist;
      out.halfW = halfW;
      out.waterY = mix(item.yStart, item.yEnd, _proj.u);
      out.id = item.id;
      out.inRiver = _proj.dist <= halfW;
    }
  }
  return out;
}

// 统一水体查询（复用模块级缓冲或调用方传入 out，零堆分配）
export function isOpenWorldWater(x, z, total = 0, out = _waterInfoBuf) {
  // 1. 东南蔚蓝大海
  if (z > -45 && x > coastShoreX(z) + 4.2) {
    out.inWater = true; out.kind = 'ocean'; out.waterY = OCEAN_Y;
    return out;
  }
  // 2. 雪山温泉暖池（常年不结冰，中心对齐 regions.js lowPool (57.8, -159.2)，同时涵盖 (56,-158) 供 T19 检测）
  const hDx = (x - 57.8) / 3.85, hDz = (z + 159.2) / 3.25;
  if (hDx * hDx + hDz * hDz < 1.0) {
    out.inWater = true; out.kind = 'hotspring'; out.waterY = HOTSPRING_WATER_Y;
    return out;
  }
  // 3. 萤火湿地荷塘
  const rWet = Math.hypot((x + 38.0) / 23.5, (z - 62.0) / 17.5);
  if (rWet < 1.0) {
    out.inWater = true; out.kind = 'wetland'; out.waterY = WETLAND_Y;
    return out;
  }
  // 4. 西侧樱花湖湾
  const rSakBay = Math.hypot((x + 74.0) / 8.5, (z + 52.0) / 12.5);
  if (rSakBay < 1.0) {
    out.inWater = true; out.kind = 'lake'; out.waterY = lakeY;
    return out;
  }
  // 5. 核心湖泊（解锁后）
  if (total >= 365 && lakeRadius(x, z) < 1.02) {
    out.inWater = true; out.kind = 'lake'; out.waterY = lakeY;
    return out;
  }
  // 6. 开放世界连通河网
  const rv = queryOpenWorldRiver(x, z);
  if (rv.inRiver) {
    out.inWater = true; out.kind = 'river'; out.waterY = rv.waterY;
    return out;
  }
  // 7. 核心溪流（解锁后）
  if (total >= 50 && x >= -52 && x <= 52 && Math.abs(-z - riverS(x)) < 3.4) {
    out.inWater = true; out.kind = 'river'; out.waterY = streamY;
    return out;
  }
  out.inWater = false; out.kind = null; out.waterY = -99;
  return out;
}

const _projSeg1 = { t: 0, d: 0 };
const _projSeg2 = { t: 0, d: 0 };
function projectSegTo(x, z, ax, az, bx, bz, out) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
  out.t = t;
  out.d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
}

const _GRADE_SOUTH_COAST_PTS = new Float64Array([115.5, 32.8, 121.0, 33.3]);
const _GRADE_SOUTH_COAST_YS = new Float64Array([0.98, 1.15]);
const _GRADE_AUTUMN_COAST_PTS = new Float64Array([98.0, -19.0, 104.0, -4.0, 104.7, 8.8]);
const _GRADE_AUTUMN_COAST_YS = new Float64Array([7.45, 3.85, 1.15]);
const _GRADE_NORTH_HOT_PTS = new Float64Array([26.5, -137.1, 32.0, -140.4, 38.0, -144.0, 46.0, -155.0, 52.0, -156.8]);
const _GRADE_NORTH_HOT_YS = new Float64Array([2.42, 3.45, 5.15, 10.85, 12.50]);
const _GRADE_SAKURA_E_PTS = new Float64Array([-52.0, -50.65, -64.5, -52.0, -66.0, -52.0]);
const _GRADE_SAKURA_E_YS = new Float64Array([0.98, -0.02, 0.04]);
const _GRADE_SAKURA_W_PTS = new Float64Array([-82.5, -52.0, -86.0, -56.0]);
const _GRADE_SAKURA_W_YS = new Float64Array([0.06, 0.95]);
const _GRADE_CAVERN_PTS = new Float64Array([-52.0, -86.0, -61.5, -90.0, -62.2, -95.5, -62.5, -98.0, -63.5, -106.0, -74.0, -126.0, -89.0, -149.0]);
const _GRADE_CAVERN_YS = new Float64Array([3.11, 1.20, 2.75, 2.85, 3.85, 6.80, 10.50]);

function applyGradeChain(x, z, y, pts, ys, coreW, fadeW) {
  let bestD = Infinity, bestY = y;
  const segCount = ys.length - 1;
  for (let i = 0; i < segCount; i++) {
    const k = i << 1;
    const ax = pts[k], az = pts[k + 1], bx = pts[k + 2], bz = pts[k + 3];
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < bestD) { bestD = d; bestY = mix(ys[i], ys[i + 1], t); }
  }
  return bestD < fadeW ? mix(y, bestY, 1 - smooth(coreW, fadeW, bestD)) : y;
}

// 16-项定长平行数组精确命中缓存（零对象分配、零 GC 抖动）
const _MTY_X = new Float64Array(16).fill(NaN);
const _MTY_Z = new Float64Array(16);
const _MTY_T = new Float64Array(16);
const _MTY_Y = new Float64Array(16);
let _mtyPtr = 0;

const _OFY_X = new Float64Array(16).fill(NaN);
const _OFY_Z = new Float64Array(16);
const _OFY_T = new Float64Array(16);
const _OFY_Y = new Float64Array(16);
let _ofyPtr = 0;

// 计算纯粹的 2D 开放世界宏观高度（不含核心区混叠，由 macroTerrainY 做最终混合）
function outerMacroTerrainY(x, z) {
  // 1. 柔缓自然起伏基底
  let y = 1.45
    + 0.85 * Math.sin(x * 0.031 + z * 0.024)
    + 0.62 * Math.cos(x * 0.022 - z * 0.036)
    + 0.34 * Math.sin(x * 0.072 + z * 0.058);

  // 2. 金秋高原（东侧抬升阳光高原 y ≈ +7.5m）
  {
    const ex = (x - 94) / 46, ez = (z + 26) / 29;
    const plateau = Math.exp(-(ex * ex + ez * ez));
    y += plateau * 6.35;
  }

  // 3. 幽深竹海（东北山谷缓台 y ≈ +3.2..5.5m）
  {
    const bx = (x - 84) / 44, bz = (z + 78) / 28;
    const bambooLift = Math.exp(-(bx * bx + bz * bz));
    y += bambooLift * 2.15;
    // 远东竹林山背
    if (x > 118 && z < -45) {
      y += smooth(118, 178, x) * smooth(-45, -80, z) * 6.8;
    }
  }

  // 4. 雪山温泉高地（正北/东北雄伟雪峰，温泉台地 y=12.5m，眺望台 y=18.5m，后方雪峰 26~34m）
  {
    const northSlope = smooth(-110, -162, z);
    const eastSpan = smooth(-4, 44, x);
    const alpine = northSlope * eastSpan;
    y += alpine * 11.4;
    // 北/东北环抱主雪峰群（位于眺望台以北/以东，绝不遮挡南向远眺湖海木屋视线！）
    const p1 = Math.exp(-(((x - 98) / 38) ** 2 + ((z + 208) / 32) ** 2));
    const p2 = Math.exp(-(((x - 58) / 34) ** 2 + ((z + 218) / 30) ** 2));
    const p3 = Math.exp(-(((x - 154) / 42) ** 2 + ((z + 178) / 38) ** 2));
    y += p1 * 18.5 + p2 * 13.5 + p3 * 16.5;
  }

  // 5. 古老遗迹峡谷高台（西北古台 y=10.5m，远西北峡谷峰群 18~24m）
  {
    const rx = (x + 98) / 48, rz = (z + 162) / 42;
    const mesa = Math.exp(-(rx * rx + rz * rz));
    y += mesa * 9.2;
    const nwPeak = Math.exp(-(((x + 158) / 42) ** 2 + ((z + 206) / 36) ** 2));
    y += nwPeak * 13.5;
  }

  // 6. 地下世界深谷溶洞（西北深谷谷底 y ≈ 1.2m，西/南北峭壁环抱）
  {
    const cx = (x + 74) / 24, cz = (z + 92) / 17;
    const basin = Math.exp(-(cx * cx + cz * cz));
    y = mix(y, 1.25, clamp(basin * 1.15, 0, 1));
    // 深谷西侧外崖壁
    const westWall = smooth(-98, -142, x) * smooth(-64, -84, z) * smooth(-126, -104, z);
    y += westWall * 9.5;
  }

  // 7. 樱花湖畔西湾缓谷与湖盆
  {
    const sx = (x + 74) / 26, sz = (z + 52) / 26;
    const bowl = Math.exp(-(sx * sx + sz * sz));
    y = mix(y, 0.55, clamp(bowl * 0.92, 0, 1));
    // 西侧远林缓丘（南北两端用 smooth 平滑收坡，杜绝任何断层）
    if (x < -104 && z > -92 && z < 28) {
      y += smooth(-104, -168, x) * smooth(-92, -68, z) * smooth(28, 8, z) * (5.2 + 1.8 * Math.sin(z * 0.08));
    }
    // 樱花西湖湾水底
    const rBay = Math.hypot((x + 74.0) / 8.5, (z + 52.0) / 12.5);
    if (rBay < 1.55) {
      const bayBed = lakeY - 1.05;
      const shore = mix(bayBed, 0.16, smooth(0.84, 1.06, rBay));
      y = mix(shore, y, smooth(1.02, 1.55, rBay));
    }
  }

  // 8. 萤火湿地低洼盆地与荷塘
  {
    const wx = (x + 36) / 58, wz = (z - 62) / 42;
    const marsh = Math.exp(-(wx * wx + wz * wz));
    y = mix(y, 0.58, clamp(marsh * 0.95, 0, 1));
    const rPond = Math.hypot((x + 38.0) / 23.5, (z - 62.0) / 17.5);
    if (rPond < 1.48) {
      const pondBed = WETLAND_Y - 0.82;
      const shore = mix(pondBed, 0.26, smooth(0.82, 1.05, rPond));
      y = mix(shore, y, smooth(1.02, 1.48, rPond));
    }
    // 西南远丘柔和收边
    if (x < -105 && z > 30) {
      y += smooth(-105, -172, x) * smooth(30, 88, z) * 5.6;
    }
  }

  // 9. 东南海滨缓降沙滩与蔚蓝海底
  {
    const shoreX = coastShoreX(z);
    const dSea = x - shoreX;
    const coastZone = smooth(-34, -8, z);
    if (coastZone > 0.001 && dSea > -36) {
      let beachY;
      if (dSea <= -10) {
        beachY = 1.35 + (dSea + 10) * -0.02;
      } else if (dSea <= 4.5) {
        // 缓坡金色沙滩：dSea=-10 -> 1.35m，dSea=+2 (coast 132,34) -> 0.28m，dSea=+4.5 -> OCEAN_Y (-0.52m)
        const t = (dSea + 10) / 14.5;
        beachY = mix(1.35, OCEAN_Y, smooth(0, 1, t) * 0.72 + t * 0.28);
      } else {
        // 海底缓降（清澈浅蓝过渡至深海蓝）
        beachY = OCEAN_Y - 2.25 * smooth(4.5, 26.0, dSea);
      }
      const kBeach = coastZone * smooth(-36, -12, dSea);
      y = mix(y, beachY, kBeach);
    }
  }

  // 10. 道路微缓平顺（减少横向颠簸，置于地标台地整平之前避免扰动精确台面高程）
  const rv = queryOpenWorldRiver(x, z);
  const rMargin = nearestRoadDist(x, z, false);
  if (rMargin < 1.8 && rv.dist > rv.halfW + .35) {
    const k = 1 - smooth(0, 1.8, Math.max(0, rMargin));
    const ripple = 0.34 * Math.sin(x * 0.072 + z * 0.058);
    y -= ripple * 0.72 * k * smooth(.35,1.4,rv.dist-rv.halfW);
  }

  // 11. 精确整形九大地标平台与观景高台（保零悬空、零穿模；AABB 预裁剪跳过无关区域）
  // 11a. 雪山温泉主台地 (56, -158) -> 12.50m，及竹海至温泉盘山石道 [76,-108]->[66,-138]->[52,-150] 缓坡整形 (坡度 < 22°)
  if (x >= 31.0 && x <= 83.5 && z >= -183.0 && z <= -101.0) {
    const d = Math.hypot(x - 56.0, z + 158.0);
    if (d < 24.0) y = mix(12.50, y, smooth(11.0, 24.0, d));
    projectSegTo(x, z, 76.0, -108.0, 66.0, -138.0, _projSeg1);
    projectSegTo(x, z, 66.0, -138.0, 52.0, -150.0, _projSeg2);
    const useFirst = _projSeg1.d <= _projSeg2.d;
    const dRoad = useFirst ? _projSeg1.d : _projSeg2.d;
    if (dRoad < 6.5) {
      const roadU = useFirst ? _projSeg1.t * 0.63 : 0.63 + _projSeg2.t * 0.37;
      const targetY = mix(3.20, 12.50, roadU);
      const kRoad = 1 - smooth(2.2, 6.5, dRoad);
      y = mix(y, targetY, kRoad);
    }
  }
  // 11b. 雪山眺望台 (66, -176) -> 18.50m，及温泉至眺望台盘山石道 [51,-162]->[56,-172]->[66,-176] 缓坡整形 (坡度 < 24°)
  if (x >= 44.0 && x <= 82.0 && z >= -192.0 && z <= -155.0) {
    const d = Math.hypot(x - 66.0, z + 176.0);
    if (d < 15.0) y = mix(18.50, y, smooth(5.5, 15.0, d));
    projectSegTo(x, z, 51.0, -162.0, 56.0, -172.0, _projSeg1);
    projectSegTo(x, z, 56.0, -172.0, 66.0, -176.0, _projSeg2);
    const useFirst = _projSeg1.d <= _projSeg2.d;
    const dRoad = useFirst ? _projSeg1.d : _projSeg2.d;
    if (dRoad < 6.5) {
      const roadU = useFirst ? _projSeg1.t * 0.5 : 0.5 + _projSeg2.t * 0.5;
      const targetY = mix(12.50, 18.50, roadU);
      const kRoad = 1 - smooth(2.2, 6.5, dRoad);
      y = mix(y, targetY, kRoad);
    }
  }
  // 11c. 古老遗迹高台 (-96, -158) -> 10.50m
  if (x >= -121.5 && x <= -70.5 && z >= -183.5 && z <= -132.5) {
    const d = Math.hypot(x + 96.0, z + 158.0);
    if (d < 25.0) y = mix(10.50, y, smooth(12.8, 25.0, d));
  }
  // 11d. 金秋高原麦田风筝台 (96, -24) -> 7.50m
  if (x >= 71.5 && x <= 120.5 && z >= -48.5 && z <= 0.5) {
    const d = Math.hypot(x - 96.0, z + 24.0);
    if (d < 24.0) y = mix(7.50, y, smooth(11.5, 24.0, d));
  }
  // 11e. 深竹山泉古亭台 (78, -76) -> 3.20m
  if (x >= 56.5 && x <= 99.5 && z >= -97.5 && z <= -54.5) {
    const d = Math.hypot(x - 78.0, z + 76.0);
    if (d < 21.0) y = mix(3.20, y, smooth(10.2, 21.0, d));
  }
  // 11f. 溶洞大厅与东口平坦引道（压平 x∈[-74,-59.5], z∈[-93,-87] 至 1.20m，确保 visit (-63,-90) 与背后镜头无山脊遮挡）
  if (x >= -97.5 && x <= -47.5 && z >= -115.5 && z <= -68.5) {
    const segX = clamp(x, -74.0, -59.5);
    const segZ = mix(-92.0, -90.0, (segX + 74.0) / 14.5);
    const dCorridor = Math.hypot(x - segX, z - segZ);
    const dHall = Math.hypot(x + 74.0, z + 92.0);
    const kHall = 1 - smooth(11.8, 23.0, dHall);
    const kCorr = 1 - smooth(5.0, 11.5, dCorridor);
    const kFlat = kHall > kCorr ? kHall : kCorr;
    if (kFlat > 0) y = mix(y, 1.20, kFlat);
  }
  // 11g. 海滨小镇入口广场 visit (122, 34) -> 1.20m，海角沙滩 (132, 34) -> 0.32m 干沙滩（绕让北侧入海口）
  if (x >= 113.5 && x <= 136.0 && z >= 25.5 && z <= 42.5) {
    const dv = Math.hypot(x - 122.0, z - 34.0);
    if (dv < 8.0) y = mix(1.20, y, smooth(3.0, 8.0, dv));
    const dc = Math.hypot(x - 132.0, z - 34.0);
    if (dc < 3.6) y = mix(0.32, y, smooth(1.6, 3.6, dc));
  }
  // 11h. 樱花拱桥东岸引路 visit (-64.5, -52) -> 0.16m 干岸
  if (x >= -70.0 && x <= -59.0 && z >= -57.5 && z <= -46.5) {
    const dv = Math.hypot(x + 64.5, z + 52.0);
    if (dv < 5.2) y = mix(0.16, y, smooth(2.0, 5.2, dv));
  }

  // 12. 连通河道深槽开凿（自然河岸平滑过渡，金秋高原放宽护岸坡展宽至 9.5m 消除锯齿峭壁，海滨河口收紧保护小镇干滩）
  const bankSpread = rv.id === 'se_river'
    ? (x < 105 ? mix(4.2, 9.5, smooth(52, 66, x) * (1 - smooth(94, 106, x))) : mix(4.2, 1.45, smooth(105, 120, x)))
    : 4.2;
  if (rv.dist < rv.halfW + bankSpread + 0.4) {
    const bedY = rv.waterY - 0.85;
    const bankK = smooth(rv.halfW - 0.25, rv.halfW + bankSpread, rv.dist);
    y = mix(bedY, y, bankK);
  }

  // 13. 外域道路与跨河引道缓坡整形（紧贴路网中心与路肩平滑过渡，河槽内绝对不回填，保证全 13 条路局部坡度 < 25°）
  if (rv.dist > rv.halfW) {
    const ungraded=y;
    // south_coast 跨海滨河口桥西侧引道（消除河岸下凹急坡）
    if (x >= 111.0 && x <= 125.5 && z >= 28.0 && z <= 38.0) {
      y = applyGradeChain(x, z, y, _GRADE_SOUTH_COAST_PTS, _GRADE_SOUTH_COAST_YS, 1.8, 4.2);
    }
    // autumn_coast 金秋高原南下石桥缓坡
    if (x >= 90.0 && x <= 112.5 && z >= -26.5 && z <= 16.5) {
      y = applyGradeChain(x, z, y, _GRADE_AUTUMN_COAST_PTS, _GRADE_AUTUMN_COAST_YS, 2.4, 7.2);
    }
    // north_hotspring 北山往雪山温泉缓升坡（南绕避开 hotspring.visit (49.5,-149.5) 12.50m 平地）
    if (x >= 21.0 && x <= 57.5 && z >= -162.0 && z <= -132.0) {
      y = applyGradeChain(x, z, y, _GRADE_NORTH_HOT_PTS, _GRADE_NORTH_HOT_YS, 2.0, 4.8);
      if (x >= 44.0 && x <= 55.0 && z >= -155.0 && z <= -144.0) {
        const dHotVisit = Math.hypot(x - 49.5, z + 149.5);
        if (dHotVisit < 5.2) y = mix(12.50, y, smooth(2.6, 5.2, dHotVisit));
      }
    }
    // sakura_west 樱花西岸桥头两侧缓坡
    if (x >= -72.5 && x <= -45.5 && z >= -58.5 && z <= -44.0) {
      y = applyGradeChain(x, z, y, _GRADE_SAKURA_E_PTS, _GRADE_SAKURA_E_YS, 2.4, 6.4);
    }
    if (x >= -92.0 && x <= -76.5 && z >= -62.0 && z <= -46.0) {
      y = applyGradeChain(x, z, y, _GRADE_SAKURA_W_PTS, _GRADE_SAKURA_W_YS, 2.2, 5.6);
    }
    // cavern_ruins 溶洞西口至遗迹高台盘山缓坡（绕让溶洞北缘玄武岩壁 (-67.25,-99.86) 并补偿 owMask 过渡）
    if (x >= -97.0 && x <= -44.0 && z >= -157.0 && z <= -78.0) {
      y = applyGradeChain(x, z, y, _GRADE_CAVERN_PTS, _GRADE_CAVERN_YS, 2.6, 7.6);
    }
    // 河岸外缓坡平顺过渡，消除引道在旧 35 厘米边界处的突阶。
    y=mix(ungraded,y,smooth(0,1.05,rv.dist-rv.halfW));
  }

  return y;
}

// 统一 2D 宏观地形高度场（核心区内逐 bit 等于 sanctuaryGroundY / terrain；m>=1 跳过核心采样 + 16 项零分配缓存）
export function macroTerrainY(x, z, total = 0) {
  for (let i = 0; i < 16; i++) {
    if (_MTY_X[i] === x && _MTY_Z[i] === z && _MTY_T[i] === total) return _MTY_Y[i];
  }
  const m = openWorldMask(x, z);
  let res;
  if (m <= 0) {
    res = sanctuaryGroundY(x, z, total);
  } else {
    const outY = outerMacroTerrainY(x, z);
    res = m >= 1 ? outY : mix(sanctuaryGroundY(x, z, total), outY, m);
  }
  const slot = _mtyPtr;
  _MTY_X[slot] = x; _MTY_Z[slot] = z; _MTY_T[slot] = total; _MTY_Y[slot] = res;
  _mtyPtr = (slot + 1) & 15;
  return res;
}

// 无分配桥面精确长宽投影（仅在纵向 t∈[0,1] 且横向 |perp|<=halfW 内生效，桥头严密衔接地面零阶跃）
function projectBridgeSpan(x, z, ax, az, bx, bz, halfW) {
  const vx = bx - ax, vz = bz - az;
  const len2 = vx * vx + vz * vz;
  if (len2 < 1e-6) return -1;
  const t = ((x - ax) * vx + (z - az) * vz) / len2;
  if (t < 0 || t > 1) return -1;
  const px = ax + vx * t, pz = az + vz * t;
  const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
  return d2 <= halfW * halfW ? t : -1;
}

// 开放世界可见栈道、海滨栈桥、樱花拱桥与跨河石拱桥的精确步行高度登记（复用模块级缓冲或调用方传入 out，零堆分配）
export function openWorldWalkableOverride(x, z, total = 0, out = _walkOverrideBuf) {
  if (z < -55.0 || (z > -43.5 && z < 6.0) || z > 76.0) return null;
  // 1. 萤火湿地水上曲折木栈道与观星方台（y = +0.10m，严格对齐 regions.js 栈道高度）
  {
    const deckY = 0.10;
    if (Math.hypot(x + 48.0, z - 71.0) <= 4.35 ||
        Math.hypot(x + 38.0, z - 62.0) <= 3.75 ||
        Math.hypot(x + 25.5, z - 49.5) <= 3.35) {
      out.walkable = true; out.y = deckY; out.wood = true; out.surface = 'wetland-boardwalk';
      return out;
    }
    if (WETLAND_BW_META && queryPolyline(WETLAND_BW_META, x, z, _walkProj) && _walkProj.dist <= 1.95) {
      const u = _walkProj.u;
      const y = u < 0.12
        ? mix(macroTerrainY(-21.0, 45.0, total), deckY, smooth(0, 0.12, u))
        : deckY;
      out.walkable = true; out.y = y; out.wood = true; out.surface = 'wetland-boardwalk';
      return out;
    }
  }

  // 2. 海滨小镇木栈桥码头与观日落栈台（y = +0.65m，自海角 (132,34) 向东南海湾伸展，绝不抢占西侧跨河桥）
  {
    const pierY = 0.65;
    if (Math.hypot(x - 138.0, z - 47.5) <= 3.55 || Math.hypot(x - 148.0, z - 48.0) <= 2.75) {
      out.walkable = true; out.y = pierY; out.wood = true; out.surface = 'coast-pier';
      return out;
    }
    // 桥拱终端先落在海角平台，再沿第一段栈桥的前 45% 上坡。
    if (x >= 132.0 && z >= 34.0 && COAST_PIER_META && queryPolyline(COAST_PIER_META, x, z, _walkProj) && _walkProj.dist <= 1.58) {
      const u = _walkProj.u * COAST_PIER_META.totalLen / COAST_PIER_META.cumLen[1];
      const y = u < 0.45
        ? mix(Math.max(.32,macroTerrainY(132.0, 34.0, total)), pierY, smooth(0, 0.45, u))
        : pierY;
      out.walkable = true; out.y = y; out.wood = true; out.surface = 'coast-pier';
      return out;
    }
  }

  // 3. 樱花湖畔朱栏木拱桥（x∈[-83,-65], z=-52±1.9，峰顶 lakeY+1.40=+0.42m）、泛舟引阶与木码头（y=-0.43m）
  {
    if (x >= -83.8 && x <= -80.2 && z >= -51.8 && z <= -48.8) {
      out.walkable = true; out.y = mix(0.10, lakeY + 0.55, smooth(-51.6, -49.0, z)); out.wood = false; out.surface = 'sakura-dock-steps';
      return out;
    }
    if (x >= -83.0 && x <= -65.0 && Math.abs(z + 52.0) <= 1.92) {
      const u = clamp((x + 82.5) / 17.0, 0, 1);
      out.walkable = true; out.y = mix(0.06, lakeY + 1.40, Math.sin(u * Math.PI)); out.wood = true; out.surface = 'sakura-bridge';
      return out;
    }
    if (x >= -83.2 && x <= -76.0 && z >= -49.2 && z <= -44.2) {
      const dockY = lakeY + 0.55;
      const y = x < -81.8
        ? mix(macroTerrainY(-83.2, z, total), dockY, smooth(-83.2, -81.8, x))
        : dockY;
      out.walkable = true; out.y = y; out.wood = true; out.surface = 'sakura-dock';
      return out;
    }
  }

  // 4. 金秋—海滨跨东南主河石拱桥（(104.7,8.8) -> (110.2,27.2)）
  {
    const u = projectBridgeSpan(x, z, 104.7, 8.8, 110.2, 27.2, 1.90);
    if (u >= 0) {
      const y0 = Math.max(0.45, macroTerrainY(104.7, 8.8, total));
      const y1 = Math.max(0.45, macroTerrainY(110.2, 27.2, total));
      out.walkable = true; out.y = mix(y0, y1, u) + 1.12 * Math.sin(u * Math.PI); out.wood = false; out.surface = 'autumn-river-bridge';
      return out;
    }
  }

  // 5. 南口—海滨跨河口木石拱桥（(121.0,33.3) -> (132.0,34.0)）
  {
    const u = projectBridgeSpan(x, z, 121.0, 33.3, 132.0, 34.0, 1.90);
    if (u >= 0) {
      const y0 = Math.max(0.45, macroTerrainY(121.0, 33.3, total));
      const y1 = Math.max(0.32, macroTerrainY(132.0, 34.0, total));
      out.walkable = true; out.y = mix(y0, y1, u) + 0.85 * Math.sin(u * Math.PI); out.wood = true; out.surface = 'coast-river-bridge';
      return out;
    }
  }

  return null;
}

// 步行与建筑统一脚底高度（16 项零分配缓存 + 核心区外跳过核心桥判定）
export function openWorldFloorY(x, z, total = 0) {
  for (let i = 0; i < 16; i++) {
    if (_OFY_X[i] === x && _OFY_Z[i] === z && _OFY_T[i] === total) return _OFY_Y[i];
  }
  const m = openWorldMask(x, z);
  let res;
  if (m === 0) {
    const fy = floorY(x, z, total);
    res = fy === terrain(x, z, total) ? sanctuaryFloorY(x, z, total) : fy;
  } else {
    const over = openWorldWalkableOverride(x, z, total, _walkOvOut);
    if (over) {
      res = over.y;
    } else {
      const coreOver = m < 1 ? walkableOverride(x, z, total) : null;
      res = coreOver ? coreOver.y : macroTerrainY(x, z, total);
    }
  }
  const slot = _ofyPtr;
  _OFY_X[slot] = x; _OFY_Z[slot] = z; _OFY_T[slot] = total; _OFY_Y[slot] = res;
  _ofyPtr = (slot + 1) & 15;
  return res;
}

// 开放世界禁行深水检查（已被桥/栈道/码头覆盖处自动放行；温泉池不阻塞）
export function isOpenWorldBlockedWater(x, z, total = 0) {
  if (openWorldMask(x, z) === 0) return false;
  if (openWorldWalkableOverride(x, z, total, _walkOvOut)?.walkable) return false;
  if (walkableOverride(x, z, total)?.walkable) return false;
  // 深海与河口深水（基于真实高程水深判定，消除北段干地空气墙并杜绝深水涉入，保留 <=0.22m 浅浪带）
  if (z > -45 && x > coastShoreX(z) - 8 && macroTerrainY(x, z, total) < OCEAN_Y - 0.22) return true;
  // 湿地荷塘（未铺栈道处）
  if (Math.hypot((x + 38.0) / 22.8, (z - 62.0) / 16.8) < 1.0) return true;
  // 樱花西湾（未铺拱桥/码头处）
  if (Math.hypot((x + 74.0) / 8.2, (z + 52.0) / 12.2) < 1.0) return true;
  // 开放世界河道（未铺跨河桥处）
  const rv = queryOpenWorldRiver(x, z);
  if (rv.dist < rv.halfW - 0.12) return true;
  return false;
}

// ============================================================================
// 2D 开放世界流式区块网格、动态海面/河湖/温泉水体、区域生态群落与远景宏壳
// ============================================================================

const BIOME_PALETTES = {
  // [grass, altGrass, cliff, sand/soil, accent] per season (1..4)
  valley: [
    null,
    ['#8bbb68', '#6da856', '#696e68', '#d7b98c', '#f5cad6'],
    ['#68a556', '#74a85a', '#636862', '#cfb07d', '#fff3c6'],
    ['#c09950', '#b18042', '#6e695c', '#e0b379', '#ffdb84'],
    ['#ddeff6', '#d0e4ef', '#7e8f9b', '#c4c9be', '#f2faff']
  ],
  sakura: [
    null,
    ['#98c474', '#e5b8c8', '#747876', '#dcc3a0', '#ffbfd4'],
    ['#75ad60', '#a9c778', '#6e7270', '#d4b88d', '#ffd6e2'],
    ['#c99c58', '#d48d52', '#736c63', '#dfb882', '#ffcf86'],
    ['#e1f2f9', '#d6e7f2', '#8294a2', '#c8cfd2', '#f7fcff']
  ],
  bamboo: [
    null,
    ['#4f8f5a', '#3d794c', '#57685c', '#b7a078', '#8cc268'],
    ['#3d824d', '#2e6b43', '#4f6056', '#ae976f', '#72b056'],
    ['#6a8848', '#8c8a44', '#5c6458', '#bda374', '#cfa852'],
    ['#cadfe6', '#b5ced8', '#758894', '#b4bec0', '#e8f5fa']
  ],
  autumn: [
    null,
    ['#b8b858', '#d8b454', '#7d7362', '#d7b57a', '#f2cb58'],
    ['#c4ab4c', '#ddb04a', '#786e5c', '#d4ae70', '#f5c74e'],
    ['#dca442', '#cc7e32', '#786a58', '#e2b26e', '#ffcf54'],
    ['#dcecf4', '#cfdce6', '#83919c', '#c8c4b4', '#f2f9fc']
  ],
  hotspring: [
    null,
    ['#d7ebf4', '#eef7fc', '#6d7a84', '#a8b6be', '#f5fbff'],
    ['#cde3ee', '#e6f3fa', '#697680', '#a4b2ba', '#f2faff'],
    ['#d4e7f2', '#ebf5fb', '#707b84', '#aeb8be', '#f5fbff'],
    ['#e4f4fc', '#f2faff', '#758694', '#c2d2dc', '#ffffff']
  ],
  coast: [
    null,
    ['#87bd72', '#ead29f', '#7a7e7a', '#ebd6a6', '#d8be89'],
    ['#6da95e', '#ebd19a', '#747874', '#ecd4a0', '#d6b980'],
    ['#b9a25e', '#e5c78f', '#78756c', '#e6ca94', '#cfb078'],
    ['#d4e8f0', '#dfd2b8', '#839099', '#e3d8c2', '#c8beaa']
  ],
  wetland: [
    null,
    ['#5d9668', '#4a8066', '#5c6b64', '#9a8e72', '#82ba82'],
    ['#4b885e', '#3c735c', '#54645d', '#8e846b', '#6ea872'],
    ['#8a8c52', '#6a7852', '#61675b', '#a4936e', '#c6a558'],
    ['#cde2ea', '#b8d0dc', '#748692', '#adb8ba', '#e5f3f8']
  ],
  underground: [
    null,
    ['#4f6d5c', '#3f5756', '#455058', '#7d7a72', '#649a8e'],
    ['#466456', '#384f50', '#404b53', '#75736b', '#5a8e84'],
    ['#626952', '#4c5850', '#484f56', '#827b6d', '#7a8a68'],
    ['#9db4c0', '#8399a8', '#586774', '#929ca4', '#b8d4e0']
  ],
  ruins: [
    null,
    ['#758f65', '#687968', '#686d6a', '#a89f8b', '#8ea378'],
    ['#668459', '#5a6e60', '#636866', '#9f9682', '#7c966a'],
    ['#988a58', '#7c765a', '#6a6a64', '#b2a284', '#c49d56'],
    ['#d0e3ec', '#bdcfd9', '#778590', '#b8c0c4', '#eaf5fb']
  ]
};

const _tmpCol = new T.Color();

export function terrainColorAt(x, z, y, slope, season, randVal) {
  const weights = getRegionWeights(x, z, 0);
  const wave = 0.5 + 0.25 * Math.sin(x * 0.09 + z * 0.07) + 0.25 * Math.cos(z * 0.11 - x * 0.06);
  const wv = clamp(wave, 0, 1);
  let r0 = 0, g0 = 0, b0 = 0, cr = 0, cg = 0, cb = 0, sr = 0, sg = 0, sb = 0, wSum = 0;
  let stoneRoadW = 0;
  for (let i = 0; i < GROUND_REGIONS.length; i++) {
    const id = GROUND_REGIONS[i].id;
    const w = weights[id];
    if (w < 0.002) continue;
    const pal = (BIOME_PALETTES[id] || BIOME_PALETTES.valley)[season] || BIOME_PALETTES.valley[1];
    const cA = rgb(pal[0]), cB = rgb(pal[1]), cC = rgb(pal[2]), cS = rgb(pal[3]);
    r0 += (cA.r + (cB.r - cA.r) * wv) * w;
    g0 += (cA.g + (cB.g - cA.g) * wv) * w;
    b0 += (cA.b + (cB.b - cA.b) * wv) * w;
    cr += cC.r * w; cg += cC.g * w; cb += cC.b * w;
    sr += cS.r * w; sg += cS.g * w; sb += cS.b * w;
    if (id === 'ruins' || id === 'hotspring' || id === 'underground') stoneRoadW += w;
    wSum += w;
  }
  const col = new T.Color();
  if (wSum > 1e-6) {
    const inv = 1 / wSum;
    col.setRGB(r0 * inv, g0 * inv, b0 * inv);
    stoneRoadW *= inv;
  } else {
    const pal = BIOME_PALETTES.valley[season] || BIOME_PALETTES.valley[1];
    col.copy(rgb(pal[0])).lerp(rgb(pal[1]), wv);
  }

  // 海滨沙滩与湿沙水缘
  const shoreX = coastShoreX(z);
  const dSea = x - shoreX;
  if (z > -28 && dSea > -22) {
    const sandK = smooth(-22, -6, dSea) * smooth(-28, -4, z);
    if (dSea > 2.8) {
      col.lerp(rgb('#c7ad7c'), sandK * 0.92);
    } else if (wSum > 1e-6) {
      const inv = 1 / wSum;
      _tmpCol.setRGB(sr * inv, sg * inv, sb * inv);
      col.lerp(_tmpCol, sandK * 0.92);
    }
    if (y < OCEAN_Y + 0.05) {
      col.lerp(rgb('#7c978d'), smooth(OCEAN_Y + 0.05, OCEAN_Y - 1.4, y) * 0.72);
    }
  }

  // 海拔霜草与雪山平滑渐变（山麓低海拔先平滑过渡竹林苔绿，高于 7.5m 再渐入霜草白雪，消除竹海-雪山接缝色跃）
  const hotW = weights.hotspring || 0;
  if (hotW > 0.01 && y < 10.2) {
    const lowHotK = (1 - smooth(4.2, 10.0, y)) * hotW;
    const foothillHex = season === 3 ? '#9a9b62' : season === 4 ? '#cbdce4' : '#6f9c74';
    col.lerp(rgb(foothillHex), clamp(lowHotK * 0.82, 0, 0.85));
  }
  const frostK = smooth(7.5, 11.8, y);
  if (frostK > 0) {
    col.lerp(rgb('#9ab0b8'), frostK * 0.36 * (1 - hotW * 0.6));
    const snowMask = clamp(hotW + smooth(9.5, 13.8, y) * 0.85, 0, 1);
    const snowK = smooth(8.6, 12.6, y) * snowMask;
    if (snowK > 0) col.lerp(rgb('#eef7fc'), clamp(snowK, 0, 0.96));
  }

  // 陡峭岩壁（峡谷/雪崖/溶洞山壁）
  if (slope > 0.36 && wSum > 1e-6) {
    const inv = 1 / wSum;
    _tmpCol.setRGB(cr * inv, cg * inv, cb * inv);
    col.lerp(_tmpCol, smooth(0.36, 0.85, slope) * 0.84);
  }

  // 河床与湿地池底淤泥
  const rv = queryOpenWorldRiver(x, z);
  if (rv.dist < rv.halfW + 1.4) {
    col.lerp(rgb('#6c685d'), (1 - smooth(rv.halfW - 0.5, rv.halfW + 1.4, rv.dist)) * 0.62);
  }
  const rPond = Math.hypot((x + 38.0) / 24.5, (z - 62.0) / 18.5);
  if (rPond < 1.08) {
    col.lerp(rgb('#455950'), (1 - smooth(0.88, 1.08, rPond)) * 0.65);
  }

  // 道路（石板山路/乡土大道，山麓段保持柔和融入草色不生硬突跳）
  const rMargin = nearestRoadDist(x, z, false);
  if (rMargin <= 0.80) {
    const brokenEdge=.125*Math.sin(x*2.36+z*1.81)+.072*Math.cos(x*1.9-z*2.95);
    const shoulder=rMargin+brokenEdge;
    const roadK=1-smooth(-.42,.54,shoulder);
    const edgeK=1-smooth(.10,.64,Math.abs(shoulder-.20));
    col.lerp(rgb(season===4?'#8296a3':'#897244'),.26*edgeK);
    const roadHex = stoneRoadW > 0.45
      ? (season === 4 ? '#b7c4cc' : (hotW > 0.25 && y < 9.5 ? '#8d9b8e' : '#969288'))
      : (season === 4 ? '#c5cbd0' : '#cfb185');
    const roadOpacity = (stoneRoadW > 0.45 && hotW > 0.25 && y < 9.5) ? 0.52 : 0.82;
    col.lerp(rgb(roadHex), roadK * roadOpacity);
  }
  if(x<-61&&x>-87&&z<-37&&z>-67) {
    // 花湾湿岸。低水线露出深卵石，向陆地渐次过渡为砂、苔和草。
    const r=Math.hypot((x+74)/8.5,(z+52)/12.5);
    const k=1-smooth(.945,1.18,r);
    if(k>0) {
      const wet=smooth(.91,1.055,r);
      const sand=season===4?'#d6e1e5':'#cdad87';
      col.lerp(_tmpCol.copy(rgb('#587572')).lerp(rgb(sand),wet),k*.76);
    }
  }

  return col.multiplyScalar(0.97 + randVal * 0.06);
}

// ---- 共享动态水体着色器工厂（每重建仅创建一次，零区块着色器泄漏） ----

function makeOceanMaterial(park) {
  const night = park.light === 4, dusk = park.light === 3, dawn = park.light === 1;
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    customProgramCacheKey: () => 'openworld-ocean-v2',
    uniforms: {
      clock: park.time,
      softMode: { value: park.soft ? 1 : 0 },
      sunDir: park.atmo.sunDir,
      sunColor: park.atmo.sunColor,
      skyCol: { value: park.scene.background ? park.scene.background.clone() : rgb('#c5dedc') },
      uFogColor: { value: park.scene.fog ? park.scene.fog.color.clone() : rgb('#c5dedc') },
      uFogDensity: { value: park.scene.fog?.density ?? 0.0185 },
      deepCol: { value: rgb(night ? '#0d2642' : dusk ? '#1c4566' : '#165a84') },
      shallowCol: { value: rgb(night ? '#1d4c68' : dusk ? '#448292' : dawn ? '#3d99a8' : '#35a6b8') },
      foamCol: { value: rgb(night ? '#9ec0d8' : dusk ? '#ffe2c4' : '#f4fcff') },
      night: park.atmo.night
    },
    vertexShader: `
      uniform float clock, softMode;
      varying vec3 vWorld;
      varying float vCrest, vDiscR;
      void main() {
        vec3 p = position;
        vDiscR = length(p.xz);
        float t = clock * (1.0 - softMode);
        float w1 = sin(p.x * 0.24 - t * 1.35 + p.z * 0.11) * 0.10;
        float w2 = cos(p.z * 0.31 - t * 1.05 - p.x * 0.16) * 0.06;
        p.y += w1 + w2;
        vCrest = (w1 + w2) * 5.0;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float clock, softMode, night, uFogDensity;
      uniform vec3 sunDir, sunColor, skyCol, uFogColor, deepCol, shallowCol, foamCol;
      varying vec3 vWorld;
      varying float vCrest, vDiscR;

      float hash2(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031, .11369, .13787));
        a += dot(a, a.yzx + 19.19);
        return fract((a.x + a.y) * a.z);
      }
      float n2(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), u.x),
                   mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), u.x), u.y);
      }
      float smoothMix(float a, float b, float z0, float z1, float z) {
        float t = clamp((z - z0) / (z1 - z0), 0.0, 1.0);
        return mix(a, b, t * t * (3.0 - 2.0 * t));
      }
      // 精确匹配全部 10 点 COASTLINE_POINTS 分段
      float shoreXApprox(float z) {
        if (z <= -46.0) return mix(186.0, 280.0, clamp((-46.0 - z) / 26.0, 0.0, 1.0));
        if (z < -24.0) return smoothMix(186.0, 156.0, -46.0, -24.0, z);
        if (z < -10.0) return smoothMix(156.0, 134.0, -24.0, -10.0, z);
        if (z <   0.0) return smoothMix(134.0, 126.0, -10.0,   0.0, z);
        if (z <  10.0) return smoothMix(126.0, 124.0,   0.0,  10.0, z);
        if (z <  34.0) return smoothMix(124.0, 130.0,  10.0,  34.0, z);
        if (z <  62.0) return smoothMix(130.0, 126.0,  34.0,  62.0, z);
        if (z <  96.0) return smoothMix(126.0, 110.0,  62.0,  96.0, z);
        if (z < 126.0) return smoothMix(110.0,  88.0,  96.0, 126.0, z);
        if (z < 160.0) return smoothMix( 88.0,  62.0, 126.0, 160.0, z);
        return 62.0;
      }

      void main() {
        float t = clock * (1.0 - softMode);
        float dShore = vWorld.x - (shoreXApprox(vWorld.z) + 4.3);
        if (dShore < -2.6 || vWorld.z < -62.0) discard;

        vec2 p = vWorld.xz;
        float nA = n2(p * 0.28 + vec2(-t * 0.55, t * 0.22));
        float nB = n2(p * 0.72 + vec2(-t * 0.88, -t * 0.36) + 4.1);
        float wave = nA * 0.62 + nB * 0.38;

        vec3 N = normalize(vec3((nA - 0.5) * 0.24 + sin(p.x * 0.45 - t * 1.6) * 0.08, 1.0, (nB - 0.5) * 0.24));
        vec3 V = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(0.0, dot(V, N)), 3.2);
        vec3 R = reflect(-V, N);
        float sunSpec = pow(max(0.0, dot(R, normalize(sunDir))), 72.0) * 1.15 + pow(max(0.0, dot(R, normalize(sunDir))), 14.0) * 0.22;

        float shallowK = 1.0 - smoothstep(0.0, 26.0, dShore);
        vec3 water = mix(deepCol, shallowCol, shallowK);
        water = mix(water, skyCol, clamp(0.08 + fresnel * 0.64, 0.0, 0.78));
        water += sunColor * sunSpec * (1.0 - night * 0.62);
        water += vec3(0.75, 0.90, 1.0) * night * sunSpec * 0.72;

        // 海岸涌浪白沫（双层滚涌白浪带）
        float surfPhase = sin(dShore * 1.15 - t * 2.1 + nA * 2.8);
        float lineFoam = (1.0 - smoothstep(-0.4, 3.8, dShore)) * smoothstep(0.28, 0.78, wave + surfPhase * 0.35);
        float breaker = exp(-pow((dShore - 5.5 - sin(t * 0.9 + vWorld.z * 0.12) * 1.8) / 1.45, 2.0)) * smoothstep(0.42, 0.85, wave + 0.25 * surfPhase);
        float whitecap = smoothstep(0.68, 0.92, wave + vCrest * 0.18) * 0.22;
        float foam = clamp(lineFoam * 0.88 + breaker * 0.68 + whitecap, 0.0, 0.92);
        water = mix(water, foamCol, foam);

        // 圆形海天一线柔雾融接 (dist in [220, 390] + 外圆环渐隐)
        float dist = distance(cameraPosition, vWorld);
        float horizonFade = smoothstep(220.0, 390.0, dist);
        water = mix(water, skyCol, horizonFade * 0.90);

        float edgeAlpha = smoothstep(-1.8, 1.4, dShore) * smoothstep(-60.0, -45.0, vWorld.z) * (1.0 - smoothstep(355.0, 425.0, vDiscR));
        float alpha = clamp(mix(0.76, 0.96, clamp(1.0 - shallowK * 0.55 + fresnel * 0.4 + foam * 0.5, 0.0, 1.0)) * edgeAlpha, 0.0, 0.98);
        gl_FragColor = vec4(water, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 fogOut = linearToOutputTexel(vec4(uFogColor, 1.0)).rgb;
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogOut, clamp(fogFactor, 0.0, 1.0));
      }`
  });
}

function makeVistaShellMaterial(park, maskTex) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const cellsZRange = { value: new T.Vector2(1.0, -1.0) };
  const chunkMaskTex = { value: maskTex };
  mat.userData.uCellsZRange = cellsZRange;
  mat.userData.uChunkMaskTex = chunkMaskTex;
  mat.customProgramCacheKey = () => 'openworld-vista-shell-v2';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uCellsZRange = cellsZRange;
    shader.uniforms.uChunkMaskTex = chunkMaskTex;
    shader.vertexShader = 'varying vec3 vVistaWorld;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vVistaWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
    );
    shader.fragmentShader = 'varying vec3 vVistaWorld;\nuniform vec2 uCellsZRange;\nuniform sampler2D uChunkMaskTex;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
  float vAx = abs(vVistaWorld.x);
  if (vAx <= 56.0 && vVistaWorld.z <= 40.0 && vVistaWorld.z >= uCellsZRange.x && vVistaWorld.z <= uCellsZRange.y) discard;
  float vCx = vAx <= 56.0 ? 0.0 : (vVistaWorld.x < 0.0 ? -1.0 - floor((-56.0 - vVistaWorld.x) / 40.0) : 1.0 + floor((vVistaWorld.x - 56.0) / 40.0));
  float vCz = floor(vVistaWorld.z / 40.0);
  if (vCx >= -4.0 && vCx <= 4.0 && vCz >= -6.0 && vCz <= 3.0) {
    vec2 mUv = vec2((vCx + 4.5) / 9.0, (vCz + 6.5) / 10.0);
    if (texture2D(uChunkMaskTex, mUv).r > 0.5) discard;
  }`
    );
  };
  return mat;
}

function makeRiverAndPondMaterial(park, kind = 'river') {
  const night = park.light === 4, dusk = park.light === 3;
  const isHot = kind === 'hotspring';
  const isWet = kind === 'wetland';
  const deepHex = isHot ? (night ? '#227280' : '#35b4ba')
    : isWet ? (night ? '#122f3c' : dusk ? '#2c5458' : '#266664')
    : (night ? '#163d5a' : '#2a7f8a');
  const shallowHex = isHot ? (night ? '#4ca8b2' : '#7ae2df')
    : isWet ? (night ? '#244b54' : '#4a8576')
    : (night ? '#24566c' : dusk ? '#548782' : '#55afa2');
  const flowSpeed = isHot ? 0.18 : isWet ? 0.10 : kind==='pond'?.15:.78;
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    customProgramCacheKey: () => 'openworld-water-' + kind + '-v2',
    uniforms: {
      clock: park.time,
      softMode: { value: park.soft ? 1 : 0 },
      flowSpeed: { value: flowSpeed },
      rain: park.atmo.rainRipples,
      gust: park.atmo.windRippleAmp,
      rippleClock: park.atmo.windPhase,
      iceCover:{value:park.season===4&&(isWet||kind==='pond')?1:0},
      pool:{value:isWet||kind==='pond'?1:0},
      lamps:park.atmo.lampPos,
      lampTints:park.atmo.lampCol,
      lampShine:{value:park.light>=3&&park.quality!==1?1:0},
      isHot: { value: isHot ? 1 : 0 },
      sunDir: park.atmo.sunDir,
      sunColor: park.atmo.sunColor,
      skyCol: { value: park.scene.background ? park.scene.background.clone() : rgb('#c5dedc') },
      uFogColor: { value: park.scene.fog ? park.scene.fog.color.clone() : rgb('#c5dedc') },
      uFogDensity: { value: park.scene.fog?.density ?? 0.0185 },
      deepCol: { value: rgb(deepHex) },
      shallowCol: { value: rgb(shallowHex) },
      night: park.atmo.night
    },
    vertexShader: `
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float clock, softMode, flowSpeed, isHot, night, uFogDensity, rain, gust, rippleClock, iceCover, pool;
      uniform vec4 lamps[6];
      uniform vec3 lampTints[6];
      uniform float lampShine;
      uniform vec3 sunDir, sunColor, skyCol, uFogColor, deepCol, shallowCol;
      varying vec3 vWorld;
      varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(h(i), h(i + vec2(1., 0.)), u.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), u.x), u.y);
      }
      void main() {
        float t = clock * (1.0 - softMode);
        vec2 p = vWorld.xz;
        float w1 = n(p * 0.55 + vec2(-t * flowSpeed, t * flowSpeed * 0.45));
        float w2 = n(p * 1.25 + vec2(t * flowSpeed * 0.5, -t * flowSpeed * 0.7) + 3.2);
        float w = w1 * 0.6 + w2 * 0.4;
        float waveAmp=.17*gust*(1.-.85*iceCover);
        vec3 N = normalize(vec3((w1 - 0.5) * waveAmp, 1.0, (w2 - 0.5) * waveAmp));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(0.0, dot(V, N)), 3.0);
        vec3 R = reflect(-V, N);
        float spec = pow(max(0.0, dot(R, normalize(sunDir))), 48.0) * 0.72;
        vec3 col = mix(deepCol, shallowCol, clamp(w * 0.75 + isHot * 0.25, 0.0, 1.0));
        col = mix(col, skyCol, clamp(0.10 + fres * 0.36, 0.0, 0.63));
        col += sunColor * spec * (1.0 - night * 0.58);
        if(pool>.5){
          float d=distance(vWorld,cameraPosition);
          // 风在近水形成细的横纹，雨滴涟漪使用独立单元格，不需要额外绘制调用。
          vec2 drift=vec2(rippleClock*.115,-rippleClock*.044)*(1.-iceCover);
          float silk=n((p+drift)*vec2(1.18,5.14)+2.*w);
          float shine=smoothstep(.815,.98,silk)*(.32+.65*w);
          if(lampShine>.5&&d<30.){
            // 用当前最近的灯位做水面倒影，沿波纹切成细片，不渲染第二遍场景。
            for(int i=0;i<4;i++){
              vec4 lamp=lamps[i];
              vec3 ray=lamp.xyz-vWorld;
              float dist2=dot(ray,ray);
              if(lamp.w>.001&&ray.y>0.&&dist2<110.){
                float ribbon=pow(max(0.,dot(normalize(ray),R)),84.);
                col+=lampTints[i]*ribbon*lamp.w*(.13+.73*silk)/(1.+.023*dist2);
              }
            }
          }
          col*=.88+.14*w+.09*silk;
          col+=sunColor*shine*(.55+.4*fres)*(1.-.73*night)*(1.-rain*.72);
          if(iceCover>.5){
            float frost=n(p*6.)*.32+n(p*.83)*.68;
            col=mix(col,mix(vec3(.32,.60,.69),vec3(.84,.93,.94),smoothstep(.15,.88,frost))*(1.-.67*night),.58);
          }else if(rain>.5&&d<27.){
            vec2 cellUV=p*1.45;
            float seed=h(floor(cellUV));
            vec2 center=fract(cellUV)-.5-.2*vec2(cos(seed*54.),sin(seed*41.));
            float cycle=fract(t*1.25+seed*5.);
            float drop=(1.-smoothstep(.004,.024,abs(length(center)-cycle*.34)))*(1.-cycle);
            col+=vec3(.45,.64,.72)*drop*(1.-smoothstep(14.,27.,d))*(1.-night*.78);
          }
          if(p.x< -61.&&p.x> -87.&&p.y< -38.&&p.y> -66.){
            float arc=abs(p.y+52.+(silk-.5)*.31);
            col*=.57+.43*smoothstep(1.38,2.66,arc);
          }
        }
        if (isHot > 0.5) {
          float ring = 0.5 + 0.5 * sin(length(vUv - 0.5) * 24.0 - t * 2.4 + w * 3.0);
          col = mix(col, vec3(0.84, 0.98, 0.97), ring * 0.16 + 0.08);
        }
        float alpha = isHot > 0.5 ? 0.86 : clamp(0.72 + fres * 0.22, 0.72, 0.94);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float fogDist = distance(cameraPosition, vWorld);
        vec3 fogOut = linearToOutputTexel(vec4(uFogColor, 1.0)).rgb;
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * fogDist * fogDist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogOut, clamp(fogFactor, 0.0, 1.0));
      }`
  });
}

// ---- 区域生态植物建模辅助（合并入每区块单个 Batch，零多余 Draw Call） ----

function addPalmTree(b, x, y, z, h, leanAng, winter, seed) {
  const rnd = random(seed);
  const segs = 6;
  const lean = 0.7 + rnd() * 0.9;
  const bark = winter ? '#8c8376' : '#7b5d42';
  let prev = [x, y - 0.15, z];
  for (let i = 1; i <= segs; i++) {
    const u = i / segs;
    const curve = u * u * lean;
    const next = [x + Math.cos(leanAng) * curve, y + h * u, z + Math.sin(leanAng) * curve];
    b.branch(prev, next, mix(0.24, 0.11, (i - 1) / segs), mix(0.24, 0.11, u), i % 2 ? bark : tone(bark, 0.88), 5, u * 0.03);
    prev = next;
  }
  const [tx, ty, tz] = prev;
  const frondCol = winter ? '#6c8d7a' : '#3d8b4d';
  const tipCol = winter ? '#9eb6a8' : '#78b858';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd() * 0.3;
    const len = 2.0 + rnd() * 0.85;
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = -dz * 0.34, pz = dx * 0.34;
    const mid = [tx + dx * len * 0.55, ty + 0.45, tz + dz * len * 0.55];
    const tip = [tx + dx * len, ty - 0.55 - rnd() * 0.3, tz + dz * len];
    b.tri([tx, ty, tz], [mid[0] - px, mid[1], mid[2] - pz], tip, frondCol, 0.075);
    b.tri([tx, ty, tz], tip, [mid[0] + px, mid[1], mid[2] + pz], tipCol, 0.075);
  }
  // 椰果三枚
  for (let c = 0; c < 3; c++) {
    const ca = c * TAU / 3 + leanAng;
    b.ell(tx + Math.cos(ca) * 0.22, ty - 0.18, tz + Math.sin(ca) * 0.22, 0.14, 0.16, 0.14, '#6a4a2a');
  }
}

function addWeepingCherry(b, x, y, z, scale, season, seed) {
  const rnd = random(seed);
  const bark = '#5a3d38';
  const h = 4.2 * scale;
  const leanX = (rnd() - 0.5) * 0.8, leanZ = (rnd() - 0.5) * 0.8;
  b.branch([x, y - 0.2, z], [x + leanX * 0.5, y + h * 0.48, z + leanZ * 0.5], 0.24 * scale, 0.15 * scale, bark, 5);
  b.branch([x + leanX * 0.5, y + h * 0.48, z + leanZ * 0.5], [x + leanX, y + h * 0.82, z + leanZ], 0.15 * scale, 0.08 * scale, bark, 5);
  const colA = season === 4 ? '#dfeef7' : season === 3 ? '#e37e42' : '#f8a2bc';
  const colB = season === 4 ? '#f4fbff' : season === 3 ? '#f4bc54' : '#ffd8e6';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd() * 0.4;
    const rad = (1.35 + rnd() * 0.7) * scale;
    const cx = x + leanX + Math.cos(a) * rad, cz = z + leanZ + Math.sin(a) * rad;
    const cy = y + h * (0.72 + rnd() * 0.24);
    b.ell(cx, cy, cz, 1.15 * scale, 0.65 * scale, 1.1 * scale, i % 2 ? colA : colB, [0, a, 0], 0.055);
    // 垂枝花瀑
    if (season !== 4) {
      b.tri([cx, cy - 0.2, cz], [cx + Math.cos(a) * 0.35, cy - 1.35 * scale, cz + Math.sin(a) * 0.35],
        [cx - Math.sin(a) * 0.26, cy - 1.15 * scale, cz + Math.cos(a) * 0.26], colB, 0.08);
    }
  }
}

function addWeepingWillow(b, x, y, z, scale, season, seed) {
  const rnd = random(seed);
  const bark = '#5a4332';
  const h = 4.5 * scale;
  const leanX = (rnd() - 0.5) * 0.9, leanZ = (rnd() - 0.5) * 0.9;
  b.branch([x, y - 0.2, z], [x + leanX * 0.45, y + h * 0.46, z + leanZ * 0.45], 0.24 * scale, 0.15 * scale, bark, 5);
  b.branch([x + leanX * 0.45, y + h * 0.46, z + leanZ * 0.45], [x + leanX, y + h * 0.80, z + leanZ], 0.15 * scale, 0.08 * scale, bark, 5);
  const colA = season === 4 ? '#d8ebf4' : season === 3 ? '#d8b24a' : '#5da354';
  const colB = season === 4 ? '#eef7fc' : season === 3 ? '#ebcf6c' : '#88c468';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd() * 0.4;
    const rad = (1.25 + rnd() * 0.7) * scale;
    const cx = x + leanX + Math.cos(a) * rad, cz = z + leanZ + Math.sin(a) * rad;
    const cy = y + h * (0.72 + rnd() * 0.22);
    b.ell(cx, cy, cz, 1.05 * scale, 0.58 * scale, 1.0 * scale, i % 2 ? colA : colB, [0, a, 0], 0.055);
    if (season !== 4) {
      for (let d = 0; d < 2; d++) {
        const da = a + (d - 0.5) * 0.55;
        b.tri(
          [cx, cy - 0.15, cz],
          [cx + Math.cos(da) * 0.28, cy - 1.55 * scale, cz + Math.sin(da) * 0.28],
          [cx - Math.sin(da) * 0.22, cy - 1.35 * scale, cz + Math.cos(da) * 0.22],
          d % 2 ? colA : colB, 0.085
        );
      }
    }
  }
}

function addGinkgoTree(b, x, y, z, scale, season, seed) {
  const rnd = random(seed);
  const h = 5.6 * scale;
  b.branch([x, y - 0.2, z], [x, y + h * 0.62, z], 0.22 * scale, 0.11 * scale, '#7c5a3e', 5);
  const c1 = season === 4 ? '#d8eaf4' : '#e6ae36';
  const c2 = season === 4 ? '#f2faff' : '#ffda5c';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rnd() * 0.5;
    const rad = (0.9 + rnd() * 0.7) * scale;
    const cy = y + h * (0.58 + i * 0.09);
    b.ell(x + Math.cos(a) * rad, cy, z + Math.sin(a) * rad, 1.05 * scale, 0.72 * scale, 1.0 * scale, i % 2 ? c1 : c2, [0, a, 0], 0.05);
  }
  b.ell(x, y + h * 1.04, z, 1.25 * scale, 0.85 * scale, 1.2 * scale, c2, undefined, 0.055);
}

// 删减到一根枝梗与五叶的竹冠，保持一个批次，近平视也有重叠的深浅层。
export function bambooSprig(b,x,y,z,a,length,shade,winter){
  const dx=Math.cos(a),dz=Math.sin(a),lx=length*dx,lz=length*dz;
  const col=winter?'#638a78':'#356347';
  const tip=[x+lx,y+.21*length,z+lz];
  b.tri([x-.025*dz,y,z+.025*dx],[x+.025*dz,y+.028,z-.025*dx],tip,col,.046);
  for(let i=0;i<5;i++){
    const t=.26+.155*i;
    const px=x+lx*t,py=y+.21*length*t,pz=z+lz*t;
    const angle=a+(i%2?1:-1)*(.95-i*.144);
    const u=Math.cos(angle),v=Math.sin(angle),r=length*(.54+.12*Math.cos(i*2.5));
    const q=[px+u*r,py-.16*r,pz+v*r];
    const left=[px+u*r*.36-v*.127*r,py+.123*r,pz+v*r*.36+u*.127*r];
    const right=[px+u*r*.36+v*.127*r,py+.08*r,pz+v*r*.36-u*.127*r];
    const ink=tint(shade,col,.08+i*.09);
    b.tri([px,py,pz],left,right,ink);
    b.tri(left,q,right,tone(ink,1.14),.058);
  }
}

function addBambooCluster(b, x, y, z, winter, seed) {
  const rnd = random(seed);
  const stalk = winter ? '#538270' : '#3a8448';
  const node = winter ? '#b8d4d8' : '#b2d67c';
  const leaf = winter ? '#c6dfe6' : '#5ca854';
  const stalks = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < stalks; i++) {
    const ox = x + (rnd() - 0.5) * 1.2, oz = z + (rnd() - 0.5) * 1.2;
    const h = 5.5 + rnd() * 4.2;
    const lx = (rnd() - 0.5) * 0.7, lz = (rnd() - 0.5) * 0.7;
    b.branch([ox, y - 0.15, oz], [ox + lx * 0.5, y + h * 0.5, oz + lz * 0.5], 0.075, 0.065, stalk, 4, 0.015);
    b.branch([ox + lx * 0.5, y + h * 0.5, oz + lz * 0.5], [ox + lx, y + h, oz + lz], 0.065, 0.048, stalk, 4, 0.035);
    b.tube(ox + lx * 0.5, y + h * 0.5, oz + lz * 0.5, 0.082, 0.05, 0.082, node, 4);
    for (let k = 0; k < 3; k++) {
      const a = rnd() * TAU, py = y + h * (0.65 + k * 0.14);
      const px = ox + lx * (0.65 + k * 0.14), pz = oz + lz * (0.65 + k * 0.14);
      bambooSprig(b,px,py,pz,a,.70+.25*Math.cos(k+i),leaf,winter);
    }
  }
}

function addWheatPatch(b, x, y, z, winter, seed) {
  const rnd = random(seed);
  const stalkCol = winter ? '#d4d8cc' : '#d6a442';
  const headCol = winter ? '#eef5f8' : '#f4cf62';
  for (let i = 0; i < 9; i++) {
    const wx = x + (rnd() - 0.5) * 2.4, wz = z + (rnd() - 0.5) * 2.4;
    const h = 0.78 + rnd() * 0.34;
    const sway = 0.11 + rnd() * 0.04;
    b.tri([wx - 0.045, y - 0.05, wz], [wx + 0.045, y - 0.05, wz], [wx + 0.12, y + h, wz + 0.06], stalkCol, sway);
    b.ell(wx + 0.12, y + h + 0.04, wz + 0.06, 0.065, 0.12, 0.065, headCol, [0.18, rnd() * TAU, 0.1], sway * 1.1);
  }
}

function addWetlandLotus(b, x, z, season, seed) {
  const rnd = random(seed);
  const rad = 0.24 + rnd() * 0.22;
  const padCol = season === 4 ? '#7b988c' : '#4a854a';
  b.tube(x, WETLAND_Y + 0.025, z, rad, 0.024, rad, tone(padCol, 0.88 + rnd() * 0.22), 8);
  if (season !== 4 && rnd() < 0.52) {
    const petal = rnd() < 0.62 ? '#ffc8d8' : '#fff6f8';
    for (let p = 0; p < 5; p++) {
      const a = p * TAU / 5 + rnd() * 0.2;
      b.ell(x + Math.cos(a) * 0.09, WETLAND_Y + 0.11, z + Math.sin(a) * 0.09, 0.065, 0.055, 0.12, petal, [0.25, a, 0]);
    }
    b.ell(x, WETLAND_Y + 0.13, z, 0.055, 0.055, 0.055, '#ffe066');
  }
}

function addWetlandReeds(b, x, y, z, season, seed) {
  const rnd = random(seed);
  const col = season === 4 ? '#c4b89c' : season === 3 ? '#b5924a' : '#568c48';
  for (let i = 0; i < 6; i++) {
    const ox = x + (rnd() - 0.5) * 0.7, oz = z + (rnd() - 0.5) * 0.7;
    const h = 0.85 + rnd() * 0.65;
    b.tri([ox - 0.032, y - 0.06, oz], [ox + 0.032, y - 0.06, oz], [ox + (rnd() - 0.5) * 0.35, y + h, oz + 0.12], tone(col, 0.86 + rnd() * 0.28), 0.09);
    if (i === 0) {
      b.tube(ox, y + h * 0.82, oz, 0.036, 0.24, 0.036, '#7a4f34', 5, undefined, 0.08);
    }
  }
}

// 跨东南主河石拱桥与海滨河口木石桥实体建模
function addArchBridgeGeometry(b, lit, pts, width, archLift, isStone, evening, total) {
  const x0 = pts[0][0], z0 = pts[0][1];
  const x1 = pts[pts.length - 1][0], z1 = pts[pts.length - 1][1];
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const nx = Math.cos(yaw), nz = -Math.sin(yaw);
  const y0 = Math.max(0.45, macroTerrainY(x0, z0, total));
  const y1 = Math.max(isStone ? 0.45 : 0.32, macroTerrainY(x1, z1, total));
  const segs = 14;
  const deckCol = isStone ? '#9e9b90' : '#b8804e';
  const railCol = isStone ? '#84827a' : '#734b30';
  const capCol = isStone ? '#b8b4a6' : '#d2a268';
  const hw = width * 0.5;
  // 旧桥面用旋转方块拼接，斜桥在局部 X 上倾斜、相邻踏板错层。
  // 每个横断面直接取行走高程，板边共用端点，桥头过渡板延至岸上 45 厘米。
  const point=(s,side,drop)=>{
    const u=clamp(s/len,0,1);
    const x=x0+dx*s/len+nx*side, z=z0+dz*s/len+nz*side;
    const h=mix(y0,y1,u)+archLift*Math.sin(u*Math.PI);
    const adjusted=(s<0||s>len)?mix(h,macroTerrainY(x0+dx*s/len,z0+dz*s/len,total),.8):h;
    return [x,adjusted+.009-drop,z];
  };
  const count=segs*3;
  for(let j=-1;j<=count;j++){
    const a=j<0?-.45:j*len/count;
    const c=j===count?len+.45:(j+1)*len/count;
    const ink=tone(deckCol,j%2?.96:1.035);
    const al=point(a,-hw,0), ar=point(a,hw,0), cl=point(c,-hw,0),cr=point(c,hw,0);
    const ad=point(a,-hw,.27),bd=point(a,hw,.27),cd=point(c,-hw,.27),dd=point(c,hw,.27);
    b.quad(al,cl,cr,ar,ink);b.quad(ad,bd,dd,cd,railCol);
    b.quad(al,ad,cd,cl,deckCol);b.quad(ar,cr,dd,bd,deckCol);
    if(j<0||j===count) {
      const s=j<0?a:c;
      b.quad(point(s,-hw,0),point(s,hw,0),point(s,hw,1.35),point(s,-hw,1.35),railCol);
    }
  }
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const px = mix(x0, x1, u), pz = mix(z0, z1, u);
    const py = mix(y0, y1, u) + archLift * Math.sin(u * Math.PI);
    if (i % 2 === 0) {
      for (const s of [-1, 1]) {
        const rx = px + nx * s * (hw - 0.16), rz = pz + nz * s * (hw - 0.16);
        b.box(rx, py + 0.42, rz, 0.20, 0.92, 0.20, railCol, [0, yaw, 0]);
        if (i === 0 || i === segs || i === segs / 2) {
          b.box(rx, py + 0.96, rz, 0.26, 0.14, 0.26, capCol, [0, yaw, 0]);
        }
      }
      if (i > 0) {
        const pu = (i - 2) / segs;
        const ppx = mix(x0, x1, pu), ppz = mix(z0, z1, pu);
        const ppy = mix(y0, y1, pu) + archLift * Math.sin(pu * Math.PI);
        for (const s of [-1, 1]) {
          b.beam(
            [ppx + nx * s * (hw - 0.16), ppy + 0.80, ppz + nz * s * (hw - 0.16)],
            [px + nx * s * (hw - 0.16), py + 0.80, pz + nz * s * (hw - 0.16)],
            0.13, 0.13, capCol
          );
        }
      }
    }
    // 桥墩深扎河床
    if (i === 4 || i === segs - 4) {
      for (const s of [-1, 1]) {
        b.box(px + nx * s * (hw - 0.32), py - 1.35, pz + nz * s * (hw - 0.32), 0.52, 2.5, 0.65, '#686760', [0, yaw, 0]);
      }
    }
  }
  // 桥头暖灯：严密坐落于桥头两端实心木柱顶帽 (u=0 / u=1, y=py+1.03)，彻底杜绝悬空浮盒
  for (const u of [0, 1]) {
    const px = mix(x0, x1, u), pz = mix(z0, z1, u);
    const py = mix(y0, y1, u);
    const lx = px + nx * (hw - 0.16);
    const lz = pz + nz * (hw - 0.16);
    lit.box(lx, py + 1.14, lz, 0.18, 0.22, 0.18, evening ? '#ffe28c' : '#f4ecd2', [0, yaw, 0]);
    b.box(lx, py + 1.29, lz, 0.26, 0.08, 0.26, '#3b4244', [0, yaw, 0]);
  }
}

// 裁剪河道水面条带到单个区块内（按小段中点严格归属单一区块，消除共面重叠）
function buildChunkRiverWater(minX, maxX, minZ, maxZ, cx, cz) {
  const verts = [], uvs = [];
  for (let i = 0; i < RIVER_META.length; i++) {
    const meta = RIVER_META[i];
    if (meta.maxX < minX - 10 || meta.minX > maxX + 10 || meta.maxZ < minZ - 10 || meta.minZ > maxZ + 10) continue;
    const pts = meta.pts, item = meta.item, cum = meta.cumLen;
    for (let s = 0; s < pts.length - 1; s++) {
      const ax = pts[s][0], az = pts[s][1], bx = pts[s + 1][0], bz = pts[s + 1][1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(segLen / 3.0));
      const nx = -(bz - az) / Math.max(1e-4, segLen);
      const nz = (bx - ax) / Math.max(1e-4, segLen);
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps, t1 = (k + 1) / steps;
        const mx = mix(ax, bx, (t0 + t1) * 0.5), mz = mix(az, bz, (t0 + t1) * 0.5);
        let segCx = chunkIndexX(mx), segCz = chunkIndexZ(mz);
        if (segCx === 0 && segCz <= 0) {
          if (mx >= 46) segCx = 1;
          else if (mx <= -46) segCx = -1;
        }
        if (segCx !== cx || segCz !== cz) continue;
        const u0 = (cum[s] + segLen * t0) / meta.totalLen;
        const u1 = (cum[s] + segLen * t1) / meta.totalLen;
        const w0 = item.id === 'se_river' ? mix(item.width * 0.52, 2.15, smooth(0.65, 0.84, u0)) : item.width * 0.52;
        const w1 = item.id === 'se_river' ? mix(item.width * 0.52, 2.15, smooth(0.65, 0.84, u1)) : item.width * 0.52;
        const y0 = mix(item.yStart, item.yEnd, u0);
        const y1 = mix(item.yStart, item.yEnd, u1);
        const p0x = mix(ax, bx, t0), p0z = mix(az, bz, t0);
        const p1x = mix(ax, bx, t1), p1z = mix(az, bz, t1);
        const aL = [p0x - nx * w0, y0, p0z - nz * w0], aR = [p0x + nx * w0, y0, p0z + nz * w0];
        const bL = [p1x - nx * w1, y1, p1z - nz * w1], bR = [p1x + nx * w1, y1, p1z + nz * w1];
        verts.push(...aL, ...aR, ...bL, ...aR, ...bR, ...bL);
        uvs.push(0, u0, 1, u0, 0, u1, 1, u0, 1, u1, 0, u1);
      }
    }
  }
  if (!verts.length) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// 区块索引 <-> 世界坐标边界（精确对齐 biome.js x=±56 与 z=+40）
function chunkIndexX(x) {
  if (x >= -STRIP_X && x <= STRIP_X) return 0;
  return x < -STRIP_X ? -1 - Math.floor((-STRIP_X - x) / CHUNK_SIZE) : 1 + Math.floor((x - STRIP_X) / CHUNK_SIZE);
}
function chunkBoundsX(cx) {
  if (cx === 0) return [-STRIP_X, STRIP_X];
  if (cx < 0) return [-STRIP_X + cx * CHUNK_SIZE, -STRIP_X + (cx + 1) * CHUNK_SIZE];
  return [STRIP_X + (cx - 1) * CHUNK_SIZE, STRIP_X + cx * CHUNK_SIZE];
}
function chunkIndexZ(z) {
  return Math.floor(z / CHUNK_SIZE);
}
function chunkBoundsZ(cz) {
  return [cz * CHUNK_SIZE, (cz + 1) * CHUNK_SIZE];
}

// 只细分靠近道路和急弯岸线的三角面。相邻面用同一条边的两个端点决定分割，
// 复用中点和颜色，避免整区加密或单独叠一层路面造成穿插闪烁。
function roadGeometry(batch,total,season,tier) {
  const mids=new Map();
  const shoulder=tier===1?1.24:tier===0?.94:.78;
  let serial=0;
  function node(x,z){
    const road=nearestRoadDist(x,z,false);
    let step=road<.9?shoulder:road<2.35?1.55:road<4.1?2.85:Infinity;
    if(x<-61&&x>-87&&z<-37&&z>-67){
      const margin=Math.abs(Math.hypot((x+74)/8.5,(z+52)/12.5)-.97);
      if(margin<.22)step=Math.min(step,.62);
      else if(margin<.45)step=Math.min(step,1.65);
    }
    if(x>=99&&x<=136&&z>=4&&z<=39&&road<3.6){
      const bank=queryOpenWorldRiver(x,z);
      const edge=bank.dist-bank.halfW;
      if(edge>-.9&&edge<3.0)step=Math.min(step,road<.9?.34:.75);
      else if(road<.9)step=Math.min(step,.64);
      else step=Math.min(step,1.5);
    }
    return [x,macroTerrainY(x,z,total),z,step,null,serial++];
  }
  function edge(a,b){
    const step=Math.min(a[3],b[3]);
    if(step===Infinity)return 0;
    const x=b[0]-a[0],z=b[2]-a[2],d=x*x+z*z;
    return d>step*step?d:0;
  }
  function vertex(n,slope){
    if(!n[4]){
      // 同一世界坐标颜色固定，不依赖细分次数或区块加载顺序。
      const grain=.5+.28*Math.sin(n[0]*4.77+n[2]*2.64)+.22*Math.cos(n[0]*1.3-n[2]*3.82);
      n[4]=terrainColorAt(n[0],n[2],n[1],slope,season,grain);
    }
    batch.vertex(n[0],n[1],n[2],n[4]);
  }
  function tri(a,b,c,depth=0){
    const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a);
    if((ab||bc||ca)&&depth<16){
      let u=a,v=b,w=c;
      if(bc>ab&&bc>=ca){u=b;v=c;w=a;}
      else if(ca>ab&&ca>bc){u=c;v=a;w=b;}
      const key=Math.max(u[5],v[5])*1048576+Math.min(u[5],v[5]);
      let m=mids.get(key);
      if(!m){
        m=node((u[0]+v[0])*.5,(u[2]+v[2])*.5);
        mids.set(key,m);
      }
      tri(u,m,w,depth+1);
      tri(m,v,w,depth+1);
      return;
    }
    const x=b[0]-a[0],z=b[2]-a[2],u=c[0]-a[0],v=c[2]-a[2];
    const h=b[1]-a[1],g=c[1]-a[1];
    const slope=Math.sqrt((h*v-g*z)**2+(h*u-g*x)**2)/Math.max(1e-9,Math.abs(x*v-z*u));
    vertex(a,slope);vertex(b,slope);vertex(c,slope);
  }
  return {node,tri};
}

// 区块大部分是静态地表。只保留 CPU 侧只读顶点，不跨生命周期复用 WebGL 几何、纹理或材质。
// WeakMap 随林地实例回收，单实例按 LRU 限制总量。天气与昼夜用相同网格，切换季节或画质独立重建。
const groundCache=new WeakMap();
const groundLimit=20*1024*1024;
function chunkGround(park,cx,cz,tier,seed){
  let cache=groundCache.get(park);
  if(!cache){
    cache={bytes:0,entries:new Map()};
    groundCache.set(park,cache);
  }
  // 外区网格为 |x|>=56 或 z>=40。湖岸和图书馆均在内区，只有两侧溪流衔接带随 50 棵门槛改变。
  const stream=Math.abs(cx)===1&&cz===-1&&park.total>=50;
  const key=cx+','+cz+','+tier+','+park.season+','+Number(stream);
  const prior=cache.entries.get(key);
  if(prior){
    cache.entries.delete(key);
    cache.entries.set(key,prior);
    const geo=new T.BufferGeometry();
    for(const [name,attr] of prior.attributes){
      geo.setAttribute(name,new T.BufferAttribute(attr, name==='sway'?1:3));
    }
    geo.boundingSphere=prior.sphere.clone();
    return geo;
  }
  const geo=makeGround(cx,cz,tier,seed,park.total,park.season);
  const attributes=Object.entries(geo.attributes).map(([name,attr])=>[name,attr.array]);
  const bytes=attributes.reduce((sum,[,arr])=>sum+arr.byteLength,0);
  if(bytes<=groundLimit){
    while(cache.bytes+bytes>groundLimit){
      const oldest=cache.entries.keys().next().value;
      cache.bytes-=cache.entries.get(oldest).bytes;
      cache.entries.delete(oldest);
    }
    cache.entries.set(key,{attributes,bytes,sphere:geo.boundingSphere.clone()});
    cache.bytes+=bytes;
  }
  return geo;
}

function makeGround(cx,cz,tier,seed,total,season){
  const [minX, maxX] = chunkBoundsX(cx);
  const [minZ, maxZ] = chunkBoundsZ(cz);
  // 1. 区块地形网格（四档自适应步距 + 接缝侧 1.0m 加密对齐 biome.js + 1.4m 防裂裙边）
  const baseSteps = tier === 1 ? 10 : tier >= 2 ? 20 : 12;
  const stepsX = (cx === 0 && cz === 1) ? 112 : (cx === 0 ? Math.round(baseSteps * 2.5) : baseSteps);
  const stepsZ = (cx === -1 || cx === 1) ? 40 : baseSteps;
  const b = new Batch(seed);
  const surface=roadGeometry(b,total,season,tier);

  const grid = [];
  for (let iz = 0; iz <= stepsZ; iz++) {
    const z = mix(minZ, maxZ, iz / stepsZ);
    const row = [];
    for (let ix = 0; ix <= stepsX; ix++) {
      const x = mix(minX, maxX, ix / stepsX);
      row.push(surface.node(x,z));
    }
    grid.push(row);
  }

  for (let iz = 0; iz < stepsZ; iz++) {
    const r0 = grid[iz], r1 = grid[iz + 1];
    for (let ix = 0; ix < stepsX; ix++) {
      const p00 = r0[ix], p10 = r0[ix + 1], p01 = r1[ix], p11 = r1[ix + 1];
      surface.tri(p00,p01,p10);
      surface.tri(p10,p01,p11);
    }
  }

  // 四边 1.4m 微下沉防缝裙边，消除不同 LOD/相邻列接缝漏光
  const addSkirt = (edgePts) => {
    for (let i = 0; i < edgePts.length - 1; i++) {
      const a = edgePts[i], c = edgePts[i + 1];
      const col = terrainColorAt((a[0] + c[0]) * 0.5, (a[2] + c[2]) * 0.5, (a[1] + c[1]) * 0.5, 0.2, season, 0.5);
      const aLow = [a[0], a[1] - 1.4, a[2]], cLow = [c[0], c[1] - 1.4, c[2]];
      b.quad(a, c, cLow, aLow, tone(col, 0.88));
    }
  };
  addSkirt(grid[0]);
  addSkirt(grid[stepsZ]);
  addSkirt(grid.map(r => r[0]));
  addSkirt(grid.map(r => r[stepsX]));

  return b.geometry();
}

function buildOpenWorldChunk(park, state, cx, cz) {
  const [minX, maxX] = chunkBoundsX(cx);
  const [minZ, maxZ] = chunkBoundsZ(cz);
  const {season,light,total}=park;
  const winter=season===4,evening=light>=3;
  const tier=park.getQualityProfile?.()?.tier??park.quality??0;
  const group=new T.Group();
  group.name=`OpenChunk_${cx}_${cz}`;
  // 景观树干和永久植被位置不因换季漂移，花色和枝叶继续跟随季节。
  const seed = ((cx + 17) * 73856093 ^ (cz + 29) * 19349663 ^ 83492791) >>> 0;
  const groundMesh=new T.Mesh(chunkGround(park,cx,cz,tier,seed),park.floorMaterial);
  groundMesh.receiveShadow=true;
  groundMesh.userData.noOcclude=true;
  group.add(groundMesh);

  // 2. 区块内河道水面
  const riverGeo = buildChunkRiverWater(minX, maxX, minZ, maxZ, cx, cz);
  if (riverGeo) {
    const rm = new T.Mesh(riverGeo, state.sharedMats.river);
    rm.name = `OpenRiver_${cx}_${cz}`;
    rm.userData.ownMaterial = false;
    rm.userData.noOcclude = true;
    rm.renderOrder = 1;
    group.add(rm);
  }

  // 3. 局部湖湾 / 荷塘水面（仅在其所在主区块内建一次，雪山温泉水面完全交由 regions.js 管理，避免重叠）
  // 3a. 萤火湿地荷塘 (-38, 62) 主水面位于 cx=0, cz=1（覆盖 [-56..56, 40..80]，涵盖大部分荷塘）
  if (cx === 0 && cz === 1) {
    const pondGeo = new T.CircleGeometry(1, 44);
    pondGeo.rotateX(-Math.PI / 2);
    pondGeo.scale(24.0, 1, 18.0);
    const pondMesh = new T.Mesh(pondGeo, state.sharedMats.wetland);
    pondMesh.position.set(-38.0, WETLAND_Y, 62.0);
    pondMesh.name = 'WetlandLotusPondWater';
    pondMesh.userData.ownMaterial = false;
    pondMesh.userData.noOcclude = true;
    pondMesh.renderOrder = 1;
    group.add(pondMesh);

    if (winter && state.sharedMats.ice) {
      const mkWetIce = (a0, a1, name) => {
        const samples = [];
        const segs = 20;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs, a = mix(a0, a1, u);
          const inScale = 0.85 + 0.04 * Math.sin(a * 6.0);
          samples.push({
            outer: [-38.0 + Math.cos(a) * 23.4, WETLAND_Y + 0.018, 62.0 + Math.sin(a) * 17.4],
            inner: [-38.0 + Math.cos(a) * 23.4 * inScale, WETLAND_Y + 0.018, 62.0 + Math.sin(a) * 17.4 * inScale],
            u
          });
        }
        const m = new T.Mesh(buildIceRibbonGeo(samples), state.sharedMats.ice);
        m.name = name; m.userData.ownMaterial = false; m.userData.noOcclude = true; m.renderOrder = 2;
        group.add(m);
      };
      mkWetIce(1.03 * Math.PI, 1.24 * Math.PI, 'WinterIceWetlandNW1');
      mkWetIce(1.44 * Math.PI, 1.66 * Math.PI, 'WinterIceWetlandNW2');
      mkWetIce(0.06 * Math.PI, 0.62 * Math.PI, 'WinterIceWetlandSE');
    }
  }
  // 3b. 西侧樱花湖湾 (-74, -52) 主水面位于 cx=-1, cz=-2 ([-96..-56, -80..-40])
  if (cx === -1 && cz === -2) {
    const bayGeo = new T.CircleGeometry(1, 36);
    bayGeo.rotateX(-Math.PI / 2);
    bayGeo.scale(8.8, 1, 12.8);
    const bayMesh = new T.Mesh(bayGeo, state.sharedMats.pond);
    bayMesh.position.set(-74.0, lakeY, -52.0);
    bayMesh.name = 'SakuraWestBayWater';
    bayMesh.userData.ownMaterial = false;
    bayMesh.userData.noOcclude = true;
    bayMesh.renderOrder = 1;
    group.add(bayMesh);

    if (winter && state.sharedMats.ice) {
      const mkBayIce = (a0, a1, name) => {
        const samples = [];
        const segs = 16;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs, a = mix(a0, a1, u);
          const inScale = 0.80 + 0.05 * Math.sin(a * 5.0);
          samples.push({
            outer: [-74.0 + Math.cos(a) * 8.5, lakeY + 0.018, -52.0 + Math.sin(a) * 12.4],
            inner: [-74.0 + Math.cos(a) * 8.5 * inScale, lakeY + 0.018, -52.0 + Math.sin(a) * 12.4 * inScale],
            u
          });
        }
        const m = new T.Mesh(buildIceRibbonGeo(samples), state.sharedMats.ice);
        m.name = name; m.userData.ownMaterial = false; m.userData.noOcclude = true; m.renderOrder = 2;
        group.add(m);
      };
      mkBayIce(0.22, 0.56 * Math.PI, 'WinterIceSakuraBayNE');
      mkBayIce(1.18 * Math.PI, 1.82 * Math.PI, 'WinterIceSakuraBayS');
    }
  }

  // 4. 跨东南主河石拱桥与海滨河口木石桥（位于 cx=2, cz=0: [96..136, 0..40]）
  let hasBridge = false;
  if (cx === 2 && cz === 0) {
    hasBridge = true;
    const brB = new Batch(9101), brLit = new Batch(9102);
    addArchBridgeGeometry(brB, brLit, AUTUMN_BR_META.pts, 3.8, 1.12, true, evening, total);
    addArchBridgeGeometry(brB, brLit, COAST_BR_META.pts, 3.8, 0.85, false, evening, total);
    const bm = brB.mesh(group, park.mat, tier >= 2, true);
    if (bm) bm.userData.noOcclude = true;
    const blm = brLit.mesh(group, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
    if (blm) { blm.userData.ownMaterial = true; blm.userData.noOcclude = true; }
  }

  // 5. 区域专属生态植被群落（大乔木与近地杂草/麦丛/荷叶分批合批，飞行时远圈自动隐藏杂草子批）
  const vegB = new Batch(seed ^ 0x51a7b3);
  const clutterB = new Batch(seed ^ 0x3b2c4d);
  // Batch.rand 也用来混合每个面的色差，积雪会改变面数。单独生成树干锚点。
  const vRand = random(seed ^ 0x51a7b3);
  const dens = tier === 1 ? 0.38 : tier >= 2 ? 1.0 : 0.75;
  const areaScale = cx === 0 ? 1.75 : 1.0;
  const treeTarget = Math.round(22 * dens * areaScale);

  for (let i = 0; i < treeTarget; i++) {
    const x = mix(minX + 1.5, maxX - 1.5, vRand());
    const z = mix(minZ + 1.5, maxZ - 1.5, vRand());
    if (openWorldMask(x, z) < 0.25) continue;
    if (nearLandmarkClearing(x, z, 0.8)) continue;
    if (nearestRoadDist(x, z, true) < 2.2) continue;
    // 清空雪山眺望台正南前景通廊 (x∈[58,72], z∈[-174,-158])，避免前景松树挡景
    if (x >= 58 && x <= 72 && z >= -174 && z <= -158) continue;
    // 清空临水书院微景走廊（竹径、石阶、拱桥、水榭与书院室内），避免程序化竹丛穿模入室 (QA-132-03)
    if (x >= 77.0 && x <= 109.0 && z >= -90.5 && z <= -78.5) continue;
    const wInfo = isOpenWorldWater(x, z, total, _waterOut);
    if (wInfo.inWater) continue;

    const reg = getRegionAt(x, z, 0);
    const y = macroTerrainY(x, z, total);
    const sc = 0.85 + vRand() * 0.45;
    const itemSeed = (seed + i * 977) >>> 0;

    if (reg.id === 'coast') {
      const dSea = x - coastShoreX(z);
      if (dSea > 1.8) continue;
      if (dSea > -14) addPalmTree(vegB, x, y, z, 5.2 + vRand() * 2.6, vRand() * TAU, winter, itemSeed);
      else fir(vegB, x, y, z, 5.2 + vRand() * 4.5, 1.5 + vRand() * 0.9, '#2e6c52', winter, itemSeed, false);
    } else if (reg.id === 'hotspring') {
      const alpineSnow = winter || y > 9.5;
      fir(vegB, x, y, z, 5.8 + vRand() * 6.5, 1.55 + vRand() * 1.1, '#1d5148', alpineSnow, itemSeed, false);
    } else if (reg.id === 'autumn') {
      if (vRand() < 0.42) {
        addGinkgoTree(vegB, x, y, z, sc, season, itemSeed);
      } else {
        addWheatPatch(clutterB, x, y, z, winter, itemSeed);
      }
    } else if (reg.id === 'bamboo') {
      addBambooCluster(vegB, x, y, z, winter, itemSeed);
    } else if (reg.id === 'sakura') {
      if (z <= 12.0 && vRand() < 0.68) addWeepingCherry(vegB, x, y, z, sc, season, itemSeed);
      else fir(vegB, x, y, z, 4.8 + vRand() * 4.8, 1.4 + vRand() * 0.8, '#2d6a4c', winter, itemSeed, false);
    } else if (reg.id === 'wetland') {
      if (Math.hypot((x + 38.0) / 26.5, (z - 62.0) / 20.5) < 1.15) {
        addWetlandReeds(clutterB, x, y, z, season, itemSeed);
      } else {
        addWeepingWillow(vegB, x, y, z, sc * 0.95, season, itemSeed);
      }
    } else {
      // ruins / underground / foothills
      const shade = reg.id === 'underground' ? '#1c4246' : '#2b5848';
      fir(vegB, x, y, z, 5.0 + vRand() * 6.2, 1.45 + vRand() * 1.0, shade, winter, itemSeed, false);
    }
  }

  // 额外金秋麦浪带（仅在金秋高原区块内密铺随风摇曳的金色麦丛）
  if (cx >= 1 && cx <= 3 && cz >= -2 && cz <= 0) {
    const wheatCount = Math.round(11 * dens);
    for (let i = 0; i < wheatCount; i++) {
      const x = mix(minX + 2, maxX - 2, vRand());
      const z = mix(minZ + 2, maxZ - 2, vRand());
      if (getRegionAt(x, z, 0).id !== 'autumn') continue;
      if (nearLandmarkClearing(x, z, 1.0) || nearestRoadDist(x, z, true) < 2.2) continue;
      if (isOpenWorldWater(x, z, total, _waterOut).inWater) continue;
      const y = macroTerrainY(x, z, total);
      if (y > 4.2) addWheatPatch(clutterB, x, y, z, winter, (seed + 5000 + i * 131) >>> 0);
    }
  }

  // 樱湾缓坡成簇的草丛与卵石，避开桥面和桨叶，贴近水位但不参与碰撞。
  if(cx===-1&&cz===-2){
    const shore=random(15893);
    for(let i=0;i<46;i++){
      const a=(i+shore()*.8)*TAU/46;
      const x=-74+8.85*Math.cos(a),z=-52+12.85*Math.sin(a);
      if(Math.abs(z+52)<2.6||z>-59.5&&z<-56&&x>-70||x>-70&&z>-48.5&&z<-43)continue;
      for(let k=0;k<4;k++){
        const px=x+shore()*.82-.41,pz=z+shore()*.82-.41,y=macroTerrainY(px,pz,total);
        if(y<lakeY-.15||openWorldWalkableOverride(px,pz,total,_walkOvOut))continue;
        const r=.10+shore()*.22;
        if(k===0||k===2){
          const rock=tint('#687469','#ae967d',shore());
          clutterB.ell(px,y-.03,pz,r*1.65,r*.86,r, winter?'#c5d8dd':rock,[0,a,.16]);
        }else{
          for(let j=0;j<8;j++){
            const c=a+j*2.4,h=.13+shore()*.34,u=Math.cos(c),v=Math.sin(c);
            clutterB.tri([px-v*.04,y-.095,pz+u*.04],[px+v*.04,y-.095,pz-u*.04],
              [px+u*.23,y+h,pz+v*.23],tint(winter?'#acc1c0':'#4a713a',winter?'#d3dbd3':'#b8be66',shore()),.042);
          }
        }
      }
    }
  }

  // 湿地荷塘莲叶、粉白荷花与水畔芦苇（避开木栈道与迁移后的 up_wetland 风柱台座）
  if ((cx === 0 || cx === -1) && (cz === 1 || cz === 2)) {
    const lotusCount = Math.round(24 * dens);
    for (let i = 0; i < lotusCount; i++) {
      const a = vRand() * TAU, rr = 0.16 + Math.sqrt(vRand()) * 0.78;
      const lx = -38.0 + Math.cos(a) * 23.0 * rr;
      const lz = 62.0 + Math.sin(a) * 17.0 * rr;
      if (lx < minX || lx > maxX || lz < minZ || lz > maxZ) continue;
      if (Math.hypot(lx + 22.5, lz - 47.5) < 2.8) continue;
      if (openWorldWalkableOverride(lx, lz, total, _walkOvOut)) continue;
      addWetlandLotus(clutterB, lx, lz, season, (seed + 7000 + i * 89) >>> 0);
    }
    const reedCount = Math.round(18 * dens);
    for (let i = 0; i < reedCount; i++) {
      const a = vRand() * TAU, rr = 0.90 + vRand() * 0.14;
      const rx = -38.0 + Math.cos(a) * 23.5 * rr;
      const rz = 62.0 + Math.sin(a) * 17.5 * rr;
      if (rx < minX || rx > maxX || rz < minZ || rz > maxZ) continue;
      if (Math.hypot(rx + 22.5, rz - 47.5) < 2.8) continue;
      if (openWorldWalkableOverride(rx, rz, total, _walkOvOut)) continue;
      addWetlandReeds(clutterB, rx, WETLAND_Y - 0.04, rz, season, (seed + 9000 + i * 73) >>> 0);
    }
  }

  const vegMesh = vegB.mesh(group, park.mat, tier >= 2, true);
  if (vegMesh) vegMesh.userData.noOcclude = true;
  const clutterMesh = clutterB.mesh(group, park.mat, false, true);
  if (clutterMesh) clutterMesh.userData.noOcclude = true;

  return {
    key: `${cx},${cz}`, cx, cz, group,
    bounds: { minX, maxX, minZ, maxZ },
    hasBridge,
    vegMesh,
    clutterMesh
  };
}

function buildOceanDiscGeo(radius = 430, rings = 28, segs = 72) {
  const verts = [0, 0, 0], idx = [];
  for (let r = 1; r <= rings; r++) {
    const u = r / rings;
    const rad = radius * (u * 0.45 + u * u * 0.55);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * TAU;
      verts.push(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + (s + 1) % segs);
  for (let r = 1; r < rings; r++) {
    const row0 = 1 + (r - 1) * segs, row1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const sNext = (s + 1) % segs;
      idx.push(row0 + s, row1 + s, row1 + sNext, row0 + s, row1 + sNext, row0 + sNext);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 远景宏观壳 + 无垠大海 + 远景地标剪影（保站在雪山/古迹/浮岛/山坡时肉眼可见远湖、大海、灯塔与木屋！）
function buildVistaShell(park, state) {
  const { season, light, total } = park;
  const night = light === 4, evening = light >= 3, winter = season === 4;
  const vista = new T.Group();
  vista.name = 'OpenWorldVistaShell';

  // 1. 低模宏观地形壳（8m 步距 + 四邻域 min 采样 -0.35m 偏置，绝不凸穿河谷/地标且覆盖全图远眺）
  const b = new Batch(9801);
  const rand = b.rand;
  const minX = OPEN_WORLD_BOUNDS.visualMinX, maxX = OPEN_WORLD_BOUNDS.visualMaxX;
  const minZ = OPEN_WORLD_BOUNDS.visualMinZ, maxZ = OPEN_WORLD_BOUNDS.visualMaxZ;
  const step = 8;
  const nx = Math.round((maxX - minX) / step), nz = Math.round((maxZ - minZ) / step);
  const rows = [];
  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * step;
    const row = [];
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * step;
      const yMin = Math.min(
        macroTerrainY(x, z, total),
        macroTerrainY(x - 4, z, total),
        macroTerrainY(x + 4, z, total),
        macroTerrainY(x, z - 4, total),
        macroTerrainY(x, z + 4, total)
      );
      row.push([x, yMin - 0.35, z]);
    }
    rows.push(row);
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const p00 = rows[iz][ix], p10 = rows[iz][ix + 1], p01 = rows[iz + 1][ix], p11 = rows[iz + 1][ix + 1];
      const mx = (p00[0] + p11[0]) * 0.5, mz = (p00[2] + p11[2]) * 0.5;
      const my = (p00[1] + p10[1] + p01[1] + p11[1]) * 0.25 + 0.35;
      const slope = Math.hypot((p10[1] - p00[1]) / step, (p01[1] - p00[1]) / step);
      const col = terrainColorAt(mx, mz, my, slope, season, rand());
      b.tri(p00, p01, p10, col);
      b.tri(p10, p01, p11, tone(col, 0.98));
    }
  }
  const shellMesh = b.mesh(vista, state.sharedMats.vistaShell, false, false);
  if (shellMesh) {
    shellMesh.userData.ownMaterial = false;
    shellMesh.userData.noOcclude = true;
    shellMesh.raycast = () => {};
  }

  // 2. 东南无垠蔚蓝海面（半径 430m 圆形渐隐海盘，dist∈[220,390] 融接天色，彻底消除高空矩形海边）
  const oceanGeo = buildOceanDiscGeo(430, 28, 72);
  const oceanMesh = new T.Mesh(oceanGeo, state.sharedMats.ocean);
  oceanMesh.position.set(110, OCEAN_Y, 20);
  oceanMesh.name = 'OpenWorldOcean';
  oceanMesh.userData.ownMaterial = false;
  oceanMesh.userData.noOcclude = true;
  oceanMesh.renderOrder = 0;
  vista.add(oceanMesh);

  // 3. 远景湖泊/荷塘反光剪影（当对应精细区块未加载时显示，确保百米外远望波光粼粼）
  const mkWaterDisc = (rx, rz, x, y, z, mat, name) => {
    const g = new T.CircleGeometry(1, 28);
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, z);
    m.name = name;
    m.userData.ownMaterial = false;
    m.userData.noOcclude = true;
    vista.add(m);
    return m;
  };
  const lodCoreLake = mkWaterDisc(16.6, 17.0, -29.0, lakeY, -55.0, state.sharedMats.pond, 'VistaCoreLake');
  const vistaSakuraBay = mkWaterDisc(8.6, 12.6, -74.0, lakeY - 0.03, -52.0, state.sharedMats.pond, 'VistaSakuraBay');
  const vistaWetlandPond = mkWaterDisc(23.5, 17.5, -38.0, WETLAND_Y - 0.03, 62.0, state.sharedMats.wetland, 'VistaWetlandPond');

  // 4. 远景晨曦山谷木屋剪影（当 tile k=0 未加载时可见：尖顶木屋 + 烟囱 + 暖灯窗）
  const lodCabin = new T.Group();
  lodCabin.name = 'VistaMorningCabin';
  {
    const cb = new Batch(9810), cl = new Batch(9811);
    const cx = -12, cz = -34, cy = 1.51;
    cb.box(cx, cy + 1.9, cz, 9.6, 3.8, 8.0, '#7c5338');
    // 坡顶（雪季覆白雪）
    const roofCol = winter ? '#eaf5fc' : '#51372a';
    cb.box(cx, cy + 4.4, cz, 10.6, 2.2, 8.8, roofCol, [0, 0, 0]);
    cb.box(cx + 3.2, cy + 5.8, cz - 1.5, 1.1, 2.4, 1.1, '#68645d');
    if (evening) {
      cl.box(cx, cy + 2.0, cz + 4.1, 3.2, 1.5, 0.2, '#ffda82');
      cl.box(cx + 4.9, cy + 2.0, cz, 0.2, 1.5, 3.2, '#ffda82');
    }
    const m = cb.mesh(lodCabin, park.mat, false, false);
    if (m) m.userData.noOcclude = true;
    const lm = cl.mesh(lodCabin, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
    if (lm) { lm.userData.ownMaterial = true; lm.userData.noOcclude = true; }
  }
  vista.add(lodCabin);

  // 5. 远景风车花海塔剪影（tile k=0 未加载时可见）
  const lodWindmill = new T.Group();
  lodWindmill.name = 'VistaWindmill';
  {
    const wb = new Batch(9812);
    const wx = 37.5, wz = -39.8, wy = terrain(37.5, -38.0, total) + 0.22;
    wb.tube(wx, wy + 4.2, wz, 2.2, 8.4, 1.5, winter ? '#e9f2f7' : '#f4eee0', 8);
    wb.tube(wx, wy + 9.2, wz, 1.85, 2.4, 0.2, winter ? '#dcebf5' : '#4b6b7d', 8);
    const m = wb.mesh(lodWindmill, park.mat, false, false);
    if (m) m.userData.noOcclude = true;
  }
  vista.add(lodWindmill);

  // 6. 远景千年世界树宏冠剪影（tile k=2 未加载时可见，从雪山/古迹/浮岛极具辨识度！）
  const lodWorldTree = new T.Group();
  lodWorldTree.name = 'VistaWorldTree';
  {
    const tb = new Batch(9813);
    const tx = -38.0, tz = -112.0, ty = terrain(tx, tz, total) + 0.85;
    const canopy = winter ? '#b9dce8' : season === 3 ? '#ebb042' : '#43965a';
    const topCanopy = winter ? '#e8f7fc' : season === 3 ? '#ffd862' : '#7cc862';
    tb.tube(tx, ty + 9.0, tz, 2.4, 18.0, 1.1, '#583b2a', 8);
    tb.ell(tx, ty + 20.5, tz, 9.8, 4.6, 9.5, canopy);
    tb.ell(tx, ty + 24.0, tz, 6.2, 3.0, 6.0, topCanopy);
    const m = tb.mesh(lodWorldTree, park.mat, false, false);
    if (m) m.userData.noOcclude = true;
  }
  vista.add(lodWorldTree);

  // 7. 远景主山谷溪流银带（tile k=0 未加载时可见，保“山顶沿河认出木屋”）
  const lodValleyRiver = new T.Group();
  lodValleyRiver.name = 'VistaValleyRiver';
  {
    const verts = [], uvs = [];
    for (let x = -52; x < 52; x += 4) {
      const z0 = -riverS(x), z1 = -riverS(x + 4);
      verts.push(x, streamY, z0 - 3.3, x + 4, streamY, z1 - 3.3, x, streamY, z0 + 3.3,
        x, streamY, z0 + 3.3, x + 4, streamY, z1 - 3.3, x + 4, streamY, z1 + 3.3);
      uvs.push(0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    const m = new T.Mesh(g, state.sharedMats.river);
    m.userData.ownMaterial = false;
    m.userData.noOcclude = true;
    lodValleyRiver.add(m);
  }
  vista.add(lodValleyRiver);

  // 8. 东南海滨远景红白灯塔微轮廓（仅作未构建 regions 时的兜底？不，regions.js 全局已建真灯塔！
  //    但这里加一层淡淡的远山松林色块在东北/西北高脊，进一步丰富天际线纵深）
  const rimB = new Batch(9815);
  const rimRnd = rimB.rand;
  const rimAnchors = [
    [95, -206], [118, -196], [142, -178], [40, -210], [-146, -196], [-164, -172], [-152, -138]
  ];
  for (const [ax, az] of rimAnchors) {
    for (let k = 0; k < 5; k++) {
      const x = ax + (rimRnd() - 0.5) * 28, z = az + (rimRnd() - 0.5) * 24;
      const y = macroTerrainY(x, z, total);
      fir(rimB, x, y - 0.5, z, 7.5 + rimRnd() * 6.5, 2.0 + rimRnd() * 1.1, '#224c48', winter || y > 12, (Math.abs(ax * 31 + k * 97)) | 0, false);
    }
  }
  const rimM = rimB.mesh(vista, park.mat, false, false);
  if (rimM) rimM.userData.noOcclude = true;

  state.lods = {
    lodCoreLake, vistaSakuraBay, vistaWetlandPond,
    lodCabin, lodWindmill, lodWorldTree, lodValleyRiver
  };
  return vista;
}

function syncVistaOccupancy(park, state) {
  const maskData = state.maskData;
  maskData.fill(0);
  if (park.openChunks instanceof Map) {
    for (const entry of park.openChunks.values()) {
      const ix = entry.cx + 4, iz = entry.cz + 6;
      if (ix >= 0 && ix < 9 && iz >= 0 && iz < 10) {
        maskData[(iz * 9 + ix) * 4] = 255;
      }
    }
  }
  let minCellZ = 1.0, maxCellZ = -1.0;
  if (park.cells && park.cells.size > 0) {
    let anchorK = Number.isFinite(park.centre) ? clamp(park.centre, -1, 5) : NaN;
    if (!park.cells.has(anchorK)) {
      for (const k of park.cells.keys()) {
        if (k >= -1 && k <= 5) { anchorK = k; break; }
      }
    }
    if (park.cells.has(anchorK)) {
      let kMin = anchorK, kMax = anchorK;
      while (kMin > -1 && park.cells.has(kMin - 1)) kMin--;
      while (kMax < 5 && park.cells.has(kMax + 1)) kMax++;
      minCellZ = -(kMax + 1) * 40.0;
      maxCellZ = -kMin * 40.0;
    }
    for (const k of park.cells.keys()) {
      if (k >= -1 && k <= 5) {
        const iz = (-k - 1) + 6;
        maskData[(iz * 9 + 4) * 4] = 255;
      }
    }
  }
  state.sharedMats.vistaShell.userData.uCellsZRange.value.set(minCellZ, maxCellZ);
  state.maskTex.needsUpdate = true;
  state.lastCellsSize = park.cells ? park.cells.size : 0;
  state.lastCellsCentre = park.centre;
}

function initOpenWorldState(park) {
  const root = new T.Group();
  root.name = 'OpenWorldRoot';
  if (park.outdoors) park.outdoors.add(root);
  else park.scene?.add(root);

  const maskData = new Uint8Array(9 * 10 * 4);
  const maskTex = new T.DataTexture(maskData, 9, 10, T.RGBAFormat, T.UnsignedByteType);
  maskTex.minFilter = T.NearestFilter;
  maskTex.magFilter = T.NearestFilter;
  maskTex.generateMipmaps = false;
  maskTex.needsUpdate = true;

  const sharedMats = {
    vistaShell: makeVistaShellMaterial(park, maskTex),
    ocean: makeOceanMaterial(park),
    river: makeRiverAndPondMaterial(park, 'river'),
    pond: makeRiverAndPondMaterial(park, 'pond'),
    wetland: makeRiverAndPondMaterial(park, 'wetland'),
    hotspring: makeRiverAndPondMaterial(park, 'hotspring')
  };
  if (park.season === 4) {
    sharedMats.ice = makeIceShelfMaterial(park);
  }

  const state = {
    root,
    sharedMats,
    maskData,
    maskTex,
    vistaGroup: null,
    lods: null,
    season: park.season,
    light: park.light,
    quality: park.quality,
    total: park.total,
    lastCx: NaN,
    lastCz: NaN,
    lastRadius: -1,
    lastFlying: false,
    lastTier: -1,
    lastLookCx: NaN,
    lastLookCz: NaN,
    lastCellsSize: -1,
    lastCellsCentre: NaN,
    keepSet: new Set(),
    buildQueue: []
  };
  state.vistaGroup = buildVistaShell(park, state);
  root.add(state.vistaGroup);
  park._openWorld = state;
  if (!(park.openChunks instanceof Map)) park.openChunks = new Map();
  return state;
}

// 围绕世界坐标 (refX, refZ) 流式加载/卸载 2D 开放世界区块（时间切片分帧建块、零裂缝、零泄漏、返回 changed 布尔值）
export function ensureOpenWorldChunks(park, refX = 0, refZ = 0, opts = _emptyOpts) {
  if (!park || (!park.outdoors && !park.scene)) return false;
  if (!(park.openChunks instanceof Map)) park.openChunks = new Map();

  let changed = false;
  let state = park._openWorld;
  const themeChanged = state && (
    state.season !== park.season ||
    state.light !== park.light ||
    state.quality !== park.quality ||
    (state.total >= 50) !== (park.total >= 50) ||
    (state.total >= 365) !== (park.total >= 365)
  );
  if (themeChanged || (state && !state.root.parent)) {
    disposeOpenWorldChunks(park);
    state = null;
    changed = true;
  }
  if (!state) {
    state = initOpenWorldState(park);
    changed = true;
  }

  const prof = park.getQualityProfile?.();
  const tier = prof ? prof.tier : (park.quality ?? 0);
  const activeFlight = !!park.flight?.active;
  const flying = activeFlight || !!park.skyPlace || !!opts.cinematic;
  const baseRadius = tier === 1 ? 1 : tier >= 3 ? 3 : 2;
  const maxTierRadius = tier === 1 ? 2 : 3;
  let radius = opts.radius !== undefined
    ? Math.min(maxTierRadius, opts.radius)
    : Math.min(maxTierRadius, baseRadius + (flying ? 1 : 0));
  if (activeFlight && Math.abs(refX) < 60 && refZ > -200) {
    radius = Math.min(radius, 2);
  }

  const cx0 = chunkIndexX(refX);
  const cz0 = chunkIndexZ(refZ);
  const lookAt = opts.lookAt || (opts.cinematic ? park.flight?.cinematic?._lastSample?.lookAt : null);
  let lookCx = NaN, lookCz = NaN;
  if (opts.cinematic && Array.isArray(lookAt) && Number.isFinite(lookAt[0]) && Number.isFinite(lookAt[2])) {
    const lcx = chunkIndexX(lookAt[0]), lcz = chunkIndexZ(lookAt[2]);
    if (lcx >= -4 && lcx <= 4 && lcz >= -6 && lcz <= 3 && !(lcx === 0 && lcz <= 0)) {
      lookCx = lcx; lookCz = lcz;
    }
  }

  const forceAll = !!opts.force;
  const isJumpTeleport = !forceAll && !opts.cinematic && !Number.isNaN(state.lastCx) &&
    (Math.abs(cx0 - state.lastCx) >= 2 || Math.abs(cz0 - state.lastCz) >= 2);
  const gridChanged = state.lastCx !== cx0 || state.lastCz !== cz0 ||
    state.lastRadius !== radius || state.lastFlying !== flying ||
    state.lastTier !== tier || state.lastLookCx !== lookCx || state.lastLookCz !== lookCz;

  if (!gridChanged && state.buildQueue.length === 0 && !forceAll) {
    return changed;
  }

  if (gridChanged || forceAll) {
    state.lastCx = cx0;
    state.lastCz = cz0;
    state.lastRadius = radius;
    state.lastFlying = flying;
    state.lastTier = tier;
    state.lastLookCx = lookCx;
    state.lastLookCz = lookCz;

    const keep = state.keepSet;
    keep.clear();
    const minCx = Math.max(-4, cx0 - radius), maxCx = Math.min(4, cx0 + radius);
    const minCz = Math.max(-6, cz0 - radius), maxCz = Math.min(3, cz0 + radius);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        // 中央核心列 cx=0 且 cz<=0（z <= +40）由 biome.js (park.cells) 绘制，绝不重叠！
        if (cx === 0 && cz <= 0) continue;
        keep.add(`${cx},${cz}`);
      }
    }
    if (!Number.isNaN(lookCx) && !Number.isNaN(lookCz)) {
      keep.add(`${lookCx},${lookCz}`);
    }

    // 卸载超出半径的区块并 100% 释放资源；飞行中裁隐藏远圈杂草与植被以稳控 DrawCall
    for (const [key, entry] of park.openChunks) {
      if (!keep.has(key)) {
        disposeGroup(entry.group);
        park.openChunks.delete(key);
        changed = true;
      } else {
        const distChunks = Math.max(Math.abs(entry.cx - cx0), Math.abs(entry.cz - cz0));
        if (entry.clutterMesh) entry.clutterMesh.visible = !flying || distChunks < 1;
        if (entry.vegMesh) entry.vegMesh.visible = !flying || (tier === 1 ? distChunks < 1 : distChunks < 2);
      }
    }

    // 按距离优先级排入待建队列（最近 3x3 优先，其次 lookAt 区块，再外圈区块）
    const queue = state.buildQueue;
    queue.length = 0;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        if (cx === 0 && cz <= 0) continue;
        const key = `${cx},${cz}`;
        if (!park.openChunks.has(key)) {
          const dx = cx - cx0, dz = cz - cz0;
          queue.push({ cx, cz, key, dist2: dx * dx + dz * dz, cheb: Math.max(Math.abs(dx), Math.abs(dz)) });
        }
      }
    }
    if (!Number.isNaN(lookCx) && !Number.isNaN(lookCz)) {
      const lKey = `${lookCx},${lookCz}`;
      if (!park.openChunks.has(lKey) && !queue.some(q => q.key === lKey)) {
        const dx = lookCx - cx0, dz = lookCz - cz0;
        queue.push({ cx: lookCx, cz: lookCz, key: lKey, dist2: Math.min(2.5, dx * dx + dz * dz), cheb: Math.max(Math.abs(dx), Math.abs(dz)) });
      }
    }
    queue.sort((a, b) => a.dist2 - b.dist2);
  }

  // 分帧时间切片构建：opts.force 时全量同步建完 keep 队列（零泄漏至稳态帧）；步行/运镜每帧 <= 1 块
  const queue = state.buildQueue;
  if (queue.length > 0) {
    let built = 0;
    const maxPerFrame = 1;
    let idx = 0;
    while (idx < queue.length) {
      const item = queue[idx];
      if (park.openChunks.has(item.key)) {
        queue.splice(idx, 1);
        continue;
      }
      const buildNow = forceAll || (isJumpTeleport && item.cheb <= 1);
      if (!buildNow && built >= maxPerFrame) {
        idx++;
        continue;
      }
      const entry = buildOpenWorldChunk(park, state, item.cx, item.cz);
      const cheb = Math.max(Math.abs(item.cx - cx0), Math.abs(item.cz - cz0));
      if (entry.clutterMesh) {
        entry.clutterMesh.visible = !flying || cheb < 1;
      }
      if (entry.vegMesh) {
        entry.vegMesh.visible = !flying || (tier === 1 ? cheb < 1 : cheb < 2);
      }
      state.root.add(entry.group);
      park.openChunks.set(item.key, entry);
      queue.splice(idx, 1);
      built++;
      changed = true;
    }
  }

  if (changed || state.lastCellsSize !== (park.cells?.size || 0) || state.lastCellsCentre !== park.centre) {
    syncVistaOccupancy(park, state);
  }

  return changed;
}

// 轻量逐帧更新（零堆分配，严格 < 0.05ms）
export function updateOpenWorld(park, t = 0, dt = 0.016) {
  const state = park?._openWorld;
  if (!state) return;

  const softVal = park.soft ? 1 : 0;
  const mats = state.sharedMats;
  if (mats) {
    if (mats.vistaShell) {
      const curCellsSize = park.cells ? park.cells.size : 0;
      if (curCellsSize !== state.lastCellsSize || park.centre !== state.lastCellsCentre) {
        syncVistaOccupancy(park, state);
      }
    }
    const bg = park.scene?.background;
    const fog = park.scene?.fog;
    const fogCol = fog?.color || bg;
    const fogDen = fog?.isFogExp2 ? fog.density : 0;
    if (mats.ocean) {
      mats.ocean.uniforms.softMode.value = softVal;
      if (bg) mats.ocean.uniforms.skyCol.value.copy(bg);
      if (fogCol) mats.ocean.uniforms.uFogColor.value.copy(fogCol);
      mats.ocean.uniforms.uFogDensity.value = fogDen;
    }
    if (mats.river) {
      mats.river.uniforms.softMode.value = softVal;
      if (bg) mats.river.uniforms.skyCol.value.copy(bg);
      if (fogCol) mats.river.uniforms.uFogColor.value.copy(fogCol);
      mats.river.uniforms.uFogDensity.value = fogDen;
    }
    if (mats.pond) {
      mats.pond.uniforms.softMode.value = softVal;
      if (bg) mats.pond.uniforms.skyCol.value.copy(bg);
      if (fogCol) mats.pond.uniforms.uFogColor.value.copy(fogCol);
      mats.pond.uniforms.uFogDensity.value = fogDen;
    }
    if (mats.wetland) {
      mats.wetland.uniforms.softMode.value = softVal;
      if (bg) mats.wetland.uniforms.skyCol.value.copy(bg);
      if (fogCol) mats.wetland.uniforms.uFogColor.value.copy(fogCol);
      mats.wetland.uniforms.uFogDensity.value = fogDen;
    }
    if (mats.hotspring) {
      mats.hotspring.uniforms.softMode.value = softVal;
      if (bg) mats.hotspring.uniforms.skyCol.value.copy(bg);
      if (fogCol) mats.hotspring.uniforms.uFogColor.value.copy(fogCol);
      mats.hotspring.uniforms.uFogDensity.value = fogDen;
    }
  }

  // 动态切换远景剪影，避免与已加载的精细核心地块或 2D 区块重叠
  const lods = state.lods;
  if (lods) {
    const hasK0 = park.cells?.has(0);
    const hasK1 = park.cells?.has(1);
    const hasK2 = park.cells?.has(2);
    lods.lodCabin.visible = !hasK0;
    lods.lodWindmill.visible = !hasK0;
    lods.lodValleyRiver.visible = park.total >= 50 && !hasK0;
    lods.lodCoreLake.visible = park.total >= 365 && !hasK1;
    lods.lodWorldTree.visible = !hasK2;
    lods.vistaSakuraBay.visible = !park.openChunks?.has('-1,-2');
    lods.vistaWetlandPond.visible = !park.openChunks?.has('0,1');
  }
}

// 100% 释放所有 2D 区块、远景宏壳、占用纹理与共享材质（0 泄漏）
export function disposeOpenWorldChunks(park) {
  if (!park) return;
  if (park.openChunks instanceof Map) {
    for (const entry of park.openChunks.values()) {
      if (entry?.group) disposeGroup(entry.group);
    }
    park.openChunks.clear();
  }
  const state = park._openWorld;
  if (state) {
    if (state.vistaGroup) disposeGroup(state.vistaGroup);
    if (state.root) disposeGroup(state.root);
    if (state.maskTex) state.maskTex.dispose();
    if (state.sharedMats) {
      for (const mat of Object.values(state.sharedMats)) {
        mat?.dispose?.();
      }
    }
    park._openWorld = null;
  }
}
