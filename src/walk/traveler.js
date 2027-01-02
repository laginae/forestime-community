// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {
  STYLE_OPTIONS, DEFAULT_TRAVELER_STYLE, EMOTE_IDS, EMOTE_META,
  parseTravelerStyle, serializeTravelerStyle, normalizeTravelerStyle, isDefaultTravelerStyle,
  computeGait, CharacterPhysics
} from './charphysics.js';

export {
  STYLE_OPTIONS, DEFAULT_TRAVELER_STYLE, EMOTE_IDS, EMOTE_META,
  parseTravelerStyle, serializeTravelerStyle, normalizeTravelerStyle, isDefaultTravelerStyle
};

// 以米为单位，脚底为原点，正面朝 -Z。所有衣饰、配饰与四类翅翼均由本地几何程序化生成。
// 严格保持 4×4×4 = 64 组外观索引与 Forest / Portrait 100% 一致，扩展风格仅本机生效。
export const looks = {
  hair: ['栗棕短发', '墨色高束', '银白侧分', '红茶短卷'],
  skin: ['暖白', '浅麦', '蜜棕', '深棕'],
  outfit: ['松林行装', '赤枫斗篷', '月湖长衫', '晨曦轻装']
};

const themes = [
  ['#1d615b', '#288772', '#143d43', '#e9b551', '#ffde91', '#2a3542', '#2b8275', '#a2cf82'],
  ['#902e36', '#c84a3c', '#531f30', '#eee2c5', '#ffc383', '#392838', '#c24439', '#ffb44d'],
  ['#354b88', '#5485b6', '#192947', '#79dacc', '#e3f6ef', '#1c293b', '#438ab7', '#ccebf2'],
  ['#e3c697', '#fff0c5', '#595740', '#b44724', '#f69b47', '#49544b', '#b77835', '#ffec94']
];
const leather = '#7c462d', brown = '#492927', ebony = '#292232', gilt = '#e8b64d', cream = '#ffe6af', brass = '#b37a39';
const honeyMetal = '#cc8836';
const tau = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
const color = c => (c?.isColor ? c : new T.Color(c));
const tint = (a, b, t) => color(a).clone().lerp(color(b), t);
const dim = (c, t) => color(c).clone().multiplyScalar(t);
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const tvec = a => new T.Vector3(...a);
const unitX = vec(1, 0, 0), unitZ = vec(0, 0, 1);
const _tmpWorld = new T.Vector3();
const _tmpLocal = new T.Vector3();
const _leafColorTmp = new T.Color();
const LEAF_SEASON_HEX = Object.freeze({ 1: '#ffb7d0', 2: '#7ed472', 3: '#f07c4a', 4: '#d8f0ff' });
const SCALE_ONLY_KEYS = new Set(['h', 'b']);
const NON_SCALE_KEYS = ['f', 'hr', 'os', 'sc', 'scc', 'cl', 'ht', 'bp', 'wg', 'wgc'];

function bone(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

class Form {
  constructor() { this.p = []; this.c = []; this.f = []; }
  v(p, c) {
    this.p.push(...p);
    this.c.push(...color(c).toArray());
    return this.c.length / 3 - 1;
  }
  bridge(a, b, loop = true) {
    for (let i = 0; i < a.length - (loop ? 0 : 1); i++) {
      const j = (i + 1) % a.length;
      this.f.push(a[i], b[i], a[j], a[j], b[i], b[j]);
    }
  }
  loft(rows, c, n = 14, shape = null) {
    let last;
    rows.forEach(([y, w, d, z = 0, x = 0, ink = c], k) => {
      const row = [];
      for (let i = 0; i < n; i++) {
        const a = i * tau / n, s = Math.sin(a), v = Math.cos(a);
        const p = [x + w * s, y, z - d * v];
        const col = shape?.(p, s, v, k, a) || ink;
        row.push(this.v(p, col));
      }
      if (last) this.bridge(last, row);
      last = row;
    });
  }
  egg(x, y, z, w, h, d, c, rot = null, n = 10, m = 7) {
    let last;
    const r = rot ? new T.Euler(...rot) : null;
    for (let j = 0; j <= m; j++) {
      const t = (j / m - 0.5) * Math.PI, sy = Math.sin(t), r2 = Math.max(0.002, Math.cos(t)), row = [];
      const shade = dim(c, 0.96 + 0.084 * sy);
      for (let i = 0; i < n; i++) {
        const a = i * tau / n;
        const p = vec(w * r2 * Math.sin(a), h * sy, -d * r2 * Math.cos(a));
        if (r) p.applyEuler(r);
        row.push(this.v([x + p.x, y + p.y, z + p.z], shade));
      }
      if (last) this.bridge(last, row);
      last = row;
    }
  }
  block(x, y, z, w, h, d, c, rot = null) {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const p = vec((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, (i & 4 ? 0.5 : -0.5) * d);
      if (rot) p.applyEuler(new T.Euler(...rot));
      pts.push([x + p.x, y + p.y, z + p.z]);
    }
    for (const [j, ids] of [[0.94, [0, 2, 3, 1]], [1, [4, 5, 7, 6]], [0.72, [0, 1, 5, 4]], [1.17, [2, 6, 7, 3]], [0.86, [0, 4, 6, 2]], [0.87, [1, 3, 7, 5]]]) {
      const [a, b, d2, e] = ids.map(i => this.v(pts[i], dim(c, j)));
      this.f.push(a, b, d2, a, d2, e);
    }
  }
  cable(points, radii, c, n = 6, flat = 1, axis = unitX) {
    let last, U = axis.clone();
    const path = points.map(tvec);
    path.forEach((p, k) => {
      const t = path[Math.min(k + 1, path.length - 1)].clone().sub(path[Math.max(k - 1, 0)]).normalize();
      U.addScaledVector(t, -U.dot(t));
      if (U.lengthSq() < 0.0001) U.crossVectors(t, Math.abs(t.z) < 0.9 ? unitZ : unitX);
      U.normalize();
      const V = vec().crossVectors(U, t).normalize(), r = Array.isArray(radii) ? radii[k] : radii;
      const row = [];
      for (let i = 0; i < n; i++) {
        const a = tau * i / n;
        const v = p.clone().addScaledVector(U, r * Math.cos(a)).addScaledVector(V, r * flat * Math.sin(a));
        row.push(this.v(v.toArray(), Array.isArray(c) ? c[k] : c));
      }
      if (last) this.bridge(last, row);
      last = row;
    });
  }
  finish(parent, mat, cast = true) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    geo.setIndex(this.f);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  }
}

function badge(b, x, y, z, r, s, base) {
  b.egg(x, y, z, r, r, 0.007, gilt, null, 16, 6);
  b.egg(x, y, z + s * 0.004, r * 0.835, r * 0.835, 0.006, base, null, 16, 6);
  b.egg(x, y, z + s * 0.009, r * 0.31, r * 0.58, 0.003, cream, [0, 0, -0.67 * s], 10, 5);
  b.cable([[x - 0.51 * s * r, y - r * 0.52, z + s * 0.012], [x + 0.32 * s * r, y + r * 0.27, z + s * 0.013]], 0.0016, base, 4);
}

// ============================================================================
// Head, Face Contour, Expressive Eyes (Blink + Gaze), Expanded Hair & 3 Hats
// ============================================================================

function buildHat(person, b) {
  const ht = person.style.ht;
  if (!ht) return;
  const [coat, fold, edge, collar] = person.palette;
  if (ht === 1) {
    // 遮阳草帽 (woven sunhat with silk ribbon band)
    const straw = '#dfc07c', strawDark = '#b89452';
    const bandCol = STYLE_OPTIONS.scarfColorHex[person.style.scc] || fold;
    b.loft([
      [0.118, 0.275, 0.275, 0.014, 0, strawDark],
      [0.125, 0.278, 0.278, 0.014, 0, straw],
      [0.132, 0.145, 0.152, 0.012, 0, straw],
      [0.138, 0.138, 0.146, 0.012, 0, bandCol],
      [0.162, 0.132, 0.140, 0.012, 0, bandCol],
      [0.168, 0.126, 0.134, 0.012, 0, straw],
      [0.214, 0.106, 0.114, 0.012, 0, straw],
      [0.228, 0.068, 0.072, 0.012, 0, tint(straw, cream, 0.22)],
      [0.232, 0.002, 0.002, 0.012, 0, tint(straw, cream, 0.28)]
    ], straw, 28, (p, s, v, k, a) => {
      if (k <= 1) p[1] += Math.sin(a * 4) * 0.008 - 0.006 * v;
      return null;
    });
    // Ribbon knot on side
    b.egg(0.138, 0.150, 0.04, 0.022, 0.018, 0.028, bandCol, [0, 0.2, 0.2], 8, 5);
    b.cable([[0.142, 0.148, 0.055], [0.165, 0.115, 0.095], [0.172, 0.072, 0.115]], [0.012, 0.014, 0.004], bandCol, 5);
  } else if (ht === 2) {
    // 软呢贝雷帽 (cozy tilted artist beret)
    const beretCol = STYLE_OPTIONS.scarfColorHex[person.style.scc] || coat;
    const beretTrim = tint(beretCol, edge, 0.35);
    b.loft([
      [0.108, 0.124, 0.134, 0.016, 0.010, beretTrim],
      [0.124, 0.132, 0.142, 0.018, 0.012, beretCol],
      [0.156, 0.166, 0.172, 0.024, 0.028, beretCol],
      [0.188, 0.158, 0.164, 0.026, 0.032, tint(beretCol, cream, 0.08)],
      [0.212, 0.102, 0.108, 0.024, 0.026, tint(beretCol, cream, 0.12)],
      [0.218, 0.004, 0.004, 0.022, 0.022, beretCol]
    ], beretCol, 24);
    b.cable([[0.022, 0.215, 0.022], [0.036, 0.236, 0.026]], [0.007, 0.005], beretTrim, 5);
    badge(b, -0.092, 0.145, -0.075, 0.018, -1, gilt);
  } else if (ht === 3) {
    // 竹编斗笠 (Eastern woven bamboo conical wanderer hat)
    const bamboo = '#c8a35a', bambooDark = '#8d6a32', lacquer = '#3b2820';
    b.loft([
      [0.094, 0.315, 0.315, 0.012, 0, lacquer],
      [0.102, 0.318, 0.318, 0.012, 0, bambooDark],
      [0.136, 0.246, 0.246, 0.012, 0, bamboo],
      [0.176, 0.168, 0.168, 0.012, 0, tint(bamboo, cream, 0.12)],
      [0.218, 0.088, 0.088, 0.012, 0, bamboo],
      [0.252, 0.028, 0.028, 0.012, 0, bambooDark],
      [0.264, 0.002, 0.002, 0.012, 0, lacquer]
    ], bamboo, 32, (p, s, v, k, a) => {
      if (k >= 1 && k <= 4) {
        const rib = 1 + 0.012 * Math.cos(a * 16);
        p[0] *= rib;
        p[2] = 0.012 + (p[2] - 0.012) * rib;
      }
      return null;
    });
    // Subtle chin cord & tassel knot
    for (const s of [-1, 1]) {
      b.cable([[s * 0.102, 0.102, -0.012], [s * 0.082, 0.012, -0.048], [s * 0.032, -0.098, -0.064], [0, -0.126, -0.068]], 0.0032, collar, 4);
    }
    b.egg(0, -0.135, -0.068, 0.009, 0.016, 0.009, gilt, null, 6, 4);
  }
}

