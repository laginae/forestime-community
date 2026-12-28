// SPDX-License-Identifier: MPL-2.0
// 纯 JS 时光回溯与互斥视图状态控制器（零 DOM / 零 Three.js 依赖，可注入时钟与模拟 atlas）。
// 严格执行：单视图模式互斥（live | sample | replay | coach）、正交项目筛选、只读冻结快照、
// 零布局平移、零后台偷跑/补帧、快速拖动每帧至多应用一次、退出还原最新真实数据。

import {
  isValidDay,
  parseDayOrdinal,
  formatDayOrdinal,
  addCalendarDays,
  addCalendarMonths
} from './growth.js';
import {
  createAtlasOnlyGroveIndex,
  lowerBoundInt,
  upperBoundInt
} from './grove.js';

export const VIEW_MODES = Object.freeze({
  LIVE: 'live',
  SAMPLE: 'sample',
  REPLAY: 'replay',
  COACH: 'coach'
});

const VALID_MODES = new Set(Object.values(VIEW_MODES));
const DEFAULT_STEP_MS = 950;
const MAX_PLAYBACK_DT_MS = 1500;
const FADE_DISTANCE_THRESHOLD = 80;

function formatMinutesText(ms) {
  const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  if (sec < 60) return sec + ' 秒';
  const min = Math.floor(sec / 60);
  return min + ' 分钟';
}

export class ReplayController {
  constructor(opts = {}) {
    this._now = typeof opts.now === 'function' ? opts.now : () => Date.now();
    this._onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
    this._onNotice = typeof opts.onNotice === 'function' ? opts.onNotice : null;

    this.mode = VIEW_MODES.LIVE;
    this.projectFilter = null; // 正交条件：null 表示全部，非空为项目令牌（仅在 live / replay 有效）

    this._liveAtlas = opts.atlas || null;
    this._liveGrove = opts.grove || (opts.atlas ? createAtlasOnlyGroveIndex(opts.atlas) : null);

    // 进入 replay 时冻结的只读视图快照（绝不写回 app.source）
    this._frozenAtlas = null;
    this._frozenGrove = null;
    this.liveUpdatePending = false;
    this.revoked = false;

    this.cursorDay = null;
    this.selectedTreeId = null;
    this.savedCheckpoint = null;
    this.activeClusterIndex = -1;

    // 播放状态（无独立定时器，完全由主循环 tick(nowMs) 驱动）
    this.playing = false;
    this.playStepMs = DEFAULT_STEP_MS;
    this.skipEmptyDays = true;
    this._playAccumMs = 0;
    this._lastTickMs = null;

    // 拖动合并缓冲（保证每帧至多应用一次场景更新）
    this._pendingScrubDay = null;
    this._lastAppliedDay = null;
    this._lastScrubApplyMs = -Infinity;

    if (this._liveGrove?.asOfDay) {
      this.cursorDay = this._liveGrove.asOfDay;
    } else if (isValidDay(this._liveAtlas?.today)) {
      this.cursorDay = this._liveAtlas.today;
    }
  }

  get activeGrove() {
    return this.mode === VIEW_MODES.REPLAY ? this._frozenGrove : this._liveGrove;
  }

  get activeAtlas() {
    return this.mode === VIEW_MODES.REPLAY ? this._frozenAtlas : this._liveAtlas;
  }

  get isReplay() {
    return this.mode === VIEW_MODES.REPLAY;
  }

  get isReadOnly() {
    return this.mode === VIEW_MODES.REPLAY || this.mode === VIEW_MODES.SAMPLE || this.mode === VIEW_MODES.COACH;
  }

  get effectiveAsOfDay() {
    if (this.mode === VIEW_MODES.REPLAY && isValidDay(this.cursorDay)) return this.cursorDay;
    const g = this.activeGrove;
    if (g && isValidDay(g.asOfDay)) return g.asOfDay;
    if (isValidDay(this.activeAtlas?.today)) return this.activeAtlas.today;
    return this.cursorDay;
  }

  get effectiveFilter() {
    if (this.mode !== VIEW_MODES.LIVE && this.mode !== VIEW_MODES.REPLAY) return null;
    const g = this.activeGrove;
    if (!g || !g.canFilter) return null;
    return this.projectFilter;
  }

