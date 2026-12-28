// SPDX-License-Identifier: MPL-2.0
// v1.33 (L02): Handcrafted Rowboat, Cove Boarding Dock, Reed Loop, 4-Point Buoyancy & Boating Controller.
// Pure ES module (ZERO DOM, ZERO runtime styles, ZERO external assets).
// Shares unified water-height & winter-ice sampler from ./leisurenav.js (L01).

import * as T from './three.module.min.js';
import { clamp, mix, lakeY } from './atlas.js';
import { Batch } from './geometry.js';
import {
  WATER_COVE,
  LEISURE_ANCHORS,
  leisureLook,
  leisureHair,
  BOAT_REED_LOOP,
  BOAT_REED_MARKERS,
  WINTER_BOAT_REASON,
  seasonKeyFromIndex,
  sampleWaterSurface,
  getWaterAvailability,
  clampBoatPosition,
  sampleBoatReedLoop,
  sampleGroundHeight,
  findNearestSafeGround,
  isSafeDryGround,
  getLeisurePetWaitSpot
} from './leisurenav.js';

export const WATERCRAFT_ACTION_TYPES = Object.freeze({
  BOARD: 'leisure-boat-board'
});

const HALF_LENGTH = 1.42;
const HALF_BEAM = 0.62;
const MAX_PITCH = 0.14;
const MAX_ROLL = 0.16;
const FIXED_STEP = 1 / 60;
const RIPPLE_POOL_SIZE = 8;
const CULL_DIST_SQ = 62 * 62;
// 在芦苇标线内留出桨叶和长船首的回转余量。
function cruisePoint(u, out) {
  const pt = sampleBoatReedLoop(u, out);
  pt.x = -74.35 + (pt.x + 74.55) * 0.79;
  pt.z = -58.05 + (pt.z + 58.2) * 0.70;
  return pt;
}
const LOOP_PROBES = Array.from({length: 96}, (_, i) => cruisePoint(i / 96));
const UP = new T.Vector3(0, 1, 0);
const armVector = new T.Vector3();
function poseSleeve(mesh, from, to) {
  armVector.subVectors(to, from);
  mesh.position.lerpVectors(from, to, 0.5);
  mesh.scale.y = armVector.length();
  mesh.quaternion.setFromUnitVectors(UP, armVector.normalize());
}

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
function buildCoveDockGeometry() {
  const b = new Batch(13302);
  const anc = LEISURE_ANCHORS['cove-dock'];
  const dockY = anc.dockY; // -0.42
  const deckH = 0.08;
  const cedar = '#966c49';
  const cedarDark = '#785337';
  const postWood = '#5d3e28';
  const ropeCol = '#c8b083';
  const ironCol = '#3b3c40';
  const roofCol = '#474340';
  const paperCol = '#f4e4c4';

  // Main timber deck from shore (-65.65) out into deep water (-68.25), width 2.2m
  const minX = -68.25, maxX = -65.65, cz = anc.z;
  const deckW = maxX - minX;
  const deckCx = (minX + maxX) * 0.5;

  // Longitudinal stringers beneath planks
  b.box(deckCx, dockY - 0.11, cz - 0.84, deckW - 0.12, 0.12, 0.12, cedarDark);
  b.box(deckCx, dockY - 0.11, cz + 0.84, deckW - 0.12, 0.12, 0.12, cedarDark);
  b.box(deckCx, dockY - 0.11, cz, deckW - 0.12, 0.10, 0.10, cedarDark);

  // Hand-laid transverse cedar deck planks with subtle warm variation
  const plankCount = 11;
  for (let i = 0; i < plankCount; i++) {
    const px = mix(minX + 0.12, maxX - 0.12, i / (plankCount - 1));
    const col = i % 3 === 0 ? cedarDark : cedar;
    const jitter = ((i * 7) % 3 - 1) * 0.004;
    b.box(px, dockY + jitter, cz, 0.20, deckH, 2.18, col);
  }

  // Gentle 3-step wooden shore stairs bridging (-65.65, -0.42) up to dry shore shelf (-65.45, +0.20)
  b.box(-65.80, -0.26, cz, 0.36, 0.10, 1.85, cedar);
  b.box(-65.58, -0.06, cz, 0.36, 0.10, 1.85, cedarDark);
  b.box(-65.38, 0.13, cz, 0.36, 0.09, 1.85, cedar);

  // Driven wooden pilings down into lakebed (-2.08) so nothing ever floats in mid-air
  const pilingXs = [-68.12, -66.95, -65.82];
  for (let i = 0; i < pilingXs.length; i++) {
    const px = pilingXs[i];
    for (const sz of [-0.98, 0.98]) {
      const topY = i === 0 ? dockY + 0.56 : dockY + 0.24;
      const botY = WATER_COVE.bedY - 0.18;
      const h = topY - botY;
      b.tube(px, (topY + botY) * 0.5, cz + sz, 0.085, h, 0.078, postWood, 7);
      // Rope collar & timber cap on water-end mooring bollards
      if (i === 0) {
        b.tube(px, dockY + 0.34, cz + sz, 0.105, 0.10, 0.105, ropeCol, 7);
        b.tube(px, topY + 0.02, cz + sz, 0.092, 0.04, 0.075, cedar, 7);
      }
    }
  }

  // Side timber curb rails along outer dock edges
  b.box(deckCx, dockY + 0.06, cz - 1.04, deckW - 0.10, 0.06, 0.07, cedarDark);
  b.box(deckCx, dockY + 0.06, cz + 1.04, deckW - 0.10, 0.06, 0.07, cedarDark);

  // Crafted lakeside timber lantern post on north-west corner (-68.05, z=-59.0)
  const lx = -68.05, lz = cz - 0.98;
  const postTop = dockY + 1.88;
  b.tube(lx, dockY + 0.94, lz, 0.065, 1.88, 0.055, postWood, 7);
  b.box(lx + 0.20, postTop - 0.06, lz, 0.44, 0.065, 0.065, postWood);
  b.beam([lx + 0.04, postTop - 0.34, lz], [lx + 0.26, postTop - 0.08, lz], 0.05, 0.05, postWood);
  // Hanging Japanese/Chinese lakeside timber lantern housing
  const hx = lx + 0.34, hy = postTop - 0.28;
  b.tube(hx, hy + 0.16, lz, 0.015, 0.14, 0.015, ironCol, 5);
  b.tube(hx, hy + 0.09, lz, 0.17, 0.06, 0.04, roofCol, 6);
  b.box(hx, hy - 0.02, lz, 0.15, 0.18, 0.15, paperCol);
  b.box(hx, hy - 0.12, lz, 0.18, 0.035, 0.18, postWood);

  // Coiled mooring rope on dock deck
  b.tube(-67.65, dockY + 0.055, cz + 0.62, 0.18, 0.045, 0.16, ropeCol, 8);
  b.tube(-67.65, dockY + 0.09, cz + 0.62, 0.13, 0.035, 0.11, ropeCol, 8);

  return b.geometry();
}

function buildReedMarkersGeometry() {
  const b = new Batch(13303);
  const stalkDark = '#4e6f41';
  const stalkLight = '#6e8c52';
  const plumeCol = '#bfa375';
  const buoyWood = '#9c7149';
  const buoyBand = '#c85a48';

  for (let i = 0; i < BOAT_REED_MARKERS.length; i++) {
    const m = BOAT_REED_MARKERS[i];
    const baseY = WATER_COVE.bedY + 0.15;
    // 5 gentle swaying reeds per clump (uses wind sway attribute!)
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2 + i * 0.7;
      const rad = 0.14 + (s % 2) * 0.18;
      const rx = m.x + Math.cos(ang) * rad;
      const rz = m.z + Math.sin(ang) * rad;
      const h = 1.65 + ((i * 3 + s) % 4) * 0.16;
      const tiltX = Math.cos(ang) * 0.10;
      const tiltZ = Math.sin(ang) * 0.10;
      b.tube(rx, baseY + h * 0.5, rz, 0.024, h, 0.010, s % 2 ? stalkLight : stalkDark, 5, [tiltZ, 0, -tiltX], 0.55);
      // Warm reed catkin plume near tip
      if (s < 3) {
        b.tube(rx + tiltX * h * 0.42, baseY + h - 0.10, rz + tiltZ * h * 0.42, 0.034, 0.19, 0.022, plumeCol, 5, [tiltZ, 0, -tiltX], 0.78);
      }
    }
    // Subtle wooden channel buoy marker on alternating clumps
    if (m.buoy) {
      b.tube(m.x, lakeY + 0.04, m.z, 0.13, 0.22, 0.10, buoyWood, 7, null, 0.12);
      b.tube(m.x, lakeY + 0.13, m.z, 0.112, 0.05, 0.105, buoyBand, 7, null, 0.12);
    }
  }
  return b.geometry();
}

