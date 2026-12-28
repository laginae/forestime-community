// SPDX-License-Identifier: MPL-2.0
// v1.31 P03: Deterministic Wildlife Ecology, Seeded Replay, Spawn/Vocalization Matrix,
// Anti-Chorus Audio Budget, Natural Behavior Planners & Daily First-Observation Notes.
// Pure ES module (zero DOM, zero Three.js, zero external URLs, zero work-minute/medal coupling).

import { clamp, clearOfWalls, riverS, lakeRadius, dwellings } from './atlas.js';

export const DEFAULT_ECOLOGY_SEED = 20261231;
export const FIXED_ECO_DT = 1 / 60;
const TAU = Math.PI * 2;

// Frozen #286 allowlists (exact match with HomeState.cs / CompanionBridge.cs).
export const OBSERVATION_SPECIES = Object.freeze([
  'orange-cat', 'deer', 'chickadee', 'squirrel', 'crane', 'koi', 'fox', 'firefly'
]);
const OBSERVATION_SPECIES_SET = new Set(OBSERVATION_SPECIES);

export const WILDLIFE_MODES = Object.freeze(['full', 'reduced', 'ambient-only', 'off']);
const WILDLIFE_MODE_SET = new Set(WILDLIFE_MODES);

export const VALID_REGIONS = Object.freeze([
  'cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn',
  'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove'
]);
const VALID_REGION_SET = new Set(VALID_REGIONS);

export const VALID_WEATHERS = Object.freeze(['clear', 'mist', 'rain', 'snow', 'after-rain']);
const VALID_WEATHER_SET = new Set(VALID_WEATHERS);

export const VALID_TIMES_OF_DAY = Object.freeze(['dawn', 'day', 'dusk', 'night']);
const VALID_TIME_SET = new Set(VALID_TIMES_OF_DAY);

export function normalizeSeed(seed) {
  const n = Number(seed);
  if (!Number.isFinite(n)) return DEFAULT_ECOLOGY_SEED;
  const u = (Math.floor(n) >>> 0);
  return u === 0 ? 1 : u;
}

export function normalizeWildlifeMode(mode) {
  return typeof mode === 'string' && WILDLIFE_MODE_SET.has(mode) ? mode : 'full';
}

export function resolveWeatherKey(weatherChoice = 0, season = 1) {
  if (typeof weatherChoice === 'string' && VALID_WEATHER_SET.has(weatherChoice)) {
    return weatherChoice;
  }
  const idx = Number(weatherChoice) | 0;
  if (idx === 1) return 'clear';
  if (idx === 2) return 'mist';
  if (idx === 3) return 'rain';
  if (idx === 4) return 'snow';
  if (idx === 5) return 'after-rain';
  return season === 4 ? 'snow' : 'clear';
}

export function resolveTimeOfDayKey(light = 2) {
  if (typeof light === 'string' && VALID_TIME_SET.has(light)) return light;
  const l = Number(light) | 0;
  if (l === 1) return 'dawn';
  if (l === 3) return 'dusk';
  if (l === 4) return 'night';
  return 'day';
}

export function resolveRegionKey(park, x, y, z) {
  if (park?.room === 'hut') return 'cabin';
  if (park?.room === 'library') return 'library';
  const px = Number.isFinite(x) ? x : (park?.x || 0);
  const py = Number.isFinite(y) ? y : (park?.y || 0);
  const pz = Number.isFinite(z) ? z : (park?.z || 0);
  const hut = dwellings.hut;
  if (hut && Math.abs(px - hut.x) <= hut.w + 0.45 && pz >= hut.z + hut.d - 0.15 && pz <= hut.z + 7.2) {
    return 'porch';
  }
  const reg = typeof park?.getRegionAt === 'function' ? park.getRegionAt(px, pz, py) : null;
  if (reg && typeof reg.id === 'string' && VALID_REGION_SET.has(reg.id)) {
    return reg.id;
  }
  return 'valley';
}

// =========================================================================
// 1. Deterministic Seeded PRNG (SplitMix32 / Mulberry32)
// =========================================================================

export function hashSeed(baseSeed, ...parts) {
  let h = (normalizeSeed(baseSeed) ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (typeof p === 'number' && Number.isFinite(p)) {
      h = Math.imul(h ^ ((Math.floor(p * 1000) | 0) >>> 0), 0x01000193) >>> 0;
    } else if (p !== null && p !== undefined) {
      const s = String(p);
      for (let j = 0; j < s.length; j++) {
        h = Math.imul(h ^ s.charCodeAt(j), 0x01000193) >>> 0;
      }
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b) >>> 0;
    h ^= h >>> 16;
  }
  return (h >>> 0) || 1;
}

export function createSeededRng(seed = DEFAULT_ECOLOGY_SEED) {
  const initial = normalizeSeed(seed);
  let state = initial;
  const next = () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    initial,
    next,
    range(min, max) { return min + (max - min) * next(); },
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    chance(p) { return next() < p; },
    pick(list) { return list && list.length ? list[Math.floor(next() * list.length)] : undefined; },
    getState() { return state >>> 0; },
    setState(s) { state = normalizeSeed(s); },
    reset(nextSeed) { state = nextSeed !== undefined ? normalizeSeed(nextSeed) : initial; }
  };
}

// =========================================================================
// 2. Season x Time-of-Day x Weather x Region Spawn & Vocalization Matrix
// =========================================================================

export const ECOLOGY_MATRIX = Object.freeze({
  species: Object.freeze({
    deer: Object.freeze({
      ambient: false,
      baseSpawn: 0.95,
      baseMax: 4,
      lowQualityMax: 2,
      baseVocalProb: 0.24,
      vocalCooldownSec: 22.0,
      vocalDurationSec: 1.0,
      vocalMaxDist: 22.0,
      observeDist: 14.0,
      observeDwellSec: 0.65,
      seasonMul: Object.freeze({ 1: 1.0, 2: 0.95, 3: 1.0, 4: 0.88 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 0.95, dusk: 1.0, night: 0.72 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.92, rain: 0.78, snow: 0.85, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        valley: 1.0, porch: 1.0, cabin: 0.9, autumn: 0.9, hotspring: 1.0,
        sakura: 0.65, bamboo: 0.55, coast: 0.0, wetland: 0.35, clouds: 0.0, underground: 0.0, ruins: 0.4
      })
    }),
    chickadee: Object.freeze({
      ambient: true,
      baseSpawn: 0.95,
      baseMax: 4,
      lowQualityMax: 2,
      baseVocalProb: 0.78,
      vocalCooldownSec: 13.5,
      vocalDurationSec: 1.1,
      vocalMaxDist: 24.0,
      observeDist: 10.5,
      observeDwellSec: 0.60,
      seasonMul: Object.freeze({ 1: 1.0, 2: 0.95, 3: 0.90, 4: 0.72 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 0.95, dusk: 0.65, night: 0.0 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.80, rain: 0.42, snow: 0.62, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        valley: 1.0, porch: 1.0, cabin: 0.85, sakura: 0.95, bamboo: 0.95, autumn: 0.85,
        hotspring: 0.45, coast: 0.25, wetland: 0.55, clouds: 0.0, underground: 0.0, ruins: 0.35
      })
    }),
    squirrel: Object.freeze({
      ambient: false,
      baseSpawn: 0.92,
      baseMax: 3,
      lowQualityMax: 1,
      baseVocalProb: 0.40,
      vocalCooldownSec: 16.5,
      vocalDurationSec: 0.85,
      vocalMaxDist: 18.0,
      observeDist: 11.5,
      observeDwellSec: 0.65,
      seasonMul: Object.freeze({ 1: 0.92, 2: 0.95, 3: 1.0, 4: 0.48 }),
      timeMul: Object.freeze({ dawn: 0.85, day: 1.0, dusk: 0.72, night: 0.0 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.82, rain: 0.35, snow: 0.45, 'after-rain': 0.95 }),
      regionMul: Object.freeze({
        valley: 1.0, porch: 0.95, autumn: 1.0, bamboo: 0.85, sakura: 0.80,
        hotspring: 0.15, coast: 0.0, wetland: 0.25, clouds: 0.0, underground: 0.0, ruins: 0.45
      })
    }),
    fox: Object.freeze({
      ambient: false,
      baseSpawn: 0.85,
      baseMax: 2,
      lowQualityMax: 1,
      baseVocalProb: 0.22,
      vocalCooldownSec: 26.0,
      vocalDurationSec: 0.95,
      vocalMaxDist: 22.0,
      observeDist: 13.5,
      observeDwellSec: 0.70,
      seasonMul: Object.freeze({ 1: 0.75, 2: 0.70, 3: 1.0, 4: 0.82 }),
      timeMul: Object.freeze({ dawn: 0.95, day: 0.68, dusk: 1.0, night: 0.82 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.95, rain: 0.45, snow: 0.75, 'after-rain': 0.92 }),
      regionMul: Object.freeze({
        valley: 0.85, autumn: 1.0, sakura: 0.65, bamboo: 0.55, ruins: 0.75,
        hotspring: 0.40, coast: 0.0, wetland: 0.30, clouds: 0.0, underground: 0.0
      })
    }),
    crane: Object.freeze({
      ambient: true,
      baseSpawn: 1.0,
      baseMax: 4,
      lowQualityMax: 2,
      baseVocalProb: 0.34,
      vocalCooldownSec: 24.0,
      vocalDurationSec: 1.35,
      vocalMaxDist: 38.0,
      observeDist: 32.0,
      observeDwellSec: 0.70,
      seasonMul: Object.freeze({ 1: 1.0, 2: 1.0, 3: 0.95, 4: 0.75 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 0.95, dusk: 0.90, night: 0.25 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.95, rain: 0.55, snow: 0.65, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        wetland: 1.0, clouds: 1.0, valley: 0.4, sakura: 0.4, coast: 0.2,
        bamboo: 0.2, autumn: 0.2, hotspring: 0.2, underground: 0.0, ruins: 0.2
      })
    }),
    koi: Object.freeze({
      ambient: true,
      baseSpawn: 1.0,
      baseMax: 11,
      lowQualityMax: 4,
      baseVocalProb: 0.14,
      vocalCooldownSec: 25.0,
      vocalDurationSec: 0.65,
      vocalMaxDist: 12.0,
      observeDist: 10.5,
      observeDwellSec: 0.65,
      seasonMul: Object.freeze({ 1: 1.0, 2: 1.0, 3: 0.95, 4: 0.0 }),
      timeMul: Object.freeze({ dawn: 0.9, day: 1.0, dusk: 0.85, night: 0.45 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.9, rain: 0.75, snow: 0.0, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        sakura: 1.0, valley: 1.0, wetland: 0.5, bamboo: 0.3,
        autumn: 0.0, hotspring: 0.0, coast: 0.0, clouds: 0.0, underground: 0.0, ruins: 0.0
      })
    }),
    firefly: Object.freeze({
      ambient: true,
      baseSpawn: 1.0,
      baseMax: 2,
      lowQualityMax: 1,
      baseVocalProb: 0.0,
      vocalCooldownSec: 30.0,
      vocalDurationSec: 0.5,
      vocalMaxDist: 14.0,
      observeDist: 14.0,
      observeDwellSec: 0.65,
      seasonMul: Object.freeze({ 1: 0.72, 2: 1.0, 3: 0.65, 4: 0.0 }),
      timeMul: Object.freeze({ dawn: 0.0, day: 0.0, dusk: 0.85, night: 1.0 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.85, rain: 0.15, snow: 0.0, 'after-rain': 0.95 }),
      regionMul: Object.freeze({
        wetland: 1.0, valley: 0.9, sakura: 0.85, bamboo: 0.85, autumn: 0.6,
        hotspring: 0.0, coast: 0.25, clouds: 0.0, underground: 0.65, ruins: 0.45
      })
    }),
    bird: Object.freeze({
      ambient: true,
      baseSpawn: 1.0,
      baseMax: 9,
      lowQualityMax: 4,
      baseVocalProb: 0.56,
      vocalCooldownSec: 16.0,
      vocalDurationSec: 1.15,
      vocalMaxDist: 34.0,
      observeDist: 26.0,
      observeDwellSec: 0.8,
      seasonMul: Object.freeze({ 1: 1.0, 2: 0.95, 3: 0.88, 4: 0.58 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 0.92, dusk: 0.72, night: 0.0 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.75, rain: 0.32, snow: 0.48, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        valley: 1.0, coast: 1.0, autumn: 0.95, sakura: 0.9, bamboo: 0.85,
        hotspring: 0.55, wetland: 0.75, clouds: 0.8, underground: 0.0, ruins: 0.65
      })
    }),
    rabbit: Object.freeze({
      ambient: false,
      baseSpawn: 0.95,
      baseMax: 4,
      lowQualityMax: 2,
      baseVocalProb: 0.0,
      vocalCooldownSec: 28.0,
      vocalDurationSec: 0.5,
      vocalMaxDist: 10.0,
      observeDist: 9.0,
      observeDwellSec: 0.7,
      seasonMul: Object.freeze({ 1: 1.0, 2: 1.0, 3: 0.95, 4: 0.85 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 0.95, dusk: 0.9, night: 0.45 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.85, rain: 0.45, snow: 0.8, 'after-rain': 0.95 }),
      regionMul: Object.freeze({
        valley: 1.0, hotspring: 1.0, sakura: 0.8, autumn: 0.85, bamboo: 0.6,
        coast: 0.0, wetland: 0.3, clouds: 0.0, underground: 0.0, ruins: 0.4
      })
    }),
    butterfly: Object.freeze({
      ambient: true,
      baseSpawn: 0.95,
      baseMax: 6,
      lowQualityMax: 2,
      baseVocalProb: 0.0,
      vocalCooldownSec: 30.0,
      vocalDurationSec: 0.4,
      vocalMaxDist: 8.0,
      observeDist: 7.0,
      observeDwellSec: 0.7,
      seasonMul: Object.freeze({ 1: 1.0, 2: 1.0, 3: 0.7, 4: 0.0 }),
      timeMul: Object.freeze({ dawn: 0.65, day: 1.0, dusk: 0.35, night: 0.0 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.55, rain: 0.0, snow: 0.0, 'after-rain': 0.95 }),
      regionMul: Object.freeze({
        valley: 1.0, sakura: 1.0, autumn: 0.75, bamboo: 0.6, wetland: 0.7,
        hotspring: 0.0, coast: 0.25, clouds: 0.0, underground: 0.0, ruins: 0.3
      })
    }),
    swan: Object.freeze({
      ambient: true,
      baseSpawn: 1.0,
      baseMax: 2,
      lowQualityMax: 1,
      baseVocalProb: 0.16,
      vocalCooldownSec: 28.0,
      vocalDurationSec: 1.1,
      vocalMaxDist: 26.0,
      observeDist: 20.0,
      observeDwellSec: 0.75,
      seasonMul: Object.freeze({ 1: 1.0, 2: 1.0, 3: 0.95, 4: 0.0 }),
      timeMul: Object.freeze({ dawn: 1.0, day: 1.0, dusk: 0.9, night: 0.45 }),
      weatherMul: Object.freeze({ clear: 1.0, mist: 0.95, rain: 0.65, snow: 0.0, 'after-rain': 1.0 }),
      regionMul: Object.freeze({
        valley: 1.0, sakura: 1.0, wetland: 0.7, bamboo: 0.0,
        autumn: 0.0, hotspring: 0.0, coast: 0.0, clouds: 0.0, underground: 0.0, ruins: 0.0
      })
    })
  }),
  modeScale: Object.freeze({
    full: Object.freeze({ spawnScale: 1.0, vocalScale: 1.0, globalMinGapSec: 5.5, ambientOnly: false, enabled: true }),
    reduced: Object.freeze({ spawnScale: 0.55, vocalScale: 0.62, globalMinGapSec: 8.5, ambientOnly: false, enabled: true }),
    'ambient-only': Object.freeze({ spawnScale: 0.65, vocalScale: 0.45, globalMinGapSec: 11.0, ambientOnly: true, enabled: true }),
    off: Object.freeze({ spawnScale: 0.0, vocalScale: 0.0, globalMinGapSec: Infinity, ambientOnly: false, enabled: false })
  })
});

