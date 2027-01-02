// SPDX-License-Identifier: MPL-2.0
// 森时社区版 Forestime Community · 离线分享版主应用引擎（100% 兼容 Windows state.json 与 three-lines.json）
const SPECIES = ['云杉', '橡树', '银杏', '樱花'];
const CATEGORIES = ['自由专注', '事务工作', '学习提升', '写作实验'];
const TICKS_PER_SEC = 10_000_000;
const TREE_SECONDS = 25 * 60;
const SLIPS = [
  '远眺窗外 20 秒，让眼睛和思绪一起松一口气。',
  '喝一杯温水，活动一下肩颈，下一段专注会更从容。',
  '已经走过的每一分钟，都静静长成了山谷里的树。',
  '不必一次做完所有事，先温柔完成眼前的这一步。',
  '起身伸个懒腰，深吸一口气再缓缓吐出。',
  '休息与专注原是一枚硬币的两面，安心歇一会儿。'
];
const RARE_LABELS = ['', '星辉奇遇', '晨露奇遇', '金叶奇遇'];
const RARE_PREFIX = ['', '星辉', '晨露', '金叶'];
const RARE_STORIES = [
  '',
  '在静谧夜色中种下，枝叶间凝着细碎星辉。',
  '在柔和晨光里种下，叶梢缀着温润晨露。',
  '专注积淀而成的奇遇之树，树冠泛着淡淡金光。'
];

const $ = id => document.getElementById(id);
const webEnglish=()=>state?.InterfaceLanguage==='en';
const wText=(zh,en)=>webEnglish()?en:zh;
const englishSlips=['Look into the distance for 20 seconds.','Have some water and relax your shoulders.','Each minute of focus helps your forest grow.','Take one small step at a time.','Stretch gently and breathe out slowly.','Rest is part of the work. Take this moment for yourself.'];
function translateWebFields(){
 $('dataDirLabel').textContent=wText('迁移包未加密，包含工作记录和三行日志。请保存在私密位置。','Backups are not encrypted. Store work records and journal entries privately.');
 for(const [id,zh,en] of [
  ['diaryBest','写下一件值得感谢或有收获的小事…','A small win or something you appreciated…'],
  ['diaryImprove','一个可以温和调整的小动作…','One small adjustment to try…'],
  ['diaryPriority','今天最想推进的一件要事…','The one thing to move forward today…']
 ])$(id).placeholder=wText(zh,en);
 for(const [a,b] of [['已保存','Saved'],['未填写','Not yet written'],['已保存到本机','Saved on this device']])
   if([a,b].includes($('diaryStatus').textContent))$('diaryStatus').textContent=wText(a,b);
}
function displayMotto(){
 const g=state?.Mottos?.Groups?.[state?.Mottos?.SelectedGroup||0];
 if(webEnglish()&&(!g||g.Name==='默认分组'&&JSON.stringify(g.Lines)===JSON.stringify(['按照自己的节奏来。','心静则明，不急不躁。','每一次专注，都在心底种下一棵树。'])))return 'Find your own pace.';
 return currentMotto();
}
const pad2 = n => String(n).padStart(2, '0');
const dayStrFromDate = d => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const todayStr = () => dayStrFromDate(new Date());

const WALK_PLACES = new Set([
  'pavilion', 'waterfall', 'camp', 'bamboo', 'observatory', 'skyisland',
  'meadow', 'mirror', 'grotto', 'worldtree', 'cliff', 'skybridge',
  'hotspring', 'coast', 'wetland', 'ruins',
  'sakurabridge', 'bamboospring', 'autumnridge', 'deepcavern', 'cloudchain'
]);
const WALK_GROUND_PLACES = new Set([
  'pavilion', 'waterfall', 'camp', 'bamboo', 'observatory',
  'meadow', 'mirror', 'grotto', 'worldtree', 'cliff',
  'hotspring', 'coast', 'wetland', 'ruins',
  'sakurabridge', 'bamboospring', 'autumnridge', 'deepcavern'
]);
const WALK_HUB_ANCHORS = new Set(['home', 'hut', 'bridge', 'lake', 'library']);
const WALK_REGIONS = new Set([
  'valley', 'sakura', 'bamboo', 'autumn', 'hotspring',
  'coast', 'wetland', 'clouds', 'underground', 'ruins'
]);
const REQ_ID_RE = /^r:([A-Za-z0-9_-]{1,24})$/;
const communityProfile=document.querySelector('meta[name="forestime-profile"]')?.content || 'temporary';
  const LS_WAYPOINTS_KEY = 'forestime.community.walk.'+communityProfile+'.waypoints.v1';
const LS_FAV_SPOT_KEY = 'forestime.community.walk.'+communityProfile+'.favoriteSpot.v1';
const LS_TRAVELER_STYLE_KEY = 'forestime.community.walk.'+communityProfile+'.travelerStyle.v1';
const LS_FLIGHT_MODE_KEY = 'forestime.community.walk.'+communityProfile+'.flightMode.v1';
const PERSISTABLE_FLIGHT_MODES = new Set(['free', 'glide', 'wind', 'sword']);
const VALID_FLIGHT_MODES = new Set(['free', 'glide', 'wind', 'sword', 'cruise']);
const STYLE_SPEC = [
  ['h', 90, 112, 100],
  ['b', 0, 2, 1],
  ['f', 0, 2, 1],
  ['hr', 0, 5, 0],
  ['os', 0, 3, 0],
  ['sc', 0, 1, 1],
  ['scc', 0, 5, 0],
  ['cl', 0, 1, 1],
  ['ht', 0, 3, 0],
  ['bp', 0, 1, 1],
  ['wg', 0, 3, 0],
  ['wgc', 0, 5, 0]
];
const STYLE_BOUNDS = new Map(STYLE_SPEC.map(([k, min, max, def]) => [k, { min, max, def }]));

function normalizeWalkQuality(raw) {
  const n = typeof raw === 'string' ? parseIntStrict(raw, false) : Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0;
}

function tryParseTravelerStyle(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 180) return { ok: false };
  const parts = raw.split('|');
  if (parts.length < 3 || parts[0] !== 'style' || parts[1] !== 'v1') return { ok: false };
  const seen = new Set();
  const values = Object.create(null);
  for (const [k, , , def] of STYLE_SPEC) values[k] = def;
  for (let i = 2; i < parts.length; i++) {
    const eq = parts[i].indexOf('=');
    if (eq <= 0) return { ok: false };
    const key = parts[i].slice(0, eq);
    const valStr = parts[i].slice(eq + 1);
    const spec = STYLE_BOUNDS.get(key);
    if (!spec || seen.has(key)) return { ok: false };
    const num = parseIntStrict(valStr, false);
    if (num === null || num < spec.min || num > spec.max) return { ok: false };
    seen.add(key);
    values[key] = num;
  }
  const normalized = 'style|v1|' + STYLE_SPEC.map(([k]) => `${k}=${values[k]}`).join('|');
  if (normalized.length > 180) return { ok: false };
  return { ok: true, normalized, values };
}

function loadStoredTravelerStyle() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_TRAVELER_STYLE_KEY);
    const parsed = tryParseTravelerStyle(raw);
    return parsed.ok ? parsed.normalized : null;
  } catch { return null; }
}

function saveStoredTravelerStyle(val) {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (val === null || val === undefined || val === '') {
      localStorage.removeItem(LS_TRAVELER_STYLE_KEY);
      return true;
    }
    const parsed = tryParseTravelerStyle(val);
    if (!parsed.ok) return false;
    localStorage.setItem(LS_TRAVELER_STYLE_KEY, parsed.normalized);
    return true;
  } catch { return false; }
}

function loadStoredFlightMode() {
  try {
    if (typeof localStorage === 'undefined') return 'free';
    const raw = localStorage.getItem(LS_FLIGHT_MODE_KEY);
    return typeof raw === 'string' && PERSISTABLE_FLIGHT_MODES.has(raw) ? raw : 'free';
  } catch { return 'free'; }
}

function saveStoredFlightMode(mode) {
  try {
    if (typeof localStorage === 'undefined' || !PERSISTABLE_FLIGHT_MODES.has(mode)) return false;
    localStorage.setItem(LS_FLIGHT_MODE_KEY, mode);
    return true;
  } catch { return false; }
}

function parseIntStrict(raw, allowSign) {
  if (typeof raw !== 'string') return null;
  const re = allowSign ? /^[+-]?\d+$/ : /^\d+$/;
  if (!re.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < -2147483648 || n > 2147483647) return null;
  return n === 0 ? 0 : n;
}

function isValidDayKey(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const y = Number(day.slice(0, 4)), m = Number(day.slice(5, 7)), d = Number(day.slice(8, 10));
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function peelReqId(parts) {
  if (parts.length > 0) {
    const m = REQ_ID_RE.exec(parts[parts.length - 1]);
    if (m) return { body: parts.slice(0, -1), reqId: m[1] };
  }
  return { body: parts, reqId: null };
}

function tryParseAnchor(anchor, sky) {
  if (typeof anchor !== 'string' || !anchor || anchor.length > 48) return null;
  const ap = anchor.split(':');
  const kind = ap[0];
  if (kind === 'd') {
    if (sky !== 0) return null;
    if (ap.length === 2) {
      return isValidDayKey(ap[1]) ? { kind: 'd', normalized: `d:${ap[1]}` } : null;
    }
    if (ap.length === 4) {
      if (!isValidDayKey(ap[1])) return null;
      const ds10 = parseIntStrict(ap[2], true);
      const dx10 = parseIntStrict(ap[3], true);
      if (ds10 === null || ds10 < -400 || ds10 > 400) return null;
      if (dx10 === null || dx10 < -550 || dx10 > 550) return null;
      return { kind: 'd', normalized: `d:${ap[1]}:${ds10}:${dx10}` };
    }
    return null;
  }
  if (kind === 'p') {
    if (ap.length === 2) {
      const id = ap[1];
      if (sky !== 0 || (!WALK_GROUND_PLACES.has(id) && !WALK_HUB_ANCHORS.has(id))) return null;
      return { kind: 'p', normalized: `p:${id}` };
    }
    if (ap.length === 4) {
      const id = ap[1];
      if (sky !== 0 || (!WALK_GROUND_PLACES.has(id) && !WALK_HUB_ANCHORS.has(id))) return null;
      const dx10 = parseIntStrict(ap[2], true);
      const dz10 = parseIntStrict(ap[3], true);
      if (dx10 === null || dx10 < -250 || dx10 > 250) return null;
      if (dz10 === null || dz10 < -250 || dz10 > 250) return null;
      return { kind: 'p', normalized: `p:${id}:${dx10}:${dz10}` };
    }
    return null;
  }
  if (kind === 's') {
    const id = ap[1];
    if (!(((id === 'skyisland' || id === 'cloudchain') && sky === 1) || (id === 'skybridge' && sky === 2))) return null;
    if (ap.length === 2) return { kind: 's', normalized: `s:${id}` };
    if (ap.length === 4) {
      const dx10 = parseIntStrict(ap[2], true);
      const dz10 = parseIntStrict(ap[3], true);
      if (dx10 === null || dx10 < -120 || dx10 > 120) return null;
      if (dz10 === null || dz10 < -120 || dz10 > 120) return null;
      return { kind: 's', normalized: `s:${id}:${dx10}:${dz10}` };
    }
    return null;
  }
  if (kind === 'w') {
    if (sky !== 0 || ap.length !== 2) return null;
    const rid = ap[1];
    if (!WALK_REGIONS.has(rid)) return null;
    return { kind: 'w', normalized: `w:${rid}` };
  }
  return null;
}

function tryParseWaypoint(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 96) return { ok: false };
  const parts = raw.split(',');
  if (parts.length !== 4 && parts.length !== 5) return { ok: false };
  const slot = parseIntStrict(parts[0], false);
  const x10 = parseIntStrict(parts[1], true);
  const z10 = parseIntStrict(parts[2], true);
  const sky = parseIntStrict(parts[3], false);
  if (slot === null || slot < 0 || slot > 2) return { ok: false };
  if (sky === null || sky < 0 || sky > 2) return { ok: false };
  if (parts.length === 4) {
    if (x10 === null || x10 < -550 || x10 > 550) return { ok: false };
    if (z10 === null || z10 < -300000 || z10 > 100) return { ok: false };
    return { ok: true, slot, normalized: `${slot},${x10},${z10},${sky}` };
  }
  const anchor = tryParseAnchor(parts[4], sky);
  if (!anchor) return { ok: false };
  const isOpen = anchor.kind === 'p' || anchor.kind === 's' || anchor.kind === 'w';
  const minX10 = isOpen ? -2200 : -550;
  const maxX10 = isOpen ? 2200 : 550;
  const minZ10 = anchor.kind === 'd' ? -2000000 : -300000;
  const maxZ10 = isOpen ? 1600 : 100;
  if (x10 === null || x10 < minX10 || x10 > maxX10) return { ok: false };
  if (z10 === null || z10 < minZ10 || z10 > maxZ10) return { ok: false };
  const normalized = `${slot},${x10},${z10},${sky},${anchor.normalized}`;
  if (normalized.length > 96) return { ok: false };
  return { ok: true, slot, normalized };
}

function cleanWaypoints(list) {
  const bySlot = [null, null, null];
  if (Array.isArray(list)) {
    for (const item of list) {
      const parsed = tryParseWaypoint(item);
      if (parsed.ok) bySlot[parsed.slot] = parsed.normalized;
    }
  }
  return bySlot.filter(Boolean);
}

function slotRaw(list, slot) {
  const prefix = slot + ',';
  return (Array.isArray(list) ? list : []).find(w => typeof w === 'string' && w.startsWith(prefix)) || null;
}

function tryParseFavoriteSpot(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 96) return { ok: false };
  if (raw.startsWith('v2|')) {
    const parts = raw.split('|');
    const kind = parts[1];
    if (kind === 'd' && parts.length === 9) {
      if (!isValidDayKey(parts[2])) return { ok: false };
      const ds10 = parseIntStrict(parts[3], true);
      const dx10 = parseIntStrict(parts[4], true);
      const y10 = parseIntStrict(parts[5], true);
      const yaw100 = parseIntStrict(parts[6], true);
      const pitch100 = parseIntStrict(parts[7], true);
      const layer = parseIntStrict(parts[8], false);
      if (ds10 === null || ds10 < -400 || ds10 > 400) return { ok: false };
      if (dx10 === null || dx10 < -550 || dx10 > 550) return { ok: false };
      if (y10 === null || y10 < -50 || y10 > 600) return { ok: false };
      if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
      if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
      if (layer !== 0) return { ok: false };
      return { ok: true, version: 2, normalized: `v2|d|${parts[2]}|${ds10}|${dx10}|${y10}|${yaw100}|${pitch100}|0` };
    }
    if (kind === 'p' && parts.length === 9) {
      const id = parts[2];
      if (!WALK_GROUND_PLACES.has(id) && !WALK_HUB_ANCHORS.has(id)) return { ok: false };
      const dx10 = parseIntStrict(parts[3], true);
      const dz10 = parseIntStrict(parts[4], true);
      const y10 = parseIntStrict(parts[5], true);
      const yaw100 = parseIntStrict(parts[6], true);
      const pitch100 = parseIntStrict(parts[7], true);
      const layer = parseIntStrict(parts[8], false);
      if (dx10 === null || dx10 < -250 || dx10 > 250) return { ok: false };
      if (dz10 === null || dz10 < -250 || dz10 > 250) return { ok: false };
      if (y10 === null || y10 < -50 || y10 > 900) return { ok: false };
      if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
      if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
      if (layer !== 0) return { ok: false };
      return { ok: true, version: 2, normalized: `v2|p|${id}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|0` };
    }
    if (kind === 's' && parts.length === 9) {
      const id = parts[2];
      const dx10 = parseIntStrict(parts[3], true);
      const dz10 = parseIntStrict(parts[4], true);
      const y10 = parseIntStrict(parts[5], true);
      const yaw100 = parseIntStrict(parts[6], true);
      const pitch100 = parseIntStrict(parts[7], true);
      const layer = parseIntStrict(parts[8], false);
      if (!(((id === 'skyisland' || id === 'cloudchain') && layer === 1) || (id === 'skybridge' && layer === 2))) return { ok: false };
      if (dx10 === null || dx10 < -120 || dx10 > 120) return { ok: false };
      if (dz10 === null || dz10 < -120 || dz10 > 120) return { ok: false };
      if (y10 === null || y10 < -50 || y10 > 900) return { ok: false };
      if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
      if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
      return { ok: true, version: 2, normalized: `v2|s|${id}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|${layer}` };
    }
    if (kind === 'g' && parts.length === 8) {
      const x10 = parseIntStrict(parts[2], true);
      const y10 = parseIntStrict(parts[3], true);
      const z10 = parseIntStrict(parts[4], true);
      const yaw100 = parseIntStrict(parts[5], true);
      const pitch100 = parseIntStrict(parts[6], true);
      const layer = parseIntStrict(parts[7], false);
      if (x10 === null || x10 < -2200 || x10 > 2200) return { ok: false };
      if (y10 === null || y10 < -50 || y10 > 900) return { ok: false };
      if (z10 === null || z10 < -300000 || z10 > 1600) return { ok: false };
      if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
      if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
      if (layer === null || layer < 0 || layer > 2) return { ok: false };
      return { ok: true, version: 2, normalized: `v2|g|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}` };
    }
    if (kind === 'w' && parts.length === 9) {
      const rid = parts[2];
      if (!WALK_REGIONS.has(rid)) return { ok: false };
      const x10 = parseIntStrict(parts[3], true);
      const y10 = parseIntStrict(parts[4], true);
      const z10 = parseIntStrict(parts[5], true);
      const yaw100 = parseIntStrict(parts[6], true);
      const pitch100 = parseIntStrict(parts[7], true);
      const layer = parseIntStrict(parts[8], false);
      if (x10 === null || x10 < -2200 || x10 > 2200) return { ok: false };
      if (y10 === null || y10 < -50 || y10 > 900) return { ok: false };
      if (z10 === null || z10 < -300000 || z10 > 1600) return { ok: false };
      if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
      if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
      if (layer === null || layer < 0 || layer > 2) return { ok: false };
      const normalized = `v2|w|${rid}|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
      if (normalized.length > 96) return { ok: false };
      return { ok: true, version: 2, normalized };
    }
    return { ok: false };
  }
  if (raw.length > 56) return { ok: false };
  const parts = raw.split(',');
  if (parts.length !== 6) return { ok: false };
  const x10 = parseIntStrict(parts[0], true);
  const y10 = parseIntStrict(parts[1], true);
  const z10 = parseIntStrict(parts[2], true);
  const yaw100 = parseIntStrict(parts[3], true);
  const pitch100 = parseIntStrict(parts[4], true);
  const layer = parseIntStrict(parts[5], false);
  if (x10 === null || x10 < -550 || x10 > 550) return { ok: false };
  if (y10 === null || y10 < -50 || y10 > 600) return { ok: false };
  if (z10 === null || z10 < -300000 || z10 > 100) return { ok: false };
  if (yaw100 === null || yaw100 < -629 || yaw100 > 629) return { ok: false };
  if (pitch100 === null || pitch100 < -155 || pitch100 > 155) return { ok: false };
  if (layer === null || layer < 0 || layer > 2) return { ok: false };
  return { ok: true, version: 1, normalized: `${x10},${y10},${z10},${yaw100},${pitch100},${layer}` };
}

function hasStorageKey(key) {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(key) !== null; }
  catch { return false; }
}

function loadStoredWaypoints() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LS_WAYPOINTS_KEY);
    if (!raw) return [];
    return cleanWaypoints(JSON.parse(raw));
  } catch { return []; }
}

function saveStoredWaypoints(list) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(LS_WAYPOINTS_KEY, JSON.stringify(cleanWaypoints(list)));
    return true;
  } catch { return false; }
}

function loadStoredFavoriteSpot() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_FAV_SPOT_KEY);
    const parsed = tryParseFavoriteSpot(raw);
    return parsed.ok ? parsed.normalized : null;
  } catch { return null; }
}

function saveStoredFavoriteSpot(val) {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (val === null || val === undefined) {
      localStorage.setItem(LS_FAV_SPOT_KEY, '');
      return true;
    }
    const parsed = tryParseFavoriteSpot(val);
    if (!parsed.ok) return false;
    localStorage.setItem(LS_FAV_SPOT_KEY, parsed.normalized);
    return true;
  } catch { return false; }
}
function toDotNetDateTimeOffset(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const ms = Number.isFinite(dt.getTime()) ? dt.getTime() : Date.now();
  return { DateTime: `/Date(${ms})/`, OffsetMinutes: 0 };
}
const fmtClock = sec => {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(r)}` : `${pad2(m)}:${pad2(r)}`;
};
const fmtMins = sec => {
  const whole = Math.max(0, Math.floor(sec));
  if(webEnglish()){
    const min=Math.floor(whole/60),s=whole%60;
    return whole===0?'0 min':whole<60?s+' s':min<60?min+' min'+(s?' '+s+' s':''):Math.floor(min/60)+' hr '+(min%60)+' min';
  }
  if (whole === 0) return '0 分钟';
  if (whole < 60) return `${whole} 秒`;
  if (whole >= 3600) return `${Math.floor(whole / 3600)} 小时 ${Math.floor((whole % 3600) / 60)} 分`;
  const m = Math.floor(whole / 60), s = whole % 60;
  return s ? `${m} 分 ${s} 秒` : `${m} 分钟`;
};

function kvMap(arr) {
  const m = new Map();
  if (Array.isArray(arr)) for (const p of arr) if (p && typeof p.Key === 'string') m.set(p.Key, p.Value);
  return m;
}
function mapToKv(m) {
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([Key, Value]) => ({ Key, Value }));
}
function rareKind(tree, index) {
  if (!tree || index < 0) return 0;
  if (tree.PlantedUtc && tree.PlantedUtc > 0) {
    const ms = Math.floor((tree.PlantedUtc - 621355968000000000) / 10000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const hour = d.getHours();
      const roll = Math.abs((Math.floor(ms / 60000) * 2654435761 + index * 131 + 17) | 0) % 100;
      if ((hour >= 21 || hour < 5) && roll < 28) return 1;
      if (hour >= 5 && hour < 8 && roll < 28) return 2;
      if ((index + 1) % 10 === 0 || roll < 10) return 3;
      return 0;
    }
  }
  return (index + 1) % 12 === 0 ? ((Math.floor(index / 12)) % 3) + 1 : 0;
}

