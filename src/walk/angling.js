// SPDX-License-Identifier: MPL-2.0
// v1.33 (L03): Shoreline Fish-Watching & Casual Angling Pier, Schooling Koi, Exact-Water Bobber & Catenary Line.
// Pure ES module (ZERO DOM, ZERO runtime styles, ZERO external assets).
// Shares EXACT SAME sampleWaterSurface(park, x, z, t) from ./leisurenav.js (L01) as watercraft.js (L02)!

import * as T from './three.module.min.js';
import { clamp, mix, lakeY } from './atlas.js';
import { Batch } from './geometry.js';
import {
  WATER_COVE,
  LEISURE_ANCHORS,
  KOI_SCHOOL_BOUNDS,
  WINTER_ANGLING_REASON,
  seasonKeyFromIndex,
  sampleWaterSurface,
  getWaterAvailability,
  findNearestSafeGround,
  isSafeDryGround,
  getLeisurePetWaitSpot
} from './leisurenav.js';

export const ANGLING_ACTION_TYPES = Object.freeze({
  PIER: 'leisure-fish-pier'
});

const LINE_SEGMENTS = 20;
const RIPPLE_POOL_SIZE = 4;
const CULL_DIST_SQ = 62 * 62;

const KOI_VARIETIES = Object.freeze([
  Object.freeze({
    id: 'kohaku',
    name: '红白锦鲤',
    entryKey: 'fish.koi-kohaku',
    body: '#f6f2ea',
    dorsal: '#d94832',
    accent: '#e65a3e',
    fin: '#f5e8d8'
  }),
  Object.freeze({
    id: 'yamabuki',
    name: '山吹黄金锦鲤',
    entryKey: 'fish.koi-yamabuki',
    body: '#ecc048',
    dorsal: '#d99e26',
    accent: '#f5d46e',
    fin: '#f2d98d'
  }),
  Object.freeze({
    id: 'sanke',
    name: '大正三色锦鲤',
    entryKey: 'fish.koi-sanke',
    body: '#f5f1e8',
    dorsal: '#d44530',
    accent: '#2c2c30',
    fin: '#efe5d6'
  }),
  Object.freeze({
    id: 'shusui',
    name: '秋水青背锦鲤',
    entryKey: 'fish.koi-shusui',
    body: '#e8e2d8',
    dorsal: '#4f6e86',
    accent: '#d85f42',
    fin: '#d4dde2'
  })
]);

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function deltaAngle(a, b) {
  return wrapAngle(b - a);
}

// ---------------------------------------------------------------------------
// Handcrafted Low-Draw-Call Geometry Builders (Merged via Batch!)
// ---------------------------------------------------------------------------
function buildAnglingPierGeometry() {
  const b = new Batch(13310);
  const anc = LEISURE_ANCHORS['angling-pier'];
  const pierY = anc.pierY; // -0.42
  const cz = anc.z;        // -45.8
  const minX = -67.85, maxX = -65.65;
  const deckW = maxX - minX;
  const deckCx = (minX + maxX) * 0.5;

  const cedar = '#99704c';
  const cedarDark = '#785438';
  const postWood = '#5d3e28';
  const bamboo = '#a89659';
  const creelCol = '#b89462';
  const ropeCol = '#cbb286';
  const roofCol = '#474340';
  const paperCol = '#f4e4c4';

  // Longitudinal cedar stringers beneath viewing platform
  b.box(deckCx, pierY - 0.10, cz - 0.78, deckW - 0.10, 0.11, 0.11, cedarDark);
  b.box(deckCx, pierY - 0.10, cz + 0.78, deckW - 0.10, 0.11, 0.11, cedarDark);
  b.box(deckCx, pierY - 0.10, cz, deckW - 0.10, 0.09, 0.09, cedarDark);

  // Hand-laid transverse planks
  const plankCount = 10;
  for (let i = 0; i < plankCount; i++) {
    const px = mix(minX + 0.11, maxX - 0.11, i / (plankCount - 1));
    const col = i % 3 === 0 ? cedarDark : cedar;
    const jitter = ((i * 5) % 3 - 1) * 0.004;
    b.box(px, pierY + jitter, cz, 0.20, 0.08, 2.04, col);
  }

  // Gentle 3-step wooden shore transition from (-65.65, -0.42) up to dry shore shelf (-65.45, +0.22)
  b.box(-65.76, -0.25, cz, 0.34, 0.10, 1.78, cedar);
  b.box(-65.56, -0.05, cz, 0.34, 0.10, 1.78, cedarDark);
  b.box(-65.38, 0.14, cz, 0.34, 0.09, 1.78, cedar);

  // Driven wooden pilings into lakebed (-2.08)
  const pilingXs = [-67.74, -66.75, -65.80];
  for (let i = 0; i < pilingXs.length; i++) {
    const px = pilingXs[i];
    for (const sz of [-0.90, 0.90]) {
      const topY = i === 0 ? pierY + 0.42 : pierY + 0.20;
      const botY = WATER_COVE.bedY - 0.18;
      b.tube(px, (topY + botY) * 0.5, cz + sz, 0.08, topY - botY, 0.072, postWood, 7);
    }
  }

  // Side timber curbs
  b.box(deckCx, pierY + 0.06, cz - 0.96, deckW - 0.08, 0.055, 0.065, cedarDark);
  b.box(deckCx, pierY + 0.06, cz + 0.96, deckW - 0.08, 0.055, 0.065, cedarDark);

  // Low lakeside wooden viewing stool (south-center of pier)
  const sx = -66.85, sz = cz + 0.52;
  b.box(sx, pierY + 0.34, sz, 0.42, 0.05, 0.30, cedar);
  b.box(sx - 0.15, pierY + 0.18, sz - 0.10, 0.05, 0.30, 0.05, cedarDark);
  b.box(sx + 0.15, pierY + 0.18, sz - 0.10, 0.05, 0.30, 0.05, cedarDark);
  b.box(sx - 0.15, pierY + 0.18, sz + 0.10, 0.05, 0.30, 0.05, cedarDark);
  b.box(sx + 0.15, pierY + 0.18, sz + 0.10, 0.05, 0.30, 0.05, cedarDark);

  // Woven bamboo fish creel & resting bamboo rod fork beside stool
  b.tube(-67.32, pierY + 0.17, cz + 0.62, 0.15, 0.26, 0.11, creelCol, 8);
  b.tube(-67.32, pierY + 0.31, cz + 0.62, 0.12, 0.04, 0.12, ropeCol, 8);
  b.beam([-67.48, pierY + 0.04, cz - 0.48], [-67.56, pierY + 0.56, cz - 0.48], 0.035, 0.035, bamboo);
  b.beam([-67.56, pierY + 0.52, cz - 0.48], [-67.62, pierY + 0.62, cz - 0.55], 0.025, 0.025, bamboo);
  b.beam([-67.56, pierY + 0.52, cz - 0.48], [-67.62, pierY + 0.62, cz - 0.41], 0.025, 0.025, bamboo);

  // Quiet lakeside timber lantern post on north-west pier corner (-67.68, z = -46.7)
  const lx = -67.68, lz = cz - 0.90;
  const postTop = pierY + 1.82;
  b.tube(lx, pierY + 0.91, lz, 0.062, 1.82, 0.052, postWood, 7);
  b.box(lx + 0.18, postTop - 0.06, lz, 0.40, 0.06, 0.06, postWood);
  b.beam([lx + 0.04, postTop - 0.30, lz], [lx + 0.24, postTop - 0.07, lz], 0.045, 0.045, postWood);
  const hx = lx + 0.32, hy = postTop - 0.26;
  b.tube(hx, hy + 0.09, lz, 0.16, 0.055, 0.038, roofCol, 6);
  b.box(hx, hy - 0.02, lz, 0.14, 0.17, 0.14, paperCol);
  b.box(hx, hy - 0.11, lz, 0.17, 0.032, 0.17, postWood);

  return b.geometry();
}

