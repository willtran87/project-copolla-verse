// @ts-check
/**
 * The single input router.
 *
 * This module owns the ONLY `keydown` / `keyup` listeners on `window` in the game (src/dev/
 * tools excepted). Everything else receives keys through it:
 *
 *  - A focus-layer stack. An overlay calls `input.pushLayer(name, handler)` when it opens and
 *    calls the returned `pop()` when it closes. Keys go to the TOP layer only. When the stack
 *    is empty they go to the world handler (`input.setWorldHandler`). One key press therefore
 *    reaches exactly one consumer, so the key that closes a box can never fall through and
 *    re-trigger a world interaction.
 *  - Logical actions (confirm, cancel, up, down, left, right, menu, bag, dex, run, bike) mapped
 *    from rebindable key codes. Handlers receive `(event, ctx)` where `ctx.is('confirm')` etc.
 *  - Central key-repeat rules: auto-repeat is delivered only for directional navigation (and
 *    unbound keys); repeats of confirm/cancel/menu/... are dropped here, once.
 *  - Held-key state for movement (`input.isHeld('up')`), fed by keyboard, gamepad and touch.
 *  - Text entry: while an INPUT/TEXTAREA/SELECT/contentEditable has focus, keys are left
 *    untouched for the browser; only Escape (and Enter, for layers that opt in with
 *    `{ textEntry: true }`) is delivered to the top layer, flagged `ctx.textEntry`.
 *  - Gamepad (polled each animation frame while a pad is connected) and touch (via
 *    `press(action)` / `release(action)`) feed the same actions as synthetic key events.
 */

/** @typedef {import('../types.js').InputAction} InputAction */
/** Action -> key codes. Indexed by plain strings because callers pass unchecked action names. */
/** @typedef {Record<string, string[]>} BindingMap */
/** @typedef {'keyboard'|'touch'|'virtual'|string} InputSource  gamepads report 'pad<N>' */

/**
 * A real KeyboardEvent, or the synthetic stand-in built for gamepad / touch actions.
 * @typedef {object} KeyEventLike
 * @property {string} [type]
 * @property {string} [code]
 * @property {string} [key]
 * @property {boolean} [repeat]
 * @property {any} [target]
 * @property {boolean} [synthetic]
 * @property {boolean} [defaultPrevented]
 * @property {() => void} [preventDefault]
 * @property {() => void} [stopPropagation]
 * @property {() => void} [stopImmediatePropagation]
 */

/**
 * Second argument of every key handler.
 * @typedef {object} InputCtx
 * @property {'keydown'|'keyup'} type
 * @property {string} code
 * @property {string|undefined} key
 * @property {string[]} actions          every action bound to `code`
 * @property {string|null} action        actions[0]
 * @property {boolean} repeat
 * @property {InputSource} source
 * @property {boolean} textEntry         Escape / Enter delivered from a focused text field
 * @property {string|null} layer         consumer name ('world' or a layer name)
 * @property {(a: string) => boolean} is
 * @property {(...as: string[]) => boolean} isAny
 * @property {() => boolean} isDirection
 * @property {-1|0|1} dy
 * @property {-1|0|1} dx
 */

/** @typedef {(e: KeyEventLike, ctx: InputCtx) => unknown} KeyHandler */

/**
 * @typedef {object} LayerOpts
 * @property {() => unknown} [isActive]  liveness check; a falsy result drops the layer
 * @property {boolean} [textEntry]       deliver Enter from a focused text field
 * @property {KeyHandler} [onKeyUp]
 */

/** @typedef {{name: string, handler: KeyHandler, opts: LayerOpts, id: number}} Layer */

/** @typedef {{target: string, code: string, actions: string[], source: InputSource, textEntry?: boolean}} DispatchInfo */

/**
 * The window (or a test fake) the router listens on.
 * @typedef {object} InputWindow
 * @property {(type: string, fn: (e: any) => void, opts?: boolean|AddEventListenerOptions) => void} addEventListener
 * @property {(type: string, fn: (e: any) => void, opts?: boolean|EventListenerOptions) => void} removeEventListener
 * @property {(cb: FrameRequestCallback) => number} [requestAnimationFrame]
 * @property {(id: number) => void} [cancelAnimationFrame]
 */

