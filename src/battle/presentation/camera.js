// Battle PRESENTATION: Camera framing, shake/zoom/light pulses and the per-frame update loop.
// Installed on BattleScene.prototype.
import { SPECIES } from '../../data/creatures.js';
import { isReducedMotion } from '../../engine/accessibility.js';
import {
  ARENA_ORIGIN,
  ULTIMATE_WINDUP_CAM_MOVES,
  HEAVY_IMPACT_CAM_MOVES,
} from './arenaConstants.js';

export const cameraMethods = {
  /** Snap the camera to the hero framing and clear camera/light effects and VFX from before. */
  _resetBattleCamera() {
    this._setHeroCamera();
    this.camCurrentPos.copy(this.camTargetPos);
    this.camera.position.copy(this.camCurrentPos);
    this.camCurrentLook.copy(this.camTargetLook);
    this.camera.lookAt(this.camCurrentLook);
    this._camShake = null;
    this._camPulse = null;
    this._skillCamAccent = 0;
    this._lightPulse = null;
    if (this.camera.fov !== this._baseFov) {
      this.camera.fov = this._baseFov;
      this.camera.updateProjectionMatrix();
    }
    this.battleVfx?.clear?.();
    this._syncPersistentEffects();
  },

  _setHeroCamera() {
    const pSp = this.playerCreature ? SPECIES[this.playerCreature.speciesId] : null;
    const wSp = this.wildCreature ? SPECIES[this.wildCreature.speciesId] : null;
    const playerTargetH = (pSp?.targetHeight || 1.0) * 1.12;
    const wildTargetH = (wSp?.targetHeight || 1.0) * 1.18;
    const maxH = Math.max(playerTargetH, wildTargetH);
    const giantExtra = maxH > 1.65 ? maxH - 1.65 : 0;
    this.camTargetPos.set(-2.45, ARENA_ORIGIN.y + 2.35 + giantExtra * 0.25, 6.65 + giantExtra * 1.15);
    this.camTargetLook.set(0.15, ARENA_ORIGIN.y + 0.58 + giantExtra * 0.32, -0.45);
  },

  addCameraShake(intensity = 0.15, duration = 0.25) {
    // Reduced motion: no shake (0 would fall back to the default intensity below).
    if (!this.active || isReducedMotion()) return;
    const prevRem = this._camShake ? this._camShake.intensity * Math.max(0, 1 - this._camShake.elapsed / this._camShake.duration) : 0;
    this._camShake = {
      intensity: Math.max(prevRem, Number(intensity) || 0.15),
      duration: Math.max(0.05, Number(duration) || 0.25),
      elapsed: 0,
    };
  },

  triggerCameraPulse(zoomDelta = -3.0, duration = 0.26) {
    if (!this.active || isReducedMotion()) return;
    this._camPulse = {
      zoomDelta: Number(zoomDelta) || -3.0,
      duration: Math.max(0.08, Number(duration) || 0.26),
      elapsed: 0,
    };
  },

  /** Trigger a brief temporary additive FOV zoom punch for ultimate windups or heavy impacts. */
  _triggerSkillCameraAccent(move, phase = 'windup', animOff = false) {
    if (!this.active || animOff || !move || isReducedMotion()) return;
    const strip = (s) =>
      String(s || '')
        .toLowerCase()
        .replace(/^tm\d*_?/i, '')
        .replace(/[^a-z0-9]/g, '');
    const key = strip(move.name || move.id);
    const idKey = strip(move.id);

    if (phase === 'windup' && (ULTIMATE_WINDUP_CAM_MOVES.has(key) || ULTIMATE_WINDUP_CAM_MOVES.has(idKey))) {
      this._skillCamAccent = Math.min(this._skillCamAccent, -3.5);
    } else if (phase === 'impact' && (HEAVY_IMPACT_CAM_MOVES.has(key) || HEAVY_IMPACT_CAM_MOVES.has(idKey))) {
      this._skillCamAccent = Math.min(this._skillCamAccent, -2.5);
    }
  },

  pulseArenaLight(colorHex = 0xffffff, dipAmount = 0.45, duration = 0.35) {
    if (!this.active) return;
    if (isReducedMotion()) {
      // Gentler, slower dip instead of a strobe-like flicker.
      const d = Number(dipAmount);
      dipAmount = (Number.isFinite(d) ? d : 0.45) * 0.3;
      duration = Math.max(0.4, Number(duration) || 0.35);
    }
    this._pulseColor.set(colorHex ?? 0xffffff);
    this._lightPulseState.dipAmount = Math.max(0, Math.min(0.85, Number.isFinite(Number(dipAmount)) ? Number(dipAmount) : 0.45));
    this._lightPulseState.duration = Math.max(0.08, Number(duration) || 0.35);
    this._lightPulseState.elapsed = 0;
    this._lightPulse = this._lightPulseState;
  },

  _focusAttackCamera(isPlayerAttack) {
    if (isPlayerAttack) {
      this.camTargetPos.set(-1.7, ARENA_ORIGIN.y + 2.05, 5.2);
      this.camTargetLook.set(0.3, ARENA_ORIGIN.y + 0.9, -0.5);
    } else {
      this.camTargetPos.set(-1.5, ARENA_ORIGIN.y + 2.35, 5.4);
      this.camTargetLook.set(1.0, ARENA_ORIGIN.y + 0.9, -1.1);
    }
  },

  update(dt) {
    if (!this.active) return;
    this._elapsed += dt;
    this.playerModel?.update(dt);
    this.wildModel?.update(dt);
    this.trainerNpcModel?.update(dt);
    this.joeballModel?.update(dt);
    if (this.activeItemProp && this._itemPropAnim) {
      this._itemPropAnim.elapsed += dt;
      const p = Math.min(1, this._itemPropAnim.elapsed / this._itemPropAnim.duration);
      this.activeItemProp.update?.(dt);
      this.activeItemProp.root.rotation.y += dt * 4.2;
      this.activeItemProp.root.position.y = this._itemPropAnim.baseY + Math.sin(p * Math.PI * 0.65) * 0.38;
      const scalePop =
        p < 0.2
          ? 0.85 + (p / 0.2) * 0.25
          : p > 0.8
          ? Math.max(0.05, 1.1 * (1 - (p - 0.8) / 0.2))
          : 1.1 - (p - 0.2) * 0.1;
      this.activeItemProp.root.scale.setScalar(scalePop);
      if (p >= 1) {
        this._clearActiveItemProp();
      }
    }

    // Subtle faceted pad rim pulse
    const rimPulse = 0.52 + 0.16 * Math.sin(this._elapsed * 2.4);
    if (this.playerRimRing?.material) this.playerRimRing.material.opacity = rimPulse;
    if (this.wildRimRing?.material) {
      this.wildRimRing.material.opacity = 0.52 + 0.16 * Math.sin(this._elapsed * 2.4 + Math.PI * 0.6);
    }

    // Ambient low-poly faceted arena diamond motes
    if (this.arenaMotes && this._moteSeeds) {
      const dummy = this._moteDummy;
      for (let i = 0; i < this._moteSeeds.length; i++) {
        const s = this._moteSeeds[i];
        s.yOffset += s.speed * dt;
        if (s.yOffset > 5.0) s.yOffset = 0.3;
        const t = this._elapsed + s.phase;
        dummy.position.set(
          s.baseX + Math.sin(t * 0.9) * s.drift,
          ARENA_ORIGIN.y + s.yOffset,
          s.baseZ + Math.cos(t * 0.8) * s.drift
        );
        dummy.rotation.set(t * s.rotSpeedX, t * s.rotSpeedY, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        this.arenaMotes.setMatrixAt(i, dummy.matrix);
      }
      this.arenaMotes.instanceMatrix.needsUpdate = true;
    }

    // Arena light pulse (cinema dip + accent tint on shared scene lights)
    if (this._lightPulse) {
      this._lightPulse.elapsed += dt;
      const p = this._lightPulse.elapsed / this._lightPulse.duration;
      if (p >= 1) {
        this._lightPulse = null;
        if (this._sceneHemi) {
          this._sceneHemi.color.copy(this._baseFillColor);
          this._sceneHemi.intensity = this._baseFillIntensity;
        }
        if (this._sceneSun) {
          this._sceneSun.intensity = this._baseKeyIntensity;
        }
      } else {
        const env = p < 0.18 ? p / 0.18 : Math.pow(1 - (p - 0.18) / 0.82, 1.5);
        const dip = this._lightPulse.dipAmount * env;
        if (this._sceneHemi) {
          this._sceneHemi.intensity = Math.max(0.18, this._baseFillIntensity * (1 - dip));
          this._sceneHemi.color.copy(this._baseFillColor).lerp(this._lightPulse.color, 0.35 * env);
        }
        if (this._sceneSun) {
          this._sceneSun.intensity = Math.max(0.32, this._baseKeyIntensity * (1 - dip * 0.72));
        }
      }
    }

    // Camera FOV pulse + spring-damped skill camera accent
    let pulseDelta = 0;
    if (this._camPulse) {
      this._camPulse.elapsed += dt;
      const p = this._camPulse.elapsed / this._camPulse.duration;
      if (p >= 1) {
        this._camPulse = null;
      } else {
        pulseDelta = this._camPulse.zoomDelta * Math.sin(p * Math.PI);
      }
    }
    if (Math.abs(this._skillCamAccent) > 0.005) {
      this._skillCamAccent *= Math.exp(-9.5 * Math.min(0.1, Math.max(0, dt)));
      if (Math.abs(this._skillCamAccent) <= 0.005) this._skillCamAccent = 0;
    } else {
      this._skillCamAccent = 0;
    }
    const totalFovDelta = pulseDelta + this._skillCamAccent;
    if (Math.abs(totalFovDelta) > 0.005) {
      const targetFov = Math.max(24, Math.min(54, this._baseFov + totalFovDelta));
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.camera.fov !== this._baseFov) {
      this.camera.fov = this._baseFov;
      this.camera.updateProjectionMatrix();
    }

    // Smooth camera position, gentle idle drift & damped shake
    this.camCurrentPos.lerp(this.camTargetPos, Math.min(1, dt * 6));
    this.camCurrentLook.lerp(this.camTargetLook, Math.min(1, dt * 7));

    this._shakeOffset.set(0, 0, 0);
    if (this._camShake) {
      this._camShake.elapsed += dt;
      const p = this._camShake.elapsed / this._camShake.duration;
      if (p >= 1) {
        this._camShake = null;
      } else {
        const decay = (1 - p) * (1 - p);
        const amp = this._camShake.intensity * decay;
        this._shakeOffset.set(
          Math.sin(this._elapsed * 58.0) * amp,
          Math.cos(this._elapsed * 71.0) * amp * 0.75,
          Math.sin(this._elapsed * 43.0) * amp * 0.5
        );
      }
    }

    const driftX = Math.sin(this._elapsed * 0.42) * 0.14;
    const driftY = Math.cos(this._elapsed * 0.68) * 0.035;
    this.camera.position.set(
      this.camCurrentPos.x + driftX + this._shakeOffset.x,
      this.camCurrentPos.y + driftY + this._shakeOffset.y,
      this.camCurrentPos.z + this._shakeOffset.z
    );
    this.camera.lookAt(this.camCurrentLook);

    this.arenaEnv?.update(dt, this._elapsed);
    this.battleVfx?.update(dt, this._elapsed);
  },

  dispose() {
    this.setActive(false);
    this.arenaEnv?.dispose?.();
    this.battleVfx?.dispose?.();
    this.skyMesh?.geometry?.dispose?.();
    this.skyMesh?.material?.dispose?.();
    this.groundMesh?.geometry?.dispose?.();
    this.groundMesh?.material?.dispose?.();
    this.playerPadMesh?.geometry?.dispose?.();
    this.playerPadMesh?.material?.dispose?.();
    this.wildPadMesh?.geometry?.dispose?.();
    this.wildPadMesh?.material?.dispose?.();
    this.playerTrimMesh?.geometry?.dispose?.();
    this.playerTrimMesh?.material?.dispose?.();
    this.wildTrimMesh?.geometry?.dispose?.();
    this.wildTrimMesh?.material?.dispose?.();
    this.playerRimRing?.geometry?.dispose?.();
    this.playerRimRing?.material?.dispose?.();
    this.wildRimRing?.geometry?.dispose?.();
    this.wildRimRing?.material?.dispose?.();
    this.arenaMotes?.geometry?.dispose?.();
    this.arenaMotes?.material?.dispose?.();
    this.arenaMotes?.dispose?.();
  },
};
