// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {sanctuaryZ, terrain, clamp, mix, smooth, random, track, floorY, riverS, streamY, lakeY, dwellings} from './atlas.js';
import {TAU, rgb, disposeGroup} from './geometry.js';
import {openWorldFloorY} from './openworld.js';
import {advanceWeather} from './seasonlight.js';

// v1.26.0.0 完整光照、天空与大气层系统：
// - 体积光柱 / 丁达尔神光（随太阳方向倾斜，含世界树圣殿专属光束）
// - 随风同步的林冠斑驳光影（驱动地表着色器 windPhase / dappleStrength + 林间地面柔影层）
// - 清晨与薄雾低空山谷雾带
// - 黄昏橙红落日辉光与边缘暖光
// - 雨后彩虹（含双虹淡影）+ 潮湿反光地面积水（天气=5 或从轻雨放晴后自动浮现 45s）
// - 夜晚银河光泽、周期性流星划过与水面月光倒影柱
// - 木屋 / 图书馆窗外暖光漫溢（黄昏与夜晚映照窗外草地 / 积雪）
// - 平滑的室内/室外曝光适应（严格守恒冬日正午室外 toneMappingExposure === 0.98！）

const AFTER_RAIN_AUTO_DURATION = 45;
const AFTER_RAIN_FADE_TAIL = 8;
const _emptyState = Object.freeze({});

function defaultAtmosphereProfile(tier = 0) {
  if (tier === 1) {
    return {
      tier: 1, sunbeams: false, sunbeamCount: 0, dapple: false, dappleStrength: 0.25,
      morningMist: false, duskGlow: true, rainbow: false, puddles: false,
      milkyWay: false, meteors: false, moonReflection: false, cabinSpill: false
    };
  }
  if (tier === 2) {
    return {
      tier: 2, sunbeams: true, sunbeamCount: 7, dapple: true, dappleStrength: 1.12,
      morningMist: true, duskGlow: true, rainbow: true, puddles: true,
      milkyWay: true, meteors: true, moonReflection: true, cabinSpill: true
    };
  }
  if (tier === 3) {
    return {
      tier: 3, sunbeams: true, sunbeamCount: 10, dapple: true, dappleStrength: 1.25,
      morningMist: true, duskGlow: true, rainbow: true, puddles: true,
      milkyWay: true, meteors: true, moonReflection: true, cabinSpill: true
    };
  }
  return {
    tier: 0, sunbeams: true, sunbeamCount: 5, dapple: true, dappleStrength: 1.0,
    morningMist: true, duskGlow: true, rainbow: true, puddles: true,
    milkyWay: true, meteors: true, moonReflection: true, cabinSpill: true
  };
}

export function computeOutdoorExposure(season, light, weather = 0) {
  const winterNoon = season === 4 && light === 2;
  // 硬不变量：冬日正午室外（weather=0）严格锁定 0.98
  if (winterNoon && weather === 0) return 0.98;
  const base = light === 4 ? 1.18 : light === 3 ? 1.10 : light === 1 ? 1.10 : winterNoon ? 0.98 : 1.06;
  if (weather === 3) return base * 0.94;
  if (weather === 5) return winterNoon ? 0.98 : base * 1.02;
  return base;
}

export function computeIndoorExposure(season, light) {
  if (light === 4) return 1.10;
  if (light === 3 || light === 1) return 1.11;
  return season === 4 ? 1.06 : 1.10;
}

function overlapsHouseVolume(x, z, padX = 0, padZ = 0) {
  for (const id of ['hut', 'library']) {
    const h = dwellings[id];
    if (!h) continue;
    if (Math.abs(x - h.x) < h.w + padX && Math.abs(z - h.z) < h.d + padZ) return true;
  }
  return false;
}