export function evaluateSpeciesEcology(speciesKey, env = {}) {
  const spec = ECOLOGY_MATRIX.species[speciesKey];
  const mode = normalizeWildlifeMode(env.wildlifeMode);
  const modeCfg = ECOLOGY_MATRIX.modeScale[mode];
  if (!spec || !modeCfg || !modeCfg.enabled) {
    return {
      speciesKey, enabled: false, ambient: !!spec?.ambient,
      spawnProb: 0, maxCount: 0, vocalProb: 0, vocalCooldownSec: Infinity, activityBias: 'rest'
    };
  }
  if (modeCfg.ambientOnly && !spec.ambient) {
    return {
      speciesKey, enabled: false, ambient: false,
      spawnProb: 0, maxCount: 0, vocalProb: 0, vocalCooldownSec: Infinity, activityBias: 'rest'
    };
  }
  const season = clamp((Number(env.season) || 1) | 0, 1, 4);
  const timeKey = resolveTimeOfDayKey(env.timeOfDay ?? env.light ?? 2);
  const weatherKey = resolveWeatherKey(env.weather ?? env.weatherChoice ?? 0, season);
  const regionKey = typeof env.regionKey === 'string' && VALID_REGION_SET.has(env.regionKey) ? env.regionKey : 'valley';
  const lowQ = (Number(env.quality) | 0) === 1;

  const sMul = spec.seasonMul[season] ?? 1.0;
  const tMul = spec.timeMul[timeKey] ?? 1.0;
  const wMul = spec.weatherMul[weatherKey] ?? 1.0;
  const rMul = spec.regionMul[regionKey] ?? 0.6;

  const rawProb = spec.baseSpawn * sMul * tMul * wMul * rMul;
  const spawnProb = clamp(rawProb * (mode === 'reduced' ? 0.78 : 1.0), 0, 1);
  const baseCap = lowQ ? spec.lowQualityMax : spec.baseMax;
  const scaledCap = spawnProb <= 0.01 ? 0 : Math.max(1, Math.round(baseCap * modeCfg.spawnScale));
  const maxCount = Math.min(baseCap, scaledCap);

  const weatherVocalMul = weatherKey === 'rain' ? 0.35 : weatherKey === 'snow' ? 0.45 : weatherKey === 'mist' ? 0.72 : 1.0;
  const timeVocalMul = timeKey === 'night' ? (speciesKey === 'firefly' ? 0 : 0.22) : timeKey === 'dawn' ? 1.15 : timeKey === 'dusk' ? 0.75 : 1.0;
  const vocalProb = clamp(spec.baseVocalProb * sMul * timeVocalMul * weatherVocalMul * modeCfg.vocalScale * (lowQ ? 0.75 : 1.0), 0, 1);
  const vocalCooldownSec = spec.vocalCooldownSec / Math.max(0.35, modeCfg.vocalScale);

  let activityBias = 'active';
  if (speciesKey === 'deer') {
    activityBias = timeKey === 'night' || weatherKey === 'rain' ? 'rest'
      : (season === 2 || weatherKey === 'after-rain') ? 'drink' : 'graze';
  } else if (speciesKey === 'chickadee') {
    activityBias = weatherKey === 'rain' || weatherKey === 'snow' ? 'shelter-perch' : 'hop';
  } else if (speciesKey === 'squirrel') {
    activityBias = season === 3 ? 'forage' : weatherKey === 'rain' ? 'shelter' : 'forage';
  } else if (speciesKey === 'fox') {
    activityBias = timeKey === 'dusk' || timeKey === 'dawn' ? 'patrol' : 'rest';
  }

  return {
    speciesKey,
    enabled: maxCount > 0 && spawnProb > 0.01,
    ambient: spec.ambient,
    spawnProb,
    maxCount,
    vocalProb,
    vocalCooldownSec,
    activityBias
  };
}

export function evaluateEcologyMatrix(env = {}) {
  const out = {};
  for (const key of Object.keys(ECOLOGY_MATRIX.species)) {
    out[key] = evaluateSpeciesEcology(key, env);
  }
  return out;
}

// =========================================================================
// 3. Vocalization Scheduler (Per-Source Cooldown + Global Anti-Chorus)
// =========================================================================

export class VocalizationScheduler {
  constructor(seed = DEFAULT_ECOLOGY_SEED) {
    this._seed = normalizeSeed(seed);
    this._rng = createSeededRng(hashSeed(this._seed, 'vocal'));
    this._mode = 'full';
    this._quietMode = false;
    this._soundEnabled = true;
    this._coachActive = false;
    this._readingActive = false;
    this._breakReminderActive = false;
    this._audioDuck = 0;
    this._indoor = false;

    this._sourceCooldowns = new Map();
    this._speciesCooldowns = new Map();
    this._activeCallUntil = -Infinity;
    this._activeCallSpecies = '';
    this._activeSourceId = '';
    this._lastGlobalCallAt = -Infinity;
    this._nextCheckAt = 0;
    this._totalEmitted = 0;
    this._emitScratch = {
      kind: 'chickadee',
      owner: 'wildlife',
      speciesKey: '',
      sourceId: '',
      x: 0, y: 0, z: 0,
      dist: 0, distance: 0, pan: 0, gain: 0, gainScale: 1, pitch: 1, durationSec: 1, indoor: false
    };
  }

  setSeed(seed) {
    this._seed = normalizeSeed(seed);
    this._rng = createSeededRng(hashSeed(this._seed, 'vocal'));
    return this._seed;
  }

  reset(seed) {
    if (seed !== undefined) this._seed = normalizeSeed(seed);
    this._rng = createSeededRng(hashSeed(this._seed, 'vocal'));
    this._sourceCooldowns.clear();
    this._speciesCooldowns.clear();
    this._activeCallUntil = -Infinity;
    this._activeCallSpecies = '';
    this._activeSourceId = '';
    this._lastGlobalCallAt = -Infinity;
    this._nextCheckAt = 0;
    this._totalEmitted = 0;
    return this._seed;
  }

  setMode(mode) {
    this._mode = normalizeWildlifeMode(mode);
    if (this._mode === 'off') this.cancelActive();
  }

  setGate(patch = {}) {
    if (patch.quietMode !== undefined) this._quietMode = !!patch.quietMode;
    if (patch.soundEnabled !== undefined) this._soundEnabled = !!patch.soundEnabled;
    if (patch.coachActive !== undefined) this._coachActive = !!patch.coachActive;
    if (patch.readingActive !== undefined) this._readingActive = !!patch.readingActive;
    if (patch.breakReminderActive !== undefined) this._breakReminderActive = !!patch.breakReminderActive;
    if (patch.audioDuck !== undefined && Number.isFinite(patch.audioDuck)) {
      this._audioDuck = clamp(patch.audioDuck, 0, 1);
    }
    if (patch.indoor !== undefined) this._indoor = !!patch.indoor;
    if (!this.isBudgetActive()) this.cancelActive();
  }

  cancelActive() {
    this._activeCallUntil = -Infinity;
    this._activeCallSpecies = '';
    this._activeSourceId = '';
  }

