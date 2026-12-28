// SPDX-License-Identifier: MPL-2.0
// v1.33 (L05-UI): Unified Leisure Activity Coordinator & Calm UI Controller
// (Boating / Fish-Watching & Casual Angling / Woodland Cycling + Optional Calm Field Guide).
// Strict CSP: ZERO runtime style tags (styles live exclusively in walk.css),
// ZERO raw HTML markup injection (pure textContent + SVG DOM nodes ONLY), WebView->Host commands strictly <= 240 chars
// aligned 1:1 with frozen #331 LeisureBridge contract, full ModeHub single-controller arbitration,
// orange-cat wait-spot handoff, 0-hold keyboard+mouse controls, winter-ice clear explanation,
// T33 enabled=false rollback hide, photo/sample/revoke hidden-DOM purge, and 0-leak dispose.

import { LIVE_MODES, TOP_SURFACES } from './modehub.js';
import {
  LEISURE_ANCHORS,
  SAFE_SPOT_KEYS,
  WINTER_BOAT_REASON,
  WINTER_ANGLING_REASON,
  seasonKeyFromIndex,
  getWaterAvailability,
  findNearestSafeGround,
  resolveSafeSpot,
  getLeisurePetWaitSpot
} from './leisurenav.js';

export const MAX_LEISURE_COMMAND_LEN = 240;
export const LEISURE_KINDS = Object.freeze(['boat', 'fish', 'bike']);
export const BOAT_ROUTES = Object.freeze(['shore-loop', 'free']);
export const BIKE_ROUTES = Object.freeze(['cabin-bamboo-lake', 'free']);
export const ANGLING_MODES = Object.freeze(['watch', 'cast']);
export const LEISURE_SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
export const LEISURE_REGIONS = Object.freeze([
  'cabin', 'porch', 'valley', 'sakura', 'bamboo', 'autumn', 'hotspring',
  'coast', 'wetland', 'clouds', 'underground', 'ruins', 'library', 'grove',
  'cove', 'lake', 'shore', 'academy'
]);

export const ENTRY_KEYS_BY_KIND = Object.freeze({
  boat: Object.freeze([
    'boat.cove-launch',
    'boat.reed-loop',
    'boat.mirror-glide',
    'boat.dusk-lantern',
    'boat.rain-ripples',
    'boat.winter-shore'
  ]),
  fish: Object.freeze([
    'fish.koi-kohaku',
    'fish.koi-yamabuki',
    'fish.koi-sanke',
    'fish.koi-shusui',
    'fish.shore-watch',
    'fish.gentle-release',
    'fish.winter-ice-view'
  ]),
  bike: Object.freeze([
    'bike.cabin-start',
    'bike.bamboo-breeze',
    'bike.lake-shore',
    'bike.loop-complete',
    'bike.auto-cruise',
    'bike.safe-dismount'
  ])
});

const ENTRY_LABELS = Object.freeze({
  'boat.cove-launch': Object.freeze({ title: '樱湾启航', note: '从樱湾木码头轻推双桨离岸。' }),
  'boat.reed-loop': Object.freeze({ title: '芦影环湾', note: '绕芦苇浮标徐行一周，风平水静。' }),
  'boat.mirror-glide': Object.freeze({ title: '澄湾滑行', note: '收桨任轻舟借余势静静滑过水面。' }),
  'boat.dusk-lantern': Object.freeze({ title: '暮色舟灯', note: '傍晚微光里，船头提灯映照湖波。' }),
  'boat.rain-ripples': Object.freeze({ title: '微雨涟漪', note: '轻雨落在樱湾水面，细纹层层漾开。' }),
  'boat.winter-shore': Object.freeze({ title: '冬岸观冰', note: '冬日冰封水面，在岸边静看雪岸银波。' }),
  'fish.koi-kohaku': Object.freeze({ title: '红白锦鲤', note: '素白游鱼配朱红背纹，绕栈台缓游。' }),
  'fish.koi-yamabuki': Object.freeze({ title: '山吹黄金锦鲤', note: '暖金色鳞影在碧水中悠然摆尾。' }),
  'fish.koi-sanke': Object.freeze({ title: '大正三色锦鲤', note: '白底点染朱红与墨斑，神态从容。' }),
  'fish.koi-shusui': Object.freeze({ title: '秋水青背锦鲤', note: '青蓝背脊伴暖橘侧影，在水下划出弧线。' }),
  'fish.shore-watch': Object.freeze({ title: '临水纯观鱼', note: '不抛线、不等待，静坐栈台看鱼群起涟。' }),
  'fish.gentle-release': Object.freeze({ title: '轻赏放回', note: '轻收竹竿赏罢片刻，将锦鲤放回深水。' }),
  'fish.winter-ice-view': Object.freeze({ title: '冬水寒景', note: '冬日冰面静寂，临岸凭栏小憩片刻。' }),
  'bike.cabin-start': Object.freeze({ title: '木屋启骑', note: '从木屋门前车架出发，微风拂面。' }),
  'bike.bamboo-breeze': Object.freeze({ title: '竹缘听风', note: '骑行掠过幽深竹海边缘，翠影随轮转动。' }),
  'bike.lake-shore': Object.freeze({ title: '湖岸缓行', note: '沿湖岸草坡慢骑，水天相映。' }),
  'bike.loop-complete': Object.freeze({ title: '林径满环', note: '完整骑行「木屋 → 竹缘 → 湖岸」归来。' }),
  'bike.auto-cruise': Object.freeze({ title: '免按自动巡航', note: '松开双手，随林间单车沿环线自在巡游。' }),
  'bike.safe-dismount': Object.freeze({ title: '安全下车停放', note: '平稳减速停驻干爽平地，收心返程。' })
});

const KIND_LABELS = Object.freeze({ boat: '划船', fish: '观鱼垂钓', bike: '林间骑行' });
const SEASON_LABELS = Object.freeze({ spring: '春日', summer: '盛夏', autumn: '金秋', winter: '冬雪' });
const REGION_LABELS = Object.freeze({
  cabin: '林间木屋', porch: '木屋门前', valley: '晨曦山谷', sakura: '樱花湖畔',
  bamboo: '幽深竹海', autumn: '金秋高原', hotspring: '雪山温泉', coast: '海滨小镇',
  wetland: '萤火湿地', clouds: '云上群岛', underground: '地下世界', ruins: '古老遗迹',
  library: '个人图书馆', grove: '工作林径', cove: '樱花湖湾', lake: '静湖岸边',
  shore: '观鱼岸畔', academy: '临水书院'
});

const DEFAULT_PREFS = Object.freeze({
  schemaVersion: 1,
  enabled: true,
  reducedMotion: false,
  autoCruiseDefault: false,
  preferredBoatRoute: 'shore-loop',
  preferredBikeRoute: 'cabin-bamboo-lake',
  anglingMode: 'watch',
  soundEnabled: true,
  soundEffective: true,
  lastSafeSpot: 'cabin-porch',
  safeSpotRecovered: false,
  revision: 0,
  updatedUtcTicks: 0
});

// ---------------------------------------------------------------------------
// Sanitization & Frozen <=240-Char Command Builders (Contract #331)
// ---------------------------------------------------------------------------
function toSafeInt(v, fallback = 0) {
  return Number.isSafeInteger(v) && v >= 0 ? v : fallback;
}

function finishLeisureCmd(parts) {
  const cmd = parts.join('|');
  return cmd.length <= MAX_LEISURE_COMMAND_LEN ? cmd : null;
}

export function normalizeLeisurePrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const enabled = src.enabled !== undefined ? !!src.enabled : true;
  const reducedMotion = !!src.reducedMotion;
  const autoCruiseDefault = !!src.autoCruiseDefault;
  const soundEnabled = src.soundEnabled !== undefined ? !!src.soundEnabled : true;
  const preferredBoatRoute = BOAT_ROUTES.includes(src.preferredBoatRoute) ? src.preferredBoatRoute : 'shore-loop';
  const preferredBikeRoute = BIKE_ROUTES.includes(src.preferredBikeRoute) ? src.preferredBikeRoute : 'cabin-bamboo-lake';
  const anglingMode = ANGLING_MODES.includes(src.anglingMode) ? src.anglingMode : 'watch';
  const rawSpot = typeof src.lastSafeSpot === 'string' ? src.lastSafeSpot : 'cabin-porch';
  const spotValid = SAFE_SPOT_KEYS.includes(rawSpot);
  const lastSafeSpot = spotValid ? rawSpot : 'cabin-porch';
  const safeSpotRecovered = !!(src.safeSpotRecovered || (!spotValid && src.lastSafeSpot !== undefined && src.lastSafeSpot !== ''));
  return {
    schemaVersion: Number.isSafeInteger(src.schemaVersion) && src.schemaVersion > 0 ? src.schemaVersion : 1,
    enabled,
    reducedMotion,
    autoCruiseDefault,
    preferredBoatRoute,
    preferredBikeRoute,
    anglingMode,
    soundEnabled,
    soundEffective: enabled && soundEnabled,
    lastSafeSpot,
    safeSpotRecovered,
    revision: toSafeInt(src.revision, 0),
    updatedUtcTicks: Number.isFinite(src.updatedUtcTicks) ? src.updatedUtcTicks : 0
  };
}

export function normalizeFieldGuide(list, safeOnly = false) {
  if (safeOnly || !Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < list.length && out.length < 256; i++) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const kind = LEISURE_KINDS.includes(it.kind) ? it.kind : '';
    const entryKey = typeof it.entryKey === 'string' ? it.entryKey : '';
    if (!kind || !ENTRY_KEYS_BY_KIND[kind]?.includes(entryKey)) continue;
    if (seen.has(entryKey)) continue;
    seen.add(entryKey);
    const regionKey = LEISURE_REGIONS.includes(it.regionKey) ? it.regionKey : 'valley';
    const season = LEISURE_SEASONS.includes(it.season) ? it.season : 'spring';
    const dateKey = typeof it.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.dateKey) ? it.dateKey : '';
    out.push({ entryKey, kind, dateKey, regionKey, season });
  }
  return out;
}

