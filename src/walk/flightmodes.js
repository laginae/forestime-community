// SPDX-License-Identifier: MPL-2.0
import {sanctuaryZ,track as valleyTrack} from './atlas.js';
import { cloudChain, chainIslets, wetlandLift } from './outeranchors.js';
// Forestime v1.27 5-Mode Flight Controller & 7 Signature Flight Maneuvers.
// Pure-JS math core (works directly in pure Node tests with zero DOM/Three imports)
// plus lazy Three.js visual builders invoked via syncVisuals(t, dt, park, THREE).

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const follow = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
const turn = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));

// 折返只限制朝外的速度。北侧两翼接近山脊时逐渐放慢，越过分界线的
// 单步若落在峡口之外，保留 X 位移，绝不把旅人从外翼拖进中央林径。
function edgeSpeed(room) {return Math.max(0,room*2.25);}
function flightEdge(x,z,vx,vz,dt,worldLength,out){
  const minZ=-Math.max(235,worldLength+1);
  const ovx=vx,ovz=vz;
  if(vx>0)vx=Math.min(vx,edgeSpeed(185-x));
  else if(vx<0)vx=Math.max(vx,-edgeSpeed(185+x));
  if(vz>0)vz=Math.min(vz,edgeSpeed(120-z));
  else if(vz<0){
    vz=Math.max(vz,-edgeSpeed(z-minZ));
    if(z>=-235&&z< -213){
      const side=Math.abs(x-valleyTrack(-z));
      // 入口两侧保留六米斜坡。正对通道的行进和沿边界的切向速度不变。
      if(side>46)vz=Math.max(vz,-edgeSpeed(z+235+Math.max(0,52-side)*2.8));
    }
  }
  let nz=clamp(z+vz*dt,minZ,120);
  if(nz< -235){
    const centre=valleyTrack(-nz);
    const delta=x-centre;
    if(Math.abs(delta+vx*dt)>52&&(z>=-235||Math.abs(delta)>52)){
      // 沿旧坐标轴滑动，避免弯曲的中心线反向推走旅人。
      nz=Math.min(z,-235);vz=0;
      if(z< -235&&(x-valleyTrack(-z))*vx>0)vx=0;
    }else if(delta*vx>0){
      vx=Math.sign(vx)*Math.min(Math.abs(vx),edgeSpeed(52-Math.abs(delta)));
    }
  }
  out.nearEdge=(Math.abs(vx-ovx)>0.35||Math.abs(vz-ovz)>0.35);
  out.x=clamp(x+vx*dt,-185,185);out.z=nz;out.vx=vx;out.vz=vz;
}

export const FLIGHT_MODE_IDS = Object.freeze(['free', 'glide', 'wind', 'sword', 'cruise']);

export const FLIGHT_MODES = Object.freeze([
  Object.freeze({ id: 'free',   label: '自由', fullName: '自由飞行', desc: '全向 6-DoF 飞行与稳态悬停' }),
  Object.freeze({ id: 'glide',  label: '滑翔', fullName: '滑翔飞行', desc: '势能换速、展翼滑翔与轻柔压弯' }),
  Object.freeze({ id: 'wind',   label: '御风', fullName: '御风飞行', desc: '山谷清风漂移与可见上升暖气流柱' }),
  Object.freeze({ id: 'sword',  label: '御剑', fullName: '御剑飞行', desc: '青玉流金飞剑凝于足下，踏云刻弯' }),
  Object.freeze({ id: 'cruise', label: '巡游', fullName: '自动巡游', desc: '免操作巡览山谷与云岛，按键即接管' })
]);

// Visible rising golden-teal thermal updraft columns spanning valley ridges, sky-island approaches & v1.28 open-world regions
export const THERMAL_COLUMNS = Object.freeze([
  Object.freeze({ id: 'th_entry',     name: '谷口暖风柱',   x:   25.0, z: sanctuaryZ(-7.8), radius: 7.5, baseY: 0,  topY: 34.0, lift: 6.2 }),
  Object.freeze({ id: 'th_meadow',    name: '花海暖风柱',   x:   24.5, z: sanctuaryZ(-29.5,'meadow'), radius: 8.2, baseY: 0,  topY: 36.5, lift: 6.6 }),
  Object.freeze({ id: 'th_mirror',    name: '水镜西谷风柱', x:  -27.5, z: sanctuaryZ(-34.0), radius: 7.8, baseY: 0,  topY: 33.5, lift: 5.8 }),
  Object.freeze({ id: 'th_cliff',     name: '云崖凌空风柱', x:   23.5, z: sanctuaryZ(-84.0), radius: 8.8, baseY: 1,  topY: 44.5, lift: 7.2 }),
  Object.freeze({ id: 'th_worldtree', name: '古木圣域风柱', x:  -26.0, z: sanctuaryZ(-98.0), radius: 8.5, baseY: 1,  topY: 42.0, lift: 6.5 }),
  Object.freeze({ id: 'th_hotspring', name: '雪峰暖流风柱', x:   44.0, z: -146.0, radius: 9.0, baseY: 8,  topY: 50.0, lift: 7.4 }),
  Object.freeze({ id: 'th_coast',     name: '海湾信风气旋', x:  120.0, z:   42.0, radius: 9.5, baseY: 0,  topY: 44.0, lift: 7.0 }),
  Object.freeze({ id: 'th_wetland',   name: '荷塘夏夜风柱', ...wetlandLift }),
  Object.freeze({ id: 'th_ruins',     name: '古塔峡谷风柱', x:  -82.0, z: -146.0, radius: 9.0, baseY: 6,  topY: 50.0, lift: 7.4 })
]);

// Scenic auto-cruise waypoints looping calmly over valley, waterfall, mirror pool, worldtree & sky islands
const CRUISE_LOOP = Object.freeze([
  { x:   2.0, y: 20.5, z:  -12.0 },
  { x:  18.5, y: 21.5, z:  -24.0 },
  { x:  26.0, y: 27.0, z:  -46.0 },
  { x:  11.5, y: 49.0, z:  -59.0 }, // Clear above & outside Skybridge cloud palace
  { x:  18.0, y: 33.0, z:  -90.0 }, // Cliff bell overlook
  { x: -22.0, y: 34.0, z: -106.0 }, // WorldTree sanctuary clear outside canopy
  { x: -28.0, y: 23.0, z:  -62.0 }, // Lake & Grotto ridge
  { x: -32.0, y: 20.5, z:  -31.0 }, // Mirror pool
  { x: -17.5, y: 38.5, z:  -37.5 }, // Clear above & outside Sky island
  { x:  -4.0, y: 20.0, z:  -16.0 }
].map(p=>({...p,z:sanctuaryZ(p.z)})));

// Outer open-world scenic cruise waypoints touring all 10 regions while clearing landmarks & towers
export const OUTER_CRUISE_LOOP = Object.freeze([
  { x:  -16.0, y: 21.0, z:    8.0 }, // South valley rim
  { x:  -56.0, y: 22.0, z:  -28.0 }, // Sakura lake & bridge
  { x:  -96.0, y: 40.0, z:  -76.0 }, // Cloudchain & deep cavern overlook (clear above/outside satellites)
  { x: -116.0, y: 31.0, z: -146.0 }, // Ruins tower & arch vista
  { x:   10.0, y: 36.0, z: -176.0 }, // North snow ridge
  { x:   88.0, y: 31.0, z: -142.0 }, // HotSpring snow peak & bamboo vista
  { x:  112.0, y: 23.0, z:  -60.0 }, // Bamboo spring & autumn ridge
  { x:  152.0, y: 22.0, z:   20.0 }, // Coast lighthouse & sunset pier
  { x:   52.0, y: 21.5, z:   78.0 }, // South bay toward wetland
  { x:  -46.0, y: 19.5, z:   54.0 }  // Wetland lotus pond
]);

