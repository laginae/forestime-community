// SPDX-License-Identifier: MPL-2.0
// P01: Articulated Orange Cat Rig, Biomechanical Gait Physics, 2-Bone Paw IK & Continuous State Animation.
// Strict CSP: zero runtime style tags, zero DOM, zero external assets, zero per-frame heap allocations.
// Deterministic fixed-step integration (STEP_DT = 1/60s) ensures identical trajectories at 15/30/60 fps.

import * as T from './three.module.min.js';
import { Batch, TAU, rgb, tone, tint } from './geometry.js';
import { clamp, mix, smooth, dwellings } from './atlas.js';

export const CAT_APPEARANCES = Object.freeze(['classic-tabby', 'ginger-cream', 'winter-scarf']);

export const CAT_STATES = Object.freeze({
  SLEEP: 'sleep',
  WAKE: 'wake',
  STRETCH: 'stretch',
  STEP_DOWN: 'stepDown',
  WALK: 'walk',
  TROT: 'trot',
  JUMP_SILL: 'jumpSill',
  WATCH_RAIN: 'watchRain',
  SIT: 'sit',
  PET_REACT: 'petReact',
  RETURN_BED: 'returnBed',
  IDLE: 'idle'
});

const APPEARANCE_PALETTES = Object.freeze({
  'classic-tabby': Object.freeze({
    coat: '#d97831',
    coatWarm: '#e08638',
    cream: '#ffe4b9',
    stripe: '#894128',
    nose: '#8b4a3d',
    innerEar: '#e08d70',
    eye: '#33211e',
    pawPad: '#6d443c',
    scarf: null,
    scarfTrim: null
  }),
  'ginger-cream': Object.freeze({
    coat: '#e59a54',
    coatWarm: '#eba863',
    cream: '#fff3da',
    stripe: '#b26232',
    nose: '#b6695a',
    innerEar: '#ebb099',
    eye: '#3c2a21',
    pawPad: '#875b4f',
    scarf: null,
    scarfTrim: null
  }),
  'winter-scarf': Object.freeze({
    coat: '#d97831',
    coatWarm: '#e08638',
    cream: '#ffe4b9',
    stripe: '#894128',
    nose: '#8b4a3d',
    innerEar: '#e08d70',
    eye: '#33211e',
    pawPad: '#6d443c',
    scarf: '#a83834',
    scarfTrim: '#e5b864'
  })
});

// Anatomical bone lengths (meters; root origin at ground/surface contact y=0, forward = -Z).
const LEG_SPEC = Object.freeze({
  front: Object.freeze({ l1: 0.132, l2: 0.133, padR: 0.022, hipX: 0.068, hipY: -0.008, hipZ: -0.095 }),
  rear: Object.freeze({ l1: 0.134, l2: 0.138, padR: 0.022, hipX: 0.072, hipY: -0.004, hipZ: 0.125 })
});

const STAND_HIP_Y = 0.258;
const TAIL_SEG_LEN = 0.084;
const STEP_DT = 1 / 60;
const MAX_ACCUM_DT = 0.12;

// Pre-allocated scratch objects (zero per-frame GC allocation)
const _vWorld = new T.Vector3();
const _vHead = new T.Vector3();
const _vTail = new T.Vector3();
const _vUp = new T.Vector3(0, 0, 1);
const _vNormal = new T.Vector3(0, 1, 0);
const _ikOut = { a1: 0, a2: 0, ankleAngle: 0, reached: true };
const _pawLocal = [
  { x: 0, y: 0, z: 0, grounded: true, lift: 0 },
  { x: 0, y: 0, z: 0, grounded: true, lift: 0 },
  { x: 0, y: 0, z: 0, grounded: true, lift: 0 },
  { x: 0, y: 0, z: 0, grounded: true, lift: 0 }
];
// Leg indices: 0=FL, 1=FR, 2=RL, 3=RR
const LEG_IS_FRONT = [true, true, false, false];
const LEG_SIDE = [-1, 1, -1, 1];
const WALK_PHASE_OFF = [0.75, 0.25, 0.0, 0.50]; // Lateral 4-beat feline walk: RL -> FL -> RR -> FR
const TROT_PHASE_OFF = [0.0, 0.5, 0.5, 0.0];    // Diagonal pairs: (FL,RR) & (FR,RL)

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= TAU;
  while (x < -Math.PI) x += TAU;
  return x;
}

function expApproach(cur, target, rate, dt) {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

function stepSpring(state, target, stiffness, damping, dt) {
  const acc = stiffness * (target - state.val) - damping * state.vel;
  state.vel += acc * dt;
  state.val += state.vel * dt;
  return state.val;
}

function makePivot(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.userData.noOcclude = true;
  if (parent) parent.add(g);
  return g;
}

function addMesh(batch, parent, mat, castShadow) {
  const m = batch.mesh(parent, mat, castShadow, true);
  if (m) {
    m.userData.noOcclude = true;
    m.userData.ownMaterial = false;
  }
  return m;
}

// Analytical 2-bone leg IK in cat sagittal plane (-Z is forward, +Y is up).
// Positive rotation.x swings a downward limb forward (-Z).
function solveCatLegIK(hipY, hipZ, targetAnkleY, targetAnkleZ, l1, l2, isFront, out) {
  const reachDown = Math.max(0.015, hipY - targetAnkleY);
  const reachFwd = -(targetAnkleZ - hipZ);
  const maxReach = l1 + l2 - 0.0025;
  const minReach = Math.abs(l1 - l2) + 0.012;
  const rawDist = Math.hypot(reachDown, reachFwd);
  const dist = clamp(rawDist, minReach, maxReach);
  const baseAngle = Math.atan2(reachFwd, reachDown);

  const cosPhi = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const phi = Math.acos(cosPhi);
  const cosInterior = clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1);
  const bend = Math.PI - Math.acos(cosInterior);

  let a1, a2;
  if (isFront) {
    // Front leg: elbow bends backward (+Z), so upper arm pitches back (a1 < baseAngle) and forearm pitches forward (a2 > 0)
    a1 = baseAngle - phi;
    a2 = bend;
  } else {
    // Rear leg: stifle bends forward (-Z), so thigh pitches forward (a1 > baseAngle) and lower leg pitches back (a2 < 0)
    a1 = baseAngle + phi;
    a2 = -bend;
  }

  out.a1 = a1;
  out.a2 = a2;
  out.ankleAngle = -(a1 + a2);
  out.reached = rawDist <= maxReach + 0.003;
  return out;
}

// Compute cabin wall clearance in meters for head, torso, and tail tip when inside hut.
function computeCabinWallClearance(wx, wz, headX, headZ, tailX, tailZ) {
  const hut = dwellings.hut;
  if (!hut) return 99;
  const lx = wx - hut.x;
  const lz = wz - hut.z;
  // Outside cabin interior envelope
  if (Math.abs(lx) > hut.w + 0.25 || lz < -hut.d - 0.25 || lz > hut.d + 0.25) return 99;

  // Inner plaster / glass boundaries matching cabin.js (w=4.8, inner wainscot/glass at 4.74; d=4.0, inner at 3.94)
  const wallX = hut.w - 0.06; // 4.74 (window glass plane)
  const wallZNorth = -hut.d + 0.06; // -3.94
  const wallZSouth = hut.d - 0.06;  // +3.94
  const doorHalfW = 0.685;

  let minClear = 99;
  const ptsX = [lx, headX - hut.x, tailX - hut.x];
  const ptsZ = [lz, headZ - hut.z, tailZ - hut.z];

  for (let i = 0; i < 3; i++) {
    const px = ptsX[i];
    const pz = ptsZ[i];
    const cx = wallX - Math.abs(px);
    const czNorth = pz - wallZNorth;
    // South wall has real doorway opening |x| <= 0.685
    const czSouth = Math.abs(px) <= doorHalfW ? 99 : (wallZSouth - pz);
    const d = Math.min(cx, czNorth, czSouth);
    if (d < minClear) minClear = d;
  }
  return minClear;
}