  isBudgetActive() {
    if (this._mode === 'off') return false;
    if (this._quietMode) return false;
    if (!this._soundEnabled) return false;
    if (this._coachActive || this._readingActive || this._breakReminderActive) return false;
    if (this._audioDuck >= 0.85) return false;
    return true;
  }

  isCallInProgress(nowSec) {
    return this.isBudgetActive() && nowSec < this._activeCallUntil;
  }

  canSourceVocalize(sourceId, speciesKey, nowSec) {
    if (!this.isBudgetActive()) return false;
    if (!sourceId || !speciesKey) return false;
    // Global anti-chorus: max 1 active nearby call at a time!
    if (nowSec < this._activeCallUntil) return false;
    const modeCfg = ECOLOGY_MATRIX.modeScale[this._mode] || ECOLOGY_MATRIX.modeScale.full;
    const duckExtra = this._audioDuck > 0.05 ? this._audioDuck * 4.0 : 0;
    const minGlobalGap = modeCfg.globalMinGapSec + duckExtra;
    if (nowSec - this._lastGlobalCallAt < minGlobalGap) return false;

    const srcUntil = this._sourceCooldowns.get(sourceId);
    if (srcUntil !== undefined && nowSec < srcUntil) return false;
    const spUntil = this._speciesCooldowns.get(speciesKey);
    if (spUntil !== undefined && nowSec < spUntil) return false;
    return true;
  }

  pruneSource(sourceId) {
    this._sourceCooldowns.delete(sourceId);
    if (this._activeSourceId === sourceId) this.cancelActive();
  }

  clearSources() {
    this._sourceCooldowns.clear();
    this._speciesCooldowns.clear();
    this.cancelActive();
  }

  // Evaluates candidate vocalization deterministically; returns scratch cue or null.
  tryEmit(req) {
    if (!req) return null;
    const nowSec = Number.isFinite(req.nowSec) ? req.nowSec : 0;
    if (!this.canSourceVocalize(req.sourceId, req.speciesKey, nowSec)) return null;

    const spec = ECOLOGY_MATRIX.species[req.speciesKey];
    if (!spec || spec.baseVocalProb <= 0) return null;

    const evalRes = evaluateSpeciesEcology(req.speciesKey, {
      season: req.season,
      timeOfDay: req.timeOfDay,
      weather: req.weather,
      regionKey: req.regionKey,
      quality: req.quality,
      wildlifeMode: this._mode
    });
    if (!evalRes.enabled || evalRes.vocalProb <= 0.001) return null;

    const dx = req.x - (req.listenerX || 0);
    const dy = req.y - (req.listenerY || 0);
    const dz = req.z - (req.listenerZ || 0);
    const dist = Math.hypot(dx, dy, dz);
    const maxDist = Number.isFinite(req.maxDist) ? req.maxDist : spec.vocalMaxDist;
    const effMaxDist = this._indoor ? Math.min(maxDist, 18.0) : maxDist;
    if (dist > effMaxDist) return null;

    // Deterministic seeded roll (only consumed when eligible — never per frame!)
    const roll = this._rng.next();
    if (roll > evalRes.vocalProb) {
      // Short deterministic backoff so we don't roll every frame on the same source.
      this._sourceCooldowns.set(req.sourceId, nowSec + 3.2 + this._rng.next() * 2.4);
      return null;
    }

    const yaw = Number.isFinite(req.listenerYaw) ? req.listenerYaw : 0;
    const relAng = Math.atan2(dx, -dz) - yaw;
    const pan = clamp(Math.sin(relAng) * 0.68, -0.72, 0.72);
    const distGain = clamp(1 - (dist / Math.max(1, effMaxDist)), 0.12, 1.0);
    const indoorMul = this._indoor ? 0.34 : 1.0;
    const duckMul = clamp(1 - this._audioDuck * 0.82, 0.08, 1.0);
    const gain = clamp(distGain * distGain * indoorMul * duckMul * 0.85, 0.02, 0.85);
    const pitch = 0.92 + this._rng.next() * 0.16;
    const dur = spec.vocalDurationSec;

    const jitter = 0.85 + this._rng.next() * 0.45;
    this._sourceCooldowns.set(req.sourceId, nowSec + evalRes.vocalCooldownSec * jitter);
    this._speciesCooldowns.set(req.speciesKey, nowSec + Math.max(8.0, evalRes.vocalCooldownSec * 0.55));
    this._activeCallUntil = nowSec + dur;
    this._activeCallSpecies = req.speciesKey;
    this._activeSourceId = req.sourceId;
    this._lastGlobalCallAt = nowSec;
    this._totalEmitted += 1;

    const out = this._emitScratch;
    out.kind = req.speciesKey === 'chickadee' ? 'chickadee'
      : req.speciesKey === 'squirrel' ? 'squirrel'
      : req.speciesKey === 'deer' ? 'deer-call'
      : req.speciesKey === 'fox' ? 'leaf-rustle'
      : 'chickadee';
    out.owner = 'wildlife';
    out.speciesKey = req.speciesKey;
    out.sourceId = req.sourceId;
    out.x = req.x; out.y = req.y; out.z = req.z;
    out.dist = dist; out.distance = dist;
    out.pan = pan;
    out.gain = gain; out.gainScale = clamp(gain * 1.25, 0.2, 1.2);
    out.pitch = pitch;
    out.durationSec = dur; out.indoor = this._indoor;
    return out;
  }

  getMetrics(nowSec = 0) {
    const active = this.isBudgetActive();
    return {
      vocalBudgetActive: active,
      callInProgress: active && nowSec < this._activeCallUntil,
      activeCallSpecies: (active && nowSec < this._activeCallUntil) ? this._activeCallSpecies : '',
      lastGlobalCallAt: Number.isFinite(this._lastGlobalCallAt) ? this._lastGlobalCallAt : -1,
      totalEmitted: this._totalEmitted,
      sourceCooldownCount: this._sourceCooldowns.size
    };
  }
}

// =========================================================================
// 4. Deterministic Frame-Rate-Independent Behavior Planners
// =========================================================================

function angleDiff(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function isSafeWildlifeGround(x, z, total, canStandFn, allowBankMargin = false) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (!clearOfWalls(x, z, total)) return false;
  // Keep deer/squirrels/foxes off cabin interior & front porch footprint
  const hut = dwellings.hut;
  if (hut && Math.abs(x - hut.x) <= hut.w + 0.85 && z >= hut.z - hut.d - 0.7 && z <= hut.z + 7.25) {
    return false;
  }
  const lib = dwellings.library;
  if (lib && total >= lib.unlock && Math.abs(x - lib.x) <= lib.w + 0.85 && z >= lib.z - lib.d - 0.7 && z <= lib.z + 7.25) {
    return false;
  }
  const s = -z;
  const riverClear = allowBankMargin ? 1.95 : 3.65;
  if (total >= 50 && x >= -52 && x <= 52 && Math.abs(s - riverS(x)) < riverClear) return false;
  if (total >= 365 && lakeRadius(x, z) < 1.14) return false;
  if (!allowBankMargin && typeof canStandFn === 'function' && !canStandFn(x, z)) return false;
  return true;
}

// Deterministic Deer planner: graze / drink / alert / polite yield (for traveler + companion) / rest / greet.
// Uses fixed-step 1/60s substepping so 15 / 30 / 60 fps produce identical paths & turning!
export function createDeerBehaviorState(opts = {}) {
  const seed = hashSeed(opts.seed ?? DEFAULT_ECOLOGY_SEED, 'deer', opts.id || opts.index || 0);
  const rng = createSeededRng(seed);
  const baseX = opts.baseX || 0;
  const baseZ = opts.baseZ ?? -(opts.baseS || 0);
  return {
    id: opts.id || ('deer_' + (opts.index || 0)),
    seed,
    baseX,
    baseZ,
    x: baseX,
    z: baseZ,
    yaw: rng.range(-Math.PI, Math.PI),
    mode: 'graze', // 'graze' | 'drink' | 'alert' | 'yield' | 'rest' | 'greet'
    sideSign: rng.next() < 0.5 ? 1 : -1,
    phaseOffset: rng.range(0, TAU),
    wanderRadius: opts.wanderRadius ?? (opts.cabinEdge ? 1.85 : 1.75),
    tetherRadius: opts.tetherRadius ?? (opts.cabinEdge ? 6.8 : 7.5),
    cabinEdge: !!opts.cabinEdge,
    clearingDrink: !!opts.clearingDrink,
    startX: opts.startX ?? (baseX + 2.4),
    startZ: opts.startZ ?? (baseZ - 2.0),
    waterX: opts.waterX ?? baseX,
    waterZ: opts.waterZ ?? baseZ,
    alertDist: opts.alertDist ?? 7.2,
    yieldDist: opts.yieldDist ?? 4.6,
    companionAlertDist: opts.companionAlertDist ?? 5.6,
    companionYieldDist: opts.companionYieldDist ?? 3.8,
    calmDist: opts.calmDist ?? 6.8,
    yieldTargetX: baseX,
    yieldTargetZ: baseZ,
    hasYieldTarget: false,
    yieldHoldUntil: -1,
    speed: 0,
    walkCycle: rng.range(0, TAU),
    neckZ: -0.15,
    neckY: 0,
    restBlend: 0,
    accumDt: 0,
    simTime: 0,
    avoidCount: 0,
    rippled: false
  };
}

export function resetDeerBehaviorState(bs, seed) {
  const nextSeed = hashSeed(seed ?? DEFAULT_ECOLOGY_SEED, 'deer', bs.id);
  const rng = createSeededRng(nextSeed);
  bs.seed = nextSeed;
  bs.x = bs.baseX;
  bs.z = bs.baseZ;
  bs.yaw = rng.range(-Math.PI, Math.PI);
  bs.mode = 'graze';
  bs.sideSign = rng.next() < 0.5 ? 1 : -1;
  bs.phaseOffset = rng.range(0, TAU);
  bs.yieldTargetX = bs.baseX;
  bs.yieldTargetZ = bs.baseZ;
  bs.hasYieldTarget = false;
  bs.yieldHoldUntil = -1;
  bs.speed = 0;
  bs.walkCycle = rng.range(0, TAU);
  bs.neckZ = -0.15;
  bs.neckY = 0;
  bs.restBlend = 0;
  bs.accumDt = 0;
  bs.simTime = 0;
  bs.avoidCount = 0;
  bs.rippled = false;
}

function pickPoliteYieldTarget(bs, threatX, threatZ, total, canStandFn) {
  const awayX = bs.x - threatX;
  const awayZ = bs.z - threatZ;
  const len = Math.hypot(awayX, awayZ);
  const ux = len > 1e-4 ? awayX / len : Math.cos(bs.yaw);
  const uz = len > 1e-4 ? awayZ / len : -Math.sin(bs.yaw);
  // Tangential sidestep (politely stepping aside along the forest edge instead of running straight away)
  const tx = -uz * bs.sideSign;
  const tz = ux * bs.sideSign;
  // Test deterministic arc candidates: primary sidestep, wider sidestep, opposite sidestep, gentle step-back
  const candidates = _deerYieldAngles;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const dirX = ux * c[0] + tx * c[1];
    const dirZ = uz * c[0] + tz * c[1];
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const dist = c[2];
    const nx = bs.x + (dirX / dLen) * dist;
    const nz = bs.z + (dirZ / dLen) * dist;
    if (Math.hypot(nx - bs.baseX, nz - bs.baseZ) > bs.tetherRadius) continue;
    // Also verify midpoint is clear so deer never cuts through a wall corner or stream
    const mx = (bs.x + nx) * 0.5;
    const mz = (bs.z + nz) * 0.5;
    if (isSafeWildlifeGround(mx, mz, total, canStandFn) && isSafeWildlifeGround(nx, nz, total, canStandFn)) {
      bs.yieldTargetX = nx;
      bs.yieldTargetZ = nz;
      bs.hasYieldTarget = true;
      return true;
    }
  }
  return false;
}

