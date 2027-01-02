// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import { Batch, TAU, rgb, tint, tone, clearGroup, disposeMaterial } from './geometry.js';
import {sanctuaryZ, tileLength, terrain, track, random, clamp, smooth, lakeY, streamY, deckY, dwellings, clearOfWalls } from './atlas.js';
import { sanctuaryGroundY } from './sanctuaries.js';
import {
  DEFAULT_ECOLOGY_SEED,
  normalizeSeed,
  normalizeWildlifeMode,
  resolveWeatherKey,
  resolveTimeOfDayKey,
  hashSeed,
  createSeededRng,
  evaluateSpeciesEcology,
  createDeerBehaviorState,
  resetDeerBehaviorState,
  stepDeerBehavior,
  createChickadeeState,
  resetChickadeeState,
  stepChickadeeBehavior,
  createSquirrelState,
  resetSquirrelState,
  stepSquirrelBehavior,
  createFoxState,
  resetFoxState,
  stepFoxBehavior
} from './ecology.js';

function node(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.userData.noOcclude = true;
  parent.add(g);
  return g;
}

function noOccMesh(batch, parent, mat, cast = false) {
  const m = batch.mesh(parent, mat, cast);
  if (m) m.userData.noOcclude = true;
  return m;
}

const black = '#37261e';
const cream = '#fff5d7';
const _projVec = new T.Vector3();
const _viewVec = new T.Vector3();
const _shadeNormal = new T.Vector3();
const _shadeUp = new T.Vector3(0, 0, 1);

const _behaviorInput = {
  total: 0,
  elapsed: 0,
  soft: false,
  activityBias: 'graze',
  travelerX: 0,
  travelerY: 0,
  travelerZ: 0,
  travelerIndoor: false,
  travelerFlying: false,
  companionActive: false,
  companionX: 0,
  companionY: 0,
  companionZ: 0,
  companionIndoor: false,
  greetUntil: -1,
  drinkStart: -99,
  drinkUntil: -99,
  canStandFn: null,
  onRipple: null
};

const REGISTRY_ARRAYS = Object.freeze([
  'deer', 'birds', 'cranes', 'chickadees', 'squirrels',
  'foxes', 'rabbits', 'butterflies', 'swans', 'koi', 'fireflies'
]);

// =========================================================================
// Camera Visibility & Scene Attachment Helpers (Preserved Public API)
// =========================================================================

export function isPointVisibleInCamera(camera, wx, wy, wz, { maxDist = 42, minDist = 0.35, marginX = 0.90, marginY = 0.88 } = {}) {
  if (!camera || !Number.isFinite(wx) || !Number.isFinite(wy) || !Number.isFinite(wz)) return false;
  camera.updateMatrixWorld?.(true);
  if (camera.matrixWorldInverse && camera.matrixWorld) camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  _viewVec.set(wx, wy, wz).applyMatrix4(camera.matrixWorldInverse);
  const forwardDist = -_viewVec.z;
  if (forwardDist < minDist || forwardDist > maxDist) return false;
  _projVec.set(wx, wy, wz).project(camera);
  if (!Number.isFinite(_projVec.x) || !Number.isFinite(_projVec.y) || !Number.isFinite(_projVec.z)) return false;
  return _projVec.z >= -1 && _projVec.z <= 1 && Math.abs(_projVec.x) <= marginX && Math.abs(_projVec.y) <= marginY;
}

export function isAttachedToScene(obj, scene) {
  if (!obj || !scene) return false;
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    if (cur === scene) return true;
    cur = cur.parent;
  }
  return false;
}

function isParentedToScene(obj, scene) {
  if (!obj || !scene) return false;
  let cur = obj;
  while (cur) {
    if (cur === scene) return true;
    cur = cur.parent;
  }
  return false;
}

function actorDistSq(park, x, z) {
  const px = park.x || 0;
  const pz = park.z || 0;
  const dx = px - x;
  const dz = pz - z;
  let d2 = dx * dx + dz * dz;
  const cam = park.camera;
  if (cam && cam.position) {
    const cx = cam.position.x - x;
    const cz = cam.position.z - z;
    const cd2 = cx * cx + cz * cz;
    if (cd2 < d2) d2 = cd2;
  }
  return d2;
}

function shouldShowActor(park, x, z, maxDistSq, allowIndoor = false) {
  if (park.indoor) {
    if (!allowIndoor || park.room !== 'hut') return false;
    const dx = (park.x || 0) - x;
    const dz = (park.z || 0) - z;
    return (dx * dx + dz * dz) <= 225;
  }
  return actorDistSq(park, x, z) <= maxDistSq;
}

// =========================================================================
// Internal Lifecycle State, Reference-Counted Resource Pool & Registry
// =========================================================================

function ensureState(park) {
  let state = park._wildlifeState;
  if (!state) {
    state = {
      seed: normalizeSeed(park._ecologySeed ?? DEFAULT_ECOLOGY_SEED),
      wildlifeMode: normalizeWildlifeMode(park._wildlifeMode ?? 'full'),
      chunks: new Map(),
      geoPool: new Map(), // key -> { geo, refCount }
      matPool: new Map(), // key -> { mat, refCount }
      active: new Set(),
      hitboxes: new Set(),
      shadows: new Set(),
      audioHandles: new Set(),
      listeners: new Set(),
      nextActorId: 1,
      canStandBound: (x, z) => (typeof park.canStand === 'function' ? park.canStand(x, z) : true),
      onRippleBound: (wx, wz) => { if (!park.soft) park.pushRipple?.(wx, wz, 0.46); }
    };
    park._wildlifeState = state;
  }
  if (!park._wildlifeHooks) {
    park._wildlifeHooks = {
      setSeed: s => setSeed(park, s),
      resetSeed: s => resetSeed(park, s),
      setWildlifeMode: m => setWildlifeMode(park, m),
      setSeason: s => setSeason(park, s),
      unloadChunk: k => unloadChunk(park, k),
      pruneDetached: () => pruneWildlifeRegistry(park),
      syncIndoorVisibility: () => syncIndoorVisibility(park),
      disposeAll: () => disposeWildlife(park),
      getMetrics: () => getEcologyMetrics(park)
    };
  }
  return state;
}

export function ensureWildlifeRegistry(park) {
  const state = ensureState(park);
  let reg = park._wildlifeActors;
  if (!reg) {
    reg = {};
    park._wildlifeActors = reg;
  }
  for (let i = 0; i < REGISTRY_ARRAYS.length; i++) {
    const key = REGISTRY_ARRAYS[i];
    if (!Array.isArray(reg[key])) reg[key] = [];
  }
  reg.active = state.active;
  reg.chunks = state.chunks;
  reg.hitboxes = state.hitboxes;
  reg.shadows = state.shadows;
  reg.audioHandles = state.audioHandles;
  reg.listeners = state.listeners;
  return reg;
}

function acquireGeo(state, chunk, key, factory) {
  let entry = state.geoPool.get(key);
  if (!entry) {
    entry = { geo: factory(), refCount: 0 };
    state.geoPool.set(key, entry);
  }
  entry.refCount += 1;
  chunk.geoKeys.push(key);
  return entry.geo;
}

function acquireMat(state, chunk, key, factory) {
  let entry = state.matPool.get(key);
  if (!entry) {
    entry = { mat: factory(), refCount: 0 };
    state.matPool.set(key, entry);
  }
  entry.refCount += 1;
  chunk.matKeys.push(key);
  return entry.mat;
}

function releaseChunkPools(state, chunk) {
  for (let i = 0; i < chunk.geoKeys.length; i++) {
    const key = chunk.geoKeys[i];
    const entry = state.geoPool.get(key);
    if (!entry) continue;
    entry.refCount -= 1;
    if (entry.refCount <= 0) {
      entry.geo?.dispose?.();
      state.geoPool.delete(key);
    }
  }
  chunk.geoKeys.length = 0;

  for (let i = 0; i < chunk.matKeys.length; i++) {
    const key = chunk.matKeys[i];
    const entry = state.matPool.get(key);
    if (!entry) continue;
    entry.refCount -= 1;
    if (entry.refCount <= 0) {
      if(entry.mat?.dispose)disposeMaterial(entry.mat);
      state.matPool.delete(key);
    }
  }
  chunk.matKeys.length = 0;
}

function sharedMesh(state, chunk, geoKey, geoFactory, parent, mat, { cast = false, receive = false, warmOnce = false } = {}) {
  const geo = acquireGeo(state, chunk, geoKey, geoFactory);
  const mesh = new T.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.userData.shared = true;
  mesh.userData.noOcclude = true;
  if (warmOnce && chunk.warmKeys && !chunk.warmKeys.has(geoKey)) {
    chunk.warmKeys.add(geoKey);
    mesh.frustumCulled = false;
    chunk.warmMeshes.push(mesh);
  }
  parent.add(mesh);
  return mesh;
}

function removeFromArrayInPlace(arr, item) {
  if (!Array.isArray(arr)) return;
  const idx = arr.indexOf(item);
  if (idx >= 0) arr.splice(idx, 1);
}

function registerActor(park, state, chunk, bucketKey, record) {
  const reg = ensureWildlifeRegistry(park);
  record.chunkKey = chunk.key;
  record.bucketKey = bucketKey;
  if (!record.id) record.id = bucketKey + '_' + (state.nextActorId++);
  reg[bucketKey].push(record);
  state.active.add(record);
  chunk.actors.push(record);
  return record;
}

function registerHitbox(park, state, chunk, hitObj, ownerList, speciesKey, actorId) {
  if (!hitObj) return null;
  if (Array.isArray(ownerList)) {
    if (ownerList.indexOf(hitObj) < 0) ownerList.push(hitObj);
  } else if (typeof chunk.addHitFallback === 'function') {
    chunk.addHitFallback(hitObj.action, hitObj.point, hitObj.r);
  }
  const rec = { hitObj, ownerList: ownerList || null, chunkKey: chunk.key, speciesKey, actorId };
  state.hitboxes.add(rec);
  chunk.hitboxes.push(rec);
  return rec;
}

function registerShadow(state, chunk, shadow, actorId) {
  const rec = { shadow, chunkKey: chunk.key, actorId };
  state.shadows.add(rec);
  chunk.shadows.push(rec);
  return rec;
}

function clearChunkContent(park, state, chunk) {
  const reg = park._wildlifeActors || null;
  const removedIds = [];

  // 1. Remove every wildlife hitbox from its owner list AND park.interactive
  for (let i = 0; i < chunk.hitboxes.length; i++) {
    const hb = chunk.hitboxes[i];
    state.hitboxes.delete(hb);
    removeFromArrayInPlace(hb.ownerList, hb.hitObj);
    removeFromArrayInPlace(park.interactive, hb.hitObj);
  }
  chunk.hitboxes.length = 0;

  // 2. Remove every shadow tracking entry
  for (let i = 0; i < chunk.shadows.length; i++) {
    state.shadows.delete(chunk.shadows[i]);
  }
  chunk.shadows.length = 0;

  // 3. Remove every actor from active set AND species arrays
  for (let i = 0; i < chunk.actors.length; i++) {
    const act = chunk.actors[i];
    state.active.delete(act);
    if (act.id) removedIds.push(act.id);
    if (reg && act.bucketKey && Array.isArray(reg[act.bucketKey])) {
      removeFromArrayInPlace(reg[act.bucketKey], act);
    }
  }
  chunk.actors.length = 0;

  // 4. Stop audio handles & unsubscribe listeners scoped to chunk
  for (let i = 0; i < chunk.audioHandles.length; i++) {
    const h = chunk.audioHandles[i];
    state.audioHandles.delete(h);
    try { h.stop?.(); } catch {}
    try { h.disconnect?.(); } catch {}
  }
  chunk.audioHandles.length = 0;

  for (let i = 0; i < chunk.listeners.length; i++) {
    const unsub = chunk.listeners[i];
    state.listeners.delete(unsub);
    try { unsub(); } catch {}
  }
  chunk.listeners.length = 0;

  // 5. Clear updaters, reset handlers & warmup refs
  chunk.updaters.length = 0;
  chunk.resetters.length = 0;
  if (chunk.warmMeshes) chunk.warmMeshes.length = 0;
  if (chunk.warmKeys) chunk.warmKeys.clear();
  chunk.warmFrames = 0;

  // 6. Dispose non-shared geometries & owned materials in chunk.group
  clearGroup(chunk.group);

  // 7. Release ref-counted pooled geometries & materials (disposing at refCount === 0)
  releaseChunkPools(state, chunk);

  return removedIds;
}

export function unloadChunk(park, chunkKey) {
  if (!park || !park._wildlifeState) return [];
  const state = park._wildlifeState;
  const key = typeof chunkKey === 'number' ? ('tile:' + chunkKey) : String(chunkKey);
  const chunk = state.chunks.get(key);
  if (!chunk) return [];
  const removed = clearChunkContent(park, state, chunk);
  chunk.group.removeFromParent();
  state.chunks.delete(key);
  return removed;
}

export const unloadWildlifeChunk = unloadChunk;

function syncIndoorVisibility(park) {
  const state = park?._wildlifeState;
  if (!state) return;
  const indoor = !!park.indoor;
  const inHut = park.room === 'hut';
  for (const chunk of state.chunks.values()) {
    if (!chunk?.group) continue;
    if (indoor) {
      const keepVisible = chunk.kind === 'tile' && inHut && chunk.k === 0;
      chunk.group.visible = keepVisible;
    } else {
      chunk.group.visible = true;
    }
  }
}

export function pruneWildlifeRegistry(park) {
  if (!park) return;
  const state = park._wildlifeState;
  const reg = park._wildlifeActors;

  // 1. Auto-unload any chunk whose Three.js group was detached from the scene (e.g. via disposeGroup(cell.group))
  if (state && state.chunks.size > 0) {
    let detachedKeys = null;
    for (const [key, chunk] of state.chunks) {
      if (!chunk.group || !isParentedToScene(chunk.group, park.scene)) {
        if (!detachedKeys) detachedKeys = [];
        detachedKeys.push(key);
      }
    }
    if (detachedKeys) {
      for (let i = 0; i < detachedKeys.length; i++) {
        unloadChunk(park, detachedKeys[i]);
      }
    }
  }

  // 2. Compact species arrays in-place if any external/detached entry remains (zero-alloc when clean!)
  // Uses isParentedToScene (not isAttachedToScene) so distance/indoor visibility culling never evicts mounted actors.
  if (!reg) return;
  for (let ki = 0; ki < REGISTRY_ARRAYS.length; ki++) {
    const key = REGISTRY_ARRAYS[ki];
    const list = reg[key];
    if (!Array.isArray(list) || !list.length) continue;
    let write = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item?.node && isParentedToScene(item.node, park.scene)) {
        if (write !== i) list[write] = item;
        write++;
      } else if (state && item) {
        state.active.delete(item);
      }
    }
    if (write !== list.length) list.length = write;
  }
}

export function disposeWildlife(park) {
  if (!park) return;
  const state = park._wildlifeState;
  if (state) {
    const keys = Array.from(state.chunks.keys());
    for (let i = 0; i < keys.length; i++) {
      unloadChunk(park, keys[i]);
    }
    // Defensive sweep of any residual pooled resources
    for (const entry of state.geoPool.values()) entry.geo?.dispose?.();
    state.geoPool.clear();
    for (const entry of state.matPool.values())if(entry.mat?.dispose)disposeMaterial(entry.mat);
    state.matPool.clear();
    for (const hb of state.hitboxes) {
      removeFromArrayInPlace(hb.ownerList, hb.hitObj);
      removeFromArrayInPlace(park.interactive, hb.hitObj);
    }
    state.hitboxes.clear();
    state.shadows.clear();
    state.active.clear();
    for (const h of state.audioHandles) {
      try { h.stop?.(); } catch {}
      try { h.disconnect?.(); } catch {}
    }
    state.audioHandles.clear();
    for (const unsub of state.listeners) {
      try { unsub(); } catch {}
    }
    state.listeners.clear();
  }
  const reg = park._wildlifeActors;
  if (reg) {
    for (let i = 0; i < REGISTRY_ARRAYS.length; i++) {
      const k = REGISTRY_ARRAYS[i];
      if (Array.isArray(reg[k])) reg[k].length = 0;
    }
  }
}

export const dispose = disposeWildlife;

function syncSeedPhase(park, seed) {
  const rng = createSeededRng(hashSeed(seed, 'obsPhase'));
  park._obsSeedPhase = rng.next() * TAU;
}

export function setSeed(park, seed) {
  if (!park) return normalizeSeed(seed);
  const state = ensureState(park);
  const next = normalizeSeed(seed);
  state.seed = next;
  park._ecologySeed = next;
  syncSeedPhase(park, next);
  return next;
}

export function resetSeed(park, seed) {
  if (!park) return normalizeSeed(seed);
  const state = ensureState(park);
  const next = seed !== undefined ? normalizeSeed(seed) : state.seed;
  state.seed = next;
  park._ecologySeed = next;
  syncSeedPhase(park, next);
  for (const chunk of state.chunks.values()) {
    for (let i = 0; i < chunk.resetters.length; i++) {
      chunk.resetters[i](next);
    }
    // Step once with dt=0 so transforms snap immediately to deterministic t=0 pose
    stepWildlifeChunk(park, chunk.key, 0, 0);
  }
  park.markDirty?.();
  return next;
}

