/**
 * Main loop: per-frame simulation (tick), rendering (renderFrame) and requestAnimationFrame driver.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import { input } from '../engine/input.js';
import { FIXED_STEP_DT, IS_FIXED_STEP } from '../engine/testMode.js';
import { G } from './context.js';
import { aq, camera, getCurrentShadowBound, renderer, scene, sun, vfx } from './scene.js';
import { state } from './state.js';
import { gameState, GS } from './gameState.js';
import { shouldUpdateShadowMap } from './shadowPolicy.js';
import './overlays.js'; // wires the machine's overlay / cutscene probes

export const clock = new THREE.Clock();

const OVERLAY_RENDER_INTERVAL_MS = 100; // ~10 Hz backdrop while an overlay pauses gameplay
const DYNAMIC_SHADOW_INTERVAL_MS = 100; // ~10 Hz idle shadow refresh when player is stationary

let wasHidden = false;
let wasOverlayPaused = false;
let forceNextRender = false;
let forceNextShadowUpdate = true;
let lastOverlayRenderMs = 0;
let lastDynamicShadowMs = 0;

let lastShadowMode = null;
let lastShadowRoomId = null;
let lastShadowBound = null;
let lastShadowMapSize = 0;
let lastSunX = NaN;
let lastSunY = NaN;
let lastSunZ = NaN;
let lastTargetX = NaN;
let lastTargetY = NaN;
let lastTargetZ = NaN;
let lastTrainerX = NaN;
let lastTrainerZ = NaN;

const _sunTarget = new THREE.Vector3();
const _sunOffset = new THREE.Vector3();
const _lightDir = new THREE.Vector3();
const _lightRight = new THREE.Vector3();
const _lightUp = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !IS_FIXED_STEP) {
      // Discard delta accumulated while hidden so returning doesn't jump or trip AQ.
      clock.getDelta();
      aq.resetWindow();
      wasHidden = false;
      forceNextRender = true;
      forceNextShadowUpdate = true;
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => {
    forceNextRender = true;
    forceNextShadowUpdate = true;
  });
}

/**
 * Snap the directional sun target and position in light-space to shadow-map texel
 * increments so camera/player movement never causes shadow-edge swimming.
 */
function snapSunToShadowTexels(target, offset) {
  const bound = getCurrentShadowBound();
  const mapSize = sun.shadow.mapSize?.x || 2048;
  const texelSize = (bound * 2) / mapSize;
  if (!(texelSize > 0)) {
    sun.target.position.copy(target);
    sun.position.copy(target).add(offset);
    return;
  }

  _lightDir.copy(offset).normalize();
  _lightRight.crossVectors(_worldUp, _lightDir);
  if (_lightRight.lengthSq() < 1e-6) {
    _lightRight.set(1, 0, 0);
  } else {
    _lightRight.normalize();
  }
  _lightUp.crossVectors(_lightDir, _lightRight);

  const u = Math.round(target.dot(_lightRight) / texelSize) * texelSize;
  const v = Math.round(target.dot(_lightUp) / texelSize) * texelSize;
  const w = target.dot(_lightDir);

  sun.target.position
    .set(0, 0, 0)
    .addScaledVector(_lightRight, u)
    .addScaledVector(_lightUp, v)
    .addScaledVector(_lightDir, w);
  sun.position.copy(sun.target.position).add(offset);
}

/** All per-frame simulation/update logic (no rendering). */
export function tick(dt, elapsed) {
  if (state.mode === 'OPENING') {
    G.openingIntro?.update(dt, elapsed);
  } else if (state.mode === 'PROF_INTRO') {
    G.profIntro?.update(dt, elapsed);
  } else if (state.mode === 'STARTER') {
    G.starterUI?.update(dt, elapsed);
  } else if (state.mode === 'OVERWORLD') {
    state.playTimeSec += dt;
    // Transitions and field scripts (Nurse heal, fishing cast, HM use, fades) freeze movement.
    if (gameState.shouldFreezePlayer()) input.releaseAll();
    if (gameState.canUpdateWorld()) {
      G.overworld?.update(dt, elapsed);
      if (G.minimap && (!G.minimap.shouldRender || G.minimap.shouldRender())) {
        G.minimap.render(G.overworld?.getMinimapState(), true);
      }
    } else if (G.joedexUI?.isOpen) {
      G.joedexUI.update(dt);
    }
  } else if (state.mode === 'INTERIOR') {
    state.playTimeSec += dt;
    if (gameState.shouldFreezePlayer()) input.releaseAll();
    if (gameState.canUpdateWorld()) {
      G.interiors?.update(dt, elapsed);
    } else if (G.joedexUI?.isOpen) {
      G.joedexUI.update(dt);
    }
  } else if (state.mode === 'BATTLE') {
    G.battle?.update(dt);
  } else if (state.mode === 'EVOLUTION') {
    G.evolutionUI?.update(dt);
  }

  // Script-hold watchdog + deferred-save flush (see src/game/gameState.js).
  gameState.update(dt);
  vfx.update(dt);
}

