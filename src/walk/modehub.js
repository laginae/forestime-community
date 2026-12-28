// SPDX-License-Identifier: MPL-2.0
// A04: Unified 3D interaction, camera, input, and audio mode coordinator (v1.30-v1.33).
// Pure ES module (zero DOM, zero Three.js) so desktop, web-share, and unit tests share one arbiter.

export const TOP_SURFACES = Object.freeze({
  LIVE: 'live',
  SAMPLE: 'sample',
  REPLAY: 'replay',
  COACH: 'coach'
});

export const LIVE_MODES = Object.freeze({
  WALK: 'walk',
  DECORATE: 'decorate',
  STUDY: 'study',
  READ: 'read',
  BOAT: 'boat',
  FISH: 'fish',
  BIKE: 'bike'
});

const VALID_SURFACES = new Set(Object.values(TOP_SURFACES));
const VALID_LIVE_MODES = new Set(Object.values(LIVE_MODES));

export const DEFAULT_MODE_POLICIES = Object.freeze({
  [LIVE_MODES.WALK]: Object.freeze({
    keyboard: 'walk',
    pointer: 'walk',
    camera: 'walk',
    locomotion: 'walk',
    audioDuck: 0,
    exclusive: false,
    parkPet: false
  }),
  [LIVE_MODES.DECORATE]: Object.freeze({
    keyboard: 'decorate',
    pointer: 'decorate',
    camera: 'decorate',
    locomotion: 'none',
    audioDuck: 0.22,
    exclusive: true,
    parkPet: true
  }),
  [LIVE_MODES.STUDY]: Object.freeze({
    keyboard: 'study',
    pointer: 'study',
    camera: 'study',
    locomotion: 'none',
    audioDuck: 0.32,
    exclusive: true,
    parkPet: true
  }),
  [LIVE_MODES.READ]: Object.freeze({
    keyboard: 'read',
    pointer: 'read',
    camera: 'read',
    locomotion: 'none',
    audioDuck: 0.55,
    exclusive: true,
    parkPet: true
  }),
  [LIVE_MODES.BOAT]: Object.freeze({
    keyboard: 'boat',
    pointer: 'boat',
    camera: 'boat',
    locomotion: 'boat',
    audioDuck: 0,
    exclusive: true,
    parkPet: true
  }),
  [LIVE_MODES.FISH]: Object.freeze({
    keyboard: 'fish',
    pointer: 'fish',
    camera: 'fish',
    locomotion: 'none',
    audioDuck: 0.15,
    exclusive: true,
    parkPet: true
  }),
  [LIVE_MODES.BIKE]: Object.freeze({
    keyboard: 'bike',
    pointer: 'bike',
    camera: 'bike',
    locomotion: 'bike',
    audioDuck: 0,
    exclusive: true,
    parkPet: true
  })
});

function surfaceAudioDuck(surface, modePolicy) {
  if (surface === TOP_SURFACES.COACH) return 1.0;
  if (surface !== TOP_SURFACES.LIVE) return 0;
  return modePolicy ? modePolicy.audioDuck : 0;
}

export class ModeHub {
  constructor(opts = {}) {
    this._onReleaseInputs = typeof opts.onReleaseInputs === 'function' ? opts.onReleaseInputs : null;
    this._onAudioDuck = typeof opts.onAudioDuck === 'function' ? opts.onAudioDuck : null;
    this._onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : null;
    this._onBreakEnd = typeof opts.onBreakEnd === 'function' ? opts.onBreakEnd : null;

    this.surface = TOP_SURFACES.LIVE;
    this.liveMode = LIVE_MODES.WALK;
    this.sessionId = 1;
    this.revision = 0;
    this.requestSeq = 0;
    this.photoPrivacy = true;
    this.disposed = false;

    this._layers = new Map();
    this._subModes = new Map();
    this._hooks = new Map();
    this._audioDuck = 0;
    this._ownership = {
      surface: TOP_SURFACES.LIVE,
      liveMode: LIVE_MODES.WALK,
      keyboard: 'walk',
      pointer: 'walk',
      camera: 'walk',
      locomotion: 'walk',
      audioDuck: 0,
      locked: false
    };
  }