function rebuildMountedChunks(park, state) {
  pruneWildlifeRegistry(park);
  let touchedTileHits = false;
  for (const chunk of state.chunks.values()) {
    clearChunkContent(park, state, chunk);
    if (state.wildlifeMode !== 'off') {
      if (chunk.kind === 'tile') {
        populateTileWildlife(park, state, chunk);
        touchedTileHits = true;
      } else if (chunk.kind === 'regional') {
        populateRegionalWildlife(park, state, chunk);
      }
      // Step once with dt=0 to place meshes at initial valid positions & apply visibility culling
      stepWildlifeChunk(park, chunk.key, park.time?.value || 0, 0);
    } else if (chunk.kind === 'tile') {
      touchedTileHits = true;
    }
  }
  if (touchedTileHits && park.cells && typeof park.collect === 'function') {
    park.collect();
  }
  park.markDirty?.();
}

export function setWildlifeMode(park, mode) {
  if (!park) return normalizeWildlifeMode(mode);
  const state = ensureState(park);
  const next = normalizeWildlifeMode(mode);
  state.wildlifeMode = next;
  park._wildlifeMode = next;
  rebuildMountedChunks(park, state);
  return next;
}

export function setSeason(park, season) {
  if (!park) return;
  const state = ensureState(park);
  if (Number.isInteger(season) && season >= 1 && season <= 4) {
    park.season = season;
  }
  rebuildMountedChunks(park, state);
}

export function getEcologyMetrics(park) {
  if (!park) {
    return {
      seed: DEFAULT_ECOLOGY_SEED,
      wildlifeMode: 'off',
      activeCount: 0,
      registryCount: 0,
      speciesCounts: { deer: 0, chickadee: 0, squirrel: 0, crane: 0, koi: 0, fox: 0, firefly: 0, rabbit: 0, butterfly: 0, bird: 0, swan: 0 },
      vocalBudgetActive: false,
      shadowCount: 0,
      hitboxCount: 0,
      chunkCount: 0,
      pooledGeometryCount: 0,
      listenerCount: 0,
      audioHandleCount: 0
    };
  }
  pruneWildlifeRegistry(park);
  const state = ensureState(park);
  const reg = ensureWildlifeRegistry(park);
  const speciesCounts = {
    deer: reg.deer.length,
    chickadee: reg.chickadees.length,
    squirrel: reg.squirrels.length,
    crane: reg.cranes.length,
    koi: reg.koi.length,
    fox: reg.foxes.length,
    firefly: reg.fireflies.length,
    rabbit: reg.rabbits.length,
    butterfly: reg.butterflies.length,
    bird: reg.birds.length,
    swan: reg.swans.length
  };
  let registryCount = 0;
  for (let i = 0; i < REGISTRY_ARRAYS.length; i++) {
    registryCount += reg[REGISTRY_ARRAYS[i]].length;
  }
  const vocalActive = park.ecology
    ? !!park.ecology.vocalization?.isBudgetActive?.()
    : (state.wildlifeMode !== 'off' && !park._ecologyQuiet);
  return {
    seed: state.seed,
    wildlifeMode: state.wildlifeMode,
    activeCount: state.active.size,
    registryCount,
    speciesCounts,
    vocalBudgetActive: vocalActive,
    shadowCount: state.shadows.size,
    hitboxCount: state.hitboxes.size,
    chunkCount: state.chunks.size,
    pooledGeometryCount: state.geoPool.size,
    listenerCount: state.listeners.size,
    audioHandleCount: state.audioHandles.size
  };
}

// =========================================================================
// Companion Bird Flock Helpers & Lift Triggers (Preserved v1.27/v1.28 API)
// =========================================================================

export function getCompanionCount(park) {
  if (!park?._companionFlight?.active) return 0;
  return Math.min(3, park._companionAssigned || 0);
}

function computeCompanionSlot(park, birdX, birdY, birdZ, state, dt) {
  const cf = park?._companionFlight;
  const maxSlots = cf?.active ? Math.min(3, cf.maxBirds || 3) : 0;
  let want = false;
  if (maxSlots > 0 && !park.soft) {
    const cdx = birdX - cf.x, cdy = birdY - cf.y, cdz = birdZ - cf.z;
    const distSq = cdx * cdx + cdy * cdy + cdz * cdz;
    if (state.slot >= 0) {
      want = distSq < 2304 && (park._companionAssigned || 0) < maxSlots;
    } else if (distSq < 1444 && (park._companionAssigned || 0) < maxSlots) {
      state.slot = park._companionAssigned || 0;
      want = true;
    }
    if (want) {
      park._companionAssigned = (park._companionAssigned || 0) + 1;
    } else {
      state.slot = -1;
    }
  } else {
    state.slot = -1;
  }

  const safeDt = clamp(dt || 0.016, 0, 0.1);
  state.blend = clamp(state.blend + (want ? safeDt * 1.35 : -safeDt * 0.85), 0, 1);
  if (state.blend <= 0.005) {
    state.hasAnchor = false;
    return null;
  }

  if (want && cf) {
    const s = state.slot >= 0 ? state.slot : 0;
    const side = s === 1 ? 1 : -1;
    const rank = s === 2 ? 2 : 1;
    const lat = side * (3.6 + rank * 1.45);
    const back = 1.8 + rank * 1.9;
    const rightX = Math.cos(cf.yaw), rightZ = Math.sin(cf.yaw);
    const fwdX = Math.sin(cf.yaw), fwdZ = -Math.cos(cf.yaw);
    const tx = cf.x + rightX * lat - fwdX * back;
    const tz = cf.z + rightZ * lat - fwdZ * back;
    const ty = cf.y + 0.75 + (s % 2) * 0.85;
    if (!state._anchor) state._anchor = { x: tx, y: ty, z: tz, yaw: cf.yaw };
    else { state._anchor.x = tx; state._anchor.y = ty; state._anchor.z = tz; state._anchor.yaw = cf.yaw; }
    state.hasAnchor = true;
    if (!state._out) state._out = { x: 0, y: 0, z: 0, yaw: 0, blend: 0 };
    const o = state._out;
    o.x = tx; o.y = ty; o.z = tz; o.yaw = cf.yaw; o.blend = state.blend;
    return o;
  }

  if (!state.hasAnchor || !state._anchor) return null;
  const a = state._anchor;
  if (!state._out) state._out = { x: 0, y: 0, z: 0, yaw: 0, blend: 0 };
  const o = state._out;
  o.x = a.x; o.y = a.y; o.z = a.z; o.yaw = a.yaw; o.blend = state.blend;
  return o;
}

export function triggerValleyBirdLift(park, originX = 37.2, originZ = sanctuaryZ(-94.2), duration = 7.5) {
  if (!park) return;
  const now = Number.isFinite(park.elapsed) ? park.elapsed : (park.time?.value || 0);
  park._bellLiftStart = now;
  park._bellLiftUntil = Math.max(park._bellLiftUntil || 0, now + duration);
  park._bellLiftOrigin = { x: originX, z: originZ };
  park.markDirty?.();
}

export function triggerCoastGullLift(park, originX = 136.6, originZ = 45.2, duration = 7.5) {
  if (!park) return;
  const now = Number.isFinite(park.elapsed) ? park.elapsed : (park.time?.value || 0);
  // 连续敲铃时延续正在进行的展翅，避免重新触发导致整群瞬间跌回原高度。
  if(now < park._coastGullLiftUntil) return;
  park._coastGullLiftStart = now;
  park._coastGullLiftUntil = Math.max(park._coastGullLiftUntil || 0, now + duration);
  park._coastGullLiftOrigin = { x: originX, z: originZ };
  park.markDirty?.();
}

// =========================================================================
// Shared Contact Foot Shadow (Ref-Counted Pooled Geometry & ShaderMaterial)
// =========================================================================

function buildFootShadeGeo() {
  return new T.CircleGeometry(1, 16);
}

export function buildFootShadeMat() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    side: T.DoubleSide,
    vertexShader: `varying vec2 offset; void main(){offset=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 offset;void main(){gl_FragColor=vec4(.075,.085,.085,.31*(1.-smoothstep(.08,1.,length(offset))));}`
  });
}

function stepFootShade(fs, park, x, z, knownY, scaleMul = 1.0) {
  if (scaleMul <= 0.02) {
    fs.shadow.visible = false;
    return;
  }
  fs.shadow.visible = true;
  fs.shadow.scale.set(fs.w * scaleMul, fs.d * scaleMul, 1);
  if (Math.abs(x - fs.lastX) < 0.35 && Math.abs(z - fs.lastZ) < 0.35) {
    fs.shadow.position.set(x, (Number.isFinite(knownY) ? knownY : fs.lastY) + 0.052, z);
    return;
  }
  const tot = park.total;
  const gFn = fs.floorFn || sanctuaryGroundY;
  const cY = Number.isFinite(knownY) ? knownY : gFn(x, z, tot);
  const hMx = gFn(x - 0.3, z, tot);
  const hPx = gFn(x + 0.3, z, tot);
  const hMz = gFn(x, z - 0.3, tot);
  const hPz = gFn(x, z + 0.3, tot);
  _shadeNormal.set(hMx - hPx, 0.6, hMz - hPz).normalize();
  fs.shadow.quaternion.setFromUnitVectors(_shadeUp, _shadeNormal);
  fs.shadow.position.set(x, cY + 0.052, z);
  fs.lastX = x;
  fs.lastZ = z;
  fs.lastY = cY;
}

function footShade(park, state, chunk, parent, w, d, actorId, floorFn = null) {
  const geo = acquireGeo(state, chunk, 'footShadeGeo', buildFootShadeGeo);
  const mat = acquireMat(state, chunk, 'footShadeMat', buildFootShadeMat);
  const shadow = new T.Mesh(geo, mat);
  shadow.scale.set(w, d, 1);
  shadow.userData.shared = true;
  shadow.userData.ownMaterial = false;
  shadow.userData.noOcclude = true;
  parent.add(shadow);
  registerShadow(state, chunk, shadow, actorId);
  return { shadow, w, d, lastX: -999999.0, lastZ: -999999.0, lastY: 0.0, floorFn };
}

function fillBehaviorInput(park, activityBias, state) {
  const inp = _behaviorInput;
  inp.total = park.total || 0;
  inp.elapsed = Number.isFinite(park.elapsed) ? park.elapsed : (park.time?.value || 0);
  inp.soft = !!park.soft;
  inp.activityBias = activityBias || 'graze';
  inp.travelerX = park.x || 0;
  inp.travelerY = park.y || 0;
  inp.travelerZ = park.z || 0;
  inp.travelerIndoor = !!park.indoor;
  inp.travelerFlying = !!(park.flight?.active || park.skyPlace);

  const comp = park._companionEcologyPose || null;
  if (comp && comp.active) {
    inp.companionActive = true;
    inp.companionX = comp.x || 0;
    inp.companionY = comp.y || 0;
    inp.companionZ = comp.z || 0;
    inp.companionIndoor = !!comp.indoor;
  } else {
    inp.companionActive = false;
    inp.companionX = 0; inp.companionY = 0; inp.companionZ = 0;
    inp.companionIndoor = false;
  }

  inp.greetUntil = state ? state.greetUntil : -1;
  inp.drinkStart = state ? state.drinkStart : -99;
  inp.drinkUntil = state ? state.drinkUntil : -99;
  const ws = park._wildlifeState;
  inp.canStandFn = typeof park.canStand === 'function' ? (ws ? ws.canStandBound : null) : null;
  inp.onRipple = !park.soft && typeof park.pushRipple === 'function' ? (ws ? ws.onRippleBound : null) : null;
  return inp;
}

// =========================================================================
// 天气可在不重建地块的情况下切换。仅在季节或气象变化时更新行为倾向。
function localActivity(actor,park,species){
  const stamp=(park.season||1)*100+(park.light||2)*10+(park.weatherChoice||0);
  if(actor.weatherStamp!==stamp){
    actor.weatherStamp=stamp;
    actor.activityBias=evaluateSpeciesEcology(species,{
      season:park.season,light:park.light,weatherChoice:park.weatherChoice,
      wildlifeMode:park._wildlifeState?.wildlifeMode,quality:park.quality
    }).activityBias;
  }
  return actor.activityBias;
}

// 稳定相位的鸟翼。阵风和呼唤只额外推进相位，不把程序运行时间乘上瞬时频率。
function beatPhase(actor,t,dt,pulse,rate,speed=1){
  if(dt>0)actor.flapPhase=((actor.flapPhase||0)+Math.min(dt,.12)*pulse*speed)%TAU;
  return t*rate+(actor.flapPhase||0);
}
function steerYaw(actor,heading,dt,still){
  const old=actor.heading;
  if(still||old===undefined)actor.heading=heading;
  else {
    const gap=heading-old;
    actor.heading=old+Math.atan2(Math.sin(gap),Math.cos(gap))*(1-Math.exp(-dt*8));
  }
  return actor.heading;
}
// Steppers (Zero-Allocation Per Frame)
// =========================================================================

function stepDeer(d, park, t, dt) {
  const bs = d.behavior;
  if (d.regional && !shouldShowActor(park, bs.x, bs.z, 1444, false)) {
    d.animal.visible = false;
    d.ground.shadow.visible = false;
    return;
  }
  const inp = fillBehaviorInput(park, localActivity(d,park,'deer'), d.state);
  stepDeerBehavior(bs, dt, inp);

  const x = bs.x;
  const z = bs.z;
  const vis = shouldShowActor(park, x, z, 1444, d.allowIndoor);
  d.animal.visible = vis;
  if (!vis) {
    d.ground.shadow.visible = false;
    d.state.pos.set(x, d.cachedY + 1.35, z);
    return;
  }

  const finalYaw = bs.yaw;
  const gFn = d.floorFn || sanctuaryGroundY;
  if (Math.abs(x - d.lastSlopeX) >= 0.22 || Math.abs(z - d.lastSlopeZ) >= 0.22 || Math.abs(finalYaw - d.lastSlopeYaw) >= 0.14) {
    d.cachedY = gFn(x, z, park.total);
    const fwdX = Math.cos(finalYaw) * 0.55;
    const fwdZ = -Math.sin(finalYaw) * 0.55;
    const yF = gFn(x + fwdX, z + fwdZ, park.total);
    const yB = gFn(x - fwdX, z - fwdZ, park.total);
    d.cachedPitch = clamp(Math.atan2(yF - yB, 1.1), -0.26, 0.26);
    d.lastSlopeX = x;
    d.lastSlopeZ = z;
    d.lastSlopeYaw = finalYaw;
  }

  const restDrop = bs.restBlend * 0.34;
  const y = d.cachedY - 0.01 - restDrop;
  if (actorDistSq(park, x, z) <= 900) {
    stepFootShade(d.ground, park, x, z, d.cachedY, 1.0 + bs.restBlend * 0.12);
  } else {
    d.ground.shadow.visible = false;
  }
  d.animal.position.set(x, y, z);
  d.state.pos.set(x, d.cachedY + 1.35 - restDrop, z);
  d.animal.rotation.z = d.cachedPitch * (1 - bs.restBlend * 0.7);
  d.animal.rotation.y = finalYaw;
  d.neck.rotation.z = bs.neckZ;
  d.neck.rotation.y = bs.neckY;

  const walkAmp = clamp(bs.speed / 0.85, 0, 1.15);
  const legs = d.legs;
  for (let li = 0; li < legs.length; li++) {
    const it = legs[li];
    if (bs.restBlend > 0.05) {
      it.leg.rotation.z = (li < 2 ? -0.95 : 0.95) * bs.restBlend;
    } else if (walkAmp > 0.04) {
      it.leg.rotation.z = 0.26 * walkAmp * Math.sin(bs.walkCycle + it.phase + d.index);
    } else {
      it.leg.rotation.z *= 0.84;
    }
  }
}

function stepChickadee(ch, park, chunk, t, dt) {
  const cs = ch.behavior;
  if (ch.regional && !shouldShowActor(park, cs.x, cs.z, 576, false)) {
    ch.bird.visible = false;
    return;
  }
  const inp = fillBehaviorInput(park, localActivity(ch,park,'chickadee'), null);
  stepChickadeeBehavior(cs, dt, inp);

  const vis = shouldShowActor(park, cs.x, cs.z, 576, ch.allowIndoor);
  ch.bird.visible = vis;
  ch.pos.set(cs.x, cs.y + 0.14, cs.z);
  if (!vis) return;

  ch.bird.position.set(cs.x, cs.y, cs.z);
  ch.bird.rotation.y = cs.yaw;
  ch.bird.rotation.z = cs.mode === 'flit' ? -0.14 : cs.tailPitch * 0.35;
  ch.head.rotation.y = cs.headYaw;
  // 旅人在栖枝边停住时，山雀偶尔侧头观察。
  const curious=park.soft||park._ecologyQuiet||park.flight?.active||cs.mode!=='perch'?0:
    (1-smooth(3,24,actorDistSq(park,cs.x,cs.z)))*(1-smooth(.06,.8,park.groundSpeed||0));
  ch.head.rotation.z = cs.headPitch + .13*curious*Math.sin(t*2.3);
  ch.head.rotation.x = .34*curious*Math.sin(t*2.15+cs.x)*smooth(.1,.72,Math.sin(t*1.4+cs.z));
  const wingsOut = cs.mode !== 'perch' || chunk.warmFrames < 2;
  ch.wings[0].visible = wingsOut;
  ch.wings[1].visible = wingsOut;
  if (wingsOut) {
    ch.wings[0].rotation.x = cs.wingFlap;
    ch.wings[1].rotation.x = -cs.wingFlap;
  }
}

