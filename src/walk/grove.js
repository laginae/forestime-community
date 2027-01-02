// SPDX-License-Identifier: MPL-2.0
// 纯 JS 项目森林轻量索引、多页乱序拼装与校验模块（零 DOM / 零 Three.js 依赖）。
// 严格对齐 A02 冻结契约 `grove` v1 及示例 `项目森林.json` / `林地消息.json`。

import {
  isValidDay,
  parseDayOrdinal,
  treeStage,
  resolveTreeGrowth,
  TREE_CARRY_MS
} from './growth.js';

export const GROVE_SCHEMA = 1;
export const TOKEN_UNCLASSIFIED = 0; // 未归类（含显式不归项目）
export const TOKEN_UNKNOWN = -1;     // 历史信息不足 / 来源待核对

export const FLAG_CO_CULTIVATED = 1; // 位 1：至少 2 个已知项目（token > 0）有正贡献
export const FLAG_INCOMPLETE = 2;    // 位 2：贡献不完整 / 含未知份额
export const FLAG_CONFLICT = 4;      // 位 4：同类不同项目重叠待核对

export const MAX_GROVE_PAGES = 64;
export const MAX_COMMAND_LEN = 240;

// 8 色温润林地色板 + 8 种几何图形徽标（确保同色或重名项目依然可分辨，对齐 C# ColorIndex/SymbolIndex 0..7）
export const PROJECT_COLORS = Object.freeze([
  '#3f8f72', // 0 青松绿
  '#c97c38', // 1 暖琥珀
  '#5678b8', // 2 暮空蓝
  '#bf607a', // 3 樱瓣红
  '#8c6bb1', // 4 紫藤薰
  '#b8993b', // 5 银杏金
  '#4596a3', // 6 溪水青
  '#9c6848'  // 7 胡桃木
]);

export const PROJECT_SYMBOLS = Object.freeze([
  '●', '◆', '▲', '■', '★', '✦', '⬟', '✚'
]);

export const DEFAULT_FEATURE_FLAGS = Object.freeze({
  growthStages: true,
  growthAnim: true,
  projectMarkers: true,
  replayUi: true,
  coachEnabled: true,
  coachPreviewUnreviewed: false
});

function toSafeNonNegInt(v, fallback = -1) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) return fallback;
  return v;
}

function toSafeInt(v, fallback = NaN) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v)) return fallback;
  return v;
}

export function normalizeFeatureFlags(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FEATURE_FLAGS };
  return {
    growthStages: raw.growthStages !== false,
    growthAnim: raw.growthAnim !== false,
    projectMarkers: raw.projectMarkers !== false,
    replayUi: raw.replayUi !== false,
    coachEnabled: raw.coachEnabled !== false,
    coachPreviewUnreviewed: raw.coachPreviewUnreviewed === true
  };
}

// ---------------------------------------------------------------------------
// WebView -> Host 短命令构造（严格 <= 240 字符，纯非负整数与枚举）
// ---------------------------------------------------------------------------
function finalizeCommand(parts) {
  const cmd = parts.join('|');
  if (cmd.length > MAX_COMMAND_LEN) return null;
  return cmd;
}

export function buildGroveCommand(session, revision, projectRev, request, page = 0, scope = 0) {
  const s = toSafeNonNegInt(session), r = toSafeNonNegInt(revision);
  const pr = toSafeNonNegInt(projectRev), rq = toSafeNonNegInt(request);
  const pg = toSafeNonNegInt(page), sc = toSafeNonNegInt(scope);
  if (s < 0 || r < 0 || pr < 0 || rq < 0 || pg < 0 || pg >= MAX_GROVE_PAGES || sc < 0) return null;
  return sc > 0
    ? finalizeCommand(['grove', s, r, pr, rq, pg, sc])
    : finalizeCommand(['grove', s, r, pr, rq, pg]);
}

export function buildLabelsCommand(session, revision, projectRev, request) {
  const s = toSafeNonNegInt(session), r = toSafeNonNegInt(revision);
  const pr = toSafeNonNegInt(projectRev), rq = toSafeNonNegInt(request);
  if (s < 0 || r < 0 || pr < 0 || rq < 0) return null;
  return finalizeCommand(['grovelabels', s, r, pr, rq]);
}

export function buildNoteCommand(session, revision, projectRev, request, treeIndex, token) {
  const s = toSafeNonNegInt(session), r = toSafeNonNegInt(revision);
  const pr = toSafeNonNegInt(projectRev), rq = toSafeNonNegInt(request);
  const ti = toSafeNonNegInt(treeIndex), tk = toSafeNonNegInt(token);
  if (s < 0 || r < 0 || pr < 0 || rq < 0 || ti < 0 || tk < 0) return null;
  return finalizeCommand(['grovenote', s, r, pr, rq, ti, tk]);
}

export function buildTaskCommand(session, revision, projectRev, treeIndex, token) {
  const s = toSafeNonNegInt(session), r = toSafeNonNegInt(revision);
  const pr = toSafeNonNegInt(projectRev);
  const ti = toSafeNonNegInt(treeIndex), tk = toSafeNonNegInt(token);
  if (s < 0 || r < 0 || pr < 0 || ti < 0 || tk < 0) return null;
  return finalizeCommand(['grovetask', s, r, pr, ti, tk]);
}

export function buildRefreshCommand(session, revision, projectRev, request) {
  const s = toSafeNonNegInt(session), r = toSafeNonNegInt(revision);
  const pr = toSafeNonNegInt(projectRev), rq = toSafeNonNegInt(request);
  if (s < 0 || r < 0 || pr < 0 || rq < 0) return null;
  return finalizeCommand(['groverefresh', s, r, pr, rq]);
}

