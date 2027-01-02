// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import { Batch, TAU, disposeGroup } from './geometry.js';
import {sanctuaryZ, clamp, mix, terrain } from './atlas.js';
import { haloMap } from './craft.js';
import { allLandmarkDefs, sanctuaryFloorY } from './sanctuaries.js';

const dirNames = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];
const _tmpPropVec = new T.Vector3();
const _tmpParentQuat = new T.Quaternion();
const _tmpSwayEuler = new T.Euler();
const _tmpSwayQuat = new T.Quaternion();
const RIGHT_HAND_EMOTES = new Set(['tea_stretch', 'pick_leaf', 'inspect', 'pet']);
function compassDir(dx, dz) {
  const ang = Math.atan2(dx, -dz);
  const idx = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  return dirNames[idx];
}

function makePaperPlaneMesh() {
  const g = new T.Group();
  const v = [
    0, 0, -0.36, -0.28, -0.012, 0.24, -0.036, 0.014, 0.22,
    0, 0, -0.36, 0.036, 0.014, 0.22, 0.28, -0.012, 0.24,
    0, 0, -0.36, -0.036, 0.014, 0.22, 0, -0.095, 0.19,
    0, 0, -0.36, 0, -0.095, 0.19, 0.036, 0.014, 0.22,
    -0.28, -0.012, 0.24, -0.24, 0.025, 0.23, -0.12, -0.002, -0.06,
    0.28, -0.012, 0.24, 0.12, -0.002, -0.06, 0.24, 0.025, 0.23
  ];
  const c = [
    0.99, 0.97, 0.91, 0.95, 0.92, 0.85, 1, 0.98, 0.94,
    0.99, 0.97, 0.91, 1, 0.98, 0.94, 0.95, 0.92, 0.85,
    0.86, 0.82, 0.74, 0.82, 0.78, 0.70, 0.76, 0.72, 0.64,
    0.86, 0.82, 0.74, 0.76, 0.72, 0.64, 0.82, 0.78, 0.70,
    0.92, 0.88, 0.80, 0.96, 0.93, 0.86, 0.95, 0.92, 0.86,
    0.92, 0.88, 0.80, 0.95, 0.92, 0.86, 0.96, 0.93, 0.86
  ];
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  geo.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const m = new T.Mesh(geo, mat); m.userData.ownMaterial = true;
  g.add(m);
  return g;
}

function makeHandLantern(halo) {
  const g = new T.Group();
  const b = new Batch(901), lit = new Batch(902);
  b.tube(0, 0.03, 0, 0.011, 0.15, 0.011, '#493629', 6);
  b.ell(0, 0.105, 0, 0.042, 0.028, 0.010, '#d4a24e');
  b.tube(0, -0.058, 0, 0.098, 0.034, 0.048, '#4f3423', 8);
  b.tube(0, -0.076, 0, 0.094, 0.014, 0.094, '#cfa04e', 8);
  b.tube(0, -0.238, 0, 0.072, 0.026, 0.088, '#4f3423', 8);
  b.tube(0, -0.222, 0, 0.086, 0.014, 0.086, '#cfa04e', 8);
  for (let j = 0; j < 4; j++) {
    const a = j * TAU / 4 + Math.PI / 4, sx = Math.cos(a) * 0.078, sz = Math.sin(a) * 0.078;
    b.branch([sx, -0.225, sz], [sx * 1.06, -0.072, sz * 1.06], 0.007, 0.007, '#382820', 4);
  }
  lit.tube(0, -0.150, 0, 0.074, 0.142, 0.076, '#ffe392', 8);
  b.mesh(g, new T.MeshLambertMaterial({ vertexColors: true }), false, false).userData.ownMaterial = true;
  lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false).userData.ownMaterial = true;
  const glow = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffca6e, transparent: true, opacity: 0.68, blending: T.AdditiveBlending, depthWrite: false }));
  glow.userData.ownMaterial = glow.userData.shared = true; glow.position.y = -0.155; glow.scale.set(0.95, 0.95, 1); g.add(glow);
  return g;
}