function buildExpandedHair(person, b, base, gloss, deep, crownLift) {
  const hr = person.style.hr;
  if (hr === 1) {
    // 层次波波 (Layered Bob)
    for (let i = 0; i < 26; i++) {
      const a = tau * i / 26 + 0.05;
      const edge = Math.cos(a);
      if (edge > 0.56) continue;
      const puff = edge < 0 ? 1.10 : 1.04;
      const line = (q, r, y) => [Math.sin(q) * r * 0.94, y, 0.014 - Math.cos(q) * r];
      const len = edge < -0.2 ? 0.14 : 0.165;
      const strand = [
        line(a, 0.052, 0.158 + crownLift * 0.5),
        line(a, 0.126 * puff, 0.122),
        line(a, 0.148 * puff, 0.038),
        line(a, 0.136 * puff, -0.048),
        line(a, 0.114 * puff, -0.048 - len * 0.58)
      ];
      b.cable(strand, [0.024, 0.036, 0.034, 0.028, 0.005], tint(base, gloss, 0.06 + (i % 5) * 0.055), 8, 0.66, vec(Math.cos(a), 0, Math.sin(a)));
    }
    // Soft side-swept fringe
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const pts = [
        [0.025 + t * 0.03, 0.158, -0.02],
        [0.055 - t * 0.08, 0.134, -0.082],
        [0.068 - t * 0.14, 0.088, -0.126 + 0.03 * t],
        [0.062 - t * 0.15, 0.038, -0.124 + 0.04 * t]
      ];
      b.cable(pts, [0.018, 0.030, 0.024, 0.004], tint(base, gloss, 0.18 + 0.08 * Math.sin(i * 2.1)), 7, 0.68);
    }
  } else if (hr === 2) {
    // 飘逸长发 (Long Flowing waist-length hair on dynamic hairTail)
    for (let i = 0; i < 20; i++) {
      const a = tau * i / 20;
      if (Math.cos(a) > 0.48) continue;
      const line = (q, r, y) => [Math.sin(q) * r * 0.94, y, 0.015 - Math.cos(q) * r];
      b.cable([
        line(a, 0.055, 0.162),
        line(a, 0.128, 0.120),
        line(a, 0.146, 0.032),
        line(a, 0.134, -0.085)
      ], [0.024, 0.036, 0.033, 0.016], tint(base, gloss, 0.05 + (i % 4) * 0.06), 8, 0.66, vec(Math.cos(a), 0, Math.sin(a)));
    }
    for (const s of [-1, 1]) {
      b.cable([[s * 0.042, 0.146, -0.042], [s * 0.098, 0.092, -0.072], [s * 0.118, 0.010, -0.048], [s * 0.106, -0.105, -0.058]],
        [0.022, 0.034, 0.026, 0.006], tint(base, gloss, 0.16), 8, 0.66);
    }
    const tail = person.hairTail = bone(person.head, 0, 0.015, 0.112);
    const fall = new Form();
    for (let j = -3; j <= 3; j++) {
      const ox = j * 0.028, oz = Math.abs(j) * 0.008;
      fall.cable([
        [ox, 0.01, oz],
        [ox * 1.15, -0.11, 0.026 + oz],
        [ox * 1.24, -0.25, 0.042 + oz],
        [ox * 1.18, -0.39, 0.055 + oz],
        [ox * 1.05, -0.51 + Math.abs(j) * 0.016, 0.048 + oz]
      ], [0.026, 0.034, 0.032, 0.024, 0.004], tint(base, gloss, 0.04 * (j + 3)), 8, 0.65);
    }
    fall.finish(tail, person.mat);
  } else if (hr === 3) {
    // 高马尾 (High Ponytail with silk ribbon — tucked cleanly to nape height below brim when wearing a hat!)
    for (let i = 0; i < 18; i++) {
      const a = tau * i / 18;
      if (Math.cos(a) > 0.55) continue;
      const line = (q, r, y) => [Math.sin(q) * r * 0.93, y, 0.014 - Math.cos(q) * r];
      b.cable([line(a, 0.05, 0.162), line(a, 0.12, 0.11), line(a, 0.132, 0.025)],
        [0.022, 0.032, 0.018], tint(base, gloss, 0.07 + (i % 4) * 0.05), 7, 0.68);
    }
    const ribbonCol = STYLE_OPTIONS.scarfColorHex[person.style.scc] || person.palette[1];
    const hasHat = !!person.style.ht;
    const knotY = hasHat ? 0.036 : 0.172;
    const knotZ = hasHat ? 0.120 : 0.116;
    b.egg(0, knotY, knotZ, 0.040, 0.034, 0.040, ribbonCol, null, 10, 6);
    b.egg(0, knotY, knotZ + 0.012, 0.022, 0.020, 0.018, gilt, null, 8, 5);
    const tail = person.hairTail = bone(person.head, 0, knotY + 0.002, knotZ + 0.008);
    const fall = new Form();
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.017;
      fall.cable(hasHat ? [
        [a, 0, 0],
        [a * 1.15, -0.022, 0.046],
        [a * 1.38, -0.105, 0.088],
        [a * 1.30, -0.220, 0.102],
        [a * 1.08, -0.335, 0.095],
        [a * 0.88, -0.415 + Math.abs(j) * 0.014, 0.102]
      ] : [
        [a, 0, 0],
        [a * 1.2, 0.036, 0.058],
        [a * 1.45, -0.055, 0.122],
        [a * 1.35, -0.195, 0.138],
        [a * 1.1, -0.345, 0.125],
        [a * 0.9, -0.445 + Math.abs(j) * 0.014, 0.132]
      ], [0.022, 0.033, 0.030, 0.026, 0.018, 0.003], tint(base, gloss, 0.05 * (j + 2)), 8);
    }
    fall.finish(tail, person.mat);
  } else if (hr === 4) {
    // 文雅发髻 (Eastern Scholar Bun with jade hairpin & temple wisps)
    for (let i = 0; i < 18; i++) {
      const a = tau * i / 18;
      if (Math.cos(a) > 0.56) continue;
      const line = (q, r, y) => [Math.sin(q) * r * 0.92, y, 0.014 - Math.cos(q) * r];
      b.cable([line(a, 0.048, 0.160), line(a, 0.122, 0.112), line(a, 0.130, 0.018)],
        [0.022, 0.031, 0.016], tint(base, gloss, 0.06 + (i % 4) * 0.05), 7, 0.68);
    }
    // Sculpted chignon bun + gold crown band + jade hairpin (tuck crown bun cleanly when wearing a hat to avoid clipping)
    if (!person.style.ht) {
      b.egg(0, 0.194, 0.034, 0.064, 0.058, 0.064, base, null, 12, 8);
      b.egg(0, 0.172, 0.034, 0.058, 0.018, 0.058, gilt, null, 12, 5);
      b.cable([[-0.118, 0.196, 0.034], [0.122, 0.204, 0.034]], [0.005, 0.005], '#5fd4b2', 6);
      b.egg(0.128, 0.205, 0.034, 0.015, 0.015, 0.015, '#9cf5d9', null, 8, 5);
    }
    for (const s of [-1, 1]) {
      b.cable([[s * 0.056, 0.132, -0.046], [s * 0.102, 0.065, -0.068], [s * 0.095, -0.065, -0.058]],
        [0.016, 0.022, 0.004], tint(base, gloss, 0.16), 6, 0.66);
    }
    // Subtle trailing scholar ribbon behind bun (lowered to nape when wearing a hat!)
    const tail = person.hairTail = bone(person.head, 0, person.style.ht ? 0.042 : 0.165, person.style.ht ? 0.118 : 0.088);
    const rib = new Form();
    const ribCol = STYLE_OPTIONS.scarfColorHex[person.style.scc] || person.palette[3];
    for (const s of [-1, 1]) {
      rib.cable([[s * 0.016, 0, 0], [s * 0.034, -0.10, 0.04], [s * 0.046, -0.22, 0.06], [s * 0.038, -0.32, 0.075]],
        [0.010, 0.014, 0.015, 0.004], ribCol, 5, 0.35);
    }
    rib.finish(tail, person.mat, false);
  } else if (hr === 5) {
    // 温柔波浪 (Soft Waves)
    for (let i = 0; i < 24; i++) {
      const a = tau * i / 24 + 0.08;
      const edge = Math.cos(a);
      if (edge > 0.52) continue;
      const puff = 1.12;
      const line = (q, r, y) => [Math.sin(q) * r * 0.94, y, 0.014 - Math.cos(q) * r];
      const waveOff = 0.022 * Math.sin(i * 1.7);
      const strand = [
        line(a, 0.052, 0.160),
        line(a + waveOff, 0.128 * puff, 0.118),
        line(a - waveOff, 0.152 * puff, 0.032),
        line(a + waveOff, 0.144 * puff, -0.062),
        line(a - waveOff, 0.132 * puff, -0.155)
      ];
      const col = tint(base, gloss, 0.08 + (i % 5) * 0.058);
      b.cable(strand, [0.024, 0.038, 0.036, 0.030, 0.008], col, 8, 0.72, vec(Math.cos(a), 0, Math.sin(a)));
      if (i % 2 === 0) b.egg(...strand[3], 0.036, 0.042, 0.034, col, [0.2, a, 0.15], 7, 5);
    }
    const tail = person.hairTail = bone(person.head, 0, -0.012, 0.126);
    const fall = new Form();
    for (let i = 0; i < 9; i++) {
      const ang = i * 2.2;
      fall.egg(0.035 * Math.cos(ang), -0.028 * i, 0.026 + 0.012 * Math.sin(ang), 0.048, 0.044, 0.044,
        tint(base, gloss, 0.12 * (i % 3)), [0.24, ang, 0.2], 8, 5);
    }
    fall.finish(tail, person.mat);
  }
}

function portrait(person) {
  const { head, skin, hair, mat, style } = person;
  const b = new Form(), rose = tint(skin, '#b53534', 0.2), shadow = dim(skin, 0.71);
  const base = ['#482721', '#201e2c', '#d1cdc4', '#8a412c'][hair];
  const gloss = ['#814936', '#443747', '#fff1d5', '#c67441'][hair];
  const deep = dim(base, 0.54), brow = hair === 2 ? '#574442' : deep;

  // Face contour (soft / classic / refined)
  const fMode = style.f; // 0=soft, 1=classic, 2=refined
  const jawScale = fMode === 0 ? 1.045 : fMode === 2 ? 0.945 : 1.0;
  const cheekScale = fMode === 0 ? 1.035 : fMode === 2 ? 0.975 : 1.0;

  b.loft([
    [-0.129, 0.009 * jawScale, 0.019, -0.058, 0, shadow],
    [-0.123, 0.034 * jawScale, 0.044, -0.043],
    [-0.108, 0.059 * jawScale, 0.066, -0.023],
    [-0.078, 0.084 * jawScale, 0.085, -0.007],
    [-0.039, 0.097 * cheekScale, 0.099, -0.006],
    [-0.023, 0.101 * cheekScale, 0.103, -0.002],
    [-0.006, 0.103, 0.107, 0.003],
    [0.017, 0.104, 0.116, 0.003],
    [0.054, 0.103, 0.116, 0.006],
    [0.091, 0.09, 0.099, 0.008],
    [0.121, 0.06, 0.078, 0.013],
    [0.139, 0.019, 0.026, 0.012],
    [0.141, 0.001, 0.001, 0.012]
  ], skin, 32, (p, s, v, k) => {
    if (k === 4 && v > 0.35 && Math.abs(s) > 0.37) return rose;
    if (k === 6 && v > 0.6) return dim(skin, 0.89);
    if (k > 7) return dim(skin, 0.72);
  });

  // Nose & gentle warm smile
  b.loft([
    [-0.056, 0.009, 0.007, -0.1], [-0.052, 0.015, 0.012, -0.105], [-0.044, 0.013, 0.016, -0.11],
    [-0.036, 0.011, 0.014, -0.111], [-0.018, 0.007, 0.009, -0.106], [0.018, 0.012, 0.004, -0.109]
  ], skin, 10);
  b.cable([[-0.031, -0.072, -0.087], [-0.018, -0.076, -0.094], [0, -0.077, -0.096], [0.018, -0.076, -0.094], [0.031, -0.072, -0.087]],
    [0.0004, 0.0023, 0.0022, 0.0023, 0.0004], tint('#762e29', shadow, 0.12), 6);
  b.cable([[-0.018, -0.078, -0.092], [0, -0.08, -0.094], [0.018, -0.078, -0.092]], [0.001, 0.003, 0.001], rose);

  // Expressive eyes: sclera + upper/lower lashes (on blinkers) + live gaze iris nodes with dual specular catchlights!
  person.blinkers = [];
  person.eyeNodes = [];
  for (const s of [-1, 1]) {
    b.egg(0.101 * s, -0.029, 0.001, 0.019, 0.032, 0.021, skin, [0.18, 0, -s * 0.16]);
    b.egg(0.108 * s, -0.027, -0.011, 0.011, 0.02, 0.011, rose);
    b.egg(0.109 * s, -0.057, -0.007, 0.005, 0.006, 0.005, gilt);
    b.egg(0.111 * s, -0.068, -0.007, 0.004, 0.008, 0.004, person.palette[1]);

    const lid = bone(head, 0, -0.009, 0);
    person.blinkers.push(lid);

    const sclera = new Form();
    const profile = x => 0.004 - 0.11 * Math.sqrt(Math.max(0, 1 - (x / 0.106) ** 2));
    let last;
    const upper = [], lower = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, x = 0.016 + 0.051 * t, arch = Math.sin(t * Math.PI) ** 0.73, chin = 0.006 * t - 0.004;
      const z = profile(x) - 0.0022;
      const row = [];
      for (let j = 0; j <= 4; j++) {
        const f = j / 4;
        row.push(sclera.v([s * x, chin + arch * (f * 0.022 - 0.009), z - arch * Math.sin(Math.PI * f) * 0.004], '#fff3dd'));
      }
      if (last) sclera.bridge(last, row, false);
      last = row;
      upper.push([s * x, chin + arch * 0.013, z - 0.002]);
      lower.push([s * x, chin - arch * 0.009, z - 0.001]);
    }
    sclera.cable(upper, upper.map((_, i) => 0.0011 + 0.0018 * Math.sin(i * Math.PI / 12)), brow, 6, 1, vec(0, 1, 0));
    sclera.cable(lower, 0.0009, shadow, 5);
    sclera.finish(lid, mat, false);

    // Independent iris/pupil group for smooth gaze/eye-tracking + dual catchlights
    const irisPivot = bone(lid, 0.039 * s, 0.0005, -0.1055);
    const iris = new Form();
    const r = [0, -s * 0.37, 0];
    iris.egg(0.001 * s, 0.0003, 0.0007, 0.0108, 0.0120, 0.0035, '#241f25', r, 14);
    iris.egg(0, -0.0015, -0.0013, 0.0086, 0.0095, 0.0031, '#7a5236', r, 10);
    iris.egg(-0.0003 * s, 0.0015, -0.0025, 0.0066, 0.0078, 0.0030, '#1b191c', r, 9);
    // Primary warm specular catchlight + subtle secondary rim sparkle
    iris.egg(0.0032 - 0.0018 * s, 0.0045, -0.0055, 0.0030, 0.0033, 0.0019, '#fffde6', r, 8, 4);
    iris.egg(-0.0030 - 0.0008 * s, -0.0032, -0.0048, 0.0015, 0.0016, 0.0014, '#e6f6ff', r, 6, 4);
    iris.finish(irisPivot, mat, false);
    person.eyeNodes.push({ node: irisPivot, baseX: 0.039 * s, baseY: 0.0005, baseZ: -0.1055, s });

    b.cable([[s * 0.014, 0.015, -0.113], [s * 0.04, 0.022, -0.106], [s * 0.058, 0.0225, -0.097], [s * 0.074, 0.014, -0.08]],
      [0.0025, 0.0043, 0.0032, 0.0008], brow, 7, 1, vec(0, 1, 0));
    b.cable([[s * 0.016, -0.011, -0.107], [s * 0.033, -0.012, -0.103], [s * 0.051, -0.01, -0.095], [s * 0.065, -0.006, -0.083]],
      [0.0005, 0.0014, 0.0015, 0.0008], brow, 5);
  }

  // Base cranial hair cap
  const lengths = [0.118, 0.108, 0.098, 0.154];
  const crownLift = [0.012, 0.018, 0.014, 0.020][hair];
  let last;
  for (let i = 0; i < 10; i++) {
    const row = [];
    for (let j = 0; j < 36; j++) {
      const a = j * tau / 36, front = Math.cos(a), side = Math.sin(a);
      const start = (front > 0 ? -0.19 + 0.595 * Math.pow(front, 1.8) : -0.22 + front * 0.64);
      const t = mix(start, Math.PI / 2 - 0.001, i / 9), wide = Math.cos(t);
      const fullness = 1 + (front < 0 ? 0.085 : 0.045) * Math.sin(Math.max(0, t));
      const p = [0.118 * fullness * side * wide, 0.023 + (0.148 + crownLift) * Math.sin(t), 0.013 - 0.138 * fullness * front * wide];
      row.push(b.v(p, tint(deep, base, 0.18 + i * 0.088)));
    }
    if (last) b.bridge(last, row);
    last = row;
  }

  person.hairTail = null;
  if (style.hr > 0) {
    buildExpandedHair(person, b, base, gloss, deep, crownLift);
  } else {
    // 100% Legacy 4 hairstyles for exact 64-look parity
    for (let i = 0; i < 24; i++) {
      const a = tau * i / 24 + 0.06;
      const edge = Math.cos(a);
      const len = lengths[hair] + 0.026 * Math.cos(i * 4.1);
      const line = (q, r, y) => [Math.sin(q) * r * 0.925, y, 0.014 - Math.cos(q) * r];
      const dir = hair === 2 ? -1 : 1;
      const puff = edge < 0 ? 1.08 : 1.02;
      const strand = [
        line(a - 0.58 * dir, 0.054, 0.156 + crownLift * 0.6),
        line(a - 0.24 * dir, 0.118 * puff, 0.126 + crownLift * 0.35),
        line(a, 0.145 * puff, 0.056),
        line(a + 0.13 * dir, 0.139 * puff, edge > 0.38 ? 0.032 : -0.028),
        line(a + 0.22 * dir, 0.121 * puff, edge > 0.38 ? 0.034 + 0.012 * Math.cos(i * 5) : -0.028 - len * (0.24 + 0.54 * Math.max(0, -edge)))
      ];
      if (edge > 0.5) continue;
      const hairColor = tint(base, gloss, 0.05 + (i % 5) * 0.052);
      b.cable(strand, [0.026, 0.036, 0.032, 0.026, 0.003], hairColor, 8, 0.66, vec(Math.cos(a), 0, Math.sin(a)));
      if (hair === 3) b.egg(...strand[2], 0.043, 0.046, 0.040, hairColor, [i, 0, 0.27], 8, 5);
      if (hair === 0 && edge < -0.25 && i % 2 === 0) {
        b.cable([strand[2], strand[3], [strand[4][0] * 0.96, strand[4][1] - 0.018, strand[4][2] + 0.012]],
          [0.022, 0.025, 0.004], tint(deep, gloss, 0.26), 6, 0.68, vec(Math.cos(a), 0, Math.sin(a)));
      }
      if (hair === 2 && edge < -0.15 && i % 3 === 0) {
        b.cable([strand[1], [strand[2][0] - 0.018, strand[2][1] - 0.01, strand[2][2] + 0.012], [strand[4][0] - 0.026, strand[4][1] - 0.012, strand[4][2] + 0.006]],
          [0.020, 0.028, 0.004], tint(base, gloss, 0.36), 6, 0.64);
      }
    }
    for (let i = 0; i < 8; i++) {
      const t = i / 7, s = hair === 2 ? -1 : 1;
      const lock = tint(base, gloss, 0.19 + 0.095 * Math.cos(9 * i));
      const pts = [
        [s * (0.018 + t * 0.036), 0.160 + crownLift * 0.4, -0.019 + 0.022 * t],
        [s * (0.034 - t * 0.058), 0.138 + 0.015 * Math.sin(t * 3), -0.078],
        [s * (0.038 - t * 0.114), 0.102 + 0.025 * t, -0.127 + 0.043 * t * t],
        [s * (0.026 - t * 0.117), 0.069 + 0.024 * t, -0.132 + 0.056 * t * t],
        [s * (0.018 - t * 0.120), 0.024 + 0.041 * Math.sin(6 * t) ** 2, -0.121 + 0.056 * t * t]
      ];
      if (hair === 1) {
        for (let j = 0; j < pts.length; j++) {
          pts[j][0] = (0.080 - 0.172 * t) * [0.45, 0.75, 1, 1.07, 1.17][j];
          pts[j][1] += j === 4 ? 0.013 : 0.005;
        }
      }
      if (hair === 3) {
        b.egg(...pts[2], 0.047, 0.058, 0.045, lock, [0, 0.45, t], 9, 6);
        pts[4][1] -= 0.018;
      }
      b.cable(pts, [0.017, 0.032, 0.028, 0.021, 0.001], lock, 8, 0.69);
    }
    for (const s of [-1, 1]) {
      b.cable([[s * 0.048, 0.142, -0.038], [s * 0.091, 0.095, -0.072], [s * 0.114, 0.035, -0.048], [s * 0.099, -0.034, -0.054]],
        [0.024, 0.036, 0.021, 0.002], tint(base, gloss, 0.11), 8, 0.67);
    }
    if (hair === 1 || hair === 3) {
      const knot = hair === 1;
      const tuckHat = knot && !!style.ht;
      if (knot) {
        if (tuckHat) {
          b.egg(0, 0.038, 0.118, 0.042, 0.036, 0.040, gilt);
          b.egg(0, 0.038, 0.129, 0.022, 0.022, 0.016, person.palette[1]);
        } else {
          b.egg(0.004, 0.152, 0.094, 0.072, 0.065, 0.070, base);
          b.egg(0, 0.140, 0.132, 0.047, 0.041, 0.047, gilt);
          b.egg(0, 0.140, 0.144, 0.024, 0.024, 0.018, person.palette[1]);
        }
      }
      const tail = person.hairTail = bone(head, 0, knot ? (tuckHat ? 0.038 : 0.146) : -0.010, knot ? (tuckHat ? 0.126 : 0.138) : 0.124);
      const fall = new Form();
      if (knot) {
        for (let j = -2; j <= 2; j++) {
          const a = j * 0.015;
          fall.cable(tuckHat ? [
            [a, 0, 0], [a, -0.018, 0.040], [a * 1.24, -0.092, 0.076], [a, -0.175, 0.088], [a - 0.026, -0.262, 0.082], [a + 0.032, -0.312 + 0.012 * j, 0.088]
          ] : [
            [a, 0, 0], [a, 0.016, 0.046], [a * 1.32, -0.054, 0.096], [a, -0.150, 0.110], [a - 0.030, -0.252, 0.100], [a + 0.040, -0.304 + 0.013 * j, 0.108]
          ], [0.019, 0.028, 0.024, 0.022, 0.015, 0.002], tint(base, gloss, 0.035 * (j + 2)), 8);
        }
      } else {
        for (let i = 0; i < 8; i++) {
          const angle = i * 2.399;
          fall.egg(0.019 * Math.cos(angle), -0.023 * i, 0.023 + 0.011 * Math.sin(angle), 0.043, 0.046, 0.046, tint(base, gloss, 0.14 * (i % 3)), [0.28, angle, 0.25]);
        }
        fall.egg(0, -0.178, 0.030, 0.033, 0.019, 0.040, gilt);
        fall.cable([[0, -0.190, 0.031], [0, -0.216, 0.021], [-0.021, -0.268, 0.022]], [0.020, 0.030, 0.004], base);
      }
      fall.finish(tail, mat);
    }
  }

  buildHat(person, b);
  b.finish(head, mat);
}

