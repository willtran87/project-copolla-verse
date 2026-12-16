import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();

export function preloadModel(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      loader.loadAsync(url).then((gltf) => {
        const root = gltf.scene || gltf.scenes[0];
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        return {
          gltf,
          rawBox: box,
          rawSize: size,
          rawCenter: center,
        };
      })
    );
  }
  return cache.get(url);
}

export async function preloadAllModels(urls) {
  await Promise.all(urls.map((u) => preloadModel(u)));
}

/**
 * Instantiate an independent clone of a GLB (using SkeletonUtils.clone so SkinnedMeshes
 * and AnimationMixers work independently per instance), scaled to `targetHeight` and grounded at y=0.
 */
export async function instantiateModel(url, { targetHeight = null, castShadow = true, receiveShadow = true } = {}) {
  const entry = await preloadModel(url);
  const { gltf, rawBox, rawSize, rawCenter } = entry;

  const sceneClone = SkeletonUtils.clone(gltf.scene || gltf.scenes[0]);
  const root = new THREE.Group();
  root.name = 'AssetRoot';

  let scale = 1.0;
  if (targetHeight !== null && rawSize.y > 1e-4) {
    scale = targetHeight / rawSize.y;
  }
  sceneClone.scale.multiplyScalar(scale);
  sceneClone.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);
  root.add(sceneClone);

  const materials = [];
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

  const clips = gltf.animations || [];
  const mixer = clips.length > 0 ? new THREE.AnimationMixer(sceneClone) : null;
  let activeAction = null;
  let activeName = null;

  const play = (clipName, { loop = THREE.LoopRepeat, fade = 0.18, clampWhenFinished = false, timeScale = 1.0 } = {}) => {
    if (!mixer || clips.length === 0) return null;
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
    play,
    update(dt) {
      if (mixer) mixer.update(dt);
    },
    flash(colorHex = 0xffffff, durationMs = 140) {
      const cloned = [];
      sceneClone.traverse((o) => {
        if (o.isMesh && o.material && !o.material._clonedForFlash) {
          o.material = o.material.clone();
          o.material._clonedForFlash = true;
        }
        if (o.isMesh && o.material?.emissive) {
          cloned.push(o.material);
          o.material.emissive.setHex(colorHex);
          o.material.emissiveIntensity = 0.75;
        }
      });
      setTimeout(() => {
        for (const m of cloned) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }, durationMs);
    },
  };
}
