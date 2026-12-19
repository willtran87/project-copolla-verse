import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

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
const cache = new Map();

const MAX_CREATURE_CACHE = 32;
const sharedTextureCache = new Map();
const _imageUrlCache = new WeakMap();
let _texHashCanvas = null;
let _texHashCtx = null;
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

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'alphaMap',
  'lightMap',
  'specularMap',
  'envMap',
];

function getTextureSamplingKey(tex) {
  return `${tex.flipY ? 1 : 0}|${tex.colorSpace || ''}|${tex.wrapS}|${tex.wrapT}|${tex.repeat?.x ?? 1},${tex.repeat?.y ?? 1}|${tex.offset?.x ?? 0},${tex.offset?.y ?? 0}`;
}

function getTextureImageUrl(img) {
  if (!img) return '';
  const direct = img.currentSrc || img.src || '';
  if (direct) return direct;
  if (_imageUrlCache.has(img)) return _imageUrlCache.get(img);
  if (THREE.Cache?.files) {
    // THREE.Cache is pruned after every GLB parse (see pruneThreeCacheAfterLoad), so this only
    // scans the small set of shared external texture URLs.
    for (const [url, file] of Object.entries(THREE.Cache.files)) {
      if (file === img) {
        _imageUrlCache.set(img, url);
        return url;
      }
    }
  }
  return '';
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

function fnv1aBytes(bytes, hash = 0x811c9dc5) {
  let h = hash;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Exact dedupe keys for embedded (bufferView) glTF images: hash of the encoded image bytes.
 * Returns Map<Texture, string>. Textures with external URIs are keyed by URL elsewhere.
 */
async function computeEmbeddedTextureKeys(gltf) {
  const keys = new Map();
  const parser = gltf?.parser;
  const json = parser?.json;
  if (!parser?.associations || !json?.textures || !json?.images) return keys;
  const root = gltf.scene || gltf.scenes?.[0];
  if (!root) return keys;
  const textures = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m?.map?.isTexture) textures.add(m.map);
    }
  });
  const byView = new Map();
  for (const tex of textures) {
    const ref = parser.associations.get(tex);
    const texIdx = ref?.textures;
    if (texIdx === undefined) continue;
    const texDef = json.textures[texIdx];
    if (!texDef) continue;
    const srcIdx =
      texDef.extensions?.EXT_texture_webp?.source ??
      texDef.extensions?.KHR_texture_basisu?.source ??
      texDef.extensions?.EXT_texture_avif?.source ??
      texDef.source;
    const imgDef = json.images[srcIdx];
    if (!imgDef || imgDef.bufferView === undefined) continue;
    try {
      let hashKey = byView.get(imgDef.bufferView);
      if (!hashKey) {
        const buf = await parser.getDependency('bufferView', imgDef.bufferView);
        const bytes = new Uint8Array(buf);
        hashKey = `bytes:${fnv1aBytes(bytes).toString(16)}:${bytes.length}:${imgDef.mimeType || ''}`;
        byView.set(imgDef.bufferView, hashKey);
      }
      keys.set(tex, hashKey);
    } catch {
      // Fall back to the pixel fingerprint for this texture.
    }
  }
  return keys;
}

function normalizeTexturePathname(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || /^(blob:|data:)/i.test(s)) return '';
  try {
    const base =
      typeof document !== 'undefined' && document.baseURI
        ? document.baseURI
        : 'http://localhost/';
    return new URL(s, base).pathname;
  } catch {
    return s.split(/[?#]/)[0];
  }
}

function getTextureUrlKey(tex) {
  if (!tex || !tex.isTexture || !tex.image) return null;
  const rawUrl = getTextureImageUrl(tex.image);
  if (!rawUrl || /^(blob:|data:)/i.test(rawUrl)) return null;
  const pathname = normalizeTexturePathname(rawUrl);
  if (!pathname) return null;
  return `url:${pathname}|${getTextureSamplingKey(tex)}`;
}

function applyTextureQuality(tex) {
  if (!tex || !tex.isTexture) return;
  tex.anisotropy = Math.max(tex.anisotropy || 1, 4);
  if (tex.generateMipmaps !== false && !tex.isCompressedTexture) {
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
}

function fingerprintTexture(tex) {
  if (typeof document === 'undefined' || !tex || !tex.isTexture || !tex.image) {
    return null;
  }
  const img = tex.image;
  const w = img.naturalWidth || img.videoWidth || img.width || 0;
  const hDim = img.naturalHeight || img.videoHeight || img.height || 0;
  if (w <= 0 || hDim <= 0) return null;

  // Fallback only (URL / embedded-byte keys are tried first). 64×64 full-RGBA sample so textures
  // that differ only in fine detail (eyes, markings) don't collide.
  const S = 64;
  if (!_texHashCanvas) {
    _texHashCanvas = document.createElement('canvas');
    _texHashCanvas.width = S;
    _texHashCanvas.height = S;
    _texHashCtx =
      _texHashCanvas.getContext('2d', { willReadFrequently: true }) ||
      _texHashCanvas.getContext('2d');
  }
  if (!_texHashCtx) return null;

  let data;
  try {
    _texHashCtx.clearRect(0, 0, S, S);
    _texHashCtx.drawImage(img, 0, 0, S, S);
    data = _texHashCtx.getImageData(0, 0, S, S).data;
  } catch {
    return null;
  }

  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  const meta = `${w}x${hDim}|${getTextureSamplingKey(tex)}`;
  for (let i = 0; i < meta.length; i++) {
    hash ^= meta.charCodeAt(i) & 0xff;
    hash = Math.imul(hash, 0x01000193);
  }
  return `px:${(hash >>> 0).toString(16)}|${meta}`;
}

function deduplicateModelTextures(root, url = '', embeddedKeys = null) {
  if (!root) return new Set();
  const duplicates = new Set();
  const kept = new Set();
  const isBadgeUrl = String(url || '').toLowerCase().includes('/badges/');
  const convertedMats = new Map();
  const replacedStdMats = new Set();
  const usedMats = new Set();

  const convertIfMatteStandard = (mat) => {
    if (!mat) return mat;
    if (convertedMats.has(mat)) return convertedMats.get(mat);
    // Physical features Lambert can't represent (glass eyes, clearcoat shells, sheen) stay PBR.
    const hasPhysicalFeatures =
      mat.isMeshPhysicalMaterial &&
      ((mat.transmission ?? 0) > 0 ||
        (mat.clearcoat ?? 0) > 0 ||
        (mat.sheen ?? 0) > 0 ||
        (mat.iridescence ?? 0) > 0);
    if (
      mat.isMeshStandardMaterial &&
      !hasPhysicalFeatures &&
      !isBadgeUrl &&
      ('metalness' in mat ? (mat.metalness ?? 0) : 0) <= 0.15 &&
      !mat.normalMap &&
      !mat.roughnessMap &&
      !mat.metalnessMap &&
      !mat.envMap
    ) {
      const lambert = new THREE.MeshLambertMaterial({
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        map: mat.map || null,
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: mat.emissiveIntensity ?? 1,
        emissiveMap: mat.emissiveMap || null,
        vertexColors: Boolean(mat.vertexColors),
        transparent: Boolean(mat.transparent),
        opacity: mat.opacity ?? 1,
        alphaTest: mat.alphaTest ?? 0,
        side: mat.side ?? THREE.FrontSide,
        flatShading: Boolean(mat.flatShading),
        depthWrite: mat.depthWrite !== undefined ? mat.depthWrite : true,
        depthTest: mat.depthTest !== undefined ? mat.depthTest : true,
        name: mat.name || '',
        userData: mat.userData ? { ...mat.userData } : {},
      });
      // Carry over every remaining slot/setting Lambert supports.
      lambert.aoMap = mat.aoMap || null;
      lambert.aoMapIntensity = mat.aoMapIntensity ?? 1;
      lambert.alphaMap = mat.alphaMap || null;
      lambert.lightMap = mat.lightMap || null;
      lambert.lightMapIntensity = mat.lightMapIntensity ?? 1;
      lambert.bumpMap = mat.bumpMap || null;
      lambert.bumpScale = mat.bumpScale ?? 1;
      lambert.displacementMap = mat.displacementMap || null;
      lambert.displacementScale = mat.displacementScale ?? 1;
      lambert.displacementBias = mat.displacementBias ?? 0;
      lambert.blending = mat.blending ?? THREE.NormalBlending;
      lambert.polygonOffset = Boolean(mat.polygonOffset);
      lambert.polygonOffsetFactor = mat.polygonOffsetFactor ?? 0;
      lambert.polygonOffsetUnits = mat.polygonOffsetUnits ?? 0;
      lambert.visible = mat.visible !== false;
      lambert.wireframe = Boolean(mat.wireframe);
      lambert.toneMapped = mat.toneMapped !== false;
      lambert.alphaHash = Boolean(mat.alphaHash);
      lambert.alphaToCoverage = Boolean(mat.alphaToCoverage);
      lambert.shadowSide = mat.shadowSide ?? null;
      lambert.colorWrite = mat.colorWrite !== false;
      lambert.fog = mat.fog !== false;
      convertedMats.set(mat, lambert);
      replacedStdMats.add(mat);
      return lambert;
    }
    return mat;
  };

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(convertIfMatteStandard);
    } else {
      obj.material = convertIfMatteStandard(obj.material);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      usedMats.add(mat);
      if (mat.map && mat.map.isTexture) {
        if (mat.map._sharedCanonical) {
          applyTextureQuality(mat.map);
          kept.add(mat.map);
        } else {
          // URI key → exact embedded-bytes key → 64x64 pixel FNV-1a fingerprint fallback.
          const byteKey = embeddedKeys?.get(mat.map);
          const fp =
            getTextureUrlKey(mat.map) ||
            (byteKey ? `${byteKey}|${getTextureSamplingKey(mat.map)}` : null) ||
            fingerprintTexture(mat.map);
          if (fp) {
            const canonical = sharedTextureCache.get(fp);
            if (canonical && canonical !== mat.map) {
              const oldTex = mat.map;
              canonical._sharedCanonical = true;
              applyTextureQuality(canonical);
              mat.map = canonical;
              mat.needsUpdate = true;
              kept.add(canonical);
              duplicates.add(oldTex);
            } else {
              if (!canonical) {
                mat.map._sharedCanonical = true;
                mat.map._sharedFp = fp;
                sharedTextureCache.set(fp, mat.map);
              }
              applyTextureQuality(mat.map);
              kept.add(mat.map);
            }
          } else {
            applyTextureQuality(mat.map);
            kept.add(mat.map);
          }
        }
      }
      for (const slot of TEXTURE_SLOTS) {
        if (slot === 'map') continue;
        const t = mat[slot];
        if (t && t.isTexture) kept.add(t);
      }
    }
  });

  for (const oldMat of replacedStdMats) {
    if (!usedMats.has(oldMat) && !oldMat._shared) {
      oldMat.dispose();
    }
  }

  for (const dup of duplicates) {
    if (!kept.has(dup) && !dup._sharedCanonical) {
      dup.dispose();
    }
  }

  // Canonical shared textures this model now references (caller ref-counts them per cache record).
  const canonicals = new Set();
  for (const tex of kept) {
    if (tex._sharedCanonical) canonicals.add(tex);
  }
  return canonicals;
}

function retainCanonicalTextures(textures) {
  if (!textures) return;
  for (const tex of textures) {
    tex._sharedRefs = (tex._sharedRefs || 0) + 1;
  }
}

