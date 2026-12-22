import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BattleArenaEnvironment } from '../../src/battle/battleArenaEnv.js';

let prevDoc;
beforeEach(() => {
  prevDoc = globalThis.document;
  const noop = () => {};
  const mockCtx = new Proxy(
    {},
    {
      get(_, prop) {
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: noop });
        if (prop === 'measureText') return () => ({ width: 20 });
        return noop;
      },
    }
  );
  globalThis.document = {
    createElement: () => ({ width: 256, height: 256, getContext: () => mockCtx }),
  };
});

afterEach(() => {
  globalThis.document = prevDoc;
});

describe('BattleArenaEnvironment optimizations', () => {
  it('lazily constructs only the initial biome and shares cached static materials', () => {
    const group = new THREE.Group();
    const env = new BattleArenaEnvironment(
      group,
      new THREE.Vector3(0, 80, 0),
      new THREE.Vector3(-2, 80, 2),
      new THREE.Vector3(2, 80, -2)
    );

    expect(env._builtBiomes.size).toBe(1);
    expect(env._builtBiomes.has('meadow')).toBe(true);
    expect(env._materials.length).toBeLessThan(20);

    // Every drifting cloud group should have its 4 puffs merged into 1 indexed mesh
    for (const c of env._clouds) {
      expect(c.group.children).toHaveLength(1);
      expect(c.group.children[0].geometry.index).not.toBeNull();
    }

    env.setBiome('gym');
    expect(env._builtBiomes.size).toBe(2);
    expect(env.biomeGroups.get('meadow').visible).toBe(false);
    expect(env.biomeGroups.get('gym').visible).toBe(true);

    env.dispose();
    expect(env._matCache.size).toBe(0);
    expect(env._builtBiomes.size).toBe(0);
  });

  it('skips hidden biome brazier/water ring updates and animates them when visible', () => {
    const group = new THREE.Group();
    const env = new BattleArenaEnvironment(
      group,
      new THREE.Vector3(0, 80, 0),
      new THREE.Vector3(-2, 80, 2),
      new THREE.Vector3(2, 80, -2)
    );

    env.setBiome('water');
    env.setBiome('summit');
    const ring = env._waterRings[0];
    const flame = env._brazierFlames[0];
    const ringScaleBefore = ring.ring.scale.x;
    const flameYBefore = flame.mesh.position.y;

    env.update(0.016, 1.23);
    expect(ring.ring.scale.x).toBe(ringScaleBefore);
    expect(flame.mesh.position.y).not.toBe(flameYBefore);

    env.dispose();
  });
});
