// SPDX-License-Identifier: MPL-2.0
// Pure-JS, zero-DOM frame pacing, adaptive quality governor & lightweight telemetry for Forestime Walk.
// Decouples deliberate frame pacing waits from real render/frame-budget overruns (fixes R08).

export const DEFAULT_FPS_TARGETS = Object.freeze({
  panel: 8,
  softIdle: 7,
  softTour: 15,
  lowSeated: 16,
  lowFree: 23,
  autoSeated: 24,
  autoFree: 36,
  highSeated: 60,
  highFree: 60,
  cinematicSeated: 60,
  cinematicFree: 60,
  hidden: 0
});

export function resolveTargetFps(state = {}) {
  const {
    quality = 0,
    seated = false,
    panelOpen = false,
    soft = false,
    weekTour = false,
    flying = false,
    moving = false,
    dragging = false,
    autoMode = false,
    hidden = false
  } = state;

  if (hidden) return { targetFps: DEFAULT_FPS_TARGETS.hidden, modeKey: 'hidden', passive: true };
  if (panelOpen) return { targetFps: DEFAULT_FPS_TARGETS.panel, modeKey: 'panel', passive: true };
  if (soft && weekTour) return { targetFps: DEFAULT_FPS_TARGETS.softTour, modeKey: 'soft-tour', passive: true };
  if (soft && !flying && !moving && !dragging && !autoMode) {
    return { targetFps: DEFAULT_FPS_TARGETS.softIdle, modeKey: 'soft-idle', passive: true };
  }
  if (quality === 1) {
    return seated
      ? { targetFps: DEFAULT_FPS_TARGETS.lowSeated, modeKey: 'low-seated', passive: true }
      : { targetFps: DEFAULT_FPS_TARGETS.lowFree, modeKey: 'low-free', passive: false };
  }
  if (quality === 2) {
    return seated
      ? { targetFps: DEFAULT_FPS_TARGETS.highSeated, modeKey: 'high-seated', passive: true }
      : { targetFps: DEFAULT_FPS_TARGETS.highFree, modeKey: 'high-free', passive: false };
  }
  if (quality === 3) {
    return seated
      ? { targetFps: DEFAULT_FPS_TARGETS.cinematicSeated, modeKey: 'cinematic-seated', passive: true }
      : { targetFps: DEFAULT_FPS_TARGETS.cinematicFree, modeKey: 'cinematic-free', passive: false };
  }
  return seated
    ? { targetFps: DEFAULT_FPS_TARGETS.autoSeated, modeKey: 'auto-seated', passive: true }
    : { targetFps: DEFAULT_FPS_TARGETS.autoFree, modeKey: 'auto-free', passive: false };
}

export class FramePacer {
  constructor(options = {}) {
    this.maxDtSec = Number.isFinite(options.maxDtSec) && options.maxDtSec > 0 ? options.maxDtSec : 0.08;
    this.defaultDtSec = Number.isFinite(options.defaultDtSec) && options.defaultDtSec > 0 ? options.defaultDtSec : 0.016;
    this.wakeGapMs = Number.isFinite(options.wakeGapMs) && options.wakeGapMs > 0 ? options.wakeGapMs : 250;
    this.reset();
  }

  reset() {
    this._initialized = false;
    this._lastRenderMs = 0;
    this._lastCallbackMs = 0;
    this._nextDeadlineMs = 0;
    this._modeKey = '';
    this._targetFps = 0;
    this._pendingModeChanged = false;
    this._vSyncMs = 16.6667;
    this._vSyncSeeded = false;
  }

  get vSyncIntervalMs() {
    return this._vSyncMs;
  }

