// @ts-check
/**
 * Adaptive quality controller.
 *
 * Feed it the real (unclamped) frame time every frame with `aq.sample(dtSeconds)`. When the
 * rolling average frame time over a ~3 s window stays above budget it steps quality DOWN one
 * level; when there is clear headroom for several consecutive windows it steps back UP
 * (hysteresis). A step up that immediately has to be undone doubles the wait before the next
 * attempt at that level, so the controller cannot oscillate.
 *
 * Ladder (index 0 = best). Each step changes one thing, cheapest-to-lose first:
 *   0 high      pixel ratio <= maxPixelRatio, shadow map 2048, shadows on, foliage 'high'
 *   1           pixel ratio <= 1
 *   2 medium    shadow map 1024            (foliage 'balanced' starts here)
 *   3           shadows off (sun.castShadow = false -> programs recompile once)
 *   4 low       pixel ratio <= 0.75
 *
 * Overrides: 'auto' (adaptive), or fixed 'high' | 'medium' | 'low'. 'balanced' (the legacy
 * Options value) is an alias for 'medium'.
 *
 * Pure module: no DOM or three.js imports. The renderer and light are duck-typed so unit tests
 * can pass fakes.
 */

/** @typedef {'auto'|'high'|'medium'|'low'} QualityOverride */
/** @typedef {'high'|'balanced'} FoliageLevel */
/**
 * One rung of the quality ladder.
 * @typedef {object} QualityLevel
 * @property {string} name
 * @property {number} pixelRatioCap
 * @property {number} shadowMapSize
 * @property {boolean} shadows
 * @property {FoliageLevel} foliage
 */
/**
 * The parts of a three.js WebGLRenderer this module touches (duck-typed for tests).
 * @typedef {object} RendererLike
 * @property {(ratio: number) => void} setPixelRatio
 * @property {() => number} [getPixelRatio]
 * @property {{enabled: boolean, needsUpdate: boolean}} [shadowMap]
 */
/**
 * The parts of a shadow-casting DirectionalLight this module touches.
 * @typedef {object} LightLike
 * @property {boolean} castShadow
 * @property {{mapSize?: {x: number, y: number, set: (x: number, y: number) => void}, map?: {dispose?: () => void}|null}} [shadow]
 */
/** @typedef {{level: number, name: string, reason: string, avgMs: number|null}} QualityChangeInfo */
/**
 * getState() snapshot.
 * @typedef {object} AdaptiveQualityState
 * @property {number} level
 * @property {string} name
 * @property {QualityOverride} override
 * @property {boolean} enabled
 * @property {number|null} lastAvgMs
 * @property {number} pixelRatio
 * @property {boolean} shadows
 * @property {number} shadowMapSize
 * @property {FoliageLevel} foliage
 */

/** @type {readonly QualityOverride[]} */
export const QUALITY_OVERRIDES = Object.freeze(['auto', 'high', 'medium', 'low']);

/** @type {readonly QualityLevel[]} */
export const DEFAULT_LEVELS = Object.freeze([
  Object.freeze({ name: 'high', pixelRatioCap: Infinity, shadowMapSize: 2048, shadows: true, foliage: 'high' }),
  Object.freeze({ name: 'high-lowres', pixelRatioCap: 1, shadowMapSize: 2048, shadows: true, foliage: 'high' }),
  Object.freeze({ name: 'medium', pixelRatioCap: 1, shadowMapSize: 1024, shadows: true, foliage: 'balanced' }),
  Object.freeze({ name: 'medium-noshadow', pixelRatioCap: 1, shadowMapSize: 1024, shadows: false, foliage: 'balanced' }),
  Object.freeze({ name: 'low', pixelRatioCap: 0.75, shadowMapSize: 1024, shadows: false, foliage: 'balanced' }),
]);

/** @type {Record<string, string|undefined>} */
const OVERRIDE_LEVEL_NAMES = { high: 'high', medium: 'medium', low: 'low' };

const DEFAULTS = {
  /** Rolling-average frame time (ms) above which quality steps down. */
  downThresholdMs: 24,
  /** Rolling-average frame time (ms) below which a window counts as "headroom". */
  upThresholdMs: 18,
  /** Length of one averaging window, seconds of real time. */
  windowSeconds: 3,
  /** Consecutive headroom windows needed before stepping up (doubles per failed attempt). */
  upWindows: 3,
  /** Max backoff multiplier for repeated failed step-ups. */
  maxBackoff: 8,
  /** Frames longer than this (s) are ignored: tab switches, asset loads, GC hitches. */
  maxSampleSeconds: 0.25,
  /** Windows to discard after a level change (shader recompiles / shadow map realloc). */
  settleWindows: 1,
  /** Upper bound for pixel ratio at the best level (main.js uses min(dpr, 1.5)). */
  maxPixelRatio: 1.5,
};

