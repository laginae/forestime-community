// SPDX-License-Identifier: MPL-2.0
// 纯 JS 确定性树木成长计算与几何参数表（零 DOM / 零 Three.js 依赖）。
// 严格对齐 A02 冻结契约：按本地日历日序差计算树龄阶段，不受夏令时（23/25 小时日）与浏览器时区影响。

export const STAGE_INVALID = -2;
export const STAGE_HIDDEN = -1;
export const STAGE_SPROUT = 0;  // 0 日 · 初植 (~35%)
export const STAGE_SAPLING = 1; // 1–6 日 · 抽枝 (~55%)
export const STAGE_YOUNG = 2;   // 7–29 日 · 展冠 (~80%)
export const STAGE_ADULT = 3;   // >=30 日 · 成荫 (100% 经典成年树)
export const STAGE_COUNT = 4;

export const STAGE_NAMES = Object.freeze(['初植', '抽枝', '展冠', '成荫']);
export const STAGE_HEIGHT_RATIOS = Object.freeze([0.35, 0.55, 0.80, 1.0]);
export const STAGE_THRESHOLDS = Object.freeze({ sprout: 0, sapling: 1, young: 7, adult: 30 });

export const TREE_CARRY_MINUTES = 25;
export const TREE_CARRY_SECONDS = 1500;
export const TREE_CARRY_MS = 1500000;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MIN_YEAR = 1900;
const MAX_YEAR = 2999;

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

export function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return MONTH_DAYS[month] || 0;
}

export function isValidDay(ymd) {
  if (typeof ymd !== 'string') return false;
  const m = DATE_RE.exec(ymd);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < MIN_YEAR || y > MAX_YEAR || mo < 1 || mo > 12) return false;
  return d >= 1 && d <= daysInMonth(y, mo);
}

