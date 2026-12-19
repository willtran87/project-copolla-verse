/**
 * The one way to load a lazy module, plus the global unhandled-rejection handler.
 *
 * Every dynamic `import()` in src/game, src/flows, src/ui, src/world and src/battle code that
 * the game owns goes through `loadLazy(label, () => import('./x.js'))`:
 *   - one retry after a short pause (a flaky network or a CDN hiccup usually recovers);
 *   - on final failure the player sees it: a stale-chunk error (the game was redeployed under an
 *     open tab) shows the service worker's "Reload" banner (src/engine/swRegister.js, the same
 *     element its own stale-chunk listener uses, so it is never duplicated); anything else shows
 *     a toast through the notifier the game registers (the HUD toast);
 *   - the error is rethrown (callers keep their own recovery) and tagged as reported so the
 *     global handler below doesn't toast it a second time.
 *
 * Vite still code-splits on the literal `import('./x.js')` inside the arrow.
 */
import { isStaleChunkError, showUpdateBanner } from '../engine/swRegister.js';

const REPORTED = Symbol.for('copolla.errorReported');

let notifier = (msg) => console.warn(`[copolla] ${msg}`);
let testRecorder = null;
const TOAST_COOLDOWN_MS = 4000;
let lastToastAt = -Infinity;
let lastToastMsg = '';

/** Register how errors are shown to the player (boot: the HUD toast). */
export function setErrorNotifier(fn) {
  if (typeof fn === 'function') notifier = fn;
}

/** Test mode: record every surfaced error ({ kind, message }) for e2e assertions. */
export function setErrorRecorder(fn) {
  testRecorder = typeof fn === 'function' ? fn : null;
}

function messageOf(err) {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  return String(err.message || err.reason || err);
}

function markReported(err) {
  if (err && (typeof err === 'object' || typeof err === 'function')) {
    try {
      Object.defineProperty(err, REPORTED, { value: true, configurable: true });
    } catch {
      // frozen error object: fine, worst case it is toasted twice
    }
  }
}

export function isReported(err) {
  return Boolean(err && (typeof err === 'object' || typeof err === 'function') && err[REPORTED]);
}

/** Show `msg` to the player (rate-limited, never throws). */
export function notifyPlayer(msg) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (msg === lastToastMsg && now - lastToastAt < TOAST_COOLDOWN_MS) return;
  lastToastAt = now;
  lastToastMsg = msg;
  try {
    notifier(msg);
  } catch (err) {
    console.error('[copolla] error notifier failed', err);
  }
}

/** Surface a failure the player should know about (stale chunk -> reload banner). */
export function reportError(kind, err, playerMessage) {
  console.error(`[${kind}]`, err);
  try {
    testRecorder?.({ kind, message: messageOf(err) });
  } catch {
    // ignore
  }
  if (isStaleChunkError(err)) {
    showUpdateBanner({
      message: 'The game was updated. Reload to finish loading (save first if you can).',
      actionLabel: 'Reload',
      onAction: () => location.reload(),
    });
  } else if (playerMessage) {
    notifyPlayer(playerMessage);
  }
  markReported(err);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Load a lazy module with one retry and a visible error.
 * @template T
 * @param {string} label shown to the player on failure ("Bag", "Battle scene"...)
 * @param {() => Promise<T>} importer `() => import('./module.js')`
 * @param {{ retries?: number, retryDelayMs?: number }} [opts]
 * @returns {Promise<T>}
 */
export async function loadLazy(label, importer, { retries = 1, retryDelayMs = 350 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await importer();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        console.warn(`[lazy] ${label} failed to load, retrying`, err);
        await sleep(retryDelayMs);
      }
    }
  }
  reportError('lazy', lastErr, `${label} failed to load. Check your connection, or reload the page if this persists.`);
  throw lastErr;
}

let rejectionHandlerInstalled = false;

/**
 * Global `unhandledrejection` handler: log it, toast it (unless loadLazy already did) and, in
 * test mode, record it. Stale-chunk rejections get the reload banner. Idempotent.
 */
export function installUnhandledRejectionHandler(target = typeof window !== 'undefined' ? window : null) {
  if (!target || rejectionHandlerInstalled) return false;
  rejectionHandlerInstalled = true;
  target.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    if (isReported(reason)) {
      // loadLazy() already showed it; the caller just didn't catch the rethrow.
      event.preventDefault?.();
      return;
    }
    reportError('unhandledrejection', reason, 'Something went wrong. If the game seems stuck, reload the page.');
  });
  return true;
}
