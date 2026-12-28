// SPDX-License-Identifier: MPL-2.0
// v1.33 (L04): 3D Touring Bicycle, Dual-Wheel Ground Contact, Frame-Rate-Independent
// Wheel Rotation & Mileage (15/30/60 FPS deterministic fixed-step accumulator),
// Analytical 2-Bone Pedal->Knee & Handlebar->Hand IK, Gentle Banking & Auto-Cruise,
// Hazard Auto-Deceleration & Safe Dismount, and Full Zero-Leak Disposal.
// Strict CSP: ZERO DOM, ZERO runtime style tags, ZERO edits to shared files.

import * as T from './three.module.min.js';
import { clamp, mix, smooth, track } from './atlas.js';
import { Batch, TAU, rgb, tint, tone, disposeGroup } from './geometry.js';
import { LIVE_MODES, TOP_SURFACES } from './modehub.js';
import {
  LEISURE_ANCHORS,
  leisureLook,
  leisureHair,
  BIKE_LOOP_POINTS,
  BIKE_LOOP_LENGTH,
  sampleBikeLoopByDist,
  projectOntoBikeLoop,
  sampleGroundHeight,
  sampleBikeGround,
  checkBikeHazard,
  findNearestSafeGround,
  getLeisurePetWaitSpot,
  seasonKeyFromIndex
} from './leisurenav.js';

// ---------------------------------------------------------------------------
// Frozen Mechanical & Biomechanical Constants
// ---------------------------------------------------------------------------
export const CYCLING_ACTION_TYPES = Object.freeze({
  RIDE: 'bike-ride'
});

export const WHEEL_RADIUS = 0.34;
export const WHEELBASE = 1.08;
export const HALF_WHEELBASE = WHEELBASE * 0.5; // 0.54 m
export const CRANK_RADIUS = 0.16;
export const CRANK_RATIO = 0.58; // gentle touring cadence
export const MAX_BIKE_SPEED = 6.5; // m/s (calm comfortable pace)
export const AUTO_CRUISE_SPEED = 4.25; // m/s
export const MAX_LEAN_ROLL = 0.14; // rad (~8 deg gentle banking)
export const MAX_STEER_ANGLE = 0.42; // rad
export const FIXED_STEP_DT = 1 / 60;
const STEP_EPS = 1e-9;
const MAX_FRAME_DT = 0.25;
const MAX_SUBSTEPS = 16;

// Frame anchor coordinates in bike leanGroup local frame (facing -Z, ground contact at y=0)
const BB_Y = 0.30;
const BB_Z = 0.08;
const PEDAL_X = 0.145;
const PEDAL_TOP_OFF = 0.014;
const HEAD_PIVOT_Y = 0.84;
const HEAD_PIVOT_Z = -0.34;
const GRIP_LOCAL_X = 0.26;
const GRIP_LOCAL_Y = 0.13;
const GRIP_LOCAL_Z = 0.14;
const SADDLE_Y = 0.90;
const SADDLE_Z = 0.24;

// Rider kinematic lengths (matched to cozy 1.72m traveler proportions)
const HIP_X = 0.115;
const HIP_Y = 0.94;
const HIP_Z = 0.24;
const L_THIGH = 0.435;
const L_SHIN = 0.425;
const TORSO_LEN = 0.48;
const TORSO_LEAN = 0.36;
const SHOULDER_X = 0.195;
const L_UPPER_ARM = 0.325;
const L_FOREARM = 0.315;

const UP_Y = new T.Vector3(0, 1, 0);
const _vA = new T.Vector3();
const _vB = new T.Vector3();
const _vC = new T.Vector3();
const _vD = new T.Vector3();
const _vE = new T.Vector3();
const _vF = new T.Vector3();
const _qTmp = new T.Quaternion();
const _camUp = new T.Vector3();
const _loopSample = { x: 0, y: 0, z: 0, tx: 0, tz: 0, yaw: 0, s: 0, u: 0, region: 'valley' };
const _loopProj = { s: 0, u: 0, dist: 0, x: 0, z: 0, yaw: 0 };
const _hazardBuf = { hazard: false, type: '', severity: 0, maxSpeed: MAX_BIKE_SPEED, shouldPromptDismount: false, reason: '' };
const _safeGroundBuf = { x: -10.2, y: 1.07, z: -26.2, yaw: 1.18, spotKey: 'bike-stand', recovered: false, fallbackUsed: false };
const _groundBuf = { y: 1.07, normalX: 0, normalY: 1, normalZ: 0, slope: 0 };

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function expFollow(cur, target, rate, dt) {
  return mix(cur, target, 1 - Math.exp(-rate * dt));
}

// ---------------------------------------------------------------------------
// Analytical 3D Two-Bone IK Solver (Zero-Alloc, Exact End-Effector Lock)
// ---------------------------------------------------------------------------
function solveTwoBoneIK(rootPos, targetPos, poleDir, lenA, lenB, outMid, outEnd) {
  const tx = targetPos.x - rootPos.x;
  const ty = targetPos.y - rootPos.y;
  const tz = targetPos.z - rootPos.z;
  const rawDist = Math.sqrt(tx * tx + ty * ty + tz * tz);
  const minDist = Math.abs(lenA - lenB) + 0.005;
  const maxDist = lenA + lenB - 0.001;
  const d = clamp(rawDist, minDist, maxDist);
  const invRaw = rawDist > 1e-6 ? 1 / rawDist : 1;
  const ux = rawDist > 1e-6 ? tx * invRaw : 0;
  const uy = rawDist > 1e-6 ? ty * invRaw : -1;
  const uz = rawDist > 1e-6 ? tz * invRaw : 0;

  const cosAlpha = clamp((lenA * lenA + d * d - lenB * lenB) / (2 * lenA * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Project pole vector orthogonal to axis u
  const pDot = poleDir.x * ux + poleDir.y * uy + poleDir.z * uz;
  let px = poleDir.x - ux * pDot;
  let py = poleDir.y - uy * pDot;
  let pz = poleDir.z - uz * pDot;
  let pLen = Math.sqrt(px * px + py * py + pz * pz);
  if (pLen < 1e-5) {
    // Fallback perpendicular vector
    px = -uz;
    py = 0;
    pz = ux;
    pLen = Math.sqrt(px * px + pz * pz) || 1;
  }
  px /= pLen;
  py /= pLen;
  pz /= pLen;

  const along = lenA * cosAlpha;
  const out = lenA * sinAlpha;
  outMid.set(
    rootPos.x + ux * along + px * out,
    rootPos.y + uy * along + py * out,
    rootPos.z + uz * along + pz * out
  );
  if (rawDist <= maxDist) {
    outEnd.copy(targetPos);
  } else {
    outEnd.set(
      rootPos.x + ux * maxDist,
      rootPos.y + uy * maxDist,
      rootPos.z + uz * maxDist
    );
  }
}

function orientSegmentMesh(mesh, pA, pB, radiusScale = 1) {
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dz = pB.z - pA.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  mesh.position.copy(pA);
  if (len > 1e-5) {
    _vE.set(dx / len, dy / len, dz / len);
    _qTmp.setFromUnitVectors(UP_Y, _vE);
    mesh.quaternion.copy(_qTmp);
    mesh.scale.set(radiusScale, len, radiusScale);
  }
}

// ---------------------------------------------------------------------------
// Handcrafted Procedural Geometries (Ultra-Lean Draw Calls via Batch)
// ---------------------------------------------------------------------------
function _appendBikeStand(b) {
  const wood = '#7c5738';
  const darkWood = '#543924';
  const iron = '#3b4a45';
  const roof = '#4f6d5c';
  // Timber base sleeper + 2 wheel-slot timber rails (clear of parked bicycle wheels!)
  b.box(0, 0.035, 0, 1.32, 0.07, 1.62, darkWood);
  b.box(-0.34, 0.085, 0, 0.10, 0.05, 1.48, wood);
  b.box(0.34, 0.085, 0, 0.10, 0.05, 1.48, wood);
  // Front U-shaped wrought-iron wheel cradle at z = -0.68
  b.tube(-0.18, 0.28, -0.66, 0.022, 0.48, 0.022, iron, 6);
  b.tube(0.18, 0.28, -0.66, 0.022, 0.48, 0.022, iron, 6);
  b.branch([-0.18, 0.51, -0.66], [0.18, 0.51, -0.66], 0.022, 0.022, iron, 6);
  // Low cozy timber signpost on left side of stand (clear of mounting right side!)
  b.tube(-0.56, 0.56, -0.46, 0.042, 1.06, 0.038, darkWood, 7);
  b.box(-0.56, 0.96, -0.46, 0.05, 0.22, 0.44, wood);
  b.box(-0.56, 1.09, -0.46, 0.12, 0.04, 0.50, roof);
}

function _appendSpokedWheel(b, ox = 0, oy = 0, oz = 0) {
  const tireCol = '#262d2b';
  const rimCol = '#d5e2dc';
  const hubCol = '#c8a15a';
  const spokeCol = '#b8c8c1';
  const R = WHEEL_RADIUS;
  const tireR = 0.026;
  const rimR = R - 0.028;
  const segs = 24;
  // Circular tire & rim built from clean bridged tubular segments in YZ plane (axle along X)
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    const y0 = Math.cos(a0) * (R - tireR * 0.85), z0 = Math.sin(a0) * (R - tireR * 0.85);
    const y1 = Math.cos(a1) * (R - tireR * 0.85), z1 = Math.sin(a1) * (R - tireR * 0.85);
    b.branch([ox, oy + y0, oz + z0], [ox, oy + y1, oz + z1], tireR, tireR, tireCol, 6);
    const ry0 = Math.cos(a0) * rimR, rz0 = Math.sin(a0) * rimR;
    const ry1 = Math.cos(a1) * rimR, rz1 = Math.sin(a1) * rimR;
    b.branch([ox, oy + ry0, oz + rz0], [ox, oy + ry1, oz + rz1], 0.011, 0.011, rimCol, 5);
  }
  // Hub along X axis
  b.branch([ox - 0.055, oy, oz], [ox + 0.055, oy, oz], 0.028, 0.028, hubCol, 8);
  // 12 crisp alternating spokes so wheel rotation is unmistakably visible!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const side = (i % 2 === 0 ? 1 : -1) * 0.032;
    b.branch([ox + side, oy, oz], [ox, oy + Math.cos(a) * rimR, oz + Math.sin(a) * rimR], 0.0042, 0.0036, spokeCol, 4);
  }
  // Reflective amber safety marker on one spoke for crystal-clear visual rotation tracking
  b.box(ox, oy + rimR * 0.72, oz, 0.016, 0.055, 0.024, '#f0b84b');
}

