// SPDX-License-Identifier: MPL-2.0
// 项目森林与时光回溯控制面板（U01）
// 严格纯 DOM textContent 渲染（零 innerHTML），不依赖 Three.js，可直接单测。

export const PROJECT_PALETTE = Object.freeze([
  '#7fd9a2', '#f2b866', '#82c8f5', '#f29cb8',
  '#c7a8f2', '#e8d46b', '#6cd4c9', '#f09473'
]);

export const PROJECT_SYMBOLS = Object.freeze([
  '●', '◆', '▲', '■', '★', '✦', '◉', '⬢'
]);

export const STAGE_LABELS = Object.freeze({
  '-2': '经典形态（树龄未知）',
  '-1': '尚未种下',
  '0': '初植',
  '1': '抽枝',
  '2': '展冠',
  '3': '成荫'
});

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidYmd(day) {
  if (typeof day !== 'string' || !YMD_RE.test(day)) return false;
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const d = Number(day.slice(8, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function formatAsOfDate(ymd, showYear = false) {
  if (!isValidYmd(ymd)) return '截至当日';
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  return showYear ? `截至 ${y} 年 ${m} 月 ${d} 日` : `截至 ${m} 月 ${d} 日`;
}

export function formatShortDate(ymd, showYear = false) {
  if (!isValidYmd(ymd)) return String(ymd || '');
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  return showYear ? `${y} 年 ${m} 月 ${d} 日` : `${m} 月 ${d} 日`;
}

export function formatDurationMs(ms, isSubMs = false) {
  if (isSubMs || ms === 0) return '极小贡献（< 1 秒）';
  const totalSec = Math.max(0, Math.round(Number(ms || 0) / 1000));
  if (totalSec === 0) return '不足 1 秒';
  if (totalSec < 60) return `${totalSec} 秒`;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    if (m > 0) return `${h} 小时 ${m} 分钟`;
    return `${h} 小时`;
  }
  return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分钟`;
}

// 用轮廓和文字同时标示四个年龄阶段，避免只靠颜色区分。
function illustrateGrowth(wrap,stage){
  const track=el('div','growthSteps',null,wrap);
  const crowns=[
    'M16 21Q6 22 6 14Q15 13 16 21M16 17Q16 9 26 9Q25 17 16 17',
    'M16 22Q4 22 4 14Q13 13 16 22M16 18Q17 10 28 11Q27 19 16 18M16 14Q9 9 16 3Q23 9 16 14',
    'M16 2L22 5L24 10L29 12L27 19L20 21L16 19L11 22L4 19L5 12L9 10L10 5Z',
    'M1 15L3 8L9 7L11 3L17 1L23 4L24 7L30 9L31 16L26 20L18 19L16 21L11 19L6 21Z'
  ];
  const svg='http://www.w3.org/2000/svg';
  for(let i=0;i<4;i++){
    const slot=el('span',i<stage?'past':'',null,track);
    if(i===stage)slot.setAttribute('aria-current','step');
    const icon=document.createElementNS(svg,'svg');
    icon.setAttribute('viewBox','0 0 32 32');icon.setAttribute('aria-hidden','true');
    const path=(d,fill,width)=>{
      const p=document.createElementNS(svg,'path');
      p.setAttribute('d',d);p.setAttribute('fill',fill);p.setAttribute('stroke-width',width);
      icon.append(p);
    };
    path(crowns[i],'currentColor',0);
    path('M9 29h14M16 28V16'+(i>=2?'M16 23L9 16M16 23L23 16':''),'none',i===3?2.7:1.6);
    slot.append(icon);
    el('b','',['初植','抽枝','展冠','成荫'][i],slot);
    el('small','',['当天','1–6 天','7–29 天','30 天起'][i],slot);
  }
}

export function formatMinutesCompact(ms) {
  const n = Math.max(0, Number(ms || 0));
  if (n === 0) return '0 分钟';
  const sec = Math.floor(n / 1000);
  if (sec === 0) return '不足 1 秒';
  if (sec < 60) return `${sec} 秒`;
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem > 0 ? `${m} 分 ${rem} 秒` : `${m} 分钟`;
}

export function resolveTokenLabel(token, labelsMap) {
  const num = Number(token);
  if (num === 0) {
    return { token: 0, name: '未归类', color: '#9ab5a3', symbol: '○', archived: false, special: true };
  }
  if (num === -1) {
    return { token: -1, name: '历史信息不足', color: '#b8a88a', symbol: '△', archived: false, special: true };
  }
  const item = labelsMap && typeof labelsMap.get === 'function'
    ? labelsMap.get(num)
    : (labelsMap && labelsMap[String(num)] ? labelsMap[String(num)] : null);
  if (item && typeof item === 'object') {
    const ci = Number.isInteger(item.color) && item.color >= 0 ? item.color % PROJECT_PALETTE.length : (Math.abs(num) % PROJECT_PALETTE.length);
    const si = Number.isInteger(item.symbol) && item.symbol >= 0 ? item.symbol % PROJECT_SYMBOLS.length : (Math.abs(num) % PROJECT_SYMBOLS.length);
    return {
      token: num,
      name: String(item.name || `项目 #${num}`),
      color: PROJECT_PALETTE[ci],
      symbol: PROJECT_SYMBOLS[si],
      archived: !!item.archived,
      special: false
    };
  }
  const ci = Math.abs(num) % PROJECT_PALETTE.length;
  const si = Math.abs(num) % PROJECT_SYMBOLS.length;
  return {
    token: num,
    name: `项目 #${num}`,
    color: PROJECT_PALETTE[ci],
    symbol: PROJECT_SYMBOLS[si],
    archived: false,
    special: false
  };
}

