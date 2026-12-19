// @ts-check
/**
 * Accessibility settings and helpers.
 *
 * Owns three player settings, persisted in localStorage under A11Y_STORAGE_KEY and mirrored as
 * classes / a CSS variable on <html> so style.css can react without any JS in the UI modules:
 *
 *   textScale      number 1..1.6   -> `--a11y-text-scale`, `html.a11y-text-scaled`
 *   highContrast   boolean         -> `html.a11y-high-contrast`
 *   reducedMotion  true | false | null (null = follow the OS `prefers-reduced-motion`)
 *                                  -> `html.a11y-reduced-motion` when effectively on
 *
 * JS-driven motion (camera shake, full-screen flashes, VFX) cannot be reached from CSS. Code
 * that produces it should ask `isReducedMotion()` (or scale through `motionScale()`) at the
 * moment it fires, so a change in Options or the OS applies immediately.
 *
 * Also provides `announce(text)`: a visually hidden aria-live region that mirrors dialogue and
 * battle-log text for screen readers (the on-screen typewriter text is not itself live, so a
 * screen reader hears each line once instead of letter by letter).
 *
 * The module applies the saved settings on import in a browser, so the classes are on <html>
 * before the first overlay renders. `initAccessibility()` is idempotent and safe to call again.
 */

export const A11Y_STORAGE_KEY = 'copolla.a11y.v1';
export const TEXT_SCALE_MIN = 1;
export const TEXT_SCALE_MAX = 1.6;
/** Suggested steps for an Options selector. */
export const TEXT_SCALE_PRESETS = Object.freeze([1, 1.15, 1.3, 1.5]);

/** @typedef {import('../types.js').A11ySettings} A11ySettings */
/** @typedef {A11ySettings & {effectiveReducedMotion: boolean}} A11ySnapshot */
/** @typedef {'polite'|'assertive'} Politeness */
/** @typedef {{msg: string, queue: boolean, timer: ReturnType<typeof setTimeout>|null}} PendingAnnounce */

/** @type {Readonly<A11ySettings>} */
const DEFAULTS = Object.freeze({ textScale: 1, highContrast: false, reducedMotion: null });
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** @type {Readonly<Record<Politeness, string>>} */
const LIVE_REGION_IDS = Object.freeze({ polite: 'a11y-live-polite', assertive: 'a11y-live-assertive' });

/** @type {A11ySettings} */
let state = { ...DEFAULTS };
let loaded = false;
/** @type {MediaQueryList|null} */
let mediaQuery = null;
/** @type {(() => void)|null} */
let mediaListener = null;
/** @type {Set<(snapshot: A11ySnapshot) => void>} */
const listeners = new Set();
/** @type {Record<Politeness, PendingAnnounce|null>} */
const pendingAnnounce = { polite: null, assertive: null };

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function getRootEl() {
  return globalThis.document?.documentElement ?? null;
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function clampScale(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULTS.textScale;
  return Math.round(Math.min(TEXT_SCALE_MAX, Math.max(TEXT_SCALE_MIN, n)) * 100) / 100;
}

/**
 * @param {unknown} value
 * @returns {boolean|null}
 */
function normalizeMotion(value) {
  if (value === true || value === 'reduce' || value === 'on') return true;
  if (value === false || value === 'off' || value === 'full') return false;
  return null; // 'system', null, undefined, garbage
}

/**
 * Coerce a stored / user-supplied object into a valid settings object.
 * @param {any} raw  untrusted (parsed JSON or a patch)
 * @returns {A11ySettings}
 */
export function sanitizeA11ySettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    textScale: clampScale(src.textScale ?? DEFAULTS.textScale),
    highContrast: src.highContrast === true,
    reducedMotion: normalizeMotion(src.reducedMotion),
  };
}

function load() {
  loaded = true;
  const store = getStorage();
  if (!store) return;
  try {
    const raw = store.getItem(A11Y_STORAGE_KEY);
    if (raw) state = sanitizeA11ySettings(JSON.parse(raw));
  } catch {
    state = { ...DEFAULTS };
  }
}

function ensureLoaded() {
  if (!loaded) load();
}

function persist() {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(A11Y_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: settings still apply for this session */
  }
}

/** True when the OS / browser asks for reduced motion. */
export function systemPrefersReducedMotion() {
  try {
    return Boolean(globalThis.matchMedia?.(REDUCED_MOTION_QUERY)?.matches);
  } catch {
    return false;
  }
}

/**
 * The flag JS-driven motion should check: the explicit player setting when set, otherwise the
 * OS preference.
 */
export function isReducedMotion() {
  ensureLoaded();
  if (state.reducedMotion === true || state.reducedMotion === false) return state.reducedMotion;
  return systemPrefersReducedMotion();
}

/**
 * Scale a motion amount (shake intensity, flash opacity, ...) for the current preference.
 * `motionScale(0.3)` -> 0.3 normally, 0 with reduced motion; pass `reduced` to keep a hint.
 * @param {number} full
 * @param {number} [reduced]
 * @returns {number}
 */
export function motionScale(full, reduced = 0) {
  return isReducedMotion() ? reduced : full;
}

/** @returns {A11ySnapshot} */
export function getAccessibilitySettings() {
  ensureLoaded();
  return { ...state, effectiveReducedMotion: isReducedMotion() };
}