// ============================================================================
// 4 Distinct Outfit Styles (classic, hanfu, casual, explorer) + Accessories
// ============================================================================

function wardrobe(p) {
  const [coat, fold, edge, collar, bright, pants] = p.palette;
  const { skin, mat, outfit, style } = p;
  const os = style.os; // 0=classic, 1=hanfu, 2=casual, 3=explorer
  const scarfCol = STYLE_OPTIONS.scarfColorHex[style.scc] || collar;
  const b = new Form();

  // Torso base silhouette tailored per outfit style
  const mainCloth = os === 1 ? tint(coat, cream, 0.18) : os === 2 ? tint(fold, cream, 0.24) : os === 3 ? tint(coat, '#64523b', 0.28) : coat;
  const trimCol = os === 1 ? bright : os === 2 ? edge : os === 3 ? leather : edge;

  b.egg(0, 0.006, 0, 0.144, 0.1, 0.102, pants);
  b.loft([
    [-0.008, 0.168, 0.113], [0.003, 0.176, 0.118], [0.114, 0.132, 0.095], [0.251, 0.16, 0.113, -0.006],
    [0.353, 0.184, 0.137, -0.009], [0.449, 0.214, 0.121], [0.491, 0.174, 0.108], [0.521, 0.103, 0.077], [0.531, 0.036, 0.05]
  ], mainCloth, 24, (q, s, v, i, a) => {
    if (i > 4) q[1] -= 0.035 * s * s;
    if (i < 4) q[2] += 0.004 * Math.cos(a * 8);
    if (os === 2 && v > 0.55 && Math.abs(s) < 0.34 && i >= 2 && i <= 6) return cream; // Casual open cardigan shirt front
  });
  b.loft([[0.48, 0.087, 0.079], [0.587, 0.063, 0.06], [0.677, 0.074, 0.075]], dim(skin, 0.78));

  // Collar + Front Lapel details by outfit style
  if (os === 1) {
    // 古风长袍：交领右衽与宽丝绸系带、玉佩
    b.loft([
      [0.515, 0.122, 0.098, -0.006], [0.552, 0.128, 0.104, -0.008], [0.576, 0.124, 0.100, -0.008]
    ], bright, 24, (q, s, v, i) => {
      if (v > 0.22 && i >= 1) q[1] -= 0.042 * v;
      return i === 1 ? gilt : bright;
    });
    // Cross-collar Y-lapel lines (交领右衽)
    b.cable([[-0.088, 0.51, -0.088], [-0.020, 0.42, -0.145], [0.062, 0.31, -0.136], [0.115, 0.15, -0.112]], 0.022, bright, 6, 0.36);
    b.cable([[-0.088, 0.51, -0.095], [-0.020, 0.42, -0.152], [0.062, 0.31, -0.143], [0.115, 0.15, -0.119]], 0.004, gilt, 5);
    b.cable([[0.086, 0.51, -0.088], [0.024, 0.43, -0.142], [-0.016, 0.39, -0.148]], 0.019, bright, 6, 0.36);
    // Broad silk sash & hanging celadon jade pendant
    b.loft([[0.032, 0.186, 0.138], [0.058, 0.178, 0.134], [0.112, 0.162, 0.124], [0.122, 0.156, 0.120]], fold, 24);
    b.loft([[0.068, 0.182, 0.137], [0.088, 0.175, 0.133]], gilt, 24);
    b.egg(0.055, 0.022, -0.146, 0.028, 0.042, 0.011, '#79e0c3', null, 10, 6);
    b.cable([[0.055, -0.018, -0.146], [0.062, -0.088, -0.148]], [0.008, 0.003], '#c6463b', 5);
  } else if (os === 2) {
    // 现代休闲服：舒适针织开衫、衬衫软领、编织腰带
    b.loft([
      [0.514, 0.112, 0.092, -0.006], [0.548, 0.118, 0.098, -0.008], [0.568, 0.110, 0.092, -0.006]
    ], cream, 24, (q, s, v, i) => {
      if (v > 0.25 && i >= 1) q[1] -= 0.022 * v;
      return cream;
    });
    for (const s of [-1, 1]) {
      b.cable([[s * 0.054, 0.04, -0.132], [s * 0.058, 0.24, -0.142], [s * 0.055, 0.43, -0.138], [s * 0.048, 0.52, -0.095]],
        0.018, tint(mainCloth, edge, 0.28), 6, 0.42);
    }
    for (let j = 0; j < 3; j++) b.egg(0.054, 0.14 + 0.09 * j, -0.148, 0.008, 0.008, 0.006, brown);
    b.loft([[0.030, 0.184, 0.136], [0.072, 0.170, 0.128]], leather, 24);
    b.block(0, 0.052, -0.138, 0.052, 0.040, 0.016, brass);
  } else if (os === 3) {
    // 探险服：多袋探险马甲、黄铜胸带与护肩垫
    b.loft([
      [0.515, 0.120, 0.096, -0.006], [0.554, 0.128, 0.102, -0.008], [0.578, 0.116, 0.094, -0.006]
    ], leather, 24, (q, s, v, i) => {
      if (v > 0.25 && i >= 1) q[1] -= 0.025 * v;
      return i === 2 ? brass : leather;
    });
    // Cross-chest expedition harness & utility chest pockets
    b.cable([[-0.145, 0.46, -0.085], [-0.045, 0.34, -0.152], [0.065, 0.21, -0.142], [0.145, 0.08, -0.105]], 0.026, leather, 7, 0.32);
    b.egg(-0.045, 0.34, -0.162, 0.024, 0.024, 0.012, brass, null, 10, 5);
    for (const s of [-1, 1]) {
      b.block(s * 0.098, 0.26, -0.132, 0.068, 0.084, 0.032, tint(mainCloth, brown, 0.35), [0.05, -s * 0.28, 0]);
      b.block(s * 0.098, 0.295, -0.142, 0.070, 0.024, 0.018, leather, [0.05, -s * 0.28, 0]);
      b.egg(s * 0.098, 0.282, -0.152, 0.008, 0.008, 0.006, gilt);
      // Reinforced shoulder pads
      b.egg(s * 0.215, 0.478, 0.008, 0.074, 0.038, 0.082, leather, [0, 0, -s * 0.32], 10, 6);
    }
    b.loft([[0.024, 0.194, 0.142], [0.088, 0.165, 0.125]], brown, 24);
    b.block(0, 0.061, -0.136, 0.086, 0.063, 0.022, brass);
  } else {
    // Classic Woodland (v1.24 100% legacy fidelity)
    b.loft([
      [0.515, 0.118, 0.095, -0.006], [0.548, 0.126, 0.102, -0.008], [0.572, 0.132, 0.106, -0.008], [0.586, 0.116, 0.094, -0.006]
    ], edge, 24, (q, s, v, i) => {
      if (v > 0.25 && i >= 1) q[1] -= 0.026 * v;
      if (v < -0.25 && i >= 1) q[1] += 0.016 * (-v);
      if (i === 2) return outfit === 3 ? collar : gilt;
      return i === 3 ? fold : edge;
    });
    const front = [[0.047, 0.125], [0.164, 0.106], [0.255, 0.13], [0.362, 0.151], [0.434, 0.141], [0.502, 0.098]];
    b.cable(front.map(([y, z]) => [0, y, -z]), 0.028, edge, 7, 0.32);
    b.cable(front.map(([y, z]) => [0.02, y, -z - 0.007]), 0.0028, gilt);
    for (let j = 0; j < 4; j++) b.egg(0, 0.151 + 0.067 * j, [-0.118, -0.128, -0.144, -0.167][j], 0.007, 0.009, 0.007, brass);
    for (const s of [-1, 1]) {
      const strap = [[0.119 * s, 0.04, -0.09], [0.126 * s, 0.149, -0.064], [0.132 * s, 0.28, -0.091], [0.139 * s, 0.42, -0.115],
        [0.121 * s, 0.462, -0.064], [0.131 * s, 0.513, -0.006], [0.131 * s, 0.47, 0.085], [0.114 * s, 0.359, 0.12], [0.112 * s, 0.164, 0.077]];
      b.cable(strap, 0.023, leather, 8, 0.264);
      b.cable(strap.map(([x, y, z]) => [x + s * 0.016, y, z - Math.sign(-z) * 0.003]), 0.0025, brass, 4);
      b.block(0.132 * s, 0.265, -0.094, 0.048, 0.044, 0.015, brass, [0.1, -s * 0.36, 0]);
      b.block(0.132 * s, 0.265, -0.102, 0.029, 0.024, 0.011, brown, [0.1, -s * 0.36, 0]);
    }
    b.loft([[0.024, 0.194, 0.142], [0.042, 0.191, 0.136], [0.083, 0.168, 0.127], [0.09, 0.163, 0.125]], brown, 24);
    b.loft([[0.033, 0.197, 0.143], [0.078, 0.171, 0.131]], leather, 24);
    b.block(0, 0.061, -0.133, 0.086, 0.063, 0.022, gilt);
    b.block(0, 0.061, -0.142, 0.064, 0.045, 0.012, brown);
    b.block(0.009, 0.061, -0.151, 0.048, 0.010, 0.008, gilt);
  }

  // Lower skirt / robe hem (adapted per outfit style; hanfu flows longer with graceful front/side slits)
  const hem = os === 1 ? -0.44 : os === 2 ? -0.06 : os === 3 ? -0.085 : [-0.112, -0.148, -0.188, -0.098][outfit];
  const hemW = os === 1 ? 0.265 : 0.228;
  const hemD = os === 1 ? 0.205 : 0.168;
  const skirt = new Form();
  skirt.loft([
    [hem, hemW, hemD], [hem + 0.015, hemW + 0.001, hemD + 0.002], [hem + 0.025, hemW - 0.002, hemD],
    [hem + 0.034, hemW - 0.006, hemD - 0.002], [-0.008, 0.210, 0.150], [0.061, 0.166, 0.117], [0.085, 0.157, 0.115]
  ], mainCloth, 36, (q, s, v, i, a) => {
    if (i < 4) {
      const slit = os === 1 ? Math.max(0, Math.abs(s)) ** 6 * 0.12 : 0;
      q[1] += Math.max(0, v) ** 9 * (os === 1 ? 0.14 : 0.082) + slit - 0.054 * Math.max(0, -v) + Math.cos(a * 8) * 0.007;
      q[2] += 0.011 * Math.sin(a * 11);
    }
    if (i === 0 || i === 3) return trimCol;
    if (i === 1 || i === 2) return os === 1 || outfit === 2 ? bright : honeyMetal;
    return tint(mainCloth, fold, 0.12 + 0.13 * Math.cos(8 * a));
  });
  const shape = skirt.finish(p.hips, mat);
  shape.geometry.boundingSphere = new T.Sphere(vec(), 0.78);
  p.hem = { mesh: shape, base: new Float32Array(skirt.p), attr: shape.geometry.getAttribute('position'), stamp: '' };

  // Backpack / Satchel / Flask (controlled by style.bp)
  p.satchel = null;
  p.flask = null;
  if (style.bp) {
    const satchel = p.satchel = bone(p.hips, 0.185, 0.058, 0.012);
    const sb = new Form();
    sb.block(0.004, -0.018, 0.002, 0.076, 0.100, 0.118, brown, [0.06, -0.14, -0.14]);
    sb.block(0.018, 0.002, 0, 0.062, 0.058, 0.122, leather, [0.08, -0.14, -0.18]);
    sb.block(0.046, -0.008, 0, 0.012, 0.042, 0.024, brass, [0, -0.14, -0.14]);
    sb.egg(0.049, -0.005, -0.002, 0.009, 0.012, 0.012, gilt);
    sb.finish(satchel, mat);

    const flask = p.flask = bone(p.hips, -0.202, 0.055, 0.104);
    const fb = new Form();
    fb.egg(0, -0.052, 0, 0.048, 0.076, 0.047, edge);
    fb.egg(0, -0.012, 0.002, 0.041, 0.043, 0.038, leather);
    fb.egg(0, 0.034, 0.001, 0.022, 0.018, 0.022, brass);
    fb.cable([[0.058, 0.008, -0.030], [0.018, 0.033, 0.005], [0, 0.001, 0.017]], 0.009, brown);
    fb.finish(flask, mat);

    // Back wing-pack / explorer pack
    b.block(0, 0.232, 0.152, 0.284, 0.304, 0.118, brown);
    b.egg(0, 0.239, 0.188, 0.154, 0.179, 0.062, leather, null, 16);
    b.block(0, 0.323, 0.225, 0.266, 0.088, 0.024, dim(leather, 1.24));
    for (const s of [-1, 1]) {
      b.block(s * 0.104, 0.252, 0.231, 0.026, 0.252, 0.021, brown);
      b.block(s * 0.104, 0.288, 0.244, 0.037, 0.052, 0.012, gilt);
      b.block(s * 0.104, 0.290, 0.251, 0.023, 0.029, 0.008, brown);
    }
    b.egg(0, 0.258, 0.236, 0.084, 0.098, 0.017, edge);
    badge(b, 0, 0.261, 0.257, 0.065, 1, edge);
    b.cable([[-0.159, 0.414, 0.188], [0.159, 0.414, 0.188]], 0.055, edge, 12, 1, unitZ);
    for (const s of [-1, 1]) {
      b.cable([[s * 0.09, 0.414, 0.188], [s * 0.108, 0.414, 0.188]], 0.056, brass, 12, 1, unitZ);
      b.egg(s * 0.159, 0.414, 0.188, 0.012, 0.056, 0.056, leather);
    }
  }

  // Independent Cloak / Cape (controlled by style.cl; Hanfu gets an Eastern cloud-collar silk shawl instead of Western buckled mantle!)
  p.cloakNode = null;
  if (style.cl) {
    if (os === 1) {
      // 古风长袍：轻盈云肩丝披（Eastern silk cloud-collar shawl, zero Western shoulder buckles）
      b.loft([
        [0.405, 0.295, 0.172], [0.422, 0.290, 0.168], [0.478, 0.264, 0.154],
        [0.518, 0.205, 0.132], [0.538, 0.132, 0.102]
      ], bright, 36, (q, s, v, i, a) => {
        if (i <= 1) q[1] += 0.022 * Math.cos(a * 4); // scalloped cloud-collar petals
        if (i === 0) return gilt;
        return i === 1 ? bright : tint(mainCloth, bright, 0.42);
      });
    } else {
      // Fitted shoulder mantle on torso (preserves legacy 64-look silhouette)
      b.loft([
        [0.306, 0.324, 0.192], [0.318, 0.323, 0.191], [0.332, 0.321, 0.190], [0.346, 0.318, 0.188], [0.414, 0.310, 0.184],
        [0.472, 0.294, 0.168], [0.505, 0.252, 0.152], [0.528, 0.186, 0.126], [0.539, 0.126, 0.100], [0.536, 0.088, 0.078]
      ], fold, 36, (q, s, v, i, a) => {
        if (i < 5) {
          q[1] += (0.028 * s * s - 0.036 * v ** 6 + 0.007 * Math.sin(8 * a)) * (i < 4 ? 1 : 0.62);
          if (v < -0.35) q[1] += 0.026 * ((-v - 0.35) / 0.65) * (i < 4 ? 1 : 0.45);
          q[1] -= (outfit === 1 ? 0.048 : outfit === 3 ? -0.040 : 0) * (i < 4 ? 1 : 0.3);
          q[2] += 0.007 * Math.cos(a * 9);
        }
        if (i === 0) return edge;
        if (i === 1 || i === 2) return outfit === 3 ? collar : gilt;
        return tint(mainCloth, fold, 0.28 + 0.25 * Math.cos(6 * a));
      });
      for (const s of [-1, 1]) {
        b.block(s * 0.21, 0.498, 0.015, 0.072, 0.016, 0.064, edge, [0, 0, -s * 0.34]);
        b.egg(s * 0.222, 0.504, 0.015, 0.011, 0.008, 0.011, gilt);
      }
    }

    // Dynamic flowing back cloak panel driven by CharacterPhysics secondary spring!
    // Clean monotonic Z ordering when bp=1: seamlessly joins upper shoulders above bedroll, arches convexly clear outside backpack badge (z>0.30)!
    const cloakNode = p.cloakNode = bone(p.body, 0, 0.48, style.bp ? 0.156 : 0.132);
    const cf = new Form();
    const cloakLen = os === 1 ? 0.90 : 0.64;
    // 衣摆与饰边共用曲面。用布褶改变光照，用两道窄织线代替整行渐变。
    const rows = [], seams = [0,.075,.21,.35,.50,.64,.76,.85,.91,.925,.938,.957,.97,.981,1];
    const weave = (u,f) => {
      const crest = Math.cos(u * 3.15 * Math.PI + .23*Math.sin(f*5));
      const flare = smooth(f);
      const halfW = mix(style.bp ? .205 : .175,os===1 ? .34 : .305,f) + .014*Math.sin(4*f);
      const zOff = style.bp ? .015 + .127*smooth(f/.18) + .051*f : .022 + .068*f;
      const bow = (style.bp ? .016 : .010)*(1-u*u);
      const pleat = (.003 + .011*flare)*crest + .004*Math.cos(16*u+f);
      const rise = (.072*u*u + .011*(1-crest) + .013*u)*flare;
      return [u*halfW, -cloakLen*f + rise, zOff + bow + pleat];
    };
    const baseCloth = os===1 ? mainCloth : fold;
    for (let j=0;j<seams.length;j++) {
      const f=seams[j], row=[];
      for(let k=-12;k<=12;k++){
        const u=k/12;
        const cloth=tint(baseCloth,mainCloth,.20+.18*Math.abs(u));
        const thread=j===9||j===12||Math.abs(k)===12;
        const ink=thread?tint(gilt,bright,.2):j===14?edge:dim(cloth,.89+.11*Math.cos(10*u));
        row.push(cf.v(weave(u,f),ink));
      }
      if(rows.length)cf.bridge(rows.at(-1),row,false);
      rows.push(row);
    }
    // 金线绣一枝嫩叶，随同一骨骼和衣褶转动，不增加绘制批次。
    const stitch=(u,f,col)=>{
      const q=weave(u,f);q[2]+=.004;return cf.v(q,col);
    };
    const stem=(u,f)=>[stitch(u-.017,f,gilt),stitch(u+.017,f,gilt)];
    let pair=stem(0,.387);
    for(let j=1;j<=10;j++){
      const next=stem(.016*Math.sin(j*Math.PI/5),.387+j*.027);
      cf.bridge(pair,next,false);pair=next;
    }
    for(const [side,top] of [[-1,.50],[1,.45],[-1,.60],[1,.56]]){
      let last=null;
      for(let j=0;j<=10;j++){
        const t=j/10,w=.035*Math.sin(Math.PI*t),u=side*(.009+.23*t),f=top-.091*t;
        const leaf=[stitch(u,f-w,bright),stitch(u,f,gilt),stitch(u,f+w,tint(gilt,baseCloth,.35))];
        if(last)cf.bridge(last,leaf,false);
        last=leaf;
      }
    }
    cf.finish(cloakNode, mat, false);
  }

  // Independent Scarf wrap (controlled by style.sc & style.scc)
  if (style.sc) {
    for (let i = 0; i < 3; i++) {
      const path = [];
      for (let j = 0; j <= 30; j++) {
        const a = j * tau / 30 + Math.PI;
        path.push([
          (0.115 + i * 0.012) * Math.sin(a),
          0.574 - 0.027 * i - 0.052 * Math.max(0, Math.cos(a)) + 0.009 * Math.sin(a + i * 2),
          -0.026 - (0.114 + i * 0.019) * Math.cos(a)
        ]);
      }
      b.cable(path, 0.032, tint(scarfCol, bright, 0.06 + i * 0.13), 8, 0.918, vec(0, 1, 0));
    }
    badge(b, 0, 0.395, -0.189, 0.040, -1, edge);
  }

  // Seasonal subtle lapel pin (updated color dynamically in update() when season changes)
  const pinMat = p.seasonPinMat = new T.MeshBasicMaterial({ color: '#ffadc9' });
  const pin = p.seasonPin = new T.Mesh(new T.OctahedronGeometry(0.018, 0), pinMat);
  pin.position.set(-0.082, 0.442, -0.155);
  pin.scale.set(0.85, 1.15, 0.55);
  pin.visible = !style.isDefault;
  p.body.add(pin);

  b.finish(p.body, mat);
}

