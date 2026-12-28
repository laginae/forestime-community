// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {clamp, random, track, terrain, riverS, lakeRadius, streamY, lakeY, tileLength, houses} from './atlas.js';
import {Batch, TAU, rgb, tint, tone, disposeGroup} from './geometry.js';
import {nearGroundSanctuary, sanctuaryGroundY, sanctuaryFloorY} from './sanctuaries.js';
import {macroTerrainY, isOpenWorldRoad, isOpenWorldWater} from './openworld.js';

// v1.26.0.0 7 层森林生态植被系统（每区块使用共享几何池的 InstancedMesh，零泄漏，低 Draw Call）：
// Layer 1: 高大工作树（由 biome.js + geometry.js 24–36+ 变体树冠提供）
// Layer 2: 中层季节性花灌木
// Layer 3: 林下蕨类簇与丝绒青苔垫
// Layer 4: 摇曳草丛、四季野花与林间小蘑菇
// Layer 5: 落叶/落瓣层、苔藓倒木与树根裸露根瘤
// Layer 6: 山坡岩缝韧草簇
// Layer 7: 溪畔、飞瀑、湖岸与水镜外缘摇曳芦苇与香蒲

const _dummy = new T.Object3D();
const _col = new T.Color();
const _emptyState = Object.freeze({});
const _up = new T.Vector3(0, 1, 0);
const _norm = new T.Vector3();
const _qSlope = new T.Quaternion();
const _qYaw = new T.Quaternion();
const _qRoll = new T.Quaternion();
const _axisZ = new T.Vector3(0, 0, 1);
const _probe = new T.Vector3();
const _rootMat = new T.Matrix4();
const _rootPos = new T.Vector3();
const _rootQuat = new T.Quaternion();
const _rootScale = new T.Vector3();
const _zeroRootMat = new T.Matrix4().makeScale(0, 0, 0);

// 将植被/青苔/树根贴合局部坡面法线，并对采样边缘做下沉补偿，杜绝凸坡悬空
function alignToSlope(x, z, ry, total, offsets, sx, sy, sz, baseSink) {
  const eps = 0.55;
  const yc = macroTerrainY(x, z, total);
  const gx = (macroTerrainY(x + eps, z, total) - macroTerrainY(x - eps, z, total)) / (2 * eps);
  const gz = (macroTerrainY(x, z + eps, total) - macroTerrainY(x, z - eps, total)) / (2 * eps);
  _norm.set(-gx, 1, -gz).normalize();
  _qSlope.setFromUnitVectors(_up, _norm);
  _qYaw.setFromAxisAngle(_up, ry);
  const q = _qSlope.clone().multiply(_qYaw);
  let worstGap = 0;
  for (let i = 0; i < offsets.length; i++) {
    const o = offsets[i];
    _probe.set(o[0] * sx, o[1] * sy, o[2] * sz).applyQuaternion(q);
    const gy = macroTerrainY(x + _probe.x, z + _probe.z, total);
    const gap = (yc + _probe.y) - gy;
    if (gap > worstGap) worstGap = gap;
  }
  return { y: yc - Math.max(baseSink, worstGap + 0.03), q };
}

function defaultVegProfile(tier = 0) {
  if (tier === 1) return { tier: 1, foliageDensity: 0.35, undergrowthDensity: 0.30, treeVariants: 12 };
  if (tier === 2) return { tier: 2, foliageDensity: 1.0, undergrowthDensity: 1.0, treeVariants: 30 };
  if (tier === 3) return { tier: 3, foliageDensity: 1.25, undergrowthDensity: 1.25, treeVariants: 36 };
  return { tier: 0, foliageDensity: 0.78, undergrowthDensity: 0.75, treeVariants: 24 };
}

// 严格避让全部步行道、木屋/图书馆/门廊、12 秘境、到达走廊、座位与水体（守恒 A02/A03/T09/R11）
export function isClearForEcology(x, z, total, minTrailClear = 2.28) {
  const s = -z;
  const tx = track(s);
  if (Math.abs(x - tx) < minTrailClear) return false;
  if (nearGroundSanctuary(x, z)) return false;
  // 入口空地与首张长椅
  if (z > -6.0 && Math.abs(x) < 8.4) return false;
  if (Math.hypot(x - (track(6.6) + 3.95), z + 6.6) < 2.8) return false;
  // 木屋与门前小径
  if (x > -20.2 && x < -3.2 && z > -41.0 && z < -20.5) return false;
  if (x < tx && x > -14.2 && Math.abs(s - (27.8 + 0.2 * x)) < 1.9) return false;
  // 图书馆与门前小径
  if (total >= 1000 && x > 5.4 && x < 23.8 && z > -73.0 && z < -47.2) return false;
  if (total >= 1000 && x > tx && x < 16.5 && Math.abs(s - (58.6 - 0.15 * x)) < 1.9) return false;
  // 溪流与木桥区域（显式排除 s ∈ [14, 28] 主木桥全段与飞瀑拱桥）
  if (total >= 50 && Math.abs(s - riverS(x)) < 4.5) return false;
  if (total >= 50 && s >= 14.0 && s <= 28.0 && (Math.abs(x - tx) < 3.8 || (x >= -2.9 && x <= 3.9))) return false;
  if (x >= 15.8 && x <= 18.7 && z >= -26.8 && z <= -17.8) return false;
  // 湖泊与栈桥区域
  if (total >= 365 && (lakeRadius(x, z) < 1.14 || (x < -5.8 && Math.abs(z + 55) < 4.4))) return false;
  // 建筑足迹保护
  for (const h of houses) {
    if (total >= h.unlock && Math.abs(x - h.x) < h.w + 3.8 && Math.abs(z - h.z) < h.d + 4.8) return false;
  }
  // 开放世界连接道路与外围水体避让（南口湿地/海滨道路）
  if ((z > 10 || Math.abs(x) > 50) && (isOpenWorldRoad(x, z) || isOpenWorldWater(x, z, total).inWater)) return false;
  return true;
}

