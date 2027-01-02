// SPDX-License-Identifier: MPL-2.0
// 3D 树木成长、项目标记、时光回溯场景绑定与资源生命周期管理器。
// 严守原则：零布局平移（不重排 atlas）、零共享材质污染（绝不修改 park.mat）、
// 零泄漏释放、全非遮挡标记 userData.noOcclude = true、热循环零堆分配。

import * as T from './three.module.min.js';
import {track, terrain, tileLength, dateText, clamp} from './atlas.js';
import {Batch, naturalMaterial, rgb, tint, disposeGroup, disposeMaterial} from './geometry.js';
import {macroTerrainY} from './openworld.js';
import {
  STAGE_HIDDEN,
  STAGE_SPROUT,
  STAGE_SAPLING,
  STAGE_ADULT,
  isValidDay,
  resolveTreeGrowth,
  getGrowthMetrics,
  describeCarryProgress
} from './growth.js';

// 用叶片在小径内侧标出项目参与的日期，双叶表示共同培育。
// 与地面的环共用可见性。按区块合批，只在筛选时创建。
function newTrailLeaves(parent,count){
  const g=new T.BufferGeometry(),v=[],colors=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=(i+1)*Math.PI/4;
    v.push(0,.047,0,Math.cos(b)*.122,0,Math.sin(b)*.26,Math.cos(a)*.122,0,Math.sin(a)*.26);
    const shade=i>=2&&i<6?.68:1;
    colors.push(1,.98,.81,shade,shade,shade,shade,shade,shade);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=new T.InstancedMesh(g,mat,count*6);
  mesh.name='GroveFootprints';mesh.userData.shared=true;mesh.userData.noOcclude=true;
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;parent.add(mesh);
  return mesh;
}
function markTrail(chunk,b,info,total,idx){
  const mesh=chunk.leaves||(chunk.leaves=newTrailLeaves(chunk.parent,chunk.trees.length));
  const side=b.x<track(-b.z)?-1:1;
  const col=info.primaryMeta?.color||'#82c79c';
  const paired=info.coCultivated&&info.secondaryMeta;
  // 平缓主路上三枚渐大的叶印指向树。坡面跟随地面法线，跨桥不铺到水面。
  for(let i=0;i<3;i++){
    const z=b.z+1.26-i*.49;
    if(total>=50&&z< -15&&z> -27)continue;
    const x=track(-z)+side*(.38+i*.46);
    const y=macroTerrainY(x,z,total);
    const sx=(macroTerrainY(x+.15,z,total)-y)/.15,sz=(macroTerrainY(x,z+.15,total)-y)/.15;
    if(!Number.isFinite(y)||Math.abs(sx)+Math.abs(sz)>.80)continue;
    for(let j=0;j<(paired?2:1);j++){
      _pos.set(x+side*j*.20,y+.042+side*j*.2*sx,z+j*.115);
      _quat.setFromEuler(_euler.set(-Math.atan(sz),side*(j?-1.4:-.45),Math.atan(sx),'ZXY'));
      _scl.setScalar((.72+.16*i)*(j?.79:1));
      _mat4.compose(_pos,_quat,_scl);mesh.setMatrixAt(idx,_mat4);
      _col.set(j?info.secondaryMeta.color:col).multiplyScalar(j?.76:.61);mesh.setColorAt(idx++,_col);
    }
  }
  return idx;
}
const HIDDEN_LAYER = 2;
const DEFAULT_LAYER = 0;
const MAX_ANIM_SLOTS = 16;
const ANIM_DURATION_SEC = 0.38;
const ANIM_MAX_DIST_SQ = 28 * 28;
const MAX_DISTANT_FLAGS = 10;

// 预分配热循环临时对象，确保逐帧更新零堆分配（守恒 < 40 KB/f）
const _mat4 = new T.Matrix4();
const _pos = new T.Vector3();
const _quat = new T.Quaternion();
const _scl = new T.Vector3();
const _euler = new T.Euler();
const _col = new T.Color();
const _col2 = new T.Color();
const _up = new T.Vector3(0, 1, 0);
const _nrm = new T.Vector3();
const _qSlope = new T.Quaternion();
const _qYaw = new T.Quaternion();
const _zeroMat = new T.Matrix4().makeScale(0, 0, 0);

// ---------------------------------------------------------------------------
// 共享低多边形几何构造（全由 GroveViewManager.dispose() 统一释放）
// ---------------------------------------------------------------------------
function buildPlaqueBackingGeo() {
  const b = new Batch(9101);
  b.box(0, 0, 0, 0.61, 0.34, 0.09, '#ffffff');
  return b.geometry();
}

// 幼苗（初植/抽枝）独立三角斜顶木签：稳稳插入土面，低于树冠且高于草丛（V20 / 03 B）
function buildSaplingStakeGeo() {
  const b = new Batch(9102);
  // 尖底木桩（宽上窄下插入地下 0.14m，确保坡面零悬空）
  b.tube(0, 0.24, 0, 0.024, 0.74, 0.048, '#e0d6c8', 3);
  // 顶部斜切三角木牌背板（完整包边承载 #N 编号面）
  b.box(0, 0.62, 0.015, 0.58, 0.28, 0.058, '#ffffff', [-0.14, 0, 0]);
  // 三角屋脊小顶帽（辨识度极高的三角木签轮廓）
  b.tri([-0.31, 0.76, 0.044], [0.31, 0.76, 0.044], [0, 0.90, 0.01], '#efe5d4');
  b.tri([0.31, 0.76, -0.018], [-0.31, 0.76, -0.018], [0, 0.90, 0.01], '#cbbba3');
  return b.geometry();
}