const _deerYieldAngles = Object.freeze([
  Object.freeze([0.55, 0.84, 3.2]),
  Object.freeze([0.78, 0.62, 3.6]),
  Object.freeze([0.55, -0.84, 3.2]),
  Object.freeze([0.92, 0.38, 2.8]),
  Object.freeze([0.92, -0.38, 2.8]),
  Object.freeze([0.30, 0.95, 2.4]),
  Object.freeze([0.30, -0.95, 2.4])
]);

function substepDeer(bs, dt, input) {
  bs.simTime += dt;
  const t = bs.simTime;
  const total = input.total || 0;
  const canStandFn = input.canStandFn || null;
  const soft = !!input.soft;
  const activityBias = input.activityBias || 'graze';

  // Evaluate nearest approaching actor (traveler AND/OR companion orange cat!)
  const travActive = !input.travelerIndoor && !input.travelerFlying;
  const compActive = !!(input.companionActive && !input.companionIndoor);
  const dTrav = travActive ? Math.hypot(input.travelerX - bs.x, input.travelerZ - bs.z) : Infinity;
  const dComp = compActive ? Math.hypot(input.companionX - bs.x, input.companionZ - bs.z) : Infinity;

  const travYield = dTrav < bs.yieldDist;
  const compYield = dComp < bs.companionYieldDist;
  const travAlert = dTrav < bs.alertDist;
  const compAlert = dComp < bs.companionAlertDist;

  // Combined weighted threat position when both traveler and companion are nearby
  let threatX = input.travelerX || 0;
  let threatZ = input.travelerZ || 0;
  let nearestDist = dTrav;
  if (travAlert && compAlert) {
    const wT = 1 / Math.max(0.5, dTrav);
    const wC = 1 / Math.max(0.5, dComp);
    const wSum = wT + wC;
    threatX = (input.travelerX * wT + input.companionX * wC) / wSum;
    threatZ = (input.travelerZ * wT + input.companionZ * wC) / wSum;
    nearestDist = Math.min(dTrav, dComp);
  } else if (compAlert && (!travAlert || dComp < dTrav)) {
    threatX = input.companionX || 0;
    threatZ = input.companionZ || 0;
    nearestDist = dComp;
  }

  const now = input.elapsed ?? t;
  const greeting = now < (input.greetUntil ?? -1);
  const drinking = (now >= (input.drinkStart ?? -99) && now < (input.drinkUntil ?? -99));

  let desiredX = bs.x;
  let desiredZ = bs.z;
  let desiredYaw = bs.yaw;
  let targetSpeed = 0;
  let targetNeckZ = -0.12;
  let targetNeckY = 0;
  let targetRest = 0;

  if (greeting) {
    bs.mode = 'greet';
    desiredYaw = Math.atan2(-(threatZ - bs.z), threatX - bs.x);
    const bow = Math.sin(Math.max(0, (input.greetUntil - now)) * 2.1) * 0.28;
    targetNeckZ = -0.08 - (bow > 0 ? bow : 0);
    targetNeckY = 0.12 * Math.sin(t * 2.4);
    targetSpeed = 0;
  } else if (travYield || compYield || (bs.mode === 'yield' && (bs.hasYieldTarget || t < bs.yieldHoldUntil))) {
    if (bs.mode !== 'yield') {
      bs.mode = 'yield';
      bs.avoidCount += 1;
      bs.hasYieldTarget = false;
    }
    if (!bs.hasYieldTarget || (travYield && Math.hypot(bs.yieldTargetX - threatX, bs.yieldTargetZ - threatZ) < bs.yieldDist * 0.9)) {
      pickPoliteYieldTarget(bs, threatX, threatZ, total, canStandFn);
      bs.yieldHoldUntil = t + 2.8;
    }
    const toTargetX = bs.yieldTargetX - bs.x;
    const toTargetZ = bs.yieldTargetZ - bs.z;
    const rem = Math.hypot(toTargetX, toTargetZ);
    if (bs.hasYieldTarget && rem > 0.22) {
      desiredYaw = Math.atan2(-toTargetZ, toTargetX);
      // Polite unhurried step aside (0.95..1.35 m/s), never erratic fleeing
      targetSpeed = clamp(0.75 + rem * 0.24, 0.65, 1.35);
      targetNeckZ = -0.04 + 0.04 * Math.sin(t * 4.2);
      targetNeckY = clamp(angleDiff(bs.yaw, Math.atan2(-(threatZ - bs.z), threatX - bs.x)) * 0.22, -0.35, 0.35);
    } else {
      bs.hasYieldTarget = false;
      targetSpeed = 0;
      desiredYaw = Math.atan2(-(threatZ - bs.z), threatX - bs.x);
      targetNeckZ = -0.06;
      targetNeckY = 0.08 * Math.sin(t * 1.1);
      if (!travYield && !compYield && nearestDist > bs.calmDist && t >= bs.yieldHoldUntil) {
        bs.mode = 'graze';
      }
    }
  } else if (travAlert || compAlert) {
    bs.mode = 'alert';
    targetSpeed = 0;
    const lookYaw = Math.atan2(-(threatZ - bs.z), threatX - bs.x);
    const diff = angleDiff(bs.yaw, lookYaw);
    desiredYaw = Math.abs(diff) > 0.65 ? lookYaw : bs.yaw;
    targetNeckZ = -0.04 + 0.03 * Math.sin(t * 1.9);
    targetNeckY = clamp(diff * 0.45, -0.45, 0.45);
  } else if (drinking || (bs.clearingDrink && !travAlert && !compAlert)) {
    bs.mode = 'drink';
    const cycle = drinking ? clamp((now - input.drinkStart) / 7.2, 0, 1) : ((t * 0.075 + bs.phaseOffset * 0.16) % 1);
    const approach = clamp(cycle / 0.32, 0, 1);
    const drinkPhase = cycle >= 0.32 && cycle < 0.76 ? Math.sin(((cycle - 0.32) / 0.44) * Math.PI) : 0;
    const walkBack = cycle >= 0.76 ? clamp((cycle - 0.76) / 0.24, 0, 1) : 0;
    const mixPos = cycle < 0.32 ? approach : (cycle < 0.76 ? 1 : 1 - walkBack);
    desiredX = bs.startX + (bs.baseX - bs.startX) * mixPos;
    desiredZ = bs.startZ + (bs.baseZ - bs.startZ) * mixPos;
    const toWaterYaw = Math.atan2(-(bs.waterZ - bs.z), bs.waterX - bs.x);
    const moveDx = desiredX - bs.x, moveDz = desiredZ - bs.z;
    const moveDist = Math.hypot(moveDx, moveDz);
    if (moveDist > 0.08) {
      desiredYaw = Math.atan2(-moveDz, moveDx);
      targetSpeed = clamp(moveDist * 1.5, 0.25, 1.05);
    } else {
      desiredYaw = toWaterYaw;
      targetSpeed = 0;
    }
    targetNeckZ = -0.10 - 1.48 * drinkPhase + 0.04 * Math.sin(t * 3.2) * (1 - drinkPhase);
    targetNeckY = 0.16 * Math.sin(t * 0.85 + bs.phaseOffset) * (1 - drinkPhase);
    if (drinkPhase > 0.72 && !bs.rippled) {
      bs.rippled = true;
      input.onRipple?.(bs.waterX, bs.waterZ);
    }
    if (drinkPhase < 0.15) bs.rippled = false;
  } else if (activityBias === 'rest' && Math.sin(t * 0.14 + bs.phaseOffset) > 0.25) {
    bs.mode = 'rest';
    targetSpeed = 0;
    targetRest = 1;
    targetNeckZ = -0.22 + 0.03 * Math.sin(t * 1.3);
    targetNeckY = 0.14 * Math.sin(t * 0.55 + bs.phaseOffset);
  } else {
    bs.mode = 'graze';
    const phase = 0.28 * t + bs.phaseOffset;
    desiredX = bs.baseX + Math.cos(phase) * bs.wanderRadius;
    desiredZ = bs.baseZ + Math.sin(phase) * (bs.wanderRadius * 0.62);
    const dx = desiredX - bs.x, dz = desiredZ - bs.z;
    const dist = Math.hypot(dx, dz);
    const gSin = Math.sin(phase * 2.4);
    const grazingPause = gSin > 0.35;
    if (dist > 0.18 && !grazingPause) {
      desiredYaw = Math.atan2(-dz, dx);
      targetSpeed = clamp(dist * 0.65, 0.28, 0.72);
    } else {
      targetSpeed = 0;
    }
    const graze = gSin > 0 ? gSin * gSin : 0;
    targetNeckZ = -0.11 + 0.05 * Math.sin(3.4 * t + phase) - 1.46 * graze;
    targetNeckY = 0.18 * Math.sin(t * 0.75 + bs.phaseOffset);
  }

  // Smooth curved-arc turning (rate-limited yaw, never instant turret snap!)
  const maxYawRate = bs.mode === 'yield' ? 2.1 : 1.45;
  const dYaw = angleDiff(bs.yaw, desiredYaw);
  const maxStepYaw = maxYawRate * dt;
  bs.yaw = angleDiff(0, bs.yaw + (soft ? dYaw : clamp(dYaw, -maxStepYaw, maxStepYaw)));

  // Move along facing arc only when reasonably aligned
  const align = Math.max(0.15, Math.cos(clamp(Math.abs(dYaw), 0, Math.PI * 0.5)));
  const effTargetSpeed = soft ? 0 : targetSpeed * align;
  bs.speed += (effTargetSpeed - bs.speed) * (1 - Math.exp(-5.5 * dt));

  if (bs.speed > 0.015) {
    const step = bs.speed * dt;
    const nx = bs.x + Math.cos(bs.yaw) * step;
    const nz = bs.z - Math.sin(bs.yaw) * step;
    if (isSafeWildlifeGround(nx, nz, total, canStandFn, bs.mode === 'drink')) {
      bs.x = nx;
      bs.z = nz;
    } else if (bs.mode === 'yield') {
      // Re-pick clean sidestep around obstacle
      bs.hasYieldTarget = false;
      bs.speed *= 0.4;
    } else {
      bs.speed *= 0.5;
    }
    bs.walkCycle += bs.speed * dt * 4.4;
  }

  const neckLerp = 1 - Math.exp(-5.0 * dt);
  bs.neckZ += (targetNeckZ - bs.neckZ) * neckLerp;
  bs.neckY += (targetNeckY - bs.neckY) * neckLerp;
  bs.restBlend += (targetRest - bs.restBlend) * (1 - Math.exp(-2.2 * dt));
}

export function stepDeerBehavior(bs, dt, input) {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  bs.accumDt += safeDt;
  let steps = 0;
  while (bs.accumDt >= FIXED_ECO_DT - 1e-9 && steps < 10) {
    substepDeer(bs, FIXED_ECO_DT, input);
    bs.accumDt -= FIXED_ECO_DT;
    steps++;
  }
  // If dt === 0 (paused/initial frame), still refresh orientation once safely
  if (steps === 0 && bs.simTime === 0) {
    substepDeer(bs, 0, input);
  }
  return bs;
}

