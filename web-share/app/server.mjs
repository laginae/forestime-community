// SPDX-License-Identifier: MPL-2.0
// 森时 Forestime · 零依赖跨平台离线本地服务器 (Node.js)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = __dirname;
const ROOT_DIR = path.dirname(APP_DIR);
const DATA_DIR = process.env.FORESTIME_COMMUNITY_DATA_DIR
  ? path.resolve(process.env.FORESTIME_COMMUNITY_DATA_DIR)
  : path.join(ROOT_DIR, 'community-web-data');

// 独立档案只在空目录初始化。已有数据必须由用户主动选择迁移，不猜测来源。
const marker = '.forestime-community-web';
const profileId = initializeProfile();
const pageSession = randomUUID();
function initializeProfile() {
  const reject = () => { throw new Error('请为社区网页版选择独立的空目录，或使用带社区网页版标记的目录。'); };
  const protectedNames = new Set(['forestime', 'forestimecommunity', 'community-data']);
  let current = DATA_DIR;
  for (;;) {
    if ((current===DATA_DIR||process.env.FORESTIME_COMMUNITY_DATA_DIR)&&protectedNames.has(path.basename(current).toLowerCase()) ||
        fs.existsSync(path.join(current, '.forestime-community-desktop')) ||
        current === APP_DIR || (current !== DATA_DIR && fs.existsSync(path.join(current, marker)))) reject();
    try { if (fs.lstatSync(current).isSymbolicLink()) reject(); }
    catch (e) { if(e.code!=='ENOENT')throw e; }
    if (current === path.dirname(current)) break;
    current = path.dirname(current);
  }
  fs.mkdirSync(DATA_DIR, {recursive:true,mode:0o700});
  const m=path.join(DATA_DIR,marker);
  if (fs.readdirSync(DATA_DIR).every(n=>n==='.keep'||n==='.DS_Store'))
    fs.writeFileSync(m,randomUUID(),{flag:'wx',mode:0o600});
  if (!fs.existsSync(m)||!fs.lstatSync(m).isFile()||fs.statSync(m).size!==36) reject();
  const id=fs.readFileSync(m,'utf8');
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) reject();
  return id;
}
function checkProfile() {
  const m=path.join(DATA_DIR,marker);
  if (fs.lstatSync(DATA_DIR).isSymbolicLink()||!fs.lstatSync(m).isFile()||fs.statSync(m).size!==36||fs.readFileSync(m,'utf8')!==profileId)
    throw new Error('社区存档位置已变更，请重新启动。');
  for (const n of ['state.json','home-state.json','three-lines.json','import-backups','upgrade-backups','upgrade-backups/before-1.37']) {
    try {
      const st=fs.lstatSync(path.join(DATA_DIR,n));
      if(st.isSymbolicLink() || (n.endsWith('.json') ? !st.isFile()||st.nlink>1 : !st.isDirectory()))throw new Error('社区存档不能使用链接。');
    } catch(e) { if(e.code!=='ENOENT')throw e; }
  }
}
checkProfile();

function cleanData(x,depth=0) {
  if(!x||typeof x!=='object')return x;
  if(depth>64)throw new Error('层级过深');
  for(const k of Object.keys(x)){
    if(/^(?:__proto__|constructor|prototype|(?:mimo|openrouter)?api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|cloudpassword|privatekey|coachpreviewunreviewed|personaluse|previewunreviewed)$/i.test(k))
      delete x[k];
    else cleanData(x[k],depth+1);
  }
  return x;
}
function transferState(raw) {
  if(!raw||raw.Version!==1||!raw.Work||!Array.isArray(raw.Work.Trees))throw new Error('非森时档案');
  const s=sanitizeState(raw);
  s.Timer=null;
  s.PendingBreakOffer=s.PendingReminder=false;
  delete s.TreePin;delete s.TreeRoundSession;delete s.TreeRoundMs;
  return s;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
};

// --- 极简零依赖 ZIP 读写（UTF-8，完全兼容 Windows .NET ZipArchive 与 macOS Archive Utility） ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function buildZip(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8');
    const raw = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data, 'utf8');
    const comp = zlib.deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    localParts.push(local, nameBuf, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}
function readZip(buf) {
  let eocdPos = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocdPos = i; break; }
  }
  if (eocdPos < 0) throw new Error('无效的 ZIP 压缩包结构');
  const count = buf.readUInt16LE(eocdPos + 10);
  if(count>4||count===0)throw new Error('文件数量不符');
  const limits = new Map([['state.json',32],['three-lines.json',16],['home-state.json',8],['manifest.json',1]]);
  let pos = buf.readUInt32LE(eocdPos + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) throw new Error('ZIP 中央目录损坏');
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOff = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8').toLowerCase();
    const checksum=buf.readUInt32LE(pos+16);
    if(!limits.has(name)||files.has(name)||uncompSize>limits.get(name)*1024*1024||
       buf.readUInt16LE(pos+8)&1||buf.readUInt32LE(localOff)!==0x04034b50)throw new Error('迁移包结构不符');
    pos += 46 + nameLen + extraLen + commentLen;
    if (uncompSize > 32 * 1024 * 1024) throw new Error('压缩包条目过大');
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    if(buf.subarray(localOff+30,localOff+30+lNameLen).toString('utf8').toLowerCase()!==name ||
       dataStart+compSize>buf.readUInt32LE(eocdPos+16) || !uncompSize)throw new Error('条目不符');
    const rawComp = buf.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = rawComp;
    else if (method === 8) data = zlib.inflateRawSync(rawComp,{maxOutputLength:uncompSize});
    else throw new Error('压缩格式不符');
    if(data.length!==uncompSize||crc32(data)!==checksum)throw new Error('条目未通过校验');
    files.set(name,data);
  }
  const m = JSON.parse(files.get('manifest.json').toString('utf8').replace(/^\uFEFF/,''));
  if(m?.App!=='Forestime'||m.Format!==1)throw new Error('清单版本不符');
  return files;
}