/** @typedef {typeof DEFAULTS} AdaptiveQualityTuning */

/**
 * Options: the renderer/light to drive, callbacks, and any AdaptiveQualityTuning number
 * (downThresholdMs, upThresholdMs, windowSeconds, ...) to override.
 * @typedef {Partial<AdaptiveQualityTuning> & {
 *   renderer?: RendererLike|null,
 *   light?: LightLike|null,
 *   getDevicePixelRatio?: () => number,
 *   onFoliage?: (foliage: FoliageLevel, level: QualityLevel) => void,
 *   onChange?: (info: QualityChangeInfo) => void,
 *   override?: string,
 *   levels?: readonly QualityLevel[],
 *   enabled?: boolean,
 * }} AdaptiveQualityOptions
 */

/**
 * @param {AdaptiveQualityOptions} [opts]
 *   renderer: three.js WebGLRenderer (uses setPixelRatio, getPixelRatio?, shadowMap);
 *   light: shadow-casting DirectionalLight (uses castShadow, shadow.mapSize, shadow.map);
 *   getDevicePixelRatio: defaults to window.devicePixelRatio || 1;
 *   override: 'auto' (default) | 'high' | 'medium' | 'low' | 'balanced';
 *   levels: defaults to DEFAULT_LEVELS;
 *   enabled: when false (default true), sample() is a no-op (e.g. test mode).
 */