// Deterministic Chickadee planner: perch / hop / flit between porch railings, posts & branches.
export function createChickadeeState(opts = {}) {
  const seed = hashSeed(opts.seed ?? DEFAULT_ECOLOGY_SEED, 'chickadee', opts.id || 0);
  const rng = createSeededRng(seed);
  const perches = Array.isArray(opts.perches) && opts.perches.length ? opts.perches : [{ x: -9.1, y: 2.565, z: -27.97, yaw: 0.4, kind: 'railing' }];
  const startIdx = opts.startIndex ?? (rng.int(0, perches.length - 1));
  const p0 = perches[startIdx];
  return {
    id: opts.id || 'chickadee_0',
    seed,
    perches,
    perchIdx: startIdx,
    targetIdx: startIdx,
    x: p0.x,
    y: p0.y,
    z: p0.z,
    yaw: p0.yaw ?? 0,
    mode: 'perch', // 'perch' | 'hop' | 'flit'
    modeTimer: 0,
    modeDur: rng.range(3.2, 6.8),
    hopPhase: 0,
    flitStartX: p0.x, flitStartY: p0.y, flitStartZ: p0.z,
    flitEndX: p0.x, flitEndY: p0.y, flitEndZ: p0.z,
    flitArcH: 0.9,
    headYaw: 0,
    headPitch: 0,
    tailPitch: 0,
    wingFlap: 0,
    rngState: rng.getState(),
    accumDt: 0,
    simTime: 0
  };
}

export function resetChickadeeState(cs, seed) {
  const nextSeed = hashSeed(seed ?? DEFAULT_ECOLOGY_SEED, 'chickadee', cs.id);
  const rng = createSeededRng(nextSeed);
  cs.seed = nextSeed;
  const startIdx = rng.int(0, Math.max(0, cs.perches.length - 1));
  const p0 = cs.perches[startIdx];
  cs.perchIdx = startIdx;
  cs.targetIdx = startIdx;
  cs.x = p0.x; cs.y = p0.y; cs.z = p0.z;
  cs.yaw = p0.yaw ?? 0;
  cs.mode = 'perch';
  cs.modeTimer = 0;
  cs.modeDur = rng.range(3.2, 6.8);
  cs.hopPhase = 0;
  cs.headYaw = 0; cs.headPitch = 0; cs.tailPitch = 0; cs.wingFlap = 0;
  cs.rngState = rng.getState();
  cs.accumDt = 0;
  cs.simTime = 0;
}

