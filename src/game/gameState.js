/**
 * The game-state machine: one place that answers "may the player walk / interact / open a menu /
 * meet a wild Copollamon / save right now?".
 *
 * States (highest priority first):
 *   TRANSITION    a room fade or battle-start swirl is running (a TRANSITION hold is held)
 *   LOADING / TITLE / INTRO / BATTLE / EVOLUTION / HALL_OF_FAME   from `state.mode`
 *   FIELD_SCRIPT  field mode, but a scripted sequence owns the player (fishing cast, HM use,
 *                 Nurse heal, Safari encounter hand-off, a world cutscene)
 *   OVERLAY       field mode with a menu / dialogue / modal open
 *   FIELD         free roaming
 *
 * `state.mode` stays the coarse mode (OVERWORLD / INTERIOR / BATTLE / ...); the transient states
 * are *holds* entered with `hold()` / `run()` and always released in a `finally`, so a thrown
 * error can't leave the game stuck. FIELD_SCRIPT holds also have a watchdog: one that is still
 * held after `watchdogMs` with nothing on screen (no overlay, no cutscene) is released with a
 * warning instead of soft-locking the field.
 *
 * The module is pure (no DOM, no three.js, no game imports) so it can be unit-tested; the game
 * wires the probes in with `configure()` (state.js: mode; overlays.js: overlays, cutscenes,
 * input focus) and the save writer with `setSaveWriter()` (saveFlow.js).
 *
 * The input router (src/engine/input.js) still decides which layer gets a key; this machine
 * gates what the *world* may do with it, plus encounters, story triggers and saves.
 */

export const GS = Object.freeze({
  LOADING: 'LOADING',
  TITLE: 'TITLE',
  INTRO: 'INTRO',
  FIELD: 'FIELD',
  FIELD_SCRIPT: 'FIELD_SCRIPT',
  OVERLAY: 'OVERLAY',
  TRANSITION: 'TRANSITION',
  BATTLE: 'BATTLE',
  EVOLUTION: 'EVOLUTION',
  HALL_OF_FAME: 'HALL_OF_FAME',
});

/** `state.mode` -> machine state for the non-field modes. */
const MODE_STATES = {
  LOADING: GS.LOADING,
  OPENING: GS.TITLE,
  PROF_INTRO: GS.INTRO,
  STARTER: GS.INTRO,
  BATTLE: GS.BATTLE,
  TRAINER_BATTLE: GS.BATTLE,
  EVOLUTION: GS.EVOLUTION,
  HALL_OF_FAME: GS.HALL_OF_FAME,
};

export const FIELD_MODES = new Set(['OVERWORLD', 'INTERIOR']);

/** Default watchdog for FIELD_SCRIPT holds: idle (nothing on screen) this long = stuck. */
export const DEFAULT_SCRIPT_WATCHDOG_MS = 12000;

const HOLD_KINDS = new Set([GS.TRANSITION, GS.FIELD_SCRIPT]);

const defer =
  typeof queueMicrotask === 'function' ? queueMicrotask : (fn) => Promise.resolve().then(fn);

/**
 * @param {{
 *   getMode?: () => string,
 *   overlayProbe?: () => boolean,
 *   cutsceneProbe?: () => boolean,
 *   focusProbe?: () => boolean,
 * }} [probes] getMode: `state.mode`; overlayProbe: a menu/dialogue/modal is on screen;
 *   cutsceneProbe: a world cutscene runs; focusProbe: the input router delivers keys to the world.
 */