function arms(p, s) {
  const [coat, fold, edge, collar, bright] = p.palette;
  const os = p.style.os;
  const mainCloth = os === 1 ? tint(coat, cream, 0.18) : os === 2 ? tint(fold, cream, 0.24) : os === 3 ? tint(coat, '#64523b', 0.28) : coat;
  const arm = bone(p.body, 0.205 * s, 0.446, 0), elbow = bone(arm, 0, -0.292, 0.001);
  const b = new Form(), f = new Form();

  b.loft([
    [-0.336, 0.007, 0.017], [-0.313, 0.048, 0.054], [-0.288, 0.056, 0.06], [-0.24, 0.052, 0.054],
    [-0.194, 0.070, 0.070], [-0.073, 0.076, 0.084], [0, 0.070, 0.074], [0.048, 0.042, 0.05], [0.063, 0.018, 0.013], [0.068, 0.001, 0.001]
  ], os === 3 ? cream : mainCloth);
  b.loft([[-0.236, 0.063, 0.062], [-0.218, 0.071, 0.072], [-0.196, 0.075, 0.077]], fold);
  b.loft([[-0.197, 0.074, 0.076], [-0.184, 0.076, 0.078]], p.outfit === 1 ? collar : brass);
  b.finish(arm, p.mat);

  // Forearm sleeve customized per outfit style
  const foreCol = os === 1 ? mainCloth : os === 2 ? tint(mainCloth, cream, 0.12) : os === 3 ? p.skin : edge;
  f.loft([[-0.279, 0.028, 0.030], [-0.226, 0.044, 0.044], [-0.177, 0.045, 0.047], [-0.108, 0.058, 0.061], [-0.048, 0.061, 0.063], [0.012, 0.045, 0.047]], foreCol);
  if (os === 0 || os === 3) {
    f.loft([[-0.262, 0.042, 0.042], [-0.242, 0.049, 0.049], [-0.228, 0.046, 0.046]], p.outfit === 2 ? bright : fold);
    f.loft([[-0.240, 0.046, 0.046], [-0.226, 0.048, 0.048]], gilt);
    f.loft([[-0.224, 0.044, 0.044], [-0.087, 0.062, 0.063], [-0.070, 0.066, 0.069]], leather);
    for (let i = 0; i < 2; i++) {
      const y = i ? -0.218 : -0.095, r = i ? 0.052 : 0.066;
      f.loft([[y - 0.014, r, r], [y + 0.013, r, r]], brown);
      f.egg(s * r, y, 0.001, 0.005, 0.009, 0.008, gilt);
    }
    f.cable([[s * 0.048, -0.205, 0.005], [s * 0.062, -0.115, 0.007]], 0.003, gilt, 5);
  } else {
    f.loft([[-0.258, 0.050, 0.050], [-0.232, 0.054, 0.054]], os === 1 ? bright : edge);
  }

  // Sculpted hand & fingers (gloved in classic/explorer, natural warm skin in hanfu/casual)
  const palmCol = (os === 1 || os === 2) ? p.skin : brown;
  f.egg(0, -0.304, -0.005, 0.032, 0.066, 0.049, palmCol);
  for (let j = 0; j < 4; j++) {
    const z = (j - 1.5) * 0.018, L = [0.048, 0.056, 0.053, 0.04][j];
    const x = s * 0.009;
    f.cable([[x, -0.318, z], [x, -0.343, z], [-s * 0.005, -0.32 - L, z], [-s * 0.021, -0.322 - L, z - 0.002]],
      [0.011, 0.011, 0.009, 0.005], [palmCol, palmCol, p.skin, p.skin], 7);
  }
  f.cable([[0, -0.29, -0.035], [-s * 0.014, -0.31, -0.054], [-s * 0.026, -0.341, -0.047]],
    [0.018, 0.016, 0.008], [palmCol, palmCol, p.skin], 7);
  f.finish(elbow, p.mat);

  // Flowing Hanfu Wide Sleeve (graceful draped Eastern silk sleeve driven by secondary spring physics!)
  let sleeveNode = null;
  if (os === 1) {
    sleeveNode = bone(elbow, 0, -0.09, 0.02);
    const sf = new Form();
    const sRows = [];
    for (let j = 0; j <= 7; j++) {
      const u = j / 7;
      const w = mix(0.068, 0.165, u);
      const drop = -0.36 * u;
      const zBack = 0.025 + 0.18 * u;
      const row = [
        sf.v([-w * 0.52, drop, zBack - w * 0.42], j >= 6 ? bright : tint(mainCloth, cream, 0.12 * u)),
        sf.v([0, drop - 0.026 * u, zBack + 0.025], j === 7 ? gilt : tint(mainCloth, fold, 0.20)),
        sf.v([w * 0.52, drop, zBack - w * 0.42], j >= 6 ? bright : tint(mainCloth, cream, 0.12 * u))
      ];
      if (sRows.length) sf.bridge(sRows[sRows.length - 1], row, false);
      sRows.push(row);
    }
    sf.finish(sleeveNode, p.mat, false);
  }
  return { arm, elbow, sleeveNode };
}

function legs(p, s) {
  const [, , , , bright, pants] = p.palette;
  const os = p.style.os;
  const leg = bone(p.hips, s * 0.096, 0, 0), knee = bone(leg, 0, -0.424, 0), ankle = bone(knee, 0, -0.411, 0);
  const b = new Form(), calf = new Form(), shoe = new Form();
  const pantCol = os === 2 ? '#34475a' : os === 3 ? '#56473a' : pants;

  b.loft([
    [-0.466, 0.024, 0.022], [-0.428, 0.059, 0.061], [-0.379, 0.064, 0.065], [-0.336, 0.068, 0.066], [-0.264, 0.083, 0.082],
    [-0.161, 0.079, 0.085], [-0.092, 0.066, 0.071], [-0.044, 0.054, 0.048], [0.024, 0.042, 0.044]
  ], pantCol, 14, (v, s2, c, k, a) => {
    if (k > 2 && k < 6) v[2] += 0.006 * Math.cos(a * 5);
  });
  b.loft([[-0.392, 0.068, 0.071], [-0.379, 0.071, 0.073], [-0.369, 0.065, 0.068]], os === 3 ? leather : dim(pantCol, 1.42));
  b.cable([[s * 0.064, -0.358, 0], [s * 0.086, -0.218, 0.002], [s * 0.091, -0.132, 0.005]], 0.004, dim(pantCol, 1.46));
  b.finish(leg, p.mat);

  calf.loft([
    [-0.423, 0.032, 0.039], [-0.254, 0.047, 0.048, 0.008], [-0.161, 0.052, 0.061, 0.008],
    [-0.102, 0.064, 0.067, 0.005], [-0.044, 0.057, 0.059], [0, 0.057, 0.056], [0.037, 0.041, 0.046]
  ], pantCol);
  const bootShaft = os === 1 ? ebony : leather;
  calf.loft([
    [-0.432, 0.056, 0.067], [-0.394, 0.056, 0.064], [-0.363, 0.047, 0.053], [-0.258, 0.059, 0.065, 0.014],
    [-0.189, 0.074, 0.082, 0.015], [-0.146, 0.077, 0.085, 0.011]
  ], bootShaft);
  calf.loft([[-0.187, 0.080, 0.085, 0.016], [-0.143, 0.084, 0.092, 0.011]], brown);
  calf.loft([[-0.15, 0.085, 0.093, 0.011], [-0.141, 0.085, 0.093, 0.011]], brass);
  calf.block(s * 0.080, -0.163, 0.011, 0.009, 0.030, 0.036, gilt);
  for (let i = 0; i < 4; i++) {
    const y = -0.224 - 0.031 * i;
    calf.cable([[-0.022, y - 0.008, -0.054], [0, y, -0.061], [0.022, y + 0.008, -0.054]], 0.004, honeyMetal, 4);
  }
  calf.finish(knee, p.mat);

  // Flat-grounded boot sole (y = -0.116 below ankle -> 0.000 at world floor!)
  shoe.loft([
    [-0.116, 0.063, 0.134, -0.066], [-0.113, 0.072, 0.144, -0.067], [-0.092, 0.072, 0.144, -0.067], [-0.080, 0.069, 0.141, -0.067]
  ], ebony, 18);
  shoe.loft([[-0.084, 0.071, 0.143, -0.067], [-0.078, 0.070, 0.141, -0.067]], dim(leather, 0.78), 16);
  shoe.block(0, -0.102, 0.032, 0.108, 0.028, 0.072, ebony);
  shoe.loft([[-0.079, 0.070, 0.138, -0.066], [-0.056, 0.070, 0.138, -0.065], [-0.032, 0.069, 0.116, -0.047], [-0.004, 0.060, 0.082, -0.011], [0.034, 0.054, 0.065, 0]],
    os === 1 ? '#362d38' : brown, 16);
  shoe.egg(0, -0.066, -0.166, 0.058, 0.026, 0.042, dim(brown, 0.88), null, 10, 5);
  shoe.loft([[-0.014, 0.065, 0.082, -0.006], [0.014, 0.064, 0.071, 0]], leather);
  shoe.block(s * 0.062, 0.002, 0.013, 0.011, 0.018, 0.032, p.outfit === 2 ? bright : gilt);
  shoe.finish(ankle, p.mat);
  return { leg, knee, ankle };
}

