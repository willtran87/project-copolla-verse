import { describe, it, expect, vi } from 'vitest';
import { createAdaptiveQuality, DEFAULT_LEVELS, normalizeOverride } from '../../src/engine/adaptiveQuality.js';

function fakeRenderer(pr = 1.5) {
  return {
    _pr: pr,
    setPixelRatio: vi.fn(function (v) {
      this._pr = v;
    }),
    getPixelRatio() {
      return this._pr;
    },
    shadowMap: { enabled: true, needsUpdate: false },
  };
}

function fakeLight() {
  const map = { dispose: vi.fn() };
  return {
    castShadow: true,
    shadow: {
      map,
      mapSize: {
        x: 2048,
        y: 2048,
        set(x, y) {
          this.x = x;
          this.y = y;
        },
      },
    },
    _initialMap: map,
  };
}

function setup(extra = {}) {
  const renderer = fakeRenderer();
  const light = fakeLight();
  const onFoliage = vi.fn();
  const onChange = vi.fn();
  const aq = createAdaptiveQuality({
    renderer,
    light,
    onFoliage,
    onChange,
    getDevicePixelRatio: () => 2,
    ...extra,
  });
  return { aq, renderer, light, onFoliage, onChange };
}

/** Feed `seconds` of frames at `ms` per frame. */
function run(aq, ms, seconds) {
  const frames = Math.ceil((seconds * 1000) / ms);
  for (let i = 0; i < frames; i++) aq.sample(ms / 1000);
}

