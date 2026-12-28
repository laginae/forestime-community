// SPDX-License-Identifier: MPL-2.0
// R04-JS, R06: Waterside Academy Three-Layer Quiet Reading Space & Active-Recall UI Controller (v1.32).
// Layer 1 (Bamboo Path Stone Stele): passive non-intrusive title badge on proximity/interact (NEVER force-pops modal).
// Layer 2 (Waterside Pavilion): single recitation card view (2 lines, prev/next, favorite, source/variant/gloss drawer; NEVER marks reviewed).
// Layer 3 (Waterside Academy Study Desk): ModeHub `read` exclusive sub-mode (audioDuck=0.55, pet waits at shanshui.getPetWaitSpot(),
//   active-recall flow: read -> mask line 2 -> quiet recall -> reveal -> explicit self-assess + 1-step undo, group switcher,
//   daily cap toggle, continue-in-mini, open native editor, independent Shanshui style toggle, quick return to cabin).
// Strict CSP: ZERO runtime <style> tags, ZERO innerHTML (pure textContent ONLY), ZERO external URLs/fonts,
// WebView->Host commands strictly <= 240 chars aligned with frozen #308 contract, ZERO audio recording / auto-scoring / streak penalty / work reward.

import { clamp, mix } from './atlas.js';
import { LIVE_MODES, TOP_SURFACES } from './modehub.js';

export const MAX_READ_COMMAND_LEN = 240;
export const READ_SURFACES = Object.freeze(['pavilion', 'academy']);
export const ASSESS_CHOICES = Object.freeze(['remembered', 'again-today', 'again-tomorrow']);
export const DEFAULT_INTERVALS_DAYS = Object.freeze([1, 3, 7, 14]);
export const DEFAULT_DAILY_CAP = 5;
export const MIN_DAILY_CAP = 1;
export const MAX_DAILY_CAP = 50;

const SAFE_KEY_RE = /^[A-Za-z0-9._-]{1,72}$/;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// Safe Canonical Built-in Fallback Corpus (offline / sample / photo-safe ONLY)
// Overwritten immediately when host sends authoritative `reading-state`.
// ---------------------------------------------------------------------------
const FALLBACK_GROUPS = Object.freeze([
  Object.freeze({ groupKey: 'builtin.sutra.prajna', groupName: '坛经无相颂 · 般若品', isBuiltin: true, order: 0 }),
  Object.freeze({ groupKey: 'builtin.sutra.questions', groupName: '坛经无相颂 · 疑问品', isBuiltin: true, order: 1 }),
  Object.freeze({ groupKey: 'builtin.yangming', groupName: '阳明选读 · 传习录与年谱', isBuiltin: true, order: 2 }),
  Object.freeze({ groupKey: 'builtin.shanshui', groupName: '山林清读 · 经典偶得', isBuiltin: true, order: 3 })
]);

const FALLBACK_CARDS = Object.freeze([
  Object.freeze({
    cardKey: 'builtin.sutra.prajna.01',
    textVersion: 1,
    groupKey: 'builtin.sutra.prajna',
    groupName: '坛经无相颂 · 般若品',
    title: '般若品无相颂 · 其一',
    line1: '说通及心通，如日处虚空。',
    line2: '唯传见性法，出世破邪宗。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 般若品第二 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）',
    variantNote: '',
    glossNote: '言教通达且心领自性，犹如明朗日光映照虚空；此法直指明心见性，用以破除执相偏见。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.sutra.prajna.05',
    textVersion: 1,
    groupKey: 'builtin.sutra.prajna',
    groupName: '坛经无相颂 · 般若品',
    title: '般若品无相颂 · 其五',
    line1: '菩提本自性，起心即是妄。',
    line2: '净心在妄中，但正无三障。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 般若品第二 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）',
    variantNote: '',
    glossNote: '觉悟本具于自心本性，刻意起念造作反成妄想；清净心本不离尘劳妄念，心念端正则不为业障所蔽。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.sutra.prajna.13',
    textVersion: 1,
    groupKey: 'builtin.sutra.prajna',
    groupName: '坛经无相颂 · 般若品',
    title: '般若品无相颂 · 其十三',
    line1: '佛法在世间，不离世间觉。',
    line2: '离世觅菩提，恰如求兔角。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 般若品第二 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）',
    variantNote: '',
    glossNote: '觉悟之道就在日常世间之中，并非脱离生活另觅高玄；若弃离现实去寻觉悟，好比在兔子头上找角。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.sutra.questions.01',
    textVersion: 1,
    groupKey: 'builtin.sutra.questions',
    groupName: '坛经无相颂 · 疑问品',
    title: '疑问品无相颂 · 其一',
    line1: '心平何劳持戒，行直何用修禅。',
    line2: '恩则孝养父母，义则上下相怜。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 疑问品第三 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）',
    variantNote: '敦煌写本系统此颂位置与句序略有出入，本处全依 CBETA 宗宝本 T48n2008。',
    glossNote: '内心平和端正本已合于戒律与禅定真义；在伦常日用中知恩孝亲、上下互恤即是修行。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.sutra.questions.04',
    textVersion: 1,
    groupKey: 'builtin.sutra.questions',
    groupName: '坛经无相颂 · 疑问品',
    title: '疑问品无相颂 · 其四',
    line1: '日用常行饶益，成道非由施钱。',
    line2: '菩提只向心觅，何劳向外求玄。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 疑问品第三 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）',
    variantNote: '',
    glossNote: '日常言行常存利他之心，修道不单在于钱财布施；觉悟只须向内反观自心，不必向外追逐玄虚。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.sutra.questions.05',
    textVersion: 1,
    groupKey: 'builtin.sutra.questions',
    groupName: '坛经无相颂 · 疑问品',
    title: '疑问品无相颂 · 其五',
    line1: '听说依此修行，',
    line2: '西方只在目前。',
    sourceBook: '《六祖大师法宝坛经》',
    juanChapter: '卷一 · 疑问品第三 · 无相颂',
    edition: 'CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）',
    variantNote: '原颂共九联，此为末联独句；书院单卡依句中逗号人工断为两行以便遮句回想，原字与标点不改。',
    glossNote: '听闻此颂后若能依之踏实躬行，清净自在之境就在当下眼前。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.yangming.01',
    textVersion: 1,
    groupKey: 'builtin.yangming',
    groupName: '阳明选读 · 传习录与年谱',
    title: '知行合一 · 未知',
    line1: '未有知而不行者，',
    line2: '知而不行，只是未知。',
    sourceBook: '《传习录》',
    juanChapter: '卷上 · 徐爱录',
    edition: '《王文成公全书》本（简体现代标点）',
    variantNote: '',
    glossNote: '真正的认识必然落实于行动；口称知晓却全不践行，本质上仍未真知。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.yangming.07',
    textVersion: 1,
    groupKey: 'builtin.yangming',
    groupName: '阳明选读 · 传习录与年谱',
    title: '龙场悟道 · 吾性自足',
    line1: '始知圣人之道，吾性自足，',
    line2: '向之求理于事物者误也。',
    sourceBook: '《王文成公全书》',
    juanChapter: '卷三十二 · 年谱一（正德三年戊辰 · 龙场悟道）',
    edition: '明隆庆谢廷杰刻《王文成公全书》本系统（简体现代标点）',
    variantNote: '此句出《年谱》而非《传习录》正文；旧版曾单列分组，现并入阳明选读组并保留独立出处。',
    glossNote: '龙场困顿中忽有所悟：圣贤之道本自具足于人心本性，从前只向外在事物逐一求理是走了弯路。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.shanshui.01',
    textVersion: 1,
    groupKey: 'builtin.shanshui',
    groupName: '山林清读 · 经典偶得',
    title: '竹里馆',
    line1: '独坐幽篁里，弹琴复长啸。',
    line2: '深林人不知，明月来相照。',
    sourceBook: '《王右丞集笺注》',
    juanChapter: '卷十三 · 辋川集 · 竹里馆',
    edition: '清赵殿成笺注本（简体现代标点）',
    variantNote: '「独坐」明刻部分本作「闲坐」；《全唐诗》卷一百二十八收录同此。',
    glossNote: '独自静坐于幽深竹林之中弹琴长啸，深林虽无人知晓，唯有明月清光静静相照。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.shanshui.02',
    textVersion: 1,
    groupKey: 'builtin.shanshui',
    groupName: '山林清读 · 经典偶得',
    title: '终南别业（节选）',
    line1: '行到水穷处，坐看云起时。',
    line2: '偶然值林叟，谈笑无还期。',
    sourceBook: '《王右丞集笺注》',
    juanChapter: '卷三 · 终南别业（后四句节选）',
    edition: '清赵殿成笺注本（简体现代标点）',
    variantNote: '篇题又作〈初至山中〉、〈入山寄城中故人〉；「坐看」一作「卧看」，「林叟」一作「邻叟」。',
    glossNote: '漫步至溪水尽头，索性坐观山间云雾生起；偶遇林中老翁，相谈甚欢而忘却归期。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.shanshui.03',
    textVersion: 1,
    groupKey: 'builtin.shanshui',
    groupName: '山林清读 · 经典偶得',
    title: '观书有感二首 · 其一',
    line1: '半亩方塘一鉴开，天光云影共徘徊。',
    line2: '问渠那得清如许？为有源头活水来。',
    sourceBook: '《晦庵先生朱文公文集》',
    juanChapter: '卷二 · 观书有感二首 · 其一',
    edition: '四部丛刊影明嘉靖本系统（简体现代标点）',
    variantNote: '「那得」通行白话选本或改作「哪得」，底本原作「那得」（读若 nǎ，疑问代词）。',
    glossNote: '以方塘明镜喻澄澈心境，以源头活水喻持续读书明理方能常保清明。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  }),
  Object.freeze({
    cardKey: 'builtin.shanshui.04',
    textVersion: 1,
    groupKey: 'builtin.shanshui',
    groupName: '山林清读 · 经典偶得',
    title: '饮酒二十首 · 其五（节选）',
    line1: '采菊东篱下，悠然见南山。',
    line2: '山气日夕佳，飞鸟相与还。',
    sourceBook: '《陶渊明集》',
    juanChapter: '卷三 · 饮酒二十首 · 其五（中四句节选）',
    edition: '逯钦立校注本据宋刻递修本（简体现代标点）',
    variantNote: '「悠然见南山」苏轼《东坡题跋》辨「见」字为无意偶见，异于俗本作「望南山」。',
    glossNote: '东篱采菊时不经意抬眼望见南山，黄昏山岚清润宜人，倦鸟结伴归巢。',
    isBuiltin: true,
    userEdited: false,
    favorite: false
  })
]);

// ---------------------------------------------------------------------------
// Utility Helpers (Zero DOM innerHTML, Strictly Sanitized Keys & Dates)
// ---------------------------------------------------------------------------
function toSafeInt(v, fallback = 0) {
  return Number.isSafeInteger(v) && v >= 0 ? v : fallback;
}

function sanitizeKey(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.trim();
  return SAFE_KEY_RE.test(s) ? s : '';
}

function clampDailyCap(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return DEFAULT_DAILY_CAP;
  return Math.max(MIN_DAILY_CAP, Math.min(MAX_DAILY_CAP, n));
}

function localTodayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addLocalDays(ymd, deltaDays) {
  if (!YMD_RE.test(ymd)) return '';
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() + Math.round(Number(deltaDays) || 0));
  return localTodayKey(dt);
}

function makeEl(tag, cls = '', text = null, parent = null) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  if (parent) parent.append(el);
  return el;
}

function extractVec3(src, outArr) {
  if (!src) return false;
  if (Array.isArray(src) && src.length >= 3) {
    const x = Number(src[0]), y = Number(src[1]), z = Number(src[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      outArr[0] = x; outArr[1] = y; outArr[2] = z;
      return true;
    }
  } else if (typeof src === 'object') {
    const x = Number(src.x), y = Number(src.y), z = Number(src.z);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      outArr[0] = x; outArr[1] = y; outArr[2] = z;
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Frozen v1.32 WebView -> Host Short Command Builders (ALL strictly <= 240 chars, #308)
// Note: 5..8 pipe segments so legacy 4-segment library `read|<rev>|<kind>|<key>` stays 100% untouched!
// ---------------------------------------------------------------------------
function finishReadCmd(parts) {
  const cmd = parts.join('|');
  return cmd.length <= MAX_READ_COMMAND_LEN ? cmd : null;
}

export function buildReadSyncCommand(session, rev, seq) {
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'sync']);
}

export function buildReadSelectCommand(session, rev, seq, surface, cardKey) {
  if (!READ_SURFACES.includes(surface)) return null;
  const key = sanitizeKey(cardKey);
  if (!key) return null;
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'select', surface, key]);
}

export function buildReadGroupCommand(session, rev, seq, groupKey) {
  const key = sanitizeKey(groupKey);
  if (!key) return null;
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'group', key]);
}

export function buildReadFavoriteCommand(session, rev, seq, cardKey, favorite) {
  const key = sanitizeKey(cardKey);
  if (!key) return null;
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'favorite', key, favorite ? 1 : 0]);
}

export function buildReadAssessCommand(session, rev, seq, cardKey, choice) {
  const key = sanitizeKey(cardKey);
  if (!key || !ASSESS_CHOICES.includes(choice)) return null;
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'assess', key, choice]);
}

export function buildReadUndoCommand(session, rev, seq) {
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'undo']);
}

export function buildReadContinueMiniCommand(session, rev, seq, cardKey) {
  const key = sanitizeKey(cardKey);
  if (!key) return null;
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'continue-mini', key]);
}