let state = null;
let diary = null;
let homeState = null;
let hasHomeState = false;
let homeReadOnly = false;
let homeUndoItems = null;
const homeDedupe = new Map();
const petDedupe = new Map();
const readingDedupe = new Map();
const leisureDedupe = new Map();
// 会话只留在页面模块内。每次写入携带上次读取的修订，迟到的标签页不能覆盖更新。
let localToken='', storageRevision='', requests=Promise.resolve(), applying=false, storageFailed=false;
function api(route, options={}){
  const dispatch=async()=>{
    const headers={...options.headers,'X-Forestime-Community':localToken,'X-Forestime-Revision':storageRevision};
    const response=await fetch(route,{...options,headers,mode:'same-origin',redirect:'error',
      referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
    const stamp=response.headers?.get('X-Forestime-Revision');
    if(response.ok && stamp)storageRevision=stamp;
    return response;
  };
  const result=requests.then(dispatch);
  requests=result.catch(()=>{});
  return result;
}
function storageWarning(message){
  const box=$('storageWarning');
  box.textContent=message;
  box.hidden=!message;
}
function blockLoading(){
  document.querySelector('.shell').inert=true;
  $('reloadBlock').hidden=false;
}


const LEISURE_KINDS = ['boat', 'fish', 'bike'];
const LEISURE_SAFE_SPOTS = ['cabin-porch', 'cove-dock', 'angling-pier', 'bike-stand'];
const LEISURE_BOAT_ROUTES = ['shore-loop', 'free'];
const LEISURE_BIKE_ROUTES = ['cabin-bamboo-lake', 'free'];
const LEISURE_ANGLING_MODES = ['watch', 'cast'];
const LEISURE_SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const LEISURE_REGIONS = ['cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove', 'cove', 'lake', 'shore', 'academy'];
const LEISURE_ENTRY_KEYS = {
  boat: ['boat.cove-launch', 'boat.reed-loop', 'boat.mirror-glide', 'boat.dusk-lantern', 'boat.rain-ripples', 'boat.winter-shore'],
  fish: ['fish.koi-kohaku', 'fish.koi-yamabuki', 'fish.koi-sanke', 'fish.koi-shusui', 'fish.shore-watch', 'fish.gentle-release', 'fish.winter-ice-view'],
  bike: ['bike.cabin-start', 'bike.bamboo-breeze', 'bike.lake-shore', 'bike.loop-complete', 'bike.auto-cruise', 'bike.safe-dismount']
};
const LEISURE_CATALOG = {
  kinds: LEISURE_KINDS.slice(),
  safeSpots: LEISURE_SAFE_SPOTS.slice(),
  boatRoutes: LEISURE_BOAT_ROUTES.slice(),
  bikeRoutes: LEISURE_BIKE_ROUTES.slice(),
  anglingModes: LEISURE_ANGLING_MODES.slice(),
  seasons: LEISURE_SEASONS.slice(),
  regions: LEISURE_REGIONS.slice(),
  entryKeys: {
    boat: LEISURE_ENTRY_KEYS.boat.slice(),
    fish: LEISURE_ENTRY_KEYS.fish.slice(),
    bike: LEISURE_ENTRY_KEYS.bike.slice()
  }
};
function defaultWebLeisurePrefs() {
  return {
    schemaVersion: 1, enabled: true, reducedMotion: false, autoCruiseDefault: false,
    preferredBoatRoute: 'shore-loop', preferredBikeRoute: 'cabin-bamboo-lake',
    anglingMode: 'watch', soundEnabled: true, lastSafeSpot: 'cabin-porch',
    fieldGuide: [], revision: 0, updatedUtcTicks: 0
  };
}
function ensureWebLeisurePrefs(env) {
  if (!env.leisurePrefs || typeof env.leisurePrefs !== 'object') env.leisurePrefs = defaultWebLeisurePrefs();
  const lp = env.leisurePrefs;
  let recovered = false;
  if (typeof lp.enabled !== 'boolean') lp.enabled = true;
  if (typeof lp.reducedMotion !== 'boolean') lp.reducedMotion = false;
  if (typeof lp.autoCruiseDefault !== 'boolean') lp.autoCruiseDefault = false;
  const legacy = typeof lp.preferredRouteKey === 'string' ? lp.preferredRouteKey : '';
  if (!LEISURE_BOAT_ROUTES.includes(lp.preferredBoatRoute)) lp.preferredBoatRoute = LEISURE_BOAT_ROUTES.includes(legacy) ? legacy : 'shore-loop';
  if (!LEISURE_BIKE_ROUTES.includes(lp.preferredBikeRoute)) lp.preferredBikeRoute = LEISURE_BIKE_ROUTES.includes(legacy) ? legacy : 'cabin-bamboo-lake';
  if (!LEISURE_ANGLING_MODES.includes(lp.anglingMode)) lp.anglingMode = 'watch';
  if (typeof lp.soundEnabled !== 'boolean') lp.soundEnabled = true;
  if (typeof lp.lastSafeSpot !== 'string' || !LEISURE_SAFE_SPOTS.includes(lp.lastSafeSpot)) {
    if (lp.lastSafeSpot && lp.lastSafeSpot !== 'cabin-porch') recovered = true;
    lp.lastSafeSpot = 'cabin-porch';
  }
  if (!Array.isArray(lp.fieldGuide)) lp.fieldGuide = [];
  if (!Number.isSafeInteger(lp.revision) || lp.revision < 0) lp.revision = 0;
  if (!Number.isFinite(lp.updatedUtcTicks) || lp.updatedUtcTicks < 0) lp.updatedUtcTicks = 0;
  lp._safeSpotRecovered = recovered;
  return lp;
}
function buildWebLeisurePrefsPayload(lp) {
  const enabled = !!lp.enabled;
  const soundEnabled = !!lp.soundEnabled;
  return {
    schemaVersion: lp.schemaVersion || 1,
    enabled,
    reducedMotion: !!lp.reducedMotion,
    autoCruiseDefault: !!lp.autoCruiseDefault,
    preferredBoatRoute: lp.preferredBoatRoute,
    preferredBikeRoute: lp.preferredBikeRoute,
    anglingMode: lp.anglingMode,
    soundEnabled,
    soundEffective: enabled && soundEnabled,
    lastSafeSpot: lp.lastSafeSpot,
    safeSpotRecovered: !!lp._safeSpotRecovered,
    revision: lp.revision || 0,
    updatedUtcTicks: lp.updatedUtcTicks || 0
  };
}
function buildWebLeisureStatePayload(session, seq = 0) {
  const env = ensureWebHomeState();
  const lp = ensureWebLeisurePrefs(env);
  const guide = lp.fieldGuide.slice();
  return {
    kind: 'leisure-state', schema: 1, session, rev: lp.revision || 0, seq,
    sampleMode: false, readOnly: homeReadOnly,
    readOnlyReason: homeReadOnly ? '活动扩展数据来自更新版本，当前处于只读保护。' : '',
    photoMasked: false, todayDateKey: todayStr(),
    prefs: buildWebLeisurePrefsPayload(lp),
    fieldGuide: guide, fieldGuideCount: guide.length, fieldGuideCap: 256,
    catalog: LEISURE_CATALOG
  };
}
function sendWalkLeisureState(seq = 0) {
  if (walkReady) postToWalk(buildWebLeisureStatePayload(walkSessionId, seq));
}

const READ_SURFACES = ['pavilion', 'academy'];
const READ_CHOICES = ['remembered', 'again-today', 'again-tomorrow'];
const READ_BUILTIN_GROUPS = [
  { groupKey: 'builtin.sutra.prajna', groupName: '坛经无相颂 · 般若品', isBuiltin: true, order: 0 },
  { groupKey: 'builtin.sutra.questions', groupName: '坛经无相颂 · 疑问品', isBuiltin: true, order: 1 },
  { groupKey: 'builtin.yangming', groupName: '阳明选读 · 传习录与年谱', isBuiltin: true, order: 2 },
  { groupKey: 'builtin.shanshui', groupName: '山林清读 · 经典偶得', isBuiltin: true, order: 3 }
];
const READ_BUILTIN_CARDS = [
  ["builtin.sutra.prajna.01","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其一","说通及心通，如日处虚空。","唯传见性法，出世破邪宗。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","言教通达且心领自性，犹如明朗日光映照虚空；此法直指明心见性，用以破除执相偏见。"],
  ["builtin.sutra.prajna.02","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其二","法即无顿渐，迷悟有迟疾。","只此见性门，愚人不可悉。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","真法本身无所谓顿渐之分，只在修学者迷悟快慢有别；此见性法门微细，执迷者难以尽解。"],
  ["builtin.sutra.prajna.03","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其三","说即虽万般，合理还归一。","烦恼暗宅中，常须生慧日。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","方便言说虽有千端万绪，归于实理仍是一味；身处烦恼幽暗之时，须常生清明智慧之光。"],
  ["builtin.sutra.prajna.04","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其四","邪来烦恼至，正来烦恼除。","邪正俱不用，清净至无余。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","偏执生起则烦恼随之而至，正见现前则烦恼消融；若连对立分别亦不执著，便入澄明清净之境。"],
  ["builtin.sutra.prajna.05","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其五","菩提本自性，起心即是妄。","净心在妄中，但正无三障。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","觉悟本具于自心本性，刻意起念造作反成妄想；清净心本不离尘劳妄念，心念端正则不为业障所蔽。"],
  ["builtin.sutra.prajna.06","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其六","世人若修道，一切尽不妨。","常自见己过，与道即相当。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","常人若真心修身求道，日常诸事本不相碍；能够时常反省自身过失，便与大道相应。"],
  ["builtin.sutra.prajna.07","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其七","色类自有道，各不相妨恼。","离道别觅道，终身不见道。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","万物各具其自然之理，彼此本不相妨扰；若离开眼前日用而另向外苦觅，终身难以见道。"],
  ["builtin.sutra.prajna.08","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其八","波波度一生，到头还自懊。","欲得见真道，行正即是道。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","部分流传本及程序旧版作「到头还自怜」，本处依 CBETA 宗宝本 T48n2008 校作「到头还自懊」。","若奔忙逐外虚度一生，终究只剩追悔懊恼；欲求真道，踏实端正行事即是道本身。"],
  ["builtin.sutra.prajna.09","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其九","自若无道心，暗行不见道。","若真修道人，不见世间过。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","部分流传本及程序旧版作「闲行不见道」，本处依 CBETA 宗宝本 T48n2008 校作「暗行不见道」。","自身若无清明求道之心，犹如暗夜盲行难以见道；真正修心之人专务自省，不以苛责世人过失为务。"],
  ["builtin.sutra.prajna.10","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十","若见他人非，自非却是左。","他非我不非，我非自有过。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","若总盯着他人的过错，自己反倒先陷入偏颇；他人有过我不必苛责，己心生非才是真过失。"],
  ["builtin.sutra.prajna.11","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十一","但自却非心，打除烦恼破。","憎爱不关心，长伸两脚卧。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","只要卸下好挑是非之心，缠绕的烦恼便自然瓦解；不为怨憎贪爱牵动心神，便能坦然安睡。"],
  ["builtin.sutra.prajna.12","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十二","欲拟化他人，自须有方便。","勿令彼有疑，即是自性现。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","想要启发助益他人，自身须具善巧分寸；使对方澄明无惑而不生疑惧，便是清净自性的流露。"],
  ["builtin.sutra.prajna.13","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十三","佛法在世间，不离世间觉。","离世觅菩提，恰如求兔角。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","觉悟之道就在日常世间之中，并非脱离生活另觅高玄；若弃离现实去寻觉悟，好比在兔子头上找角。"],
  ["builtin.sutra.prajna.14","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十四","正见名出世，邪见是世间。","邪正尽打却，菩提性宛然。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","澄明正见即称超脱，迷执邪见即落尘俗；待正邪二元执念都放下时，本然觉性清晰显现。"],
  ["builtin.sutra.prajna.15","builtin.sutra.prajna","坛经无相颂 · 般若品","般若品无相颂 · 其十五","此颂是顿教，亦名大法船。","迷闻经累劫，悟则刹那间。","《六祖大师法宝坛经》","卷一 · 般若品第二 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）","","此无相颂直示顿悟之旨，如渡人过岸之大船；执迷时虽听闻累世犹茫然，一旦契悟只在刹那之间。"],
  ["builtin.sutra.questions.01","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其一","心平何劳持戒，行直何用修禅。","恩则孝养父母，义则上下相怜。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","敦煌写本系统此颂位置与句序略有出入，本处全依 CBETA 宗宝本 T48n2008。","内心平和端正本已合于戒律与禅定真义；在伦常日用中知恩孝亲、上下互恤即是修行。"],
  ["builtin.sutra.questions.02","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其二","让则尊卑和睦，忍则众恶无喧。","若能钻木出火，淤泥定生红莲。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","「淤泥」宗宝本原作「瘀泥」，今按简体通行规范作「淤泥」，义同。","谦让可令长幼和睦，包容可止息纷争；正如锲而不舍钻木能生火，红莲亦自尘泥中挺然盛开。"],
  ["builtin.sutra.questions.03","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其三","苦口的是良药，逆耳必是忠言。","改过必生智慧，护短心内非贤。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","","良药常苦口，逆耳多忠言；勇于改过自能增长明智，一味掩饰护短则难成贤德。"],
  ["builtin.sutra.questions.04","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其四","日用常行饶益，成道非由施钱。","菩提只向心觅，何劳向外求玄。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","","日常言行常存利他之心，修道不单在于钱财布施；觉悟只须向内反观自心，不必向外追逐玄虚。"],
  ["builtin.sutra.questions.05","builtin.sutra.questions","坛经无相颂 · 疑问品","疑问品无相颂 · 其五","听说依此修行，","西方只在目前。","《六祖大师法宝坛经》","卷一 · 疑问品第三 · 无相颂","CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）","原颂共九联，此为末联独句；迷你窗双行轮播末页循环衔接首联，书院单卡依句中逗号人工断为两行以便遮句回想，原字与标点不改。","听闻此颂后若能依之踏实躬行，清净自在之境就在当下眼前。"],
  ["builtin.yangming.01","builtin.yangming","阳明选读 · 传习录与年谱","知行合一 · 未知","未有知而不行者，","知而不行，只是未知。","《传习录》","卷上 · 徐爱录","《王文成公全书》本（简体现代标点）","","真正的认识必然落实于行动；口称知晓却全不践行，本质上仍未真知。"],
  ["builtin.yangming.02","builtin.yangming","阳明选读 · 传习录与年谱","持志如心痛","持志如心痛。一心在痛上，","岂有工夫说闲话，管闲事？","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","常见通行简注本及程序旧版作「功夫」，《王文成公全书》本作「工夫」，本处依《全书》本。","持守志向好比心口剧痛，全副心力专注其上，自然无暇分心于闲谈琐事。"],
  ["builtin.yangming.03","builtin.yangming","阳明选读 · 传习录与年谱","天泉四句教 · 上半","无善无恶是心之体，","有善有恶是意之动。","《传习录》","卷下 · 钱德洪录（四句教上半）","《王文成公全书》本（简体现代标点）","《传习录》卷下明刻原文作「无善无恶心之体，有善有恶意之动」，通行引录常补「是」字作七言句，本处沿用既有选读录文。","心之本然湛然至善、超于相对名相；及至念头发动处，便生善恶之分。"],
  ["builtin.yangming.04","builtin.yangming","阳明选读 · 传习录与年谱","天泉四句教 · 下半","知善知恶是良知，","为善去恶是格物。","《传习录》","卷下 · 钱德洪录（四句教下半）","《王文成公全书》本（简体现代标点）","与上一卡合称「四句教」，记嘉靖六年丁亥九月天泉桥答王畿、钱德洪问。","明辨善恶的本心自觉即是良知，落实于行善除弊即是格物功夫。"],
  ["builtin.yangming.05","builtin.yangming","阳明选读 · 传习录与年谱","乐是心之本体","乐是心之本体，虽不同于七情之乐，","而亦不外于七情之乐。","《传习录》","卷中 · 答陆原静书（节选）","《王文成公全书》本（简体现代标点）","","从容愉悦本是心灵本体的自然气象，既不等同于一时感官喜怒，也不脱离日常人情而孤立存在。"],
  ["builtin.yangming.06","builtin.yangming","阳明选读 · 传习录与年谱","反身而诚","但一念开明，反身而诚，","则即此而在矣。","《传习录》","卷中 · 答陆原静书（同段后文）","《王文成公全书》本（简体现代标点）","承接前卡「乐是心之本体」同段下文。","只要一念澄明觉醒、反求诸己而真诚不欺，自在真乐便在当下显现。"],
  ["builtin.yangming.07","builtin.yangming","阳明选读 · 传习录与年谱","龙场悟道 · 吾性自足","始知圣人之道，吾性自足，","向之求理于事物者误也。","《王文成公全书》","卷三十二 · 年谱一（正德三年戊辰 · 龙场悟道）","明隆庆谢廷杰刻《王文成公全书》本系统（简体现代标点）","此句出《年谱》而非《传习录》正文；旧版曾单列分组，现并入阳明选读组并保留独立出处。","龙场困顿中忽有所悟：圣贤之道本自具足于人心本性，从前只向外在事物逐一求理是走了弯路。"],
  ["builtin.yangming.08","builtin.yangming","阳明选读 · 传习录与年谱","知行始成","知是行之始，","行是知之成。","《传习录》","卷上 · 徐爱录","《王文成公全书》本（简体现代标点）","","真知开启实践的方向，笃行完成认知的验证，知与行本为一事之两端。"],
  ["builtin.yangming.09","builtin.yangming","阳明选读 · 传习录与年谱","事上磨练","人须在事上磨，方立得住，","方能静亦定，动亦定。","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","","修养必须在具体事务中历练打磨才能站稳脚跟，如此无论静处还是应事皆能保持定力。"],
  ["builtin.yangming.10","builtin.yangming","阳明选读 · 传习录与年谱","立志如种树","立志用功，","如种树然。","《传习录》","卷上 · 陆澄录（节选）","《王文成公全书》本（简体现代标点）","原文下文继言「方其根芽，犹未有干……只管培壅灌溉，勿忘勿助」。","确立志向、持续用功就像栽种树木一样，须按节候厚植根基、循序培护，不可急功拔苗。"],
  ["builtin.yangming.11","builtin.yangming","阳明选读 · 传习录与年谱","省察与存养","省察是有事时存养，","存养是无事时省察。","《传习录》","卷上 · 陆澄录","《王文成公全书》本（简体现代标点）","","动静功夫本是一贯：应事之际的觉察纠偏即是存养，平居无事时的涵养守静即是省察。"],
  ["builtin.yangming.12","builtin.yangming","阳明选读 · 传习录与年谱","真切笃实 · 明觉精察","知之真切笃实处即是行，","行之明觉精察处即是知。","《传习录》","卷中 · 答顾东桥书","《王文成公全书》本（简体现代标点）","","认知到了真切踏实处便已是行，行动到了明晰觉察处便已是知，知行功夫原不可割裂。"],
  ["builtin.yangming.13","builtin.yangming","阳明选读 · 传习录与年谱","见善即迁 · 有过即改","此心真切，见善即迁，","有过即改，方是真切工夫。","《传习录》","卷上 · 薛侃录","《王文成公全书》本（简体现代标点）","","发心真诚恳切，见到善法立刻效法迁进，察觉过错即刻改正，这才是踏实受用的真功夫。"],
  ["builtin.shanshui.01","builtin.shanshui","山林清读 · 经典偶得","竹里馆","独坐幽篁里，弹琴复长啸。","深林人不知，明月来相照。","《王右丞集笺注》","卷十三 · 辋川集 · 竹里馆","清赵殿成笺注本（简体现代标点）","「独坐」明刻部分本作「闲坐」；《全唐诗》卷一百二十八收录同此。","独自静坐于幽深竹林之中弹琴长啸，深林虽无人知晓，唯有明月清光静静相照。"],
  ["builtin.shanshui.02","builtin.shanshui","山林清读 · 经典偶得","终南别业（节选）","行到水穷处，坐看云起时。","偶然值林叟，谈笑无还期。","《王右丞集笺注》","卷三 · 终南别业（后四句节选）","清赵殿成笺注本（简体现代标点）","篇题又作〈初至山中〉、〈入山寄城中故人〉；「坐看」一作「卧看」，「林叟」一作「邻叟」。","漫步至溪水尽头，索性坐观山间云雾生起；偶遇林中老翁，相谈甚欢而忘却归期。"],
  ["builtin.shanshui.03","builtin.shanshui","山林清读 · 经典偶得","观书有感二首 · 其一","半亩方塘一鉴开，天光云影共徘徊。","问渠那得清如许？为有源头活水来。","《晦庵先生朱文公文集》","卷二 · 观书有感二首 · 其一","四部丛刊影明嘉靖本系统（简体现代标点）","「那得」通行白话选本或改作「哪得」，底本原作「那得」（读若 nǎ，疑问代词）。","以方塘明镜喻澄澈心境，以源头活水喻持续读书明理方能常保清明。"],
  ["builtin.shanshui.04","builtin.shanshui","山林清读 · 经典偶得","饮酒二十首 · 其五（节选）","采菊东篱下，悠然见南山。","山气日夕佳，飞鸟相与还。","《陶渊明集》","卷三 · 饮酒二十首 · 其五（中四句节选）","逯钦立校注本据宋刻递修本（简体现代标点）","「悠然见南山」苏轼《东坡题跋》辨「见」字为无意偶见，异于俗本作「望南山」。","东篱采菊时不经意抬眼望见南山，黄昏山岚清润宜人，倦鸟结伴归巢。"]
];
function defaultWebReadingState() {
  return {
    schemaVersion: 1, revision: 0, updatedUtcTicks: 0,
    prefs: { shanshuiStyleEnabled: true, dailyCap: 5, dailyLimitEnabled: true, intervalsDays: [1,3,7,14], miniCursorCardKey: '', academyCursorCardKey: '', pavilionCursorCardKey: '', activeGroupKey: 'builtin.sutra.prajna' },
    groups: [], cards: [], reviews: {}, undoStack: []
  };
}
function ensureWebReadingState(env) {
  if (!env.readingState || typeof env.readingState !== 'object') env.readingState = defaultWebReadingState();
  const rs = env.readingState;
  if (!rs.prefs || typeof rs.prefs !== 'object') rs.prefs = defaultWebReadingState().prefs;
  if (typeof rs.prefs.shanshuiStyleEnabled !== 'boolean') rs.prefs.shanshuiStyleEnabled = true;
  if (!Number.isInteger(rs.prefs.dailyCap) || rs.prefs.dailyCap < 1 || rs.prefs.dailyCap > 50) rs.prefs.dailyCap = 5;
  if (typeof rs.prefs.dailyLimitEnabled !== 'boolean') rs.prefs.dailyLimitEnabled = true;
  if (!Array.isArray(rs.prefs.intervalsDays) || !rs.prefs.intervalsDays.length) rs.prefs.intervalsDays = [1,3,7,14];
  for (const k of ['miniCursorCardKey','academyCursorCardKey','pavilionCursorCardKey']) if (typeof rs.prefs[k] !== 'string') rs.prefs[k] = '';
  if (typeof rs.prefs.activeGroupKey !== 'string' || !rs.prefs.activeGroupKey) rs.prefs.activeGroupKey = 'builtin.sutra.prajna';
  if (!Array.isArray(rs.groups)) rs.groups = [];
  if (!Array.isArray(rs.cards)) rs.cards = [];
  if (!rs.reviews || typeof rs.reviews !== 'object' || Array.isArray(rs.reviews)) rs.reviews = {};
  if (!Array.isArray(rs.undoStack)) rs.undoStack = [];
  if (!Number.isSafeInteger(rs.revision) || rs.revision < 0) rs.revision = 0;
  return rs;
}
function resolveWebReading(env) {
  const rs = ensureWebReadingState(env);
  const today = todayStr();
  const groupMap = new Map(READ_BUILTIN_GROUPS.map(g => [g.groupKey, { ...g, cardCount: 0, favoriteCount: 0, dueCount: 0 }]));
  for (const g of rs.groups) {
    if (!g || g.deleted || typeof g.groupKey !== 'string') continue;
    if (groupMap.has(g.groupKey)) {
      if (g.groupName) groupMap.get(g.groupKey).groupName = g.groupName;
    } else {
      groupMap.set(g.groupKey, { groupKey: g.groupKey, groupName: g.groupName || '个人分组', isBuiltin: false, order: Number.isInteger(g.order) ? g.order : groupMap.size, cardCount: 0, favoriteCount: 0, dueCount: 0 });
    }
  }
  const ovByKey = new Map();
  for (const c of rs.cards) if (c && typeof c.cardKey === 'string') ovByKey.set(c.cardKey, c);
  const mkRev = ck => {
    const r = rs.reviews[ck];
    if (!r || typeof r !== 'object') return { lastReviewedDateKey: '', nextDueDateKey: '', intervalDays: 0, reviewCount: 0, lastChoice: '', dueToday: false, inSessionAgain: false };
    const inAgain = !!r.inSessionAgain && r.lastReviewedDateKey === today;
    const dueByDate = typeof r.nextDueDateKey === 'string' && isValidDayKey(r.nextDueDateKey) && r.nextDueDateKey <= today;
    return { lastReviewedDateKey: r.lastReviewedDateKey || '', nextDueDateKey: r.nextDueDateKey || '', intervalDays: r.intervalDays || 0, reviewCount: r.reviewCount || 0, lastChoice: r.lastChoice || '', dueToday: inAgain || dueByDate, inSessionAgain: inAgain };
  };
  const cards = [];
  const seen = new Set();
  for (const row of READ_BUILTIN_CARDS) {
    const ck = row[0]; seen.add(ck);
    const ov = ovByKey.get(ck);
    if (ov && ov.deleted) continue;
    const ed = !!(ov && ov.userEdited);
    const gk = (ov && ov.groupKey && groupMap.has(ov.groupKey)) ? ov.groupKey : row[1];
    cards.push({
      cardKey: ck, textVersion: ed ? (ov.textVersion || 1) : 1, groupKey: gk, groupName: groupMap.get(gk)?.groupName || row[2],
      title: ed && ov.title ? ov.title : row[3], line1: ed ? (ov.line1 || '') : row[4], line2: ed ? (ov.line2 || '') : row[5],
      sourceBook: ed ? (ov.sourceBook || '') : row[6], juanChapter: ed ? (ov.juanChapter || '') : row[7], edition: ed ? (ov.edition || '') : row[8],
      variantNote: ed ? (ov.variantNote || '') : row[9], glossNote: ed ? (ov.glossNote || '') : row[10],
      isBuiltin: true, userEdited: ed, favorite: !!(ov && ov.favorite), review: mkRev(ck)
    });
  }
  for (const c of rs.cards) {
    if (!c || c.deleted || c.isBuiltin || !c.cardKey || seen.has(c.cardKey)) continue;
    seen.add(c.cardKey);
    const gk = (c.groupKey && groupMap.has(c.groupKey)) ? c.groupKey : 'builtin.sutra.prajna';
    cards.push({
      cardKey: c.cardKey, textVersion: c.textVersion || 1, groupKey: gk, groupName: groupMap.get(gk)?.groupName || c.groupName || '个人分组',
      title: c.title || (c.line1 || '').slice(0, 14) || '个人卡片', line1: c.line1 || '', line2: c.line2 || '',
      sourceBook: c.sourceBook || '', juanChapter: c.juanChapter || '', edition: c.edition || '',
      variantNote: c.variantNote || '', glossNote: c.glossNote || '',
      isBuiltin: false, userEdited: true, favorite: !!c.favorite, review: mkRev(c.cardKey)
    });
  }
  // 与桌面一致，以分组、卡片顺序和稳定编号排序，不改变原始存档。
  const rank = new Map([...groupMap.values()].sort((a,b)=>a.order-b.order || (a.groupKey<b.groupKey?-1:1)).map((g,i)=>[g.groupKey,i]));
  const order = c => {
    const n = ovByKey.get(c.cardKey)?.sortOrder;
    if (Number.isInteger(n) && n > 0) return n;
    return c.isBuiltin ? Number(c.cardKey.split('.').pop())-1 : 0;
  };
  cards.sort((a,b) => rank.get(a.groupKey)-rank.get(b.groupKey) || order(a)-order(b)
    || (a.cardKey < b.cardKey ? -1 : a.cardKey === b.cardKey ? 0 : 1));
  let reviewedTodayCount = 0, dueCount = 0, inSessionAgainCount = 0;
  const dueCardKeys = [];
  for (const c of cards) {
    const g = groupMap.get(c.groupKey);
    if (g) { g.cardCount++; if (c.favorite) g.favoriteCount++; if (c.review.dueToday) g.dueCount++; }
    if (c.review.lastReviewedDateKey === today) reviewedTodayCount++;
    if (c.review.dueToday) { dueCount++; dueCardKeys.push(c.cardKey); }
    if (c.review.inSessionAgain) inSessionAgainCount++;
  }
  const cap = rs.prefs.dailyCap, limitOn = !!rs.prefs.dailyLimitEnabled;
  const remainingToday = limitOn ? Math.max(0, cap - reviewedTodayCount) : -1;
  const todayQueueCardKeys = limitOn ? dueCardKeys.slice(0, remainingToday + inSessionAgainCount) : dueCardKeys.slice();
  return {
    rs, today, groups: [...groupMap.values()].sort((a, b) => a.order - b.order), cards, dueCardKeys, todayQueueCardKeys,
    dailySummary: { todayDateKey: today, reviewedTodayCount, dailyCap: cap, dailyLimitEnabled: limitOn, remainingToday, capReached: limitOn && reviewedTodayCount >= cap, dueCount, inSessionAgainCount }
  };
}
function buildWebReadingStatePayload(session, seq = 0) {
  const env = ensureWebHomeState();
  const res = resolveWebReading(env);
  return {
    kind: 'reading-state', schema: 1, session, rev: res.rs.revision || 0, seq,
    sampleMode: false, readOnly: homeReadOnly,
    readOnlyReason: homeReadOnly ? '书院扩展数据来自更新版本，当前处于只读保护。' : '',
    photoMasked: false, todayDateKey: res.today, prefs: { ...res.rs.prefs },
    dailySummary: res.dailySummary, canUndo: res.rs.undoStack.length > 0 && !homeReadOnly,
    dueCardKeys: res.dueCardKeys, todayQueueCardKeys: res.todayQueueCardKeys,
    groups: res.groups, cards: res.cards,
    catalog: { defaultIntervalsDays: [1,3,7,14], minDailyCap: 1, maxDailyCap: 50, choices: READ_CHOICES.slice(), surfaces: READ_SURFACES.slice() }
  };
}
function sendWalkReadingState(seq = 0) {
  if (walkReady) postToWalk(buildWebReadingStatePayload(walkSessionId, seq));
}

const PET_APPEARANCES = ['classic-tabby', 'ginger-cream', 'winter-scarf'];
const PET_MODES = ['roam', 'follow', 'bed'];
const PET_WILDLIFE_MODES = ['full', 'reduced', 'ambient-only', 'off'];
const PET_OBS_SPECIES = ['orange-cat', 'deer', 'chickadee', 'squirrel', 'crane', 'koi', 'fox', 'firefly'];
const PET_OBS_REGIONS = ['cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove'];
const PET_OBS_WEATHERS = ['clear', 'mist', 'rain', 'snow', 'after-rain'];
const PET_OBS_TIMES = ['dawn', 'day', 'dusk', 'night'];
const PET_CATALOG = {
  species: ['orange-cat'],
  appearances: PET_APPEARANCES.slice(),
  modes: PET_MODES.slice(),
  wildlifeModes: PET_WILDLIFE_MODES.slice(),
  observationSpecies: PET_OBS_SPECIES.slice(),
  regions: PET_OBS_REGIONS.slice(),
  weathers: PET_OBS_WEATHERS.slice(),
  timesOfDay: PET_OBS_TIMES.slice()
};

function cleanWebTextNoCtrl(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  let out = '';
  for (let i = 0; i < trimmed.length && out.length < maxLen; i++) {
    const c = trimmed.charCodeAt(i);
    if (c >= 0x20 && c !== 0x7f) out += trimmed[i];
  }
  return out;
}
function defaultWebCompanionPrefs() {
  return {
    schemaVersion: 1, enabled: true, speciesKey: 'orange-cat', nickname: '小橘',
    appearance: 'classic-tabby', mode: 'roam', quietMode: false,
    wildlifeMode: 'full', soundEnabled: true, revision: 0, updatedUtcTicks: 0,
    natureNotes: []
  };
}
function ensureWebCompanionPrefs(env) {
  if (!env.companionPrefs || typeof env.companionPrefs !== 'object') env.companionPrefs = defaultWebCompanionPrefs();
  const cp = env.companionPrefs;
  if (typeof cp.enabled !== 'boolean') cp.enabled = true;
  if (typeof cp.speciesKey !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(cp.speciesKey)) cp.speciesKey = 'orange-cat';
  if (typeof cp.nickname !== 'string') cp.nickname = '小橘';
  else cp.nickname = cleanWebTextNoCtrl(cp.nickname, 24);
  if (!PET_APPEARANCES.includes(cp.appearance)) cp.appearance = 'classic-tabby';
  if (!PET_MODES.includes(cp.mode)) cp.mode = 'roam';
  if (typeof cp.quietMode !== 'boolean') cp.quietMode = false;
  if (!PET_WILDLIFE_MODES.includes(cp.wildlifeMode)) cp.wildlifeMode = 'full';
  if (typeof cp.soundEnabled !== 'boolean') cp.soundEnabled = true;
  if (!Number.isSafeInteger(cp.revision) || cp.revision < 0) cp.revision = 0;
  if (!Array.isArray(cp.natureNotes)) cp.natureNotes = [];
  return cp;
}
function buildWebCompanionPrefsPayload(cp) {
  const speciesKnown = cp.speciesKey === 'orange-cat';
  const enabledEffective = !!cp.enabled && speciesKnown && !cp.quietMode;
  const soundEffective = !!cp.soundEnabled && !cp.quietMode;
  const fallbackReason = !speciesKnown ? 'unknown-species' : cp.quietMode ? 'quiet-mode' : !cp.enabled ? 'disabled' : '';
  return {
    schemaVersion: cp.schemaVersion || 1,
    enabled: !!cp.enabled,
    speciesKey: cp.speciesKey,
    speciesKnown,
    enabledEffective,
    nickname: cp.nickname,
    appearance: cp.appearance,
    mode: cp.mode,
    quietMode: !!cp.quietMode,
    wildlifeMode: cp.wildlifeMode,
    soundEnabled: !!cp.soundEnabled,
    soundEffective,
    fallbackReason,
    revision: cp.revision || 0,
    updatedUtcTicks: cp.updatedUtcTicks || 0
  };
}
function buildWebCompanionStatePayload(session, seq = 0) {
  const env = ensureWebHomeState();
  const cp = ensureWebCompanionPrefs(env);
  const today = todayStr();
  const notes = cp.natureNotes.slice();
  const observedToday = notes.filter(n => n && n.dateKey === today).map(n => n.speciesKey);
  return {
    kind: 'companion-state', schema: 1, session, rev: cp.revision || 0, seq,
    sampleMode: false, readOnly: homeReadOnly,
    readOnlyReason: homeReadOnly ? '伙伴扩展数据来自更新版本，当前处于只读保护。' : '',
    photoMasked: false,
    prefs: buildWebCompanionPrefsPayload(cp),
    natureNotes: notes, todayDateKey: today, observedToday,
    catalog: PET_CATALOG
  };
}
function sendWalkCompanionState(seq = 0) {
  if (walkReady) postToWalk(buildWebCompanionStatePayload(walkSessionId, seq));
}

const HOME_THEMES = ['morning-oak', 'rainy-study', 'bamboo-zen'];
const HOME_SLOTS = {
  deskLeft: ['lamp-warm', 'vase-celadon'],
  deskRight: ['bookend-oak', 'brushpot-bamboo'],
  windowSill: ['plant-fern', 'tray-moss'],
  wallFrame: ['frame-shanshui', 'board-blank'],
  rug: ['rug-linen', 'rug-indigo'],
  curtain: ['curtain-linen', 'blind-bamboo']
};
const HOME_RECOMMENDED = {
  'morning-oak': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'plant-fern', wallFrame: 'board-blank', rug: 'rug-linen', curtain: 'curtain-linen' },
  'rainy-study': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'tray-moss', wallFrame: 'frame-shanshui', rug: 'rug-indigo', curtain: 'curtain-linen' },
  'bamboo-zen': { deskLeft: 'vase-celadon', deskRight: 'brushpot-bamboo', windowSill: 'plant-fern', wallFrame: 'frame-shanshui', rug: 'rug-linen', curtain: 'blind-bamboo' }
};