  get isRapidScrubbing() {
    return (this._now() - this._lastScrubApplyMs) < 180;
  }

  _emitChange(kind, extra = null) {
    if (this._onChange) this._onChange({ kind, state: this.getState(), extra });
  }

  _emitNotice(text) {
    if (text && this._onNotice) this._onNotice(text);
  }

  getBounds() {
    const g = this.activeGrove;
    const days = g?.days || [];
    const today = isValidDay(g?.asOfDay) ? g.asOfDay : (isValidDay(this.activeAtlas?.today) ? this.activeAtlas.today : null);
    let minDay = days.length > 0 ? days[0] : today;
    let maxDay = days.length > 0 ? days[days.length - 1] : today;
    if (today) {
      if (!minDay || today < minDay) minDay = today;
      if (!maxDay || today > maxDay) maxDay = today;
    }
    return { minDay, maxDay, today };
  }

  // -------------------------------------------------------------------------
  // 实时数据更新与撤销（V18）
  // -------------------------------------------------------------------------
  setLiveData(atlas, grove = null) {
    if (atlas) this._liveAtlas = atlas;
    if (grove) this._liveGrove = grove;
    else if (atlas && (!this._liveGrove || this._liveGrove.atlasOnly || this._liveGrove.revision !== atlas.revision)) {
      this._liveGrove = createAtlasOnlyGroveIndex(atlas);
    }
    this.revoked = false;

    if (this.mode === VIEW_MODES.REPLAY) {
      // 回看期间不直接篡改冻结快照，只标记待刷新
      this.liveUpdatePending = true;
      this._emitNotice('林地记录有新变化，可点击「刷新」查看最新状态');
      this._emitChange('live-update-pending');
      return { deferred: true };
    }

    if (this._liveGrove && !this._liveGrove.canFilter) {
      this.projectFilter = null;
    }
    const bounds = this.getBounds();
    if (!isValidDay(this.cursorDay) || this.mode === VIEW_MODES.LIVE) {
      this.cursorDay = bounds.today || bounds.maxDay || this.cursorDay;
    }
    this._emitChange('live-data');
    return { deferred: false };
  }

  refreshSnapshot(opts = {}) {
    if (this.mode !== VIEW_MODES.REPLAY) return { ok: false, reason: 'not-in-replay' };
    const prevRev = this._frozenAtlas?.revision ?? this._frozenGrove?.revision ?? null;
    const nextAtlas = opts.atlas || this._liveAtlas;
    const nextGrove = opts.grove || this._liveGrove;
    if (!nextGrove && !nextAtlas) return { ok: false, reason: 'no-live-data' };

    const nextRev = nextAtlas?.revision ?? nextGrove?.revision ?? null;
    this._liveAtlas = nextAtlas;
    this._liveGrove = nextGrove;
    // 项目序号由宿主临时分配，改名、删除或新增后旧序号可能已指向另一项目。
    if (this._frozenGrove && nextGrove && this._frozenGrove.projectRev !== nextGrove.projectRev) {
      this.projectFilter = null;
      this.activeClusterIndex = -1;
    }
    this._frozenAtlas = nextAtlas ? { ...nextAtlas } : null;
    this._frozenGrove = nextGrove || (nextAtlas ? createAtlasOnlyGroveIndex(nextAtlas) : null);
    this.liveUpdatePending = false;

    let selectionCleared = false;
    if (this.selectedTreeId !== null) {
      if (prevRev !== null && nextRev !== null && prevRev !== nextRev) {
        // 结构修订变更：禁止沿用旧 treeIndex，除非提供稳定身份解析器并唯一命中
        const resolved = typeof opts.resolveTreeId === 'function'
          ? opts.resolveTreeId(this.selectedTreeId, this._frozenAtlas, this._frozenGrove)
          : null;
        if (Number.isSafeInteger(resolved) && resolved >= 0) {
          this.selectedTreeId = resolved;
        } else {
          this.selectedTreeId = null;
          selectionCleared = true;
        }
      } else if (this._frozenGrove && !this._frozenGrove.getTreeRow(this.selectedTreeId)) {
        this.selectedTreeId = null;
        selectionCleared = true;
      }
    }

    if (this._frozenGrove && !this._frozenGrove.canFilter) {
      this.projectFilter = null;
    }
    const { minDay, maxDay } = this.getBounds();
    if (minDay && maxDay && isValidDay(this.cursorDay)) {
      if (this.cursorDay < minDay) this.cursorDay = minDay;
      if (this.cursorDay > maxDay) this.cursorDay = maxDay;
    } else if (maxDay) {
      this.cursorDay = maxDay;
    }

    this._emitChange('refresh', { selectionCleared });
    return { ok: true, selectionCleared, cursorDay: this.cursorDay };
  }