describe('adaptiveQuality', () => {
  it('starts at the best level and applies it immediately', () => {
    const { aq, renderer, light, onFoliage } = setup();
    expect(aq.level).toBe(0);
    expect(aq.levelName).toBe('high');
    expect(renderer.getPixelRatio()).toBe(1.5); // min(dpr 2, maxPixelRatio 1.5)
    expect(light.castShadow).toBe(true);
    expect(light.shadow.mapSize.x).toBe(2048);
    expect(onFoliage).toHaveBeenCalledWith('high', expect.anything());
  });

  it('stays put when frame time is within budget', () => {
    const { aq } = setup();
    run(aq, 16.7, 30);
    expect(aq.level).toBe(0);
  });

  it('steps down pixel ratio -> shadow size -> shadows off -> low in order when over budget', () => {
    const { aq, renderer, light, onFoliage } = setup();
    run(aq, 30, 3.1);
    expect(aq.level).toBe(1);
    expect(renderer.getPixelRatio()).toBe(1);
    expect(light.shadow.mapSize.x).toBe(2048);

    // One settle window is discarded after each change, then the next over-budget window steps.
    run(aq, 30, 6.2);
    expect(aq.level).toBe(2);
    expect(light.shadow.mapSize.x).toBe(1024);
    expect(light._initialMap.dispose).toHaveBeenCalled();
    expect(light.shadow.map).toBe(null);
    expect(onFoliage).toHaveBeenLastCalledWith('balanced', expect.anything());

    run(aq, 30, 6.2);
    expect(aq.level).toBe(3);
    expect(light.castShadow).toBe(false);
    expect(renderer.shadowMap.enabled).toBe(false);

    run(aq, 30, 6.2);
    expect(aq.level).toBe(4);
    expect(renderer.getPixelRatio()).toBe(0.75);

    // Floor: never goes below the last level.
    run(aq, 30, 30);
    expect(aq.level).toBe(DEFAULT_LEVELS.length - 1);
  });

  it('a short spike does not trigger a step down (rolling average)', () => {
    const { aq } = setup();
    for (let i = 0; i < 10; i++) aq.sample(0.06); // 600 ms of 60 ms frames
    run(aq, 14, 2.6);
    expect(aq.level).toBe(0);
  });

  it('ignores huge hitches (tab switch / loading) instead of counting them', () => {
    const { aq } = setup();
    for (let i = 0; i < 20; i++) aq.sample(1.5);
    run(aq, 16, 3.5);
    expect(aq.level).toBe(0);
  });

  it('steps back up only after sustained headroom (hysteresis)', () => {
    const { aq } = setup();
    run(aq, 30, 3.1);
    expect(aq.level).toBe(1);
    // Settle window + 2 headroom windows: not enough (needs 3).
    run(aq, 10, 9.05);
    expect(aq.level).toBe(1);
    run(aq, 10, 3.05);
    expect(aq.level).toBe(0);
  });

  it('frame times between the up and down thresholds hold the level', () => {
    const { aq } = setup();
    run(aq, 30, 3.1);
    expect(aq.level).toBe(1);
    run(aq, 20, 60);
    expect(aq.level).toBe(1);
  });

  it('backs off after a failed step up so it cannot oscillate', () => {
    const { aq, onChange } = setup();
    run(aq, 30, 3.1); // -> 1
    run(aq, 10, 12.1); // settle + 3 headroom -> 0
    expect(aq.level).toBe(0);
    run(aq, 30, 3.1 * 2); // settle, then over budget -> 1 (failed step up into 0)
    expect(aq.level).toBe(1);
    // Now needs 2x the headroom windows (6) before retrying level 0.
    run(aq, 10, 3.05 * 4); // settle + 3
    expect(aq.level).toBe(1);
    run(aq, 10, 3.05 * 3);
    expect(aq.level).toBe(0);
    const reasons = onChange.mock.calls.map((c) => c[0].reason);
    expect(reasons.filter((r) => r === 'headroom')).toHaveLength(2);
  });

  it('fixed overrides pin the level and ignore samples', () => {
    const { aq, light, renderer } = setup();
    aq.setOverride('low');
    expect(aq.levelName).toBe('low');
    expect(light.castShadow).toBe(false);
    expect(renderer.getPixelRatio()).toBe(0.75);
    run(aq, 5, 60);
    expect(aq.levelName).toBe('low');

    aq.setOverride('medium');
    expect(aq.levelName).toBe('medium');
    expect(light.castShadow).toBe(true);
    expect(light.shadow.mapSize.x).toBe(1024);
    run(aq, 50, 60);
    expect(aq.levelName).toBe('medium');

    aq.setOverride('high');
    expect(aq.level).toBe(0);
    expect(light.shadow.mapSize.x).toBe(2048);
  });

  it("'balanced' (legacy Options value) maps to medium; unknown maps to auto", () => {
    expect(normalizeOverride('balanced')).toBe('medium');
    expect(normalizeOverride('ultra')).toBe('auto');
    const { aq } = setup({ override: 'balanced' });
    expect(aq.getOverride()).toBe('medium');
    expect(aq.levelName).toBe('medium');
  });

  it('returning to auto restarts from the best level', () => {
    const { aq } = setup({ override: 'low' });
    aq.setOverride('auto');
    expect(aq.level).toBe(0);
    run(aq, 30, 6.2); // settle window after the level change, then over budget
    expect(aq.level).toBe(1);
  });

  it('disabled controller ignores samples (test mode)', () => {
    const { aq } = setup({ enabled: false });
    run(aq, 50, 30);
    expect(aq.level).toBe(0);
    aq.setEnabled(true);
    run(aq, 50, 3.1);
    expect(aq.level).toBe(1);
  });

  it('getPixelRatio respects device DPR below the cap; reapply re-pushes after resize', () => {
    let dpr = 1;
    const renderer = fakeRenderer(1);
    const aq = createAdaptiveQuality({ renderer, getDevicePixelRatio: () => dpr });
    expect(aq.getPixelRatio()).toBe(1);
    dpr = 3;
    expect(aq.getPixelRatio()).toBe(1.5);
    renderer._pr = 99; // simulate main.js resize handler stomping the ratio
    aq.reapply();
    expect(renderer.getPixelRatio()).toBe(1.5);
  });

  it('works without renderer/light (callbacks only) and ignores bad samples', () => {
    const onFoliage = vi.fn();
    const aq = createAdaptiveQuality({ onFoliage });
    aq.sample(NaN);
    aq.sample(-1);
    aq.sample(undefined);
    run(aq, 40, 3.1);
    run(aq, 40, 6.2);
    expect(aq.level).toBe(2);
    expect(onFoliage).toHaveBeenLastCalledWith('balanced', expect.anything());
  });
});
