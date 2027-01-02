// SPDX-License-Identifier: MPL-2.0
import {sanctuaryZ} from './atlas.js';
import { cloudChain, chainIslets } from './outeranchors.js';
// Forestime v1.27 Hands-Free Auto-Cinematic Camera System (6 Scenic Routes).
// Pure-JS, zero-DOM, zero-Three.js-import module: works in pure Node unit tests AND drives park.camera in WebView2.
// 100% interruptible by any key, pointer drag, Esc, panel/map open, or break expiry; Reduce Motion (`soft`) uses calm static vista steps.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// Mirror of atlas.js track(s) & riverS(x) for deterministic fallback when running without live park terrain
function valleyTrack(s) {
  return 2.35 * Math.sin(0.112 * s) - 1.05 * Math.sin(0.055 * s) + 1.9 * Math.sin(0.035 * s);
}
function valleyRiverS(x) {
  return 21 + 2.6 * Math.sin((x - valleyTrack(21)) * 0.14) - 1.52 * Math.exp(-((x + 11) ** 2) / 36);
}

export const CINEMATIC_ROUTE_IDS = Object.freeze([
  'morning_mist',
  'worldtree_orbit',
  'river_fly',
  'sunset_chase',
  'cloud_sea',
  'week_forest'
]);

export const OPEN_WORLD_CINEMATIC_ROUTE_IDS = Object.freeze([
  'world_vista'
]);

export const ALL_CINEMATIC_ROUTE_IDS = Object.freeze([
  ...CINEMATIC_ROUTE_IDS,
  ...OPEN_WORLD_CINEMATIC_ROUTE_IDS
]);

export const CINEMATIC_ROUTES = Object.freeze([
  Object.freeze({ id: 'morning_mist',    label: '穿越晨雾',         durationSec: 26, desc: '沿晨雾林径轻掠茶亭、木屋与水镜花廊' }),
  Object.freeze({ id: 'worldtree_orbit', label: '环绕世界树',       durationSec: 28, desc: '360° 缓绕千年世界树圣殿与流金冠层' }),
  Object.freeze({ id: 'river_fly',       label: '沿河飞行',         durationSec: 26, desc: '自飞瀑深潭顺溪掠桥，一路滑向镜湖波光' }),
  Object.freeze({ id: 'sunset_chase',    label: '追逐落日',         durationSec: 28, desc: '掠过风车花海与天门绝壁，迎向群山暮色' }),
  Object.freeze({ id: 'cloud_sea',       label: '云海之旅',         durationSec: 30, desc: '登临云端浮岛与星穹云殿，穿行云海虹桥' }),
  Object.freeze({ id: 'week_forest',     label: '回顾本周工作林地', durationSec: 24, desc: '依本周真实种下的工作树木生成柔和回看' })
]);

export const OPEN_WORLD_CINEMATIC_ROUTES = Object.freeze([
  Object.freeze({ id: 'world_vista',     label: '山海全景巡游',     durationSec: 42, desc: '从晨曦山谷起飞，掠樱花湖、云海浮岛、古老遗迹、雪山温泉、深竹金秋、海滨灯塔与萤火湿地，沿溪归木屋' })
]);

export const ALL_CINEMATIC_ROUTES = Object.freeze([
  ...CINEMATIC_ROUTES,
  ...OPEN_WORLD_CINEMATIC_ROUTES
]);

// Catmull-Rom 3D vector spline interpolation (C1 continuous, clamped ends)
export function sampleCatmullRom(points, u) {
  if (!Array.isArray(points) || points.length === 0) return [0, 6, 0];
  if (points.length === 1) return [...points[0]];
  const n = points.length - 1;
  const scaled = clamp(u, 0, 1) * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const t = scaled - idx;
  const p0 = points[Math.max(0, idx - 1)];
  const p1 = points[idx];
  const p2 = points[Math.min(n, idx + 1)];
  const p3 = points[Math.min(n, idx + 2)];
  const t2 = t * t, t3 = t2 * t;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] = 0.5 * (
      (2 * p1[k]) +
      (-p0[k] + p2[k]) * t +
      (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
      (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
    );
  }
  return out;
}

function parseYMD(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const y = +ymd.slice(0, 4), m = +ymd.slice(5, 7), d = +ymd.slice(8, 10);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
}