function defaultWebHomeState() {
  return {
    schemaVersion: 1, revision: 0, updatedUtcTicks: 0,
    homeLayout: { schemaVersion: 1, roomKey: 'cabin-study', themeKey: 'morning-oak', slots: { ...HOME_RECOMMENDED['morning-oak'] }, revision: 0, updatedUtcTicks: 0 },
    projectMilestones: { schemaVersion: 1, revision: 0, items: [] },
    companionPrefs: defaultWebCompanionPrefs()
  };
}
function isWebHomeReadOnly(env) {
  if (!env || typeof env !== 'object') return false;
  if ((Number(env.schemaVersion) || 0) > 1) return true;
  for (const k of ['homeLayout', 'projectMilestones', 'companionPrefs', 'readingState', 'leisurePrefs']) {
    if (env[k] && typeof env[k] === 'object' && (Number(env[k].schemaVersion) || 0) > 1) return true;
  }
  return false;
}
function ensureWebHomeState() {
  if (!homeState || typeof homeState !== 'object') homeState = defaultWebHomeState();
  if (!homeState.homeLayout || typeof homeState.homeLayout !== 'object') homeState.homeLayout = defaultWebHomeState().homeLayout;
  if (!homeState.projectMilestones || typeof homeState.projectMilestones !== 'object') homeState.projectMilestones = defaultWebHomeState().projectMilestones;
  if (!Array.isArray(homeState.projectMilestones.items)) homeState.projectMilestones.items = [];
  if (!homeState.companionPrefs || typeof homeState.companionPrefs !== 'object') homeState.companionPrefs = defaultWebCompanionPrefs();
  return homeState;
}
// 木屋、自然笔记和书院共享一份存档。等上一次写入或回滚完成后再处理下一条消息。
let homeWrite=null;
function persistHomeStateServer(nextEnv) {
  homeWrite=writeHomeEnvelope(nextEnv).finally(()=>{homeWrite=null;});
  return homeWrite;
}
async function writeHomeEnvelope(nextEnv) {
  try {
    const res = await api('/api/community/save', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ homeState: nextEnv })
    });
    const json = await res.json().catch(() => ({ ok: false }));
    if (res.status === 409 || json.readOnly) return { ok: false, readOnly: true, message: json.error || '高版本只读保护。' };
    return { ok: res.ok && json.ok !== false, readOnly: false, message: json.error || '' };
  } catch {
    return { ok: false, readOnly: false, message: '未能写入本地存储。' };
  }
}
// 与桌面一致，角度仅允许五个档位。仅向场景转发已知槽位和预设。
function studioFields(hl) {
  const angle = n => Number.isInteger(n)&&Math.abs(n)<=30&&n%15===0?n:0;
  const presets={};
  for (const id of ['p1','p2','p3']) {
    const saved=hl.presets?.[id];
    if (!saved||!HOME_THEMES.includes(saved.themeKey)||!saved.slots) continue;
    const slots={};
    for(const slot of Object.keys(HOME_SLOTS)){
      const item=saved.slots[slot];
      if(typeof item==='string'&&/^[a-zA-Z0-9._-]{1,64}$/.test(item))slots[slot]=item;
    }
    presets[id]={themeKey:saved.themeKey,slots,deskLeftDeg:angle(saved.deskLeftDeg),deskRightDeg:angle(saved.deskRightDeg)};
  }
  return {presets,deskLeftDeg:angle(hl.deskLeftDeg),deskRightDeg:angle(hl.deskRightDeg),
    displaySpecies:PET_OBS_SPECIES.includes(hl.displaySpecies)?hl.displaySpecies:''};
}
function studioMutation(hl,parts) {
  if(parts.length===6||parts.length===7)return true;
  if(parts.length!==8||!/^(-?15|-?30|0),(-?15|-?30|0),[0-3]$/.test(parts[7]))return false;
  const [deskLeftDeg,deskRightDeg,slot]=parts[7].split(',').map(Number);
  Object.assign(hl,{deskLeftDeg,deskRightDeg});
  if(slot){
    hl.presets={...hl.presets,['p'+slot]:{themeKey:hl.themeKey,slots:{...hl.slots},deskLeftDeg,deskRightDeg}};
  }
  return true;
}
function buildWebLayoutPayload(env) {
  const hl = (env && env.homeLayout) ? env.homeLayout : defaultWebHomeState().homeLayout;
  const themeKey = HOME_THEMES.includes(hl.themeKey) ? hl.themeKey : 'morning-oak';
  const rec = HOME_RECOMMENDED[themeKey];
  const slots = {}, visualSlots = {}, unknownSlots = [];
  for (const sk of Object.keys(HOME_SLOTS)) {
    const raw = (hl.slots && typeof hl.slots[sk] === 'string') ? hl.slots[sk] : rec[sk];
    slots[sk] = raw;
    if (HOME_SLOTS[sk].includes(raw)) visualSlots[sk] = raw;
    else { visualSlots[sk] = rec[sk]; if (raw) unknownSlots.push(sk); }
  }
  return {
    schemaVersion: hl.schemaVersion || 1,
    ...studioFields(hl),
    roomKey: 'cabin-study',
    themeKey,
    revision: hl.revision || 0,
    updatedUtcTicks: hl.updatedUtcTicks || 0,
    slots, visualSlots, unknownSlots
  };
}
function resolveWebMilestones(env) {
  if (state?.ProjectBook?.Flags?.HideProjectEntry) return [];
  const g = getWebGroveIndex();
  const pb = state?.ProjectBook && typeof state.ProjectBook === 'object' ? state.ProjectBook : null;
  const projById = new Map();
  if (Array.isArray(pb?.Projects)) {
    for (const p of pb.Projects) if (p && typeof p.Id === 'string') projById.set(p.Id, p);
  }
  const items = Array.isArray(env?.projectMilestones?.items) ? env.projectMilestones.items : [];
  return items.map(m => {
    const pk = typeof m.projectKey === 'string' ? m.projectKey : '';
    let projectToken = 0, projectName = '未归类', projectState = 'none';
    if (pk) {
      const proj = projById.get(pk);
      if (proj) {
        projectState = proj.Archived ? 'archived' : 'active';
        projectName = String(proj.Name || '未命名项目');
        projectToken = g.tokenByProjId?.get(pk) ?? 0;
      } else {
        projectState = 'deleted';
        projectName = '来源已移除';
        projectToken = -1;
      }
    }
    return {
      id: m.id, projectToken, projectName, projectState,
      dateKey: m.dateKey, title: m.title, createdUtcTicks: m.createdUtcTicks || 0
    };
  }).sort((a, b) => (b.dateKey || '').localeCompare(a.dateKey || '') || (b.createdUtcTicks - a.createdUtcTicks));
}
function buildWebStudyCard() {
  const today = todayStr();
  const dEntry = kvMap(diary?.Entries).get(today);
  const priority = (dEntry && typeof dEntry.Priority === 'string') ? dEntry.Priority.trim() : '';
  if (priority) {
    return {
      closedByDefault: true, mode: 'priority', dateKey: today,
      heading: '今日最重要的事', text: priority.slice(0, 180),
      hasContent: true, canEdit: true, noteId: ''
    };
  }
  const unchecked = (timer.planItems || []).filter(i => i && !i.done && i.text).map(i => i.text.trim());
  if (unchecked.length > 0) {
    return {
      closedByDefault: true, mode: 'plan', dateKey: today,
      heading: '未完成计划', text: unchecked.slice(0, 3).join(' · ').slice(0, 180),
      hasContent: true, canEdit: true, noteId: ''
    };
  }
  return {
    closedByDefault: true, mode: 'empty', dateKey: today,
    heading: '桌面手账', text: '今天还没有写下重点或待办计划。',
    hasContent: false, canEdit: true, noteId: ''
  };
}
function buildWebActivePreset() {
  const mins = Math.max(1, Math.min(180, Number($('customMinInput')?.value || 25)));
  const taskName = ($('taskTitleInput')?.value || '').trim();
  const hasPaused = !!timer.suspended || !!(timer.paused && !timer.isBreak && !timer.isDelay);
  const work = timer.suspended || timer;
  return {
    hasPreset: !!(taskName || mins !== 25),
    hasPausedWork: hasPaused,
    pausedWorkSummary: hasPaused ? (timer.mode === 'stopwatch'
      ? `秒表暂停 · 已计 ${fmtClock(work.elapsedSec)}`
      : `暂停中 · 剩 ${fmtClock(work.remainingSec)}`) : '',
    pausedRemainingSec: hasPaused && timer.mode === 'countdown' ? Math.round(work.remainingSec) : 0,
    projectToken: 0, projectName: '未归类', explicitNone: false,
    durationText: `${mins} 分钟`, durationSec: mins * 60,
    taskName, needsReplaceConfirm: !!taskName
  };
}
function weekMondayKey(ymd) {
  const y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)), d = Number(ymd.slice(8, 10));
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return dayStrFromDate(dt);
}
function addDaysYmd(ymd, delta) {
  const y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)), d = Number(ymd.slice(8, 10));
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() + delta);
  return dayStrFromDate(dt);
}
function buildWebSandtable(session, seq, projectToken = null, grainReq = 'auto', drillPeriod = '') {
  const g = getWebGroveIndex();
  const today = todayStr();
  const filterTok = (projectToken !== null && projectToken !== undefined && g.canFilter) ? projectToken : null;
  const projMeta = filterTok > 0 ? g.labels.find(l => l.token === filterTok) : null;
  const projectName = filterTok === null ? '全部项目' : filterTok === 0 ? '未归类' : filterTok < 0 ? '历史信息不足' : (projMeta ? projMeta.name : '项目');

  const sharesByTree = new Map();
  for (const s of g.shares) {
    if (!sharesByTree.has(s[0])) sharesByTree.set(s[0], []);
    sharesByTree.get(s[0]).push(s);
  }
  const workByDay = new Map();
  for (const dw of g.dayWork) {
    const day = g.days[dw[0]];
    if (!day) continue;
    if (filterTok !== null && dw[1] !== filterTok) continue;
    workByDay.set(day, (workByDay.get(day) || 0) + Math.floor(dw[2] / 1000));
  }
  const treeObjs = [];
  let coCount = 0;
  for (const row of g.rows) {
    const idx = row[0], day = g.days[row[1]] || today, flags = row[2] || 0;
    const sh = sharesByTree.get(idx) || [];
    const tokens = [...new Set(sh.map(x => x[1]))];
    if (filterTok !== null && !tokens.includes(filterTok)) continue;
    const tRaw = state.Work.Trees[idx] || {};
    const co = !!(flags & 1);
    if (co) coCount++;
    treeObjs.push({
      treeIndex: idx, day, species: tRaw.Species || 0, category: tRaw.Category || 0,
      coCultivated: co, incomplete: !!(flags & 2),
      projectTokens: tokens, primaryToken: tokens.length ? tokens[0] : 0
    });
  }
  const allDaysSet = new Set([...workByDay.keys(), ...treeObjs.map(t => t.day)]);
  const sortedDays = [...allDaysSet].filter(isValidDayKey).sort();
  const weekSet = new Set(sortedDays.map(weekMondayKey));
  const totalWeeks = weekSet.size;
  const drillMonth = /^\d{4}-\d{2}$/.test(drillPeriod || '') ? drillPeriod : '';
  const grain = (grainReq === 'week' || drillMonth) ? 'week' : (grainReq === 'month' ? 'month' : (totalWeeks > 12 ? 'month' : 'week'));

  const bucketMap = new Map();
  const ensureBucket = (key, fromDay, toDay, label, gKind) => {
    if (!bucketMap.has(key)) {
      bucketMap.set(key, {
        key, label, fromDay, toDay, grain: gKind,
        treeCount: 0, participatedTrees: 0, coCultivatedTrees: 0, workSeconds: 0,
        hasZeroTreeWorkDay: false, participatedLabel: '', trees: [], dayMap: new Map()
      });
    }
    return bucketMap.get(key);
  };
  for (const day of sortedDays) {
    if (drillMonth && !day.startsWith(drillMonth + '-')) continue;
    let bk;
    if (grain === 'month') {
      const mk = day.slice(0, 7);
      bk = ensureBucket(mk, mk + '-01', mk + '-31', `${Number(mk.slice(0, 4))}年${Number(mk.slice(5, 7))}月`, 'month');
    } else {
      const wk = weekMondayKey(day);
      bk = ensureBucket(wk, wk, addDaysYmd(wk, 6), `${wk.slice(5)} 周`, 'week');
    }
    const ws = workByDay.get(day) || 0;
    bk.workSeconds += ws;
    bk.dayMap.set(day, { day, treeCount: 0, workSeconds: ws, zeroTreeDay: ws > 0, firstTreeIndex: -1 });
  }
  for (const t of treeObjs) {
    if (drillMonth && !t.day.startsWith(drillMonth + '-')) continue;
    const key = grain === 'month' ? t.day.slice(0, 7) : weekMondayKey(t.day);
    const bk = bucketMap.get(key);
    if (!bk) continue;
    bk.treeCount++;
    bk.participatedTrees++;
    if (t.coCultivated) bk.coCultivatedTrees++;
    bk.trees.push(t);
    const dRec = bk.dayMap.get(t.day);
    if (dRec) {
      dRec.treeCount++;
      dRec.zeroTreeDay = false;
      if (dRec.firstTreeIndex < 0) dRec.firstTreeIndex = t.treeIndex;
    }
  }
  const zeroTreeDays = [];
  const buckets = [...bucketMap.values()].sort((a, b) => a.key.localeCompare(b.key)).map(bk => {
    const daysArr = [...bk.dayMap.values()].sort((a, b) => a.day.localeCompare(b.day));
    for (const d of daysArr) {
      if (d.treeCount === 0 && d.workSeconds > 0) {
        bk.hasZeroTreeWorkDay = true;
        zeroTreeDays.push({
          day: d.day, workSeconds: d.workSeconds, workMinutes: Math.floor(d.workSeconds / 60),
          label: `${d.day} · 专注 ${Math.floor(d.workSeconds / 60)} 分钟（未满 1 棵）`
        });
      }
    }
    bk.participatedLabel = `${bk.grain === 'month' ? '本月' : '本周'}参与 ${bk.participatedTrees} 棵`;
    const { dayMap, ...cleanBk } = bk;
    cleanBk.days = daysArr;
    return cleanBk;
  });
  const thisWeek = weekMondayKey(today);
  const curWkTrees = treeObjs.filter(t => weekMondayKey(t.day) === thisWeek).length;
  const totalWorkSeconds = [...workByDay.values()].reduce((a, b) => a + b, 0);
  return {
    kind: 'sandtable', schema: 1, session, seq, sampleMode: false, asOfDay: today,
    projectToken: filterTok, projectName, grain, totalWeeks, drillMonth,
    totalTrees: state.Work.Trees.length, participatedTrees: treeObjs.length, coCultivatedTrees: coCount,
    totalWorkSeconds, carrySeconds: Math.floor((g.carryMs || 0) / 1000),
    currentWeekParticipated: curWkTrees, currentWeekLabel: `本周参与 ${curWkTrees} 棵`,
    buckets, zeroTreeDays, hasAnonymousOrLegacy: !g.canFilter, baselineMismatch: false
  };
}
function buildWebHomeStatePayload(session, seq = 0, projectToken = null) {
  const env = ensureWebHomeState();
  const layout = buildWebLayoutPayload(env);
  return {
    kind: 'home-state', schema: 1, session, rev: layout.revision, seq,
    sampleMode: false, readOnly: homeReadOnly,
    readOnlyReason: homeReadOnly ? '书房扩展数据来自更新版本，当前处于只读保护。' : '',
    photoPrivacyDefault: true,
    hideProjectEntry: !!state?.ProjectBook?.Flags?.HideProjectEntry,
    layout,
    catalog: { themes: HOME_THEMES.slice(), slots: HOME_SLOTS, recommended: HOME_RECOMMENDED },
    milestones: resolveWebMilestones(env),
    canUndoMilestone: Array.isArray(homeUndoItems) && !homeReadOnly,
    studyCard: buildWebStudyCard(),
    activePreset: buildWebActivePreset(),
    sandtable: buildWebSandtable(session, seq, projectToken, 'auto', '')
  };
}
function sendWalkHomeState(seq = 0, projectToken = null) {
  if (walkReady) postToWalk(buildWebHomeStatePayload(walkSessionId, seq, projectToken));
}
let pendingImport = null;
let activeTab = 'timer';
let calYear = new Date().getFullYear(), calMonth = new Date().getMonth();
let selectedDay = todayStr();
let focusedTaskId = null;
let revision = 1;
let statsVersion = 1;
let walkReady = false;
let walkLoaded = false;
let pendingWalkBeginMode = null;
let walkSessionId = 0;
let restSessionId = 0;
let clockSeq = 0;
let activeBreakSurface = 'plain'; // plain | walk | coach
let webLocalUnspannedDirty = false;
let cachedWebGrove = null;
let cachedWebGroveKey = '';
const DEFAULT_V129_FLAGS = Object.freeze({
  growthStages: true,
  growthAnim: true,
  projectMarkers: true,
  replayUi: true,
  coachEnabled: true,
  coachPreviewUnreviewed: false
});

