// Battle PRESENTATION: Creature / trainer / Joeball / item-prop models: spawning, disposal, faint
// and capture choreography.
// Installed on BattleScene.prototype.
import * as THREE from 'three';
import { instantiateModel, preloadModel } from '../../engine/assetLoader.js';
import { SPECIES } from '../../data/creatures.js';
import { getItemModelUrl } from '../../data/items.js';
import { audio } from '../../engine/audio.js';
import {
  ARENA_ORIGIN,
  PLAYER_POS,
  WILD_POS,
  TRAINER_NPC_POS,
  _tmpVecA,
  faceTargetYaw,
} from './arenaConstants.js';

export const modelMethods = {
  async _spawnTrainerNpcModel(trainer) {
    this.trainerNpcModel = await instantiateModel(
      trainer.modelUrl || '/models/npcs/trainer_scout.glb',
      { targetHeight: 1.65, fallbackColor: 0xf43f5e }
    );
    this.trainerNpcModel.root.position.copy(TRAINER_NPC_POS);
    faceTargetYaw(this.trainerNpcModel.root, TRAINER_NPC_POS, PLAYER_POS);
    this.trainerNpcModel.root.scale.setScalar(1);
    this.trainerNpcModel.root.visible = true;
    this.trainerNpcModel.play('Challenge', { loop: THREE.LoopOnce });
    this.group.add(this.trainerNpcModel.root);
  },

  /** Spawn both active creatures (and give the VFX controller up to 600 ms to warm up). */
  async _spawnBattleModels() {
    await Promise.all([
      this._spawnPlayerModel(this.playerCreature.speciesId),
      this._spawnWildModel(this.wildCreature.speciesId),
      this.battleVfx?.ensureReady
        ? Promise.race([
            this.battleVfx.ensureReady(),
            new Promise((resolve) => setTimeout(resolve, 600)),
          ])
        : Promise.resolve(),
    ]);
  },

  /** Lavender Tower: tint the unidentified ghost's materials dark and translucent. */
  _applyUnidentifiedGhostLook() {
    if (!this.wildModel?.root) return;
    this.wildModel.root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const cloned = mats.map((m) => {
        const cm = m.clone();
        if (cm.color?.setHex) cm.color.setHex(0x1e1b4b);
        if (cm.emissive?.setHex) {
          cm.emissive.setHex(0x4c1d95);
          cm.emissiveIntensity = 0.7;
        }
        cm.transparent = true;
        cm.opacity = 0.72;
        return cm;
      });
      obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
    });
  },

  /** Warm remaining party/enemy bench GLBs and Joeballs in the background so switches/throws never hitch. */
  _preloadBenchModels() {
    for (const c of this.party.slice(1)) {
      const u = c?.speciesId && SPECIES[c.speciesId]?.modelUrl;
      if (u) preloadModel(u);
    }
    if (this.mode === 'trainer') {
      for (const c of this.enemyTeam.slice(1)) {
        const u = c?.speciesId && SPECIES[c.speciesId]?.modelUrl;
        if (u) preloadModel(u);
      }
    } else {
      preloadModel('/models/joeball.glb');
      for (const ballId of ['joeball', 'great_joeball', 'ultra_joeball', 'master_joeball', 'safari_joeball']) {
        const ballUrl = getItemModelUrl(ballId);
        if (ballUrl) preloadModel(ballUrl);
      }
    }
  },

  _setModelVisible(model, visible) {
    if (model?.root) model.root.visible = visible;
  },

  _clearActiveItemProp() {
    this._itemPropToken = (this._itemPropToken || 0) + 1;
    if (this.activeItemProp) {
      this.group.remove(this.activeItemProp.root);
      this.activeItemProp.dispose?.();
      this.activeItemProp = null;
    }
    this._itemPropAnim = null;
  },

  _playBattleItemPop(itemId, targetPos) {
    const modelUrl = getItemModelUrl(itemId);
    if (!modelUrl || !this.active) return;
    this._clearActiveItemProp();
    const token = this._itemPropToken;
    const baseX = targetPos?.x ?? PLAYER_POS.x;
    const baseY = (targetPos?.y ?? PLAYER_POS.y) + 0.95;
    const baseZ = (targetPos?.z ?? PLAYER_POS.z) + 0.45;
    instantiateModel(modelUrl, { targetHeight: 0.45 })
      .then((inst) => {
        if (!inst) return;
        if (!this.active || token !== this._itemPropToken) {
          inst.dispose?.();
          return;
        }
        inst.root.position.set(baseX, baseY, baseZ);
        inst.root.scale.setScalar(0.85);
        this.group.add(inst.root);
        this.activeItemProp = inst;
        this._itemPropAnim = {
          elapsed: 0,
          duration: 0.65,
          baseY,
        };
      })
      .catch(() => {});
  },

  _clearModels() {
    // Invalidate in-flight creature spawns so their results get disposed instead of attached.
    this._playerSpawnToken = (this._playerSpawnToken || 0) + 1;
    this._wildSpawnToken = (this._wildSpawnToken || 0) + 1;
    for (const m of [this.playerModel, this.wildModel, this.trainerNpcModel, this.joeballModel]) {
      if (m) {
        this.group.remove(m.root);
        m.dispose?.();
      }
    }
    this.playerModel = null;
    this.wildModel = null;
    this.trainerNpcModel = null;
    this.joeballModel = null;
    this._clearActiveItemProp();
  },

  async _spawnPlayerModel(speciesId) {
    const token = (this._playerSpawnToken = (this._playerSpawnToken || 0) + 1);
    if (this.playerModel) {
      this.group.remove(this.playerModel.root);
      this.playerModel.dispose?.();
    }
    const sp = SPECIES[speciesId];
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: (sp.targetHeight || 1.0) * 1.12,
      combatMode: true,
    });
    if (token !== this._playerSpawnToken) {
      // Superseded by a newer spawn or battle teardown: release the instance (and its ref-count).
      inst?.dispose?.();
      return;
    }
    this.playerModel = inst;
    this.playerModel.root.position.copy(PLAYER_POS);
    faceTargetYaw(this.playerModel.root, PLAYER_POS, WILD_POS);
    this.playerModel.root.scale.setScalar(1);
    this.playerModel.root.visible = true;
    this.playerModel.play('Idle', { timeScale: 1.25 });
    this.playerModel.triggerJuice?.('sendout');
    this.group.add(this.playerModel.root);
  },

  async _spawnWildModel(speciesId) {
    const token = (this._wildSpawnToken = (this._wildSpawnToken || 0) + 1);
    if (this.wildModel) {
      this.group.remove(this.wildModel.root);
      this.wildModel.dispose?.();
    }
    const sp = SPECIES[speciesId];
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: (sp.targetHeight || 1.0) * 1.18,
      combatMode: true,
    });
    if (token !== this._wildSpawnToken) {
      inst?.dispose?.();
      return;
    }
    this.wildModel = inst;
    this.wildModel.root.position.copy(WILD_POS);
    faceTargetYaw(this.wildModel.root, WILD_POS, PLAYER_POS);
    this.wildModel.root.scale.setScalar(1);
    this.wildModel.root.visible = true;
    this.wildModel.play('Idle', { timeScale: 1.25 });
    this.wildModel.triggerJuice?.('sendout');
    this.group.add(this.wildModel.root);
  },

  _syncPersistentEffects() {
    if (!this.battleVfx || !this.active) return;
    this.battleVfx.syncPersistentEffects({
      playerPos: PLAYER_POS,
      enemyPos: WILD_POS,
      playerCreature: this.playerCreature,
      enemyCreature: this.wildCreature,
      playerVolatiles: this.playerVolatiles,
      enemyVolatiles: this.enemyVolatiles,
    });
  },

  async _animateContactLunge(atkModel, fromBasePos, toBasePos, animOff, phase = 'forward') {
    if (!atkModel?.root || !fromBasePos || !toBasePos) return;
    const totalMs = animOff ? 40 : phase === 'forward' ? 115 : 135;
    const steps = animOff ? 3 : 8;
    const stepMs = Math.max(10, Math.round(totalMs / steps));
    const startPos = this._lungeStartPos.copy(atkModel.root.position);
    const endPos =
      phase === 'forward'
        ? this._lungeEndPos.lerpVectors(fromBasePos, toBasePos, 0.46)
        : this._lungeEndPos.copy(fromBasePos);
    const keepY = startPos.y;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = phase === 'forward' ? 1 - Math.pow(1 - t, 2) : t * (2 - t);
      atkModel.root.position.lerpVectors(startPos, endPos, eased);
      atkModel.root.position.y = keepY + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.16 : 0.08);
      await new Promise((r) => setTimeout(r, stepMs));
    }
    atkModel.root.position.x = endPos.x;
    atkModel.root.position.z = endPos.z;
    atkModel.root.position.y = keepY;
  },

  async _animateFaintDrop(model, speciesId, durationMs = 680) {
    const animOff = this.options?.battleAnims === false;
    if (speciesId) {
      audio.playCry?.(speciesId, { fainted: true });
      await this._waitRealMs(animOff ? 90 : 480);
    }
    audio.playFaint?.();
    const faintPos = _tmpVecA.copy(model?.root?.position || WILD_POS);
    faintPos.y += 0.65;
    this.battleVfx?.playFaint(faintPos, SPECIES[speciesId]?.type || 'Normal', { animOff });
    if (!model?.root) {
      await this._wait(durationMs, true);
      return;
    }

    const totalMs = animOff ? Math.min(140, durationMs) : durationMs;
    const steps = animOff ? 5 : 18;
    const stepMs = Math.max(10, Math.round(totalMs / steps));
    const startY = model.root.position.y;
    const startRotX = model.root.rotation.x;

    model.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: true });
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = t * t;
      model.root.position.y = startY - 1.45 * eased;
      model.root.rotation.x = startRotX + 0.55 * eased;
      await new Promise((r) => setTimeout(r, stepMs));
    }

    model.root.visible = false;
    model.root.position.y = startY;
    model.root.rotation.x = startRotX;
    await this._waitRealMs(animOff ? 40 : 240);
  },

  async _slideTrainerNpcForward() {
    this.camTargetPos.set(-0.25, ARENA_ORIGIN.y + 1.8, 2.75);
    this.camTargetLook.set(2.1, ARENA_ORIGIN.y + 1.0, -2.1);

    if (!this.trainerNpcModel?.root) return;
    const clips = Array.isArray(this.trainerNpcModel.clips) ? this.trainerNpcModel.clips : [];
    const clipName = clips.includes('Talk') ? 'Talk' : 'Challenge';
    this.trainerNpcModel.play?.(clipName, { loop: THREE.LoopRepeat });

    const startPos = this._lungeStartPos.copy(this.trainerNpcModel.root.position);
    const endPos = this._lungeEndPos.set(2.1, ARENA_ORIGIN.y + 0.02, -2.1);
    const animOff = this.options?.battleAnims === false;
    const steps = animOff ? 5 : 18;
    const stepMs = animOff ? 20 : 24;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const smooth = 1 - Math.pow(1 - t, 2);
      this.trainerNpcModel.root.position.lerpVectors(startPos, endPos, smooth);
      faceTargetYaw(this.trainerNpcModel.root, this.trainerNpcModel.root.position, PLAYER_POS);
      await new Promise((r) => setTimeout(r, stepMs));
    }
  },

  /** Ball flight from the player to the foe, absorb, drop and bounces (ends resting on the ground). */
  async _animateBallThrow(ballId) {
    if (this.joeballModel) {
      this.group.remove(this.joeballModel.root);
      this.joeballModel.dispose?.();
    }
    const ballModelUrl = getItemModelUrl(ballId) || '/models/joeball.glb';
    this.joeballModel = await instantiateModel(ballModelUrl, { targetHeight: 0.42 });
    const startPos = this._ballStartPos.copy(PLAYER_POS);
    startPos.x -= 0.4;
    startPos.y += 1.3;
    startPos.z += 0.9;
    this.joeballModel.root.position.copy(startPos);
    this.joeballModel.root.lookAt(this.camera.position.x, startPos.y, this.camera.position.z);
    this.group.add(this.joeballModel.root);

    this.camTargetPos.set(0.3, ARENA_ORIGIN.y + 1.45, 0.9);
    this.camTargetLook.set(WILD_POS.x, ARENA_ORIGIN.y + 0.55, WILD_POS.z);

    const apexPos = this._ballApexPos.copy(WILD_POS);
    apexPos.y += 1.35;
    const animOff = this.options?.battleAnims === false;
    audio.playThrow();
    this.battleVfx?.playCaptureThrow(startPos, apexPos, { ballId, animOff });
    const steps = animOff ? 8 : 22;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.joeballModel.root.position.lerpVectors(startPos, apexPos, t);
      this.joeballModel.root.position.y += Math.sin(t * Math.PI) * 1.15;
      this.joeballModel.root.rotation.x += 0.28;
      await this._wait(16, true);
    }

    this.joeballModel.play('Open', { loop: THREE.LoopOnce });
    audio.playBallPoof?.();
    this.battleVfx?.playCaptureAbsorb(_tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.65, WILD_POS.z), {
      ballId,
      animOff,
    });
    for (let i = 0; i < 10; i++) {
      const s = Math.max(0.01, 1 - i / 9);
      this.wildModel.root.scale.setScalar(s);
      await this._wait(24, true);
    }
    this.wildModel.root.visible = false;

    const groundOrbPos = this._ballGroundPos.copy(WILD_POS);
    const dropSteps = animOff ? 6 : 14;
    for (let i = 1; i <= dropSteps; i++) {
      const t = i / dropSteps;
      this.joeballModel.root.position.lerpVectors(apexPos, groundOrbPos, t * t);
      await this._wait(animOff ? 12 : 18, true);
    }
    audio.playBump?.();
    const bounceHeights = animOff ? [0.22] : [0.58, 0.30, 0.12];
    const bounceDurations = animOff ? [6] : [14, 10, 7];
    for (let b = 0; b < bounceHeights.length; b++) {
      const h = bounceHeights[b];
      const bSteps = bounceDurations[b];
      for (let i = 1; i <= bSteps; i++) {
        const u = i / bSteps;
        this.joeballModel.root.position.copy(groundOrbPos);
        this.joeballModel.root.position.y += Math.sin(u * Math.PI) * h;
        this.joeballModel.root.rotation.x += 0.08 * (1 - b * 0.25);
        await this._wait(animOff ? 10 : 18, true);
      }
      audio.playBump?.();
    }
    this.joeballModel.root.position.copy(groundOrbPos);
    this.joeballModel.root.rotation.set(0, -0.6, 0);
  },

  async _animateBallWobble(w) {
    const animOff = this.options?.battleAnims === false;
    const groundOrbPos = this._ballGroundPos;
    audio.playWobble();
    this.joeballModel.play('Wobble', { loop: THREE.LoopOnce });
    this.battleVfx?.playCaptureWobble(_tmpVecA.set(groundOrbPos.x, groundOrbPos.y + 0.25, groundOrbPos.z), w, {
      animOff,
    });
    await this._wait(1100, true);
  },

  async _animateCaptureSuccess() {
    const animOff = this.options?.battleAnims === false;
    const groundOrbPos = this._ballGroundPos;
    await this._wait(620, true);
    audio.playBallClick?.();
    await this._wait(360, true);
    audio.playCatchSuccess();
    this.battleVfx?.playCaptureSuccess(_tmpVecA.set(groundOrbPos.x, groundOrbPos.y + 0.35, groundOrbPos.z), {
      animOff,
    });
  },

  _animateCaptureBreakout() {
    const animOff = this.options?.battleAnims === false;
    audio.playCatchFail();
    audio.playBallPoof?.();
    this.joeballModel.play('Open', { loop: THREE.LoopOnce });
    this.wildModel.root.visible = true;
    this.wildModel.root.scale.setScalar(1);
    this.battleVfx?.playCaptureBreakout(_tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.65, WILD_POS.z), {
      animOff,
    });
  },

  _disposeJoeball() {
    this.group.remove(this.joeballModel.root);
    this.joeballModel.dispose?.();
    this.joeballModel = null;
  },
};