function stepSquirrel(s, park, t, dt) {
  const sq = s.behavior;
  if (s.regional && !shouldShowActor(park, sq.x, sq.z, 576, false)) {
    s.node.visible = false;
    s.ground.shadow.visible = false;
    if (s.acornMesh) s.acornMesh.visible = false;
    return;
  }
  const inp = fillBehaviorInput(park, s.activityBias, null);
  stepSquirrelBehavior(sq, dt, inp);

  const vis = shouldShowActor(park, sq.x, sq.z, 576, false);
  s.node.visible = vis;
  if (s.acornMesh) s.acornMesh.visible = vis;
  if (!vis) {
    s.ground.shadow.visible = false;
    s.pos.set(sq.x, s.cachedY + sq.climbHeight + 0.22, sq.z);
    return;
  }

  const gFn = s.floorFn || sanctuaryGroundY;
  if (Math.abs(sq.x - s.lastGx) >= 0.14 || Math.abs(sq.z - s.lastGz) >= 0.14) {
    s.cachedY = gFn(sq.x, sq.z, park.total);
    s.lastGx = sq.x;
    s.lastGz = sq.z;
  }
  const hopLift = sq.climbHeight <= 0.02 && sq.speed > 0.15 ? Math.abs(Math.sin(sq.hopPhase)) * 0.085 : 0;
  const y = s.cachedY + sq.climbHeight + hopLift;
  s.node.position.set(sq.x, y, sq.z);
  s.node.rotation.y = sq.yaw;
  s.node.rotation.z = sq.pitch;
  s.tail.rotation.z = sq.tailCurl;
  stepFootShade(s.ground, park, sq.x, sq.z, s.cachedY, sq.shadowScale);
  s.pos.set(sq.x, y + 0.22, sq.z);
}

function stepFox(f, park, t, dt) {
  const fx = f.behavior;
  if (f.regional && !shouldShowActor(park, fx.x, fx.z, 1296, false)) {
    f.node.visible = false;
    f.ground.shadow.visible = false;
    return;
  }
  const inp = fillBehaviorInput(park, f.activityBias, null);
  stepFoxBehavior(fx, dt, inp);

  const vis = shouldShowActor(park, fx.x, fx.z, 1296, false);
  f.node.visible = vis;
  if (!vis) {
    f.ground.shadow.visible = false;
    f.pos.set(fx.x, f.cachedY + 0.58, fx.z);
    return;
  }

  const gFn = f.floorFn || sanctuaryGroundY;
  if (Math.abs(fx.x - f.lastGx) >= 0.20 || Math.abs(fx.z - f.lastGz) >= 0.20) {
    f.cachedY = gFn(fx.x, fx.z, park.total);
    f.lastGx = fx.x;
    f.lastGz = fx.z;
  }
  const y = f.cachedY - fx.sitBlend * 0.16;
  f.node.position.set(fx.x, y, fx.z);
  f.node.rotation.y = fx.yaw;
  f.node.rotation.z = fx.sitBlend * 0.24;
  f.head.rotation.y = fx.headYaw;
  f.tail.rotation.y = park.soft ? 0 : Math.sin(fx.simTime * 2.2 + f.seedPhase) * 0.24;
  const walkAmp = clamp(fx.speed / 0.85, 0, 1.1);
  for (let i = 0; i < f.legs.length; i++) {
    const it = f.legs[i];
    it.leg.rotation.z = fx.sitBlend > 0.1 ? (i < 2 ? -0.45 : 0.25) * fx.sitBlend
      : (walkAmp > 0.04 ? 0.24 * walkAmp * Math.sin(fx.walkCycle + it.phase) : it.leg.rotation.z * 0.84);
  }
  stepFootShade(f.ground, park, fx.x, fx.z, f.cachedY, 1.0);
  f.pos.set(fx.x, f.cachedY + 0.58, fx.z);
}

function stepRabbit(r, park, t, dt) {
  const vis = shouldShowActor(park, r.x0, -r.s0, 784, false);
  r.bunny.visible = vis;
  if (!vis) {
    r.ground.shadow.visible = false;
    return;
  }
  const tt = t + r.phaseOff;
  const f = (tt + 2) % 8;
  const hop = f % 1;
  const state = r.state;
  const joyful = t < state.joyUntil;
  const motion = park.soft ? 0 : (joyful ? Math.abs(Math.sin(t * 9.5)) : (f < 3 ? Math.sin(hop * Math.PI) : 0));
  const strideIndex=Math.floor(f);
  const phase = (Math.floor((tt + 2) / 8) * 3 + (f < 3 ? strideIndex+smooth(0,1,hop) : 3)) * 0.59 + r.angleOff;
  const x = r.x0 + Math.cos(phase) * 1.22;
  const s = r.s0 + Math.sin(phase) * 0.84;
  const gFn = r.floorFn || sanctuaryGroundY;
  if (Math.abs(x - r.lastRx) >= 0.08 || Math.abs(s - r.lastRs) >= 0.08) {
    r.cachedRabY = gFn(x, -s, park.total);
    r.lastRx = x;
    r.lastRs = s;
  }
  const baseY = r.cachedRabY;
  stepFootShade(r.ground, park, x, -s, baseY, 1.0);
  r.bunny.position.set(x, baseY + (joyful ? 0.46 : 0.285) * motion, -s);
  state.pos.set(x, baseY + 0.45, -s);
  const idle=park.soft||joyful?0:smooth(3,3.5,f)*(1-smooth(7.35,8,f));
  const watch=park._ecologyQuiet||park.flight?.active?0:idle*(1-smooth(3,22,actorDistSq(park,x,-s)));
  const restYaw=phase+Math.PI/2;
  const toward=Math.atan2(-(park.z+s),park.x-x)-restYaw;
  const yaw=joyful&&!park.soft?restYaw+(state.joyUntil-t)*4.8:watch>.42?toward+restYaw:restYaw;
  r.bunny.rotation.y = steerYaw(r,yaw,dt,park.soft);
  r.bunny.rotation.z = 0.18 * Math.sin((joyful ? t * 6 : hop) * TAU) * motion;
  // 呼吸和低头觅食都沿脚下的局部原点运动，保持着地阴影。
  const graze=(idle-watch)*smooth(.0,.65,Math.cos(t*1.6+r.phaseOff));
  r.bunny.scale.y=1+idle*.022*Math.sin(t*4.5+r.phaseOff)-.13*graze+.075*watch;
  r.bunny.rotation.x=watch*.10*Math.sin(t*1.24);
}

function stepButterfly(bf, park, t, dt) {
  const vis = shouldShowActor(park, bf.x, bf.z, 400, false);
  bf.insect.visible = vis;
  if (!vis) {
    bf.followBlend = 0;
    return;
  }
  const shelter=park.weatherChoice===3||park.weatherChoice===4;
  const step=park.soft?0:dt;
  if(bf.bloom==null||park.soft)bf.bloom=shelter?0:1;
  else bf.bloom=clamp(bf.bloom+step*(shelter?-1.3:.64),0,1);
  if(bf.bloom<.001){bf.insect.visible=false;bf.followBlend=0;return;}
  const phase = t * (park.season===3?.72:.90) + bf.seed;
  const dxB = park.x - bf.x;
  const dzB = park.z - bf.z;
  const near = !park.soft && !park._ecologyQuiet && !shelter && !park.indoor && !park.flight.active &&
    (park.groundSpeed||0)<1.4 && (dxB * dxB + dzB * dzB < 12.96);
  bf.followBlend = park.soft?0:clamp(bf.followBlend + (near ? dt * .98 : -dt * .85), 0, 1);
  const fb = bf.followBlend;
  // 采蜜时停在同一朵花上，飞向下一朵时恢复拍翅。
  const nectar=park.soft||bf.overWater?0:(1-fb)*smooth(.51,.94,Math.sin(t*.71+bf.seed));
  const homeX = bf.x + Math.sin(phase) * .96 * (1-nectar);
  const homeZ = bf.z + Math.cos(phase)*(1-nectar);
  const floorFn = bf.floorFn || terrain;
  if (bf.cachedMinHomeY === undefined) {
    const bx = bf.x, bz = bf.z, tot = park.total;
    const maxH = Math.max(
      floorFn(bx, bz, tot),
      floorFn(bx + 1.0, bz, tot),
      floorFn(bx - 1.0, bz, tot),
      floorFn(bx, bz + 1.0, tot),
      floorFn(bx, bz - 1.0, tot)
    );
    bf.cachedMinHomeY = maxH + 0.55;
  }
  const homeY = Math.max(bf.cachedMinHomeY, bf.homeBaseY + 0.39 * Math.cos(phase * 2))*(1-nectar)+
    nectar*(bf.homeBaseY-.51);
  if (fb > 0.001) {
    const orbX = park.x + Math.cos(t * 2.1 + bf.seed) * 1.08;
    const orbZ = park.z + Math.sin(t * 2.1 + bf.seed) * 1.08;
    if (bf.cachedOrbMinY === undefined || Math.abs(orbX - bf.lastOrbX) >= 0.35 || Math.abs(orbZ - bf.lastOrbZ) >= 0.35) {
      bf.cachedOrbMinY = floorFn(orbX, orbZ, park.total) + 0.45;
      bf.lastOrbX = orbX;
      bf.lastOrbZ = orbZ;
    }
    const orbY = Math.max(bf.cachedOrbMinY, park.y - 0.18 + 0.28 * Math.sin(t * 3.2 + bf.seed));
    bf.insect.position.set(homeX + (orbX - homeX) * fb, homeY + (orbY - homeY) * fb, homeZ + (orbZ - homeZ) * fb);
  } else {
    bf.insect.position.set(homeX, homeY, homeZ);
  }
  bf.insect.scale.setScalar(smooth(0,1,bf.bloom));
  bf.insect.position.y-=(1-bf.bloom)*.21;
  const heading=fb>.42?t*2.1+bf.seed+Math.PI*.5:phase;
  bf.insect.rotation.y = steerYaw(bf,heading,dt,park.soft);
  const wx = park.soft ? 0.27 : (.27-.65*nectar+(.94-.78*nectar)*Math.sin(beatPhase(bf,t,dt,fb,18,6)+bf.seed));
  bf.wings[0].rotation.x = wx;
  bf.wings[1].rotation.x = -wx;
}

function stepBird(b, park, t, dt) {
  const flying = !!park.flight?.active;
  if (park.indoor || actorDistSq(park, 0, b.baseZ) > (flying ? 14400 : 4900)) {
    b.bird.visible = false;
    return;
  }
  const now = park.elapsed || t;
  const liftActive = park._bellLiftUntil && now < park._bellLiftUntil;
  const liftU = liftActive ? Math.sin(clamp((now - (park._bellLiftStart || 0)) / Math.max(0.5, (park._bellLiftUntil - (park._bellLiftStart || 0))), 0, 1) * Math.PI) : 0;
  const f = 0.125 * t + b.i * 0.12 + b.seedPhase + liftU * 0.45;
  let bx = Math.sin(f) * 23;
  let by = 10 + b.i * 0.68 + Math.sin(f * 3) + liftU * 5.5;
  let bz = b.baseZ + Math.cos(f) * 11;
  let byaw = f;
  const comp = computeCompanionSlot(park, bx, by, bz, b.compState, dt);
  if (comp) {
    bx = bx + (comp.x - bx) * comp.blend;
    by = by + (comp.y - by) * comp.blend;
    bz = bz + (comp.z - bz) * comp.blend;
    if (comp.blend > 0.35) byaw = -comp.yaw + Math.PI * 0.5;
  }
  const vis = shouldShowActor(park, bx, bz, flying ? 11025 : 2704, false);
  b.bird.visible = vis;
  b.pos.set(bx, by, bz);
  if (!vis) return;
  b.bird.position.set(bx, by, bz);
  b.bird.rotation.y = byaw;
  const wind=park.atmosphere?.windGain||1;
  const glide=.5+.5*Math.sin(t*.72+b.seedPhase);
  const flapPulse=liftU*5+(comp?comp.blend*1.4:0)+wind*.31;
  const wx = park.soft ? 0.12 : (.13+.28*glide+.26*liftU)*Math.sin(beatPhase(b,t,dt,flapPulse,5.5)+b.i);
  b.wings[0].rotation.x = wx;
  b.wings[1].rotation.x = -wx;
}

function stepCliffBird(b, park, t, dt) {
  const flying = !!park.flight?.active;
  if (park.indoor || actorDistSq(park, 51.5, sanctuaryZ(-92)) > (flying ? 16900 : 5625)) {
    b.bird.visible = false;
    return;
  }
  const now = park.elapsed || t;
  const liftActive = park._bellLiftUntil && now < park._bellLiftUntil;
  const dur = Math.max(1, (park._bellLiftUntil || 0) - (park._bellLiftStart || 0));
  const prog = liftActive ? clamp((now - (park._bellLiftStart || 0)) / dur, 0, 1) : 0;
  const liftEnv = liftActive ? Math.sin(prog * Math.PI) : 0;
  const ang = (park.soft ? 0 : t * 0.24) + b.phaseOff + liftEnv * 0.95;
  const rad = 6.5 + b.i * 1.15 + liftEnv * 4.2;
  let x = 51.5 + Math.cos(ang) * rad;
  let z = sanctuaryZ(-92) + Math.sin(ang) * (rad * 1.15) + b.zOff;
  let y = b.yBase + liftEnv * (6.8 + b.i * 0.45) + (park.soft ? 0 : Math.sin(t * 1.4 + b.i) * 0.45);
  let yaw = Math.atan2(-Math.cos(ang), Math.sin(ang));
  const comp = computeCompanionSlot(park, x, y, z, b.compState, dt);
  if (comp) {
    x = x + (comp.x - x) * comp.blend;
    y = y + (comp.y - y) * comp.blend;
    z = z + (comp.z - z) * comp.blend;
    if (comp.blend > 0.35) yaw = -comp.yaw + Math.PI * 0.5;
  }
  const vis = shouldShowActor(park, x, z, flying ? 12100 : 3600, false);
  b.bird.visible = vis;
  b.pos.set(x, y, z);
  if (!vis) return;
  b.bird.position.set(x, y, z);
  b.bird.rotation.y = yaw;
  b.bird.rotation.z = liftEnv * 0.18;
  const flap = park.soft ? 0.08 : (0.26 + 0.34 * liftEnv) * Math.sin(beatPhase(b,t,dt,liftEnv,4.6,5.8) + b.i * 1.3);
  b.wings[0].rotation.x = flap;
  b.wings[1].rotation.x = -flap;
}

function stepCoastGull(g, park, t, dt) {
  const now = park.elapsed || t;
  const liftActive = park._coastGullLiftUntil && now < park._coastGullLiftUntil;
  const dur = Math.max(1, (park._coastGullLiftUntil || 0) - (park._coastGullLiftStart || 0));
  const prog = liftActive ? clamp((now - (park._coastGullLiftStart || 0)) / dur, 0, 1) : 0;
  const delay=g.i*.035;
  const signal=clamp((prog-delay)/(1-delay),0,1);
  const liftEnv = !park.soft && !park._ecologyQuiet && liftActive ? Math.sin(signal * Math.PI)**2 : 0;
  const wind=park.atmosphere?.windGain||0;
  const ang = (park.soft ? 0 : t * g.speed) + g.phase + liftEnv * .42;
  const radX = g.radX + liftEnv * 4.5;
  const radZ = g.radZ + liftEnv * 3.8;
  let x = g.cx + Math.cos(ang) * radX;
  let z = g.cz + Math.sin(ang) * radZ;
  let y = g.baseY + liftEnv * (6.2 + g.i * 0.5) + (park.soft ? 0 : Math.sin(ang * 2 + g.i) * 1.15);
  let dx = -Math.sin(ang) * radX;
  let dz = Math.cos(ang) * radZ;
  const ldx = x - 132.0, ldz = z - 17.5;
  const ldSq = ldx * ldx + ldz * ldz;
  // 接近灯塔前顺弧线上升，留足翼尖空间，避免进入半径时突然跳到楼顶。
  if(ldSq<225)y+=(1-smooth(25,225,ldSq))*Math.max(0,19.5-y);
  let yaw = Math.atan2(-dz, dx);
  const comp = computeCompanionSlot(park, x, y, z, g.compState, dt);
  if (comp) {
    x = x + (comp.x - x) * comp.blend;
    y = y + (comp.y - y) * comp.blend;
    z = z + (comp.z - z) * comp.blend;
    if (comp.blend > 0.35) yaw = -comp.yaw + Math.PI * 0.5;
  }
  g.bird.visible = true;
  g.bird.position.set(x, y, z);
  g.bird.rotation.y = yaw;
  g.bird.rotation.z = park.soft ? 0 : .08*Math.sin(ang+g.i)+.25*Math.sin(signal*TAU)*liftEnv;
  g.bird.rotation.x = park.soft ? 0 : -.18+.09*wind*Math.cos(2*ang+g.i);
  g.pos.set(x, y, z);
  const flap = park.soft ? 0.08 : (0.08 + 0.42 * Math.pow(Math.max(0, Math.sin(t * 0.55 + g.i * 1.2)), 2) + liftEnv * 0.34) *
    Math.sin(beatPhase(g,t,dt,liftEnv*4.5+.42*wind,5.2) + g.i * 1.7);
  g.wings[0].rotation.x = flap;
  g.wings[1].rotation.x = -flap;
}