// ---------------------------------------------------------------------------
// 二分查找（针对升序整数数组 Int32Array / number[]）
// ---------------------------------------------------------------------------
export function upperBoundInt(arr, target) {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function lowerBoundInt(arr, target) {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// ---------------------------------------------------------------------------
// grove 单页 / 全量消息严格校验
// ---------------------------------------------------------------------------
export function validateGrovePage(msg, ctx = {}) {
  if (!msg || typeof msg !== 'object') return { ok: false, reason: 'empty' };
  if (msg.kind !== 'grove') return { ok: false, reason: 'kind' };
  if (msg.schema !== GROVE_SCHEMA) return { ok: false, reason: 'schema', fallbackClassic: true };

  const revision = toSafeNonNegInt(msg.revision);
  const projectRev = toSafeNonNegInt(msg.projectRev);
  const session = toSafeNonNegInt(msg.session);
  const request = msg.request === undefined ? 0 : toSafeNonNegInt(msg.request);
  if (revision < 0 || projectRev < 0 || session < 0 || request < 0) {
    return { ok: false, reason: 'header' };
  }
  if (ctx.expectedSession !== undefined && ctx.expectedSession !== null && session !== ctx.expectedSession) {
    return { ok: false, reason: 'session-mismatch' };
  }
  if (ctx.expectedRevision !== undefined && ctx.expectedRevision !== null && revision !== ctx.expectedRevision) {
    return { ok: false, reason: 'revision-mismatch' };
  }
  if (ctx.minProjectRev !== undefined && ctx.minProjectRev !== null && projectRev < ctx.minProjectRev) {
    return { ok: false, reason: 'stale-project-rev' };
  }
  if (typeof msg.canFilter !== 'boolean') {
    return { ok: false, reason: 'canFilter' };
  }

  const pages = msg.pages === undefined ? 1 : toSafeNonNegInt(msg.pages);
  const page = msg.page === undefined ? 0 : toSafeNonNegInt(msg.page);
  if (pages < 1 || pages > MAX_GROVE_PAGES || page < 0 || page >= pages) {
    return { ok: false, reason: 'pagination' };
  }

  const atlasTotal = ctx.atlasTotal !== undefined && ctx.atlasTotal !== null
    ? toSafeNonNegInt(ctx.atlasTotal)
    : -1;

  // 第 0 页（或单页）必须包含有效升序 days 与有效 asOfDay / carryMs
  let dayCount = -1;
  if (page === 0) {
    if (!Array.isArray(msg.days)) return { ok: false, reason: 'days' };
    let prevOrd = -Infinity;
    for (let i = 0; i < msg.days.length; i++) {
      const ord = parseDayOrdinal(msg.days[i]);
      if (ord === null || ord < prevOrd) return { ok: false, reason: 'days-order' };
      prevOrd = ord;
    }
    dayCount = msg.days.length;
    if (msg.asOfDay !== undefined && msg.asOfDay !== null && msg.asOfDay !== '' && !isValidDay(msg.asOfDay)) {
      return { ok: false, reason: 'asOfDay' };
    }
    if (msg.carryMs !== undefined && msg.carryMs !== null) {
      const c = toSafeNonNegInt(msg.carryMs);
      if (c < 0 || c > TREE_CARRY_MS) return { ok: false, reason: 'carryMs' };
    }
    if (msg.carryShares !== undefined && msg.carryShares !== null) {
      if (!Array.isArray(msg.carryShares)) return { ok: false, reason: 'carryShares' };
      for (let i = 0; i < msg.carryShares.length; i++) {
        const pair = msg.carryShares[i];
        if (!Array.isArray(pair) || pair.length < 2) return { ok: false, reason: 'carryShares-item' };
        const tk = toSafeInt(pair[0]), ms = toSafeNonNegInt(pair[1]);
        if (!Number.isSafeInteger(tk) || tk < TOKEN_UNKNOWN || ms < 0) return { ok: false, reason: 'carryShares-val' };
      }
    }
    if (msg.midnightCarryDays !== undefined && msg.midnightCarryDays !== null) {
      if (!Array.isArray(msg.midnightCarryDays)) return { ok: false, reason: 'midnightCarryDays' };
      for (let i = 0; i < msg.midnightCarryDays.length; i++) {
        const di = toSafeNonNegInt(msg.midnightCarryDays[i]);
        if (di < 0 || di >= dayCount) return { ok: false, reason: 'midnightCarryDays-idx' };
      }
    }
  } else if (ctx.knownDayCount !== undefined && ctx.knownDayCount >= 0) {
    dayCount = ctx.knownDayCount;
  }

  if (!Array.isArray(msg.rows)) return { ok: false, reason: 'rows' };
  for (let i = 0; i < msg.rows.length; i++) {
    const r = msg.rows[i];
    if (!Array.isArray(r) || r.length < 3) return { ok: false, reason: 'row-shape' };
    const ti = toSafeNonNegInt(r[0]);
    const di = toSafeNonNegInt(r[1]);
    const fl = toSafeNonNegInt(r[2]);
    if (ti < 0 || (atlasTotal >= 0 && ti >= atlasTotal)) return { ok: false, reason: 'row-treeIndex' };
    if (di < 0 || (dayCount >= 0 && di >= dayCount)) return { ok: false, reason: 'row-dayIndex' };
    if (fl < 0 || fl > 7) return { ok: false, reason: 'row-flags' };
  }

  if (msg.shares !== undefined && msg.shares !== null) {
    if (!Array.isArray(msg.shares)) return { ok: false, reason: 'shares' };
    for (let i = 0; i < msg.shares.length; i++) {
      const s = msg.shares[i];
      if (!Array.isArray(s) || s.length < 3) return { ok: false, reason: 'share-shape' };
      const ti = toSafeNonNegInt(s[0]);
      const tk = toSafeInt(s[1]);
      const ms = toSafeNonNegInt(s[2]);
      if (ti < 0 || (atlasTotal >= 0 && ti >= atlasTotal)) return { ok: false, reason: 'share-treeIndex' };
      if (!Number.isSafeInteger(tk) || tk < TOKEN_UNKNOWN) return { ok: false, reason: 'share-token' };
      if (ms < 0) return { ok: false, reason: 'share-ms' };
    }
  }

  if (msg.dayWork !== undefined && msg.dayWork !== null) {
    if (!Array.isArray(msg.dayWork)) return { ok: false, reason: 'dayWork' };
    for (let i = 0; i < msg.dayWork.length; i++) {
      const w = msg.dayWork[i];
      if (!Array.isArray(w) || w.length < 3) return { ok: false, reason: 'dayWork-shape' };
      const di = toSafeNonNegInt(w[0]);
      const tk = toSafeInt(w[1]);
      const ms = toSafeNonNegInt(w[2]);
      if (di < 0 || (dayCount >= 0 && di >= dayCount)) return { ok: false, reason: 'dayWork-dayIndex' };
      if (!Number.isSafeInteger(tk) || tk < TOKEN_UNKNOWN) return { ok: false, reason: 'dayWork-token' };
      if (ms < 0) return { ok: false, reason: 'dayWork-ms' };
    }
  }

  return {
    ok: true,
    header: { revision, projectRev, session, request, page, pages, canFilter: msg.canFilter, sample: !!msg.sample }
  };
}

// ---------------------------------------------------------------------------
// 倒排项目索引与 O(log N) 日期查询引擎
// ---------------------------------------------------------------------------
function defaultProjectMeta(token) {
  if (token === TOKEN_UNCLASSIFIED) {
    return {
      token: TOKEN_UNCLASSIFIED,
      name: '未归类',
      colorIndex: -1,
      color: '#8f988c',
      symbolIndex: -1,
      symbol: '○',
      archived: false,
      isSpecial: true
    };
  }
  if (token === TOKEN_UNKNOWN) {
    return {
      token: TOKEN_UNKNOWN,
      name: '历史信息不足',
      colorIndex: -1,
      color: '#888e96',
      symbolIndex: -1,
      symbol: '◌',
      archived: false,
      isSpecial: true
    };
  }
  const idx = Math.abs(token - 1) % PROJECT_COLORS.length;
  return {
    token,
    name: '项目 #' + token,
    colorIndex: idx,
    color: PROJECT_COLORS[idx],
    symbolIndex: idx % PROJECT_SYMBOLS.length,
    symbol: PROJECT_SYMBOLS[idx % PROJECT_SYMBOLS.length],
    archived: false,
    isSpecial: false
  };
}

export class GroveIndex {
  constructor(payload, opts = {}) {
    this.schema = payload.schema ?? GROVE_SCHEMA;
    this.revision = payload.revision ?? 0;
    this.projectRev = payload.projectRev ?? 0;
    this.session = payload.session ?? 0;
    this.request = payload.request ?? 0;
    this.canFilter = !!payload.canFilter;
    this.sample = !!payload.sample;
    this.atlasOnly = !!opts.atlasOnly;
    this.featureFlags = normalizeFeatureFlags(payload.featureFlags);

    this.days = Array.isArray(payload.days) ? payload.days.slice() : [];
    const dayCount = this.days.length;
    this.dayOrdinals = new Int32Array(dayCount);
    this._dayIndexByStr = new Map();
    for (let i = 0; i < dayCount; i++) {
      this.dayOrdinals[i] = parseDayOrdinal(this.days[i]) ?? 0;
      this._dayIndexByStr.set(this.days[i], i);
    }

    this.asOfDay = isValidDay(payload.asOfDay)
      ? payload.asOfDay
      : (dayCount > 0 ? this.days[dayCount - 1] : null);
    this.asOfOrdinal = this.asOfDay ? parseDayOrdinal(this.asOfDay) : null;
    this.carryMs = toSafeNonNegInt(payload.carryMs, 0);
    this.carryShares = Array.isArray(payload.carryShares)
      ? payload.carryShares.map(p => ({ token: p[0], ms: p[1] }))
      : [];
    this.midnightCarryDaySet = new Set(Array.isArray(payload.midnightCarryDays) ? payload.midnightCarryDays : []);

    // 项目元数据（按需由 grove-labels 填充，绝不猜测或提前泄露名称）
    this._labels = new Map();
    this._labelsLoaded = false;

    // 1) 构建每棵树的归属记录
    const sharesByTree = new Map();
    const rawShares = Array.isArray(payload.shares) ? payload.shares : [];
    const allTokens = new Set();
    for (let i = 0; i < rawShares.length; i++) {
      const [treeIndex, token, ms] = rawShares[i];
      allTokens.add(token);
      let list = sharesByTree.get(treeIndex);
      if (!list) {
        list = [];
        sharesByTree.set(treeIndex, list);
      }
      list.push({ token, ms, tiny: ms === 0 });
    }

    const rawRows = Array.isArray(payload.rows) ? payload.rows : [];
    this.rows = [];
    this.treeById = new Map();
    this._treesPerDay = new Int32Array(dayCount);

    for (let i = 0; i < rawRows.length; i++) {
      const [treeIndex, dayIndex, rawFlags] = rawRows[i];
      const day = this.days[dayIndex];
      const dayOrdinal = this.dayOrdinals[dayIndex];
      const shares = sharesByTree.get(treeIndex) || [];

      // 已知项目仅统计 token > 0；0（未归类）与 -1（历史信息不足）绝不计为第二个已知项目！
      const knownTokens = [];
      let hasUnclassified = false;
      let hasUnknown = false;
      let totalShareMs = 0;
      for (let j = 0; j < shares.length; j++) {
        const s = shares[j];
        totalShareMs += s.ms;
        if (s.token > 0) {
          if (!knownTokens.includes(s.token)) knownTokens.push(s.token);
        } else if (s.token === TOKEN_UNCLASSIFIED) {
          hasUnclassified = true;
        } else if (s.token === TOKEN_UNKNOWN) {
          hasUnknown = true;
        }
      }
      const coCultivated = shares.length > 0
        ? knownTokens.length >= 2
        : Boolean(rawFlags & FLAG_CO_CULTIVATED);
      const incomplete = hasUnknown || Boolean(rawFlags & FLAG_INCOMPLETE);
      const hasConflict = Boolean(rawFlags & FLAG_CONFLICT);
      let flags = rawFlags & 7;
      if (coCultivated) flags |= FLAG_CO_CULTIVATED;
      else if (shares.length > 0) flags &= ~FLAG_CO_CULTIVATED;
      if (incomplete) flags |= FLAG_INCOMPLETE;

      const entry = {
        treeIndex,
        dayIndex,
        day,
        dayOrdinal,
        flags,
        shares,
        totalShareMs,
        knownTokens,
        coCultivated,
        hasUnclassified,
        hasUnknown,
        incomplete,
        hasConflict
      };
      this.rows.push(entry);
      this.treeById.set(treeIndex, entry);
      if (dayIndex >= 0 && dayIndex < dayCount) this._treesPerDay[dayIndex]++;
    }

    // 排序 rows（按 treeIndex 升序，确保 expectedAt 阶段数组与树索引严格对齐）
    this.rows.sort((a, b) => a.treeIndex - b.treeIndex);
    this.treeCount = this.rows.length;

    // 按日期升序排列的树前缀计数，供 O(log D) 统计截至某日的全林总棵数
    this._treeCountPrefix = new Int32Array(dayCount + 1);
    for (let i = 0; i < dayCount; i++) {
      this._treeCountPrefix[i + 1] = this._treeCountPrefix[i] + this._treesPerDay[i];
    }

    // 2) 构建每日工时索引与每项目工时前缀和（万树级 O(log D) 范围/累计查询）
    const rawDayWork = Array.isArray(payload.dayWork) ? payload.dayWork : [];
    this._dayWorkByDay = Array.from({ length: dayCount }, () => []);
    this._totalWorkPerDay = new Float64Array(dayCount);
    const workByTokenDay = new Map(); // token -> Map<dayIndex, ms>

    for (let i = 0; i < rawDayWork.length; i++) {
      const [dayIndex, token, ms] = rawDayWork[i];
      if (dayIndex < 0 || dayIndex >= dayCount) continue;
      allTokens.add(token);
      this._dayWorkByDay[dayIndex].push({ token, ms, tiny: ms === 0 });
      this._totalWorkPerDay[dayIndex] += ms;
      let dm = workByTokenDay.get(token);
      if (!dm) {
        dm = new Map();
        workByTokenDay.set(token, dm);
      }
      dm.set(dayIndex, (dm.get(dayIndex) || 0) + ms);
    }

    this._totalWorkPrefix = new Float64Array(dayCount + 1);
    for (let i = 0; i < dayCount; i++) {
      this._totalWorkPrefix[i + 1] = this._totalWorkPrefix[i] + this._totalWorkPerDay[i];
    }

    // 3) 倒排项目索引：每个 token -> 按日升序的参与树、参与日、工时前缀和
    this.tokens = Array.from(allTokens).sort((a, b) => a - b);
    this.knownProjectTokens = this.tokens.filter(t => t > 0);
    this._projectTreeRows = new Map();     // token -> entry[] (sorted by dayOrdinal, treeIndex)
    this._projectTreeDayOrds = new Map();  // token -> Int32Array
    this._projectTreeCoPrefix = new Map(); // token -> Int32Array (coCultivated prefix count)
    this._firstIncompleteDay = new Map();
    this._projectWorkDays = new Map();     // token -> { dayIndices: Int32Array, dayOrdinals: Int32Array, dayMs: Float64Array, prefixMs: Float64Array }

    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const seen = new Set();
      for (let j = 0; j < row.shares.length; j++) {
        const tk = row.shares[j].token;
        if (seen.has(tk)) continue;
        seen.add(tk);
        let arr = this._projectTreeRows.get(tk);
        if (!arr) {
          arr = [];
          this._projectTreeRows.set(tk, arr);
        }
        arr.push(row);
      }
    }

    for (const [tk, arr] of this._projectTreeRows) {
      arr.sort((a, b) => a.dayOrdinal - b.dayOrdinal || a.treeIndex - b.treeIndex);
      const ords = new Int32Array(arr.length);
      const coPre = new Int32Array(arr.length + 1);
      for (let i = 0; i < arr.length; i++) {
        ords[i] = arr[i].dayOrdinal;
        coPre[i + 1] = coPre[i] + (arr[i].coCultivated ? 1 : 0);
        if ((arr[i].incomplete || arr[i].hasUnclassified) && !this._firstIncompleteDay.has(tk)) {
          this._firstIncompleteDay.set(tk, arr[i].dayOrdinal);
        }
      }
      this._projectTreeDayOrds.set(tk, ords);
      this._projectTreeCoPrefix.set(tk, coPre);
    }

    // 全林共同培育树（按日升序）供 O(log N) 统计截至某日的共同培育棵数
    const coRows = this.rows.filter(r => r.coCultivated)
      .sort((a, b) => a.dayOrdinal - b.dayOrdinal || a.treeIndex - b.treeIndex);
    this._allCoDayOrds = new Int32Array(coRows.length);
    for (let i = 0; i < coRows.length; i++) this._allCoDayOrds[i] = coRows[i].dayOrdinal;

    for (const [tk, dm] of workByTokenDay) {
      const sortedDays = Array.from(dm.keys()).sort((a, b) => a - b);
      const n = sortedDays.length;
      const dayIndices = new Int32Array(n);
      const dayOrdinals = new Int32Array(n);
      const dayMs = new Float64Array(n);
      const prefixMs = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) {
        const di = sortedDays[i];
        const ms = dm.get(di) || 0;
        dayIndices[i] = di;
        dayOrdinals[i] = this.dayOrdinals[di];
        dayMs[i] = ms;
        prefixMs[i + 1] = prefixMs[i] + ms;
      }
      this._projectWorkDays.set(tk, { dayIndices, dayOrdinals, dayMs, prefixMs });
    }

    if (opts.labels) this.setLabels(opts.labels);
  }

  get labelsLoaded() {
    return this._labelsLoaded;
  }

  setLabels(labelsOrMsg) {
    if (!labelsOrMsg) return false;
    if (Array.isArray(labelsOrMsg.items)) {
      this._labels.clear();
      for (let i = 0; i < labelsOrMsg.items.length; i++) {
        const it = labelsOrMsg.items[i];
        if (!it || !Number.isSafeInteger(it.token) || it.token <= 0) continue;
        const cIdx = Number.isSafeInteger(it.color)
          ? ((it.color % PROJECT_COLORS.length) + PROJECT_COLORS.length) % PROJECT_COLORS.length
          : (Math.abs(it.token - 1) % PROJECT_COLORS.length);
        const sIdx = Number.isSafeInteger(it.symbol)
          ? ((it.symbol % PROJECT_SYMBOLS.length) + PROJECT_SYMBOLS.length) % PROJECT_SYMBOLS.length
          : (cIdx % PROJECT_SYMBOLS.length);
        this._labels.set(it.token, {
          token: it.token,
          name: typeof it.name === 'string' && it.name.trim() ? it.name.trim() : ('项目 #' + it.token),
          colorIndex: cIdx,
          color: PROJECT_COLORS[cIdx],
          symbolIndex: sIdx,
          symbol: PROJECT_SYMBOLS[sIdx],
          archived: !!it.archived,
          isSpecial: false
        });
      }
      this._labelsLoaded = true;
      return true;
    }
    if (typeof labelsOrMsg === 'object') {
      this._labels.clear();
      for (const [k, val] of Object.entries(labelsOrMsg)) {
        const tk = Number(k);
        if (!Number.isSafeInteger(tk) || tk <= 0) continue;
        if (typeof val === 'string') {
          const def = defaultProjectMeta(tk);
          this._labels.set(tk, { ...def, name: val.trim() || def.name });
        } else if (val && typeof val === 'object') {
          const def = defaultProjectMeta(tk);
          const cIdx = Number.isSafeInteger(val.color)
            ? ((val.color % PROJECT_COLORS.length) + PROJECT_COLORS.length) % PROJECT_COLORS.length
            : def.colorIndex;
          const sIdx = Number.isSafeInteger(val.symbol)
            ? ((val.symbol % PROJECT_SYMBOLS.length) + PROJECT_SYMBOLS.length) % PROJECT_SYMBOLS.length
            : def.symbolIndex;
          this._labels.set(tk, {
            token: tk,
            name: typeof val.name === 'string' && val.name.trim() ? val.name.trim() : def.name,
            colorIndex: cIdx,
            color: PROJECT_COLORS[cIdx],
            symbolIndex: sIdx,
            symbol: PROJECT_SYMBOLS[sIdx],
            archived: !!val.archived,
            isSpecial: false
          });
        }
      }
      this._labelsLoaded = true;
      return true;
    }
    return false;
  }

  getProjectMeta(token) {
    if (token === TOKEN_UNCLASSIFIED || token === TOKEN_UNKNOWN) return defaultProjectMeta(token);
    return this._labels.get(token) || defaultProjectMeta(token);
  }

  listProjects(opts = {}) {
    const includeArchived = opts.includeArchived !== false;
    const includeSpecial = opts.includeSpecial !== false;
    const tokenSet = new Set(this.tokens);
    for (const tk of this._labels.keys()) tokenSet.add(tk);
    const out = [];
    const sorted = Array.from(tokenSet).sort((a, b) => {
      // 已知项目按令牌升序在前，未归类(0) 与 历史信息不足(-1) 在后
      const aSpec = a <= 0 ? 1 : 0;
      const bSpec = b <= 0 ? 1 : 0;
      if (aSpec !== bSpec) return aSpec - bSpec;
      if (aSpec === 1) return b - a; // 0 在 -1 前
      return a - b;
    });
    for (let i = 0; i < sorted.length; i++) {
      const tk = sorted[i];
      if (!includeSpecial && tk <= 0) continue;
      const meta = this.getProjectMeta(tk);
      if (!includeArchived && meta.archived) continue;
      out.push(meta);
    }
    return out;
  }

  findDayIndex(ymd) {
    const idx = this._dayIndexByStr.get(ymd);
    return idx === undefined ? -1 : idx;
  }

  upperBoundDay(asOfDay) {
    const ord = parseDayOrdinal(asOfDay);
    if (ord === null) return this.days.length;
    return upperBoundInt(this.dayOrdinals, ord);
  }

  getTreeRow(treeIndex) {
    return this.treeById.get(treeIndex) || null;
  }

  getProjectWorkUpTo(token, asOfOrdinal) {
    const rec = this._projectWorkDays.get(token);
    if (!rec) return 0;
    const idx = upperBoundInt(rec.dayOrdinals, asOfOrdinal);
    return rec.prefixMs[idx];
  }

  getProjectWorkOnDay(token, dayOrdinal) {
    const rec = this._projectWorkDays.get(token);
    if (!rec) return 0;
    const idx = lowerBoundInt(rec.dayOrdinals, dayOrdinal);
    if (idx < rec.dayOrdinals.length && rec.dayOrdinals[idx] === dayOrdinal) {
      return rec.dayMs[idx];
    }
    return 0;
  }

  getProjectWorkRange(token, fromDay, toDay) {
    const fromOrd = parseDayOrdinal(fromDay);
    const toOrd = parseDayOrdinal(toDay);
    if (fromOrd === null || toOrd === null || toOrd < fromOrd) return 0;
    const rec = this._projectWorkDays.get(token);
    if (!rec) return 0;
    const lo = lowerBoundInt(rec.dayOrdinals, fromOrd);
    const hi = upperBoundInt(rec.dayOrdinals, toOrd);
    return rec.prefixMs[hi] - rec.prefixMs[lo];
  }

  getProjectTreeCountsUpTo(token, asOfOrdinal) {
    const ords = this._projectTreeDayOrds.get(token);
    if (!ords) return { treeCount: 0, coCultivatedCount: 0 };
    const count = upperBoundInt(ords, asOfOrdinal);
    const coPre = this._projectTreeCoPrefix.get(token);
    return {
      treeCount: count,
      coCultivatedCount: coPre ? coPre[count] : 0
    };
  }

  getTreeInfo(treeIndex, asOfDay = this.asOfDay, filterToken = null, opts = {}) {
    const row = this.treeById.get(treeIndex);
    const day = row ? row.day : (opts.fallbackDay || null);
    const growth = resolveTreeGrowth(day, asOfDay, { enableGrowth: opts.enableGrowth !== false });
    if (!row) {
      return {
        treeIndex,
        day,
        ...growth,
        shares: [],
        knownTokens: [],
        coCultivated: false,
        hasUnclassified: false,
        hasUnknown: false,
        incomplete: false,
        hasConflict: false,
        matchesFilter: filterToken === null || filterToken === undefined,
        filterShareMs: 0,
        filterShareRatio: 0,
        primaryMeta: null,
        secondaryMeta: null
      };
    }

    const activeFilter = filterToken !== null && filterToken !== undefined && this.canFilter;
    let matchesFilter = !activeFilter;
    let filterShareMs = 0;
    let filterShareRatio = 0;
    if (activeFilter) {
      for (let i = 0; i < row.shares.length; i++) {
        const s = row.shares[i];
        if (s.token === filterToken) {
          matchesFilter = true;
          filterShareMs += s.ms;
        }
      }
      if (matchesFilter) {
        const denom = row.totalShareMs > 0 ? row.totalShareMs : TREE_CARRY_MS;
        filterShareRatio = filterShareMs > 0 ? Math.max(0.08, Math.min(1, filterShareMs / denom)) : 0.08;
      }
    }

    // 决定双圈颜色：若当前有筛选项目，以筛选项目为主圈、另一已知项目（份额最大者）为副圈
    let primaryToken = null;
    let secondaryToken = null;
    if (activeFilter && matchesFilter) {
      primaryToken = filterToken;
      if (row.coCultivated && filterToken > 0) {
        let bestMs = -1;
        for (let i = 0; i < row.shares.length; i++) {
          const s = row.shares[i];
          if (s.token > 0 && s.token !== filterToken && s.ms > bestMs) {
            bestMs = s.ms;
            secondaryToken = s.token;
          }
        }
      }
    } else if (row.knownTokens.length > 0) {
      // 无筛选时按份额排序取主/副已知项目
      let best1 = -1, best2 = -1;
      for (let i = 0; i < row.shares.length; i++) {
        const s = row.shares[i];
        if (s.token <= 0) continue;
        if (s.ms > best1) {
          best2 = best1; secondaryToken = primaryToken;
          best1 = s.ms; primaryToken = s.token;
        } else if (s.token !== primaryToken && s.ms > best2) {
          best2 = s.ms; secondaryToken = s.token;
        }
      }
    }

    return {
      treeIndex,
      day: row.day,
      ...growth,
      flags: row.flags,
      shares: row.shares.map(s => ({
        ...s,
        meta: this.getProjectMeta(s.token)
      })),
      knownTokens: row.knownTokens,
      coCultivated: row.coCultivated,
      hasUnclassified: row.hasUnclassified,
      hasUnknown: row.hasUnknown,
      incomplete: row.incomplete,
      hasConflict: row.hasConflict,
      matchesFilter,
      filterShareMs,
      filterShareRatio,
      primaryMeta: primaryToken !== null ? this.getProjectMeta(primaryToken) : null,
      secondaryMeta: secondaryToken !== null ? this.getProjectMeta(secondaryToken) : null
    };
  }

  getTreeStagesAt(asOfDay = this.asOfDay, opts = {}) {
    const out = [];
    const enableGrowth = opts.enableGrowth !== false;
    for (let i = 0; i < this.rows.length; i++) {
      const st = treeStage(this.rows[i].day, asOfDay);
      if (st === -1) continue;
      if (st === -2) out.push(3);
      else out.push(enableGrowth ? st : 3);
    }
    return out;
  }

  getSnapshotAt(asOfDay = this.asOfDay, filterToken = null) {
    const effDay = isValidDay(asOfDay) ? asOfDay : this.asOfDay;
    const asOfOrd = effDay ? parseDayOrdinal(effDay) : null;
    if (asOfOrd === null) {
      return {
        asOfDay: effDay,
        totalTrees: 0,
        coCultivatedTrees: 0,
        totalWorkMs: 0,
        dayWorkOnDateMs: 0,
        dayTreesOnDate: 0,
        carryMs: 0,
        pendingMidnight: false,
        byProject: new Map(),
        filtered: null
      };
    }

    const dayUpper = upperBoundInt(this.dayOrdinals, asOfOrd);
    const totalTrees = this._treeCountPrefix[dayUpper];
    const totalWorkMs = this._totalWorkPrefix[dayUpper];
    const coCultivatedTrees = upperBoundInt(this._allCoDayOrds, asOfOrd);

    const exactDayIdx = this.findDayIndex(effDay);
    const dayWorkOnDateMs = exactDayIdx >= 0 ? this._totalWorkPerDay[exactDayIdx] : 0;
    const dayTreesOnDate = exactDayIdx >= 0 ? this._treesPerDay[exactDayIdx] : 0;
    const pendingMidnight = exactDayIdx >= 0 && this.midnightCarryDaySet.has(exactDayIdx);

    // 计算截至该日的全局余量：优先与权威 carryMs 对齐，回看早日按守恒公式推算且绝不超出 25 分钟
    let carryMs = 0;
    if (effDay === this.asOfDay && this.carryMs >= 0) {
      carryMs = this.carryMs;
    } else if (pendingMidnight) {
      carryMs = TREE_CARRY_MS;
    } else {
      const rem = totalWorkMs - totalTrees * TREE_CARRY_MS;
      if (rem >= 0 && rem < TREE_CARRY_MS) carryMs = rem;
      else if (totalWorkMs > 0) carryMs = totalWorkMs % TREE_CARRY_MS;
    }

    const byProject = new Map();
    for (let i = 0; i < this.tokens.length; i++) {
      const tk = this.tokens[i];
      const workMs = this.getProjectWorkUpTo(tk, asOfOrd);
      const dayWorkMs = this.getProjectWorkOnDay(tk, asOfOrd);
      const counts = this.getProjectTreeCountsUpTo(tk, asOfOrd);
      byProject.set(tk, {
        token: tk,
        meta: this.getProjectMeta(tk),
        workMs,
        dayWorkMs,
        treeCount: counts.treeCount,
        hasIncomplete: this._firstIncompleteDay.get(tk) <= asOfOrd,
        coCultivatedCount: counts.coCultivatedCount
      });
    }

    let filtered = null;
    if (filterToken !== null && filterToken !== undefined && this.canFilter) {
      const existing = byProject.get(filterToken) || {
        token: filterToken,
        meta: this.getProjectMeta(filterToken),
        workMs: 0,
        dayWorkMs: 0,
        treeCount: 0,
        coCultivatedCount: 0
      };
      let filteredDayTrees = 0;
      const matchingTreeIds = [];
      const rows = this._projectTreeRows.get(filterToken);
      if (rows) {
        const ords = this._projectTreeDayOrds.get(filterToken);
        const hi = upperBoundInt(ords, asOfOrd);
        for (let i = 0; i < hi; i++) {
          matchingTreeIds.push(rows[i].treeIndex);
          if (rows[i].dayOrdinal === asOfOrd) filteredDayTrees++;
        }
      }
      filtered = {
        ...existing,
        dayTreesOnDate: filteredDayTrees,
        matchingTreeIds
      };
    }

    return {
      asOfDay: effDay,
      asOfOrdinal: asOfOrd,
      totalTrees,
      coCultivatedTrees,
      totalWorkMs,
      dayWorkOnDateMs,
      dayTreesOnDate,
      carryMs,
      pendingMidnight,
      byProject,
      filtered
    };
  }

  getActiveDays(filterToken = null, opts = {}) {
    const includeWorkOnly = opts.includeWorkOnly !== false;
    if (filterToken === null || filterToken === undefined || !this.canFilter) {
      if (includeWorkOnly) return this.days.slice();
      const out = [];
      for (let i = 0; i < this.days.length; i++) {
        if (this._treesPerDay[i] > 0) out.push(this.days[i]);
      }
      return out;
    }

    const dayIdxSet = new Set();
    const rows = this._projectTreeRows.get(filterToken);
    if (rows) {
      for (let i = 0; i < rows.length; i++) dayIdxSet.add(rows[i].dayIndex);
    }
    if (includeWorkOnly) {
      const w = this._projectWorkDays.get(filterToken);
      if (w) {
        for (let i = 0; i < w.dayIndices.length; i++) dayIdxSet.add(w.dayIndices[i]);
      }
    }
    return Array.from(dayIdxSet).sort((a, b) => a - b).map(di => this.days[di]);
  }

  getProjectDayClusters(filterToken = null, asOfDay = this.asOfDay) {
    const asOfOrd = isValidDay(asOfDay) ? parseDayOrdinal(asOfDay) : this.asOfOrdinal;
    if (asOfOrd === null) return [];
    const byDay = new Map();
    const activeFilter = filterToken !== null && filterToken !== undefined && this.canFilter;
    const sourceRows = activeFilter ? (this._projectTreeRows.get(filterToken) || []) : this.rows;
    for (let i = 0; i < sourceRows.length; i++) {
      const r = sourceRows[i];
      if (r.dayOrdinal > asOfOrd) continue;
      let cluster = byDay.get(r.dayIndex);
      if (!cluster) {
        cluster = {
          day: r.day,
          dayIndex: r.dayIndex,
          dayOrdinal: r.dayOrdinal,
          treeIds: [],
          count: 0,
          workMs: activeFilter
            ? this.getProjectWorkOnDay(filterToken, r.dayOrdinal)
            : this._totalWorkPerDay[r.dayIndex],
          firstTreeId: r.treeIndex
        };
        byDay.set(r.dayIndex, cluster);
      }
      cluster.treeIds.push(r.treeIndex);
      cluster.count++;
    }
    return Array.from(byDay.values()).sort((a, b) => a.dayOrdinal - b.dayOrdinal);
  }
}