  // 隐私撤权 / 清空 / 删除 / 重置：立即清缓存、停播放、撤详情（V18）
  handleRevocation(reason = 'revoke') {
    this.stopPlayback('revoke');
    this.selectedTreeId = null;
    this.projectFilter = null;
    this._pendingScrubDay = null;
    this.activeClusterIndex = -1;
    this.revoked = true;
    this.liveUpdatePending = false;

    if (this.mode === VIEW_MODES.REPLAY) {
      this._frozenGrove = this._liveAtlas ? createAtlasOnlyGroveIndex(this._liveAtlas) : null;
    }
    this._liveGrove = this._liveAtlas ? createAtlasOnlyGroveIndex(this._liveAtlas) : null;
    this._emitNotice(reason==='privacy'?'项目显示已调整，当前按日期回看':'记录已更新，已切回常规林地视图');
    this._emitChange('revoke', { reason });
    return { ok: true, reason };
  }

  // -------------------------------------------------------------------------
  // 互斥模式切换：live | sample | replay | coach（V26）
  // -------------------------------------------------------------------------
  enterSample() {
    if (this.mode === VIEW_MODES.REPLAY) {
      return { ok: false, reason: 'cannot-enter-sample-from-replay' };
    }
    if (this.mode === VIEW_MODES.COACH) {
      return { ok: false, reason: 'cannot-enter-sample-from-coach' };
    }
    this.stopPlayback('sample');
    this.projectFilter = null;
    this.selectedTreeId = null;
    this.mode = VIEW_MODES.SAMPLE;
    this._emitChange('mode');
    return { ok: true, mode: this.mode };
  }

  exitSample() {
    if (this.mode !== VIEW_MODES.SAMPLE) return { ok: false, reason: 'not-in-sample' };
    this.mode = VIEW_MODES.LIVE;
    this.projectFilter = null;
    this.selectedTreeId = null;
    this._emitChange('mode');
    return { ok: true, mode: this.mode };
  }

  enterCoach() {
    // 若正在回看，先干净退出回看再进入跟练
    let restorePlan = null;
    if (this.mode === VIEW_MODES.REPLAY) {
      const ex = this.exitReplay();
      restorePlan = ex.restoreTarget || null;
    } else if (this.mode === VIEW_MODES.SAMPLE) {
      this.exitSample();
    }
    this.stopPlayback('coach');
    this.projectFilter = null;
    this.selectedTreeId = null;
    this.mode = VIEW_MODES.COACH;
    this._emitChange('mode');
    return { ok: true, mode: this.mode, restorePlan };
  }

  exitCoach() {
    if (this.mode !== VIEW_MODES.COACH) return { ok: false, reason: 'not-in-coach' };
    this.mode = VIEW_MODES.LIVE;
    this._emitChange('mode');
    return { ok: true, mode: this.mode };
  }

