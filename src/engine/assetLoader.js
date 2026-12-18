import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();

const MAX_CREATURE_CACHE = 32;
const sharedTextureCache = new Map();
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

function fingerprintTexture(tex) {
  if (typeof document === 'undefined' || !tex || !tex.isTexture || !tex.image) {
    return null;
  }
  const img = tex.image;
  const w = img.naturalWidth || img.videoWidth || img.width || 0;
  const hDim = img.naturalHeight || img.videoHeight || img.height || 0;
  if (w <= 0 || hDim <= 0) return null;

  if (!_texHashCanvas) {
    _texHashCanvas = document.createElement('canvas');
    _texHashCanvas.width = 16;
    _texHashCanvas.height = 16;
    _texHashCtx =
      _texHashCanvas.getContext('2d', { willReadFrequently: true }) ||
      _texHashCanvas.getContext('2d');
  }
  if (!_texHashCtx) return null;

  let data;
  try {
    _texHashCtx.clearRect(0, 0, 16, 16);
    _texHashCtx.drawImage(img, 0, 0, 16, 16);
    data = _texHashCtx.getImageData(0, 0, 16, 16).data;
  } catch {
    return null;
  }

  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  const meta = `${w}x${hDim}|${tex.flipY ? 1 : 0}|${tex.colorSpace || ''}|${tex.wrapS}|${tex.wrapT}|${tex.repeat?.x ?? 1},${tex.repeat?.y ?? 1}|${tex.offset?.x ?? 0},${tex.offset?.y ?? 0}`;
  for (let i = 0; i < meta.length; i++) {
    hash ^= meta.charCodeAt(i) & 0xff;
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(16)}|${meta}`;
}

function deduplicateModelTextures(root) {
  if (!root) return;
  const duplicates = new Set();
  const kept = new Set();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map && mat.map.isTexture) {
        if (mat.map._sharedCanonical) {
          kept.add(mat.map);
        } else {
          const fp = fingerprintTexture(mat.map);
          if (fp) {
            const canonical = sharedTextureCache.get(fp);
            if (canonical && canonical !== mat.map) {
              const oldTex = mat.map;
              mat.map = canonical;
              mat.needsUpdate = true;
              kept.add(canonical);
              duplicates.add(oldTex);
            } else {
              if (!canonical) {
                mat.map._sharedCanonical = true;
                sharedTextureCache.set(fp, mat.map);
              }
              kept.add(mat.map);
            }
          } else {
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

  for (const dup of duplicates) {
    if (!kept.has(dup) && !dup._sharedCanonical) {
      dup.dispose();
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
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.08,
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

function resolveAssetUrl(url) {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const clean = url.replace(/^\/+/, '');
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(clean, document.baseURI).href;
  }
  const base = (import.meta.env && import.meta.env.BASE_URL) || './';
  return `${base.replace(/\/+$/, '')}/${clean}`;
}

const _skillAxis = new THREE.Vector3();
const _skillQuat = new THREE.Quaternion();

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

export function preloadModel(url) {
  if (!url) return Promise.resolve(createFallbackEntry('missing'));
  const resolved = resolveAssetUrl(url);
  if (cache.has(url)) {
    const existing = cache.get(url);
    existing.lastUsed = ++_lruClock;
    return existing.promise;
  }

  const rec = {
    url,
    promise: null,
    entry: null,
    activeInstances: 0,
    lastUsed: ++_lruClock,
    pinned: isPinnedUrl(url),
    evicted: false,
  };
  cache.set(url, rec);

  rec.promise = loader
    .loadAsync(resolved)
    .then((gltf) => {
      const root = gltf.scene || gltf.scenes[0];
      if (!root) {
        const fb = createFallbackEntry(url);
        rec.entry = fb;
        return fb;
      }
      deduplicateModelTextures(root);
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
      const fb = createFallbackEntry(url);
      rec.entry = fb;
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
              mat.map.anisotropy = 4;
            }
            if (typeof mat.roughness === 'number' && Number.isFinite(mat.roughness)) {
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

  const resetTransformToBase = () => {
    sceneClone.scale.copy(baseScale);
    sceneClone.position.copy(basePos);
    sceneClone.rotation.copy(baseRot);
    if (!mixer && cachedBones.length > 0) {
      for (const b of cachedBones) {
        if (b._baseQuat) b.quaternion.copy(b._baseQuat);
      }
    }
  };

  const JUICE_DURATIONS = {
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
    hit_heavy: 0.54,
    hit_shock: 0.48,
    hit_psychic: 0.54,
    hit_freeze: 0.52,
    hit_flinch: 0.40,
    hit_trip: 0.56,
    hit_daze: 0.64,
    hit_crush: 0.56,
    hit_bind: 0.58,
  };

  const applySkillBonePose = (kind, u, env, opts = {}) => {
    if (cachedBones.length === 0) return;
    const intenRaw = Number(opts.intensity);
    const inten = Number.isFinite(intenRaw) && intenRaw > 0 ? Math.min(1.6, intenRaw) : 1.0;

    const bBody = findBone('Body', 'Mid');
    const bHead = findBone('Head');
    const bArmL = findBone('Arm.L', 'ArmL', 'Vine.L', 'Fin.L');
    const bArmR = findBone('Arm.R', 'ArmR', 'Vine.R', 'Fin.R');
    const bWingL = findBone('Wing.L', 'WingL');
    const bWingR = findBone('Wing.R', 'WingR');
    const bLegL = findBone('Leg.L', 'LegL', 'LegFL', 'LegBL');
    const bLegR = findBone('Leg.R', 'LegR', 'LegFR', 'LegBR');
    const bTail = findBone('Tail', 'Tail1');
    const bTail2 = findBone('Tail2');
    const bCanL = findBone('Cannon.L', 'CannonL');
    const bCanR = findBone('Cannon.R', 'CannonR');
    const bEarL = findBone('Ear.L', 'EarL');
    const bEarR = findBone('Ear.R', 'EarR');

    if (kind === 'tail_whip') {
      const wag = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0, wag * 0.30, wag * 0.18);
      addBoneRot(bTail, 0, wag * 1.12, 0);
      addBoneRot(bTail2, 0, wag * 1.02, 0);
    } else if (kind === 'wing_sweep') {
      const flap = Math.sin(u * Math.PI * 3) * env * inten;
      const wL = bWingL || bArmL;
      const wR = bWingR || bArmR;
      addBoneRot(bBody, -0.18 * env + 0.26 * flap, 0, 0);
      addBoneRot(bHead, -0.18 * env, 0, 0);
      addBoneRot(wL, 0.34 * flap, 0.42 * flap, 1.00 * env + 0.54 * flap);
      addBoneRot(wR, 0.34 * flap, -0.42 * flap, -1.00 * env - 0.54 * flap);
    } else if (kind === 'head_snap' || kind === 'chomp_lunge' || kind === 'ram_charge') {
      const cock = u < 0.28 ? Math.sin((u / 0.28) * Math.PI) : 0;
      const snap = u >= 0.28 ? Math.sin(((u - 0.28) / 0.72) * Math.PI) : 0;
      const pitch = (-0.45 * cock + 0.62 * snap) * inten;
      addBoneRot(bHead, pitch, 0, 0);
      addBoneRot(bBody, (-0.14 * cock + 0.22 * snap) * inten, 0, 0);
      addBoneRot(bEarL, -0.25 * snap, 0, 0);
      addBoneRot(bEarR, -0.25 * snap, 0, 0);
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
        const cock = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
        const drive = u >= 0.30 ? Math.sin(((u - 0.30) / 0.70) * Math.PI) : 0;
        addBoneRot(bBody, 0.22 * drive * inten, (-0.34 * cock + 0.50 * drive) * inten, 0);
        addBoneRot(bArmR, (0.54 * cock - 1.22 * drive) * inten, 0, -0.26 * drive);
        addBoneRot(bArmL, 0.30 * drive, 0, 0.42 * env);
      } else {
        const jab = Math.sin(u * Math.PI * hits * 2) * env * inten;
        addBoneRot(bBody, 0.18 * env, jab * 0.34, 0);
        addBoneRot(bArmR, -0.65 * env - jab * 1.12, 0, -0.22 * env);
        addBoneRot(bArmL, -0.65 * env + jab * 1.12, 0, 0.22 * env);
      }
    } else if (kind === 'kick_strike' || kind === 'kick_spin') {
      const alt = Math.sin(u * Math.PI * 2);
      const kickL = Math.max(0, alt) * env * inten;
      const kickR = Math.max(0, -alt) * env * inten;
      addBoneRot(bBody, -0.22 * env, 0, 0);
      addBoneRot(bLegL, -1.12 * (kind === 'kick_spin' ? env * inten : kickL), 0, 0.18 * env);
      addBoneRot(bLegR, -1.12 * (kind === 'kick_spin' ? 0.35 * env : kickR), 0, -0.18 * env);
      addBoneRot(bArmL, -0.42 * env, 0, 0.54 * env);
      addBoneRot(bArmR, -0.42 * env, 0, -0.54 * env);
    } else if (kind === 'beam_brace' || kind === 'cannon_brace') {
      const inhale = u < 0.24 ? Math.sin((u / 0.24) * Math.PI) : 0;
      const fire = u >= 0.24 ? Math.sin(((u - 0.24) / 0.76) * Math.PI) : 0;
      const tremor = Math.sin(u * Math.PI * 20) * 0.07 * fire;
      addBoneRot(bBody, (-0.22 * inhale - 0.15 * fire) * inten + tremor, 0, 0);
      addBoneRot(bHead, (-0.36 * inhale + 0.12 * fire) * inten, 0, 0);
      addBoneRot(bArmL, -0.36 * fire, 0, 0.85 * env * inten);
      addBoneRot(bArmR, -0.36 * fire, 0, -0.85 * env * inten);
      addBoneRot(bWingL, 0, 0, 0.78 * env * inten);
      addBoneRot(bWingR, 0, 0, -0.78 * env * inten);
      addBoneRot(bCanL, 0.38 * fire + tremor * 1.8, 0, 0);
      addBoneRot(bCanR, 0.38 * fire + tremor * 1.8, 0, 0);
    } else if (kind === 'metronome_wag') {
      const wag = Math.sin(u * Math.PI * 6) * env * inten;
      addBoneRot(bArmR, -1.10 * env, 0, -0.40 * env + wag * 0.90);
      addBoneRot(bHead, 0.15 * Math.abs(wag), wag * 0.30, wag * 0.26);
      addBoneRot(bBody, 0, wag * 0.15, wag * 0.10);
    } else if (kind === 'sleep_rest') {
      const breath = Math.sin(u * Math.PI * 2) * 0.10;
      addBoneRot(bHead, 0.50 * env + breath, 0, 0.15 * env);
      addBoneRot(bBody, 0.12 * env + breath * 0.6, 0, 0);
      addBoneRot(bArmL, 0.30 * env, 0, -0.30 * env);
      addBoneRot(bArmR, 0.30 * env, 0, 0.30 * env);
    } else if (kind === 'fortify_tuck' || (kind === 'spin_vortex' && opts.tuck)) {
      addBoneRot(bHead, 0.38 * env * inten, 0, 0);
      addBoneRot(bBody, 0.14 * env, 0, 0);
      addBoneRot(bArmL, -0.45 * env, 0.55 * env, -0.48 * env);
      addBoneRot(bArmR, -0.45 * env, -0.55 * env, 0.48 * env);
      addBoneRot(bWingL, 0, 0, -0.55 * env);
      addBoneRot(bWingR, 0, 0, 0.55 * env);
    } else if (kind === 'psychic_levitate') {
      const sway = Math.sin(u * Math.PI * 2) * env;
      addBoneRot(bHead, -0.20 * env, sway * 0.18, 0);
      addBoneRot(bArmL, -0.75 * env, 0, 0.65 * env);
      addBoneRot(bArmR, -0.75 * env, 0, -0.65 * env);
      addBoneRot(bWingL, 0, 0, 0.42 * env);
      addBoneRot(bWingR, 0, 0, -0.42 * env);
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
        addBoneRot(bHead, -0.32 * env * inten, 0, 0);
        addBoneRot(bBody, -0.16 * env * inten, 0, 0);
        addBoneRot(bArmL, -0.95 * env * inten, 0, 0.65 * env);
        addBoneRot(bArmR, -0.95 * env * inten, 0, -0.65 * env);
        addBoneRot(bWingL, 0, 0, 0.72 * env);
        addBoneRot(bWingR, 0, 0, -0.72 * env);
      }
    } else if (kind === 'heavy_slam' || kind === 'seismic_quake' || kind === 'seismic_toss') {
      const lift = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
      const slam = u >= 0.45 ? Math.sin(((u - 0.45) / 0.55) * Math.PI) : 0;
      addBoneRot(bBody, -0.22 * lift + 0.32 * slam, 0, 0);
      addBoneRot(bArmL, -1.05 * lift + 0.45 * slam, 0, 0.40 * lift);
      addBoneRot(bArmR, -1.05 * lift + 0.45 * slam, 0, -0.40 * lift);
      addBoneRot(bHead, -0.20 * lift + 0.25 * slam, 0, 0);
    } else if (kind === 'growth_swell') {
      addBoneRot(bHead, -0.35 * env * inten, 0, 0);
      addBoneRot(bBody, -0.16 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.85 * env * inten, 0, 0.65 * env);
      addBoneRot(bArmR, -0.85 * env * inten, 0, -0.65 * env);
      addBoneRot(bWingL, 0, 0, 0.70 * env);
      addBoneRot(bWingR, 0, 0, -0.70 * env);
    } else if (kind === 'acid_melt') {
      const wob = Math.sin(u * Math.PI * 6) * env;
      addBoneRot(bHead, 0.35 * env, 0, wob * 0.22);
      addBoneRot(bBody, 0.22 * env, 0, wob * 0.16);
      addBoneRot(bArmL, 0.35 * env, 0, -0.45 * env);
      addBoneRot(bArmR, 0.35 * env, 0, 0.45 * env);
    } else if (kind === 'shell_tuck') {
      addBoneRot(bHead, 0.65 * env * inten, 0, 0);
      addBoneRot(bBody, 0.26 * env, 0, 0);
      addBoneRot(bArmL, -0.48 * env, 0.55 * env, -0.55 * env);
      addBoneRot(bArmR, -0.48 * env, -0.55 * env, 0.55 * env);
      addBoneRot(bLegL, -0.40 * env, 0, 0);
      addBoneRot(bLegR, -0.40 * env, 0, 0);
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
      addBoneRot(bHead, (-0.38 * inh + 0.48 * spit) * inten, 0, 0);
      addBoneRot(bBody, (-0.16 * inh + 0.22 * spit) * inten, 0, 0);
      addBoneRot(bArmL, 0.20 * inh - 0.30 * spit, 0, 0.35 * spit);
      addBoneRot(bArmR, 0.20 * inh - 0.30 * spit, 0, -0.35 * spit);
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
      addBoneRot(bHead, 0.08 * env, sw * 0.20, sw * 0.26);
      addBoneRot(bBody, 0, sw * 0.16, sw * 0.14);
      addBoneRot(bArmL, -0.45 * env + sw * 0.35, 0, 0.45 * env);
      addBoneRot(bArmR, -0.45 * env - sw * 0.35, 0, -0.45 * env);
      addBoneRot(bTail, 0, sw * 0.45, 0);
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

  return {
    root,
    model: sceneClone,
    mixer,
    clips: clips.map((c) => c.name),
    materials,
    isFallback: Boolean(entry.isFallback),
    play,
    triggerJuice,
    update(dt) {
      if (disposed) return;
      if (mixer) mixer.update(dt);

      const safeDt = Math.max(0, Math.min(Number(dt) || 0, 0.1));
      const hasProceduralClip =
        proceduralMotion && (activeName === 'Idle' || activeName === 'Walk' || activeName === 'Run');
      const hasJuice = juiceTimer > 0 && Boolean(juiceKind);

      if (!hasProceduralClip && !hasJuice) {
        return;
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
        const env = Math.sin(u * Math.PI);
        const intenRaw = Number(juiceOpts.intensity);
        const inten = Number.isFinite(intenRaw) && intenRaw > 0 ? Math.min(2.5, intenRaw) : 1.0;

        if (!mixer && cachedBones.length > 0) {
          for (const b of cachedBones) {
            if (b._baseQuat) b.quaternion.copy(b._baseQuat);
          }
        }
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
          py += 0.22 * env * inten;
          rx -= 0.30 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.18 * env * inten;
          sy *= 1 + 0.10 * env * inten;
          sx *= 1 - 0.04 * env * inten;
          sz *= 1 - 0.04 * env * inten;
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
          if (u < 0.48) {
            const p = u / 0.48;
            py += 0.46 * Math.sin(p * Math.PI * 0.85) * inten;
            rx -= 0.18 * Math.sin(p * Math.PI) * inten;
            pz += 0.20 * p * inten;
          } else if (u < 0.76) {
            const p = (u - 0.48) / 0.28;
            const slam = Math.sin(p * Math.PI);
            pz += (0.20 + 0.42 * slam) * inten;
            rx += 0.34 * slam * inten;
            sy *= 1 - 0.22 * slam * inten;
            sx *= 1 + 0.12 * slam * inten;
            sz *= 1 + 0.12 * slam * inten;
          } else {
            const settle = Math.sin(((u - 0.76) / 0.24) * Math.PI) * 0.3;
            py += 0.06 * settle;
          }
        } else if (juiceKind === 'seismic_quake') {
          if (u < 0.35) {
            const hop = Math.sin((u / 0.35) * Math.PI);
            py += 0.34 * hop * inten;
            sy *= 1 + 0.10 * hop;
          } else {
            const p = (u - 0.35) / 0.65;
            const stomp = Math.abs(Math.sin(p * Math.PI * 2));
            py += 0.08 * stomp * (1 - p) * inten;
            px += Math.sin(p * Math.PI * 16) * 0.07 * (1 - p) * inten;
            sy *= 1 - 0.18 * (1 - stomp) * (1 - p) * inten;
            sx *= 1 + 0.10 * (1 - stomp) * (1 - p) * inten;
            sz *= 1 + 0.10 * (1 - stomp) * (1 - p) * inten;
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
            if (u < 0.30) {
              const w = Math.sin((u / 0.30) * Math.PI);
              ry -= 0.45 * w * inten;
              pz -= 0.16 * w * inten;
            } else {
              const p = Math.sin(((u - 0.30) / 0.70) * Math.PI);
              ry += 0.55 * p * inten;
              pz += 0.65 * p * inten;
              rx += 0.22 * p * inten;
            }
          } else {
            const jab = Math.sin(u * Math.PI * hits * 2);
            pz += (0.36 + 0.18 * Math.abs(Math.sin(u * Math.PI * hits))) * env * inten;
            ry += jab * 0.38 * env * inten;
            px += jab * 0.08 * env * inten;
            rx += 0.14 * env * inten;
          }
        } else if (juiceKind === 'kick_spin') {
          const smoothU = u * u * (3 - 2 * u);
          py += 0.36 * env * inten;
          pz += 0.42 * env * inten;
          ry += Math.PI * 2 * smoothU;
          rz += 0.22 * env * inten;
        } else if (juiceKind === 'kick_strike') {
          py += 0.20 * env * inten;
          pz += 0.48 * env * inten;
          rx -= 0.14 * env * inten;
        } else if (juiceKind === 'chomp_lunge' || juiceKind === 'head_snap') {
          if (u < 0.25) {
            const w = Math.sin((u / 0.25) * Math.PI);
            rx -= 0.24 * w * inten;
            pz -= 0.14 * w * inten;
            sy *= 1 + 0.10 * w * inten;
          } else {
            const snap = Math.sin(((u - 0.25) / 0.75) * Math.PI);
            pz += 0.68 * snap * inten;
            rx += 0.36 * snap * inten;
            sy *= 1 - 0.15 * snap * inten;
            sz *= 1 + 0.12 * snap * inten;
          }
        } else if (juiceKind === 'spin_vortex') {
          if (juiceOpts.tuck) {
            sy *= 1 - 0.20 * env * inten;
            sx *= 1 + 0.10 * env * inten;
            sz *= 1 + 0.10 * env * inten;
            ry += u * Math.PI * 6;
          } else {
            py += 0.16 * env * inten;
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
          py += 0.28 * env * inten;
          ry += Math.sin(u * Math.PI * 2) * 0.22 * env * inten;
          rz += Math.sin(u * Math.PI * 2) * 0.12 * env * inten;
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
          py += 0.30 * hop3 * inten;
          rz += Math.sin(u * Math.PI * 6) * 0.42 * inten;
          rx += Math.cos(u * Math.PI * 3) * 0.24 * inten;
          sy *= 1 + 0.14 * (hop3 - 0.4);
        } else if (juiceKind === 'taunt_wiggle' || juiceKind === 'roar_shout') {
          const wig = Math.sin(u * Math.PI * 4);
          ry += wig * 0.34 * env * inten;
          rz += wig * 0.22 * env * inten;
          py += Math.abs(wig) * 0.08 * env * inten;
        } else if (juiceKind === 'tail_whip') {
          const wag = Math.sin(u * Math.PI * 4);
          ry += wag * 0.38 * env * inten;
          pz += 0.14 * env * inten;
          py += 0.06 * env;
        } else if (juiceKind === 'wing_sweep') {
          const fl = Math.sin(u * Math.PI * 3);
          py += (0.24 + 0.08 * fl) * env * inten;
          rx -= 0.16 * env * inten;
          pz -= 0.10 * env * inten;
        } else if (juiceKind === 'metronome_wag') {
          const wag = Math.sin(u * Math.PI * 6);
          rz += wag * 0.14 * env * inten;
          py += Math.abs(wag) * 0.05 * env;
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
            sx *= 1 + 0.14 * w * inten;
            sz *= 1 + 0.14 * w * inten;
            pz -= 0.12 * w * inten;
            rx -= 0.14 * w * inten;
          } else {
            const snap = Math.sin(((u - 0.34) / 0.66) * Math.PI);
            pz += 0.24 * snap * inten;
            rx += 0.24 * snap * inten;
            sx *= 1 - 0.08 * snap;
            sz *= 1 - 0.08 * snap;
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
          rz += sw * 0.22 * inten;
          ry += sw * 0.18 * inten;
          py += Math.abs(sw) * 0.14 * inten;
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