/** Drop one cache record's refs; dispose + forget canonical textures no remaining record uses. */
function releaseCanonicalTextures(textures) {
  if (!textures) return;
  for (const tex of textures) {
    tex._sharedRefs = Math.max(0, (tex._sharedRefs || 0) - 1);
    if (tex._sharedRefs > 0) continue;
    if (tex._sharedFp && sharedTextureCache.get(tex._sharedFp) === tex) {
      sharedTextureCache.delete(tex._sharedFp);
    }
    tex._sharedCanonical = false;
    tex.dispose();
  }
  textures.clear?.();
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

const _skillAxis = new THREE.Vector3();
const _skillQuat = new THREE.Quaternion();
const _anchorRootPos = new THREE.Vector3();
const _anchorFwd = new THREE.Vector3();
const _anchorTmpA = new THREE.Vector3();
const _anchorTmpB = new THREE.Vector3();
const _anchorQuat = new THREE.Quaternion();

function holdEnv(u) {
  const t = Math.max(0, Math.min(1, u));
  if (t < 0.14) {
    const x = t / 0.14;
    return x * x * (3 - 2 * x);
  }
  if (t <= 0.68) return 1;
  const x = (1 - t) / 0.32;
  return x * x * (3 - 2 * x);
}

function phaseHold(u, start, end) {
  if (u <= start || u >= end) return 0;
  return holdEnv((u - start) / (end - start));
}

function addBoneAxisRot(bone, ax, ay, az, rad) {
  if (!bone || Math.abs(rad) < 1e-5) return;
  _skillAxis.set(ax, ay, az);
  if (bone._restInv) {
    _skillAxis.applyQuaternion(bone._restInv);
  }
  _skillAxis.normalize();
  _skillQuat.setFromAxisAngle(_skillAxis, rad);
  bone.quaternion.multiply(_skillQuat);
}

function addBoneRot(bone, rx, ry, rz) {
  if (!bone) return;
  if (Math.abs(rx) >= 1e-5) addBoneAxisRot(bone, 1, 0, 0, rx);
  if (Math.abs(ry) >= 1e-5) addBoneAxisRot(bone, 0, 1, 0, ry);
  if (Math.abs(rz) >= 1e-5) addBoneAxisRot(bone, 0, 0, 1, rz);
}

function applyBoneScale(bone, multX, multY = multX, multZ = multX) {
  if (!bone || !bone._baseScale) return false;
  const mx = Number.isFinite(multX) ? Math.max(0.05, multX) : 1;
  const my = Number.isFinite(multY) ? Math.max(0.05, multY) : mx;
  const mz = Number.isFinite(multZ) ? Math.max(0.05, multZ) : mx;
  bone.scale.set(
    bone._baseScale.x * mx,
    bone._baseScale.y * my,
    bone._baseScale.z * mz
  );
  bone._juiceScaled = true;
  return true;
}

export const JUICE_DURATIONS = {
  attack: 0.52,
  hit: 0.46,
  victory: 0.85,
  sendout: 0.38,
  beam_brace: 0.62,
  cannon_brace: 0.64,
  sky_call: 0.65,
  dash_rush: 0.48,
  heavy_slam: 0.58,
  seismic_quake: 0.64,
  ram_charge: 0.56,
  slash_combo: 0.56,
  claw_swipe: 0.56,
  punch_flurry: 0.58,
  kick_spin: 0.54,
  kick_strike: 0.52,
  chomp_lunge: 0.48,
  head_snap: 0.50,
  tail_whip: 0.56,
  wing_sweep: 0.60,
  metronome_wag: 0.72,
  sleep_rest: 0.72,
  fortify_tuck: 0.60,
  roar_shout: 0.58,
  spin_vortex: 0.62,
  lob_toss: 0.50,
  psychic_levitate: 0.66,
  self_detonate: 0.60,
  power_up: 0.56,
  splash_flop: 0.64,
  taunt_wiggle: 0.54,
  drain_siphon: 0.62,
  seismic_toss: 0.68,
  growth_swell: 0.62,
  acid_melt: 0.68,
  shell_tuck: 0.62,
  mirror_guard: 0.60,
  low_sweep: 0.54,
  sky_drop: 0.64,
  spit_lob: 0.54,
  arm_throw: 0.56,
  ear_glare: 0.58,
  sing_sway: 0.68,
  berserk_thrash: 0.64,
  warp_stretch: 0.56,
  dream_cower: 0.66,
  web_spit: 0.60,
  kiss_blow: 0.62,
  shadow_clone: 0.56,
  dig_drill: 0.64,
  beam_recoil_blast: 0.66,
  breath_sweep: 0.64,
  electric_surge: 0.58,
  thunder_summon: 0.66,
  whip_snap: 0.54,
  coil_constrict: 0.64,
  pincer_clamp: 0.56,
  uppercut_drive: 0.58,
  chop_cleave: 0.54,
  slap_combo: 0.56,
  horn_skew: 0.54,
  dive_tuck: 0.58,
  boulder_heave: 0.64,
  bone_boomerang: 0.58,
  claw_x_slash: 0.56,
  bubble_puff: 0.58,
  sludge_heave: 0.60,
  spore_shake: 0.62,
  petal_pirouette: 0.66,
  psychic_pulse: 0.62,
  shadow_loom: 0.66,
  dragon_roar: 0.64,
  shell_fortress: 0.62,
  heal_bloom: 0.66,
  taunt_pose: 0.58,
  hit_heavy: 0.54,
  hit_shock: 0.48,
  hit_psychic: 0.54,
  hit_freeze: 0.52,
  hit_flinch: 0.40,
  hit_trip: 0.56,
  hit_daze: 0.64,
  hit_crush: 0.56,
  hit_bind: 0.58,
  hit_burn_flail: 0.56,
  hit_splash_stagger: 0.54,
  hit_gust_blown: 0.56,
  hit_poison_hunch: 0.58,
  hit_sleep_nod: 0.68,
  hit_drain_wilt: 0.62,
  hit_slash_reel: 0.48,
  hit_launch_up: 0.60,
  hit_cower_glare: 0.54,
  hit_bite_recoil: 0.50,
  hit_pierce_jolt: 0.50,
  hit_confuse_spin: 0.64,
};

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

  rec.promise = loader
    .loadAsync(resolved)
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
    sceneClone = SkeletonUtils.clone(gltf.scene || gltf.scenes[0]);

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

  const applySkillBonePose = (kind, u, env, opts = {}) => {
    if (cachedBones.length === 0) return;
    const intenRaw = Number(opts.intensity);
    const inten = Number.isFinite(intenRaw) && intenRaw > 0 ? Math.min(1.6, intenRaw) : 1.0;

    const bBody = findBone('Body', 'Mid');
    const bHead = findBone('Head');
    const bNeck = findBone('Neck');
    const bArmL = findBone('Arm.L', 'ArmL', 'Vine.L', 'Fin.L');
    const bArmR = findBone('Arm.R', 'ArmR', 'Vine.R', 'Fin.R');
    const bVineL = findBone('Vine.L', 'VineL');
    const bVineR = findBone('Vine.R', 'VineR');
    const bFinL = findBone('Fin.L', 'FinL');
    const bFinR = findBone('Fin.R', 'FinR');
    const bWingL = findBone('Wing.L', 'WingL');
    const bWingR = findBone('Wing.R', 'WingR');
    const bLegL = findBone('Leg.L', 'LegL', 'LegFL');
    const bLegR = findBone('Leg.R', 'LegR', 'LegFR');
    const bLegBL = findBone('LegBL');
    const bLegBR = findBone('LegBR');
    const bTail = findBone('Tail', 'Tail1');
    const bTail2 = findBone('Tail2');
    const bEarL = findBone('Ear.L', 'EarL');
    const bEarR = findBone('Ear.R', 'EarR');
    const bCanL = findBone('Cannon.L', 'CannonL');
    const bCanR = findBone('Cannon.R', 'CannonR');
    const bBulb = findBone('Bulb');

    const bFxA = findBone('FxA');
    const bFxB = findBone('FxB');
    const bFlameA = findBone('FlameA', 'ManeFlameA', 'FlameCollarA');
    const bFlameB = findBone('FlameB', 'ManeFlameB', 'FlameCollarB', 'FlameTail', 'TailFlame');
    const bBoltFx = findBone('BoltFx');
    const bGasA = findBone('GasA');
    const bGasB = findBone('GasB');
    const bWisps = findBone('Wisps');
    const bSplash = findBone('Splash');

    const extArmL = bVineL && bVineL !== bArmL ? bVineL : (bFinL && bFinL !== bArmL ? bFinL : null);
    const extArmR = bVineR && bVineR !== bArmR ? bVineR : (bFinR && bFinR !== bArmR ? bFinR : null);

    if (kind === 'tail_whip') {
      const wag = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.10 * env, wag * 0.52, wag * 0.26);
      addBoneRot(bHead, 0, -wag * 0.24, 0);
      addBoneRot(bArmL, -0.35 * env, 0, 0.55 * env);
      addBoneRot(bArmR, -0.35 * env, 0, -0.55 * env);
      addBoneRot(bTail, -0.18 * env, wag * 1.35, 0);
      addBoneRot(bTail2, -0.15 * env, wag * 1.25, 0);
    } else if (kind === 'wing_sweep') {
      const flap = Math.sin(u * Math.PI * 3) * env * inten;
      const wL = bWingL || bArmL;
      const wR = bWingR || bArmR;
      addBoneRot(bBody, -0.18 * env + 0.26 * flap, 0, 0);
      addBoneRot(bNeck, -0.14 * env, 0, 0);
      addBoneRot(bHead, -0.18 * env, 0, 0);
      addBoneRot(wL, 0.34 * flap, 0.42 * flap, 1.00 * env + 0.54 * flap);
      addBoneRot(wR, 0.34 * flap, -0.42 * flap, -1.00 * env - 0.54 * flap);
      addBoneRot(bFxA, 0.20 * flap, 0, 0.45 * env);
      addBoneRot(bFxB, 0.20 * flap, 0, -0.45 * env);
      if (bFxA) setBoneScale(bFxA, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten);
    } else if (kind === 'head_snap' || kind === 'chomp_lunge' || kind === 'ram_charge') {
      const cock = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : 0;
      const snap = phaseHold(u, 0.22, 1.0);
      const pitch = (-0.52 * cock + 0.68 * snap) * inten;
      addBoneRot(bHead, pitch, 0, 0);
      addBoneRot(bNeck, (-0.34 * cock + 0.40 * snap) * inten, 0, 0);
      addBoneRot(bBody, (-0.20 * cock + 0.30 * snap) * inten, 0, 0);
      addBoneRot(bArmL, 0.48 * snap, 0, 0.36 * snap);
      addBoneRot(bArmR, 0.48 * snap, 0, -0.36 * snap);
      addBoneRot(bEarL, -0.32 * snap, 0, 0);
      addBoneRot(bEarR, -0.32 * snap, 0, 0);
    } else if (kind === 'claw_swipe' || kind === 'slash_combo') {
      const hits = Math.max(2, Math.min(5, Number(opts.hits) || 2));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      addBoneRot(bBody, 0.20 * env, sw * 0.26, 0);
      addBoneRot(bArmL, -0.65 * env + sw * 1.12, 0, 0.42 * env);
      addBoneRot(bArmR, -0.65 * env - sw * 1.12, 0, -0.42 * env);
      addBoneRot(bHead, 0.12 * env, -sw * 0.18, 0);
    } else if (kind === 'punch_flurry') {
      const hits = Math.max(1, Math.min(5, Number(opts.hits) || 3));
      if (hits === 1) {
        const cock = u < 0.26 ? Math.sin((u / 0.26) * Math.PI) : 0;
        const drive = phaseHold(u, 0.26, 1.0);
        addBoneRot(bBody, 0.26 * drive * inten, (-0.96 * cock + 1.13 * drive) * inten, -0.18 * drive);
        addBoneRot(bHead, (-0.16 * cock + 0.14 * drive) * inten, (0.32 * cock - 0.42 * drive) * inten, 0);
        addBoneRot(bArmR, (0.85 * cock - 1.48 * drive) * inten, 0, (0.28 * cock - 0.35 * drive));
        addBoneRot(bArmL, (-0.30 * cock + 0.52 * drive) * inten, 0, 0.65 * env);
        if (bFxA) setBoneScale(bFxA, 1 + 0.48 * drive * inten);
        if (bFxB) setBoneScale(bFxB, 1 + 0.48 * drive * inten);
      } else {
        const jab = Math.sin(u * Math.PI * hits * 2) * env * inten;
        addBoneRot(bBody, 0.22 * env, jab * 0.72, -jab * 0.18);
        addBoneRot(bHead, 0.10 * env, -jab * 0.34, 0);
        addBoneRot(bArmR, -0.85 * env - jab * 1.45, 0, -0.38 * env);
        addBoneRot(bArmL, -0.85 * env + jab * 1.45, 0, 0.38 * env);
        if (bFxA) setBoneScale(bFxA, 1 + 0.42 * env * inten);
        if (bFxB) setBoneScale(bFxB, 1 + 0.42 * env * inten);
      }
    } else if (kind === 'kick_strike' || kind === 'kick_spin') {
      const alt = Math.sin(u * Math.PI * 2);
      const kickL = Math.max(0, alt) * env * inten;
      const kickR = Math.max(0, -alt) * env * inten;
      const isSpin = kind === 'kick_spin';
      addBoneRot(bBody, (isSpin ? -0.32 : -0.24) * env, isSpin ? 0.38 * env : 0, isSpin ? 0.26 * env : 0);
      addBoneRot(bHead, -0.24 * env, isSpin ? -0.28 * env : 0, 0);
      addBoneRot(bLegL, (isSpin ? -1.45 * env * inten : -1.25 * kickL), 0, 0.32 * env);
      addBoneRot(bLegR, (isSpin ? -0.45 * env : -1.25 * kickR), 0, -0.32 * env);
      addBoneRot(bLegBL, isSpin ? 0.56 * env : 0.42 * kickL, 0, 0);
      addBoneRot(bLegBR, isSpin ? -0.32 * env : 0.42 * kickR, 0, 0);
      addBoneRot(bArmL, -0.58 * env, 0, (isSpin ? 1.05 : 0.70) * env);
      addBoneRot(bArmR, -0.58 * env, 0, -(isSpin ? 1.05 : 0.70) * env);
      addBoneRot(bWingL, 0, 0, (isSpin ? 1.10 : 0.65) * env);
      addBoneRot(bWingR, 0, 0, -(isSpin ? 1.10 : 0.65) * env);
      if (isSpin && bFxA) setBoneScale(bFxA, 1 + 0.44 * env * inten);
      if (isSpin && bFxB) setBoneScale(bFxB, 1 + 0.44 * env * inten);
    } else if (kind === 'beam_brace' || kind === 'cannon_brace') {
      const inhale = u < 0.24 ? Math.sin((u / 0.24) * Math.PI) : 0;
      const fire = u >= 0.24 ? Math.sin(((u - 0.24) / 0.76) * Math.PI) : 0;
      const tremor = Math.sin(u * Math.PI * 20) * 0.07 * fire;
      addBoneRot(bBody, (-0.22 * inhale - 0.15 * fire) * inten + tremor, 0, 0);
      addBoneRot(bNeck, (-0.24 * inhale + 0.10 * fire) * inten, 0, 0);
      addBoneRot(bHead, (-0.36 * inhale + 0.12 * fire) * inten, 0, 0);
      addBoneRot(bArmL, -0.36 * fire, 0, 0.85 * env * inten);
      addBoneRot(bArmR, -0.36 * fire, 0, -0.85 * env * inten);
      addBoneRot(bWingL, 0, 0, 0.78 * env * inten);
      addBoneRot(bWingR, 0, 0, -0.78 * env * inten);
      addBoneRot(bCanL, 0.38 * fire + tremor * 1.8, 0, 0);
      addBoneRot(bCanR, 0.38 * fire + tremor * 1.8, 0, 0);
      addBoneRot(bLegBL, 0.24 * fire, 0, 0);
      addBoneRot(bLegBR, 0.24 * fire, 0, 0);
      const fxSc = 1 + (0.14 * inhale + 0.36 * fire) * inten;
      if (bFlameA) setBoneScale(bFlameA, fxSc, fxSc * 1.08, fxSc);
      if (bFlameB) setBoneScale(bFlameB, fxSc, fxSc * 1.08, fxSc);
      if (bFxA) setBoneScale(bFxA, fxSc, fxSc, fxSc);
      if (bFxB) setBoneScale(bFxB, fxSc, fxSc, fxSc);
      if (bBulb) setBoneScale(bBulb, 1 + 0.22 * fire * inten);
    } else if (kind === 'metronome_wag') {
      const wag = Math.sin(u * Math.PI * 6) * env * inten;
      addBoneRot(bArmR, -1.35 * env, 0, -0.45 * env + wag * 1.05);
      addBoneRot(bArmL, 0.25 * env, 0, 0.45 * env);
      addBoneRot(bHead, 0.14 * Math.abs(wag), wag * 0.34, wag * 0.32);
      addBoneRot(bBody, 0, wag * 0.24, wag * 0.18);
    } else if (kind === 'sleep_rest') {
      const breath = Math.sin(u * Math.PI * 2) * 0.08;
      const sway = Math.sin(u * Math.PI * 2) * 0.10 * env;
      addBoneRot(bBody, 0.10 * env + breath * 0.5, 0, sway);
      addBoneRot(bNeck, 0.12 * env, 0, 0);
      addBoneRot(bHead, 0.32 * env + breath * 0.8, 0, 0.18 * env + sway);
      addBoneRot(bArmL, 0.26 * env, 0, -0.28 * env);
      addBoneRot(bArmR, 0.26 * env, 0, 0.28 * env);
    } else if (kind === 'fortify_tuck' || (kind === 'spin_vortex' && opts.tuck)) {
      addBoneRot(bHead, 0.38 * env * inten, 0, 0);
      addBoneRot(bBody, 0.14 * env, 0, 0);
      addBoneRot(bArmL, -0.45 * env, 0.55 * env, -0.48 * env);
      addBoneRot(bArmR, -0.45 * env, -0.55 * env, 0.48 * env);
      addBoneRot(bWingL, 0, 0, -0.55 * env);
      addBoneRot(bWingR, 0, 0, 0.55 * env);
    } else if (kind === 'psychic_levitate') {
      const sway = Math.sin(u * Math.PI * 2) * env;
      addBoneRot(bBody, -0.14 * env, sway * 0.22, sway * 0.14);
      addBoneRot(bHead, -0.26 * env, sway * 0.28, -sway * 0.14);
      addBoneRot(bArmL, -0.85 * env, 0, 0.95 * env);
      addBoneRot(bArmR, -0.85 * env, 0, -0.95 * env);
      addBoneRot(bWingL, 0, 0, 0.85 * env);
      addBoneRot(bWingR, 0, 0, -0.85 * env);
      if (bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 2, sway * 0.30);
        setBoneScale(bWisps, 1 + 0.34 * env * inten);
      }
      if (bFxA) setBoneScale(bFxA, 1 + 0.32 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.32 * env * inten);
    } else if (kind === 'roar_shout' || kind === 'taunt_wiggle') {
      const osc = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bHead, (-0.34 * env + 0.22 * osc) * inten, osc * 0.24, 0);
      addBoneRot(bBody, -0.14 * env, osc * 0.18, osc * 0.10);
      addBoneRot(bArmL, -0.35 * env, 0, 0.45 * env);
      addBoneRot(bArmR, -0.35 * env, 0, -0.45 * env);
      addBoneRot(bTail, 0, osc * 0.48, 0);
    } else if (kind === 'power_up' || kind === 'sky_call' || kind === 'drain_siphon') {
      if (opts.shrink) {
        addBoneRot(bHead, 0.30 * env, 0, 0);
        addBoneRot(bArmL, 0, 0, -0.35 * env);
        addBoneRot(bArmR, 0, 0, 0.35 * env);
      } else {
        const isSky = kind === 'sky_call';
        addBoneRot(bHead, (isSky ? -0.48 : -0.34) * env * inten, 0, 0);
        addBoneRot(bNeck, (isSky ? -0.34 : -0.20) * env * inten, 0, 0);
        addBoneRot(bBody, (isSky ? -0.26 : -0.18) * env * inten, 0, 0);
        addBoneRot(bArmL, (isSky ? -1.35 : -1.05) * env * inten, 0, (isSky ? 0.78 : 0.70) * env);
        addBoneRot(bArmR, (isSky ? -1.35 : -1.05) * env * inten, 0, -(isSky ? 0.78 : 0.70) * env);
        addBoneRot(bWingL, 0, 0, (isSky ? 1.05 : 0.78) * env);
        addBoneRot(bWingR, 0, 0, -(isSky ? 1.05 : 0.78) * env);
      }
    } else if (kind === 'heavy_slam' || kind === 'seismic_quake' || kind === 'seismic_toss') {
      const lift = phaseHold(u, 0.0, 0.44);
      const slam = phaseHold(u, 0.44, 1.0);
      addBoneRot(bBody, (-0.34 * lift + 0.38 * slam) * inten, 0, 0);
      addBoneRot(bNeck, (-0.22 * lift + 0.22 * slam) * inten, 0, 0);
      addBoneRot(bHead, (-0.30 * lift + 0.28 * slam) * inten, 0, 0);
      addBoneRot(bArmL, (-1.38 * lift + 0.68 * slam) * inten, 0, (0.76 * lift + 0.38 * slam) * inten);
      addBoneRot(bArmR, (-1.38 * lift + 0.68 * slam) * inten, 0, (-0.76 * lift - 0.38 * slam) * inten);
      addBoneRot(bWingL, 0, 0, (1.02 * lift - 0.40 * slam) * inten);
      addBoneRot(bWingR, 0, 0, (-1.02 * lift + 0.40 * slam) * inten);
      addBoneRot(bLegL, (-0.58 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegR, (-0.58 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegBL, (-0.48 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegBR, (-0.48 * lift + 0.24 * slam), 0, 0);
      if (bFxA) setBoneScale(bFxA, 1 + (0.24 * lift + 0.58 * slam) * inten);
      if (bFxB) setBoneScale(bFxB, 1 + (0.24 * lift + 0.58 * slam) * inten);
    } else if (kind === 'growth_swell') {
      addBoneRot(bHead, -0.35 * env * inten, 0, 0);
      addBoneRot(bBody, -0.16 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.85 * env * inten, 0, 0.65 * env);
      addBoneRot(bArmR, -0.85 * env * inten, 0, -0.65 * env);
      addBoneRot(bWingL, 0, 0, 0.70 * env);
      addBoneRot(bWingR, 0, 0, -0.70 * env);
      if (bBulb) setBoneScale(bBulb, 1 + 0.36 * env * inten, 1 + 0.42 * env * inten, 1 + 0.36 * env * inten);
    } else if (kind === 'splash_flop') {
      const hop3 = Math.sin(u * Math.PI * 6) * env * inten;
      addBoneRot(bBody, 0.26 * hop3, hop3 * 0.34, hop3 * 0.48);
      addBoneRot(bHead, -0.24 * env, -hop3 * 0.30, 0);
      addBoneRot(bArmL, -0.62 * env, 0, 1.02 * env + hop3 * 0.62);
      addBoneRot(bArmR, -0.62 * env, 0, -1.02 * env - hop3 * 0.62);
      addBoneRot(extArmL, 0, 0, 0.95 * env + hop3 * 0.62);
      addBoneRot(extArmR, 0, 0, -0.95 * env - hop3 * 0.62);
      addBoneRot(bTail, 0, hop3 * 1.05, 0);
      if (bSplash) {
        addBoneRot(bSplash, 0, hop3 * 0.52, hop3 * 0.42);
        setBoneScale(bSplash, 1 + 0.55 * env * inten, 1 + 0.34 * Math.abs(hop3), 1 + 0.55 * env * inten);
      }
    } else if (kind === 'acid_melt') {
      const wob = Math.sin(u * Math.PI * 6) * env;
      addBoneRot(bHead, 0.35 * env, 0, wob * 0.22);
      addBoneRot(bBody, 0.22 * env, 0, wob * 0.16);
      addBoneRot(bArmL, 0.35 * env, 0, -0.45 * env);
      addBoneRot(bArmR, 0.35 * env, 0, 0.45 * env);
    } else if (kind === 'shell_tuck') {
      addBoneRot(bBody, 0.16 * env, 0, 0);
      addBoneRot(bNeck, 0.18 * env, 0, 0);
      addBoneRot(bHead, 0.36 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.52 * env, 0.60 * env, -0.58 * env);
      addBoneRot(bArmR, -0.52 * env, -0.60 * env, 0.58 * env);
      addBoneRot(bLegL, -0.45 * env, 0, 0);
      addBoneRot(bLegR, -0.45 * env, 0, 0);
    } else if (kind === 'mirror_guard') {
      addBoneRot(bHead, 0.16 * env, 0, 0);
      addBoneRot(bBody, 0.12 * env, 0, 0);
      addBoneRot(bArmL, -0.85 * env * inten, 0.70 * env, -0.42 * env);
      addBoneRot(bArmR, -0.85 * env * inten, -0.70 * env, 0.42 * env);
    } else if (kind === 'low_sweep') {
      const sw = Math.sin(u * Math.PI * 2) * env;
      addBoneRot(bBody, 0.24 * env, sw * 0.35, 0);
      addBoneRot(bLegR, -0.85 * env * inten, 0, -0.55 * env);
      addBoneRot(bArmL, -0.35 * env, sw * 0.65, 0.75 * env);
      addBoneRot(bArmR, -0.35 * env, sw * 0.65, -0.75 * env);
    } else if (kind === 'sky_drop') {
      const tuck = u < 0.48 ? Math.sin((u / 0.48) * Math.PI) : 0;
      const dive = u >= 0.48 ? Math.sin(((u - 0.48) / 0.52) * Math.PI) : 0;
      addBoneRot(bHead, 0.42 * tuck - 0.22 * dive, 0, 0);
      addBoneRot(bArmL, -0.80 * tuck + 0.45 * dive, 0, 0.55 * env);
      addBoneRot(bArmR, -0.80 * tuck + 0.45 * dive, 0, -0.55 * env);
      addBoneRot(bLegL, -0.65 * dive, 0, 0);
      addBoneRot(bLegR, -0.65 * dive, 0, 0);
    } else if (kind === 'spit_lob') {
      const inh = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
      const spit = u >= 0.34 ? Math.sin(((u - 0.34) / 0.66) * Math.PI) : 0;
      addBoneRot(bBody, (-0.24 * inh + 0.28 * spit) * inten, 0, 0);
      addBoneRot(bNeck, (-0.34 * inh + 0.38 * spit) * inten, 0, 0);
      addBoneRot(bHead, (-0.52 * inh + 0.62 * spit) * inten, 0, 0);
      addBoneRot(bArmL, 0.32 * inh - 0.45 * spit, 0, 0.56 * spit);
      addBoneRot(bArmR, 0.32 * inh - 0.45 * spit, 0, -0.56 * spit);
      if (bHead && inh > 0.05) setBoneScale(bHead, 1 + 0.22 * inh * inten, 1 + 0.14 * inh * inten, 1 + 0.22 * inh * inten);
      if (bSplash) setBoneScale(bSplash, 1 + 0.42 * spit * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.40 * spit * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.40 * spit * inten);
    } else if (kind === 'arm_throw') {
      const wind = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) : 0;
      const heave = u >= 0.36 ? Math.sin(((u - 0.36) / 0.64) * Math.PI) : 0;
      addBoneRot(bBody, 0.15 * heave, (-0.45 * wind + 0.48 * heave) * inten, 0);
      addBoneRot(bArmR, (0.75 * wind - 1.25 * heave) * inten, 0, -0.30 * wind);
      addBoneRot(bArmL, 0.35 * heave, 0, 0.35 * env);
      addBoneRot(bHead, 0.12 * heave, 0.22 * wind - 0.20 * heave, 0);
    } else if (kind === 'ear_glare') {
      addBoneRot(bBody, 0.22 * env, 0, 0);
      addBoneRot(bHead, -0.24 * env, 0, 0);
      addBoneRot(bEarL, -0.30 * env, 0, 0);
      addBoneRot(bEarR, -0.30 * env, 0, 0);
      addBoneRot(bArmL, -0.25 * env, 0, 0.25 * env);
      addBoneRot(bArmR, -0.25 * env, 0, -0.25 * env);
    } else if (kind === 'sing_sway') {
      const sw = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bHead, -0.10 * env, sw * 0.28, sw * 0.34);
      addBoneRot(bBody, 0, sw * 0.24, sw * 0.22);
      addBoneRot(bArmL, -0.62 * env + sw * 0.45, 0, 0.68 * env);
      addBoneRot(bArmR, -0.62 * env - sw * 0.45, 0, -0.68 * env);
      addBoneRot(bTail, 0, sw * 0.62, 0);
    } else if (kind === 'berserk_thrash') {
      const fl = Math.sin(u * Math.PI * 8) * env * inten;
      addBoneRot(bBody, 0.14 * env, fl * 0.30, Math.sin(u * Math.PI * 6) * 0.18 * env);
      addBoneRot(bHead, Math.sin(u * Math.PI * 10) * 0.42 * env, fl * 0.22, 0);
      addBoneRot(bArmL, -0.75 * env + fl * 0.90, 0, 0.50 * env);
      addBoneRot(bArmR, -0.75 * env - fl * 0.90, 0, -0.50 * env);
      addBoneRot(bLegL, -0.55 * Math.max(0, fl), 0, 0);
      addBoneRot(bLegR, -0.55 * Math.max(0, -fl), 0, 0);
    } else if (kind === 'dream_cower') {
      const wave = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.20 * env * inten, Math.sin(u * Math.PI * 2) * 0.14 * env, 0);
      addBoneRot(bHead, 0.14 * env, Math.sin(u * Math.PI * 2) * 0.16 * env, Math.cos(u * Math.PI * 2) * 0.10 * env);
      addBoneRot(bArmL, -0.72 * env + wave * 0.48, 0, 0.42 * env);
      addBoneRot(bArmR, -0.72 * env - wave * 0.48, 0, -0.42 * env);
    } else if (kind === 'web_spit') {
      const beat4 = Math.sin(u * Math.PI * 8) * env * inten;
      addBoneRot(bBody, 0.16 * beat4, 0, 0);
      addBoneRot(bHead, 0.36 * beat4, 0, 0);
      addBoneRot(bArmL, -0.30 * env, 0, 0.32 * env);
      addBoneRot(bArmR, -0.30 * env, 0, -0.32 * env);
    } else if (kind === 'kiss_blow') {
      const w = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
      const sw = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
      addBoneRot(bBody, (-0.10 * w + 0.20 * sw) * inten, 0, -0.14 * w + 0.16 * sw);
      addBoneRot(bHead, (-0.10 * w + 0.16 * sw) * inten, 0, (-0.22 * w + 0.26 * sw) * inten);
      addBoneRot(bArmR, (-1.10 * w - 0.85 * sw) * inten, 0.55 * w - 0.35 * sw, 0.42 * w - 0.45 * sw);
      addBoneRot(bArmL, 0.30 * sw, 0, 0.48 * sw);
    } else if (kind === 'shadow_clone') {
      const s = Math.sin(u * Math.PI * 6);
      const dart = Math.sign(s) * Math.pow(Math.abs(s), 0.55) * env * inten;
      addBoneRot(bBody, 0.22 * env, dart * 0.22, -dart * 0.18);
      addBoneRot(bHead, -0.14 * env, -dart * 0.18, 0);
      addBoneRot(bArmL, 0.55 * env, 0, 0.40 * env);
      addBoneRot(bArmR, 0.55 * env, 0, -0.40 * env);
      addBoneRot(bLegL, -0.55 * dart, 0, 0);
      addBoneRot(bLegR, 0.55 * dart, 0, 0);
    } else if (kind === 'dig_drill') {
      const dive = u < 0.68 ? Math.sin((u / 0.68) * Math.PI) : 0;
      addBoneRot(bHead, 0.48 * dive * inten, 0, 0);
      addBoneRot(bBody, 0.26 * dive * inten, 0, 0);
      addBoneRot(bArmL, -0.95 * dive * inten, 0, -0.40 * dive);
      addBoneRot(bArmR, -0.95 * dive * inten, 0, 0.40 * dive);
    } else if (kind === 'warp_stretch') {
      addBoneRot(bHead, -0.20 * env, 0, 0);
      addBoneRot(bArmL, -0.55 * env, 0, 0.55 * env);
      addBoneRot(bArmR, -0.55 * env, 0, -0.55 * env);
    } else if (kind === 'beam_recoil_blast') {
      const brace = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const blast = phaseHold(u, 0.20, 1.0);
      const tremor = Math.sin(u * Math.PI * 24) * 0.11 * blast;
      addBoneRot(bBody, (0.26 * brace - 0.38 * blast) * inten + tremor * 0.6, 0, 0);
      addBoneRot(bNeck, (-0.28 * brace - 0.34 * blast) * inten, 0, 0);
      addBoneRot(bHead, (-0.34 * brace - 0.42 * blast) * inten + tremor, 0, 0);
      addBoneRot(bArmL, (0.45 * brace - 0.72 * blast) * inten, 0, 1.15 * blast * inten);
      addBoneRot(bArmR, (0.45 * brace - 0.72 * blast) * inten, 0, -1.15 * blast * inten);
      addBoneRot(bWingL, 0, 0, 1.15 * blast * inten);
      addBoneRot(bWingR, 0, 0, -1.15 * blast * inten);
      addBoneRot(bLegL, -0.45 * blast, 0, 0);
      addBoneRot(bLegR, -0.45 * blast, 0, 0);
      addBoneRot(bLegBL, 0.42 * blast, 0, 0);
      addBoneRot(bLegBR, 0.42 * blast, 0, 0);
      addBoneRot(bCanL, (-0.36 * brace + 0.85 * blast) * inten + tremor * 2.2, 0, 0);
      addBoneRot(bCanR, (-0.36 * brace + 0.85 * blast) * inten + tremor * 2.2, 0, 0);
      const bFxSc = 1 + (0.32 * brace + 0.74 * blast) * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, tremor * 2.4, tremor * 2.0, 0);
        setBoneScale(bFlameA, bFxSc, bFxSc * 1.18, bFxSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, tremor * 2.4, -tremor * 2.0, 0);
        setBoneScale(bFlameB, bFxSc, bFxSc * 1.18, bFxSc);
      }
      if (bFxA) setBoneScale(bFxA, bFxSc, bFxSc, bFxSc);
      if (bFxB) setBoneScale(bFxB, bFxSc, bFxSc, bFxSc);
      if (bBoltFx) setBoneScale(bBoltFx, 1 + 0.58 * blast * inten);
      if (bBulb) setBoneScale(bBulb, 1 + (0.28 * brace + 0.46 * blast) * inten);
    } else if (kind === 'breath_sweep') {
      const inh = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const p = u >= 0.20 ? (u - 0.20) / 0.80 : 0;
      const exh = phaseHold(u, 0.20, 1.0);
      const sweep = u >= 0.20 ? Math.sin(p * Math.PI * 2 - Math.PI * 0.5) * exh : 0;
      addBoneRot(bBody, (-0.24 * inh + 0.24 * exh) * inten, sweep * 0.46 * inten, -sweep * 0.14);
      addBoneRot(bNeck, (-0.38 * inh + 0.40 * exh) * inten, sweep * 0.52 * inten, 0);
      addBoneRot(bHead, (-0.46 * inh + 0.26 * exh) * inten, sweep * 0.72 * inten, sweep * 0.24 * inten);
      addBoneRot(bArmL, -0.46 * exh, 0, 0.88 * exh * inten);
      addBoneRot(bArmR, -0.46 * exh, 0, -0.88 * exh * inten);
      addBoneRot(bWingL, 0, 0, 0.90 * exh * inten);
      addBoneRot(bWingR, 0, 0, -0.90 * exh * inten);
      const swSc = 1 + 0.58 * exh * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, 0.24 * exh, sweep * 0.80, 0);
        setBoneScale(bFlameA, swSc, swSc * 1.15, swSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, 0.24 * exh, sweep * 0.80, 0);
        setBoneScale(bFlameB, swSc, swSc * 1.15, swSc);
      }
      if (bFxA) setBoneScale(bFxA, swSc);
      if (bFxB) setBoneScale(bFxB, swSc);
      if (bGasA) setBoneScale(bGasA, swSc);
      if (bGasB) setBoneScale(bGasB, swSc);
    } else if (kind === 'electric_surge') {
      const ch = u < 0.40 ? Math.sin((u / 0.40) * Math.PI * 0.85) : 0;
      const rel = u >= 0.40 ? Math.sin(((u - 0.40) / 0.60) * Math.PI) : 0;
      const jit = Math.sin(u * Math.PI * 28) * (ch + rel) * 0.18;
      addBoneRot(bBody, (0.24 * ch - 0.18 * rel) * inten, 0, jit * 0.6);
      addBoneRot(bHead, (-0.22 * ch - 0.30 * rel) * inten, jit, jit * 0.9);
      addBoneRot(bArmL, (0.25 * ch - 0.72 * rel) * inten, 0, (-0.32 * ch + 1.05 * rel) * inten);
      addBoneRot(bArmR, (0.25 * ch - 0.72 * rel) * inten, 0, (0.32 * ch - 1.05 * rel) * inten);
      addBoneRot(bWingL, 0, 0, (-0.28 * ch + 0.88 * rel) * inten);
      addBoneRot(bWingR, 0, 0, (0.28 * ch - 0.88 * rel) * inten);
      addBoneRot(bLegL, -0.40 * ch, 0, 0);
      addBoneRot(bLegR, -0.40 * ch, 0, 0);
      addBoneRot(bLegBL, -0.32 * ch, 0, 0);
      addBoneRot(bLegBR, -0.32 * ch, 0, 0);
      addBoneRot(bEarL, -0.42 * rel, 0, 0.25 * rel);
      addBoneRot(bEarR, -0.42 * rel, 0, -0.25 * rel);
      addBoneRot(bTail, -0.55 * rel, jit * 2.2, 0);
      addBoneRot(bTail2, -0.40 * rel, -jit * 2.2, 0);
      const elSc = 1 + (0.22 * ch + 0.56 * rel) * inten;
      if (bBoltFx) {
        addBoneRot(bBoltFx, jit * 2.5, rel * 0.85, jit * 2.0);
        setBoneScale(bBoltFx, elSc, elSc * 1.12, elSc);
      }
      if (bFxA) {
        addBoneRot(bFxA, jit * 2.0, 0, 0.45 * rel);
        setBoneScale(bFxA, elSc);
      }
      if (bFxB) {
        addBoneRot(bFxB, -jit * 2.0, 0, -0.45 * rel);
        setBoneScale(bFxB, elSc);
      }
    } else if (kind === 'thunder_summon') {
      const rise = phaseHold(u, 0.0, 0.62);
      const slam = phaseHold(u, 0.62, 1.0);
      addBoneRot(bBody, (-0.30 * rise + 0.36 * slam) * inten, 0, 0);
      addBoneRot(bNeck, (-0.34 * rise + 0.22 * slam) * inten, 0, 0);
      addBoneRot(bHead, (-0.48 * rise + 0.28 * slam) * inten, 0, 0);
      addBoneRot(bArmL, (-1.35 * rise + 0.58 * slam) * inten, 0, (0.72 * rise + 0.45 * slam) * inten);
      addBoneRot(bArmR, (-1.35 * rise + 0.58 * slam) * inten, 0, (-0.72 * rise - 0.45 * slam) * inten);
      addBoneRot(bWingL, 0, 0, 1.12 * rise * inten);
      addBoneRot(bWingR, 0, 0, -1.12 * rise * inten);
      addBoneRot(bLegL, -0.42 * slam, 0, 0);
      addBoneRot(bLegR, -0.42 * slam, 0, 0);
      addBoneRot(bLegBL, -0.35 * slam, 0, 0);
      addBoneRot(bLegBR, -0.35 * slam, 0, 0);
      const thSc = 1 + (0.42 * rise + 0.62 * slam) * inten;
      if (bBoltFx) setBoneScale(bBoltFx, thSc, thSc * 1.18, thSc);
      if (bFxA) setBoneScale(bFxA, thSc);
      if (bFxB) setBoneScale(bFxB, thSc);
      if (bSplash) setBoneScale(bSplash, thSc, 1 + 0.42 * slam * inten, thSc);
    } else if (kind === 'whip_snap') {
      const hits = Math.max(1, Math.min(4, Number(opts.hits) || 2));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      const crack = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
      addBoneRot(bBody, 0.22 * env, crack * 0.60, -crack * 0.24);
      addBoneRot(bHead, 0.12 * env, -crack * 0.34, 0);
      addBoneRot(bArmL, -0.82 * env + crack * 1.40, crack * 0.52, 0.75 * env + crack * 0.40);
      addBoneRot(bArmR, -0.82 * env - crack * 1.40, crack * 0.52, -0.75 * env + crack * 0.40);
      addBoneRot(extArmL, -0.82 * env + crack * 1.40, crack * 0.52, 0.75 * env + crack * 0.40);
      addBoneRot(extArmR, -0.82 * env - crack * 1.40, crack * 0.52, -0.75 * env + crack * 0.40);
      addBoneRot(bTail, -0.32 * env, crack * 1.42, 0);
      addBoneRot(bTail2, -0.26 * env, crack * 1.32, 0);
    } else if (kind === 'coil_constrict') {
      const sq = 0.65 + 0.35 * Math.sin(u * Math.PI * 6);
      const pulse = env * sq * inten;
      addBoneRot(bBody, 0.26 * pulse, Math.sin(u * Math.PI * 3) * 0.28 * env, 0);
      addBoneRot(bHead, 0.20 * pulse, 0, 0);
      addBoneRot(bArmL, -0.62 * pulse, 0.85 * pulse, -0.65 * pulse);
      addBoneRot(bArmR, -0.62 * pulse, -0.85 * pulse, 0.65 * pulse);
      addBoneRot(extArmL, -0.58 * pulse, 0.80 * pulse, -0.60 * pulse);
      addBoneRot(extArmR, -0.58 * pulse, -0.80 * pulse, 0.60 * pulse);
      addBoneRot(bTail, 0.45 * pulse, 0.95 * pulse, 0);
      addBoneRot(bTail2, 0.45 * pulse, 0.85 * pulse, 0);
    } else if (kind === 'pincer_clamp') {
      const hits = Math.max(1, Math.min(3, Number(opts.hits) || 1));
      const c = (u * hits) % 1;
      const cEnv = Math.sin(c * Math.PI);
      const open = c < 0.42 ? Math.sin((c / 0.42) * Math.PI) : 0;
      const clamp = c >= 0.42 ? Math.sin(((c - 0.42) / 0.58) * Math.PI) : 0;
      addBoneRot(bBody, (-0.18 * open + 0.30 * clamp) * inten, 0, 0);
      addBoneRot(bHead, (-0.20 * open + 0.22 * clamp) * inten, 0, 0);
      addBoneRot(bArmL, -0.65 * cEnv * inten, (-0.55 * open + 0.95 * clamp) * inten, (0.95 * open - 0.72 * clamp) * inten);
      addBoneRot(bArmR, -0.65 * cEnv * inten, (0.55 * open - 0.95 * clamp) * inten, (-0.95 * open + 0.72 * clamp) * inten);
    } else if (kind === 'uppercut_drive') {
      const coil = u < 0.26 ? Math.sin((u / 0.26) * Math.PI) : 0;
      const drive = phaseHold(u, 0.26, 1.0);
      addBoneRot(bBody, (0.36 * coil - 0.32 * drive) * inten, (-0.96 * coil + 1.13 * drive) * inten, -0.26 * drive);
      addBoneRot(bHead, (-0.22 * coil - 0.34 * drive) * inten, (0.42 * coil - 0.48 * drive) * inten, 0);
      addBoneRot(bArmR, (0.76 * coil - 1.52 * drive) * inten, 0, (0.32 * coil - 0.34 * drive) * inten);
      addBoneRot(bArmL, (-0.45 * coil + 0.62 * drive) * inten, 0, 0.75 * drive);
      addBoneRot(bWingL, 0, 0, 0.82 * drive);
      addBoneRot(bWingR, 0, 0, -0.82 * drive);
      addBoneRot(bLegL, -0.58 * coil, 0, 0);
      addBoneRot(bLegR, -0.58 * coil, 0, 0);
      if (bFxA) setBoneScale(bFxA, 1 + 0.56 * drive * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.56 * drive * inten);
    } else if (kind === 'chop_cleave') {
      const lift = u < 0.48 ? Math.sin(Math.min(1, u / 0.34) * Math.PI * 0.5) * (1 - Math.max(0, (u - 0.34) / 0.14) * 0.15) : 0;
      const cleave = u >= 0.46 ? Math.sin(((u - 0.46) / 0.54) * Math.PI) : 0;
      addBoneRot(bBody, (-0.24 * lift + 0.44 * cleave) * inten, (-0.22 * lift + 0.28 * cleave) * inten, 0);
      addBoneRot(bHead, (-0.20 * lift + 0.24 * cleave) * inten, 0, 0);
      addBoneRot(bArmR, (-1.52 * lift + 0.92 * cleave) * inten, 0, (-0.25 * lift + 0.22 * cleave) * inten);
      addBoneRot(bArmL, (-0.40 * lift + 0.35 * cleave) * inten, 0, 0.45 * env);
    } else if (kind === 'slap_combo') {
      const hits = Math.max(2, Math.min(5, Number(opts.hits) || 3));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      const snap = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
      addBoneRot(bBody, 0.18 * env, snap * 0.42, -snap * 0.14);
      addBoneRot(bHead, 0.10 * env, -snap * 0.38, snap * 0.16);
      addBoneRot(bArmL, -0.68 * env + snap * 0.85, snap * 0.55, 0.78 * env + snap * 0.45);
      addBoneRot(bArmR, -0.68 * env - snap * 0.85, snap * 0.55, -0.78 * env + snap * 0.45);
    } else if (kind === 'horn_skew') {
      const cock = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const p = u >= 0.20 ? (u - 0.20) / 0.80 : 0;
      const thrust = phaseHold(u, 0.20, 1.0);
      const roll = opts.drill ? p * Math.PI * 4 : Math.sin(p * Math.PI * 2) * 0.72;
      addBoneRot(bBody, (0.14 * cock + 0.36 * thrust) * inten, 0, roll * 0.32 * thrust);
      addBoneRot(bNeck, (0.22 * cock + 0.52 * thrust) * inten, 0, 0);
      addBoneRot(bHead, (0.26 * cock + 0.62 * thrust) * inten, 0, roll * 0.48 * thrust);
      addBoneRot(bArmL, 0.72 * env, 0, -0.32 * env);
      addBoneRot(bArmR, 0.72 * env, 0, 0.32 * env);
      addBoneRot(bWingL, 0, 0, -0.48 * env);
      addBoneRot(bWingR, 0, 0, 0.48 * env);
    } else if (kind === 'dive_tuck') {
      const flare = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const dive = u >= 0.30 ? Math.sin(((u - 0.30) / 0.70) * Math.PI) : 0;
      addBoneRot(bBody, (-0.22 * flare + 0.54 * dive) * inten, 0, 0);
      addBoneRot(bNeck, (-0.20 * flare + 0.34 * dive) * inten, 0, 0);
      addBoneRot(bHead, (-0.28 * flare + 0.42 * dive) * inten, 0, 0);
      addBoneRot(bWingL, 0.55 * dive, 0, (1.05 * flare - 0.52 * dive) * inten);
      addBoneRot(bWingR, 0.55 * dive, 0, (-1.05 * flare + 0.52 * dive) * inten);
      addBoneRot(bArmL, 0.65 * dive, 0, (0.80 * flare - 0.35 * dive) * inten);
      addBoneRot(bArmR, 0.65 * dive, 0, (-0.80 * flare + 0.35 * dive) * inten);
      addBoneRot(bLegL, 0.68 * dive, 0, 0);
      addBoneRot(bLegR, 0.68 * dive, 0, 0);
      addBoneRot(bLegBL, 0.68 * dive, 0, 0);
      addBoneRot(bLegBR, 0.68 * dive, 0, 0);
    } else if (kind === 'boulder_heave') {
      const reach = u < 0.34 ? Math.sin((u / 0.34) * Math.PI * 0.85) : 0;
      const lift = u >= 0.34 && u < 0.62 ? Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.85) : 0;
      const heave = u >= 0.62 ? Math.sin(((u - 0.62) / 0.38) * Math.PI) : 0;
      const strain = Math.sin(u * Math.PI * 24) * 0.08 * lift;
      addBoneRot(bBody, (0.42 * reach - 0.22 * lift + 0.38 * heave) * inten + strain, 0, 0);
      addBoneRot(bHead, (0.25 * reach - 0.28 * lift + 0.20 * heave) * inten, 0, 0);
      addBoneRot(bArmL, (0.78 * reach - 1.45 * lift - 0.35 * heave) * inten, 0, (-0.20 * reach + 0.25 * lift + 0.45 * heave));
      addBoneRot(bArmR, (0.78 * reach - 1.45 * lift - 0.35 * heave) * inten, 0, (0.20 * reach - 0.25 * lift - 0.45 * heave));
      addBoneRot(bLegL, -0.55 * reach, 0, 0);
      addBoneRot(bLegR, -0.55 * reach, 0, 0);
      addBoneRot(bLegBL, -0.45 * reach, 0, 0);
      addBoneRot(bLegBR, -0.45 * reach, 0, 0);
    } else if (kind === 'bone_boomerang') {
      const wind = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) : 0;
      const snap = u >= 0.36 ? Math.sin(((u - 0.36) / 0.64) * Math.PI) : 0;
      addBoneRot(bBody, 0.20 * snap, (-0.68 * wind + 0.85 * snap) * inten, 0.16 * wind);
      addBoneRot(bHead, 0.10 * snap, (0.38 * wind - 0.35 * snap) * inten, 0);
      addBoneRot(bArmR, (-0.45 * wind - 0.95 * snap) * inten, (-0.82 * wind + 0.95 * snap) * inten, (-0.88 * wind - 0.65 * snap));
      addBoneRot(bArmL, 0.35 * snap, 0, 0.55 * snap);
    } else if (kind === 'claw_x_slash') {
      const hits = Math.max(1, Math.min(4, Number(opts.hits) || 1));
      const c = (u * hits) % 1;
      const cEnv = holdEnv(c);
      const cross = c < 0.30 ? Math.sin((c / 0.30) * Math.PI) : 0;
      const rip = phaseHold(c, 0.30, 1.0);
      addBoneRot(bBody, (0.18 * cross - 0.26 * rip) * inten, Math.sin(u * Math.PI * hits * 2) * 0.28 * cEnv, 0);
      addBoneRot(bHead, (0.22 * cross - 0.28 * rip) * inten, 0, 0);
      addBoneRot(bArmL, (-0.98 * cross - 0.55 * rip) * inten, (1.02 * cross - 0.62 * rip) * inten, (-0.82 * cross + 1.25 * rip) * inten);
      addBoneRot(bArmR, (-0.98 * cross - 0.55 * rip) * inten, (-1.02 * cross + 0.62 * rip) * inten, (0.82 * cross - 1.25 * rip) * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.45 * rip * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.45 * rip * inten);
    } else if (kind === 'bubble_puff') {
      const puff = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const p = u >= 0.30 ? (u - 0.30) / 0.70 : 0;
      const spit = u >= 0.30 ? Math.abs(Math.sin(p * Math.PI * 3)) : 0;
      const bob = u >= 0.30 ? Math.sin(p * Math.PI * 6) * (1 - p * 0.3) : 0;
      addBoneRot(bBody, (-0.18 * puff + 0.24 * bob) * inten, 0, 0);
      addBoneRot(bNeck, (-0.24 * puff + 0.28 * bob) * inten, 0, 0);
      addBoneRot(bHead, (-0.32 * puff + 0.42 * bob) * inten, 0, 0);
      addBoneRot(bArmL, -0.45 * env, 0, 0.85 * env + 0.35 * bob);
      addBoneRot(bArmR, -0.45 * env, 0, -0.85 * env - 0.35 * bob);
      addBoneRot(extArmL, 0, 0, 0.85 * env + 0.40 * bob);
      addBoneRot(extArmR, 0, 0, -0.85 * env - 0.40 * bob);
      const cheekSc = 1 + (0.32 * puff + 0.18 * spit) * inten;
      if (bHead) setBoneScale(bHead, cheekSc, 1 + (0.20 * puff + 0.12 * spit) * inten, cheekSc);
      if (bBody && puff > 0.05) setBoneScale(bBody, 1 + 0.18 * puff * inten, 1 + 0.10 * puff, 1 + 0.18 * puff * inten);
      if (bSplash) {
        addBoneRot(bSplash, 0.35 * bob, 0, 0.45 * bob);
        setBoneScale(bSplash, 1 + 0.52 * spit * inten);
      }
      if (bFxA) setBoneScale(bFxA, 1 + 0.48 * spit * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.48 * spit * inten);
    } else if (kind === 'sludge_heave') {
      const hunch = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
      const retch = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
      const wob = Math.sin(u * Math.PI * 8) * env;
      addBoneRot(bBody, (0.34 * hunch + 0.42 * retch) * inten, 0, wob * 0.22);
      addBoneRot(bNeck, (0.20 * hunch + 0.30 * retch) * inten, 0, 0);
      addBoneRot(bHead, (-0.22 * hunch + 0.48 * retch) * inten, 0, -wob * 0.18);
      addBoneRot(bArmL, (0.35 * hunch - 0.55 * retch) * inten, 0, 0.38 * env);
      addBoneRot(bArmR, (0.35 * hunch - 0.55 * retch) * inten, 0, -0.38 * env);
      const gSc = 1 + 0.40 * retch * inten;
      if (bGasA) {
        addBoneRot(bGasA, 0, wob * 0.6, 0);
        setBoneScale(bGasA, gSc, 1 + 0.24 * retch, gSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, 0, -wob * 0.6, 0);
        setBoneScale(bGasB, gSc, 1 + 0.24 * retch, gSc);
      }
      if (bWisps) setBoneScale(bWisps, gSc);
      if (bFxA) setBoneScale(bFxA, gSc);
      if (bFxB) setBoneScale(bFxB, gSc);
    } else if (kind === 'spore_shake') {
      const sh = Math.sin(u * Math.PI * 10) * env * inten;
      const hop = Math.abs(Math.sin(u * Math.PI * 3)) * env;
      addBoneRot(bBody, 0.14 * env, sh * 0.32, sh * 0.34);
      addBoneRot(bHead, 0.10 * env, sh * 0.38, -sh * 0.38);
      addBoneRot(bArmL, -0.45 * env, 0, 0.75 * env + sh * 0.42);
      addBoneRot(bArmR, -0.45 * env, 0, -0.75 * env + sh * 0.42);
      addBoneRot(extArmL, -0.40 * env, 0, 0.75 * env + sh * 0.42);
      addBoneRot(extArmR, -0.40 * env, 0, -0.75 * env + sh * 0.42);
      if (bBulb) {
        addBoneRot(bBulb, sh * 0.34, sh * 0.48, sh * 0.44);
        setBoneScale(bBulb, 1 + 0.36 * env * inten, 1 + 0.28 * hop * inten, 1 + 0.36 * env * inten);
      }
      const spSc = 1 + 0.48 * env * inten;
      if (bGasA) {
        addBoneRot(bGasA, 0, sh * 0.65, 0);
        setBoneScale(bGasA, spSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, 0, -sh * 0.65, 0);
        setBoneScale(bGasB, spSc);
      }
      if (bWisps) setBoneScale(bWisps, spSc);
      if (bFxA) setBoneScale(bFxA, spSc);
      if (bFxB) setBoneScale(bFxB, spSc);
    } else if (kind === 'petal_pirouette') {
      const bob = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bBody, -0.14 * env, Math.sin(u * Math.PI * 2) * 0.22 * env, 0.24 * env);
      addBoneRot(bHead, -0.18 * env, 0, -0.24 * env);
      addBoneRot(bArmL, -0.42 * env, 0, (1.24 * env + 0.24 * bob) * inten);
      addBoneRot(bArmR, -0.42 * env, 0, (-1.24 * env - 0.24 * bob) * inten);
      addBoneRot(bWingL, 0, 0, (1.22 * env + 0.26 * bob) * inten);
      addBoneRot(bWingR, 0, 0, (-1.22 * env - 0.26 * bob) * inten);
      if (bBulb) {
        addBoneRot(bBulb, 0, u * Math.PI * 2, 0);
        setBoneScale(bBulb, 1 + 0.42 * env * inten);
      }
      const pSc = 1 + 0.45 * env * inten;
      if (bFlameA) setBoneScale(bFlameA, pSc);
      if (bFlameB) setBoneScale(bFlameB, pSc);
      if (bFxA) setBoneScale(bFxA, pSc);
      if (bFxB) setBoneScale(bFxB, pSc);
    } else if (kind === 'psychic_pulse') {
      const gather = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
      const push = phaseHold(u, 0.34, 1.0);
      addBoneRot(bBody, (-0.26 * gather + 0.26 * push) * inten, 0, 0);
      addBoneRot(bHead, (-0.42 * gather + 0.22 * push) * inten, 0, 0);
      addBoneRot(bArmL, (-1.05 * gather - 1.32 * push) * inten, 0, (0.95 * gather + 0.30 * push) * inten);
      addBoneRot(bArmR, (-1.05 * gather - 1.32 * push) * inten, 0, (-0.95 * gather - 0.30 * push) * inten);
      addBoneRot(bWingL, 0, 0, (0.85 * gather + 1.02 * push) * inten);
      addBoneRot(bWingR, 0, 0, (-0.85 * gather - 1.02 * push) * inten);
      const psSc = 1 + (0.34 * gather + 0.58 * push) * inten;
      if (bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 2, 0);
        setBoneScale(bWisps, psSc);
      }
      if (bGasA) setBoneScale(bGasA, psSc);
      if (bGasB) setBoneScale(bGasB, psSc);
      if (bFxA) setBoneScale(bFxA, psSc);
      if (bFxB) setBoneScale(bFxB, psSc);
    } else if (kind === 'shadow_loom') {
      const sway = Math.sin(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.20 * env * inten, sway * 0.32, sway * 0.24);
      addBoneRot(bHead, 0.24 * env * inten, -sway * 0.28, 0);
      addBoneRot(bArmL, -0.95 * env * inten, 0.30 * env, 0.88 * env);
      addBoneRot(bArmR, -0.95 * env * inten, -0.30 * env, -0.88 * env);
      addBoneRot(bWingL, 0, 0, 0.88 * env);
      addBoneRot(bWingR, 0, 0, -0.88 * env);
      const shSc = 1 + 0.54 * env * inten;
      if (bGasA) {
        addBoneRot(bGasA, sway * 0.4, u * Math.PI * 2, -sway * 0.4);
        setBoneScale(bGasA, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, -sway * 0.4, -u * Math.PI * 2, sway * 0.4);
        setBoneScale(bGasB, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bWisps) {
        addBoneRot(bWisps, sway * 0.3, u * Math.PI * 3, 0);
        setBoneScale(bWisps, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bFxA) setBoneScale(bFxA, shSc);
      if (bFxB) setBoneScale(bFxB, shSc);
    } else if (kind === 'dragon_roar') {
      const rear = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const roar = u >= 0.30 ? Math.sin(((u - 0.30) / 0.70) * Math.PI) : 0;
      const tremor = Math.sin(u * Math.PI * 26) * 0.14 * roar;
      addBoneRot(bBody, (-0.28 * rear + 0.24 * roar) * inten + tremor * 0.5, 0, 0);
      addBoneRot(bNeck, (-0.42 * rear + 0.30 * roar) * inten, 0, 0);
      addBoneRot(bHead, (-0.46 * rear - 0.28 * roar) * inten + tremor * 1.5, Math.sin(u * Math.PI * 6) * 0.16 * roar, 0);
      addBoneRot(bArmL, (-0.35 * rear - 0.30 * roar) * inten, 0, (0.50 * rear + 0.95 * roar) * inten);
      addBoneRot(bArmR, (-0.35 * rear - 0.30 * roar) * inten, 0, (-0.50 * rear - 0.95 * roar) * inten);
      addBoneRot(bWingL, 0, 0, (0.45 * rear + 0.95 * roar) * inten);
      addBoneRot(bWingR, 0, 0, (-0.45 * rear - 0.95 * roar) * inten);
      const rSc = 1 + 0.48 * roar * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, tremor * 1.8, 0, 0);
        setBoneScale(bFlameA, rSc, rSc * 1.15, rSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, tremor * 1.8, 0, 0);
        setBoneScale(bFlameB, rSc, rSc * 1.15, rSc);
      }
      if (bFxA) setBoneScale(bFxA, rSc);
      if (bFxB) setBoneScale(bFxB, rSc);
      if (bGasA) setBoneScale(bGasA, rSc);
      if (bGasB) setBoneScale(bGasB, rSc);
    } else if (kind === 'shell_fortress') {
      addBoneRot(bBody, 0.16 * env * inten, 0, 0);
      addBoneRot(bNeck, 0.20 * env * inten, 0, 0);
      addBoneRot(bHead, 0.36 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.52 * env, 0.72 * env, -0.68 * env);
      addBoneRot(bArmR, -0.52 * env, -0.72 * env, 0.68 * env);
      addBoneRot(bWingL, 0, 0, -0.72 * env);
      addBoneRot(bWingR, 0, 0, 0.72 * env);
      addBoneRot(bLegL, -0.55 * env, 0, 0);
      addBoneRot(bLegR, -0.55 * env, 0, 0);
      addBoneRot(bLegBL, -0.55 * env, 0, 0);
      addBoneRot(bLegBR, -0.55 * env, 0, 0);
      addBoneRot(bTail, 0.65 * env, 0, 0);
      addBoneRot(bTail2, 0.55 * env, 0, 0);
    } else if (kind === 'heal_bloom') {
      const pulse = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bBody, -0.14 * env, 0, Math.sin(u * Math.PI * 2) * 0.08 * env);
      addBoneRot(bNeck, -0.22 * env, 0, 0);
      addBoneRot(bHead, -0.32 * env * inten + 0.08 * pulse, 0, 0);
      addBoneRot(bArmL, -0.82 * env * inten, 0, 0.68 * env + 0.14 * pulse);
      addBoneRot(bArmR, -0.82 * env * inten, 0, -0.68 * env - 0.14 * pulse);
      addBoneRot(bWingL, 0, 0, 0.65 * env + 0.16 * pulse);
      addBoneRot(bWingR, 0, 0, -0.65 * env - 0.16 * pulse);
      if (bBulb) {
        setBoneScale(
          bBulb,
          1 + (0.28 * env + 0.10 * pulse) * inten,
          1 + (0.34 * env + 0.12 * pulse) * inten,
          1 + (0.28 * env + 0.10 * pulse) * inten
        );
      }
      const hSc = 1 + 0.30 * env * inten;
      if (bWisps) setBoneScale(bWisps, hSc);
      if (bFxA) setBoneScale(bFxA, hSc);
      if (bFxB) setBoneScale(bFxB, hSc);
    } else if (kind === 'taunt_pose') {
      const sway = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.22 * env, sway * 0.44, sway * 0.34);
      addBoneRot(bHead, -0.18 * env, -sway * 0.32, -sway * 0.28);
      addBoneRot(bArmL, -0.52 * env, 0, 0.78 * env + sway * 0.32);
      addBoneRot(bArmR, -0.52 * env, 0, -0.78 * env + sway * 0.32);
      addBoneRot(bTail, -0.40 * env, sway * 1.10, 0);
      addBoneRot(bTail2, -0.30 * env, sway * 1.00, 0);
      addBoneRot(bEarL, 0, 0, 0.28 * env + sway * 0.24);
      addBoneRot(bEarR, 0, 0, -0.28 * env + sway * 0.24);
    } else if (kind === 'hit_burn_flail') {
      const fl = Math.sin(u * Math.PI * 10) * env * inten;
      addBoneRot(bBody, -0.18 * env, fl * 0.26, fl * 0.22);
      addBoneRot(bHead, -0.22 * env, -fl * 0.36, fl * 0.28);
      addBoneRot(bArmL, -0.75 * env + fl * 0.85, 0, 0.72 * env + fl * 0.35);
      addBoneRot(bArmR, -0.75 * env - fl * 0.85, 0, -0.72 * env + fl * 0.35);
      addBoneRot(bLegL, -0.45 * Math.max(0, fl), 0, 0);
      addBoneRot(bLegR, -0.45 * Math.max(0, -fl), 0, 0);
      if (bFlameA) setBoneScale(bFlameA, 1 + 0.28 * env * inten);
      if (bFlameB) setBoneScale(bFlameB, 1 + 0.28 * env * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.24 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.24 * env * inten);
    } else if (kind === 'hit_splash_stagger') {
      const push = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
      const sh = u >= 0.45 ? Math.sin(((u - 0.45) / 0.55) * Math.PI * 6) * (1 - u) : 0;
      addBoneRot(bBody, -0.36 * push * inten, sh * 0.28, sh * 0.32);
      addBoneRot(bHead, -0.32 * push * inten, sh * 0.45, -sh * 0.42);
      addBoneRot(bArmL, -0.45 * push, 0, 0.55 * push + sh * 0.35);
      addBoneRot(bArmR, -0.45 * push, 0, -0.55 * push + sh * 0.35);
      addBoneRot(bEarL, 0, 0, sh * 0.40);
      addBoneRot(bEarR, 0, 0, sh * 0.40);
      if (bSplash) setBoneScale(bSplash, 1 + 0.26 * env * inten);
    } else if (kind === 'hit_gust_blown') {
      const flut = Math.sin(u * Math.PI * 14) * env * inten;
      addBoneRot(bBody, -0.46 * env * inten, 0, flut * 0.12);
      addBoneRot(bHead, -0.34 * env * inten, flut * 0.18, 0);
      addBoneRot(bArmL, 0.52 * env + flut * 0.30, 0, 0.62 * env);
      addBoneRot(bArmR, 0.52 * env - flut * 0.30, 0, -0.62 * env);
      addBoneRot(bWingL, 0.45 * env, 0, 0.82 * env + flut * 0.35);
      addBoneRot(bWingR, 0.45 * env, 0, -0.82 * env - flut * 0.35);
      addBoneRot(bEarL, 0.48 * env, 0, 0);
      addBoneRot(bEarR, 0.48 * env, 0, 0);
    } else if (kind === 'hit_poison_hunch') {
      const shud = Math.sin(u * Math.PI * 16) * env * inten;
      addBoneRot(bBody, 0.16 * env * inten, shud * 0.14, shud * 0.18);
      addBoneRot(bNeck, 0.16 * env * inten, 0, 0);
      addBoneRot(bHead, 0.32 * env * inten, shud * 0.22, -shud * 0.16);
      addBoneRot(bArmL, -0.62 * env, 0.58 * env, -0.55 * env);
      addBoneRot(bArmR, -0.62 * env, -0.58 * env, 0.55 * env);
      if (bGasA) setBoneScale(bGasA, 1 + 0.32 * env * inten);
      if (bGasB) setBoneScale(bGasB, 1 + 0.32 * env * inten);
      if (bWisps) setBoneScale(bWisps, 1 + 0.28 * env * inten);
    } else if (kind === 'hit_sleep_nod') {
      const sway = Math.sin(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.14 * env * inten, sway * 0.16, sway * 0.22);
      addBoneRot(bNeck, 0.16 * env * inten, 0, 0);
      addBoneRot(bHead, (0.26 * env + 0.08 * Math.sin(u * Math.PI * 4)) * inten, sway * 0.20, sway * 0.28);
      addBoneRot(bArmL, 0.34 * env, 0, -0.26 * env);
      addBoneRot(bArmR, 0.34 * env, 0, 0.26 * env);
    } else if (kind === 'hit_drain_wilt') {
      const trem = Math.sin(u * Math.PI * 18) * env * 0.10;
      addBoneRot(bBody, 0.16 * env * inten, 0, trem * 1.4);
      addBoneRot(bNeck, 0.18 * env * inten, 0, 0);
      addBoneRot(bHead, 0.34 * env * inten, trem * 1.6, trem * 1.4);
      addBoneRot(bArmL, 0.44 * env, 0, -0.35 * env);
      addBoneRot(bArmR, 0.44 * env, 0, 0.35 * env);
      addBoneRot(bWingL, 0.32 * env, 0, -0.45 * env);
      addBoneRot(bWingR, 0.32 * env, 0, 0.45 * env);
      if (bBulb) setBoneScale(bBulb, Math.max(0.65, 1 - 0.24 * env * inten), Math.max(0.6, 1 - 0.30 * env * inten), Math.max(0.65, 1 - 0.24 * env * inten));
    } else if (kind === 'hit_slash_reel') {
      addBoneRot(bBody, -0.26 * env * inten, 0.52 * env * inten, -0.36 * env * inten);
      addBoneRot(bHead, -0.24 * env, -0.34 * env, -0.24 * env);
      addBoneRot(bArmL, -0.65 * env, 0, 0.85 * env);
      addBoneRot(bArmR, 0.35 * env, 0, -0.52 * env);
    } else if (kind === 'hit_launch_up') {
      const air = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) : 0;
      const land = u >= 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) : 0;
      addBoneRot(bBody, (-0.42 * air + 0.34 * land) * inten, 0, 0);
      addBoneRot(bHead, (-0.36 * air + 0.28 * land) * inten, 0, 0);
      addBoneRot(bArmL, (-0.85 * air + 0.30 * land) * inten, 0, 0.88 * air);
      addBoneRot(bArmR, (-0.85 * air + 0.30 * land) * inten, 0, -0.88 * air);
      addBoneRot(bLegL, 0.55 * air, 0, 0);
      addBoneRot(bLegR, 0.55 * air, 0, 0);
      addBoneRot(bLegBL, 0.55 * air, 0, 0);
      addBoneRot(bLegBR, 0.55 * air, 0, 0);
    } else if (kind === 'hit_cower_glare') {
      const shuf = Math.sin(u * Math.PI * 6) * env;
      addBoneRot(bBody, 0.14 * env * inten, shuf * 0.18, 0);
      addBoneRot(bNeck, 0.14 * env * inten, 0, 0);
      addBoneRot(bHead, 0.26 * env * inten, -shuf * 0.16, 0);
      addBoneRot(bArmL, -0.88 * env, 0.65 * env, -0.45 * env);
      addBoneRot(bArmR, -0.88 * env, -0.65 * env, 0.45 * env);
      addBoneRot(bEarL, 0.45 * env, 0, 0);
      addBoneRot(bEarR, 0.45 * env, 0, 0);
    } else if (kind === 'hit_bite_recoil') {
      const jerk = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, -0.22 * env, -0.45 * env + jerk * 0.35, 0.38 * env - jerk * 0.25);
      addBoneRot(bHead, -0.28 * env, 0.30 * env - jerk * 0.40, 0);
      addBoneRot(bArmL, -0.68 * env + jerk * 0.65, 0, 0.82 * env);
      addBoneRot(bArmR, -0.68 * env - jerk * 0.65, 0, -0.82 * env);
      addBoneRot(bLegL, -0.40 * env, 0, 0);
      addBoneRot(bLegR, -0.40 * env, 0, 0);
    } else if (kind === 'hit_pierce_jolt') {
      const jolt = Math.pow(Math.abs(Math.sin(u * Math.PI * 3)), 0.5) * env * inten;
      addBoneRot(bBody, -0.34 * jolt, 0, 0);
      addBoneRot(bHead, -0.38 * jolt, Math.sin(u * Math.PI * 6) * 0.24 * env, 0);
      addBoneRot(bArmL, -0.45 * jolt, 0, 0.62 * jolt);
      addBoneRot(bArmR, -0.45 * jolt, 0, -0.62 * jolt);
    } else if (kind === 'hit_confuse_spin') {
      const wob = Math.sin(u * Math.PI * 4) * env;
      const tilt = Math.cos(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.16 * env, wob * 0.42, tilt * 0.32);
      addBoneRot(bHead, 0.34 * env, -wob * 0.48, -tilt * 0.38);
      addBoneRot(bArmL, -0.30 * env + wob * 0.45, 0, 0.55 * env);
      addBoneRot(bArmR, -0.30 * env - wob * 0.45, 0, -0.55 * env);
    } else if (kind === 'hit_trip') {
      addBoneRot(bBody, -0.48 * env, 0, 0.38 * env);
      addBoneRot(bHead, -0.30 * env, 0, 0.28 * env);
      addBoneRot(bLegL, -0.65 * env, 0, 0.25 * env);
      addBoneRot(bLegR, -0.65 * env, 0, -0.25 * env);
      addBoneRot(bArmL, -0.45 * env, 0, 0.65 * env);
      addBoneRot(bArmR, -0.45 * env, 0, -0.65 * env);
    } else if (kind === 'hit_daze') {
      const wob = Math.sin(u * Math.PI * 3) * env;
      const tilt = Math.cos(u * Math.PI * 4) * env;
      addBoneRot(bHead, 0.38 * env, wob * 0.32, tilt * 0.28);
      addBoneRot(bBody, 0.12 * env, wob * 0.24, tilt * 0.16);
      addBoneRot(bArmL, 0.20 * env, 0, wob * 0.25);
      addBoneRot(bArmR, 0.20 * env, 0, -wob * 0.25);
    } else if (kind === 'hit_crush') {
      addBoneRot(bHead, 0.25 * env, 0, 0);
      addBoneRot(bBody, 0.18 * env, 0, 0);
      addBoneRot(bArmL, 0.20 * env, 0, -0.50 * env);
      addBoneRot(bArmR, 0.20 * env, 0, 0.50 * env);
    } else if (kind === 'hit_bind') {
      const wig = Math.sin(u * Math.PI * 12) * env;
      addBoneRot(bBody, 0.10 * env, wig * 0.16, wig * 0.12);
      addBoneRot(bHead, 0.16 * env, -wig * 0.18, 0);
      addBoneRot(bArmL, -0.30 * env, 0.40 * env, -0.45 * env);
      addBoneRot(bArmR, -0.30 * env, -0.40 * env, 0.45 * env);
    } else if (kind === 'hit_heavy' || kind === 'hit_shock' || kind === 'hit_psychic' || kind === 'hit_freeze' || kind === 'hit_flinch' || kind === 'hit') {
      const spasm = kind === 'hit_shock' ? Math.sin(u * Math.PI * 18) * (1 - u) * 0.25 : 0;
      addBoneRot(bHead, -0.32 * env + spasm, kind === 'hit_flinch' ? 0.35 * env : 0, spasm);
      addBoneRot(bBody, -0.22 * env, 0, spasm);
      addBoneRot(bArmL, -0.40 * env, 0, 0.45 * env);
      addBoneRot(bArmR, -0.40 * env, 0, -0.45 * env);
      if (kind === 'hit_shock' && bBoltFx) {
        addBoneRot(bBoltFx, spasm * 2.0, 0, spasm * 2.0);
        setBoneScale(bBoltFx, 1 + 0.32 * env * inten);
      }
      if (kind === 'hit_psychic' && bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 3, 0);
        setBoneScale(bWisps, 1 + 0.25 * env * inten);
      }
    }
  };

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

  const getAnchorWorldPos = (anchorKind = 'mouth', targetPos = null) => {
    root.updateMatrixWorld(true);
    root.getWorldPosition(_anchorRootPos);

    if (targetPos && typeof targetPos.x === 'number' && typeof targetPos.z === 'number') {
      const dx = targetPos.x - _anchorRootPos.x;
      const dz = targetPos.z - _anchorRootPos.z;
      const len = Math.hypot(dx, dz);
      if (len > 1e-5) {
        _anchorFwd.set(dx / len, 0, dz / len);
      } else {
        root.getWorldQuaternion(_anchorQuat);
        _anchorFwd.set(0, 0, 1).applyQuaternion(_anchorQuat);
        _anchorFwd.y = 0;
        if (_anchorFwd.lengthSq() > 1e-8) _anchorFwd.normalize();
        else _anchorFwd.set(0, 0, 1);
      }
    } else {
      root.getWorldQuaternion(_anchorQuat);
      _anchorFwd.set(0, 0, 1).applyQuaternion(_anchorQuat);
      _anchorFwd.y = 0;
      if (_anchorFwd.lengthSq() > 1e-8) _anchorFwd.normalize();
      else _anchorFwd.set(0, 0, 1);
    }

    const kind = String(anchorKind || 'mouth').toLowerCase();
    const out = new THREE.Vector3();

    const resolveCenter = () => {
      const bBody = findBone('Body', 'Mid');
      if (bBody) {
        bBody.getWorldPosition(out);
      } else {
        out.copy(_anchorRootPos);
        out.y += 0.72;
      }
      return out;
    };

    const resolveMouth = () => {
      const bHead = findBone('Head');
      if (bHead) {
        bHead.getWorldPosition(out);
        out.addScaledVector(_anchorFwd, 0.36);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, 0.45);
        out.y += 0.78;
      }
      return out;
    };

    if (kind === 'ground') {
      out.copy(_anchorRootPos);
      out.y += 0.02;
      return out;
    }
    if (kind === 'center') {
      return resolveCenter();
    }
    if (kind === 'tail') {
      const bTail = findBone('Tail2', 'Tail', 'Tail1');
      if (bTail) {
        bTail.getWorldPosition(out);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, -0.42);
        out.y += 0.55;
      }
      return out;
    }
    if (kind === 'wing') {
      const bWingL = findBone('Wing.L', 'WingL');
      const bWingR = findBone('Wing.R', 'WingR');
      if (bWingL && bWingR) {
        bWingL.getWorldPosition(_anchorTmpA);
        bWingR.getWorldPosition(_anchorTmpB);
        out.copy(_anchorTmpA).add(_anchorTmpB).multiplyScalar(0.5);
        return out;
      }
      if (bWingL || bWingR) {
        (bWingL || bWingR).getWorldPosition(out);
        return out;
      }
      return resolveCenter();
    }
    if (kind === 'cannon') {
      const bCanL = findBone('Cannon.L', 'CannonL');
      const bCanR = findBone('Cannon.R', 'CannonR');
      if (bCanL && bCanR) {
        bCanL.getWorldPosition(_anchorTmpA);
        bCanR.getWorldPosition(_anchorTmpB);
        out.copy(_anchorTmpA).add(_anchorTmpB).multiplyScalar(0.5);
        return out;
      }
      if (bCanL || bCanR) {
        (bCanL || bCanR).getWorldPosition(out);
        return out;
      }
      return resolveMouth();
    }
    if (kind === 'hand' || kind === 'fist') {
      const bHand = findBone('Arm.R', 'ArmR', 'Vine.R', 'Fin.R', 'Arm.L', 'ArmL', 'Vine.L', 'Fin.L', 'Head');
      if (bHand) {
        bHand.getWorldPosition(out);
        out.addScaledVector(_anchorFwd, 0.38);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, 0.48);
        out.y += 0.72;
      }
      return out;
    }
    return resolveMouth();
  };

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

        if (juiceKind === 'attack') {
          if (u < 0.22) {
            const windup = Math.sin((u / 0.22) * Math.PI);
            pz -= 0.16 * windup;
            rx -= 0.12 * windup;
            sy *= 1 - 0.10 * windup;
            sx *= 1 + 0.05 * windup;
            sz *= 1 + 0.05 * windup;
          } else if (u <= 0.65) {
            const lungeEnv = Math.sin(((u - 0.22) / 0.43) * Math.PI);
            pz += 0.72 * lungeEnv;
            py += 0.14 * lungeEnv;
            rx += 0.24 * lungeEnv;
            sy *= 1 + 0.12 * lungeEnv;
            sx *= 1 - 0.06 * lungeEnv;
            sz *= 1 - 0.06 * lungeEnv;
          } else {
            const settle = Math.sin(((u - 0.65) / 0.35) * Math.PI) * 0.3;
            py += 0.05 * settle;
            rx -= 0.05 * settle;
          }
        } else if (juiceKind === 'hit') {
          pz -= 0.42 * env;
          rx -= 0.28 * env;
          px += Math.sin(u * Math.PI * 6) * 0.12 * (1 - u);
          py += 0.11 * env;
          sy *= 1 - 0.18 * env;
          sx *= 1 + 0.13 * env;
          sz *= 1 + 0.13 * env;
        } else if (juiceKind === 'victory') {
          const decay = 1 - u * 0.35;
          const hop = Math.abs(Math.sin(u * Math.PI * 2));
          const stretch = Math.sin(u * Math.PI * 4) * decay;
          py += 0.26 * hop * decay;
          ry += 0.22 * Math.sin(u * Math.PI * 2) * decay;
          sy *= 1 + 0.09 * stretch;
          sx *= 1 - 0.045 * stretch;
          sz *= 1 - 0.045 * stretch;
        } else if (juiceKind === 'sendout') {
          const hop = Math.sin(u * Math.PI) * (1 - u * 0.5);
          const spring = Math.sin(u * Math.PI * 2) * (1 - u);
          py += 0.18 * hop;
          sy *= 1 + 0.18 * spring;
          sx *= 1 - 0.09 * spring;
          sz *= 1 - 0.09 * spring;
        } else if (juiceKind === 'beam_brace' || juiceKind === 'cannon_brace') {
          if (u < 0.24) {
            const w = Math.sin((u / 0.24) * Math.PI);
            pz -= 0.14 * w * inten;
            rx -= 0.10 * w * inten;
            sy *= 1 - 0.08 * w * inten;
            sx *= 1 + 0.04 * w * inten;
            sz *= 1 + 0.04 * w * inten;
          } else if (u < 0.80) {
            const hold = Math.sin(((u - 0.24) / 0.56) * Math.PI);
            const hum = Math.sin(u * Math.PI * 18);
            pz -= (0.20 + 0.03 * hum) * hold * inten;
            rx -= 0.15 * hold * inten;
            px += Math.sin(u * Math.PI * 22) * 0.03 * hold * inten;
            sy *= 1 + 0.04 * hum * hold;
          } else {
            const settle = Math.sin(((u - 0.80) / 0.20) * Math.PI) * 0.25;
            rx += 0.05 * settle;
          }
        } else if (juiceKind === 'sky_call') {
          py += 0.44 * env * inten;
          rx -= 0.34 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.22 * env * inten;
          sy *= 1 + 0.12 * env * inten;
          sx *= 1 - 0.05 * env * inten;
          sz *= 1 - 0.05 * env * inten;
        } else if (juiceKind === 'dash_rush') {
          if (u < 0.18) {
            const w = Math.sin((u / 0.18) * Math.PI);
            pz -= 0.15 * w * inten;
            sy *= 1 - 0.14 * w * inten;
            sx *= 1 + 0.07 * w * inten;
            sz *= 1 + 0.07 * w * inten;
          } else {
            const d = Math.sin(((u - 0.18) / 0.82) * Math.PI);
            const zig = Math.sin(u * Math.PI * 3);
            pz += 0.68 * d * inten;
            px += zig * 0.18 * d * inten;
            rx += 0.26 * d * inten;
            rz -= zig * 0.22 * d * inten;
            sz *= 1 + 0.10 * d;
          }
        } else if (juiceKind === 'heavy_slam') {
          if (u < 0.44) {
            const p = u / 0.44;
            py += 0.68 * Math.sin(p * Math.PI * 0.85) * inten;
            rx -= 0.26 * Math.sin(p * Math.PI) * inten;
            pz += 0.24 * p * inten;
          } else {
            const slam = phaseHold(u, 0.44, 1.0);
            pz += (0.24 + 0.50 * slam) * inten;
            rx += 0.38 * slam * inten;
            sy *= 1 - 0.26 * slam * inten;
            sx *= 1 + 0.24 * slam * inten;
            sz *= 1 + 0.24 * slam * inten;
          }
        } else if (juiceKind === 'seismic_quake') {
          if (u < 0.42) {
            const hop = Math.sin((u / 0.42) * Math.PI * 0.9);
            py += 0.68 * hop * inten;
            sy *= 1 + 0.14 * hop;
            sx *= 1 - 0.07 * hop;
            sz *= 1 - 0.07 * hop;
          } else {
            const p = (u - 0.42) / 0.58;
            const slam = phaseHold(u, 0.42, 0.92);
            const rumble = Math.sin(p * Math.PI * 16) * 0.11 * (1 - p);
            py += 0.06 * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * inten;
            px += rumble * inten;
            sy *= 1 - 0.26 * slam * inten;
            sx *= 1 + 0.24 * slam * inten;
            sz *= 1 + 0.24 * slam * inten;
          }
        } else if (juiceKind === 'ram_charge') {
          if (u < 0.24) {
            const w = Math.sin((u / 0.24) * Math.PI);
            pz -= 0.22 * w * inten;
            rx -= 0.16 * w * inten;
            sy *= 1 - 0.10 * w;
          } else {
            const p = (u - 0.24) / 0.76;
            const ch = Math.sin(p * Math.PI);
            pz += 0.75 * ch * inten;
            rx += 0.34 * ch * inten;
            if (juiceOpts.drill) {
              rz += p * Math.PI * 6 * inten;
            }
          }
        } else if (juiceKind === 'slash_combo' || juiceKind === 'claw_swipe') {
          const hits = Math.max(2, Math.min(5, Number(juiceOpts.hits) || 2));
          pz += 0.45 * env * inten;
          rx += 0.18 * env * inten;
          ry += Math.sin(u * Math.PI * hits * 2) * 0.52 * env * inten;
          rz += Math.cos(u * Math.PI * hits * 2) * 0.18 * env * inten;
        } else if (juiceKind === 'punch_flurry') {
          const hits = Math.max(1, Math.min(5, Number(juiceOpts.hits) || 3));
          if (hits === 1) {
            if (u < 0.26) {
              const w = Math.sin((u / 0.26) * Math.PI);
              ry -= 0.72 * w * inten;
              pz -= 0.22 * w * inten;
            } else {
              const p = phaseHold(u, 0.26, 1.0);
              ry += 0.88 * p * inten;
              pz += 0.78 * p * inten;
              rx += 0.26 * p * inten;
            }
          } else {
            const jab = Math.sin(u * Math.PI * hits * 2);
            pz += (0.48 + 0.22 * Math.abs(Math.sin(u * Math.PI * hits))) * env * inten;
            ry += jab * 0.64 * env * inten;
            px += jab * 0.14 * env * inten;
            rx += 0.18 * env * inten;
          }
        } else if (juiceKind === 'kick_spin') {
          py += 0.52 * env * inten;
          pz += 0.56 * env * inten;
          ry += Math.PI * 2 * u;
          rz += 0.28 * env * inten;
        } else if (juiceKind === 'kick_strike') {
          py += 0.20 * env * inten;
          pz += 0.48 * env * inten;
          rx -= 0.14 * env * inten;
        } else if (juiceKind === 'chomp_lunge' || juiceKind === 'head_snap') {
          if (u < 0.22) {
            const w = Math.sin((u / 0.22) * Math.PI);
            rx -= 0.28 * w * inten;
            pz -= 0.18 * w * inten;
            sy *= 1 + 0.12 * w * inten;
          } else {
            const snap = phaseHold(u, 0.22, 1.0);
            pz += 0.76 * snap * inten;
            rx += 0.38 * snap * inten;
            sy *= 1 - 0.16 * snap * inten;
            sz *= 1 + 0.14 * snap * inten;
          }
        } else if (juiceKind === 'spin_vortex') {
          if (juiceOpts.tuck) {
            sy *= 1 - 0.22 * env * inten;
            sx *= 1 + 0.12 * env * inten;
            sz *= 1 + 0.12 * env * inten;
            ry += u * Math.PI * 6;
          } else {
            py += 0.26 * env * inten;
            ry += u * Math.PI * 4;
            sy *= 1 + 0.08 * env;
            sx *= 1 - 0.06 * env;
            sz *= 1 - 0.06 * env;
          }
        } else if (juiceKind === 'lob_toss') {
          if (u < 0.35) {
            const w = Math.sin((u / 0.35) * Math.PI);
            rx -= 0.24 * w * inten;
            pz -= 0.12 * w * inten;
          } else {
            const snap = Math.sin(((u - 0.35) / 0.65) * Math.PI);
            rx += 0.30 * snap * inten;
            pz += 0.24 * snap * inten;
            py += 0.08 * snap * inten;
          }
        } else if (juiceKind === 'psychic_levitate') {
          const pulse = Math.sin(u * Math.PI * 6) * env;
          py += 0.44 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.28 * env * inten;
          rz += Math.sin(u * Math.PI * 2) * 0.16 * env * inten;
          sx *= 1 + 0.06 * pulse;
          sy *= 1 + 0.06 * pulse;
          sz *= 1 + 0.06 * pulse;
        } else if (juiceKind === 'self_detonate') {
          if (u < 0.48) {
            const p = u / 0.48;
            const swell = 1 + 0.28 * p * inten;
            sx *= swell;
            sy *= swell;
            sz *= swell;
            px += Math.sin(u * 60) * 0.04 * p * inten;
          } else {
            const burst = Math.sin(((u - 0.48) / 0.52) * Math.PI);
            const rec = 1 - 0.22 * burst;
            sx *= rec;
            sy *= rec;
            sz *= rec;
            py += 0.25 * burst * inten;
          }
        } else if (juiceKind === 'power_up') {
          if (juiceOpts.shrink) {
            const sc = Math.max(0.55, 1 - 0.32 * env * inten);
            sx *= sc;
            sy *= sc;
            sz *= sc;
          } else {
            py += 0.16 * env * inten;
            ry += Math.sin(u * Math.PI * 2) * 0.15 * env * inten;
            sy *= 1 + 0.22 * env * inten;
            sx *= 1 - 0.08 * env * inten;
            sz *= 1 - 0.08 * env * inten;
          }
        } else if (juiceKind === 'splash_flop') {
          const hop3 = Math.abs(Math.sin(u * Math.PI * 3));
          py += 0.38 * hop3 * inten;
          rz += Math.sin(u * Math.PI * 6) * 0.52 * inten;
          rx += Math.cos(u * Math.PI * 3) * 0.26 * inten;
          sy *= 1 + 0.16 * (hop3 - 0.4);
        } else if (juiceKind === 'taunt_wiggle' || juiceKind === 'roar_shout') {
          const wig = Math.sin(u * Math.PI * 4);
          ry += wig * 0.34 * env * inten;
          rz += wig * 0.22 * env * inten;
          py += Math.abs(wig) * 0.08 * env * inten;
        } else if (juiceKind === 'tail_whip') {
          const wag = Math.sin(u * Math.PI * 4);
          ry += wag * 0.48 * env * inten;
          pz += 0.22 * env * inten;
          py += 0.08 * env;
        } else if (juiceKind === 'wing_sweep') {
          const fl = Math.sin(u * Math.PI * 3);
          py += (0.24 + 0.08 * fl) * env * inten;
          rx -= 0.16 * env * inten;
          pz -= 0.10 * env * inten;
        } else if (juiceKind === 'metronome_wag') {
          const wag = Math.sin(u * Math.PI * 6);
          rz += wag * 0.22 * env * inten;
          ry += wag * 0.16 * env * inten;
          py += Math.abs(wag) * 0.08 * env;
        } else if (juiceKind === 'sleep_rest') {
          const breath = Math.sin(u * Math.PI * 2);
          sy *= 1 + 0.08 * breath;
          sx *= 1 - 0.04 * breath;
          sz *= 1 - 0.04 * breath;
          py -= 0.04 * env;
        } else if (juiceKind === 'fortify_tuck') {
          sy *= 1 - 0.18 * env * inten;
          sx *= 1 + 0.10 * env * inten;
          sz *= 1 + 0.10 * env * inten;
          py -= 0.03 * env;
        } else if (juiceKind === 'growth_swell') {
          sy *= 1 + 0.32 * env * inten;
          sx *= 1 + 0.16 * env * inten;
          sz *= 1 + 0.16 * env * inten;
          py += 0.08 * env * inten;
        } else if (juiceKind === 'acid_melt') {
          const wob = Math.sin(u * Math.PI * 6) * env;
          sy *= 1 - 0.56 * env * inten;
          sx *= 1 + 0.46 * env * inten;
          sz *= 1 + 0.46 * env * inten;
          py -= 0.06 * env;
          rz += wob * 0.18 * inten;
          rx += Math.cos(u * Math.PI * 4) * 0.12 * env;
        } else if (juiceKind === 'shell_tuck') {
          sy *= 1 - 0.32 * env * inten;
          sx *= 1 + 0.14 * env * inten;
          sz *= 1 + 0.14 * env * inten;
          py -= 0.04 * env;
          ry += u * Math.PI * 4;
        } else if (juiceKind === 'mirror_guard') {
          sy *= 1 - 0.14 * env * inten;
          sx *= 1 + 0.08 * env * inten;
          sz *= 1 + 0.08 * env * inten;
          pz -= 0.12 * env * inten;
          rx += 0.10 * env;
        } else if (juiceKind === 'low_sweep') {
          sy *= 1 - 0.22 * env * inten;
          sx *= 1 + 0.10 * env;
          sz *= 1 + 0.10 * env;
          rx += 0.30 * env * inten;
          pz += 0.38 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.42 * env * inten;
        } else if (juiceKind === 'sky_drop') {
          const smoothU = u * u * (3 - 2 * u);
          py += 0.55 * env * inten;
          pz += 0.32 * env * inten;
          rx += Math.PI * 2 * smoothU;
        } else if (juiceKind === 'spit_lob') {
          if (u < 0.34) {
            const w = Math.sin((u / 0.34) * Math.PI);
            sx *= 1 + 0.22 * w * inten;
            sz *= 1 + 0.22 * w * inten;
            pz -= 0.16 * w * inten;
            rx -= 0.18 * w * inten;
          } else {
            const snap = Math.sin(((u - 0.34) / 0.66) * Math.PI);
            pz += 0.36 * snap * inten;
            rx += 0.30 * snap * inten;
            sx *= 1 - 0.10 * snap;
            sz *= 1 - 0.10 * snap;
          }
        } else if (juiceKind === 'arm_throw') {
          if (u < 0.36) {
            const w = Math.sin((u / 0.36) * Math.PI);
            ry -= 0.55 * w * inten;
            pz -= 0.14 * w * inten;
          } else {
            const heave = Math.sin(((u - 0.36) / 0.64) * Math.PI);
            ry += 0.58 * heave * inten;
            pz += 0.32 * heave * inten;
            rx += 0.18 * heave * inten;
          }
        } else if (juiceKind === 'ear_glare') {
          rx += 0.26 * env * inten;
          pz += 0.18 * env * inten;
          px += Math.sin(u * Math.PI * 28) * 0.025 * env * inten;
        } else if (juiceKind === 'sing_sway') {
          const sw = Math.sin(u * Math.PI * 4) * env;
          rz += sw * 0.28 * inten;
          ry += sw * 0.24 * inten;
          py += Math.abs(sw) * 0.18 * inten;
        } else if (juiceKind === 'berserk_thrash') {
          const fl = Math.sin(u * Math.PI * 8) * env;
          const stomp = Math.abs(Math.sin(u * Math.PI * 4)) * env;
          py += 0.18 * stomp * inten;
          px += Math.sin(u * Math.PI * 6) * 0.12 * env * inten;
          ry += fl * 0.34 * inten;
          rz += Math.sin(u * Math.PI * 6) * 0.20 * env * inten;
        } else if (juiceKind === 'dream_cower') {
          rx += 0.24 * env * inten;
          pz += 0.16 * env * inten;
          py += 0.18 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.14 * env * inten;
        } else if (juiceKind === 'web_spit') {
          const beat4 = Math.sin(u * Math.PI * 8) * env;
          const pulse4 = Math.abs(Math.sin(u * Math.PI * 4)) * env;
          pz += 0.14 * pulse4 * inten;
          rx += 0.12 * beat4 * inten;
          sy *= 1 - 0.08 * beat4;
        } else if (juiceKind === 'kiss_blow') {
          const sw = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
          py += 0.22 * sw * inten;
          pz += 0.22 * sw * inten;
          rx += 0.20 * sw * inten;
          rz += (u < 0.38 ? -0.14 : 0.18) * env * inten;
        } else if (juiceKind === 'shadow_clone') {
          const s = Math.sin(u * Math.PI * 6);
          const dart = Math.sign(s) * Math.pow(Math.abs(s), 0.55) * env;
          px += dart * 0.48 * inten;
          rz -= dart * 0.34 * inten;
          ry += dart * 0.24 * inten;
          py += Math.abs(dart) * 0.10 * inten;
          sx *= 1 - 0.14 * env;
          sz *= 1 + 0.14 * env;
        } else if (juiceKind === 'dig_drill') {
          if (u < 0.68) {
            const d = Math.sin((u / 0.68) * Math.PI);
            rx += 0.75 * d * inten;
            ry += (u / 0.68) * Math.PI * 8;
            py -= 0.24 * d * inten;
          } else {
            const pop = Math.sin(((u - 0.68) / 0.32) * Math.PI);
            py += 0.28 * pop * inten;
            rx -= 0.28 * pop * inten;
          }
        } else if (juiceKind === 'warp_stretch') {
          if (juiceOpts.juke) {
            const jk = Math.sin(u * Math.PI * 6) * env;
            px += jk * 0.42 * inten;
            rz -= jk * 0.24 * inten;
            sx *= 1 - 0.12 * env;
            sz *= 1 + 0.12 * env;
          } else if (juiceOpts.morph) {
            const mp = Math.sin(u * Math.PI * 6) * env;
            const baseSc = juiceOpts.shrink ? 1 - 0.28 * env : 1.0;
            sx *= baseSc * (1 + 0.26 * mp);
            sy *= baseSc * (1 - 0.20 * mp);
            sz *= baseSc * (1 + 0.26 * mp);
            ry += u * Math.PI * 2;
          } else {
            sy *= 1 + 0.55 * env * inten;
            sx *= Math.max(0.45, 1 - 0.42 * env * inten);
            sz *= Math.max(0.45, 1 - 0.42 * env * inten);
            py += 0.28 * env * inten;
            ry += u * Math.PI * 2;
          }
        } else if (juiceKind === 'hit_trip') {
          py += 0.24 * env * inten;
          pz -= 0.34 * env * inten;
          rx -= 0.72 * env * inten;
          rz += 0.48 * env * inten;
        } else if (juiceKind === 'hit_daze') {
          const wob = Math.sin(u * Math.PI * 3) * env;
          const tilt = Math.cos(u * Math.PI * 3) * env;
          ry += wob * 0.38 * inten;
          rz += tilt * 0.24 * inten;
          px += wob * 0.14 * inten;
        } else if (juiceKind === 'hit_crush') {
          sy *= Math.max(0.48, 1 - 0.44 * env * inten);
          sx *= 1 + 0.36 * env * inten;
          sz *= 1 + 0.36 * env * inten;
          py -= 0.04 * env;
        } else if (juiceKind === 'hit_bind') {
          const wig = Math.sin(u * Math.PI * 14) * env;
          sx *= 1 - 0.20 * env * inten;
          sz *= 1 - 0.20 * env * inten;
          sy *= 1 + 0.12 * env * inten;
          px += wig * 0.06 * inten;
          rz += Math.sin(u * Math.PI * 12) * 0.14 * env * inten;
        } else if (juiceKind === 'drain_siphon') {
          const pulse = Math.sin(u * Math.PI * 6) * env;
          pz += 0.18 * env * inten;
          rx += 0.14 * env * inten;
          py += 0.10 * env * inten;
          sy *= 1 + 0.10 * pulse;
        } else if (juiceKind === 'seismic_toss') {
          if (u < 0.28) {
            const w = Math.sin((u / 0.28) * Math.PI);
            pz += 0.40 * w * inten;
            sy *= 1 - 0.14 * w;
          } else if (u < 0.74) {
            const p = (u - 0.28) / 0.46;
            const arc = Math.sin(p * Math.PI);
            py += 0.44 * arc * inten;
            ry += p * Math.PI * 2;
          } else {
            const slam = Math.sin(((u - 0.74) / 0.26) * Math.PI);
            rx += 0.26 * slam * inten;
            sy *= 1 - 0.12 * slam;
          }
        } else if (juiceKind === 'hit_heavy') {
          pz -= 0.62 * env * inten;
          rx -= 0.40 * env * inten;
          py += 0.16 * env * inten;
          px += Math.sin(u * Math.PI * 5) * 0.16 * (1 - u) * inten;
          sy *= 1 - 0.24 * env * inten;
          sx *= 1 + 0.18 * env * inten;
          sz *= 1 + 0.18 * env * inten;
        } else if (juiceKind === 'hit_shock') {
          const decay = 1 - u;
          px += Math.sin(u * Math.PI * 22) * 0.10 * decay * inten;
          rz += Math.sin(u * Math.PI * 24) * 0.16 * decay * inten;
          pz -= 0.24 * env * inten;
          sy *= 1 + 0.08 * Math.sin(u * Math.PI * 16) * decay;
        } else if (juiceKind === 'hit_psychic') {
          py += 0.26 * env * inten;
          pz -= 0.28 * env * inten;
          rz += Math.sin(u * Math.PI * 3) * 0.24 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.28 * env * inten;
        } else if (juiceKind === 'hit_freeze') {
          const decay = 1 - u;
          rx -= 0.16 * env * inten;
          pz -= 0.20 * env * inten;
          px += Math.sin(u * Math.PI * 26) * 0.045 * decay * inten;
          sy *= 1 - 0.05 * env;
        } else if (juiceKind === 'hit_flinch') {
          pz -= 0.22 * env * inten;
          ry += 0.26 * env * inten;
          rx += 0.12 * env * inten;
          sy *= 1 - 0.16 * env * inten;
          sx *= 1 + 0.08 * env * inten;
          sz *= 1 + 0.08 * env * inten;
        } else if (juiceKind === 'beam_recoil_blast') {
          if (u < 0.20) {
            const brace = Math.sin((u / 0.20) * Math.PI);
            pz += 0.18 * brace * inten;
            sy *= 1 - 0.16 * brace;
            sx *= 1 + 0.12 * brace;
            sz *= 1 + 0.12 * brace;
          } else {
            const rec = phaseHold(u, 0.20, 1.0);
            pz -= 0.44 * rec * inten;
            rx -= 0.26 * rec * inten;
            py += 0.12 * rec;
            px += Math.sin(u * Math.PI * 24) * 0.04 * rec * inten;
            sx *= 1 + 0.14 * rec;
            sy *= 1 - 0.12 * rec;
            sz *= 1 - 0.10 * rec;
          }
        } else if (juiceKind === 'breath_sweep') {
          if (u < 0.20) {
            const inh = Math.sin((u / 0.20) * Math.PI);
            pz -= 0.18 * inh * inten;
            rx -= 0.18 * inh * inten;
            sx *= 1 + 0.14 * inh;
            sy *= 1 + 0.10 * inh;
            sz *= 1 + 0.14 * inh;
          } else {
            const p = (u - 0.20) / 0.80;
            const exh = phaseHold(u, 0.20, 1.0);
            const sweep = Math.sin(p * Math.PI * 2 - Math.PI * 0.5) * exh;
            pz += 0.30 * exh * inten;
            rx += 0.24 * exh * inten;
            ry += sweep * 0.46 * inten;
            rz -= sweep * 0.14 * inten;
          }
        } else if (juiceKind === 'electric_surge') {
          if (u < 0.40) {
            const ch = Math.sin((u / 0.40) * Math.PI * 0.85);
            sy *= 1 - 0.18 * ch * inten;
            sx *= 1 + 0.12 * ch * inten;
            sz *= 1 + 0.12 * ch * inten;
            px += Math.sin(u * Math.PI * 30) * 0.04 * ch * inten;
            py -= 0.04 * ch;
          } else {
            const rel = phaseHold(u, 0.40, 1.0);
            pz += 0.34 * rel * inten;
            py += 0.16 * rel * inten;
            rx -= 0.12 * rel * inten;
            px += Math.sin(u * Math.PI * 28) * 0.055 * rel * inten;
            sy *= 1 + 0.16 * rel * inten;
            sx *= 1 - 0.07 * rel;
            sz *= 1 - 0.07 * rel;
          }
        } else if (juiceKind === 'thunder_summon') {
          if (u < 0.62) {
            const rise = phaseHold(u, 0.0, 0.62);
            py += 0.46 * rise * inten;
            rx -= 0.30 * rise * inten;
            sy *= 1 + 0.14 * rise * inten;
            sx *= 1 - 0.06 * rise;
            sz *= 1 - 0.06 * rise;
          } else {
            const p = (u - 0.62) / 0.38;
            const slam = phaseHold(u, 0.62, 1.0);
            py += 0.10 * (1 - p) * inten;
            pz += 0.26 * slam * inten;
            rx += 0.28 * slam * inten;
            sy *= 1 - 0.22 * slam * inten;
            sx *= 1 + 0.14 * slam * inten;
            sz *= 1 + 0.14 * slam * inten;
          }
        } else if (juiceKind === 'whip_snap') {
          const hits = Math.max(1, Math.min(4, Number(juiceOpts.hits) || 2));
          const snap = Math.sin(u * Math.PI * hits * 2) * env;
          pz += 0.40 * env * inten;
          ry += snap * 0.56 * inten;
          rz -= snap * 0.22 * inten;
          rx += 0.18 * env * inten;
          px += snap * 0.14 * inten;
        } else if (juiceKind === 'coil_constrict') {
          const sq = Math.sin(u * Math.PI * 6) * env;
          sy *= 1 - (0.18 * env + 0.08 * sq) * inten;
          sx *= 1 + (0.12 * env - 0.06 * sq) * inten;
          sz *= 1 + (0.12 * env - 0.06 * sq) * inten;
          pz += 0.22 * env * inten;
          ry += Math.sin(u * Math.PI * 4) * 0.24 * env * inten;
        } else if (juiceKind === 'pincer_clamp') {
          const hits = Math.max(1, Math.min(3, Number(juiceOpts.hits) || 1));
          const c = (u * hits) % 1;
          const open = c < 0.42 ? Math.sin((c / 0.42) * Math.PI) : 0;
          const clamp = c >= 0.42 ? Math.sin(((c - 0.42) / 0.58) * Math.PI) : 0;
          pz += (-0.14 * open + 0.46 * clamp) * inten;
          rx += (-0.12 * open + 0.24 * clamp) * inten;
          sx *= 1 + (0.14 * open - 0.14 * clamp) * inten;
          sz *= 1 + 0.12 * clamp * inten;
        } else if (juiceKind === 'uppercut_drive') {
          if (u < 0.26) {
            const coil = Math.sin((u / 0.26) * Math.PI);
            py -= 0.08 * coil * inten;
            pz -= 0.22 * coil * inten;
            ry -= 0.72 * coil * inten;
            sy *= 1 - 0.24 * coil * inten;
            sx *= 1 + 0.14 * coil;
            sz *= 1 + 0.14 * coil;
          } else {
            const drive = phaseHold(u, 0.26, 1.0);
            py += 0.58 * drive * inten;
            pz += 0.72 * drive * inten;
            ry += 0.88 * drive * inten;
            rx -= 0.22 * drive * inten;
            sy *= 1 + 0.26 * drive * inten;
            sx *= 1 - 0.11 * drive;
            sz *= 1 - 0.11 * drive;
          }
        } else if (juiceKind === 'chop_cleave') {
          if (u < 0.46) {
            const lift = Math.sin(Math.min(1, u / 0.34) * Math.PI * 0.5);
            py += 0.16 * lift * inten;
            rx -= 0.16 * lift * inten;
            sy *= 1 + 0.12 * lift * inten;
          } else {
            const cleave = Math.sin(((u - 0.46) / 0.54) * Math.PI);
            pz += 0.46 * cleave * inten;
            rx += 0.36 * cleave * inten;
            ry += 0.22 * cleave * inten;
            sy *= 1 - 0.16 * cleave * inten;
            sx *= 1 + 0.09 * cleave;
            sz *= 1 + 0.09 * cleave;
          }
        } else if (juiceKind === 'slap_combo') {
          const hits = Math.max(2, Math.min(5, Number(juiceOpts.hits) || 3));
          const sw = Math.sin(u * Math.PI * hits * 2) * env;
          const snap = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
          pz += 0.38 * env * inten;
          ry += snap * 0.42 * inten;
          px += snap * 0.12 * inten;
          rz -= snap * 0.15 * inten;
          rx += 0.14 * env * inten;
        } else if (juiceKind === 'horn_skew') {
          if (u < 0.20) {
            const cock = Math.sin((u / 0.20) * Math.PI);
            pz -= 0.22 * cock * inten;
            sy *= 1 - 0.14 * cock;
          } else {
            const p = (u - 0.20) / 0.80;
            const thrust = phaseHold(u, 0.20, 1.0);
            pz += 0.78 * thrust * inten;
            rx += 0.40 * thrust * inten;
            rz += (juiceOpts.drill ? p * Math.PI * 6 : Math.sin(p * Math.PI * 2) * 0.50 * thrust) * inten;
            sz *= 1 + 0.16 * thrust;
          }
        } else if (juiceKind === 'dive_tuck') {
          if (u < 0.30) {
            const flare = Math.sin((u / 0.30) * Math.PI);
            py += 0.34 * flare * inten;
            rx -= 0.24 * flare * inten;
          } else {
            const p = (u - 0.30) / 0.70;
            const dive = Math.sin(p * Math.PI);
            pz += 0.74 * dive * inten;
            py += 0.22 * (1 - p) * inten;
            rx += 0.56 * dive * inten;
            sz *= 1 + 0.16 * dive;
            sx *= 1 - 0.10 * dive;
            sy *= 1 - 0.10 * dive;
          }
        } else if (juiceKind === 'boulder_heave') {
          if (u < 0.34) {
            const reach = Math.sin((u / 0.34) * Math.PI * 0.85);
            sy *= 1 - 0.22 * reach * inten;
            sx *= 1 + 0.14 * reach;
            sz *= 1 + 0.14 * reach;
            rx += 0.28 * reach * inten;
          } else if (u < 0.62) {
            const lift = Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.85);
            py += 0.12 * lift * inten;
            rx -= 0.18 * lift * inten;
            px += Math.sin(u * Math.PI * 28) * 0.03 * lift;
            sy *= 1 + 0.12 * lift * inten;
          } else {
            const heave = Math.sin(((u - 0.62) / 0.38) * Math.PI);
            pz += 0.44 * heave * inten;
            rx += 0.28 * heave * inten;
            py += 0.08 * heave;
          }
        } else if (juiceKind === 'bone_boomerang') {
          if (u < 0.36) {
            const wind = Math.sin((u / 0.36) * Math.PI);
            ry -= 0.62 * wind * inten;
            pz -= 0.14 * wind * inten;
            rz += 0.14 * wind;
          } else {
            const p = (u - 0.36) / 0.64;
            const snap = Math.sin(p * Math.PI);
            const smoothP = p * p * (3 - 2 * p);
            ry += Math.PI * 2 * smoothP * inten;
            pz += 0.32 * snap * inten;
            rx += 0.16 * snap * inten;
          }
        } else if (juiceKind === 'claw_x_slash') {
          const hits = Math.max(1, Math.min(4, Number(juiceOpts.hits) || 1));
          const c = (u * hits) % 1;
          const cross = c < 0.30 ? Math.sin((c / 0.30) * Math.PI) : 0;
          const rip = phaseHold(c, 0.30, 1.0);
          pz += (-0.16 * cross + 0.58 * rip) * inten;
          sx *= 1 + (-0.14 * cross + 0.18 * rip) * inten;
          rx += (0.14 * cross + 0.20 * rip) * inten;
          ry += Math.sin(u * Math.PI * hits * 2) * 0.34 * env * inten;
        } else if (juiceKind === 'bubble_puff') {
          if (u < 0.30) {
            const puff = Math.sin((u / 0.30) * Math.PI);
            sx *= 1 + 0.34 * puff * inten;
            sz *= 1 + 0.34 * puff * inten;
            sy *= 1 + 0.14 * puff;
            pz -= 0.14 * puff * inten;
          } else {
            const p = (u - 0.30) / 0.70;
            const spit = Math.abs(Math.sin(p * Math.PI * 3));
            const bob = Math.sin(p * Math.PI * 6);
            pz += 0.32 * spit * inten;
            rx += 0.24 * bob * inten;
            sx *= 1 + 0.14 * spit;
            sz *= 1 + 0.14 * spit;
            py += 0.09 * spit;
          }
        } else if (juiceKind === 'sludge_heave') {
          const hunch = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
          const retch = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
          const wob = Math.sin(u * Math.PI * 8) * env;
          sy *= 1 - 0.20 * hunch * inten + 0.06 * wob;
          sx *= 1 + 0.16 * hunch * inten;
          sz *= 1 + 0.16 * hunch * inten;
          pz += (-0.12 * hunch + 0.30 * retch) * inten;
          rx += (0.18 * hunch + 0.28 * retch) * inten;
          rz += wob * 0.16 * inten;
        } else if (juiceKind === 'spore_shake') {
          const sh = Math.sin(u * Math.PI * 10) * env;
          const hop = Math.abs(Math.sin(u * Math.PI * 3)) * env;
          py += 0.30 * hop * inten;
          rz += sh * 0.30 * inten;
          ry += sh * 0.28 * inten;
          px += sh * 0.10 * inten;
          sy *= 1 + 0.14 * (hop - 0.3);
        } else if (juiceKind === 'petal_pirouette') {
          const bob = Math.abs(Math.sin(u * Math.PI * 3)) * env;
          ry += Math.PI * 2 * u * inten;
          py += (0.36 * env + 0.10 * bob) * inten;
          rz += 0.26 * env * inten;
          rx += Math.sin(u * Math.PI * 2) * 0.16 * env;
        } else if (juiceKind === 'psychic_pulse') {
          const gather = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
          const push = phaseHold(u, 0.34, 1.0);
          py += 0.44 * env * inten;
          rx += (-0.22 * gather + 0.24 * push) * inten;
          pz += 0.36 * push * inten;
          sy *= 1 + (0.12 * gather + 0.10 * push) * inten;
          sx *= 1 + 0.10 * push;
          sz *= 1 + 0.10 * push;
        } else if (juiceKind === 'shadow_loom') {
          const sway = Math.sin(u * Math.PI * 3) * env;
          sy *= 1 + 0.24 * env * inten;
          sx *= 1 - 0.10 * env;
          sz *= 1 - 0.10 * env;
          py += 0.44 * env * inten;
          rz += sway * 0.22 * inten;
          ry += sway * 0.28 * inten;
          rx += 0.12 * env;
        } else if (juiceKind === 'dragon_roar') {
          if (u < 0.30) {
            const rear = Math.sin((u / 0.30) * Math.PI);
            rx -= 0.22 * rear * inten;
            pz -= 0.14 * rear * inten;
            py += 0.10 * rear;
          } else {
            const roar = Math.sin(((u - 0.30) / 0.70) * Math.PI);
            const tremor = Math.sin(u * Math.PI * 26) * 0.04 * roar;
            rx += 0.24 * roar * inten;
            pz += 0.30 * roar * inten;
            px += tremor * inten;
            sx *= 1 + 0.12 * roar;
            sy *= 1 + 0.10 * roar;
            sz *= 1 + 0.12 * roar;
          }
        } else if (juiceKind === 'shell_fortress') {
          sy *= 1 - 0.28 * env * inten;
          sx *= 1 + 0.16 * env * inten;
          sz *= 1 + 0.16 * env * inten;
          py -= 0.04 * env;
          ry += (juiceOpts.tuck ? u * Math.PI * 4 : Math.sin(u * Math.PI * 2) * 0.25) * env;
        } else if (juiceKind === 'heal_bloom') {
          const pulse = Math.sin(u * Math.PI * 4) * env;
          py += (0.22 * env + 0.05 * pulse) * inten;
          sx *= 1 + (0.08 * env + 0.06 * pulse) * inten;
          sy *= 1 + (0.12 * env + 0.06 * pulse) * inten;
          sz *= 1 + (0.08 * env + 0.06 * pulse) * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.16 * env;
        } else if (juiceKind === 'taunt_pose') {
          const sway = Math.sin(u * Math.PI * 4) * env;
          rx += 0.22 * env * inten;
          pz += 0.20 * env * inten;
          ry += sway * 0.42 * inten;
          rz += sway * 0.32 * inten;
          py += Math.abs(sway) * 0.12 * inten;
        } else if (juiceKind === 'hit_burn_flail') {
          const fl = Math.sin(u * Math.PI * 10) * env;
          const hop = Math.abs(Math.sin(u * Math.PI * 4)) * env;
          py += 0.24 * hop * inten;
          pz -= 0.26 * env * inten;
          px += fl * 0.14 * inten;
          ry += fl * 0.30 * inten;
          rz += fl * 0.20 * inten;
        } else if (juiceKind === 'hit_splash_stagger') {
          if (u < 0.45) {
            const push = Math.sin((u / 0.45) * Math.PI);
            pz -= 0.48 * push * inten;
            rx -= 0.30 * push * inten;
            sy *= 1 - 0.16 * push;
            sx *= 1 + 0.12 * push;
            sz *= 1 + 0.12 * push;
          } else {
            const sh = Math.sin(((u - 0.45) / 0.55) * Math.PI * 6) * (1 - u);
            pz -= 0.18 * (1 - u) * inten;
            rz += sh * 0.28 * inten;
            ry += sh * 0.26 * inten;
          }
        } else if (juiceKind === 'hit_gust_blown') {
          const flut = Math.sin(u * Math.PI * 14) * env;
          pz -= 0.52 * env * inten;
          rx -= 0.42 * env * inten;
          py += 0.10 * env * inten;
          px += flut * 0.07 * inten;
          rz += flut * 0.10 * inten;
        } else if (juiceKind === 'hit_poison_hunch') {
          const shud = Math.sin(u * Math.PI * 16) * env;
          sy *= 1 - 0.16 * env * inten;
          sx *= 1 + 0.10 * env;
          sz *= 1 + 0.10 * env;
          rx += 0.18 * env * inten;
          px += shud * 0.05 * inten;
          rz += shud * 0.12 * inten;
          pz -= 0.18 * env * inten;
        } else if (juiceKind === 'hit_sleep_nod') {
          const sway = Math.sin(u * Math.PI * 3) * env;
          rx += 0.14 * env * inten;
          rz += sway * 0.24 * inten;
          ry += sway * 0.18 * inten;
          py -= 0.04 * env * inten;
          sy *= 1 - 0.10 * env * inten;
          sx *= 1 + 0.07 * env;
          sz *= 1 + 0.07 * env;
        } else if (juiceKind === 'hit_drain_wilt') {
          const trem = Math.sin(u * Math.PI * 18) * env;
          sy *= Math.max(0.72, 1 - 0.22 * env * inten);
          sx *= 1 + 0.08 * env;
          sz *= 1 + 0.08 * env;
          py -= 0.05 * env * inten;
          rx += 0.16 * env * inten;
          px += trem * 0.03 * inten;
        } else if (juiceKind === 'hit_slash_reel') {
          pz -= 0.38 * env * inten;
          px -= 0.18 * env * inten;
          rx -= 0.22 * env * inten;
          ry += 0.46 * env * inten;
          rz -= 0.32 * env * inten;
          py += 0.08 * env;
        } else if (juiceKind === 'hit_launch_up') {
          if (u < 0.72) {
            const p = u / 0.72;
            const arc = Math.sin(p * Math.PI);
            py += 0.58 * arc * inten;
            pz -= 0.44 * arc * inten;
            rx -= Math.PI * 1.35 * p * inten;
            rz += Math.sin(p * Math.PI * 2) * 0.24 * arc;
          } else {
            const p = (u - 0.72) / 0.28;
            const land = Math.sin(p * Math.PI);
            pz -= 0.14 * (1 - p) * inten;
            sy *= 1 - 0.22 * land * inten;
            sx *= 1 + 0.14 * land;
            sz *= 1 + 0.14 * land;
          }
        } else if (juiceKind === 'hit_cower_glare') {
          const shuf = Math.sin(u * Math.PI * 6) * env;
          pz -= 0.28 * env * inten;
          px += shuf * 0.10 * inten;
          sy *= 1 - 0.18 * env * inten;
          sx *= 1 + 0.10 * env;
          sz *= 1 + 0.10 * env;
          rx += 0.14 * env;
        } else if (juiceKind === 'hit_bite_recoil') {
          const jerk = Math.sin(u * Math.PI * 4) * env;
          pz -= 0.32 * env * inten;
          px += (0.24 * env + jerk * 0.12) * inten;
          rz += (0.34 * env - jerk * 0.16) * inten;
          ry -= 0.36 * env * inten;
          py += 0.14 * env * inten;
        } else if (juiceKind === 'hit_pierce_jolt') {
          const jolt = Math.pow(Math.abs(Math.sin(u * Math.PI * 3)), 0.5) * env;
          pz -= 0.36 * jolt * inten;
          rx -= 0.28 * jolt * inten;
          py += 0.08 * jolt * inten;
          sy *= 1 - 0.14 * jolt;
          sx *= 1 + 0.08 * jolt;
          sz *= 1 + 0.08 * jolt;
        } else if (juiceKind === 'hit_confuse_spin') {
          const wob = Math.sin(u * Math.PI * 4) * env;
          const tilt = Math.cos(u * Math.PI * 3) * env;
          const turn = Math.sin(u * Math.PI) * 1.15 * inten;
          ry += turn + wob * 0.25 * inten;
          rz += tilt * 0.28 * inten;
          px += wob * 0.18 * inten;
          pz -= 0.18 * env * inten;
          py += Math.abs(wob) * 0.08 * inten;
        }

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