  enterReplay(opts = {}) {
    // 禁止从 1000 棵示例林地套娃进入回看，也禁止从跟练直接套娃进入回看
    if (this.mode === VIEW_MODES.SAMPLE) {
      return { ok: false, reason: 'cannot-enter-replay-from-sample' };
    }
    if (this.mode === VIEW_MODES.COACH) {
      return { ok: false, reason: 'cannot-enter-replay-from-coach' };
    }
    if (this.mode === VIEW_MODES.REPLAY) {
      // 已在回看中：允许按需定位新日期/筛选，不覆盖原始退出还原点
      if (opts.filterToken !== undefined) this.setProjectFilter(opts.filterToken);
      if (isValidDay(opts.asOfDay)) this.setDate(opts.asOfDay, { source: 'focus' });
      return { ok: true, alreadyInReplay: true, cursorDay: this.cursorDay };
    }

    // 冻结只读快照（浅拷贝顶层元信息，不复制或改写 app.source）
    const atlas = opts.atlas || this._liveAtlas;
    const grove = opts.grove || this._liveGrove || (atlas ? createAtlasOnlyGroveIndex(atlas) : null);
    this._frozenAtlas = atlas ? {
      revision: atlas.revision,
      total: atlas.total,
      today: atlas.today,
      daysCount: Array.isArray(atlas.days) ? atlas.days.length : 0
    } : null;
    this._frozenGrove = grove;
    this.liveUpdatePending = false;
    this.selectedTreeId = null;
    this.activeClusterIndex = -1;
    this.stopPlayback('enter');

    // 保存可恢复的入口状态（室内/座位/空中/视角/画质/导航/音量意图）
    const cp = opts.checkpoint || null;
    this.savedCheckpoint = cp ? {
      x: cp.x,
      y: cp.y,
      z: cp.z,
      yaw: cp.yaw,
      pitch: cp.pitch,
      mode: cp.mode || 'free',
      room: cp.room || null,
      seated: cp.seated || null,
      skyPlace: cp.skyPlace || null,
      wasFlying: !!cp.wasFlying,
      flightAlt: cp.flightAlt || 0,
      quality: cp.quality,
      anchor: cp.anchor || null,
      soundIntent: cp.soundIntent !== undefined ? cp.soundIntent : null,
      savedAt: this._now()
    } : null;

    this.mode = VIEW_MODES.REPLAY;

    const bounds = this.getBounds();
    const initialDay = isValidDay(opts.asOfDay)
      ? opts.asOfDay
      : (bounds.today || bounds.maxDay || null);
    this.cursorDay = initialDay;
    this._lastAppliedDay = initialDay;
    this._pendingScrubDay = null;

    if (opts.filterToken !== undefined) {
      this.setProjectFilter(opts.filterToken);
    } else if (this._frozenGrove && !this._frozenGrove.canFilter) {
      this.projectFilter = null;
    }

    // 从室内进入时建议切到安全林径观察机位，空中俯瞰则保持安全悬浮观察不坠落
    const cameraDirective = this.savedCheckpoint?.room
      ? { action: 'move-to-safe-trail', reason: 'from-indoor' }
      : this.savedCheckpoint?.wasFlying
        ? { action: 'keep-aerial-observe', reason: 'from-flight' }
        : { action: 'keep-fixed-viewpoint', reason: 'fixed-camera' };

    this._emitChange('enter-replay', { cameraDirective });
    return {
      ok: true,
      mode: this.mode,
      cursorDay: this.cursorDay,
      cameraDirective
    };
  }

  exitReplay(opts = {}) {
    if (this.mode !== VIEW_MODES.REPLAY) {
      return { ok: false, reason: 'not-in-replay' };
    }
    this.stopPlayback('exit');
    this._pendingScrubDay = null;
    this.selectedTreeId = null;
    this.activeClusterIndex = -1;

    const restoreTarget = this.savedCheckpoint;
    this.savedCheckpoint = null;
    this._frozenAtlas = null;
    this._frozenGrove = null;
    const hadLiveUpdate = this.liveUpdatePending;
    this.liveUpdatePending = false;

    if (opts.latestAtlas) this._liveAtlas = opts.latestAtlas;
    if (opts.latestGrove) this._liveGrove = opts.latestGrove;
    if (opts.clearFilter) this.projectFilter = null;
    else if (this._liveGrove && !this._liveGrove.canFilter) this.projectFilter = null;

    this.mode = VIEW_MODES.LIVE;
    const bounds = this.getBounds();
    this.cursorDay = bounds.today || bounds.maxDay || this.cursorDay;
    this._lastAppliedDay = this.cursorDay;

    this._emitChange('exit-replay', { restoreTarget, hadLiveUpdate });
    return {
      ok: true,
      mode: this.mode,
      restoreTarget,
      latestAtlas: this._liveAtlas,
      latestGrove: this._liveGrove,
      hadLiveUpdate,
      projectFilter: this.effectiveFilter
    };
  }