  shouldRender(nowMs, targetFps, modeKey = '') {
    const safeNow = Number.isFinite(nowMs) ? nowMs : 0;
    const safeFps = Number.isFinite(targetFps) && targetFps > 0 ? targetFps : 0;
    const modeChangedNow = this._initialized && (modeKey !== this._modeKey || safeFps !== this._targetFps);
    const modeChanged = modeChangedNow || this._pendingModeChanged;

    if (safeFps <= 0) {
      if (this._initialized) {
        if (modeChangedNow) this._pendingModeChanged = true;
        this._modeKey = modeKey;
        this._targetFps = 0;
        this._lastCallbackMs = safeNow;
      }
      return {
        render: false,
        dtSec: 0,
        targetIntervalMs: Infinity,
        rawDeltaMs: 0,
        vSyncIntervalMs: this._vSyncMs,
        modeChanged,
        woke: false
      };
    }

    const targetIntervalMs = 1000 / safeFps;

    // First callback after init or reset: render immediately and anchor deadline.
    if (!this._initialized) {
      this._initialized = true;
      this._lastRenderMs = safeNow;
      this._lastCallbackMs = safeNow;
      this._nextDeadlineMs = safeNow + targetIntervalMs;
      this._modeKey = modeKey;
      this._targetFps = safeFps;
      this._pendingModeChanged = false;
      return {
        render: true,
        dtSec: this.defaultDtSec,
        targetIntervalMs,
        rawDeltaMs: 0,
        vSyncIntervalMs: this._vSyncMs,
        modeChanged: false,
        woke: true
      };
    }

    const callbackGapMs = safeNow - this._lastCallbackMs;
    this._lastCallbackMs = safeNow;

    // Detect sleep/hidden wake or non-monotonic clock jump.
    const wakeThreshold = Math.max(this.wakeGapMs, targetIntervalMs * 4);
    if (callbackGapMs < 0 || callbackGapMs > wakeThreshold || safeNow < this._lastRenderMs) {
      const rawDeltaMs = Math.max(0, safeNow - this._lastRenderMs);
      this._lastRenderMs = safeNow;
      this._nextDeadlineMs = safeNow + targetIntervalMs;
      this._modeKey = modeKey;
      this._targetFps = safeFps;
      this._pendingModeChanged = false;
      return {
        render: true,
        dtSec: this.defaultDtSec,
        targetIntervalMs,
        rawDeltaMs,
        vSyncIntervalMs: this._vSyncMs,
        modeChanged,
        woke: true
      };
    }

    // Track actual display refresh interval from rAF callback deltas.
    if (callbackGapMs >= 3.5 && callbackGapMs <= 40) {
      if (!this._vSyncSeeded) {
        this._vSyncMs = callbackGapMs;
        this._vSyncSeeded = true;
      } else {
        this._vSyncMs = this._vSyncMs * 0.85 + callbackGapMs * 0.15;
      }
    }

    // Re-anchor deadline cleanly on mode or FPS target switch.
    if (modeChangedNow) {
      this._modeKey = modeKey;
      this._targetFps = safeFps;
      this._pendingModeChanged = true;
      this._nextDeadlineMs = Math.max(safeNow, this._lastRenderMs + targetIntervalMs);
    }

    // Nearest-vsync deadline check with fractional phase accumulator (eliminates long-term drift).
    const toleranceMs = Math.min(targetIntervalMs * 0.35, this._vSyncMs * 0.45);
    if (safeNow + toleranceMs < this._nextDeadlineMs) {
      return {
        render: false,
        dtSec: 0,
        targetIntervalMs,
        rawDeltaMs: Math.max(0, safeNow - this._lastRenderMs),
        vSyncIntervalMs: this._vSyncMs,
        modeChanged,
        woke: false
      };
    }

    const rawDeltaMs = Math.max(0, safeNow - this._lastRenderMs);
    const dtSec = rawDeltaMs > 0 ? Math.min(this.maxDtSec, rawDeltaMs / 1000) : this.defaultDtSec;
    this._lastRenderMs = safeNow;
    this._pendingModeChanged = false;

    // Advance phase-preserving deadline; resync only if real stall pushed us past a full interval.
    this._nextDeadlineMs += targetIntervalMs;
    if (this._nextDeadlineMs <= safeNow) {
      this._nextDeadlineMs = safeNow + targetIntervalMs;
    }

    return {
      render: true,
      dtSec,
      targetIntervalMs,
      rawDeltaMs,
      vSyncIntervalMs: this._vSyncMs,
      modeChanged,
      woke: false
    };
  }
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return +sorted[idx].toFixed(2);
}