function formatYMD(dt) {
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

function localMondayOf(ymd) {
  const dt = parseYMD(ymd);
  if (!dt) return null;
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return formatYMD(dt);
}

// Pure route keyframe builder (all 6 classic routes + v1.28 world_vista; deterministic and testable in pure Node)
export function buildCinematicRoute(routeId, context = {}) {
  const meta = ALL_CINEMATIC_ROUTES.find(r => r.id === routeId);
  if (!meta) return null;

  if (routeId === 'world_vista') {
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 山海全景巡游（按任意键或 Esc 结束）',
      keyframes: [
        { pos: [   2.0, 12.5,    2.0], lookAt: [ -16.0,  3.5,  -32.0], fov: 64, caption: '晨曦山谷起飞 · 溪桥与木屋' },
        { pos: [ -52.0, 18.0,  -34.0], lookAt: [ -74.0,  4.0,  -56.0], fov: 62, caption: '掠过樱花湖畔与拱桥轻舟' },
        { pos: [-108.0, 39.0,  -72.0], lookAt: [cloudChain.x, cloudChain.y, cloudChain.z], fov: 62, caption: '穿行云海浮岛链与世界树' },
        { pos: [-122.0, 31.0, -142.0], lookAt: [ -78.0, 15.0, -162.0], fov: 62, caption: '古老遗迹 · 藤蔓古塔与铭文石碑' },
        { pos: [  24.0, 36.0, -184.0], lookAt: [  64.0, 16.0, -152.0], fov: 64, caption: '飞越北境雪峰望向暖雪汤池' },
        { pos: [  96.0, 30.0, -138.0], lookAt: [  68.0, 12.0,  -84.0], fov: 60, caption: '雪山温泉 · 俯瞰幽深竹海与山海' },
        { pos: [ 114.0, 22.5,  -58.0], lookAt: [  88.0,  8.0,  -16.0], fov: 62, caption: '掠过深竹山泉与银杏金秋麦田' },
        { pos: [ 156.0, 21.5,   22.0], lookAt: [ 124.0,  7.0,   44.0], fov: 62, caption: '海滨小镇 · 红白灯塔与落日栈桥' },
        { pos: [  58.0, 22.0,   84.0], lookAt: [ -24.0,  2.5,   60.0], fov: 62, caption: '南岸海湾望向萤火湿地荷塘' },
        { pos: [ -42.0, 18.0,   56.0], lookAt: [ -32.0,  3.0,    4.0], fov: 62, caption: '萤火湿地 · 荷塘木栈望回山谷' },
        { pos: [  -4.0, 13.5,   -2.0], lookAt: [ -12.0,  3.5,  -42.0], fov: 60, caption: '沿溪归来 · 回到晨曦林间木屋' }
      ]
    };
  }

  if (routeId === 'morning_mist') {
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 穿越晨雾（按任意键或 Esc 结束）',
      keyframes: [
        { pos: [  1.5,  5.2,   2.0], lookAt: [  0.0,  2.6, -14.0], fov: 62, caption: '林径晨雾入口' },
        { pos: [  4.5,  6.5, -20.5], lookAt: [-10.0,  3.6, -32.0], fov: 60, caption: '溪桥与林间木屋' },
        { pos: [ 0, 22, -76], lookAt: [ 6, 4, -130], fov: 60, caption: '沿林径向北' },
        { pos: [  8.2,  7.4,  sanctuaryZ(-8.0)], lookAt: [ 16.8,  4.2, sanctuaryZ(-11.5)], fov: 60, caption: '东坡听风茶亭' },
        { pos: [-16.5,  7.8, sanctuaryZ(-26.0)], lookAt: [-36.0,  2.4, sanctuaryZ(-29.8)], fov: 58, caption: '绯樱水镜花廊' },
        { pos: [-26.0,  9.2, sanctuaryZ(-36.5)], lookAt: [-38.5,  1.6, sanctuaryZ(-29.8)], fov: 58, caption: '水镜晨曦倒影' }
      ]
    };
  }

  if (routeId === 'worldtree_orbit') {
    const cx = -38.0, cz = sanctuaryZ(-112);
    const keyframes = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const ang = -Math.PI * 0.72 + (i / steps) * Math.PI * 2;
      const r = 27.5 + Math.sin(i * 1.1) * 3.0;
      const y = 13.5 + Math.sin((i / steps) * Math.PI) * 11.5;
      keyframes.push({
        pos: [cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r],
        lookAt: [cx, 12.2 + (i / steps) * 2.5, cz],
        fov: 60,
        caption: i < 4 ? '千年世界树圣殿 · 盘根树心' : '千年世界树圣殿 · 流金冠层'
      });
    }
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 环绕世界树（按任意键或 Esc 结束）',
      keyframes
    };
  }

  if (routeId === 'river_fly') {
    const xs = [26.0, 17.5, 8.0, -1.5, -12.0, -23.5, -31.0];
    const ys = [10.6, 9.8, 6.4, 4.8, 5.0, 6.4, 6.8];
    const keyframes = xs.map((x, idx) => {
      const z = -valleyRiverS(x) + (idx >= 5 ? -26.0 * ((idx - 4) / 2) : 0);
      const nextX = xs[Math.min(xs.length - 1, idx + 1)] - (idx === xs.length - 1 ? 6 : 0);
      const nextZ = idx >= 4 ? -55.0 : -valleyRiverS(nextX);
      return {
        pos: [x, ys[idx], z + (idx === 0 ? -1.8 : 1.5)],
        lookAt: [idx >= 5 ? -29.0 : nextX, idx >= 5 ? 0.5 : 1.2, nextZ],
        fov: 62,
        caption: idx < 2 ? '溪畔林间浅滩' : idx < 5 ? '林间溪流木桥' : '镜湖远山倒影'
      };
    });
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 沿河飞行（按任意键或 Esc 结束）',
      keyframes
    };
  }

  if (routeId === 'sunset_chase') {
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 追逐落日（按任意键或 Esc 结束）',
      keyframes: [
        { pos: [ 23.0, 11.5, sanctuaryZ(-23.0,'meadow')], lookAt: [ 37.5,  8.5, sanctuaryZ(-39.8,'meadow')], fov: 62, caption: '风车花海暮色' },
        { pos: [ 25.5, 18.8, sanctuaryZ(-44.0,'meadow')], lookAt: [ 37.5,  9.2, sanctuaryZ(-39.8,'meadow')], fov: 62, caption: '东坡金辉山脊' },
        { pos: [ 45.0, 20.8, sanctuaryZ(-74.0)], lookAt: [ 37.0, 13.5, sanctuaryZ(-92.0)], fov: 60, caption: '天门绝壁 · 听云古钟' },
        { pos: [ 22.0, 22.0, sanctuaryZ(-96.0)], lookAt: [-16.0, 12.0, sanctuaryZ(-104.0)], fov: 62, caption: '晚霞掠过深谷' },
        { pos: [ -8.0, 16.5, sanctuaryZ(-74.0)], lookAt: [-38.5,  3.5, sanctuaryZ(-29.8)], fov: 60, caption: '落日水镜余晖' }
      ]
    };
  }

  if (routeId === 'cloud_sea') {
    return {
      ...meta,
      fallback: false,
      message: '自动运镜 · 云海之旅（按任意键或 Esc 结束）',
      keyframes: [
        { pos: [ -6.0, 22.0, sanctuaryZ(-24.0)], lookAt: [ -4.5, 29.0, sanctuaryZ(-42.0)], fov: 64, caption: '穿云升入云海' },
        { pos: [-16.5, 33.5, sanctuaryZ(-36.5)], lookAt: [ -4.5, 29.5, sanctuaryZ(-42.0)], fov: 62, caption: '云端古樱浮岛' },
        { pos: [  6.5, 36.5, sanctuaryZ(-51.5)], lookAt: [ 24.0, 40.0, sanctuaryZ(-66.0)], fov: 62, caption: '星光虹桥长廊' },
        { pos: [ 34.5, 44.5, sanctuaryZ(-58.0)], lookAt: [ 24.0, 40.5, sanctuaryZ(-66.0)], fov: 60, caption: '星穹云殿云巅' },
        { pos: [ 12.0, 46.0, sanctuaryZ(-78.0)], lookAt: [-20.0, 24.0, sanctuaryZ(-98.0)], fov: 64, caption: '云海俯览森时群峰' }
      ]
    };
  }

  // Route 6: 'week_forest' — Dynamically built from real weekly work trees, graceful fallback if empty!
  const today = parseYMD(context.today) ? context.today : formatYMD(new Date());
  const monday = localMondayOf(today) || today;
  const mapDays = Array.isArray(context.days) ? context.days : [];
  const weekDays = mapDays
    .filter(d => d && typeof d.day === 'string' && d.day >= monday && d.day <= today && (d.count > 0 || (d.trees && d.trees.length > 0)))
    .sort((a, b) => a.day.localeCompare(b.day));

  if (weekDays.length === 0) {
    // Graceful fallback when current week has 0 trees (never invents fake trees!)
    return {
      ...meta,
      durationSec: 18,
      fallback: true,
      weekTreeCount: 0,
      message: '本周暂未种下新树，已切换为林地入口与花海静赏运镜（按任意键或 Esc 结束）',
      keyframes: [
        { pos: [  0.0,  5.5,   3.5], lookAt: [  0.0,  2.2, -12.0], fov: 60, caption: '林地入口 · 静候新芽' },
        { pos: [  9.5,  7.2,  -9.0], lookAt: [ -6.0,  2.8, -28.0], fov: 60, caption: '木屋与林间小路' },
        { pos: [ 24.5,  8.5, -26.0], lookAt: [ 37.5,  5.2, -38.0], fov: 60, caption: '风车花海原野' }
      ]
    };
  }

  // Build gentle canopy-height sweep over real weekly work trees.
  // For giant 10,000-tree forests, sample bounded representative nearby day clusters instead of jumping to -17km raw averages!
  let totalWeekTrees = 0;
  let minDayS = Infinity;
  let maxDayS = -Infinity;
  const dayAnchors = [];
  for (let i = 0; i < weekDays.length; i++) {
    const row = weekDays[i];
    const trees = Array.isArray(row.trees) ? row.trees : [];
    const cnt = trees.length || row.count || 0;
    totalWeekTrees += cnt;
    const anchorS = Number.isFinite(row.s) ? row.s : (8 + i * 7.6);
    if (anchorS < minDayS) minDayS = anchorS;
    if (anchorS > maxDayS) maxDayS = anchorS;
    // Pick up to 12 representative trees closest to this day's trailhead anchorS
    const sample = trees.length <= 12
      ? trees
      : [...trees].sort((a, b) => Math.abs((Number.isFinite(a.z) ? -a.z : anchorS) - anchorS) - Math.abs((Number.isFinite(b.z) ? -b.z : anchorS) - anchorS)).slice(0, 12);
    const centerX = sample.length
      ? sample.reduce((acc, tr) => acc + (Number.isFinite(tr.x) ? tr.x : valleyTrack(anchorS)), 0) / sample.length
      : valleyTrack(anchorS);
    const centerZ = sample.length
      ? sample.reduce((acc, tr) => acc + (Number.isFinite(tr.z) ? tr.z : -anchorS), 0) / sample.length
      : -anchorS;
    dayAnchors.push({ row, trees, count: cnt, s: -centerZ, centerX, centerZ });
  }

  const keyframes = [];
  const BOUNDED_SPAN = 115;
  const span = maxDayS - minDayS;
  if (span > 140 || totalWeekTrees > 180) {
    // Bounded representative nearby clusters within [minDayS, minDayS + BOUNDED_SPAN]
    const nearTrees = [];
    for (const d of dayAnchors) {
      if (d.trees.length) {
        for (let j = 0; j < d.trees.length; j++) {
          const tr = d.trees[j];
          const ts = Number.isFinite(tr.s) ? tr.s : (Number.isFinite(tr.z) ? -tr.z : d.s);
          if (ts >= minDayS - 4 && ts <= minDayS + BOUNDED_SPAN) {
            nearTrees.push({ x: Number.isFinite(tr.x) ? tr.x : valleyTrack(ts), z: Number.isFinite(tr.z) ? tr.z : -ts, s: ts, day: d.row.day, dayCount: d.count });
          }
        }
      } else if (d.s <= minDayS + BOUNDED_SPAN) {
        nearTrees.push({ x: d.centerX, z: d.centerZ, s: d.s, day: d.row.day, dayCount: d.count });
      }
    }
    nearTrees.sort((a, b) => a.s - b.s);
    if (nearTrees.length > 0) {
      const slices = Math.min(nearTrees.length,5, Math.max(3, Math.ceil((nearTrees[nearTrees.length - 1].s - nearTrees[0].s) / 24)));
      const perSlice = Math.max(1, Math.floor(nearTrees.length / slices));
      for (let i = 0; i < slices; i++) {
        const start = i * perSlice;
        const end = i === slices - 1 ? nearTrees.length : Math.min(nearTrees.length, start + Math.min(perSlice, 12));
        const chunk = nearTrees.slice(start, Math.max(start + 1, end));
        const cx = chunk.reduce((acc, tr) => acc + tr.x, 0) / chunk.length;
        const cz = chunk.reduce((acc, tr) => acc + tr.z, 0) / chunk.length;
        const side = (i % 2 === 0 ? 1 : -1);
        keyframes.push({
          pos: [cx + side * 6.5, 6.2 + (i % 2) * 1.4, cz + 7.5],
          lookAt: [cx, 2.8, cz],
          fov: 60,
          caption: `${chunk[0].day} · 本周林地近景（共 ${totalWeekTrees} 棵）`
        });
      }
    }
  }
  if (keyframes.length === 0) {
    for (let i = 0; i < dayAnchors.length; i++) {
      const d = dayAnchors[i];
      const side = (i % 2 === 0 ? 1 : -1);
      keyframes.push({
        pos: [d.centerX + side * 6.5, 6.2 + (i % 2) * 1.4, d.centerZ + 7.5],
        lookAt: [d.centerX, 2.8, d.centerZ],
        fov: 60,
        caption: `${d.row.day} · ${d.count} 棵工作之树`
      });
    }
  }
  // If only 1 day this week, add a graceful gentle arc around that single day's grove
  if (keyframes.length === 1) {
    const kf = keyframes[0];
    keyframes.push({
      pos: [kf.lookAt[0] - 6.8, 7.6, kf.lookAt[2] + 4.8],
      lookAt: [...kf.lookAt],
      fov: 58,
      caption: kf.caption
    });
    keyframes.push({
      pos: [kf.lookAt[0] + 0.5, 9.2, kf.lookAt[2] - 6.5],
      lookAt: [...kf.lookAt],
      fov: 60,
      caption: kf.caption
    });
  }

  return {
    ...meta,
    durationSec: clamp(12 + keyframes.length * 4.5, 16, 32),
    fallback: false,
    weekTreeCount: totalWeekTrees,
    message: `自动运镜 · 回顾本周工作林地（共 ${totalWeekTrees} 棵树 · 按任意键或 Esc 结束）`,
    keyframes
  };
}