export function buildShareSummaryText(shares, labelsMap) {
  if (!Array.isArray(shares) || !shares.length) return '';
  return shares.map(s => {
    const tok = Array.isArray(s) ? s[0] : s.token;
    const ms = Array.isArray(s) ? s[1] : s.ms;
    const info = resolveTokenLabel(tok, labelsMap);
    return `${info.name} ${formatDurationMs(ms, ms === 0)}`;
  }).join(' · ');
}

export function computeSummaryLine(state) {
  if (!state) return '';
  const {
    selectedToken = 'all',
    labelsMap = null,
    canFilter = false,
    visibleTrees = 0,
    participatedTrees = 0,
    coCultivatedTrees = 0,
    workMs = 0,
    dayWorkMs = 0,
    dayTreeCount = 0,
    carryMs = 0,
    asOfDay = '',
    hasIncomplete = false
  } = state;

  const carryMin = Math.floor(Math.max(0, carryMs) / 60000);
  const carryRemSec = Math.floor((Math.max(0, carryMs) % 60000) / 1000);
  const carryStr = carryMin > 0
    ? (carryRemSec > 0 ? `${carryMin} 分 ${carryRemSec} 秒` : `${carryMin}`)
    : (carryRemSec > 0 ? `${carryRemSec} 秒` : '0');

  if (selectedToken === 'all' || !canFilter) {
    const parts = [`全林 ${visibleTrees.toLocaleString('zh-CN')} 棵`];
    if (workMs > 0 && canFilter) parts.push('累计 ' + formatMinutesCompact(workMs));
    if (coCultivatedTrees > 0) parts.push(`其中 ${coCultivatedTrees} 棵共同培育`);
    if (carryMs > 0) parts.push(`下一棵 ${carryStr} / 25 分钟`);
    if (asOfDay && dayTreeCount === 0 && dayWorkMs > 0) {
      parts.push(`当天投入 ${formatMinutesCompact(dayWorkMs)}，尚未种下新树`);
    }
    return parts.join(' · ');
  }

  const tok = Number(selectedToken);
  const meta = resolveTokenLabel(tok, labelsMap);
  const parts = [meta.name, formatMinutesCompact(workMs), `参与 ${participatedTrees} 棵`];
  if (coCultivatedTrees > 0 && tok > 0) parts.push(`其中 ${coCultivatedTrees} 棵共同培育`);
  if (hasIncomplete && tok > 0) parts.push('另有未归类／未知时间');
  if (asOfDay && dayTreeCount === 0 && dayWorkMs > 0) {
    parts.push(`当天投入 ${formatMinutesCompact(dayWorkMs)}，尚未种下新树`);
  }
  return parts.join(' · ');
}

function el(tag, cls = '', text = null, parent = null) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== null && text !== undefined) node.textContent = String(text);
  if (parent) parent.append(node);
  return node;
}

export class GrovePanel {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.open = false;
    this.mode = 'live'; // live | sample | replay | coach
    this.canFilter = false;
    this.canReplay = true;
    this.sample = false;
    this.selectedToken = 'all';
    this.labels = new Map();
    this.labelsRequestedRev = -1;
    this.projectRev = 0;
    this.activeDays = [];
    this.asOfDay = '';
    this.today = '';
    this.playing = false;
    this.skipNotice = '';
    this.pendingUpdate = false;
    this.hasUnknownBucket = false;
    this.hasUncatBucket = false;
    this.segmentIndex = -1;
    this.segmentCount = 0;
    this.summaryState = null;
    this._returnFocus = null;
    this._lastSliderInputAt = 0;
    this._pendingNoteCard = null; // { treeIndex, token, hostEl, btnEl }