// Cylindrical avoidance volumes for auto-cruise (0 collisions over 1,000+ steps)
const CRUISE_AVOID_CYLINDERS = Object.freeze([
  Object.freeze({ id: 'skybridge',     x:   24.0, z: sanctuaryZ(-66.0), r: 12.6, minY: 32.0, maxY: 47.6 }),
  Object.freeze({ id: 'skyisland',     x:   -4.5, z: sanctuaryZ(-42.0), r: 11.6, minY: 21.5, maxY: 37.6 }),
  Object.freeze({ id: 'cloudchain',    x: cloudChain.x, z: cloudChain.z, r: 10.6, minY: 28.5, maxY: 41.5 }),
  Object.freeze({ id: 'cloudchain_s1', x: chainIslets[0].x, z: chainIslets[0].z, r:  6.2, minY: 29.0, maxY: 41.0 }),
  Object.freeze({ id: 'cloudchain_s2', x: chainIslets[1].x, z: chainIslets[1].z, r:  5.8, minY: 25.0, maxY: 37.0 }),
  Object.freeze({ id: 'deepcavern',    x:  -74.0, z:  -92.0, r: 12.0, minY:  0.0, maxY: 13.5 }),
  Object.freeze({ id: 'worldtree',     x:  -38.0, z: sanctuaryZ(-112.0), r: 13.6, minY:  0.0, maxY: 34.2 }),
  Object.freeze({ id: 'windmill',      x:   37.5, z: sanctuaryZ(-39.8,'meadow'), r:  6.5, minY:  0.0, maxY: 17.5 }),
  Object.freeze({ id: 'cliffgate',     x:   37.0, z: sanctuaryZ(-92.0), r:  9.2, minY:  0.0, maxY: 21.2 }),
  Object.freeze({ id: 'lighthouse',    x:  132.0, z:   17.5, r:  6.2, minY:  0.0, maxY: 22.5 }),
  Object.freeze({ id: 'ruinstower',    x:  -96.0, z: -164.0, r:  6.8, minY:  8.0, maxY: 26.0 })
]);

const SKY_MIN = -2.0;
const SKY_MAX = 68.0;

const _windOut = { wx: 0, wz: 0, strength: 0 };
const _thermOut = { lift: 0, influence: 0, column: null };

function ambientWindVector(x, z, time, out = null) {
  const ang = 0.45 + 0.35 * Math.sin(time * 0.14 + z * 0.015) + 0.22 * Math.cos(x * 0.02);
  const strength = 2.6 + 0.85 * Math.sin(time * 0.32 + x * 0.03);
  const res = out || {};
  res.wx = Math.cos(ang) * strength;
  res.wz = Math.sin(ang) * strength;
  res.strength = strength;
  return res;
}

function sampleThermalLift(x, y, z, out = null) {
  let lift = 0;
  let nearest = null;
  let bestInfluence = 0;
  for (let i = 0; i < THERMAL_COLUMNS.length; i++) {
    const col = THERMAL_COLUMNS[i];
    if (y < col.baseY - 2 || y > col.topY + 4) continue;
    const d = Math.hypot(x - col.x, z - col.z);
    if (d >= col.radius) continue;
    const radial = 1 - smooth(col.radius * 0.25, col.radius, d);
    const heightFade = 1 - smooth(col.topY - 5, col.topY + 3, y);
    const inf = radial * heightFade;
    if (inf > bestInfluence) {
      bestInfluence = inf;
      nearest = col;
    }
    lift += col.lift * inf;
  }
  const res = out || {};
  res.lift = lift;
  res.influence = bestInfluence;
  res.column = nearest;
  return res;
}

function disposeThreeObject(obj) {
  if (!obj) return;
  obj.traverse?.(node => {
    if (node.geometry) node.geometry.dispose?.();
    if (node.material) {
      if (Array.isArray(node.material)) node.material.forEach(m => m?.dispose?.());
      else node.material.dispose?.();
    }
  });
  obj.removeFromParent?.();
}

export class FlightModeController {
  constructor(park = null, THREE = null) {
    this.park = park;
    this._T = THREE || park?._THREE || park?.flight?._THREE || null;
    this.mode = 'free';
    this.previousManualMode = 'free';
    this.cruiseIndex = 0;
    this.cruiseSign = 1;
    this.cruiseRoute = 'auto';
    this._activeCruiseRoute = 'valley';

    // Flight energy & maneuver state
    this.glideEnergy = 11.0;
    this.cliffLeapTimer = 0;
    this.canopyTimer = 0;
    this.waterSkimCooldown = 0;
    this.canopyBurstCooldown = 0;
    this.cloudVeilAlpha = 0;
    this.prevCloudBand = 0; // -1 below, 0 inside, +1 above
    this.divePullUpStrength = 0;
    this.fovDelta = 0;
    this.companionBirds = 0;
    this.thermalInfluence = 0;
    this.activeThermalId = null;
    this.landingReticle = { visible: false, valid: false, x: 0, y: 0, z: 0, radius: 1.4, flare: 0 };
    this._wakeBuf = { x: 0, z: 0, strength: 0, kind: 'skim' };
    this._kin = { vx: 0.0, vy: 0.0, vz: 0.0, yaw: 0.0, pitch: 0.0, alt: 0.0 };
    this._substep = {};

    // Last maneuver snapshot
    this.lastManeuver = {
      cliffLeap: 0,
      canopyWeave: 0,
      waterSkim: 0,
      cloudPierce: 0,
      divePullUp: 0,
      companionBirds: 0,
      landingReticle: this.landingReticle
    };

    // Lazy Three.js visuals (owned and disposed cleanly by this controller)
    this._visualRoot = null;
    this._swordGroup = null;
    this._swordRibbon = null;
    this._ribbonTrail = [];
    this._ribbonPool = [];
    this._thermalGroup = null;
    this._thermalRibbons = [];
    this._reticleGroup = null;
    this._reticleRing = null;
    this._reticleInner = null;
    this._cloudVeil = null;
    this._tmpFwd = null;
  }

  resetTransient() {
    this.cloudVeilAlpha = 0;
    this.prevCloudBand = -1;
    this.divePullUpStrength = 0;
    this.fovDelta = 0;
    this.cliffLeapTimer = 0;
    this.canopyTimer = 0;
    this.thermalInfluence = 0;
    this.activeThermalId = null;
    this.companionBirds = 0;
    this.landingReticle = { visible: false, valid: false, x: 0, y: 0, z: 0, radius: 1.4, flare: 0 };
    this._ribbonTrail.length = 0;
    if (this._swordGroup) this._swordGroup.visible = false;
    if (this._swordRibbon) this._swordRibbon.mesh.visible = false;
    if (this._thermalGroup) this._thermalGroup.visible = false;
    if (this._reticleGroup) this._reticleGroup.visible = false;
    if (this._cloudVeil) {
      this._cloudVeil.visible = false;
      if (this._cloudVeil.material) this._cloudVeil.material.opacity = 0;
    }
    this.lastManeuver = {
      cliffLeap: 0,
      canopyWeave: 0,
      waterSkim: 0,
      cloudPierce: 0,
      divePullUp: 0,
      companionBirds: 0,
      landingReticle: { ...this.landingReticle }
    };
  }

  getMode() {
    return this.mode;
  }

  setCruiseRoute(route = 'auto') {
    if (route === 'auto' || route === 'valley' || route === 'outer') {
      this.cruiseRoute = route;
      if (route === 'valley' || route === 'outer') {
        this._activeCruiseRoute = route;
      }
      return { ok: true, cruiseRoute: this.cruiseRoute };
    }
    return { ok: false, cruiseRoute: this.cruiseRoute };
  }