export function createAdaptiveQuality(opts = {}) {
  const cfg = { ...DEFAULTS };
  for (const key of /** @type {(keyof AdaptiveQualityTuning)[]} */ (Object.keys(DEFAULTS))) {
    if (typeof opts[key] === 'number' && Number.isFinite(opts[key])) cfg[key] = opts[key];
  }
  const levels = Array.isArray(opts.levels) && opts.levels.length ? opts.levels : DEFAULT_LEVELS;
  const renderer = opts.renderer || null;
  const light = opts.light || null;
  const getDpr =
    typeof opts.getDevicePixelRatio === 'function'
      ? opts.getDevicePixelRatio
      : () => (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const onFoliage = typeof opts.onFoliage === 'function' ? opts.onFoliage : null;
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : null;

  let enabled = opts.enabled !== false;
  let override = normalizeOverride(opts.override);
  let level = override === 'auto' ? 0 : levelIndexForOverride(override);
  /** @type {FoliageLevel|null} */
  let appliedFoliage = null;

  // Window accumulation.
  let winTime = 0;
  let winFrames = 0;
  let settle = 0;
  let headroomWindows = 0;
  /** @type {number|null} */
  let lastAvgMs = null;
  // Per-level backoff: how many times a step up INTO that level failed.
  /** @type {number[]} */
  const failedUps = new Array(levels.length).fill(0);
  let lastStepUpTo = -1; // level we last stepped up into; cleared once it survives a window.

  /**
   * @param {QualityOverride} o
   * @returns {number}
   */
  function levelIndexForOverride(o) {
    const name = OVERRIDE_LEVEL_NAMES[o];
    const idx = levels.findIndex((l) => l.name === name);
    if (idx >= 0) return idx;
    if (o === 'high') return 0;
    if (o === 'low') return levels.length - 1;
    return Math.floor((levels.length - 1) / 2);
  }

  function resetWindow() {
    winTime = 0;
    winFrames = 0;
  }

  /**
   * @param {QualityLevel} lvl
   * @returns {number}
   */
  function pixelRatioFor(lvl) {
    const dpr = Number(getDpr()) || 1;
    const cap = Math.min(cfg.maxPixelRatio, lvl.pixelRatioCap ?? Infinity);
    return Math.max(0.5, Math.min(dpr, cap));
  }

  function apply(reason = 'apply') {
    const lvl = levels[level];
    if (renderer) {
      const pr = pixelRatioFor(lvl);
      const current = typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : NaN;
      if (current !== pr) renderer.setPixelRatio(pr);
      if (renderer.shadowMap) {
        if (renderer.shadowMap.enabled !== lvl.shadows) {
          renderer.shadowMap.enabled = lvl.shadows;
          renderer.shadowMap.needsUpdate = true;
        }
      }
    }
    if (light) {
      // castShadow (not just renderer.shadowMap.enabled) changes the lights-state hash so
      // materials drop their shadow-sampling code instead of reading a stale shadow map.
      if (light.castShadow !== lvl.shadows) light.castShadow = lvl.shadows;
      const shadow = light.shadow;
      const size = lvl.shadowMapSize;
      if (shadow?.mapSize && size && (shadow.mapSize.x !== size || shadow.mapSize.y !== size)) {
        shadow.mapSize.set(size, size);
        if (shadow.map) {
          shadow.map.dispose?.();
          shadow.map = null;
        }
      }
    }
    if (onFoliage && appliedFoliage !== lvl.foliage) {
      appliedFoliage = lvl.foliage;
      onFoliage(lvl.foliage, lvl);
    }
    onChange?.({ level, name: lvl.name, reason, avgMs: lastAvgMs });
  }

  /**
   * @param {number} next
   * @param {string} reason
   * @returns {boolean} true when the level changed
   */
  function setLevel(next, reason) {
    const clamped = Math.max(0, Math.min(levels.length - 1, next));
    if (clamped === level) return false;
    level = clamped;
    settle = cfg.settleWindows;
    headroomWindows = 0;
    apply(reason);
    return true;
  }

  /** @param {number} avgMs */
  function evaluateWindow(avgMs) {
    lastAvgMs = avgMs;
    if (settle > 0) {
      settle -= 1;
      return;
    }
    if (avgMs > cfg.downThresholdMs) {
      headroomWindows = 0;
      if (lastStepUpTo === level) {
        failedUps[level] = Math.min(cfg.maxBackoff, failedUps[level] ? failedUps[level] * 2 : 2);
      }
      lastStepUpTo = -1;
      setLevel(level + 1, 'over-budget');
      return;
    }
    if (lastStepUpTo === level) {
      // Survived a full window after stepping up: forgive one failure.
      failedUps[level] = Math.max(0, Math.floor(failedUps[level] / 2));
      lastStepUpTo = -1;
    }
    if (avgMs < cfg.upThresholdMs && level > 0) {
      headroomWindows += 1;
      const target = level - 1;
      const needed = cfg.upWindows * Math.max(1, failedUps[target] || 0);
      if (headroomWindows >= needed) {
        lastStepUpTo = target;
        setLevel(target, 'headroom');
      }
    } else {
      headroomWindows = 0;
    }
  }

  const api = {
    /**
     * Feed one frame's real duration in seconds. Returns the current level index.
     * @param {number} dtSeconds
     * @returns {number}
     */
    sample(dtSeconds) {
      if (!enabled || override !== 'auto') return level;
      const dt = Number(dtSeconds);
      if (!Number.isFinite(dt) || dt <= 0) return level;
      if (dt > cfg.maxSampleSeconds) {
        // A hitch (tab hidden, loading screen): throw away the partial window.
        resetWindow();
        return level;
      }
      winTime += dt;
      winFrames += 1;
      if (winTime >= cfg.windowSeconds) {
        const avgMs = (winTime / winFrames) * 1000;
        resetWindow();
        evaluateWindow(avgMs);
      }
      return level;
    },
    /**
     * 'auto' | 'high' | 'medium' | 'low' ('balanced' = 'medium'). Applies immediately.
     * @param {unknown} next  anything else means 'auto'
     * @returns {AdaptiveQualityState}
     */
    setOverride(next) {
      const o = normalizeOverride(next);
      override = o;
      resetWindow();
      headroomWindows = 0;
      lastStepUpTo = -1;
      if (o === 'auto') {
        // Start from the best level and let the controller find its footing.
        failedUps.fill(0);
        if (!setLevel(0, 'override:auto')) apply('override:auto');
      } else if (!setLevel(levelIndexForOverride(o), `override:${o}`)) {
        apply(`override:${o}`);
      }
      return api.getState();
    },
    getOverride: () => override,
    /** Current ladder index (0 = best). */
    get level() {
      return level;
    },
    get levelName() {
      return levels[level].name;
    },
    get levels() {
      return levels;
    },
    /** Pixel ratio the current level wants (use in the resize handler instead of min(dpr,1.5)). */
    getPixelRatio: () => pixelRatioFor(levels[level]),
    /** Re-push the current level to renderer/light (e.g. after a resize or DPR change). */
    reapply() {
      appliedFoliage = null;
      apply('reapply');
    },
    /** Drop the partial window (call after loading screens / room transitions). */
    resetWindow() {
      resetWindow();
    },
    /** @param {unknown} on */
    setEnabled(on) {
      enabled = Boolean(on);
      resetWindow();
    },
    get enabled() {
      return enabled;
    },
    /** @returns {AdaptiveQualityState} */
    getState: () => ({
      level,
      name: levels[level].name,
      override,
      enabled,
      lastAvgMs,
      pixelRatio: pixelRatioFor(levels[level]),
      shadows: levels[level].shadows,
      shadowMapSize: levels[level].shadowMapSize,
      foliage: levels[level].foliage,
    }),
  };

  // Push the initial level (fixed override or 'high' for auto) to the renderer right away.
  apply('init');
  return api;
}

/**
 * @param {unknown} value
 * @returns {QualityOverride}
 */
export function normalizeOverride(value) {
  if (value === 'balanced') return 'medium';
  return /** @type {readonly unknown[]} */ (QUALITY_OVERRIDES).includes(value)
    ? /** @type {QualityOverride} */ (value)
    : 'auto';
}
