import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();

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

export function preloadModel(url) {
  if (!url) return Promise.resolve(createFallbackEntry('missing'));
  const resolved = resolveAssetUrl(url);
  if (!cache.has(url)) {
    cache.set(
      url,
      loader
        .loadAsync(resolved)
        .then((gltf) => {
          const root = gltf.scene || gltf.scenes[0];
          if (!root) return createFallbackEntry(url);
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          return {
            url,
            gltf,
            isFallback: false,
            rawBox: box,
            rawSize: size,
            rawCenter: center,
          };
        })
        .catch((err) => {
          console.warn(`[assetLoader] Failed to load "${url}", using fallback mesh:`, err);
          return createFallbackEntry(url);
        })
    );
  }
  return cache.get(url);
}

export async function preloadAllModels(urls, onProgress) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  const total = unique.length;
  let loaded = 0;
  if (total === 0) {
    onProgress?.(0, 0);
    return;
  }
  await Promise.all(
    unique.map((u) =>
      preloadModel(u).finally(() => {
        loaded += 1;
        onProgress?.(loaded, total);
      })
    )
  );
}

/**
 * Instantiate an independent clone of a GLB (using SkeletonUtils.clone so SkinnedMeshes
 * and AnimationMixers work independently per instance), scaled to `targetHeight` and grounded at y=0.
 * Falls back gracefully to a stylized placeholder mesh if the GLB failed to load.
 */
export async function instantiateModel(
  url,
  { targetHeight = null, castShadow = true, receiveShadow = true, fallbackColor = 0x94a3b8 } = {}
) {
  const entry = await preloadModel(url);
  const root = new THREE.Group();
  root.name = 'AssetRoot';

  let sceneClone;
  const materials = [];
  const ownedMats = [];
  let clips = [];
  let mixer = null;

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

    sceneClone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) {
              m.map.anisotropy = 16;
            }
            if (typeof m.roughness === 'number' && Number.isFinite(m.roughness)) {
              m.roughness = Math.min(0.82, m.roughness);
            }
            materials.push(m);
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
  let disposed = false;

  const resetTransformToBase = () => {
    sceneClone.scale.copy(baseScale);
    sceneClone.position.copy(basePos);
    sceneClone.rotation.copy(baseRot);
  };

  const triggerJuice = (kind) => {
    if (disposed) return;
    if (kind === 'attack') {
      juiceKind = 'attack';
      juiceDuration = 0.34;
      juiceTimer = juiceDuration;
    } else if (kind === 'hit') {
      juiceKind = 'hit';
      juiceDuration = 0.36;
      juiceTimer = juiceDuration;
    } else if (kind === 'victory') {
      juiceKind = 'victory';
      juiceDuration = 0.62;
      juiceTimer = juiceDuration;
    } else {
      juiceKind = null;
      juiceDuration = 0;
      juiceTimer = 0;
    }
  };

  const play = (clipName, { loop = THREE.LoopRepeat, fade = 0.14, clampWhenFinished = false, timeScale = 1.0 } = {}) => {
    if (disposed) return null;
    if (activeName !== clipName) {
      juiceKind = null;
      juiceDuration = 0;
      juiceTimer = 0;
      resetTransformToBase();
    }
    if (!mixer || clips.length === 0) return null;
    const clip = clips.find((c) => c.name === clipName) || clips[0];
    if (!clip) return null;
    if (activeName === clip.name && loop === THREE.LoopRepeat && activeAction?.isRunning()) {
      activeAction.timeScale = timeScale;
      return activeAction;
    }
    if (activeName !== clip.name) {
      juiceKind = null;
      juiceDuration = 0;
      juiceTimer = 0;
      resetTransformToBase();
    }
    const nextAction = mixer.clipAction(clip);
    nextAction.reset();
    nextAction.setLoop(loop, loop === THREE.LoopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = clampWhenFinished;
    nextAction.timeScale = timeScale;
    if (activeAction && activeAction !== nextAction) {
      activeAction.crossFadeTo(nextAction, fade, false);
    }
    nextAction.play();
    activeAction = nextAction;
    activeName = clip.name;
    return nextAction;
  };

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
        activeName === 'Idle' || activeName === 'Walk' || activeName === 'Run';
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
      let rz = 0;

      if (activeName === 'Idle') {
        const breath = Math.sin(animClock * 2.6 + animPhase);
        sy *= 1 + 0.022 * breath;
        sx *= 1 - 0.011 * breath;
        sz *= 1 - 0.011 * breath;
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
        if (juiceKind === 'attack') {
          const pulse = Math.sin(u * Math.PI * 2) * Math.exp(-u * 1.6);
          rx += 0.14 * env;
          pz += 0.11 * env;
          sy *= 1 + 0.09 * pulse;
          sx *= 1 - 0.05 * pulse;
          sz *= 1 - 0.05 * pulse;
        } else if (juiceKind === 'hit') {
          const squash = env - 0.45 * Math.sin(u * Math.PI * 3) * (1 - u);
          rx -= 0.18 * env;
          pz -= 0.10 * env;
          py += 0.06 * env;
          sy *= 1 - 0.13 * squash;
          sx *= 1 + 0.10 * squash;
          sz *= 1 + 0.10 * squash;
        } else if (juiceKind === 'victory') {
          const decay = 1 - u * 0.35;
          const hop = Math.abs(Math.sin(u * Math.PI * 2));
          const stretch = Math.sin(u * Math.PI * 4) * decay;
          py += 0.14 * hop * decay;
          sy *= 1 + 0.08 * stretch;
          sx *= 1 - 0.04 * stretch;
          sz *= 1 - 0.04 * stretch;
          rz += 0.07 * Math.sin(u * Math.PI * 2) * decay;
        }
        juiceTimer = Math.max(0, juiceTimer - safeDt);
        if (juiceTimer <= 0) {
          juiceKind = null;
          juiceDuration = 0;
        }
      }

      sceneClone.scale.set(baseScale.x * sx, baseScale.y * sy, baseScale.z * sz);
      sceneClone.position.set(basePos.x + px, basePos.y + py, basePos.z + pz);
      sceneClone.rotation.set(baseRot.x + rx, baseRot.y, baseRot.z + rz);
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
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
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
    },
  };
}
