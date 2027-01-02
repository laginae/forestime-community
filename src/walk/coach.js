// SPDX-License-Identifier: MPL-2.0
// Forestime v1.29 — Deterministic Rest Coaching Player State Machine, Local Audio Cue Engine & UI Controller (B04).
// Zero static Three.js / DOM dependency at module load time so Node.js unit tests can import & test
// CoachPlayerMachine, simulateCoachClock, and reviewStatus gating directly.
// Three.js porch stage (`./coachrig.js`) is dynamically imported ONLY when rendering an approved/preview 3D clip!

import {
  COACH_SAFETY_NOTICE,
  STATIC_GENTLE_REST_CARDS,
  COACH_CATEGORIES,
  COACH_CLIPS,
  COACH_CLIP_MAP,
  COACH_ROUTINES,
  getClipById,
  verifyClipGate,
  listPlayableClips,
  hasAnyApprovedProductionClip,
  resolveSideState,
  sampleClipAt
} from './coachclips.js';
import { COACH_LINES } from './coachlines.js';
import { detailTools } from './coachdetail.js';
import { buildGuide, estimateCueSeconds, breathPhase } from './coachguide.js';
import { DEMO_SPEEDS, demoSpeed, realMs, realDurationBetween, sourceOffset, usableMs, clipSeconds, requiredMs, checkPlan, entry, assess, names } from './coachcatalog.js';
import { CoachLibrary, lessonName } from './coachlibrary.js';
import { simpleTransition, repeatedSetup, seriesMessage } from './coachcatalog.js';
import { L, english } from './walklang.js';
import { tx, caption, nextPrompt, formName } from './coachlabels.js';
export { demoSpeed };

export {
  COACH_SAFETY_NOTICE,
  STATIC_GENTLE_REST_CARDS,
  COACH_CATEGORIES,
  COACH_CLIPS,
  COACH_ROUTINES,
  getClipById,
  verifyClipGate,
  listPlayableClips,
  hasAnyApprovedProductionClip,
  resolveSideState,
  sampleClipAt
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LOAD_FALLBACK_TIMEOUT_MS = 3000;
const INTERP_CAP_MS = 1200;
const DEFAULT_SPEED = 160;
const SAFETY_VERSION = 1;

// The playback cursor always uses the original motion timeline. Only the cost in real time changes.
function speedLabel(pct) { return (pct/100) + '×'; }
// 指令全部跟随原片播放头。只在真正走过提示点时派发，切档或切换字幕不会补播。
class GuideTrack {
  constructor(clip, options, afterMs = -1) {
    this.clip=clip;this.pct=options.speedPct;
    this.events = buildGuide(clip,options).map(cue=>({
      id:cue.id, kind:cue.kind, start:Math.round(cue.at*1000), anchor:Math.round((cue.anchor??cue.at)*1000),
      playMs:cue.playMs, slot:cue.slot
    }));
    this.end = Math.round(clip.durationSec*1000);
    this.guidedExit = this.events.some(x=>x.kind==='technique' && x.start>=(clip.prepSec+clip.activeSec)*1000);
    this.cursor = 0;
    this.current = null;
    this.busyUntil = 0;
    this.captionUntil = 0;
    this.pending = null;
    this.nextClip = options.nextClip;
    // 语音提前或延后时仍在动作原拍点切换字幕，暂停时保留当前提示供对照。
    this.labels=this.events.map((cue,i)=>{
      const cost=cue.playMs??estimateCueSeconds(cue.id,options.english)*1000;
      return {id:cue.id,kind:cue.kind,start:cue.anchor,until:Math.min(this.events[i+1]?.anchor??this.end,
        sourceOffset(clip,cue.anchor,Math.max(1500,cost+350),this.pct))};
    });
    while(this.next && this.next.start<=afterMs)this.cursor++;
  }
  label(ms){
    // 变速、镜像或单组回看均可直接定位，无附加计时器。
    let a=0,b=this.labels.length;
    while(a<b){const i=(a+b)>>1;if(this.labels[i].start<=ms)a=i+1;else b=i;}
    const cue=this.labels[a-1];
    return cue&&ms<cue.until&&(cue.kind!=='next'||this.nextClip)?cue:null;
  }
  get next(){return this.events[this.cursor];}
  step(ms, speed, english, enoughTime) {
    let due = null;
    while(this.next && this.next.start<=ms)due=this.events[this.cursor++];
    if(due && due.kind==='next' && !enoughTime)this.nextClip=null;
    const staleMs=due&&/^coach-(left|right)(?:-\d)?$/.test(due.id)?190:320;
    if(!due || (due.kind==='next' && !enoughTime) || realDurationBetween(this.clip,due.start,ms,this.pct)>staleMs)return null;
    const until = this.next?.start ?? this.end;
    if(realDurationBetween(this.clip,ms,until,this.pct)<350)return null;
    this.current=due;
    const cost=due.playMs??estimateCueSeconds(due.id,english)*1000;
    this.busyUntil = Math.min(until, sourceOffset(this.clip,ms,cost+300,this.pct));
    this.captionUntil = Math.min(until, sourceOffset(this.clip,ms,Math.max(1500,cost+350),this.pct));
    return {...due,until};
  }
  // 提示和计数优先，只在完整空隙里播放通用鼓励。过了对应阶段就丢弃。
  takePhrase(ms, speed) {
    if(!this.pending)return null;
    if(ms>=this.pending.expiry){this.pending=null;return null;}
    if(ms<this.busyUntil || realDurationBetween(this.clip,ms,this.next?.start??this.end,this.pct)<this.pending.cost)return null;
    const event=this.pending;
    this.pending=null;
    this.busyUntil=sourceOffset(this.clip,ms,event.cost,this.pct);
    return event.id;
  }
}
const CHEERS = {
  praise: ['太棒了，保持这个节奏。', 'Great job! Keep that rhythm.'],
  go: ['加油，你可以的！', 'Keep it up. You can do this!'],
  breathe: ['做得很好，轻松呼吸。', 'Nice work. Breathe easy.'],
  steady: ['做得很好，累了也可以歇一歇。', "You're doing well. Take a break if you need one."],
  last: ['加油，还有最后一组！', "You've got this. One last set!"],
  near: ['快完成了，按自己的节奏来。', 'Almost there. Go at your own pace.']
};
const LESSON_FOCUS = {
  'seated-chest-open':'胸肩 · 双臂向外展开',
  'seated-heel-toe':'脚踝 · 交替抬起脚跟和脚尖',
  'seated-knee-extend':'腿部 · 小腿缓缓向前',
  'seated-knee-lift':'腿部 · 放稳双脚再换边',
  'seated-turn':'躯干 · 小幅向两侧转动',
  'seated-hand-wave':'双手 · 轻握后慢慢张开',
  'stand-gentle-march':'全身 · 轻抬轻落',
  'stand-shoulder-rolls':'肩背 · 慢慢绕肩',
  'stand-elbow-curl':'手臂 · 交替抬起小臂',
  'stand-arm-lift':'肩臂 · 双手向前抬起',
  'stand-side-reach':'肩臂 · 左右轮流展开',
  'stand-side-bend':'躯干 · 手沿腿侧轻轻滑动'
};

function formatClockMs(ms) {
  const sec = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ============================================================================
// 1. Pure Deterministic Rest Coach Clock & Playback State Machine (V30 / V31)
//    - Host is the ONLY clock authority (numeric remainingMs / restSession / clockSeq).
//    - Matches 100% (10/10) of 示例/跟练时钟.json + extended edge cases.
// ============================================================================

export class CoachPlayerMachine {
  constructor(opts = {}) {
    this.reset(opts);
  }

  reset(opts = {}) {
    this.waiting=!!opts.waiting;
    const restMs = Number.isFinite(opts.restMs)
      ? Math.max(0, Math.round(opts.restMs))
      : Number.isFinite(opts.restSec)
        ? Math.max(0, Math.round(opts.restSec * 1000))
        : 0;
    const clipMs = Number.isFinite(opts.clipMs)
      ? Math.max(0, Math.round(opts.clipMs))
      : Number.isFinite(opts.clipSec)
        ? Math.max(0, Math.round(opts.clipSec * 1000))
        : 0;

    this.restSession = Number.isInteger(opts.restSession) ? opts.restSession : 1;
    this.clockSeq = Number.isInteger(opts.clockSeq) ? opts.clockSeq : 0;
    this.remainingMs = restMs;
    this.durationMs = Number.isFinite(opts.durationMs) ? Math.max(restMs, Math.round(opts.durationMs)) : restMs;
    this.clipId = opts.clipId || null;
    this.courseClip=null;
    this.clipDurationMs = clipMs;
    this.speedPct = demoSpeed(null, opts.speedPct);
    this.playheadMs = 0;
    this.mode = 'plain'; // 'plain' | 'play' | 'paused' | 'expired'
    this.hostPaused = !!opts.hostPaused;
    this.hidden = !!opts.hidden;
    this.alarms = 0;
    this.audioFlushCount = 0;
    this.needsReadyConfirm = false;
    this.lastNotice = '';
    this.lastHostSyncAtMs = Number.isFinite(opts.nowMs) ? opts.nowMs : 0;
    this._simTimeMs = 0;
  }

  _flushAudio() {
    this.audioFlushCount++;
  }

  _expireNow() {
    if (this.mode === 'expired') return false;
    this.remainingMs = 0;
    this.mode = 'expired';
    this.needsReadyConfirm = false;
    this.alarms++;
    this._flushAudio();
    this.lastNotice = '本次休息时间已到';
    return true;
  }

  /**
   * Advance deterministic simulation clock by `dtMs` milliseconds.
   * Respects: hostPaused freezes rest countdown, hidden does NOT pause host rest,
   * expiry takes absolute priority, and completed clip returns to 'plain'.
   */
  advanceMs(dtMs) {
    if (this.mode === 'expired') return;
    const dt = Math.max(0, Math.round(Number.isFinite(dtMs) ? dtMs : 0));
    if (dt === 0) return;

    const step = this.hostPaused ? 0 : Math.min(dt, this.remainingMs);
    this.remainingMs -= step;

    if (this.mode === 'play' && !this.hidden) {
      this.playheadMs = Math.min(this.clipDurationMs, sourceOffset(this.courseClip,this.playheadMs,step,this.speedPct));
    }

    if (this.remainingMs <= 0) {
      this._expireNow();
      return;
    }

    if (this.mode === 'play' && this.clipDurationMs > 0 && this.playheadMs >= this.clipDurationMs) {
      this.playheadMs = this.clipDurationMs;
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.finishMessage;
    }
  }

  /**
   * Attempt to start a clip (either a CoachClip metadata object or numeric clipDurationMs).
   * Enforces reviewStatus gate when given a clip object AND remainingMs >= minRestMs!
   */
  startClip(clipOrDurationMs, gateOpts = {}) {
    if (this.mode === 'expired') {
      return { ok: false, reason: 'expired', message: '本次休息已结束。' };
    }
    if (this.hostPaused) {
      return { ok: false, reason: 'host_paused', message: '休息当前已暂停，请先恢复休息。' };
    }
    if (this.hidden) {
      return { ok: false, reason: 'hidden', message: '窗口当前不可见。' };
    }

    let durationMs = this.clipDurationMs;
    let clipId = this.clipId;
    const pct = demoSpeed(typeof clipOrDurationMs === 'object' ? clipOrDurationMs : null,
      gateOpts.speedPct ?? this.speedPct);

    if (clipOrDurationMs && typeof clipOrDurationMs === 'object') {
      const gate = verifyClipGate(clipOrDurationMs, {
        ...gateOpts,
        remainingSec: this.remainingMs * pct / 100000
      });
      if (!gate.playable) {
        this.lastNotice = gate.message;
        return { ok: false, reason: gate.reason, message: gate.message };
      }
      durationMs = Math.round(clipOrDurationMs.durationSec * 1000);
      clipId = clipOrDurationMs.clipId;
    } else if (Number.isFinite(clipOrDurationMs) && clipOrDurationMs > 0) {
      durationMs = Math.round(clipOrDurationMs);
    }

    const timed=typeof clipOrDurationMs==='object'?clipOrDurationMs:null;
    if (durationMs <= 0 || this.remainingMs < (timed?requiredMs(timed,pct):realMs(durationMs,pct))) {
      this.lastNotice = `剩余休息不足，已保留普通休息。`;
      return { ok: false, reason: 'insufficient_time', message: this.lastNotice };
    }

    this.clipId = clipId;
    this.courseClip=timed;
    this.speedPct = pct;
    this.clipDurationMs = durationMs;
    this.playheadMs = 0;
    this.mode = 'play';
    this.needsReadyConfirm = false;
    this.lastNotice = '';
    return { ok: true, reason: 'started', message: '' };
  }

  /** Pause demo playback ONLY; host rest keeps counting down ("休息仍在计时"). */
  pauseClip() {
    if (this.mode === 'play') {
      this.mode = 'paused';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.pauseClipNotice;
      return true;
    }
    return false;
  }

  /** Resume paused demo after checking remaining host time (never speeds up!). */
  resumeClip() {
    if (this.mode !== 'paused' || this.hostPaused || this.hidden) {
      return { ok: false, reason: this.hostPaused ? 'host_paused' : this.mode };
    }
    const needMs = realDurationBetween(this.courseClip,this.playheadMs,this.clipDurationMs,this.speedPct);
    if (this.remainingMs < needMs) {
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.shortenedNotice;
      return { ok: false, reason: 'insufficient_time', message: this.lastNotice };
    }
    this.mode = 'play';
    this.needsReadyConfirm = false;
    this.lastNotice = '';
    return { ok: true, reason: 'resumed' };
  }

  /** Host rest paused -> freezes BOTH rest countdown and demo; resumeRest requires user confirm! */
  pauseRest() {
    this.hostPaused = true;
    if (this.mode === 'play') {
      this.mode = 'paused';
      this.needsReadyConfirm = true;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.pauseRestNotice;
    }
  }

  /** Host rest resumed -> rest ticks again, but demo stays paused until user confirms ready! */
  resumeRest() {
    this.hostPaused = false;
    if (this.mode === 'paused') {
      this.needsReadyConfirm = true;
      this.lastNotice = '休息已恢复，请确认已就位后再继续示范';
    }
  }

  /** Window minimized / locked / hidden -> pause demo, flush audio, DO NOT pause host rest! */
  hide() {
    this.hidden = true;
    this._flushAudio();
    if (this.mode === 'play') {
      this.mode = 'paused';
      this.needsReadyConfirm = true;
      this.lastNotice = '窗口隐藏期间已暂停示范，请确认当前余时后再继续';
    }
  }

  /** Window restored -> never catches up missed demo frames! */
  show() {
    this.hidden = false;
  }

  /** Skip current segment or exit to plain rest without modifying host timer. */
  exit() {
    this._flushAudio();
    if (this.mode !== 'expired') {
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this.lastNotice = '已停止示范 · 返回普通休息';
    }
  }

  skip() {
    this._flushAudio();
    if (this.mode !== 'expired') {
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this.lastNotice = '已跳过本段 · 放松收势，自由休息';
    }
  }

  /** Host rest duration adjusted (+extend or -shorten). Extend never adds clips; shorten stops safely. */
  adjustMs(deltaMs) {
    if (this.mode === 'expired') return;
    const d = Math.round(Number.isFinite(deltaMs) ? deltaMs : 0);
    this.remainingMs = Math.max(0, this.remainingMs + d);
    if (this.remainingMs <= 0) {
      this._expireNow();
      return;
    }
    const needMs = realDurationBetween(this.courseClip,this.playheadMs,this.clipDurationMs,this.speedPct);
    if ((this.mode === 'play' || this.mode === 'paused') && this.remainingMs < needMs) {
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.shortenedNotice;
    }
  }

  /**
   * Apply authoritative Host `clock` or `coach-boot` message (v129-contracts.md §3.1).
   * Strictly uses numeric remainingMs, restSession, clockSeq — NEVER parses display strings!
   */
  applyHostClock(msg, nowMs = 0, preserveExit = false) {
    if (!msg || typeof msg !== 'object') return false;

    const incomingSession = Number.isInteger(msg.restSession) ? msg.restSession : this.restSession;
    const incomingSeq = Number.isInteger(msg.clockSeq) ? msg.clockSeq : null;
    if(incomingSession>0&&incomingSession<this.restSession)return false;

    // Detect brand-new break session
    if (incomingSession !== this.restSession) {
      this.restSession = incomingSession;
      this.clockSeq = 0;
      this.alarms = 0;
      this.mode = 'plain';
      this.playheadMs = 0;
      this.needsReadyConfirm = false;
      this._flushAudio();
    } else if (incomingSeq !== null && incomingSeq <= this.clockSeq) {
      // Reject stale / out-of-order clock message within same session!
      return false;
    }

    if (incomingSeq !== null) this.clockSeq = incomingSeq;
    if(typeof msg.waiting==='boolean')this.waiting=msg.waiting;
    this.lastHostSyncAtMs = Number.isFinite(nowMs) ? nowMs : 0;

    if (Number.isFinite(msg.durationMs) && msg.durationMs >= 0) {
      this.durationMs = Math.round(msg.durationMs);
    }

    const numericRem = Number.isFinite(msg.remainingMs) ? Math.max(0, Math.round(msg.remainingMs)) : this.remainingMs;
    const wasPaused = this.hostPaused;
    this.hostPaused = !!msg.paused;

    if (msg.expired === true || msg.rest === false || numericRem <= 0) {
      this._expireNow();
      return true;
    }

    if (this.mode === 'expired') {
      // Already expired in this session; ignore further packets until new restSession
      return false;
    }

    this.remainingMs = numericRem;

    if (this.hostPaused && !wasPaused) {
      this.pauseRest();
    } else if (!this.hostPaused && wasPaused) {
      this.resumeRest();
    }

    const needMs = realDurationBetween(this.courseClip,this.playheadMs,this.clipDurationMs,this.speedPct);
    if ((this.mode === 'play' || this.mode === 'paused') && this.remainingMs < needMs&&
        !(preserveExit&&this.mode==='play'&&needMs<=8000)) {
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.shortenedNotice;
    }
    return true;
  }

  /**
   * Real-time RAF playhead tick (foreground playback ONLY; dt clamped to 100ms so wake spikes never catch up!).
   */
  tickFrame(dtMs) {
    if (this.mode !== 'play' || this.hostPaused || this.hidden) return false;
    const safeDt = clamp(Number.isFinite(dtMs) ? dtMs : 0, 0, 100);
    if (safeDt <= 0) return false;
    this.playheadMs = Math.min(this.clipDurationMs, sourceOffset(this.courseClip,this.playheadMs,safeDt,this.speedPct));
    if (this.clipDurationMs > 0 && this.playheadMs >= this.clipDurationMs) {
      this.playheadMs = this.clipDurationMs;
      this.mode = 'plain';
      this.needsReadyConfirm = false;
      this._flushAudio();
      this.lastNotice = COACH_SAFETY_NOTICE.finishMessage;
      return true;
    }
    return false;
  }

  /**
   * Smooth short-interval visual countdown display between host clock ticks (capped <= 1.2s).
   * Purely display-only; never mutates authoritative `remainingMs` or work time!
   */
  getDisplayRemainingMs(nowMs = 0) {
    if (this.mode === 'expired') return 0;
    if (this.waiting || this.hostPaused || !Number.isFinite(nowMs) || nowMs <= this.lastHostSyncAtMs) {
      return this.remainingMs;
    }
    const elapsedSinceHost = clamp(nowMs - this.lastHostSyncAtMs, 0, INTERP_CAP_MS);
    return Math.max(0, this.remainingMs - elapsedSinceHost);
  }

  /**
   * Discrete event-step driver matching 示例/跟练时钟.json event tuples `[atSec, event, optionalDeltaSec]`.
   */
  step(atSec, event, deltaSec = 0) {
    const atMs = Math.round(atSec * 1000);
    const dtMs = Math.max(0, atMs - this._simTimeMs);
    this._simTimeMs = atMs;

    if (this.mode === 'expired') return;
    this.advanceMs(dtMs);
    if (this.mode === 'expired') return;

    switch (event) {
      case 'start':
        this.startClip(this.clipDurationMs);
        break;
      case 'pauseClip':
        this.pauseClip();
        break;
      case 'resumeClip':
        this.resumeClip();
        break;
      case 'pauseRest':
        this.pauseRest();
        break;
      case 'resumeRest':
        this.resumeRest();
        break;
      case 'hide':
        this.hide();
        break;
      case 'show':
        this.show();
        break;
      case 'exit':
        this.exit();
        break;
      case 'skip':
        this.skip();
        break;
      case 'adjust':
        this.adjustMs(Math.round((deltaSec || 0) * 1000));
        break;
      case 'tick':
      default:
        break;
    }
  }

  snapshotTuple() {
    return [
      Math.round(this.remainingMs / 1000),
      Math.round(this.playheadMs / 1000),
      this.mode,
      this.alarms
    ];
  }
}

export function simulateCoachClock(testCase) {
  const sm = new CoachPlayerMachine({
    restSec: testCase.rest,
    clipSec: testCase.clip
  });
  for (const [at, event, delta] of testCase.events) {
    sm.step(at, event, delta);
  }
  return sm.snapshotTuple();
}

export const runCoachClockCase = simulateCoachClock;
export const CoachClock = CoachPlayerMachine;
export const CoachStateMachine = CoachPlayerMachine;

// ============================================================================
// 2. Local Optional WebAudio Cue Synthesizer (V35)
//    - Default SILENT (muted: true).
//    - Zero network, zero mic/camera, zero system volume changes.
//    - Immediate flush on pause / hide / exit / expire / dispose.
// ============================================================================

export class CoachCueAudio {
  constructor(opts = {}) {
    this.muted = opts.muted !== false; // Default SILENT!
    this.voiceEnabled = !!opts.voiceEnabled;
    this.ambienceOn = false;
    this.ambienceActive = false;
    this._ctx = null;
    this._activeStops = new Set();
    this._timers = new Set();
    this._ambBuffer = null;
    this._ambSource = null;
    this._ambGain = null;
    this._ambLoading = false;
    this.flushCount = 0;
    this.playedCues = 0;
    this._lastCueKey = '';
  }

  setMuted(muted) {
    const next = !!muted;
    this.muted = next;
    if (next) this.flush();
  }

  setAmbience(on,playing=true) {
    this.ambienceOn = !!on;
    this.ambienceActive=!!playing && this.ambienceOn && !this.muted;
    if (this.ambienceActive) this.startAmbience();
    else this.stopAmbience();
  }

  async startAmbience() {
    if (!this.ambienceActive || this.muted || this._ambSource || this._ambLoading) return;
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    this._ambLoading = true;
    try {
      if (!this._ambBuffer) {
        const res = await fetch('wind.ogg');
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        if (!this._ctx || this._ctx !== ctx) return;
        this._ambBuffer = await ctx.decodeAudioData(arr);
      }
      if (!this.ambienceActive || this.muted || !this._ctx || this._ctx !== ctx || this._ambSource) return;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume().catch(() => {});
      const src = ctx.createBufferSource();
      src.buffer = this._ambBuffer;
      src.loop = true;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.8);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      this._ambSource = src;
      this._ambGain = gain;
    } catch (_) {
    } finally {
      this._ambLoading = false;
    }
  }

  stopAmbience() {
    this.ambienceActive=false;
    const src = this._ambSource, gain = this._ambGain, ctx = this._ctx;
    this._ambSource = null;
    this._ambGain = null;
    if (!src) return;
    try {
      if (ctx && gain) {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        src.stop(t + 0.14);
      } else src.stop();
    } catch (_) {}
  }

  _playTone(freq, peak, dur, type = 'sine', panVal = 0, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume().catch(() => {});
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    let dest = ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(panVal, -0.6, 0.6), now);
      panner.connect(dest);
      dest = panner;
    }
    osc.connect(gain);
    gain.connect(dest);
    const stopFn = () => {
      try {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
        osc.stop(t + 0.02);
      } catch (_) {}
      this._activeStops.delete(stopFn);
    };
    this._activeStops.add(stopFn);
    osc.onended = () => { this._activeStops.delete(stopFn); };
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  countdownTick(sec) {
    if (this.muted) return false;
    try {
      const freq = sec === 1 ? 523.25 : sec === 2 ? 440 : 392;
      this._playTone(freq, 0.055, 0.16, 'triangle', 0, 0);
      return true;
    } catch (_) { return false; }
  }

  breathCue(inhale) {
    if (this.muted) return false;
    try {
      this._playTone(inhale ? 329.63 : 261.63, 0.022, 0.24, 'sine', 0, 0);
      return true;
    } catch (_) { return false; }
  }

  finishChime() {
    if (this.muted) return false;
    try {
      this._playTone(523.25, 0.05, 0.42, 'sine', -0.12, 0);
      this._playTone(659.25, 0.045, 0.55, 'sine', 0.12, 0.11);
      return true;
    } catch (_) { return false; }
  }

  _ensureContext() {
    if (this._ctx) return this._ctx;
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return null;
    try {
      this._ctx = new AudioCtx();
      return this._ctx;
    } catch (_) {
      return null;
    }
  }

  /**
   * Play a gentle local marimba/chime cue synchronized with `side.audioPan`.
   * Silently no-ops if muted, audio device unavailable, or Bluetooth disconnected.
   */
  cue(cueKey, text, sideState = null) {
    if (this.muted || !cueKey || cueKey === this._lastCueKey) return false;
    this._lastCueKey = cueKey;
    this.playedCues++;

    try {
      const ctx = this._ensureContext();
      if (ctx) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        // Distinct gentle pitch for left / right / bilateral (soft pentatonic frequencies)
        const panVal = sideState && Number.isFinite(sideState.audioPan) ? sideState.audioPan : 0;
        const freq = panVal < -0.1 ? 440 : panVal > 0.1 ? 523.25 : 493.88;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.055, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

        let dest = ctx.destination;
        if (typeof ctx.createStereoPanner === 'function') {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(clamp(panVal, -0.6, 0.6), now);
          panner.connect(dest);
          dest = panner;
        }
        osc.connect(gain);
        gain.connect(dest);

        const stopFn = () => {
          try {
            const t = ctx.currentTime;
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
            osc.stop(t + 0.02);
          } catch (_) {}
          this._activeStops.delete(stopFn);
        };
        this._activeStops.add(stopFn);
        osc.onended = () => { this._activeStops.delete(stopFn); };
        osc.start(now);
        osc.stop(now + 0.30);
      }

      // Optional local-only speech cue ONLY if user explicitly enabled voice
      if (this.voiceEnabled && text && typeof window !== 'undefined' && window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
          const u = new window.SpeechSynthesisUtterance(text);
          u.lang = 'zh-CN';
          u.rate = 0.92;
          u.volume = 0.65;
          window.speechSynthesis.speak(u);
        } catch (_) {}
      }
      return true;
    } catch (_) {
      // Never block playback or throw on audio device errors / Bluetooth disconnects
      return false;
    }
  }

  flush() {
    this.flushCount++;
    this._lastCueKey = '';
    this.stopAmbience();
    for (const id of this._timers) clearTimeout(id);
    this._timers.clear();
    for (const stopFn of Array.from(this._activeStops)) stopFn();
    this._activeStops.clear();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  dispose() {
    this.flush();
    if (this._ctx) {
      try { this._ctx.close(); } catch (_) {}
      this._ctx = null;
    }
  }
}

