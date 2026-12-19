import * as THREE from 'three';
import { getPalette, _resolveSafeVec } from './helpers.js';

// BattleVfxController: move charge-up and windup effects.
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const windupMethods = {
  /** Beat 0 (2-turn charge turn: Fly, Dig, Solar Beam, Skull Bash, Razor Wind, Sky Attack, Bide). */
  playChargeEffect(move, fromPos, toPos, { animOff = false } = {}) {
    const bespokeRes = this.bespoke?.playBespoke('charge', move, fromPos, toPos || fromPos, { animOff });
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(fromPos, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.34 : 1.0;

    if (bespokeRes?.handled) {
      if (sig === 'dig') {
        this._shake(animOff ? 0.04 : 0.1, 0.22 * durScale);
      } else {
        this.vfx.spawnLightFlash(ground, pal[0], {
          intensity: 1.7,
          distance: 5.5,
          duration: 0.22 * durScale,
        });
      }
      return;
    }

    if (sig === 'solarbeam') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Grass',
        color: 0x4ade80,
        secondaryColor: 0xfef08a,
        radius: 1.05,
        height: 2.5,
        duration: animOff ? 0.25 : 0.72,
        direction: 'up',
        rings: animOff ? 2 : 4,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Grass',
        colors: [0xfef08a, 0x4ade80, 0xffffff],
        count: animOff ? 10 : 28,
        speed: 2.6,
        spread: 1.2,
        life: animOff ? 0.26 : 0.68,
        size: 0.34,
        sizeEnd: 0.04,
        gravity: -1.4,
        swirl: 5.5,
        radius: 0.9,
        layer: 'glow',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 5.5, distance: 8, duration: animOff ? 0.16 : 0.45 });
      return;
    }

    if (sig === 'fly' || sig === 'skyattack') {
      this.vfx.spawnShockwave(ground, {
        style: 'Flying',
        startRadius: 0.22,
        endRadius: 2.1,
        duration: animOff ? 0.16 : 0.44,
        hdrBoost: 1.24,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Flying',
        count: animOff ? 8 : 22,
        speed: 4.5,
        upward: 2.6,
        gravity: -0.6,
        swirl: 4.2,
        life: animOff ? 0.2 : 0.55,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      return;
    }

    if (sig === 'dig') {
      this.vfx.spawnGroundCrack(ground, {
        style: 'Ground',
        radius: 1.35,
        duration: animOff ? 0.22 : 0.58,
        spikes: 7,
        hdrBoost: 1.18,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 8 : 20,
        speed: 3.4,
        upward: 1.8,
        gravity: 6.5,
        life: animOff ? 0.2 : 0.55,
        layer: 'shard',
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 6 : 14,
        speed: 2.2,
        upward: 0.9,
        gravity: -0.4,
        life: animOff ? 0.22 : 0.6,
        size: 0.38,
        sizeEnd: 0.72,
        layer: 'smoke',
      });
      return;
    }

    // Bide / Skull Bash / Razor Wind / generic charge
    this.vfx.spawnAuraPillar(ground, {
      style: info.style,
      color: pal[0],
      secondaryColor: pal[1],
      radius: 0.95,
      height: 2.1,
      duration: animOff ? 0.22 : 0.64,
      direction: 'up',
      rings: 3,
      hdrBoost: 1.22,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: info.style,
      count: animOff ? 8 : 22,
      speed: 2.8,
      swirl: 4.5,
      radius: 0.75,
      gravity: -0.8,
      life: animOff ? 0.22 : 0.56,
      layer: 'glow',
      hdrBoost: 1.25,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 4.5, distance: 7, duration: animOff ? 0.15 : 0.36 });
  },

  /** Beat 1: Move windup at attacker right before launch/travel. */
  playMoveWindup(move, fromPos, toPos, { animOff = false } = {}) {
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    this._lastMoveFromPos = from.clone();
    this._lastMoveToPos = to.clone();

    const bespokeRes = this.bespoke?.playBespoke('windup', move, from, to, { animOff });
    if (!this.vfx) return;

    const { ground, center } = this._splitPos(from, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.34 : 1.0;

    if (bespokeRes?.handled) {
      const windupLayer =
        info.style === 'Rock' ||
        info.style === 'Ground' ||
        info.style === 'Ice' ||
        info.archetype === 'heavy_strike'
          ? 'shard'
          : 'spark';
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 3 : 6,
        speed: 1.8,
        spread: 0.65,
        swirl: 3.4,
        gravity: windupLayer === 'shard' ? 1.5 : -0.4,
        life: 0.22 * durScale,
        size: windupLayer === 'shard' ? 0.36 : 0.22,
        sizeEnd: 0.04,
        radius: 0.55,
        layer: windupLayer,
        hdrBoost: 1.0,
      });
      if (info.archetype === 'explosion') {
        this._pulseLight(0xff551a, 0.24, 0.36 * durScale);
        this._shake(animOff ? 0.06 : 0.14, 0.24 * durScale);
      } else if (sig === 'thunder') {
        this._pulseLight(0xfacc15, 0.26, 0.38 * durScale);
      } else if (sig === 'earthquake' || sig === 'fissure') {
        this._shake(animOff ? 0.05 : 0.1, 0.2 * durScale);
      }
      this.vfx.spawnLightFlash(ground, pal[0], {
        intensity: 1.4 * Math.min(1.2, info.intensity),
        distance: 5.0,
        duration: 0.18 * durScale,
      });
      return;
    }

    if (info.archetype === 'explosion') {
      this._pulseLight(0xff551a, 0.38, animOff ? 0.18 : 0.45);
      this._shake(animOff ? 0.08 : 0.18, animOff ? 0.12 : 0.3);
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 8 : 20,
        speed: 3.4,
        swirl: 6.0,
        life: animOff ? 0.14 : 0.34,
        layer: 'spark',
        hdrBoost: 1.24,
      });
      return;
    }

    if (sig === 'thunder') {
      this._pulseLight(0xfacc15, 0.42, animOff ? 0.18 : 0.55);
      this.vfx.spawnLightning(center, center.clone().add(new THREE.Vector3(0, 1.3, 0)), {
        style: 'Electric',
        branches: 2,
        segments: 7,
        jitter: 0.25,
        width: 0.06,
        duration: animOff ? 0.1 : 0.24,
        hdrBoost: 1.32,
      });
      this.vfx.spawnLightFlash(center, 0xfacc15, { intensity: 5.5, distance: 8, duration: animOff ? 0.1 : 0.26 });
      return;
    }

    if (sig === 'earthquake' || sig === 'fissure') {
      this._shake(animOff ? 0.06 : 0.12, animOff ? 0.1 : 0.24);
      this.vfx.spawnShockwave(ground, {
        style: 'Ground',
        startRadius: 0.25,
        endRadius: 1.55,
        duration: animOff ? 0.12 : 0.28,
        hdrBoost: 1.2,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 6 : 14,
        speed: 2.4,
        upward: 1.0,
        gravity: 3.5,
        life: animOff ? 0.14 : 0.34,
        size: 0.34,
        sizeEnd: 0.68,
        layer: 'smoke',
      });
      return;
    }

    if (sig === 'solarbeam' || sig === 'hyperbeam') {
      this._pulseLight(pal[0], 0.28, animOff ? 0.14 : 0.38);
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[1],
        startRadius: 1.05,
        endRadius: 0.18,
        duration: animOff ? 0.12 : 0.28,
        normal: to.clone().sub(from).normalize(),
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : 20,
        speed: 2.8,
        swirl: 5.0,
        life: animOff ? 0.12 : 0.3,
        layer: 'glow',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, pal[2], { intensity: 6.5, distance: 8.5, duration: animOff ? 0.1 : 0.26 });
      return;
    }

    // Standard elemental/physical windup
    const dir = to.clone().sub(from).normalize();
    this.vfx.spawnShockwave(center, {
      style: info.style,
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.16,
      endRadius: 0.95 * info.intensity,
      duration: animOff ? 0.1 : 0.24,
      normal: info.isContact ? dir : null,
      hdrBoost: 1.22,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: info.style,
      colors: pal,
      count: animOff ? 6 : 14,
      speed: 2.8 * info.intensity,
      swirl: info.archetype === 'storm' ? 4.5 : 1.5,
      life: animOff ? 0.12 : 0.28,
      size: 0.26,
      layer: info.archetype === 'heavy_strike' ? 'spark' : 'glow',
      hdrBoost: 1.24,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 4.0 * info.intensity, distance: 6.5, duration: animOff ? 0.09 : 0.22 });
  },
};
