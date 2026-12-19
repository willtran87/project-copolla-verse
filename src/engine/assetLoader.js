import * as THREE from 'three';
import { createGetAnchorWorldPos } from './assetLoader/anchors.js';
import { applyJuiceMotion, JUICE_DURATIONS } from './assetLoader/juiceMotion.js';
import { applyBoneScale, holdEnv } from './assetLoader/poseMath.js';
import { createApplySkillBonePose } from './assetLoader/skillBonePose.js';
import {
  applyTextureQuality,
  computeEmbeddedTextureKeys,
  deduplicateModelTextures,
  releaseCanonicalTextures,
  retainCanonicalTextures,
  TEXTURE_SLOTS,
} from './assetLoader/textures.js';

export { JUICE_DURATIONS };

THREE.Cache.enabled = true;

function getAppBaseUri() {
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      const baseUrl = new URL('.', document.baseURI);
      baseUrl.pathname = baseUrl.pathname.replace(
        /\/dev(?:\/[^/]+)?(?:\/index\.html)?\/?$/i,
        '/'
      );
      baseUrl.search = '';
      baseUrl.hash = '';
      return baseUrl.href;
    } catch {
      return document.baseURI;
    }
  }
  return null;
}

function resolveAssetUrl(url) {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const clean = url.replace(/^\/+/, '');
  const appBase = getAppBaseUri();
  if (appBase) {
    return new URL(clean, appBase).href;
  }
  const base = (import.meta.env && import.meta.env.BASE_URL) || './';
  return `${base.replace(/\/+$/, '')}/${clean}`;
}

/**
 * GLTFLoader + DRACOLoader + SkeletonUtils live in their own `three-loaders` chunk (vite.config.js)
 * and are imported dynamically, so they are not part of the boot modulepreload set and do not
 * delay the first module evaluation. Boot needs models straight away, so in a browser the import
 * is started as soon as this module evaluates (in parallel with the rest of startup); until it
 * resolves, preloadModel() waits on it. `_loaders` is set once ready so later loads stay sync.
 */
let _loaders = null; // { loader: GLTFLoader, cloneSkinned: SkeletonUtils.clone } once loaded
let _loadersPromise = null;

function loadGltfLoaders() {
  if (_loaders) return Promise.resolve(_loaders);
  if (_loadersPromise) return _loadersPromise;
  // Destructure inside each .then() so Rollup can still tree-shake the dynamically imported
  // modules (SkeletonUtils is only needed for clone()).
  _loadersPromise = Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => GLTFLoader),
    import('three/examples/jsm/loaders/DRACOLoader.js').then(({ DRACOLoader }) => DRACOLoader),
    import('three/examples/jsm/utils/SkeletonUtils.js').then(({ clone }) => clone),
  ])
    .then(([GLTFLoader, DRACOLoader, cloneSkinned]) => {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath(resolveAssetUrl('/draco/'));
      dracoLoader.setDecoderConfig({ type: 'wasm' });
      dracoLoader.setWorkerLimit(
        typeof navigator !== 'undefined' ? Math.min(4, navigator.hardwareConcurrency || 2) : 2
      );
      if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
        dracoLoader.preload();
      }
      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);
      _loaders = { loader, cloneSkinned };
      return _loaders;
    })
    .catch((err) => {
      // e.g. a stale chunk after a redeploy: let the next model request try the import again.
      _loadersPromise = null;
      throw err;
    });
  return _loadersPromise;
}

if (typeof window !== 'undefined') {
  // Failures surface (and are retried) through preloadModel()'s fallback path.
  loadGltfLoaders().catch(() => {});
}

function loadGltf(resolvedUrl) {
  if (_loaders) return _loaders.loader.loadAsync(resolvedUrl);
  return loadGltfLoaders().then(({ loader }) => loader.loadAsync(resolvedUrl));
}

const cache = new Map();

const MAX_CREATURE_CACHE = 32;
let _lruClock = 0;