function _appendFrame(b) {
  const mint = '#5aa88d';
  const mintLight = '#79c4a9';
  const pine = '#2d4f43';
  const leather = '#6f472b';
  const leatherDark = '#4d301d';
  const metal = '#bccbc4';
  const brass = '#cfa356';
  const rackWood = '#8c613d';

  const bb = [0, BB_Y, BB_Z];
  const seatTop = [0, 0.76, 0.22];
  const headBot = [0, 0.66, -0.40];
  const headTop = [0, HEAD_PIVOT_Y, HEAD_PIVOT_Z];
  const rearL = [-0.062, WHEEL_RADIUS, HALF_WHEELBASE];
  const rearR = [0.062, WHEEL_RADIUS, HALF_WHEELBASE];

  // Classic mint/forest touring diamond frame
  b.branch(bb, seatTop, 0.019, 0.018, mint, 7);       // seat tube
  b.branch(bb, headBot, 0.021, 0.020, mint, 7);       // down tube
  b.branch(seatTop, headTop, 0.017, 0.017, mintLight, 7); // top tube
  b.branch(headBot, headTop, 0.023, 0.023, pine, 8);  // head tube
  // Rear triangle (chainstays & seatstays)
  b.branch([-0.03, BB_Y, BB_Z], rearL, 0.012, 0.010, mint, 5);
  b.branch([0.03, BB_Y, BB_Z], rearR, 0.012, 0.010, mint, 5);
  b.branch([-0.02, 0.74, 0.21], rearL, 0.011, 0.010, mintLight, 5);
  b.branch([0.02, 0.74, 0.21], rearR, 0.011, 0.010, mintLight, 5);
  // Seatpost & cozy touring leather saddle
  b.branch(seatTop, [0, SADDLE_Y - 0.02, SADDLE_Z], 0.014, 0.014, metal, 6);
  b.ell(0, SADDLE_Y, SADDLE_Z + 0.02, 0.105, 0.034, 0.145, leather, [0.05, 0, 0]);
  b.ell(0, SADDLE_Y - 0.012, SADDLE_Z - 0.075, 0.046, 0.024, 0.078, leatherDark);
  // Subtle mint rear mudguard arc
  for (let i = 0; i < 8; i++) {
    const a0 = -0.35 + (i / 8) * 1.95;
    const a1 = -0.35 + ((i + 1) / 8) * 1.95;
    const fgR = WHEEL_RADIUS + 0.032;
    b.branch(
      [0, WHEEL_RADIUS + Math.cos(a0) * fgR, HALF_WHEELBASE + Math.sin(a0) * fgR],
      [0, WHEEL_RADIUS + Math.cos(a1) * fgR, HALF_WHEELBASE + Math.sin(a1) * fgR],
      0.022, 0.022, pine, 5
    );
  }
  // Rear timber-slat carrier rack + warm rear reflector
  b.branch([-0.07, 0.72, 0.26], [-0.07, 0.72, 0.74], 0.009, 0.009, pine, 5);
  b.branch([0.07, 0.72, 0.26], [0.07, 0.72, 0.74], 0.009, 0.009, pine, 5);
  b.branch(rearL, [-0.07, 0.72, 0.68], 0.008, 0.008, pine, 5);
  b.branch(rearR, [0.07, 0.72, 0.68], 0.008, 0.008, pine, 5);
  b.box(0, 0.735, 0.52, 0.15, 0.016, 0.38, rackWood);
  b.ell(0, 0.72, 0.76, 0.020, 0.020, 0.012, '#d85544');
  // Bottom bracket shell & chain guard hint
  b.branch([-0.05, BB_Y, BB_Z], [0.05, BB_Y, BB_Z], 0.032, 0.032, brass, 8);
  b.branch([0.042, BB_Y + 0.04, BB_Z], [0.042, WHEEL_RADIUS + 0.02, HALF_WHEELBASE], 0.006, 0.006, '#39413f', 4);
  b.branch([0.042, BB_Y - 0.04, BB_Z], [0.042, WHEEL_RADIUS - 0.02, HALF_WHEELBASE], 0.006, 0.006, '#39413f', 4);
}

function _appendSteerAssembly(b, ox = 0, oy = 0, oz = 0) {
  const pine = '#2d4f43';
  const metal = '#c9d7d0';
  const leather = '#6f472b';
  const brass = '#d9ac56';
  const rattan = '#b98f58';
  const rattanDark = '#8c693d';

  const axleLocalY = WHEEL_RADIUS - HEAD_PIVOT_Y; // -0.50
  const axleLocalZ = -HALF_WHEELBASE - HEAD_PIVOT_Z; // -0.20
  // Crown + twin fork blades down to front axle
  b.box(ox, oy - 0.14, oz - 0.05, 0.13, 0.032, 0.045, pine);
  b.branch([ox - 0.058, oy - 0.14, oz - 0.05], [ox - 0.058, oy + axleLocalY, oz + axleLocalZ], 0.015, 0.011, pine, 6);
  b.branch([ox + 0.058, oy - 0.14, oz - 0.05], [ox + 0.058, oy + axleLocalY, oz + axleLocalZ], 0.015, 0.011, pine, 6);
  // Stem + swept-back touring handlebars reaching exact grips (±GRIP_LOCAL_X, GRIP_LOCAL_Y, GRIP_LOCAL_Z)
  b.branch([ox, oy, oz], [ox, oy + GRIP_LOCAL_Y, oz + 0.02], 0.016, 0.015, metal, 7);
  b.branch([ox, oy + GRIP_LOCAL_Y, oz + 0.02], [ox - 0.15, oy + GRIP_LOCAL_Y, oz + 0.03], 0.013, 0.013, metal, 6);
  b.branch([ox, oy + GRIP_LOCAL_Y, oz + 0.02], [ox + 0.15, oy + GRIP_LOCAL_Y, oz + 0.03], 0.013, 0.013, metal, 6);
  b.branch([ox - 0.15, oy + GRIP_LOCAL_Y, oz + 0.03], [ox - GRIP_LOCAL_X, oy + GRIP_LOCAL_Y, oz + GRIP_LOCAL_Z], 0.013, 0.013, metal, 6);
  b.branch([ox + 0.15, oy + GRIP_LOCAL_Y, oz + 0.03], [ox + GRIP_LOCAL_X, oy + GRIP_LOCAL_Y, oz + GRIP_LOCAL_Z], 0.013, 0.013, metal, 6);
  // Leather grips centered right at grip anchor points
  b.branch([ox - 0.21, oy + GRIP_LOCAL_Y, oz + 0.085], [ox - GRIP_LOCAL_X - 0.03, oy + GRIP_LOCAL_Y, oz + GRIP_LOCAL_Z + 0.03], 0.019, 0.019, leather, 7);
  b.branch([ox + 0.21, oy + GRIP_LOCAL_Y, oz + 0.085], [ox + GRIP_LOCAL_X + 0.03, oy + GRIP_LOCAL_Y, oz + GRIP_LOCAL_Z + 0.03], 0.019, 0.019, leather, 7);
  // Brass touring bell + warm front lamp + woven rattan basket
  b.ell(ox + 0.14, oy + GRIP_LOCAL_Y + 0.028, oz + 0.03, 0.025, 0.022, 0.025, brass);
  b.ell(ox, oy - 0.07, oz - 0.14, 0.034, 0.034, 0.044, brass);
  b.ell(ox, oy - 0.07, oz - 0.18, 0.028, 0.028, 0.010, '#fff2c2');
  // Small cozy front basket
  b.box(ox, oy + 0.02, oz - 0.14, 0.25, 0.14, 0.17, rattan);
  b.box(ox, oy + 0.092, oz - 0.14, 0.265, 0.018, 0.185, rattanDark);
}

function _appendCrankset(b, ox = 0, oy = 0, oz = 0) {
  const metal = '#c7d4cd';
  const ring = '#485b53';
  // Chainring disc (octagonal ring on right side)
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * TAU;
    const a1 = ((i + 1) / 12) * TAU;
    b.branch(
      [ox + 0.052, oy + Math.cos(a0) * 0.078, oz + Math.sin(a0) * 0.078],
      [ox + 0.052, oy + Math.cos(a1) * 0.078, oz + Math.sin(a1) * 0.078],
      0.010, 0.010, ring, 5
    );
  }
  // Right crank arm (+Y) & left crank arm (-Y)
  b.branch([ox + 0.068, oy, oz], [ox + 0.068, oy + CRANK_RADIUS, oz], 0.012, 0.010, metal, 5);
  b.branch([ox + 0.068, oy + CRANK_RADIUS, oz], [ox + PEDAL_X, oy + CRANK_RADIUS, oz], 0.008, 0.008, metal, 5);
  b.branch([ox - 0.068, oy, oz], [ox - 0.068, oy - CRANK_RADIUS, oz], 0.012, 0.010, metal, 5);
  b.branch([ox - 0.068, oy - CRANK_RADIUS, oz], [ox - PEDAL_X, oy - CRANK_RADIUS, oz], 0.008, 0.008, metal, 5);
}

function _appendPedal(b, ox = 0, oy = 0, oz = 0) {
  b.box(ox, oy, oz, 0.088, 0.022, 0.095, '#3b4340');
  b.box(ox, oy + 0.012, oz, 0.078, 0.006, 0.084, '#66706c');
}

// Single-draw-call static idle mesh (wooden bike stand + parked touring bicycle combined!)
// Keeps world-200-cabin-ext draw-call & CPU overhead at +1 draw call until cycling actually starts.
function buildParkedStandAndBikeGeo() {
  const b = new Batch(7400);
  _appendBikeStand(b);
  _appendFrame(b);
  _appendSpokedWheel(b, 0, WHEEL_RADIUS, HALF_WHEELBASE);
  _appendSpokedWheel(b, 0, WHEEL_RADIUS, -HALF_WHEELBASE);
  _appendSteerAssembly(b, 0, HEAD_PIVOT_Y, HEAD_PIVOT_Z);
  _appendCrankset(b, 0, BB_Y, BB_Z);
  _appendPedal(b, PEDAL_X, BB_Y + CRANK_RADIUS, BB_Z);
  _appendPedal(b, -PEDAL_X, BB_Y - CRANK_RADIUS, BB_Z);
  return b.geometry();
}

function buildBikeStandGeo() {
  const b = new Batch(7401);
  _appendBikeStand(b);
  return b.geometry();
}

function buildSpokedWheelGeo() {
  const b = new Batch(7402);
  _appendSpokedWheel(b, 0, 0, 0);
  return b.geometry();
}

function buildFrameGeo() {
  const b = new Batch(7403);
  _appendFrame(b);
  return b.geometry();
}

function buildSteerAssemblyGeo() {
  // Coordinates relative to steerGroup origin (0, HEAD_PIVOT_Y=0.84, HEAD_PIVOT_Z=-0.34)
  const b = new Batch(7404);
  _appendSteerAssembly(b, 0, 0, 0);
  return b.geometry();
}

function buildCranksetGeo() {
  // Centered at bottom bracket (0, BB_Y, BB_Z); right crank points +Y, left crank points -Y
  const b = new Batch(7405);
  _appendCrankset(b, 0, 0, 0);
  return b.geometry();
}

function buildPedalGeo() {
  const b = new Batch(7406);
  _appendPedal(b, 0, 0, 0);
  return b.geometry();
}

function buildUnitLimbGeo(rBot = 0.048, rTop = 0.042, col = '#ffffff') {
  // Unit-length cylinder along +Y from y=0 to y=1 so orientSegmentMesh scales Y cleanly!
  const b = new Batch(7410);
  b.tube(0, 0.5, 0, rBot, 1.0, rTop, col, 8);
  b.ell(0, 0.02, 0, rBot * 1.02, rBot * 0.9, rBot * 1.02, col);
  b.ell(0, 0.98, 0, rTop * 1.02, rTop * 0.9, rTop * 1.02, col);
  return b.geometry();
}