// ---------------------------------------------------------------------------
// 3D Procedural Articulated Orange Cat Rig (strictly disposed with 0 leaks)
// ---------------------------------------------------------------------------
export class OrangeCatRig {
  constructor(opts = {}) {
    this.appearance = APPEARANCE_PALETTES[opts.appearance] ? opts.appearance : 'classic-tabby';
    this.lowQuality = !!opts.lowQuality;
    this.disposed = false;

    this.root = new T.Group();
    this.root.name = 'CompanionOrangeCat';
    this.root.userData.noOcclude = true;

    this.material = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      emissive: new T.Color('#1c110a')
    });

    this.shadowMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      side: T.DoubleSide,
      uniforms: {
        uOpacity: { value: 0.34 }
      },
      vertexShader: 'varying vec2 vOff;void main(){vOff=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vOff;uniform float uOpacity;void main(){float a=uOpacity*(1.-smoothstep(.10,1.,length(vOff)));gl_FragColor=vec4(.06,.04,.03,a);}'
    });
    this.shadowGeo = new T.CircleGeometry(1, this.lowQuality ? 10 : 16);
    this.shadow = new T.Mesh(this.shadowGeo, this.shadowMat);
    this.shadow.name = 'CompanionContactShadow';
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(0.24, 0.34, 1);
    this.shadow.userData.noOcclude = true;
    this.shadow.userData.ownMaterial = false; // Disposed explicitly by OrangeCatRig.dispose()

    this._geometries = [];
    this.joints = null;
    this._buildGeometry();
  }

  _trackGeo(mesh) {
    if (mesh && mesh.geometry) this._geometries.push(mesh.geometry);
    return mesh;
  }

  _clearMeshHierarchy() {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    for (let i = 0; i < this._geometries.length; i++) {
      this._geometries[i].dispose();
    }
    this._geometries.length = 0;
    this.joints = null;
  }

  _buildGeometry() {
    this._clearMeshHierarchy();
    const pal = APPEARANCE_PALETTES[this.appearance] || APPEARANCE_PALETTES['classic-tabby'];
    const lowQ = this.lowQuality;
    const fine = !lowQ;
    const seg = lowQ ? 5 : 8;
    // QA-131-02: OrangeCatRig renders a dedicated ground contact shadow (this.shadow, matching hearth.js),
    // so sub-meshes disable shadow-map casting to eliminate 16 redundant shadow-pass draw calls per frame!
    const cast = false;

    const bodyPivot = makePivot(this.root, 0, STAND_HIP_Y, 0);
    bodyPivot.name = 'catBodyPivot';

    // 1. Pelvis / Hindquarters
    const pelvisGroup = makePivot(bodyPivot, 0, 0, 0.075);
    pelvisGroup.name = 'catPelvis';
    const pelvisBatch = new Batch(311);
    pelvisBatch.ell(0, 0.008, 0.032, 0.118, 0.106, 0.152, pal.coat, [0.06, 0, 0], 0, fine);
    pelvisBatch.ell(0, -0.042, 0.012, 0.088, 0.066, 0.116, pal.cream, null, 0, false);
    // Subtle dorsal tabby stripes baked into vertex colors (matching hearth.js warmth)
    for (let j = 0; j < pelvisBatch.p.length; j += 3) {
      const x = pelvisBatch.p[j], y = pelvisBatch.p[j + 1], z = pelvisBatch.p[j + 2];
      const wave = 0.5 + 0.5 * Math.sin(z * 38 + Math.abs(x) * 8);
      const dorsal = clamp((y + 0.01) * 9, 0, 1);
      const k = 1 - 0.34 * Math.pow(wave, 4) * dorsal;
      pelvisBatch.c[j] *= k;
      pelvisBatch.c[j + 1] *= k;
      pelvisBatch.c[j + 2] *= k;
    }
    this._trackGeo(addMesh(pelvisBatch, pelvisGroup, this.material, cast));

    // 2. Chest / Shoulders (child of bodyPivot, articulated forward torso with phase lag)
    const chestGroup = makePivot(bodyPivot, 0, 0.004, -0.068);
    chestGroup.name = 'catChest';
    const chestBatch = new Batch(317);
    chestBatch.ell(0, 0.008, -0.022, 0.114, 0.110, 0.156, pal.coatWarm, [-0.04, 0, 0], 0, fine);
    // Fluffy cream chest bib
    chestBatch.ell(0, -0.016, -0.105, 0.082, 0.084, 0.078, pal.cream, [0.16, 0, 0], 0, fine);
    // Mid-spine bridge so bending never creates a gap between chest and pelvis
    chestBatch.ell(0, 0.006, 0.074, 0.104, 0.098, 0.104, pal.coat, null, 0, false);
    for (let j = 0; j < chestBatch.p.length; j += 3) {
      const x = chestBatch.p[j], y = chestBatch.p[j + 1], z = chestBatch.p[j + 2];
      const wave = 0.5 + 0.5 * Math.sin(z * 36 + Math.abs(x) * 6);
      const dorsal = clamp((y + 0.02) * 8, 0, 1);
      const k = 1 - 0.30 * Math.pow(wave, 4) * dorsal;
      chestBatch.c[j] *= k;
      chestBatch.c[j + 1] *= k;
      chestBatch.c[j + 2] *= k;
    }
    this._trackGeo(addMesh(chestBatch, chestGroup, this.material, cast));

    // 3. Neck + optional Winter Scarf + Head (blinking eyes, twitching ears, whiskers)
    const neckGroup = makePivot(chestGroup, 0, 0.056, -0.128);
    neckGroup.name = 'catNeck';
    const neckBatch = new Batch(331);
    neckBatch.branch([0, -0.022, 0.022], [0, 0.056, -0.036], 0.072, 0.062, pal.coat, seg);
    neckBatch.ell(0, 0.012, -0.032, 0.056, 0.052, 0.046, pal.cream, null, 0, false);
    if (pal.scarf) {
      // Cozy knitted winter scarf collar
      neckBatch.tube(0, 0.018, -0.008, 0.088, 0.046, 0.082, pal.scarf, lowQ ? 7 : 11, [0.24, 0, 0]);
      neckBatch.tube(0, 0.038, -0.014, 0.084, 0.010, 0.084, pal.scarfTrim, lowQ ? 7 : 11, [0.24, 0, 0]);
      neckBatch.tube(0, -0.002, -0.004, 0.089, 0.010, 0.087, pal.scarfTrim, lowQ ? 7 : 11, [0.24, 0, 0]);
    }
    this._trackGeo(addMesh(neckBatch, neckGroup, this.material, cast));

    let scarfTailPivot = null;
    if (pal.scarf) {
      scarfTailPivot = makePivot(neckGroup, 0.064, 0.012, 0.008);
      const sb = new Batch(337);
      sb.box(0.012, -0.052, 0.022, 0.036, 0.105, 0.016, pal.scarf, [0.28, 0.18, -0.12]);
      sb.box(0.016, -0.098, 0.034, 0.036, 0.016, 0.017, pal.scarfTrim, [0.28, 0.18, -0.12]);
      this._trackGeo(addMesh(sb, scarfTailPivot, this.material, false));
    }

    const headGroup = makePivot(neckGroup, 0, 0.068, -0.042);
    headGroup.name = 'catHead';
    const faceBatch = new Batch(347);
    // Rounded feline cranium + cream cheeks & chin
    faceBatch.ell(0, 0.012, -0.012, 0.106, 0.089, 0.092, pal.coat, [0.06, 0, 0], 0, fine);
    faceBatch.ell(0, -0.024, -0.042, 0.091, 0.056, 0.072, pal.cream, null, 0, fine);
    // Cute tabby forehead M-markings
    faceBatch.ell(0, 0.066, -0.068, 0.009, 0.026, 0.009, pal.stripe, [0.72, 0, 0]);
    for (const s of [-1, 1]) {
      faceBatch.ell(s * 0.026, 0.062, -0.066, 0.008, 0.022, 0.008, pal.stripe, [0.72, 0, -0.26 * s]);
      // Soft cheek whisker pads
      faceBatch.ell(s * 0.026, -0.024, -0.098, 0.032, 0.022, 0.020, pal.cream, null, 0, fine);
      // Eyeliner brow curve
      faceBatch.branch([s * 0.034, 0.004, -0.095], [s * 0.060, 0.008, -0.082], 0.0045, 0.0038, pal.eye, 4);
      if (!lowQ) {
        // 嘴角、胡须根和两侧虎斑保留在头部批次内。
        faceBatch.branch([0, -.027, -.116], [s * .012, -.032, -.116], .0019, .0015, pal.eye, 4);
        faceBatch.branch([s * .012, -.032, -.116], [s * .021, -.028, -.118], .0016, .0009, pal.eye, 4);
        faceBatch.ell(s * .038, -.022, -.116, .002, .0018, .002, pal.stripe);
        faceBatch.ell(s * .030, -.028, -.118, .002, .0018, .002, pal.stripe);
        faceBatch.ell(s * .089, .012, -.057, .008, .007, .016, pal.stripe, [.24, -.65 * s, 0]);
        for (let w = 0; w < 3; w++) {
          faceBatch.branch(
            [s * 0.042, -0.022 - w * 0.007, -0.094],
            [s * 0.122, -0.015 - w * 0.018, -0.086],
            0.0022, 0.0012, pal.cream, 3
          );
        }
      }
    }
    // Nose
    faceBatch.ell(0, -0.012, -0.111, 0.014, 0.009, 0.010, pal.nose, null, 0, fine);
    if (fine) faceBatch.branch([0, -.017, -.116], [0, -.027, -.116], .0018, .0019, pal.eye, 4);
    this._trackGeo(addMesh(faceBatch, headGroup, this.material, cast));

    // Ears (independent twitch pivots)
    const ears = [];
    for (let ei = 0; ei < 2; ei++) {
      const s = ei === 0 ? -1 : 1;
      const earPivot = makePivot(headGroup, s * 0.056, 0.068, -0.008);
      const eb = new Batch(353 + ei * 7);
      const l = [s * -0.036, -0.018, -0.040];
      const r = [s * 0.038, -0.024, -0.028];
      const tip = [s * 0.026, 0.068, 0.014];
      const rear = [s * 0.002, -0.008, 0.046];
      eb.tri(l, r, tip, pal.coat);
      eb.tri(l, rear, tip, pal.coat);
      eb.tri(r, tip, rear, pal.stripe);
      eb.tri([s * -0.021, 0.002, -0.044], [s * 0.025, -0.002, -0.042], [s * 0.022, 0.052, -0.004], pal.innerEar);
      this._trackGeo(addMesh(eb, earPivot, this.material, false));
      ears.push(earPivot);
    }

    // Blinking Eyes (merged into 1 shared-pivot draw call; scales symmetrically around y=0.006!)
    const eyesGroup = makePivot(headGroup, 0, 0.006, -0.088);
    const eyesBatch = new Batch(367);
    for (let ei = 0; ei < 2; ei++) {
      const s = ei === 0 ? -1 : 1;
      const rot = [0, -s * 0.34, 0];
      eyesBatch.ell(s * 0.046, 0, -.002, 0.020, 0.023, 0.010, pal.eye, rot, 0, fine);
      if (fine) {
        eyesBatch.ell(s * .048, -.0015, -.008, .0165, .018, .005, '#8c954f', rot, 0, true);
        eyesBatch.ell(s * .048, .0005, -.012, .010, .0165, .004, '#231b19', rot, 0, true);
        eyesBatch.ell(s * .054, -.009, -.015, .002, .002, .002, '#d8ebb6', rot);
      }
      eyesBatch.ell(s * 0.046 - .004, 0.007, fine ? -.016 : -.011, 0.005, 0.006, 0.004, '#fff8e8', rot);
    }
    this._trackGeo(addMesh(eyesBatch, eyesGroup, this.material, false));
    const eyes = [eyesGroup];

    // 4. Four Articulated 2-Segment Legs (upper -> lower+paw merged mesh + pawPivot anchor for exact world contact!)
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const isFront = LEG_IS_FRONT[i];
      const side = LEG_SIDE[i];
      const spec = isFront ? LEG_SPEC.front : LEG_SPEC.rear;
      const parentBone = isFront ? chestGroup : pelvisGroup;
      // Local hip offset relative to parentBone (chest is at z=-0.068, pelvis is at z=+0.075)
      const localHipZ = isFront ? (spec.hipZ + 0.068) : (spec.hipZ - 0.075);
      const hipPivot = makePivot(parentBone, side * spec.hipX, spec.hipY, localHipZ);
      hipPivot.name = isFront ? (side < 0 ? 'catLegFL' : 'catLegFR') : (side < 0 ? 'catLegRL' : 'catLegRR');

      // Upper limb (shoulder/thigh)
      const ub = new Batch(379 + i * 13);
      ub.branch([0, 0.012, 0], [0, -spec.l1, 0], isFront ? 0.044 : 0.052, 0.030, pal.coat, seg);
      if (!isFront) {
        ub.ell(side * 0.008, -0.032, 0.012, 0.044, 0.058, 0.054, pal.coatWarm, null, 0, false);
      }
      this._trackGeo(addMesh(ub, hipPivot, this.material, cast));

      // Lower limb (forearm/shin) + integrated cream paw pad (saves 4 draw calls with identical visual silhouette)
      const kneePivot = makePivot(hipPivot, 0, -spec.l1, 0);
      const lb = new Batch(401 + i * 11);
      lb.branch([0, 0.006, 0], [0, -spec.l2 * 0.56, 0], 0.029, 0.024, pal.coatWarm, seg);
      lb.branch([0, -spec.l2 * 0.54, 0], [0, -spec.l2, 0], 0.024, 0.021, pal.cream, seg);
      lb.ell(0, -spec.l2 - spec.padR * 0.36, -0.016, 0.027, spec.padR * 0.64, 0.035, pal.cream, null, 0, false);
      lb.box(0, -spec.l2 - spec.padR + 0.003, -0.014, 0.036, 0.006, 0.044, pal.pawPad);
      this._trackGeo(addMesh(lb, kneePivot, this.material, cast));

      // Exact paw sole contact transform (flat sole bottom at local y = -spec.padR)
      const pawPivot = makePivot(kneePivot, 0, -spec.l2, 0);

      legs.push({
        index: i,
        isFront,
        side,
        spec,
        hipPivot,
        kneePivot,
        pawPivot
      });
    }

    // 5. Four-Segment Articulated Tail (cascaded chain at rear of pelvis)
    const tail = [];
    let tailParent = pelvisGroup;
    for (let ti = 0; ti < 4; ti++) {
      const segPivot = makePivot(
        tailParent,
        0,
        ti === 0 ? 0.034 : 0,
        ti === 0 ? 0.132 : TAIL_SEG_LEN
      );
      segPivot.name = 'catTail' + ti;
      const tb = new Batch(449 + ti * 17);
      const r0 = 0.032 - ti * 0.004;
      const r1 = 0.028 - ti * 0.004;
      const col = ti === 3 ? pal.cream : (ti % 2 === 1 ? pal.stripe : pal.coat);
      tb.branch([0, 0, -0.004], [0, 0, TAIL_SEG_LEN], r0, r1, col, seg);
      if (ti === 3) {
        tb.ell(0, 0, TAIL_SEG_LEN + 0.010, 0.022, 0.021, 0.026, pal.cream, null, 0, false);
      }
      this._trackGeo(addMesh(tb, segPivot, this.material, cast));
      tail.push(segPivot);
      tailParent = segPivot;
    }

    this.joints = {
      bodyPivot,
      pelvisGroup,
      chestGroup,
      neckGroup,
      headGroup,
      scarfTailPivot,
      ears,
      eyes,
      legs,
      tail
    };
  }

  setAppearance(appearance) {
    const next = APPEARANCE_PALETTES[appearance] ? appearance : 'classic-tabby';
    if (next === this.appearance && this.joints) return false;
    this.appearance = next;
    this._buildGeometry();
    return true;
  }

  setLowQuality(lowQ) {
    const next = !!lowQ;
    if (next === this.lowQuality && this.joints) return false;
    this.lowQuality = next;
    this._buildGeometry();
    if (this.shadowGeo) {
      this.shadowGeo.dispose();
      this.shadowGeo = new T.CircleGeometry(1, this.lowQuality ? 10 : 16);
      this.shadow.geometry = this.shadowGeo;
    }
    return true;
  }

  updateLighting(indoor, lightTier = 2) {
    if (!this.material) return;
    if (indoor) {
      // Warm cozy hearth bounce inside cabin (matching craft.js interior warmth)
      if (lightTier === 4) this.material.emissive.set('#462814');
      else if (lightTier === 3) this.material.emissive.set('#3c2212');
      else this.material.emissive.set('#2b1a0e');
    } else {
      if (lightTier === 4) this.material.emissive.set('#1a1410');
      else if (lightTier === 3) this.material.emissive.set('#18100a');
      else this.material.emissive.set('#0c0805');
    }
  }

  setVisible(vis) {
    const on = !!vis;
    this.root.visible = on;
    this.shadow.visible = on;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._clearMeshHierarchy();
    this.root.removeFromParent();
    this.shadow.removeFromParent();
    this.shadowGeo?.dispose();
    this.shadowGeo = null;
    this.shadowMat?.dispose();
    this.shadowMat = null;
    this.material?.dispose();
    this.material = null;
  }
}

