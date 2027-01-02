// SPDX-License-Identifier: MPL-2.0
import { cloudChain, chainIslets, chainRings } from './outeranchors.js';
import * as T from './three.module.min.js';
import { SceneBatch as Batch, TAU, rgb, tint, tone, buildTree, makeSign, disposeGroup, clearGroup, staticDrawBounds } from './geometry.js';
import { clamp, smooth, mix, random, lakeY } from './atlas.js';
import { haloMap } from './craft.js';
import {SeasonalScene,LeafJourney} from './scenery.js';
import {springStele} from './sageinscriptions.js';
import {L} from './walklang.js';
import { REGION_LANDMARK_DEFS, regionLandmarkDefs, OPEN_WORLD_UPDRAFTS, VISTA_POINTS } from './realms.js';
import { allLandmarkDefs } from './sanctuaries.js';
import { OCEAN_Y, WETLAND_Y, OPEN_WORLD_ROADS, macroTerrainY, openWorldFloorY, coastShoreX, bambooSprig } from './openworld.js';
import { addRegionalWildlife, pruneWildlifeRegistry, triggerCoastGullLift } from './wildlife.js';

export { REGION_LANDMARK_DEFS, regionLandmarkDefs, OPEN_WORLD_UPDRAFTS, VISTA_POINTS, allLandmarkDefs };

const STELE_INSCRIPTIONS = Object.freeze([
  '石碑一铭文：「山不辞土，故能成其高；水不辞流，故能就其深。」',
  '石碑二铭文：「行至水穷处，坐看云起时；静气生万象，清风自远来。」',
  '石碑三铭文：「一念成林木，四时化山海；慢行自有境，心安即归途。」'
]);

const VISTA_QUOTES = Object.freeze({
  vista_hotspring: '雪峰远眺台 · 远山云海之下，樱花湖、蔚蓝海岸与晨曦木屋尽收眼底',
  vista_ruins: '古塔远望台 · 千年石墙静立峡谷之巅，微风携着松香掠过远方湖湾',
  vista_autumn: '银杏风筝高坡 · 金色麦浪一路倾泻向东，远处红白灯塔与海天相接',
  vista_coast: '海角灯塔栈桥 · 潮声轻拍金沙，循东南河道向西北可一路回到晨曦木屋'
});

const basaltCache = [];
function basaltPoints(variant) {
  const idx = Math.abs(variant) % 6;
  if (!basaltCache[idx]) {
    const g = new T.IcosahedronGeometry(1, 1);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    const arr = new Float32Array(nonIdx.getAttribute('position').array);
    const seed = idx * 17.3 + 5.1;
    for (let i = 0; i < arr.length; i += 3) {
      const x = arr[i], y = arr[i + 1], z = arr[i + 2];
      const n = Math.sin(x * 3.5 + seed) * Math.cos(y * 3.1 - seed) * 0.16 + Math.sin(z * 4.1 + x * 2.2 + seed) * 0.11;
      const k = 1 + n;
      arr[i] = x * k;
      arr[i + 1] = y * (k + (y < 0 ? 0.08 : -0.04));
      arr[i + 2] = z * k;
    }
    g.dispose();
    if (nonIdx !== g) nonIdx.dispose();
    basaltCache[idx] = arr;
  }
  return basaltCache[idx];
}

function addRock(b, x, y, z, rx, ry, rz, col, capCol, rot, variant = 0) {
  b.add(basaltPoints(variant), x, y, z, rx, ry, rz, col, rot, 0, 0.13);
  if (capCol) b.add(basaltPoints(variant + 2), x, y + ry * 0.50, z, rx * 0.78, ry * 0.28, rz * 0.76, capCol, rot, 0, 0.09);
}

function glowSprite(halo, color, opacity, scale, x, y, z, parent) {
  const s = new T.Sprite(new T.SpriteMaterial({
    map: halo, color, transparent: true, opacity,
    blending: T.AdditiveBlending, depthWrite: false
  }));
  s.userData.ownMaterial = s.userData.shared = s.userData.noOcclude = true;
  s.position.set(x, y, z);
  s.scale.set(scale, scale, 1);
  parent.add(s);
  return s;
}

function markNoOcclude(obj) {
  if (obj) obj.userData.noOcclude = true;
  return obj;
}

function addTimberBench(b, x, y, z, yaw, woodCol = '#9c683d', legCol = '#5c3b25') {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  b.box(x, y + 0.46, z, 2.15, 0.10, 0.54, woodCol, [0, -yaw, 0]);
  b.box(x - s * 0.24, y + 0.78, z + c * 0.24, 2.15, 0.36, 0.08, legCol, [0.14, -yaw, 0]);
  for (const off of [-0.78, 0.78]) {
    b.box(x + c * off, y + 0.22, z + s * off, 0.12, 0.44, 0.46, legCol, [0, -yaw, 0]);
  }
}

function distToOpenWorldRoad(x, z) {
  let best = Infinity;
  for (let i = 0; i < OPEN_WORLD_ROADS.length; i++) {
    const r = OPEN_WORLD_ROADS[i];
    const pts = r.points;
    let d2Best = Infinity;
    for (let j = 0; j < pts.length - 1; j++) {
      const ax = pts[j][0], az = pts[j][1];
      const bx = pts[j + 1][0], bz = pts[j + 1][1];
      const vx = bx - ax, vz = bz - az;
      const len2 = vx * vx + vz * vz;
      let t = len2 > 1e-8 ? ((x - ax) * vx + (z - az) * vz) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - (ax + vx * t), dz = z - (az + vz * t);
      const d2 = dx * dx + dz * dz;
      if (d2 < d2Best) d2Best = d2;
    }
    const margin = Math.sqrt(d2Best) - r.width * 0.5;
    if (margin < best) best = margin;
  }
  return best;
}

function addStoneLantern(b, lit, halo, parent, x, y, z, evening, winter, addLamp, wx, wy, wz) {
  b.tube(x, y + 0.18, z, 0.42, 0.36, 0.34, '#767a78', 6);
  b.tube(x, y + 0.76, z, 0.16, 0.84, 0.14, '#6d7270', 6);
  b.tube(x, y + 1.24, z, 0.34, 0.14, 0.34, '#888c8a', 6);
  lit.tube(x, y + 1.48, z, 0.20, 0.32, 0.20, evening ? '#ffe088' : '#f2e8cc', 6);
  b.tube(x, y + 1.80, z, 0.52, 0.28, 0.09, winter ? '#e6f4fc' : '#6c7270', 6);
  if (evening) {
    glowSprite(halo, 0xffcc70, 0.50, 2.2, x, y + 1.48, z, parent);
    addLamp(wx, wy + 1.50, wz, 1.85, '#ffc86e', 0.07, false);
  }
}

function addBambooStalk(b, x, y, z, h, leanX, leanZ, stalkA, stalkB, nodeCol, winter, rand) {
  const segs = 5;
  const col = tint(stalkA, stalkB, rand() * 0.75);
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs;
    const x0 = x + leanX * t0 * t0, z0 = z + leanZ * t0 * t0;
    const x1 = x + leanX * t1 * t1, z1 = z + leanZ * t1 * t1;
    const y0 = y + s * h / segs, y1 = y + (s + 1) * h / segs;
    b.branch([x0, y0, z0], [x1, y1, z1], 0.074 - 0.008 * s, 0.066 - 0.008 * s, s % 2 ? tone(col, 0.92) : col, 5, 0.018 * t1);
    if (s < segs - 1) b.tube(x1, y1, z1, 0.084 - 0.008 * s, 0.036, 0.084 - 0.008 * s, nodeCol, 5, undefined, 0.018 * t1);
    if (s >= 2) {
      for (let l = 0; l < 3; l++) {
        const la = rand() * TAU, ll = 0.55 + rand() * 0.45;
        const reach=ll+.15+rand()*.35;
        bambooSprig(b,x1,y1,z1,la,reach,tint(winter?'#bbcfd4':'#4a9a62',winter?'#e3f0f2':'#a9d666',rand()),winter);
      }
    }
  }
}

function addSnowPine(b, x, y, z, h, w, rand) {
  b.tube(x, y + h * 0.25, z, 0.24, h * 0.55, 0.14, '#5a3c2d', 6);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const ty = y + h * (0.30 + t * 0.60);
    const rad = w * (1.12 - t * 0.74);
    const col = tint('#245547', '#4a7a6a', t * 0.7 + rand() * 0.2);
    b.tube(x, ty, z, rad, h * 0.28, rad * 0.08, col, 7, [0, i * 0.55, 0], 0.025);
    b.tube(x, ty + h * 0.055, z, rad * 0.88, h * 0.19, rad * 0.06, '#eaf6fc', 7, [0, i * 0.55, 0], 0.026);
  }
}

function addVistaSignpost(mgr, parent, x, z, lines, vistaId, yaw = 0) {
  const y = mgr.groundY(x, z);
  const b = new Batch(1400 + Math.round(Math.abs(x * 7 + z * 11)));
  b.box(x, y + 0.78, z, 0.13, 1.72, 0.13, '#68442c', [0, yaw, 0]);
  b.box(x, y + 1.38, z, 1.78, 0.52, 0.13, '#4c3324', [0, yaw, 0]);
  b.box(x, y + 1.68, z, 1.88, 0.08, 0.24, mgr.park.season === 4 ? '#e6f4fc' : '#5e3f2a', [0, yaw, 0]);
  const mesh = b.mesh(parent, mgr.park.mat, false, true);
  markNoOcclude(mesh);
  makeSign(parent, lines, [x + 0.085 * Math.sin(yaw), y + 1.38, z + 0.085 * Math.cos(yaw)], yaw, 1.72, true);
  mgr._addHit({ type: 'vista-sign', vistaId, title: lines[0] + ' · 远眺观景' }, x, y + 1.38, z, 1.25);
  mgr._addBlock(x, z, 0.34);
}