const PINNED_ASSET_RE = /\/(trainer|npcs\/|props\/)|joeball/i;
const CREATURE_ASSET_RE = /\/models\/creatures\/([^/]+)\.glb(\?|$)/i;
const STARTER_IDS = new Set(['bulbajoe', 'pyrojoe', 'aquajoe']);

function isPinnedUrl(url) {
  const s = String(url || '');
  if (PINNED_ASSET_RE.test(s)) return true;
  const m = CREATURE_ASSET_RE.exec(s);
  if (!m) return true; // Non-creature assets are pinned
  return STARTER_IDS.has(m[1].toLowerCase());
}


/**
 * THREE.Cache is global and never evicts. Keep only shared external images (e.g. the Joe-face
 * WebPs, reused across many GLBs and needed for URL-keyed dedupe); drop the GLB ArrayBuffer itself
 * (the record/promise cache already dedupes loads) and every one-off `blob:` ImageBitmap entry
 * created for embedded textures (their blob URLs are revoked after parse and can never hit again).
 * In-flight entries (Promises) are left alone and get pruned after a later load.
 */
function pruneThreeCacheAfterLoad(resolvedUrl) {
  const files = THREE.Cache?.files;
  if (!files) return;
  if (resolvedUrl) THREE.Cache.remove(resolvedUrl);
  for (const key of Object.keys(files)) {
    const val = files[key];
    if (val && typeof val.then === 'function') continue;
    if (/^blob:/i.test(key) || /\.(glb|gltf)(\?|#|$)/i.test(key)) {
      THREE.Cache.remove(key);
    }
  }
}

function disposeCachedScene(gltf) {
  const root = gltf?.scene || gltf?.scenes?.[0];
  if (!root) return;
  const geos = new Set();
  const mats = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.geometry && !obj.geometry._shared && obj.geometry !== FALLBACK_GEO) {
      geos.add(obj.geometry);
    }
    if (obj.material) {
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (!mat) continue;
        if (!mat._shared) mats.add(mat);
        for (const slot of TEXTURE_SLOTS) {
          const tex = mat[slot];
          if (tex && tex.isTexture && !tex._sharedCanonical) {
            textures.add(tex);
          }
        }
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of mats) mat.dispose();
  for (const geo of geos) geo.dispose();
}

function evictCreatureCacheIfNeeded(protectedUrl = null) {
  const unpinned = [];
  for (const rec of cache.values()) {
    if (!rec.pinned && !rec.evicted) {
      unpinned.push(rec);
    }
  }
  if (unpinned.length <= MAX_CREATURE_CACHE) return;

  const evictable = unpinned
    .filter((rec) => rec.url !== protectedUrl && rec.entry && rec.activeInstances === 0)
    .sort((a, b) => a.lastUsed - b.lastUsed);

  let excess = unpinned.length - MAX_CREATURE_CACHE;
  for (const rec of evictable) {
    if (excess <= 0) break;
    rec.evicted = true;
    cache.delete(rec.url);
    if (rec.entry?.gltf) {
      disposeCachedScene(rec.entry.gltf);
    }
    // After the scene's own resources: free shared base-colour maps no other cached model uses.
    releaseCanonicalTextures(rec.canonicalTextures);
    rec.canonicalTextures = null;
    excess -= 1;
  }
}

function createFallbackEntry(url) {
  const rawBox = new THREE.Box3(
    new THREE.Vector3(-0.4, 0, -0.4),
    new THREE.Vector3(0.4, 1.0, 0.4)
  );
  return {
    url,
    gltf: null,
    isFallback: true,
    rawBox,
    rawSize: new THREE.Vector3(0.8, 1.0, 0.8),
    rawCenter: new THREE.Vector3(0, 0.5, 0),
  };
}

const FALLBACK_GEO = new THREE.CylinderGeometry(0.78, 1.0, 1.0, 8);

function createFallbackGroup(height, colorHex, castShadow, receiveShadow) {
  const h = Math.max(0.25, height || 1.0);
  const r = Math.max(0.18, h * 0.34);
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: colorHex,
    flatShading: true,
  });
  mat._clonedInstance = true;
  const mesh = new THREE.Mesh(FALLBACK_GEO, mat);
  mesh.scale.set(r, h, r);
  mesh.position.y = h * 0.5;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return { group, ownedMats: [mat], materials: [mat] };
}