function buildShrubGeo() {
  const b = new Batch(3101);
  // 柔和多瓣低多边形灌木簇（白色基底，由 instanceColor 着色季节明暗）
  b.ell(0, 0.34, 0, 0.56, 0.44, 0.54, '#ffffff', [0, 0.2, 0], 0.026);
  b.ell(0.36, 0.26, 0.18, 0.40, 0.34, 0.38, '#e8ece6', [0.1, 1.1, 0], 0.032);
  b.ell(-0.34, 0.28, -0.14, 0.38, 0.32, 0.40, '#dfe5de', [-0.1, 2.2, 0], 0.030);
  b.ell(0.06, 0.58, -0.06, 0.34, 0.26, 0.34, '#ffffff', [0, 0.7, 0], 0.038);
  // 细微花芽/果点
  b.ell(0.24, 0.52, 0.22, 0.11, 0.09, 0.11, '#fffaf0', [0, 0, 0], 0.042);
  b.ell(-0.22, 0.46, 0.20, 0.10, 0.08, 0.10, '#fffaf0', [0, 0, 0], 0.042);
  return b.geometry();
}

function buildFernGeo() {
  const b = new Batch(3102);
  const fronds = 7;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + (i % 2) * 0.18;
    const dx = Math.cos(a), dz = Math.sin(a);
    const len = 0.54 + (i % 3) * 0.10;
    const h = 0.26 + (i % 2) * 0.11;
    const w = 0.11;
    const mid = [dx * len * 0.55, h, dz * len * 0.55];
    const left = [mid[0] - dz * w, h - 0.04, mid[2] + dx * w];
    const right = [mid[0] + dz * w, h - 0.04, mid[2] - dx * w];
    const tip = [dx * len, h * 0.72, dz * len];
    b.tri([0, -0.02, 0], left, mid, '#f2f7ec', 0.014);
    b.tri([0, -0.02, 0], mid, right, '#cfe0c8', 0.014);
    b.tri(left, mid, tip, '#ffffff', 0.045);
    b.tri(mid, right, tip, '#dbead4', 0.045);
  }
  return b.geometry();
}

function buildMossGeo() {
  const b = new Batch(3103);
  b.ell(0, 0.05, 0, 0.52, 0.12, 0.44, '#ffffff', [0, 0.4, 0], 0);
  b.ell(0.28, 0.04, 0.16, 0.34, 0.09, 0.30, '#e3ecdf', [0, 1.2, 0], 0);
  b.ell(-0.24, 0.04, -0.14, 0.30, 0.08, 0.28, '#d5e2d0', [0, 2.1, 0], 0);
  return b.geometry();
}

function buildGrassTuftGeo() {
  const b = new Batch(3104);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + i * 0.27;
    const r = 0.06 + (i % 2) * 0.04;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = 0.28 + (i % 3) * 0.09;
    const w = 0.036;
    const tx = bx + Math.cos(a) * 0.16, tz = bz + Math.sin(a) * 0.16;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    b.tri([bx - px, -0.03, bz - pz], [bx + px, -0.03, bz + pz], [tx, h, tz], i % 2 ? '#ffffff' : '#e0ebd8', 0.055);
  }
  return b.geometry();
}

function buildFlowerGeo() {
  const b = new Batch(3105);
  b.branch([0, -0.02, 0], [0.02, 0.30, 0.01], 0.014, 0.010, '#78a862', 4, 0.02);
  // 5 瓣花冠（由 instanceColor 着色）
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const p1 = [0.02 + Math.cos(a - 0.35) * 0.09, 0.32, 0.01 + Math.sin(a - 0.35) * 0.09];
    const p2 = [0.02 + Math.cos(a + 0.35) * 0.09, 0.32, 0.01 + Math.sin(a + 0.35) * 0.09];
    b.tri([0.02, 0.30, 0.01], p1, p2, '#ffffff', 0.052);
  }
  b.ell(0.02, 0.33, 0.01, 0.036, 0.024, 0.036, '#ffe278', undefined, 0.052);
  return b.geometry();
}

function buildMushroomGeo() {
  const b = new Batch(3106);
  const specs = [[0, 0, 0.16, 0.11], [0.15, 0.08, 0.11, 0.08], [-0.12, 0.09, 0.09, 0.065]];
  for (const [mx, mz, mh, mr] of specs) {
    b.tube(mx, mh * 0.5, mz, mr * 0.24, mh, mr * 0.18, '#e8dfc9', 5);
    b.ell(mx, mh + 0.015, mz, mr, mr * 0.58, mr, '#ffffff');
  }
  return b.geometry();
}

