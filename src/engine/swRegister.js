// @ts-check
/**
 * PWA glue: service worker registration + stale-chunk recovery.
 *
 * One call from main.js:   initPwa();
 *
 *  - Registers ./sw.js (relative to the page, so it works under a GitHub Pages subpath) only in
 *    production builds, never in test mode (`?test`) or under automation (navigator.webdriver),
 *    unless `?sw=1` forces it (used by tests/e2e/pwa.spec.js). `?nosw` unregisters the worker and
 *    deletes its caches (support kill-switch).
 *  - When a new build has installed and is waiting, shows a small "Update ready" banner; the
 *    player chooses when to reload (the waiting worker never yanks chunks from an open tab).
 *  - When a lazy chunk fails to load (Vite `vite:preloadError`, or a dynamic import rejection
 *    after a redeploy removed the old file), shows a "Reload to update" banner instead of
 *    leaving a half-working game. Auto-reload is never forced, so unsaved progress isn't lost
 *    without the player's say.
 */

const BANNER_ID = 'copolla-update-banner';
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const STALE_CHUNK_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
  /Loading (CSS )?chunk [\w-]+ failed/i,
  /'text\/html' is not a valid JavaScript MIME type/i,
];

/**
 * True when `err` (Error, string or event reason) looks like a missing/stale lazy chunk.
 * @param {unknown} err
 * @returns {boolean}
 */
export function isStaleChunkError(err) {
  if (!err) return false;
  const e = /** @type {{message?: string, name?: string}} */ (err);
  const msg = typeof err === 'string' ? err : `${e.message || ''} ${e.name || ''}`;
  return STALE_CHUNK_PATTERNS.some((re) => re.test(msg));
}

function searchParams() {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams();
  }
}

/**
 * Decide whether to register. Exported for tests.
 * @param {{prod:boolean, testMode:boolean, webdriver:boolean, params:URLSearchParams, hasSW:boolean}} env
 */
export function shouldRegister(env) {
  if (!env.hasSW || !env.prod) return false;
  if (env.params.has('nosw')) return false;
  if (env.params.has('sw') && env.params.get('sw') !== '0') return true;
  if (env.testMode || env.webdriver) return false;
  return true;
}

/** Show (or update) a small fixed banner with an action button. Returns the element. */
export function showUpdateBanner({
  message = 'A new version of the game is available.',
  actionLabel = 'Reload',
  onAction = () => location.reload(),
} = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  let el = document.getElementById(BANNER_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = BANNER_ID;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:16px',
      'transform:translateX(-50%)',
      'z-index:2147483000',
      'display:flex',
      'gap:12px',
      'align-items:center',
      'padding:10px 14px',
      'background:#23272e',
      'color:#fff',
      'border:3px solid #fff',
      'border-radius:6px',
      'font:14px/1.3 "VT323", monospace',
      'box-shadow:0 4px 14px rgba(0,0,0,.4)',
      'max-width:calc(100vw - 32px)',
    ].join(';');
    document.body.appendChild(el);
  }
  el.textContent = '';
  const text = document.createElement('span');
  text.textContent = message;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = actionLabel;
  btn.style.cssText = 'font:inherit;padding:4px 10px;cursor:pointer;background:#e12d39;color:#fff;border:2px solid #fff;border-radius:4px';
  btn.addEventListener('click', () => onAction());
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss');
  close.style.cssText = 'font:inherit;background:none;color:#fff;border:none;cursor:pointer;font-size:18px';
  close.addEventListener('click', () => el.remove());
  el.append(text, btn, close);
  return el;
}

let staleHandled = false;

/**
 * Listen for failed lazy-chunk loads and offer a reload. Idempotent.
 * @param {{onStale?: (detail: unknown) => void}} [opts]
 */