// 贴近水面的睡莲沿鱼群外圈分布，空出浮漂和航道。花瓣、叶片和落英合成一次绘制。
function buildCoveLilies() {
  const bed = new Batch(33107);
  const clusters = [[-73.24,-45.06],[-72.72,-47.31],[-70.02,-43.73],[-68.99,-46.75],
    [-78.45,-61.1],[-80.1,-57.55],[-76.8,-54.23],[-71.43,-62.8],[-69.22,-60.16]];
  const polar=(x,z,a,r,h)=>[x+r*Math.cos(a),h,z+r*Math.sin(a)];
  for(const [cx,cz] of clusters){
    const seed=bed.rand()*6.28;
    for(let n=0;n<6;n++){
      const a=seed+n*2.4,d=n===0?0:.235+n*.057,r=n===0?.24:.08+.102*bed.rand();
      const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
      const y=.017+.006*bed.rand(),center=[x,y,z];
      const ink=['#588461','#80a264','#65906f','#99b978'][n%4];
      for(let i=0;i<13;i++){
        const edge=j=>polar(x,z,a+j*.45,r*(1+.05*Math.sin(j*2.2)),y+.007+.008*Math.cos(j*1.39));
        bed.tri(center,edge(i+1),edge(i),i%4===2?'#78a070':ink);
      }
    }
    for(let i=0;i<15;i++){
      const a=seed+i*2.4,r=i<8?.155:.105,y=i<8?.106:.158;
      const left=polar(cx,cz,a-.5,r*.61,y*.78), right=polar(cx,cz,a+.5,r*.61,y*.78);
      const tip=polar(cx,cz,a,r,y),root=[cx,.036,cz];
      bed.tri(root,right,left,i<8?'#f4a5a8':'#ffddc9');
      bed.tri(left,right,tip,i<8?'#ffccd1':'#fff1df');
    }
    bed.tube(cx,.11,cz,.038,.055,.033,'#f9b752',8);
    for(let k=0;k<12;k++){
      const a=bed.rand()*6.28,r=.34+bed.rand()*.63;
      const x=cx+r*Math.cos(a),z=cz+r*Math.sin(a);
      bed.quad([x-.022,.014,z],[x-.006,.018,z+.012],[x+.024,.017,z+.006],[x+.009,.014,z-.011],k%2?'#f5bdba':'#ffe4d1');
    }
  }
  return bed.geometry();
}

function buildKoiGeometry(variety) {
  // Local +Z is tail, local -Z is head (aligned so rotation.y = -heading matches forward (sin(h), -cos(h)))
  const b = new Batch(13320 + variety.id.length);
  const { body, dorsal, accent, fin } = variety;

  // Streamlined plump koi torso (head -> mid -> caudal peduncle)
  b.ell(0, 0.0, -0.14, 0.062, 0.054, 0.11, body, null, 0, true);
  b.ell(0, 0.005, -0.02, 0.072, 0.062, 0.15, body, null, 0, true);
  b.ell(0, 0.0, 0.13, 0.046, 0.045, 0.12, body, null, 0, true);

  // Distinct koi dorsal color patches (clearly readable from pier above water!)
  b.ell(0, 0.045, -0.11, 0.044, 0.022, 0.072, dorsal, null, 0, false);
  b.ell(0.012, 0.048, 0.02, 0.052, 0.024, 0.095, dorsal, null, 0, false);
  b.ell(-0.014, 0.038, 0.12, 0.032, 0.020, 0.058, accent, null, 0, false);

  // Pectoral fins (graceful flared fan on both sides)
  for (const side of [-1, 1]) {
    b.ell(side * 0.090, -0.013, -0.045, 0.036, 0.009, 0.078, fin, [0, side * 0.75, 0], 0, true);
    b.ell(side * 0.046, 0.016, -0.187, 0.014, 0.014, 0.014, '#342532', null, 0, true);
    b.ell(side * 0.049, 0.026, -0.19, 0.006, 0.006, 0.006, '#f9f9df');
    b.ell(side * 0.021, 0.041, -0.153, 0.032, 0.018, 0.052, dorsal);
    b.ell(side * 0.024, 0.001, 0.282, 0.018, 0.043, 0.098, fin, [side * 0.35, side * 0.37, 0]);
  }

  // Dorsal crest fin & forked sweeping tail fin
  b.ell(0, 0.061, 0.035, 0.009, 0.034, 0.103, fin);
  const geo = b.geometry();
  // 同一种花色复用网格，游动时从腰部向尾鳍传递波峰，头部保持平稳。
  const pos = geo.attributes.position;
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [0, Math.PI / 2].map(offset => {
    const deltas = new Float32Array(pos.count * 3);
    for (let j = 0; j < pos.count; j++) {
      const z = pos.getZ(j);
      const k = clamp((z + 0.09) / 0.46, 0, 1);
      deltas[j * 3] = 0.102 * k * k * Math.sin(offset - k * 2.3);
    }
    return new T.BufferAttribute(deltas, 3);
  });
  return geo;
}

function buildBambooRodGeometry() {
  // Pivot at angler grip (0,0,0); rod extends forward along -Z with gentle natural arch (tip at (0, 0.72, -2.55))
  const b = new Batch(13330);
  const grip = '#7c5333';
  const silk = '#3b2f2a';
  const bambooA = '#b6a160';
  const bambooB = '#9f8b4d';

  // Cork/wrapped grip (-0.18 .. +0.26)
  b.beam([0, -0.05, 0.18], [0, 0.08, -0.24], 0.036, 0.036, grip);
  b.beam([0, 0.08, -0.24], [0, 0.11, -0.32], 0.032, 0.032, silk);

  // 5 tapered bamboo segments arching cleanly out over water to tip (0, 0.72, -2.55)
  const pts = [
    [0, 0.11, -0.32],
    [0, 0.30, -0.82],
    [0, 0.48, -1.34],
    [0, 0.62, -1.84],
    [0, 0.70, -2.24],
    [0, 0.72, -2.55]
  ];
  const radii = [0.016, 0.013, 0.010, 0.008, 0.006, 0.004];
  for (let i = 0; i < pts.length - 1; i++) {
    b.branch(pts[i], pts[i + 1], radii[i], radii[i + 1], i % 2 === 0 ? bambooA : bambooB, 6);
    // Bamboo node ring
    b.tube(pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], radii[i + 1] * 1.35, 0.02, radii[i + 1] * 1.35, silk, 6);
  }
  return b.geometry();
}

function buildBobberGeometry() {
  // Origin (0,0,0) sits EXACTLY at waterline!
  const b = new Batch(13331);
  const ivory = '#f3eee2';
  const redTop = '#d94836';
  const goldBand = '#d9b15f';
  const quill = '#3e3328';

  // Lower buoyancy belly below waterline & vermilion crown above waterline
  b.ell(0, -0.015, 0, 0.048, 0.052, 0.048, ivory, null, 0, true);
  b.ell(0, 0.028, 0, 0.044, 0.042, 0.044, redTop, null, 0, true);
  b.tube(0, 0.006, 0, 0.050, 0.014, 0.050, goldBand, 8);
  // Slender visible quill antenna tip (+0.05 .. +0.13)
  b.tube(0, 0.09, 0, 0.009, 0.09, 0.006, quill, 5);
  b.ell(0, 0.135, 0, 0.014, 0.014, 0.014, redTop);
  return b.geometry();
}