// ---------------------------------------------------------------------------
// Deterministic Biomechanical Motion Controller (Fixed 60 Hz Sub-Step)
// ---------------------------------------------------------------------------
export class CatMotionController {
  constructor(rig, opts = {}) {
    this.rig = rig;
    this.surfaceSampler = typeof opts.sampleSurfaceY === 'function' ? opts.sampleSurfaceY : (() => 0);
    this.onStep = typeof opts.onStep === 'function' ? opts.onStep : null;

    // World kinematics
    this.x = opts.x || 0;
    this.y = opts.y || 0;
    this.z = opts.z || 0;
    this.yaw = opts.yaw || 0;
    this.yawRate = 0;
    this.speed = 0;
    this.surfaceY = this.y;

    // Continuous state machine
    this.state = opts.initialState || CAT_STATES.SLEEP;
    this.prevState = this.state;
    this.stateTime = 0;
    this.transitionBlend = 1;
    this.elapsed = 0;
    this._accum = 0;

    // Jump / step-down parabolic arc state
    this.jumpArc = {
      active: false,
      kind: 'jumpSill',
      fromX: 0, fromY: 0, fromZ: 0,
      toX: 0, toY: 0, toZ: 0,
      fromYaw: 0, toYaw: 0,
      apexLift: 0.30,
      duration: 0.84,
      t: 0,
      nextState: CAT_STATES.WATCH_RAIN,
      onComplete: null
    };

    // Gait & paw-contact state
    this.gaitPhase = 0;
    this.stepCount = 0;
    this._prevLegU = [0, 0, 0, 0];
    this._pawWorldAnchorX = [0, 0, 0, 0];
    this._pawWorldAnchorZ = [0, 0, 0, 0];
    this._pawWasGrounded = [false, false, false, false];
    this._maxFootSlide = 0;
    this._minPawY = this.y;
    this._footContactError = 0;
    this._pawGroundedCount = 4;
    this._wallClearance = 99;
    this._airborne = false;

    // Smooth blended pose channels (guarantees zero snap cuts on any transition)
    this._pose = {
      hipY: 0.088,
      bodyPitch: 0,
      bodyRoll: 0,
      pelvisYaw: 0.38,
      chestYaw: -0.34,
      spineArch: 0,
      neckPitch: -0.25,
      headPitch: -0.18,
      headYaw: -0.15,
      headRoll: -0.12,
      eyeOpen: 0.06,
      sleepWeight: 1,
      sitWeight: 0,
      stretchWeight: 0,
      petWeight: 0,
      locoWeight: 0
    };

    // Damped secondary lag springs (shoulders, pelvis, 4 tail segments, scarf)
    this._chestLag = { val: 0, vel: 0 };
    this._pelvisLag = { val: 0, vel: 0 };
    this._tailYaw = [
      { val: 0.55, vel: 0 },
      { val: 0.55, vel: 0 },
      { val: 0.55, vel: 0 },
      { val: 0.50, vel: 0 }
    ];
    this._tailPitch = [
      { val: -0.25, vel: 0 },
      { val: -0.10, vel: 0 },
      { val: 0.05, vel: 0 },
      { val: 0.10, vel: 0 }
    ];
    this._scarfLag = { val: 0, vel: 0 };

    // Head-look target & gentle micro-twitch timers
    this._lookTarget = { active: false, x: 0, y: 0, z: 0 };
    this._headLookYaw = 0;
    this._headLookPitch = 0;
    this._soft = false;
    this._indoor = true;
    this._active = true;
    this._petPulse = 0;
    this._wallSideHint = 0; // -1 = wall on left (-X local), +1 = wall on right (+X local)

    // Reusable telemetry snapshot
    this._metrics = {
      state: this.state,
      prevState: this.prevState,
      transitionBlend: 1,
      pos: { x: this.x, y: this.y, z: this.z },
      yaw: this.yaw,
      yawRate: 0,
      speed: 0,
      minPawY: this.y,
      surfaceY: this.y,
      footContactError: 0,
      pawGroundedCount: 4,
      maxFootSlide: 0,
      airborne: false,
      wallClearance: 99,
      headWorldPos: { x: this.x, y: this.y + 0.25, z: this.z },
      tailTipWorldPos: { x: this.x, y: this.y + 0.2, z: this.z },
      stepCount: 0,
      gaitPhase: 0,
      activeEntities: 1,
      appearance: this.rig.appearance,
      lowQuality: this.rig.lowQuality,
      visible: true
    };

    this._applyRigPose(true);
  }