function nextChickadeeRand(cs) {
  let s = (cs.rngState + 0x6D2B79F5) | 0;
  cs.rngState = s >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function startChickadeeFlit(cs, nextIdx, speedScale = 1.0) {
  const dest = cs.perches[nextIdx];
  if (!dest) return;
  cs.targetIdx = nextIdx;
  cs.mode = 'flit';
  cs.modeTimer = 0;
  cs.flitStartX = cs.x; cs.flitStartY = cs.y; cs.flitStartZ = cs.z;
  cs.flitEndX = dest.x; cs.flitEndY = dest.y; cs.flitEndZ = dest.z;
  const dist = Math.hypot(dest.x - cs.x, dest.y - cs.y, dest.z - cs.z);
  cs.modeDur = clamp((dist / (3.4 * speedScale)) + 0.25, 0.45, 2.4);
  cs.flitArcH = clamp(0.45 + dist * 0.16, 0.45, 1.9);
}

function substepChickadee(cs, dt, input) {
  cs.simTime += dt;
  const soft = !!input.soft;
  const perches = cs.perches;
  const cur = perches[cs.perchIdx];

  // Polite flit away if traveler or companion comes very close while perched
  if (cs.mode !== 'flit' && perches.length > 1 && !soft) {
    const dTrav = !input.travelerIndoor && !input.travelerFlying
      ? Math.hypot((input.travelerX || 0) - cs.x, (input.travelerZ || 0) - cs.z) : Infinity;
    const dComp = input.companionActive && !input.companionIndoor
      ? Math.hypot((input.companionX || 0) - cs.x, (input.companionZ || 0) - cs.z) : Infinity;
    if (dTrav < 2.15 || dComp < 2.0) {
      let bestIdx = -1, bestDist = -1;
      for (let i = 0; i < perches.length; i++) {
        if (i === cs.perchIdx) continue;
        const p = perches[i];
        const d1 = Math.hypot(p.x - (input.travelerX || 0), p.z - (input.travelerZ || 0));
        const d2 = input.companionActive ? Math.hypot(p.x - (input.companionX || 0), p.z - (input.companionZ || 0)) : Infinity;
        const score = Math.min(d1, d2);
        if (score > bestDist) { bestDist = score; bestIdx = i; }
      }
      if (bestIdx >= 0) {
        startChickadeeFlit(cs, bestIdx, 1.25);
      }
    }
  }

  cs.modeTimer += dt;
  if (cs.mode === 'flit') {
    const u = clamp(cs.modeTimer / Math.max(0.1, cs.modeDur), 0, 1);
    const s = u * u * (3 - 2 * u);
    cs.x = cs.flitStartX + (cs.flitEndX - cs.flitStartX) * s;
    cs.z = cs.flitStartZ + (cs.flitEndZ - cs.flitStartZ) * s;
    const linearY = cs.flitStartY + (cs.flitEndY - cs.flitStartY) * s;
    cs.y = linearY + Math.sin(u * Math.PI) * cs.flitArcH;
    const dx = cs.flitEndX - cs.flitStartX;
    const dz = cs.flitEndZ - cs.flitStartZ;
    if (dx * dx + dz * dz > 1e-4) {
      const targetYaw = Math.atan2(-dz, dx);
      cs.yaw += angleDiff(cs.yaw, targetYaw) * Math.min(1, dt * 10);
    }
    cs.wingFlap = soft ? 0.15 : Math.sin(cs.simTime * 26.0) * 0.92;
    cs.tailPitch = -0.14;
    cs.headYaw = 0;
    cs.headPitch = 0.08;
    if (u >= 1) {
      cs.perchIdx = cs.targetIdx;
      const landed = perches[cs.perchIdx];
      cs.x = landed.x; cs.y = landed.y; cs.z = landed.z;
      cs.mode = 'perch';
      cs.modeTimer = 0;
      cs.modeDur = 3.2 + nextChickadeeRand(cs) * 4.8;
      cs.wingFlap = 0;
    }
  } else if (cs.mode === 'hop') {
    const u = clamp(cs.modeTimer / Math.max(0.1, cs.modeDur), 0, 1);
    const hopSin = Math.sin(u * Math.PI);
    const slide = Math.sin(u * Math.PI * 0.5) * (cs.hopOffset || 0);
    cs.x = cur.x + Math.cos(cur.yaw || 0) * slide;
    cs.z = cur.z - Math.sin(cur.yaw || 0) * slide;
    cs.y = cur.y + (soft ? 0 : hopSin * 0.11);
    cs.wingFlap = soft ? 0 : hopSin * 0.35;
    cs.tailPitch = 0.18 * hopSin;
    if (u >= 1) {
      cs.x = cur.x; cs.y = cur.y; cs.z = cur.z;
      cs.mode = 'perch';
      cs.modeTimer = 0;
      cs.modeDur = 2.6 + nextChickadeeRand(cs) * 4.4;
      cs.wingFlap = 0;
    }
  } else {
    // Perched calmly on railing / fence post / tree branch
    cs.x = cur.x;
    cs.y = cur.y;
    cs.z = cur.z;
    cs.wingFlap *= 0.8;
    const tick = Math.floor(cs.simTime * 0.85);
    const lookAngle = Math.sin(tick * 2.7 + (cs.seed & 255)) * 0.42;
    cs.headYaw += (lookAngle - cs.headYaw) * Math.min(1, dt * 6);
    cs.headPitch = soft ? 0 : Math.sin(cs.simTime * 1.9 + (cs.seed & 31)) * 0.10;
    cs.tailPitch = soft ? 0 : 0.08 * Math.sin(cs.simTime * 3.1);
    if (!soft && cs.modeTimer >= cs.modeDur) {
      const r = nextChickadeeRand(cs);
      const shelter = input.activityBias === 'shelter-perch';
      if (!shelter && perches.length > 1 && r < 0.55) {
        const nextIdx = (cs.perchIdx + 1 + Math.floor(nextChickadeeRand(cs) * (perches.length - 1))) % perches.length;
        startChickadeeFlit(cs, nextIdx, 1.0);
      } else {
        cs.mode = 'hop';
        cs.modeTimer = 0;
        cs.modeDur = 0.42;
        cs.hopOffset = (nextChickadeeRand(cs) < 0.5 ? 1 : -1) * (cur.kind === 'railing' ? 0.24 : 0.12);
      }
    }
  }
}

export function stepChickadeeBehavior(cs, dt, input) {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  cs.accumDt += safeDt;
  let steps = 0;
  while (cs.accumDt >= FIXED_ECO_DT - 1e-9 && steps < 10) {
    substepChickadee(cs, FIXED_ECO_DT, input);
    cs.accumDt -= FIXED_ECO_DT;
    steps++;
  }
  if (steps === 0 && cs.simTime === 0) substepChickadee(cs, 0, input);
  return cs;
}

// Deterministic Squirrel planner: short-distance acorn/pinecone foraging & smooth trunk darting.
export function createSquirrelState(opts = {}) {
  const seed = hashSeed(opts.seed ?? DEFAULT_ECOLOGY_SEED, 'squirrel', opts.id || 0);
  const rng = createSeededRng(seed);
  const trunkX = opts.trunkX || 0;
  const trunkZ = opts.trunkZ || 0;
  const ang = rng.range(0, TAU);
  const r0 = rng.range(0.95, 1.85);
  return {
    id: opts.id || 'squirrel_0',
    seed,
    trunkX,
    trunkZ,
    trunkRadius: opts.trunkRadius ?? 0.32,
    hasTrunk: opts.hasTrunk !== false,
    x: trunkX + Math.cos(ang) * r0,
    z: trunkZ + Math.sin(ang) * r0,
    climbHeight: 0,
    trunkAngle: ang,
    yaw: ang + Math.PI * 0.5,
    mode: 'forage', // 'forage' | 'nibble' | 'dart' | 'climbUp' | 'trunkPerch' | 'climbDown'
    modeTimer: 0,
    modeDur: rng.range(2.2, 4.5),
    targetX: trunkX + Math.cos(ang + 0.7) * 1.4,
    targetZ: trunkZ + Math.sin(ang + 0.7) * 1.4,
    targetClimbH: rng.range(1.45, 2.25),
    speed: 0,
    hopPhase: 0,
    pitch: 0,
    tailCurl: 0.25,
    shadowScale: 1,
    rngState: rng.getState(),
    accumDt: 0,
    simTime: 0
  };
}

export function resetSquirrelState(sq, seed) {
  const nextSeed = hashSeed(seed ?? DEFAULT_ECOLOGY_SEED, 'squirrel', sq.id);
  const rng = createSeededRng(nextSeed);
  sq.seed = nextSeed;
  const ang = rng.range(0, TAU);
  const r0 = rng.range(0.95, 1.85);
  sq.x = sq.trunkX + Math.cos(ang) * r0;
  sq.z = sq.trunkZ + Math.sin(ang) * r0;
  sq.climbHeight = 0;
  sq.trunkAngle = ang;
  sq.yaw = ang + Math.PI * 0.5;
  sq.mode = 'forage';
  sq.modeTimer = 0;
  sq.modeDur = rng.range(2.2, 4.5);
  sq.targetX = sq.trunkX + Math.cos(ang + 0.7) * 1.4;
  sq.targetZ = sq.trunkZ + Math.sin(ang + 0.7) * 1.4;
  sq.targetClimbH = rng.range(1.45, 2.25);
  sq.speed = 0; sq.hopPhase = 0; sq.pitch = 0; sq.tailCurl = 0.25; sq.shadowScale = 1;
  sq.rngState = rng.getState();
  sq.accumDt = 0;
  sq.simTime = 0;
}

function nextSqRand(sq) {
  let s = (sq.rngState + 0x6D2B79F5) | 0;
  sq.rngState = s >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pickForageTarget(sq, total, canStandFn) {
  for (let i = 0; i < 6; i++) {
    const a = nextSqRand(sq) * TAU;
    const r = 0.85 + nextSqRand(sq) * 1.65;
    const nx = sq.trunkX + Math.cos(a) * r;
    const nz = sq.trunkZ + Math.sin(a) * r;
    if (isSafeWildlifeGround(nx, nz, total, canStandFn)) {
      sq.targetX = nx;
      sq.targetZ = nz;
      return;
    }
  }
  sq.targetX = sq.trunkX + sq.trunkRadius + 0.85;
  sq.targetZ = sq.trunkZ;
}

function substepSquirrel(sq, dt, input) {
  sq.simTime += dt;
  const soft = !!input.soft;
  const total = input.total || 0;
  const canStandFn = input.canStandFn || null;
  const dTrav = !input.travelerIndoor && !input.travelerFlying
    ? Math.hypot((input.travelerX || 0) - sq.x, (input.travelerZ || 0) - sq.z) : Infinity;
  const dComp = input.companionActive && !input.companionIndoor
    ? Math.hypot((input.companionX || 0) - sq.x, (input.companionZ || 0) - sq.z) : Infinity;
  const threatDist = Math.min(dTrav, dComp);

  if (!soft && sq.hasTrunk && threatDist < 3.8 && (sq.mode === 'forage' || sq.mode === 'nibble')) {
    sq.mode = 'dart';
    sq.modeTimer = 0;
    sq.targetClimbH = 1.55 + nextSqRand(sq) * 0.75;
  }

  sq.modeTimer += dt;
  if (sq.mode === 'dart') {
    const angToSq = Math.atan2(sq.z - sq.trunkZ, sq.x - sq.trunkX);
    const tx = sq.trunkX + Math.cos(angToSq) * (sq.trunkRadius + 0.14);
    const tz = sq.trunkZ + Math.sin(angToSq) * (sq.trunkRadius + 0.14);
    const dx = tx - sq.x, dz = tz - sq.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.14) {
      const targetYaw = Math.atan2(-dz, dx);
      sq.yaw += angleDiff(sq.yaw, targetYaw) * Math.min(1, dt * 12);
      const step = Math.min(dist, 2.45 * dt);
      sq.x += (dx / dist) * step;
      sq.z += (dz / dist) * step;
      sq.speed = 2.45;
      sq.hopPhase += dt * 14;
      sq.pitch = 0.08;
    } else {
      sq.trunkAngle = angToSq;
      sq.mode = 'climbUp';
      sq.modeTimer = 0;
    }
    sq.climbHeight = 0;
    sq.shadowScale = 1;
  } else if (sq.mode === 'climbUp') {
    sq.climbHeight = Math.min(sq.targetClimbH, sq.climbHeight + 1.85 * dt);
    sq.trunkAngle += 1.45 * dt; // Smooth spiral around bark
    sq.x = sq.trunkX + Math.cos(sq.trunkAngle) * (sq.trunkRadius + 0.08);
    sq.z = sq.trunkZ + Math.sin(sq.trunkAngle) * (sq.trunkRadius + 0.08);
    sq.yaw = -sq.trunkAngle + Math.PI * 0.5;
    sq.pitch = 1.18;
    sq.speed = 1.85;
    sq.hopPhase += dt * 13;
    sq.shadowScale = clamp(1 - sq.climbHeight / 1.1, 0, 1);
    if (sq.climbHeight >= sq.targetClimbH - 0.02) {
      sq.mode = 'trunkPerch';
      sq.modeTimer = 0;
      sq.modeDur = 2.8 + nextSqRand(sq) * 3.0;
    }
  } else if (sq.mode === 'trunkPerch') {
    sq.x = sq.trunkX + Math.cos(sq.trunkAngle) * (sq.trunkRadius + 0.08);
    sq.z = sq.trunkZ + Math.sin(sq.trunkAngle) * (sq.trunkRadius + 0.08);
    sq.pitch = -0.35;
    sq.speed = 0;
    sq.tailCurl = 0.35 + 0.14 * Math.sin(sq.simTime * 4.8);
    sq.shadowScale = 0;
    if (!soft && sq.modeTimer >= sq.modeDur && threatDist > 4.6) {
      sq.mode = 'climbDown';
      sq.modeTimer = 0;
    }
  } else if (sq.mode === 'climbDown') {
    sq.climbHeight = Math.max(0, sq.climbHeight - 1.65 * dt);
    sq.trunkAngle -= 1.15 * dt;
    sq.x = sq.trunkX + Math.cos(sq.trunkAngle) * (sq.trunkRadius + 0.10);
    sq.z = sq.trunkZ + Math.sin(sq.trunkAngle) * (sq.trunkRadius + 0.10);
    sq.yaw = -sq.trunkAngle - Math.PI * 0.5;
    sq.pitch = -1.12;
    sq.speed = 1.65;
    sq.hopPhase += dt * 11;
    sq.shadowScale = clamp(1 - sq.climbHeight / 1.1, 0, 1);
    if (sq.climbHeight <= 0.01) {
      sq.climbHeight = 0;
      sq.pitch = 0;
      sq.mode = 'forage';
      sq.modeTimer = 0;
      pickForageTarget(sq, total, canStandFn);
    }
  } else if (sq.mode === 'nibble') {
    sq.climbHeight = 0;
    sq.speed = 0;
    sq.pitch = 0.42 + (soft ? 0 : 0.08 * Math.sin(sq.simTime * 9.5));
    sq.tailCurl = 0.45 + (soft ? 0 : 0.10 * Math.sin(sq.simTime * 3.4));
    sq.shadowScale = 1;
    if (!soft && sq.modeTimer >= sq.modeDur) {
      if (sq.hasTrunk && nextSqRand(sq) < 0.22) {
        sq.mode = 'dart';
        sq.modeTimer = 0;
        sq.targetClimbH = 1.45 + nextSqRand(sq) * 0.7;
      } else {
        sq.mode = 'forage';
        sq.modeTimer = 0;
        pickForageTarget(sq, total, canStandFn);
      }
    }
  } else {
    // 'forage' scurry along ground around trunk
    sq.climbHeight = 0;
    sq.shadowScale = 1;
    const dx = sq.targetX - sq.x, dz = sq.targetZ - sq.z;
    const dist = Math.hypot(dx, dz);
    if (!soft && dist > 0.12) {
      const targetYaw = Math.atan2(-dz, dx);
      sq.yaw += angleDiff(sq.yaw, targetYaw) * Math.min(1, dt * 10);
      const step = Math.min(dist, 1.38 * dt);
      const nx = sq.x + (dx / dist) * step;
      const nz = sq.z + (dz / dist) * step;
      if (isSafeWildlifeGround(nx, nz, total, canStandFn)) {
        sq.x = nx; sq.z = nz;
      } else {
        pickForageTarget(sq, total, canStandFn);
      }
      sq.speed = 1.38;
      sq.hopPhase += dt * 11.5;
      sq.pitch = 0.06;
      sq.tailCurl = 0.22 + 0.12 * Math.sin(sq.hopPhase);
    } else {
      sq.mode = 'nibble';
      sq.modeTimer = 0;
      sq.modeDur = 1.8 + nextSqRand(sq) * 2.6;
      sq.speed = 0;
    }
  }
}

export function stepSquirrelBehavior(sq, dt, input) {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  sq.accumDt += safeDt;
  let steps = 0;
  while (sq.accumDt >= FIXED_ECO_DT - 1e-9 && steps < 10) {
    substepSquirrel(sq, FIXED_ECO_DT, input);
    sq.accumDt -= FIXED_ECO_DT;
    steps++;
  }
  if (steps === 0 && sq.simTime === 0) substepSquirrel(sq, 0, input);
  return sq;
}

// Deterministic Woodland Fox planner: calm forest-edge patrol, sit-listen, polite retreat.
export function createFoxState(opts = {}) {
  const seed = hashSeed(opts.seed ?? DEFAULT_ECOLOGY_SEED, 'fox', opts.id || 0);
  const rng = createSeededRng(seed);
  const baseX = opts.baseX || 0;
  const baseZ = opts.baseZ || 0;
  return {
    id: opts.id || 'fox_0',
    seed,
    baseX,
    baseZ,
    x: baseX,
    z: baseZ,
    yaw: rng.range(-Math.PI, Math.PI),
    mode: 'patrol', // 'patrol' | 'sit' | 'yield'
    phaseOffset: rng.range(0, TAU),
    sideSign: rng.next() < 0.5 ? 1 : -1,
    speed: 0,
    walkCycle: 0,
    sitBlend: 0,
    headYaw: 0,
    accumDt: 0,
    simTime: 0
  };
}

export function resetFoxState(fx, seed) {
  const nextSeed = hashSeed(seed ?? DEFAULT_ECOLOGY_SEED, 'fox', fx.id);
  const rng = createSeededRng(nextSeed);
  fx.seed = nextSeed;
  fx.x = fx.baseX; fx.z = fx.baseZ;
  fx.yaw = rng.range(-Math.PI, Math.PI);
  fx.mode = 'patrol';
  fx.phaseOffset = rng.range(0, TAU);
  fx.sideSign = rng.next() < 0.5 ? 1 : -1;
  fx.speed = 0; fx.walkCycle = 0; fx.sitBlend = 0; fx.headYaw = 0;
  fx.accumDt = 0; fx.simTime = 0;
}

function substepFox(fx, dt, input) {
  fx.simTime += dt;
  const t = fx.simTime;
  const soft = !!input.soft;
  const total = input.total || 0;
  const canStandFn = input.canStandFn || null;
  const dTrav = !input.travelerIndoor && !input.travelerFlying
    ? Math.hypot((input.travelerX || 0) - fx.x, (input.travelerZ || 0) - fx.z) : Infinity;
  const dComp = input.companionActive && !input.companionIndoor
    ? Math.hypot((input.companionX || 0) - fx.x, (input.companionZ || 0) - fx.z) : Infinity;
  const threatDist = Math.min(dTrav, dComp);
  const threatX = dComp < dTrav ? (input.companionX || 0) : (input.travelerX || 0);
  const threatZ = dComp < dTrav ? (input.companionZ || 0) : (input.travelerZ || 0);

  let targetYaw = fx.yaw;
  let targetSpeed = 0;
  let targetSit = 0;

  if (threatDist < 4.8) {
    fx.mode = 'yield';
    const ax = fx.x - threatX, az = fx.z - threatZ;
    const al = Math.hypot(ax, az) || 1;
    const tx = -az / al * fx.sideSign, tz = ax / al * fx.sideSign;
    targetYaw = Math.atan2(-(az / al * 0.72 + tz * 0.68), ax / al * 0.72 + tx * 0.68);
    targetSpeed = soft ? 0 : 1.25;
  } else {
    const cyc = (t * 0.14 + fx.phaseOffset) % 1;
    if (cyc > 0.65 || input.activityBias === 'rest') {
      fx.mode = 'sit';
      targetSit = 1;
      targetSpeed = 0;
      fx.headYaw = soft ? 0 : Math.sin(t * 1.1 + fx.phaseOffset) * 0.35;
    } else {
      fx.mode = 'patrol';
      const ph = t * 0.24 + fx.phaseOffset;
      const gx = fx.baseX + Math.cos(ph) * 2.1;
      const gz = fx.baseZ + Math.sin(ph) * 1.4;
      const dx = gx - fx.x, dz = gz - fx.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.16 && !soft) {
        targetYaw = Math.atan2(-dz, dx);
        targetSpeed = clamp(dist * 0.55, 0.3, 0.78);
      }
      fx.headYaw = soft ? 0 : Math.sin(t * 0.9) * 0.18;
    }
  }

  const dYaw = angleDiff(fx.yaw, targetYaw);
  fx.yaw += soft ? dYaw : clamp(dYaw, -2.0 * dt, 2.0 * dt);
  fx.speed += (targetSpeed - fx.speed) * (1 - Math.exp(-5.0 * dt));
  if (fx.speed > 0.02) {
    const nx = fx.x + Math.cos(fx.yaw) * fx.speed * dt;
    const nz = fx.z - Math.sin(fx.yaw) * fx.speed * dt;
    if (Math.hypot(nx - fx.baseX, nz - fx.baseZ) <= 6.5 && isSafeWildlifeGround(nx, nz, total, canStandFn)) {
      fx.x = nx; fx.z = nz;
    }
    fx.walkCycle += fx.speed * dt * 5.2;
  }
  fx.sitBlend += (targetSit - fx.sitBlend) * (1 - Math.exp(-3.0 * dt));
}