export function createGroveIndex(payload, opts = {}) {
  return new GroveIndex(payload, opts);
}

// 降级模式：仅使用现有 atlas.days 构造只读日期索引（canFilter = false），支持按日树龄与回溯（V17 / W01）
export function createAtlasOnlyGroveIndex(atlas, opts = {}) {
  const daysMap = new Map();
  const rawDays = Array.isArray(atlas?.days) ? atlas.days : [];
  for (let i = 0; i < rawDays.length; i++) {
    const d = rawDays[i];
    if (!d || !isValidDay(d.date)) continue;
    let list = daysMap.get(d.date);
    if (!list) {
      list = [];
      daysMap.set(d.date, list);
    }
    if (Array.isArray(d.trees)) {
      for (let j = 0; j < d.trees.length; j++) {
        const t = d.trees[j];
        if (Array.isArray(t) && Number.isSafeInteger(t[0]) && t[0] >= 0) list.push(t[0]);
      }
    }
  }
  const today = isValidDay(atlas?.today) ? atlas.today : null;
  if (today && !daysMap.has(today)) daysMap.set(today, []);
  const sortedDays = Array.from(daysMap.keys()).sort();
  const rows = [];
  for (let di = 0; di < sortedDays.length; di++) {
    const ids = daysMap.get(sortedDays[di]);
    for (let j = 0; j < ids.length; j++) rows.push([ids[j], di, 0]);
  }
  return new GroveIndex({
    kind: 'grove',
    schema: GROVE_SCHEMA,
    revision: toSafeNonNegInt(atlas?.revision, 0),
    projectRev: 0,
    session: toSafeNonNegInt(opts.session, 0),
    request: 0,
    canFilter: false,
    sample: !!opts.sample,
    days: sortedDays,
    rows,
    shares: [],
    dayWork: [],
    asOfDay: today || (sortedDays.length ? sortedDays[sortedDays.length - 1] : null),
    carryMs: toSafeNonNegInt(opts.carryMs, 0),
    featureFlags: opts.featureFlags
  }, { atlasOnly: true });
}

