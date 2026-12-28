// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {clamp, mix, smooth, random, track, terrain, riverS, lakeRadius, streamY, lakeY, tileLength} from './atlas.js';
import {Batch, TAU, rgb, tint, tone, disposeGroup} from './geometry.js';
import {walkableOverride} from './sanctuaries.js';
import {isOpenWorldWater, openWorldWalkableOverride, coastShoreX, OCEAN_Y, WETLAND_Y, HOTSPRING_WATER_Y} from './openworld.js';

// v1.26.0.0 灵动活水系统：
// - 硬不变量守恒 R11/T11：绯樱水镜水面 CircleGeometry(7.12) + userData.surface='mirror-water'，
//   全部水下鹅卵石、摇曳水草与游动锦鲤严格位于 WATER_Y 之下；冬季岸冰严格位于阻塞外环 (r >= 6.22) 并避开东岸步石！
// - 游动锦鲤（红白/黄金/三色多段摆尾，水镜池 + 飞瀑潭 + 湖畔栈桥下优雅游弋，偶有近表起涟）
// - 风动细涟、雨滴同心圆涟漪、旅人涉浅水花与飞行掠水尾浪（干地与木桥绝对零水花！）
// - 飞瀑上升水雾羽流与翻涌泡沫环
// - 随水漂流的春樱花瓣与秋枫银杏落叶（Points 叶片 SDF，零干扰 R11 射线）
// - 冬季岸缘半透明冰棚与细冰裂纹

const MIRROR_CX = -38.5;
const MIRROR_CZ = -29.8;
const MIRROR_WATER_OFFSET = 0.065; // 与 realms.js 的 WATER_Y 精确对齐
const FALL_CX = 21.5;
const FALL_CZ = -22.2;
const LAKE_CX = -29.0;
const LAKE_CZ = -55.0;

const _dummy = new T.Object3D();
const _col = new T.Color();
const _emptyState = Object.freeze({});
const _koiPos = { x: 0, z: 0 };
const _koiNext = { x: 0, z: 0 };
const MIRROR_MIN_A = 0.78;
const MIRROR_MAX_A = TAU - 0.56;
const MIRROR_MID_A = 0.5 * (MIRROR_MIN_A + MIRROR_MAX_A);
const MIRROR_HALF_A = 0.5 * (MIRROR_MAX_A - MIRROR_MIN_A);
const MIRROR_STONES = new Float64Array(20);
for (let si = 0; si < 10; si++) {
  const su = (si + 0.5) / 10;
  MIRROR_STONES[si * 2] = MIRROR_CX + mix(7.2, 2.0, su);
  MIRROR_STONES[si * 2 + 1] = MIRROR_CZ + Math.sin(su * Math.PI) * 1.15;
}

function sampleKoiXZ(k, theta, out) {
  if (k.pool === 'mirror') {
    const a = MIRROR_MID_A + MIRROR_HALF_A * Math.sin(theta);
    const r = clamp(k.mirrorMidR + k.mirrorAmpR * Math.cos(theta), 2.88, 6.12);
    let px = k.cx + Math.cos(a) * r;
    let pz = k.cz + Math.sin(a) * r;
    for (let si = 0; si < 20; si += 2) {
      const dx = px - MIRROR_STONES[si], dz = pz - MIRROR_STONES[si + 1];
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.9216 && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = (0.96 - d) / d;
        px += dx * push; pz += dz * push;
      }
    }
    const ox = px - k.cx, oz = pz - k.cz;
    const dc2 = ox * ox + oz * oz;
    if (dc2 < 7.1824 && dc2 > 1e-8) {
      const s = 2.68 / Math.sqrt(dc2);
      px = k.cx + ox * s;
      pz = k.cz + oz * s;
    } else if (dc2 > 41.2164) {
      const s = 6.42 / Math.sqrt(dc2);
      px = k.cx + ox * s;
      pz = k.cz + oz * s;
    }
    out.x = px; out.z = pz;
    return;
  }
  const amp = k.pool === 'waterfall' ? 0.08 : 0.14;
  const rMod = 1 + amp * Math.sin(theta * k.wobbleFreq);
  out.x = k.cx + Math.cos(theta) * k.radiusA * rMod;
  out.z = k.cz + Math.sin(theta) * k.radiusB * rMod;
}

function defaultWaterProfile(tier = 0) {
  if (tier === 1) {
    return {
      tier: 1, underwaterDetail: false, koiCount: 0, waterRipples: false,
      waterfallMist: false, driftingLeaves: false, winterIce: false
    };
  }
  if (tier === 2) {
    return {
      tier: 2, underwaterDetail: true, koiCount: 10, waterRipples: true,
      waterfallMist: true, driftingLeaves: true, winterIce: true
    };
  }
  if (tier === 3) {
    return {
      tier: 3, underwaterDetail: true, koiCount: 14, waterRipples: true,
      waterfallMist: true, driftingLeaves: true, winterIce: true
    };
  }
  return {
    tier: 0, underwaterDetail: true, koiCount: 6, waterRipples: true,
    waterfallMist: true, driftingLeaves: true, winterIce: true
  };
}

function buildPebbleGeo() {
  const b = new Batch(5101);
  b.ell(0, 0.03, 0, 0.22, 0.085, 0.17, '#ffffff', [0, 0.2, 0]);
  return b.geometry();
}

function buildAquaticPlantGeo() {
  const b = new Batch(5102);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const ox = Math.cos(a) * 0.04, oz = Math.sin(a) * 0.04;
    const h = 0.26 + (i % 3) * 0.06;
    const leanX = Math.cos(a) * 0.08, leanZ = Math.sin(a) * 0.08;
    b.tri([ox - 0.028, 0, oz], [ox + 0.028, 0, oz], [ox + leanX, h, oz + leanZ], i % 2 ? '#ffffff' : '#cfe6d2', 0.065);
  }
  return b.geometry();
}

function buildKoiGeo(variant = 0) {
  const b = new Batch(5200 + variant * 17);
  // 4 种典雅锦鲤花纹：红白(Kohaku)、黄金(Yamabuki)、大正三色(Sanke)、秋翠(Shusui)
  const schemes = [
    { body: '#fffcf6', mark: '#ff4924', fin: '#ffecdc', accent: '#ff7048' },
    { body: '#ffd848', mark: '#f59c1e', fin: '#fff3b0', accent: '#ffec84' },
    { body: '#ffffff', mark: '#f03b22', fin: '#f5efe6', accent: '#24282c' },
    { body: '#e4f2fa', mark: '#ff6642', fin: '#f2f9fc', accent: '#4d708a' }
  ];
  const sc = schemes[variant % schemes.length];
  // 沿 +Z 为游动前进方向：头 (+0.26) -> 躯干 (+0.04) -> 尾柄 (-0.22) -> 舒展双叉尾鳍 (-0.42)
  b.ell(0, 0, 0.16, 0.078, 0.068, 0.13, sc.body);
  b.ell(0, 0.014, 0.01, 0.086, 0.074, 0.16, sc.mark);
  b.ell(0, 0.008, -0.14, 0.056, 0.054, 0.13, variant === 2 ? sc.accent : sc.body);
  b.ell(0, 0.002, -0.25, 0.032, 0.036, 0.09, sc.mark);
  // 背鳍
  b.tri([0, 0.07, 0.08], [0, 0.07, -0.10], [0, 0.14, -0.05], sc.fin);
  // 两侧舒展胸鳍
  for (const side of [-1, 1]) {
    b.tri([side * 0.07, -0.01, 0.11], [side * 0.21, -0.02, 0.02], [side * 0.08, -0.02, -0.01], sc.fin);
  }
  // 飘逸尾鳍双叶
  b.tri([0, 0, -0.27], [0, 0.095, -0.44], [0, 0.01, -0.38], sc.fin);
  b.tri([0, 0, -0.27], [0, -0.01, -0.38], [0, -0.085, -0.43], sc.fin);
  // 明亮黑眼点
  for (const side of [-1, 1]) b.ell(side * 0.058, 0.024, 0.23, 0.016, 0.016, 0.016, '#1a2228');
  return b.geometry();
}

