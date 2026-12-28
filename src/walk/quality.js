// SPDX-License-Identifier: MPL-2.0
// Pure-JS, zero-DOM 4-tier quality profile & 5-step dynamic degradation ladder for Forestime Walk (v1.25+).
// Tier IDs preserve 100% backward compatibility with legacy SavedState.WalkQuality (0..2) and verify-s5 48-combo:
//   0 = 均衡 (Balanced, default + auto-governed 5-step degradation ladder)
//   1 = 极致省电 (Ultra Power-Saver, manual, shadows off)
//   2 = 精美 (High, manual, legacy quality=2 compatible)
//   3 = 电影 (Cinematic, manual, showcase tier)

function clampNum(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

export const QUALITY_UI_ORDER = Object.freeze([1, 0, 2, 3]);

export const QUALITY_TIERS = Object.freeze({
  0: Object.freeze({
    id: 0,
    key: 'balanced',
    label: '均衡',
    shortDesc: '默认平衡档：开启柔和阴影与核心生态细节，流畅度不足时自动五阶护航。',
    autoGoverned: true,
    dprCap: 1.25,
    pixelBudget: 1950000,
    shadows: true,
    shadowMapSize: 1024,
    shadowSoft: true,
    shadowUpdateStride: 1,
    shadowFrustum: 26,
    contactShadow: false,
    waterSkyFresnel: true,
    sunbeamContrast: 1.0,
    tileRadius: 2,
    detailDistance: 45,
    groupDistance: 87,
    crownNearRadius: 28,
    grassBlades: 2420,
    vergeItems: 78,
    pineCount: 170,
    foliageDensity: 0.78,
    undergrowthDensity: 0.78,
    treeVariants: 24,
    sunbeams: true,
    sunbeamCount: 5,
    dapple: true,
    dappleStrength: 1.0,
    morningMist: true,
    duskGlow: true,
    rainbow: true,
    puddles: true,
    milkyWay: true,
    meteors: true,
    moonReflection: true,
    cabinSpill: true,
    waterReflection: true,
    reflectionSize: 512,
    reflectionIntervalSec: 0.17,
    reflectionStride: 1,
    underwaterDetail: true,
    koiCount: 6,
    waterRipples: true,
    waterfallMist: true,
    driftingLeaves: true,
    winterIce: true,
    rainCount: 320,
    snowCount: 220,
    lampSlots: 6,
    targetFpsFree: 36,
    targetFpsSeated: 24,
    farLoopStride: 2
  }),
  1: Object.freeze({
    id: 1,
    key: 'ultra_low',
    label: '极致省电',
    shortDesc: '极致省电档：关闭实时阴影与镜面反射缓冲，保留脚底柔影与水色天光，适合轻薄本与长时休息。',
    autoGoverned: false,
    dprCap: 0.82,
    pixelBudget: 680000,
    shadows: false,
    shadowMapSize: 512,
    shadowSoft: false,
    shadowUpdateStride: 4,
    shadowFrustum: 26,
    contactShadow: true,
    waterSkyFresnel: true,
    sunbeamContrast: 0,
    tileRadius: 1,
    detailDistance: 26,
    groupDistance: 51,
    crownNearRadius: 18,
    grassBlades: 960,
    vergeItems: 30,
    pineCount: 95,
    foliageDensity: 0.35,
    undergrowthDensity: 0.35,
    treeVariants: 12,
    sunbeams: false,
    sunbeamCount: 0,
    dapple: false,
    dappleStrength: 0.25,
    morningMist: false,
    duskGlow: true,
    rainbow: false,
    puddles: false,
    milkyWay: false,
    meteors: false,
    moonReflection: false,
    cabinSpill: false,
    waterReflection: false,
    reflectionSize: 0,
    reflectionIntervalSec: Infinity,
    reflectionStride: 0,
    underwaterDetail: false,
    koiCount: 0,
    waterRipples: false,
    waterfallMist: false,
    driftingLeaves: false,
    winterIce: true,
    rainCount: 140,
    snowCount: 100,
    lampSlots: 0,
    targetFpsFree: 23,
    targetFpsSeated: 16,
    farLoopStride: 4
  }),
  2: Object.freeze({
    id: 2,
    key: 'high',
    label: '精美',
    shortDesc: '精美档：高分辨率渲染、2048 精细阴影与完整自然生态光影细节。',
    autoGoverned: false,
    dprCap: 1.7,
    pixelBudget: 3500000,
    shadows: true,
    shadowMapSize: 2048,
    shadowSoft: true,
    shadowUpdateStride: 1,
    shadowFrustum: 24,
    contactShadow: false,
    waterSkyFresnel: true,
    sunbeamContrast: 1.08,
    tileRadius: 2,
    detailDistance: 74,
    groupDistance: 105,
    crownNearRadius: 44,
    grassBlades: 3850,
    vergeItems: 92,
    pineCount: 185,
    foliageDensity: 1.0,
    undergrowthDensity: 1.0,
    treeVariants: 30,
    sunbeams: true,
    sunbeamCount: 7,
    dapple: true,
    dappleStrength: 1.12,
    morningMist: true,
    duskGlow: true,
    rainbow: true,
    puddles: true,
    milkyWay: true,
    meteors: true,
    moonReflection: true,
    cabinSpill: true,
    waterReflection: true,
    reflectionSize: 832,
    reflectionIntervalSec: 0.077,
    reflectionStride: 1,
    underwaterDetail: true,
    koiCount: 10,
    waterRipples: true,
    waterfallMist: true,
    driftingLeaves: true,
    winterIce: true,
    rainCount: 520,
    snowCount: 360,
    lampSlots: 6,
    targetFpsFree: 60,
    targetFpsSeated: 60,
    farLoopStride: 2
  }),
  3: Object.freeze({
    id: 3,
    key: 'cinematic',
    label: '电影',
    shortDesc: '电影档：最高清晰度、3072 锐利阴影、丰茂植被与增强丁达尔光柱，适合高配设备观赏。',
    autoGoverned: false,
    dprCap: 2.0,
    pixelBudget: 4600000,
    shadows: true,
    shadowMapSize: 3072,
    shadowSoft: true,
    shadowUpdateStride: 1,
    shadowFrustum: 20,
    contactShadow: false,
    waterSkyFresnel: true,
    tileRadius: 2,
    detailDistance: 92,
    groupDistance: 126,
    crownNearRadius: 56,
    grassBlades: 4800,
    vergeItems: 112,
    pineCount: 210,
    foliageDensity: 1.25,
    undergrowthDensity: 1.25,
    treeVariants: 36,
    sunbeams: true,
    sunbeamCount: 12,
    sunbeamContrast: 1.35,
    dapple: true,
    dappleStrength: 1.32,
    morningMist: true,
    duskGlow: true,
    rainbow: true,
    puddles: true,
    milkyWay: true,
    meteors: true,
    moonReflection: true,
    cabinSpill: true,
    waterReflection: true,
    reflectionSize: 1024,
    reflectionIntervalSec: 0.055,
    reflectionStride: 1,
    underwaterDetail: true,
    koiCount: 14,
    waterRipples: true,
    waterfallMist: true,
    driftingLeaves: true,
    winterIce: true,
    rainCount: 640,
    snowCount: 440,
    lampSlots: 6,
    targetFpsFree: 60,
    targetFpsSeated: 60,
    farLoopStride: 1
  })
});

// 5-step degradation ladder (active ONLY on tier 0 = 均衡):
// 1: distant loops -> 2: reflection stride -> 3: ground foliage density -> 4: shadow softness/stride -> 5: pixel ratio floor
export const DYNAMIC_LADDER = Object.freeze([
  Object.freeze({
    level: 0,
    degradedStep: 'none',
    farLoopStride: 2,
    reflectionStrideMul: 1,
    reflectionScaleMul: 1.0,
    foliageDensityMul: 1.0,
    detailDistMul: 1.0,
    shadowSoft: true,
    shadowUpdateStride: 1,
    dprScale: 1.0
  }),
  Object.freeze({
    level: 1,
    degradedStep: 'distant-loops',
    farLoopStride: 3,
    reflectionStrideMul: 1,
    reflectionScaleMul: 1.0,
    foliageDensityMul: 1.0,
    detailDistMul: 1.0,
    shadowSoft: true,
    shadowUpdateStride: 1,
    dprScale: 0.94
  }),
  Object.freeze({
    level: 2,
    degradedStep: 'reflection-stride',
    farLoopStride: 3,
    reflectionStrideMul: 2,
    reflectionScaleMul: 0.78,
    foliageDensityMul: 1.0,
    detailDistMul: 0.94,
    shadowSoft: true,
    shadowUpdateStride: 1,
    dprScale: 0.88
  }),
  Object.freeze({
    level: 3,
    degradedStep: 'foliage-density',
    farLoopStride: 3,
    reflectionStrideMul: 2,
    reflectionScaleMul: 0.75,
    foliageDensityMul: 0.68,
    detailDistMul: 0.78,
    shadowSoft: true,
    shadowUpdateStride: 1,
    dprScale: 0.80
  }),
  Object.freeze({
    level: 4,
    degradedStep: 'shadow-softness',
    farLoopStride: 4,
    reflectionStrideMul: 2.5,
    reflectionScaleMul: 0.70,
    foliageDensityMul: 0.62,
    detailDistMul: 0.72,
    shadowSoft: false,
    shadowUpdateStride: 2,
    dprScale: 0.74
  }),
  Object.freeze({
    level: 5,
    degradedStep: 'pixel-ratio',
    farLoopStride: 4,
    reflectionStrideMul: 3,
    reflectionScaleMul: 0.62,
    foliageDensityMul: 0.55,
    detailDistMul: 0.66,
    shadowSoft: false,
    shadowUpdateStride: 3,
    dprScale: 0.65
  })
]);

export function normalizeQualityTier(tier) {
  const n = Number(tier);
  if (!Number.isInteger(n) || n < 0 || n > 3) return 0;
  return n;
}

function buildQualityProfile(id, lvl) {
  const base = QUALITY_TIERS[id];
  const step = DYNAMIC_LADDER[lvl];
  if (!base.autoGoverned || lvl === 0) {
    return Object.freeze({
      ...base,
      tier: id,
      dynamicLevel: 0,
      degradedStep: 'none',
      dprScale: 1.0
    });
  }
  return Object.freeze({
    ...base,
    tier: id,
    dynamicLevel: lvl,
    degradedStep: step.degradedStep,
    dprScale: step.dprScale,
    farLoopStride: step.farLoopStride,
    reflectionStride: Math.max(1, Math.round(base.reflectionStride * step.reflectionStrideMul)),
    reflectionSize: base.reflectionSize > 0 ? Math.max(256, Math.round((base.reflectionSize * step.reflectionScaleMul) / 32) * 32) : 0,
    reflectionIntervalSec: Number.isFinite(base.reflectionIntervalSec) ? +(base.reflectionIntervalSec * step.reflectionStrideMul).toFixed(3) : Infinity,
    foliageDensity: +(base.foliageDensity * step.foliageDensityMul).toFixed(3),
    undergrowthDensity: +(base.undergrowthDensity * step.foliageDensityMul).toFixed(3),
    grassBlades: Math.round(base.grassBlades * step.foliageDensityMul),
    detailDistance: Math.round(base.detailDistance * step.detailDistMul),
    crownNearRadius: Math.max(18, Math.round(base.crownNearRadius * step.detailDistMul)),
    shadowSoft: step.shadowSoft,
    shadowUpdateStride: step.shadowUpdateStride
  });
}

// Pre-built frozen profile cache (zero per-frame heap allocation)
const _PROFILE_CACHE_T0 = Object.freeze(DYNAMIC_LADDER.map((_, lvl) => buildQualityProfile(0, lvl)));
const _PROFILE_CACHE_MANUAL = Object.freeze({
  1: buildQualityProfile(1, 0),
  2: buildQualityProfile(2, 0),
  3: buildQualityProfile(3, 0)
});

export function getQualityProfile(tier = 0, dynamicLevel = 0) {
  const id = normalizeQualityTier(tier);
  if (id !== 0) return _PROFILE_CACHE_MANUAL[id];
  const lvl = clampNum(Math.round(Number(dynamicLevel) || 0), 0, _PROFILE_CACHE_T0.length - 1);
  return _PROFILE_CACHE_T0[lvl];
}

export function resolveRenderBudget(options = {}) {
  const {
    tier = 0,
    dynamicLevel = 0,
    fpsScale = 1,
    width = 1180,
    height = 728,
    devicePixelRatio = 1
  } = options;
  const profile = getQualityProfile(tier, dynamicLevel);
  const safeW = Math.max(1, Number(width) || 1);
  const safeH = Math.max(1, Number(height) || 1);
  const safeDpr = Math.max(0.5, Number(devicePixelRatio) || 1);
  const scaleFactor = profile.autoGoverned
    ? Math.min(profile.dprScale, clampNum(Number(fpsScale) || 1, 0.65, 1.0))
    : 1.0;
  const desired = profile.dprCap * scaleFactor;
  const budgetCap = Math.sqrt(profile.pixelBudget / (safeW * safeH));
  const pixelRatio = Math.max(0.5, Math.min(safeDpr, desired, budgetCap));
  return {
    profile,
    pixelRatio,
    canvasWidth: Math.max(1, Math.round(safeW * pixelRatio)),
    canvasHeight: Math.max(1, Math.round(safeH * pixelRatio)),
    shadowMapSize: profile.shadowMapSize,
    shadowSoft: profile.shadowSoft,
    shadowUpdateStride: profile.shadowUpdateStride,
    reflectionSize: profile.reflectionSize,
    reflectionIntervalSec: profile.reflectionIntervalSec,
    reflectionStride: profile.reflectionStride,
    farLoopStride: profile.farLoopStride,
    detailDistance: profile.detailDistance,
    groupDistance: profile.groupDistance,
    foliageDensity: profile.foliageDensity
  };
}