function buildBootGeo() {
  const b = new Batch(7411);
  // Boot resting flat on pedal surface (sole at y=0, toe toward -Z)
  b.box(0, 0.025, -0.028, 0.092, 0.050, 0.215, '#4b3022');
  b.box(0, 0.006, -0.028, 0.096, 0.016, 0.220, '#272326');
  return b.geometry();
}

function buildHandGeo() {
  const b = new Batch(7412);
  b.ell(0, 0, 0, 0.036, 0.032, 0.044, '#ffffff');
  return b.geometry();
}

function buildTorsoGeo(coatHex, accentHex, pantsHex,look) {
  const b = new Batch(7413);
  // Pelvis & seated hip base
  b.ell(0, 0.02, 0, 0.145, 0.088, 0.115, pantsHex);
  // Torso jacket tapering from waist to shoulders along +Y up to TORSO_LEN (0.48m)
  b.tube(0, 0.25, 0, 0.128, 0.44, 0.168, coatHex, 10);
  b.ell(0, 0.46, 0, 0.205, 0.068, 0.112, coatHex);
  // Scarf / collar accent + cozy backpack hint
  b.ell(0, 0.485, -0.015, 0.118, 0.048, 0.112, accentHex);
  if(look.pack){
  b.box(0, 0.28, 0.145, 0.21, 0.24, 0.095, '#6e452c');
  b.ell(0, 0.35, 0.165, 0.136, 0.082, 0.058, '#b97846', null, 0, true);
  b.box(0, 0.265, 0.200, 0.157, 0.088, 0.032, '#985c34');
  for (const side of [-1, 1]) {
    b.beam([side * 0.148, 0.46, 0.02], [side * 0.082, 0.36, 0.18], 0.032, 0.025, '#603b28');
    b.box(side * 0.056, 0.29, 0.222, 0.023, 0.182, 0.012, '#543427');
    b.box(side * 0.056, 0.315, 0.232, 0.032, 0.026, 0.012, accentHex);
  }
  }
  if(look.scarf){
    b.ell(0, 0.455, 0.025, 0.153, 0.047, 0.14, accentHex, null, 0, true);
    b.beam([-.09,.46,.14],[-.125,.31,.242],.046,.016,accentHex);
  }
  return b.geometry();
}

function buildHeadGeo(skinHex, hairHex, look) {
  const b = new Batch(7414);
  // Neck + warm head + hair cap facing -Z
  b.tube(0, 0.04, 0, 0.048, 0.09, 0.046, skinHex, 8);
  b.ell(0, 0.165, -0.006, 0.106, 0.122, 0.112, skinHex);
  b.ell(0, 0.212, 0.014, 0.118, 0.105, 0.126, hairHex);
  b.ell(0, 0.148, 0.056, 0.108, 0.092, 0.084, hairHex);
  // 林间轻骑头盔，饰以弧形护边、透气槽和琥珀色尾灯。
  b.ell(0, 0.235, 0.008, 0.148, 0.127, 0.165, '#e9d4a2', null, 0, true);
  b.ell(0, 0.215, 0.002, 0.149, 0.051, 0.174, '#294641', null, 0, true);
  b.ell(0, 0.211, 0.164, 0.06, 0.022, 0.017, '#f8a34c');
  for (const s of [-1, 1]) {
    b.ell(s * 0.050, 0.323, 0.048, 0.016, 0.018, 0.072, '#46695e', [0.28, 0, 0]);
    b.branch([s * 0.11, 0.209, -0.03], [s * 0.067, 0.085, -0.024], 0.013, 0.011, '#3b322d');
  }
  // Subtle dark eyes
  b.ell(-0.042, 0.165, -0.104, 0.012, 0.014, 0.008, '#231f24');
  b.ell(0.042, 0.165, -0.104, 0.012, 0.014, 0.008, '#231f24');
  leisureHair(b,look,.165,-.006);
  return b.geometry();
}

// ---------------------------------------------------------------------------
// Main Cycling Controller (L04 / T27 / T30)
// ---------------------------------------------------------------------------
export class CyclingController {
  constructor(park, opts = {}) {
    this.park = park || null;
    this.modeHub = opts.modeHub || park?.modeHub || null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onAudio = typeof opts.onAudio === 'function' ? opts.onAudio : null;
    this.onFieldGuide = typeof opts.onFieldGuide === 'function' ? opts.onFieldGuide : null;
    this.onGuideEvent = typeof opts.onGuideEvent === 'function' ? opts.onGuideEvent : null;
    this.onSafeSpot = typeof opts.onSafeSpot === 'function' ? opts.onSafeSpot : null;
    this.onExit = typeof opts.onExit === 'function' ? opts.onExit : null;
    this.onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : null;

    // Physical & kinematic state
    const stand = LEISURE_ANCHORS['bike-stand'];
    this.active = false;
    this.x = stand.mountSpot.x;
    this.y = stand.mountSpot.y;
    this.z = stand.mountSpot.z;
    this.yaw = stand.mountSpot.yaw;
    this.pitch = 0;
    this.roll = 0;
    this.steerAngle = 0;
    this.speed = 0;
    this.mileageMeters = 0;
    this.wheelAngle = 0;
    this.crankAngle = 0;
    this.autoCruise = !!opts.autoCruise;
    this.routeMode = opts.routeMode === 'free' ? 'free' : 'cabin-bamboo-lake'; // 'cabin-bamboo-lake' | 'free'
    this.reducedMotion = !!opts.reducedMotion;
    this.soundEnabled = opts.soundEnabled !== false;
    this.loopDist = 0;
    this.loopStartDist = 0;
    this.loopsCompleted = 0;

    // Fixed-timestep accumulator for 15/30/60 FPS determinism
    this._accum = 0;
    this._virtualInput = { throttle: 0, brake: 0, steer: 0 };
    this._prevKeys = null;
    this._freewheelAccum = 0;
    this._lastHazardNoticeAt = -99;
    this._guideRecorded = new Set();

    // Hazard & contact telemetry
    this.hazardActive = false;
    this.hazardType = '';
    this.hazardPrompt = '';
    this.dismountSafe = true;
    this.frontWheelErr = 0;
    this.rearWheelErr = 0;
    this.footPedalErr = 0;
    this.handGripErr = 0;
    this.cameraUpY = 1;
    this.cameraFlipped = false;

    // Chase camera state
    this._camYaw = this.yaw;
    this._camPitch = -0.14;
    this._camDist = 3.85;
    this._camOrbitYaw = 0;
    this._camInitialized = false;
    this._savedActorVisible = true;

    // 3D Scene Graph & disposal tracking
    this.root = null;
    this.parkedMergedMesh = null;
    this._bikeMat = null;
    this._articulatedBuilt = false;
    this._atStand = true;
    this.standGroup = null;
    this.bikeRoot = null;
    this.pitchGroup = null;
    this.leanGroup = null;
    this.steerGroup = null;
    this.frontWheel = null;
    this.rearWheel = null;
    this.crankGroup = null;
    this.leftPedal = null;
    this.rightPedal = null;
    this.leftPedalAnchor = null;
    this.rightPedalAnchor = null;
    this.leftGripAnchor = null;
    this.rightGripAnchor = null;
    this.kickstand = null;
    this.bikeShadow = null;
    this.riderGroup = null;
    this._riderParts = null;
    this._riderLookKey = '';
    this._ownedGeos = [];
    this._ownedMats = [];
    this._hits = [];
    this._unsubs = [];
    this._disposed = false;

    this._registerModeHub();
    if (this.park?.scene) {
      this.build();
    }
  }

  setCallbacks(cbs = {}) {
    if (!cbs || typeof cbs !== 'object') return;
    if (typeof cbs.onNotice === 'function') this.onNotice = cbs.onNotice;
    if (typeof cbs.onAudio === 'function') this.onAudio = cbs.onAudio;
    if (typeof cbs.onFieldGuide === 'function') this.onFieldGuide = cbs.onFieldGuide;
    if (typeof cbs.onGuideEvent === 'function') this.onGuideEvent = cbs.onGuideEvent;
    if (typeof cbs.onSafeSpot === 'function') this.onSafeSpot = cbs.onSafeSpot;
    if (typeof cbs.onExit === 'function') this.onExit = cbs.onExit;
    if (typeof cbs.onStateChange === 'function') this.onStateChange = cbs.onStateChange;
  }