// --- 标准默认 SavedState & DiaryBook（与 Windows C# DataContractJsonSerializer 100% 一致） ---
function defaultState() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    AlarmHour: 9, AlarmMinute: 0, AlwaysOnTop: false, AutoBreak: true, AutoBreakMinutes: 5,
    BestStoneSkips: 0, BreakDelayMaxCount: 3, DisableLongBreak: false,
    LongBreakInterval: 2, LongBreakMinutes: 15, LongBreakMinFocusMinutes: 15,
    Cloud: { DailyAt: '21:00', Devices: [], Email: '', Enabled: false, Failures: 0, Generation: 'initial', HasBackup: false, HasJoined: false, Hours: 1, LastMessage: '', LastSuccess: 0, Replica: { Applied: [], ReadBlobs: [], Rows: [], Sequence: 0 }, RetryAt: 0, Schedule: 'hours' },
    Digests: { Automatic: false, MonthSince: today, Monthly: false, NumbersOnly: false, Reports: [], Since: today, Time: '21:00', WeekSince: today, Weekly: false },
    DraftDurationMs: 1500000, DraftTask: '站起来走一走，喝口水。',
    GroveSeason: 0, GroveLight: 0, Hair: 0, Skin: 0, Outfit: 0, ThemeIndex: 0,
    History: [], Ideas: { Draft: '', Entries: [] }, Laps: [],
    MiniWidgetLeft: 0, MiniWidgetNatural: false, MiniWidgetOpacity: 0.8, MiniWidgetPositioned: false, MiniWidgetScale: 1, MiniWidgetTextFollow: false, MiniWidgetTop: 0, MiniWidgetVisible: false,
    Mottos: { Groups: [{ FirstLine: 0, Lines: ['按照自己的节奏来。', '心静则明，不急不躁。', '每一次专注，都在心底种下一棵树。'], Name: '默认分组' }], Order: 0, Seconds: 8, SelectedGroup: 0 },
    Notebook: { DraftPlan: '', Enabled: true, Entries: [], HideFinish: false, HidePlan: false },
    PendingBreakOffer: false, PendingReminder: false, ReduceMotion: false, ReminderDefaultUpdated: true,
    Reminders: { Cursors: [], Occurrences: [], Owners: [], Requests: [], Rules: [] },
    SoundEnabled: true, SoundPreset: 0, SoundMixes: null, Timer: null, Version: 1,
    WalkFirstPerson: false, WalkKeepsakes: [], WalkPlaces: [], WalkWaypoints: [], FavoriteWalkSpot: null,
    WalkQuality: 0, WalkSound: false, WalkVolume: 33, WingTrailStyle: 0, GoldenTrail: false,
    Work: { Category: 0, Days: [], RestDays: [], SpeciesForCategory: [0, 1, 2, 3], Trees: [] },
    WorkflowVersion: 1
  };
}
function defaultDiary() { return { Entries: [], Prompts: [] }; }

const HOME_THEMES = new Set(['morning-oak', 'rainy-study', 'bamboo-zen']);
const HOME_RECOMMENDED = {
  'morning-oak': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'plant-fern', wallFrame: 'board-blank', rug: 'rug-linen', curtain: 'curtain-linen' },
  'rainy-study': { deskLeft: 'lamp-warm', deskRight: 'bookend-oak', windowSill: 'tray-moss', wallFrame: 'frame-shanshui', rug: 'rug-indigo', curtain: 'curtain-linen' },
  'bamboo-zen': { deskLeft: 'vase-celadon', deskRight: 'brushpot-bamboo', windowSill: 'plant-fern', wallFrame: 'frame-shanshui', rug: 'rug-linen', curtain: 'blind-bamboo' }
};
const HOME_LOCAL_ONLY_KEYS = [
  'homeLayout', 'HomeLayout', 'projectMilestones', 'ProjectMilestones',
  'companionPrefs', 'CompanionPrefs', 'natureNotes', 'NatureNotes',
  'readingState', 'ReadingState', 'leisurePrefs', 'LeisurePrefs'
];
const COMPANION_APPEARANCES = new Set(['classic-tabby', 'ginger-cream', 'winter-scarf']);
const COMPANION_MODES = new Set(['roam', 'follow', 'bed']);
const COMPANION_WILDLIFE_MODES = new Set(['full', 'reduced', 'ambient-only', 'off']);
const OBSERVATION_SPECIES = new Set(['orange-cat', 'deer', 'chickadee', 'squirrel', 'crane', 'koi', 'fox', 'firefly']);
const OBSERVATION_REGIONS = new Set(['cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring', 'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove']);
const OBSERVATION_WEATHERS = new Set(['clear', 'mist', 'rain', 'snow', 'after-rain']);
const OBSERVATION_TIMES = new Set(['dawn', 'day', 'dusk', 'night']);
const SAFE_OPAQUE_KEY_RE = /^[A-Za-z0-9._-]{1,64}$/;

function cleanTextNoCtrl(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  let out = '';
  for (let i = 0; i < trimmed.length && out.length < maxLen; i++) {
    const c = trimmed.charCodeAt(i);
    if (c >= 0x20 && c !== 0x7f) out += trimmed[i];
  }
  return out;
}

function defaultCompanionPrefs() {
  return {
    schemaVersion: 1,
    enabled: true,
    speciesKey: 'orange-cat',
    nickname: '小橘',
    appearance: 'classic-tabby',
    mode: 'roam',
    quietMode: false,
    wildlifeMode: 'full',
    soundEnabled: true,
    revision: 0,
    updatedUtcTicks: 0,
    natureNotes: []
  };
}

function sanitizeCompanionPrefs(raw) {
  const base = defaultCompanionPrefs();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...raw };
  const sv = Number(out.schemaVersion);
  out.schemaVersion = Number.isInteger(sv) && sv >= 1 ? sv : 1;
  out.enabled = typeof out.enabled === 'boolean' ? out.enabled : true;
  out.speciesKey = (typeof out.speciesKey === 'string' && SAFE_OPAQUE_KEY_RE.test(out.speciesKey)) ? out.speciesKey : 'orange-cat';
  out.nickname = typeof out.nickname === 'string' ? cleanTextNoCtrl(out.nickname, 24) : '小橘';
  const rawApp = typeof out.appearance === 'string' ? out.appearance : (typeof out.appearanceKey === 'string' ? out.appearanceKey : '');
  out.appearance = COMPANION_APPEARANCES.has(rawApp) ? rawApp : 'classic-tabby';
  out.mode = COMPANION_MODES.has(out.mode) ? out.mode : 'roam';
  out.quietMode = typeof out.quietMode === 'boolean' ? out.quietMode : false;
  out.wildlifeMode = COMPANION_WILDLIFE_MODES.has(out.wildlifeMode) ? out.wildlifeMode : 'full';
  out.soundEnabled = typeof out.soundEnabled === 'boolean' ? out.soundEnabled : true;
  const rev = Number(out.revision);
  out.revision = Number.isSafeInteger(rev) && rev >= 0 ? rev : 0;
  const ticks = Number(out.updatedUtcTicks);
  out.updatedUtcTicks = Number.isFinite(ticks) && ticks >= 0 ? Math.trunc(ticks) : 0;
  const seen = new Set();
  const cleanNotes = [];
  if (Array.isArray(out.natureNotes)) {
    for (const item of out.natureNotes) {
      if (cleanNotes.length >= 4096) break;
      if (!item || typeof item !== 'object') continue;
      const dateKey = typeof item.dateKey === 'string' ? item.dateKey : '';
      const speciesKey = typeof item.speciesKey === 'string' ? item.speciesKey : '';
      if (!isValidDayKey(dateKey) || !OBSERVATION_SPECIES.has(speciesKey)) continue;
      const dedupeKey = dateKey + '|' + speciesKey;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      cleanNotes.push({
        dateKey,
        speciesKey,
        regionKey: OBSERVATION_REGIONS.has(item.regionKey) ? item.regionKey : 'valley',
        weather: OBSERVATION_WEATHERS.has(item.weather) ? item.weather : 'clear',
        timeOfDay: OBSERVATION_TIMES.has(item.timeOfDay) ? item.timeOfDay : 'day',
        note: cleanTextNoCtrl(typeof item.note === 'string' ? item.note : '', 60)
      });
    }
  }
  out.natureNotes = cleanNotes;
  return out;
}

function defaultReadingState() {
  return {
    schemaVersion: 1,
    revision: 0,
    updatedUtcTicks: 0,
    prefs: {
      shanshuiStyleEnabled: true,
      dailyCap: 5,
      dailyLimitEnabled: true,
      intervalsDays: [1, 3, 7, 14],
      miniCursorCardKey: '',
      academyCursorCardKey: '',
      pavilionCursorCardKey: '',
      activeGroupKey: 'builtin.sutra.prajna'
    },
    groups: [],
    cards: [],
    reviews: {},
    undoStack: []
  };
}

