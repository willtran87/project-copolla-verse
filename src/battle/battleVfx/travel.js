import * as THREE from 'three';
import { getPalette, _resolveSafeVec } from './helpers.js';

// BattleVfxController: move travel effects (projectiles, beams, dashes).
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const travelMethods = {
  /** Beat 2: Travel / Execution from attacker to defender; returns recommended travelMs. */
  playMoveTravel(move, fromPos, toPos, { animOff = false } = {}) {
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    this._lastMoveFromPos = from.clone();
    this._lastMoveToPos = to.clone();

    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const { ground: toGround, center: toCenter } = this._splitPos(to, true);
    const durScale = animOff ? 0.3 : 1.0;

    const bespokeRes = this.bespoke?.playBespoke('travel', move, from, to, { animOff });
    if (bespokeRes?.handled) {
      if (this.vfx) {
        if (sig === 'thunder') {
          this._pulseLight(0xfacc15, 0.26, 0.34 * durScale);
        } else if (sig === 'earthquake' || sig === 'fissure') {
          this._shake(animOff ? 0.06 : 0.16, 0.28 * durScale);
        } else if (
          sig === 'flamethrower' ||
          sig === 'solarbeam' ||
          sig === 'hyperbeam' ||
          sig === 'aurorabeam' ||
          sig === 'psybeam'
        ) {
          const { ground: fromGround } = this._splitPos(from, true);
          this.vfx.spawnLightFlash(fromGround, pal[0], {
            intensity: 1.8,
            distance: 5.5,
            duration: 0.18 * durScale,
          });
        }
      }
      return bespokeRes.travelMs || (animOff ? 90 : 260);
    }

    if (!this.vfx) return bespokeRes?.travelMs || (animOff ? 90 : 300);

    // 1. EXPLOSION / SELF-DESTRUCT
    if (info.archetype === 'explosion') {
      const ms = animOff ? 90 : 280;
      this.vfx.spawnLightFlash(from, 0xffffff, { intensity: 9.0, distance: 12, duration: 0.28 * durScale });
      this.vfx.spawnParticles({
        origin: from,
        style: 'Fire',
        count: animOff ? 8 : 22,
        speed: 5.5,
        life: 0.26 * durScale,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      return ms;
    }

    // 2. SKY STRIKES & LIGHTNING
    if (info.archetype === 'sky_strike') {
      if (sig === 'thunder') {
        const ms = animOff ? 110 : 380;
        const skyOrigin = toCenter.clone().add(new THREE.Vector3(0, 6.2, 0));
        this.vfx.spawnLightning(skyOrigin, toCenter, {
          style: 'Electric',
          color: 0xfacc15,
          coreColor: 0xfef9c3,
          branches: animOff ? 2 : 5,
          segments: 14,
          jitter: 0.52,
          width: 0.14,
          duration: 0.44 * durScale,
          hdrBoost: 1.32,
        });
        this.vfx.spawnLightning(from, toCenter, {
          style: 'Electric',
          color: 0xf59e0b,
          coreColor: 0xfef08a,
          branches: 2,
          segments: 10,
          jitter: 0.3,
          width: 0.07,
          duration: 0.32 * durScale,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'skyattack') {
        const ms = animOff ? 105 : 350;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Flying',
          color: 0x818cf8,
          coreColor: 0xffffff,
          radius: 0.28,
          duration: 0.36 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.3,
        });
        return ms;
      }
      // Thunderbolt / Thunder Shock / fallback Electric
      const ms = animOff ? 95 : 310;
      const isBolt = sig === 'thunderbolt';
      this.vfx.spawnLightning(from, toCenter, {
        style: 'Electric',
        color: 0xfef08a,
        coreColor: 0xffffff,
        branches: animOff ? 2 : isBolt ? 4 : 2,
        segments: isBolt ? 13 : 10,
        jitter: isBolt ? 0.38 : 0.28,
        width: isBolt ? 0.115 : 0.075,
        duration: (isBolt ? 0.38 : 0.3) * durScale,
        hdrBoost: isBolt ? 1.34 : 1.28,
      });
      return ms;
    }

    // 3. BEAMS & TORRENTS
    if (info.archetype === 'beam') {
      if (sig === 'solarbeam') {
        const ms = animOff ? 110 : 400;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Grass',
          color: 0x4ade80,
          coreColor: 0xfef08a,
          radius: 0.34,
          duration: 0.46 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.32,
        });
        return ms;
      }
      if (sig === 'hyperbeam') {
        const ms = animOff ? 115 : 420;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Normal',
          color: 0xf59e0b,
          coreColor: 0xffffff,
          radius: 0.4,
          duration: 0.5 * durScale,
          helixCount: 3,
          pulseSpeed: 22,
          hdrBoost: 1.35,
        });
        return ms;
      }
      if (sig === 'hydropump') {
        const ms = animOff ? 105 : 370;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Water',
          color: 0x0ea5e9,
          coreColor: 0xe0f2fe,
          radius: 0.31,
          duration: 0.44 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'bubblebeam') {
        const ms = animOff ? 100 : 340;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Water',
          color: 0x38bdf8,
          size: 0.16,
          arcHeight: 0.32,
          duration: 0.3 * durScale,
          trailRate: 30,
          shape: 'bubble',
          count: animOff ? 3 : 6,
          stagger: animOff ? 0.015 : 0.04,
          spread: 0.28,
          hdrBoost: 1.25,
        });
        return ms;
      }
      if (sig === 'icebeam' || sig === 'aurorabeam') {
        const ms = animOff ? 105 : 360;
        const isAurora = sig === 'aurorabeam';
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Ice',
          color: isAurora ? 0xf0abfc : 0x22d3ee,
          coreColor: 0xecfeff,
          radius: isAurora ? 0.21 : 0.26,
          duration: 0.42 * durScale,
          helixCount: 2,
          pulseSpeed: 16,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'psybeam') {
        const ms = animOff ? 100 : 340;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Psychic',
          color: 0xec4899,
          coreColor: 0x67e8f9,
          radius: 0.21,
          duration: 0.4 * durScale,
          helixCount: 2,
          pulseSpeed: 20,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'flamethrower') {
        const ms = animOff ? 105 : 360;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Fire',
          color: 0xff551a,
          coreColor: 0xfff3b0,
          radius: 0.29,
          duration: 0.44 * durScale,
          helixCount: 2,
          pulseSpeed: 17,
          hdrBoost: 1.32,
        });
        const mid = from.clone().lerp(toCenter, 0.5);
        this.vfx.spawnParticles({
          origin: mid,
          style: 'Fire',
          count: animOff ? 6 : 16,
          speed: 2.6,
          spread: 1.0,
          gravity: -1.5,
          life: 0.42 * durScale,
          size: 0.36,
          sizeEnd: 0.72,
          layer: 'smoke',
        });
        return ms;
      }
      if (sig === 'dragonrage') {
        const ms = animOff ? 105 : 360;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Dragon',
          color: 0x6366f1,
          coreColor: 0xfbbf24,
          radius: 0.27,
          duration: 0.42 * durScale,
          helixCount: 2,
          pulseSpeed: 19,
          hdrBoost: 1.32,
        });
        return ms;
      }
      // Water Gun / Sonic Boom / generic special beam
      const ms = animOff ? 95 : 310;
      this.vfx.spawnBeam(from, toCenter, {
        style: info.style,
        color: pal[0],
        coreColor: pal[2],
        radius: Math.min(0.32, 0.16 * info.intensity),
        duration: 0.36 * durScale,
        helixCount: info.intensity >= 1.1 ? 2 : 1,
        pulseSpeed: 15,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 4. STORMS, VORTEXES & PSYCHIC WAVES
    if (info.archetype === 'storm') {
      if (sig === 'fireblast') {
        const ms = animOff ? 115 : 410;
        if (!animOff) {
          this._spawnFlyingDaimonji(from, toCenter, 0.4);
        }
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Fire',
          color: 0xff551a,
          size: 0.24,
          arcHeight: 0.25,
          duration: 0.38 * durScale,
          trailRate: 55,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.03,
          spread: 0.32,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'firespin') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Fire',
          color: 0xff6b2b,
          size: 0.19,
          arcHeight: 0.55,
          duration: 0.34 * durScale,
          trailRate: 45,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.045,
          spread: 0.42,
          hdrBoost: 1.28,
        });
        this.vfx.spawnAuraPillar(toGround, {
          style: 'Fire',
          radius: 1.05,
          height: 2.1,
          duration: 0.6 * durScale,
          direction: 'up',
          rings: 3,
          hdrBoost: 1.25,
        });
        return ms;
      }
      if (sig === 'blizzard') {
        const ms = animOff ? 115 : 420;
        this._pulseLight(0x67e8f9, 0.25, 0.45 * durScale);
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Ice',
          color: 0x67e8f9,
          size: 0.2,
          arcHeight: 0.8,
          duration: 0.36 * durScale,
          trailRate: 45,
          shape: 'shard',
          spin: 12,
          count: animOff ? 3 : 7,
          stagger: animOff ? 0.015 : 0.035,
          spread: 0.62,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'petaldance') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Grass',
          color: 0xf472b6,
          size: 0.2,
          arcHeight: 0.72,
          duration: 0.36 * durScale,
          trailRate: 40,
          shape: 'leaf',
          spin: 13,
          count: animOff ? 3 : 6,
          stagger: 0.038,
          spread: 0.55,
          hdrBoost: 1.26,
        });
        return ms;
      }
      if (sig === 'surf' || sig === 'waterfall') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Water',
          color: 0x0ea5e9,
          size: 0.26,
          arcHeight: 0.65,
          duration: 0.36 * durScale,
          trailRate: 50,
          shape: 'orb',
          count: animOff ? 2 : 5,
          stagger: 0.03,
          spread: 0.58,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'psychic' || sig === 'confusion' || sig === 'psywave' || sig === 'psychic_wave') {
        const ms = animOff ? 105 : 370;
        this._pulseLight(0xec4899, 0.25, 0.42 * durScale);
        this.vfx.spawnDome(toCenter, {
          style: 'Psychic',
          color: 0xec4899,
          startRadius: 0.22,
          endRadius: sig === 'psychic' ? 1.65 : 1.25,
          duration: 0.46 * durScale,
          hexPattern: false,
          opacity: 0.82,
          hdrBoost: 1.28,
        });
        const dir = toCenter.clone().sub(from).normalize();
        const ringCount = animOff ? 1 : 3;
        for (let i = 0; i < ringCount; i++) {
          this._schedule(i * 0.075, () => {
            const p = from.clone().lerp(toCenter, 0.35 + i * 0.28);
            this.vfx?.spawnShockwave(p, {
              style: 'Psychic',
              color: i % 2 === 0 ? 0xec4899 : 0x67e8f9,
              startRadius: 0.18,
              endRadius: 0.95,
              duration: 0.28 * durScale,
              normal: dir,
              hdrBoost: 1.26,
            });
          });
        }
        return ms;
      }
      // Gust / Razor Wind / Smog / Thrash / Spectral Surge
      const ms = animOff ? 100 : 340;
      this.vfx.spawnProjectile(from, toCenter, {
        style: info.style,
        color: pal[0],
        size: 0.22,
        arcHeight: 0.48,
        duration: 0.32 * durScale,
        trailRate: 40,
        shape: info.style === 'Grass' ? 'leaf' : 'orb',
        spin: 10,
        count: animOff ? 2 : 4,
        stagger: 0.04,
        spread: 0.45,
        hdrBoost: 1.24,
      });
      return ms;
    }

    // 5. EARTH & ROCKS
    if (info.archetype === 'earth') {
      if (sig === 'earthquake' || sig === 'fissure') {
        const ms = animOff ? 110 : 380;
        const { ground: fromGround } = this._splitPos(from, true);
        const midGround = fromGround.clone().lerp(toGround, 0.5);
        this.vfx.spawnGroundCrack(midGround, {
          style: 'Ground',
          radius: 1.25,
          duration: 0.55 * durScale,
          spikes: 5,
          hdrBoost: 1.18,
        });
        this._schedule(0.12 * durScale, () => {
          this.vfx?.spawnGroundCrack(toGround, {
            style: 'Ground',
            color: sig === 'fissure' ? 0xf59e0b : pal[0],
            radius: sig === 'fissure' ? 2.15 : 1.75,
            duration: 0.78 * durScale,
            spikes: sig === 'fissure' ? 12 : 9,
            hdrBoost: 1.24,
          });
        });
        this._shake(animOff ? 0.09 : 0.2, 0.32 * durScale);
        return ms;
      }
      if (sig === 'dig') {
        const ms = animOff ? 100 : 320;
        this.vfx.spawnGroundCrack(toGround, {
          style: 'Ground',
          radius: 1.55,
          duration: 0.65 * durScale,
          spikes: 8,
          hdrBoost: 1.2,
        });
        return ms;
      }
      // Rock Slide / Rock Throw / Bonemerang / Bone Club
      const isSlide = sig === 'rockslide';
      const ms = animOff ? 105 : isSlide ? 400 : 340;
      const launchPos = isSlide ? toCenter.clone().add(new THREE.Vector3(0, 3.6, 0)) : from;
      this.vfx.spawnProjectile(launchPos, toCenter, {
        style: 'Rock',
        color: pal[0],
        size: isSlide ? 0.28 : 0.26,
        arcHeight: isSlide ? 0.25 : 1.05,
        duration: (isSlide ? 0.34 : 0.32) * durScale,
        trailRate: 28,
        shape: 'boulder',
        spin: 8.5,
        count: animOff ? 2 : isSlide ? 5 : sig === 'bonemerang' ? 2 : 1,
        stagger: 0.055,
        spread: isSlide ? 0.65 : 0.18,
        hdrBoost: 1.18,
      });
      return ms;
    }

    // 6. SLASHES & BLADES
    if (info.archetype === 'slash') {
      if (sig === 'razorleaf') {
        const ms = animOff ? 100 : 330;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Grass',
          color: 0x4ade80,
          size: 0.2,
          arcHeight: 0.3,
          duration: 0.3 * durScale,
          trailRate: 36,
          shape: 'leaf',
          spin: 15,
          count: animOff ? 2 : 5,
          stagger: 0.04,
          spread: 0.36,
          hdrBoost: 1.24,
        });
        return ms;
      }
      if (sig === 'vinewhip') {
        const ms = animOff ? 90 : 260;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Grass',
          color: 0x22c55e,
          coreColor: 0xd9f99d,
          radius: 0.11,
          duration: 0.26 * durScale,
          helixCount: 1,
          pulseSpeed: 22,
          hdrBoost: 1.24,
        });
        return ms;
      }
      // Slash / Scratch / Cut / Wing Attack / Karate Chop / Drill Peck / Guillotine
      const ms = animOff ? 85 : 240;
      this.vfx.spawnParticles({
        origin: from.clone().lerp(toCenter, 0.5),
        style: info.style,
        colors: pal,
        count: animOff ? 5 : 12,
        speed: 4.0,
        velocity: toCenter.clone().sub(from).normalize().multiplyScalar(5.0),
        life: 0.22 * durScale,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 7. DRAINS (Absorb, Mega Drain, Leech Life, Dream Eater)
    if (info.archetype === 'drain') {
      const ms = animOff ? 100 : 330;
      this.vfx.spawnBeam(from, toCenter, {
        style: info.style,
        color: pal[0],
        coreColor: pal[2],
        radius: sig === 'megadrain' || sig === 'gigadrain' ? 0.22 : 0.15,
        duration: 0.34 * durScale,
        helixCount: 2,
        pulseSpeed: 16,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 8. PROJECTILES & MULTI-HIT VOLLEYS
    if (info.archetype === 'projectile') {
      const shape =
        sig === 'swift'
          ? 'star'
          : sig === 'bubble'
          ? 'bubble'
          : sig === 'pinmissile' || sig === 'twineedle' || sig === 'spikecannon' || sig === 'poisonsting'
          ? 'shard'
          : 'orb';
      const count =
        sig === 'swift' || sig === 'pinmissile' || sig === 'barrage' || sig === 'spikecannon'
          ? animOff ? 2 : 5
          : sig === 'ember' || sig === 'triattack' || sig === 'bubble'
          ? animOff ? 2 : 3
          : sig === 'twineedle'
          ? 2
          : 1;
      const ms = animOff ? 95 : count > 1 ? 350 : 300;
      this.vfx.spawnProjectile(from, toCenter, {
        style: info.style,
        color: pal[0],
        size: shape === 'orb' ? 0.22 : 0.19,
        arcHeight: sig === 'swift' ? 0.38 : 0.48,
        duration: 0.29 * durScale,
        trailRate: 44,
        shape,
        spin: 11,
        count,
        stagger: animOff ? 0.015 : 0.045,
        spread: count > 1 ? 0.34 : 0.1,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 9. HEAVY PHYSICAL STRIKES (Quick Attack, Body Slam, Mega Punch, Seismic Toss, etc.)
    const isQuick = sig === 'quickattack';
    const ms = animOff ? 80 : isQuick ? 185 : 250;
    const dir = toCenter.clone().sub(from).normalize();
    this.vfx.spawnParticles({
      origin: from.clone().lerp(toCenter, 0.45),
      style: info.style,
      colors: pal,
      count: animOff ? 6 : 14,
      speed: 3.5,
      velocity: dir.clone().multiplyScalar(isQuick ? 9.0 : 6.0),
      life: 0.22 * durScale,
      layer: 'spark',
      hdrBoost: 1.26,
    });
    return ms;
  },
};