// url -> { count, retryAt }: transient load failures are retried after a growing backoff
// instead of caching the grey fallback mesh for the whole session.
const _failedLoads = new Map();

export function preloadModel(url) {
  if (!url) return Promise.resolve(createFallbackEntry('missing'));
  const resolved = resolveAssetUrl(url);
  if (cache.has(url)) {
    const existing = cache.get(url);
    existing.lastUsed = ++_lruClock;
    return existing.promise;
  }
  const failed = _failedLoads.get(url);
  if (failed && Date.now() < failed.retryAt) {
    return Promise.resolve(createFallbackEntry(url));
  }

  const rec = {
    url,
    promise: null,
    entry: null,
    activeInstances: 0,
    lastUsed: ++_lruClock,
    pinned: isPinnedUrl(url),
    evicted: false,
    canonicalTextures: null,
  };
  cache.set(url, rec);

  rec.promise = loadGltf(resolved)
    .then(async (gltf) => {
      _failedLoads.delete(url);
      const root = gltf.scene || gltf.scenes[0];
      if (!root) {
        pruneThreeCacheAfterLoad(resolved);
        const fb = createFallbackEntry(url);
        rec.entry = fb;
        return fb;
      }
      let embeddedKeys = null;
      try {
        embeddedKeys = await computeEmbeddedTextureKeys(gltf);
      } catch {
        embeddedKeys = null;
      }
      rec.canonicalTextures = deduplicateModelTextures(root, url, embeddedKeys);
      retainCanonicalTextures(rec.canonicalTextures);
      pruneThreeCacheAfterLoad(resolved);
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const entry = {
        url,
        gltf,
        isFallback: false,
        rawBox: box,
        rawSize: size,
        rawCenter: center,
      };
      rec.entry = entry;
      rec.lastUsed = ++_lruClock;
      evictCreatureCacheIfNeeded(url);
      return entry;
    })
    .catch((err) => {
      console.warn(`[assetLoader] Failed to load "${url}", using fallback mesh:`, err);
      pruneThreeCacheAfterLoad(resolved);
      const fb = createFallbackEntry(url);
      rec.entry = fb;
      // Don't pin the fallback forever: forget this record so a later request retries the load
      // (after a short backoff so a genuinely missing file isn't re-fetched every frame).
      const prev = _failedLoads.get(url);
      const count = (prev?.count || 0) + 1;
      _failedLoads.set(url, { count, retryAt: Date.now() + Math.min(60000, 2000 * 2 ** (count - 1)) });
      rec.evicted = true;
      if (cache.get(url) === rec) cache.delete(url);
      return fb;
    });

  return rec.promise;
}

export async function preloadAllModels(urls, onProgress, concurrency = 6) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  const total = unique.length;
  let loaded = 0;
  if (total === 0) {
    onProgress?.(0, 0);
    return;
  }
  const limit = Math.max(1, Math.min(total, Math.floor(Number(concurrency) || 6)));
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < total) {
      const idx = nextIndex++;
      const url = unique[idx];
      try {
        await preloadModel(url);
      } finally {
        loaded += 1;
        onProgress?.(loaded, total);
      }
    }
  };
  await Promise.all(Array.from({ length: limit }, () => worker()));
}

/**
 * Instantiate an independent clone of a GLB (using SkeletonUtils.clone so SkinnedMeshes
 * and AnimationMixers work independently per instance), scaled to `targetHeight` and grounded at y=0.
 * Falls back gracefully to a stylized placeholder mesh if the GLB failed to load.
 */
