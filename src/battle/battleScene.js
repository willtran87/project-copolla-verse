import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, awardCreatureXp, createCreatureInstance } from '../data/creatures.js';
import { getTypeEffectiveness } from '../data/types.js';
import { audio } from '../engine/audio.js';

const ARENA_ORIGIN = new THREE.Vector3(0, 80, 0);
const PLAYER_POS = new THREE.Vector3(-1.8, 80.02, 1.9);
const WILD_POS = new THREE.Vector3(1.8, 80.02, -1.9);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class BattleScene {
  constructor(scene, camera, vfx, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks;

    this.group = new THREE.Group();
    this.group.name = 'BattleArenaGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this.active = false;
    this.busy = false;
    this.playerCreature = null;
    this.wildCreature = null;
    this.playerModel = null;
    this.wildModel = null;
    this.joeballModel = null;

    this.camTargetPos = new THREE.Vector3(-4.2, 83.2, 6.2);
    this.camTargetLook = new THREE.Vector3(0.4, 80.7, -0.4);
    this.camCurrentLook = new THREE.Vector3(0.4, 80.7, -0.4);

    this._buildArena();
  }

  _buildArena() {
    // Sunlit battle meadow disc
    const groundGeo = new THREE.CylinderGeometry(16, 17, 1.2, 32);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x5ab850,
      roughness: 0.92,
      flatShading: true,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(ARENA_ORIGIN.x, ARENA_ORIGIN.y - 0.6, ARENA_ORIGIN.z);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Pedestal rings
    for (const [pos, col] of [
      [PLAYER_POS, 0x86efac],
      [WILD_POS, 0xfef08a],
    ]) {
      const padGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.08, 20);
      const padMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, flatShading: true });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(pos.x, ARENA_ORIGIN.y + 0.02, pos.z);
      pad.receiveShadow = true;
      this.group.add(pad);
    }

    // Ring of distant low-poly hills around arena
    const hillGeo = new THREE.ConeGeometry(4.5, 4.2, 6);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3e8e41, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(Math.cos(a) * 18, ARENA_ORIGIN.y + 1.2, Math.sin(a) * 18);
      hill.rotation.y = a;
      hill.scale.set(1.2, 0.7 + (i % 3) * 0.35, 1.0);
      this.group.add(hill);
    }
  }

  async startBattle({ party, wildSpeciesId, wildLevel, onStateUpdate }) {
    this.onStateUpdate = onStateUpdate;
    this.party = party;
    this.active = true;
    this.busy = false;
    this.group.visible = true;

    this._clearModels();

    // Pick first healthy creature
    let activeIdx = this.party.findIndex((c) => c.hp > 0);
    if (activeIdx < 0) activeIdx = 0;
    this.playerCreature = this.party[activeIdx];
    this.wildCreature = createCreatureInstance(wildSpeciesId, wildLevel);

    await this._spawnPlayerModel(this.playerCreature.speciesId);
    await this._spawnWildModel(this.wildCreature.speciesId);

    this._setHeroCamera();
    this.camera.position.copy(this.camTargetPos);
    this.camCurrentLook.copy(this.camTargetLook);
    this.camera.lookAt(this.camCurrentLook);

    this.vfx.spawnBurst(WILD_POS.clone().add(new THREE.Vector3(0, 0.7, 0)), this.wildCreature.type, 22, 3.8);
    this._emitUI(`A wild ${this.wildCreature.name} (Lv.${this.wildCreature.level}) with Joe's face appeared!`);
  }

  setActive(val) {
    this.active = val;
    this.group.visible = val;
    if (!val) {
      this._clearModels();
    }
  }

  _clearModels() {
    for (const m of [this.playerModel, this.wildModel, this.joeballModel]) {
      if (m) this.group.remove(m.root);
    }
    this.playerModel = null;
    this.wildModel = null;
    this.joeballModel = null;
  }

  async _spawnPlayerModel(speciesId) {
    if (this.playerModel) this.group.remove(this.playerModel.root);
    const sp = SPECIES[speciesId];
    this.playerModel = await instantiateModel(sp.modelUrl, { targetHeight: sp.targetHeight * 1.25 });
    this.playerModel.root.position.copy(PLAYER_POS);
    // Face toward wild creature
    this.playerModel.root.lookAt(WILD_POS.x, PLAYER_POS.y, WILD_POS.z);
    this.playerModel.play('Idle');
    this.group.add(this.playerModel.root);
  }

  async _spawnWildModel(speciesId) {
    if (this.wildModel) this.group.remove(this.wildModel.root);
    const sp = SPECIES[speciesId];
    this.wildModel = await instantiateModel(sp.modelUrl, { targetHeight: sp.targetHeight * 1.32 });
    this.wildModel.root.position.copy(WILD_POS);
    // Face toward player & camera so Joe's face is proudly visible!
    this.wildModel.root.lookAt(PLAYER_POS.x, WILD_POS.y, PLAYER_POS.z);
    this.wildModel.play('Idle');
    this.group.add(this.wildModel.root);
  }

  _setHeroCamera() {
    this.camTargetPos.set(-5.0, ARENA_ORIGIN.y + 2.65, 3.8);
    this.camTargetLook.set(0.2, ARENA_ORIGIN.y + 0.85, -0.2);
  }

  _emitUI(logText, extra = {}) {
    this.onStateUpdate?.({
      player: this.playerCreature,
      wild: this.wildCreature,
      busy: this.busy,
      log: logText,
      ...extra,
    });
  }

  async executeMove(moveIndex) {
    if (this.busy || !this.active) return;
    const move = this.playerCreature.moves[moveIndex];
    if (!move) return;

    this.busy = true;
    const playerFirst = this.playerCreature.spd >= this.wildCreature.spd;

    if (playerFirst) {
      await this._performAttack(this.playerCreature, this.wildCreature, this.playerModel, this.wildModel, move, true);
      if (this.wildCreature.hp <= 0) {
        await this._handleWildFainted();
        return;
      }
      await this._wildTurn();
    } else {
      await this._wildTurn();
      if (this.playerCreature.hp <= 0) {
        await this._handlePlayerFainted();
        return;
      }
      await this._performAttack(this.playerCreature, this.wildCreature, this.playerModel, this.wildModel, move, true);
      if (this.wildCreature.hp <= 0) {
        await this._handleWildFainted();
        return;
      }
    }

    this._setHeroCamera();
    this.busy = false;
    this._emitUI(`What will ${this.playerCreature.name} do?`);
  }

  async _wildTurn() {
    const moves = this.wildCreature.moves;
    const wildMove = moves[Math.floor(Math.random() * moves.length)];
    await this._performAttack(this.wildCreature, this.playerCreature, this.wildModel, this.playerModel, wildMove, false);
    if (this.playerCreature.hp <= 0) {
      await this._handlePlayerFainted();
    }
  }

  async _performAttack(attacker, defender, atkModel, defModel, move, isPlayerAttack) {
    this._emitUI(`${isPlayerAttack ? attacker.name : 'Wild ' + attacker.name} used ${move.name}!`);

    // Camera focus on attacker briefly
    if (isPlayerAttack) {
      this.camTargetPos.set(-3.2, ARENA_ORIGIN.y + 2.3, 4.4);
      this.camTargetLook.set(0.2, ARENA_ORIGIN.y + 0.85, -0.3);
    } else {
      this.camTargetPos.set(-2.8, ARENA_ORIGIN.y + 2.5, 4.8);
      this.camTargetLook.set(1.2, ARENA_ORIGIN.y + 0.9, -1.2);
    }

    atkModel.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
    await wait(240);

    const fromPos = atkModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
    const toPos = defModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
    this.vfx.spawnStream(fromPos, toPos, move.vfx || move.type, 0.34);
    await wait(280);

    // Damage calculation
    const eff = getTypeEffectiveness(move.type, defender.type);
    const stab = attacker.type === move.type ? 1.2 : 1.0;
    const dmg = Math.max(
      4,
      Math.round((((2 * attacker.level) / 5 + 2) * move.power * (attacker.atk / Math.max(18, defender.def))) / 18 * stab * eff * (0.9 + Math.random() * 0.18))
    );

    defender.hp = Math.max(0, defender.hp - dmg);
    defModel.play('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
    defModel.flash(0xffffff, 180);
    this.vfx.spawnBurst(toPos, move.vfx || move.type, 26, 4.5, 0.65);

    if (eff > 1.05) {
      audio.playSuperEffective();
    } else {
      audio.playHit();
    }

    const effMsg = eff > 1.05 ? " It's super effective!" : eff < 0.95 ? " It's not very effective..." : '';
    this._emitUI(`${isPlayerAttack ? attacker.name : 'Wild ' + attacker.name} used ${move.name}! (-${dmg} HP)${effMsg}`);

    await wait(700);
    atkModel.play('Idle');
    defModel.play('Idle');
  }

  async throwJoeball() {
    if (this.busy || !this.active) return;
    if (!this.callbacks.consumeJoeball?.()) {
      this._emitUI('No Joeballs left! Visit the Healing Joe-Shrine to restock.');
      return;
    }

    this.busy = true;
    this._emitUI('You threw a Joeball!');
    audio.playThrow();

    if (this.joeballModel) this.group.remove(this.joeballModel.root);
    this.joeballModel = await instantiateModel('/models/joeball.glb', { targetHeight: 0.42 });
    const startPos = PLAYER_POS.clone().add(new THREE.Vector3(-0.4, 1.3, 0.9));
    this.joeballModel.root.position.copy(startPos);
    this.joeballModel.root.lookAt(this.camera.position.x, startPos.y, this.camera.position.z);
    this.group.add(this.joeballModel.root);

    // Dramatic capture camera
    this.camTargetPos.set(0.3, ARENA_ORIGIN.y + 1.45, 0.9);
    this.camTargetLook.set(WILD_POS.x, ARENA_ORIGIN.y + 0.55, WILD_POS.z);

    // Arc to wild creature
    const apexPos = WILD_POS.clone().add(new THREE.Vector3(0, 1.35, 0));
    const steps = 22;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Vector3().lerpVectors(startPos, apexPos, t);
      p.y += Math.sin(t * Math.PI) * 1.15;
      this.joeballModel.root.position.copy(p);
      this.joeballModel.root.rotation.x += 0.28;
      await wait(16);
    }

    // Open orb & absorb creature
    this.joeballModel.play('Open', { loop: THREE.LoopOnce });
    this.vfx.spawnBurst(WILD_POS.clone().add(new THREE.Vector3(0, 0.65, 0)), 'Catch', 28, 4.0);
    for (let i = 0; i < 10; i++) {
      const s = Math.max(0.01, 1 - i / 9);
      this.wildModel.root.scale.setScalar(s);
      await wait(24);
    }
    this.wildModel.root.visible = false;

    // Drop to pedestal
    const groundOrbPos = WILD_POS.clone();
    for (let i = 1; i <= 12; i++) {
      this.joeballModel.root.position.lerpVectors(apexPos, groundOrbPos, i / 12);
      await wait(16);
    }
    this.joeballModel.root.rotation.set(0, -0.6, 0);

    const hpRatio = this.wildCreature.hp / this.wildCreature.maxHp;
    const sp = SPECIES[this.wildCreature.speciesId];
    const catchProb = Math.min(0.95, Math.max(0.35, (1 - hpRatio * 0.62) * sp.catchRate + 0.14));
    const caught = Math.random() < catchProb;
    const wobbles = caught ? 3 : 1 + Math.floor(Math.random() * 2);

    for (let w = 0; w < wobbles; w++) {
      this._emitUI(`Wobble${'.'.repeat(w + 1)}`);
      audio.playWobble();
      this.joeballModel.play('Wobble', { loop: THREE.LoopOnce });
      await wait(780);
    }

    if (caught) {
      audio.playCatchSuccess();
      this.vfx.spawnBurst(groundOrbPos.clone().add(new THREE.Vector3(0, 0.35, 0)), 'Catch', 38, 5.2, 0.9);
      const xpGain = 26 + this.wildCreature.level * 6;
      const leveledUp = awardCreatureXp(this.playerCreature, xpGain);
      if (leveledUp) audio.playLevelUp();

      this._emitUI(
        `Gotcha! ${this.wildCreature.name} (with Joe's face) was caught! +${xpGain} XP${leveledUp ? ` • ${this.playerCreature.name} reached Lv.${this.playerCreature.level}!` : ''}`
      );
      await wait(1450);
      this.busy = false;
      this.callbacks.onBattleEnd?.({ outcome: 'caught', caughtCreature: this.wildCreature });
    } else {
      audio.playCatchFail();
      this._emitUI(`Oh no! ${this.wildCreature.name} broke free!`);
      this.joeballModel.play('Open', { loop: THREE.LoopOnce });
      this.wildModel.root.visible = true;
      this.wildModel.root.scale.setScalar(1);
      this.vfx.spawnBurst(WILD_POS.clone().add(new THREE.Vector3(0, 0.65, 0)), 'Normal', 18, 3.5);
      await wait(450);
      this.group.remove(this.joeballModel.root);
      this.joeballModel = null;

      this._setHeroCamera();
      await this._wildTurn();
      if (this.playerCreature.hp > 0) {
        this.busy = false;
        this._emitUI(`What will ${this.playerCreature.name} do?`);
      }
    }
  }

  async switchCreature(partyIndex, freeSwitch = false) {
    if ((this.busy && !freeSwitch) || !this.active) return;
    const next = this.party[partyIndex];
    if (!next || next.hp <= 0 || next === this.playerCreature) return;

    this.busy = true;
    this.playerCreature = next;
    this.vfx.spawnBurst(PLAYER_POS.clone().add(new THREE.Vector3(0, 0.7, 0)), next.type, 20, 3.6);
    await this._spawnPlayerModel(next.speciesId);
    this._emitUI(`Go! ${next.name}!`);
    await wait(650);

    if (!freeSwitch) {
      await this._wildTurn();
    }
    if (this.playerCreature.hp > 0) {
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${this.playerCreature.name} do?`);
    }
  }

  async tryRun() {
    if (this.busy || !this.active) return;
    this.busy = true;
    audio.playSelect();
    this._emitUI('Got away safely!');
    await wait(550);
    this.busy = false;
    this.callbacks.onBattleEnd?.({ outcome: 'ran' });
  }

  async _handleWildFainted() {
    this.vfx.spawnBurst(WILD_POS.clone().add(new THREE.Vector3(0, 0.6, 0)), 'Normal', 22, 3.5);
    this.wildModel.root.visible = false;
    const xpGain = 22 + this.wildCreature.level * 5;
    const leveledUp = awardCreatureXp(this.playerCreature, xpGain);
    if (leveledUp) audio.playLevelUp();

    this._emitUI(
      `Wild ${this.wildCreature.name} fainted! ${this.playerCreature.name} gained ${xpGain} XP${leveledUp ? ` and grew to Lv.${this.playerCreature.level}!` : '!'}`
    );
    await wait(1350);
    this.busy = false;
    this.callbacks.onBattleEnd?.({ outcome: 'win' });
  }

  async _handlePlayerFainted() {
    this.playerModel.root.visible = false;
    const nextIdx = this.party.findIndex((c) => c.hp > 0);
    if (nextIdx >= 0) {
      this._emitUI(`${this.playerCreature.name} fainted! Sending out ${this.party[nextIdx].name}...`, {
        mustSwitch: false,
      });
      await wait(950);
      await this.switchCreature(nextIdx, true);
    } else {
      this._emitUI('All your Joe-creatures fainted! Rushing back to the Healing Joe-Shrine...');
      await wait(1400);
      this.busy = false;
      this.callbacks.onBattleEnd?.({ outcome: 'blackout' });
    }
  }

  update(dt) {
    if (!this.active) return;
    this.playerModel?.update(dt);
    this.wildModel?.update(dt);
    this.joeballModel?.update(dt);
    this.camera.position.lerp(this.camTargetPos, Math.min(1, dt * 6));
    this.camCurrentLook.lerp(this.camTargetLook, Math.min(1, dt * 7));
    this.camera.lookAt(this.camCurrentLook);
  }
}