  nextRequestSeq() {
    this.requestSeq += 1;
    return this.requestSeq;
  }

  syncRevision(rev) {
    if (Number.isSafeInteger(rev) && rev >= 0) {
      this.revision = rev;
    }
    return this.revision;
  }

  bumpSession(reason = 'session') {
    this.sessionId += 1;
    this.emitHook('session-change', { sessionId: this.sessionId, reason });
    return this.sessionId;
  }

  createGuard(meta = null) {
    const capturedSession = this.sessionId;
    const capturedSurface = this.surface;
    const capturedMode = this.liveMode;
    const capturedRev = this.revision;
    const capturedSeq = this.nextRequestSeq();
    const hub = this;
    return {
      sessionId: capturedSession,
      surface: capturedSurface,
      liveMode: capturedMode,
      revision: capturedRev,
      requestSeq: capturedSeq,
      meta,
      isCurrent(checkOpts) {
        if (hub.disposed) return false;
        if (hub.sessionId !== capturedSession) return false;
        if (!checkOpts || checkOpts.matchSurface !== false) {
          if (hub.surface !== capturedSurface) return false;
        }
        if (!checkOpts || checkOpts.matchMode !== false) {
          if (hub.liveMode !== capturedMode) return false;
        }
        if (checkOpts && checkOpts.matchRevision && hub.revision !== capturedRev) {
          return false;
        }
        return true;
      }
    };
  }

  isStaleCallback(guard, checkOpts) {
    return !guard || typeof guard.isCurrent !== 'function' || !guard.isCurrent(checkOpts);
  }

  registerLayer(id, spec) {
    if (!id || !spec || typeof spec.isOpen !== 'function' || typeof spec.close !== 'function') {
      return () => {};
    }
    const entry = {
      id: String(id),
      priority: Number.isFinite(spec.priority) ? spec.priority : 10,
      isOpen: spec.isOpen,
      close: spec.close
    };
    this._layers.set(entry.id, entry);
    return () => {
      if (this._layers.get(entry.id) === entry) this._layers.delete(entry.id);
    };
  }

  unregisterLayer(id) {
    this._layers.delete(String(id));
  }

  registerSubMode(mode, handlers = {}) {
    if (!VALID_LIVE_MODES.has(mode)) return () => {};
    const policy = Object.freeze({
      ...(DEFAULT_MODE_POLICIES[mode] || DEFAULT_MODE_POLICIES[LIVE_MODES.WALK]),
      ...(handlers.policy || {})
    });
    const entry = {
      mode,
      policy,
      onEnter: typeof handlers.onEnter === 'function' ? handlers.onEnter : null,
      onExit: typeof handlers.onExit === 'function' ? handlers.onExit : null,
      onEscape: typeof handlers.onEscape === 'function' ? handlers.onEscape : null,
      onBlur: typeof handlers.onBlur === 'function' ? handlers.onBlur : null,
      onBreakEnd: typeof handlers.onBreakEnd === 'function' ? handlers.onBreakEnd : null,
      onContextLost: typeof handlers.onContextLost === 'function' ? handlers.onContextLost : null
    };
    this._subModes.set(mode, entry);
    if (this.liveMode === mode) this._syncOwnership();
    return () => {
      if (this._subModes.get(mode) === entry) this._subModes.delete(mode);
    };
  }

  onHook(eventName, fn) {
    if (!eventName || typeof fn !== 'function') return () => {};
    let set = this._hooks.get(eventName);
    if (!set) {
      set = new Set();
      this._hooks.set(eventName, set);
    }
    set.add(fn);
    return () => {
      const s = this._hooks.get(eventName);
      if (s) {
        s.delete(fn);
        if (s.size === 0) this._hooks.delete(eventName);
      }
    };
  }