// 计时状态
const timer = {
  mode: 'countdown', // countdown | stopwatch
  running: false,
  paused: false,
  isBreak: false,
  isDelay: false,
  suspended: null,
  startedMs: 0,
  lastWallMs: 0,
  isLongBreak: false,
  durationSec: 25 * 60,
  remainingSec: 25 * 60,
  elapsedSec: 0,
  focusedThisRoundSec: 0,
  lastTickMs: 0,
  cycleCount: 0,
  delayCount: 0,
  delayTotalMin: 0,
  slipIdx: 0,
  planItems: [],
  treeCarrySec: 0
};

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
}

// 柔和离线提示音（Web Audio）
function playDoneChime() {
  if (!state?.SoundEnabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      const t = ctx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 1.25);
    });
  } catch {}
}

let saveTimer = 0, saveGeneration=0, unsaved=false, saving=null;
function saveNow(){
  return saving=storeCurrent();
}
async function storeCurrent(){
  clearTimeout(saveTimer);saveTimer=0;
  const n=++saveGeneration;
  try{
    const body=JSON.stringify({state,diary});
    const res=await api('/api/community/save',{method:'POST',headers:{'Content-Type':'application/json'},body,
      keepalive:document.hidden&&new Blob([body]).size<60000});
    if(!res.ok || !(await res.json()).ok)throw Error('save');
    if(n===saveGeneration){storageFailed=false;unsaved=false;storageWarning('');}
    return true;
  }catch{
    if(n===saveGeneration){
      storageFailed=true;
      storageWarning(wText('更改尚未保存。请保留刚编辑的内容，检查本机服务是否运行，或其他页面是否修改了档案。','Changes not saved. Keep your edits and check the local service and other tabs.'));
    }
    return false;
  }
}
function scheduleSave(immediate=false){
  if(applying)return;
  unsaved=true;
  clearTimeout(saveTimer);
  if(immediate)return saveNow();
  saveTimer=setTimeout(saveNow,300);
}
async function beforeTransfer(){
  if(homeWrite)await homeWrite;
  if(saving)await saving;
  if(saveTimer || storageFailed)await saveNow();
  await requests;
  if(unsaved||storageFailed||writingPin||homeWrite)
    throw Error(wText('请先完成本机保存再试。','Finish saving on this device first.'));
}
window.addEventListener('beforeunload',ev=>{
  if(!unsaved&&!applying&&!homeWrite&&!writingPin)return;
  if(saveTimer)saveNow();
  ev.preventDefault();ev.returnValue='';
});

// --- 工时、种树与数据统计 ---
function getWorkDayMap() { return kvMap(state.Work.Days); }
function getRestDayMap() { return kvMap(state.Work.RestDays); }

function creditFocusSeconds(sec, day = todayStr(), endMs = Date.now()) {
  if (sec <= 0 || state.Work.Category === -1) return;
  const cat = state.Work.Category || 0;
  const dm = getWorkDayMap();
  if (state.TreeRoundSession) state.TreeRoundMs=Math.round(timer.focusedThisRoundSec*1000);
  const arr = Array.isArray(dm.get(day)) ? dm.get(day).slice() : [0, 0, 0, 0];
  arr[cat] = (arr[cat] || 0) + Math.round(sec * TICKS_PER_SEC);
  dm.set(day, arr);
  state.Work.Days = mapToKv(dm);
  webLocalUnspannedDirty = true;
  cachedWebGrove = null;

  timer.treeCarrySec = Math.round((timer.treeCarrySec + sec) * TICKS_PER_SEC) / TICKS_PER_SEC;
  const species = (state.Work.SpeciesForCategory || [0,1,2,3])[cat] ?? cat;
  let planted = 0;
  while (timer.treeCarrySec >= TREE_SECONDS) {
    timer.treeCarrySec -= TREE_SECONDS;
    const nowUtcTicks = Math.round(endMs - timer.treeCarrySec * 1000) * 10000 + 621355968000000000;
    const idx = state.Work.Trees.length;
    const tree = { Day: day, Species: species, Category: cat, PlantedUtc: nowUtcTicks };
    if (state.TreeRoundSession) tree.TaskId=state.TreeRoundSession;
    state.Work.Trees.push(tree);
    planted++;
    const rare = rareKind(tree, idx);
    if (rare > 0) toast(webEnglish()?'A rare tree grew in your forest!':`✦ 种下奇遇之树「${RARE_PREFIX[rare]}${SPECIES[species]}」(#${idx+1})！`);
    else toast(webEnglish()?'A new tree grew in your forest!':`种下了一棵新${SPECIES[species]} (#${idx+1})！`);
  }
  statsVersion++;
  if (planted > 0) {
    revision++;
    syncWalkAtlas();
  } else if (walkReady && (Math.floor(endMs / 1000) !== Math.floor(endMs / 1000 - sec) || !timer.running)) {
    sendWalkStats();
  }
}

function creditRestSeconds(sec, day = todayStr()) {
  if (sec <= 0) return;
  const rm = getRestDayMap();
  rm.set(day, (rm.get(day) || 0) + Math.round(sec * TICKS_PER_SEC));
  state.Work.RestDays = mapToKv(rm);
}

function currentMotto() {
  const g = state?.Mottos?.Groups?.[state?.Mottos?.SelectedGroup || 0] || state?.Mottos?.Groups?.[0];
  const lines = g?.Lines?.filter(Boolean) || [];
  return lines.length ? lines[0] : '按照自己的节奏来。';
}

// 续读仅在本页显示，明信片始终使用原座右铭。重新打开或导入时先收起私人正文。
let timerReading = null;
function syncTimerReading(show = false) {
  const key = homeState?.readingState?.prefs?.miniCursorCardKey;
  const card = !homeReadOnly && key ? resolveWebReading(homeState).cards.find(c => c.cardKey === key) : null;
  timerReading = card ? { card, show } : null;
  const line = $('mottoLine');
  if (!line) return;
  line.replaceChildren();
  if (card) {
    const text = document.createElement('span');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'soft sm';
    const paint = () => {
      text.textContent = '「' + (timerReading.show ? [card.line1,card.line2].filter(Boolean).join(' ') : displayMotto()) + '」';
      toggle.textContent = timerReading.show ? wText('显示座右铭','Show motto') : wText('续读书院卡片','Resume reading');
    };
    toggle.onclick = () => { timerReading.show = !timerReading.show; paint(); };
    line.append(text,toggle);
    paint();
  } else {
    line.textContent = '「' + displayMotto() + '」';
  }
}

// --- 计时 UI 与循环 ---
function effShortMin() { return state.AutoBreakMinutes >= 1 && state.AutoBreakMinutes <= 60 ? state.AutoBreakMinutes : 5; }
function effLongInterval() { return state.DisableLongBreak ? 0 : (state.LongBreakInterval >= 2 && state.LongBreakInterval <= 8 ? state.LongBreakInterval : 2); }
function effLongMin() { return state.LongBreakMinutes >= 1 && state.LongBreakMinutes <= 120 ? state.LongBreakMinutes : 15; }
function effMinFocus() { return state.LongBreakMinFocusMinutes >= 1 && state.LongBreakMinFocusMinutes <= 180 ? state.LongBreakMinFocusMinutes : 15; }
function effMaxDelay() { return state.BreakDelayMaxCount < 0 ? 0 : (state.BreakDelayMaxCount >= 1 && state.BreakDelayMaxCount <= 10 ? state.BreakDelayMaxCount : 3); }

function renderTimer() {
  const digits = timer.mode === 'stopwatch' && !timer.isBreak && !timer.isDelay ? fmtClock(timer.elapsedSec) : fmtClock(timer.remainingSec);
  $('clockDigits').textContent = digits;
  const phase = timer.isBreak
    ? (timer.isLongBreak ? (timer.paused ? '长休息已暂停' : '长休息中') : (timer.paused ? '休息已暂停' : '休息中'))
    : (timer.running ? timer.isDelay ? '延后休息中' : '专注中' : timer.paused ? '已暂停' : '准备专注');
  $('phaseTag').textContent = phase;
  $('btnStartPause').textContent = timer.running ? '暂停' : timer.paused ? '继续' : (timer.isBreak ? '继续休息' : '开始专注');
  $('btnFinishEarly').hidden = !(timer.running || timer.paused) || timer.isBreak || timer.isDelay;
  $('btnBreakNow').disabled = timer.isBreak;

  const circ = 691.15;
  let frac = 1;
  if (timer.mode === 'countdown' || timer.isBreak || timer.isDelay) {
    frac = timer.durationSec > 0 ? Math.max(0, Math.min(1, timer.remainingSec / timer.durationSec)) : 1;
  } else {
    frac = (timer.elapsedSec % 1500) / 1500;
  }
  $('ringFill').style.strokeDashoffset = String(circ * (1 - frac));
  const ang = frac * Math.PI * 2;
  $('ringBead').setAttribute('cx', (130 + 110 * Math.cos(ang)).toFixed(1));
  $('ringBead').setAttribute('cy', (130 + 110 * Math.sin(ang)).toFixed(1));

  // 短/长休息周期圆点
  const interval = effLongInterval();
  const dots = $('cycleDots');
  dots.replaceChildren();
  if (interval > 0) {
    $('cycleBadge').hidden = false;
    const due = timer.cycleCount >= interval;
    $('cycleText').textContent = due ? `下一休为 ${effLongMin()} 分长休` : `长休周期 ${timer.cycleCount}/${interval}`;
    for (let i = 0; i < interval; i++) {
      const dot = document.createElement('i');
      if (i < timer.cycleCount) dot.className = due ? 'long' : 'on';
      dots.append(dot);
    }
  } else {
    $('cycleBadge').hidden = true;
  }

  // 进度条与顶栏统计
  const pct = Math.min(99, Math.floor((timer.treeCarrySec / TREE_SECONDS) * 100));
  $('treeProgressLabel').textContent = `下一棵树进度 ${pct}%（每满 25 分钟种一棵）`;
  $('treeProgressBar').style.width = `${pct}%`;
  $('topTrees').textContent = `${(state.Work.Trees.length).toLocaleString('zh-CN')} 棵树`;
  $('topRealms').textContent = `${(state.WalkPlaces?.length || 0)}/21 地标`;
  if (!timerReading) $('mottoLine').textContent = `「${displayMotto()}」`;

  if (walkReady) sendWalkClock();
}

function showBreakOffer() {
  const interval = effLongInterval();
  const isLong = interval > 0 && timer.cycleCount >= interval;
  const mins = isLong ? effLongMin() : effShortMin();
  $('breakCard').hidden = false;
  $('breakTitle').textContent = isLong ? `已完成 ${interval} 轮有效专注 · 进入 ${mins} 分钟长休息` : `专注告一段落 · 建议休息 ${mins} 分钟`;
  const maxD = effMaxDelay();
  $('breakHint').textContent = timer.delayCount > 0 ? `本轮已延 ${timer.delayCount} 次（累计 ${timer.delayTotalMin} 分）` : '';
  $('btnTakeBreak').textContent = isLong ? `开始 ${mins} 分钟长休息` : `开始 ${mins} 分钟短休息`;
  $('btnDelayBreak').hidden = maxD > 0 && timer.delayCount >= maxD;
  if (!$('btnDelayBreak').hidden) {
    $('btnDelayBreak').textContent = timer.delayCount > 0 ? `再延 5 分钟（已延 ${timer.delayCount}${maxD ? '/' + maxD : ''} 次）` : '5 分钟后再休';
  }
  $('forestSlip').hidden = !isLong;
  if(webEnglish()){
    $('breakTitle').textContent=isLong?'Long break after '+interval+' sessions':'Session complete';
    $('breakHint').textContent=timer.delayCount?'Postponed '+timer.delayCount+' times · '+timer.delayTotalMin+' min':'';
    $('btnTakeBreak').textContent='Take a '+mins+' min break';
    $('btnDelayBreak').textContent='Wait 5 min'+(timer.delayCount?' ('+timer.delayCount+(maxD?'/'+maxD:'')+')':'');
  }
  if (isLong) $('slipText').textContent = wText(SLIPS,englishSlips)[timer.slipIdx % SLIPS.length];
}

function startBreak(mins, isLong, openWalk = false) {
  if (timer.isBreak) return;
  sampleTimer();
  timer.suspended = (timer.running || timer.paused) && !timer.isDelay
    ? { durationSec: timer.durationSec, remainingSec: timer.remainingSec, elapsedSec: timer.elapsedSec,
        focusedThisRoundSec: timer.focusedThisRoundSec, startedMs: timer.startedMs } : null;
  timer.isDelay = false;
  $('breakCard').hidden = true;
  restSessionId++;
  activeBreakSurface = openWalk ? 'walk' : 'plain';
  if (walkReady) sendTreeMemory();
  timer.isBreak = true;
  timer.isLongBreak = isLong;
  timer.durationSec = mins * 60;
  timer.remainingSec = mins * 60;
  timer.running = true;
  timer.paused = false;
  markTimerStart();
  scheduleSave(true);
  if (isLong) timer.cycleCount = 0;
  timer.delayCount = 0; timer.delayTotalMin = 0;
  renderTimer();
  if (openWalk) {
    pendingWalkBeginMode = 'free';
    switchTab('walk');
    if (walkReady) {
      postToWalk({ kind: 'begin', mode: pendingWalkBeginMode });
      pendingWalkBeginMode = null;
      sendWalkClock();
    }
  }
}

function completeFocusRound(endMs = Date.now()) {
  timer.running = false; timer.paused = false;
  playDoneChime();
  const title = $('taskTitleInput').value.trim() || CATEGORIES[state.Work.Category || 0];
  if (timer.focusedThisRoundSec >= 30 && state.Work.Category !== -1) {
    state.Notebook.Entries.push({
      Id: state.TreeRoundSession || Math.random().toString(16).slice(2) + Date.now().toString(16),
      Title: title, Category: state.Work.Category || 0, Mode: timer.mode === 'stopwatch' ? 2 : 0,
      Outcome: 1, WorkTicks: Math.round(timer.focusedThisRoundSec * TICKS_PER_SEC),
      PlannedMs: timer.mode === 'stopwatch' ? null : Math.round(timer.durationSec * 1000),
      Started: toDotNetDateTimeOffset(timer.startedMs || endMs), Ended: toDotNetDateTimeOffset(endMs),
      Items: timer.planItems.map(i => ({ Text: i.text, Original: i.text, Done: i.done, Included: true }))
    });
  }
  if (timer.focusedThisRoundSec >= effMinFocus() * 60 && state.Work.Category !== -1) {
    timer.cycleCount++;
  }
  prepareNextFocus();
  scheduleSave(true);
  renderForest();
  showBreakOffer();
  renderTimer();
}

function prepareNextFocus() {
  timer.isBreak = timer.isDelay = timer.isLongBreak = timer.paused = timer.running = false;
  timer.elapsedSec = timer.focusedThisRoundSec = timer.startedMs = 0;
  timer.durationSec = timer.remainingSec = Math.max(1, Math.min(180, Number($('customMinInput').value) || 25)) * 60;
}

function markTimerStart() {
  timer.lastTickMs = performance.now();
  timer.lastWallMs = Date.now();
}

// 截止时间按系统时钟计算。浏览器长时间停摆、或单调时钟落后时，不补记无法确认的工时。
function sampleTimer() {
  if (!timer.running) return;
  const start = timer.lastWallMs, mono = timer.lastTickMs;
  markTimerStart();
  const now = timer.lastWallMs;
  const wallMs = now - start;
  if (wallMs <= 0) return;
  const awakeMs = Math.max(0, Math.round(timer.lastTickMs - mono));
  const watch = !timer.isBreak && !timer.isDelay && timer.mode === 'stopwatch';
  const remaining = Math.round(timer.remainingSec * 1000);
  const end = watch ? now : Math.min(now, start + remaining);
  if (!watch) timer.remainingSec = Math.max(0,remaining - wallMs) / 1000;
  let from = wallMs - awakeMs > 1000 ? now - awakeMs : start;
  // 后台浏览器常见每分钟回调一次。超过两分钟无采样，无法分辨休眠和执行阻塞。
  if (now - from > 120000) from = now;
  const creditMs = Math.max(0,end - from);
  if (!timer.isDelay && creditMs > 0) {
    const previous = timer.focusedThisRoundSec;
    if (!timer.isBreak) timer.focusedThisRoundSec = (Math.round(previous*1000)+creditMs)/1000;
    while (from < end) {
      const date = new Date(from);
      const midnight = new Date(date.getFullYear(),date.getMonth(),date.getDate()+1).getTime();
      const stop = Math.min(end,midnight);
      if (stop <= from) break;
      if (timer.isBreak) creditRestSeconds((stop-from)/1000,dayStrFromDate(date));
      else creditFocusSeconds((stop-from)/1000,dayStrFromDate(date),stop);
      from = stop;
    }
    const saveDue = timer.isBreak
      ? Math.floor(remaining/30000) !== Math.floor(timer.remainingSec/30)
      : Math.floor(previous/30) !== Math.floor(timer.focusedThisRoundSec/30);
    if (saveDue) scheduleSave(true);
  }
  if (timer.isBreak) {
    if (timer.remainingSec <= 0) {
      const expiredSession = restSessionId;
      if (walkReady) {
        sendWalkClock(true, expiredSession);
        postToWalk({ kind: 'begin', mode: 'free' });
        if (activeTab !== 'walk') postToWalk({ kind: 'sleep', hidden: true });
      }
      activeBreakSurface = 'plain';
      prepareNextFocus();
      if (timer.suspended) {
        Object.assign(timer,timer.suspended,{paused:true,suspended:null});
      }
      if (activeTab === 'walk') switchTab('timer');
      playDoneChime();
      toast(timer.paused ? wText('休息结束，点击继续可接着原来的工作','Break over. Resume your previous session.') : wText('休息结束，随时可以开启下一段专注','Break over. Start a new session whenever you’re ready.'));
      scheduleSave(true);
    }
  } else if (watch) {
    timer.elapsedSec = timer.focusedThisRoundSec;
  } else if (timer.remainingSec <= 0) {
    if (timer.isDelay) {
      prepareNextFocus();
      playDoneChime();
      showBreakOffer();
    } else completeFocusRound(end);
  }
  renderTimer();
}
setInterval(sampleTimer, 250);
document.addEventListener('visibilitychange',() => {
  if (!timer.running) {if(document.hidden && saveTimer)saveNow();return;}
  sampleTimer();
  if (document.hidden && (timer.running||saveTimer)) scheduleSave(true);
});

// --- 3D 林间漫步桥接 ---
function postToWalk(data) {
  const frame = $('walkFrame');
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage({
    __forestimeHost: true, data,
    meta: { trees: state.Work.Trees.length, motto: currentMotto() }
  }, window.location.origin);
}

function collectRecentWork(nowDate = new Date()) {
  const today = dayStrFromDate(nowDate);
  const dm = getWorkDayMap();
  const treesByDay = new Map();
  for (const t of state.Work.Trees) {
    const day = t.Day || today;
    treesByDay.set(day, (treesByDay.get(day) || 0) + 1);
  }
  const recentDays = [];
  let recentTotalSeconds = 0;
  for (let i = 0; i < 14; i++) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    const date = dayStrFromDate(d);
    const arr = dm.get(date);
    const totalTicks = Array.isArray(arr) ? arr.reduce((sum, v) => sum + (Number(v) > 0 ? Number(v) : 0), 0) : 0;
    const seconds = Math.floor(totalTicks / TICKS_PER_SEC);
    const minutes = Math.floor(seconds / 60);
    const trees = treesByDay.get(date) || 0;
    recentTotalSeconds += seconds;
    recentDays.push({ date, seconds, minutes, trees });
  }
  return { today, recentDays, recentTotalSeconds };
}

function buildStatsPayload(nowDate = new Date()) {
  const { today, recentDays, recentTotalSeconds } = collectRecentWork(nowDate);
  return {
    kind: 'stats',
    revision,
    statsVersion,
    today,
    recentTotalSeconds,
    recentDays
  };
}

function sendWalkStats() {
  if (walkReady) postToWalk(buildStatsPayload());
}

function buildAtlasPayload(mode = 'free') {
  const nowDate = new Date();
  const { today, recentDays, recentTotalSeconds } = collectRecentWork(nowDate);
  const byDay = new Map();
  const rares = [];
  state.Work.Trees.forEach((t, idx) => {
    const day = t.Day || today;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push([idx, t.Species || 0, t.Category || 0]);
    const r = rareKind(t, idx);
    if (r > 0) rares.push([idx, r]);
  });
  const favParsed = tryParseFavoriteSpot(state.FavoriteWalkSpot);
  const favoriteSpot = favParsed.ok ? favParsed.normalized : null;
  const days = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, trees]) => ({ date, trees }));
  return {
    kind: 'atlas', revision, statsVersion, total: state.Work.Trees.length, today,english:state.InterfaceLanguage==='en',
    mode, season: state.GroveSeason || 0, light: state.GroveLight || 0, soft: !!state.ReduceMotion,
    sound: !!state.WalkSound, level: state.WalkVolume ? state.WalkVolume - 1 : 32,
    preset: state.SoundPreset || 0, mixes: state.SoundMixes || null,
    first: !!state.WalkFirstPerson, wings: !!state.GoldenTrail,
    trailStyle: state.WingTrailStyle || 0, bestSkips: state.BestStoneSkips || 0,
    keepsakes: state.WalkKeepsakes || [], places: state.WalkPlaces || [], waypoints: cleanWaypoints(state.WalkWaypoints),
    favoriteSpot,
    travelerStyle: loadStoredTravelerStyle(),
    flightMode: loadStoredFlightMode(),
    rares, look: { hair: state.Hair || 0, skin: state.Skin || 0, outfit: state.Outfit || 0 },
    quality: normalizeWalkQuality(state.WalkQuality), names: SPECIES, categories: CATEGORIES,
    recentTotalSeconds, recentDays, days
  };
}

function kvLookup(col) {
  const m = new Map();
  if (Array.isArray(col)) {
    for (const item of col) if (item && typeof item.Key === 'string') m.set(item.Key, item.Value);
  } else if (col && typeof col === 'object') {
    for (const [k, v] of Object.entries(col)) m.set(k, v);
  }
  return m;
}

function roundSharesToMs(entries, exactTotalMs = null) {
  const raw = entries.map(([tok, ticks]) => {
    const exact = ticks / 10000;
    const floor = Math.floor(exact);
    return { tok, ticks, floor, rem: exact - floor };
  });
  if (exactTotalMs !== null) {
    let sum = raw.reduce((a, b) => a + b.floor, 0);
    let diff = exactTotalMs - sum;
    if (diff > 0) {
      const order = raw.slice().sort((a, b) => (b.rem - a.rem) || (a.tok - b.tok));
      for (let i = 0; i < diff && i < order.length; i++) order[i].floor++;
    }
  }
  return raw.map(r => [r.tok, r.floor]);
}