// 贴地圆环几何工厂（每区块独立缓冲仅 ~1.1 KB，避免多区块共享属性在 dispose 时互删 GPU VBO）
function createGroundRingGeometry(segments = 28) {
  const rIn = 0.58;
  const rOut = 1.06;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = t * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const vi = i * 2;
    positions[vi * 3] = ca * rIn;
    positions[vi * 3 + 1] = 0;
    positions[vi * 3 + 2] = sa * rIn;
    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = t;

    positions[(vi + 1) * 3] = ca * rOut;
    positions[(vi + 1) * 3 + 1] = 0;
    positions[(vi + 1) * 3 + 2] = sa * rOut;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = t;

    if (i < segments) {
      const a0 = vi, a1 = vi + 1, b0 = vi + 2, b1 = vi + 3;
      indices.push(a0, a1, b0, a1, b1, b0);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildGroundRingBaseGeo(segments = 28) {
  return createGroundRingGeometry(segments);
}

// 实例化树牌/木签/项目签专用材质（正确支持 USE_INSTANCING 世界坐标雾效与灯火，绝不修改 park.mat）
function makeInstancedGroveMaterial(park) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.customProgramCacheKey = () => 'grove-instanced-v1';
  mat.onBeforeCompile = shader => {
    const atmo = park?.atmo;
    if (atmo) {
      shader.uniforms.atmoSunDir = atmo.sunDir;
      shader.uniforms.atmoSunColor = atmo.sunColor;
      shader.uniforms.atmoSkyColor = atmo.skyColor;
      shader.uniforms.atmoMistColor = atmo.mistColor;
      shader.uniforms.atmoCoolMist = atmo.coolMist;
      shader.uniforms.atmoMistStrength = atmo.mistStrength;
      shader.uniforms.atmoNight = atmo.night;
      shader.uniforms.atmoLampPos = atmo.lampPos;
      shader.uniforms.atmoLampCol = atmo.lampCol;
    }
    shader.vertexShader = 'varying vec3 vGWorld; varying vec3 vGNormal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 gInstP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gInstP = instanceMatrix * gInstP;
        #endif
        vGWorld = (modelMatrix * gInstP).xyz;
        vec3 gN = objectNormal;
        #ifdef USE_INSTANCING
          gN = mat3(instanceMatrix) * gN;
        #endif
        vGNormal = normalize(mat3(modelMatrix) * gN);
      `);
    if (atmo) {
      shader.fragmentShader = `
        varying vec3 vGWorld; varying vec3 vGNormal;
        uniform vec3 atmoSunDir, atmoSunColor, atmoSkyColor, atmoMistColor, atmoCoolMist;
        uniform float atmoMistStrength, atmoNight;
        uniform vec4 atmoLampPos[6];
        uniform vec3 atmoLampCol[6];
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 gNrm = normalize(vGNormal) * (gl_FrontFacing ? 1. : -1.);
        for (int li = 0; li < 6; li++) {
          vec4 lp = atmoLampPos[li];
          if (lp.w > 0.001) {
            vec3 lv = lp.xyz - vGWorld;
            float d2 = dot(lv, lv);
            if (d2 < 144.) {
              float att = lp.w / (1. + 0.21 * d2 + 0.016 * d2 * d2);
              outgoingLight += diffuseColor.rgb * atmoLampCol[li] * att * (0.38 + 0.62 * max(0., dot(gNrm, normalize(lv))));
            }
          }
        }
        float distCam = distance(cameraPosition, vGWorld);
        float lowBand = exp(-max(0., vGWorld.y + 0.45) * 0.27);
        float mistAmt = clamp((lowBand * smoothstep(10., 68., distCam) + smoothstep(22., 96., distCam) * 0.26) * atmoMistStrength, 0., 0.58);
        vec3 rayDir = normalize(vGWorld - cameraPosition);
        float sunAlign = dot(rayDir, atmoSunDir);
        vec3 dualMist = mix(atmoCoolMist, atmoMistColor, smoothstep(-0.55, 0.55, sunAlign));
        outgoingLight = mix(outgoingLight, dualMist, mistAmt);
        #include <opaque_fragment>
      `);
    }
  };
  return mat;
}

// 近景项目小木签（插在树根侧，用 instanceColor 呈现项目色，不修改共享树材质）
function buildProjectPinGeo() {
  const b = new Batch(9103);
  b.tube(0, 0.24, 0, 0.018, 0.52, 0.022, '#c8b69c', 5);
  // 菱形/小旗木牌头部
  b.box(0, 0.54, 0, 0.22, 0.22, 0.045, '#ffffff', [0, 0, Math.PI * 0.25]);
  return b.geometry();
}

// 入口满额前陶盆（Batch.tube 第 4 参为底半径，第 6 参为顶半径：窄底宽口！）
function buildCarryPotGeo() {
  const b = new Batch(9104);
  // 陶盆盆身（底 0.16 -> 顶 0.24）
    b.tube(0, 0.17, 0, 0.16, 0.34, 0.24, '#ac6044', 24);
  // 陶盆卷边口沿
    b.tube(0, 0.345, 0, 0.248, 0.058, 0.262, '#cf8154', 24);
    b.tube(0,.299,0,.233,.018,.239,'#754637',24);
    b.tube(0,.26,0,.222,.012,.228,'#f4ca8b',24);
    b.tube(0,.105,0,.186,.014,.192,'#e4aa6e',24);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      b.ell(.208*Math.sin(a),.187,.208*Math.cos(a),.021,.044,.009,'#ffd597',[-.23,a,.46],0);
    }
  // 盆底托盘
  b.tube(0, 0.018, 0, 0.20, 0.036, 0.21, '#9d5536', 10);
  // 湿润深色培养土
  b.tube(0, 0.325, 0, 0.215, 0.045, 0.225, '#4b3626', 10);
    b.tube(0,.376,0,.215,.012,.217,'#513529',24);
    for(let i=0;i<24;i++){
      const a=i*2.4,r=.052+.151*b.rand(),h=.008+b.rand()*.009;
      b.ell(Math.cos(a)*r,.38,Math.sin(a)*r,h*1.3,h,h,i%4?'#724d33':'#c4915c');
    }
  return b.geometry();
}

function buildCarrySproutGeo() {
  const b = new Batch(9105);
  // 柔嫩绿芽茎
  b.branch([0, 0, 0], [0.015, 0.22, 0.008], 0.018, 0.011, '#6ba64c', 5, 0.03);
  // 两枚对称子叶
  b.ell(0.085, 0.22, 0.012, 0.095, 0.024, 0.052, '#92cc5c', [0.1, 0.12, -0.34], 0.04);
  b.ell(-0.078, 0.21, -0.008, 0.090, 0.024, 0.048, '#83be52', [-0.08, -0.15, 0.36], 0.04);
  // 顶心嫩芽尖
  b.ell(0.012, 0.255, 0.005, 0.028, 0.042, 0.026, '#c4e87c', [0, 0, 0], 0.045);
  return b.geometry();
}

function makeDimTreeMaterial(park) {
  const mat = naturalMaterial(park.time, false, park.atmo);
  mat.customProgramCacheKey = () => 'forest-v4-dim';
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    if (prevCompile) prevCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        float groveLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        outgoingLight = mix(outgoingLight, vec3(groveLum), 0.54) * 0.86;
        #include <opaque_fragment>
      `
    );
  };
  return mat;
}

