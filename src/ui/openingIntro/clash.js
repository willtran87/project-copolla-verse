/**
 * OpeningIntro: the clash (versus) sequence update.
 * Methods are installed on OpeningIntro.prototype by ../openingIntro.js (`this` is the OpeningIntro).
 */
import * as THREE from 'three';
import { audio } from '../../engine/audio.js';
import { GB_FPS, STAGE_Y, CLASH_DURATION } from './constants.js';

export const clashMethods = {
  _updateClash(dt, elapsed = 0) {
    const t = this.phaseTime;
    const f = t * GB_FPS;
    const flashEl = this.el.querySelector('#pkred-clash-flash');
    const speedLinesEl = this.el.querySelector('#pkred-clash-speedlines');

    if (flashEl) {
      if (f < 8) {
        flashEl.style.opacity = String(Math.max(0, 1 - f / 8));
      } else if (f >= 537) {
        // GBFadeOutToWhite over last 24 frames (537f -> 561f)
        flashEl.style.opacity = String(Math.min(1, (f - 537) / 24));
      } else {
        flashEl.style.opacity = '0';
      }
    }

    for (const tuft of this.grassTufts) {
      tuft.root.rotation.z = Math.sin(elapsed * 2.4 + tuft.phase) * 0.06;
    }

    // Brief apex impact freeze during 536f -> 543f (~0.12s)
    const impactFreeze = f >= 536 && f < 543;
    if (!impactFreeze) {
      if (this.spectrajoe) this.spectrajoe.update(dt);
      if (this.nidojoe) this.nidojoe.update(dt);
    }

    if (f < 80) {
      // Beat 1 (0f - 80f, 0.00s - 1.34s): IntroMoveMon horizontal slide-in face-off
      speedLinesEl?.classList.remove('active');
      const slideU = Math.min(1, f / 80);
      const panEase = 1 - Math.pow(1 - slideU, 2);

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(THREE.MathUtils.lerp(-3.2, -1.60, slideU), STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(THREE.MathUtils.lerp(3.2, 1.60, slideU), STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(
        THREE.MathUtils.lerp(-0.55, 0.0, panEase),
        STAGE_Y + THREE.MathUtils.lerp(0.62, 0.66, panEase),
        THREE.MathUtils.lerp(4.75, 4.40, panEase)
      );
      this.camLook.set(0, STAGE_Y + 0.72, 0);
    } else if (f < 140) {
      // Beat 2 (80f - 140f, 1.34s - 2.34s): Nidorino Hip+Hop #1 (25f + 25f + 10f delay)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 1.60;
      let hopY = 0;
      if (f < 105) {
        if (!this._hop1Fired) {
          this._hop1Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 80) / 25;
        nX = THREE.MathUtils.lerp(1.60, 1.42, hu);
        hopY = Math.sin(hu * Math.PI) * 0.24;
      } else if (f < 130) {
        if (!this._hop2Fired) {
          this._hop2Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 105) / 25;
        nX = THREE.MathUtils.lerp(1.42, 1.60, hu);
        hopY = Math.sin(hu * Math.PI) * 0.24;
      }

      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(0.05, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.08, STAGE_Y + 0.70, 0);
    } else if (f < 220) {
      // Beat 3 (140f - 220f, 2.34s - 3.68s): Nidorino Hip+Hop #2 (25f + 25f + 30f standoff pause)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 1.60;
      let hopY = 0;
      let sY = 1;
      let sXZ = 1;
      let rotX = 0;
      if (f < 165) {
        if (!this._hop3Fired) {
          this._hop3Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 140) / 25;
        nX = THREE.MathUtils.lerp(1.60, 1.42, hu);
        hopY = Math.sin(hu * Math.PI) * 0.26;
      } else if (f < 190) {
        if (!this._hop4Fired) {
          this._hop4Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 165) / 25;
        nX = THREE.MathUtils.lerp(1.42, 1.60, hu);
        hopY = Math.sin(hu * Math.PI) * 0.26;
      } else {
        const cu = Math.min(1, (f - 190) / 20);
        sY = THREE.MathUtils.lerp(1, 0.88, cu);
        sXZ = THREE.MathUtils.lerp(1, 1.06, cu);
        rotX = THREE.MathUtils.lerp(0, 0.10, cu);
      }

      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.15);
        this.nidojoe.root.rotation.set(rotX, -1.18, 0);
        this.nidojoe.root.scale.set(sXZ, sY, sXZ);
      }

      this.camPos.set(0.05, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.10, STAGE_Y + 0.70, 0);
    } else if (f < 258) {
      // Beat 4 (220f - 258f, 3.68s - 4.32s): Gengar arm raise close-up (8f recoil + 30f pause, SFX_INTRO_RAISE)
      speedLinesEl?.classList.add('active');
      if (!this._raiseCueFired) {
        this._raiseCueFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(-1.60, STAGE_Y + 0.90, -0.15), 'Ghost', 28, 4.2, 0.75);
        audio.playIntroRaise?.();
      }
      const pullU = Math.min(1, (f - 220) / 8);
      const specX = THREE.MathUtils.lerp(-1.60, -1.78, pullU);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(specX, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 0.78, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(1.60, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0.10, -1.18, 0);
        this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
      }

      const cu = Math.min(1, (f - 220) / 38);
      this.camPos.set(-0.62 + cu * 0.06, STAGE_Y + 0.72 + cu * 0.04, 1.38 - cu * 0.12);
      this.camLook.set(specX + 0.08, STAGE_Y + 0.84, -0.15);
    } else if (f < 274) {
      // Beat 5A (258f - 274f, 4.32s - 4.59s): Gengar slash lunge (16f, SFX_INTRO_CRASH)
      speedLinesEl?.classList.add('active');
      if (!this._slashCrashFired) {
        this._slashCrashFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(-0.15, STAGE_Y + 0.84, 0.05), 'Ghost', 24, 4.6, 0.65);
        this.vfx?.spawnBurst?.(new THREE.Vector3(0.05, STAGE_Y + 0.84, 0.05), 'Normal', 14, 3.8, 0.55);
        audio.playIntroCrash?.();
      }
      const u = Math.min(1, (f - 258) / 16);
      const ease = 1 - Math.pow(1 - u, 2);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(
          THREE.MathUtils.lerp(-1.78, -0.35, ease),
          STAGE_Y + Math.sin(u * Math.PI) * 0.16,
          THREE.MathUtils.lerp(-0.15, -0.05, ease)
        );
        this.spectrajoe.root.rotation.set(0, 1.24, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(1.60, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0.10, -1.18, 0);
        this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
      }

      this.camPos.set(0.0, STAGE_Y + 0.68, 4.30);
      this.camLook.set(0.0, STAGE_Y + 0.72, 0);
    } else if (f < 329) {
      // Beat 5B (274f - 329f, 4.59s - 5.51s): Over-the-shoulder Nidojoe big evade hop (25f) + 30f crouch hold
      const ot = f - 274;
      const oEase = 1 - Math.pow(1 - Math.min(1, ot / 55), 2);
      if (f < 299) {
        speedLinesEl?.classList.remove('active');
        if (!this._evadeHopFired) {
          this._evadeHopFired = true;
          audio.playIntroHip?.();
          this.vfx?.spawnBurst?.(new THREE.Vector3(1.60, STAGE_Y + 0.18, 0.15), 'Normal', 16, 3.2, 0.5);
        }
        const hu = Math.min(1, ot / 25);
        if (this.nidojoe) {
          this.nidojoe.root.position.set(
            THREE.MathUtils.lerp(1.60, 2.35, hu),
            STAGE_Y + Math.sin(hu * Math.PI) * 0.48,
            THREE.MathUtils.lerp(0.15, 0.25, hu)
          );
          this.nidojoe.root.rotation.set(0, -1.12, 0);
          this.nidojoe.root.scale.set(1, 1, 1);
        }
      } else {
        speedLinesEl?.classList.add('active');
        const cu = Math.min(1, (f - 299) / 14);
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(THREE.MathUtils.lerp(0, 0.18, cu), -1.12, 0);
          this.nidojoe.root.scale.set(THREE.MathUtils.lerp(1, 1.08, cu), THREE.MathUtils.lerp(1, 0.85, cu), THREE.MathUtils.lerp(1, 1.08, cu));
        }
      }
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-0.35, STAGE_Y, -0.05);
        this.spectrajoe.root.rotation.set(0, 1.24, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(
        THREE.MathUtils.lerp(-1.45, -1.10, oEase),
        STAGE_Y + THREE.MathUtils.lerp(0.78, 0.72, oEase),
        THREE.MathUtils.lerp(1.65, 1.95, oEase)
      );
      this.camLook.set(1.75, STAGE_Y + 0.68, 0.20);
    } else if (f < 397) {
      // Beat 6 (329f - 397f, 5.51s - 6.65s): Gengar steps back (18f) -> iconic sustained smirk close-up (50f)
      if (f < 347) {
        speedLinesEl?.classList.remove('active');
        const gu = Math.min(1, (f - 329) / 18);
        const gEase = 1 - Math.pow(1 - gu, 2);
        if (!this._stepBackFired) {
          this._stepBackFired = true;
          this.vfx?.spawnBurst?.(new THREE.Vector3(-0.65, STAGE_Y + 0.84, -0.08), 'Ghost', 22, 3.6, 0.7);
        }
        if (this.spectrajoe) {
          this.spectrajoe.root.position.set(
            THREE.MathUtils.lerp(-0.35, -1.60, gEase),
            STAGE_Y + Math.sin(gu * Math.PI) * 0.18,
            THREE.MathUtils.lerp(-0.05, -0.15, gEase)
          );
          this.spectrajoe.root.rotation.set(0, 1.18, 0);
          this.spectrajoe.root.scale.set(1, 1, 1);
        }
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(0.14, -1.16, 0);
          this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
        }
        this.camPos.set(-0.10, STAGE_Y + 0.66, 4.35);
        this.camLook.set(-0.10, STAGE_Y + 0.72, 0);
      } else {
        speedLinesEl?.classList.add('active');
        const cu = Math.min(1, (f - 347) / 50);
        if (!this._smirkCloseUpFired) {
          this._smirkCloseUpFired = true;
          this.vfx?.spawnBurst?.(new THREE.Vector3(-1.60, STAGE_Y + 0.90, -0.15), 'Ghost', 18, 3.0, 0.7);
          audio.playCreatureCry?.('spectrajoe');
        }
        if (this.spectrajoe) {
          this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
          this.spectrajoe.root.rotation.set(0, 0.65, 0);
          const sY = THREE.MathUtils.lerp(1, 0.90, cu);
          const sXZ = THREE.MathUtils.lerp(1, 1.06, cu);
          this.spectrajoe.root.scale.set(sXZ, sY, sXZ);
        }
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(0.14, -1.16, 0);
          this.nidojoe.root.scale.set(1, 1, 1);
        }
        this.camPos.set(-0.62 - cu * 0.06, STAGE_Y + 0.84 + cu * 0.02, 1.05 - cu * 0.10);
        this.camLook.set(-1.58, STAGE_Y + 0.86, -0.15);
      }
    } else if (f < 467) {
      // Beat 7 (397f - 467f, 6.65s - 7.82s): Nidorino aggressive back-and-forth feint hops (25f + 25f + 20f pause)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 2.25;
      let hopY = 0;
      if (f < 422) {
        if (!this._feintHop1Fired) {
          this._feintHop1Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 397) / 25;
        nX = THREE.MathUtils.lerp(2.35, 1.65, hu);
        hopY = Math.sin(hu * Math.PI) * 0.42;
      } else if (f < 447) {
        if (!this._feintHop2Fired) {
          this._feintHop2Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 422) / 25;
        nX = THREE.MathUtils.lerp(1.65, 2.25, hu);
        hopY = Math.sin(hu * Math.PI) * 0.42;
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.20);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(0.0, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.0, STAGE_Y + 0.72, 0);
    } else if (f < 517) {
      // Beat 8 (467f - 517f, 7.82s - 8.66s): Low-angle reverse shot Nidojoe crouch & coil (20f crouch + 30f tense hold)
      speedLinesEl?.classList.add('active');
      if (!this._crouchCoilFired) {
        this._crouchCoilFired = true;
        this.nidojoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(2.05, STAGE_Y + 0.68, 0.18), 'Poison', 24, 4.4, 0.7);
        audio.playCreatureCry?.('nidojoe');
      }
      const cu = Math.min(1, (f - 467) / 20);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1.04, 0.92, 1.04);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(2.25, STAGE_Y, 0.20);
        this.nidojoe.root.rotation.set(THREE.MathUtils.lerp(0, 0.24, cu), -1.16, 0);
        this.nidojoe.root.scale.set(
          THREE.MathUtils.lerp(1, 1.12, cu),
          THREE.MathUtils.lerp(1, 0.80, cu),
          THREE.MathUtils.lerp(1, 1.12, cu)
        );
      }

      const holdU = Math.min(1, (f - 467) / 50);
      this.camPos.set(-0.95 + holdU * 0.25, STAGE_Y + 0.56 + holdU * 0.04, 1.85 + holdU * 0.30);
      this.camLook.set(1.45, STAGE_Y + 0.74, 0.16);
    } else {
      // Beat 9 (517f - 561f, 8.66s - 9.39s): Final diagonal lunge (SFX_INTRO_LUNGE) -> apex freeze -> white fade
      speedLinesEl?.classList.add('active');
      const ftF = f - 517;
      const fu = Math.min(1, ftF / 44);
      const motionF = Math.min(ftF, 19); // freeze motion during 536f - 543f apex
      const leapU = Math.min(1, motionF / 19);
      const leapEase = 1 - Math.pow(1 - leapU, 2);
      const gengarAirY = Math.sin(leapU * Math.PI * 0.6) * 0.52;
      const nidoAirY = Math.sin(leapU * Math.PI * 0.6) * 0.60;

      if (!this._finalClashFired) {
        this._finalClashFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
        this.nidojoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
        audio.playIntroLunge?.();
      }
      if (!this._finalImpactFired && f >= 534) {
        this._finalImpactFired = true;
        const center = new THREE.Vector3(0, STAGE_Y + 1.05, 0);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Ghost', 'Poison');
        } else {
          this.vfx?.spawnBurst?.(center, 'Ghost', 24, 4.8, 0.85);
          this.vfx?.spawnBurst?.(center, 'Poison', 24, 4.8, 0.85);
        }
        audio.playSuperEffective?.();
      }

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(
          THREE.MathUtils.lerp(-1.60, -0.58, leapEase),
          STAGE_Y + gengarAirY,
          THREE.MathUtils.lerp(-0.15, -0.06, leapEase)
        );
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(
          THREE.MathUtils.lerp(2.25, 0.56, leapEase),
          STAGE_Y + nidoAirY,
          THREE.MathUtils.lerp(0.20, 0.06, leapEase)
        );
        this.nidojoe.root.rotation.set(0.14, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      const shake = f >= 534 && f < 552 ? Math.sin(ftF * 1.15) * 0.048 : 0;
      const zoomEase = 1 - Math.pow(1 - fu, 2);
      this.camPos.set(
        shake,
        STAGE_Y + THREE.MathUtils.lerp(0.68, 0.58, zoomEase),
        THREE.MathUtils.lerp(3.85, 2.75, zoomEase)
      );
      this.camLook.set(shake * 0.35, STAGE_Y + 0.96, 0);
    }

    this._applyCamera();

    if (t >= CLASH_DURATION) {
      this._setPhase('title');
    }
  },
};