// ---------------------------------------------------------------------------
// 多页乱序拼装与修订/会话/撤销状态机（V17 / V18）
// ---------------------------------------------------------------------------
export class GroveAssembler {
  constructor(opts = {}) {
    this.session = toSafeNonNegInt(opts.session, 0);
    this.atlasRevision = opts.atlasRevision !== undefined ? opts.atlasRevision : null;
    this.atlasTotal = opts.atlasTotal !== undefined ? opts.atlasTotal : null;
    this.minProjectRev = 0;
    this.latestMeta = null;
    this.activeIndex = null;
    this._pending = new Map(); // batchKey -> { session, revision, projectRev, request, pages, pageMap }
    this._lastLabels = null;
    this._revokedFloor = { revision: 0, projectRev: 0 };
  }

  setAtlasContext(revision, total, session = this.session) {
    if (Number.isSafeInteger(session) && session >= 0 && session !== this.session) {
      this.session = session;
      this._pending.clear();
      this._lastLabels = null;
    }
    if (Number.isSafeInteger(revision)) this.atlasRevision = revision;
    if (Number.isSafeInteger(total) && total >= 0) this.atlasTotal = total;
    // 清理不匹配新结构版本的未完成分片
    for (const [k, batch] of this._pending) {
      if (this.atlasRevision !== null && batch.revision !== this.atlasRevision) {
        this._pending.delete(k);
      }
    }
  }