// ============================================================================
// 3. Coach UI & Porch Stage Controller (DOM-safe textContent ONLY, V28/V31-V35)
// ============================================================================

const COACH_SCOPED_CSS = `
#coachLayer{position:fixed;inset:0;z-index:45;display:flex;flex-direction:column;background:linear-gradient(155deg,#1d332a,#14251e);color:#f5fbf3;font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;overflow:hidden}
#coachLayer[hidden],#coachLayer [hidden]{display:none!important}
.coachCanvasWrap{position:absolute;inset:0;z-index:0}
#coachCanvas{display:block;width:100%;height:100%}
.coachChrome{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:clamp(12px,2vw,22px);gap:12px;pointer-events:none}
.coachTop,.coachBottom,.coachCard,.coachCaptionBox,.coachNoticeBar{pointer-events:auto}
.coachTop{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.coachClockPill{display:inline-flex;align-items:center;gap:10px;padding:8px 16px;border-radius:16px;background:#10251de8;border:1px solid #d5efc145;box-shadow:0 4px 16px #06140e55}
.coachClockPill strong{font:600 clamp(22px,3vw,30px)/1.1 "Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#e7f8da}
.coachClockPill span{font-size:13px;color:#cde4ca}
.coachTopActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.coachBtn{border:1px solid #e2f5dc33;border-radius:12px;background:#132d24e6;color:#f4fbf2;padding:9px 14px;font-size:14px;font-weight:500;cursor:pointer;min-height:40px;display:inline-flex;align-items:center;gap:6px}
.coachBtn:hover{background:#21483ae8}
.coachGuideMode{appearance:auto;cursor:pointer;font:inherit;font-size:13px;max-width:138px;padding:6px 8px;color-scheme:dark}
.coachGuideMode option{color:#f1f8ee;background:#193d31}
@media(max-width:700px){.coachGuideMode{font-size:12px;max-width:111px;padding:4px 5px}}
.coachBtn:focus-visible{outline:2px solid #ffe98a;outline-offset:2px}
.coachBtn.primary{background:#d5efc1;color:#183a29;font-weight:700;border-color:#d5efc1}
.coachBtn.primary:hover{background:#e7fad8}
.coachBtn.danger{background:#5a2f2aeb;border-color:#f2b5a855;color:#fff2ee}
.coachBtn.danger:hover{background:#753c35f2}
.coachBtn[aria-pressed="true"]{background:#b9e2a4;color:#173826;font-weight:600}
.coachBtn:disabled{opacity:.48;cursor:default}
.coachCenter{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;overflow:auto;padding:4px 0}
.coachCenter.stageTop{justify-content:flex-start}
.coachCard{width:min(780px,96vw);max-height:100%;overflow:auto;background:#122921eb;border:1px solid #d9f1cc38;border-radius:20px;padding:clamp(16px,2.5vw,26px);box-shadow:0 10px 32px #05120c70}
.coachCard h1{margin:0 0 8px;font-size:clamp(20px,2.6vw,26px);color:#eefbe5}
.coachCard p{margin:0 0 12px;font-size:14px;line-height:1.65;color:#dcead9}
.coachGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:14px 0}
.coachTile{background:#ffffff0f;border:1px solid #e4f7dc24;border-radius:15px;padding:14px;display:flex;flex-direction:column;gap:6px;text-align:left}
.coachTile b{font-size:16px;color:#f6fff2}
.coachTile small{font-size:12.5px;line-height:1.5;color:#cfe2cc}
.coachTag{display:inline-block;align-self:flex-start;font-size:11.5px;padding:2px 8px;border-radius:99px;background:#d5efc126;color:#d8f5c7;border:1px solid #d5efc145}
.coachTag.warn{background:#87532055;color:#ffe2b3;border-color:#ffce8a55}
.coachSafetyBox{background:#233d30cc;border-left:4px solid #c9ebae;border-radius:10px;padding:10px 14px;margin-top:10px;font-size:13px;line-height:1.6;color:#e5f3e2}
.coachCheckList{display:flex;flex-direction:column;gap:8px;margin:12px 0}
.coachCheckItem{display:flex;align-items:flex-start;gap:8px;font-size:13.5px;line-height:1.5;color:#eef7ec;cursor:pointer}
.coachCheckItem input{margin-top:3px;width:16px;height:16px;accent-color:#b9e2a4}
.coachCaptionBox{align-self:center;width:min(760px,94vw);text-align:center;background:#0e231ce0;border:1px solid #dcf4cf4d;border-radius:16px;padding:clamp(8px,1.2vw,13px) clamp(14px,2.2vw,24px);box-shadow:0 6px 22px #04100b55}
.coachCaptionBox.stageSide{align-self:flex-start;width:min(365px,32vw);text-align:left;margin-top:8px}
.coachCaptionBox.stageSide .coachPhaseRow{justify-content:flex-start}
.coachCaptionMain{font-size:clamp(20px,2.3vw,28px);font-weight:700;line-height:1.3;color:#ffffff;letter-spacing:.02em}
.coachCaptionSub{font-size:clamp(13px,1.4vw,15.5px);color:#d7ecd2;margin-top:6px;line-height:1.45}
@media(max-width:859px){
  .coachCaptionBox.stageSide{align-self:center;width:min(720px,94vw);text-align:center;margin-top:0}
  .coachCaptionBox.stageSide .coachPhaseRow{justify-content:center}
}
.coachPhaseRow{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:6px;flex-wrap:wrap}
.coachNoticeBar{align-self:center;padding:8px 16px;border-radius:14px;background:#59401df0;border:1px solid #ffda9966;color:#fff6e2;font-size:14px;font-weight:600;text-align:center}
.coachBottom{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#10261ee8;border:1px solid #dcf3d135;border-radius:18px;padding:10px 14px}
.coachNext{font-size:13.5px;color:#d6e8d3}
.coachControls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.coachControls.spaced{margin-top:14px}
.coachStaticSteps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:12px}
.coachStepCard{padding:11px 13px;border-radius:12px;background:#ffffff10;border:1px solid #ffffff1c}
.coachStepCard.active{background:#d5efc129;border-color:#d5efc1aa}
.coachStepCard b{display:block;font-size:14.5px;color:#fff;margin-bottom:4px}
.coachStepCard small{display:block;font-size:12.5px;color:#d8e9d6;line-height:1.5}
@media(max-width:680px){
  .coachBtn{padding:7px 10px;font-size:13px;min-height:36px}
  .coachCaptionMain{font-size:20px}
  .coachCaptionSub{font-size:13.5px}
}
@media(prefers-reduced-motion:reduce){#coachLayer *{transition:none!important;animation:none!important}}
`;

// 本地计划按真实播放时长计算。换动作留出从容就位的时间。
export function buildRestPlan({goal='move',gear='none',limit=2,seconds=0,rotation=0,speedPct=100,allow=null,rates={}}={}){
  const seated='seated-chest-open',ankles='seated-heel-toe',march='stand-gentle-march',shoulders='stand-shoulder-rolls';
  const hands='seated-hand-wave',lift='seated-knee-lift',extend='seated-knee-extend',turnBody='seated-turn',
    curl='stand-elbow-curl',raise='stand-arm-lift',reach='stand-side-reach',bend='stand-side-bend';
  const easy={move:[march,shoulders,ankles,seated,bend,lift,curl,reach,extend,turnBody,raise,hands],
    desk:[seated,ankles,turnBody,lift,hands,extend],upper:[shoulders,seated,curl,reach,hands,raise,turnBody,bend],
    legs:[ankles,march,lift,extend],standing:[march,shoulders,reach,curl,bend,raise],
    calm:['tai-chi-24','baduanjin','baduanjin-full','standing-pole']};
  const pool=(easy[goal]||easy.move).slice();
  const turn=Math.max(0,rotation|0);
  pool.push(...pool.splice(0,turn%pool.length));
  const band=['band-rotation','band-open','band-low-pull-proto'][turn%3];
  const extra=gear==='long'&&goal!=='legs'&&goal!=='desk'?band:
    gear==='loop'&&goal!=='upper'&&goal!=='standing'?'band-seated':
    gear==='ring'&&goal!=='legs'&&goal!=='standing'?'ring-gentle-squeeze-proto':null;
  if(extra&&goal!=='calm')pool.splice(limit===1?0:1,0,extra);
  const clips=[];let total=0;
  for(const id of pool){
    const clip=getClipById(id);
    if(clips.length>=Math.min(3,Math.max(1,limit|0)))break;
    if(!clip||(allow&&!allow.has(id)))continue;
    const next=total+(clips.length?12:4)+clipSeconds(clip,rates[id]||speedPct);
    if(next+7>seconds)continue;
    clips.push(clip);total=next;
  }
  return {clips,total,gearUsed:!!extra&&clips.some(c=>c.clipId===extra)};
}

function lessonDuration(n){
  if(english())return n<60?n+'s':Math.floor(n/60)+'m'+(n%60?' '+n%60+'s':'');
  return n<60?n+' 秒':Math.floor(n/60)+' 分 '+(n%60?String(n%60)+' 秒':'');
}
function el(tag, className, text, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = tx(String(text));
  if (parent) parent.appendChild(node);
  return node;
}

function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = (target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target.isContentEditable;
}

export class CoachController {
  constructor(opts = {}) {
    const dispatch=typeof opts.send==='function'?opts.send:()=>{};
    this.send=(...parts)=>{
      if(this.playFence && parts[0]==='coach' && parts[1]!=='bandbook')parts.push(String(this.playId),String(++this.commandSeq));
      return dispatch(...parts);
    };
    this.onSwitchToWalk = typeof opts.onSwitchToWalk === 'function' ? opts.onSwitchToWalk : null;
    this.onReturnPlain = typeof opts.onReturnPlain === 'function' ? opts.onReturnPlain : null;
    this.onRendered = typeof opts.onRendered === 'function' ? opts.onRendered : null;
    this.container = opts.container || null;

    this.machine = new CoachPlayerMachine();
    this.audio = new CoachCueAudio({ muted: true });
    this.stage = null;

    this.active = false;
    this.view = 'selector'; // 'selector' | 'confirm' | 'player' | 'finished' | 'expired'
    this.selectedClip = null;
    this.previewUnreviewed = false;
    this.allowedClipIds = [];
    this.mirrored = true;
    this.soft = false;
    this.staticFallback = false;
    this.staticReason = '';
    this.showMoreCategories = false;
    this.look = { hair: 0, skin: 0, outfit: 0 };
    this.travelerStyle = null;
    this.lastClipId = '';
    this.confirmedEquipment = false;
    this.watchFirstMode = false;
    this.speedPct = DEFAULT_SPEED;
    this.confirmedIds = new Set();
    this.checkedItems = new Set();
    this._sessionChecks=new Set();
    this.cheerIndex = 0;
    this.guideTrack = null;

    this._raf = 0;
    this._lastFrameMs = 0;
    this._loadWatchdog = 0;
    this._lastSample = null;
    this._mounted = false;
    this._boundKeyDown = e => this._onKeyDown(e);
    this.portraitRequest=0;
    this._contextGeneration=0;
    this._boundResize = () => {
      if(!this.active||this.machine.hidden)return;
      if(this.view==='player'){
        this.stage?.resize();
        if(!this._raf)this._renderCurrentFrame();
      }else this._drawPortrait();
    };
    this._boundVis = () => {
      if (typeof document !== 'undefined' && document.hidden) this.setHidden(true);
      else this.setHidden(false);
    };
    this._boundBlur=()=>{
      if(this.series)this._refreshInterval();
    };
  }