function buildFallenLogGeo() {
  const b = new Batch(3107);
  b.tube(0, 0.18, 0, 0.22, 1.75, 0.17, '#725039', 7, [0, 0, Math.PI * 0.5]);
  b.branch([0.35, 0.20, 0.04], [0.78, 0.44, 0.24], 0.08, 0.035, '#654632', 5);
  // 附着在倒木背脊的柔软青苔垫
  b.ell(-0.22, 0.35, 0.03, 0.42, 0.10, 0.22, '#5a8a4b');
  b.ell(0.28, 0.34, -0.02, 0.30, 0.09, 0.19, '#6c9d54');
  return b.geometry();
}

function buildFallenLeafGeo() {
  const b = new Batch(3108);
  const pts = [[-0.24, -0.14], [0.18, -0.18], [0.05, 0.16], [-0.20, 0.20], [0.26, 0.06]];
  for (let i = 0; i < pts.length; i++) {
    const [lx, lz] = pts[i];
    const ang = i * 1.3;
    const dx = Math.cos(ang) * 0.12, dz = Math.sin(ang) * 0.12;
    const px = -dz * 0.55, pz = dx * 0.55;
    b.tri([lx - dx, 0.018, lz - dz], [lx + px, 0.024, lz + pz], [lx + dx, 0.020, lz + dz], i % 2 ? '#ffffff' : '#e6dfd4');
    b.tri([lx - dx, 0.018, lz - dz], [lx + dx, 0.020, lz + dz], [lx - px, 0.022, lz - pz], '#dcd4c8');
  }
  return b.geometry();
}

function buildRootFlareGeo() {
  const b = new Batch(3109);
  b.branch([0, 0.22, 0], [0.58, 0.04, 0.16], 0.14, 0.055, '#6a4834', 5);
  b.branch([0.58, 0.04, 0.16], [1.05, -0.04, 0.04], 0.055, 0.022, '#5e402f', 4);
  b.ell(0.38, 0.08, 0.10, 0.18, 0.06, 0.14, '#5a8849');
  return b.geometry();
}

function buildReedGeo() {
  const b = new Batch(3110);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12;
    const h = 0.92 + (i % 3) * 0.28;
    const bend = 0.22 + (i % 2) * 0.12;
    b.tri([ox - 0.032, -0.12, oz], [ox + 0.032, -0.12, oz], [ox + Math.cos(a) * bend, h, oz + Math.sin(a) * bend], i % 2 ? '#ffffff' : '#d6e3cc', 0.095);
  }
  // 典雅棕色香蒲穗
  b.tube(0.05, 0.56, 0.04, 0.016, 1.15, 0.012, '#cfd8c2', 4, undefined, 0.055);
  b.tube(0.05, 1.04, 0.04, 0.042, 0.26, 0.042, '#7b4f34', 5, undefined, 0.085);
  return b.geometry();
}