  acceptMeta(msg) {
    if (!msg || typeof msg !== 'object' || msg.kind !== 'grove-meta') return { ok: false, reason: 'kind' };
    if (msg.schema !== GROVE_SCHEMA) return { ok: false, reason: 'schema', fallbackClassic: true };
    const revision = toSafeNonNegInt(msg.revision);
    const projectRev = toSafeNonNegInt(msg.projectRev);
    const session = toSafeNonNegInt(msg.session);
    if (revision < 0 || projectRev < 0 || session < 0) return { ok: false, reason: 'header' };
    if (this.session > 0 && session < this.session) return { ok: false, reason: 'stale-session' };
    if (this.atlasRevision !== null && revision !== this.atlasRevision) return { ok: false, reason: 'revision-mismatch' };
    if (projectRev < this.minProjectRev) return { ok: false, reason: 'stale-project-rev' };

    const sessionChanged = session !== this.session;
    const projectRevChanged = !this.latestMeta || projectRev !== this.latestMeta.projectRev;
    this.session = session;
    this.minProjectRev = Math.max(this.minProjectRev, projectRev);
    this.latestMeta = {
      schema: GROVE_SCHEMA,
      revision,
      projectRev,
      session,
      canFilter: !!msg.canFilter,
      canReplay: msg.canReplay !== false,
      canGrowth: msg.canGrowth !== false,
      sample: !!msg.sample,
      treeCount: toSafeNonNegInt(msg.treeCount, 0),
      projectCount: toSafeNonNegInt(msg.projectCount, 0),
      asOfDay: isValidDay(msg.asOfDay) ? msg.asOfDay : null,
      carryMs: toSafeNonNegInt(msg.carryMs, 0),
      featureFlags: normalizeFeatureFlags(msg.featureFlags)
    };
    if (sessionChanged || projectRevChanged) {
      this._lastLabels = null;
      for (const [k, b] of this._pending) {
        if (b.session !== session || b.projectRev < projectRev) this._pending.delete(k);
      }
    }
    return { ok: true, meta: this.latestMeta, needsReload: sessionChanged || projectRevChanged };
  }