function renderFrame(nowMs = 0, overlayPaused = false) {
  // Keep directional sun shadow centered on active camera region, snapped to shadow texels
  let hasSunTarget = true;
  if (state.mode === 'OPENING') {
    _sunTarget.set(0, 120, 0);
    _sunOffset.set(16, 28, 16);
  } else if (state.mode === 'PROF_INTRO') {
    _sunTarget.set(0, 160, 0);
    _sunOffset.set(14, 26, 14);
  } else if (state.mode === 'STARTER') {
    _sunTarget.set(0, 40, 0);
    _sunOffset.set(16, 28, 16);
  } else if (state.mode === 'BATTLE') {
    _sunTarget.set(0, 80, 0);
    _sunOffset.set(16, 34, 16);
  } else if (state.mode === 'INTERIOR' && G.interiors?.trainerPos) {
    _sunTarget.copy(G.interiors.trainerPos);
    _sunOffset.set(18, 32, 16);
  } else if (G.overworld?.trainerPos) {
    _sunTarget.copy(G.overworld.trainerPos);
    _sunOffset.set(24, 38, 20);
  } else {
    hasSunTarget = false;
  }

  if (hasSunTarget) {
    snapSunToShadowTexels(_sunTarget, _sunOffset);
  }
  sun.target.updateMatrixWorld();

  if (renderer.shadowMap.enabled) {
    const roomId = state.mode === 'INTERIOR' ? G.interiors?.activeRoomId ?? null : null;
    const bound = getCurrentShadowBound();
    const mapSize = sun.shadow.mapSize?.x || 2048;
    const sunMoved =
      Math.abs(sun.position.x - lastSunX) > 1e-4 ||
      Math.abs(sun.position.y - lastSunY) > 1e-4 ||
      Math.abs(sun.position.z - lastSunZ) > 1e-4 ||
      Math.abs(sun.target.position.x - lastTargetX) > 1e-4 ||
      Math.abs(sun.target.position.y - lastTargetY) > 1e-4 ||
      Math.abs(sun.target.position.z - lastTargetZ) > 1e-4;

    const trainerPos =
      state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
    const tx = trainerPos ? trainerPos.x : NaN;
    const tz = trainerPos ? trainerPos.z : NaN;
    const trainerMoved =
      Number.isFinite(tx) &&
      Number.isFinite(tz) &&
      (Math.abs(tx - lastTrainerX) > 0.01 || Math.abs(tz - lastTrainerZ) > 0.01);

    const isAnimatedScene =
      state.mode === 'OPENING' ||
      state.mode === 'PROF_INTRO' ||
      state.mode === 'STARTER' ||
      state.mode === 'BATTLE' ||
      Boolean(G.overworld?.cutscene?.isActive || G.interiors?.cutscene?.isActive);

    const hasMovingShadowCasters =
      state.mode === 'INTERIOR'
        ? Boolean(G.interiors?._trainerApproach)
        : state.mode === 'OVERWORLD'
          ? Boolean(G.overworld?._nearbyTrainers?.some?.((t) => t?.isMoving || t?.walking))
          : false;

    if (
      shouldUpdateShadowMap({
        forceUpdate: forceNextShadowUpdate,
        isFixedStep: IS_FIXED_STEP,
        modeChanged: state.mode !== lastShadowMode,
        roomChanged: roomId !== lastShadowRoomId,
        boundChanged: bound !== lastShadowBound,
        mapSizeChanged: mapSize !== lastShadowMapSize,
        sunMoved,
        trainerMoved,
        isAnimatedScene,
        hasMovingShadowCasters,
        overlayPaused,
        nowMs,
        lastDynamicShadowMs,
        dynamicIntervalMs: DYNAMIC_SHADOW_INTERVAL_MS,
      })
    ) {
      renderer.shadowMap.needsUpdate = true;
      forceNextShadowUpdate = false;
      lastDynamicShadowMs = nowMs;
      lastShadowMode = state.mode;
      lastShadowRoomId = roomId;
      lastShadowBound = bound;
      lastShadowMapSize = mapSize;
      lastSunX = sun.position.x;
      lastSunY = sun.position.y;
      lastSunZ = sun.position.z;
      lastTargetX = sun.target.position.x;
      lastTargetY = sun.target.position.y;
      lastTargetZ = sun.target.position.z;
      lastTrainerX = tx;
      lastTrainerZ = tz;
    }
  }

  renderer.render(scene, camera);
}

export function animate() {
  requestAnimationFrame(animate);

  if (!IS_FIXED_STEP && typeof document !== 'undefined' && document.hidden) {
    wasHidden = true;
    return;
  }

  let realDt;
  if (wasHidden && !IS_FIXED_STEP) {
    wasHidden = false;
    clock.getDelta();
    aq.resetWindow();
    realDt = 0;
    forceNextRender = true;
    forceNextShadowUpdate = true;
  } else {
    realDt = clock.getDelta();
  }

  const overlayPaused = !IS_FIXED_STEP && gameState.current() === GS.OVERLAY;
  if (overlayPaused !== wasOverlayPaused) {
    wasOverlayPaused = overlayPaused;
    forceNextRender = true;
    if (!overlayPaused) {
      aq.resetWindow();
      forceNextShadowUpdate = true;
    }
  }

  if (!overlayPaused && realDt > 0) {
    aq.sample(realDt);
  }

  let dt;
  if (IS_FIXED_STEP) {
    // Deterministic loop for e2e runs: one fixed sim step per rendered frame.
    dt = FIXED_STEP_DT;
    G.testTimeOffset += FIXED_STEP_DT - realDt;
  } else {
    dt = Math.min(0.05, realDt);
  }
  tick(dt, clock.elapsedTime + G.testTimeOffset);

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let shouldRender = true;
  if (overlayPaused && !forceNextRender) {
    shouldRender = nowMs - lastOverlayRenderMs >= OVERLAY_RENDER_INTERVAL_MS;
  }
  if (shouldRender) {
    forceNextRender = false;
    if (overlayPaused) lastOverlayRenderMs = nowMs;
    renderFrame(nowMs, overlayPaused);
  }
}