  emitHook(eventName, payload) {
    const set = this._hooks.get(eventName);
    if (!set || set.size === 0) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[ModeHub] hook error for ' + eventName, err);
      }
    }
  }

  _getPolicy(mode = this.liveMode) {
    const reg = this._subModes.get(mode);
    if (reg && reg.policy) return reg.policy;
    return DEFAULT_MODE_POLICIES[mode] || DEFAULT_MODE_POLICIES[LIVE_MODES.WALK];
  }

  _syncOwnership() {
    const o = this._ownership;
    o.surface = this.surface;
    o.liveMode = this.liveMode;
    if (this.surface === TOP_SURFACES.COACH) {
      o.keyboard = 'coach';
      o.pointer = 'coach';
      o.camera = 'coach';
      o.locomotion = 'none';
      o.locked = true;
    } else if (this.surface === TOP_SURFACES.REPLAY) {
      o.keyboard = 'replay';
      o.pointer = 'replay';
      o.camera = 'replay';
      o.locomotion = 'none';
      o.locked = true;
    } else if (this.surface === TOP_SURFACES.SAMPLE) {
      const p = this._getPolicy(this.liveMode);
      o.keyboard = p.keyboard;
      o.pointer = p.pointer;
      o.camera = p.camera;
      o.locomotion = p.locomotion;
      o.locked = this.liveMode !== LIVE_MODES.WALK;
    } else {
      const p = this._getPolicy(this.liveMode);
      o.keyboard = p.keyboard;
      o.pointer = p.pointer;
      o.camera = p.camera;
      o.locomotion = p.locomotion;
      o.locked = this.liveMode !== LIVE_MODES.WALK;
    }
    const nextDuck = surfaceAudioDuck(this.surface, this._getPolicy(this.liveMode));
    o.audioDuck = nextDuck;
    if (nextDuck !== this._audioDuck) {
      this._audioDuck = nextDuck;
      this._onAudioDuck?.(nextDuck, o);
      this.emitHook('audio-duck-change', { duck: nextDuck, surface: this.surface, liveMode: this.liveMode });
    }
    return o;
  }

  getOwnership() {
    return this._ownership;
  }

  owns(domain, claimant) {
    if (!domain || !claimant) return false;
    return this._ownership[domain] === claimant;
  }

  canEnterLiveMode(targetMode, opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    if (!VALID_LIVE_MODES.has(targetMode)) return { ok: false, reason: 'invalid-mode' };
    if (this.surface === TOP_SURFACES.COACH) return { ok: false, reason: 'coach-active' };
    if (this.surface === TOP_SURFACES.REPLAY) return { ok: false, reason: 'replay-active' };
    if (this.surface === TOP_SURFACES.SAMPLE && targetMode !== LIVE_MODES.WALK && !opts.allowSample) {
      return { ok: false, reason: 'sample-active' };
    }
    if (this.liveMode !== LIVE_MODES.WALK && this.liveMode !== targetMode && opts.blockSwitch) {
      return { ok: false, reason: 'exclusive-lock:' + this.liveMode };
    }
    return { ok: true, reason: '' };
  }

  setSurface(nextSurface, opts = {}) {
    if (this.disposed || !VALID_SURFACES.has(nextSurface)) {
      return { ok: false, reason: 'invalid-surface' };
    }
    const prevSurface = this.surface;
    if (prevSurface === nextSurface && !opts.force) {
      return { ok: true, changed: false, surface: this.surface, sessionId: this.sessionId };
    }

    if (this.liveMode !== LIVE_MODES.WALK) {
      this.exitLiveMode(opts.reason || ('surface:' + nextSurface), { immediate: true, silentSurface: true });
    }
    this.closeAllLayers(opts.reason || ('surface:' + nextSurface));
    this._releaseInputs('surface:' + nextSurface);

    this.surface = nextSurface;
    this.sessionId += 1;
    this._syncOwnership();

    const detail = { from: prevSurface, to: nextSurface, sessionId: this.sessionId, reason: opts.reason || 'surface' };
    this.emitHook('surface-change', detail);
    this._onStateChange?.(this.getSnapshot(), detail);
    return { ok: true, changed: true, surface: this.surface, sessionId: this.sessionId };
  }

  enterLiveMode(targetMode, opts = {}) {
    const check = this.canEnterLiveMode(targetMode, opts);
    if (!check.ok) return { ok: false, reason: check.reason, liveMode: this.liveMode };

    const prevMode = this.liveMode;
    if (prevMode === targetMode && !opts.force) {
      return { ok: true, changed: false, liveMode: this.liveMode, sessionId: this.sessionId };
    }

    const nextPolicy = this._getPolicy(targetMode);
    this.emitHook('before-mode-change', {
      from: prevMode,
      to: targetMode,
      surface: this.surface,
      parkPet: !!nextPolicy.parkPet,
      reason: opts.reason || 'enter'
    });

    if (prevMode !== LIVE_MODES.WALK && prevMode !== targetMode) {
      const prevHandler = this._subModes.get(prevMode);
      try {
        prevHandler?.onExit?.({ nextMode: targetMode, immediate: true, reason: opts.reason || 'switch' });
      } catch (err) {
        console.error('[ModeHub] sub-mode exit error:', prevMode, err);
      }
    }

    this._releaseInputs('mode:' + targetMode);
    this.liveMode = targetMode;
    this.sessionId += 1;
    this._syncOwnership();

    const nextHandler = this._subModes.get(targetMode);
    if (nextHandler && nextHandler.onEnter) {
      try {
        nextHandler.onEnter({ prevMode, sessionId: this.sessionId, opts });
      } catch (err) {
        console.error('[ModeHub] sub-mode enter error:', targetMode, err);
      }
    }

    const detail = {
      from: prevMode,
      to: targetMode,
      surface: this.surface,
      sessionId: this.sessionId,
      parkPet: !!nextPolicy.parkPet,
      reason: opts.reason || 'enter'
    };
    this.emitHook('after-mode-change', detail);
    this._onStateChange?.(this.getSnapshot(), detail);
    return { ok: true, changed: true, liveMode: this.liveMode, sessionId: this.sessionId };
  }

  exitLiveMode(reason = 'exit', opts = {}) {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    const prevMode = this.liveMode;
    if (prevMode === LIVE_MODES.WALK) {
      return { ok: true, changed: false, liveMode: LIVE_MODES.WALK, sessionId: this.sessionId };
    }

    this.emitHook('before-mode-change', {
      from: prevMode,
      to: LIVE_MODES.WALK,
      surface: this.surface,
      parkPet: false,
      reason
    });

    const prevHandler = this._subModes.get(prevMode);
    this.liveMode = LIVE_MODES.WALK;
    this.sessionId += 1;
    this._releaseInputs('exit:' + prevMode);
    this._syncOwnership();

    try {
      prevHandler?.onExit?.({
        nextMode: LIVE_MODES.WALK,
        immediate: !!opts.immediate,
        reason
      });
    } catch (err) {
      console.error('[ModeHub] sub-mode exit error:', prevMode, err);
    }

    const detail = {
      from: prevMode,
      to: LIVE_MODES.WALK,
      surface: this.surface,
      sessionId: this.sessionId,
      parkPet: false,
      reason
    };
    this.emitHook('after-mode-change', detail);
    if (!opts.silentSurface) this._onStateChange?.(this.getSnapshot(), detail);
    return { ok: true, changed: true, prevMode, liveMode: LIVE_MODES.WALK, sessionId: this.sessionId };
  }

  // 同一时间只允许一个侧栏。保留相机层，避免第二个侧栏覆盖第一个的退出入口。
  selectDrawer(id) {
    return this.closeAllLayers('switch-drawer', layer => layer.id !== id && layer.id !== 'home-camera');
  }

  closeAllLayers(reason = 'close-all', include = null) {
    const ordered = Array.from(this._layers.values()).sort((a, b) => b.priority - a.priority);
    const closed = [];
    for (let i = 0; i < ordered.length; i++) {
      const layer = ordered[i];
      try {
        if ((!include || include(layer)) && layer.isOpen()) {
          layer.close({ reason, immediate: true });
          closed.push(layer.id);
        }
      } catch (err) {
        console.error('[ModeHub] layer close error:', layer.id, err);
      }
    }
    return closed;
  }

  handleEscape() {
    if (this.disposed) return { handled: false, action: 'disposed' };
    const ordered = Array.from(this._layers.values()).sort((a, b) => b.priority - a.priority);
    for (let i = 0; i < ordered.length; i++) {
      const layer = ordered[i];
      let open = false;
      try {
        open = !!layer.isOpen();
      } catch {
        open = false;
      }
      if (open) {
        try {
          layer.close({ reason: 'esc', immediate: false });
        } catch (err) {
          console.error('[ModeHub] layer esc error:', layer.id, err);
        }
        return { handled: true, action: 'close-layer', target: layer.id };
      }
    }

    if (this.liveMode !== LIVE_MODES.WALK) {
      const mode = this.liveMode;
      const handler = this._subModes.get(mode);
      if (handler && handler.onEscape) {
        try {
          const consumed = handler.onEscape();
          if (consumed) return { handled: true, action: 'submode-escape', target: mode };
        } catch (err) {
          console.error('[ModeHub] submode esc error:', mode, err);
        }
      }
      this.exitLiveMode('esc');
      return { handled: true, action: 'exit-submode', target: mode };
    }

    return { handled: false, action: 'passthrough', target: null };
  }

  _releaseInputs(reason) {
    try {
      this._onReleaseInputs?.(reason);
    } catch (err) {
      console.error('[ModeHub] release inputs error:', err);
    }
  }

  handleBlur(reason = 'blur') {
    if (this.disposed) return;
    this._releaseInputs(reason);
    const handler = this._subModes.get(this.liveMode);
    try {
      handler?.onBlur?.({ reason });
    } catch (err) {
      console.error('[ModeHub] blur handler error:', err);
    }
    this.emitHook('blur', { reason, surface: this.surface, liveMode: this.liveMode });
  }

  handleVisibilityChange(hidden) {
    if (hidden) this.handleBlur('hidden');
    else this.emitHook('visible', { surface: this.surface, liveMode: this.liveMode });
  }

  handleContextLost() {
    if (this.disposed) return;
    this.sessionId += 1;
    this._releaseInputs('context-lost');
    const prevMode = this.liveMode;
    const handler = this._subModes.get(prevMode);
    try {
      handler?.onContextLost?.();
    } catch (err) {
      console.error('[ModeHub] context-lost error:', err);
    }
    this.closeAllLayers('context-lost');
    if (this.liveMode !== LIVE_MODES.WALK) {
      this.exitLiveMode('context-lost', { immediate: true });
    }
    this.emitHook('context-lost', { prevMode, sessionId: this.sessionId });
  }

  // Unconditionally preempts all sub-modes & layers so break-end reminder is NEVER blocked.
  forceExitToBreakEnd(reason = 'break-end') {
    if (this.disposed) return { ok: false, reason: 'disposed' };
    const prevMode = this.liveMode;
    const prevSurface = this.surface;
    const closedLayers = this.closeAllLayers(reason);

    for (const entry of this._subModes.values()) {
      if (entry.onBreakEnd) {
        try {
          entry.onBreakEnd({ reason, immediate: true });
        } catch (err) {
          console.error('[ModeHub] break-end hook error:', entry.mode, err);
        }
      }
    }

    if (this.liveMode !== LIVE_MODES.WALK) {
      this.exitLiveMode(reason, { immediate: true });
    } else {
      this.sessionId += 1;
      this._releaseInputs(reason);
      this._syncOwnership();
    }

    const detail = { prevSurface, prevMode, closedLayers, sessionId: this.sessionId, reason };
    this.emitHook('break-end', detail);
    this._onBreakEnd?.(detail);
    this._onStateChange?.(this.getSnapshot(), detail);
    return { ok: true, ...detail };
  }

  setPhotoPrivacy(active, reason = 'photo') {
    const next = !!active;
    const changed = this.photoPrivacy !== next;
    this.photoPrivacy = next;
    this.emitHook('privacy-change', { active: next, changed, reason });
    return { active: next, changed };
  }

  getSnapshot() {
    return {
      surface: this.surface,
      liveMode: this.liveMode,
      sessionId: this.sessionId,
      revision: this.revision,
      requestSeq: this.requestSeq,
      photoPrivacy: this.photoPrivacy,
      ownership: { ...this._ownership }
    };
  }

  dispose() {
    if (this.disposed) return;
    this.closeAllLayers('dispose');
    if (this.liveMode !== LIVE_MODES.WALK) {
      this.exitLiveMode('dispose', { immediate: true, silentSurface: true });
    }
    this.disposed = true;
    this._layers.clear();
    this._subModes.clear();
    this._hooks.clear();
  }
}
