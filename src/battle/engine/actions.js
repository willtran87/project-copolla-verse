// Battle RULES (no three.js / DOM): Non-FIGHT commands: Joeballs (catch), bag items, switching and
// running.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { SPECIES } from '../../data/creatures.js';
import { ITEMS } from '../../data/items.js';
import { calcCatch, rollEscape } from '../battleMath.js';
import { TURN_PHASE, clearCreatureVolatiles, getDisplayName, resetStages } from './battleState.js';

export const actionMethods = {
  async throwJoeball(ballId = 'joeball', { demoGuaranteed = false } = {}) {
    if (!this._acceptsInput()) return;

    if (!demoGuaranteed) {
      if (this.mode === 'trainer') {
        this.sfx.playCatchFail();
        this._emitUI("You can't catch another trainer's Copollamon!");
        return;
      }
      if (this.unidentifiedGhost) {
        this.sfx.playCatchFail?.();
        this._emitUI("It can't be caught! It's an unidentified GHOST!");
        return;
      }
    }

    const ball = ITEMS[ballId] || ITEMS.joeball;
    if (!demoGuaranteed) {
      const consumed = this.callbacks.consumeItem
        ? this.callbacks.consumeItem(ballId, 1)
        : ballId === 'joeball'
        ? this.callbacks.consumeJoeball?.()
        : false;

      if (!consumed) {
        this._emitUI(`No ${ball.name}s left! Visit Joe-Mart to stock up.`);
        return;
      }
    }

    this.busy = true;
    this._beginNonMoveTurn();
    this._emitUI(demoGuaranteed ? 'Old Man threw a Joeball!' : `You threw a ${ball.name}!`);

    await this._animateBallThrow(ballId);

    const sp = SPECIES[this.wildCreature.speciesId];
    const { caught, wobbles } = calcCatch({
      ballId,
      catchMult: ball.catchMult ?? 1.0,
      catchRate: sp?.catchRate,
      status: this.wildCreature.status,
      hp: this.wildCreature.hp,
      maxHp: this.wildCreature.maxHp,
      guaranteed: demoGuaranteed,
    });

    for (let w = 0; w < wobbles; w++) {
      this._emitUI(`Wobble${'.'.repeat(w + 1)}`);
      await this._animateBallWobble(w);
    }

    const wildName = getDisplayName(this.wildCreature);

    if (caught) {
      this.sfx.setLowHpAlarm?.(false);
      await this._animateCaptureSuccess();
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

      if (demoGuaranteed) {
        await this._say(`Gotcha! ${wildName} was caught!`, 0, {
          waitForInput: true,
          minWaitMs: 2800,
        });
        this._finishBattle({
          outcome: 'demo_done',
          caughtCreature: null,
          isNewSpecies: false,
          rewardMoney: 0,
          payDayCoins: 0,
          badge: null,
          tmReward: null,
          evolutionsPending: [],
          pendingMoveLearns: [],
          trainerId: null,
        });
        return;
      }

      const { xpSummary, leveledUpAny } = this._distributeBattleXp(this.wildCreature, false);

      let isNewSpecies = false;
      if (typeof this.callbacks.isNewSpecies === 'function') {
        isNewSpecies = Boolean(this.callbacks.isNewSpecies(this.wildCreature.speciesId));
      } else if (this.joedexCaught instanceof Set) {
        isNewSpecies = !this.joedexCaught.has(this.wildCreature.speciesId);
      } else if (Array.isArray(this.joedexCaught)) {
        isNewSpecies = !this.joedexCaught.includes(this.wildCreature.speciesId);
      }

      this.playerModel?.triggerJuice?.('victory');
      await this._say(
        `Gotcha! ${wildName} (with Joe's face) was caught! ${xpSummary}`,
        0,
        { waitForInput: true, minWaitMs: 2800 }
      );
      if (leveledUpAny && this.active) {
        this.sfx.playLevelUp?.();
        await this._wait(650, true);
      }
      this._finishBattle({
        outcome: 'caught',
        caughtCreature: this.wildCreature,
        isNewSpecies,
        rewardMoney: 0,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
    } else {
      const escapeTexts = [
        'The Copollamon broke free!',
        'Aww! It appeared to be caught!',
        'Shoot! It was so close too!',
        'Gah! It was so close!',
      ];
      this._animateCaptureBreakout();
      await this._say(escapeTexts[Math.min(3, Math.max(0, wobbles))], 900);
      this._disposeJoeball();

      this._setHeroCamera();
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
    }
  },

  async _finishWildEscape(message) {
    this.sfx.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
    this.sfx.playRun ? this.sfx.playRun() : this.sfx.playSelect();
    await this._say(message, 850);
    this._finishBattle({
      outcome: 'ran',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney: 0,
      payDayCoins: this.payDayCoins,
      badge: null,
      tmReward: null,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: null,
    });
  },

  async useItemInBattle(itemId, targetPartyIdx) {
    if (!this._acceptsInput()) return;
    const item = ITEMS[itemId];
    const isFlute = itemId === 'poke_flute';
    const activeOnly = Boolean(item?.battleStat || item?.escapeWild || isFlute);
    const target = this.party[targetPartyIdx] ?? (activeOnly ? this.playerCreature : null);
    if (!item || !target) return;
    const targetName = getDisplayName(target);
    const stageKeys = this._battleStatKeys(item.battleStat);

    // Validate before consuming
    if (isFlute) {
      if (!this.callbacks?.hasKeyItem?.('poke_flute')) {
        this._emitUI("You don't have the JOE FLUTE!");
        return;
      }
      this.busy = true;
      this._beginNonMoveTurn();
      this.sfx.playFlute?.();
      await this._say('Played the JOE FLUTE!', 1200);
      let wokeAny = false;
      if (this.playerCreature && this.playerCreature.hp > 0 && this.playerCreature.status === 'sleep') {
        this.playerCreature.status = null;
        this.playerCreature.statusTurns = 0;
        wokeAny = true;
      }
      if (this.wildCreature && this.wildCreature.hp > 0 && this.wildCreature.status === 'sleep') {
        this.wildCreature.status = null;
        this.wildCreature.statusTurns = 0;
        wokeAny = true;
      }
      if (wokeAny) {
        await this._say('All sleeping Copollamons woke up!', 950);
      } else {
        await this._say("Now, that's a catchy tune!", 900);
      }
      const fluteEnemyRes = await this._enemyTurn();
      if (fluteEnemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const fluteEndRes = await this._applyEndOfTurnStatus();
        if (fluteEndRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
      return;
    }
    if (item.escapeWild) {
      if (this.mode === 'trainer') {
        this._emitUI("There's no running from a Trainer battle!");
        return;
      }
    } else if (item.battleStat) {
      if (target !== this.playerCreature || target.hp <= 0) {
        this._emitUI(`${item.name} can only be used on the active Copollamon!`);
        return;
      }
      const vol = this.playerVolatiles;
      const capped =
        item.battleStat === 'guard'
          ? vol.mist > 0
          : item.battleStat === 'crit'
            ? vol.focusEnergy
            : stageKeys.every((k) => (target[k] ?? 0) >= 6);
      if (capped) {
        this._emitUI(`It won't have any effect on ${targetName}!`);
        return;
      }
    } else if (item.revive) {
      if (target.hp > 0) {
        this._emitUI(`${targetName} hasn't fainted!`);
        return;
      }
    } else {
      if (target.hp <= 0) {
        this._emitUI(`${targetName} has fainted! Use a Revive instead.`);
        return;
      }
      const hasConf = target === this.playerCreature && this.playerVolatiles.confused > 0;
      const isFullRestore = Boolean(item.fullRestore || (item.heal && item.curesStatus));
      if (isFullRestore) {
        if (target.hp >= target.maxHp && !target.status && !hasConf) {
          this._emitUI(`${targetName} is already at full health!`);
          return;
        }
      } else {
        if (item.heal && !item.curesStatusType && !item.restorePp && target.hp >= target.maxHp) {
          this._emitUI(`${targetName} already has full HP!`);
          return;
        }
        if (item.curesStatus && !item.heal && !target.status && !hasConf) {
          this._emitUI(`${targetName} doesn't have any status condition!`);
          return;
        }
      }
      if (
        item.curesStatusType &&
        !(
          target.status === item.curesStatusType ||
          (item.curesStatusType === 'poison' && target.status === 'toxic')
        )
      ) {
        this._emitUI(`It won't have any effect on ${targetName}!`);
        return;
      }
      if (item.restorePp) {
        const needsPp =
          Array.isArray(target.moves) &&
          target.moves.some((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15));
        if (!needsPp) {
          this._emitUI(`${targetName}'s moves already have full PP!`);
          return;
        }
      }
    }

    const ok = this.callbacks.consumeItem?.(itemId, 1);
    if (!ok) {
      this._emitUI(`No ${item.name} left!`);
      return;
    }

    this.busy = true;
    this._beginNonMoveTurn();
    const notes = [];
    if (item.escapeWild) {
      this._playBattleItemPop(itemId, this._sideBasePos(true));
      this.sfx.playSelect?.();
      if (this.battleMeta?.staticId === 'tower_marowak') {
        this.sfx.setLowHpAlarm?.(false);
        clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
        clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
        await this._say(
          `Used ${item.name}! The restless spirit was soothed and ascended peacefully!`,
          1100
        );
        this._finishBattle({
          outcome: 'calmed_doll',
          calmedWithDoll: true,
          caughtCreature: null,
          isNewSpecies: false,
          rewardMoney: 0,
      payDayCoins: this.payDayCoins,
          badge: null,
          tmReward: null,
          evolutionsPending: this.evolutionsPending,
          pendingMoveLearns: this.pendingMoveLearns,
          trainerId: null,
        });
        return;
      }
      await this._say(`Used ${item.name}! The wild foe was distracted by the decoy!`, 850);
      await this._finishWildEscape('Got away safely!');
      return;
    }
    if (item.battleStat) {
      this._applyBattleStatItem(item, target, notes);
      this.sfx.playStatUp?.() ?? this.sfx.playHeal();
      const pPos = this._sideFxPos(true, 0.75);
      this.battleVfx?.playStatusMove('statUp', pPos, pPos, {
        style: 'Status',
        animOff: this.options?.battleAnims === false,
      });
      this._playBattleItemPop(itemId, this._sideBasePos(true));
      await this._say(`Used ${item.name} on ${targetName}: ${notes.join(', ')}!`, 850);
      const statEnemyRes = await this._enemyTurn();
      if (statEnemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const statEndRes = await this._applyEndOfTurnStatus();
        if (statEndRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
      return;
    }
    let healedHpAmt = 0;
    if (item.revive) {
      target.hp = Math.max(1, Math.round(target.maxHp * item.revive));
      target.status = null;
      target.statusTurns = 0;
      healedHpAmt = target.hp;
      notes.push(`revived with ${target.hp} HP`);
    } else if (item.fullRestore) {
      const before = target.hp;
      target.hp = target.maxHp;
      if (target.hp > before) {
        healedHpAmt = target.hp - before;
        notes.push(`restored ${healedHpAmt} HP`);
      }
      if (target.status) {
        target.status = null;
        target.statusTurns = 0;
        if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (target === this.playerCreature && this.playerVolatiles.confused > 0) {
        this.playerVolatiles.confused = 0;
        notes.push('cured confusion');
      }
    }
    if (!item.fullRestore && item.heal) {
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + item.heal);
      healedHpAmt = Math.max(healedHpAmt, target.hp - before);
      notes.push(`restored ${target.hp - before} HP`);
    }
    if (!item.fullRestore && item.curesStatus) {
      if (target.status) {
        target.status = null;
        target.statusTurns = 0;
        if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (target === this.playerCreature && this.playerVolatiles.confused > 0) {
        this.playerVolatiles.confused = 0;
        notes.push('cured confusion');
      }
    }
    if (
      item.curesStatusType &&
      (target.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && target.status === 'toxic'))
    ) {
      const cured = target.status === 'toxic' ? 'poison' : item.curesStatusType;
      target.status = null;
      target.statusTurns = 0;
      if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
      notes.push(`cured ${cured}`);
    }
    if (item.restorePp && item.restoreAllMoves && Array.isArray(target.moves)) {
      let totalRestored = 0;
      for (const m of target.moves) {
        const maxPp = m.maxPp ?? 15;
        const beforePp = m.pp ?? maxPp;
        m.pp = Math.min(maxPp, beforePp + item.restorePp);
        totalRestored += m.pp - beforePp;
      }
      notes.push(`restored ${totalRestored} PP across all moves`);
    } else if (item.restorePp && Array.isArray(target.moves)) {
      let bestMove = null;
      let maxMissing = 0;
      for (const m of target.moves) {
        const maxPp = m.maxPp ?? 15;
        const curPp = m.pp ?? maxPp;
        const missing = maxPp - curPp;
        if (missing > maxMissing) {
          maxMissing = missing;
          bestMove = m;
        }
      }
      if (bestMove && maxMissing > 0) {
        const maxPp = bestMove.maxPp ?? 15;
        const beforePp = bestMove.pp ?? maxPp;
        bestMove.pp = Math.min(maxPp, beforePp + item.restorePp);
        notes.push(`restored ${bestMove.pp - beforePp} PP to ${bestMove.name}`);
      }
    }

    this.sfx.playHeal();
    if (target === this.playerCreature) {
      const pPos = this._sideFxPos(true, 0.75);
      this.battleVfx?.playStatusMove('heal', pPos, pPos, {
        style: 'Heal',
        animOff: this.options?.battleAnims === false,
      });
      this._playBattleItemPop(itemId, this._sideBasePos(true));
    }
    await Promise.all([
      this._say(`Used ${item.name} on ${targetName}: ${notes.join(', ')}!`, 850),
      target === this.playerCreature && healedHpAmt > 0
        ? this._waitHpDrain(healedHpAmt, target.maxHp, 150)
        : Promise.resolve(),
    ]);

    const enemyRes = await this._enemyTurn();
    if (enemyRes === 'ended') return;
    if (this.playerCreature.hp > 0) {
      const endRes = await this._applyEndOfTurnStatus();
      if (endRes === 'ended') return;
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
    }
  },

  async _swapPlayerCreature(partyIndex) {
    const next = this.party[partyIndex];
    if (!next || next.hp <= 0 || next === this.playerCreature) return false;

    this.sfx.setLowHpAlarm?.(false);
    resetStages(this.playerCreature);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    this.playerCreature = next;
    resetStages(this.playerCreature);
    this.participants.add(next.uid || next.speciesId);

    const animOff = this.options?.battleAnims === false;
    await this._spawnPlayerModel(next.speciesId);
    this._setHeroCamera();
    this.sfx.playBallPoof?.();
    this.playerModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(this._sideFxPos(true, 0.7), next.type, {
      isLegendary: Boolean(SPECIES[next.speciesId]?.isLegendary),
      animOff,
    });
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return false;
    this.sfx.playCry?.(next.speciesId);
    await this._say(`Go! ${getDisplayName(next)}!`, 850);
    return true;
  },

  async switchCreature(partyIndex, freeSwitch = false) {
    if (!this.active || this.turnPhase === TURN_PHASE.END || (!freeSwitch && this.busy)) return;
    const next = this.party[partyIndex];
    if (!next || next.hp <= 0 || next === this.playerCreature) return;

    this.busy = true;
    await this._swapPlayerCreature(partyIndex);

    if (!freeSwitch) {
      this._beginNonMoveTurn();
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
      }
    }
    if (this.playerCreature.hp > 0) {
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
    }
  },

  async tryRun() {
    if (!this._acceptsInput()) return;
    if (this.mode === 'trainer') {
      this.sfx.playCatchFail();
      this._emitUI("No! There's no running from a Trainer battle!");
      return;
    }

    this.busy = true;
    this._beginNonMoveTurn();
    this.escapeAttempts += 1;

    const playerSpd = this._effectiveSpd(this.playerCreature);
    const wildSpd = this._effectiveSpd(this.wildCreature);
    const escaped = rollEscape({ playerSpd, wildSpd, attempts: this.escapeAttempts });

    if (escaped) {
      this.sfx.setLowHpAlarm?.(false);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
      this.sfx.playRun ? this.sfx.playRun() : this.sfx.playSelect();
      await this._say('Got away safely!', 0, { waitForInput: true, minWaitMs: 320 });
      this._finishBattle({
        outcome: 'ran',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney: 0,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
    } else {
      this.sfx.playCatchFail?.();
      await this._say("Can't escape!", 850);
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
    }
  },
};