// Howard Hinnant 纯整数格里高利历日序（1970-01-01 === 0），零时区、零夏令时偏差。
export function parseDayOrdinal(ymd) {
  if (typeof ymd !== 'string') return null;
  const m = DATE_RE.exec(ymd);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (y < MIN_YEAR || y > MAX_YEAR || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  const yr = mo <= 2 ? y - 1 : y;
  const era = Math.floor(yr / 400);
  const yoe = yr - era * 400;
  const doy = Math.floor((153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function formatDayOrdinal(ordinal) {
  if (!Number.isSafeInteger(ordinal)) return null;
  const z = ordinal + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const mo = mp + (mp < 10 ? 3 : -9);
  const yr = y + (mo <= 2 ? 1 : 0);
  if (yr < MIN_YEAR || yr > MAX_YEAR) return null;
  return String(yr).padStart(4, '0') + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

export function addCalendarDays(ymd, deltaDays) {
  const ord = parseDayOrdinal(ymd);
  if (ord === null || !Number.isSafeInteger(deltaDays)) return null;
  return formatDayOrdinal(ord + deltaDays);
}

export function addCalendarMonths(ymd, deltaMonths) {
  if (!isValidDay(ymd) || !Number.isSafeInteger(deltaMonths)) return null;
  const y = Number(ymd.slice(0, 4));
  const mo = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const totalMonths = y * 12 + (mo - 1) + deltaMonths;
  const ny = Math.floor(totalMonths / 12);
  const nmo = totalMonths - ny * 12 + 1;
  if (ny < MIN_YEAR || ny > MAX_YEAR) return null;
  const nd = Math.min(d, daysInMonth(ny, nmo));
  return String(ny).padStart(4, '0') + '-' + String(nmo).padStart(2, '0') + '-' + String(nd).padStart(2, '0');
}

export function diffCalendarDays(plantedDay, asOfDay) {
  const a = parseDayOrdinal(plantedDay);
  const b = parseDayOrdinal(asOfDay);
  if (a === null || b === null) return null;
  return b - a;
}

export function stageForDayDiff(diff) {
  if (typeof diff !== 'number' || !Number.isFinite(diff)) return STAGE_INVALID;
  const d = Math.trunc(diff);
  if (d < 0) return STAGE_HIDDEN;
  if (d === 0) return STAGE_SPROUT;
  if (d < 7) return STAGE_SAPLING;
  if (d < 30) return STAGE_YOUNG;
  return STAGE_ADULT;
}

// 与 C# ProjectProjection.TreeStage 逐日完全一致：非法/缺失返回 -2，未来返回 -1，0/1..6/7..29/>=30 返回 0/1/2/3。
export function treeStage(plantedDay, asOfDay) {
  const diff = diffCalendarDays(plantedDay, asOfDay);
  if (diff === null) return STAGE_INVALID;
  return stageForDayDiff(diff);
}

export function normalizeStage(stage) {
  if (stage === undefined || stage === null) return STAGE_ADULT;
  const n = Math.trunc(Number(stage));
  if (!Number.isFinite(n) || n < STAGE_SPROUT || n > STAGE_ADULT) return STAGE_ADULT;
  return n;
}

export function resolveTreeGrowth(plantedDay, asOfDay, opts = {}) {
  const enableGrowth = opts.enableGrowth !== false;
  const diff = diffCalendarDays(plantedDay, asOfDay);
  if (diff === null) {
    return {
      stage: STAGE_ADULT,
      naturalStage: STAGE_INVALID,
      ageDays: null,
      visible: true,
      unknownAge: true,
      stageName: STAGE_NAMES[STAGE_ADULT],
      label: '树龄未知'
    };
  }
  const naturalStage = stageForDayDiff(diff);
  if (naturalStage === STAGE_HIDDEN) {
    return {
      stage: STAGE_HIDDEN,
      naturalStage: STAGE_HIDDEN,
      ageDays: diff,
      visible: false,
      unknownAge: false,
      stageName: '',
      label: '尚未种下'
    };
  }
  const stage = enableGrowth ? naturalStage : STAGE_ADULT;
  const stageName = STAGE_NAMES[stage];
  const label = !enableGrowth
    ? '经典外观'
    : (diff === 0 ? '初植 · 当日' : (STAGE_NAMES[naturalStage] + ' · ' + diff + ' 天'));
  return {
    stage,
    naturalStage,
    ageDays: diff,
    visible: true,
    unknownAge: false,
    stageName,
    label
  };
}

// 经典成年树（stage=3）沿用原有 park.models 缓存键（species-variant / species-variant/far），确保零重复与零回退。
export function getTreeModelKey(species, variant, far = false, stage = STAGE_ADULT) {
  const sp = Math.max(0, Math.min(3, Math.trunc(Number(species) || 0)));
  const v = Math.max(0, Math.trunc(Number(variant) || 0));
  const st = normalizeStage(stage);
  const base = st === STAGE_ADULT ? (sp + '-' + v) : (sp + '-' + v + '-s' + st);
  return far ? (base + '/far') : base;
}

export function getTreeGeometryCacheKey(species, season, variant, far = false, stage = STAGE_ADULT) {
  const sp = Math.max(0, Math.min(3, Math.trunc(Number(species) || 0)));
  const se = Math.max(1, Math.min(4, Math.trunc(Number(season) || 1)));
  const v = Math.max(0, Math.trunc(Number(variant) || 0));
  const st = normalizeStage(stage);
  return `${sp}-${se}-${v}-s${st}-${far ? 'f' : 'n'}`;
}

// 按阶段冻结的几何/场景绑定度量（保证幼苗三角木签低于树冠、高于草丛，无粗壮成年根环，成年阶段与 v1.28.1 逐像素一致）。
const STAGE_METRICS = Object.freeze([
  Object.freeze({
    stage: 0,
    name: '初植',
    heightRatio: 0.35,
    crownRadiusRatio: 0.28,
    trunkRadiusRatio: 0.34,
    hasAdultRoots: false,
    hasRareParticles: false,
    rareScale: 0,
    useTriangularStake: true,
    signHeight: 0.62,
    signOffsetScale: 1.45,
    signScale: 0.78,
    hitYOffset: 0.82,
    hitRadius: 0.68,
    solidRadius: 0.26,
    ringRadius: 0.72
  }),
  Object.freeze({
    stage: 1,
    name: '抽枝',
    heightRatio: 0.55,
    crownRadiusRatio: 0.48,
    trunkRadiusRatio: 0.52,
    hasAdultRoots: false,
    hasRareParticles: false,
    rareScale: 0,
    useTriangularStake: true,
    signHeight: 0.86,
    signOffsetScale: 1.28,
    signScale: 0.86,
    hitYOffset: 1.06,
    hitRadius: 0.78,
    solidRadius: 0.36,
    ringRadius: 0.92
  }),
  Object.freeze({
    stage: 2,
    name: '展冠',
    heightRatio: 0.80,
    crownRadiusRatio: 0.78,
    trunkRadiusRatio: 0.78,
    hasAdultRoots: true,
    rootScale: 0.78,
    hasRareParticles: true,
    rareScale: 0.80,
    useTriangularStake: false,
    signHeight: 1.14,
    signOffsetScale: 1.0,
    signScale: 0.94,
    hitYOffset: 1.25,
    hitRadius: 0.85,
    solidRadius: 0.46,
    ringRadius: 1.14
  }),
  Object.freeze({
    stage: 3,
    name: '成荫',
    heightRatio: 1.0,
    crownRadiusRatio: 1.0,
    trunkRadiusRatio: 1.0,
    hasAdultRoots: true,
    rootScale: 1.0,
    hasRareParticles: true,
    rareScale: 1.0,
    useTriangularStake: false,
    signHeight: 1.24,
    signOffsetScale: 1.0,
    signScale: 1.0,
    hitYOffset: 1.35,
    hitRadius: 0.89,
    solidRadius: 0.53,
    ringRadius: 1.28
  })
]);

const SPECIES_BASE_HEIGHTS = Object.freeze([6.8, 5.4, 6.7, 5.3]);

export function getGrowthMetrics(species, stage = STAGE_ADULT) {
  const st = normalizeStage(stage);
  const sp = Math.max(0, Math.min(3, Math.trunc(Number(species) || 0)));
  const base = STAGE_METRICS[st];
  return {
    ...base,
    species: sp,
    approxHeight: +(SPECIES_BASE_HEIGHTS[sp] * base.heightRatio).toFixed(2)
  };
}

export function describeCarryProgress(carryMs, opts = {}) {
  const pendingMidnight = !!opts.pendingMidnight;
  const raw = Number(carryMs);
  if (pendingMidnight) {
    return {
      carryMs: TREE_CARRY_MS,
      carrySec: TREE_CARRY_SECONDS,
      carryMin: TREE_CARRY_MINUTES,
      targetMin: TREE_CARRY_MINUTES,
      ratio: 1,
      visible: true,
      pendingMidnight: true,
      text: '次日零点成树',
      shortText: '次日零点成树'
    };
  }
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(TREE_CARRY_MS - 1, Math.floor(raw))) : 0;
  const carrySec = Math.floor(clamped / 1000);
  const carryMin = Math.floor(clamped / 60000);
  const ratio = clamped / TREE_CARRY_MS;
  return {
    carryMs: clamped,
    carrySec,
    carryMin,
    targetMin: TREE_CARRY_MINUTES,
    ratio,
    visible: clamped > 0,
    pendingMidnight: false,
    text: '全林下一棵 ' + carryMin + ' / ' + TREE_CARRY_MINUTES + ' 分钟',
    shortText: carryMin + ' / ' + TREE_CARRY_MINUTES + ' 分钟'
  };
}