function buildRowboatHullGeometry() {
  const b = new Batch(13304);
  const hullOuter = '#8a5937';
  const hullPlank = '#a26d47';
  const hullInner = '#b9865c';
  const gunwale = '#664026';
  const benchCol = '#c19064';
  const slatCol = '#9b6b45';
  const bronze = '#a9894b';
  const ropeCol = '#cbb286';
  const lanternFrame = '#4b3727';

  // Handcrafted tapered clinker hull along local -Z (bow = -1.42, stern = +1.42)
  // Built from 8 cross-section stations for authentic curved wooden skiff silhouette
  const stations = [
    { z: -1.42, wBot: 0.05, wTop: 0.09, yBot: 0.02, yTop: 0.42 }, // pointed raised bow
    { z: -1.06, wBot: 0.24, wTop: 0.41, yBot: -0.07, yTop: 0.34 },
    { z: -0.58, wBot: 0.39, wTop: 0.58, yBot: -0.10, yTop: 0.28 },
    { z: 0.00, wBot: 0.44, wTop: 0.62, yBot: -0.11, yTop: 0.26 }, // beam midships
    { z: 0.58, wBot: 0.40, wTop: 0.58, yBot: -0.10, yTop: 0.27 },
    { z: 1.06, wBot: 0.30, wTop: 0.46, yBot: -0.06, yTop: 0.31 },
    { z: 1.38, wBot: 0.22, wTop: 0.34, yBot: -0.01, yTop: 0.35 }  // tidy transom stern
  ];

  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const c = stations[i + 1];
    const colSide = i % 2 === 0 ? hullOuter : hullPlank;
    // Bottom hull floor
    b.quad(
      [-a.wBot, a.yBot, a.z], [a.wBot, a.yBot, a.z],
      [c.wBot, c.yBot, c.z], [-c.wBot, c.yBot, c.z],
      hullInner
    );
    // Starboard outer plank (+X)
    b.quad(
      [a.wBot, a.yBot, a.z], [a.wTop, a.yTop, a.z],
      [c.wTop, c.yTop, c.z], [c.wBot, c.yBot, c.z],
      colSide
    );
    // Port outer plank (-X)
    b.quad(
      [-a.wTop, a.yTop, a.z], [-a.wBot, a.yBot, a.z],
      [-c.wBot, c.yBot, c.z], [-c.wTop, c.yTop, c.z],
      colSide
    );
    // Thick gunwale rails along both rims
    b.beam([a.wTop, a.yTop, a.z], [c.wTop, c.yTop, c.z], 0.055, 0.055, gunwale);
    b.beam([-a.wTop, a.yTop, a.z], [-c.wTop, c.yTop, c.z], 0.055, 0.055, gunwale);
  }

  // Transom stern closure plate
  const st = stations[stations.length - 1];
  b.quad(
    [-st.wBot, st.yBot, st.z], [st.wBot, st.yBot, st.z],
    [st.wTop, st.yTop, st.z], [-st.wTop, st.yTop, st.z],
    hullOuter
  );
  // Bow stempost + foredeck cap
  b.box(0, 0.25, -1.36, 0.12, 0.36, 0.12, gunwale, [0.35, 0, 0]);
  b.box(0, 0.31, -1.10, 0.48, 0.045, 0.44, benchCol);

  // 贴合船腹的架空舱板。俯仰时水面也不会从脚下和座板后方漏出。
  const deck = stations.map(s=>{
    const y=.072+.032*Math.abs(s.z);
    return {y,z:s.z,w:s.wBot+(s.wTop-s.wBot)*(y-s.yBot)/(s.yTop-s.yBot)};
  });
  for(let i=1;i<deck.length;i++){
    const a=deck[i-1],c=deck[i];
    for(let j=0;j<9;j++){
      const l=2*j/9-1,r=l+2/9;
      b.quad([a.w*l,a.y,a.z],[c.w*l,c.y,c.z],[c.w*r,c.y,c.z],[a.w*r,a.y,a.z],j%2?slatCol:hullInner);
    }
    for(const dir of [-1,1]){
      const p=stations[i-1],q=stations[i];
      b.beam([dir*p.wTop,p.yTop-.02,p.z],[dir*q.wTop,q.yTop-.02,q.z],.062,.012,bronze);
      if(i<deck.length-1)b.beam([dir*c.w,c.y,c.z],[dir*q.wTop,q.yTop,q.z],.04,.039,gunwale);
    }
  }
  b.beam([-.34,.35,1.38],[.34,.35,1.38],.055,.06,gunwale);
  for(const y of [.09,.20,.29]){
    const half=.22+.12*(y+.01)/.36;
    b.box(0,y,1.381,half*2,.008,.009,gunwale);
  }
  b.box(0,.22,1.389,.18,.13,.012,gunwale);
  b.box(0,.22,1.398,.066,.066,.012,bronze,[0,0,Math.PI/4]);

  // Center rowing thwart & stern seat bench
  b.box(0, 0.14, 0.08, 1.12, 0.045, 0.28, benchCol);
  b.box(0, 0.19, 1.04, 0.75, 0.045, 0.29, benchCol);
  b.box(0, .23, 1.04, .56, .043, .26, '#315954');
  for (const x of [-.235,.235]) b.box(x,.253,1.04,.016,.004,.25,ropeCol);

  // Bronze oarlocks mounted at midship gunwales (x = ±0.59, y = 0.30, z = -0.06)
  for (const sx of [-0.59, 0.59]) {
    b.tube(sx, 0.30, -0.06, 0.022, 0.08, 0.022, bronze, 6);
    b.box(sx, 0.35, -0.06, 0.025, 0.055, 0.065, bronze);
  }

  // Coiled bow painter rope & small warm bow lantern frame
  b.tube(0.14, 0.345, -1.04, 0.10, 0.032, 0.085, ropeCol, 7);
  b.tube(-0.08, 0.44, -1.24, 0.020, 0.24, 0.018, lanternFrame, 6);
  b.box(-0.08, 0.54, -1.24, 0.11, 0.025, 0.11, lanternFrame);
  b.box(-0.08, 0.41, -1.24, 0.11, 0.025, 0.11, lanternFrame);

  return b.geometry();
}

function buildOarGeometry() {
  // Pivot at oarlock (0,0,0): handle extends inward along -X, blade extends outward along +X
  const b = new Batch(13305);
  const wood = '#b98b5b';
  const grip = '#7d5636';
  const collar = '#9f8048';
  const blade = '#caa070';

  // Inboard grip (-0.52 .. -0.34)
  b.tube(-0.43, 0, 0, 0.020, 0.19, 0.018, grip, 6, [0, 0, Math.PI * 0.5]);
  // Main loom shaft (-0.34 .. +1.05)
  b.tube(0.36, 0, 0, 0.024, 1.40, 0.020, wood, 6, [0, 0, Math.PI * 0.5]);
  // Bronze oarlock collar at pivot
  b.tube(0.0, 0, 0, 0.030, 0.09, 0.030, collar, 6, [0, 0, Math.PI * 0.5]);
  // Hand-carved flat paddle blade (+1.02 .. +1.64)
  b.box(1.34, 0, 0, 0.62, 0.03, 0.145, blade);
  b.box(1.64, 0, 0, 0.06, 0.03, 0.11, grip);
  for(const x of [1.10,1.54,1.585])b.box(x,0,0,.023,.034,.149,'#365953');
  return b.geometry();
}