// Lightweight landmark exclusion cylinders/boxes keeping cinematic splines clear of solid structures
const CINEMATIC_AVOID_LANDMARKS = Object.freeze([
  Object.freeze({ id: 'hut',             type: 'box', x: -12.0, z:  -34.0, hx: 5.8, hz: 5.2, minY: 0,    maxY: 9.0 }),
  Object.freeze({ id: 'library',         type: 'box', x:  15.0, z:  -64.0, hx: 5.8, hz: 5.2, minY: 0,    maxY: 9.2 }),
  Object.freeze({ id: 'windmill',        type: 'cyl', x:  37.5, z: sanctuaryZ(-39.8,'meadow'), r:  8.6,          minY: 0,    maxY: 17.5 }),
  Object.freeze({ id: 'waterfall_cliff', type: 'cyl', x:  21.5, z: sanctuaryZ(-22.2), r:  6.0,          minY: 0,    maxY: 9.2 }),
  Object.freeze({ id: 'worldtree_trunk', type: 'cyl', x: -38.0, z: sanctuaryZ(-112.0), r:  4.2,          minY: 0,    maxY: 23.0 }),
  Object.freeze({ id: 'cliff_tower',     type: 'cyl', x:  37.0, z: sanctuaryZ(-92.0), r:  8.0,          minY: 0,    maxY: 20.0 }),
  Object.freeze({ id: 'skyisland',       type: 'cyl', x:  -4.5, z: sanctuaryZ(-42.0), r:  9.2,          minY: 22.5, maxY: 36.0 }),
  Object.freeze({ id: 'skybridge',       type: 'cyl', x:  24.0, z: sanctuaryZ(-66.0), r:  9.8,          minY: 34.0, maxY: 46.5 }),
  Object.freeze({ id: 'cloudchain',      type: 'cyl', x: cloudChain.x, z: cloudChain.z, r:  9.8,          minY: 28.5, maxY: 41.0 }),
  Object.freeze({ id: 'cloudchain_s1',   type: 'cyl', x: chainIslets[0].x, z: chainIslets[0].z, r:  6.2,          minY: 29.0, maxY: 41.0 }),
  Object.freeze({ id: 'cloudchain_s2',   type: 'cyl', x: chainIslets[1].x, z: chainIslets[1].z, r:  5.8,          minY: 25.0, maxY: 37.0 }),
  Object.freeze({ id: 'deepcavern',      type: 'cyl', x: -74.0, z:  -92.0, r: 12.0,          minY: 0,    maxY: 13.5 }),
  Object.freeze({ id: 'lighthouse',      type: 'cyl', x: 132.0, z:   17.5, r:  6.2,          minY: 0,    maxY: 22.5 }),
  Object.freeze({ id: 'ruinstower',      type: 'cyl', x: -96.0, z: -164.0, r:  6.8,          minY: 8.0,  maxY: 26.0 })
]);