  setActive(active) {
    this._active = !!active;
    this.rig.setVisible(this._active);
    if (!this._active) {
      this.speed = 0;
      this.yawRate = 0;
      this.jumpArc.active = false;
    }
  }

  setPoseImmediate(x, y, z, yaw, state = null) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.surfaceY = y;
    this.yaw = wrapAngle(yaw);
    this.yawRate = 0;
    this.speed = 0;
    this.jumpArc.active = false;
    this._accum = 0;
    if (state) {
      this.prevState = this.state;
      this.state = state;
      this.stateTime = 0;
      this.transitionBlend = 1;
      this._snapPoseWeightsForState(state);
    }
    this._pawWasGrounded[0] = this._pawWasGrounded[1] = this._pawWasGrounded[2] = this._pawWasGrounded[3] = false;
    this._applyRigPose(true);
  }

  _snapPoseWeightsForState(st) {
    const p = this._pose;
    p.sleepWeight = st === CAT_STATES.SLEEP ? 1 : 0;
    p.sitWeight = (st === CAT_STATES.SIT || st === CAT_STATES.WATCH_RAIN) ? 1 : 0;
    p.stretchWeight = st === CAT_STATES.STRETCH ? 1 : 0;
    p.petWeight = st === CAT_STATES.PET_REACT ? 1 : 0;
    p.locoWeight = (st === CAT_STATES.WALK || st === CAT_STATES.TROT) ? 1 : 0;
    p.hipY = st === CAT_STATES.SLEEP ? 0.088 : (p.sitWeight > 0.5 ? 0.148 : STAND_HIP_Y);
    p.eyeOpen = st === CAT_STATES.SLEEP ? 0.06 : 1.0;
  }

  setState(nextState, opts = {}) {
    if (!nextState || nextState === this.state) return false;
    // Never abort mid-air jump; queue nextState cleanly on landing
    if (this.jumpArc.active && !opts.force) {
      this.jumpArc.nextState = nextState;
      return true;
    }
    this.prevState = this.state;
    this.state = nextState;
    this.stateTime = 0;
    this.transitionBlend = 0;
    if (nextState === CAT_STATES.PET_REACT) {
      this._petPulse += 1;
    }
    return true;
  }

  startJump(opts) {
    if (!opts) return false;
    const j = this.jumpArc;
    j.active = true;
    j.kind = opts.kind || CAT_STATES.JUMP_SILL;
    j.fromX = this.x;
    j.fromY = this.y;
    j.fromZ = this.z;
    j.toX = opts.toX;
    j.toY = opts.toY;
    j.toZ = opts.toZ;
    j.fromYaw = this.yaw;
    j.toYaw = opts.toYaw !== undefined ? wrapAngle(opts.toYaw) : Math.atan2(opts.toX - this.x, -(opts.toZ - this.z));
    const dy = Math.abs(j.toY - j.fromY);
    const dist = Math.hypot(j.toX - j.fromX, j.toZ - j.fromZ);
    j.apexLift = opts.apexLift !== undefined ? opts.apexLift : clamp(0.24 + dy * 0.28 + dist * 0.08, 0.22, 0.52);
    j.duration = opts.duration !== undefined ? opts.duration : clamp(0.68 + dist * 0.14 + dy * 0.18, 0.62, 1.05);
    j.t = 0;
    j.nextState = opts.nextState || (j.kind === CAT_STATES.JUMP_SILL ? CAT_STATES.WATCH_RAIN : CAT_STATES.IDLE);
    j.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    this.prevState = this.state;
    this.state = j.kind;
    this.stateTime = 0;
    this.transitionBlend = 0;
    this.speed = 0;
    this._pawWasGrounded[0] = this._pawWasGrounded[1] = this._pawWasGrounded[2] = this._pawWasGrounded[3] = false;
    return true;
  }

  setLookTarget(x, y, z) {
    this._lookTarget.active = true;
    this._lookTarget.x = x;
    this._lookTarget.y = y;
    this._lookTarget.z = z;
  }

  clearLookTarget() {
    this._lookTarget.active = false;
  }

  // Advance physics deterministically using fixed 60 Hz sub-steps.
  // desiredMove = { moveSpeed, targetYaw, surfaceY, indoor, lightTier, soft, wallSideHint }
  step(dt, desiredMove = null) {
    if (!this._active || this.rig.disposed) return;
    const rawDt = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_ACCUM_DT);
    this._soft = !!(desiredMove && desiredMove.soft);
    this._indoor = desiredMove && desiredMove.indoor !== undefined ? !!desiredMove.indoor : this._indoor;
    if (desiredMove && Number.isFinite(desiredMove.wallSideHint)) {
      this._wallSideHint = desiredMove.wallSideHint;
    }
    this.rig.updateLighting(this._indoor, desiredMove?.lightTier ?? 2);

    if (rawDt <= 0) {
      this._applyRigPose(false);
      return;
    }

    this._accum += rawDt;
    let steps = 0;
    // Process exact 1/60s sub-steps so 15/30/60 fps produce identical physics & trajectories!
    while (this._accum >= STEP_DT - 1e-7 && steps < 8) {
      this._stepFixed(STEP_DT, desiredMove);
      this._accum = Math.max(0, this._accum - STEP_DT);
      steps++;
    }
    if (steps === 0 && this._accum > 0) {
      // Sub-60Hz or tiny fractional frame (e.g. >60fps monitor): still update visual pose smoothly
      this._stepFixed(this._accum, desiredMove);
      this._accum = 0;
    }

    this._applyRigPose(false);
  }

  _stepFixed(dt, desired) {
    this.elapsed += dt;
    this.stateTime += dt;
    this.transitionBlend = clamp(this.transitionBlend + dt * 3.4, 0, 1);

    // 1. Parabolic Jump / Step-Down Arc
    if (this.jumpArc.active) {
      this._stepJumpArc(dt);
    } else {
      // 2. Curved-Arc Yaw Turning & Locomotion Kinematics
      const wantSpeed = desired && Number.isFinite(desired.moveSpeed) ? Math.max(0, desired.moveSpeed) : 0;
      const hasTargetYaw = desired && Number.isFinite(desired.targetYaw);
      const isLocomoting = this.state === CAT_STATES.WALK || this.state === CAT_STATES.TROT || this.state === CAT_STATES.RETURN_BED;

      const accel = wantSpeed > this.speed ? 4.8 : 6.4;
      const nextSpeed = expApproach(this.speed, isLocomoting ? wantSpeed : 0, accel, dt);
      this.speed = nextSpeed < 0.012 && wantSpeed < 0.012 ? 0 : nextSpeed;

      if (hasTargetYaw) {
        const diff = wrapAngle(desired.targetYaw - this.yaw);
        const maxRate = this.speed > 1.35 ? 3.55 : this.speed > 0.15 ? 2.75 : 2.15;
        const desiredRate = clamp(diff * 5.2, -maxRate, maxRate);
        this.yawRate = expApproach(this.yawRate, desiredRate, 11.5, dt);
        if (Math.abs(diff) < 0.004 && Math.abs(this.yawRate) < 0.01) {
          this.yaw = wrapAngle(desired.targetYaw);
          this.yawRate = 0;
        } else {
          this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
        }
      } else {
        this.yawRate = expApproach(this.yawRate, 0, 10.0, dt);
      }

      // Forward curve integration when caller lets motion controller step position directly
      if (desired && desired.integratePosition && this.speed > 0.001) {
        const stepLen = this.speed * dt;
        const nx = this.x + Math.sin(this.yaw) * stepLen;
        const nz = this.z - Math.cos(this.yaw) * stepLen;
        if (!desired.canMove || desired.canMove(nx, nz)) {
          this.x = nx;
          this.z = nz;
        } else {
          this.speed *= 0.4;
        }
      } else if (desired && Number.isFinite(desired.x) && Number.isFinite(desired.z)) {
        this.x = desired.x;
        this.z = desired.z;
      }

      // Surface grounding height
      const sampledY = desired && Number.isFinite(desired.surfaceY)
        ? desired.surfaceY
        : this.surfaceSampler(this.x, this.z);
      this.surfaceY = Number.isFinite(sampledY) ? sampledY : this.surfaceY;
      this.y = this.surfaceY;
      this._airborne = false;

      // Advance gait cycle phase cleanly locked to ground speed (zero foot slide!)
      const trotMix = smooth(1.25, 1.85, this.speed);
      const halfStride = mix(0.112, 0.136, trotMix);
      const duty = mix(0.66, 0.54, trotMix);
      const strideLen = (2 * halfStride) / duty;

      if (this.speed > 0.025) {
        const dPhase = (this.speed / strideLen) * TAU * dt;
        this.gaitPhase = (this.gaitPhase + dPhase) % TAU;
      } else if (Math.abs(this.yawRate) > 0.25 && this.state !== CAT_STATES.SLEEP && this.state !== CAT_STATES.SIT && this.state !== CAT_STATES.WATCH_RAIN) {
        // Gentle pivot foot-steps during stationary turn (never freezes like a spinning statue)
        this.gaitPhase = (this.gaitPhase + Math.abs(this.yawRate) * 2.4 * dt) % TAU;
      }
    }

    // 3. Smooth Continuous Pose Targets & Secondary Springs
    this._stepPoseAndSprings(dt);
  }

  _stepJumpArc(dt) {
    const j = this.jumpArc;
    j.t = Math.min(j.duration, j.t + dt);
    const u = clamp(j.t / Math.max(0.05, j.duration), 0, 1);

    // 3-phase timing: [0..0.22] crouch anticipation, [0.22..0.84] parabolic flight, [0.84..1.0] soft landing absorb
    const takeoffEnd = 0.22;
    const landStart = 0.84;

    if (u < takeoffEnd) {
      const k = u / takeoffEnd;
      this.x = j.fromX;
      this.z = j.fromZ;
      this.surfaceY = j.fromY;
      this.y = j.fromY;
      this.yaw = wrapAngle(j.fromYaw + wrapAngle(j.toYaw - j.fromYaw) * (k * 0.25));
      this._airborne = false;
    } else if (u < landStart) {
      const f = (u - takeoffEnd) / (landStart - takeoffEnd);
      const fSmooth = f * f * (3 - 2 * f);
      this.x = mix(j.fromX, j.toX, f);
      this.z = mix(j.fromZ, j.toZ, f);
      const baseLineY = mix(j.fromY, j.toY, f);
      const peakY = Math.max(j.fromY, j.toY) + j.apexLift;
      const parabola = 4 * f * (1 - f) * Math.max(0.08, peakY - 0.5 * (j.fromY + j.toY));
      this.y = baseLineY + parabola;
      this.surfaceY = f < 0.5 ? j.fromY : j.toY;
      this.yaw = wrapAngle(j.fromYaw + wrapAngle(j.toYaw - j.fromYaw) * (0.25 + 0.75 * fSmooth));
      this._airborne = true;
    } else {
      this.x = j.toX;
      this.z = j.toZ;
      this.surfaceY = j.toY;
      this.y = j.toY;
      this.yaw = j.toYaw;
      if (this._airborne) {
        this._airborne = false;
        this.stepCount += 1;
        this.onStep?.(this._indoor ? 'indoor-land' : 'outdoor-land', this.x, this.y, this.z);
      }
    }

    if (u >= 1) {
      const nextSt = j.nextState;
      const cb = j.onComplete;
      j.active = false;
      j.onComplete = null;
      this.prevState = this.state;
      this.state = nextSt;
      this.stateTime = 0;
      this.transitionBlend = 0.25;
      if (cb) cb();
    }
  }

  _stepPoseAndSprings(dt) {
    const p = this._pose;
    const st = this.state;
    const t = this._soft ? 0 : this.elapsed;

    // Continuous target pose weights (no snap cuts!)
    const tgtSleep = st === CAT_STATES.SLEEP ? 1 : 0;
    const tgtSit = (st === CAT_STATES.SIT || st === CAT_STATES.WATCH_RAIN) ? 1 : 0;
    const tgtStretch = st === CAT_STATES.STRETCH ? 1 : 0;
    const tgtPet = st === CAT_STATES.PET_REACT ? 1 : 0;
    const tgtLoco = (st === CAT_STATES.WALK || st === CAT_STATES.TROT || st === CAT_STATES.RETURN_BED) && this.speed > 0.025 ? 1 : 0;

    const blendRate = this._soft ? 18 : 6.2;
    p.sleepWeight = expApproach(p.sleepWeight, tgtSleep, blendRate, dt);
    p.sitWeight = expApproach(p.sitWeight, tgtSit, blendRate, dt);
    p.stretchWeight = expApproach(p.stretchWeight, tgtStretch, blendRate, dt);
    p.petWeight = expApproach(p.petWeight, tgtPet, blendRate, dt);
    p.locoWeight = expApproach(p.locoWeight, tgtLoco, blendRate * 1.2, dt);

    // Jump phase modifiers
    let jumpHipOffset = 0;
    let jumpPitch = 0;
    if (this.jumpArc.active) {
      const u = clamp(this.jumpArc.t / Math.max(0.05, this.jumpArc.duration), 0, 1);
      if (u < 0.22) {
        const c = Math.sin((u / 0.22) * Math.PI * 0.5);
        jumpHipOffset = -0.072 * c;
        jumpPitch = 0.16 * c; // Eyes up toward sill
      } else if (u < 0.84) {
        const f = (u - 0.22) / 0.62;
        jumpHipOffset = -0.015;
        jumpPitch = mix(0.46, -0.34, f); // Ascending nose-up -> descending front-paws-down
      } else {
        const l = (u - 0.84) / 0.16;
        const absorb = Math.sin(l * Math.PI);
        jumpHipOffset = -0.048 * absorb;
        jumpPitch = -0.08 * absorb;
      }
    }

    // Target body height & spine curvature
    let wantHipY = STAND_HIP_Y;
    let wantBodyPitch = 0;
    let wantPelvisYaw = 0;
    let wantChestYaw = 0;
    let wantNeckPitch = 0.04;
    let wantHeadPitch = 0;
    let wantHeadYaw = 0;
    let wantHeadRoll = 0;
    let wantEye = 1.0;

    if (st === CAT_STATES.SLEEP) {
      const breath = Math.sin(t * 1.55);
      wantHipY = 0.086 + 0.005 * breath;
      wantBodyPitch = -0.04;
      wantPelvisYaw = 0.42;
      wantChestYaw = -0.36;
      wantNeckPitch = -0.26;
      wantHeadPitch = -0.20 + 0.02 * breath;
      wantHeadYaw = -0.26;
      wantHeadRoll = -0.14;
      wantEye = 0.06;
    } else if (st === CAT_STATES.WAKE) {
      const w = smooth(0, 0.85, this.stateTime);
      wantHipY = mix(0.095, 0.215, w);
      wantBodyPitch = mix(-0.04, 0.10, w);
      wantPelvisYaw = mix(0.32, 0, w);
      wantChestYaw = mix(-0.28, 0, w);
      wantNeckPitch = mix(-0.14, 0.18, w);
      wantHeadPitch = 0.06 * w;
      wantHeadRoll = 0.08 * Math.sin(w * Math.PI);
      wantEye = mix(0.15, 1.0, w);
    } else if (st === CAT_STATES.STRETCH) {
      // Classic feline front-paw bow stretch: shoulders drop low while hindquarters stay high (all 4 paws grounded!)
      const env = Math.sin(clamp(this.stateTime / 1.65, 0, 1) * Math.PI);
      wantHipY = mix(STAND_HIP_Y, 0.232, env);
      wantBodyPitch = -0.44 * env; // Front chest dips downward toward front paws, rear stays elevated
      wantNeckPitch = 0.36 * env;  // Head stays lifted softly out of the bow
      wantHeadPitch = 0.14 * env;
      wantEye = 1.0 - 0.55 * env;
    } else if (st === CAT_STATES.SIT) {
      wantHipY = 0.152;
      wantBodyPitch = 0.38; // Upright seated spine
      wantNeckPitch = -0.18;
      wantHeadPitch = -0.08 + 0.03 * Math.sin(t * 1.3);
      wantHeadYaw = 0.14 * Math.sin(t * 0.55);
      // 停下来耐心等候时，小幅歪头并轻轻呼吸。减少动态时维持静止姿态。
      if(!this._soft && this._lookTarget.active){
        const hear=Math.pow(Math.max(0,Math.cos((this.stateTime-2.2)*1.06)),4);
        wantHeadRoll=.125*hear;
        wantHeadPitch+=.065*hear;
        wantBodyPitch+=.012*Math.sin(t*1.86);
      }
      wantEye = 1.0;
    } else if (st === CAT_STATES.WATCH_RAIN) {
      wantHipY = 0.152;
      wantBodyPitch = 0.40;
      wantNeckPitch = -0.06;
      wantHeadPitch = 0.24 + 0.05 * Math.sin(t * 0.85); // Looking gently up at rain & treetops!
      wantHeadYaw = 0.18 * Math.sin(t * 0.62);
      wantHeadRoll = 0.06 * Math.sin(t * 0.9);
      wantEye = 1.0;
    } else if (st === CAT_STATES.PET_REACT) {
      const sway = Math.sin(t * 3.4);
      const sideSign = (this._petPulse % 2 === 0) ? 1 : -1;
      wantHipY = this.prevState === CAT_STATES.SLEEP ? 0.125 : (this.prevState === CAT_STATES.SIT || this.prevState === CAT_STATES.WATCH_RAIN ? 0.165 : STAND_HIP_Y - 0.012);
      wantBodyPitch = this.prevState === CAT_STATES.SIT || this.prevState === CAT_STATES.WATCH_RAIN ? 0.34 : 0.06;
      wantNeckPitch = 0.18;
      wantHeadPitch = 0.16 + 0.05 * sway;
      wantHeadYaw = 0.18 * Math.sin(t * 2.1);
      wantHeadRoll = sideSign * 0.24 + 0.08 * sway;
      wantEye = 0.32; // Happy purr squint
    } else {
      // WALK / TROT / IDLE / STEP_DOWN / JUMP_SILL / RETURN_BED
      const bob = this.speed > 0.03 ? Math.sin(this.gaitPhase * 2) * (0.008 + 0.008 * smooth(1.2, 2.0, this.speed)) : 0.003 * Math.sin(t * 1.9);
      wantHipY = STAND_HIP_Y + bob + jumpHipOffset;
      wantBodyPitch = jumpPitch - 0.045 * smooth(1.2, 2.2, this.speed);
      wantNeckPitch = 0.08 - 0.04 * smooth(1.2, 2.2, this.speed);
      wantHeadPitch = 0.02 * Math.sin(this.gaitPhase);
      wantEye = 1.0;
    }

    // Natural blink pulse when awake
    if (!this._soft && wantEye > 0.5) {
      const blink = Math.pow(Math.max(0, Math.sin(t * 0.92 + 0.4)), 46);
      wantEye *= (1 - 0.90 * blink);
    }

    // Smooth curved-arc banking roll into turns
    const wantRoll = clamp(-this.yawRate * (0.035 + 0.035 * Math.min(2.2, this.speed)), -0.15, 0.15);

    // Integrate shoulder & pelvis phase lag springs
    const turnKick = clamp(this.yawRate, -3.6, 3.6);
    const gaitHipSway = this.speed > 0.03 ? Math.sin(this.gaitPhase) * 0.065 * clamp(this.speed, 0, 1.5) : 0;
    const gaitChestSway = this.speed > 0.03 ? -Math.sin(this.gaitPhase + 0.55) * 0.055 * clamp(this.speed, 0, 1.5) : 0;
    stepSpring(this._chestLag, clamp(turnKick * 0.075 + gaitChestSway, -0.26, 0.26), 34, 8.2, dt);
    stepSpring(this._pelvisLag, clamp(-turnKick * 0.095 + gaitHipSway, -0.28, 0.28), 26, 7.2, dt);
    stepSpring(this._scarfLag, clamp(-turnKick * 0.14 - this.speed * 0.12, -0.45, 0.45), 24, 5.4, dt);

    // 4-segment tail physics with damped wave propagation + wall-safe curl
    let baseTailYaw = 0;
    let baseTailPitch = 0.22;
    let segCurlYaw = 0;
    let segCurlPitch = 0.14;

    if (st === CAT_STATES.SLEEP) {
      baseTailYaw = 0.62;
      segCurlYaw = 0.58;
      baseTailPitch = -0.14;
      segCurlPitch = 0.04;
    } else if (st === CAT_STATES.SIT || st === CAT_STATES.WATCH_RAIN) {
      // Curl tail neatly along flank (away from nearby wall/glass, never dipping below sill!)
      const curlDir = this._wallSideHint > 0 ? -1 : 1;
      baseTailYaw = curlDir * (0.72 + 0.10 * Math.sin(t * 1.4));
      segCurlYaw = curlDir * 0.56;
      baseTailPitch = -0.18;
      segCurlPitch = 0.06;
    } else if (st === CAT_STATES.PET_REACT) {
      // Joyful lifted question-mark tail with happy sway!
      baseTailYaw = 0.24 * Math.sin(t * 5.2);
      segCurlYaw = 0.16 * Math.sin(t * 5.2 - 0.6);
      baseTailPitch = 0.88;
      segCurlPitch = 0.14;
    } else if (st === CAT_STATES.STRETCH) {
      const env = Math.sin(clamp(this.stateTime / 1.65, 0, 1) * Math.PI);
      baseTailYaw = 0.10 * Math.sin(t * 2.5);
      segCurlYaw = 0.06;
      baseTailPitch = 0.42 + 0.52 * env;
      segCurlPitch = 0.14 * env;
    } else {
      // Walking / trotting / jumping: balanced horizontal-S trailing tail with turn lag
      const lag = -turnKick * 0.16;
      const wag = Math.sin(t * (2.6 + this.speed * 1.4)) * (0.12 + 0.06 * Math.min(1.5, this.speed));
      baseTailYaw = clamp(lag + wag, -0.58, 0.58);
      segCurlYaw = clamp(lag * 0.55, -0.32, 0.32);
      baseTailPitch = this.jumpArc.active ? -0.12 : mix(0.28, 0.44, smooth(0.3, 1.8, this.speed));
      segCurlPitch = 0.10 + 0.05 * Math.cos(t * 2.2);
    }

    for (let ti = 0; ti < 4; ti++) {
      const prevYaw = ti === 0 ? baseTailYaw : this._tailYaw[ti - 1].val * 0.72 + segCurlYaw;
      const prevPitch = ti === 0 ? baseTailPitch : this._tailPitch[ti - 1].val * 0.55 + segCurlPitch;
      const stiff = 28 - ti * 3.5;
      const damp = 6.8 - ti * 0.55;
      stepSpring(this._tailYaw[ti], clamp(prevYaw, -0.95, 0.95), stiff, damp, dt);
      stepSpring(this._tailPitch[ti], clamp(prevPitch, -0.65, 1.15), stiff, damp, dt);
    }

    // Head-look IK (toward traveler / rain / birds)
    let wantLookYaw = 0;
    let wantLookPitch = 0;
    if (this._lookTarget.active && st !== CAT_STATES.SLEEP && !this.jumpArc.active) {
      const dx = this._lookTarget.x - this.x;
      const dy = this._lookTarget.y - (this.y + 0.34);
      const dz = this._lookTarget.z - this.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 0.15 && horiz < 12.0) {
        const worldAngle = Math.atan2(dx, -dz);
        const relYaw = wrapAngle(worldAngle - this.yaw);
        if (Math.abs(relYaw) < 2.15) {
          wantLookYaw = clamp(relYaw, -0.92, 0.92);
          wantLookPitch = clamp(Math.atan2(dy, horiz), -0.42, 0.56);
        }
      }
    }
    this._headLookYaw = expApproach(this._headLookYaw, wantLookYaw, 6.8, dt);
    this._headLookPitch = expApproach(this._headLookPitch, wantLookPitch, 6.8, dt);

    // Smoothly approach all primary pose channels
    const poseRate = this._soft ? 20 : 8.5;
    p.hipY = expApproach(p.hipY, wantHipY, poseRate, dt);
    p.bodyPitch = expApproach(p.bodyPitch, wantBodyPitch, poseRate, dt);
    p.bodyRoll = expApproach(p.bodyRoll, wantRoll, poseRate, dt);
    p.pelvisYaw = expApproach(p.pelvisYaw, wantPelvisYaw, poseRate, dt);
    p.chestYaw = expApproach(p.chestYaw, wantChestYaw, poseRate, dt);
    p.neckPitch = expApproach(p.neckPitch, wantNeckPitch, poseRate, dt);
    p.headPitch = expApproach(p.headPitch, wantHeadPitch, poseRate, dt);
    p.headYaw = expApproach(p.headYaw, wantHeadYaw, poseRate, dt);
    p.headRoll = expApproach(p.headRoll, wantHeadRoll, poseRate, dt);
    p.eyeOpen = expApproach(p.eyeOpen, wantEye, 16, dt);
  }

  _applyRigPose(forceResetAnchors) {
    const j = this.rig.joints;
    if (!j) return;
    const p = this._pose;
    const root = this.rig.root;

    root.position.set(this.x, this.y, this.z);
    root.rotation.set(0, -this.yaw, 0, 'YXZ');

    // Update ground contact shadow (always flush on surfaceY, fading smoothly during jumps)
    const airH = Math.max(0, this.y - this.surfaceY);
    const shadowScale = 1 - clamp(airH * 0.45, 0, 0.42);
    const shadow = this.rig.shadow;
    shadow.position.set(this.x, this.surfaceY + 0.008, this.z);
    shadow.rotation.set(-Math.PI / 2, 0, -this.yaw, 'YXZ');
    const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
    if (!this._indoor && airH < 0.05) {
      const hMx = this.surfaceSampler(this.x - 0.18, this.z);
      const hPx = this.surfaceSampler(this.x + 0.18, this.z);
      const hMz = this.surfaceSampler(this.x, this.z - 0.18);
      const hPz = this.surfaceSampler(this.x, this.z + 0.18);
      if (Number.isFinite(hMx) && Number.isFinite(hPx) && Number.isFinite(hMz) && Number.isFinite(hPz)) {
        _vNormal.set(hMx - hPx, 0.36, hMz - hPz).normalize();
        shadow.quaternion.setFromUnitVectors(_vUp, _vNormal);
      }
    }
    const lenScale = mix(0.32, 0.25, p.sleepWeight * 0.5 + p.sitWeight * 0.5);
    shadow.scale.set(0.22 * shadowScale, lenScale * shadowScale, 1);
    this.rig.shadowMat.uniforms.uOpacity.value = (this._indoor ? 0.38 : 0.30) * (1 - clamp(airH * 0.72, 0, 0.75));

    // Apply body pivot & spinal lag hierarchy
    j.bodyPivot.position.set(0, p.hipY, 0);
    j.bodyPivot.rotation.set(p.bodyPitch, 0, p.bodyRoll, 'YXZ');
    j.pelvisGroup.rotation.y = p.pelvisYaw + this._pelvisLag.val;
    j.chestGroup.rotation.y = p.chestYaw + this._chestLag.val;

    // Neck & head with split head-look IK (35% neck, 65% head)
    const lookY = this._headLookYaw;
    const lookP = this._headLookPitch;
    j.neckGroup.rotation.set(p.neckPitch + lookP * 0.35, -lookY * 0.35, 0, 'YXZ');
    j.headGroup.rotation.set(p.headPitch + lookP * 0.65, p.headYaw - lookY * 0.65, p.headRoll, 'YXZ');

    // Scarf swing
    if (j.scarfTailPivot) {
      j.scarfTailPivot.rotation.z = this._scarfLag.val * 0.65;
      j.scarfTailPivot.rotation.x = Math.abs(this._scarfLag.val) * 0.55;
    }

    // Ears & Eyes
    const t = this._soft ? 0 : this.elapsed;
    const twitchL = Math.pow(Math.max(0, Math.sin(t * 0.71 + 0.8)), 22) * Math.sin(t * 16) * 0.24;
    const twitchR = Math.pow(Math.max(0, Math.sin(t * 0.59 + 2.4)), 24) * Math.sin(t * 15) * 0.22;
    const alertEar = (this.state === CAT_STATES.WAKE || this.state === CAT_STATES.WATCH_RAIN) ? 0.10 : 0;
    j.ears[0].rotation.z = -0.05 + twitchL - alertEar;
    j.ears[1].rotation.z = 0.05 + twitchR + alertEar;
    const eyeSy = clamp(p.eyeOpen, 0.05, 1.0);
    for (let ei = 0; ei < j.eyes.length; ei++) {
      j.eyes[ei].scale.y = eyeSy;
    }

    // 4-segment tail wave (tail points +Z, so negative rotation.x lifts tail upward!)
    for (let ti = 0; ti < 4; ti++) {
      j.tail[ti].rotation.y = this._tailYaw[ti].val;
      j.tail[ti].rotation.x = -this._tailPitch[ti].val;
    }

    // Exact 2-Bone Leg IK for all 4 legs (guarantees footContactError <= 0.005 m & zero slide!)
    const trotMix = smooth(1.25, 1.85, this.speed);
    const halfStride = mix(0.112, 0.136, trotMix);
    const duty = mix(0.66, 0.54, trotMix);
    const swingLift = mix(0.054, 0.086, trotMix);
    const stepActive = this.speed > 0.025 || (Math.abs(this.yawRate) > 0.25 && p.sleepWeight < 0.2 && p.sitWeight < 0.2 && !this.jumpArc.active);
    const pivotAmp = this.speed <= 0.025 ? clamp(Math.abs(this.yawRate) * 0.028, 0, 0.045) : 0;
    const stretchEnv = this.state === CAT_STATES.STRETCH ? Math.sin(clamp(this.stateTime / 1.65, 0, 1) * Math.PI) : 0;

    let minPawY = Infinity;
    let groundedCount = 0;
    const bodyCosP = Math.cos(p.bodyPitch);
    const bodySinP = Math.sin(p.bodyPitch);

    for (let i = 0; i < 4; i++) {
      const leg = j.legs[i];
      const spec = leg.spec;
      const isFront = leg.isFront;
      const side = leg.side;

      // Exact hip position in root-local space (accounting for bodyPivot height, pitch & banking roll!)
      const hY0 = spec.hipY + (isFront ? 0.004 : 0);
      const hZ0 = spec.hipZ;
      const hipRootX = side * spec.hipX;
      const hipRootY = p.hipY + hY0 * bodyCosP - hZ0 * bodySinP + hipRootX * Math.sin(p.bodyRoll);
      const hipRootZ = hY0 * bodySinP + hZ0 * bodyCosP;

      let targetZ = spec.hipZ + (isFront ? -0.015 : 0.015);
      let liftY = 0;
      let grounded = true;

      if (this.jumpArc.active) {
        const u = clamp(this.jumpArc.t / Math.max(0.05, this.jumpArc.duration), 0, 1);
        if (u >= 0.22 && u < 0.84) {
          const f = (u - 0.22) / 0.62;
          grounded = false;
          if (isFront) {
            targetZ = spec.hipZ - mix(0.06, 0.14, f);
            liftY = 0.03 + 0.05 * Math.sin(f * Math.PI);
          } else {
            targetZ = spec.hipZ + mix(0.14, -0.04, f);
            liftY = 0.04 + 0.06 * Math.sin(f * Math.PI);
          }
        }
      } else if (p.sleepWeight > 0.65) {
        // Curled sleeping paws tucked warmly on bed/rug surface (y = 0)
        targetZ = isFront ? -0.145 : 0.105;
        liftY = 0;
        grounded = true;
      } else if (p.sitWeight > 0.55) {
        // Seated posture: front paws planted cleanly ahead, hind paws tucked forward beside haunches
        targetZ = isFront ? -0.115 : 0.045;
        liftY = 0;
        grounded = true;
      } else if (p.stretchWeight > 0.15 && isFront) {
        // Front paws reach forward flat on the floor during bow stretch!
        targetZ = spec.hipZ - 0.142 * stretchEnv;
        liftY = 0;
        grounded = true;
      } else if (stepActive) {
        const phaseOff = mix(WALK_PHASE_OFF[i], TROT_PHASE_OFF[i], trotMix);
        const u = ((this.gaitPhase / TAU) + phaseOff) % 1;
        const prevU = this._prevLegU[i];
        // Detect touchdown crossing (swing -> stance)
        if (prevU > duty && u <= duty && this.speed > 0.08) {
          this.stepCount += 1;
          if (i === 0 || i === 1) {
            this.onStep?.(this._indoor ? 'indoor-paw' : 'outdoor-paw', this.x, this.y, this.z);
          }
        }
        this._prevLegU[i] = u;

        const strideHalf = this.speed > 0.025 ? halfStride : pivotAmp;
        if (u <= duty) {
          // Stance phase: paw sweeps backward at exact +speed in body space -> 0 world foot slide!
          const uNorm = u / duty;
          targetZ = spec.hipZ + mix(-strideHalf, strideHalf, uNorm);
          liftY = 0;
          grounded = true;
        } else {
          // Swing phase: smooth arc forward
          const s = (u - duty) / (1 - duty);
          const sSmooth = s * s * (3 - 2 * s);
          targetZ = spec.hipZ + mix(strideHalf, -strideHalf, sSmooth);
          liftY = Math.sin(s * Math.PI) * (this.speed > 0.025 ? swingLift : 0.028);
          grounded = false;
        }
      }

      // Per-paw ground surface sampling (matches slopes, porch stairs, and bridges!)
      const pawWorldX = this.x + hipRootX * cosY - targetZ * sinY;
      const pawWorldZ = this.z + hipRootX * sinY + targetZ * cosY;
      let pawSurfaceY = this.surfaceY;
      if (!this._indoor && !this.jumpArc.active) {
        const sample = this.surfaceSampler(pawWorldX, pawWorldZ);
        if (Number.isFinite(sample) && Math.abs(sample - this.surfaceY) < 0.14) {
          pawSurfaceY = sample;
        }
      }

      // Track world foot slide during stance (for QA zero-slide verification)
      if (grounded && !this._airborne) {
        if (!forceResetAnchors && this._pawWasGrounded[i] && this.speed > 0.08) {
          const slideDist = Math.hypot(pawWorldX - this._pawWorldAnchorX[i], pawWorldZ - this._pawWorldAnchorZ[i]);
          if (slideDist < 0.08 && slideDist > this._maxFootSlide) {
            this._maxFootSlide = slideDist;
          }
        }
        this._pawWorldAnchorX[i] = pawWorldX;
        this._pawWorldAnchorZ[i] = pawWorldZ;
        this._pawWasGrounded[i] = true;
        groundedCount++;
      } else {
        this._pawWasGrounded[i] = false;
      }

      const localTargetGroundY = (pawSurfaceY - this.y) + liftY;
      const targetAnkleY = localTargetGroundY + spec.padR;

      solveCatLegIK(hipRootY, hipRootZ, targetAnkleY, targetZ, spec.l1, spec.l2, isFront, _ikOut);

      // Compensate parent bodyPitch & bodyRoll so limb angles land at exact world target!
      leg.hipPivot.rotation.x = _ikOut.a1 - p.bodyPitch;
      leg.kneePivot.rotation.x = _ikOut.a2;
      leg.pawPivot.rotation.x = _ikOut.ankleAngle;
      leg.hipPivot.rotation.z = -p.bodyRoll;

      _pawLocal[i].x = hipRootX;
      _pawLocal[i].y = pawSurfaceY + liftY;
      _pawLocal[i].z = targetZ;
      _pawLocal[i].grounded = grounded;
      _pawLocal[i].lift = liftY;
    }

    // Update world matrices once and measure literal Three.js world Y of all 4 paw soles, head snout, & tail tip!
    root.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) {
      const leg = j.legs[i];
      _vWorld.set(0, -leg.spec.padR, 0).applyMatrix4(leg.pawPivot.matrixWorld);
      _pawLocal[i].y = _vWorld.y;
      if (_vWorld.y < minPawY) minPawY = _vWorld.y;
    }
    this._minPawY = Number.isFinite(minPawY) ? minPawY : this.y;
    this._pawGroundedCount = groundedCount;
    this._footContactError = this._airborne ? 0 : Math.abs(this._minPawY - this.surfaceY);

    _vHead.set(0, 0, -0.105).applyMatrix4(j.headGroup.matrixWorld);
    _vTail.set(0, 0, TAIL_SEG_LEN + 0.015).applyMatrix4(j.tail[3].matrixWorld);
    this._wallClearance = this._indoor
      ? computeCabinWallClearance(this.x, this.z, _vHead.x, _vHead.z, _vTail.x, _vTail.z)
      : 99;
  }

  getHeadWorldPos(out = _vWorld) {
    if (this.rig.joints?.headGroup) {
      this.rig.root.updateMatrixWorld(true);
      return out.set(0, 0.02, -0.05).applyMatrix4(this.rig.joints.headGroup.matrixWorld);
    }
    return out.set(this.x, this.y + 0.30, this.z);
  }

  getMotionMetrics() {
    const m = this._metrics;
    m.state = this.state;
    m.prevState = this.prevState;
    m.transitionBlend = +this.transitionBlend.toFixed(3);
    m.pos.x = +this.x.toFixed(4);
    m.pos.y = +this.y.toFixed(4);
    m.pos.z = +this.z.toFixed(4);
    m.yaw = +this.yaw.toFixed(4);
    m.yawRate = +this.yawRate.toFixed(4);
    m.speed = +this.speed.toFixed(4);
    m.minPawY = +this._minPawY.toFixed(4);
    m.surfaceY = +this.surfaceY.toFixed(4);
    m.footContactError = +this._footContactError.toFixed(5);
    m.pawGroundedCount = this._pawGroundedCount;
    m.maxFootSlide = +this._maxFootSlide.toFixed(5);
    m.airborne = this._airborne;
    m.wallClearance = +this._wallClearance.toFixed(4);
    m.headWorldPos.x = +_vHead.x.toFixed(4);
    m.headWorldPos.y = +_vHead.y.toFixed(4);
    m.headWorldPos.z = +_vHead.z.toFixed(4);
    m.tailTipWorldPos.x = +_vTail.x.toFixed(4);
    m.tailTipWorldPos.y = +_vTail.y.toFixed(4);
    m.tailTipWorldPos.z = +_vTail.z.toFixed(4);
    m.stepCount = this.stepCount;
    m.gaitPhase = +this.gaitPhase.toFixed(4);
    m.activeEntities = (this._active && !this.rig.disposed && this.rig.root.visible) ? 1 : 0;
    m.appearance = this.rig.appearance;
    m.lowQuality = this.rig.lowQuality;
    m.visible = !!(this._active && this.rig.root.visible);
    return m;
  }

  resetSlideStats() {
    this._maxFootSlide = 0;
  }
}