function stepSwan(sw, park, t) {
  const vis = shouldShowActor(park, -28.5, -55, 2304, false);
  sw.swan.visible = vis;
  if (!vis) return;
  const ph = t * 0.16 + sw.i * 3.14 + sw.seedPhase;
  const x = -28.5 + Math.sin(ph) * 7.2;
  const z = -55 + Math.sin(ph * 2) * 4.4;
  const dx = Math.cos(ph) * 7.2;
  const dz = Math.cos(ph * 2) * 8.8;
  sw.swan.position.set(x, lakeY + 0.02 + 0.015 * Math.sin(t * 2.4 + sw.i), z);
  sw.swan.rotation.y = Math.atan2(-dz, dx);
  sw.wake.scale.setScalar(1 + 0.12 * Math.sin(t * 3.1 + sw.i));
  sw.pos.set(x, lakeY + 0.3, z);
}

function stepKoi(ko, park, t) {
  const vis = shouldShowActor(park, ko.cx, ko.cz, 784, false);
  ko.fish.visible = vis;
  if (!vis) return;
  const a = t * ko.rate + ko.phase;
  const x = ko.cx + Math.cos(a) * ko.r;
  const z = ko.cz + Math.sin(a) * ko.r;
  ko.fish.position.set(x, lakeY - 0.08, z);
  ko.fish.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
  ko.tail.rotation.y = 0.38 * Math.sin(t * 7.5 + ko.i * 2);
  ko.pos.set(x, lakeY - 0.05, z);
}

// =========================================================================
// Procedural Builders (Pooled Shared Wing Geometries + Handcrafted Silhouettes)
// =========================================================================

function buildBirdWingGeo(side) {
  const b = new Batch(301 + (side > 0 ? 1 : 0));
  b.tri([-0.15, 0, 0], [0.15, 0, 0], [0, 0.11, side * 0.46], '#34464e');
  b.tri([0.15, 0, 0], [0, 0.11, side * 0.46], [-0.11, 0, side * 0.74], '#2b3545');
  return b.geometry();
}

function buildCliffWingGeo(side, variant) {
  const feather = variant === 0 ? '#f4f7f8' : '#dbe5ec';
  const tip = '#2f3b44';
  const b = new Batch(320 + variant * 4 + (side > 0 ? 1 : 0));
  b.tri([-0.22, 0, 0], [0.22, 0, 0], [0, 0.12, side * 0.66], feather);
  b.tri([0.22, 0, 0], [0, 0.12, side * 0.66], [-0.16, 0, side * 1.05], tip);
  return b.geometry();
}

function buildGullBodyGeo() {
  const white = '#f7fafc', beak = '#e69c36';
  const b = new Batch(910);
  b.ell(0, 0, 0, 0.34, 0.12, 0.13, white, undefined, 0, true);
  b.ell(0.28, 0.05, 0, 0.11, 0.09, 0.09, white, undefined, 0, true);
  b.branch([0.36, 0.04, 0], [0.52, 0.01, 0], 0.024, 0.006, beak, 5);
  b.tri([-0.24, 0.02, 0], [-0.46, 0.04, 0.09], [-0.46, 0.04, -0.09], white);
  return b.geometry();
}

function buildGullWingGeo(side) {
  const mantle = '#bcc8d4', tip = '#2c3640';
  const wb = new Batch(930 + (side > 0 ? 1 : 0));
  wb.tri([-0.16, 0, 0], [0.18, 0, 0], [0.02, 0.08, side * 0.62], mantle);
  wb.tri([0.18, 0, 0], [0.02, 0.08, side * 0.62], [-0.14, 0.02, side * 1.08], tip);
  return wb.geometry();
}

function buildChickadeeBodyGeo(lowQ) {
  const b = new Batch(1210);
  const fine = !lowQ;
  // Tiny legs resting flush at local y=0 so perched feet sit cleanly on railings & branches
  for (const s of [-1, 1]) {
    b.branch([0.0, 0.0, s * 0.026], [0.006, 0.056, s * 0.024], 0.006, 0.005, '#2b2420', 4);
    b.branch([-0.014, 0.004, s * 0.026], [0.024, 0.004, s * 0.026], 0.005, 0.004, '#2b2420', 4);
  }
  // Plump woodland chickadee body: warm cream-buff belly + soft slate-grey back
  b.ell(0, 0.092, 0, 0.082, 0.054, 0.052, '#e8cfa6', [0, 0, 0.14], 0, fine);
  b.ell(-0.008, 0.112, 0, 0.076, 0.036, 0.048, '#6b7884', [0, 0, 0.14], 0, fine);
  // Sleek folded side wings (visible when perched with flit wings tucked -> 2 draw calls perched!)
  for (const s of [-1, 1]) {
    b.ell(-0.010, 0.104, s * 0.046, 0.062, 0.024, 0.015, '#4b5763', [0, s * 0.08, 0.16]);
  }
  // Integrated slate tail (baked into body batch to save 1 draw call per chickadee)
  b.tri([-0.068, 0.105, 0], [-0.183, 0.123, 0.024], [-0.183, 0.123, -0.024], '#3d4752');
  return b.geometry();
}

function buildChickadeeHeadGeo(lowQ) {
  const b = new Batch(1220);
  const fine = !lowQ;
  // Iconic black cap & bib + crisp white cheeks + tiny dark beak
  b.ell(0, 0, 0, 0.048, 0.044, 0.044, '#f5f2e8', undefined, 0, fine);
  b.ell(-0.002, 0.020, 0, 0.047, 0.028, 0.043, '#262b30', undefined, 0, fine);
  b.ell(0.020, -0.022, 0, 0.028, 0.022, 0.028, '#2b3036');
  b.branch([0.040, -0.002, 0], [0.082, -0.008, 0], 0.011, 0.002, '#2a221d', 5);
  for (const s of [-1, 1]) {
    b.ell(0.026, 0.008, s * 0.034, 0.009, 0.009, 0.008, '#1b1a19');
  }
  return b.geometry();
}

function buildChickadeeWingGeo(side) {
  const wb = new Batch(1230 + (side > 0 ? 1 : 0));
  wb.tri([-0.05, 0, 0], [0.045, 0, 0], [-0.01, 0.015, side * 0.125], '#4b5763');
  wb.tri([0.045, 0, 0], [-0.01, 0.015, side * 0.125], [-0.045, 0.005, side * 0.195], '#d9dfe4');
  return wb.geometry();
}

function buildSquirrelBodyGeo(lowQ) {
  const b = new Batch(1260);
  const fine = !lowQ;
  const coat = '#b85d2c', headCoat = '#c26532', belly = '#f2dfc2', dark = '#86401e';
  b.ell(0, 0.125, 0, 0.165, 0.095, 0.088, coat, [0, 0, 0.12], 0, fine);
  b.ell(0.02, 0.095, 0, 0.115, 0.058, 0.072, belly, [0, 0, 0.12]);
  b.ell(-0.10, 0.135, 0, 0.095, 0.088, 0.086, dark);
  for (const s of [-1, 1]) {
    b.ell(-0.08, 0.042, s * 0.064, 0.055, 0.042, 0.036, dark);
    b.ell(0.09, 0.038, s * 0.048, 0.038, 0.036, 0.028, coat);
  }
  // Integrated head baked into body mesh (saves 1 draw call per squirrel while keeping fluffy tail articulated)
  const hx = 0.145, hy = 0.185;
  b.ell(hx, hy, 0, 0.078, 0.068, 0.064, headCoat, undefined, 0, fine);
  b.ell(hx + 0.055, hy - 0.012, 0, 0.044, 0.034, 0.038, belly);
  b.ell(hx + 0.088, hy - 0.004, 0, 0.014, 0.012, 0.015, black);
  for (const s of [-1, 1]) {
    b.ell(hx - 0.015, hy + 0.068, s * 0.044, 0.024, 0.042, 0.018, headCoat, [s * 0.2, 0, -0.15]);
    b.ell(hx + 0.044, hy + 0.016, s * 0.048, 0.013, 0.015, 0.011, black);
  }
  return b.geometry();
}

function buildSquirrelTailGeo(lowQ) {
  const b = new Batch(1280);
  const fine = !lowQ;
  const coat = '#c96e38', tip = '#e49b5a';
  b.ell(-0.05, 0.08, 0, 0.072, 0.115, 0.064, coat, [0, 0, 0.42], 0, fine);
  b.ell(-0.08, 0.21, 0, 0.082, 0.125, 0.072, coat, [0, 0, 0.10], 0, fine);
  b.ell(-0.02, 0.32, 0, 0.076, 0.095, 0.068, tip, [0, 0, -0.45], 0, fine);
  return b.geometry();
}

function buildButterflyWingGeo(side, paletteIdx) {
  const colA = paletteIdx === 0 ? '#ffb62e' : paletteIdx === 1 ? '#83d8f1' : paletteIdx === 2 ? '#ffb4cc' : '#fff2f7';
  const colB = paletteIdx < 2 ? '#f48639' : (paletteIdx === 2 ? '#ff8cb0' : '#ffe1a8');
  const b = new Batch(1310 + paletteIdx * 4 + (side > 0 ? 1 : 0));
  b.ell(0.043, 0, side * 0.104, 0.075, 0.015, 0.13, colA, [0.12, 0.33 * side, 0]);
  b.ell(-0.047, 0, side * 0.074, 0.059, 0.014, 0.081, colB);
  return b.geometry();
}

function buildKoiTailGeo(colorHex, seed) {
  const tb = new Batch(seed);
  tb.tri([0, 0, 0], [-0.16, 0.02, 0.08], [-0.16, -0.02, -0.08], colorHex);
  return tb.geometry();
}

// =========================================================================
// Entity Spawners (Chunk-Scoped, Cleanly Disposable, Seeded)
// =========================================================================

function deer(park, state, chunk, parent, index, baseX, baseS, opts = {}) {
  const stag = index === 0;
  const size = opts.size ?? (stag ? 1.12 : index === 1 ? 0.91 : 0.78);
  const coat = opts.coat || (stag ? '#b26031' : '#d98a48');
  const dark = opts.dark || (stag ? '#7c4025' : '#a06038');
  const light = opts.light || '#edb473';
  const tailCol = opts.tailCol || cream;
  const lowQ = park.quality === 1;
  const fine = !lowQ;

  const animal = node(parent);
  animal.name = opts.name || (opts.cabinEdge ? 'CabinEdgeDeer' : opts.clearingDrink ? 'WoodlandDrinkingDeer' : 'WoodlandDeer-' + index);
  animal.scale.setScalar(size);

  const b = new Batch(25 + index * 13);
  b.ell(-0.08, 1.09, 0, 0.92, 0.39, 0.34, coat, [0, 0, 0.015], 0, fine);
  b.ell(-0.13, 0.966, 0, 0.69, 0.27, 0.305, light, [0, 0, 0.02]);
  b.ell(-0.58, 1.11, 0, 0.439, 0.43, 0.353, coat);
  b.ell(-0.95, 1.27, 0, 0.165, 0.091, 0.10, tailCol, [0, 0, -0.61]);
  b.ell(0.49, 1.10, 0, 0.34, 0.449, 0.332, coat);
  if (!lowQ) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const x = -0.79 + j * 0.145;
        b.ell(x, 1.215 + 0.077 * (j % 2), side * (0.303 - 0.034 * (j % 2)), 0.045, 0.044, 0.038, opts.spotCol || cream);
      }
    }
  }
  noOccMesh(b, animal, park.mat, false);

  const neck = node(animal, 0.51, 1.26, 0);
  const h = new Batch(771 + index * 11);
  h.branch([-0.05, -0.11, 0], [0.35, 0.661, 0], 0.276, 0.143, coat, 8);
  h.branch([0.21, 0.045, 0], [0.454, 0.662, 0], 0.116, 0.097, opts.spotCol || cream, 7);
  h.ell(0.409, 0.701, 0, 0.292, 0.235, 0.213, coat, undefined, 0, fine);
  h.ell(0.62, 0.609, 0, 0.237, 0.14, 0.14, light, [0, 0, -0.26]);
  h.ell(0.715, 0.55, 0, 0.116, 0.088, 0.125, opts.spotCol || cream);
  h.ell(0.815, 0.589, 0, 0.071, 0.054, 0.11, black);
  for (const side of [-1, 1]) {
    h.ell(0.557, 0.738, side * 0.179, 0.037, 0.048, 0.032, black);
    h.ell(0.57, 0.757, side * 0.204, 0.014, 0.014, 0.012, cream);
    h.ell(0.294, 0.891, side * 0.217, 0.121, 0.065, 0.203, coat, [side * -0.66, 0.28, 0]);
    if (!opts.mountain) h.ell(0.31, 0.916, side * 0.225, 0.06, 0.056, 0.168, '#df9881', [side * -0.66, 0.28, 0]);
    if (stag) {
      const a = [0.344, 0.881, 0.084 * side], b2 = [0.25, 1.134, 0.182 * side], c = [0.04, 1.31, 0.271 * side];
      h.branch(a, b2, 0.056, 0.043, dark);
      h.branch(b2, c, 0.046, 0.03, dark);
      h.branch(c, [-0.14, 1.49, 0.311 * side], 0.033, 0.012, dark);
      h.branch(b2, [0.407, 1.295, 0.251 * side], 0.037, 0.011, dark);
      if (!opts.mountain) h.branch(c, [0.128, 1.55, 0.316 * side], 0.032, 0.011, dark);
    }
  }
  noOccMesh(h, neck, park.mat, false);

  const legs = [];
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const leg = node(animal, end * 0.54 - 0.04, 1.09, side * 0.192);
      const part = new Batch();
      const knee = [end < 0 ? -0.128 : 0.031, -0.538, 0];
      const foot = [0, -1.03, 0];
      part.branch([0, 0, 0], knee, end < 0 ? 0.185 : 0.115, 0.064, coat);
      part.branch(knee, foot, 0.063, 0.036, dark);
      part.ell(0.027, -1.047, 0, 0.08, 0.059, 0.065, black);
      noOccMesh(part, leg, park.mat, false);
      legs.push({ leg, phase: end === side ? 0 : Math.PI });
    }
  }

  const actorId = opts.id || (opts.cabinEdge ? 'deer_cabin_edge' : opts.clearingDrink ? 'deer_clearing' : 'deer_' + index);
  const floorFn = opts.floorFn || sanctuaryGroundY;
  const ground = footShade(park, state, chunk, parent, 1.12 * size, 0.74 * size, actorId, floorFn);
  const baseZ = -baseS;
  const waterX = opts.waterX ?? baseX;
  const waterZ = opts.waterZ ?? baseZ;
  const initY = floorFn(baseX, baseZ, park.total);
  animal.position.set(baseX, initY - 0.01, baseZ);

  const deerState = {
    greetUntil: -1,
    drinkStart: -99,
    drinkUntil: -99,
    rippled: false,
    pos: new T.Vector3(baseX, initY + 1.2, baseZ),
    waterPos: new T.Vector3(waterX, opts.waterY ?? streamY, waterZ)
  };

  const behavior = createDeerBehaviorState({
    id: actorId,
    index,
    seed: state.seed,
    baseX,
    baseZ,
    cabinEdge: !!opts.cabinEdge,
    clearingDrink: !!opts.clearingDrink,
    startX: opts.startX ?? (baseX + 2.4),
    startZ: -(opts.startS ?? (baseS + 2.0)),
    waterX,
    waterZ,
    wanderRadius: opts.cabinEdge ? 1.55 : 1.75,
    tetherRadius: opts.cabinEdge ? 6.5 : 7.5
  });

  const record = registerActor(park, state, chunk, 'deer', {
    id: actorId,
    speciesKey: 'deer',
    node: animal,
    pos: deerState.pos,
    waterPos: deerState.waterPos,
    state: deerState,
    behavior,
    cabinEdge: !!opts.cabinEdge,
    clearingDrink: !!opts.clearingDrink,
    triggerDrink(now) {
      deerState.drinkStart = now;
      deerState.drinkUntil = now + 7.2;
      deerState.rippled = false;
    },
    triggerGreet(now) {
      deerState.greetUntil = Math.max(deerState.greetUntil, now + 4.8);
    }
  });

  if ((stag || opts.cabinEdge || opts.withHit) && !opts.noHit) {
    const title = opts.hitTitle || (opts.cabinEdge ? '轻唤门外小鹿' : '轻唤梅花鹿');
    const hitObj = { action: { type: 'deer', state: deerState, title }, point: deerState.pos, r: opts.hitRadius || 1.15 };
    registerHitbox(park, state, chunk, hitObj, chunk.hitOwnerList, 'deer', record.id);
  }

  const deerCtx = {
    index,
    animal,
    neck,
    legs,
    ground,
    state: deerState,
    behavior,
    floorFn,
    allowIndoor: !!opts.cabinEdge,
    regional: chunk.kind === 'regional',
    activityBias: opts.activityBias || 'graze',
    lastSlopeX: -999999.0,
    lastSlopeZ: -999999.0,
    lastSlopeYaw: -999999.0,
    cachedY: initY,
    cachedPitch: 0.0
  };
  chunk.updaters.push((t, dt) => stepDeer(deerCtx, park, t, dt));
  chunk.resetters.push(newSeed => {
    resetDeerBehaviorState(behavior, newSeed);
    deerState.greetUntil = -1;
    deerState.drinkStart = -99;
    deerState.drinkUntil = -99;
    deerState.rippled = false;
    deerCtx.lastSlopeX = -999999.0;
  });
}