function sanitizeReadingState(raw) {
  const base = defaultReadingState();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...raw };
  const sv = Number(out.schemaVersion);
  out.schemaVersion = Number.isInteger(sv) && sv >= 1 ? sv : 1;
  const rev = Number(out.revision);
  out.revision = Number.isSafeInteger(rev) && rev >= 0 ? rev : 0;
  const ticks = Number(out.updatedUtcTicks);
  out.updatedUtcTicks = Number.isFinite(ticks) && ticks >= 0 ? Math.trunc(ticks) : 0;
  const rawPrefs = (out.prefs && typeof out.prefs === 'object') ? { ...out.prefs } : { ...base.prefs };
  rawPrefs.shanshuiStyleEnabled = typeof rawPrefs.shanshuiStyleEnabled === 'boolean' ? rawPrefs.shanshuiStyleEnabled : true;
  const cap = Number(rawPrefs.dailyCap);
  rawPrefs.dailyCap = Number.isInteger(cap) && cap >= 1 && cap <= 50 ? cap : 5;
  rawPrefs.dailyLimitEnabled = typeof rawPrefs.dailyLimitEnabled === 'boolean' ? rawPrefs.dailyLimitEnabled : true;
  rawPrefs.intervalsDays = Array.isArray(rawPrefs.intervalsDays) && rawPrefs.intervalsDays.length > 0
    ? rawPrefs.intervalsDays.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 365)
    : [1, 3, 7, 14];
  if (rawPrefs.intervalsDays.length === 0) rawPrefs.intervalsDays = [1, 3, 7, 14];
  for (const k of ['miniCursorCardKey', 'academyCursorCardKey', 'pavilionCursorCardKey']) {
    rawPrefs[k] = typeof rawPrefs[k] === 'string' && SAFE_OPAQUE_KEY_RE.test(rawPrefs[k]) ? rawPrefs[k] : '';
  }
  rawPrefs.activeGroupKey = typeof rawPrefs.activeGroupKey === 'string' && SAFE_OPAQUE_KEY_RE.test(rawPrefs.activeGroupKey)
    ? rawPrefs.activeGroupKey : 'builtin.sutra.prajna';
  out.prefs = rawPrefs;
  out.groups = Array.isArray(out.groups) ? out.groups.filter(g => g && typeof g === 'object' && typeof g.groupKey === 'string' && SAFE_OPAQUE_KEY_RE.test(g.groupKey)) : [];
  out.cards = Array.isArray(out.cards) ? out.cards.filter(c => c && typeof c === 'object' && typeof c.cardKey === 'string' && SAFE_OPAQUE_KEY_RE.test(c.cardKey)) : [];
  out.reviews = (out.reviews && typeof out.reviews === 'object' && !Array.isArray(out.reviews)) ? out.reviews : {};
  out.undoStack = Array.isArray(out.undoStack) ? out.undoStack.slice(-1) : [];
  return out;
}

const LEISURE_KINDS = new Set(['boat', 'fish', 'bike']);
const LEISURE_SAFE_SPOTS = new Set(['cabin-porch', 'cove-dock', 'angling-pier', 'bike-stand']);
const LEISURE_BOAT_ROUTES = new Set(['shore-loop', 'free']);
const LEISURE_BIKE_ROUTES = new Set(['cabin-bamboo-lake', 'free']);
const LEISURE_ANGLING_MODES = new Set(['watch', 'cast']);
const LEISURE_SEASONS = new Set(['spring', 'summer', 'autumn', 'winter']);
const LEISURE_REGIONS = new Set([
  'cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring',
  'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove',
  'cove', 'lake', 'shore', 'academy'
]);
const LEISURE_ENTRY_KEYS = {
  boat: new Set(['boat.cove-launch', 'boat.reed-loop', 'boat.mirror-glide', 'boat.dusk-lantern', 'boat.rain-ripples', 'boat.winter-shore']),
  fish: new Set(['fish.koi-kohaku', 'fish.koi-yamabuki', 'fish.koi-sanke', 'fish.koi-shusui', 'fish.shore-watch', 'fish.gentle-release', 'fish.winter-ice-view']),
  bike: new Set(['bike.cabin-start', 'bike.bamboo-breeze', 'bike.lake-shore', 'bike.loop-complete', 'bike.auto-cruise', 'bike.safe-dismount'])
};

function defaultLeisurePrefs() {
  return {
    schemaVersion: 1,
    enabled: true,
    reducedMotion: false,
    autoCruiseDefault: false,
    preferredBoatRoute: 'shore-loop',
    preferredBikeRoute: 'cabin-bamboo-lake',
    anglingMode: 'watch',
    soundEnabled: true,
    lastSafeSpot: 'cabin-porch',
    fieldGuide: [],
    revision: 0,
    updatedUtcTicks: 0
  };
}

function sanitizeLeisurePrefs(raw) {
  if (!raw || typeof raw !== 'object') return defaultLeisurePrefs();
  const out = { ...raw };
  const sv = Number(out.schemaVersion);
  out.schemaVersion = Number.isInteger(sv) && sv >= 1 ? sv : 1;
  out.enabled = typeof out.enabled === 'boolean' ? out.enabled : true;
  out.reducedMotion = typeof out.reducedMotion === 'boolean' ? out.reducedMotion : false;
  out.autoCruiseDefault = typeof out.autoCruiseDefault === 'boolean' ? out.autoCruiseDefault : false;
  const legacyRoute = typeof out.preferredRouteKey === 'string' ? out.preferredRouteKey : '';
  out.preferredBoatRoute = LEISURE_BOAT_ROUTES.has(out.preferredBoatRoute)
    ? out.preferredBoatRoute
    : (LEISURE_BOAT_ROUTES.has(legacyRoute) ? legacyRoute : 'shore-loop');
  out.preferredBikeRoute = LEISURE_BIKE_ROUTES.has(out.preferredBikeRoute)
    ? out.preferredBikeRoute
    : (LEISURE_BIKE_ROUTES.has(legacyRoute) ? legacyRoute : 'cabin-bamboo-lake');
  out.anglingMode = LEISURE_ANGLING_MODES.has(out.anglingMode) ? out.anglingMode : 'watch';
  out.soundEnabled = typeof out.soundEnabled === 'boolean' ? out.soundEnabled : true;
  out.lastSafeSpot = LEISURE_SAFE_SPOTS.has(out.lastSafeSpot) ? out.lastSafeSpot : 'cabin-porch';
  const rev = Number(out.revision);
  out.revision = Number.isSafeInteger(rev) && rev >= 0 ? rev : 0;
  const ticks = Number(out.updatedUtcTicks);
  out.updatedUtcTicks = Number.isFinite(ticks) && ticks >= 0 ? Math.trunc(ticks) : 0;
  const seen = new Set();
  const cleanGuide = [];
  if (Array.isArray(out.fieldGuide)) {
    for (const item of out.fieldGuide) {
      if (cleanGuide.length >= 256) break;
      if (!item || typeof item !== 'object') continue;
      const kind = typeof item.kind === 'string' ? item.kind : '';
      const entryKey = typeof item.entryKey === 'string' ? item.entryKey : '';
      const dateKey = typeof item.dateKey === 'string' ? item.dateKey : '';
      if (!LEISURE_KINDS.has(kind) || !LEISURE_ENTRY_KEYS[kind]?.has(entryKey) || !isValidDayKey(dateKey)) continue;
      if (seen.has(entryKey)) continue;
      seen.add(entryKey);
      cleanGuide.push({
        entryKey,
        kind,
        dateKey,
        regionKey: LEISURE_REGIONS.has(item.regionKey) ? item.regionKey : 'valley',
        season: LEISURE_SEASONS.has(item.season) ? item.season : 'spring'
      });
    }
  }
  out.fieldGuide = cleanGuide;
  return out;
}