export function installStaleChunkRecovery({ onStale } = {}) {
  if (typeof window === 'undefined') return;
  /** Idempotence flag lives on window so a re-imported module (HMR) does not install twice. */
  const win = /** @type {Window & {__copollaStaleChunkRecovery?: boolean}} */ (window);
  if (win.__copollaStaleChunkRecovery) return;
  win.__copollaStaleChunkRecovery = true;
  /** @param {unknown} detail */
  const handle = (detail) => {
    if (staleHandled) return;
    staleHandled = true;
    if (typeof onStale === 'function') {
      onStale(detail);
      return;
    }
    showUpdateBanner({
      message: 'The game was updated. Reload to finish loading (save first if you can).',
      actionLabel: 'Reload',
      onAction: () => location.reload(),
    });
  };
  // Vite fires this when a dynamic import's preload (JS or CSS) fails.
  window.addEventListener('vite:preloadError', (event) => {
    handle(/** @type {Event & {payload?: unknown}} */ (event).payload || event);
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isStaleChunkError(event.reason)) handle(event.reason);
  });
}

async function unregisterAll() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('copolla-')).map((k) => caches.delete(k)));
    }
  } catch {
    /* best effort */
  }
}

/**
 * Register the service worker. Resolves to the registration or null.
 * @param {object} [opts]
 * @param {(apply: () => void) => void} [opts.onUpdateReady] called when a new build is waiting;
 *        call `apply()` to activate it and reload. Default: show the update banner.
 * @param {string} [opts.url]  service worker script URL (default './sw.js')
 * @param {{prod:boolean, testMode:boolean, webdriver:boolean, params:URLSearchParams, hasSW:boolean}} [opts.env]
 *        overrides environment detection (tests)
 * @returns {Promise<ServiceWorkerRegistration|null>}
 */
export async function registerServiceWorker({ onUpdateReady, url = './sw.js', env } = {}) {
  if (typeof navigator === 'undefined') return null;
  const params = searchParams();
  const resolvedEnv = env || {
    prod: Boolean(import.meta.env?.PROD),
    testMode: Boolean(import.meta.env?.DEV) || params.has('test'),
    webdriver: Boolean(navigator.webdriver),
    params,
    hasSW: 'serviceWorker' in navigator,
  };
  if (resolvedEnv.hasSW && params.has('nosw')) {
    await unregisterAll();
    return null;
  }
  if (!shouldRegister(resolvedEnv)) return null;

  let reg;
  try {
    reg = await navigator.serviceWorker.register(url, { scope: './' });
  } catch (err) {
    console.warn('[sw] registration failed:', err);
    return null;
  }

  let reloading = false;
  const apply = () => {
    const waiting = reg.waiting;
    if (!waiting) {
      location.reload();
      return;
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    waiting.postMessage({ type: 'SKIP_WAITING' });
  };
  const notify = () => {
    // Only an UPDATE when a previous worker controls this page (not the first install).
    if (!navigator.serviceWorker.controller) return;
    if (typeof onUpdateReady === 'function') onUpdateReady(apply);
    else {
      showUpdateBanner({
        message: 'Update ready. Save your game, then reload to play the new version.',
        actionLabel: 'Reload',
        onAction: apply,
      });
    }
  };

  if (reg.waiting) notify();
  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed') notify();
    });
  });

  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastCheck < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheck = Date.now();
    reg.update().catch(() => {});
  });
  return reg;
}

/**
 * Everything main.js needs, in one call. Safe to call in dev/test: it does nothing there except
 * honour `?nosw` / `?sw=1`.
 */
/**
 * @param {{onStale?: (detail: unknown) => void, onUpdateReady?: (apply: () => void) => void, url?: string}} [opts]
 * @returns {Promise<ServiceWorkerRegistration|null>}
 */
export function initPwa(opts = {}) {
  const prod = Boolean(import.meta.env?.PROD);
  const params = searchParams();
  const testMode = Boolean(import.meta.env?.DEV) || params.has('test');
  if (prod && !testMode) installStaleChunkRecovery(opts);
  const run = () => registerServiceWorker(opts).catch(() => null);
  // Register after load so precaching never competes with the boot downloads.
  if (typeof document !== 'undefined' && document.readyState !== 'complete') {
    window.addEventListener('load', run, { once: true });
    return Promise.resolve(null);
  }
  return run();
}