export function stepFoxBehavior(fx, dt, input) {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  fx.accumDt += safeDt;
  let steps = 0;
  while (fx.accumDt >= FIXED_ECO_DT - 1e-9 && steps < 10) {
    substepFox(fx, FIXED_ECO_DT, input);
    fx.accumDt -= FIXED_ECO_DT;
    steps++;
  }
  if (steps === 0 && fx.simTime === 0) substepFox(fx, 0, input);
  return fx;
}

// =========================================================================
// 5. Daily First-Observation Paper Nature Notes Detector
// =========================================================================

export class ObservationTracker {
  constructor(opts = {}) {
    this._onFirstObservation = typeof opts.onFirstObservation === 'function' ? opts.onFirstObservation : null;
    this._todayDateKey = typeof opts.todayDateKey === 'string' ? opts.todayDateKey : '';
    this._observedToday = new Set();
    this._dwellMap = new Map();
    this._sampleMode = false;
  }

  setFirstObservationHandler(fn) {
    this._onFirstObservation = typeof fn === 'function' ? fn : null;
  }

  setSampleMode(on) {
    this._sampleMode = !!on;
    if (this._sampleMode) {
      this._dwellMap.clear();
    }
  }

  setTodayDateKey(dateKey) {
    if (typeof dateKey !== 'string' || !dateKey) return;
    if (this._todayDateKey && this._todayDateKey !== dateKey) {
      this._observedToday.clear();
      this._dwellMap.clear();
    }
    this._todayDateKey = dateKey;
  }

  syncObservedToday(dateKey, observedList) {
    if (typeof dateKey === 'string' && dateKey) {
      if (this._todayDateKey && this._todayDateKey !== dateKey) {
        this._observedToday.clear();
        this._dwellMap.clear();
      }
      this._todayDateKey = dateKey;
    }
    this._observedToday.clear();
    if (Array.isArray(observedList)) {
      for (let i = 0; i < observedList.length; i++) {
        const sp = observedList[i];
        if (OBSERVATION_SPECIES_SET.has(sp)) this._observedToday.add(sp);
      }
    }
  }

  clearObservations() {
    this._observedToday.clear();
    this._dwellMap.clear();
  }

  hasObservedToday(speciesKey) {
    return this._observedToday.has(speciesKey);
  }

  getObservedToday() {
    return Array.from(this._observedToday);
  }

  // Purely observational daily first-sighting detector — ZERO work minutes, ZERO medals, ZERO timers.
  accumulateProximity(speciesKey, { dist, maxDist, dwellRequired = 0.65, dt = 0, isQuiet = true, regionKey = 'valley', weather = 'clear', timeOfDay = 'day' }) {
    if (this._sampleMode) return null;
    if (!OBSERVATION_SPECIES_SET.has(speciesKey)) return null;
    if (this._observedToday.has(speciesKey)) return null;

    const prev = this._dwellMap.get(speciesKey) || 0;
    if (isQuiet && dist <= maxDist && dt > 0) {
      const next = prev + dt;
      if (next >= dwellRequired) {
        this._dwellMap.delete(speciesKey);
        this._observedToday.add(speciesKey);
        const safeRegion = VALID_REGION_SET.has(regionKey) ? regionKey : 'valley';
        const safeWeather = VALID_WEATHER_SET.has(weather) ? weather : 'clear';
        const safeTime = VALID_TIME_SET.has(timeOfDay) ? timeOfDay : 'day';
        const payload = {
          speciesKey,
          regionKey: safeRegion,
          weather: safeWeather,
          timeOfDay: safeTime
        };
        if (this._onFirstObservation) {
          this._onFirstObservation(payload);
        }
        return payload;
      }
      this._dwellMap.set(speciesKey, next);
    } else if (prev > 0) {
      const decayed = Math.max(0, prev - dt * 0.6);
      if (decayed <= 0.001) this._dwellMap.delete(speciesKey);
      else this._dwellMap.set(speciesKey, decayed);
    }
    return null;
  }
}

// =========================================================================
// 6. EcologyController (Unified Orchestrator for park.js / walk.js / wildlife.js)
// =========================================================================

export class EcologyController {
  constructor(park, opts = {}) {
    this.park = park || null;
    this.seed = normalizeSeed(opts.seed ?? DEFAULT_ECOLOGY_SEED);
    this.wildlifeMode = normalizeWildlifeMode(opts.wildlifeMode ?? 'full');
    this.quietMode = !!opts.quietMode;
    this.soundEnabled = opts.soundEnabled !== false;
    this.sampleMode = !!opts.sampleMode;
    this.disposed = false;

    this.rng = createSeededRng(this.seed);
    this.vocalization = new VocalizationScheduler(this.seed);
    this.vocalization.setMode(this.wildlifeMode);
    this.vocalization.setGate({
      quietMode: this.quietMode,
      soundEnabled: this.soundEnabled
    });
    this.observations = new ObservationTracker({
      onFirstObservation: opts.onFirstObservation || null,
      todayDateKey: opts.todayDateKey || park?.atlas?.today || ''
    });

    this._onVocalize = typeof opts.onVocalize === 'function' ? opts.onVocalize : null;
    this._getCompanionStateFn = typeof opts.getCompanionState === 'function' ? opts.getCompanionState : null;
    this._companionPose = { active: false, x: 0, y: 0, z: 0, yaw: 0, speed: 0, indoor: false, hasExplicit: false };
    this._vocalScanAcc = 0;
    this._obsScanAcc = 0;
    this._pruneScanAcc = 0;
    this._lastIndoor = null;
    this._simTime = 0;
    this._listeners = new Set();
    this._audioHandles = new Set();
    this._speciesMinDist = Object.create(null);
    this._vocalReqScratch = {
      sourceId: '', speciesKey: '', x: 0, y: 0, z: 0,
      listenerX: 0, listenerY: 0, listenerZ: 0, listenerYaw: 0,
      nowSec: 0, season: 1, weather: 'clear', timeOfDay: 'day', regionKey: 'valley', quality: 0
    };
    this._obsOptScratch = {
      dist: Infinity, maxDist: 12, dwellRequired: 0.65, dt: 0,
      isQuiet: true, regionKey: 'valley', weather: 'clear', timeOfDay: 'day'
    };

    if (this.park) {
      this.park._ecologySeed = this.seed;
      this.park._wildlifeMode = this.wildlifeMode;
      this.park._ecologyQuiet = this.quietMode;
      this.park.ecology = this;
    }
  }

  get vocalScheduler() {
    return this.vocalization;
  }

  setSeed(seed) {
    this.seed = normalizeSeed(seed);
    this.rng = createSeededRng(this.seed);
    this.vocalization.setSeed(this.seed);
    if (this.park) {
      this.park._ecologySeed = this.seed;
      this.park._wildlifeHooks?.setSeed?.(this.seed);
    }
    return this.seed;
  }

  resetSeed(seed) {
    const nextSeed = seed !== undefined ? normalizeSeed(seed) : this.seed;
    this.seed = nextSeed;
    this.rng = createSeededRng(nextSeed);
    this.vocalization.reset(nextSeed);
    this._vocalScanAcc = 0;
    this._obsScanAcc = 0;
    this._simTime = 0;
    if (this.park) {
      this.park._ecologySeed = nextSeed;
      this.park._wildlifeHooks?.resetSeed?.(nextSeed);
      this.park.delight?.setObservationSeed?.(nextSeed);
    }
    return nextSeed;
  }

  setWildlifeMode(mode) {
    const next = normalizeWildlifeMode(mode);
    if (this.wildlifeMode === next && this.park?._wildlifeMode === next) return next;
    this.wildlifeMode = next;
    this.vocalization.setMode(next);
    if (this.park) {
      this.park._wildlifeMode = next;
      this.park._wildlifeHooks?.setWildlifeMode?.(next);
      this.park.markDirty?.();
    }
    return next;
  }

  setQuietMode(on) {
    this.quietMode = !!on;
    this.vocalization.setGate({ quietMode: this.quietMode });
    if (this.park) this.park._ecologyQuiet = this.quietMode;
  }

  setSoundEnabled(on) {
    this.soundEnabled = !!on;
    this.vocalization.setGate({ soundEnabled: this.soundEnabled });
  }

  setAudioGate(patch = {}) {
    if (patch.quietMode !== undefined) this.quietMode = !!patch.quietMode;
    if (patch.soundEnabled !== undefined) this.soundEnabled = !!patch.soundEnabled;
    this.vocalization.setGate(patch);
    if (this.park) this.park._ecologyQuiet = this.quietMode;
  }

  setSampleMode(on) {
    this.sampleMode = !!on;
    this.observations.setSampleMode(this.sampleMode);
  }

  setTodayDateKey(dateKey) {
    this.observations.setTodayDateKey(dateKey);
  }

  syncObservedToday(dateKey, observedList) {
    this.observations.syncObservedToday(dateKey, observedList);
  }

  clearObservations() {
    this.observations.clearObservations();
  }

  setFirstObservationHandler(fn) {
    this.observations.setFirstObservationHandler(fn);
  }

  setVocalizeHandler(fn) {
    this._onVocalize = typeof fn === 'function' ? fn : null;
  }

  setCompanionState(pose) {
    const c = this._companionPose;
    if (!pose) {
      c.active = false; c.hasExplicit = false;
      return;
    }
    c.active = !!pose.active;
    c.x = Number.isFinite(pose.x) ? pose.x : c.x;
    c.y = Number.isFinite(pose.y) ? pose.y : c.y;
    c.z = Number.isFinite(pose.z) ? pose.z : c.z;
    c.yaw = Number.isFinite(pose.yaw) ? pose.yaw : c.yaw;
    c.speed = Number.isFinite(pose.speed) ? pose.speed : 0;
    c.indoor = !!pose.indoor;
    c.hasExplicit = true;
  }

  readCompanionPose(out = this._companionPose) {
    if (this._getCompanionStateFn) {
      const s = this._getCompanionStateFn();
      if (s) {
        out.active = !!s.active;
        out.x = s.x || 0; out.y = s.y || 0; out.z = s.z || 0;
        out.yaw = s.yaw || 0; out.speed = s.speed || 0; out.indoor = !!s.indoor;
        return out;
      }
    }
    const comp = this.park?.companion;
    if (comp) {
      if (typeof comp.getPosition === 'function') {
        const p = comp.getPosition();
        if (p) {
          out.active = p.active !== undefined ? !!p.active : (comp.enabledEffective !== false && !comp.quietMode);
          out.x = p.x || 0; out.y = p.y || 0; out.z = p.z || 0;
          out.yaw = p.yaw || 0; out.speed = p.speed || 0; out.indoor = !!p.indoor;
          return out;
        }
      }
      if (typeof comp.getMotionMetrics === 'function') {
        const m = comp.getMotionMetrics();
        if (m) {
          out.active = (m.activeEntities || 0) > 0;
          if (m.pos) {
            out.x = m.pos.x || 0; out.y = m.pos.y || 0; out.z = m.pos.z || 0;
          }
          out.yaw = m.yaw || 0; out.speed = m.speed || 0;
          out.indoor = !!m.indoor;
          return out;
        }
      }
    }
    return out;
  }

