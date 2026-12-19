/* Copolla-verse service worker.
 *
 * Strategies (all paths are resolved against the registration scope, so the game works when
 * deployed under a subpath such as https://user.github.io/repo/):
 *   - navigations / index.html : network-first (revalidating, 4 s timeout) -> cached copy offline
 *   - assets/**                : cache-first (Vite content-hashed, immutable)
 *   - models/**, draco/**      : cache-first in a cache keyed by a hash of public/models + draco
 *   - everything else          : untouched (cross-origin fonts, POST, Range requests, ...)
 *
 * The placeholders below are replaced at build time by the `copolla-sw` plugin in
 * vite.config.js. Unreplaced (e.g. served by `vite dev`) the worker caches nothing.
 *
 * Updates: a new worker installs in the background (pre-filling its cache, copying unchanged
 * hashed files from the previous cache) and then WAITS, so tabs running the old build keep
 * their old chunks. The page may post {type:'SKIP_WAITING'} after asking the player (see
 * src/engine/swRegister.js). On activate, every copolla-* cache that is not current is deleted.
 */
const VERSION = '__COPOLLA_SW_VERSION__';
const MODELS_VERSION = '__COPOLLA_MODELS_VERSION__';
const PRECACHE = /*__COPOLLA_PRECACHE__*/ [];

const IS_BUILT = !VERSION.startsWith('__');
const PREFIX = 'copolla-';
const CORE_CACHE = `${PREFIX}core-${VERSION}`;
const MODELS_CACHE = `${PREFIX}models-${MODELS_VERSION}`;
const NAV_TIMEOUT_MS = 4000;
// ignoreVary: dev/preview servers send `Vary: Origin` and hosts send `Vary: Accept-Encoding`;
// entries are stored by bare URL, so honouring Vary would make every crossorigin module-script
// lookup miss. Safe here: assets are content-hashed and models are keyed by MODELS_VERSION.
const MATCH = { ignoreVary: true };
const MATCH_ANY_QUERY = { ignoreVary: true, ignoreSearch: true };

const SCOPE = new URL(self.registration ? self.registration.scope : './', self.location.href);
const scoped = (p) => new URL(p, SCOPE).href;
const ASSETS_PREFIX = scoped('assets/');
const MODELS_PREFIXES = [scoped('models/'), scoped('draco/')];
const INDEX_URLS = new Set([SCOPE.href, scoped('index.html')]);
// Unhashed shell files (manifest, icons) listed in PRECACHE, served cache-first.
const SHELL_URLS = new Set(PRECACHE.filter((p) => p !== './' && !p.startsWith('./assets/')).map(scoped));

self.addEventListener('install', (event) => {
  if (!IS_BUILT) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([CORE_CACHE, MODELS_CACHE]);
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && !keep.has(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: VERSION, modelsVersion: MODELS_VERSION, precache: PRECACHE.length });
  }
});

self.addEventListener('fetch', (event) => {
  if (!IS_BUILT) return;
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.href.startsWith(SCOPE.href)) return;

  if (req.mode === 'navigate' || INDEX_URLS.has(url.origin + url.pathname)) {
    event.respondWith(networkFirst(req));
    return;
  }
  const bare = url.origin + url.pathname;
  if (bare.startsWith(ASSETS_PREFIX)) {
    event.respondWith(cacheFirst(req, CORE_CACHE));
    return;
  }
  if (SHELL_URLS.has(bare)) {
    event.respondWith(cacheFirst(req, CORE_CACHE));
    return;
  }
  if (MODELS_PREFIXES.some((p) => bare.startsWith(p))) {
    event.respondWith(cacheFirst(req, MODELS_CACHE));
  }
});

async function precache() {
  const cache = await caches.open(CORE_CACHE);
  const oldCoreNames = (await caches.keys()).filter((k) => k.startsWith(`${PREFIX}core-`) && k !== CORE_CACHE);
  const oldCaches = await Promise.all(oldCoreNames.map((k) => caches.open(k)));
  await Promise.all(
    PRECACHE.map(async (rel) => {
      const href = scoped(rel);
      if (await cache.match(href, MATCH)) return;
      // Hashed files are immutable: reuse a copy from the previous build's cache if present.
      if (href.startsWith(ASSETS_PREFIX)) {
        for (const old of oldCaches) {
          const hit = await old.match(href, MATCH);
          if (hit) {
            await cache.put(href, hit);
            return;
          }
        }
      }
      const res = await fetch(new Request(href, { cache: 'reload', credentials: 'same-origin' }));
      if (!res.ok) throw new Error(`precache ${href}: HTTP ${res.status}`);
      await cache.put(href, await cleanResponse(res));
    })
  );
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, MATCH_ANY_QUERY);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    cache.put(req.url.split('?')[0], res.clone()).catch(() => {});
  }
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(CORE_CACHE);
  const url = new URL(req.url);
  const isIndex = INDEX_URLS.has(url.origin + url.pathname);
  const cacheKey = isIndex ? SCOPE.href : url.origin + url.pathname;
  try {
    const res = await withTimeout(
      fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'follow' })),
      NAV_TIMEOUT_MS
    );
    if (res.ok && res.type === 'basic') {
      const clean = await cleanResponse(res);
      cache.put(cacheKey, clean.clone()).catch(() => {});
      return clean;
    }
    if (res.status >= 500) {
      const fallback = await cache.match(cacheKey, MATCH);
      if (fallback) return fallback;
    }
    return res;
  } catch (err) {
    const fallback =
      (await cache.match(cacheKey, MATCH)) || (isIndex ? null : await cache.match(req, MATCH_ANY_QUERY));
    if (fallback) return fallback;
    throw err;
  }
}

/** Redirected responses can't be used to answer navigations; rebuild them as plain 200s. */
async function cleanResponse(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}
