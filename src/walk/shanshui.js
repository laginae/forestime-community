// SPDX-License-Identifier: MPL-2.0
// v1.32 (R01, R05): Eastern Shanshui Landscape & Waterside Academy Architecture.
// Spatial sequence branching off existing Bamboo Grove (幽深竹海) along a verified 4-season
// tree-free corridor: Branch Entrance & Return Signpost -> Mossy Stone Path & Roadside Stele ->
// Mossy Stone Steps -> Arched Stream Bridge -> Waterside Pavilion -> Waterside Academy.
// Zero edits to existing 12 sanctuaries, 9 landmarks, 6 cinematic routes, or atlas.js.
// Localized & independently toggleable Shanshui style (NO global ink-wash filter).
// Strict CSP: zero runtime style tags, zero external URLs, lean merged Batch meshes, 0 leaks.

import * as T from './three.module.min.js';
import { clamp, mix, smooth, random } from './atlas.js';
import { Batch, TAU, rgb, tint, tone, makeSign, disposeGroup, clearGroup } from './geometry.js';
import { haloMap } from './craft.js';
import { macroTerrainY } from './openworld.js';

// ---------------------------------------------------------------------------
// Frozen Spatial & Architectural Constants (Verified 4-Season Unobstructed)
// ---------------------------------------------------------------------------
export const ACADEMY_BOUNDS = Object.freeze({
  minX: 77.0,
  maxX: 109.2,
  minZ: -91.2,
  maxZ: -78.5,
  centerX: 95.0,
  centerZ: -86.0,
  waterY: 4.88,
  poolBedY: 4.79,
  terraceY: 5.04,
  pavilionY: 5.10,
  verandaY: 5.12,
  academyY: 5.40,
  bridgeStartX: 95.0,
  bridgeEndX: 100.2,
  bridgeZ: -86.6,
  bridgeArch: 0.46,
  stairStartX: 86.6,
  stairEndX: 93.4,
  stairZ: -86.8,
  stairSteps: 16,
  stairStartY: 3.58
});

export const ACADEMY_ACTION_TYPES = Object.freeze({
  STELE: 'academy-stele',
  PAVILION: 'academy-pavilion',
  DESK: 'academy-desk',
  RETURN_CABIN: 'academy-return-cabin'
});

const RETURN_CABIN_TARGET = Object.freeze({
  id: 'hut',
  name: '林间木屋',
  x: -12.0,
  y: 1.51,
  z: -34.0
});

// Independent Academy Places table (never alters existing 12 sanctuaries or 9 region landmarks)
export const ACADEMY_PLACES = Object.freeze([
  Object.freeze({
    id: 'bamboo-path',
    region: 'bamboo',
    name: '竹径石阶',
    subtitle: '幽深竹海支路 · 路边石刻与归途指路牌',
    x: 83.2,
    y: 3.38,
    z: -87.0,
    visit: Object.freeze({ x: 80.4, y: 3.26, z: -87.0, yaw: 1.57, pitch: 0.04 }),
    returnTarget: RETURN_CABIN_TARGET
  }),
  Object.freeze({
    id: 'waterside-pavilion',
    region: 'bamboo',
    name: '竹径水榭',
    subtitle: '凭栏听风铃 · 单卡静读',
    x: 99.6,
    y: 5.10,
    z: -81.6,
    visit: Object.freeze({ x: 99.15, y: 5.10, z: -81.6, yaw: 1.57, pitch: 0.03 }),
    returnTarget: RETURN_CABIN_TARGET
  }),
  Object.freeze({
    id: 'waterside-academy',
    region: 'bamboo',
    name: '临水书院',
    subtitle: '青瓦纸窗 · 案头背诵与回想',
    x: 105.4,
    y: 5.40,
    z: -86.4,
    visit: Object.freeze({ x: 101.6, y: 5.04, z: -86.4, yaw: 1.57, pitch: 0.06 }),
    deskSpot: Object.freeze({ x: 104.55, y: 5.40, z: -86.4, yaw: 1.57, pitch: -0.04 }),
    returnTarget: RETURN_CABIN_TARGET
  })
]);

const ACADEMY_CAMERAS = Object.freeze({
  overlook: Object.freeze({
    id: 'overlook',
    label: '竹径远眺 · 山水书院全景',
    pos: Object.freeze([89.6, 9.8, -78.8]),
    target: Object.freeze([101.5, 5.6, -86.2]),
    fov: 58,
    duration: 0.95
  }),
  stele: Object.freeze({
    id: 'stele',
    label: '竹径石刻 · 题名近景',
    pos: Object.freeze([84.4, 4.88, -86.1]),
    target: Object.freeze([85.2, 4.42, -88.45]),
    fov: 56,
    duration: 0.70
  }),
  pavilion: Object.freeze({
    id: 'pavilion',
    label: '水榭凭栏 · 单卡观山',
    pos: Object.freeze([99.55, 6.66, -82.22]),
    target: Object.freeze([101.60, 6.42, -81.40]),
    fov: 58,
    duration: 0.75
  }),
  desk: Object.freeze({
    id: 'desk',
    label: '临水书案 · 案头清读',
    pos: Object.freeze([104.92, 6.82, -86.96]),
    target: Object.freeze([106.60, 6.37, -85.92]),
    fov: 56,
    duration: 0.75
  })
});

const PET_WAIT_SPOT = Object.freeze({
  x: 102.55,
  y: 5.12,
  z: -88.15,
  yaw: 0.72,
  surface: 'academy-veranda',
  label: '书院檐下石台',
  reachable: true,
  approach: Object.freeze({ x: 101.6, y: 5.04, z: -88.0 })
});

const STELE_POS = Object.freeze({ x: 85.2, y: 3.60, z: -88.45 });
const BRANCH_SIGN_POS = Object.freeze({ x: 78.6, z: -85.2 });
const RETURN_SIGN_POS = Object.freeze({ x: 94.1, z: -88.25 });

const NO_SURFACE_HIT = Object.freeze({ hit: false, y: 0, surface: '', normalY: 1 });
const EMPTY_ARRAY = Object.freeze([]);

// Pre-computed collision primitives inside the academy complex (wide, unobstructed doorways & paths!)
// Circles: { x, z, r, reason }
const COLLISION_CIRCLES = Object.freeze([
  Object.freeze({ x: 78.6, z: -85.2, r: 0.28, reason: 'branch-sign' }),
  Object.freeze({ x: 85.2, z: -88.45, r: 0.50, reason: 'stele' }),
  Object.freeze({ x: 94.1, z: -88.25, r: 0.28, reason: 'return-sign' }),
  // Pavilion corner pillars
  Object.freeze({ x: 97.75, z: -83.15, r: 0.20, reason: 'pavilion-pillar' }),
  Object.freeze({ x: 101.45, z: -83.15, r: 0.20, reason: 'pavilion-pillar' }),
  Object.freeze({ x: 97.75, z: -80.05, r: 0.20, reason: 'pavilion-pillar' }),
  Object.freeze({ x: 101.45, z: -80.05, r: 0.20, reason: 'pavilion-pillar' }),
  // Academy veranda front pillars (leaves 2.2m center steps & south pet perch completely open)
  Object.freeze({ x: 102.2, z: -88.58, r: 0.18, reason: 'veranda-pillar' }),
  Object.freeze({ x: 102.2, z: -84.22, r: 0.18, reason: 'veranda-pillar' }),
  // Curated framing pines (placed clear of all walk corridors & sightlines)
  Object.freeze({ x: 81.8, z: -84.2, r: 0.44, reason: 'pine' }),
  Object.freeze({ x: 89.2, z: -84.2, r: 0.44, reason: 'pine' }),
  Object.freeze({ x: 92.4, z: -89.8, r: 0.44, reason: 'pine' }),
  Object.freeze({ x: 105.6, z: -79.4, r: 0.44, reason: 'pine' }),
  Object.freeze({ x: 106.8, z: -90.4, r: 0.44, reason: 'pine' })
]);

// Axis-aligned boxes: { minX, maxX, minZ, maxZ, reason }
const COLLISION_BOXES = Object.freeze([
  // Bridge side curbs & guard rails (walkable deck z in [-87.55, -85.65], 1.9m clear!)
  Object.freeze({ minX: 95.0, maxX: 100.2, minZ: -88.02, maxZ: -87.64, reason: 'bridge-rail-south' }),
  Object.freeze({ minX: 95.0, maxX: 100.2, minZ: -85.56, maxZ: -85.18, reason: 'bridge-rail-north' }),
  // Deep creek / reflecting pond water basins outside walkable bridge/terraces/pavilion
  Object.freeze({ minX: 95.05, maxX: 100.15, minZ: -89.55, maxZ: -87.75, reason: 'creek-water-south' }),
  Object.freeze({ minX: 95.05, maxX: 99.25, minZ: -85.45, maxZ: -83.45, reason: 'creek-water-north' }),
  Object.freeze({ minX: 95.05, maxX: 97.45, minZ: -83.45, maxZ: -79.45, reason: 'creek-water-nw' }),
  // Waterside Pavilion railings (leaves 2.0m courtyard entrance x in [99.35, 101.35] open!)
  Object.freeze({ minX: 97.48, maxX: 97.78, minZ: -83.42, maxZ: -79.78, reason: 'pavilion-rail-west' }),
  Object.freeze({ minX: 97.48, maxX: 101.72, minZ: -80.02, maxZ: -79.72, reason: 'pavilion-rail-south' }),
  Object.freeze({ minX: 101.48, maxX: 101.78, minZ: -83.42, maxZ: -79.78, reason: 'pavilion-rail-east' }),
  Object.freeze({ minX: 97.48, maxX: 99.28, minZ: -83.48, maxZ: -83.18, reason: 'pavilion-rail-nw' }),
  // Pavilion reading lectern facing East vista (standing cleanly at x=99.15, z=-81.6)
  Object.freeze({ minX: 100.28, maxX: 100.98, minZ: -82.02, maxZ: -80.98, reason: 'pavilion-lectern' }),
  // Academy solid walls (wide 2.2m West entrance doorway z in [-87.48, -85.32] 100% open!)
  Object.freeze({ minX: 103.35, maxX: 107.75, minZ: -84.18, maxZ: -83.88, reason: 'academy-wall-north' }),
  Object.freeze({ minX: 103.35, maxX: 107.75, minZ: -88.92, maxZ: -88.62, reason: 'academy-wall-south' }),
  Object.freeze({ minX: 107.45, maxX: 107.75, minZ: -88.92, maxZ: -83.88, reason: 'academy-wall-east' }),
  Object.freeze({ minX: 103.38, maxX: 103.65, minZ: -85.32, maxZ: -83.88, reason: 'academy-wall-wn' }),
  Object.freeze({ minX: 103.38, maxX: 103.65, minZ: -88.92, maxZ: -87.48, reason: 'academy-wall-ws' }),
  // Interior wooden reading desk (standing clearly at x=104.55, z=-86.4)
  Object.freeze({ minX: 105.54, maxX: 106.46, minZ: -87.24, maxZ: -85.56, reason: 'academy-desk' })
]);

// ---------------------------------------------------------------------------
// Pure Analytical Surface, Collision & Coordinate Helpers (Zero DOM)
// ---------------------------------------------------------------------------
export function pathCenterZ(x) {
  const u = clamp((x - 77.8) / 8.8, 0, 1);
  return -86.80 + 0.35 * Math.sin(u * Math.PI);
}

export function bridgeDeckY(x) {
  const u = clamp((x - ACADEMY_BOUNDS.bridgeStartX) / (ACADEMY_BOUNDS.bridgeEndX - ACADEMY_BOUNDS.bridgeStartX), 0, 1);
  return ACADEMY_BOUNDS.terraceY + ACADEMY_BOUNDS.bridgeArch * Math.sin(u * Math.PI);
}

export function stairStepY(x) {
  const len = ACADEMY_BOUNDS.stairEndX - ACADEMY_BOUNDS.stairStartX;
  const idx = clamp(Math.floor(((x - ACADEMY_BOUNDS.stairStartX) / len) * ACADEMY_BOUNDS.stairSteps), 0, ACADEMY_BOUNDS.stairSteps - 1);
  return mix(ACADEMY_BOUNDS.stairStartY, ACADEMY_BOUNDS.terraceY, (idx + 1) / ACADEMY_BOUNDS.stairSteps);
}

export function getAcademyPlaces() {
  return ACADEMY_PLACES;
}

export function getAcademyPlaceById(id) {
  if (!id) return null;
  for (let i = 0; i < ACADEMY_PLACES.length; i++) {
    if (ACADEMY_PLACES[i].id === id) return ACADEMY_PLACES[i];
  }
  return null;
}

export function getAcademyCameras() {
  return ACADEMY_CAMERAS;
}

export function getPetWaitSpot() {
  return PET_WAIT_SPOT;
}

export function getStelePosition() {
  return STELE_POS;
}

export function isAcademyWaterBlocked(x, z) {
  if (x < 94.9 || x > 100.3 || z < -89.6 || z > -79.4) return false;
  // Walkable bridge deck is clear
  if (x >= 95.0 && x <= 100.2 && z >= -87.64 && z <= -85.56) return false;
  // Walkable pavilion deck is clear
  if (x >= 97.5 && x <= 101.7 && z >= -83.4 && z <= -79.8) return false;
  // Walkable west & east terraces are clear
  if (x <= 95.05 || x >= 100.15) return false;
  return true;
}

function writeSurface(out, hit, y, surface, normalY) {
  if (out && typeof out === 'object') {
    out.hit = hit;
    out.y = y;
    out.surface = surface;
    out.normalY = normalY;
    return out;
  }
  return { hit, y, surface, normalY };
}

/**
 * Exact analytical walkable surface sampler for all Academy structures.
 * Matches visible top mesh faces within <= 0.008m across flagstones, stairs, bridge, pavilion & study hall.
 * Supports optional `out` object for 0 B/frame allocation in park.js hot loops.
 */