function defaultHomeState() {
  return {
    schemaVersion: 1,
    revision: 0,
    updatedUtcTicks: 0,
    homeLayout: {
      schemaVersion: 1,
      roomKey: 'cabin-study',
      themeKey: 'morning-oak',
      slots: { ...HOME_RECOMMENDED['morning-oak'] },
      revision: 0,
      updatedUtcTicks: 0
    },
    projectMilestones: {
      schemaVersion: 1,
      revision: 0,
      items: []
    },
    companionPrefs: defaultCompanionPrefs()
  };
}

function isHomeReadOnly(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if ((Number(raw.schemaVersion) || 0) > 1) return true;
  for (const key of ['homeLayout', 'projectMilestones', 'companionPrefs', 'readingState', 'leisurePrefs']) {
    const sub = raw[key];
    if (sub && typeof sub === 'object' && (Number(sub.schemaVersion) || 0) > 1) return true;
  }
  return false;
}

function sanitizeHomeState(raw) {
  if (!raw || typeof raw !== 'object') return defaultHomeState();
  if (isHomeReadOnly(raw)) return raw; // 未知高版本原样无损保留，禁止降级改写
  const base = defaultHomeState();
  const out = { ...raw };
  out.schemaVersion = Number.isInteger(Number(out.schemaVersion)) && Number(out.schemaVersion) >= 1 ? Number(out.schemaVersion) : 1;
  out.revision = Number.isInteger(Number(out.revision)) && Number(out.revision) >= 0 ? Number(out.revision) : 0;
  out.updatedUtcTicks = Number.isFinite(Number(out.updatedUtcTicks)) && Number(out.updatedUtcTicks) >= 0 ? Math.trunc(Number(out.updatedUtcTicks)) : 0;

  const hl = (out.homeLayout && typeof out.homeLayout === 'object') ? { ...out.homeLayout } : { ...base.homeLayout };
  hl.schemaVersion = Number.isInteger(Number(hl.schemaVersion)) && Number(hl.schemaVersion) >= 1 ? Number(hl.schemaVersion) : 1;
  hl.roomKey = hl.roomKey === 'cabin-study' ? 'cabin-study' : 'cabin-study';
  hl.themeKey = HOME_THEMES.has(hl.themeKey) ? hl.themeKey : 'morning-oak';
  hl.revision = Number.isInteger(Number(hl.revision)) && Number(hl.revision) >= 0 ? Number(hl.revision) : 0;
  hl.updatedUtcTicks = Number.isFinite(Number(hl.updatedUtcTicks)) && Number(hl.updatedUtcTicks) >= 0 ? Math.trunc(Number(hl.updatedUtcTicks)) : 0;
  const rec = HOME_RECOMMENDED[hl.themeKey] || HOME_RECOMMENDED['morning-oak'];
  const rawSlots = (hl.slots && typeof hl.slots === 'object' && !Array.isArray(hl.slots)) ? hl.slots : {};
  const slots = { ...rawSlots }; // 保留未知槽位键与未知物件键
  for (const [k, defVal] of Object.entries(rec)) {
    if (typeof slots[k] !== 'string' || !slots[k]) slots[k] = defVal;
  }
  hl.slots = slots;
  out.homeLayout = hl;

  const pm = (out.projectMilestones && typeof out.projectMilestones === 'object') ? { ...out.projectMilestones } : { ...base.projectMilestones };
  pm.schemaVersion = Number.isInteger(Number(pm.schemaVersion)) && Number(pm.schemaVersion) >= 1 ? Number(pm.schemaVersion) : 1;
  pm.revision = Number.isInteger(Number(pm.revision)) && Number(pm.revision) >= 0 ? Number(pm.revision) : 0;
  pm.items = Array.isArray(pm.items) ? pm.items.filter(m => m && typeof m === 'object' && typeof m.id === 'string' && m.id && typeof m.dateKey === 'string' && isValidDayKey(m.dateKey) && typeof m.title === 'string' && m.title.trim()) : [];
  out.projectMilestones = pm;
  if (out.companionPrefs !== undefined && out.companionPrefs !== null) {
    out.companionPrefs = sanitizeCompanionPrefs(out.companionPrefs);
  }
  if (out.readingState !== undefined && out.readingState !== null) {
    out.readingState = sanitizeReadingState(out.readingState);
  }
  if (out.leisurePrefs !== undefined && out.leisurePrefs !== null) {
    out.leisurePrefs = sanitizeLeisurePrefs(out.leisurePrefs);
  }
  return out;
}