function getWebGroveIndex() {
  const pb = state?.ProjectBook && typeof state.ProjectBook === 'object' ? state.ProjectBook : null;
  const projectRev = pb && Number.isInteger(pb.Revision) ? pb.Revision : 0;
  const today = todayStr();
  const cacheKey = `${revision}|${projectRev}|${statsVersion}|${today}|${webLocalUnspannedDirty ? 1 : 0}|${walkSessionId}`;
  if (cachedWebGrove && cachedWebGroveKey === cacheKey) return cachedWebGrove;

  const trees = Array.isArray(state?.Work?.Trees) ? state.Work.Trees : [];
  const dm = getWorkDayMap();

  // 仅当存在 Schema===1 的 ProjectBook、存在精确 Timeline.Spans 且本地未追加无片段工时时，校验精确对齐并启用项目筛选（W02）
  const spansMap = kvLookup(state?.Work?.Timeline?.Spans);
  const legacyMap = kvLookup(state?.Work?.Timeline?.Legacy);
  const canTryExact = !webLocalUnspannedDirty && pb && !pb.Flags?.HideProjectEntry && pb.Schema === 1 && spansMap.size > 0;

  let exactResult = null;
  if (canTryExact) {
    try {
      const spanToSess = kvLookup(pb.SpanToSession);
      const sessToProj = kvLookup(pb.SessionToProject);
      const legToProj = kvLookup(pb.LegacyTaskToProject);
      const overlapChoices = kvLookup(pb.OverlapChoices);
      const projects = Array.isArray(pb.Projects) ? pb.Projects : [];
      const projById = new Map();
      const tokenByProjId = new Map();
      const labels = [];
      let nextTok = 1;
      for (const p of projects) {
        if (!p || typeof p.Id !== 'string' || !p.Id) continue;
        projById.set(p.Id, p);
        const tok = nextTok++;
        tokenByProjId.set(p.Id, tok);
        labels.push({
          token: tok,
          id: p.Id,
          name: String(p.Name || `项目 ${tok}`),
          color: Number.isInteger(p.ColorIndex) ? p.ColorIndex : (tok - 1) % 8,
          symbol: Number.isInteger(p.SymbolIndex) ? p.SymbolIndex : (tok - 1) % 8,
          archived: !!p.Archived
        });
      }
      const resolveProjToken = pid => {
        if (!pid) return 0;
        if (pid === '?') return -1;
        return tokenByProjId.has(pid) ? tokenByProjId.get(pid) : -1;
      };
      const projForSpan = sp => {
        const sid = spanToSess.get(sp.Id);
        if (sid && sessToProj.has(sid)) return resolveProjToken(sessToProj.get(sid));
        if (sp.TaskId && legToProj.has(sp.TaskId)) return resolveProjToken(legToProj.get(sp.TaskId));
        return 0;
      };

      const TREE_TICKS = TREE_SECONDS * TICKS_PER_SEC;
      let totalTicks = 0;
      let carry = new Map();
      const projTrees = [];
      const dayWorkMap = new Map(); // day -> Map(tok -> ticks)
      const addMap = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
      const addDayWork = (day, tok, ticks) => {
        if (!dayWorkMap.has(day)) dayWorkMap.set(day, new Map());
        addMap(dayWorkMap.get(day), tok, ticks);
      };

      // Legacy days
      for (const day of [...legacyMap.keys()].sort()) {
        const leg = legacyMap.get(day);
        if (!leg) continue;
        const workSum = Array.isArray(leg.Work) ? leg.Work.reduce((a, b) => a + (Number(b) > 0 ? Number(b) : 0), 0) : 0;
        const legTrees = Array.isArray(leg.Trees) ? leg.Trees : [];
        if (workSum > 0) addDayWork(day, -1, workSum);
        for (let i = 0; i < legTrees.length; i++) {
          const t = legTrees[i];
          projTrees.push({ day: t?.Day || day, flags: 2, shares: [[-1, TREE_TICKS]] });
        }
        totalTicks += workSum;
        const carryLeg = totalTicks % TREE_TICKS;
        carry = new Map();
        if (carryLeg > 0) carry.set(-1, carryLeg);
      }

      // Sweep exact spans (compensate float64 128-tick ULP when JSON-transported 18-digit .NET ticks sit on ms boundaries)
      const snapTick = v => {
        const ms = Math.round(v / 10000) * 10000;
        return Math.abs(v - ms) <= 256 ? ms : v;
      };
      const validSpans = [...spansMap.values()]
        .filter(s => s && isValidDayKey(s.Day) && Number.isFinite(s.Start) && Number.isFinite(s.End) && s.End > s.Start)
        .map(s => ({ ...s, Start: snapTick(s.Start), End: snapTick(s.End) }))
        .filter(s => s.End > s.Start);
      const pts = [...new Set(validSpans.flatMap(s => [s.Start, s.End]))].sort((a, b) => a - b);
      for (let i = 1; i < pts.length; i++) {
        const lo = pts[i - 1], hi = pts[i];
        const live = validSpans.filter(s => s.Start <= lo && s.End >= hi);
        if (!live.length) continue;
        live.sort((a, b) => (a.Category < 0 ? 1 : 0) - (b.Category < 0 ? 1 : 0) || a.Start - b.Start || String(a.Id).localeCompare(String(b.Id)));
        let winner = live[0];
        if (winner.Category < 0) continue; // rest
        let hasProjConflict = false;
        const workLive = live.filter(s => s.Category >= 0);
        if (workLive.length > 1) {
          const p0 = projForSpan(workLive[0]);
          const diff = workLive.find(s => projForSpan(s) !== p0);
          if (diff) {
            const cKey = workLive[0].Id < diff.Id ? `${workLive[0].Id}|${diff.Id}` : `${diff.Id}|${workLive[0].Id}`;
            const chosenId = overlapChoices.get(cKey);
            if (chosenId) {
              const found = workLive.find(s => s.Id === chosenId);
              if (found) winner = found;
            } else {
              hasProjConflict = true;
            }
          }
        }
        const tok = projForSpan(winner);
        const dticks = hi - lo;
        addDayWork(winner.Day, tok, dticks);
        let left = dticks;
        while (left > 0) {
          const need = TREE_TICKS - (totalTicks % TREE_TICKS);
          const chunk = Math.min(left, need);
          addMap(carry, tok, chunk);
          left -= chunk;
          totalTicks += chunk;
          if (totalTicks % TREE_TICKS === 0) {
            const entries = [...carry.entries()].filter(([, v]) => v > 0);
            const knownCount = entries.filter(([k]) => k > 0).length;
            const hasUnknown = entries.some(([k]) => k < 0);
            const flags = (knownCount >= 2 ? 1 : 0) | (hasUnknown ? 2 : 0) | (hasProjConflict ? 4 : 0);
            const treeDay = winner.EndDay && winner.End === hi && winner.EndDay !== winner.Day ? winner.EndDay : winner.Day;
            projTrees.push({ day: treeDay, flags, shares: entries });
            carry = new Map();
          }
        }
      }

      // 严格核对投影树数与逐树日期，不对齐绝不伪造！
      const aligned = projTrees.length === trees.length && projTrees.every((pt, idx) => pt.day === (trees[idx]?.Day || today));
      if (aligned) {
        const daySet = new Set([...dayWorkMap.keys(), ...projTrees.map(t => t.day)]);
        const days = [...daySet].filter(isValidDayKey).sort();
        const dayIdxMap = new Map(days.map((d, i) => [d, i]));
        const rows = [];
        const shares = [];
        for (let i = 0; i < projTrees.length; i++) {
          const pt = projTrees[i];
          const di = dayIdxMap.get(pt.day) ?? 0;
          rows.push([i, di, pt.flags]);
          for (const [tok, ms] of roundSharesToMs(pt.shares, TREE_SECONDS * 1000)) {
            shares.push([i, tok, ms]);
          }
        }
        const dayWork = [];
        for (let di = 0; di < days.length; di++) {
          const dw = dayWorkMap.get(days[di]);
          if (!dw) continue;
          for (const [tok, ticks] of [...dw.entries()].sort((a, b) => a[0] - b[0])) {
            if (ticks <= 0) continue;
            dayWork.push([di, tok, Math.floor(ticks / 10000)]);
          }
        }
        const carryTicksTotal = [...carry.values()].reduce((a, b) => a + b, 0);
        const carryMs = Math.floor(carryTicksTotal / 10000);
        const carryShares = roundSharesToMs([...carry.entries()].filter(([, v]) => v > 0), carryMs);
        exactResult = {
          canFilter: true,
          projectRev,
          days,
          rows,
          shares,
          dayWork,
          asOfDay: today,
          carryMs,
          carryShares,
          labels,
          tokenByProjId
        };
      }
    } catch {
      exactResult = null;
    }
  }

  if (exactResult) {
    cachedWebGrove = exactResult;
    cachedWebGroveKey = cacheKey;
    return exactResult;
  }

  // 降级：无精确片段时明确关闭项目筛选，仅提供按日树龄与时光回看
  const daySet = new Set();
  for (const [d, arr] of dm.entries()) {
    const sum = Array.isArray(arr) ? arr.reduce((a, b) => a + (Number(b) > 0 ? Number(b) : 0), 0) : 0;
    if (sum > 0 && isValidDayKey(d)) daySet.add(d);
  }
  for (const t of trees) {
    const d = t?.Day || today;
    if (isValidDayKey(d)) daySet.add(d);
  }
  const days = [...daySet].sort();
  const dayIdxMap = new Map(days.map((d, i) => [d, i]));
  const rows = trees.map((t, idx) => [idx, dayIdxMap.get(t?.Day || today) ?? 0, 0]);
  const dayWork = [];
  for (let di = 0; di < days.length; di++) {
    const arr = dm.get(days[di]);
    const ticks = Array.isArray(arr) ? arr.reduce((a, b) => a + (Number(b) > 0 ? Number(b) : 0), 0) : 0;
    if (ticks > 0) dayWork.push([di, 0, Math.floor(ticks / 10000)]);
  }
  const fallback = {
    canFilter: false,
    projectRev: 0,
    days,
    rows,
    shares: [],
    dayWork,
    asOfDay: today,
    carryMs: Math.max(0, Math.min(TREE_SECONDS * 1000 - 1, Math.round(timer.treeCarrySec * 1000))),
    carryShares: [],
    labels: [],
    tokenByProjId: new Map()
  };
  cachedWebGrove = fallback;
  cachedWebGroveKey = cacheKey;
  return fallback;
}

// web 版只对有达标时间和工作来源的记录做精确定位。数组下标只在当前 atlas 有效。
// 将引用留在数据目录，避开离线服务重启后端口可能改变的问题。
function resolveTreeMemory() {
  const pin = state.TreePin;
  if (!pin || !isValidDayKey(pin.Day)) return null;
  const trees = state.Work.Trees;
  let dayFound = false, match = -1, count = 0, atTime = 0;
  for (let i=0;i<trees.length;i++) {
    const t=trees[i];
    if (!t || t.Day!==pin.Day) continue;
    dayFound=true;
    if (!pin.Boundary || t.PlantedUtc!==pin.Boundary) continue;
    atTime++;
    if (!pin.Source || t.TaskId!==pin.Source) continue;
    match=i; count++;
  }
  const exact=count===1;
  return {treeIndex:exact?match:-1,day:pin.Day,match:!dayFound?'missing':exact?'exact':atTime?'ambiguous':'day'};
}

function latestTreeRound() {
  const trees=state.Work.Trees, sid=state.TreeRoundSession;
  const carryMs=Math.max(0,Math.min(1499999,Math.round(timer.treeCarrySec*1000)));
  const workMs=Number(state.TreeRoundMs);
  if (!sid || !Number.isSafeInteger(workMs) || workMs<=0) {
    if (!trees.length && !carryMs) return null;
    const idx=trees.length-1;
    return {treeIndex:idx,day:idx<0?'':trees[idx].Day,count:idx<0?0:1,treeIds:[],firstIndex:-1,workMs:0,carryMs,exactRound:false};
  }
  let firstIndex=-1,treeIndex=-1,count=0;
  const treeIds=[];
  for (let i=0;i<trees.length;i++) {
    if (trees[i]?.TaskId!==sid)continue;
    if (firstIndex<0)firstIndex=i;
    treeIndex=i;count++;
    treeIds.push(i);
  }
  return {treeIndex,day:treeIndex<0?todayStr():trees[treeIndex].Day,count,firstIndex,treeIds:treeIds.slice(-128),workMs,carryMs,exactRound:true};
}

function sendTreeMemory(action='sync',ok=true,message='') {
  if (walkReady) postToWalk({kind:'tree-memory',session:walkSessionId,revision,action,ok,message,
    remembered:resolveTreeMemory(),latest:latestTreeRound()});
}