/**
 * The router API (createInputRouter() / the shared `input`). Method docs are on the
 * implementation below.
 * @typedef {object} InputRouter
 * @property {readonly string[]} ACTIONS
 * @property {(target?: InputWindow|null) => InputRouter} attach
 * @property {() => void} detach
 * @property {(name: string, handler: KeyHandler|null|undefined, opts?: LayerOpts|null) => () => boolean} pushLayer
 * @property {() => string[]} layerNames
 * @property {() => boolean} hasLayers
 * @property {() => string|null} topLayerName
 * @property {() => boolean} isWorldFocused
 * @property {() => void} clearLayers
 * @property {(fn: KeyHandler|null|undefined, keyUpFn?: KeyHandler|null) => void} setWorldHandler
 * @property {(action: InputAction|string) => boolean} isHeld
 * @property {(code: string) => boolean} isKeyHeld
 * @property {() => void} releaseAll
 * @property {(code: string) => string[]} actionsForCode
 * @property {(e: KeyEventLike) => string[]} actionsOf
 * @property {() => BindingMap} getBindings
 * @property {(raw: any) => BindingMap} setBindings
 * @property {() => BindingMap} resetBindings
 * @property {(action: InputAction|string, max?: number) => string} describeAction
 * @property {(cb: (bindings: BindingMap) => void) => () => boolean} onBindingsChange
 * @property {(cb: (code: string, e: KeyEventLike) => unknown) => () => void} captureNextKey
 * @property {() => boolean} isCapturing
 * @property {(action: InputAction|string, source?: InputSource) => void} press
 * @property {(action: InputAction|string, source?: InputSource) => void} release
 * @property {(action: InputAction|string, source?: InputSource) => string|null} emit
 * @property {(t?: number) => void} poll
 * @property {(cb: (info: DispatchInfo) => void) => () => boolean} onDispatch
 * @property {(e: KeyEventLike) => void} _handleKeyDown  unit tests only
 * @property {(e: KeyEventLike) => void} _handleKeyUp    unit tests only
 */

export const ACTIONS = Object.freeze([
  'confirm',
  'cancel',
  'up',
  'down',
  'left',
  'right',
  'menu',
  'bag',
  'dex',
  'run',
  'bike',
]);

export const DIRECTIONAL_ACTIONS = Object.freeze(['up', 'down', 'left', 'right']);
const DIRECTIONAL = new Set(DIRECTIONAL_ACTIONS);

/** Human-readable labels (Options rebinding screen, help text). */
export const ACTION_LABELS = Object.freeze({
  confirm: 'Confirm / Talk',
  cancel: 'Cancel / Back',
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
  menu: 'Start Menu',
  bag: 'Bag',
  dex: 'Joedex',
  run: 'Run (hold)',
  bike: 'Bicycle',
});

export const DEFAULT_BINDINGS = Object.freeze({
  confirm: Object.freeze(['Enter', 'Space', 'KeyF', 'KeyZ']),
  cancel: Object.freeze(['Escape', 'KeyX']),
  up: Object.freeze(['ArrowUp', 'KeyW']),
  down: Object.freeze(['ArrowDown', 'KeyS']),
  left: Object.freeze(['ArrowLeft', 'KeyA']),
  right: Object.freeze(['ArrowRight', 'KeyD']),
  menu: Object.freeze(['Escape', 'KeyM']),
  bag: Object.freeze(['KeyB']),
  dex: Object.freeze(['Tab']),
  run: Object.freeze(['ShiftLeft', 'ShiftRight']),
  bike: Object.freeze(['KeyC']),
});

/** Keys that cannot be rebound (they would break the browser or the rebinding UI itself). */
const RESERVED_CODES = new Set(['F5', 'F11', 'F12', 'MetaLeft', 'MetaRight']);