  // -------------------------------------------------------------------------
  // 正交项目筛选（live 与 replay 共用且保留状态）
  // -------------------------------------------------------------------------
  setProjectFilter(token) {
    if (this.mode !== VIEW_MODES.LIVE && this.mode !== VIEW_MODES.REPLAY) {
      return { ok: false, reason: 'unsupported-mode' };
    }
    if (token === null || token === undefined || token === '') {
      const changed = this.projectFilter !== null;
      this.projectFilter = null;
      this.activeClusterIndex = -1;
      if (changed) this._emitChange('filter');
      return { ok: true, changed, filterToken: null };
    }
    const g = this.activeGrove;
    if (!g || !g.canFilter) {
      this.projectFilter = null;
      return { ok: false, reason: 'cannot-filter' };
    }
    const num = Number(token);
    if (!Number.isSafeInteger(num) || num < -1) {
      return { ok: false, reason: 'invalid-token' };
    }
    const changed = this.projectFilter !== num;
    this.projectFilter = num;
    this.activeClusterIndex = -1;
    if (changed) this._emitChange('filter');
    return { ok: true, changed, filterToken: num };
  }

  // -------------------------------------------------------------------------
  // 日期游标、拖动合并、步进、周/月跳与播放
  // -------------------------------------------------------------------------
  setDate(ymd, opts = {}) {
    if (!isValidDay(ymd)) return { ok: false, reason: 'invalid-date' };
    const { minDay, maxDay } = this.getBounds();
    let clamped = ymd;
    if (minDay && clamped < minDay && !opts.allowBeforeMin) clamped = minDay;
    if (maxDay && clamped > maxDay) clamped = maxDay;

    const prevDay = this.cursorDay;
    const changed = prevDay !== clamped;
    this.cursorDay = clamped;
    this._lastAppliedDay = clamped;
    this._pendingScrubDay = null;
    if (opts.source === 'scrub') this._lastScrubApplyMs = this._now();

    // 若之前选中的树在新的日期尚未种下，清除选中
    if (this.selectedTreeId !== null && this.activeGrove) {
      const row = this.activeGrove.getTreeRow(this.selectedTreeId);
      if (!row || row.day > clamped) this.selectedTreeId = null;
    }

    const prevOrd = prevDay ? parseDayOrdinal(prevDay) : null;
    const nextOrd = parseDayOrdinal(clamped);
    const skippedDays = (prevOrd !== null && nextOrd !== null) ? Math.abs(nextOrd - prevOrd) : 0;

    const snap = this.activeGrove ? this.activeGrove.getSnapshotAt(clamped, this.effectiveFilter) : null;
    const dayWorkMs = snap ? (snap.filtered ? snap.filtered.dayWorkMs : snap.dayWorkOnDateMs) : 0;
    const dayTrees = snap ? (snap.filtered ? snap.filtered.dayTreesOnDate : snap.dayTreesOnDate) : 0;

    if (changed) this._emitChange('date', { source: opts.source || 'set', prevDay, day: clamped, skippedDays });
    return {
      ok: true,
      changed,
      prevDay,
      day: clamped,
      skippedDays,
      hasTrees: dayTrees > 0,
      dayTrees,
      dayWorkMs,
      snapshot: snap
    };
  }

  // 快速拖动时合并多次输入，在主循环渲染前每帧至多 flush 一次
  requestScrub(ymd) {
    if (!isValidDay(ymd)) return false;
    this._pendingScrubDay = ymd;
    return true;
  }

  flushScrub() {
    if (!this._pendingScrubDay) return null;
    const target = this._pendingScrubDay;
    this._pendingScrubDay = null;
    if (target === this._lastAppliedDay) return null;
    return this.setDate(target, { source: 'scrub', allowBeforeMin: true });
  }

  getActiveNavigationDays(opts = {}) {
    const g = this.activeGrove;
    if (!g) return [];
    const filter = opts.respectFilter ? this.effectiveFilter : null;
    return g.getActiveDays(filter, { includeWorkOnly: true });
  }

