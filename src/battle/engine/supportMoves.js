// Battle RULES (no three.js / DOM): Move execution, stage 2: Gen 1 special/support moves and every
// status move.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { getTypeEffectiveness } from '../../data/types.js';
import {
  STATUS_VERB,
  clearCreatureVolatiles,
  formatStatLabel,
  resetStages,
} from './battleState.js';

export const supportMoveMethods = {
  /**
   * Second stage of _performAttack: Gen 1 special/support moves and every status move.
   * Returns undefined when `move` is a damaging move (incl. fixed damage, OHKO and Counter).
   */
  async _resolveSupportMove(ctx) {
    const {
      attacker, defender, atkModel, defModel, move, atkPrefix, defPrefix, atkName, defName,
      atkVol, defVol, mid, mname, animOff, choreo, toPos, fromPos, isOhko,
    } = ctx;
    // Specific Gen 1 special / support moves
    if (mid === 'splash' || mname === 'splash') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.sfx.playStatus?.('splash');
      this.battleVfx?.playStatusMove('splash', fromPos, fromPos, { style: 'Water', move, animOff });
      await this._wait(320, true);
      await this._say('But nothing happened!', 850);
      atkModel?.play('Idle', { keepJuice: true });
      return 'ok';
    }

    if (mid === 'rest' || mname === 'rest') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('rest', fromPos, fromPos, {
        style: move.vfx || move.type || 'Psychic',
        move,
        animOff,
      });
      if (attacker.hp >= attacker.maxHp) {
        await this._say(`${atkPrefix}${atkName}'s HP is already full!`, 850);
      } else {
        const hpBefore = attacker.hp;
        attacker.hp = attacker.maxHp;
        const healedAmt = Math.max(0, attacker.hp - hpBefore);
        attacker.status = 'sleep';
        attacker.statusTurns = 2;
        atkVol.toxicCounter = 0;
        this.sfx.playHeal?.();
        await Promise.all([
          this._say(`${atkPrefix}${atkName} went to sleep and became healthy!`, 900),
          this._waitHpDrain(healedAmt, attacker.maxHp, 160),
        ]);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'haze' || mname === 'haze') {
      resetStages(attacker);
      resetStages(defender);
      clearCreatureVolatiles(atkVol, attacker);
      clearCreatureVolatiles(defVol, defender);
      atkVol.reflect = 0;
      atkVol.lightScreen = 0;
      defVol.reflect = 0;
      defVol.lightScreen = 0;
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('haze', fromPos, toPos, { style: 'Ice', move, animOff });
      this.sfx.playStatus?.('haze');
      await this._wait(320, true);
      await this._say('All stat changes and effects were eliminated!', 900);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'transform' || mname === 'transform') {
      // Re-transforming hands out a fresh 5-PP copy of the target's moves every time, so two
      // transformed creatures trading Transform never run out of PP and the battle never ends.
      if (atkVol.transformBackup?.kind === 'transform') {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      if (!atkVol.transformBackup) {
        atkVol.transformBackup = {
          type: attacker.type,
          type2: attacker.type2 || null,
          types: [...this._getBaseTypes(attacker)],
          atk: attacker.atk,
          def: attacker.def,
          spAtk: attacker.spAtk,
          spDef: attacker.spDef,
          spd: attacker.spd,
          moves: attacker.moves,
          level: attacker.level,
          kind: 'transform',
        };
      }
      const dTypes = this._getEntityTypes(defender);
      attacker.type = dTypes[0];
      attacker.type2 = dTypes[1] || null;
      attacker.types = [...dTypes];
      attacker.battleTypes = [...dTypes];
      attacker.atk = defender.atk;
      attacker.def = defender.def;
      attacker.spAtk = defender.spAtk;
      attacker.spDef = defender.spDef;
      attacker.spd = defender.spd;
      attacker.atkStage = defender.atkStage || 0;
      attacker.defStage = defender.defStage || 0;
      attacker.spAtkStage = defender.spAtkStage || 0;
      attacker.spDefStage = defender.spDefStage || 0;
      attacker.spdStage = defender.spdStage || 0;
      attacker.accStage = defender.accStage || 0;
      attacker.evaStage = defender.evaStage || 0;
      attacker.moves = (defender.moves || []).map((m) => ({
        ...m,
        maxPp: 5,
        pp: 5,
      }));
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('transform', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      this.sfx.playStatus?.('transform');
      await this._wait(340, true);
      await this._say(`${atkPrefix}${atkName} transformed into ${defName}!`, 900);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (
      mid === 'teleport' ||
      mid === 'roar' ||
      mid === 'whirlwind' ||
      mname === 'teleport' ||
      mname === 'roar' ||
      mname === 'whirlwind'
    ) {
      const statusKind =
        mid === 'teleport' || mname === 'teleport'
          ? 'teleport'
          : mid === 'whirlwind' || mname === 'whirlwind'
          ? 'whirlwind'
          : 'roar';
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove(statusKind, fromPos, toPos, {
        style: move.vfx || move.type || (statusKind === 'teleport' ? 'Psychic' : 'Normal'),
        move,
        animOff,
      });
      await this._wait(340, true);
      if (this.mode === 'trainer') {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      this.sfx.playRun ? this.sfx.playRun() : this.sfx.playSelect();
      if (statusKind !== 'teleport') {
        this._playDefHitReaction(defModel, choreo.hitJuice, false);
      }
      const fleeMsg =
        statusKind === 'teleport'
          ? `${atkPrefix}${atkName} teleported away!`
          : `${defPrefix}${defName} was blown away!`;
      await this._say(fleeMsg, 850);
      atkModel?.play('Idle');
      await this._endBattleEarly('ran');
      return 'ended';
    }

    if (mid === 'disable' || mname === 'disable') {
      const defMoves = Array.isArray(defender.moves) ? defender.moves : [];
      const candidates = defMoves
        .map((m, idx) => ({ m, idx }))
        .filter((x) => (x.m?.pp ?? x.m?.maxPp ?? 1) > 0);
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('disable', fromPos, toPos, {
        style: move.vfx || move.type || 'Psychic',
        move,
        animOff,
      });
      await this._wait(340, true);
      if (defVol.disabledTurns > 0 || candidates.length === 0) {
        await this._say('But it failed!', 850);
      } else {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        defVol.disabledMoveIndex = pick.idx;
        defVol.disabledTurns = 2 + Math.floor(Math.random() * 4);
        this.sfx.playStatus?.('disable');
        this._playDefHitReaction(defModel, choreo.hitJuice, false);
        await this._say(`${defPrefix}${defName}'s ${pick.m.name} was disabled!`, 850);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'substitute' || mname === 'substitute') {
      const cost = Math.floor(attacker.maxHp / 4);
      if (atkVol.substituteHp > 0) {
        await this._say(`${atkPrefix}${atkName} already has a substitute!`, 850);
      } else if (cost <= 0 || attacker.hp <= cost) {
        await this._say('Not enough HP to make a substitute!', 850);
      } else {
        attacker.hp -= cost;
        atkVol.substituteHp = cost + 1;
        this.sfx.playStatus?.('substitute');
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('substitute', fromPos, fromPos, {
          style: move.vfx || move.type || 'Normal',
          move,
          animOff,
        });
        await Promise.all([
          this._say(`${atkPrefix}${atkName} made a substitute!`, 850),
          this._waitHpDrain(cost, attacker.maxHp, 160),
        ]);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'mist' || mname === 'mist') {
      if (atkVol.mist > 0) {
        await this._say('But it failed!', 850);
      } else {
        atkVol.mist = 5;
        this.sfx.playStatus?.('mist');
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('mist', fromPos, fromPos, { style: 'Ice', move, animOff });
        await this._wait(320, true);
        await this._say(`${atkPrefix}${atkName} is shrouded in Mist!`, 850);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'conversion' || mname === 'conversion') {
      const dTypes = this._getEntityTypes(defender);
      // Battle-only override; species types are untouched so nothing leaks past the battle.
      attacker.battleTypes = [...dTypes];
      this.sfx.playStatus?.('generic');
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('conversion', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._wait(320, true);
      await this._say(`${atkPrefix}${atkName} converted its type to ${dTypes.join('/')}!`, 850);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'mimic' || mname === 'mimic') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('mimic', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._wait(340, true);
      const foeLast = defVol.lastMoveUsed;
      const foeKey = String(foeLast?.id || foeLast?.name || '').toLowerCase();
      if (!foeLast || foeKey === 'mimic' || foeKey === 'struggle') {
        await this._say('But it failed!', 850);
      } else {
        if (!atkVol.transformBackup) {
          atkVol.transformBackup = {
            type: attacker.type,
            type2: attacker.type2 || null,
            types: [...this._getBaseTypes(attacker)],
            atk: attacker.atk,
            def: attacker.def,
            spAtk: attacker.spAtk,
            spDef: attacker.spDef,
            spd: attacker.spd,
            moves: attacker.moves,
            level: attacker.level,
            kind: 'mimic',
          };
        }
        const copyMove = { ...foeLast, maxPp: foeLast.maxPp || 10, pp: foeLast.maxPp || 10 };
        let replaced = false;
        attacker.moves = (attacker.moves || []).map((m) => {
          const isMimicSlot =
            !replaced &&
            (String(m?.id || '').toLowerCase() === 'mimic' ||
              String(m?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'mimic');
          if (isMimicSlot) {
            replaced = true;
            return copyMove;
          }
          return m;
        });
        this.sfx.playStatus?.('generic');
        await this._say(`${atkPrefix}${atkName} learned ${foeLast.name}!`, 900);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    // Status / Support / Stat moves (skip fixed/special damage & OHKO & Counter)
    const isSpecialFixed = Boolean(
      move.specialDamage ||
        move.psywave ||
        mid === 'dragon_rage' ||
        mid === 'sonicboom' ||
        mid === 'sonic_boom' ||
        mid === 'night_shade' ||
        mid === 'seismic_toss' ||
        mid === 'super_fang' ||
        mid === 'psywave' ||
        mid === 'tm_psywave' ||
        mid === 'counter' ||
        isOhko
    );

    if (!isSpecialFixed && (move.category === 'status' || !move.power)) {
      const isHealMove = Boolean(
        move.selfHeal ||
          mid === 'recover' ||
          mname === 'recover' ||
          mid === 'softboiled' ||
          mid === 'soft_boiled' ||
          mname === 'softboiled'
      );
      if (isHealMove) {
        const healKind =
          mid === 'softboiled' || mid === 'soft_boiled' || mname === 'softboiled'
            ? 'softboiled'
            : mid === 'recover' || mname === 'recover'
            ? 'recover'
            : 'heal';
        if (attacker.hp >= attacker.maxHp) {
          await this._say(`${atkPrefix}${atkName}'s HP is already full!`, 850);
        } else {
          const hpBefore = attacker.hp;
          // Gen 1 Recover / Soft-Boiled: floor(max HP / 2).
          const healAmt = Math.max(1, Math.floor(attacker.maxHp * (move.selfHeal || 0.5)));
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
          const healedActual = Math.max(0, attacker.hp - hpBefore);
          this.sfx.playHeal?.();
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove(healKind, fromPos, fromPos, { style: move.vfx || move.type || 'Heal', move, animOff });
          await Promise.all([
            this._say(`${atkPrefix}${atkName} regained health!`, 850),
            this._waitHpDrain(healedActual, attacker.maxHp, 160),
          ]);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.screen === 'reflect' || move.screen === 'lightScreen') {
        const label = move.screen === 'reflect' ? 'Reflect' : 'Light Screen';
        if (atkVol[move.screen] > 0) {
          await this._say(`But it failed! ${label} is already active!`, 850);
        } else {
          atkVol[move.screen] = 5;
          this.sfx.playStatus?.('screen');
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove(move.screen, fromPos, fromPos, {
            style: move.vfx || move.type || 'Psychic',
            move,
            animOff,
          });
          await this._wait(320, true);
          await this._say(`${atkPrefix}${atkName} put up a ${label}!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.focusEnergy) {
        if (atkVol.focusEnergy) {
          await this._say(`But it failed! ${atkName} is already pumped!`, 850);
        } else {
          atkVol.focusEnergy = true;
          this.sfx.playStatus?.('focusEnergy');
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove('focusEnergy', fromPos, fromPos, {
            style: move.vfx || 'Fire',
            move,
            animOff,
          });
          await this._wait(320, true);
          await this._say(`${atkPrefix}${atkName} is getting pumped!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.leechSeed) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('leechSeed', fromPos, toPos, {
          style: 'Grass',
          move,
          animOff,
        });
        await this._wait(340, true);
        const defTypes = this._getEntityTypes(defender);
        if (defTypes.includes('Grass')) {
          await this._say(`It doesn't affect ${defPrefix}${defName}!`, 850);
        } else if (defVol.leechSeed || defVol.substituteHp > 0) {
          await this._say(`${defPrefix}${defName} ${defVol.leechSeed ? 'is already seeded' : 'was unaffected'}!`, 850);
        } else {
          defVol.leechSeed = true;
          this.sfx.playStatus?.('leechSeed');
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          await this._say(`${defPrefix}${defName} was seeded!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.confuseChance) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('confuse', fromPos, toPos, {
          style: move.vfx || move.type || 'Psychic',
          move,
          animOff,
        });
        await this._wait(340, true);
        if (defVol.confused > 0 || defVol.substituteHp > 0) {
          await this._say(`${defPrefix}${defName} ${defVol.confused > 0 ? 'is already confused!' : 'was unaffected!'}`, 850);
        } else if (Math.random() <= move.confuseChance) {
          defVol.confused = 2 + Math.floor(Math.random() * 4);
          this.sfx.playStatus?.('confuse');
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          await this._say(`${defPrefix}${defName} became confused!`, 850);
        } else {
          await this._say('But it failed!', 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.statBoost) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('statUp', fromPos, fromPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        const notes = [];
        let anyRose = false;
        for (const [statKey, delta] of Object.entries(move.statBoost)) {
          const field = `${statKey}Stage`;
          if (typeof attacker[field] !== 'number') attacker[field] = 0;
          const prev = attacker[field];
          attacker[field] = Math.max(-6, Math.min(6, prev + delta));
          const label = formatStatLabel(statKey);
          if (attacker[field] !== prev) {
            anyRose = true;
            notes.push(`${label} ${delta >= 2 ? 'sharply rose' : 'rose'}!`);
          } else {
            notes.push(`${label} won't go any higher!`);
          }
        }
        await this._wait(320, true);
        if (anyRose) this.sfx.playStatUp?.();
        await this._say(`${atkPrefix}${atkName}'s ${notes.join(' ')}`, 850);
        atkModel.play('Idle');
        return 'ok';
      }

      const isFlash =
        mid === 'flash' || mname === 'flash' || mid === 'tm_flash' || mid === 'hm05_flash';
      if (move.targetStatDrop || isFlash) {
        const statDrops = move.targetStatDrop || { acc: -1 };
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove(isFlash ? 'flash' : 'statDown', fromPos, toPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        await this._wait(340, true);
        const dropMsg = this._applyTargetStatDrops(defender, statDrops, defPrefix, defName, defVol);
        if (dropMsg && defVol.substituteHp <= 0) {
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
        }
        await this._say(dropMsg || 'But nothing happened!', 850);
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.statusEffect) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('statusInflict', fromPos, toPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        await this._wait(340, true);
        const isToxicMove = Boolean(move.badlyPoison || mid === 'toxic' || mid === 'tm_toxic');
        const defTypes = this._getEntityTypes(defender);
        // Gen 1: Thunder Wave (Electric) can't affect Ground types; Poison can't poison Poison types.
        const typeImmune =
          move.type === 'Electric' && getTypeEffectiveness(move.type, defTypes) === 0;
        if ((move.statusEffect === 'poison' && defTypes.includes('Poison')) || typeImmune) {
          await this._say(`It doesn't affect ${defPrefix}${defName}!`, 850);
        } else if (defender.status || defVol.substituteHp > 0) {
          await this._say(
            defender.status
              ? `${defPrefix}${defName} already has a status condition!`
              : 'But it failed!',
            850
          );
        } else if (Math.random() <= (move.statusChance ?? 1.0)) {
          this._inflictStatus(defender, defModel, move.statusEffect);
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          if (isToxicMove) {
            defVol.toxicCounter = 1;
          }
          const verb = isToxicMove ? STATUS_VERB.toxic : STATUS_VERB[move.statusEffect] || move.statusEffect;
          await this._say(`${defPrefix}${defName} was ${verb}!`, 850);
        } else {
          await this._say('But it failed!', 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      // Fallback for any other status move so it triggers bespoke VFX & exits cleanly
      this.sfx.playStatus?.('generic');
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove(mid || mname || 'status', fromPos, toPos, {
        style: move.vfx || move.type || 'Status',
        move,
        animOff,
      });
      await this._wait(320, true);
      await this._say(`${atkPrefix}${atkName}'s ${move.name} took effect!`, 850);
      atkModel?.play('Idle');
      return 'ok';
    }
    return undefined;
  },
};
