import * as THREE from 'three';
import { BALL_PALETTES, getPalette, _resolveSafeVec } from './helpers.js';

// BattleVfxController: send-out, faint and capture sequence effects.
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const lifecycleMethods = {
  /** Dramatic send-out emergence pillar + elemental flash (upgraded for Legendaries). */
  playSendOut(pos, type = 'Normal', { isLegendary = false, animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(pos, false);
    const pal = getPalette(type);
    const durScale = animOff ? 0.32 : 1.0;

    this.vfx.spawnAuraPillar(ground, {
      style: type,
      color: pal[0],
      secondaryColor: isLegendary ? 0xfef08a : pal[1],
      radius: isLegendary ? 1.25 : 0.95,
      height: isLegendary ? 3.2 : 2.25,
      duration: (isLegendary ? 0.85 : 0.6) * durScale,
      direction: 'up',
      rings: isLegendary ? 5 : 3,
      hdrBoost: isLegendary ? 1.32 : 1.24,
    });

    this.vfx.spawnShockwave(ground, {
      style: type,
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.2,
      endRadius: isLegendary ? 2.9 : 2.1,
      duration: 0.46 * durScale,
      hdrBoost: isLegendary ? 1.32 : 1.24,
    });

    this.vfx.spawnParticles({
      origin: center,
      style: type,
      colors: pal,
      count: animOff ? 10 : isLegendary ? 42 : 24,
      speed: isLegendary ? 5.6 : 4.2,
      upward: 1.6,
      life: 0.58 * durScale,
      layer: 'spark',
      hdrBoost: isLegendary ? 1.32 : 1.26,
    });

    this.vfx.spawnLightFlash(center, pal[0], {
      intensity: isLegendary ? 9.5 : 6.0,
      distance: isLegendary ? 12 : 8.5,
      duration: 0.4 * durScale,
    });

    if (isLegendary) {
      if (!animOff) {
        this._schedule(0.1, () => {
          this.vfx?.spawnShockwave(ground, {
            style: 'Evolve',
            color: 0xfef08a,
            startRadius: 0.25,
            endRadius: 3.4,
            duration: 0.55,
            hdrBoost: 1.34,
          });
        });
      }
      this._shake(animOff ? 0.08 : 0.24, 0.36 * durScale);
      this._pulseLight(pal[0], 0.3, 0.45 * durScale);
      this._cameraPulse(-3.5, 0.35 * durScale);
    }
  },

  /** Creature fainting dissolve burst. */
  playFaint(pos, type = 'Normal', { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(pos, false);
    const pal = getPalette(type);
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnShockwave(ground, {
      style: type,
      color: pal[1],
      startRadius: 0.3,
      endRadius: 1.75,
      duration: 0.42 * durScale,
      opacity: 0.72,
      hdrBoost: 1.16,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: type,
      colors: pal,
      count: animOff ? 8 : 22,
      speed: 2.8,
      upward: -0.4,
      gravity: 1.2,
      life: 0.62 * durScale,
      layer: 'glow',
      hdrBoost: 1.18,
    });
    this.vfx.spawnParticles({
      origin: ground,
      style: 'Normal',
      count: animOff ? 5 : 12,
      speed: 2.2,
      gravity: -0.5,
      life: 0.65 * durScale,
      size: 0.38,
      sizeEnd: 0.74,
      layer: 'smoke',
    });
    this.vfx.spawnLightFlash(center, pal[1], { intensity: 3.8, distance: 6.5, duration: 0.3 * durScale });
  },

  /** Pokeball throw arc trail. */
  playCaptureThrow(fromPos, toPos, { ballId = 'joeball', animOff = false } = {}) {
    if (!this.vfx) return;
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    const pal = BALL_PALETTES[ballId] || BALL_PALETTES.joeball;
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnLightFlash(from, pal[0], { intensity: 4.5, distance: 6, duration: 0.22 * durScale });
    const trailSteps = animOff ? 3 : 6;
    for (let i = 0; i < trailSteps; i++) {
      const t = i / trailSteps;
      this._schedule(t * 0.28 * durScale, () => {
        const p = new THREE.Vector3().lerpVectors(from, to, t);
        p.y += Math.sin(t * Math.PI) * 1.05;
        this.vfx?.spawnParticles({
          origin: p,
          style: 'Catch',
          colors: pal,
          count: animOff ? 2 : 5,
          speed: 1.4,
          gravity: -0.4,
          life: 0.32 * durScale,
          size: 0.22,
          layer: 'glow',
          hdrBoost: 1.26,
        });
      });
    }
  },

  /** Pokeball opening & digitizing wild creature into ball. */
  playCaptureAbsorb(pos, { ballId = 'joeball', animOff = false } = {}) {
    if (!this.vfx) return;
    const { center } = this._splitPos(pos, false);
    const pal = BALL_PALETTES[ballId] || BALL_PALETTES.joeball;
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnDome(center, {
      style: 'Catch',
      color: pal[0],
      startRadius: 1.38,
      endRadius: 0.14,
      duration: 0.46 * durScale,
      opacity: 0.9,
      hdrBoost: 1.3,
    });
    this.vfx.spawnShockwave(center, {
      style: 'Catch',
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.18,
      endRadius: 1.9,
      duration: 0.38 * durScale,
      hdrBoost: 1.28,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: 'Catch',
      colors: pal,
      count: animOff ? 10 : 28,
      speed: 4.4,
      swirl: 5.5,
      life: 0.45 * durScale,
      layer: 'spark',
      hdrBoost: 1.28,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 7.5, distance: 9, duration: 0.32 * durScale });
  },

  /** Rhythmic wobble tension ring & sparks. */
  playCaptureWobble(pos, wobbleIndex = 0, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground } = this._splitPos(pos, false);
    const ringCenter = ground.clone().add(new THREE.Vector3(0, 0.22, 0));
    const durScale = animOff ? 0.38 : 1.0;
    const heat = 1 + Math.min(2, wobbleIndex) * 0.25;
    const boost = 1.18 + Math.min(2, wobbleIndex) * 0.06;

    this.vfx.spawnShockwave(ringCenter, {
      style: 'Catch',
      color: wobbleIndex >= 2 ? 0xfacc15 : 0xfef08a,
      startRadius: 0.16,
      endRadius: 0.95 * heat,
      duration: 0.28 * durScale,
      hdrBoost: boost,
    });
    this.vfx.spawnParticles({
      origin: ringCenter,
      style: 'Catch',
      count: animOff ? 4 : 8 + wobbleIndex * 3,
      speed: 2.6 * heat,
      upward: 1.4,
      life: 0.34 * durScale,
      layer: 'spark',
      hdrBoost: boost,
    });
  },

  /** Celebratory golden starburst & aura on capture success. */
  playCaptureSuccess(pos, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground } = this._splitPos(pos, false);
    const burstPos = ground.clone().add(new THREE.Vector3(0, 0.32, 0));
    const durScale = animOff ? 0.38 : 1.0;

    this.vfx.spawnAuraPillar(ground, {
      style: 'Catch',
      color: 0xfacc15,
      secondaryColor: 0xffffff,
      radius: 0.95,
      height: 2.4,
      duration: 0.72 * durScale,
      direction: 'up',
      rings: 3,
      hdrBoost: 1.32,
    });
    this.vfx.spawnShockwave(burstPos, {
      style: 'Catch',
      color: 0xfef08a,
      startRadius: 0.2,
      endRadius: 2.5,
      duration: 0.5 * durScale,
      hdrBoost: 1.34,
    });
    // 3 iconic celebratory stars bursting upward
    const starOffsets = [
      new THREE.Vector3(-0.65, 1.35, 0.2),
      new THREE.Vector3(0.0, 1.65, -0.15),
      new THREE.Vector3(0.65, 1.35, 0.2),
    ];
    for (let i = 0; i < starOffsets.length; i++) {
      this.vfx.spawnProjectile(burstPos, burstPos.clone().add(starOffsets[i]), {
        style: 'Catch',
        color: 0xfef08a,
        size: 0.22,
        arcHeight: 0.45,
        duration: 0.42 * durScale,
        trailRate: 35,
        shape: 'star',
        spin: 12,
        count: 1,
        hdrBoost: 1.34,
      });
    }
    this.vfx.spawnParticles({
      origin: burstPos,
      style: 'Catch',
      count: animOff ? 12 : 34,
      speed: 5.2,
      upward: 2.0,
      life: 0.75 * durScale,
      layer: 'spark',
      hdrBoost: 1.34,
    });
    this.vfx.spawnLightFlash(burstPos, 0xfef08a, { intensity: 8.5, distance: 10, duration: 0.45 * durScale });
    this._pulseLight(0xfacc15, 0.18, 0.45 * durScale);
  },

  /** Shatter burst when wild creature breaks free from Pokeball. */
  playCaptureBreakout(pos, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { center } = this._splitPos(pos, false);
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnDome(center, {
      style: 'Fire',
      color: 0xef4444,
      startRadius: 0.2,
      endRadius: 1.65,
      duration: 0.36 * durScale,
      opacity: 0.85,
      hdrBoost: 1.3,
    });
    this.vfx.spawnShockwave(center, {
      style: 'Normal',
      color: 0xffffff,
      startRadius: 0.2,
      endRadius: 2.2,
      duration: 0.38 * durScale,
      hdrBoost: 1.3,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: 'Fire',
      colors: [0xef4444, 0xffffff, 0xfbbf24],
      count: animOff ? 10 : 28,
      speed: 5.8,
      life: 0.46 * durScale,
      layer: 'spark',
      hdrBoost: 1.3,
    });
    this.vfx.spawnLightFlash(center, 0xffffff, { intensity: 7.0, distance: 9, duration: 0.3 * durScale });
    this._shake(animOff ? 0.06 : 0.16, 0.22 * durScale);
  },
};