export function buildLeisureSyncCommand(session, rev, seq) {
  return finishLeisureCmd(['leisure', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'sync']);
}

export function buildLeisurePrefsCommand(session, rev, seq, prefs) {
  const p = normalizeLeisurePrefs(prefs);
  return finishLeisureCmd([
    'leisure', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'prefs',
    p.enabled ? 1 : 0,
    p.reducedMotion ? 1 : 0,
    p.autoCruiseDefault ? 1 : 0,
    p.soundEnabled ? 1 : 0,
    p.anglingMode,
    p.preferredBoatRoute,
    p.preferredBikeRoute
  ]);
}

export function buildLeisureGuideCommand(session, rev, seq, kind, entryKey, regionKey = 'valley', season = 'spring') {
  if (!LEISURE_KINDS.includes(kind)) return null;
  if (!ENTRY_KEYS_BY_KIND[kind]?.includes(entryKey)) return null;
  const reg = LEISURE_REGIONS.includes(regionKey) ? regionKey : 'valley';
  const sea = LEISURE_SEASONS.includes(season) ? season : 'spring';
  return finishLeisureCmd([
    'leisure', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'guide',
    kind, entryKey, reg, sea
  ]);
}

export function buildLeisureSafeCommand(session, rev, seq, spotKey) {
  if (!SAFE_SPOT_KEYS.includes(spotKey)) return null;
  return finishLeisureCmd([
    'leisure', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'safe', spotKey
  ]);
}

export function buildLeisureResetCommand(session, rev, seq) {
  return finishLeisureCmd(['leisure', toSafeInt(session), toSafeInt(rev), toSafeInt(seq), 'reset']);
}

function makeEl(tag, cls = '', text = null, parent = null) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  if (parent) parent.append(el);
  return el;
}

function makeLeisureSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  // Calm wave + boat/bicycle horizon motif (pure vector SVG DOM nodes)
  const p1 = document.createElementNS(ns, 'path');
  p1.setAttribute('d', 'M3 16c2.2 0 2.8-1.6 4.5-1.6S9.8 16 12 16s2.8-1.6 4.5-1.6S18.8 16 21 16');
  const p2 = document.createElementNS(ns, 'path');
  p2.setAttribute('d', 'M5 12h14l-2.2 2.4H7.2L5 12z');
  const p3 = document.createElementNS(ns, 'path');
  p3.setAttribute('d', 'M12 5v7M12 5l4.2 4.5H12');
  svg.append(p1, p2, p3);
  return svg;
}

function localTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// Unified Leisure Activity Coordinator & UI (L05-UI / T26–T33)
// ---------------------------------------------------------------------------
export class LeisureController {
  constructor(park, opts = {}) {
    this.park = park || null;
    this.modeHub = opts.modeHub || park?.modeHub || null;
    this.watercraft = opts.watercraft || park?.watercraft || null;
    this.angling = opts.angling || park?.angling || null;
    this.cycling = opts.cycling || park?.cycling || null;
    this.sendRaw = typeof opts.sendRaw === 'function' ? opts.sendRaw : null;
    this.onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    this.onAudio = typeof opts.onAudio === 'function' ? opts.onAudio : null;
    this.onAudioConfig = typeof opts.onAudioConfig === 'function' ? opts.onAudioConfig : null;
    this.onStopAudio = typeof opts.onStopAudio === 'function' ? opts.onStopAudio : null;
    this.onExitReplay = typeof opts.onExitReplay === 'function' ? opts.onExitReplay : null;
    this.onClosePanels = typeof opts.onClosePanels === 'function' ? opts.onClosePanels : null;
    this.onPrefsChange = typeof opts.onPrefsChange === 'function' ? opts.onPrefsChange : null;

    // Host-synced state (#331)
    this.session = 0;
    this.rev = 0;
    this.todayDateKey = localTodayKey();
    this.sampleMode = false;
    this.readOnly = false;
    this.readOnlyReason = '';
    this.photoMasked = false;
    this.prefs = normalizeLeisurePrefs(opts.initialPrefs || DEFAULT_PREFS);
    this.fieldGuide = [];

    // Pending command & rollback tracking
    this._localSeq = 0;
    this._pendingReq = null;
    this._saveTimer = 0;
    this._msgClearTimer = 0;
    this.saveState = 'idle';
    this.saveMessage = '';

    // UI & Activity coordination state
    this.activeMode = null; // null | 'boat' | 'fish' | 'bike'
    this.drawerOpen = false;
    this.activeTab = 'boat'; // 'boat' | 'fish' | 'bike' | 'guide'
    this._hudSyncAccum = 0;
    this._lastHudStamp = '';
    this._lastHazardText = '';
    this._lastObservedSeason = this.park?.season ?? 1;
    this._lastObservedTotal = this.park?.total ?? 0;
    this._suppressExitReentry = false;

    // DOM references (strict CSP: zero runtime style tags, pure textContent!)
    this._topBtn = null;
    this._drawerEl = null;
    this._hudBarEl = null;
    this._hazardEl = null;
    this._unsubs = [];
    this._disposed = false;

    this._registerModeHub();
    if (typeof document !== 'undefined') {
      this._mountTopButton();
      this._mountFooterHud();
    }
    this._applyPrefsToEngines();
  }

  attachControllers({ watercraft = null, angling = null, cycling = null } = {}) {
    if (watercraft) this.watercraft = watercraft;
    if (angling) this.angling = angling;
    if (cycling) this.cycling = cycling;
    this._applyPrefsToEngines();
  }

  _getWatercraft() { return this.watercraft || this.park?.watercraft || null; }
  _getAngling() { return this.angling || this.park?.angling || null; }
  _getCycling() { return this.cycling || this.park?.cycling || null; }

  _nextSeq() {
    if (this.modeHub) return this.modeHub.nextRequestSeq();
    this._localSeq += 1;
    return this._localSeq;
  }