  stepActiveDay(delta = 1, opts = {}) {
    const dir = delta >= 0 ? 1 : -1;
    const days = this.getActiveNavigationDays(opts);
    if (!days.length) return { ok: false, reason: 'no-active-days' };

    const ords = new Int32Array(days.length);
    for (let i = 0; i < days.length; i++) ords[i] = parseDayOrdinal(days[i]);
    const curOrd = parseDayOrdinal(this.cursorDay || days[days.length - 1]);
    if (curOrd === null) return { ok: false, reason: 'no-cursor' };

    let targetIdx = -1;
    if (dir > 0) {
      targetIdx = upperBoundInt(ords, curOrd);
      if (targetIdx >= days.length) return { ok: false, atEnd: true, day: this.cursorDay };
    } else {
      targetIdx = lowerBoundInt(ords, curOrd) - 1;
      if (targetIdx < 0) return { ok: false, atStart: true, day: this.cursorDay };
    }

    const nextDay = days[targetIdx];
    const gap = Math.abs(ords[targetIdx] - curOrd);
    const res = this.setDate(nextDay, { source: opts.source || 'step' });
    const gapNotice = gap > 1 ? ('跨过 ' + (gap - 1) + ' 天') : '';
    if (gapNotice && opts.emitGapNotice !== false) this._emitNotice(gapNotice);
    return { ...res, gapDays: gap > 1 ? (gap - 1) : 0, gapNotice };
  }

  jumpDays(deltaDays) {
    if (!isValidDay(this.cursorDay)) return { ok: false, reason: 'no-cursor' };
    const next = addCalendarDays(this.cursorDay, deltaDays);
    if (!next) return { ok: false, reason: 'out-of-range' };
    return this.setDate(next, { source: 'jump-days' });
  }

  jumpWeeks(deltaWeeks) {
    return this.jumpDays(deltaWeeks * 7);
  }

  jumpMonths(deltaMonths) {
    if (!isValidDay(this.cursorDay)) return { ok: false, reason: 'no-cursor' };
    const next = addCalendarMonths(this.cursorDay, deltaMonths);
    if (!next) return { ok: false, reason: 'out-of-range' };
    return this.setDate(next, { source: 'jump-months' });
  }

  // 「今天」只定位游标，绝不退出回看模式
  goToToday() {
    this.stopPlayback('today');
    const { today, maxDay } = this.getBounds();
    const target = today || maxDay;
    if (!target) return { ok: false, reason: 'no-today' };
    return this.setDate(target, { source: 'today' });
  }

  startPlayback(opts = {}) {
    if (this.mode !== VIEW_MODES.REPLAY) return { ok: false, reason: 'not-in-replay' };
    const days = this.getActiveNavigationDays({ respectFilter: !!opts.respectFilter });
    if (!days.length) return { ok: false, reason: 'no-active-days' };
    const lastDay = days[days.length - 1];
    if (this.cursorDay && this.cursorDay >= lastDay) {
      // 从最早一天重播（手动点播放），但在最后一天自动停下不循环
      if (opts.restartFromStart !== false && days[0] < lastDay) {
        this.setDate(days[0], { source: 'play-start' });
      } else {
        return { ok: false, atEnd: true, reason: 'at-end' };
      }
    }
    this.playing = true;
    this.playStepMs = Math.max(200, Math.min(5000, Number(opts.stepMs) || this.playStepMs || DEFAULT_STEP_MS));
    this.skipEmptyDays = opts.skipEmpty !== false;
    this._playAccumMs = 0;
    this._lastTickMs = this._now();
    this._emitChange('play-start');
    return { ok: true, playing: true };
  }

  pausePlayback(reason = 'pause') {
    if (!this.playing) return false;
    this.playing = false;
    this._playAccumMs = 0;
    this._lastTickMs = null;
    this._emitChange('play-pause', { reason });
    return true;
  }

  stopPlayback(reason = 'stop') {
    const was = this.playing;
    this.playing = false;
    this._playAccumMs = 0;
    this._lastTickMs = null;
    if (was) this._emitChange('play-stop', { reason });
    return was;
  }