function repelCinematicFromLandmarks(pos) {
  for (let i = 0; i < CINEMATIC_AVOID_LANDMARKS.length; i++) {
    const lm = CINEMATIC_AVOID_LANDMARKS[i];
    if (pos[1] < lm.minY || pos[1] > lm.maxY) continue;
    if (lm.type === 'box') {
      const dx = pos[0] - lm.x, dz = pos[2] - lm.z;
      if (Math.abs(dx) < lm.hx && Math.abs(dz) < lm.hz) {
        if (lm.maxY - pos[1] < 2.2) {
          pos[1] = lm.maxY + 0.6;
        } else {
          const px = lm.hx - Math.abs(dx), pz = lm.hz - Math.abs(dz);
          if (px < pz) pos[0] = lm.x + (dx >= 0 ? lm.hx + 0.4 : -(lm.hx + 0.4));
          else pos[2] = lm.z + (dz >= 0 ? lm.hz + 0.4 : -(lm.hz + 0.4));
        }
      }
    } else {
      const dx = pos[0] - lm.x, dz = pos[2] - lm.z;
      const dist = Math.hypot(dx, dz);
      if (dist < lm.r) {
        if (lm.maxY - pos[1] < 2.4) {
          pos[1] = lm.maxY + 0.6;
        } else {
          const inv = dist > 1e-4 ? 1 / dist : 0;
          const ux = dist > 1e-4 ? dx * inv : -1;
          const uz = dist > 1e-4 ? dz * inv : 0;
          pos[0] = lm.x + ux * (lm.r + 0.45);
          pos[2] = lm.z + uz * (lm.r + 0.45);
        }
      }
    }
  }
}