function makeInstancedVegMaterial(park) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'veg-instanced-v1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.walkTime = park.time;
    const atmo = park.atmo;
    if (atmo) {
      shader.uniforms.atmoSunDir = atmo.sunDir;
      shader.uniforms.atmoSunColor = atmo.sunColor;
      shader.uniforms.atmoSkyColor = atmo.skyColor;
      shader.uniforms.atmoMistColor = atmo.mistColor;
      shader.uniforms.atmoCoolMist = atmo.coolMist;
      shader.uniforms.atmoMistStrength = atmo.mistStrength;
      shader.uniforms.atmoRimStrength = atmo.rimStrength;
      shader.uniforms.atmoSssStrength = atmo.sssStrength;
      shader.uniforms.atmoNight = atmo.night;
      shader.uniforms.atmoLampPos = atmo.lampPos;
      shader.uniforms.atmoLampCol = atmo.lampCol;
    }
    shader.vertexShader = 'varying vec3 vWorld; varying vec3 vWorldNormal; varying float vSway; uniform float walkTime; attribute float sway;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 instP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          instP = instanceMatrix * instP;
        #endif
        vec3 wp = (modelMatrix * instP).xyz;
        float breeze = sin(1.32 * walkTime + wp.x * 0.48 + wp.z * 0.24) + 0.42 * sin(0.88 * walkTime + wp.z * 0.42 + wp.y * 0.20);
        transformed.x += sway * breeze;
        transformed.z += sway * 0.48 * sin(1.55 * walkTime + wp.z * 0.56);
        vSway = sway;
        vec4 instFinal = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          instFinal = instanceMatrix * instFinal;
        #endif
        vWorld = (modelMatrix * instFinal).xyz;
        vec3 nLocal = objectNormal;
        #ifdef USE_INSTANCING
          nLocal = mat3(instanceMatrix) * nLocal;
        #endif
        vWorldNormal = normalize(mat3(modelMatrix) * nLocal);
      `);
    if (atmo) {
      shader.fragmentShader = `
        varying vec3 vWorld; varying vec3 vWorldNormal; varying float vSway;
        uniform vec3 atmoSunDir, atmoSunColor, atmoSkyColor, atmoMistColor, atmoCoolMist;
        uniform float atmoMistStrength, atmoRimStrength, atmoSssStrength, atmoNight;
        uniform vec4 atmoLampPos[6];
        uniform vec3 atmoLampCol[6];
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewDir = normalize(cameraPosition - vWorld);
        vec3 nrm = normalize(vWorldNormal) * (gl_FrontFacing ? 1. : -1.);
        float foliage = smoothstep(0., 0.025, vSway);
        float rim = pow(1. - clamp(dot(nrm, viewDir), 0., 1.), 2.6);
        float backSun = pow(clamp(dot(-viewDir, atmoSunDir), 0., 1.), 3.0);
        outgoingLight += mix(diffuseColor.rgb, atmoSunColor, 0.40) * atmoSunColor * backSun * (0.20 + 0.80 * foliage) * atmoSssStrength;
        outgoingLight += mix(atmoSkyColor, atmoSunColor, 0.35) * rim * atmoRimStrength * (0.35 + 0.65 * foliage);
        for (int li = 0; li < 6; li++) {
          vec4 lp = atmoLampPos[li];
          if (lp.w > 0.001) {
            vec3 lv = lp.xyz - vWorld;
            float d2 = dot(lv, lv);
            if (d2 < 144.) {
              float att = lp.w / (1. + 0.21 * d2 + 0.016 * d2 * d2);
              outgoingLight += diffuseColor.rgb * atmoLampCol[li] * att * (0.38 + 0.62 * max(0., dot(nrm, normalize(lv))));
            }
          }
        }
        float distCam = distance(cameraPosition, vWorld);
        float lowBand = exp(-max(0., vWorld.y + 0.45) * 0.27);
        float mistAmt = clamp((lowBand * smoothstep(10., 68., distCam) + smoothstep(22., 96., distCam) * 0.26) * atmoMistStrength, 0., 0.58);
        vec3 rayDir = normalize(vWorld - cameraPosition);
        float sunAlign = dot(rayDir, atmoSunDir);
        vec3 dualMist = mix(atmoCoolMist, atmoMistColor, smoothstep(-0.55, 0.55, sunAlign));
        outgoingLight = mix(outgoingLight, dualMist, mistAmt);
        #include <opaque_fragment>
      `);
    }
  };
  return mat;
}

function buildInstancedLayer(geo, mat, items, name, castShadow = false) {
  if (!items.length) return null;
  const mesh = new T.InstancedMesh(geo, mat, items.length);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.userData.shared = true; // 共享几何池由 VegetationLayer.dispose() 统一释放
  mesh.userData.ownMaterial = false;
  mesh.userData.noOcclude = true;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    _dummy.position.set(it.x, it.y, it.z);
    if (it.q) _dummy.quaternion.copy(it.q);
    else _dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    _dummy.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    _col.set(it.color);
    mesh.setColorAt(i, _col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export class VegetationLayer {
  constructor(park) {
    this.park = park;
    this.geos = {
      shrub: buildShrubGeo(),
      fern: buildFernGeo(),
      moss: buildMossGeo(),
      grass: buildGrassTuftGeo(),
      flower: buildFlowerGeo(),
      mushroom: buildMushroomGeo(),
      log: buildFallenLogGeo(),
      leaf: buildFallenLeafGeo(),
      root: buildRootFlareGeo(),
      reed: buildReedGeo()
    };
    this.mat = makeInstancedVegMaterial(park);
    this.chunks = new Map();
    this._chunkList = [];
    this._lastChunkInstances = 0;
    this._instancedGroups = 0;
    this._densityScale = 1;
    this._lastRawProfile = null;
    this._resolvedProfile = null;
  }

  _resolveProfile(qualityProfile) {
    const cur = this._resolvedProfile;
    if (qualityProfile && typeof qualityProfile === 'object') {
      if (qualityProfile === this._lastRawProfile && cur) return cur;
      const tier = qualityProfile.tier ?? this.park?.quality ?? 0;
      const dyn = qualityProfile.dynamicLevel ?? 0;
      const dist = qualityProfile.detailDistance;
      if (cur && cur.tier === tier && (cur.dynamicLevel ?? 0) === dyn && cur.detailDistance === dist &&
          cur.foliageDensity === (qualityProfile.foliageDensity ?? cur.foliageDensity) &&
          cur.undergrowthDensity === (qualityProfile.undergrowthDensity ?? cur.undergrowthDensity)) {
        this._lastRawProfile = qualityProfile;
        return cur;
      }
      this._lastRawProfile = qualityProfile;
      this._resolvedProfile = { ...defaultVegProfile(tier), ...qualityProfile };
      return this._resolvedProfile;
    }
    const tier = this.park?.quality ?? 0;
    if (cur && cur.tier === tier && !cur.dynamicLevel) return cur;
    this._resolvedProfile = defaultVegProfile(tier);
    return this._resolvedProfile;
  }

  populateChunk(parent, k, opts = {}) {
    if (!parent) return null;
    this.disposeChunk(parent);

    const season = opts.season ?? this.park?.season ?? 1;
    const light = opts.light ?? this.park?.light ?? 2;
    const total = opts.total ?? this.park?.total ?? 0;
    const prof = this._resolveProfile(opts.qualityProfile);
    const map = opts.map ?? this.park?.map ?? null;

    const fDens = clamp(prof.foliageDensity ?? 0.78, 0.2, 1.5);
    const uDens = clamp(prof.undergrowthDensity ?? 0.75, 0.2, 1.5);
    const winter = season === 4, autumn = season === 3, spring = season === 1;
    const evening = light >= 3;
    const start = k * tileLength;
    let rand = random(4201 + k * 797 + season * 19);

    const group = new T.Group();
    group.name = 'VegetationEcology_' + k;
    parent.add(group);

    // 季节色板
    const shrubPal = winter ? ['#8ea8b0', '#b7ced6', '#d8ebf2']
      : autumn ? ['#b8662a', '#d88c34', '#9e472d', '#7c6a38']
      : spring ? ['#5b9b56', '#76b362', '#f3b2c4', '#4d8750']
      : ['#3e844c', '#589c54', '#72ad58', '#2f6d46'];
    const fernPal = winter ? ['#7c969b', '#9cb4ba'] : autumn ? ['#9a6732', '#be8a3c', '#745e30'] : ['#3a7f46', '#569c52', '#73b45a'];
    const grassPal = winter ? ['#b9cad2', '#d2e2ea'] : autumn ? ['#b5853b', '#c89b48', '#8d6e35'] : spring ? ['#78b352', '#95c762', '#609a48'] : ['#559444', '#6ead50', '#407c3c'];
    const flowerPal = spring ? ['#ffb8ce', '#ffe47a', '#fff7e0', '#cfa8f2']
      : autumn ? ['#f4b644', '#e8783e', '#ffe088']
      : ['#fff6d8', '#ffd866', '#b89cf0', '#ffacc6'];
    const leafPal = spring ? ['#ffb7cf', '#ffd6e4', '#fff0f5']
      : autumn ? ['#d95c2e', '#eea438', '#c44628', '#f5cb52']
      : ['#88b658', '#6e9c4a', '#a8c866'];
    const reedPal = winter ? ['#bfb096', '#d2c8b4'] : autumn ? ['#b88d44', '#caa456'] : ['#5d8b44', '#76a452', '#4c793e'];

    const shrubs = [], ferns = [], mosses = [], grasses = [], flowers = [], mushrooms = [];
    const logs = [], leaves = [], roots = [], reeds = [], creviceGrass = [];

    // Layer 2: 中层季节性花灌木
    const shrubTarget = Math.round(28 * fDens);
    for (let i = 0; i < shrubTarget * 2 && shrubs.length < shrubTarget; i++) {
      const s = start + rand() * tileLength;
      const side = rand() < 0.5 ? -1 : 1;
      const u = 3.2 + Math.pow(rand(), 1.15) * 28;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 2.8)) continue;
      const y = macroTerrainY(x, z, total);
      const sc = 0.65 + rand() * 0.78;
      shrubs.push({
        x, y: y - 0.04, z, ry: rand() * TAU,
        sx: sc * (0.9 + rand() * 0.25), sy: sc * (0.8 + rand() * 0.3), sz: sc * (0.9 + rand() * 0.25),
        color: shrubPal[Math.floor(rand() * shrubPal.length)]
      });
    }

    // Layer 3: 林下蕨类簇与丝绒青苔垫（严格贴合地形坡面并下沉，零悬空）
    const fernOffsets = [[0.55, 0, 0], [-0.55, 0, 0], [0, 0, 0.55], [0, 0, -0.55]];
    const fernTarget = Math.round((winter ? 10 : 48) * uDens);
    for (let i = 0; i < fernTarget * 2 && ferns.length < fernTarget; i++) {
      const s = start + rand() * tileLength;
      const side = rand() < 0.5 ? -1 : 1;
      const u = 2.4 + Math.pow(rand(), 1.25) * 24;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 2.35)) continue;
      const ry = rand() * TAU, sc = 0.68 + rand() * 0.72;
      const fit = alignToSlope(x, z, ry, total, fernOffsets, sc, sc, sc, 0.04);
      ferns.push({
        x, y: fit.y, z, q: fit.q, s: sc,
        color: fernPal[Math.floor(rand() * fernPal.length)]
      });
    }
    const mossOffsets = [[0.50, 0, 0], [-0.50, 0, 0], [0, 0, 0.44], [0, 0, -0.44]];
    const mossTarget = Math.round(26 * uDens);
    for (let i = 0; i < mossTarget * 2 && mosses.length < mossTarget; i++) {
      const s = start + rand() * tileLength;
      const side = rand() < 0.5 ? -1 : 1;
      const u = 2.6 + rand() * 22;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 2.4)) continue;
      const ry = rand() * TAU;
      const sx = 0.7 + rand() * 0.85, sy = 0.75 + rand() * 0.5, sz = 0.7 + rand() * 0.85;
      const fit = alignToSlope(x, z, ry, total, mossOffsets, sx, sy, sz, 0.04);
      mosses.push({
        x, y: fit.y, z, q: fit.q, sx, sy, sz,
        color: winter ? '#9ab6ba' : autumn ? '#6d8444' : '#4a8544'
      });
    }

    // Layer 4: 摇曳草丛、野花与林间小蘑菇
    const grassTarget = Math.round((winter ? 28 : 115) * uDens);
    for (let i = 0; i < grassTarget * 2 && grasses.length < grassTarget; i++) {
      const s = start + rand() * tileLength;
      const side = rand() < 0.5 ? -1 : 1;
      const u = 2.3 + Math.pow(rand(), 1.15) * 26;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 2.28)) continue;
      const y = macroTerrainY(x, z, total);
      grasses.push({
        x, y: y - 0.02, z, ry: rand() * TAU,
        s: 0.75 + rand() * 0.75,
        color: grassPal[Math.floor(rand() * grassPal.length)]
      });
    }
    if (!winter) {
      const flowerTarget = Math.round((spring ? 58 : 38) * uDens);
      for (let i = 0; i < flowerTarget * 2 && flowers.length < flowerTarget; i++) {
        const s = start + rand() * tileLength;
        const side = rand() < 0.5 ? -1 : 1;
        const u = 2.4 + Math.pow(rand(), 1.35) * 20;
        const x = track(s) + side * u, z = -s;
        if (!isClearForEcology(x, z, total, 2.35)) continue;
        const y = macroTerrainY(x, z, total);
        flowers.push({
          x, y: y - 0.01, z, ry: rand() * TAU,
          s: 0.75 + rand() * 0.65,
          color: flowerPal[Math.floor(rand() * flowerPal.length)]
        });
      }
      const mushOffsets = [[0.15, 0, 0.08], [-0.12, 0, 0.09]];
      const mushTarget = Math.round(18 * uDens);
      for (let i = 0; i < mushTarget * 2 && mushrooms.length < mushTarget; i++) {
        const s = start + rand() * tileLength;
        const side = rand() < 0.5 ? -1 : 1;
        const u = 2.8 + Math.pow(rand(), 1.3) * 16;
        const x = track(s) + side * u, z = -s;
        if (!isClearForEcology(x, z, total, 2.5)) continue;
        const ry = rand() * TAU, sc = 0.78 + rand() * 0.55;
        const fit = alignToSlope(x, z, ry, total, mushOffsets, sc, sc, sc, 0.025);
        mushrooms.push({
          x, y: fit.y, z, q: fit.q, s: sc,
          color: evening ? (i % 2 ? '#8cfce0' : '#b2f0ff') : (i % 3 === 0 ? '#e37e4e' : '#f2dfc0')
        });
      }
    }

    // Layer 5: 落叶/落瓣层、苔藓倒木（沿主轴双端精准贴坡+下沉，零悬空）与工作树裸露树根
    rand = random(7027 + k * 8367);
    const logCount = Math.max(1, Math.round(5 * fDens));
    for (let i = 0; i < logCount * 3 && logs.length < logCount; i++) {
      const s = start + 3 + rand() * (tileLength - 6);
      const side = rand() < 0.5 ? -1 : 1;
      const u = 5.5 + rand() * 20;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 4.5)) continue;
      const ry = rand() * TAU, sc = 0.85 + rand() * 0.55;
      const halfSpan = 0.85 * sc;
      const dx = Math.cos(ry) * halfSpan, dz = -Math.sin(ry) * halfSpan;
      const yA = macroTerrainY(x - dx, z - dz, total);
      const yB = macroTerrainY(x + dx, z + dz, total);
      const yC = macroTerrainY(x, z, total);
      if (Math.abs(yB - yA) > 0.85) continue; // 避开极端陡崖，保持倒木自然贴地
      const roll = Math.atan2(yB - yA, 2 * halfSpan);
      _qYaw.setFromAxisAngle(_up, ry);
      _qRoll.setFromAxisAngle(_axisZ, roll);
      const q = _qYaw.clone().multiply(_qRoll);
      const logY = Math.min(yC, 0.5 * (yA + yB)) - 0.09;
      logs.push({
        x, y: logY, z, q, s: sc,
        color: winter ? '#c8d6de' : '#ffffff'
      });
    }
    if (!winter) {
      const leafCount = Math.round((autumn ? 56 : spring ? 40 : 22) * uDens);
      for (let i = 0; i < leafCount; i++) {
        const s = start + rand() * tileLength;
        const side = rand() < 0.5 ? -1 : 1;
        const u = 2.3 + Math.pow(rand(), 1.2) * 22;
        const x = track(s) + side * u, z = -s;
        if (!isClearForEcology(x, z, total, 2.25)) continue;
        const y = macroTerrainY(x, z, total);
        leaves.push({
          x, y: y + 0.005, z, ry: rand() * TAU,
          s: 0.8 + rand() * 0.85,
          color: leafPal[Math.floor(rand() * leafPal.length)]
        });
      }
    }
    const section = map?.chunks?.get?.(k);
    if (section?.trees?.length) {
      const rootOffsets = [[0.95, -0.04, 0.04], [0.55, 0.04, 0.14]];
      const maxRoots = Math.min(section.trees.length, Math.round(18 * fDens));
      for (let i = 0; i < maxRoots; i++) {
        const tree = section.trees[i];
        const a = tree.angle + 0.7;
        const rx = tree.x + Math.cos(a) * 0.35, rz = tree.z + Math.sin(a) * 0.35;
        if (!isClearForEcology(rx, rz, total, 2.35)) continue;
        const sc = 0.72 * (tree.scale || 1);
        const fit = alignToSlope(rx, rz, a, total, rootOffsets, sc, sc, sc, 0.05);
        roots.push({
          treeId: tree.id,
          x: rx, y: fit.y, z: rz, q: fit.q, s: sc,
          color: winter ? '#bccad2' : '#ffffff'
        });
      }
    }

    // Layer 6: 山坡岩缝草簇（沿山谷陡坡与岩缘生长）
    const creviceCount = Math.round(28 * uDens);
    for (let i = 0; i < creviceCount; i++) {
      const s = start + rand() * tileLength;
      const side = rand() < 0.5 ? -1 : 1;
      const u = 9.5 + rand() * 24;
      const x = track(s) + side * u, z = -s;
      if (!isClearForEcology(x, z, total, 3.0)) continue;
      const y = macroTerrainY(x, z, total);
      const slope = Math.abs(macroTerrainY(x + 0.8, z, total) - y);
      if (slope < 0.10 && rand() < 0.45) continue;
      creviceGrass.push({
        x, y: y - 0.02, z, rx: (rand() - 0.5) * 0.22, ry: rand() * TAU, rz: (rand() - 0.5) * 0.22,
        s: 0.62 + rand() * 0.55,
        color: winter ? '#afc2cb' : autumn ? '#a48640' : '#4a8b52'
      });
    }

    // Layer 7: 溪畔、飞瀑、湖岸与水镜外缘摇曳芦苇与香蒲（按 |terrain - waterY| < 0.45 筛出真实浅水岸，零深埋/零桥面侵入）
    const reedBudget = Math.round(40 * fDens);
    if (k === 0 && total >= 50) {
      const bridgeX = track(21);
      let creekPlaced = 0;
      for (let i = 0; i < reedBudget * 3 && creekPlaced < reedBudget; i++) {
        const x = -34 + (i / Math.max(1, reedBudget * 3 - 1)) * 68 + (rand() - 0.5) * 1.2;
        if (Math.abs(x - bridgeX) < 4.4 || (x >= -3.0 && x <= 4.0)) continue;
        if (Math.hypot(x - 17.25, -riverS(x) + 22.2) < 4.8) continue; // 避开飞瀑拱桥
        const side = i % 2 === 0 ? 1 : -1;
        const z = -riverS(x) + side * (2.25 + rand() * 0.95);
        const rs = -z;
        if (rs >= 14.0 && rs <= 28.0 && Math.abs(x - track(rs)) < 4.2) continue;
        if (Math.hypot(x + 38.5, z + 29.8) < 8.6) continue; // 严守水镜池边界
        if (Math.abs(x - track(rs)) < 3.2) continue;
        if (nearGroundSanctuary(x, z)) continue; // 严禁在观星台等高台裙坡内生成芦苇
        const gy = sanctuaryFloorY(x, z, total);
        if (Math.abs(gy - streamY) >= 0.36) continue;
        reeds.push({
          x, y: Math.min(gy - 0.05, streamY - 0.04), z, ry: rand() * TAU,
          s: 0.72 + rand() * 0.55,
          color: reedPal[Math.floor(rand() * reedPal.length)]
        });
        creekPlaced++;
      }
      // 绯樱水镜池外缘芦苇（严格 r = 8.05..8.85，在 7.8m 石沿之外且避开东岸步石入口！）
      const mirrorReeds = Math.round(14 * fDens);
      for (let i = 0; i < mirrorReeds; i++) {
        const a = 0.48 + (i / Math.max(1, mirrorReeds)) * (TAU - 0.96); // 避开 a ≈ 0 东岸入口
        const rr = 8.12 + rand() * 0.68;
        const x = -38.5 + Math.cos(a) * rr, z = -29.8 + Math.sin(a) * rr;
        const y = sanctuaryGroundY(x, z, total);
        reeds.push({
          x, y: y - 0.05, z, ry: rand() * TAU,
          s: 0.65 + rand() * 0.42,
          color: reedPal[Math.floor(rand() * reedPal.length)]
        });
      }
    }
    if (k === 1 && total >= 365) {
      const lakeReeds = Math.round(28 * fDens);
      let lakePlaced = 0;
      for (let i = 0; i < lakeReeds * 4 && lakePlaced < lakeReeds; i++) {
        const a = rand() * TAU;
        const radScale = 0.94 + rand() * 0.09;
        const x = -29 + Math.cos(a) * (16.0 * radScale);
        const z = -55 + Math.sin(a) * (16.5 * radScale);
        if (x > -23.5 && Math.abs(z + 55) < 4.5) continue; // 避开栈桥观景台
        if (nearGroundSanctuary(x, z)) continue;
        const gy = sanctuaryFloorY(x, z, total);
        if (Math.abs(gy - lakeY) >= 0.38) continue;
        reeds.push({
          x, y: Math.min(gy - 0.05, lakeY - 0.04), z, ry: rand() * TAU,
          s: 0.78 + rand() * 0.58,
          color: reedPal[Math.floor(rand() * reedPal.length)]
        });
        lakePlaced++;
      }
    }

    const rootMesh = buildInstancedLayer(this.geos.root, this.mat, roots, 'VegL5_ExposedRoots', false);
    let rootByTreeId = null;
    if (rootMesh && roots.length) {
      rootByTreeId = new Map();
      for (let i = 0; i < roots.length; i++) {
        rootMesh.getMatrixAt(i, _rootMat);
        rootByTreeId.set(roots[i].treeId, {
          idx: i,
          baseElements: new Float32Array(_rootMat.elements),
          visible: true,
          scaleMul: 1
        });
      }
    }

    const castShadow = prof.tier >= 2;
    const meshes = [
      buildInstancedLayer(this.geos.shrub, this.mat, shrubs, 'VegL2_Shrubs', castShadow),
      buildInstancedLayer(this.geos.fern, this.mat, ferns, 'VegL3_Ferns', false),
      buildInstancedLayer(this.geos.moss, this.mat, mosses, 'VegL3_Moss', false),
      buildInstancedLayer(this.geos.grass, this.mat, grasses, 'VegL4_Grass', false),
      buildInstancedLayer(this.geos.flower, this.mat, flowers, 'VegL4_Flowers', false),
      buildInstancedLayer(this.geos.mushroom, this.mat, mushrooms, 'VegL4_Mushrooms', false),
      buildInstancedLayer(this.geos.log, this.mat, logs, 'VegL5_FallenLogs', castShadow),
      buildInstancedLayer(this.geos.leaf, this.mat, leaves, 'VegL5_FallenLeaves', false),
      rootMesh,
      buildInstancedLayer(this.geos.grass, this.mat, creviceGrass, 'VegL6_RockCrevice', false),
      buildInstancedLayer(this.geos.reed, this.mat, reeds, 'VegL7_RiversideReeds', false)
    ].filter(Boolean);

    let totalInst = 0;
    for (const m of meshes) {
      m.userData.baseCount = m.count;
      totalInst += m.count;
      group.add(m);
    }

    const entry = { parent, k, group, meshes, instances: totalInst, rootMesh, rootByTreeId };
    this.chunks.set(parent, entry);
    this._chunkList.push(entry);
    this._lastChunkInstances = totalInst;
    this._recountGroups();
    return group;
  }

  _recountGroups() {
    let n = 0;
    for (let i = 0; i < this._chunkList.length; i++) n += this._chunkList[i].meshes.length;
    this._instancedGroups = n;
  }

  update(t = 0, dt = 0.016, state = _emptyState) {
    const prof = state.qualityProfile ? this._resolveProfile(state.qualityProfile) : null;
    const z = state.z ?? this.park?.z ?? 0;
    const detailDist = prof?.detailDistance ?? (this.park?.quality === 1 ? 26 : this.park?.quality >= 2 ? 74 : 45);
    const dynMul = prof && prof.dynamicLevel >= 3 ? (prof.dynamicLevel >= 5 ? 0.55 : 0.68) : 1.0;
    const hideAir = !!this.park?.skyPlace || (this.park?.flight?.air > 0.65);
    const rescale = Math.abs(this._densityScale - dynMul) > 0.01;
    const list = this._chunkList;

    for (let i = list.length - 1; i >= 0; i--) {
      const entry = list[i];
      if (!entry.parent.parent) {
        this.disposeChunk(entry.parent);
        continue;
      }
      const gap = Math.abs((entry.k + 0.5) * tileLength + z) - tileLength * 0.5;
      entry.group.visible = !hideAir && gap < detailDist;
      if (rescale) {
        const meshes = entry.meshes;
        for (let j = 0; j < meshes.length; j++) {
          const m = meshes[j];
          m.count = Math.max(1, Math.round((m.userData.baseCount || m.count) * dynMul));
        }
      }
    }
    this._densityScale = dynMul;
  }

  // 按单棵工作树控制裸露根部装饰可见性与缩放（幼苗无粗壮成年根，未来树完全隐藏，零堆分配）
  setTreeRootState(parent, treeId, visible, scaleMul = 1) {
    const entry = this.chunks.get(parent);
    if (!entry || !entry.rootMesh || !entry.rootByTreeId) return false;
    const rec = entry.rootByTreeId.get(treeId);
    if (!rec) return false;
    const nextVis = !!visible;
    const nextScale = nextVis ? (Number.isFinite(scaleMul) ? scaleMul : 1) : 0;
    if (rec.visible === nextVis && Math.abs(rec.scaleMul - nextScale) < 1e-4) return false;
    rec.visible = nextVis;
    rec.scaleMul = nextScale;
    if (!nextVis) {
      entry.rootMesh.setMatrixAt(rec.idx, _zeroRootMat);
    } else if (Math.abs(nextScale - 1) < 1e-4) {
      _rootMat.fromArray(rec.baseElements);
      entry.rootMesh.setMatrixAt(rec.idx, _rootMat);
    } else {
      _rootMat.fromArray(rec.baseElements);
      _rootMat.decompose(_rootPos, _rootQuat, _rootScale);
      _rootScale.multiplyScalar(nextScale);
      _rootMat.compose(_rootPos, _rootQuat, _rootScale);
      entry.rootMesh.setMatrixAt(rec.idx, _rootMat);
    }
    entry.rootMesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  disposeChunk(parent) {
    const entry = this.chunks.get(parent);
    if (!entry) return;
    disposeGroup(entry.group);
    this.chunks.delete(parent);
    const idx = this._chunkList.indexOf(entry);
    if (idx >= 0) this._chunkList.splice(idx, 1);
    this._recountGroups();
  }

  getStats() {
    let totalInstances = 0;
    for (const entry of this.chunks.values()) totalInstances += entry.instances;
    return {
      layersActive: 7, // Layer 1 (work trees) + Layers 2..7 (instanced ecology)
      instancedGroups: this._instancedGroups,
      chunkCount: this.chunks.size,
      lastChunkInstances: this._lastChunkInstances,
      totalInstances
    };
  }

  dispose() {
    for (const parent of [...this.chunks.keys()]) this.disposeChunk(parent);
    for (const g of Object.values(this.geos)) g.dispose();
    this.geos = {};
    this.mat?.dispose();
    this.mat = null;
  }
}