function buildSeatedRowerGeometry(look) {
  const b = new Batch(13306);
  const {coat, accent: scarf, pants: trousers, hair, skin} = look;
  const hat = '#dfbc7e';

  // Seated on center thwart facing forward (-Z)
  // Folded thighs + lower legs resting on slatted duckboard
  b.box(-0.11, 0.21, -0.10, 0.13, 0.11, 0.38, trousers);
  b.box(0.11, 0.21, -0.10, 0.13, 0.11, 0.38, trousers);
  b.box(-0.11, 0.06, -0.26, 0.11, 0.26, 0.11, trousers);
  b.box(0.11, 0.06, -0.26, 0.11, 0.26, 0.11, trousers);

  // Coat torso + warm traveler scarf
  b.tube(0, 0.416, 0.06, 0.147, 0.38, 0.163, coat, 10);
  b.ell(0, 0.55, 0.06, 0.215, 0.11, 0.148, coat, null, 0, true);
  if(look.pack){
    b.box(0,.438,.224,.216,.194,.08,'#774b34');
    b.ell(0,.512,.244,.129,.063,.064,'#ae7648',null,0,true);
    for(const s of [-1,1])b.box(s*.058,.438,.271,.022,.144,.014,'#553028');
  }
  if(look.scarf){
    b.ell(0, 0.623, 0.055, 0.16, 0.068, 0.159, scarf, null, 0, true);
    b.beam([-.103,.64,.176],[-.122,.397,.25],.058,.023,scarf);
    b.beam([-.083,.63,.176],[-.044,.43,.304],.046,.020,scarf);
  }
  b.tube(0, 0.319, 0.06, 0.154, 0.044, 0.158, '#764631', 10);
  b.tube(0, 0.662, 0.05, 0.066, 0.091, 0.065, skin);

  // Head + hair + light woven sun-hat crown
  b.ell(0, 0.78, 0.04, 0.11, 0.125, 0.115, skin, null, 0, true);
  b.ell(0, 0.82, 0.07, 0.118, 0.11, 0.115, hair, null, 0, true);
  b.tube(0, 0.87, 0.04, 0.22, 0.03, 0.19, hat, 9);
  b.tube(0, 0.92, 0.04, 0.125, 0.08, 0.095, hat, 8);
  b.tube(0, 0.905, 0.04, 0.128, 0.033, 0.119, scarf, 10);
  b.tube(0, 0.856, 0.04, 0.221, 0.011, 0.218, '#ab7646', 9);
  for (const s of [-1, 1]) {
    b.ell(s * 0.043, 0.78, -0.061, 0.011, 0.015, 0.01, '#392727');
  }
  leisureHair(b,look,.78,.04);
  return b.geometry();
}