function makeKoiMaterial(park) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'koi-swim-v1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.walkTime = park.time;
    shader.vertexShader = 'uniform float walkTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      // 头部保持稳定，向尾部逐段递增 S 形游动摆尾
      float tailWeight = clamp((0.18 - position.z) / 0.62, 0., 1.);
      vec3 worldO = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
      float phase = walkTime * 5.6 + worldO.x * 1.3 + worldO.z * 0.9;
      transformed.x += sin(phase - position.z * 8.5) * tailWeight * tailWeight * 0.105;
    `);
  };
  return mat;
}

function makeAquaticPlantMaterial(park) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'aquatic-sway-v1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.walkTime = park.time;
    shader.vertexShader = 'uniform float walkTime; attribute float sway;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec4 ip = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        ip = instanceMatrix * ip;
      #endif
      vec3 wp = (modelMatrix * ip).xyz;
      transformed.x += sway * (0.65 + 0.55 * sin(walkTime * 1.45 + wp.x * 0.9 + wp.z * 0.7));
      transformed.z += sway * 0.45 * cos(walkTime * 1.15 + wp.z * 0.8);
    `);
  };
  return mat;
}

export function makeIceShelfMaterial(park) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    customProgramCacheKey: () => 'water-ice-shelf-v1',
    uniforms: {
      sunDir: park.atmo ? park.atmo.sunDir : { value: new T.Vector3(0.4, 0.5, -0.7).normalize() },
      night: park.atmo ? park.atmo.night : { value: 0 },
      baseCol: { value: rgb('#d8eef8') },
      crackCol: { value: rgb('#8db5ca') }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 sunDir, baseCol, crackCol;
      uniform float night;
      varying vec2 vUv;
      varying vec3 vWorld;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3. - 2. * u);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      void main(){
        // vUv.y = 0 靠岸（较厚磨砂白雪霜），vUv.y = 1 靠水心（半透明锯齿冰舌）
        float jagged = noise(vec2(vUv.x * 18., vWorld.x * 0.6)) * 0.24;
        float shelfMask = 1. - smoothstep(0.68, 0.94, vUv.y + jagged);
        if (shelfMask < 0.04) discard;
        // 细腻冰裂纹网络
        float c1 = abs(noise(vWorld.xz * 2.8) - 0.5);
        float c2 = abs(noise(vWorld.xz * 6.2 + 4.3) - 0.5);
        float cracks = (1. - smoothstep(0.012, 0.042, c1)) * 0.6 + (1. - smoothstep(0.008, 0.032, c2)) * 0.4;
        vec3 V = normalize(cameraPosition - vWorld);
        float sheen = pow(max(0., dot(reflect(-V, vec3(0., 1., 0.)), normalize(sunDir))), 24.) * (1. - night * 0.6);
        vec3 col = mix(baseCol, crackCol, clamp(cracks * 0.55 + vUv.y * 0.28, 0., 1.));
        col = mix(col, vec3(0.95, 0.98, 1.0), smoothstep(0.28, 0.0, vUv.y) * 0.55) + vec3(0.9, 0.96, 1.0) * sheen * 0.45;
        col *= mix(1.0, 0.54, night);
        float alpha = shelfMask * mix(0.84, 0.42, vUv.y);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function buildIceRibbonGeo(samples) {
  // samples: array of { outer:[x,y,z], inner:[x,y,z], u }
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    verts.push(...s.outer, ...s.inner);
    uvs.push(s.u, 0, s.u, 1);
    if (i < samples.length - 1) {
      idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export class LivingWaterSystem {
  constructor(park) {
    this.park = park;
    this.root = new T.Group();
    this.root.name = 'LivingWaterSystem';
    if (park?.scene) park.scene.add(this.root);

    this.season = 1;
    this.light = 2;
    this.weather = 0;
    this.total = park?.total || 0;
    this.qualityProfile = defaultWaterProfile(park?.quality ?? 0);

    // 共享几何与材质池
    this.pebbleGeo = buildPebbleGeo();
    this.plantGeo = buildAquaticPlantGeo();
    this.koiGeos = [0, 1, 2, 3].map(v => buildKoiGeo(v));
    this.pebbleMat = new T.MeshLambertMaterial({ vertexColors: true });
    this.plantMat = makeAquaticPlantMaterial(park);
    this.koiMat = makeKoiMaterial(park);

    // 实时动态水波与溅水粒子状态
    this.koiList = [];
    this.wakes = []; // { x, z, t, strength, kind }
    this.splashes = []; // { pts, pos, vel, mat, age, life }
    this.drifting = null;
    this.waterfallMist = null;
    this.waterfallFoam = null;
    this.hotSpringSteam = null;
    this.coastalSurfMist = null;
    this.wetlandShimmer = null;
    this.chunks = new Map();
    this._lastWakeKind = null;
    this._wadeCooldown = 0;
    this._rainRippleTimer = 0;
    this._iceCount = 0;
    this._underwaterCount = 0;
    this._lastRawProfile = null;
    this._resolvedProfile = this.qualityProfile;
    this._pruneTick = 0;
  }

  _resolveProfile(qualityProfile) {
    const cur = this._resolvedProfile || this.qualityProfile;
    if (qualityProfile && typeof qualityProfile === 'object') {
      if (qualityProfile === this._lastRawProfile && cur) return cur;
      const tier = qualityProfile.tier ?? this.park?.quality ?? 0;
      if (cur && cur.tier === tier &&
          cur.waterRipples === (qualityProfile.waterRipples ?? cur.waterRipples) &&
          cur.underwaterDetail === (qualityProfile.underwaterDetail ?? cur.underwaterDetail) &&
          cur.koiCount === (qualityProfile.koiCount ?? cur.koiCount) &&
          cur.waterfallMist === (qualityProfile.waterfallMist ?? cur.waterfallMist) &&
          cur.driftingLeaves === (qualityProfile.driftingLeaves ?? cur.driftingLeaves) &&
          cur.winterIce === (qualityProfile.winterIce ?? cur.winterIce)) {
        this._lastRawProfile = qualityProfile;
        return cur;
      }
      this._lastRawProfile = qualityProfile;
      this._resolvedProfile = { ...defaultWaterProfile(tier), ...qualityProfile };
      return this._resolvedProfile;
    }
    const tier = this.park?.quality ?? 0;
    if (cur && cur.tier === tier) return cur;
    this._lastRawProfile = null;
    this._resolvedProfile = defaultWaterProfile(tier);
    return this._resolvedProfile;
  }

  _mirrorWaterY(total = this.total) {
    return terrain(MIRROR_CX, MIRROR_CZ, total) + 0.08 + MIRROR_WATER_OFFSET;
  }

  _clearGlobal() {
    while (this.root.children.length) disposeGroup(this.root.children[0]);
    this.koiList = [];
    for (const s of this.splashes) {
      s.pts.removeFromParent();
      s.pts.geometry.dispose();
      s.mat.dispose();
    }
    this.splashes = [];
    this.drifting = null;
    this.waterfallMist = null;
    this.waterfallFoam = null;
    this.hotSpringSteam = null;
    this.coastalSurfMist = null;
    this.wetlandShimmer = null;
  }

  buildGlobal(opts = {}) {
    this.season = opts.season ?? this.park?.season ?? 1;
    this.light = opts.light ?? this.park?.light ?? 2;
    this.weather = clamp(Math.round(opts.weather ?? this.park?.weatherChoice ?? 0), 0, 5);
    this.total = opts.total ?? this.park?.total ?? 0;
    this.qualityProfile = this._resolveProfile(opts.qualityProfile);

    this._clearGlobal();
    const prof = this.qualityProfile;

    // 1. 游动锦鲤（水镜池 + 飞瀑潭 + 湖畔浅湾），全部严格保持在水面以下！
    const wantKoi = clamp(Math.round(prof.koiCount ?? 6), 0, 18);
    if (wantKoi > 0) {
      this._buildKoi(wantKoi);
    }

    // 2. 漂浮春樱花瓣与秋枫银杏落叶（Points 自定义着色器，零干扰 R11！）
    if (prof.driftingLeaves && this.season !== 4) {
      this._buildDriftingLeaves(prof.tier);
    }

    // 3. 飞瀑上升水雾羽流与翻涌泡沫环
    if (prof.waterfallMist) {
      this._buildWaterfallEffects(prof.tier);
    }

    // 4. v1.28 开放世界活水特效：雪山温泉常年袅袅暖雾（冬季绝不结冰）、海滨浪沫水雾与湿地荷塘波光
    this._buildHotSpringSteam(prof.tier);
    if (prof.tier !== 1) {
      this._buildCoastalSurfMist(prof.tier);
      this._buildWetlandShimmer(prof.tier);
    }

    this._syncWaterUniforms();
  }

  _buildHotSpringSteam(tier) {
    // 雪山温泉 (57.8, 12.58, -159.2) 常年暖水不结冰，持续袅袅上升温润热雾（冬日更浓郁）
    const count = tier === 1 ? 16 : tier >= 3 ? 52 : tier === 2 ? 40 : 28;
    const rnd = random(5811 + count * 17);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 3.1;
      pos[i * 3] = 57.8 + Math.cos(a) * rr;
      pos[i * 3 + 1] = HOTSPRING_WATER_Y + 0.12;
      pos[i * 3 + 2] = -159.2 + Math.sin(a) * rr;
      seed[i * 2] = rnd();
      seed[i * 2 + 1] = 0.65 + rnd() * 0.65;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 2));
    const night = this.light === 4, dusk = this.light === 3, winter = this.season === 4;
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      customProgramCacheKey: () => 'water-hotspring-steam-v1',
      uniforms: {
        clock: this.park.time,
        softMode: { value: 0 },
        density: { value: winter ? 0.34 : 0.26 },
        tint: { value: rgb(night ? '#c8e4f4' : dusk ? '#ffecd6' : '#f7fdfe') }
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float clock, softMode, density;
        varying float vA;
        void main() {
          float t = clock * (1. - softMode);
          float u = fract(aSeed.x + t * 0.16 * aSeed.y);
          vec3 p = position;
          p.y += u * 3.8;
          p.x += sin(t * 0.48 + aSeed.x * 9.0 + u * 3.0) * (0.35 + u * 0.65);
          p.z += cos(t * 0.42 + aSeed.x * 7.0 - u * 2.5) * (0.30 + u * 0.55);
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          vA = sin(u * 3.14159) * density * (1. - smoothstep(42., 160., -mv.z));
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((78. + u * 68.) / max(1., -mv.z), 6., 44.);
        }`,
      fragmentShader: `
        uniform vec3 tint; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.;
          if (d > 1.) discard;
          float a = pow(1. - d, 2.4) * vA;
          if (a < 0.004) discard;
          gl_FragColor = vec4(tint, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const pts = new T.Points(geo, mat);
    pts.name = 'HotSpringSteamPlumes';
    pts.userData.ownMaterial = true;
    pts.userData.noOcclude = true;
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    this.root.add(pts);
    this.hotSpringSteam = { pts, mat };
  }

  _buildCoastalSurfMist(tier) {
    // 海滨小镇弧形海岸线轻柔海沫水雾（随海浪起伏飘散）
    const count = tier >= 3 ? 42 : tier === 2 ? 32 : 22;
    const rnd = random(5833 + count * 13);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const z = mix(12, 62, rnd());
      const x = coastShoreX(z) + 3.6 + rnd() * 3.4;
      pos[i * 3] = x;
      pos[i * 3 + 1] = OCEAN_Y + 0.14;
      pos[i * 3 + 2] = z;
      seed[i * 2] = rnd();
      seed[i * 2 + 1] = 0.7 + rnd() * 0.6;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 2));
    const night = this.light === 4, dusk = this.light === 3;
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      customProgramCacheKey: () => 'water-coastal-surf-v1',
      uniforms: {
        clock: this.park.time,
        softMode: { value: 0 },
        tint: { value: rgb(night ? '#a4c6dc' : dusk ? '#ffe4ca' : '#f2fbff') }
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float clock, softMode;
        varying float vA;
        void main() {
          float t = clock * (1. - softMode);
          float u = fract(aSeed.x + t * 0.24 * aSeed.y);
          vec3 p = position;
          p.x -= u * 2.2;
          p.y += sin(u * 3.14159) * 1.15;
          p.z += sin(t * 0.5 + aSeed.x * 8.) * 0.45;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          vA = sin(u * 3.14159) * 0.22 * (1. - smoothstep(32., 120., -mv.z));
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((62. + u * 42.) / max(1., -mv.z), 5., 34.);
        }`,
      fragmentShader: `
        uniform vec3 tint; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.;
          if (d > 1.) discard;
          float a = pow(1. - d, 2.5) * vA;
          if (a < 0.004) discard;
          gl_FragColor = vec4(tint, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const pts = new T.Points(geo, mat);
    pts.name = 'CoastalSurfMist';
    pts.userData.ownMaterial = true;
    pts.userData.noOcclude = true;
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    this.root.add(pts);
    this.coastalSurfMist = { pts, mat };
  }

  _buildWetlandShimmer(tier) {
    // 萤火湿地荷塘平静水波与莲叶柔光涟漪点缀
    const count = tier >= 3 ? 34 : tier === 2 ? 26 : 18;
    const rnd = random(5857 + count * 19);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU, rr = 0.12 + Math.sqrt(rnd()) * 0.80;
      pos[i * 3] = -38.0 + Math.cos(a) * 22.0 * rr;
      pos[i * 3 + 1] = WETLAND_Y + 0.025;
      pos[i * 3 + 2] = 62.0 + Math.sin(a) * 16.0 * rr;
      seed[i] = rnd() * TAU;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    const night = this.light === 4, dusk = this.light === 3;
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      customProgramCacheKey: () => 'water-wetland-shimmer-v1',
      uniforms: {
        clock: this.park.time,
        softMode: { value: 0 },
        tint: { value: rgb(night ? '#84c8e6' : dusk ? '#ffcf96' : '#d8f6ec') }
      },
      vertexShader: `
        attribute float aSeed;
        uniform float clock, softMode;
        varying float vA;
        void main() {
          float t = clock * (1. - softMode);
          vec3 p = position;
          p.x += sin(t * 0.65 + aSeed) * 0.18;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          vA = (0.28 + 0.36 * pow(0.5 + 0.5 * sin(t * 1.4 + aSeed * 2.3), 2.)) * (1. - smoothstep(26., 96., -mv.z));
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(54. / max(1., -mv.z), 3., 20.);
        }`,
      fragmentShader: `
        uniform vec3 tint; varying float vA;
        void main() {
          vec2 uv = (gl_PointCoord - 0.5) * vec2(1.0, 2.2);
          float d = length(uv) * 2.;
          if (d > 1.) discard;
          gl_FragColor = vec4(tint, exp(-d * d * 3.5) * vA * 0.55);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const pts = new T.Points(geo, mat);
    pts.name = 'WetlandPondShimmer';
    pts.userData.ownMaterial = true;
    pts.userData.noOcclude = true;
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    this.root.add(pts);
    this.wetlandShimmer = { pts, mat };
  }

  _buildKoi(count) {
    const mirrorY = this._mirrorWaterY(this.total);
    const fallY = streamY + 0.02;
    const rnd = random(5301 + count * 13);

    for (let i = 0; i < count; i++) {
      // 分配比例：约一半在绯樱水镜池，部分在飞瀑潭，湖泊解锁时部分在湖畔栈桥下
      let pool = 'mirror';
      if (i % 3 === 1) pool = 'waterfall';
      else if (i % 3 === 2 && this.total >= 365) pool = 'lake';

      const geo = this.koiGeos[i % this.koiGeos.length];
      const mesh = new T.Mesh(geo, this.koiMat);
      mesh.userData.shared = true;
      mesh.userData.ownMaterial = false;
      mesh.userData.noOcclude = true;
      mesh.name = 'LivingKoi_' + i;
      const sc = 0.92 + rnd() * 0.36;
      mesh.scale.setScalar(sc);
      this.root.add(mesh);

      let cx = MIRROR_CX, cz = MIRROR_CZ, waterY = mirrorY, rMin = 2.95, rMax = 5.85;
      if (pool === 'waterfall') {
        // 西移至开放深潭，远离东侧崖岩碰撞体 (FALL_CX+3.4, r=3.2) 与水车
        cx = FALL_CX - 1.95; cz = FALL_CZ; waterY = fallY; rMin = 0.72; rMax = 1.48;
      } else if (pool === 'lake') {
        cx = -24.5; cz = -55.0; waterY = lakeY; rMin = 2.4; rMax = 5.8;
      }

      const rA = mix(rMin, rMax, rnd());
      const rB = mix(rMin, rMax, rnd());
      const mirrorMidR = clamp(0.5 * (rA + rB), 3.65, 5.10);
      const mirrorAmpR = clamp(Math.min(mirrorMidR - 2.92, 6.08 - mirrorMidR, 0.55 + rnd() * 0.48), 0.35, 1.05);

      this.koiList.push({
        mesh, pool, cx, cz, waterY,
        radiusA: rA,
        radiusB: rB,
        mirrorMidR,
        mirrorAmpR,
        speed: (pool === 'mirror' ? (0.14 + rnd() * 0.10) : (0.22 + rnd() * 0.16)) * (i % 2 ? 1 : -1),
        phase: rnd() * TAU,
        wobbleFreq: 1.4 + rnd() * 0.9,
        depthBase: pool === 'mirror' ? 0.34 + rnd() * 0.10 : 0.30 + rnd() * 0.12,
        surfaceCooldown: 4 + rnd() * 10
      });
    }
  }

  _buildDriftingLeaves(tier) {
    const count = tier >= 3 ? 72 : tier === 2 ? 54 : 36;
    const rnd = random(5409 + this.season * 31);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const seed = new Float32Array(count * 2); // [phase, kind: 0=creek, 1=mirror, 2=lake]
    const palette = this.season === 3 ? ['#eb6530', '#f4be42', '#d4482a', '#f7d86c']
      : this.season === 1 ? ['#ffb8d0', '#ffdce8', '#fff4f7']
      : ['#a6d468', '#fff5d0', '#cde688'];

    const mirrorY = this._mirrorWaterY(this.total);
    for (let i = 0; i < count; i++) {
      let kind = 0;
      if (i % 3 === 1) kind = 1;
      else if (i % 3 === 2 && this.total >= 365) kind = 2;
      else if (this.total < 50) kind = 1;

      if (kind === 0) {
        const x = -40 + rnd() * 80;
        pos[i * 3] = x;
        pos[i * 3 + 1] = streamY + 0.025;
        pos[i * 3 + 2] = -riverS(x) + (rnd() - 0.5) * 3.8;
      } else if (kind === 1) {
        const a = rnd() * TAU, rr = 2.4 + rnd() * 4.1;
        pos[i * 3] = MIRROR_CX + Math.cos(a) * rr;
        pos[i * 3 + 1] = mirrorY + 0.015;
        pos[i * 3 + 2] = MIRROR_CZ + Math.sin(a) * rr;
      } else {
        const a = rnd() * TAU, rr = 2.5 + rnd() * 11.0;
        pos[i * 3] = LAKE_CX + Math.cos(a) * rr;
        pos[i * 3 + 1] = lakeY + 0.025;
        pos[i * 3 + 2] = LAKE_CZ + Math.sin(a) * rr;
      }
      const c = rgb(palette[Math.floor(rnd() * palette.length)]);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      seed[i * 2] = rnd() * TAU;
      seed[i * 2 + 1] = kind;
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 2));

    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      customProgramCacheKey: () => 'water-drifting-leaves-v1',
      uniforms: { clock: this.park.time, softMode: { value: 0 } },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float clock, softMode;
        varying vec3 vCol;
        varying float vAngle, vFade;
        void main(){
          vCol = color;
          float t = clock * (1. - softMode);
          vec3 p = position;
          if (aSeed.y < 0.5) {
            // 溪流顺水漂移
            float drift = mod(p.x + 40. - t * 0.65, 80.) - 40.;
            p.x = drift;
            p.z += sin(t * 0.9 + aSeed.x) * 0.25;
          } else {
            // 静池微旋漂浮
            float ang = t * 0.12 + aSeed.x;
            p.x += cos(ang) * 0.35;
            p.z += sin(ang) * 0.35;
          }
          vAngle = aSeed.x + t * 0.8;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          vFade = 1. - smoothstep(26., 58., -mv.z);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(56. / max(1., -mv.z), 3., 15.);
        }`,
      fragmentShader: `
        varying vec3 vCol;
        varying float vAngle, vFade;
        void main(){
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vAngle), s = sin(vAngle);
          vec2 p = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) * 2.2;
          // 柔和菱瓣/枫叶轮廓
          float shape = length(vec2(p.x * 0.9, p.y * 1.45)) - 0.55 + 0.14 * cos(atan(p.y, p.x) * 3.);
          float a = (1. - smoothstep(-0.08, 0.12, shape)) * vFade * 0.92;
          if (a < 0.04) discard;
          gl_FragColor = vec4(vCol, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });

    const pts = new T.Points(geo, mat);
    pts.name = 'WaterDriftingLeaves';
    pts.userData.ownMaterial = true;
    pts.userData.noOcclude = true;
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    this.root.add(pts);
    this.drifting = { pts, count, mat };
  }

  _buildWaterfallEffects(tier) {
    const poolY = streamY + 0.02;
    // 上升水雾羽流（Points，无遮挡）
    const mistCount = tier >= 3 ? 42 : tier === 2 ? 32 : 20;
    const rnd = random(5501 + mistCount);
    const pos = new Float32Array(mistCount * 3);
    const seed = new Float32Array(mistCount * 2);
    for (let i = 0; i < mistCount; i++) {
      pos[i * 3] = FALL_CX + 1.55 + (rnd() - 0.5) * 1.4;
      pos[i * 3 + 1] = poolY + 0.15;
      pos[i * 3 + 2] = FALL_CZ + (rnd() - 0.5) * 2.8;
      seed[i * 2] = rnd();
      seed[i * 2 + 1] = 0.7 + rnd() * 0.6;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 2));
    const night = this.light === 4;
    const mistMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      customProgramCacheKey: () => 'water-waterfall-mist-v1',
      uniforms: {
        clock: this.park.time,
        tint: { value: rgb(night ? '#a4c8e2' : '#eefafa') },
        softMode: { value: 0 }
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float clock, softMode;
        varying float vA;
        void main(){
          float t = clock * (1. - softMode);
          float u = fract(aSeed.x + t * 0.28 * aSeed.y);
          vec3 p = position;
          p.x -= u * 2.5 + sin(t * 0.6 + aSeed.x * 5.) * 0.25;
          p.y += u * 2.4 + sin(u * 4. + aSeed.x * 6.) * 0.16;
          p.z += sin(t * 0.7 + aSeed.x * 12.) * 0.42;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          vA = sin(u * 3.14159) * 0.26 * (1. - smoothstep(22., 58., -mv.z));
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((58. + u * 48.) / max(1., -mv.z), 6., 36.);
        }`,
      fragmentShader: `
        uniform vec3 tint; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.;
          if (d > 1.) discard;
          float a = pow(1. - d, 2.8) * vA;
          if (a < 0.004) discard;
          gl_FragColor = vec4(tint, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const mistPts = new T.Points(geo, mistMat);
    mistPts.name = 'WaterfallMistPlumes';
    mistPts.userData.ownMaterial = true;
    mistPts.userData.noOcclude = true;
    mistPts.frustumCulled = false;
    mistPts.renderOrder = 3;
    this.root.add(mistPts);
    this.waterfallMist = { pts: mistPts, mat: mistMat };

    // 瀑布落水点动态翻涌泡沫环
    const foamGeo = new T.CircleGeometry(3.2, 32);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide,
      customProgramCacheKey: () => 'water-waterfall-foam-v1',
      uniforms: {
        clock: this.park.time,
        foamCol: { value: rgb(night ? '#b5d7ec' : '#f4fdfc') },
        softMode: { value: 0 }
      },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        uniform float clock, softMode;
        uniform vec3 foamCol;
        varying vec2 vP;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), u = fract(p);
          u = u * u * (3. - 2. * u);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                     mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
        }
        void main(){
          float t = clock * (1. - softMode);
          float r = length(vP);
          float n = noise(vP * 2.4 - vec2(t * 1.4, 0.)) * 0.65 + noise(vP * 5.2 + vec2(0., t * 1.8)) * 0.35;
          float wave = 0.5 + 0.5 * sin(r * 5.8 - t * 4.2 + n * 2.4);
          float core = smoothstep(2.1, 0.2, r) * (0.42 + 0.52 * n);
          float rings = smoothstep(0.55, 0.92, wave) * (1. - smoothstep(1.1, 2.95, r)) * 0.48;
          float a = clamp((core + rings) * (1. - smoothstep(1.9, 3.15, r)), 0., 0.60);
          if (a < 0.01) discard;
          gl_FragColor = vec4(foamCol, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const foamMesh = new T.Mesh(foamGeo, foamMat);
    foamMesh.position.set(FALL_CX + 1.35, poolY + 0.055, FALL_CZ);
    foamMesh.name = 'WaterfallDynamicFoam';
    foamMesh.userData.ownMaterial = true;
    foamMesh.userData.noOcclude = true;
    foamMesh.renderOrder = 2;
    this.root.add(foamMesh);
    this.waterfallFoam = { mesh: foamMesh, mat: foamMat };
  }

  populateChunk(parent, k, opts = {}) {
    if (!parent) return null;
    if (this.chunks.has(parent)) {
      disposeGroup(this.chunks.get(parent).group);
      this.chunks.delete(parent);
    }

    const season = opts.season ?? this.season;
    const total = opts.total ?? this.total;
    const prof = this._resolveProfile(opts.qualityProfile ?? this.qualityProfile);
    const group = new T.Group();
    group.name = 'LivingWaterChunk_' + k;
    parent.add(group);

    const rnd = random(5601 + k * 211 + season * 17);
    const pebbles = [], plants = [];
    let iceMeshes = 0;

    // 1. 水下鹅卵石与摇曳水草（严格置于水面以下，零干扰 R11！）
    if (prof.underwaterDetail) {
      if (k === 0) {
        // 绯樱水镜池底鹅卵石与水草（池底 y ≈ mirrorY - 0.52，水草顶 <= mirrorY - 0.14）
        const mirrorY = this._mirrorWaterY(total);
        const bedY = mirrorY - 0.52;
        const pCount = prof.tier >= 3 ? 46 : prof.tier === 2 ? 34 : 22;
        for (let i = 0; i < pCount; i++) {
          const a = rnd() * TAU, rr = 2.35 + rnd() * 4.35;
          pebbles.push({
            x: MIRROR_CX + Math.cos(a) * rr, y: bedY, z: MIRROR_CZ + Math.sin(a) * rr,
            ry: rnd() * TAU, s: 0.65 + rnd() * 0.95,
            color: i % 3 === 0 ? '#788480' : i % 3 === 1 ? '#a49b88' : '#5e6b6d'
          });
        }
        const aCount = prof.tier >= 3 ? 28 : prof.tier === 2 ? 20 : 12;
        for (let i = 0; i < aCount; i++) {
          const a = rnd() * TAU, rr = 2.6 + rnd() * 3.8;
          plants.push({
            x: MIRROR_CX + Math.cos(a) * rr, y: bedY, z: MIRROR_CZ + Math.sin(a) * rr,
            ry: rnd() * TAU, s: 0.85 + rnd() * 0.45,
            color: season === 4 ? '#4a706e' : '#3d8662'
          });
        }

        // 溪流与飞瀑潭水下卵石与水草
        if (total >= 50) {
          for (let i = 0; i < 42; i++) {
            const x = -38 + rnd() * 76;
            const z = -riverS(x) + (rnd() - 0.5) * 4.4;
            const y = Math.min(terrain(x, z, total) + 0.02, streamY - 0.18);
            pebbles.push({
              x, y, z, ry: rnd() * TAU, s: 0.7 + rnd() * 1.1,
              color: i % 2 ? '#7b786d' : '#9c927d'
            });
          }
          for (let i = 0; i < 24; i++) {
            const x = -30 + rnd() * 60;
            const z = -riverS(x) + (rnd() - 0.5) * 3.6;
            const y = Math.min(terrain(x, z, total), streamY - 0.34);
            plants.push({
              x, y, z, ry: rnd() * TAU, s: 0.75 + rnd() * 0.45,
              color: season === 4 ? '#466a65' : '#3a7e56'
            });
          }
        }
      }
      if (k === 1 && total >= 365) {
        // 湖畔浅水区卵石与水草（栈桥附近清澈可见）
        for (let i = 0; i < 36; i++) {
          const a = rnd() * TAU, rr = 10.5 + rnd() * 4.6;
          const x = LAKE_CX + Math.cos(a) * rr, z = LAKE_CZ + Math.sin(a) * rr;
          pebbles.push({
            x, y: lakeY - 0.42, z, ry: rnd() * TAU, s: 0.8 + rnd() * 1.15,
            color: i % 2 ? '#727a76' : '#9c9482'
          });
        }
        for (let i = 0; i < 22; i++) {
          const a = rnd() * TAU, rr = 11.2 + rnd() * 3.8;
          const x = LAKE_CX + Math.cos(a) * rr, z = LAKE_CZ + Math.sin(a) * rr;
          plants.push({
            x, y: lakeY - 0.44, z, ry: rnd() * TAU, s: 0.85 + rnd() * 0.45,
            color: season === 4 ? '#4a6e6c' : '#3c8058'
          });
        }
      }
    }

    const addInst = (geo, mat, items, name) => {
      if (!items.length) return;
      const m = new T.InstancedMesh(geo, mat, items.length);
      m.name = name;
      m.userData.shared = true;
      m.userData.ownMaterial = false;
      m.userData.noOcclude = true;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, it.ry || 0, 0);
        _dummy.scale.setScalar(it.s || 1);
        _dummy.updateMatrix();
        m.setMatrixAt(i, _dummy.matrix);
        _col.set(it.color);
        m.setColorAt(i, _col);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    };
    addInst(this.pebbleGeo, this.pebbleMat, pebbles, 'WaterUnderwaterPebbles_' + k);
    addInst(this.plantGeo, this.plantMat, plants, 'WaterUnderwaterPlants_' + k);

    // 2. 冬季岸缘半透明冰棚与细裂纹（仅 season === 4 且严格遵守禁行/步石边界！）
    if (season === 4 && prof.winterIce) {
      const iceMat = makeIceShelfMaterial(this.park);
      let firstIce = true;
      const attachIce = (geo, name) => {
        const mesh = new T.Mesh(geo, iceMat);
        mesh.name = name;
        mesh.userData.ownMaterial = firstIce;
        mesh.userData.noOcclude = true;
        mesh.renderOrder = 2;
        firstIce = false;
        group.add(mesh);
        iceMeshes++;
      };

      if (k === 0) {
        // 绯樱水镜冬季岸冰：严格在 r = 6.24..7.02（绝对在 R11 采样圆 r=3/4/5/6 外侧！且避开东岸步石入口 a in [-0.36, 0.56]）
        const mirrorY = this._mirrorWaterY(total) + 0.014;
        const samples = [];
        const segs = 36, aStart = 0.58, aEnd = TAU - 0.38;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const a = mix(aStart, aEnd, u);
          const innerR = 6.34 + 0.16 * Math.sin(a * 5.0);
          const outerR = 7.00;
          samples.push({
            outer: [MIRROR_CX + Math.cos(a) * outerR, mirrorY, MIRROR_CZ + Math.sin(a) * outerR],
            inner: [MIRROR_CX + Math.cos(a) * innerR, mirrorY, MIRROR_CZ + Math.sin(a) * innerR],
            u
          });
        }
        attachIce(buildIceRibbonGeo(samples), 'WinterIceMirrorRim');

        // 溪流两岸冰棚（留出中央深水溪道与木桥下畅流）
        if (total >= 50) {
          for (const side of [-1, 1]) {
            const bankSamples = [];
            const steps = 32;
            for (let i = 0; i <= steps; i++) {
              const u = i / steps;
              const x = mix(-42, 42, u);
              const cz = -riverS(x);
              const outerZ = cz + side * 3.15;
              const width = 0.72 + 0.35 * Math.sin(x * 0.45 + side * 1.4);
              const innerZ = cz + side * (3.15 - width);
              bankSamples.push({ outer: [x, streamY + 0.018, outerZ], inner: [x, streamY + 0.018, innerZ], u });
            }
            attachIce(buildIceRibbonGeo(bankSamples), 'WinterIceCreek_' + (side > 0 ? 'S' : 'N'));
          }
        }
      }

      if (k === 1 && total >= 365) {
        // 湖岸局部冰棚（避开东侧观景栈桥开口 a in [-0.32, 0.32]）
        const samples = [];
        const segs = 40, aStart = 0.34, aEnd = TAU - 0.34;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const a = mix(aStart, aEnd, u);
          const inScale = 0.84 + 0.045 * Math.sin(a * 7.0);
          samples.push({
            outer: [LAKE_CX + Math.cos(a) * 16.4, lakeY + 0.018, LAKE_CZ + Math.sin(a) * 16.9],
            inner: [LAKE_CX + Math.cos(a) * (16.4 * inScale), lakeY + 0.018, LAKE_CZ + Math.sin(a) * (16.9 * inScale)],
            u
          });
        }
        attachIce(buildIceRibbonGeo(samples), 'WinterIceLakeRim');
      }

      if (firstIce) iceMat.dispose();
    }

    this.chunks.set(parent, { k, group, underwater: pebbles.length + plants.length, iceMeshes });
    this._recountChunkStats();
    return group;
  }

  _recountChunkStats() {
    let ice = 0, uw = 0;
    for (const c of this.chunks.values()) { ice += c.iceMeshes; uw += c.underwater; }
    this._iceCount = ice;
    this._underwaterCount = uw;
  }

  setTheme({ season, light, weather, qualityProfile } = {}) {
    if (season !== undefined) this.season = season;
    if (light !== undefined) this.light = light;
    if (weather !== undefined) this.weather = clamp(Math.round(weather || 0), 0, 5);
    if (qualityProfile) this.qualityProfile = this._resolveProfile(qualityProfile);
    this._syncWaterUniforms();
  }

  setWeather(weather) {
    this.weather = clamp(Math.round(weather || 0), 0, 5);
    this._syncWaterUniforms();
  }

  _syncWaterUniforms() {
    const atmo = this.park?.atmo;
    if (!atmo) return;
    if (atmo.rainRipples) {
      atmo.rainRipples.value = (this.weather === 3 && this.qualityProfile.waterRipples) ? 1 : 0;
    }
    if (atmo.windRippleAmp) {
      atmo.windRippleAmp.value = this.qualityProfile.waterRipples ? (this.weather === 3 ? 1.25 : 1.0) : 0.35;
    }
  }

  addWake(x, z, strength = 0.8, kind = 'wade') {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const t = this.park?.time?.value ?? 0;
    const clamped = clamp(strength, 0.1, 1.5);
    let rec;
    if (this.wakes.length >= 12) {
      rec = this.wakes.shift();
    } else if (this._wakePool && this._wakePool.length > 0) {
      rec = this._wakePool.pop();
    } else {
      rec = { x: 0, z: 0, t: 0, strength: 0, kind: '' };
    }
    rec.x = x; rec.z = z; rec.t = t; rec.strength = clamped; rec.kind = kind;
    this.wakes.push(rec);
    this._lastWakeKind = kind;
    this.park?.pushRipple?.(x, z, strength);

    // 为涉水/掠水/石漂生成轻盈水花水滴粒子（Points，绝非 isMesh！）
    if (!this.park?.soft && this.qualityProfile.waterRipples && (kind === 'wade' || kind === 'skim' || kind === 'stone')) {
      const wy = this._waterSurfaceHeightAt(x, z);
      if (wy !== null) this._spawnSplash(x, wy + 0.04, z, kind === 'skim' ? 14 : 9, strength);
    }
    return true;
  }

  _spawnSplash(x, y, z, count, strength) {
    if (this.splashes.length >= 6) {
      const old = this.splashes.shift();
      old.pts.removeFromParent(); old.pts.geometry.dispose(); old.mat.dispose();
    }
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const spd = (0.35 + Math.random() * 0.75) * strength;
      pos[i * 3] = x + Math.cos(a) * 0.08;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z + Math.sin(a) * 0.08;
      vel.push([Math.cos(a) * spd, (0.95 + Math.random() * 0.9) * strength, Math.sin(a) * spd]);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      customProgramCacheKey: () => 'water-splash-v1',
      uniforms: { alpha: { value: 0.85 } },
      vertexShader: `void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(28./max(.5,-mv.z),2.,10.);}`,
      fragmentShader: `uniform float alpha;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(.88,.98,1.,(1.-d)*alpha);}`
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.userData.ownMaterial = true;
    pts.userData.noOcclude = true;
    this.root.add(pts);
    this.splashes.push({ pts, pos, vel, mat, age: 0, life: 0.65 });
  }

  // 检测给定点是否在任意水面或浅岸水缘，返回水面高度（干燥碎石路/木桥返回 null！）
  _waterSurfaceHeightAt(x, z) {
    // 绯樱水镜池及步石水缘
    const dMirror = Math.hypot(x - MIRROR_CX, z - MIRROR_CZ);
    if (dMirror < 7.25) return this._mirrorWaterY(this.total);
    // 飞瀑水潭浅缘
    if (Math.hypot(x - FALL_CX, z - FALL_CZ) < 5.6) return streamY + 0.02;
    // 溪流（避开高架木桥桥面！）
    if (this.total >= 50 && x >= -52 && x <= 52 && Math.abs(-z - riverS(x)) < 3.65) return streamY;
    // 湖泊浅水
    if (this.total >= 365 && lakeRadius(x, z) < 1.08) return lakeY;
    // 开放世界海域、河网、湿地荷塘、樱花西湾与雪山温泉
    const ow = isOpenWorldWater(x, z, this.total);
    if (ow.inWater) return ow.waterY;
    return null;
  }

  isNearShallowWater(x, z) {
    // 木桥、飞瀑拱桥、湿地木栈道、海滨栈桥与跨河石桥属于干桥面，绝不触发涉水水花！
    if (openWorldWalkableOverride(x, z, this.total)?.walkable) return false;
    const over = walkableOverride(x, z, this.total);
    if (over?.surface === 'waterfall-bridge' || over?.surface === 'cliff-ramp') return false;
    if (over?.surface === 'mirror-stones') return true;
    if (this.total >= 50 && Math.abs(x - track(-z)) < 1.85 && -z >= 14.5 && -z <= 27.5) return false; // 主木桥
    if (this.total >= 365 && x >= -20.8 && x <= -7.2 && Math.abs(z + 55) < 2.55) return false; // 湖泊木栈桥
    // 水镜池岸边浅缘、飞瀑潭岸、溪流岸缘或湖岸边
    const dMirror = Math.hypot(x - MIRROR_CX, z - MIRROR_CZ);
    if (dMirror >= 1.9 && dMirror <= 7.25) return true;
    if (Math.hypot(x - FALL_CX, z - FALL_CZ) <= 5.4 && !over) return true;
    if (this.total >= 50 && x >= -52 && x <= 52 && Math.abs(-z - riverS(x)) >= 2.8 && Math.abs(-z - riverS(x)) <= 4.1) return true;
    if (this.total >= 365 && lakeRadius(x, z) >= 0.96 && lakeRadius(x, z) <= 1.12) return true;
    // 海滨踏浪水缘与雪山温泉暖池缘
    if (z > -28 && x >= coastShoreX(z) + 3.4 && x <= coastShoreX(z) + 5.2) return true;
    const hDx = (x - 57.8) / 4.2, hDz = (z + 159.2) / 3.6;
    if (hDx * hDx + hDz * hDz <= 1.0) return true;
    return false;
  }

  _updateKoi(tEff, safeDt, soft) {
    const koiList = this.koiList;
    for (let i = 0; i < koiList.length; i++) {
      const k = koiList[i];
      const ang = tEff * k.speed + k.phase;
      sampleKoiXZ(k, ang, _koiPos);
      const stepAng = k.speed >= 0 ? 0.035 : -0.035;
      sampleKoiXZ(k, ang + stepAng, _koiNext);
      const x = _koiPos.x, z = _koiPos.z;

      // 周期性缓慢上浮接近水面（即使计入放大背鳍高度仍严格位于 waterY 以下，绝不突破 R11 水面）
      const halfPhase = ang * 0.5 + k.phase * 1.7;
      const rise = 0.5 + 0.5 * Math.sin(halfPhase);
      const depth = mix(k.depthBase, 0.21, rise * rise * rise);
      const y = k.waterY - depth;

      k.mesh.position.set(x, y, z);
      k.mesh.rotation.set(-0.05 * Math.cos(halfPhase), Math.atan2(_koiNext.x - x, _koiNext.z - z), 0);

      if (!soft && safeDt > 0 && depth < 0.235) {
        k.surfaceCooldown -= safeDt;
        if (k.surfaceCooldown <= 0) {
          k.surfaceCooldown = 9 + (k.phase % 5);
          this.addWake(x, z, 0.32, 'koi');
        }
      }
    }
  }

  _pruneChunks() {
    if (this.chunks.size === 0) return;
    let pruned = false;
    for (const parent of this.chunks.keys()) {
      if (!parent.parent) {
        this.chunks.delete(parent);
        pruned = true;
      }
    }
    if (pruned) this._recountChunkStats();
  }

  update(t = 0, dt = 0.016, state = _emptyState) {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    const soft = !!(state.soft ?? this.park?.soft);
    const indoor = !!(state.indoor ?? this.park?.indoor);
    const weather = state.weather ?? this.weather;
    if (weather !== this.weather) this.setWeather(weather);
    if (state.qualityProfile) this.qualityProfile = this._resolveProfile(state.qualityProfile);

    // 更新着色器减少动态标志
    const softVal = soft ? 1 : 0;
    const wind=this.park?.atmo?.windRippleAmp;
    if(wind&&this.park?.atmosphere)wind.value=this.qualityProfile.waterRipples?
      .24+.78*this.park.atmosphere.windGain:.35;
    if (this.drifting) this.drifting.mat.uniforms.softMode.value = softVal;
    if (this.waterfallMist) this.waterfallMist.mat.uniforms.softMode.value = softVal;
    if (this.waterfallFoam) this.waterfallFoam.mat.uniforms.softMode.value = softVal;
    if (this.hotSpringSteam) this.hotSpringSteam.mat.uniforms.softMode.value = softVal;
    if (this.coastalSurfMist) this.coastalSurfMist.mat.uniforms.softMode.value = softVal;
    if (this.wetlandShimmer) this.wetlandShimmer.mat.uniforms.softMode.value = softVal;

    // 1. 锦鲤平滑样条游动与偶发近表涟漪（零堆分配，水镜 C 弧严格避让 10 枚步石，飞瀑避开东岩，全程在水面以下守恒 R11）
    if (this.koiList.length > 0) this._updateKoi(soft ? 0 : t, safeDt, soft);

    // 2. 旅人浅水步石涉水波纹/水花 & 低空掠水尾浪（干碎石路零水花！）
    const px = state.x ?? this.park?.x ?? 0;
    const py = state.y ?? this.park?.y ?? 1.66;
    const pz = state.z ?? this.park?.z ?? 0;
    const speed = state.speed ?? 0;
    const air = state.air ?? (this.park?.flight?.air || 0);

    if (this._wadeCooldown > 0) this._wadeCooldown = Math.max(0, this._wadeCooldown - safeDt);
    if (!indoor && !soft && this.qualityProfile.waterRipples && this._wadeCooldown <= 0) {
      if (air > 0.15) {
        // 低空飞行掠水（水面以上 0.35m..3.6m）
        const wy = this._waterSurfaceHeightAt(px, pz);
        if (wy !== null) {
          const clearance = py - wy;
          if (clearance >= 0.35 && clearance <= 3.6 && speed > 1.2) {
            this.addWake(px, pz, 1.05, 'skim');
            this._wadeCooldown = 0.24;
          }
        }
      } else if (speed > 0.35 && this.isNearShallowWater(px, pz)) {
        this.addWake(px, pz, 0.58, 'wade');
        this._wadeCooldown = 0.42;
      }
    }

    // 3. 轻雨天气周期性水面雨滴波纹
    if (!indoor && !soft && this.weather === 3 && this.qualityProfile.waterRipples && safeDt > 0) {
      this._rainRippleTimer -= safeDt;
      if (this._rainRippleTimer <= 0) {
        this._rainRippleTimer = 0.35;
        const wy = this._waterSurfaceHeightAt(px, pz);
        if (wy !== null) {
          const rx = px + (Math.random() - 0.5) * 8;
          const rz = pz + (Math.random() - 0.5) * 8;
          if (this._waterSurfaceHeightAt(rx, rz) !== null) {
            this.addWake(rx, rz, 0.28, 'rain');
          }
        }
      }
    }

    // 4. 更新飞溅水滴粒子
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.age += safeDt;
      if (s.age >= s.life) {
        s.pts.removeFromParent(); s.pts.geometry.dispose(); s.mat.dispose();
        this.splashes.splice(i, 1);
        continue;
      }
      for (let j = 0; j < s.vel.length; j++) {
        const v = s.vel[j];
        v[1] -= 4.2 * safeDt;
        s.pos[j * 3] += v[0] * safeDt;
        s.pos[j * 3 + 1] += v[1] * safeDt;
        s.pos[j * 3 + 2] += v[2] * safeDt;
      }
      s.pts.geometry.attributes.position.needsUpdate = true;
      s.mat.uniforms.alpha.value = (1 - s.age / s.life) * 0.85;
    }

    // 原地清理过期尾浪记录 & 节流清理失效区块引用（零每帧堆分配）
    const wakes = this.wakes;
    for (let i = wakes.length - 1; i >= 0; i--) {
      if (t - wakes[i].t >= 4.8) {
        const expired = wakes.splice(i, 1)[0];
        if (!this._wakePool) this._wakePool = [];
        if (this._wakePool.length < 16) this._wakePool.push(expired);
      }
    }
    this._pruneTick = (this._pruneTick + 1) & 63;
    if (this._pruneTick === 0) this._pruneChunks();
  }

  getStats() {
    return {
      koiCount: this.koiList.length,
      activeRipples: this.wakes.length,
      driftingCount: this.drifting ? this.drifting.count : 0,
      waterfallMist: !!this.waterfallMist,
      hotSpringSteam: !!this.hotSpringSteam,
      coastalSurfMist: !!this.coastalSurfMist,
      wetlandShimmer: !!this.wetlandShimmer,
      iceShelves: this._iceCount,
      underwaterVisible: this._underwaterCount > 0,
      underwaterObjects: this._underwaterCount,
      lastWakeKind: this._lastWakeKind
    };
  }

  dispose() {
    this._clearGlobal();
    for (const entry of this.chunks.values()) disposeGroup(entry.group);
    this.chunks.clear();
    this._recountChunkStats();
    this.pebbleGeo?.dispose();
    this.plantGeo?.dispose();
    for (const g of this.koiGeos) g.dispose();
    this.koiGeos = [];
    this.pebbleMat?.dispose();
    this.plantMat?.dispose();
    this.koiMat?.dispose();
    this.root.removeFromParent();
  }
}
