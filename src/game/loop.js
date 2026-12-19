/**
 * Main loop: per-frame simulation (tick), rendering (renderFrame) and requestAnimationFrame driver.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import { input } from '../engine/input.js';
import { FIXED_STEP_DT, IS_FIXED_STEP } from '../engine/testMode.js';
import { G } from './context.js';
import { aq, camera, renderer, scene, sun, vfx } from './scene.js';
import { state } from './state.js';
import { isOverlayOpen } from './overlays.js';

export const clock = new THREE.Clock();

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
    // Scripted field sequences (Nurse heal, fishing cast, fades) freeze player movement.
    if ((G.isRoomTransitioning || G.fishingBusy || G.isBattleTransitioning) && !G.overworld?.cutscene?.isActive) {
      input.releaseAll();
    }
    if (G.overworld?.cutscene?.isActive || !isOverlayOpen()) {
      G.overworld?.update(dt, elapsed);
      if (G.minimap && (!G.minimap.shouldRender || G.minimap.shouldRender())) {
        G.minimap.render(G.overworld?.getMinimapState(), true);
      }
    } else if (G.joedexUI?.isOpen) {
      G.joedexUI.update(dt);
    }
  } else if (state.mode === 'INTERIOR') {
    state.playTimeSec += dt;
    if ((G.isRoomTransitioning || G.fishingBusy || G.isBattleTransitioning) && !G.interiors?.cutscene?.isActive) {
      input.releaseAll();
    }
    if (G.interiors?.cutscene?.isActive || !isOverlayOpen()) {
      G.interiors?.update(dt, elapsed);
    } else if (G.joedexUI?.isOpen) {
      G.joedexUI.update(dt);
    }
  } else if (state.mode === 'BATTLE') {
    G.battle?.update(dt);
  } else if (state.mode === 'EVOLUTION') {
    G.evolutionUI?.update(dt);
  }

  vfx.update(dt);
}

function renderFrame() {
  // Keep directional sun shadow centered on active camera region
  if (state.mode === 'OPENING') {
    sun.position.set(16, 148, 16);
    sun.target.position.set(0, 120, 0);
  } else if (state.mode === 'PROF_INTRO') {
    sun.position.set(14, 186, 14);
    sun.target.position.set(0, 160, 0);
  } else if (state.mode === 'STARTER') {
    sun.position.set(16, 68, 16);
    sun.target.position.set(0, 40, 0);
  } else if (state.mode === 'BATTLE') {
    sun.position.set(16, 114, 16);
    sun.target.position.set(0, 80, 0);
  } else if (state.mode === 'INTERIOR' && G.interiors?.trainerPos) {
    sun.position.set(G.interiors.trainerPos.x + 18, G.interiors.trainerPos.y + 32, G.interiors.trainerPos.z + 16);
    sun.target.position.copy(G.interiors.trainerPos);
  } else if (G.overworld?.trainerPos) {
    sun.position.set(G.overworld.trainerPos.x + 24, G.overworld.trainerPos.y + 38, G.overworld.trainerPos.z + 20);
    sun.target.position.copy(G.overworld.trainerPos);
  }
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

export function animate() {
  requestAnimationFrame(animate);
  const realDt = clock.getDelta();
  aq.sample(realDt);
  let dt;
  if (IS_FIXED_STEP) {
    // Deterministic loop for e2e runs: one fixed sim step per rendered frame.
    dt = FIXED_STEP_DT;
    G.testTimeOffset += FIXED_STEP_DT - realDt;
  } else {
    dt = Math.min(0.05, realDt);
  }
  tick(dt, clock.elapsedTime + G.testTimeOffset);
  renderFrame();
}
