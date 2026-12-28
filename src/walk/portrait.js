// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import { Traveler, looks, STYLE_OPTIONS, normalizeTravelerStyle } from './traveler.js';
import { disposeGroup } from './geometry.js';
import { haloMap } from './craft.js';
export { looks, STYLE_OPTIONS };

// 预览和漫步共用同一个旅人模型（64 组外观索引 100% 一致，同时支持 v1.27 扩展风格实时预览）。
// 独立三点棚光 + ACESFilmic 与主森林一致，零监听/WebGL 泄漏。
export class Portrait {
  constructor(canvas, look, style = null) {
    this.canvas = canvas;
    const renderer = this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(34, 1, 0.03, 28);
    const scene = this.scene;
    scene.add(new T.HemisphereLight('#fff8eb', '#d7c0a6', 1.82));
    for (const [x, y, z, c, i] of [
      [2.2, 4.1, -3.1, '#fff3db', 2.18],
      [-3.1, 2.2, 1.9, '#ffd28a', 2.62],
      [-1.1, 2.3, -3.2, '#bdddf4', 0.78],
      [0.6, 1.6, 3.2, '#ffe5bd', 0.65]
    ]) {
      const key = new T.DirectionalLight(c, i);
      key.position.set(x, y, z);
      scene.add(key);
    }
    const oval = new T.Mesh(new T.PlaneGeometry(1.42, 0.81), new T.MeshBasicMaterial({ map: haloMap(), color: '#17221d', transparent: true, opacity: 0.74 }));
    oval.position.y = -0.01;
    oval.rotation.x = -Math.PI / 2;
    oval.userData.ownMaterial = true;
    scene.add(oval);

    this.yaw = -0.23;
    this.wings = false;
    this.look = look ? { ...look } : { hair: 0, skin: 0, outfit: 0 };
    this.style = normalizeTravelerStyle(style);

    this.set(this.look, this.style);
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    let last = null;
    canvas.onpointerdown = e => { last = e.clientX; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (last !== null) { this.turn((e.clientX - last) * 0.014); last = e.clientX; } };
    canvas.onpointerup = canvas.onlostpointercapture = canvas.onpointercancel = () => { last = null; };
    canvas.onkeydown = e => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        this.turn(e.code === 'ArrowRight' ? 0.3 : -0.3);
      }
    };
  }
  resize() {
    if (!this.renderer) return;
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(1.65, devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.render();
  }
  set(look, style = undefined) {
    if (look) this.look = { ...look };
    if (style !== undefined) this.style = normalizeTravelerStyle(style);
    if (this.actor) { this.actor.root.removeFromParent(); this.actor.dispose(); }
    this.actor = new Traveler(this.look, this.style);
    this.scene.add(this.actor.root);
    this.render();
  }
  setStyle(style) {
    this.style = normalizeTravelerStyle(style);
    if (this.actor) {
      this.actor.applyStyle(this.style);
      this.render();
    } else {
      this.set(this.look, this.style);
    }
  }
  setHeightFast(h) {
    this.style = normalizeTravelerStyle({ ...this.style, h });
    if (this.actor) {
      this.actor.setHeightFast(h);
      this.render();
    }
    return this.style;
  }
  turn(angle) { this.yaw += angle; this.render(); }
  render() {
    if (!this.renderer || !this.actor) return;
    const wing = this.wings;
    const hScale = this.style?.height || 1.0;
    const bWidth = [0.91, 1.0, 1.11][this.style?.b ?? 1];
    const spanScale = Math.max(1, hScale * bWidth);
    const hatMargin = this.style?.ht ? 0.42 : 0;
    const standingPad = hScale > 1.05 ? 0.28 : 0.10;
    const d = wing
      ? Math.max(5.75, 9.6 / this.camera.aspect) * spanScale
      : (3.62 * Math.max(1, hScale) + hatMargin + standingPad);
    this.camera.position.set(0, wing ? (3.57 * Math.max(1, hScale * 0.96)) : (1.28 * hScale + hatMargin * 0.22), -d);
    this.camera.lookAt(0, wing ? (1.14 * hScale) : (0.98 * hScale + hatMargin * 0.16), 0);
    this.camera.updateProjectionMatrix();
    this.actor.root.rotation.y = this.yaw;
    this.actor.update(0.05, { time: 1.52, speed: 0, disp: 0, air: wing ? 1 : 0, bank: 0, climb: 0, soft: true, inPortrait: true });
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.observer.disconnect();
    if (this.canvas) {
      this.canvas.onpointerdown = this.canvas.onpointermove = this.canvas.onpointerup =
        this.canvas.onlostpointercapture = this.canvas.onpointercancel = this.canvas.onkeydown = null;
    }
    if (this.actor) { this.actor.root.removeFromParent(); this.actor.dispose(); this.actor = null; }
    disposeGroup(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer = null;
  }
}
