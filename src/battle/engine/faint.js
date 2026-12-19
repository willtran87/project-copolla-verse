// Battle RULES (no three.js / DOM): Fainting: foe / player faints, replacements, trainer
// progression and the win / blackout outcomes.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { SPECIES } from '../../data/creatures.js';
import * as trainersMod from '../../data/trainers.js';
import { clearCreatureVolatiles, getDisplayName, resetStages } from './battleState.js';

export const faintMethods = {
  async _handleEnemyFainted() {
    await this._animateFaintDrop(this.wildModel, this.wildCreature?.speciesId);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

    if (this.playerCreature && this.playerCreature.hp <= 0) {
      this.sfx.setLowHpAlarm?.(false);
      await this._animateFaintDrop(this.playerModel, this.playerCreature?.speciesId);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      await this._say(`${getDisplayName(this.playerCreature)} fainted!`, 1050);
    }

    const isTrainer = this.mode === 'trainer';
    const hasMoreFoes = isTrainer && this.enemyIndex + 1 < this.enemyTeam.length;
    const wildName = getDisplayName(this.wildCreature);

    // Wild / Legendary battle victory (pokered .wild_win: start victory fanfare immediately after drop)
    if (!isTrainer) {
      this.sfx.setLowHpAlarm?.(false);
      const wildLabel = this.mode === 'legendary' ? `Legendary ${wildName}` : `Wild ${wildName}`;
      // Double KO (Explosion, recoil, Struggle) with nobody left standing is a blackout, not a win.
      const partyWiped =
        this.playerCreature && this.playerCreature.hp <= 0 && !this.party.some((c) => c && c.hp > 0);
      if (partyWiped) {
        await this._say(`${wildLabel} fainted!`, 1050);
        await this._handlePlayerFainted({ alreadyAnnounced: true });
        return;
      }
      this.sfx.playMusic?.('victory');
      this.playerModel?.triggerJuice?.('victory');
      await this._say(`${wildLabel} fainted!`, 1050);
      await this._presentBattleXp(this.wildCreature, false);
      await this._wait(1350);

      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      const rewardMoney = Math.round(25 + this.wildCreature.level * 5);
      this._finishBattle({
        outcome: 'win',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
      return;
    }

    // Trainer battle fainted foe message + EXP distribution
    await this._say(`Enemy ${wildName} fainted!`, 1050);
    await this._presentBattleXp(this.wildCreature, true);

    if (this.playerCreature && this.playerCreature.hp <= 0) {
      const nextHealthyIdx = await this._chooseFaintReplacement();
      if (!this.active) return;
      if (nextHealthyIdx >= 0) {
        await this._swapPlayerCreature(nextHealthyIdx);
      } else {
        await this._handlePlayerFainted({ alreadyAnnounced: true });
        return;
      }
    }

    // Trainer battle multi-creature progression
    if (hasMoreFoes) {
      const nextEnemy = this.enemyTeam[this.enemyIndex + 1];
      const nextName = getDisplayName(nextEnemy);
      const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';

      // Battle Style: 'shift' prompts player to switch before trainer sends next creature
      const hasOtherHealthy = this.party.some(
        (c) => c.hp > 0 && c !== this.playerCreature && c.uid !== this.playerCreature?.uid
      );
      if (this.options?.battleStyle === 'shift' && hasOtherHealthy) {
        const chosenIdx = await this._promptShiftSwitch({
          nextSpeciesName: nextName,
          trainerName: trainerDisplay,
          nextLevel: nextEnemy.level,
        });
        if (
          typeof chosenIdx === 'number' &&
          chosenIdx >= 0 &&
          chosenIdx < this.party.length &&
          this.party[chosenIdx]?.hp > 0 &&
          this.party[chosenIdx] !== this.playerCreature
        ) {
          await this._swapPlayerCreature(chosenIdx);
        }
      } else {
        await this._say(`${trainerDisplay} is about to use ${nextName}!`, 900);
      }

      this.enemyIndex += 1;
      this.wildCreature = nextEnemy;
      resetStages(nextEnemy);
      clearCreatureVolatiles(this.enemyVolatiles, nextEnemy);
      this.participants = new Set(
        this.playerCreature && this.playerCreature.hp > 0
          ? [this.playerCreature.uid || this.playerCreature.speciesId]
          : []
      );
      const animOff = this.options?.battleAnims === false;
      this._playClipOnce(this.trainerNpcModel, 'Challenge');
      await this._spawnWildModel(this.wildCreature.speciesId);
      this._setHeroCamera();
      this.sfx.playBallPoof?.();
      this.wildModel?.triggerJuice?.('sendout');
      this.battleVfx?.playSendOut(
        this._sideFxPos(false, 0.7),
        this.wildCreature.type,
        {
          isLegendary: Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary),
          animOff,
        }
      );
      this._syncPersistentEffects();
      await this._waitRealMs(animOff ? 40 : 120);
      if (!this.active) return;
      this.sfx.playCry?.(this.wildCreature.speciesId);
      await this._say(
        `${trainerDisplay} sent out ${nextName} (Lv.${this.wildCreature.level})!`,
        1000
      );
      this.trainerNpcModel?.play('Idle');
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      return;
    }

    // Final trainer foe defeated (TrainerBattleVictory in core.asm L915-958)
    this.sfx.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    const rewardMoney = this.trainer?.rewardMoney ?? 250;
    const badge = this.trainer?.badgeId || this.trainer?.badge || null;
    const tmReward = this.trainer?.tmReward || null;
    const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';

    const winTrack =
      this.trainer?.isChampion ||
      this.trainer?.isGymLeader ||
      String(this.trainer?.id || '').startsWith('e4_')
        ? 'gymVictory'
        : 'trainerVictory';
    this.sfx.playMusic?.(winTrack);
    this.playerModel?.triggerJuice?.('victory');

    await this._slideTrainerNpcForward();
    await this._say(`${this.playerName} defeated ${trainerDisplay}!`, 950);

    const rawQuote = Array.isArray(this.trainer?.dialogueAfter) ? this.trainer.dialogueAfter[0] : null;
    const quote = rawQuote ? this._formatDialogueText(rawQuote) : '';
    if (quote) {
      await this._say(quote, 0, { waitForInput: true, minWaitMs: 350 });
    }

    await this._say(`${this.playerName} got ₽${rewardMoney} for winning!`, 1100);

    if (badge) {
      const badgeName = trainersMod.BADGES?.[badge]?.name || badge;
      this.sfx.playBadge?.();
      await this._say(`${this.playerName} received the ${badgeName}!`, 0, {
        waitForInput: true,
        minWaitMs: 1400,
      });
    }

    this._finishBattle({
      outcome: 'win',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney,
      payDayCoins: this.payDayCoins,
      badge,
      tmReward,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: this.trainer?.id || null,
      dialogueShownInBattle: Boolean(quote),
      badgeAnnouncedInBattle: Boolean(badge),
    });
  },

  /**
   * Let the player pick who replaces a fainted creature (no cancel). Auto-picks when only one
   * candidate remains. Returns -1 when nobody is left.
   */
  async _chooseFaintReplacement() {
    const healthy = [];
    this.party.forEach((c, i) => {
      if (c && c.hp > 0 && c !== this.playerCreature) healthy.push(i);
    });
    if (healthy.length === 0) return -1;
    if (healthy.length === 1) return healthy[0];
    const idx = await this._promptShiftSwitch({
      forced: true,
      trainerName: '',
      nextSpeciesName: getDisplayName(this.wildCreature),
      nextLevel: this.wildCreature?.level,
    });
    const pick = typeof idx === 'number' ? this.party[idx] : null;
    if (pick && pick.hp > 0 && pick !== this.playerCreature) return idx;
    return healthy[0];
  },

  async _handlePlayerFainted({ alreadyAnnounced = false } = {}) {
    this.sfx.setLowHpAlarm?.(false);
    if (!alreadyAnnounced) {
      await this._animateFaintDrop(this.playerModel, this.playerCreature?.speciesId);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);

      await this._say(`${getDisplayName(this.playerCreature)} fainted!`, 1050);
    }

    const nextIdx = await this._chooseFaintReplacement();
    if (!this.active) return;
    if (nextIdx >= 0) {
      await this.switchCreature(nextIdx, true);
      return;
    }

    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

    // No healthy party members remain
    if (this.trainer?.id === 'rival_lab') {
      // Special Oak's Lab Rival 1 case (core.asm L1136-1149): do NOT black out!
      await this._slideTrainerNpcForward();
      await this._say('Yeah! Am I great or what?', 1250);
      this._finishBattle({
        outcome: 'blackout',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney: 0,
        payDayCoins: 0,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: this.trainer?.id || null,
      });
      return;
    }

    this.sfx.stopMusic?.();
    await this._say(`${this.playerName} is out of usable Copollamons!`, 1250, {
      blackoutFade: true,
    });

    this.sfx.playBlackout?.();
    await this._say(`${this.playerName} blacked out!`, 0, {
      blackoutFade: true,
      waitForInput: true,
      minWaitMs: 650,
    });
    if (!this.active) return;
    this._emitUI(`${this.playerName} blacked out!`, {
      blackoutFade: true,
      blackoutFull: true,
    });
    await this._waitRealMs(1100);
    if (!this.active) return;

    this._finishBattle({
      outcome: 'blackout',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney: 0,
      payDayCoins: 0,
      badge: null,
      tmReward: null,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: this.trainer?.id || null,
    });
  },
};