// 只在近岛、均衡档且最近留有余量时，短暂提升交互帧率。与固定档/画质降载互相独立。
export class GardenMotion {
  constructor(){this.enabled=true;this.cooldown=0;this.reset();}
  reset(){this.hold=0;this.good=0;this.strikes=0;this.on=false;this.lastYaw=this.lastPitch=NaN;}
  choose(p,t,cfg,blocked,dragging,vsync){
    if(!this.enabled||blocked||cfg.modeKey!=='auto-free'||cfg.targetFps!==36||p.soft||
       p.renderPolicy==='fixed'||p.fpsScale<.999||p.dynamicLevel>0||!p.garden.near||
       p.flight.active||p.seated||p.garden.stroll||p.x<152||p.x>170||p.z<37||p.z>59||
       vsync>20||t<this.cooldown){
      if(this.good||this.hold)this.reset();
      return false;
    }
    const step=Math.abs(p.yaw-this.lastYaw)+Math.abs(p.pitch-this.lastPitch);
    this.lastYaw=p.yaw;this.lastPitch=p.pitch;
    if((step>.001&&step<.8)||dragging||p.keys.has('ArrowLeft')||p.keys.has('ArrowRight')){
      this.hold=t+360;
    }
    this.on=this.good>=10&&this.hold>t;
    if(this.on)cfg.targetFps=Math.min(60,Math.round(1000/Math.max(1,vsync)));
    return this.on;
  }
  sample(meta,work){
    if(!meta||!this.enabled)return;
    const gap=meta.rawDeltaMs||0;
    if(!meta.gardenBoost){
      if(gap>52||work>11)this.good=0;
      else this.good=Math.min(10,this.good+1);
      return;
    }
    if(gap>meta.targetIntervalMs*1.45||work>12)this.strikes++;
    else this.strikes=Math.max(0,this.strikes-.25);
    if(this.strikes>=3||work>32||gap>78){
      this.cooldown=meta.nowMs+4500;
      this.reset();
    }
  }
}

// 飞行跟手帧率与画质调节互斥。只在均衡档、实际运动并有预算时尝试更快刷新。
// 不衰减画质来换帧，超过预算先恢复常规节流，再由原画质调节器接手。
// 可选任务不争抢下一帧。连续超预算时保留必要地形、近景与主画面，
// 等平稳三帧后恢复离屏着色器准备。刷新慢但节奏稳定不视为过载。
export class FlightBudget {
  constructor(){this.reset();}
  reset(){this.pressure=0;this.hold=0;this.scale=1;}
  sample(work,target,meta){
    if(!meta||meta.hidden||meta.passive||!(target>0)){this.reset();return;}
    const refresh=meta.vSyncIntervalMs;
    const budget=Number.isFinite(refresh)&&refresh>=6&&refresh<=40?Math.max(refresh,target):target;
    // 75 Hz 输出 60 帧时部分帧天然相隔两个刷新周期，不能误判为掉帧。
    const quantized=refresh>=6&&refresh<=40?Math.ceil(target/refresh-.04)*refresh:target;
    const late=meta.rawDeltaMs>Math.max(budget*1.45,quantized)+1;
    const high=work>target*.78||late;
    if(high){
      this.pressure=Math.min(4,this.pressure+2);
      if(this.pressure>=3)this.hold=3;
    }else{
      if(this.hold)this.hold--;
      if(this.pressure)this.pressure--;
    }
    this.scale=this.hold ? 0 : this.pressure ? .5 : 1;
  }
}

export class FlightMotion {
  constructor(enabled=true){this.enabled=enabled;this.cooldown=0;this.boosted=0;this.fallbacks=0;this.reset();}
  reset(){this.good=0;this.strikes=0;this.on=false;this.hold=0;this.slowRefresh=0;this.lastYaw=this.lastPitch=NaN;}
  choose(p,t,cfg,blocked,dragging,vsync){
    const f=p.flight;
    // 60 Hz 偶尔漏一拍会把刷新估值从 16.7 推到 19.2 ms。已经提速时给估值
    // 两次回落机会，不为一次漏拍再经历十帧热身。持续低刷新和实际超支仍立即降回。
    if(vsync>19)this.slowRefresh++;else this.slowRefresh=0;
    const tooSlow=vsync>19&&(!this.on||vsync>21.5||this.slowRefresh>2);
    if(!this.enabled||blocked||cfg.modeKey!=='auto-free'||cfg.targetFps!==36||p.soft||
       p.quality!==0||p.renderPolicy==='fixed'||p.fpsScale<.999||p.dynamicLevel>0||
       f.phase!=='flying'||f.cruise||f.glide||f.cinematic?.active||p._warpTimer||p.replayLocked||
       tooSlow||t<this.cooldown){
      if(this.good||this.hold)this.reset();
      return false;
    }
    const turn=Math.abs(p.yaw-this.lastYaw)+Math.abs(p.pitch-this.lastPitch);
    this.lastYaw=p.yaw;this.lastPitch=p.pitch;
    if(dragging||turn>.001||f.speed>.8||Math.abs(f.vertical)>.6||
       p.keys.has('ArrowLeft')||p.keys.has('ArrowRight')||p.keys.has('SprintForward'))this.hold=t+360;
    this.on=this.hold>t&&this.good>=10;
    if(this.on)cfg.targetFps=60;
    return this.on;
  }
  sample(meta,work){
    if(!meta||!this.enabled||meta.passive||meta.hidden)return;
    const gap=meta.rawDeltaMs;
    if(!meta.flightBoost){
      this.good=gap>49||work>10?0:Math.min(10,this.good+1);
      return;
    }
    this.boosted++;
    this.strikes=gap>25||work>12?this.strikes+1:Math.max(0,this.strikes-.2);
    if(this.strikes>=3||gap>75||work>31){
      this.cooldown=meta.nowMs+4800;
      this.fallbacks++;
      this.reset();
    }
  }
}

