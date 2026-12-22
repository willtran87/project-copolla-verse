// @ts-check
/**
 * Pure static shadow-map baking policy.
 *
 * When no camera/sun/bounds/mode/room change occurred and the player is stationary:
 * - Animated scenes (OPENING, PROF_INTRO, STARTER, BATTLE, active cutscenes) keep refreshing.
 * - Quiet OVERWORLD / INTERIOR scenes bake the shadow map ONCE until the trainer, sun,
 *   bounds, map size, room, or an actively moving nearby shadow caster changes.
 */

/**
 * @typedef {object} ShadowUpdateContext
 * @property {boolean} forceUpdate
 * @property {boolean} isFixedStep
 * @property {boolean} modeChanged
 * @property {boolean} roomChanged
 * @property {boolean} boundChanged
 * @property {boolean} mapSizeChanged
 * @property {boolean} sunMoved
 * @property {boolean} trainerMoved
 * @property {boolean} isAnimatedScene
 * @property {boolean} hasMovingShadowCasters
 * @property {boolean} overlayPaused
 * @property {number} nowMs
 * @property {number} lastDynamicShadowMs
 * @property {number} dynamicIntervalMs
 */

/**
 * Determine whether `renderer.shadowMap.needsUpdate` should be set for this frame.
 *
 * @param {ShadowUpdateContext} ctx
 * @returns {boolean}
 */
export function shouldUpdateShadowMap(ctx) {
  if (
    ctx.forceUpdate ||
    ctx.isFixedStep ||
    ctx.modeChanged ||
    ctx.roomChanged ||
    ctx.boundChanged ||
    ctx.mapSizeChanged ||
    ctx.sunMoved ||
    ctx.trainerMoved
  ) {
    return true;
  }

  if (ctx.overlayPaused) {
    return false;
  }

  if (!ctx.isAnimatedScene && !ctx.hasMovingShadowCasters) {
    return false;
  }

  return ctx.nowMs - ctx.lastDynamicShadowMs >= ctx.dynamicIntervalMs;
}