/** Standard-mapping gamepad buttons -> actions. */
export const GAMEPAD_BUTTONS = Object.freeze({
  0: 'confirm', // A
  1: 'cancel', // B
  2: 'run', // X (hold to sprint)
  3: 'dex', // Y
  8: 'bag', // Select / Back
  9: 'menu', // Start
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
});

const STICK_DEADZONE = 0.5;
const REPEAT_DELAY_MS = 380;
const REPEAT_INTERVAL_MS = 110;

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'number', 'password', 'tel', 'url', '']);

/**
 * True when the browser should receive keys untouched (typing in a field).
 * @param {any} target  event target (an Element, or a duck-typed fake in tests)
 * @returns {boolean}
 */
export function isTextEntryTarget(target) {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = String(target.type ?? target.getAttribute?.('type') ?? 'text').toLowerCase();
    return TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

/** @type {Record<string, string|undefined>} */
const KEY_TO_CODE = {
  ' ': 'Space',
  Enter: 'Enter',
  Escape: 'Escape',
  Esc: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  Shift: 'ShiftLeft',
};

/** @type {Record<string, string|undefined>} */
const CODE_TO_KEY = {
  Space: ' ',
  Enter: 'Enter',
  Escape: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
};

/**
 * KeyboardEvent.code for an event, derived from `key` when `code` is missing (old browsers,
 * synthetic events in tests).
 * @param {KeyEventLike|null|undefined} e
 * @returns {string} '' when neither is set
 */
function normalizeCode(e) {
  if (e?.code) return e.code;
  const k = e?.key;
  if (!k) return '';
  if (KEY_TO_CODE[k]) return KEY_TO_CODE[k];
  if (/^[a-z]$/i.test(k)) return `Key${k.toUpperCase()}`;
  if (/^[0-9]$/.test(k)) return `Digit${k}`;
  return k;
}

/**
 * @param {string} code
 * @returns {string} the matching KeyboardEvent.key
 */
function keyForCode(code) {
  if (CODE_TO_KEY[code]) return CODE_TO_KEY[code];
  const m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1].toLowerCase();
  const d = /^Digit([0-9])$/.exec(code);
  if (d) return d[1];
  return code;
}

/**
 * Display name for a key code ("KeyZ" -> "Z", "ArrowUp" -> "Up").
 * @param {string|null|undefined} code
 * @returns {string}
 */
export function formatKeyCode(code) {
  if (!code) return '-';
  const m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  const d = /^Digit([0-9])$/.exec(code);
  if (d) return d[1];
  /** @type {Record<string, string|undefined>} */
  const named = {
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    Escape: 'Esc',
    Space: 'Space',
    Enter: 'Enter',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    Backspace: 'Bksp',
  };
  return named[code] || code;
}

/**
 * @param {Readonly<Record<string, readonly string[]|undefined>>|null|undefined} src
 * @returns {BindingMap} a fresh map with an array for every action
 */
function cloneBindings(src) {
  /** @type {BindingMap} */
  const out = {};
  for (const a of ACTIONS) out[a] = [...(src?.[a] || [])];
  return out;
}

/**
 * Merge a (possibly partial or malformed) saved binding map over the defaults.
 * @param {any} raw  untrusted (saved options)
 * @returns {BindingMap}
 */
export function sanitizeBindings(raw) {
  const out = cloneBindings(DEFAULT_BINDINGS);
  if (!raw || typeof raw !== 'object') return out;
  for (const a of ACTIONS) {
    const list = raw[a];
    if (!Array.isArray(list)) continue;
    const codes = [...new Set(list.filter((c) => typeof c === 'string' && c && !RESERVED_CODES.has(c)))].slice(0, 6);
    if (codes.length) out[a] = codes;
  }
  return out;
}

function noop() {}

/**
 * Create a router. The game uses the shared `input` instance below; tests create their own
 * with a fake window.
 * @param {{win?: InputWindow|null, autoAttach?: boolean}} [opts]
 * @returns {InputRouter}
 */