function makeHandOcarina() {
  const g = new T.Group();
  const b = new Batch(909);
  b.ell(0, -0.01, -0.035, 0.046, 0.032, 0.068, '#4c8ca0', [0.15, 0.25, 0]);
  b.tube(0.01, 0.01, -0.08, 0.014, 0.032, 0.012, '#d8b468', 6, [Math.PI / 2, 0, 0]);
  b.mesh(g, new T.MeshLambertMaterial({ vertexColors: true }), false, false).userData.ownMaterial = true;
  return g;
}

export class TravelerProps {
  constructor(park) {
    this.park = park;
    this.root = new T.Group(); this.root.name = 'TravelerProps';
    park.scene.add(this.root);
    this.halo = haloMap();
    this.halo.userData.shared = true;

    this.lanternOn = false;
    this.handLantern = null;
    this.handLamp = null;

    this.ocarinaOn = false;
    this.handOcarina = null;
    this.melodyTimers = [];
    this.lastResonance = -10;

    this.planes = [];
    this.picnic = null;
    this.compass = null;
  }
  resetWorld() {
    this.clearPlanes();
    this.clearCompass();
    this.removePicnic(true);
    this.detachLanternVisual();
    this.detachOcarinaVisual();
    this.handLamp = null;
  }
  rebindAfterWorldRebuild() {
    if (this.lanternOn) this.attachLantern();
    if (this.ocarinaOn) this.attachOcarina();
  }
  dispose() {
    this.stopMelody();
    this.clearPlanes();
    this.clearCompass();
    this.removePicnic(true);
    this.detachLanternVisual();
    this.detachOcarinaVisual();
    this.root.removeFromParent();
    this.halo?.dispose(); this.halo = null;
  }
  toggleLantern() {
    const p = this.park;
    this.lanternOn = !this.lanternOn;
    if (this.lanternOn) {
      this.attachLantern();
      p.events.sfx?.('chime', 0);
      p.events.notice?.('点亮了随身暖光提灯 · 柔和灯火照亮林间前路');
    } else {
      this.detachLanternVisual();
      if (this.handLamp) {
        const idx = p.globalLamps.indexOf(this.handLamp);
        if (idx >= 0) p.globalLamps.splice(idx, 1);
        this.handLamp = null;
      }
      p.events.notice?.('收起了随身提灯');
    }
    p.markDirty?.();
    p.events.propsChanged?.();
  }
  attachLantern() {
    const p = this.park;
    this.detachLanternVisual();
    this.handLantern = makeHandLantern(this.halo);
    const sock = p.flight?.actor?.getHandSocket?.('right') || p.flight?.actor?.rightHand;
    if (sock) sock.add(this.handLantern);
    else this.root.add(this.handLantern);
    if (!this.handLamp || !p.globalLamps.includes(this.handLamp)) {
      this.handLamp = p.lamp(p.x, p.y - 0.2, p.z, 2.75, '#ffc86e', 0.08, true);
    }
  }
  detachLanternVisual() {
    if (this.handLantern) { disposeGroup(this.handLantern); this.handLantern = null; }
  }
  attachOcarina() {
    const p = this.park;
    this.detachOcarinaVisual();
    this.handOcarina = makeHandOcarina();
    const sock = p.flight?.actor?.getHandSocket?.('left') || p.flight?.actor?.leftHand;
    if (sock) sock.add(this.handOcarina);
    else this.root.add(this.handOcarina);
  }
  detachOcarinaVisual() {
    if (this.handOcarina) { disposeGroup(this.handOcarina); this.handOcarina = null; }
  }
  reattachAfterLookChange() {
    if (this.lanternOn) this.attachLantern();
    if (this.ocarinaOn) this.attachOcarina();
  }
  pickCompassTarget(explicit = null) {
    if (explicit) return explicit;
    const p = this.park;
    if (p.worldMap?.pinned) return p.worldMap.pinned;
    let best = null, bestD = Infinity;
    for (const d of allLandmarkDefs) {
      if (p.sanctuaries?.discovered.has(d.id)) continue;
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      const gy = d.sky ? d.y : (p.regions?.groundY ? p.regions.groundY(d.x, d.z) : sanctuaryFloorY(d.x, d.z, p.total)) + 2.5;
      if (dist < bestD) { bestD = dist; best = { id: d.id, name: d.name, x: d.x, y: gy, z: d.z, sky: d.sky || 0 }; }
    }
    if (best) return best;
    for (const tr of (p.delight?.treasures || [])) {
      const dist = Math.hypot(tr.x - p.x, tr.z - p.z);
      if (dist < bestD) { bestD = dist; best = { id: tr.item?.id || 'keepsake', name: '今日季节信物 · ' + (tr.item?.name || '微光'), x: tr.x, y: (tr.y || 1.2) + 1.0, z: tr.z, sky: 0 }; }
    }
    if (best) return best;
    return { id: 'worldtree', name: '千年世界树圣殿', x: -38, y: terrain(-38, sanctuaryZ(-112), p.total) + 12, z: sanctuaryZ(-112), sky: 0 };
  }
  activateCompass(explicit = null) {
    const p = this.park;
    if (p.indoor) { p.events.notice?.('请走到户外使用寻光清风罗盘'); return; }
    const target = this.pickCompassTarget(explicit);
    this.clearCompass();
    const count = 44;
    const pos = new Float32Array(count * 3), phase = new Float32Array(count);
    for (let i = 0; i < count; i++) phase[i] = i / count;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aU', new T.BufferAttribute(phase, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { clock: p.time, alpha: { value: 1 } },
      vertexShader: `attribute float aU;uniform float clock;varying float vU;void main(){
        vU=aU;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((64.-aU*26.)/max(1.,-mv.z),2.5,18.);}`,
      fragmentShader: `uniform float clock,alpha;varying float vU;void main(){
        float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        float flow=.55+.45*sin(vU*14.-clock*6.);
        vec3 col=mix(vec3(1.,.92,.58),vec3(.65,.98,.88),vU);
        float a=pow(1.-d,1.7)*smoothstep(0.,.1,vU)*(1.-smoothstep(.8,1.,vU))*flow*alpha;
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.userData.ownMaterial = true;
    this.root.add(pts);
    this.compass = { pts, pos, mat, target, until: p.elapsed + 14, skyHinted: false };
    p.markDirty?.();
    const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
    const dir = compassDir(target.x - p.x, target.z - p.z);
    p.events.sfx?.('compass', 0);
    p.events.notice?.('寻光清风正引向 · ' + target.name + '（' + dir + ' ' + dist + ' m' + (target.sky ? ' · 高空云端' : '') + '）');
    p.events.propsChanged?.();
  }
  clearCompass() {
    if (!this.compass) return;
    this.compass.pts.removeFromParent();
    this.compass.pts.geometry.dispose();
    this.compass.mat.dispose();
    this.compass = null;
  }
  toggleSpyglass() {
    const p = this.park;
    if (p.indoor) { p.events.notice?.('观景镜适合在户外远眺群山与秘境'); return; }
    p.spyglassMode = !p.spyglassMode;
    if (p.spyglassMode) {
      p.telescopeMode = false;
      p.spyglassFov = 28;
      p.events.sfx?.('note', 4);
      p.events.notice?.('举起随身观景镜 · 滚轮调节焦距，按 K 留影 / Shift+K 明信片，按 3 或 Esc 收起');
    } else {
      p.events.notice?.('收起了随身观景镜');
    }
    p.markDirty?.();
    p.events.propsChanged?.();
  }
  toggleOcarina() {
    const p = this.park;
    if (!this.ocarinaOn && (p.indoor || p.flight?.active)) {
      p.events.notice?.(p.flight?.active ? '请平稳降落后再吹奏林间陶笛' : '请走到户外再吹奏林间陶笛');
      return;
    }
    this.ocarinaOn = !this.ocarinaOn;
    if (!this.ocarinaOn) {
      this.stopMelody();
      this.detachOcarinaVisual();
      p.events.notice?.('收起了林间陶笛');
    } else {
      this.attachOcarina();
      this.playOcarinaNote(0, true);
      p.events.notice?.('拿出林间陶笛 · 按 Z X C V B 吹奏五音，或点击「吹奏小调」');
    }
    p.events.propsChanged?.();
  }
  playOcarinaNote(idx, quiet = false) {
    const p = this.park;
    p.events.sfx?.('ocarina', idx);
    const cols = ['#ffe598', '#a6fae6', '#ffd0e4', '#b2e2ff', '#d8f5a6'];
    p.delight?.burst(p.x + Math.sin(p.yaw) * 0.6, p.y - 0.05, p.z - Math.cos(p.yaw) * 0.6, cols[idx % 5], 10, {
      spread: 0.65, up: 1.1, gravity: 0.08, life: 1.6, size: 36, additive: true
    });
    if (p.elapsed - this.lastResonance > 4.5) {
      if (Math.hypot(p.x + 37, p.z - sanctuaryZ(-84)) < 16) {
        this.lastResonance = p.elapsed; p.sanctuaries?.resonateCrystal();
      } else if (Math.hypot(p.x + 38, p.z - sanctuaryZ(-112)) < 22) {
        this.lastResonance = p.elapsed; p.sanctuaries?.awakenWorldTree();
      } else if (!quiet && Math.hypot(p.x - 16.5, p.z - sanctuaryZ(-50.5)) < 13) {
        this.lastResonance = p.elapsed; p.events.notice?.('陶笛清音在幽篁竹影间轻轻回荡');
      }
    }
  }
  playAutoMelody() {
    this.stopMelody();
    const seq = [0, 2, 3, 4, 3, 2, 4, 2, 1, 0];
    seq.forEach((n, i) => {
      const id = setTimeout(() => {
        if (this.ocarinaOn) this.playOcarinaNote(n, i > 0);
      }, i * 460);
      this.melodyTimers.push(id);
    });
  }
  stopMelody() {
    for (const id of this.melodyTimers) clearTimeout(id);
    this.melodyTimers = [];
  }
  throwPaperPlane() {
    const p = this.park;
    if (p.indoor) { p.events.notice?.('到户外开阔处或高崖再放飞折纸滑翔机吧'); return; }
    while (this.planes.length >= 3) {
      const old = this.planes.shift(); this.disposePlane(old);
    }
    const mesh = makePaperPlaneMesh();
    const dirX = Math.sin(p.yaw) * Math.cos(p.pitch);
    const dirY = Math.max(-0.15, Math.sin(p.pitch) + 0.12);
    const dirZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const x = p.x + dirX / len * 1.0, y = p.y - 0.18, z = p.z + dirZ / len * 1.0;
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    const tCount = 26, tPos = new Float32Array(tCount * 3);
    for (let i = 0; i < tCount; i++) { tPos[i * 3] = x; tPos[i * 3 + 1] = y; tPos[i * 3 + 2] = z; }
    const tGeo = new T.BufferGeometry(); tGeo.setAttribute('position', new T.BufferAttribute(tPos, 3));
    const tMat = new T.PointsMaterial({ color: 0xfff0be, size: 0.18, transparent: true, opacity: 0.65, depthWrite: false, blending: T.AdditiveBlending });
    const trail = new T.Points(tGeo, tMat); trail.frustumCulled = false; trail.userData.ownMaterial = true;
    this.root.add(trail);
    this.planes.push({
      mesh, trail, tPos, tIdx: 0, tTimer: 0,
      x, y, z, vx: (dirX / len) * 8.2, vy: (dirY / len) * 3.2 + 0.85, vz: (dirZ / len) * 8.2,
      age: 0, life: 15, seed: Math.random() * TAU, turn: (Math.random() - 0.5) * 0.22
    });
    p.events.sfx?.('paper', 0);
    p.events.notice?.(p.y > 14 ? '掷出折纸滑翔机，正乘着山谷高风向远方滑翔' : '折纸滑翔机乘微风轻盈滑出');
  }
  disposePlane(pl) {
    disposeGroup(pl.mesh);
    pl.trail.removeFromParent(); pl.trail.geometry.dispose(); pl.trail.material.dispose();
  }
  clearPlanes() {
    for (const pl of this.planes) this.disposePlane(pl);
    this.planes = [];
  }
  togglePicnic() {
    const p = this.park;
    if (p.indoor || p.flight.active || p.mode === 'sit' || p.seated) {
      p.events.notice?.(p.mode === 'sit' || p.seated ? '请先起身再铺开随地茶席' : '请在户外地面或云端平台铺开随地茶席');
      return;
    }
    if (this.picnic && Math.hypot(p.x - this.picnic.x, p.z - this.picnic.z) < 4.8) {
      this.removePicnic(false);
      p.events.notice?.('已收起随地茶席');
      p.events.propsChanged?.();
      return;
    }
    const px = p.x + Math.sin(p.yaw) * 1.95, pz = p.z - Math.cos(p.yaw) * 1.95;
    if (!p.canStand(px, pz)) { p.events.notice?.('前方空间不够平缓，换个空地试试铺开茶席'); return; }
    const pyCenter = p.walkHeight(px, pz);
    const rX = Math.cos(p.yaw) * 1.05, rZ = Math.sin(p.yaw) * 1.05;
    const fX = Math.sin(p.yaw) * 0.85, fZ = -Math.cos(p.yaw) * 0.85;
    const hFL = p.walkHeight(px + fX - rX, pz + fZ - rZ);
    const hFR = p.walkHeight(px + fX + rX, pz + fZ + rZ);
    const hBL = p.walkHeight(px - fX - rX, pz - fZ - rZ);
    const hBR = p.walkHeight(px - fX + rX, pz - fZ + rZ);
    const hSpan = Math.max(pyCenter, hFL, hFR, hBL, hBR) - Math.min(pyCenter, hFL, hFR, hBL, hBR);
    if (hSpan > 0.72) {
      p.events.notice?.('此处地面坡度过陡，请换一处更平缓的草地或平台铺开茶席');
      return;
    }
    this.removePicnic(true);
    const pyAvg = (pyCenter + (hFL + hFR + hBL + hBR) * 0.25) * 0.5;
    const py = Math.max(pyCenter, pyAvg) + 0.012;
    const dHdX = ((hFR + hBR) - (hFL + hBL)) * 0.5 / 2.10;
    const dHdFwd = ((hFL + hFR) - (hBL + hBR)) * 0.5 / 1.70;
    const maxTilt = 12 * Math.PI / 180;
    let tiltX = Math.atan(dHdFwd), tiltZ = Math.atan(dHdX);
    const tiltMag = Math.hypot(tiltX, tiltZ);
    if (tiltMag > maxTilt) {
      const k = maxTilt / tiltMag;
      tiltX *= k; tiltZ *= k;
    }
    const g = new T.Group();
    g.position.set(px, py, pz);
    g.rotation.order = 'YXZ';
    g.rotation.set(tiltX, -p.yaw, tiltZ);
    const b = new Batch(912), lit = new Batch(913);
    const padCol = p.season === 4 ? '#cadce6' : p.season === 3 ? '#9a8448' : '#588248';
    b.box(0, -0.028, 0, 2.40, 0.08, 2.00, padCol);
    b.box(0, 0.032, 0, 2.28, 0.044, 1.88, '#e8dcc4');
    for (let i = -2; i <= 2; i++) b.box(i * 0.42, 0.058, 0, 0.14, 0.012, 1.82, i % 2 ? '#c57b57' : '#6d9973');
    for (let j = -1; j <= 1; j++) b.box(0, 0.062, j * 0.55, 2.22, 0.012, 0.14, '#d8b46c');
    for (const sx of [-1.17, 1.17]) for (let k = -4; k <= 4; k++) b.box(sx, 0.024, k * 0.19, 0.07, 0.014, 0.045, '#f4e7cb');
    b.box(0.32, 0.095, -0.12, 0.72, 0.042, 0.54, '#6d4429');
    b.box(0.32, 0.118, -0.12, 0.64, 0.024, 0.46, '#8d5b3a');
    b.tube(0.20, 0.21, -0.18, 0.098, 0.14, 0.076, '#5b9485', 10);
    b.tube(0.20, 0.288, -0.18, 0.062, 0.024, 0.052, '#74ad9d', 8);
    b.ell(0.20, 0.312, -0.18, 0.024, 0.022, 0.024, '#d8ae58');
    b.branch([0.28, 0.21, -0.18], [0.36, 0.26, -0.20], 0.018, 0.012, '#5b9485', 5);
    b.branch([0.11, 0.24, -0.18], [0.08, 0.18, -0.16], 0.014, 0.014, '#4f3424', 5);
    for (const [cx, cz] of [[0.46, -0.02], [0.33, 0.07]]) {
      b.tube(cx, 0.165, cz, 0.050, 0.072, 0.042, '#f4f7ef', 8);
      b.tube(cx, 0.198, cz, 0.040, 0.008, 0.040, '#8d5b2b', 8);
    }
    b.tube(-0.68, 0.16, -0.48, 0.095, 0.09, 0.095, '#4f3423', 8);
    b.tube(-0.68, 0.40, -0.48, 0.102, 0.045, 0.046, '#4f3423', 8);
    b.tube(-0.68, 0.375, -0.48, 0.096, 0.014, 0.096, '#d2a452', 8);
    for (let j = 0; j < 4; j++) {
      const a = j * TAU / 4 + Math.PI / 4;
      b.branch([-0.68 + Math.cos(a) * 0.078, 0.20, -0.48 + Math.sin(a) * 0.078], [-0.68 + Math.cos(a) * 0.082, 0.38, -0.48 + Math.sin(a) * 0.082], 0.008, 0.008, '#3a281f', 4);
    }
    lit.tube(-0.68, 0.29, -0.48, 0.076, 0.155, 0.076, '#ffe28a', 8);
    const bm = b.mesh(g, p.mat, false, true);
    if (bm) bm.userData.noOcclude = true;
    const lm = lit.mesh(g, new T.MeshBasicMaterial({ vertexColors: true }), false, false);
    if (lm) { lm.userData.ownMaterial = true; lm.userData.noOcclude = true; }
    const glow = new T.Sprite(new T.SpriteMaterial({ map: this.halo, color: 0xffca70, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
    glow.userData.ownMaterial = glow.userData.shared = glow.userData.noOcclude = true; glow.position.set(-0.68, 0.30, -0.48); glow.scale.set(1.3, 1.3, 1); g.add(glow);
    const steam = [];
    for (let j = 0; j < 3; j++) {
      const w = new T.Sprite(new T.SpriteMaterial({ map: this.halo, color: 0xfff9ea, transparent: true, opacity: 0.14, depthWrite: false }));
      w.userData.ownMaterial = w.userData.shared = w.userData.noOcclude = true;
      w.scale.set(0.16, 0.24, 1); w.position.set(0.40, 0.24, -0.01); g.add(w);
      steam.push(w);
    }
    this.root.add(g);
    const lamp = p.lamp(px, py + 0.45, pz, 1.5, '#ffc86a', 0.06, true);
    this.picnic = { group: g, x: px, y: py, z: pz, yaw: p.yaw, sky: p.skyPlace, lamp, steam };
    p.delight?.burst(px, py + 0.35, pz, '#ffe69e', 18, { spread: 1.1, up: 0.9, gravity: 0.5, life: 1.6, size: 36, additive: true });
    p.events.sfx?.('note', 2);
    p.events.notice?.('已铺开随地茶席 · 按 E 坐下小憩，再次按 6 收起');
    p.markDirty?.();
    p.events.propsChanged?.();
  }
  removePicnic(silent = true) {
    if (!this.picnic) return;
    const p = this.park;
    if (this.picnic.lamp) {
      const idx = p.globalLamps.indexOf(this.picnic.lamp);
      if (idx >= 0) p.globalLamps.splice(idx, 1);
    }
    disposeGroup(this.picnic.group);
    this.picnic = null;
    p.markDirty?.();
    if (!silent) p.events.propsChanged?.();
  }
  sitOnPicnic() {
    if (!this.picnic) return;
    const p = this.park, pc = this.picnic;
    const prev = p.canWalkAway(p.x, p.z) ? { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, sky: p.skyPlace } : null;
    p.setAt(-pc.z, pc.x, pc.yaw, 0.02, pc.sky);
    p.outdoorStandAt = prev || { ...p.findSafeStand(pc.x, pc.z), yaw: pc.yaw, pitch: 0.02, sky: pc.sky };
    p.mode = 'sit'; p.events.mode?.('sit');
    p.events.notice?.('坐在茶席上喝口热茶，慢慢欣赏眼前的风景 · 按 W 起身');
  }
  extraHits() {
    if (!this.picnic || this.park.indoor) return this._emptyHits || (this._emptyHits = []);
    const pc = this.picnic;
    if (!this._picnicHit) {
      this._picnicHit = [{ action: { type: 'picnic-sit', title: '在随地茶席静坐喝茶' }, point: new T.Vector3(), r: 1.35 }];
    }
    this._picnicHit[0].point.set(pc.x, pc.y + 0.35, pc.z);
    return this._picnicHit;
  }
  update(t, dt) {
    const p = this.park;
    if (this.picnic?.steam) {
      for (let j = 0; j < this.picnic.steam.length; j++) {
        const w = this.picnic.steam[j];
        w.visible = !p.soft;
        if (!p.soft) {
          const f = (t * 0.42 + j * 0.33) % 1;
          w.position.set(0.40 + 0.04 * Math.sin(f * 6 + t), 0.23 + f * 0.34, 0.02 + 0.03 * Math.cos(f * 5));
          w.material.opacity = 0.18 * Math.sin(f * Math.PI);
        }
      }
    }
    const showOnActor = !!p.flight?.actor?.root?.visible;
    const emote = p.flight?.getEmoteState?.();
    const rightBusy = !!(emote?.active && RIGHT_HAND_EMOTES.has(emote.id));
    const leftBusy = !!(emote?.active && emote.id === 'lean_read');
    if (this.handOcarina) {
      this.handOcarina.visible = this.ocarinaOn && showOnActor && !p.indoor && !p.flight.active && !leftBusy;
    }
    if (this.lanternOn) {
      if (!this.handLantern) this.attachLantern();
      if (this.handLantern) {
        this.handLantern.visible = showOnActor && !p.indoor && !rightBusy;
        // Keep hand lantern gravity-aligned upright in world space (never flips upside down when raising arms!)
        if (this.handLantern.parent) {
          this.handLantern.parent.updateWorldMatrix(true, false);
          this.handLantern.parent.getWorldQuaternion(_tmpParentQuat);
          this.handLantern.quaternion.copy(_tmpParentQuat).invert();
          if (!p.soft) {
            const sway = Math.sin(t * 2.6) * 0.045;
            _tmpSwayEuler.set(sway, 0, Math.cos(t * 2.1) * 0.035);
            _tmpSwayQuat.setFromEuler(_tmpSwayEuler);
            this.handLantern.quaternion.multiply(_tmpSwayQuat);
          }
        }
      }
      if (this.handLamp) {
        if (showOnActor && this.handLantern && this.handLantern.visible) {
          this.handLantern.getWorldPosition(_tmpPropVec);
          this.handLamp.x = _tmpPropVec.x; this.handLamp.y = _tmpPropVec.y; this.handLamp.z = _tmpPropVec.z;
        } else {
          this.handLamp.x = p.x + Math.sin(p.yaw) * 0.65;
          this.handLamp.y = p.y - 0.18;
          this.handLamp.z = p.z - Math.cos(p.yaw) * 0.65;
        }
        this.handLamp.intensity = p.indoor ? 0 : 2.85;
      }
    }
    if (this.compass) {
      const c = this.compass, rem = c.until - p.elapsed;
      if (rem <= 0 || p.indoor) {
        this.clearCompass();
      } else {
        const dx = c.target.x - p.x, dz = c.target.z - p.z, ty = c.target.sky ? (c.target.y || 27.5) : (c.target.y || p.y), dy = ty - p.y;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        const reached = c.target.sky
          ? (p.skyPlace === c.target.id || (dist < 8.5 && Math.abs(dy) < 9.5))
          : (!p.skyPlace && dist < 5.5 && Math.abs(dy) < 6.5);
        if (reached) {
          this.clearCompass();
          p.events.notice?.('清风引路已抵达「' + c.target.name + '」附近');
        } else {
          if (c.target.sky && !p.skyPlace && !p.flight.active && dist < 9.5 && Math.abs(dy) >= 9.5 && !c.skyHinted) {
            c.skyHinted = true;
            p.events.notice?.('「' + c.target.name + '」就在正上方云端 · 按 F 展翼升空或借翠风气旋前往');
          }
          const reach = Math.min(26, dist);
          const ux = dx / dist, uz = dz / dist, sx = -uz, sz = ux;
          const count = c.pos.length / 3;
          for (let i = 0; i < count; i++) {
            const u = i / (count - 1);
            const along = c.target.sky && dist < 8 ? u * dist : 1.4 + u * reach;
            const wave = Math.sin(u * 6.5 - t * 4.4) * (0.45 + u * 1.15);
            const lift = c.target.sky && dist < 10 ? u * clamp(dy * 0.65, 2, 18) : Math.sin(u * Math.PI) * 1.1 + u * clamp(dy * 0.45, -3, 10) + Math.cos(u * 5 - t * 3.2) * 0.32;
            c.pos[i * 3] = p.x + ux * along + sx * wave;
            c.pos[i * 3 + 1] = p.y - 0.15 + lift;
            c.pos[i * 3 + 2] = p.z + uz * along + sz * wave;
          }
          c.pts.geometry.attributes.position.needsUpdate = true;
          c.mat.uniforms.alpha.value = clamp(rem / 2.2, 0, 1);
        }
      }
    }
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const pl = this.planes[i];
      pl.age += dt;
      const spd = Math.hypot(pl.vx, pl.vz);
      const ang = Math.atan2(pl.vx, -pl.vz) + pl.turn * dt * Math.sin(pl.age * 0.9 + pl.seed);
      pl.vx = Math.sin(ang) * Math.max(4.5, spd * (1 - 0.035 * dt));
      pl.vz = -Math.cos(ang) * Math.max(4.5, spd * (1 - 0.035 * dt));
      pl.vy = mix(pl.vy, -0.52 + 0.45 * Math.sin(pl.age * 2.2 + pl.seed), Math.min(1, dt * 1.8));
      pl.x += pl.vx * dt; pl.y += pl.vy * dt; pl.z += pl.vz * dt;
      pl.mesh.position.set(pl.x, pl.y, pl.z);
      pl.mesh.rotation.set(clamp(pl.vy * 0.18, -0.45, 0.35), -ang, Math.sin(pl.age * 0.9 + pl.seed) * -0.22, 'YXZ');
      pl.tTimer += dt;
      if (pl.tTimer >= 0.045) {
        pl.tTimer = 0;
        const k = pl.tIdx * 3;
        pl.tPos[k] = pl.x; pl.tPos[k + 1] = pl.y; pl.tPos[k + 2] = pl.z;
        pl.tIdx = (pl.tIdx + 1) % (pl.tPos.length / 3);
        pl.trail.geometry.attributes.position.needsUpdate = true;
      }
      const floor = p.regions?.groundY ? p.regions.groundY(pl.x, pl.z) : terrain(pl.x, pl.z, p.total);
      if (pl.age >= pl.life || pl.y <= floor + 0.12) {
        p.delight?.burst(pl.x, Math.max(pl.y, floor + 0.15), pl.z, '#fff2c6', 10, { spread: 0.5, up: 0.4, gravity: 0.8, life: 1.1, size: 26 });
        this.disposePlane(pl); this.planes.splice(i, 1);
      }
    }
  }
}