export class QualityGovernor {
  constructor(options = {}) {
    this.minScale = Number.isFinite(options.minScale) ? options.minScale : 0.65;
    this.maxScale = Number.isFinite(options.maxScale) ? options.maxScale : 1.0;
    this.stepDown = Number.isFinite(options.stepDown) ? options.stepDown : 0.12;
    this.stepUp = Number.isFinite(options.stepUp) ? options.stepUp : 0.08;
    this.windowFrames = Number.isInteger(options.windowFrames) && options.windowFrames > 0 ? options.windowFrames : 36;
    this.downCooldown = Number.isInteger(options.downCooldown) && options.downCooldown >= 0 ? options.downCooldown : 3;
    this.upCooldown = Number.isInteger(options.upCooldown) && options.upCooldown >= 0 ? options.upCooldown : 2;
    this.recoverWindows = Number.isInteger(options.recoverWindows) && options.recoverWindows > 0 ? options.recoverWindows : 3;
    this.workOverloadRatio = Number.isFinite(options.workOverloadRatio) ? options.workOverloadRatio : 0.82;
    this.workHealthyRatio = Number.isFinite(options.workHealthyRatio) ? options.workHealthyRatio : 0.58;
    this.workResetRatio = Number.isFinite(options.workResetRatio) ? options.workResetRatio : 0.70;
    this.intervalOverloadRatio = Number.isFinite(options.intervalOverloadRatio) ? options.intervalOverloadRatio : 1.38;
    this.intervalOverloadMs = Number.isFinite(options.intervalOverloadMs) ? options.intervalOverloadMs : 10;
    this.intervalHealthyRatio = Number.isFinite(options.intervalHealthyRatio) ? options.intervalHealthyRatio : 1.18;
    this.intervalHealthyOverrunMs = Number.isFinite(options.intervalHealthyOverrunMs) ? options.intervalHealthyOverrunMs : 6;
    this.intervalResetRatio = Number.isFinite(options.intervalResetRatio) ? options.intervalResetRatio : 1.28;
    this.modeWarmupFrames = Number.isInteger(options.modeWarmupFrames) && options.modeWarmupFrames >= 0 ? options.modeWarmupFrames : 4;
    this.wakeWarmupFrames = Number.isInteger(options.wakeWarmupFrames) && options.wakeWarmupFrames >= 0 ? options.wakeWarmupFrames : 8;
    this.ringCapacity = Number.isInteger(options.ringCapacity) && options.ringCapacity >= 16 ? options.ringCapacity : 240;
    this.maxDynamicLevel = Number.isInteger(options.maxDynamicLevel) && options.maxDynamicLevel >= 1 ? options.maxDynamicLevel : 5;
    this.policy='balanced';
    this.reset();
  }

  setPolicy(value) {
    const next=value==='quality'||value==='fixed'?value:'balanced';
    if(next===this.policy)return false;
    this.policy=next;
    this.restoreClarity();
    return true;
  }

  restoreClarity() {
    const changed=this.scale!==1||this.dynamicLevel!==0;
    this.scale=1;
    this.dynamicLevel=0;
    this._cooldown=this._stressWindows=this._goodWindows=0;
    this._resetWindow();
    return changed;
  }