function chickadee(park, state, chunk, parent, id, perches, opts = {}) {
  const lowQ = park.quality === 1;
  const suffix = lowQ ? '_lq' : '_hq';
  const bird = node(parent);
  bird.name = 'Chickadee-' + id;

  sharedMesh(state, chunk, 'chickadeeBody' + suffix, () => buildChickadeeBodyGeo(lowQ), bird, park.mat);
  const head = node(bird, 0.058, 0.136, 0);
  sharedMesh(state, chunk, 'chickadeeHead' + suffix, () => buildChickadeeHeadGeo(lowQ), head, park.mat);

  const wings = [];
  for (const side of [-1, 1]) {
    const wPivot = node(bird, 0.008, 0.115, side * 0.044);
    const key = side < 0 ? 'chickadeeWingL' : 'chickadeeWingR';
    sharedMesh(state, chunk, key, () => buildChickadeeWingGeo(side), wPivot, park.mat, { warmOnce: true });
    wings.push(wPivot);
  }

  const behavior = createChickadeeState({ id, seed: state.seed, perches, startIndex: opts.startIndex });
  bird.position.set(behavior.x, behavior.y, behavior.z);
  const pos = new T.Vector3(behavior.x, behavior.y + 0.14, behavior.z);
  registerActor(park, state, chunk, 'chickadees', {
    id,
    speciesKey: 'chickadee',
    node: bird,
    pos,
    behavior
  });

  const ctx = {
    bird,
    head,
    wings,
    pos,
    behavior,
    allowIndoor: !!opts.allowIndoor,
    regional: chunk.kind === 'regional',
    activityBias: opts.activityBias || 'hop'
  };
  chunk.updaters.push((t, dt) => stepChickadee(ctx, park, chunk, t, dt));
  chunk.resetters.push(newSeed => resetChickadeeState(behavior, newSeed));
}

function squirrel(park, state, chunk, parent, id, trunkX, trunkZ, opts = {}) {
  const lowQ = park.quality === 1;
  const suffix = lowQ ? '_lq' : '_hq';
  const floorFn = opts.floorFn || sanctuaryGroundY;
  const sqNode = node(parent);
  sqNode.name = 'WoodlandSquirrel-' + id;

  sharedMesh(state, chunk, 'squirrelBody' + suffix, () => buildSquirrelBodyGeo(lowQ), sqNode, park.mat);
  const tail = node(sqNode, -0.145, 0.14, 0);
  sharedMesh(state, chunk, 'squirrelTail' + suffix, () => buildSquirrelTailGeo(lowQ), tail, park.mat);

  // Drop 3 tiny acorns/pinecones around trunk foraging ring (chunk-scoped, zero leak on unload!)
  let acornMesh = null;
  if (!lowQ) {
    const propB = new Batch(hashSeed(state.seed, 'acorns', id));
    const rng = createSeededRng(hashSeed(state.seed, 'acornpos', id));
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, TAU);
      const r = rng.range(0.72, 1.55);
      const ax = trunkX + Math.cos(a) * r;
      const az = trunkZ + Math.sin(a) * r;
      const ay = floorFn(ax, az, park.total);
      propB.ell(ax, ay + 0.04, az, 0.045, 0.052, 0.045, '#8c5a2f');
      propB.ell(ax, ay + 0.072, az, 0.050, 0.025, 0.050, '#5a3920');
    }
    acornMesh = noOccMesh(propB, parent, park.mat, false);
  }

  const behavior = createSquirrelState({
    id,
    seed: state.seed,
    trunkX,
    trunkZ,
    trunkRadius: opts.trunkRadius ?? 0.34,
    hasTrunk: opts.hasTrunk !== false
  });
  const initY = floorFn(behavior.x, behavior.z, park.total);
  sqNode.position.set(behavior.x, initY, behavior.z);
  const ground = footShade(park, state, chunk, parent, 0.24, 0.18, id, floorFn);
  const pos = new T.Vector3(behavior.x, initY + 0.22, behavior.z);
  registerActor(park, state, chunk, 'squirrels', {
    id,
    speciesKey: 'squirrel',
    node: sqNode,
    pos,
    behavior
  });

  const ctx = {
    node: sqNode,
    tail,
    acornMesh,
    ground,
    pos,
    behavior,
    floorFn,
    regional: chunk.kind === 'regional',
    activityBias: opts.activityBias || 'forage',
    seedPhase: (behavior.seed & 255) * 0.025,
    lastGx: -999999.0,
    lastGz: -999999.0,
    cachedY: initY
  };
  chunk.updaters.push((t, dt) => stepSquirrel(ctx, park, t, dt));
  chunk.resetters.push(newSeed => {
    resetSquirrelState(behavior, newSeed);
    ctx.lastGx = -999999.0;
  });
}

function woodlandFox(park, state, chunk, parent, id, baseX, baseZ, opts = {}) {
  const lowQ = park.quality === 1;
  const fine = !lowQ;
  const floorFn = opts.floorFn || sanctuaryGroundY;
  const foxNode = node(parent);
  foxNode.name = 'WoodlandFox-' + id;

  const coat = '#d6622b', chest = '#fff4e2', dark = '#352824';
  const b = new Batch(hashSeed(state.seed, 'foxbody', id));
  b.ell(-0.04, 0.44, 0, 0.42, 0.17, 0.15, coat, undefined, 0, fine);
  b.ell(0.24, 0.43, 0, 0.16, 0.15, 0.14, chest);
  b.ell(-0.28, 0.45, 0, 0.18, 0.16, 0.15, coat);
  noOccMesh(b, foxNode, park.mat, false);

  const head = node(foxNode, 0.36, 0.56, 0);
  const hb = new Batch(hashSeed(state.seed, 'foxhead', id));
  hb.ell(0, 0, 0, 0.14, 0.115, 0.115, coat, undefined, 0, fine);
  hb.ell(0.14, -0.025, 0, 0.115, 0.065, 0.065, coat, [0, 0, -0.14]);
  hb.ell(0.12, -0.045, 0, 0.095, 0.045, 0.068, chest);
  hb.ell(0.24, -0.025, 0, 0.028, 0.024, 0.028, dark);
  for (const s of [-1, 1]) {
    hb.ell(-0.02, 0.12, s * 0.082, 0.036, 0.095, 0.044, coat, [s * 0.18, 0, -0.12]);
    hb.ell(-0.03, 0.175, s * 0.092, 0.024, 0.042, 0.030, dark, [s * 0.18, 0, -0.12]);
    hb.ell(0.08, 0.025, s * 0.075, 0.016, 0.018, 0.014, dark);
  }
  noOccMesh(hb, head, park.mat, false);

  const tail = node(foxNode, -0.40, 0.44, 0);
  const tb = new Batch(hashSeed(state.seed, 'foxtail', id));
  tb.ell(-0.22, -0.02, 0, 0.24, 0.10, 0.10, coat, [0, 0, 0.18], 0, fine);
  tb.ell(-0.42, 0.02, 0, 0.12, 0.075, 0.075, chest, [0, 0, 0.22]);
  noOccMesh(tb, tail, park.mat, false);

  const legs = [];
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const leg = node(foxNode, end * 0.24 - 0.02, 0.36, side * 0.092);
      const lb = new Batch();
      lb.branch([0, 0, 0], [0, -0.22, 0], 0.048, 0.032, coat, 5);
      lb.branch([0, -0.22, 0], [0, -0.36, 0], 0.032, 0.022, dark, 5);
      noOccMesh(lb, leg, park.mat, false);
      legs.push({ leg, phase: end === side ? 0 : Math.PI });
    }
  }

  const behavior = createFoxState({ id, seed: state.seed, baseX, baseZ });
  const initY = floorFn(baseX, baseZ, park.total);
  foxNode.position.set(baseX, initY, baseZ);
  const ground = footShade(park, state, chunk, parent, 0.52, 0.34, id, floorFn);
  const pos = new T.Vector3(baseX, initY + 0.58, baseZ);
  registerActor(park, state, chunk, 'foxes', {
    id,
    speciesKey: 'fox',
    node: foxNode,
    pos,
    behavior
  });

  const ctx = {
    node: foxNode,
    head,
    tail,
    legs,
    ground,
    pos,
    behavior,
    floorFn,
    regional: chunk.kind === 'regional',
    activityBias: opts.activityBias || 'patrol',
    seedPhase: (behavior.seed & 255) * 0.025,
    lastGx: -999999.0,
    lastGz: -999999.0,
    cachedY: initY
  };
  chunk.updaters.push((t, dt) => stepFox(ctx, park, t, dt));
  chunk.resetters.push(newSeed => {
    resetFoxState(behavior, newSeed);
    ctx.lastGx = -999999.0;
  });
}

function rabbit(park, state, chunk, parent, x0, s0, opts = {}) {
  const isSnow = !!opts.snow;
  const bunny = node(parent);
  const actorId = opts.id || ((isSnow ? 'snow_rabbit_' : 'rabbit_') + Math.round(s0) + '_' + Math.round(x0 * 10));
  bunny.name = isSnow ? ('SnowRabbit-' + actorId) : ('WoodlandRabbit-' + actorId);

  const b = new Batch(isSnow ? (980 + (opts.seedIdx || 0) * 17) : (520 + Math.abs(Math.round(s0 * 7))));
  const body = isSnow ? '#f6fbff' : '#f6eace';
  const belly = isSnow ? '#e4eff7' : cream;
  b.ell(0, 0.243, 0, 0.375, 0.265, 0.214, body, [0, 0, 0.19], 0, park.quality !== 1);
  b.ell(0.272, 0.416, 0, 0.221, 0.214, 0.193, isSnow ? body : cream, undefined, 0, park.quality !== 1);
  b.ell(-0.34, 0.289, 0, 0.12, 0.131, 0.126, isSnow ? body : cream);
  b.ell(0.48, 0.382, 0, 0.029, 0.027, 0.044, isSnow ? '#c7898c' : '#b4635d');
  for (const side of [-1, 1]) {
    b.ell(0.214, 0.677, side * 0.089, 0.073, 0.258, 0.069, body, [0.13 * side, 0, 0.29]);
    if (isSnow) {
      b.ell(0.185, 0.875, side * 0.102, 0.046, 0.075, 0.044, '#8e9ba6', [0.13 * side, 0, 0.29]);
    } else {
      b.ell(0.245, 0.675, side * 0.098, 0.044, 0.207, 0.054, '#edb5a3', [0.13 * side, 0, 0.29]);
    }
    b.ell(0.372, 0.439, side * 0.154, 0.029, 0.039, 0.029, black);
    b.ell(0.242, 0.073, side * 0.107, 0.12, 0.081, 0.062, belly);
    b.ell(-0.213, 0.115, side * 0.163, 0.17, 0.125, 0.097, isSnow ? belly : body);
  }
  noOccMesh(b, bunny, park.mat, false);

  const floorFn = opts.floorFn || sanctuaryGroundY;
  const ground = footShade(park, state, chunk, parent, 0.53, 0.38, actorId, floorFn);
  const initY = floorFn(x0, -s0, park.total);
  bunny.position.set(x0, initY, -s0);
  const rabState = { joyUntil: -1, pos: new T.Vector3(x0, initY + 0.4, -s0) };
  const record = registerActor(park, state, chunk, 'rabbits', {
    id: actorId,
    speciesKey: 'rabbit',
    node: bunny,
    pos: rabState.pos,
    state: rabState
  });

  const hitObj = { action: { type: 'rabbit', state: rabState, title: isSnow ? '轻唤雪山雪兔' : '轻唤小白兔' }, point: rabState.pos, r: isSnow ? 0.85 : 0.78 };
  registerHitbox(park, state, chunk, hitObj, chunk.hitOwnerList, 'rabbit', record.id);

  const rng = createSeededRng(hashSeed(state.seed, 'rabbit', actorId));
  const rabCtx = {
    x0, s0, bunny, ground, state: rabState, floorFn,
    phaseOff: rng.range(0, 8),
    angleOff: rng.range(0, TAU),
    lastRx: -999999.0, lastRs: -999999.0, cachedRabY: initY
  };
  chunk.updaters.push((t,dt) => stepRabbit(rabCtx, park, t,dt));
  chunk.resetters.push(newSeed => {
    const rr = createSeededRng(hashSeed(newSeed, 'rabbit', actorId));
    rabCtx.phaseOff = rr.range(0, 8);
    rabCtx.heading=undefined;
    rabCtx.angleOff = rr.range(0, TAU);
    rabState.joyUntil = -1;
    rabCtx.lastRx = -999999.0;
  });
}

function butterfly(park, state, chunk, parent, x, z, seed, opts = {}) {
  const insect = node(parent);
  const actorId = opts.id || ('butterfly_' + seed);
  insect.name = opts.name || ('Butterfly-' + actorId);
  const paletteIdx = opts.sakura ? (seed % 2 === 0 ? 2 : 3) : (seed % 2 === 0 ? 0 : 1);
  const wings = [];
  for (const side of [-1, 1]) {
    const limb = node(insect);
    const key = 'bfWing_' + paletteIdx + (side < 0 ? 'L' : 'R');
    sharedMesh(state, chunk, key, () => buildButterflyWingGeo(side, paletteIdx), limb, park.mat, { warmOnce: true });
    wings.push(limb);
  }
  const floorFn = opts.floorFn || terrain;
  const rng = createSeededRng(hashSeed(state.seed, 'butterfly', actorId));
  const homeBaseY = opts.homeBaseY ?? (0.91 + floorFn(x, z, park.total));
  insect.position.set(x, homeBaseY, z);
  const bfCtx = {
    x, z, seed: rng.range(0, TAU * 4), insect, wings, followBlend: 0.0,overWater:!!opts.sakura,
    homeBaseY,
    floorFn
  };
  registerActor(park, state, chunk, 'butterflies', {
    id: actorId,
    speciesKey: 'butterfly',
    node: insect,
    pos: insect.position
  });
  chunk.updaters.push((t, dt) => stepButterfly(bfCtx, park, t, dt));
  chunk.resetters.push(newSeed => {
    const rr = createSeededRng(hashSeed(newSeed, 'butterfly', actorId));
    bfCtx.seed = rr.range(0, TAU * 4);
    bfCtx.followBlend = 0;
    bfCtx.flapPhase=0;bfCtx.heading=undefined;bfCtx.bloom=null;
  });
}

function birds(park, state, chunk, parent, k, maxCount) {
  const count = clamp(maxCount, 0, 3);
  for (let i = 0; i < count; i++) {
    const bird = node(parent);
    const actorId = 'bird_k' + k + '_' + i;
    bird.name = 'WoodlandBird-' + actorId;
    const wings = [];
    for (const side of [-1, 1]) {
      const group = node(bird);
      const key = side < 0 ? 'birdWingL' : 'birdWingR';
      sharedMesh(state, chunk, key, () => buildBirdWingGeo(side), group, park.mat, { warmOnce: true });
      wings.push(group);
    }
    const compState = { slot: -1, blend: 0 };
    const pos = new T.Vector3(0, 10 + i * 0.68, -k * 40 - 22 + i * 2.2);
    bird.position.copy(pos);
    registerActor(park, state, chunk, 'birds', {
      id: actorId,
      speciesKey: 'bird',
      node: bird,
      pos,
      k,
      compState
    });
    const rng = createSeededRng(hashSeed(state.seed, 'bird', actorId));
    const bCtx = { i, baseZ: -k * 40 - 22 + i * 2.2, seedPhase: rng.range(0, TAU), bird, wings, compState, pos };
    chunk.updaters.push((t, dt) => stepBird(bCtx, park, t, dt));
    chunk.resetters.push(newSeed => {
      const rr = createSeededRng(hashSeed(newSeed, 'bird', actorId));
      bCtx.seedPhase = rr.range(0, TAU);
      bCtx.flapPhase=0;
      compState.slot = -1;
      compState.blend = 0;
    });
  }
}

function cliffValleyFlock(park, state, chunk, parent, maxCount) {
  const baseY = terrain(37.0, sanctuaryZ(-92), park.total) + 7.2;
  const count = clamp(maxCount, 0, 6);
  for (let i = 0; i < count; i++) {
    const bird = node(parent);
    const actorId = 'cliff_bird_' + i;
    bird.name = 'CliffValleyBird-' + i;
    const wings = [];
    const variant = i % 2;
    for (const side of [-1, 1]) {
      const wing = node(bird);
      const key = 'cliffWing_' + variant + (side < 0 ? 'L' : 'R');
      sharedMesh(state, chunk, key, () => buildCliffWingGeo(side, variant), wing, park.mat, { warmOnce: true });
      wings.push(wing);
    }
    const compState = { slot: -1, blend: 0 };
    const pos = new T.Vector3(51.5, baseY, sanctuaryZ(-92));
    bird.position.copy(pos);
    registerActor(park, state, chunk, 'birds', {
      id: actorId,
      speciesKey: 'bird',
      node: bird,
      pos,
      cliffFlock: true,
      compState
    });
    const rng = createSeededRng(hashSeed(state.seed, 'cliffBird', i));
    const cbCtx = {
      i,
      phaseOff: i * 0.65 + rng.range(0, 0.8),
      zOff: (i - 2.5) * 0.9,
      yBase: baseY - 0.9 + (i % 3) * 1.1,
      bird,
      wings,
      compState,
      pos
    };
    chunk.updaters.push((t, dt) => stepCliffBird(cbCtx, park, t, dt));
    chunk.resetters.push(newSeed => {
      const rr = createSeededRng(hashSeed(newSeed, 'cliffBird', i));
      cbCtx.phaseOff = i * 0.65 + rr.range(0, 0.8);
      cbCtx.flapPhase=0;
      compState.slot = -1;
      compState.blend = 0;
    });
  }
}