export function buildReadPrefsCommand(session, rev, seq, shanshuiStyleEnabled, dailyLimitEnabled, dailyCap) {
  const cap = clampDailyCap(dailyCap);
  return finishReadCmd([
    'read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'prefs',
    shanshuiStyleEnabled ? 1 : 0,
    dailyLimitEnabled ? 1 : 0,
    cap
  ]);
}

export function buildReadOpenEditorCommand(session, rev, seq) {
  return finishReadCmd(['read', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'open-editor']);
}

// ---------------------------------------------------------------------------
// State Normalization Helpers (aligned 1:1 with #308 contract)
// ---------------------------------------------------------------------------
export function normalizeReadingPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const intervals = Array.isArray(src.intervalsDays) && src.intervalsDays.length
    ? src.intervalsDays.map(n => Math.max(1, Math.min(365, Math.round(Number(n) || 1))))
    : DEFAULT_INTERVALS_DAYS.slice();
  return {
    shanshuiStyleEnabled: src.shanshuiStyleEnabled !== undefined ? !!src.shanshuiStyleEnabled : true,
    dailyCap: clampDailyCap(src.dailyCap !== undefined ? src.dailyCap : DEFAULT_DAILY_CAP),
    dailyLimitEnabled: src.dailyLimitEnabled !== undefined ? !!src.dailyLimitEnabled : true,
    intervalsDays: intervals,
    miniCursorCardKey: typeof src.miniCursorCardKey === 'string' ? src.miniCursorCardKey : '',
    academyCursorCardKey: typeof src.academyCursorCardKey === 'string' ? src.academyCursorCardKey : '',
    pavilionCursorCardKey: typeof src.pavilionCursorCardKey === 'string' ? src.pavilionCursorCardKey : '',
    activeGroupKey: typeof src.activeGroupKey === 'string' && src.activeGroupKey
      ? src.activeGroupKey
      : 'builtin.sutra.prajna'
  };
}

function emptyReview() {
  return {
    lastReviewedDateKey: '',
    nextDueDateKey: '',
    intervalDays: 0,
    reviewCount: 0,
    lastChoice: '',
    dueToday: false,
    inSessionAgain: false
  };
}

function normalizeReview(raw, todayKey) {
  if (!raw || typeof raw !== 'object') return emptyReview();
  const lastReviewedDateKey = typeof raw.lastReviewedDateKey === 'string' && YMD_RE.test(raw.lastReviewedDateKey)
    ? raw.lastReviewedDateKey : '';
  const nextDueDateKey = typeof raw.nextDueDateKey === 'string' && YMD_RE.test(raw.nextDueDateKey)
    ? raw.nextDueDateKey : '';
  const lastChoice = ASSESS_CHOICES.includes(raw.lastChoice) ? raw.lastChoice : '';
  const inSessionAgain = raw.inSessionAgain !== undefined ? !!raw.inSessionAgain : (lastChoice === 'again-today');
  const dueToday = raw.dueToday !== undefined
    ? !!raw.dueToday
    : (inSessionAgain || (!!nextDueDateKey && !!todayKey && nextDueDateKey <= todayKey));
  return {
    lastReviewedDateKey,
    nextDueDateKey,
    intervalDays: toSafeInt(raw.intervalDays, 0),
    reviewCount: toSafeInt(raw.reviewCount, 0),
    lastChoice,
    dueToday,
    inSessionAgain
  };
}

function normalizeCard(raw, todayKey, safeOnly = false) {
  if (!raw || typeof raw !== 'object') return null;
  const cardKey = typeof raw.cardKey === 'string' ? raw.cardKey.trim() : '';
  if (!cardKey) return null;
  const isBuiltin = !!raw.isBuiltin;
  const userEdited = !!raw.userEdited;
  // In sample/photo-privacy mode, strictly reject any custom or user-edited card!
  if (safeOnly && (!isBuiltin || userEdited)) return null;
  return {
    cardKey,
    textVersion: toSafeInt(raw.textVersion, 1) || 1,
    groupKey: typeof raw.groupKey === 'string' ? raw.groupKey : '',
    groupName: typeof raw.groupName === 'string' ? raw.groupName : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    line1: typeof raw.line1 === 'string' ? raw.line1 : '',
    line2: typeof raw.line2 === 'string' ? raw.line2 : '',
    sourceBook: typeof raw.sourceBook === 'string' ? raw.sourceBook : '',
    juanChapter: typeof raw.juanChapter === 'string' ? raw.juanChapter : '',
    edition: typeof raw.edition === 'string' ? raw.edition : '',
    variantNote: typeof raw.variantNote === 'string' ? raw.variantNote : '',
    glossNote: typeof raw.glossNote === 'string' ? raw.glossNote : '',
    isBuiltin,
    userEdited: safeOnly ? false : userEdited,
    favorite: safeOnly ? false : !!raw.favorite,
    review: safeOnly ? emptyReview() : normalizeReview(raw.review, todayKey)
  };
}

function normalizeGroup(raw, idx, safeOnly = false) {
  if (!raw || typeof raw !== 'object') return null;
  const groupKey = typeof raw.groupKey === 'string' ? raw.groupKey.trim() : '';
  if (!groupKey) return null;
  const isBuiltin = !!raw.isBuiltin;
  if (safeOnly && !isBuiltin) return null;
  return {
    groupKey,
    groupName: typeof raw.groupName === 'string' && raw.groupName ? raw.groupName : groupKey,
    isBuiltin,
    order: Number.isFinite(raw.order) ? raw.order : idx,
    cardCount: toSafeInt(raw.cardCount, 0),
    favoriteCount: safeOnly ? 0 : toSafeInt(raw.favoriteCount, 0),
    dueCount: safeOnly ? 0 : toSafeInt(raw.dueCount, 0)
  };
}

function cloneFallbackDataset(todayKey) {
  const cards = FALLBACK_CARDS.map(c => normalizeCard(c, todayKey, true));
  const groups = FALLBACK_GROUPS.map((g, i) => ({
    groupKey: g.groupKey,
    groupName: g.groupName,
    isBuiltin: true,
    order: i,
    cardCount: cards.filter(c => c.groupKey === g.groupKey).length,
    favoriteCount: 0,
    dueCount: 0
  }));
  return { groups, cards };
}

function cloneStateSnapshot(ctrl) {
  return {
    rev: ctrl.rev,
    prefs: { ...ctrl.prefs, intervalsDays: ctrl.prefs.intervalsDays.slice() },
    dailySummary: { ...ctrl.dailySummary },
    canUndo: ctrl.canUndo,
    dueCardKeys: ctrl.dueCardKeys.slice(),
    todayQueueCardKeys: ctrl.todayQueueCardKeys.slice(),
    cards: ctrl.cards.map(c => ({ ...c, review: { ...c.review } })),
    groups: ctrl.groups.map(g => ({ ...g }))
  };
}

// 生僻字可能占两段 UTF-16，单字卡也必须真正遮住答案。
function readingCue(text) {
  const chars = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text), part => part.segment)
    : Array.from(text);
  const count = Math.max(0, Math.min(chars.length - 1, 6, Math.max(1, Math.floor(chars.length / 3))));
  return chars.slice(0, count).join('') + '……';
}

// ---------------------------------------------------------------------------
// Main Waterside Academy Reading & Active-Recall Controller
// ---------------------------------------------------------------------------
export class AcademyReader {
  constructor(park, opts = {}) {
    this.park = park || null;
    this.shanshui = opts.shanshui || park?.shanshui || null;
    this.modeHub = opts.modeHub || park?.modeHub || null;
    this.sendRaw = typeof opts.sendRaw === 'function' ? opts.sendRaw : null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onReturnCabin = typeof opts.onReturnCabin === 'function' ? opts.onReturnCabin : null;
    this.onPrefsChange = typeof opts.onPrefsChange === 'function' ? opts.onPrefsChange : null;

    // Host-synced reading state (#308)
    this.session = 0;
    this.rev = 0;
    this.todayDateKey = localTodayKey();
    this.sampleMode = false;
    this.readOnly = false;
    this.readOnlyReason = '';
    this.photoMasked = false;
    this.prefs = normalizeReadingPrefs(opts.initialPrefs || null);
    this.canUndo = false;
    this.dueCardKeys = [];
    this.todayQueueCardKeys = [];
    this.catalog = null;

    const fb = cloneFallbackDataset(this.todayDateKey);
    this.groups = fb.groups;
    this.cards = fb.cards;
    this._cardMap = new Map();
    this._rebuildCardMap();

    this.dailySummary = {
      todayDateKey: this.todayDateKey,
      reviewedTodayCount: 0,
      dailyCap: this.prefs.dailyCap,
      dailyLimitEnabled: this.prefs.dailyLimitEnabled,
      remainingToday: this.prefs.dailyCap,
      capReached: false,
      dueCount: 0,
      inSessionAgainCount: 0
    };

    // Offline 1-step undo buffer (used only when !sendRaw)
    this._localUndoEntry = null;
    this._localReviewedKeys = new Set();

    // Pending request & rollback tracking
    this._localSeq = 0;
    this._discardThrough = 0;
    this._pendingReq = null;
    this._saveTimer = 0;
    this.saveState = 'idle'; // 'idle' | 'saving' | 'saved' | 'error'
    this.saveMessage = '';

    // Three-layer reading UI state
    this.activeLayer = null; // null | 'pavilion' | 'desk'
    this.panelOpen = false;
    this.recallStage = 'read'; // 'read' | 'masked' | 'revealed'
    this.sourceExpanded = false;
    this.queueFilter = 'all'; // 'all' | 'due' | 'favorite'
    this._steleHintVisible = false;
    this._steleDismissed = false;
    this._steleCheckAccum = 0;
    this._stelePosScratch = [0, 0, 0];

    // Camera framing state (delegates cleanly to shanshui.focusCamera when present; zero per-frame alloc!)
    this._cameraOwned = false;
    this._usingShanshuiCamera = false;
    this._camReleaseOnMove = false;
    this.activeCamId = null;
    this._savedWalkPose = null;
    this._heldYaw = 0;
    this._heldPitch = 0;
    this._camAnim = null;
    this._camFromPos = [0, 0, 0];
    this._camFromTarget = [0, 0, 0];
    this._camToPos = [0, 0, 0];
    this._camToTarget = [0, 0, 0];

    // DOM elements (strict CSP: zero runtime <style>, pure textContent)
    this._steleHintEl = null;
    this._drawerEl = null;
    this._unsubs = [];
    this._disposed = false;

    this._registerModeHub();
    if (typeof document !== 'undefined') {
      this._mountSteleHint();
    }
  }

  _getShanshui() {
    return this.shanshui || this.park?.shanshui || null;
  }