// ============================================================================
// 4 Wing Silhouettes (feathered, crystal_leaf, crane_plume, starlight_ribbon)
// ============================================================================

function sail(p, s) {
  const wing = bone(p.yoke, s * 0.098, 0, 0.020);
  const [, , rawEdge, , rawBright, , rawWingColor, rawApex] = p.palette;
  const wgc = STYLE_OPTIONS.wingColorPalettes[p.style.wgc];
  const wingColor = wgc ? wgc[0] : rawWingColor;
  const apex = wgc ? wgc[1] : rawApex;
  const bright = wgc ? wgc[2] : rawBright;
  const edge = wgc ? dim(wgc[0], 0.56) : rawEdge;
  const wg = p.style.wg; // 0=feathered, 1=crystal_leaf, 2=crane_plume, 3=starlight_ribbon
  const P = (x, y, z) => [x * s, y, z];

  function membrane(u, t) {
    const arc = Math.sin(Math.PI * u);
    const chord = 0.591 * (1 - u ** 2.9) + 0.59 * arc + 0.024;
    return P(
      0.019 + 2.237 * u + 0.128 * t * arc,
      0.065 + 0.114 * arc + 0.327 * u * u + ((0.069 * arc - 0.179) * t - 0.082 * t * t) * (1 - 0.99 * u ** 8),
      -0.287 * arc - 0.068 + 0.38 * u ** 3 + chord * t
    );
  }
  const midPivot = membrane(0.40, 0);
  const tipPivot = membrane(0.72, 0);
  const mid = bone(wing, midPivot[0], midPivot[1], midPivot[2]);
  const tip = bone(mid, tipPivot[0] - midPivot[0], tipPivot[1] - midPivot[1], tipPivot[2] - midPivot[2]);
  const toLocal = (pt, orig) => [pt[0] - orig[0], pt[1] - orig[1], pt[2] - orig[2]];

  if (wg === 3) {
    // 星光丝带翼 (Ethereal Starlight Ribbon Wings — rich jewel-toned celestial silk + thin golden filigree & starlight nodes!)
    const segDefs = [
      { host: wing, origin: [0, 0, 0], u0: 0, u1: 0.42 },
      { host: mid, origin: midPivot, u0: 0.39, u1: 0.74 },
      { host: tip, origin: tipPivot, u0: 0.71, u1: 1.0 }
    ];
    const silkDeep = tint(wingColor, '#1d3266', 0.48);
    const silkMid = tint(wingColor, '#4f88d6', 0.35);
    const silkEdge = tint(apex, '#d9c2ff', 0.35);
    for (const seg of segDefs) {
      const b = new Form(), halo = new Form(), orig = seg.origin;
      for (const band of [0, 1]) {
        const rows = [];
        const edgeLine = [];
        for (let j = 0; j <= 10; j++) {
          const u = mix(seg.u0, seg.u1, j / 10);
          const t0 = band === 0 ? 0.04 : 0.46;
          const t1 = band === 0 ? 0.32 : 0.82;
          const pA = toLocal(membrane(u, t0), orig);
          const pM = toLocal(membrane(u, (t0 + t1) * 0.5), orig);
          const pB = toLocal(membrane(u, t1), orig);
          const waveY = 0.055 * Math.sin(u * Math.PI * 2 + band * 1.1);
          pA[1] += waveY; pM[1] += waveY + 0.025; pB[1] += waveY * 0.6;
          const cA = tint(silkDeep, silkMid, u * 0.85 + band * 0.15);
          const cM = tint(silkMid, silkEdge, 0.35 + u * 0.45);
          const cB = band === 0 ? tint(silkEdge, gilt, 0.32) : tint(silkDeep, silkEdge, 0.45);
          const row = [b.v(pA, cA), b.v(pM, cM), b.v(pB, cB)];
          if (rows.length) b.bridge(rows[rows.length - 1], row, false);
          rows.push(row);
          edgeLine.push([pA[0], pA[1] + 0.012, pA[2]]);
          if (j % 3 === 1) {
            halo.egg(pM[0], pM[1] + 0.022, pM[2], 0.026, 0.018, 0.026, '#ffeaa8', null, 8, 5);
          }
        }
        // Thin luminous golden edge filigree only (prevents additive white blowout!)
        b.cable(edgeLine, 0.012, gilt, 5, 1, unitZ);
        halo.cable(edgeLine, 0.008, '#9ed6ff', 4, 1, unitZ);
      }
      b.finish(seg.host, p.mat, false).name = '星光丝带翼';
      halo.finish(seg.host, p.glow, false).name = '星芒光晕';
    }
    return { wing, wingMid: mid, wingTip: tip };
  }

  if (wg === 1) {
    // 晶叶冰翼 (Faceted Crystal-Leaf Wings — crisp gem-like facets + delicate luminous crystal veins)
    const segDefs = [
      { host: wing, origin: [0, 0, 0], u0: 0, u1: 0.42, blades: [0, 1, 2] },
      { host: mid, origin: midPivot, u0: 0.39, u1: 0.74, blades: [3, 4, 5] },
      { host: tip, origin: tipPivot, u0: 0.71, u1: 1.0, blades: [6, 7] }
    ];
    for (const seg of segDefs) {
      const b = new Form(), halo = new Form(), orig = seg.origin;
      const spar = [];
      for (let j = 0; j <= 8; j++) spar.push(toLocal(membrane(mix(seg.u0, seg.u1, j / 8), 0), orig));
      b.cable(spar, 0.028, edge, 6, 1, unitZ);
      halo.cable(spar.map(([x, y, z]) => [x, y + 0.012, z]), 0.010, '#a8e8ff', 5, 1, unitZ);
      for (const idx of seg.blades) {
        const uC = (idx + 0.5) / 8;
        const root = toLocal(membrane(clamp(uC - 0.05, 0, 1), 0.02), orig);
        const midL = toLocal(membrane(clamp(uC - 0.07, 0, 1), 0.48), orig);
        const midR = toLocal(membrane(clamp(uC + 0.07, 0, 1), 0.44), orig);
        const spine = toLocal(membrane(uC, 0.46), orig);
        spine[1] += 0.06;
        const tipPt = toLocal(membrane(clamp(uC + 0.04, 0, 1), 0.98), orig);
        const c1 = tint(wingColor, '#2e8ca8', 0.30);
        const c2 = tint(apex, '#86e2f2', 0.35);
        const cSpine = tint(bright, '#c9f4ff', 0.45);
        const iR = b.v(root, edge), iL = b.v(midL, c1), iM = b.v(midR, c2), iS = b.v(spine, cSpine), iT = b.v(tipPt, c2);
        b.f.push(iR, iL, iS, iR, iS, iM, iL, iT, iS, iS, iT, iM);
        halo.cable([root, spine, tipPt], [0.008, 0.011, 0.003], '#8de6ff', 5);
      }
      b.finish(seg.host, p.mat, false).name = '晶叶翼';
      halo.finish(seg.host, p.glow, false).name = '晶脉光晕';
    }
    return { wing, wingMid: mid, wingTip: tip };
  }

  // wg === 0 (Feathered woodland leaf-wing — 100% legacy compatible!) or wg === 2 (Eastern Crane Plume!)
  const isCrane = wg === 2;
  const craneWhite = wgc ? bright : '#f8fbf9';
  const craneTip = wgc ? edge : '#263038';
  const segDefs = [
    { host: wing, origin: [0, 0, 0], u0: 0, u1: 0.42, feathers: [0, 1, 2, 3], coverts: [0, 1, 2, 3, 4], hasRoot: true },
    { host: mid, origin: midPivot, u0: 0.39, u1: 0.74, feathers: [4, 5, 6], coverts: [5, 6, 7, 8], hasRoot: false },
    { host: tip, origin: tipPivot, u0: 0.71, u1: 1, feathers: [7, 8, 9], coverts: [9, 10, 11, 12], hasRoot: false }
  ];
  const steps = [0, 0.05, 0.11, 0.14, 0.258, 0.417, 0.50, 0.556, 0.61, 0.665, 0.728, 0.764, 0.8, 0.837, 0.920, 0.999];

  for (const seg of segDefs) {
    const b = new Form(), halo = new Form(), orig = seg.origin;
    const main = [], trim = [], back = [];
    const segSteps = 12;
    for (let j = 0; j <= segSteps; j++) {
      const u = mix(seg.u0, seg.u1, j / segSteps);
      const pt = toLocal(membrane(u, 0), orig);
      main.push(pt);
      trim.push([pt[0], pt[1] + 0.029 * (1 - u * 0.84), pt[2] - 0.009]);
      back.push(toLocal(membrane(u, 0.626), orig));
    }
    b.cable(main, main.map((_, j) => mix(0.044 - seg.u0 * 0.035, 0.044 - seg.u1 * 0.035, j / segSteps)), isCrane ? craneWhite : edge, 8, 1, unitZ);
    b.cable(trim, trim.map((_, j) => mix(0.018 - seg.u0 * 0.014, 0.018 - seg.u1 * 0.014, j / segSteps)), gilt, 7, 1, unitZ);
    b.cable(back, 0.009, gilt, 6, 1, unitZ);
    halo.cable(trim.map(([x, y, z]) => [x, y + 0.011, z]), 0.012, '#ffdda2', 6, 1, unitZ);

    for (const i of seg.feathers) {
      const center = (i + 0.5) / 10;
      const point = (k, t, dy = 0) => {
        const taper = smooth((t - 0.605) / 0.395);
        const u = (i + mix(k, 0.637, taper)) / 10;
        const a = membrane(u, t * (1 - taper * 0.09 * (i % 2)));
        a[1] += 0.034 * (1 - u * 0.72) * Math.sin(k * Math.PI) * (1 - taper) + dy;
        a[0] += s * taper * center * (isCrane ? 0.145 : 0.097);
        return toLocal(a, orig);
      };
      let last;
      for (const t of steps) {
        const row = [];
        for (let k = 0; k <= 6; k++) {
          const u = k / 6;
          let c;
          if (isCrane) {
            c = t > 0.64 && i >= 4 ? craneTip : t > 0.85 ? gilt : tint(craneWhite, '#dce7ec', t * 0.25);
          } else {
            c = tint(wingColor, apex, clamp((t - 0.176) * 1.59 + 0.06 * (i % 2)));
            if (t < 0.147) c = tint(edge, wingColor, 0.021 + 4.93 * t);
            else if (t > 0.74) c = t > 0.88 ? gilt : edge;
            else if (t > 0.64) c = bright;
            else if (t > 0.5) c = tint(c, wingColor, 0.24);
          }
          const shade = 0.892 + 0.173 * Math.sin(u * 3.14) + 0.08 * Math.cos(3.4 * center);
          row.push(b.v(point(u, t), dim(c, shade)));
        }
        if (last) b.bridge(last, row, false);
        last = row;
      }
      const line = steps.map(t => point(0, t, 0.004));
      b.cable(line, line.map((_, k) => 0.0129 - k * 0.00062), isCrane ? gilt : (i % 2 ? edge : gilt), 6);
      if (!isCrane && i !== 9) {
        const eye = point(0.5, 0.44, 0.003);
        const tilt = i < 5 ? -0.036 : 0.21;
        b.egg(...eye, 0.043, 0.014, 0.070, edge, [0.183, -s * tilt, 0.08 * s], 9, 4);
        b.egg(eye[0], eye[1] + 0.011, eye[2], 0.023, 0.008, 0.046, cream, [0.184, -s * tilt, 0.08 * s], 8, 4);
        halo.egg(eye[0], eye[1] + 0.024, eye[2], 0.027, 0.009, 0.051, '#fff1b3', [0.184, -s * tilt, 0.08 * s], 8, 4);
        for (const side of [-1, 1]) {
          const veins = [point(0.5, 0.31, 0.006), point(0.5 + side * 0.239, 0.394, 0.006), point(0.5 + side * 0.38, 0.482, 0.006)];
          b.cable(veins, [0.005, 0.004, 0.001], gilt, 4);
        }
      }
    }
    for (const j of seg.coverts) {
      const u = (j + 0.36) / 13;
      let last;
      for (const t of [0, 0.12, 0.27, 0.41, 0.58, 0.73, 0.86, 0.93, 0.999]) {
        const row = [];
        for (let q = 0; q <= 4; q++) {
          const k = q * 0.25;
          const frac = (k - 0.5) * 0.069 * (1 - smooth((t - 0.49) / 0.51));
          const w = clamp(u + frac + 0.023 * t, 0.002, 0.992);
          const v = t * (0.37 - 0.117 * u);
          const pos = membrane(w, v);
          pos[1] += (0.009 + 0.093 * Math.sin(t * 2.41)) * (1 - u ** 4) + 0.027 * Math.sin(k * Math.PI);
          if (t < 0.001) pos[1] -= 0.013;
          const col = isCrane ? (t > 0.85 ? gilt : craneWhite) : (t < 0.89 ? tint(edge, wingColor, 0.09 + 0.81 * t) : tint(apex, gilt, 0.52));
          row.push(b.v(toLocal(pos, orig), dim(col, 0.74 + 0.28 * Math.sin(k * 2.87))));
        }
        if (last) b.bridge(last, row, false);
        last = row;
      }
    }
    if (seg.hasRoot) {
      b.egg(s * 0.112, 0.045, 0.001, 0.129, 0.064, 0.084, isCrane ? craneWhite : edge);
      b.egg(s * 0.121, 0.062, 0, 0.114, 0.065, 0.082, brass);
      b.egg(s * 0.122, 0.122, 0.002, 0.062, 0.027, 0.049, bright);
    }
    b.finish(seg.host, p.mat, false).name = isCrane ? '东方鹤翼' : '叶翼';
    halo.finish(seg.host, p.glow, false).name = '金色叶脉';
  }
  return { wing, wingMid: mid, wingTip: tip };
}

function streamer(p, s) {
  // Clean monotonic Z offset so scarf tails float outside backpack bedroll & back cloak without clipping!
  const baseZ = (p.style.bp && p.style.cl) ? 0.188 : p.style.bp ? 0.172 : p.style.cl ? 0.154 : 0.128;
  const extraZ = (p.style.bp && p.style.cl) ? 0.152 : p.style.bp ? 0.122 : p.style.cl ? 0.048 : 0;
  const node = bone(p.body, 0.098 * s, 0.524, baseZ), b = new Form();
  const [, fold, , collar, bright] = p.palette;
  const customCol = STYLE_OPTIONS.scarfColorHex[p.style.scc];
  const cloth = customCol || (p.outfit === 1 ? fold : collar);
  const length = (s > 0 ? 0.624 : 0.458) * (p.outfit === 1 || p.style.os === 1 ? 1.18 : 1);
  const coords = [];
  for (let j = 0; j <= 12; j++) {
    const f = j / 12, w = (0.032 + 0.024 * f) * (p.outfit === 1 ? 1.36 : 1);
    const x = s * (0.111 * f + 0.017 * Math.sin(6 * f));
    const z = extraZ * smooth(f / 0.24) + 0.068 * Math.sin(Math.PI * f) + 0.115 * f;
    const left = b.v([x - w, -length * f, z], j === 10 ? cream : cloth);
    const mid = b.v([x, -length * f + (j === 12 ? 0.057 : 0), z + 0.024], j === 10 ? gilt : tint(cloth, bright, 0.15));
    const right = b.v([x + w, -length * f, z + 0.008], j === 10 ? cream : cloth);
    if (j) b.bridge(coords.at(-1), [left, mid, right], false);
    coords.push([left, mid, right]);
  }
  const geom = b.finish(node, p.mat, false).geometry;
  node.visible = !!p.style.sc;
  return { node, attr: geom.getAttribute('position'), base: new Float32Array(b.p), geom };
}