export function createSkyCranes(park, parent) {
  const root = node(parent);
  root.name = 'SkyPlatformCranes';
  const cranes = [];
  const white = '#fbfdf8', tip = '#272e35', crest = '#cf4638', beak = '#d8a048';
  for (let i = 0; i < 2; i++) {
    const crane = node(root);
    crane.name = 'SkyCrane-' + i;
    const b = new Batch(880 + i * 17);
    b.ell(0, 0, 0, 0.46, 0.14, 0.16, white, undefined, 0, true);
    b.branch([0.38, 0.03, 0], [0.92, 0.14, 0], 0.065, 0.040, white, 6);
    b.ell(0.96, 0.16, 0, 0.09, 0.07, 0.065, white, undefined, 0, true);
    b.ell(0.98, 0.21, 0, 0.045, 0.028, 0.040, crest);
    b.branch([1.02, 0.15, 0], [1.24, 0.12, 0], 0.028, 0.006, beak, 5);
    for (const side of [-1, 1]) b.branch([-0.38, -0.04, side * 0.05], [-0.92, -0.09, side * 0.08], 0.018, 0.012, tip, 4);
    noOccMesh(b, crane, park.mat, false);
    const wings = [];
    for (const side of [-1, 1]) {
      const wing = node(crane, 0.05, 0.04, side * 0.12);
      const wb = new Batch(890 + i * 7 + (side > 0 ? 1 : 0));
      wb.tri([-0.24, 0, 0], [0.28, 0, 0], [0.04, 0.09, side * 0.78], white);
      wb.tri([0.28, 0, 0], [0.04, 0.09, side * 0.78], [-0.18, 0.03, side * 1.38], tip);
      wb.tri([-0.24, 0, 0], [0.04, 0.09, side * 0.78], [-0.26, 0.02, side * 0.92], white);
      const wm = noOccMesh(wb, wing, park.mat, false);
      wings.push(wing);
    }
    cranes.push({ node: crane, wings, pos: new T.Vector3(), idx: i, compState: { slot: -1, blend: 0 } });
  }
  const state = {
    root,
    cranes,
    passStart: -99,
    passDur: 14,
    activeSky: null,
    triggerPass(skyId, now) {
      state.activeSky = skyId;
      state.passStart = now;
    },
    update(t, dt) {
      const wMode = park._wildlifeMode || 'full';
      const sky = park.skyPlace || (park.flight?.active && park.y > 20 ? 'skyisland' : null);
      root.visible = wMode !== 'off' && !!sky && !park.indoor;
      if (!root.visible) return;
      const now = park.elapsed || t;
      const seedOff = (park._obsSeedPhase || 0);
      const isBridge = sky === 'skybridge';
      const anchorX = isBridge ? 29.5 : 4.5;
      const anchorY = isBridge ? 41.8 : 30.4;
      const anchorZ = sanctuaryZ(isBridge ? -73 : -48.5);
      const spanX = isBridge ? 11.5 : 11.0;
      const spanZ = isBridge ? 7.5 : 7.2;
      const inPass = now >= state.passStart && now < state.passStart + state.passDur;
      for (let i = 0; i < cranes.length; i++) {
        const c = cranes[i];
        let x, y, z, dx, dz;
        if (inPass) {
          const u = clamp((now - state.passStart) / state.passDur, 0, 1);
          const sweep = (u - 0.5) * 2;
          x = anchorX + sweep * spanX - i * 1.9;
          z = anchorZ + Math.sin(u * Math.PI) * 3.2 - i * 1.6;
          y = anchorY + Math.sin(u * Math.PI) * 1.8 + i * 0.65;
          dx = spanX * 2;
          dz = Math.cos(u * Math.PI) * Math.PI * 3.2;
        } else {
          const a = (park.soft ? 0 : t * 0.28) + seedOff * 0.35 - i * 0.28;
          x = anchorX + Math.sin(a) * spanX;
          z = anchorZ + Math.cos(a) * spanZ;
          y = anchorY + Math.sin(a * 2) * 0.95 + i * 0.58;
          dx = Math.cos(a) * spanX;
          dz = -Math.sin(a) * spanZ;
        }
        let rotY = Math.atan2(-dz, dx);
        const comp = computeCompanionSlot(park, x, y, z, c.compState, dt);
        if (comp) {
          x = x + (comp.x - x) * comp.blend;
          y = y + (comp.y - y) * comp.blend;
          z = z + (comp.z - z) * comp.blend;
          if (comp.blend > 0.35) rotY = -comp.yaw + Math.PI * 0.5;
        }
        c.node.position.set(x, y, z);
        c.node.rotation.y = rotY;
        c.node.rotation.z = park.soft ? 0 : clamp(-Math.sin(t * 0.5 + i) * 0.12, -0.18, 0.18);
        c.pos.set(x, y, z);
        const glide = park.soft ? 0.08 : (0.10 + 0.36 * Math.pow(Math.max(0, Math.sin(t * 0.45 + i)), 2) * Math.sin(t * 4.2 + i * 1.4));
        c.wings[0].rotation.x = glide;
        c.wings[1].rotation.x = -glide;
      }
    },
    isVisibleInCamera(camera) {
      if (!root.visible || !isAttachedToScene(root, park.scene)) return null;
      for (const c of cranes) {
        if (isPointVisibleInCamera(camera, c.pos.x, c.pos.y, c.pos.z, { maxDist: 48, marginX: 0.92, marginY: 0.90 })) {
          return c;
        }
      }
      return null;
    }
  };
  return state;
}

