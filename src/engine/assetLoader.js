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

function createFallbackGroup(height, colorHex, castShadow, receiveShadow) {
  const h = Math.max(0.25, height || 1.0);
  const r = Math.max(0.18, h * 0.34);
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r * 0.78, r, h, 8);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.08,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = h * 0.5;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  group.add(mesh);
  return { group, ownedGeo: [geo], ownedMats: [mat], materials: [mat] };
}

export function preloadModel(url) {
  if (!url) return Promise.resolve(createFallbackEntry('missing'));
  if (!cache.has(url)) {
    cache.set(
      url,
      loader
        .loadAsync(url)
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

export async function preloadAllModels(urls) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  await Promise.all(unique.map((u) => preloadModel(u)));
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
  const ownedGeos = [];
  const ownedMats = [];
  let clips = [];
  let mixer = null;

  if (entry.isFallback || !entry.gltf) {
    const fb = createFallbackGroup(targetHeight || 1.0, fallbackColor, castShadow, receiveShadow);
    sceneClone = fb.group;
    ownedGeos.push(...fb.ownedGeo);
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
            if (m.map) {
              m.map.anisotropy = 8;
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

  let activeAction = null;
  let activeName = null;
  let flashTimer = null;
  let disposed = false;

  const play = (clipName, { loop = THREE.LoopRepeat, fade = 0.18, clampWhenFinished = false, timeScale = 1.0 } = {}) => {
    if (disposed || !mixer || clips.length === 0) return null;
    const clip = clips.find((c) => c.name === clipName) || clips[0];
    if (!clip) return null;
    if (activeName === clip.name && loop === THREE.LoopRepeat && activeAction?.isRunning()) {
      activeAction.timeScale = timeScale;
      return activeAction;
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
    update(dt) {
      if (!disposed && mixer) mixer.update(dt);
    },
    flash(colorHex = 0xffffff, durationMs = 140) {
      if (disposed) return;
      const cloned = [];
      sceneClone.traverse((o) => {
        if (o.isMesh && o.material && !o.material._clonedForFlash) {
          o.material = o.material.clone();
          o.material._clonedForFlash = true;
          ownedMats.push(o.material);
        }
        if (o.isMesh && o.material?.emissive) {
          cloned.push(o.material);
          o.material.emissive.setHex(colorHex);
          o.material.emissiveIntensity = 0.75;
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
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      ownedGeos.length = 0;
      ownedMats.length = 0;
    },
  };
}