  setMode(modeId, opts = null) {
    if (!FLIGHT_MODE_IDS.includes(modeId)) {
      return { ok: false, mode: this.mode };
    }
    const prev = this.mode;
    if (prev !== 'cruise') this.previousManualMode = prev;
    this.mode = modeId;
    if (modeId !== 'cruise') this.previousManualMode = modeId;
    if (modeId === 'cruise') {
      const reqRoute = opts && (opts.cruiseRoute === 'valley' || opts.cruiseRoute === 'outer' || opts.cruiseRoute === 'auto')
        ? opts.cruiseRoute : this.cruiseRoute;
      let useOuter = reqRoute === 'outer';
      if (reqRoute === 'auto') {
        const px = this.park?.x ?? 0;
        const pz = this.park?.z ?? 0;
        useOuter = Math.abs(px) > 55 || pz < -130 || pz > 12;
      }
      this._activeCruiseRoute = useOuter ? 'outer' : 'valley';
      if (useOuter && this.park && Number.isFinite(this.park.x) && Number.isFinite(this.park.z)) {
        let bestIdx = 0, bestDist = Infinity;
        for (let i = 0; i < OUTER_CRUISE_LOOP.length; i++) {
          const d = Math.hypot(OUTER_CRUISE_LOOP[i].x - this.park.x, OUTER_CRUISE_LOOP[i].z - this.park.z);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        this.cruiseIndex = bestIdx;
      }
    }
    if (modeId === 'glide') {
      this.glideEnergy = Math.max(9.5, this.park?.flight?.speed || 10.5);
      if (this.park?.flight?.active && Number.isFinite(this.park.pitch) && this.park.pitch < -0.22) {
        this.park.pitch = -0.10;
      }
    }
    if (this.park?.flight) {
      this.park.flight.cruise = modeId === 'cruise';
      if (Number.isFinite(this.park.y)) {
        this.park.flight.alt = clamp(this.park.y, SKY_MIN, SKY_MAX);
      }
    }
    if (modeId === 'sword' && prev !== 'sword') {
      this.park?.events?.sfx?.('sword', 0);
    }
    this.park?.markDirty?.();
    return { ok: true, mode: this.mode, prev };
  }

  // Detect Cliff Leap -> Mid-Air Wing Unfurl / Sword Summon when stepping off high cliff/overlook/sky platform rim
  checkCliffLeap({
    x = 0, y = 0, z = 0, yaw = 0, speed = 0,
    groundY = 0, aheadGroundY = 0, skyPlace = null,
    skyCenterX = null, skyCenterZ = null, skyDeckR = null,
    aheadX = null, aheadZ = null,
    sprint = false,
    flying = false, indoor = false
  } = {}) {
    const deployMode = this.mode === 'sword' ? 'sword' : 'wing';
    if (flying || indoor) return { trigger: false, dropHeight: 0, deployMode };
    if (skyPlace && Number.isFinite(skyCenterX) && Number.isFinite(skyCenterZ) && Number.isFinite(skyDeckR)) {
      const curR = Math.hypot(x - skyCenterX, z - skyCenterZ);
      const rimDist = skyDeckR - curR;
      const ax = Number.isFinite(aheadX) ? aheadX : (x + Math.sin(yaw) * 0.85);
      const az = Number.isFinite(aheadZ) ? aheadZ : (z - Math.cos(yaw) * 0.85);
      const aheadR = Math.hypot(ax - skyCenterX, az - skyCenterZ);
      if (rimDist >= 0.75 || aheadR <= skyDeckR - 0.1 || aheadR <= curR + 0.02) {
        return { trigger: false, dropHeight: 0, deployMode };
      }
    }
    const dropHeight = skyPlace ? Math.max(12, y - aheadGroundY) : (groundY - aheadGroundY);
    const minDrop = (!skyPlace && sprint) ? 2.2 : 3.2;
    const minSpeed = (!skyPlace && sprint) ? 1.05 : 1.1;
    const steppingOff = speed >= minSpeed && dropHeight >= minDrop;
    if (!steppingOff) {
      return { trigger: false, dropHeight: Math.max(0, dropHeight), deployMode };
    }
    this.cliffLeapTimer = 1.65;
    return {
      trigger: true,
      dropHeight,
      deployMode,
      launchSpeed: Math.max(6.5, speed * 1.45),
      forwardX: Math.sin(yaw),
      forwardZ: -Math.cos(yaw)
    };
  }

  // Main per-frame 5-mode flight physics + 7 signature maneuvers evaluator
  stepMode(dt, state = {}, out = null) {
    // 一次绘制只采样一次地表、响应一次音效。物理按最高 1/120 秒的步长积分，
    // 消除不同刷新率下加速、制动、滑翔蓄能与回转半径的系统漂移。
    const elapsed = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.1);
    const n = Math.ceil(elapsed * 120 - 1e-8);
    if (n <= 1) return this._integrate(elapsed, state, out);
    const h = elapsed / n;
    const s = this._substep;
    s.x=state.x; s.y=state.y; s.z=state.z;
    s.vx=state.vx; s.vy=state.vy; s.vz=state.vz;
    s.yaw=state.yaw; s.pitch=state.pitch; s.bank=state.bank; s.alt=state.alt;
    s.inputF=state.inputF; s.inputUp=state.inputUp; s.inputSide=state.inputSide;
    s.inputSpin=state.inputSpin; s.inputPitch=state.inputPitch;
    s.sprint=state.sprint; s.boost=state.boost; s.soft=state.soft; s.groundY=state.groundY;
    s.waterY=state.waterY; s.overWater=state.overWater; s.worldLength=state.worldLength;
    s.canopyDist=state.canopyDist; s.birdsNear=state.birdsNear; s.courseTarget=state.courseTarget;
    s.downLook=state.downLook; s.oblique=state.oblique; s.descending=state.descending;
    s.lookSteer=!!state.lookSteer;
    s.landingCandidate=state.landingCandidate;
    const end = Number.isFinite(state.time) ? state.time : 0;
    let takeover=false, wake=null, sfx=null, nearEdge=false, r;
    for(let i=1;i<=n;i++){
      s.time=end-(n-i)*h;
      r=this._integrate(h,s,out);
      takeover ||= r.takeover;
      wake ||= r.wakeEvent;
      sfx ||= r.sfxEvent;
      nearEdge ||= !!r.nearEdge;
      s.x=r.x;s.y=r.y;s.z=r.z;s.vx=r.vx;s.vy=r.vy;s.vz=r.vz;
      s.yaw=r.yaw;s.pitch=r.pitch;s.bank=r.bank;s.alt=r.alt;
    }
    r.takeover=takeover;r.wakeEvent=wake;r.sfxEvent=sfx;r.nearEdge=nearEdge;
    return r;
  }