function buildAirMotes(park, parent, k, fire) {
  const autumn = park.season === 3, snow = park.season === 4, spring = park.season === 1;
  const n = park.quality === 1 ? 38 : snow ? 165 : fire ? 94 : spring ? 68 : autumn ? 72 : 55;
  const gen = random(hashSeed(park._ecologySeed ?? DEFAULT_ECOLOGY_SEED, 'air', k));
  const positions = new Float32Array(n * 3);
  const seeds = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    positions.set([gen() * 32, gen() * 10, gen() * 40], i * 3);
    seeds.set([gen() * TAU, (gen() - 0.5) * 2.4, gen()], i * 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seeds, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: fire ? T.AdditiveBlending : T.NormalBlending,
    uniforms: {
      clock: park.time,
      tile: { value: k * 40 },
      fire: { value: fire ? 1 : 0 },
      season: { value: park.season },
      uTraveler: park.travelerPos,
      fall: { value: snow ? 0.92 : autumn ? 0.64 : spring ? 0.46 : 0.48 },
      size: { value: fire ? 75 : snow ? 56 : autumn ? 85 : spring ? 88 : 48 },
      breeze: park.atmo?.windGain || {value:1},
      color: { value: rgb(fire ? '#ffef8a' : snow ? '#edf7ff' : autumn ? '#efa032' : spring ? '#ffc4d8' : '#f9edab') }
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float clock,tile,fire,season,fall,size,breeze;
      uniform vec3 uTraveler;
      varying float alpha,vRot,vFlip,vTint;
      void main(){
        vec3 p=position;
        p.x-=16.;
        p.z=-tile-p.z;
        float swayAmp=fire>.5?.82:(season<1.5||season>2.5&&season<3.5)?1.45:1.15;
        p.x+=(.62+.38*breeze)*swayAmp*sin(p.z*.6+clock*.46+aSeed.x)+.28*cos(p.y+clock*1.1+aSeed.x);
        p.z+=.22*sin(clock*.72+aSeed.x*2.1);
        p.y=mix(mod(p.y-clock*fall,10.)-.44,1.8+p.y*.24+sin(clock*1.2+p.z+aSeed.x)*.65,fire);
        if(fire>.5){
          vec2 toMe=uTraveler.xz-p.xz;
          float d=length(toMe);
          float pull=(1.-smoothstep(1.6,6.2,d))*smoothstep(.6,1.8,d);
          p.xz+=toMe*.37*pull+vec2(-toMe.y,toMe.x)*(.16*pull*sin(clock*.95+aSeed.x));
          p.y+=sin(clock*1.8+aSeed.x)*pull*.24;
        }
        if((abs(p.x+12.)<5.4 && abs(p.z+33.)<5.71) || (abs(p.x-15.)<5.4&&abs(p.z+63.)<5.71))p.y+=10.;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float pulse=fire>.5?(.55+.45*sin(clock*(1.6+abs(aSeed.y))+aSeed.x*3.)):(.78+.22*sin(clock*1.4+aSeed.x*2.));
        alpha=(1.-smoothstep(16.,42.,-eye.z))*pulse*smoothstep(.33,2.1,-eye.z);
        vRot=aSeed.x+clock*aSeed.y*.85;
        vFlip=cos(clock*(1.15+abs(aSeed.y)*.5)+aSeed.x*2.);
        vTint=aSeed.z;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size/max(1.,-eye.z),1.5,24.);
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float fire,season;
      varying float alpha,vRot,vFlip,vTint;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float c=cos(vRot),s=sin(vRot);
        vec2 ruv=vec2(c*uv.x-s*uv.y,s*uv.x+c*uv.y);
        float strength=0.;
        vec3 col=color;
        if(fire>.5){
          float d=length(uv)*2.;
          float core=exp(-d*d*7.5);
          float halo=pow(max(0.,1.-d),1.85)*.62;
          strength=core+halo;
          col=mix(vec3(.92,.82,.30),vec3(1.,.98,.78),core);
        }else if(season>3.5){
          float d=length(ruv)*2.;
          float ang=atan(ruv.y,ruv.x);
          float arms=.5+.5*cos(ang*6.);
          float star=1.-smoothstep(.34,.92,d/(0.58+0.42*pow(arms,1.8)));
          float center=1.-smoothstep(.15,.46,d);
          strength=clamp(max(star*.86,center),0.,1.);
          col=mix(vec3(.84,.93,1.),vec3(1.,1.,1.),center*.7+vTint*.2);
        }else if(season<1.5){
          vec2 p=ruv;
          p.y/=mix(.48,1.,abs(vFlip));
          float notch=smoothstep(.14,.32,p.y)*exp(-p.x*p.x*55.)*.11;
          float d=length(vec2(p.x*1.58,p.y*1.12))+notch;
          strength=1.-smoothstep(.30,.48,d);
          vec3 blush=mix(vec3(1.,.74,.84),vec3(1.,.93,.96),vTint);
          col=mix(vec3(.98,.64,.77),blush,smoothstep(-.25,.25,p.y));
        }else if(season>2.5){
          vec2 p=ruv;
          p.y/=mix(.44,1.,abs(vFlip));
          float w=max(.04,.34-abs(p.y)*.72);
          float d=max(abs(p.y)/.44,abs(p.x)/w);
          strength=1.-smoothstep(.76,1.02,d);
          vec3 leafA=vec3(.86,.34,.18),leafB=vec3(.95,.62,.20),leafC=vec3(.96,.82,.30);
          col=vTint<.5?mix(leafA,leafB,vTint*2.):mix(leafB,leafC,(vTint-.5)*2.);
          col*=.92+.14*(1.-abs(p.x)/max(w,.05));
        }else{
          float d=length(uv)*2.;
          strength=1.-smoothstep(.28,1.,d);
          col=mix(color,vec3(1.,.98,.86),.35*(1.-d));
        }
        if(strength*alpha<.01)discard;
        gl_FragColor=vec4(col,strength*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const motes = new T.Points(geometry, material);
  motes.userData.ownMaterial = true;
  motes.userData.noOcclude = true;
  motes.frustumCulled = false;
  parent.add(motes);
  return motes;
}

function lakeLife(park, state, chunk, parent, swanMax, koiMax) {
  const swanCount = clamp(swanMax, 0, 2);
  for (let i = 0; i < swanCount; i++) {
    const swan = node(parent);
    const actorId = 'swan_' + i;
    swan.name = 'LakeSwan-' + i;
    const b = new Batch(810 + i * 19);
    const white = park.light === 4 ? '#d5e6f5' : '#fbfcf8';
    const wing = '#e9f0ec';
    b.ell(0, 0.16, 0, 0.38, 0.21, 0.24, white, undefined, 0, park.quality !== 1);
    b.ell(-0.06, 0.24, 0.18, 0.26, 0.13, 0.09, wing, [0.15, 0.22, 0.1]);
    b.ell(-0.06, 0.24, -0.18, 0.26, 0.13, 0.09, wing, [-0.15, -0.22, 0.1]);
    b.ell(-0.36, 0.24, 0, 0.12, 0.08, 0.09, white, [0, 0, 0.35]);
    b.branch([0.28, 0.22, 0], [0.42, 0.56, 0], 0.078, 0.055, white, 7);
    b.branch([0.42, 0.56, 0], [0.54, 0.64, 0], 0.055, 0.048, white, 7);
    b.ell(0.58, 0.62, 0, 0.085, 0.075, 0.07, white, undefined, 0, park.quality !== 1);
    b.branch([0.64, 0.60, 0], [0.76, 0.56, 0], 0.036, 0.012, '#eb8e34', 5);
    noOccMesh(b, swan, park.mat, false);

    const wakeGeo = acquireGeo(state, chunk, 'swanWakeGeo', () => new T.RingGeometry(0.42, 0.54, 20));
    const wakeMatKey = park.light === 4 ? 'swanWakeMatNight' : 'swanWakeMatDay';
    const wakeMat = acquireMat(state, chunk, wakeMatKey, () => new T.MeshBasicMaterial({
      color: park.light === 4 ? '#9ec4dc' : '#eefaf7',
      transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide
    }));
    const wake = new T.Mesh(wakeGeo, wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.y = 0.04;
    wake.userData.shared = true;
    wake.userData.ownMaterial = false;
    wake.userData.noOcclude = true;
    swan.add(wake);

    const rng = createSeededRng(hashSeed(state.seed, 'swan', i));
    const pos = new T.Vector3(-28.5, lakeY + 0.3, -55);
    swan.position.set(-28.5, lakeY + 0.02, -55);
    registerActor(park, state, chunk, 'swans', { id: actorId, speciesKey: 'swan', node: swan, pos });
    const swCtx = { i, swan, wake, pos, seedPhase: rng.range(0, TAU) };
    chunk.updaters.push(t => stepSwan(swCtx, park, t));
    chunk.resetters.push(newSeed => {
      swCtx.seedPhase = createSeededRng(hashSeed(newSeed, 'swan', i)).range(0, TAU);
    });
  }

  const koiColors = ['#f26a3d', '#ffc247', '#f7f4ee', '#e8523a', '#ff9a42'];
  const koiCount = clamp(koiMax, 0, 5);
  for (let i = 0; i < koiCount; i++) {
    const fish = node(parent);
    const actorId = 'lake_koi_' + i;
    fish.name = 'LakeKoi-' + i;
    const c = koiColors[i % koiColors.length];
    const b = new Batch(860 + i * 11);
    b.ell(0, 0, 0, 0.22, 0.06, 0.085, c);
    b.ell(0.07, 0.01, 0, 0.10, 0.055, 0.075, i % 2 ? '#fff6ea' : '#d93f2b');
    noOccMesh(b, fish, park.mat, false);
    const tail = node(fish, -0.20, 0, 0);
    sharedMesh(state, chunk, 'koiTail_' + (i % koiColors.length), () => buildKoiTailGeo(c, 870 + i), tail, park.mat);
    const pos = new T.Vector3(-21.5 - i * 0.9, lakeY - 0.05, -55);
    fish.position.set(-21.5 - i * 0.9, lakeY - 0.08, -55);
    registerActor(park, state, chunk, 'koi', { id: actorId, speciesKey: 'koi', node: fish, pos });
    const rng = createSeededRng(hashSeed(state.seed, 'lakeKoi', i));
    const koCtx = {
      i, r: 1.8 + i * 0.75, cx: -21.5 - i * 0.9, cz: -55 + (i % 2 ? 2.4 : -2.4),
      rate: 0.38 + i * 0.05, phase: i * 1.4 + rng.range(0, TAU), fish, tail, pos
    };
    chunk.updaters.push(t => stepKoi(koCtx, park, t));
    chunk.resetters.push(newSeed => {
      koCtx.phase = i * 1.4 + createSeededRng(hashSeed(newSeed, 'lakeKoi', i)).range(0, TAU);
    });
  }
}

// =========================================================================
// Tile Wildlife Population (k >= 0) — Cabin-Edge Deer, Porch Chickadees,
// Trunk Squirrels, Woodland Fox + All Existing Tile Wildlife!
// =========================================================================

function captureTileTrunkCandidates(park, k) {
  const candidates = [];
  const blocks = park.building?.blocks;
  if (Array.isArray(blocks)) {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b || b.depth) continue;
      // Real planted trees (r=0.53) and background pines (r=0.35)
      if (Math.abs(b.r - 0.53) < 0.02 || Math.abs(b.r - 0.35) < 0.02) {
        if (clearOfWalls(b.x, b.z, park.total)) {
          candidates.push({ x: b.x, z: b.z, trunkRadius: b.r > 0.45 ? 0.36 : 0.28, isPlanted: b.r > 0.45 });
        }
      }
    }
  }
  return candidates;
}

function pickTrunkNear(candidates, targetX, targetZ, minDist = 0, maxDist = 24) {
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const d = Math.hypot(c.x - targetX, c.z - targetZ);
    if (d < minDist || d > maxDist) continue;
    const score = d - (c.isPlanted ? 1.5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

function buildCabinPorchPerches(park, side) {
  const hut = dwellings.hut;
  const snow = park.season === 4;
  const frontRailY = hut.y + (snow ? 1.119 : 1.055);
  const sideRailY = hut.y + 0.975;
  const frontZ = hut.z + 6.03;
  if (side === 'east') {
    const tx = track(29) - 2.67;
    const tz = -29.57;
    const signTopY = terrain(tx, tz, park.total) + 1.79;
    const branchY = terrain(-5.2, -31.8, park.total) + 3.05;
    return [
      { x: hut.x + 2.9, y: frontRailY, z: frontZ, yaw: 0.45, kind: 'railing' },
      { x: hut.x + 4.0, y: frontRailY, z: frontZ, yaw: 0.95, kind: 'railing' },
      { x: hut.x + 4.68, y: sideRailY, z: hut.z + 5.1, yaw: 1.55, kind: 'railing' },
      { x: tx, y: signTopY, z: tz, yaw: -1.1, kind: 'post' },
      { x: -5.2, y: branchY, z: -31.8, yaw: 2.35, kind: 'branch' }
    ];
  }
  const branchY = terrain(-19.4, -29.6, park.total) + 3.1;
  return [
    { x: hut.x - 3.0, y: frontRailY, z: frontZ, yaw: -0.45, kind: 'railing' },
    { x: hut.x - 1.9, y: frontRailY, z: frontZ, yaw: -0.85, kind: 'railing' },
    { x: hut.x - 4.68, y: sideRailY, z: hut.z + 5.1, yaw: -1.55, kind: 'railing' },
    { x: -19.4, y: branchY, z: -29.6, yaw: 0.65, kind: 'branch' }
  ];
}

function populateTileWildlife(park, state, chunk) {
  const k = chunk.k;
  const parent = chunk.group;
  const weather = resolveWeatherKey(park.weatherChoice || 0, park.season || 1);
  const timeOfDay = resolveTimeOfDayKey(park.light || 2);
  const env = {
    season: park.season || 1,
    timeOfDay,
    weather,
    regionKey: 'valley',
    quality: park.quality || 0,
    wildlifeMode: state.wildlifeMode
  };

  // Dusk/night fireflies (controlled by wildlifeMode; snow/petals are non-wildlife atmosphere handled outside chunk)
  const isFire = park.light > 2 && park.season !== 4;
  if (k >= -1 && isFire) {
    const ffEval = evaluateSpeciesEcology('firefly', env);
    if (ffEval.enabled) {
      const motes = buildAirMotes(park, parent, k, true);
      registerActor(park, state, chunk, 'fireflies', {
        id: 'firefly_tile_' + k,
        speciesKey: 'firefly',
        node: motes,
        cx: track(Math.max(0, k * 40 + 20)),
        cz: -(k * 40 + 20)
      });
    }
  }
  if (k < 0) return;

  const deerEval = evaluateSpeciesEcology('deer', env);
  const chickEval = evaluateSpeciesEcology('chickadee', env);
  const sqEval = evaluateSpeciesEcology('squirrel', env);
  const birdEval = evaluateSpeciesEcology('bird', env);
  const bfEval = evaluateSpeciesEcology('butterfly', {...env,weather:'clear'});
  const rabEval = evaluateSpeciesEcology('rabbit', env);
  const foxEval = evaluateSpeciesEcology('fox', env);
  const swanEval = evaluateSpeciesEcology('swan', env);
  const koiEval = evaluateSpeciesEcology('koi', env);

  // 1. Circling birds & cliff valley flock (shared pre-warmed wing geometries!)
  if (park.light < 4 && k % 2 === 0 && birdEval.enabled) {
    const bCap = state.wildlifeMode === 'reduced' ? 2 : 3;
    birds(park, state, chunk, parent, k, Math.min(bCap, birdEval.maxCount));
  }
  if (k === Math.floor(-sanctuaryZ(-92) / tileLength) && birdEval.enabled) {
    const cfCap = park.quality === 1 ? 3 : state.wildlifeMode === 'reduced' ? 4 : 6;
    cliffValleyFlock(park, state, chunk, parent, cfCap);
  }

  // 2. Butterflies (preserving total >= 25 milestone, disabled in rain/snow/night)
  if (park.total >= 25 && park.season !== 4 && park.light < 4 && bfEval.enabled) {
    const bfCount = park.quality === 1 ? 1 : state.wildlifeMode === 'reduced' ? 2 : 3;
    for (let i = 0; i < bfCount; i++) {
      const s = k * 40 + 6 + i * 4.6;
      butterfly(park, state, chunk, parent, track(s) + (i % 2 === 0 ? -2.55 : 2.57), -s, k * 17 + i * 9, {
        id: 'bf_k' + k + '_' + i
      });
    }
  }

  // 3. Woodland rabbits
  if ((k === 0 || k % 3 === 0) && rabEval.enabled) {
    rabbit(park, state, chunk, parent, track(k * 40 + 10) - 2.3, k * 40 + 10, {
      id: 'rabbit_k' + k
    });
  }

  // 4. Key v1.31 Scene: Cabin-Edge Deer outside hut (-12, 1.51, -34) — politely yields to traveler & cat!
  if (k === 0 && deerEval.enabled) {
    deer(park, state, chunk, parent, 2, -7.6, 24.2, {
      id: 'deer_cabin_edge',
      name: 'CabinEdgeDeer',
      cabinEdge: true,
      size: 0.86,
      waterX: -7.6,
      waterZ: -20.5,
      activityBias: deerEval.activityBias
    });
  }

  // 5. Existing Clearing Drinking Deer (total >= 50, k === 0)
  if (park.total >= 50 && k === 0 && deerEval.enabled && state.wildlifeMode !== 'reduced') {
    deer(park, state, chunk, parent, 1, 6.4, 24.8, {
      id: 'deer_clearing',
      clearingDrink: true,
      startX: 8.8,
      startS: 27.2,
      waterX: 5.4,
      waterZ: -21.4,
      waterY: streamY,
      noHit: true,
      activityBias: deerEval.activityBias
    });
  }

  // 6. Existing Meadow Deer Herd (total >= 200 milestone, k === 1)
  if (park.total >= 200 && k === 1 && deerEval.enabled) {
    deer(park, state, chunk, parent, 0, 6.21, 43, {
      id: 'deer_0',
      waterX: 3.5,
      waterZ: -42.2,
      activityBias: deerEval.activityBias
    });
    if (deerEval.maxCount >= 2) {
      deer(park, state, chunk, parent, 1, 10.4, 44.5, {
        id: 'deer_1',
        activityBias: deerEval.activityBias
      });
    }
    if (deerEval.maxCount >= 3 && state.wildlifeMode === 'full') {
      deer(park, state, chunk, parent, 2, 8.5, 41.4, {
        id: 'deer_2',
        activityBias: deerEval.activityBias
      });
    }
  }

  // 7. Key v1.31 Chickadees/Songbirds perching on cabin porch railings, posts & branches!
  if (k === 0 && chickEval.enabled) {
    chickadee(park, state, chunk, parent, 'chickadee_porch_east', buildCabinPorchPerches(park, 'east'), {
      startIndex: 0,
      allowIndoor: true,
      activityBias: chickEval.activityBias
    });
    if (chickEval.maxCount >= 2 && state.wildlifeMode === 'full') {
      chickadee(park, state, chunk, parent, 'chickadee_porch_west', buildCabinPorchPerches(park, 'west'), {
        startIndex: 0,
        allowIndoor: true,
        activityBias: chickEval.activityBias
      });
    }
    if (park.total >= 50 && chickEval.maxCount >= 3 && state.wildlifeMode === 'full') {
      const bx1 = track(15) + 1.68;
      const bx2 = track(18) - 1.68;
      const lx = -3.62, lz = -5.23;
      const bridgePerches = [
        { x: bx1, y: deckY(15) + 1.15, z: -15, yaw: -0.6, kind: 'post' },
        { x: bx2, y: deckY(18) + 1.15, z: -18, yaw: 0.7, kind: 'post' },
        { x: lx + 0.22, y: terrain(lx, lz, park.total) + 2.57, z: lz, yaw: 0.2, kind: 'post' }
      ];
      chickadee(park, state, chunk, parent, 'chickadee_bridge_post', bridgePerches, {
        startIndex: 0,
        activityBias: chickEval.activityBias
      });
    }
  } else if (k === 1 && chickEval.enabled && state.wildlifeMode === 'full' && park.quality !== 1) {
    const px = park.total >= 365 ? -8.1 : (track(43) - 2.45);
    const pz = park.total >= 365 ? -52.71 : -43;
    const py = park.total >= 365 ? 1.30 : (terrain(px, pz, park.total) + 2.56);
    const bY = terrain(px + 2.4, pz - 1.8, park.total) + 3.1;
    chickadee(park, state, chunk, parent, 'chickadee_tile1', [
      { x: px, y: py, z: pz, yaw: 0.4, kind: 'post' },
      { x: px + 2.4, y: bY, z: pz - 1.8, yaw: -1.1, kind: 'branch' }
    ], { startIndex: 0, activityBias: chickEval.activityBias });
  }

  // 8. Key v1.31 Squirrels foraging acorns/pinecones near real trunks & darting smoothly up bark!
  if (k === 0 && sqEval.enabled) {
    const trunk = pickTrunkNear(chunk.trunkCandidates, -19.5, -28.5, 0, 14)
      || pickTrunkNear(chunk.trunkCandidates, 6.0, -12.0, 0, 18);
    if (trunk) {
      squirrel(park, state, chunk, parent, 'squirrel_cabin_edge', trunk.x, trunk.z, {
        trunkRadius: trunk.trunkRadius,
        hasTrunk: true,
        activityBias: sqEval.activityBias
      });
    } else {
      squirrel(park, state, chunk, parent, 'squirrel_cabin_edge', -19.2, -26.5, {
        trunkRadius: 0.30,
        hasTrunk: false,
        activityBias: sqEval.activityBias
      });
    }
  } else if (k === 1 && sqEval.enabled && state.wildlifeMode === 'full' && sqEval.maxCount >= 2) {
    const trunk = pickTrunkNear(chunk.trunkCandidates, track(52) + 8.0, -52.0, 0, 20);
    if (trunk) {
      squirrel(park, state, chunk, parent, 'squirrel_tile1', trunk.x, trunk.z, {
        trunkRadius: trunk.trunkRadius,
        hasTrunk: true,
        activityBias: sqEval.activityBias
      });
    }
  }

  // 9. Serene Woodland Red Fox along quiet forest edge (k === 1, observable for paper nature notes!)
  if (k === 1 && foxEval.enabled) {
    const fx = track(49) + 10.6;
    const fz = -49.2;
    if (clearOfWalls(fx, fz, park.total)) {
      woodlandFox(park, state, chunk, parent, 'fox_valley_edge', fx, fz, {
        activityBias: foxEval.activityBias
      });
    }
  }

  // 10. Lake Swans & Koi (preserving total >= 365 milestone!)
  if (park.total >= 365 && k === 1 && park.season !== 4 && (swanEval.enabled || koiEval.enabled)) {
    lakeLife(park, state, chunk, parent, swanEval.enabled ? swanEval.maxCount : 0, koiEval.enabled ? koiEval.maxCount : 0);
  }
}

function stepWildlifeChunk(park, chunkKey, t, dt) {
  const state = park._wildlifeState;
  if (!state || state.wildlifeMode === 'off') return;
  const chunk = state.chunks.get(chunkKey);
  if (!chunk) return;

  // Chunk-level indoor gating:
  // - Regional openworld wildlife (60-165m away) never renders or ticks indoors.
  // - Tile wildlife keeps only tile 0 visible when inside hut (for window view of cabin-edge deer & porch birds).
  if (park.indoor) {
    const keepVisible = chunk.kind === 'tile' && park.room === 'hut' && chunk.k === 0;
    chunk.group.visible = keepVisible;
    if (!keepVisible) return;
  } else {
    chunk.group.visible = true;
  }

  if (!chunk.updaters.length) return;
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.15);
  const updaters = chunk.updaters;
  for (let i = 0; i < updaters.length; i++) {
    updaters[i](t, safeDt);
  }

  // Release 2-frame pooled wing warmup back to normal frustum culling (zero late spikes, zero wasted off-screen draws)
  if (safeDt > 0) {
    if (chunk.warmFrames < 2) {
      chunk.warmFrames += 1;
    } else if (chunk.warmMeshes.length > 0) {
      for (let i = 0; i < chunk.warmMeshes.length; i++) {
        chunk.warmMeshes[i].frustumCulled = true;
      }
      chunk.warmMeshes.length = 0;
      chunk.warmKeys.clear();
    }
  }
}

export function addLife(park, parent, k) {
  const state = ensureState(park);
  ensureWildlifeRegistry(park);
  pruneWildlifeRegistry(park);

  // Seasonal non-wildlife air particles (snowflakes / spring cherry petals / autumn leaves / summer dust)
  // live directly under parent so wildlifeMode='off' keeps weather atmosphere intact while tile unload disposes them.
  const isFire = park.light > 2 && park.season !== 4;
  if (k >= -1 && !isFire) {
    buildAirMotes(park, parent, k, false);
  }

  const chunkKey = 'tile:' + k;
  if (state.chunks.has(chunkKey)) {
    unloadChunk(park, chunkKey);
  }
  const group = new T.Group();
  group.name = 'WildlifeChunk_' + k;
  group.userData.noOcclude = true;
  parent.add(group);

  const chunk = {
    key: chunkKey,
    kind: 'tile',
    k,
    parent,
    group,
    hitOwnerList: park.building?.hits || null,
    trunkCandidates: k >= 0 ? captureTileTrunkCandidates(park, k) : [],
    actors: [],
    hitboxes: [],
    shadows: [],
    audioHandles: [],
    listeners: [],
    geoKeys: [],
    matKeys: [],
    warmMeshes: [],
    warmKeys: new Set(),
    warmFrames: 0,
    updaters: [],
    resetters: []
  };
  state.chunks.set(chunkKey, chunk);

  if (state.wildlifeMode !== 'off') {
    populateTileWildlife(park, state, chunk);
    stepWildlifeChunk(park, chunkKey, park.time?.value || 0, 0);
  }

  // Register exactly ONE lightweight chunk driver closure on cell.loops (0 leak across mode toggles!)
  park.animate((t, dt) => stepWildlifeChunk(park, chunkKey, t, dt));
}

// =========================================================================
// Open-World Regional Wildlife (v1.28 Preserved + v1.31 Lifecycle & Matrix)
// =========================================================================

function coastSeagulls(park, state, chunk, parent, maxCount) {
  const count = clamp(maxCount, 0, 6);
  for (let i = 0; i < count; i++) {
    const bird = node(parent);
    const actorId = 'coast_gull_' + i;
    bird.name = 'CoastSeagull-' + i;
    sharedMesh(state, chunk, 'gullBody', buildGullBodyGeo, bird, park.mat);
    const wings = [];
    for (const side of [-1, 1]) {
      const w = node(bird, 0.02, 0.03, side * 0.09);
      const key = side < 0 ? 'gullWingL' : 'gullWingR';
      sharedMesh(state, chunk, key, () => buildGullWingGeo(side), w, park.mat, { warmOnce: true });
      wings.push(w);
    }
    const compState = { slot: -1, blend: 0 };
    const cx = 136.5 + (i % 2 ? 4.0 : -2.5);
    const cz = 36.0 + (i - 2.5) * 3.8;
    const baseY = 9.2 + (i % 3) * 2.8;
    const pos = new T.Vector3(cx, baseY, cz);
    bird.position.copy(pos);
    registerActor(park, state, chunk, 'birds', {
      id: actorId,
      speciesKey: 'bird',
      node: bird,
      pos,
      coastGull: true,
      compState
    });
    const rng = createSeededRng(hashSeed(state.seed, 'coastGull', i));
    const ctx = {
      i,
      cx,
      cz,
      radX: 11.0 + (i % 3) * 3.2,
      radZ: 11.5 + ((i + 1) % 3) * 2.8,
      baseY,
      speed: 0.24 + (i % 3) * 0.04,
      phase: i * 1.08 + rng.range(0, 0.8),
      bird,
      wings,
      compState,
      pos
    };
    chunk.updaters.push((t, dt) => {
      if (park.indoor || (!park.flight?.active && actorDistSq(park, 136.5, 36.0) > 6724)) {
        ctx.bird.visible = false;
        return;
      }
      stepCoastGull(ctx, park, t, dt);
    });
    chunk.resetters.push(newSeed => {
      ctx.phase = i * 1.08 + createSeededRng(hashSeed(newSeed, 'coastGull', i)).range(0, 0.8);
      ctx.flapPhase=0;
      compState.slot = -1;
      compState.blend = 0;
    });
  }
}

function wetlandCranes(park, state, chunk, parent, wetlandY = -0.38, maxCount = 3) {
  const white = '#fbfdf9', tip = '#262e35', crest = '#cf4838', beak = '#dca24a';
  const wadingSpots = [
    { x: -33.8, z: 65.8, yaw: -2.15, phase: 0.0 },
    { x: -43.5, z: 56.8, yaw: 0.72, phase: 2.35 }
  ];
  const wadingCount = clamp(maxCount - 1, 1, 2);
  for (let i = 0; i < wadingCount; i++) {
    const sp = wadingSpots[i];
    const crane = node(parent, sp.x, wetlandY, sp.z);
    const actorId = 'wetland_wading_crane_' + i;
    crane.name = 'WetlandWadingCrane-' + i;
    crane.rotation.y = sp.yaw;
    const b = new Batch(950 + i * 19);
    for (const s of [-1, 1]) {
      b.branch([0, 0.02, s * 0.08], [0.02, 0.48, s * 0.07], 0.018, 0.015, tip, 5);
      b.branch([0.02, 0.48, s * 0.07], [-0.02, 0.88, s * 0.08], 0.018, 0.022, tip, 5);
    }
    b.ell(0, 0.96, 0, 0.42, 0.20, 0.21, white, [0, 0, 0.14], 0, park.quality !== 1);
    b.ell(-0.34, 0.92, 0, 0.22, 0.14, 0.15, tip, [0, 0, -0.32]);
    noOccMesh(b, crane, park.mat, false);

    const neck = node(crane, 0.30, 1.04, 0);
    const nb = new Batch(960 + i * 11);
    nb.branch([0, 0, 0], [0.16, 0.56, 0], 0.056, 0.036, white, 6);
    nb.ell(0.18, 0.60, 0, 0.088, 0.072, 0.068, white, undefined, 0, park.quality !== 1);
    nb.ell(0.19, 0.66, 0, 0.044, 0.026, 0.038, crest);
    nb.branch([0.24, 0.59, 0], [0.46, 0.55, 0], 0.024, 0.005, beak, 5);
    noOccMesh(nb, neck, park.mat, false);

    const pos = new T.Vector3(sp.x, wetlandY + 1.2, sp.z);
    registerActor(park, state, chunk, 'cranes', {
      id: actorId,
      speciesKey: 'crane',
      node: crane,
      wetlandCrane: true,
      wading: true,
      pos
    });
    const wCtx = { crane, neck, sp, rippled: false, seedPhase: createSeededRng(hashSeed(state.seed, 'wCrane', i)).range(0, 1) };
    chunk.updaters.push(t => {
      const vis = shouldShowActor(park, sp.x, sp.z, 3136, false);
      wCtx.crane.visible = vis;
      if (!vis) return;
      if (park.soft) { wCtx.neck.rotation.z = -0.12; return; }
      const cyc = ((t * 0.16 + wCtx.sp.phase + wCtx.seedPhase) % 1);
      const dip = cyc > 0.62 && cyc < 0.86 ? Math.sin(((cyc - 0.62) / 0.24) * Math.PI) : 0;
      wCtx.neck.rotation.z = -0.10 - dip * 1.18 + Math.sin(t * 1.4 + wCtx.sp.phase) * 0.05;
      wCtx.neck.rotation.y = Math.sin(t * 0.8 + wCtx.sp.phase) * 0.22 * (1 - dip);
      if (dip > 0.85 && !wCtx.rippled) {
        wCtx.rippled = true;
        park.pushRipple?.(wCtx.sp.x + Math.cos(wCtx.sp.yaw) * 0.55, wCtx.sp.z - Math.sin(wCtx.sp.yaw) * 0.55, 0.35);
      } else if (dip < 0.2) wCtx.rippled = false;
    });
    chunk.resetters.push(newSeed => {
      wCtx.seedPhase = createSeededRng(hashSeed(newSeed, 'wCrane', i)).range(0, 1);
      wCtx.rippled = false;
    });
  }

  // Soaring crane over lotus wetland
  const flyer = node(parent);
  flyer.name = 'WetlandSoaringCrane';
  flyer.position.set(-38, 8.5, 62);
  const fb = new Batch(970);
  fb.ell(0, 0, 0, 0.44, 0.14, 0.15, white, undefined, 0, park.quality !== 1);
  fb.branch([0.36, 0.03, 0], [0.88, 0.13, 0], 0.06, 0.038, white, 6);
  fb.ell(0.92, 0.15, 0, 0.088, 0.068, 0.064, white, undefined, 0, park.quality !== 1);
  fb.ell(0.94, 0.20, 0, 0.042, 0.025, 0.036, crest);
  fb.branch([0.98, 0.14, 0], [1.20, 0.11, 0], 0.026, 0.006, beak, 5);
  for (const s of [-1, 1]) fb.branch([-0.36, -0.04, s * 0.05], [-0.88, -0.08, s * 0.08], 0.017, 0.012, tip, 4);
  noOccMesh(fb, flyer, park.mat, false);
  const fWings = [];
  for (const s of [-1, 1]) {
    const wg = node(flyer, 0.04, 0.04, s * 0.11);
    const wb = new Batch(975 + (s > 0 ? 1 : 0));
    wb.tri([-0.22, 0, 0], [0.26, 0, 0], [0.04, 0.09, s * 0.76], white);
    wb.tri([0.26, 0, 0], [0.04, 0.09, s * 0.76], [-0.17, 0.03, s * 1.32], tip);
    const wm = noOccMesh(wb, wg, park.mat, false);
    if (wm && chunk.warmKeys) {
      const wKey = s < 0 ? 'wetlandCraneWingL' : 'wetlandCraneWingR';
      if (!chunk.warmKeys.has(wKey)) {
        chunk.warmKeys.add(wKey);
        wm.frustumCulled = false;
        chunk.warmMeshes.push(wm);
      }
    }
    fWings.push(wg);
  }
  const compState = { slot: -1, blend: 0 };
  const fPos = new T.Vector3(-38, 8.5, 62);
  registerActor(park, state, chunk, 'cranes', {
    id: 'wetland_soaring_crane',
    speciesKey: 'crane',
    node: flyer,
    wetlandCrane: true,
    compState,
    pos: fPos
  });
  let fSeedPhase = createSeededRng(hashSeed(state.seed, 'soaringCrane')).range(0, TAU);
  chunk.updaters.push((t, dt) => {
    const maxD2 = park.flight?.active ? 12100 : 4225;
    const vis = !park.indoor && actorDistSq(park, -38.0, 62.0) <= maxD2;
    flyer.visible = vis;
    if (!vis) return;
    const a = (park.soft ? 0.5 : t * 0.22) + fSeedPhase;
    let x = -38.0 + Math.cos(a) * 16.5;
    let z = 62.0 + Math.sin(a) * 13.5;
    let y = 7.8 + Math.sin(a * 2) * 1.35;
    let yaw = Math.atan2(-Math.cos(a) * 13.5, -Math.sin(a) * 16.5);
    const comp = computeCompanionSlot(park, x, y, z, compState, dt);
    if (comp) {
      x = x + (comp.x - x) * comp.blend;
      y = y + (comp.y - y) * comp.blend;
      z = z + (comp.z - z) * comp.blend;
      if (comp.blend > 0.35) yaw = -comp.yaw + Math.PI * 0.5;
    }
    flyer.position.set(x, y, z);
    flyer.rotation.y = yaw;
    fPos.set(x, y, z);
    const flap = park.soft ? 0.08 : (0.12 + 0.34 * Math.pow(Math.max(0, Math.sin(t * 0.45)), 2) * Math.sin(t * 4.0));
    fWings[0].rotation.x = flap;
    fWings[1].rotation.x = -flap;
  });
  chunk.resetters.push(newSeed => {
    fSeedPhase = createSeededRng(hashSeed(newSeed, 'soaringCrane')).range(0, TAU);
    compState.slot = -1;
    compState.blend = 0;
  });
}

function sakuraCoveLife(park, state, chunk, parent, floorFn, koiMax, bfMax) {
  const koiColors = ['#f46b3e', '#ffc64a', '#faf7f2', '#eb4d3a', '#ff9e44', '#f8b4c8'];
  const koiCount = clamp(koiMax, 0, 6);
  for (let i = 0; i < koiCount; i++) {
    const fish = node(parent);
    const actorId = 'sakura_koi_' + i;
    fish.name = 'SakuraKoi-' + i;
    const c = koiColors[i % koiColors.length];
    const b = new Batch(1030 + i * 13);
    b.ell(0, 0, 0, 0.23, 0.06, 0.088, c);
    b.ell(0.07, 0.01, 0, 0.10, 0.055, 0.076, i % 2 ? '#fff6ea' : '#d93f2b');
    noOccMesh(b, fish, park.mat, false);
    const tail = node(fish, -0.21, 0, 0);
    sharedMesh(state, chunk, 'sakuraKoiTail_' + i, () => buildKoiTailGeo(c, 1040 + i), tail, park.mat);
    const cx = i < 3 ? -74.0 : -74.5;
    const cz = i < 3 ? -58.2 : -47.2;
    const pos = new T.Vector3(cx, lakeY - 0.05, cz);
    fish.position.set(cx, lakeY - 0.08, cz);
    registerActor(park, state, chunk, 'koi', { id: actorId, speciesKey: 'koi', node: fish, pos });
    const rng = createSeededRng(hashSeed(state.seed, 'sakuraKoi', i));
    const koCtx = {
      i, r: i < 3 ? 1.6 + (i % 3) * 0.65 : 2.2 + (i % 3) * 1.1,
      cx, cz, rate: 0.34 + i * 0.045, phase: i * 1.15 + rng.range(0, TAU), fish, tail, pos
    };
    chunk.updaters.push(t => stepKoi(koCtx, park, t));
    chunk.resetters.push(newSeed => {
      koCtx.phase = i * 1.15 + createSeededRng(hashSeed(newSeed, 'sakuraKoi', i)).range(0, TAU);
    });
  }

  if (park.season !== 4 && park.light < 4 && bfMax > 0) {
    const spots = [[-70.2, -50.6], [-72.4, -49.6], [-76.8, -50.8], [-79.2, -47.8], [-74.5, -54.2]];
    const bfCount = clamp(bfMax, 0, spots.length);
    for (let i = 0; i < bfCount; i++) {
      const [bx, bz] = spots[i];
      const baseY = Math.max(lakeY + 0.72, floorFn(bx, bz, park.total) + 0.85);
      butterfly(park, state, chunk, parent, bx, bz, 31 + i * 11, {
        id: 'sakura_bf_' + i,
        name: 'SakuraButterfly-' + i,
        sakura: true,
        homeBaseY: baseY,
        floorFn
      });
    }
  }
}

function populateRegionalWildlife(park, state, chunk) {
  const parent = chunk.group;
  const floorFn = chunk.floorFn || sanctuaryGroundY;
  const wetlandY = Number.isFinite(chunk.opts?.wetlandY) ? chunk.opts.wetlandY : -0.38;
  const weather = resolveWeatherKey(park.weatherChoice || 0, park.season || 1);
  const timeOfDay = resolveTimeOfDayKey(park.light || 2);
  const baseEnv = {
    season: park.season || 1,
    timeOfDay,
    weather,
    quality: park.quality || 0,
    wildlifeMode: state.wildlifeMode
  };

  const gullEval = evaluateSpeciesEcology('bird', { ...baseEnv, regionKey: 'coast' });
  if (gullEval.enabled) {
    coastSeagulls(park, state, chunk, parent, park.quality === 1 ? 3 : state.wildlifeMode === 'reduced' ? 4 : 6);
  }

  const craneEval = evaluateSpeciesEcology('crane', { ...baseEnv, regionKey: 'wetland' });
  if (craneEval.enabled) {
    wetlandCranes(park, state, chunk, parent, wetlandY, park.quality === 1 ? 2 : 3);
  }

  // Register wetland fireflies observation zone when dusk/night & non-winter
  if (park.light >= 3 && park.season !== 4) {
    const ffEval = evaluateSpeciesEcology('firefly', { ...baseEnv, regionKey: 'wetland' });
    if (ffEval.enabled) {
      const marker = node(parent, -38.0, 1.0, 62.0);
      marker.name = 'WetlandFireflyZone';
      registerActor(park, state, chunk, 'fireflies', {
        id: 'firefly_wetland',
        speciesKey: 'firefly',
        node: marker,
        cx: -38.0,
        cz: 62.0
      });
    }
  }

  const rabEval = evaluateSpeciesEcology('rabbit', { ...baseEnv, regionKey: 'hotspring' });
  if (rabEval.enabled) {
    rabbit(park, state, chunk, parent, 50.8, 152.2, {
      id: 'snow_rabbit_0', snow: true, seedIdx: 0, floorFn
    });
    if (rabEval.maxCount >= 2 && state.wildlifeMode === 'full') {
      rabbit(park, state, chunk, parent, 60.2, 151.6, {
        id: 'snow_rabbit_1', snow: true, seedIdx: 1, floorFn
      });
    }
  }

  const mDeerEval = evaluateSpeciesEcology('deer', { ...baseEnv, regionKey: 'hotspring' });
  if (mDeerEval.enabled) {
    deer(park, state, chunk, parent, 0, 44.2, 160.2, {
      id: 'snow_deer_0',
      name: 'SnowMountainDeer-0',
      mountain: true,
      size: 1.08,
      coat: '#9d6c4e',
      dark: '#684737',
      light: '#e6d3bd',
      tailCol: '#f4f8fb',
      spotCol: '#f5efe2',
      waterX: 56.0,
      waterZ: -158.0,
      floorFn,
      withHit: true,
      hitTitle: '轻唤雪山梅花鹿',
      hitRadius: 1.2,
      activityBias: mDeerEval.activityBias
    });
    if (mDeerEval.maxCount >= 2 && state.wildlifeMode === 'full') {
      deer(park, state, chunk, parent, 1, 67.8, 156.2, {
        id: 'snow_deer_1',
        name: 'SnowMountainDeer-1',
        mountain: true,
        size: 0.90,
        coat: '#b78968',
        dark: '#684737',
        light: '#e6d3bd',
        tailCol: '#f4f8fb',
        spotCol: '#f5efe2',
        waterX: 56.0,
        waterZ: -158.0,
        floorFn,
        withHit: true,
        hitTitle: '轻唤雪山梅花鹿',
        hitRadius: 1.2,
        activityBias: mDeerEval.activityBias
      });
    }
  }

  const koiEval = evaluateSpeciesEcology('koi', { ...baseEnv, regionKey: 'sakura' });
  const bfEval = evaluateSpeciesEcology('butterfly', { ...baseEnv, regionKey: 'sakura',weather:'clear' });
  if (koiEval.enabled || bfEval.enabled) {
    sakuraCoveLife(
      park, state, chunk, parent, floorFn,
      koiEval.enabled ? (park.quality === 1 ? 3 : 6) : 0,
      bfEval.enabled ? (park.quality === 1 ? 2 : 5) : 0
    );
  }

  // Regional Bamboo Spring Chickadee & Autumn Ridge Fox / Squirrel
  const bambooChick = evaluateSpeciesEcology('chickadee', { ...baseEnv, regionKey: 'bamboo' });
  if (bambooChick.enabled && state.wildlifeMode === 'full') {
    const by = floorFn(78.0, -76.0, park.total);
    chickadee(park, state, chunk, parent, 'chickadee_bamboo_spring', [
      { x: 76.2, y: by + 1.05, z: -74.6, yaw: 0.5, kind: 'railing' },
      { x: 79.6, y: by + 1.05, z: -74.6, yaw: -0.6, kind: 'railing' },
      { x: 81.2, y: by + 2.85, z: -78.0, yaw: 2.1, kind: 'branch' }
    ], { startIndex: 0, activityBias: bambooChick.activityBias });
  }

  const autumnFox = evaluateSpeciesEcology('fox', { ...baseEnv, regionKey: 'autumn' });
  if (autumnFox.enabled && state.wildlifeMode === 'full') {
    woodlandFox(park, state, chunk, parent, 'fox_autumn_ridge', 84.5, -28.5, {
      floorFn,
      activityBias: autumnFox.activityBias
    });
  }

  const autumnSq = evaluateSpeciesEcology('squirrel', { ...baseEnv, regionKey: 'autumn' });
  if (autumnSq.enabled && state.wildlifeMode === 'full' && park.quality !== 1) {
    squirrel(park, state, chunk, parent, 'squirrel_autumn_ridge', 91.2, -31.0, {
      floorFn,
      trunkRadius: 0.34,
      hasTrunk: false,
      activityBias: autumnSq.activityBias
    });
  }
}

export function addRegionalWildlife(park, parent, floorFn, addLoop, addHit, opts = {}) {
  const state = ensureState(park);
  ensureWildlifeRegistry(park);
  pruneWildlifeRegistry(park);
  const chunkKey = 'region:openworld';
  if (state.chunks.has(chunkKey)) {
    unloadChunk(park, chunkKey);
  }

  const group = new T.Group();
  group.name = 'WildlifeChunk_openworld';
  group.userData.noOcclude = true;
  parent.add(group);

  // Use regions._hits directly when available so hitboxes can be cleanly added/removed on mode toggle & unload
  const hitOwnerList = Array.isArray(park.regions?._hits) ? park.regions._hits : null;

  const chunk = {
    key: chunkKey,
    kind: 'regional',
    k: null,
    parent,
    group,
    floorFn: floorFn || sanctuaryGroundY,
    opts: opts || {},
    hitOwnerList,
    addHitFallback: !hitOwnerList && typeof addHit === 'function' ? addHit : null,
    actors: [],
    hitboxes: [],
    shadows: [],
    audioHandles: [],
    listeners: [],
    geoKeys: [],
    matKeys: [],
    warmMeshes: [],
    warmKeys: new Set(),
    warmFrames: 0,
    updaters: [],
    resetters: []
  };
  state.chunks.set(chunkKey, chunk);

  if (state.wildlifeMode !== 'off') {
    populateRegionalWildlife(park, state, chunk);
    stepWildlifeChunk(park, chunkKey, park.time?.value || 0, 0);
  }

  // Register ONE lightweight regional wildlife driver loop (0 closure leaks across mode toggles!)
  addLoop((t, dt) => stepWildlifeChunk(park, chunkKey, t, dt), 0, 0, Infinity);
}