let writingPin=false;
async function rememberWalkTree(parts) {
  const op=parts[3], sess=parseIntStrict(parts[1],false), rev=parseIntStrict(parts[2],false);
  if (!walkReady || sess!==walkSessionId || rev!==revision) {
    sendTreeMemory(op,false,'林地已更新，请重新选择这棵树。');return;
  }
  if (op==='sync' && parts.length===4) {sendTreeMemory();return;}
  if (writingPin) {sendTreeMemory(op,false,'正在保存，请稍后再试。');return;}
  let next=null;
  if (op==='set' && parts.length===5) {
    const idx=parseIntStrict(parts[4],false), tree=idx===null?null:state.Work.Trees[idx];
    if (!tree || !isValidDayKey(tree.Day)) {sendTreeMemory(op,false,'找不到这棵树。');return;}
    const source=typeof tree.TaskId==='string' && tree.TaskId.length<=128 && tree.PlantedUtc>0 ? tree.TaskId : '';
    next={Day:tree.Day,Boundary:source?tree.PlantedUtc:0,Source:source};
  } else if(op!=='clear'||parts.length!==4) {sendTreeMemory(op,false,'无效的书签操作。');return;}
  const target=state, old=state.TreePin;
  target.TreePin=next;
  writingPin=true;
  try {
    if(saveTimer)await saveNow();
    const res=await api('/api/community/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:target,diary})});
    if (!res.ok || !(await res.json()).ok) throw Error('write');
    if (target===state) sendTreeMemory(op,true,!next?'已移除树木书签。':next.Source?'已在本机记住这棵树。':'旧记录缺少精确时段，已记下这一天。');
  } catch {
    if (target===state) {target.TreePin=old;sendTreeMemory(op,false,'未能写入本机，已保留原书签。');}
  } finally {writingPin=false;}
}

function sendWalkGroveMeta() {
  if (!walkReady) return;
  const g = getWebGroveIndex();
  postToWalk({
    kind: 'grove-meta',
    schema: 1,
    revision,
    projectRev: g.projectRev,
    session: walkSessionId,
    canFilter: g.canFilter,
    canReplay: true,
    canGrowth: true,
    sample: false,
    treeCount: state.Work.Trees.length,
    projectCount: g.labels.length,
    asOfDay: g.asOfDay,
    carryMs: g.carryMs,
    featureFlags: DEFAULT_V129_FLAGS
  });
  sendTreeMemory();
}

function syncWalkAtlas() {
  cachedWebGrove = null;
  if (walkReady) {
    postToWalk(buildAtlasPayload('free'));
    sendWalkGroveMeta();
  }
}

function sendWalkClock(expired = false, sessionOverride = null) {
  const active = timer.running || timer.paused;
  const isRest = (timer.isBreak && active) || expired;
  const label = timer.paused ? '已暂停' : timer.isBreak ? (timer.isLongBreak ? '长休息中' : '休息中') : timer.isDelay ? '延后休息中' : (timer.mode === 'stopwatch' ? '秒表' : '专注中');
  clockSeq++;
  const remMs = expired ? 0 : Math.max(0, Math.round(timer.remainingSec * 1000));
  const durMs = Math.max(0, Math.round(timer.durationSec * 1000));
  postToWalk({
    kind: 'clock', timer: label, rest: isRest, paused: timer.paused,
    today: todayStr(),
    time: active ? (timer.mode === 'stopwatch' && !timer.isBreak && !timer.isDelay ? fmtClock(timer.elapsedSec) : fmtClock(timer.remainingSec)) : '',
    progress: timer.treeCarrySec / TREE_SECONDS,
    remainingMs: remMs,
    durationMs: durMs,
    restSession: sessionOverride !== null ? sessionOverride : (isRest ? restSessionId : 0),
    clockSeq,
    surface: isRest ? activeBreakSurface : 'plain',
    expired: !!expired
  });
}

window.addEventListener('message', function handleWalkMessage(ev) {
  if (applying || ev.origin !== window.location.origin || (ev.source!==undefined && ev.source!==$('walkFrame').contentWindow) || !ev.data?.__forestimeWalk) return;
  const raw = String(ev.data.msg || '');
  if (!raw || raw.length > 240) return;
  const rawParts = raw.split('|');
  const { body: parts, reqId } = peelReqId(rawParts);
  const reqPart = reqId ? { reqId } : {};
  const cmd = parts[0];

  if(homeWrite && ['leisure','read','pet','home','study'].includes(cmd)){
    homeWrite.then(()=>handleWalkMessage(ev));
    return;
  }

  if (cmd === 'ready') {
    walkReady = true;
    walkSessionId++;
    cachedWebGrove = null;
    const startMode = pendingWalkBeginMode || 'free';
    pendingWalkBeginMode = null;
    postToWalk(buildAtlasPayload(startMode));
    sendWalkGroveMeta();
    sendWalkHomeState(0, null);
    sendWalkCompanionState(0);
    sendWalkReadingState(0);
    sendWalkLeisureState(0);
    sendWalkClock();
    return;
  }
  if (cmd === 'remember') {
    if (ev.source !== $('walkFrame')?.contentWindow) return;
    void rememberWalkTree(parts);
    return;
  }
  if (cmd === 'leisure' && parts.length >= 5) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const seq = parseIntStrict(parts[3], false);
    const op = parts[4];
    if (sess === null || rev === null || seq === null || sess !== walkSessionId) return;
    if (op === 'sync') { sendWalkLeisureState(seq); return; }
    const dKey = `${sess}:${rev}:${seq}`;
    if (seq > 0 && leisureDedupe.has(dKey)) {
      postToWalk({ ...leisureDedupe.get(dKey), duplicate: true });
      return;
    }
    const env = ensureWebHomeState();
    const lp = ensureWebLeisurePrefs(env);
    const today = todayStr();
    const sendLeisureAck = (ok, code, message, entryAdded = false) => {
      const curLp = ensureWebLeisurePrefs(ensureWebHomeState());
      const guide = curLp.fieldGuide.slice();
      const ack = {
        kind: 'leisure-ack', schema: 1, session: sess, rev: curLp.revision || 0, seq, op,
        ok, duplicate: false, readOnly: homeReadOnly, entryAdded: !!entryAdded,
        code: code || '', message: message || '',
        prefs: buildWebLeisurePrefsPayload(curLp), fieldGuide: guide, fieldGuideCount: guide.length, todayDateKey: today
      };
      postToWalk(ack);
      return ack;
    };
    if (homeReadOnly || isWebHomeReadOnly(env)) {
      sendLeisureAck(false, 'readonly-schema', '活动扩展数据处于高版本只读保护。');
      return;
    }
    if ((op === 'prefs' || op === 'reset') && rev !== (lp.revision || 0)) {
      sendLeisureAck(false, 'stale-rev', '轻度活动设置已更新，请以最新状态为准。');
      return;
    }
    const prevEnv = JSON.parse(JSON.stringify(env));
    let entryAdded = false, msgText = '已保存活动设置。';
    if (op === 'prefs') {
      if (parts.length !== 12 ||
          (parts[5] !== '0' && parts[5] !== '1') || (parts[6] !== '0' && parts[6] !== '1') ||
          (parts[7] !== '0' && parts[7] !== '1') || (parts[8] !== '0' && parts[8] !== '1') ||
          !LEISURE_ANGLING_MODES.includes(parts[9]) || !LEISURE_BOAT_ROUTES.includes(parts[10]) || !LEISURE_BIKE_ROUTES.includes(parts[11])) {
        sendLeisureAck(false, 'invalid-prefs', '无效的活动偏好参数。'); return;
      }
      lp.enabled = parts[5] === '1';
      lp.reducedMotion = parts[6] === '1';
      lp.autoCruiseDefault = parts[7] === '1';
      lp.soundEnabled = parts[8] === '1';
      lp.anglingMode = parts[9];
      lp.preferredBoatRoute = parts[10];
      lp.preferredBikeRoute = parts[11];
    } else if (op === 'guide') {
      if (!lp.enabled) { sendLeisureAck(false, 'leisure-disabled', '轻度活动当前已关闭。'); return; }
      if (parts.length !== 9 || !LEISURE_KINDS.includes(parts[5]) ||
          !LEISURE_ENTRY_KEYS[parts[5]].includes(parts[6]) ||
          !LEISURE_REGIONS.includes(parts[7]) || !LEISURE_SEASONS.includes(parts[8])) {
        sendLeisureAck(false, 'invalid-guide', '无效的漫游图鉴记录参数。'); return;
      }
      const ek = parts[6];
      if (lp.fieldGuide.some(g => g && g.entryKey === ek)) {
        const ack = sendLeisureAck(true, '', '', false);
        if (seq > 0) leisureDedupe.set(dKey, ack);
        return;
      }
      lp.fieldGuide.unshift({ entryKey: ek, kind: parts[5], dateKey: today, regionKey: parts[7], season: parts[8] });
      if (lp.fieldGuide.length > 256) lp.fieldGuide.length = 256;
      entryAdded = true; msgText = '已记入漫游图鉴。';
    } else if (op === 'safe') {
      if (parts.length !== 6 || !LEISURE_SAFE_SPOTS.includes(parts[5])) {
        sendLeisureAck(false, 'invalid-safe-spot', '无效的安全返回点键。'); return;
      }
      if (lp.lastSafeSpot === parts[5]) {
        const ack = sendLeisureAck(true, '', '', false);
        if (seq > 0) leisureDedupe.set(dKey, ack);
        return;
      }
      lp.lastSafeSpot = parts[5];
      lp._safeSpotRecovered = false;
      msgText = '已记录最近安全落点。';
    } else if (op === 'reset') {
      lp.enabled = true;
      lp.reducedMotion = false;
      lp.autoCruiseDefault = false;
      lp.preferredBoatRoute = 'shore-loop';
      lp.preferredBikeRoute = 'cabin-bamboo-lake';
      lp.anglingMode = 'watch';
      lp.soundEnabled = true;
      lp.lastSafeSpot = 'cabin-porch';
      lp._safeSpotRecovered = false;
      msgText = '已恢复轻度活动默认设置。';
    } else {
      sendLeisureAck(false, 'invalid-cmd', '不支持的轻度活动命令。'); return;
    }
    lp.revision = (lp.revision || 0) + 1;
    lp.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
    env.revision = (env.revision || 0) + 1;
    env.updatedUtcTicks = lp.updatedUtcTicks;
    persistHomeStateServer(env).then(res => {
      if (!res.ok) {
        homeState = prevEnv;
        if (res.readOnly) homeReadOnly = true;
        sendLeisureAck(false, res.readOnly ? 'readonly-schema' : 'write-failed', res.message || '未能保存轻度活动设置。');
        return;
      }
      hasHomeState = true;
      const ack = sendLeisureAck(true, '', msgText, entryAdded);
      if (seq > 0) leisureDedupe.set(dKey, ack);
    });
    return;
  }
  if (cmd === 'read' && parts.length >= 5) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const seq = parseIntStrict(parts[3], false);
    const op = parts[4];
    if (sess === null || rev === null || seq === null || sess !== walkSessionId) return;
    if (op === 'sync') { sendWalkReadingState(seq); return; }
    const dKey = `${sess}:${rev}:${seq}`;
    if (seq > 0 && readingDedupe.has(dKey)) {
      postToWalk({ ...readingDedupe.get(dKey), duplicate: true });
      return;
    }
    const env = ensureWebHomeState();
    const rs = ensureWebReadingState(env);
    const sendReadAck = (ok, code, message, updatedCardKey = '', undoneCardKey = '') => {
      const cur = resolveWebReading(ensureWebHomeState());
      const card = updatedCardKey ? (cur.cards.find(c => c.cardKey === updatedCardKey) || null) : null;
      const ack = {
        kind: 'reading-ack', schema: 1, session: sess, rev: cur.rs.revision || 0, seq, op,
        ok, duplicate: false, readOnly: homeReadOnly, pendingNative: op === 'open-editor' && ok,
        code: code || '', message: message || '', undoneCardKey: undoneCardKey || '',
        prefs: { ...cur.rs.prefs }, dailySummary: cur.dailySummary,
        canUndo: cur.rs.undoStack.length > 0 && !homeReadOnly,
        dueCardKeys: cur.dueCardKeys, todayQueueCardKeys: cur.todayQueueCardKeys, updatedCard: card
      };
      postToWalk(ack);
      return ack;
    };
    if (op === 'open-editor') {
      toast('离线网页版支持静览与复习记录，完整座右铭分组编辑请在 Windows 桌面端打开');
      sendReadAck(true, '', '离线网页版暂不支持弹出桌面编辑器。');
      return;
    }
    if (homeReadOnly || isWebHomeReadOnly(env)) {
      sendReadAck(false, 'readonly-schema', '书院扩展数据处于高版本只读保护。');
      return;
    }
    if (rev !== (rs.revision || 0)) {
      sendReadAck(false, 'stale-rev', '书院阅读状态已更新，请以最新状态为准。');
      return;
    }
    const prevEnv = JSON.parse(JSON.stringify(env));
    const curRes = resolveWebReading(env);
    let updatedKey = '', undoneKey = '', msgText = '已保存书院阅读记录。';
    if (op === 'select' && parts.length === 7 && READ_SURFACES.includes(parts[5])) {
      const card = curRes.cards.find(c => c.cardKey === parts[6]);
      if (!card) { sendReadAck(false, 'card-not-found', '未找到对应的背诵卡片。'); return; }
      if (parts[5] === 'pavilion') rs.prefs.pavilionCursorCardKey = card.cardKey;
      else rs.prefs.academyCursorCardKey = card.cardKey;
      rs.prefs.activeGroupKey = card.groupKey;
      updatedKey = card.cardKey; msgText = '已切换当前阅读卡片。';
    } else if (op === 'group' && parts.length === 6) {
      if (!curRes.groups.some(g => g.groupKey === parts[5])) { sendReadAck(false, 'group-not-found', '未找到对应的阅读分组。'); return; }
      rs.prefs.activeGroupKey = parts[5]; msgText = '已切换阅读分组。';
    } else if (op === 'favorite' && parts.length === 7 && (parts[6] === '0' || parts[6] === '1')) {
      const card = curRes.cards.find(c => c.cardKey === parts[5]);
      if (!card) { sendReadAck(false, 'card-not-found', '未找到对应的背诵卡片。'); return; }
      const fav = parts[6] === '1';
      let rec = rs.cards.find(c => c && c.cardKey === card.cardKey);
      if (!rec) { rec = { cardKey: card.cardKey, textVersion: card.textVersion || 1, groupKey: card.groupKey, groupName: card.groupName, isBuiltin: card.isBuiltin, userEdited: card.userEdited, favorite: fav, deleted: false }; rs.cards.push(rec); }
      else rec.favorite = fav;
      updatedKey = card.cardKey; msgText = fav ? '已收藏此卡。' : '已取消收藏。';
    } else if (op === 'assess' && parts.length === 7 && READ_CHOICES.includes(parts[6])) {
      const card = curRes.cards.find(c => c.cardKey === parts[5]);
      if (!card) { sendReadAck(false, 'card-not-found', '未找到对应的背诵卡片。'); return; }
      const today = curRes.today;
      const prev = rs.reviews[card.cardKey] ? { ...rs.reviews[card.cardKey] } : null;
      rs.undoStack = [{ cardKey: card.cardKey, hadPreviousReview: !!prev, previousReview: prev, appliedChoice: parts[6], appliedDateKey: today }];
      const ivs = rs.prefs.intervalsDays || [1,3,7,14];
      let nextInterval = ivs[0], nextDue = addDaysYmd(today, 1), inAgain = false;
      if (parts[6] === 'remembered') {
        const prevIv = prev ? (prev.intervalDays || 0) : 0;
        nextInterval = (prev && prev.lastChoice === 'remembered' && prevIv > 0) ? (ivs.find(d => d > prevIv) || ivs[ivs.length - 1]) : ivs[0];
        nextDue = addDaysYmd(today, nextInterval);
        msgText = `已记下自评，建议 ${nextDue} 再回看。`;
      } else if (parts[6] === 'again-today') {
        nextInterval = 0; nextDue = today; inAgain = true; msgText = '已留在本次列表，稍后再看。';
      } else {
        msgText = `已安排明天（${nextDue}）再看。`;
      }
      rs.reviews[card.cardKey] = { lastReviewedDateKey: today, nextDueDateKey: nextDue, intervalDays: nextInterval, reviewCount: (prev ? (prev.reviewCount || 0) : 0) + 1, lastChoice: parts[6], inSessionAgain: inAgain };
      rs.prefs.academyCursorCardKey = card.cardKey; rs.prefs.activeGroupKey = card.groupKey;
      updatedKey = card.cardKey;
    } else if (op === 'undo' && parts.length === 5) {
      if (!rs.undoStack.length) { sendReadAck(false, 'nothing-to-undo', '当前没有可撤回的自评记录。'); return; }
      const top = rs.undoStack.pop();
      undoneKey = top.cardKey || '';
      if (!top.hadPreviousReview || !top.previousReview) delete rs.reviews[undoneKey];
      else rs.reviews[undoneKey] = top.previousReview;
      updatedKey = undoneKey; msgText = '已撤回上次自评。';
    } else if (op === 'continue-mini' && parts.length === 6) {
      const card = curRes.cards.find(c => c.cardKey === parts[5]);
      if (!card) { sendReadAck(false, 'card-not-found', '未找到对应的背诵卡片。'); return; }
      rs.prefs.miniCursorCardKey = card.cardKey;
      updatedKey = card.cardKey; msgText = '已在计时页定位此卡（未改动计时任务与播放设置）。';
    } else if (op === 'prefs' && parts.length === 8 && (parts[5] === '0' || parts[5] === '1') && (parts[6] === '0' || parts[6] === '1')) {
      const cap = parseIntStrict(parts[7], false);
      if (cap === null || cap < 1 || cap > 50) { sendReadAck(false, 'invalid-cap', '每日复习上限须在 1 至 50 之间。'); return; }
      rs.prefs.shanshuiStyleEnabled = parts[5] === '1'; rs.prefs.dailyLimitEnabled = parts[6] === '1'; rs.prefs.dailyCap = cap;
      msgText = '已保存山水与复习偏好。';
    } else {
      sendReadAck(false, 'invalid-cmd', '不支持的书院阅读命令。'); return;
    }
    rs.revision = (rs.revision || 0) + 1;
    rs.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
    env.revision = (env.revision || 0) + 1;
    env.updatedUtcTicks = rs.updatedUtcTicks;
    persistHomeStateServer(env).then(res => {
      if (!res.ok) {
        homeState = prevEnv;
        if (res.readOnly) homeReadOnly = true;
        sendReadAck(false, res.readOnly ? 'readonly-schema' : 'write-failed', res.message || '未能保存书院阅读记录。');
        return;
      }
      hasHomeState = true;
      if (op === 'continue-mini') syncTimerReading(true);
      const ack = sendReadAck(true, '', msgText, updatedKey, undoneKey);
      if (seq > 0) readingDedupe.set(dKey, ack);
    });
    return;
  }
  if (cmd === 'pet' && parts.length >= 5) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const seq = parseIntStrict(parts[3], false);
    const op = parts[4];
    if (sess === null || rev === null || seq === null || sess !== walkSessionId) return;
    if (op === 'sync') { sendWalkCompanionState(seq); return; }
    const env = ensureWebHomeState();
    const cp = ensureWebCompanionPrefs(env);
    const today = todayStr();
    const sendPetAck = (ok, code, message, extra = {}) => {
      const curCp = ensureWebCompanionPrefs(ensureWebHomeState());
      const notes = curCp.natureNotes.slice();
      const observedToday = notes.filter(n => n && n.dateKey === today).map(n => n.speciesKey);
      const ack = {
        kind: 'companion-ack', schema: 1, session: sess, rev: curCp.revision || 0, seq, op,
        ok, duplicate: false, readOnly: homeReadOnly, pendingNative: false, noteAdded: false,
        code: code || '', message: message || '',
        prefs: buildWebCompanionPrefsPayload(curCp), natureNotes: notes, todayDateKey: today, observedToday,
        ...extra
      };
      postToWalk(ack);
      return ack;
    };
    if (op === 'call') {
      const p = buildWebCompanionPrefsPayload(cp);
      if (p.enabledEffective) sendPetAck(true, '', '已呼唤伙伴来到身边。');
      else sendPetAck(false, 'companion-inactive', '伙伴当前未启用或处于安静模式。');
      return;
    }
    const dKey = `${sess}:${rev}:${seq}`;
    if (seq > 0 && petDedupe.has(dKey)) {
      postToWalk({ ...petDedupe.get(dKey), duplicate: true });
      return;
    }
    if (homeReadOnly || isWebHomeReadOnly(env)) {
      sendPetAck(false, 'readonly-schema', '伙伴扩展数据处于高版本只读保护。');
      return;
    }
    if (op !== 'note' && rev !== (cp.revision || 0)) {
      sendPetAck(false, 'stale-rev', '伙伴偏好已更新，请以最新状态为准。');
      return;
    }
    const prevEnv = JSON.parse(JSON.stringify(env));
    let noteAdded = false;
    if (op === 'mode') {
      if (parts.length !== 6 || !PET_MODES.includes(parts[5])) { sendPetAck(false, 'invalid-mode', '无效的陪伴模式。'); return; }
      cp.mode = parts[5];
    } else if (op === 'quiet') {
      if (parts.length !== 6 || (parts[5] !== '0' && parts[5] !== '1')) { sendPetAck(false, 'invalid-quiet', '无效的安静模式参数。'); return; }
      cp.quietMode = parts[5] === '1';
    } else if (op === 'prefs') {
      if (parts.length !== 9 || (parts[5] !== '0' && parts[5] !== '1') || (parts[6] !== '0' && parts[6] !== '1') ||
          !PET_WILDLIFE_MODES.includes(parts[7]) || !PET_APPEARANCES.includes(parts[8])) {
        sendPetAck(false, 'invalid-prefs', '无效的伙伴偏好参数。'); return;
      }
      cp.enabled = parts[5] === '1';
      cp.soundEnabled = parts[6] === '1';
      cp.wildlifeMode = parts[7];
      cp.appearance = parts[8];
    } else if (op === 'nickname') {
      let rawNick = parts.length >= 6 ? parts.slice(5).join('|') : null;
      if (rawNick === null) {
        const entered = typeof window.prompt === 'function' ? window.prompt('给林间橘猫起个昵称（最多 24 字，留空可清除）：', cp.nickname || '') : null;
        if (entered === null) { sendPetAck(false, 'cancelled', '已取消修改昵称。'); return; }
        rawNick = entered;
      }
      if (rawNick.trim().length > 24) { sendPetAck(false, 'invalid-nickname', '昵称最多 24 个字符。'); return; }
      cp.nickname = cleanWebTextNoCtrl(rawNick, 24);
    } else if (op === 'note') {
      if (parts.length < 9 || !PET_OBS_SPECIES.includes(parts[5]) || !PET_OBS_REGIONS.includes(parts[6]) ||
          !PET_OBS_WEATHERS.includes(parts[7]) || !PET_OBS_TIMES.includes(parts[8])) {
        sendPetAck(false, 'invalid-note', '自然笔记参数无效。'); return;
      }
      const sp = parts[5];
      if (cp.natureNotes.some(n => n && n.dateKey === today && n.speciesKey === sp)) {
        const ack = sendPetAck(true, '', '', { noteAdded: false });
        if (seq > 0) petDedupe.set(dKey, ack);
        return;
      }
      const noteText = parts.length >= 10 ? cleanWebTextNoCtrl(parts.slice(9).join('|'), 60) : '';
      if (cp.natureNotes.length >= 4096) cp.natureNotes.shift();
      cp.natureNotes.push({ dateKey: today, speciesKey: sp, regionKey: parts[6], weather: parts[7], timeOfDay: parts[8], note: noteText });
      noteAdded = true;
    } else {
      sendPetAck(false, 'invalid-cmd', '不支持的伙伴命令。'); return;
    }
    cp.revision = (cp.revision || 0) + 1;
    cp.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
    env.revision = (env.revision || 0) + 1;
    env.updatedUtcTicks = cp.updatedUtcTicks;
    persistHomeStateServer(env).then(res => {
      if (!res.ok) {
        homeState = prevEnv;
        if (res.readOnly) homeReadOnly = true;
        sendPetAck(false, res.readOnly ? 'readonly-schema' : 'write-failed', res.message || '未能保存伙伴设置。');
        return;
      }
      hasHomeState = true;
      const ack = sendPetAck(true, '', op === 'quiet' ? (cp.quietMode ? '已开启安静模式。' : '已恢复伙伴陪伴。') : '已保存伙伴设置。', { noteAdded });
      if (seq > 0) petDedupe.set(dKey, ack);
    });
    return;
  }
  if (cmd === 'home' && parts.length >= 5) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const seq = parseIntStrict(parts[3], false);
    const op = parts[4];
    if (sess === null || rev === null || seq === null || sess !== walkSessionId) return;
    if (op === 'sync') { sendWalkHomeState(seq, null); return; }
    const dKey = `${sess}:${rev}:${seq}`;
    if (seq > 0 && homeDedupe.has(dKey)) {
      postToWalk({ ...homeDedupe.get(dKey), duplicate: true });
      return;
    }
    const env = ensureWebHomeState();
    const curLayout = buildWebLayoutPayload(env);
    if (homeReadOnly || isWebHomeReadOnly(env)) {
      postToWalk({ kind: 'home-ack', schema: 1, session: sess, rev: curLayout.revision, seq, op, ok: false, code: 'readonly-schema', message: '书房扩展数据处于高版本只读保护。', duplicate: false, readOnly: true, layout: curLayout });
      return;
    }
    if (rev !== curLayout.revision) {
      postToWalk({ kind: 'home-ack', schema: 1, session: sess, rev: curLayout.revision, seq, op, ok: false, code: 'stale-rev', message: '书房布置已更新，请以最新状态为准。', duplicate: false, readOnly: false, layout: curLayout });
      return;
    }
    const prevEnv = JSON.parse(JSON.stringify(env));
    const hl = env.homeLayout;
    if (!hl.slots || typeof hl.slots !== 'object') hl.slots = { ...HOME_RECOMMENDED['morning-oak'] };
    let errCode = '', errMsg = '';
    if (op === 'apply') {
      const theme = parts[5] || '';
      if (theme && !HOME_THEMES.includes(theme)) { errCode = 'invalid-theme'; errMsg = '未识别的书房风格键。'; }
      else {
        const pairs = [];
        if (parts.length >= 7 && parts[6]) {
          for (const seg of parts[6].split(',')) {
            const eq = seg.indexOf('=');
            if (eq <= 0) { errCode = 'invalid-cmd'; errMsg = '布置参数格式无效。'; break; }
            const sk = seg.slice(0, eq), ik = seg.slice(eq + 1);
            if (!Object.hasOwn(HOME_SLOTS,sk)) { errCode = 'invalid-slot'; errMsg = '未识别的布置槽位键。'; break; }
            if (!HOME_SLOTS[sk].includes(ik)) { errCode = 'invalid-item'; errMsg = '所选物件与该槽位不匹配。'; break; }
            pairs.push([sk, ik]);
          }
        }
        if (!errCode) {
          if (theme) hl.themeKey = theme;
          for (const [sk, ik] of pairs) hl.slots[sk] = ik;
          if(!studioMutation(hl,parts)){errCode='invalid-preset';errMsg='预设编号或角度无效。';}
        }
      }
    } else if (op === 'keepsake' && parts.length === 6 && (parts[5]==='none'||PET_OBS_SPECIES.includes(parts[5]))) {
      hl.displaySpecies = parts[5]==='none'?'':parts[5];
    } else if (op === 'slot' && parts.length === 7) {
      const sk = parts[5], ik = parts[6];
      if (!Object.hasOwn(HOME_SLOTS,sk)) { errCode = 'invalid-slot'; errMsg = '未识别的布置槽位键。'; }
      else if (!HOME_SLOTS[sk].includes(ik)) { errCode = 'invalid-item'; errMsg = '所选物件与该槽位不匹配。'; }
      else hl.slots[sk] = ik;
    } else if (op === 'reset') {
      const target = parts[5] || 'morning-oak';
      if (!HOME_THEMES.includes(target)) { errCode = 'invalid-theme'; errMsg = '未识别的书房风格键。'; }
      else { hl.themeKey = target; hl.deskLeftDeg=hl.deskRightDeg=0; Object.assign(hl.slots, HOME_RECOMMENDED[target]); }
    } else {
      errCode = 'invalid-cmd'; errMsg = '不支持的书房命令。';
    }
    if (errCode) {
      homeState = prevEnv;
      postToWalk({ kind: 'home-ack', schema: 1, session: sess, rev: curLayout.revision, seq, op, ok: false, code: errCode, message: errMsg, duplicate: false, readOnly: false, layout: curLayout });
      return;
    }
    hl.revision = (hl.revision || 0) + 1;
    hl.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
    env.revision = (env.revision || 0) + 1;
    env.updatedUtcTicks = hl.updatedUtcTicks;
    persistHomeStateServer(env).then(res => {
      if (!res.ok) {
        homeState = prevEnv;
        if (res.readOnly) homeReadOnly = true;
        const rbLayout = buildWebLayoutPayload(prevEnv);
        postToWalk({ kind: 'home-ack', schema: 1, session: sess, rev: rbLayout.revision, seq, op, ok: false, code: res.readOnly ? 'readonly-schema' : 'write-failed', message: res.message || '未能保存书房布置，已恢复原位。', duplicate: false, readOnly: !!res.readOnly, layout: rbLayout });
        return;
      }
      hasHomeState = true;
      const nextLayout = buildWebLayoutPayload(env);
      const ack = { kind: 'home-ack', schema: 1, session: sess, rev: nextLayout.revision, seq, op, ok: true, code: '', message: op === 'reset' ? '已恢复推荐书房布置。' : '已保存书房布置。', duplicate: false, readOnly: false, layout: nextLayout };
      if (seq > 0) homeDedupe.set(dKey, ack);
      postToWalk(ack);
    });
    return;
  }
  if (cmd === 'study' && parts.length >= 4) {
    const sess = parseIntStrict(parts[1], false);
    const seq = parseIntStrict(parts[2], false);
    const op = parts[3];
    if (sess === null || seq === null || sess !== walkSessionId) return;
    const sendStudyAck = (ok, code, message, extra = {}) => {
      const env = ensureWebHomeState();
      postToWalk({
        kind: 'study-ack', schema: 1, session: sess, rev: env.homeLayout?.revision || 0, seq, op, ok, code, message,
        milestones: resolveWebMilestones(env), canUndoMilestone: Array.isArray(homeUndoItems) && !homeReadOnly,
        studyCard: buildWebStudyCard(), activePreset: buildWebActivePreset(),
        jumpDateKey: '', jumpProjectToken: null, ...extra
      });
    };
    if (op === 'sync') {
      const tok = parts.length >= 5 && parts[4] !== '' ? parseIntStrict(parts[4], true) : null;
      sendWalkHomeState(seq, tok);
      return;
    }
    if (op === 'sandtable') {
      const tok = parts.length >= 5 && parts[4] !== '' && parts[4] !== 'all' ? parseIntStrict(parts[4], true) : null;
      const grain = parts.length >= 6 ? parts[5] : 'auto';
      const period = parts.length >= 7 ? parts[6] : '';
      postToWalk(buildWebSandtable(sess, seq, tok, grain, period));
      return;
    }
    if (op === 'open-preset') {
      switchTab('timer');
      toast('已切换到专注计时页，可直接调整下一轮任务与时长');
      $('taskTitleInput')?.focus();
      sendStudyAck(true, '', '已打开下一轮预设。');
      return;
    }
    if (op === 'open-journal') {
      const day = parts.length >= 5 && isValidDayKey(parts[4]) ? parts[4] : todayStr();
      switchTab('diary');
      loadDiaryDay(day);
      toast(webEnglish()?'Journal · '+day:`已切换到三行日志（${day}）`);
      sendStudyAck(true, '', '已打开三行日志。');
      return;
    }
    if (op === 'photo-privacy') {
      sendStudyAck(true, '', '');
      return;
    }
    if (op === 'milestone-jump' && parts.length >= 5) {
      const env = ensureWebHomeState();
      const found = env.projectMilestones.items.find(m => m && m.id === parts[4]);
      if (!found) { sendStudyAck(false, 'not-found', '未找到对应的进度节点。'); return; }
      const resolved = resolveWebMilestones(env).find(m => m.id === found.id);
      sendStudyAck(true, '', '', { jumpDateKey: found.dateKey, jumpProjectToken: resolved ? resolved.projectToken : 0 });
      return;
    }
    if (op === 'milestone-add' || op === 'milestone-rename' || op === 'milestone-delete' || op === 'milestone-undo') {
      const env = ensureWebHomeState();
      if (homeReadOnly || isWebHomeReadOnly(env)) { sendStudyAck(false, 'readonly-schema', '书房扩展数据处于高版本只读保护。'); return; }
      const prevEnv = JSON.parse(JSON.stringify(env));
      const prevUndo = homeUndoItems ? JSON.parse(JSON.stringify(homeUndoItems)) : null;
      const items = env.projectMilestones.items;
      if (op === 'milestone-add') {
        const tok = parts.length >= 5 ? (parseIntStrict(parts[4], true) ?? 0) : 0;
        const dateKey = parts.length >= 6 && isValidDayKey(parts[5]) ? parts[5] : todayStr();
        let title = parts.length >= 7 ? parts.slice(6).join('|').trim() : '';
        if (!title) {
          const entered = typeof window.prompt === 'function' ? window.prompt('新增项目进度节点（例如：初稿 / 送审 / 返修，最多 60 字）：', '') : '';
          if (!entered || !entered.trim()) { sendStudyAck(false, 'cancelled', '已取消新增节点。'); return; }
          title = entered.trim();
        }
        if (title.length > 60) title = title.slice(0, 60);
        const g = getWebGroveIndex();
        const foundLbl = tok > 0 ? g.labels.find(l => l.token === tok) : null;
        homeUndoItems = JSON.parse(JSON.stringify(items));
        const nowTicks = Date.now() * 10000 + 621355968000000000;
        items.push({ id: Math.random().toString(16).slice(2).padEnd(16, '0') + Date.now().toString(16).padEnd(16, '0'), projectKey: foundLbl ? foundLbl.id : '', dateKey, title, createdUtcTicks: nowTicks, updatedUtcTicks: nowTicks });
      } else if (op === 'milestone-rename' && parts.length >= 5) {
        const target = items.find(m => m && m.id === parts[4]);
        if (!target) { sendStudyAck(false, 'not-found', '未找到指定进度节点。'); return; }
        let title = parts.length >= 6 ? parts.slice(5).join('|').trim() : '';
        if (!title) {
          const entered = typeof window.prompt === 'function' ? window.prompt('重命名进度节点（最多 60 字）：', target.title || '') : '';
          if (!entered || !entered.trim()) { sendStudyAck(false, 'cancelled', '已取消重命名。'); return; }
          title = entered.trim();
        }
        if (title.length > 60) title = title.slice(0, 60);
        homeUndoItems = JSON.parse(JSON.stringify(items));
        target.title = title;
        target.updatedUtcTicks = Date.now() * 10000 + 621355968000000000;
      } else if (op === 'milestone-delete' && parts.length >= 5) {
        const idx = items.findIndex(m => m && m.id === parts[4]);
        if (idx < 0) { sendStudyAck(false, 'not-found', '未找到指定进度节点。'); return; }
        homeUndoItems = JSON.parse(JSON.stringify(items));
        items.splice(idx, 1);
      } else if (op === 'milestone-undo') {
        if (!Array.isArray(homeUndoItems)) { sendStudyAck(false, 'no-undo', '没有可撤销的进度节点操作。'); return; }
        env.projectMilestones.items = JSON.parse(JSON.stringify(homeUndoItems));
        homeUndoItems = null;
      }
      env.projectMilestones.revision = (env.projectMilestones.revision || 0) + 1;
      env.revision = (env.revision || 0) + 1;
      persistHomeStateServer(env).then(res => {
        if (!res.ok) {
          homeState = prevEnv;
          homeUndoItems = prevUndo;
          sendStudyAck(false, res.readOnly ? 'readonly-schema' : 'write-failed', res.message || '未能保存进度节点。');
          return;
        }
        hasHomeState = true;
        sendStudyAck(true, '', '已更新进度节点。');
      });
      return;
    }
    return;
  }
  if (cmd === 'grove' && (parts.length === 6 || parts.length === 7)) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const pRev = parseIntStrict(parts[3], false);
    const req = parseIntStrict(parts[4], false);
    const page = parseIntStrict(parts[5], false);
    if (sess === null || rev === null || pRev === null || req === null || page === null || page < 0 || page > 63) return;
    if (sess !== walkSessionId) return;
    const g = getWebGroveIndex();
    if (rev !== revision) { syncWalkAtlas(); return; }
    if (pRev !== g.projectRev) { sendWalkGroveMeta(); return; }
    const pageSize = 1000;
    const totalPages = Math.max(1, Math.ceil(g.rows.length / pageSize));
    if (page >= totalPages) return;
    const startIdx = page * pageSize;
    const endIdx = Math.min(g.rows.length, startIdx + pageSize);
    const pageRows = g.rows.slice(startIdx, endIdx);
    const pageShares = g.shares.filter(s => s[0] >= startIdx && s[0] < endIdx);
    postToWalk({
      kind: 'grove',
      schema: 1,
      revision,
      projectRev: g.projectRev,
      session: walkSessionId,
      request: req,
      canFilter: g.canFilter,
      sample: false,
      page,
      pages: totalPages,
      days: page === 0 ? g.days : [],
      rows: pageRows,
      shares: pageShares,
      dayWork: page === 0 ? g.dayWork : [],
      asOfDay: g.asOfDay,
      carryMs: g.carryMs,
      carryShares: page === 0 ? g.carryShares : [],
      midnightCarryDays: [],
      featureFlags: DEFAULT_V129_FLAGS
    });
    return;
  }
  if (cmd === 'grovelabels' && parts.length === 5) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const pRev = parseIntStrict(parts[3], false);
    const req = parseIntStrict(parts[4], false);
    if (sess !== walkSessionId || rev !== revision || req === null) return;
    const g = getWebGroveIndex();
    if (pRev !== g.projectRev) { sendWalkGroveMeta(); return; }
    postToWalk({
      kind: 'grove-labels',
      schema: 1,
      revision,
      projectRev: g.projectRev,
      session: walkSessionId,
      request: req,
      items: g.labels.map(it => ({ token: it.token, name: it.name, color: it.color, symbol: it.symbol, archived: it.archived }))
    });
    return;
  }
  if (cmd === 'grovenote' && parts.length === 7) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const pRev = parseIntStrict(parts[3], false);
    const req = parseIntStrict(parts[4], false);
    const treeIdx = parseIntStrict(parts[5], false);
    const tok = parseIntStrict(parts[6], true);
    if (sess !== walkSessionId || rev !== revision || req === null || treeIdx === null || tok === null) return;
    const g = getWebGroveIndex();
    if (pRev !== g.projectRev) { sendWalkGroveMeta(); return; }
    const tree = state.Work.Trees[treeIdx];
    const linked = (tree && tree.TaskId) ? state.Notebook.Entries.find(e => e.Id === tree.TaskId && e.Mode !== 1) : null;
    if (tok < 0 || !linked) {
      postToWalk({
        kind: 'grove-note', schema: 1, revision, projectRev: g.projectRev, session: walkSessionId, request: req,
        treeIndex: treeIdx, token: tok, available: false, items: [],
        notice: '对应的文字记录已移除或未关联文本，但工时与树木贡献仍保留。'
      });
      return;
    }
    const catIdx = linked.ReviewCategory ?? linked.StartCategory ?? linked.Category ?? 0;
    postToWalk({
      kind: 'grove-note', schema: 1, revision, projectRev: g.projectRev, session: walkSessionId, request: req,
      treeIndex: treeIdx, token: tok, available: true,
      items: [{
        title: linked.Title || linked.TaskName || '未命名任务',
        category: CATEGORIES[catIdx] || CATEGORIES[0],
        day: tree.Day || todayStr(),
        seconds: Math.round((linked.WorkTicks || 0) / TICKS_PER_SEC),
        status: linked.Achievement === 1 ? '做完了' : '已记录'
      }],
      notice: ''
    });
    return;
  }
  if (cmd === 'grovetask' && parts.length === 6) {
    const sess = parseIntStrict(parts[1], false);
    const rev = parseIntStrict(parts[2], false);
    const treeIdx = parseIntStrict(parts[4], false);
    if (sess !== walkSessionId || rev !== revision || treeIdx === null) return;
    const tree = state.Work.Trees[treeIdx];
    const linked = (tree && tree.TaskId) ? state.Notebook.Entries.find(e => e.Id === tree.TaskId && e.Mode !== 1) : null;
    if (!linked) {
      postToWalk({ kind: 'message', text: '对应的工作记录已移除。' });
      return;
    }
    selectedDay = isValidDayKey(tree.Day) ? tree.Day : todayStr();
    calYear = Number(selectedDay.slice(0, 4));
    calMonth = Number(selectedDay.slice(5, 7)) - 1;
    focusedTaskId = linked.Id;
    switchTab('forest');
    toast(webEnglish()?'Opened the selected task':`已定位到工作记录：${linked.Title || linked.TaskName || '未命名任务'}`);
    return;
  }
  if (cmd === 'groverefresh' && parts.length === 5) {
    const sess = parseIntStrict(parts[1], false);
    const req = parseIntStrict(parts[4], false);
    if (sess !== walkSessionId || req === null) return;
    cachedWebGrove = null;
    sendWalkGroveMeta();
    return;
  }
  if (cmd === 'coach' && parts.length >= 2) {
    const sub = parts[1];
    const rs = parts.length >= 3 ? (parseIntStrict(parts[2], false) ?? 0) : 0;
    if (sub === 'stop' || sub === 'plain' || sub === 'fail') {
      activeBreakSurface = 'plain';
      switchTab('timer');
      return;
    }
    if (sub === 'walk') {
      activeBreakSurface = 'walk';
      postToWalk(buildAtlasPayload('free'));
      sendWalkGroveMeta();
      sendWalkClock();
      return;
    }
    if (sub === 'start') {
      // 生产默认未审核动作门禁关闭（V32）
      postToWalk({
        kind: 'coach-state', restSession: rs, clockSeq: ++clockSeq, mode: 'plain',
        clipId: '', remainingMs: Math.max(0, Math.round(timer.remainingSec * 1000)),
        playheadMs: 0, hostPaused: timer.paused, alarms: 0, reason: 'unreviewed-gated'
      });
      return;
    }
    if (sub === 'pause' || sub === 'resume' || sub === 'skip' || sub === 'ready') {
      postToWalk({
        kind: 'coach-state', restSession: rs, clockSeq: ++clockSeq,
        mode: sub === 'pause' ? 'paused' : 'plain',
        clipId: '', remainingMs: Math.max(0, Math.round(timer.remainingSec * 1000)),
        playheadMs: 0, hostPaused: timer.paused, alarms: 0, reason: ''
      });
      return;
    }
    return;
  }
  if (cmd === 'stats' && parts[1] === 'refresh' && parts.length === 2) {
    sendWalkStats();
    return;
  }
  if (cmd === 'stats' && parts[1] === 'range' && parts.length === 4 && isValidDayKey(parts[2]) && isValidDayKey(parts[3])) {
    const start = parts[2] <= parts[3] ? parts[2] : parts[3];
    const end = parts[2] <= parts[3] ? parts[3] : parts[2];
    const dm = getWorkDayMap();
    const treesByDay = new Map();
    for (const t of state.Work.Trees) {
      const day = t.Day || todayStr();
      treesByDay.set(day, (treesByDay.get(day) || 0) + 1);
    }
    const keys = new Set([...dm.keys(), ...treesByDay.keys()]);
    const days = [];
    let totalSeconds = 0;
    for (const date of [...keys].sort().reverse()) {
      if (date < start || date > end) continue;
      const arr = dm.get(date);
      const ticks = Array.isArray(arr) ? arr.reduce((sum, v) => sum + (Number(v) > 0 ? Number(v) : 0), 0) : 0;
      const seconds = Math.floor(ticks / TICKS_PER_SEC);
      const trees = treesByDay.get(date) || 0;
      if (seconds > 0 || trees > 0) {
        totalSeconds += seconds;
        days.push({ date, seconds, minutes: Math.floor(seconds / 60), trees });
      }
    }
    postToWalk({ kind: 'stats-range', revision, statsVersion, start, end, totalSeconds, days });
    return;
  }
  if (cmd === 'exit' || cmd === 'plain') { switchTab('timer'); return; }
  if (cmd === 'pause') { $('btnStartPause').click(); return; }
  if (cmd === 'extend' && timer.isBreak) { sampleTimer(); if (timer.isBreak) { timer.remainingSec += 300; timer.durationSec += 300; renderTimer(); } return; }
  if (cmd === 'keepsake' && parts[1]) {
    state.WalkKeepsakes = [...new Set([...(state.WalkKeepsakes || []), parts[1]])];
    scheduleSave(); renderForest(); return;
  }
  if (cmd === 'place' && parts[1] && WALK_PLACES.has(parts[1])) {
    state.WalkPlaces = [...new Set([...(state.WalkPlaces || []), parts[1]])];
    scheduleSave(); renderTimer(); renderForest(); return;
  }
  if (cmd === 'wp' && parts[1] === 'set') {
    const prev = cleanWaypoints(state.WalkWaypoints);
    const badSlot = parseIntStrict(parts[2], false) ?? 0;
    if (parts.length !== 6 && parts.length !== 7) {
      postToWalk({ kind: 'wp-ack', ok: false, op: 'set', slot: badSlot, revision, raw: slotRaw(prev, badSlot), waypoints: prev, reason: '坐标超出山谷范围或格式无效，未能保存归途风铃', ...reqPart });
      return;
    }
    const wpFields = (parts.length === 7 && parts[6] === '') ? parts.slice(2, 6) : parts.slice(2);
    const parsed = tryParseWaypoint(wpFields.join(','));
    if (!parsed.ok) {
      postToWalk({ kind: 'wp-ack', ok: false, op: 'set', slot: badSlot, revision, raw: slotRaw(prev, badSlot), waypoints: prev, reason: '坐标超出山谷范围或格式无效，未能保存归途风铃', ...reqPart });
      return;
    }
    const next = cleanWaypoints([...prev, parsed.normalized]);
    if (!saveStoredWaypoints(next)) {
      postToWalk({ kind: 'wp-ack', ok: false, op: 'set', slot: parsed.slot, revision, raw: slotRaw(prev, parsed.slot), waypoints: prev, reason: '未能写入本地存储，归途风铃未保存', ...reqPart });
      return;
    }
    state.WalkWaypoints = next;
    scheduleSave(true); renderForest();
    postToWalk({ kind: 'wp-ack', ok: true, op: 'set', slot: parsed.slot, revision, raw: parsed.normalized, waypoints: next, reason: '', ...reqPart });
    return;
  }
  if (cmd === 'wp' && parts[1] === 'del' && parts.length === 3) {
    const prev = cleanWaypoints(state.WalkWaypoints);
    const slot = parseIntStrict(parts[2], false);
    if (slot === null || slot < 0 || slot > 2) {
      postToWalk({ kind: 'wp-ack', ok: false, op: 'del', slot: 0, revision, raw: null, waypoints: prev, reason: '风铃槽位无效，未能移除', ...reqPart });
      return;
    }
    const next = prev.filter(w => !w.startsWith(slot + ','));
    if (!saveStoredWaypoints(next)) {
      postToWalk({ kind: 'wp-ack', ok: false, op: 'del', slot, revision, raw: slotRaw(prev, slot), waypoints: prev, reason: '未能保存风铃移除', ...reqPart });
      return;
    }
    state.WalkWaypoints = next;
    scheduleSave(true); renderForest();
    postToWalk({ kind: 'wp-ack', ok: true, op: 'del', slot, revision, raw: null, waypoints: next, reason: '', ...reqPart });
    return;
  }
  if (cmd === 'fav' && parts[1] === 'set') {
    const prev = state.FavoriteWalkSpot || null;
    let candidate = null;
    if (parts[2] === 'v2') {
      candidate = parts.slice(2).join('|');
    } else if (parts.length === 8) {
      candidate = parts.slice(2, 8).join(',');
    }
    const parsed = candidate ? tryParseFavoriteSpot(candidate) : { ok: false };
    if (!parsed.ok) {
      postToWalk({ kind: 'fav-ack', ok: false, op: 'set', revision, raw: prev, reason: '视角坐标超出范围或格式无效，未能保存喜欢的视角', ...reqPart });
      return;
    }
    if (!saveStoredFavoriteSpot(parsed.normalized)) {
      postToWalk({ kind: 'fav-ack', ok: false, op: 'set', revision, raw: prev, reason: '未能保存喜欢的视角', ...reqPart });
      return;
    }
    state.FavoriteWalkSpot = parsed.normalized;
    scheduleSave(true);
    postToWalk({ kind: 'fav-ack', ok: true, op: 'set', revision, raw: parsed.normalized, reason: '', ...reqPart });
    return;
  }
  if (cmd === 'fav' && parts[1] === 'del' && parts.length === 2) {
    const prev = state.FavoriteWalkSpot || null;
    if (!saveStoredFavoriteSpot(null)) {
      postToWalk({ kind: 'fav-ack', ok: false, op: 'del', revision, raw: prev, reason: '未能清除喜欢的视角', ...reqPart });
      return;
    }
    state.FavoriteWalkSpot = null;
    scheduleSave(true);
    postToWalk({ kind: 'fav-ack', ok: true, op: 'del', revision, raw: null, reason: '', ...reqPart });
    return;
  }
  if (cmd === 'trail') { state.WingTrailStyle = Number(parts[1]) || 0; scheduleSave(); return; }
  if (cmd === 'skip') { state.BestStoneSkips = Math.max(state.BestStoneSkips || 0, Number(parts[1]) || 0); scheduleSave(); return; }
  if (cmd === 'scene' && parts.length === 5) {
    const s = parseIntStrict(parts[1], false);
    const l = parseIntStrict(parts[2], false);
    state.GroveSeason = s !== null && s >= 0 && s <= 4 ? s : 0;
    state.GroveLight = l !== null && l >= 0 && l <= 4 ? l : 0;
    state.ReduceMotion = parts[3] === '1';
    state.WalkQuality = normalizeWalkQuality(parts[4]);
    $('selSeason').value = state.GroveSeason; $('selLight').value = state.GroveLight;
    if ($('selQuality')) $('selQuality').value = String(state.WalkQuality);
    scheduleSave(); return;
  }
  if (cmd === 'style') {
    const prev = loadStoredTravelerStyle();
    if (parts.length === 2 && parts[1] === 'reset') {
      const ok = saveStoredTravelerStyle(null);
      postToWalk({ kind: 'style-ack', ok, op: 'reset', revision, raw: ok ? null : prev, reason: ok ? '' : '未能重置旅人细部风貌，已恢复原样式', ...reqPart });
      return;
    }
    const parsed = tryParseTravelerStyle(parts.join('|'));
    if (!parsed.ok) {
      postToWalk({ kind: 'style-ack', ok: false, op: 'set', revision, raw: prev, reason: '旅人风貌参数无效，未能保存', ...reqPart });
      return;
    }
    const ok = saveStoredTravelerStyle(parsed.normalized);
    postToWalk({ kind: 'style-ack', ok, op: 'set', revision, raw: ok ? parsed.normalized : prev, reason: ok ? '' : '未能写入本地存储，旅人细部风貌未保存', ...reqPart });
    return;
  }
  if ((cmd === 'flightmode' && parts.length === 2) || (cmd === 'flight' && parts[1] === 'mode' && parts.length === 3)) {
    saveStoredFlightMode(parts[parts.length - 1]);
    return;
  }
  if (cmd === 'traveler' && parts.length === 6) {
    state.Hair = Number(parts[1]); state.Skin = Number(parts[2]); state.Outfit = Number(parts[3]);
    state.WalkFirstPerson = parts[4] === '1'; state.GoldenTrail = parts[5] === '1';
    scheduleSave(); return;
  }
  if (cmd === 'sound') {
    state.WalkSound = parts[1] === '1'; state.WalkVolume = Number(parts[2]) + 1;
    if (parts.length === 10) {
      state.SoundPreset = Number(parts[3]);
      if (!Array.isArray(state.SoundMixes) || state.SoundMixes.length !== 6) state.SoundMixes = [null,null,null,null,null,null];
      state.SoundMixes[state.SoundPreset] = parts.slice(4, 10).map(Number);
    }
    scheduleSave(); return;
  }
  if (cmd === 'tree' && parts.length === 3) {
    const idx = Number(parts[2]), tree = state.Work.Trees[idx];
    if (!tree) { postToWalk({ kind: 'missing' }); return; }
    const sameDay = state.Work.Trees.filter(t => t.Day === tree.Day);
    const num = sameDay.indexOf(tree) + 1;
    const dm = getWorkDayMap().get(tree.Day) || [0,0,0,0];
    const daySeconds = Math.floor(dm.reduce((a, b) => a + (Number(b) > 0 ? Number(b) : 0), 0) / TICKS_PER_SEC);
    const mins = Math.floor(daySeconds / 60);
    const rare = rareKind(tree, idx);
    const linked = tree.TaskId ? state.Notebook.Entries.find(e => e.Id === tree.TaskId && e.Mode !== 1) : null;
    let plantedTime = null;
    if (tree.PlantedUtc && tree.PlantedUtc > 0) {
      const ms = Math.floor((tree.PlantedUtc - 621355968000000000) / 10000);
      const dt = new Date(ms);
      if (!Number.isNaN(dt.getTime())) plantedTime = `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
    }
    const formatTaskStatus = entry => {
      const ach = Number(entry?.Achievement || 0);
      if (ach === 1) return '做完了';
      if (ach === 2) return '还要继续';
      if (ach === 3) return '已顺延';
      const out = Number(entry?.Outcome || 0);
      if (out === 1) return Number(entry?.Mode || 0) === 0 ? '计时到点' : '计时结束';
      if (out === 2) return entry?.EarlyFinish ? '提前收工' : '提前结束';
      if (out === 3) return '已取消';
      if (out === 4) return '已停止记录';
      return '进行中';
    };
    const extractPlan = entry => {
      if (Array.isArray(entry?.Items)) {
        return entry.Items.filter(i => i && i.Included !== false).map(i => ({ text: i.Text || '', done: !!i.Done }));
      }
      if (typeof entry?.Plan === 'string' && entry.Plan.trim()) {
        const checked = new Set(Array.isArray(entry.checkedItems) ? entry.checkedItems : []);
        const lines = entry.Plan.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        return lines.map((text, i) => ({ text, done: checked.has(i) }));
      }
      return [];
    };
    const linkedCat = linked ? (linked.ReviewCategory ?? linked.StartCategory ?? linked.Category ?? 0) : 0;
    postToWalk({
      kind: 'tree', revision, index: idx, day: tree.Day, time: plantedTime, number: num, count: sameDay.length,
      rare, rareName: RARE_LABELS[rare], rareTitle: rare ? RARE_PREFIX[rare] + SPECIES[tree.Species || 0] : SPECIES[tree.Species || 0],
      rareStory: RARE_STORIES[rare], minutes: mins, daySeconds, species: tree.Species || 0, category: tree.Category || 0,
      task: linked ? {
        title: linked.Title || linked.TaskName || '',
        category: CATEGORIES[linkedCat] || CATEGORIES[0],
        status: formatTaskStatus(linked),
        plan: extractPlan(linked),
        result: linked.Result || '', seconds: Math.round((linked.WorkTicks || 0) / TICKS_PER_SEC),
        planned: Math.round((linked.PlannedMs || 0) / 1000)
      } : null
    });
    return;
  }
  if (cmd === 'task' && parts.length === 3) {
    const idx = parseIntStrict(parts[2], false);
    const tree = idx !== null ? state.Work.Trees[idx] : null;
    const linked = (tree && tree.TaskId) ? state.Notebook.Entries.find(e => e.Id === tree.TaskId && e.Mode !== 1) : null;
    if (!linked) {
      postToWalk({ kind: 'message', text: '对应的工作记录已移除。' });
      return;
    }
    selectedDay = isValidDayKey(tree.Day) ? tree.Day : todayStr();
    calYear = Number(selectedDay.slice(0, 4));
    calMonth = Number(selectedDay.slice(5, 7)) - 1;
    focusedTaskId = linked.Id;
    switchTab('forest');
    toast(webEnglish()?'Opened the selected task':`已定位到工作记录：${linked.Title || linked.TaskName || '未命名任务'}`);
    const focusEl = $('dayTaskFocus');
    if (focusEl) focusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }
  if (cmd === 'day' && parts[2]) {
    selectedDay = parts[2];
    focusedTaskId = null;
    calYear = Number(selectedDay.slice(0, 4)); calMonth = Number(selectedDay.slice(5, 7)) - 1;
    switchTab('forest'); return;
  }
  if (cmd === 'shelf') {
    if ((state.Work.Trees?.length || 0) < 1000) {
      postToWalk({ kind: 'missing' });
      return;
    }
    const dKeys = (diary.Entries || []).filter(e => e?.Value && ((e.Value.Best||'').trim()||(e.Value.Improve||'').trim()||(e.Value.Priority||'').trim())).map(e => e.Key).sort().reverse();
    const rKeys = (state.Digests?.Reports || []).filter(e => e?.Value?.Text).map(e => e.Key).sort().reverse();
    postToWalk({ kind: 'shelf', revision, diary: dKeys, reports: rKeys });
    return;
  }
  if (cmd === 'read' && parts.length === 4) {
    if ((state.Work.Trees?.length || 0) < 1000) {
      postToWalk({ kind: 'missing' });
      return;
    }
    const sec = parts[2], key = parts[3];
    if (sec === 'diary') {
      const e = kvMap(diary.Entries).get(key);
      if (!e) { postToWalk({ kind: 'missing' }); return; }
      const body = `昨天完成的最重要或感恩的事\n${e.Best || '未填写'}\n\n昨天发现可以改进的地方\n${e.Improve || '未填写'}\n\n今天最重要的事\n${e.Priority || '未填写'}`;
      postToWalk({ kind: 'book', revision, section: sec, key, title: `${key} · 三行日志`, body });
    } else {
      const r = kvMap(state.Digests?.Reports || []).get(key);
      if (!r) { postToWalk({ kind: 'missing' }); return; }
      postToWalk({ kind: 'book', revision, section: sec, key, title: `${key} · 工作总结`, body: r.Text || '' });
    }
    return;
  }
  if (cmd === 'credits') {
    postToWalk({ kind: 'credits', title: '第三方组件说明', body: 'Three.js r180 (MIT License)\n本离线分享版完全在您的本机运行，不连接任何云端或统计服务。' });
  }
});

// --- 森林与月历 ---
function renderForest() {
  $('calMonthLabel').textContent = `${calYear} 年 ${calMonth + 1} 月`;
  const grid = $('calGrid'); grid.replaceChildren();
  const first = new Date(calYear, calMonth, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const dm = getWorkDayMap(), rm = getRestDayMap();
  const treesByDay = new Map();
  for (const t of state.Work.Trees) treesByDay.set(t.Day, (treesByDay.get(t.Day) || 0) + 1);

  for (let i = 0; i < lead; i++) {
    const c = document.createElement('div'); c.className = 'calCell empty'; grid.append(c);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${calYear}-${pad2(calMonth + 1)}-${pad2(d)}`;
    const arr = dm.get(key) || [0,0,0,0];
    const mins = Math.round(arr.reduce((a, b) => a + b, 0) / (60 * TICKS_PER_SEC));
    const tc = treesByDay.get(key) || 0;
    const btn = document.createElement('button');
    btn.className = 'calCell' + (mins >= 180 ? ' lvl3' : mins >= 90 ? ' lvl2' : mins > 0 ? ' lvl1' : '') + (key === selectedDay ? ' selected' : '');
    btn.innerHTML = `<strong>${d}</strong><small>${tc ? tc + wText('棵',' ☘') : mins ? mins + wText('分','m') : ''}</small>`;
    btn.onclick = () => { selectedDay = key; focusedTaskId = null; renderForest(); };
    grid.append(btn);
  }

  let totalSec = 0;
  for (const arr of dm.values()) totalSec += arr.reduce((a, b) => a + b, 0) / TICKS_PER_SEC;
  $('forestStats').innerHTML = `
    <div class="statBox"><small>${wText('累计种树','Trees grown')}</small><strong>${state.Work.Trees.length}${wText(' 棵','')}</strong></div>
    <div class="statBox"><small>${wText('累计专注','Total focus')}</small><strong>${fmtMins(totalSec)}</strong></div>
    <div class="statBox"><small>${wText('探索印章','Places visited')}</small><strong>${state.WalkPlaces.length} / 21</strong></div>`;

  $('dayDetailTitle').textContent = `${selectedDay}${wText(' 当日明细',' · Daily summary')}`;
  const dayArr = dm.get(selectedDay) || [0,0,0,0];
  const daySec = dayArr.reduce((a, b) => a + b, 0) / TICKS_PER_SEC;
  const restSec = (rm.get(selectedDay) || 0) / TICKS_PER_SEC;
  const dayTrees = state.Work.Trees.filter(t => t.Day === selectedDay);
  const detailWrap = $('dayDetailBody');
  detailWrap.innerHTML = `
    <div class="detailRow"><span>${wText('有效专注','Focus time')}</span><strong>${fmtMins(daySec)}</strong></div>
    <div class="detailRow"><span>${wText('实际休息','Break time')}</span><strong>${fmtMins(restSec)}</strong></div>
    <div class="detailRow"><span>${wText('当日种树','Trees grown')}</span><strong>${dayTrees.length}${wText(' 棵','')}</strong></div>` +
    CATEGORIES.map((c, i) => dayArr[i] > 0 ? `<div class="detailRow"><span>${c}</span><strong>${fmtMins(dayArr[i]/TICKS_PER_SEC)}</strong></div>` : '').join('');

  if (focusedTaskId) {
    const task = (state.Notebook?.Entries || []).find(e => e && e.Id === focusedTaskId);
    if (task) {
      const card = document.createElement('div');
      card.id = 'dayTaskFocus';
      card.className = 'taskFocusCard';
      const head = document.createElement('strong');
      head.dataset.preserveText=''; head.textContent = task.Title || task.TaskName || wText('未命名任务','Untitled task');
      const catIdx = task.ReviewCategory ?? task.StartCategory ?? task.Category ?? 0;
      const meta = document.createElement('small');
      meta.textContent = `${CATEGORIES[catIdx] || CATEGORIES[0]} · ${wText('实计','Actual')} ${fmtMins((task.WorkTicks || 0) / TICKS_PER_SEC)}`;
      card.append(head, meta);
      const items = Array.isArray(task.Items)
        ? task.Items.filter(i => i && i.Included !== false).map(i => ({ text: i.Text || '', done: !!i.Done }))
        : (typeof task.Plan === 'string' && task.Plan.trim()
          ? task.Plan.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map((text, i) => ({
            text, done: Array.isArray(task.checkedItems) && task.checkedItems.includes(i)
          }))
          : []);
      for (const it of items) {
        const line = document.createElement('div');
        line.className = 'taskFocusLine'; line.dataset.preserveText='';
        line.textContent = (it.done ? '☑ ' : '☐ ') + (it.text || '');
        card.append(line);
      }
      if (task.Result) {
        const res = document.createElement('div');
        res.className = 'taskFocusLine';
        res.dataset.preserveText=''; res.textContent = wText('补充：','Notes · ') + task.Result;
        card.append(res);
      }
      detailWrap.append(card);
    }
  }

  $('exploreSummary').innerHTML = `
    <div class="detailRow"><span>${wText('已踏访秘境与地标','Landmarks visited')}</span><strong>${state.WalkPlaces.length} / 21${wText(' 处','')}</strong></div>
    <div class="detailRow"><span>${wText('四季拾遗册','Seasonal keepsakes')}</span><strong>${state.WalkKeepsakes.length} / 12${wText(' 件','')}</strong></div>
    <div class="detailRow"><span>${wText('归途风铃信标','Wind chimes')}</span><strong>${state.WalkWaypoints.length} / 3${wText(' 处','')}</strong></div>
    <div class="detailRow"><span>${wText('打水漂最高纪录','Best stone skip')}</span><strong>${state.BestStoneSkips || 0}${wText(' 下','')}</strong></div>`;
}