  // -------------------------------------------------------------------------
  // ModeHub Single-Controller Arbitration & Orange Cat Wait-Spot Handoff (T31)
  // -------------------------------------------------------------------------
  _registerModeHub() {
    if (!this.modeHub) return;

    this._unsubs.push(this.modeHub.registerLayer('leisure-drawer', {
      priority: 36,
      isOpen: () => this.drawerOpen,
      close: ({ immediate }) => {
        if (this.drawerOpen) this.closeDrawer({ immediate: !!immediate });
      }
    }));

    // Register BOAT & FISH sub-modes on ModeHub (BIKE is registered by CyclingController)
    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.BOAT, {
      onEnter: () => {
        this._parkCompanion('boat');
      },
      onExit: ({ immediate, reason }) => {
        this._releaseCompanion('boat');
        this.onStopAudio?.();
        const wc = this._getWatercraft();
        if (wc && wc.active && !this._suppressExitReentry) {
          if (immediate || reason === 'break-end' || reason === 'context-lost' || reason === 'switch') {
            wc.forceStop?.(reason || 'mode-exit');
          } else {
            wc.dockAndExit?.({ reason: reason || 'mode-exit' });
          }
        }
        if (this.activeMode === 'boat') {
          this.activeMode = null;
          this._syncChrome();
        }
      },
      onEscape: () => {
        if (this.activeMode === 'boat') {
          this.stopActive('esc');
          return true;
        }
        return false;
      },
      onBlur: () => {
        this._getWatercraft()?.clearInput?.();
        this.onStopAudio?.();
      },
      onBreakEnd: ({ reason }) => {
        this.forceExitToBreakEnd(reason || 'break-end');
      },
      onContextLost: () => {
        this.forceExitToBreakEnd('context-lost');
      }
    }));

    this._unsubs.push(this.modeHub.registerSubMode(LIVE_MODES.FISH, {
      onEnter: () => {
        this._parkCompanion('fish');
      },
      onExit: ({ immediate, reason }) => {
        this._releaseCompanion('fish');
        this.onStopAudio?.();
        const ang = this._getAngling();
        if (ang && ang.active && !this._suppressExitReentry) {
          if (immediate || reason === 'break-end' || reason === 'context-lost' || reason === 'switch') {
            ang.forceStop?.(reason || 'mode-exit');
          } else {
            ang.stop?.(reason || 'mode-exit');
          }
        }
        if (this.activeMode === 'fish') {
          this.activeMode = null;
          this._syncChrome();
        }
      },
      onEscape: () => {
        if (this.activeMode === 'fish') {
          this.stopActive('esc');
          return true;
        }
        return false;
      },
      onBlur: () => {
        this.onStopAudio?.();
      },
      onBreakEnd: ({ reason }) => {
        this.forceExitToBreakEnd(reason || 'break-end');
      },
      onContextLost: () => {
        this.forceExitToBreakEnd('context-lost');
      }
    }));

    this._unsubs.push(this.modeHub.onHook('after-mode-change', ({ to }) => {
      if (to === LIVE_MODES.BOAT || to === LIVE_MODES.FISH || to === LIVE_MODES.BIKE) {
        this.activeMode = to;
      } else if (this.activeMode) {
        this.activeMode = null;
        this.onStopAudio?.();
      }
      this._syncAudioActive();
      this._syncChrome();
    }));

    this._unsubs.push(this.modeHub.onHook('break-end', ({ reason }) => {
      this.forceExitToBreakEnd(reason || 'break-end');
    }));

    this._unsubs.push(this.modeHub.onHook('privacy-change', ({ active }) => {
      this.setPhotoPrivacy(!!active);
    }));

    this._unsubs.push(this.modeHub.onHook('surface-change', ({ to }) => {
      if (to === TOP_SURFACES.COACH || to === TOP_SURFACES.REPLAY) {
        this.forceExitToBreakEnd('surface:' + to);
      } else if (to === TOP_SURFACES.SAMPLE) {
        this.setSampleMode(true);
      } else if (to === TOP_SURFACES.LIVE && this.sampleMode) {
        this.setSampleMode(false);
      }
    }));

    this._unsubs.push(this.modeHub.onHook('blur', () => {
      this._getWatercraft()?.clearInput?.();
      this._getCycling()?.setVirtualControls?.({ throttle: 0, brake: 0, steer: 0 });
      this.onStopAudio?.();
    }));

    this._unsubs.push(this.modeHub.onHook('context-lost', () => {
      this.forceExitToBreakEnd('context-lost');
    }));
  }

  _parkCompanion(activity) {
    const comp = this.park?.companion;
    if (!comp) return;
    const spot = getLeisurePetWaitSpot(activity, this.park);
    if (typeof comp.parkAtWaitSpot === 'function') {
      comp.parkAtWaitSpot(spot, 'leisure-' + activity);
    }
  }

  _releaseCompanion(activity) {
    const comp = this.park?.companion;
    if (!comp) return;
    if (typeof comp.clearWaitSpot === 'function') {
      comp.clearWaitSpot('leisure-' + activity);
    }
  }

  _prepareExclusiveEntry(targetKind) {
    if (this._disposed) return { ok: false, reason: 'disposed' };
    if (!this.prefs.enabled) {
      this.onNotice?.('漫游活动当前已关闭，可在设置中重新开启');
      return { ok: false, reason: 'disabled' };
    }
    if (this.modeHub?.surface === TOP_SURFACES.COACH) {
      return { ok: false, reason: 'coach-active' };
    }
    if (this.modeHub?.surface === TOP_SURFACES.REPLAY) {
      this.onExitReplay?.();
    }
    this.onClosePanels?.();

    // Close competing right-side drawers & sub-modes cleanly (T31 full mutual exclusion!)
    const p = this.park;
    if (p) {
      if (p.cabinHome?.decorateOpen) p.cabinHome.cancel?.({ immediate: true });
      if (p.study?.cardOpen) p.study.close?.({ immediate: true });
      if (p.companion?.panelOpen) p.companion.closePanel?.({ immediate: true });
      if (p.academy?.panelOpen) p.academy.close?.({ immediate: true, reason: 'leisure-switch' });
      p.cancelWarp?.();
      p.stopWeekTour?.();
      p.stopCinematic?.('leisure');
      p.cancelEmote?.('leisure');
      if (p.flight?.active) p.flight.end?.();
      if (p.indoor) p.leave?.(false);
      if (p.seated) p.stand?.();
      if (p.mode === 'sit' || p.mode === 'auto') p.setMode?.('free');
      p.keys?.clear?.();
    }

    // Stop any other active leisure engine before switching
    if (this.activeMode && this.activeMode !== targetKind) {
      this.stopActive('switch');
    }
    return { ok: true };
  }

  // -------------------------------------------------------------------------
  // Start / Stop / ForceExit for Boat, Fish-Watch/Angling, Cycling
  // -------------------------------------------------------------------------
  startBoating(opts = {}) {
    const prep = this._prepareExclusiveEntry('boat');
    if (!prep.ok) return false;
    const wc = this._getWatercraft();
    if (!wc) return false;

    const avail = getWaterAvailability(this.park, 'cove-dock');
    if (!avail.available) {
      // Winter frozen or unavailable water: NEVER enter boat mode, move cleanly to shore view + explain!
      this.closeDrawer({ immediate: false });
      wc.start({
        routeMode: opts.routeMode || this.prefs.preferredBoatRoute,
        autoCruise: opts.autoCruise !== undefined ? !!opts.autoCruise : this.prefs.autoCruiseDefault,
        reducedMotion: this.prefs.reducedMotion || !!this.park?.soft,
        soundEnabled: this.prefs.soundEffective
      });
      this._syncChrome();
      return false;
    }

    this.closeDrawer({ immediate: true });
    if (this.modeHub) {
      const enterRes = this.modeHub.enterLiveMode(LIVE_MODES.BOAT, { allowSample: true, reason: opts.reason || 'leisure-boat' });
      if (!enterRes.ok) return false;
    } else {
      this._parkCompanion('boat');
    }

    const res = wc.start({
      routeMode: opts.routeMode || this.prefs.preferredBoatRoute,
      autoCruise: opts.autoCruise !== undefined ? !!opts.autoCruise : this.prefs.autoCruiseDefault,
      reducedMotion: this.prefs.reducedMotion || !!this.park?.soft,
      soundEnabled: this.prefs.soundEffective
    });
    if (!res || !res.ok) {
      if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.BOAT) {
        this.modeHub.exitLiveMode('boat-unavailable', { immediate: true });
      }
      this._releaseCompanion('boat');
      this.activeMode = null;
      this._syncChrome();
      return false;
    }

    this.activeMode = 'boat';
    this._syncAudioActive();
    this._syncChrome();
    return true;
  }

  startAngling(opts = {}) {
    const prep = this._prepareExclusiveEntry('fish');
    if (!prep.ok) return false;
    const ang = this._getAngling();
    if (!ang) return false;

    this.closeDrawer({ immediate: true });
    if (this.modeHub) {
      const enterRes = this.modeHub.enterLiveMode(LIVE_MODES.FISH, { allowSample: true, reason: opts.reason || 'leisure-fish' });
      if (!enterRes.ok) return false;
    } else {
      this._parkCompanion('fish');
    }

    const reqMode = opts.mode || this.prefs.anglingMode || 'watch';
    const res = ang.start({
      mode: reqMode,
      autoCast: !!opts.autoCast,
      reducedMotion: this.prefs.reducedMotion || !!this.park?.soft,
      soundEnabled: this.prefs.soundEffective
    });
    if (!res || !res.ok) {
      if (this.modeHub && this.modeHub.liveMode === LIVE_MODES.FISH) {
        this.modeHub.exitLiveMode('fish-unavailable', { immediate: true });
      }
      this._releaseCompanion('fish');
      this.activeMode = null;
      this._syncChrome();
      return false;
    }

    this.activeMode = 'fish';
    this._syncAudioActive();
    this._syncChrome();
    return true;
  }

  startCycling(opts = {}) {
    const prep = this._prepareExclusiveEntry('bike');
    if (!prep.ok) return false;
    const bike = this._getCycling();
    if (!bike) return false;

    this.closeDrawer({ immediate: true });
    const ok = bike.start({
      route: opts.route || this.prefs.preferredBikeRoute,
      autoCruise: opts.autoCruise !== undefined ? !!opts.autoCruise : this.prefs.autoCruiseDefault,
      teleportToStand: opts.teleportToStand !== undefined ? !!opts.teleportToStand : true,
      reason: opts.reason || 'leisure-bike'
    });
    if (!ok) {
      this.activeMode = null;
      this._syncChrome();
      return false;
    }

    this.activeMode = 'bike';
    this._syncAudioActive();
    this._syncChrome();
    return true;
  }

  stopActive(reason = 'manual') {
    const cur = this.activeMode || (
      this._getWatercraft()?.active ? 'boat'
        : this._getAngling()?.active ? 'fish'
          : this._getCycling()?.active ? 'bike' : null
    );
    if (!cur) return false;

    this._suppressExitReentry = true;
    try {
      if (cur === 'boat') {
        this._getWatercraft()?.dockAndExit?.({ reason });
      } else if (cur === 'fish') {
        this._getAngling()?.stop?.(reason);
      } else if (cur === 'bike') {
        this._getCycling()?.stop?.({ reason });
      }
      this.activeMode = null;
      this.onStopAudio?.();
      this._releaseCompanion(cur);
      if (this.modeHub && (this.modeHub.liveMode === LIVE_MODES.BOAT || this.modeHub.liveMode === LIVE_MODES.FISH || this.modeHub.liveMode === LIVE_MODES.BIKE)) {
        this.modeHub.exitLiveMode(reason, { immediate: reason !== 'manual' });
      }
    } finally {
      this._suppressExitReentry = false;
    }
    this._syncAudioActive();
    this._syncChrome();
    return true;
  }

  // Unconditional synchronous preemption (break-end / Esc / context-lost / coach / disabled)
  forceExitToBreakEnd(reason = 'break-end') {
    this._suppressExitReentry = true;
    try {
      this.closeDrawer({ immediate: true });
      this._getWatercraft()?.forceStop?.(reason);
      this._getAngling()?.forceStop?.(reason);
      this._getCycling()?.forceStop?.(reason);
      this.activeMode = null;
      this.onStopAudio?.();
      this._releaseCompanion('boat');
      this._releaseCompanion('fish');
      this._releaseCompanion('bike');
      if (this.modeHub && (this.modeHub.liveMode === LIVE_MODES.BOAT || this.modeHub.liveMode === LIVE_MODES.FISH || this.modeHub.liveMode === LIVE_MODES.BIKE)) {
        this.modeHub.exitLiveMode(reason, { immediate: true });
      }
    } finally {
      this._suppressExitReentry = false;
    }
    this._syncAudioActive();
    this._syncChrome();
    return true;
  }

  // Recover player to verified safe dry spot from persisted `lastSafeSpot` (T27)
  recoverToSafeSpot(spotKey = this.prefs.lastSafeSpot) {
    const p = this.park;
    if (!p) return false;
    const safe = resolveSafeSpot(spotKey, p);
    const verified = findNearestSafeGround(p, safe.x, safe.z, safe.spotKey);
    if (this.activeMode) this.stopActive('recover');
    if (p.flight?.active) p.flight.end?.();
    if (p.indoor) p.leave?.(false);
    if (p.seated) p.stand?.();
    p.setMode?.('free');
    p.setAt?.(-verified.z, verified.x, verified.yaw, -0.04, false);
    this.onNotice?.('已回到安全干爽停靠点');
    return true;
  }

  // World click / KeyE dispatch for dock, angling pier, and bike stand
  handleAction(hit) {
    if (this._disposed || !hit || !hit.type || !this.prefs.enabled) return false;
    if (hit.type === 'leisure-boat-board') {
      this.startBoating({ reason: 'world-click' });
      return true;
    }
    if (hit.type === 'leisure-fish-pier') {
      this.startAngling({ reason: 'world-click' });
      return true;
    }
    if (hit.type === 'bike-ride') {
      this.startCycling({ teleportToStand: false, reason: 'world-click' });
      return true;
    }
    return false;
  }

  // Callback receivers from WatercraftController / AnglingController / CyclingController
  recordFieldGuide(entry) {
    if (!entry || typeof entry !== 'object') return false;
    if (this.sampleMode || this.photoMasked || this.readOnly || !this.prefs.enabled) return false;
    const kind = LEISURE_KINDS.includes(entry.kind) ? entry.kind : '';
    const entryKey = typeof entry.entryKey === 'string' ? entry.entryKey : '';
    if (!kind || !ENTRY_KEYS_BY_KIND[kind]?.includes(entryKey)) return false;
    if (this.fieldGuide.some(g => g.entryKey === entryKey)) return false;

    const regionKey = LEISURE_REGIONS.includes(entry.region || entry.regionKey)
      ? (entry.region || entry.regionKey)
      : 'valley';
    const season = LEISURE_SEASONS.includes(entry.season)
      ? entry.season
      : seasonKeyFromIndex(this.park?.season || 1);

    if (this.sendRaw) {
      const seq = this._nextSeq();
      const cmd = buildLeisureGuideCommand(this.session, this.rev, seq, kind, entryKey, regionKey, season);
      if (cmd) this.sendRaw(cmd);
    }

    // Optimistic local dedupe add (authoritative host ack overwrites on reply)
    this.fieldGuide.unshift({
      entryKey,
      kind,
      dateKey: this.todayDateKey || localTodayKey(),
      regionKey,
      season
    });
    if (this.fieldGuide.length > 256) this.fieldGuide.length = 256;
    if (this.drawerOpen && this.activeTab === 'guide') this._renderDrawer();
    return true;
  }

  recordSafeSpot(spotKey) {
    if (!SAFE_SPOT_KEYS.includes(spotKey)) return false;
    if (this.sampleMode || this.photoMasked || this.readOnly) return false;
    if (this.prefs.lastSafeSpot === spotKey) return true;
    this.prefs.lastSafeSpot = spotKey;
    if (this.sendRaw) {
      const seq = this._nextSeq();
      const cmd = buildLeisureSafeCommand(this.session, this.rev, seq, spotKey);
      if (cmd) this.sendRaw(cmd);
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Preferences Mutation + Optimistic Rollback + Host Sync (Contract #331)
  // -------------------------------------------------------------------------
  _applyPrefsToEngines() {
    const reduced = this.prefs.reducedMotion || !!this.park?.soft;
    const sound = this.prefs.soundEffective;
    const wc = this._getWatercraft();
    const ang = this._getAngling();
    const bike = this._getCycling();

    wc?.setReducedMotion?.(reduced);
    wc?.setSoundEnabled?.(sound);
    wc?.setRouteMode?.(this.prefs.preferredBoatRoute);

    ang?.setReducedMotion?.(reduced);
    ang?.setSoundEnabled?.(sound);
    if (ang && !ang.active && ang.mode !== this.prefs.anglingMode) {
      ang.mode = this.prefs.anglingMode;
    }

    bike?.setReducedMotion?.(reduced);
    bike?.setSoundEnabled?.(sound);
    bike?.setRouteMode?.(this.prefs.preferredBikeRoute);

    this._syncAudioActive();
    this.onPrefsChange?.({ ...this.prefs });
  }

  _syncAudioActive() {
    this.onAudioConfig?.({
      soundEnabled: this.prefs.soundEffective,
      active: !!this.activeMode
    });
    if (!this.prefs.soundEffective || !this.activeMode) {
      this.onStopAudio?.();
    }
  }

  _commitPrefsPatch(patch) {
    const prevPrefs = { ...this.prefs };
    const nextPrefs = normalizeLeisurePrefs({ ...this.prefs, ...patch });

    if (this.readOnly) {
      this.saveState = 'error';
      this.saveMessage = this.readOnlyReason || '只读保护已启用，无法修改漫游设置';
      if (this.drawerOpen) this._renderDrawer();
      return false;
    }

    this.prefs = nextPrefs;
    if (!this.prefs.enabled) {
      this.forceExitToBreakEnd('disabled');
    }
    this._applyPrefsToEngines();
    this._syncChrome();

    if (this.sampleMode || !this.sendRaw) {
      this.saveState = this.sampleMode ? 'idle' : 'saved';
      this.saveMessage = this.sampleMode ? '示例模式仅预览，不写入个人存档' : '';
      if (!this.sampleMode) this.rev += 1;
      if (this.drawerOpen) this._renderDrawer();
      return true;
    }

    const seq = this._nextSeq();
    const cmd = buildLeisurePrefsCommand(this.session, this.rev, seq, this.prefs);
    if (!cmd) {
      this.prefs = prevPrefs;
      this._applyPrefsToEngines();
      this._syncChrome();
      return false;
    }

    clearTimeout(this._saveTimer);
    this._pendingReq = { op: 'prefs', seq, prevPrefs };
    this.saveState = 'saving';
    this.saveMessage = '';
    this.sendRaw(cmd);
    this._saveTimer = setTimeout(() => {
      if (this._pendingReq && this._pendingReq.seq === seq) {
        this._rollbackPending('漫游设置保存超时，已恢复上次设置');
      }
    }, 8000);
    if (this.drawerOpen) this._renderDrawer();
    return true;
  }

  _rollbackPending(message, canonicalPrefs = null, prevOverride = null) {
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    const prev = prevOverride || this._pendingReq?.prevPrefs || this.prefs;
    this._pendingReq = null;
    this.prefs = canonicalPrefs ? normalizeLeisurePrefs(canonicalPrefs) : normalizeLeisurePrefs(prev);
    this.saveState = 'error';
    this.saveMessage = message || '写入失败，已恢复上次设置';
    this._applyPrefsToEngines();
    this._syncChrome();
    if (this.drawerOpen) this._renderDrawer();
    this.onNotice?.(this.saveMessage);
  }

  setEnabled(enabled) {
    return this._commitPrefsPatch({ enabled: !!enabled });
  }

  setReducedMotion(reducedMotion) {
    return this._commitPrefsPatch({ reducedMotion: !!reducedMotion });
  }

  setAutoCruiseDefault(autoCruiseDefault) {
    return this._commitPrefsPatch({ autoCruiseDefault: !!autoCruiseDefault });
  }

  setSoundEnabled(soundEnabled) {
    return this._commitPrefsPatch({ soundEnabled: !!soundEnabled });
  }

  setPreferredBoatRoute(route) {
    if (!BOAT_ROUTES.includes(route)) return false;
    return this._commitPrefsPatch({ preferredBoatRoute: route });
  }

  setPreferredBikeRoute(route) {
    if (!BIKE_ROUTES.includes(route)) return false;
    return this._commitPrefsPatch({ preferredBikeRoute: route });
  }

  setAnglingMode(mode) {
    if (!ANGLING_MODES.includes(mode)) return false;
    const ok = this._commitPrefsPatch({ anglingMode: mode });
    const ang = this._getAngling();
    if (ang && ang.active && ang.mode !== mode) {
      ang.setMode(mode);
      this._renderHudBar();
    }
    return ok;
  }

  resetPrefs() {
    if (this.readOnly || this.sampleMode) return false;
    const prevPrefs = { ...this.prefs };
    const nextPrefs = normalizeLeisurePrefs(DEFAULT_PREFS);
    this.prefs = nextPrefs;
    this._applyPrefsToEngines();
    this._syncChrome();

    if (!this.sendRaw) {
      this.rev += 1;
      this.saveState = 'saved';
      this.saveMessage = '已恢复默认漫游偏好';
      if (this.drawerOpen) this._renderDrawer();
      return true;
    }

    const seq = this._nextSeq();
    const cmd = buildLeisureResetCommand(this.session, this.rev, seq);
    if (!cmd) return false;
    clearTimeout(this._saveTimer);
    this._pendingReq = { op: 'reset', seq, prevPrefs };
    this.saveState = 'saving';
    this.sendRaw(cmd);
    this._saveTimer = setTimeout(() => {
      if (this._pendingReq && this._pendingReq.seq === seq) {
        this._rollbackPending('重置超时，已恢复上次设置');
      }
    }, 8000);
    if (this.drawerOpen) this._renderDrawer();
    return true;
  }

  requestHostSync() {
    if (!this.sendRaw) return false;
    const seq = this._nextSeq();
    const cmd = buildLeisureSyncCommand(this.session, this.rev, seq);
    if (cmd) {
      this.sendRaw(cmd);
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Host -> WebView Payload Handlers (`leisure-state` / `leisure-ack` / `leisure-revoke`)
  // -------------------------------------------------------------------------
  handleState(msg) { return this.receiveState(msg); }
  handleAck(ack) { return this.receiveAck(ack); }
  handleRevoke(msg) { return this.receiveRevoke(msg); }

  receiveState(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (Number.isSafeInteger(msg.session) && msg.session >= 0) this.session = msg.session;
    if (Number.isSafeInteger(msg.rev) && msg.rev >= 0) this.rev = msg.rev;
    if (typeof msg.todayDateKey === 'string' && msg.todayDateKey) this.todayDateKey = msg.todayDateKey;
    this.sampleMode = !!msg.sampleMode;
    this.readOnly = !!msg.readOnly;
    this.readOnlyReason = typeof msg.readOnlyReason === 'string' ? msg.readOnlyReason : '';
    if (typeof msg.photoMasked === 'boolean') this.photoMasked = msg.photoMasked;

    if (msg.prefs) {
      this.prefs = normalizeLeisurePrefs(msg.prefs);
      if (Number.isSafeInteger(msg.rev) && msg.rev >= 0) this.prefs.revision = msg.rev;
    }
    const safeOnly = this.sampleMode || this.photoMasked;
    this.fieldGuide = normalizeFieldGuide(msg.fieldGuide, safeOnly);

    if (!this.prefs.enabled) {
      this.forceExitToBreakEnd('disabled');
    }
    this._applyPrefsToEngines();
    this._syncChrome();
    if (this.drawerOpen) this._renderDrawer();
    return true;
  }

  receiveAck(ack) {
    if (!ack || typeof ack !== 'object' || ack.kind !== 'leisure-ack') return false;
    if (Number.isSafeInteger(ack.session) && this.session > 0 && ack.session !== this.session) return false;

    const pending = this._pendingReq;
    if (pending && Number.isSafeInteger(ack.seq) && ack.seq === pending.seq) {
      clearTimeout(this._saveTimer);
      this._saveTimer = 0;
      this._pendingReq = null;
    }
    if (typeof ack.readOnly === 'boolean') this.readOnly = ack.readOnly;
    if (Number.isSafeInteger(ack.rev) && ack.rev >= 0) this.rev = ack.rev;
    if (typeof ack.todayDateKey === 'string' && ack.todayDateKey) this.todayDateKey = ack.todayDateKey;

    if (ack.ok) {
      if (ack.prefs) {
        this.prefs = normalizeLeisurePrefs(ack.prefs);
        this.prefs.revision = this.rev;
      }
      if (Array.isArray(ack.fieldGuide) && !this.sampleMode && !this.photoMasked) {
        this.fieldGuide = normalizeFieldGuide(ack.fieldGuide, false);
      }
      this.saveState = 'saved';
      // QA-133-02: Never pin silent background guide/safe ack messages inside the narrow drawer body!
      const isUserPrefsOp = ack.op === 'prefs' || ack.op === 'reset';
      this.saveMessage = isUserPrefsOp && ack.message ? ack.message : '';
      clearTimeout(this._msgClearTimer);
      if (this.saveMessage) {
        this._msgClearTimer = setTimeout(() => {
          this.saveMessage = '';
          if (this.drawerOpen) this._renderDrawer();
        }, 3200);
      }
      if (!this.prefs.enabled) this.forceExitToBreakEnd('disabled');
      this._applyPrefsToEngines();
      this._syncChrome();
      if (this.drawerOpen) this._renderDrawer();
      return true;
    }

    if (ack.op === 'prefs' || ack.op === 'reset') {
      this._rollbackPending(ack.message || '未能保存漫游设置，已恢复上次设置', ack.prefs || null, pending?.prevPrefs || null);
    }
    return false;
  }

  receiveRevoke(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.clearFieldGuide !== false) {
      this.fieldGuide = [];
    }
    if (msg.resetSafeSpot !== false) {
      this.prefs.lastSafeSpot = 'cabin-porch';
    }
    if (msg.reason === 'photo') this.photoMasked = true;
    if (msg.reason === 'sample') this.sampleMode = true;
    this.closeDrawer({ immediate: true });
    this._syncChrome();
    return true;
  }

  setSampleMode(active) {
    const next = !!active;
    this.sampleMode = next;
    if (next) {
      this.fieldGuide = [];
      this.prefs.lastSafeSpot = 'cabin-porch';
      this.closeDrawer({ immediate: true });
    }
    this._syncChrome();
    if (this.drawerOpen) this._renderDrawer();
  }

  setPhotoPrivacy(active) {
    this.photoMasked = !!active;
    if (this.photoMasked) {
      this.closeDrawer({ immediate: true });
    }
    this._syncChrome();
  }

  beginPhotoCapture() {
    this.setPhotoPrivacy(true);
  }

  endPhotoCapture() {
    this.setPhotoPrivacy(false);
  }

  // -------------------------------------------------------------------------
  // Per-Frame HUD Sync (Zero DOM Churn; Updates Only When Display Changes)
  // -------------------------------------------------------------------------
  setTheme() {
    if (this._disposed) return;
    this._lastObservedSeason = this.park?.season ?? 1;
    this._lastObservedTotal = this.park?.total ?? 0;
    this._applyPrefsToEngines();
    this._syncChrome();
    if (this.drawerOpen) this._renderDrawer();
    if (this.activeMode) this._renderHudBar();
  }

  orbitBy(dx = 0, dy = 0) {
    if (!this.activeMode || this._disposed) return false;
    if (this.activeMode === 'boat') this._getWatercraft()?.orbitBy?.(dx, dy);
    else if (this.activeMode === 'fish') this._getAngling()?.orbitBy?.(dx, dy);
    else if (this.activeMode === 'bike') this._getCycling()?.orbitBy?.(dx, dy);
    return true;
  }

  getStillStamp() {
    const b = this._getWatercraft()?.getStillStamp?.() || '';
    const f = this._getAngling()?.getStillStamp?.() || '';
    const k = this._getCycling()?.getStillStamp?.() || '';
    return `${this.activeMode || ''}|${this.drawerOpen ? this.activeTab : ''}|${this.park?.season ?? 1}|${b}|${f}|${k}`;
  }

  update(t, dt) {
    if (this._disposed) return;
    const p = this.park;
    // QA-133-02: Always watch season/total changes so drawer/HUD immediately reflect Spring vs Winter!
    const curSeason = p?.season ?? 1;
    const curTotal = p?.total ?? 0;
    if (curSeason !== this._lastObservedSeason || curTotal !== this._lastObservedTotal) {
      this._lastObservedSeason = curSeason;
      this._lastObservedTotal = curTotal;
      this._syncChrome();
      if (this.drawerOpen) this._renderDrawer();
    }

    // QA-133-03: Fast-return indoors when no leisure activity is running!
    if (!this.activeMode && p?.indoor) return;

    // Detect if sub-engine exited independently (e.g. winter freeze transition)
    const wcActive = !!this._getWatercraft()?.active;
    const angActive = !!this._getAngling()?.active;
    const bikeActive = !!this._getCycling()?.active;
    const detected = wcActive ? 'boat' : angActive ? 'fish' : bikeActive ? 'bike' : null;
    if (detected !== this.activeMode) {
      const prevMode = this.activeMode;
      this.activeMode = detected;
      if (!detected && prevMode && this.modeHub && this.modeHub.liveMode === prevMode) {
        this.modeHub.exitLiveMode('engine-stopped', { immediate: true });
      }
      this._syncAudioActive();
      this._syncChrome();
    }

    if (!this.activeMode) return;
    this._hudSyncAccum += Math.max(0, dt || 0);
    if (this._hudSyncAccum >= 0.16) {
      this._hudSyncAccum = 0;
      this._syncHudBarDynamic();
    }
  }

  // -------------------------------------------------------------------------
  // CSP-Safe DOM Mounting & Rendering (ZERO runtime style tags, Pure textContent)
  // -------------------------------------------------------------------------
  _mountTopButton() {
    if (this._topBtn || typeof document === 'undefined') return;
    const topTools = document.getElementById('topTools');
    if (!topTools) return;

    const btn = document.getElementById('leisureTopBtn') || makeEl('button', 'leisureTopBtn', null, null);
    btn.id = 'leisureTopBtn';
    btn.type = 'button';
    btn.setAttribute('aria-label', '漫游活动：划船、观鱼垂钓与林间骑行');
    btn.setAttribute('aria-pressed', 'false');
    btn.title = '漫游活动：划船、观鱼垂钓与林间骑行';
    btn.replaceChildren();
    const ic = makeEl('i', '', null, btn);
    ic.append(makeLeisureSvg());
    makeEl('span', '', '漫游', btn);
    btn.onclick = () => this.toggleDrawer();

    const petBtn = document.getElementById('petTopBtn');
    const moreBtn = document.getElementById('moreTools');
    if (petBtn && petBtn.parentNode === topTools) {
      topTools.insertBefore(btn, petBtn);
    } else if (moreBtn && moreBtn.parentNode === topTools) {
      topTools.insertBefore(btn, moreBtn);
    } else {
      const quitBtn = document.getElementById('quit');
      if (quitBtn && quitBtn.parentNode === topTools) topTools.insertBefore(btn, quitBtn);
      else topTools.append(btn);
    }
    this._topBtn = btn;
    this._syncChrome();
  }

  _mountFooterHud() {
    if (typeof document === 'undefined') return;
    const footer = document.querySelector('#hud footer') || document.getElementById('hud') || document.body;
    if (!footer) return;

    if (!this._hazardEl) {
      const hz = document.getElementById('leisureHazardChip') || makeEl('div', 'leisureHazardChip', null, footer);
      hz.id = 'leisureHazardChip';
      hz.hidden = true;
      hz.setAttribute('role', 'status');
      hz.setAttribute('aria-live', 'polite');
      this._hazardEl = hz;
    }

    if (!this._hudBarEl) {
      const bar = document.getElementById('leisureHudBar') || makeEl('div', 'leisureHudBar', null, footer);
      bar.id = 'leisureHudBar';
      bar.hidden = true;
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', '漫游活动控制栏');
      this._hudBarEl = bar;
    }
  }

  _ensureDrawer() {
    if (this._drawerEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    const el = document.getElementById('leisureDrawer') || makeEl('aside', 'leisureDrawer', null, hud);
    el.id = 'leisureDrawer';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '漫游活动与图鉴');
    this._drawerEl = el;
  }

  toggleDrawer(tab = null) {
    if (!this.prefs.enabled) return false;
    if (this.drawerOpen && (!tab || tab === this.activeTab)) {
      this.closeDrawer();
      return false;
    }
    return this.openDrawer(tab || this.activeTab);
  }

  openDrawer(tab = 'boat') {
    if (this._disposed || !this.prefs.enabled) return false;
    if (this.modeHub?.surface === TOP_SURFACES.COACH || this.modeHub?.surface === TOP_SURFACES.REPLAY) {
      return false;
    }
    const p = this.park;
    this.modeHub?.selectDrawer?.('leisure-drawer');

    this.activeTab = ['boat', 'fish', 'bike', 'guide'].includes(tab) ? tab : 'boat';
    this.drawerOpen = true;
    this._lastObservedSeason = p?.season ?? 1;
    this._lastObservedTotal = p?.total ?? 0;
    if (this.saveState !== 'error') this.saveMessage = '';
    this._ensureDrawer();
    if (this._drawerEl) this._drawerEl.hidden = false;
    this._syncChrome();
    this._renderDrawer();
    this.park?.markDirty?.();
    return true;
  }

  closeDrawer({ immediate = false } = {}) {
    if (!this.drawerOpen && (!this._drawerEl || this._drawerEl.hidden)) return;
    if (typeof document !== 'undefined' && this._drawerEl && this._drawerEl.contains(document.activeElement)) {
      document.activeElement.blur?.();
    }
    this.drawerOpen = false;
    if (this._drawerEl) {
      this._drawerEl.hidden = true;
      // Privacy & zero-leak purge: NEVER keep field-guide strings in hidden DOM!
      this._drawerEl.replaceChildren();
    }
    this._syncChrome();
    if (!immediate) this.park?.markDirty?.();
  }

  _syncChrome() {
    if (typeof document === 'undefined') return;
    const enabled = !!this.prefs.enabled;
    if (this._topBtn) {
      this._topBtn.hidden = !enabled;
      this._topBtn.setAttribute('aria-pressed', String(this.drawerOpen || !!this.activeMode));
      this._topBtn.classList.toggle('is-active', !!this.activeMode);
    }
    if (document.body) {
      document.body.classList.toggle('leisure-panel-open', this.drawerOpen);
      document.body.classList.toggle('leisure-active', !!this.activeMode);
    }
    if (!this.activeMode) {
      if (this._hudBarEl) {
        this._hudBarEl.hidden = true;
        this._hudBarEl.replaceChildren();
      }
      if (this._hazardEl) {
        this._hazardEl.hidden = true;
        this._hazardEl.replaceChildren();
      }
      this._lastHudStamp = '';
      this._lastHazardText = '';
    } else {
      this._renderHudBar();
    }
  }

  _renderDrawer() {
    if (!this._drawerEl || !this.drawerOpen) return;
    const previousBody = this._drawerEl.querySelector('.leisureBody');
    const scroll = previousBody?.dataset.tab === this.activeTab ? previousBody.scrollTop : 0;
    const focused = document.activeElement;
    const focusData = this._drawerEl.contains(focused) ? Object.entries(focused.dataset)[0] : null;
    this._drawerEl.replaceChildren();

    // 1. Header
    const head = makeEl('div', 'leisureDrawerHead', null, this._drawerEl);
    const titleBox = makeEl('div', 'leisureTitleBox', null, head);
    makeEl('h2', '', '林间漫游', titleBox);
    const sub = this.activeMode
      ? `${KIND_LABELS[this.activeMode] || ''}中 · 按 Esc 返回`
      : '去水边坐坐，或骑车绕林间一圈';
    makeEl('span', 'leisureDrawerSub', sub, titleBox);

    const closeBtn = makeEl('button', 'leisureCloseBtn', '✕', head);
    closeBtn.type = 'button';
    closeBtn.dataset.leisureAction = 'close-drawer';
    closeBtn.setAttribute('aria-label', '关闭漫游活动抽屉');
    closeBtn.onclick = () => this.closeDrawer();

    // 2. 4 Tabs: 划船 / 观鱼垂钓 / 骑行 / 漫游图鉴
    const tabBar = makeEl('div', 'leisureTabs', null, this._drawerEl);
    tabBar.setAttribute('role', 'tablist');
    const tabDefs = [
      ['boat', '划船'],
      ['fish', '观鱼垂钓'],
      ['bike', '骑行'],
      ['guide', '图鉴']
    ];
    for (let i = 0; i < tabDefs.length; i++) {
      const [tk, tl] = tabDefs[i];
      const tb = makeEl('button', '', tl, tabBar);
      tb.type = 'button';
      tb.setAttribute('role', 'tab');
      tb.dataset.leisureTab = tk;
      tb.setAttribute('aria-selected', String(this.activeTab === tk));
      tb.tabIndex = this.activeTab === tk ? 0 : -1;
      tb.onkeydown = e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        const next = tabBar.children[(i + step + tabDefs.length) % tabDefs.length];
        next.focus();
        next.click();
      };
      tb.onclick = () => {
        if (this.activeTab === tk) return;
        this.activeTab = tk;
        if (this.saveState !== 'error') this.saveMessage = '';
        this._renderDrawer();
      };
    }

    // 3. Body
    const body = makeEl('div', 'leisureBody', null, this._drawerEl);
    body.dataset.tab = this.activeTab;

    if (this.readOnly && this.readOnlyReason) {
      makeEl('div', 'leisureBanner', this.readOnlyReason, body);
    } else if (this.sampleMode) {
      makeEl('div', 'leisureBanner muted', '示例模式：可体验全部漫游活动，不读取也不写入个人图鉴与偏好。', body);
    }
    if (this.saveState === 'error' && this.saveMessage) {
      makeEl('div', 'leisureBanner error', this.saveMessage, body);
    } else if (this.saveMessage) {
      makeEl('div', 'leisureBanner ok', this.saveMessage, body);
    }

    if (this.activeTab === 'boat') this._renderBoatTab(body);
    else if (this.activeTab === 'fish') this._renderFishTab(body);
    else if (this.activeTab === 'bike') this._renderBikeTab(body);
    else this._renderGuideTab(body);

    if (this.activeTab !== 'guide') {
      this._renderSharedPrefs(body);
    }

    // 4. Footer
    const foot = makeEl('div', 'leisureFoot', null, this._drawerEl);
    if (this.activeMode) {
      const exitLabel = this.activeMode === 'boat' ? '一键靠岸'
        : this.activeMode === 'fish' ? '收竿结束' : '安全下车';
      const exitBtn = makeEl('button', 'leisureExitPrimaryBtn', exitLabel, foot);
      exitBtn.type = 'button';
      exitBtn.dataset.leisureAction = 'stop-active';
      exitBtn.onclick = () => this.stopActive('manual');
    } else {
      const resetBtn = makeEl('button', 'leisureSecondaryBtn', '恢复默认偏好', foot);
      resetBtn.type = 'button';
      resetBtn.dataset.leisureAction = 'reset-prefs';
      resetBtn.disabled = this.readOnly || this.sampleMode;
      resetBtn.onclick = () => this.resetPrefs();
    }
    const hideBtn = makeEl('button', 'leisureSecondaryBtn', '收起', foot);
    hideBtn.type = 'button';
    hideBtn.dataset.leisureAction = 'hide';
    hideBtn.onclick = () => this.closeDrawer();
    body.scrollTop = scroll;
    if (focusData) {
      const [key, value] = focusData;
      const b = Array.from(this._drawerEl.querySelectorAll('button')).find(el => el.dataset[key] === value);
      b?.focus({preventScroll:true});
    }
  }

  _renderBoatTab(body) {
    const avail = getWaterAvailability(this.park, 'cove-dock');
    const isActive = this.activeMode === 'boat';
    const card = makeEl('div', 'leisureCard', null, body);
    const top = makeEl('div', 'leisureCardTop', null, card);
    makeEl('b', '', '樱湾泛舟', top);
    const pillText = isActive ? '进行中' : (avail.available ? '适宜泛舟' : '冬季水面结冰');
    const pillCls = 'leisureStatusPill' + (isActive ? ' active' : (!avail.available ? ' frozen' : ''));
    makeEl('span', pillCls, pillText, top);

    if (!avail.available) {
      makeEl('div', 'leisureBanner winter', avail.reason || WINTER_BOAT_REASON, card);
    } else {
      makeEl('p', 'leisureCardDesc', '从木码头出发，绕过芦苇与朱桥。用方向键划桨，或开启自动巡航欣赏沿岸风景。', card);
    }

    makeEl('div', 'leisureSectionTitle', '航行路线', card);
    const routeRow = makeEl('div', 'leisureSegRow', null, card);
    const rDefs = [['shore-loop', '沿岸短环线'], ['free', '自由轻划']];
    for (let i = 0; i < rDefs.length; i++) {
      const [rk, rl] = rDefs[i];
      const b = makeEl('button', '', rl, routeRow);
      b.type = 'button';
      b.dataset.boatRoute = rk;
      b.setAttribute('aria-pressed', String(this.prefs.preferredBoatRoute === rk));
      b.disabled = this.readOnly;
      b.onclick = () => this.setPreferredBoatRoute(rk);
    }

    const ctaText = isActive
      ? '一键靠岸离开'
      : (avail.available ? '前往码头登船' : '前往岸边赏冬景');
    const cta = makeEl('button', isActive ? 'leisurePrimaryBtn leisureExitPrimaryBtn' : 'leisurePrimaryBtn', ctaText, card);
    cta.type = 'button';
    cta.dataset.leisureAction = isActive ? 'stop-boat' : 'start-boat';
    cta.onclick = () => {
      if (isActive) this.stopActive('manual');
      else this.startBoating({ reason: 'drawer' });
    };
    if(!this.activeMode && this.park?.regions?.releaseLeaf){
      const leaf=makeEl('button','leisureSecondaryBtn',avail.isFrozen?'朱桥看雪纹':'放一叶小舟 · 20 秒',card);
      leaf.type='button';
      leaf.dataset.leisureAction='leaf-skiff';
      leaf.onclick=()=>{
        if(this.park.regions.leafBlocked){this.onNotice?.('休息即将结束，下次再来。');return;}
        if(!this._prepareExclusiveEntry('leaf').ok)return;
        this.closeDrawer({immediate:true});
        this.park.regions.releaseLeaf();
      };
    }
  }

  _renderFishTab(body) {
    const avail = getWaterAvailability(this.park, 'angling-pier');
    const isActive = this.activeMode === 'fish';
    const card = makeEl('div', 'leisureCard', null, body);
    const top = makeEl('div', 'leisureCardTop', null, card);
    makeEl('b', '', '观鱼与轻垂钓', top);
    const pillText = isActive ? '进行中' : (avail.available ? '水清鱼跃' : '冬季水面结冰');
    const pillCls = 'leisureStatusPill' + (isActive ? ' active' : (!avail.available ? ' frozen' : ''));
    makeEl('span', pillCls, pillText, top);

    if (!avail.available) {
      makeEl('div', 'leisureBanner winter', avail.anglingReason || WINTER_ANGLING_REASON, card);
    } else {
      makeEl('p', 'leisureCardDesc', '临水看锦鲤，切换近景细看花纹。想试试垂钓，就在浮漂轻点时收线放回。', card);
    }

    makeEl('div', 'leisureSectionTitle', '岸边方式', card);
    const modeRow = makeEl('div', 'leisureSegRow', null, card);
    const mDefs = [['watch', '静观锦鲤'], ['cast', '轻垂钓']];
    for (let i = 0; i < mDefs.length; i++) {
      const [mk, ml] = mDefs[i];
      const b = makeEl('button', '', ml, modeRow);
      b.type = 'button';
      b.dataset.anglingMode = mk;
      b.setAttribute('aria-pressed', String(this.prefs.anglingMode === mk));
      b.disabled = this.readOnly || (mk === 'cast' && !avail.available);
      b.onclick = () => this.setAnglingMode(mk);
    }

    const ctaText = isActive
      ? '收竿结束'
      : (!avail.available ? '前往岸边观冬景' : (this.prefs.anglingMode === 'cast' ? '前往岸边轻垂钓' : '前往岸边观鱼'));
    const cta = makeEl('button', isActive ? 'leisurePrimaryBtn leisureExitPrimaryBtn' : 'leisurePrimaryBtn', ctaText, card);
    cta.type = 'button';
    cta.dataset.leisureAction = isActive ? 'stop-fish' : 'start-fish';
    cta.onclick = () => {
      if (isActive) this.stopActive('manual');
      else this.startAngling({ mode: this.prefs.anglingMode, reason: 'drawer' });
    };
  }

  _renderBikeTab(body) {
    const isActive = this.activeMode === 'bike';
    const card = makeEl('div', 'leisureCard', null, body);
    const top = makeEl('div', 'leisureCardTop', null, card);
    makeEl('b', '', '林间骑行', top);
    makeEl('span', 'leisureStatusPill' + (isActive ? ' active' : ''), isActive ? '骑行中' : '环线畅通', top);

    makeEl('div', 'leisureRouteTag', '环线约 105 米 · 木屋 → 竹缘 → 湖岸', card);
    makeEl('p', 'leisureCardDesc', '用方向键接管单车，按空格刹车。骑到喜欢的地方，可以随时下车。', card);

    const routeRow = makeEl('div', 'leisureSegRow', null, card);
    const rDefs = [['cabin-bamboo-lake', '木屋→竹缘→湖岸'], ['free', '自由轻骑']];
    for (let i = 0; i < rDefs.length; i++) {
      const [rk, rl] = rDefs[i];
      const b = makeEl('button', '', rl, routeRow);
      b.type = 'button';
      b.dataset.bikeRoute = rk;
      b.setAttribute('aria-pressed', String(this.prefs.preferredBikeRoute === rk));
      b.disabled = this.readOnly;
      b.onclick = () => this.setPreferredBikeRoute(rk);
    }

    const cta = makeEl('button', isActive ? 'leisurePrimaryBtn leisureExitPrimaryBtn' : 'leisurePrimaryBtn', isActive ? '安全下车' : '前往车架骑行', card);
    cta.type = 'button';
    cta.dataset.leisureAction = isActive ? 'stop-bike' : 'start-bike';
    cta.onclick = () => {
      if (isActive) this.stopActive('manual');
      else this.startCycling({ reason: 'drawer' });
    };
  }

  _renderSharedPrefs(body) {
    makeEl('div', 'leisureSectionTitle', '舒适与声音偏好', body);
    const list = makeEl('div', 'leisureSwitchList', null, body);

    const addSwitch = (title, desc, key, on, fn) => {
      const row = makeEl('div', 'leisureSwitchRow', null, list);
      const meta = makeEl('div', 'leisureSwitchMeta', null, row);
      makeEl('span', '', title, meta);
      makeEl('small', '', desc, meta);
      const b = makeEl('button', 'leisureSwitchBtn', on ? '已开启' : '已关闭', row);
      b.type = 'button';
      b.dataset.leisureSwitch = key;
      b.setAttribute('aria-label', title);
      b.setAttribute('aria-pressed', String(!!on));
      b.disabled = this.readOnly;
      b.onclick = () => fn(!on);
    };

    if (this.activeTab === 'boat' || this.activeTab === 'bike') {
      addSwitch('出发时自动巡航', '适用于泛舟和骑行的环线，自由模式由你掌舵', 'auto-cruise', this.prefs.autoCruiseDefault, v => this.setAutoCruiseDefault(v));
    }
    addSwitch('减少动态', '保持地平线平稳，减轻镜头摇晃', 'reduced-motion', this.prefs.reducedMotion, v => this.setReducedMotion(v));
    addSwitch('活动音效', '桨声、落水声与车铃声', 'sound', this.prefs.soundEnabled, v => this.setSoundEnabled(v));
    makeEl('p', 'leisureCalmNote', '休息结束时会自动提醒你。漫游不计入工时。', body);
  }

  _renderGuideTab(body) {
    const sheet = makeEl('div', 'leisureGuideSheet', null, body);
    const gHead = makeEl('div', 'leisureGuideHead', null, sheet);
    makeEl('b', '', '森时 · 漫游图鉴', gHead);
    const safeOnly = this.sampleMode || this.photoMasked;
    makeEl('span', 'leisureGuideCount', safeOnly ? '预览留白' : `已收集 ${this.fieldGuide.length} / ${Object.keys(ENTRY_LABELS).length}`, gHead);

    if (safeOnly) {
      makeEl('p', 'leisureGuideEmpty', '示例模式与留影隐私保护下不展示个人漫游图鉴记录。', sheet);
      return;
    }

    if (!this.fieldGuide.length) {
      makeEl('p', 'leisureGuideEmpty', '乘船绕湾、临岸观鱼或骑行林径时，偶遇的风物会按日期与季节安静记在此页。', sheet);
    } else {
      const list = makeEl('div', 'leisureGuideList', null, sheet);
      const shown = this.fieldGuide.slice(0, 32);
      for (let i = 0; i < shown.length; i++) {
        const it = shown[i];
        const info = ENTRY_LABELS[it.entryKey] || { title: it.entryKey, note: '' };
        const row = makeEl('div', 'leisureGuideItem', null, list);
        const top = makeEl('div', 'leisureGuideItemTop', null, row);
        makeEl('b', '', info.title, top);
        makeEl('span', 'leisureGuideDate', it.dateKey || '', top);
        const meta = [
          KIND_LABELS[it.kind] || it.kind,
          REGION_LABELS[it.regionKey] || it.regionKey,
          SEASON_LABELS[it.season] || it.season
        ].join(' · ');
        makeEl('small', 'leisureGuideMeta', meta + (info.note ? ` — ${info.note}` : ''), row);
      }
    }

    makeEl('p', 'leisureGuideFoot', '图鉴只保存在这台电脑上，记录每种风物的初见日期。', sheet);
  }

  // -------------------------------------------------------------------------
  // Active-Mode Compact Bottom Action Bar (#leisureHudBar) & Hazard Chip
  // -------------------------------------------------------------------------
  _renderHudBar() {
    if (!this._hudBarEl || !this.activeMode) return;
    this._hudBarEl.hidden = false;
    this._hudBarEl.replaceChildren();

    const mode = this.activeMode;
    const badgeText = mode === 'boat' ? '樱湾轻舟'
      : mode === 'fish' ? (this._getAngling()?.mode === 'cast' ? '轻垂钓' : '纯观鱼')
        : '林间骑行';
    makeEl('span', 'leisureHudBadge', badgeText, this._hudBarEl);

    const meta = makeEl('span', 'leisureHudMeta', this._computeHudMetaText(), this._hudBarEl);
    meta.dataset.leisureHudMeta = '1';

    const acts = makeEl('div', 'leisureHudActions', null, this._hudBarEl);

    if (mode === 'boat') {
      const wc = this._getWatercraft();
      const autoOn = !!wc?.autoCruise;
      const autoBtn = makeEl('button', 'leisureHudBtn', autoOn ? '自动巡航中' : '自动巡航', acts);
      autoBtn.type = 'button';
      autoBtn.dataset.leisureHud = 'boat-auto';
      autoBtn.setAttribute('aria-pressed', String(autoOn));
      autoBtn.onclick = () => {
        if (!wc) return;
        wc.setAutoCruise(!wc.autoCruise);
        this._renderHudBar();
      };

      const routeLabel = wc?.routeMode === 'free' ? '切沿岸环线' : '切自由轻划';
      const rBtn = makeEl('button', 'leisureHudBtn', routeLabel, acts);
      rBtn.type = 'button';
      rBtn.dataset.leisureHud = 'boat-route';
      rBtn.onclick = () => {
        if (!wc) return;
        const next = wc.routeMode === 'free' ? 'shore-loop' : 'free';
        wc.setRouteMode(next);
        this.setPreferredBoatRoute(next);
        this._renderHudBar();
      };

      const exitBtn = makeEl('button', 'leisureHudExitBtn', '一键靠岸', acts);
      exitBtn.type = 'button';
      exitBtn.dataset.leisureHud = 'exit';
      exitBtn.onclick = () => this.stopActive('manual');
    } else if (mode === 'fish') {
      const ang = this._getAngling();
      const isCast = ang?.mode === 'cast';
      const isWinter = !!ang?.winterBlocked;
      const st = ang?.state || 'watching';

      const toggleBtn = makeEl('button', 'leisureHudBtn', isCast ? '切换纯观鱼' : '切换轻垂钓', acts);
      toggleBtn.type = 'button';
      toggleBtn.dataset.leisureHud = 'fish-mode';
      toggleBtn.disabled = !isCast && isWinter;
      toggleBtn.onclick = () => {
        if (!ang) return;
        const next = ang.mode === 'cast' ? 'watch' : 'cast';
        this.setAnglingMode(next);
        this._renderHudBar();
      };

      if (!isCast && !isWinter) {
        const zoom = makeEl('button', 'leisureHudBtn', ang.closeView ? '回到岸边' : '近看锦鲤', acts);
        zoom.type = 'button';
        zoom.dataset.leisureHud = 'fish-zoom';
        zoom.setAttribute('aria-pressed', String(ang.closeView));
        zoom.onclick = () => { ang.toggleCloseView(); this._renderHudBar(); };
      }
      if (isCast && !isWinter) {
        const lineOut = st === 'casting' || st === 'floating' || st === 'nibble' || st === 'reeling';
        const castBtn = makeEl('button', 'leisureHudBtn', lineOut ? (st === 'nibble' ? '轻提放回' : '收线放回') : '抛线', acts);
        castBtn.type = 'button';
        if (st === 'reeling') {
          castBtn.textContent = '收线中';
          castBtn.disabled = true;
        }
        castBtn.dataset.leisureHud = lineOut ? 'fish-reel' : 'fish-cast';
        castBtn.setAttribute('aria-pressed', String(st === 'nibble'));
        castBtn.onclick = () => {
          if (!ang) return;
          if (lineOut) ang.reelAndRelease();
          else ang.castLine();
          this._renderHudBar();
        };
      }

      const exitBtn = makeEl('button', 'leisureHudExitBtn', isCast ? '收竿结束' : '离开栈台', acts);
      exitBtn.type = 'button';
      exitBtn.dataset.leisureHud = 'exit';
      exitBtn.onclick = () => this.stopActive('manual');
    } else if (mode === 'bike') {
      const bike = this._getCycling();
      const autoOn = !!bike?.autoCruise;
      const autoBtn = makeEl('button', 'leisureHudBtn', autoOn ? '自动巡航中' : '自动巡航', acts);
      autoBtn.type = 'button';
      autoBtn.dataset.leisureHud = 'bike-auto';
      autoBtn.setAttribute('aria-pressed', String(autoOn));
      autoBtn.onclick = () => {
        if (!bike) return;
        bike.setAutoCruise(!bike.autoCruise);
        this._renderHudBar();
      };

      const bellBtn = makeEl('button', 'leisureHudBtn', '响铃', acts);
      bellBtn.type = 'button';
      bellBtn.dataset.leisureHud = 'bike-bell';
      bellBtn.onclick = () => bike?.ringBell?.();

      const exitBtn = makeEl('button', 'leisureHudExitBtn', '安全下车', acts);
      exitBtn.type = 'button';
      exitBtn.dataset.leisureHud = 'exit';
      exitBtn.onclick = () => this.stopActive('manual');
    }

    this._syncHazardChip();
  }

  _computeHudMetaText() {
    if (this.activeMode === 'boat') {
      const wc = this._getWatercraft();
      const spd = Math.round(Math.abs(wc?.speed || 0) * 3.6);
      return wc?.autoCruise ? `环湾巡游 · ${spd} km/h` : `轻划 · ${spd} km/h`;
    }
    if (this.activeMode === 'fish') {
      const ang = this._getAngling();
      if (ang?.winterBlocked) return '冬岸静观';
      if (ang?.mode !== 'cast') return ang?.closeView ? '锦鲤近景' : '樱湾栈台';
      if (ang?.state === 'nibble') return '浮漂轻点 · 可收线放回';
      if (ang?.state === 'floating' || ang?.state === 'casting') return '浮漂静浮中';
      return '持竿临岸';
    }
    if (this.activeMode === 'bike') {
      const bike = this._getCycling();
      const kmh = (Math.abs(bike?.speed || 0) * 3.6).toFixed(1);
      const dist = Math.round(bike?.mileageMeters || 0);
      return `${kmh} km/h · ${dist} m`;
    }
    return '';
  }

  _syncHazardChip() {
    if (!this._hazardEl) return;
    const bike = this._getCycling();
    const show = this.activeMode === 'bike' && !!bike?.hazardActive && !!bike?.hazardPrompt;
    const text = show ? bike.hazardPrompt : '';
    if (text === this._lastHazardText) return;
    this._lastHazardText = text;
    if (!show) {
      this._hazardEl.hidden = true;
      this._hazardEl.replaceChildren();
      return;
    }
    this._hazardEl.hidden = false;
    this._hazardEl.replaceChildren();
    makeEl('span', '', text, this._hazardEl);
    const btn = makeEl('button', '', '安全下车', this._hazardEl);
    btn.type = 'button';
    btn.onclick = () => this.stopActive('hazard-dismount');
  }

  _syncHudBarDynamic() {
    if (!this._hudBarEl || !this.activeMode) return;
    const mode = this.activeMode;
    let stamp = mode;
    if (mode === 'boat') {
      const wc = this._getWatercraft();
      stamp = `b:${wc?.autoCruise ? 1 : 0}:${wc?.routeMode || ''}`;
    } else if (mode === 'fish') {
      const ang = this._getAngling();
      stamp = `f:${ang?.mode || ''}:${ang?.state || ''}:${ang?.winterBlocked ? 1 : 0}`;
    } else if (mode === 'bike') {
      const bike = this._getCycling();
      stamp = `k:${bike?.autoCruise ? 1 : 0}`;
    }
    if (stamp !== this._lastHudStamp) {
      this._lastHudStamp = stamp;
      this._renderHudBar();
      return;
    }
    const metaEl = this._hudBarEl.querySelector('[data-leisure-hud-meta]');
    if (metaEl) {
      const nextText = this._computeHudMetaText();
      if (metaEl.textContent !== nextText) metaEl.textContent = nextText;
    }
    this._syncHazardChip();
  }

  // -------------------------------------------------------------------------
  // QA Telemetry & Zero-Leak Disposal (T31, T32, T33)
  // -------------------------------------------------------------------------
  getLeisureMetrics() {
    const drawerText = this._drawerEl ? (this._drawerEl.textContent || '') : '';
    const hudText = this._hudBarEl ? (this._hudBarEl.textContent || '') : '';
    return {
      enabled: !!this.prefs.enabled,
      activeMode: this.activeMode,
      drawerOpen: this.drawerOpen,
      activeTab: this.activeTab,
      topBtnHidden: !this._topBtn || !!this._topBtn.hidden,
      hudBarVisible: !!(this._hudBarEl && !this._hudBarEl.hidden),
      hazardChipVisible: !!(this._hazardEl && !this._hazardEl.hidden),
      prefs: { ...this.prefs },
      fieldGuideCount: this.fieldGuide.length,
      sampleMode: this.sampleMode,
      photoMasked: this.photoMasked,
      readOnly: this.readOnly,
      domTextLen: drawerText.length + hudText.length,
      boat: this._getWatercraft()?.getBoatMetrics?.() || null,
      fish: this._getAngling()?.getAnglingMetrics?.() || null,
      bike: this._getCycling()?.getBikeMetrics?.() || null
    };
  }

  dispose() {
    if (this._disposed) return;
    this.forceExitToBreakEnd('dispose');
    this._disposed = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = 0;
    clearTimeout(this._msgClearTimer);
    this._msgClearTimer = 0;
    this._pendingReq = null;

    for (let i = 0; i < this._unsubs.length; i++) {
      try { this._unsubs[i](); } catch {}
    }
    this._unsubs.length = 0;

    if (this._topBtn) {
      this._topBtn.onclick = null;
      this._topBtn.remove();
      this._topBtn = null;
    }
    if (this._drawerEl) {
      this._drawerEl.replaceChildren();
      this._drawerEl.remove();
      this._drawerEl = null;
    }
    if (this._hudBarEl) {
      this._hudBarEl.replaceChildren();
      this._hudBarEl.remove();
      this._hudBarEl = null;
    }
    if (this._hazardEl) {
      this._hazardEl.replaceChildren();
      this._hazardEl.remove();
      this._hazardEl = null;
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('leisure-panel-open', 'leisure-active');
    }
  }
}