  // 由主循环单帧驱动；息屏/隐藏/大幅掉帧后绝不快进补帧，到达最后一天自动停止（绝不循环耗电）
  tick(nowMs = this._now()) {
    const scrubbed = this.flushScrub();
    if (!this.playing || this.mode !== VIEW_MODES.REPLAY) {
      return { scrubbed, stepped: false, stoppedAtEnd: false };
    }
    if (this._lastTickMs === null) {
      this._lastTickMs = nowMs;
      return { scrubbed, stepped: false, stoppedAtEnd: false };
    }
    const rawDt = nowMs - this._lastTickMs;
    this._lastTickMs = nowMs;
    if (!Number.isFinite(rawDt) || rawDt <= 0) {
      return { scrubbed, stepped: false, stoppedAtEnd: false };
    }
    // 挂起/休眠/标签页恢复后的大时间差直接丢弃，严禁快进补播
    if (rawDt > MAX_PLAYBACK_DT_MS) {
      this._playAccumMs = 0;
      return { scrubbed, stepped: false, stoppedAtEnd: false, droppedCatchup: true };
    }
    this._playAccumMs += rawDt;
    if (this._playAccumMs < this.playStepMs) {
      return { scrubbed, stepped: false, stoppedAtEnd: false };
    }
    // 单次 tick 至多前进一步，避免低帧率跳步
    this._playAccumMs = 0;

    let stepRes;
    if (this.skipEmptyDays) {
      stepRes = this.stepActiveDay(1, { source: 'play', emitGapNotice: true });
    } else {
      const { maxDay } = this.getBounds();
      if (!this.cursorDay || (maxDay && this.cursorDay >= maxDay)) {
        stepRes = { ok: false, atEnd: true };
      } else {
        stepRes = this.jumpDays(1);
      }
    }

    if (!stepRes.ok || stepRes.atEnd) {
      this.stopPlayback('end');
      return { scrubbed, stepped: false, stoppedAtEnd: true };
    }

    // 检查是否刚踏上最后一天，若是则立即停止（不循环）
    const activeDays = this.getActiveNavigationDays();
    const lastDay = activeDays.length ? activeDays[activeDays.length - 1] : this.getBounds().maxDay;
    if (lastDay && stepRes.day >= lastDay) {
      this.stopPlayback('end');
      return { scrubbed, stepped: true, day: stepRes.day, gapNotice: stepRes.gapNotice || '', stoppedAtEnd: true };
    }
    return { scrubbed, stepped: true, day: stepRes.day, gapNotice: stepRes.gapNotice || '', stoppedAtEnd: false };
  }

  onVisibilityChange(hidden) {
    if (hidden) {
      this.pausePlayback('hidden');
    } else {
      this._lastTickMs = this._now();
      this._playAccumMs = 0;
    }
  }

  onContextLost() {
    this.pausePlayback('context-lost');
  }

  // 休息即将结束时默认停止回看播放，不延长计时（03 D / V29）
  onRestEndingSoon() {
    return this.stopPlayback('rest-ending');
  }

  // 真实休息归零：退出附着于休息的回看，交还宿主处理到时提醒（V29）
  onRestExpired() {
    this.stopPlayback('rest-expired');
    if (this.mode === VIEW_MODES.REPLAY) {
      return this.exitReplay();
    }
    return { ok: true, mode: this.mode };
  }