export class CinematicCamera {
  constructor(park = null) {
    this.park = park;
    this._active = false;
    this._route = null;
    this._posPts = null;
    this._lookPts = null;
    this._elapsed = 0;
    this._soft = false;
    this._softStepIndex = 0;
    this._softStepDur = 4.0;
    this._stopReason = null;
    this._lastSample = null;
  }

  get active() {
    return this._active;
  }

  get currentRoute() {
    return this._route ? this._route.id : null;
  }

  start(routeId, { soft = undefined, today = null, days = null, personalTour=false, project=false } = {}) {
    if (!ALL_CINEMATIC_ROUTE_IDS.includes(routeId)) {
      return { ok: false, routeId, fallback: false, message: '未知的自动运镜路线' };
    }
    const p = this.park;
    const useSoft = soft !== undefined ? !!soft : !!p?.soft;
    const resolvedToday = today || p?.atlas?.today || formatYMD(new Date());
    const resolvedDays = days || p?.map?.days || [];
    const built = buildCinematicRoute(routeId, { today: resolvedToday, days: resolvedDays });
    if(personalTour&&routeId==='week_forest'&&built?.fallback){
      // 只有全林真实余量才展示陶盆。木屋外停留几秒，结束后恢复原来的镜头。
      const showPot=!project&&p?.groveView?.enableGrowth&&p.groveView.getCarryState?.().visible;
      const x=valleyTrack(3.6)+2.25,y=this._sampleGroundY(x,-3.6);
      built.label=showPot?'静候新芽':'木屋窗前';
      built.message=(project?'这个项目本周还没有新树':'本周还没有新树')+' · 按任意键返回';
      built.durationSec=8;
      const target=showPot?[x,y+.32,-3.6]:[-11.1,3.55,-30];
      const caption=showPot?'下一棵树正在积累时光':'这一周，随自己的节奏就好';
      built.keyframes=(showPot?[[x-1.6,y+2.2,-1.4],[x-1.0,y+2.0,-1.9]]:
        [[-7,5.45,-21.5],[-8.6,4.8,-22.9]]).map(pos=>({pos,lookAt:target,fov:showPot?37:54,caption}));
    }else if(personalTour&&routeId==='week_forest'&&built){
      // 短航程首尾放缓，依次越过真实工作林段。只传日期、树数和空间点。
      built.label=project?'飞过本周项目':'飞过本周';
      built.message=built.label+' · '+built.weekTreeCount+' 棵 · 按任意键停下';
      built.durationSec=clamp(26+built.keyframes.length*2,32,42);
      const k=built.keyframes;
      for(const step of k){
        step.pos[1]+=3.6;step.pos[2]+=2.5;
        step.fov=57;
        // 锚定这一天最靠近镜头焦点的真实树。只保留世界坐标与树龄。
        const date=step.caption.slice(0,10);
        const row=resolvedDays.find(d=>d.day===date);
        let nearest=Infinity,point=null;
        for(const t of row?.trees||[]){
          const distance=(t.x-step.lookAt[0])**2+(t.z-step.lookAt[2])**2;
          if(distance<nearest){point=t;nearest=distance;}
        }
        if(point&&p?.camera?.position?.clone&&p.camera.projectionMatrix){
          step.tree=p.camera.position.clone().set(point.x,this._sampleGroundY(point.x,point.z)+1.75,point.z);
          const age=Math.round((parseYMD(resolvedToday)-parseYMD(date))/86400000);
          step.ageText=date.slice(5)+' · '+(age?'树龄 '+age+' 天':'今天新植');
        }
      }
      const first=k[0],last=k.at(-1);
      k.unshift({...first,pos:[first.pos[0],first.pos[1]+5,first.pos[2]+6]});
      k.push({...last,pos:[last.pos[0]+2,last.pos[1]+6,last.pos[2]+3]});
    }
    if (!built || !built.keyframes.length) {
      return { ok: false, routeId, fallback: false, message: '无法构建运镜路线' };
    }

    this._active = true;
    this._route = built;
    this._posPts = built.keyframes.map(k => k.pos);
    this._lookPts = built.keyframes.map(k => k.lookAt);
    this._elapsed = 0;
    this._soft = useSoft;
    this._softStepIndex = 0;
    this._stopReason = null;
    this._lastSample = null;

    // Immediately sample initial frame so camera snaps cleanly on t=0
    this.update(0);
    p?.events?.cinematic?.({
      active: true,
      routeId: built.id,
      label: built.label,
      fallback: !!built.fallback
    });
    p?.events?.notice?.(built.message);
    p?.markDirty?.();

    return {
      ok: true,
      routeId: built.id,
      label: built.label,
      fallback: !!built.fallback,
      duration: built.durationSec,
      stepCount: built.keyframes.length,
      message: built.message
    };
  }

