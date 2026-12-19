// Battle RULES (no three.js / DOM): Experience: participant / EXP. ALL split, traded bonus,
// level-ups and queued evolutions / move learns.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { SPECIES, awardCreatureXp } from '../../data/creatures.js';
import { getDisplayName } from './battleState.js';

export const xpMethods = {
  _distributeBattleXp(enemy, isTrainer = false) {
    let recipients = this.party.filter(
      (c) => c && c.hp > 0 && this.participants.has(c.uid || c.speciesId)
    );
    if (recipients.length === 0 && this.playerCreature && this.playerCreature.hp > 0) {
      recipients = [this.playerCreature];
    }
    if (recipients.length === 0) {
      return { xpSummary: '', leveledUpAny: false, results: [] };
    }

    const enemySp = SPECIES[enemy?.speciesId];
    const baseExp = Number(enemySp?.baseExp ?? enemy?.baseExp ?? 64);
    const enemyLevel = Math.max(1, Number(enemy?.level) || 5);
    const trainerMult = isTrainer ? 1.5 : 1.0;
    const participantCount = Math.max(1, recipients.length);
    const hasExpAll = Boolean(this.callbacks?.hasKeyItem?.('exp_all'));
    const livingParty = this.party.filter((c) => c && c.hp > 0);
    const useExpAllSplit = hasExpAll && livingParty.length > recipients.length;

    let leveledUpAny = false;
    const notes = [];
    const results = [];

    const awardEntry = (c, baseShare, fromExpAll) => {
      const tradedMult = c.isTraded ? 1.5 : 1.0;
      const gain = Math.max(1, Math.floor(baseShare * tradedMult));
      const { leveledUp, statDeltas } = this._awardXpAndTrack(c, gain);
      if (leveledUp) leveledUpAny = true;
      const name = getDisplayName(c);
      const tradedTag = c.isTraded ? ' (Traded 1.5×)' : '';
      notes.push(
        `${name} +${gain} XP${tradedTag}${fromExpAll ? ' (EXP. ALL)' : ''}${leveledUp ? ` (Lv.${c.level}!)` : ''}`
      );
      results.push({
        creature: c,
        name,
        gain,
        tradedTag,
        fromExpAll,
        leveledUp,
        level: c.level,
        statDeltas: statDeltas || { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 },
      });
    };

    if (useExpAllSplit) {
      const rawPool = Math.max(1, Math.floor(((baseExp * enemyLevel) / 7) * trainerMult));
      const participantPool = rawPool * 0.5;
      const expAllShare = Math.max(1, Math.floor((rawPool * 0.5) / livingParty.length));
      const activeBaseShare = Math.max(1, Math.floor(participantPool / recipients.length)) + expAllShare;
      const recipientSet = new Set(recipients);

      for (const c of recipients) {
        awardEntry(c, activeBaseShare, false);
      }
      for (const c of livingParty) {
        if (!recipientSet.has(c)) {
          awardEntry(c, expAllShare, true);
        }
      }
    } else {
      for (const c of recipients) {
        const tradedMult = c.isTraded ? 1.5 : 1.0;
        const gain = Math.max(
          1,
          Math.floor(((baseExp * enemyLevel) / 7) * trainerMult * tradedMult / participantCount)
        );
        const { leveledUp, statDeltas } = this._awardXpAndTrack(c, gain);
        if (leveledUp) leveledUpAny = true;
        const name = getDisplayName(c);
        const tradedTag = c.isTraded ? ' (Traded 1.5×)' : '';
        notes.push(
          `${name} +${gain} XP${tradedTag}${leveledUp ? ` (Lv.${c.level}!)` : ''}`
        );
        results.push({
          creature: c,
          name,
          gain,
          tradedTag,
          fromExpAll: false,
          leveledUp,
          level: c.level,
          statDeltas: statDeltas || { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 },
        });
      }
    }

    return {
      xpSummary: notes.join(' • '),
      leveledUpAny,
      results,
    };
  },

  async _presentBattleXp(enemy, isTrainer = false) {
    const { results } = this._distributeBattleXp(enemy, isTrainer);
    for (const entry of results) {
      const expDurationMs = Math.round(700 * this._textSpeedMult());
      const stopExpSfx =
        typeof this.sfx.playExpFill === 'function'
          ? this.sfx.playExpFill(expDurationMs)
          : (this.sfx.playExpTick?.(), null);
      try {
        await this._say(
          entry.fromExpAll
            ? `With EXP. ALL, ${entry.name} gained ${entry.gain} EXP. Points!${entry.tradedTag}`
            : `${entry.name} gained ${entry.gain} EXP. Points!${entry.tradedTag}`,
          1050
        );
      } finally {
        stopExpSfx?.();
      }

      if (entry.leveledUp) {
        this.sfx.playLevelUp?.();
        const d = entry.statDeltas || {};
        await this._say(`${entry.name} grew to level ${entry.level}!`, 0, {
          waitForInput: true,
          minWaitMs: 650,
          levelUpBox: {
            name: entry.name,
            level: entry.level,
            stats: {
              maxHp: entry.creature.maxHp,
              atk: entry.creature.atk,
              def: entry.creature.def,
              spAtk: entry.creature.spAtk,
              spDef: entry.creature.spDef,
              spd: entry.creature.spd,
            },
            deltas: { ...d },
          },
        });
        this._emitUI(`${entry.name} grew to level ${entry.level}!`, { levelUpBox: null });
      }
    }
  },

  _awardXpAndTrack(creature, xpGain) {
    const res = awardCreatureXp(creature, xpGain);
    const leveledUp = typeof res === 'object' ? Boolean(res.leveledUp) : Boolean(res);
    const levelsGained =
      typeof res === 'object' ? Math.max(0, Number(res.levelsGained) || 0) : leveledUp ? 1 : 0;
    const statDeltas =
      typeof res === 'object' && res.statDeltas
        ? res.statDeltas
        : { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 };
    const canEvolveTo = typeof res === 'object' ? res.canEvolveTo : null;
    const pendingMoves =
      typeof res === 'object' && Array.isArray(res.pendingMoves) ? res.pendingMoves : [];

    if (leveledUp && canEvolveTo) {
      const existing = this.evolutionsPending.find((e) => e.creature.uid === creature.uid);
      if (existing) {
        existing.targetSpeciesId = canEvolveTo;
        existing.levelsGained = (existing.levelsGained || 0) + (levelsGained || 1);
      } else {
        this.evolutionsPending.push({
          creature,
          targetSpeciesId: canEvolveTo,
          levelsGained: levelsGained || 1,
        });
      }
    }
    if (pendingMoves.length > 0) {
      const existing = this.pendingMoveLearns.find((m) => m.creature.uid === creature.uid);
      if (existing) {
        for (const mv of pendingMoves) {
          if (!existing.moves.some((x) => x.id === mv.id)) {
            existing.moves.push(mv);
          }
        }
      } else {
        this.pendingMoveLearns.push({ creature, moves: [...pendingMoves] });
      }
    }
    return { leveledUp, statDeltas, canEvolveTo, pendingMoves };
  },
};