// ============================================================================
// Built-in Miniature Socket Emote Props (Book, Teacup, Seasonal Leaf)
// ============================================================================

function buildEmoteProps(person) {
  const props = {};
  // 1. Open Miniature Book (mounted on leftHand for lean_read)
  const book = bone(person.leftHand, 0.02, -0.02, -0.06);
  book.rotation.set(0.35, 0.15, -0.15);
  const bf = new Form();
  bf.block(-0.055, 0, 0, 0.105, 0.014, 0.145, '#5b3926', [0, 0, 0.22]);
  bf.block(0.055, 0, 0, 0.105, 0.014, 0.145, '#5b3926', [0, 0, -0.22]);
  bf.block(-0.052, 0.011, 0, 0.096, 0.012, 0.132, '#f9f1dc', [0, 0, 0.22]);
  bf.block(0.052, 0.011, 0, 0.096, 0.012, 0.132, '#fff9ea', [0, 0, -0.22]);
  bf.finish(book, person.mat, false);
  book.visible = false;
  props.book = book;

  // 2. Warm Celadon Teacup (mounted on rightHand for tea_stretch)
  const cup = bone(person.rightHand, -0.01, -0.03, -0.045);
  const cf = new Form();
  cf.loft([[-0.032, 0.026, 0.026], [-0.010, 0.036, 0.036], [0.028, 0.042, 0.042], [0.034, 0.038, 0.038]], '#79b4a2', 12);
  cf.egg(0, 0.022, 0, 0.033, 0.004, 0.033, '#a86b32', null, 10, 4);
  cf.finish(cup, person.mat, false);
  cup.visible = false;
  props.teacup = cup;

  // 3. Seasonal Fallen Leaf / Petal (mounted on rightHand for pick_leaf; blade vertex colors dynamically tinted by season!)
  const leaf = bone(person.rightHand, 0, -0.02, -0.055);
  const lf = new Form();
  lf.egg(0, 0.025, 0, 0.042, 0.058, 0.008, '#f07c4a', [0.15, 0.1, -0.25], 10, 5);
  const leafBladeVerts = lf.c.length / 3;
  lf.cable([[0, -0.03, 0], [0, 0.06, 0]], 0.003, '#7a4628', 4);
  const leafMesh = lf.finish(leaf, person.mat, false);
  leafMesh.userData.bladeVerts = leafBladeVerts;
  leaf.visible = false;
  props.leaf = leaf;
  props.leafMesh = leafMesh;

  return props;
}

function id(i) { return Number.isInteger(i) && i >= 0 && i < 4 ? i : 0; }