export function createInputRouter({ win = null, autoAttach = false } = {}) {
  /** @type {Layer[]} */
  const layers = [];
  let layerSeq = 0;
  /** @type {KeyHandler|null} */
  let worldHandler = null;
  /** @type {KeyHandler|null} */
  let worldKeyUpHandler = null;
  let bindings = cloneBindings(DEFAULT_BINDINGS);
  /** code -> actions[] */
  /** @type {Map<string, string[]>} */
  let codeMap = new Map();
  /** @type {Set<(bindings: BindingMap) => void>} */
  const bindingListeners = new Set();
  /** @type {Set<(info: DispatchInfo) => void>} */
  const dispatchListeners = new Set();

  /** Physically held key codes. */
  /** @type {Set<string>} */
  const held = new Set();
  /** Codes held but ignored by isHeld() until released or pressed again (see releaseAll). */
  /** @type {Set<string>} */
  const suppressed = new Set();
  /** source -> Set(action) for gamepad/touch holds. */
  /** @type {Map<string, Set<string>>} */
  const virtualHeld = new Map();
  /** "source:action" ignored by isHeld() until that virtual button is released. */
  /** @type {Set<string>} */
  const virtualSuppressed = new Set();
  /** "source:action" -> next repeat timestamp, for virtual directional auto-repeat. */
  /** @type {Map<string, number>} */
  const virtualRepeatAt = new Map();

  /** @type {((code: string, e: KeyEventLike) => unknown)|null} */
  let captureCb = null;
  /** @type {InputWindow|null} */
  let attachedWin = null;
  let rafId = 0;
  /** @type {Map<number, Set<string>>} */
  const padPrev = new Map(); // pad index -> Set(action)
  let padsConnected = 0;

  function rebuildCodeMap() {
    codeMap = new Map();
    for (const a of ACTIONS) {
      for (const code of bindings[a] || []) {
        if (!codeMap.has(code)) codeMap.set(code, []);
        /** @type {string[]} */ (codeMap.get(code)).push(a);
      }
    }
  }
  rebuildCodeMap();

  /**
   * @param {string} code
   * @returns {string[]} actions bound to the code (shared array: do not mutate)
   */
  function actionsForCode(code) {
    return codeMap.get(code) || [];
  }

  /**
   * @param {{type: InputCtx['type'], code: string, key: string|undefined, actions: string[], repeat: unknown, source: InputSource, textEntry?: boolean}} args
   * @returns {InputCtx}
   */
  function makeCtx({ type, code, key, actions, repeat, source, textEntry = false }) {
    const set = new Set(actions);
    return {
      type,
      code,
      key,
      actions,
      action: actions[0] || null,
      repeat: Boolean(repeat),
      source,
      textEntry,
      layer: null,
      is: (a) => set.has(a),
      isAny: (...as) => as.some((a) => set.has(a)),
      isDirection: () => actions.some((a) => DIRECTIONAL.has(a)),
      /** -1/0/+1 vertical, horizontal deltas for grid navigation. */
      dy: set.has('up') ? -1 : set.has('down') ? 1 : 0,
      dx: set.has('left') ? -1 : set.has('right') ? 1 : 0,
    };
  }

  function pruneLayers() {
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      let alive = true;
      if (typeof L.opts.isActive === 'function') {
        try {
          alive = Boolean(L.opts.isActive());
        } catch {
          alive = false;
        }
      }
      if (!alive) layers.splice(i, 1);
    }
  }

  function topLayer() {
    pruneLayers();
    return layers[layers.length - 1] || null;
  }

  /**
   * Call a handler / listener, logging (not throwing) its errors.
   * @param {(a: any, b: any) => unknown} fn
   * @param {any} e
   * @param {any} [ctx]
   */
  function invoke(fn, e, ctx) {
    try {
      return fn(e, ctx);
    } catch (err) {
      console.error('[input] handler error', err);
      return undefined;
    }
  }

  /** @param {DispatchInfo} info */
  function notifyDispatch(info) {
    for (const cb of dispatchListeners) {
      try {
        cb(info);
      } catch {
        // ignore listener errors
      }
    }
  }

  /**
   * Route one keydown-like event (real or synthetic) to exactly one consumer.
   * @param {KeyEventLike} e
   * @param {InputCtx} ctx
   * @returns {string|null} the consumer ('world' or a layer name), null when nobody listens
   */
  function routeKeyDown(e, ctx) {
    const top = topLayer();
    if (top) {
      ctx.layer = top.name;
      notifyDispatch({ target: top.name, code: ctx.code, actions: ctx.actions, source: ctx.source });
      invoke(top.handler, e, ctx);
      return top.name;
    }
    if (worldHandler) {
      ctx.layer = 'world';
      notifyDispatch({ target: 'world', code: ctx.code, actions: ctx.actions, source: ctx.source });
      invoke(worldHandler, e, ctx);
      return 'world';
    }
    return null;
  }

  /** @param {KeyEventLike} e */
  function onKeyDown(e) {
    const code = normalizeCode(e);
    if (!code) return;

    if (captureCb && !isTextEntryTarget(e.target)) {
      const cb = captureCb;
      captureCb = null;
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      invoke(cb, code, e);
      return;
    }

    if (isTextEntryTarget(e.target)) {
      const top = topLayer();
      const wantsEnter = code === 'Enter' && top?.opts?.textEntry;
      if (code !== 'Escape' && !wantsEnter) return; // the field owns the key
      if (e.repeat || !top) return;
      const ctx = makeCtx({
        type: 'keydown',
        code,
        key: e.key,
        actions: code === 'Escape' ? ['cancel'] : ['confirm'],
        repeat: false,
        source: 'keyboard',
        textEntry: true,
      });
      ctx.layer = top.name;
      notifyDispatch({ target: top.name, code, actions: ctx.actions, source: 'keyboard', textEntry: true });
      invoke(top.handler, e, ctx);
      return;
    }

    held.add(code);
    suppressed.delete(code);

    const actions = actionsForCode(code);
    if (e.repeat && actions.length && !actions.every((a) => DIRECTIONAL.has(a))) {
      // Central repeat rule: holding confirm/cancel/menu/... never fires twice. Still swallow
      // the browser default (button click, page scroll, focus move) for these bound keys.
      if (actions.includes('confirm') || code === 'Tab') e.preventDefault?.();
      return;
    }
    const ctx = makeCtx({ type: 'keydown', code, key: e.key, actions, repeat: e.repeat, source: 'keyboard' });
    // One press = one action: a confirm key is consumed by its layer/world handler, so it must
    // not ALSO natively "click" whatever button happens to hold DOM focus.
    if (actions.includes('confirm')) e.preventDefault?.();
    routeKeyDown(e, ctx);
  }

  /** @param {KeyEventLike} e */
  function onKeyUp(e) {
    const code = normalizeCode(e);
    if (!code) return;
    held.delete(code);
    suppressed.delete(code);
    if (isTextEntryTarget(e.target)) return;
    const actions = actionsForCode(code);
    const top = topLayer();
    const ctx = makeCtx({ type: 'keyup', code, key: e.key, actions, repeat: false, source: 'keyboard' });
    if (top) {
      if (typeof top.opts.onKeyUp === 'function') invoke(top.opts.onKeyUp, e, ctx);
    } else if (worldKeyUpHandler) {
      invoke(worldKeyUpHandler, e, ctx);
    }
  }

  function onBlur() {
    held.clear();
    suppressed.clear();
  }

  function onGamepadConnected() {
    padsConnected += 1;
    ensureLoop();
  }
  /** @param {{gamepad?: {index?: number}}|null|undefined} e  GamepadEvent */
  function onGamepadDisconnected(e) {
    padsConnected = Math.max(0, padsConnected - 1);
    const idx = e?.gamepad?.index;
    const prevActions = idx != null ? padPrev.get(idx) : undefined;
    if (idx != null && prevActions) {
      for (const a of prevActions) releaseVirtual(`pad${idx}`, a);
      padPrev.delete(idx);
    }
  }

  /**
   * Build a synthetic keydown for an action (gamepad / touch).
   * @param {'keydown'|'keyup'} type
   * @param {string} action
   * @param {unknown} repeat
   */
  function syntheticEvent(type, action, repeat) {
    const code = bindings[action]?.[0] || '';
    return {
      type,
      code,
      key: keyForCode(code),
      repeat: Boolean(repeat),
      synthetic: true,
      target: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation: noop,
      stopImmediatePropagation: noop,
    };
  }

  /**
   * @param {string} action
   * @param {{source?: InputSource, repeat?: boolean}} [opts]
   * @returns {string|null} consumer name, null when unknown action / dropped / nobody listens
   */
  function emitAction(action, { source = 'virtual', repeat = false } = {}) {
    if (!ACTIONS.includes(action)) return null;
    if (repeat && !DIRECTIONAL.has(action)) return null;
    const e = syntheticEvent('keydown', action, repeat);
    const ctx = makeCtx({ type: 'keydown', code: e.code, key: e.key, actions: [action], repeat, source });
    return routeKeyDown(e, ctx);
  }

  /**
   * @param {InputSource} source
   * @param {string} action
   * @param {number} [t]  timestamp (ms) for the auto-repeat schedule
   */
  function pressVirtual(source, action, t = now()) {
    if (!ACTIONS.includes(action)) return;
    if (!virtualHeld.has(source)) virtualHeld.set(source, new Set());
    const set = /** @type {Set<string>} */ (virtualHeld.get(source));
    if (set.has(action)) return;
    set.add(action);
    virtualSuppressed.delete(`${source}:${action}`);
    if (DIRECTIONAL.has(action)) virtualRepeatAt.set(`${source}:${action}`, t + REPEAT_DELAY_MS);
    emitAction(action, { source });
    ensureLoop();
  }

  /**
   * @param {InputSource} source
   * @param {string} action
   */
  function releaseVirtual(source, action) {
    const set = virtualHeld.get(source);
    const k = `${source}:${action}`;
    virtualSuppressed.delete(k);
    virtualRepeatAt.delete(k);
    if (!set || !set.has(action)) return;
    set.delete(action);
    if (!set.size) virtualHeld.delete(source);
    const top = topLayer();
    const e = syntheticEvent('keyup', action, false);
    const ctx = makeCtx({ type: 'keyup', code: e.code, key: e.key, actions: [action], repeat: false, source });
    if (top) {
      if (typeof top.opts.onKeyUp === 'function') invoke(top.opts.onKeyUp, e, ctx);
    } else if (worldKeyUpHandler) {
      invoke(worldKeyUpHandler, e, ctx);
    }
  }

  function now() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function pollGamepads(t = now()) {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav?.getGamepads) return;
    let pads;
    try {
      pads = nav.getGamepads();
    } catch {
      return;
    }
    for (const pad of pads || []) {
      if (!pad || !pad.connected) continue;
      const source = `pad${pad.index}`;
      const cur = new Set();
      const buttons = pad.buttons || [];
      for (const [idx, action] of Object.entries(GAMEPAD_BUTTONS)) {
        const b = buttons[Number(idx)];
        if (b && (b.pressed || b.value > 0.5)) cur.add(action);
      }
      const ax = pad.axes?.[0] ?? 0;
      const ay = pad.axes?.[1] ?? 0;
      if (ax < -STICK_DEADZONE) cur.add('left');
      else if (ax > STICK_DEADZONE) cur.add('right');
      if (ay < -STICK_DEADZONE) cur.add('up');
      else if (ay > STICK_DEADZONE) cur.add('down');
      const prev = padPrev.get(pad.index) || new Set();
      for (const a of cur) if (!prev.has(a)) pressVirtual(source, a, t);
      for (const a of prev) if (!cur.has(a)) releaseVirtual(source, a);
      padPrev.set(pad.index, cur);
    }
  }

  /** @param {number} t */
  function tickVirtualRepeat(t) {
    for (const [k, at] of virtualRepeatAt) {
      if (t < at) continue;
      const [source, action] = k.split(':');
      if (!virtualHeld.get(source)?.has(action)) {
        virtualRepeatAt.delete(k);
        continue;
      }
      virtualRepeatAt.set(k, t + REPEAT_INTERVAL_MS);
      emitAction(action, { source, repeat: true });
    }
  }

  function frame() {
    rafId = 0;
    const t = now();
    pollGamepads(t);
    tickVirtualRepeat(t);
    ensureLoop();
  }

  function ensureLoop() {
    if (rafId || !attachedWin) return;
    if (padsConnected <= 0 && virtualHeld.size === 0) return;
    const raf = attachedWin.requestAnimationFrame?.bind(attachedWin);
    if (!raf) return;
    rafId = raf(frame);
  }

  /** @type {InputRouter} */
  const api = {
    ACTIONS,

    /**
     * Install the window listeners. Idempotent.
     * @param {InputWindow|null} [target]  defaults to the `win` given at creation
     * @returns {InputRouter} this router (chainable)
     */
    attach(target) {
      const w = target || win;
      if (!w || attachedWin === w) return api;
      api.detach();
      attachedWin = w;
      w.addEventListener('keydown', onKeyDown, true);
      w.addEventListener('keyup', onKeyUp, true);
      w.addEventListener('blur', onBlur);
      w.addEventListener('gamepadconnected', onGamepadConnected);
      w.addEventListener('gamepaddisconnected', onGamepadDisconnected);
      return api;
    },

    detach() {
      if (!attachedWin) return;
      const w = attachedWin;
      w.removeEventListener('keydown', onKeyDown, true);
      w.removeEventListener('keyup', onKeyUp, true);
      w.removeEventListener('blur', onBlur);
      w.removeEventListener('gamepadconnected', onGamepadConnected);
      w.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      if (rafId) w.cancelAnimationFrame?.(rafId);
      rafId = 0;
      attachedWin = null;
    },

    /**
     * Push a focus layer. Returns an idempotent `pop()` that removes exactly this layer, wherever
     * it is in the stack. opts:
     *  - isActive(): optional liveness check; a layer whose isActive() is false is dropped before
     *    the next dispatch (safety net for close paths that forget to pop).
     *  - textEntry: deliver Enter from a focused text field (as `confirm`, ctx.textEntry).
     *  - onKeyUp(e, ctx): optional keyup handler while this layer is on top.
     * @param {string} name
     * @param {KeyHandler|null|undefined} handler
     * @param {LayerOpts|null} [opts]
     * @returns {() => boolean} pop(); false when already popped
     */
    pushLayer(name, handler, opts = {}) {
      const layer = { name: String(name || 'layer'), handler: handler || noop, opts: opts || {}, id: ++layerSeq };
      layers.push(layer);
      let popped = false;
      return function pop() {
        if (popped) return false;
        popped = true;
        const i = layers.indexOf(layer);
        if (i >= 0) layers.splice(i, 1);
        return true;
      };
    },

    /** Names of the live layers, bottom to top. */
    layerNames() {
      pruneLayers();
      return layers.map((l) => l.name);
    },

    hasLayers() {
      return topLayer() !== null;
    },

    topLayerName() {
      return topLayer()?.name ?? null;
    },

    /** True when keys currently go to the world handler (no overlay layer is open). */
    isWorldFocused() {
      return topLayer() === null;
    },

    /** Drop every layer (e.g. returning to the title screen). */
    clearLayers() {
      layers.length = 0;
    },

    /**
     * Key handlers used while no layer is open.
     * @param {KeyHandler|null|undefined} fn
     * @param {KeyHandler|null} [keyUpFn]
     */
    setWorldHandler(fn, keyUpFn = null) {
      worldHandler = fn || null;
      worldKeyUpHandler = keyUpFn || null;
    },

    /**
     * Is an action held (keyboard, gamepad or touch)? Used for movement and sprint.
     * @param {InputAction|string} action
     * @returns {boolean}
     */
    isHeld(action) {
      for (const code of bindings[action] || []) {
        if (held.has(code) && !suppressed.has(code)) return true;
      }
      for (const [source, set] of virtualHeld) {
        if (set.has(action) && !virtualSuppressed.has(`${source}:${action}`)) return true;
      }
      return false;
    },

    /**
     * Is a raw key code physically held?
     * @param {string} code
     * @returns {boolean}
     */
    isKeyHeld(code) {
      return held.has(code) && !suppressed.has(code);
    },

    /**
     * Forget current holds: keys/buttons that are down now are ignored by isHeld() until they
     * are released or pressed again (keyboard auto-repeat counts as pressed again). Replaces the
     * old per-scene `keys.clear()`.
     */
    releaseAll() {
      for (const code of held) suppressed.add(code);
      for (const [source, set] of virtualHeld) for (const a of set) virtualSuppressed.add(`${source}:${a}`);
    },

    actionsForCode,

    /**
     * Actions for a raw event (for code that still has a KeyboardEvent in hand).
     * @param {KeyEventLike} e
     * @returns {string[]}
     */
    actionsOf(e) {
      return actionsForCode(normalizeCode(e));
    },

    /** @returns {BindingMap} a copy */
    getBindings() {
      return cloneBindings(bindings);
    },

    /**
     * Replace the bindings (sanitized over the defaults) and notify listeners.
     * @param {any} raw  saved / edited binding map; null resets to the defaults
     * @returns {BindingMap} the bindings now in effect (copy)
     */
    setBindings(raw) {
      bindings = sanitizeBindings(raw);
      rebuildCodeMap();
      for (const cb of bindingListeners) invoke(cb, api.getBindings());
      return api.getBindings();
    },

    /** @returns {BindingMap} */
    resetBindings() {
      return api.setBindings(null);
    },

    /**
     * Display string for an action's keys, e.g. "Enter / Space".
     * @param {InputAction|string} action
     * @param {number} [max]  how many keys to list
     * @returns {string}
     */
    describeAction(action, max = 2) {
      return (bindings[action] || []).slice(0, max).map(formatKeyCode).join(' / ') || '-';
    },

    /**
     * @param {(bindings: BindingMap) => void} cb
     * @returns {() => boolean} unsubscribe
     */
    onBindingsChange(cb) {
      bindingListeners.add(cb);
      return () => bindingListeners.delete(cb);
    },

    /**
     * Rebinding: the next non-text keydown is handed to cb(code) instead of being routed.
     * @param {(code: string, e: KeyEventLike) => unknown} cb
     * @returns {() => void} cancel (only if this capture is still pending)
     */
    captureNextKey(cb) {
      captureCb = cb;
      return () => {
        if (captureCb === cb) captureCb = null;
      };
    },

    isCapturing() {
      return captureCb !== null;
    },

    /**
     * Gamepad/touch: press and hold an action (`release` ends it).
     * @param {InputAction|string} action
     * @param {InputSource} [source]
     */
    press(action, source = 'touch') {
      pressVirtual(source, action);
    },

    /**
     * @param {InputAction|string} action
     * @param {InputSource} [source]
     */
    release(action, source = 'touch') {
      releaseVirtual(source, action);
    },

    /**
     * Fire a single action press (no hold). Returns the consumer name.
     * @param {InputAction|string} action
     * @param {InputSource} [source]
     * @returns {string|null}
     */
    emit(action, source = 'virtual') {
      return emitAction(action, { source });
    },

    /**
     * Poll pads + virtual repeat once (the rAF loop calls this; exposed for tests).
     * @param {number} [t]  timestamp (ms)
     */
    poll(t = now()) {
      pollGamepads(t);
      tickVirtualRepeat(t);
    },

    /**
     * Test/diagnostic hook: observe every routed keydown ({target, code, actions, source}).
     * @param {(info: DispatchInfo) => void} cb
     * @returns {() => boolean} unsubscribe
     */
    onDispatch(cb) {
      dispatchListeners.add(cb);
      return () => dispatchListeners.delete(cb);
    },

    // Exposed for unit tests.
    _handleKeyDown: onKeyDown,
    _handleKeyUp: onKeyUp,
  };

  if (autoAttach && win) api.attach(win);
  return api;
}

/** The game's shared router. Attached to `window` on import in the browser. */
export const input = createInputRouter({
  win: typeof window !== 'undefined' ? window : null,
  autoAttach: typeof window !== 'undefined' && typeof window.addEventListener === 'function',
});

export default input;