    this.root = null;
    this.els = {};
    this._mounted = false;
    if (typeof document !== 'undefined') this.mount();
  }

  mount() {
    if (this._mounted || typeof document === 'undefined') return;
    const footer = document.querySelector('#hud footer');
    if (!footer) return;

    const bar = document.getElementById('groveBar') || el('div', 'glass groveBar', null, footer);
    bar.id = 'groveBar';
    bar.hidden = true;
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '项目森林与时光回溯控制条');
    bar.replaceChildren();

    // Row 1: Mode badge + Sample badge + Project select + Summary + Update chip + Prev/Next spot + Exit
    const topRow = el('div', 'groveRow groveTopRow', null, bar);

    const badgeGroup = el('div', 'groveBadges', null, topRow);
    const modeBadge = el('span', 'groveModeBadge', '按当前记录回看', badgeGroup);
    const sampleBadge = el('span', 'groveSampleBadge', '示例', badgeGroup);
    sampleBadge.hidden = true;

    const projectWrap = el('div', 'groveProjectWrap', null, topRow);
    const projectLabel = el('label', 'srOnly', '按项目筛选', projectWrap);
    projectLabel.htmlFor = 'groveProject';
    const projectSelect = el('select', 'groveProjectSelect', null, projectWrap);
    projectSelect.id = 'groveProject';
    projectSelect.setAttribute('aria-label', '按项目筛选');

    const capHint = el('span', 'groveCapHint', '仅按日回看', projectWrap);
    capHint.hidden = true;
    capHint.title = '当前数据源未提供精确项目片段，仅支持按日树龄与时光回溯';

    const spotGroup = el('div', 'groveSpotGroup', null, topRow);
    const prevSpot = el('button', 'minor groveCompactBtn', '上一处', spotGroup);
    prevSpot.type = 'button';
    prevSpot.id = 'grovePrevSpot';
    prevSpot.title = '跳至该项目的上一日期林段';
    const nextSpot = el('button', 'minor groveCompactBtn', '下一处', spotGroup);
    nextSpot.type = 'button';
    nextSpot.id = 'groveNextSpot';
    nextSpot.title = '跳至该项目的下一日期林段';

    const updateChip = el('div', 'groveUpdateChip', null, topRow);
    updateChip.id = 'groveUpdateChip';
    updateChip.hidden = true;
    el('span', '', '林地有更新', updateChip);
    const refreshBtn = el('button', 'minor groveCompactBtn', '刷新', updateChip);
    refreshBtn.type = 'button';
    refreshBtn.id = 'groveRefresh';

    const exitBtn = el('button', 'action groveExitBtn', '退出回看', topRow);
    exitBtn.type = 'button';
    exitBtn.id = 'groveExit';

    // Row 2: Summary readout
    const infoRow = el('div', 'groveRow groveInfoRow', null, bar);
    const summaryEl = el('span', 'groveSummary', '', infoRow);
    summaryEl.id = 'groveSummary';
    summaryEl.setAttribute('aria-live', 'polite');
    const skipTag = el('span', 'groveSkipTag', '', infoRow);
    skipTag.id = 'groveSkipTag';
    skipTag.hidden = true;

    // Row 3: Date scrubber & playback controls (visible in replay mode)
    const timeRow = el('div', 'groveRow groveTimeRow', null, bar);
    timeRow.id = 'groveTimeRow';

    const asOfEl = el('strong', 'groveAsOf', '截至当日', timeRow);
    asOfEl.id = 'groveAsOf';

    const navGroup = el('div', 'groveBtnGroup', null, timeRow);
    const jumpMonthPrev = el('button', 'minor groveJumpBtn', '«月', navGroup);
    jumpMonthPrev.type = 'button';
    jumpMonthPrev.title = '上个月的同一天，超出则取月末';
    const jumpWeekPrev = el('button', 'minor groveJumpBtn', '«周', navGroup);
    jumpWeekPrev.type = 'button';
    jumpWeekPrev.title = '向前跳转一周';
    const prevDay = el('button', 'minor groveStepBtn', '‹', navGroup);
    prevDay.type = 'button';
    prevDay.id = 'grovePrevDay';
    prevDay.setAttribute('aria-label', '上一个有记录的日期');
    prevDay.title = '上一个有记录的日期';

    const slider = el('input', 'groveSlider', null, timeRow);
    slider.id = 'groveSlider';
    slider.type = 'range';
    slider.min = '0';
    slider.max = '0';
    slider.step = '1';
    slider.value = '0';
    slider.setAttribute('aria-label', '按有记录日期回看');

    const navGroupRight = el('div', 'groveBtnGroup', null, timeRow);
    const nextDay = el('button', 'minor groveStepBtn', '›', navGroupRight);
    nextDay.type = 'button';
    nextDay.id = 'groveNextDay';
    nextDay.setAttribute('aria-label', '下一个有记录的日期');
    nextDay.title = '下一个有记录的日期';
    const jumpWeekNext = el('button', 'minor groveJumpBtn', '周»', navGroupRight);
    jumpWeekNext.type = 'button';
    jumpWeekNext.title = '向后跳转一周';
    const jumpMonthNext = el('button', 'minor groveJumpBtn', '月»', navGroupRight);
    jumpMonthNext.type = 'button';
    jumpMonthNext.title = '下个月的同一天，超出则取月末';

    const dateInput = el('input', 'groveDateInput', null, timeRow);
    dateInput.id = 'groveDateInput';
    dateInput.type = 'date';
    dateInput.setAttribute('aria-label', '选择任意日历日期（含空白日）');
    dateInput.title = '选择任意日期（可滑到空白日）';

    const actionGroup = el('div', 'groveBtnGroup groveActionGroup', null, timeRow);
    const playBtn = el('button', 'minor groveCompactBtn', '▶ 播放', actionGroup);
    playBtn.type = 'button';
    playBtn.id = 'grovePlay';
    playBtn.setAttribute('aria-pressed', 'false');
    const todayBtn = el('button', 'minor groveCompactBtn', '今天', actionGroup);
    todayBtn.type = 'button';
    todayBtn.id = 'groveToday';
    const lookDayBtn = el('button', 'minor groveCompactBtn', '看看那一天', actionGroup);
    lookDayBtn.type = 'button';
    lookDayBtn.id = 'groveLookDay';
    lookDayBtn.title = '将观察镜头移至当前日期所在林段';

    this.root = bar;
    this.els = {
      topRow, modeBadge, sampleBadge, projectSelect, capHint,
      spotGroup, prevSpot, nextSpot, updateChip, refreshBtn, exitBtn,
      infoRow, summaryEl, skipTag,
      timeRow, asOfEl, jumpMonthPrev, jumpWeekPrev, prevDay, slider,
      nextDay, jumpWeekNext, jumpMonthNext, dateInput, playBtn, todayBtn, lookDayBtn
    };
    this._mounted = true;
    this._bindEvents();
    this._rebuildProjectOptions();
  }

  _bindEvents() {
    const e = this.els;
    const reqLabelsIfNeeded = () => {
      if (this.canFilter && this.labelsRequestedRev !== this.projectRev) {
        this.labelsRequestedRev = this.projectRev;
        this.cb.onRequestLabels?.();
      }
    };
    e.projectSelect.addEventListener('focus', reqLabelsIfNeeded);
    e.projectSelect.addEventListener('pointerdown', reqLabelsIfNeeded);
    e.projectSelect.addEventListener('change', () => {
      const val = e.projectSelect.value;
      this.selectedToken = val === 'all' ? 'all' : Number(val);
      this._syncProjectTooltip();
      this.cb.onSelectProject?.(this.selectedToken);
    });

    e.prevSpot.onclick = () => this.cb.onStepSegment?.(-1);
    e.nextSpot.onclick = () => this.cb.onStepSegment?.(1);
    e.refreshBtn.onclick = () => this.cb.onRefresh?.();
    e.exitBtn.onclick = () => this.cb.onExit?.();

    e.prevDay.onclick = () => this.cb.onStepDay?.(-1);
    e.nextDay.onclick = () => this.cb.onStepDay?.(1);
    e.jumpWeekPrev.onclick = () => this.cb.onJumpDays?.(-7);
    e.jumpWeekNext.onclick = () => this.cb.onJumpDays?.(7);
    e.jumpMonthPrev.onclick = () => this.cb.onJumpMonths?.(-1);
    e.jumpMonthNext.onclick = () => this.cb.onJumpMonths?.(1);

    e.slider.addEventListener('input', () => {
      const idx = Number(e.slider.value);
      if (Number.isInteger(idx) && idx >= 0 && idx < this.activeDays.length) {
        this._lastSliderInputAt = performance.now();
        this.cb.onScrubDay?.(this.activeDays[idx], idx);
      }
    });

    e.dateInput.addEventListener('change', () => {
      const val = e.dateInput.value;
      if (isValidYmd(val)) this.cb.onPickDate?.(val);
    });

    e.playBtn.onclick = () => this.cb.onTogglePlay?.();
    e.todayBtn.onclick = () => this.cb.onJumpToday?.();
    e.lookDayBtn.onclick = () => this.cb.onLookAtDay?.();

    // 键盘左右仅在时间控件获焦时消费，绝不抢编辑框或输入法组合键（V28）
    this.root.addEventListener('keydown', ev => {
      if (ev.isComposing || ev.keyCode === 229 || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const target = ev.target;
      if (target === e.dateInput || target === e.projectSelect) return;
      if (target === e.slider) {
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
          ev.stopPropagation();
        }
        return;
      }
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        ev.stopPropagation();
        this.cb.onStepDay?.(-1);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        ev.stopPropagation();
        this.cb.onStepDay?.(1);
      }
    });
  }

  _syncProjectTooltip() {
    const sel = this.els.projectSelect;
    if (!sel) return;
    const opt = sel.options[sel.selectedIndex];
    sel.title = opt ? (opt.title || opt.textContent || '') : '';
  }

  _rebuildProjectOptions() {
    const sel = this.els.projectSelect;
    if (!sel) return;
    const current = String(this.selectedToken);
    sel.replaceChildren();

    const optAll = el('option', '', '全部项目', sel);
    optAll.value = 'all';
    optAll.title = '显示全林所有树木与工时';

    if (this.canFilter) {
      const sorted = [...this.labels.values()].sort((a, b) => {
        if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1;
        return Number(a.token) - Number(b.token);
      });
      for (const item of sorted) {
        const meta = resolveTokenLabel(item.token, this.labels);
        const fullName = meta.name + (meta.archived ? '（已归档）' : '');
        const shortName = fullName.length > 18 ? fullName.slice(0, 17) + '…' : fullName;
        const opt = el('option', '', `${meta.symbol} ${shortName}`, sel);
        opt.value = String(meta.token);
        opt.title = fullName;
      }
      if (this.hasUncatBucket || sorted.length > 0) {
        const optUncat = el('option', '', '○ 未归类', sel);
        optUncat.value = '0';
        optUncat.title = '未归类（含显式不归项目）';
      }
      if (this.hasUnknownBucket) {
        const optUnk = el('option', '', '△ 历史信息不足', sel);
        optUnk.value = '-1';
        optUnk.title = '缺少精确归属信息的历史树木与工时';
      }
    }

    const exists = [...sel.options].some(o => o.value === current);
    sel.value = exists ? current : 'all';
    if (!exists && this.selectedToken !== 'all') this.selectedToken = 'all';
    sel.disabled = !this.canFilter;
    sel.hidden = !this.canFilter;
    this.els.capHint.hidden = this.canFilter;
    this.els.capHint.title = '未显示项目或数据缺少精确时段，仍可按日期查看林地';
    this._syncProjectTooltip();
  }

  setLabels(items, projectRev) {
    this.labels.clear();
    if (Array.isArray(items)) {
      for (const it of items) {
        if (!it || !Number.isInteger(Number(it.token))) continue;
        const tok = Number(it.token);
        if (tok <= 0) continue;
        this.labels.set(tok, {
          token: tok,
          name: String(it.name || `项目 #${tok}`),
          color: Number.isInteger(it.color) ? it.color : (tok % PROJECT_PALETTE.length),
          symbol: Number.isInteger(it.symbol) ? it.symbol : (tok % PROJECT_SYMBOLS.length),
          archived: !!it.archived
        });
      }
    }
    if (Number.isInteger(projectRev)) {
      this.projectRev = projectRev;
      this.labelsRequestedRev = projectRev;
    }
    this._rebuildProjectOptions();
    this._renderSummary();
  }

  clearLabelsAndNotes() {
    this.labels.clear();
    this.labelsRequestedRev = -1;
    this.selectedToken = 'all';
    this.pendingUpdate = false;
    this._pendingNoteCard = null;
    this._rebuildProjectOptions();
    this._renderSummary();
  }

  show(focusControl = true) {
    if (!this._mounted) this.mount();
    if (!this.root) return;
    if (!this.open && typeof document !== 'undefined') {
      this._returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    this.open = true;
    this.root.hidden = false;
    document.body.classList.add('grove-bar-open');
    if (this.canFilter && this.labelsRequestedRev !== this.projectRev) {
      this.labelsRequestedRev = this.projectRev;
      this.cb.onRequestLabels?.();
    }
    if (focusControl) {
      const target = this.mode === 'replay' ? this.els.slider : this.els.projectSelect;
      if (target && !target.disabled && !target.hidden) target.focus({ preventScroll: true });
      else this.els.exitBtn?.focus({ preventScroll: true });
    }
  }

  hide(restoreFocus = true) {
    if (!this.root) return;
    const wasOpen = this.open;
    this.open = false;
    this.root.hidden = true;
    document.body.classList.remove('grove-bar-open');
    if (wasOpen && restoreFocus) {
      const back = this._returnFocus;
      this._returnFocus = null;
      if (back && back.isConnected && !back.hidden && back.offsetParent) {
        back.focus({ preventScroll: true });
      } else {
        document.getElementById('scene')?.focus({ preventScroll: true });
      }
    }
  }

  sync(state = {}) {
    if (!this._mounted) this.mount();
    if (!this.root) return;

    if (typeof state.mode === 'string') this.mode = state.mode;
    if (typeof state.canFilter === 'boolean') this.canFilter = state.canFilter;
    if (typeof state.canReplay === 'boolean') this.canReplay = state.canReplay;
    if (typeof state.sample === 'boolean') this.sample = state.sample;
    if (Number.isInteger(state.projectRev)) this.projectRev = state.projectRev;
    if (state.selectedToken !== undefined) this.selectedToken = state.selectedToken;
    if (Array.isArray(state.activeDays)) this.activeDays = state.activeDays;
    if (typeof state.asOfDay === 'string') this.asOfDay = state.asOfDay;
    if (typeof state.today === 'string') this.today = state.today;
    if (typeof state.playing === 'boolean') this.playing = state.playing;
    if (typeof state.skipNotice === 'string') this.skipNotice = state.skipNotice;
    if (typeof state.pendingUpdate === 'boolean') this.pendingUpdate = state.pendingUpdate;
    if (typeof state.hasUnknownBucket === 'boolean') this.hasUnknownBucket = state.hasUnknownBucket;
    if (typeof state.hasUncatBucket === 'boolean') this.hasUncatBucket = state.hasUncatBucket;
    if (Number.isInteger(state.segmentIndex)) this.segmentIndex = state.segmentIndex;
    if (Number.isInteger(state.segmentCount)) this.segmentCount = state.segmentCount;
    if (state.summary) this.summaryState = state.summary;

    const e = this.els;
    const isReplay = this.mode === 'replay';
    e.modeBadge.textContent = isReplay ? '按当前记录回看' : '项目林地筛选';
    e.sampleBadge.hidden = !this.sample;
    e.exitBtn.textContent = isReplay ? '退出回看' : '收起筛选';
    e.timeRow.hidden = !isReplay;
    e.updateChip.hidden = !this.pendingUpdate;

    // Project options
    const needOptionSync = e.projectSelect.disabled !== !this.canFilter ||
      e.projectSelect.value !== String(this.selectedToken) ||
      (this.hasUnknownBucket && ![...e.projectSelect.options].some(o => o.value === '-1'));
    if (needOptionSync) this._rebuildProjectOptions();

    // Project segment buttons
    const hasFilter = this.canFilter && this.selectedToken !== 'all';
    e.spotGroup.hidden = !hasFilter;
    e.prevSpot.disabled = !hasFilter || this.segmentCount <= 0;
    e.nextSpot.disabled = !hasFilter || this.segmentCount <= 0;
    if (hasFilter && this.segmentCount > 0 && this.segmentIndex >= 0) {
      e.nextSpot.textContent = `下一处 (${this.segmentIndex + 1}/${this.segmentCount})`;
    } else {
      e.nextSpot.textContent = '下一处';
    }

    // Multi-year detection for cutoff date format
    const multiYear = this.activeDays.length >= 2 &&
      this.activeDays[0].slice(0, 4) !== this.activeDays[this.activeDays.length - 1].slice(0, 4);
    e.asOfEl.textContent = formatAsOfDate(this.asOfDay || this.today, multiYear);

    const dayCount = this.activeDays.length;
    e.slider.min = '0';
    e.slider.max = String(Math.max(0, dayCount - 1));
    const dayIdx = this._findCursorIndex(this.asOfDay);
    if (performance.now() - this._lastSliderInputAt > 120) {
      e.slider.value = String(Math.max(0, dayIdx));
    }
    e.slider.disabled = dayCount <= 1;
    e.prevDay.disabled = dayCount === 0 || (this.asOfDay && this.activeDays[0] >= this.asOfDay);
    e.nextDay.disabled = dayCount === 0 || (this.asOfDay && this.activeDays[dayCount - 1] <= this.asOfDay);
    e.jumpWeekPrev.disabled = dayCount === 0 || e.prevDay.disabled;
    e.jumpWeekNext.disabled = dayCount === 0 || e.nextDay.disabled;
    e.jumpMonthPrev.disabled = dayCount === 0 || e.prevDay.disabled;
    e.jumpMonthNext.disabled = dayCount === 0 || e.nextDay.disabled;

    if (isValidYmd(this.asOfDay)) e.dateInput.value = this.asOfDay;
    if (dayCount > 0) {
      e.dateInput.removeAttribute('min');
      const maxD = isValidYmd(this.today) && this.today > this.activeDays[dayCount - 1]
        ? this.today
        : this.activeDays[dayCount - 1];
      e.dateInput.max = maxD;
    }

    e.playBtn.textContent = this.playing ? '⏹ 停止' : '▶ 播放';
    e.playBtn.setAttribute('aria-pressed', String(this.playing));
    e.playBtn.disabled = dayCount <= 1;
    e.todayBtn.disabled = !isValidYmd(this.today) || this.asOfDay === this.today;
    e.lookDayBtn.disabled = !isValidYmd(this.asOfDay);

    if (this.skipNotice) {
      e.skipTag.textContent = this.skipNotice;
      e.skipTag.hidden = false;
    } else {
      e.skipTag.hidden = true;
    }

    this._renderSummary();
  }

  _findCursorIndex(ymd) {
    if (!this.activeDays.length || !isValidYmd(ymd)) return Math.max(0, this.activeDays.length - 1);
    let lo = 0, hi = this.activeDays.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.activeDays[mid] <= ymd) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  _renderSummary() {
    if (!this.els.summaryEl) return;
    if (!this.summaryState) {
      this.els.summaryEl.textContent = '';
      return;
    }
    const from=this.summaryState.rangeStart;
    this.els.summaryEl.textContent = (from?from.slice(5).replace('-','/')+' 起 · ':'')+computeSummaryLine({
      ...this.summaryState,
      selectedToken: this.selectedToken,
      labelsMap: this.labels,
      canFilter: this.canFilter,
      asOfDay: this.asOfDay || this.today
    });
  }

  // 在 panels.js 树牌中渲染项目贡献明细、树龄阶段与按需「查看当前记录」
  renderTreeGroveSection(container, opts) {
    if (!container || !opts) return;
    const {
      treeIndex,
      day,
      speciesName,
      categoryName,
      stage = 3,
      ageDays = null,
      unknownAge = false,
      shares = [],
      flags = 0,
      sample = false,
      inReplay = false,
      canFilter = false,
      canOpenTask = true
    } = opts;

    const wrap = el('div', 'groveTreeCard', null, container);

    // 首行：日期 · 树种 + 树龄阶段徽标
    const headRow = el('div', 'groveTreeHead', null, wrap);
    const titleStr = `${formatShortDate(day)} · ${speciesName || '树'}`;
    el('b', 'groveTreeTitle', titleStr, headRow);

    const stageLabel = unknownAge
      ? STAGE_LABELS['-2']
      : (STAGE_LABELS[String(stage)] || '成荫') + (Number.isInteger(ageDays) && ageDays >= 0 ? ` · ${ageDays} 日` : '');
    el('span', 'groveStagePill', stageLabel, headRow);

    if (!unknownAge && stage>=0 && stage<=3) illustrateGrowth(wrap,stage);
    if (categoryName) {
      el('p', 'groveFullCat', `满额时为${categoryName}`, wrap);
    }

    if (sample) {
      el('p', 'groveSampleNote', '示例数据：仅用于展示共同培育与时光回溯，不代表个人真实记录。', wrap);
    }

    const isCo = (flags & 1) !== 0;
    const isIncomplete = (flags & 2) !== 0;
    const hasConflict = (flags & 4) !== 0;

    if (Array.isArray(shares) && shares.length > 0 && canFilter) {
      const summaryLine = buildShareSummaryText(shares, this.labels);
      if (summaryLine) {
        el('div', 'groveShareSummary', summaryLine, wrap);
      }

      // 图条按真实时长分配，不复用地面圆环的最小显示宽度。
      const bands=el('div','projectBands',null,wrap);
      bands.setAttribute('aria-hidden','true');
      const sum=shares.reduce((n,item)=>n+Math.max(0,(Array.isArray(item)?item[1]:item.ms)||0),0);
      if(!sum)bands.hidden=true;
      const list = el('div', 'groveShareList', null, wrap);
      const hasKnown = shares.some(s => (Array.isArray(s) ? s[0] : s.token) > 0);
      const hasUnknownOrUncat = shares.some(s => (Array.isArray(s) ? s[0] : s.token) <= 0);

      for (const s of shares) {
        const tok = Array.isArray(s) ? s[0] : s.token;
        const ms = Array.isArray(s) ? s[1] : s.ms;
        const meta = resolveTokenLabel(tok, this.labels);
        if(ms>0){
          const stripe=el('span','',null,bands);
          stripe.style.flex=String(ms/sum);
          stripe.style.backgroundColor=meta.color;
        }
        const row = el('div', 'groveShareRow', null, list);

        const left = el('span', 'groveShareName', null, row);
        const dot = el('span', 'groveDot', meta.symbol, left);
        dot.style.color = meta.color;
        dot.setAttribute('aria-hidden', 'true');
        const nameSpan = el('span', 'groveShareLabel', meta.name + (meta.archived ? '（已归档）' : ''), left);
        nameSpan.title = meta.name;

        const dur = el('span', 'groveShareDur', formatDurationMs(ms, ms === 0), row);
        dur.title = formatDurationMs(ms, ms === 0);

        if (tok >= 0 && !sample) {
          const noteHost = el('div', 'groveNoteBox', null, list);
          noteHost.hidden = true;
          const noteBtn = el('button', 'minor groveNoteBtn', '查看当前记录', row);
          noteBtn.type = 'button';
          noteBtn.onclick = () => {
            noteBtn.disabled = true;
            noteBtn.textContent = '读取中…';
            noteHost.hidden = false;
            noteHost.replaceChildren();
            el('small', '', '正在按需读取对应记录…', noteHost);
            this._pendingNoteCard = { treeIndex, token: tok, hostEl: noteHost, btnEl: noteBtn, canOpenTask };
            this.cb.onRequestTreeNote?.(treeIndex, tok);
          };
        }
      }

      if (isCo) {
        el('small', 'groveMetaHint', '这棵树由多个项目共同培育；各项目参与棵数不可直接相加。', wrap);
      }
      if (hasKnown && hasUnknownOrUncat) {
        el('small', 'groveMetaHint', '另有未归类／未知时间参与了这棵树。', wrap);
      }
    } else if (isIncomplete) {
      el('p', 'groveWarnHint', '这棵树没有完整的项目明细。', wrap);
    }

    if (isIncomplete && Array.isArray(shares) && shares.length > 0) {
      el('p', 'groveWarnHint', '这棵树没有完整的项目明细（保留已知贡献，未知份额不按 0 分钟计算）。', wrap);
    }
    if (hasConflict) {
      el('p', 'groveWarnHint', '存在同类别跨项目重叠待核对，当前按原胜出记录暂列。', wrap);
    }
    if (inReplay) {
      el('small', 'groveMetaHint', '当前为按最新记录回看；如点击「查看当前记录」，展示的是目前保存的记录文本。', wrap);
    }
  }

  receiveTreeNote(data) {
    const pending = this._pendingNoteCard;
    if (!pending || !pending.hostEl || !pending.hostEl.isConnected) return;
    if (data.treeIndex !== pending.treeIndex || data.token !== pending.token) return;
    this._pendingNoteCard = null;

    const { hostEl, btnEl, canOpenTask } = pending;
    btnEl.disabled = false;
    btnEl.textContent = '已展开记录';
    hostEl.hidden = false;
    hostEl.replaceChildren();

    if (!data.available || !Array.isArray(data.items) || data.items.length === 0) {
      el('p', 'groveNoteNotice', data.notice || '对应的文字记录已移除，但工时与树木贡献仍保留。', hostEl);
      return;
    }

    for (const item of data.items) {
      const card = el('div', 'groveNoteItem', null, hostEl);
      el('b', '', String(item.title || '未命名任务'), card);
      const metaParts = [
        item.category ? String(item.category) : '',
        item.day ? formatShortDate(item.day) : '',
        Number.isFinite(Number(item.seconds)) ? formatMinutesCompact(Number(item.seconds) * 1000) : '',
        item.status ? String(item.status) : ''
      ].filter(Boolean);
      if (metaParts.length) el('small', '', metaParts.join(' · '), card);
    }

    if (canOpenTask) {
      const openBtn = el('button', 'minor groveOpenTaskBtn', '在工作记录中打开', hostEl);
      openBtn.type = 'button';
      openBtn.onclick = () => this.cb.onOpenTreeTask?.(pending.treeIndex, pending.token);
    }
  }

  dispose() {
    this._pendingNoteCard = null;
    if (this.root && this.root.parentNode) this.root.remove();
    this.root = null;
    this.els = {};
    this._mounted = false;
    this.open = false;
  }
}