export function sampleAcademySurface(x, z, totalOrOut = 0, maybeOut = null) {
  let total = 0;
  let out = (maybeOut && typeof maybeOut === 'object') ? maybeOut : null;
  if (totalOrOut && typeof totalOrOut === 'object') {
    out = totalOrOut;
  } else if (Number.isFinite(totalOrOut)) {
    total = totalOrOut;
  }

  // Fast AABB reject outside Academy complex (0 allocations in all baseline scenarios!)
  if (x < 77.6 || x > 107.75 || z < -88.95 || z > -79.72) {
    return out ? writeSurface(out, false, 0, '', 1) : NO_SURFACE_HIT;
  }

  // 1. Waterside Academy Study Hall Floor (x: 103.50..107.60, z: -88.80..-84.00)
  if (x >= 103.50 && x <= 107.65 && z >= -88.85 && z <= -83.95) {
    return writeSurface(out, true, ACADEMY_BOUNDS.academyY, 'academy', 1);
  }

  // 2. Academy Entrance Steps (2 crisp granite steps: 5.12 -> 5.26 -> 5.40)
  if (x >= 102.60 && x < 103.50 && z >= -87.50 && z <= -85.30) {
    const sy = x < 103.05 ? 5.26 : ACADEMY_BOUNDS.academyY;
    return writeSurface(out, true, sy, 'stairs', 1);
  }

  // 3. Academy Outdoor Veranda & Pet Waiting Terrace (x: 102.00..103.50, z: -88.85..-83.95)
  if (x >= 102.00 && x < 103.50 && z >= -88.85 && z <= -83.95) {
    return writeSurface(out, true, ACADEMY_BOUNDS.verandaY, 'stone', 1);
  }

  // 4. Waterside Pavilion Deck (x: 97.50..101.70, z: -83.40..-79.80)
  if (x >= 97.48 && x <= 101.72 && z >= -83.40 && z <= -79.78) {
    return writeSurface(out, true, ACADEMY_BOUNDS.pavilionY, 'pavilion', 1);
  }

  // 5. Pavilion Stone Threshold Step (x: 99.30..101.65, z: -83.85..-83.40)
  if (x >= 99.28 && x <= 101.68 && z >= -83.85 && z < -83.40) {
    return writeSurface(out, true, 5.07, 'stairs', 1);
  }

  // 6. East Stone Courtyard Quay (x: 100.20..102.00, z: -88.85..-83.85)
  if (x >= 100.20 && x < 102.00 && z >= -88.85 && z <= -83.85) {
    return writeSurface(out, true, ACADEMY_BOUNDS.terraceY, 'stone', 1);
  }

  // 7. Arched Stream Bridge (x: 95.00..100.20, z: -87.75..-85.45)
  if (x >= ACADEMY_BOUNDS.bridgeStartX && x < ACADEMY_BOUNDS.bridgeEndX && z >= -87.75 && z <= -85.45) {
    const span = ACADEMY_BOUNDS.bridgeEndX - ACADEMY_BOUNDS.bridgeStartX;
    const u = clamp((x - ACADEMY_BOUNDS.bridgeStartX) / span, 0, 1);
    const y = ACADEMY_BOUNDS.terraceY + ACADEMY_BOUNDS.bridgeArch * Math.sin(u * Math.PI);
    const dydx = (ACADEMY_BOUNDS.bridgeArch * Math.PI / span) * Math.cos(u * Math.PI);
    const normalY = 1 / Math.sqrt(1 + dydx * dydx);
    return writeSurface(out, true, y, 'bridge', normalY);
  }

  // 8. West Stone Bridge Landing (x: 93.40..95.00, z: -88.70..-85.20)
  if (x >= ACADEMY_BOUNDS.stairEndX && x < ACADEMY_BOUNDS.bridgeStartX && z >= -88.70 && z <= -85.20) {
    return writeSurface(out, true, ACADEMY_BOUNDS.terraceY, 'stone', 1);
  }

  // 9. Mossy Bamboo Stone Stairs (16 broad granite treads climbing 3.58 -> 5.04)
  if (x >= ACADEMY_BOUNDS.stairStartX && x < ACADEMY_BOUNDS.stairEndX && z >= -88.15 && z <= -85.45) {
    return writeSurface(out, true, stairStepY(x), 'stairs', 0.98);
  }

  // 10. Lower Mossy Flagstone Path (x: 77.80..86.60, curved centerline)
  if (x >= 77.75 && x < ACADEMY_BOUNDS.stairStartX) {
    const cz = pathCenterZ(x);
    if (Math.abs(z - cz) <= 1.42) {
      const y = macroTerrainY(x, z, total) + 0.045;
      return writeSurface(out, true, y, 'stone', 0.995);
    }
  }

  return out ? writeSurface(out, false, 0, '', 1) : NO_SURFACE_HIT;
}

/**
 * Smooth circle-vs-AABB & circle-vs-circle collision resolver for the Academy complex.
 * Keeps traveler clear of pillars, railings, walls, reading desk, stele, and deep creek banks
 * while keeping the bridge, stairs, pavilion entrance, and academy doorway wide and unobstructed.
 */
export function resolveAcademyCollision(x, z, radiusOrOut = 0.36, maybeOut = null) {
  let radius = 0.36;
  let out = (maybeOut && typeof maybeOut === 'object') ? maybeOut : null;
  if (radiusOrOut && typeof radiusOrOut === 'object') {
    out = radiusOrOut;
  } else if (Number.isFinite(radiusOrOut)) {
    radius = radiusOrOut;
  }
  const r = clamp(radius, 0.08, 1.2);
  let rx = x;
  let rz = z;
  let collided = false;
  let reason = '';

  // Fast AABB exit outside complex
  if (rx + r < ACADEMY_BOUNDS.minX || rx - r > ACADEMY_BOUNDS.maxX || rz + r < ACADEMY_BOUNDS.minZ || rz - r > ACADEMY_BOUNDS.maxZ) {
    if (out) {
      out.x = rx; out.z = rz; out.collided = false; out.blocked = false; out.reason = '';
      return out;
    }
    return { x: rx, z: rz, collided: false, blocked: false, reason: '' };
  }

  // Two relaxation passes ensure clean corner sliding without snagging
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < COLLISION_BOXES.length; i++) {
      const b = COLLISION_BOXES[i];
      const cx = clamp(rx, b.minX, b.maxX);
      const cz = clamp(rz, b.minZ, b.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      collided = true;
      if (!reason) reason = b.reason;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = r - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      } else {
        // Center is inside box: push out along nearest edge
        const dLeft = Math.abs(rx - b.minX);
        const dRight = Math.abs(b.maxX - rx);
        const dTop = Math.abs(rz - b.minZ);
        const dBot = Math.abs(b.maxZ - rz);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) rx = b.minX - r;
        else if (m === dRight) rx = b.maxX + r;
        else if (m === dTop) rz = b.minZ - r;
        else rz = b.maxZ + r;
      }
    }

    for (let i = 0; i < COLLISION_CIRCLES.length; i++) {
      const c = COLLISION_CIRCLES[i];
      const minD = c.r + r;
      const dx = rx - c.x;
      const dz = rz - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      collided = true;
      if (!reason) reason = c.reason;
      const d = Math.sqrt(d2);
      if (d > 1e-6) {
        const push = minD - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      } else {
        rx += minD;
      }
    }
  }

  if (out) {
    out.x = rx;
    out.z = rz;
    out.collided = collided;
    out.blocked = collided;
    out.reason = reason;
    return out;
  }
  return { x: rx, z: rz, collided, blocked: collided, reason };
}

const _canStandScratch = { x: 0, z: 0, collided: false, blocked: false, reason: '' };
export function canStandAcademy(x, z, radius = 0.32) {
  if (x < ACADEMY_BOUNDS.minX || x > ACADEMY_BOUNDS.maxX || z < ACADEMY_BOUNDS.minZ || z > ACADEMY_BOUNDS.maxZ) {
    return true;
  }
  resolveAcademyCollision(x, z, radius, _canStandScratch);
  return !_canStandScratch.collided;
}

// ---------------------------------------------------------------------------
// Localized Materials & Shaders (Zero Global Ink-Wash Filter!)
// ---------------------------------------------------------------------------
function makeWetStoneMaterial(park, shanshuiU, wetnessU) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'shanshui-wet-stone-v1';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uShanshui = shanshuiU;
    shader.uniforms.uWetness = wetnessU;
    shader.uniforms.uSunDir = park?.atmo?.sunDir || { value: new T.Vector3(0.42, 0.55, -0.72) };
    shader.uniforms.uSunCol = park?.atmo?.sunColor || { value: rgb('#fff3c4') };
    shader.uniforms.uNight = park?.atmo?.night || { value: 0 };
    shader.vertexShader = 'varying vec3 vSsWorld; varying vec3 vSsNrm;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vSsWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
       vSsNrm = normalize(mat3(modelMatrix) * objectNormal);`
    );
    shader.fragmentShader = `
      varying vec3 vSsWorld; varying vec3 vSsNrm;
      uniform float uShanshui, uWetness, uNight;
      uniform vec3 uSunDir, uSunCol;
    ` + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float wetAmt = clamp(uWetness * (0.45 + 0.55 * uShanshui), 0.0, 1.0);
       vec3 ssV = normalize(cameraPosition - vSsWorld);
       vec3 ssN = normalize(vSsNrm);
       float ssUp = smoothstep(0.55, 0.95, ssN.y);
       float dampDark = 1.0 - 0.14 * wetAmt * ssUp;
       float ssSpec = pow(max(0.0, dot(reflect(-ssV, ssN), normalize(uSunDir))), 26.0) * wetAmt * ssUp * (1.0 - 0.55 * uNight);
       float ssFres = pow(1.0 - max(0.0, dot(ssV, ssN)), 3.2) * wetAmt * ssUp * 0.12;
       outgoingLight = outgoingLight * dampDark + uSunCol * ssSpec * 0.28 + vec3(0.76, 0.84, 0.88) * ssFres;
       #include <opaque_fragment>`
    );
  };
  return mat;
}

