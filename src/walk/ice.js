// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {rgb} from './geometry.js';

// 沿海与溪流共用同一套冬季冰缘。此模块只负责几何和材质，避免地形反向依赖活水系统。
export function makeIceShelfMaterial(park) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    customProgramCacheKey: () => 'water-ice-shelf-v1',
    uniforms: {
      sunDir: park.atmo ? park.atmo.sunDir : { value: new T.Vector3(0.4, 0.5, -0.7).normalize() },
      night: park.atmo ? park.atmo.night : { value: 0 },
      baseCol: { value: rgb('#d8eef8') },
      crackCol: { value: rgb('#8db5ca') }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 sunDir, baseCol, crackCol;
      uniform float night;
      varying vec2 vUv;
      varying vec3 vWorld;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3. - 2. * u);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
      }
      void main(){
        // vUv.y = 0 靠岸（较厚磨砂白雪霜），vUv.y = 1 靠水心（半透明锯齿冰舌）
        float jagged = noise(vec2(vUv.x * 18., vWorld.x * 0.6)) * 0.24;
        float shelfMask = 1. - smoothstep(0.68, 0.94, vUv.y + jagged);
        if (shelfMask < 0.04) discard;
        // 细腻冰裂纹网络
        float c1 = abs(noise(vWorld.xz * 2.8) - 0.5);
        float c2 = abs(noise(vWorld.xz * 6.2 + 4.3) - 0.5);
        float cracks = (1. - smoothstep(0.012, 0.042, c1)) * 0.6 + (1. - smoothstep(0.008, 0.032, c2)) * 0.4;
        vec3 V = normalize(cameraPosition - vWorld);
        float sheen = pow(max(0., dot(reflect(-V, vec3(0., 1., 0.)), normalize(sunDir))), 24.) * (1. - night * 0.6);
        vec3 col = mix(baseCol, crackCol, clamp(cracks * 0.55 + vUv.y * 0.28, 0., 1.));
        col = mix(col, vec3(0.95, 0.98, 1.0), smoothstep(0.28, 0.0, vUv.y) * 0.55) + vec3(0.9, 0.96, 1.0) * sheen * 0.45;
        col *= mix(1.0, 0.54, night);
        float alpha = shelfMask * mix(0.84, 0.42, vUv.y);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function buildIceRibbonGeo(samples) {
  // samples: array of { outer:[x,y,z], inner:[x,y,z], u }
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    verts.push(...s.outer, ...s.inner);
    uvs.push(s.u, 0, s.u, 1);
    if (i < samples.length - 1) {
      idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