// ---------------------------------------------------------------------------
// WatercraftController (L02)
// ---------------------------------------------------------------------------
export class WatercraftController {
  constructor(park, options = {}) {
    this.park = park || {};
    this.onNotice = typeof options.onNotice === 'function' ? options.onNotice : null;
    this.onAudio = typeof options.onAudio === 'function' ? options.onAudio : null;
    this.onFieldGuide = typeof options.onFieldGuide === 'function' ? options.onFieldGuide : null;
    this.onSafeSpot = typeof options.onSafeSpot === 'function' ? options.onSafeSpot : null;
    this.onExit = typeof options.onExit === 'function' ? options.onExit : null;

    this.active = false;
    this.state = 'moored'; // 'moored' | 'cruising' | 'winter-watch'
    this.winterBlocked = false;
    this.dismountSafe = true;
    this.autoCruise = !!options.autoCruise;
    this.routeMode = options.routeMode === 'free' ? 'free' : 'shore-loop';
    this.reducedMotion = !!options.reducedMotion;
    this.soundEnabled = options.soundEnabled !== false;
    this.disposed = false;

    const moored = LEISURE_ANCHORS['cove-dock'].boatMoored;
    this.x = moored.x;
    this.y = moored.y;
    this.z = moored.z;
    this.yaw = moored.yaw;
    this.pitch = 0;
    this.roll = 0;
    this.vx = 0;
    this.vz = 0;
    this.yawVel = 0;
    this.speed = 0;
    this.waterY = lakeY;
    this.baseWaterY = lakeY;
    this.depth = 1.05;
    this.shoreClearance = 2.0;
    this.underBridge = false;
    this.bridgeClearance = 99;

    this._cruiseU = 0;
    this._strokePhase = 0;
    this._prevStrokeSin = 0;
    this._strokeCount = 0;
    this._distanceMeters = 0;
    this._simAccum = 0;
    this._lastNoticeAt = -99;
    this._lastLapAudioAt = -99;
    this._emittedGuide = new Set();

    // Camera state
    this._camOrbitYaw = 0;
    this._camOrbitPitch = 0.24;
    this._camPos = new T.Vector3(moored.x + 5, moored.y + 2.2, moored.z);
    this._camTarget = new T.Vector3(moored.x, moored.y + 0.5, moored.z);
    this._camInit = false;
    this._savedActorVis = null;
    this._lastTime = 0;

    // External touch/button/test input overrides
    this._extInput = { forward: false, backward: false, left: false, right: false };

    // Pre-allocated scratch buffers (0 B/frame hot path!)
    this._buoyBow = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1, shoreDist: 2, reason: '' };
    this._buoyStern = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1, shoreDist: 2, reason: '' };
    this._buoyPort = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1, shoreDist: 2, reason: '' };
    this._buoyStar = { inWater: true, inNavigableWater: true, isFrozen: false, waterY: lakeY, baseWaterY: lakeY, depth: 1, shoreDist: 2, reason: '' };
    this._clampOut = { x: moored.x, z: moored.z, collided: false, reason: '', shoreClearance: 2, underBridge: false, bridgeClearance: 99 };
    this._loopSample = { x: moored.x, z: moored.z, yaw: moored.yaw };
    this._safeOut = { x: -65.5, y: 0.22, z: -58.0, yaw: -Math.PI * 0.5, spotKey: 'cove-dock', recovered: false, fallbackUsed: false };

    // Scene objects & owned GPU resources for 100% deterministic 0-leak dispose
    this._ownedGeos = [];
    this._ownedMats = [];
    this.root = new T.Group();
    this.root.name = 'LeisureWatercraftRoot';

    this._buildScene();
    this._buildMetadata();
    this._mountToPark();
    this._applyMooredPose(0);
  }

  _buildScene() {
    let worldMat = this.park?.material;
    if (!worldMat) {
      worldMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      this._ownedMats.push(worldMat);
    }
    this._worldMat = worldMat;

    // Warm lantern glow material (shared between dock lantern & boat bow lantern!)
    this._lanternMat = new T.MeshBasicMaterial({ color: '#ffd991', transparent: true, opacity: 0.85 });
    this._ownedMats.push(this._lanternMat);

    // 1. Cove boarding dock (1 merged Batch mesh)
    const dockGeo = buildCoveDockGeometry();
    this._ownedGeos.push(dockGeo);
    this.dockMesh = new T.Mesh(dockGeo, worldMat);
    this.dockMesh.name = 'LeisureCoveDock';
    this.dockMesh.castShadow = false;
    this.dockMesh.receiveShadow = true;
    this.root.add(this.dockMesh);

    // Dock lantern glow cube (1 tiny mesh, hidden in daylight)
    const glowGeo = new T.BoxGeometry(0.11, 0.14, 0.11);
    this._ownedGeos.push(glowGeo);
    const anc = LEISURE_ANCHORS['cove-dock'];
    this.dockLanternGlow = new T.Mesh(glowGeo, this._lanternMat);
    this.dockLanternGlow.position.set(-67.71, anc.dockY + 1.58, anc.z - 0.98);
    this.dockLanternGlow.castShadow = false;
    this.dockLanternGlow.visible = false;
    this.root.add(this.dockLanternGlow);

    // 2. North-Cove reed markers & wooden buoys (1 merged Batch mesh with wind sway)
    const reedGeo = buildReedMarkersGeometry();
    this._ownedGeos.push(reedGeo);
    this.reedsMesh = new T.Mesh(reedGeo, worldMat);
    this.reedsMesh.name = 'LeisureCoveReeds';
    this.reedsMesh.castShadow = false;
    this.reedsMesh.receiveShadow = false;
    this.root.add(this.reedsMesh);

    // 3. Handcrafted wooden rowboat group
    this.boatRoot = new T.Group();
    this.boatRoot.name = 'LeisureRowboat';
    this.root.add(this.boatRoot);

    const hullGeo = buildRowboatHullGeometry();
    this._ownedGeos.push(hullGeo);
    this.hullMesh = new T.Mesh(hullGeo, worldMat);
    this.hullMesh.name = 'LeisureRowboatHull';
    this.hullMesh.castShadow = false;
    this.hullMesh.receiveShadow = true;
    this.boatRoot.add(this.hullMesh);

    const bowGlowGeo = new T.BoxGeometry(0.08, 0.10, 0.08);
    this._ownedGeos.push(bowGlowGeo);
    this.boatLanternGlow = new T.Mesh(bowGlowGeo, this._lanternMat);
    this.boatLanternGlow.position.set(-0.08, 0.475, -1.24);
    this.boatLanternGlow.castShadow = false;
    this.boatLanternGlow.visible = false;
    this.boatRoot.add(this.boatLanternGlow);

    // 4. Articulated Port & Starboard Oars (share ONE BufferGeometry!)
    const oarGeo = buildOarGeometry();
    this._ownedGeos.push(oarGeo);

    this.oarLPivot = new T.Group();
    this.oarLPivot.position.set(-0.59, 0.34, -0.06);
    this.oarLMesh = new T.Mesh(oarGeo, worldMat);
    this.oarLMesh.rotation.y = Math.PI; // blade points to -X (port)
    this.oarLMesh.castShadow = false;
    this.oarLPivot.add(this.oarLMesh);
    this.boatRoot.add(this.oarLPivot);

    this.oarRPivot = new T.Group();
    this.oarRPivot.position.set(0.59, 0.34, -0.06);
    this.oarRMesh = new T.Mesh(oarGeo, worldMat);
    this.oarRMesh.castShadow = false;
    this.oarRPivot.add(this.oarRMesh);
    this.boatRoot.add(this.oarRPivot);

    // 5. Seated Rower silhouette (visible ONLY while actively boating)
    const look = leisureLook(this.park?.flight?.look,this.park?.flight?.style);
    this._rowerLook = look.key;
    const rowerGeo = buildSeatedRowerGeometry(look);
    this._ownedGeos.push(rowerGeo);
    this.rowerGroup = new T.Group();
    this.rowerGroup.position.set(0, 0.02, 0.08);
    this.rowerMesh = new T.Mesh(rowerGeo, worldMat);
    this.rowerMesh.castShadow = false;
    this.rowerGroup.add(this.rowerMesh);
    this.rowerGroup.visible = false;
    this.boatRoot.add(this.rowerGroup);
    // 手臂以桨柄为末端，肘部向船舷外弯，避免身体摆动时双手脱桨。
    const upper = new Batch(13307).tube(0, 0, 0, 0.064, 1, 0.052, '#ffffff', 8).geometry();
    const lower = new Batch(13308).tube(0, 0, 0, 0.054, 1, 0.040, '#ffffff', 8).geometry();
    const palm = new T.IcosahedronGeometry(0.052, 1);
    this._ownedGeos.push(upper, lower, palm);
    this._sleeveMat = new T.MeshLambertMaterial({color:look.coat});
    this._handMat = new T.MeshLambertMaterial({color:look.skin});
    this._ownedMats.push(this._sleeveMat, this._handMat);
    this._arms = [-1, 1].map(side => {
      const a = { side, pivot: side < 0 ? this.oarLPivot : this.oarRPivot,
        upper: new T.Mesh(upper, this._sleeveMat), lower: new T.Mesh(lower, this._sleeveMat),
        hand: new T.Mesh(palm, this._handMat), shoulder: new T.Vector3(), elbow: new T.Vector3() };
      this.rowerGroup.add(a.upper, a.lower, a.hand);
      return a;
    });

    // 6. Pre-allocated Water-Ripple Ring Pool (1 shared RingGeometry, 0 alloc/frame!)
    const rippleGeo = new T.RingGeometry(0.16, 0.23, 18);
    rippleGeo.rotateX(-Math.PI * 0.5);
    this._ownedGeos.push(rippleGeo);
    this._ripples = [];
    this._rippleCursor = 0;
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new T.MeshBasicMaterial({
        color: '#e5f3f7',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: T.DoubleSide
      });
      this._ownedMats.push(mat);
      const mesh = new T.Mesh(rippleGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.root.add(mesh);
      this._ripples.push({ mesh, mat, active: false, age: 0, life: 1.5, x: 0, z: 0, baseScale: 1 });
    }
  }

  _buildMetadata() {
    const anc = LEISURE_ANCHORS['cove-dock'];
    this._hits = [
      {
        action: { type: WATERCRAFT_ACTION_TYPES.BOARD, siteKey: 'cove-dock', label: '登舟泛湖' },
        point: new T.Vector3(anc.boardSpot.x, anc.boardSpot.y + 0.65, anc.boardSpot.z),
        r: 2.35
      },
      {
        action: { type: WATERCRAFT_ACTION_TYPES.BOARD, siteKey: 'cove-dock', label: '樱湾轻舟' },
        point: new T.Vector3(anc.boatMoored.x, anc.boatMoored.y + 0.55, anc.boatMoored.z),
        r: 2.15
      }
    ];
    this._blocks = [
      { x: -68.05, z: anc.z - 0.98, r: 0.28 } // dock lantern post
    ];
    this._dockLamp = {
      x: -67.71,
      y: anc.dockY + 1.58,
      z: anc.z - 0.98,
      intensity: 1.15,
      color: new T.Color('#ffc978'),
      flicker: 0.08,
      seed: 133.2,
      always: false
    };
    this._bowLamp = {
      x: anc.boatMoored.x,
      y: anc.boatMoored.y + 0.5,
      z: anc.boatMoored.z,
      intensity: 0.95,
      color: new T.Color('#ffd082'),
      flicker: 0.10,
      seed: 133.4,
      always: false
    };
    this._lamps = [this._dockLamp, this._bowLamp];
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
    if (this.dockLanternGlow) this.dockLanternGlow.visible = isDusk;
    if (this.boatLanternGlow) this.boatLanternGlow.visible = isDusk;
    // Update winter check when theme/season changes
    if (this.active && this.park?.season === 4) {
      this.dockAndExit({ preferDock: true, reason: 'winter-freeze' });
    }
  }

  setReducedMotion(flag) {
    this.reducedMotion = !!flag;
    if (this.park) this.park.dirty = true;
  }

  setSoundEnabled(flag) {
    this.soundEnabled = !!flag;
  }

  setAutoCruise(flag) {
    this.autoCruise = !!flag;
    if (this.active && this.autoCruise) {
      this._snapCruiseUToCurrentPos();
    }
    if (this.park) this.park.dirty = true;
    return this.autoCruise;
  }

  setRouteMode(mode) {
    const next = mode === 'free' ? 'free' : 'shore-loop';
    if (next === 'free' && next !== this.routeMode) this.autoCruise = false;
    this.routeMode = next;
    if (next === 'shore-loop' && this.active && this.z > -54.8) {
      // Gently steer/clamp back into north cove loop
      const cl = clampBoatPosition(
        this.park, this.x, this.z, this.x, -55.4, HALF_LENGTH, HALF_BEAM, this.yaw,
        { northCoveOnly: true }, this._clampOut
      );
      this.x = cl.x;
      this.z = cl.z;
    }
    if (this.park) this.park.dirty = true;
    return this.routeMode;
  }

  setInput(patch = {}) {
    if ('forward' in patch) this._extInput.forward = !!patch.forward;
    if ('backward' in patch) this._extInput.backward = !!patch.backward;
    if ('left' in patch) this._extInput.left = !!patch.left;
    if ('right' in patch) this._extInput.right = !!patch.right;
  }

  clearInput() {
    this._extInput.forward = false;
    this._extInput.backward = false;
    this._extInput.left = false;
    this._extInput.right = false;
  }

  orbitBy(dx = 0, dy = 0) {
    if (!this.active || this.disposed) return;
    this._camOrbitYaw = clamp(this._camOrbitYaw - dx * 0.0045, -1.35, 1.35);
    this._camOrbitPitch = clamp(this._camOrbitPitch + dy * 0.0032, 0.06, 0.62);
    if (this.park) this.park.dirty = true;
  }

  getPetWaitSpot() {
    return getLeisurePetWaitSpot('boat', this.park);
  }

  getStillStamp() {
    if (!this.active && !this.winterBlocked) return 'boat:0';
    return `boat:${this.active ? 1 : 0}:${this.x.toFixed(2)},${this.z.toFixed(2)},${this.yaw.toFixed(2)},${this._camOrbitYaw.toFixed(2)},${this.autoCruise ? 1 : 0}`;
  }

  // -------------------------------------------------------------------------
  // Lifecycle: Start Boating, 1-Click Dock & Exit, Unconditional ForceStop
  // -------------------------------------------------------------------------
  start(opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    if (opts.routeMode === 'free' || opts.routeMode === 'shore-loop') {
      this.routeMode = opts.routeMode;
    }
    if (typeof opts.autoCruise === 'boolean') {
      this.autoCruise = opts.autoCruise;
    }
    if (this.routeMode === 'free') this.autoCruise = false;
    this._emittedGuide.clear();
    if (typeof opts.reducedMotion === 'boolean') {
      this.reducedMotion = opts.reducedMotion;
    }
    if (typeof opts.soundEnabled === 'boolean') {
      this.soundEnabled = opts.soundEnabled;
    }

    const avail = getWaterAvailability(this.park, 'cove-dock');
    if (!avail.available) {
      this.winterBlocked = !!avail.isFrozen;
      this.active = false;
      this.state = avail.isFrozen ? 'winter-watch' : 'moored';
      // Move traveler smoothly to verified dry shore viewing spot (never onto ice!)
      const view = avail.fallbackSpot || LEISURE_ANCHORS['cove-dock'].winterView;
      const safe = findNearestSafeGround(this.park, view.x, view.z, 'cove-dock', this._safeOut);
      this._placeParkTraveler(safe.x, safe.y, safe.z, view.yaw ?? -Math.PI * 0.5, view.pitch ?? -0.09);
      this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
      this._notify(avail.reason || WINTER_BOAT_REASON, true);
      if (avail.isFrozen) {
        this._emitGuide('boat.winter-shore');
      }
      this._emitSafeSpot('cove-dock');
      if (this.park) this.park.dirty = true;
      return {
        ok: false,
        winterBlocked: this.winterBlocked,
        reason: avail.reason || WINTER_BOAT_REASON,
        fallbackSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: view.yaw ?? -Math.PI * 0.5, spotKey: safe.spotKey }
      };
    }

    this.winterBlocked = false;
    this.active = true;
    this.state = 'cruising';
    this.clearInput();
    this._simAccum = 0;
    this._camOrbitYaw = 0;
    this._camOrbitPitch = this._isCalmHorizon() ? 0.16 : 0.24;
    this._camInit = false;

    const moored = LEISURE_ANCHORS['cove-dock'].boatMoored;
    this.x = moored.x;
    this.z = moored.z;
    this.yaw = moored.yaw;
    this.vx = 0;
    this.vz = 0;
    this.yawVel = 0;
    this.speed = 0;
    this._cruiseU = 0;
    this._strokePhase = 0;
    this._prevStrokeSin = 0;

    // Hide standing traveler mesh & show seated rower (always restored on exit/forceStop!)
    const actorRoot = this.park?.flight?.actor?.root;
    if (actorRoot) {
      if (this._savedActorVis === null) this._savedActorVis = actorRoot.visible;
      actorRoot.visible = false;
    }
    const look = leisureLook(this.park?.flight?.look,this.park?.flight?.style);
    if (look.key !== this._rowerLook) {
      const old = this.rowerMesh.geometry;
      this.rowerMesh.geometry = buildSeatedRowerGeometry(look);
      this._ownedGeos[this._ownedGeos.indexOf(old)] = this.rowerMesh.geometry;
      old.dispose();
      this._sleeveMat.color.set(look.coat);
      this._handMat.color.set(look.skin);
      this._rowerLook = look.key;
    }
    this.rowerMesh.scale.set(look.scaleX,look.scaleY,1);
    this.rowerMesh.position.y=.20*(1-look.scaleY);
    this.rowerGroup.rotation.x = 0;
    this.rowerGroup.visible = true;
    this.root.visible = true;

    const simT = this.park?.time?.value ?? this._lastTime;
    this._sampleBuoyancyAndApply(simT, 1.0);
    // Clean resting launch oar pose (never swept backward across dock posts!)
    this.oarLPivot.rotation.set(0, 0.22, -0.10);
    this.oarRPivot.rotation.set(0, -0.22, 0.10);
    this._syncHands();
    this._syncParkTravelerToBoat();
    this._updateCamera(1.0);

    this._emitGuide('boat.cove-launch');
    if ((this.park?.light || 0) >= 3) this._emitGuide('boat.dusk-lantern');
    if (this.park?.weatherChoice === 3 || this.park?.weatherChoice === 5) this._emitGuide('boat.rain-ripples');
    this._emitSafeSpot('cove-dock');
    this._playAudio('water-lap', { speed: 0.35 });
    this._notify('已登舟离岸，WASD 轻划或开启环湾巡游');

    if (this.park) this.park.dirty = true;
    return {
      ok: true,
      winterBlocked: false,
      autoCruise: this.autoCruise,
      routeMode: this.routeMode,
      petWaitSpot: this.getPetWaitSpot()
    };
  }

  /**
   * 1-click calm dock/disembark ("一键靠岸"): moves traveler cleanly to nearest reachable
   * dry shore (or returns to cove-dock) and moors rowboat neatly.
   */
  dockAndExit(opts = {}) {
    if (this.disposed) return { ok: false, dismountSafe: true };
    const reason = opts.reason || 'manual';
    const preferDock = opts.preferDock !== false;
    const dockAnc = LEISURE_ANCHORS['cove-dock'];

    let targetX = dockAnc.safeGround.x;
    let targetZ = dockAnc.safeGround.z;
    let targetYaw = dockAnc.safeGround.yaw;
    let safeKey = 'cove-dock';

    if (!preferDock && this.active) {
      const distDock = Math.hypot(this.x - dockAnc.safeGround.x, this.z - dockAnc.safeGround.z);
      if (distDock > 9.0) {
        const near = findNearestSafeGround(this.park, this.x, this.z, 'cove-dock', this._safeOut);
        targetX = near.x;
        targetZ = near.z;
        targetYaw = near.yaw;
        safeKey = near.spotKey;
      }
    }

    const safe = findNearestSafeGround(this.park, targetX, targetZ, safeKey, this._safeOut);
    this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);

    const wasActive = this.active;
    this.active = false;
    this.state = reason === 'winter-freeze' ? 'winter-watch' : 'moored';
    if (reason === 'winter-freeze') this.winterBlocked = true;
    this.clearInput();
    this.vx = 0;
    this.vz = 0;
    this.yawVel = 0;
    this.speed = 0;
    this._camInit = false;

    this._restoreActorVisibility();
    this.rowerGroup.visible = false;
    this._clearRipples();
    this._applyMooredPose(this.park?.time?.value ?? this._lastTime);

    this._placeParkTraveler(safe.x, safe.y, safe.z, targetYaw, -0.06);
    this._emitSafeSpot(safe.spotKey);

    if (wasActive) {
      this._playAudio('dismount-step', { surface: 'wood' });
      if (reason === 'winter-freeze') {
        this._notify(WINTER_BOAT_REASON, true);
      } else if (reason === 'manual') {
        this._notify('已轻缓靠岸');
      }
      this.onExit?.({
        reason,
        dismountSafe: this.dismountSafe,
        safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: targetYaw, spotKey: safe.spotKey }
      });
    }

    if (this.park) this.park.dirty = true;
    return {
      ok: true,
      dismountSafe: this.dismountSafe,
      safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: targetYaw, spotKey: safe.spotKey }
    };
  }

  /**
   * Unconditional synchronous preemption (break-end / Esc / ModeHub switch / dispose).
   */
  forceStop(reason = 'break-end') {
    const wasActive = this.active || this.state === 'winter-watch';
    this.active = false;
    this.state = 'moored';
    this.clearInput();
    this.vx = 0;
    this.vz = 0;
    this.yawVel = 0;
    this.speed = 0;
    this._camInit = false;
    this._restoreActorVisibility();
    if (this.rowerGroup) this.rowerGroup.visible = false;
    this._clearRipples();

    if (wasActive && !this.disposed) {
      const safe = findNearestSafeGround(this.park, this.x, this.z, 'cove-dock', this._safeOut);
      this.dismountSafe = isSafeDryGround(this.park, safe.x, safe.z);
      this._placeParkTraveler(safe.x, safe.y, safe.z, safe.yaw, -0.05);
      this._emitSafeSpot(safe.spotKey);
      this._applyMooredPose(this.park?.time?.value ?? this._lastTime);
      this.onExit?.({
        reason,
        forced: true,
        dismountSafe: this.dismountSafe,
        safeSpot: { x: safe.x, y: safe.y, z: safe.z, yaw: safe.yaw, spotKey: safe.spotKey }
      });
    } else if (!this.disposed) {
      this._applyMooredPose(this.park?.time?.value ?? this._lastTime);
    }
    if (this.park) this.park.dirty = true;
    return { stopped: wasActive, reason, dismountSafe: this.dismountSafe };
  }

  // -------------------------------------------------------------------------
  // Per-Frame Update (Fixed 1/60s Buoyancy & Rowing + Distance Culling)
  // -------------------------------------------------------------------------
  update(t, dt) {
    if (this.disposed) return;
    // Fast-path: zero per-frame math or water sampling indoors when not actively boating (QA-133-03)
    if (!this.active && this.park && this.park.indoor) {
      if (this.root.visible) this.root.visible = false;
      return;
    }

    const simT = Number.isFinite(t) ? t : (this.park?.time?.value ?? 0);
    const clampedDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.10);
    this._lastTime = simT;

    // 1. Far-distance culling (0 draw calls & zero water sampling when far from Sakura Cove!)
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

    // Dusk lantern glow toggle
    const isDusk = (this.park?.light || 0) >= 3;
    if (this.dockLanternGlow) this.dockLanternGlow.visible = isDusk;
    if (this.boatLanternGlow) this.boatLanternGlow.visible = isDusk;

    // 2. Idle moored bobbing on shared sampleWaterSurface
    if (!this.active) {
      this._updateRipples(clampedDt);
      this._applyMooredPose(simT);
      return;
    }

    // 3. Winter ice guard mid-cruise -> automatic safe shore return!
    if (this.park?.season === 4) {
      this.dockAndExit({ preferDock: true, reason: 'winter-freeze' });
      return;
    }

    // 4. Fixed-timestep physics sub-stepping (1/60s)
    this._simAccum = Math.min(this._simAccum + clampedDt, 0.12);
    while (this._simAccum + 1e-9 >= FIXED_STEP) {
      this._stepPhysics(simT, FIXED_STEP);
      this._simAccum -= FIXED_STEP;
    }
    this._syncHands();

    // 5. Update expanding water-ripple rings, boat lantern, traveler proxy, & trailing camera
    this._updateRipples(clampedDt);
    this._bowLamp.x = this.x + Math.sin(this.yaw) * 1.24;
    this._bowLamp.y = this.y + 0.5;
    this._bowLamp.z = this.z - Math.cos(this.yaw) * 1.24;
    this._syncParkTravelerToBoat();
    this._updateCamera(clampedDt);

    // Calm field-guide checks
    if (isDusk) this._emitGuide('boat.dusk-lantern');
    if (this.park?.weatherChoice === 3 || this.park?.weatherChoice === 5) this._emitGuide('boat.rain-ripples');
    if (this.speed >= 0.72 && (this.park?.weatherChoice || 0) <= 1) this._emitGuide('boat.mirror-glide');
    if (this._distanceMeters >= 20.0) this._emitGuide('boat.reed-loop');
  }

  _stepPhysics(simT, dt) {
    const keys = this.park?.keys;
    const keyFwd = !!(keys && (keys.has('KeyW') || keys.has('ArrowUp')));
    const keyBack = !!(keys && (keys.has('KeyS') || keys.has('ArrowDown')));
    const keyLeft = !!(keys && (keys.has('KeyA') || keys.has('ArrowLeft')));
    const keyRight = !!(keys && (keys.has('KeyD') || keys.has('ArrowRight')));

    const manualFwd = (keyFwd || this._extInput.forward ? 1 : 0) - (keyBack || this._extInput.backward ? 1 : 0);
    const manualSteer = (keyRight || this._extInput.right ? 1 : 0) - (keyLeft || this._extInput.left ? 1 : 0);

    let throttle = manualFwd;
    let steer = manualSteer;

    // Manual input overrides autoCruise steering smoothly; otherwise pure-pursuit glides along reed loop!
    if (this.autoCruise && (manualFwd || manualSteer)) this.autoCruise = false;
    if (this.autoCruise) {
      // 以船所在的弧段为基准瞄准前方，避免低速时目标点仍向前跑，导致船反复顶岸。
      this._snapCruiseUToCurrentPos();
      const target = cruisePoint(this._cruiseU + 0.105, this._loopSample);
      const desiredYaw = Math.atan2(target.x - this.x, this.z - target.z);
      const errYaw = deltaAngle(this.yaw, desiredYaw);
      steer = clamp(errYaw * 2.85 - this.yawVel * 0.22, -1, 1);
      // 弯道先收桨，待船头对准下一段再发力。
      const turn = Math.max(0, Math.cos(errYaw * 1.3));
      throttle = 0.48 * turn * turn;
    }

    const activeRowing = Math.abs(throttle) > 0.04 || Math.abs(steer) > 0.06;
    const fwdX = Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    // Oar stroke cycle & dip-synchronized propulsion impulse
    let strokeDrive = 0;
    if (activeRowing) {
      const strokeRate = throttle !== 0 ? 2.55 : 2.05;
      const dirSign = throttle < 0 ? -1 : 1;
      this._strokePhase = (this._strokePhase + dt * strokeRate * dirSign + Math.PI * 20) % (Math.PI * 2);
      const sNow = Math.sin(this._strokePhase);
      const inWaterDip = sNow > 0.05;
      strokeDrive = inWaterDip ? (0.55 + 1.05 * sNow) : 0.22;

      // Trigger splash ripple + oar-dip sound right as blades enter water!
      if (this._prevStrokeSin <= 0.15 && sNow > 0.15) {
        this._strokeCount++;
        this._spawnOarRipples(simT, steer);
        this._playAudio('oar-dip', { speed: clamp(this.speed / 2.6, 0.25, 1.0) });
      }
      this._prevStrokeSin = sNow;
    } else {
      // Smoothly return oars toward resting feathered angle
      const toRest = deltaAngle(this._strokePhase, 0);
      this._strokePhase += toRest * Math.min(1, dt * 4.5);
      this._prevStrokeSin = Math.sin(this._strokePhase);
    }

    // Apply oar thrust + gentle yaw torque
    const thrustAcc = throttle * (throttle > 0 ? 3.45 : 1.95) * strokeDrive;
    this.vx += fwdX * thrustAcc * dt;
    this.vz += fwdZ * thrustAcc * dt;

    const turnTorque = steer * (1.55 + (activeRowing ? 0.55 : 0));
    this.yawVel += turnTorque * dt;

    // Natural hydrodynamic drag (linear + quadratic water resistance + lateral keel damping)
    const fwdSpeed = this.vx * fwdX + this.vz * fwdZ;
    const rightX = Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);
    const latSpeed = this.vx * rightX + this.vz * rightZ;

    const dampedFwd = fwdSpeed * Math.exp(-dt * (0.82 + Math.abs(fwdSpeed) * 0.26));
    const dampedLat = latSpeed * Math.exp(-dt * 4.8);
    const maxFwd = 2.65;
    const clampedFwd = clamp(dampedFwd, -1.35, maxFwd);

    this.vx = fwdX * clampedFwd + rightX * dampedLat;
    this.vz = fwdZ * clampedFwd + rightZ * dampedLat;
    this.yawVel *= Math.exp(-dt * 3.6);
    this.yaw = wrapAngle(this.yaw + this.yawVel * dt);

    // Advance & strictly clamp against shore, docks, piers, skiff, and bridge piers!
    const prevX = this.x, prevZ = this.z;
    const nextX = prevX + this.vx * dt;
    const nextZ = prevZ + this.vz * dt;
    const cl = clampBoatPosition(
      this.park, prevX, prevZ, nextX, nextZ, HALF_LENGTH, HALF_BEAM, this.yaw,
      { northCoveOnly: this.routeMode === 'shore-loop' },
      this._clampOut
    );

    this.x = cl.x;
    this.z = cl.z;
    this.shoreClearance = cl.shoreClearance;
    this.underBridge = cl.underBridge;
    this.bridgeClearance = cl.bridgeClearance;

    if (cl.collided) {
      // Damp velocity gently on shore/dock/pier contact so boat never wedges or bounces wildly
      this.vx *= 0.45;
      this.vz *= 0.45;
      if (simT - this._lastNoticeAt > 3.8) {
        this._lastNoticeAt = simT;
        const msg = cl.reason === 'bridge' || cl.reason === 'bridge-pier'
          ? '前方为樱湾朱桥，已轻缓避让'
          : '已贴近湖岸浅水区，请轻转向或一键靠岸';
        this._notify(msg);
      }
    }

    const stepDist = Math.hypot(this.x - prevX, this.z - prevZ);
    this._distanceMeters += stepDist;
    this.speed = dt > 1e-5 ? stepDist / dt : 0;

    // Gentle bow water-lap cue while gliding
    if (this.speed > 0.7 && simT - this._lastLapAudioAt > 2.4) {
      this._lastLapAudioAt = simT;
      this._playAudio('water-lap', { speed: clamp(this.speed / 2.6, 0.2, 1) });
    }

    // 4-point buoyancy on shared sampleWaterSurface + oar & rower articulation
    this._sampleBuoyancyAndApply(simT, Math.min(1, dt * 8.5), throttle, steer);
    this._animateOarsAndRower(throttle, steer, dt);
  }

  _sampleBuoyancyAndApply(simT, lerpK, throttle = 0, steer = 0) {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);

    const sBow = sampleWaterSurface(this.park, this.x + fwdX * 1.18, this.z + fwdZ * 1.18, simT, this._buoyBow);
    const sStern = sampleWaterSurface(this.park, this.x - fwdX * 1.18, this.z - fwdZ * 1.18, simT, this._buoyStern);
    const sPort = sampleWaterSurface(this.park, this.x - rightX * 0.52, this.z - rightZ * 0.52, simT, this._buoyPort);
    const sStar = sampleWaterSurface(this.park, this.x + rightX * 0.52, this.z + rightZ * 0.52, simT, this._buoyStar);

    const yBow = sBow.inWater ? sBow.waterY : lakeY;
    const yStern = sStern.inWater ? sStern.waterY : lakeY;
    const yPort = sPort.inWater ? sPort.waterY : lakeY;
    const yStar = sStar.inWater ? sStar.waterY : lakeY;

    const avgY = (yBow + yStern + yPort + yStar) * 0.25;
    this.waterY = avgY;
    this.baseWaterY = sBow.inWater ? sBow.baseWaterY : lakeY;
    this.depth = Math.min(sBow.depth || 1.0, sStern.depth || 1.0);

    const calmMul = this._isCalmHorizon() ? 0.22 : 1.0;
    const wavePitch = Math.atan2(yBow - yStern, 2.36);
    const thrustPitch = throttle * 0.018;
    const waveRoll = Math.atan2(yPort - yStar, 1.04);
    const turnRoll = -steer * 0.026 * clamp(this.speed / 1.8, 0.2, 1.0);

    const targetPitch = clamp((wavePitch + thrustPitch) * calmMul, -MAX_PITCH, MAX_PITCH);
    const targetRoll = clamp((waveRoll + turnRoll) * calmMul, -MAX_ROLL, MAX_ROLL);

    this.y = mix(this.y, avgY + 0.02, lerpK);
    this.pitch = clamp(mix(this.pitch, targetPitch, lerpK), -MAX_PITCH, MAX_PITCH);
    this.roll = clamp(mix(this.roll, targetRoll, lerpK), -MAX_ROLL, MAX_ROLL);

    this.boatRoot.position.set(this.x, this.y, this.z);
    // Boat local -Z is forward (yaw = 0 faces -Z; rotating by -yaw around Y aligns local -Z with (sin(yaw), -cos(yaw)))
    this.boatRoot.rotation.order = 'YXZ';
    this.boatRoot.rotation.y = -this.yaw;
    this.boatRoot.rotation.x = this.pitch;
    this.boatRoot.rotation.z = this.roll;
  }

  _syncHands() {
    const lean = -this.rowerGroup.rotation.x;
    for (const a of this._arms) {
      a.shoulder.set(a.side*.16*this.rowerMesh.scale.x,.2+.35*this.rowerMesh.scale.y,.055);
      const grip = a.hand.position.set(-a.side * 0.391, 0, 0).applyQuaternion(a.pivot.quaternion)
        .add(a.pivot.position).sub(this.rowerGroup.position);
      const y = grip.y;
      grip.y = y * Math.cos(lean) - grip.z * Math.sin(lean);
      grip.z = y * Math.sin(lean) + grip.z * Math.cos(lean);
      const bend = Math.sqrt(Math.max(0, 0.237 ** 2 - a.shoulder.distanceToSquared(grip) * 0.25));
      a.elbow.lerpVectors(a.shoulder, grip, 0.5);
      a.elbow.x += a.side * bend * 0.78;
      a.elbow.y -= bend * 0.48;
      a.elbow.z += bend * 0.38;
      poseSleeve(a.upper, a.shoulder, a.elbow);
      poseSleeve(a.lower, a.elbow, grip);
    }
  }

  _animateOarsAndRower(throttle, steer, dt) {
    const active = Math.abs(throttle) > 0.04 || Math.abs(steer) > 0.06 || this.autoCruise;
    if (!active) {
      const k = Math.min(1, dt * 5.0);
      this.oarLPivot.rotation.y = mix(this.oarLPivot.rotation.y, 0.22, k);
      this.oarLPivot.rotation.z = mix(this.oarLPivot.rotation.z, -0.10, k);
      this.oarRPivot.rotation.y = mix(this.oarRPivot.rotation.y, -0.22, k);
      this.oarRPivot.rotation.z = mix(this.oarRPivot.rotation.z, 0.10, k);
      this.rowerGroup.rotation.x = mix(this.rowerGroup.rotation.x, 0, k);
      return;
    }

    const sweep = Math.cos(this._strokePhase);
    const dip = Math.sin(this._strokePhase);
    const dipNorm = clamp(dip * 0.5 + 0.5, 0, 1);
    const leftGain = clamp(1.0 + steer * 0.45, 0.35, 1.35);
    const rightGain = clamp(1.0 - steer * 0.45, 0.35, 1.35);

    // Real rowing stroke: catch forward (-Z), dip down into water, pull aft (+Z), feather clear!
    this.oarLPivot.rotation.y = -sweep * 0.52 * leftGain;
    this.oarLPivot.rotation.z = mix(-0.14, 0.26, dipNorm) * leftGain;

    this.oarRPivot.rotation.y = sweep * 0.52 * rightGain;
    this.oarRPivot.rotation.z = mix(0.14, -0.26, dipNorm) * rightGain;

    // Gentle rower torso lean synchronized with catch & pull
    this.rowerGroup.rotation.x = -sweep * 0.14;
  }

  _applyMooredPose(simT) {
    const moored = LEISURE_ANCHORS['cove-dock'].boatMoored;
    this.x = moored.x;
    this.z = moored.z;
    this.yaw = moored.yaw;
    this._sampleBuoyancyAndApply(simT, 1.0, 0, 0);
    // Rest oars neatly feathered clear of dock posts & water surface (QA-133-05)
    this.oarLPivot.rotation.set(0, 0.24, -0.10);
    this.oarRPivot.rotation.set(0, -0.24, 0.10);
    this._bowLamp.x = this.x + Math.sin(this.yaw) * 1.24;
    this._bowLamp.y = this.y + 0.5;
    this._bowLamp.z = this.z - Math.cos(this.yaw) * 1.24;
  }

  _spawnOarRipples(simT, steer) {
    const rightX = Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);
    const fwdX = Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    // Port & Starboard oar blade water-entry world coordinates
    const lx = this.x - rightX * 1.85 - fwdX * 0.12;
    const lz = this.z - rightZ * 1.85 - fwdZ * 0.12;
    const rx = this.x + rightX * 1.85 - fwdX * 0.12;
    const rz = this.z + rightZ * 1.85 - fwdZ * 0.12;

    if (steer > -0.65) {
      this._activateRipple(lx, lz, 1.0);
      this.park?.water?.addWake?.(lx, lz, 0.55);
      this.park?.pushRipple?.(lx, lz, 0.52);
    }
    if (steer < 0.65) {
      this._activateRipple(rx, rz, 1.0);
      this.park?.water?.addWake?.(rx, rz, 0.55);
      this.park?.pushRipple?.(rx, rz, 0.52);
    }
  }

  _activateRipple(x, z, baseScale) {
    const slot = this._ripples[this._rippleCursor];
    this._rippleCursor = (this._rippleCursor + 1) % RIPPLE_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.life = 1.55;
    slot.x = x;
    slot.z = z;
    slot.baseScale = baseScale;
    slot.mesh.position.set(x, this.waterY + 0.025, z);
    slot.mesh.scale.setScalar(0.55 * baseScale);
    slot.mat.opacity = 0.48;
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
      const sc = (0.55 + p * 3.1) * r.baseScale;
      r.mesh.position.y = this.waterY + 0.025;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - p) * (1 - p) * 0.44;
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

  _updateCamera(dt) {
    const cam = this.park?.camera;
    if (!cam) return;

    // Gentle auto-recenter of orbit yaw while rowing forward
    if (this.speed > 0.35 && Math.abs(this._camOrbitYaw) > 0.005) {
      this._camOrbitYaw *= Math.exp(-dt * 1.1);
    }

    const calm = this._isCalmHorizon();
    const viewYaw = this.yaw + this._camOrbitYaw;
    const backX = -Math.sin(viewYaw);
    const backZ = Math.cos(viewYaw);
    const dist = calm ? 4.55 : 4.35;

    // Lock vertical base to baseWaterY under calm/reduced-motion for zero vertical horizon bob!
    const refY = calm ? this.baseWaterY : this.y;
    let camX = this.x + backX * dist;
    let camZ = this.z + backZ * dist;
    let camY = refY + (calm ? 1.85 : (1.55 + Math.sin(this._camOrbitPitch) * 2.4));

    // Terrain & bridge-deck clearance clamp so camera never clips into shore banks or Sakura Arch Bridge
    const groundAtCam = sampleGroundHeight(this.park, camX, camZ);
    if (Number.isFinite(groundAtCam) && camY < groundAtCam + 0.65) {
      camY = groundAtCam + 0.65;
    }
    // 巡游始终在桥北，镜头从桥栏上沿越过。自由穿桥时才降低至桥洞。
    const bridgeDist = Math.abs(camZ - WATER_COVE.bridgeZ);
    if (this.routeMode === 'shore-loop') {
      camY += 1.65 * clamp((5.4 - bridgeDist) / 3.1, 0, 1);
    } else if (this.underBridge || bridgeDist < WATER_COVE.bridgeHalfZ + 1.4) {
      camY = Math.min(camY, lakeY + 0.92);
    }

    const lookX = this.x + Math.sin(this.yaw) * 2.2;
    const lookZ = this.z - Math.cos(this.yaw) * 2.2;
    const lookY = refY + (calm ? 0.62 : 0.68);

    const smoothK = this._camInit ? Math.min(1, dt * (calm ? 5.0 : 6.8)) : 1.0;
    this._camInit = true;
    this._camPos.x = mix(this._camPos.x, camX, smoothK);
    this._camPos.y = mix(this._camPos.y, camY, smoothK);
    this._camPos.z = mix(this._camPos.z, camZ, smoothK);
    // Hard post-smooth ceiling clamp under Sakura Arch Bridge (0-frame bridge-deck clipping!)
    if (this.routeMode === 'free' && (this.underBridge || Math.abs(this._camPos.z - WATER_COVE.bridgeZ) < WATER_COVE.bridgeHalfZ + 0.9)) {
      this._camPos.y = Math.min(this._camPos.y, lakeY + 0.92);
    }
    this._camTarget.x = mix(this._camTarget.x, lookX, smoothK);
    this._camTarget.y = mix(this._camTarget.y, lookY, smoothK);
    this._camTarget.z = mix(this._camTarget.z, lookZ, smoothK);

    // Strictly level horizon (roll = 0!)
    cam.up.set(0, 1, 0);
    cam.position.copy(this._camPos);
    cam.lookAt(this._camTarget);
  }

  _syncParkTravelerToBoat() {
    if (!this.park) return;
    this.park.x = this.x;
    this.park.z = this.z;
    this.park.y = this.y + 1.05;
    this.park.yaw = this.yaw;
    this.park.pitch = 0;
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

  _snapCruiseUToCurrentPos() {
    let bestU = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < LOOP_PROBES.length; i++) {
      const u = i / LOOP_PROBES.length;
      const pt = LOOP_PROBES[i];
      const d2 = (pt.x - this.x) * (pt.x - this.x) + (pt.z - this.z) * (pt.z - this.z);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestU = u;
      }
    }
    this._cruiseU = bestU;
  }

  _isCalmHorizon() {
    return this.reducedMotion || !!this.park?.soft;
  }

  _notify(text, important = false) {
    if (this.onNotice && text) this.onNotice(text, { source: 'watercraft', important });
  }

  _playAudio(kind, opts = {}) {
    if (!this.soundEnabled || !this.onAudio) return;
    this.onAudio(kind, opts);
  }

  _emitGuide(entryKey) {
    if (!this.onFieldGuide || this._emittedGuide.has(entryKey)) return;
    this._emittedGuide.add(entryKey);
    this.onFieldGuide({
      kind: 'boat',
      entryKey,
      season: seasonKeyFromIndex(this.park?.season ?? 1),
      region: 'cove'
    });
  }

  _emitSafeSpot(spotKey) {
    if (this.onSafeSpot && spotKey) this.onSafeSpot(spotKey);
  }

  // -------------------------------------------------------------------------
  // QA Telemetry & 0-Leak Disposal
  // -------------------------------------------------------------------------
  getBoatMetrics() {
    let activeRipples = 0;
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      if (this._ripples[i].active) activeRipples++;
    }
    return {
      active: this.active,
      state: this.state,
      pos: { x: this.x, y: this.y, z: this.z },
      yaw: this.yaw,
      pitch: this.pitch,
      roll: this.roll,
      speed: this.speed,
      waterY: this.waterY,
      baseWaterY: this.baseWaterY,
      depth: this.depth,
      shoreClearance: this.shoreClearance,
      underBridge: this.underBridge,
      bridgeClearance: this.bridgeClearance,
      rippleCount: activeRipples,
      winterBlocked: this.winterBlocked,
      dismountSafe: this.dismountSafe,
      autoCruise: this.autoCruise,
      routeMode: this.routeMode,
      reducedMotion: this._isCalmHorizon(),
      strokeCount: this._strokeCount,
      distanceMeters: this._distanceMeters,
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
