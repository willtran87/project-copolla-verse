import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ensureIndexedGeometry, mergeStaticGroupMeshes } from '../../src/engine/mergeStaticMeshes.js';

describe('ensureIndexedGeometry', () => {
  it('preserves existing index buffers without 3x non-indexed inflation', () => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const indexed = ensureIndexedGeometry(box);
    expect(indexed.index).not.toBeNull();
    expect(indexed.attributes.position.count).toBe(24);
    expect(indexed.index.count).toBe(36);
    expect(indexed).not.toBe(box);
    box.dispose();
    indexed.dispose();
  });

  it('synthesizes a sequential index buffer for non-indexed geometries', () => {
    const raw = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const indexed = ensureIndexedGeometry(raw);
    expect(indexed.index).not.toBeNull();
    expect(indexed.index.count).toBe(36);
    expect(indexed.index.getX(0)).toBe(0);
    expect(indexed.index.getX(35)).toBe(35);
    raw.dispose();
    indexed.dispose();
  });
});

describe('mergeStaticGroupMeshes', () => {
  it('keeps merged static batches indexed and freezes merged transforms', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), mat);
      m.position.set(i * 2, 1, 0);
      m.castShadow = true;
      root.add(m);
    }

    const res = mergeStaticGroupMeshes(root);
    expect(res.mergedGroups).toBe(1);
    expect(res.beforeMeshes).toBe(4);
    expect(res.afterMeshes).toBe(1);

    const merged = root.children[0];
    expect(merged.isMesh).toBe(true);
    expect(merged.geometry.index).not.toBeNull();
    expect(merged.geometry.attributes.position.count).toBe(96); // 4 * 24 (not 4 * 36 = 144)
    expect(merged.geometry.index.count).toBe(144); // 4 * 36
    expect(merged.matrixAutoUpdate).toBe(false);
    expect(merged.castShadow).toBe(true);
    expect(merged.userData._mergedOwnedGeo).toBe(true);

    merged.geometry.dispose();
    mat.dispose();
  });

  it('respects excluded dynamic subtrees and freezes remaining static meshes when freezeStatic=true', () => {
    const root = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0x336699 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    const dyn = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    root.add(a, b, dyn);

    const exclude = new Set([dyn]);
    const res = mergeStaticGroupMeshes(root, { exclude, freezeStatic: true });
    expect(res.mergedGroups).toBe(1);
    expect(dyn.parent).toBe(root);
    expect(dyn.matrixAutoUpdate).toBe(true);

    const merged = root.children.find((c) => c !== dyn);
    expect(merged.matrixAutoUpdate).toBe(false);

    merged.geometry.dispose();
    dyn.geometry.dispose();
    mat.dispose();
  });
});
