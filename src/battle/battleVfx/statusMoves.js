import * as THREE from 'three';
import { BESPOKE_SIGNATURE_KEYS } from '../bespokeVfx.js';
import { cleanMoveKey, getPalette, _resolveSafeVec } from './helpers.js';

// BattleVfxController: status-move effects.
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const statusMoveMethods = {
  /** Status, heal, barrier, stat boost/drop, confusion, leech seed, haze, mist, transform, substitute, drain. */
  playStatusMove(kind, fromPos, toPos, { style = 'Status', move = null, animOff = false } = {}) {
    const fromVec = _resolveSafeVec(fromPos);
    let resolvedToPos = toPos ? _resolveSafeVec(toPos) : fromVec.clone();
    if (fromVec.distanceToSquared(resolvedToPos) < 1e-4) {
      const p = this._persistent?.player;
      const e = this._persistent?.enemy;
      if (p?.hasCreature && e?.hasCreature) {
        const dP = fromVec.distanceToSquared(p.basePos);
        const dE = fromVec.distanceToSquared(e.basePos);
        resolvedToPos = (dP <= dE ? e.basePos : p.basePos).clone().add(new THREE.Vector3(0, 0.72, 0));
      } else {
        resolvedToPos = fromVec.clone().add(new THREE.Vector3(fromVec.x <= 0 ? 3.8 : -3.8, 0, fromVec.z >= 0 ? -3.8 : 3.8));
      }
    }

    const fromSplit = this._splitPos(fromVec, true);
    const toSplit = this._splitPos(resolvedToPos, true);
    const effStyle = move?.vfx || move?.type || style || 'Status';
    const pal = getPalette(effStyle);
    const durScale = animOff ? 0.32 : 1.0;

    const KIND_TO_MOVE = {
      splash: { id: 'splash', name: 'Splash', type: 'Water' },
      rest: { id: 'rest', name: 'Rest', type: 'Psychic' },
      metronome: { id: 'metronome', name: 'Metronome', type: 'Normal' },
      substitute: { id: 'substitute', name: 'Substitute', type: 'Normal' },
      transform: { id: 'transform', name: 'Transform', type: 'Normal' },
      reflect: { id: 'reflect', name: 'Reflect', type: 'Psychic' },
      lightScreen: { id: 'lightscreen', name: 'Light Screen', type: 'Psychic' },
      lightscreen: { id: 'lightscreen', name: 'Light Screen', type: 'Psychic' },
      leechSeed: { id: 'leechseed', name: 'Leech Seed', type: 'Grass' },
      haze: { id: 'haze', name: 'Haze', type: 'Ice' },
      mist: { id: 'mist', name: 'Mist', type: 'Ice' },
      disable: { id: 'disable', name: 'Disable', type: 'Normal' },
      roar: { id: 'roar', name: 'Roar', type: 'Normal' },
      whirlwind: { id: 'whirlwind', name: 'Whirlwind', type: 'Normal' },
      teleport: { id: 'teleport', name: 'Teleport', type: 'Psychic' },
      conversion: { id: 'conversion', name: 'Conversion', type: 'Normal' },
      flash: { id: 'flash', name: 'Flash', type: 'Normal' },
    };
    const statusMove =
      move || KIND_TO_MOVE[kind] || (BESPOKE_SIGNATURE_KEYS.has(cleanMoveKey(kind)) ? kind : null);
    const bespokeRes = statusMove
      ? this.bespoke?.playBespoke('status', statusMove, fromVec, resolvedToPos, {
          style: effStyle,
          move: statusMove,
          kind,
          animOff,
        })
      : null;

    if (!this.vfx) return;

    if (bespokeRes?.handled) {
      const key = cleanMoveKey(statusMove);
      const isSelfTarget =
        statusMove?.target === 'self' ||
        kind === 'statUp' ||
        kind === 'heal' ||
        kind === 'reflect' ||
        kind === 'lightScreen' ||
        kind === 'lightscreen' ||
        kind === 'focusEnergy' ||
        kind === 'substitute' ||
        kind === 'transform' ||
        kind === 'mist' ||
        kind === 'metronome' ||
        kind === 'rest';
      const targetSplit = isSelfTarget ? fromSplit : toSplit;

      this.vfx.spawnParticles({
        origin: targetSplit.center,
        style: effStyle,
        colors: pal,
        count: animOff ? 3 : 6,
        speed: 2.0,
        spread: 0.75,
        swirl: 4.2,
        upward: 1.2,
        gravity: -0.4,
        life: 0.42 * durScale,
        size: 0.22,
        sizeEnd: 0.04,
        radius: 0.52,
        layer: 'spark',
        hdrBoost: 1.0,
      });

      if (kind === 'splash') {
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: 'Water',
          color: 0x38bdf8,
          secondaryColor: 0xe0f2fe,
          startRadius: 0.16,
          endRadius: 1.35,
          duration: 0.32 * durScale,
          opacity: 0.72,
          hdrBoost: 1.0,
        });
      } else {
        this.vfx.spawnLightFlash(targetSplit.ground, pal[0], {
          intensity: key === 'flash' ? 2.6 : 1.4,
          distance: key === 'flash' ? 7.0 : 5.0,
          duration: 0.2 * durScale,
        });
      }
      return;
    }

    switch (kind) {
      case 'heal': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Heal',
          color: 0x4ade80,
          secondaryColor: 0xf472b6,
          radius: 1.0,
          height: 2.2,
          duration: 0.68 * durScale,
          direction: 'up',
          rings: animOff ? 2 : 4,
          hdrBoost: 1.25,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Heal',
          colors: [0x4ade80, 0xf472b6, 0xffffff],
          count: animOff ? 10 : 24,
          speed: 2.4,
          upward: 2.2,
          gravity: -1.4,
          life: 0.65 * durScale,
          layer: 'glow',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0x4ade80, { intensity: 5.5, distance: 8, duration: 0.4 * durScale });
        break;
      }

      case 'statUp': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: effStyle,
          color: pal[0],
          secondaryColor: pal[1],
          radius: 0.95,
          height: 2.1,
          duration: 0.6 * durScale,
          direction: 'up',
          rings: 3,
          hdrBoost: 1.25,
        });
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: effStyle,
          startRadius: 0.2,
          endRadius: 1.65,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: effStyle,
          count: animOff ? 8 : 20,
          speed: 2.8,
          upward: 2.6,
          gravity: -1.2,
          life: 0.55 * durScale,
          layer: 'spark',
          hdrBoost: 1.26,
        });
        break;
      }

      case 'statDown': {
        this.vfx.spawnAuraPillar(toSplit.ground, {
          style: effStyle === 'Normal' ? 'Status' : effStyle,
          color: 0xa855f7,
          secondaryColor: 0xf43f5e,
          radius: 0.95,
          height: 2.0,
          duration: 0.58 * durScale,
          direction: 'down',
          rings: 3,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: toSplit.center,
          style: 'Status',
          colors: [0xa855f7, 0xf43f5e, 0xfde047],
          count: animOff ? 8 : 18,
          speed: 2.5,
          upward: -1.2,
          gravity: 3.0,
          life: 0.5 * durScale,
          layer: 'glow',
          hdrBoost: 1.24,
        });
        break;
      }

      case 'reflect': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Psychic',
          color: 0xfbbf24,
          startRadius: 0.35,
          endRadius: 1.48,
          duration: 0.58 * durScale,
          hexPattern: true,
          opacity: 0.88,
          hdrBoost: 1.28,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Catch',
          count: animOff ? 8 : 20,
          speed: 3.4,
          swirl: 3.5,
          life: 0.5 * durScale,
          layer: 'spark',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0xfbbf24, { intensity: 6.0, distance: 8, duration: 0.35 * durScale });
        break;
      }

      case 'lightScreen': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Ice',
          color: 0x38bdf8,
          startRadius: 0.35,
          endRadius: 1.48,
          duration: 0.58 * durScale,
          hexPattern: true,
          opacity: 0.88,
          hdrBoost: 1.28,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Ice',
          count: animOff ? 8 : 20,
          speed: 3.4,
          swirl: 3.5,
          life: 0.5 * durScale,
          layer: 'spark',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0x38bdf8, { intensity: 6.0, distance: 8, duration: 0.35 * durScale });
        break;
      }

      case 'focusEnergy': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Fire',
          color: 0xef4444,
          secondaryColor: 0xfacc15,
          radius: 0.9,
          height: 2.2,
          duration: 0.62 * durScale,
          direction: 'up',
          rings: 4,
          hdrBoost: 1.3,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Fire',
          colors: [0xef4444, 0xfacc15, 0xffffff],
          count: animOff ? 8 : 22,
          speed: 3.5,
          swirl: 6.0,
          life: 0.52 * durScale,
          layer: 'spark',
          hdrBoost: 1.3,
        });
        this._cameraPulse(-2.4, 0.24 * durScale);
        break;
      }

      case 'leechSeed': {
        this.vfx.spawnProjectile(fromSplit.center, toSplit.center, {
          style: 'Grass',
          color: 0x4ade80,
          size: 0.18,
          arcHeight: 0.88,
          duration: 0.34 * durScale,
          trailRate: 34,
          shape: 'leaf',
          spin: 10,
          count: 2,
          stagger: 0.06,
          spread: 0.22,
          hdrBoost: 1.24,
          onImpact: (p) => {
            this.vfx?.spawnShockwave(p, {
              style: 'Grass',
              startRadius: 0.18,
              endRadius: 1.5,
              duration: 0.38 * durScale,
              hdrBoost: 1.24,
            });
          },
        });
        break;
      }

      case 'confuse': {
        this.vfx.spawnDome(toSplit.center, {
          style: 'Psychic',
          color: 0xe879f9,
          startRadius: 0.2,
          endRadius: 1.28,
          duration: 0.45 * durScale,
          hexPattern: false,
          opacity: 0.78,
          hdrBoost: 1.26,
        });
        this.vfx.spawnParticles({
          origin: toSplit.center.clone().add(new THREE.Vector3(0, 0.35, 0)),
          style: 'Psychic',
          colors: [0xf472b6, 0xfef08a, 0x38bdf8],
          count: animOff ? 8 : 20,
          speed: 3.0,
          swirl: 6.5,
          life: 0.56 * durScale,
          layer: 'glow',
          hdrBoost: 1.28,
        });
        break;
      }

      case 'statusInflict': {
        if (effStyle === 'Electric') {
          this.vfx.spawnLightning(fromSplit.center, toSplit.center, {
            style: 'Electric',
            branches: 2,
            segments: 10,
            jitter: 0.28,
            width: 0.08,
            duration: 0.32 * durScale,
            hdrBoost: 1.32,
          });
        } else {
          this.vfx.spawnProjectile(fromSplit.center, toSplit.center, {
            style: effStyle,
            color: pal[0],
            size: 0.18,
            arcHeight: 0.48,
            duration: 0.3 * durScale,
            trailRate: 36,
            shape: effStyle === 'Poison' ? 'bubble' : 'orb',
            count: animOff ? 1 : 3,
            stagger: 0.04,
            spread: 0.25,
            hdrBoost: 1.26,
          });
        }
        this._schedule(0.22 * durScale, () => {
          this.vfx?.spawnShockwave(toSplit.center, {
            style: effStyle,
            color: pal[0],
            startRadius: 0.18,
            endRadius: 1.55,
            duration: 0.38 * durScale,
            hdrBoost: 1.26,
          });
          this.vfx?.spawnParticles({
            origin: toSplit.center,
            style: effStyle,
            colors: pal,
            count: animOff ? 8 : 20,
            speed: 3.4,
            gravity: effStyle === 'Poison' ? -1.2 : 1.5,
            life: 0.54 * durScale,
            size: effStyle === 'Grass' ? 0.34 : 0.24,
            sizeEnd: effStyle === 'Grass' ? 0.68 : 0.04,
            layer: effStyle === 'Grass' ? 'smoke' : 'glow',
            hdrBoost: 1.26,
          });
        });
        break;
      }

      case 'haze': {
        for (const pt of [fromSplit.center, toSplit.center]) {
          this.vfx.spawnShockwave(pt, {
            style: 'Ice',
            color: 0xe0f2fe,
            startRadius: 0.25,
            endRadius: 2.6,
            duration: 0.55 * durScale,
            hdrBoost: 1.2,
          });
          this.vfx.spawnParticles({
            origin: pt,
            style: 'Ice',
            colors: [0xe0f2fe, 0x94a3b8, 0xffffff],
            count: animOff ? 8 : 18,
            speed: 2.8,
            gravity: -0.6,
            life: 0.72 * durScale,
            size: 0.46,
            sizeEnd: 0.88,
            layer: 'smoke',
          });
        }
        break;
      }

      case 'mist': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Ice',
          color: 0xbae6fd,
          startRadius: 0.3,
          endRadius: 1.55,
          duration: 0.55 * durScale,
          opacity: 0.65,
          hdrBoost: 1.18,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: 'Ice',
          count: animOff ? 8 : 18,
          speed: 2.4,
          gravity: -0.5,
          life: 0.7 * durScale,
          size: 0.42,
          sizeEnd: 0.82,
          layer: 'smoke',
        });
        break;
      }

      case 'transform': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Evolve',
          color: 0xf472b6,
          secondaryColor: 0x38bdf8,
          radius: 1.0,
          height: 2.3,
          duration: 0.62 * durScale,
          direction: 'up',
          rings: 4,
          hdrBoost: 1.3,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Evolve',
          count: animOff ? 10 : 28,
          speed: 4.5,
          swirl: 6.5,
          life: 0.56 * durScale,
          layer: 'glow',
          hdrBoost: 1.3,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0xffffff, { intensity: 7.5, distance: 9, duration: 0.36 * durScale });
        break;
      }

      case 'substitute': {
        this.vfx.spawnShockwave(fromSplit.center, {
          style: 'Normal',
          color: 0xfef08a,
          startRadius: 0.2,
          endRadius: 1.65,
          duration: 0.4 * durScale,
          hdrBoost: 1.24,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Normal',
          count: animOff ? 6 : 16,
          speed: 3.0,
          gravity: -0.5,
          life: 0.55 * durScale,
          size: 0.4,
          sizeEnd: 0.76,
          layer: 'smoke',
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Catch',
          count: animOff ? 6 : 16,
          speed: 4.0,
          life: 0.45 * durScale,
          layer: 'spark',
          hdrBoost: 1.26,
        });
        break;
      }

      case 'drain': {
        this.vfx.spawnProjectile(toSplit.center, fromSplit.center, {
          style: 'Heal',
          color: 0x4ade80,
          size: 0.16,
          arcHeight: 0.5,
          duration: 0.32 * durScale,
          trailRate: 40,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.04,
          spread: 0.25,
          hdrBoost: 1.28,
          onImpact: () => {
            this.vfx?.spawnAuraPillar(fromSplit.ground, {
              style: 'Heal',
              radius: 0.9,
              height: 1.8,
              duration: 0.48 * durScale,
              direction: 'up',
              rings: 3,
              hdrBoost: 1.24,
            });
          },
        });
        break;
      }

      case 'splash': {
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: 'Water',
          color: 0x38bdf8,
          secondaryColor: 0xe0f2fe,
          startRadius: 0.16,
          endRadius: 1.5,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: 'Water',
          count: animOff ? 6 : 16,
          speed: 3.2,
          upward: 2.8,
          gravity: 7.0,
          life: 0.45 * durScale,
          layer: 'glow',
          hdrBoost: 1.22,
        });
        break;
      }

      default: {
        this.vfx.spawnShockwave(fromSplit.center, {
          style: effStyle,
          startRadius: 0.2,
          endRadius: 1.5,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: effStyle,
          count: animOff ? 8 : 18,
          speed: 3.6,
          life: 0.48 * durScale,
          layer: 'glow',
          hdrBoost: 1.24,
        });
      }
    }
  },
};