// --- 三行日志与随手记 ---
function loadDiaryDay(day) {
  $('diaryDate').value = day;
  const e = kvMap(diary.Entries).get(day) || {};
  $('diaryBest').value = e.Best || '';
  $('diaryImprove').value = e.Improve || '';
  $('diaryPriority').value = e.Priority || '';
  $('diaryStatus').textContent = (e.Best || e.Improve || e.Priority) ? wText('已保存','Saved') : wText('未填写','Not yet written');
}
function renderDiaryAndIdeas() {
  const dm = kvMap(diary.Entries);
  const hist = $('diaryHistory'); hist.replaceChildren();
  const keys = [...dm.keys()].sort().reverse();
  if (!keys.length) {
    hist.innerHTML = '<div class="muted">'+wText('还没有保存的三行日志，写下今天的第一篇吧。','Save your first journal entry to start a history.')+'</div>';
  } else {
    for (const k of keys.slice(0, 40)) {
      const e = dm.get(k);
      const b = document.createElement('button'); b.className = 'histBtn';
      b.dataset.preserveText='';
      const date=document.createElement('strong'),preview=document.createElement('small');
      date.textContent=k;preview.textContent=String(e.Priority || e.Best || e.Improve || '').slice(0,48);
      b.append(date,preview);
      b.onclick = () => loadDiaryDay(k);
      hist.append(b);
    }
  }

  const list = $('ideaList'); list.replaceChildren();
  const entries = state.Ideas.Entries || [];
  if (!entries.length) {
    list.innerHTML = '<div class="muted">'+wText('专注途中突然想到的灵感可以顺手记在这里。','Keep an idea here and come back to it later.')+'</div>';
  } else {
    entries.slice().reverse().forEach((item, revIdx) => {
      const idx = entries.length - 1 - revIdx;
      const row = document.createElement('div'); row.className = 'planItem' + (item.Done ? ' done' : '');
      const chk = document.createElement('input'); chk.type = 'checkbox'; chk.checked = !!item.Done;
      chk.onchange = () => { item.Done = chk.checked; scheduleSave(); renderDiaryAndIdeas(); };
      const span = document.createElement('span'); span.textContent = item.Text || '';
      const del = document.createElement('button'); del.textContent = '×';
      del.onclick = () => { entries.splice(idx, 1); scheduleSave(); renderDiaryAndIdeas(); };
      row.append(chk, span, del); list.append(row);
    });
  }
}