  // -------------------------------------------------------------------------
  // 观察镜头定位计算（「看看那一天」与项目「上一处 / 下一处」，绝不改玩家实体或重排 atlas）
  // -------------------------------------------------------------------------
  resolveDayFocus(day = this.effectiveAsOfDay, map = null, currentCamPos = null, opts = {}) {
    if (!isValidDay(day)) return { ok: false, moved: false, reason: 'invalid-day' };
    const g = this.activeGrove;
    const filter = this.effectiveFilter;
    const snap = g ? g.getSnapshotAt(day, filter) : null;
    const dayWorkMs = snap ? (snap.filtered ? snap.filtered.dayWorkMs : snap.dayWorkOnDateMs) : 0;

    // 收集该日在当前完整 atlas.layout 中的匹配树木
    let trees = [];
    if (map && map.days) {
      const row = map.days.find(d => d.day === day);
      if (row && Array.isArray(row.trees)) {
        if (filter !== null && g) {
          trees = row.trees.filter(t => {
            const info = g.getTreeInfo(t.id, day, filter);
            return info.matchesFilter;
          });
        } else {
          trees = row.trees;
        }
      }
    }

    if (!trees.length) {
      const notice = dayWorkMs > 0
        ? ('当天投入 ' + formatMinutesText(dayWorkMs) + '，尚未种下新树')
        : '这一天没有种树记录';
      this._emitNotice(notice);
      return {
        ok: true,
        moved: false,
        hasTrees: false,
        day,
        dayWorkMs,
        notice
      };
    }

    // 固定距离便于同机位对比幼苗与成树。远离主路的树不必隔着整片林地观察。
    const lead = trees[0];
    const pathS = Math.max(0, lead.s - 8.2);
    const pathX = typeof opts.trackFn === 'function' ? opts.trackFn(pathS) : 0;
    const ratio = Math.min(1, 10.2 / Math.max(1, Math.hypot(pathX - lead.x, lead.s - pathS)));
    const camX = lead.x + (pathX - lead.x) * ratio;
    const camS = lead.s + (pathS - lead.s) * ratio;
    const camZ = -camS;
    const yaw = Math.atan2(lead.x - camX, -(lead.z - camZ));
    const pitch = 0.06;
    const dist = currentCamPos
      ? Math.hypot((currentCamPos.x || 0) - camX, (currentCamPos.z || 0) - camZ)
      : 0;
    const fadeTransition = dist > FADE_DISTANCE_THRESHOLD && !opts.soft;

    return {
      ok: true,
      moved: true,
      hasTrees: true,
      day,
      treeCount: trees.length,
      dayWorkMs,
      targetTreeId: lead.id,
      x: camX,
      z: camZ,
      s: camS,
      yaw,
      pitch,
      distance: dist,
      fadeTransition,
      notice: ''
    };
  }

  stepProjectCluster(delta = 1, map = null, currentCamPos = null, opts = {}) {
    const g = this.activeGrove;
    if (!g) return { ok: false, reason: 'no-grove' };
    const filter = this.effectiveFilter;
    let clusters = g.getProjectDayClusters(filter, this.effectiveAsOfDay);
    if(opts.rangeStart)clusters=clusters.filter(c=>c.day>=opts.rangeStart);
    if (!clusters.length) {
      const notice = filter !== null ? '当前筛选下暂无可见树木' : '暂无可定位的树木日期';
      this._emitNotice(notice);
      return { ok: false, empty: true, notice };
    }
    const dir = delta >= 0 ? 1 : -1;
    let nextIdx;
    if (this.activeClusterIndex < 0 || this.activeClusterIndex >= clusters.length) {
      nextIdx = dir > 0 ? 0 : clusters.length - 1;
    } else {
      nextIdx = (this.activeClusterIndex + dir + clusters.length) % clusters.length;
    }
    this.activeClusterIndex = nextIdx;
    const cluster = clusters[nextIdx];
    const focus = this.resolveDayFocus(cluster.day, map, currentCamPos, opts);
    return {
      ...focus,
      clusterIndex: nextIdx,
      clusterTotal: clusters.length,
      cluster
    };
  }

  getState() {
    const bounds = this.getBounds();
    const asOfDay = this.effectiveAsOfDay;
    const filterToken = this.effectiveFilter;
    const snapshot = this.activeGrove ? this.activeGrove.getSnapshotAt(asOfDay, filterToken) : null;
    return {
      mode: this.mode,
      isReplay: this.isReplay,
      isReadOnly: this.isReadOnly,
      cursorDay: this.cursorDay,
      asOfDay,
      minDay: bounds.minDay,
      maxDay: bounds.maxDay,
      today: bounds.today,
      projectFilter: filterToken,
      canFilter: !!this.activeGrove?.canFilter,
      sample: !!this.activeGrove?.sample,
      playing: this.playing,
      liveUpdatePending: this.liveUpdatePending,
      revoked: this.revoked,
      selectedTreeId: this.selectedTreeId,
      snapshot
    };
  }
}