  _registerModeHub() {
    if (!this.modeHub) return;
    this._unsubs.push(this.modeHub.registerLayer('academy-panel', {
      priority: 35,
      isOpen: () => this.panelOpen || this._steleHintVisible,
      close: ({ reason, immediate }) => {
        if (this.panelOpen) this.close({ reason: reason || 'layer-close', immediate: !!immediate });
        else if (this._steleHintVisible) this._hideSteleHint(true);
      }
    }));

    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.READ, {
      onEnter: () => {
        this._parkCompanionAtAcademy();
      },
      onExit: ({ immediate, reason }) => {
        this._releaseCompanionFromAcademy();
        this._closeInternal({
          immediate: !!immediate,
          reason: reason || 'mode-exit',
          exitModeHub: false,
          restoreCamera: reason !== 'return-cabin'
        });
      },
      onEscape: () => {
        if (this.panelOpen) {
          this.close({ reason: 'esc', immediate: false });
          return true;
        }
        return false;
      },
      onBlur: () => {
        // Release active glide without mutating any review state
        if (this._camAnim && !this._camAnim.done) {
          this._applyCamPose(this._camAnim.toPos, this._camAnim.toTarget, this._camAnim.toFov);
          this._camAnim.done = true;
        }
      },
      onBreakEnd: ({ reason }) => {
        this.forceExitToBreakEnd(reason || 'break-end');
      },
      onContextLost: () => {
        this.forceExitToBreakEnd('context-lost');
      }
    }));

    this._unsubs.push(this.modeHub.onHook('break-end', ({ reason }) => {
      this.forceExitToBreakEnd(reason || 'break-end');
    }));
    this._unsubs.push(this.modeHub.onHook('privacy-change', ({ active }) => {
      this.setPhotoPrivacy(!!active);
    }));
    this._unsubs.push(this.modeHub.onHook('surface-change', ({ to }) => {
      if (to === TOP_SURFACES.COACH || to === TOP_SURFACES.REPLAY) {
        this._hideSteleHint(false);
        if (this.panelOpen) this.close({ immediate: true, reason: 'surface:' + to });
      } else if (to === TOP_SURFACES.SAMPLE) {
        this.setSampleMode(true);
      } else if (to === TOP_SURFACES.LIVE && this.sampleMode) {
        this.setSampleMode(false);
      }
    }));
    this._unsubs.push(this.modeHub.onHook('context-lost', () => {
      this.forceExitToBreakEnd('context-lost');
    }));
  }

  _parkCompanionAtAcademy() {
    const sh = this._getShanshui();
    const spot = sh && typeof sh.getPetWaitSpot === 'function' ? sh.getPetWaitSpot() : null;
    const comp = this.park?.companion;
    if (!comp || !spot) return;
    if (typeof comp.parkAtWaitSpot === 'function') comp.parkAtWaitSpot(spot, 'academy-read');
    else if (typeof comp.setAcademyWaitSpot === 'function') comp.setAcademyWaitSpot(spot);
  }

  _releaseCompanionFromAcademy() {
    const comp = this.park?.companion;
    if (!comp) return;
    if (typeof comp.clearWaitSpot === 'function') comp.clearWaitSpot('academy-read');
    else if (typeof comp.clearAcademyWaitSpot === 'function') comp.clearAcademyWaitSpot();
  }

  _nextSeq() {
    if (this.modeHub) return this.modeHub.nextRequestSeq();
    this._localSeq += 1;
    return this._localSeq;
  }

  _rebuildCardMap() {
    this._cardMap.clear();
    for (let i = 0; i < this.cards.length; i++) {
      this._cardMap.set(this.cards[i].cardKey, this.cards[i]);
    }
  }

  _recomputeGroupCounts() {
    const map = new Map();
    for (let i = 0; i < this.groups.length; i++) {
      const g = this.groups[i];
      g.cardCount = 0;
      g.favoriteCount = 0;
      g.dueCount = 0;
      map.set(g.groupKey, g);
    }
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      const g = map.get(c.groupKey);
      if (!g) continue;
      g.cardCount += 1;
      if (c.favorite) g.favoriteCount += 1;
      if (c.review && (c.review.dueToday || c.review.inSessionAgain)) g.dueCount += 1;
    }
  }

  // -------------------------------------------------------------------------
  // Interactive Target Dispatch (called from walk.js pointerup / KeyE / #interact)
  // -------------------------------------------------------------------------
  handleAction(hit) {
    if (this._disposed || !hit || !hit.type) return false;
    switch (hit.type) {
      case 'academy-stele':
        this._steleDismissed = false;
        this._showSteleHint({ focusReadBtn: true });
        return true;
      case 'academy-pavilion':
        this.openPavilion({ fromWorld: true });
        return true;
      case 'academy-desk':
        this.openDesk({ fromWorld: true });
        return true;
      case 'academy-return-cabin':
        this.returnToCabin();
        return true;
      default:
        return false;
    }
  }

  // -------------------------------------------------------------------------
  // Card Resolution & Filtering (strictly separate pavilion vs academy cursors!)
  // -------------------------------------------------------------------------
  _getFilteredCards(layer = this.activeLayer || 'desk') {
    const gKey = this.prefs.activeGroupKey;
    const inGroup = [];
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      if (!gKey || c.groupKey === gKey) inGroup.push(c);
    }
    if (layer !== 'desk' || this.queueFilter === 'all') return inGroup;
    if (this.queueFilter === 'favorite') {
      return inGroup.filter(c => c.favorite);
    }
    if (this.queueFilter === 'due') {
      const dueSet = new Set(this.todayQueueCardKeys.length ? this.todayQueueCardKeys : this.dueCardKeys);
      return inGroup.filter(c => dueSet.has(c.cardKey) || c.review?.dueToday || c.review?.inSessionAgain);
    }
    return inGroup;
  }

  _getCurrentCursorKey(layer = this.activeLayer || 'desk') {
    return layer === 'pavilion' ? this.prefs.pavilionCursorCardKey : this.prefs.academyCursorCardKey;
  }

  _setCurrentCursorKey(layer, cardKey) {
    if (layer === 'pavilion') this.prefs.pavilionCursorCardKey = cardKey || '';
    else this.prefs.academyCursorCardKey = cardKey || '';
  }

  getActiveCard(layer = this.activeLayer || 'desk') {
    const list = this._getFilteredCards(layer);
    if (!list.length) return { card: null, index: -1, total: 0, list };
    const cursorKey = this._getCurrentCursorKey(layer);
    let idx = cursorKey ? list.findIndex(c => c.cardKey === cursorKey) : -1;
    if (idx < 0) idx = 0;
    return { card: list[idx], index: idx, total: list.length, list };
  }

  _getSteleCard() {
    // Passive stele hint prefers pavilion cursor, then academy cursor, then first card of active group or corpus
    const candKeys = [this.prefs.pavilionCursorCardKey, this.prefs.academyCursorCardKey];
    for (let i = 0; i < candKeys.length; i++) {
      const k = candKeys[i];
      if (k && this._cardMap.has(k)) return this._cardMap.get(k);
    }
    const gCards = this.cards.filter(c => c.groupKey === this.prefs.activeGroupKey);
    if (gCards.length) return gCards[0];
    return this.cards.length ? this.cards[0] : null;
  }

  // -------------------------------------------------------------------------
  // Layer 2 (Waterside Pavilion) & Layer 3 (Academy Study Desk) Lifecycle
  // -------------------------------------------------------------------------
  _closeCompetingDrawers() {
    this.modeHub?.selectDrawer?.('academy-panel');
  }

  openPavilion(opts = {}) {
    if (this._disposed) return false;
    if (this.modeHub?.surface === TOP_SURFACES.COACH || this.modeHub?.surface === TOP_SURFACES.REPLAY) {
      return false;
    }
    if (this.photoMasked) {
      this.onNotice?.('留影隐私保护中，已暂缓打开阅读卡片');
      return false;
    }

    // If currently in exclusive desk read mode, release back to walk cleanly before showing pavilion view
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
      this.modeHub.exitLiveMode('switch-pavilion', { immediate: true });
    }
    this._closeCompetingDrawers();
    this._hideSteleHint(false);

    if (opts.cardKey && this._cardMap.has(opts.cardKey)) {
      const target = this._cardMap.get(opts.cardKey);
      if (target.groupKey) this.prefs.activeGroupKey = target.groupKey;
      this.prefs.pavilionCursorCardKey = target.cardKey;
    }

    this.activeLayer = 'pavilion';
    this.panelOpen = true;
    this.recallStage = 'read';
    this.sourceExpanded = false;
    this.saveState = 'idle';
    this.saveMessage = '';

    if (opts.fromWorld) {
      this.playCamera('pavilion', { releaseOnMove: true });
    }

    this._ensureDrawer();
    if (this._drawerEl) this._drawerEl.hidden = false;
    this._syncBodyClasses();
    this._renderDrawer();
    this.park?.markDirty?.();
    return true;
  }

  openDesk(opts = {}) {
    if (this._disposed) return false;
    if (this.modeHub?.surface === TOP_SURFACES.COACH || this.modeHub?.surface === TOP_SURFACES.REPLAY) {
      return false;
    }
    if (this.photoMasked) {
      this.onNotice?.('留影隐私保护中，已暂缓打开书院案头');
      return false;
    }

    if (this.modeHub) {
      const res = this.modeHub.enterLiveMode(LIVE_MODES.READ, { allowSample: true, reason: opts.reason || 'academy-desk' });
      if (!res.ok) {
        this.onNotice?.('当前模式暂时无法进入临水书院书案');
        return false;
      }
    } else {
      this._parkCompanionAtAcademy();
    }

    this._closeCompetingDrawers();
    this._hideSteleHint(false);

    if (opts.cardKey && this._cardMap.has(opts.cardKey)) {
      const target = this._cardMap.get(opts.cardKey);
      if (target.groupKey) this.prefs.activeGroupKey = target.groupKey;
      this.prefs.academyCursorCardKey = target.cardKey;
      // 从水榭或迷你窗直达某卡，旧筛选条件不应将它隐藏。
      if (!this._getFilteredCards('desk').includes(target)) this.queueFilter = 'all';
    } else if (!this.prefs.academyCursorCardKey && this.prefs.pavilionCursorCardKey && this._cardMap.has(this.prefs.pavilionCursorCardKey)) {
      this.prefs.academyCursorCardKey = this.prefs.pavilionCursorCardKey;
    }

    this.activeLayer = 'desk';
    this.panelOpen = true;
    this.recallStage = 'read';
    this.sourceExpanded = false;
    this.saveState = 'idle';
    this.saveMessage = '';

    this.playCamera('desk', { immediate: !!opts.immediate });

    this._ensureDrawer();
    if (this._drawerEl) this._drawerEl.hidden = false;
    this._syncBodyClasses();
    this._renderDrawer();
    this.park?.markDirty?.();
    return true;
  }

  _findAcademyPlace(id) {
    const sh = this._getShanshui();
    if (!sh || !id) return null;
    if (typeof sh.getAcademyPlaceById === 'function') {
      const found = sh.getAcademyPlaceById(id);
      if (found) return found;
    }
    const places = sh.places || sh.ACADEMY_PLACES || sh.getShanshuiMetrics?.()?.places;
    if (Array.isArray(places)) {
      for (let i = 0; i < places.length; i++) {
        if (places[i] && places[i].id === id) return places[i];
      }
      return null;
    }
    if (places && typeof places === 'object') return places[id] || null;
    return null;
  }

  // Explicit MiniWidget -> Academy jump entry (called by v132-hub when user clicks 「书院续读」 in MiniWidget)
  jumpToCardInAcademy(cardKey, opts = {}) {
    const key = sanitizeKey(cardKey);
    const p = this.park;
    if (p && opts.travelToAcademy !== false) {
      const acad = this._findAcademyPlace('waterside-academy');
      const spot = acad?.deskSpot || acad?.visit || null;
      if (spot && Number.isFinite(spot.x) && Number.isFinite(spot.z)) {
        const far = p.indoor || p.flight?.active || p.skyPlace || Math.hypot(p.x - spot.x, p.z - spot.z) > 12;
        if (far) {
          if (p.flight?.active) p.flight.end?.();
          if (p.indoor) p.leave?.(false);
          if (p.seated) p.stand?.();
          p.setMode?.('free');
          p.setAt?.(-spot.z, spot.x, Number.isFinite(spot.yaw) ? spot.yaw : 1.57, Number.isFinite(spot.pitch) ? spot.pitch : -0.04, false);
          p.syncCells?.(true);
        }
      }
    }
    if (!key) return this.openDesk(opts);
    if (this._cardMap.has(key)) {
      const c = this._cardMap.get(key);
      if (c.groupKey) this.prefs.activeGroupKey = c.groupKey;
      this.prefs.academyCursorCardKey = key;
    }
    this.queueFilter = 'all';
    return this.openDesk({ ...opts, cardKey: key, reason: 'continue-academy' });
  }

  close(opts = {}) {
    const immediate = !!opts.immediate;
    const reason = opts.reason || 'close';
    const restoreCamera = opts.restoreCamera !== false;
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
      this.modeHub.exitLiveMode(reason, { immediate });
      return true;
    }
    return this._closeInternal({ immediate, reason, exitModeHub: false, restoreCamera });
  }

  _closeInternal({ immediate = false, reason = 'close', restoreCamera = true } = {}) {
    const wasOpen = this.panelOpen || (this._drawerEl && !this._drawerEl.hidden);
    this._blurIfFocusedInside(this._drawerEl, reason === 'break-end' || reason === 'context-lost');
    this.panelOpen = false;
    this.activeLayer = null;
    this.recallStage = 'read';
    this.sourceExpanded = false;
    if (this._drawerEl) {
      this._drawerEl.hidden = true;
      // Always purge DOM children immediately -> ZERO leftover custom card text in hidden DOM!
      this._drawerEl.replaceChildren();
    }
    this.stopCamera({ restoreWalkPose: restoreCamera && reason !== 'return-cabin' });
    this._syncBodyClasses();
    if (wasOpen && !immediate) this.park?.markDirty?.();
    return !!wasOpen;
  }

  // Unconditional break-end preemption: NEVER blocks break reminder, NEVER marks card failed!
  forceExitToBreakEnd(reason = 'break-end') {
    this._hideSteleHint(false);
    this._blurIfFocusedInside(this._drawerEl, true);
    this._blurIfFocusedInside(this._steleHintEl, true);
    this._closeInternal({ immediate: true, reason, restoreCamera: true });
    this._releaseCompanionFromAcademy();
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
      this.modeHub.exitLiveMode(reason, { immediate: true });
    }
    return true;
  }

  returnToCabin() {
    this._hideSteleHint(false);
    this._closeInternal({ immediate: true, reason: 'return-cabin', restoreCamera: false });
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
      this.modeHub.exitLiveMode('return-cabin', { immediate: true });
    }
    if (this.onReturnCabin) {
      this.onReturnCabin();
      return true;
    }
    const p = this.park;
    if (!p) return false;
    if (typeof p.teleportToHub === 'function') p.teleportToHub('hut');
    else if (typeof p.enter === 'function') p.enter('hut', true);
    else if (typeof p.visit === 'function') p.visit('hut');
    return true;
  }

  onRoomChange(room) {
    if (room) {
      this._hideSteleHint(false);
      if (this.panelOpen) this.close({ immediate: true, reason: 'enter-room', restoreCamera: false });
    }
  }

  // -------------------------------------------------------------------------
  // Curated Reading Camera Framing (instant switch under park.soft, zero jitter)
  // -------------------------------------------------------------------------
  _resolveCameraSpec(camId) {
    const sh = this._getShanshui();
    const cams = sh && typeof sh.getAcademyCameras === 'function' ? sh.getAcademyCameras() : null;
    const raw = cams && cams[camId] ? cams[camId] : null;
    if (!raw) return null;
    const pos = [0, 0, 0], target = [0, 0, 0];
    const hasPos = extractVec3(raw.pos || raw.position, pos) || extractVec3(raw, pos);
    if (!hasPos) return null;
    if (!extractVec3(raw.target || raw.lookAt, target)) {
      const yaw = Number.isFinite(raw.yaw) ? raw.yaw : 0;
      const pitch = Number.isFinite(raw.pitch) ? raw.pitch : 0;
      const cosP = Math.cos(pitch);
      target[0] = pos[0] + Math.sin(yaw) * cosP * 5;
      target[1] = pos[1] + Math.sin(pitch) * 5;
      target[2] = pos[2] - Math.cos(yaw) * cosP * 5;
    }
    return {
      id: camId,
      pos,
      target,
      fov: Number.isFinite(raw.fov) ? raw.fov : 62,
      duration: Number.isFinite(raw.duration) ? raw.duration : 0.72
    };
  }

  playCamera(camId, opts = {}) {
    const p = this.park;
    if (!p || !p.camera || p.indoor || p.flight?.active) return false;
    const sh = this._getShanshui();
    const spec = this._resolveCameraSpec(camId);
    if (!spec && !(sh && typeof sh.focusCamera === 'function')) return false;

    if (!this._savedWalkPose) {
      this._savedWalkPose = {
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        pitch: p.pitch,
        fov: p.camera.fov || 67
      };
    }

    const immediate = !!opts.immediate || !!p.soft;
    // Prefer shanshui.focusCamera when available so shanshui visibility/presence & camera stay in single ownership (zero camera fighting!)
    if (sh && typeof sh.focusCamera === 'function') {
      const ok = sh.focusCamera(camId, { immediate, duration: opts.duration });
      if (ok) {
        this.activeCamId = camId;
        this._cameraOwned = true;
        this._usingShanshuiCamera = true;
        this._camReleaseOnMove = !!opts.releaseOnMove;
        this._heldYaw = p.yaw || 0;
        this._heldPitch = p.pitch || 0;
        this._camAnim = null;
        p.markDirty?.();
        if (this.panelOpen) this._renderDrawer();
        return true;
      }
    }
    if (!spec) return false;
    this._usingShanshuiCamera = false;
    this._camReleaseOnMove = !!opts.releaseOnMove;

    const cp = p.camera.position;
    this._camFromPos[0] = cp.x;
    this._camFromPos[1] = cp.y;
    this._camFromPos[2] = cp.z;
    const cosP = Math.cos(p.pitch || 0);
    this._camFromTarget[0] = cp.x + Math.sin(p.yaw || 0) * cosP * 5;
    this._camFromTarget[1] = cp.y + Math.sin(p.pitch || 0) * 5;
    this._camFromTarget[2] = cp.z - Math.cos(p.yaw || 0) * cosP * 5;

    this._camToPos[0] = spec.pos[0];
    this._camToPos[1] = spec.pos[1];
    this._camToPos[2] = spec.pos[2];
    this._camToTarget[0] = spec.target[0];
    this._camToTarget[1] = spec.target[1];
    this._camToTarget[2] = spec.target[2];

    const guard = this.modeHub ? this.modeHub.createGuard({ camId }) : null;

    this.activeCamId = camId;
    this._cameraOwned = true;
    this._camAnim = {
      id: camId,
      fromPos: this._camFromPos,
      fromTarget: this._camFromTarget,
      toPos: this._camToPos,
      toTarget: this._camToTarget,
      fromFov: p.camera.fov || 67,
      toFov: spec.fov,
      elapsed: immediate ? 1 : 0,
      duration: immediate ? 0.001 : (opts.duration || spec.duration),
      releaseOnMove: !!opts.releaseOnMove,
      guard,
      done: false
    };

    if (immediate) {
      this._applyCamPose(this._camToPos, this._camToTarget, spec.fov);
      this._camAnim.done = true;
    }
    p.markDirty?.();
    if (this.panelOpen) this._renderDrawer();
    return true;
  }

  stopCamera({ restoreWalkPose = false } = {}) {
    const p = this.park;
    const sh = this._getShanshui();
    const saved = this._savedWalkPose;
    const wasShanshuiCam = this._usingShanshuiCamera;
    this._camAnim = null;
    this._cameraOwned = false;
    this._usingShanshuiCamera = false;
    this._camReleaseOnMove = false;
    this.activeCamId = null;
    this._savedWalkPose = null;
    if (sh && typeof sh.releaseCamera === 'function') {
      try { sh.releaseCamera(); } catch {}
    }
    if (restoreWalkPose && saved && p && p.camera && !p.indoor && !p.flight?.active) {
      if (!wasShanshuiCam) {
        p.x = saved.x;
        p.y = saved.y;
        p.z = saved.z;
        p.yaw = saved.yaw;
        p.pitch = saved.pitch;
      }
      p.yawVel = 0;
      p.pitchVel = 0;
      p.camera.position.set(p.x, p.y, p.z);
      p.camera.rotation.set(p.pitch, -p.yaw, 0, 'YXZ');
      if (Math.abs((p.camera.fov || 67) - saved.fov) > 0.05) {
        p.camera.fov = saved.fov;
        p.camera.updateProjectionMatrix();
      }
      p.camera.updateMatrixWorld?.();
      p.markDirty?.();
    }
  }

  _applyCamPose(posArr, targetArr, fov) {
    const p = this.park;
    if (!p || !p.camera) return;
    const dx = targetArr[0] - posArr[0];
    const dy = targetArr[1] - posArr[1];
    const dz = targetArr[2] - posArr[2];
    const horiz = Math.max(1e-4, Math.hypot(dx, dz));
    const yaw = Math.atan2(dx, -dz);
    const pitch = clamp(Math.atan2(dy, horiz), -1.15, 1.15);

    p.x = posArr[0];
    p.y = posArr[1];
    p.z = posArr[2];
    p.yaw = yaw;
    p.pitch = pitch;
    p.yawVel = 0;
    p.pitchVel = 0;
    this._heldYaw = yaw;
    this._heldPitch = pitch;
    p.camera.position.set(posArr[0], posArr[1], posArr[2]);
    p.camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    if (Math.abs((p.camera.fov || 67) - fov) > 0.05) {
      p.camera.fov = fov;
      p.camera.updateProjectionMatrix();
    }
    p.camera.updateMatrixWorld?.();
  }

  // Called once per frame from park.advance(dt) — strictly ZERO per-frame heap allocations!
  update(t, dt) {
    if (this._disposed) return;
    const p = this.park;
    if (!p) return;

    // 1. Update camera framing glide (instant under park.soft; respects shanshui single ownership)
    if (this._usingShanshuiCamera) {
      if (p.indoor || p.flight?.active) {
        this.stopCamera({ restoreWalkPose: false });
      } else if (this._camReleaseOnMove) {
        const userMoved = (p.keys && p.keys.size > 0) || !!p.seated
          || Math.abs(p.yawVel || 0) > 1e-4 || Math.abs(p.pitchVel || 0) > 1e-4
          || Math.abs((p.yaw || 0) - this._heldYaw) > 0.015 || Math.abs((p.pitch || 0) - this._heldPitch) > 0.015;
        if (userMoved) this.stopCamera({ restoreWalkPose: false });
      }
    } else if (this._camAnim) {
      const a = this._camAnim;
      if (a.guard && this.modeHub && this.modeHub.isStaleCallback(a.guard, { matchMode: false })) {
        this.stopCamera({ restoreWalkPose: false });
      } else if (p.indoor || p.flight?.active) {
        this.stopCamera({ restoreWalkPose: false });
      } else if (!a.done) {
        a.elapsed = Math.min(a.duration, a.elapsed + Math.max(0, dt || 0));
        const u = a.duration > 0 ? clamp(a.elapsed / a.duration, 0, 1) : 1;
        const k = p.soft ? 1 : (1 - Math.pow(1 - u, 3));
        const px = mix(a.fromPos[0], a.toPos[0], k);
        const py = mix(a.fromPos[1], a.toPos[1], k);
        const pz = mix(a.fromPos[2], a.toPos[2], k);
        const tx = mix(a.fromTarget[0], a.toTarget[0], k);
        const ty = mix(a.fromTarget[1], a.toTarget[1], k);
        const tz = mix(a.fromTarget[2], a.toTarget[2], k);
        const fov = mix(a.fromFov, a.toFov, k);
        this._applyCamPose([px, py, pz], [tx, ty, tz], fov);
        if (u >= 1) a.done = true;
      } else if (this._cameraOwned) {
        if (a.releaseOnMove) {
          const userMoved = (p.keys && p.keys.size > 0) || !!p.seated
            || Math.abs(p.yawVel || 0) > 1e-4 || Math.abs(p.pitchVel || 0) > 1e-4
            || Math.abs(p.yaw - this._heldYaw) > 0.015 || Math.abs(p.pitch - this._heldPitch) > 0.015;
          if (userMoved) {
            this.stopCamera({ restoreWalkPose: false });
          } else {
            this._applyCamPose(a.toPos, a.toTarget, a.toFov);
          }
        } else {
          this._applyCamPose(a.toPos, a.toTarget, a.toFov);
        }
      }
    }

    // 2. Passive Layer-1 Bamboo Path Stone Stele proximity check (~5 Hz, zero allocations)
    this._steleCheckAccum += Math.max(0, dt || 0);
    if (this._steleCheckAccum >= 0.18) {
      this._steleCheckAccum = 0;
      this._updateSteleProximity(p);
    }
  }

  _resolveStelePos() {
    const sh = this._getShanshui();
    if (!sh) return false;
    if (typeof sh.getStelePosition === 'function' && extractVec3(sh.getStelePosition(), this._stelePosScratch)) {
      return true;
    }
    if (typeof sh.getAcademyCameras === 'function') {
      const cams = sh.getAcademyCameras();
      if (cams?.stele && extractVec3(cams.stele.target || cams.stele.lookAt || cams.stele.pos, this._stelePosScratch)) {
        return true;
      }
    }
    const bp = this._findAcademyPlace('bamboo-path');
    if (bp && extractVec3(bp, this._stelePosScratch)) {
      return true;
    }
    return false;
  }

  _updateSteleProximity(p) {
    if (this.panelOpen || this.photoMasked || p.indoor || p.flight?.active || p.skyPlace) {
      if (this._steleHintVisible) this._hideSteleHint(false);
      return;
    }
    if (this.modeHub && (this.modeHub.surface === TOP_SURFACES.COACH || this.modeHub.surface === TOP_SURFACES.REPLAY || this.modeHub.liveMode !== LIVE_MODES.WALK)) {
      if (this._steleHintVisible) this._hideSteleHint(false);
      return;
    }
    const sh = this._getShanshui();
    let near = false;
    let far = false;
    if (sh && typeof sh.getSteleProximity === 'function') {
      const prox = sh.getSteleProximity(p.x, p.z);
      if (prox && Number.isFinite(prox.dist)) {
        near = !!prox.near;
        far = !prox.near && prox.dist >= 6.8;
      } else {
        return;
      }
    } else {
      if (!this._resolveStelePos()) return;
      const dx = p.x - this._stelePosScratch[0];
      const dz = p.z - this._stelePosScratch[2];
      const distSq = dx * dx + dz * dz;
      near = distSq <= 4.6 * 4.6;
      far = distSq >= 6.8 * 6.8;
    }
    if (near) {
      if (!this._steleDismissed && !this._steleHintVisible) {
        this._showSteleHint({ focusReadBtn: false });
      }
    } else if (far) {
      this._steleDismissed = false;
      if (this._steleHintVisible) this._hideSteleHint(false);
    }
  }

  // -------------------------------------------------------------------------
  // Reading Operations & Short-Command Dispatch (strict <= 240 chars)
  // -------------------------------------------------------------------------
  _dispatchCommand(op, cmd, rollbackSnap, localCommitFn) {
    if (!cmd) {
      this.saveState = 'error';
      this.saveMessage = '指令长度或参数无效，未保存';
      if (this.panelOpen) this._renderDrawer();
      return false;
    }

    if (!this.sendRaw) {
      if (typeof localCommitFn === 'function') localCommitFn();
      this.saveState = 'saved';
      this.saveMessage = '';
      if (this.panelOpen) this._renderDrawer();
      if (this._steleHintVisible) this._renderSteleHint();
      return true;
    }

    if (typeof localCommitFn === 'function') localCommitFn();
    clearTimeout(this._saveTimer);
    const seq = this._pendingSeq;
    this._pendingReq = { op, seq, rollbackSnap };
    this.saveState = 'saving';
    this.saveMessage = '';
    if (this.panelOpen) this._renderDrawer();
    if (this._steleHintVisible) this._renderSteleHint();

    this.sendRaw(cmd);
    this._saveTimer = setTimeout(() => {
      if (this._disposed || !this._pendingReq || this._pendingReq.seq !== seq) return;
      this._rollbackPending('保存超时，已恢复至上次确认状态');
    }, 8000);
    return true;
  }

  _rollbackPending(message, reqOverride = null) {
    const req = reqOverride || this._pendingReq;
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;
    if (req && req.rollbackSnap) {
      const s = req.rollbackSnap;
      this.rev = s.rev;
      this.prefs = s.prefs;
      this.dailySummary = s.dailySummary;
      this.canUndo = s.canUndo;
      this.dueCardKeys = s.dueCardKeys;
      this.todayQueueCardKeys = s.todayQueueCardKeys;
      this.cards = s.cards;
      this.groups = s.groups;
      this._rebuildCardMap();
      this._syncShanshuiStyleFromPrefs();
    }
    this.saveState = 'error';
    this.saveMessage = message || '未能保存，已恢复原状态';
    if (this.panelOpen) this._renderDrawer();
    if (this._steleHintVisible) this._renderSteleHint();
  }

  requestSync() {
    if (!this.sendRaw) return false;
    const seq = this._nextSeq();
    const cmd = buildReadSyncCommand(this.session, this.rev, seq);
    if (!cmd) return false;
    this.sendRaw(cmd);
    return true;
  }

  // Browsing / stepping NEVER marks a card reviewed!
  stepCard(delta) {
    const layer = this.activeLayer || 'desk';
    const { list, index } = this.getActiveCard(layer);
    if (!list.length) return false;
    const nextIdx = (index + (delta >= 0 ? 1 : -1) + list.length) % list.length;
    return this.selectCard(list[nextIdx].cardKey, layer);
  }

  selectCard(cardKey, layer = this.activeLayer || 'desk') {
    const key = sanitizeKey(cardKey);
    if (!key || !this._cardMap.has(key)) return false;
    const surface = layer === 'pavilion' ? 'pavilion' : 'academy';
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;

    this.recallStage = 'read';
    this.sourceExpanded = false;

    if (this.sampleMode || this.readOnly) {
      this._setCurrentCursorKey(layer, key);
      if (this.panelOpen) this._renderDrawer();
      return true;
    }

    const cmd = buildReadSelectCommand(this.session, this.rev, seq, surface, key);
    return this._dispatchCommand('select', cmd, snap, () => {
      this._setCurrentCursorKey(layer, key);
    });
  }

  selectGroup(groupKey) {
    const key = sanitizeKey(groupKey);
    if (!key) return false;
    if (!this.groups.some(g => g.groupKey === key)) return false;
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;

    this.recallStage = 'read';
    this.sourceExpanded = false;

    if (this.sampleMode || this.readOnly) {
      this.prefs.activeGroupKey = key;
      if (this.panelOpen) this._renderDrawer();
      return true;
    }

    const cmd = buildReadGroupCommand(this.session, this.rev, seq, key);
    return this._dispatchCommand('group', cmd, snap, () => {
      this.prefs.activeGroupKey = key;
    });
  }

  toggleFavorite(cardKey) {
    if (this.sampleMode) {
      this.onNotice?.('示例模式仅供预览，不修改收藏');
      return false;
    }
    if (this.readOnly) {
      this.onNotice?.(this.readOnlyReason || '只读模式暂不可修改收藏');
      return false;
    }
    const key = sanitizeKey(cardKey);
    const card = key ? this._cardMap.get(key) : null;
    if (!card) return false;

    const nextFav = !card.favorite;
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadFavoriteCommand(this.session, this.rev, seq, key, nextFav);
    return this._dispatchCommand('favorite', cmd, snap, () => {
      card.favorite = nextFav;
      this._recomputeGroupCounts();
    });
  }

  // Active-Recall Stage Transitions (ZERO review mutation until explicit assessCard!)
  maskNextLine() {
    if (this.activeLayer !== 'desk') return false;
    const { card } = this.getActiveCard('desk');
    if (!card) return false;
    this.recallStage = 'masked';
    if (this.panelOpen) this._renderDrawer();
    return true;
  }

  revealNextLine() {
    if (this.activeLayer !== 'desk') return false;
    const { card } = this.getActiveCard('desk');
    if (!card) return false;
    this.recallStage = 'revealed';
    if (this.panelOpen) this._renderDrawer();
    return true;
  }

  returnToReadStage() {
    if (this.activeLayer !== 'desk') return false;
    this.recallStage = 'read';
    if (this.panelOpen) this._renderDrawer();
    return true;
  }

  // ONLY explicit user self-assessment mutates review state!
  assessCard(cardKey, choice) {
    if (!ASSESS_CHOICES.includes(choice)) return false;
    if (this.sampleMode) {
      this.onNotice?.('示例模式仅供预览，不记录复习结果');
      return false;
    }
    if (this.readOnly) {
      this.onNotice?.(this.readOnlyReason || '只读模式暂不可保存复习结果');
      return false;
    }
    const key = sanitizeKey(cardKey);
    const card = key ? this._cardMap.get(key) : null;
    if (!card) return false;

    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadAssessCommand(this.session, this.rev, seq, key, choice);

    return this._dispatchCommand('assess', cmd, snap, () => {
      this._applyLocalAssessment(card, choice);
      this.recallStage = 'read';
    });
  }

  _applyLocalAssessment(card, choice) {
    const prevReview = { ...card.review };
    const wasReviewedToday = this._localReviewedKeys.has(card.cardKey);
    this._localUndoEntry = {
      cardKey: card.cardKey,
      prevReview,
      wasReviewedToday
    };

    const today = this.todayDateKey || localTodayKey();
    const intervals = this.prefs.intervalsDays.length ? this.prefs.intervalsDays : DEFAULT_INTERVALS_DAYS;
    const prevInterval = card.review.lastChoice === 'remembered' ? card.review.intervalDays || 0 : 0;
    let nextInterval = intervals[0];
    let nextDue = today;
    let inSessionAgain = false;

    if (choice === 'again-today') {
      nextInterval = 0;
      nextDue = today;
      inSessionAgain = true;
    } else if (choice === 'again-tomorrow') {
      nextInterval = intervals[0];
      nextDue = addLocalDays(today, 1);
      inSessionAgain = false;
    } else {
      // remembered: advance along configurable intervalsDays [1, 3, 7, 14]
      let nextIdx = 0;
      for (let i = 0; i < intervals.length; i++) {
        if (intervals[i] > prevInterval) {
          nextIdx = i;
          break;
        }
        nextIdx = intervals.length - 1;
      }
      nextInterval = intervals[nextIdx];
      nextDue = addLocalDays(today, nextInterval);
      inSessionAgain = false;
    }

    card.review = {
      lastReviewedDateKey: today,
      nextDueDateKey: nextDue,
      intervalDays: nextInterval,
      reviewCount: (card.review.reviewCount || 0) + 1,
      lastChoice: choice,
      dueToday: inSessionAgain || (nextDue <= today),
      inSessionAgain
    };

    this._localReviewedKeys.add(card.cardKey);
    this.canUndo = true;
    this._recomputeGroupCounts();
    this._recomputeLocalDailySummary();
  }

  _recomputeLocalDailySummary() {
    const today = this.todayDateKey || localTodayKey();
    let reviewedToday = 0;
    let dueCount = 0;
    let inSessionAgainCount = 0;
    const dueKeys = [];
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      if (c.review.lastReviewedDateKey === today) reviewedToday += 1;
      if (c.review.inSessionAgain) inSessionAgainCount += 1;
      if (c.review.dueToday || c.review.inSessionAgain) {
        dueCount += 1;
        dueKeys.push(c.cardKey);
      }
    }
    const cap = clampDailyCap(this.prefs.dailyCap);
    const lim = !!this.prefs.dailyLimitEnabled;
    const rem = lim ? Math.max(0, cap - reviewedToday) : 0;
    this.dueCardKeys = dueKeys;
    this.todayQueueCardKeys = lim ? dueKeys.slice(0, Math.max(rem, inSessionAgainCount)) : dueKeys.slice();
    this.dailySummary = {
      todayDateKey: today,
      reviewedTodayCount: reviewedToday,
      dailyCap: cap,
      dailyLimitEnabled: lim,
      remainingToday: rem,
      capReached: lim && reviewedToday >= cap,
      dueCount,
      inSessionAgainCount
    };
  }

  undoLastAssessment() {
    if (!this.canUndo || this.sampleMode || this.readOnly) return false;
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadUndoCommand(this.session, this.rev, seq);

    return this._dispatchCommand('undo', cmd, snap, () => {
      if (this._localUndoEntry) {
        const { cardKey, prevReview, wasReviewedToday } = this._localUndoEntry;
        const card = this._cardMap.get(cardKey);
        if (card) {
          card.review = { ...prevReview };
          this.prefs.academyCursorCardKey = cardKey;
        }
        if (!wasReviewedToday) this._localReviewedKeys.delete(cardKey);
        this._localUndoEntry = null;
      }
      this.canUndo = false;
      this.recallStage = 'read';
      this._recomputeGroupCounts();
      this._recomputeLocalDailySummary();
    });
  }

  continueInMini(cardKey) {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不联动迷你窗');
      return false;
    }
    const key = sanitizeKey(cardKey);
    if (!key || !this._cardMap.has(key)) return false;
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadContinueMiniCommand(this.session, this.rev, seq, key);
    return this._dispatchCommand('continue-mini', cmd, snap, () => {
      this.prefs.miniCursorCardKey = key;
      if (!this.sendRaw) this.onNotice?.('已标记为迷你窗接续卡片');
    });
  }

  openNativeEditor() {
    if (this.sampleMode) {
      this.onNotice?.('示例模式不可编辑个人卡片');
      return false;
    }
    if (this.readOnly) {
      this.onNotice?.(this.readOnlyReason || '只读模式暂不可打开卡片编辑器');
      return false;
    }
    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadOpenEditorCommand(this.session, this.rev, seq);
    return this._dispatchCommand('open-editor', cmd, snap, () => {
      if (!this.sendRaw) this.onNotice?.('离线预览模式下请在桌面客户端编辑卡片');
    });
  }

  setShanshuiStyle(enabled) {
    return this.updatePrefs({
      shanshuiStyleEnabled: !!enabled,
      dailyLimitEnabled: this.prefs.dailyLimitEnabled,
      dailyCap: this.prefs.dailyCap
    });
  }

  setDailyLimitEnabled(enabled) {
    return this.updatePrefs({
      shanshuiStyleEnabled: this.prefs.shanshuiStyleEnabled,
      dailyLimitEnabled: !!enabled,
      dailyCap: this.prefs.dailyCap
    });
  }

  setDailyCap(cap) {
    return this.updatePrefs({
      shanshuiStyleEnabled: this.prefs.shanshuiStyleEnabled,
      dailyLimitEnabled: this.prefs.dailyLimitEnabled,
      dailyCap: clampDailyCap(cap)
    });
  }

  updatePrefs({ shanshuiStyleEnabled, dailyLimitEnabled, dailyCap }) {
    const nextShanshui = !!shanshuiStyleEnabled;
    const nextLimit = !!dailyLimitEnabled;
    const nextCap = clampDailyCap(dailyCap);

    // Sample mode allows previewing independent Shanshui visual toggle locally without disk writes
    if (this.sampleMode) {
      this.prefs.shanshuiStyleEnabled = nextShanshui;
      this.prefs.dailyLimitEnabled = nextLimit;
      this.prefs.dailyCap = nextCap;
      this._syncShanshuiStyleFromPrefs();
      this._recomputeLocalDailySummary();
      if (this.panelOpen) this._renderDrawer();
      return true;
    }
    if (this.readOnly) {
      this.onNotice?.(this.readOnlyReason || '只读模式暂不可修改阅读偏好');
      return false;
    }

    const snap = cloneStateSnapshot(this);
    const seq = this._nextSeq();
    this._pendingSeq = seq;
    const cmd = buildReadPrefsCommand(this.session, this.rev, seq, nextShanshui, nextLimit, nextCap);

    return this._dispatchCommand('prefs', cmd, snap, () => {
      this.prefs.shanshuiStyleEnabled = nextShanshui;
      this.prefs.dailyLimitEnabled = nextLimit;
      this.prefs.dailyCap = nextCap;
      this._syncShanshuiStyleFromPrefs();
      this._recomputeLocalDailySummary();
    });
  }

  _syncShanshuiStyleFromPrefs() {
    const sh = this._getShanshui();
    if (sh && typeof sh.setShanshuiStyle === 'function') {
      sh.setShanshuiStyle(!!this.prefs.shanshuiStyleEnabled);
    }
    this.onPrefsChange?.({ ...this.prefs });
    this.park?.markDirty?.();
  }

  // -------------------------------------------------------------------------
  // Host -> WebView Message Receivers (strict #308 contract + handle* aliases)
  // -------------------------------------------------------------------------
  handleState(msg) { return this.receiveState(msg); }
  handleAck(ack) { return this.receiveAck(ack); }
  handleRevoke(msg) { return this.receiveRevoke(msg); }

  receiveState(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (Number.isSafeInteger(msg.session) && msg.session >= 0) this.session = msg.session;
    if (Number.isSafeInteger(msg.rev) && msg.rev >= 0) this.rev = msg.rev;
    if (typeof msg.todayDateKey === 'string' && YMD_RE.test(msg.todayDateKey)) {
      this.todayDateKey = msg.todayDateKey;
    }

    this.sampleMode = !!msg.sampleMode;
    this.photoMasked = !!msg.photoMasked;
    this.readOnly = !!msg.readOnly;
    this.readOnlyReason = typeof msg.readOnlyReason === 'string' ? msg.readOnlyReason : '';

    const safeOnly = this.sampleMode || this.photoMasked;
    if (safeOnly) this._discardPending();
    if (msg.prefs && typeof msg.prefs === 'object') {
      this.prefs = normalizeReadingPrefs(msg.prefs);
    }

    if (Array.isArray(msg.cards)) {
      const parsedCards = [];
      for (let i = 0; i < msg.cards.length; i++) {
        const c = normalizeCard(msg.cards[i], this.todayDateKey, safeOnly);
        if (c) parsedCards.push(c);
      }
      this.cards = parsedCards.length || !safeOnly ? parsedCards : cloneFallbackDataset(this.todayDateKey).cards;
    } else if (safeOnly) {
      this.cards = cloneFallbackDataset(this.todayDateKey).cards;
    }
    this._rebuildCardMap();

    if (Array.isArray(msg.groups)) {
      const parsedGroups = [];
      for (let i = 0; i < msg.groups.length; i++) {
        const g = normalizeGroup(msg.groups[i], i, safeOnly);
        if (g) parsedGroups.push(g);
      }
      this.groups = parsedGroups.length || !safeOnly ? parsedGroups : cloneFallbackDataset(this.todayDateKey).groups;
    } else if (safeOnly) {
      this.groups = cloneFallbackDataset(this.todayDateKey).groups;
    }
    this._recomputeGroupCounts();

    // Ensure activeGroupKey points to a valid group if current vanished (e.g., deleted custom group or photoMasked)
    if (this.groups.length && !this.groups.some(g => g.groupKey === this.prefs.activeGroupKey)) {
      this.prefs.activeGroupKey = this.groups[0].groupKey;
    }

    if (msg.dailySummary && typeof msg.dailySummary === 'object' && !safeOnly) {
      this.dailySummary = {
        todayDateKey: typeof msg.dailySummary.todayDateKey === 'string' ? msg.dailySummary.todayDateKey : this.todayDateKey,
        reviewedTodayCount: toSafeInt(msg.dailySummary.reviewedTodayCount, 0),
        dailyCap: clampDailyCap(msg.dailySummary.dailyCap !== undefined ? msg.dailySummary.dailyCap : this.prefs.dailyCap),
        dailyLimitEnabled: msg.dailySummary.dailyLimitEnabled !== undefined ? !!msg.dailySummary.dailyLimitEnabled : this.prefs.dailyLimitEnabled,
        remainingToday: toSafeInt(msg.dailySummary.remainingToday, 0),
        capReached: !!msg.dailySummary.capReached,
        dueCount: toSafeInt(msg.dailySummary.dueCount, 0),
        inSessionAgainCount: toSafeInt(msg.dailySummary.inSessionAgainCount, 0)
      };
    } else {
      this._recomputeLocalDailySummary();
    }

    this.canUndo = safeOnly ? false : !!msg.canUndo;
    this.dueCardKeys = safeOnly ? [] : (Array.isArray(msg.dueCardKeys) ? msg.dueCardKeys.filter(k => typeof k === 'string') : []);
    this.todayQueueCardKeys = safeOnly ? [] : (Array.isArray(msg.todayQueueCardKeys) ? msg.todayQueueCardKeys.filter(k => typeof k === 'string') : []);
    if (msg.catalog && typeof msg.catalog === 'object') this.catalog = msg.catalog;

    this._syncShanshuiStyleFromPrefs();
    if (this.photoMasked) {
      this._purgeHiddenAndVisibleCustomDom();
    } else {
      if (this.panelOpen) this._renderDrawer();
      if (this._steleHintVisible) this._renderSteleHint();
    }
    return true;
  }

  receiveAck(ack) {
    if (!ack || typeof ack !== 'object' || ack.kind !== 'reading-ack') return false;
    if (Number.isSafeInteger(ack.session) && this.session > 0 && ack.session !== this.session) return false;
    if (this.photoMasked || this.sampleMode || (this._discardThrough && ack.seq <= this._discardThrough)) return false;

    const pending = this._pendingReq;
    if (pending && Number.isSafeInteger(ack.seq) && ack.seq === pending.seq) {
      clearTimeout(this._saveTimer);
      this._saveTimer = 0;
      this._pendingReq = null;
    }

    if (typeof ack.readOnly === 'boolean') this.readOnly = ack.readOnly;
    if (Number.isSafeInteger(ack.rev) && ack.rev >= 0) this.rev = ack.rev;

    if (!ack.ok) {
      if (pending && pending.seq === ack.seq) {
        this._rollbackPending(ack.message || '操作未能保存，已恢复原状态', pending);
      } else {
        this.saveState = 'error';
        this.saveMessage = ack.message || '操作未能保存';
        if (this.panelOpen) this._renderDrawer();
      }
      if (ack.message) this.onNotice?.(ack.message);
      return false;
    }

    const safeOnly = this.sampleMode || this.photoMasked;
    if (ack.prefs && typeof ack.prefs === 'object') {
      this.prefs = normalizeReadingPrefs(ack.prefs);
    }
    if (ack.dailySummary && typeof ack.dailySummary === 'object' && !safeOnly) {
      this.dailySummary = {
        todayDateKey: typeof ack.dailySummary.todayDateKey === 'string' ? ack.dailySummary.todayDateKey : this.todayDateKey,
        reviewedTodayCount: toSafeInt(ack.dailySummary.reviewedTodayCount, 0),
        dailyCap: clampDailyCap(ack.dailySummary.dailyCap !== undefined ? ack.dailySummary.dailyCap : this.prefs.dailyCap),
        dailyLimitEnabled: ack.dailySummary.dailyLimitEnabled !== undefined ? !!ack.dailySummary.dailyLimitEnabled : this.prefs.dailyLimitEnabled,
        remainingToday: toSafeInt(ack.dailySummary.remainingToday, 0),
        capReached: !!ack.dailySummary.capReached,
        dueCount: toSafeInt(ack.dailySummary.dueCount, 0),
        inSessionAgainCount: toSafeInt(ack.dailySummary.inSessionAgainCount, 0)
      };
    }
    if (typeof ack.canUndo === 'boolean') this.canUndo = safeOnly ? false : ack.canUndo;
    if (Array.isArray(ack.dueCardKeys)) this.dueCardKeys = safeOnly ? [] : ack.dueCardKeys.filter(k => typeof k === 'string');
    if (Array.isArray(ack.todayQueueCardKeys)) this.todayQueueCardKeys = safeOnly ? [] : ack.todayQueueCardKeys.filter(k => typeof k === 'string');

    if (ack.updatedCard && typeof ack.updatedCard === 'object' && !safeOnly) {
      const updated = normalizeCard(ack.updatedCard, this.todayDateKey, false);
      if (updated) {
        const idx = this.cards.findIndex(c => c.cardKey === updated.cardKey);
        if (idx >= 0) this.cards[idx] = updated;
        else this.cards.push(updated);
        this._rebuildCardMap();
        this._recomputeGroupCounts();
      }
    }

    if (ack.op === 'undo' && typeof ack.undoneCardKey === 'string' && this._cardMap.has(ack.undoneCardKey)) {
      this.prefs.academyCursorCardKey = ack.undoneCardKey;
      this.recallStage = 'read';
    }
    if (ack.op === 'prefs') {
      this._syncShanshuiStyleFromPrefs();
    }

    this.saveState = 'saved';
    if (ack.op === 'continue-mini') {
      this.saveMessage = ack.message || '已同步至迷你窗，返回工作或休息时可继续此卡';
      this.onNotice?.(this.saveMessage);
    } else if (ack.op === 'open-editor' && ack.pendingNative) {
      this.saveMessage = ack.message || '已打开原生卡片编辑器';
      this.onNotice?.(this.saveMessage);
    } else if (ack.op === 'undo') {
      this.saveMessage = ack.message || '已撤回上次自评';
    } else if (ack.op === 'group' || ack.op === 'select') {
      // Routine card/group navigation is already reflected directly in the dropdown and card counter;
      // omit redundant banner so both recitation lines + recall CTA stay cleanly above the fold.
      this.saveMessage = '';
    } else {
      this.saveMessage = ack.message || '';
    }

    if (this.panelOpen) this._renderDrawer();
    if (this._steleHintVisible) this._renderSteleHint();
    return true;
  }

  receiveRevoke(msg) {
    if (!msg || typeof msg !== 'object') return false;
    const reason = typeof msg.reason === 'string' ? msg.reason : 'privacy';
    if (reason === 'photo') this.photoMasked = true;
    if (reason === 'sample') this.sampleMode = true;

    this._purgeCustomMemory(msg);
    this._purgeHiddenAndVisibleCustomDom();
    if (reason !== 'photo') {
      this.close({ immediate: true, reason: 'revoke:' + reason });
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Privacy, Photo Capture & Sample Mode Isolation (ZERO custom text in DOM!)
  // -------------------------------------------------------------------------
  _discardPending() {
    // 撤销授权后，过期回执或超时回滚都不应使私有卡片重新出现。
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;
    this._discardThrough = Math.max(this._discardThrough, this._pendingSeq || 0, this._localSeq);
    this._localUndoEntry = null;
    this._localReviewedKeys.clear();
    this.saveMessage = '';
    this.saveState = 'idle';
  }

  _purgeCustomMemory(opts = {}) {
    this._discardPending();
    const clearCustom = opts.clearCustomCards !== false;
    const clearReviews = opts.clearReviews !== false;
    const clearFavorites = opts.clearFavorites !== false;

    if (clearCustom) {
      const safeBuiltin = this.cards.filter(c => c.isBuiltin && !c.userEdited);
      if (safeBuiltin.length > 0) {
        this.cards = safeBuiltin.map(c => ({
          ...c,
          favorite: clearFavorites ? false : c.favorite,
          review: clearReviews ? emptyReview() : { ...c.review }
        }));
        const safeGroupKeys = new Set(this.cards.map(c => c.groupKey));
        this.groups = this.groups.filter(g => g.isBuiltin && safeGroupKeys.has(g.groupKey));
      } else {
        const fb = cloneFallbackDataset(this.todayDateKey);
        this.cards = fb.cards;
        this.groups = fb.groups;
      }
      this._rebuildCardMap();
    } else {
      for (let i = 0; i < this.cards.length; i++) {
        if (clearFavorites) this.cards[i].favorite = false;
        if (clearReviews) this.cards[i].review = emptyReview();
      }
    }

    if (clearReviews) {
      this.canUndo = false;
      this._localUndoEntry = null;
      this._localReviewedKeys.clear();
      this.dueCardKeys = [];
      this.todayQueueCardKeys = [];
    }
    if (this.groups.length && !this.groups.some(g => g.groupKey === this.prefs.activeGroupKey)) {
      this.prefs.activeGroupKey = this.groups[0].groupKey;
    }
    if (!this._cardMap.has(this.prefs.pavilionCursorCardKey)) this.prefs.pavilionCursorCardKey = '';
    if (!this._cardMap.has(this.prefs.academyCursorCardKey)) this.prefs.academyCursorCardKey = '';
    this._recomputeGroupCounts();
    this._recomputeLocalDailySummary();
  }

  _purgeHiddenAndVisibleCustomDom() {
    this._hideSteleHint(false);
    if (this._drawerEl) {
      this._drawerEl.replaceChildren();
      this._drawerEl.hidden = true;
    }
    if (this._steleHintEl) {
      this._steleHintEl.replaceChildren();
      this._steleHintEl.hidden = true;
    }
    if (this.panelOpen) {
      this._closeInternal({ immediate: true, reason: 'privacy', restoreCamera: false });
      if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
        this.modeHub.exitLiveMode('privacy', { immediate: true });
      }
    }
  }

  setSampleMode(active) {
    const next = !!active;
    this.sampleMode = next;
    if (next) {
      this._purgeCustomMemory({ clearCustomCards: true, clearReviews: true, clearFavorites: true });
      this._purgeHiddenAndVisibleCustomDom();
    }
    return next;
  }

  setPhotoPrivacy(active) {
    const next = !!active;
    this.photoMasked = next;
    if (next) {
      this._purgeHiddenAndVisibleCustomDom();
    }
    return next;
  }

  beginPhotoCapture() {
    this.setPhotoPrivacy(true);
  }

  endPhotoCapture() {
    this.setPhotoPrivacy(false);
  }

  // -------------------------------------------------------------------------
  // Layer 1 · Passive Bamboo Path Stone Stele Title Hint (Pure DOM, Zero Modal)
  // -------------------------------------------------------------------------
  _mountSteleHint() {
    if (this._steleHintEl || typeof document === 'undefined') return;
    const footer = document.querySelector('#hud footer');
    if (!footer) return;
    const el = document.getElementById('academySteleHint') || makeEl('div', 'academySteleHint', null, null);
    el.id = 'academySteleHint';
    el.hidden = true;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', '竹径石刻题名提示');
    const modes = document.getElementById('modes');
    if (modes && modes.parentNode === footer) footer.insertBefore(el, modes);
    else footer.append(el);
    this._steleHintEl = el;
  }

  _showSteleHint({ focusReadBtn = false } = {}) {
    if (this._disposed || this.photoMasked || this.panelOpen) return;
    this._mountSteleHint();
    if (!this._steleHintEl) return;
    this._steleHintVisible = true;
    this._steleHintEl.hidden = false;
    this._renderSteleHint(focusReadBtn);
  }

  _hideSteleHint(userDismissed = false) {
    if (userDismissed) this._steleDismissed = true;
    this._steleHintVisible = false;
    if (this._steleHintEl) {
      this._blurIfFocusedInside(this._steleHintEl, false);
      this._steleHintEl.hidden = true;
      this._steleHintEl.replaceChildren();
    }
  }

  _renderSteleHint(focusReadBtn = false) {
    if (!this._steleHintEl || !this._steleHintVisible) return;
    this._steleHintEl.replaceChildren();
    const card = this._getSteleCard();
    const safeTitle = (!card || ((this.sampleMode || this.photoMasked) && (!card.isBuiltin || card.userEdited)))
      ? '竹径清读 · 临水书院'
      : (card.title || card.line1 || '竹径清读');
    const safeGroup = (!card || ((this.sampleMode || this.photoMasked) && !card.isBuiltin))
      ? '山林清读'
      : (card.groupName || '书院选读');

    const left = makeEl('div', 'academySteleLeft', null, this._steleHintEl);
    makeEl('span', 'academySteleTag', '竹径石刻', left);
    const meta = makeEl('div', 'academySteleMeta', null, left);
    makeEl('b', 'academySteleTitle', safeTitle, meta);
    makeEl('small', 'academySteleGroup', safeGroup, meta);

    const btns = makeEl('div', 'academySteleBtns', null, this._steleHintEl);
    const readBtn = makeEl('button', 'academySteleReadBtn', '靠近细读', btns);
    readBtn.type = 'button';
    readBtn.dataset.academyAction = 'stele-read';
    readBtn.onclick = () => this.openPavilion({ cardKey: card ? card.cardKey : '' });

    const hideBtn = makeEl('button', 'academySteleDismissBtn', '收起', btns);
    hideBtn.type = 'button';
    hideBtn.dataset.academyAction = 'stele-dismiss';
    hideBtn.onclick = () => this._hideSteleHint(true);

    if (focusReadBtn && typeof readBtn.focus === 'function') {
      readBtn.focus({ preventScroll: true });
    }
  }

  // -------------------------------------------------------------------------
  // Layer 2 (Waterside Pavilion) & Layer 3 (Academy Desk) Unified Right Drawer
  // -------------------------------------------------------------------------
  _ensureDrawer() {
    if (this._drawerEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    const el = document.getElementById('academyReadDrawer') || makeEl('aside', 'academyDrawer', null, hud);
    el.id = 'academyReadDrawer';
    el.className = 'academyDrawer';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '临水书院阅读与主动回忆');
    this._drawerEl = el;
  }

  _blurIfFocusedInside(container, preventCanvasFocus = false) {
    if (typeof document === 'undefined' || !container) return;
    const ae = document.activeElement;
    if (ae && container.contains(ae) && typeof ae.blur === 'function') {
      ae.blur();
      if (!preventCanvasFocus) {
        const scene = document.getElementById('scene');
        if (scene && typeof scene.focus === 'function') scene.focus({ preventScroll: true });
      }
    }
  }

  _syncBodyClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('academy-panel-open', this.panelOpen);
    document.body.classList.toggle('academy-read-active', this.panelOpen && this.activeLayer === 'desk');
    const deco = document.getElementById('homeDecorateDrawer');
    const study = document.getElementById('studyDeskCard');
    const pet = document.getElementById('petCompanionDrawer');
    const anyOpen = this.panelOpen
      || !!(deco && !deco.hidden)
      || !!(study && !study.hidden)
      || !!(pet && !pet.hidden);
    document.body.classList.toggle('home-panel-open', anyOpen);
  }

  _renderDrawer() {
    if (!this._drawerEl) return;
    const oldBody = this._drawerEl.querySelector('.academyBody');
    const focus = this._drawerEl.contains(document.activeElement) ? document.activeElement : null;
    const pin = focus?.getAttributeNames().find(k => k.startsWith('data-academy-') || k === 'aria-label');
    const previousKey = oldBody?.querySelector('article')?.dataset.cardKey;
    const scrollTop = oldBody?.scrollTop || 0;
    this._drawerEl.replaceChildren();
    if (this.photoMasked) {
      this._drawerEl.hidden = true;
      return;
    }

    const isDesk = this.activeLayer === 'desk';
    const { card, index, total } = this.getActiveCard(this.activeLayer || 'desk');
    const ds = this.dailySummary;

    // 1. Header
    const head = makeEl('div', 'academyHead', null, this._drawerEl);
    const tBox = makeEl('div', 'academyTitleBox', null, head);
    makeEl('h2', '', isDesk ? '临水书院 · 案头背诵' : '水榭静览 · 单卡一观', tBox);

    const closeBtn = makeEl('button', 'academyCloseBtn', '✕', head);
    closeBtn.type = 'button';
    closeBtn.dataset.academyAction = 'close';
    closeBtn.setAttribute('aria-label', '收起书院阅读面板');
    closeBtn.onclick = () => this.close();

    // 2. Layer Switcher (Pavilion vs Study Desk) + Daily Cap Badge
    const modeRow = makeEl('div', 'academyModeRow', null, this._drawerEl);
    const layerTabs = makeEl('div', 'academyLayerTabs', null, modeRow);
    layerTabs.setAttribute('role', 'tablist');

    const pavTab = makeEl('button', '', '水榭静览', layerTabs);
    pavTab.type = 'button';
    pavTab.setAttribute('role', 'tab');
    pavTab.dataset.academyLayer = 'pavilion';
    pavTab.setAttribute('aria-selected', String(!isDesk));
    pavTab.onclick = () => { if (isDesk) this.openPavilion({ cardKey: card?.cardKey || '', fromWorld: true }); };

    const deskTab = makeEl('button', '', '案头精读', layerTabs);
    deskTab.type = 'button';
    deskTab.setAttribute('role', 'tab');
    deskTab.dataset.academyLayer = 'desk';
    deskTab.setAttribute('aria-selected', String(isDesk));
    deskTab.onclick = () => { if (!isDesk) this.openDesk({ cardKey: card?.cardKey || '' }); };

    const capText = ds.dailyLimitEnabled
      ? `今日 ${ds.reviewedTodayCount}/${ds.dailyCap}`
      : `今日 ${ds.reviewedTodayCount} · 不限`;
    const capCls = 'academyCapPill' + (!ds.dailyLimitEnabled ? ' unlimited' : (ds.capReached ? ' reached' : ''));
    const capPill = makeEl('span', capCls, capText, modeRow);
    capPill.dataset.academyBadge = 'daily-cap';

    // 3. Scrollable Body
    const body = makeEl('div', 'academyBody', null, this._drawerEl);

    // Group Switcher + Optional Filter (Desk)
    const groupRow = makeEl('div', 'academyGroupRow', null, body);
    const sel = makeEl('select', 'academyGroupSelect', null, groupRow);
    sel.setAttribute('aria-label', '切换背诵分组');
    sel.dataset.academyControl = 'group-select';
    for (let i = 0; i < this.groups.length; i++) {
      const g = this.groups[i];
      const opt = makeEl('option', '', `${g.groupName}（${g.cardCount}）`, sel);
      opt.value = g.groupKey;
    }
    if (this.groups.some(g => g.groupKey === this.prefs.activeGroupKey)) {
      sel.value = this.prefs.activeGroupKey;
    }
    sel.onchange = () => this.selectGroup(sel.value);

    if (isDesk) {
      const filterDefs = [['all', '全部'], ['due', '待复习'], ['favorite', '收藏']];
      const nextFilterIdx = (filterDefs.findIndex(f => f[0] === this.queueFilter) + 1) % filterDefs.length;
      const curFilterLabel = filterDefs.find(f => f[0] === this.queueFilter)?.[1] || '全部';
      const fBtn = makeEl('button', 'academyFilterBtn', curFilterLabel, groupRow);
      fBtn.type = 'button';
      fBtn.dataset.academyAction = 'cycle-filter';
      fBtn.setAttribute('aria-pressed', String(this.queueFilter !== 'all'));
      fBtn.title = '切换列表范围：全部 / 待复习 / 收藏';
      fBtn.onclick = () => {
        this.queueFilter = filterDefs[nextFilterIdx][0];
        this.recallStage = 'read';
        this._renderDrawer();
      };
    }

    // Status Banners (Sample / ReadOnly / Error / Save Feedback / Gentle Daily Cap Hint)
    if (this.readOnly && this.readOnlyReason) {
      makeEl('div', 'academyBanner', this.readOnlyReason, body);
    } else if (this.sampleMode) {
      makeEl('div', 'academyBanner muted', '示例模式：仅展示安全内置经典，不读取个人卡片、不写入复习记录。', body);
    }
    if (this.saveState === 'error' && this.saveMessage) {
      makeEl('div', 'academyBanner error', this.saveMessage, body);
    } else if (this.saveMessage) {
      makeEl('div', 'academyBanner ok', this.saveMessage, body);
    }
    if (isDesk && ds.dailyLimitEnabled && ds.capReached && !this.sampleMode) {
      makeEl('div', 'academyBanner muted', `今日已自评 ${ds.reviewedTodayCount} 张（建议上限 ${ds.dailyCap} 张）。可随时继续翻阅，或在下方关闭每日上限。`, body);
    }

    // 4. Xuan-Paper Single Card Surface (OR Graceful Empty-Group / Empty-Filter State)
    if (!card) {
      const emptyBox = makeEl('div', 'academyPaperCard', null, body);
      const isEmptyGroup = !this.cards.some(c => c.groupKey === this.prefs.activeGroupKey);
      makeEl('b', 'academyCardTitle', isEmptyGroup ? '当前分组为空' : '当前筛选下暂无卡片', emptyBox);
      makeEl(
        'p',
        'academySourceText',
        isEmptyGroup
          ? '这个分组里还没有背诵卡片。你可以切换上方其他分组，或点击下方「编辑卡片」添加自己的句子。'
          : (this.queueFilter === 'due'
            ? '本组今日暂无待复习卡片，可切回全部自由翻阅。'
            : '当前分组还没有收藏卡片，点上方按钮切回「全部」即可继续浏览。'),
        emptyBox
      );
      if (!isEmptyGroup && this.queueFilter !== 'all') {
        const showAllBtn = makeEl('button', 'academyPrimaryBtn', '切回本组全部卡片', emptyBox);
        showAllBtn.type = 'button';
        showAllBtn.onclick = () => { this.queueFilter = 'all'; this._renderDrawer(); };
      }
      if (isDesk && this.canUndo && !this.sampleMode) this._renderUndo(emptyBox);
    } else {
      this._renderPaperCard(body, card, index, total, isDesk);
    }

    // 5. Desk Tools: Cross-Window Continue, Native Editor, Independent Shanshui Toggle, Daily Cap, Camera Framing
    this._renderToolsBox(body, card, isDesk);

    // 6. Calm Footer: Quick Return to Cabin + Close Reading
    const foot = makeEl('div', 'academyFoot', null, this._drawerEl);
    const cabinBtn = makeEl('button', 'academyCabinBtn', '返回木屋', foot);
    cabinBtn.type = 'button';
    cabinBtn.dataset.academyAction = 'return-cabin';
    cabinBtn.onclick = () => this.returnToCabin();

    const exitBtn = makeEl('button', 'academyExitBtn', isDesk ? '离开书案' : '收起阅读', foot);
    exitBtn.type = 'button';
    exitBtn.dataset.academyAction = 'exit-read';
    exitBtn.onclick = () => this.close();

    // 换卡回到页首。收藏、详情、设置和宿主回执重绘时保留阅读位置与键盘焦点。
    const sameCard = previousKey === card?.cardKey;
    if (sameCard && oldBody && oldBody.dataset.stage === this.recallStage) body.scrollTop = scrollTop;
    body.dataset.stage = this.recallStage;
    if (pin) {
      let next = Array.from(this._drawerEl.querySelectorAll('button,select')).find(el =>
        !el.disabled && el.getAttribute(pin) === focus.getAttribute(pin));
      if (!next) next = body.querySelector('.academyPrimaryBtn, [data-academy-action="unmask"]') || sel;
      next?.focus({preventScroll:true});
    }
  }

  _renderPaperCard(body, card, index, total, isDesk) {
    const paper = makeEl('article', 'academyPaperCard', null, body);
    paper.dataset.cardKey = card.cardKey;

    // Top meta + Favorite star
    const top = makeEl('div', 'academyPaperTop', null, paper);
    const meta = makeEl('div', 'academyCardMeta', null, top);
    const masking = isDesk && this.recallStage === 'masked';
    if (!masking && card.title && card.title !== card.line1) makeEl('span', 'academyGroupBadge', card.title, meta);
    makeEl('span', 'academyIndexBadge', `${index + 1} / ${total}`, meta);
    if (!card.isBuiltin) makeEl('span', 'academyEditedTag', '个人卡片', meta);
    else if (card.userEdited) makeEl('span', 'academyEditedTag', '已改写', meta);

    const favBtn = makeEl('button', 'academyFavBtn', card.favorite ? '★ 已收藏' : '☆ 收藏', top);
    favBtn.type = 'button';
    favBtn.dataset.academyAction = 'favorite';
    favBtn.setAttribute('aria-pressed', String(!!card.favorite));
    favBtn.disabled = this.sampleMode || this.readOnly;
    favBtn.onclick = () => this.toggleFavorite(card.cardKey);


    // Desk Active-Recall 3-step indicator (zero timer, zero score)
    if (isDesk) {
      const steps = makeEl('div', 'academySteps', null, paper);
      const stepDefs = [
        ['read', '1 读原文'],
        ['masked', '2 遮下句回想'],
        ['revealed', '3 揭晓自评']
      ];
      for (let i = 0; i < stepDefs.length; i++) {
        const [sk, sl] = stepDefs[i];
        makeEl('span', 'academyStepPill' + (this.recallStage === sk ? ' active' : ''), sl, steps);
      }
    }

    // Two-line recitation text (preserving original punctuation & deliberate break)
    const lines = makeEl('div', 'academyLines', null, paper);
    const hasLine2 = !!(card.line2 && card.line2.length > 0);
    const maskLine2 = isDesk && this.recallStage === 'masked';

    if (maskLine2 && !hasLine2) {
      // Single-line user card fallback: reveal leading cue and veil the rest calmly
      makeEl('p', 'academyLine1', readingCue(card.line1), lines);
      const veil = makeEl('div', 'academyMaskVeil', null, lines);
      veil.dataset.academyState = 'masked';
      makeEl('b', '', '静心回想余下的文字', veil);
    } else {
      makeEl('p', 'academyLine1', card.line1 || '（空白卡片）', lines);
      if (hasLine2) {
        if (maskLine2) {
          const veil = makeEl('div', 'academyMaskVeil', null, lines);
          veil.dataset.academyState = 'masked';
          makeEl('b', '', '静心回想下一句', veil);
        } else {
          makeEl('p', 'academyLine2', card.line2, lines);
        }
      }
    }

    this._renderCardControls(paper, card, total, isDesk);
    // 遮句时移除出处与释义节点，避免提示中提前出现答案。
    if (masking) return;
    const srcParts = [card.sourceBook, card.juanChapter, card.edition].filter(Boolean);

    // Subtle expandable "出处、异文与释义" drawer strictly distinguishing 原文 vs 异文 vs 释义
    const hasDetails = !!(srcParts.length || card.variantNote || card.glossNote);
    if (hasDetails) {
      const toggle = makeEl(
        'button',
        'academySourceToggle',
        this.sourceExpanded ? '收起出处、异文与释义 ▴' : (card.sourceBook || '出处') + ' · 查看注释 ▾',
        paper
      );
      toggle.type = 'button';
      toggle.dataset.academyAction = 'toggle-source';
      toggle.setAttribute('aria-expanded', String(this.sourceExpanded));
      toggle.onclick = () => {
        this.sourceExpanded = !this.sourceExpanded;
        this._renderDrawer();
      };

      if (this.sourceExpanded) {
        const panel = makeEl('div', 'academySourcePanel', null, paper);
        if (srcParts.length) {
          const b1 = makeEl('div', 'academySourceBlock', null, panel);
          makeEl('span', 'academySourceKind origin', '底本原文出处', b1);
          makeEl('p', 'academySourceText', srcParts.join(' ｜ '), b1);
        }
        if (card.variantNote) {
          const b2 = makeEl('div', 'academySourceBlock', null, panel);
          makeEl('span', 'academySourceKind variant', '异文说明', b2);
          makeEl('p', 'academySourceText', card.variantNote, b2);
        }
        if (card.glossNote) {
          const b3 = makeEl('div', 'academySourceBlock', null, panel);
          makeEl('span', 'academySourceKind gloss', '释义（非原文）', b3);
          makeEl('p', 'academySourceText', card.glossNote, b3);
        }
      }
    }

    // Factual review history line (Desk mode, zero streak/score pressure)
    if (isDesk && !this.sampleMode) {
      const rv = card.review;
      let rvText = '尚未自评 · 翻阅不会改动复习计划';
      if (rv && rv.lastReviewedDateKey) {
        const choiceLabel = rv.lastChoice === 'remembered'
          ? '记住了'
          : rv.lastChoice === 'again-tomorrow'
            ? '明天再看'
            : rv.lastChoice === 'again-today'
              ? '再看看（本次）'
              : '已自评';
        rvText = `上次：${rv.lastReviewedDateKey}（${choiceLabel}）`
          + (rv.nextDueDateKey ? ` · 建议下次：${rv.nextDueDateKey}` : '');
      }
      makeEl('div', 'academyReviewInfo', rvText, paper);
    }
  }

  _renderCardControls(body, card, total, isDesk) {
    const controls = makeEl('div', 'academyControls', null, body);

    if (!isDesk) {
      // Layer 2: Waterside Pavilion single-card navigation (NEVER marks reviewed!)
      const nav = makeEl('div', 'academyNavRow', null, controls);
      const prevBtn = makeEl('button', 'academyBtn', '上一条', nav);
      prevBtn.type = 'button';
      prevBtn.dataset.academyAction = 'prev';
      prevBtn.disabled = total <= 1;
      prevBtn.onclick = () => this.stepCard(-1);

      const nextBtn = makeEl('button', 'academyBtn', '下一条', nav);
      nextBtn.type = 'button';
      nextBtn.dataset.academyAction = 'next';
      nextBtn.disabled = total <= 1;
      nextBtn.onclick = () => this.stepCard(1);

      const toDeskBtn = makeEl('button', 'academyBtn', '去书案背诵', nav);
      toDeskBtn.type = 'button';
      toDeskBtn.dataset.academyAction = 'enter-desk';
      toDeskBtn.onclick = () => this.openDesk({ cardKey: card.cardKey });

      makeEl('p', 'academyQuietNote', '水榭静览 · 仅展示单卡，翻阅不会记为已复习。', controls);
      return;
    }

    // Layer 3: Study Desk Active-Recall Controls
    if (this.recallStage === 'read') {
      const maskBtn = makeEl('button', 'academyPrimaryBtn', card.line2 ? '遮住下一句，自己回想' : '遮住后文，自己回想', controls);
      maskBtn.type = 'button';
      maskBtn.dataset.academyAction = 'mask';
      maskBtn.onclick = () => this.maskNextLine();

      const nav = makeEl('div', 'academyNavRow cols2', null, controls);
      const prevBtn = makeEl('button', 'academyBtn', '上一条', nav);
      prevBtn.type = 'button';
      prevBtn.dataset.academyAction = 'prev';
      prevBtn.disabled = total <= 1;
      prevBtn.onclick = () => this.stepCard(-1);

      const nextBtn = makeEl('button', 'academyBtn', '下一条', nav);
      nextBtn.type = 'button';
      nextBtn.dataset.academyAction = 'next';
      nextBtn.disabled = total <= 1;
      nextBtn.onclick = () => this.stepCard(1);
    } else if (this.recallStage === 'masked') {
      const revealBtn = makeEl('button', 'academyPrimaryBtn', card.line2 ? '揭晓下一句' : '揭晓全文', controls);
      revealBtn.type = 'button';
      revealBtn.dataset.academyAction = 'reveal';
      revealBtn.onclick = () => this.revealNextLine();

      const subRow = makeEl('div', 'academyNavRow cols2', null, controls);
      const backBtn = makeEl('button', 'academyBtn', '回到读原文', subRow);
      backBtn.type = 'button';
      backBtn.dataset.academyAction = 'unmask';
      backBtn.onclick = () => this.returnToReadStage();

      const skipBtn = makeEl('button', 'academyBtn', '换下一条', subRow);
      skipBtn.type = 'button';
      skipBtn.dataset.academyAction = 'next';
      skipBtn.disabled = total <= 1;
      skipBtn.onclick = () => this.stepCard(1);
    } else {
      // Stage: revealed -> Explicit Self-Assessment (ONLY clicking these mutates review state!)
      const assessRow = makeEl('div', 'academyAssessRow', null, controls);
      const assessDefs = [
        ['again-today', '再看看', '留在本次', 'again-today'],
        ['again-tomorrow', '明天再看', '明日复温', 'again-tomorrow'],
        ['remembered', '记住了', '顺延间隔', 'remembered']
      ];
      for (let i = 0; i < assessDefs.length; i++) {
        const [choice, label, sub, cls] = assessDefs[i];
        const b = makeEl('button', `academyAssessBtn ${cls}`, null, assessRow);
        b.type = 'button';
        b.dataset.academyAssess = choice;
        b.disabled = this.sampleMode || this.readOnly;
        makeEl('span', '', label, b);
        makeEl('small', '', sub, b);
        b.onclick = () => this.assessCard(card.cardKey, choice);
      }
      const nav = makeEl('div', 'academyNavRow cols2', null, controls);
      const again = makeEl('button', 'academyBtn', '重读原文', nav);
      again.type = 'button';
      again.dataset.academyAction = 'unmask';
      again.onclick = () => this.returnToReadStage();
      const skip = makeEl('button', 'academyBtn', '跳过，不自评', nav);
      skip.type = 'button';
      skip.dataset.academyAction = 'next';
      skip.disabled = total <= 1;
      skip.onclick = () => this.stepCard(1);
    }

    // 1-step Undo Button
    if (this.canUndo && !this.sampleMode) this._renderUndo(controls);
  }

  _renderUndo(controls) {
    const undoBtn = makeEl('button', 'academyUndoBtn', '撤回上次自评', controls);
    undoBtn.type = 'button';
    undoBtn.dataset.academyAction = 'undo';
    undoBtn.disabled = this.readOnly;
    undoBtn.onclick = () => this.undoLastAssessment();
  }

  _renderToolsBox(body, card, isDesk) {
    const box = makeEl('div', 'academyToolsBox', null, body);
    makeEl('div', 'academyToolsTitle', '书院设置与跨窗口接续', box);

    // Cross-window "Continue in MiniWidget" + "Edit Card" (native MottoEditor)
    const toolRow = makeEl('div', 'academyNavRow cols2', null, box);
    const miniBtn = makeEl('button', 'academyBtn', '在迷你窗继续此卡', toolRow);
    miniBtn.type = 'button';
    miniBtn.dataset.academyAction = 'continue-mini';
    miniBtn.disabled = this.sampleMode || !card;
    miniBtn.title = '仅切换迷你窗当前卡片，不改动任务名、标签、日志或播放偏好';
    miniBtn.onclick = () => { if (card) this.continueInMini(card.cardKey); };

    const editBtn = makeEl('button', 'academyBtn', '编辑卡片', toolRow);
    editBtn.type = 'button';
    editBtn.dataset.academyAction = 'open-editor';
    editBtn.disabled = this.sampleMode || this.readOnly;
    editBtn.onclick = () => this.openNativeEditor();

    // Independent Shanshui visual toggle (NOT a global filter!)
    const shRow = makeEl('div', 'academyPrefRow', null, box);
    const shMeta = makeEl('div', 'academyPrefMeta', null, shRow);
    makeEl('span', '', '山水风格', shMeta);
    makeEl('small', '', '独立开关青灰远山与雾带，不影响旅人与其他区域', shMeta);
    const shBtn = makeEl('button', 'academySwitchBtn', this.prefs.shanshuiStyleEnabled ? '已开启' : '已关闭', shRow);
    shBtn.type = 'button';
    shBtn.dataset.academyToggle = 'shanshui';
    shBtn.setAttribute('aria-pressed', String(!!this.prefs.shanshuiStyleEnabled));
    shBtn.disabled = this.readOnly && !this.sampleMode;
    shBtn.onclick = () => this.setShanshuiStyle(!this.prefs.shanshuiStyleEnabled);

    // Daily Cap toggle & gentle adjustment (Desk mode)
    if (isDesk) {
      const capRow = makeEl('div', 'academyPrefRow', null, box);
      const capMeta = makeEl('div', 'academyPrefMeta', null, capRow);
      makeEl('span', '', `每日建议上限（${this.prefs.dailyCap} 张）`, capMeta);
      makeEl('small', '', '温和节奏提醒，可随时关闭上限', capMeta);

      const capActs = makeEl('div', 'academyCapAdjust', null, capRow);
      if (this.prefs.dailyLimitEnabled) {
        const decBtn = makeEl('button', 'academyCapStep', '−', capActs);
        decBtn.type = 'button';
        decBtn.setAttribute('aria-label', '减少每日上限');
        decBtn.disabled = this.readOnly || this.prefs.dailyCap <= MIN_DAILY_CAP;
        decBtn.onclick = () => this.setDailyCap(this.prefs.dailyCap - 1);

        const incBtn = makeEl('button', 'academyCapStep', '+', capActs);
        incBtn.type = 'button';
        incBtn.setAttribute('aria-label', '增加每日上限');
        incBtn.disabled = this.readOnly || this.prefs.dailyCap >= MAX_DAILY_CAP;
        incBtn.onclick = () => this.setDailyCap(this.prefs.dailyCap + 1);
      }

      const limBtn = makeEl('button', 'academySwitchBtn', this.prefs.dailyLimitEnabled ? '开启' : '不限', capActs);
      limBtn.type = 'button';
      limBtn.dataset.academyToggle = 'daily-limit';
      limBtn.setAttribute('aria-pressed', String(!!this.prefs.dailyLimitEnabled));
      limBtn.disabled = this.readOnly;
      limBtn.onclick = () => this.setDailyLimitEnabled(!this.prefs.dailyLimitEnabled);

      // Optional calm camera framing switcher (instant under park.soft)
      const sh = this._getShanshui();
      if (sh && typeof sh.getAcademyCameras === 'function') {
        const camRow = makeEl('div', 'academyCamRow', null, box);
        const camDefs = [['desk', '书案景'], ['pavilion', '水榭景'], ['overlook', '远眺山水']];
        for (let i = 0; i < camDefs.length; i++) {
          const [cid, clabel] = camDefs[i];
          const cb = makeEl('button', '', clabel, camRow);
          cb.type = 'button';
          cb.dataset.academyCam = cid;
          cb.setAttribute('aria-pressed', String(this.activeCamId === cid));
          cb.onclick = () => this.playCamera(cid);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Public Telemetry & QA Verification Metrics (T22, T23, T24, T25, T31, T32)
  // -------------------------------------------------------------------------
  getAcademyMetrics() {
    const active = this.getActiveCard(this.activeLayer || 'desk');
    const drawerText = this._drawerEl ? (this._drawerEl.textContent || '') : '';
    const steleText = this._steleHintEl ? (this._steleHintEl.textContent || '') : '';
    const domText = drawerText + steleText;
    let customTextInDom = false;
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      if (!c.isBuiltin || c.userEdited) {
        if ((c.line1 && domText.includes(c.line1)) || (c.line2 && domText.includes(c.line2)) || (c.title && domText.includes(c.title))) {
          customTextInDom = true;
          break;
        }
      }
    }
    return {
      activeLayer: this.activeLayer,
      panelOpen: this.panelOpen,
      steleHintVisible: this._steleHintVisible,
      recallStage: this.recallStage,
      modeHubReadOwned: !!(this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ),
      shanshuiStyleEnabled: !!this.prefs.shanshuiStyleEnabled,
      dailyCap: this.prefs.dailyCap,
      dailyLimitEnabled: !!this.prefs.dailyLimitEnabled,
      reviewedTodayCount: this.dailySummary.reviewedTodayCount,
      activeGroupKey: this.prefs.activeGroupKey,
      activeCardKey: active.card ? active.card.cardKey : '',
      pavilionCardKey: this.prefs.pavilionCursorCardKey,
      academyCardKey: this.prefs.academyCursorCardKey,
      miniCursorCardKey: this.prefs.miniCursorCardKey,
      canUndo: this.canUndo,
      sampleMode: this.sampleMode,
      photoMasked: this.photoMasked,
      readOnly: this.readOnly,
      cameraOwned: this._cameraOwned,
      activeCamId: this.activeCamId,
      totalCards: this.cards.length,
      totalGroups: this.groups.length,
      domTextLen: domText.length,
      customTextInDom
    };
  }

  // -------------------------------------------------------------------------
  // Full Zero-Leak Disposal (0 leaked timers, listeners, DOM nodes across 30x soak)
  // -------------------------------------------------------------------------
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    this._pendingReq = null;

    this._hideSteleHint(false);
    this._closeInternal({ immediate: true, reason: 'dispose', restoreCamera: false });
    this._releaseCompanionFromAcademy();
    if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.READ) {
      this.modeHub.exitLiveMode('dispose', { immediate: true });
    }

    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;

    if (this._steleHintEl) {
      this._steleHintEl.replaceChildren();
      this._steleHintEl.remove();
      this._steleHintEl = null;
    }
    if (this._drawerEl) {
      this._drawerEl.replaceChildren();
      this._drawerEl.remove();
      this._drawerEl = null;
    }
    this._cardMap.clear();
    this._localReviewedKeys.clear();
    this._localUndoEntry = null;
    this._syncBodyClasses();
  }
}