// =========================================================================
// 1. 雪山温泉 · 听雪汤池 (hotspring: 56.0, -158.0, y≈12.50; vista: 66.0, -176.0, y≈18.50)
// =========================================================================
function buildHotSpring(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const cx = 56.0, cz = -158.0;
  const baseY = mgr.groundY(cx, cz);
  const evening = park.light >= 3, night = park.light === 4;
  const g = new T.Group(); g.name = 'RegionHotSpring'; g.position.set(cx, baseY, cz); parent.add(g);
  const bSolid = new Batch(1101), bDecor = new Batch(1102), lit = new Batch(1103), rand = bDecor.rand;
  // 汤池入口铺砾，中间保留两米以上的空隙。
  for(let i=0;i<24;i++){
    const d=i%12, x=-6.7+.29*d+(i<12?1.42:-1.42),z=8.1-.35*d+(i<12?1.1:-1.1);
    const y=mgr.groundY(cx+x,cz+z)-baseY;
    bDecor.ell(x,y-.06,z,.18,.16,.24,'#788783',[0,.72,.12]);
    bDecor.ell(x,y+.026,z,.17,.11,.21,'#eaf6ff',[0,.72,.12]);
  }

  // 天然梯级岩石温泉池：下池中心 (1.8, -1.2)，上池中心 (4.2, -4.8) 抬高 +1.30m 形成醒目叠水落差
  const lowX = 1.8, lowZ = -1.2;
  const hiX = 4.2, hiZ = -4.8;
  // 池底深玄武岩钵体（下探防悬空）
  bDecor.tube(lowX, -0.32, lowZ, 4.15, 0.62, 3.85, '#2b3b42', 18);
  bDecor.tube(hiX, 0.54, hiZ, 2.75, 1.60, 2.55, '#2c3d44', 14);
  // 下池环绕自然叠岩（降低前缘西南侧围石高度，让初入视野直接看见碧泉与热雾）
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    const rx = lowX + Math.cos(a) * 3.85, rz = lowZ + Math.sin(a) * 3.25;
    if (Math.hypot(rx - 1.2, rz - 0.1) < 1.55) continue;
    const frontRim = Math.sin(a) > 0.1 || Math.cos(a) < -0.2;
    const sc = (0.58 + rand() * 0.46) * (frontRim ? 0.62 : 1.0);
    const ryOff = frontRim ? (0.04 + rand() * 0.08) : (0.16 + rand() * 0.16);
    addRock(bDecor, rx, ryOff, rz, sc * 1.15, sc * 0.66, sc, tint('#444d54', '#69727a', rand()), '#eef7fc', [0, a, 0], i);
  }
  // 上池自然跌水玄武岩圈
  for (let i = 0; i < 11; i++) {
    const a = i * TAU / 11;
    const rx = hiX + Math.cos(a) * 2.55, rz = hiZ + Math.sin(a) * 2.30;
    const sc = 0.65 + rand() * 0.48;
    addRock(bDecor, rx, 1.27 + rand() * 0.25, rz, sc * 1.2, sc * 0.85, sc, tint('#3d474e', '#5d6770', rand()), '#edf7fc', [0, a, 0], i + 3);
  }
  mgr._addBlock(cx + hiX, cz + hiZ, 2.25);

  // 竹制引水筒（自上池引泉水注入下池，提升跌水落差）
  bDecor.beam([hiX - 1.4, 1.80, hiZ + 1.55], [lowX + 1.6, 0.88, lowZ - 1.45], 0.14, 0.14, '#6e9a54');
  bDecor.tube(lowX + 1.85, 0.52, lowZ - 1.65, 0.055, 1.18, 0.05, '#598245', 6);
  // 泉水倾落透明水柱
  const spoutMat = new T.MeshBasicMaterial({ color: '#b8f8f5', transparent: true, opacity: 0.72, depthWrite: false });
  const spout = new T.Mesh(new T.CylinderGeometry(0.055, 0.09, 0.92, 8), spoutMat);
  spout.position.set(lowX + 1.56, 0.44, lowZ - 1.42);
  spout.userData.ownMaterial = true; markNoOcclude(spout); g.add(spout);

  // 常年不冻的温润碧蓝矿泉水体（上下两池）
  const makePoolMat = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {
      clock: park.time,
      deep: { value: rgb(night ? '#1c6b78' : '#2ea8ae') },
      warm: { value: rgb(night ? '#6fe6df' : '#9ff5ee') }
    },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float clock; uniform vec3 deep,warm;
      void main(){
        float r=length(vP);
        float w=sin(r*4.2-clock*2.2)*.5+.5;
        float shimmer=sin(vP.x*3.4+clock*1.4)*cos(vP.y*3.1-clock*1.1)*.5+.5;
        vec3 col=mix(deep,warm,clamp(.28+w*.34+shimmer*.24,0.,1.));
        float edge=1.-smoothstep(2.9,3.95,r);
        gl_FragColor=vec4(col,.84*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const lowPoolGeo = new T.CircleGeometry(3.75, 32); lowPoolGeo.rotateX(-Math.PI / 2);
  const lowPool = new T.Mesh(lowPoolGeo, makePoolMat());
  lowPool.scale.set(1.0, 1.0, 0.84);
  lowPool.position.set(lowX, 0.08, lowZ);
  lowPool.userData.ownMaterial = true; markNoOcclude(lowPool); g.add(lowPool);

  const hiPoolGeo = new T.CircleGeometry(2.35, 24); hiPoolGeo.rotateX(-Math.PI / 2);
  const hiPool = new T.Mesh(hiPoolGeo, makePoolMat());
  hiPool.position.set(hiX, 1.37, hiZ);
  hiPool.userData.ownMaterial = true; markNoOcclude(hiPool); g.add(hiPool);

  // 木质汤池廊檐与观雪木台（位于西/南缘）
  const cedar = '#6d4329', deckWood = '#a87246', roofDark = '#30434c', snow = '#edf7fc';
  // 观雪木台（覆及干台长椅 (-1.6, 2.0)，下方立柱入地防悬空）
  bDecor.box(-1.6, 0.02, 2.0, 4.4, 0.16, 3.0, deckWood);
  for (const sx of [-3.5, 0.3]) for (const sz of [0.7, 3.3]) {
    bDecor.box(sx, -0.55, sz, 0.18, 1.25, 0.18, cedar);
  }
  addTimberBench(bDecor, -1.6, 0.10, 2.0, 0.55, '#be8752', '#643f28');
  // 汤池木质半廊檐（四柱挑檐，覆盖西北半侧，绝不阻挡入池与镜头视线）
  const px0 = -3.4, px1 = 0.2, pz0 = -3.8, pz1 = -0.8;
  for (const [px, pz] of [[px0, pz0], [px1, pz0], [px0, pz1], [px1, pz1]]) {
    bSolid.tube(px, 1.48, pz, 0.13, 3.15, 0.12, cedar, 8);
    bSolid.tube(px, 0.06, pz, 0.22, 0.20, 0.20, '#6e7378', 8);
    mgr._addBlock(cx + px, cz + pz, 0.28);
  }
  bSolid.beam([px0, 2.95, pz0], [px1, 2.95, pz0], 0.16, 0.16, cedar);
  bSolid.beam([px0, 2.95, pz1], [px1, 2.95, pz1], 0.16, 0.16, cedar);
  bSolid.beam([px0, 2.95, pz0], [px0, 2.95, pz1], 0.16, 0.16, cedar);
  bSolid.beam([px1, 2.95, pz0], [px1, 2.95, pz1], 0.16, 0.16, cedar);
  // 双坡微翘木檐与厚实积雪顶
  bSolid.box((px0 + px1) * 0.5, 3.38, (pz0 + pz1) * 0.5 - 0.85, 4.75, 0.16, 2.25, roofDark, [-0.26, 0, 0]);
  bSolid.box((px0 + px1) * 0.5, 3.38, (pz0 + pz1) * 0.5 + 0.85, 4.75, 0.16, 2.25, roofDark, [0.26, 0, 0]);
  bSolid.box((px0 + px1) * 0.5, 3.49, (pz0 + pz1) * 0.5 - 0.85, 4.82, 0.12, 2.30, snow, [-0.26, 0, 0]);
  bSolid.box((px0 + px1) * 0.5, 3.49, (pz0 + pz1) * 0.5 + 0.85, 4.82, 0.12, 2.30, snow, [0.26, 0, 0]);
  // 廊下挂暖红纸灯笼与木质毛巾汤桶
  lit.tube(-1.6, 2.42, -0.95, 0.16, 0.30, 0.14, evening ? '#ffe08a' : '#fff0cb', 8);
  glowSprite(halo, 0xffc668, evening ? 0.55 : 0.22, 2.4, -1.6, 2.42, -0.95, g);
  mgr._addLamp(cx - 1.6, baseY + 2.45, cz - 0.95, 2.2, '#ffc668', 0.06, true);
  // 池边桧木汤桶与竹勺
  bDecor.tube(-0.75, 0.22, 0.65, 0.22, 0.26, 0.25, '#d8aa6e', 10);
  bDecor.tube(-0.75, 0.24, 0.65, 0.24, 0.04, 0.24, '#8d5b34', 10);
  // 温润石灯笼（西南石灯移出木台外缘至 (-4.4, 0, 3.8) 绝不压角）
  addStoneLantern(bDecor, lit, halo, g, -4.4, 0.0, 3.8, evening, true, (...a) => mgr._addLamp(...a), cx - 4.4, baseY, cz + 3.8);
  addStoneLantern(bDecor, lit, halo, g, 5.2, 0.0, 1.8, evening, true, (...a) => mgr._addLamp(...a), cx + 5.2, baseY, cz + 1.8);

  // 苍劲环抱雪松（避开 visit (49.5,-149.5) 与眺望路径）
  for (const [tx, tz, th, tw] of [[-7.2, -4.5, 8.6, 2.4], [8.6, -4.8, 9.4, 2.6], [7.8, 5.2, 7.8, 2.2], [-4.8, -7.8, 9.0, 2.5], [1.2, -9.2, 8.4, 2.3]]) {
    const ty = mgr.groundY(cx + tx, cz + tz) - baseY;
    addSnowPine(bDecor, tx, ty - 0.15, tz, th, tw, rand);
    mgr._addBlock(cx + tx, cz + tz, 0.52);
  }

  markNoOcclude(bSolid.mesh(g, park.mat, true, true));
  markNoOcclude(bDecor.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  // 双层袅袅温泉热雾羽流（18-22 缕低层厚柔贴水氤氲 + 高层随风斜飘暖雾）
  const steamSprites = [];
  const steamCount = park.quality === 1 ? 8 : 20;
  for (let i = 0; i < steamCount; i++) {
    const isUpperLayer = i % 2 === 1;
    const spCol = isUpperLayer ? (evening ? 0xffe4be : 0xf4fcff) : (evening ? 0xffefd6 : 0xf8fdff);
    const sp = glowSprite(halo, spCol, isUpperLayer ? 0.22 : 0.36, 2.4, lowX, 0.5, lowZ, g);
    steamSprites.push({ sp, seed: i / steamCount, hi: i >= steamCount - 5, upper: isUpperLayer });
  }
  mgr._addLoop(t => {
    const soakBoost = mgr._activeSoak ? 1.38 : 1.0;
    for (let i = 0; i < steamSprites.length; i++) {
      const it = steamSprites[i];
      const rate = it.upper ? 0.19 : 0.26;
      const f = park.soft ? (it.seed * 0.7 + 0.15) : ((t * rate + it.seed) % 1);
      const bx = it.hi ? hiX : lowX, bz = it.hi ? hiZ : lowZ;
      const by0 = it.hi ? 1.48 : 0.20;
      const rise = it.upper ? 4.3 : 2.2;
      const driftX = it.upper ? f * 0.95 : 0;
      it.sp.position.set(
        bx + driftX + Math.sin(f * 5.2 + it.seed * TAU) * (0.85 + f * 0.95),
        by0 + f * rise,
        bz + Math.cos(f * 4.5 + it.seed * TAU) * (0.75 + f * 0.85)
      );
      const sc = (it.upper ? (2.1 + f * 3.6) : (2.2 + f * 2.1)) * (it.hi ? 0.84 : 1.0);
      it.sp.scale.set(sc, sc * 0.82, 1);
      const baseOp = it.upper ? 0.22 : 0.36;
      it.sp.material.opacity = clamp(baseOp * Math.sin(f * Math.PI) * soakBoost, 0, 0.52);
    }
  }, cx, cz, 82);

  // 温泉互动：池边下台阶入池泡温泉赏雪 + 干木台长椅小憩分开
  mgr._addHit({ type: 'hotspring-soak', title: '入池泡温泉赏雪 · 暖泉听松' }, cx + 1.2, baseY + 0.75, cz + 0.1, 2.1);
  mgr._addHit({ type: 'hotspring-deck-rest', title: '在观雪木台长椅小憩赏雪' }, cx - 1.6, baseY + 0.75, cz + 2.0, 1.45);

  // 雪山眺望台 (vista_hotspring: 66.0, -176.0, y≈18.50) — 俯瞰湖泊、大海与木屋全景
  const vx = 66.0, vz = -176.0, vy = mgr.groundY(vx, vz);
  const vg = new T.Group(); vg.name = 'SnowPeakVistaDeck'; vg.position.set(vx, vy, vz); parent.add(vg);
  const vb = new Batch(1108);
  vb.tube(0, -1.35, 0, 4.4, 2.7, 4.1, '#58626b', 10);
  vb.tube(0, 0.04, 0, 4.2, 0.14, 4.2, '#9e6c42', 10);
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI * 0.5 + i * 0.26;
    const rx = Math.cos(a) * 3.9, rz = Math.sin(a) * 3.9;
    vb.box(rx, 0.52, rz, 0.12, 0.98, 0.12, cedar);
    if (i < 3) {
      const a2 = Math.PI * 0.5 + (i + 1) * 0.26;
      vb.beam([rx, 0.92, rz], [Math.cos(a2) * 3.9, 0.92, Math.sin(a2) * 3.9], 0.09, 0.10, '#c28c56');
    }
  }
  addTimberBench(vb, -1.6, 0.08, -1.4, 2.72);
  markNoOcclude(vb.mesh(vg, park.mat, false, true));
  addVistaSignpost(mgr, parent, vx + 2.2, vz + 1.8, ['雪山眺望台', '远眺湖海与晨曦木屋'], 'vista_hotspring', -2.65);
}

// =========================================================================
// 2. 海滨小镇 · 潮声灯塔 (coast: 132.0, 34.0; pier y=+0.65; OCEAN_Y=-0.52)
// =========================================================================
function buildCoastTown(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const evening = park.light >= 3, night = park.light === 4, winter = park.season === 4;
  const g = new T.Group(); g.name = 'RegionCoastTown'; parent.add(g);
  const bSolid = new Batch(1121), bDecor = new Batch(1122), lit = new Batch(1123), rand = bDecor.rand;
  const split=park.streamOptions?.coast!==false;
  // Preserve the order and random stream of every original face. Flushing the
  // arrays without reseeding avoids a new variation of paint, snow or timber.
  const flush=(b,name,mat=park.mat)=>{
    if(!split||!b.p.length)return;
    const mesh=b.mesh(g,mat,false,true);
    mesh.name=name;markNoOcclude(mesh);
    b.resetBuffers();
  };
  for(const side of [-1,1])for(let j=0;j<7;j++){
    const x=119.4+j*.99,z=36.7-j*.23+side*(2.50+.28*Math.sin(j*3.61));
    const y=mgr.groundY(x,z);
    for(let k=0;k<5;k++){
      const a=k*2.4,h=.21+.16*Math.cos(a+j);
      bSolid.tri([x-.08,y-.06,z],[x+.08,y-.06,z],[x+.3*Math.cos(a),y+h,z+.28*Math.sin(a)],winter?'#c1ccbf':'#89a355',.042);
    }
    if(j%3===0)bSolid.ell(x,y-.04,z,.42,.21,.29,'#a78c76',[.04,j,.19]);
  }

  // A. 海角红白条纹高耸灯塔 (132.0, 17.5)，花岗岩海角基台深扎海底 y=-3.0m，塔顶至 y≈18.5m（数百米山巅清晰可见！）
  const lx = 132.0, lz = 17.5;
  const capeBaseY = Math.max(1.35, mgr.groundY(lx, lz));
  // 礁石海角与连接沙滩的天然花岗岩石堤
  bSolid.tube(lx, capeBaseY - 2.4, lz, 4.6, 4.8, 3.6, '#5c646c', 12);
  for (let s = 1; s <= 4; s++) {
    const u = s / 5;
    addRock(bDecor, mix(124.2, lx, u), mix(0.2, capeBaseY - 0.5, u), mix(20.4, lz, u), 1.5, 0.95, 1.4, '#606870', winter ? '#eaf4fa' : '#7b8286', [0, u * 2.1, 0], s);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    addRock(bDecor, lx + Math.cos(a) * 4.2, capeBaseY - 1.3 + rand() * 0.5, lz + Math.sin(a) * 4.2, 1.35, 1.05, 1.25, '#555d66', winter ? '#eaf4fa' : '#7b8286', [0, a, 0], i);
  }
  // 7 节红白相间锥形灯塔塔身
  const stripes = 7, towerH = 12.6, segH = towerH / stripes;
  for (let i = 0; i < stripes; i++) {
    const t0 = i / stripes, t1 = (i + 1) / stripes;
    const rBot = mix(2.35, 1.38, t0), rTop = mix(2.35, 1.38, t1);
    const col = i % 2 === 0 ? '#f5eedc' : '#b63727';
    bSolid.tube(lx, capeBaseY + segH * (i + 0.5), lz, rBot, segH + 0.03, rTop, col, 14);
  }
  // 灯塔圆窗、入口门与观景铁栏廊台
  const galleryY = capeBaseY + towerH;
  bSolid.box(lx - 2.25, capeBaseY + 1.05, lz + 0.45, 0.32, 1.95, 1.05, '#4c3224', [0, 0.25, 0]);
  for (const wy of [3.8, 7.4, 10.6]) {
    lit.box(lx - 1.85, capeBaseY + wy, lz + 0.35, 0.22, 0.62, 0.42, evening ? '#ffdf86' : '#d5eaf2', [0, 0.22, 0]);
  }
  bSolid.tube(lx, galleryY + 0.14, lz, 1.98, 0.28, 1.92, '#2d3942', 14);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, a2 = (i + 1) * TAU / 12;
    const rx = lx + Math.cos(a) * 1.84, rz = lz + Math.sin(a) * 1.84;
    bSolid.box(rx, galleryY + 0.72, rz, 0.08, 0.88, 0.08, '#26323a');
    bSolid.beam([rx, galleryY + 1.12, rz], [lx + Math.cos(a2) * 1.84, galleryY + 1.12, lz + Math.sin(a2) * 1.84], 0.07, 0.07, '#32404a');
  }
  // 灯室玻璃笼、暖光菲涅尔灯芯与红顶铜尖
  const lampY = galleryY + 1.35;
  lit.tube(lx, lampY, lz, 1.12, 1.65, 1.12, evening ? '#ffdf75' : '#ffe8ad', 12);
  // 细金属腰线与顶檐收口，沿用塔身批次。暖铜轮廓与冷色暮海分开。
  bSolid.tube(lx,lampY+.80,lz,1.34,.085,1.37,'#bf8653',12);
  bSolid.tube(lx,lampY-.75,lz,1.27,.09,1.25,'#513a31',12);
  bSolid.tube(lx,lampY+1.88,lz,.18,.16,.125,'#e2b656',8);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    bSolid.box(lx + Math.cos(a) * 1.18, lampY, lz + Math.sin(a) * 1.18, 0.09, 1.72, 0.09, '#2b3740');
  }
  bSolid.tube(lx, lampY + 1.32, lz, 1.34, 1.08, 0.14, '#c23a2e', 12);
  bSolid.tube(lx, lampY + 2.25, lz, 0.06, 1.05, 0.02, '#e2b656', 6);
  mgr._addBlock(lx, lz, 2.75);
  mgr._addLamp(lx, lampY, lz, evening ? 4.2 : 1.6, '#ffda80', 0.04, true);
  const lhHalo = glowSprite(halo, 0xffe084, evening ? 0.92 : 0.34, evening ? 11.5 : 5.2, lx, lampY, lz, g);

  // 旋转暖光光束（双侧 56m 锥形光束 + 柔和距离衰减着色器，数百米外山巅与海面清晰可见！）
  const beamPivot = new T.Group(); beamPivot.name = 'LighthouseBeamPivot'; beamPivot.position.set(lx, lampY, lz); beamPivot.visible = evening || night; g.add(beamPivot);
  const beamMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending,
    uniforms: {
      col: { value: rgb(night ? '#ffdc87' : '#ffb961') },
      uStrength: { value: night ? .42 : evening ? .31 : 0.0 }
    },
    // 由视线与光锥的夹角估计可见厚度。掠过薄边或近距离穿过时不再出现整块实色三角面。
    vertexShader: `varying vec3 vBeam; void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      vBeam=vec3(uv.y,abs(dot(normalMatrix*normal,normalize(eye.xyz))),length(eye.xyz));
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `varying vec3 vBeam; uniform vec3 col; uniform float uStrength;
      void main(){
        float along=smoothstep(.017,.046,vBeam.x)*pow(max(0.,1.-vBeam.x),1.68);
        float soft=smoothstep(.04,.88,vBeam.y)*smoothstep(0.,2.6,vBeam.z);
        gl_FragColor=vec4(col,along*soft*soft*uStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const beamLen = 58.0;
  const beamGeo = new T.CylinderGeometry(4.6, 0.46, beamLen, 16, 5, true);
  beamGeo.translate(0, beamLen * 0.5, 0);
  for (const dir of [-1, 1]) {
    const cone = new T.Mesh(beamGeo, beamMat);
    cone.rotation.z = dir * Math.PI * 0.5;
    cone.rotation.z += dir * .055;
    cone.userData.ownMaterial = dir === 1;
    cone.userData.shared = dir !== 1;
    markNoOcclude(cone);
    beamPivot.add(cone);
  }
  mgr._lighthouseActive = true;
  flush(bDecor,'CoastTower');
  mgr._addLoop((t, dt) => {
    if (!park.soft && beamPivot.visible) beamPivot.rotation.y += dt * 0.39;
    const rayFacing=beamPivot.rotation.y+Math.atan2(park.z-lz,park.x-lx);
    const flare=park.soft?0:Math.pow(Math.abs(Math.cos(rayFacing)),12);
    const wet=park.weatherChoice===2||park.weatherChoice===3;
    lhHalo.scale.setScalar(evening?(9.5+3.7*flare+(wet?1.1:0)):4.65);
    beamMat.uniforms.uStrength.value=night?(wet?.53:.40):evening?(wet?.41:.30):0;
  }, lx, lz, 180);

  // B. 三座精致临海彩顶木屋（基底取中心与四角地面最高值并下延至 -1.6m，杜绝上坡埋墙；添置门廊柱、木桶与救生圈）
  const cottages = [
    { x: 121.8, z: 22.8, yaw: -0.45, roof: '#cb5a44', wall: '#f4ecdc', trim: '#537b92' },
    { x: 118.8, z: 43.2, yaw: 1.28, roof: '#4682a8', wall: '#f6efe2', trim: '#c98842' },
    { x: 126.2, z: 50.8, yaw: 0.62, roof: '#d89b3b', wall: '#f2e8d6', trim: '#3f6e62' }
  ];
  for (let i = 0; i < cottages.length; i++) {
    const c = cottages[i];
    const rc = Math.cos(c.yaw), rs = Math.sin(c.yaw);
    let cy = mgr.groundY(c.x, c.z), cyMin = cy;
    for (const [lx0, lz0] of [[-2.1, -1.8], [2.1, -1.8], [-2.1, 1.8], [2.1, 1.8]]) {
      const gy = mgr.groundY(c.x + lx0 * rc + lz0 * rs, c.z - lx0 * rs + lz0 * rc);
      if (gy > cy) cy = gy;
      if (gy < cyMin) cyMin = gy;
    }
    const cg = new T.Group();cg.name='CoastCottage'+i; cg.position.set(c.x, cy, c.z); cg.rotation.y = c.yaw; g.add(cg);
    const cb = new Batch(1130 + i * 11), clit = new Batch(1140 + i * 11);
    const plinthBot = Math.min(-1.6, (cyMin - cy) - 0.85);
    const plinthTop = 0.22;
    cb.box(0, (plinthTop + plinthBot) * 0.5, 0, 4.4, plinthTop - plinthBot, 3.8, '#77756f');
    cb.box(0, 1.48, 0, 4.2, 2.55, 3.6, c.wall);
    // 木檐柱与彩顶人字屋面
    for(const s of [-1,1]){
      // 正面山墙对应左右两坡，脊梁方向与烟囱、前后墙齐平。
      cb.box(s*1.22,3.32,0,2.79,.16,4.37,winter?'#e6f3fa':c.roof,[0,0,-s*.506]);
      cb.box(s*2.45,2.64,0,.10,.16,4.39,c.trim);
      for(const z of [-2.16,2.16]){
        cb.beam([0,4,z],[s*2.46,2.64,z],.12,.12,c.trim);
        cb.box(s*2.05,1.48,z*.84,.12,2.54,.12,c.trim);
      }
      cb.box(0,2.72,s*1.85,4.24,.105,.12,c.trim);
      cb.box(0,3.17,s*1.823,.46,.42,.075,c.trim);
      clit.box(0,3.17,s*1.865,.32,.29,.03,evening?'#ffd998':'#d9edf1');
      for(const side of [-1,1]){
        cb.box(s*2.113,1.52,side*.82,.08,1,.8,c.trim);
        clit.box(s*2.16,1.52,side*.82,.045,.78,.62,evening?'#ffe1a7':'#aacbd5');
        cb.box(s*2.19,1.52,side*.82,.045,.81,.05,c.trim);
        cb.box(s*2.19,1.55,side*.82,.043,.055,.65,c.trim);
        cb.box(s*2.21,1.02,side*.82,.25,.095,.95,'#815a43');
      }
      // 临海侧木百叶窗与一排花箱。
      cb.box(s*1.18,1.45,-1.826,1.12,1.13,.11,c.trim);
      clit.box(s*1.18,1.45,-1.898,.89,.89,.045,evening?'#ffc375':'#9ec3ce');
      cb.box(s*1.18,1.45,-1.94,.052,.91,.045,c.trim);
      cb.box(s*1.18,1.45,-1.94,.9,.052,.045,c.trim);
      cb.box(s*1.18,.78,-1.96,1.26,.24,.35,'#8c5438');
      for(let k=0;k<5;k++){
        const u=s*1.18+(k-2)*.21;
        cb.ell(u,.94,-1.97,.19,.14,.16,winter?'#c8d9dd':k%2?'#506d49':'#688348');
        if(!winter)cb.ell(u+.04,1.05,-2.05,.07,.07,.07,k%2?'#ffc563':'#df745b');
      }
    }
    cb.box(0,4.025,0,.19,.15,4.5,c.trim);
    cb.tri([-2.1, 2.75, 1.8], [2.1, 2.75, 1.8], [0, 3.92, 1.8], c.wall);
    cb.tri([2.1, 2.75, -1.8], [-2.1, 2.75, -1.8], [0, 3.92, -1.8], c.wall);
    // 门廊立柱、小挑檐、木桶与救生圈生活细节
    for (const px0 of [-1.25, 1.25]) cb.box(px0, 1.42, 2.52, 0.12, 2.50, 0.12, c.trim);
    cb.box(0, 2.72, 2.24, 3.0, 0.14, 0.98, winter ? '#e6f3fa' : c.roof, [0.22, 0, 0]);
    cb.tube(1.68, 0.44, 2.02, 0.22, 0.56, 0.22, '#7d4d2c', 8);
    cb.tube(1.68, 0.44, 2.02, 0.235, 0.08, 0.235, '#3b4248', 8);
    cb.tube(-1.72, 1.56, 1.86, 0.28, 0.09, 0.28, i % 2 ? '#d94b3a' : '#f4eee2', 10, [Math.PI * 0.5, 0, 0]);
    // 小烟囱、门廊踏台与暖光窗
    cb.box(1.15, 3.71, -0.65, 0.56, 1.57, 0.56, '#7a5244');
    cb.box(1.15,4.47,-.65,.69,.16,.69,'#624638');
    cb.box(0, 1.05, 1.85, 1.05, 1.95, 0.14, c.trim);
    cb.box(0, 0.06, 2.28, 2.8, 0.36, 0.86, '#a06f45');
    for (const sx of [-1.25, 1.25]) {
      cb.box(sx, 1.55, 1.84, 0.82, 0.86, 0.14, c.trim);
      clit.box(sx, 1.55, 1.90, 0.62, 0.66, 0.06, evening ? '#ffdf88' : '#e4f2f7');
    }
    markNoOcclude(cb.mesh(cg, park.mat, true, true));
    const clm = clit.mesh(cg, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
    if (clm) { clm.userData.ownMaterial = true; markNoOcclude(clm); }
    if (evening) {
      glowSprite(halo, 0xffc66c, 0.45, 2.2, 0, 1.65, 2.15, cg);
      mgr._addLamp(c.x + Math.sin(c.yaw) * 2.4, cy + 1.8, c.z + Math.cos(c.yaw) * 2.4, 1.75, '#ffc668', 0.05, false);
    }
    mgr._addBlock(c.x, c.z, 2.35, 2.15);
  }

  // C. 海滨灯柱长廊（全部落在干爽金沙步道与栈桥外缘岸边，移除掩盖悬空的 0.25 钳位）
  const lampsPos = [[118.4, 22.2], [119.8, 38.5], [123.8, 42.6], [125.0, 47.4], [128.8, 39.2], [129.2, 44.5]];
  for (const [px, pz] of lampsPos) {
    const py = mgr.groundY(px, pz);
    bDecor.tube(px, py + 1.35, pz, 0.08, 2.8, 0.06, '#395566', 6);
    bDecor.tube(px, py + 2.85, pz, 0.22, 0.14, 0.06, '#2a414f', 6);
    lit.tube(px, py + 2.66, pz, 0.14, 0.26, 0.14, evening ? '#ffe28a' : '#f7f2dc', 6);
    if (evening) {
      glowSprite(halo, 0xffcc70, 0.44, 2.1, px, py + 2.66, pz, g);
      mgr._addLamp(px, py + 2.70, pz, 1.7, '#ffc96c', 0.05, false);
    }
    mgr._addBlock(px, pz, 0.24);
  }

  // D. 伸入浪花的木质栈桥码头（严格匹配 openworld.js: [132,34]→[135.5,41]→[138,47.5]→[148,48], top y=+0.65）
  flush(bDecor,'CoastWalkway');
  const pierY = 0.65;
  const pierPts = OPEN_WORLD_ROADS.find(r=>r.id==='coast_pier').points;
  const bridgeEndY = Math.max(0.32, mgr.groundY(132.0, 34.0));
  // 桥口转角八角过渡木平台 (132, 34)，顺畅衔接河口石木桥与栈桥
  bDecor.tube(132.0, bridgeEndY - 0.08, 34.0, 2.35, 0.16, 2.35, '#a47247', 8);
  bDecor.tube(132.0, bridgeEndY - 0.85, 34.0, 2.15, 1.5, 2.15, '#593a26', 8);
  for (let s = 0; s < pierPts.length - 1; s++) {
    const [x0, z0] = pierPts[s], [x1, z1] = pierPts[s + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const steps = Math.max(6, Math.ceil(len / 0.42));
    for (let i = 0; i < steps; i++) {
      const u = (i + 0.5) / steps;
      const px = mix(x0, x1, u), pz = mix(z0, z1, u);
      const py = mgr.groundY(px,pz);
      bDecor.box(px, py - 0.084, pz, 3.15, 0.16, 0.36, tone('#9e6c42', 0.88 + rand() * 0.22), [0, yaw, 0]);
    }
    // 深水木桩与绳索系船柱（跳过 s===0 && p===0 桥口与落日扩宽平台内部）
    const posts = Math.max(2, Math.floor(len / 3.4));
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    for (let p = 0; p <= posts; p++) {
      if (s === 0 && p === 0) continue;
      const u = p / posts;
      const px = mix(x0, x1, u), pz = mix(z0, z1, u);
      for (const side of [-1.42, 1.42]) {
        const bx = px + nx * side, bz = pz + nz * side;
        if (Math.hypot(bx - 138.0, bz - 47.5) < 3.45) continue;
        bDecor.tube(bx, pierY - 1.45, bz, 0.14, 3.4, 0.12, '#5c3c27', 7);
        bDecor.tube(bx, pierY + 0.38, bz, 0.13, 0.72, 0.11, '#785035', 7);
        bDecor.tube(bx, pierY + 0.76, bz, 0.15, 0.08, 0.15, '#d5a858', 7);
      }
    }
  }
  // 观日落栈台扩宽平台 (138.0, 47.5, y=+0.65) + 安全内侧观海长椅 (137.8, 46.2)
  bDecor.box(138.0, pierY - 0.08, 47.5, 5.8, 0.16, 5.0, '#a47247', [0, 0.42, 0]);
  for (const sx of [-2.4, 2.4]) for (const sz of [-2.0, 2.0]) {
    bDecor.tube(138.0 + sx, pierY - 1.5, 47.5 + sz, 0.15, 3.3, 0.14, '#593a26', 7);
  }
  addTimberBench(bDecor, 137.8, pierY, 46.2, 2.35, '#be8752', '#643f28');
  // 让出通往苗圃的桥心。
  const buoyZ=park.atlas?.futureHost?46.88:48;
  bDecor.tube(147.8, pierY + 1.15, buoyZ, 0.10, 2.3, 0.08, '#4a3222', 6);
  lit.tube(147.8, pierY + 2.38, buoyZ, 0.18, 0.32, 0.16, evening ? '#ffdf86' : '#fff3d4', 6);
  glowSprite(halo, 0xffc86a, evening ? 0.58 : 0.24, 2.6, 147.8, pierY + 2.38, buoyZ, g);
  mgr._addLamp(147.8, pierY + 2.4, buoyZ, 2.1, '#ffc668', 0.06, true);

  // E. 船铃木架与可敲击黄铜船铃 (136.4, 44.6)
  const bellX = 136.4, bellZ = 44.6;
  bDecor.tube(bellX, pierY + 0.95, bellZ, 0.10, 1.92, 0.09, '#5e3c26', 6);
  bDecor.box(bellX + 0.28, pierY + 1.84, bellZ, 0.72, 0.10, 0.10, '#6e472d');
  const shipBell = new T.Group(); shipBell.position.set(bellX + 0.54, pierY + 1.78, bellZ); g.add(shipBell);
  const sbb = new Batch(1148);
  sbb.tube(0, -0.14, 0, 0.05, 0.14, 0.05, '#b88b3a', 8);
  sbb.tube(0, -0.32, 0, 0.26, 0.28, 0.16, '#e0b452', 12);
  sbb.tube(0, -0.46, 0, 0.28, 0.05, 0.27, '#f0cb6e', 12);
  sbb.tube(0, -0.62, 0, 0.018, 0.32, 0.018, '#cbb589', 5);
  markNoOcclude(sbb.mesh(shipBell, park.mat, false, false));

  const bellRingMat = new T.MeshBasicMaterial({ color: 0xffe490, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const bellRing = new T.Mesh(new T.RingGeometry(0.4, 0.78, 36), bellRingMat);
  bellRing.rotation.x = -Math.PI / 2; bellRing.position.set(bellX + 0.54, pierY + 1.25, bellZ);
  bellRing.userData.ownMaterial = true; markNoOcclude(bellRing); g.add(bellRing);
  mgr._coastBellState = { rungAt: -99, x: bellX + 0.54, y: pierY + 1.45, z: bellZ };
  mgr._addLoop(t => {
    const age = t - mgr._coastBellState.rungAt;
    if (age > 0 && age < 3.6) {
      const env = Math.exp(-age * 1.4);
      shipBell.rotation.z = Math.sin(age * 9.5) * 0.42 * env;
      const u = age / 3.6;
      bellRing.visible = true;
      bellRing.scale.setScalar(1 + u * 16);
      bellRingMat.opacity = (1 - u) * (1 - u) * 0.65;
    } else {
      shipBell.rotation.z = park.soft ? 0 : Math.sin(t * 1.5) * 0.03;
      bellRing.visible = false;
    }
  }, bellX, bellZ, 75);

  // F. 系泊小木舟（在栈桥北侧浪花里轻摇）
  const boat = new T.Group(); boat.name = 'CoastMooredBoat'; boat.position.set(143.4, OCEAN_Y + 0.06, 44.0); boat.rotation.y = 0.52; g.add(boat);
  const bb = new Batch(1149);
  bb.ell(0, 0.16, 0, 1.95, 0.36, 0.76, '#8b5332', undefined, 0, true);
  bb.ell(0, 0.28, 0, 1.62, 0.22, 0.56, '#c8925a');
  bb.box(0, 0.34, 0, 0.32, 0.06, 1.12, '#a46c3d');
  bb.box(-0.78, 0.34, 0, 0.28, 0.06, 0.92, '#a46c3d');
  bb.beam([-0.8, 0.42, 0.24], [1.1, 0.40, 0.32], 0.04, 0.04, '#d4a66a');
  bb.box(1.18, 0.40, 0.32, 0.42, 0.03, 0.14, '#c28f52');
  markNoOcclude(bb.mesh(boat, park.mat, false, true));
  mgr._addLoop(t => {
    if (park.soft) return;
    boat.position.y = OCEAN_Y + 0.06 + Math.sin(t * 1.65) * 0.055;
    boat.rotation.z = Math.sin(t * 1.35 + 0.6) * 0.055;
    boat.rotation.x = Math.cos(t * 1.15) * 0.035;
  }, 143.4, 44.0, 75);

  markNoOcclude(bSolid.mesh(g, park.mat, true, true));
  markNoOcclude(bDecor.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  // 互动点：海滨栈桥看日落 + 轻敲船铃 + 干沙滩眺望牌（置于南岸步道旁面向西北，绝不遮挡桥口前景）
  mgr._addHit({ type: 'coast-sunset', title: '海滨栈桥看日落 · 听浪观海' }, 138.0, pierY + 0.75, 47.5, 1.95);
  mgr._addHit({ type: 'coast-bell', title: '轻敲船铃 · 唤起海鸥听潮声' }, bellX + 0.54, pierY + 1.45, bellZ, 1.55);
  addVistaSignpost(mgr, parent, 126.2, 43.2, ['海滨落日栈桥', '潮声灯塔 · 远眺山谷'], 'vista_coast', -0.82);
  if(split){
    g.updateWorldMatrix(true,true);
    mgr.coastBounds=[];
    g.traverse(o=>{
      if(!o.isMesh||o.material?.transparent||o.parent===beamPivot)return;
      o.geometry.computeBoundingBox();
      const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const margin=o.parent===boat||o.parent===shipBell?1.2:.65;
      mgr.coastBounds.push({mesh:o,box:box.expandByScalar(margin)});
    });
  }
}

// =========================================================================
// 3. 萤火湿地 · 荷塘木栈 (wetland: -38.0, 62.0; WETLAND_Y=-0.38; boardwalk y=+0.10)
// =========================================================================
function buildWetland(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const evening = park.light >= 3, winter = park.season === 4;
  const g = new T.Group(); g.name = 'RegionWetland'; parent.add(g);
  const b = new Batch(1161), lit = new Batch(1162), rand = b.rand;

  const deckY = 0.10; // WETLAND_Y (-0.38) + 0.48 — 严格对齐 openworld.js wetland_boardwalk
  const pts = [[-21.0, 45.0], [-25.5, 49.5], [-31.0, 55.2], [-38.0, 62.0], [-43.5, 66.8], [-48.0, 71.0]];
  const woodA = '#9c6e46', woodB = '#855a37', railWood = '#6f482c', bambooCol = '#5c8c50';
  const insideWetlandPlatform = (x, z) => {
    const dx1 = x + 25.5, dz1 = z - 49.5, c1 = Math.cos(0.78), s1 = Math.sin(0.78);
    if (Math.abs(dx1 * c1 - dz1 * s1) < 2.08 && Math.abs(dx1 * s1 + dz1 * c1) < 2.08) return true;
    if (Math.hypot(x + 38.0, z - 62.0) < 3.12) return true;
    const dx3 = x + 48.0, dz3 = z - 71.0, c3 = Math.cos(0.65), s3 = Math.sin(0.65);
    if (Math.abs(dx3 * c3 - dz3 * s3) < 2.88 && Math.abs(dx3 * s3 + dz3 * c3) < 2.88) return true;
    return false;
  };
  const nearBoardwalkAxis = (x, z) => {
    let minD = Infinity;
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const u = clamp(((x - ax) * dx + (z - az) * dz) / Math.max(1e-4, l2), 0, 1);
      const d = Math.hypot(x - (ax + dx * u), z - (az + dz * u));
      if (d < minD) minD = d;
    }
    return minD;
  };

  // 蜿蜒曲折水上木栈道 + 低矮木护栏（跳过观景平台内部，木板微降 6mm 防闪烁，入口段随地面自然坡升）
  for (let s = 0; s < pts.length - 1; s++) {
    const [x0, z0] = pts[s], [x1, z1] = pts[s + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);
    const planks = s === 0 ? Math.max(18, Math.ceil(len / 0.30)) : Math.max(5, Math.ceil(len / 0.44));
    const step = len / planks;
    for (let i = 0; i < planks; i++) {
      const u = (i + 0.5) / planks;
      const px = mix(x0, x1, u), pz = mix(z0, z1, u);
      const py = s === 0 ? mgr.groundY(px, pz) : deckY;
      b.box(px, py - 0.086, pz, 2.72, 0.16, s === 0 ? step + 0.025 : 0.36, i % 2 ? woodA : woodB, [0, yaw, 0]);
    }
    const spans = Math.max(2, Math.floor(len / 2.8));
    for (let p = 0; p <= spans; p++) {
      const u = p / spans;
      const px = mix(x0, x1, u), pz = mix(z0, z1, u);
      const py = s === 0 ? mgr.groundY(px, pz) : deckY;
      const prevU = p > 0 ? (p - 1) / spans : 0;
      const ox = mix(x0, x1, prevU), oz = mix(z0, z1, prevU);
      const oy = s === 0 ? mgr.groundY(ox, oz) : deckY;
      for (const side of [-1.24, 1.24]) {
        const bx = px + nx * side, bz = pz + nz * side;
        if (!insideWetlandPlatform(bx, bz)) {
          b.tube(bx, py - 0.92, bz, 0.10, 1.85, 0.09, '#573924', 6);
          b.box(bx, py + 0.28, bz, 0.10, 0.56, 0.10, railWood);
        }
        if (p > 0) {
          const obx = ox + nx * side, obz = oz + nz * side;
          if (!insideWetlandPlatform(obx, obz) && !insideWetlandPlatform(bx, bz) &&
              !insideWetlandPlatform((obx + bx) * 0.5, (obz + bz) * 0.5)) {
            b.beam([obx, oy + 0.52, obz], [bx, py + 0.52, bz], 0.07, 0.08, '#ad7d50');
          }
        }
      }
      // 隔段安放温润暖光竹灯
      if (p === 1) {
        const side = s % 2 === 0 ? 1.32 : -1.32;
        const lx = px + nx * side, lz = pz + nz * side;
        if (!insideWetlandPlatform(lx, lz)) {
          b.tube(lx, py + 0.55, lz, 0.085, 1.05, 0.08, bambooCol, 6);
          lit.tube(lx, py + 0.96, lz, 0.075, 0.24, 0.075, evening ? '#ffe694' : '#f2edd2', 6);
          b.tube(lx, py + 1.15, lz, 0.18, 0.12, 0.04, '#4c7242', 6);
          if (evening) {
            glowSprite(halo, 0xffd67a, 0.48, 2.0, lx, py + 0.98, lz, g);
            mgr._addLamp(lx, py + 1.05, lz, 1.65, '#ffd070', 0.07, false);
          }
        }
      }
    }
  }
  // 三座宽敞观景节点平台（入口台、荷塘中心八角台、临水观星方台）及外缘围栏
  b.box(-25.5, deckY - 0.08, 49.5, 4.0, 0.16, 4.0, woodA, [0, 0.78, 0]);
  b.tube(-38.0, deckY - 0.08, 62.0, 3.05, 0.16, 3.05, woodA, 8);
  b.box(-48.0, deckY - 0.08, 71.0, 5.6, 0.16, 5.6, woodA, [0, 0.65, 0]);
  const addSquareRimRails = (cxp, czp, halfS, rotA) => {
    const cr = Math.cos(rotA), sr = Math.sin(rotA);
    const toW = (lx, lz) => [cxp + lx * cr + lz * sr, czp - lx * sr + lz * cr];
    const edges = [[-halfS, -halfS, halfS, -halfS], [halfS, -halfS, halfS, halfS], [halfS, halfS, -halfS, halfS], [-halfS, halfS, -halfS, -halfS]];
    for (const [ax, az, bx, bz] of edges) {
      const pA = toW(ax, az), pB = toW(bx, bz), pM = [(pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5];
      if (nearBoardwalkAxis(pA[0], pA[1]) > 1.35) b.box(pA[0], deckY + 0.28, pA[1], 0.10, 0.56, 0.10, railWood);
      if (nearBoardwalkAxis(pM[0], pM[1]) > 1.45 && nearBoardwalkAxis(pA[0], pA[1]) > 1.35 && nearBoardwalkAxis(pB[0], pB[1]) > 1.35) {
        b.beam([pA[0], deckY + 0.52, pA[1]], [pB[0], deckY + 0.52, pB[1]], 0.07, 0.08, '#ad7d50');
      }
    }
  };
  addSquareRimRails(-25.5, 49.5, 1.88, 0.78);
  addSquareRimRails(-48.0, 71.0, 2.68, 0.65);
  for (let i = 0; i < 8; i++) {
    const a1 = i * TAU / 8 + Math.PI / 8, a2 = (i + 1) * TAU / 8 + Math.PI / 8;
    const p1 = [-38.0 + Math.cos(a1) * 2.86, 62.0 + Math.sin(a1) * 2.86];
    const p2 = [-38.0 + Math.cos(a2) * 2.86, 62.0 + Math.sin(a2) * 2.86];
    const pm = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
    if (nearBoardwalkAxis(p1[0], p1[1]) > 1.35) b.box(p1[0], deckY + 0.28, p1[1], 0.10, 0.56, 0.10, railWood);
    if (nearBoardwalkAxis(pm[0], pm[1]) > 1.45 && nearBoardwalkAxis(p1[0], p1[1]) > 1.35 && nearBoardwalkAxis(p2[0], p2[1]) > 1.35) {
      b.beam([p1[0], deckY + 0.52, p1[1]], [p2[0], deckY + 0.52, p2[1]], 0.07, 0.08, '#ad7d50');
    }
  }
  for (const sx of [-2.4, 2.4]) for (const sz of [-2.4, 2.4]) {
    const cx0 = -48.0 + sx * Math.cos(0.65) - sz * Math.sin(0.65);
    const cz0 = 71.0 + sx * Math.sin(0.65) + sz * Math.cos(0.65);
    b.tube(cx0, deckY - 0.95, cz0, 0.12, 1.9, 0.10, '#553723', 6);
    // 观星台四角矮竹灯
    b.tube(cx0, deckY + 0.36, cz0, 0.08, 0.72, 0.075, bambooCol, 6);
    lit.tube(cx0, deckY + 0.64, cz0, 0.07, 0.20, 0.07, evening ? '#ffe794' : '#f2edd2', 6);
    if (evening) glowSprite(halo, 0xffd87e, 0.42, 1.8, cx0, deckY + 0.66, cz0, g);
  }
  // 观星方台星纹镶嵌与朝向东北荷塘流萤的观星木榻 (-49.2, 72.2, yaw=0.94)
  lit.tube(-48.0, deckY + 0.008, 71.0, 1.45, 0.01, 1.45, evening ? '#84e4d6' : '#d2c29c', 16);
  addTimberBench(b, -49.2, deckY, 72.2, 0.94, '#b07e4f', '#623f27');
  mgr._addLamp(-48.0, deckY + 1.15, 71.0, evening ? 2.1 : 0.7, '#ffd27a', 0.06, false);

  // 判断点是否过于贴近木栈道/方台/动态风柱位置（防止荷叶莲花穿透木板与风柱石台）
  const upWet = OPEN_WORLD_UPDRAFTS.find(u => u.id === 'up_wetland');
  const nearBoardwalk = (x, z) => {
    if (upWet && Math.hypot(x - upWet.x, z - upWet.z) < 2.8) return true;
    if (Math.hypot(x + 25.5, z - 49.5) < 2.8) return true;
    if (Math.hypot(x + 38.0, z - 62.0) < 3.5) return true;
    if (Math.hypot(x + 48.0, z - 71.0) < 3.8) return true;
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, z0] = pts[s], [x1, z1] = pts[s + 1];
      const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
      const u = clamp(((x - x0) * dx + (z - z0) * dz) / Math.max(1e-4, l2), 0, 1);
      if (Math.hypot(x - (x0 + dx * u), z - (z0 + dz * u)) < 2.15) return true;
    }
    return false;
  };

  // 亭亭粉白荷花与宽阔莲叶（遍布荷塘）
  if (!winter) {
    const padCount = park.quality === 1 ? 42 : 76;
    for (let i = 0; i < padCount; i++) {
      const a = rand() * TAU, rr = Math.pow(rand(), 0.62);
      const px = -38.0 + Math.cos(a) * rr * 21.5;
      const pz = 62.0 + Math.sin(a) * rr * 16.0;
      if (nearBoardwalk(px, pz)) continue;
      const rad = 0.28 + rand() * 0.36;
      b.tube(px, WETLAND_Y + 0.035, pz, rad, 0.025, rad, tone('#4c8546', 0.85 + rand() * 0.32), 9);
      if (i % 3 === 0) {
        const stemH = 0.24 + rand() * 0.26;
        b.tube(px, WETLAND_Y + stemH * 0.5, pz, 0.018, stemH, 0.015, '#4c8044', 4, undefined, 0.03);
        const pink = i % 6 === 0 ? '#fff5f7' : '#ffbed0';
        for (let p = 0; p < 7; p++) {
          const pa = p * TAU / 7;
          b.ell(px + Math.sin(pa) * 0.11, WETLAND_Y + stemH + 0.05, pz + Math.cos(pa) * 0.11, 0.08, 0.068, 0.16, pink, [0.35, pa, 0], 0.032);
        }
        b.ell(px, WETLAND_Y + stemH + 0.09, pz, 0.078, 0.075, 0.078, '#ffda62', undefined, 0.032);
      }
    }
  }
  // 池缘摇曳香蒲与芦苇丛（香蒲棒精确对齐弯曲芦苇茎端）
  const reedCol = winter ? '#bfb095' : park.season === 3 ? '#b58d46' : '#588a45';
  for (let i = 0; i < 36; i++) {
    const a = i * TAU / 36 + rand() * 0.14;
    const rx = -38.0 + Math.cos(a) * (20.5 + rand() * 3.0);
    const rz = 62.0 + Math.sin(a) * (15.5 + rand() * 2.5);
    if (nearBoardwalk(rx, rz)) continue;
    for (let j = 0; j < 6; j++) {
      const dx = rx + (rand() - 0.5) * 1.1, dz = rz + (rand() - 0.5) * 1.1, h = 0.75 + rand() * 0.85;
      const leanX = (rand() - 0.5) * 0.3, leanZ = 0.16;
      b.tri([dx - 0.03, WETLAND_Y - 0.1, dz], [dx + 0.03, WETLAND_Y - 0.1, dz], [dx + leanX, WETLAND_Y + h, dz + leanZ], tone(reedCol, 0.84 + rand() * 0.34), 0.085);
      if (j === 0) {
        const tiltZ = Math.atan2(leanX, h + 0.1), tiltX = Math.atan2(leanZ, h + 0.1);
        b.tube(dx + leanX * 0.85, WETLAND_Y + h * 0.85, dz + leanZ * 0.85, 0.042, 0.26, 0.042, '#7d5034', 5, [tiltX, 0, -tiltZ], 0.06);
      }
    }
  }

  markNoOcclude(b.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  // 满塘轻盈流萤粒子（50% 沿栈道 1.5..9m 簇拥飞舞，#fff8b0/#b8ff42 暖金青辉，远景可达 92m）
  const ffCount = park.quality === 1 ? 56 : evening ? 160 : 60;
  const ffPos = new Float32Array(ffCount * 3), ffSeed = new Float32Array(ffCount * 2);
  for (let i = 0; i < ffCount; i++) {
    if (i < ffCount * 0.5) {
      const seg = i % (pts.length - 1);
      const u = rand();
      const bx = mix(pts[seg][0], pts[seg + 1][0], u);
      const bz = mix(pts[seg][1], pts[seg + 1][1], u);
      const a = rand() * TAU, d = 1.5 + rand() * 7.5;
      ffPos[i * 3] = bx + Math.cos(a) * d;
      ffPos[i * 3 + 1] = 0.22 + rand() * 2.5;
      ffPos[i * 3 + 2] = bz + Math.sin(a) * d;
    } else {
      const a = rand() * TAU, rr = Math.pow(rand(), 0.58);
      ffPos[i * 3] = -38.0 + Math.cos(a) * rr * 22.0;
      ffPos[i * 3 + 1] = 0.25 + rand() * 2.9;
      ffPos[i * 3 + 2] = 62.0 + Math.sin(a) * rr * 17.5;
    }
    ffSeed[i * 2] = rand() * TAU;
    ffSeed[i * 2 + 1] = 0.7 + rand() * 1.1;
  }
  const ffGeo = new T.BufferGeometry();
  ffGeo.setAttribute('position', new T.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aSeed', new T.BufferAttribute(ffSeed, 2));
  const ffBoost = { value: 0 };
  const fireflies = new T.Points(ffGeo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {
      clock: park.time, boost: ffBoost,
      intensity: { value: evening ? 1.15 : 0.42 }
    },
    vertexShader: `attribute vec2 aSeed; uniform float clock,boost,intensity; varying float vA;
      void main(){
        vec3 p=position;
        p.x+=sin(clock*.65*aSeed.y+aSeed.x)*1.25;
        p.y+=cos(clock*.95*aSeed.y+aSeed.x*1.7)*.55+boost*.95;
        p.z+=cos(clock*.58*aSeed.y+aSeed.x*2.1)*1.15;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float pulse=.45+.55*sin(clock*(1.8+aSeed.y)+aSeed.x*3.);
        vA=pulse*(intensity+boost*.55)*(1.-smoothstep(38.,92.,-mv.z));
        gl_PointSize=clamp((78.+boost*28.)/max(1.,-mv.z),3.0,22.);
      }`,
    fragmentShader: `varying float vA;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        if(d>1.)discard;
        float core=exp(-d*d*6.0);
        float halo=pow(1.-d,1.7)*.70;
        vec3 col=mix(vec3(.722,1.,.259),vec3(1.,.973,.690),core);
        gl_FragColor=vec4(col,(core+halo)*vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  fireflies.userData.ownMaterial = true; markNoOcclude(fireflies);
  fireflies.frustumCulled = true; ffGeo.computeBoundingSphere();ffGeo.boundingSphere.radius+=3; g.add(fireflies);
  if (evening) {
    for (const [fx, fz] of [[-29.5, 53.2], [-34.5, 59.5], [-41.8, 63.8], [-44.8, 69.2], [-32.0, 64.5], [-41.0, 56.5]]) {
      glowSprite(halo, 0xd8ff6e, 0.34, 2.2, fx, WETLAND_Y + 0.52, fz, g);
    }
  }
  mgr._wetlandState = { boostUntil: -1, boostU: ffBoost };
  mgr._addLoop((t, dt) => {
    const want = t < mgr._wetlandState.boostUntil ? 1 : 0;
    ffBoost.value += (want - ffBoost.value) * Math.min(1, dt * 2.4);
  }, -38.0, 62.0, 68);

  mgr._addHit({ type: 'wetland-stargaze', title: '湿地夜游观星 · 赏荷塘流萤' }, -48.0, deckY + 0.85, 71.0, 2.1);
}

// =========================================================================
// 4. 古老遗迹 · 藤蔓望塔 (ruins: -96.0, -158.0, base y≈10.50)
// =========================================================================
function buildAncientRuins(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const cx = -96.0, cz = -158.0;
  const baseY = mgr.groundY(cx, cz);
  const winter = park.season === 4, evening = park.light >= 3;
  const g = new T.Group(); g.name = 'RegionAncientRuins'; g.position.set(cx, baseY, cz); parent.add(g);
  const bSolid = new Batch(1181), bDecor = new Batch(1182), lit = new Batch(1183), rand = bDecor.rand;
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const x=9.4-i*.46+side*1.68,z=10.8-i*.52-side*1.57;
    const y=mgr.groundY(cx+x,cz+z)-baseY;
    bSolid.ell(x,y-.02,z,.46,.19,.39,'#6d766c',[.07,i,.08]);
    bSolid.ell(x,y+.082,z,.41,.12,.28,winter?'#dceced':'#647d40',[.13,i,.05]);
    if(i%3===1)bSolid.box(x,y+.31,z,.34,.74,.38,'#847d67',[.08,.7,.18]);
  }

  const stoneA = '#86847b', stoneB = '#6a6b65', stoneDark = '#525550', moss = winter ? '#d2e4ee' : '#4a7a4d', vineCol = winter ? '#8ca8b4' : '#3a6e42';

  // 广场古石板圆阵（贴合地面，不拉伸垂直碰撞）
  bDecor.tube(0, 0.03, 1.5, 8.8, 0.08, 8.8, '#7a7972', 18);
  bDecor.tube(0, 0.06, 1.5, 4.6, 0.06, 4.6, '#8e8d84', 16);

  // A. 青苔与垂藤盘绕的沧桑石砌古望塔 (局部 (0, -6.0) -> 世界 (-96.0, -164.0))
  const tx = 0, tz = -6.0;
  bSolid.tube(tx, -0.8, tz, 3.6, 2.2, 3.2, stoneDark, 10);
  // 塔身分段砌筑（高 12.2m，微有沧桑残破感）
  bSolid.tube(tx, 3.4, tz, 2.85, 6.6, 2.55, stoneA, 10);
  bSolid.tube(tx, 8.4, tz, 2.52, 4.2, 2.38, stoneB, 10);
  // 塔顶垛口与残缺石墙
  bSolid.tube(tx, 10.65, tz, 2.75, 0.36, 2.75, stoneDark, 10);
  for (let i = 0; i < 8; i++) {
    if (i === 2 || i === 5) continue; // 沧桑残缺感
    const a = i * TAU / 8;
    bSolid.box(tx + Math.cos(a) * 2.45, 11.25 + (i % 2) * 0.22, tz + Math.sin(a) * 2.45, 0.72, 0.92, 0.56, i % 2 ? stoneA : stoneB, [0, -a, 0]);
  }
  // 塔南拱门浮雕与按塔身收分插值贴合的外挂石阶（零悬空、零脱壁）
  const rAt = y => y < 6.7 ? mix(2.85, 2.55, clamp(y / 6.7, 0, 1)) : mix(2.52, 2.38, clamp((y - 6.7) / 4.2, 0, 1));
  bSolid.box(tx, 1.55, tz + 2.68, 1.45, 2.65, 0.48, '#2d3130');
  for (let i = 0; i < 14; i++) {
    const a = 0.6 + i * 0.42;
    const sy = 0.55 + i * 0.68;
    const sr = rAt(sy) + 0.25;
    bDecor.box(tx + Math.cos(a) * sr, sy, tz + Math.sin(a) * sr, 0.95, 0.24, 0.68, stoneA, [0, -a, 0]);
  }
  // 塔壁风化错缝砖块浮雕（增强古塔沧桑剪影）
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12 + 0.25 + (i % 2) * 0.14;
    const by = 2.0 + (i % 5) * 1.75;
    const br = rAt(by) - 0.02;
    bDecor.box(tx + Math.cos(a) * br, by, tz + Math.sin(a) * br, 0.18, 0.34, 0.58, i % 2 ? stoneB : stoneDark, [0, -a, 0]);
  }
  // 垂藤与苔藓软垫随塔身收分紧贴攀附古塔
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14 + rand() * 0.2, hTop = 5.5 + rand() * 5.2, len = 3.2 + rand() * 4.5;
    const vr = rAt(hTop) - 0.04;
    const vx = tx + Math.cos(a) * vr, vz = tz + Math.sin(a) * vr;
    const botY = Math.max(0.4, hTop - len);
    const botR = rAt(botY) + 0.04;
    const my = hTop * 0.65, mr = rAt(my) - 0.06;
    bDecor.branch([vx, hTop, vz], [tx + Math.cos(a) * botR, botY, tz + Math.sin(a) * botR], 0.075, 0.03, vineCol, 4, 0.035);
    bDecor.ell(tx + Math.cos(a) * mr, my, tz + Math.sin(a) * mr, 0.42, 0.28, 0.42, moss, [0, a, 0]);
  }
  // 塔顶古火盆暖辉
  bSolid.tube(tx, 11.12, tz, 0.65, 0.65, 0.48, stoneDark, 8);
  lit.ell(tx, 11.65, tz, 0.34, 0.44, 0.34, '#ffc668');
  glowSprite(halo, 0xffbe5c, evening ? 0.72 : 0.30, 4.2, tx, 11.75, tz, g);
  mgr._addLamp(cx + tx, baseY + 11.8, cz + tz, 2.8, '#ffbe5c', 0.10, true);
  mgr._addBlock(cx + tx, cz + tz, 2.85);

  // B. 残破宏伟巨石拱门（局部 (6.5, 5.2) -> 世界 (-89.5, -152.8)，自 visit (-85.5,-147.2) 正将古望塔框入门中）
  const ax = 6.5, az = 5.2, archYaw = 0.85;
  const ac = Math.cos(archYaw), as = Math.sin(archYaw);
  for (const s of [-2.85, 2.85]) {
    const px = ax + ac * s, pz = az - as * s;
    const pyOff = mgr.groundY(cx + px, cz + pz) - baseY;
    bSolid.box(px, pyOff + 2.85, pz, 1.15, 6.2, 1.15, stoneA, [0, archYaw, 0]);
    bSolid.box(px, pyOff + 0.32, pz, 1.52, 0.72, 1.52, stoneDark, [0, archYaw, 0]);
    bSolid.box(px, pyOff + 5.75, pz, 1.48, 0.42, 1.48, stoneB, [0, archYaw, 0]);
    bDecor.ell(px, pyOff + 5.95, pz, 0.85, 0.26, 0.82, moss);
    mgr._addBlock(cx + px, cz + pz, 0.72);
  }
  // 残破巨石拱顶（左侧完整厚重过梁 + 右侧自然断裂缺口 + 垂藤）
  bSolid.box(ax - ac * 1.35, 5.95, az + as * 1.35, 3.65, 0.78, 1.18, stoneB, [0, archYaw, 0.04]);
  bSolid.box(ax + ac * 1.95, 5.82, az - as * 1.95, 1.95, 0.68, 1.12, stoneA, [0, archYaw, -0.10]);
  // 掉落一旁的残雕石块（避开通道中心）
  addRock(bDecor, ax + ac * 4.4, 0.45, az - as * 4.4, 1.15, 0.55, 0.92, stoneB, moss, [0.1, archYaw, 0.2], 2);
  for (let v = 0; v < 5; v++) {
    const u = -2.2 + v * 1.1;
    bDecor.branch([ax + ac * u, 5.65, az - as * u], [ax + ac * u, 3.65 + (v % 2) * 0.7, az - as * u], 0.055, 0.02, vineCol, 4, 0.045);
  }

  // C. 三座刻有山水哲思短句的古石碑阵（逐块点亮符文微光，跨重建恢复已点亮状态）
  const steleCoords = [
    { x: 3.4, z: 0.6, yaw: -0.95, label: '东侧古石碑' },
    { x: -1.2, z: -0.6, yaw: 0.12, label: '北心古石碑' },
    { x: -5.2, z: 3.6, yaw: 0.92, label: '西侧古石碑' }
  ];
  const steleVisuals = [];
  for (let i = 0; i < steleCoords.length; i++) {
    const st = steleCoords[i];
    const isLit = mgr._litSteleSet.has(i);
    const sy = mgr.groundY(cx + st.x, cz + st.z) - baseY;
    bSolid.box(st.x, sy + 0.24, st.z, 1.35, 0.56, 0.88, stoneDark, [0, st.yaw, 0]);
    bSolid.box(st.x, sy + 1.55, st.z, 0.92, 2.38, 0.42, stoneA, [0, st.yaw, 0]);
    bSolid.box(st.x, sy + 2.78, st.z, 1.06, 0.24, 0.54, stoneB, [0, st.yaw, 0]);
    bDecor.ell(st.x, sy + 2.92, st.z, 0.52, 0.16, 0.36, moss, [0, st.yaw, 0]);
    // 独立符文光条（初始暗青微光，研读点亮后转为灿烂流金青辉！）
    const runeMat = new T.MeshBasicMaterial({ color: isLit ? '#ffe58e' : '#4c757d', transparent: true, opacity: isLit ? 0.94 : 0.55 });
    const runeMesh = new T.Mesh(new T.BoxGeometry(0.24, 1.52, 0.46), runeMat);
    runeMesh.position.set(st.x, sy + 1.55, st.z);
    runeMesh.rotation.y = st.yaw;
    runeMesh.userData.ownMaterial = true; markNoOcclude(runeMesh); g.add(runeMesh);
    const haloSp = glowSprite(halo, 0x7efce8, isLit ? 0.56 : 0.14, isLit ? 2.6 : 1.6, st.x, sy + 1.75, st.z, g);
    const lamp = mgr._addLamp(cx + st.x, baseY + sy + 1.8, cz + st.z, isLit ? 2.0 : 0.25, '#8afce8', 0.08, true);
    steleVisuals.push({ index: i, runeMat, haloSp, lamp, wx: cx + st.x, wy: baseY + sy + 1.75, wz: cz + st.z });
    mgr._addBlock(cx + st.x, cz + st.z, 0.58);
    mgr._addHit({ type: 'ruins-stele', steleIndex: i, title: '研读古迹铭文 · ' + st.label }, cx + st.x, baseY + sy + 1.45, cz + st.z, 1.65);
  }

  // D. 遗迹光华彩蛋光柱与符文星环（三碑全部点亮后升腾闪耀，采用空心环状菲涅尔透亮光柱防遮挡中心碑文）
  const eggInit = mgr._eggTriggered ? 1 : 0;
  const eggMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { clock: park.time, uPower: { value: eggInit } },
    vertexShader: `varying vec2 vUv; varying vec3 vN,vV; void main(){
      vUv=uv; vN=normalize(normalMatrix*normal);
      vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN,vV; uniform float clock,uPower;
      void main(){
        float fres=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.8);
        float spiral=sin(vUv.x*18.85+vUv.y*10.-clock*3.2)*.5+.5;
        float fade=smoothstep(0.,.12,vUv.y)*(1.-smoothstep(.65,1.,vUv.y));
        vec3 col=mix(vec3(.45,.96,.90),vec3(1.,.88,.48),vUv.y*.7+spiral*.3);
        gl_FragColor=vec4(col,fade*(.45+.55*spiral)*(.22+.78*fres)*uPower*.36);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const eggPillar = new T.Mesh(new T.CylinderGeometry(1.15, 2.35, 22.0, 20, 1, true), eggMat);
  eggPillar.position.set(-0.2, 11.0, 1.2); eggPillar.visible = !!mgr._eggTriggered;
  eggPillar.userData.ownMaterial = true; markNoOcclude(eggPillar); g.add(eggPillar);

  const eggRingMat = new T.MeshBasicMaterial({ color: 0xffe48c, transparent: true, opacity: eggInit * 0.48, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const eggRing = new T.Mesh(new T.RingGeometry(3.8, 4.45, 40), eggRingMat);
  eggRing.rotation.x = -Math.PI / 2; eggRing.position.set(-0.2, 0.14, 1.2); eggRing.visible = !!mgr._eggTriggered;
  eggRing.userData.ownMaterial = true; markNoOcclude(eggRing); g.add(eggRing);
  const eggLamp = mgr._addLamp(cx - 0.2, baseY + 3.2, cz + 1.2, eggInit * 3.4, '#ffe490', 0.12, true);

  // 古石观景长椅（石腿精确沿局部 X 轴摆放，matches seat (-96.0, -152.5, yaw:-2.55)）
  const sbC = Math.cos(2.55), sbS = Math.sin(2.55);
  bDecor.box(0, 0.42, 5.5, 2.1, 0.16, 0.62, stoneA, [0, 2.55, 0]);
  bDecor.box(-0.68 * sbC, 0.20, 5.5 + 0.68 * sbS, 0.34, 0.40, 0.50, stoneDark, [0, 2.55, 0]);
  bDecor.box(0.68 * sbC, 0.20, 5.5 - 0.68 * sbS, 0.34, 0.40, 0.50, stoneDark, [0, 2.55, 0]);

  markNoOcclude(bSolid.mesh(g, park.mat, true, true));
  markNoOcclude(bDecor.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  mgr._ruinsState = { steleVisuals, eggPillar, eggMat, eggRing, eggRingMat, eggLamp, eggPower: eggInit, cx, baseY, cz };
  mgr._addLoop((t, dt) => {
    const st = mgr._ruinsState;
    for (let i = 0; i < st.steleVisuals.length; i++) {
      const sv = st.steleVisuals[i];
      const on = mgr._litSteleSet.has(i);
      if (on) {
        sv.runeMat.color.setHex(0xffe58e);
        sv.runeMat.opacity = 0.94;
        sv.haloSp.material.opacity = 0.56 + Math.sin(t * 2.6 + i) * 0.12;
        sv.haloSp.scale.setScalar(2.6 + Math.sin(t * 2.2 + i) * 0.25);
        sv.lamp.intensity = 2.0;
      } else {
        sv.runeMat.color.setHex(0x4c757d);
        sv.runeMat.opacity = 0.48;
        sv.haloSp.material.opacity = 0.12;
        sv.lamp.intensity = 0.2;
      }
    }
    const eggWant = mgr._eggTriggered ? 1 : 0;
    st.eggPower += (eggWant - st.eggPower) * Math.min(1, dt * 1.8);
    const vis = st.eggPower > 0.01;
    st.eggPillar.visible = vis;
    st.eggRing.visible = vis;
    if (vis) {
      st.eggMat.uniforms.uPower.value = st.eggPower;
      st.eggRingMat.opacity = st.eggPower * (0.48 + 0.18 * Math.sin(t * 2.2));
      if (!park.soft) st.eggRing.rotation.z += dt * 0.35;
      st.eggLamp.intensity = st.eggPower * 3.4;
    } else {
      st.eggLamp.intensity = 0;
    }
  }, cx, cz, 82);

  mgr._addHit({ type: 'seat-place', place: 'ruins', title: '在古迹石台静坐远眺' }, cx, baseY + 0.85, cz + 5.5, 1.55);
  addVistaSignpost(mgr, parent, -92.2, -148.0, ['古迹远望石台', '青藤古塔 · 山海哲思'], 'vista_ruins', -0.72);
}

// =========================================================================
// 5. 樱花湖畔扩展：西湖朱栏木拱桥 + 湖畔泛舟木码头 (sakurabridge: -74.0, -52.0)
// =========================================================================
function buildSakuraBridge(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const evening = park.light >= 3, autumn = park.season === 3;
  const g = new T.Group(); g.name = 'RegionSakuraBridge'; parent.add(g);
  const b = new Batch(1201), lit = new Batch(1202), rand = b.rand;

  // A. 朱栏木拱桥：严格匹配 openworld.js sakura-bridge (x∈[-82.5, -65.5], z=-52.0, top y = mix(0.06, 0.42, sin(u*PI)))
  const xStart = -82.5, xEnd = -65.5, zMid = -52.0, span = xEnd - xStart;
  const red = '#b53c32', wood = '#a87246', postCol = '#753129', gold = '#e2b858';
  const deckAt = u => mix(0.06, lakeY + 1.40, Math.sin(u * Math.PI));
  const planks = 34;
  for (let i = 0; i < planks; i++) {
    const u = (i + 0.5) / planks, bx = xStart + u * span, by = deckAt(u);
    const slope = Math.atan((deckAt(clamp(u + 0.02, 0, 1)) - deckAt(clamp(u - 0.02, 0, 1))) / (span * 0.04));
    b.box(bx, by - 0.08, zMid, span / planks + 0.04, 0.16, 3.35, tone(wood, 0.90 + rand() * 0.18), [0, 0, slope]);
  }
  const railPosts = 8;
  for (const side of [-1.56, 1.56]) {
    for (let i = 0; i <= railPosts; i++) {
      const u = i / railPosts, bx = xStart + u * span, by = deckAt(u);
      b.box(bx, by + 0.48, zMid + side, 0.14, 1.04, 0.14, red);
      const isBridgeEndLamp = side === 1.56 && (i === 0 || i === railPosts);
      if (!isBridgeEndLamp) b.ell(bx, by + 1.05, zMid + side, 0.10, 0.12, 0.10, gold);
      if (i % 2 === 0) b.tube(bx, (by + lakeY - 1.1) * 0.5, zMid + side * 0.92, 0.14, by - (lakeY - 1.1), 0.13, postCol, 7);
      if (i > 0) {
        if (side === 1.56 && i === 1) continue; // 西端南侧留出缺口，直通泛舟码头青石引阶
        const pu = (i - 1) / railPosts, px = xStart + pu * span, py = deckAt(pu);
        b.beam([px, py + 0.92, zMid + side], [bx, by + 0.92, zMid + side], 0.10, 0.11, red);
        b.beam([px, py + 0.48, zMid + side], [bx, by + 0.48, zMid + side], 0.07, 0.08, red);
      }
    }
  }
  // 桥头双暖灯（顶盖+底座夹持外露暖光纸灯，已略去重叠金顶球）
  for (const bx of [-65.8, -82.2]) {
    const by = deckAt(bx === -65.8 ? 0.98 : 0.02);
    b.box(bx, by + 1.09, zMid + 1.56, 0.26, 0.06, 0.26, '#46372f');
    b.box(bx, by + 1.39, zMid + 1.56, 0.30, 0.08, 0.30, '#363b3e');
    lit.box(bx, by + 1.24, zMid + 1.56, 0.19, 0.24, 0.19, evening ? '#ffe288' : '#fff3d4');
    if (evening) {
      glowSprite(halo, 0xffcc70, 0.48, 2.0, bx, by + 1.24, zMid + 1.56, g);
      mgr._addLamp(bx, by + 1.30, zMid + 1.56, 1.85, '#ffc86e', 0.06, false);
    }
  }

  // B. 湖畔泛舟木码头：严格匹配 openworld.js sakura-dock (x∈[-82.5, -76.5], z∈[-49.0, -44.5], top y=-0.43)
  const dockY = -0.43;
  // 桥头西岸与码头之间的青石引阶（平滑衔接 +0.05 到 -0.43）
  for (let s = 0; s < 4; s++) {
    const u = (s + 0.5) / 4;
    b.box(-81.6, mix(0.02, dockY - 0.04, u), mix(-51.4, -49.1, u), 1.85, 0.22, 0.56, s % 2 ? '#8d887e' : '#7b776e');
  }
  for (let i = 0; i < 14; i++) {
    const dx = -82.25 + i * 0.42;
    b.box(dx, dockY - 0.07, -46.75, 0.36, 0.14, 4.45, tone(wood, 0.88 + rand() * 0.20));
  }
  for (const dx of [-82.1, -79.5, -76.8]) for (const dz of [-48.8, -44.7]) {
    b.tube(dx, dockY - 0.72, dz, 0.12, 1.65, 0.11, '#5d3c27', 7);
    b.tube(dx, dockY + 0.30, dz, 0.11, 0.62, 0.10, '#7a4d32', 7);
  }
  // 码头风铃灯柱与赏樱长椅 (-79.0, -46.5, yaw=0.95 对齐 seat)
  b.tube(-77.1, dockY + 1.15, -45.0, 0.09, 2.32, 0.08, '#5f3b26', 6);
  b.box(-76.8, dockY + 2.22, -45.0, 0.68, 0.09, 0.09, '#7a4d32');
  lit.tube(-76.52, dockY + 1.92, -45.0, 0.13, 0.24, 0.12, evening ? '#ffe088' : '#fff0cf', 6);
  if (evening) {
    glowSprite(halo, 0xffca70, 0.46, 2.0, -76.52, dockY + 1.92, -45.0, g);
    mgr._addLamp(-76.52, dockY + 1.95, -45.0, 1.8, '#ffc86e', 0.06, false);
  }
  addTimberBench(b, -79.0, dockY, -46.5, 0.95);

  // SakuraWestBay 北/西近岸 12 块圆润驳岸青石与水草（柔化低模岸线锯齿）
  const shoreStones = [
    [-67.8, -60.2], [-70.2, -62.4], [-73.4, -63.8], [-76.8, -63.2],
    [-79.8, -61.4], [-82.0, -58.6], [-82.8, -55.2], [-82.2, -43.4],
    [-79.6, -42.2], [-76.4, -41.4], [-72.6, -41.6], [-69.2, -43.2]
  ];
  const reedCol = park.season === 4 ? '#b8b09c' : autumn ? '#b58d46' : '#528848';
  for (let i = 0; i < shoreStones.length; i++) {
    const [sx, sz] = shoreStones[i];
    const sc = 0.55 + rand() * 0.45;
    addRock(b, sx, lakeY + 0.08, sz, sc * 1.25, sc * 0.58, sc * 1.05, tint('#6c716b', '#8d8f86', rand()), park.season === 4 ? '#e6f3fa' : '#577c52', [0, rand() * TAU, 0], i);
    for (let k = 0; k < 4; k++) {
      const rx = sx + (rand() - 0.5) * 0.9, rz = sz + (rand() - 0.5) * 0.9, h = 0.55 + rand() * 0.55;
      b.tri([rx - 0.03, lakeY - 0.05, rz], [rx + 0.03, lakeY - 0.05, rz], [rx + (rand() - 0.5) * 0.25, lakeY + h, rz + 0.14], reedCol, 0.065);
    }
  }

  // C. 系泊轻舟（漂浮在码头东侧 -74.5, -46.6）
  const skiff = new T.Group(); skiff.name = 'SakuraMooredSkiff'; skiff.position.set(-74.5, lakeY + 0.06, -46.6); skiff.rotation.y = 0.24; g.add(skiff);
  const sb = new Batch(1208);
  sb.ell(0, 0.14, 0, 1.85, 0.28, 0.64, '#7d4b2d', undefined, 0, true);
  sb.ell(0, 0.24, 0, 1.52, 0.16, 0.48, '#ba8552');
  sb.box(0, 0.28, 0, 0.28, 0.05, 0.92, '#9a6439');
  sb.beam([-0.9, 0.34, 0.18], [0.9, 0.34, 0.24], 0.032, 0.032, '#d4a66a');
  // 舟头几瓣粉色樱花
  for (let p = 0; p < 4; p++) sb.ell(0.6 + p * 0.15, 0.32, (p % 2 ? 0.12 : -0.10), 0.07, 0.02, 0.06, '#ffb8d0');
  markNoOcclude(sb.mesh(skiff, park.mat, false, true));
  mgr._addLoop(t => {
    if (park.soft) return;
    skiff.position.y = lakeY + 0.06 + Math.sin(t * 1.45) * 0.035;
    skiff.rotation.z = Math.sin(t * 1.15) * 0.04;
  }, -74.5, -46.6, 58);

  // D. 桥畔四株垂樱古树（避开 visit (-64.5,-52) 与桥面）
  const treeGeo = buildTree(autumn ? 2 : 3, park.season, 5, false);
  const treeSpots = [[-64.0, -47.4, 0.7, 1.06], [-64.0, -56.6, 2.4, 1.02], [-84.8, -56.0, 4.1, 1.08], [-84.6, -48.6, 5.2, 0.96]];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, ang, sc] = treeSpots[i];
    const ty = mgr.groundY(tx, tz);
    const tm = new T.Mesh(treeGeo, park.mat);
    tm.position.set(tx, ty - 0.05, tz); tm.rotation.y = ang; tm.scale.setScalar(sc);
    tm.castShadow = true; tm.receiveShadow = true;
    tm.userData.shared = i > 0; markNoOcclude(tm); g.add(tm);
    mgr._addBlock(tx, tz, 0.55);
  }

  markNoOcclude(b.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  mgr._addHit({ type: 'sakura-boat', title: '轻拂轻舟风铃 · 樱湾赏花静坐' }, -76.8, dockY + 1.25, -45.6, 1.85);
  mgr._addHit({ type: 'seat-place', place: 'sakurabridge', title: '在泛舟码头静坐观锦鲤' }, -79.0, dockY + 0.72, -46.5, 1.55);
}

// =========================================================================
// 6. 幽深竹海扩展：山泉石潭 + 读书听雨小亭 (bamboospring: 78.0, -76.0, base y≈3.20)
// =========================================================================
function buildBambooSpring(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const cx = 78.0, cz = -76.0;
  const baseY = mgr.groundY(cx, cz);
  const winter = park.season === 4, evening = park.light >= 3, night = park.light === 4;
  const g = new T.Group(); g.name = 'RegionBambooSpring'; g.position.set(cx, baseY, cz); parent.add(g);
  const bSolid = new Batch(1221), bDecor = new Batch(1222), lit = new Batch(1223), rand = bDecor.rand;

  // A. 古雅读书听雨小亭 (局部 (-0.4, -1.6) -> 世界 (77.6, -77.6)，二层叠檐飞翘 + 矮栏 + 青苔汀步)
  const px = -0.4, pz = -1.6;
  const cedar = '#613c26', roofCol = winter ? '#e6f4fc' : '#2e4149', roofDark = winter ? '#c8e0ee' : '#223238', trim = '#c89b52';
  bDecor.box(px, -0.35, pz, 4.4, 0.92, 4.4, '#6e726b');
  bDecor.box(px, 0.14, pz, 4.2, 0.10, 4.2, '#a39988');
  for (const sx of [-1.72, 1.72]) for (const sz of [-1.72, 1.72]) {
    bSolid.tube(px + sx, 1.55, pz + sz, 0.12, 2.92, 0.11, cedar, 8);
    bSolid.tube(px + sx, 0.22, pz + sz, 0.20, 0.18, 0.18, '#7b7d77', 8);
    mgr._addBlock(cx + px + sx, cz + pz + sz, 0.26);
  }
  // 西/北/东三侧低矮木格栏杆（南侧敞开朝向长椅与山泉）
  for (const [ax, az, bx, bz] of [[-1.72, -1.72, 1.72, -1.72], [-1.72, -1.72, -1.72, 1.72], [1.72, -1.72, 1.72, 1.72]]) {
    bSolid.beam([px + ax, 0.86, pz + az], [px + bx, 0.86, pz + bz], 0.09, 0.10, cedar);
    bSolid.beam([px + ax, 0.48, pz + az], [px + bx, 0.48, pz + bz], 0.07, 0.07, trim);
    bSolid.box(px + (ax + bx) * 0.5, 0.50, pz + (az + bz) * 0.5, 0.09, 0.72, 0.09, cedar);
  }
  bSolid.box(px, 2.98, pz, 3.85, 0.16, 3.85, cedar);
  // 双层微翘飞檐四角攒尖顶（下檐缓出挑，上檐陡收微翘）
  const midY = 3.68, topY = 4.92;
  const lowCorners = [[-2.95, -2.95], [2.95, -2.95], [2.95, 2.95], [-2.95, 2.95]];
  const upCorners = [[-1.75, -1.75], [1.75, -1.75], [1.75, 1.75], [-1.75, 1.75]];
  for (let i = 0; i < 4; i++) {
    const lc1 = lowCorners[i], lc2 = lowCorners[(i + 1) % 4];
    const uc1 = upCorners[i], uc2 = upCorners[(i + 1) % 4];
    bSolid.quad([px + lc1[0], 3.16, pz + lc1[1]], [px + lc2[0], 3.16, pz + lc2[1]], [px + uc2[0], midY, pz + uc2[1]], [px + uc1[0], midY, pz + uc1[1]], tone(roofDark, i % 2 ? 0.94 : 1.04));
    bSolid.tri([px + uc1[0], midY, pz + uc1[1]], [px + uc2[0], midY, pz + uc2[1]], [px, topY, pz], tone(roofCol, i % 2 ? 0.96 : 1.04));
    bSolid.beam([px + lc1[0], 3.22, pz + lc1[1]], [px + uc1[0], midY + 0.02, pz + uc1[1]], 0.09, 0.09, trim);
    bSolid.beam([px + uc1[0], midY + 0.02, pz + uc1[1]], [px, topY, pz], 0.08, 0.08, trim);
    bSolid.ell(px + lc1[0], 3.25, pz + lc1[1], 0.09, 0.09, 0.09, trim);
  }
  bSolid.ell(px, topY + 0.16, pz, 0.16, 0.24, 0.16, trim);
  // 书案、摊开书卷、茶碗与带细吊绳+帽盖底座的暖纸灯
  bDecor.box(px, 0.62, pz, 1.48, 0.09, 0.86, '#875736');
  for (const sx of [-0.62, 0.62]) bDecor.box(px + sx, 0.36, pz, 0.10, 0.50, 0.72, cedar);
  bDecor.box(px - 0.18, 0.69, pz, 0.56, 0.04, 0.38, '#f5ecd4');
  bDecor.tube(px + 0.42, 0.72, pz + 0.12, 0.065, 0.11, 0.055, '#689d8c', 8);
  bSolid.tube(px, 2.77, pz, 0.015, 0.28, 0.015, '#4c3222', 5);
  bSolid.tube(px, 2.65, pz, 0.21, 0.05, 0.10, '#4c3222', 6);
  bSolid.tube(px, 2.31, pz, 0.16, 0.04, 0.18, '#4c3222', 6);
  lit.tube(px, 2.48, pz, 0.18, 0.32, 0.16, evening ? '#ffe08a' : '#fff1cf', 6);
  if (evening) {
    glowSprite(halo, 0xffca70, 0.54, 2.6, px, 2.48, pz, g);
    mgr._addLamp(cx + px, baseY + 2.52, cz + pz, 2.1, '#ffc86e', 0.06, false);
  }

  // 青苔汀步石串联西侧入口 (-5.5, 5.5)、长椅 (0, 1.8)、古亭与山泉石潭
  for (const [tx, tz] of [[-4.2, 4.4], [-3.0, 3.4], [-1.8, 2.5], [1.4, 1.3], [2.4, 0.9], [-0.4, 0.7]]) {
    const ty = mgr.groundY(cx + tx, cz + tz) - baseY;
    bDecor.ell(tx, ty + 0.025, tz, 0.44, 0.06, 0.36, tint('#7b8579', '#a4ac96', rand()), [0, rand() * TAU, 0]);
  }

  // B. 清冽山泉石潭（东南外移 +0.8m 至局部 (4.8, 0.4) -> 世界 (82.8, -75.6)，彻底脱离古亭基座）
  const sx0 = 4.8, sz0 = 0.4;
  bDecor.tube(sx0, -0.26, sz0, 3.05, 0.54, 2.85, '#2b585f', 16);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const rx = sx0 + Math.cos(a) * 2.85, rz = sz0 + Math.sin(a) * 2.65;
    const isHighRock = Math.cos(a) > 0.3;
    const isFrontFacing = Math.cos(a) < 0.2;
    const rockY = isHighRock ? 0.73 : (isFrontFacing ? 0.03 : 0.26);
    const rockRy = isHighRock ? (0.95 + rand() * 0.25) : (isFrontFacing ? (0.11 + rand() * 0.05) : (0.44 + rand() * 0.12));
    addRock(bDecor, rx, rockY, rz, 0.65 + rand() * 0.45, rockRy, 0.65, '#59635d', winter ? '#e6f4fc' : '#4a7f4c', [0, a, 0], i);
  }
  const springGeo = new T.CircleGeometry(2.75, 24); springGeo.rotateX(-Math.PI / 2);
  const springMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { clock: park.time, deep: { value: rgb(night ? '#164c5c' : '#2e8e94') }, glow: { value: rgb('#b8faf6') } },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float clock; uniform vec3 deep,glow;
      void main(){
        float r=length(vP-vec2(.6,0.));
        float ring=sin(r*5.5-clock*2.8)*.5+.5;
        vec3 col=mix(deep,glow,ring*.35+(1.-smoothstep(0.,1.2,r))*.32);
        gl_FragColor=vec4(col,.82*(1.-smoothstep(2.1,2.75,length(vP))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const springMesh = new T.Mesh(springGeo, springMat);
  springMesh.position.set(sx0, 0.06, sz0); springMesh.userData.ownMaterial = true; markNoOcclude(springMesh); g.add(springMesh);
  // 叠岩细泉水帘
  const trick = new T.Mesh(new T.PlaneGeometry(0.68, 1.35), new T.MeshBasicMaterial({ color: '#c4f8fa', transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false }));
  trick.position.set(sx0 + 1.85, 0.72, sz0); trick.rotation.y = -Math.PI * 0.5; trick.userData.ownMaterial = true; markNoOcclude(trick); g.add(trick);

  // C. 11 组“3-4 竿一丛”的生态翠竹林（避开西/西南访客视线走廊、古亭基座、长椅与石潭）
  const stalkA = winter ? '#4b7a68' : '#357d44', stalkB = winter ? '#7ea698' : '#76b559', nodeCol = winter ? '#bad6dc' : '#b7d985';
  const clustersCount = park.quality === 1 ? 8 : 11;
  for (let c = 0; c < clustersCount; c++) {
    const a = (c * 7 % 11) * TAU / 11 + rand() * 0.22;
    const rad = 5.4 + rand() * 4.0;
    const cxB = Math.cos(a) * rad, czB = Math.sin(a) * rad;
    // 避开 SW 到达机位 (-5.5, 5.5) 与朝向亭/泉的视线走廊
    if (cxB < -1.0 && czB > -0.5) continue;
    if (Math.hypot(cxB - px, czB - pz) < 3.6 || Math.hypot(cxB, czB - 1.8) < 2.8 || Math.hypot(cxB - sx0, czB - sz0) < 3.6) continue;
    const culms = 3 + (c % 2);
    for (let k = 0; k < culms; k++) {
      const ca = k * TAU / culms + rand() * 0.4, cr = 0.22 + rand() * 0.42;
      const bx = cxB + Math.cos(ca) * cr, bz = czB + Math.sin(ca) * cr;
      const by = mgr.groundY(cx + bx, cz + bz) - baseY;
      addBambooStalk(bDecor, bx, by - 0.1, bz, 5.4 + rand() * 3.8, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, stalkA, stalkB, nodeCol, winter, rand);
    }
  }
  // 低矮的苔岩、竹笋和落叶填补亭外林缘，给正面留出开阔的入座通道。
  const garden=random(35419);
  for(const [gx,gz] of [[-6.5,1.6],[-6.9,2.8],[-4.9,-4.6],[-1.65,4.7],[.5,5.9],[2.35,4.7],[5.2,4.25],[7.8,3.5]]){
    for(let j=0;j<6;j++){
      const a=j*2.4,dx=gx+Math.cos(a)*j*.19,dz=gz+Math.sin(a)*j*.17;
      const dy=mgr.groundY(cx+dx,cz+dz)-baseY;
      if(j===0||j===3){
        const r=.32+.19*garden();
        bDecor.ell(dx,dy+.055,dz,r*1.2,r*.48,r,'#657165',[.08,a,.07]);
        bDecor.ell(dx,dy+.18,dz,r*.94,r*.32,r*.8,winter?'#deebef':'#729347',[.08,a,.07]);
      }else{
        for(let k=0;k<7;k++){
          const theta=a+k*.9,h=.13+garden()*.24,u=Math.cos(theta),v=Math.sin(theta);
          bDecor.tri([dx-v*.055,dy-.026,dz+u*.055],[dx+v*.055,dy-.026,dz-u*.055],
            [dx+u*h*.87,dy+h,dz+v*h*.87],tint(winter?'#a4b6b1':'#427258',winter?'#dcebde':'#9cbd54',garden()),.026);
        }
      }
    }
  }
  if(!winter)for(let j=0;j<130;j++){
    const dx=-8+garden()*7.2,dz=1.15+garden()*6.5,a=garden()*TAU;
    if(Math.hypot(dx,dz-1.8)<1.7)continue;
    const y=mgr.groundY(cx+dx,cz+dz)-baseY+.014;
    const x=Math.cos(a),z=Math.sin(a);
    bDecor.tri([dx-x*.108,y,dz-z*.108],[dx+z*.038,y+.007,dz-x*.038],[dx+x*.12,y,dz+z*.12],tint('#a2a548','#dfb970',garden()));
  }
  addTimberBench(bDecor, 0.0, 0.0, 1.8, 0.42);

  // 古亭西侧留空的竹林里有一方读碑处。与书斋共用底稿和石刻模型。
  const stone=springStele,stoneY=mgr.groundY(stone.x,stone.z);
  const tag={type:'joy-stele',get title(){return L('读竹林石刻 · 乐是心之本体','Read Wang Yangming’s bamboo stele')}};
  for(let k=-1;k<=1;k++){
    const x=stone.x+.886*k*Math.cos(stone.yaw),z=stone.z-.886*k*Math.sin(stone.yaw);
    mgr._addHit(tag,x,stoneY+.93,z,.87);
    mgr._addBlock(x,z,.45);
  }

  markNoOcclude(bSolid.mesh(g, park.mat, true, true));
  markNoOcclude(bDecor.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  mgr._addHit({ type: 'bamboo-spring', title: '古亭读书听雨 · 清泉涤心' }, cx - 0.4, baseY + 1.15, cz - 1.2, 1.85);
  mgr._addHit({ type: 'seat-place', place: 'bamboospring', title: '在竹林石潭旁静坐听泉' }, cx, baseY + 0.72, cz + 1.8, 1.45);
}

// =========================================================================
// 7. 金秋高原扩展：麦田风车坡 + 彩色风筝 + 眺望长椅 (autumnridge: 96.0, -24.0, base y≈7.50)
// =========================================================================
function buildAutumnRidge(mgr, parent) {
  const park = mgr.park;
  const cx = 96.0, cz = -24.0;
  const baseY = mgr.groundY(cx, cz);
  const winter = park.season === 4;
  const g = new T.Group(); g.name = 'RegionAutumnRidge'; g.position.set(cx, baseY, cz); parent.add(g);
  const b = new Batch(1241), rand = b.rand;
  // 碎叶贴合坡面，装饰随机数与整座麦田隔离。
  b.rand=random(9736);
  for(let i=0;i<132;i++){
    const x=-10.4+6.7*b.rand(),z=(b.rand()-.5)*5.95;
    const y=mgr.groundY(cx+x,cz+z)-baseY;
    b.ell(x,y+.011,z,.073,.014,.122,winter?'#ebf5f4':i%2?'#dea02f':'#c06f1d',[.14,i,.04]);
  }
  b.rand=rand;

  // A. 阳光金色麦浪（3-5 穗成簇麦团 + 严格避开土路、visit、seat 与线轴）
  const clusterCount = park.quality === 1 ? 65 : 140;
  const wheatA = winter ? '#d9d5c4' : '#e6b84c', wheatB = winter ? '#ece9dc' : '#f4cf62', stemCol = winter ? '#b4b09e' : '#c49638';
  for (let i = 0; i < clusterCount; i++) {
    const wx = (rand() - 0.5) * 18.0, wz = (rand() - 0.5) * 16.0;
    if (distToOpenWorldRoad(cx + wx, cz + wz) < 2.2) continue;
    if (Math.hypot(wx + 9.5, wz) < 3.4 || Math.hypot(wx - 3.5, wz - 2.5) < 2.6 || Math.hypot(wx - 0.5, wz + 2.5) < 2.2 || Math.hypot(wx - 6.8, wz - 2.0) < 1.3) continue;
    const ears = 3 + (i % 3);
    for (let k = 0; k < ears; k++) {
      const ex = wx + (rand() - 0.5) * 0.42, ez = wz + (rand() - 0.5) * 0.42;
      const wy = mgr.groundY(cx + ex, cz + ez) - baseY;
      const h = 0.66 + rand() * 0.46, lean = 0.12 + rand() * 0.14;
      b.branch([ex, wy - 0.06, ez], [ex + lean, wy + h, ez + lean * 0.35], 0.017, 0.009, stemCol, 3, 0.075);
      b.ell(ex + lean * 1.15, wy + h + 0.07, ez + lean * 0.4, 0.058, 0.16, 0.058, (i + k) % 2 ? wheatA : wheatB, [0.22, rand() * TAU, -0.35], 0.105);
    }
  }
  // 牧场木栅栏、带麻绳捆带的草垛与高原风向车轮标柱
  for (let i = 0; i < 6; i++) {
    const fx = -5.5 + i * 2.2, fz = -6.8;
    const fy = mgr.groundY(cx + fx, cz + fz) - baseY;
    b.box(fx, fy + 0.45, fz, 0.11, 0.92, 0.11, '#6f462c');
    if (i < 5) {
      const fy2 = mgr.groundY(cx + fx + 2.2, cz + fz) - baseY;
      b.beam([fx, fy + 0.72, fz], [fx + 2.2, fy2 + 0.72, fz], 0.07, 0.08, '#9f6d40');
      b.beam([fx, fy + 0.38, fz], [fx + 2.2, fy2 + 0.38, fz], 0.06, 0.07, '#9f6d40');
    }
  }
  for (const [hx, hz, ry] of [[-4.8, 4.2, 0.4], [-3.2, 5.1, 1.2]]) {
    const hy = mgr.groundY(cx + hx, cz + hz) - baseY;
    b.tube(hx, hy + 0.56, hz, 0.66, 1.18, 0.66, '#d9a848', 10, [Math.PI * 0.5, ry, 0]);
    for (const off of [-0.34, 0.34]) {
      b.tube(hx + Math.sin(ry) * off, hy + 0.56, hz + Math.cos(ry) * off, 0.675, 0.065, 0.675, '#684426', 10, [Math.PI * 0.5, ry, 0]);
    }
    mgr._addBlock(cx + hx, cz + hz, 0.78);
  }
  // 拴风筝线轴木桩 (局部 (0.5, -2.5) -> 世界 (96.5, -26.5))
  const reelY = mgr.groundY(cx + 0.5, cz - 2.5) - baseY;
  b.tube(0.5, reelY + 0.58, -2.5, 0.12, 1.22, 0.10, '#6c442a', 7);
  b.tube(0.5, reelY + 1.15, -2.5, 0.22, 0.16, 0.22, '#d8a654', 8);

  // 高原眺望长椅 (局部 (3.5, 2.5) -> 世界 seat (99.5, -21.5))
  const benchY = mgr.groundY(cx + 3.5, cz + 2.5) - baseY;
  addTimberBench(b, 3.5, benchY, 2.5, 2.15, '#c28a4e', '#653f28');

  // 两株高大金秋银杏树
  const ginkgoGeo = buildTree(2, park.season, 7, false);
  for (const [gx, gz, ang, sc, share] of [[-3.5, -7.2, 0.9, 1.18, false], [7.5, -5.8, 2.8, 1.12, true]]) {
    const gy = mgr.groundY(cx + gx, cz + gz) - baseY;
    const gm = new T.Mesh(ginkgoGeo, park.mat);
    gm.position.set(gx, gy - 0.05, gz); gm.rotation.y = ang; gm.scale.setScalar(sc);
    gm.castShadow = true; gm.receiveShadow = true; gm.userData.shared = share; markNoOcclude(gm); g.add(gm);
    mgr._addBlock(cx + gx, cz + gz, 0.58);
  }
  markNoOcclude(b.mesh(g, park.mat, false, true));

  // B. 天空随风轻曳的三只彩色风筝（1.35x 剪影放大 + 长飘带，3 号风筝避开左上 HUD）
  const kiteSpecs = [
    { x: 2.2, y: 9.2, z: -4.2, colA: '#e35648', colB: '#ffd966', phase: 0.0 },
    { x: 6.4, y: 11.4, z: -1.8, colA: '#4ba3d9', colB: '#fff6e0', phase: 2.1 },
    { x: 4.5, y: 8.6, z: -6.2, colA: '#f29e38', colB: '#ffadc4', phase: 4.3 }
  ];
  const kites = [];
  const lineMat = new T.LineBasicMaterial({ color: '#f2ebd8', transparent: true, opacity: 0.52 });
  for (let i = 0; i < kiteSpecs.length; i++) {
    const ks = kiteSpecs[i];
    const kg = new T.Group(); kg.name = 'AutumnKite-' + i; kg.position.set(ks.x, ks.y, ks.z); kg.scale.setScalar(1.35); g.add(kg);
    const kb = new Batch(1250 + i * 7);
    kb.tri([0, 0.85, 0], [-0.62, 0.08, 0.08], [0, -0.78, 0], ks.colA);
    kb.tri([0, 0.85, 0], [0, -0.78, 0], [0.62, 0.08, 0.08], ks.colB);
    kb.beam([0, 0.85, 0.02], [0, -0.78, 0.02], 0.03, 0.03, '#5c3c24');
    kb.beam([-0.62, 0.08, 0.09], [0.62, 0.08, 0.09], 0.03, 0.03, '#5c3c24');
    // 飘逸加长彩带尾
    for (let s = 0; s < 7; s++) {
      kb.box(Math.sin(s * 0.9) * 0.16, -0.98 - s * 0.44, -0.08 - s * 0.12, 0.13, 0.36, 0.02, s % 2 ? ks.colA : ks.colB, [0.35, 0, Math.cos(s) * 0.25], 0.14);
    }
    markNoOcclude(kb.mesh(kg, park.mat, false, false));
    const linePts = new Float32Array([0.5, reelY + 1.15, -2.5, ks.x, ks.y - 0.2, ks.z]);
    const lineGeo = new T.BufferGeometry();
    lineGeo.setAttribute('position', new T.BufferAttribute(linePts, 3));
    const line = new T.Line(lineGeo, lineMat);
    line.userData.ownMaterial = i === 0; markNoOcclude(line); g.add(line);
    kites.push({ kg, ks, lineGeo, linePts });
  }
  mgr._kiteState = { liftUntil: -1, lift: 0, cx, baseY, cz };
  mgr._addLoop((t, dt) => {
    const want = t < mgr._kiteState.liftUntil ? 1 : 0;
    mgr._kiteState.lift += (want - mgr._kiteState.lift) * Math.min(1, dt * 2.2);
    const lift = mgr._kiteState.lift;
    for (let i = 0; i < kites.length; i++) {
      const k = kites[i], ks = k.ks;
      const swayX = park.soft ? 0 : Math.sin(t * 0.85 + ks.phase) * (1.15 + lift * 0.8);
      const swayY = (park.soft ? 0 : Math.cos(t * 1.15 + ks.phase) * 0.52) + lift * 2.6;
      const swayZ = park.soft ? 0 : Math.sin(t * 0.62 + ks.phase * 1.4) * 0.85;
      const nx = ks.x + swayX, ny = ks.y + swayY, nz = ks.z + swayZ;
      k.kg.position.set(nx, ny, nz);
      k.kg.rotation.set(0.38 + lift * 0.15, 0.65 + (park.soft ? 0 : Math.sin(t * 0.7 + ks.phase) * 0.28), park.soft ? 0 : Math.cos(t * 1.3 + ks.phase) * 0.22);
      k.linePts[3] = nx; k.linePts[4] = ny - 0.18; k.linePts[5] = nz;
      k.lineGeo.attributes.position.needsUpdate = true;
    }
  }, cx, cz, 78);

  mgr._addHit({ type: 'autumn-kite', title: '扯动风筝丝线 · 迎风放鸢' }, cx + 0.5, baseY + reelY + 1.15, cz - 2.5, 1.65);
  mgr._addHit({ type: 'seat-place', place: 'autumnridge', title: '在高原长椅望麦浪与彩鸢' }, cx + 3.5, baseY + benchY + 0.72, cz + 2.5, 1.55);
  addVistaSignpost(mgr, parent, 102.8, -22.0, ['银杏风筝高坡', '金色麦浪 · 东望灯塔海天'], 'vista_autumn', 1.95);
}

// =========================================================================
// 8. 地下世界扩展：星萤秘窟向西贯通的溶洞大厅、晶湖与悬垂钟乳石柱 (deepcavern: -74.0, -92.0, base y≈1.20)
// =========================================================================
function buildDeepCavern(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const cx = -74.0, cz = -92.0;
  const baseY = mgr.groundY(cx, cz);
  const winter = park.season === 4;
  const g = new T.Group(); g.name = 'RegionDeepCavern'; g.position.set(cx, baseY, cz); parent.add(g);
  const bSolid = new Batch(1261), bDecor = new Batch(1262), rand = bDecor.rand;
  const rockMoss = winter ? '#bfd6e2' : '#3d6952';

  // 宏伟幽深溶洞大厅石底与四周苍苔玄武岩洞壁（东侧大开口面向 visit (11.0, 2.0) -> 世界 (-63,-90) 与星萤秘窟）
  bDecor.tube(0, -0.35, 0, 11.4, 0.76, 11.4, '#2d3740', 20);
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * 0.28 + i * (Math.PI * 1.44) / 15;
    const rx = Math.cos(a) * 10.6, rz = Math.sin(a) * 10.2;
    const h = 6.2 + Math.sin(i / 15 * Math.PI) * 3.8 + rand() * 1.2;
    addRock(bSolid, rx, h * 0.42, rz, 2.8 + rand() * 0.9, h * 0.62, 2.7 + rand() * 0.8, tint('#2e3944', '#46545e', rand()), i % 2 === 0 ? rockMoss : null, [rand() * 0.2, a, rand() * 0.2], i);
    // 穹顶斜岩拱
    addRock(bDecor, Math.cos(a) * 6.2, h + 0.6, Math.sin(a) * 5.8, 3.6, 1.85, 3.2, '#27313b', null, [0, a, 0.26], i + 2);
    mgr._addBlock(cx + rx, cz + rz, 1.45);
  }
  // 东侧巨岩洞门顶楣 + 封顶巨岩（彻底封堵东北/东南穹顶漏天缝）
  addRock(bDecor, 7.6, 7.2, 0.8, 2.6, 1.8, 5.4, '#2d3944', rockMoss, [0.05, 0, 0.14], 1);
  addRock(bDecor, 4.2, 8.4, -2.6, 4.8, 2.1, 4.4, '#27313b', rockMoss, [0.08, 0.2, 0.18], 2);
  addRock(bDecor, 4.2, 8.4, 2.8, 4.8, 2.1, 4.4, '#27313b', rockMoss, [-0.08, -0.2, 0.18], 4);
  addRock(bDecor, 5.4, 7.9, 0.2, 3.8, 2.0, 5.6, '#29333d', rockMoss, [0.04, 0.1, 0.16], 5);
  // 洞顶中央密闭岩穹
  addRock(bDecor, -1.5, 9.6, -0.4, 8.2, 2.1, 8.4, '#232d37', rockMoss, [0.08, 0.2, 0.1], 3);
  // 洞口边缘苔石过渡（柔化灰石圆盘与草坡边缘）
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.36 + i * (Math.PI * 0.72) / 7;
    const rx = Math.cos(a) * 10.6, rz = Math.sin(a) * 10.2;
    const onPath=Math.hypot(rx-11,rz-2)<2.4;
    addRock(bDecor, rx, onPath?-.30:-.04, rz, 1.35 + rand() * 0.45, onPath?.22:.36, 1.15 + rand() * 0.35, '#3b494e', rockMoss, [0, a, 0], i);
  }

  // 悬垂钟乳石柱（18 根自洞顶垂落，长短错落，尖端带晶蓝矿脉！）
  const stalLit = new Batch(1265);
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const xx=9.67-.77*j,zz=side*(2.8+.58*Math.sin(j*4.3));
    const h=.26+.64*Math.abs(Math.sin(j*3.72));
    stalLit.tube(xx,h*.47,zz,.126,h,.06,j%2?'#427b96':'#67598c',5,[.16,j,.18]);
    stalLit.tube(xx,h+.055,zz,.071,.14,.001,j%2?'#7ef5e0':'#b9bdfa',5);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * TAU / 18 + rand() * 0.25, rr = 1.8 + rand() * 6.8;
    const sx = -1.2 + Math.cos(a) * rr, sz = -0.5 + Math.sin(a) * rr;
    const len = 1.6 + rand() * 2.8, topY = 8.4 - rr * 0.14;
    bDecor.tube(sx, topY - len * 0.5, sz, 0.06, len, 0.34 + rand() * 0.22, tint('#4a5864', '#6d7b85', rand()), 7);
    if (i % 3 === 0) stalLit.ell(sx, topY - len - 0.04, sz, 0.09, 0.16, 0.09, '#7dfcf4');
  }

  // 发光地下晶湖与地面幽蓝矿脉裂隙（位于局部 (-2.2, -1.2)，避开 seat (2.5, 3.5)）
  const waveTime = { value: -99 };
  const seamB = new Batch(1266);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.35;
    for (let s = 0; s < 3; s++) {
      const r0 = 3.2 + s * 2.1, r1 = r0 + 1.8;
      seamB.beam([Math.cos(a) * r0, 0.055, Math.sin(a) * r0], [Math.cos(a + 0.09) * r1, 0.055, Math.sin(a + 0.09) * r1], 0.09, 0.025, '#ffffff');
    }
  }
  const seamMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { clock: park.time, waveTime },
    vertexShader: `varying vec3 vL; void main(){ vL=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vL; uniform float clock,waveTime; void main(){
      float r=length(vL.xz); float age=clock-waveTime;
      float wv=(age>0.&&age<5.2)?exp(-pow((r-age*2.3)/1.1,2.))*(1.-age/5.2):0.;
      float base=.18+.08*sin(clock*1.5-r*.7);
      vec3 col=mix(vec3(.22,.84,.94),vec3(.78,.66,1.),clamp(wv,0.,1.));
      gl_FragColor=vec4(col,clamp(base+wv*.82,0.,.92));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const seamMesh = seamB.mesh(g, seamMat, false, false);
  if (seamMesh) { seamMesh.userData.ownMaterial = true; markNoOcclude(seamMesh); }

  const lakeGeo = new T.CircleGeometry(5.2, 32); lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { clock: park.time, waveTime },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float clock,waveTime;
      void main(){
        float r=length(vP);
        float age=clock-waveTime;
        float wv=(age>0.&&age<5.2)?exp(-pow((r-age*2.2)/.75,2.))*(1.-age/5.2):0.;
        float glow=.45+.25*sin(r*2.4-clock*1.8)+.18*cos(vP.x*2.1+vP.y*1.9+clock);
        vec3 col=mix(vec3(.08,.36,.52),vec3(.32,.92,.96),clamp(glow*.65+wv*1.1,0.,1.));
        col+=vec3(.78,.64,1.)*wv*.65;
        float edge=1.-smoothstep(4.1,5.2,r);
        gl_FragColor=vec4(col,.86*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const lakeMesh = new T.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(-2.2, 0.08, -1.2); lakeMesh.userData.ownMaterial = true; markNoOcclude(lakeMesh); g.add(lakeMesh);

  // 中央共鸣晶柱群与环湖发光晶簇（菲涅尔切面高光 + 多角度斜生晶牙）
  const cMat = new T.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { clock: park.time, waveTime },
    vertexShader: `varying vec3 vN,vV,vL; void main(){
      vL=position; vN=normalize(normalMatrix*normal);
      vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN,vV,vL; uniform float clock,waveTime;
      void main(){
        float fres=pow(1.-max(0.,dot(normalize(vN),normalize(vV))),2.2);
        float age=clock-waveTime;
        float wv=(age>0.&&age<5.2)?exp(-pow((length(vL.xz)-age*2.4)/1.2,2.))*(1.-age/5.2):0.;
        float p=.75+.25*sin(clock*2.0+vL.y*.8);
        vec3 base=mix(vec3(.14,.74,.90),vec3(.74,.62,1.),clamp(fres*.75+vL.y*.18,0.,1.));
        vec3 col=base*(.72+.32*p+fres*1.05)+vec3(.82,1.,1.)*wv*1.2;
        gl_FragColor=vec4(col,.90);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const cb = new Batch(1268);
  const spireClusters = [[-1.6, -0.6, 3.8], [-6.2, -3.5, 3.2], [-6.8, 2.4, 2.8], [0.8, -5.8, 2.9], [-2.5, 4.8, 2.6]];
  for (const [kx, kz, kh] of spireClusters) {
    cb.tube(kx, kh * 0.45, kz, 0.46, kh * 0.9, 0.08, '#ffffff', 6, [(rand() - 0.5) * 0.2, rand() * TAU, (rand() - 0.5) * 0.2]);
    cb.tube(kx + 0.52, kh * 0.3, kz - 0.35, 0.28, kh * 0.6, 0.06, '#ffffff', 6, [0.22, 0.5, -0.18]);
    cb.tube(kx - 0.44, kh * 0.24, kz + 0.42, 0.22, kh * 0.48, 0.05, '#ffffff', 6, [-0.28, 1.4, 0.26]);
    cb.tube(kx + 0.18, kh * 0.20, kz + 0.48, 0.18, kh * 0.40, 0.04, '#ffffff', 6, [0.32, -0.7, 0.24]);
  }
  const cMesh = cb.mesh(g, cMat, false, false);
  if (cMesh) { cMesh.userData.ownMaterial = true; markNoOcclude(cMesh); }
  mgr._addBlock(cx - 1.6, cz - 0.6, 1.05);

  // 天然青苔磐石座 (局部 (2.5, 3.5) -> 世界 seat (-71.5, -88.5))
  addRock(bDecor, 2.5, 0.24, 3.5, 1.05, 0.34, 0.68, '#4e5b64', rockMoss, [0, -0.85, 0], 2);
  addRock(bDecor, 1.9, 0.14, 4.1, 0.48, 0.22, 0.44, '#46525a', rockMoss, [0, 0.4, 0], 4);
  markNoOcclude(bSolid.mesh(g, park.mat, true, true));
  markNoOcclude(bDecor.mesh(g, park.mat, false, true));
  const slm = stalLit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (slm) { slm.userData.ownMaterial = true; markNoOcclude(slm); }

  glowSprite(halo, 0x62f8ee, 0.62, 5.2, -1.6, 2.3, -0.6, g);
  glowSprite(halo, 0xb88cff, 0.36, 3.4, -6.2, 2.2, -3.5, g);
  mgr._addLamp(cx - 1.6, baseY + 2.4, cz - 0.6, 2.9, '#62f5ea', 0.07, true);
  mgr._addLamp(cx - 6.0, baseY + 2.2, cz - 3.2, 1.5, '#b88aff', 0.08, true);

  mgr._cavernState = { waveTime, cx, baseY, cz };
  mgr._addHit({ type: 'cavern-crystal', title: '轻触地下晶湖共鸣钟乳' }, cx - 0.2, baseY + 1.45, cz + 0.6, 1.95);
  mgr._addHit({ type: 'seat-place', place: 'deepcavern', title: '在晶湖溶洞静坐听水' }, cx + 2.5, baseY + 0.72, cz + 3.5, 1.45);
}

// =========================================================================
// 9. 云上群岛扩展：外围高空青石小浮岛链与穿云风环 (cloudchain，西北高地上空)
// =========================================================================
function buildCloudChain(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  const {x:cx,y:cy,z:cz} = cloudChain;
  const winter = park.season === 4, autumn = park.season === 3, night = park.light === 4;
  const g = new T.Group(); g.name = 'RegionCloudChain'; g.position.set(cx, cy, cz); parent.add(g);
  const b = new Batch(1281), lit = new Batch(1282), rand = b.rand;
  b.rand=random(6592);
  for(let i=0;i<28;i++){
    const a=TAU*i/28,x0=Math.cos(a)*7.65,z0=Math.sin(a)*7.65;
    b.ell(x0,0,z0,.54,.22,.51,winter?'#e4f2f7':'#8fa7a3',[0,a,.08]);
    if(i%4===0){
      b.tube(x0,.51,z0,.125,.68,.099,'#71624b',6);
      lit.tube(x0,.95,z0,.135,.24,.126,night?'#7ccac8':'#fae5ab',6);
      b.tube(x0,1.14,z0,.24,.16,.06,'#405260',6);
    }
  }
  b.rand=rand;

  const grass = winter ? '#e4f4fa' : autumn ? '#d6ad5c' : '#74b264';
  const stone = '#5e6b75', stoneDark = '#45505a';
  // 主青石浮岛 (deckR = 8.2m，下锥倒置修正为上宽下尖)
  b.tube(0, -0.26, 0, 8.3, 0.52, 8.35, grass, 18);
  b.tube(0, -0.64, 0, 7.6, 0.36, 8.4, '#528b4c', 18);
  b.tube(0, -2.75, 0, 2.4, 4.0, 7.5, stone, 12);
  b.tube(0, -6.25, 0, 0.22, 3.6, 2.4, stoneDark, 9);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.4, rr = 3.4 + rand() * 2.8, h = 2.8 + rand() * 3.2;
    b.tube(Math.cos(a) * rr, -1.2 - h * 0.5, Math.sin(a) * rr, 0.12, h, 0.95 + rand() * 0.45, stone, 6);
  }
  // 岛底错落斜岩层 + 岛顶青石汀步与野花草簇
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.2, rr = 4.6 + rand() * 2.2, ry = 1.2 + rand() * 0.9;
    b.ell(Math.cos(a) * rr, -1.6 - ry - rand() * 0.5, Math.sin(a) * rr, 1.3 + rand() * 0.7, ry, 1.1 + rand() * 0.6, tint('#53606b', '#75838e', rand()), [rand() * 0.25, a, rand() * 0.25]);
  }
  for (const [tx, tz] of [[-1.6, 4.6], [-0.8, 3.8], [0.2, 2.6], [1.4, 1.4], [2.4, 0.4], [-2.2, 1.2]]) {
    b.ell(tx, 0.02, tz, 0.42, 0.05, 0.34, tint('#879196', '#aab3b8', rand()), [0, rand() * TAU, 0]);
  }
  if (!winter) {
    const flCols = park.season === 3 ? ['#f2b84b', '#e88238'] : ['#ffd56b', '#ffb8d0', '#fff6dc'];
    for (let i = 0; i < 24; i++) {
      const a = rand() * TAU, rr = 2.2 + rand() * 5.0;
      const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr;
      if (Math.hypot(fx, fz + 3.2) < 1.8 || Math.hypot(fx, fz - 5.5) < 1.8) continue;
      b.ell(fx, 0.08, fz, 0.14, 0.10, 0.14, flCols[i % flCols.length], undefined, 0.045);
    }
  }
  // 南侧观景青石栏与云端长椅 (seat: (0, 0, 5.5))
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI * 0.5 + i * 0.19;
    const rx = Math.cos(a) * 7.4, rz = Math.sin(a) * 7.4;
    b.box(rx, 0.48, rz, 0.14, 0.96, 0.14, '#7d8a92');
    if (i < 3) {
      const a2 = Math.PI * 0.5 + (i + 1) * 0.19;
      b.beam([rx, 0.88, rz], [Math.cos(a2) * 7.4, 0.88, Math.sin(a2) * 7.4], 0.09, 0.10, '#a6b2b8');
    }
  }
  addTimberBench(b, 0, 0, 5.5, 2.65, '#c89258', '#6a442a');
  // 航标星灯柱
  b.box(-3.6, 1.32, 3.8, 0.14, 2.64, 0.14, '#5e3c28');
  lit.tube(-3.6, 2.74, 3.8, 0.22, 0.36, 0.20, '#ffe694', 6);
  glowSprite(halo, 0xffde82, park.light >= 3 ? 0.56 : 0.24, 2.6, -3.6, 2.74, 3.8, g);
  mgr._addLamp(cx - 3.6, cy + 2.74, cz + 3.8, 2.0, '#ffe082', 0.06, true);

  // 两座外围卫星青石小浮岛（形成高空浮岛链，修正锥体方向）
  for (const {dx:x,dy:y,dz:z,r} of chainIslets) {
    b.tube(x, y - 0.22, z, r, 0.46, r, grass, 12);
    b.tube(x, y - 2.1, z, 0.28, 3.5, r * 0.88, stone, 9);
    lit.ell(x, y + 0.65, z, 0.32, 0.54, 0.32, '#9cf8ec');
    glowSprite(halo, 0x9cf8ec, 0.38, 2.4, x, y + 0.65, z, g);
  }
  markNoOcclude(b.mesh(g, park.mat, false, true));
  const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
  if (lm) { lm.userData.ownMaterial = true; markNoOcclude(lm); }

  // 环绕浮岛链的流动云团 Puff 带
  const cloudRing = new T.Group(); g.add(cloudRing);
  const crb = new Batch(1285);
  const cloudCol = night ? '#6e8db0' : park.light === 3 ? '#ffd8be' : '#f5fafc';
  const puffN = park.quality === 1 ? 6 : 12;
  for (let i = 0; i < puffN; i++) {
    const a = i * TAU / puffN + rand() * 0.25, rr = 11.2 + rand() * 4.2, cyOff = -3.6 + rand() * 2.8;
    const px0 = Math.cos(a) * rr, pz0 = Math.sin(a) * rr;
    for (let k = -1; k <= 1; k++) {
      crb.ell(px0 + k * 1.35, cyOff + Math.abs(k) * -0.24, pz0 + (k % 2) * 0.5, 2.2 - Math.abs(k) * 0.4, 1.0 - Math.abs(k) * 0.16, 1.8 - Math.abs(k) * 0.3, cloudCol);
    }
  }
  const crMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.66, depthWrite: false });
  const crm = crb.mesh(cloudRing, crMat, false, false);
  if (crm) { crm.userData.ownMaterial = true; markNoOcclude(crm); }

  // 浮岛古樱 / 银杏树 (局部 (0, 0, -3.2))
  const skyTreeGeo = buildTree(autumn ? 2 : 3, park.season, 3, false);
  const skyTree = new T.Mesh(skyTreeGeo, park.mat);
  skyTree.position.set(0, -0.05, -3.2); skyTree.scale.setScalar(1.26);
  skyTree.castShadow = true; skyTree.receiveShadow = true; markNoOcclude(skyTree); g.add(skyTree);

  // 天空瀑布：从浮岛西缘倾泻 20 米入云
  const fallMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { clock: park.time, deep: { value: rgb(night ? '#4688b5' : '#74d6e0') }, foam: { value: rgb(night ? '#d2ebff' : '#f7ffff') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float clock; uniform vec3 deep,foam;
      void main(){
        float f=sin(vUv.y*16.+clock*5.2)*.5+.5;
        float edge=smoothstep(0.,.22,vUv.x)*(1.-smoothstep(.78,1.,vUv.x));
        float diss=smoothstep(0.,.42,vUv.y)*(1.-smoothstep(.92,1.,vUv.y));
        gl_FragColor=vec4(mix(deep,foam,.35+.45*f),edge*diss*.74);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const skyFall = new T.Mesh(new T.PlaneGeometry(2.4, 20.0), fallMat);
  skyFall.position.set(-8.1, -9.8, 0); skyFall.rotation.y = Math.PI * 0.5;
  skyFall.userData.ownMaterial = true; markNoOcclude(skyFall); g.add(skyFall);

  // 两道凌空「穿云风环」（地面远望时淡化至 0.10 轻雾流光，飞行或近距 < 55m 时渐变至 0.78）
  const windRings = [];
  const ringLocations = chainRings;
  const outerGeo = new T.TorusGeometry(3.8, 0.11, 8, 36);
  const innerGeo = new T.TorusGeometry(3.3, 0.24, 6, 32);
  const torusMat = new T.MeshBasicMaterial({ color: 0xffe494, transparent: true, opacity: 0.10 });
  const windRibbonMat = new T.MeshBasicMaterial({ color: 0xa6fce8, transparent: true, opacity: 0.044, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  for (let i = 0; i < ringLocations.length; i++) {
    const rl = ringLocations[i];
    const rg = new T.Group(); rg.name = 'CloudWindRing-' + i;
    rg.position.set(rl.x - cx, rl.y - cy, rl.z - cz);
    rg.rotation.y = rl.yaw; g.add(rg);
    const outer = new T.Mesh(outerGeo, torusMat);
    outer.userData.ownMaterial = i === 0; outer.userData.shared = i > 0; markNoOcclude(outer); rg.add(outer);
    const inner = new T.Mesh(innerGeo, windRibbonMat);
    inner.userData.ownMaterial = i === 0; inner.userData.shared = i > 0; markNoOcclude(inner); rg.add(inner);
    windRings.push({ rg, outer, inner, wx: rl.x, wy: rl.y, wz: rl.z, coolUntil: -10 });
  }
  mgr._addLoop((t, dt) => {
    if (!park.soft) cloudRing.rotation.y += dt * 0.028;
    const airborne = !!(park.flight?.active || park.skyPlace);
    const minRingDist = Math.min(
      Math.hypot(park.x - ringLocations[0].x, park.y - ringLocations[0].y, park.z - ringLocations[0].z),
      Math.hypot(park.x - ringLocations[1].x, park.y - ringLocations[1].y, park.z - ringLocations[1].z)
    );
    const targetOp = airborne ? 0.78 : mix(0.78, 0.10, smooth(25, 55, minRingDist));
    const lerpK = park.soft ? 1 : Math.min(1, Math.max(0.08, dt * 4.5));
    torusMat.opacity = mix(torusMat.opacity, targetOp, lerpK);
    windRibbonMat.opacity = torusMat.opacity * 0.44;
    for (let i = 0; i < windRings.length; i++) {
      const wr = windRings[i];
      if (!park.soft) {
        wr.inner.rotation.z += dt * (i % 2 ? 1.15 : -1.15);
        wr.outer.rotation.z -= dt * 0.35;
      }
      if (park.flight?.active && park.elapsed > wr.coolUntil) {
        if (Math.hypot(park.x - wr.wx, park.y - wr.wy, park.z - wr.wz) < 4.5) {
          wr.coolUntil = park.elapsed + 4.5;
          park.flight.nudge?.(4.5);
          park.delight?.burst(wr.wx, wr.wy, wr.wz, '#ffe89c', 26, { spread: 2.2, up: 1.5, gravity: 0.1, life: 1.8, size: 50, additive: true });
          park.events.sfx?.('updraft', 1);
          park.events.notice?.('穿过穿云风环 · 乘清风掠过云海群岛');
        }
      }
    }
  });

  // 注册云海浮岛链的交互命中区（seat-place 与 cloudchain-tree）
  mgr._addHit({ type: 'seat-place', place: 'cloudchain', sky: 'cloudchain', title: '在云海浮岛链俯瞰十大区域' }, cx, cy + 0.72, cz + 5.5, 1.55);
  mgr._addHit({ type: 'cloudchain-tree', sky: 'cloudchain', title: '轻晃云海浮岛古樱 · 洒下星光花雨' }, cx, cy + 1.5, cz - 3.2, 2.1);
}

// =========================================================================
// 10. 开放世界 4 根区域上升风柱 (OPEN_WORLD_UPDRAFTS)
// =========================================================================
function buildOpenWorldUpdrafts(mgr, parent) {
  const park = mgr.park, halo = mgr.halo;
  for (const def of OPEN_WORLD_UPDRAFTS) {
    const rawY = mgr.groundY(def.x, def.z);
    const y = def.id === 'up_wetland' ? Math.max(rawY, WETLAND_Y + 0.06) : rawY;
    const g = new T.Group(); g.name = 'OpenUpdraft_' + def.id; g.position.set(def.x, y, def.z); parent.add(g);
    const b = new Batch(1310 + Math.round(Math.abs(def.x * 5 + def.z * 3)));
    if (def.id === 'up_wetland') {
      b.tube(0, -0.45, 0, 1.95, 0.96, 1.75, '#596b64', 10);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      b.ell(Math.cos(a) * 1.75, 0.06, Math.sin(a) * 1.75, 0.34, 0.12, 0.28, '#7a8e86', [0, a, 0]);
    }
    markNoOcclude(b.mesh(g, park.mat, false, true));
    const windMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: { clock: park.time, uOpacity: { value: 0.055 } },
      vertexShader: `varying vec2 vUv; varying float vDepth,vFacing;
        void main(){
          vUv=uv;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vDepth=-mv.z;
          vFacing=dot(normalize(normalMatrix*normal),normalize(-mv.xyz));
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec2 vUv; varying float vDepth,vFacing; uniform float clock,uOpacity;
        void main(){
          float sp=sin(vUv.x*18.849-vUv.y*12.+clock*4.4)*.5+.5;
          float rib=smoothstep(.68,.97,sp);
          float fade=smoothstep(0.,.18,vUv.y)*(1.-smoothstep(.62,1.,vUv.y));
          fade*=smoothstep(1.9,5.,vDepth)*smoothstep(.01,.36,abs(vFacing));
          gl_FragColor=vec4(mix(vec3(.62,.94,.86),vec3(.92,.98,.84),vUv.y),rib*fade*uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const cylGeo = new T.CylinderGeometry(1.1, 1.5, 1.0, 16, 1, true);
    cylGeo.translate(0, 0.5, 0);
    const cyl = new T.Mesh(cylGeo, windMat);
    cyl.scale.y = 2.2; cyl.userData.ownMaterial = true; markNoOcclude(cyl); g.add(cyl);
    const spr = glowSprite(halo, 0x9cf7e0, 0.10, 2.2, 0, 0.75, 0, g);
    mgr._addLoop((t, dt) => {
      if (park.indoor) { cyl.visible = false; spr.visible = false; return; }
      cyl.visible = true; spr.visible = true;
      const airborne = !!park.flight?.active;
      const dx = park.x - def.x, dz = park.z - def.z, d2 = dx * dx + dz * dz;
      const near = d2 >= 38.44 ? 0 : (d2 <= 10.24 ? 1 : 1 - smooth(3.2, 6.2, Math.sqrt(d2)));
      const targetH = airborne ? 14.5 : mix(2.2, 6.0, near);
      const targetOp = airborne ? 0.17 : mix(0.055, 0.15, near);
      const kLerp = park.soft ? 1 : Math.min(1, Math.max(0.08, dt * 4.5));
      cyl.scale.y = mix(cyl.scale.y, targetH, kLerp);
      windMat.uniforms.uOpacity.value = mix(windMat.uniforms.uOpacity.value, targetOp, kLerp);
      const glowFade=smooth(1.5,4.5,Math.hypot(park.camera.position.x-def.x,park.camera.position.z-def.z));
      spr.material.opacity = mix(spr.material.opacity, glowFade*(airborne ? 0.24 : mix(0.09, 0.24, near)), kLerp);
    }, def.x, def.z, 55);
    mgr._addHit({ type: 'updraft', def, title: '借「' + def.name + '」扶摇上云端' }, def.x, y + 1.3, def.z, 1.55);
  }
}

// =========================================================================
// RegionWorldManager 主管理器（严格满足契约 3.2 全部接口与 0 泄漏规范）
// =========================================================================
// drawRange 属于几何体。即使另一个引用来自不参与裁剪的子组，也只能对整棵树做可见性判断。
export function landmarkDrawBounds(root,material){
  const owners=new Map(),bounds=[];
  root.traverse(node=>{
    const geo=node.geometry;
    if(geo)owners.set(geo,(owners.get(geo)||0)+1);
  });
  // 仅收录八个区域直属的大块固定地景。浮动的船、钟、风筝和动物仍由原逻辑更新。
  for(const group of root.children){
    if(!group.isGroup||!group.name.startsWith('Region')||group.name==='RegionCoastTown')continue;
    for(const mesh of group.children){
      if(mesh.isMesh&&mesh.material===material&&mesh.geometry.attributes.position?.count>=1536)
        bounds.push(staticDrawBounds(mesh,undefined,owners.get(mesh.geometry)===1));
    }
  }
  return bounds;
}

export class RegionWorldManager {
  constructor(park) {
    this.park = park;
    this.root = new T.Group();
    this.root.name = 'OpenWorldRegions';
    (park.outdoors || park.scene)?.add(this.root);
    this.halo = haloMap();
    this.halo.userData.shared = true;

    this._hits = [];
    this._blocks = [];
    this._lamps = [];
    this._loops = [];
    this._built = false;
    this._activeSoak = false;
    this._lighthouseActive = false;
    this._litSteleSet = new Set();
    this._eggTriggered = false;
    this._coastBellState = null;
    this._wetlandState = null;
    this._ruinsState = null;
    this._kiteState = null;
    this._cavernState = null;
  }

  groundY(x, z) {
    return openWorldFloorY(x, z, this.park.total);
  }

  terrainY(x, z) {
    return macroTerrainY(x, z, this.park.total);
  }

  _addHit(action, x, y, z, r) {
    const point = (x && x.isVector3) ? x : new T.Vector3(x, y, z);
    const radius = (x && x.isVector3) ? y : r;
    this._hits.push({ action, point, r: radius });
  }

  _addBlock(x, z, r, depth) {
    this._blocks.push({ x, z, r, depth });
  }

  _addLamp(x, y, z, intensity = 1.4, color = '#ffc86e', flicker = 0, always = false) {
    const item = { x, y, z, intensity, color: new T.Color(color), flicker, always, seed: Math.abs(x * 11.3 + z * 7.9) };
    this._lamps.push(item);
    return item;
  }

  _addLoop(fn, cx = 0, cz = 0, maxDist = Infinity) {
    this._loops.push({ fn, cx, cz, maxDistSq: Number.isFinite(maxDist) ? maxDist * maxDist : Infinity });
  }

  buildAll() {
    this.resetWorld();
    const host = this.park.outdoors || this.park.scene;
    if (host && this.root.parent !== host) host.add(this.root);
    buildHotSpring(this, this.root);
    buildCoastTown(this, this.root);
    buildWetland(this, this.root);
    buildAncientRuins(this, this.root);
    buildSakuraBridge(this, this.root);
    buildBambooSpring(this, this.root);
    buildAutumnRidge(this, this.root);
    buildDeepCavern(this, this.root);
    buildCloudChain(this, this.root);
    this.landmarkBounds=landmarkDrawBounds(this.root,this.park.mat);
    this.scenery = new SeasonalScene(this);
    buildOpenWorldUpdrafts(this, this.root);
    addRegionalWildlife(
      this.park,
      this.root,
      (x, z, total) => macroTerrainY(x, z, total),
      (fn, cx, cz, maxDist) => this._addLoop(fn, cx, cz, maxDist),
      (action, pos, r) => this._addHit(action, pos, r),
      { wetlandY: WETLAND_Y, oceanY: OCEAN_Y, coastShoreX }
    );
    this._built = true;
    return {
      hits: this._hits,
      blocks: this._blocks,
      loops: this._loops,
      lamps: this._lamps
    };
  }

  update(t, dt) {
    if (!this._built) return;
    const p = this.park;
    this.leafJourney?.tick(dt);
    this.scenery?.update();
    if (this._activeSoak) {
      if (p.mode !== 'sit' || p.indoor || p.flight?.active || Math.hypot(p.x - 57.2, p.z + 157.9) > 5.0) {
        this._activeSoak = false;
      }
    }
    const px = p.x, pz = p.z;
    const camPos = p.camera?.position;
    const cxCam = camPos ? camPos.x : px, czCam = camPos ? camPos.z : pz;
    const loops = this._loops;
    for (let i = 0; i < loops.length; i++) {
      const it = loops[i];
      if (it.maxDistSq < Infinity) {
        const dx1 = px - it.cx, dz1 = pz - it.cz;
        if (dx1 * dx1 + dz1 * dz1 > it.maxDistSq) {
          const dx2 = cxCam - it.cx, dz2 = czCam - it.cz;
          if (dx2 * dx2 + dz2 * dz2 > it.maxDistSq) continue;
        }
      }
      it.fn(t, dt);
    }
  }

  stopLeaf(){
    if(!this.leafJourney)return;
    this.leafJourney.dispose();this.leafJourney=null;
  }
  onRestClock(info){
    this.leafBlocked=!!info.expired||!!(info.rest&&Number.isFinite(info.remainingMs)&&info.remainingMs<=10000);
    if(this.leafBlocked)this.stopLeaf();
  }
  releaseLeaf(){
    const p=this.park;
    if(this.leafBlocked||p.leisure?.activeMode||p.replayLocked||!this._built){
      p.events?.notice?.('此时不便放舟，下次再来。');return false;
    }
    this.stopLeaf();
    p.companion?.manualWalk?.();
    p.visit('sakurabridge');
    this.leafJourney=new LeafJourney(this,p.season===4);
    return true;
  }
  extraHits() {
    return this._hits;
  }

  extraBlocks() {
    return this._blocks;
  }

  extraLamps() {
    return this._lamps;
  }

  getLandmarkById(id) {
    return REGION_LANDMARK_DEFS.find(d => d.id === id) || null;
  }

  getState() {
    return {
      built: this._built,
      landmarkCount: REGION_LANDMARK_DEFS.length,
      litSteles: this._litSteleSet.size,
      totalSteles: 3,
      activeSoak: this._activeSoak,
      lighthouseActive: this._lighthouseActive,
      eggTriggered: this._eggTriggered
    };
  }

  _seatAtLandmark(id) {
    const p = this.park;
    if (typeof p.seatAtPlace === 'function') {
      p.seatAtPlace(id);
      if (p.mode === 'sit') return true;
    }
    const def = this.getLandmarkById(id);
    if (!def?.seat) return false;
    p.setAt?.(-def.seat.z, def.seat.x, def.seat.yaw, def.seat.pitch, def.sky ? def.id : false);
    p.mode = 'sit';
    p.events?.mode?.('sit');
    return true;
  }

  interact(action) {
    if (!action || !action.type) return false;
    const p = this.park;
    switch (action.type) {
      case 'leaf-skiff': return this.releaseLeaf();
      case 'hotspring-soak': {
        this._seatAtLandmark('hotspring');
        this._activeSoak = true;
        const py = this.groundY(57.8, -159.2);
        p.delight?.burst(57.8, py + 0.55, -159.2, '#e8fbff', 28, { radius: 2.2, height: 0.6, spread: 1.1, up: 1.5, gravity: -0.25, life: 2.8, size: 52, additive: true });
        p.delight?.burst(56.0, py + 0.65, -156.8, '#ffe29c', 14, { radius: 1.4, height: 0.5, spread: 0.8, up: 1.2, gravity: -0.15, life: 2.4, size: 42, additive: true });
        p.events?.sfx?.('hotspring', 0);
        p.events?.notice?.('入池泡温泉赏雪 · 暖雾轻拂眉梢，松雪落入碧泉 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'hotspring-deck-rest': {
        p.setAt?.(156.0, 54.4, 0.55, -0.02, false);
        p.mode = 'sit';
        p.events?.mode?.('sit');
        this._activeSoak = false;
        const py = this.groundY(54.4, -156.0);
        p.delight?.burst(54.4, py + 0.65, -156.0, '#ffe8b8', 16, { radius: 1.2, height: 0.5, spread: 0.8, up: 0.9, gravity: -0.12, life: 2.2, size: 40, additive: true });
        p.events?.sfx?.('note', 1);
        p.events?.notice?.('小憩观雪木台 · 望暖泉白雾与雪峰林海 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'coast-sunset': {
        this._seatAtLandmark('coast');
        p.delight?.burst(138.0, 1.35, 47.5, '#ffd48a', 24, { radius: 2.0, height: 0.8, spread: 1.3, up: 0.9, gravity: 0.15, life: 2.6, size: 46, additive: true });
        p.events?.sfx?.('note', 2);
        p.events?.notice?.('坐在海滨栈桥看日落 · 潮声轻拍金沙，红白灯塔暖光流转 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'coast-bell': {
        const st = this._coastBellState;
        if (st) st.rungAt = p.time.value;
        const bx = st?.x ?? 136.94, by = st?.y ?? 2.1, bz = st?.z ?? 44.6;
        p.delight?.burst(bx, by, bz, '#ffe594', 26, { radius: 0.9, height: 0.6, spread: 2.4, up: 1.2, gravity: 0.2, life: 2.4, size: 46, additive: true });
        triggerCoastGullLift(p, bx, bz);
        p.events?.sfx?.('shipbell', 0);
        p.events?.notice?.('轻敲黄铜船铃 · 清越铃音随海风散开，盘旋的海鸥振翅掠过灯塔');
        p.markDirty?.();
        return true;
      }
      case 'wetland-stargaze': {
        this._seatAtLandmark('wetland');
        if (this._wetlandState) this._wetlandState.boostUntil = p.time.value + 10.0;
        p.delight?.burst(-48.0, 1.2, 71.0, '#d8ff82', 36, { radius: 3.4, height: 1.4, spread: 1.5, up: 1.4, gravity: -0.22, life: 3.2, size: 52, additive: true });
        p.events?.sfx?.('chime', 1);
        p.events?.notice?.('静坐湿地观星方台 · 满塘流萤翩然升起，荷香与星影共浮水面 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'ruins-stele': {
        const idx = clamp(Number(action.steleIndex) || 0, 0, 2);
        const already = this._litSteleSet.has(idx);
        this._litSteleSet.add(idx);
        const sv = this._ruinsState?.steleVisuals?.[idx];
        if (sv) {
          p.delight?.burst(sv.wx, sv.wy + 0.3, sv.wz, '#8afce8', 24, { radius: 0.8, height: 1.0, spread: 1.2, up: 1.6, gravity: -0.18, life: 2.4, size: 44, additive: true });
        }
        const quote = STELE_INSCRIPTIONS[idx] || STELE_INSCRIPTIONS[0];
        if (this._litSteleSet.size >= 3 && !this._eggTriggered) {
          this._eggTriggered = true;
          const rs = this._ruinsState;
          if (rs) {
            p.delight?.burst(rs.cx - 0.2, rs.baseY + 2.4, rs.cz + 1.2, '#ffe896', 54, { radius: 3.2, height: 3.5, spread: 2.4, up: 3.2, gravity: -0.35, life: 3.8, size: 62, additive: true });
            p.delight?.burst(rs.cx - 0.2, rs.baseY + 1.6, rs.cz + 1.2, '#7efce8', 32, { radius: 2.8, height: 2.0, spread: 2.0, up: 2.4, gravity: -0.25, life: 3.4, size: 54, additive: true });
          }
          p.events?.sfx?.('stele', idx);
          p.events?.sfx?.('worldtree', 0);
          p.events?.notice?.(quote + ' ✦ 三碑齐明，千年遗迹光华苏醒！');
        } else {
          p.events?.sfx?.('stele', idx);
          p.events?.notice?.(quote + (already ? '（铭文已点亮 ' : '（点亮古碑 ') + this._litSteleSet.size + '/3）');
        }
        p.markDirty?.();
        return true;
      }
      case 'sakura-boat': {
        this._seatAtLandmark('sakurabridge');
        p.delight?.burst(-76.5, 0.8, -46.2, '#ffb8d0', 30, { radius: 2.2, height: 1.4, spread: 1.2, up: 0.8, gravity: 0.55, life: 3.0, size: 52, swirl: 1.1 });
        p.pushRipple?.(-74.5, -46.6, 0.72);
        p.events?.sfx?.('chime', 0);
        p.events?.notice?.('轻拂泛舟风铃 · 樱瓣飘落轻舟与碧波，锦鲤自拱桥下悠然游过 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'bamboo-spring': {
        this._seatAtLandmark('bamboospring');
        const py = this.groundY(78.0, -76.0);
        p.delight?.burst(81.5, py + 0.8, -76.4, '#b8f8e8', 24, { radius: 1.8, height: 0.9, spread: 1.0, up: 1.0, gravity: 0.2, life: 2.6, size: 42, additive: true });
        p.events?.sfx?.('guqin', 1);
        p.events?.notice?.('于竹林古亭听泉展卷 · 翠影摇风，山泉叮咚落入青石潭 · 按 W 起身');
        p.markDirty?.();
        return true;
      }
      case 'autumn-kite': {
        if (this._kiteState) this._kiteState.liftUntil = p.time.value + 9.0;
        const py = this.groundY(96.5, -26.5);
        p.delight?.burst(96.5, py + 2.2, -26.5, '#ffe07d', 28, { radius: 2.2, height: 1.6, spread: 1.6, up: 2.2, gravity: 0.12, life: 2.8, size: 48, swirl: 1.2 });
        p.events?.sfx?.('kite', 0);
        p.events?.notice?.('轻扯风筝丝线 · 高原清风托起三只彩鸢高飞，满坡金麦起伏如浪');
        p.markDirty?.();
        return true;
      }
      case 'cavern-crystal': {
        if (this._cavernState) this._cavernState.waveTime.value = p.time.value;
        const py = this.groundY(-74.0, -92.0);
        p.delight?.burst(-75.2, py + 2.0, -92.6, '#74fcf2', 36, { radius: 2.4, height: 2.2, spread: 2.2, up: 1.5, gravity: 0.14, life: 2.8, size: 54, additive: true });
        p.delight?.burst(-75.2, py + 1.8, -92.6, '#c89cff', 22, { radius: 2.6, height: 1.8, spread: 1.9, up: 1.2, gravity: 0.10, life: 2.6, size: 48, additive: true });
        p.events?.sfx?.('crystal', 2);
        p.events?.notice?.('轻触晶湖共鸣钟乳 · 幽蓝极光水波荡遍深邃溶洞大厅');
        p.markDirty?.();
        return true;
      }
      case 'cloudchain-tree': {
        const col = p.season === 4 ? '#eef8ff' : p.season === 3 ? '#ffd452' : '#ffb8d2';
        p.delight?.burst(cloudChain.x, cloudChain.y+4.7, cloudChain.z-3.2, col, 40, { radius: 2.2, height: 1.8, spread: 1.4, up: 0.7, gravity: 0.72, life: 3.8, size: 64, swirl: 1.3 });
        p.delight?.burst(cloudChain.x, cloudChain.y+4.1, cloudChain.z-3.2, '#fff2a8', 20, { radius: 1.8, height: 1.8, spread: 1.0, up: 1.2, gravity: 0.14, life: 2.6, size: 50, additive: true });
        p.events?.sfx?.('note', 4);
        p.events?.notice?.('轻晃云海浮岛古树 · 花叶与星辉飘落十大区域云海');
        p.markDirty?.();
        return true;
      }
      case 'vista-sign': {
        const msg = VISTA_QUOTES[action.vistaId] || '登高远眺 · 森时开放世界十大区域尽在眼前';
        const vp = VISTA_POINTS.find(v => v.id === action.vistaId);
        if (vp && Array.isArray(vp.lookAt)) {
          const dx = vp.lookAt[0] - p.x;
          const dz = vp.lookAt[2] - p.z;
          const dy = vp.lookAt[1] - p.y;
          const horiz = Math.max(0.01, Math.hypot(dx, dz));
          p.flight?.resetOrbit?.();
          const yaw=Math.atan2(dx,-dz),pitch=clamp(Math.atan2(dy,horiz),-.65,.42);
          if(p.lookAtVista)p.lookAtVista(yaw,pitch);
          else {p.yaw=yaw;p.pitch=pitch;p.markDirty?.();}
        }
        p.events?.sfx?.('chime', 0);
        p.events?.notice?.(msg);
        return true;
      }
      default:
        return false;
    }
  }

  resetWorld() {
    this.stopLeaf();
    this.scenery=null;
    clearGroup(this.root);
    this.coastBounds=null;
    this.landmarkBounds=null;
    this._hits = [];
    this._blocks = [];
    this._lamps = [];
    this._loops = [];
    this._built = false;
    this._activeSoak = false;
    this._lighthouseActive = false;
    this._coastBellState = null;
    this._wetlandState = null;
    this._ruinsState = null;
    this._kiteState = null;
    this._cavernState = null;
    pruneWildlifeRegistry(this.park);
  }

  dispose() {
    this.resetWorld();
    this._litSteleSet.clear();
    this._eggTriggered = false;
    this.root.removeFromParent();
    this.halo?.dispose();
    this.halo = null;
  }
}