/** Push the current settings onto <html>. */
export function applyAccessibility() {
  ensureLoaded();
  const root = getRootEl();
  if (!root) return;
  root.style?.setProperty?.('--a11y-text-scale', String(state.textScale));
  root.classList?.toggle('a11y-text-scaled', state.textScale !== 1);
  root.classList?.toggle('a11y-high-contrast', state.highContrast);
  root.classList?.toggle('a11y-reduced-motion', isReducedMotion());
  // Player explicitly chose full motion: style.css skips its prefers-reduced-motion block.
  root.classList?.toggle('a11y-motion-full', state.reducedMotion === false);
  if (root.dataset) root.dataset.textScale = String(state.textScale);
}

function emit() {
  const snapshot = getAccessibilitySettings();
  for (const cb of [...listeners]) {
    try {
      cb(snapshot);
    } catch (err) {
      console.error('[accessibility] listener failed', err);
    }
  }
}

/**
 * @param {Record<string, unknown>} patch  sanitized after merging
 * @returns {A11ySnapshot}
 */
function update(patch) {
  ensureLoaded();
  state = sanitizeA11ySettings({ ...state, ...patch });
  persist();
  applyAccessibility();
  emit();
  return getAccessibilitySettings();
}

/**
 * Set the UI text scale (clamped to TEXT_SCALE_MIN..TEXT_SCALE_MAX).
 * @param {number} scale
 */
export function setTextScale(scale) {
  return update({ textScale: scale });
}

/** @param {unknown} on */
export function setHighContrast(on) {
  return update({ highContrast: Boolean(on) });
}

/**
 * true = always reduce, false = always full motion, null / 'system' = follow the OS.
 * @param {boolean|null|string} value
 */
export function setReducedMotion(value) {
  return update({ reducedMotion: normalizeMotion(value) });
}

export function resetAccessibility() {
  return update({ ...DEFAULTS });
}

/**
 * Subscribe to setting changes (including OS reduced-motion changes). Returns unsubscribe.
 * @param {(snapshot: A11ySnapshot) => void} cb
 * @returns {() => void}
 */
export function onAccessibilityChange(cb) {
  if (typeof cb !== 'function') return () => {};
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function watchSystemMotion() {
  if (mediaQuery || typeof globalThis.matchMedia !== 'function') return;
  try {
    mediaQuery = globalThis.matchMedia(REDUCED_MOTION_QUERY);
    mediaListener = () => {
      applyAccessibility();
      if (state.reducedMotion === null) emit();
    };
    if (typeof mediaQuery.addEventListener === 'function') mediaQuery.addEventListener('change', mediaListener);
    else mediaQuery.addListener?.(mediaListener);
  } catch {
    mediaQuery = null;
  }
}

// --- live region -------------------------------------------------------------------------------

/**
 * @param {Politeness} politeness
 * @returns {HTMLElement|null}
 */
function ensureLiveRegion(politeness) {
  const doc = globalThis.document;
  if (!doc?.getElementById) return null;
  const id = LIVE_REGION_IDS[politeness] || LIVE_REGION_IDS.polite;
  let el = doc.getElementById(id);
  if (el) return el;
  if (!doc.body || typeof doc.createElement !== 'function') return null;
  el = doc.createElement('div');
  el.id = id;
  el.className = 'sr-only';
  el.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
  el.setAttribute('aria-live', politeness === 'assertive' ? 'assertive' : 'polite');
  el.setAttribute('aria-atomic', 'true');
  doc.body.appendChild(el);
  return el;
}

/**
 * Speak `text` through the aria-live region. Repeated identical text is re-announced (the
 * region is cleared first). Calls within ~60 ms coalesce: plain messages replace a pending
 * plain message (right for cursor moves); messages sent with `queue: true` (story / battle
 * text) are never dropped, and anything announced right after them is appended.
 * @param {unknown} text
 * @param {{politeness?: Politeness|string, queue?: boolean}} [opts]
 * @returns {boolean} false when there was nothing to say or no live region
 */
export function announce(text, { politeness = 'polite', queue = false } = {}) {
  let msg = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!msg) return false;
  const level = politeness === 'assertive' ? 'assertive' : 'polite';
  const region = ensureLiveRegion(level);
  if (!region) return false;
  const pending = pendingAnnounce[level];
  let keep = queue;
  if (pending !== null) {
    clearTimeout(pending.timer ?? undefined);
    if (pending.queue) {
      msg = `${pending.msg} ${msg}`;
      keep = true;
    }
  }
  region.textContent = '';
  /** @type {PendingAnnounce} */
  const entry = { msg, queue: keep, timer: null };
  entry.timer = setTimeout(() => {
    pendingAnnounce[level] = null;
    region.textContent = entry.msg;
  }, 60);
  pendingAnnounce[level] = entry;
  return true;
}

/** Apply saved settings, watch the OS preference and create the live regions. Idempotent. */
export function initAccessibility() {
  ensureLoaded();
  watchSystemMotion();
  applyAccessibility();
  ensureLiveRegion('polite');
  ensureLiveRegion('assertive');
  return getAccessibilitySettings();
}

/** Test hook: forget loaded state, listeners and the OS watcher. */
export function __resetAccessibilityForTests() {
  if (mediaQuery && mediaListener) {
    if (typeof mediaQuery.removeEventListener === 'function') mediaQuery.removeEventListener('change', mediaListener);
    else mediaQuery.removeListener?.(mediaListener);
  }
  mediaQuery = null;
  mediaListener = null;
  for (const level of /** @type {Politeness[]} */ (Object.keys(pendingAnnounce))) {
    const pending = pendingAnnounce[level];
    if (pending !== null) clearTimeout(pending.timer ?? undefined);
    pendingAnnounce[level] = null;
  }
  listeners.clear();
  state = { ...DEFAULTS };
  loaded = false;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
  initAccessibility();
}
