import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  collectUniqueShaderTargets,
  collectUnuploadedTextures,
  getShaderPermutationKey,
  warmupSceneGpu,
} from '../../src/engine/gpuWarmup.js';

describe('gpuWarmup', () => {
  it('deduplicates shader compile targets by WebGL permutation instead of material.uuid', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1);

    const m1 = new THREE.MeshLambertMaterial({ color: 0xff0000 });
    const m2 = new THREE.MeshLambertMaterial({ color: 0x00ff00 });
    const m3 = new THREE.MeshLambertMaterial({ color: 0x0000ff, transparent: true, opacity: 0.5 });

    const a = new THREE.Mesh(geo, m1);
    const b = new THREE.Mesh(geo, m2);
    const c = new THREE.Mesh(geo, m3);
    root.add(a, b, c);

    expect(getShaderPermutationKey(a, m1)).toBe(getShaderPermutationKey(b, m2));
    expect(getShaderPermutationKey(a, m1)).not.toBe(getShaderPermutationKey(c, m3));

    const { targets, skippedCount } = collectUniqueShaderTargets(root);
    expect(targets).toHaveLength(2);
    expect(skippedCount).toBe(1);

    geo.dispose();
    m1.dispose();
    m2.dispose();
    m3.dispose();
  });

  it('distinguishes ShaderMaterial permutations by shader source hash', () => {
    const geo = new THREE.PlaneGeometry(1, 1);
    const s1 = new THREE.ShaderMaterial({ vertexShader: 'void main(){}', fragmentShader: 'void main(){}' });
    const s2 = new THREE.ShaderMaterial({
      vertexShader: 'void main(){}',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
    });
    const m1 = new THREE.Mesh(geo, s1);
    const m2 = new THREE.Mesh(geo, s2);
    expect(getShaderPermutationKey(m1, s1)).not.toBe(getShaderPermutationKey(m2, s2));

    geo.dispose();
    s1.dispose();
    s2.dispose();
  });

  it('collects unique unuploaded textures across standard and ShaderMaterial uniform slots', () => {
    const root = new THREE.Group();
    const geo = new THREE.PlaneGeometry(1, 1);
    const texA = new THREE.Texture();
    const texB = new THREE.Texture();
    const matA = new THREE.MeshLambertMaterial({ map: texA });
    const matB = new THREE.MeshLambertMaterial({ map: texA });
    const matC = new THREE.ShaderMaterial({ uniforms: { uTex: { value: texB } } });
    root.add(new THREE.Mesh(geo, matA), new THREE.Mesh(geo, matB), new THREE.Mesh(geo, matC));

    const uploaded = new WeakSet();
    expect(collectUnuploadedTextures(root, uploaded)).toHaveLength(2);
    uploaded.add(texA);
    expect(collectUnuploadedTextures(root, uploaded)).toEqual([texB]);

    geo.dispose();
    matA.dispose();
    matB.dispose();
    matC.dispose();
    texA.dispose();
    texB.dispose();
  });

  it('time-slices compileAsync and initTexture, skips already-compiled keys, and yields only when over budget', async () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const tex1 = new THREE.Texture();
    const tex2 = new THREE.Texture();
    const m1 = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const m2 = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, map: tex1 });
    const m3 = new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex2 });
    const m4 = new THREE.MeshLambertMaterial({ color: 0x123456 }); // duplicate perm of m1
    root.add(
      new THREE.Mesh(geo, m1),
      new THREE.Mesh(geo, m2),
      new THREE.Mesh(geo, m3),
      new THREE.Mesh(geo, m4)
    );

    let tick = 0;
    const now = () => {
      tick += 5;
      return tick;
    };
    const yieldFn = vi.fn(async () => {});
    const renderer = {
      initTexture: vi.fn(),
      compileAsync: vi.fn(async () => {}),
    };
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();

    const first = await warmupSceneGpu(renderer, scene, camera, root, {
      compileBudgetMs: 8,
      textureBudgetMs: 4,
      now,
      yieldFn,
    });
    expect(first.texturesUploaded).toBe(2);
    expect(first.compiledCount).toBe(3);
    expect(first.skippedCount).toBe(1);
    expect(first.yields).toBeGreaterThan(0);
    expect(renderer.initTexture).toHaveBeenCalledTimes(2);
    expect(renderer.compileAsync).toHaveBeenCalledTimes(3);

    // Second pass on same renderer reuses cached compiled keys & uploaded WeakSet
    const second = await warmupSceneGpu(renderer, scene, camera, root, { now, yieldFn });
    expect(second.texturesUploaded).toBe(0);
    expect(second.compiledCount).toBe(0);
    expect(second.skippedCount).toBe(4);

    geo.dispose();
    m1.dispose();
    m2.dispose();
    m3.dispose();
    m4.dispose();
    tex1.dispose();
    tex2.dispose();
  });
});