export class Traveler {
  constructor(look = {}, style = null) {
    this.root = new T.Group();
    this.root.name = '森林旅人';
    this.skin = ['#ffcfaa', '#e8a675', '#bc7954', '#80503b'][id(look?.skin)];
    this.hair = id(look?.hair);
    this.outfit = id(look?.outfit);
    this.palette = themes[this.outfit];
    this.style = normalizeTravelerStyle(style);
    this.physics = new CharacterPhysics();

    this.mat = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, specular: 0x221b16, shininess: 23 });
    this.glow = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false });
    this.glow.visible = false;
    this.glow.forceSinglePass = true;
    this.mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
        outgoingLight+=diffuseColor.rgb*.123+edge*vec3(.052,.044,.033);
        #include <opaque_fragment>
      `);
    };

    this.phase = 0;
    this._wingPhase = 0;
    this.headLag = 0; this.chestLag = 0; this.pelvisLag = 0; this.wingLag = 0;
    this.wasMoving = false; this.settle = 0; this.settleSide = 1;
    this.moveBlend = 0; this.footDropL = 0; this.footDropR = 0;
    this.gazeTarget = null;
    this._gazeBuf = { x: 0, y: 0, z: 0 };
    this._gazeYaw = 0; this._gazePitch = 0;
    this._externalSocketChildren = { left: [], right: [] };
    this._lastLeafSeason = -1;
    this._lastPinSeason = -1;
    this._tailTick = 0;
    this._hemPrev = { lift: -99, swordBlend: -99, move: -99, slopeKneeBoost: -99, minHemLocalY: -99, turnL: -99, turnR: -99 };
    // Reusable monomorphic scratch structs for zero-GC per-frame update()
    this._gaitOut = { tier: 'idle', move: 0.0, walk: 0.0, jog: 0.0, sprint: 0.0, strideLength: 0.52, cadence: 0.0, leanPitch: 0.0 };
    this._emIn = { moving: false, flying: false, indoor: false, soft: false };
    this._emOut = { active: false, id: null, blend: 0.0, progress: 0.0, propKind: 'none', propSocket: 'right', pose: null, cancelReason: null };
    this._lagIn = { yawRate: 0.0, bank: 0.0, soft: false };
    this._lagOut = { headLag: 0.0, shoulderLag: 0.0, torsoLag: 0.0, pelvisLag: 0.0 };
    this._ikIn = { centerY: 0.0, sampleLeft: 0.0, sampleRight: 0.0, speed: 0.0, phase: 0.0, stance: 0.4, soft: false, dt: 0.016 };
    this._ikOut = { pelvisOffsetY: 0.0, leftLift: 0.0, rightLift: 0.0, leftAnklePitch: 0.0, rightAnklePitch: 0.0, stairBlend: 0.0, footDiffL: 0.0, footDiffR: 0.0, hemPushBoost: 0.0 };
    this._spIn = { velocityX: 0.0, velocityZ: 0.0, yaw: 0.0, yawRate: 0.0, windX: 0.55, windZ: 0.25, air: 0.0, windBoost: 1.0, time: 0.0, soft: false };
    this._spOut = { cloakPitch: 0.04, cloakRoll: 0.0, scarfSway: 0.0, scarfLift: 0.0, sleeveTrail: 0.0, sleeveSway: 0.0, hairSwing: 0.0, hairPitch: 0.0 };

    // Subtle zero-cost ground contact blob shadow beneath traveler boots (especially crisp on 极致省电 shadows=false!)
    this._footShadeGeo = new T.CircleGeometry(0.36, 16);
    this._footShadeMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: T.DoubleSide,
      uniforms: { alpha: { value: 0.34 } },
      vertexShader: `varying vec2 vOff; void main(){ vOff = position.xy / 0.36; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float alpha; varying vec2 vOff; void main(){ float d = length(vOff); float a = alpha * (1. - smoothstep(0.12, 1.0, d)); if (a < 0.005) discard; gl_FragColor = vec4(0.06, 0.08, 0.08, a); }`
    });
    this.footShade = new T.Mesh(this._footShadeGeo, this._footShadeMat);
    this.footShade.rotation.x = -Math.PI / 2;
    this.footShade.position.set(0, 0.015, -0.02);
    this.footShade.scale.set(1.05, 0.88, 1);
    this.footShade.userData.noOcclude = true;
    this.footShade.userData.ownMaterial = true;

    this._buildRig();
    this.update(0, { time: 0, speed: 0, air: 0, bank: 0, climb: 0, soft: false });
  }

  _disposeRig() {
    // Detach persistent contact shadow & externally mounted hand props before disposing rig
    if (this.footShade) this.root.remove(this.footShade);
    if (this.leftHand && this.emoteProps) {
      const builtIns = new Set([this.emoteProps.book, this.emoteProps.teacup, this.emoteProps.leaf]);
      this._externalSocketChildren.left = this.leftHand.children.filter(c => !builtIns.has(c));
      for (const c of this._externalSocketChildren.left) this.leftHand.remove(c);
    }
    if (this.rightHand && this.emoteProps) {
      const builtIns = new Set([this.emoteProps.book, this.emoteProps.teacup, this.emoteProps.leaf]);
      this._externalSocketChildren.right = this.rightHand.children.filter(c => !builtIns.has(c));
      for (const c of this._externalSocketChildren.right) this.rightHand.remove(c);
    }
    this.root.traverse(node => {
      if (node !== this.footShade && node.geometry) node.geometry.dispose();
    });
    if (this.seasonPinMat) {
      this.seasonPinMat.dispose();
      this.seasonPinMat = null;
    }
    this._lastLeafSeason = -1;
    this._lastPinSeason = -1;
    if (this._hemPrev) this._hemPrev.lift = -99;
    this.root.clear();
  }

  _applyBodyScale() {
    const s = this.style;
    const hScale = s.height; // 0.90..1.12
    const bWidth = [0.91, 1.0, 1.11][s.b];
    this.root.scale.set(hScale * bWidth, hScale, hScale * mix(1, bWidth, 0.65));
  }

  _buildRig() {
    this._applyBodyScale();

    this.hips = bone(this.root, 0, 0.92, 0);
    this.body = bone(this.hips);
    this.head = bone(this.body, 0, 0.701, -0.017);
    wardrobe(this);
    portrait(this);
    this.yoke = bone(this.body, 0, 0.407, 0.192);
    this.sides = [-1, 1].map(side => ({
      s: side,
      ...legs(this, side),
      ...arms(this, side),
      ...sail(this, side),
      tail: streamer(this, side)
    }));
    this.leftHand = bone(this.sides[0].elbow, 0, -0.32, -0.02);
    this.rightHand = bone(this.sides[1].elbow, 0, -0.32, -0.02);
    this.emoteProps = buildEmoteProps(this);
    if (this.footShade) this.root.add(this.footShade);

    // Re-attach preserved external hand socket children (e.g. lantern / ocarina)
    for (const c of this._externalSocketChildren.left) this.leftHand.add(c);
    for (const c of this._externalSocketChildren.right) this.rightHand.add(c);
    this._externalSocketChildren = { left: [], right: [] };
  }

  getStyle() {
    return this.style;
  }

  setHeightFast(h) {
    const next = normalizeTravelerStyle({ ...this.style, h });
    this.style = next;
    this._applyBodyScale();
    return this.style;
  }

  applyStyle(styleObj) {
    const next = normalizeTravelerStyle(styleObj);
    if (next.normalized === this.style.normalized) return this.style;
    // Fast path: when only height (h) and/or build width (b) changed, update root.scale in <0.05ms (zero mesh rebuild!)
    let onlyScaleChanged = true;
    for (let i = 0; i < NON_SCALE_KEYS.length; i++) {
      const k = NON_SCALE_KEYS[i];
      if (next[k] !== this.style[k]) { onlyScaleChanged = false; break; }
    }
    this.style = next;
    if (onlyScaleChanged) {
      this._applyBodyScale();
      return this.style;
    }
    this._disposeRig();
    this._buildRig();
    this.update(0, { time: 0, speed: 0, air: 0, bank: 0, climb: 0, soft: true });
    return this.style;
  }

  getHandSocket(side = 'right') {
    return side === 'left' ? this.leftHand : this.rightHand;
  }

  setGazeTarget(vec3OrNull) {
    if (vec3OrNull && Number.isFinite(vec3OrNull.x) && Number.isFinite(vec3OrNull.y) && Number.isFinite(vec3OrNull.z)) {
      this._gazeBuf.x = vec3OrNull.x; this._gazeBuf.y = vec3OrNull.y; this._gazeBuf.z = vec3OrNull.z;
      this.gazeTarget = this._gazeBuf;
    } else {
      this.gazeTarget = null;
    }
  }

  setEmote(emoteIdOrNull, context = {}) {
    if (!emoteIdOrNull) return this.physics.cancelEmote('manual');
    return this.physics.triggerEmote(emoteIdOrNull, context);
  }

  update(dt, opts = null) {
    const time = opts && opts.time !== undefined ? opts.time : 0;
    const speed = opts && opts.speed !== undefined ? opts.speed : 0;
    const disp = opts && opts.disp !== undefined ? opts.disp : null;
    const air = opts && opts.air !== undefined ? opts.air : 0;
    const bank = opts && opts.bank !== undefined ? opts.bank : 0;
    const climb = opts && opts.climb !== undefined ? opts.climb : 0;
    const soft = !!(opts && opts.soft);
    const earned = !!(opts && opts.earned);
    const headingDelta = opts && opts.headingDelta !== undefined ? opts.headingDelta : 0;
    const footDiffL = opts && opts.footDiffL !== undefined ? opts.footDiffL : 0;
    const footDiffR = opts && opts.footDiffR !== undefined ? opts.footDiffR : 0;
    const crouch = opts && opts.crouch !== undefined ? opts.crouch : 0;
    const flare = opts && opts.flare !== undefined ? opts.flare : 0;
    const landBend = opts && opts.landBend !== undefined ? opts.landBend : 0;
    const velocityX = opts && opts.velocityX !== undefined ? opts.velocityX : 0;
    const velocityZ = opts && opts.velocityZ !== undefined ? opts.velocityZ : 0;
    const yaw = opts && opts.yaw !== undefined ? opts.yaw : 0;
    const windX = opts && opts.windX !== undefined ? opts.windX : 0.55;
    const windZ = opts && opts.windZ !== undefined ? opts.windZ : 0.25;
    const flightMode = opts && opts.flightMode !== undefined ? opts.flightMode : 'free';
    const season = opts && opts.season !== undefined ? opts.season : 1;
    const indoor = !!(opts && opts.indoor);
    const shoulderSide = opts && opts.shoulderSide !== undefined ? opts.shoulderSide : 0;
    const inPortrait = !!(opts && opts.inPortrait);
    const contactShadow = opts && opts.contactShadow !== undefined ? opts.contactShadow : 0.30;
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));
    const t = soft ? 0 : time, v = Math.abs(speed), lift = smooth(air);
    const hasDisp = Number.isFinite(disp);
    const stepDist = hasDisp ? Math.max(0, disp) : v * safeDt;
    const effSpeed = hasDisp && safeDt > 1e-4 ? Math.min(v, stepDist / safeDt) : v;

    // 3-speed gait blending (walk / jog / sprint — zero-alloc scratch output)
    const gait = computeGait(effSpeed, lift, this._gaitOut);
    const targetMove = effSpeed > 0.035 ? smooth(effSpeed / 0.85) * (1 - lift) : 0;
    this.moveBlend = soft || safeDt === 0 ? targetMove : mix(this.moveBlend, targetMove, 1 - Math.exp(-(targetMove > this.moveBlend ? 12 : 14) * safeDt));
    const move = this.moveBlend, run = clamp(gait.jog * 0.45 + gait.sprint * 0.85, 0, 1);

    // Step active emote (immediately cancels on movement or flight!)
    const movingNow = effSpeed > 0.08 && lift < 0.2;
    const emIn = this._emIn;
    emIn.moving = movingNow; emIn.flying = lift > 0.15; emIn.indoor = indoor; emIn.soft = soft;
    const emoteState = this.physics.stepEmote(safeDt, emIn, this._emOut);
    const emB = emoteState.active ? emoteState.blend * (1 - lift) : 0;
    const emP = emoteState.pose;

    // Seasonal subtle lapel pin color (only set when season changes!)
    if (this.seasonPinMat && this._lastPinSeason !== season) {
      this._lastPinSeason = season;
      const pinHex = season === 4 ? '#d8f1ff' : season === 3 ? '#f4a246' : season === 2 ? '#7ad88c' : '#ffb0cc';
      this.seasonPinMat.color.set(pinHex);
    }

    // Toggle built-in socket emote props & dynamically tint pick_leaf by season!
    if (this.emoteProps) {
      const pk = emB > 0.15 ? emoteState.propKind : 'none';
      this.emoteProps.book.visible = pk === 'book';
      this.emoteProps.teacup.visible = pk === 'teacup';
      this.emoteProps.leaf.visible = pk === 'leaf';
      if (this._lastLeafSeason !== season && this.emoteProps.leafMesh) {
        this._lastLeafSeason = season;
        const colAttr = this.emoteProps.leafMesh.geometry?.getAttribute('color');
        const bladeN = this.emoteProps.leafMesh.userData.bladeVerts || 0;
        if (colAttr && bladeN > 0) {
          _leafColorTmp.set(LEAF_SEASON_HEX[season] || '#f07c4a');
          for (let i = 0; i < bladeN && i < colAttr.count; i++) {
            colAttr.setXYZ(i, _leafColorTmp.r, _leafColorTmp.g, _leafColorTmp.b);
          }
          colAttr.needsUpdate = true;
        }
      }
    }
    if (this.footShade && this._footShadeMat) {
      this.footShade.visible = !inPortrait && lift < 0.22;
      if (this.footShade.visible) {
        this._footShadeMat.uniforms.alpha.value = clamp(contactShadow, 0.08, 0.72) * (1 - smooth(lift / 0.22));
      }
    }

    // Displacement-driven gait phase (zero foot-sliding / zero marching in place)
    // 步距由实际位移决定，人物身高变化后仍保持自然的迈步频率。
    const pace = gait.strideLength * this.root.scale.z;
    const stance = Math.min(mix(.50,.30,run),(.277+.052*run)/gait.strideLength);
    if (stepDist > 1e-4 && lift < 0.95 && !soft) {
      this.phase = (this.phase + (stepDist / Math.max(0.42, pace)) * Math.PI * (1 - lift)) % tau;
    } else if (effSpeed <= 0.035 && !soft) {
      if (this.wasMoving) {
        this.settle = 1;
        this.settleSide = Math.sin(this.phase) >= 0 ? 1 : -1;
      }
      const err = Math.atan2(Math.sin(-this.phase), Math.cos(-this.phase));
      this.phase = (this.phase + err * (1 - Math.exp(-8 * safeDt)) + tau) % tau;
    }
    this.wasMoving = effSpeed > 0.08 && lift < 0.35;
    if (this.settle > 0 && !soft) this.settle = Math.max(0, this.settle - safeDt * 1.65);
    else if (soft) this.settle = 0;
    const settleWave = Math.sin(this.settle * Math.PI) * this.settleSide * (1 - lift) * (1 - emB);

    // 4-segment hierarchical turn lag (head -> shoulder -> torso -> pelvis)
    const yawRate = safeDt > 1e-4 ? clamp(headingDelta / safeDt, -4.5, 4.5) : 0;
    const lagIn = this._lagIn;
    lagIn.yawRate = yawRate; lagIn.bank = bank; lagIn.soft = soft;
    const lag = this.physics.stepTurnLag(safeDt, lagIn, this._lagOut);
    this.headLag = lag.headLag;
    this.chestLag = lag.torsoLag;
    this.pelvisLag = lag.pelvisLag;
    this.wingLag = soft || safeDt === 0 ? 0 : mix(this.wingLag, clamp(bank, -1, 1), 1 - Math.exp(-3.4 * safeDt));

    // 将目标脚踝沿真实步幅投射到地面。两侧取样跟随人物朝向和身形，
    // 并在支撑相按鞋底中心接触，避免脚跟和脚尖跨台阶时整条腿跟着抖动。
    const support = opts?.support;
    const stride = pace / this.root.scale.z;
    const sinH = Math.sin(yaw), cosH = Math.cos(yaw);
    const shift = .022 * move * Math.sin(this.phase) + .024 * settleWave;
    let maxHip = .947;
    for(let i=0;i<2;i++){
      const foot=this.sides[i], s=foot.s;
      const step=(this.phase/tau+(i===1?.5:0))%1;
      const d=step-.25, contact=Math.abs(d)<=stance*.5;
      const u=((d-stance*.5+1)%1)/(1-stance);
      const swing=contact?0:Math.sin(Math.PI*u);
      const reach=stride*stance;
      const z=mix(.013*s,contact?2*stride*d:reach*Math.cos(u*Math.PI),move);
      foot.stepZ=z;foot.swing=swing;foot.contact=contact||move<.01;foot.swingTime=u;
      let h=s<0?footDiffL:footDiffR, toe=h;
      if(support && lift<.2 && emB<.5){
        const localX=(shift+s*.126)*this.root.scale.x;
        const localZ=(z-.06)*this.root.scale.z;
        const ax=this.root.position.x+cosH*localX-sinH*localZ;
        const az=this.root.position.z+sinH*localX+cosH*localZ;
        const y0=this.root.position.y, scaleY=this.root.scale.y;
        h=clamp((support(ax,az)-y0)/scaleY,-.25,.25);
        toe=clamp((support(ax+.24*sinH,az-.24*cosH)-y0)/scaleY,-.25,.25);
      }
      foot.floor=h;foot.front=toe;
      // 足端伸到前方时自然下沉骨盆，不把腿拉长或让脚悬空。
      maxHip=Math.min(maxHip,h+.116+Math.sqrt(Math.max(.002,.833*.833-z*z))+move*swing*.16);
    }
    // Dual-foot terrain / stair IK via CharacterPhysics
    const ikIn = this._ikIn;
    ikIn.centerY=0;ikIn.sampleLeft=this.sides[0].floor;ikIn.sampleRight=this.sides[1].floor;
    ikIn.sampleLeftFront=this.sides[0].front;ikIn.sampleRightFront=this.sides[1].front;
    ikIn.speed = effSpeed; ikIn.phase = this.phase; ikIn.stance = stance; ikIn.soft = soft; ikIn.dt = safeDt;
    const ik = this.physics.solveDualFootIK(ikIn, this._ikOut);
    this.footDropL = ik.footDiffL;
    this.footDropR = ik.footDiffR;
    const slopeDrop = (1 - lift) * (1 - emB) * ik.pelvisOffsetY;
    const crouchDrop = (clamp(crouch, 0, 1) * 0.13 + clamp(landBend, 0, 1) * 0.16) * (1 - lift * 0.65);

    // Secondary spring-damper physics (cloak, scarf, sleeves, hair)
    const swordFlight = flightMode === 'sword' && air > 0.03;
    const glideFlight = flightMode === 'glide' && lift > 0.15;
    const windBoost = Math.max(emB > 0.1 ? emP.windBoost : 1, swordFlight ? 2.1 : flightMode === 'wind' ? 1.85 : 1);
    const spIn = this._spIn;
    spIn.velocityX = velocityX; spIn.velocityZ = velocityZ; spIn.yaw = yaw; spIn.yawRate = yawRate;
    spIn.windX = windX; spIn.windZ = windZ; spIn.air = lift; spIn.windBoost = windBoost; spIn.time = t; spIn.soft = soft;
    const springs = this.physics.stepSecondarySprings(safeDt, spIn, this._spOut);

    // Airborne flight posture blend (distinguishes hover / glide / fast / sword / landing flare)
    const hoverRatio = lift * (1 - smooth((v - 0.8) / 3.2));
    // 频率变化时积分相位，避免在悬停、推进之间切换时瞬间反折。
    const thrust=this._thrust=soft?0:lift*clamp(opts?.boost||0,0,1)*smooth((v-8)/16);
    // 加速阶段的有力下拍，切入稳定飞行后翼面逐步后掠，减小振幅。
    const launchBeat=this._launchBeat=soft?0:lift*clamp((opts?.boost||0)-smooth((v-10)/16),0,1);
    if(!soft && air>.001)this._wingPhase=(this._wingPhase+safeDt*(mix(2.2,4.4,hoverRatio)+launchBeat*3.15-thrust*.55))%tau;
    const fastRatio = lift * smooth((v - 9.5) / 9.5);
    const glideRatio = lift * (1 - hoverRatio) * (1 - fastRatio * 0.65);
    const flareK = clamp(flare, 0, 1) * lift;
    const swordBlend = swordFlight ? smooth((air - 0.12) / 0.45) : 0;

    const phase = this.phase, breath = Math.sin(t * 2.29), bob = Math.sin(phase-.08) ** 2;
    const hipHeight = Math.min(maxHip,0.947 + slopeDrop - crouchDrop - emP.hipDrop * emB - move * (0.012 + 0.016 * run + (0.041 + 0.034 * run) * bob));
    const airBob = (0.038 * hoverRatio + 0.024 * glideRatio + 0.012 * fastRatio) * Math.sin(t * (hoverRatio > 0.5 ? 2.45 : 1.92));
    const swordHipY = 0.94 + (soft ? 0 : Math.sin(t * 2.9) * 0.03);
    this.hips.position.set(
      shift,
      mix(hipHeight, mix(0.998 + airBob, swordHipY, swordBlend), lift),
      0
    );
    this.hips.rotation.set(
      0,
      this.pelvisLag * (1 - lift) + swordBlend * 0.34,
      -lift * bank * (swordBlend > 0.5 ? 0.28 : 0.42) - 0.035 * settleWave
    );

    // Torso pitch & yaw (with shoulder avoidance brush turn & emote posture & upright sword stance!)
    const wingAirPitch = mix(-0.72, -0.98, fastRatio) + 0.38 * hoverRatio + 0.44 * flareK + 0.16 * climb + 0.016 * breath - thrust*.17;
    const swordAirPitch = -0.10 - 0.18 * fastRatio + 0.06 * climb + 0.015 * breath - thrust*.15;
    const airPitch = mix(wingAirPitch, swordAirPitch, swordBlend);
    const groundPitch = mix(-0.022 - 0.007 * breath + gait.leanPitch - 0.18 * crouch - 0.12 * landBend, emP.torsoPitch, emB);
    const pitch = mix(groundPitch, airPitch, lift);
    const avoidTwist = clamp(shoulderSide, -1, 1) * 0.18 * (1 - lift) * (1 - emB);
    this.body.rotation.set(
      pitch,
      (.065+.053*run) * Math.cos(phase-.12) * move + lag.shoulderLag + avoidTwist + emP.torsoYaw * emB - swordBlend * 0.28,
      -0.028 * move * Math.sin(phase) + 0.025 * settleWave + emP.torsoRoll * emB
    );
    this.body.position.y = 0.0037 * breath;

    // Gaze, head, blinking, hair, cloak & satchel (extracted for compact V8 TurboFan tier-up)
    const sitFactor = (1 - lift) * emB * clamp((emP.hipDrop - 0.45) / 0.35, 0, 1);
    const speedNorm = clamp(v / 16, 0, 1);
    this._updateHeadAndCloth(t, safeDt, pitch, lift, air, move, phase, crouch, hoverRatio, swordBlend, swordFlight, settleWave, emB, emP, soft, springs, bank, speedNorm);

    // Wing yoke strictly hidden while riding flying sword (even during early takeoff air=0.03..0.15!)
    this.yoke.rotation.x = -pitch + 0.095 + 0.058 * climb - 0.18 * flareK;
    this.yoke.visible = air > 0.035 && flightMode !== 'sword';
    this.glow.visible = (!!earned || this.style.wg === 3 || this.style.wg === 1) && this.yoke.visible;
    if (this.glow.visible) this.glow.opacity = lift * (0.51 + 0.133 * Math.sin(t * 2.71));

    this._updateLimbsAndWings(t, lift, air, move, run, phase, stance, pace, hipHeight, crouch, bank, hoverRatio, fastRatio, glideRatio, flareK, swordBlend, glideFlight, sitFactor, breath, emB, emP, soft, ik, springs, speedNorm);

    // Zero knee-through-cloak hem deformation + ground-floor drape clamp (direct Float32Array writes, zero GC!)
    const { mesh } = this.hem;
    mesh.rotation.x = pitch * lift * (1 - swordBlend);
    mesh.position.y = this.body.position.y;
    const slopeKneeBoost = (1 - lift) * Math.max(0, ik.hemPushBoost + crouch * 0.55 + landBend * 0.55 + emP.cloakSpread * emB * 1.2);
    const turnL = Math.tan(clamp(this.sides[0].leg.rotation.x - mesh.rotation.x, -1.08, 1.08));
    const turnR = Math.tan(clamp(this.sides[1].leg.rotation.x - mesh.rotation.x, -1.08, 1.08));
    const rawMinHem = lift < 0.15 ? (-this.hips.position.y - mesh.position.y + 0.018) : -99;
    // Standing hips (~0.947m) keep hem well above y=0, so only clamp when squatting/seated (avoids breath jitter invalidating cache!)
    const minHemLocalY = rawMinHem > -0.78 ? rawMinHem : -99;
    this._updateHemVerts(lift, swordBlend, move, slopeKneeBoost, minHemLocalY, turnL, turnR);
  }

  _updateHeadAndCloth(t, safeDt, pitch, lift, air, move, phase, crouch, hoverRatio, swordBlend, swordFlight, settleWave, emB, emP, soft, springs, bank, speedNorm) {
    // Gaze / Eye-tracking toward nearby landmarks, animals, or camera
    let targetGazeYaw = 0, targetGazePitch = 0;
    if (this.gazeTarget && !soft) {
      // worldToLocal 只更新父链，避免每帧额外遍历一次全部骨骼与羽毛。
      _tmpLocal.set(this.gazeTarget.x, this.gazeTarget.y, this.gazeTarget.z);
      this.root.worldToLocal(_tmpLocal);
      const dz = -_tmpLocal.z; // character faces local -Z
      if (dz > 0.25) {
        targetGazeYaw = clamp(Math.atan2(_tmpLocal.x, dz), -0.45, 0.45);
        targetGazePitch = clamp(Math.atan2(_tmpLocal.y - 1.56, Math.hypot(_tmpLocal.x, dz)), -0.26, 0.28);
      }
    }
    const gK = soft || safeDt === 0 ? 1 : 1 - Math.exp(-6.5 * safeDt);
    this._gazeYaw = mix(this._gazeYaw, targetGazeYaw, gK);
    this._gazePitch = mix(this._gazePitch, targetGazePitch, gK);

    // Subtle iris pupil shift inside eye sockets
    if (this.eyeNodes) {
      const eyeShiftX = clamp(this._gazeYaw * 0.009, -0.0042, 0.0042);
      const eyeShiftY = clamp(this._gazePitch * 0.008, -0.0028, 0.0028);
      for (let ei = 0; ei < this.eyeNodes.length; ei++) {
        const e = this.eyeNodes[ei];
        e.node.position.set(e.baseX + eyeShiftX, e.baseY + eyeShiftY, e.baseZ);
      }
    }

    // Head orientation (combines idle breathing, gaze, turn lag, and emote head pose)
    const idleHeadY = -0.068 * Math.sin(t * 0.59) * (1 - move * 0.6);
    this.head.rotation.set(
      mix(-pitch * 0.82 + 0.008 * Math.sin(t * 1.331) + 0.06 * crouch + this._gazePitch * 0.45, emP.headPitch, emB),
      mix(idleHeadY + this.headLag - bank * lift * 0.28 - this._gazeYaw * 0.55, emP.headYaw, emB),
      0.018 * Math.sin(t * 0.867) + emP.headRoll * emB
    );

    // Animated eyelid blinking (natural primary + occasional soft double-blink; static open in soft)
    const blinkPrimary = Math.max(0, Math.cos(t * 1.451 + 0.75)) ** 352;
    const blinkDouble = Math.max(0, Math.cos(t * 0.53 + 2.1)) ** 520;
    const blink = soft ? 1 : 1 - 0.988 * Math.max(blinkPrimary, blinkDouble);
    for (let bi = 0; bi < this.blinkers.length; bi++) this.blinkers[bi].scale.y = blink;

    // Hair tail spring-damper motion (negative X rotation streams hair cleanly behind +Z!)
    if (this.hairTail) {
      this.hairTail.rotation.set(
        -0.14 * lift + 0.05 * hoverRatio - springs.hairPitch - move * 0.065 * Math.cos(phase * 2),
        0,
        springs.hairSwing + 0.032 * Math.sin(t * 2.39) * (1 - lift * 0.5)
      );
      this.hairTail.scale.y = 1 - 0.42 * smooth(air / 0.68) * (1 - swordBlend);
    }

    // Dynamic back cloak/cape spring motion (negative X rotation streams behind +Z — never clips forward into backpack/legs or underground when seated!)
    if (this.cloakNode) {
      const cloakLen = this.style.os === 1 ? 0.90 : 0.64;
      const cloakZOff = this.style.bp ? 0.156 : 0.132;
      const cloakOriginY = this.hips.position.y + 0.48 * Math.cos(pitch) - cloakZOff * Math.sin(pitch);
      let backAngle = springs.cloakPitch + emP.cloakSpread * emB * 0.42 + swordBlend * 0.34;
      if (lift < 0.15 && cloakOriginY - cloakLen * Math.cos(backAngle) < 0.08) {
        const minDrape = Math.acos(clamp((cloakOriginY - 0.10) / cloakLen, -0.75, 0.99));
        backAngle = Math.max(backAngle, clamp(minDrape, 0.18, 1.46));
      }
      this.cloakNode.rotation.set(-backAngle, 0, springs.cloakRoll);
      this.cloakNode.visible = !(lift > 0.35 && !swordFlight);
    }

    // Satchel & flask velocity sway
    if (this.satchel) {
      const sway = soft ? 0 : move * 0.065 * Math.sin(phase) + lift * (0.12 * speedNorm + 0.035 * Math.sin(t * (4 + speedNorm * 5)));
      this.satchel.rotation.set(sway, 0, -lift * 0.08 * speedNorm - 0.03 * settleWave);
    }
    if (this.flask) {
      const sway = soft ? 0 : move * 0.055 * Math.cos(phase) + lift * (0.10 * speedNorm + 0.03 * Math.cos(t * (3.6 + speedNorm * 4.5)));
      this.flask.rotation.set(sway, 0, lift * 0.06 * speedNorm);
    }
  }

  _updateWings(sideObj, s, t, air, bank, hoverRatio, fastRatio, glideRatio, flareK, glideFlight, soft, rootOpen, midOpen, tipOpen) {
    const wing = sideObj.wing, wingMid = sideObj.wingMid, wingTip = sideObj.wingTip;
    const flapAmp = soft ? 0 : (glideFlight ? 0.032 : (mix(0.055, 0.19, hoverRatio) + 0.045 * glideRatio + 0.025 * fastRatio + .12*this._launchBeat - .04*this._thrust));
    const phi = this._wingPhase;
    const rootFlap = Math.cos(phi) * flapAmp;
    const midFlap = Math.cos(phi - 0.55) * flapAmp * 1.35;
    const tipFlap = Math.cos(phi - 1.15) * flapAmp * 1.75;
    const outerSide = s * this.wingLag > 0 ? 1 : 0;
    const bankLagSweep = outerSide * Math.abs(this.wingLag) * 0.16;
    const fastSweep = fastRatio * 0.24 + (glideFlight ? 0.22 : 0) - flareK * 0.34 + this._thrust*.21;

    wing.position.x = s * (0.098 + 0.105 * (1 - smooth(air / 0.62)));
    wing.scale.set(rootOpen, rootOpen, Math.max(0.02, rootOpen * rootOpen));
    wing.rotation.set(flareK * 0.28, -s * ((1 - rootOpen) * 1.18 + fastSweep + bankLagSweep), s * (0.075 + rootFlap + 0.058 * bank * s + flareK * 0.14), 'YXZ');

    wingMid.scale.setScalar(Math.max(0.05, midOpen));
    wingMid.rotation.set(flareK * 0.12, -s * ((1 - midOpen) * 0.48 + fastSweep * 0.55 + bankLagSweep * 0.85), s * (midFlap - 0.03 * fastRatio + 0.04 * hoverRatio), 'YXZ');

    wingTip.scale.setScalar(Math.max(0.05, tipOpen));
    wingTip.rotation.set(0, -s * ((1 - tipOpen) * 0.42 + fastSweep * 0.45 + bankLagSweep * 1.15), s * (tipFlap + 0.035 * glideRatio), 'YXZ');
  }

  _updateLimbsAndWings(t, lift, air, move, run, phase, stance, pace, hipHeight, crouch, bank, hoverRatio, fastRatio, glideRatio, flareK, swordBlend, glideFlight, sitFactor, breath, emB, emP, soft, ik, springs, speedNorm) {
    const tuck = smooth(air / 0.45) * (1 - swordBlend);
    const wingsVis = this.yoke.visible;
    const rootOpen = wingsVis ? smooth(air / 0.58) : 0;
    const midOpen = wingsVis ? smooth((air - 0.14) / 0.64) : 0;
    const tipOpen = wingsVis ? smooth((air - 0.30) / 0.68) : 0;
    const hasAir = lift > 0.001;
    const fullAir = lift >= 0.999;
    this._tailTick = (this._tailTick + 1) & 1023;
    const updateTailMesh = move > 0.01 || speedNorm > 0.04 || emB > 0 || (this._tailTick & 1) === 0;

    for (let si = 0; si < this.sides.length; si++) {
      const sideObj = this.sides[si];
      const s = sideObj.s, arm = sideObj.arm, elbow = sideObj.elbow, sleeveNode = sideObj.sleeveNode;
      const leg = sideObj.leg, knee = sideObj.knee, ankle = sideObj.ankle, tail = sideObj.tail;

      let gLeg = 0, gKnee = 0, gAnkle = 0, gLegZ = s * 0.041;
      let gArmX = -0.113, gArmY = 0, gArmZ = s * (0.132 + 0.021 * breath), gElbow = 0.263;
      if (!fullAir) {
        const flyingStep=sideObj.swingTime,swing=sideObj.swing;
        const footLift=sideObj.floor;
        const anklePitch = s < 0 ? ik.leftAnklePitch : ik.rightAnklePitch;
        const z = sideObj.stepZ;
        const stairClearance = ik.stairBlend * 0.08 * swing;
        const heelKick=run*run*.118*(1-smooth((flyingStep-.19)/.42));
        const targetReach = hipHeight - footLift - 0.116 + .06*Math.sin(anklePitch) - move * swing * (0.105 + run * 0.084 + heelKick + stairClearance) * (1 - 0.42 * smooth((flyingStep - 0.417) * 2.06));
        const y = clamp(targetReach, 0.34, Math.sqrt(Math.max(0.002, 0.834 * 0.834 - z * z)));
        const a = 0.424, b2 = 0.411;
        const bend = Math.acos(clamp((y * y + z * z - a * a - b2 * b2) / (2 * a * b2), -1, 1));
        const thigh = Math.atan2(-z, y) + Math.atan2(b2 * Math.sin(bend), a + b2 * Math.cos(bend));

        gLeg = emB > 0 ? mix(thigh, s < 0 ? emP.leftLeg : emP.rightLeg, emB) : thigh;
        gKnee = emB > 0 ? mix(-bend, s < 0 ? emP.leftKnee : emP.rightKnee, emB) : -bend;
        gAnkle = emB > 0 ? mix(bend - thigh - 0.22 * move * swing + anklePitch, s < 0 ? emP.leftAnkle : emP.rightAnkle, emB) : (bend - thigh - 0.22 * move * swing + anklePitch);
        const emLegZ = s < 0 ? emP.leftLegZ : emP.rightLegZ;
        gLegZ = emB > 0 ? mix(s * 0.041, emLegZ ? emLegZ : s * 0.041, emB) : (s * 0.041);

        const armSwing = move * Math.cos(phase-.13) * s;
        const shoulderOpen = crouch * 0.34 * (1 - lift);
        gArmX = -0.113 + armSwing * (0.49 + 0.34 * run) - shoulderOpen * 0.4 - .12*move*run;
        gArmY = s * shoulderOpen * 0.3 + this.pelvisLag * .36;
        gArmZ = s * (0.132 + 0.021 * breath + shoulderOpen + .09 * run) + .10 * this.settle * this.settleSide;
        gElbow = 0.263 + 0.158 * move + 0.80 * move * run + (.12+.19*run) * armSwing + 0.22 * crouch;
        if (emB > 0) {
          const emArm = s < 0 ? emP.leftArm : emP.rightArm;
          const emElbow = s < 0 ? emP.leftElbow : emP.rightElbow;
          gArmX = mix(gArmX, emArm[0], emB);
          gArmY = mix(gArmY, emArm[1], emB);
          gArmZ = mix(gArmZ, emArm[2], emB);
          gElbow = mix(gElbow, emElbow, emB);
        }
      }

      if (hasAir) {
        const wingThigh = mix(-0.82, -1.04, fastRatio) + 0.52 * hoverRatio + 0.66 * flareK + s * 0.07 + 0.055 * Math.sin(t * 2.58 + s) - this._thrust*.17;
        const wingKnee = mix(-0.34, -0.18, fastRatio) - 0.18 * hoverRatio - 0.26 * flareK + s * 0.09 - 0.045 * Math.sin(t * 2.58 + s);
        const swordThigh = s > 0 ? 0.24 : -0.22;
        const swordKnee = s > 0 ? -0.32 : -0.20;
        const airThigh = mix(wingThigh, swordThigh, swordBlend);
        const airKnee = mix(wingKnee, swordKnee, swordBlend);
        leg.rotation.x = mix(gLeg, airThigh, lift);
        leg.rotation.z = mix(gLegZ, s * (0.041 + 0.082 * (1 - swordBlend * 0.4)), lift);
        knee.rotation.x = mix(gKnee, airKnee, lift);
        ankle.rotation.x = mix(gAnkle, mix(0.04 - 0.18 * flareK, 0.06, swordBlend), lift);

        const wingArmX = mix(0.56, 0.78, fastRatio) - 0.24 * hoverRatio - 0.36 * flareK + s*.15*this.wingLag;
        const wingArmZ = s * (mix(1.16, 1.02, fastRatio) + 0.16 * hoverRatio + 0.18 * flareK + 0.045 * Math.sin(2.51 * t + s * 0.59)-this._thrust*.23);
        const swordArmX = s > 0 ? 0.62 : -0.26;
        const swordArmY = s > 0 ? -0.22 : 0.18;
        const swordArmZ = s * (s > 0 ? 0.32 : 0.48);
        const swordElbow = s > 0 ? 0.92 : 0.36;
        arm.rotation.set(
          mix(gArmX, mix(wingArmX, swordArmX, swordBlend), lift),
          mix(gArmY, mix(s * lift * 0.20, swordArmY, swordBlend), lift),
          mix(gArmZ, mix(wingArmZ, swordArmZ, swordBlend), lift)
        );
        elbow.rotation.x = mix(gElbow, mix(0.28 + 0.12 * hoverRatio, swordElbow, swordBlend), lift);
      } else {
        leg.rotation.x = gLeg;
        leg.rotation.z = gLegZ;
        knee.rotation.x = gKnee;
        ankle.rotation.x = gAnkle;
        arm.rotation.set(gArmX, gArmY, gArmZ);
        elbow.rotation.x = gElbow;
      }

      if (sleeveNode) {
        const raisedPitch = arm.rotation.x + elbow.rotation.x;
        const gravCompX = -clamp(raisedPitch * 0.68, -0.35, 1.38);
        const gravCompZ = -clamp(arm.rotation.z * 0.42, -0.52, 0.52);
        const sitLiftX = sitFactor * 0.45;
        sleeveNode.rotation.set(
          gravCompX + sitLiftX - springs.sleeveTrail * 0.65 - lift * 0.28,
          0,
          gravCompZ + s * 0.06 + springs.sleeveSway
        );
        sleeveNode.scale.set(1, mix(1, 0.42, sitFactor), mix(1, 0.68, sitFactor));
      }

      if (wingsVis) {
        this._updateWings(sideObj, s, t, air, bank, hoverRatio, fastRatio, glideRatio, flareK, glideFlight, soft, rootOpen, midOpen, tipOpen);
      }

      if (tail.node.visible) {
        tail.node.position.x = s * mix(0.098, 0.028, tuck);
        tail.node.scale.set(mix(1, 0.26, tuck), mix(1, 0.22, tuck), mix(1, 0.36, tuck));
        tail.node.rotation.set(
          -0.18 - 0.14 * lift - 0.88 * sitFactor - springs.scarfLift * (0.45 + swordBlend * 0.45) - 0.06 * move,
          0,
          springs.scarfSway * 0.55 + 0.038 * (1 - tuck) * Math.sin(t * 2.3 + s)
        );
        if (updateTailMesh) {
          this._updateTailVerts(tail, s, t, move, speedNorm, swordBlend, lift, soft, springs.scarfSway, emB > 0);
        }
      }
    }
  }

  _updateTailVerts(tail, s, t, move, speedNorm, swordBlend, lift, soft, scarfSway, syncBox = false) {
    const attr = tail.attr;
    const arr = attr.array;
    const base = tail.base;
    const count = attr.count;
    const swayScale = soft ? 0 : (0.45 + 0.55 * move + speedNorm * 0.75 + swordBlend * 0.65);
    const freqA = 3.8 + speedNorm * 3.2;
    const freqB = 4.0 + speedNorm * 2.8;
    const zAmp = 0.034 + 0.052 * lift + 0.045 * swordBlend + 0.028 * speedNorm;
    const swayTerm = scarfSway * 0.045;
    for (let j = 0; j < count; j++) {
      const j3 = j * 3;
      const u = ((j / 3) | 0) * (1 / 12);
      const wind = soft ? 0 : Math.sin(freqA * t - u * 6.03 + s);
      const zWave = soft ? 0 : Math.cos(freqB * t - u * 7 + s);
      arr[j3]     = base[j3]     + (0.036 * swayScale * wind + swayTerm) * u;
      arr[j3 + 1] = base[j3 + 1];
      arr[j3 + 2] = base[j3 + 2] + u * zAmp * zWave;
    }
    attr.needsUpdate = true;
    if (syncBox && tail.geom.boundingBox) tail.geom.boundingBox.setFromBufferAttribute(attr);
  }

  _updateHemVerts(lift, swordBlend, move, slopeKneeBoost, minHemLocalY, turnL, turnR) {
    const hp = this._hemPrev;
    if (Math.abs(hp.lift - lift) < 2e-4 &&
        Math.abs(hp.swordBlend - swordBlend) < 2e-4 && Math.abs(hp.move - move) < 2e-4 &&
        Math.abs(hp.slopeKneeBoost - slopeKneeBoost) < 2e-4 && Math.abs(hp.minHemLocalY - minHemLocalY) < 2e-4 &&
        Math.abs(hp.turnL - turnL) < 2e-4 && Math.abs(hp.turnR - turnR) < 2e-4) {
      return;
    }
    hp.lift = lift; hp.swordBlend = swordBlend; hp.move = move;
    hp.slopeKneeBoost = slopeKneeBoost; hp.minHemLocalY = minHemLocalY;
    hp.turnL = turnL; hp.turnR = turnR;

    const { base, attr, mesh } = this.hem;
    const arr = attr.array;
    const count = attr.count;
    const groundWeight = 1 - lift * (1 - swordBlend);
    const flareK = 0.58 * move + 0.42 * slopeKneeBoost + swordBlend * 0.32;
    const zPushK = 1.12 + 0.28 * slopeKneeBoost;
    for (let j = 0; j < count; j++) {
      const j3 = j * 3;
      const x = base[j3], y = base[j3 + 1], z = base[j3 + 2];
      let side = 0.5 + x * 9;
      if (side < 0) side = 0; else if (side > 1) side = 1;
      const step = turnL + (turnR - turnL) * side;
      const negY = -y + 0.032;
      let absZ = (z < 0 ? -z : z) * 12;
      if (absZ > 1) absZ = 1;
      const pull = (negY > 0 ? negY : 0) * absZ * groundWeight;
      const flareOut = 1 + pull * flareK;
      const zPush = step * z < 0 ? step * pull * zPushK : 0;
      let outX = x * flareOut;
      let outY = y;
      let outZ = z - zPush + swordBlend * (y < 0 ? -y : 0) * 0.22;
      if (outY < minHemLocalY) {
        const excess = minHemLocalY - outY;
        outY = minHemLocalY;
        outX *= 1 + excess * 0.55;
        outZ += (outZ <= 0 ? -1 : 1) * excess * 0.42;
      }
      arr[j3] = outX;
      arr[j3 + 1] = outY;
      arr[j3 + 2] = outZ;
    }
    attr.needsUpdate = true;
    if (mesh.geometry.boundingBox) mesh.geometry.boundingBox.setFromBufferAttribute(attr);
  }

  dispose() {
    this._disposeRig();
    if (this._footShadeGeo) { this._footShadeGeo.dispose(); this._footShadeGeo = null; }
    if (this._footShadeMat) { this._footShadeMat.dispose(); this._footShadeMat = null; }
    this.footShade = null;
    this.root.removeFromParent();
    this.mat.dispose();
    this.glow.dispose();
  }
}