export function createGameStateMachine(probes = {}) {
  const p = {
    getMode: () => 'LOADING',
    overlayProbe: () => false,
    cutsceneProbe: () => false,
    focusProbe: () => true,
    now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  };
  let nextId = 1;
  /** id -> { id, kind, reason, freezeWorld, watchdogMs, idleMs } */
  const holds = new Map();
  const listeners = new Set();
  let lastState = null;

  let saveWriter = null;
  /** null | { showToast: boolean, requestedIn: string } */
  let pendingSave = null;
  let flushScheduled = false;
  const saveLog = [];

  const safe = (fn, fallback) => {
    try {
      return fn();
    } catch (err) {
      console.error('[gameState] probe failed', err);
      return fallback;
    }
  };

  const mode = () => safe(() => p.getMode(), 'LOADING');
  const overlayOpen = () => Boolean(safe(() => p.overlayProbe(), false));
  const cutsceneActive = () => Boolean(safe(() => p.cutsceneProbe(), false));
  const worldFocused = () => Boolean(safe(() => p.focusProbe(), true));

  const hasKind = (kind) => {
    for (const h of holds.values()) if (h.kind === kind) return true;
    return false;
  };

  function current() {
    if (hasKind(GS.TRANSITION)) return GS.TRANSITION;
    const m = mode();
    if (!FIELD_MODES.has(m)) return MODE_STATES[m] || GS.LOADING;
    if (hasKind(GS.FIELD_SCRIPT) || cutsceneActive()) return GS.FIELD_SCRIPT;
    if (overlayOpen()) return GS.OVERLAY;
    return GS.FIELD;
  }

  function emitIfChanged(cause) {
    const now = current();
    if (now === lastState) return;
    const prev = lastState;
    lastState = now;
    for (const fn of listeners) {
      try {
        fn(now, prev, cause);
      } catch (err) {
        console.error('[gameState] listener failed', err);
      }
    }
  }

  function scheduleFlush() {
    if (!pendingSave || flushScheduled) return;
    flushScheduled = true;
    // Never flush synchronously from a mode change or hold release: the caller is usually
    // mid-way through entering a room (mode already set, room not yet swapped).
    defer(() => {
      flushScheduled = false;
      machine.flushPendingSave();
    });
  }

  function releaseId(id) {
    if (!holds.delete(id)) return false;
    emitIfChanged('release');
    scheduleFlush();
    return true;
  }

  const machine = {
    GS,

    /** Wire the probes (any subset). */
    configure(next = {}) {
      for (const k of Object.keys(p)) if (typeof next[k] === 'function') p[k] = next[k];
      return machine;
    },

    /** The current machine state (one of GS). */
    current,

    /** True in OVERWORLD / INTERIOR mode (whatever is on top of it). */
    isFieldMode: () => FIELD_MODES.has(mode()),

    /** Something sits on top of the field: a menu/dialogue/modal or a world cutscene. */
    hasOverlay: () => overlayOpen() || cutsceneActive(),

    /**
     * Enter a transient state. Returns an idempotent `release()`; or null when `exclusive`
     * (the default) and a hold with the same reason is already active.
     * @param {'TRANSITION'|'FIELD_SCRIPT'} kind
     * @param {string} reason e.g. 'roomFade', 'battleStart', 'fishing', 'hmField'
     * @param {{ exclusive?: boolean, freezeWorld?: boolean, watchdogMs?: number }} [opts]
     */
    hold(kind, reason, { exclusive = true, freezeWorld = false, watchdogMs } = {}) {
      if (!HOLD_KINDS.has(kind)) throw new Error(`gameState.hold: unknown kind ${kind}`);
      const why = String(reason || kind);
      if (exclusive && machine.has(why)) return null;
      const id = nextId++;
      holds.set(id, {
        id,
        kind,
        reason: why,
        freezeWorld: Boolean(freezeWorld),
        watchdogMs:
          watchdogMs === undefined ? (kind === GS.FIELD_SCRIPT ? DEFAULT_SCRIPT_WATCHDOG_MS : 0) : Math.max(0, watchdogMs),
        idleMs: 0,
        idleSince: safe(() => p.now(), 0),
      });
      emitIfChanged('hold');
      let released = false;
      return () => {
        if (released) return false;
        released = true;
        return releaseId(id);
      };
    },

    /**
     * Run `fn` inside a hold; the hold is released in `finally` even if `fn` throws. Returns
     * `{ acquired: false }` without running `fn` when an exclusive hold of this reason is active.
     */
    async run(kind, reason, fn, opts) {
      const release = machine.hold(kind, reason, opts);
      if (!release) return { acquired: false, value: undefined };
      try {
        return { acquired: true, value: await fn() };
      } finally {
        release();
      }
    },

    /** Release every hold with this reason (for flows that end in another module). */
    release(reason) {
      let any = false;
      for (const h of [...holds.values()]) if (h.reason === reason) any = releaseId(h.id) || any;
      return any;
    },

    has: (reason) => {
      for (const h of holds.values()) if (h.reason === reason) return true;
      return false;
    },
    hasKind,

    /** Drop every hold (title screen / new game / test reset). */
    reset({ kinds = null } = {}) {
      for (const h of [...holds.values()]) if (!kinds || kinds.includes(h.kind)) holds.delete(h.id);
      emitIfChanged('reset');
      scheduleFlush();
    },

    // ---- queries -----------------------------------------------------------------------
    /** Free roaming: the player may move and the world may start encounters / story triggers. */
    canWalk: () => current() === GS.FIELD,
    /** The interact key / HUD interact button may act (the world also owns the keyboard). */
    canInteract: () => current() === GS.FIELD && worldFocused(),
    /** Start Menu, Bag, Joedex, Town Map... may open from the field. */
    canOpenMenu: () => current() === GS.FIELD && worldFocused(),
    /** A wild / static encounter may start. */
    canEncounter: () => current() === GS.FIELD,
    /**
     * A trainer battle may start. Looser than canEncounter(): scripts start them from a
     * dialogue's onComplete or a cutscene (Rival in the Lab), so only transitions block.
     */
    canStartBattle: () => FIELD_MODES.has(mode()) && !hasKind(GS.TRANSITION),
    /** A room fade / warp may begin. */
    canTransition: () => !hasKind(GS.TRANSITION),
    /**
     * The save is coherent: field mode with no transition running. Menus (the Start Menu's
     * Save), dialogues and field scripts may save; BATTLE / EVOLUTION / HALL_OF_FAME / TITLE /
     * INTRO / TRANSITION may not (saveGame() defers those until the field is back).
     */
    canSave: () => {
      const s = current();
      return s === GS.FIELD || s === GS.OVERLAY || s === GS.FIELD_SCRIPT;
    },
    /** The field simulation should tick this frame (cutscenes always tick). */
    canUpdateWorld: () => {
      if (cutsceneActive()) return true;
      if (overlayOpen()) return false;
      for (const h of holds.values()) if (h.freezeWorld) return false;
      return true;
    },
    /** A transition or script owns the player: held movement keys should be released. */
    shouldFreezePlayer: () =>
      (hasKind(GS.TRANSITION) || hasKind(GS.FIELD_SCRIPT)) && !cutsceneActive(),

    /** Subscribe to state changes: fn(next, prev, cause). Returns unsubscribe. */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** Called by the `state.mode` setter. */
    notifyModeChange() {
      emitIfChanged('mode');
      scheduleFlush();
    },

    // ---- save guard ----------------------------------------------------------------------
    /** The raw writer (saveFlow's doSave): `(showToast) => boolean`. */
    setSaveWriter(fn) {
      saveWriter = typeof fn === 'function' ? fn : null;
    },

    /**
     * The only way a save gets written. In a stable field state it writes now; otherwise the
     * request is queued (one slot; a later request upgrades showToast and upgrades auto -> manual)
     * and written as soon as the field is back.
     * @returns {{ status: 'written'|'deferred'|'failed', ok: boolean }}
     */
    requestSave({ showToast = false, slot } = {}) {
      const requestedSlot = slot === 'manual' || (slot === undefined && showToast) ? 'manual' : 'auto';
      if (machine.canSave() && saveWriter) {
        const mergedToast = Boolean(showToast || pendingSave?.showToast);
        const mergedSlot =
          requestedSlot === 'manual' || pendingSave?.slot === 'manual' ? 'manual' : 'auto';
        pendingSave = null;
        const ok = Boolean(saveWriter(mergedToast, mergedSlot));
        saveLog.push({ status: ok ? 'written' : 'failed', state: current(), slot: mergedSlot });
        if (saveLog.length > 50) saveLog.shift();
        return { status: ok ? 'written' : 'failed', ok };
      }
      const requestedIn = current();
      pendingSave = {
        showToast: Boolean(showToast || pendingSave?.showToast),
        slot: requestedSlot === 'manual' || pendingSave?.slot === 'manual' ? 'manual' : 'auto',
        requestedIn: pendingSave?.requestedIn || requestedIn,
      };
      saveLog.push({ status: 'deferred', state: requestedIn, slot: pendingSave.slot });
      if (saveLog.length > 50) saveLog.shift();
      return { status: 'deferred', ok: false };
    },

    hasPendingSave: () => Boolean(pendingSave),
    /** Forget a queued save (title screen: the session it belonged to is over). */
    cancelPendingSave() {
      pendingSave = null;
    },

    /** Write the queued save if the field is stable now. Returns true if it wrote. */
    flushPendingSave() {
      if (!pendingSave || !saveWriter || !machine.canSave()) return false;
      const { showToast, slot } = pendingSave;
      pendingSave = null;
      const ok = Boolean(saveWriter(showToast, slot));
      saveLog.push({ status: ok ? 'flushed' : 'failed', state: current(), slot });
      if (saveLog.length > 50) saveLog.shift();
      return ok;
    },

    // ---- per frame -----------------------------------------------------------------------
    /**
     * Watchdog + deferred-save flush + change events; call once per simulated frame. A hold
     * counts as stuck only when idle for `watchdogMs` of BOTH simulated time (dt) and wall-clock
     * time: scripts wait on real timers, so neither a fast-forwarded test loop nor a throttled
     * background tab can trip it early.
     */
    update(dtSec = 0) {
      const dtMs = Math.max(0, Number(dtSec) || 0) * 1000;
      if (holds.size > 0) {
        const busyOnScreen = overlayOpen() || cutsceneActive();
        const now = safe(() => p.now(), 0);
        for (const h of [...holds.values()]) {
          if (!h.watchdogMs) continue;
          if (busyOnScreen) {
            h.idleMs = 0;
            h.idleSince = now;
            continue;
          }
          h.idleMs += dtMs;
          if (h.idleMs >= h.watchdogMs && now - h.idleSince >= h.watchdogMs) {
            console.warn(`[gameState] released stuck ${h.kind} hold "${h.reason}" after ${Math.round(h.idleMs)}ms idle`);
            releaseId(h.id);
          }
        }
      }
      emitIfChanged('frame');
      if (pendingSave) machine.flushPendingSave();
    },

    /** Introspection for the test API / debugging. */
    snapshot() {
      return {
        state: current(),
        mode: mode(),
        holds: [...holds.values()].map((h) => ({ kind: h.kind, reason: h.reason })),
        pendingSave: pendingSave ? { ...pendingSave } : null,
        saveLog: saveLog.slice(-10),
      };
    },
  };

  machine.configure(probes);
  lastState = current();
  return machine;
}

/** The game's machine (probes are wired by state.js and overlays.js at module load). */
export const gameState = createGameStateMachine();
