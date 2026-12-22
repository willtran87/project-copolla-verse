import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Returns an indexed clone of `geo`. Preserves existing index buffers verbatim
 * so `mergeGeometries` never inflates solid meshes to 3× non-indexed vertices.
 * For non-indexed inputs, synthesizes a sequential Uint16/Uint32 index buffer.
 *
 * @param {THREE.BufferGeometry} geo
 * @returns {THREE.BufferGeometry}
 */
export function ensureIndexedGeometry(geo) {
  const g = geo.clone();
  if (!g.index) {
    const pos = g.attributes?.position;
    const count = pos ? pos.count : 0;
    const IndexArray = count > 65535 ? Uint32Array : Uint16Array;
    const indices = new IndexArray(count);
    for (let i = 0; i < count; i++) indices[i] = i;
    g.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  return g;
}

/**
 * Merges eligible static child meshes under `root` into one indexed mesh per
 * `(material, castShadow, receiveShadow, renderOrder, hasColorAttr, hasUvAttr)`
 * bucket (for buckets with >= 2 meshes).
 *
 * Singletons, excluded objects, non-static/invisible meshes, multi-material
 * meshes, and negative-determinant (mirrored) transforms are left untouched.
 *
 * @param {THREE.Object3D} root
 * @param {{ exclude?: Set<THREE.Object3D> | null, freezeStatic?: boolean }} [options]
 * @returns {{ mergedGroups: number, beforeMeshes: number, afterMeshes: number }}
 */
export function mergeStaticGroupMeshes(root, { exclude = null, freezeStatic = false } = {}) {
  if (!root) {
    return { mergedGroups: 0, beforeMeshes: 0, afterMeshes: 0 };
  }

  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();

  /** @type {Map<THREE.Material, Map<string, { material: THREE.Material, castShadow: boolean, receiveShadow: boolean, renderOrder: number, hasColorAttr: boolean, hasUvAttr: boolean, items: Array<{ mesh: THREE.Mesh, localMat: THREE.Matrix4 }> }>>} */
  const bucketsByMaterial = new Map();
  let beforeMeshes = 0;

  const collect = (obj, parentExcluded, parentHidden) => {
    const isExcluded = obj !== root && Boolean(exclude && exclude.has(obj));
    const isHidden = obj !== root && !obj.visible;
    const excluded = parentExcluded || isExcluded;
    const hidden = parentHidden || isHidden;

    if (obj.isMesh) {
      beforeMeshes++;
      if (
        obj !== root &&
        !excluded &&
        !hidden &&
        !obj.isSkinnedMesh &&
        !obj.isInstancedMesh &&
        obj.material &&
        !Array.isArray(obj.material) &&
        obj.geometry &&
        obj.geometry.attributes &&
        obj.geometry.attributes.position
      ) {
        const localMat = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
        if (localMat.determinant() >= 0) {
          const mat = obj.material;
          const castShadow = Boolean(obj.castShadow);
          const receiveShadow = Boolean(obj.receiveShadow);
          const renderOrder = Number(obj.renderOrder) || 0;
          const hasColorAttr = Boolean(obj.geometry.attributes.color);
          const hasUvAttr = Boolean(obj.geometry.attributes.uv);

          let matBuckets = bucketsByMaterial.get(mat);
          if (!matBuckets) {
            matBuckets = new Map();
            bucketsByMaterial.set(mat, matBuckets);
          }

          const key = `${castShadow ? 1 : 0}|${receiveShadow ? 1 : 0}|${renderOrder}|${hasColorAttr ? 1 : 0}|${hasUvAttr ? 1 : 0}`;
          let bucket = matBuckets.get(key);
          if (!bucket) {
            bucket = {
              material: mat,
              castShadow,
              receiveShadow,
              renderOrder,
              hasColorAttr,
              hasUvAttr,
              items: [],
            };
            matBuckets.set(key, bucket);
          }
          bucket.items.push({ mesh: obj, localMat });
        }
      }
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i], excluded, hidden);
    }
  };

  collect(root, false, false);

  let mergedGroups = 0;
  let replacedMeshes = 0;

  for (const matBuckets of bucketsByMaterial.values()) {
    for (const bucket of matBuckets.values()) {
      if (bucket.items.length < 2) continue;

      const { material, castShadow, receiveShadow, renderOrder, hasColorAttr, hasUvAttr, items } = bucket;
      const keepAttrs = new Set(['position', 'normal']);
      if (hasUvAttr) keepAttrs.add('uv');
      if (hasColorAttr) keepAttrs.add('color');

      const geos = [];
      let mergedGeo = null;

      try {
        for (let i = 0; i < items.length; i++) {
          const { mesh, localMat } = items[i];
          const srcGeo = mesh.geometry;
          const g = ensureIndexedGeometry(srcGeo);
          g.morphAttributes = {};
          g.morphTargetsRelative = false;

          if (!g.attributes.normal) {
            g.computeVertexNormals();
          }

          const attrNames = Object.keys(g.attributes);
          for (let ai = 0; ai < attrNames.length; ai++) {
            const attrName = attrNames[ai];
            if (!keepAttrs.has(attrName)) {
              g.deleteAttribute(attrName);
            } else if (g.attributes[attrName].isInterleavedBufferAttribute) {
              g.setAttribute(attrName, g.attributes[attrName].clone());
            }
          }

          g.applyMatrix4(localMat);
          geos.push(g);
        }

        mergedGeo = mergeGeometries(geos, false);
      } finally {
        for (let i = 0; i < geos.length; i++) {
          geos[i].dispose();
        }
      }

      if (!mergedGeo) continue;

      mergedGeo.computeBoundingBox();
      mergedGeo.computeBoundingSphere();

      const mergedMesh = new THREE.Mesh(mergedGeo, material);
      mergedMesh.castShadow = castShadow;
      mergedMesh.receiveShadow = receiveShadow;
      mergedMesh.renderOrder = renderOrder;
      mergedMesh.frustumCulled = true;
      mergedMesh.userData._mergedOwnedGeo = true;
      mergedMesh.updateMatrix();
      mergedMesh.matrixAutoUpdate = false;

      for (let i = 0; i < items.length; i++) {
        const origMesh = items[i].mesh;
        let parent = origMesh.parent;
        origMesh.removeFromParent();
        while (
          parent &&
          parent !== root &&
          parent.isGroup &&
          parent.children.length === 0 &&
          !(exclude && exclude.has(parent))
        ) {
          const nextParent = parent.parent;
          parent.removeFromParent();
          parent = nextParent;
        }
      }

      root.add(mergedMesh);
      mergedGroups++;
      replacedMeshes += items.length;
    }
  }

  if (freezeStatic) {
    const freezeWalk = (obj, parentExcluded) => {
      const isExcluded = obj !== root && Boolean(exclude && exclude.has(obj));
      const excluded = parentExcluded || isExcluded;
      if (obj !== root && !excluded && !obj.isSkinnedMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        freezeWalk(children[i], excluded);
      }
    };
    freezeWalk(root, false);
  }

  return {
    mergedGroups,
    beforeMeshes,
    afterMeshes: beforeMeshes - replacedMeshes + mergedGroups,
  };
}
