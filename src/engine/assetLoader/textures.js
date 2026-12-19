/**
 * Asset loader: texture quality + cross-model texture de-duplication (shared canonical textures,
 * reference counted). Split out of ../assetLoader.js; behaviour unchanged.
 */
import * as THREE from 'three';

const sharedTextureCache = new Map();
const _imageUrlCache = new WeakMap();
let _texHashCanvas = null;
let _texHashCtx = null;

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

export {
  applyTextureQuality,
  computeEmbeddedTextureKeys,
  deduplicateModelTextures,
  releaseCanonicalTextures,
  retainCanonicalTextures,
  TEXTURE_SLOTS,
};