  acceptPage(msg, opts = {}) {
    const expectedRevision = opts.atlasRevision !== undefined ? opts.atlasRevision : this.atlasRevision;
    const atlasTotal = opts.atlasTotal !== undefined ? opts.atlasTotal : this.atlasTotal;
    const expectedSession = opts.session !== undefined ? opts.session : (this.session > 0 ? this.session : undefined);

    const check = validateGrovePage(msg, {
      expectedRevision,
      expectedSession,
      minProjectRev: this.minProjectRev,
      atlasTotal
    });
    if (!check.ok) return { ok: false, committed: false, reason: check.reason, fallbackClassic: !!check.fallbackClassic };

    const { revision, projectRev, session, request, page, pages } = check.header;
    const current = this.activeIndex;
    if (current && current.session === session && current.revision === revision &&
        current.projectRev === projectRev && request < current.request) {
      return { ok: false, committed: false, reason: 'stale-request' };
    }
    if (this.latestMeta && (session !== this.latestMeta.session || revision !== this.latestMeta.revision || projectRev < this.latestMeta.projectRev)) {
      return { ok: false, committed: false, reason: 'stale-against-meta' };
    }

    const batchKey = `${session}:${revision}:${projectRev}:${request}`;
    let batch = this._pending.get(batchKey);
    if (!batch) {
      batch = { session, revision, projectRev, request, pages, pageMap: new Map() };
      this._pending.set(batchKey, batch);
    } else if (batch.pages !== pages) {
      // 同批次总页数不一致视为损坏消息，整批丢弃
      this._pending.delete(batchKey);
      return { ok: false, committed: false, reason: 'pages-mismatch' };
    }

    if (batch.pageMap.has(page)) {
      return { ok: true, committed: false, duplicate: true, received: batch.pageMap.size, pages };
    }
    batch.pageMap.set(page, msg);

    if (batch.pageMap.size < pages) {
      return { ok: true, committed: false, duplicate: false, received: batch.pageMap.size, pages };
    }

    // 全部 0..pages-1 分片到齐，按页序原子合并并执行跨页越界复核
    const p0 = batch.pageMap.get(0);
    if (!p0 || !Array.isArray(p0.days)) {
      this._pending.delete(batchKey);
      return { ok: false, committed: false, reason: 'missing-page-0' };
    }

    const dayCount = p0.days.length;
    const mergedRows = [];
    const mergedShares = [];
    const mergedDayWork = Array.isArray(p0.dayWork) ? p0.dayWork.slice() : [];
    const seenTrees = new Set();

    for (let i = 0; i < pages; i++) {
      const part = batch.pageMap.get(i);
      if (!part) {
        this._pending.delete(batchKey);
        return { ok: false, committed: false, reason: 'missing-page' };
      }
      if (part.canFilter !== p0.canFilter) {
        this._pending.delete(batchKey);
        return { ok: false, committed: false, reason: 'canFilter-mismatch' };
      }
      const rows = Array.isArray(part.rows) ? part.rows : [];
      for (let j = 0; j < rows.length; j++) {
        const [ti, di, fl] = rows[j];
        if (di < 0 || di >= dayCount || (atlasTotal !== null && atlasTotal >= 0 && ti >= atlasTotal) || seenTrees.has(ti)) {
          this._pending.delete(batchKey);
          return { ok: false, committed: false, reason: 'merged-row-bounds' };
        }
        seenTrees.add(ti);
        mergedRows.push([ti, di, fl]);
      }
      const shares = Array.isArray(part.shares) ? part.shares : [];
      for (let j = 0; j < shares.length; j++) {
        const [ti, tk, ms] = shares[j];
        if (ti < 0 || (atlasTotal !== null && atlasTotal >= 0 && ti >= atlasTotal) || tk < TOKEN_UNKNOWN || ms < 0) {
          this._pending.delete(batchKey);
          return { ok: false, committed: false, reason: 'merged-share-bounds' };
        }
        mergedShares.push([ti, tk, ms]);
      }
      if (i > 0 && Array.isArray(part.dayWork) && part.dayWork.length) {
        for (let j = 0; j < part.dayWork.length; j++) {
          const [di, tk, ms] = part.dayWork[j];
          if (di < 0 || di >= dayCount || tk < TOKEN_UNKNOWN || ms < 0) {
            this._pending.delete(batchKey);
            return { ok: false, committed: false, reason: 'merged-dayWork-bounds' };
          }
          mergedDayWork.push([di, tk, ms]);
        }
      }
    }

    // 校验所有 dayWork 的 dayIndex
    for (let j = 0; j < mergedDayWork.length; j++) {
      const di = mergedDayWork[j][0];
      if (di < 0 || di >= dayCount) {
        this._pending.delete(batchKey);
        return { ok: false, committed: false, reason: 'dayWork-bounds' };
      }
    }

    const combined = {
      kind: 'grove',
      schema: GROVE_SCHEMA,
      revision,
      projectRev,
      session,
      request,
      canFilter: p0.canFilter,
      sample: !!(p0.sample ?? opts.sample ?? this.latestMeta?.sample),
      days: p0.days,
      rows: mergedRows,
      shares: mergedShares,
      dayWork: mergedDayWork,
      asOfDay: p0.asOfDay,
      carryMs: p0.carryMs ?? 0,
      carryShares: p0.carryShares,
      midnightCarryDays: p0.midnightCarryDays,
      featureFlags: p0.featureFlags || this.latestMeta?.featureFlags
    };

    const index = createGroveIndex(combined, { labels: opts.labels });
    if (this._lastLabels && this._lastLabels.session === session && this._lastLabels.projectRev === projectRev) {
      index.setLabels(this._lastLabels.payload);
    }

    this.session = session;
    this.minProjectRev = Math.max(this.minProjectRev, projectRev);
    this.activeIndex = index;
    // 清理同批与更旧的未完成分片
    for (const [k, b] of this._pending) {
      if (k === batchKey || b.projectRev < projectRev || b.revision !== revision || b.session !== session ||
          (b.projectRev === projectRev && b.request < request)) {
        this._pending.delete(k);
      }
    }
    return { ok: true, committed: true, index, received: pages, pages };
  }