// ---------------------------------------------------------------------------
// AnglingController (L03)
// ---------------------------------------------------------------------------
export class AnglingController {
  constructor(park, options = {}) {
    this.park = park || {};
    this.onNotice = typeof options.onNotice === 'function' ? options.onNotice : null;
    this.onAudio = typeof options.onAudio === 'function' ? options.onAudio : null;
    this.onFieldGuide = typeof options.onFieldGuide === 'function' ? options.onFieldGuide : null;
    this.onSafeSpot = typeof options.onSafeSpot === 'function' ? options.onSafeSpot : null;
    this.onExit = typeof options.onExit === 'function' ? options.onExit : null;

    this.active = false;
    this.mode = options.mode === 'cast' ? 'cast' : 'watch'; // 'watch' (default!) | 'cast'
    this.state = 'idle'; // 'idle' | 'watching' | 'casting' | 'floating' | 'nibble' | 'reeling' | 'winter-watch'
    this.winterBlocked = false;
    this.closeView = false;
    this.dismountSafe = true;
    this.reducedMotion = !!options.reducedMotion;
    this.soundEnabled = options.soundEnabled !== false;
    this.disposed = false;

    const castTarget = LEISURE_ANCHORS['angling-pier'].castTarget;
    this.bobberX = castTarget.x;
    this.bobberY = lakeY;
    this.bobberZ = castTarget.z;
    this.waterY = lakeY;
    this.baseWaterY = lakeY;
    this.bobberWaterErr = 0;
    this.fishInBounds = true;

    this._castTimer = 0;
    this._floatElapsed = 0;
    this._nextNibbleDelay = 5.4;
    this._nibbleElapsed = 0;
    this._nibbleKoiIdx = -1;
    this._reelTimer = 0;
    this._watchElapsed = 0;
    this._castCount = 0;
    this._releaseCount = 0;
    this._lastVariety = KOI_VARIETIES[0].id;
    this._lastTime = 0;
    this._emittedGuide = new Set();

    // Camera state
    this._camOrbitYaw = 0;
    this._camOrbitPitch = 0;
    this._camPos = new T.Vector3();
    this._camTarget = new T.Vector3();
    this._camInit = false;
    this._savedActorVis = null;

    // Pre-allocated scratch buffers (0 B/frame hot path!)
    this._bobberWaterBuf = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1.0, shoreDist: 2.0, reason: '' };
    this._koiWaterBuf = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1.0, shoreDist: 2.0, reason: '' };
    this._safeOut = { x: -65.5, y: 0.23, z: -45.8, yaw: -Math.PI * 0.5, spotKey: 'angling-pier', recovered: false, fallbackUsed: false };
    this._rodTipLocal = new T.Vector3(0, 0.72, -2.55);
    this._rodTipWorld = new T.Vector3();
    this._castStart = new T.Vector3();
    this._castEnd = new T.Vector3(castTarget.x, lakeY, castTarget.z);

    this._ownedGeos = [];
    this._ownedMats = [];
    this.root = new T.Group();
    this.root.name = 'LeisureAnglingRoot';

    this._buildScene();
    this._buildMetadata();
    this._mountToPark();
  }

  _buildScene() {
    let worldMat = this.park?.material;
    if (!worldMat) {
      worldMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      this._ownedMats.push(worldMat);
    }
    this._worldMat = worldMat;

    // 1. Handcrafted angling & fish-watching pier (1 merged Batch mesh)
    const pierGeo = buildAnglingPierGeometry();
    this._ownedGeos.push(pierGeo);
    this.pierMesh = new T.Mesh(pierGeo, worldMat);
    this.pierMesh.name = 'LeisureAnglingPier';
    this.pierMesh.castShadow = false;
    this.pierMesh.receiveShadow = true;
    this.root.add(this.pierMesh);
    const lilies=buildCoveLilies();
    this._ownedGeos.push(lilies);
    this.liliesMesh=new T.Mesh(lilies,worldMat);
    this.liliesMesh.position.y=lakeY;
    this.root.add(this.liliesMesh);

    const anc = LEISURE_ANCHORS['angling-pier'];
    this._lanternMat = new T.MeshBasicMaterial({ color: '#ffd991', transparent: true, opacity: 0.85 });
    this._ownedMats.push(this._lanternMat);
    const glowGeo = new T.BoxGeometry(0.10, 0.13, 0.10);
    this._ownedGeos.push(glowGeo);
    this.pierLanternGlow = new T.Mesh(glowGeo, this._lanternMat);
    this.pierLanternGlow.position.set(-67.36, anc.pierY + 1.54, anc.z - 0.90);
    this.pierLanternGlow.castShadow = false;
    this.pierLanternGlow.visible = false;
    this.root.add(this.pierLanternGlow);

    // 2. Schooling Koi (7 graceful koi sharing 4 variety geometries, strictly bounded inside KOI_SCHOOL_BOUNDS!)
    const varietyGeos = KOI_VARIETIES.map(v => {
      const g = buildKoiGeometry(v);
      this._ownedGeos.push(g);
      return g;
    });
    this.koiGroup = new T.Group();
    this.koiGroup.name = 'LeisureKoiSchool';
    this.root.add(this.koiGroup);

    const kb = KOI_SCHOOL_BOUNDS;
    const schoolSpec = [
      { vIdx: 0, phase: 0.0, orbitRx: 1.35, orbitRz: 1.25, speed: 0.42, depthOff: 0.19, scale: 1.05, dir: 1 },
      { vIdx: 1, phase: 1.1, orbitRx: 1.55, orbitRz: 1.40, speed: 0.36, depthOff: 0.24, scale: 0.98, dir: -1 },
      { vIdx: 2, phase: 2.2, orbitRx: 1.15, orbitRz: 1.55, speed: 0.39, depthOff: 0.21, scale: 1.02, dir: 1 },
      { vIdx: 3, phase: 3.3, orbitRx: 1.65, orbitRz: 1.10, speed: 0.34, depthOff: 0.27, scale: 0.94, dir: -1 },
      { vIdx: 0, phase: 4.1, orbitRx: 0.92, orbitRz: 1.05, speed: 0.46, depthOff: 0.17, scale: 0.88, dir: 1 },
      { vIdx: 1, phase: 5.0, orbitRx: 1.45, orbitRz: 1.62, speed: 0.33, depthOff: 0.29, scale: 1.00, dir: 1 },
      { vIdx: 2, phase: 5.8, orbitRx: 1.25, orbitRz: 0.95, speed: 0.44, depthOff: 0.22, scale: 0.92, dir: -1 }
    ];

    this._koi = [];
    // 在半透明水面之后混色，保留青色水光，避免水面两次混合把锦鲤漂成灰影。
    const koiMat = new T.MeshLambertMaterial({
      vertexColors: true, transparent: true, opacity: 0.73, depthWrite: true
    });
    this._ownedMats.push(koiMat);
    for (let i = 0; i < schoolSpec.length; i++) {
      const sp = schoolSpec[i];
      const variety = KOI_VARIETIES[sp.vIdx];
      const mesh = new T.Mesh(varietyGeos[sp.vIdx], koiMat);
      mesh.renderOrder = 2;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.scale.setScalar(sp.scale * 1.15);
      const x = kb.cx + Math.cos(sp.phase) * sp.orbitRx;
      const z = kb.cz + Math.sin(sp.phase) * sp.orbitRz;
      mesh.position.set(x, lakeY - sp.depthOff, z);
      this.koiGroup.add(mesh);
      this._koi.push({
        mesh,
        variety,
        x,
        y: lakeY - sp.depthOff,
        z,
        heading: sp.phase + Math.PI * 0.5 * sp.dir,
        phase: sp.phase,
        orbitRx: sp.orbitRx,
        orbitRz: sp.orbitRz,
        speed: sp.speed,
        depthOff: sp.depthOff,
        dir: sp.dir,
        wigglePhase: i * 1.37
      });
    }

    // 3. Bamboo fishing rod (visible ONLY in 'cast' mode!)
    const rodGeo = buildBambooRodGeometry();
    this._ownedGeos.push(rodGeo);
    this.rodGroup = new T.Group();
    this.rodGroup.name = 'LeisureBambooRod';
    this.rodGroup.position.set(anc.standSpot.x, anc.pierY + 0.96, anc.standSpot.z + 0.18);
    this.rodGroup.rotation.order = 'YXZ';
    this.rodGroup.rotation.y = Math.PI * 0.5; // local -Z points toward -X (out into Sakura West Bay!)
    this.rodMesh = new T.Mesh(rodGeo, worldMat);
    this.rodMesh.castShadow = false;
    this.rodGroup.add(this.rodMesh);
    this.rodGroup.visible = false;
    this.root.add(this.rodGroup);

    // 4. Handcrafted floating bobber (rides EXACT SAME sampleWaterSurface!)
    const bobberGeo = buildBobberGeometry();
    this._ownedGeos.push(bobberGeo);
    this.bobberGroup = new T.Group();
    this.bobberGroup.name = 'LeisureBobber';
    this.bobberMesh = new T.Mesh(bobberGeo, worldMat);
    this.bobberMesh.castShadow = false;
    this.bobberGroup.add(this.bobberMesh);
    this.bobberGroup.visible = false;
    this.root.add(this.bobberGroup);

    // 5. Curved Catenary Fishing Line (pre-allocated 20-vertex Float32Array -> 0 B/frame alloc!)
    this._linePositions = new Float32Array(LINE_SEGMENTS * 3);
    const lineGeo = new T.BufferGeometry();
    this._lineAttr = new T.BufferAttribute(this._linePositions, 3);
    lineGeo.setAttribute('position', this._lineAttr);
    this._ownedGeos.push(lineGeo);
    const lineMat = new T.LineBasicMaterial({ color: '#eef4f8', transparent: true, opacity: 0.72 });
    this._ownedMats.push(lineMat);
    this.lineMesh = new T.Line(lineGeo, lineMat);
    this.lineMesh.name = 'LeisureFishingLine';
    this.lineMesh.frustumCulled = false;
    this.lineMesh.visible = false;
    this.root.add(this.lineMesh);

    // 6. Pre-allocated Water-Ripple Ring Pool (shared RingGeometry, 0 alloc/frame!)
    const rippleGeo = new T.RingGeometry(0.10, 0.15, 18);
    rippleGeo.rotateX(-Math.PI * 0.5);
    this._ownedGeos.push(rippleGeo);
    this._ripples = [];
    this._rippleCursor = 0;
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new T.MeshBasicMaterial({
        color: '#e8f5f8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: T.DoubleSide
      });
      this._ownedMats.push(mat);
      const mesh = new T.Mesh(rippleGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      this.root.add(mesh);
      this._ripples.push({ mesh, mat, active: false, age: 0, life: 1.4, x: 0, z: 0, baseScale: 1 });
    }
  }

  _buildMetadata() {
    const anc = LEISURE_ANCHORS['angling-pier'];
    this._hits = [
      {
        action: { type: ANGLING_ACTION_TYPES.PIER, siteKey: 'angling-pier', label: '岸畔观鱼与轻钓' },
        point: new T.Vector3(anc.standSpot.x, anc.pierY + 0.65, anc.standSpot.z),
        r: 2.35
      }
    ];
    this._blocks = [
      { x: -67.68, z: anc.z - 0.90, r: 0.26 }, // pier lantern post
      { x: -66.85, z: anc.z + 0.52, r: 0.28 }  // wooden stool
    ];
    this._pierLamp = {
      x: -67.36,
      y: anc.pierY + 1.54,
      z: anc.z - 0.90,
      intensity: 1.12,
      color: new T.Color('#ffc978'),
      flicker: 0.08,
      seed: 133.7,
      always: false
    };
    this._lamps = [this._pierLamp];
  }

  _mountToPark() {
    const parent = this.park?.outdoors || this.park?.scene;
    if (parent && typeof parent.add === 'function') {
      parent.add(this.root);
    }
  }

  // -------------------------------------------------------------------------
  // Public Integration Hooks for park.js / walk.js / leisureui.js
  // -------------------------------------------------------------------------
  extraHits() {
    return this.disposed ? [] : this._hits;
  }

  extraBlocks() {
    return this.disposed ? [] : this._blocks;
  }

  extraLamps() {
    return this.disposed ? [] : this._lamps;
  }

  setCallbacks(cb = {}) {
    if ('onNotice' in cb) this.onNotice = typeof cb.onNotice === 'function' ? cb.onNotice : null;
    if ('onAudio' in cb) this.onAudio = typeof cb.onAudio === 'function' ? cb.onAudio : null;
    if ('onFieldGuide' in cb) this.onFieldGuide = typeof cb.onFieldGuide === 'function' ? cb.onFieldGuide : null;
    if ('onSafeSpot' in cb) this.onSafeSpot = typeof cb.onSafeSpot === 'function' ? cb.onSafeSpot : null;
    if ('onExit' in cb) this.onExit = typeof cb.onExit === 'function' ? cb.onExit : null;
  }

  setTheme() {
    if (this.disposed) return;
    const isDusk = (this.park?.light || 0) >= 3;
    if (this.pierLanternGlow) this.pierLanternGlow.visible = isDusk;
    if (this.active && this.park?.season === 4 && !this.winterBlocked) {
      this._enterWinterShoreFallback();
    }
  }

  setReducedMotion(flag) {
    this.reducedMotion = !!flag;
    if (this.park) this.park.dirty = true;
  }

  setSoundEnabled(flag) {
    this.soundEnabled = !!flag;
  }

  orbitBy(dx = 0, dy = 0) {
    if (!this.active || this.disposed) return;
    this._camOrbitYaw = clamp(this._camOrbitYaw - dx * 0.0038, -0.95, 0.95);
    this._camOrbitPitch = clamp(this._camOrbitPitch + dy * 0.0028, -0.22, 0.35);
    if (this.park) this.park.dirty = true;
  }

  getPetWaitSpot() {
    return getLeisurePetWaitSpot('fish', this.park);
  }

  getStillStamp() {
    if (!this.active) return 'fish:0';
    return `fish:1:${this.mode}:${this.state}:${this.bobberY.toFixed(3)}:${this._camOrbitYaw.toFixed(2)}:${this.winterBlocked ? 1 : 0}`;
  }

  // -------------------------------------------------------------------------
  // Lifecycle: Start Watch/Cast, Mode Switch, Cast, Reel & Release, Stop/ForceStop
  // -------------------------------------------------------------------------
  start(opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    if (typeof opts.reducedMotion === 'boolean') this.reducedMotion = opts.reducedMotion;
    if (typeof opts.soundEnabled === 'boolean') this.soundEnabled = opts.soundEnabled;

    const requestedMode = opts.mode === 'cast' ? 'cast' : 'watch';
    const avail = getWaterAvailability(this.park, 'angling-pier');

    this.active = true;
    this.root.visible = true;
    this._camOrbitYaw = 0;
    this._camOrbitPitch = 0;
    this._camInit = false;
    this._watchElapsed = 0;
    this.closeView = false;
    this._emittedGuide.clear();
    this._hideTackle();

    // Hide standing 3rd-person traveler during serene shore camera view (always restored on exit/forceStop!)
    const actorRoot = this.park?.flight?.actor?.root;
    if (actorRoot) {
      if (this._savedActorVis === null) this._savedActorVis = actorRoot.visible;
      actorRoot.visible = false;
    }

    if (!avail.available && avail.isFrozen) {
      // Winter ice alternative: calm shore winter viewing, casting disabled cleanly!
      this.winterBlocked = true;
      this.mode = 'watch';
      this.state = 'winter-watch';
      const wv = LEISURE_ANCHORS['angling-pier'].winterView;
      const safe = findNearestSafeGround(this.park, wv.x, wv.z, 'angling-pier', this._safeOut);
      this._placeParkTraveler(safe.x, safe.y, safe.z, wv.yaw, wv.pitch);
      this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
      this._updateCamera(1.0);
      this._emitGuide('fish.winter-ice-view');
      this._emitSafeSpot('angling-pier');
      this._notify(WINTER_ANGLING_REASON, true);
      if (this.park) this.park.dirty = true;
      return {
        ok: true,
        mode: 'watch',
        state: 'winter-watch',
        winterBlocked: true,
        reason: WINTER_ANGLING_REASON,
        petWaitSpot: this.getPetWaitSpot()
      };
    }

    this.winterBlocked = false;
    const anc = LEISURE_ANCHORS['angling-pier'];
    this._placeParkTraveler(anc.standSpot.x, anc.pierY, anc.standSpot.z, anc.standSpot.yaw, -0.18);
    this._emitSafeSpot('angling-pier');

    this.mode = requestedMode;
    this.state = requestedMode === 'cast' ? 'idle' : 'watching';
    this.rodGroup.visible = requestedMode === 'cast';

    const simT = this.park?.time?.value ?? this._lastTime;
    this._syncBobberToWater(simT);
    this._updateCamera(1.0);
    this._emitGuide('fish.shore-watch');

    if (requestedMode === 'cast' && opts.autoCast) {
      this.castLine();
    } else if (requestedMode === 'watch') {
      this._notify('已进入纯观鱼视角，静赏樱湾锦鲤游弋');
    } else {
      this._notify('已持竹竿临水，点击抛竿或随时切换纯观鱼');
    }

    if (this.park) this.park.dirty = true;
    return {
      ok: true,
      mode: this.mode,
      state: this.state,
      winterBlocked: false,
      petWaitSpot: this.getPetWaitSpot()
    };
  }

  toggleCloseView() {
    if (!this.active || this.winterBlocked || this.mode !== 'watch') return;
    this.closeView = !this.closeView;
    this._camOrbitYaw = 0;
    this._camOrbitPitch = 0;
    if (this.reducedMotion || this.park?.soft) this._camInit = false;
    this.park.dirty = true;
  }

  setMode(nextMode) {
    if (this.disposed) return { ok: false, mode: this.mode };
    const want = nextMode === 'cast' ? 'cast' : 'watch';

    if (want === 'cast') {
      const avail = getWaterAvailability(this.park, 'angling-pier');
      if (!avail.available && avail.isFrozen) {
        this.winterBlocked = true;
        this.mode = 'watch';
        this.state = 'winter-watch';
        this._hideTackle();
        this._notify(WINTER_ANGLING_REASON, true);
        if (this.park) this.park.dirty = true;
        return { ok: false, mode: 'watch', winterBlocked: true, reason: WINTER_ANGLING_REASON };
      }
      this.winterBlocked = false;
      this.mode = 'cast';
      this.state = 'idle';
      this.rodGroup.visible = this.active;
      this.bobberGroup.visible = false;
      this.lineMesh.visible = false;
      this._notify('已切换轻垂钓模式，点击抛竿即可落漂');
    } else {
      this.mode = 'watch';
      this.state = this.winterBlocked ? 'winter-watch' : 'watching';
      this._hideTackle();
      this._notify('已切换纯观鱼模式，无等待静赏水景');
    }

    if (this.park) this.park.dirty = true;
    return { ok: true, mode: this.mode, winterBlocked: this.winterBlocked };
  }

  /**
   * Gentle cast into verified open water inside KOI_SCHOOL_BOUNDS.
   * Disabled safely when water is frozen in winter!
   */
  castLine(opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    if (!this.active) {
      const res = this.start({ mode: 'cast' });
      if (res.winterBlocked) return { ok: false, winterBlocked: true, reason: res.reason };
    }

    const avail = getWaterAvailability(this.park, 'angling-pier');
    if (!avail.available) {
      this.winterBlocked = !!avail.isFrozen;
      this._hideTackle();
      if (this.winterBlocked) {
        this.mode = 'watch';
        this.state = 'winter-watch';
      }
      this._notify(avail.anglingReason || WINTER_ANGLING_REASON, true);
      if (this.park) this.park.dirty = true;
      return { ok: false, winterBlocked: this.winterBlocked, reason: avail.anglingReason || WINTER_ANGLING_REASON };
    }

    this.winterBlocked = false;
    this.mode = 'cast';
    this.rodGroup.visible = true;
    this.rodGroup.rotation.x = 0.24; // slight backswing -> forward cast

    // Choose calm cast spot strictly inside KOI_SCHOOL_BOUNDS open water
    const kb = KOI_SCHOOL_BOUNDS;
    const rawOffX = Number.isFinite(opts.offsetX) ? clamp(opts.offsetX, -1.2, 1.2) : (((this._castCount * 37) % 11) / 10 - 0.5) * 1.4;
    const rawOffZ = Number.isFinite(opts.offsetZ) ? clamp(opts.offsetZ, -1.2, 1.2) : (((this._castCount * 53) % 11) / 10 - 0.5) * 1.5;
    let tx = kb.cx + rawOffX;
    let tz = kb.cz + rawOffZ;
    const nx = (tx - kb.cx) / (kb.rx * 0.80);
    const nz = (tz - kb.cz) / (kb.rz * 0.80);
    const nr = Math.hypot(nx, nz);
    if (nr > 1.0) {
      tx = kb.cx + (nx / nr) * (kb.rx * 0.80);
      tz = kb.cz + (nz / nr) * (kb.rz * 0.80);
    }

    const simT = this.park?.time?.value ?? this._lastTime;
    const ws = sampleWaterSurface(this.park, tx, tz, simT, this._bobberWaterBuf);
    const targetY = ws.inWater ? ws.waterY : lakeY;

    this._computeRodTipWorld(this._castStart);
    this._castEnd.set(tx, targetY, tz);
    this.bobberX = this._castStart.x;
    this.bobberY = this._castStart.y;
    this.bobberZ = this._castStart.z;
    this.waterY = targetY;
    this.baseWaterY = ws.inWater ? ws.baseWaterY : lakeY;

    this.state = 'casting';
    this._castTimer = 0;
    this._floatElapsed = 0;
    this._nibbleElapsed = 0;
    this._nibbleKoiIdx = -1;
    // Calm deterministic-feeling nibble interval (4.5s .. 7.2s) with zero pressure!
    this._nextNibbleDelay = 4.6 + ((this._castCount * 17) % 10) * 0.28;
    this._castCount++;

    this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
    this.bobberGroup.visible = true;
    this.lineMesh.visible = true;
    this._updateCatenaryLine(0.15);

    this._playAudio('line-cast', { strength: 0.7 });
    if (this.park) this.park.dirty = true;
    return {
      ok: true,
      state: this.state,
      target: { x: tx, y: targetY, z: tz }
    };
  }

  /**
   * Calm reel-in & release back to water (ZERO work/tree rewards, ZERO failure penalties!).
   */
  reelAndRelease() {
    if (this.disposed || !this.active || this.mode !== 'cast') {
      return { ok: false, released: false };
    }
    if (this.state === 'idle' || this.state === 'watching' || this.state === 'winter-watch' || this.state === 'reeling') {
      return { ok: false, released: false };
    }

    const hadNibble = this.state === 'nibble';
    const koi = this._nibbleKoiIdx >= 0 && this._nibbleKoiIdx < this._koi.length
      ? this._koi[this._nibbleKoiIdx]
      : this._koi[this._releaseCount % this._koi.length];
    const variety = koi?.variety || KOI_VARIETIES[0];

    this.state = 'reeling';
    this._reelTimer = 0;
    this._reelStartX = this.bobberX;
    this._reelStartY = this.bobberY;
    this._reelStartZ = this.bobberZ;
    this._playAudio('reel-click', { gentle: true });

    if (hadNibble) {
      this._releaseCount++;
      this._lastVariety = variety.id;
      this._emitGuide(variety.entryKey);
      this._emitGuide('fish.gentle-release');
      this._spawnRipple(this.bobberX, this.bobberZ, 1.25);
      this.park?.water?.addWake?.(this.bobberX, this.bobberZ, 0.55);
      this.park?.pushRipple?.(this.bobberX, this.bobberZ, 0.52);
      this._notify(`轻赏${variety.name}片刻，已轻缓放回湖湾`);
    } else {
      this._notify('已轻缓收回钓线');
    }

    if (this.park) this.park.dirty = true;
    return {
      ok: true,
      released: hadNibble,
      variety: hadNibble ? variety.id : null,
      varietyName: hadNibble ? variety.name : null
    };
  }

  /**
   * Immediately cancels any active cast/nibble/reel, hiding line & bobber cleanly.
   */
  cancelCast() {
    if (this.disposed) return { ok: false };
    this.bobberGroup.visible = false;
    this.lineMesh.visible = false;
    this._nibbleKoiIdx = -1;
    this._floatElapsed = 0;
    this._nibbleElapsed = 0;
    if (this.active) {
      this.state = this.winterBlocked ? 'winter-watch' : (this.mode === 'cast' ? 'idle' : 'watching');
    } else {
      this.state = 'idle';
    }
    if (this.park) this.park.dirty = true;
    return { ok: true, lineVisible: false, state: this.state };
  }

  stop(reason = 'manual') {
    if (this.disposed) return { stopped: false, dismountSafe: true };
    const wasActive = this.active;
    this.active = false;
    this.state = 'idle';
    this._camInit = false;
    this._hideTackle();
    this._clearRipples();
    this._restoreActorVisibility();

    const anc = LEISURE_ANCHORS['angling-pier'].safeGround;
    const safe = findNearestSafeGround(this.park, anc.x, anc.z, 'angling-pier', this._safeOut);
    this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
    if (wasActive) {
      this._placeParkTraveler(safe.x, safe.y, safe.z, anc.yaw, -0.05);
      this._emitSafeSpot(safe.spotKey);
      this._playAudio('dismount-step', { surface: 'wood' });
      this.onExit?.({
        reason,
        dismountSafe: this.dismountSafe,
        safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: anc.yaw, spotKey: safe.spotKey }
      });
    }
    if (this.park) this.park.dirty = true;
    return { stopped: wasActive, reason, dismountSafe: this.dismountSafe };
  }

  /**
   * Unconditional synchronous preemption (break-end / Esc / ModeHub switch / dispose).
   * Instantly hides line, bobber, rod & ripples and restores traveler onto verified dry ground.
   */
  forceStop(reason = 'break-end') {
    const wasActive = this.active;
    this.active = false;
    this.state = 'idle';
    this._camInit = false;
    this._hideTackle();
    this._clearRipples();
    this._restoreActorVisibility();

    if (wasActive && !this.disposed) {
      const anc = LEISURE_ANCHORS['angling-pier'].safeGround;
      const safe = findNearestSafeGround(this.park, anc.x, anc.z, 'angling-pier', this._safeOut);
      this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
      this._placeParkTraveler(safe.x, safe.y, safe.z, anc.yaw, -0.05);
      this._emitSafeSpot(safe.spotKey);
      this.onExit?.({
        reason,
        forced: true,
        dismountSafe: this.dismountSafe,
        safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: anc.yaw, spotKey: safe.spotKey }
      });
    }
    if (this.park) this.park.dirty = true;
    return { stopped: wasActive, reason, lineVisible: false, dismountSafe: this.dismountSafe };
  }

  // -------------------------------------------------------------------------
  // Per-Frame Update (Schooling Koi + Exact-Water Bobber + Catenary Line + Camera)
  // -------------------------------------------------------------------------
  update(t, dt) {
    if (this.disposed) return;
    // Fast-path: zero per-frame math, koi updates, or water sampling indoors when idle (QA-133-03)
    if (!this.active && this.park && this.park.indoor) {
      if (this.root.visible) this.root.visible = false;
      return;
    }

    const simT = Number.isFinite(t) ? t : (this.park?.time?.value ?? 0);
    const clampedDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.10);
    this._lastTime = simT;

    // 1. Far-distance culling (0 draw calls & zero koi/water updates when far from Sakura Cove!)
    if (!this.active) {
      const px = this.park?.x ?? 0;
      const pz = this.park?.z ?? 0;
      const dx = px - WATER_COVE.cx;
      const dz = pz - WATER_COVE.cz;
      if (dx * dx + dz * dz > CULL_DIST_SQ) {
        if (this.root.visible) this.root.visible = false;
        return;
      }
      if (!this.root.visible) this.root.visible = true;
    } else if (!this.root.visible) {
      this.root.visible = true;
    }

    const isDusk = (this.park?.light || 0) >= 3;
    if (this.pierLanternGlow) this.pierLanternGlow.visible = isDusk;

    // 2. Winter guard mid-session
    const winter = (this.park?.season ?? 1) === 4;
    if (this.active && winter && !this.winterBlocked) {
      this._enterWinterShoreFallback();
    } else if (this.active && !winter && this.winterBlocked && getWaterAvailability(this.park, 'angling-pier').available) {
      // 原地解冻时回到栈台观鱼，等待用户再次主动抛线。
      this.start({mode: 'watch'});
    }

    // 3. Always update schooling koi (strictly inside KOI_SCHOOL_BOUNDS open water, hidden deep under winter ice!)
    this.liliesMesh.visible=!winter;
    if(!winter){
      const rain=this.park.weatherChoice===3||this.park.weatherChoice===5;
      this.liliesMesh.position.y=lakeY+(rain?.025:0)+(this.park.soft||this.reducedMotion?0:.003*Math.sin(simT*1.4));
    }
    this._updateKoiSchool(simT, clampedDt, winter);
    this._updateRipples(clampedDt);

    if (!this.active) return;

    // 4. Calm fish-watching cataloging (zero clicks required!)
    if (!winter) {
      this._watchElapsed += clampedDt;
      if (this._watchElapsed > 2.0) this._emitGuide('fish.koi-kohaku');
      if (this._watchElapsed > 4.5) this._emitGuide('fish.koi-yamabuki');
      if (this._watchElapsed > 7.5) this._emitGuide('fish.koi-sanke');
      if (this._watchElapsed > 10.5) this._emitGuide('fish.koi-shusui');
    }

    // 5. Angling state machine (casting -> floating -> gentle nibble -> reeling)
    if (this.mode === 'cast' && !winter) {
      this._updateCastState(simT, clampedDt);
    }

    // 6. Calm pier/shore camera
    this._updateCamera(clampedDt);
  }

  _updateKoiSchool(simT, dt, winter) {
    const kb = KOI_SCHOOL_BOUNDS;
    if (winter) {
      // Under winter ice, koi rest safely deep below frozen ice (hidden so they NEVER clip into ice!)
      this.koiGroup.visible = false;
      this.fishInBounds = true;
      return;
    }
    this.koiGroup.visible = true;

    const bobberActive = this.active && this.mode === 'cast' && (this.state === 'floating' || this.state === 'nibble');
    const calmFactor = (this.reducedMotion || this.park?.soft) ? 0.45 : 1.0;
    let allInBounds = true;

    for (let i = 0; i < this._koi.length; i++) {
      const k = this._koi[i];
      k.phase += dt * k.speed * k.dir * calmFactor;
      k.wigglePhase += dt * (4.2 + k.speed * 3.0) * calmFactor;

      // Smooth figure-8 / curved schooling path strictly inside KOI_SCHOOL_BOUNDS
      let targetX = kb.cx + Math.cos(k.phase) * k.orbitRx + Math.sin(k.phase * 1.7 + i) * 0.22;
      let targetZ = kb.cz + Math.sin(k.phase) * k.orbitRz + Math.cos(k.phase * 1.3 + i) * 0.22;

      // Curious koi drifts gently toward floating bobber during cast/nibble
      if (bobberActive && (i === this._nibbleKoiIdx || (this._nibbleKoiIdx < 0 && i === 0))) {
        const attract = this.state === 'nibble' ? 0.82 : 0.32;
        targetX = mix(targetX, this.bobberX, attract);
        targetZ = mix(targetZ, this.bobberZ, attract);
      }

      // 两条鱼交会前顺势向侧面让开。避免逆向鱼群在俯视镜头下反复重叠。
      for(const other of this._koi){
        if(other===k)continue;
        const x=k.x-other.x,z=k.z-other.z,d2=x*x+z*z;
        if(d2>=.49||d2<1e-9)continue;
        const dist=Math.sqrt(d2),separate=(.7-dist)*1.45/dist;
        targetX+=(x-z*.38)*separate;
        targetZ+=(z+x*.38)*separate;
      }
      // Hard elliptical clamp inside KOI_SCHOOL_BOUNDS (margin 0.92 guarantees >= 1.2m from shore/pier!)
      const nx = (targetX - kb.cx) / (kb.rx * 0.92);
      const nz = (targetZ - kb.cz) / (kb.rz * 0.92);
      const nr = Math.hypot(nx, nz);
      if (nr > 1.0) {
        targetX = kb.cx + (nx / nr) * (kb.rx * 0.92);
        targetZ = kb.cz + (nz / nr) * (kb.rz * 0.92);
      }

      const prevX = k.x, prevZ = k.z;
      const moveK = Math.min(1, dt * 1.85);
      k.x = mix(k.x, targetX, moveK);
      k.z = mix(k.z, targetZ, moveK);

      // Verify exact shared water surface & depth at koi position!
      const ws = sampleWaterSurface(this.park, k.x, k.z, simT, this._koiWaterBuf);
      if (!ws.inNavigableWater || ws.isFrozen || ws.depth < 0.45) {
        // Snap gently inward toward deep cove center if ever near edge
        k.x = mix(k.x, kb.cx, 0.35);
        k.z = mix(k.z, kb.cz, 0.35);
        const ws2 = sampleWaterSurface(this.park, k.x, k.z, simT, this._koiWaterBuf);
        if (!ws2.inNavigableWater || ws2.isFrozen) allInBounds = false;
        k.y = (ws2.inWater ? ws2.waterY : lakeY) - k.depthOff;
      } else {
        const rise = (this.state === 'nibble' && i === this._nibbleKoiIdx) ? 0.08 : 0;
        k.y = ws.waterY - Math.max(0.11, k.depthOff - rise);
      }

      const ellCheck = Math.hypot((k.x - kb.cx) / kb.rx, (k.z - kb.cz) / kb.rz);
      if (ellCheck > 1.0) allInBounds = false;

      const dx = k.x - prevX, dz = k.z - prevZ;
      if (dx * dx + dz * dz > 1e-8) {
        const wantH = Math.atan2(dx, -dz);
        k.heading = wrapAngle(k.heading + deltaAngle(k.heading, wantH) * Math.min(1, dt * 4.5));
      }

      // Gentle koi tail-sway yaw oscillation
      const tailWiggle = Math.sin(k.wigglePhase) * 0.042 * calmFactor;
      k.mesh.morphTargetInfluences[0] = Math.cos(k.wigglePhase) * calmFactor;
      k.mesh.morphTargetInfluences[1] = Math.sin(k.wigglePhase) * calmFactor;
      k.mesh.position.set(k.x, k.y, k.z);
      k.mesh.rotation.set(0, -(k.heading + tailWiggle), Math.sin(k.wigglePhase) * 0.04 * calmFactor);
    }

    this.fishInBounds = allInBounds;
  }

  _updateCastState(simT, dt) {
    if (this.state === 'casting') {
      this._castTimer += dt;
      const p = clamp(this._castTimer / 0.55, 0, 1);
      const ease = 1 - (1 - p) * (1 - p);
      // Smooth forward rod flick
      this.rodGroup.rotation.x = mix(0.24, -0.05, ease);

      const ws = sampleWaterSurface(this.park, this._castEnd.x, this._castEnd.z, simT, this._bobberWaterBuf);
      const waterY = ws.inWater ? ws.waterY : lakeY;
      this.waterY = waterY;
      this.baseWaterY = ws.inWater ? ws.baseWaterY : lakeY;

      this.bobberX = mix(this._castStart.x, this._castEnd.x, ease);
      this.bobberZ = mix(this._castStart.z, this._castEnd.z, ease);
      this.bobberY = mix(this._castStart.y, waterY, ease) + Math.sin(p * Math.PI) * 1.05;
      this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
      this.bobberGroup.rotation.set(0, 0, 0);
      this._updateCatenaryLine(0.35);

      if (p >= 1) {
        this.state = 'floating';
        this.bobberX = this._castEnd.x;
        this.bobberZ = this._castEnd.z;
        this.bobberY = waterY;
        this.bobberWaterErr = 0;
        this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
        this._spawnRipple(this.bobberX, this.bobberZ, 1.0);
        this.park?.water?.addWake?.(this.bobberX, this.bobberZ, 0.45);
        this.park?.pushRipple?.(this.bobberX, this.bobberZ, 0.45);
        this._playAudio('bobber-plop', { strength: 0.65 });
      }
      return;
    }

    if (this.state === 'floating' || this.state === 'nibble') {
      this.rodGroup.rotation.x = mix(this.rodGroup.rotation.x, this.state === 'nibble' ? -0.11 : -0.04, Math.min(1, dt * 5));

      // EXACT SAME unified water-height sampler as watercraft.js!
      const ws = sampleWaterSurface(this.park, this.bobberX, this.bobberZ, simT, this._bobberWaterBuf);
      this.waterY = ws.inWater ? ws.waterY : lakeY;
      this.baseWaterY = ws.inWater ? ws.baseWaterY : lakeY;

      let nibbleDip = 0;
      if (this.state === 'floating') {
        this._floatElapsed += dt;
        if (this._floatElapsed >= this._nextNibbleDelay) {
          this.state = 'nibble';
          this._nibbleElapsed = 0;
          this._nibbleKoiIdx = this._findClosestKoiIndex(this.bobberX, this.bobberZ);
          this._spawnRipple(this.bobberX, this.bobberZ, 0.9);
          this.park?.water?.addWake?.(this.bobberX, this.bobberZ, 0.32);
          this._playAudio('bobber-plop', { strength: 0.38 });
          this._notify('浮漂轻颤，有锦鲤游近轻啄，可轻缓收线或继续静观');
        }
      } else {
        this._nibbleElapsed += dt;
        const pulse = Math.max(0, Math.sin(this._nibbleElapsed * 5.2));
        nibbleDip = pulse * 0.042;
        if (Math.floor((this._nibbleElapsed - dt) * 0.9) !== Math.floor(this._nibbleElapsed * 0.9)) {
          this._spawnRipple(this.bobberX, this.bobberZ, 0.72);
        }
        // Zero failure penalty: if untouched for 8.5s, koi calmly swims on and bobber rests peacefully!
        if (this._nibbleElapsed >= 8.5) {
          this.state = 'floating';
          this._floatElapsed = 0;
          this._nibbleElapsed = 0;
          this._nibbleKoiIdx = -1;
          this._nextNibbleDelay = 5.6;
        }
      }

      this.bobberY = this.waterY - nibbleDip;
      this.bobberWaterErr = Math.abs(this.bobberY - this.waterY);
      this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
      const tiltAmp = (this.reducedMotion || this.park?.soft) ? 0 : (this.state === 'nibble' ? 0.14 : 0.045);
      this.bobberGroup.rotation.set(
        Math.sin(simT * 2.1) * tiltAmp,
        0,
        Math.cos(simT * 1.7) * tiltAmp
      );
      this._updateCatenaryLine(this.state === 'nibble' ? 0.55 : 0.18);
      return;
    }

    if (this.state === 'reeling') {
      this._reelTimer += dt;
      const p = clamp(this._reelTimer / 0.62, 0, 1);
      const ease = p * p * (3 - 2 * p);
      this.rodGroup.rotation.x = mix(-0.11, 0.16, Math.sin(p * Math.PI));

      this._computeRodTipWorld(this._rodTipWorld);
      this.bobberX = mix(this._reelStartX ?? this._castEnd.x, this._rodTipWorld.x, ease);
      this.bobberZ = mix(this._reelStartZ ?? this._castEnd.z, this._rodTipWorld.z, ease);
      this.bobberY = mix(this._reelStartY ?? this.waterY, this._rodTipWorld.y - 0.12, ease);
      this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
      this._updateCatenaryLine(0.85);

      if (p >= 1) {
        this.state = 'idle';
        this.bobberGroup.visible = false;
        this.lineMesh.visible = false;
        this.rodGroup.rotation.x = 0;
        this._nibbleKoiIdx = -1;
      }
    }
  }

  _syncBobberToWater(simT) {
    const ws = sampleWaterSurface(this.park, this.bobberX, this.bobberZ, simT, this._bobberWaterBuf);
    this.waterY = ws.inWater ? ws.waterY : lakeY;
    this.baseWaterY = ws.inWater ? ws.baseWaterY : lakeY;
    this.bobberY = this.waterY;
    this.bobberWaterErr = 0;
    this.bobberGroup.position.set(this.bobberX, this.bobberY, this.bobberZ);
  }

  _computeRodTipWorld(outVec) {
    // Compute exact world rod tip without allocating matrices
    this.rodGroup.updateMatrixWorld(true);
    outVec.copy(this._rodTipLocal).applyMatrix4(this.rodGroup.matrixWorld);
    return outVec;
  }

  _updateCatenaryLine(tension = 0.2) {
    this._computeRodTipWorld(this._rodTipWorld);
    const x0 = this._rodTipWorld.x;
    const y0 = this._rodTipWorld.y;
    const z0 = this._rodTipWorld.z;
    const x1 = this.bobberX;
    const y1 = this.bobberY + 0.11;
    const z1 = this.bobberZ;
    const span = Math.hypot(x1 - x0, z1 - z0);
    const sag = clamp(span * 0.085, 0.08, 0.34) * (1 - clamp(tension, 0, 0.92));

    const arr = this._linePositions;
    const maxIdx = LINE_SEGMENTS - 1;
    for (let i = 0; i < LINE_SEGMENTS; i++) {
      const u = i / maxIdx;
      const drop = 4 * u * (1 - u) * sag;
      const base = i * 3;
      arr[base] = mix(x0, x1, u);
      arr[base + 1] = mix(y0, y1, u) - drop;
      arr[base + 2] = mix(z0, z1, u);
    }
    this._lineAttr.needsUpdate = true;
  }

  _updateCamera(dt) {
    const cam = this.park?.camera;
    if (!cam) return;

    const anc = LEISURE_ANCHORS['angling-pier'];
    const kb = KOI_SCHOOL_BOUNDS;
    const calm = this.reducedMotion || !!this.park?.soft;

    let baseX, baseY, baseZ, lookX, lookY, lookZ;
    if (this.winterBlocked) {
      baseX = anc.winterView.x + 0.45;
      baseY = anc.winterView.y + 1.55;
      baseZ = anc.winterView.z + 0.35;
      lookX = kb.cx - 1.2;
      lookY = lakeY + 0.25;
      lookZ = kb.cz - 1.2;
    } else if (this.mode === 'watch' && this.closeView) {
      baseX = kb.cx + 1.46;
      baseY = lakeY + 2.47;
      baseZ = kb.cz + 0.19;
      lookX = kb.cx + 0.26;
      lookY = lakeY - 0.19;
      lookZ = kb.cz;
    } else if (this.mode === 'watch') {
      // Serene open-water koi & Sakura Bridge viewing angle right over SE pier
      baseX = anc.standSpot.x + 0.65;
      baseY = anc.pierY + 1.92;
      baseZ = anc.standSpot.z + 0.72;
      lookX = kb.cx;
      lookY = lakeY - 0.05;
      lookZ = kb.cz - 0.35;
    } else {
      // Casual angling over-shoulder framing (shows bamboo rod, catenary line, bobber & koi school!)
      baseX = anc.standSpot.x + 0.85;
      baseY = anc.pierY + 1.58;
      baseZ = anc.standSpot.z + 0.68;
      lookX = mix(kb.cx, this.bobberX, 0.55);
      lookY = lakeY + 0.02;
      lookZ = mix(kb.cz, this.bobberZ, 0.55);
    }

    // Apply gentle bounded mouse look offset
    const dx = lookX - baseX;
    const dz = lookZ - baseZ;
    const c = Math.cos(this._camOrbitYaw);
    const s = Math.sin(this._camOrbitYaw);
    const rotLookX = baseX + (dx * c - dz * s);
    const rotLookZ = baseZ + (dx * s + dz * c);
    const rotLookY = lookY + this._camOrbitPitch * 2.2;

    const smoothK = this._camInit ? Math.min(1, dt * (calm ? 4.5 : 6.2)) : 1.0;
    this._camInit = true;
    this._camPos.x = mix(this._camPos.x, baseX, smoothK);
    this._camPos.y = mix(this._camPos.y, baseY, smoothK);
    this._camPos.z = mix(this._camPos.z, baseZ, smoothK);
    this._camTarget.x = mix(this._camTarget.x, rotLookX, smoothK);
    this._camTarget.y = mix(this._camTarget.y, rotLookY, smoothK);
    this._camTarget.z = mix(this._camTarget.z, rotLookZ, smoothK);

    cam.up.set(0, 1, 0);
    cam.position.copy(this._camPos);
    cam.lookAt(this._camTarget);
  }

  _enterWinterShoreFallback() {
    this.winterBlocked = true;
    this.mode = 'watch';
    this.state = 'winter-watch';
    this._hideTackle();
    this._clearRipples();
    const wv = LEISURE_ANCHORS['angling-pier'].winterView;
    const safe = findNearestSafeGround(this.park, wv.x, wv.z, 'angling-pier', this._safeOut);
    this._placeParkTraveler(safe.x, safe.y, safe.z, wv.yaw, wv.pitch);
    this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
    this._emitGuide('fish.winter-ice-view');
    this._notify(WINTER_ANGLING_REASON, true);
  }

  _hideTackle() {
    if (this.rodGroup) this.rodGroup.visible = false;
    if (this.bobberGroup) this.bobberGroup.visible = false;
    if (this.lineMesh) this.lineMesh.visible = false;
    this._nibbleKoiIdx = -1;
  }

  _spawnRipple(x, z, baseScale = 1.0) {
    const slot = this._ripples[this._rippleCursor];
    this._rippleCursor = (this._rippleCursor + 1) % RIPPLE_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.life = 1.45;
    slot.x = x;
    slot.z = z;
    slot.baseScale = baseScale;
    slot.mesh.position.set(x, this.waterY + 0.022, z);
    slot.mesh.scale.setScalar(0.45 * baseScale);
    slot.mat.opacity = 0.50;
    slot.mesh.visible = true;
  }

  _updateRipples(dt) {
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const r = this._ripples[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        r.mat.opacity = 0;
        continue;
      }
      const p = r.age / r.life;
      r.mesh.position.y = this.waterY + 0.022;
      r.mesh.scale.setScalar((0.45 + p * 2.8) * r.baseScale);
      r.mat.opacity = (1 - p) * (1 - p) * 0.46;
    }
  }

  _clearRipples() {
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const r = this._ripples[i];
      r.active = false;
      r.mesh.visible = false;
      r.mat.opacity = 0;
    }
  }

  _findClosestKoiIndex(x, z) {
    let best = 0, bestD2 = Infinity;
    for (let i = 0; i < this._koi.length; i++) {
      const k = this._koi[i];
      const d2 = (k.x - x) * (k.x - x) + (k.z - z) * (k.z - z);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  }

  _placeParkTraveler(x, y, z, yaw, pitch = -0.05) {
    if (!this.park) return;
    const eye = typeof this.park.eye === 'function' ? this.park.eye() : 1.62;
    this.park.x = x;
    this.park.z = z;
    this.park.y = y + eye;
    if (Number.isFinite(yaw)) this.park.yaw = yaw;
    if (Number.isFinite(pitch)) this.park.pitch = pitch;
    this.park._prevX = x;
    this.park._prevZ = z;
  }

  _restoreActorVisibility() {
    const actorRoot = this.park?.flight?.actor?.root;
    if (actorRoot && this._savedActorVis !== null) {
      actorRoot.visible = this._savedActorVis;
      this._savedActorVis = null;
    }
  }

  _notify(text, important = false) {
    if (this.onNotice && text) this.onNotice(text, { source: 'angling', important });
  }

  _playAudio(kind, opts = {}) {
    if (!this.soundEnabled || !this.onAudio) return;
    this.onAudio(kind, opts);
  }

  _emitGuide(entryKey) {
    if (!this.onFieldGuide || this._emittedGuide.has(entryKey)) return;
    this._emittedGuide.add(entryKey);
    this.onFieldGuide({
      kind: 'fish',
      entryKey,
      season: seasonKeyFromIndex(this.park?.season ?? 1),
      region: 'shore'
    });
  }

  _emitSafeSpot(spotKey) {
    if (this.onSafeSpot && spotKey) this.onSafeSpot(spotKey);
  }

  // -------------------------------------------------------------------------
  // QA Telemetry & 0-Leak Disposal
  // -------------------------------------------------------------------------
  getAnglingMetrics() {
    return {
      active: this.active,
      mode: this.mode,
      state: this.state,
      bobberPos: { x: this.bobberX, y: this.bobberY, z: this.bobberZ },
      bobberY: this.bobberY,
      waterY: this.waterY,
      baseWaterY: this.baseWaterY,
      bobberWaterErr: this.bobberWaterErr,
      lineVisible: !!(this.lineMesh && this.lineMesh.visible),
      rodVisible: !!(this.rodGroup && this.rodGroup.visible),
      fishCount: this._koi.length,
      fishInBounds: this.fishInBounds,
      winterBlocked: this.winterBlocked,
      dismountSafe: this.dismountSafe,
      nibbleActive: this.state === 'nibble',
      lastVariety: this._lastVariety,
      castCount: this._castCount,
      releaseCount: this._releaseCount,
      reducedMotion: this.reducedMotion || !!this.park?.soft,
      ownedGeometries: this._ownedGeos.length,
      ownedMaterials: this._ownedMats.length
    };
  }

  dispose() {
    if (this.disposed) return;
    this.forceStop('dispose');
    this.disposed = true;

    if (this.root && this.root.parent) {
      this.root.parent.remove(this.root);
    }
    for (let i = 0; i < this._ownedGeos.length; i++) {
      this._ownedGeos[i]?.dispose?.();
    }
    for (let i = 0; i < this._ownedMats.length; i++) {
      this._ownedMats[i]?.dispose?.();
    }
    this._ownedGeos.length = 0;
    this._ownedMats.length = 0;
    this._koi.length = 0;
    this._ripples.length = 0;
    this._hits = [];
    this._blocks = [];
    this._lamps = [];
    this.onNotice = null;
    this.onAudio = null;
    this.onFieldGuide = null;
    this.onSafeSpot = null;
    this.onExit = null;
  }
}
