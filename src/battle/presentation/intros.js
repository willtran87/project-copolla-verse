// Battle PRESENTATION: Battle-opening sequences (wild, trainer, Old Man demo).
// Installed on BattleScene.prototype.
import * as THREE from 'three';
import { SPECIES } from '../../data/creatures.js';
import { audio } from '../../engine/audio.js';
import { PLAYER_POS, WILD_POS, _tmpVecA } from './arenaConstants.js';
import { getDisplayName } from '../engine/battleState.js';

export const introMethods = {
  async _playWildIntroSequence(wildLabel) {
    const animOff = this.options?.battleAnims === false;
    audio.playCry?.(this.wildCreature.speciesId);
    const isLegendary =
      this.mode === 'legendary' || Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary);
    this.wildModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary, animOff }
    );
    const openMsg =
      this.mode === 'legendary'
        ? `A wild ${wildLabel} appeared!`
        : this.mode === 'static'
        ? `${wildLabel} attacked!`
        : `A wild ${wildLabel} appeared!`;
    await this._say(openMsg, 0, { waitForInput: true, minWaitMs: 420 });
    if (!this.active || this.mode === 'trainer') return;

    if (this.playerModel?.root) this.playerModel.root.visible = true;
    this.playerModel?.triggerJuice?.('sendout');
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.7, PLAYER_POS.z),
      this.playerCreature.type,
      { isLegendary: Boolean(SPECIES[this.playerCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.playerCreature.speciesId);
    await this._say(`Go! ${getDisplayName(this.playerCreature)}!`, 850);
    if (!this.active) return;

    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  },

  async _playTrainerIntroSequence(wildLabel) {
    await this._say(`${this.trainerDisplayName} wants to fight!`, 0, { waitForInput: true, minWaitMs: 420 });
    if (!this.active || this.mode !== 'trainer') return;
    const animOff = this.options?.battleAnims === false;

    if (this.wildModel?.root) this.wildModel.root.visible = true;
    this.wildModel?.triggerJuice?.('sendout');
    this.trainerNpcModel?.play?.('Challenge', { loop: THREE.LoopOnce });
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary: Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.wildCreature.speciesId);
    await this._say(`${this.trainerDisplayName} sent out ${wildLabel}!`, 1050);
    if (!this.active) return;

    if (this.playerModel?.root) this.playerModel.root.visible = true;
    this.playerModel?.triggerJuice?.('sendout');
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.7, PLAYER_POS.z),
      this.playerCreature.type,
      { isLegendary: Boolean(SPECIES[this.playerCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.playerCreature.speciesId);
    await this._say(`Go! ${getDisplayName(this.playerCreature)}!`, 900);
    if (!this.active) return;

    this.trainerNpcModel?.play?.('Idle');
    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  },

  async _playOldManDemoSequence() {
    const animOff = this.options?.battleAnims === false;
    audio.playCry?.(this.wildCreature.speciesId);
    this.wildModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary: false, animOff }
    );
    await this._say(`A wild ${getDisplayName(this.wildCreature)} appeared!`, 0, {
      waitForInput: true,
      minWaitMs: 420,
    });
    if (!this.active) return;
    await this._say('Old Man: Watch closely! Toss a Joeball!', 900);
    if (!this.active) return;
    this.busy = false;
    await this.throwJoeball('joeball', { demoGuaranteed: true });
  },
};
