/**
 * Zero-stall GPU warm-up helpers:
 * - Deduplicates shader precompilation targets by actual WebGL shader permutation
 *   (not `material.uuid`).
 * - Compiles in small time-budgeted batches via `renderer.compileAsync(obj, camera, scene)`
 *   (falling back to `renderer.compile(obj, camera, scene)` if unavailable).
 * - Uploads unique textures in time-budgeted batches via `renderer.initTexture(tex)`.
 * - Yields only when a batch actually exceeds its ms budget using a background-tab-safe frame yield.
 *
 * Pure Three.js / browser-safe (no Node-only imports).
 */

const STD_TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'emissiveMap',
  'normalMap',
  'aoMap',
  'lightMap',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'displacementMap',
  'envMap',
];

const _compiledByRenderer = new WeakMap();
const _uploadedByRenderer = new WeakMap();

function getRendererCompiledSet(renderer) {
  let set = _compiledByRenderer.get(renderer);
  if (!set) {
    set = new Set();
    _compiledByRenderer.set(renderer, set);
  }
  return set;
}

function getRendererUploadedSet(renderer) {
  let set = _uploadedByRenderer.get(renderer);
  if (!set) {
    set = new WeakSet();
    _uploadedByRenderer.set(renderer, set);
  }
  return set;
}

function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/**
 * Compute a canonical key representing the WebGL shader program permutation
 * required to render `(obj, mat)`. Two meshes with identical keys share the
 * same compiled GLSL program even when they use distinct `material.uuid`s.
 *
 * @param {any} obj
 * @param {any} mat
 * @returns {string}
 */
export function getShaderPermutationKey(obj, mat) {
  if (!mat) return '';
  const type = mat.type || mat.constructor?.name || 'Unknown';
  const cacheKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
  const base = [
    type,
    mat.vertexColors ? 1 : 0,
    mat.flatShading ? 1 : 0,
    mat.map ? 1 : 0,
    mat.alphaMap ? 1 : 0,
    mat.emissiveMap ? 1 : 0,
    mat.normalMap ? 1 : 0,
    mat.aoMap ? 1 : 0,
    mat.lightMap ? 1 : 0,
    mat.bumpMap ? 1 : 0,
    mat.roughnessMap ? 1 : 0,
    mat.metalnessMap ? 1 : 0,
    mat.envMap ? 1 : 0,
    mat.transparent ? 1 : 0,
    (mat.alphaTest || 0) > 0 ? 1 : 0,
    mat.side ?? 0,
    mat.fog === false ? 0 : 1,
    mat.toneMapped === false ? 0 : 1,
    mat.blending ?? 1,
    obj?.isSkinnedMesh ? 1 : 0,
    obj?.isInstancedMesh ? 1 : 0,
    obj?.receiveShadow ? 1 : 0,
    obj?.isPoints ? 1 : 0,
    obj?.isLine ? 1 : 0,
    cacheKey,
  ].join('|');

  if (mat.isShaderMaterial || type === 'ShaderMaterial' || type === 'RawShaderMaterial') {
    const defKeys = mat.defines ? Object.keys(mat.defines).sort().map((k) => `${k}:${mat.defines[k]}`).join(',') : '';
    const vHash = mat.vertexShader ? fnv1a(mat.vertexShader) : '0';
    const fHash = mat.fragmentShader ? fnv1a(mat.fragmentShader) : '0';
    return `${base}|sh:${vHash}:${fHash}|def:${defKeys}`;
  }

  return base;
}

/**
 * Collect one representative Object3D per unique uncompiled WebGL shader permutation.
 *
 * @param {any} root
 * @param {Set<string> | null} [compiledKeys]
 * @returns {{ targets: Array<{ obj: any, key: string }>, keys: string[], skippedCount: number }}
 */
export function collectUniqueShaderTargets(root, compiledKeys = null) {
  const seen = new Set();
  const targets = [];
  const keys = [];
  let skippedCount = 0;

  if (!root || typeof root.traverse !== 'function') {
    return { targets, keys, skippedCount };
  }

  root.traverse((obj) => {
    if (!obj?.isMesh && !obj?.isPoints && !obj?.isLine && !obj?.isSprite) return;
    if (!obj.geometry?.attributes?.position && !obj.isSprite) return;
    const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let hasNewPerm = false;
    for (let i = 0; i < rawMats.length; i++) {
      const mat = rawMats[i];
      if (!mat) continue;
      const key = getShaderPermutationKey(obj, mat);
      if (!key) continue;
      if (compiledKeys?.has(key) || seen.has(key)) {
        skippedCount++;
        continue;
      }
      seen.add(key);
      keys.push(key);
      hasNewPerm = true;
    }
    if (hasNewPerm) {
      targets.push({ obj, key: keys[keys.length - 1] });
    }
  });

  return { targets, keys, skippedCount };
}