  reset() {
    this.scale = this.maxScale;
    this._stressWindows=0;
    this.dynamicLevel = 0;
    this.modeKey = '';
    this._passive = false;
    this._cooldown = 0;
    this._goodWindows = 0;
    this._warmupFrames = 0;
    this._resetWindow();
    // Lightweight ring buffer (pre-allocated typed arrays, zero per-frame allocation)
    this._intervals = new Float64Array(this.ringCapacity);
    this._works = new Float64Array(this.ringCapacity);
    this._ringHead = 0;
    this._ringCount = 0;
    this._over100msCount = 0;
    this._max3FrameBurstMs = 0;
    this._recent3 = [0, 0, 0];
    this._recent3Count = 0;
    this._transitions = [];
    this._warmStartMs = null;
    this._tileBuilds = new Float64Array(64);
    this._tileBuildHead = 0;
    this._tileBuildCount = 0;
    this._tileBuildTotal = 0;
  }

  recordTileBuild(ms) {
    if (!Number.isFinite(ms) || ms < 0 || ms > 60000) return;
    this._tileBuilds[this._tileBuildHead] = ms;
    this._tileBuildHead = (this._tileBuildHead + 1) % this._tileBuilds.length;
    if (this._tileBuildCount < this._tileBuilds.length) this._tileBuildCount++;
    this._tileBuildTotal++;
  }

  markWarmStart(ms) {
    if (this._warmStartMs === null && Number.isFinite(ms) && ms >= 0) {
      this._warmStartMs = +ms.toFixed(2);
    }
  }

  _resetWindow() {
    this._winFrames = 0;
    this._winWorkMs = 0;
    this._winRawMs = 0;
    this._winBudgetMs = 0;
    this._winOverrunMs = 0;
  }

  onModeChange(modeKey, passive = false) {
    const changed = this.modeKey !== '' && this.modeKey !== modeKey;
    this.modeKey = modeKey || '';
    this._passive = !!passive;
    this._resetWindow();
    if (changed) {
      this._warmupFrames = Math.max(this._warmupFrames, this.modeWarmupFrames);
      this._recent3Count = 0;
      this._recent3[0] = this._recent3[1] = this._recent3[2] = 0;
    }
  }

  clearWarmup() {
    this._warmupFrames = 0;
  }

  onWake() {
    this._stressWindows=this._goodWindows=0;
    this._resetWindow();
    this._warmupFrames = Math.max(this._warmupFrames, this.wakeWarmupFrames);
    this._recent3Count = 0;
    this._recent3[0] = this._recent3[1] = this._recent3[2] = 0;
  }

  _recordTelemetry(rawDeltaMs, workMs, targetIntervalMs, effectivePassive) {
    const validRaw = Number.isFinite(rawDeltaMs) && rawDeltaMs > 0 && rawDeltaMs < 2000;
    const validWork = Number.isFinite(workMs) && workMs >= 0 && workMs < 2000;
    if (!validRaw && !validWork) return;
    const iv = validRaw ? rawDeltaMs : 0;
    const wk = validWork ? workMs : 0;
    const safeTarget = Number.isFinite(targetIntervalMs) && targetIntervalMs > 0 && targetIntervalMs < 2000 ? targetIntervalMs : 1000 / 36;
    this._intervals[this._ringHead] = iv;
    this._works[this._ringHead] = wk;
    this._ringHead = (this._ringHead + 1) % this.ringCapacity;
    if (this._ringCount < this.ringCapacity) this._ringCount++;
    if (validRaw) {
      const spikeThreshold = effectivePassive ? Math.max(100, safeTarget * 1.5) : 100;
      if (iv > spikeThreshold) this._over100msCount++;
      if (safeTarget <= 90) {
        if (this._recent3Count < 3) {
          this._recent3[this._recent3Count++] = iv;
        } else {
          this._recent3[0] = this._recent3[1];
          this._recent3[1] = this._recent3[2];
          this._recent3[2] = iv;
        }
        if (this._recent3Count === 3) {
          const burst = this._recent3[0] + this._recent3[1] + this._recent3[2];
          if (burst > this._max3FrameBurstMs) this._max3FrameBurstMs = burst;
        }
      }
    }
  }