function makeShojiPaperMaterial(glowU, glowColU, baseColU) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: true,
    depthWrite: true,
    customProgramCacheKey: () => 'shanshui-shoji-paper-v1',
    uniforms: {
      uGlow: glowU,
      uGlowCol: glowColU,
      uBaseCol: baseColU
    },
    vertexShader: `
      varying vec3 vCol;
      varying vec3 vLocal;
      void main() {
        vCol = color;
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vCol;
      varying vec3 vLocal;
      uniform float uGlow;
      uniform vec3 uGlowCol, uBaseCol;
      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        // Subtle handmade Xuan-paper fiber texture + gentle center warmth (strictly non-blowout!)
        float fiber = (hash2(floor(vLocal.xz * 42.0 + vLocal.y * 38.0)) - 0.5) * 0.045;
        float warmCenter = 0.88 + 0.12 * sin(vLocal.y * 2.2);
        vec3 col = mix(uBaseCol * vCol, uGlowCol, clamp(uGlow * 0.82, 0.0, 0.86));
        col = clamp(col * warmCenter + fiber, 0.0, 0.86);
        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function makeCreekWaterMaterial(park, softU, rainU, winterU, shanshuiU, lowQU) {
  const night = park?.light === 4, dusk = park?.light === 3;
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    customProgramCacheKey: () => 'shanshui-creek-water-v1',
    uniforms: {
      clock: park?.time || { value: 0 },
      uSoft: softU,
      uRain: rainU,
      uWinter: winterU,
      uShanshui: shanshuiU,
      uLowQ: lowQU,
      uSunDir: park?.atmo?.sunDir || { value: new T.Vector3(0.42, 0.55, -0.72) },
      uSunCol: park?.atmo?.sunColor || { value: rgb('#fff3c4') },
      uNight: park?.atmo?.night || { value: night ? 1 : 0 },
      uDeep: { value: rgb(night ? '#123142' : dusk ? '#224a56' : '#1f5e62') },
      uShallow: { value: rgb(night ? '#244d5c' : dusk ? '#4c7678' : '#4a9088') },
      uSky: { value: rgb(night ? '#263e5c' : dusk ? '#d89b7e' : '#bfd8d6') },
      uFogColor: { value: park?.scene?.fog ? park.scene.fog.color.clone() : rgb('#c5dedc') },
      uFogDensity: { value: park?.scene?.fog?.density ?? 0.0185 }
    },
    vertexShader: `
      varying vec3 vW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      varying vec3 vW;
      varying vec2 vUv;
      uniform float clock, uSoft, uRain, uWinter, uShanshui, uLowQ, uNight, uFogDensity;
      uniform vec3 uSunDir, uSunCol, uDeep, uShallow, uSky, uFogColor;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        float t = clock * (1.0 - uSoft);
        vec2 p = vW.xz;
        float w1 = n(p * 0.92 + vec2(0.0, -t * 0.55));
        float w2 = uLowQ > 0.5 ? w1 : n(p * 2.15 + vec2(t * 0.24, -t * 0.85) + 4.3);
        float wave = w1 * 0.62 + w2 * 0.38;
        float rainRing = 0.0;
        if (uRain > 0.5 && uLowQ < 0.5 && uWinter < 0.5) {
          vec2 cell = floor(p * 1.15);
          vec2 lv = fract(p * 1.15) - 0.5;
          float ph = fract(t * 0.95 + h(cell));
          float d = length(lv);
          rainRing = exp(-pow((d - ph * 0.42) / 0.048, 2.0)) * (1.0 - ph);
        }
        vec3 N = normalize(vec3((w1 - 0.5) * 0.14 + rainRing * 0.08, 1.0, (w2 - 0.5) * 0.14));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(0.0, dot(V, N)), 3.0);
        vec3 R = reflect(-V, N);
        float spec = pow(max(0.0, dot(R, normalize(uSunDir))), 52.0) * 0.52;
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float shore = 1.0 - smoothstep(0.02, 0.16, edge);
        vec3 base = mix(uDeep, uShallow, clamp(wave * 0.65 + shore * 0.45, 0.0, 1.0));
        // Subtle blue-grey Shanshui water-sky reflection tone when enabled
        vec3 shanshuiTint = mix(uSky, vec3(0.56, 0.66, 0.72), 0.35 * uShanshui * (1.0 - uNight * 0.5));
        vec3 col = mix(base, shanshuiTint, clamp(0.14 + fres * 0.56, 0.0, 0.74));
        col += uSunCol * spec * (1.0 - uNight * 0.55) + vec3(0.78, 0.88, 0.92) * rainRing * 0.18;
        if (uWinter > 0.5) {
          col = mix(col, vec3(0.84, 0.92, 0.96), shore * 0.68);
        }
        float alpha = clamp(mix(0.68, 0.90, fres * 0.7 + shore * 0.25 + uWinter * 0.12), 0.64, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float dist = distance(cameraPosition, vW);
        vec3 fogOut = linearToOutputTexel(vec4(uFogColor, 1.0)).rgb;
        float fogK = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogOut, clamp(fogK, 0.0, 1.0));
      }`
  });
}

// Layered low-saturation blue-grey Eastern Shanshui mountain silhouettes (localized, proximity-faded)
function makeShanshuiPeaksMaterial(presenceU, mistTintU, peakTintU) {
  return new T.ShaderMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    customProgramCacheKey: () => 'shanshui-peaks-v1',
    uniforms: {
      uPresence: presenceU,
      uMistTint: mistTintU,
      uPeakTint: peakTintU
    },
    vertexShader: `
      attribute vec3 aMeta;
      varying vec3 vCol;
      varying vec3 vMeta;
      void main() {
        vCol = color;
        vMeta = aMeta; // x = heightFrac(0..1), y = arcFeather(0..1), z = layerAlpha(0..1)
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vCol;
      varying vec3 vMeta;
      uniform float uPresence;
      uniform vec3 uMistTint, uPeakTint;
      void main() {
        float h = clamp(vMeta.x, 0.0, 1.0);
        float arc = clamp(vMeta.y, 0.0, 1.0);
        // Ink-wash aerial perspective: crisp celadon-slate summit dissolving into misty valley base
        vec3 ridgeCol = mix(uMistTint, vCol * uPeakTint, smoothstep(0.06, 0.78, h));
        float baseFade = smoothstep(0.0, 0.34, h);
        float alpha = baseFade * arc * vMeta.z * uPresence;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(ridgeCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Soft drifting horizontal Shanshui valley & creek mist ribbons (merged into 1 mesh!)
function makeShanshuiMistMaterial(park, softU, presenceU, mistColU, densityU) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    customProgramCacheKey: () => 'shanshui-mist-v1',
    uniforms: {
      clock: park?.time || { value: 0 },
      uSoft: softU,
      uPresence: presenceU,
      uMistCol: mistColU,
      uDensity: densityU
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vLayer;
      attribute float aLayer;
      void main() {
        vUv = uv;
        vLayer = aLayer;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float vLayer;
      uniform float clock, uSoft, uPresence, uDensity;
      uniform vec3 uMistCol;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        float t = clock * (1.0 - uSoft) * (0.025 + 0.012 * vLayer);
        float w1 = noise(vec2(vUv.x * 5.2 + t, vUv.y * 2.4 + vLayer * 3.1));
        float w2 = noise(vec2(vUv.x * 11.4 - t * 1.4, vUv.y * 4.5 + 1.7));
        float wisp = smoothstep(0.24, 0.82, w1 * 0.65 + w2 * 0.35);
        float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float alpha = wisp * edgeX * edgeY * uDensity * uPresence;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uMistCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// ---------------------------------------------------------------------------
// Procedural Eastern Architectural & Landscape Geometry Helpers
// ---------------------------------------------------------------------------
function addEasternPine(b, x, y, z, h, leanX, leanZ, winter, lowQ, rand) {
  const bark = winter ? '#5c4c43' : '#573c2d';
  const midX = x + leanX * 0.45, midZ = z + leanZ * 0.45;
  const topX = x + leanX, topZ = z + leanZ;
  b.branch([x, y - 0.3, z], [midX, y + h * 0.52, midZ], 0.24, 0.16, bark, 5);
  b.branch([midX, y + h * 0.52, midZ], [topX, y + h * 0.92, topZ], 0.16, 0.09, bark, 5);

  const pads = lowQ ? 3 : 5;
  const needleDark = winter ? '#2c524b' : '#254d40';
  const needleLight = winter ? '#5d8187' : '#3e6e58';
  for (let i = 0; i < pads; i++) {
    const t = i / Math.max(1, pads - 1);
    const a = i * 2.15 + rand() * 0.5;
    const reach = (1.35 - t * 0.45) * (0.88 + rand() * 0.24);
    const px = mix(midX, topX, t) + Math.cos(a) * reach * 0.72;
    const pz = mix(midZ, topZ, t) + Math.sin(a) * reach * 0.72;
    const py = y + h * (0.56 + t * 0.38);
    b.branch([mix(midX, topX, t), py - 0.16, mix(midZ, topZ, t)], [px, py, pz], 0.075, 0.036, bark, 4);
    const col = tint(needleDark, needleLight, t * 0.7 + rand() * 0.2);
    b.ell(px, py + 0.08, pz, reach * 0.85, 0.28 + rand() * 0.08, reach * 0.78, col, [0, a, 0], 0.024);
    if (winter) {
      b.ell(px, py + 0.22, pz, reach * 0.72, 0.14, reach * 0.66, '#e6f4fc', [0, a, 0], 0.022);
    }
  }
}

function addFramingBamboo(b, x, y, z, h, leanX, leanZ, winter, lowQ, rand) {
  const stalkA = winter ? '#4a7768' : '#377d48';
  const stalkB = winter ? '#769f92' : '#6aa959';
  const nodeCol = winter ? '#b6d2d8' : '#b2d482';
  const leafA = winter ? '#b9d4dc' : '#43894b';
  const leafB = winter ? '#d4e8ee' : '#8ec168';
  const segs = lowQ ? 3 : 5;
  const col = tint(stalkA, stalkB, rand() * 0.7);
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs;
    const x0 = x + leanX * t0 * t0, z0 = z + leanZ * t0 * t0;
    const x1 = x + leanX * t1 * t1, z1 = z + leanZ * t1 * t1;
    const y0 = y + s * h / segs, y1 = y + (s + 1) * h / segs;
    b.branch([x0, y0, z0], [x1, y1, z1], 0.068 - 0.008 * s, 0.060 - 0.008 * s, s % 2 ? tone(col, 0.92) : col, 5, 0.018 * t1);
    if (s < segs - 1) {
      b.tube(x1, y1, z1, 0.078 - 0.008 * s, 0.032, 0.078 - 0.008 * s, nodeCol, 5, undefined, 0.018 * t1);
    }
    if (s >= (lowQ ? 1 : 2)) {
      const lc = lowQ ? 2 : 3;
      for (let l = 0; l < lc; l++) {
        const la = rand() * TAU, ll = 0.52 + rand() * 0.42;
        b.tri(
          [x1, y1, z1],
          [x1 + Math.cos(la + 0.34) * ll * 0.44, y1 + 0.04, z1 + Math.sin(la + 0.34) * ll * 0.44],
          [x1 + Math.cos(la) * ll, y1 + 0.14 + rand() * 0.16, z1 + Math.sin(la) * ll],
          tint(leafA, leafB, rand()), 0.048
        );
      }
    }
  }
}

function addMossRock(b, x, y, z, rx, ry, rz, winter, rand) {
  const stone = tint('#555d5b', '#757d79', rand());
  const cap = winter ? '#e6f4fc' : '#49734c';
  b.ell(x, y, z, rx, ry, rz, stone, [rand() * 0.14, rand() * TAU, rand() * 0.14]);
  b.ell(x, y + ry * 0.48, z, rx * 0.78, ry * 0.28, rz * 0.76, cap, [0, rand() * TAU, 0]);
}

// 只在近景补上细节，共用原有的几何批次，固定种子与大世界分开。
function addCourtyardDetails(b, winter, lowQ, waterY, total) {
  const rand = random(51820);
  const jade = winter ? '#749994' : '#5c946b';
  for (const [x,y,z,side] of [[108.6,7.58,-87.65,1],[108.7,6.35,-85.13,-1],[103.1,7.65,-82.75,1],[104.3,7.16,-79.93,-1]]) {
    // 用纤细斜枝、成组下垂的竹叶在窗外留出一线远山。
    const root = [x,y-0.61,z];
    const baseX=x+0.1, baseZ=z-side*0.08;
    b.branch([baseX,macroTerrainY(baseX,baseZ,total)-0.15,baseZ], root, 0.028, 0.019, jade, 5);
    for(let j=0;j<3;j++) {
      const tip = [x+rand()*0.46, y+j*0.12, z+side*(0.32+0.3*j)];
      b.branch(root,tip,0.014,0.004,'#72885e',4);
      for(let i=0;i<(lowQ ? 5 : 9);i++) {
        const at = 0.47 + 0.53*rand();
        const p = root.map((v,k)=>mix(v,tip[k],at));
        const a = i*2.4+j, len = 0.19+rand()*0.22;
        const dx=Math.sin(a)*len, dz=Math.cos(a)*len, dy=rand()*0.17-0.21;
        const end=[p[0]+dx,p[1]+dy,p[2]+dz];
        const mid=[p[0]+dx*0.4,p[1]+0.04+dy*0.32,p[2]+dz*0.4];
        const lw=[mid[0]+dz*0.09,mid[1]+0.023,mid[2]-dx*0.09];
        const rw=[mid[0]-dz*0.09,mid[1]-0.023,mid[2]+dx*0.09];
        const leaf=tint('#274c41',jade,rand());
        b.tri(p,lw,end,leaf,0.02);
        b.tri(rw,p,end,tone(leaf,1.3),0.02);
      }
    }
  }
  if (!winter) {
    for (const [x,z] of [[95.95,-82.6],[97.08,-80.42],[96.18,-88.01],[99.55,-88.72]]) {
      for(let i=0;i<(lowQ?4:9);i++) {
        const a=i*2.4, r=Math.sqrt(i)*0.26, u=x+r*Math.cos(a), v=z+r*Math.sin(a);
        const h=waterY+0.019+rand()*0.014, radius=0.11+rand()*0.12;
        const leaf=tint('#3a735d','#90ad69',rand());
        const pt=t=>[u+radius*Math.cos(t+a),h+0.02,v+radius*Math.sin(t+a)];
        for(let j=0;j<9;j++) b.tri([u,h,v],pt((j+1)*TAU/10),pt(j*TAU/10),j%2 ? leaf : tone(leaf,0.92));
      }
      b.branch([x,waterY,z],[x,waterY+0.14,z],0.012,0.009,jade,4);
      for(let i=0;i<7;i++) {
        const a=i*TAU/7;
        b.ell(x+Math.sin(a)*0.052,waterY+0.17,z+Math.cos(a)*0.052,0.046,0.04,0.072,i%2?'#ffe9da':'#edab9f',[0,a,0]);
      }
      b.ell(x,waterY+0.2,z,0.04,0.025,0.04,'#e9b345');
    }
  }
}

function addWritingSet(b,x,y,z) {
  // 展卷小景用固定墨色山形，不把用户原文画进共享场景。
  const stroke = (u,v,h,w,color) => b.box(x+u,y+0.027,z+v,h,0.002,w,color);
  stroke(-0.18,-0.05,0.003,0.57,'#b4aa93');
  stroke(0.1,-0.05,0.003,0.57,'#b4aa93');
  for(let i=0;i<3;i++) {
    const h=y+0.029+i*0.002;
    const row=[0,0.045,0.075,0.044,0.085,0.125,0.079,0.101,0.068,0.036,0];
    const base=-0.026-i*0.045;
    const pt=(j,k)=>[x+base+k,h,z-0.3+j*0.05];
    for(let j=0;j<row.length-1;j++) b.quad(pt(j,0),pt(j+1,0),pt(j+1,row[j+1]*(1-i*0.16)),pt(j,row[j]*(1-i*0.16)),['#b5beb3','#829791','#425859'][i]);
  }
  stroke(-0.145,0.195,0.037,0.037,'#b94c38');
  b.tube(x+0.057,y+0.04,z-0.17,0.024,0.002,0.024,'#c57556',12);
  b.box(x+0.13,y+0.041,z+0.45,0.12,0.007,0.16,'#161f25');
  b.branch([x-0.26,y+0.033,z+0.355],[x+0.13,y+0.065,z+0.415],0.011,0.013,'#c79356',8);
  b.branch([x+0.13,y+0.065,z+0.415],[x+0.21,y+0.054,z+0.425],0.019,0.002,'#151f27',8);
  b.tube(x-0.18,y+0.011,z+0.52,0.07,0.02,0.085,'#528073',12);
  b.tube(x-0.18,y+0.102,z+0.52,0.044,0.004,0.046,'#b0ccaf',12);
  b.tube(x-0.18,y+0.105,z+0.52,0.039,0.002,0.039,'#89602e',12);
  for(let j=0;j<8;j++){
    const angle=j*TAU/8;
    b.branch([x+0.16+0.112*Math.cos(angle),y+0.06,z-0.56+0.112*Math.sin(angle)],
      [x+0.16+0.103*Math.cos(angle),y+0.39,z-0.56+0.103*Math.sin(angle)],0.006,0.005,'#765032',4);
  }
}

function buildShanshuiPeaksGeometry(season, light) {
  const night = light === 4, dusk = light === 3, winter = season === 4;
  // Low-saturation blue-grey Eastern Shanshui palette (strictly localized to academy horizon!)
  const layers = [
    {
      radius: 48, baseY: 1.8, minH: 10.5, maxH: 18.5, alpha: 0.78, segs: 36, seed: 1.1,
      col: night ? '#273a52' : dusk ? '#545b72' : winter ? '#728998' : '#587482'
    },
    {
      radius: 70, baseY: 1.4, minH: 17.5, maxH: 29.0, alpha: 0.66, segs: 40, seed: 2.7,
      col: night ? '#334966' : dusk ? '#6c6b82' : winter ? '#94aab8' : '#7b95a3'
    },
    {
      radius: 94, baseY: 1.0, minH: 24.0, maxH: 39.5, alpha: 0.52, segs: 44, seed: 4.9,
      col: night ? '#3f5978' : dusk ? '#857d92' : winter ? '#b8cbd8' : '#a1b6c0'
    }
  ];

  // Center around Academy (102, -85), framing NNW -> N -> NE -> E -> ESE (angle in world XZ around +X/-Z)
  const cx = 102.0, cz = -85.0;
  // Angle a = 0 -> North (0, -1), a = +PI/2 -> East (+1, 0)
  const aStart = -0.58;
  const aEnd = 2.08;

  const pos = [];
  const col = [];
  const meta = [];

  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    const baseC = rgb(L.col);
    const ptsTop = [];
    const ptsMid = [];
    const ptsBot = [];
    const feathers = [];
    for (let i = 0; i <= L.segs; i++) {
      const u = i / L.segs;
      const a = mix(aStart, aEnd, u);
      const wave = 0.50
        + 0.28 * Math.sin(u * Math.PI * (3.0 + li) + L.seed)
        + 0.18 * Math.cos(u * Math.PI * (7.0 + li * 2) - L.seed * 1.4)
        + 0.10 * Math.sin(u * Math.PI * 13.0 + L.seed * 2.1);
      const dome = Math.sin(u * Math.PI);
      const h = mix(L.minH, L.maxH, clamp(wave, 0, 1)) * (0.45 + 0.55 * Math.pow(dome, 0.55));
      const feather = smooth(0.0, 0.14, u) * (1.0 - smooth(0.86, 1.0, u));
      const sx = cx + Math.sin(a) * L.radius;
      const sz = cz - Math.cos(a) * L.radius;
      ptsTop.push([sx, L.baseY + h, sz]);
      ptsMid.push([sx, L.baseY + h * 0.44, sz]);
      ptsBot.push([sx, L.baseY, sz]);
      feathers.push(feather);
    }
    const pushV = (p, hf, fth, shade) => {
      pos.push(p[0], p[1], p[2]);
      col.push(baseC.r * shade, baseC.g * shade, baseC.b * shade);
      meta.push(hf, fth, L.alpha);
    };
    for (let i = 0; i < L.segs; i++) {
      const shadeA = 0.94 + 0.10 * Math.sin(i * 0.8 + L.seed);
      const shadeB = 0.94 + 0.10 * Math.sin((i + 1) * 0.8 + L.seed);
      // Upper band (mid -> top)
      pushV(ptsMid[i], 0.44, feathers[i], shadeA * 0.96);
      pushV(ptsMid[i + 1], 0.44, feathers[i + 1], shadeB * 0.96);
      pushV(ptsTop[i + 1], 1.0, feathers[i + 1], shadeB * 1.06);
      pushV(ptsMid[i], 0.44, feathers[i], shadeA * 0.96);
      pushV(ptsTop[i + 1], 1.0, feathers[i + 1], shadeB * 1.06);
      pushV(ptsTop[i], 1.0, feathers[i], shadeA * 1.06);
      // Lower skirt (bot -> mid)
      pushV(ptsBot[i], 0.0, feathers[i], shadeA * 0.88);
      pushV(ptsBot[i + 1], 0.0, feathers[i + 1], shadeB * 0.88);
      pushV(ptsMid[i + 1], 0.44, feathers[i + 1], shadeB * 0.96);
      pushV(ptsBot[i], 0.0, feathers[i], shadeA * 0.88);
      pushV(ptsMid[i + 1], 0.44, feathers[i + 1], shadeB * 0.96);
      pushV(ptsMid[i], 0.44, feathers[i], shadeA * 0.96);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.setAttribute('aMeta', new T.Float32BufferAttribute(meta, 3));
  geo.computeBoundingSphere();
  return geo;
}

function buildShanshuiMistGeometry(lowQ) {
  const cx = 102.0, cz = -85.0;
  const ribbons = lowQ
    ? [{ radius: 56, y0: 5.5, y1: 11.8, a0: -0.42, a1: 1.88, segs: 16, layer: 0 }]
    : [
      { radius: 56, y0: 5.2, y1: 12.2, a0: -0.48, a1: 1.94, segs: 24, layer: 0 },
      { radius: 80, y0: 7.4, y1: 16.5, a0: -0.52, a1: 2.00, segs: 24, layer: 1 }
    ];

  const pos = [];
  const uv = [];
  const layerAttr = [];

  for (let ri = 0; ri < ribbons.length; ri++) {
    const r = ribbons[ri];
    for (let i = 0; i < r.segs; i++) {
      const u0 = i / r.segs, u1 = (i + 1) / r.segs;
      const a0 = mix(r.a0, r.a1, u0), a1 = mix(r.a0, r.a1, u1);
      const x0 = cx + Math.sin(a0) * r.radius, z0 = cz - Math.cos(a0) * r.radius;
      const x1 = cx + Math.sin(a1) * r.radius, z1 = cz - Math.cos(a1) * r.radius;
      const yShift0 = Math.sin(u0 * Math.PI * 3.0 + ri) * 0.9;
      const yShift1 = Math.sin(u1 * Math.PI * 3.0 + ri) * 0.9;
      const p00 = [x0, r.y0 + yShift0, z0], p10 = [x1, r.y0 + yShift1, z1];
      const p01 = [x0, r.y1 + yShift0, z0], p11 = [x1, r.y1 + yShift1, z1];
      pos.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      layerAttr.push(r.layer, r.layer, r.layer, r.layer, r.layer, r.layer);
    }
  }

  // Gentle low creek-surface mist veil hugging the reflecting water under the bridge (skipped in lowQ)
  if (!lowQ) {
    const x0 = 95.2, x1 = 100.8, z0 = -88.8, z1 = -80.4, my = ACADEMY_BOUNDS.waterY + 0.24;
    pos.push(x0, my, z0, x1, my, z0, x1, my, z1, x0, my, z0, x1, my, z1, x0, my, z1);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    layerAttr.push(2, 2, 2, 2, 2, 2);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aLayer', new T.Float32BufferAttribute(layerAttr, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------------------
// Main 3D Eastern Shanshui & Academy Manager
// ---------------------------------------------------------------------------
export class ShanshuiAcademy {
  constructor(park, opts = {}) {
    this.park = park || null;
    this.root = new T.Group();
    this.root.name = 'ShanshuiAcademyRoot';

    this.shanshuiStyleEnabled = opts.shanshuiStyleEnabled !== undefined ? !!opts.shanshuiStyleEnabled : true;
    this._built = false;
    this._visible = false;
    this._season = park?.season || 1;
    this._light = park?.light || 2;
    this._weather = park?.weatherChoice || 0;
    this._quality = park?.quality ?? 0;
    this._soft = !!park?.soft;

    this._hits = [];
    this._blocks = [];
    this._lamps = [];
    this._meshCount = 0;
    this._activeGeoCount = 0;
    this._activeMatCount = 0;
    this._activeTexCount = 0;

    // Animated & toggleable sub-handles
    this._backdropGroup = null;
    this._windChime = null;
    this._halos = [];
    this._creekWaterMat = null;
    this._haloTex = null;

    // Shared reactive shader uniforms (zero per-frame allocations!)
    this._uShanshui = { value: this.shanshuiStyleEnabled ? 1.0 : 0.0 };
    this._uWetness = { value: 0.42 };
    this._uShojiGlow = { value: 0.14 };
    this._uShojiGlowCol = { value: rgb('#f0cf88') };
    this._uShojiBaseCol = { value: rgb('#efe7d6') };
    this._uSoft = { value: this._soft ? 1.0 : 0.0 };
    this._uRain = { value: 0.0 };
    this._uWinter = { value: 0.0 };
    this._uLowQ = { value: 0.0 };
    this._uPresence = { value: 1.0 };
    this._uMistTint = { value: rgb('#c5d6dc') };
    this._uPeakTint = { value: rgb('#ffffff') };
    this._uMistCol = { value: rgb('#d8e6ea') };
    this._uMistDensity = { value: 0.34 };

    // Smooth zero-jitter camera pose state (instant snap when park.soft === true)
    this._camState = {
      active: false,
      poseId: null,
      settled: false,
      elapsed: 0,
      duration: 0,
      fromPos: new T.Vector3(),
      toPos: new T.Vector3(),
      fromTarget: new T.Vector3(),
      toTarget: new T.Vector3(),
      curPos: new T.Vector3(),
      curTarget: new T.Vector3(),
      fromFov: 67,
      toFov: 58
    };

    const host = park?.outdoors || park?.scene;
    if (host) host.add(this.root);
  }

  _ensureHaloTexture() {
    if (this._haloTex) return this._haloTex;
    if (typeof document === 'undefined') return null;
    const tex = haloMap();
    if (tex) tex.userData.shared = true;
    this._haloTex = tex;
    return tex;
  }

  _syncEnvironmentUniforms() {
    const p = this.park;
    const season = p?.season || this._season || 1;
    const light = p?.light || this._light || 2;
    const weather = p?.weatherChoice ?? this._weather ?? 0;
    const quality = p?.quality ?? this._quality ?? 0;
    const soft = !!(p?.soft ?? this._soft);

    const winter = season === 4;
    const dusk = light === 3;
    const night = light === 4;
    const rain = weather === 3;
    const mist = weather === 2;
    const afterRain = weather === 5;
    const lowQ = quality === 1;

    this._season = season;
    this._light = light;
    this._weather = weather;
    this._quality = quality;
    this._soft = soft;

    this._uShanshui.value = this.shanshuiStyleEnabled ? 1.0 : 0.0;
    this._uSoft.value = soft ? 1.0 : 0.0;
    this._uRain.value = rain ? 1.0 : 0.0;
    this._uWinter.value = winter ? 1.0 : 0.0;
    this._uLowQ.value = lowQ ? 1.0 : 0.0;

    // Damp wet stone sheen (higher in rain/mist/after-rain, gentler in dry sun/winter)
    this._uWetness.value = rain ? 0.92 : (mist || afterRain) ? 0.72 : winter ? 0.24 : 0.42;

    // Rice-paper shoji window & desk paper lantern warmth (strictly clamped non-blowout!)
    const glowAmt = night ? 0.86 : dusk ? 0.68 : rain ? 0.56 : mist ? 0.34 : 0.12;
    this._uShojiGlow.value = glowAmt;
    this._uShojiGlowCol.value.copy(rgb(night ? '#efc878' : dusk ? '#e8bd72' : '#f2d9a2'));
    this._uShojiBaseCol.value.copy(rgb(winter ? '#e9eef0' : '#efe7d6'));

    // Localized Shanshui peak & mist color harmonization across 4 environments
    if (night) {
      this._uMistTint.value.copy(rgb('#263d58'));
      this._uPeakTint.value.copy(rgb('#9cb8d4'));
      this._uMistCol.value.copy(rgb('#4d6b8a'));
      this._uMistDensity.value = 0.26;
    } else if (dusk) {
      this._uMistTint.value.copy(rgb('#c8a294'));
      this._uPeakTint.value.copy(rgb('#e5cfc6'));
      this._uMistCol.value.copy(rgb('#e6c2ae'));
      this._uMistDensity.value = 0.32;
    } else if (winter) {
      this._uMistTint.value.copy(rgb('#d3e3ec'));
      this._uPeakTint.value.copy(rgb('#ffffff'));
      this._uMistCol.value.copy(rgb('#e4f1f8'));
      this._uMistDensity.value = 0.34;
    } else if (rain || mist) {
      this._uMistTint.value.copy(rgb('#b4c8ce'));
      this._uPeakTint.value.copy(rgb('#dce6ea'));
      this._uMistCol.value.copy(rgb('#d0e0e4'));
      this._uMistDensity.value = 0.48;
    } else {
      this._uMistTint.value.copy(rgb('#c2d6da'));
      this._uPeakTint.value.copy(rgb('#ffffff'));
      this._uMistCol.value.copy(rgb('#dbe8ea'));
      this._uMistDensity.value = 0.32;
    }

    // Toggle soft lantern glow sprites cleanly (only visible in dusk/night/rain and non-lowQ)
    const showHalos = !lowQ && (night || dusk || rain);
    const haloOp = night ? 0.46 : dusk ? 0.34 : 0.24;
    for (let i = 0; i < this._halos.length; i++) {
      this._halos[i].visible = showHalos;
      this._halos[i].material.opacity = haloOp;
    }

    if (this._backdropGroup) {
      this._backdropGroup.visible = this.shanshuiStyleEnabled;
    }

    if (this._creekWaterMat && p) {
      const bg = p.scene?.background;
      const fog = p.scene?.fog;
      if (bg) this._creekWaterMat.uniforms.uSky.value.copy(bg);
      if (fog?.color) this._creekWaterMat.uniforms.uFogColor.value.copy(fog.color);
      this._creekWaterMat.uniforms.uFogDensity.value = fog?.isFogExp2 ? fog.density : 0;
    }
  }

  _recountMetrics() {
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    let meshes = 0;
    this.root.traverse(o => {
      if (o.isMesh || o.isSprite) {
        meshes++;
        if (o.geometry) geos.add(o.geometry);
        if (o.material) {
          mats.add(o.material);
          if (o.material.map) texs.add(o.material.map);
        }
      }
    });
    this._meshCount = meshes;
    this._activeGeoCount = geos.size;
    this._activeMatCount = mats.size;
    this._activeTexCount = texs.size;
  }

  build() {
    this.resetWorld();
    const p = this.park;
    const host = p?.outdoors || p?.scene;
    if (host && this.root.parent !== host) host.add(this.root);

    const total = p?.total || 0;
    const season = p?.season || this._season || 1;
    const light = p?.light || this._light || 2;
    const quality = p?.quality ?? this._quality ?? 0;
    const winter = season === 4;
    const lowQ = quality === 1;
    const allowShadow = !lowQ && quality >= 2;
    const sharedMat = p?.mat || new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const ownFallbackMat = !p?.mat;

    this._syncEnvironmentUniforms();

    // Three lean merged Batches + Shoji Paper Batch + Wind Chime Batch -> <= ~13 total meshes!
    const bSolid = new Batch(13201);  // Structural timber, walls, roofs, bridge arches
    const bStone = new Batch(13202);  // Damp mossy flagstones, steps, terraces, bridge planks, stele, signposts
    const bDecor = new Batch(13203);  // Framing pines, bamboo, rocks, lectern, desk, scroll, pet cushion
    const bShoji = new Batch(13204);  // Warm glowing rice-paper shoji panels & lantern paper cores
    const rand = bDecor.rand;

    const cedar = '#5b3926';
    const darkTimber = '#432a1d';
    const warmWood = '#9c6c42';
    const deskWood = '#72492d';
    const plaster = winter ? '#dde6ea' : '#ebe4d4';
    const roofTile = winter ? '#d7eaf4' : '#31434c';
    const roofShade = winter ? '#bfd6e4' : '#24343c';
    const snowCap = '#ebf6fc';
    const trimBrass = '#c9a056';
    const stoneA = winter ? '#8c9aa0' : '#737b76';
    const stoneB = winter ? '#76848b' : '#5e6763';
    const stoneTop = winter ? '#a6b5bc' : '#858d84';
    const moss = winter ? '#d5e6ef' : '#4a754c';

    // =========================================================================
    // 1. BRANCH ENTRANCE & CABIN-RETURN SIGNPOST (78.6, -85.2) + STONE PATH
    // =========================================================================
    {
      const sx = BRANCH_SIGN_POS.x, sz = BRANCH_SIGN_POS.z;
      const sy = macroTerrainY(sx, sz, total);
      const yaw = -0.45; // Faces SW toward travelers arriving along bamboo_hotspring road
      bStone.box(sx, sy + 0.80, sz, 0.14, 1.76, 0.14, cedar, [0, yaw, 0]);
      bStone.tube(sx, sy + 0.10, sz, 0.18, 0.24, 0.15, stoneB, 6);
      bStone.box(sx, sy + 1.44, sz, 1.80, 0.62, 0.14, darkTimber, [0, yaw, 0]);
      bStone.box(sx, sy + 1.80, sz, 1.92, 0.10, 0.26, winter ? snowCap : roofTile, [0, yaw, 0]);
      if (typeof document !== 'undefined') {
        makeSign(
          this.root,
          ['竹径书院 →', '← 返回林间木屋'],
          [sx + 0.095 * Math.sin(yaw), sy + 1.44, sz + 0.095 * Math.cos(yaw)],
          yaw, 1.74, true
        );
        const backYaw = yaw + Math.PI;
        makeSign(
          this.root,
          ['← 返回林间木屋', '竹径书院 →'],
          [sx + 0.095 * Math.sin(backYaw), sy + 1.44, sz + 0.095 * Math.cos(backYaw)],
          backYaw, 1.74, true
        );
      }
      this._hits.push({
        action: {
          type: ACADEMY_ACTION_TYPES.RETURN_CABIN,
          target: 'hut',
          title: '返回林间木屋 · 指路牌'
        },
        point: new T.Vector3(sx, sy + 1.44, sz),
        r: 1.45
      });
    }

    // Lower Mossy Flagstone Stepping Path (x: 77.80 -> 86.60, exact top y = macroTerrainY + 0.045)
    {
      const segs = 18;
      const x0 = 77.80, x1 = ACADEMY_BOUNDS.stairStartX;
      const stepDx = (x1 - x0) / segs;
      for (let i = 0; i < segs; i++) {
        const px = x0 + (i + 0.5) * stepDx;
        const cz = pathCenterZ(px);
        const yL = macroTerrainY(px - stepDx * 0.5, cz, total);
        const yR = macroTerrainY(px + stepDx * 0.5, cz, total);
        const py = macroTerrainY(px, cz, total) + 0.045;
        const slope = Math.atan((yR - yL) / Math.max(0.1, stepDx));
        const slabH = 0.26;
        // Continuous fitted double flagstones with damp mossy mortar margin (top matches sampleAcademySurface <= 0.008m)
        const cLeft = i % 2 === 0 ? stoneTop : stoneA;
        const cRight = i % 2 === 0 ? stoneA : stoneTop;
        bStone.box(px, py - slabH * 0.5, cz - 0.58, stepDx + 0.03, slabH, 1.24, cLeft, [0, 0, slope]);
        bStone.box(px, py - slabH * 0.5, cz + 0.58, stepDx + 0.03, slabH, 1.24, cRight, [0, 0, slope]);
        if (i % 3 === 0) {
          bDecor.ell(px, py - 0.03, cz - 1.32, 0.34, 0.11, 0.24, moss, [0, rand() * TAU, 0]);
          bDecor.ell(px + 0.18, py - 0.03, cz + 1.32, 0.30, 0.10, 0.22, moss, [0, rand() * TAU, 0]);
        }
      }
    }

    // =========================================================================
    // 2. ROADSIDE CARVED TITLE STELE (路边石刻: 85.2, -88.45, faces SSW onto path)
    // =========================================================================
    {
      const sx = STELE_POS.x, sz = STELE_POS.z;
      const sy = macroTerrainY(sx, sz, total);
      const yaw = -0.32; // Front (+Z rotated) faces SSW directly onto mossy stone path & stele camera!
      // Buried mossy plinth + carved bluestone tablet + protective roof cap
      bStone.box(sx, sy + 0.10, sz, 1.48, 0.62, 0.88, stoneB, [0, yaw, 0]);
      bStone.box(sx, sy + 1.18, sz, 1.16, 1.62, 0.34, stoneA, [0, yaw, 0]);
      bStone.box(sx, sy + 2.04, sz, 1.38, 0.18, 0.54, winter ? snowCap : stoneB, [0, yaw, 0]);
      bDecor.ell(sx - 0.52, sy + 0.12, sz + 0.36, 0.34, 0.18, 0.28, moss, [0, 0.4, 0]);
      bDecor.ell(sx + 0.54, sy + 0.10, sz - 0.22, 0.28, 0.14, 0.26, moss, [0, 1.1, 0]);
      if (typeof document !== 'undefined') {
        makeSign(
          this.root,
          ['竹径书院', '静心读句 · 临水听风'],
          [sx + 0.185 * Math.sin(yaw), sy + 1.24, sz + 0.185 * Math.cos(yaw)],
          yaw, 1.08, false
        );
      }
      this._hits.push({
        action: {
          type: ACADEMY_ACTION_TYPES.STELE,
          title: '竹径石刻 · 靠近细读'
        },
        point: new T.Vector3(sx, sy + 1.24, sz),
        r: 1.85
      });
    }

    // =========================================================================
    // 3. MOSSY BAMBOO STONE STAIRS (竹径石阶: x 86.60 -> 93.40, 16 exact treads)
    // =========================================================================
    {
      const steps = ACADEMY_BOUNDS.stairSteps;
      const xStart = ACADEMY_BOUNDS.stairStartX;
      const len = ACADEMY_BOUNDS.stairEndX - xStart;
      const stepW = len / steps;
      const sz = ACADEMY_BOUNDS.stairZ;
      for (let i = 0; i < steps; i++) {
        const px = xStart + (i + 0.5) * stepW;
        const topY = mix(ACADEMY_BOUNDS.stairStartY, ACADEMY_BOUNDS.terraceY, (i + 1) / steps);
        const botY = 3.05;
        const h = topY - botY;
        bStone.box(px, botY + h * 0.5, sz, stepW + 0.015, h, 2.72, i % 2 === 0 ? stoneTop : stoneA);
        // Low flanking granite cheek curbs (buried into slope, clean visual frame)
        const curbTop = topY + 0.16;
        const ch = curbTop - botY;
        bStone.box(px, botY + ch * 0.5, sz - 1.46, stepW + 0.02, ch, 0.22, stoneB);
        bStone.box(px, botY + ch * 0.5, sz + 1.46, stepW + 0.02, ch, 0.22, stoneB);
      }
    }

    // =========================================================================
    // 4. WEST & EAST STONE TERRACES + REFLECTING CREEK POOL (WATER_Y = 4.88)
    // =========================================================================
    const waterY = ACADEMY_BOUNDS.waterY;
    const poolBedY = ACADEMY_BOUNDS.poolBedY;
    const terraceY = ACADEMY_BOUNDS.terraceY;

    // West Stone Landing (x: 93.40..95.00, z: -88.70..-85.20, exact top y = 5.04)
    bStone.box(94.20, (terraceY + 3.60) * 0.5, -86.95, 1.62, terraceY - 3.60, 3.52, stoneTop);
    // Courtyard Return-to-Cabin Signpost (94.1, -88.25, facing East-South toward bridge & courtyard!)
    {
      const rx = RETURN_SIGN_POS.x, rz = RETURN_SIGN_POS.z;
      const yaw = 0.96;
      bStone.box(rx, terraceY + 0.78, rz, 0.13, 1.62, 0.13, cedar, [0, yaw, 0]);
      bStone.box(rx, terraceY + 1.38, rz, 1.68, 0.56, 0.13, darkTimber, [0, yaw, 0]);
      bStone.box(rx, terraceY + 1.72, rz, 1.78, 0.09, 0.24, winter ? snowCap : roofTile, [0, yaw, 0]);
      if (typeof document !== 'undefined') {
        makeSign(
          this.root,
          ['← 返回林间木屋', '竹径石阶 · 溪桥归途'],
          [rx + 0.088 * Math.sin(yaw), terraceY + 1.38, rz + 0.088 * Math.cos(yaw)],
          yaw, 1.62, true
        );
      }
      this._hits.push({
        action: {
          type: ACADEMY_ACTION_TYPES.RETURN_CABIN,
          target: 'hut',
          title: '返回林间木屋（经竹径归途）'
        },
        point: new T.Vector3(rx, terraceY + 1.38, rz),
        r: 1.45
      });
    }

    // East Stone Courtyard Quay (x: 100.20..102.00, z: -88.85..-83.85, exact top y = 5.04)
    bStone.box(101.10, (terraceY + 3.80) * 0.5, -86.35, 1.82, terraceY - 3.80, 5.02, stoneTop);

    // Dark Slate Pool Bed Liner (y = 4.79 > maxTerrainY 4.761 -> guarantees 0 terrain poking through water!)
    bStone.box(98.55, (poolBedY + 3.90) * 0.5, -84.45, 7.60, poolBedY - 3.90, 10.10, '#2c3c3e');
    // Pool stone embankment walls around perimeter (top y = 4.98, buried to 3.75)
    bStone.box(94.82, (4.98 + 3.75) * 0.5, -84.45, 0.42, 4.98 - 3.75, 10.20, stoneB); // West rim
    bStone.box(98.55, (4.98 + 3.75) * 0.5, -79.42, 7.80, 4.98 - 3.75, 0.42, stoneB); // North rim
    bStone.box(98.55, (4.98 + 3.75) * 0.5, -89.48, 7.80, 4.98 - 3.75, 0.42, stoneB); // South rim
    // Submerged smooth river stones & natural mossy bank boulders
    const bankRocks = [
      [94.7, 4.96, -83.8, 0.62, 0.36, 0.55], [94.8, 4.98, -81.2, 0.78, 0.48, 0.68],
      [96.2, 4.95, -79.5, 0.85, 0.46, 0.64], [99.0, 4.92, -79.3, 0.72, 0.38, 0.58],
      [95.4, 4.95, -89.2, 0.70, 0.40, 0.58], [98.2, 4.96, -89.4, 0.82, 0.44, 0.64],
      [96.8, poolBedY + 0.03, -84.4, 0.42, 0.07, 0.34], [97.9, poolBedY + 0.03, -88.3, 0.38, 0.06, 0.32]
    ];
    for (let i = 0; i < bankRocks.length; i++) {
      const r = bankRocks[i];
      addMossRock(bDecor, r[0], r[1], r[2], r[3], r[4], r[5], winter, rand);
    }

    // Reflecting Creek / Pond Water Surface (1 single mesh at exact WATER_Y = 4.88)
    const waterGeo = new T.PlaneGeometry(7.35, 9.85, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    this._creekWaterMat = makeCreekWaterMaterial(p, this._uSoft, this._uRain, this._uWinter, this._uShanshui, this._uLowQ);
    const waterMesh = new T.Mesh(waterGeo, this._creekWaterMat);
    waterMesh.name = 'ShanshuiCreekWater';
    waterMesh.position.set(98.55, waterY, -84.45);
    waterMesh.userData.ownMaterial = true;
    waterMesh.userData.noOcclude = true;
    waterMesh.renderOrder = 1;
    this.root.add(waterMesh);

    // =========================================================================
    // 5. ARCHED STREAM BRIDGE (溪桥: x 95.00 -> 100.20, z = -86.60)
    // =========================================================================
    {
      const x0 = ACADEMY_BOUNDS.bridgeStartX, x1 = ACADEMY_BOUNDS.bridgeEndX;
      const span = x1 - x0, bz = ACADEMY_BOUNDS.bridgeZ;
      const planks = 26;
      const pLen = span / planks;
      const pThick = 0.14;
      for (let i = 0; i < planks; i++) {
        const u = (i + 0.5) / planks;
        const bx = x0 + u * span;
        const by = ACADEMY_BOUNDS.terraceY + ACADEMY_BOUNDS.bridgeArch * Math.sin(u * Math.PI);
        const dydx = (ACADEMY_BOUNDS.bridgeArch * Math.PI / span) * Math.cos(u * Math.PI);
        const rz = Math.atan(dydx);
        // Shift box center along local -normal so exact top surface sits on the analytical arch!
        const cx = bx + Math.sin(rz) * (pThick * 0.5);
        const cy = by - Math.cos(rz) * (pThick * 0.5);
        bStone.box(cx, cy, bz, pLen + 0.03, pThick, 2.26, i % 2 === 0 ? warmWood : tone(warmWood, 0.93), [0, 0, rz]);
      }
      // Twin arched stone/cedar side beams + low timber guard railings + bridgehead stone lantern
      const railSegs = 6;
      for (const side of [-1.06, 1.06]) {
        for (let i = 0; i <= railSegs; i++) {
          const u = i / railSegs;
          const bx = x0 + u * span;
          const by = ACADEMY_BOUNDS.terraceY + ACADEMY_BOUNDS.bridgeArch * Math.sin(u * Math.PI);
          bSolid.box(bx, by + 0.42, bz + side, 0.11, 0.88, 0.11, cedar);
          bSolid.box(bx, by + 0.89, bz + side, 0.15, 0.08, 0.15, trimBrass);
          if (i === 0 || i === railSegs || i === railSegs / 2) {
            bSolid.box(bx, (by + poolBedY) * 0.5 - 0.1, bz + side * 0.96, 0.18, by - poolBedY + 0.25, 0.18, stoneB);
          }
          if (i > 0) {
            const pu = (i - 1) / railSegs;
            const px = x0 + pu * span;
            const py = ACADEMY_BOUNDS.terraceY + ACADEMY_BOUNDS.bridgeArch * Math.sin(pu * Math.PI);
            bSolid.beam([px, py + 0.80, bz + side], [bx, by + 0.80, bz + side], 0.09, 0.09, cedar);
            bSolid.beam([px, py + 0.42, bz + side], [bx, by + 0.42, bz + side], 0.06, 0.06, warmWood);
            bSolid.beam([px, py - 0.14, bz + side * 0.98], [bx, by - 0.14, bz + side * 0.98], 0.16, 0.14, darkTimber);
          }
        }
      }
      // Small bridgehead stone lantern at NW west pier (94.55, 5.04, -85.38)
      const lx = 94.55, lz = -85.38, ly = terraceY;
      bStone.tube(lx, ly + 0.42, lz, 0.14, 0.84, 0.12, stoneB, 6);
      bStone.tube(lx, ly + 0.88, lz, 0.24, 0.10, 0.24, stoneA, 6);
      bShoji.tube(lx, ly + 1.06, lz, 0.14, 0.24, 0.14, '#fff2cf', 6);
      bStone.tube(lx, ly + 1.28, lz, 0.36, 0.18, 0.08, winter ? snowCap : stoneB, 6);
      this._addLamp(lx, ly + 1.08, lz, 1.35, '#ffc970', 0.04, false);
    }

    // =========================================================================
    // 6. WATERSIDE PAVILION (水榭: center 99.6, -81.6, deck y = 5.10)
    // =========================================================================
    {
      const pavY = ACADEMY_BOUNDS.pavilionY;
      const pcx = 99.60, pcz = -81.60;
      // Threshold stone step connecting East Courtyard (5.04) -> Pavilion (5.10)
      bStone.box(100.48, (5.07 + 4.30) * 0.5, -83.62, 2.38, 5.07 - 4.30, 0.46, stoneTop);
      // Cantilevered Pavilion deck (x: 97.50..101.70, z: -83.40..-79.80, top exact y = 5.10)
      bStone.box(pcx, pavY - 0.09, pcz, 4.22, 0.18, 3.62, warmWood);
      bSolid.box(pcx, pavY - 0.22, pcz, 4.34, 0.12, 3.74, darkTimber);
      // 6 supporting timber-and-stone piers resting in pool bed
      for (const px of [97.75, 99.60, 101.45]) {
        for (const pz of [-83.15, -80.05]) {
          bSolid.tube(px, (pavY + poolBedY - 0.2) * 0.5, pz, 0.15, pavY - poolBedY + 0.2, 0.14, stoneB, 6);
        }
      }
      // 4 corner pillars + top tie beams
      const colH = 2.86;
      const corners = [[97.75, -83.15], [101.45, -83.15], [101.45, -80.05], [97.75, -80.05]];
      for (let i = 0; i < 4; i++) {
        const [px, pz] = corners[i];
        const [nx, nz] = corners[(i + 1) % 4];
        bSolid.tube(px, pavY + colH * 0.5, pz, 0.12, colH, 0.11, cedar, 8);
        bSolid.tube(px, pavY + 0.08, pz, 0.18, 0.16, 0.16, stoneA, 8);
        bSolid.beam([px, pavY + colH - 0.08, pz], [nx, pavY + colH - 0.08, nz], 0.15, 0.15, darkTimber);
      }
      // Low railings on West, North, East, and SW (leaving SE entrance x:99.3..101.45 wide open!)
      const rails = [
        [[97.75, -83.15], [97.75, -80.05]],
        [[97.75, -80.05], [101.45, -80.05]],
        [[101.45, -80.05], [101.45, -83.15]],
        [[97.75, -83.15], [99.22, -83.15]]
      ];
      for (let i = 0; i < rails.length; i++) {
        const [a, c] = rails[i];
        bSolid.beam([a[0], pavY + 0.78, a[1]], [c[0], pavY + 0.78, c[1]], 0.09, 0.09, cedar);
        bSolid.beam([a[0], pavY + 0.40, a[1]], [c[0], pavY + 0.40, c[1]], 0.06, 0.06, warmWood);
        bSolid.box((a[0] + c[0]) * 0.5, pavY + 0.40, (a[1] + c[1]) * 0.5, 0.08, 0.76, 0.08, cedar);
      }
      // Overhanging upturned hip-and-ridge Eastern tile roof framing the distant Shanshui peaks
      const eaveY = pavY + colH + 0.10;
      const midY = eaveY + 0.72;
      const topY = eaveY + 1.56;
      const loC = [[96.70, -84.05], [102.50, -84.05], [102.50, -79.15], [96.70, -79.15]];
      const hiC = [[98.35, -82.65], [100.85, -82.65], [100.85, -80.55], [98.35, -80.55]];
      for (let i = 0; i < 4; i++) {
        const a1 = loC[i], a2 = loC[(i + 1) % 4];
        const b1 = hiC[i], b2 = hiC[(i + 1) % 4];
        bSolid.quad([a1[0], eaveY, a1[1]], [a2[0], eaveY, a2[1]], [b2[0], midY, b2[1]], [b1[0], midY, b1[1]], i % 2 ? roofTile : roofShade);
        bSolid.tri([b1[0], midY, b1[1]], [b2[0], midY, b2[1]], [pcx, topY, pcz], i % 2 ? roofShade : roofTile);
        bSolid.beam([a1[0], eaveY + 0.05, a1[1]], [b1[0], midY + 0.04, b1[1]], 0.09, 0.09, trimBrass);
        bSolid.beam([b1[0], midY + 0.04, b1[1]], [pcx, topY, pcz], 0.08, 0.08, trimBrass);
        if (winter) {
          bSolid.quad([a1[0], eaveY + 0.08, a1[1]], [a2[0], eaveY + 0.08, a2[1]], [b2[0], midY + 0.08, b2[1]], [b1[0], midY + 0.08, b1[1]], snowCap);
        }
      }
      bSolid.ell(pcx, topY + 0.14, pcz, 0.15, 0.22, 0.15, trimBrass);

      // Pavilion warm hanging paper lantern
      const lanY = pavY + colH - 0.56;
      bSolid.tube(pcx, pavY + colH - 0.22, pcz, 0.014, 0.34, 0.014, darkTimber, 4);
      bSolid.tube(pcx, lanY + 0.17, pcz, 0.18, 0.04, 0.10, darkTimber, 6);
      bSolid.tube(pcx, lanY - 0.17, pcz, 0.14, 0.04, 0.16, darkTimber, 6);
      bShoji.tube(pcx, lanY, pcz, 0.15, 0.30, 0.14, '#fff1cf', 6);
      this._addLamp(pcx, lanY, pcz, 1.55, '#ffc972', 0.04, false);
      this._addHaloSprite(pcx, lanY, pcz, 2.2, 0xffca72);

      // Wooden Reading Lectern for Single-Card Viewing (100.62, 5.10, -81.50, facing East vista!)
      const lcx = 100.62, lcz = -81.50;
      bDecor.box(lcx, pavY + 0.44, lcz, 0.44, 0.86, 0.92, darkTimber);
      bDecor.box(lcx, pavY + 0.90, lcz, 0.58, 0.07, 1.02, deskWood, [0, 0, -0.22]);
      // Open recitation card leaf on the lectern
      bDecor.box(lcx - 0.02, pavY + 0.95, lcz, 0.36, 0.025, 0.56, '#f4ebd6', [0, 0, -0.22]);
      // Side tea bench along south railing
      bDecor.box(99.55, pavY + 0.42, -80.42, 1.65, 0.08, 0.44, warmWood);
      bDecor.box(98.95, pavY + 0.20, -80.42, 0.10, 0.40, 0.34, cedar);
      bDecor.box(100.15, pavY + 0.20, -80.42, 0.10, 0.40, 0.34, cedar);

      this._hits.push({
        action: {
          type: ACADEMY_ACTION_TYPES.PAVILION,
          title: '水榭凭栏 · 单卡静读'
        },
        point: new T.Vector3(lcx, pavY + 0.96, lcz),
        r: 1.75
      });

      // Hanging Wind Chime at SE eave corner (102.28, eaveY - 0.02, -80.42) — visible in pavilion East frame!
      const chimePivot = new T.Group();
      chimePivot.name = 'ShanshuiWindChime';
      chimePivot.position.set(102.28, eaveY - 0.02, -80.42);
      const bChime = new Batch(13208);
      bChime.tube(0, -0.14, 0, 0.008, 0.28, 0.008, darkTimber, 4);
      bChime.tube(0, -0.32, 0, 0.09, 0.16, 0.04, trimBrass, 8);
      bChime.tube(0, -0.46, 0, 0.008, 0.22, 0.008, '#9a825c', 4);
      bChime.box(0, -0.68, 0, 0.008, 0.28, 0.075, '#d9ebe4'); // Celadon paper wind-tag
      const cm = bChime.mesh(chimePivot, sharedMat, false, false);
      if (cm) {
        cm.userData.ownMaterial = false;
        cm.userData.noOcclude = true;
      }
      this.root.add(chimePivot);
      this._windChime = chimePivot;
    }

    // =========================================================================
    // 7. WATERSIDE ACADEMY (临水书院: veranda 102..103.5, hall 103.5..107.6)
    // =========================================================================
    {
      const verY = ACADEMY_BOUNDS.verandaY;
      const acadY = ACADEMY_BOUNDS.academyY;
      const hcx = 105.55, hcz = -86.40;

      // Outdoor Stone Veranda (x: 102.00..103.50, z: -88.85..-83.95, exact top y = 5.12)
      bStone.box(102.75, (verY + 3.70) * 0.5, hcz, 1.52, verY - 3.70, 4.92, stoneTop);
      // 2 Wide Granite Entrance Steps (x: 102.60..103.50, z: -87.50..-85.30, tops 5.26 & 5.40)
      bStone.box(102.825, (5.26 + 4.30) * 0.5, hcz, 0.45, 5.26 - 4.30, 2.22, stoneA);
      bStone.box(103.275, (acadY + 4.30) * 0.5, hcz, 0.45, acadY - 4.30, 2.22, stoneTop);

      // Pet Waiting Perch Cushion right beside sheltered south veranda eaves (102.55, 5.12, -88.15)
      bDecor.tube(PET_WAIT_SPOT.x, verY + 0.025, PET_WAIT_SPOT.z, 0.36, 0.045, 0.34, '#c7ae82', 12);
      bDecor.tube(PET_WAIT_SPOT.x, verY + 0.045, PET_WAIT_SPOT.z, 0.28, 0.02, 0.28, '#d9c69e', 10);

      // Study Hall Foundation Plinth + Warm Timber Floor (x: 103.50..107.65, z: -88.85..-83.95, exact top y = 5.40)
      bStone.box(hcx, (acadY - 0.16 + 3.65) * 0.5, hcz, 4.20, acadY - 0.16 - 3.65, 4.96, stoneB);
      bStone.box(hcx, acadY - 0.08, hcz, 4.16, 0.16, 4.90, warmWood);

      // Veranda front columns (supporting sheltered front roof over veranda & pet perch)
      const wallH = 3.05;
      const eaveY = acadY + wallH;
      for (const pz of [-88.58, -84.22]) {
        bSolid.tube(102.20, verY + (eaveY - verY) * 0.5, pz, 0.12, eaveY - verY, 0.11, cedar, 8);
        bSolid.tube(102.20, verY + 0.09, pz, 0.19, 0.18, 0.17, stoneA, 8);
      }
      bSolid.beam([102.20, eaveY - 0.08, -88.62], [102.20, eaveY - 0.08, -84.18], 0.16, 0.16, darkTimber);
      bSolid.beam([102.20, eaveY - 0.08, -88.62], [103.52, eaveY - 0.08, -88.62], 0.14, 0.14, darkTimber);
      bSolid.beam([102.20, eaveY - 0.08, -84.18], [103.52, eaveY - 0.08, -84.18], 0.14, 0.14, darkTimber);

      // Study Hall Structural Timber Frame (6 perimeter columns + roof tie beams)
      const hallCols = [
        [103.52, -88.75], [103.52, -87.48], [103.52, -85.32], [103.52, -84.05],
        [107.58, -88.75], [107.58, -84.05]
      ];
      for (let i = 0; i < hallCols.length; i++) {
        const [cx, cz] = hallCols[i];
        bSolid.box(cx, acadY + wallH * 0.5, cz, 0.18, wallH, 0.18, cedar);
      }
      bSolid.beam([103.52, eaveY - 0.08, -88.75], [107.58, eaveY - 0.08, -88.75], 0.18, 0.18, darkTimber);
      bSolid.beam([103.52, eaveY - 0.08, -84.05], [107.58, eaveY - 0.08, -84.05], 0.18, 0.18, darkTimber);
      bSolid.beam([103.52, eaveY - 0.08, -88.75], [103.52, eaveY - 0.08, -84.05], 0.18, 0.18, darkTimber);
      bSolid.beam([107.58, eaveY - 0.08, -88.75], [107.58, eaveY - 0.08, -84.05], 0.18, 0.18, darkTimber);
      // Doorway header transom beam (wide 2.16m clear opening z in [-87.48, -85.32])
      bSolid.box(103.52, acadY + 2.48, hcz, 0.18, 0.14, 2.22, darkTimber);
      bShoji.box(103.52, acadY + 2.75, hcz, 0.05, 0.38, 2.02, '#f5ebd8');

      // Helper: dado wall + glowing rice-paper shoji window with delicate timber muntins
      const addShojiWall = (x, z, w, d, alongZ, openCenter = false) => {
        // Lower plaster/timber dado (y: 5.40..6.28)
        bSolid.box(x, acadY + 0.44, z, alongZ ? 0.14 : w, 0.88, alongZ ? d : 0.14, plaster);
        bSolid.box(x, acadY + 0.90, z, alongZ ? 0.20 : w + 0.04, 0.07, alongZ ? d + 0.04 : 0.20, cedar);
        // Upper lintel (y: 7.86..8.40)
        bSolid.box(x, acadY + 2.74, z, alongZ ? 0.14 : w, 0.56, alongZ ? d : 0.14, plaster);
        bSolid.box(x, acadY + 2.44, z, alongZ ? 0.20 : w + 0.04, 0.07, alongZ ? d + 0.04 : 0.20, cedar);
        if (!openCenter) {
          // Glowing rice-paper shoji panel (y: 6.28..7.82)
          bShoji.box(x, acadY + 1.66, z, alongZ ? 0.045 : w - 0.12, 1.50, alongZ ? d - 0.12 : 0.045, '#f6eedc');
          // Delicate cedar muntin lattice bars
          const bars = 3;
          for (let k = 1; k < bars; k++) {
            const oy = acadY + 0.92 + (k / bars) * 1.50;
            bSolid.box(x, oy, z, alongZ ? 0.09 : w - 0.08, 0.04, alongZ ? d - 0.08 : 0.09, cedar);
          }
          const span = alongZ ? d : w;
          const vBars = Math.max(1, Math.round(span / 0.72) - 1);
          for (let k = 1; k <= vBars; k++) {
            const off = -span * 0.5 + (k / (vBars + 1)) * span;
            bSolid.box(alongZ ? x : x + off, acadY + 1.66, alongZ ? z + off : z, 0.055, 1.50, 0.055, cedar);
          }
        }
      };

      // West flanking shoji panels around the wide entrance doorway
      addShojiWall(103.52, -88.12, 0.14, 1.24, true, false);
      addShojiWall(103.52, -84.68, 0.14, 1.24, true, false);
      // South wall (z=-84.05, facing Pavilion across pond): glowing warm rice-paper shoji lattice!
      addShojiWall(hcx, -84.05, 4.02, 0.14, false, false);
      // North wall (z=-88.75, facing Northern peaks): flanking shoji + wide open scenic framing bay!
      addShojiWall(104.06, -88.75, 1.04, 0.14, false, false);
      addShojiWall(105.78, -88.75, 2.38, 0.14, false, true);  // Unobstructed North vista frame!
      addShojiWall(107.28, -88.75, 0.58, 0.14, false, false);
      // East wall (x=107.58): central open scenic framing bay looking directly toward bamboo & blue-grey peaks!
      addShojiWall(107.58, -88.10, 0.14, 1.26, true, false);
      addShojiWall(107.58, -86.40, 0.14, 2.12, true, true);   // Open desk-vista frame!
      addShojiWall(107.58, -84.70, 0.14, 1.26, true, false);

      // Overhanging Dual-Pitch Eastern Tiled Roof (shelters hall + entire west veranda + pet perch!)
      const rCx = 104.88; // Shifted west slightly to overhang veranda cleanly
      const rSpanX = 6.50, rSpanZ = 6.20;
      const ridgeY = eaveY + 1.48;
      // 同一条屋面线同时决定山墙、屋瓦、椽条和积雪，避免反坡、漏光和悬脊。
      const halfSlope = Math.hypot(rSpanZ * 0.5, ridgeY - eaveY);
      const pitch = Math.atan2(ridgeY - eaveY, rSpanZ * 0.5);
      const wallTop = ridgeY - 2.38 * Math.tan(pitch) - 0.06;
      for (const end of [-1, 1]) {
        const x = hcx + end * 2.03;
        bSolid.box(x, (eaveY + wallTop) / 2, hcz, 0.12, wallTop - eaveY, 4.76, plaster);
        bSolid.tri([x, wallTop, hcz + end * 2.38], [x, wallTop, hcz - end * 2.38], [x, ridgeY - 0.06, hcz], plaster);
        bSolid.box(x, (eaveY + ridgeY) / 2, hcz, 0.17, ridgeY - eaveY, 0.14, cedar);
        bSolid.box(hcx, (eaveY + wallTop) / 2, hcz + end * 2.35, 4.16, wallTop - eaveY, 0.12, darkTimber);
        const rot = [end * pitch, 0, 0];
        const y = (eaveY + ridgeY) / 2, z = hcz + end * rSpanZ / 4;
        bSolid.box(rCx, y, z, rSpanX, 0.16, halfSlope + 0.16, end < 0 ? roofTile : roofShade, rot);
        if (winter) bSolid.box(rCx, y + 0.10, z, rSpanX + 0.06, 0.10, halfSlope + 0.12, snowCap, rot);
        const tileCount = lowQ ? 12 : 24;
        for (let i = 0; i <= tileCount; i++) {
          const tx = rCx + (i / tileCount - 0.5) * (rSpanX - 0.05);
          const edge = i === 0 || i === tileCount;
          bSolid.box(tx, y + (winter ? 0.16 : 0.08), z, edge ? 0.115 : 0.058, edge ? 0.14 : 0.058,
            halfSlope + 0.22, winter ? snowCap : edge ? '#253638' : '#425658', rot);
        }
        bSolid.box(rCx, eaveY - 0.07, hcz + end * rSpanZ / 2, rSpanX + 0.08, 0.14, 0.13, darkTimber);
      }
      // Ridge beam & subtle upturned brass-trim end caps
      bSolid.box(rCx, ridgeY + 0.06, hcz, rSpanX + 0.24, 0.20, 0.22, darkTimber);
      bSolid.box(rCx - rSpanX * 0.5 - 0.10, ridgeY + 0.14, hcz, 0.20, 0.24, 0.24, trimBrass);
      bSolid.box(rCx + rSpanX * 0.5 + 0.10, ridgeY + 0.14, hcz, 0.20, 0.24, 0.24, trimBrass);
      if (winter) bSolid.box(rCx, ridgeY + 0.19, hcz, rSpanX, 0.09, 0.25, snowCap);

      // Interior Wooden Reading Desk (临水书案: 106.00, 5.40, -86.40) + Scroll + Warm Paper Lantern
      const dx = 106.00, dz = -86.40, deskTopY = acadY + 0.78;
      bDecor.box(dx, deskTopY - 0.04, dz, 0.84, 0.08, 1.62, deskWood);
      bDecor.box(dx, deskTopY - 0.13, dz, 0.74, 0.10, 1.48, cedar);
      for (const ox of [-0.34, 0.34]) {
        for (const oz of [-0.68, 0.68]) {
          bDecor.box(dx + ox, acadY + 0.37, dz + oz, 0.09, 0.74, 0.09, darkTimber);
        }
      }
      // Open classical rice-paper scroll, inkstone, brush & celadon teacup
      bDecor.box(dx - 0.04, deskTopY + 0.015, dz - 0.05, 0.42, 0.02, 0.66, '#f4ecda');
      bDecor.tube(dx - 0.04, deskTopY + 0.03, dz - 0.38, 0.025, 0.44, 0.025, darkTimber, 6, [0, 0, Math.PI * 0.5]);
      bDecor.tube(dx - 0.04, deskTopY + 0.03, dz + 0.28, 0.025, 0.44, 0.025, darkTimber, 6, [0, 0, Math.PI * 0.5]);
      bDecor.box(dx + 0.14, deskTopY + 0.02, dz + 0.46, 0.16, 0.035, 0.22, '#2c3336'); // Inkstone
      bDecor.tube(dx - 0.18, deskTopY + 0.055, dz + 0.52, 0.055, 0.09, 0.045, '#6da092', 8); // Celadon cup
      // Warm octagonal rice-paper desk lantern (non-blowout soft reading glow!)
      const dLanX = dx + 0.16, dLanZ = dz - 0.56, dLanY = deskTopY + 0.22;
      bDecor.tube(dLanX, deskTopY + 0.03, dLanZ, 0.12, 0.06, 0.11, darkTimber, 8);
      bShoji.tube(dLanX, dLanY, dLanZ, 0.11, 0.32, 0.10, '#fff0cc', 8);
      bDecor.tube(dLanX, dLanY + 0.18, dLanZ, 0.13, 0.04, 0.09, darkTimber, 8);
      // Warm reading lamp registered in park lamp pool (gentle intensity, non-blowout)
      this._addLamp(dLanX - 0.25, dLanY + 0.28, dLanZ + 0.25, 1.75, '#ffd082', 0.03, false);
      this._addHaloSprite(dLanX, dLanY, dLanZ, 1.65, 0xffcc78);

      this._hits.push({
        action: {
          type: ACADEMY_ACTION_TYPES.DESK,
          title: '临水书案 · 展卷回想'
        },
        point: new T.Vector3(dx, deskTopY + 0.18, dz),
        r: 1.85
      });
    }

    // =========================================================================
    // 8. CURATED FRAMING PINES & BAMBOO (中景松竹框景 — strictly clear of paths!)
    // =========================================================================
    const pineSpots = [
      [81.8, -84.2, 6.4, 0.75, -0.55],
      [89.2, -84.2, 6.8, -0.55, -0.70],
      [92.4, -89.8, 6.2, 0.65, 0.55],
      [105.6, -79.4, 7.2, -0.85, -0.60],
      [106.8, -90.4, 6.6, 0.60, 0.50]
    ];
    for (let i = 0; i < pineSpots.length; i++) {
      const ps = pineSpots[i];
      const py = macroTerrainY(ps[0], ps[1], total);
      addEasternPine(bDecor, ps[0], py, ps[1], ps[2], ps[3], ps[4], winter, lowQ, rand);
    }

    const bambooClusters = lowQ
      ? [
        [79.6, -89.0], [83.6, -84.8], [87.6, -89.4], [91.4, -84.4],
        [103.0, -82.8], [108.4, -85.2], [108.2, -88.2]
      ]
      : [
        [79.6, -89.0], [81.6, -89.3], [83.6, -84.8], [86.8, -84.5],
        [87.6, -89.4], [90.2, -89.2], [91.4, -84.4], [96.6, -78.8],
        [102.8, -82.8], [104.6, -79.4], [108.4, -84.8], [108.5, -87.4], [105.0, -90.2]
      ];
    for (let c = 0; c < bambooClusters.length; c++) {
      const [bx, bz] = bambooClusters[c];
      const culms = lowQ ? 2 : 3;
      for (let k = 0; k < culms; k++) {
        const ca = k * TAU / culms + rand() * 0.4;
        const cr = 0.20 + rand() * 0.34;
        const cx0 = bx + Math.cos(ca) * cr, cz0 = bz + Math.sin(ca) * cr;
        const cy0 = macroTerrainY(cx0, cz0, total);
        addFramingBamboo(bDecor, cx0, cy0 - 0.12, cz0, 5.2 + rand() * 3.0, (rand() - 0.5) * 0.45, (rand() - 0.5) * 0.45, winter, lowQ, rand);
      }
    }

    // =========================================================================
    // 9. COMMIT MERGED MESHES (Ultra-Lean Draw-Call Count!)
    // =========================================================================
    addCourtyardDetails(bDecor, winter, lowQ, waterY, total);
    addWritingSet(bDecor, 106, ACADEMY_BOUNDS.academyY + 0.78, -86.4);
    const solidMesh = bSolid.mesh(this.root, sharedMat, allowShadow, true);
    if (solidMesh) {
      solidMesh.name = 'ShanshuiArchSolid';
      solidMesh.userData.ownMaterial = ownFallbackMat;
      solidMesh.userData.noOcclude = true;
    }

    const wetStoneMat = makeWetStoneMaterial(p, this._uShanshui, this._uWetness);
    const stoneMesh = bStone.mesh(this.root, wetStoneMat, false, true);
    if (stoneMesh) {
      stoneMesh.name = 'ShanshuiStoneWalk';
      stoneMesh.userData.ownMaterial = true;
      stoneMesh.userData.noOcclude = true;
    }

    const decorMesh = bDecor.mesh(this.root, sharedMat, false, true);
    if (decorMesh) {
      decorMesh.name = 'ShanshuiFoliageDecor';
      decorMesh.userData.ownMaterial = false;
      decorMesh.userData.noOcclude = true;
    }

    const shojiMat = makeShojiPaperMaterial(this._uShojiGlow, this._uShojiGlowCol, this._uShojiBaseCol);
    const shojiMesh = bShoji.mesh(this.root, shojiMat, false, false);
    if (shojiMesh) {
      shojiMesh.name = 'ShanshuiShojiPaper';
      shojiMesh.userData.ownMaterial = true;
      shojiMesh.userData.noOcclude = true;
    }

    // =========================================================================
    // 10. LOCALIZED SHANSHUI BACKDROP (Toggleable Blue-Grey Peaks + Mist Ribbons)
    // =========================================================================
    const backdrop = new T.Group();
    backdrop.name = 'ShanshuiLocalizedBackdrop';
    backdrop.visible = this.shanshuiStyleEnabled;

    const peaksGeo = buildShanshuiPeaksGeometry(season, light);
    const peaksMat = makeShanshuiPeaksMaterial(this._uPresence, this._uMistTint, this._uPeakTint);
    const peaksMesh = new T.Mesh(peaksGeo, peaksMat);
    peaksMesh.name = 'ShanshuiDistantPeaks';
    peaksMesh.userData.ownMaterial = true;
    peaksMesh.userData.noOcclude = true;
    peaksMesh.renderOrder = -2;
    backdrop.add(peaksMesh);

    const mistGeo = buildShanshuiMistGeometry(lowQ);
    const mistMat = makeShanshuiMistMaterial(p, this._uSoft, this._uPresence, this._uMistCol, this._uMistDensity);
    const mistMesh = new T.Mesh(mistGeo, mistMat);
    mistMesh.name = 'ShanshuiMistRibbons';
    mistMesh.userData.ownMaterial = true;
    mistMesh.userData.noOcclude = true;
    mistMesh.renderOrder = 2;
    backdrop.add(mistMesh);

    this.root.add(backdrop);
    this._backdropGroup = backdrop;

    // Populate obstacle blocks for park.canStand / companion avoidance compatibility
    for (let i = 0; i < COLLISION_CIRCLES.length; i++) {
      const c = COLLISION_CIRCLES[i];
      this._blocks.push({ x: c.x, z: c.z, r: c.r });
    }

    this._built = true;
    this._recountMetrics();
    this._updateVisibilityAndDistance();
    return {
      hits: this._hits,
      blocks: this._blocks,
      lamps: this._lamps
    };
  }

  rebuild() {
    return this.build();
  }

  _addLamp(x, y, z, intensity = 1.5, color = '#ffc972', flicker = 0.04, always = false) {
    const item = { x, y, z, intensity, color: new T.Color(color), flicker, always, seed: Math.abs(x * 7.3 + z * 11.1) };
    this._lamps.push(item);
    return item;
  }

  _addHaloSprite(x, y, z, scale, colorHex) {
    const tex = this._ensureHaloTexture();
    if (!tex) return null;
    const mat = new T.SpriteMaterial({
      map: tex,
      color: colorHex,
      transparent: true,
      opacity: 0.36,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const sp = new T.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    sp.userData.ownMaterial = true;
    sp.userData.shared = true;
    sp.userData.noOcclude = true;
    this.root.add(sp);
    this._halos.push(sp);
    return sp;
  }

  setTheme(opts = {}) {
    const nextSeason = opts.season ?? this.park?.season ?? this._season;
    const nextLight = opts.light ?? this.park?.light ?? this._light;
    const nextQuality = opts.quality ?? this.park?.quality ?? this._quality;
    if (opts.weather !== undefined) this._weather = opts.weather;
    if (opts.soft !== undefined) this._soft = !!opts.soft;
    const needRebuild = !this._built || nextSeason !== this._season || nextLight !== this._light || nextQuality !== this._quality;
    this._season = nextSeason;
    this._light = nextLight;
    this._quality = nextQuality;
    if (needRebuild) {
      this.build();
    } else {
      this._syncEnvironmentUniforms();
    }
    this.park?.markDirty?.();
  }

  setShanshuiStyle(enabled) {
    const next = !!enabled;
    this.shanshuiStyleEnabled = next;
    this._uShanshui.value = next ? 1.0 : 0.0;
    if (this._backdropGroup) {
      this._backdropGroup.visible = next;
    }
    this.park?.markDirty?.();
    return next;
  }

  isShanshuiStyleEnabled() {
    return this.shanshuiStyleEnabled;
  }

  _updateVisibilityAndDistance() {
    const p = this.park;
    if (!this._built) {
      this._visible = false;
      this.root.visible = false;
      return false;
    }
    // Always hidden when inside cabin or library -> 0 draw calls on all indoor baseline scenarios!
    if (p?.indoor) {
      this._visible = false;
      this.root.visible = false;
      return false;
    }

    const px = p?.x ?? ACADEMY_BOUNDS.centerX;
    const pz = p?.z ?? ACADEMY_BOUNDS.centerZ;
    const camPos = p?.camera?.position;
    const cx = camPos ? camPos.x : px;
    const cz = camPos ? camPos.z : pz;

    const dPlayer = Math.hypot(px - ACADEMY_BOUNDS.centerX, pz - ACADEMY_BOUNDS.centerZ);
    const dCam = Math.hypot(cx - ACADEMY_BOUNDS.centerX, cz - ACADEMY_BOUNDS.centerZ);
    const minD = dPlayer < dCam ? dPlayer : dCam;

    const airborne = !!(p?.flight?.active || p?.skyPlace || p?.flight?.cinematic?.active);
    const cullDist = airborne ? 165.0 : 96.0;
    const vis = this._camState.active || minD <= cullDist;
    this._visible = vis;
    this.root.visible = vis;

    if (vis) {
      // Smooth proximity presence fade for localized Shanshui mountain silhouettes & mist ribbons
      const fadeStart = airborne ? 110.0 : 62.0;
      const fadeEnd = airborne ? 160.0 : 94.0;
      this._uPresence.value = this._camState.active ? 1.0 : (1.0 - smooth(fadeStart, fadeEnd, minD));
    }
    return vis;
  }

  // -------------------------------------------------------------------------
  // Curated Reading & Framing Cameras (Calm Static Instant Switch in soft)
  // -------------------------------------------------------------------------
  focusCamera(poseId, opts = {}) {
    const spec = ACADEMY_CAMERAS[poseId];
    const cam = this.park?.camera;
    if (!spec || !cam) return false;
    const cs = this._camState;
    cs.active = true;
    cs.poseId = spec.id;
    cs.elapsed = 0;
    const instant = !!(opts.immediate || this.park?.soft || this._soft);
    cs.duration = instant ? 0 : (Number.isFinite(opts.duration) ? Math.max(0, opts.duration) : spec.duration);
    cs.fromPos.copy(cam.position);
    cs.toPos.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    // Compute current camera forward target at 6m distance for smooth glide start
    cs.fromTarget.set(0, 0, -6).applyQuaternion(cam.quaternion).add(cam.position);
    cs.toTarget.set(spec.target[0], spec.target[1], spec.target[2]);
    cs.fromFov = Number.isFinite(cam.fov) ? cam.fov : 67;
    cs.toFov = spec.fov || 58;
    cs.settled = false;

    this._updateVisibilityAndDistance();
    if (instant) {
      this._applyExactCamera(cs.toPos, cs.toTarget, cs.toFov);
      cs.settled = true;
    }
    this.park?.markDirty?.();
    return true;
  }

  releaseCamera() {
    const cs = this._camState;
    this._restoreTraveler();
    if (!cs.active) return false;
    cs.active = false;
    cs.poseId = null;
    cs.settled = false;
    const cam = this.park?.camera;
    if (cam && Math.abs((cam.fov || 67) - 67) > 0.05) {
      cam.fov = 67;
      cam.updateProjectionMatrix?.();
    }
    this.park?.markDirty?.();
    return true;
  }

  isCameraActive() {
    return {
      active: this._camState.active,
      poseId: this._camState.poseId,
      settled: this._camState.settled
    };
  }

  _restoreTraveler() {
    if (this._occludedTraveler) {
      this._occludedTraveler.visible = true;
      this._occludedTraveler = null;
    }
  }

  _applyExactCamera(pos, target, fov) {
    const cam = this.park?.camera;
    if (!cam) return;
    cam.position.copy(pos);
    cam.lookAt(target);
    // 固定近景机位允许与旅人站位重合。只在近处隐藏角色与其影子，不移动角色。
    const flight = this.park?.flight, actor = flight?.actor?.root?.position;
    const near = actor && Math.abs(pos.y - actor.y - 1) < 1.6 &&
      (pos.x - actor.x) ** 2 + (pos.z - actor.z) ** 2 < 2.25;
    if (near && flight.root?.visible && !this._occludedTraveler) {
      this._occludedTraveler = flight.root;
      flight.root.visible = false;
    } else if (!near) {
      this._restoreTraveler();
    }
    if (Math.abs((cam.fov || 67) - fov) > 0.05) {
      cam.fov = fov;
      cam.updateProjectionMatrix?.();
    }
    cam.updateMatrixWorld?.();
  }

  // -------------------------------------------------------------------------
  // Per-Frame Update (Zero Heap Allocations!)
  // -------------------------------------------------------------------------
  update(t = 0, dt = 0) {
    if (!this._built) return;
    const vis = this._updateVisibilityAndDistance();

    // Advance curated camera transition when active (instant/zero-jitter when settled!)
    const cs = this._camState;
    if (cs.active) {
      if (this.park?.soft || cs.duration <= 0) {
        this._applyExactCamera(cs.toPos, cs.toTarget, cs.toFov);
        cs.settled = true;
      } else if (!cs.settled) {
        cs.elapsed += clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
        const u = clamp(cs.elapsed / cs.duration, 0, 1);
        const ease = u * u * (3 - 2 * u);
        cs.curPos.lerpVectors(cs.fromPos, cs.toPos, ease);
        cs.curTarget.lerpVectors(cs.fromTarget, cs.toTarget, ease);
        const fov = mix(cs.fromFov, cs.toFov, ease);
        this._applyExactCamera(cs.curPos, cs.curTarget, fov);
        if (u >= 1) cs.settled = true;
      } else {
        // Hold exact static frame (zero camera jitter!)
        this._applyExactCamera(cs.toPos, cs.toTarget, cs.toFov);
      }
    }

    if (!vis) return;

    const p = this.park;
    const soft = !!(p?.soft ?? this._soft);
    this._uSoft.value = soft ? 1.0 : 0.0;

    // Live weather sync (lightweight uniform check)
    const curWeather = p?.weatherChoice ?? this._weather ?? 0;
    if (curWeather !== this._weather) {
      this._weather = curWeather;
      this._syncEnvironmentUniforms();
    }

    // Sync scene fog into creek water shader cleanly
    if (this._creekWaterMat && p?.scene?.fog) {
      this._creekWaterMat.uniforms.uFogColor.value.copy(p.scene.fog.color);
      this._creekWaterMat.uniforms.uFogDensity.value = p.scene.fog.isFogExp2 ? p.scene.fog.density : 0;
    }

    // Gentle pavilion wind-chime breeze sway (frozen calmly under park.soft)
    if (this._windChime) {
      if (soft) {
        this._windChime.rotation.z = 0;
        this._windChime.rotation.x = 0;
      } else {
        this._windChime.rotation.z = Math.sin(t * 1.65) * 0.14 + Math.sin(t * 2.9) * 0.04;
        this._windChime.rotation.x = Math.cos(t * 1.25) * 0.07;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Public Query & QA Metrics APIs
  // -------------------------------------------------------------------------
  sampleAcademySurface(x, z, totalOrOut = null, maybeOut = null) {
    const fallbackTotal = this.park?.total || 0;
    if (totalOrOut && typeof totalOrOut === 'object') {
      return sampleAcademySurface(x, z, fallbackTotal, totalOrOut);
    }
    const total = Number.isFinite(totalOrOut) ? totalOrOut : fallbackTotal;
    const out = (maybeOut && typeof maybeOut === 'object') ? maybeOut : null;
    return sampleAcademySurface(x, z, total, out);
  }

  resolveAcademyCollision(x, z, radiusOrOut = 0.36, maybeOut = null) {
    return resolveAcademyCollision(x, z, radiusOrOut, maybeOut);
  }

  canStandAcademy(x, z, radius = 0.32) {
    return canStandAcademy(x, z, radius);
  }

  getAcademyCameras() {
    return ACADEMY_CAMERAS;
  }

  getPetWaitSpot() {
    return PET_WAIT_SPOT;
  }

  getSteleProximity(x = this.park?.x ?? 0, z = this.park?.z ?? 0, out = null) {
    const dist = Math.hypot(x - STELE_POS.x, z - STELE_POS.z);
    const near = !this.park?.indoor && !this.park?.flight?.active && dist <= 4.6;
    if (out && typeof out === 'object') {
      out.near = near;
      out.dist = dist;
      out.stelePos = STELE_POS;
      return out;
    }
    return { near, dist, stelePos: STELE_POS };
  }

  extraHits() {
    if (!this._built || this.park?.indoor || !this._visible) return EMPTY_ARRAY;
    return this._hits;
  }

  extraBlocks() {
    if (!this._built || this.park?.indoor) return EMPTY_ARRAY;
    return this._blocks;
  }

  extraLamps() {
    if (!this._built || this.park?.indoor || !this._visible) return EMPTY_ARRAY;
    return this._lamps;
  }

  getShanshuiMetrics() {
    let visibleDrawEst = 0;
    if (this._visible) {
      this.root.traverse(o => {
        if (!o.isMesh && !o.isSprite) return;
        let cur = o;
        while (cur) {
          if (!cur.visible) return;
          cur = cur.parent;
        }
        visibleDrawEst++;
      });
    }
    return {
      visible: this._visible,
      built: this._built,
      shanshuiStyleEnabled: this.shanshuiStyleEnabled,
      meshCount: this._meshCount,
      drawCallsEst: visibleDrawEst,
      activeGeoCount: this._activeGeoCount,
      activeMatCount: this._activeMatCount,
      activeTexCount: this._activeTexCount,
      places: ACADEMY_PLACES,
      petWaitSpot: PET_WAIT_SPOT,
      season: this._season,
      light: this._light,
      weather: this._weather,
      quality: this._quality,
      cameraActive: this._camState.active,
      cameraPoseId: this._camState.poseId
    };
  }

  resetWorld() {
    clearGroup(this.root);
    this._hits = [];
    this._blocks = [];
    this._lamps = [];
    this._halos = [];
    this._backdropGroup = null;
    this._windChime = null;
    this._creekWaterMat = null;
    this._built = false;
    this._visible = false;
    this._meshCount = 0;
    this._activeGeoCount = 0;
    this._activeMatCount = 0;
    this._activeTexCount = 0;
  }

  dispose() {
    this.releaseCamera();
    this.resetWorld();
    this.root.removeFromParent();
    if (this._haloTex) {
      this._haloTex.dispose();
      this._haloTex = null;
    }
  }
}