export async function instantiateModel(
  url,
  {
    targetHeight = null,
    castShadow = true,
    receiveShadow = true,
    fallbackColor = 0x94a3b8,
    combatMode = false,
    proceduralMotion = !/\/(trainer|npcs\/[^/]+)\.glb(\?|$)/i.test(String(url)),
  } = {}
) {
  const entryPromise = preloadModel(url);
  let trackedRec = url ? cache.get(url) || null : null;
  if (trackedRec && !trackedRec.evicted) {
    trackedRec.activeInstances += 1;
    trackedRec.lastUsed = ++_lruClock;
  } else {
    trackedRec = null;
  }

  let entry;
  try {
    entry = await entryPromise;
  } catch (err) {
    if (trackedRec) {
      trackedRec.activeInstances = Math.max(0, trackedRec.activeInstances - 1);
      trackedRec.lastUsed = ++_lruClock;
      trackedRec = null;
    }
    throw err;
  }
  const root = new THREE.Group();
  root.name = 'AssetRoot';

  let sceneClone;
  const materials = [];
  const ownedMats = [];
  let clips = [];
  let mixer = null;

  const bones = {};
  const cachedBones = [];
  const registerBone = (boneObj) => {
    if (!boneObj || !boneObj.name) return;
    bones[boneObj.name] = boneObj;
    const norm = boneObj.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm && !bones[norm]) bones[norm] = boneObj;
    cachedBones.push(boneObj);
  };
  const findBone = (...names) => {
    for (const n of names) {
      if (bones[n]) return bones[n];
      const norm = n.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (bones[norm]) return bones[norm];
    }
    return null;
  };

  if (entry.isFallback || !entry.gltf) {
    const fb = createFallbackGroup(targetHeight || 1.0, fallbackColor, castShadow, receiveShadow);
    sceneClone = fb.group;
    ownedMats.push(...fb.ownedMats);
    materials.push(...fb.materials);
    root.add(sceneClone);
  } else {
    const { gltf, rawBox, rawSize, rawCenter } = entry;
    // A loaded (non-fallback) entry implies the loaders chunk resolved, so this stays synchronous.
    const { cloneSkinned } = _loaders || (await loadGltfLoaders());
    sceneClone = cloneSkinned(gltf.scene || gltf.scenes[0]);

    let scale = 1.0;
    if (targetHeight !== null && rawSize.y > 1e-4) {
      scale = targetHeight / rawSize.y;
    }
    sceneClone.scale.multiplyScalar(scale);
    sceneClone.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);
    root.add(sceneClone);

    sceneClone.updateMatrixWorld(true);
    const invSceneQuat = new THREE.Quaternion();
    sceneClone.getWorldQuaternion(invSceneQuat).invert();
    const tmpBoneQuat = new THREE.Quaternion();

    sceneClone.traverse((obj) => {
      if (obj.isBone || obj.type === 'Bone') {
        obj._baseQuat = obj.quaternion.clone();
        obj._baseScale = obj.scale.clone();
        obj._juiceScaled = false;
        obj.getWorldQuaternion(tmpBoneQuat);
        obj._restInv = invSceneQuat.clone().multiply(tmpBoneQuat).invert();
        registerBone(obj);
      }
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        if (obj.material) {
          const prepareMat = (m) => {
            if (!m) return m;
            let mat = m;
            if (combatMode && !mat._clonedInstance) {
              mat = mat.clone();
              mat._clonedInstance = true;
              mat._clonedForFlash = true;
              ownedMats.push(mat);
              if (mat.emissive && mat._baseEmissiveHex === undefined) {
                mat._baseEmissiveHex = mat.emissive.getHex();
                mat._baseEmissiveIntensity = mat.emissiveIntensity;
              }
            }
            if (mat.map) {
              applyTextureQuality(mat.map);
            }
            if ('roughness' in mat && typeof mat.roughness === 'number' && Number.isFinite(mat.roughness)) {
              mat.roughness = Math.min(0.86, mat.roughness);
            }
            materials.push(mat);
            return mat;
          };
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(prepareMat);
          } else {
            obj.material = prepareMat(obj.material);
          }
        }
      }
    });

    clips = gltf.animations || [];
    if (clips.length > 0) {
      mixer = new THREE.AnimationMixer(sceneClone);
    }
  }

  const baseScale = sceneClone.scale.clone();
  const basePos = sceneClone.position.clone();
  const baseRot = sceneClone.rotation.clone();
  const animPhase = Math.random() * Math.PI * 2;
  let animClock = 0;

  let activeAction = null;
  let activeName = null;
  let flashTimer = null;
  let juiceKind = null;
  let juiceTimer = 0;
  let juiceDuration = 0;
  let juiceOpts = {};
  let disposed = false;
  let hasJuiceBoneScales = false;

  const setBoneScale = (bone, multX, multY = multX, multZ = multX) => {
    if (applyBoneScale(bone, multX, multY, multZ)) {
      hasJuiceBoneScales = true;
    }
  };

  const resetJuiceBoneScales = () => {
    if (!hasJuiceBoneScales || cachedBones.length === 0) return;
    for (const b of cachedBones) {
      if (b._juiceScaled && b._baseScale) {
        b.scale.copy(b._baseScale);
        b._juiceScaled = false;
      }
    }
    hasJuiceBoneScales = false;
  };

  const resetTransformToBase = () => {
    sceneClone.scale.copy(baseScale);
    sceneClone.position.copy(basePos);
    sceneClone.rotation.copy(baseRot);
    if (!mixer && cachedBones.length > 0) {
      for (const b of cachedBones) {
        if (b._baseQuat) b.quaternion.copy(b._baseQuat);
      }
    }
    resetJuiceBoneScales();
  };

  const applySkillBonePose = createApplySkillBonePose({ cachedBones, findBone, setBoneScale });

  const triggerJuice = (kind, opts = {}) => {
    if (disposed) return;
    if (!kind || !(kind in JUICE_DURATIONS)) {
      juiceKind = null;
      juiceDuration = 0;
      juiceTimer = 0;
      juiceOpts = {};
      resetTransformToBase();
      return;
    }
    if (juiceKind) {
      if (!mixer && cachedBones.length > 0) {
        for (const b of cachedBones) {
          if (b._baseQuat) b.quaternion.copy(b._baseQuat);
        }
      }
      resetJuiceBoneScales();
    }
    juiceKind = kind;
    juiceOpts = opts && typeof opts === 'object' ? { ...opts } : {};
    const customDur = Number(juiceOpts.duration);
    juiceDuration = Number.isFinite(customDur) && customDur > 0 ? customDur : JUICE_DURATIONS[kind];
    juiceTimer = juiceDuration;
  };

  const defaultTimeScale = combatMode ? 1.25 : 1.0;

  const play = (
    clipName,
    {
      loop = THREE.LoopRepeat,
      fade = 0.14,
      clampWhenFinished = false,
      timeScale = defaultTimeScale,
      keepJuice = false,
    } = {}
  ) => {
    if (disposed) return null;
    if (!mixer || clips.length === 0) return null;
    const clip = clips.find((c) => c.name === clipName) || clips[0];
    if (!clip) return null;
    if (activeName === clip.name && loop === THREE.LoopRepeat && activeAction?.isRunning()) {
      activeAction.setEffectiveTimeScale(timeScale);
      return activeAction;
    }
    if (activeName !== clip.name && !keepJuice) {
      juiceKind = null;
      juiceDuration = 0;
      juiceTimer = 0;
      juiceOpts = {};
      resetTransformToBase();
    }
    const nextAction = mixer.clipAction(clip);
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setLoop(loop, loop === THREE.LoopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = clampWhenFinished;
    nextAction.setEffectiveTimeScale(timeScale);
    nextAction.setEffectiveWeight(1);
    if (activeAction && activeAction !== nextAction) {
      if (activeAction.isRunning()) {
        activeAction.crossFadeTo(nextAction, fade, false);
      } else {
        activeAction.stop();
        nextAction.fadeIn(fade);
      }
    }
    nextAction.play();
    activeAction = nextAction;
    activeName = clip.name;
    return nextAction;
  };

  const onMixerFinished = (e) => {
    if (disposed || !mixer) return;
    if (e.action === activeAction && !e.action.clampWhenFinished && activeName !== 'Idle') {
      const hasIdle = clips.some((c) => c.name === 'Idle');
      if (hasIdle) {
        play('Idle', {
          loop: THREE.LoopRepeat,
          fade: 0.14,
          timeScale: defaultTimeScale,
          keepJuice: true,
        });
      }
    }
  };
  if (mixer) {
    mixer.addEventListener('finished', onMixerFinished);
  }

  if (clips.length > 0) {
    play(clips[0].name);
  }

  const getAnchorWorldPos = createGetAnchorWorldPos({ root, findBone });

  return {
    root,
    model: sceneClone,
    mixer,
    clips: clips.map((c) => c.name),
    materials,
    isFallback: Boolean(entry.isFallback),
    play,
    triggerJuice,
    getAnchorWorldPos,
    update(dt) {
      if (disposed) return;
      if (!root.visible) return;
      if (mixer && activeAction && activeAction.getClip()?.tracks?.length > 0) mixer.update(dt);

      const safeDt = Math.max(0, Math.min(Number(dt) || 0, 0.1));
      const hasProceduralClip =
        proceduralMotion && (activeName === 'Idle' || activeName === 'Walk' || activeName === 'Run');
      const hasJuice = juiceTimer > 0 && Boolean(juiceKind);

      if (!hasProceduralClip && !hasJuice) {
        resetJuiceBoneScales();
        return;
      }
      if (!hasJuice) {
        resetJuiceBoneScales();
      }

      animClock += safeDt;

      let sx = 1;
      let sy = 1;
      let sz = 1;
      let px = 0;
      let py = 0;
      let pz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;

      if (activeName === 'Idle') {
        if (combatMode) {
          const beat = animClock * 4.2 + animPhase;
          const hop = Math.abs(Math.sin(beat));
          const breath = Math.sin(beat * 2);
          py += 0.055 * hop;
          sy *= 1 + 0.052 * breath;
          sx *= 1 - 0.026 * breath;
          sz *= 1 - 0.026 * breath;
          rz += 0.055 * Math.sin(beat);
          ry += 0.075 * Math.sin(animClock * 2.1 + animPhase);
          rx += 0.04 * breath;
        } else {
          const breath = Math.sin(animClock * 2.8 + animPhase);
          const bob = Math.abs(Math.sin(animClock * 2.8 + animPhase));
          py += 0.015 * bob;
          sy *= 1 + 0.032 * breath;
          sx *= 1 - 0.016 * breath;
          sz *= 1 - 0.016 * breath;
        }
      } else if (activeName === 'Walk' || activeName === 'Run') {
        const isRun = activeName === 'Run';
        const freq = isRun ? 11.0 : 7.5;
        const stride = Math.sin(animClock * freq + animPhase);
        const bounce = Math.abs(stride);
        rx += isRun ? 0.055 : 0.04;
        py += (isRun ? 0.045 : 0.028) * bounce;
        rz += (isRun ? 0.032 : 0.02) * stride;
        const bobSq = bounce - 0.5;
        sy *= 1 + (isRun ? 0.024 : 0.016) * bobSq;
        sx *= 1 - (isRun ? 0.012 : 0.008) * bobSq;
        sz *= 1 - (isRun ? 0.012 : 0.008) * bobSq;
      }

      if (hasJuice) {
        const u = Math.min(1, Math.max(0, 1 - juiceTimer / Math.max(1e-4, juiceDuration)));
        const env = holdEnv(u);
        const intenRaw = Number(juiceOpts.intensity);
        const inten = Number.isFinite(intenRaw) && intenRaw > 0 ? Math.min(2.5, intenRaw) : 1.0;

        if (!mixer && cachedBones.length > 0) {
          for (const b of cachedBones) {
            if (b._baseQuat) b.quaternion.copy(b._baseQuat);
          }
        }
        resetJuiceBoneScales();
        applySkillBonePose(juiceKind, u, env, juiceOpts);
        const juiceXf = { sx, sy, sz, px, py, pz, rx, ry, rz };
        applyJuiceMotion(juiceKind, juiceOpts, u, env, inten, juiceXf);
        ({ sx, sy, sz, px, py, pz, rx, ry, rz } = juiceXf);

        py = Math.max(juiceKind === 'dig_drill' ? -0.75 : -0.08, py);
        if (juiceKind !== 'sky_drop' && juiceKind !== 'dig_drill' && juiceKind !== 'dive_tuck') {
          rx = Math.min(0.44, rx);
        }

        juiceTimer = Math.max(0, juiceTimer - safeDt);
        if (juiceTimer <= 0) {
          juiceKind = null;
          juiceDuration = 0;
          juiceOpts = {};
          if (!mixer && cachedBones.length > 0) {
            for (const b of cachedBones) {
              if (b._baseQuat) b.quaternion.copy(b._baseQuat);
            }
          }
          resetJuiceBoneScales();
        }
      }

      sceneClone.scale.set(baseScale.x * sx, baseScale.y * sy, baseScale.z * sz);
      sceneClone.position.set(basePos.x + px, basePos.y + py, basePos.z + pz);
      sceneClone.rotation.set(baseRot.x + rx, baseRot.y + ry, baseRot.z + rz);
      if (hasJuice && juiceTimer <= 0 && !hasProceduralClip) {
        resetTransformToBase();
      }
    },
    flash(colorHex = 0xffffff, durationMs = 140) {
      if (disposed) return;
      const cloned = [];
      sceneClone.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        if (Array.isArray(o.material)) {
          o.material = o.material.map((m) => {
            if (m && !m._clonedInstance) {
              const cm = m.clone();
              cm._clonedInstance = true;
              cm._clonedForFlash = true;
              ownedMats.push(cm);
              return cm;
            }
            return m;
          });
          for (const m of o.material) {
            if (m?.emissive) {
              if (m._baseEmissiveHex === undefined) {
                m._baseEmissiveHex = m.emissive.getHex();
                m._baseEmissiveIntensity = m.emissiveIntensity;
              }
              cloned.push(m);
              m.emissive.setHex(colorHex);
              m.emissiveIntensity = 0.75;
            }
          }
        } else {
          if (!o.material._clonedInstance) {
            const cm = o.material.clone();
            cm._clonedInstance = true;
            cm._clonedForFlash = true;
            o.material = cm;
            ownedMats.push(cm);
          }
          if (o.material?.emissive) {
            if (o.material._baseEmissiveHex === undefined) {
              o.material._baseEmissiveHex = o.material.emissive.getHex();
              o.material._baseEmissiveIntensity = o.material.emissiveIntensity;
            }
            cloned.push(o.material);
            o.material.emissive.setHex(colorHex);
            o.material.emissiveIntensity = 0.75;
          }
        }
      });
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        if (disposed) return;
        for (const m of cloned) {
          m.emissive.setHex(m._baseEmissiveHex ?? 0x000000);
          m.emissiveIntensity = m._baseEmissiveIntensity ?? 0;
        }
      }, durationMs);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = null;
      }
      if (mixer) {
        mixer.removeEventListener('finished', onMixerFinished);
        mixer.stopAllAction();
        mixer.uncacheRoot(sceneClone);
      }
      activeAction = null;
      activeName = null;
      root.parent?.remove(root);

      const toDispose = new Set();
      for (const m of ownedMats) {
        if (m && m._clonedInstance === true) toDispose.add(m);
      }
      sceneClone.traverse((o) => {
        // Each instance's skinned meshes get their own Skeleton from SkeletonUtils.clone; its
        // bone texture (one GPU float texture per skeleton) is only freed by skeleton.dispose().
        if (o.isSkinnedMesh) o.skeleton?.dispose?.();
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && m._clonedInstance === true) toDispose.add(m);
        }
      });
      for (const m of toDispose) {
        m.dispose();
      }
      ownedMats.length = 0;

      if (trackedRec) {
        trackedRec.activeInstances = Math.max(0, trackedRec.activeInstances - 1);
        trackedRec.lastUsed = ++_lruClock;
        const wasUnpinned = !trackedRec.pinned && !trackedRec.evicted;
        trackedRec = null;
        if (wasUnpinned) {
          evictCreatureCacheIfNeeded();
        }
      }
    },
  };
}