function makeGroundRingMaterial(park) {
  const atmoNight = park?.atmo?.night || { value: 0 };
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    customProgramCacheKey: () => 'grove-ring-v1',
    uniforms: {
      uNight: atmoNight
    },
    vertexShader: `
      attribute vec3 aCol1;
      attribute vec3 aCol2;
      attribute vec4 aMeta;
      varying vec2 vUv;
      varying vec3 vCol1;
      varying vec3 vCol2;
      varying vec4 vMeta;
      void main() {
        vUv = uv;
        vCol1 = aCol1;
        vCol2 = aCol2;
        vMeta = aMeta;
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vCol1;
      varying vec3 vCol2;
      varying vec4 vMeta;
      void main() {
        float alpha = vMeta.w;
        if (alpha < 0.01) discard;
        float r = vUv.x;
        float ang = vUv.y;
        float arc = clamp(vMeta.x, 0.08, 1.0);
        float isDual = vMeta.y;
        float isIncomplete = vMeta.z;

        // 内环：参与度弧长 + 淡底轨
        float innerBand = smoothstep(0.06, 0.14, r) * (1.0 - smoothstep(0.38, 0.46, r));
        float inArc = step(ang, arc);
        float innerAlpha = innerBand * mix(0.24, 0.86, inArc);

        // 外环：共同培育双圈（第二已知项目颜色）；若仅含未知份额则绘轻虚线提示
        float outerBand = smoothstep(0.58, 0.66, r) * (1.0 - smoothstep(0.88, 0.96, r));
        float dash = step(0.45, fract(ang * 12.0));
        float outerAlpha = outerBand * (isDual > 0.5 ? 0.80 : (isIncomplete > 0.5 ? 0.42 * dash : 0.0));

        float a = max(innerAlpha, outerAlpha) * alpha;
        if (a < 0.02) discard;

        vec3 baseCol = outerAlpha > innerAlpha
          ? (isDual > 0.5 ? vCol2 : vec3(0.68, 0.72, 0.75))
          : mix(vCol1 * 0.72, vCol1, inArc);
        // 限制亮度：夜晚柔和、雪地不刺眼
        float lumCap = mix(0.92, 0.66, uNight);
        gl_FragColor = vec4(baseCol * lumCap, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function makeCarryRingMaterial(park) {
  const atmoNight = park?.atmo?.night || { value: 0 };
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    customProgramCacheKey: () => 'grove-carry-ring-v1',
    uniforms: {
      uProgress: { value: 0 },
      uNight: atmoNight,
      uColor: { value: rgb('#5ba872') },
      uTrack: { value: rgb('#b7ab94') }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress, uNight;
      uniform vec3 uColor, uTrack;
      varying vec2 vUv;
      void main() {
        float r = vUv.x;
        float band = smoothstep(0.10, 0.22, r) * (1.0 - smoothstep(0.76, 0.88, r));
        if (band < 0.02) discard;
        float fill = step(vUv.y, clamp(uProgress, 0.0, 1.0));
        vec3 col = mix(uTrack, uColor, fill) * mix(0.92, 0.68, uNight);
        float a = band * mix(0.28, 0.85, fill);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function makeLeafFlagSprite(text, colorHex, symbol) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  // 圆角叶形小旗底板（低饱和木质绿/项目色边，非刺眼强光）
  ctx.clearRect(0, 0, 256, 96);
  ctx.fillStyle = 'rgba(28, 44, 38, 0.88)';
  ctx.beginPath();
  ctx.moveTo(22, 14);
  ctx.lineTo(228, 14);
  ctx.quadraticCurveTo(246, 48, 228, 82);
  ctx.lineTo(22, 82);
  ctx.quadraticCurveTo(10, 82, 10, 68);
  ctx.lineTo(10, 28);
  ctx.quadraticCurveTo(10, 14, 22, 14);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = colorHex || '#68b08a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 左侧项目色徽标圆点
  ctx.fillStyle = colorHex || '#68b08a';
  ctx.beginPath();
  ctx.arc(38, 48, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fdf8ec';
  ctx.font = '600 18px "Microsoft YaHei UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol || '●', 38, 49);

  ctx.textAlign = 'left';
  ctx.font = '600 26px "Microsoft YaHei UI", sans-serif';
  ctx.fillStyle = '#f8f2e2';
  ctx.fillText(text, 60, 50, 158);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 2;
  const mat = new T.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false
  });
  const sprite = new T.Sprite(mat);
  sprite.scale.set(2.55, 0.96, 1);
  sprite.userData.shared = true; // 保护 Three.js 内部静态 Sprite 共享几何不被 disposeGroup 误删
  sprite.userData.ownMaterial = true;
  sprite.userData.noOcclude = true;
  return sprite;
}

// 依据局部地形坡度构造贴地圆环矩阵（零悬空、零穿地）
function computeTerrainRingMatrix(x, z, radius, total, outMatrix) {
  const eps = 0.55;
  const yc = macroTerrainY(x, z, total);
  const gx = (macroTerrainY(x + eps, z, total) - macroTerrainY(x - eps, z, total)) / (2 * eps);
  const gz = (macroTerrainY(x, z + eps, total) - macroTerrainY(x, z - eps, total)) / (2 * eps);
  _nrm.set(-gx, 1, -gz).normalize();
  _qSlope.setFromUnitVectors(_up, _nrm);
  _pos.set(x, yc + 0.055, z);
  _scl.set(radius, 1, radius);
  outMatrix.compose(_pos, _qSlope, _scl);
}

// ---------------------------------------------------------------------------
// GroveViewManager：统一管理全部已载区块的 TreeVisualBinding / DaySignBinding / 陶盆 / 远景叶旗
// ---------------------------------------------------------------------------
export class GroveViewManager {
  constructor(park) {
    this.park = park;
    this._groveIndex = null;
    this._asOfDay = null;
    this._filterToken = null;
    this._carryMs = 0;
    this._pendingMidnight = false;
    this._rapidScrub = false;

    // 独立回退开关（V21 / V41）
    this.enableGrowth = true;
    this.enableGrowthAnim = true;
    this.enableProjectMarkers = true;
    this.reducedLabels = false;

    // 共享几何与材质（均在 dispose() 中释放，绝不污染 park.mat）
    this._plaqueGeo = buildPlaqueBackingGeo();
    this._stakeGeo = buildSaplingStakeGeo();
    this._ringBaseGeo = buildGroundRingBaseGeo(28);
    this._pinGeo = buildProjectPinGeo();
    this._potGeo = buildCarryPotGeo();
    this._sproutGeo = buildCarrySproutGeo();
    this._ringMat = makeGroundRingMaterial(park);
    this._carryRingMat = makeCarryRingMaterial(park);
    this._instancedMat = makeInstancedGroveMaterial(park);
    this._dimTreeMat = null; // 仅首次启用项目筛选时惰性创建

    // 区块绑定表：Map<THREE.Group (chunk parent), ChunkBinding>
    this.chunks = new Map();
    this._chunkList = [];
    this._buildingChunk = null;

    // 远景项目日期叶旗容器（挂于 park.outdoors，切换/清空筛选时彻底释放）
    this._flagsGroup = new T.Group();
    this._flagsGroup.name = 'GroveProjectFlags';
    this._flagsGroup.userData.noOcclude = true;
    this._lastFlagKey = '';

    // 入口满额前陶盆（仅在 carryMs > 0 且 enableGrowth 时显示，绝不改树数或 atlas）
    this._potGroup = null;
    this._potSprout = null;
    this._potRing = null;
    this._potHit = null;
    this._extraHits = [];

    // 固定 16 槽位近景阶段柔和过渡动画池（零每帧堆分配）
    this._animSlots = Array.from({ length: MAX_ANIM_SLOTS }, () => ({
      active: false,
      binding: null,
      elapsed: 0,
      duration: ANIM_DURATION_SEC
    }));
    this._animActiveCount = 0;

    // 延迟刷新的合并标记（每帧至多一次场景应用）
    this._dirtyApply = false;
    this._lastApplyTimeMs = -Infinity;

    // 延迟挂载：若 park.outdoors 已就绪则挂载叶旗组
    if (park?.outdoors) {
      park.outdoors.add(this._flagsGroup);
    }
  }

  // -------------------------------------------------------------------------
  // 公共状态接口（供 walk.js / park.js / grovepanel.js / QA 调用）
  // -------------------------------------------------------------------------
  setFlags(flags = {}) {
    let changed = false;
    if (flags.enableGrowth !== undefined && !!flags.enableGrowth !== this.enableGrowth) {
      this.enableGrowth = !!flags.enableGrowth;
      changed = true;
    }
    if (flags.growthStages !== undefined && !!flags.growthStages !== this.enableGrowth) {
      this.enableGrowth = !!flags.growthStages;
      changed = true;
    }
    if (flags.enableGrowthAnim !== undefined && !!flags.enableGrowthAnim !== this.enableGrowthAnim) {
      this.enableGrowthAnim = !!flags.enableGrowthAnim;
      changed = true;
    }
    if (flags.growthAnim !== undefined && !!flags.growthAnim !== this.enableGrowthAnim) {
      this.enableGrowthAnim = !!flags.growthAnim;
      changed = true;
    }
    if (flags.enableProjectMarkers !== undefined && !!flags.enableProjectMarkers !== this.enableProjectMarkers) {
      this.enableProjectMarkers = !!flags.enableProjectMarkers;
      changed = true;
    }
    if (flags.projectMarkers !== undefined && !!flags.projectMarkers !== this.enableProjectMarkers) {
      this.enableProjectMarkers = !!flags.projectMarkers;
      changed = true;
    }
    if (flags.reducedLabels !== undefined && !!flags.reducedLabels !== this.reducedLabels) {
      this.reducedLabels = !!flags.reducedLabels;
      changed = true;
    }
    if (changed) this.applyAllChunks({ immediate: true });
    return changed;
  }

  setState(opts = {}) {
    if(opts.rangeStart!==undefined)this._rangeStart=opts.rangeStart;
    if (opts.groveIndex !== undefined) this._groveIndex = opts.groveIndex;
    if (opts.asOfDay !== undefined) this._asOfDay = opts.asOfDay;
    if (opts.filterToken !== undefined) this._filterToken = opts.filterToken;
    if (opts.carryMs !== undefined) this._carryMs = Math.max(0, Number(opts.carryMs) || 0);
    if (opts.pendingMidnight !== undefined) this._pendingMidnight = !!opts.pendingMidnight;
    if (opts.rapidScrub !== undefined) this._rapidScrub = !!opts.rapidScrub;

    if (opts.defer) {
      this._dirtyApply = true;
      return;
    }
    this._dirtyApply = false;
    this.applyAllChunks({ immediate: !!opts.immediate || this._rapidScrub });
  }

  setCarryProgress(carryMs, pendingMidnight = false) {
    this._carryMs = Math.max(0, Number(carryMs) || 0);
    this._pendingMidnight = !!pendingMidnight;
    this._syncCarryPot();
  }

  clearFilter() {
    if (this._filterToken === null) return;
    this._filterToken = null;
    this.applyAllChunks({ immediate: true });
  }

  getEffectiveAsOfDay() {
    if (isValidDay(this._asOfDay)) return this._asOfDay;
    if (isValidDay(this._groveIndex?.asOfDay)) return this._groveIndex.asOfDay;
    if (isValidDay(this.park?.atlas?.today)) return this.park.atlas.today;
    return null;
  }

  resolveInitialTree(tree) {
    const asOfDay = this.getEffectiveAsOfDay();
    if (!asOfDay) {
      return { stage: STAGE_ADULT, visible: true, unknownAge: false };
    }
    return resolveTreeGrowth(tree.day, asOfDay, { enableGrowth: this.enableGrowth });
  }

  // -------------------------------------------------------------------------
  // 区块构建注册钩子（由 biome.js populateTile 调用）
  // -------------------------------------------------------------------------
  beginChunk(parent, k, expectedTrees = 0) {
    this.disposeChunk(parent);
    const chunk = {
      parent,
      k,
      trees: [],
      daySigns: [],
      rareParticles: null,
      plaqueMesh: null,
      stakeMesh: null,
      ringMesh: null,
      ringCol1: null,
      ringCol2: null,
      ringMeta: null,
      pinMesh: null,
      expectedTrees
    };
    this._buildingChunk = chunk;
    return chunk;
  }

  registerTree(parent, rec) {
    const chunk = this._buildingChunk && this._buildingChunk.parent === parent
      ? this._buildingChunk
      : this.chunks.get(parent);
    if (!chunk) return null;
    const binding = {
      indexInChunk: chunk.trees.length,
      tree: rec.tree,
      id: rec.tree.id,
      day: rec.tree.day,
      species: rec.tree.species,
      scale: rec.tree.scale || 1,
      x: rec.x,
      y: rec.y,
      z: rec.z,
      yaw: rec.yaw,
      dx: rec.dx,
      dz: rec.dz,
      rare: rec.rare || 0,
      variant: rec.variant,
      variantPool: rec.variantPool,
      mesh: rec.mesh,
      signMesh: rec.signMesh,
      hitEntry: rec.hitEntry,
      solidEntry: rec.solidEntry,
      rareStart: rec.rareStart ?? -1,
      rareCount: rec.rareCount ?? 0,
      getGeometryFn: rec.getGeometryFn,
      currentStage: rec.initialStage ?? STAGE_ADULT,
      visible: rec.initialVisible !== false,
      dimmed: false
    };
    chunk.trees.push(binding);
    return binding;
  }

  registerRareParticles(parent, rareInfo) {
    const chunk = this._buildingChunk && this._buildingChunk.parent === parent
      ? this._buildingChunk
      : this.chunks.get(parent);
    if (!chunk) return;
    chunk.rareParticles = rareInfo;
  }

  registerDaySign(parent, day, waypostObj) {
    const chunk = this._buildingChunk && this._buildingChunk.parent === parent
      ? this._buildingChunk
      : this.chunks.get(parent);
    if (!chunk || !waypostObj) return;
    chunk.daySigns.push({
      day,
      plaqueMesh: waypostObj.plaqueMesh,
      signMesh: waypostObj.signMesh,
      hitEntry: waypostObj.hitEntry,
      solidEntry: waypostObj.solidEntry,
      baseHitY: waypostObj.hitEntry ? waypostObj.hitEntry.point.y : 0,
      baseHitR: waypostObj.hitEntry ? waypostObj.hitEntry.r : 0.969,
      baseSolidR: waypostObj.solidEntry ? waypostObj.solidEntry.r : 0.37,
      visible: true
    });
  }

  finalizeChunk(parent, k) {
    const chunk = this._buildingChunk && this._buildingChunk.parent === parent
      ? this._buildingChunk
      : null;
    this._buildingChunk = null;
    if (!chunk) return null;

    const count = chunk.trees.length;
    if (count > 0) {
      // 1) 成年/展冠树牌木底板（替代原不可单独隐藏的静态合批，零额外 Draw Call）
      const plaqueMesh = new T.InstancedMesh(this._plaqueGeo, this._instancedMat, count);
      plaqueMesh.name = 'GroveTreePlaques_' + k;
      plaqueMesh.userData.shared = true;
      plaqueMesh.userData.noOcclude = true;
      plaqueMesh.castShadow = false;
      plaqueMesh.receiveShadow = true;
      for (let i = 0; i < count; i++) {
        const b = chunk.trees[i];
        _col.set(b.rare ? '#8c6734' : '#563c29');
        plaqueMesh.setColorAt(i, _col);
        plaqueMesh.setMatrixAt(i, _zeroMat);
      }
      if (plaqueMesh.instanceColor) plaqueMesh.instanceColor.needsUpdate = true;
      parent.add(plaqueMesh);
      chunk.plaqueMesh = plaqueMesh;

      // 2) 初植/抽枝三角木签（仅区块内存在幼苗时显示，其余时段 visible=false 零 Draw Call）
      const stakeMesh = new T.InstancedMesh(this._stakeGeo, this._instancedMat, count);
      stakeMesh.name = 'GroveSaplingStakes_' + k;
      stakeMesh.userData.shared = true;
      stakeMesh.userData.noOcclude = true;
      stakeMesh.castShadow = false;
      stakeMesh.receiveShadow = true;
      stakeMesh.visible = false;
      for (let i = 0; i < count; i++) {
        const b = chunk.trees[i];
        _col.set(b.rare ? '#96703c' : '#6c4d35');
        stakeMesh.setColorAt(i, _col);
        stakeMesh.setMatrixAt(i, _zeroMat);
      }
      if (stakeMesh.instanceColor) stakeMesh.instanceColor.needsUpdate = true;
      parent.add(stakeMesh);
      chunk.stakeMesh = stakeMesh;

      // 3) 贴地项目圈 / 双圈（每区块独立低模几何，零共享属性别名，随区块彻底释放）
      const ringGeo = createGroundRingGeometry(28);
      const col1Arr = new Float32Array(count * 3);
      const col2Arr = new Float32Array(count * 3);
      const metaArr = new Float32Array(count * 4);
      const ringCol1 = new T.InstancedBufferAttribute(col1Arr, 3);
      const ringCol2 = new T.InstancedBufferAttribute(col2Arr, 3);
      const ringMeta = new T.InstancedBufferAttribute(metaArr, 4);
      ringGeo.setAttribute('aCol1', ringCol1);
      ringGeo.setAttribute('aCol2', ringCol2);
      ringGeo.setAttribute('aMeta', ringMeta);

      const ringMesh = new T.InstancedMesh(ringGeo, this._ringMat, count);
      ringMesh.name = 'GroveProjectRings_' + k;
      ringMesh.userData.shared = false;
      ringMesh.userData.noOcclude = true;
      ringMesh.castShadow = false;
      ringMesh.receiveShadow = false;
      ringMesh.frustumCulled = false;
      ringMesh.visible = false;
      for (let i = 0; i < count; i++) ringMesh.setMatrixAt(i, _zeroMat);
      parent.add(ringMesh);
      chunk.ringMesh = ringMesh;
      chunk.ringCol1 = ringCol1;
      chunk.ringCol2 = ringCol2;
      chunk.ringMeta = ringMeta;

      // 4) 近景项目小木签（仅筛选且开启项目标记时显示）
      const pinMesh = new T.InstancedMesh(this._pinGeo, this._instancedMat, count);
      pinMesh.name = 'GroveProjectPins_' + k;
      pinMesh.userData.shared = true;
      pinMesh.userData.noOcclude = true;
      pinMesh.castShadow = false;
      pinMesh.receiveShadow = false;
      pinMesh.visible = false;
      for (let i = 0; i < count; i++) {
        _col.set('#ffffff');
        pinMesh.setColorAt(i, _col);
        pinMesh.setMatrixAt(i, _zeroMat);
      }
      if (pinMesh.instanceColor) pinMesh.instanceColor.needsUpdate = true;
      parent.add(pinMesh);
      chunk.pinMesh = pinMesh;
    }

    this.chunks.set(parent, chunk);
    this._chunkList.push(chunk);
    this._applyChunk(chunk, { immediate: true });
    if (k === 0) this._syncCarryPot();
    if (this._filterToken !== null) this._syncDistantFlags();
    return chunk;
  }

  // -------------------------------------------------------------------------
  // 核心应用逻辑：同步已载区块的树阶段、可见性、牌/桩/根/粒子/射线/碰撞与项目圈
  // -------------------------------------------------------------------------
  applyAllChunks(opts = {}) {
    const list = this._chunkList;
    let anyVisualChanged = false;
    let anyShadowChanged = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const chunk = list[i];
      if (!chunk.parent || !chunk.parent.parent) {
        this.disposeChunk(chunk.parent);
        continue;
      }
      const res = this._applyChunk(chunk, opts);
      if (res & 1) anyVisualChanged = true;
      if (res & 2) anyShadowChanged = true;
    }
    this._syncCarryPot();
    this._syncDistantFlags();
    if (anyShadowChanged && this.park) {
      this.park.shadows?.(true);
    }
    if (anyVisualChanged && this.park) {
      if (this.park.reflection) this.park.reflection.previous = -100;
      this.park.markDirty?.();
    }
    this._lastApplyTimeMs = performance.now();
    return anyVisualChanged;
  }

  _ensureDimTreeMaterial() {
    if (!this._dimTreeMat && this.park) {
      this._dimTreeMat = makeDimTreeMaterial(this.park);
    }
    return this._dimTreeMat;
  }

  _clearAnimFor(binding) {
    if (this._animActiveCount <= 0) return;
    for (let i = 0; i < MAX_ANIM_SLOTS; i++) {
      const slot = this._animSlots[i];
      if (slot.active && slot.binding === binding) {
        slot.active = false;
        slot.binding = null;
        this._animActiveCount--;
        break;
      }
    }
  }

  _queueStageAnim(binding) {
    if (!this.enableGrowthAnim || this.park?.soft || this._rapidScrub) return;
    const cam = this.park?.camera?.position;
    if (cam) {
      const dx = binding.x - cam.x, dz = binding.z - cam.z;
      if (dx * dx + dz * dz > ANIM_MAX_DIST_SQ) return;
    }
    // 复用已有槽位或寻找空闲槽位
    let freeSlot = null;
    for (let i = 0; i < MAX_ANIM_SLOTS; i++) {
      const slot = this._animSlots[i];
      if (slot.active && slot.binding === binding) {
        slot.elapsed = 0;
        return;
      }
      if (!slot.active && !freeSlot) freeSlot = slot;
    }
    if (!freeSlot) return;
    freeSlot.active = true;
    freeSlot.binding = binding;
    freeSlot.elapsed = 0;
    freeSlot.duration = ANIM_DURATION_SEC;
    this._animActiveCount++;
    binding.mesh.scale.set(binding.scale * 0.94, binding.scale * 0.90, binding.scale * 0.94);
  }

  _applyChunk(chunk, opts = {}) {
    const park = this.park;
    if (!park) return false;
    const asOfDay = this.getEffectiveAsOfDay();
    const grove = this._groveIndex;
    const filterActive = this._filterToken !== null && this._filterToken !== undefined && !!grove?.canFilter;
    const markersOn = filterActive && this.enableProjectMarkers;
    const dimMat = markersOn ? this._ensureDimTreeMaterial() : null;
    const camX = park.camera?.position?.x ?? park.x ?? 0;
    const camZ = park.camera?.position?.z ?? park.z ?? 0;
    const profile = park.getQualityProfile?.();
    const nearRad = profile?.crownNearRadius ?? 28;
    const nearRadSq = nearRad * nearRad;

    let visualChanged = false;
    let shadowChanged = false;
    let activePlaques = 0;
    let activeStakes = 0;
    let activeRings = 0;
    let activePins = 0;
    let leafCount=0;
    let rareDirty = false;
    const rare = chunk.rareParticles;

    const trees = chunk.trees;
    for (let i = 0; i < trees.length; i++) {
      const b = trees[i];
      const growth = asOfDay
        ? resolveTreeGrowth(b.day, asOfDay, { enableGrowth: this.enableGrowth })
        : { stage: STAGE_ADULT, visible: true, unknownAge: false };

      const visible = growth.visible;
      const stage = visible ? growth.stage : STAGE_HIDDEN;
      const stageChanged = b.currentStage !== stage;
      const visChanged = b.visible !== visible;

      if (stageChanged || visChanged) {
        visualChanged = true;
        shadowChanged = true;
      }

      // 1) 主树网格可见性、层级（layer=2 彻底排除 Raycaster/阴影/水面反射）、几何与近远 LOD
      const mesh = b.mesh;
      if (visible) {
        if (!b.visible) {
          mesh.visible = true;
          mesh.layers.set(DEFAULT_LAYER);
          mesh.castShadow = true;
          mesh.scale.setScalar(b.scale);
        }
        if (stageChanged && typeof b.getGeometryFn === 'function') {
          const nearGeo = b.getGeometryFn(stage, false);
          const farGeo = b.getGeometryFn(stage, true);
          mesh.userData.near = nearGeo;
          mesh.userData.far = farGeo;
          const dxC = b.x - camX, dzC = b.z - camZ;
          mesh.geometry = (dxC * dxC + dzC * dzC < nearRadSq) ? nearGeo : farGeo;
          if (!opts.immediate && b.visible) this._queueStageAnim(b);
          else {
            this._clearAnimFor(b);
            mesh.scale.setScalar(b.scale);
          }
        } else if (opts.immediate) {
          this._clearAnimFor(b);
          mesh.scale.setScalar(b.scale);
        }
      } else {
        this._clearAnimFor(b);
        mesh.visible = false;
        mesh.layers.set(HIDDEN_LAYER);
        mesh.castShadow = false;
      }

      const metrics = visible ? getGrowthMetrics(b.species, stage) : null;

      // 2) 木牌 / 三角木签与编号文字面板
      if (visible) {
        const showSignText = !this.reducedLabels;
        if (metrics.useTriangularStake) {
          // 幼苗（0/1 阶段）：使用独立三角木签，隐藏成年树干木牌背板
          if (chunk.plaqueMesh) chunk.plaqueMesh.setMatrixAt(i, _zeroMat);
          const sx = b.x + b.dx * metrics.signOffsetScale;
          const sz = b.z + b.dz * metrics.signOffsetScale;
          const sy = terrain(sx, sz, park.total);
          const stakeScale = stage === STAGE_SPROUT ? 0.92 : 1.08;
          _pos.set(sx, sy, sz);
          _quat.setFromEuler(_euler.set(0, b.yaw, 0));
          _scl.set(stakeScale, stakeScale, stakeScale);
          _mat4.compose(_pos, _quat, _scl);
          if (chunk.stakeMesh) chunk.stakeMesh.setMatrixAt(i, _mat4);
          activeStakes++;

          if (b.signMesh) {
            b.signMesh.visible = showSignText;
            b.signMesh.layers.set(showSignText ? DEFAULT_LAYER : HIDDEN_LAYER);
            const faceY = sy + 0.625 * stakeScale;
            b.signMesh.position.set(sx + Math.sin(b.yaw) * 0.056 * stakeScale, faceY, sz + Math.cos(b.yaw) * 0.056 * stakeScale);
            b.signMesh.rotation.set(-0.14, b.yaw, 0, 'YXZ');
            b.signMesh.scale.setScalar(metrics.signScale);
          }
        } else {
          // 青年/成年（2/3 阶段）：恢复经典树干木牌
          if (chunk.stakeMesh) chunk.stakeMesh.setMatrixAt(i, _zeroMat);
          const py = b.y + metrics.signHeight;
          _pos.set(b.x + b.dx, py, b.z + b.dz);
          _quat.setFromEuler(_euler.set(0, b.yaw, 0));
          _scl.set(metrics.signScale, metrics.signScale, metrics.signScale);
          _mat4.compose(_pos, _quat, _scl);
          if (chunk.plaqueMesh) chunk.plaqueMesh.setMatrixAt(i, _mat4);
          activePlaques++;

          if (b.signMesh) {
            b.signMesh.visible = showSignText;
            b.signMesh.layers.set(showSignText ? DEFAULT_LAYER : HIDDEN_LAYER);
            b.signMesh.position.set(b.x + 1.34 * b.dx, py, b.z + 1.34 * b.dz);
            b.signMesh.rotation.set(0, b.yaw, 0, 'YXZ');
            b.signMesh.scale.setScalar(metrics.signScale);
          }
        }
      } else {
        if (chunk.plaqueMesh) chunk.plaqueMesh.setMatrixAt(i, _zeroMat);
        if (chunk.stakeMesh) chunk.stakeMesh.setMatrixAt(i, _zeroMat);
        if (b.signMesh) {
          b.signMesh.visible = false;
          b.signMesh.layers.set(HIDDEN_LAYER);
        }
      }

      // 3) 交互拾取球与碰撞圆柱（未来树完全不可点、不可撞，零数组重建）
      if (b.hitEntry) {
        if (visible) {
          b.hitEntry.point.set(b.x, b.y + metrics.hitYOffset, b.z);
          b.hitEntry.r = metrics.hitRadius;
        } else {
          b.hitEntry.point.set(b.x, -99999, b.z);
          b.hitEntry.r = -1;
        }
      }
      if (b.solidEntry) {
        b.solidEntry.r = visible ? metrics.solidRadius : 0;
      }

      // 4) 稀有粒子按树可见性与阶段控制（未来树与幼苗均隐藏）
      if (rare && b.rareStart >= 0 && b.rareCount > 0) {
        const showRare = visible && metrics.hasRareParticles;
        const visVal = showRare ? (stage === STAGE_ADULT ? 1.0 : 0.72) : 0.0;
        const yScale = showRare ? metrics.rareScale : 1.0;
        const visArr = rare.visAttr.array;
        const posArr = rare.posAttr.array;
        const baseY = rare.baseY;
        const end = b.rareStart + b.rareCount;
        for (let pi = b.rareStart; pi < end; pi++) {
          if (visArr[pi] !== visVal) {
            visArr[pi] = visVal;
            rareDirty = true;
          }
          const nextY = b.y + (baseY[pi] - b.y) * yScale;
          const idxY = pi * 3 + 1;
          if (Math.abs(posArr[idxY] - nextY) > 1e-4) {
            posArr[idxY] = nextY;
            rareDirty = true;
          }
        }
      }

      // 5) 植被根部装饰同步（未来树与幼苗隐藏粗壮成年裸露树根）
      if (park.vegetation?.setTreeRootState) {
        const showRoot = visible && metrics.hasAdultRoots;
        park.vegetation.setTreeRootState(chunk.parent, b.id, showRoot, showRoot ? (metrics.rootScale || 1) : 1);
      }

      // 6) 项目筛选视觉反馈（贴地单/双圈、近景小木签、非参与树轻微降饱和且绝不改 park.mat！）
      if (visible && markersOn && grove) {
        const info = grove.getTreeInfo(b.id, asOfDay, this._filterToken, { enableGrowth: this.enableGrowth });
        if (info.matchesFilter&&(!this._rangeStart||b.day>=this._rangeStart)) {
          if (b.dimmed) {
            mesh.material = park.mat;
            b.dimmed = false;
            visualChanged = true;
          }
          leafCount=markTrail(chunk,b,info,park.total,leafCount);
          const primaryHex = info.primaryMeta?.color || '#3f8f72';
          const secondaryHex = info.secondaryMeta?.color || primaryHex;
          _col.set(primaryHex);
          _col2.set(secondaryHex);
          const ringR = metrics.ringRadius * b.scale;
          computeTerrainRingMatrix(b.x, b.z, ringR, park.total, _mat4);
          if (chunk.ringMesh) {
            chunk.ringMesh.setMatrixAt(i, _mat4);
            chunk.ringCol1.setXYZ(i, _col.r, _col.g, _col.b);
            chunk.ringCol2.setXYZ(i, _col2.r, _col2.g, _col2.b);
            chunk.ringMeta.setXYZW(
              i,
              info.filterShareRatio || 1.0,
              info.coCultivated && info.secondaryMeta ? 1.0 : 0.0,
              (info.incomplete || info.hasUnknown) ? 1.0 : 0.0,
              0.92
            );
            activeRings++;
          }
          if (chunk.pinMesh) {
            const px = b.x - b.dx * 1.65;
            const pz = b.z - b.dz * 1.65;
            const py = macroTerrainY(px, pz, park.total);
            _pos.set(px, py - 0.04, pz);
            _quat.setFromEuler(_euler.set(0, b.yaw, 0));
            _scl.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scl);
            chunk.pinMesh.setMatrixAt(i, _mat4);
            chunk.pinMesh.setColorAt(i, _col);
            activePins++;
          }
        } else {
          // 非参与树：切换至独立共享淡饱和材质（绝不污染 park.mat！）
          if (!b.dimmed && dimMat) {
            mesh.material = dimMat;
            b.dimmed = true;
            visualChanged = true;
          }
          if (chunk.ringMesh) {
            chunk.ringMesh.setMatrixAt(i, _zeroMat);
            chunk.ringMeta.setW(i, 0);
          }
          if (chunk.pinMesh) chunk.pinMesh.setMatrixAt(i, _zeroMat);
        }
      } else {
        if (b.dimmed) {
          mesh.material = park.mat;
          b.dimmed = false;
          visualChanged = true;
        }
        if (chunk.ringMesh) {
          chunk.ringMesh.setMatrixAt(i, _zeroMat);
          chunk.ringMeta.setW(i, 0);
        }
        if (chunk.pinMesh) chunk.pinMesh.setMatrixAt(i, _zeroMat);
      }

      b.currentStage = stage;
      b.visible = visible;
    }

    if (chunk.plaqueMesh) {
      chunk.plaqueMesh.visible = activePlaques > 0;
      chunk.plaqueMesh.instanceMatrix.needsUpdate = true;
    }
    if (chunk.stakeMesh) {
      chunk.stakeMesh.visible = activeStakes > 0;
      chunk.stakeMesh.instanceMatrix.needsUpdate = true;
    }
    if (chunk.ringMesh) {
      chunk.ringMesh.visible = activeRings > 0;
      chunk.ringMesh.instanceMatrix.needsUpdate = true;
      chunk.ringCol1.needsUpdate = true;
      chunk.ringCol2.needsUpdate = true;
      chunk.ringMeta.needsUpdate = true;
    }
    if (chunk.pinMesh) {
      chunk.pinMesh.visible = activePins > 0;
      chunk.pinMesh.instanceMatrix.needsUpdate = true;
      if (chunk.pinMesh.instanceColor) chunk.pinMesh.instanceColor.needsUpdate = true;
    }
    if(chunk.leaves){
      const m=chunk.leaves;
      m.count=leafCount;m.visible=leafCount>0;
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    if (rare && rareDirty) {
      rare.visAttr.needsUpdate = true;
      rare.posAttr.needsUpdate = true;
    }

    // 7) 同步未来日期路牌（marker.day > asOfDay 全部隐藏且禁用拾取与碰撞，V22）
    const signs = chunk.daySigns;
    for (let i = 0; i < signs.length; i++) {
      const ds = signs[i];
      const show = !asOfDay || !isValidDay(ds.day) || ds.day <= asOfDay;
      if (ds.visible !== show) {
        ds.visible = show;
        visualChanged = true;
        shadowChanged = true;
      }
      if (ds.plaqueMesh) {
        ds.plaqueMesh.visible = show;
        ds.plaqueMesh.layers.set(show ? DEFAULT_LAYER : HIDDEN_LAYER);
        ds.plaqueMesh.castShadow = show;
      }
      if (ds.signMesh) {
        ds.signMesh.visible = show;
        ds.signMesh.layers.set(show ? DEFAULT_LAYER : HIDDEN_LAYER);
      }
      if (ds.hitEntry) {
        ds.hitEntry.point.y = show ? ds.baseHitY : -99999;
        ds.hitEntry.r = show ? ds.baseHitR : -1;
      }
      if (ds.solidEntry) {
        ds.solidEntry.r = show ? ds.baseSolidR : 0;
      }
    }

    // 成长和时光回溯的变更已集中到这里，无须每次渲染再遍历铭牌。
    chunk.refreshPlates?.();
    return (visualChanged ? 1 : 0) | (shadowChanged ? 2 : 0);
  }

  // -------------------------------------------------------------------------
  // 入口满额前陶盆（全林下一棵 X / 25 分钟，静态环兼容减少动态，绝不增加树数）
  // -------------------------------------------------------------------------
  _ensureCarryPot() {
    if (this._potGroup || !this.park?.outdoors) return;
    const g = new T.Group();
    g.name = 'GroveCarryPot';
    g.userData.noOcclude = true;

    const potMesh = new T.Mesh(this._potGeo, this.park.mat);
    potMesh.userData.shared = true;
    potMesh.userData.noOcclude = true;
    potMesh.castShadow = false;
    potMesh.receiveShadow = true;
    g.add(potMesh);

    const sprout = new T.Mesh(this._sproutGeo, this.park.mat);
    sprout.position.set(0, 0.378, 0);
    sprout.userData.shared = true;
    sprout.userData.noOcclude = true;
    sprout.castShadow = false;
    sprout.receiveShadow = false;
    g.add(sprout);

    const ring = new T.Mesh(this._ringBaseGeo, this._carryRingMat);
    ring.userData.shared = true;
    ring.userData.noOcclude = true;
    this.park.outdoors.add(ring);

    this.park.outdoors.add(g);
    this._potGroup = g;
    this._potSprout = sprout;
    this._potRing = ring;
    this._potHit = {
      action: { type: 'carry-pot', title: '全林下一棵 0 / 25 分钟', carryMs: 0 },
      point: new T.Vector3(0, -99999, 0),
      r: -1
    };
  }

  _syncCarryPot() {
    const park = this.park;
    if (!park?.outdoors) return;
    const desc = describeCarryProgress(this._carryMs, { pendingMidnight: this._pendingMidnight });
    const show = desc.visible && this.enableGrowth && !park.indoor;
    if (!show) {
      if (this._potGroup) this._potGroup.visible = false;
      if (this._potRing) this._potRing.visible = false;
      if (this._potHit) {
        this._potHit.point.y = -99999;
        this._potHit.r = -1;
      }
      this._extraHits.length = 0;
      return;
    }
    this._ensureCarryPot();
    if (!this._potGroup) return;

    const s = 3.6;
    const px = track(s) + 2.25;
    const pz = -s;
    const py = terrain(px, pz, park.total || 0);
    this._potGroup.position.set(px, py - 0.02, pz);
    this._potGroup.visible = true;

    if (this._potRing) {
      computeTerrainRingMatrix(px, pz, 0.46, park.total || 0, _mat4);
      _mat4.decompose(this._potRing.position, this._potRing.quaternion, this._potRing.scale);
      this._potRing.visible = true;
    }

    const spScale = 0.48 + 0.54 * desc.ratio;
    this._potSprout.scale.set(spScale, spScale, spScale);
    this._carryRingMat.uniforms.uProgress.value = desc.ratio;

    this._potHit.action.title = desc.text;
    this._potHit.action.carryMs = desc.carryMs;
    this._potHit.action.pendingMidnight = desc.pendingMidnight;
    this._potHit.point.set(px, py + 0.42, pz);
    this._potHit.r = 0.56;
    if (this._extraHits.length !== 1) {
      this._extraHits.length = 0;
      this._extraHits.push(this._potHit);
    }
  }

  extraHits() {
    return this._extraHits;
  }

  // -------------------------------------------------------------------------
  // 远景项目叶旗（仅在开启项目筛选与项目标记时于有树日期段上方绘制小叶旗及计数，绝不拉穿山强光）
  // -------------------------------------------------------------------------
  _clearDistantFlags() {
    while (this._flagsGroup.children.length > 0) {
      disposeGroup(this._flagsGroup.children[0]);
    }
    this._lastFlagKey = '';
  }

  _syncDistantFlags() {
    const park = this.park;
    const grove = this._groveIndex;
    const filterActive = this._filterToken !== null && this._filterToken !== undefined && !!grove?.canFilter;
    if (!park?.outdoors || !park.map || !filterActive || !this.enableProjectMarkers) {
      if (this._flagsGroup.children.length > 0) this._clearDistantFlags();
      return;
    }
    if (!this._flagsGroup.parent) park.outdoors.add(this._flagsGroup);

    const asOfDay = this.getEffectiveAsOfDay();
    const flagKey = `${grove.revision}:${grove.projectRev}:${this._filterToken}:${asOfDay || ''}:${this._rangeStart || ''}`;
    if (flagKey === this._lastFlagKey) return;

    this._clearDistantFlags();
    this._lastFlagKey = flagKey;

    let clusters = grove.getProjectDayClusters(this._filterToken, asOfDay);
    if(this._rangeStart)clusters=clusters.filter(c=>c.day>=this._rangeStart);
    if (!clusters.length) return;
    const meta = grove.getProjectMeta(this._filterToken);

    // 若簇超过上限，按均匀抽样保留首尾与代表日期段，确保万树下纹理数严格有界（<= 10）
    const picked = [];
    if (clusters.length <= MAX_DISTANT_FLAGS) {
      for (let i = 0; i < clusters.length; i++) picked.push(clusters[i]);
    } else {
      const step = (clusters.length - 1) / (MAX_DISTANT_FLAGS - 1);
      for (let i = 0; i < MAX_DISTANT_FLAGS; i++) {
        picked.push(clusters[Math.round(i * step)]);
      }
    }

    // 色标和日期使用短旗，摄像机靠近时退场，给树冠留白。
    for (let i = 0; i < picked.length; i++) {
      const cl = picked[i];
      const leadTree = park.map.trees.get(cl.firstTreeId);
      if (!leadTree) continue;
      const gy = terrain(leadTree.x, leadTree.z, park.total || 0);
      const label = dateText(cl.day).replace(/\s+/g, '') + ' · ' + cl.count + '棵';
      const holder = new T.Group();
      holder.position.set(leadTree.x, gy + 6.45, leadTree.z);
      holder.userData.day = cl.day;
      holder.userData.noOcclude = true;
      const sprite = makeLeafFlagSprite(label, meta.color, meta.symbol);
      if (sprite) {
        holder.add(sprite);
        this._flagsGroup.add(holder);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 主循环轻量更新（零堆分配）
  // -------------------------------------------------------------------------
  update(t = 0, dt = 0.016) {
    if (this._dirtyApply) {
      this._dirtyApply = false;
      this.applyAllChunks({ immediate: this._rapidScrub });
    }

    // 当前这处已经有树牌和日期，不再将远景叶旗叠在近处的树冠上。
    if (this._flagsGroup.children.length) {
      const target = this.park.replayInspect && this.park.map?.trees.get(this.park.replayTreeId);
      for(const flag of this._flagsGroup.children){
        const p=flag.position,c=this.park.camera.position;
        const d=Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z);
        flag.visible=(!target||flag.userData.day!==target.day)&&d>9&&d<110;
      }
    }
    // 入口陶盆微风摇曳（减少动态模式下完全静止）
    if (this._potGroup && this._potGroup.visible && this._potSprout) {
      if (this.park?.soft) {
        this._potSprout.rotation.z = 0;
      } else {
        this._potSprout.rotation.z = Math.sin(t * 1.9) * 0.055;
      }
    }

    if (this._animActiveCount <= 0) return;
    const step = clamp(dt, 0, 0.08);
    for (let i = 0; i < MAX_ANIM_SLOTS; i++) {
      const slot = this._animSlots[i];
      if (!slot.active) continue;
      const b = slot.binding;
      if (!b || !b.mesh || !b.visible) {
        slot.active = false;
        slot.binding = null;
        this._animActiveCount--;
        continue;
      }
      slot.elapsed += step;
      const p = clamp(slot.elapsed / slot.duration, 0, 1);
      // 柔和三次缓出，根基贴地零漂移
      const ease = 1 - Math.pow(1 - p, 3);
      const sxz = b.scale * (0.94 + 0.06 * ease);
      const sy = b.scale * (0.90 + 0.10 * ease);
      b.mesh.scale.set(sxz, sy, sxz);
      if (p >= 1) {
        b.mesh.scale.setScalar(b.scale);
        slot.active = false;
        slot.binding = null;
        this._animActiveCount--;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 区块释放与全量重置/销毁（严格零泄漏，V23 / V39）
  // -------------------------------------------------------------------------
  disposeChunk(parent) {
    const chunk = this.chunks.get(parent);
    if (!chunk) return;
    // 解除动画槽引用并恢复所有树材质到 park.mat
    for (let i = 0; i < MAX_ANIM_SLOTS; i++) {
      const slot = this._animSlots[i];
      if (slot.active && slot.binding && chunk.trees.includes(slot.binding)) {
        slot.active = false;
        slot.binding = null;
        this._animActiveCount--;
      }
    }
    for (let i = 0; i < chunk.trees.length; i++) {
      const b = chunk.trees[i];
      if (b.dimmed && b.mesh && this.park?.mat) {
        b.mesh.material = this.park.mat;
        b.dimmed = false;
      }
    }
    if (chunk.plaqueMesh && chunk.plaqueMesh.parent === parent) {
      chunk.plaqueMesh.removeFromParent();
      chunk.plaqueMesh.dispose();
    }
    if (chunk.stakeMesh && chunk.stakeMesh.parent === parent) {
      chunk.stakeMesh.removeFromParent();
      chunk.stakeMesh.dispose();
    }
    if (chunk.ringMesh && chunk.ringMesh.parent === parent) {
      chunk.ringMesh.removeFromParent();
      chunk.ringMesh.geometry.dispose();
      chunk.ringMesh.dispose();
    }
    if (chunk.pinMesh && chunk.pinMesh.parent === parent) {
      chunk.pinMesh.removeFromParent();
      chunk.pinMesh.dispose();
    }
    if(chunk.leaves){
      const mesh=chunk.leaves;mesh.removeFromParent();mesh.dispose();
      mesh.geometry.dispose();disposeMaterial(mesh.material);chunk.leaves=null;
    }
    this.chunks.delete(parent);
    const idx = this._chunkList.indexOf(chunk);
    if (idx >= 0) this._chunkList.splice(idx, 1);
  }

  resetWorld() {
    for (const parent of [...this.chunks.keys()]) this.disposeChunk(parent);
    this._clearDistantFlags();
    if (this._potRing) {
      this._potRing.removeFromParent();
      this._potRing = null;
    }
    if (this._potGroup) {
      this._potGroup.removeFromParent();
      this._potGroup = null;
      this._potSprout = null;
    }
    this._extraHits.length = 0;
    for (let i = 0; i < MAX_ANIM_SLOTS; i++) {
      this._animSlots[i].active = false;
      this._animSlots[i].binding = null;
    }
    this._animActiveCount = 0;
    if (this.park?.outdoors && !this._flagsGroup.parent) {
      this.park.outdoors.add(this._flagsGroup);
    }
  }

  getTreeBinding(treeId) {
    for (let i = 0; i < this._chunkList.length; i++) {
      const trees = this._chunkList[i].trees;
      for (let j = 0; j < trees.length; j++) {
        if (trees[j].id === treeId) return trees[j];
      }
    }
    return null;
  }

  getCarryState() {
    return describeCarryProgress(this._carryMs, { pendingMidnight: this._pendingMidnight });
  }

  getStats() {
    let boundTrees = 0, visibleTrees = 0, dimmedTrees = 0, daySigns = 0;
    const stageCounts = [0, 0, 0, 0];
    for (let i = 0; i < this._chunkList.length; i++) {
      const c = this._chunkList[i];
      daySigns += c.daySigns.length;
      for (let j = 0; j < c.trees.length; j++) {
        const b = c.trees[j];
        boundTrees++;
        if (b.visible) {
          visibleTrees++;
          if (b.currentStage >= 0 && b.currentStage <= 3) stageCounts[b.currentStage]++;
        }
        if (b.dimmed) dimmedTrees++;
      }
    }
    return {
      chunks: this.chunks.size,
      boundTrees,
      visibleTrees,
      dimmedTrees,
      daySigns,
      stageCounts,
      flagsCount: this._flagsGroup.children.length,
      potVisible: !!this._potGroup?.visible,
      enableGrowth: this.enableGrowth,
      enableGrowthAnim: this.enableGrowthAnim,
      enableProjectMarkers: this.enableProjectMarkers,
      filterToken: this._filterToken,
      asOfDay: this.getEffectiveAsOfDay()
    };
  }

  dispose() {
    this.resetWorld();
    this._flagsGroup.removeFromParent();
    this._plaqueGeo?.dispose(); this._plaqueGeo = null;
    this._stakeGeo?.dispose(); this._stakeGeo = null;
    this._ringBaseGeo?.dispose(); this._ringBaseGeo = null;
    this._pinGeo?.dispose(); this._pinGeo = null;
    this._potGeo?.dispose(); this._potGeo = null;
    this._sproutGeo?.dispose(); this._sproutGeo = null;
    this._ringMat?.dispose(); this._ringMat = null;
    this._carryRingMat?.dispose(); this._carryRingMat = null;
    this._instancedMat?.dispose(); this._instancedMat = null;
    this._dimTreeMat?.dispose(); this._dimTreeMat = null;
  }
}
