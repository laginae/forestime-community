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
    this.clipDurationMs = clipMs;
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
      this.playheadMs = Math.min(this.clipDurationMs, this.playheadMs + step);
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

    if (clipOrDurationMs && typeof clipOrDurationMs === 'object') {
      const gate = verifyClipGate(clipOrDurationMs, {
        ...gateOpts,
        remainingSec: this.remainingMs / 1000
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

    if (durationMs <= 0 || this.remainingMs < durationMs) {
      this.lastNotice = `剩余休息不足，已保留普通休息。`;
      return { ok: false, reason: 'insufficient_time', message: this.lastNotice };
    }

    this.clipId = clipId;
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
    const needMs = Math.max(0, this.clipDurationMs - this.playheadMs);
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
    const needMs = Math.max(0, this.clipDurationMs - this.playheadMs);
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
  applyHostClock(msg, nowMs = 0) {
    if (!msg || typeof msg !== 'object') return false;

    const incomingSession = Number.isInteger(msg.restSession) ? msg.restSession : this.restSession;
    const incomingSeq = Number.isInteger(msg.clockSeq) ? msg.clockSeq : null;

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

    const needMs = Math.max(0, this.clipDurationMs - this.playheadMs);
    if ((this.mode === 'play' || this.mode === 'paused') && this.remainingMs < needMs) {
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
    this.playheadMs = Math.min(this.clipDurationMs, this.playheadMs + safeDt);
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
    if (this.hostPaused || !Number.isFinite(nowMs) || nowMs <= this.lastHostSyncAtMs) {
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
    this._ctx = null;
    this._activeStops = new Set();
    this._timers = new Set();
    this.flushCount = 0;
    this.playedCues = 0;
    this._lastCueKey = '';
  }

  setMuted(muted) {
    const next = !!muted;
    this.muted = next;
    if (next) this.flush();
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

// 所有推荐仅从本地允许的动作中选择。默认徒手，器械每一项都要重新确认。
export function buildRestPlan({goal='move',gear='none',limit=2,seconds=0,rotation=0}={}){
  const seated='seated-chest-open',ankles='seated-heel-toe',march='stand-gentle-march',shoulders='stand-shoulder-rolls';
  const easy={move:[march,shoulders,ankles,seated],desk:[seated,ankles],upper:[shoulders,seated,march],legs:[ankles,march],
    calm:['tai-chi-24','standing-pole']};
  const pool=(easy[goal]||easy.move).slice();
  const turn=Math.max(0,rotation|0);
  if(turn%2&&pool.length>1)pool.push(pool.shift());
  const band=['band-rotation','band-open','band-low-pull-proto'][turn%3];
  const extra=gear==='long'&&goal!=='legs'&&goal!=='desk'?band:
    gear==='loop'&&goal!=='upper'?'band-seated':gear==='ring'&&goal!=='legs'?'ring-gentle-squeeze-proto':null;
  if(extra&&goal!=='calm')pool.splice(limit===1?0:1,0,extra);
  const clips=[];let total=0;
  for(const id of pool){
    const clip=getClipById(id);
    if(!clip||clips.length>=Math.min(3,Math.max(1,limit|0)))break;
    const next=total+(clips.length?12:0)+clip.durationSec;
    if(next+7>seconds)continue;
    clips.push(clip);total=next;
  }
  return {clips,total,gearUsed:!!extra&&clips.some(c=>c.clipId===extra)};
}

function lessonDuration(n){
  return n<60?n+' 秒':Math.floor(n/60)+' 分 '+(n%60?String(n%60)+' 秒':'');
}
function el(tag, className, text, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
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
    this.send = typeof opts.send === 'function' ? opts.send : () => {};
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

    this._raf = 0;
    this._lastFrameMs = 0;
    this._loadWatchdog = 0;
    this._lastSample = null;
    this._mounted = false;
    this._boundKeyDown = e => this._onKeyDown(e);
    this.portraitRequest=0;
    this._boundResize = () => {
      if(!this.active)return;
      if(this.view==='player'){
        this.stage?.resize();
        this._renderCurrentFrame();
      }else this._drawPortrait();
    };
    this._boundVis = () => {
      if (typeof document !== 'undefined' && document.hidden) this.setHidden(true);
      else this.setHidden(false);
    };
  }

  _ensureDOM() {
    if (this._mounted || typeof document === 'undefined') return;

    let layer = this.container || document.getElementById('coachLayer');
    if (!layer) {
      layer = document.createElement('section');
      layer.id = 'coachLayer';
      layer.setAttribute('aria-label', '林间跟练休息示范');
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
    this.canvas.setAttribute('aria-label', '林间跟练三维示范画面');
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

    this.btnVoice=el('button','coachBtn','本次语音开');
    this.btnVoice.type='button';
    this.btnVoice.title='只调整本次跟练。在休息设置里可以更改语音来源。';
    this.btnVoice.onclick=()=>{
      this.voiceOn=!this.voiceOn;
      if(!this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
      this._syncTopButtons();
    };
    this.topActions.append(this.quietButton, this.btnVoice, this.btnAudio, this.btnMirror, this.btnStatic, this.btnWalk, this.btnPlainTop);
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
    document.addEventListener('visibilitychange', this._boundVis);
    this._mounted = true;
  }

  /**
   * Lightweight direct boot from `coach-boot` message (v129-contracts.md §3.2).
   * Skips heavy full-world initialization; renders selector/gate immediately and emits `rendered`!
   */
  boot(data = {}) {
    this._ensureDOM();
    this.active = true;
    this.personalUse = false;
    this.voiceOn=this.voiceAvailable=data.speechAvailable===true;
    this.lessonTab='basic';this.playlist=null;this.planIndex=0;
    this.planConfig={goal:'move',gear:'none',limit:2,rotation:0};this._planRefresh=null;
    this.previewUnreviewed = false;
    this.showMoreCategories = false;
    this.allowedClipIds = Array.isArray(data.allowedClipIds) ? data.allowedClipIds.slice() : [];
    this.quiet = false;
    this.mirrored = data.coachMirror !== false;
    this.soft = !!data.soft || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    this.audio.setMuted(data.coachMuted !== false);
    this.lastClipId = typeof data.lastClipId === 'string' ? data.lastClipId : '';
    if (data.look) this.look = { ...data.look };
    if (data.travelerStyle !== undefined) this.travelerStyle = data.travelerStyle;

    // 个人选课只显示单帧，手动按下播放才运动。遵守应用内明确设置的减少动态。
    this.staticFallback = !!data.soft || (!this.personalUse && this.soft);
    this.staticReason = this.staticFallback ? '已开启减少动态，可点「静帧分解」切换为三维演示。' : '';

    this.machine.reset({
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
    const accepted = this.machine.applyHostClock(data, now);
    if (!accepted) return;
    this._syncDurationOptions();

    if (this.machine.audioFlushCount > prevFlush) {
      this.audio.flush();
    }
    if (this.machine.mode === 'expired') {
      this._stopLoop();
      this.view = 'expired';
      this._renderView();
    } else if ((prevMode === 'play'||prevMode === 'paused') && this.machine.mode === 'plain') {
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
    if (data.mode === 'plain' && this.view === 'player') {
      this.machine.exit();
      this.audio.flush();
      this._stopLoop();
      if (data.reason) this.machine.lastNotice = data.reason;
      this.view = 'selector';
      this._renderView();
    }
  }

  setHidden(hidden) {
    if (!this.active) return;
    if (hidden) {
      if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
      this.machine.hide();
      this.audio.flush();
      this._stopLoop();
    } else {
      this.machine.show();
    }
    this._renderView();
  }

  _isClipUnlocked(clip) {
    // If host sent explicit allowedClipIds in production mode, respect intersection too!
    const hostAllows = this.previewUnreviewed || this.allowedClipIds.includes(clip.clipId);
    const gate = verifyClipGate(clip, {
      remainingSec: this.machine.remainingMs / 1000,
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
    return hostAllows && gate.playable;
  }

  _getGateInfo(clip) {
    return verifyClipGate(clip, {
      remainingSec: this.machine.remainingMs / 1000,
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
  }

  _hasAnyPlayableContent() {
    if (this.previewUnreviewed) return true;
    return COACH_CLIPS.some(c =>
      this.allowedClipIds.includes(c.clipId) &&
      verifyClipGate(c, { remainingSec: 9999, previewUnreviewed: false, confirmedEquipment: true }).playable
    );
  }

  selectClip(clipId) {
    const clip = getClipById(clipId);
    if (!clip) return false;
    this.machine.lastNotice='';
    this.selectedClip = clip;
    this.confirmedEquipment = !clip.requiresPerSessionConfirm;
    this.watchFirstMode = !!clip.watchFirstRecommended;
    this.view = 'confirm';
    this._renderView();
    return true;
  }

  async startSelectedClip() {
    const clip = this.selectedClip;
    if (!clip || !this.active || this.view !== 'confirm' || this.machine.hostPaused ||
        (clip.requiresPerSessionConfirm && !this.confirmedEquipment)) return false;

    const gate = this._getGateInfo(clip);
    if (!gate.playable) {
      this.machine.lastNotice = gate.message;
      this._renderView();
      return false;
    }

    const res = this.machine.startClip(clip, {
      previewUnreviewed: this.previewUnreviewed,
      allowPrototypes: this.previewUnreviewed,
      confirmedEquipment: this.confirmedEquipment || !clip.requiresPerSessionConfirm
    });
    if (!res.ok) {
      this._renderView();
      return false;
    }

    // Remember non-equipment preference locally (never auto-plays!)
    if (!clip.requiresPerSessionConfirm && !clip.prototypeOnly) {
      this.lastClipId = clip.clipId;
      this._savePref();
    }

    this.send('coach', 'start', String(this.machine.restSession), clip.clipId);
    this.spokenPhase='';
    this.skipped=false;
    this.view = 'player';
    this._renderView();

    if (!this.staticFallback) {
      await this._mountStageForClip(clip);
    }
    this._startLoop();
    return true;
  }

  async _mountStageForClip(clip) {
    if (this.stage) {
      this.stage.camera.clearViewOffset();
      this.stage.setCameraPreset(clip.cameraPreset);
      this.stage.rig.setLook(this.look, this.travelerStyle);
      this.stage.rig.resetContactMetrics();
      this.stage.resize();
      return true;
    }
    if (!this.canvas) {
      this._activateStaticFallback('无可用画布，已切换静态分解图文。', 'webgl');
      return false;
    }

    clearTimeout(this._loadWatchdog);
    let timedOut = false;
    this._loadWatchdog = setTimeout(() => {
      timedOut = true;
      if (!this.stage && this.active) {
        this._activateStaticFallback('三维示范加载超过 3 秒，已自动切换静态分解图文，不影响休息计时。', 'timeout');
      }
    }, LOAD_FALLBACK_TIMEOUT_MS);

    try {
      const mod = await import('./coachrig.js');
      if (timedOut || !this.active) return false;
      // Unhide canvasWrap BEFORE creating CoachStage so clientWidth/clientHeight are real non-zero dimensions!
      if (this.canvasWrap) this.canvasWrap.hidden = false;
      this._createStage(mod);
      this.stage.setCameraPreset(clip.cameraPreset);
      this.stage.resize();
      clearTimeout(this._loadWatchdog);
      this._loadWatchdog = 0;
      return true;
    } catch (_) {
      clearTimeout(this._loadWatchdog);
      this._loadWatchdog = 0;
      this._activateStaticFallback('当前设备暂无法使用 WebGL 渲染，已切回静态图文提示，休息计时不受影响。', 'webgl');
      return false;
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

  toggleAudio() {
    this.audio.setMuted(!this.audio.muted);
    this._syncTopButtons();
    this._savePref();
  }

  toggleMirror() {
    this.mirrored = !this.mirrored;
    this._syncTopButtons();
    this._savePref();
    if (this.view === 'player' && this.selectedClip) {
      this._renderCurrentFrame();
    } else this._drawPortrait();
  }

  toggleStaticMode() {
    this.staticFallback = !this.staticFallback;
    this.staticReason = this.staticFallback ? '已切换为静帧分解模式，可随时暂停或切回三维。' : '';
    if (this.canvasWrap) this.canvasWrap.hidden = this.staticFallback;
    this._syncTopButtons();
    if (!this.staticFallback && this.view === 'player' && this.selectedClip) {
      this._mountStageForClip(this.selectedClip).then(() => this._renderCurrentFrame());
    }
    this._renderView();
  }

  togglePauseClip() {
    if (this.machine.mode === 'play') {
      this.machine.pauseClip();
      this.audio.flush();
      this.send('coach', 'pause', String(this.machine.restSession));
      this._renderView();
    } else if (this.machine.mode === 'paused') {
      const res = this.machine.resumeClip();
      if (res.ok) {
        this.send('coach', 'resume', String(this.machine.restSession));
        this._startLoop();
      } else {
        this.audio.flush();
        this._stopLoop();
        if (this.machine.mode === 'plain') this.view = 'selector';
      }
      this._renderView();
    }
  }

  skipClip() {
    this.skipped=true;this.machine.skip();
    this.audio.flush();
    this._stopLoop();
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

  _startLoop() {
    if (this._raf || !this.active) return;
    if (typeof requestAnimationFrame !== 'function') return;
    this._lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = now => {
      this._raf = 0;
      if (!this.active) return;
      const dt = Math.max(0, now - this._lastFrameMs);
      if(dt<1000/45 && this.machine.mode==='play' && !this.machine.hidden){
        this._raf=requestAnimationFrame(tick);
        return;
      }
      this._lastFrameMs = now;

      this._updateClockDigits(now);

      if (this.view === 'player' && this.selectedClip) {
        const finished = this.machine.tickFrame(dt);
        this._renderCurrentFrame();
        if (finished) {
          if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),'quiet');
          this.send('coach','done',String(this.machine.restSession),this.selectedClip.clipId);
          this.audio.flush();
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

  _renderCurrentFrame() {
    const clip = this.selectedClip;
    if (!clip) return;
    const tSec = this.machine.playheadMs / 1000;
    const sample = sampleClipAt(clip, tSec, { mirrored: this.mirrored });
    this._lastSample = sample;
    if(this.playMeter)this.playMeter.value=sample.progress;

    if (!this.staticFallback && this.stage) {
      const wasHidden = this.canvasWrap && this.canvasWrap.hidden;
      if (this.canvasWrap) this.canvasWrap.hidden = false;
      if (wasHidden) this.stage.resize();
      this.stage.renderSample(sample, { soft: this.soft });
    } else if (this.canvasWrap) {
      this.canvasWrap.hidden = true;
    }

    // Update live captions & audio cue (only while actively playing!)
    if (this._captionMainEl) this._captionMainEl.textContent = sample.caption;
    if (this._captionSubEl) this._captionSubEl.textContent = sample.subCaption || clip.safeStopHints;
    if (this._phaseTagEl) {
      const pLabel = sample.phase === 'prep' ? '准备就位' : sample.phase === 'exit' ? '慢慢收势' : '舒适示范';
      this._phaseTagEl.textContent = `${pLabel} · ${Math.ceil(Math.max(0, clip.durationSec - tSec))}s`;
    }
    if (this._sideTagEl) {
      this._sideTagEl.textContent = sample.side.screenHint;
    }
    if (this._nextEl) {
      this._nextEl.textContent = '接下来　'+sample.nextLabel.replace(/^\d+[.、]\s*/,'');
    }
    if (this._stepCards && this._stepCards.length) {
      this._stepCards.forEach((card, idx) => {
        card.classList.toggle('active',card===this._stepCards[sample.keyframeIndex]);
      });
    }

    if (this.machine.mode === 'play' && sample.audioCue) {
      this.audio.cue(`${clip.clipId}:${sample.keyframeIndex}`, sample.audioCue, sample.side);
    }
    if(this.machine.mode==='play'&&!this.machine.hidden){
      const phase=tSec<clip.prepSec?'ready':tSec>=clip.prepSec+clip.activeSec?'close':
        tSec>=clip.prepSec+clip.activeSec*.5?'steady':'begin';
      if(phase!==this.spokenPhase){
        this.spokenPhase=phase;
        if(this.voiceOn)this.send('coach','say',String(this.machine.restSession),clip.clipId,phase);
      }
    }
  }

  _syncTopButtons() {
    if (!this._mounted) return;
    this.btnVoice.hidden=!this.voiceAvailable;
    this.btnVoice.setAttribute('aria-pressed',String(!!this.voiceOn));
    this.btnVoice.textContent=this.voiceOn?'本次语音开':'本次语音关';
    const onAudio = !this.audio.muted;
    this.btnAudio.textContent = onAudio ? '提示音：开' : '提示音：关';
    this.btnAudio.setAttribute('aria-pressed', String(onAudio));

    this.btnMirror.textContent = this.mirrored ? '镜像：开' : '镜像：关';
    this.btnMirror.setAttribute('aria-pressed', String(this.mirrored));

    this.btnStatic.textContent = this.staticFallback ? '静帧分解：开' : '静帧分解';
    this.btnStatic.setAttribute('aria-pressed', String(this.staticFallback));
  }

  _updateClockDigits(nowMs = undefined) {
    if (!this._mounted) return;
    const now = nowMs !== undefined ? nowMs : (typeof performance !== 'undefined' ? performance.now() : 0);
    const dispMs = this.machine.getDisplayRemainingMs(now);
    this.clockDigits.textContent = formatClockMs(dispMs);
    if (this.machine.mode === 'expired') {
      this.clockLabel.textContent = '休息已到点';
    } else if (this.machine.hostPaused) {
      this.clockLabel.textContent = '休息已暂停';
    } else if (this.machine.mode === 'paused') {
      this.clockLabel.textContent = '休息仍在计时';
    } else {
      this.clockLabel.textContent = '休息剩余';
    }
  }

  _renderView() {
    if (!this._mounted) return;
    this._syncTopButtons();
    this._updateClockDigits();

    const resting = this.view === 'selector';
    this._planRefresh=null;
    this.layer.classList.toggle('restScene', resting && (!this._hasAnyPlayableContent()||this.quiet));
    this.layer.classList.toggle('activeDemo', this.view === 'player' && !this.staticFallback);
    this._drawPortrait();
    this.layer.classList.toggle('quietClock', resting && this.quiet);
    this.quietButton.hidden = !resting;
    this.quietButton.textContent = this.quiet ? '查看提示' : '安静计时';
    this.quietButton.setAttribute('aria-pressed',String(!!this.quiet));
    for(const btn of [this.btnMirror,this.btnAudio,this.btnStatic])btn.hidden=resting;
    const notice = this.machine.lastNotice || (resting ? '' : this.staticReason);
    this.noticeBar.hidden = !notice;
    this.noticeBar.textContent = notice || '';

    this.centerEl.textContent = '';
    this.centerEl.classList.remove('stageTop');
    this.bottomBar.textContent = '';
    this._captionMainEl = null;
    this._captionSubEl = null;
    this._phaseTagEl = null;
    this._sideTagEl = null;
    this._nextEl = null;
    this._stepCards = [];

    if (this.view !== 'player' && this.canvasWrap) {
      this.canvasWrap.hidden = true;
    }

    if (this.view === 'expired') {
      this.bottomBar.hidden = true;
      const card = el('div', 'coachCard');
      card.append(
        el('h1', '', '本次休息时间已到'),
        el('p', '', '示范与提示音已立即停止。请按自己的节奏回到工作或再歇片刻。')
      );
      const row = el('div', 'coachControls');
      const backBtn = el('button', 'coachBtn primary', '返回休息提醒');
      backBtn.type = 'button';
      backBtn.onclick = () => this.requestPlain();
      row.appendChild(backBtn);
      card.appendChild(row);
      this.centerEl.appendChild(card);
      return;
    }

    if (this.view === 'finished') {
      this.bottomBar.hidden = true;
      const card = el('div', 'coachCard');
      card.append(
        el('h1', '', COACH_SAFETY_NOTICE.finishMessage),
        el('p', '', COACH_SAFETY_NOTICE.plainRestFallback)
      );
      const row = el('div', 'coachControls');
      const plainBtn = el('button', 'coachBtn primary', '回到普通休息');
      plainBtn.type = 'button';
      plainBtn.onclick = () => this.requestPlain();
      const walkBtn = el('button', 'coachBtn', '去林间漫步');
      walkBtn.type = 'button';
      walkBtn.onclick = () => this.requestWalk();
      if(this.playlist){
        const next=getClipById(this.playlist[this.planIndex+1]);
        el('p','',this.skipped?'已跳过这一项':('已看完第 '+(this.planIndex+1)+' 项，共 '+this.playlist.length+' 项'),card);
        if(next){
          const proceed=el('button','coachBtn primary','下一项 · '+next.title.replace(/（.*?）/g,''),row);
          proceed.type='button';
          this._timeButton(proceed,next);
          proceed.onclick=()=>{if(proceed.disabled)return;this.planIndex++;this.machine.lastNotice='';this.selectClip(next.clipId);};
        }
      }
      const againBtn = el('button', 'coachBtn', '返回选择页');
      againBtn.type = 'button';
      againBtn.onclick = () => { this.view = 'selector'; this._renderView(); };
      row.append(plainBtn, walkBtn, againBtn);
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
      const plan=buildRestPlan({...config,seconds:this.machine.remainingMs/1000});
      const key=plan.clips.map(c=>c.clipId).join(',')+'|'+this.machine.hostPaused;
      if(clockOnly&&signature===key)return;
      signature=key;
      const restore=output.contains(document.activeElement)?document.activeElement.dataset.action:'';
      output.replaceChildren();
      const count=plan.clips.length;
      const tip=el('div','planEstimate',count?count+' 项 · 约 '+plan.total+' 秒':'时间较短，先安静休息',output);
      tip.setAttribute('aria-live','polite');
      if(count){
        const route=el('ol','planRoute',null,output);
        for(const [i,clip] of plan.clips.entries()){
          const item=el('li','',null,route);
          el('span','planIndex',String(i+1).padStart(2,'0'),item);
          el('b','',clip.title.replace(/（.*?）/g,''),item);
          el('span','',lessonDuration(clip.durationSec),item);
        }
        const text=config.gear!=='none'&&!plan.gearUsed?'按目标与余时改为徒手，可换目标或下一次再试。':
          count>1?'每项之间预留 12 秒转换。每项都由你确认开始。':'开始前确认环境，不适时随时停下。';
        el('small','lessonNote',text,output);
      }
      const actions=el('div','coachControls spaced',null,output);
      const start=el('button','coachBtn primary',count?(this.machine.hostPaused?'休息已暂停':'查看第一项'):'只休息',actions);
      start.dataset.action='start';
      start.type='button';start.disabled=!!this.machine.hostPaused&&!!count;
      start.onclick=()=>{
        if(!count){this.requestPlain();return;}
        if(this.machine.remainingMs<(plan.total+7)*1000||this.machine.hostPaused){refresh();return;}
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
      ['goal','这次想做',[['move','全身轻动'],['desk','坐着舒展'],['upper','肩背活动'],['legs','下肢活动'],['calm','太极与站桩']]],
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
    el('small','lessonNote','本机按当前休息余时编排。仅供个人试用，动作未经专业复核。',card);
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
      card.appendChild(el('small', 'restFootnote', '跟练示范尚待专业复核，暂未开放。'));
      this.centerEl.appendChild(card);
      return;
    }

    const tab=this.lessonTab||'basic';
    const choices=[['basic','轻活动'],['band','弹力带'],['calm','太极与站桩'],['other','器械与力量'],['plan','教练计划']];
    card.classList.add('practiceMenu');
    card.append(el('span','lessonKicker',this.personalUse?'森时　/　个人跟练':'森时　/　示范预览'),
      el('h1','',({basic:'这次想怎么活动？',band:'选择弹力带练习',calm:'一动一静，慢慢来',other:'器械与力量',plan:'为这次休息排个计划'})[tab]));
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
    const list=el('div','lessonList',null,card);
    for(const clip of COACH_CLIPS){
      const basic=clip.category==='A_seated'||clip.category==='B_standing';
      if((basic?'basic':clip.category==='D_band'?'band':clip.category==='G_calm'?'calm':'other')!==tab)continue;
      const tile=el('div','coachTile lessonTile',null,list);
      const btn=el('button','lessonPick',null,tile);
      btn.type='button';
      btn.dataset.clip=clip.clipId;
      const icon=el('span','lessonStamp',({A_seated:'坐姿',B_standing:'站姿',C_wall:'靠墙',D_band:'弹力',E_ring:'握力',F_floor:'垫上',G_calm:clip.forms?'动':'静'})[clip.category]||'舒展',btn);
      icon.setAttribute('aria-hidden','true');
      const main=el('span','lessonText',null,btn);
      el('b','',clip.title.replace(/（.*?）/g,''),main);
      el('small','',basic?(clip.category==='A_seated'?'坐姿 · 固定座椅':'站姿 · 无器械'):clip.categoryLabel.split('（')[0],main);
      el('span','lessonLength',lessonDuration(clip.durationSec)+'　›',btn);
      btn.onclick=()=>this.selectClip(clip.clipId);
    }
    if(tab==='calm'){
      const sheet=el('details','taijiSheet',null,card);
      el('summary','','二十四式顺序　·　约 3 分 32 秒',sheet);
      const grid=el('ol','',null,sheet);
      for(const f of getClipById('tai-chi-24').forms)el('li','',f.name,grid);
      el('p','','原地缩幅示意，便于记忆次序。转身、移步、蹬脚和独立都已简化。',sheet);
    }
    card.appendChild(el('small','lessonNote','动作未经专业复核。按舒适幅度活动，可随时停止。'));
    this.centerEl.appendChild(card);
    this._syncDurationOptions();
  }

  _timeButton(btn,clip){
    btn.dataset.needSeconds=String(clip.minRestSec);
    btn.dataset.readyLabel=btn.textContent;
    this._syncTimeButton(btn);
  }
  _syncTimeButton(btn){
    const paused=this.machine.hostPaused,need=Number(btn.dataset.needSeconds);
    const short=this.machine.remainingMs<need*1000;
    btn.disabled=short||paused||(this.view==='confirm'&&!this.confirmedEquipment);
    const label=paused?'休息已暂停':short?'剩余不足 '+need+' 秒':btn.dataset.readyLabel;
    if(btn.textContent!==label)btn.textContent=label;
  }
  _syncDurationOptions(){
    if(!this.active||!this.centerEl)return;
    if(this.view==='finished'||this.view==='confirm'){
      const btn=this.centerEl.querySelector('[data-need-seconds]');
      if(btn)this._syncTimeButton(btn);
      return;
    }
    if(this.view!=='selector'||this.quiet)return;
    const remain=this.machine.remainingMs/1000;
    if(this.lessonTab==='plan'&&this._planRefresh){
      this._planRefresh(true);
      return;
    }
    for(const btn of this.centerEl.querySelectorAll('[data-clip]')){
      const clip=getClipById(btn.dataset.clip);
      const disabled=remain<clip.minRestSec||this.machine.hostPaused;
      if(btn.disabled!==disabled){
        btn.disabled=disabled;
        btn.querySelector('.lessonLength').textContent=this.machine.hostPaused?'已暂停':
          disabled?'需 '+lessonDuration(clip.minRestSec):lessonDuration(clip.durationSec)+'　›';
      }
    }
  }

  // 选课/准备页只绘一次定格姿态，不启动第二个播放循环。
  async _drawPortrait(){
    const request=++this.portraitRequest;
    const choosing=this.view==='selector'||this.view==='confirm';
    const show=this.active&&this.personalUse&&choosing&&!this.quiet&&!this.staticFallback&&
      !this.machine.hidden&&window.innerWidth>=870&&window.innerHeight>=500;
    this.layer.classList.toggle('portrait',false);
    if(!show){
      if(choosing)this.canvasWrap.hidden=true;
      return;
    }
    const calm=this.view==='selector'&&this.lessonTab==='calm';
    const clip=this.view==='confirm'?this.selectedClip:getClipById(calm?'tai-chi-24':'stand-gentle-march');
    try{
      const mod=await import('./coachrig.js');
      if(request!==this.portraitRequest||!this.active||this.view==='player')return;
      this.canvasWrap.hidden=false;
      if(!this.stage)this._createStage(mod);
      const stage=this.stage;
      stage.setCameraPreset(clip.cameraPreset);
      stage.resize();
      const canvas=this.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
      stage.camera.setViewOffset(w,h,-w*.195,-h*.042,w,h);
      const showAt=clip.forms?33.3:this.view==='selector'?10.9:clip.keyframes[Math.min(2,clip.keyframes.length-1)].t;
      stage.renderSample(sampleClipAt(clip,showAt,{mirrored:this.mirrored}),{soft:true,hideInset:true});
      this.layer.classList.add('portrait');
    }catch{
      if(request===this.portraitRequest)this.canvasWrap.hidden=true;
    }
  }

  _createStage(mod){
    this.stage=new mod.CoachStage(this.canvas,{look:this.look,style:this.travelerStyle});
    if(!this._lostContext){
      this._lostContext=e=>{
        e.preventDefault();
        if(this.active)this._activateStaticFallback('三维画面暂不可用，已切换为图文提示。','webgl');
      };
      this.canvas.addEventListener('webglcontextlost',this._lostContext);
    }
  }

  _renderConfirm(clip) {
    const card = el('div', 'coachCard');
    card.classList.add('practiceMenu');
    card.append(
      el('span','lessonKicker',clip.categoryLabel.split('（')[0]+'　/　'+lessonDuration(clip.durationSec)),
      el('h1', '', clip.title.replace(/（.*?）/g,'')),
      el('p', '', '准备 '+clip.prepSec+' 秒　·　演示 '+clip.activeSec+' 秒　·　收势 '+clip.exitSec+' 秒'),
      el('p', '', clip.spaceHint+'。'+clip.supportHint)
    );
    if(this.playlist)el('b','planProgress','教练计划 · 第 '+(this.planIndex+1)+' / '+this.playlist.length+' 项',card);
    const list = el('div', 'coachCheckList');
    const checks = clip.equipmentChecks && clip.equipmentChecks.length ? clip.equipmentChecks : clip.prerequisites;
    const boxRefs = [];
    for (const item of checks) {
      const lbl = el('label', 'coachCheckItem');
      if (clip.requiresPerSessionConfirm) {
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = this.confirmedEquipment;
        cb.onchange = () => {
          this.confirmedEquipment = boxRefs.every(b => b.checked);
          this._syncTimeButton(startBtn);
        };
        boxRefs.push(cb);
        lbl.appendChild(cb);
      }
      lbl.appendChild(el('span', '', item));
      list.appendChild(lbl);
    }
    card.appendChild(list);

    card.appendChild(el('div', 'coachSafetyBox', `也可选择${clip.alternative.label}。${COACH_SAFETY_NOTICE.stopSignals}`));

    const row = el('div', 'coachControls spaced');
    const startBtn = el('button', 'coachBtn primary', this.staticFallback?'开始静帧示范':'准备好了 · 开始示范');
    startBtn.type = 'button';
    this._timeButton(startBtn,clip);
    startBtn.onclick = () => this.startSelectedClip();

    const backBtn = el('button', 'coachBtn', '返回重选');
    backBtn.type = 'button';
    backBtn.onclick = () => { this.view = 'selector'; this._renderView(); };

    const plainBtn = el('button', 'coachBtn', '只休息');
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
    phaseRow.append(this._phaseTagEl, this._sideTagEl);
    if(this.playlist)el('span','coachTag','计划 '+(this.planIndex+1)+' / '+this.playlist.length,phaseRow);
    if (clip.reviewStatus !== 'approved') {
      phaseRow.appendChild(el('span', 'coachTag warn', this.personalUse?'个人试用':'未审样片'));
    }

    this._captionMainEl = el('div', 'coachCaptionMain', '');
    this._captionSubEl = el('div', 'coachCaptionSub', '');
    capBox.append(phaseRow, this._captionMainEl, this._captionSubEl);
    this.playMeter=el('progress','lessonMeter',null,capBox);
    this.playMeter.max=1;
    this.playMeter.setAttribute('aria-label','演示进度');

    if (this.staticFallback) {
      // Static keyframe breakdown card (reduced motion / WebGL fallback / load > 3s)
      const card = el('div', 'coachCard');
      card.append(
        el('h1', '', `${clip.title} · 静帧分解`),
        el('p', '', this.staticReason || COACH_SAFETY_NOTICE.staticFallbackNotice)
      );
      const stepsWrap = el('div', 'coachStaticSteps');
      this._stepCards = clip.keyframes.map((kf,i) => {
        if(clip.forms&&i>0&&kf.formIndex>=0&&kf.formIndex===clip.keyframes[i-1].formIndex)return this._lastFormCard;
        const sc = el('div', 'coachStepCard');
        sc.append(el('b', '', kf.staticStepTitle), el('small', '', clip.forms?kf.subCaption:kf.caption));
        if(clip.forms)this._lastFormCard=sc;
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

    const pauseLabel = this.machine.mode === 'play'
      ? '暂停示范'
      : this.machine.needsReadyConfirm
        ? '确认已就位 · 继续示范'
        : '继续示范';
    const pauseBtn = el('button', 'coachBtn primary', pauseLabel);
    pauseBtn.type = 'button';
    pauseBtn.disabled = this.machine.hostPaused;
    pauseBtn.onclick = () => this.togglePauseClip();

    const skipBtn = el('button', 'coachBtn', '跳过');
    skipBtn.type = 'button';
    skipBtn.onclick = () => this.skipClip();

    const stopBtn = el('button', 'coachBtn danger', '停止并返回普通休息');
    stopBtn.type = 'button';
    stopBtn.onclick = () => this.stopToPlain();

    controls.append(pauseBtn, skipBtn, stopBtn);
    this.bottomBar.append(this._nextEl, controls);

    this._renderCurrentFrame();
  }

  _onKeyDown(e) {
    if (!this.active) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.keyCode === 229) return;
    if (isEditableTarget(e.target)) return; // NEVER hijack keys inside text inputs!

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.view === 'player') this.stopToPlain();
      else if (this.view === 'confirm') { this.view = 'selector'; this._renderView(); }
      else this.requestPlain();
      return;
    }
    if (e.code === 'Space' && this.view === 'player' && e.target?.tagName !== 'BUTTON') {
      e.preventDefault();
      this.togglePauseClip();
    }
  }

  deactivate() {
    this.portraitRequest++;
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
      playheadMs: this.machine.playheadMs,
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
    this.audio.dispose();
    if (this._mounted && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._boundKeyDown);
      window.removeEventListener('resize', this._boundResize);
      document.removeEventListener('visibilitychange', this._boundVis);
    }
    if (this.layer && this.layer.parentNode && !this.container) {
      this.layer.parentNode.removeChild(this.layer);
    }
    this._mounted = false;
  }
}