/**
 * Collect unique textures referenced by materials under `root` that have not yet been uploaded.
 *
 * @param {any} root
 * @param {WeakSet<object> | null} [uploadedSet]
 * @returns {any[]}
 */
export function collectUnuploadedTextures(root, uploadedSet = null) {
  const out = [];
  const seen = new Set();

  if (!root || typeof root.traverse !== 'function') return out;

  const visitTex = (tex) => {
    if (!tex || !tex.isTexture || seen.has(tex)) return;
    if (uploadedSet?.has(tex)) return;
    seen.add(tex);
    out.push(tex);
  };

  root.traverse((obj) => {
    const rawMats = Array.isArray(obj?.material) ? obj.material : [obj?.material];
    for (let i = 0; i < rawMats.length; i++) {
      const mat = rawMats[i];
      if (!mat) continue;
      for (let s = 0; s < STD_TEXTURE_SLOTS.length; s++) {
        const tex = mat[STD_TEXTURE_SLOTS[s]];
        if (tex) visitTex(tex);
      }
      if (mat.uniforms && typeof mat.uniforms === 'object') {
        const uKeys = Object.keys(mat.uniforms);
        for (let k = 0; k < uKeys.length; k++) {
          const val = mat.uniforms[uKeys[k]]?.value;
          if (val && val.isTexture) visitTex(val);
        }
      }
    }
  });

  return out;
}

/**
 * Background-tab-safe frame yield: avoids stalling when `document.hidden` is true
 * (browsers throttle or suspend rAF in hidden tabs).
 *
 * @returns {Promise<void>}
 */
export function yieldFrame() {
  return new Promise((resolve) => {
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (!hidden && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Time-slice texture uploads and deduplicated async shader precompilation for `targetRoot`.
 * Yields only when a batch actually exceeds its ms budget.
 *
 * @param {any} renderer
 * @param {any} scene
 * @param {any} camera
 * @param {any} [targetRoot]
 * @param {{
 *   compileBudgetMs?: number,
 *   textureBudgetMs?: number,
 *   compiledKeys?: Set<string> | null,
 *   uploadedTextures?: WeakSet<object> | null,
 *   now?: () => number,
 *   yieldFn?: () => Promise<void>,
 * }} [opts]
 * @returns {Promise<{ compiledCount: number, skippedCount: number, texturesUploaded: number, yields: number }>}
 */
export async function warmupSceneGpu(renderer, scene, camera, targetRoot = scene, opts = {}) {
  const result = { compiledCount: 0, skippedCount: 0, texturesUploaded: 0, yields: 0 };
  if (!renderer || !scene || !camera || !targetRoot) return result;

  const compileBudgetMs = opts.compileBudgetMs ?? 8;
  const textureBudgetMs = opts.textureBudgetMs ?? 6;
  const compiledKeys = opts.compiledKeys || getRendererCompiledSet(renderer);
  const uploadedTextures = opts.uploadedTextures || getRendererUploadedSet(renderer);
  const now = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const yieldFn = opts.yieldFn || yieldFrame;

  // Step A: time-sliced texture uploads (only when renderer exposes initTexture)
  if (typeof renderer.initTexture === 'function') {
    const pendingTextures = collectUnuploadedTextures(targetRoot, uploadedTextures);
    let sliceStart = now();
    for (let i = 0; i < pendingTextures.length; i++) {
      const tex = pendingTextures[i];
      try {
        renderer.initTexture(tex);
        uploadedTextures.add(tex);
        result.texturesUploaded++;
      } catch {
        // Ignore transient invalid textures; renderer will upload on draw if needed.
      }
      if (i + 1 < pendingTextures.length && now() - sliceStart >= textureBudgetMs) {
        await yieldFn();
        result.yields++;
        sliceStart = now();
      }
    }
  }

  // Step B: deduplicated async shader compilation
  const { targets, keys, skippedCount } = collectUniqueShaderTargets(targetRoot, compiledKeys);
  result.skippedCount = skippedCount;

  const useCompileAsync = typeof renderer.compileAsync === 'function';
  let sliceStart = now();

  for (let i = 0; i < targets.length; i++) {
    const { obj } = targets[i];
    try {
      if (useCompileAsync) {
        await renderer.compileAsync(obj, camera, scene);
      } else if (typeof renderer.compile === 'function') {
        renderer.compile(obj, camera, scene);
      }
      result.compiledCount++;
    } catch {
      // Non-fatal warm-up error; keep game loading cleanly.
    }
    if (i + 1 < targets.length && now() - sliceStart >= compileBudgetMs) {
      await yieldFn();
      result.yields++;
      sliceStart = now();
    }
  }

  for (let i = 0; i < keys.length; i++) {
    compiledKeys.add(keys[i]);
  }

  return result;
}