  recordFrame(sample = {}) {
    const {
      nowMs = 0,
      targetIntervalMs = 1000 / 36,
      rawDeltaMs = 0,
      workMs = 0,
      quality = 0,
      passive = undefined,
      hidden = false,
      soft = false,
      vSyncIntervalMs = 16.6667,
      modeKey = undefined
    } = sample;

    const effectivePassive = passive !== undefined ? !!passive : this._passive;

    if (modeKey !== undefined && modeKey !== this.modeKey) {
      this.onModeChange(modeKey, effectivePassive);
    }

    if (!hidden) {
      this._recordTelemetry(rawDeltaMs, workMs, targetIntervalMs, effectivePassive);
    }

    // Manual quality presets (quality !== 0) are NEVER altered by auto governor.
    if (quality !== 0 || this.policy==='fixed') {
      this._resetWindow();
      return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
    }

    // Never downgrade or accumulate load during idle/seated/panel/hidden/soft modes.
    if (hidden || soft || effectivePassive) {
      this._stressWindows=0;
      this._resetWindow();
      return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
    }

    // Skip warmup frames right after wake or mode transitions.
    if (this._warmupFrames > 0) {
      this._warmupFrames--;
      return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
    }

    const safeTargetMs = Number.isFinite(targetIntervalMs) && targetIntervalMs > 0 && targetIntervalMs < 2000
      ? targetIntervalMs
      : 1000 / 36;
    const safeVSyncMs = Number.isFinite(vSyncIntervalMs) && vSyncIntervalMs > 0 && vSyncIntervalMs < 100
      ? vSyncIntervalMs
      : 16.6667;
    const budgetMs = Math.max(safeTargetMs, safeVSyncMs);
    const safeWorkMs = Number.isFinite(workMs) && workMs >= 0 ? workMs : 0;
    const safeRawMs = Number.isFinite(rawDeltaMs) && rawDeltaMs > 0 ? rawDeltaMs : safeTargetMs;

    this._winFrames++;
    this._winWorkMs += safeWorkMs;
    this._winRawMs += safeRawMs;
    this._winBudgetMs += budgetMs;
    this._winOverrunMs += Math.max(0, safeRawMs - budgetMs);

    if (this._winFrames < this.windowFrames) {
      return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
    }

    const n = this._winFrames;
    const avgWork = this._winWorkMs / n;
    const avgRaw = this._winRawMs / n;
    const avgBudget = this._winBudgetMs / n;
    const avgOverrun = this._winOverrunMs / n;
    const workRatio = avgWork / avgBudget;
    const overrunRatio = avgRaw / avgBudget;
    this._resetWindow();

    if (this._cooldown > 0) this._cooldown--;

    const workOverloaded = workRatio > this.workOverloadRatio;
    const intervalOverloaded = overrunRatio > this.intervalOverloadRatio && avgOverrun > this.intervalOverloadMs;

    // Keep the base model, shadow and reflection profile intact. Three consecutive
    // busy windows allow one resolution step while moving, never below 95%.
    if(this.policy==='quality'){
      const busy=workOverloaded||intervalOverloaded;
      this._stressWindows=busy?this._stressWindows+1:0;
      this._goodWindows=!busy&&workRatio<this.workResetRatio&&overrunRatio<this.intervalResetRatio?this._goodWindows+1:0;
      const prev=this.scale;
      if(this._stressWindows>=3&&this._cooldown===0)this.scale=.95;
      if(this._goodWindows>=5&&this._cooldown===0)this.scale=1;
      const changed=prev!==this.scale;
      const direction=changed?(prev>this.scale?'down':'up'):'none';
      if(changed){
        this._cooldown=3;
        if(this._transitions.length>=64)this._transitions.shift();
        this._transitions.push({t:nowMs,from:prev,to:this.scale,fromLevel:0,toLevel:0,direction,modeKey:this.modeKey});
      }
      return {changed,scale:this.scale,dynamicLevel:0,direction};
    }

    if ((workOverloaded || intervalOverloaded) && (this.scale > this.minScale || this.dynamicLevel < this.maxDynamicLevel)) {
      const prev = this.scale;
      const prevLevel = this.dynamicLevel;
      this.scale = Math.max(this.minScale, +(this.scale - this.stepDown).toFixed(2));
      this.dynamicLevel = Math.min(this.maxDynamicLevel, this.dynamicLevel + 1);
      this._goodWindows = 0;
      this._cooldown = this.downCooldown;
      if (this.scale !== prev || this.dynamicLevel !== prevLevel) {
        if (this._transitions.length >= 64) this._transitions.shift();
        this._transitions.push({
          t: Number.isFinite(nowMs) ? +nowMs.toFixed(1) : 0,
          from: prev,
          to: this.scale,
          fromLevel: prevLevel,
          toLevel: this.dynamicLevel,
          direction: 'down',
          workRatio: +workRatio.toFixed(3),
          overrunRatio: +overrunRatio.toFixed(3),
          modeKey: this.modeKey
        });
        return { changed: true, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'down' };
      }
      return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
    }

    const workHealthy = workRatio <= this.workHealthyRatio;
    const intervalHealthy = overrunRatio <= this.intervalHealthyRatio && avgOverrun <= this.intervalHealthyOverrunMs;

    if (workHealthy && intervalHealthy && (this.scale < this.maxScale || this.dynamicLevel > 0)) {
      this._goodWindows++;
      if (this._goodWindows >= this.recoverWindows && this._cooldown <= 0) {
        const prev = this.scale;
        const prevLevel = this.dynamicLevel;
        this.scale = Math.min(this.maxScale, +(this.scale + this.stepUp).toFixed(2));
        this.dynamicLevel = Math.max(0, this.dynamicLevel - 1);
        this._goodWindows = 0;
        this._cooldown = this.upCooldown;
        if (this.scale !== prev || this.dynamicLevel !== prevLevel) {
          if (this._transitions.length >= 64) this._transitions.shift();
          this._transitions.push({
            t: Number.isFinite(nowMs) ? +nowMs.toFixed(1) : 0,
            from: prev,
            to: this.scale,
            fromLevel: prevLevel,
            toLevel: this.dynamicLevel,
            direction: 'up',
            workRatio: +workRatio.toFixed(3),
            overrunRatio: +overrunRatio.toFixed(3),
            modeKey: this.modeKey
          });
          return { changed: true, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'up' };
        }
      }
    } else if (workRatio >= this.workResetRatio || overrunRatio >= this.intervalResetRatio) {
      this._goodWindows = 0;
    }

    return { changed: false, scale: this.scale, dynamicLevel: this.dynamicLevel, direction: 'none' };
  }