function buildSunbeamMesh(count, park, sunDir, light, season, weather, tier = 0) {
  if (count <= 0 || light === 4) return null;
  const rnd = random(2601 + count * 31 + light * 7);
  const verts = [], uvs = [], seeds = [];

  const pushShaft = (x, baseY, z, w, h, seed) => {
    // 沿太阳方向倾斜柔和单面体积光柱（消除双十字交叠硬边“X”伪影，同时避开木屋与图书馆屋体）
    const sx = -sunDir.x / Math.max(0.30, sunDir.y);
    const sz = -sunDir.z / Math.max(0.30, sunDir.y);
    const shiftX = clamp(sx, -1.45, 1.45) * h * 0.48;
    const shiftZ = clamp(sz, -1.45, 1.45) * h * 0.48;
    const topX = x + shiftX, topY = baseY + h, topZ = z + shiftZ;
    for (let s = 0; s <= 4; s++) {
      const f = s / 4;
      const py = mix(baseY, topY, f);
      if (py < 9.0 && overlapsHouseVolume(mix(x, topX, f), mix(z, topZ, f), w + 1.4, w + 2.6)) return;
    }
    const ang = Math.atan2(sunDir.z, sunDir.x) + Math.PI * 0.5 + (seed % 0.6) - 0.3;
    const dx = Math.cos(ang) * w, dz = Math.sin(ang) * w;
    const b0 = [x - dx, baseY, z - dz], b1 = [x + dx, baseY, z + dz];
    const t0 = [topX - dx * 0.52, topY, topZ - dz * 0.52];
    const t1 = [topX + dx * 0.52, topY, topZ + dz * 0.52];
    verts.push(...b0, ...b1, ...t1, ...b0, ...t1, ...t0);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k++) seeds.push(seed);
  };

  // 林径空地与溪谷沿线神光柱（避开飞瀑与秘境近景机位正前）
  const clearingSpots = [
    [-2.5, -8], [4.2, -16], [-3.8, -24], [6.4, -33], [-5.2, -45],
    [4.8, -56], [-18.0, -52], [-7.5, -72], [8.5, -82],
    [28.5, -36], [-29.0, -29], [16.0, -49], [-12.0, -96], [2.4, -64]
  ];
  const woodlandCount = Math.min(count, clearingSpots.length);
  for (let i = 0; i < woodlandCount; i++) {
    const [bx, bz] = clearingSpots[i];
    const x = bx + (rnd() - 0.5) * 2.2;
    const z = bz + (rnd() - 0.5) * 2.4;
    const y = floorY(x, z, park.total || 0) - 0.15;
    const w = 1.25 + rnd() * 1.35;
    const h = 13.5 + rnd() * 5.0;
    pushShaft(x, y, z, w, h, rnd() * TAU);
  }

  // 千年世界树冠透射光随北移后的圣坛。
  const wtRays = count >= 10 ? 5 : 3;
  const wtBaseY = terrain(-38, sanctuaryZ(-112), park.total || 0) + 0.85 + 0.6;
  for (let i = 0; i < wtRays; i++) {
    const a = (i / wtRays) * TAU + 0.45;
    const rr = 3.2 + rnd() * 4.5;
    pushShaft(-38 + Math.cos(a) * rr, wtBaseY, sanctuaryZ(-112) + Math.sin(a) * rr, 1.45 + rnd() * 0.8, 22.0 + rnd() * 3.5, 5.2 + i * 1.1);
  }

  // 开放世界重点区域林间光柱点缀（深竹山泉、古老遗迹）
  if (count >= 5) {
    const owSpots = [[72.5, -72.0, 1.35, 14.0], [-89.0, -150.0, 1.45, 15.0]];
    for (let i = 0; i < owSpots.length; i++) {
      const [ox, oz, w, h] = owSpots[i];
      pushShaft(ox, openWorldFloorY(ox, oz, park.total || 0) - 0.1, oz, w, h, 8.1 + i * 1.7);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 1));

  const beamCol = light === 3 ? '#ff9f58' : light === 1 ? '#ffd895' : weather === 5 ? '#fff6d4' : season === 4 ? '#eaf5ff' : '#fff0be';
  const tierGain = tier >= 3 ? (light === 2 ? 1.48 : 1.22) : 1.0;
  const baseAmt = (light === 3 ? 0.065 : light === 1 ? 0.074 : 0.036) * tierGain;
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    customProgramCacheKey: () => 'atmo-sunbeam-v1',
    uniforms: {
      clock: park.time,
      amount: { value: baseAmt },
      tint: { value: rgb(beamCol) },
      softMode: { value: 0 }
    },
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vDist, vSeed, vFacing;
      void main(){
        vUv = uv;
        vSeed = aSeed;
        vec4 wp = modelMatrix * vec4(position, 1.);
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        vFacing = 0.65 + 0.35 * smoothstep(4., 18., vDist);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float clock, amount, softMode;
      uniform vec3 tint;
      varying vec2 vUv;
      varying float vDist, vSeed, vFacing;
      void main(){
        float t = clock * (1. - softMode);
        float across = pow(max(0., 1. - abs(vUv.x - 0.5) * 2.), 2.55);
        float streaks = 0.80 + 0.20 * sin(vUv.x * 16. + vSeed + t * 0.25);
        float motes = 0.90 + 0.10 * sin(vUv.y * 24. - t * 1.05 + vUv.x * 10. + vSeed);
        float vertical = smoothstep(0.0, 0.24, vUv.y) * (1. - smoothstep(0.45, 1.0, vUv.y));
        float distFade = smoothstep(4.5, 12.0, vDist) * (1. - smoothstep(38., 84., vDist));
        float a = across * streaks * motes * vertical * distFade * vFacing * amount;
        if (a < 0.002) discard;
        gl_FragColor = vec4(tint, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmosphereSunbeams';
  mesh.userData.baseAmount = baseAmt;
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

function buildMorningMistMesh(park, light, season, weather, tier) {
  const isMist = weather === 2;
  const isDawn = light === 1;
  const isPostRain = weather === 5;
  const count = tier >= 3 ? 28 : tier === 2 ? 22 : 14;
  const rnd = random(2633 + count * 17);
  const verts = [], uvs = [], seeds = [];

  // 谷底草甸、溪流、飞瀑、湖泊与远林低空漂浮雾带
  const anchors = [
    [0, -14], [12, -21], [-10, -21], [20, -22], [-28, -54], [-22, -56],
    [-36, -29], [34, -38], [-6, -42], [7, -48], [-16, -74], [12, -78],
    [-34, -108], [6, -95], [-12, -16], [18, -32]
  ];
  for (let i = 0; i < count; i++) {
    const base = anchors[i % anchors.length];
    let x = 0, z = 0, rx = 0, rz = 0, seed = 0, ok = false;
    for (let attempt = 0; attempt < 12; attempt++) {
      x = base[0] + (rnd() - 0.5) * 14;
      z = base[1] + (rnd() - 0.5) * 14;
      rx = 5.5 + rnd() * 6.5;
      rz = 4.2 + rnd() * 5.2;
      seed = rnd() * TAU;
      // 严禁任何薄雾三角形穿入木屋或图书馆建筑体（计入四角外接圆半径 + 1.6m 安全裕度）
      const reach = Math.hypot(rx, rz) + 1.6;
      if (!overlapsHouseVolume(x, z, reach, reach + 2.2)) { ok = true; break; }
    }
    if (!ok) continue;
    const y = floorY(x, z, park.total || 0) + 0.55 + rnd() * 1.45;
    const c = Math.cos(seed), s = Math.sin(seed);
    const pt = (u, v) => [x + u * rx * c - v * rz * s, y, z + u * rx * s + v * rz * c];
    const p0 = pt(-1, -1), p1 = pt(1, -1), p2 = pt(1, 1), p3 = pt(-1, 1);
    verts.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k++) seeds.push(seed);
  }

  // 开放世界区域薄雾点缀（萤火湿地、樱花西湾、幽深竹海）
  const owMistAnchors = [[-36, 58], [-72, -52], [74, -76]];
  for (let i = 0; i < owMistAnchors.length; i++) {
    const [ox, oz] = owMistAnchors[i];
    const rx = 6.5 + rnd() * 4.5, rz = 5.2 + rnd() * 4.0, seed = rnd() * TAU;
    const y = openWorldFloorY(ox, oz, park.total || 0) + 0.65 + rnd() * 1.1;
    const c = Math.cos(seed), s = Math.sin(seed);
    const pt = (u, v) => [ox + u * rx * c - v * rz * s, y, oz + u * rx * s + v * rz * c];
    const p0 = pt(-1, -1), p1 = pt(1, -1), p2 = pt(1, 1), p3 = pt(-1, 1);
    verts.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k++) seeds.push(seed);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 1));

  const night = light === 4;
  const colHex = night ? '#486d90' : isDawn ? '#ffe9cf' : light === 3 ? '#ffd2ae' : season === 4 ? '#e4f2fa' : '#e1f0ee';
  const baseOpacity = isMist ? 0.34 : isDawn ? 0.25 : isPostRain ? 0.19 : 0.0;

  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    customProgramCacheKey: () => 'atmo-morning-mist-v1',
    uniforms: {
      clock: park.time,
      tint: { value: rgb(colHex) },
      opacity: { value: baseOpacity },
      softMode: { value: 0 }
    },
    vertexShader: `
      attribute float aSeed;
      uniform float clock, softMode;
      varying vec2 vUv;
      varying float vDist, vSeed;
      void main(){
        vUv = uv;
        vSeed = aSeed;
        float t = clock * (1. - softMode);
        vec3 p = position;
        p.x += sin(t * 0.16 + aSeed) * 1.4;
        p.z += cos(t * 0.13 + aSeed * 1.3) * 1.1;
        p.y += sin(t * 0.24 + aSeed * 2.1) * 0.18;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float clock, opacity, softMode;
      uniform vec3 tint;
      varying vec2 vUv;
      varying float vDist, vSeed;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3. - 2. * u);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      void main(){
        if (opacity < 0.005) discard;
        float t = clock * (1. - softMode);
        vec2 c = vUv * 2. - 1.;
        float radial = 1. - smoothstep(0.22, 1.0, length(c));
        float wisp = 0.55 * noise(vUv * 3.1 + vec2(t * 0.06, vSeed)) + 0.45 * noise(vUv * 6.4 - vec2(t * 0.04, -vSeed));
        float distFade = smoothstep(4.5, 14.5, vDist) * (1. - smoothstep(46., 92., vDist));
        float a = radial * smoothstep(0.24, 0.82, wisp) * distFade * opacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(tint, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmosphereMorningMist';
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

function buildDuskGlowMesh(park, sunDir) {
  // 贴近地平线太阳方位的柔和橙红落日辉光弧幕（适配 [410,365,320] 远山与 450m 天空穹顶，跟随相机位置，零遮挡）
  const geo = new T.CylinderGeometry(430, 438, 150, 48, 1, true);
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, fog: false,
    customProgramCacheKey: () => 'atmo-dusk-glow-v1',
    uniforms: {
      sunDir: { value: sunDir.clone() },
      strength: { value: 0.42 },
      warmLow: { value: rgb('#ff6933') },
      warmHigh: { value: rgb('#ffae62') }
    },
    vertexShader: `
      varying vec3 vLocal;
      varying vec2 vUv;
      void main(){
        vLocal = position;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 sunDir, warmLow, warmHigh;
      uniform float strength;
      varying vec3 vLocal;
      varying vec2 vUv;
      void main(){
        vec3 d = normalize(vLocal);
        float align = max(0., dot(normalize(vec2(d.x, d.z)), normalize(vec2(sunDir.x, sunDir.z))));
        float band = pow(align, 2.2) * smoothstep(0.0, 0.24, vUv.y) * (1. - smoothstep(0.38, 1.0, vUv.y));
        vec3 col = mix(warmLow, warmHigh, smoothstep(0.12, 0.72, vUv.y));
        float a = band * strength;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmosphereDuskGlow';
  mesh.position.y = 32;
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.renderOrder = -5;
  return mesh;
}

function buildRainbowMesh(park, sunDir, tier) {
  // 位于太阳反方向远空（82m）的半透明七彩虹桥，仰角 ~25° 自然横跨远山与树冠上方（支持精美/电影档副虹）
  const segs = 48;
  const innerR = 34, outerR = 45;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI;
    const x0 = Math.cos(a) * innerR, y0 = Math.sin(a) * innerR - 3;
    const x1 = Math.cos(a) * outerR, y1 = Math.sin(a) * outerR - 3;
    verts.push(x0, y0, 0, x1, y1, 0);
    uvs.push(u, 0, u, 1);
    if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);

  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.NormalBlending, fog: false,
    customProgramCacheKey: () => 'atmo-rainbow-v1',
    uniforms: {
      opacity: { value: 0.42 },
      secondary: { value: tier >= 2 ? 1 : 0 },
      night: park.atmo ? park.atmo.night : { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float opacity, secondary, night;
      varying vec2 vUv;
      vec3 spectrum(float t){
        // 高饱和半透明光谱：紫(0) -> 靛蓝 -> 青 -> 绿 -> 黄 -> 橙 -> 红(1)
        vec3 c = mix(vec3(.48, .26, .98), vec3(.14, .52, 1.0), smoothstep(0.00, 0.20, t));
        c = mix(c, vec3(.12, .86, .66), smoothstep(0.20, 0.40, t));
        c = mix(c, vec3(.98, .92, .16), smoothstep(0.40, 0.62, t));
        c = mix(c, vec3(1.0, .52, .10), smoothstep(0.62, 0.80, t));
        c = mix(c, vec3(.98, .20, .24), smoothstep(0.80, 1.00, t));
        return c;
      }
      void main(){
        if (opacity < 0.005) discard;
        float footFade = smoothstep(0.02, 0.16, vUv.x) * (1. - smoothstep(0.84, 0.98, vUv.x));
        float mainT = clamp((vUv.y - 0.12) / 0.48, 0., 1.);
        float mainEnv = smoothstep(0.10, 0.22, vUv.y) * (1. - smoothstep(0.50, 0.62, vUv.y));
        vec3 col = spectrum(mainT);
        float alpha = mainEnv;
        if (secondary > 0.5) {
          float secT = clamp(1. - (vUv.y - 0.66) / 0.28, 0., 1.);
          float secEnv = smoothstep(0.64, 0.72, vUv.y) * (1. - smoothstep(0.88, 0.96, vUv.y)) * 0.42;
          if (secEnv > mainEnv) col = spectrum(secT);
          alpha = max(alpha, secEnv);
        }
        vec3 finalCol = mix(col, vec3(.78, .86, .98), night * 0.72);
        float a = alpha * footFade * opacity * (1. - night * 0.58);
        if (a < 0.003) discard;
        gl_FragColor = vec4(finalCol, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmosphereRainbow';
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = -4;
  const antiDir = new T.Vector3(-sunDir.x, 0, -sunDir.z).normalize();
  mesh.rotation.y = Math.atan2(antiDir.x, antiDir.z);
  mesh.userData.antiSunDir = antiDir;
  return mesh;
}

function buildPuddlesMesh(park, light, season, tier) {
  if (season === 4) return null; // 冬雪地面不铺雨洼
  const count = tier >= 3 ? 20 : tier === 2 ? 15 : 10;
  const rnd = random(2687 + count * 19);
  const verts = [], uvs = [], seeds = [];
  // 严格避开木桥(s=14..28)、木屋/图书馆室内与门阶、水镜池及全部秘境到达脚点，仅沿林径路肩与林间空地分布
  const sSpots = [3.8, 6.2, 9.4, 11.8, 29.8, 33.4, 36.8, 40.5, 44.2, 47.6, 51.4, 58.6, 63.2, 68.5, 73.0, 77.8, 82.5, 87.0, 91.5, 96.4];
  for (let i = 0; i < count; i++) {
    const s = sSpots[i % sSpots.length] + (rnd() - 0.5) * 1.4;
    const side = (i % 2 === 0 ? 1 : -1) * (0.35 + rnd() * 0.95);
    const x = track(s) + side;
    const z = -s;
    const y = floorY(x, z, park.total || 0) + 0.016;
    const rx = 0.72 + rnd() * 0.82;
    const rz = 0.54 + rnd() * 0.68;
    const seed = rnd() * TAU;
    const c = Math.cos(seed), sn = Math.sin(seed);
    const pt = (u, v) => {
      const px = x + u * rx * c - v * rz * sn;
      const pz = z + u * rx * sn + v * rz * c;
      const py = floorY(px, pz, park.total || 0) + 0.016;
      return [px, py, pz];
    };
    const p0 = pt(-1, -1), p1 = pt(1, -1), p2 = pt(1, 1), p3 = pt(-1, 1);
    verts.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k++) seeds.push(seed);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 1));

  const night = light === 4;
  const skyCol = night ? '#3c5e84' : light === 3 ? '#ffba82' : light === 1 ? '#ffe0ae' : '#b7dfea';
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    customProgramCacheKey: () => 'atmo-puddles-v1',
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: {
      clock: park.time,
      skyCol: { value: rgb(skyCol) },
      sunCol: park.atmo ? park.atmo.sunColor : { value: rgb('#fff3c4') },
      sunDir: park.atmo ? park.atmo.sunDir : { value: new T.Vector3(0.4, 0.5, -0.7).normalize() },
      wetness: { value: 0 },
      raining: { value: 0 },
      softMode: { value: 0 }
    },
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vSeed;
      void main(){
        vUv = uv;
        vSeed = aSeed;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float clock, wetness, raining, softMode;
      uniform vec3 skyCol, sunCol, sunDir;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float vSeed;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3. - 2. * u);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      void main(){
        if (wetness < 0.01) discard;
        float t = clock * (1. - softMode);
        vec2 c = vUv * 2. - 1.;
        float wobble = 0.24 * (noise(vUv * 4.2 + vSeed) - 0.5);
        float mask = 1. - smoothstep(0.56, 0.92, length(c) + wobble);
        if (mask < 0.02) discard;
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = clamp(0.28 + 0.72 * pow(1. - max(0., V.y), 2.8), 0., 1.);
        // 雨滴微涟漪（轻雨或刚雨停时轻颤）
        float ripple = 0.;
        if (raining > 0.05) {
          vec2 cell = floor(vUv * 5.0);
          vec2 lv = fract(vUv * 5.0) - 0.5;
          float ph = fract(t * 0.85 + hash(cell + vSeed));
          float ring = exp(-pow((length(lv) - ph * 0.45) / 0.055, 2.)) * (1. - ph);
          ripple = ring * raining * 0.45;
        }
        vec3 R = reflect(-V, normalize(vec3(ripple * 0.15, 1., -ripple * 0.12)));
        float spec = pow(max(0., dot(R, normalize(sunDir))), 42.) * 0.65;
        vec3 col = mix(vec3(0.14, 0.19, 0.21), skyCol, fres) + sunCol * (spec + ripple * 0.35);
        float distFade = 1. - smoothstep(22., 48., distance(cameraPosition, vWorld));
        float a = mask * (0.28 + 0.36 * fres) * wetness * distFade;
        gl_FragColor = vec4(col, min(0.46, a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmospherePuddles';
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return mesh;
}

function buildCabinSpillMesh(park, light, season) {
  if (light < 3) return null;
  const total = park.total || 0;
  const verts = [], uvs = [], phases = [];

  const addPool = (wx, wz, yaw, w, len, phase) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // 6x6 贴地细分网格，完全顺贴起伏地面，零穿模硬边
    const seg = 6;
    const pt = (u, v) => {
      const lx = (u - 0.5) * w * mix(0.82, 1.25, v);
      const lz = mix(0.15, len, v);
      const px = wx + lx * c + lz * s;
      const pz = wz - lx * s + lz * c;
      const py = floorY(px, pz, total) + 0.038;
      return [px, py, pz];
    };
    for (let iy = 0; iy < seg; iy++) {
      const v0 = iy / seg, v1 = (iy + 1) / seg;
      for (let ix = 0; ix < seg; ix++) {
        const u0 = ix / seg, u1 = (ix + 1) / seg;
        const p00 = pt(u0, v0), p10 = pt(u1, v0), p11 = pt(u1, v1), p01 = pt(u0, v1);
        verts.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
        uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
        for (let k = 0; k < 6; k++) phases.push(phase);
      }
    }
  };

  for (const id of ['hut', 'library']) {
    const h = dwellings[id];
    if (!h || total < h.unlock) continue;
    // 窗外草坪/雪地柔和贴地暖光漫溢光斑（精准避开前景步石与溪坡，绝无生硬边缘）
    addPool(h.x - 3.15, h.z + h.d + 2.75, 0, 3.0, 2.85, 0.2);
    addPool(h.x + 3.15, h.z + h.d + 2.75, 0, 3.0, 2.85, 1.4);
    addPool(h.x + h.w + 0.15, h.z - 0.07, Math.PI * 0.5, 4.0, 4.2, 2.6);
    addPool(h.x - h.w - 0.15, h.z - 0.07, -Math.PI * 0.5, 4.0, 4.2, 3.8);
    if (id === 'hut') {
      // 后墙 yaw = Math.PI，局部 cx = -2.94 对应世界 x = h.x + 2.94
      addPool(h.x + 2.94, h.z - h.d - 0.15, Math.PI, 3.6, 3.8, 5.0);
    }
  }

  if (!verts.length) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPhase', new T.Float32BufferAttribute(phases, 1));

  const warmCol = season === 4 ? '#ffbe70' : '#ffa745';
  const strength = light === 4 ? 0.28 : 0.18;
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    customProgramCacheKey: () => 'atmo-cabin-spill-v1',
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: {
      clock: park.time,
      tint: { value: rgb(warmCol) },
      strength: { value: strength },
      softMode: { value: 0 }
    },
    vertexShader: `
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      void main(){
        vUv = uv;
        vPhase = aPhase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, strength, softMode;
      uniform vec3 tint;
      varying vec2 vUv;
      varying float vPhase;
      void main(){
        float t = clock * (1. - softMode);
        float flicker = 0.93 + 0.07 * sin(t * 5.2 + vPhase) * cos(t * 2.7 + vPhase * 1.4);
        // 丝滑高斯椭圆漫射，四边在边界内完全归零（零矩形硬边）
        vec2 c = (vUv - vec2(0.5, 0.44)) * vec2(2.15, 2.25);
        float r2 = dot(c, c);
        float edgeZero = 1. - smoothstep(0.52, 0.98, length((vUv - 0.5) * 2.0));
        float softPool = exp(-r2 * 2.4) * edgeZero;
        float a = softPool * flicker * strength;
        if (a < 0.004) discard;
        gl_FragColor = vec4(tint, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'AtmosphereCabinSpill';
  mesh.userData.ownMaterial = true;
  mesh.userData.noOcclude = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

function buildMeteorStreaks(park, tier) {
  // 夜空周期性双/单流星光痕（位于天空球内侧，跟随相机，完全无遮挡）
  const streakCount = tier >= 3 ? 3 : 2;
  const group = new T.Group();
  group.name = 'AtmosphereMeteors';
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false,
    customProgramCacheKey: () => 'atmo-meteor-v1',
    uniforms: {
      tint: { value: rgb('#fff6e0') },
      opacity: { value: 0 }
    },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform vec3 tint; uniform float opacity; varying vec2 vUv;
      void main(){
        float core = exp(-pow((vUv.y - 0.5) * 6.5, 2.));
        float tail = pow(clamp(vUv.x, 0., 1.), 2.2) * (1. - smoothstep(0.92, 1.0, vUv.x));
        float head = exp(-pow((vUv.x - 0.95) * 22., 2.)) * exp(-pow((vUv.y - 0.5) * 4.5, 2.));
        float a = (core * tail + head * 1.4) * opacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(vec3(.78, .90, 1.), tint, vUv.x), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  const items = [];
  const geo = new T.PlaneGeometry(36, 1.65);
  for (let i = 0; i < streakCount; i++) {
    const mMat = mat.clone();
    const mesh = new T.Mesh(geo, mMat);
    mesh.userData.ownMaterial = true;
    mesh.userData.shared = i > 0; // 第一个负责释放共享 geo
    mesh.userData.noOcclude = true;
    mesh.visible = false;
    mesh.renderOrder = -4;
    group.add(mesh);
    items.push({ mesh, mat: mMat, period: 7.5 + i * 4.3, offset: i * 3.1, seed: 101 + i * 57 });
  }
  mat.dispose();
  return { group, items };
}

function buildMoonReflection(park, total) {
  // 夜晚水面银蓝月光波纹反光柱（湖泊、溪流与水镜柔和浮光，使用 Additive Sprite/Points 零干扰 R11 射线！）
  // 未解锁湖泊、溪流时只生成镜池的十二个光点。
  const count = (total >= 365 ? 18 : 0) + (total >= 50 ? 12 : 0) + 12;
  const rnd = random(2791);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  let idx = 0;
  // 湖泊月影柱
  if (total >= 365) {
    for (let i = 0; i < 18 && idx < count; i++, idx++) {
      const u = i / 18;
      pos[idx * 3] = -29 + (rnd() - 0.5) * 4.2 + u * 3.6;
      pos[idx * 3 + 1] = lakeY + 0.03;
      pos[idx * 3 + 2] = -47 - u * 14.5;
      seed[idx] = rnd() * TAU;
    }
  }
  // 溪流月影点
  if (total >= 50) {
    for (let i = 0; i < 12 && idx < count; i++, idx++) {
      const x = -14 + i * 2.6 + (rnd() - 0.5) * 1.2;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = streamY + 0.03;
      pos[idx * 3 + 2] = -riverS(x) + (rnd() - 0.5) * 1.6;
      seed[idx] = rnd() * TAU;
    }
  }
  // 水镜月光微点（Points 不是 isMesh，零碰撞 R11）
  const mirrorY = terrain(-38.5, sanctuaryZ(-29.8), total) + 0.08 + 0.065 + 0.03;
  for (; idx < count; idx++) {
    const u = (idx - (count - 12)) / 12;
    pos[idx * 3] = -38.5 + (rnd() - 0.5) * 2.2;
    pos[idx * 3 + 1] = mirrorY;
    pos[idx * 3 + 2] = sanctuaryZ(-24.5) - u * 9.5;
    seed[idx] = rnd() * TAU;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    customProgramCacheKey: () => 'atmo-moon-refl-v1',
    uniforms: { clock: park.time, softMode: { value: 0 }, opacity: { value: 0.58 } },
    vertexShader: `
      attribute float aSeed;
      uniform float clock, softMode;
      varying float vA;
      void main(){
        float t = clock * (1. - softMode);
        vec3 p = position;
        p.x += sin(t * 1.1 + aSeed) * 0.14;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float d = -mv.z;
        vA = (0.45 + 0.55 * pow(0.5 + 0.5 * sin(t * 2.4 + aSeed * 3.), 2.)) * smoothstep(2.5, 8., d) * (1. - smoothstep(32., 72., d));
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(68. / max(1., d), 3., 24.);
      }`,
    fragmentShader: `
      uniform float opacity;
      varying float vA;
      void main(){
        vec2 uv = (gl_PointCoord - 0.5) * vec2(1.0, 2.4);
        float d = length(uv) * 2.;
        if (d > 1.) discard;
        float glow = exp(-d * d * 3.4);
        gl_FragColor = vec4(0.84, 0.93, 1.0, glow * vA * opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pts = new T.Points(geo, mat);
  pts.name = 'AtmosphereMoonReflection';
  pts.userData.ownMaterial = true;
  pts.userData.noOcclude = true;
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  return pts;
}

export class AtmosphereSystem {
  constructor(park) {
    this.park = park;
    this.root = new T.Group();
    this.root.name = 'AtmosphereSystem';
    if (park?.scene) park.scene.add(this.root);

    this.season = 1;
    this.light = 2;
    this.weather = 0;
    this.soft = false;
    this.qualityProfile = defaultAtmosphereProfile(park?.quality ?? 0);

    this.autoAfterRainTimer = 0;
    this.indoorBlend = 0;
    this.windPhase = 0;
    this.windGain = 1;
    this.wetGround = 0;
    this.wetAir = 0;
    this.currentExposure = park?.renderer?.toneMappingExposure ?? 1.06;

    this._sunbeams = null;
    this._morningMist = null;
    this._duskGlow = null;
    this._rainbow = null;
    this._puddles = null;
    this._cabinSpill = null;
    this._meteors = null;
    this._moonRefl = null;
    this._lastRawProfile = null;
    this._resolvedProfile = this.qualityProfile;
  }

  _resolveProfile(qualityProfile) {
    const cur = this._resolvedProfile || this.qualityProfile;
    if (qualityProfile && typeof qualityProfile === 'object') {
      if (qualityProfile === this._lastRawProfile && cur) return cur;
      const tier = qualityProfile.tier ?? this.park?.quality ?? 0;
      const dyn = qualityProfile.dynamicLevel ?? 0;
      if (cur && cur.tier === tier && (cur.dynamicLevel ?? 0) === dyn &&
          cur.sunbeams === (qualityProfile.sunbeams ?? cur.sunbeams) &&
          cur.morningMist === (qualityProfile.morningMist ?? cur.morningMist) &&
          cur.duskGlow === (qualityProfile.duskGlow ?? cur.duskGlow) &&
          cur.rainbow === (qualityProfile.rainbow ?? cur.rainbow) &&
          cur.puddles === (qualityProfile.puddles ?? cur.puddles) &&
          cur.milkyWay === (qualityProfile.milkyWay ?? cur.milkyWay) &&
          cur.meteors === (qualityProfile.meteors ?? cur.meteors) &&
          cur.moonReflection === (qualityProfile.moonReflection ?? cur.moonReflection) &&
          cur.cabinSpill === (qualityProfile.cabinSpill ?? cur.cabinSpill) &&
          cur.dapple === (qualityProfile.dapple ?? cur.dapple) &&
          cur.dappleStrength === (qualityProfile.dappleStrength ?? cur.dappleStrength)) {
        this._lastRawProfile = qualityProfile;
        return cur;
      }
      this._lastRawProfile = qualityProfile;
      this._resolvedProfile = { ...defaultAtmosphereProfile(tier), ...qualityProfile };
      return this._resolvedProfile;
    }
    const tier = this.park?.quality ?? 0;
    if (cur && cur.tier === tier && !cur.dynamicLevel) return cur;
    this._lastRawProfile = null;
    this._resolvedProfile = defaultAtmosphereProfile(tier);
    return this._resolvedProfile;
  }

  _clearVisuals() {
    while (this.root.children.length) {
      disposeGroup(this.root.children[0]);
    }
    this._sunbeams = null;
    this._morningMist = null;
    this._duskGlow = null;
    this._rainbow = null;
    this._puddles = null;
    this._cabinSpill = null;
    this._meteors = null;
    this._moonRefl = null;
  }

  _afterRainFactor() {
    if (this.weather === 5) return 1;
    if (this.autoAfterRainTimer <= 0) return 0;
    return clamp(this.autoAfterRainTimer / AFTER_RAIN_FADE_TAIL, 0, 1);
  }

  _syncAtmoUniforms() {
    const atmo = this.park?.atmo;
    if (!atmo) return;
    const prof = this.qualityProfile;
    const night = this.light === 4;
    const dusk = this.light === 3;
    const effAfterRain = this._afterRainFactor();

    if (atmo.windPhase) atmo.windPhase.value = this.windPhase;
    if (atmo.dappleStrength) {
      const tierMul = prof.dapple ? (prof.dappleStrength ?? 1.0) : 0.25;
      const baseDapple = 0.30 * tierMul;
      const mul = night ? 0.42 : this.weather === 3 ? 0.32 : this.light === 2 ? 1.15 : 0.95;
      atmo.dappleStrength.value = clamp(baseDapple * mul, 0.06, 0.52);
    }
    if (atmo.duskGlow) atmo.duskGlow.value = (dusk && prof.duskGlow) ? 1 : 0;
    if (atmo.milkyWay) atmo.milkyWay.value = (night && prof.milkyWay) ? (prof.tier >= 3 ? 1.25 : 1.0) : 0;
    if (atmo.moonIntensity) atmo.moonIntensity.value = (night && prof.moonReflection) ? 1.0 : 0;
    if (atmo.afterRain) atmo.afterRain.value = this.wetGround;
  }

  setTheme({ season = 1, light = 2, weather = 0, qualityProfile = null, soft = false } = {}) {
    this.season = season;
    this.light = light;
    this.weather = clamp(Math.round(weather || 0), 0, 5);
    this.soft = !!soft;
    this.qualityProfile = this._resolveProfile(qualityProfile);
    if (this.weather === 2 || this.weather === 3 || this.weather === 4) this.autoAfterRainTimer = 0;

    this._clearVisuals();

    const prof = this.qualityProfile;
    const sunDir = (this.park?.atmo?.sunDir?.value || this.park?.rig?.sunDir || new T.Vector3(0.45, 0.52, -0.72)).clone().normalize();
    const night = this.light === 4;
    const dusk = this.light === 3;

    if (prof.sunbeams && !night && (prof.sunbeamCount ?? 0) > 0) {
      this._sunbeams = buildSunbeamMesh(prof.sunbeamCount, this.park, sunDir, this.light, this.season, this.weather, prof.tier);
      if (this._sunbeams) this.root.add(this._sunbeams);
    }

    if (prof.morningMist) {
      this._morningMist = buildMorningMistMesh(this.park, this.light, this.season, this.weather, prof.tier);
      if (this._morningMist) this.root.add(this._morningMist);
    }

    if (prof.duskGlow && dusk) {
      this._duskGlow = buildDuskGlowMesh(this.park, sunDir);
      if (this._duskGlow) this.root.add(this._duskGlow);
    }

    if (prof.rainbow) {
      this._rainbow = buildRainbowMesh(this.park, sunDir, prof.tier);
      if (this._rainbow) this.root.add(this._rainbow);
    }

    if (prof.puddles && this.season !== 4) {
      this._puddles = buildPuddlesMesh(this.park, this.light, this.season, prof.tier);
      if (this._puddles) this.root.add(this._puddles);
    }

    if (prof.cabinSpill && this.light >= 3) {
      this._cabinSpill = buildCabinSpillMesh(this.park, this.light, this.season);
      if (this._cabinSpill) this.root.add(this._cabinSpill);
    }

    if (prof.meteors && night) {
      this._meteors = buildMeteorStreaks(this.park, prof.tier);
      if (this._meteors) this.root.add(this._meteors.group);
    }

    if (prof.moonReflection && night) {
      this._moonRefl = buildMoonReflection(this.park, this.park?.total || 0);
      if (this._moonRefl) this.root.add(this._moonRefl);
    }

    // 重建或室外切换主题时立即归零室内曝光混合，确保冬日正午室外 toneMappingExposure === 0.98 严格精确
    const isIndoor = !!this.park?.indoor;
    this.indoorBlend = isIndoor ? 1 : 0;
    const targetExp = isIndoor
      ? computeIndoorExposure(this.season, this.light)
      : computeOutdoorExposure(this.season, this.light, this.weather);
    this.currentExposure = targetExp;
    if (this.park?.renderer) this.park.renderer.toneMappingExposure = targetExp;

    this._syncVisibilityAndUniforms(0, 0, this.park?.x || 0, this.park?.y || 1.6, this.park?.z || 0, isIndoor);
    this._syncAtmoUniforms();
  }

  setWeather(weather, { fromRain = false } = {}) {
    const next = clamp(Math.round(weather || 0), 0, 5);
    const wasRain = fromRain || this.weather === 3;
    this.weather = next;
    if (next === 5 || next === 2) {
      this.autoAfterRainTimer = 0;
    } else if (wasRain && (next === 0 || next === 1)) {
      this.autoAfterRainTimer = AFTER_RAIN_AUTO_DURATION;
    } else if (next === 3 || next === 4) {
      this.autoAfterRainTimer = 0;
    }

    // 室外天气切换立即刷新基准曝光（室外冬日正午 weather=0 必为 0.98）
    if (!this.park?.indoor) {
      this.indoorBlend = 0;
      const exp = computeOutdoorExposure(this.season, this.light, this.weather);
      this.currentExposure = exp;
      if (this.park?.renderer) this.park.renderer.toneMappingExposure = exp;
    }
    this._syncVisibilityAndUniforms(this.park?.time?.value || 0, 0, this.park?.x || 0, this.park?.y || 1.6, this.park?.z || 0, !!this.park?.indoor);
    this._syncAtmoUniforms();
  }

  _syncVisibilityAndUniforms(t, dt, x, y, z, indoor) {
    const prof = this.qualityProfile;
    const afterRain = this._afterRainFactor();
    const softVal = this.soft ? 1 : 0;
    // 天气切换不重建天空球；高空观察时收敛地面雾，留下云岛、山脊与地表的层次。
    const cover = this.park?.rig?.horizon?.userData?.cloudCover;
    const targetCover = this.weather === 3 ? 1 : this.weather === 4 ? .72 : this.weather === 2 ? .55 : .16 * afterRain;
    const blend = this.soft ? 1 : 1 - Math.exp(-dt * 2.6);
    if (cover) cover.value = mix(cover.value, targetCover, blend);
    const sky = smooth(5, 30, y) * (this.park?.flight?.air || 0);
    const mist = this.park?.atmo?.mistStrength;
    if (mist) {
      if (this._lastMist !== mist.value) this._landMist = mist.value;
      const relief = this.weather === 2 || this.weather === 3 ? .16 : .52;
      mist.value = this._lastMist = this._landMist * (1 - sky * relief);
    }

    if (this._sunbeams) {
      this._sunbeams.visible = !indoor && !!prof.sunbeams && this.light !== 4;
      this._sunbeams.material.uniforms.softMode.value = softVal;
      const weatherGain = this.weather === 3 ? .12 : this.weather === 4 ? .24 : this.weather === 2 ? .58 : 1 + .16 * afterRain;
      this._sunbeams.material.uniforms.amount.value = this._sunbeams.userData.baseAmount * weatherGain * (this.soft ? .42 : 1) * (1 - sky * .68);
    }

    if (this._morningMist) {
      const wantMist = this.weather === 2 ? 0.34 : this.light === 1 ? 0.25 : afterRain > 0 ? 0.19 * afterRain : 0;
      this._morningMist.visible = !!prof.morningMist && wantMist > 0.005;
      this._morningMist.material.uniforms.opacity.value = wantMist;
      this._morningMist.material.uniforms.softMode.value = softVal;
    }

    if (this._duskGlow) {
      this._duskGlow.visible = !!prof.duskGlow && this.light === 3;
      this._duskGlow.position.set(x, y + 32, z);
    }

    if (this._rainbow) {
      const showBow = !!prof.rainbow && afterRain > 0.01 && (this.light !== 4 || prof.tier >= 3);
      this._rainbow.visible = showBow;
      if (showBow) {
        const dir = this._rainbow.userData.antiSunDir;
        this._rainbow.position.set(x + dir.x * 82, Math.max(0, y - 2), z + dir.z * 82);
        this._rainbow.material.uniforms.opacity.value = (this.light === 4 ? 0.22 : 0.48) * afterRain;
      }
    }

    if (this._puddles) {
      const wetness = this.weather === 3 ? 0.85 : afterRain > 0 ? 0.92 * afterRain : 0;
      this._puddles.visible = !!prof.puddles && this.season !== 4 && wetness > 0.01;
      this._puddles.material.uniforms.wetness.value = wetness;
      this._puddles.material.uniforms.raining.value = this.weather === 3 ? 1 : afterRain * 0.18;
      this._puddles.material.uniforms.softMode.value = softVal;
    }

    if (this._cabinSpill) {
      this._cabinSpill.visible = !!prof.cabinSpill && this.light >= 3;
      this._cabinSpill.material.uniforms.softMode.value = softVal;
    }

    if (this._moonRefl) {
      this._moonRefl.visible = !!prof.moonReflection && this.light === 4;
      this._moonRefl.material.uniforms.softMode.value = softVal;
    }

    if (this._meteors) {
      const showMeteors = !this.soft && !!prof.meteors && this.light === 4;
      this._meteors.group.visible = showMeteors;
      if (showMeteors) {
        this._meteors.group.position.set(x, y, z);
        const items = this._meteors.items;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const cyc = Math.floor((t + item.offset) / item.period);
          const ph = ((t + item.offset) % item.period) / item.period;
          const activeDur = 0.14;
          if (ph > activeDur) {
            item.mesh.visible = false;
            continue;
          }
          const u = ph / activeDur;
          if (item._lastCyc !== cyc) {
            item._lastCyc = cyc;
            const r = random(item.seed + cyc * 97);
            item._az = r() * TAU;
            item._el = 0.42 + r() * 0.34;
          }
          const az = item._az, el = item._el;
          const dist = 310;
          const sx = Math.cos(az) * Math.cos(el) * dist;
          const sy = Math.sin(el) * dist;
          const sz = Math.sin(az) * Math.cos(el) * dist;
          const tx = -Math.sin(az) * 78 * u;
          const ty = -42 * u;
          const tz = Math.cos(az) * 78 * u;
          item.mesh.visible = true;
          item.mesh.position.set(sx + tx, sy + ty, sz + tz);
          item.mesh.lookAt(x, y, z);
          item.mesh.rotateZ(-0.48);
          item.mat.uniforms.opacity.value = Math.sin(u * Math.PI) * 0.88;
        }
      }
    }
  }

  update(t = 0, dt = 0.016, state = _emptyState) {
    const x = state.x ?? this.park?.x ?? 0;
    const y = state.y ?? this.park?.y ?? 1.66;
    const z = state.z ?? this.park?.z ?? 0;
    const indoor = !!(state.indoor ?? this.park?.indoor);
    this.soft = !!(state.soft ?? this.park?.soft);
    if (state.qualityProfile) {
      this.qualityProfile = this._resolveProfile(state.qualityProfile);
    }

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    advanceWeather(this,safeDt);
    if (this.autoAfterRainTimer > 0 && safeDt > 0) {
      this.autoAfterRainTimer = Math.max(0, this.autoAfterRainTimer - safeDt);
    }

    // 平滑室内/室外曝光适应（冬日正午室外严格收敛并锁定 0.98）
    const targetBlend = indoor ? 1 : 0;
    if (this.soft || safeDt === 0) {
      this.indoorBlend = targetBlend;
    } else {
      const rate = 1 - Math.exp(-safeDt * 2.8);
      this.indoorBlend = mix(this.indoorBlend, targetBlend, rate);
      if (Math.abs(this.indoorBlend - targetBlend) < 0.0005) this.indoorBlend = targetBlend;
    }

    const outExp = computeOutdoorExposure(this.season, this.light, this.weather);
    const inExp = computeIndoorExposure(this.season, this.light);
    this.currentExposure = this.indoorBlend === 0 ? outExp : this.indoorBlend === 1 ? inExp : mix(outExp, inExp, this.indoorBlend);
    if (this.park?.renderer) {
      this.park.renderer.toneMappingExposure = this.currentExposure;
    }

    this._syncVisibilityAndUniforms(t, safeDt, x, y, z, indoor);
    this._syncAtmoUniforms();
  }

  getState() {
    const prof = this.qualityProfile;
    const afterRain = this._afterRainFactor();
    const indoor = !!this.park?.indoor;
    return {
      sunbeams: !indoor && !!prof.sunbeams && this.light !== 4,
      dapple: !!prof.dapple,
      morningMist: !!prof.morningMist && (this.light === 1 || this.weather === 2 || afterRain > 0.01),
      duskGlow: !!prof.duskGlow && this.light === 3,
      rainbow: !!prof.rainbow && afterRain > 0.01 && (this.light !== 4 || prof.tier >= 3),
      puddles: !!prof.puddles && this.season !== 4 && (this.weather === 3 || afterRain > 0.01),
      milkyWay: !!prof.milkyWay && this.light === 4,
      meteors: !this.soft && !!prof.meteors && this.light === 4,
      moonReflection: !!prof.moonReflection && this.light === 4,
      cabinSpill: !!prof.cabinSpill && this.light >= 3,
      exposure: +this.currentExposure.toFixed(6),
      indoorBlend: +this.indoorBlend.toFixed(4),
      weather: this.weather,
      afterRainActive: afterRain > 0.01,
      afterRainBlend: +afterRain.toFixed(4),
      windPhase: +this.windPhase.toFixed(4),
      windGain: +this.windGain.toFixed(4), wetGround: +this.wetGround.toFixed(4), wetAir: +this.wetAir.toFixed(4)
    };
  }

  dispose() {
    this._clearVisuals();
    this.root.removeFromParent();
  }
}
