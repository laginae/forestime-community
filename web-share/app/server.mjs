// SPDX-License-Identifier: MPL-2.0
// 森时 Forestime · 零依赖跨平台离线本地服务器 (Node.js)
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = __dirname;
const ROOT_DIR = path.dirname(APP_DIR);
import { randomUUID } from 'node:crypto';
const DATA_DIR = process.env.FORESTIME_COMMUNITY_DATA_DIR
  ? path.resolve(process.env.FORESTIME_COMMUNITY_DATA_DIR)
  : path.join(ROOT_DIR, 'community-web-data');

// 独立档案只在空目录初始化。已有数据必须由用户主动选择迁移，不猜测来源。
const marker = '.forestime-community-web';
const profileId = initializeProfile();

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
    if(/^(?:__proto__|constructor|prototype|(?:mimo|openrouter|deepseek)?api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|cloudpassword|privatekey|coachpreviewunreviewed|personaluse|trainingenabled|routerpermissions|deepseekgrants|previewunreviewed)$/i.test(k))
      delete x[k];
    else cleanData(x[k],depth+1);
  }
  return x;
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
  let end = -1;
  for(let i=buf.length-22;i>=Math.max(0,buf.length-65557);i--){
    if(buf.readUInt32LE(i)===0x06054b50 && i+22+buf.readUInt16LE(i+20)===buf.length){end=i;break;}
  }
  check(end>=0 && buf.readUInt32LE(end+4)===0);
  const count=buf.readUInt16LE(end+10), start=buf.readUInt32LE(end+16);
  check(count>0 && count<=64 && count===buf.readUInt16LE(end+8) &&
    start+buf.readUInt32LE(end+12)===end && end-start<=65536);
  const files=new Map(), ranges=[];
  let pos=start, parent=null, remaining=57*MiB;
  for(let i=0;i<count;i++){
    check(pos+46<=end && buf.readUInt32LE(pos)===0x02014b50);
    const flags=buf.readUInt16LE(pos+8), method=buf.readUInt16LE(pos+10), crc=buf.readUInt32LE(pos+16);
    const packed=buf.readUInt32LE(pos+20), size=buf.readUInt32LE(pos+24);
    const len=buf.readUInt16LE(pos+28), extra=buf.readUInt16LE(pos+30), note=buf.readUInt16LE(pos+32);
    const off=buf.readUInt32LE(pos+42);
    check((flags&1)===0 && (method===0||method===8) && buf.readUInt16LE(pos+34)===0 &&
      pos+46+len+extra+note<=end && off+30<=start && buf.readUInt32LE(off)===0x04034b50);
    const bytes=buf.subarray(pos+46,pos+46+len);
    const label=decode(bytes).replace(/\\/g,'/');
    pos+=46+len+extra+note;
    const pieces=label.replace(/\/+$/,'').split('/'), base=pieces[pieces.length-1].toLowerCase();
    check(pieces.length<=3 && !pieces.some(x=>!x||x==='.'||x==='..'||/[\0:]/.test(x)));
    const begin=off+30+buf.readUInt16LE(off+26)+buf.readUInt16LE(off+28), finish=begin+packed;
    check(finish<=start && buf.readUInt16LE(off+8)===method && buf.readUInt16LE(off+6)===flags &&
      buf.readUInt16LE(off+26)===len && bytes.equals(buf.subarray(off+30,off+30+len)));
    check(!ranges.some(([a,b])=>off<b && finish>a));
    ranges.push([off,finish]);
    if(label.endsWith('/')||pieces[0]==='__MACOSX'||!Object.prototype.hasOwnProperty.call(limits,base))continue;
    const folder=pieces.length===1?'':pieces[0];
    check(pieces.length<=2 && !files.has(base) && (parent===null||folder===parent));
    parent=folder;
    const cap=Math.min(remaining,limits[base]);
    check(size>0 && size<=cap);
    const comp=buf.subarray(begin,finish);
    const data=method===0?comp:zlib.inflateRawSync(comp,{maxOutputLength:size});
    check(size===data.length && crc32(data)===crc);
    remaining-=data.length;
    files.set(base,data);
  }
  check(pos===end && files.has('state.json'));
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
  s.SyncPlanner=false;s.Digests.NumbersOnly=true;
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
  return out;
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

