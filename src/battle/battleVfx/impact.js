import * as THREE from 'three';
import { getPalette } from './helpers.js';

// BattleVfxController: move impact effects (per style and signature move).
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const impactMethods = {
  /** Beat 3: Impact choreography scaled by move power, Crit, Super Effective, OHKO, Explosion. */
  playMoveImpact(
    move,
    toPos,
    { eff = 1, crit = false, hitIndex = 0, totalHits = 1, isOhko = false, isExplode = false, animOff = false } = {}
  ) {
    const { ground, center } = this._splitPos(toPos, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.32 : 1.0;

    const isSuper = eff > 1.05;
    const isResist = eff > 0 && eff < 0.95;
    const multiScale = totalHits > 1 ? 0.72 : 1.0;
    const effScale = isSuper ? 1.28 : isResist ? 0.76 : 1.0;
    const critScale = crit ? 1.25 : 1.0;
    const impactScale = info.intensity * multiScale * effScale * critScale;

    // Direction normal for tilted shockwaves
    const atkDir = this._lastMoveFromPos
      ? center.clone().sub(this._lastMoveFromPos).normalize()
      : new THREE.Vector3(1, 0.2, -1).normalize();

    const fallbackFrom = center.clone().add(new THREE.Vector3(-1, -0.2, 1));
    const bespokeRes = this.bespoke?.playBespoke('impact', move, this._lastMoveFromPos || fallbackFrom, toPos, {
      eff,
      crit,
      hitIndex,
      totalHits,
      isOhko,
      isExplode,
      animOff,
    });

    if (!this.vfx) return;

    if (bespokeRes?.handled) {
      const impactCount = animOff
        ? 5
        : Math.min(14, Math.max(8, Math.round(10 * Math.min(1.4, effScale * critScale))));
      const isShardStyle =
        info.style === 'Rock' ||
        info.style === 'Ground' ||
        info.style === 'Ice' ||
        info.archetype === 'heavy_strike' ||
        info.archetype === 'earth' ||
        (info.isContact && info.archetype !== 'slash' && info.style !== 'Electric');
      const isSmokeStyle =
        info.style === 'Fire' ||
        info.archetype === 'explosion' ||
        info.style === 'Poison' ||
        sig === 'smog';
      const impactLayer = crit
        ? 'spark'
        : isSmokeStyle
          ? 'smoke'
          : isShardStyle
            ? 'shard'
            : 'spark';
      const tiltNorm =
        crit
          ? new THREE.Vector3(atkDir.z, 0.75, -atkDir.x).normalize()
          : info.isContact
            ? atkDir
            : null;

      this.vfx.spawnShockwave(isShardStyle && info.archetype === 'earth' ? ground : center, {
        style: info.style,
        color: crit ? 0xfacc15 : pal[0],
        secondaryColor: pal[1],
        startRadius: 0.2,
        endRadius: Math.min(2.6, 1.85 * Math.min(1.4, impactScale)),
        duration: 0.36 * durScale,
        normal: tiltNorm,
        opacity: 0.72,
        thickness: 0.26,
        hdrBoost: 1.0,
      });

      this.vfx.spawnParticles({
        origin: impactLayer === 'shard' && info.archetype === 'earth' ? ground : center,
        style: info.style,
        colors: crit ? [0xfef08a, 0xef4444, pal[0]] : pal,
        count: impactCount,
        speed: impactLayer === 'smoke' ? 2.4 : 4.4 * Math.min(1.3, impactScale),
        spread: 1.15,
        upward: impactLayer === 'shard' ? 2.0 : 1.0,
        gravity: impactLayer === 'shard' ? 6.5 : impactLayer === 'smoke' ? -0.7 : 1.4,
        life: (impactLayer === 'smoke' ? 0.52 : 0.42) * durScale,
        size: impactLayer === 'shard' ? 0.48 : impactLayer === 'smoke' ? 0.34 : 0.24,
        sizeEnd: impactLayer === 'smoke' ? 0.66 : 0.04,
        layer: impactLayer,
        hdrBoost: 1.0,
      });

      this.vfx.spawnLightFlash(ground, pal[0], {
        intensity: 1.8 * Math.min(1.2, impactScale),
        distance: 6.0,
        duration: 0.2 * durScale,
      });
      if (isOhko) {
        this._shake(animOff ? 0.12 : 0.34, 0.42 * durScale);
        this._cameraPulse(-4.8, 0.32 * durScale);
        this._spawnJoeCritBurst(center, { isOhko: true, animOff });
      } else if (crit) {
        this._shake(animOff ? 0.08 : 0.2, 0.26 * durScale);
        this._cameraPulse(-3.4, 0.22 * durScale);
        this._spawnJoeCritBurst(center, { isOhko: false, animOff });
      } else if (isSuper && hitIndex === 0) {
        this._pulseLight(pal[0], 0.18, 0.28 * durScale);
        this._shake(animOff ? 0.05 : 0.14, 0.22 * durScale);
      } else if (
        info.archetype === 'explosion' ||
        sig === 'fireblast' ||
        sig === 'solarbeam' ||
        sig === 'hyperbeam' ||
        sig === 'earthquake' ||
        sig === 'fissure' ||
        sig === 'thunder'
      ) {
        this._shake(animOff ? 0.08 : 0.24 * Math.min(1.2, impactScale), 0.3 * durScale);
      } else {
        this._shake(animOff ? 0.04 : 0.12 * Math.min(1.2, impactScale), 0.2 * durScale);
      }
      return;
    }

    if (isExplode || info.archetype === 'explosion') {
      this.vfx.spawnDome(center, {
        style: 'Fire',
        color: 0xffb703,
        startRadius: 0.32,
        endRadius: 2.85,
        duration: 0.56 * durScale,
        hexPattern: false,
        opacity: 0.88,
        hdrBoost: 1.34,
      });
      const colors = [0xffffff, 0xffb703, 0xff551a];
      for (let i = 0; i < (animOff ? 2 : 3); i++) {
        this._schedule(i * 0.065 * durScale, () => {
          this.vfx?.spawnShockwave(center, {
            style: 'Fire',
            color: colors[i],
            startRadius: 0.2,
            endRadius: (2.4 + i * 0.65),
            duration: 0.45 * durScale,
            opacity: 0.95,
            thickness: 0.36,
            hdrBoost: 1.32,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 14 : 46,
        speed: 7.2,
        spread: 1.5,
        life: 0.65 * durScale,
        size: 0.38,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 8 : 26,
        speed: 3.4,
        spread: 1.4,
        gravity: -1.4,
        life: 0.8 * durScale,
        size: 0.54,
        sizeEnd: 0.95,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xffb703, { intensity: 11.0, distance: 14, duration: 0.48 * durScale });
      this._shake(animOff ? 0.14 : 0.42, 0.55 * durScale);
      this._cameraPulse(-5.5, 0.38 * durScale);
      this._pulseLight(0xff551a, 0.42, 0.5 * durScale);
    }
    // 2. SIGNATURE IMPACTS
    else if (sig === 'fireblast') {
      if (!animOff) this._spawnDaimonjiStar(center, 0.56, 1.35 * effScale);
      this.vfx.spawnAuraPillar(ground, {
        style: 'Fire',
        color: 0xff551a,
        secondaryColor: 0xfef08a,
        radius: 1.2 * effScale,
        height: 2.6,
        duration: 0.6 * durScale,
        direction: 'up',
        rings: 3,
        hdrBoost: 1.3,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Fire',
        startRadius: 0.24,
        endRadius: 2.7 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 12 : 34,
        speed: 5.8,
        life: 0.58 * durScale,
        layer: 'spark',
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 6 : 18,
        speed: 2.4,
        gravity: -1.5,
        life: 0.68 * durScale,
        size: 0.46,
        sizeEnd: 0.88,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xff551a, { intensity: 8.5, distance: 11, duration: 0.4 * durScale });
      this._shake(animOff ? 0.1 : 0.26, 0.34 * durScale);
      this._pulseLight(0xff551a, 0.28, 0.38 * durScale);
    } else if (sig === 'solarbeam') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Grass',
        color: 0x4ade80,
        secondaryColor: 0xfef08a,
        radius: 1.25 * effScale,
        height: 2.8,
        duration: 0.64 * durScale,
        direction: 'up',
        rings: 4,
        hdrBoost: 1.32,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Grass',
        color: 0xfef08a,
        startRadius: 0.22,
        endRadius: 2.8 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Grass',
        colors: [0xfef08a, 0x4ade80, 0xffffff],
        count: animOff ? 12 : 36,
        speed: 6.0,
        life: 0.6 * durScale,
        layer: 'spark',
        hdrBoost: 1.32,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.0, distance: 11, duration: 0.42 * durScale });
      this._shake(animOff ? 0.1 : 0.26, 0.34 * durScale);
    } else if (sig === 'earthquake' || sig === 'fissure') {
      this.vfx.spawnShockwave(ground, {
        style: 'Ground',
        startRadius: 0.3,
        endRadius: (sig === 'fissure' ? 3.2 : 2.75) * effScale,
        duration: 0.52 * durScale,
        hdrBoost: 1.24,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 10 : 28,
        speed: 5.5,
        upward: 2.8,
        gravity: 8.5,
        life: 0.62 * durScale,
        size: 0.24,
        layer: 'shard',
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 8 : 22,
        speed: 3.2,
        upward: 1.0,
        gravity: -0.5,
        life: 0.7 * durScale,
        size: 0.48,
        sizeEnd: 0.9,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xfbbf24, { intensity: 7.0, distance: 10, duration: 0.36 * durScale });
      this._shake(animOff ? 0.12 : 0.34, 0.45 * durScale);
      this._cameraPulse(-4.2, 0.3 * durScale);
    } else if (sig === 'thunder' || sig === 'thunderbolt' || sig === 'thundershock' || sig === 'thunderpunch') {
      this.vfx.spawnShockwave(center, {
        style: 'Electric',
        color: 0xfef08a,
        startRadius: 0.2,
        endRadius: 2.2 * impactScale,
        duration: 0.38 * durScale,
        hdrBoost: 1.34,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Electric',
        count: animOff ? 10 : Math.round(28 * multiScale),
        speed: 6.4,
        life: 0.45 * durScale,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.5, distance: 11, duration: 0.36 * durScale });
      this._shake(animOff ? 0.08 : 0.24 * impactScale, 0.3 * durScale);
    } else if (sig === 'psychic' || sig === 'psybeam' || sig === 'confusion' || sig === 'psywave' || sig === 'psychic_wave') {
      this.vfx.spawnShockwave(center, {
        style: 'Psychic',
        color: 0xec4899,
        secondaryColor: 0x67e8f9,
        startRadius: 0.2,
        endRadius: 2.2 * impactScale,
        duration: 0.42 * durScale,
        hdrBoost: 1.24,
      });
      if (!animOff) {
        this._schedule(0.075, () => {
          this.vfx?.spawnShockwave(center, {
            style: 'Psychic',
            color: 0x67e8f9,
            startRadius: 0.2,
            endRadius: 1.85 * impactScale,
            duration: 0.36,
            normal: atkDir,
            hdrBoost: 1.22,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Psychic',
        colors: [0xec4899, 0x67e8f9, 0xfce7f3],
        count: animOff ? 8 : 20,
        speed: 4.6,
        swirl: 5.5,
        life: 0.5 * durScale,
        layer: 'glow',
        hdrBoost: 1.24,
      });
      this.vfx.spawnLightFlash(center, 0xec4899, { intensity: 5.2, distance: 9, duration: 0.32 * durScale });
      this._shake(animOff ? 0.06 : 0.18 * impactScale, 0.28 * durScale);
      this._cameraPulse(-3.4, 0.26 * durScale);
    } else if (sig === 'hyperbeam') {
      this.vfx.spawnShockwave(center, {
        style: 'Normal',
        color: 0xffffff,
        secondaryColor: 0xf59e0b,
        startRadius: 0.25,
        endRadius: 2.75 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Normal',
        colors: [0xffffff, 0xfef08a, 0xf97316],
        count: animOff ? 10 : 28,
        speed: 6.2,
        life: 0.52 * durScale,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Normal',
        count: animOff ? 5 : 14,
        speed: 2.6,
        gravity: -0.9,
        life: 0.62 * durScale,
        size: 0.42,
        sizeEnd: 0.8,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 6.5, distance: 10.5, duration: 0.38 * durScale });
      this._shake(animOff ? 0.1 : 0.3, 0.38 * durScale);
      this._cameraPulse(-4.6, 0.32 * durScale);
    } else if (sig === 'dragonrage') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Dragon',
        color: 0x6366f1,
        secondaryColor: 0xfbbf24,
        radius: 1.1 * effScale,
        height: 2.4,
        duration: 0.56 * durScale,
        direction: 'up',
        rings: 3,
        hdrBoost: 1.3,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Dragon',
        color: 0x6366f1,
        secondaryColor: 0xfbbf24,
        startRadius: 0.22,
        endRadius: 2.4 * impactScale,
        duration: 0.44 * durScale,
        hdrBoost: 1.3,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Dragon',
        colors: [0x6366f1, 0xfbbf24, 0xffffff],
        count: animOff ? 10 : 28,
        speed: 5.4,
        life: 0.52 * durScale,
        layer: 'spark',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, 0x818cf8, { intensity: 7.5, distance: 10, duration: 0.36 * durScale });
      this._shake(animOff ? 0.08 : 0.22, 0.3 * durScale);
    } else if (sig === 'icebeam' || sig === 'blizzard' || sig === 'aurorabeam' || sig === 'icepunch') {
      this.vfx.spawnShockwave(center, {
        style: 'Ice',
        startRadius: 0.2,
        endRadius: 2.3 * impactScale,
        duration: 0.42 * durScale,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Ice',
        count: animOff ? 8 : 26,
        speed: 5.2,
        gravity: 3.5,
        life: 0.56 * durScale,
        size: 0.22,
        layer: 'shard',
        hdrBoost: 1.25,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Ice',
        count: animOff ? 6 : 18,
        speed: 2.2,
        gravity: -0.6,
        life: 0.68 * durScale,
        size: 0.42,
        sizeEnd: 0.82,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0x67e8f9, { intensity: 7.0, distance: 9.5, duration: 0.36 * durScale });
      this._shake(animOff ? 0.07 : 0.2 * impactScale, 0.28 * durScale);
    } else if (sig === 'hydropump' || sig === 'surf' || sig === 'waterfall' || sig === 'bubblebeam') {
      this.vfx.spawnShockwave(ground, {
        style: 'Water',
        startRadius: 0.25,
        endRadius: 2.5 * impactScale,
        duration: 0.44 * durScale,
        hdrBoost: 1.28,
      });
      if (!animOff) {
        this._schedule(0.08, () => {
          this.vfx?.spawnShockwave(ground, {
            style: 'Water',
            color: 0xbae6fd,
            startRadius: 0.2,
            endRadius: 1.95 * impactScale,
            duration: 0.38,
            hdrBoost: 1.24,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Water',
        count: animOff ? 10 : 30,
        speed: 5.4,
        upward: 1.8,
        gravity: 4.5,
        life: 0.56 * durScale,
        layer: 'glow',
        hdrBoost: 1.28,
      });
      this.vfx.spawnLightFlash(center, 0x38bdf8, { intensity: 6.8, distance: 9.5, duration: 0.34 * durScale });
      this._shake(animOff ? 0.07 : 0.22 * impactScale, 0.3 * durScale);
    } else if (info.archetype === 'slash') {
      const slashCount = sig === 'furyswipes' || sig === 'slash' || sig === 'razorleaf' ? 3 : 2;
      this.vfx.spawnSlash(center, {
        style: info.style,
        color: pal[0],
        coreColor: 0xffffff,
        count: animOff ? 1 : slashCount,
        radius: 1.05 * Math.min(1.25, impactScale),
        duration: 0.34 * durScale,
        spreadAngle: 0.72,
        hdrBoost: 1.3,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : Math.round(22 * multiScale),
        speed: 5.6,
        life: 0.42 * durScale,
        layer: 'spark',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, pal[0], { intensity: 5.5 * impactScale, distance: 8, duration: 0.26 * durScale });
      this._shake(animOff ? 0.06 : 0.16 * impactScale, 0.22 * durScale);
    } else if (info.archetype === 'drain') {
      this.vfx.spawnShockwave(center, {
        style: info.style,
        startRadius: 0.2,
        endRadius: 1.85 * impactScale,
        duration: 0.38 * durScale,
        hdrBoost: 1.26,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        count: animOff ? 8 : 20,
        speed: 4.2,
        life: 0.45 * durScale,
        layer: 'glow',
        hdrBoost: 1.26,
      });
      if (this._lastMoveFromPos) {
        this.vfx.spawnProjectile(center, this._lastMoveFromPos, {
          style: 'Heal',
          color: 0x4ade80,
          size: 0.16,
          arcHeight: 0.55,
          duration: 0.32 * durScale,
          trailRate: 38,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.04,
          spread: 0.28,
          hdrBoost: 1.28,
          onImpact: (p) => {
            this.vfx?.spawnAuraPillar(this._splitPos(p, true).ground, {
              style: 'Heal',
              radius: 0.85,
              height: 1.7,
              duration: 0.48 * durScale,
              direction: 'up',
              rings: 2,
              hdrBoost: 1.22,
            });
          },
        });
      }
      this._shake(animOff ? 0.05 : 0.14 * impactScale, 0.22 * durScale);
    } else {
      // Standard & heavy impacts (Rock Slide, Mega Punch, Body Slam, Sludge, Smog, etc.)
      const isToxicCloud = sig === 'sludge' || sig === 'smog';
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[0],
        secondaryColor: pal[1],
        startRadius: 0.2,
        endRadius: 2.1 * impactScale,
        duration: 0.4 * durScale,
        normal: info.isContact ? atkDir : null,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : Math.round(24 * multiScale * Math.min(1.4, info.intensity)),
        speed: 4.8 * Math.min(1.4, impactScale),
        life: 0.48 * durScale,
        layer: info.archetype === 'heavy_strike' ? 'spark' : 'glow',
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? (isToxicCloud ? 6 : 4) : (isToxicCloud ? 16 : 10),
        speed: isToxicCloud ? 2.6 : 2.1,
        gravity: -0.7,
        life: (isToxicCloud ? 0.68 : 0.55) * durScale,
        size: isToxicCloud ? 0.42 : 0.34,
        sizeEnd: isToxicCloud ? 0.84 : 0.66,
        layer: 'smoke',
      });
      if (sig === 'rockslide' || sig === 'rockthrow') {
        this.vfx.spawnParticles({
          origin: center,
          style: 'Rock',
          count: animOff ? 6 : 16,
          speed: 4.6,
          gravity: 7.5,
          life: 0.52 * durScale,
          layer: 'shard',
        });
      }
      this.vfx.spawnLightFlash(center, pal[0], { intensity: 6.2 * impactScale, distance: 9, duration: 0.32 * durScale });
      this._shake(animOff ? 0.06 : 0.18 * impactScale, 0.26 * durScale);
    }

    // 3. CRITICAL HIT & SUPER EFFECTIVE & OHKO DRAMATIC AMPLIFIERS
    if (isOhko) {
      this.vfx.spawnGroundCrack(ground, { style: info.style, radius: 2.1, duration: 0.72 * durScale, spikes: 10, hdrBoost: 1.28 });
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: 0xffffff,
        startRadius: 0.25,
        endRadius: 3.1,
        duration: 0.5 * durScale,
        hdrBoost: 1.35,
      });
      this._shake(animOff ? 0.12 : 0.36, 0.45 * durScale);
      this._cameraPulse(-5.0, 0.35 * durScale);
    }

    if (crit) {
      const tiltNormal = new THREE.Vector3(atkDir.z, 0.75, -atkDir.x).normalize();
      this.vfx.spawnShockwave(center, {
        style: 'Fire',
        color: 0xfacc15,
        secondaryColor: 0xef4444,
        startRadius: 0.22,
        endRadius: 2.75,
        duration: 0.42 * durScale,
        normal: tiltNormal,
        thickness: 0.36,
        hdrBoost: 1.35,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        colors: [0xfef08a, 0xef4444, 0xffffff],
        count: animOff ? 10 : 26,
        speed: 7.4,
        spread: 1.35,
        life: 0.46 * durScale,
        size: 0.32,
        layer: 'spark',
        hdrBoost: 1.35,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.5, distance: 12, duration: 0.38 * durScale });
      this._shake(animOff ? 0.08 : 0.2, 0.28 * durScale);
      this._cameraPulse(-3.6, 0.24 * durScale);
    }

    if (crit || isOhko) {
      this._spawnJoeCritBurst(center, { isOhko, animOff });
    }

    if (isSuper && hitIndex === 0) {
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[1],
        secondaryColor: 0xffffff,
        startRadius: 0.3,
        endRadius: 2.65,
        duration: 0.46 * durScale,
        opacity: 0.92,
        hdrBoost: 1.3,
      });
      this._pulseLight(pal[0], 0.24, 0.34 * durScale);
      this._shake(animOff ? 0.06 : 0.14, 0.24 * durScale);
    }
  },
};