  budgetSpent(){
    return Math.max(0,this._spentMs||0);
  }
  changeBudget(seconds) {
    if(this.active&&this.playFence&&this.view!=='player')this.send('coach','budget',String(this.machine.restSession),String(seconds));
  }
  renewBudget(){
    if(!this.active||this.view==='player'||this._pendingPlay)return false;
    this._spentMs=0;this.planIndex=0;this.playlist=null;
    if(this.playFence)this.send('coach','renew',String(this.machine.restSession),String(this.library.budget));
    return true;
  }
  setPreviewSpeed(pct){
    if(!DEMO_SPEEDS.includes(pct)||!this.active)return false;
    this.previewPct=pct;
    if(this.playFence)this.send('coach','preview',String(this.machine.restSession),String(pct));
    this.library?.refreshGuidePreview();
    return true;
  }
  pace(clip) {
    return demoSpeed(clip,this.rates?.[clip?.clipId]||this.speedPct);
  }
  saveRate(clip,pct){
    if(!clip||!this.playFence||this.interrupted||this._pendingPlay||this._pendingSpeed||
       clip.clipId.startsWith('standing-pole')||clip.clipId==='baduanjin-full'||!this.library.allow.has(clip.clipId)||
       (pct!==0&&(!DEMO_SPEEDS.includes(pct)||demoSpeed(clip,pct)!==pct)))return false;
    this._pendingSpeed=true;
    this.send('coach','rate',String(this.machine.restSession),clip.clipId,String(pct),
      ...(this.view==='player'?[String(Math.floor(this.machine.playheadMs))]:[]));
    return true;
  }
  interruptCoach(active,reason=''){
    if(!this.active||(this.interrupted===!!active&&(!active||this.holdReason===reason)))return;
    this.interrupted=!!active;
    this.holdReason=active?reason:'';
    if(active){
      if(this.series)this.series.flow=false;
      if(this.machine.mode==='play'){
        this.machine.pauseClip();this.send('coach','pause',String(this.machine.restSession));
      }
      this.audio.flush();this._stopLoop();
      if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
    }
    this.machine.lastNotice=!active?L('已暂缓，请核对余时再继续。','Check remaining time before resuming.'):
      reason==='eye'?L('远眺中，跟练已暂停。','Looking away. Demo paused.'):
      reason==='diary'?L('日志待处理，跟练已暂停。','Journal pending. Demo paused.'):
      L('事项待确认，跟练已暂停。','Reminder pending. Demo paused.');
    this._renderView();
  }
  silentCaption(data){
    if(!this.active||this.view!=='player'||this.machine.mode!=='play'||data?.playId!==this.playId||
       data.restSession!=null&&data.restSession!==this.machine.restSession)return;
    this.largeText=true;
    this.machine.lastNotice=L('声音不可用，已放大字幕。','Audio unavailable. Larger captions on.');
    this._syncTopButtons();
    if(this.noticeBar){this.noticeBar.hidden=false;this.noticeBar.textContent=this.machine.lastNotice;}
  }
  _acceptUsage(data){
    if(Number.isInteger(data.courseRunId)&&data.courseRunId!==this.courseRunId){
      this._playedMs=0;this._courseSkipped=false;
      this.courseRunId=data.courseRunId;
    }
    if(Number.isSafeInteger(data.playedMs)&&data.playedMs>=0)this._playedMs=data.playedMs;
    if(typeof data.courseSkipped==='boolean')this._courseSkipped=data.courseSkipped;
    if(Number.isSafeInteger(data.spentMs)&&data.spentMs>=0)this._spentMs=data.spentMs;
    if(Number.isSafeInteger(data.eyeReservedMs))this.eyeReservedMs=Math.max(0,data.eyeReservedMs);
    if(this.smartRest&&typeof data.readyForReport==='boolean'){
      this.readyForReport=data.readyForReport;
      this.reportStatus=data.reportStatus||'';
      this._refreshReport?.();
    }
    if(Number.isInteger(data.stepId))this.stepId=data.stepId;
    const run=this.series;
    if(run && this.view==='finished' && data.playId===this.playId && Number.isSafeInteger(data.intervalMs)){
      if(run.gapAction&&data.ackSeq>=run.gapAction.seq){
        const op=run.gapAction.op;
        run.gapAction=null;
        run.problem=data.reason||'';
        if(!run.problem&&op==='skip')run.proceed=true;
        if(!run.problem&&op==='extend'&&Number.isSafeInteger(data.remainingMs)){
          this.machine.remainingMs=data.remainingMs;
          this.machine.lastHostSyncAtMs=performance.now();
        }
      }
      if(data.mode==='plain'&&data.ackSeq>=run.seq&& !data.clipId)run.waiting=false;
      if(!run.waiting){
        run.left=Math.max(0,data.intervalMs);
        run.paused=!!data.intervalPaused;
      }
    }
  }
  // 既有的宿主发包逻辑统一附加不可跨次复用的播放编号与单调序号。
  _waitStart(clip,replay=false){
    return new Promise(resolve=>{
      const first=!this.confirmedIds.has(clip.clipId);
      const cookie={clip,resolve,old:this.playId};
      this._pendingPlay=cookie;
      cookie.timer=setTimeout(()=>{
        if(this._pendingPlay!==cookie)return;
        this._pendingPlay=null;this.machine.lastNotice=L('等待宿主超时，请返回休息。','Host timed out. Return to rest.');
        this._renderView();resolve(false);
      },4200);
      if(replay){this.send('coach','rewind',String(this.machine.restSession),clip.clipId);return;}
      const s=this.series;
      const choice=s?.flow?(s.gear?(s.simple?'5':'4'):'3'):'0';
      this.send('coach',s?'series':'start',String(this.machine.restSession),clip.clipId,first?String(SAFETY_VERSION):'0',
        String(this.library.budget||0),s?.automatic?'2':this.playlist&&this.planIndex>0?'1':choice,
        s?seriesMessage(s.course,this.planIndex):this.playlist?.slice(this.planIndex+1).join(',')||'');
    });
  }
  _ackStart(data){
    const pending=this._pendingPlay;
    if(!pending)return;
    const ok=data.playId>pending.old && data.mode==='play' && data.clipId===pending.clip.clipId;
    if(!ok&&!data.reason)return;
    this._pendingPlay=null;clearTimeout(pending.timer);
    if(!ok){this.machine.lastNotice=data.reason||'';this._renderView();}
    pending.resolve(ok);
  }

  _ensureDOM() {
    if (this._mounted || typeof document === 'undefined') return;

    let layer = this.container || document.getElementById('coachLayer');
    if (!layer) {
      layer = document.createElement('section');
      layer.id = 'coachLayer';
      layer.setAttribute('aria-label', L('林间跟练休息示范','Forest break demos'));
      layer.hidden = true;
      document.body.appendChild(layer);
    }
    // Only inject fallback <style> in standalone probes without walk.css;
    // when walk.css is loaded (real WebView2 strict CSP `style-src 'self'`), skip <style> injection!
    const styledByCss = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
      && window.getComputedStyle(layer).position === 'fixed';
    if (!styledByCss && !document.getElementById('coachStyles')) {
      const st = document.createElement('style');
      st.id = 'coachStyles';
      st.textContent = COACH_SCOPED_CSS;
      document.head.appendChild(st);
    }
    this.layer = layer;
    layer.textContent = '';

    // Background 3D porch canvas wrapper
    this.canvasWrap = el('div', 'coachCanvasWrap');
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'coachCanvas';
    this.canvas.setAttribute('aria-label', L('林间跟练三维示范画面','3D movement demo'));
    this.canvasWrap.appendChild(this.canvas);
    layer.appendChild(this.canvasWrap);

    // Foreground accessible chrome
    this.chrome = el('div', 'coachChrome');
    this.topBar = el('div', 'coachTop');
    this.clockPill = el('div', 'coachClockPill');
    this.clockPill.setAttribute('role', 'status');
    this.clockLabel = el('span', '', '休息剩余');
    this.clockDigits = el('strong', '', '--:--');
    this.clockPill.append(this.clockLabel, this.clockDigits);

    this.topActions = el('div', 'coachTopActions');
    this.quietButton = el('button', 'coachBtn', '安静计时');
    this.quietButton.type = 'button';
    this.quietButton.onclick = () => {
      this.quiet = !this.quiet;
      if(this.quiet)this.send('coach','say',String(this.machine.restSession),'quiet');
      this._renderView();
    };
    this.btnAudio = el('button', 'coachBtn', '提示音：关');
    this.btnAudio.type = 'button';
    this.btnAudio.setAttribute('aria-pressed', 'false');
    this.btnAudio.onclick = () => this.toggleAudio();

    this.btnAmbience = el('button', 'coachBtn', L('自然背景：关', 'Ambience: Off'));
    this.btnAmbience.type = 'button';
    this.btnAmbience.dataset.key = 'coach-ambience';
    this.btnAmbience.setAttribute('aria-pressed', 'false');
    this.btnAmbience.onclick = () => {
      if(this.textOnly||this.voiceStyle==='visual'||this.voiceStyle==='sides')return;
      const enable=!this.audio.ambienceOn||this.audio.muted;
      if(this.audio.muted){this.audio.setMuted(false);this._savePref();}
      this.audio.ambienceOn=enable;
      this._syncTopButtons();
    };

    this.btnMirror = el('button', 'coachBtn', '镜像：开');
    this.btnMirror.type = 'button';
    this.btnMirror.setAttribute('aria-pressed', 'true');
    this.btnMirror.onclick = () => this.toggleMirror();

    this.btnStatic = el('button', 'coachBtn', '静帧分解');
    this.btnStatic.type = 'button';
    this.btnStatic.setAttribute('aria-pressed', 'false');
    this.btnStatic.onclick = () => this.toggleStaticMode();

    this.btnWalk = el('button', 'coachBtn', '漫步');
    this.btnWalk.type = 'button';
    this.btnWalk.onclick = () => this.requestWalk();

    this.btnPlainTop = el('button', 'coachBtn primary', '只休息');
    this.btnPlainTop.type = 'button';
    this.btnPlainTop.onclick = () => this.requestPlain();

    this.btnVoice=el('select','coachBtn coachGuideMode');
    this.btnVoice.onchange=()=>this.setGuideMode(this.btnVoice.value);
    this.btnRead=el('button','coachBtn coachRead');
    this.btnRead.type='button';this.btnRead.dataset.key='read-mode';this.btnRead.setAttribute('aria-keyshortcuts','C');
    this.btnRead.onclick=()=>this.toggleReading();
    this.btnLarge=el('button','coachBtn coachLarge');
    this.btnLarge.type='button';this.btnLarge.dataset.key='large-mode';this.btnLarge.setAttribute('aria-keyshortcuts','L');
    this.btnLarge.onclick=()=>this.toggleLarge();
    this.topActions.append(this.quietButton,this.btnRead,this.btnLarge,this.btnVoice,this.btnAudio,this.btnAmbience,this.btnMirror,this.btnStatic,this.btnWalk,this.btnPlainTop);
    this.topBar.append(this.clockPill, this.topActions);

    this.noticeBar = el('div', 'coachNoticeBar');
    this.noticeBar.setAttribute('role', 'status');
    this.noticeBar.setAttribute('aria-live', 'polite');
    this.noticeBar.hidden = true;

    this.centerEl = el('div', 'coachCenter');
    this.bottomBar = el('div', 'coachBottom');
    this.bottomBar.hidden = true;

    this.chrome.append(this.topBar, this.noticeBar, this.centerEl, this.bottomBar);
    layer.appendChild(this.chrome);

    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('resize', this._boundResize);
    window.addEventListener('blur',this._boundBlur);
    document.addEventListener('visibilitychange', this._boundVis);
    this._mounted = true;
  }

  /**
   * Lightweight direct boot from `coach-boot` message (v129-contracts.md §3.2).
   * Skips heavy full-world initialization; renders selector/gate immediately and emits `rendered`!
   */
  boot(data = {}) {
    this._stopLoop();
    this._recoverStage=null;
    this.guideTrack=null;
    this._ensureDOM();
    this.active = true;
    this.series=null;
    this.standalone=!!data.standalone;
    this._cancelPending();
    this.playFence=data.playFence===true;
    this.smartRest=this.playFence&&data.experimentalTraining===true&&data.smartRest===true;
    this.readyForReport=false;this.reportStatus='';this._refreshReport=null;
    this.canWarm=this.playFence&&data.cuePrefetch===true;
    this.playId=data.playId||0;this.commandSeq=0;
    this.courseRunId=0;this.stepId=0;this._spentMs=0;this._playedMs=0;this._courseSkipped=false;
    this._acceptUsage(data);
    this.interrupted=false;this.holdReason='';this.eyeReservedMs=data.eyeReservedMs||0;this._awaitingNext=false;
    this.experimentalTraining = data.experimentalTraining === true;
    this.lastFocusMinutes = Number.isSafeInteger(data.lastFocusMinutes) ? Math.max(0, data.lastFocusMinutes) : 0;
    this.sedentaryRounds = Number.isSafeInteger(data.sedentaryRounds) ? Math.max(0, data.sedentaryRounds) : 0;
    this.largeText=data.largeCaptions===true;this.textOnly=false;
    this.voiceAvailable=data.speechAvailable===true;
    this.voiceStyle=this.voiceAvailable&&['visual','mute','no-count','sides'].includes(data.voiceStyle)?data.voiceStyle:'settings';
    this.voiceOn=this.voiceAvailable&&!['visual','mute'].includes(this.voiceStyle);
    this.cueMs=data.cueMs||{};
    this.cueOffsetMs=data.cueOffsetMs||0;
    this.density=data.density||0;
    this._sessionChecks.clear();
    this._playedSlots=new Set();
    this.hasLocalCoach = data.safetyVersion === SAFETY_VERSION;
    this.localSaved = data.localSaved !== false;
    this.speechEnglish = !!data.speechEnglish;
    this.encourageOn = !!data.encourageOn;
    this.guideTechnique=data.guideTechnique===true;
    this.announceForms=data.announceForms!==false;
    this.guideCounts=data.guideCounts===true;
    this.guideNext=data.guideNext===true;
    this.speedPct = this.hasLocalCoach ? (DEMO_SPEEDS.includes(data.speedPct) ? data.speedPct : DEFAULT_SPEED) : 100;
    this.previewPct=DEMO_SPEEDS.includes(data.previewPct)?data.previewPct:this.speedPct;
    this.rates={...(data.rates||{})};
    this.confirmedIds = new Set(this.hasLocalCoach && Array.isArray(data.confirmedClipIds) ?
      data.confirmedClipIds.filter(id=>getClipById(id)) : []);
    this.checkedItems.clear();
    this.stateSeq = 0;
    this._pendingSpeed = false;
    this._pendingForget = false;
    this.cheerIndex = Math.floor(Math.random()*4);
    this.lessonTab='basic';this.playlist=null;this.planIndex=0;
    this.posture='seated';
    this.planConfig={goal:'move',gear:'none',limit:2,rotation:0};this._planRefresh=null;
    this.previewUnreviewed = this.experimentalTraining;
    this.showMoreCategories = false;
    this.allowedClipIds = Array.isArray(data.allowedClipIds) ? data.allowedClipIds.slice() : [];
    this.library = new CoachLibrary(this,data);
    this.activityEnabled=data.activityEnabled===true;
    this.quiet = false;
    this.mirrored = data.coachMirror !== false;
    this.soft = !!data.soft || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    this.audio.setMuted(data.coachMuted !== false);
    this.lastClipId = typeof data.lastClipId === 'string' ? data.lastClipId : '';
    if (data.look) this.look = { ...data.look };
    if (data.travelerStyle !== undefined) this.travelerStyle = data.travelerStyle;

    // 个人选课只显示单帧，手动按下播放才运动。遵守应用内明确设置的减少动态。
    this.staticFallback = this.soft||!!this._gpuLost;
    if(this._gpuLost&&!this.soft)this._recoverStage={clip:null};
    this.staticReason = this._gpuLost ? L('正在恢复三维，可先看静帧分解。','Restoring 3D. Still poses are available.') :
      this.soft ? '已开启减少动态，可点「静帧分解」切换为三维演示。' : '';

    this.machine.reset({
      waiting:data.waiting===true,
      speedPct: this.speedPct,
      restSession: Number.isInteger(data.restSession) ? data.restSession : 1,
      clockSeq: Number.isInteger(data.clockSeq) ? data.clockSeq : 0,
      restMs: Number.isFinite(data.remainingMs) ? data.remainingMs : 300000,
      durationMs: Number.isFinite(data.durationMs) ? data.durationMs : 300000,
      hostPaused: !!data.paused,
      nowMs: typeof performance !== 'undefined' ? performance.now() : 0
    });

    this.view = 'selector';
    this.selectedClip = null;
    this.confirmedEquipment = false;
    if (this.layer) this.layer.hidden = false;

    this._syncTopButtons();
    this._renderView();
    this._updateClockDigits();
    this.send('coach', 'ready', String(this.machine.restSession));
    this.onRendered?.();
    return true;
  }