  _integrate(dt, state, out) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.1);
    const soft = !!state.soft;
    const time = Number.isFinite(state.time) ? state.time : 0;
    const x = Number.isFinite(state.x) ? state.x : 0;
    const y = Number.isFinite(state.y) ? state.y : 18;
    const z = Number.isFinite(state.z) ? state.z : 0;
    let vx = Number.isFinite(state.vx) ? state.vx : 0;
    let vy = Number.isFinite(state.vy) ? state.vy : 0;
    let vz = Number.isFinite(state.vz) ? state.vz : 0;
    let yaw = Number.isFinite(state.yaw) ? state.yaw : 0;
    let pitch = Number.isFinite(state.pitch) ? state.pitch : -0.35;
    let bank = Number.isFinite(state.bank) ? state.bank : 0;
    let alt = Number.isFinite(state.alt) ? state.alt : y;

    const inputF = clamp(Number(state.inputF) || 0, -1, 1);
    const inputSide = clamp(Number(state.inputSide) || 0, -1, 1);
    const inputUp = clamp(Number(state.inputUp) || 0, -1, 1);
    const inputSpin = clamp(Number(state.inputSpin) || 0, -1, 1);
    const inputPitch = clamp(Number(state.inputPitch) || 0, -1, 1);
    const boost = Number.isFinite(state.boost)?clamp(state.boost):(state.sprint?1:0);
    const groundY = Number.isFinite(state.groundY) ? state.groundY : 0;
    const waterY = Number.isFinite(state.waterY) ? state.waterY : -99;
    const overWater = !!state.overWater;
    const worldLength = Math.max(94, Number(state.worldLength) || 132);
    const hasManualInput = !!(inputF || inputSide || inputUp || inputSpin || inputPitch);

    let takeover = false;
    let sfxEvent = null;
    let wakeEvent = null;

    // Instant manual takeover from auto-cruise on any directional/altitude/turn key
    if (this.mode === 'cruise' && hasManualInput) {
      this.mode = this.previousManualMode || 'free';
      takeover = true;
    }

    const prevYaw = yaw;
    const prevY = y;
    const minAlt = overWater ? waterY + 0.55 : groundY + 1.6;

    // ------------------------------------------------------------------
    // Mode-specific flight physics (heavy cruise/glide/wind modes extracted for compact V8 TurboFan tier-up)
    // ------------------------------------------------------------------
    if (this.mode === 'cruise') {
      const k = this._stepCruise(safeDt, state, x, y, z, vx, vz, yaw, pitch, alt, groundY);
      vx = k.vx; vy = k.vy; vz = k.vz; yaw = k.yaw; pitch = k.pitch; alt = k.alt;
      this.thermalInfluence = 0; this.activeThermalId = null;
    } else if (this.mode === 'glide') {
      const k = this._stepGlide(safeDt, y, vx, vy, vz, yaw, pitch, bank, inputF, inputSide, inputUp, inputSpin, inputPitch, boost, minAlt);
      vx = k.vx; vy = k.vy; vz = k.vz; yaw = k.yaw; pitch = k.pitch; alt = k.alt;
      this.thermalInfluence = 0; this.activeThermalId = null;
    } else if (this.mode === 'wind') {
      const k = this._stepWind(safeDt, x, y, z, vx, vy, vz, yaw, pitch, inputF, inputSide, inputUp, inputSpin, inputPitch, boost, soft, time, groundY, overWater, minAlt, hasManualInput);
      vx = k.vx; vy = k.vy; vz = k.vz; yaw = k.yaw; pitch = k.pitch; alt = k.alt;
      if (state.lookSteer && inputF !== 0 && inputUp === 0) {
        const climbPitch = clamp(pitch + 0.28, -0.85, 0.65);
        alt = clamp(alt + inputF * Math.sin(climbPitch) * mix(10.5, 25, boost) * 0.62 * safeDt, overWater ? minAlt : Math.max(SKY_MIN, groundY + 1.6), SKY_MAX);
        vy = (alt - y) * 3.1;
      }
    } else if (this.mode === 'sword') {
      const carveRate = inputSpin * 1.65 + (inputF !== 0 ? inputSide * 0.65 : 0);
      yaw = wrap(yaw + carveRate * safeDt);
      pitch = clamp(pitch + inputPitch * 0.92 * safeDt, -1.35, 0.38);
      const stride = mix(12.6,32,boost) / Math.max(1, Math.hypot(inputF, inputSide));
      const wx = (Math.sin(yaw) * inputF + Math.cos(yaw) * inputSide) * stride;
      const wz = (-Math.cos(yaw) * inputF + Math.sin(yaw) * inputSide) * stride;
      const dampK = (wx === 0 && wz === 0) ? 7.2+boost*1.7 : 4.8;
      vx = follow(vx, wx, dampK, safeDt);
      vz = follow(vz, wz, dampK, safeDt);
      if (wx === 0 && Math.abs(vx) < 0.025) vx = 0;
      if (wz === 0 && Math.abs(vz) < 0.025) vz = 0;
      const lookVert = state.lookSteer && inputF !== 0 && inputUp === 0 ? inputF * Math.sin(clamp(pitch + 0.28, -0.85, 0.65)) * stride * 0.68 : 0;
      alt = clamp(alt + (inputUp * (10.5+4.1*boost) + lookVert) * safeDt, overWater ? minAlt : (groundY + 1.8), SKY_MAX);
      vy = (alt - y) * 3.6;
      this.thermalInfluence = 0; this.activeThermalId = null;
    } else {
      yaw = wrap(yaw + inputSpin * 1.32 * safeDt);
      pitch = clamp(pitch + inputPitch * 0.921 * safeDt, -1.49, 0.38);
      const stride = mix(10.2,29,boost) / Math.max(1, Math.hypot(inputF, inputSide));
      const wx = (Math.sin(yaw) * inputF + Math.cos(yaw) * inputSide) * stride;
      const wz = (-Math.cos(yaw) * inputF + Math.sin(yaw) * inputSide) * stride;
      const dampK = (wx === 0 && wz === 0) ? 6.4+boost*2.4 : 4.2;
      vx = follow(vx, wx, dampK, safeDt);
      vz = follow(vz, wz, dampK, safeDt);
      if (wx === 0 && Math.abs(vx) < 0.025) vx = 0;
      if (wz === 0 && Math.abs(vz) < 0.025) vz = 0;
      const lookVert = state.lookSteer && inputF !== 0 && inputUp === 0 ? inputF * Math.sin(clamp(pitch + 0.28, -0.85, 0.65)) * stride * 0.68 : 0;
      alt = clamp(alt + (inputUp * (9.5+3.8*boost) + lookVert) * safeDt, overWater ? minAlt : Math.max(SKY_MIN, groundY + 1.6), SKY_MAX);
      vy = (alt - y) * 3.1;
      this.thermalInfluence = 0; this.activeThermalId = null;
    }

    // Horizontal speed & graceful banking
    let speed = Math.hypot(vx, vz);
    if (vx === 0 && vz === 0 && speed < 0.04) speed = 0;
    const yawRate = safeDt > 1e-4 ? wrap(yaw - prevYaw) / safeDt : 0;
    const bankScale = this.mode === 'sword' ? 1.22 : this.mode === 'glide' ? 1.32 : 1.0;
    // 低速转向时不再像高速压弯一样夸张地倾斜。急停时让横滚随惯性逐渐归零。
    const turnWeight = 0.28 + 0.72 * smooth(0.5, 8, speed);
    const wantBank = clamp((inputSide * 0.85 + yawRate * 0.38) * bankScale * turnWeight, -1, 1);
    bank = soft ? 0 : follow(bank, wantBank, 4.0, safeDt);

    // ------------------------------------------------------------------
    // 7 Signature Flight Maneuvers
    // ------------------------------------------------------------------
    // (1) Cliff Leap decay
    if (this.cliffLeapTimer > 0) this.cliffLeapTimer = Math.max(0, this.cliffLeapTimer - safeDt);
    const cliffLeap = clamp(this.cliffLeapTimer / 1.65, 0, 1);

    // (2) Canopy Weaving (gentle leaf flutter & subtle air-cushion deflection near tree crowns)
    const canopyDist = Number.isFinite(state.canopyDist) ? state.canopyDist : Infinity;
    const canopyWeave = canopyDist < 5.2 && speed > 2.2 ? smooth(5.2, 1.4, canopyDist) : 0;
    if (this.canopyBurstCooldown > 0) this.canopyBurstCooldown = Math.max(0, this.canopyBurstCooldown - safeDt);
    if (canopyWeave > 0.35 && !soft && this.canopyBurstCooldown <= 0) {
      this.canopyBurstCooldown = 0.28;
      // Gentle micro-cushion lift while weaving through upper canopy
      vy += 0.45 * canopyWeave;
    }

    // (3) Water-Skimming Wake (0.4..2.5m above mirror pool / lake / creek)
    const heightAboveWater = overWater ? (y - waterY) : Infinity;
    const waterSkim = (overWater && heightAboveWater >= 0.4 && heightAboveWater <= 2.5 && speed > 1.8)
      ? Math.sin(clamp((heightAboveWater - 0.4) / 2.1, 0, 1) * Math.PI) * smooth(1.8, 7.5, speed)
      : 0;
    if (this.waterSkimCooldown > 0) this.waterSkimCooldown = Math.max(0, this.waterSkimCooldown - safeDt);
    if (waterSkim > 0.12 && this.waterSkimCooldown <= 0) {
      this.waterSkimCooldown = 0.18;
      if (out) {
        this._wakeBuf.x = x; this._wakeBuf.z = z;
        this._wakeBuf.strength = clamp(0.45 + waterSkim * 0.65, 0.35, 1.0);
        this._wakeBuf.kind = 'skim';
        wakeEvent = this._wakeBuf;
      } else {
        wakeEvent = { x, z, strength: clamp(0.45 + waterSkim * 0.65, 0.35, 1.0), kind: 'skim' };
      }
      if (!sfxEvent && waterSkim > 0.35) sfxEvent = 'skim';
    }

    // (4) Cloud-Layer Pierce (ascending/descending across cloud altitude 22..31m)
    const cloudCenter = 26.5;
    const cloudBandDist = Math.abs(y - cloudCenter);
    const rawCloudVeil = 1 - smooth(1.6, 5.2, cloudBandDist);
    const targetVeil = soft ? rawCloudVeil * 0.22 : rawCloudVeil * 0.72;
    this.cloudVeilAlpha = follow(this.cloudVeilAlpha, targetVeil, 4.5, safeDt);
    const curBand = y < 21.5 ? -1 : y > 31.5 ? 1 : 0;
    const cloudPierce = clamp(rawCloudVeil, 0, 1);
    this.prevCloudBand = curBand;

    // (5) Dive & Smooth Pull-Up (proportional damping ONLY during steep dives; never blocks deliberate KeyC descent!)
    const agl = y - groundY;
    const steepDive = pitch < -0.35 && vy < -2.2;
    const diving = steepDive || (this.mode === 'glide' && pitch < -0.35 && speed > 13);
    let pullUpAssist = 0;
    if (agl < 6.5 && steepDive) {
      pullUpAssist = smooth(6.5, 1.8, agl) * clamp(-vy / 5.5, 0.25, 1.35);
      vy += pullUpAssist * (-vy) * 4.5 * safeDt;
      pitch = follow(pitch, Math.max(pitch, -0.14), 5.0, safeDt);
      if (!overWater && this.mode !== 'glide' && this.mode !== 'wind') {
        alt = Math.max(alt, groundY + 2.4);
      }
    }
    const diveIntensity = clamp((diving ? smooth(-0.35, -1.05, pitch) * smooth(6, 20, speed) : 0) + pullUpAssist * 0.5, 0, 1);
    this.divePullUpStrength = follow(this.divePullUpStrength, diveIntensity, 5.0, safeDt);

    // Subtle speed + dive FOV widening (strictly 0 in Reduce Motion `soft`)
    const targetFovDelta = soft ? 0 : clamp((speed / 23) * 6.5 + this.divePullUpStrength * 5.0, 0, 11.5);
    this.fovDelta = soft ? 0 : follow(this.fovDelta, targetFovDelta, 6.0, safeDt);

    // (6) Companion Bird Flock (2-3 nearby birds join temporary side-by-side formation)
    const birdsNear = Number.isFinite(state.birdsNear) ? state.birdsNear : 0;
    this.companionBirds = soft ? 0 : clamp(Math.round(birdsNear), 0, 3);

    // (7) High Hover & Landing Spot Reticle (when descending or hovering moderately low)
    const descending = inputUp < -0.1 || vy < -0.9 || !!state.descending || (agl < 18.5 && speed < 5.5);
    const lc = state.landingCandidate || null;
    const lr = this.landingReticle;
    if (descending && agl < 28) {
      lr.visible = true;
      lr.valid = lc ? !!lc.valid : true;
      lr.x = lc && Number.isFinite(lc.x) ? lc.x : x;
      lr.y = lc && Number.isFinite(lc.y) ? lc.y : groundY + 0.08;
      lr.z = lc && Number.isFinite(lc.z) ? lc.z : z;
      lr.radius = clamp(1.1 + agl * 0.045, 1.0, 2.2);
      lr.flare = smooth(10, 2.0, agl);
    } else {
      lr.visible = false;
      lr.flare = 0;
    }

    let nextX=x+vx*safeDt,nextZ=z+vz*safeDt,nearEdge=false;
    if(Math.abs(x)>162||z< -213||z>97){
      flightEdge(x,z,vx,vz,safeDt,worldLength,this._kin);
      nextX=this._kin.x;nextZ=this._kin.z;vx=this._kin.vx;vz=this._kin.vz;
      nearEdge=!!this._kin.nearEdge;
      speed=Math.hypot(vx,vz);
    }
    const minSafeY = overWater ? (waterY + 0.55) : (groundY + 1.6);
    let nextY = clamp(y + vy * safeDt, minSafeY, SKY_MAX);

    // Hard cylindrical clearance guarantee during auto-cruise (zero SkyBridge/SkyIsland/WorldTree collisions)
    if (this.mode === 'cruise' && !state.courseTarget) {
      for (let i = 0; i < CRUISE_AVOID_CYLINDERS.length; i++) {
        const lm = CRUISE_AVOID_CYLINDERS[i];
        if (nextY < lm.minY || nextY > lm.maxY) continue;
        const ox = nextX - lm.x, oz = nextZ - lm.z;
        const d = Math.hypot(ox, oz);
        if (d < lm.r) {
          if (lm.maxY - nextY < 2.2) {
            nextY = clamp(lm.maxY + 0.5, minSafeY, SKY_MAX);
          } else {
            const nx = d > 1e-4 ? ox / d : -1;
            const nz = d > 1e-4 ? oz / d : 0;
            nextX = lm.x + nx * (lm.r + 0.35);
            nextZ = lm.z + nz * (lm.r + 0.35);
          }
        }
      }
    }

    const lmOut = this.lastManeuver;
    lmOut.cliffLeap = cliffLeap;
    lmOut.canopyWeave = canopyWeave;
    lmOut.waterSkim = waterSkim;
    lmOut.cloudPierce = cloudPierce;
    lmOut.divePullUp = this.divePullUpStrength;
    lmOut.companionBirds = this.companionBirds;
    lmOut.landingReticle = lr;

    const res = out || {};
    res.x = nextX; res.y = nextY; res.z = nextZ;
    res.vx = vx; res.vy = vy; res.vz = vz;
    res.yaw = yaw; res.pitch = pitch; res.bank = bank;
    res.speed = speed;
    res.alt = clamp(alt, minSafeY, SKY_MAX);
    res.fovDelta = this.fovDelta;
    res.mode = this.mode;
    res.takeover = takeover;
    res.poseMode = this.mode === 'sword' ? 'sword' : this.mode === 'glide' ? 'glide' : 'wing';
    res.maneuver = out ? lmOut : { ...lmOut, landingReticle: { ...lr } };
    res.wakeEvent = wakeEvent;
    res.sfxEvent = sfxEvent;
    res.thermalInfluence = this.thermalInfluence;
    res.activeThermalId = this.activeThermalId;
    res.cloudVeilAlpha = this.cloudVeilAlpha;
    res.nearEdge = nearEdge;
    res.climb = clamp((nextY - prevY) / Math.max(0.001, safeDt) * 0.12, -1, 1);
    return res;
  }

  _stepCruise(safeDt, state, x, y, z, vx, vz, yaw, pitch, alt, groundY) {
    if (state.courseTarget) {
      const g = state.courseTarget;
      const dist = Math.max(1, Math.hypot(g.x - x, g.z - z));
      const wx = ((g.x - x) / dist) * 7.2;
      const wz = ((g.z - z) / dist) * 7.2;
      alt = clamp(g.y - 0.6, groundY + 4, SKY_MAX);
      vx = follow(vx, wx, 4.2, safeDt);
      vz = follow(vz, wz, 4.2, safeDt);
      yaw = turn(yaw, Math.atan2(wx, -wz), 3.2, safeDt);
      const wantPitch = state.downLook ? -1.37 : state.oblique ? -0.66 : -0.196;
      pitch = follow(pitch, wantPitch, 2.8, safeDt);
    } else {
      const loop = this._activeCruiseRoute === 'outer' ? OUTER_CRUISE_LOOP : CRUISE_LOOP;
      const wp = loop[this.cruiseIndex % loop.length];
      const dx = wp.x - x, dz = wp.z - z;
      if (dx * dx + dz * dz < 56.25) {
        this.cruiseIndex = (this.cruiseIndex + 1) % loop.length;
      }
      const curWp = loop[this.cruiseIndex % loop.length];
      const tx = curWp.x - x, tz = curWp.z - z;
      const td = Math.max(1, Math.hypot(tx, tz));
      const cruiseSpd = 6.8;
      let wantVx = (tx / td) * cruiseSpd;
      let wantVz = (tz / td) * cruiseSpd;
      let wantAlt = clamp(curWp.y, groundY + 11, SKY_MAX);

      for (let i = 0; i < CRUISE_AVOID_CYLINDERS.length; i++) {
        const lm = CRUISE_AVOID_CYLINDERS[i];
        if (y < lm.minY - 3.0 || y > lm.maxY + 3.0) continue;
        const ox = x - lm.x, oz = z - lm.z;
        const d = Math.hypot(ox, oz);
        const margin = lm.r + 4.5;
        if (d < margin) {
          const k = smooth(margin, lm.r - 0.5, d);
          const nx = d > 1e-4 ? ox / d : -1;
          const nz = d > 1e-4 ? oz / d : 0;
          wantVx += (nx * 7.5 - nz * 3.0) * k;
          wantVz += (nz * 7.5 + nx * 3.0) * k;
          if (y > (lm.minY + lm.maxY) * 0.45) wantAlt = Math.max(wantAlt, lm.maxY + 1.4);
        }
      }
      vx = follow(vx, wantVx, 2.8, safeDt);
      vz = follow(vz, wantVz, 2.8, safeDt);
      alt = follow(alt, clamp(wantAlt, groundY + 11, SKY_MAX), 2.2, safeDt);
      yaw = turn(yaw, Math.atan2(vx, -vz), 1.85, safeDt);
      const targetP = state.downLook ? -1.37 : state.oblique ? -0.66 : -0.44;
      pitch = follow(pitch, targetP, (state.downLook || state.oblique) ? 4.2 : 1.7, safeDt);
    }
    const k = this._kin;
    k.vx = vx; k.vy = (alt - y) * 2.4; k.vz = vz; k.yaw = yaw; k.pitch = pitch; k.alt = alt;
    return k;
  }

  _stepGlide(safeDt, y, vx, vy, vz, yaw, pitch, bank, inputF, inputSide, inputUp, inputSpin, inputPitch, boost, minAlt) {
    yaw = wrap(yaw + (inputSpin * 1.45 + inputSide * 0.92) * safeDt);
    pitch = clamp(pitch + (inputPitch + inputUp * 0.65 - inputF * 0.15) * 0.95 * safeDt, -1.18, 0.34);
    const baseCruise = mix(11,19.4,boost);
    if (pitch > 0.04 && inputUp <= 0) {
      const bleed = (Math.max(0, vy) * 0.78 + Math.sin(pitch) * 3.6) * safeDt;
      this.glideEnergy = clamp(this.glideEnergy - bleed + Math.max(0, inputF) * 0.55 * safeDt, 5.4, 24+6*boost);
      if (this.glideEnergy < 7.2) {
        const stallK = smooth(7.2, 5.6, this.glideEnergy);
        pitch = follow(pitch, -0.12, 1.8 + stallK * 3.4, safeDt);
      }
    } else {
      const diveFactor = clamp(-pitch, 0, 1.1);
      const targetGlideSpeed = clamp(baseCruise + diveFactor * 10.5 + inputF * 3.6 + Math.max(0, inputUp) * 1.6, 6.8, 24+6*boost);
      this.glideEnergy = follow(this.glideEnergy, targetGlideSpeed, 1.85, safeDt);
    }
    const fwdX = Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const sideX = Math.cos(yaw), sideZ = Math.sin(yaw);
    vx = follow(vx, fwdX * this.glideEnergy + sideX * inputSide * 2.2, 3.6, safeDt);
    vz = follow(vz, fwdZ * this.glideEnergy + sideZ * inputSide * 2.2, 3.6, safeDt);
    const bankSink = Math.abs(bank) * 0.55;
    const pullClimb = pitch > 0.04
      ? Math.sin(pitch) * Math.max(0, this.glideEnergy - 5.2) * 0.58
      : Math.sin(pitch) * this.glideEnergy * 0.45;
    vy = follow(vy, -0.86 - bankSink + pullClimb + inputUp * 4.2, 3.2, safeDt);
    const k = this._kin;
    k.vx = vx; k.vy = vy; k.vz = vz; k.yaw = yaw; k.pitch = pitch; k.alt = clamp(y + vy * safeDt, minAlt, SKY_MAX);
    return k;
  }

  _stepWind(safeDt, x, y, z, vx, vy, vz, yaw, pitch, inputF, inputSide, inputUp, inputSpin, inputPitch, boost, soft, time, groundY, overWater, minAlt, hasManualInput) {
    yaw = wrap(yaw + inputSpin * 1.38 * safeDt);
    pitch = clamp(pitch + inputPitch * 0.92 * safeDt, -1.35, 0.38);
    const wind = ambientWindVector(x, z, time, _windOut);
    const therm = sampleThermalLift(x, y, z, _thermOut);
    this.thermalInfluence = therm.influence;
    this.activeThermalId = therm.column ? therm.column.id : null;
    const stride = mix(10.6,25.8,boost) / Math.max(1, Math.hypot(inputF, inputSide));
    const ctrlVx = (Math.sin(yaw) * inputF + Math.cos(yaw) * inputSide) * stride;
    const ctrlVz = (-Math.cos(yaw) * inputF + Math.sin(yaw) * inputSide) * stride;
    let swirlX = 0, swirlZ = 0;
    if (therm.column && therm.influence > 0.05) {
      const dx = x - therm.column.x, dz = z - therm.column.z;
      const r = Math.max(0.5, Math.hypot(dx, dz));
      swirlX = (-dz / r) * 2.2 * therm.influence;
      swirlZ = (dx / r) * 2.2 * therm.influence;
    }
    const windScale = soft ? 0.25 : 1.0;
    vx = follow(vx, ctrlVx + (wind.wx * 0.55 + swirlX) * windScale, 3.4, safeDt);
    vz = follow(vz, ctrlVz + (wind.wz * 0.55 + swirlZ) * windScale, 3.4, safeDt);
    vy = follow(vy, inputUp * (8.2+3.2*boost) + therm.lift * (soft ? 0.55 : 1.0) - (hasManualInput ? 0.15 : 0.08), 3.2, safeDt);
    const k = this._kin;
    k.vx = vx; k.vy = vy; k.vz = vz; k.yaw = yaw; k.pitch = pitch;
    k.alt = clamp(y + vy * safeDt, overWater ? minAlt : (groundY + 2.0), SKY_MAX);
    return k;
  }

  // --------------------------------------------------------------------------
  // Lazy Three.js Visual Builders (Sword, Thermals, Landing Reticle, Cloud Veil)
  // --------------------------------------------------------------------------

  _ensureVisuals(park, THREE) {
    const T = THREE || this._T || park?._THREE || park?.flight?._THREE || null;
    if (!T || !park?.scene) return false;
    this._T = T;
    if (this._visualRoot) return true;

    const root = new T.Group();
    root.name = 'FlightModeVisuals';
    park.scene.add(root);
    this._visualRoot = root;

    // 1. Original Low-Poly Jade-and-Gold Eastern Flying Sword (御剑飞行)
    const sword = new T.Group();
    sword.name = 'JadeFlyingSword';
    sword.visible = false;
    const jadeMat = new T.MeshPhongMaterial({
      color: 0x62d9b8, emissive: 0x164c45, specular: 0xdffef6, shininess: 68, flatShading: true
    });
    const goldMat = new T.MeshPhongMaterial({
      color: 0xe9ba52, emissive: 0x3b2608, specular: 0xfff5cc, shininess: 72, flatShading: true
    });
    const coreMat = new T.MeshBasicMaterial({ color: 0xc9fff0, transparent: true, opacity: 0.82 });

    // Sculpted tapered jade sword blade pointing forward (-Z), generously broad beneath traveler's boots
    const bladeGeo = new T.BoxGeometry(0.22, 0.048, 2.15);
    const blade = new T.Mesh(bladeGeo, jadeMat);
    blade.position.set(0, 0, -0.22);
    sword.add(blade);

    // Pointed jade tip
    const tipGeo = new T.ConeGeometry(0.155, 0.58, 4);
    tipGeo.rotateX(-Math.PI / 2);
    tipGeo.rotateZ(Math.PI / 4);
    tipGeo.scale(1.0, 0.32, 1.0);
    const tip = new T.Mesh(tipGeo, jadeMat);
    tip.position.set(0, 0, -1.56);
    sword.add(tip);

    // Luminous central jade rune ridge + subtle celadon foot aura ring
    const spine = new T.Mesh(new T.BoxGeometry(0.058, 0.058, 2.0), coreMat);
    spine.position.set(0, 0.005, -0.28);
    sword.add(spine);
    const footHalo = new T.Mesh(
      new T.RingGeometry(0.16, 0.28, 24),
      new T.MeshBasicMaterial({ color: 0x8ef5d8, transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    );
    footHalo.rotation.x = -Math.PI / 2;
    footHalo.position.set(0, 0.032, 0);
    sword.add(footHalo);

    // Golden lotus crossguard + hilt + celadon pommel
    const guard = new T.Mesh(new T.BoxGeometry(0.56, 0.075, 0.14), goldMat);
    guard.position.set(0, 0, 0.78);
    sword.add(guard);
    const guardWingL = new T.Mesh(new T.ConeGeometry(0.06, 0.20, 4), goldMat);
    guardWingL.rotation.z = Math.PI / 2;
    guardWingL.position.set(-0.34, 0.01, 0.78);
    sword.add(guardWingL);
    const guardWingR = new T.Mesh(new T.ConeGeometry(0.06, 0.20, 4), goldMat);
    guardWingR.rotation.z = -Math.PI / 2;
    guardWingR.position.set(0.34, 0.01, 0.78);
    sword.add(guardWingR);

    const hilt = new T.Mesh(new T.CylinderGeometry(0.042, 0.048, 0.44, 6), goldMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, 0, 1.04);
    sword.add(hilt);
    const pommel = new T.Mesh(new T.OctahedronGeometry(0.08, 0), jadeMat);
    pommel.position.set(0, 0, 1.30);
    sword.add(pommel);
    root.add(sword);
    this._swordGroup = sword;

    // Misty ink-gold ribbon wake behind sword (dynamic triangle strip; precompute static color fade once!)
    const ribSegs = 22;
    const ribPos = new Float32Array((ribSegs + 1) * 2 * 3);
    const ribCol = new Float32Array((ribSegs + 1) * 2 * 3);
    for (let i = 0; i <= ribSegs; i++) {
      const u = i / ribSegs;
      const idxL = i * 6, idxR = idxL + 3;
      const fade = Math.pow(1 - u, 1.65);
      ribCol[idxL]     = mix(0.18, 0.92, fade) * (0.45 + 0.55 * fade);
      ribCol[idxL + 1] = mix(0.68, 0.86, fade) * (0.55 + 0.45 * fade);
      ribCol[idxL + 2] = mix(0.64, 0.52, fade) * (0.55 + 0.45 * fade);
      ribCol[idxR]     = mix(0.14, 0.42, fade);
      ribCol[idxR + 1] = mix(0.54, 0.88, fade);
      ribCol[idxR + 2] = mix(0.56, 0.78, fade);
    }
    const ribIdx = [];
    for (let i = 0; i < ribSegs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      ribIdx.push(a, b, c, c, b, d);
    }
    const ribGeo = new T.BufferGeometry();
    ribGeo.setAttribute('position', new T.BufferAttribute(ribPos, 3));
    ribGeo.setAttribute('color', new T.BufferAttribute(ribCol, 3));
    ribGeo.setIndex(ribIdx);
    const ribMat = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.34,
      blending: T.NormalBlending, depthWrite: false, side: T.DoubleSide
    });
    const ribbon = new T.Mesh(ribGeo, ribMat);
    ribbon.frustumCulled = false;
    ribbon.visible = false;
    ribbon.userData.noOcclude = true;
    root.add(ribbon);
    this._swordRibbon = { mesh: ribbon, pos: ribPos, col: ribCol, segs: ribSegs };

    // 2. Visible Rising Golden-Teal Thermal Updraft Columns (御风飞行)
    const thermGroup = new T.Group();
    thermGroup.name = 'ThermalUpdraftColumns';
    thermGroup.visible = false;
    const ringMatA = new T.MeshBasicMaterial({
      color: 0x7ae8cf, transparent: true, opacity: 0.34,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
    });
    const ringMatB = new T.MeshBasicMaterial({
      color: 0xffdf82, transparent: true, opacity: 0.32,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
    });
    for (const col of THERMAL_COLUMNS) {
      const colGroup = new T.Group();
      const sampledGround = typeof park.walkHeight === 'function' ? park.walkHeight(col.x, col.z) : col.baseY;
      const baseY = Number.isFinite(sampledGround) ? Math.max(col.baseY, sampledGround + 0.15) : col.baseY;
      colGroup.position.set(col.x, baseY, col.z);
      const rings = [];
      const hSpan = Math.max(12, col.topY - baseY);
      for (let j = 0; j < 5; j++) {
        const torus = new T.Mesh(
          new T.TorusGeometry(col.radius * (0.42 + (j % 3) * 0.12), 0.08, 5, 28),
          j % 2 === 0 ? ringMatA : ringMatB
        );
        torus.rotation.x = Math.PI / 2;
        torus.userData.noOcclude = true;
        colGroup.add(torus);
        rings.push({ mesh: torus, offset: j / 5, hSpan });
      }
      thermGroup.add(colGroup);
      this._thermalRibbons.push({ col, baseY, group: colGroup, rings });
    }
    root.add(thermGroup);
    this._thermalGroup = thermGroup;

    // 3. Soft Glowing Landing Spot Reticle (降落引导光环)
    const retGroup = new T.Group();
    retGroup.name = 'LandingSpotReticle';
    retGroup.visible = false;
    const outerRing = new T.Mesh(
      new T.RingGeometry(0.92, 1.08, 36),
      new T.MeshBasicMaterial({
        color: 0x9ef7d4, transparent: true, opacity: 0.72,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.userData.noOcclude = true;
    const innerRing = new T.Mesh(
      new T.RingGeometry(0.32, 0.44, 24),
      new T.MeshBasicMaterial({
        color: 0xffea9c, transparent: true, opacity: 0.62,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.userData.noOcclude = true;
    retGroup.add(outerRing, innerRing);
    root.add(retGroup);
    this._reticleGroup = retGroup;
    this._reticleRing = outerRing;
    this._reticleInner = innerRing;

    // 4. Translucent Cloud-Layer Pierce Veil (穿云薄雾过渡)
    const veil = new T.Mesh(
      new T.PlaneGeometry(4.2, 2.8),
      new T.MeshBasicMaterial({
        color: 0xf4fbff, transparent: true, opacity: 0,
        depthTest: false, depthWrite: false, side: T.FrontSide
      })
    );
    // 穿云薄纱正对相机，整片单色。沿用 Three 的曝光、色彩函数与雾，
    // 仅把逐像素相同的 ACES 和 sRGB 运算移到四个顶点上。
    veil.material.onBeforeCompile = (s, renderer) => {
      if (renderer.toneMapping !== T.ACESFilmicToneMapping ||
          renderer.outputColorSpace !== T.SRGBColorSpace || renderer.getRenderTarget()) return;
      s.vertexShader = `
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        uniform vec3 diffuse;
        varying vec3 veilColor;
      ` + s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        veilColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(diffuse), 1.)).rgb;`);
      s.fragmentShader = 'varying vec3 veilColor;\n' + s.fragmentShader
        .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=veilColor;')
        .replace('#include <colorspace_fragment>', '');
    };
    veil.material.customProgramCacheKey=()=>'flight-veil-vertex-v1';
    veil.name = 'CloudPierceVeil';
    veil.visible = false;
    veil.renderOrder = 950;
    veil.userData.noOcclude = true;
    root.add(veil);
    this._cloudVeil = veil;

    return true;
  }

  syncVisuals(t, dt, park, THREE = null) {
    if (!this._ensureVisuals(park, THREE)) return;
    const f = park?.flight;
    const flying = !!f?.active;
    const inCine = !!f?.cinematic?.active;
    const soft = !!park?.soft;
    const showSword = flying && this.mode === 'sword' && (f?.air || 0) > 0.15;

    // 1. Flying Sword beneath boots + ink-gold ribbon wake (anchored strictly to actor.root.position.y!)
    if (this._swordGroup) {
      this._swordGroup.visible = showSword;
      if (showSword) {
        const hoverBob = soft ? 0 : Math.sin(t * 3.1) * 0.045;
        const hScale = f?.actor?.style?.height || 1.0;
        const actorY = Number.isFinite(f?._actorFootY)
          ? f._actorFootY
          : Number.isFinite(f?.actor?.root?.position?.y)
            ? f.actor.root.position.y
            : mix((park.y || 0) - (park.eye?.() || 1.66), park.y || 0, f?.air || 0);
        const heading = Number.isFinite(f.heading) ? f.heading : (park.yaw || 0);
        const swordRoll = -(f.bank || 0) * 0.28;
        // Follow hip-bank boot arc so both boots stay planted cleanly on the blade during carving turns
        const bankLat = 0.86 * hScale * Math.sin(swordRoll);
        const bankLift = 0.86 * hScale * (1 - Math.cos(swordRoll)) * 0.72;
        const rightX = Math.cos(heading), rightZ = Math.sin(heading);
        const swordX = (park.x || 0) + rightX * bankLat;
        const swordZ = (park.z || 0) + rightZ * bankLat;
        const footY = actorY - 0.06 * hScale + bankLift + hoverBob;
        this._swordGroup.position.set(swordX, footY, swordZ);
        this._swordGroup.rotation.set(
          clamp((f.climb || 0) * 0.24, -0.32, 0.32),
          -heading,
          swordRoll,
          'YXZ'
        );
        const sScale = smooth(0.12, 0.65, f.air || 0);
        this._swordGroup.scale.setScalar(Math.max(0.05, sScale));

        // Update ink-gold ribbon trail behind sword pommel ONLY when moving (skip all work while hovering!)
        if (this._swordRibbon && !soft && (f.speed || 0) > 0.45) {
          this._updateSwordRibbon(t, heading, swordX, footY, swordZ, rightX, rightZ, f.speed || 0);
        } else if (this._swordRibbon) {
          if (this._ribbonTrail.length) {
            while (this._ribbonTrail.length) this._ribbonPool.push(this._ribbonTrail.pop());
          }
          this._swordRibbon.mesh.visible = false;
        }
      } else {
        while (this._ribbonTrail.length) this._ribbonPool.push(this._ribbonTrail.pop());
        if (this._swordRibbon) this._swordRibbon.mesh.visible = false;
      }
    }

    // 2. Thermal Updraft Columns (visible in 'wind' mode when airborne and not in auto-cinematic)
    if (this._thermalGroup) {
      const showThermals = flying && !inCine && this.mode === 'wind';
      this._thermalGroup.visible = showThermals;
      if (showThermals) {
        const ribbons = this._thermalRibbons;
        for (let ti = 0; ti < ribbons.length; ti++) {
          const rings = ribbons[ti].rings;
          for (let ri = 0; ri < rings.length; ri++) {
            const r = rings[ri];
            const phase = soft ? r.offset : ((r.offset + t * 0.24) % 1);
            r.mesh.position.y = phase * r.hSpan;
            const pulse = 0.72 + 0.36 * Math.sin(phase * Math.PI);
            r.mesh.scale.setScalar(pulse);
            r.mesh.rotation.z = soft ? 0 : t * 0.9 + phase * TAU;
          }
        }
      }
    }

    // 3. Landing Spot Reticle (hidden during auto-cinematic or grounded)
    if (this._reticleGroup) {
      const lr = this.landingReticle;
      this._reticleGroup.visible = flying && !inCine && lr.visible;
      if (this._reticleGroup.visible) {
        this._reticleGroup.position.set(lr.x, lr.y + 0.06, lr.z);
        const pulse = soft ? 1 : (1 + 0.08 * Math.sin(t * 4.5));
        this._reticleGroup.scale.setScalar(lr.radius * pulse);
        const colHex = lr.valid ? 0x9ef7d4 : 0xffb366;
        this._reticleRing?.material?.color?.setHex(colHex);
        if (this._reticleRing?.material) {
          this._reticleRing.material.opacity = 0.45 + 0.35 * lr.flare;
        }
      }
    }

    // 4. Cloud-Layer Pierce Veil (soft translucent shell just in front of camera; hidden during cinematics)
    if (this._cloudVeil && park?.camera) {
      const a = (flying && !inCine) ? this.cloudVeilAlpha : 0;
      this._cloudVeil.visible = a > 0.02;
      if (this._cloudVeil.visible) {
        const cam = park.camera;
        const T = this._T;
        if (!this._tmpFwd) this._tmpFwd = new T.Vector3();
        this._tmpFwd.set(0, 0, -0.55).applyQuaternion(cam.quaternion);
        this._cloudVeil.position.copy(cam.position).add(this._tmpFwd);
        this._cloudVeil.quaternion.copy(cam.quaternion);
        this._cloudVeil.material.opacity = clamp(a * 0.42, 0, 0.35);
      }
    }
  }

  _updateSwordRibbon(t, heading, swordX, footY, swordZ, rightX, rightZ, speed) {
    const rb = this._swordRibbon;
    const backX = -Math.sin(heading) * 1.15;
    const backZ = Math.cos(heading) * 1.15;
    const maxPts = rb.segs + 1;
    let entry;
    if (this._ribbonTrail.length >= maxPts) {
      entry = this._ribbonTrail.pop();
    } else {
      entry = this._ribbonPool.pop() || { x: 0.0, y: 0.0, z: 0.0, rx: 1.0, rz: 0.0 };
    }
    entry.x = swordX + backX;
    entry.y = footY;
    entry.z = swordZ + backZ;
    entry.rx = rightX;
    entry.rz = rightZ;
    this._ribbonTrail.unshift(entry);
    const pos = rb.pos, segs = rb.segs;
    const count = this._ribbonTrail.length;
    const spdScale = 0.45 + 0.55 * clamp(speed / 14, 0, 1);
    for (let i = 0; i <= segs; i++) {
      const pt = this._ribbonTrail[i < count ? i : count - 1];
      const u = i / segs;
      const halfW = 0.24 * (1 - u * 0.85) * spdScale;
      const waveY = Math.sin(t * 4 - u * 5) * 0.04 * u;
      const idxL = i * 6, idxR = idxL + 3;
      pos[idxL]     = pt.x - pt.rx * halfW;
      pos[idxL + 1] = pt.y + waveY;
      pos[idxL + 2] = pt.z - pt.rz * halfW;
      pos[idxR]     = pt.x + pt.rx * halfW;
      pos[idxR + 1] = pt.y - waveY;
      pos[idxR + 2] = pt.z + pt.rz * halfW;
    }
    rb.mesh.geometry.attributes.position.needsUpdate = true;
    rb.mesh.visible = count >= 2 && speed > 0.6;
  }

  getState() {
    return {
      mode: this.mode,
      previousManualMode: this.previousManualMode,
      glideEnergy: +this.glideEnergy.toFixed(2),
      fovDelta: +this.fovDelta.toFixed(2),
      thermalInfluence: +this.thermalInfluence.toFixed(3),
      activeThermalId: this.activeThermalId,
      cloudVeilAlpha: +this.cloudVeilAlpha.toFixed(3),
      companionBirds: this.companionBirds,
      maneuver: {
        ...this.lastManeuver,
        landingReticle: { ...this.landingReticle }
      }
    };
  }

  dispose() {
    this._ribbonTrail.length = 0;
    this._ribbonPool.length = 0;
    this._thermalRibbons.length = 0;
    disposeThreeObject(this._visualRoot);
    this._visualRoot = null;
    this._swordGroup = null;
    this._swordRibbon = null;
    this._thermalGroup = null;
    this._reticleGroup = null;
    this._reticleRing = null;
    this._reticleInner = null;
    this._cloudVeil = null;
    this._tmpFwd = null;
  }
}
