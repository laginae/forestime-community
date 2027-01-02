// SPDX-License-Identifier: MPL-2.0
import {sanctuaryZ} from './atlas.js';
import { cloudChain, chainIslets } from './outeranchors.js';
import * as T from './three.module.min.js';
import {islandHeight,islandFlightFloor} from './futureisland.js';

// Protect both the pilot and the longer third-person camera boom around the floating cliffs.
const floatingShelves=[[-4.5,sanctuaryZ(-42),27.5,9.2],[24,sanctuaryZ(-66),38.5,11.8],[cloudChain.x,cloudChain.z,cloudChain.y,10.8],...chainIslets.map(s=>[s.x,s.z,s.y,s.clearance])];
// 障碍物范围跟随岛链移动，飞行员与镜头使用同一组外接范围。
const shelfMinX=Math.min(...floatingShelves.map(([x,,,r])=>x-r-15));
const shelfMaxX=Math.max(...floatingShelves.map(([x,,,r])=>x+r+15));
const shelfMinZ=Math.min(...floatingShelves.map(([,z,,r])=>z-r-15));
const shelfMaxZ=Math.max(...floatingShelves.map(([,z,,r])=>z+r+15));
function nearIslet(islet,x,z,extra=0){
  return Math.hypot(x-islet.x,z-islet.z)<islet.clearance+extra;
}
// 落点提示与实际降落共用主岛落脚范围。避开古樱、长椅和边缘灯柱。
function placeChainLanding(x,z,out){
  let dx=clamp(x-cloudChain.x,-5,5), dz=clamp(z-cloudChain.z,-5,5);
  if((dx*dx+(dz+3.2)**2)<1.6)dz=-1.8;
  if(dz>4.4&&Math.abs(dx)<1.45)dz=4.4;
  if((dx+3.6)**2+(dz-3.8)**2<.36)dx=-2.9;
  out.x=cloudChain.x+dx;out.y=cloudChain.y;out.z=cloudChain.z+dz;
}
function clearShelf(x,z,y,previous,camera=false){
  if(y<12||z>shelfMaxZ||z<shelfMinZ||x>shelfMaxX||x<shelfMinX)return y;
  for(const [cx,cz,deck,r] of floatingShelves){
    const dx=cx-x,dz=cz-z,sq=dx*dx+dz*dz;
    if(sq>(r+15)**2)continue;
    const d=Math.sqrt(sq)-r;
    if(previous<deck-11.2){
      if(d<1.6)y=Math.min(y,deck-11.4);
    }else{
      const ramp=1-smooth(0,15,d);
      const treeClearance=(cx===-4.5||cx===24)?4.2*(1-smooth(3,11,Math.sqrt(sq))):0;
      y=Math.max(y,deck-12+ramp*(camera?15.8:14.1)+treeClearance);
    }
  }
  return y;
}
import { Traveler, normalizeTravelerStyle } from './traveler.js';
import { Airscape } from './airscape.js';
import { clamp, track, facing, terrain, dwellings, smooth, mix, riverS, lakeRadius, lakeY, streamY } from './atlas.js';
import { disposeGroup, TAU } from './geometry.js';
import { haloMap } from './craft.js';
import { sanctuaryDefs, sanctuaryFloorY, walkableOverride } from './sanctuaries.js';
import { REGION_LANDMARK_DEFS } from './regions.js';
import { OPEN_WORLD_BOUNDS, isOpenWorldWater, openWorldWalkableOverride, openWorldFloorY } from './openworld.js';
import { FlightModeController, FLIGHT_MODES, FLIGHT_MODE_IDS } from './flightmodes.js';
import { CinematicCamera, CINEMATIC_ROUTES, CINEMATIC_ROUTE_IDS, ALL_CINEMATIC_ROUTES, ALL_CINEMATIC_ROUTE_IDS } from './cinematic.js';

export { FLIGHT_MODES, FLIGHT_MODE_IDS, CINEMATIC_ROUTES, CINEMATIC_ROUTE_IDS, ALL_CINEMATIC_ROUTES, ALL_CINEMATIC_ROUTE_IDS };

const ALL_LANDMARK_DEFS = [...sanctuaryDefs, ...REGION_LANDMARK_DEFS];

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const follow = (a, b, k, t) => mix(a, b, 1 - Math.exp(-k * t));
const turn = (a, b, k, t) => a + wrap(b - a) * (1 - Math.exp(-k * t));
const point = new T.Vector3(), target = new T.Vector3(), rear = new T.Vector3(), normal = new T.Vector3();
const aimVec = new T.Vector3(), rayDir = new T.Vector3(), pivotVec = new T.Vector3();
const _occBox = new T.Box3(), _occCenter = new T.Vector3();
const _invMat4 = new T.Matrix4(), _localRay = new T.Ray();
const _vA = new T.Vector3(), _vB = new T.Vector3(), _vC = new T.Vector3(), _triHit = new T.Vector3();
const _nearOcc = [], _rayHits = [];
function raycastNearDist(rayOrigin, rayDirWorld, near, far, nearList, findMax = false) {
  let best = findMax ? -1 : Infinity;
  for (let mi = 0; mi < nearList.length; mi++) {
    const mesh = nearList[mi];
    if (!mesh || !mesh.visible) continue;
    const geo = mesh.geometry;
    const pos = geo?.attributes?.position;
    if (!pos) continue;
    if (mesh.isInstancedMesh || pos.itemSize < 3 || pos.isInterleavedBufferAttribute) {
      camRay.set(rayOrigin, rayDirWorld);
      camRay.near = near; camRay.far = far;
      _rayHits.length = 0;
      camRay.intersectObject(mesh, false, _rayHits);
      if (_rayHits.length) {
        const d = findMax ? _rayHits[_rayHits.length - 1].distance : _rayHits[0].distance;
        if (findMax ? d > best : d < best) best = d;
      }
      continue;
    }
    _invMat4.copy(mesh.matrixWorld).invert();
    _localRay.set(rayOrigin, rayDirWorld).applyMatrix4(_invMat4);
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    if (geo.boundingSphere && !_localRay.intersectsSphere(geo.boundingSphere)) continue;
    if (geo.boundingBox && !_localRay.intersectsBox(geo.boundingBox)) continue;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const cull = !mat || mat.side === T.FrontSide;
    if (mat && mat.side === T.BackSide) continue;
    const arr = pos.array;
    const dr = geo.drawRange;
    const drStart = dr ? dr.start : 0;
    const drCount = dr ? dr.count : Infinity;
    const idxAttr = geo.index;
    if (idxAttr) {
      const idx = idxAttr.array;
      const end = Math.min(idx.length, drStart + drCount);
      for (let k = drStart; k + 2 < end; k += 3) {
        const i0 = idx[k] * 3, i1 = idx[k + 1] * 3, i2 = idx[k + 2] * 3;
        _vA.set(arr[i0], arr[i0 + 1], arr[i0 + 2]);
        _vB.set(arr[i1], arr[i1 + 1], arr[i1 + 2]);
        _vC.set(arr[i2], arr[i2 + 1], arr[i2 + 2]);
        if (_localRay.intersectTriangle(_vA, _vB, _vC, cull, _triHit)) {
          _triHit.applyMatrix4(mesh.matrixWorld);
          const d = _triHit.distanceTo(rayOrigin);
          if (d >= near && d <= far) {
            if (findMax ? d > best : d < best) best = d;
          }
        }
      }
    } else {
      const end = Math.min(pos.count, drStart + drCount) * 3;
      for (let k = drStart * 3; k + 8 < end; k += 9) {
        _vA.set(arr[k], arr[k + 1], arr[k + 2]);
        _vB.set(arr[k + 3], arr[k + 4], arr[k + 5]);
        _vC.set(arr[k + 6], arr[k + 7], arr[k + 8]);
        if (_localRay.intersectTriangle(_vA, _vB, _vC, cull, _triHit)) {
          _triHit.applyMatrix4(mesh.matrixWorld);
          const d = _triHit.distanceTo(rayOrigin);
          if (d >= near && d <= far) {
            if (findMax ? d > best : d < best) best = d;
          }
        }
      }
    }
  }
  return best;
}
const ZERO_LO = [0, 0, 0];
const SWORD_TRAIL_SPEC = { a: [0.36, 0.92, 0.78], b: [1.0, 0.88, 0.45] };
const DEFAULT_TRAIL_SPEC = { a: [1, 0.86, 0.40], b: [1, 0.96, 0.72] };
const camRay = new T.Raycaster();
const skyMin = -2.0, skyLaunchMin = 13, skyMax = 68;
const MAX_SAFE_SHIFT = 9.5; // 起飞/降落避让绝不盲目传送超过 10m
const DWELLING_LIST = Object.values(dwellings);
const DOCK_CLEAR_SANCTUARIES = new Set(['pavilion', 'observatory', 'waterfall', 'cliff', 'skyisland', 'skybridge', 'grotto']);
const REGIONAL_SHELL_GROUPS = new Set(['RegionDeepCavern', 'RegionAncientRuins', 'RegionCoastTown']);
const REGIONAL_SHELL_VOLUMES = Object.freeze([
  Object.freeze({ kind: 'dome', id: 'deepcavern', x: -74.0, z: -92.0, r: 10.8, minY: 0.0, maxY: 12.2 }),
  Object.freeze({ kind: 'cyl', id: 'ruins', x: -96.0, z: -164.0, r: 3.1, minY: 8.0, maxY: 23.0 }),
  Object.freeze({ kind: 'cyl', id: 'coast', x: 132.0, z: 17.5, r: 2.3, minY: 0.0, maxY: 21.0 })
]);

// W17 十二处秘境默认首镜构图元数据（若 sanctuaries.js/realms.js 提供 def.framing 则优先生效并逐项覆盖）
const DEFAULT_SANCTUARY_FRAMING = {
  worldtree: { camDist: 10.5, camHeight: 0.35, camLateral: 1.45, lookAtOffset: [0.85, 5.8, 6.5], pitchOffset: 0.16, releaseDist: 8.5, targetTotalDist: 38.8 },
  meadow: { camDist: 6.2, camHeight: -0.18, camLateral: 1.05, lookAtOffset: [0.65, 1.85, 3.0], pitchOffset: 0.14, releaseDist: 5.5 },
  observatory: { camDist: 4.5, camHeight: 0.14, camLateral: 1.18, lookAtOffset: [0.62, 0.38, 1.5], pitchOffset: 0.04, releaseDist: 4.2 },
  pavilion: { camDist: 5.3, camHeight: -0.06, camLateral: 1.05, lookAtOffset: [0.45, 1.25, 2.2], pitchOffset: 0.11, releaseDist: 4.5 },
  waterfall: { camDist: 4.8, camHeight: 0.35, camLateral: 0.95, lookAtOffset: [0.45, 0.55, 2.0], pitchOffset: 0.03, releaseDist: 4.2 },
  camp: { camDist: 4.9, camHeight: 0.25, camLateral: 1.05, lookAtOffset: [0.50, 0.45, 1.8], pitchOffset: 0.03, releaseDist: 4.2 },
  bamboo: { camDist: 4.4, camHeight: 0.18, camLateral: -0.85, lookAtOffset: [-0.35, 0.48, 1.6], pitchOffset: 0.04, releaseDist: 4.0 },
  skyisland: { camDist: 5.2, camHeight: 0.32, camLateral: 1.10, lookAtOffset: [0.55, 0.72, 2.0], pitchOffset: 0.05, releaseDist: 4.5 },
  mirror: { camDist: 5.0, camHeight: 0.52, camLateral: 1.05, lookAtOffset: [0.55, 0.72, 2.2], pitchOffset: 0.04, releaseDist: 4.5 },
  grotto: { camDist: 4.5, camHeight: 0.20, camLateral: 0.95, lookAtOffset: [0.45, 0.62, 2.0], pitchOffset: 0.05, releaseDist: 4.0 },
  cliff: { camDist: 5.5, camHeight: 0.15, camLateral: 1.10, lookAtOffset: [0.45, 1.20, 2.6], pitchOffset: 0.10, releaseDist: 4.5 },
  skybridge: { camDist: 5.0, camHeight: 0.22, camLateral: 1.18, lookAtOffset: [0.58, 0.82, 2.0], pitchOffset: 0.06, releaseDist: 4.5 },
  hotspring: { camDist: 5.2, camHeight: 0.25, camLateral: 1.05, lookAtOffset: [0.50, 0.90, 2.2], pitchOffset: 0.05, releaseDist: 4.8 },
  coast: { camDist: 5.8, camHeight: 0.22, camLateral: 1.15, lookAtOffset: [0.60, 1.10, 2.6], pitchOffset: 0.05, releaseDist: 5.2 },
  wetland: { camDist: 5.0, camHeight: 0.26, camLateral: 1.00, lookAtOffset: [0.50, 0.65, 2.0], pitchOffset: 0.04, releaseDist: 4.5 },
  ruins: { camDist: 5.8, camHeight: 0.20, camLateral: 1.12, lookAtOffset: [0.65, 1.50, 2.8], pitchOffset: 0.09, releaseDist: 5.2 },
  sakurabridge: { camDist: 5.0, camHeight: 0.28, camLateral: 1.00, lookAtOffset: [0.45, 0.70, 2.2], pitchOffset: 0.04, releaseDist: 4.5 },
  bamboospring: { camDist: 4.6, camHeight: 0.18, camLateral: 0.95, lookAtOffset: [0.40, 0.68, 1.8], pitchOffset: 0.04, releaseDist: 4.2 },
  autumnridge: { camDist: 5.4, camHeight: 0.18, camLateral: 1.08, lookAtOffset: [0.55, 1.05, 2.4], pitchOffset: 0.06, releaseDist: 4.8 },
  deepcavern: { camDist: 4.6, camHeight: 0.22, camLateral: 0.95, lookAtOffset: [0.45, 0.65, 2.0], pitchOffset: 0.05, releaseDist: 4.2 },
  cloudchain: { camDist: 5.2, camHeight: 0.30, camLateral: 1.12, lookAtOffset: [0.55, 0.78, 2.2], pitchOffset: 0.05, releaseDist: 4.5 }
};

function normalizeLookOffset(raw) {
  if (!raw) return [0, 0, 0];
  if (Array.isArray(raw)) return [Number(raw[0]) || 0, Number(raw[1]) || 0, Number(raw[2]) || 0];
  if (typeof raw === 'object') return [Number(raw.right ?? raw.x) || 0, Number(raw.up ?? raw.y) || 0, Number(raw.forward ?? raw.z) || 0];
  if (Number.isFinite(raw)) return [0, raw, 0];
  return [0, 0, 0];
}

function mergeFraming(def) {
  if (!def) return null;
  const base = DEFAULT_SANCTUARY_FRAMING[def.id] || { camDist: 4.2, camHeight: 0.12, camLateral: 0.6, lookAtOffset: [0.3, 0.35, 1.2], pitchOffset: 0.03, releaseDist: 4.0 };
  const custom = def.framing && typeof def.framing === 'object' ? def.framing : null;
  const lookAt = custom?.lookAtOffset !== undefined ? normalizeLookOffset(custom.lookAtOffset) : normalizeLookOffset(base.lookAtOffset);
  let camDist = Number.isFinite(custom?.camDist) ? custom.camDist : base.camDist;
  let pitchOffset = Number.isFinite(custom?.pitchOffset) ? custom.pitchOffset : base.pitchOffset;
  if (DOCK_CLEAR_SANCTUARIES.has(def.id)) {
    // Gently pull back and ease upward pitch so traveler boot soles clear the 74px bottom dock cleanly
    const extraPav = def.id === 'pavilion';
    camDist += extraPav ? 0.62 : 0.36;
    lookAt[1] = Math.max(0.25, lookAt[1] - (extraPav ? 0.28 : 0.14));
    pitchOffset -= extraPav ? 0.025 : 0.015;
  }
  return {
    camDist,
    camHeight: Number.isFinite(custom?.camHeight) ? custom.camHeight : base.camHeight,
    camLateral: Number.isFinite(custom?.camLateral) ? custom.camLateral : base.camLateral,
    lookAtOffset: lookAt,
    pitchOffset,
    releaseDist: Number.isFinite(custom?.releaseDist) ? custom.releaseDist : (base.releaseDist || 4.2),
    targetTotalDist: Number.isFinite(custom?.targetTotalDist) ? custom.targetTotalDist : (base.targetTotalDist || 0)
  };
}