const VALID_PLACES = new Set([
  'pavilion','waterfall','camp','bamboo','observatory','skyisland',
  'meadow','mirror','grotto','worldtree','cliff','skybridge',
  'hotspring','coast','wetland','ruins',
  'sakurabridge','bamboospring','autumnridge','deepcavern','cloudchain'
]);
const GROUND_PLACES = new Set([
  'pavilion','waterfall','camp','bamboo','observatory',
  'meadow','mirror','grotto','worldtree','cliff',
  'hotspring','coast','wetland','ruins',
  'sakurabridge','bamboospring','autumnridge','deepcavern'
]);
const VALID_HUBS = new Set(['home','hut','bridge','lake','library']);
const VALID_REGIONS = new Set([
  'valley','sakura','bamboo','autumn','hotspring',
  'coast','wetland','clouds','underground','ruins'
]);
const VALID_KEEPSAKES = new Set(['spring_petal','spring_dew','spring_sprout','summer_firefly','summer_feather','summer_clover','autumn_maple','autumn_ginkgo','autumn_acorn','winter_pinecone','winter_crystal','winter_amber']);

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
function normalizeAnchor(anchor, sky) {
  if (typeof anchor !== 'string' || !anchor || anchor.length > 48) return null;
  const ap = anchor.split(':');
  if (ap[0] === 'd') {
    if (sky !== 0) return null;
    if (ap.length === 2) return isValidDayKey(ap[1]) ? { kind: 'd', text: `d:${ap[1]}` } : null;
    if (ap.length === 4 && isValidDayKey(ap[1])) {
      const ds10 = parseIntStrict(ap[2], true), dx10 = parseIntStrict(ap[3], true);
      if (ds10 !== null && ds10 >= -400 && ds10 <= 400 && dx10 !== null && dx10 >= -550 && dx10 <= 550) {
        return { kind: 'd', text: `d:${ap[1]}:${ds10}:${dx10}` };
      }
    }
    return null;
  }
  if (ap[0] === 'p') {
    if (ap.length === 2 && sky === 0 && (GROUND_PLACES.has(ap[1]) || VALID_HUBS.has(ap[1]))) return { kind: 'p', text: `p:${ap[1]}` };
    if (ap.length === 4 && sky === 0 && (GROUND_PLACES.has(ap[1]) || VALID_HUBS.has(ap[1]))) {
      const dx10 = parseIntStrict(ap[2], true), dz10 = parseIntStrict(ap[3], true);
      if (dx10 !== null && dx10 >= -250 && dx10 <= 250 && dz10 !== null && dz10 >= -250 && dz10 <= 250) {
        return { kind: 'p', text: `p:${ap[1]}:${dx10}:${dz10}` };
      }
    }
    return null;
  }
  if (ap[0] === 's') {
    if (!(((ap[1] === 'skyisland' || ap[1] === 'cloudchain') && sky === 1) || (ap[1] === 'skybridge' && sky === 2))) return null;
    if (ap.length === 2) return { kind: 's', text: `s:${ap[1]}` };
    if (ap.length === 4) {
      const dx10 = parseIntStrict(ap[2], true), dz10 = parseIntStrict(ap[3], true);
      if (dx10 !== null && dx10 >= -120 && dx10 <= 120 && dz10 !== null && dz10 >= -120 && dz10 <= 120) {
        return { kind: 's', text: `s:${ap[1]}:${dx10}:${dz10}` };
      }
    }
    return null;
  }
  if (ap[0] === 'w') {
    if (sky !== 0 || ap.length !== 2 || !VALID_REGIONS.has(ap[1])) return null;
    return { kind: 'w', text: `w:${ap[1]}` };
  }
  return null;
}
function sanitizeWaypoint(w) {
  if (typeof w !== 'string' || !w || w.length > 96) return null;
  const p = w.split(',');
  if (p.length !== 4 && p.length !== 5) return null;
  const sl = parseIntStrict(p[0], false), x10 = parseIntStrict(p[1], true), z10 = parseIntStrict(p[2], true), sky = parseIntStrict(p[3], false);
  if (sl === null || sl < 0 || sl > 2 || sky === null || sky < 0 || sky > 2) return null;
  if (p.length === 4) {
    if (x10 === null || x10 < -550 || x10 > 550 || z10 === null || z10 < -300000 || z10 > 100) return null;
    return { slot: sl, raw: `${sl},${x10},${z10},${sky}` };
  }
  const anchor = normalizeAnchor(p[4], sky);
  if (!anchor) return null;
  const isOpen = anchor.kind === 'p' || anchor.kind === 's' || anchor.kind === 'w';
  const minX10 = isOpen ? -2200 : -550;
  const maxX10 = isOpen ? 2200 : 550;
  const minZ10 = anchor.kind === 'd' ? -2000000 : -300000;
  const maxZ10 = isOpen ? 1600 : 100;
  if (x10 === null || x10 < minX10 || x10 > maxX10 || z10 === null || z10 < minZ10 || z10 > maxZ10) return null;
  const raw = `${sl},${x10},${z10},${sky},${anchor.text}`;
  return raw.length <= 96 ? { slot: sl, raw } : null;
}
function sanitizeFavoriteSpot(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 96) return null;
  if (raw.startsWith('v2|')) {
    const p = raw.split('|');
    const kind = p[1];
    if (kind === 'd' && p.length === 9 && isValidDayKey(p[2])) {
      const ds10 = parseIntStrict(p[3], true), dx10 = parseIntStrict(p[4], true), y10 = parseIntStrict(p[5], true),
        yaw100 = parseIntStrict(p[6], true), pitch100 = parseIntStrict(p[7], true), layer = parseIntStrict(p[8], false);
      if (ds10 !== null && ds10 >= -400 && ds10 <= 400 && dx10 !== null && dx10 >= -550 && dx10 <= 550 &&
          y10 !== null && y10 >= -50 && y10 <= 600 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
          pitch100 !== null && pitch100 >= -155 && pitch100 <= 155 && layer === 0) {
        return `v2|d|${p[2]}|${ds10}|${dx10}|${y10}|${yaw100}|${pitch100}|0`;
      }
      return null;
    }
    if (kind === 'p' && p.length === 9 && (GROUND_PLACES.has(p[2]) || VALID_HUBS.has(p[2]))) {
      const dx10 = parseIntStrict(p[3], true), dz10 = parseIntStrict(p[4], true), y10 = parseIntStrict(p[5], true),
        yaw100 = parseIntStrict(p[6], true), pitch100 = parseIntStrict(p[7], true), layer = parseIntStrict(p[8], false);
      if (dx10 !== null && dx10 >= -250 && dx10 <= 250 && dz10 !== null && dz10 >= -250 && dz10 <= 250 &&
          y10 !== null && y10 >= -50 && y10 <= 900 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
          pitch100 !== null && pitch100 >= -155 && pitch100 <= 155 && layer === 0) {
        return `v2|p|${p[2]}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|0`;
      }
      return null;
    }
    if (kind === 's' && p.length === 9) {
      const dx10 = parseIntStrict(p[3], true), dz10 = parseIntStrict(p[4], true), y10 = parseIntStrict(p[5], true),
        yaw100 = parseIntStrict(p[6], true), pitch100 = parseIntStrict(p[7], true), layer = parseIntStrict(p[8], false);
      if ((((p[2] === 'skyisland' || p[2] === 'cloudchain') && layer === 1) || (p[2] === 'skybridge' && layer === 2)) &&
          dx10 !== null && dx10 >= -120 && dx10 <= 120 && dz10 !== null && dz10 >= -120 && dz10 <= 120 &&
          y10 !== null && y10 >= -50 && y10 <= 900 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
          pitch100 !== null && pitch100 >= -155 && pitch100 <= 155) {
        return `v2|s|${p[2]}|${dx10}|${dz10}|${y10}|${yaw100}|${pitch100}|${layer}`;
      }
      return null;
    }
    if (kind === 'g' && p.length === 8) {
      const x10 = parseIntStrict(p[2], true), y10 = parseIntStrict(p[3], true), z10 = parseIntStrict(p[4], true),
        yaw100 = parseIntStrict(p[5], true), pitch100 = parseIntStrict(p[6], true), layer = parseIntStrict(p[7], false);
      if (x10 !== null && x10 >= -2200 && x10 <= 2200 && y10 !== null && y10 >= -50 && y10 <= 900 &&
          z10 !== null && z10 >= -300000 && z10 <= 1600 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
          pitch100 !== null && pitch100 >= -155 && pitch100 <= 155 && layer !== null && layer >= 0 && layer <= 2) {
        return `v2|g|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
      }
      return null;
    }
    if (kind === 'w' && p.length === 9 && VALID_REGIONS.has(p[2])) {
      const x10 = parseIntStrict(p[3], true), y10 = parseIntStrict(p[4], true), z10 = parseIntStrict(p[5], true),
        yaw100 = parseIntStrict(p[6], true), pitch100 = parseIntStrict(p[7], true), layer = parseIntStrict(p[8], false);
      if (x10 !== null && x10 >= -2200 && x10 <= 2200 && y10 !== null && y10 >= -50 && y10 <= 900 &&
          z10 !== null && z10 >= -300000 && z10 <= 1600 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
          pitch100 !== null && pitch100 >= -155 && pitch100 <= 155 && layer !== null && layer >= 0 && layer <= 2) {
        const res = `v2|w|${p[2]}|${x10}|${y10}|${z10}|${yaw100}|${pitch100}|${layer}`;
        return res.length <= 96 ? res : null;
      }
      return null;
    }
    return null;
  }
  if (raw.length > 56) return null;
  const p = raw.split(',');
  if (p.length !== 6) return null;
  const x10 = parseIntStrict(p[0], true), y10 = parseIntStrict(p[1], true), z10 = parseIntStrict(p[2], true),
    yaw100 = parseIntStrict(p[3], true), pitch100 = parseIntStrict(p[4], true), layer = parseIntStrict(p[5], false);
  if (x10 !== null && x10 >= -550 && x10 <= 550 && y10 !== null && y10 >= -50 && y10 <= 600 &&
      z10 !== null && z10 >= -300000 && z10 <= 100 && yaw100 !== null && yaw100 >= -629 && yaw100 <= 629 &&
      pitch100 !== null && pitch100 >= -155 && pitch100 <= 155 && layer !== null && layer >= 0 && layer <= 2) {
    return `${x10},${y10},${z10},${yaw100},${pitch100},${layer}`;
  }
  return null;
}

function normalizeDotNetDateTimeOffset(val) {
  if (val && typeof val === 'object' && typeof val.DateTime === 'string' && /^\/Date\(-?\d+(?:[+-]\d{4})?\)\/$/.test(val.DateTime)) {
    return { DateTime: val.DateTime, OffsetMinutes: Number.isFinite(Number(val.OffsetMinutes)) ? Math.trunc(Number(val.OffsetMinutes)) : 0 };
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return { DateTime: `/Date(${ms})/`, OffsetMinutes: 0 };
  }
  return { DateTime: `/Date(${Date.now()})/`, OffsetMinutes: 0 };
}

function sanitizeState(raw) {
  const base = defaultState();
  const s = (raw && typeof raw === 'object') ? { ...base, ...raw } : base;
  if (!s.Work || typeof s.Work !== 'object') s.Work = base.Work;
  if (!Array.isArray(s.Work.Trees)) s.Work.Trees = [];
  if (!Array.isArray(s.Work.Days)) s.Work.Days = [];
  if (!Array.isArray(s.Work.RestDays)) s.Work.RestDays = [];
  if (!Array.isArray(s.Work.SpeciesForCategory) || s.Work.SpeciesForCategory.length !== 4) s.Work.SpeciesForCategory = [0,1,2,3];
  if (!s.Notebook || typeof s.Notebook !== 'object') s.Notebook = base.Notebook;
  if (!Array.isArray(s.Notebook.Entries)) s.Notebook.Entries = [];
  s.Notebook.Entries = s.Notebook.Entries.filter(e => e && typeof e === 'object').map(e => {
    const out = { ...e, Started: normalizeDotNetDateTimeOffset(e.Started) };
    if (e.Ended != null) out.Ended = normalizeDotNetDateTimeOffset(e.Ended);
    return out;
  });
  if (!s.Ideas || typeof s.Ideas !== 'object') s.Ideas = base.Ideas;
  if (!Array.isArray(s.Ideas.Entries)) s.Ideas.Entries = [];
  s.Ideas.Entries = s.Ideas.Entries.filter(e => e && typeof e === 'object').map(e => {
    const out = { ...e, Created: normalizeDotNetDateTimeOffset(e.Created) };
    if (e.Handled != null) out.Handled = normalizeDotNetDateTimeOffset(e.Handled);
    if (e.Edited != null) out.Edited = normalizeDotNetDateTimeOffset(e.Edited);
    return out;
  });
  if (!s.Digests || typeof s.Digests !== 'object') s.Digests = base.Digests;
  if (!Array.isArray(s.Digests.Reports)) s.Digests.Reports = [];
  s.WalkPlaces = Array.isArray(s.WalkPlaces) ? [...new Set(s.WalkPlaces.filter(x => VALID_PLACES.has(x)))] : [];
  s.WalkKeepsakes = Array.isArray(s.WalkKeepsakes) ? [...new Set(s.WalkKeepsakes.filter(x => VALID_KEEPSAKES.has(x)))] : [];
  if (Array.isArray(s.WalkWaypoints)) {
    const bySlot = [null, null, null];
    for (const w of s.WalkWaypoints) {
      const ok = sanitizeWaypoint(w);
      if (ok) bySlot[ok.slot] = ok.raw;
    }
    s.WalkWaypoints = bySlot.filter(Boolean);
  } else s.WalkWaypoints = [];
  s.FavoriteWalkSpot = sanitizeFavoriteSpot(s.FavoriteWalkSpot);
  const wq = Number(s.WalkQuality);
  s.WalkQuality = Number.isInteger(wq) && wq >= 0 && wq <= 3 ? wq : 0;
  delete s.TravelerStyle;
  delete s.WalkFlightMode;
  s.Cloud = defaultState().Cloud;
  s.Digests.Automatic=s.Digests.Weekly=s.Digests.Monthly=s.ShareDiary=s.DiaryForAi=false;
  s.Reminders={...defaultState().Reminders,Rules:Array.isArray(s.Reminders?.Rules)?s.Reminders.Rules:[]};
  for(const r of s.Reminders.Rules)if(r?.Value&&typeof r.Value==='object')r.Value.Enabled=false;
  return cleanData(s);
}
function sanitizeDiary(raw) {
  const out = defaultDiary();
  if (!raw || typeof raw !== 'object') return out;
  if (Array.isArray(raw.Entries)) {
    out.Entries = raw.Entries.filter(e => e && typeof e.Key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.Key) && e.Value && typeof e.Value === 'object');
  } else if (raw.Entries && typeof raw.Entries === 'object') {
    for (const [k, v] of Object.entries(raw.Entries)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object') out.Entries.push({ Key: k, Value: v });
    }
  }
  if (Array.isArray(raw.Prompts)) out.Prompts = raw.Prompts;
  return cleanData(out);
}
function summarize(state, diary, homeState = null) {
  const trees = state.Work?.Trees?.length || 0;
  const tasks = state.Notebook?.Entries?.length || 0;
  const diaryDays = (diary?.Entries || []).filter(e => e?.Value && ((e.Value.Best||'').trim() || (e.Value.Improve||'').trim() || (e.Value.Priority||'').trim())).length;
  const places = state.WalkPlaces?.length || 0;
  const keepsakes = state.WalkKeepsakes?.length || 0;
  const waypoints = state.WalkWaypoints?.length || 0;
  const pb = state.ProjectBook && typeof state.ProjectBook === 'object' ? state.ProjectBook : null;
  const projects = Array.isArray(pb?.Projects) ? pb.Projects.length : 0;
  const sessCount = Array.isArray(pb?.SessionToProject) ? pb.SessionToProject.length : (pb?.SessionToProject && typeof pb.SessionToProject === 'object' ? Object.keys(pb.SessionToProject).length : 0);
  const legCount = Array.isArray(pb?.LegacyTaskToProject) ? pb.LegacyTaskToProject.length : (pb?.LegacyTaskToProject && typeof pb.LegacyTaskToProject === 'object' ? Object.keys(pb.LegacyTaskToProject).length : 0);
  const projectAssignments = sessCount + legCount;
  const includesProjects = !!(pb && (projects > 0 || projectAssignments > 0 || (Number(pb.Schema) || 0) > 1));
  const milestones = Array.isArray(homeState?.projectMilestones?.items) ? homeState.projectMilestones.items.length : 0;
  const natureNotes = Array.isArray(homeState?.companionPrefs?.natureNotes) ? homeState.companionPrefs.natureNotes.length : 0;
  const readingReviews = (homeState?.readingState?.reviews && typeof homeState.readingState.reviews === 'object' && !Array.isArray(homeState.readingState.reviews))
    ? Object.keys(homeState.readingState.reviews).length : 0;
  const readingCustomCards = Array.isArray(homeState?.readingState?.cards)
    ? homeState.readingState.cards.filter(c => c && !c.deleted && (!c.isBuiltin || c.userEdited)).length : 0;
  const leisureFieldGuide = Array.isArray(homeState?.leisurePrefs?.fieldGuide) ? homeState.leisurePrefs.fieldGuide.length : 0;
  const includesHome = !!(homeState && typeof homeState === 'object');
  const homeReadOnly = isHomeReadOnly(homeState);
  return { trees, tasks, diaryDays, places, keepsakes, waypoints, projects, projectAssignments, includesProjects, milestones, natureNotes, readingReviews, readingCustomCards, leisureFieldGuide, includesHome, homeReadOnly };
}

function readJsonFile(file, fallback) {
  if (!fs.existsSync(file)) return fallback();
  return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
}
function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + Math.random().toString(16).slice(2) + '.tmp';
  fs.writeFileSync(tmp, text, {encoding:'utf8',flag:'wx',mode:0o600});
  fs.renameSync(tmp, file);
}
function loadHomeRaw() {
  const file = path.join(DATA_DIR, 'home-state.json');
  if (!fs.existsSync(file)) return { exists: false, raw: null, text: null };
  try {
    const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    const raw=cleanData(JSON.parse(text));
    return { exists:true,raw,text:JSON.stringify(raw) };
  } catch {
    throw new Error('无法读取林地存档');
  }
}
function loadAll() {
  const state = sanitizeState(readJsonFile(path.join(DATA_DIR, 'state.json'), defaultState));
  const diary = sanitizeDiary(readJsonFile(path.join(DATA_DIR, 'three-lines.json'), defaultDiary));
  const h = loadHomeRaw();
  const homeReadOnly = h.exists && isHomeReadOnly(h.raw);
  const homeState = h.exists ? (homeReadOnly ? h.raw : sanitizeHomeState(h.raw)) : defaultHomeState();
  return { state, diary, homeState, hasHomeState: h.exists, homeReadOnly, homeRawText: h.text };
}
function readBody(req, maxBytes = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) { reject(new Error('文件体积超出上限（最大 64 MB）')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const host='127.0.0.1:'+server.address().port, origin='http://'+host;
    const url = new URL(req.url,origin);
    const requested=decodeURIComponent(url.pathname);
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'");
    const api=requested.startsWith('/api/');
    if(req.headers.host!==host||url.origin!==origin||req.headers.origin&&req.headers.origin!==origin||
       api&&(!requested.startsWith('/api/community/')||req.headers['x-forestime-community']!==pageSession))
      return sendJson(res,403,{ok:false,error:'请从社区版启动页重新进入。'});
    if(api)checkProfile();
    const pathname=api?requested.replace('/api/community/','/api/'):requested;

    if (req.method === 'GET' && pathname === '/api/data') {
      const { state, diary, homeState, hasHomeState, homeReadOnly } = loadAll();
      return sendJson(res, 200, { ok: true, state, diary, homeState, hasHomeState, homeReadOnly, dataDir: process.env.FORESTIME_COMMUNITY_DATA_DIR?'Community / custom':'./community-web-data' });
    }
    if (req.method === 'POST' && pathname === '/api/save') {
      const buf = await readBody(req, 32 * 1024 * 1024);
      const payload = cleanData(JSON.parse(buf.toString('utf8')));
      loadAll(); // 不允许用错误页面的空档覆盖无法解码的历史。
      if (payload.homeState !== undefined && payload.homeState !== null) {
        const curHome = loadHomeRaw();
        if ((curHome.exists && isHomeReadOnly(curHome.raw)) || isHomeReadOnly(payload.homeState)) {
          return sendJson(res, 409, { ok: false, readOnly: true, error: '书房扩展数据来自更新版本，已开启只读保护，拒绝有损写回。' });
        }
        const file=path.join(DATA_DIR,'home-state.json');
        const snapshot=path.join(DATA_DIR,'upgrade-backups','before-1.37','home-state.json');
        if (fs.existsSync(file)) {
          if (!curHome.exists) return sendJson(res,409,{ok:false,readOnly:true,error:'原林地存档无法读取，已停止覆盖。'});
          if (!fs.existsSync(snapshot)) atomicWrite(snapshot,fs.readFileSync(file));
        }
        atomicWrite(file, JSON.stringify(sanitizeHomeState(payload.homeState)));
      }
      if (payload.state) atomicWrite(path.join(DATA_DIR, 'state.json'), JSON.stringify(sanitizeState(payload.state)));
      if (payload.diary) atomicWrite(path.join(DATA_DIR, 'three-lines.json'), JSON.stringify(sanitizeDiary(payload.diary)));
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'GET' && pathname === '/api/export-zip') {
      const { state, diary, homeState, hasHomeState, homeReadOnly, homeRawText } = loadAll();
      const clean = sanitizeState(state);
      delete clean.TreePin; delete clean.TreeRoundSession; delete clean.TreeRoundMs;
      const incParam = url.searchParams.get('includeProjects');
      const incHomeParam = url.searchParams.get('includeHome');
      const includeHome = incHomeParam === '1' || incHomeParam === 'true';
      if (incParam !== '1' && incParam !== 'true') {
        delete clean.ProjectBook;
        delete clean.DraftProjectChoice;
        if (clean.NextWork && typeof clean.NextWork === 'object') delete clean.NextWork.ProjectChoice;
        clean.Digests.Reports = clean.Digests.Reports.filter(row => !row?.Value?.UsesProjects && !row?.UsesProjects);
      }
      for (const k of HOME_LOCAL_ONLY_KEYS) delete clean[k];
      if (clean.Cloud && typeof clean.Cloud === 'object') {
        clean.Cloud.Enabled = false;
        clean.Cloud.PendingDiary = null;
      }
      if (clean.Timer && clean.Timer.State === 1) {
        clean.Timer.State = 0;
        clean.Timer.IsBreak = false;
        clean.Timer.IsLongBreak = false;
        clean.Timer.IsBreakDelay = false;
        clean.Timer.IsReminderDelay = false;
      }
      clean.TravelerStyle = null;
      clean.WalkFlightMode = null;
      const exportedHome = includeHome && hasHomeState ? homeState : null;
      const sum = summarize(clean, diary, exportedHome);
      const manifest = {
        App: 'Forestime', Format: 1, ExportedUtc: new Date().toISOString(),
        Trees: sum.trees, Tasks: sum.tasks, DiaryDays: sum.diaryDays,
        Places: sum.places, Keepsakes: sum.keepsakes, Waypoints: sum.waypoints,
        Projects: sum.projects, ProjectAssignments: sum.projectAssignments,
        IncludesProjects: sum.includesProjects,
        Milestones: sum.milestones,
        NatureNotes: sum.natureNotes,
        ReadingReviews: sum.readingReviews,
        LeisureFieldGuide: sum.leisureFieldGuide,
        IncludesHome: sum.includesHome
      };
      const zipEntries = [
        { name: 'manifest.json', data: JSON.stringify(manifest) },
        { name: 'state.json', data: JSON.stringify(clean) },
        { name: 'three-lines.json', data: JSON.stringify(diary) }
      ];
      if (includeHome && hasHomeState) {
        zipEntries.push({
          name: 'home-state.json',
          data: homeReadOnly && homeRawText ? homeRawText : JSON.stringify(homeState)
        });
      }
      const zip = buildZip(zipEntries);
      const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="Forestime-backup-${stamp}.zip"`,
        'Cache-Control': 'no-store',
        'Content-Length': zip.length
      });
      return res.end(zip);
    }
    if (req.method === 'POST' && pathname === '/api/import-preview') {
      const buf = await readBody(req, 64 * 1024 * 1024);
      const fname = (req.headers['x-file-name'] || '').toString().toLowerCase();
      let stateObj = null, diaryObj = null, homeObj = null, hasDiary = false, hasHomeState = false;
      if (fname.endsWith('.zip') || (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b)) {
        const files = readZip(buf);
        const sBuf = files.get('state.json');
        if (!sBuf) return sendJson(res, 400, { ok: false, error: '压缩包内未找到 state.json' });
        stateObj = transferState(JSON.parse(sBuf.toString('utf8').replace(/^\uFEFF/, '')));
        const dBuf = files.get('three-lines.json');
        if (dBuf) { diaryObj = sanitizeDiary(JSON.parse(dBuf.toString('utf8').replace(/^\uFEFF/, ''))); hasDiary = true; }
        const hBuf = files.get('home-state.json');
        if (hBuf) { homeObj = sanitizeHomeState(JSON.parse(hBuf.toString('utf8').replace(/^\uFEFF/, ''))); hasHomeState = true; }
      } else {
        const parsed = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
        if (parsed && Array.isArray(parsed.Entries) && !parsed.Work) {
          // 单独导入 three-lines.json
          const cur = loadAll();
          stateObj = cur.state; diaryObj = sanitizeDiary(parsed); hasDiary = true;
        } else if (parsed && !parsed.Work && !Array.isArray(parsed.Entries) && (parsed.homeLayout || parsed.projectMilestones || parsed.companionPrefs || parsed.readingState || parsed.leisurePrefs || Number(parsed.schemaVersion) >= 1)) {
          // 单独导入 home-state.json
          const cur = loadAll();
          stateObj = cur.state; homeObj = sanitizeHomeState(parsed); hasHomeState = true;
        } else {
          stateObj = transferState(parsed);
        }
      }
      stateObj=transferState(stateObj);
      if(homeObj)cleanData(homeObj);
      const curAll = loadAll();
      const sum = summarize(stateObj, diaryObj || curAll.diary, hasHomeState ? homeObj : null);
      return sendJson(res, 200, {
        ok: true, ...sum, hasDiary, hasHomeState,
        state: stateObj, diary: hasDiary ? diaryObj : null, homeState: hasHomeState ? homeObj : null
      });
    }
    if (req.method === 'POST' && pathname === '/api/import-apply') {
      const buf = await readBody(req, 32 * 1024 * 1024);
      const payload = cleanData(JSON.parse(buf.toString('utf8')));
      if(payload.state)payload.state=transferState(payload.state);
      const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 17);
      const bakDir = path.join(DATA_DIR, 'import-backups', stamp);
      fs.mkdirSync(bakDir, { recursive: true });
      for (const f of ['state.json', 'three-lines.json', 'home-state.json']) {
        const src = path.join(DATA_DIR, f);
        if (fs.existsSync(src)) fs.copyFileSync(src, path.join(bakDir, f));
      }
      if (payload.state) {
        const clean = sanitizeState(payload.state);
        delete clean.TreePin; delete clean.TreeRoundSession; delete clean.TreeRoundMs;
        atomicWrite(path.join(DATA_DIR, 'state.json'), JSON.stringify(clean));
      }
      if (payload.diary) atomicWrite(path.join(DATA_DIR, 'three-lines.json'), JSON.stringify(sanitizeDiary(payload.diary)));
      if (payload.homeState !== undefined && payload.homeState !== null) {
        const homeObj = isHomeReadOnly(payload.homeState) ? payload.homeState : sanitizeHomeState(payload.homeState);
        atomicWrite(path.join(DATA_DIR, 'home-state.json'), JSON.stringify(homeObj));
      }
      return sendJson(res, 200, { ok: true, backupDir: 'import-backups/'+stamp });
    }
    if (req.method === 'POST' && pathname === '/api/shutdown') {
      sendJson(res, 200, { ok: true });
      setTimeout(() => process.exit(0), 200);
      return;
    }

    // 静态文件服务（严格限定在 APP_DIR 内，禁止路径穿越，合法静态资源零 403）
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const full = path.resolve(APP_DIR, rel);
    const insideApp = full === APP_DIR || full.startsWith(APP_DIR + path.sep);
    if (!insideApp || !/^(?:index\.html|style\.css|app\.js|walk\/[A-Za-z0-9.-]+\.(?:js|css|html|ogg))$/.test(rel)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(full).toLowerCase();
    if(!fs.realpathSync(full).startsWith(fs.realpathSync(APP_DIR)+path.sep))return sendJson(res,403,{ok:false});
    let content = fs.readFileSync(full);
    if(ext==='.html'){
      const marker='<meta name="forestime-profile" content="'+profileId+'">';
      const session=rel==='index.html'?'<meta name="forestime-session" content="'+pageSession+'">':'';
      content=Buffer.from(content.toString('utf8').replace('<head>','<head>'+marker+session));
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Content-Length': content.length
    });
    res.end(content);
  } catch (err) {
    sendJson(res, 400, { ok:false,error:'请检查社区档案、迁移文件版本或本机目录权限。' });
  }
});

const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx >= 0 && process.argv[portArgIdx + 1] ? Number(process.argv[portArgIdx + 1]) : NaN;
const requestedPort = Number.isInteger(cliPort) && cliPort >= 0 && cliPort <= 65535 ? cliPort : Number(process.env.FORESTIME_COMMUNITY_PORT || 0);
const noOpen = process.env.FORESTIME_COMMUNITY_NO_OPEN === '1' || process.argv.includes('--no-open');
server.listen(requestedPort, '127.0.0.1', () => {
  const port = server.address().port;
  const appUrl = `http://127.0.0.1:${port}/`;
  console.log('===============================================');
  console.log('  森时 Forestime Community · 社区版已启动');
  console.log('  访问地址: ' + appUrl);
  console.log('  数据目录: ' + (process.env.FORESTIME_COMMUNITY_DATA_DIR?'Community / custom':'community-web-data/'));
  console.log('  关闭此窗口即可退出森时（数据已自动保存在本机）');
  console.log('===============================================');
  if (!noOpen) {
    const cmd = process.platform === 'darwin' ? `open "${appUrl}"`
      : process.platform === 'win32' ? `start "" "${appUrl}"`
      : `xdg-open "${appUrl}"`;
    exec(cmd, () => {});
  }
});