  stop(reason = 'manual') {
    const wasActive = this._active;
    const prevId = this._route ? this._route.id : null;
    this._active = false;
    this._stopReason = reason;
    this._route = null;
    this._posPts = null;
    this._lookPts = null;
    this._lastSample = null;
    if (wasActive && this.park) {
      this.park.events?.cinematic?.({ active: false, routeId: null, reason, prevRouteId: prevId });
      if (reason === 'completed') {
        this.park.events?.notice?.('自动运镜已结束，随时可自由漫步');
      } else if (reason === 'manual' || reason === 'key' || reason === 'esc') {
        this.park.events?.notice?.('已退出自动运镜');
      }
      this.park.markDirty?.();
    }
    return { stopped: wasActive, prevRouteId: prevId, reason };
  }

  _sampleGroundY(x, z) {
    const p = this.park;
    if (p) {
      if (typeof p.groundHeight === 'function') {
        const h = p.groundHeight(x, z);
        if (Number.isFinite(h)) return h;
      }
      if (typeof p.walkHeight === 'function') {
        const h = p.walkHeight(x, z);
        if (Number.isFinite(h)) return h;
      }
    }
    return 0;
  }

  update(dt = 0) {
    if (!this._active || !this._route) return null;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const route = this._route;
    const kfs = route.keyframes;
    const useSoft = this._soft || !!this.park?.soft;

    this._elapsed += safeDt;

    let pos, lookAt, fov, caption, progress;

    if (useSoft) {
      const totalSoftDur = kfs.length * this._softStepDur;
      const idx = Math.floor(this._elapsed / this._softStepDur);
      if (idx >= kfs.length) {
        this.stop('completed');
        return null;
      }
      this._softStepIndex = idx;
      const kf = kfs[idx];
      pos = [...kf.pos];
      lookAt = [...kf.lookAt];
      fov = kf.fov || 60;
      caption = kf.caption || route.label;
      progress = clamp(this._elapsed / Math.max(0.1, totalSoftDur), 0, 1);
    } else {
      const dur = Math.max(4, route.durationSec || 24);
      progress = clamp(this._elapsed / dur, 0, 1);
      if (progress >= 1 && safeDt > 0) {
        this.stop('completed');
        return null;
      }
      const posPts = this._posPts || kfs.map(k => k.pos);
      const lookPts = this._lookPts || kfs.map(k => k.lookAt);
      pos = sampleCatmullRom(posPts, progress);
      lookAt = sampleCatmullRom(lookPts, progress);
      const segF = progress * (kfs.length - 1);
      const i0 = Math.min(kfs.length - 1, Math.floor(segF));
      const i1 = Math.min(kfs.length - 1, i0 + 1);
      fov = mix(kfs[i0].fov || 60, kfs[i1].fov || 60, segF - i0);
      const capIdx = Math.min(kfs.length - 1, Math.floor(progress * kfs.length));
      caption = kfs[capIdx].caption || route.label;
    }

    // Enforce terrain clearance & landmark cylinder/box repulsion so camera never dips underground or clips structures
    const minY = this._sampleGroundY(pos[0], pos[2]) + 1.85;
    if (pos[1] < minY) pos[1] = minY;
    repelCinematicFromLandmarks(pos);

    // Drive park.camera directly when attached to a live Three.js Forest instance
    const cam = this.park?.camera;
    if (cam && cam.position && typeof cam.lookAt === 'function') {
      cam.position.set(pos[0], pos[1], pos[2]);
      cam.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      if (Math.abs((cam.fov || 67) - fov) > 0.05) {
        cam.fov = fov;
        cam.updateProjectionMatrix?.();
      }
      cam.updateMatrixWorld?.();
      const target=kfs[useSoft?this._softStepIndex:Math.round(progress*(kfs.length-1))];
      if(target.tree&&this.park.groveView?.enableGrowth){
        const test=this._ndc||(this._ndc=target.tree.clone());
        test.copy(target.tree).project(cam);
        if(Math.abs(test.x)<.78&&Math.abs(test.y)<.72&&Math.abs(test.z)<=1)caption=target.ageText;
      }
    }

    this._lastSample = {
      active: true,
      routeId: route.id,
      label: route.label,
      caption,
      progress,
      elapsed: this._elapsed,
      duration: useSoft ? kfs.length * this._softStepDur : route.durationSec,
      pos,
      lookAt,
      fov,
      softStepIndex: this._softStepIndex
    };
    return this._lastSample;
  }

  getState() {
    const r = this._route;
    const useSoft = this._soft || !!this.park?.soft;
    const dur = r ? (useSoft ? r.keyframes.length * this._softStepDur : r.durationSec) : 0;
    return {
      active: this._active,
      routeId: r ? r.id : null,
      label: r ? r.label : '',
      caption: this._lastSample?.caption || (r ? r.label : ''),
      progress: r && dur > 0 ? clamp(this._elapsed / dur, 0, 1) : 0,
      elapsed: +this._elapsed.toFixed(3),
      duration: dur,
      softStepIndex: this._softStepIndex,
      stopReason: this._stopReason,
      fallback: !!r?.fallback
    };
  }

  dispose() {
    this.stop('dispose');
    this.park = null;
  }
}