  /** Handle host `clock` numeric update (sole clock authority). */
  receiveClock(data) {
    if (!this.active || !data) return;
    const prevMode = this.machine.mode;
    const prevFlush = this.machine.audioFlushCount;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const accepted = this.machine.applyHostClock(data, now,this.smartRest&&!this.standalone&&this.view==='player');
    if (!accepted) return;
    if(data.paused&&this.series)this.series.flow=false;
    if(this.machine.hostPaused)this._stopLoop();
    if(!this.playFence||data.playId===this.playId)this._acceptUsage(data);
    if(this.playFence&&data.playId===this.playId&&data.shortened&&this.view==='player'){
      this.machine.exit();this.machine.lastNotice=COACH_SAFETY_NOTICE.shortenedNotice;
    }
    this._syncDurationOptions();

    if (this.machine.audioFlushCount > prevFlush) {
      this.audio.flush();
      if(this.view==='player' && this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
    }
    if (this.machine.mode === 'expired') {
      this._cancelPending();
      this._stopLoop();
      this.view = 'expired';
      this.guideTrack=null;
      this._renderView();
    } else if ((prevMode === 'play'||prevMode === 'paused') && this.machine.mode === 'plain') {
      this.send('coach','skip',String(this.machine.restSession));
      this._stopLoop();
      this.view = 'selector';
      this._renderView();
    } else if (prevMode !== this.machine.mode) {
      this._renderView();
    }
    this._updateClockDigits();
  }

  /** Handle host `coach-state` synchronization response. */
  receiveState(data) {
    if (!this.active || !data) return;
    if (Number.isInteger(data.restSession) && data.restSession !== this.machine.restSession) return;
    if (Number.isInteger(data.clockSeq)) {
      if (data.clockSeq <= this.stateSeq) return;
      this.stateSeq = data.clockSeq;
    }
    if(this.playFence){
      if(!Number.isSafeInteger(data.playId)||data.playId<this.playId)return;
      const abandoned=data.playId>this.playId&&!this._pendingPlay&&data.mode==='play'&&this.view!=='player';
      this.playId=data.playId;this._acceptUsage(data);
      if(this.series&&this.view==='finished')this._syncDurationOptions();
      if(abandoned)this.send('coach','skip',String(this.machine.restSession));
      this._ackStart(data);
    }
    if(DEMO_SPEEDS.includes(data.previewPct))this.previewPct=data.previewPct;
    if(typeof data.catalogSaved==='boolean'&&this.library&&this.library.saved!==data.catalogSaved){
      this.library.saved=data.catalogSaved;
      this.library.refresh();
    }
    const timingChanged=Object.hasOwn(data,'cueMs') && JSON.stringify(data.cueMs||{})!==JSON.stringify(this.cueMs);
    if(timingChanged)this.cueMs=data.cueMs||{};
    if(data.mode==='play'&&data.clipId&&this.selectedClip?.clipId===data.clipId&&
       data.confirmedClipIds?.includes(data.clipId)){
      const key=this._safetyGroup(this.selectedClip);
      for(const text of this._safetyChecks(this.selectedClip))this._sessionChecks.add(key+text);
    }
    const settingsChanged=(Number.isInteger(data.cueOffsetMs)&&data.cueOffsetMs!==this.cueOffsetMs)||
      (Number.isInteger(data.density)&&data.density!==this.density);
    if(Number.isInteger(data.cueOffsetMs))this.cueOffsetMs=data.cueOffsetMs;
    if(Number.isInteger(data.density))this.density=data.density;
    const changed=settingsChanged||timingChanged||['guideTechnique','guideCounts','guideNext','announceForms','speechEnglish','speechAvailable','encourageOn']
      .some(key=>typeof data[key]==='boolean' && (key==='speechAvailable'?this.voiceAvailable:this[key])!==data[key]);
    for(const key of ['guideTechnique','guideCounts','guideNext','announceForms','speechEnglish','encourageOn']){
      if(typeof data[key]==='boolean')this[key]=data[key];
    }
    if(typeof data.speechAvailable==='boolean' && this.voiceAvailable!==data.speechAvailable){
      this.voiceAvailable=data.speechAvailable;
      this.voiceOn=this.voiceAvailable&&!['visual','mute'].includes(this.voiceStyle);
      if(!this.voiceAvailable)this.audio.flush();
    }
    if(changed){
      this._syncTopButtons();
      this._prepareGuide();
      this.library?.refreshGuidePreview();
    }
    if (this.hasLocalCoach && data.safetyVersion === SAFETY_VERSION) {
      const before = this.speedPct;
      const priorRates=JSON.stringify(this.rates);
      if(data.rates)this.rates={...data.rates};
      const newRates=priorRates!==JSON.stringify(this.rates);
      if (DEMO_SPEEDS.includes(data.speedPct)) this.speedPct = data.speedPct;
      if (Array.isArray(data.confirmedClipIds)) this.confirmedIds = new Set(data.confirmedClipIds.filter(id=>getClipById(id)));
      this.localSaved = data.localSaved !== false;
      if(!this.localSaved && this.view==='player' && this.noticeBar){
        this.noticeBar.textContent=tx('本机存储不可用，本次确认和速度仅临时保留。');
        this.noticeBar.hidden=false;
      }
      if (this._pendingForget && (!this.confirmedIds.size || data.reason)) {
        this._pendingForget=false;
        this._sessionChecks.clear();
        this.machine.lastNotice=data.reason || (this.localSaved?'已清除。下次练习时会重新显示各项安全条件。':'已在本次会话清除，本机存储暂不可用。');
        this._renderView();
      }
      if (this._pendingSpeed || this.speedPct!==before || newRates) {
        this._pendingSpeed=false;
        this.machine.speedPct=this.pace(this.view==='player'?this.selectedClip:null);
        if(before!==this.speedPct||newRates){this._prepareGuide();this.library.upgraded=false;}
        this.machine.lastNotice=data.reason || (this.localSaved?'':'设置仅在本次生效。');
        this._refreshSpeed();
      }
    }
    if(data.mode==='paused' && this.view==='player' && this.machine.mode==='play'){
      this.machine.pauseClip();this.audio.flush();this._stopLoop();
      this.machine.lastNotice=data.reason||this.machine.lastNotice;this._renderView();
    }
    if (data.mode === 'plain' && this.view === 'player' && (data.reason || !this.hasLocalCoach)) {
      this.machine.exit();
      this.audio.flush();
      this._stopLoop();
      if (data.reason) this.machine.lastNotice = data.reason;
      this.view = 'selector';
      this._renderView();
    }
  }

  setHidden(hidden) {
    if (!this.active || !!hidden===this.machine.hidden) return;
    if (hidden) {
      if(this.series)this.series.flow=false;
      if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
      if(this.machine.mode==='play')this.send('coach','pause',String(this.machine.restSession));
      this.machine.hide();
      this.audio.flush();
      this._stopLoop();
    } else {
      this.machine.show();
      if(this.view==='player'&&!this.canvasWrap?.hidden)this.stage?.resize();
      if(this._recoverStage&&!this._gpuLost)return this._restoreStage();
    }
    this._renderView();
  }

  _isClipUnlocked(clip) {
    // If host sent explicit allowedClipIds in production mode, respect intersection too!
    const hostAllows = this.library.allow.has(clip.clipId);
    const gate = verifyClipGate(clip, {
      remainingSec: this.machine.remainingMs * this.pace(clip) / 100000,
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
    return hostAllows && gate.playable;
  }

  _getGateInfo(clip) {
    return verifyClipGate(clip, {
      remainingSec: this.machine.remainingMs * this.pace(clip) / 100000,
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
  }

  _hasAnyPlayableContent() {
    // 即使所有动作都被本地偏好过滤，仍能从选择页调整避让。
    return !!(this.library?.permitted??this.library?.allow)?.size;
  }

  selectClip(clipId, review = false) {
    const clip = getClipById(clipId);
    if (!clip || this.interrupted||this._pendingPlay||!this.library?.allow.has(clipId) || this._pendingSpeed || this._pendingForget || this._arming) return false;
    this.machine.lastNotice='';
    this.selectedClip = clip;
    this.checkedItems.clear();
    this.confirmedEquipment = this.hasLocalCoach ? this.confirmedIds.has(clipId) : !clip.requiresPerSessionConfirm;
    this.watchFirstMode = !!clip.watchFirstRecommended;
    this.view = 'confirm';
    if (this.hasLocalCoach && this.confirmedEquipment && !review && !this.machine.hostPaused &&
        !this.machine.hidden && this._fitsNow(clip)) {
      this.startSelectedClip();
      return true;
    }
    this._renderView();
    return true;
  }

  _fitsNow(clip) {
    if(this.interrupted||!this.library?.allow.has(clip.clipId))return false;
    if(this.series?.automatic&&(!this.series.flow||this.machine.hidden||
       (typeof document!=='undefined'&&(document.hidden||!document.hasFocus()))))return false;
    const ctx=this.library.context();
    if(this._armAt!=null){
      const elapsed=Math.max(0,Math.floor(performance.now()-this._armAt));
      ctx.preparedMs=elapsed;
    }
    if(!this.library.enabled){
      ctx.f={...ctx.f,kit:['chair','wall','mat','long','loop','ring']};ctx.theme='';
    }
    if(this.playlist?.length)return checkPlan(this.playlist.slice(this.planIndex),{...ctx,series:this.series?.course.rest}).ok;
    return !assess(entry(clip.clipId),ctx,false).issue;
  }

  async startSelectedClip(replay=false) {
    const clip = this.selectedClip;
    if (!clip || !this.active || (replay?(this.view!=='player'||this.machine.mode!=='paused'):this.view !== 'confirm') || this.machine.hostPaused ||
        this._pendingSpeed || !this.confirmedEquipment) return false;

    if(!(replay?this._canReplay(clip):this._fitsNow(clip))){
      this.machine.lastNotice=L('条件或余时已变化，请返回重选。','Time or setup changed. Please choose again.');
      this._renderView();
      return false;
    }
    const gate = this._getGateInfo(clip);
    if (!gate.playable) {
      this.machine.lastNotice = gate.message;
      this._renderView();
      return false;
    }

    // 先等模型就绪，避免首条提示在画面出现前播放。等待期间休息时钟仍由宿主控制。
    if(this._arming||this._pendingPlay||this.interrupted)return false;
    this._awaitingNext=false;
    this._armAt=replay?null:performance.now();
    if(this.playFence&&!replay){
      this.send('coach','arm',String(this.machine.restSession),clip.clipId);
      if(this.canWarm&&this.voiceOn&&!this.textOnly){
        const next=this.playlist?.[this.planIndex+1];
        this._warmGuide(new GuideTrack(clip,this._guideOptions(this.pace(clip),next?getClipById(next):null)),true);
      }
    }
    const cancel=()=>{
      this._armAt=null;
      if(this.active&&this.playFence)this.send('coach','disarm',String(this.machine.restSession));
      return false;
    };
    if(!replay&&!this.staticFallback&&!this.textOnly){
      const session=this.machine.restSession;
      this._arming=true;
      this.portraitRequest=(this.portraitRequest||0)+1;
      try{if(!await this._mountStageForClip(clip,true))return cancel();}
      finally{this._arming=false;}
      if(!this.active||this.view!=='confirm'||this.selectedClip!==clip||this.machine.restSession!==session||
         this.machine.hidden||this.machine.hostPaused||this._pendingSpeed||!this.confirmedEquipment||!this._fitsNow(clip))return cancel();
    }
    if(this.playFence){
      const graphics=this._contextGeneration;
      const approved=await this._waitStart(clip,replay);
      this._armAt=null;
      if(!approved)return false;
      if(!this.active||this.view!==(replay?'player':'confirm')||this.machine.hidden||this.machine.hostPaused||this.interrupted||this.selectedClip!==clip||
          (graphics!==this._contextGeneration&&!this.textOnly)||
          (this.series?.automatic&&(!this.series.flow||(typeof document!=='undefined'&&(document.hidden||!document.hasFocus()))))){
        this.send('coach','skip',String(this.machine.restSession));return false;
      }
    }
    this._armAt=null;
    const res = this.machine.startClip(clip, {
      speedPct: this.pace(clip),
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
    if (!res.ok) {
      if(this.playFence)this.send('coach','skip',String(this.machine.restSession));
      this._renderView();
      return false;
    }

    // Remember non-equipment preference locally (never auto-plays!)
    if (!clip.requiresPerSessionConfirm && !clip.prototypeOnly) {
      this.lastClipId = clip.clipId;
      this._savePref();
    }

    const first = this.hasLocalCoach && !this.confirmedIds.has(clip.clipId);
    if(!this.playFence)this.send('coach', 'start', String(this.machine.restSession), clip.clipId, ...(first ? [String(SAFETY_VERSION)] : []));
    this.spokenPhase='';
    this.lastCue='';
    this._spokenUntil=0;
    this._lastToneFrame=-1;
    this.inspection=0;
    this.sideBeats=buildGuide(clip,{voiceStyle:'sides',speedPct:this.machine.speedPct});
    this.cheerId='';
    this.skipped=false;
    this._finishRequested=false;
    this._pausedSince=0;
    if(this.series){this.series.automatic=false;this.series.acted=false;this.series.waiting=false;}
    this.library.resetResponse();
    this.view = 'player';
    this._prepareGuide(true);
    this._renderView();

    if (this.active && this.view==='player' && this.selectedClip===clip) {
      this._startLoop();
    }
    return true;
  }

  async _mountStageForClip(clip,preparing=false) {
    if (!this.canvas && !this.stage) {
      this._activateStaticFallback('无可用画布，已切换静态分解图文。', 'webgl');
      return false;
    }

    clearTimeout(this._loadWatchdog);
    let timedOut = false;
    const session=this.machine.restSession;
    const current=()=>this.active && this.machine.restSession===session && !this.machine.hidden &&
      this.view===(preparing?'confirm':'player') && this.selectedClip===clip && !this.staticFallback && !this.textOnly;
    const watchdog=this._loadWatchdog = setTimeout(() => {
      timedOut = true;
      if (!this.stage && current() && this._loadWatchdog===watchdog) {
        this._activateStaticFallback('三维示范加载超过 3 秒，已自动切换静态分解图文，不影响休息计时。', 'timeout');
      }
    }, LOAD_FALLBACK_TIMEOUT_MS);

    try {
      const mod = this.stage?null:await import('./coachrig.js');
      if (timedOut || this._loadWatchdog!==watchdog || !current())return false;
      // Unhide canvasWrap BEFORE creating CoachStage so clientWidth/clientHeight are real non-zero dimensions!
      if (this.canvasWrap) this.canvasWrap.hidden = false;
      if(!this.stage)this._createStage(mod);
      this.stage.camera.clearViewOffset();
      this.stage.rig.setLook(this.look, this.travelerStyle);
      this.stage.setCameraPreset(clip.cameraPreset);
      this.stage.rig.resetContactMetrics();
      this.stage.resize();
      if(preparing)this.stage.renderSample(sampleClipAt(clip,0,{mirrored:this.mirrored}),{soft:this.soft});
      return true;
    } catch (_) {
      if(!timedOut && this._loadWatchdog===watchdog && current())
        this._activateStaticFallback('当前设备暂无法使用 WebGL 渲染，已切回静态图文提示，休息计时不受影响。', 'webgl');
      return false;
    } finally {
      clearTimeout(watchdog);
      if(this._loadWatchdog===watchdog)this._loadWatchdog=0;
    }
  }

  _activateStaticFallback(message, failCode = 'webgl') {
    this.staticFallback = true;
    this.staticReason = message || COACH_SAFETY_NOTICE.staticFallbackNotice;
    this.machine.lastNotice = this.staticReason;
    if (this.stage) {
      this.stage.dispose();
      this.stage = null;
    }
    if (this.canvasWrap) this.canvasWrap.hidden = true;
    this._syncTopButtons();
    this._renderView();
    if (failCode === 'webgl' || failCode === 'rig' || failCode === 'timeout') {
      this.send('coach', 'fail', String(this.machine.restSession), failCode);
    }
  }

  // 字幕模式只在这次休息中生效。保留语音选择和提示音开关，不触碰系统音量。
  toggleReading(){
    if(!this.active||this.machine.mode==='expired'||this._arming)return;
    this.textOnly=!this.textOnly;
    if(this.textOnly){
      this.audio.flush();
      if(this.voiceAvailable)this.send('coach','say',String(this.machine.restSession),'quiet');
    }
    this._prepareGuide();
    this._syncTopButtons();
    if(this.view==='player'){
      this._renderView();
      if(!this.textOnly&&!this.staticFallback){
        const current=this.selectedClip;
        this._mountStageForClip(current).then(ok=>{
          if(ok&&this.active&&this.view==='player'&&this.selectedClip===current&&!this.textOnly)this._renderCurrentFrame();
        });
      }
    }
    else if(this.view==='confirm')this._renderView();
    else this.library?.refreshGuidePreview();
  }
  toggleLarge(){
    if(!this.active||this.view!=='player')return;
    this.largeText=!this.largeText;
    if(this.smartRest)this.send('coach','large',String(this.machine.restSession),this.largeText?'1':'0');
    this._syncTopButtons();
  }
  toggleAudio() {
    if(this.textOnly)return;
    if(this.voiceStyle==='visual'||this.voiceStyle==='sides')return;
    // 主动关闭提示音同时关闭风声。暂停或切到后台只挂起，回来后仍遵从开关。
    if(!this.audio.muted)this.audio.setAmbience(false);
    this.audio.setMuted(!this.audio.muted);
    this._syncTopButtons();
    this._savePref();
  }

  toggleMirror() {
    this.mirrored = !this.mirrored;
    this._syncTopButtons();
    this._savePref();
    if (this.view === 'player' && this.selectedClip) {
      this._prepareGuide();
      this._renderCurrentFrame();
    } else this._drawPortrait();
  }

  toggleStaticMode() {
    if(this._gpuLost||this._arming)return;
    this.staticFallback = !this.staticFallback;
    this.staticReason = this.staticFallback ? '已切换为静帧分解模式，可随时暂停或切回三维。' : '';
    if (this.canvasWrap) this.canvasWrap.hidden = this.staticFallback;
    this._syncTopButtons();
    if (!this.staticFallback && this.view === 'player' && this.selectedClip) {
      const current=this.selectedClip;
      this._mountStageForClip(current).then(ok => {
        if(ok&&this.active&&this.view==='player'&&this.selectedClip===current&&!this.machine.hidden)this._renderCurrentFrame();
      });
    }
    this._renderView();
  }

  togglePauseClip(thisSetOnly=false) {
    if(this._pendingPlay)return;
    if (this.machine.mode === 'play') {
      if(this.series)this.series.flow=false;
      this.machine.pauseClip();
      this._stopLoop();
      this.audio.flush();
      this.send('coach', 'pause', String(this.machine.restSession));
      this._renderView();
    } else if (this.machine.mode === 'paused') {
      if(this.interrupted||this.machine.hostPaused||this.machine.hidden)return;
      if(this.series&&!thisSetOnly&&!this._canFinishSequence()){
        this.machine.lastNotice=L('余时不足以继续全部课程。可仅继续本组或结束。','Not enough time for the routine. Finish this set only or end.');
        this._renderView();return;
      }
      const res = this.machine.resumeClip();
      if (res.ok) {
        this._pausedSince=0;
        if(thisSetOnly&&this.series){
          this.playlist=this.playlist.slice(0,this.planIndex+1);this.series.flow=false;
          this._prepareGuide(false);
        }
        this.send('coach', 'resume', String(this.machine.restSession),...(thisSetOnly&&this.series?['only']:[]));
        this._startLoop();
      } else {
        this.audio.flush();
        this._stopLoop();
        if (this.machine.mode === 'plain'){this.send('coach','skip',String(this.machine.restSession));this.view = 'selector';}
      }
      this._renderView();
    }
  }

  skipClip() {
    if(this.view!=='player'||this._pendingPlay||this.interrupted)return;
    this._awaitingNext=!!this.playlist?.[this.planIndex+1];
    if(this.selectedClip)this.library.record(this.selectedClip.clipId,'skipped');
    this.skipped=true;this.machine.skip();
    this.audio.flush();
    this._stopLoop();
    this._closeStep(true);
    this.send('coach', 'skip', String(this.machine.restSession));
    this.view = 'finished';
    this._renderView();
  }

  stopToPlain() {
    this.machine.exit();
    this.audio.flush();
    this._stopLoop();
    this.send('coach', 'stop', String(this.machine.restSession));
    this.deactivate();
    this.onReturnPlain?.();
  }

  requestPlain() {
    this.machine.exit();
    this.audio.flush();
    this._stopLoop();
    this.send('coach', 'plain', String(this.machine.restSession));
    this.deactivate();
    this.onReturnPlain?.();
  }

  requestWalk() {
    if(this.standalone)return this.requestPlain();
    this.machine.exit();
    this.audio.flush();
    this._stopLoop();
    this.send('coach', 'walk', String(this.machine.restSession));
    this.deactivate();
    this.onSwitchToWalk?.();
  }

  _savePref() {
    const muteBit = this.audio.muted ? '1' : '0';
    const mirrorBit = this.mirrored ? '1' : '0';
    const clipId = /^[a-z0-9-]{0,32}$/.test(this.lastClipId) ? this.lastClipId : '';
    this.send('coach', 'pref', muteBit, mirrorBit, clipId);
  }

  _syncAmbience(){
    const audible=this.active&&this.view==='player'&&!this.interrupted&&!this.machine.hidden&&
      !this.machine.hostPaused&&this.machine.mode==='play'&&!this.textOnly&&
      this.voiceStyle!=='visual'&&this.voiceStyle!=='sides';
    this.audio.setAmbience(this.audio.ambienceOn,audible);
    return audible;
  }
  _startLoop() {
    if (this._raf || !this.active || this.machine.mode!=='play'||this.machine.hidden) return;
    this._syncAmbience();
    if (typeof requestAnimationFrame !== 'function') return;
    this._lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = now => {
      this._raf = 0;
      if (!this.active || this.machine.mode!=='play' || this.machine.hidden || this.machine.hostPaused) return;
      const dt = Math.max(0, now - this._lastFrameMs);
      if(dt<1000/64){
        this._raf=requestAnimationFrame(tick);
        return;
      }
      this._lastFrameMs = now;

      this._updateClockDigits(now);

      if (this.view === 'player' && this.selectedClip) {
        const finished = this.machine.tickFrame(dt);
        this._renderCurrentFrame();
        if (finished) {
          this._awaitingNext=!!this.playlist?.[this.planIndex+1];
          if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
          this._closeStep(false);
          this.send('coach','done',String(this.machine.restSession),this.selectedClip.clipId);
          this.library.record(this.selectedClip.clipId,'played');
          this.audio.flush();
          if(!this.textOnly&&this.voiceStyle!=='visual')this.audio.finishChime();
          this.view = 'finished';
          this._renderView();
          return;
        }
        if (this.machine.mode === 'play' && !this.machine.hidden) {
          this._raf = requestAnimationFrame(tick);
        }
      }
    };
    this._raf = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this._raf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._raf);
    }
    this._raf = 0;
  }

  setGuideMode(mode){
    if(!this.voiceAvailable||!['settings','mute','visual','sides','no-count'].includes(mode))return;
    this.voiceStyle=mode;
    this.voiceOn=mode!=='visual'&&mode!=='mute';
    this.send('coach','style',String(this.machine.restSession),mode);
    this.audio.flush();
    this._prepareGuide();
    this._syncTopButtons();
    this.library?.refreshGuidePreview();
    if(this.view==='player' && this.selectedClip)this._renderCurrentFrame();
  }

  // 预览与播放共用同一份速度、换边、语言和偏移设置。预览不启动播放器，也不派发声音。
  _guideOptions(speedPct,nextClip=null){
    const step=this.series?.steps?.[this.planIndex];
    const repeat=step&&step.n>1&&this.series.outcomes.slice(this.planIndex-step.n+1,this.planIndex)
      .filter(v=>v==='played').length===step.n-1?step:null;
    return {
      speedPct,repeat,mirrored:this.mirrored,english:this.speechEnglish,
      cueMs:this.cueMs,offsetMs:this.cueOffsetMs,density:this.density,voiceStyle:this.voiceStyle,
      technique:this.guideTechnique,announceForms:this.announceForms!==false,counts:this.guideCounts,
      announceNext:this.guideNext&&!(this.smartRest&&this.series),nextClip
    };
  }
  previewGuide(clip){
    if(this.textOnly || !this.voiceOn || !clip || !this.library?.allow.has(clip.clipId))return [];
    const pct=demoSpeed(clip,this.previewPct);
    return buildGuide(clip,this._guideOptions(pct)).map(event=>({
      sec:Math.round(realDurationBetween(clip,0,event.at*1000,pct)/100)/10,
      text:COACH_LINES[event.id][english()?1:0]
    }));
  }

  _warmGuide(track,preparing=false){
    if(!this.canWarm||!this.voiceOn||this.textOnly||!this.active||this.interrupted||
       !track?.next||track.warmedCursor===track.cursor||(!preparing&&this.machine.mode!=='play')||this.machine.hidden)return;
    // 仅随拍点推进报送后续三个内置编号。不发送文案，预热也不改变播放头或总时间。
    track.warmedCursor=track.cursor;
    const ids=[...new Set(track.events.slice(track.cursor,track.cursor+3).map(x=>x.id))];
    this.send('coach','warm',String(this.machine.restSession),track.clip.clipId,...ids);
  }

  _prepareGuide(first=false){
    const clip=this.selectedClip;
    const old=this.guideTrack;
    this.guideTrack=null;
    if(!clip || this.view!=='player')return;
    const ms=this.machine.playheadMs;
    if(first||!this._playedSlots)this._playedSlots=new Set();
    if(this.voiceAvailable && (this.guideTechnique || this.guideCounts || this.guideNext || this.voiceStyle==='sides')){
      const nextClip=this.playlist?.[this.planIndex+1];
      const track=new GuideTrack(clip,this._guideOptions(this.machine.speedPct,nextClip?getClipById(nextClip):null),first?-1:ms);
      if(track.events.length){
        this.guideTrack=track;
        this._warmGuide(track);
      }
    }
    // 同一动作里临时变速或切换镜像，只调整后面的口令，不重新念当前这条。
    if(!first && old){
      const track=this.guideTrack;
      const previous=track?.events[track.cursor-1];
      if(previous && previous.start===old.current?.start && previous.id===old.current?.id){
        track.current=previous;
        const stop=track.next?.start??track.end;
        track.captionUntil=Math.min(stop,old.captionUntil);
        track.busyUntil=Math.min(stop,old.busyUntil);
      }else if(old.busyUntil>ms && old.current){
        this.send('coach','say',String(this.machine.restSession),'quiet');
      }
    }
  }

  _renderVoice(clip,tSec){
    const m=this.machine, track=this.guideTrack, ms=m.playheadMs, speed=m.speedPct/100;
    const speaking=this.voiceOn&&!this.textOnly;
    const remaining=m.getDisplayRemainingMs(performance.now());
    const live=this.active && this.view==='player' && m.mode==='play' && !m.hostPaused && !m.hidden && remaining>0;
    if(!live && track)track.pending=null;
    if(live){
      const finalSet=this.playlist?.length>1 && this.planIndex===this.playlist.length-1;
      const active=tSec-clip.prepSec;
      const phase=active<0?(finalSet?'last':'ready'):active>=clip.activeSec?'close':
        clip.activeSec>=80 && active>=clip.activeSec*.86?'near':active>=clip.activeSec*.5?'middle':
        finalSet?'last':'begin';
      const changed=phase!==this.spokenPhase;
      if(changed){
        this.spokenPhase=phase;
        const id=phase==='middle'?['praise','go','breathe','steady'][this.cheerIndex++%4]:phase;
        this.cheerId=CHEERS[id]?id:'';
        this.cheerUntil=sourceOffset(clip,ms,5000,m.speedPct)/1000;
      }
      const cue=finalSet&&!this.encourageOn&&phase==='last'?(active<0?'ready':'begin'):this.cheerId||phase;
      const allowed=this.voiceStyle!=='sides' && this.density!==1 && !(cue==='close'&&this._repeatBand())&&
        (this.encourageOn || ['ready','begin','close'].includes(cue));
      const session=String(m.restSession);
      const line=cue==='ready'?(clip.clipId==='tai-chi-24'?'taiji':clip.clipId.startsWith('standing-pole')?'still':cue):cue;
      const cost=this.cueMs?.[line]?this.cueMs[line]+250:
        ({ready:4700,taiji:6250,still:3750,begin:4400,close:3000,last:2750,go:2400,steady:3700})[line]||3200;
      if(!track){
        if(speaking && cue!==this.lastCue && allowed){
          this.lastCue=cue;
          if(ms>=(this._spokenUntil||0) && cost<=remaining && realDurationBetween(clip,ms,m.clipDurationMs,m.speedPct)>=cost){
            this._spokenUntil=sourceOffset(clip,ms,cost,m.speedPct);
            this.send('coach','say',session,clip.clipId,cue);
          }
        }
      }else{
        // 停留、暂停或变速之后若余时不够下一项，不再预告无法开始的动作。
        let enoughTime=true;
        if(track.nextClip&&track.next?.kind==='next'){
          const duration=realDurationBetween(clip,ms,m.clipDurationMs,m.speedPct);
          const left=remaining-duration;
          const gap=this._nextGapMs();
          enoughTime=this.library?.enabled
            ? checkPlan(this.playlist.slice(this.planIndex+1),{...this.library.context(),continuing:true,series:this.series?.course.rest,ms:left-gap,spentMs:this.budgetSpent()+duration+gap}).ok
            : left>=(clipSeconds(track.nextClip,this.pace(track.nextClip))+19)*1000;
        }
        const due=track.step(ms,speed,this.speechEnglish,enoughTime);
        this._warmGuide(track);
        if(cue!==this.lastCue){
          this.lastCue=cue;
          const intro=cue==='ready'||cue==='begin';
          const useful=allowed && speaking && !(intro&&this.guideTechnique) &&
            !(cue==='close' && (track.guidedExit || (track.nextClip && this.guideNext && enoughTime)));
          track.pending=useful?{id:cue,cost,expiry:Math.min(track.end,sourceOffset(clip,ms,(intro?400:cue==='last'?4500:3500),m.speedPct))}:null;
        }
        if(due && speaking && !this._playedSlots.has(due.slot)){
          this._playedSlots.add(due.slot);
          this.send('coach','guide',session,clip.clipId,due.id,String(due.start),String(due.until),
            String(Math.floor(ms)),String(Math.min(18000,Math.max(350,realDurationBetween(clip,ms,due.until,m.speedPct)-180))),String(due.anchor));
        }else if(speaking){
          const phrase=track.takePhrase(ms,speed);
          if(phrase)this.send('coach','say',session,clip.clipId,phrase);
        }
      }
    }
    if(!this._cheer)return;
    // 设备偏移只用于出声；换边文字仍与实际动作对齐。
    const current=(live||m.mode==='paused'&&!m.hidden&&!this.interrupted)&&track?.label(ms);
    const text=current?COACH_LINES[current.id]:live&&this.encourageOn&&this.cheerId&&tSec<this.cheerUntil?CHEERS[this.cheerId]:null;
    const spokenEnglish=speaking?this.speechEnglish:english();
    const label=text?.[spokenEnglish?1:0]||'';
    if(this._cheer.textContent!==label){
      this._cheer.lang=spokenEnglish?'en':'zh-CN';
      this._cheer.classList.toggle('guideLine',!!current);
      this._cheer.textContent=label;
    }
  }

  _renderCurrentFrame() {
    const clip = this.selectedClip;
    if (!clip || this.machine.hidden) return;
    const tSec = this.machine.playheadMs / 1000;
    const sample = sampleClipAt(clip, tSec, { mirrored: this.mirrored });
    this._lastSample = sample;
    if(this.playMeter)this.playMeter.value=sample.progress;

    if (!this.staticFallback && !this.textOnly && this.stage) {
      const wasHidden = this.canvasWrap && this.canvasWrap.hidden;
      if (this.canvasWrap) this.canvasWrap.hidden = false;
      if (wasHidden) this.stage.resize();
      const itemInfo = entry(clip.clipId);
      this.stage.renderSample(sample, { soft: this.soft,detail:this._motionDetail, hideInset:!this._motionDetail,
        inspection:this.inspection,playing:this.machine.mode==='play',focusParts:itemInfo?.parts });
    } else if (this.canvasWrap) {
      this.canvasWrap.hidden = true;
    }

    // Update live captions & audio cue (only while actively playing!)
    const cueIndex=sample.cueFrameIndex??sample.keyframeIndex;
    const repeated=sample.phase==='exit'&&this._repeatBand();
    const text=repeated?L('缓慢卸力，保持就位','Release tension gently. Stay in position.'):caption(sample,clip.keyframes[cueIndex]);
    if (this._captionMainEl && this._captionMainEl.textContent!==text) this._captionMainEl.textContent = text;
    const detail=repeated?L('如需重设弹力带，请取消连播。','Cancel auto-start if you need to reset the band.'):tx(sample.subCaption || clip.safeStopHints).replace(
      /(?:接下来|准备)自由休息/,s=>sample.phase==='exit'&&this.playlist?.[this.planIndex+1]?'可以随时休息':s);
    if (this._captionSubEl && this._captionSubEl.textContent!==detail) this._captionSubEl.textContent=detail;
    if (this._phaseTagEl) {
      const pLabel = sample.phase === 'prep' ? '准备就位' : sample.phase === 'exit' ? '慢慢收势' : '舒适示范';
      const left=realDurationBetween(clip,this.machine.playheadMs,this.machine.clipDurationMs,this.machine.speedPct);
      const secLeft=Math.max(0,Math.ceil(left/1000));
      const label=tx(pLabel)+(this._moveTimerEl?'':' · '+secLeft+'s');
      if(this.smartRest&&!this.standalone&&left>0&&left<=8000&&!this._finishRequested&&
         this.machine.mode==='play'&&this.machine.getDisplayRemainingMs(performance.now())<=left+300){
        this._finishRequested=true;
        this.send('coach','finish',String(this.machine.restSession),String(Math.floor(this.machine.playheadMs)));
      }
      if(this._phaseTagEl.textContent!==label)this._phaseTagEl.textContent=label;
      if(this._moveTimerEl){
        const tText=secLeft+'s';
        if(this._moveTimerEl.textContent!==tText)this._moveTimerEl.textContent=tText;
      }
      if(this.machine.mode==='play'&&secLeft>0&&secLeft<=3&&sample.phase==='exit'&&this._lastExitTick!==secLeft){
        this._lastExitTick=secLeft;
        if(!this.textOnly&&this.voiceStyle!=='visual')this.audio.countdownTick(secLeft);
      }
    }
    if(this._breathRow){
      let bState='rest',bText=L('自然呼吸','Breathe easily');
      if(this.machine.mode==='play'&&sample.phase==='active'&&!this.soft){
        bState=breathPhase(sample,this.machine.speedPct);
        if(bState!=='rest')bText=bState==='inhale'?L('轻吸气','Inhale gently'):L('缓呼气','Exhale gently');
        if(bState!=='rest'&&this._lastBreathState&&this._lastBreathState!==bState&&!this.textOnly&&!this.voiceOn&&this.voiceStyle!=='visual'){
          this.audio.breathCue(bState==='inhale');
        }
        this._lastBreathState=bState;
      }else{this._lastBreathState='';}
      if(this._breathRow.dataset.breath!==bState)this._breathRow.dataset.breath=bState;
      if(this._breathLabel&&this._breathLabel.textContent!==bText)this._breathLabel.textContent=bText;
    }
    if (this._sideTagEl) {
      const side=!this.textOnly&&!this.inspection?tx(sample.side.screenHint):sample.side.userSide==='left'?L('你的左侧','Your left'):
        sample.side.userSide==='right'?L('你的右侧','Your right'):L('按自身方向','Your own side');
      if(this._sideTagEl.textContent!==side)this._sideTagEl.textContent=side;
    }
    if (this._nextEl) {
      let nextLabel = nextPrompt(sample,clip);
      const upcoming=this.sideBeats?.find(e=>e.at>tSec);
      if(upcoming && this.machine.mode==='play'){
        const wait=Math.ceil(realDurationBetween(clip,tSec*1000,upcoming.at*1000,this.machine.speedPct)/1000);
        if(wait<=2){
          const left=upcoming.id==='coach-left';
          nextLabel=L(wait+' 秒后 · '+(left?'你的左侧':'你的右侧'),(left?'Your left':'Your right')+' in '+wait+' s');
        }
      }
      if(this._nextEl.textContent!==nextLabel)this._nextEl.textContent=nextLabel;
      if(this._largeNext&&this._largeNext.textContent!==nextLabel)this._largeNext.textContent=nextLabel;
    }
    if (this._stepCards?.length && this._currentCard!==this._stepCards[cueIndex]) {
      this._currentCard?.classList.remove('active');
      this._currentCard=this._stepCards[cueIndex];
      this._currentCard?.classList.add('active');
    }

    if (this.machine.mode === 'play' && sample.audioCue && this._lastToneFrame!==cueIndex) {
      const frame=clip.keyframes[cueIndex];
      this._lastToneFrame=cueIndex;
      const track=this.guideTrack,ms=this.machine.playheadMs;
      const voiced=this.voiceOn&&track&&(ms<track.busyUntil ||
        track.next&&realDurationBetween(clip,ms,track.next.start,this.machine.speedPct)<=340);
        if(!this.textOnly && !voiced && frame.beat!==false && this.voiceStyle!=='visual'&&this.voiceStyle!=='sides')
        this.audio.cue(`${clip.clipId}:${cueIndex}`,sample.audioCue,sample.side);
    }
    this._renderVoice(clip,tSec);
  }

  _refreshSpeed(){
    if(this.view==='player'){
      const sel=this.bottomBar?.querySelector('.paceSelect');
      if(sel){
        sel.value=String(this.machine.speedPct);
        sel.disabled=this.interrupted||this.selectedClip?.clipId?.startsWith('standing-pole')||this.selectedClip?.clipId==='baduanjin-full';
      }
      if(this.noticeBar){
        this.noticeBar.textContent=tx(this.machine.lastNotice);
        this.noticeBar.hidden=!this.machine.lastNotice;
      }
      this._renderCurrentFrame();
      return;
    }
    this._renderView();
    this.centerEl?.querySelector('.paceSelect')?.focus({preventScroll:true});
  }

  _paceControl(parent,clip=null){
    if(!this.hasLocalCoach)return;
    const wrap=el('label','coachPace',null,parent);
    const fixed=clip?.clipId?.startsWith('standing-pole')||clip?.clipId==='baduanjin-full';
    const individual=!!clip&&this.playFence&&!fixed;
    el('span','',fixed?L('原速','Real time'):individual?L('本项速度','This demo'):L('跟练速度','Practice'),wrap);
    const select=el('select','paceSelect',null,wrap);
    select.setAttribute('aria-label',L('跟练速度','Practice pace'));
    if(individual){
      const pct=speedLabel(demoSpeed(clip,this.speedPct));
      const reset=el('option','',L('随默认 ','Default ')+pct,select);reset.value='0';
    }
    for(const pct of DEMO_SPEEDS){
      if(demoSpeed(clip,pct)!==pct)continue;
      const label=speedLabel(pct);
      const option=el('option','',label,select);
      option.value=String(pct);
    }
    select.disabled=fixed||this._pendingSpeed||this.interrupted;
    select.value=String(this.pace(clip));
    select.title=fixed?L('站桩保持原时长','Holds remain at normal speed'):demoSpeed(clip,200)===145?
      L('本项最高 1.45×','Maximum for this demo is 1.45×'):L('仅调整示范节奏，休息倒计时不变','Only the demo changes speed. Break time stays unchanged.');
    if(individual)select.title=L('本机记住此动作的速度，选择“随默认”清除。','Remember for this demo on this device. Choose Default to clear.');
    select.onchange=()=>{
      if(this._pendingSpeed||fixed||this.interrupted)return;
      const pct=Number(select.value);
      if(individual){
        select.disabled=this.saveRate(clip,pct);return;
      }
      if(!DEMO_SPEEDS.includes(pct))return;
      this._pendingSpeed=true;
      select.disabled=true;
      this.send('coach','speed',String(this.machine.restSession),String(pct),
        ...(this.view==='player'?[String(Math.floor(this.machine.playheadMs))]:[]));
    };
    return wrap;
  }

  _safetyControl(card){
    if(!this.hasLocalCoach)return;
    const memory=el('details','coachMemory',null,card);
    el('summary','',L('安全提示 · 已确认 '+this.confirmedIds.size+' 项','Safety checks · '+this.confirmedIds.size+' confirmed'),memory);
    el('p','',this.localSaved?'首次开始时记住这项提示。每次仍请检查场地和器械，按身体情况决定是否跟练。':'本机保存不可用，本次选择仅临时保留。',memory);
    const options=el('div','memoryGrid',null,memory);
    for(const id of this.confirmedIds){
      const clip=getClipById(id);
      if(!clip||!this.library.allow.has(id))continue;
      const link=el('button','reviewLesson',lessonName(entry(id)),options);
      link.type='button';
      link.onclick=()=>{this.playlist=null;this.selectClip(id,true);};
    }
    if(!this.confirmedIds.size)return;
    const reset=el('button','forgetLessons','清除安全确认记录',memory);
    reset.type='button';
    reset.onclick=()=>{
      if(reset.dataset.sure!=='yes'){
        reset.dataset.sure='yes';reset.textContent=tx('确定清除全部确认记录');return;
      }
      this._pendingForget=true;reset.disabled=true;
      this.send('coach','forget',String(this.machine.restSession));
    };
  }

  _syncTopButtons() {
    if (!this._mounted) return;
    const player=this.view==='player';
    this.layer.classList.toggle('coachPlaying',player);
    this.layer.classList.toggle('onlyText',player&&this.textOnly);
    this.layer.classList.toggle('largeText',player&&this.largeText);
    this.btnRead.textContent=this.textOnly?L('退出纯字幕','Exit text mode'):L('纯字幕','Text only');
    this.btnRead.title=L('C · 本次跟练只显示文字，关闭口令和节拍','C · Text only without voice or beats for this break');
    this.btnRead.setAttribute('aria-pressed',String(this.textOnly));
    this.btnRead.hidden=this.view==='expired'||this.quiet;
    this.btnLarge.hidden=!player;
    this.btnLarge.textContent=L('大字','Large');
    this.btnLarge.title=L('L · 放大字幕与方向提示','L · Enlarge captions and directions');
    this.btnLarge.setAttribute('aria-pressed',String(this.largeText));
    this.btnVoice.disabled=this.textOnly;
    this.btnStatic.disabled=this.textOnly||!!this._gpuLost;
    this.btnVoice.hidden=!this.voiceAvailable||this.textOnly;
    if(this.btnVoice.dataset.language!==(english()?'en':'zh')){
      this.btnVoice.dataset.language=english()?'en':'zh';
      this.btnVoice.setAttribute('aria-label',L('本次休息的跟练声音','Audio for this break'));
      this.btnVoice.replaceChildren();
      for(const [key,cn,us] of [['settings','按语音设置','As set'],['no-count','不报数','No counting'],['sides','只听换边','Sides only'],['mute','语音关','Voice off'],['visual','只看动作','Visual only']]){
        const opt=el('option','',L(cn,us),this.btnVoice);opt.value=key;
      }
    }
    this.btnVoice.value=this.voiceStyle||'settings';
    const kinds=[this.guideTechnique?'要领与换边':'',this.guideCounts?'动作计数':'',this.guideNext?'下项预告':''].filter(Boolean).map(tx);
    this.btnVoice.title=(kinds.length?kinds.join(L('、',', '))+L('。','. '):'')+L('只调整本次语音。可在休息设置中更改口令与声音。','This session only. Change cues and voices in Break settings.');
    if(this._cheer)this._cheer.setAttribute('aria-live',this.voiceOn&&!this.textOnly?'off':'polite');
    const forceQuiet=this.textOnly||this.voiceStyle==='visual'||this.voiceStyle==='sides';
    this.btnAudio.disabled=forceQuiet;
    const onAudio = !this.audio.muted&&!forceQuiet;
    this.btnAudio.textContent = tx(onAudio ? '提示音：开' : '提示音：关');
    this.btnAudio.setAttribute('aria-pressed', String(onAudio));
    if (this.btnAmbience) {
      const audible=this._syncAmbience();
      this.btnAmbience.disabled=forceQuiet;
      const onAmb=this.audio.ambienceOn&&!this.audio.muted&&!forceQuiet;
      this.btnAmbience.textContent = onAmb&&!audible?L('风声 · 待播放','Wind · Ready'):
        L(onAmb ? '背景风声：开' : '背景风声：关', onAmb ? 'Wind: On' : 'Wind: Off');
      this.btnAmbience.setAttribute('aria-pressed', String(onAmb));
    }

    this.btnMirror.textContent = tx(this.mirrored ? '镜像：开' : '镜像：关');
    this.btnMirror.setAttribute('aria-pressed', String(this.mirrored));

    this.btnStatic.textContent = tx(this.staticFallback ? '静帧分解：开' : '静帧分解');
    this.btnWalk.textContent=tx('漫步');
    this.btnWalk.hidden=!!this.standalone;
    this.btnPlainTop.textContent=this.standalone?L('结束训练','End training'):tx('只休息');
    this.btnStatic.setAttribute('aria-pressed', String(this.staticFallback));
  }

  _updateClockDigits(nowMs = undefined) {
    if (!this._mounted) return;
    const now = nowMs !== undefined ? nowMs : (typeof performance !== 'undefined' ? performance.now() : 0);
    const dispMs = this.machine.getDisplayRemainingMs(now);
    const digits=formatClockMs(dispMs);
    const label=this.standalone?(this.machine.waiting?L('训练上限','Time limit'):L('训练剩余','Training left')):
      tx(this.machine.mode==='expired'?'休息已到点':this.machine.hostPaused?'休息已暂停':
        this.machine.mode==='paused'?'休息仍在计时':'休息剩余');
    if(this.clockDigits.textContent!==digits)this.clockDigits.textContent=digits;
    if(this.clockLabel.textContent!==label)this.clockLabel.textContent=label;
  }

  _renderView() {
    if(this.formStudy&&this.view!=='selector')this.formStudy.close(false);
    if(this.view==='selector')this.series=null;
    if(this._awaitingNext&&this.view==='selector'){
      this._awaitingNext=false;
      if(this.playFence)this.send('coach','endset',String(this.machine.restSession));
    }
    if (!this._mounted) return;
    this._syncTopButtons();
    this._updateClockDigits();

    const resting = this.view === 'selector';
    this._planRefresh=null;
    this.layer.classList.toggle('restScene', resting && (!this._hasAnyPlayableContent()||this.quiet));
    this.layer.classList.toggle('activeDemo', this.view === 'player' && !this.staticFallback&&!this.textOnly);
    this.layer.classList.toggle('brocade',this.selectedClip?.cameraPreset==='brocade'&&this.view==='player');
    if(!resting||!this.library?.enabled||this.quiet||!this._hasAnyPlayableContent()||this.library.page!=='home')this._drawPortrait();
    this.layer.classList.toggle('quietClock', resting && this.quiet);
    this.quietButton.hidden = !resting||this.standalone;
    this.quietButton.textContent = tx(this.quiet ? '查看提示' : '安静计时');
    this.quietButton.setAttribute('aria-pressed',String(!!this.quiet));
    for(const btn of [this.btnMirror,this.btnAudio,this.btnAmbience,this.btnStatic])if(btn)btn.hidden=resting||this.textOnly;
    const notice = this.view==='finished'&&!this.interrupted?'':this.standalone&&this.machine.mode==='paused'&&!this.interrupted&&!this.machine.lastNotice?.includes('余时不足')?
      L('示范暂停 · 独立训练仍在计时','Demo paused · Training timer continues'):
      this.machine.lastNotice || (resting||this.textOnly||this.view==='finished' ? '' : this.staticReason);
    this.noticeBar.hidden = !notice;
    this.noticeBar.textContent = tx(notice || '');

    this.centerEl.textContent = '';
    this.centerEl.classList.remove('stageTop');
    this.bottomBar.textContent = '';
    this._captionMainEl = null;
    this._captionSubEl = null;
    this._cheer = null;
    this._phaseTagEl = null;
    this._sideTagEl = null;
    this._nextEl = null;
    this._intervalUi=null;this._checkReplay=null;this._refreshReport=null;
    this._largeNext=null;
    this._stepCards = [];
    this._currentCard=null;

    if (this.view !== 'player' && this.canvasWrap) {
      this.canvasWrap.hidden = true;
    }

    if (this.view === 'expired') {
      this.bottomBar.hidden = true;
      const card = el('div', 'coachCard');
      card.append(
        el('h1', '', this.standalone?L('本次训练时间已到','Training time is up'):'本次休息时间已到'),
        el('p', '', this.standalone?L('示范已停止。按自己的节奏放松。','Demo stopped. Take a moment to unwind.'):'示范与提示音已立即停止。请按自己的节奏回到工作或再歇片刻。')
      );
      const row = el('div', 'coachControls');
      const backBtn = el('button', 'coachBtn primary', this.standalone?L('结束训练','End training'):'返回休息提醒');
      backBtn.type = 'button';
      backBtn.onclick = () => this.requestPlain();
      row.appendChild(backBtn);
      card.appendChild(row);
      this.centerEl.appendChild(card);
      return;
    }

    if (this.view === 'finished') {
      this.bottomBar.hidden = true;
      const card = el('div', 'coachCard practiceMenu coachFinish');
      card.append(
        el('h1', '', this.skipped?L('已跳过这一项','Demo skipped'):L('本项示范已播完','Demo finished')),
        el('p', '', this.standalone?L('可以结束，也可返回选择其他课程。','End here or choose another routine.'):COACH_SAFETY_NOTICE.plainRestFallback)
      );
      const row = el('div', 'coachControls');
      const plainBtn = el('button', 'coachBtn primary', this.standalone?L('结束训练','End training'):'回到普通休息');
      plainBtn.type = 'button';
      plainBtn.onclick = () => this.requestPlain();
      const walkBtn = el('button', 'coachBtn', '去林间漫步');
      if(this.standalone)walkBtn.hidden=true;
      walkBtn.type = 'button';
      walkBtn.onclick = () => this.requestWalk();
      if(this.series){
        this._renderSeriesFinish(card,row);
      } else if(this.playlist){
        const next=getClipById(this.playlist[this.planIndex+1]);
        el('p','',L('教练计划 · 第 '+(this.planIndex+1)+' / '+this.playlist.length+' 项','Set · '+(this.planIndex+1)+' / '+this.playlist.length),card);
        if(next){
          const proceed=el('button','coachBtn primary',(this.confirmedIds.has(next.clipId)?L('开始下一组 · ','Next · '):L('查看下一项 · ','Review next · '))+lessonName(entry(next.clipId)),row);
          proceed.type='button';
          this._setReview(card,proceed,this.planIndex+1);
          this._timeButton(proceed,next);
          proceed.onclick=()=>{if(proceed.disabled||this._pendingSpeed)return;this.planIndex++;this.machine.lastNotice='';this.selectClip(next.clipId);};
        }
      }
      if(!this.playlist && !this.skipped && this.selectedClip && this.confirmedIds.has(this.selectedClip.clipId)){
        const repeat=el('button','coachBtn','再来一组',row);
        repeat.type='button';
        this._timeButton(repeat,this.selectedClip);
        repeat.onclick=()=>this.selectClip(this.selectedClip.clipId);
      }
      const againBtn = el('button', 'coachBtn', '返回选择页');
      againBtn.type = 'button';
      againBtn.onclick = () => { this.playlist=null; this.machine.lastNotice=''; this.view = 'selector'; this._renderView(); };
      row.append(plainBtn, walkBtn, againBtn);
      if(this.experimentalTraining&&(!this.playlist||this.planIndex===this.playlist.length-1)){
        if(this.smartRest&&this.activityEnabled)this._inlineReport(card);
        const journal=el('button','coachBtn',this.activityEnabled&&!this.smartRest?L('记录实际练习','Log my practice'):L('运动档案…','Exercise journal…'),row);
        journal.type='button';journal.dataset.key='activity-report';
        journal.onclick=()=>this.send('coach','activity',String(this.machine.restSession));
      }
      if(this.library.enabled){
        if(this.selectedClip&&(!this.series||!this.playlist?.[this.planIndex+1]))this.library.askOnce(card,this.selectedClip.clipId);
        const save=el('button','coachBtn',L('☆ 收藏这组','☆ Save this set'),row);
        if(this.series)save.hidden=true;
        save.type='button';
        save.onclick=()=>{
          save.textContent=this.library.commitTemplate(this.playlist||[this.selectedClip.clipId]);
          save.disabled=true;
        };
        const change=el('button','coachBtn',L('换一组','Another set'),row);
        if(this.series)change.hidden=true;
        change.type='button';change.onclick=()=>{
          this.playlist=null;this.machine.lastNotice='';this.view='selector';
          this.library.manual=null;this.library.rotation++;this.library.expanded=true;this.library.view('browse');
        };
      }
      card.appendChild(row);
      this.centerEl.appendChild(card);
      return;
    }

    if (this.view === 'selector') {
      this.bottomBar.hidden = true;
      this._renderSelector();
      return;
    }

    if (this.view === 'confirm' && this.selectedClip) {
      this.bottomBar.hidden = true;
      this._renderConfirm(this.selectedClip);
      return;
    }

    if (this.view === 'player' && this.selectedClip) {
      this.bottomBar.hidden = false;
      this._renderPlayer(this.selectedClip);
    }
  }

  _renderPlan(card){
    const config=this.planConfig;
    const form=el('div','coachPlanForm',null,card);
    const output=el('div','planOutput',null,card);
    let signature='';
    const refresh=(clockOnly=false)=>{
      const plan=buildRestPlan({...config,speedPct:this.speedPct,rates:this.rates,seconds:usableMs(this.library.context())/1000,allow:this.library.allow});
      const key=plan.clips.map(c=>c.clipId).join(',')+'|'+this.machine.hostPaused;
      if(clockOnly&&signature===key)return;
      signature=key;
      const restore=output.contains(document.activeElement)?document.activeElement.dataset.action:'';
      output.replaceChildren();
      const count=plan.clips.length;
      const tip=el('div','planEstimate',count?L(count+' 项 · 共 '+(plan.total+7)+' 秒（含准备和收尾）',count+' demos · '+(plan.total+7)+'s including margins'):L('时间较短，先安静休息','A short break. Rest first.'),output);
      tip.setAttribute('aria-live','polite');
      if(count){
        const route=el('ol','planRoute',null,output);
        for(const [i,clip] of plan.clips.entries()){
          const item=el('li','',null,route);
          el('span','planIndex',String(i+1).padStart(2,'0'),item);
          el('b','',clip.title.replace(/（.*?）/g,''),item);
          el('span','',lessonDuration(clipSeconds(clip,this.pace(clip))),item);
        }
        const text=config.gear!=='none'&&!plan.gearUsed?'按目标与余时改为徒手，可换目标或下一次再试。':
          count>1?'组间预留 12 秒。点下一项再继续，随时可以结束。':'开始前检查环境，不适时随时停下。';
        el('small','lessonNote',text,output);
      }
      const actions=el('div','coachControls spaced',null,output);
      const start=el('button','coachBtn primary',count?(this.machine.hostPaused?'休息已暂停':this.confirmedIds.has(plan.clips[0].clipId)?'开始第一组':'查看第一项'):'只休息',actions);
      start.dataset.action='start';
      start.type='button';start.disabled=(this.interrupted||this.machine.hostPaused)&&!!count;
      start.onclick=()=>{
        if(!count){this.requestPlain();return;}
        if(usableMs(this.library.context())<(plan.total+7)*1000||this.machine.hostPaused||this.interrupted){refresh();return;}
        this.playlist=plan.clips.map(c=>c.clipId);this.planIndex=0;
        this.selectClip(this.playlist[0]);
      };
      const swap=el('button','coachBtn','换一组',actions);swap.type='button';
      swap.onclick=()=>{config.rotation++;refresh();};
      swap.dataset.action='swap';
      if(restore)(restore==='swap'||start.disabled?swap:start).focus({preventScroll:true});
      this._planRefresh=refresh;
    };
    for(const [key,name,choices] of [
      ['goal','这次想做',[['move','全身轻动'],['desk','坐着舒展'],['standing','站着活动'],['upper','肩背活动'],['legs','下肢活动'],['calm',L('太极、八段锦与站桩','Mind & body')]]],
      ['gear','手边器械',[['none','徒手'],['long','长弹力带'],['loop','环形弹力带'],['ring','握力圈']]],
      ['limit','最多几项',[[1,'一项'],[2,'两项'],[3,'三项']]]
    ]){
      const label=el('label','',name,form),select=el('select','',null,label);
      select.dataset.plan=key;
      for(const [value,caption] of choices){const opt=el('option','',caption,select);opt.value=value;}
      select.value=String(config[key]);
      select.onchange=()=>{config[key]=key==='limit'?Number(select.value):select.value;config.rotation=0;refresh();};
    }
    refresh();
    el('small','lessonNote','本机按当前休息余时编排。仅供实验示范，动作未经专业复核。',card);
  }

  _renderSelector() {
    if(this.quiet)return;
    const card = el('div', 'coachCard');
    const unlocked = this._hasAnyPlayableContent();

    if (!unlocked) {
      // Production clinical-review gate (V32): honest notice + safe static gentle rest guidance
      card.append(el('h1', '', '离开屏幕，歇一会儿'),
        el('p', '', '倒计时会继续，到点照常提醒。选一种舒服的方式，或者什么都不做。'));

      const grid = el('div', 'coachGrid');
      for (const item of STATIC_GENTLE_REST_CARDS) {
        const tile = el('div', 'coachTile');
        tile.append(
          el('span', 'coachTag', item.tag),
          el('b', '', item.title),
          el('small', '', item.body)
        );
        grid.appendChild(tile);
      }
      card.appendChild(grid);
      card.appendChild(el('small', 'restFootnote', L('实验跟练默认关闭。请在 F1 → 社区实验室确认后重启。','Demos are off. Opt in via F1 → Community labs and restart.')));
      this.centerEl.appendChild(card);
      return;
    }

    if(this.library.enabled){
      this.library.render(card);
      this.centerEl.appendChild(card);
      return;
    }
    const tab=this.lessonTab||'basic';
    const choices=[['basic','轻活动'],['band','弹力带'],['calm',L('太极 · 八段锦 · 站桩','Mind & body')],['other','器械与力量'],['plan','教练计划']];
    card.classList.add('practiceMenu','lessonShelfCard');
    const head=el('div','coachShelf',null,card);
    if(this.hasLocalCoach)this._safetyControl(head);
    else el('span','lessonKicker',this.experimentalTraining?'森时　/　实验跟练':'森时　/　示范预览',head);
    const library=el('button','reviewLesson',L('新版训练库','New library'),head);
    library.type='button';library.onclick=()=>this.library.toggleLayout();
    this._paceControl(head);
    el('h1','',({basic:'这次想怎么活动？',band:'选择弹力带练习',calm:'一动一静，慢慢来',other:'器械与力量',plan:'为这次休息排个计划'})[tab],card);
    const tabs=el('div','lessonTabs',null,card);
    for(const [id,name] of choices){
      const btn=el('button','coachBtn',name,tabs);btn.type='button';
      btn.setAttribute('aria-pressed',String(id===tab));
      btn.onclick=()=>{
        this.lessonTab=id;this.playlist=null;this.planIndex=0;this.machine.lastNotice='';
        this._renderView();
        this.centerEl.querySelector('.lessonTabs button[aria-pressed="true"]')?.focus({preventScroll:true});
      };
    }
    if(tab==='plan'){
      this._renderPlan(card);
      this.centerEl.appendChild(card);return;
    }
    if(tab==='basic'){
      const filters=el('div','postureOptions',null,card);
      for(const [key,label] of [['seated','坐着舒展'],['standing','站着活动']]){
        const choice=el('button','',label,filters);
        choice.setAttribute('aria-pressed',String(this.posture===key));choice.type='button';
        choice.onclick=()=>{
          this.posture=key;this._renderView();
          this.centerEl.querySelector('.postureOptions [aria-pressed=true]')?.focus({preventScroll:true});
        };
      }
    }else if(this.hasLocalCoach&&tab!=='basic'){
      el('small','paceLimit',tab==='calm'?L('太极与短练最高 1.45× · 八段锦完整次数和站桩保持原速','Tai Chi and short demo up to 1.45× · Fixed full counts and standing hold'):'本组示范最高 1.45×，按舒适节奏跟练。',card);
    }
    const list=el('div','lessonList',null,card);
    for(const clip of COACH_CLIPS){
      if(!this.library.allow.has(clip.clipId))continue;
      const basic=clip.category==='A_seated'||clip.category==='B_standing';
      if((basic?'basic':clip.category==='D_band'?'band':clip.category==='G_calm'?'calm':'other')!==tab)continue;
      if(basic && (clip.category==='A_seated')!==(this.posture==='seated'))continue;
      const tile=el('div','coachTile lessonTile',null,list);
      const btn=el('button','lessonPick',null,tile);
      btn.type='button';
      btn.dataset.clip=clip.clipId;
      const icon=el('span','lessonStamp',({A_seated:'坐姿',B_standing:'站姿',C_wall:'靠墙',D_band:'弹力',E_ring:'握力',F_floor:'垫上',G_calm:clip.forms?'动':'静'})[clip.category]||'舒展',btn);
      icon.setAttribute('aria-hidden','true');
      const main=el('span','lessonText',null,btn);
      el('b','',clip.title.replace(/（.*?）/g,''),main);
      const known=this.confirmedIds.has(clip.clipId);
      const shortHint=LESSON_FOCUS[clip.clipId] || clip.categoryLabel.split('（')[0];
      el('small','',known?shortHint+' · 已确认':shortHint,main);
      el('span','lessonLength',this._tileLabel(clip),btn);
      btn.onclick=()=>this.selectClip(clip.clipId);
    }
    if(tab==='calm'){
      const sheet=el('details','taijiSheet',null,card);
      el('summary','','二十四式顺序　·　约 '+lessonDuration(clipSeconds(getClipById('tai-chi-24'),this.pace(getClipById('tai-chi-24')))),sheet);
      const grid=el('ol','',null,sheet);
      getClipById('tai-chi-24').forms.forEach((f,i)=>el('li','',formName(f,i),grid));
      el('p','','原地缩幅示意，便于记忆次序。转身、移步、蹬脚和独立都已简化。',sheet);
    }
    card.appendChild(el('small','lessonNote','动作未经专业复核。按舒适幅度活动，可随时停止。'));
    this.centerEl.appendChild(card);
    this._syncDurationOptions();
  }

  _inlineReport(card){
    const area=el('section','briefReport',null,card);
    const run=this.courseRunId;
    const title=el('strong','',L('这轮实际练了多少？','How much did you practice?'),area);
    const line=el('div','coachControls',null,area);
    const minutes=el('input','',null,line);
    minutes.type='number';minutes.min='1';minutes.max='1440';minutes.step='1';minutes.inputMode='numeric';
    minutes.placeholder=L('分钟 · 选填','Min · optional');
    minutes.setAttribute('aria-label',L('本人练习分钟数，选填','Your minutes, optional'));
    let edited=false;
    minutes.oninput=()=>{edited=true;};
    const choices={watched:L('仅观看','Watched'),partial:L('练了一部分','Some'),done:L('练完了','All')};
    const summary=el('small','reportDuration','',area);
    const notice=el('small','lessonNote','',area);
    notice.setAttribute('role','status');
    let submitted=false,offeredRetry=false;
    const buttons=Object.entries(choices).map(([key,name])=>{
      const b=el('button','coachBtn',name,line);b.type='button';b.dataset.key='report-'+key;
      b.onclick=()=>{
        if(submitted||!this.readyForReport||this.view!=='finished'||this.interrupted||!this.active||run!==this.courseRunId)return;
        if(key==='done'&&(this._courseSkipped||this.skipped||this.series?.outcomes?.includes('skipped'))){
          this.send('coach','activity',String(this.machine.restSession));return;
        }
        if(key!=='watched'&&!minutes.reportValidity())return;
        submitted=true;this._refreshReport?.();
        this.send('coach','report',String(this.machine.restSession),key,key==='watched'||!minutes.value?'':String(minutes.valueAsNumber));
      };
      return b;
    });
    this._refreshReport=()=>{
      if(this.courseRunId!==run||this.view!=='finished')return;
      const result=this.reportStatus;
      if(result==='retry'&&!offeredRetry){submitted=false;offeredRetry=true;}
      const ms=this._playedMs||0;
      summary.textContent=L('本次示范播放 ','Demo playback ')+formatClockMs(ms)+
        L(' · 不含准备与间歇',' · excludes setup and breaks');
      if(!edited)minutes.value=ms>=30000?String(Math.max(1,Math.round(ms/60000))):'';
      const hadSkip=this._courseSkipped||this.skipped||!!this.series?.outcomes?.includes('skipped');
      if(hadSkip){
        buttons[2].textContent=L('去档案核对','Review in journal');
        buttons[1].className='coachBtn reportPartial';
      }
      for(const b of buttons)b.disabled=submitted||!this.readyForReport||this.interrupted;
      minutes.disabled=submitted;
      line.hidden=!!result&&result!=='retry';
      title.textContent=result==='failed'?L('未保存，请在运动档案核对。','Not saved. Check your journal.'):
        result==='retry'?L('未保存，请重新确认。','Not saved. Please confirm again.')
        :choices[result]?L('已记录 · ','Saved · ')+choices[result]:L('这轮实际练了多少？','How much did you practice?');
      notice.textContent=!line.hidden&&this.readyForReport?(hadSkip?
        L('有跳过的动作，可选「练了一部分」或去档案逐项核对。','Skipped moves · choose Some or review the session in your journal.'):
        L('按实际练习修改或清空分钟数，点击结果保存。','Edit or clear minutes, then choose a result to save.')):
        result||this.readyForReport?'':L('未能确认记录，仍可稍后补记。','No confirmed record yet. You can log it later.');
    };
    this._refreshReport();
  }
  _tileLabel(clip){
    const duration=lessonDuration(clipSeconds(clip,this.pace(clip))+11);
    return this.confirmedIds.has(clip.clipId)?L('开始 · ','Start · ')+duration:duration+'　›';
  }
  _seriesLabel(i){
    const s=this.series,step=s?.steps[i];
    if(!step)return '';
    const label=(step.row+1)+'/'+s.course.steps.length;
    return L('动作 '+label+' · 第 '+step.n+'/'+step.of+' 组','Move '+label+' · Set '+step.n+'/'+step.of);
  }
  _nextGapMs(){
    return this.series&&this.playlist?.[this.planIndex]===this.playlist?.[this.planIndex+1]?this.series.course.rest*1000:12000;
  }
  _canFinishSequence(){
    const m=this.machine,ctx=this.library.context(),rest=this.playlist.slice(this.planIndex+1);
    const active=realDurationBetween(this.selectedClip,m.playheadMs,m.clipDurationMs,m.speedPct);
    if(!rest.length)return usableMs(ctx)>=active+7000;
    const plan=checkPlan(rest,{...ctx,continuing:true,series:this.series.course.rest});
    return plan.ok&&usableMs(ctx)>=active+this._nextGapMs()+plan.totalMs;
  }
  _closeStep(skipped){
    const run=this.series;if(!run)return;
    run.outcomes[this.planIndex]=skipped?'skipped':'played';
    if(skipped)run.flow=false;
    run.waiting=true;run.paused=false;run.acted=false;
    run.proceed=false;run.gapAction=null;run.problem='';run.lastTick=null;run.announced=false;
    run.seq=this.commandSeq+1;
    run.left=this._nextGapMs();
  }
  _canReplay(clip){
    if(!this.playFence||!clip||this._pendingPlay||this._pendingSpeed||this.interrupted||this.machine.mode!=='paused'||
       this.machine.hostPaused||this.machine.hidden||!this.confirmedIds.has(clip.clipId))return false;
    const ctx={...this.library.context(),continuing:false,series:this.series?.course.rest};
    if(!this.library.enabled){ctx.f={...ctx.f,kit:['chair','wall','mat','long','loop','ring']};ctx.theme='';}
    return this.playlist?.length?checkPlan(this.playlist.slice(this.planIndex),ctx).ok:!assess(entry(clip.clipId),ctx,false).issue;
  }
  _replayAction(card,clip){
    if(!this._pausedSince)this._pausedSince=performance.now();
    const line=el('div','seriesReplay',null,card);
    const again=el('button','coachBtn',L('从本组起势重看','Restart this set'),line);
    again.type='button';again.dataset.key='replay-set';
    const single=el('button','coachBtn',L('仅继续本组','Finish this set only'),line);
    single.type='button';single.dataset.key='finish-one';
    single.onclick=()=>{if(!single.disabled&&!single.hidden)this.togglePauseClip(true);};
    const help=el('small','',null,line);
    again.onclick=()=>{
      if(!this._canReplay(clip))return;
      again.disabled=true;
      if(this.series)this.series.flow=false;
      this.startSelectedClip(true);
    };
    this._checkReplay=()=>{
      const enabled=this._canReplay(clip);
      again.disabled=!enabled;
      single.hidden=!this.series||this._canFinishSequence()||!this.playlist[this.planIndex+1];
      single.disabled=this.machine.hidden||this.machine.hostPaused||this.interrupted||!!this._pendingPlay||
        realDurationBetween(clip,this.machine.playheadMs,this.machine.clipDurationMs,this.machine.speedPct)+7000>usableMs(this.library.context());
      const guidance=performance.now()-this._pausedSince>=10000||this.machine.needsReadyConfirm?
        L('先确认站稳或坐好，器材已卸力。','Check support and release tension first.'):
        L('用时重新核对，不累加组数。','Time checked again. No extra set.');
      help.textContent=enabled?guidance:this.interrupted?L('先处理提示。','Handle the reminder first.'):
        L('重看需足够余时，也可结束。','Needs more time. You can stop.');
    };
    this._checkReplay();
  }
  _repeatBand(){
    const s=this.series,i=this.planIndex;
    return !!s?.flow&&s.gear&&!this.skipped&&repeatedSetup(entry(this.playlist?.[i]),entry(this.playlist?.[i+1]),s.confirmed);
  }
  _canFlow(){
    const s=this.series,i=this.planIndex;
    return !!s?.flow&&!this.skipped&&!s.acted&&!s.gapAction&&
      (this._repeatBand()||s.simple!==false&&simpleTransition(entry(this.playlist[i]),entry(this.playlist[i+1]),s.confirmed))&&
      this.confirmedIds.has(this.playlist[i+1])&&!this.interrupted&&!this.machine.hidden&&!this.machine.hostPaused&&
      !this._pendingPlay&&!this._pendingSpeed&&!this._pendingForget;
  }
  _nextRound(automatic, keepFlow = false){
    const run=this.series,i=this.planIndex+1;
    if(!run||this.view!=='finished'||run.acted||run.left||run.waiting||run.paused||this.interrupted||
       !this.active||this._pendingPlay||this.machine.hidden||this.machine.hostPaused||this._pendingSpeed||
       !this.playlist?.[i])return;
    const ctx={...this.library.context(),continuing:true,series:run.course.rest};
    if(!checkPlan(this.playlist.slice(i),ctx).ok||(automatic&&!this._canFlow()))return;
    run.acted=true;run.automatic=!!automatic;
    if(!automatic&&!keepFlow)run.flow=false;
    this.planIndex=i;this.machine.lastNotice='';
    const from=entry(this.playlist[i-1]),to=entry(this.playlist[i]);
    // 重新核对姿势、器材或需手选的示范，即便先前已经看过它。
    const review=!simpleTransition(from,to,this.confirmedIds)&&!(automatic&&run.gear&&repeatedSetup(from,to,run.confirmed));
    if(!this.selectClip(to.id,review)){
      this.planIndex--;run.acted=false;run.flow=false;this._renderView();
    }
  }
  _renderSeriesFinish(card,row){
    const run=this.series,i=this.planIndex,j=i+1,clip=entry(this.playlist[j]);
    const completed=run.outcomes.filter(x=>x==='played').length;
    const skipped=run.outcomes.filter(x=>x==='skipped').length;
    const heading=card.querySelector('h1');
    if(heading)heading.textContent=!clip?L('本次课程已结束','Routine ended'):this.skipped?
      L('已跳过这一组','Set skipped'):L('本组示范已播完','Set played');
    const lead=card.querySelector('p');
    if(lead)lead.textContent=run.course.name+' · '+L('播完 '+completed+' 组 · 跳过 '+skipped+' 组',
      completed+' played · '+skipped+' skipped');
    this._intervalUi=null;
    if(!clip){
      el('small','lessonNote',L('已播放只表示示范进度，不计为已练完。','Playback is not a record of physical exercise.'),card);
      return;
    }
    const sheet=el('section','seriesInterval',null,card);
    const head=el('div','seriesHeading',null,sheet);
    el('strong','',this._seriesLabel(j),head);
    const time=el('b','seriesClock','',head);time.setAttribute('role','timer');
    el('h2','',lessonName(clip),sheet);
    const note=el('p','',null,sheet);
    const line=el('div','coachControls',null,sheet);
    const make=(k,txt,fn,primary=false)=>{
      const b=el('button',primary?'coachBtn primary':'coachBtn',txt,line);
      b.type='button';b.dataset.key='course-'+k;b.onclick=fn;return b;
    };
    const adjust=op=>{
      if(this.series!==run||run.acted||run.waiting||run.gapAction||this.machine.hidden||
        this.interrupted||this.machine.hostPaused||run.paused)return;
      run.gapAction={op,seq:this.commandSeq+1};
      this.send('coach','gap',String(this.machine.restSession),op);
      this._refreshInterval();
    };
    const next=make('next',L('开始下一组','Start next set'),()=>{
      if(this.smartRest&&run.left)adjust('skip');else this._nextRound(false);
    },true);
    const add=make('plus',L('多休 15 秒','Rest +15 s'),()=>adjust('plus'));
    const extend=make('extend',L('延长休息并继续','Extend break and continue'),()=>adjust('extend'),true);
    const pause=make('wait',L('暂停间歇','Pause interval'),()=>{
      if(this.series!==run||run.waiting||this.interrupted||this.machine.hostPaused||this.machine.hidden)return;
      run.flow=false;
      this.send('coach','interval',String(this.machine.restSession),run.paused?'0':'1');
    });
    const manual=make('manual',L('取消连播','Cancel auto-start'),()=>{
      run.flow=false;this._refreshInterval();
    });
    const edit=make('edit',L('调整剩余','Edit remaining'),()=>{
      if(this.series===run&&!run.acted)this.library.desk.editRemaining(run.course,j);
    });
    const finish=make('finish',L('本次练到这里','Finish here'),()=>{
      run.flow=false;this.requestPlain();
    });
    this._intervalUi={next,pause,manual,note,time,edit,run,idx:i,add,extend,finish};
    this._refreshInterval();
  }
  _refreshInterval(){
    const run=this.series,box=this._intervalUi;
    if(!run||!box||box.run!==run||box.idx!==this.planIndex||run.acted||this.view!=='finished')return;
    const ctx={...this.library.context(),continuing:true,series:run.course.rest};
    const i=this.planIndex,j=i+1;
    const presentation=checkPlan(this.playlist.slice(j),ctx);
    const manual=!this._repeatBand()&&!simpleTransition(entry(this.playlist[i]),entry(this.playlist[j]),this.confirmedIds);
    const same=this.playlist[i]===this.playlist[j];
    const paused=run.paused||this.machine.hostPaused||this.interrupted||this.machine.hidden;
    const seconds=Math.ceil((run.left||0)/1000);
    const short=Math.max(0,Math.ceil((presentation.totalMs+run.left-usableMs(ctx))/1000));
    const busy=paused||run.waiting||!!run.gapAction;
    const canStart=!busy&&!seconds&&!short&&presentation.ok;
    const flowing=!busy&&this._canFlow()&&!manual&&!short&&presentation.ok;
    if((manual||paused||this.skipped)&&!run.waiting)run.flow=false;
    const overCap=ctx.budgetMs>0&&presentation.totalMs+run.left>ctx.budgetMs-ctx.spentMs;
    box.add.hidden=!this.smartRest;
    box.add.disabled=busy||run.left>105000||!!short;
    box.extend.hidden=!this.smartRest||this.standalone||!short||overCap||presentation.missing.length>0;
    box.extend.disabled=busy;
    box.finish.hidden=!short;
    box.next.disabled=busy||!presentation.ok||(!this.smartRest&&!canStart);
    box.next.hidden=this.smartRest&&!!short&&!presentation.ok;
    box.next.textContent=seconds&&this.smartRest?(manual?L('提前核对','Review now'):L('立即继续','Start now')):manual?L('核对下一项','Review next move'):
      same?L('开始下一组','Start next set'):L('开始下一项','Start next move');
    box.pause.hidden=!run.paused&&!seconds;
    box.pause.disabled=this.interrupted||this.machine.hidden||this.machine.hostPaused||run.waiting||!!run.gapAction;
    box.pause.textContent=run.paused?L('继续间歇','Resume interval'):L('暂停间歇','Pause interval');
    box.manual.hidden=!flowing;
    box.edit.disabled=!!run.gapAction||run.waiting;
    box.time.textContent=(same?L('组间 · ','Rest · '):L('换项 · ','Switch · '))+formatClockMs(run.left);
    box.note.textContent=run.waiting||run.gapAction?L('同步剩余时间…','Checking time…'):
      paused?L('已暂停，核对后再继续。','Paused. Check your time first.'):
      run.problem?L(run.problem,'Review the available time.'):
      short?L('剩余动作需 '+presentation.total+' 秒，'+(overCap?'活动上限':'含间歇')+'还差 '+short+' 秒。',
        'Demos need '+presentation.total+'s. '+(overCap?'Activity limit':'Break including interval')+' short by '+short+'s.')+
        (box.extend.hidden?L('可调整剩余动作。',' Edit the remaining sets.'):L('确认后按余时补足，另留 1 秒切换。',' Rechecked on confirmation, plus 1 s to switch.')):
      !presentation.ok?L('条件已变化，请重新核对。','Conditions changed. Review the set.'):
      flowing?L('间歇结束后将连续播放。','The next set starts after this interval.'):
      manual?L('首次、姿势变化或器材动作需主动核对。','New setups, posture changes and equipment need a manual check.'):
      L('请按自己的节奏，准备好后点开始。','Take your time. Start when ready.');
    const focused=typeof document==='undefined'||(!document.hidden&&document.hasFocus());
    if(!busy&&seconds>0&&seconds<=5&&!short&&focused&&this.smartRest&&run.lastTick!==seconds){
      run.lastTick=seconds;
      if(this.voiceOn&&!this.textOnly&&this.guideNext&&seconds>=3&&!run.announced){
        run.announced=true;this.send('coach','say',String(this.machine.restSession),'gap');
      }else if(flowing&&seconds<=3&&!this.textOnly&&(!this.voiceOn||!this.guideNext)&&this.voiceStyle!=='visual'){
        this.audio.countdownTick(seconds);
      }
    }
    if(run.proceed){
      run.proceed=false;
      if(canStart&&focused)this._nextRound(false,true);
      return;
    }
    if(canStart&&flowing){
      if(typeof document!=='undefined'&&(document.hidden||!document.hasFocus())){run.flow=false;return;}
      this._nextRound(true);
    }
  }

  _setReview(card,primary,index){
    if(!this.playlist?.length||!this.library?.enabled)return;
    const ids=this.playlist.slice(index);
    if(!ids.length)return;
    if(this.series){
      const run=this.series;
      const note=el('small','lessonNote',null,card);
      const edit=el('button','coachBtn',L('调整剩余动作','Edit remaining'),card);
      edit.type='button';edit.onclick=()=>this.library.desk.editRemaining(run.course,index);
      primary.setReview=ctx=>{
        const p=checkPlan(ids,{...ctx,series:run.course.rest,continuing:index>0});
        edit.hidden=p.ok;
        note.textContent=p.ok?L('剩余安排共 ','Time needed ')+formatClockMs(p.totalMs):
          L('请核对时间和现场条件。','Review time and equipment.');
        return !p.ok;
      };
      return;
    }
    const box=el('div','coachSetReview',null,card);
    const checklist=card.querySelector('.coachCheckList');
    if(checklist)card.insertBefore(box,checklist);
    const cost=el('small','lessonNote',this.library.describeSet(ids),box);
    const reason=el('p','',null,box);
    const actions=el('div','coachControls',null,box);
    const adapt=el('button','coachBtn',L('调整剩余动作','Edit remaining set'),actions);
    adapt.type='button';adapt.onclick=()=>this.library.replan(ids);
    const one=el('button','coachBtn',L('只练这一项','Just this demo'),actions);
    one.type='button';
    one.onclick=()=>{
      if(this._pendingSpeed||!this.library.canStart(ids[0]))return;
      this.playlist=null;this.planIndex=0;this.machine.lastNotice='';
      if(this.view==='confirm')this._renderView();else this.selectClip(ids[0],true);
    };
    primary.setReview=ctx=>{
      const p=checkPlan(ids,{...ctx,continuing:index>0});
      const label=this.library.describeSet(ids,{...ctx,continuing:index>0});
      if(cost.textContent!==label)cost.textContent=label;
      if(reason.hidden&&!p.ok)card.scrollTop=0;
      reason.hidden=p.ok;
      if(this.view==='finished')primary.hidden=!p.ok;
      actions.hidden=p.ok;
      actions.style.display=p.ok?'none':'flex';
      one.disabled=this.machine.hostPaused||!!p.rows[0]?.issue;
      if(!p.ok){
        const text=p.missing?.length?L('场地条件已变，请重新核对。','Check the current setup.'):
          p.left<0?L('原组合还差 '+(-p.left)+' 秒，可调整或只休息。','Set needs '+(-p.left)+' more seconds. Edit or rest.'):
          L('有动作已不可用。','A demo is no longer available.');
        if(reason.textContent!==text)reason.textContent=text;
      }
      return !p.ok;
    };
  }
  _timeButton(btn,clip){
    btn.dataset.timedId=clip.clipId;
    btn.dataset.needSeconds=String(clipSeconds(clip,this.pace(clip)));
    btn.dataset.readyLabel=btn.textContent;
    this._syncTimeButton(btn);
  }
  _syncTimeButton(btn){
    const paused=this.interrupted||this.machine.hostPaused;
    const ctx=this.library.context(), x=entry(btn.dataset.timedId);
    if(this.view==='finished'&&this.playlist)ctx.continuing=true;
    const need=Number(btn.dataset.needSeconds)+(ctx.continuing?7:11);
    const short=ctx.ms<need*1000;
    const issue=this.library.enabled?assess(x,ctx,false).issue:'';
    const planBlocked=btn.setReview?.(ctx);
    btn.disabled=short||paused||!!issue||!!planBlocked||!!this._pendingPlay||(this.view==='confirm'&&!this.confirmedEquipment);
    const label=paused?L('休息已暂停','Break paused'):short?L('剩余不足 '+Math.ceil(need)+' 秒','Need '+Math.ceil(need)+'s'):
      issue==='gear'?L('请先核对场地','Check setup first'):issue==='budget'?L('超出选时','Over time limit'):
      planBlocked?L('需调整组合','Edit this set'):btn.dataset.readyLabel;
    if(btn.textContent!==label)btn.textContent=label;
  }
  _syncDurationOptions(){
    if(!this.active||!this.centerEl)return;
    if(this.view==='player'&&this.machine.mode==='paused')this._checkReplay?.();
    if(this.view==='finished'||this.view==='confirm'){
      const btn=this.centerEl.querySelector('[data-need-seconds]');
      if(btn)this._syncTimeButton(btn);
      if(this.series&&this.view==='finished')this._refreshInterval();
      return;
    }
    if(this.view!=='selector'||this.quiet)return;
    if(this.library?.enabled){this.library.tick();return;}
    const remain=usableMs(this.library.context())/1000;
    if(this.lessonTab==='plan'&&this._planRefresh){
      this._planRefresh(true);
      return;
    }
    for(const btn of this.centerEl.querySelectorAll('[data-clip]')){
      const clip=getClipById(btn.dataset.clip);
      const disabled=remain<clipSeconds(clip,this.pace(clip))+11||this.machine.hostPaused||this.interrupted;
      if(btn.disabled!==disabled){
        btn.disabled=disabled;
        btn.querySelector('.lessonLength').textContent=this.machine.hostPaused?'已暂停':
          disabled?'需 '+lessonDuration(clipSeconds(clip,this.pace(clip))+11):this._tileLabel(clip);
      }
    }
  }

  // 选课/准备页只绘一次定格姿态，不启动第二个播放循环。
  async _drawPortrait(){
    if(this.formStudy)return;
    const request=++this.portraitRequest;
    const choosing=this.view==='selector'||this.view==='confirm';
    const modern=this.view==='selector'&&this.library?.enabled;
    const show=this.active&&this.experimentalTraining&&choosing&&!this.quiet&&!this.staticFallback&&!this.textOnly&&
      (!modern||(this.library.page==='home'&&this.library.previewId))&&
      !this.machine.hidden&&window.innerWidth>=870&&window.innerHeight>=500;
    this.layer.classList.toggle('portrait',false);
    if(!show){
      if(choosing)this.canvasWrap.hidden=true;
      return;
    }
    const calm=this.view==='selector'&&this.lessonTab==='calm';
    const preview={band:'band-open',basic:this.posture==='seated'?'seated-chest-open':'stand-gentle-march',other:'ring-gentle-squeeze-proto'};
    const clip=this.view==='confirm'?this.selectedClip:getClipById(modern?this.library.previewId:calm?'tai-chi-24':preview[this.lessonTab]||'stand-gentle-march');
    if(!clip||!this.library.allow.has(clip.clipId)){this.canvasWrap.hidden=true;return;}
    try{
      const mod=await import('./coachrig.js');
      if(request!==this.portraitRequest||!this.active||this.view==='player'||this.machine.hidden||this.textOnly||this.staticFallback||this.formStudy)return;
      this.canvasWrap.hidden=false;
      if(!this.stage)this._createStage(mod);
      const stage=this.stage;
      stage.rig.setLook(this.look, this.travelerStyle);
      stage.setCameraPreset(clip.cameraPreset);
      stage.resize();
      const {width:w,height:h}=stage;
      // 把整个人物留在卡片右侧。窄而高的画布按横向余量缩小定格预览。
      const scale=Math.min(1,w*.246/(h*.432));
      stage.camera.setViewOffset(w*scale,h*scale,w*((scale-1)/2-.235),h*((scale-1)/2-.042),w,h);
      const showAt=clip.previewSec??(clip.forms?33.3:clip.keyframes.find(k=>k.phase==='active'&&!k.safeStop)?.t??clip.keyframes[Math.min(2,clip.keyframes.length-1)].t);
      stage.renderSample(sampleClipAt(clip,showAt,{mirrored:this.mirrored}),{soft:true,hideInset:true});
      this.layer.classList.add('portrait');
    }catch{
      if(request===this.portraitRequest)this.canvasWrap.hidden=true;
    }
  }

  _createStage(mod){
    if(this._gpuLost)throw new Error('Coach context unavailable');
    this.stage=new mod.CoachStage(this.canvas,{
      look:this.look,
      style:this.travelerStyle,
      onOrbitChange:orbited=>{
        if(this._resetOrbitBtn)this._resetOrbitBtn.hidden=!orbited;
        if(this.view==='player'&&this.selectedClip&&!this._raf)this._renderCurrentFrame();
      }
    });
    this._coachContext=this.stage.renderer.getContext();
    if(!this._lostContext){
      this._lostContext=e=>{
        e.preventDefault();
        if(this._gpuLost)return;
        this._gpuLost=true;
        if(!this.active)return;
        this.portraitRequest++;
        this.formStudy?.close(false);
        if(this.staticFallback){
          this.stage?.dispose();this.stage=null;
          this._syncTopButtons();
          return;
        }
        if(this.series&&!this.textOnly)this.series.flow=false;
        const player=this.view==='player'&&!this.textOnly;
        this._contextGeneration++;
        this._recoverStage={clip:player?this.selectedClip:null};
        if(player){
          if(this.machine.pauseClip()){
            this._stopLoop();this.audio.flush();
            this.send('coach','pause',String(this.machine.restSession));
            if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
          }
        }
        // 临时显卡重置可恢复。不要发 fail 让宿主直接退出这节课。
        this._activateStaticFallback(L('正在恢复三维，可先看静帧分解。','Restoring 3D. Still poses are available.'),'recovering');
      };
      this._restoredContext=()=>{
        this._gpuLost=false;
        if(this.active)this._restoreStage();
      };
      this.canvas.addEventListener('webglcontextlost',this._lostContext);
      this.canvas.addEventListener('webglcontextrestored',this._restoredContext);
    }
  }

  _restoreStage(){
    this._syncTopButtons();
    if(this.machine.hidden)return;
    const recovering=this._recoverStage;
    if(!recovering)return;
    const clip=recovering.clip;
    this._recoverStage=null;
    const ready=clip&&clip===this.selectedClip&&this.view==='player'&&this.machine.mode==='paused'&&!this.textOnly;
    if(this.staticFallback){
      this.staticReason=L('三维已恢复，可随时切换。','3D is available again.');
      if(!this.interrupted&&!this.machine.hostPaused)this.machine.lastNotice=ready?
        L('三维已恢复，准备好后继续示范。','3D restored. Resume when ready.'):this.staticReason;
    }
    if((ready||this.view==='selector'||this.view==='confirm')&&this.staticFallback&&!this.textOnly)this.toggleStaticMode();
    else this._renderView();
  }

  _safetyGroup(clip){
    const x=entry(clip.clipId);
    // 只复用同一休息内，完全相同的姿势、器材和条件文本。首次安全提示仍按动作记入宿主。
    return [clip.category,x?.post,...(x?.needs||[])].join('|')+'|';
  }

  _safetyChecks(clip){
    return clip.equipmentChecks?.length?clip.equipmentChecks:clip.prerequisites?.length?clip.prerequisites:['确认环境合适，按舒适幅度跟练。'];
  }

  _renderConfirm(clip) {
    const card = el('div', 'coachCard');
    card.classList.add('practiceMenu');
    const pct=this.pace(clip);
    const duration=clipSeconds(clip,pct);
    const prep=Math.round(realDurationBetween(clip,0,clip.prepSec*1000,pct)/1000);
    const exit=Math.round(realDurationBetween(clip,(clip.durationSec-clip.exitSec)*1000,clip.durationSec*1000,pct)/1000);
    const external=this.playlist&&this.planIndex>0?7:11;
    const head=el('div','coachShelf',null,card);
    el('span','lessonKicker',tx(clip.categoryLabel.split('（')[0])+'　/　'+L('需 ','Need ')+lessonDuration(duration+external),head);
    this._paceControl(head,clip);
    card.append(
      el('h1', '', lessonName(entry(clip.clipId))),
      el('p', '', L('动作准备 '+prep+' 秒　·　演示 '+(duration-prep-exit)+' 秒　·　收势 '+exit+' 秒　·　另留 '+external+' 秒','Set up '+prep+'s · Move '+(duration-prep-exit)+'s · Finish '+exit+'s · Margin '+external+'s')),
      el('p', '', tx(clip.spaceHint)+L('。',' ')+tx(clip.supportHint))
    );
    if(this.playlist)el('b','planProgress',this.series?this._seriesLabel(this.planIndex):L('教练计划 · 第 '+(this.planIndex+1)+' / '+this.playlist.length+' 项','Set · '+(this.planIndex+1)+' / '+this.playlist.length),card);
    const list = el('div', 'coachCheckList');
    const needsCheck=this.hasLocalCoach ? !this.confirmedIds.has(clip.clipId) : clip.requiresPerSessionConfirm;
    const checks=this._safetyChecks(clip);
    const done=new Set(this._sessionChecks||[]);
    const key=this._safetyGroup(clip);
    const shared=checks.filter(text=>done.has(key+text));
    const fresh=checks.filter(text=>!done.has(key+text));
    const needConsent=needsCheck&&fresh.length>0;
    const heading=needConsent
      ? L('首次练习 · 确认一次即可','First time · One check')
      : !needsCheck ? L('已确认 · 可随时复看','Confirmed · Review anytime')
      : L('本次休息已核对相同条件','Already checked this break');
    el('small','lessonNote',heading,card);
    const bullets=(parent,items)=>{
      const ul=el('ul','coachSafetyList',null,parent);
      for(const text of items)el('li','',tx(text),ul);
    };
    if(needConsent)bullets(list,fresh);
    if(shared.length||!needsCheck){
      const details=el('details','coachMemory',null,list);
      el('summary','',L('查看已核对的条件','Review checked items'),details);
      bullets(details,needsCheck?shared:checks);
      if(!needsCheck)details.open=true;
    }
    if(needConsent){
      const label=el('label','coachCheckItem',null,list);
      const cb=document.createElement('input');
      cb.type='checkbox';
      cb.checked=fresh.every(t=>this.checkedItems.has(t));
      this.confirmedEquipment=cb.checked;
      cb.onchange=()=>{
        for(const t of fresh)if(cb.checked)this.checkedItems.add(t);else this.checkedItems.delete(t);
        this.confirmedEquipment=cb.checked;
        this._syncTimeButton(startBtn);
      };
      label.appendChild(cb);
      el('span','',L('已核对以上条件，按自己的节奏练习','I checked the conditions and will move at my own pace'),label);
      if(!this.localSaved)el('small','lessonNote',L('本次确认只在当前会话中有效。','This check applies only to the current session.'),list);
    }else this.confirmedEquipment=true;
    card.appendChild(list);

    card.appendChild(el('div', 'coachSafetyBox', L('也可选择'+clip.alternative.label+'。','Alternative · '+tx(clip.alternative.label)+'. ')+tx(COACH_SAFETY_NOTICE.stopSignals)));

    const row = el('div', 'coachControls spaced coachConfirmActions');
    if(/^(baduanjin|tai-chi|standing-pole)/.test(clip.clipId))
      el('p','lessonNote',L('实验示意可能不准确，不建议完全照做。请跟随专业人士和可靠教学视频学习。','Experimental illustration. Details can be wrong. Do not follow it exactly. Learn with a qualified teacher and reliable videos.'),card);
    const startBtn = el('button', 'coachBtn primary', this.textOnly?L('就绪 · 开始纯字幕','Ready · Start text mode'):this.staticFallback?'开始静帧示范':'准备好了 · 开始示范');
    startBtn.type = 'button';
    this._setReview(card,startBtn,this.planIndex);
    this._timeButton(startBtn,clip);
    startBtn.onclick = () => {
      if(this.series?.automatic){this.series.automatic=false;this.series.flow=false;}
      this.startSelectedClip();
    };

    const backBtn = el('button', 'coachBtn', '返回重选');
    backBtn.type = 'button';
    backBtn.onclick = () => { this.playlist=null; this.view = 'selector'; this._renderView(); };

    const plainBtn = el('button', 'coachBtn', '只休息');
    if(this.standalone)plainBtn.textContent=L('结束训练','End training');
    plainBtn.type = 'button';
    plainBtn.onclick = () => this.requestPlain();

    row.append(startBtn, backBtn, plainBtn);
    card.appendChild(row);
    this.centerEl.appendChild(card);
    card.scrollTop=0;
  }

  _renderPlayer(clip) {
    // Caption box positioned cleanly for 2m readability
    const capBox = el('div', 'coachCaptionBox');
    const phaseRow = el('div', 'coachPhaseRow');
    this._phaseTagEl = el('span', 'coachTag', '准备就位');
    this._sideTagEl = el('span', 'coachTag', this.mirrored ? '镜像示范' : '非镜像示范');
    this._moveTimerEl = el('span', 'coachMoveTimer', '');
    phaseRow.append(this._phaseTagEl, this._sideTagEl);
    if(this.playlist)el('span','coachTag',this.series?this._seriesLabel(this.planIndex):L('计划 ','Set ')+(this.planIndex+1)+' / '+this.playlist.length,phaseRow);
    if (clip.reviewStatus !== 'approved') {
      phaseRow.appendChild(el('span', 'coachTag warn', this.experimentalTraining?L('实验示范','Experimental'):L('未审样片','Unreviewed')));
    }
    phaseRow.appendChild(this._moveTimerEl);

    this._breathRow = el('div', 'coachBreathRow');
    this._breathRow.dataset.breath = 'rest';
    el('span', 'coachBreathOrb', '', this._breathRow);
    this._breathLabel = el('span', '', L('自然呼吸', 'Breathe easily'), this._breathRow);
    const moveInfo = entry(clip.clipId);
    if (moveInfo?.parts?.length) {
      const partText=moveInfo.parts.length===1&&moveInfo.parts[0]==='full'?L('全身 · 双脚支撑','Whole body · footing'):
        moveInfo.parts.map(k => names[k]?.[english() ? 1 : 0] || k).join(' · ');
      el('span', 'coachMuscleTag', L('重点：', 'Focus: ') + partText, this._breathRow);
    }
    this._lastExitTick = 0;
    this._lastBreathState = '';

    this._captionMainEl = el('div', 'coachCaptionMain', '');
    this._captionSubEl = el('div', 'coachCaptionSub', '');
    this._cheer=el('div','coachCheer','');
    this._cheer.setAttribute('role','status');
    this._cheer.setAttribute('aria-atomic','true');
    this._cheer.setAttribute('aria-live',this.voiceOn&&!this.textOnly?'off':'polite');
    capBox.append(phaseRow, this._breathRow, this._captionMainEl, this._captionSubEl, this._cheer);
    if(this.machine.mode==='paused'&&this.playFence)this._replayAction(capBox,clip);
    this._largeNext=el('div','coachLargeNext',null,capBox);
    this.playMeter=el('progress','lessonMeter',null,capBox);
    this.playMeter.max=1;
    if(/^(baduanjin|tai-chi|standing-pole)/.test(clip.clipId))
      el('small','lessonNote',L('动作可能不准确，请勿完全照做。请跟随专业人士和教学视频学习。','May be inaccurate. Do not copy exactly. Learn from a teacher and instructional videos.'),capBox);
    this.playMeter.setAttribute('aria-label' ,L('演示进度','Demo progress'));
    detailTools(this,clip,capBox,phaseRow);

    if(this.textOnly){
      const cue=el('div','readHeading',lessonName(entry(clip.clipId)));
      capBox.prepend(cue);
      this.centerEl.appendChild(capBox);
      this.canvasWrap.hidden=true;
    }else if (this.staticFallback) {
      // Static keyframe breakdown card (reduced motion / WebGL fallback / load > 3s)
      const card = el('div', 'coachCard');
      card.append(
        el('h1', '', lessonName(entry(clip.clipId))+' · '+tx('静帧分解')),
        el('p', '', this.staticReason || COACH_SAFETY_NOTICE.staticFallbackNotice)
      );
      const stepsWrap = el('div', 'coachStaticSteps');
      let previousCard;
      this._stepCards = clip.keyframes.map((kf,i) => {
        const last=clip.keyframes[i-1];
        if(last&&kf.caption===last.caption&&kf.userSide===last.userSide&&kf.staticStepTitle===last.staticStepTitle)return previousCard;
        const sc = el('div', 'coachStepCard');
        const side=kf.userSide==='left'?'Your left · ':kf.userSide==='right'?'Your right · ':'';
        sc.append(el('b', '', L(kf.staticStepTitle,side+tx(kf.caption))), el('small', '', tx(english()||clip.forms?kf.subCaption:kf.caption)));
        previousCard=sc;
        stepsWrap.appendChild(sc);
        return sc;
      });
      card.appendChild(stepsWrap);
      this.centerEl.append(capBox, card);
    } else {
      // Dock large 2m caption cleanly on the left side on desktop (top-center on narrow screens) so head,
      // arms, feet, shoe soles, all 4 chair legs & floor mat remain 100% unobstructed!
      capBox.classList.add('stageSide');
      this.centerEl.classList.add('stageTop');
      this.centerEl.appendChild(capBox);
    }

    // Bottom transport bar
    this._nextEl = el('div', 'coachNext', '');
    const controls = el('div', 'coachControls');
    this._paceControl(controls,clip);

    const pauseLabel = this.machine.mode === 'play'
      ? '暂停示范'
      : this.machine.needsReadyConfirm
        ? '确认已就位 · 继续示范'
        : '继续示范';
    const pauseBtn = el('button', 'coachBtn primary', pauseLabel);
    pauseBtn.dataset.key='pause-demo';pauseBtn.setAttribute('aria-keyshortcuts','P Space');
    pauseBtn.title=L('P 或空格 · 暂停或继续示范','P or Space · Pause or resume demo');
    pauseBtn.type = 'button';
    pauseBtn.disabled = this.machine.hostPaused||this.interrupted;
    pauseBtn.onclick = () => this.togglePauseClip();

    const skipBtn = el('button', 'coachBtn', '跳过');
    skipBtn.dataset.key='skip-demo';
    skipBtn.type = 'button';
    skipBtn.onclick = () => this.skipClip();

    const stopBtn = el('button', 'coachBtn danger', L('结束跟练','End demo'));
    stopBtn.dataset.key='end-demo';stopBtn.setAttribute('aria-keyshortcuts','Escape');
    stopBtn.title=this.standalone?L('Esc · 结束训练','Esc · End training'):L('Esc · 结束跟练，继续休息','Esc · End demo and keep resting');
    stopBtn.type = 'button';
    stopBtn.onclick = () => this.stopToPlain();

    controls.append(pauseBtn, skipBtn, stopBtn);
    this.bottomBar.append(this._nextEl, controls);

    this._renderCurrentFrame();
  }

  _onKeyDown(e) {
    if(this.formStudy)return;
    if (!this.active) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.keyCode === 229 || e.repeat) return;
    if (isEditableTarget(e.target)) return; // NEVER hijack keys inside text inputs!

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.view === 'player') this.stopToPlain();
      else if (this.view === 'confirm') { this.playlist=null; this.view = 'selector'; this._renderView(); }
      else this.requestPlain();
      return;
    }
    if(this.view==='finished'&&this._intervalUi&&(e.code==='Space'||e.code==='Enter')&&
       !e.target?.closest?.('button,input,textarea,select,summary,[contenteditable]')){
      const b=this._intervalUi.next;
      if(!b.disabled&&!b.hidden){e.preventDefault();b.click();}
      return;
    }
    if(this.view==='player'&&(e.code==='KeyC'||e.code==='KeyL')){
      e.preventDefault();if(e.code==='KeyC')this.toggleReading();else this.toggleLarge();return;
    }
    if(this.view==='player'&&e.code==='KeyM'){e.preventDefault();this.toggleMirror();return;}
    if(this.view==='player'&&e.code==='KeyS'){e.preventDefault();this.toggleAudio();return;}
    if(this.view==='player'&&e.code==='KeyN'){e.preventDefault();this.skipClip();return;}
    if(this.view==='player'&&e.code==='KeyV'&&!this.staticFallback&&!this.textOnly){
      e.preventDefault();
      this.inspection=this.inspection===0?1:this.inspection===1?-1:0;
      this.stage?.resetOrbit?.();
      const sel=this.centerEl?.querySelector?.('[data-key="lesson-angle"]');
      if(sel)sel.value=String(this.inspection);
      this._renderCurrentFrame();return;
    }
    if (this.view==='player'&&(e.code==='KeyP'||(e.code==='Space'&&e.target?.tagName!=='BUTTON'))) {
      e.preventDefault();
      this.togglePauseClip();
    }
  }

  _cancelPending(){
    const request=this._pendingPlay;
    if(request){clearTimeout(request.timer);this._pendingPlay=null;request.resolve(false);}
    this._armAt=null;
  }
  deactivate() {
    if(this.formStudy)this.formStudy.close(false);
    this._cancelPending();
    this._recoverStage=null;
    this.series=null;
    this.portraitRequest++;
    if(this.active && this.voiceOn && this.view==='player')this.send('coach','say',String(this.machine.restSession),'quiet');
    this.guideTrack=null;
    this.active = false;
    this._stopLoop();
    clearTimeout(this._loadWatchdog);
    this._loadWatchdog = 0;
    this.audio.flush();
    if (this.stage) {
      this.stage.dispose();
      this.stage = null;
    }
    if (this.layer) this.layer.hidden = true;
  }

  getDebugState() {
    return {
      active: this.active,
      view: this.view,
      mode: this.machine.mode,
      clipId: this.selectedClip?.clipId || null,
      restSession: this.machine.restSession,
      clockSeq: this.machine.clockSeq,
      remainingMs: this.machine.remainingMs,
      playheadMs: this.machine.playheadMs,playId:this.playId,courseRunId:this.courseRunId,stepId:this.stepId,spentMs:this.budgetSpent(),
      hostPaused: this.machine.hostPaused,
      needsReadyConfirm: this.machine.needsReadyConfirm,
      alarms: this.machine.alarms,
      audioMuted: this.audio.muted,
      audioFlushCount: this.audio.flushCount + this.machine.audioFlushCount,
      mirrored: this.mirrored,
      staticFallback: this.staticFallback,
      previewUnreviewed: this.previewUnreviewed,
      side: this._lastSample ? this._lastSample.side : null,
      contactMetrics: this.stage ? this.stage.getContactMetrics() : null
    };
  }

  dispose() {
    this.deactivate();
    // 普通离开会复用画布。只有整个控制器退出，才主动释放底层上下文。
    if(this._lostContext){
      this.canvas.removeEventListener('webglcontextlost',this._lostContext);
      this.canvas.removeEventListener('webglcontextrestored',this._restoredContext);
      this._lostContext=this._restoredContext=null;
    }
    const gl=this._coachContext;
    this._coachContext=null;
    if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.audio.dispose();
    if (this._mounted && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._boundKeyDown);
      window.removeEventListener('resize', this._boundResize);
      document.removeEventListener('visibilitychange', this._boundVis);
      window.removeEventListener('blur',this._boundBlur);
    }
    if (this.layer && this.layer.parentNode && !this.container) {
      this.layer.parentNode.removeChild(this.layer);
    }
    this._mounted = false;
  }
}
