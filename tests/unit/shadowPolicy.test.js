import { describe, expect, it } from 'vitest';
import { shouldUpdateShadowMap } from '../../src/game/shadowPolicy.js';

const baseCtx = {
  forceUpdate: false,
  isFixedStep: false,
  modeChanged: false,
  roomChanged: false,
  boundChanged: false,
  mapSizeChanged: false,
  sunMoved: false,
  trainerMoved: false,
  isAnimatedScene: false,
  hasMovingShadowCasters: false,
  overlayPaused: false,
  nowMs: 1000,
  lastDynamicShadowMs: 0,
  dynamicIntervalMs: 100,
};

describe('shouldUpdateShadowMap', () => {
  it('skips re-rasterization when stationary with no moving shadow casters', () => {
    expect(shouldUpdateShadowMap(baseCtx)).toBe(false);
  });

  it('refreshes immediately on force, fixed step, mode, room, bound, mapSize, sun, or trainer change', () => {
    for (const key of [
      'forceUpdate',
      'isFixedStep',
      'modeChanged',
      'roomChanged',
      'boundChanged',
      'mapSizeChanged',
      'sunMoved',
      'trainerMoved',
    ]) {
      expect(shouldUpdateShadowMap({ ...baseCtx, [key]: true }), key).toBe(true);
    }
  });

  it('throttles updates in animated or moving-caster scenes and pauses under overlays', () => {
    expect(shouldUpdateShadowMap({ ...baseCtx, isAnimatedScene: true, nowMs: 50, lastDynamicShadowMs: 0 })).toBe(false);
    expect(shouldUpdateShadowMap({ ...baseCtx, isAnimatedScene: true, nowMs: 120, lastDynamicShadowMs: 0 })).toBe(true);
    expect(shouldUpdateShadowMap({ ...baseCtx, hasMovingShadowCasters: true, nowMs: 120, lastDynamicShadowMs: 0 })).toBe(true);
    expect(
      shouldUpdateShadowMap({ ...baseCtx, isAnimatedScene: true, overlayPaused: true, nowMs: 500, lastDynamicShadowMs: 0 })
    ).toBe(false);
  });
});