// --- 计划列表、分类与设置 ---
function renderCategories() {
  const grid = $('catGrid'); grid.replaceChildren();
  const sp = state.Work.SpeciesForCategory || [0,1,2,3];
  CATEGORIES.forEach((name, i) => {
    const b = document.createElement('button');
    b.setAttribute('aria-pressed', String((state.Work.Category || 0) === i));
    b.innerHTML = `<span>${name}</span><small>${SPECIES[sp[i] ?? i]}</small>`;
    b.onclick = () => { sampleTimer(); state.Work.Category = i; scheduleSave(); renderCategories(); };
    grid.append(b);
  });
}
function renderPlanList() {
  const list = $('planList'); list.replaceChildren();
  timer.planItems.forEach((item, idx) => {
    const row = document.createElement('div'); row.className = 'planItem' + (item.done ? ' done' : '');
    const chk = document.createElement('input'); chk.type = 'checkbox'; chk.checked = item.done;
    chk.onchange = () => { item.done = chk.checked; renderPlanList(); };
    const span = document.createElement('span'); span.textContent = item.text;
    const del = document.createElement('button'); del.textContent = '×';
    del.onclick = () => { timer.planItems.splice(idx, 1); renderPlanList(); };
    row.append(chk, span, del); list.append(row);
  });
}
function renderSettings() {
  $('interfaceLanguage').value=state.InterfaceLanguage==='en'?'en':'zh-CN';
  window.dispatchEvent(new CustomEvent('forest-language',{detail:state.InterfaceLanguage==='en'}));
  translateWebFields();
  document.body.dataset.theme = String(state.ThemeIndex || 0);
  $('themeSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.theme) === (state.ThemeIndex || 0))));
  $('selSeason').value = String(state.GroveSeason || 0);
  $('selLight').value = String(state.GroveLight || 0);
  if ($('selQuality')) $('selQuality').value = String(normalizeWalkQuality(state.WalkQuality));
  $('setShortBreak').value = effShortMin();
  $('setLongInterval').value = state.LongBreakInterval >= 2 ? state.LongBreakInterval : 2;
  $('setLongBreak').value = effLongMin();
  $('setMinFocus').value = effMinFocus();
  $('setMaxDelay').value = effMaxDelay();
  $('chkLongBreak').checked = !state.DisableLongBreak;
  $('chkSound').checked = !!state.SoundEnabled;
  renderProjectCapability();
}
function renderProjectCapability(){
  const capEl = $('projectCapNote');
  if (capEl) {
    const g = getWebGroveIndex();
    const pb = state?.ProjectBook;
    if (g.canFilter) {
      capEl.textContent = webEnglish()? 'Project filters and history are available for '+g.labels.length+' projects.' : `项目林地能力：已载入精确片段与 ${g.labels.length} 个项目，3D 漫步可按项目筛选与回看。`;
    } else if (pb && (Array.isArray(pb.Projects) && pb.Projects.length > 0 || (Number(pb.Schema) || 0) > 1)) {
      capEl.textContent = webEnglish()? 'Imported project data is preserved. Incomplete time segments limit the forest to daily history.' : `项目林地能力：已无损保留导入的 ProjectBook（${Array.isArray(pb.Projects) ? pb.Projects.length : 0} 个项目），但缺少完整精确片段或已产生网页端新计时，3D 仅启用按日成长与时光回看（绝不猜算项目）。`;
    } else {
      capEl.textContent = '项目林地能力：当前离线网页版以按日汇总为主，3D 支持按日树木成长与时光回看；完整项目管理与精确片段投影请在 Windows 桌面端使用。';
    }
  }
}

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== `view-${tab}`; });
  if (tab === 'walk') {
    if (!walkLoaded) { walkLoaded = true; $('walkFrame').src = 'walk/index.html'; }
    else if (walkReady) { postToWalk({ kind: 'sleep', hidden: false }); sendWalkStats(); sendTreeMemory(); sendWalkClock(); }
  } else if (walkReady) {
    postToWalk({ kind: 'sleep', hidden: true });
  }
  if (tab === 'forest') renderForest();
  if (tab === 'diary') renderDiaryAndIdeas();
  if (tab === 'transfer') renderSettings();
}

// --- 事件绑定与启动 ---
function bindEvents() {
  $('interfaceLanguage').onchange=()=>{
    if(!state)return;
    state.InterfaceLanguage=$('interfaceLanguage').value==='en'?'en':'zh-CN';
    const english=state.InterfaceLanguage==='en';
    window.dispatchEvent(new CustomEvent('forest-language',{detail:english}));
    translateWebFields();renderProjectCapability();syncTimerReading(!!timerReading?.show);renderTimer();
    if(!$('breakCard').hidden)showBreakOffer();
    renderDiaryAndIdeas();renderForest();
    if(walkReady)postToWalk({kind:'language',english});
    scheduleSave(true);
  };
  document.querySelectorAll('.nav button').forEach(b => { b.onclick = () => switchTab(b.dataset.tab); });
  $('btnEnterWalk').onclick = () => switchTab('walk');
  $('timerModeSeg').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      if (timer.running || timer.paused) { toast(wText('请先重置当前计时再切换模式','Reset the timer before switching modes.')); return; }
      timer.mode = b.dataset.tmode;
      $('timerModeSeg').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('presetRow').hidden = timer.mode === 'stopwatch';
      renderTimer();
    };
  });
  $('presetRow').querySelectorAll('button[data-min]').forEach(b => {
    b.onclick = () => {
      if (timer.running || timer.paused) return;
      const m = Number(b.dataset.min);
      $('customMinInput').value = m;
      timer.durationSec = timer.remainingSec = m * 60;
      $('presetRow').querySelectorAll('button[data-min]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderTimer();
    };
  });
  $('customMinInput').onchange = () => {
    if (timer.running || timer.paused) return;
    const m = Math.max(1, Math.min(180, Number($('customMinInput').value) || 25));
    $('customMinInput').value = m;
    timer.durationSec = timer.remainingSec = m * 60;
    renderTimer();
  };
  $('btnStartPause').onclick = () => {
    $('breakCard').hidden = true;
    if (timer.running) {
      sampleTimer();
      if (!timer.running) return;
      timer.running = false; timer.paused = true;
      scheduleSave(true);
    } else {
      markTimerStart();
      if (!timer.paused) {
        timer.startedMs = timer.lastWallMs;
        state.TreeRoundSession = Math.random().toString(16).slice(2) + Date.now().toString(16);
        state.TreeRoundMs = 0;
        timer.delayCount = timer.delayTotalMin = 0;
      }
      timer.running = true; timer.paused = false;
    }
    renderTimer();
  };
  $('btnFinishEarly').onclick = () => {
    if (timer.isBreak || timer.isDelay) return;
    sampleTimer();
    if (timer.running || timer.paused) completeFocusRound();
  };
  $('btnBreakNow').onclick = () => startBreak(effShortMin(), false, false);
  $('btnReset').onclick = () => {
    sampleTimer();
    prepareNextFocus();
    timer.suspended = null;
    timer.delayCount = timer.delayTotalMin = 0;
    scheduleSave(true);
    $('breakCard').hidden = true;
    renderTimer();
  };
  $('btnTakeBreak').onclick = () => {
    const isLong = effLongInterval() > 0 && timer.cycleCount >= effLongInterval();
    startBreak(isLong ? effLongMin() : effShortMin(), isLong, false);
  };
  $('btnTakeBreakWalk').onclick = () => {
    const isLong = effLongInterval() > 0 && timer.cycleCount >= effLongInterval();
    startBreak(isLong ? effLongMin() : effShortMin(), isLong, true);
  };
  $('btnDelayBreak').onclick = () => {
    timer.delayCount++; timer.delayTotalMin += 5;
    $('breakCard').hidden = true;
    timer.isBreak = false; timer.isDelay = true;
    timer.durationSec = timer.remainingSec = 5 * 60;
    timer.running = true; timer.paused = false; markTimerStart();
    toast(webEnglish()?'Break postponed for 5 minutes':`已延后 5 分钟再休（本轮第 ${timer.delayCount} 次）`);
    renderTimer();
  };
  $('btnSkipBreak').onclick = () => { $('breakCard').hidden = true; timer.delayCount = 0; timer.delayTotalMin = 0; };
  $('btnNextSlip').onclick = () => { timer.slipIdx++; $('slipText').textContent = wText(SLIPS,englishSlips)[timer.slipIdx % SLIPS.length]; };

  const addPlan = () => {
    const t = $('planAddInput').value.trim();
    if (!t) return;
    timer.planItems.push({ text: t, done: false });
    $('planAddInput').value = '';
    renderPlanList();
  };
  $('btnAddPlan').onclick = addPlan;
  $('planAddInput').onkeydown = e => { if (e.key === 'Enter') addPlan(); };

  $('calPrev').onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderForest(); };
  $('calNext').onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderForest(); };
  $('calToday').onclick = () => { const n = new Date(); calYear = n.getFullYear(); calMonth = n.getMonth(); selectedDay = todayStr(); renderForest(); };
  $('btnExportCsv').onclick = () => {
    const dm = getWorkDayMap(), rm = getRestDayMap();
    const keys = [...new Set([...dm.keys(), ...rm.keys()])].sort();
    const lines = [wText('日期,总专注(秒),休息(秒),自由专注,事务工作,学习提升,写作实验,种树数','Date,Focus (seconds),Break (seconds),General,Admin,Learning,Writing and research,Trees')];
    for (const k of keys) {
      const a = dm.get(k) || [0,0,0,0];
      const s = a.map(v => Math.round(v / TICKS_PER_SEC));
      const r = Math.round((rm.get(k) || 0) / TICKS_PER_SEC);
      const tc = state.Work.Trees.filter(t => t.Day === k).length;
      lines.push(`${k},${s.reduce((x,y)=>x+y,0)},${r},${s.join(',')},${tc}`);
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `森时复盘-${todayStr()}.csv`; a.click();
  };

  $('diaryDate').onchange = () => loadDiaryDay($('diaryDate').value || todayStr());
  $('btnSaveDiary').onclick = async () => {
    const day = $('diaryDate').value || todayStr();
    const val = { Best: $('diaryBest').value.trim(), Improve: $('diaryImprove').value.trim(), Priority: $('diaryPriority').value.trim(), PriorityStatus: 0, PracticeStatus: 0 };
    if (!val.Best && !val.Improve && !val.Priority) { toast(wText('请先填写至少一行日志内容','Write at least one line before saving.')); return; }
    const m = kvMap(diary.Entries); m.set(day, val); diary.Entries = mapToKv(m);
    $('diaryStatus').textContent=wText('正在保存…','Saving…');
    if(!await scheduleSave(true)){
      $('diaryStatus').textContent=wText('尚未保存','Not saved');
      return;
    }
    $('diaryStatus').textContent = wText('已保存到本机','Saved on this device');
    renderDiaryAndIdeas();
    toast(webEnglish()?'Journal saved · '+day:`已保存 ${day} 三行日志`);
  };
  $('btnExportMd').onclick = () => {
    const m = kvMap(diary.Entries);
    const md = [...m.keys()].sort().reverse().map(k => {
      const e = m.get(k);
      if(webEnglish())return ['## '+k,'**Best moment or something I appreciated yesterday**',e.Best||'—',
        '**Something I can improve**',e.Improve||'—','**Today’s priority**',e.Priority||'—'].join('\n\n');
      return `## ${k}\n\n**昨天完成的最重要或感恩的事**\n${e.Best || '（未填写）'}\n\n**昨天发现可以改进的地方**\n${e.Improve || '（未填写）'}\n\n**今天最重要的事**\n${e.Priority || '（未填写）'}`;
    }).join('\n\n---\n\n');
    const blob = new Blob([md || '# 森时三行日志\n\n暂无记录'], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `森时三行日志-${todayStr()}.md`; a.click();
  };

  const addIdea = () => {
    const text = $('ideaInput').value.trim();
    if (!text) return;
    state.Ideas.Entries.push({ Id: Math.random().toString(16).slice(2), Text: text, Done: false, Created: toDotNetDateTimeOffset(new Date()) });
    $('ideaInput').value = '';
    scheduleSave(); renderDiaryAndIdeas();
  };
  $('btnAddIdea').onclick = addIdea;
  $('ideaInput').onkeydown = e => { if (e.key === 'Enter') addIdea(); };

  // 导入导出
  $('btnExportZip').onclick = async () => {
    const inc = $('chkExportProjects')?.checked ? '1' : '0';
    const incHome = $('chkExportHome')?.checked ? '1' : '0';
    if ($('chkExportProjects')) $('chkExportProjects').checked = false;
    if ($('chkExportHome')) $('chkExportHome').checked = false;
    try{
      await beforeTransfer();
      const res=await api('/api/community/export-zip?includeProjects='+inc+'&includeHome='+incHome);
      if(!res.ok || res.headers.get('Content-Type')!=='application/zip')throw Error('export');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(await res.blob());
      a.download='Forestime-Community-backup-'+todayStr()+'.zip';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      toast(wText('已准备迁移包。文件含三行日志，请私密保存。','Backup ready. This file includes journal entries. Store privately.'));
    }catch{$('transferMsg').textContent=wText('导出失败。请检查是否已保存，或本机档案已在另一页更新。','Export failed. Check unsaved edits and other open tabs.');}
  };
  $('importFileInput').onchange = async ev => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    pendingImport=null;$('importPreviewBox').hidden=true;
    $('transferMsg').textContent = wText('正在校验备份文件…','Checking backup…');
    try {
      if(!file.size||file.size>67108864)throw Error(wText('文件需小于或等于 64 MiB。','File must be 64 MiB or smaller.'));
      await beforeTransfer();
      const bytes = await file.arrayBuffer();
      const res = await api('/api/community/import-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: bytes
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || wText('无法识别的备份文件','Unrecognized backup'));
      pendingImport = json;
      $('importPreviewText').textContent = webEnglish() ?
        ['Trees '+json.trees,'Tasks '+json.tasks,'Journal days '+json.diaryDays,'Places '+json.places+'/21','Keepsakes '+json.keepsakes+'/12',
        json.waypoints?'Wind chimes '+json.waypoints:'',json.includesProjects?'Projects '+(json.projects||0):'',
        json.hasHomeState?'Cabin milestones '+(json.milestones||0):'',json.natureNotes?'Nature notes '+json.natureNotes:'',
        json.readingReviews?'Reviews '+json.readingReviews:'',json.leisureFieldGuide?'Field notes '+json.leisureFieldGuide:'',
        json.homeReadOnly?'Newer format · read only':''].filter(Boolean).join(' · ') :
        `累计种树 ${json.trees} 棵 · 任务记录 ${json.tasks} 条 · 三行日志 ${json.diaryDays} 篇 · 探索印章 ${json.places}/21 · 四季拾遗 ${json.keepsakes}/12` +
        (json.waypoints ? ` · 归途风铃 ${json.waypoints} 处` : '') +
        (json.includesProjects ? ` · 项目资料 ${json.projects || 0} 个（将无损保留）` : '') +
        (json.hasHomeState ? ` · 书房布置与进度节点 ${json.milestones || 0} 个${json.natureNotes ? ` · 自然笔记 ${json.natureNotes} 条` : ''}${json.readingReviews ? ` · 书院复习 ${json.readingReviews} 条` : ''}${json.leisureFieldGuide ? ` · 漫游图鉴 ${json.leisureFieldGuide} 条` : ''}${json.homeReadOnly ? '（高版本只读保护）' : ''}` : '');
      $('importPreviewText').textContent+=json.verified?wText(' · 文件摘要已核对',' · Checksums verified'):wText(' · 无校验清单，请只导入可信的自有备份',' · No checksums. Only use your own trusted files.');
      $('importPreviewBox').hidden = false;
      $('transferMsg').textContent = '';
    } catch (err) {
      $('importPreviewBox').hidden = true; pendingImport = null;
      $('transferMsg').textContent = wText('解析失败：','Could not read file · ') + (err.message || err);
    }
  };
  $('btnCancelImport').onclick = () => { pendingImport = null; $('importPreviewBox').hidden = true; };
  $('btnConfirmImport').onclick = async () => {
    if (!pendingImport) return;
    if (timer.running || timer.paused) {
      $('transferMsg').textContent = wText('请先结束或重置当前计时，再导入备份。','Finish or reset your timer before importing.');
      return;
    }
    const prepared=pendingImport;
    applying=true;
    document.querySelector('.shell').inert=true;
    let committed=false;
    try {
      await beforeTransfer();
      const res=await api('/api/community/import-apply',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt:prepared.receipt})
      });
      const json=await res.json();
      if(!res.ok || !json.ok)throw Error(wText('本机资料更改、预览已过期或文件不可写，请重新核对后导入。','Data changed, preview expired or storage unavailable. Review again before importing.'));
      committed=true;
      pendingImport=null;$('importPreviewBox').hidden=true;
      await reloadData();
      revision++;
      syncWalkAtlas();
      sendWalkHomeState(0, null);
      sendWalkCompanionState(0);
      sendWalkReadingState(0);
      sendWalkLeisureState(0);
      $('transferMsg').textContent = wText('✓ 已导入。原数据备份在当前数据目录的 import-backups 文件夹，默认位置为 community-web-data/import-backups/。','✓ Import complete. Look in import-backups under your data folder (default: community-web-data/import-backups/).');
      toast(wText('数据导入成功！所有树林、日志、书房布置与 3D 探索记录已同步载入','Imported your forest, journal, cabin and exploration history.'));
    } catch (err) {
      if(committed)blockLoading();
      else $('transferMsg').textContent = wText('导入失败 · ','Import failed · ') + (err.message || err);
    }finally{applying=false;if($('reloadBlock').hidden)document.querySelector('.shell').inert=false;}
  };

  $('themeSeg').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      state.ThemeIndex = Number(b.dataset.theme);
      renderSettings(); scheduleSave();
    };
  });
  $('btnSaveSettings').onclick = async () => {
    state.GroveSeason = Number($('selSeason').value);
    state.GroveLight = Number($('selLight').value);
    if ($('selQuality')) state.WalkQuality = normalizeWalkQuality($('selQuality').value);
    state.AutoBreakMinutes = Math.max(1, Math.min(60, Number($('setShortBreak').value) || 5));
    state.LongBreakInterval = Math.max(2, Math.min(8, Number($('setLongInterval').value) || 2));
    state.LongBreakMinutes = Math.max(5, Math.min(120, Number($('setLongBreak').value) || 15));
    state.LongBreakMinFocusMinutes = Math.max(1, Math.min(180, Number($('setMinFocus').value) || 15));
    const maxD = Number($('setMaxDelay').value);
    state.BreakDelayMaxCount = maxD <= 0 ? -1 : Math.min(10, maxD);
    state.DisableLongBreak = !$('chkLongBreak').checked;
    state.SoundEnabled = $('chkSound').checked;
    if(!await scheduleSave(true))return;
    revision++;
    syncWalkAtlas();
    renderTimer();
    toast(wText('设置已保存并同步到三维林地','Settings saved and synced to the forest'));
  };
}

async function reloadData() {
  const res=await api('/api/community/data');
  if(!res.ok||!storageRevision)throw Error('read');
  const json=await res.json();
  if(!json?.state?.Work || !json.diary)throw Error('storage');
  state=json.state;diary=json.diary;
  homeState=json.homeState||defaultWebHomeState();
  hasHomeState=!!json.hasHomeState;
  homeReadOnly=!!json.homeReadOnly||isWebHomeReadOnly(homeState);
  webLocalUnspannedDirty=false;
  cachedWebGrove=null;
  state.WalkWaypoints=cleanWaypoints(state.WalkWaypoints);
  saveStoredWaypoints(state.WalkWaypoints);
  const fav=tryParseFavoriteSpot(state.FavoriteWalkSpot);
  state.FavoriteWalkSpot=fav.ok?fav.normalized:null;
  saveStoredFavoriteSpot(state.FavoriteWalkSpot);
  let carryTicks = 0;
  for (const values of getWorkDayMap().values()) {
    if (Array.isArray(values)) for (const v of values) {
      if (Number.isFinite(v) && v > 0) carryTicks = (carryTicks + v) % (TREE_SECONDS * TICKS_PER_SEC);
    }
  }
  timer.treeCarrySec = carryTicks / TICKS_PER_SEC;
  renderCategories();
  renderPlanList();
  renderSettings();
  syncTimerReading();
  renderTimer();
  renderForest();
  loadDiaryDay(todayStr());
  renderDiaryAndIdeas();
}

(async function init() {
  $('retryLocal').onclick=()=>window.location.reload();
  try{
    const field=document.querySelector('meta[name="forestime-session"]');
    localToken=field?.content||'';
    field?.remove();
    if(!/^[a-f0-9]{64}$/.test(localToken))throw Error('session');
    await reloadData();
    bindEvents();
  }catch{blockLoading();}
})();