  acceptLabels(msg) {
    if (!msg || typeof msg !== 'object' || msg.kind !== 'grove-labels') return { ok: false, reason: 'kind' };
    if (msg.schema !== GROVE_SCHEMA) return { ok: false, reason: 'schema' };
    const revision = toSafeNonNegInt(msg.revision);
    const projectRev = toSafeNonNegInt(msg.projectRev);
    const session = toSafeNonNegInt(msg.session);
    if (revision < 0 || projectRev < 0 || session < 0) return { ok: false, reason: 'header' };
    if (this.session > 0 && session !== this.session) return { ok: false, reason: 'session-mismatch' };
    if (this.atlasRevision !== null && revision !== this.atlasRevision) return { ok: false, reason: 'revision-mismatch' };
    if (projectRev < this.minProjectRev) return { ok: false, reason: 'stale-project-rev' };
    if (!Array.isArray(msg.items)) return { ok: false, reason: 'items' };

    this._lastLabels = { session, revision, projectRev, payload: msg };
    if (this.activeIndex && this.activeIndex.session === session && this.activeIndex.projectRev === projectRev) {
      this.activeIndex.setLabels(msg);
    }
    return { ok: true, count: msg.items.length };
  }

  // V18: 隐私撤权 / 清空 / 删除 / 重置，立即清缓存并抬高修订门槛防止迟到回包复活旧数据
  acceptRevoke(msg) {
    const rev = msg && Number.isSafeInteger(msg.revision) ? msg.revision : this.atlasRevision;
    const pRev = msg && Number.isSafeInteger(msg.projectRev) ? msg.projectRev : (this.minProjectRev + 1);
    const sess = msg && Number.isSafeInteger(msg.session) ? msg.session : this.session;
    if (sess > 0 && this.session > 0 && sess < this.session) {
      return { ok: false, reason: 'stale-session' };
    }
    if (sess === this.session && (pRev < this.minProjectRev ||
        (this.atlasRevision !== null && rev < this.atlasRevision))) {
      return { ok: false, reason: 'stale-revoke' };
    }
    this.activeIndex = null;
    this._pending.clear();
    this._lastLabels = null;
    this.latestMeta = null;
    this.minProjectRev = Math.max(this.minProjectRev + 1, pRev);
    if (Number.isSafeInteger(rev) && rev >= 0) this._revokedFloor.revision = Math.max(this._revokedFloor.revision, rev);
    this._revokedFloor.projectRev = Math.max(this._revokedFloor.projectRev, this.minProjectRev);
    return { ok: true, reason: (msg && typeof msg.reason === 'string') ? msg.reason : 'revoke', minProjectRev: this.minProjectRev };
  }

  reset() {
    this.activeIndex = null;
    this._pending.clear();
    this._lastLabels = null;
    this.latestMeta = null;
  }
}