const MiB=1024*1024;
const parts={'state.json':32*MiB,'three-lines.json':16*MiB,'home-state.json':8*MiB};
const limits={...parts,'manifest.json':65536};
const fields={'state.json':'state','three-lines.json':'diary','home-state.json':'homeState'};
const policy="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'self'";
const token=crypto.randomBytes(32).toString('hex');
const pending=path.join(DATA_DIR,'.web-pending.json');
const publicPaths=new Set(['index.html','app.js','style.css','walk/index.html','walk/LICENSE','walk/CREDITS.txt']);
let preview=null;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const plain=x=>!!x && typeof x==='object' && !Array.isArray(x);
const pack=x=>Buffer.from(JSON.stringify(x));
class Rejected extends Error {
  constructor(message,status=400){super(message);this.status=status;}
}
function check(ok){if(!ok)throw new Rejected('文件格式、大小或校验值不符合要求，已取消操作。');}
function parse(b){const x=JSON.parse(decode(b));check(plain(x));return cleanData(x);}
function regular(dest,root=DATA_DIR){
  const steps=path.relative(root,dest).split(path.sep);
  check(steps.length && steps.every(x=>x && x!=='.' && x!=='..' && !x.includes(':')));
  let file=root;
  for(const [i,step] of steps.entries()){
    file=path.join(file,step);
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if(!stat)return null;
    check(!stat.isSymbolicLink());
    if(i+1===steps.length){
      check(stat.isFile() && fs.realpathSync(file)===file);
      return stat;
    }
    check(stat.isDirectory());
  }
}
function read(file,cap){
  const info=regular(file);
  if(!info)return null;
  check(info.size<=cap);
  const data=fs.readFileSync(file);
  check(info.size===data.length && data.length<=cap);
  return data;
}
function atomic(file,bytes) {
  regular(file);
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  regular(file);
  const tmp=path.join(path.dirname(file),'.write-'+crypto.randomBytes(12).toString('hex'));
  const fd=fs.openSync(tmp,'wx',0o600);
  try{
    try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    fs.renameSync(tmp,file);
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
function syncDir(){
  if(process.platform==='win32')return;
  const fd=fs.openSync(DATA_DIR,'r');
  try{fs.fsyncSync(fd);}catch(e){if(!['EINVAL','ENOTSUP'].includes(e.code))throw e;}finally{fs.closeSync(fd);}
}
function recover(){
  const meta=read(pending,4096);
  if(!meta)return;
  const old=parse(meta), saved=new Map();
  check(Object.keys(old).length);
  for(const [name,expected] of Object.entries(old)){
    check(Object.keys(parts).includes(name));
    const bytes=expected===null?null:read(path.join(DATA_DIR,'.web-before-'+name),parts[name]);
    check(expected===null || (bytes && hash(bytes)===expected));
    const dest=path.join(DATA_DIR,name);
    regular(dest);
    saved.set(dest,bytes);
  }
  for(const [file,bytes] of saved){
    if(bytes)atomic(file,bytes);else if(regular(file))fs.unlinkSync(file);
  }
  syncDir();fs.unlinkSync(pending);syncDir();
}
function validate(name,obj){
  check(plain(obj));
  if(name==='state.json'){
    check(plain(obj.Work) && (obj.Version===undefined || obj.Version===1));
    for(const key of ['Days','Trees','RestDays'])check(!(key in obj.Work)||Array.isArray(obj.Work[key]));
    for(const key of ['Notebook','Ideas'])check(!(key in obj)||(plain(obj[key])&&(!('Entries' in obj[key])||Array.isArray(obj[key].Entries))));
  }else if(name==='three-lines.json'){
    check(Array.isArray(obj.Entries)||plain(obj.Entries));
    check(sanitizeDiary(obj).Entries.length===Object.keys(obj.Entries).length);
  }else check(['homeLayout','projectMilestones','companionPrefs','readingState','leisurePrefs','schemaVersion'].some(k=>k in obj));
  return obj;
}
function snapshot(){
  checkProfile();
  recover();
  const raw={};
  for(const [name,max] of Object.entries(parts)){
    const buf=raw[name]=read(path.join(DATA_DIR,name),max);
    if(buf)validate(name,parse(buf));
  }
  return raw;
}
function revision(raw){return hash(Object.keys(parts).map(k=>raw[k]?hash(raw[k]):'-').join('|'));}
function loadAll(raw) {
  const state=sanitizeState(raw['state.json']?parse(raw['state.json']):defaultState());
  const diary=sanitizeDiary(raw['three-lines.json']?parse(raw['three-lines.json']):defaultDiary());
  const home=raw['home-state.json']?parse(raw['home-state.json']):null;
  const homeReadOnly=!!home && isHomeReadOnly(home);
  return {state,diary,homeState:homeReadOnly?home:sanitizeHomeState(home),hasHomeState:!!home,homeReadOnly};
}
function prepare(payload){
  check(Object.keys(payload).length && Object.keys(payload).every(key=>Object.values(fields).includes(key)));
  const fresh={};
  for(const [name,attr] of Object.entries(fields)){
    if(!(attr in payload))continue;
    const value=validate(name,payload[attr]);
    const bytes=pack(name==='state.json'?sanitizeState(value):name==='three-lines.json'?sanitizeDiary(value):sanitizeHomeState(value));
    check(bytes.length<=parts[name]);
    fresh[name]=bytes;
  }
  return fresh;
}
// 所有读写在 Node 事件循环的一次同步调用中完成。归档物与 Python 版共享相同恢复格式。
function commit(old,fresh,importing){
  checkProfile();
  if(importing){
    const stamp=new Date().toISOString().replace(/[-:T.Z]/g,'')+'-'+crypto.randomBytes(5).toString('hex');
    for(const [n,b] of Object.entries(old))if(b)atomic(path.join(DATA_DIR,'import-backups',stamp,n),b);
  }else if(fresh['home-state.json']){
    const h=old['home-state.json'];
    if((h&&isHomeReadOnly(parse(h)))||isHomeReadOnly(parse(fresh['home-state.json'])))
      throw new Rejected('林地存档来自更新版本，已启用只读保护。',409);
    const copy=path.join(DATA_DIR,'upgrade-backups','before-1.37','home-state.json');
    if(h&&!regular(copy))atomic(copy,h);
  }
  const before={};
  for(const n of Object.keys(fresh)){
    if(old[n])atomic(path.join(DATA_DIR,'.web-before-'+n),old[n]);
    before[n]=old[n]?hash(old[n]):null;
  }
  atomic(pending,pack(before));syncDir();
  try{
    for(const [n,b] of Object.entries(fresh))atomic(path.join(DATA_DIR,n),b);
    syncDir();
  }catch(err){recover();throw err;}
  fs.unlinkSync(pending);syncDir();
  return revision({...old,...fresh});
}
function stripDevice(s){
  for(const k of ['TreePin','TreeRoundSession','TreeRoundMs','StickyWindow','IdeaEditorWindow','MiniNoteWindow'])delete s[k];
  Object.assign(s,{Cloud:defaultState().Cloud,ShareDiary:false,SyncPlanner:false,DiaryForAi:false,Timer:null,
    MiniWidgetPositioned:false,MiniWidgetVisible:false,MiniWidgetTop:0,MiniWidgetLeft:0});
  Object.assign(s.Digests,{Automatic:false,Weekly:false,Monthly:false});
  if(plain(s.ProjectBook?.Flags))Object.assign(s.ProjectBook.Flags,{CoachPreviewUnreviewed:false,IncludeProjectsInAiReport:false});
  for(const note of s.Notebook.Entries)delete note.PlanLinkOmitted;
}
function previewImport(buf,raw) {
  const payload={};
  let verified=false;
  if(buf[0]===80 && buf[1]===75){
    const files=readZip(buf);
    if(files.has('manifest.json')){
      const meta=parse(files.get('manifest.json'));
      check(meta.App==='Forestime' && meta.Format===1);
      const keys=['StateDigest','DiaryDigest','HomeDigest'];
      if(keys.some(k=>k in meta)){
        Object.keys(parts).forEach((name,i)=>{
          const entry=files.get(name);
          check(entry?hash(decode(entry))===meta[keys[i]]:meta[keys[i]]==null);
        });
        verified=true;
      }
    }
    for(const [name,key] of Object.entries(fields))if(files.has(name))payload[key]=parse(files.get(name));
  }else{
    const obj=parse(buf);
    const name='Work' in obj?'state.json':'Entries' in obj?'three-lines.json':'home-state.json';
    check(buf.length<=parts[name]);
    payload[fields[name]]=obj;
  }
  if(payload.state){
    payload.state=sanitizeState(validate('state.json',payload.state));
    stripDevice(payload.state);
  }
  const fresh=prepare(payload);
  const {state,diary,homeState}=loadAll({...raw,...fresh});
  const hasHomeState=!!payload.homeState;
  const info=summarize(state,diary,hasHomeState?homeState:null);
  return {fresh,info:{...info,hasDiary:!!payload.diary,hasHomeState,verified}};
}
function exportZip(raw,url) {
  const {state,diary,homeState,hasHomeState,homeReadOnly}=loadAll(raw);
  const clean = sanitizeState(state);
  delete clean.TreePin; delete clean.TreeRoundSession; delete clean.TreeRoundMs;
  const incParam = url.searchParams.get('includeProjects');
  const incHomeParam = url.searchParams.get('includeHome');
  const includeHome = incHomeParam === '1' || incHomeParam === 'true';
  if (incParam !== '1' && incParam !== 'true') {
    delete clean.ProjectBook;
    delete clean.DraftProjectChoice;
    if (clean.NextWork && typeof clean.NextWork === 'object') delete clean.NextWork.ProjectChoice;
    for(const entry of clean.Planner?.Items||[])if(plain(entry?.Value))delete entry.Value.ProjectId;
    clean.Digests.Reports = clean.Digests.Reports.filter(row => !row?.Value?.UsesProjects && !row?.UsesProjects);
  }
  for (const k of HOME_LOCAL_ONLY_KEYS) delete clean[k];
  stripDevice(clean);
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
    IncludesHome: sum.includesHome, IncludesLocalExtensions: sum.includesHome
  };
  const zipEntries=[{name:'state.json',data:pack(clean)},{name:'three-lines.json',data:pack(diary)}];
  if(includeHome && hasHomeState){
    zipEntries.push({name:'home-state.json',data:homeReadOnly?Buffer.from(decode(raw['home-state.json'])):pack(homeState)});
  }
  zipEntries.forEach(({name,data},i)=>{
    check(data.length<=parts[name]);
    manifest[['StateDigest','DiaryDigest','HomeDigest'][i]]=hash(data);
  });
  return buildZip([{name:'manifest.json',data:pack(manifest)},...zipEntries]);
}
function allow(req,route){
  const host='127.0.0.1:'+server.address().port;
  const h=req.headers, origin=h.origin, site=h['sec-fetch-site'];
  const api=route.startsWith('/api/community/');
  const session=Buffer.from(h['x-forestime-community']||'');
  const headers=req.rawHeaders.filter((_,i)=>i%2===0).map(x=>x.toLowerCase());
  if(h.host!==host || !req.url.startsWith('/') || req.url.startsWith('//') || h['transfer-encoding'] ||
     ((origin!==undefined||req.method==='POST') && origin!=='http://'+host) ||
     ![undefined,'same-origin','none'].includes(site) ||
     ['host','origin','sec-fetch-site','x-forestime-community','content-type'].some(k=>headers.indexOf(k)!==headers.lastIndexOf(k)) ||
     (api && (site==='none'||session.length!==token.length||!crypto.timingSafeEqual(session,Buffer.from(token)))))
    throw new Rejected('本机会话无效，请从启动窗口重新打开。',403);
  if(req.method==='POST'){
    const mime=route==='/api/community/import-preview'?'application/octet-stream':'application/json';
    if((h['content-type']||'').split(';')[0].trim().toLowerCase()!==mime)
      throw new Rejected('不支持的文件类型。',415);
    const cap=['/api/community/save','/api/community/import-preview'].includes(route)?64*MiB:4096;
    const len=h['content-length'];
    check(/^[0-9]{1,8}$/.test(len) && Number(len)>0 && Number(len)<=cap);
    return Number(len);
  }
  return 0;
}
async function readBody(req,limit){
  const chunks=[];
  let length=0;
  for await(const b of req){
    length+=b.length;check(length<=limit);chunks.push(b);
  }
  check(length===limit);
  return Buffer.concat(chunks);
}
function local(req,res,url,buf){
  const route=url.pathname, post=req.method==='POST', get=req.method==='GET';
  if(post && route==='/api/community/shutdown'){
    server.close();
    server.closeIdleConnections?.();
    return sendJson(res,200,{ok:true});
  }
  const raw=snapshot(), rev=revision(raw);
  if(get && route==='/api/community/data'){
    res.setHeader('X-Forestime-Revision',rev);
    return sendJson(res,200,{ok:true,...loadAll(raw)});
  }
  if(req.headers['x-forestime-revision']!==rev)
    throw new Rejected('数据已更新，请保留尚未保存的内容，重新载入后再试。',409);
  if(get && route==='/api/community/export-zip'){
    const zip=exportZip(raw,url);
    const stamp=new Date().toISOString().replace(/[-:T]/g,'').slice(0,14);
    res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Forestime-backup-'+stamp+'.zip"','Content-Length':zip.length});
    return res.end(zip);
  }
  if(post && route==='/api/community/import-preview'){
    preview=null;
    const {fresh,info}=previewImport(buf,raw);
    const receipt=crypto.randomBytes(24).toString('hex');
    preview={fresh,rev,receipt,expires:performance.now()+600000};
    return sendJson(res,200,{ok:true,...info,receipt});
  }
  if(post && (route==='/api/community/save'||route==='/api/community/import-apply')){
    const value=parse(buf), importing=route==='/api/community/import-apply';
    if(importing && (!preview || preview.rev!==rev || preview.receipt!==value.receipt || performance.now()>preview.expires))
      throw new Rejected('备份预览已过期，请重新选择。',409);
    const stamp=commit(raw,importing?preview.fresh:prepare(value),importing);
    if(importing||stamp!==rev)preview=null;
    res.setHeader('X-Forestime-Revision',stamp);
    return sendJson(res,200,{ok:true});
  }
  throw new Rejected('找不到资源。',404);
}

function sendJson(res,status,obj){
  const body=pack(obj);
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':body.length});
  res.end(body);
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',policy);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    const route=url.pathname;
    const length=allow(req,route);
    if(route.startsWith('/api/community/')){
      const body=length?await readBody(req,length):null;
      return local(req,res,url,body);
    }
    const key=route==='/'?'index.html':route.slice(1);
    if(req.method!=='GET'||(!publicPaths.has(key)&&!/^walk\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,80}\.(js|css|ogg)$/.test(key)))
      throw new Rejected('找不到资源。',404);
    const file=path.join(APP_DIR,key);
    if(!regular(file,APP_DIR))throw new Rejected('找不到资源。',404);
    let content=fs.readFileSync(file);
    if(key==='walk/index.html')content=Buffer.from(content.toString('utf8').replace('COMMUNITY_PROFILE_ID',profileId));
    if(key==='index.html')content=Buffer.from(content.toString('utf8').replace('FORESTIME_WEB_SESSION',token).replace('COMMUNITY_PROFILE_ID',profileId));
    res.writeHead(200,{'Content-Type':MIME[path.extname(key)]||'text/plain; charset=utf-8','Content-Length':content.length});
    res.end(content);
  }catch(e){
    sendJson(res,e instanceof Rejected?e.status:400,{ok:false,error:e instanceof Rejected?e.message:'未能安全读写，请检查本机数据、备份文件或可用空间。'});
  }
});
server.setTimeout(20000);