  _registerModeHub() {
    if (!this.modeHub) return;
    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.BIKE, {
      onEnter: () => {
        this._parkCompanionAtStand();
      },
      onExit: ({ immediate, reason }) => {
        this._releaseCompanion();
        if (this.active) {
          this._dismountInternal({ immediate: !!immediate, reason: reason || 'mode-exit', exitModeHub: false });
        }
      },
      onEscape: () => {
        if (this.active) {
          this.stop({ reason: 'esc' });
          return true;
        }
        return false;
      },
      onBlur: () => {
        this._virtualInput.throttle = 0;
        this._virtualInput.brake = 0;
        this._virtualInput.steer = 0;
        if (this.active && !this.autoCruise) {
          this.speed *= 0.25;
        }
      },
      onBreakEnd: ({ reason }) => {
        this.forceStop(reason || 'break-end');
      },
      onContextLost: () => {
        this.forceStop('context-lost');
      }
    }));
  }

  _parkCompanionAtStand() {
    const comp = this.park?.companion;
    if (!comp) return;
    const spot = getLeisurePetWaitSpot('bike', this.park);
    if (typeof comp.parkAtWaitSpot === 'function') comp.parkAtWaitSpot(spot, 'leisure-bike');
  }

  _releaseCompanion() {
    const comp = this.park?.companion;
    if (!comp) return;
    if (typeof comp.clearWaitSpot === 'function') comp.clearWaitSpot('leisure-bike');
  }

  // -------------------------------------------------------------------------
  // 3D Model Construction & World Rebuild Safety (1 Idle Draw Call, Zero Leaks)
  // -------------------------------------------------------------------------
  build() {
    if (this._disposed || !this.park?.scene) return;
    if (this.root && this.root.parent) return;

    this._disposeSceneObjects();

    const p = this.park;
    const root = this.root = new T.Group();
    root.name = 'LeisureCyclingRoot';

    // Shared vertex-color material (zero shadow bloat, crisp daylight & dusk readability)
    const bikeMat = this._bikeMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    this._ownedMats.push(bikeMat);

    // Single-draw-call merged idle mesh (cabin wooden bike stand + parked touring bicycle)
    // Articulated frame/wheels/crank/rider are built lazily on first start()!
    const standAnchor = LEISURE_ANCHORS['bike-stand'];
    const standY = sampleGroundHeight(p, standAnchor.mountSpot.x, standAnchor.mountSpot.z);
    const parkedGeo = buildParkedStandAndBikeGeo();
    this._ownedGeos.push(parkedGeo);
    const parkedMergedMesh = this.parkedMergedMesh = new T.Mesh(parkedGeo, bikeMat);
    parkedMergedMesh.name = 'CabinBikeStandAndBikeIdle';
    parkedMergedMesh.position.set(standAnchor.mountSpot.x, standY, standAnchor.mountSpot.z);
    parkedMergedMesh.rotation.y = -standAnchor.mountSpot.yaw;
    parkedMergedMesh.castShadow = false;
    parkedMergedMesh.receiveShadow = true;
    parkedMergedMesh.userData.noOcclude = true;
    root.add(parkedMergedMesh);

    const parent = p.outdoors || p.scene;
    parent.add(root);

    this._atStand = Math.hypot(this.x - standAnchor.mountSpot.x, this.z - standAnchor.mountSpot.z) < 0.35;
    if (!this._atStand || this.active) {
      this._ensureArticulatedBuilt();
    }
    this._syncIdleVisualMode();
    this._syncBikeTransformAndIK();
    this._updateHitbox();
  }

  _ensureArticulatedBuilt() {
    if (this._disposed || this._articulatedBuilt || !this.root) return;
    const p = this.park;
    const bikeMat = this._bikeMat || new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    if (!this._bikeMat) {
      this._bikeMat = bikeMat;
      this._ownedMats.push(bikeMat);
    }
    const standMat = p?.mat || bikeMat;

    // 1. Standalone Wooden Bike Stand (shown only while bicycle is away from stand!)
    const standAnchor = LEISURE_ANCHORS['bike-stand'];
    const standY = sampleGroundHeight(p, standAnchor.mountSpot.x, standAnchor.mountSpot.z);
    const standGroup = this.standGroup = new T.Group();
    standGroup.name = 'CabinBikeStand';
    standGroup.position.set(standAnchor.mountSpot.x, standY, standAnchor.mountSpot.z);
    standGroup.rotation.y = -standAnchor.mountSpot.yaw;
    const standGeo = buildBikeStandGeo();
    this._ownedGeos.push(standGeo);
    const standMesh = new T.Mesh(standGeo, standMat);
    standMesh.castShadow = false;
    standMesh.receiveShadow = true;
    standMesh.userData.noOcclude = true;
    standGroup.add(standMesh);
    this.root.add(standGroup);

    // 2. Touring Bicycle Hierarchy: bikeRoot -> pitchGroup -> leanGroup
    const bikeRoot = this.bikeRoot = new T.Group();
    bikeRoot.name = 'TouringBicycle';
    const pitchGroup = this.pitchGroup = new T.Group();
    const leanGroup = this.leanGroup = new T.Group();
    bikeRoot.add(pitchGroup);
    pitchGroup.add(leanGroup);

    // Main frame
    const frameGeo = buildFrameGeo();
    this._ownedGeos.push(frameGeo);
    const frameMesh = new T.Mesh(frameGeo, bikeMat);
    frameMesh.castShadow = false;
    frameMesh.receiveShadow = true;
    frameMesh.userData.noOcclude = true;
    leanGroup.add(frameMesh);

    // Shared spoked wheel geometry for front & rear wheels (exact radius = WHEEL_RADIUS = 0.34m)
    const wheelGeo = buildSpokedWheelGeo();
    this._ownedGeos.push(wheelGeo);

    const rearWheel = this.rearWheel = new T.Mesh(wheelGeo, bikeMat);
    rearWheel.position.set(0, WHEEL_RADIUS, HALF_WHEELBASE);
    rearWheel.castShadow = false;
    rearWheel.userData.noOcclude = true;
    leanGroup.add(rearWheel);

    // Steer assembly (fork, handlebars, grips, bell, basket + front wheel)
    const steerGroup = this.steerGroup = new T.Group();
    steerGroup.position.set(0, HEAD_PIVOT_Y, HEAD_PIVOT_Z);
    const steerGeo = buildSteerAssemblyGeo();
    this._ownedGeos.push(steerGeo);
    const steerMesh = new T.Mesh(steerGeo, bikeMat);
    steerMesh.castShadow = false;
    steerMesh.userData.noOcclude = true;
    steerGroup.add(steerMesh);

    const frontWheel = this.frontWheel = new T.Mesh(wheelGeo, bikeMat);
    frontWheel.position.set(0, WHEEL_RADIUS - HEAD_PIVOT_Y, -HALF_WHEELBASE - HEAD_PIVOT_Z);
    frontWheel.castShadow = false;
    frontWheel.userData.noOcclude = true;
    steerGroup.add(frontWheel);

    // Exact handlebar grip anchors for analytical arm IK & QA handGripErr measurement
    const leftGripAnchor = this.leftGripAnchor = new T.Object3D();
    leftGripAnchor.position.set(-GRIP_LOCAL_X, GRIP_LOCAL_Y, GRIP_LOCAL_Z);
    steerGroup.add(leftGripAnchor);

    const rightGripAnchor = this.rightGripAnchor = new T.Object3D();
    rightGripAnchor.position.set(GRIP_LOCAL_X, GRIP_LOCAL_Y, GRIP_LOCAL_Z);
    steerGroup.add(rightGripAnchor);
    leanGroup.add(steerGroup);

    // Crankset + counter-rotating level pedals + pedal foot anchors
    const crankGroup = this.crankGroup = new T.Group();
    crankGroup.position.set(0, BB_Y, BB_Z);
    const crankGeo = buildCranksetGeo();
    this._ownedGeos.push(crankGeo);
    const crankMesh = new T.Mesh(crankGeo, bikeMat);
    crankMesh.castShadow = false;
    crankMesh.userData.noOcclude = true;
    crankGroup.add(crankMesh);

    const pedalGeo = buildPedalGeo();
    this._ownedGeos.push(pedalGeo);

    const rightPedal = this.rightPedal = new T.Mesh(pedalGeo, bikeMat);
    rightPedal.position.set(PEDAL_X, CRANK_RADIUS, 0);
    rightPedal.castShadow = false;
    rightPedal.userData.noOcclude = true;
    const rightPedalAnchor = this.rightPedalAnchor = new T.Object3D();
    rightPedalAnchor.position.set(0, PEDAL_TOP_OFF, 0);
    rightPedal.add(rightPedalAnchor);
    crankGroup.add(rightPedal);

    const leftPedal = this.leftPedal = new T.Mesh(pedalGeo, bikeMat);
    leftPedal.position.set(-PEDAL_X, -CRANK_RADIUS, 0);
    leftPedal.castShadow = false;
    leftPedal.userData.noOcclude = true;
    const leftPedalAnchor = this.leftPedalAnchor = new T.Object3D();
    leftPedalAnchor.position.set(0, PEDAL_TOP_OFF, 0);
    leftPedal.add(leftPedalAnchor);
    crankGroup.add(leftPedal);
    leanGroup.add(crankGroup);

    // Kickstand (down when parked off-stand, folded cleanly up while riding)
    const kickGeo = new T.BoxGeometry(0.018, 0.30, 0.018);
    this._ownedGeos.push(kickGeo);
    const kickMat = new T.MeshLambertMaterial({ color: '#3b4a45' });
    this._ownedMats.push(kickMat);
    const kickstand = this.kickstand = new T.Mesh(kickGeo, kickMat);
    kickstand.position.set(-0.08, 0.16, 0.24);
    kickstand.rotation.set(0.18, 0, 0.26);
    kickstand.castShadow = false;
    kickstand.userData.noOcclude = true;
    leanGroup.add(kickstand);

    // Soft ground contact shadow under moving bicycle (zero extra shadow pass cost!)
    const shadowGeo = new T.CircleGeometry(0.68, 16);
    this._ownedGeos.push(shadowGeo);
    const shadowMat = new T.MeshBasicMaterial({
      color: 0x101c16,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    this._ownedMats.push(shadowMat);
    const bikeShadow = this.bikeShadow = new T.Mesh(shadowGeo, shadowMat);
    bikeShadow.rotation.x = -Math.PI * 0.5;
    bikeShadow.scale.set(0.55, 1.25, 1);
    bikeShadow.position.set(0, 0.016, 0);
    bikeShadow.userData.noOcclude = true;
    pitchGroup.add(bikeShadow);

    // 3. Articulated Cyclist Rig (visible ONLY while active === true!)
    this._buildRiderRig(leanGroup);

    this.root.add(bikeRoot);
    this._articulatedBuilt = true;
    this._syncIdleVisualMode();
  }

  _syncIdleVisualMode() {
    const useMerged = !this.active && this._atStand;
    if (this.parkedMergedMesh) this.parkedMergedMesh.visible = useMerged;
    if (this.standGroup) this.standGroup.visible = !useMerged;
    if (this.bikeRoot) this.bikeRoot.visible = !useMerged;
    if (this.riderGroup) this.riderGroup.visible = this.active;
    if (this.kickstand) this.kickstand.visible = !this.active && !useMerged;
  }

  _buildRiderRig(parent) {
    const outCol = leisureLook(this.park?.flight?.look,this.park?.flight?.style);
    this._riderLookKey = outCol.key;
    const { skin: skinHex, hair: hairHex } = outCol;

    const riderGroup = this.riderGroup = new T.Group();
    riderGroup.name = 'ArticulatedCyclist';
    riderGroup.visible = this.active;

    const riderMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const coatMat = new T.MeshLambertMaterial({ color: outCol.coat });
    const pantsMat = new T.MeshLambertMaterial({ color: outCol.pants });
    const gloveMat = new T.MeshLambertMaterial({ color: '#4c2c22' });
    this._ownedMats.push(riderMat, coatMat, pantsMat, gloveMat);

    // Torso pivot at pelvis (0, HIP_Y, HIP_Z) leaning forward gently
    const torsoPivot = new T.Group();
    torsoPivot.position.set(0, HIP_Y, HIP_Z);
    torsoPivot.rotation.x = -TORSO_LEAN;
    const torsoGeo = buildTorsoGeo(outCol.coat, outCol.accent, outCol.pants,outCol);
    const headGeo = buildHeadGeo(skinHex, hairHex,outCol);
    this._ownedGeos.push(torsoGeo, headGeo);

    const torsoMesh = new T.Mesh(torsoGeo, riderMat);
    torsoMesh.scale.set(outCol.scaleX,outCol.scaleY,1);
    torsoMesh.castShadow = false;
    torsoMesh.userData.noOcclude = true;
    torsoPivot.add(torsoMesh);

    const headPivot = new T.Group();
    headPivot.position.set(0, TORSO_LEN*outCol.scaleY + 0.02, -0.01);
    headPivot.rotation.x = TORSO_LEAN * 0.78;
    const headMesh = new T.Mesh(headGeo, riderMat);
    headMesh.castShadow = false;
    headMesh.userData.noOcclude = true;
    headPivot.add(headMesh);
    torsoPivot.add(headPivot);
    riderGroup.add(torsoPivot);

    // Shared limb geometries (reused for left & right!)
    const thighGeo = buildUnitLimbGeo(0.064, 0.052, '#ffffff');
    const shinGeo = buildUnitLimbGeo(0.050, 0.040, '#ffffff');
    const armGeo = buildUnitLimbGeo(0.044, 0.036, '#ffffff');
    const bootGeo = buildBootGeo();
    const handGeo = buildHandGeo();
    this._ownedGeos.push(thighGeo, shinGeo, armGeo, bootGeo, handGeo);

    const makeLimb = (geo, mat) => {
      const m = new T.Mesh(geo, mat);
      m.castShadow = false;
      m.userData.noOcclude = true;
      riderGroup.add(m);
      return m;
    };

    const leftThigh = makeLimb(thighGeo, pantsMat);
    const leftShin = makeLimb(shinGeo, pantsMat);
    const leftFoot = makeLimb(bootGeo, riderMat);
    const rightThigh = makeLimb(thighGeo, pantsMat);
    const rightShin = makeLimb(shinGeo, pantsMat);
    const rightFoot = makeLimb(bootGeo, riderMat);

    const leftUpperArm = makeLimb(armGeo, coatMat);
    const leftForearm = makeLimb(armGeo, coatMat);
    const leftHand = makeLimb(handGeo, gloveMat);
    const rightUpperArm = makeLimb(armGeo, coatMat);
    const rightForearm = makeLimb(armGeo, coatMat);
    const rightHand = makeLimb(handGeo, gloveMat);

    this._riderParts = {
      scaleX:outCol.scaleX,scaleY:outCol.scaleY,
      torsoPivot, headPivot,
      leftThigh, leftShin, leftFoot,
      rightThigh, rightShin, rightFoot,
      leftUpperArm, leftForearm, leftHand,
      rightUpperArm, rightForearm, rightHand
    };
    parent.add(riderGroup);
  }

  _disposeSceneObjects() {
    if (this.root) {
      this.root.removeFromParent();
      this.root.clear();
      this.root = null;
    }
    for (let i = 0; i < this._ownedGeos.length; i++) {
      try { this._ownedGeos[i].dispose(); } catch {}
    }
    this._ownedGeos.length = 0;
    for (let i = 0; i < this._ownedMats.length; i++) {
      try { this._ownedMats[i].dispose(); } catch {}
    }
    this._ownedMats.length = 0;
    this.parkedMergedMesh = null;
    this._bikeMat = null;
    this._articulatedBuilt = false;
    this._atStand = true;
    this.standGroup = null;
    this.bikeRoot = null;
    this.pitchGroup = null;
    this.leanGroup = null;
    this.steerGroup = null;
    this.frontWheel = null;
    this.rearWheel = null;
    this.crankGroup = null;
    this.leftPedal = null;
    this.rightPedal = null;
    this.leftPedalAnchor = null;
    this.rightPedalAnchor = null;
    this.leftGripAnchor = null;
    this.rightGripAnchor = null;
    this.kickstand = null;
    this.bikeShadow = null;
    this.riderGroup = null;
    this._riderParts = null;
  }

  resetWorld() {
    // Called during park.clearWorld() before rebuild; rebuilds cleanly on next update/start
    if (this.active) {
      this.forceStop('world-reset');
    }
    this._disposeSceneObjects();
    this._hits.length = 0;
  }

  // -------------------------------------------------------------------------
  // Start / Stop / ForceStop / Safe Dismount Lifecycle (T27, T30, T31)
  // -------------------------------------------------------------------------
  start(opts = {}) {
    if (this._disposed) return false;
    const p = this.park;
    if (this.modeHub && (this.modeHub.surface === TOP_SURFACES.COACH || this.modeHub.surface === TOP_SURFACES.REPLAY)) {
      return false;
    }
    if (p?.scene && (!this.root || !this.root.parent)) {
      this.build();
    }

    // Clear competing locomotion / indoor / flight / sit states cleanly before entering BIKE mode
    if (p) {
      p.cancelWarp?.();
      p.stopWeekTour?.();
      p.stopCinematic?.('bike');
      p.cancelEmote?.('bike');
      if (p.flight?.active) p.flight.end?.();
      if (p.indoor) p.leave?.(false);
      if (p.seated) p.stand?.();
      p.setMode?.('free');
      p.keys?.clear?.();
    }

    if (this.modeHub && this.modeHub.liveMode !== LIVE_MODES.BIKE) {
      const res = this.modeHub.enterLiveMode(LIVE_MODES.BIKE, { allowSample: true, reason: opts.reason || 'bike-start' });
      if (!res.ok) return false;
    } else if (!this.modeHub) {
      this._parkCompanionAtStand();
    }

    const stand = LEISURE_ANCHORS['bike-stand'].mountSpot;
    const shouldMoveToStand = opts.teleportToStand !== false || !Number.isFinite(this.x) || !Number.isFinite(this.z)
      || checkBikeHazard(p, this.x, this.z, this.x, this.z, _hazardBuf).hazard;
    if (shouldMoveToStand) {
      this.x = stand.x;
      this.z = stand.z;
      this.yaw = stand.yaw;
      this.y = sampleGroundHeight(p, this.x, this.z);
    }

    // Ensure articulated bicycle + cyclist rig is built lazily and matches current traveler look
    if (p?.scene) {
      if (p.flight?.look && this._articulatedBuilt) {
        const l = p.flight.look;
        const key = leisureLook(l,p.flight.style).key;
        if (key !== this._riderLookKey) {
          this._disposeSceneObjects();
          this.build();
        }
      }
      this._ensureArticulatedBuilt();
    }

    const proj = projectOntoBikeLoop(this.x, this.z, _loopProj);
    this.loopDist = proj.s;
    this.loopStartDist = proj.s;
    this.routeMode = opts.route === 'free' ? 'free' : 'cabin-bamboo-lake';
    this._guideRecorded.clear();
    this.autoCruise = this.routeMode !== 'free' && !!opts.autoCruise;
    this.speed = 0;
    this.steerAngle = 0;
    this.roll = 0;
    this._accum = 0;
    this.hazardActive = false;
    this.hazardType = '';
    this.hazardPrompt = '';
    this.dismountSafe = true;
    this.cameraFlipped = false;
    this.cameraUpY = 1;
    this._camYaw = this.yaw;
    this._camPitch = -0.14;
    this._manualPitch = 0;
    this._camOrbitYaw = 0;
    this._camInitialized = false;

    this.active = true;
    this._atStand = false;
    this._syncIdleVisualMode();
    if (p?.flight?.actor?.root) {
      this._savedActorVisible = p.flight.actor.root.visible;
      p.flight.actor.root.visible = false;
    }
    if (p?.flight?.shadow) p.flight.shadow.visible = false;

    if (p) {
      p.x = this.x;
      p.z = this.z;
      p.y = this.y + 1.66;
      p.yaw = this.yaw;
      p.pitch = -0.06;
      p.syncCells?.(true);
      p.markDirty?.();
    }

    this._syncBikeTransformAndIK();
    this._applyChaseCamera(0, true);
    this._updateHitbox();

    this.onSafeSpot?.('bike-stand');
    this._emitGuide('bike.cabin-start', 'cabin');
    if (this.autoCruise) {
      this._emitGuide('bike.auto-cruise', 'valley');
    }
    this._playAudio('bike-bell', { sourceId: 'bike:start' });
    this.onNotice?.(this.autoCruise
      ? '已开启林间自动巡航 · 随时按方向键接管或点「安全下车」'
      : '已跨上林间单车 · W/S 加减速、A/D 转向，也可开启自动巡航');
    this.onStateChange?.(this.getBikeMetrics());
    return true;
  }

  stop(opts = {}) {
    if (!this.active) return false;
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.BIKE) {
      this._pendingDismountOpts = opts;
      this.modeHub.exitLiveMode(opts.reason || 'bike-dismount', { immediate: !!opts.immediate });
      return true;
    }
    return this._dismountInternal({ ...opts, exitModeHub: false });
  }

  dismount(opts = {}) {
    return this.stop(opts);
  }

  forceStop(reason = 'force') {
    if (!this.active) {
      this._virtualInput.throttle = 0;
      this._virtualInput.brake = 0;
      this._virtualInput.steer = 0;
      return false;
    }
    this._dismountInternal({ immediate: true, reason, exitModeHub: false });
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.BIKE) {
      this.modeHub.exitLiveMode(reason, { immediate: true });
    }
    return true;
  }

  _dismountInternal(opts = {}) {
    const merged = this._pendingDismountOpts ? { ...this._pendingDismountOpts, ...opts } : opts;
    this._pendingDismountOpts = null;
    const p = this.park;

    this.active = false;
    this.autoCruise = false;
    this.speed = 0;
    this.steerAngle = 0;
    this.roll = 0;
    this._accum = 0;
    this._virtualInput.throttle = 0;
    this._virtualInput.brake = 0;
    this._virtualInput.steer = 0;
    this.hazardActive = false;
    this.hazardType = '';
    this.hazardPrompt = '';

    // Guarantee safe dry-land dismount (never underwater, inside walls, in mid-air, or on cliffs!)
    const stand = LEISURE_ANCHORS['bike-stand'].mountSpot;
    const returnToStand = !!merged.returnToStand;
    const sideRightX = Math.cos(this.yaw);
    const sideRightZ = Math.sin(this.yaw);
    const probeX = returnToStand ? LEISURE_ANCHORS['bike-stand'].safeGround.x : (this.x - sideRightX * 0.85);
    const probeZ = returnToStand ? LEISURE_ANCHORS['bike-stand'].safeGround.z : (this.z - sideRightZ * 0.85);
    const safe = findNearestSafeGround(p, probeX, probeZ, 'bike-stand', _safeGroundBuf);
    this.dismountSafe = Number.isFinite(safe.x) && Number.isFinite(safe.y) && Number.isFinite(safe.z);

    // Park bike neatly at bike-stand if requested or if current bike spot is hazardous; otherwise park upright right beside rider
    if (returnToStand || checkBikeHazard(p, this.x, this.z, this.x, this.z, _hazardBuf).hazard) {
      this.x = stand.x;
      this.z = stand.z;
      this.yaw = stand.yaw;
      this.y = sampleGroundHeight(p, this.x, this.z);
    }

    this._atStand = Math.hypot(this.x - stand.x, this.z - stand.z) < 0.35;
    this._syncIdleVisualMode();

    this._syncBikeTransformAndIK();

    if (p) {
      p.keys?.clear?.();
      p.x = safe.x;
      p.z = safe.z;
      p.y = safe.y + (typeof p.eye === 'function' ? p.eye() : 1.66);
      // Keep calm level camera heading (NEVER flips camera!)
      const calmYaw = Number.isFinite(this._camYaw) ? this._camYaw : this.yaw;
      p.yaw = calmYaw;
      p.pitch = 0.02;
      p.yawVel = 0;
      p.pitchVel = 0;
      if (p.flight) {
        p.flight.heading = calmYaw;
        p.flight.resetOrbit?.();
        if (p.flight.actor?.root) {
          p.flight.actor.root.visible = true;
          p.flight.actor.root.position.set(safe.x, safe.y, safe.z);
          p.flight.actor.root.rotation.set(0, -calmYaw, 0);
        }
        p.flight.camera?.(0, p.time?.value || 0);
      }
      if (p.camera) {
        p.camera.rotation.z = 0;
        p.camera.updateMatrixWorld?.();
      }
      p.syncCells?.();
      p.markDirty?.();
    }

    this._releaseCompanion();
    this._updateHitbox();

    if (merged.reason !== 'break-end' && merged.reason !== 'context-lost' && merged.reason !== 'dispose' && merged.reason !== 'world-reset') {
      this._playAudio('dismount-step', { surface: p?.season === 4 ? 'snow' : 'earth', sourceId: 'bike:dismount' });
      this._emitGuide('bike.safe-dismount', 'cabin');
      this.onSafeSpot?.(safe.spotKey || 'bike-stand');
      if (!merged.silent) {
        this.onNotice?.('已安全下车停放单车');
      }
    }
    this.onExit?.({
      reason: merged.reason || 'manual',
      forced: !!merged.immediate,
      dismountSafe: this.dismountSafe,
      safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: safe.yaw, spotKey: safe.spotKey || 'bike-stand' }
    });
    this.onStateChange?.(this.getBikeMetrics());
    return true;
  }

  // -------------------------------------------------------------------------
  // Controls & Options (Keyboard + Mouse + Deterministic QA Hooks)
  // -------------------------------------------------------------------------
  _playAudio(kind, opts = {}) {
    if (!this.soundEnabled || !this.onAudio) return;
    this.onAudio(kind, opts);
  }

  setSoundEnabled(val) {
    this.soundEnabled = !!val;
  }

  setRouteMode(mode) {
    if (mode === 'free' && this.routeMode !== 'free' && this.autoCruise) this.setAutoCruise(false);
    this.routeMode = mode === 'free' ? 'free' : 'cabin-bamboo-lake';
    return this.routeMode;
  }

  setTheme() {
    this.park?.markDirty?.();
  }

  orbitBy(dx = 0, dy = 0) {
    if (!this.active || this._disposed) return;
    this._camOrbitYaw = clamp(this._camOrbitYaw - dx * 0.0045, -1.35, 1.35);
    this._manualPitch = clamp((this._manualPitch || 0) + dy * 0.0032, -0.31, 0.32);
    this.park?.markDirty?.();
  }

  getPetWaitSpot() {
    return getLeisurePetWaitSpot('bike', this.park);
  }

  getStillStamp() {
    if (!this.active) return 'bike:0';
    return `bike:1:${this.x.toFixed(2)},${this.z.toFixed(2)},${this.yaw.toFixed(2)},${this.wheelAngle.toFixed(2)},${this.autoCruise ? 1 : 0}`;
  }

  extraBlocks() {
    return [];
  }

  extraLamps() {
    return [];
  }
  setAutoCruise(enabled) {
    const next = !!enabled;
    this.autoCruise = next;
    if (next && this.active) {
      const proj = projectOntoBikeLoop(this.x, this.z, _loopProj);
      this.loopDist = proj.s;
      this.loopStartDist = proj.s;
      this._emitGuide('bike.auto-cruise', 'valley');
      this.onNotice?.('已开启自动巡航 · 沿「木屋 → 竹缘 → 湖岸」舒缓骑行');
    } else if (!next && this.active) {
      this.onNotice?.('已切换为手动骑行 · W/S 加减速，A/D 转向');
    }
    this.onStateChange?.(this.getBikeMetrics());
    return this.autoCruise;
  }

  setReducedMotion(val) {
    this.reducedMotion = !!val;
    if (this.reducedMotion) {
      this.roll = 0;
    }
  }

  ringBell() {
    this._playAudio('bike-bell', { sourceId: 'bike:bell' });
    return true;
  }

  setVirtualControls({ throttle = 0, brake = 0, steer = 0 } = {}) {
    this._virtualInput.throttle = clamp(Number(throttle) || 0, -1, 1);
    this._virtualInput.brake = clamp(Number(brake) || 0, 0, 1);
    this._virtualInput.steer = clamp(Number(steer) || 0, -1, 1);
  }

  _readInput(overrideControls = null) {
    if (overrideControls) {
      return {
        throttle: clamp(Number(overrideControls.throttle) || 0, -1, 1),
        brake: clamp(Number(overrideControls.brake) || 0, 0, 1),
        steer: clamp(Number(overrideControls.steer) || 0, -1, 1)
      };
    }
    const ks = this.park?.keys;
    let throttle = this._virtualInput.throttle;
    let brake = this._virtualInput.brake;
    let steer = this._virtualInput.steer;
    if (ks && (!this.modeHub || this.modeHub.owns('keyboard', 'bike'))) {
      const fwd = (ks.has('KeyW') || ks.has('ArrowUp')) ? 1 : 0;
      const rev = (ks.has('KeyS') || ks.has('ArrowDown')) ? 1 : 0;
      const right = (ks.has('KeyD') || ks.has('ArrowRight')) ? 1 : 0;
      const left = (ks.has('KeyA') || ks.has('ArrowLeft')) ? 1 : 0;
      if (fwd || rev) throttle = fwd - rev;
      if (ks.has('Space')) brake = 1;
      if (right || left) steer = right - left;
    }
    return { throttle, brake, steer };
  }

  // -------------------------------------------------------------------------
  // Fixed-Timestep Sub-Stepped Physics (15/30/60 FPS Invariant — T30!)
  // -------------------------------------------------------------------------
  _stepFixed(dt, input) {
    const p = this.park;
    const isSoft = !!(this.reducedMotion || p?.soft);
    const oldX = this.x;
    const oldZ = this.z;

    // Manual input immediately takes over from autoCruise cleanly
    if (this.autoCruise && (Math.abs(input.steer) > 0.1 || input.brake > 0.1 || Math.abs(input.throttle) > 0.1)) {
      this.autoCruise = false;
      this.onStateChange?.(this.getBikeMetrics());
    }

    if (this.autoCruise) {
      // 入弯前按前方转角降速，缓解车架横移和镜头骤转。
      const ahead = sampleBikeLoopByDist(this.loopDist + 1.65, p, _loopSample);
      const upcomingTurn = Math.abs(wrapAngle(ahead.yaw - this.yaw));
      const targetSpeed = AUTO_CRUISE_SPEED / (1 + 1.12 * upcomingTurn * upcomingTurn);
      const accel = 2.4;
      if (this.speed < targetSpeed) this.speed = Math.min(targetSpeed, this.speed + accel * dt);
      else if (this.speed > targetSpeed) this.speed = Math.max(targetSpeed, this.speed - 3.0 * dt);

      const desiredDs = this.speed * dt;
      const nextLoopDist = this.loopDist + desiredDs;
      const sample = sampleBikeLoopByDist(nextLoopDist, p, _loopSample);
      const lookAhead = sampleBikeLoopByDist(nextLoopDist + 2.4, p);
      // 车架处是狭窄折返点。在进入反向路段前减速调头，避免倒滑、反转车轮。
      const turn = wrapAngle(sample.yaw - this.yaw);
      if (Math.abs(turn) > 1.13) {
        this.speed = 0;
        this.yaw = wrapAngle(this.yaw + Math.sign(turn) * dt * 1.8);
        this.roll = expFollow(this.roll, 0, 7, dt);
        return;
      }

      // Verify hazard along loop (safety net): on the pre-verified closed auto-cruise loop,
      // ignore false lateral off-bridge slope probes unless longitudinal road grade > 0.34,
      // and never deadlock loopDist on non-zero speed cautions!
      const hz = checkBikeHazard(p, this.x, this.z, sample.x, sample.z, _hazardBuf);
      const alongSlope = Math.abs(lookAhead.y - sample.y) / 2.4;
      const isFalseBridgeEdgeSlope = hz.hazard && hz.type === 'slope' && alongSlope <= 0.34;
      const blockingAutoHazard = hz.hazard && !isFalseBridgeEdgeSlope && (
        hz.maxSpeed <= 0.05 || hz.type === 'indoor' || hz.type === 'water' || hz.type === 'bounds' || hz.type === 'academy'
      );
      if (blockingAutoHazard) {
        this.hazardActive = true;
        this.hazardType = hz.type;
        this.hazardPrompt = hz.reason || '前方路段不宜骑行，已减速提示下车';
        this.speed = Math.max(0, Math.min(this.speed, hz.maxSpeed));
      } else {
        this.hazardActive = false;
        this.hazardType = '';
        this.hazardPrompt = '';
        if (hz.hazard && !isFalseBridgeEdgeSlope && hz.maxSpeed < this.speed) {
          this.speed = Math.max(1.2, Math.min(this.speed, hz.maxSpeed));
        }
        const stepDs = this.speed * dt;
        const effNextLoopDist = stepDs === desiredDs ? nextLoopDist : (this.loopDist + stepDs);
        const effSample = stepDs === desiredDs ? sample : sampleBikeLoopByDist(effNextLoopDist, p, _loopSample);
        const prevLoops = Math.floor((this.loopDist - this.loopStartDist) / BIKE_LOOP_LENGTH);
        this.loopDist = effNextLoopDist;
        const nowLoops = Math.floor((this.loopDist - this.loopStartDist) / BIKE_LOOP_LENGTH);
        if (nowLoops > prevLoops && nowLoops > 0) {
          this.loopsCompleted += 1;
          this._emitGuide('bike.loop-complete', 'cabin');
        }
        // Smooth blend onto spline position when first starting off-spline
        const toX = effSample.x - this.x;
        const toZ = effSample.z - this.z;
        const gap = Math.hypot(toX, toZ);
        if (gap > Math.max(0.18, stepDs * 1.4)) {
          const step = Math.min(gap, Math.max(stepDs, 0.04));
          this.x += (toX / gap) * step;
          this.z += (toZ / gap) * step;
        } else {
          this.x = effSample.x;
          this.z = effSample.z;
        }
        const desiredYaw = effSample.yaw;
        const yawDiff = wrapAngle(desiredYaw - this.yaw);
        this.yaw = wrapAngle(this.yaw + clamp(yawDiff, -2.4 * dt, 2.4 * dt));
        const curveYaw = wrapAngle(lookAhead.yaw - effSample.yaw);
        const wantSteer = clamp(curveYaw * 0.58, -MAX_STEER_ANGLE, MAX_STEER_ANGLE);
        this.steerAngle = mix(this.steerAngle, wantSteer, 1 - Math.exp(-8 * dt));
        // Region sightseeing guide entries
        if (effSample.region === 'bamboo') this._emitGuide('bike.bamboo-breeze', 'bamboo');
        else if (effSample.region === 'lake' || effSample.region === 'shore') this._emitGuide('bike.lake-shore', 'lake');
      }
    } else {
      // Manual riding: gentle touring acceleration, smooth drag, soft braking, gentle steering
      const steerTarget = clamp(input.steer, -1, 1) * MAX_STEER_ANGLE;
      this.steerAngle = mix(this.steerAngle, steerTarget, 1 - Math.exp(-9.5 * dt));

      const accelRate = 3.1;
      const brakeRate = 5.4;
      const dragRate = 1.45;
      if (input.brake > 0.05) {
        if (this.speed > 0) this.speed = Math.max(0, this.speed - brakeRate * dt);
        else if (this.speed < 0) this.speed = Math.min(0, this.speed + brakeRate * dt);
      } else if (input.throttle > 0.05) {
        this.speed = Math.min(MAX_BIKE_SPEED, this.speed + accelRate * input.throttle * dt);
      } else if (input.throttle < -0.05) {
        if (this.speed > 0.15) {
          this.speed = Math.max(0, this.speed - brakeRate * (-input.throttle) * dt);
        } else {
          // Gentle slow walking-pace backing up (-1.4 m/s max)
          this.speed = Math.max(-1.4, this.speed + 1.8 * input.throttle * dt);
        }
      } else {
        // Natural rolling resistance drag
        const decel = dragRate * dt;
        if (Math.abs(this.speed) <= decel) this.speed = 0;
        else this.speed -= Math.sign(this.speed) * decel;
      }

      // Bicycle kinematic steering: yawRate = (v / L) * tan(steerAngle)
      const yawRate = (this.speed / WHEELBASE) * Math.tan(this.steerAngle);
      const nextYaw = wrapAngle(this.yaw + yawRate * dt);
      const fwdX = Math.sin(nextYaw);
      const fwdZ = -Math.cos(nextYaw);
      const candX = this.x + fwdX * this.speed * dt;
      const candZ = this.z + fwdZ * this.speed * dt;

      // Check hazard BEFORE committing movement (indoor, stairs, water, steep slope, academy, bounds)
      const hz = checkBikeHazard(p, this.x, this.z, candX, candZ, _hazardBuf);
      // Also check live tree/obstacle collision when park.canStand is available
      const blockedByProp = p && typeof p.canStand === 'function' && !p.skyPlace && !p.canStand(candX, candZ);
      if (hz.hazard) {
        this.hazardActive = true;
        this.hazardType = hz.type;
        this.hazardPrompt = hz.reason || '前方路段不宜骑行，已减速提示下车';
        if (hz.maxSpeed <= 0.05 || hz.type === 'indoor' || hz.type === 'water' || hz.type === 'bounds' || hz.type === 'academy') {
          this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - 10.5 * dt);
          if (Math.abs(this.speed) < 0.15) this.speed = 0;
        } else {
          // Smooth automatic deceleration toward a gentle stop before stairs/pier/steep slope
          const decelTarget = Math.min(hz.maxSpeed, Math.max(0, Math.abs(this.speed) - 7.5 * dt));
          this.speed = Math.sign(this.speed) * decelTarget;
          if (Math.abs(this.speed) > 0.12 && Math.abs(this.speed) < hz.maxSpeed) {
            this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - 4.5 * dt);
          }
          if (Math.abs(this.speed) > 0.05) {
            const safeStep = this.speed * dt;
            const nx = this.x + fwdX * safeStep;
            const nz = this.z + fwdZ * safeStep;
            const hz2 = checkBikeHazard(p, this.x, this.z, nx, nz);
            if (!hz2.hazard) {
              this.x = nx;
              this.z = nz;
              this.yaw = nextYaw;
            } else {
              this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - 9.0 * dt);
            }
          }
        }
        const now = p?.elapsed || 0;
        if (now - this._lastHazardNoticeAt > 3.2) {
          this._lastHazardNoticeAt = now;
          this.onNotice?.(this.hazardPrompt);
        }
      } else if (blockedByProp) {
        this.speed *= 0.2;
        this.yaw = nextYaw;
      } else {
        this.hazardActive = false;
        this.hazardType = '';
        this.hazardPrompt = '';
        this.x = candX;
        this.z = candZ;
        this.yaw = nextYaw;
      }
    }

    // EXACT mileage & wheel rotation derived from actual ground travel (dAngle = ds / R)
    const stepDx = this.x - oldX;
    const stepDz = this.z - oldZ;
    const stepDist = Math.hypot(stepDx, stepDz);
    if (stepDist > 1e-8) {
      const fwdX = Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const signedSign = (stepDx * fwdX + stepDz * fwdZ) >= 0 ? 1 : -1;
      const signedDist = stepDist * signedSign;
      this.mileageMeters += stepDist;
      this.wheelAngle += signedDist / WHEEL_RADIUS;
      this.crankAngle = this.wheelAngle * CRANK_RATIO;

      // Subtle freewheel/tire rolling cadence sound when moving gently
      this._freewheelAccum += stepDist;
      if (this._freewheelAccum >= 1.85) {
        this._freewheelAccum = 0;
        this._playAudio('bike-freewheel', { sourceId: 'bike:wheel', gainScale: clamp(Math.abs(this.speed) / MAX_BIKE_SPEED, 0.25, 0.85) });
      }
    }

    // Gentle corner banking roll (zero in reducedMotion / soft)
    if (isSoft) {
      this.roll = 0;
    } else {
      const turnCentripetal = clamp((this.speed * Math.tan(this.steerAngle)) / 24.0, -MAX_LEAN_ROLL, MAX_LEAN_ROLL);
      // Negative local Z rotation leans top of bicycle into a right turn (+X)!
      const targetRoll = -turnCentripetal;
      this.roll = mix(this.roll, targetRoll, 1 - Math.exp(-7.5 * dt));
    }
  }

  // Deterministic stepping helper for QA T30 (15/30/60 FPS identical mileage & wheel rotation)
  stepDeterministic(dt, controls = null) {
    if (!this.active || this._disposed) return this.getBikeMetrics();
    const safeDt = clamp(Number(dt) || 0, 0, MAX_FRAME_DT);
    if (safeDt <= 0) {
      this._syncBikeTransformAndIK();
      return this.getBikeMetrics();
    }
    const input = this._readInput(controls);
    this._accum += safeDt;
    let steps = 0;
    while (this._accum + STEP_EPS >= FIXED_STEP_DT && steps < MAX_SUBSTEPS) {
      this._stepFixed(FIXED_STEP_DT, input);
      this._accum = Math.max(0, this._accum - FIXED_STEP_DT);
      steps += 1;
    }
    this._syncBikeTransformAndIK();
    return this.getBikeMetrics();
  }

  // -------------------------------------------------------------------------
  // Dual-Wheel Ground Contact Alignment + 2-Bone Analytical Leg & Arm IK
  // -------------------------------------------------------------------------
  _syncBikeTransformAndIK() {
    const p = this.park;
    const fwdX = Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    // 2-pass exact dual-wheel ground sampling at front (+HALF_WB*cos(pitch)) and rear (-HALF_WB*cos(pitch))
    let cosP = Math.cos(this.pitch || 0);
    let fX = this.x + fwdX * HALF_WHEELBASE * cosP;
    let fZ = this.z + fwdZ * HALF_WHEELBASE * cosP;
    let rX = this.x - fwdX * HALF_WHEELBASE * cosP;
    let rZ = this.z - fwdZ * HALF_WHEELBASE * cosP;
    let yFront = sampleGroundHeight(p, fX, fZ);
    let yRear = sampleGroundHeight(p, rX, rZ);
    let pitch = Math.asin(clamp((yFront - yRear) / WHEELBASE, -0.48, 0.48));

    // Refine exact horizontal projection with solved pitch so front/rear contact error -> 0.000m
    cosP = Math.cos(pitch);
    fX = this.x + fwdX * HALF_WHEELBASE * cosP;
    fZ = this.z + fwdZ * HALF_WHEELBASE * cosP;
    rX = this.x - fwdX * HALF_WHEELBASE * cosP;
    rZ = this.z - fwdZ * HALF_WHEELBASE * cosP;
    yFront = sampleGroundHeight(p, fX, fZ);
    yRear = sampleGroundHeight(p, rX, rZ);
    pitch = Math.asin(clamp((yFront - yRear) / WHEELBASE, -0.48, 0.48));

    const yMid = 0.5 * (yFront + yRear);
    this.y = yMid;
    this.pitch = pitch;

    // Compute exact residual contact errors against sampled ground at front & rear wheel contact points
    const frontContactY = yMid + HALF_WHEELBASE * Math.sin(pitch);
    const rearContactY = yMid - HALF_WHEELBASE * Math.sin(pitch);
    this.frontWheelErr = Math.abs(frontContactY - yFront);
    this.rearWheelErr = Math.abs(rearContactY - yRear);

    if (!this.bikeRoot) return;

    this.bikeRoot.position.set(this.x, yMid, this.z);
    this.bikeRoot.rotation.set(0, -this.yaw, 0);
    this.pitchGroup.rotation.set(pitch, 0, 0);
    this.leanGroup.rotation.set(0, 0, this.active ? this.roll : -0.08); // parked leans lightly onto kickstand

    // Steer assembly & rolling wheels (negative X rotation rolls top of wheel forward toward -Z!)
    this.steerGroup.rotation.set(0, -this.steerAngle, 0);
    this.frontWheel.rotation.x = -this.wheelAngle;
    this.rearWheel.rotation.x = -this.wheelAngle;

    // Crankset & counter-rotating flat pedals
    this.crankGroup.rotation.x = -this.crankAngle;
    this.rightPedal.rotation.x = this.crankAngle;
    this.leftPedal.rotation.x = this.crankAngle;

    // Solve analytical 2-bone leg & arm IK in leanGroup local space when active
    if (this.active && this.riderGroup && this._riderParts) {
      this._solveRiderIK();
    } else {
      this.footPedalErr = 0;
      this.handGripErr = 0;
    }
  }

  _solveRiderIK() {
    const rp = this._riderParts;
    if (!rp || !this.leanGroup) return;

    // Subtle natural torso counter-twist with steering & gentle cadence sway
    const steerTwist = -this.steerAngle * 0.22;
    const cadenceBob = Math.sin(this.crankAngle * 2) * 0.008;
    rp.torsoPivot.position.set(0, HIP_Y + cadenceBob, HIP_Z);
    rp.torsoPivot.rotation.set(-TORSO_LEAN, steerTwist, 0);
    rp.headPivot.rotation.set(TORSO_LEAN * 0.78, -steerTwist * 0.6 - this.steerAngle * 0.35, 0);
    // 1. Leg IK: Left & Right Feet -> Left & Right Pedal Top Anchors
    // Exact pedal positions in leanGroup local space
    const cC = Math.cos(this.crankAngle);
    const sC = Math.sin(this.crankAngle);
    // Right pedal (+CRANK_RADIUS along local +Y of crankGroup before rotX=-crankAngle)
    _vB.set(PEDAL_X, BB_Y + CRANK_RADIUS * cC + PEDAL_TOP_OFF, BB_Z - CRANK_RADIUS * sC);
    _vA.set(HIP_X, HIP_Y + cadenceBob, HIP_Z);
    _vC.set(0.06, 0.15, -1.0); // knee pole points forward & slightly outward
    solveTwoBoneIK(_vA, _vB, _vC, L_THIGH, L_SHIN, _vD, _vF);
    orientSegmentMesh(rp.rightThigh, _vA, _vD, 1);
    orientSegmentMesh(rp.rightShin, _vD, _vF, 1);
    rp.rightFoot.position.copy(_vF);
    rp.rightFoot.rotation.set(0.06, 0, 0);

    // Left pedal (-CRANK_RADIUS opposite phase)
    _vB.set(-PEDAL_X, BB_Y - CRANK_RADIUS * cC + PEDAL_TOP_OFF, BB_Z + CRANK_RADIUS * sC);
    _vA.set(-HIP_X, HIP_Y + cadenceBob, HIP_Z);
    _vC.set(-0.06, 0.15, -1.0);
    solveTwoBoneIK(_vA, _vB, _vC, L_THIGH, L_SHIN, _vD, _vF);
    orientSegmentMesh(rp.leftThigh, _vA, _vD, 1);
    orientSegmentMesh(rp.leftShin, _vD, _vF, 1);
    rp.leftFoot.position.copy(_vF);
    rp.leftFoot.rotation.set(0.06, 0, 0);

    // 2. Arm IK: Left & Right Hands -> Steered Handlebar Grip Anchors
    const shY = HIP_Y + cadenceBob + TORSO_LEN * rp.scaleY * Math.cos(TORSO_LEAN);
    const shZ = HIP_Z - TORSO_LEN * rp.scaleY * Math.sin(TORSO_LEAN);
    const cosTw = Math.cos(steerTwist);
    const sinTw = Math.sin(steerTwist);

    // Transform handlebar grip anchors into leanGroup local space using steerAngle
    const cS = Math.cos(-this.steerAngle);
    const sS = Math.sin(-this.steerAngle);

    // Right arm
    const rShX = SHOULDER_X * rp.scaleX * cosTw;
    const rShZ = shZ - SHOULDER_X * rp.scaleX * sinTw;
    _vA.set(rShX, shY, rShZ);
    const rgX = GRIP_LOCAL_X * cS + GRIP_LOCAL_Z * sS;
    const rgZ = -GRIP_LOCAL_X * sS + GRIP_LOCAL_Z * cS;
    _vB.set(rgX, HEAD_PIVOT_Y + GRIP_LOCAL_Y, HEAD_PIVOT_Z + rgZ);
    _vC.set(0.55, -0.65, 0.52); // elbow pole bends outward & downward naturally
    solveTwoBoneIK(_vA, _vB, _vC, L_UPPER_ARM, L_FOREARM, _vD, _vF);
    orientSegmentMesh(rp.rightUpperArm, _vA, _vD, 1);
    orientSegmentMesh(rp.rightForearm, _vD, _vF, 1);
    rp.rightHand.position.copy(_vF);

    // Left arm
    const lShX = -SHOULDER_X * rp.scaleX * cosTw;
    const lShZ = shZ + SHOULDER_X * rp.scaleX * sinTw;
    _vA.set(lShX, shY, lShZ);
    const lgX = -GRIP_LOCAL_X * cS + GRIP_LOCAL_Z * sS;
    const lgZ = GRIP_LOCAL_X * sS + GRIP_LOCAL_Z * cS;
    _vB.set(lgX, HEAD_PIVOT_Y + GRIP_LOCAL_Y, HEAD_PIVOT_Z + lgZ);
    _vC.set(-0.55, -0.65, 0.52);
    solveTwoBoneIK(_vA, _vB, _vC, L_UPPER_ARM, L_FOREARM, _vD, _vF);
    orientSegmentMesh(rp.leftUpperArm, _vA, _vD, 1);
    orientSegmentMesh(rp.leftForearm, _vD, _vF, 1);
    rp.leftHand.position.copy(_vF);

    // Measure exact world-space constraint residuals for QA getBikeMetrics()
    this.bikeRoot.updateMatrixWorld(true);
    rp.leftFoot.getWorldPosition(_vA);
    this.leftPedalAnchor.getWorldPosition(_vB);
    const errFL = _vA.distanceTo(_vB);
    rp.rightFoot.getWorldPosition(_vA);
    this.rightPedalAnchor.getWorldPosition(_vB);
    const errFR = _vA.distanceTo(_vB);
    this.footPedalErr = Math.max(errFL, errFR);

    rp.leftHand.getWorldPosition(_vA);
    this.leftGripAnchor.getWorldPosition(_vB);
    const errHL = _vA.distanceTo(_vB);
    rp.rightHand.getWorldPosition(_vA);
    this.rightGripAnchor.getWorldPosition(_vB);
    const errHR = _vA.distanceTo(_vB);
    this.handGripErr = Math.max(errHL, errHR);
  }

  // -------------------------------------------------------------------------
  // Calm Anti-Flip Trailing Chase Camera
  // -------------------------------------------------------------------------
  _applyChaseCamera(dt, immediate = false) {
    const p = this.park;
    if (!p || !p.camera) return;
    if (this.modeHub && !this.modeHub.owns('camera', 'bike')) return;

    const isSoft = !!(this.reducedMotion || p.soft);
    const wantYaw = wrapAngle(this.yaw + this._camOrbitYaw);
    if (immediate || !this._camInitialized || dt <= 0 || isSoft) {
      this._camYaw = wantYaw;
      this._camPitch = clamp(-0.14 + this.pitch * 0.35, -0.45, 0.25);
      this._camInitialized = true;
    } else {
      const yawDiff = wrapAngle(wantYaw - this._camYaw);
      this._camYaw = wrapAngle(this._camYaw + yawDiff * (1 - Math.exp(-5.8 * dt)));
      const targetPitch = clamp(-0.14 + this.pitch * 0.32, -0.45, 0.25);
      this._camPitch = expFollow(this._camPitch, targetPitch, 5.2, dt);
    }

    const fwdX = Math.sin(this._camYaw);
    const fwdZ = -Math.cos(this._camYaw);
    const dist = this._camDist;
    const targetY = this.y + 1.38;
    const camX = this.x - fwdX * dist;
    const camZ = this.z - fwdZ * dist;
    const minGroundY = sampleGroundHeight(p, camX, camZ) + 0.55;
    const camY = Math.max(minGroundY, targetY + 0.62 - Math.sin(this._camPitch) * dist * 0.35
      - Math.sin(this._manualPitch || 0) * dist);

    const toX = this.x - camX;
    const toY = (targetY + 0.08) - camY;
    const toZ = this.z - camZ;
    const horiz = Math.max(0.25, Math.hypot(toX, toZ));
    const finalYaw = Math.atan2(toX, -toZ);
    const finalPitch = clamp(Math.atan2(toY, horiz), -0.55, 0.35);
    const camRoll = isSoft ? 0 : clamp(-this.roll * 0.12, -0.025, 0.025);

    p.camera.position.set(camX, camY, camZ);
    p.camera.rotation.set(finalPitch, -finalYaw, camRoll, 'YXZ');
    p.camera.updateMatrixWorld();

    // Verify camera up vector NEVER flips (T30 guarantee!)
    _camUp.set(0, 1, 0).applyQuaternion(p.camera.quaternion);
    this.cameraUpY = _camUp.y;
    if (_camUp.y < 0.85) {
      p.camera.rotation.set(clamp(finalPitch, -0.4, 0.25), -finalYaw, 0, 'YXZ');
      p.camera.updateMatrixWorld();
      _camUp.set(0, 1, 0).applyQuaternion(p.camera.quaternion);
      this.cameraUpY = _camUp.y;
    }
    if (this.cameraUpY < 0.85) this.cameraFlipped = true;

    // Keep park yaw/pitch aligned so dismount yields smoothly with zero jump
    p.yaw = finalYaw;
    p.pitch = finalPitch;
    p.x = this.x;
    p.z = this.z;
    p.y = this.y + 1.66;
  }

  // -------------------------------------------------------------------------
  // Per-Frame Update (Called from park.advance(dt) after flight.camera())
  // -------------------------------------------------------------------------
  update(t, dt) {
    if (this._disposed) return;
    const p = this.park;
    if (!p) return;

    // Zero-cost indoor fast-return when idle (keeps indoor CPU P95 baseline zero-overhead!)
    if (!this.active && p.indoor) {
      if (this.root && this.root.visible) this.root.visible = false;
      return;
    }

    if (p.scene && (!this.root || !this.root.parent)) {
      this.build();
    }

    // Distance culling when idle so distant scenes pay ZERO extra draw calls (squared distance, zero sqrt!)
    if (this.root) {
      if (this.active) {
        this.root.visible = true;
      } else {
        const refX = p.camera ? p.camera.position.x : p.x;
        const refZ = p.camera ? p.camera.position.z : p.z;
        const dbx = this.x - refX, dbz = this.z - refZ;
        const stand = LEISURE_ANCHORS['bike-stand'].mountSpot;
        const dsx = stand.x - refX, dsz = stand.z - refZ;
        const minD2 = Math.min(dbx * dbx + dbz * dbz, dsx * dsx + dsz * dsz);
        this.root.visible = minD2 < 3364; // 58m radius squared
      }
    }

    if (!this.active) return;

    // Guard against ModeHub preemption / replay / coach
    if (this.modeHub && this.modeHub.liveMode !== LIVE_MODES.BIKE) {
      this._dismountInternal({ immediate: true, reason: 'mode-lost', exitModeHub: false });
      return;
    }

    // Keep regular standing traveler hidden while riding our articulated cyclist rig
    if (p.flight?.actor?.root) p.flight.actor.root.visible = false;
    if (p.flight?.shadow) p.flight.shadow.visible = false;

    this.stepDeterministic(dt);
    this._applyChaseCamera(dt, false);
    p.syncCells?.();
    if (Math.abs(this.speed) > 0.01) {
      p.markDirty?.();
    }
  }

  // -------------------------------------------------------------------------
  // Interactive World Hitbox & Field Guide Helper
  // -------------------------------------------------------------------------
  _updateHitbox() {
    this._hits.length = 0;
    if (this.active || this._disposed) return;
    this._hits.push({
      action: { type: 'bike-ride', title: '骑上单车漫游', room: null },
      point: new T.Vector3(this.x, this.y + 0.72, this.z),
      r: 0.95
    });
  }

  extraHits() {
    if (this.active || this._disposed || this.park?.indoor) return [];
    return this._hits;
  }

  handleAction(hit) {
    if (!hit || hit.type !== 'bike-ride') return false;
    return this.start({ teleportToStand: false, reason: 'world-click' });
  }

  _emitGuide(entryKey, regionKey) {
    if (this._guideRecorded.has(entryKey)) return;
    this._guideRecorded.add(entryKey);
    const season = seasonKeyFromIndex(this.park?.season || 1);
    const region = regionKey || 'valley';
    this.onGuideEvent?.('bike', entryKey, region, season);
    this.onFieldGuide?.({ kind: 'bike', entryKey, region, season });
  }

  // -------------------------------------------------------------------------
  // QA Metrics & Zero-Leak Disposal (T27, T30, T32)
  // -------------------------------------------------------------------------
  getBikeMetrics() {
    const expectedWheelAngle = this.mileageMeters / WHEEL_RADIUS;
    return {
      active: this.active,
      pos: { x: this.x, y: this.y, z: this.z },
      yaw: this.yaw,
      pitch: this.pitch,
      roll: this.roll,
      steerAngle: this.steerAngle,
      speed: this.speed,
      mileageMeters: this.mileageMeters,
      wheelAngle: this.wheelAngle,
      expectedWheelAngle,
      wheelSyncError: Math.abs(Math.abs(this.wheelAngle) - expectedWheelAngle),
      frontWheelErr: this.frontWheelErr,
      rearWheelErr: this.rearWheelErr,
      footPedalErr: this.footPedalErr,
      handGripErr: this.handGripErr,
      autoCruise: this.autoCruise,
      hazardActive: this.hazardActive,
      hazardType: this.hazardType,
      hazardPrompt: this.hazardPrompt,
      dismountSafe: this.dismountSafe,
      loopProgress: clamp((this.loopDist % BIKE_LOOP_LENGTH) / BIKE_LOOP_LENGTH, 0, 1),
      loopsCompleted: this.loopsCompleted,
      cameraUpY: this.cameraUpY,
      cameraFlipped: this.cameraFlipped
    };
  }

  dispose() {
    if (this._disposed) return;
    if (this.active) {
      this._dismountInternal({ immediate: true, reason: 'dispose', exitModeHub: false, silent: true });
    }
    this._disposed = true;
    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;
    this._hits.length = 0;
    this._disposeSceneObjects();
  }
}