  registerListener(unsubscribeFn) {
    if (typeof unsubscribeFn === 'function') this._listeners.add(unsubscribeFn);
  }

  registerAudioHandle(handle) {
    if (handle) this._audioHandles.add(handle);
  }

  releaseAudioHandle(handle) {
    if (!handle) return;
    this._audioHandles.delete(handle);
    try { handle.stop?.(); } catch {}
    try { handle.disconnect?.(); } catch {}
  }

  setSeason(season) {
    this.vocalization.clearSources();
    this.park?._wildlifeHooks?.setSeason?.(season);
  }

  unloadChunk(chunkKey) {
    const removed = this.park?._wildlifeHooks?.unloadChunk?.(chunkKey);
    if (Array.isArray(removed)) {
      for (let i = 0; i < removed.length; i++) this.vocalization.pruneSource(removed[i]);
    }
    return removed || [];
  }

  resetWorld() {
    this.vocalization.clearSources();
    for (const h of this._audioHandles) {
      try { h.stop?.(); } catch {}
      try { h.disconnect?.(); } catch {}
    }
    this._audioHandles.clear();
    this.park?._wildlifeHooks?.disposeAll?.();
  }

  update(t, dt) {
    if (this.disposed || !this.park) return;
    const p = this.park;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    this._simTime += safeDt;

    // Auto-sync ModeHub audio ducking & indoor state (zero per-frame heap allocation)
    const mh = p.modeHub;
    const v = this.vocalization;
    const isIndoor = !!p.indoor;
    if (mh) {
      v._coachActive = mh.surface === 'coach';
      v._readingActive = mh.liveMode === 'read';
      v._audioDuck = Number.isFinite(mh._audioDuck) ? clamp(mh._audioDuck, 0, 1) : 0;
      v._indoor = isIndoor;
      if (!v.isBudgetActive()) v.cancelActive();
    } else {
      v._indoor = isIndoor;
    }

    // Immediately sync chunk indoor visibility on indoor/outdoor transitions (no 4-frame openworld lag)
    if (isIndoor !== this._lastIndoor) {
      this._lastIndoor = isIndoor;
      p._wildlifeHooks?.syncIndoorVisibility?.();
    }

    // Sync today's dateKey from atlas if present
    if (p.atlas?.today) this.observations.setTodayDateKey(p.atlas.today);

    // Refresh companion pose scratch for wildlife steppers (deer/chickadee/squirrel polite awareness)
    const comp = this.readCompanionPose(this._companionPose);
    p._companionEcologyPose = comp;

    // Periodic detached-chunk auto-prune (catches any direct disposeGroup without explicit unloadChunk)
    this._pruneScanAcc += safeDt;
    if (this._pruneScanAcc >= 0.5) {
      this._pruneScanAcc = 0;
      p._wildlifeHooks?.pruneDetached?.();
    }

    if (this.wildlifeMode === 'off') return;

    this._vocalScanAcc += safeDt;
    this._obsScanAcc += safeDt;
    const needVocal = this._vocalScanAcc >= 0.25 && this.vocalization.isBudgetActive();
    const needObs = this._obsScanAcc >= 0.20;
    if (!needVocal && !needObs) return;

    const nowSec = Number.isFinite(p.elapsed) ? p.elapsed : this._simTime;
    const season = p.season || 1;
    const weather = resolveWeatherKey(p.weatherChoice || 0, season);
    const timeOfDay = resolveTimeOfDayKey(p.light || 2);
    const regionKey = resolveRegionKey(p, p.x, p.y, p.z);
    const reg = p._wildlifeActors;

    // 1. Vocalization scheduler pass (throttled to 4 Hz, zero per-frame allocation)
    if (needVocal && !this.vocalization.isCallInProgress(nowSec)) {
      this._vocalScanAcc = 0;
      this._scanVocalizations(reg, p, nowSec, season, weather, timeOfDay, regionKey);
    }

    // 2. Daily First-Observation Paper Nature Notes pass (throttled to 5 Hz, zero per-frame allocation)
    if (needObs) {
      const scanDt = this._obsScanAcc;
      this._obsScanAcc = 0;
      this._scanObservations(reg, p, comp, scanDt, weather, timeOfDay, regionKey);
    }
  }

  _scanVocalizations(reg, p, nowSec, season, weather, timeOfDay, regionKey) {
    if (!reg) return;
    let bestId = '';
    let bestSpecies = '';
    let bestDistSq = Infinity;
    let bestX = 0, bestY = 0, bestZ = 0;
    const lx = p.x || 0, ly = p.y || 0, lz = p.z || 0;

    const consider = (list, speciesKey) => {
      if (!list || !list.length) return;
      const spec = ECOLOGY_MATRIX.species[speciesKey];
      if (!spec || spec.baseVocalProb <= 0) return;
      const maxD2 = spec.vocalMaxDist * spec.vocalMaxDist;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item || item.visible === false || !item.node || !item.node.visible) continue;
        const pos = item.pos || item.node.position;
        if (!pos) continue;
        const dx = pos.x - lx, dy = pos.y - ly, dz = pos.z - lz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > maxD2 || d2 >= bestDistSq) continue;
        const sid = item.id || (speciesKey + '_' + i);
        if (!this.vocalization.canSourceVocalize(sid, speciesKey, nowSec)) continue;
        bestDistSq = d2;
        bestId = sid;
        bestSpecies = speciesKey;
        bestX = pos.x; bestY = pos.y; bestZ = pos.z;
      }
    };

    consider(reg.chickadees, 'chickadee');
    consider(reg.squirrels, 'squirrel');
    consider(reg.deer, 'deer');
    consider(reg.cranes, 'crane');
    consider(reg.foxes, 'fox');
    consider(reg.birds, 'bird');

    if (!bestId) return;
    const req = this._vocalReqScratch;
    req.sourceId = bestId;
    req.speciesKey = bestSpecies;
    req.x = bestX; req.y = bestY; req.z = bestZ;
    req.listenerX = lx; req.listenerY = ly; req.listenerZ = lz;
    req.listenerYaw = p.yaw || 0;
    req.nowSec = nowSec;
    req.season = season;
    req.weather = weather;
    req.timeOfDay = timeOfDay;
    req.regionKey = regionKey;
    req.quality = p.quality || 0;

    const cue = this.vocalization.tryEmit(req);
    if (cue) {
      if (this._onVocalize) {
        this._onVocalize(cue);
      } else if (typeof p.events?.wildlifeCue === 'function') {
        p.events.wildlifeCue(cue);
      }
    }
  }

  _scanObservations(reg, p, comp, scanDt, weather, timeOfDay, regionKey) {
    if (this.sampleMode || this.quietMode || p.companion?.photoMasked || p.flight?.active) return;
    const lx = p.x || 0, lz = p.z || 0;
    const isQuietWalk = !p.flight?.active && !p.weekTour;
    const mins = this._speciesMinDist;
    for (let i = 0; i < OBSERVATION_SPECIES.length; i++) {
      mins[OBSERVATION_SPECIES[i]] = Infinity;
    }

    if (comp && comp.active) {
      const sameSpace = !!comp.indoor === !!p.indoor;
      if (sameSpace) {
        mins['orange-cat'] = Math.hypot((comp.x || 0) - lx, (comp.z || 0) - lz);
      }
    }

    if (!p.indoor && reg) {
      const scanList = (list, speciesKey) => {
        if (!list || !list.length) return;
        let best = mins[speciesKey];
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (!it || it.visible === false || !it.node || !it.node.visible) continue;
          const pos = it.pos || it.node.position;
          if (!pos) continue;
          const d = Math.hypot(pos.x - lx, pos.z - lz);
          if (d < best) best = d;
        }
        mins[speciesKey] = best;
      };
      scanList(reg.deer, 'deer');
      scanList(reg.chickadees, 'chickadee');
      scanList(reg.squirrels, 'squirrel');
      scanList(reg.cranes, 'crane');
      scanList(reg.koi, 'koi');
      scanList(reg.foxes, 'fox');
      if (p.delight?.skyCranes?.root?.visible && p.delight.skyCranes.cranes) {
        const sc = p.delight.skyCranes.cranes;
        for (let i = 0; i < sc.length; i++) {
          const d = Math.hypot(sc[i].pos.x - lx, sc[i].pos.z - lz);
          if (d < mins.crane) mins.crane = d;
        }
      }
      if ((timeOfDay === 'dusk' || timeOfDay === 'night') && (p.season || 1) !== 4 && reg.fireflies?.length) {
        for (let i = 0; i < reg.fireflies.length; i++) {
          const ff = reg.fireflies[i];
          if (!ff || ff.visible === false || !ff.node || !ff.node.visible) continue;
          const d = Math.hypot((ff.cx || 0) - lx, (ff.cz || 0) - lz);
          if (d < mins.firefly) mins.firefly = d;
        }
      }
    }

    const opt = this._obsOptScratch;
    opt.dt = scanDt;
    opt.isQuiet = isQuietWalk;
    opt.regionKey = regionKey;
    opt.weather = weather;
    opt.timeOfDay = timeOfDay;

    for (let i = 0; i < OBSERVATION_SPECIES.length; i++) {
      const sp = OBSERVATION_SPECIES[i];
      if (this.observations.hasObservedToday(sp)) continue;
      const spec = ECOLOGY_MATRIX.species[sp];
      opt.dist = mins[sp];
      opt.maxDist = sp === 'orange-cat' ? 5.5 : (spec?.observeDist ?? 12.0);
      opt.dwellRequired = sp === 'orange-cat' ? 0.55 : (spec?.observeDwellSec ?? 0.65);
      this.observations.accumulateProximity(sp, opt);
    }
  }

  getEcologyMetrics() {
    const hw = this.park?._wildlifeHooks?.getMetrics?.() || null;
    const vocal = this.vocalization.getMetrics(Number.isFinite(this.park?.elapsed) ? this.park.elapsed : this._simTime);
    const speciesCounts = hw?.speciesCounts || {
      deer: 0, chickadee: 0, squirrel: 0, crane: 0, koi: 0,
      fox: 0, firefly: 0, rabbit: 0, butterfly: 0, bird: 0, swan: 0
    };
    return {
      seed: this.seed,
      wildlifeMode: this.wildlifeMode,
      quietMode: this.quietMode,
      soundEnabled: this.soundEnabled,
      activeCount: hw ? hw.activeCount : 0,
      registryCount: hw ? hw.registryCount : 0,
      speciesCounts,
      vocalBudgetActive: vocal.vocalBudgetActive,
      activeVocalSpecies: vocal.activeCallSpecies,
      vocalEmittedCount: vocal.totalEmitted,
      shadowCount: hw ? hw.shadowCount : 0,
      hitboxCount: hw ? hw.hitboxCount : 0,
      chunkCount: hw ? hw.chunkCount : 0,
      pooledGeometryCount: hw ? hw.pooledGeometryCount : 0,
      listenerCount: this._listeners.size + (hw ? hw.listenerCount : 0),
      audioHandleCount: this._audioHandles.size + (hw ? hw.audioHandleCount : 0),
      observedToday: this.observations.getObservedToday()
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.resetWorld();
    for (const unsub of this._listeners) {
      try { unsub(); } catch {}
    }
    this._listeners.clear();
    this.observations.clearObservations();
    if (this.park && this.park.ecology === this) {
      this.park.ecology = null;
    }
  }
}