// 两种启动器共享数据目录时只允许一个写入者。仅回收退出进程遗留的标记。
function ownFolder(){
  const file=path.join(DATA_DIR,'.web-owner');
  const mine=pack({pid:process.pid,nonce:crypto.randomBytes(12).toString('hex')});
  for(let n=0;n<2;n++){
    try{
      fs.writeFileSync(file,mine,{flag:'wx',mode:0o600});
      process.on('exit',()=>{if(read(file,512)?.equals(mine))fs.unlinkSync(file);});
      return;
    }catch(e){
      if(e.code!=='EEXIST')throw e;
      const old=read(file,512);
      if(!old)continue;
      if(!old.length)break;
      const {pid}=parse(old);
      if(!Number.isInteger(pid)||pid<1||pid>=2147483647)break;
      try{process.kill(pid,0);break;}catch(error){if(error.code!=='ESRCH')break;}
      if(!read(file,512)?.equals(old))break;
      fs.unlinkSync(file);
    }
  }
  console.error('此数据目录已由另一个森时服务使用。请先关闭原服务。');
  process.exit(1);
}
ownFolder();
const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx >= 0 && process.argv[portArgIdx + 1] ? Number(process.argv[portArgIdx + 1]) : NaN;
const requestedPort = Number.isInteger(cliPort) && cliPort >= 0 && cliPort <= 65535 ? cliPort : Number(process.env.FORESTIME_COMMUNITY_PORT || 0);
const noOpen = process.env.FORESTIME_COMMUNITY_NO_OPEN === '1' || process.argv.includes('--no-open');
server.listen(requestedPort, '127.0.0.1', () => {
  const port = server.address().port;
  const appUrl = `http://127.0.0.1:${port}/`;
  console.log('===============================================');
  console.log('  森时 · 社区离线版已启动 / Forestime Community is running');
  console.log('  访问地址: ' + appUrl);
  console.log('  默认数据目录为 community-web-data，自定义路径以启动配置为准。Default folder unless overridden: community-web-data.');
  console.log('  关闭此窗口即可退出森时（数据已自动保存在本机）');
  console.log('===============================================');
  if (!noOpen) {
    const cmd = process.platform === 'darwin' ? `open "${appUrl}"`
      : process.platform === 'win32' ? `start "" "${appUrl}"`
      : `xdg-open "${appUrl}"`;
    exec(cmd, () => {});
  }
});