function trail(scene) {
  const tip=new T.Vector3(),flow=new T.Vector3();
  const count = 88, g = new T.BufferGeometry(), positions = new Float32Array(count * 3), life = new Float32Array(count), tintAttr = new Float32Array(count * 3);
  g.setAttribute('position', new T.BufferAttribute(positions, 3));
  g.setAttribute('life', new T.BufferAttribute(life, 1));
  g.setAttribute('color', new T.BufferAttribute(tintAttr, 3));
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
    uniforms:{flow:{value:flow},power:{value:0}},
    customProgramCacheKey: () => 'flight-trail-v2',
    vertexShader: `uniform vec3 flow;uniform float power;
      attribute float life;varying float age;varying vec3 vCol;varying vec2 direction;varying float stretch;
      void main(){
      age=life;vCol=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
      vec3 drift=mat3(modelViewMatrix)*flow;
      vec2 projected=drift.xy+v.xy*drift.z/max(.1,-v.z);
      direction=projected/max(.001,length(projected));
      stretch=power*smoothstep(.1,5.,length(projected))*life;
      gl_PointSize=clamp((3.+life*5.+10.*stretch)*7./max(1.,-v.z),1.,13.+9.*stretch);}`,
    fragmentShader: `varying float age;varying vec3 vCol;varying vec2 direction;varying float stretch;void main(){
      vec2 v=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*2.;
      float offset=dot(v,vec2(direction.y,-direction.x));
      float d=length(v+vec2(direction.y,-direction.x)*offset*stretch*3.4);
      gl_FragColor=vec4(vCol,age*pow(max(0.,1.-d),1.35));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const spark = new T.Points(g, mat); spark.frustumCulled = false; spark.userData.ownMaterial = true;
  scene.add(spark); let slot = 0, delay = 0;
  return {
    update(dt, p, f) {
      spark.visible = f.active && !p.soft;
      if (!spark.visible) { life.fill(0); return; }
      const power=mat.uniforms.power.value=f.boost*smooth(11,24,f.speed);
      flow.set(f.vx,f.vertical,f.vz);
      for (let i = 0; i < count; i++) if (life[i] > 0) {
        life[i] = Math.max(0, life[i] - dt * (.86+power*1.18));
        positions[3 * i + 1] -= dt * 0.57;
        positions[3 * i] += Math.sin(i * 379 + p.elapsed * 2) * dt * 0.35;
      }
      delay -= dt;
      if (delay <= 0 && f.air > 0.19) {
        delay = f.speed > 4 ? 0.032-.017*power : 0.089;
        const isSword = f.getFlightMode?.() === 'sword';
        const spec = isSword ? SWORD_TRAIL_SPEC : (p.delight?.styleSpec?.() || DEFAULT_TRAIL_SPEC);
        const rich = f.earned || (p.delight?.trailStyle > 0) || isSword;
        for (let side = -1; side <= 1; side += 2) {
          const w = side * (isSword ? (0.28 + 0.16 * Math.random()) : (1.51 + 0.62 * Math.random())) * f.air;
          const slot3 = slot * 3;
          const hScale = f.actor?.style?.height || 1.0;
          const actorFootY = Number.isFinite(f._actorFootY) ? f._actorFootY : (f.actor?.root?.position?.y ?? mix(p.y - p.eye(), p.y, f.air));
          positions[slot3] = p.x + Math.cos(p.yaw) * w;
          positions[slot3 + 1] = (isSword ? (actorFootY - 0.05 * hScale) : (p.y + 1.12)) + Math.random() * 0.19 - w * f.bank * (isSword ? 0.28 : 0.48);
          positions[slot3 + 2] = p.z + Math.sin(p.yaw) * w;
          // 直接跟踪左右翼尖末段，转弯、压翼和不同身高共用同一套关节坐标。
          if(!isSword&&f.actor?.root.visible&&f.air>.65){
            const joint=f.actor.sides[side<0?0:1].wingTip;
            joint.localToWorld(tip.set(side*.58,.066,.44));
            const followTip=smooth(.65,1,f.air)*(.74+.26*power);
            positions[slot3]=mix(positions[slot3],tip.x,followTip);
            positions[slot3+1]=mix(positions[slot3+1],tip.y,followTip);
            positions[slot3+2]=mix(positions[slot3+2],tip.z,followTip);
          }
          if (spec.prism) {
            const hue = (p.elapsed * 0.45 + slot * 0.07) % 1;
            tintAttr[slot3] = 0.72 + 0.28 * Math.sin(hue * TAU);
            tintAttr[slot3 + 1] = 0.72 + 0.28 * Math.sin((hue + 0.33) * TAU);
            tintAttr[slot3 + 2] = 0.75 + 0.25 * Math.sin((hue + 0.66) * TAU);
          } else {
            const k = Math.random();
            tintAttr[slot3] = mix(spec.a[0], spec.b[0], k);
            tintAttr[slot3 + 1] = mix(spec.a[1], spec.b[1], k);
            tintAttr[slot3 + 2] = mix(spec.a[2], spec.b[2], k);
          }
          life[slot] = (rich ? 0.96 : 0.63+.27*power) * f.air; slot = (slot + 1) % count;
        }
        g.attributes.color.needsUpdate = true;
      }
      g.attributes.position.needsUpdate = true; g.attributes.life.needsUpdate = true;
    }
  };
}

function gate(scene, x, y, z) {
  const group = new T.Group(); group.position.set(x, y, z); scene.add(group);
  function rim(r, t, color, alpha) {
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: alpha, depthWrite: false });
    const ring = new T.Mesh(new T.TorusGeometry(r, t, 7, 80), mat);
    ring.userData.ownMaterial = true; group.add(ring); return ring;
  }
  rim(3.1, 0.063, 0xffdf89, 0.96); rim(3.21, 0.014, 0xfff1cf, 0.95);
  rim(3.11, 0.123, 0xffce56, 0.36); rim(3.11, 0.245, 0xffd977, 0.16);
  const gold = new T.MeshBasicMaterial({ color: 0xffefb4 });
  const gem = new T.OctahedronGeometry(0.125, 0);
  for (let k = 0; k < 24; k++) {
    const a = TAU * k / 24;
    const shape = new T.Mesh(gem, gold); shape.userData.ownMaterial = true;
    shape.position.set(3.37 * Math.cos(a), 3.37 * Math.sin(a), 0);
    shape.rotation.z = a; shape.scale.set(k % 6 === 0 ? 2.6 : 1.06, 0.69, 0.67);
    group.add(shape);
  }
  const map = haloMap();
  const centre = new T.Sprite(new T.SpriteMaterial({ map, color: '#ffde6e', transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false }));
  centre.scale.setScalar(2.5); centre.userData.ownMaterial = centre.userData.shared = true; group.add(centre);
  const leaf = new T.Mesh(new T.OctahedronGeometry(0.34), gold);
  leaf.userData.ownMaterial = true; leaf.scale.set(0.66, 1.55, 0.48); leaf.rotation.z = -0.65; group.add(leaf);
  return { group, leaf };
}

// 飞行、落地、跟拍镜头、5 模式飞行系统、6 自动运镜与秘境首镜构图使用同一套世界坐标。
export class Flight {
  constructor(park) {
    this.park = park;
    this._THREE = T;
    if (park) park._THREE = T;
    this.first = false; this.earned = false; this.air = 0; this.phase = 'ground';
    this.boost = 0;
    this.cruise = false; this.downLook = false; this.oblique = false; this.glide = null;
    this.cameraMode = 'follow'; // 'follow' | 'orbit' | 'oblique' | 'topdown'
    this.scenicBlend = 0;
    this._glidePitch = null;
    this._groundProbe = (x,z) => this.groundSampler ? this.sampleGround(x,z) : this.park.walkHeight(x,z);
    this._orbitReturning = false;
    this.vx = 0; this.vz = 0; this.speed = 0; this.bank = 0; this.climb = 0; this.vertical = 0;
    this.takeoffCrouch = 0; this.landingFlare = 0; this.landingBend = 0;
    this.turn = 0; this.tilt = 0; this.turnVel = 0; this.tiltVel = 0; this.heading = 0;
    this.distance = 3.56; this.desiredDistance = 3.56; this.bursts = []; this.course = null; this.back = 0;
    this.camFootY = null; this.arrivalFraming = null; this.groundSampler = null; this._actorFootY = null;
    this._occluderCache = { key: '', list: [], entries: [], c: null, sz: -1, sp: '', ind: '', gl: -1, rg: -1, rb: -1 };
    this._occPoseSlots = Array.from({ length: 4 }, () => ({ key: '', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, turn: 0, tilt: 0, inX: 0, inY: 0, inZ: 0, outX: 0, outY: 0, outZ: 0, pulled: false }));
    this._occPoseSlotIdx = 0;
    this._gdPoseSlots = Array.from({ length: 4 }, () => ({ key: '', x: 0, y: 0, z: 0, td: 0, az: 0, py: 0, ox: 0, oy: 0, oz: 0, avail: 0, hasRay: false, nearCount: 0, hitDist: Infinity, dx: 0, dy: 0, dz: 0 }));
    this._gdPoseSlotIdx = 0;
    this._camFrameId = 0;
    this._frameGdRay = { frameId: -1, nearCount: 0, hitDist: Infinity, ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 };
    this._gdRaySlots = Array.from({ length: 4 }, () => ({ key: '', x: -999999, y: -999999, z: -999999, az: -999999, hitDist: Infinity, nearCount: 0 }));
    this._gdRaySlotIdx = 0;
    this._occRaySlots = Array.from({ length: 4 }, () => ({ key: '', x: -999999, y: -999999, z: -999999, yaw: -999999, pitch: -999999, hitDist0: Infinity, hitDist1: Infinity }));
    this._occRaySlotIdx = 0;
    this._owWalkOut = { walkable: true, y: 0, wood: false, surface: '' };
    this._avoidOpts = { x: 0, z: 0, moveX: 0, moveZ: 0, obstacles: null, radius: 0.38 };
    this._savedCinematicIndoor = null;
    this._gazeBuf = { x: 0, y: 0, z: 0 };
    this._gazeSancIdx = -1;
    this._gazeSancTotal = -1;
    this._gazeSancY = 0;
    this._waterBuf = { overWater: false, waterY: -99.0 };
    this._landBuf = { valid: false, x: 0.0, y: 0.0, z: 0.0, toSky: null };
    this._landCacheX = -999999; this._landCacheY = -999999; this._landCacheZ = -999999; this._landCacheTotal = -1;
    this._airGroundX = -999999; this._airGroundZ = -999999; this._airGroundTotal = -1; this._airGroundY = 0.0;
    this._birdCheckTick = 0; this._birdNearCache = 0;
    this._headBuf = { ok: true, reason: null };
    this._stepIn = {
      x: 0.0, y: 0.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0,
      yaw: 0.0, pitch: 0.0, bank: 0.0, alt: 0.0,
      inputF: 0, inputSide: 0, inputUp: 0, inputSpin: 0, inputPitch: 0,
      sprint: false, soft: false, time: 0.0,
      groundY: 0.0, waterY: -99.0, overWater: false,
      canopyDist: Infinity, birdsNear: 0, landingCandidate: null,
      worldLength: 132.0, courseTarget: null, downLook: false, oblique: false
    };
    this._stepOut = {
      x: 0.0, y: 0.0, z: 0.0, vx: 0.0, vy: 0.0, vz: 0.0,
      yaw: 0.0, pitch: 0.0, bank: 0.0, speed: 0.0, alt: 0.0,
      fovDelta: 0.0, mode: 'free', takeover: false, poseMode: 'wing',
      maneuver: null, wakeEvent: null, sfxEvent: null,
      thermalInfluence: 0.0, activeThermalId: null, cloudVeilAlpha: 0.0, climb: 0.0
    };
    this._compBuf = { active: false, x: 0.0, y: 0.0, z: 0.0, yaw: 0.0, speed: 0.0, maxBirds: 0 };
    this._shadowCache = { x: -999999, z: -999999, total: -1 };
    this._camLevelCache = { x: -999999, z: -999999, total: -1, level: 0 };
    this._sgCache = Array.from({ length: 128 }, () => ({ qx: NaN, qz: NaN, tot: -1, sky: '', y: 0 }));
    this._leapAheadX = -999999;
    this._leapAheadZ = -999999;
    this._liftCache = { x: -999999, z: -999999, cx: -999999, cz: -999999, total: -1, lift: 0 };
    this._leapOpts = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, groundY: 0, aheadGroundY: 0, skyPlace: null, flying: false, indoor: false, sprint: false };
    this._leapTrig = { trigger: true, dropHeight: 0, deployMode: 'wing', launchSpeed: 0, forwardX: 0, forwardZ: 0 };
    this._actorOpts = {
      time: 0, earned: false, speed: 0, disp: 0, air: 0, bank: 0, climb: 0, soft: false,
      headingDelta: 0, footDiffL: 0, footDiffR: 0, crouch: 0, flare: 0, landBend: 0,
      velocityX: 0, velocityZ: 0, yaw: 0, flightMode: 'free', season: 1, indoor: false,
      shoulderSide: 0, contactShadow: 0.24
    };
    this._lastAvoidance = { steerX: 0, steerZ: 0, brushing: false, shoulderSide: 0, minClearance: Infinity };
    this.style = normalizeTravelerStyle(null);

    this.root = new T.Group(); park.scene.add(this.root);
    this.trail = trail(this.root);
    this.shadow = new T.Mesh(new T.PlaneGeometry(1.3, 0.96), new T.MeshBasicMaterial({
      map: haloMap(), transparent: true, color: 0x18211d, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    }));
    this.shadow.userData.ownMaterial = true; this.shadow.userData.noOcclude = true; this.root.add(this.shadow);
    this.map = null; this.gates = []; this.cooldown = 0; this.targetPitch = null;

    // v1.27 5-mode flight controller & 6-route auto-cinematic camera
    this.modeCtrl = new FlightModeController(park, T);
    this.cinematic = new CinematicCamera(park);
    const origCineStop = this.cinematic.stop.bind(this.cinematic);
    this.cinematic.stop = (reason = 'manual') => {
      const res = origCineStop(reason);
      if (res?.stopped && this._savedCinematicIndoor) {
        const saved = this._savedCinematicIndoor;
        this._savedCinematicIndoor = null;
        if (!['atlas', 'flight', 'warp', 'begin', 'move', 'glide'].includes(reason)) {
          this._restoreCinematicIndoor(saved);
        }
      }
      return res;
    };
    this._canopyBurstAt = -10;
  }

  get active() { return this.phase !== 'ground'; }

  setup(data) {
    this.first = !!data.first;
    this.earned = !!data.wings;
    this.style = normalizeTravelerStyle(data.travelerStyle || null);
    this.change(data.look || { hair: 0, skin: 0, outfit: 0 }, this.style);
  }

  change(look, style = undefined) {
    if (style !== undefined) this.style = normalizeTravelerStyle(style);
    if (this.actor) { this.actor.root.removeFromParent(); this.actor.dispose(); }
    this.look = { ...look };
    this.actor = new Traveler(this.look, this.style);
    this.root.add(this.actor.root);
    this.park.props?.reattachAfterLookChange();
    this.park.shadows();
    this.park.lastStill = null;
  }

  applyStyle(styleObj) {
    this.style = normalizeTravelerStyle(styleObj);
    if (this.actor) {
      this.actor.applyStyle(this.style);
      this.park.props?.reattachAfterLookChange();
      this.park.shadows();
      this.park.markDirty?.();
    }
    return this.style;
  }

  setHeightFast(h) {
    this.style = normalizeTravelerStyle({ ...this.style, h });
    if (this.actor) {
      this.actor.setHeightFast(h);
      this.park.markDirty?.();
    }
    return this.style;
  }

  // ---- v1.27 5-Mode Flight API ----
  setFlightMode(modeId) {
    const res = this.modeCtrl.setMode(modeId);
    if (!res.ok) return res;
    if (res.mode==='cruise') this.park.resetSprint?.();
    this._glidePitch = null;
    this.cruise = res.mode === 'cruise';
    if (Number.isFinite(this.park.y)) {
      this.alt = clamp(this.park.y, skyMin, skyMax);
    }
    if (res.mode === 'cruise') {
      this.glide = null;
      this.sign = -this.park.z > (this.park.map?.length || 94) - 4 ? -1 : 1;
    }
    const meta = FLIGHT_MODES.find(m => m.id === res.mode);
    if (meta && this.active) {
      this.message(`已切换飞行模式 · ${meta.fullName}（${meta.desc}）`);
    }
    this.park.events.flightMode?.(res.mode);
    this.park.markDirty?.();
    return res;
  }

  getFlightMode() {
    return this.modeCtrl.getMode();
  }

  // ---- v1.27 7-Emote API (with contextual guards & natural fallbacks) ----
  _hasNearbySupportForLean(x, z) {
    const p = this.park;
    if (p.indoor) return true;
    for (let i = 0; i < (p.obstacles?.length || 0); i++) {
      const ob = p.obstacles[i];
      if (!ob) continue;
      if (Math.hypot(x - ob.x, z - ob.z) <= (ob.r || 0.35) + 2.15) return true;
    }
    for (let i = 0; i < (p.crowns?.length || 0); i++) {
      const c = p.crowns[i];
      if (c && Math.hypot(x - c.position.x, z - c.position.z) <= 2.6) return true;
    }
    return false;
  }

  _hasNearbyAnimalForPet(x, z) {
    const p = this.park;
    if (p.room === 'hut') {
      const cp = p.catWorldPos || { x: dwellings.hut.x - 1.487, z: dwellings.hut.z - 1.046 };
      return Math.hypot(x - cp.x, z - cp.z) <= 3.5;
    }
    if (p.indoor) return false;
    if (p._wildlifeActors?.deer?.length) {
      for (const d of p._wildlifeActors.deer) {
        if (d?.pos && Math.hypot(x - d.pos.x, z - d.pos.z) <= 3.5) return true;
      }
    }
    if (p.interactive?.length) {
      for (const it of p.interactive) {
        if ((it.action?.type === 'rabbit' || it.action?.type === 'deer') && it.point && Math.hypot(x - it.point.x, z - it.point.z) <= 3.5) {
          return true;
        }
      }
    }
    return false;
  }

  triggerEmote(emoteId, context = {}) {
    if (!this.actor) return { ok: false, reason: 'no_actor' };
    const p = this.park;
    if (this.active) {
      this.message('请先落地后再做出林间互动动作');
      return { ok: false, reason: 'flying' };
    }
    if (p.seated || p.mode === 'sit') {
      this.message('请先起身后再做出林间互动动作');
      return { ok: false, reason: 'seated' };
    }
    if (p.spyglassMode || p.telescopeMode) {
      this.message('请先收起观景镜或望远镜后再做出动作');
      return { ok: false, reason: 'viewing' };
    }
    if (p.weekTour) {
      this.message('请先结束本周林地漫游后再做出动作');
      return { ok: false, reason: 'weektour' };
    }

    const extraCtx = { ...context };
    if (emoteId === 'sit_grass' && !p.indoor) {
      if (p.skyPlace === 'skybridge') {
        this.message('星穹云殿白石台面微凉，不妨到山谷草坡或云端浮岛草地上静坐');
        return { ok: false, reason: 'surface' };
      }
      const over = !p.skyPlace ? walkableOverride(p.x, p.z, p.total) : null;
      const owOver = !p.skyPlace && !over ? openWorldWalkableOverride(p.x, p.z, p.total) : null;
      const s = -p.z;
      const onMainBridge = !p.skyPlace && p.total >= 50 && s >= 14.5 && s <= 27.5 && Math.abs(p.x - track(s)) < 2.1;
      const onPier = !p.skyPlace && p.total >= 365 && p.x >= -20.6 && p.x <= -7.5 && Math.abs(p.z + 55) < 2.45;
      const badSurf = over && ['mirror-stones', 'waterfall-bridge', 'pavilion-west-stairs', 'pavilion-south-stairs', 'observatory-stairs', 'cliff-ramp'].includes(over.surface);
      if (badSurf || owOver?.walkable || onMainBridge || onPier) {
        this.message('脚下为水面步石、木桥或台阶，请移步至平缓草地再坐下小憩');
        return { ok: false, reason: 'surface' };
      }
      if (!p.skyPlace) {
        const hx = (this.sampleGround(p.x + 0.5, p.z) - this.sampleGround(p.x - 0.5, p.z));
        const hz = (this.sampleGround(p.x, p.z + 0.5) - this.sampleGround(p.x, p.z - 0.5));
        if (Math.hypot(hx, hz) > Math.tan(18 * Math.PI / 180)) {
          this.message('此处坡面偏陡，到身旁平缓草坡上坐下更安稳');
          return { ok: false, reason: 'slope' };
        }
      }
    } else if (emoteId === 'pick_leaf' && !p.indoor) {
      if (p.skyPlace === 'skybridge') {
        this.message('星穹云殿四周并无林木落叶，回到林间或云端浮岛樱树下再拾叶吧');
        return { ok: false, reason: 'no_leaves' };
      }
    } else if (emoteId === 'cliff_gaze' && !p.indoor) {
      if (!p.skyPlace && Math.hypot(p.x + 37.0, p.z - sanctuaryZ(-84)) < 7.8) {
        this.message('水晶秘窟岩穹幽深，走出洞口迎风远眺更开阔');
        return { ok: false, reason: 'enclosed' };
      }
      if (!p.skyPlace && Math.hypot(p.x + 74.0, p.z + 92.0) < 10.5 && p.x < -65.5) {
        this.message('溶洞大厅岩穹幽深，走出洞口迎风远眺更开阔');
        return { ok: false, reason: 'enclosed' };
      }
    } else if (emoteId === 'lean_read') {
      if (!this._hasNearbySupportForLean(p.x, p.z)) {
        extraCtx.variant = 'stand';
        extraCtx.notice = '停步展开随身手卷静静阅读 · 移动或按 Esc 随时收卷';
      }
    } else if (emoteId === 'pet') {
      if (!this._hasNearbyAnimalForPet(p.x, p.z)) {
        extraCtx.variant = 'wave';
        extraCtx.notice = '向林间清风轻轻挥手致意';
      }
    }

    if (this.cinematic.active) this.cinematic.stop('emote');
    if (p.mode === 'auto') p.setMode('free');
    const res = this.actor.setEmote(emoteId, { indoor: !!p.indoor, flying: this.active, soft: !!p.soft, ...extraCtx });
    if (res?.ok) {
      p.delight?.reactToEmote?.(emoteId, extraCtx);
      const idx = Math.max(0, ['inspect', 'sit_grass', 'lean_read', 'tea_stretch', 'pet', 'pick_leaf', 'cliff_gaze'].indexOf(emoteId));
      p.events.sfx?.('emote', idx);
      if (res.notice) this.message(res.notice);
      p.events.emote?.(emoteId);
      p.markDirty?.();
    } else if (res?.reason === 'indoor') {
      this.message('这个动作更适合在户外林间或草地上舒展');
    }
    return res;
  }

  cancelEmote(reason = 'manual') {
    const res = this.actor?.physics?.cancelEmote(reason) || { cancelled: false };
    if (res.cancelled) {
      this.park.events.emote?.(null);
      this.park.markDirty?.();
    }
    return res;
  }

  getEmoteState() {
    const e = this.actor?.physics?.emote;
    return e ? { active: e.active, id: e.id, blend: e.blend, progress: e.progress, propKind: e.propKind, cancelReason: e.cancelReason } : { active: false, id: null };
  }

  // ---- v1.27 6-Route Auto-Cinematic API ----
  _restoreCinematicIndoor(saved) {
    const p = this.park;
    if (!p || !saved?.roomId) return;
    p.enter(saved.roomId, false);
    if (p.indoor) {
      p.x = saved.x; p.y = saved.y; p.z = saved.z;
      p.yaw = saved.yaw; p.pitch = saved.pitch;
      p.seated = saved.seated || null;
      p.standAt = saved.standAt || null;
      p.returnTo = saved.returnTo || null;
      p.mode = saved.seated ? 'sit' : 'free';
      p.keys.clear();
      p.updateRoom();
      p.events?.mode?.(p.mode);
      p.events?.room?.(p.room);
      p.markDirty?.();
    }
  }

  startCinematic(routeId, opts = {}) {
    const p = this.park;
    let savedIndoor = null;
    if (p.indoor) {
      savedIndoor = {
        roomId: p.indoor.id,
        x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
        seated: p.seated || null,
        standAt: p.standAt ? { ...p.standAt } : null,
        returnTo: p.returnTo ? { ...p.returnTo } : null
      };
      p.leave(false);
    }
    this.cancelEmote('cinematic');
    p.stopWeekTour?.();
    const res = this.cinematic.start(routeId, opts);
    if (res?.ok) {
      this._savedCinematicIndoor = savedIndoor;
    } else if (savedIndoor) {
      this._restoreCinematicIndoor(savedIndoor);
    }
    return res;
  }

  stopCinematic(reason = 'manual') {
    return this.cinematic.stop(reason);
  }

  getCinematicState() {
    return this.cinematic.getState();
  }

  // ---- Gentle Tree/Wall Shoulder-Avoidance Helper ----
  computeGroundAvoidance(x, z, moveX, moveZ) {
    if (!this.actor?.physics || this.active || this.park.indoor) {
      this._lastAvoidance.steerX = 0; this._lastAvoidance.steerZ = 0;
      this._lastAvoidance.brushing = false; this._lastAvoidance.shoulderSide = 0;
      this._lastAvoidance.minClearance = Infinity;
      return this._lastAvoidance;
    }
    const p = this.park;
    const obs = typeof p.getLocalBlocks === 'function' ? p.getLocalBlocks(x, z) : p.obstacles;
    if (!obs || !obs.length) {
      this._lastAvoidance.steerX = 0; this._lastAvoidance.steerZ = 0;
      this._lastAvoidance.brushing = false; this._lastAvoidance.shoulderSide = 0;
      this._lastAvoidance.minClearance = Infinity;
      return this._lastAvoidance;
    }
    const ao = this._avoidOpts;
    ao.x = x; ao.z = z; ao.moveX = moveX; ao.moveZ = moveZ;
    ao.obstacles = obs; ao.radius = 0.38;
    return this.actor.physics.computeAvoidance(ao, this._lastAvoidance);
  }

  setGroundSampler(fn) {
    this.groundSampler = typeof fn === 'function' ? fn : null;
  }

  sampleGround(x, z) {
    if (this.groundSampler) {
      const v = this.groundSampler(x, z);
      if (Number.isFinite(v)) return v;
    }
    const p = this.park;
    const tot = p.total;
    const sky = p.skyPlace || '';
    const qx = Math.round(x * 4), qz = Math.round(z * 4);
    const slot = this._sgCache[((qx * 73856093) ^ (qz * 19349663)) & 127];
    if (slot.qx === qx && slot.qz === qz && slot.tot === tot && slot.sky === sky) {
      return slot.y;
    }
    const y = p.walkHeight(x, z);
    slot.qx = qx; slot.qz = qz; slot.tot = tot; slot.sky = sky; slot.y = y;
    return y;
  }

  _findLandmark(id) {
    if (!id) return null;
    for (let i = 0; i < ALL_LANDMARK_DEFS.length; i++) {
      if (ALL_LANDMARK_DEFS[i].id === id) return ALL_LANDMARK_DEFS[i];
    }
    return null;
  }

  setArrivalFraming(defOrId) {
    const def = typeof defOrId === 'string' ? this._findLandmark(defOrId) : defOrId;
    if (!def) { this.arrivalFraming = null; return; }
    const f = mergeFraming(def);
    if (!f) { this.arrivalFraming = null; return; }
    const p = this.park;
    this.arrivalFraming = {
      id: def.id, def, framing: f,
      originX: p.x, originZ: p.z,
      releaseDist: f.releaseDist || 4.2,
      blend: 1
    };
    this.back = 0; this.camFootY = null;
    p.lastStill = null;
  }

  clearArrivalFraming() {
    this.arrivalFraming = null;
    this.park.lastStill = null;
  }

  _detectArrivalSanctuary(x, z) {
    const p = this.park;
    if (p.indoor || this.active) return null;
    for (const def of ALL_LANDMARK_DEFS) {
      if (def.sky) {
        if (p.skyPlace !== def.id) continue;
        if (def.visit && Math.hypot(x - def.visit.x, z - def.visit.z) < 2.2) return def;
      } else {
        if (p.skyPlace) continue;
        const pts = [def.visit, ...(def.altVisits || [])].filter(Boolean);
        for (const pt of pts) {
          if (Math.hypot(x - pt.x, z - pt.z) < 1.6) return def;
        }
      }
    }
    return null;
  }

  ensureSky() {
    if (!this.map && this.park.rig) this.map = new Airscape(this.park);
  }

  cleanSky() {
    this.map?.dispose(); this.map = null;
  }

  dispose() {
    this.cinematic?.dispose();
    this.modeCtrl?.dispose();
    this.cleanSky(); this.stopCourse(); this.clearBursts();
    if (this.actor) { this.actor.root.removeFromParent(); this.actor.dispose(); }
    disposeGroup(this.root);
    if (this.park) this.park._companionFlight = null;
  }

  message(text) { this.park.events.notice?.(text); }

  setPhase(phase) {
    this.park.airMotion?.reset();
    if(this.phase==='flying'&&phase!=='flying'&&!this.park._warpApplying)
      this.park.cancelFlightWork?.(false);
    this._glidePitch = null;
    this.boost=0;this.park.resetSprint?.();
    this.phase = phase; this.park.keys.clear(); this.resetOrbit(); this.park.lastStill = null;
    if (phase !== 'ground') this.cancelEmote('flight');
    this.park.events.flight?.(phase);
  }

  end(keepSky = false) {
    if (!this.active) return;
    this.stopCourse(); this.clearBursts();
    if (!keepSky) this.cleanSky();
    this.air = this.speed = this.bank = this.climb = this.vx = this.vz = this.vertical = 0;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.targetPitch = null; this.cruise = false; this.downLook = false; this.oblique = false; this.glide = null;
    this.cameraMode = 'follow'; this._orbitReturning = false;
    const wasCruise = this.modeCtrl.getMode() === 'cruise';
    if (wasCruise) {
      this.modeCtrl.setMode(this.modeCtrl.previousManualMode || 'free');
    }
    this.modeCtrl.resetTransient();
    this.park._companionFlight = null;
    // Set phase to 'ground' BEFORE syncing visuals so flying===false immediately hides all airborne overlays!
    this.setPhase('ground');
    this.modeCtrl.syncVisuals(this.park.time?.value || 0, 0, this.park, T);
    if (wasCruise) {
      this.park.events.flightMode?.(this.modeCtrl.getMode());
    }
    this.park.centre = undefined;
  }

  _checkHeadroomClear(x, z, out = null) {
    const p = this.park;
    const res = out || {};
    for (let i = 0; i < DWELLING_LIST.length; i++) {
      const h = DWELLING_LIST[i];
      if (p.total >= h.unlock && Math.abs(x - h.x) < h.w + 1.65 && Math.abs(z - h.z) < h.d + 2.85) {
        res.ok = false; res.reason = 'roof'; return res;
      }
    }
    if (Math.hypot(x + 38, z - sanctuaryZ(-112)) < 8.5) { res.ok = false; res.reason = 'worldtree'; return res; }
    if (Math.hypot(x - 16.8, z - sanctuaryZ(-11.5)) < 5.1) { res.ok = false; res.reason = 'pavilion'; return res; }
    // 飞瀑东侧的岩壁伸出潭面。地面高度只描述岩壁下的地表，不能直接当作展翼空间。
    if (Math.hypot(x - 26.1, z - sanctuaryZ(-22.2)) < 7.45) { res.ok = false; res.reason = 'falls'; return res; }
    if (Math.hypot(x - 37.5, z - sanctuaryZ(-39.8,'meadow')) < 6.25) { res.ok = false; res.reason = 'windmill'; return res; }
    if (Math.hypot(x + 37.0, z - sanctuaryZ(-84)) < 8.2) { res.ok = false; res.reason = 'grotto'; return res; }
    if (Math.hypot(x - 37.2, z - sanctuaryZ(-94.2)) < 3.1 || Math.hypot(x - 41.8, z - sanctuaryZ(-92)) < 2.6) { res.ok = false; res.reason = 'cliff'; return res; }
    if (Math.hypot(x + 74.0, z + 92.0) < 10.5) { res.ok = false; res.reason = 'deepcavern'; return res; }
    if (Math.hypot(x - 54.4, z + 160.3) < 3.2) { res.ok = false; res.reason = 'hotspring'; return res; }
    if (Math.hypot(x - 77.6, z + 77.6) < 3.2) { res.ok = false; res.reason = 'bamboospring'; return res; }
    res.ok = true; res.reason = null; return res;
  }

  _findNearbyClearSpot(x, z, preferRadOut = null) {
    const p = this.park;
    if (p.canStand(x, z) && this._checkHeadroomClear(x, z).ok) return { x, z, dist: 0 };
    let best = null, bestDist = Infinity;
    if (preferRadOut) {
      const { cx, cz, minR } = preferRadOut;
      const dx = x - cx, dz = z - cz, len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len;
      for (const r of [minR + 0.5, minR + 1.2, minR + 2.0]) {
        const nx = cx + ux * r, nz = cz + uz * r;
        const d = Math.hypot(nx - x, nz - z);
        if (d <= MAX_SAFE_SHIFT && p.canStand(nx, nz) && this._checkHeadroomClear(nx, nz).ok) {
          best = { x: nx, z: nz, dist: d }; bestDist = d; break;
        }
      }
    }
    if (z <= 12) {
      const sHere = clamp(-z, 0, p.worldLength());
      const tx = track(sHere);
      if (Math.hypot(tx - x, 0) <= MAX_SAFE_SHIFT && p.canStand(tx, -sHere) && this._checkHeadroomClear(tx, -sHere).ok) {
        const d = Math.abs(tx - x);
        if (d < bestDist) { best = { x: tx, z: -sHere, dist: d }; bestDist = d; }
      }
    }
    for (const rad of [2.4, 4.2, 6.0, 7.8, 9.3]) {
      if (rad > bestDist) break;
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16, nx = x + Math.cos(a) * rad, nz = z + Math.sin(a) * rad;
        if (p.canStand(nx, nz) && this._checkHeadroomClear(nx, nz).ok) {
          if (rad < bestDist) { best = { x: nx, z: nz, dist: rad }; bestDist = rad; }
        }
      }
    }
    return best;
  }

  _clearOcarinaBeforeFlight() {
    const pr = this.park?.props;
    if (!pr) return;
    pr.stopMelody?.();
    if (pr.ocarinaOn) {
      pr.ocarinaOn = false;
      pr.detachOcarinaVisual?.();
      this.park.events.propsChanged?.();
    }
  }

  launch() {
    this.park.interruptWarp?.();
    if (this.active) return;
    const p = this.park;
    if (this.cinematic.active) this.cinematic.stop('flight');
    this.cancelEmote('flight');
    this._clearOcarinaBeforeFlight();
    this.modeCtrl.resetTransient();
    if (p.indoor) p.leave(false);
    const fromSky = p.skyPlace;
    p.telescopeMode = false; p.spyglassMode = false;
    this.arrivalFraming = null;
    if (fromSky) {
      const skyDef = this._findLandmark(fromSky);
      const baseY = Number.isFinite(skyDef?.y) ? skyDef.y : (fromSky === 'skybridge' ? 38.5 : fromSky === 'cloudchain' ? 33.5 : 27.5);
      p.mode = 'free'; p.keys.clear(); p.skyPlace = null;
      this.take = { y: baseY, pitch: p.pitch, sky: true };
      this.elapsed = 0; this.alt = clamp(baseY + 6.2, skyLaunchMin, skyMax); this.air = 0; this.heading = p.yaw;
      this.vx = this.vz = this.vertical = this.bank = this.climb = 0;
      this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
      this.sign = 1; this.targetPitch = null; this.downLook = false; this.oblique = false; this.cameraMode = 'follow'; this.glide = null;
      p.events.sfx?.(this.modeCtrl.getMode() === 'sword' ? 'sword' : 'wings', 0);
      this.setPhase('launch'); p.syncCells(true); p.shadows();
      return;
    }
    p.setMode('free');
    const head = this._checkHeadroomClear(p.x, p.z);
    const b = OPEN_WORLD_BOUNDS;
    const inCoreTrail = p.z <= 6 && Math.abs(p.x - track(clamp(-p.z, 0, p.worldLength()))) <= 1.22;
    const blocked = !head.ok || (!inCoreTrail && !p.canStand(p.x, p.z)) || p.z > b.maxZ;
    if (blocked) {
      const prefer = head.reason === 'worldtree' ? { cx: -38, cz: sanctuaryZ(-112), minR: 8.8 } : null;
      const safe = this._findNearbyClearSpot(p.x, p.z, prefer);
      if (!safe) {
        this.message('头顶或周围空间受限，请走到附近开阔处再展翼起飞');
        return;
      }
      if (safe.dist > 0.1) {
        p.setAt(-safe.z, safe.x, p.z <= 12 ? facing(-safe.z) : p.yaw, 0.03, false);
        this.arrivalFraming = null;
        if (!head.ok) this.message('已移至身旁开阔空地展翼起飞');
      }
    }
    this.take = { y: p.walkHeight(p.x, p.z), pitch: p.pitch };
    this.elapsed = 0; this.alt = clamp(Math.max(16.8, this.take.y + 13.5), skyLaunchMin, skyMax); this.air = 0; this.heading = p.yaw;
    this.vx = this.vz = this.vertical = this.bank = this.climb = 0;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.sign = 1; this.targetPitch = null; this.downLook = false; this.oblique = false; this.cameraMode = 'follow'; this.glide = null;
    p.events.sfx?.(this.modeCtrl.getMode() === 'sword' ? 'sword' : 'wings', 0);
    this.setPhase('launch'); p.syncCells(true); p.shadows();
  }

  // Cliff Leap -> Mid-Air Wing Unfurl / Sword Summon automatic deployment!
  launchFromCliffLeap(leapInfo) {
    if (this.active) return;
    const p = this.park;
    this.cancelEmote('flight');
    this._clearOcarinaBeforeFlight();
    this.modeCtrl.resetTransient();
    this.arrivalFraming = null;
    const startY = p.y;
    p.mode = 'free'; p.skyPlace = null; p.telescopeMode = false; p.spyglassMode = false;
    this.take = { y: startY, pitch: p.pitch };
    this.elapsed = 0;
    this.alt = clamp(startY + 2.4, skyMin, skyMax);
    this.air = 0.28;
    this.heading = p.yaw;
    this.vx = (leapInfo.forwardX || Math.sin(p.yaw)) * (leapInfo.launchSpeed || 7.2);
    this.vz = (leapInfo.forwardZ || -Math.cos(p.yaw)) * (leapInfo.launchSpeed || 7.2);
    this.speed = Math.hypot(this.vx, this.vz);
    this.vertical = -1.6;
    this.bank = 0; this.climb = -0.15;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.sign = 1; this.targetPitch = null; this.downLook = false; this.oblique = false; this.cameraMode = 'follow'; this.glide = null;
    const isSword = leapInfo.deployMode === 'sword';
    p.events.sfx?.(isSword ? 'sword' : 'wings', 0);
    this.setPhase('flying');
    p.syncCells(true); this.ensureSky(); this.map?.update(0);
    this.message(isSword ? '凌崖纵跃 · 青玉飞剑已凝于足下！' : '凌崖纵跃 · 空中自动展翼滑翔！');
  }

  startBridgeGlide(targetId) {
    const p = this.park;
    if (this.cinematic.active) this.cinematic.stop('glide');
    this._clearOcarinaBeforeFlight();
    this.modeCtrl.resetTransient();
    const toBridge = targetId === 'skybridge';
    const start = toBridge ? { x: 1.5, y: 28.8, z: sanctuaryZ(-47.5) } : { x: 18.2, y: 39.5, z: sanctuaryZ(-61.2) };
    const end = toBridge ? { x: 20.85, y: 38.5, z: sanctuaryZ(-61.65) } : { x: -7.9, y: 27.5, z: sanctuaryZ(-39.8) };
    this.stopCourse(); this.clearBursts();
    this.arrivalFraming = null;
    p.mode = 'free'; p.keys.clear(); p.skyPlace = null; p.telescopeMode = false; p.spyglassMode = false;
    p.x = start.x; p.y = start.y + 1.6; p.z = start.z;
    p.yaw = Math.atan2(end.x - start.x, -(end.z - start.z)); p.pitch = -0.08;
    this.air = 1; this.alt = start.y + 2; this.heading = p.yaw; this.elapsed = 0;
    this.vx = this.vz = this.vertical = this.bank = this.climb = 0;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.cruise = false; this.downLook = false; this.oblique = false; this.cameraMode = 'follow'; this.targetPitch = null;
    this.glide = { start, end, targetId, t: 0, dur: p.soft ? 1.2 : 4.6 };
    p.events.sfx?.('wings', 0);
    this.setPhase('flying'); p.syncCells(true); this.ensureSky(); this.map?.update(0);
    this.message('正沿星光虹桥滑翔前往「' + (toBridge ? '星穹云殿与虹桥' : '云端浮岛') + '」· 按 WASD 可随时手动接管');
  }

  launchUpdraft(targetAlt = 30) {
    const p = this.park;
    if (this.active) { this.nudge(Math.max(8, targetAlt - p.y)); return; }
    if (p.indoor) p.leave(false);
    this._clearOcarinaBeforeFlight();
    this.modeCtrl.resetTransient();
    this.arrivalFraming = null;
    p.mode = 'free'; p.keys.clear(); p.skyPlace = null; p.telescopeMode = false; p.spyglassMode = false;
    this.take = { y: p.walkHeight(p.x, p.z), pitch: p.pitch };
    this.elapsed = 0; this.alt = clamp(targetAlt, skyLaunchMin, skyMax); this.air = 0; this.heading = p.yaw;
    this.vx = this.vz = this.vertical = this.bank = this.climb = 0;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.sign = 1; this.targetPitch = null; this.oblique = false; this.cameraMode = 'follow';
    this.setPhase('launch'); p.syncCells(true); p.shadows();
  }

  launchAt(x, z, targetAlt = 24, yaw = 0, pitch = -0.32) {
    const p = this.park;
    p.interruptWarp?.();
    if(!p._warpApplying)p.cancelFlightWork?.(false);
    if (this.cinematic.active) this.cinematic.stop('flight');
    this._clearOcarinaBeforeFlight();
    this.modeCtrl.resetTransient();
    this.stopCourse(); this.clearBursts();
    this.arrivalFraming = null;
    if (p.indoor) {
      p.indoor = null; p.room = null; p.seated = null; p.standAt = null; p.returnTo = null;
      p.events.room?.(null);
    }
    p.mode = 'free'; p.keys.clear(); p.skyPlace = null; p.telescopeMode = false; p.spyglassMode = false;
    p.seated = null; p.standAt = null; p.yawVel = 0; p.pitchVel = 0;
    const b = OPEN_WORLD_BOUNDS;
    p.x = clamp(x, b.minX, b.maxX);
    p.z = clamp(z, -Math.max(-b.minZ, p.worldLength() + 1), b.maxZ);
    // 旧版收藏可能指向北侧带外。沿其经线停在山脊，不横移到另一处山谷。
    if(p.z<b.minZ&&Math.abs(p.x-track(-p.z))>52)p.z=b.minZ;
    p.yaw = yaw; p.pitch = clamp(pitch, -1.49, 0.38);
    const ground = p.walkHeight(p.x, p.z);
    this.alt = clamp(Math.max(targetAlt, ground + 12), skyLaunchMin, skyMax);
    p.y = this.alt;
    this.take = { y: ground, pitch: p.pitch };
    this.elapsed = 0; this.air = 1; this.heading = yaw;
    this.vx = this.vz = this.vertical = this.bank = this.climb = this.speed = 0;
    this.takeoffCrouch = this.landingFlare = this.landingBend = 0;
    this.sign = 1; this.targetPitch = null; this.cruise = false; this.oblique = false; this.cameraMode = 'follow';
    this.setPhase('flying');
    p.syncCells(true); p.shadows(); p.lodZ = Infinity;
    this.ensureSky(); this.map?.update(0);
    p.events.mode?.('free');
  }

  _evaluateLandingCandidate(x, z, y, out = null) {
    const p = this.park;
    if (out && Math.abs(x - this._landCacheX) < 0.12 && Math.abs(z - this._landCacheZ) < 0.12 &&
        Math.abs(y - this._landCacheY) < 0.4 && p.total === this._landCacheTotal) {
      return out;
    }
    const res = out || {};
    if (Math.hypot(x - 24.0, z - sanctuaryZ(-66.0)) < 11.5 && y > 32.5) {
      res.valid = true; res.x = clamp(x, 18.2, 29.5); res.y = 38.5; res.z = clamp(z, sanctuaryZ(-71.5), sanctuaryZ(-61.5)); res.toSky = 'skybridge';
    } else if ((Math.hypot(x-cloudChain.x,z-cloudChain.z)<10.8 || nearIslet(chainIslets[0],x,z) || nearIslet(chainIslets[1],x,z)) && y > 28.5) {
      res.valid = true; placeChainLanding(x,z,res); res.toSky = 'cloudchain';
    } else if (Math.hypot(x + 4.5, z - sanctuaryZ(-42.0)) < 10.8 && y > 22.5) {
      res.valid = true; res.x = clamp(x, -9.1, 0.1); res.y = 27.5; res.z = clamp(z, sanctuaryZ(-46.5), sanctuaryZ(-36.6)); res.toSky = 'skyisland';
    } else {
      const b = OPEN_WORLD_BOUNDS;
      const lx = clamp(x, b.minX, b.maxX);
      const lz = clamp(z, -Math.max(-b.minZ, p.worldLength()), b.maxZ);
      const valid = p.canStand(lx, lz) && this._checkHeadroomClear(lx, lz, this._headBuf).ok;
      res.valid = valid; res.x = lx; res.y = p.walkHeight(lx, lz); res.z = lz; res.toSky = null;
    }
    if (out) {
      this._landCacheX = x; this._landCacheY = y; this._landCacheZ = z; this._landCacheTotal = p.total;
    }
    return res;
  }

  land() {
    this.park.interruptWarp?.();
    if (!this.active || this.phase === 'landing') return;
    const p = this.park;
    this.stopCourse(); this.cruise = false; this.oblique = false; this.downLook = false; this.cameraMode = 'follow'; this.targetPitch = null;
    if (this.modeCtrl.getMode() === 'cruise') {
      this.modeCtrl.setMode(this.modeCtrl.previousManualMode || 'free');
    }
    const lookTime = this.speed > 0.8 ? clamp(1.2, 1.0, 1.6) : 0;
    const rawLeadX = this.vx * lookTime, rawLeadZ = this.vz * lookTime;
    const leadLen = Math.hypot(rawLeadX, rawLeadZ);
    const leadScale = leadLen > 8.5 ? 8.5 / leadLen : 1;
    const predX = p.x + rawLeadX * leadScale, predZ = p.z + rawLeadZ * leadScale;

    if ((Math.hypot(predX - 24.0, predZ - sanctuaryZ(-66.0)) < 11.5 || Math.hypot(p.x - 24.0, p.z - sanctuaryZ(-66.0)) < 12.5) && p.y > 32.5) {
      let lx = clamp(Math.hypot(predX - 24, predZ - sanctuaryZ(-66)) < 10 ? predX : p.x, 18.2, 29.5);
      let lz = clamp(Math.hypot(predX - 24, predZ - sanctuaryZ(-66)) < 10 ? predZ : p.z, sanctuaryZ(-71.5), sanctuaryZ(-61.5));
      if (Math.hypot(lx - 24, lz - sanctuaryZ(-66)) < 1.8 || Math.hypot(lx - 24, lz - sanctuaryZ(-66)) > 7.9) { lx = 19.6; lz = sanctuaryZ(-62.5); }
      this.drop = { x: lx, z: lz, y: 38.5, fromX: p.x, fromY: p.y, fromZ: p.z, toSky: 'skybridge',
        yaw: p.yaw, pitch: p.pitch, air: this.air, approach: Math.max(0.26, Math.hypot(lx - p.x, lz - p.z) / 8.8) };
      this.elapsed = 0; this.setPhase('landing');
      return;
    }
    const {x:chainX,z:chainZ}=cloudChain;
    const nearSat1 = nearIslet(chainIslets[0],predX,predZ) || nearIslet(chainIslets[0],p.x,p.z,.3);
    const nearSat2 = nearIslet(chainIslets[1],predX,predZ) || nearIslet(chainIslets[1],p.x,p.z,.3);
    if ((Math.hypot(predX - chainX, predZ - chainZ) < 10.8 || Math.hypot(p.x - chainX, p.z - chainZ) < 11.8 || nearSat1 || nearSat2) && p.y > 28.5) {
      const lead = Math.hypot(predX-chainX,predZ-chainZ)<9.5;
      const spot={};
      placeChainLanding(lead?predX:p.x,lead?predZ:p.z,spot);
      if (nearSat1 || nearSat2) this.message('卫星浮岛较小，已平稳引导降落在云海浮岛链主岛');
      this.drop = { ...spot, fromX: p.x, fromY: p.y, fromZ: p.z, toSky: 'cloudchain',
        yaw: p.yaw, pitch: p.pitch, air: this.air, approach: Math.max(0.26, Math.hypot(spot.x - p.x, spot.z - p.z) / 8.8) };
      this.elapsed = 0; this.setPhase('landing');
      return;
    }
    const skyX = -4.5, skyY = 27.5, skyZ = sanctuaryZ(-42);
    if ((Math.hypot(predX - skyX, predZ - skyZ) < 10.8 || Math.hypot(p.x - skyX, p.z - skyZ) < 11.8) && p.y > 22.5) {
      let lx = clamp(Math.hypot(predX - skyX, predZ - skyZ) < 9.5 ? predX : p.x, skyX - 4.6, skyX + 4.6);
      let lz = clamp(Math.hypot(predX - skyX, predZ - skyZ) < 9.5 ? predZ : p.z, skyZ - 4.5, skyZ + 5.4);
      if (Math.hypot(lx - skyX, lz - (skyZ - 1.2)) < 1.4 || Math.hypot(lx - skyX, lz - skyZ) > 7.2) { lx = -4.5; lz = sanctuaryZ(-36.6); }
      this.drop = { x: lx, z: lz, y: skyY, fromX: p.x, fromY: p.y, fromZ: p.z, toSky: 'skyisland',
        yaw: p.yaw, pitch: p.pitch, air: this.air, approach: Math.max(0.26, Math.hypot(lx - p.x, lz - p.z) / 8.8) };
      this.elapsed = 0; this.setPhase('landing');
      return;
    }
    const b = OPEN_WORLD_BOUNDS;
    const minZ = -Math.max(-b.minZ, p.worldLength());
    const candPredX = clamp(predX, b.minX, b.maxX);
    const candPredZ = clamp(predZ, minZ, b.maxZ);
    const candHereX = clamp(p.x, b.minX, b.maxX);
    const candHereZ = clamp(p.z, minZ, b.maxZ);
    let chosen = null, shifted = false;
    if (p.canStand(candPredX, candPredZ) && this._checkHeadroomClear(candPredX, candPredZ).ok) {
      chosen = { x: candPredX, z: candPredZ };
    } else if (p.canStand(candHereX, candHereZ) && this._checkHeadroomClear(candHereX, candHereZ).ok) {
      chosen = { x: candHereX, z: candHereZ };
    } else {
      const near = this._findNearbyClearSpot(candHereX, candHereZ);
      if (near) { chosen = { x: near.x, z: near.z }; shifted = near.dist > 0.5; }
    }
    if (!chosen) {
      // 拒降时保留水平惯性，由正常飞行阻尼接管，避免越过水面时突然停住。
      this.message('脚下为水面或屋顶区域，请飞至身旁开阔地面或林径上方再按 F 降落');
      return;
    }
    const lx = chosen.x, lz = chosen.z;
    if (shifted) this.message('已自动调整至身旁开阔空地平稳降落');
    // 只有林径附近才转向主路。在瀑布北侧和风车旁留出跟拍镜头的空间。
    let arrivalYaw = Math.abs(lx-track(-lz))<3.4 && lz<=6 ? facing(-lz) : p.yaw;
    for(const [cx,cz,r] of [[26.1,sanctuaryZ(-22.2),7.1],[37.5,sanctuaryZ(-39.8,'meadow'),5.8]]){
      const rearX=lx-Math.sin(arrivalYaw)*4.4,rearZ=lz+Math.cos(arrivalYaw)*4.4;
      if(Math.hypot(rearX-cx,rearZ-cz)<r)arrivalYaw=Math.atan2(cx-lx,lz-cz);
    }
    this.drop = { x: lx, z: lz, y: p.walkHeight(lx, lz), fromX: p.x, fromY: p.y, fromZ: p.z, toSky: null,
      yaw: p.yaw, arrivalYaw, pitch: p.pitch, air: this.air, approach: Math.max(0.24, Math.hypot(lx - p.x, lz - p.z) / 9.2) };
    this.elapsed = 0; this.setPhase('landing');
  }

  toggle() { if (this.active) this.land(); else this.launch(); }

  orbit(dx, dy) {
    if (this.cinematic.active) this.cinematic.stop('orbit');
    if (this.first || this.park.indoor) return;
    this._orbitReturning = false;
    if (!this.downLook) {
      this.oblique = false;
      this.targetPitch = null;
      this.cameraMode = 'orbit';
    }
    this.park.interruptWarp?.();
    if (this.park.soft || this.active && this.park.steadyFlight) {
      this.turn = wrap(this.turn + dx); this.tilt = clamp(this.tilt + dy, -1.27, 1.27);
      this.turnVel = this.tiltVel = 0;
    } else {
      this.turn = wrap(this.turn + dx * 0.72); this.tilt = clamp(this.tilt + dy * 0.72, -1.27, 1.27);
      this.turnVel = clamp(this.turnVel * 0.45 + dx * 4.6, -3.2, 3.2);
      this.tiltVel = clamp(this.tiltVel * 0.45 + dy * 4.6, -2.4, 2.4);
    }
    this.park.lastStill = null;
  }

  zoomBy(delta) {
    this.desiredDistance = clamp(this.desiredDistance + delta, 2.63, 5.25);
    if (this.park.soft) this.distance = this.desiredDistance;
    this.park.lastStill = null;
  }

  returnToFollow() {
    if (this._glidePitch !== null) { this.park.pitch=this._glidePitch; this._glidePitch=null; }
    this.downLook = false; this.oblique = false; this.targetPitch = null;
    this.cameraMode = 'follow';
    if (this.park.soft) {
      this.turn = 0; this.tilt = 0; this.turnVel = 0; this.tiltVel = 0; this._orbitReturning = false;
    } else {
      this.turnVel = 0; this.tiltVel = 0; this._orbitReturning = Math.abs(this.turn) > 1e-3 || Math.abs(this.tilt) > 1e-3;
    }
    this.park.lastStill = null;
  }

  resetOrbit() {
    this.turn = 0; this.tilt = 0; this.turnVel = 0; this.tiltVel = 0; this._orbitReturning = false;
    if (!this.downLook && !this.oblique) this.cameraMode = 'follow';
    this.park.lastStill = null;
  }

  setCameraMode(mode) {
    if (mode === 'topdown') { if (!this.downLook) this.topDown(); return; }
    if (mode === 'oblique') { if (!this.oblique) this.toggleOblique(); return; }
    if (mode === 'orbit') {
      this.downLook = false; this.oblique = false; this.targetPitch = null; this.cameraMode = 'orbit'; this._orbitReturning = false;
      this.park.markDirty?.();
      return;
    }
    this.returnToFollow();
    this.park.markDirty?.();
  }

  toggleOblique() {
    this.resetOrbit();
    this.oblique = !this.oblique;
    if (this.oblique) {
      this.downLook = false;
      this.cameraMode = 'oblique';
      this.targetPitch = -0.66;
    } else {
      this.cameraMode = 'follow';
      this.targetPitch = -0.46;
    }
    this.park.markDirty?.();
  }

  view() {
    this.resetOrbit();
    this.first = !this.first; this.park.lastStill = null; this.park.shadows();
    this.park.events.look?.(); this.message(this.first ? '第一人称视角' : '第三人称跟拍');
  }

  stopCourse() {
    for (const item of this.gates) if (!item.taken) disposeGroup(item.group);
    this.gates = []; this.course = null;
  }

  challenge(randomRoute = false) {
    const p = this.park;
    if (this.course) { this.stopCourse(); this.cruise = false; return; }
    if (!randomRoute || !this.active) { p.home(); this.launch(); }
    const marks = randomRoute ? Array.from({ length: 5 }, (_, i) => {
      const s = clamp(14 + i * 16 + (Math.random() - 0.5) * 6, 12, Math.max(78, p.map.length - 4));
      const x = (Math.random() - 0.5) * 14;
      const base = terrain(track(s) + x, -s, p.total);
      return [s, Math.max(16.5, base + 13.5) + Math.random() * 7.5, x];
    }) : [[15, 16.8, 0], [31, 18.8, -3.1], [46, 16.1, 1.5], [62, 19.2, 4.3], [79, 17.4, 0]];
    for (const [s, y, x] of marks) this.gates.push(gate(this.root, track(s) + x, y, -s));
    this.course = { score: 0, random: randomRoute }; this.cruise = false;
    const first = this.gates[0].group.position;
    p.yaw = Math.atan2(first.x - p.x, -(first.z - p.z));
    this.message(randomRoute ? '随风寻光 · 5 道全新云环已展开，可用巡航引路' : '穿过 5 道光环收集金叶　·　可用巡航引路');
  }

  clearBursts() {
    for (const b of this.bursts) disposeGroup(b.group);
    this.bursts = [];
  }

  collectGate(g) {
    const p = this.park;
    if (p.soft) { disposeGroup(g.group); return; }
    const materials = new Set();
    g.group.traverse(node => {
      if (node.material) {
        node.material.transparent = true;
        materials.add(node.material);
      }
    });
    this.bursts.push({ group: g.group, start: p.elapsed, materials: [...materials].map(m => [m, m.opacity]) });
  }

  handleGates(dt) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i], age = (this.park.elapsed - b.start) / 0.51;
      if (age >= 1) {
        disposeGroup(b.group); this.bursts.splice(i, 1);
      } else {
        b.group.scale.setScalar(1 + age * 0.53);
        for (const [m, opacity] of b.materials) m.opacity = opacity * (1 - age);
      }
    }
    if (!this.course) return;
    const p = this.park;
    this.gates.forEach(({ group, leaf }, i) => {
      const diff = i - this.course.score;
      if (diff < 0) return;
      group.visible = diff === 0 || diff === 1;
      group.scale.setScalar(diff === 0 ? 1 : 0.62);
      if (!p.soft) { leaf.rotation.y += dt * 1.42; group.rotation.z += dt * 0.15; }
    });
    const pos = this.gates[this.course.score].group.position;
    const d = Math.hypot(p.x - pos.x, p.y + 1 - pos.y, p.z - pos.z);
    this.course.distance = Math.round(d); this.course.delta = wrap(Math.atan2(pos.x - p.x, pos.z - p.z) - p.yaw);
    if (Math.hypot(p.x - pos.x, p.y + 1 - pos.y) < 3.1 && Math.abs(p.z - pos.z) < 0.92 && this.phase === 'flying') {
      const gateObj = this.gates[this.course.score]; gateObj.taken = true; this.collectGate(gateObj);
      p.events.sfx?.('note', this.course.score);
      if (++this.course.score === this.gates.length) {
        const wasRandom = this.course.random;
        this.stopCourse(); this.cruise = false;
        this.message(wasRandom ? '随风寻光完成 · 穿过了一程全新云路' : p.atlas.revision === -1 ? '试飞完成 · 收齐了 5 枚金叶' : '金叶收齐 · 点亮了星光翼迹');
        if (p.atlas.revision !== -1 && !wasRandom) { this.earned = true; p.events.look?.(); }
      } else this.message('拾到金叶　' + this.course.score + ' / 5');
    }
  }

  cruiseSwitch() {
    this.park.resetSprint?.();
    this.glide = null;
    this.cruise = !this.cruise;
    this.sign = -this.park.z > this.park.map.length - 4 ? -1 : 1;
    if (this.cruise) this.modeCtrl.setMode('cruise');
    else if (this.modeCtrl.getMode() === 'cruise') this.modeCtrl.setMode(this.modeCtrl.previousManualMode || 'free');
    this.park.keys.clear();
    this.park.events.flightMode?.(this.modeCtrl.getMode());
    this.park.markDirty?.();
  }

  topDown() {
    this.resetOrbit();
    this.downLook = !this.downLook;
    if (this.downLook) {
      this.oblique = false;
      this.cameraMode = 'topdown';
      this.targetPitch = -1.37;
    } else {
      this.cameraMode = 'follow';
      this.targetPitch = -0.49;
    }
    this.park.markDirty?.();
  }

  nudge(dy,manual=true) {
    if(!Number.isFinite(dy)||dy===0)return;
    if(manual)this.steer(false);
    else if(this.cruise||this.glide)return;
    this.alt = clamp(this.alt + dy, skyMin, skyMax);
    if(this.modeCtrl.getMode()==='glide')this.vertical=clamp(this.vertical+dy*1.25,-8,8);
  }

  steer(clearDown = false) {
    this.cruise = false; this.glide = null;
    if (this.modeCtrl.getMode() === 'cruise') {
      this.modeCtrl.setMode(this.modeCtrl.previousManualMode || 'free');
      this.park.events.flightMode?.(this.modeCtrl.getMode());
    }
    if (clearDown) {
      if (this._glidePitch !== null) { this.park.pitch=this._glidePitch; this._glidePitch=null; }
      this.downLook = false; this.oblique = false; this.targetPitch = null;
      if (this.cameraMode === 'topdown' || this.cameraMode === 'oblique') this.cameraMode = 'follow';
    }
  }

  // ---- Environmental Samplers for the 7 Flight Maneuvers ----
  _sampleWaterSurface(x, z, out = null) {
    const p = this.park;
    const res = out || {};
    if(x>146&&p.garden?.enabled&&islandHeight(x,z)!==null){res.overWater=false;res.waterY=-99;return res;}
    const b = OPEN_WORLD_BOUNDS;
    const inCore = x >= b.coreMinX && x <= b.coreMaxX && z >= b.coreMinZ && z <= b.coreMaxZ;
    if (!inCore) {
      const owOver = openWorldWalkableOverride(x, z, p.total, this._owWalkOut);
      if (!owOver?.walkable) {
        const ow = isOpenWorldWater(x, z, p.total);
        if (ow && ow.inWater && (p.season !== 4 || ow.kind === 'ocean' || ow.kind === 'hotspring')) {
          res.overWater = true; res.waterY = ow.waterY; return res;
        }
      }
    }
    // Frozen winter water (season === 4) has solid ice — never triggers liquid water-skimming wakes!
    if (p.season === 4) { res.overWater = false; res.waterY = -99; return res; }
    // Mirror Pool: exclude center dry stone island (r <= 2.2m)
    const mirrorR = Math.hypot(x + 38.5, z - sanctuaryZ(-29.8));
    if (mirrorR > 2.2 && mirrorR < 7.2) {
      res.overWater = true; res.waterY = sanctuaryFloorY(-38.5, sanctuaryZ(-29.8), p.total) + 0.065; return res;
    }
    // Lake: exclude wooden lakeside viewing pier
    if (p.total >= 365 && lakeRadius(x, z) < 1.08) {
      const onPier = x >= -20.6 && x <= -7.5 && Math.abs(z + 55) < 2.45;
      if (!onPier) { res.overWater = true; res.waterY = lakeY; return res; }
    }
    // Waterfall plunge pool: exclude stone arch bridge
    if (Math.hypot(x - 21.5, z - sanctuaryZ(-22.2)) < 6.8) {
      const onFallsBridge = x >= 16.2 && x <= 18.3 && z >= -26.2 && z <= -18.2;
      if (!onFallsBridge) { res.overWater = true; res.waterY = streamY; return res; }
    }
    // Main Creek: exclude main wooden trail bridge (core corridor only)
    const s = -z;
    if (x >= b.coreMinX && x <= b.coreMaxX && p.total >= 50 && Math.abs(s - riverS(x)) < 4.2) {
      const onMainBridge = s >= 14.5 && s <= 27.5 && Math.abs(x - track(s)) < 2.2;
      if (!onMainBridge) { res.overWater = true; res.waterY = streamY; return res; }
    }
    res.overWater = false; res.waterY = -99; return res;
  }

  _sampleCanopyDist(x, y, z) {
    const crowns = this.park.crowns;
    if (!crowns || !crowns.length) return Infinity;
    let best = Infinity;
    for (let i = 0; i < crowns.length; i++) {
      const c = crowns[i];
      const dx = x - c.position.x, dz = z - c.position.z;
      if (dx * dx + dz * dz > 36) continue;
      const dy = y - (c.position.y + 4.4);
      const d = Math.hypot(dx, dy, dz);
      if (d < best) best = d;
    }
    return best;
  }

  _countNearbyBirds(x, y, z) {
    const p = this.park;
    let count = 0;
    const reg = p._wildlifeActors;
    const birds = reg?.birds;
    if (birds) {
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (!b || !b.node) continue;
        const pos = b.node.position;
        const dx = pos.x - x, dy = pos.y - y, dz = pos.z - z;
        if (dx * dx + dy * dy + dz * dz < 1600 && ++count===3) return count;
      }
    }
    const cranes = p.delight?.skyCranes?.cranes;
    if (cranes) {
      for (let i = 0; i < cranes.length; i++) {
        const pos = cranes[i].pos;
        const dx = pos.x - x, dy = pos.y - y, dz = pos.z - z;
        if (dx * dx + dy * dy + dz * dz < 1764 && ++count===3) return count;
      }
    }
    return count < 3 ? count : 3;
  }

  _pickGazeTarget(x, above, z) {
    const p = this.park;
    if (p.soft || this.active) return null;
    if (p.room === 'hut' && p.catWorldPos) {
      const dx = x - p.catWorldPos.x, dz = z - p.catWorldPos.z;
      if (dx * dx + dz * dz < 56.25) return p.catWorldPos;
    }
    const deerList = !p.indoor ? p._wildlifeActors?.deer : null;
    if (deerList && deerList.length) {
      for (let i = 0; i < deerList.length; i++) {
        const d = deerList[i];
        if (d && d.pos) {
          const dx = x - d.pos.x, dz = z - d.pos.z;
          if (dx * dx + dz * dz < 196) return d.pos;
        }
      }
    }
    if (!p.indoor) {
      for (let i = 0; i < ALL_LANDMARK_DEFS.length; i++) {
        const def = ALL_LANDMARK_DEFS[i];
        if (def.sky && !p.skyPlace) continue;
        const dx = x - def.x, dz = z - def.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 6.25 && d2 < 256) {
          this._gazeBuf.x = def.x;
          if (def.sky) {
            this._gazeBuf.y = def.y + 2.2;
          } else {
            if (this._gazeSancIdx !== i || this._gazeSancTotal !== p.total) {
              this._gazeSancIdx = i;
              this._gazeSancTotal = p.total;
              this._gazeSancY = openWorldFloorY(def.x, def.z, p.total) + 2.2;
            }
            this._gazeBuf.y = this._gazeSancY;
          }
          this._gazeBuf.z = def.z;
          return this._gazeBuf;
        }
      }
    }
    return null;
  }

  advance(dt) {
    const p = this.park;
    if (!this.map) this.map = new Airscape(p);
    // Freeze airborne flight cleanly while an auto-cinematic route is active (zero drift / altitude drop!)
    if (this.cinematic.active) {
      this.handleGates(0);
      return;
    }
    if (dt === 0) return;
    this.elapsed += dt;
    const before = p.y, yaw = p.yaw;

    if (this.phase === 'launch') {
      const dur = p.soft ? 0.48 : 2.12;
      const t = clamp(this.elapsed / dur, 0, 1);
      if (!p.soft && t < 0.18) {
        const cu = t / 0.18;
        // 蓄力来自屈膝，脚底仍站在起飞面，不能再把整个骨架压进地面。
        this.takeoffCrouch = Math.sin(Math.PI * smooth(0,1,cu));
        this.air = 0;
        p.y = this.take.y + p.eye();
      } else {
        this.takeoffCrouch = 0;
        const lu = p.soft ? t : (t - 0.18) / 0.82;
        this.air = smooth(0, 0.80, lu);
        const ascent = smooth(0, 1, lu);
        p.y = mix(this.take.y, this.alt, ascent) + p.eye()*(1-this.air);
        const endPitch = this.course ? -0.18 : this.modeCtrl.getMode() === 'glide' ? -0.10 : -0.49;
        p.pitch = mix(this.take.pitch, endPitch, smooth(0, 1, lu));
      }
      if (t >= 1) {
        this.takeoffCrouch = 0; this.air = 1;
        this.phase = 'flying'; p.events.flight?.('flying');
      }
    } else if (this.phase === 'landing') {
      const d = this.drop;
      const t = this.elapsed * (p.soft ? 4 : 1);
      const a = smooth(0, d.approach, t), b = smooth(0, 1.98, t - d.approach);
      p.x = mix(d.fromX, d.x, a); p.z = mix(d.fromZ, d.z, a);
      const elapsed = t - d.approach;
      const fromFoot = d.fromY - (1-d.air) * p.eye();
      const toGround = smooth(0,1.54,elapsed);
      const height = mix(fromFoot,d.y,toGround);
      this.air = d.air * (1 - smooth(.67,1.54,elapsed));
      p.y = height + (1-this.air)*p.eye();
      this.landingFlare = p.soft ? 0 : Math.sin(clamp((elapsed-.43)/.98,0,1)*Math.PI);
      const absorb = smooth(1.43,1.63,elapsed) * (1-smooth(1.63,1.98,elapsed));
      this.landingBend = p.soft ? 0 : absorb * clamp((fromFoot-d.y)/4,.18,1);
      p.pitch = mix(d.pitch, 0.01, b);
      p.yaw = d.yaw + wrap((d.arrivalYaw ?? d.yaw) - d.yaw) * smooth(0, d.approach + 1, t);
      this.speed = follow(this.speed, 0, 4.8, dt);
      // Smoothly decay cloud-pierce veil based on real altitude & lock landing reticle onto (d.x, d.y, d.z)
      const cloudDist = Math.abs(p.y - 26.5);
      const rawVeil = 1 - smooth(1.6, 5.2, cloudDist);
      const targetVeil = p.soft ? rawVeil * 0.22 : rawVeil * 0.72;
      this.modeCtrl.cloudVeilAlpha = follow(this.modeCtrl.cloudVeilAlpha, targetVeil, 6.5, dt);
      const hRem = Math.max(0, p.y - d.y);
      const lr = this.modeCtrl.landingReticle;
      lr.visible = b < 0.92;
      lr.valid = true;
      lr.x = d.x; lr.y = d.y; lr.z = d.z;
      lr.radius = clamp(1.1 + hRem * 0.04, 1.0, 2.0);
      lr.flare = smooth(10, 1.5, hRem);
      if (b >= 1) {
        const toSky = d.toSky;
        this.end(!!toSky);
        if (toSky) {
          p.setAt(-d.z, d.x, p.yaw, 0.01, toSky);
          p.events.notice?.(toSky === 'skybridge' ? '已降落在星穹云殿 · 可摇响星辰风铃或按 F 再次起飞'
            : toSky === 'cloudchain' ? '已降落在云海浮岛链 · 可俯瞰十大区域或按 F 再次起飞'
            : '已降落在云端浮岛 · 可自由漫步或按 F 再次起飞');
        } else p.setAt(-d.z, d.x, p.yaw, 0.01, false);
        return;
      }
    } else {
      this.takeoffCrouch = 0; this.landingFlare = 0; this.landingBend = 0;
      const ks = p.keys;
      const f = ((ks.has('KeyW') || ks.has('ArrowUp') || ks.has('SprintForward')) ? 1 : 0) - ((ks.has('KeyS') || ks.has('ArrowDown')) ? 1 : 0);
      const side = (ks.has('KeyD') ? 1 : 0) - (ks.has('KeyA') ? 1 : 0);
      const up = (ks.has('Space') ? 1 : 0) - (ks.has('KeyC') ? 1 : 0);
      const spin = (ks.has('ArrowRight') ? 1 : 0) - (ks.has('ArrowLeft') ? 1 : 0);
      const pitchIn = (ks.has('KeyR') ? 1 : 0) - (ks.has('KeyT') ? 1 : 0);
      const sprint = p.sprintRequested ?? (ks.has('ShiftLeft') || ks.has('ShiftRight'));
      if (f || side || up || spin || pitchIn) this.steer(!!pitchIn);

      if (this.glide) {
        const g = this.glide;
        g.t = Math.min(1, g.t + dt / g.dur);
        const u = smooth(0, 1, g.t);
        const nx = mix(g.start.x, g.end.x, u), nz = mix(g.start.z, g.end.z, u);
        const ny = mix(g.start.y, g.end.y, u) + Math.sin(u * Math.PI) * 4.2 + 1.4 * (1 - u);
        const ax = p.x, az = p.z;
        p.x = nx; p.y = ny; p.z = nz; this.alt = ny;
        p.yaw = turn(p.yaw, Math.atan2(g.end.x - g.start.x, -(g.end.z - g.start.z)), 5, dt);
        p.pitch = follow(p.pitch, -0.12, 4, dt);
        this.speed = follow(this.speed, dt ? Math.hypot(p.x - ax, p.z - az) / dt : 0, 8, dt);
        if (g.t >= 1) {
          const dest = g.targetId, end = g.end;
          this.glide = null; this.end(true);
          p.setAt(-end.z, end.x, dest === 'skybridge' ? 0.63 : 0.78, 0.05, dest);
          p.events.notice?.('已沿星光虹桥轻落「' + (dest === 'skybridge' ? '星穹云殿与虹桥' : '云端浮岛') + '」');
          return;
        }
      } else {
        // Ensure smooth air ramp if deployed via cliff leap
        if (this.air < 1) this.air = Math.min(1, this.air + dt * 1.4);

        // 冲刺接近低空、悬崖或浮岛时沿航向细分采样。高速不减少避障频率。
        const forward=sprint && (f||side||up||this.modeCtrl.getMode()==='glide');
        const near=p.y<48 && (this.speed>16 || this.boost>.2);
        const count=near ? Math.max(1,Math.ceil(dt*Math.max(16,this.speed)/.64)) : 1;
        for(let i=0;i<count;i++)
          this._stepFlying(dt/count, f, side, up, spin, pitchIn, !!forward);
      }
    }

    if (this.phase !== 'flying' || this.glide) {
      const wantBank = clamp((p.keys.has('KeyD') ? 1 : 0) - (p.keys.has('KeyA') ? 1 : 0) + wrap(p.yaw - yaw) / Math.max(0.016, dt) * 0.36, -1, 1);
      this.bank = p.soft ? 0 : follow(this.bank, wantBank, 3.8, dt);
      this.climb = follow(this.climb, clamp((p.y - before) / Math.max(0.016, dt) * 0.12, -1, 1), 4, dt);
      p._companionFlight = null;
    }
    this.handleGates(dt);
  }

  _stepFlying(dt, f, side, up, spin, pitchIn, sprint) {
    const p = this.park;
    const nearHotSpring = Math.abs(p.x - 56) < 9 && Math.abs(p.z + 158) < 9;
    let waterInfo;
    if (p.y > 6.5 && (!nearHotSpring || p.y > 16.5)) {
      waterInfo = this._waterBuf;
      waterInfo.overWater = false;
      waterInfo.waterY = -99;
    } else {
      waterInfo = this._sampleWaterSurface(p.x, p.z, this._waterBuf);
    }
    let groundY;
    if (Math.abs(p.x - this._airGroundX) < 0.15 && Math.abs(p.z - this._airGroundZ) < 0.15 && p.total === this._airGroundTotal) {
      groundY = this._airGroundY;
    } else {
      groundY = p.walkHeight(p.x, p.z);
      this._airGroundX = p.x; this._airGroundZ = p.z; this._airGroundTotal = p.total; this._airGroundY = groundY;
    }
    const canopyDist = p.y > 19.0 ? Infinity : this._sampleCanopyDist(p.x, p.y, p.z);
    if ((this._birdCheckTick++ & 3) === 0) {
      this._birdNearCache = this._countNearbyBirds(p.x, p.y, p.z);
    }
    const birdsNear = this._birdNearCache;
    const aglNow = p.y - groundY;
    const needLanding = (up < -0.1 || this.vertical < -0.9 || (aglNow < 19.0 && this.speed < 6.0)) && aglNow < 28.5;
    const landingCandidate = needLanding ? this._evaluateLandingCandidate(p.x, p.z, p.y, this._landBuf) : null;
    const courseTarget = this.course && this.gates[this.course.score] ? this.gates[this.course.score].group.position : null;

    // Keep cruise flag and mode controller synchronized
    if (this.cruise && this.modeCtrl.getMode() !== 'cruise') this.modeCtrl.setMode('cruise');

    const si = this._stepIn;
    si.x = p.x; si.y = p.y; si.z = p.z;
    si.vx = this.vx; si.vy = this.vertical; si.vz = this.vz;
    // 切到 U/O 时仅改变视线，独立保留滑翔的气动俯仰，不用俯视角计算下潜和换速。
    const watchGlide = this.modeCtrl.getMode()==='glide' && (this.downLook || this.oblique || this.targetPitch!==null);
    if(!watchGlide)this._glidePitch=null;
    si.yaw = p.yaw; si.pitch = this._glidePitch ?? p.pitch; si.bank = this.bank; si.alt = this.alt;
    si.inputF = f; si.inputSide = side; si.inputUp = up; si.inputSpin = spin; si.inputPitch = pitchIn;
    // 贴水与低空以可控为先。方向大幅改变时暂时卸力，抬升到开阔处才完全加速。
    const clearance=waterInfo.overWater?p.y-waterInfo.waterY:aglNow;
    const turnLoad=Math.max(Math.abs(spin),Math.min(1,Math.abs(p.yawVel||0)*4));
    const power=sprint?(.40+.60*smooth(2,13,clearance))*(1-.25*turnLoad):0;
    const prior=this.boost;
    this.boost=follow(prior,power,power>prior?5.2:8.8,dt);
    if(!power&&this.boost<.001)this.boost=0;
    si.sprint = sprint; si.boost=(prior+this.boost)*.5;
    si.soft = p.soft; si.time = p.time?.value || this.elapsed;
    si.groundY = groundY; si.waterY = waterInfo.waterY; si.overWater = waterInfo.overWater;
    si.canopyDist = canopyDist; si.birdsNear = birdsNear; si.landingCandidate = landingCandidate;
    si.worldLength = p.worldLength(); si.courseTarget = courseTarget;
    si.downLook = this.downLook; si.oblique = this.oblique;
    si.lookSteer = !!p.lookSteer && !this.downLook && !this.oblique;

    const res = this.modeCtrl.stepMode(dt, si, this._stepOut);
    if(watchGlide){
      this._glidePitch=res.pitch;
      if(!this.downLook&&!this.oblique)this.targetPitch=res.pitch;
    }

    p.x = res.x; p.z = res.z;
    // Preserve smooth ground clearance while allowing low water-skimming (0.55..2.5m) over mirror pool/creek/lake!
    let minAirY = waterInfo.overWater ? (waterInfo.waterY + 0.55) : (groundY + 1.6);
    if(res.y < 18 && (this.vx!==0||this.vz!==0)){
      const nextGround=p.walkHeight(p.x,p.z);
      const nextWater=this._sampleWaterSurface(p.x,p.z,this._waterBuf);
      minAirY=nextWater.overWater ? nextWater.waterY+.55 : nextGround+1.6;
    }
    if(p.x>146&&p.garden?.enabled){
      const floor=islandFlightFloor(p.x,p.z);
      minAirY=Math.max(minAirY,floor+1.28);
    }
    p.y = clamp(clearShelf(p.x,p.z,res.y,p.y), minAirY, skyMax);
    this.vx = res.vx; this.vz = res.vz; this.vertical = res.vy;
    this.speed = res.speed; this.alt = Math.max(clearShelf(p.x,p.z,res.alt,p.y),minAirY);
    p.yaw = res.yaw;

    if (this.targetPitch !== null && this.modeCtrl.getMode() !== 'cruise') {
      p.pitch = p.soft ? this.targetPitch : follow(p.pitch, this.targetPitch, 4.8, dt);
      if (!this.downLook && !this.oblique && Math.abs(p.pitch - this.targetPitch) < 0.01) this.targetPitch = null;
    } else {
      p.pitch = res.pitch;
    }
    this.bank = res.bank;
    this.climb = follow(this.climb, res.climb, 4, dt);

    if (res.takeover) {
      this.cruise = false;
      p.events.flightMode?.(this.modeCtrl.getMode());
    }
    // Water-skimming wake hook into v1.26 water.js + legacy pushRipple
    if (res.wakeEvent) {
      p.water?.addWake?.(res.wakeEvent.x, res.wakeEvent.z, res.wakeEvent.strength, 'skim');
      p.pushRipple?.(res.wakeEvent.x, res.wakeEvent.z, res.wakeEvent.strength);
    }
    if (res.sfxEvent) {
      p.events.sfx?.(res.sfxEvent, 0);
    }
    if (res.nearEdge && !this.cruise && p.elapsed - (this._edgeNoticeAt || -99) > 8) {
      this._edgeNoticeAt = p.elapsed;
      this.message('外林云深风回 · 顺风转向折返山谷');
    }
    // Canopy weaving leaf flutter burst
    if (res.maneuver.canopyWeave > 0.42 && !p.soft && p.elapsed - this._canopyBurstAt > 0.45) {
      this._canopyBurstAt = p.elapsed;
      p.delight?.canopyLeafFlutter?.(p.x, p.y, p.z, p.season);
    }
    // Publish live companion bird flock anchor for wildlife.js (zero-alloc scratch)
    const cb = this._compBuf;
    cb.active = !p.soft && this.phase === 'flying' && res.maneuver.companionBirds > 0;
    cb.x = p.x; cb.y = p.y; cb.z = p.z; cb.yaw = p.yaw; cb.speed = this.speed;
    cb.maxBirds = res.maneuver.companionBirds;
    p._companionFlight = cb;
    p._companionAssigned = 0;
  }

  _collectOccluders() {
    const p = this.park;
    const c = p.centre ?? -999999;
    const sz = p.cells.size;
    const sp = p.skyPlace || '';
    const ind = p.indoor?.id || '';
    const gl = p.sanctuaries?.globalRoot?.children?.length || 0;
    const rg = p.regions?.root?.children?.length || 0;
    const rb = p._diag?.rebuilds || 0;
    const oc = this._occluderCache;
    if (oc.c === c && oc.sz === sz && oc.sp === sp && oc.ind === ind && oc.gl === gl && oc.rg === rg && oc.rb === rb) {
      return oc.list;
    }
    const key = `${c}|${sz}|${sp}|${ind}|${gl}|${rg}|${rb}`;
    const list = [];
    const entries = [];
    const floorMat = p.floorMaterial;
    const walk = (o, cellDetails, cellWater, cellGroup) => {
      if (!o || !o.visible || o.userData?.noOcclude === true) return;
      if (o.name && (REGIONAL_SHELL_GROUPS.has(o.name) || o.name === 'WorldTreeCrown')) return;
      if (o.isMesh) {
        if (o === cellDetails || o === cellWater || o.material === floorMat) return;
        if (o.isPoints || o.isSprite || o.isLine) return;
        const ud = o.userData;
        if (ud && (ud.surface === 'mirror-water' || ud.isWater || ud.isGrass || ud.isBillboard)) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!m || (m.transparent && ((m.opacity ?? 1) < 0.5 || m.depthWrite === false))) return;
        const geo = o.geometry;
        if (!geo || !geo.attributes?.position) return;
        if (geo.attributes.position.count > 4000 && !ud?.solidOccluder) return;
        if (!geo.boundingBox) geo.computeBoundingBox();
        if (!geo.boundingBox) return;
        o.updateWorldMatrix(true, false);
        const box = new T.Box3().copy(geo.boundingBox).applyMatrix4(o.matrixWorld);
        box.getCenter(_occCenter);
        const r = _occCenter.distanceTo(box.max);
        const e = o.matrixWorld.elements;
        list.push(o);
        entries.push({
          mesh: o, box,
          cx: _occCenter.x, cy: _occCenter.y, cz: _occCenter.z, r,
          mx: e[12], my: e[13], mz: e[14]
        });
        return;
      }
      const ch = o.children;
      if (ch) {
        for (let i = 0; i < ch.length; i++) walk(ch[i], cellDetails, cellWater, cellGroup);
      }
    };
    if (p.skyPlace) {
      if (p.skyPlace === 'cloudchain') walk(p.regions?.root, null, null, null);
      else walk(p.sanctuaries?.globalRoot, null, null, null);
    } else {
      const centre = p.centre ?? Math.floor(-p.z / 40);
      for (const [k, cell] of p.cells) {
        if (Math.abs(k - centre) <= 2) walk(cell.group, cell.details, cell.water, cell.group);
      }
      if (p.regions?.root) walk(p.regions.root, null, null, null);
    }
    this._occluderCache = { key, list, entries, c, sz, sp, ind, gl, rg, rb };
    return list;
  }

  _filterOccludersNearRay(x, z, maxR, ray, segMinX = -Infinity, segMaxX = Infinity, segMinY = -Infinity, segMaxY = Infinity, segMinZ = -Infinity, segMaxZ = Infinity) {
    _nearOcc.length = 0;
    const entries = this._occluderCache.entries;
    if (!entries || !entries.length) return _nearOcc;
    for (let i = 0; i < entries.length; i++) {
      const en = entries[i];
      const mesh = en.mesh;
      if (!mesh.visible) continue;
      // Refresh world AABB only if an animated mesh actually translated since cache build
      const e = mesh.matrixWorld.elements;
      if (Math.abs(e[12] - en.mx) > 1e-3 || Math.abs(e[13] - en.my) > 1e-3 || Math.abs(e[14] - en.mz) > 1e-3) {
        en.box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        en.box.getCenter(_occCenter);
        en.cx = _occCenter.x; en.cy = _occCenter.y; en.cz = _occCenter.z;
        en.r = _occCenter.distanceTo(en.box.max);
        en.mx = e[12]; en.my = e[13]; en.mz = e[14];
      }
      const dx = en.cx - x, dz = en.cz - z;
      const rad = en.r + maxR;
      if (dx * dx + dz * dz > rad * rad) continue;
      const b = en.box;
      if (b.max.x < segMinX || b.min.x > segMaxX || b.max.y < segMinY || b.min.y > segMaxY || b.max.z < segMinZ || b.min.z > segMaxZ) continue;
      if (ray && !ray.intersectsBox(b)) continue;
      _nearOcc.push(mesh);
    }
    return _nearOcc;
  }

  _analyticalRegionalOcclusion(ox, oy, oz, dx, dy, dz, maxDist) {
    let best = maxDist;
    const aCyl = dx * dx + dz * dz;
    for (let i = 0; i < REGIONAL_SHELL_VOLUMES.length; i++) {
      const vol = REGIONAL_SHELL_VOLUMES[i];
      const dCx = ox - vol.x, dCz = oz - vol.z;
      const lim = vol.r + maxDist + 2.0;
      if (dCx * dCx + dCz * dCz > lim * lim) continue;
      if (aCyl > 1e-8) {
        const b = 2 * (dCx * dx + dCz * dz);
        const c = dCx * dCx + dCz * dCz - vol.r * vol.r;
        const disc = b * b - 4 * aCyl * c;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          const inv2a = 0.5 / aCyl;
          const t1 = (-b - sq) * inv2a;
          const t2 = (-b + sq) * inv2a;
          for (let ti = 0; ti < 2; ti++) {
            const tHit = ti === 0 ? t1 : t2;
            if (tHit <= 0.14 || tHit >= best) continue;
            const hy = oy + dy * tHit;
            if (hy < vol.minY || hy > vol.maxY) continue;
            if (vol.id === 'deepcavern') {
              const hx = ox + dx * tHit, hz = oz + dz * tHit;
              if (hx > -67.3 && Math.abs(hz + 92.0) < 6.4 && hy < 7.2) continue;
            }
            best = Math.min(best, tHit - 0.30);
          }
        }
      }
      if (vol.kind === 'dome') {
        const rx = vol.r, ry = Math.max(1.0, vol.maxY - 1.2);
        const invRx2 = 1 / (rx * rx), invRy2 = 1 / (ry * ry);
        const py = oy - 1.2;
        const aD = (dx * dx + dz * dz) * invRx2 + (dy * dy) * invRy2;
        if (aD > 1e-8) {
          const bD = 2 * ((dCx * dx + dCz * dz) * invRx2 + (py * dy) * invRy2);
          const cD = (dCx * dCx + dCz * dCz) * invRx2 + (py * py) * invRy2 - 1.0;
          const discD = bD * bD - 4 * aD * cD;
          if (discD >= 0) {
            const sqD = Math.sqrt(discD);
            const inv2aD = 0.5 / aD;
            const t1 = (-bD - sqD) * inv2aD;
            const t2 = (-bD + sqD) * inv2aD;
            for (let ti = 0; ti < 2; ti++) {
              const tHit = ti === 0 ? t1 : t2;
              if (tHit <= 0.14 || tHit >= best) continue;
              const hy = oy + dy * tHit;
              if (hy < 5.5 || hy > vol.maxY + 0.3) continue;
              best = Math.min(best, tHit - 0.30);
            }
          }
        }
      }
    }
    return best;
  }

  _resolveCameraOcclusion(x, above, z, camPos) {
    this._collectOccluders();
    const entries = this._occluderCache.entries;
    const hasEntries = !!(entries && entries.length);
    const occKey = this._occluderCache.key;
    const p = this.park;
    const grounded = !this.active && !this.air;
    const occSlots = this._occPoseSlots;
    for (let si = 0; si < 4; si++) {
      const pc = occSlots[si];
      if (pc.key !== occKey) continue;
      const posTol = pc.pulled ? 0.025 : (grounded ? 0.24 : 0.09);
      const angTol = pc.pulled ? 0.025 : (!this.active ? 0.15 : 0.04);
      if (Math.abs(pc.x - x) < posTol && Math.abs(pc.y - above) < posTol && Math.abs(pc.z - z) < posTol &&
          Math.abs(wrap(pc.yaw - p.yaw)) < angTol && Math.abs(pc.pitch - p.pitch) < angTol &&
          Math.abs(pc.turn - this.turn) < angTol && Math.abs(pc.tilt - this.tilt) < angTol &&
          Math.abs(pc.inX - camPos.x) < posTol && Math.abs(pc.inY - camPos.y) < posTol && Math.abs(pc.inZ - camPos.z) < posTol) {
        if (pc.pulled) camPos.set(pc.outX, pc.outY, pc.outZ);
        return pc.pulled;
      }
    }

    const inX = camPos.x, inY = camPos.y, inZ = camPos.z;
    let pulled = false;
    const gd = this._frameGdRay;
    const canShareGd = gd.frameId === this._camFrameId;
    const curAz = p.yaw + this.turn, curPitch = p.pitch + this.tilt;
    let orc = null, occRayCached = false;
    if (hasEntries) {
      const rSlots = this._occRaySlots;
      for (let ri = 0; ri < 4; ri++) {
        const s = rSlots[ri];
        if (s.key !== occKey) continue;
        const occPosTol = (s.hitDist0 < Infinity || s.hitDist1 < Infinity) ? 0.035 : 0.40;
        const occAngTol = (s.hitDist0 < Infinity || s.hitDist1 < Infinity) ? 0.012 : 0.14;
        if (Math.abs(s.x - x) < occPosTol && Math.abs(s.y - above) < occPosTol && Math.abs(s.z - z) < occPosTol &&
            Math.abs(wrap(s.yaw - curAz)) < occAngTol && Math.abs(s.pitch - curPitch) < occAngTol) {
          orc = s; occRayCached = true; break;
        }
      }
    }
    let nextHit0 = Infinity, nextHit1 = Infinity;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (let aIdx = 0; aIdx < 2; aIdx++) {
        const anchorY = aIdx === 0 ? (above + 1.54) : (above + 0.98);
        pivotVec.set(x, anchorY, z);
        rayDir.copy(camPos).sub(pivotVec);
        const len = rayDir.length();
        if (len <= 1.18) continue;
        rayDir.divideScalar(len);
        let bestDist = p.skyPlace ? len : this._analyticalRegionalOcclusion(x, anchorY, z, rayDir.x, rayDir.y, rayDir.z, len);
        if (hasEntries) {
          const sameFrameBoom = pass === 0 && aIdx === 0 && canShareGd &&
            Math.abs(anchorY - gd.oy) < 0.28 &&
            (rayDir.x * gd.dx + rayDir.y * gd.dy + rayDir.z * gd.dz) > 0.996;
          if (sameFrameBoom && gd.nearCount === 0) {
            // Re-use empty near-ray check from groundDistance() in the same frame
          } else if (sameFrameBoom && gd.nearCount > 0 && gd.hitDist < Infinity) {
            bestDist = Math.min(bestDist, gd.hitDist - 0.26);
            if (aIdx === 0) nextHit0 = gd.hitDist - 0.26;
          } else if (pass === 0 && occRayCached) {
            const cachedHit = aIdx === 0 ? orc.hitDist0 : orc.hitDist1;
            if (cachedHit < Infinity) bestDist = Math.min(bestDist, cachedHit);
            if (aIdx === 0) nextHit0 = orc.hitDist0; else nextHit1 = orc.hitDist1;
          } else {
            camRay.set(pivotVec, rayDir);
            camRay.near = 0.14; camRay.far = len - 0.08;
            const sMinX = Math.min(x, camPos.x) - 0.3, sMaxX = Math.max(x, camPos.x) + 0.3;
            const sMinY = Math.min(anchorY, camPos.y) - 0.3, sMaxY = Math.max(anchorY, camPos.y) + 0.3;
            const sMinZ = Math.min(z, camPos.z) - 0.3, sMaxZ = Math.max(z, camPos.z) + 0.3;
            const nearList = this._filterOccludersNearRay(x, z, len + 8, camRay.ray, sMinX, sMaxX, sMinY, sMaxY, sMinZ, sMaxZ);
            if (nearList.length) {
              const fwdHitDist = raycastNearDist(pivotVec, rayDir, 0.14, len - 0.08, nearList, false);
              const fwdHit = fwdHitDist < Infinity;
              let anchorHit = Infinity;
              if (fwdHit) {
                anchorHit = fwdHitDist - 0.26;
                bestDist = Math.min(bestDist, anchorHit);
              }
              let needReverse = fwdHit;
              if (!needReverse) {
                for (let ni = 0; ni < entries.length; ni++) {
                  const en = entries[ni];
                  if (en.box.containsPoint(camPos)) { needReverse = true; break; }
                }
              }
              if (needReverse) {
                point.copy(rayDir).negate();
                const revMax = raycastNearDist(camPos, point, 0.05, len - 0.14, nearList, true);
                if (revMax >= 0) {
                  const closestToActor = len - revMax - 0.34;
                  anchorHit = Math.min(anchorHit, closestToActor);
                  bestDist = Math.min(bestDist, closestToActor);
                }
              }
              if (pass === 0) {
                if (aIdx === 0) nextHit0 = anchorHit; else nextHit1 = anchorHit;
              }
            }
          }
        }
        if (bestDist < len - 0.02) {
          const safeDist = Math.max(1.16, bestDist);
          if (safeDist < len - 0.01) {
            camPos.copy(pivotVec).addScaledVector(rayDir, safeDist);
            moved = true; pulled = true;
          }
        }
      }
      if (!moved) break;
    }
    if (!occRayCached && hasEntries) {
      const s = this._occRaySlots[this._occRaySlotIdx];
      this._occRaySlotIdx = (this._occRaySlotIdx + 1) & 3;
      s.key = occKey; s.x = x; s.y = above; s.z = z;
      s.yaw = curAz; s.pitch = curPitch;
      s.hitDist0 = nextHit0; s.hitDist1 = nextHit1;
    }
    const c = this._occPoseSlots[this._occPoseSlotIdx];
    this._occPoseSlotIdx = (this._occPoseSlotIdx + 1) & 3;
    c.key = occKey; c.x = x; c.y = above; c.z = z;
    c.yaw = p.yaw; c.pitch = p.pitch; c.turn = this.turn; c.tilt = this.tilt;
    c.inX = inX; c.inY = inY; c.inZ = inZ;
    c.outX = camPos.x; c.outY = camPos.y; c.outZ = camPos.z;
    c.pulled = pulled;
    return pulled;
  }

  groundDistance(targetDist = this.distance, azimuth = this.park.yaw + this.turn, pivotY = null, camOffsetX = 0, camOffsetY = 0, camOffsetZ = 0) {
    const p = this.park;
    this._collectOccluders();
    const occKey = this._occluderCache.key;
    const pyVal = pivotY === null ? -9999 : pivotY;
    const grounded = !this.active && !this.air;
    const gdSlots = this._gdPoseSlots;
    for (let si = 0; si < 4; si++) {
      const gc = gdSlots[si];
      if (gc.key !== occKey) continue;
      const pulled = gc.avail < targetDist - 0.02;
      const posTol = pulled ? 0.025 : (grounded ? 0.24 : 0.09);
      const angTol = pulled ? 0.025 : (!this.active ? 0.15 : 0.04);
      if (Math.abs(gc.x - p.x) < posTol && Math.abs(gc.y - p.y) < posTol && Math.abs(gc.z - p.z) < posTol &&
          Math.abs(gc.td - targetDist) < 0.01 && Math.abs(wrap(gc.az - azimuth)) < angTol &&
          Math.abs(gc.py - pyVal) < posTol &&
          Math.abs(gc.ox - camOffsetX) < posTol && Math.abs(gc.oy - camOffsetY) < posTol && Math.abs(gc.oz - camOffsetZ) < posTol) {
        if (gc.hasRay) {
          const gd = this._frameGdRay;
          gd.frameId = this._camFrameId;
          gd.nearCount = gc.nearCount; gd.hitDist = gc.hitDist;
          gd.ox = p.x; gd.oy = pivotY; gd.oz = p.z;
          gd.dx = gc.dx; gd.dy = gc.dy; gd.dz = gc.dz;
        }
        return gc.avail;
      }
    }

    const dx = -Math.sin(azimuth), dz = Math.cos(azimuth);
    let available = targetDist;
    if (p.skyPlace) {
      const sky = p.skyPlace === 'skybridge' ? { x: 24.0, z: sanctuaryZ(-66.0), r: 1.45 }
        : p.skyPlace === 'skyisland' ? { x: -4.5, z: sanctuaryZ(-43.2), r: 1.05 } : null;
      if (sky) {
        const bx = sky.x - p.x, bz = sky.z - p.z, d = dx * bx + dz * bz;
        if (d > 0 && d < available + 1 && Math.abs(bx * dz - bz * dx) < sky.r + 0.25) available = Math.min(available, d - sky.r - 0.28);
      }
    } else if (available <= 7.5 && typeof p.getLocalBlocks === 'function') {
      const localObs = p.getLocalBlocks(p.x, p.z);
      for (let oi = 0; oi < localObs.length; oi++) {
        const b = localObs[oi];
        const bx = b.x - p.x, bz = b.z - p.z;
        const d = dx * bx + dz * bz;
        if (d < 0 || d > available + 1.6) continue;
        const isTree = Math.abs(b.r - 0.35) < 0.01 || Math.abs(b.r - 0.53) < 0.01;
        const cr = isTree ? 1.45 : b.r + 0.34;
        if (Math.abs(bx * dz - bz * dx) < cr) available = Math.min(available, Math.max(1.22, d - (isTree ? 1.38 : b.r + 0.35)));
      }
      const localReg = p._localRegBlocks;
      if (localReg && localReg.length) {
        for (let oi = 0; oi < localReg.length; oi++) {
          const b = localReg[oi];
          const bx = b.x - p.x, bz = b.z - p.z;
          const d = dx * bx + dz * bz;
          if (d < 0 || d > available + 1.6) continue;
          const cr = (b.r || 0.6) + 0.34;
          if (Math.abs(bx * dz - bz * dx) < cr) available = Math.min(available, Math.max(1.22, d - cr));
        }
      }
      for (let hi = 0; hi < DWELLING_LIST.length; hi++) {
        const h = DWELLING_LIST[hi];
        if (h.unlock > p.total) continue;
        if (Math.abs(p.x - h.x) > h.w + available + 1.0 || Math.abs(p.z - h.z) > h.d + available + 1.0) continue;
        for (let d = 0.33; d < available; d += 0.22) {
          const x = p.x + dx * d, z = p.z + dz * d;
          if (Math.abs(x - h.x) < h.w + 0.39 && z > h.z - h.d - 0.42 && z < h.z + h.d + 0.38) { available = Math.max(1.18, d - 0.27); break; }
        }
      }
    } else {
      const cl = p._cellList;
      const span = available + 2.0;
      if (cl && cl.length) {
        for (let ci = 0; ci < cl.length; ci++) {
          const cell = cl[ci];
          if (p.x + span < cell.bMinX || p.x - span > cell.bMaxX || p.z + span < cell.bMinZ || p.z - span > cell.bMaxZ) continue;
          const obs = cell.blocks;
          for (let oi = 0; oi < obs.length; oi++) {
            const b = obs[oi];
            const bx = b.x - p.x, bz = b.z - p.z;
            const d = dx * bx + dz * bz;
            if (d < 0 || d > available + 1.6) continue;
            const isTree = Math.abs(b.r - 0.35) < 0.01 || Math.abs(b.r - 0.53) < 0.01;
            const cr = isTree ? 1.45 : b.r + 0.34;
            if (Math.abs(bx * dz - bz * dx) < cr) available = Math.min(available, Math.max(1.22, d - (isTree ? 1.38 : b.r + 0.35)));
          }
        }
      } else {
        const obs = p.obstacles;
        for (let oi = 0; oi < obs.length; oi++) {
          const b = obs[oi];
          const bx = b.x - p.x, bz = b.z - p.z;
          const d = dx * bx + dz * bz;
          if (d < 0 || d > available + 1.6) continue;
          const isTree = Math.abs(b.r - 0.35) < 0.01 || Math.abs(b.r - 0.53) < 0.01;
          const cr = isTree ? 1.45 : b.r + 0.34;
          if (Math.abs(bx * dz - bz * dx) < cr) available = Math.min(available, Math.max(1.22, d - (isTree ? 1.38 : b.r + 0.35)));
        }
      }
      const rBlocks = p.regions?.extraBlocks?.();
      if (rBlocks && rBlocks.length) {
        for (let oi = 0; oi < rBlocks.length; oi++) {
          const b = rBlocks[oi];
          const bx = b.x - p.x, bz = b.z - p.z;
          const d = dx * bx + dz * bz;
          if (d < 0 || d > available + 1.6) continue;
          const cr = (b.r || 0.6) + 0.34;
          if (Math.abs(bx * dz - bz * dx) < cr) available = Math.min(available, Math.max(1.22, d - cr));
        }
      }
      for (let hi = 0; hi < DWELLING_LIST.length; hi++) {
        const h = DWELLING_LIST[hi];
        if (h.unlock > p.total) continue;
        if (Math.abs(p.x - h.x) > h.w + available + 1.0 || Math.abs(p.z - h.z) > h.d + available + 1.0) continue;
        for (let d = 0.33; d < available; d += 0.22) {
          const x = p.x + dx * d, z = p.z + dz * d;
          if (Math.abs(x - h.x) < h.w + 0.39 && z > h.z - h.d - 0.42 && z < h.z + h.d + 0.38) { available = Math.max(1.18, d - 0.27); break; }
        }
      }
    }
    let gdHasRay = false, gdRayNear = 0, gdRayHit = Infinity, gdRayDx = 0, gdRayDy = 0, gdRayDz = 0;
    if (pivotY !== null) {
      pivotVec.set(p.x, pivotY, p.z);
      rayDir.set(camOffsetX, camOffsetY, camOffsetZ);
      const fullLen = rayDir.length();
      if (fullLen > 0.2) {
        rayDir.divideScalar(fullLen);
        // Fast analytical ground & regional shell clearance check along boom before touching mesh raycaster
        if (!p.skyPlace && available > 1.4) {
          const anaHit = this._analyticalRegionalOcclusion(p.x, pivotY, p.z, rayDir.x, rayDir.y, rayDir.z, available);
          if (anaHit < available) available = Math.max(1.18, anaHit);
          const probeEndX = p.x + rayDir.x * available;
          const probeEndZ = p.z + rayDir.z * available;
          const groundEnd = this.sampleGround(probeEndX, probeEndZ);
          const camEndY = pivotY + rayDir.y * available;
          if (camEndY < groundEnd + 0.22 && rayDir.y < -0.1) {
            const safeRatio = clamp((pivotY - (groundEnd + 0.30)) / Math.max(0.05, pivotY - camEndY), 0.35, 1);
            available = Math.min(available, Math.max(1.18, available * safeRatio));
          }
        }
        const rFar = Math.min(fullLen, available + 0.6);
        let gdHitDist = Infinity;
        let nearCount = 0;
        let rcValid = false;
        const rSlots = this._gdRaySlots;
        for (let ri = 0; ri < 4; ri++) {
          const rc = rSlots[ri];
          if (rc.key !== occKey) continue;
          const rcPosTol = rc.hitDist < Infinity ? 0.035 : 0.40;
          const rcAngTol = rc.hitDist < Infinity ? 0.012 : 0.14;
          if (Math.abs(rc.x - p.x) < rcPosTol && Math.abs(rc.y - p.y) < rcPosTol && Math.abs(rc.z - p.z) < rcPosTol &&
              Math.abs(wrap(rc.az - azimuth)) < rcAngTol) {
            gdHitDist = rc.hitDist;
            nearCount = rc.nearCount;
            rcValid = true;
            break;
          }
        }
        if (rcValid) {
          if (gdHitDist < Infinity) {
            available = Math.min(available, Math.max(1.18, gdHitDist - 0.26));
          }
        } else {
          camRay.set(pivotVec, rayDir);
          camRay.near = 0.18;
          camRay.far = rFar;
          const endX = p.x + rayDir.x * rFar, endY = pivotY + rayDir.y * rFar, endZ = p.z + rayDir.z * rFar;
          const sMinX = Math.min(p.x, endX) - 0.3, sMaxX = Math.max(p.x, endX) + 0.3;
          const sMinY = Math.min(pivotY, endY) - 0.3, sMaxY = Math.max(pivotY, endY) + 0.3;
          const sMinZ = Math.min(p.z, endZ) - 0.3, sMaxZ = Math.max(p.z, endZ) + 0.3;
          // Only raycast nearby solid canopy/roof meshes within segment bounds whose world AABB intersects the ray!
          const nearList = this._filterOccludersNearRay(p.x, p.z, 8.0, camRay.ray, sMinX, sMaxX, sMinY, sMaxY, sMinZ, sMaxZ);
          nearCount = nearList.length;
          if (nearCount) {
            const hitD = raycastNearDist(pivotVec, rayDir, 0.18, rFar, nearList, false);
            if (hitD < Infinity) {
              gdHitDist = hitD;
              const safeHit = gdHitDist - 0.26;
              available = Math.min(available, Math.max(1.18, safeHit));
            }
          }
          const rc = rSlots[this._gdRaySlotIdx];
          this._gdRaySlotIdx = (this._gdRaySlotIdx + 1) & 3;
          rc.key = occKey; rc.x = p.x; rc.y = p.y; rc.z = p.z; rc.az = azimuth;
          rc.hitDist = gdHitDist; rc.nearCount = nearCount;
        }
        const gd = this._frameGdRay;
        gd.frameId = this._camFrameId;
        gd.nearCount = nearCount;
        gd.hitDist = gdHitDist;
        gd.ox = p.x; gd.oy = pivotY; gd.oz = p.z;
        gd.dx = rayDir.x; gd.dy = rayDir.y; gd.dz = rayDir.z;
        gdHasRay = true; gdRayNear = nearCount; gdRayHit = gdHitDist;
        gdRayDx = rayDir.x; gdRayDy = rayDir.y; gdRayDz = rayDir.z;
      }
    }
    const clamped = clamp(available, 1.18, targetDist);
    const c = gdSlots[this._gdPoseSlotIdx];
    this._gdPoseSlotIdx = (this._gdPoseSlotIdx + 1) & 3;
    c.key = occKey; c.x = p.x; c.y = p.y; c.z = p.z;
    c.td = targetDist; c.az = azimuth; c.py = pyVal;
    c.ox = camOffsetX; c.oy = camOffsetY; c.oz = camOffsetZ;
    c.avail = clamped;
    c.hasRay = gdHasRay; c.nearCount = gdRayNear; c.hitDist = gdRayHit;
    c.dx = gdRayDx; c.dy = gdRayDy; c.dz = gdRayDz;
    return clamped;
  }

  camera(dt, t) {
    this._camFrameId = (this._camFrameId + 1) | 0;
    const p = this.park, camera = p.camera, active = this.active, a = this.air;

    if (!p.soft && dt > 0) {
      if (this._orbitReturning) {
        this.turn = follow(this.turn, 0, 7.5, dt);
        this.tilt = follow(this.tilt, 0, 7.5, dt);
        if (Math.abs(this.turn) < 1e-3 && Math.abs(this.tilt) < 1e-3) {
          this.turn = 0; this.tilt = 0; this._orbitReturning = false;
        }
        p.lastStill = null;
      } else if (Math.abs(this.turnVel) > 1e-4 || Math.abs(this.tiltVel) > 1e-4) {
        this.turn = wrap(this.turn + this.turnVel * dt);
        this.tilt = clamp(this.tilt + this.tiltVel * dt, -1.27, 1.27);
        const damp = Math.exp(-dt * 10.5);
        this.turnVel *= damp; this.tiltVel *= damp;
        if (Math.abs(this.turnVel) < 1e-4) this.turnVel = 0;
        if (Math.abs(this.tiltVel) < 1e-4) this.tiltVel = 0;
        p.lastStill = null;
      }
      if (Math.abs(this.distance - this.desiredDistance) > 1e-4) {
        this.distance = follow(this.distance, this.desiredDistance, 9.5, dt);
        p.lastStill = null;
      }
    }

    // 回看定位采用独立观察镜头，避免第三人称旅人正好挡在幼苗和树牌前。
    const inspecting = p.replayLocked && p.replayInspect;
    const gardenFoot=!active&&p.garden?.here;
    // 室内与临崖台阶改用旅人视角。穿过窄桥时缩短镜头，避免横梁和崖壁挡住人物。
    const gardenInterior=gardenFoot&&(p.z<29.15||p.x<160.4&&p.x>155.6&&p.z<46.25);
    const third = !gardenInterior && !inspecting && !this.first && !p.indoor && p.mode !== 'sit' && !p.telescopeMode && !p.spyglassMode;
    const above = active ? mix(p.y - p.eye(), p.y, a) : p.y - p.eye();
    const x = p.x, z = p.z;

    const jdx = Number.isFinite(this.lastX) ? x - this.lastX : 0;
    const jdz = Number.isFinite(this.lastZ) ? z - this.lastZ : 0;
    const jumped = !Number.isFinite(this.lastX) || (jdx * jdx + jdz * jdz) > 4.84 || this.back === 0;
    if (jumped && !active && third) {
      const detected = this._detectArrivalSanctuary(x, z);
      if (detected) {
        if (!this.arrivalFraming || this.arrivalFraming.id !== detected.id || Math.hypot(x - this.arrivalFraming.originX, z - this.arrivalFraming.originZ) > 2.2) {
          this.setArrivalFraming(detected);
        }
      } else if (!this.arrivalFraming || Math.hypot(x - this.arrivalFraming.originX, z - this.arrivalFraming.originZ) > 2.5) {
        this.arrivalFraming = null;
      }
    }

    let fw = 0, af = null;
    if (this.arrivalFraming && !active && third && !this.cinematic.active) {
      const afx = x - this.arrivalFraming.originX, afz = z - this.arrivalFraming.originZ;
      const movedFromOrigin = Math.sqrt(afx * afx + afz * afz);
      const rel = Math.max(2.0, this.arrivalFraming.releaseDist || 4.2);
      const rawBlend = 1 - smooth(0.6, rel, movedFromOrigin);
      const orbitFade = 1 - smooth(0.15, 0.75, Math.abs(this.turn) + Math.abs(this.tilt));
      const wantW = rawBlend * orbitFade;
      this.arrivalFraming.blend = (p.soft || dt === 0 || jumped) ? wantW : follow(this.arrivalFraming.blend, wantW, 4.5, dt);
      fw = this.arrivalFraming.blend;
      af = this.arrivalFraming.framing;
      if (rawBlend <= 0.001 && fw <= 0.002) this.arrivalFraming = null;
    } else if (active || !third || this.cinematic.active) {
      this.arrivalFraming = null;
    }

    if (this.camFootY === null || jumped || p.soft || active || Math.abs(above - this.camFootY) > 1.6) {
      this.camFootY = above;
    } else if (dt > 0) {
      this.camFootY = follow(this.camFootY, above, 7.2, dt);
    }

    // 赏林时向画幅下方让位。只调整镜头，不改变飞行方向、航点和落地判定。
    const scenicTarget = third && active && !this.cinematic.active && this.phase === 'flying'
      ? (this.downLook ? 1 : this.oblique ? .86 : 0) : 0;
    this.scenicBlend = !active || !third || jumped || p.soft || dt === 0
      ? scenicTarget : follow(this.scenicBlend, scenicTarget, 5.8, dt);
    if (Math.abs(this.scenicBlend - scenicTarget) < .001) this.scenicBlend = scenicTarget;
    const scenic = this.scenicBlend * a;
    const airDist = 6.04 + 4.9 * scenic;
    let desiredDist = this.distance;
    if (fw > 1e-3 && af) {
      let targetDist = af.camDist;
      if (af.targetTotalDist > 0 && this.arrivalFraming?.def) {
        const dcx = x - this.arrivalFraming.def.x, dcz = z - this.arrivalFraming.def.z;
        const dToCenter = Math.sqrt(dcx * dcx + dcz * dcz);
        targetDist = Math.max(targetDist, clamp(af.targetTotalDist - dToCenter, af.camDist, 25.0));
      }
      desiredDist = mix(this.distance, targetDist, fw);
    }

    const baseAzimuth = p.yaw + (third ? this.turn : 0);
    const fwdX = Math.sin(baseAzimuth), fwdZ = -Math.cos(baseAzimuth);
    const rightX = Math.cos(baseAzimuth), rightZ = Math.sin(baseAzimuth);
    const latOff = fw > 1e-3 && af ? af.camLateral * fw : 0;
    const hOff = fw > 1e-3 && af ? af.camHeight * fw : 0;
    const lo = fw > 1e-3 && af ? af.lookAtOffset : ZERO_LO;
    const pitchOff = fw > 1e-3 && af ? af.pitchOffset * fw : 0;

    const boomPitch = clamp(p.pitch + this.tilt - 0.165 * (1 - a), -0.95, 0.22);
    const probeDist = active ? mix(this.distance, airDist, a) : third ? desiredDist : 0;
    const isFarVista = fw > 0.35 && desiredDist > 7.0;
    const probeOx = -fwdX * Math.cos(boomPitch) * probeDist + rightX * latOff;
    const probeOy = (isFarVista ? Math.max(0.55, hOff) : Math.max(-0.45, -Math.sin(boomPitch) * probeDist) + hOff);
    const probeOz = -fwdZ * Math.cos(boomPitch) * probeDist + rightZ * latOff;
    const dist = active ? probeDist : third ? this.groundDistance(desiredDist, baseAzimuth, above + (isFarVista ? 1.95 : 1.38), probeOx, probeOy, probeOz) : 0;
    if (this.back === 0 || jumped || p.soft || dt === 0) {
      this.back = dist;
    } else {
      this.back = dist < this.back ? follow(this.back, dist, 20, dt) : follow(this.back, dist, 3.8, dt);
    }

    const show = (third && this.back > 1.1) || (this.cinematic.active && !p.indoor);
    const prevHeading = this.heading;
    let disp = 0;
    let gVx = this.vx, gVz = this.vz;
    if (!active) {
      const u = Number.isFinite(this.lastX) ? x - this.lastX : 0;
      const v = Number.isFinite(this.lastZ) ? z - this.lastZ : 0;
      const step = Math.sqrt(u * u + v * v);
      const validMove = step < 0.85;
      disp = validMove ? step : 0;
      const rawSpeed = dt > 1e-4 && validMove ? step / dt : 0;
      gVx = dt > 1e-4 && validMove ? u / dt : 0;
      gVz = dt > 1e-4 && validMove ? v / dt : 0;
      this.speed = rawSpeed < 0.015 ? 0 : follow(this.speed, rawSpeed, 13, dt);
      if (rawSpeed > 0.08) this.heading = turn(this.heading, Math.atan2(u, -v), 12, dt);
      else this.heading = turn(this.heading, p.yaw, 7.5, dt);

      // Check Cliff Leap -> Mid-Air Wing Unfurl / Sword Summon when stepping off sky outer rim or steep ground cliff ledge!
      const moveHeld = p.keys.has('KeyW') || p.keys.has('ArrowUp') || p.keys.has('KeyA') || p.keys.has('KeyD') || p.keys.has('KeyS') || p.keys.has('SprintForward');
      if (!p.indoor && !p.weekTour && !this.cinematic.active && moveHeld && dt > 0) {
        if (p.skyPlace) {
          const sky = this._findLandmark(p.skyPlace);
          const deckR = sky?.deckR || (sky ? Math.max(4.5, (sky.r || 8) - 2.0) : 0);
          if (sky && deckR > 0) {
            const curR = Math.hypot(x - sky.x, z - sky.z);
            const rimDist = deckR - curR;
            const probeDir = rawSpeed > 0.25 ? this.heading : p.yaw;
            const aheadX = x + Math.sin(probeDir) * 0.85;
            const aheadZ = z - Math.cos(probeDir) * 0.85;
            const aheadR = Math.hypot(aheadX - sky.x, aheadZ - sky.z);
            if (rimDist < 0.75 && aheadR > deckR - 0.1 && aheadR > curR + 0.05) {
              const aheadY = openWorldFloorY(aheadX, aheadZ, p.total);
              const leapCheck = this.modeCtrl.checkCliffLeap({
                x, y: above, z, yaw: probeDir, speed: Math.max(rawSpeed, 2.2),
                groundY: above, aheadGroundY: aheadY, skyPlace: p.skyPlace,
                skyCenterX: sky.x, skyCenterZ: sky.z, skyDeckR: deckR,
                aheadX, aheadZ,
                flying: false, indoor: false
              });
              if (leapCheck.trigger) {
                this.launchFromCliffLeap(leapCheck);
              }
            }
          }
        } else if (rawSpeed > 1.15 && !p.onGardenDeck) {
          const sprinting = p.sprintRequested || rawSpeed >= 3.8;
          const probeDist = sprinting ? 2.8 : 1.2;
          const aheadX = x + Math.sin(this.heading) * probeDist;
          const aheadZ = z - Math.cos(this.heading) * probeDist;
          if (sprinting || Math.abs(aheadX - this._leapAheadX) >= 0.20 || Math.abs(aheadZ - this._leapAheadZ) >= 0.20) {
            this._leapAheadX = aheadX; this._leapAheadZ = aheadZ;
            const aheadOver = (Math.abs(aheadX) <= 45 && aheadZ >= -96 && aheadZ <= -10 ? walkableOverride(aheadX, aheadZ, p.total) : null) || openWorldWalkableOverride(aheadX, aheadZ, p.total, this._owWalkOut);
            if (!aheadOver?.walkable) {
              const aheadY = this.sampleGround(aheadX, aheadZ);
              const dropH = above - aheadY;
              const lo = this._leapOpts;
              lo.x = x; lo.y = above; lo.z = z; lo.yaw = this.heading; lo.speed = rawSpeed;
              lo.groundY = above; lo.aheadGroundY = aheadY; lo.skyPlace = null;
              lo.flying = false; lo.indoor = false; lo.sprint = sprinting;
              const leapCheck = this.modeCtrl.checkCliffLeap(lo);
              if (leapCheck.trigger) {
                this.launchFromCliffLeap(leapCheck);
              } else if (sprinting && dropH >= 2.2) {
                this.modeCtrl.cliffLeapTimer = 1.65;
                const lt = this._leapTrig;
                lt.dropHeight = dropH;
                lt.deployMode = this.modeCtrl.getMode() === 'sword' ? 'sword' : 'wing';
                lt.launchSpeed = Math.max(6.5, rawSpeed * 1.45);
                lt.forwardX = Math.sin(this.heading);
                lt.forwardZ = -Math.cos(this.heading);
                this.launchFromCliffLeap(lt);
              }
            }
          }
        }
      }
    } else {
      // 高速横飞时肩线微微朝向航迹，镜头仍由玩家转向。倒飞时保持正向。
      const drift=this.boost>.01 && this.speed>2
        ? clamp((this.vx*Math.cos(p.yaw)+this.vz*Math.sin(p.yaw))/this.speed,-1,1)
        : 0;
      this.heading = turn(this.heading, p.yaw+drift*.32*this.boost, 8, dt);
    }
    const headingDelta = jumped ? 0 : wrap(this.heading - prevHeading);
    this.lastX = x; this.lastZ = z;

    this._actorFootY = above;
    const actor = this.actor;
    actor.root.visible = show;
    actor.root.position.set(x, above, z);
    if (show) {
      actor.setGazeTarget(active ? null : this._pickGazeTarget(x, above, z));
      actor.root.rotation.y = -this.heading;
      const ao = this._actorOpts;
      ao.time = t; ao.earned = this.earned; ao.speed = this.speed; ao.disp = disp; ao.air = a;
      ao.boost = this.boost;
      ao.bank = this.bank; ao.climb = this.climb; ao.soft = p.soft; ao.headingDelta = headingDelta;
      ao.footDiffL = ao.footDiffR = 0;
      ao.support = !p.skyPlace && !p.replayLocked && (!active ||
        (this.phase==='launch' && this.air===0 && !this.take?.sky) ||
        (this.phase==='landing' && !this.drop?.toSky && this.air===0)) ? this._groundProbe : null;
      ao.crouch = this.takeoffCrouch; ao.flare = this.landingFlare; ao.landBend = this.landingBend;
      ao.velocityX = gVx; ao.velocityZ = gVz; ao.yaw = this.heading;
      ao.flightMode = this.modeCtrl.getMode(); ao.season = p.season; ao.indoor = !!p.indoor;
      ao.shoulderSide = this._lastAvoidance.shoulderSide;
      ao.contactShadow = p.quality === 1 ? 0.56 : 0.24;
      actor.update(dt, ao);
      if (p.quality !== 1 && p.elapsed > this.cooldown && (this.speed > 0.03 || active || this.cooldown === 0)) {
        p.shadows(); this.cooldown = p.elapsed + 0.175;
      }
    }

    this.shadow.visible = show && a < 0.27;
    if (this.shadow.visible) {
      const sc = this._shadowCache;
      if (!(Math.abs(sc.x - x) < 0.36 && Math.abs(sc.z - z) < 0.36 && sc.total === p.total && !this.groundSampler)) {
        normal.set(this.sampleGround(x - 0.18, z) - this.sampleGround(x + 0.18, z), 0.36, this.sampleGround(x, z - 0.18) - this.sampleGround(x, z + 0.18)).normalize();
        this.shadow.quaternion.setFromUnitVectors(point.set(0, 0, 1), normal);
        sc.x = x; sc.z = z; sc.total = p.total;
      }
      const sy = this.groundSampler ? this.sampleGround(x, z) : above;
      this.shadow.position.set(x, sy + 0.036, z);
      this.shadow.material.opacity = 0.74 * (1 - smooth(0.01, 0.28, a));
    }

    // If an auto-cinematic route is active, let CinematicCamera drive park.camera smoothly!
    if (this.cinematic.active) {
      this.cinematic.update(dt);
      this.modeCtrl.syncVisuals(t, dt, p, T);
      this.trail.update(dt, p, this);
      return;
    }

    let finalPitch = p.pitch, finalAzimuth = p.yaw;
    if (show) {
      const distance = this.back;
      const baseTargetY = (active ? above : this.camFootY) + mix(1.31, 1.79, a);
      target.set(x, baseTargetY, z);
      if (active) {
        finalAzimuth = baseAzimuth;
        finalPitch = clamp(p.pitch + this.tilt, -1.494, 0.57);
        rear.set(-fwdX * Math.cos(finalPitch), -Math.sin(finalPitch), -fwdZ * Math.cos(finalPitch));
        camera.position.copy(target).addScaledVector(rear, distance);
        if (scenic > 0) {
          // 相机局部竖直向上平移，避免直接改俯角导致观察方向跳变。窄窗再拉远一点以留出翼尖。
          const extra = Math.min(4, Math.max(0, 1.25 / camera.aspect - 1) * 4) * scenic;
          if (extra) camera.position.addScaledVector(rear, extra);
          const pan = (distance + extra) * .285 * scenic;
          camera.position.x -= fwdX * Math.sin(finalPitch) * pan;
          camera.position.z -= fwdZ * Math.sin(finalPitch) * pan;
          camera.position.y += Math.cos(finalPitch) * pan;
        }
        const cam=camera.position;
        // Test the whole camera arm instead of letting its end emerge on the
        // opposite side of a cliff. Retract immediately, extend gently. Input,
        // traveller coordinates, wing pose and landing remain on the same clock.
        if(!p.streamOptions?.legacy){
          const arm=rayDir.copy(cam).sub(target);
          const len=arm.length();
          let available=len;
          if(len>1.4&&Math.min(target.y,cam.y)<48){
            arm.multiplyScalar(1/len);
            available=this._analyticalRegionalOcclusion(target.x,target.y,target.z,arm.x,arm.y,arm.z,len);
            const nearIsland=p.garden?.enabled&&x>129&&z>1&&z<74;
            for(let d=1.25;d<available;d+=.44){
              const sx=x+arm.x*d,sy=target.y+arm.y*d,sz=z+arm.z*d;
              if(Math.abs(clearShelf(sx,sz,sy,p.y,true)-sy)>.005||
                 nearIsland&&islandFlightFloor(sx,sz)+.65>sy||
                 sy<20&&p.groundHeight(sx,sz)+.38>sy){
                available=d-.42;
                break;
              }
            }
          }
          const allowed=clamp(available/Math.max(.001,len),Math.min(1,1.22/Math.max(.001,len)),1);
          const prev=this._flightArm??1;
          const scale=this._flightArm=jumped||p.soft||allowed<prev?allowed:follow(prev,allowed,p.steadyFlight?2.9:5.2,dt);
          if(scale<.999)cam.lerp(target,1-scale);
        }
        const safeY=Math.max(clearShelf(cam.x,cam.z,cam.y,p.y,true),p.garden?.enabled?islandFlightFloor(cam.x,cam.z)+.65:-Infinity,
          !p.streamOptions?.legacy&&cam.y<20?p.groundHeight(cam.x,cam.z)+.38:-Infinity);
        if(Math.abs(safeY-cam.y)>.001){
          cam.y=safeY;
          finalPitch=Math.atan2(target.y-cam.y,Math.max(.3,Math.hypot(cam.x-x,cam.z-z)));
        }
      } else {
        this._flightArm=1;
        const viewPitch = clamp(p.pitch + this.tilt - 0.165 + pitchOff, -1.42, 0.64);
        const armPitch = Math.min(viewPitch, 0.12);
        rear.set(-fwdX * Math.cos(armPitch), -Math.sin(armPitch), -fwdZ * Math.cos(armPitch));
        camera.position.copy(target)
          .addScaledVector(rear, distance)
          .addScaledVector(point.set(rightX, 0, rightZ), latOff);
        camera.position.y += hOff;
        if (!p.skyPlace && distance > 4.5) {
          const lc = this._liftCache;
          let liftNeed = 0;
          if (Math.abs(lc.x - x) < 0.28 && Math.abs(lc.z - z) < 0.28 && Math.abs(lc.cx - camera.position.x) < 0.28 && Math.abs(lc.cz - camera.position.z) < 0.28 && lc.total === p.total) {
            liftNeed = lc.lift;
          } else {
            for (let ui = 0; ui < 3; ui++) {
              const u = ui === 0 ? 0.28 : ui === 1 ? 0.52 : 0.76;
              const sx = mix(x, camera.position.x, u), sz = mix(z, camera.position.z, u);
              const groundMid = this.sampleGround(sx, sz) + 0.48;
              const rayY = mix(above + 1.02, camera.position.y, u);
              if (groundMid > rayY) liftNeed = Math.max(liftNeed, (groundMid - rayY) / u);
            }
            lc.x = x; lc.z = z; lc.cx = camera.position.x; lc.cz = camera.position.z; lc.total = p.total; lc.lift = liftNeed;
          }
          if (liftNeed > 0) camera.position.y += Math.min(liftNeed, 2.4);
        }
        const clc = this._camLevelCache;
        let level;
        if (Math.abs(clc.x - camera.position.x) < 0.36 && Math.abs(clc.z - camera.position.z) < 0.36 && clc.total === p.total) {
          level = clc.level;
        } else {
          level = this.sampleGround(camera.position.x, camera.position.z) + 0.44;
          clc.x = camera.position.x; clc.z = camera.position.z; clc.total = p.total; clc.level = level;
        }
        if (camera.position.y < level) camera.position.y = level;
        if (this._resolveCameraOcclusion(x, above, z, camera.position)) {
          const lv2 = this.sampleGround(camera.position.x, camera.position.z) + 0.38;
          if (camera.position.y < lv2) camera.position.y = lv2;
          const ndx = camera.position.x - x, ndz = camera.position.z - z;
          const newDist = Math.sqrt(ndx * ndx + ndz * ndz);
          this.back = clamp(newDist, 1.16, desiredDist);
        }

        if (fw > 1e-3) {
          aimVec.copy(target)
            .addScaledVector(point.set(rightX, 0, rightZ), lo[0] * fw)
            .addScaledVector(point.set(0, 1, 0), lo[1] * fw)
            .addScaledVector(point.set(fwdX, 0, fwdZ), lo[2] * fw);
          const toX = aimVec.x - camera.position.x, toY = aimVec.y - camera.position.y, toZ = aimVec.z - camera.position.z;
          const horiz = Math.max(0.001, Math.sqrt(toX * toX + toZ * toZ));
          finalAzimuth = Math.atan2(toX, -toZ);
          const aimPitch = Math.atan2(toY, horiz);
          const extraPitch = Math.abs(lo[1]) > 0.05 ? pitchOff * 0.35 : pitchOff;
          const hdx = x - camera.position.x, hdz = z - camera.position.z;
          const headHoriz = Math.max(0.2, Math.sqrt(hdx * hdx + hdz * hdz));
          const headPitch = Math.atan2((above + 1.66) - camera.position.y, headHoriz);
          finalPitch = clamp(aimPitch + extraPitch, Math.max(-1.42, headPitch - 0.14), Math.min(0.64, headPitch + 0.35));
        } else {
          finalAzimuth = baseAzimuth;
          const clampedFloorPitch = Math.atan2(target.y - camera.position.y, Math.max(0.2, this.back * Math.cos(armPitch)));
          finalPitch = viewPitch > 0.12 ? viewPitch : Math.min(viewPitch, clampedFloorPitch + 0.02);
        }
      }
    } else {
      camera.position.set(x, p.y, z);
      if(gardenInterior&&z<29.15)camera.position.y=Math.max(camera.position.y,p.walkHeight(x,z)+1.38);
    }

    if(gardenFoot&&show&&!gardenInterior){
      const narrow=z<44.7||x<156;
      const length=narrow?2.35:3.15;
      const pos=camera.position,dx=pos.x-x,dz=pos.z-z,dist=Math.hypot(dx,dz);
      const f=Math.min(1,length/Math.max(.01,dist));
      pos.x=x+dx*f;pos.z=z+dz*f;
      pos.y=Math.min(pos.y,this.camFootY+(narrow?2.07:2.45));
      finalPitch=clamp(p.pitch+this.tilt-.22,-1.25,.62);
      if(pos.z<29.2&&z>29.14&&pos.z<z)pos.y=Math.max(pos.y,p.walkHeight(pos.x,pos.z)+.6);
    }
    const modeFov = p.soft || p.steadyFlight ? 0 : (1 - scenic) * Math.max(clamp(this.speed / 21, 0, 1) * a * 7.5, (this.modeCtrl.fovDelta || 0) * a);
    const runFov=!p.soft&&third&&!active&&p.runBlend>0?2.1*smooth(3.2,6.8,this.speed)*p.runBlend:0;
    const targetFov = inspecting ? 66 : p.spyglassMode ? p.spyglassFov : p.telescopeMode ? 34 : 67 + modeFov + runFov;
    const fov = p.soft || dt === 0 ? targetFov : follow(camera.fov, targetFov, 7.5, dt);
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const roll = p.soft || p.steadyFlight || inspecting ? 0 : -this.bank * a * 0.042 * (1 - scenic);
    camera.rotation.set(finalPitch, -finalAzimuth, roll, 'YXZ');
    camera.updateMatrixWorld();

    this.modeCtrl.syncVisuals(t, dt, p, T);
    this.trail.update(dt, p, this);
  }
}