  getTelemetry() {
    const count = this._ringCount;
    const ivs = [];
    const wks = [];
    for (let i = 0; i < count; i++) {
      if (this._intervals[i] > 0) ivs.push(this._intervals[i]);
      wks.push(this._works[i]);
    }
    ivs.sort((a, b) => a - b);
    wks.sort((a, b) => a - b);
    let tileBuildAvgMs = 0;
    if (this._tileBuildCount > 0) {
      let sum = 0;
      for (let i = 0; i < this._tileBuildCount; i++) sum += this._tileBuilds[i];
      tileBuildAvgMs = +(sum / this._tileBuildCount).toFixed(2);
    }
    return {
      samples: count,
      p50IntervalMs: percentile(ivs, 0.50),
      p95IntervalMs: percentile(ivs, 0.95),
      p99IntervalMs: percentile(ivs, 0.99),
      p50WorkMs: percentile(wks, 0.50),
      p95WorkMs: percentile(wks, 0.95),
      over100msCount: this._over100msCount,
      max3FrameBurstMs: +this._max3FrameBurstMs.toFixed(2),
      scale: this.scale,
      dynamicLevel: this.dynamicLevel,
      warmStartMs: this._warmStartMs,
      tileBuildAvgMs,
      tileBuildCount: this._tileBuildTotal,
      transitions: this._transitions.map(tr => ({ ...tr })),
      modeKey: this.modeKey
    };
  }
}

// W24 pure-JS chunk pre-warming helper along movement velocity vector (returns extra tile index or null).
export function pickPrewarmTile(z, velocityZ, tileLength = 40, worldLength = 132, radius = 2) {
  if (!Number.isFinite(z) || !Number.isFinite(velocityZ) || Math.abs(velocityZ) < 1.2) return null;
  const centre = Math.floor(-z / tileLength);
  const dir = velocityZ < 0 ? 1 : -1; // moving deeper (-z) increases tile index k
  const candidate = centre + dir * (radius + 1);
  const maxK = Math.ceil(Math.max(132, worldLength) / tileLength) + 1;
  if (candidate < -1 || candidate > maxK) return null;
  return candidate;
}
