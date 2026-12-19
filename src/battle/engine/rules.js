// Battle RULES (no three.js / DOM): Small synchronous rule helpers: types, badge-boosted stats,
// priority, enemy move planning, volatile bookkeeping, stat stages, damage application.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { SPECIES } from '../../data/creatures.js';
import { chooseEnemyMove } from '../trainerAI.js';
import { effectiveStat, rollMultiHitCount } from '../battleMath.js';
import { formatStatLabel } from './battleState.js';

export const ruleMethods = {
  _getEntityTypes(creature) {
    // In-battle type overrides from Transform / Conversion (cleared by clearCreatureVolatiles).
    if (Array.isArray(creature?.battleTypes) && creature.battleTypes.length > 0) {
      return creature.battleTypes;
    }
    return this._getBaseTypes(creature);
  },

  _getBaseTypes(creature) {
    const sp = SPECIES[creature?.speciesId];
    if (sp) {
      const spTypes = [sp.type, sp.type2].filter(Boolean);
      if (spTypes.length > 0) return spTypes;
      if (Array.isArray(sp.types) && sp.types.length > 0) return sp.types;
    }
    const cTypes = [creature?.type, creature?.type2].filter(Boolean);
    if (cTypes.length > 0) return cTypes;
    if (Array.isArray(creature?.types) && creature.types.length > 0) return creature.types;
    return ['Normal'];
  },

  _badgeStatMult(c, statKey) {
    if (!c) return 1.0;
    const isPlayerSide =
      c === this.playerCreature || (Array.isArray(this.party) && this.party.includes(c));
    if (!isPlayerSide) return 1.0;
    if (statKey === 'atk' && this.badges.has('boulder_badge')) return 1.125;
    if (statKey === 'def' && this.badges.has('thunder_badge')) return 1.125;
    if (statKey === 'spd' && this.badges.has('soul_badge')) return 1.125;
    if ((statKey === 'spAtk' || statKey === 'spDef') && this.badges.has('volcano_badge')) return 1.125;
    return 1.0;
  },

  _effectiveAtk(c, stageOverride = null) {
    return effectiveStat(c, 'atk', stageOverride, this._badgeStatMult(c, 'atk'));
  },

  _effectiveDef(c, stageOverride = null) {
    return effectiveStat(c, 'def', stageOverride, this._badgeStatMult(c, 'def'));
  },

  _effectiveSpAtk(c, stageOverride = null) {
    return effectiveStat(c, 'spAtk', stageOverride, this._badgeStatMult(c, 'spAtk'));
  },

  _effectiveSpDef(c, stageOverride = null) {
    return effectiveStat(c, 'spDef', stageOverride, this._badgeStatMult(c, 'spDef'));
  },

  _effectiveSpd(c) {
    return effectiveStat(c, 'spd', null, this._badgeStatMult(c, 'spd'));
  },

  _enemyLabelPrefix() {
    if (this.mode === 'trainer') return `${this.trainerDisplayName || this.trainer?.name || 'Trainer'}'s `;
    if (this.mode === 'legendary') return 'Legendary ';
    return 'Wild ';
  },

  _getMovePriority(move) {
    if (!move) return 0;
    if (typeof move.priority === 'number' && move.priority !== 0) return move.priority;
    // Normalize TM ids (e.g. tm18_counter) and display names.
    const mid = String(move.id || '').toLowerCase().replace(/^tm_?\d*_/, '');
    const mname = String(move.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (mid === 'counter' || mname === 'counter') return -1;
    if (mid === 'quick_attack' || mname === 'quickattack') return 1;
    return 0;
  },

  _getEnemyLockedMove() {
    const v = this.enemyVolatiles;
    return (
      v.chargingMove ||
      v.bideMove ||
      (v.rampageTurns > 0 ? v.rampageMove : null) ||
      (v.rageActive ? v.rageMove : null) ||
      null
    );
  },

  /** Pick the enemy's move for this turn up front so its priority can affect turn order. */
  _planEnemyMove() {
    this._plannedEnemyMove = null;
    const enemy = this.wildCreature;
    if (!enemy || enemy.hp <= 0 || this._getEnemyLockedMove()) return null;
    const battleState = {
      mode: this.mode,
      turnCount: this.turnCount,
      playerVolatiles: { ...this.playerVolatiles },
      enemyVolatiles: { ...this.enemyVolatiles },
    };
    let move = chooseEnemyMove(enemy, this.playerCreature, this.trainer, battleState);
    if (typeof move === 'number') move = enemy.moves?.[move] || null;
    if (move) this._plannedEnemyMove = { owner: enemy, move };
    return move;
  },

  /** Reset per-turn bookkeeping for turns where the player doesn't attack (item, ball, run, switch). */
  _beginNonMoveTurn() {
    this.turnCount += 1;
    this.playerVolatiles.flinched = false;
    this.enemyVolatiles.flinched = false;
    this.playerVolatiles.lastDamageTaken = 0;
    this.playerVolatiles.lastDamageType = null;
    this.enemyVolatiles.lastDamageTaken = 0;
    this.enemyVolatiles.lastDamageType = null;
    this._plannedEnemyMove = null;
    const pv = this.playerVolatiles;
    // Choosing a non-FIGHT action abandons any locked-in move (Fly/Dig, Bide, Thrash, Rage).
    if (pv.chargingMove || pv.semiInvuln || pv.bideMove || pv.rampageMove || pv.rageActive) {
      this._clearLockedTurnVolatiles(pv, this.playerModel);
    }
    // The non-attack turn is the recharge turn.
    pv.recharge = false;
  },

  _clearLockedTurnVolatiles(vol, model) {
    if (!vol) return;
    vol.chargingMove = null;
    vol.semiInvuln = null;
    vol.bideTurns = 0;
    vol.bideDamage = 0;
    vol.bideMove = null;
    vol.rampageTurns = 0;
    vol.rampageMove = null;
    vol.rageActive = false;
    vol.rageMove = null;
    this._resetModelPose(model);
  },

  /** Gen 1 Red/Blue obedience level cap for traded Pokémon by highest badge owned. */
  _getObedienceCap(badges = this.playerBadges) {
    const has = (id) =>
      badges instanceof Set ? badges.has(id) : Array.isArray(badges) ? badges.includes(id) : false;
    if (has('earth_badge')) return 100;
    if (has('marsh_badge')) return 70;
    if (has('rainbow_badge')) return 50;
    if (has('cascade_badge')) return 30;
    return 10;
  },

  _applyTargetStatDrops(defender, dropMap, defPrefix, defName, defVol = null) {
    if (defVol?.mist > 0) {
      return `${defPrefix}${defName} is protected by Mist!`;
    }
    if (defVol?.substituteHp > 0) {
      return `But it failed!`;
    }
    const notes = [];
    let anyChanged = false;
    for (const [statKey, rawDelta] of Object.entries(dropMap)) {
      const delta = rawDelta > 0 ? -rawDelta : rawDelta;
      if (!delta) continue;
      const field = `${statKey}Stage`;
      if (typeof defender[field] !== 'number') defender[field] = 0;
      const prev = defender[field];
      defender[field] = Math.max(-6, Math.min(6, prev + delta));
      const label = formatStatLabel(statKey);
      if (defender[field] !== prev) {
        anyChanged = true;
        notes.push(`${label} ${delta <= -2 ? 'harshly fell' : 'fell'}!`);
      } else {
        notes.push(`${label} won't go any lower!`);
      }
    }
    if (anyChanged) {
      this.sfx.playStatDown?.();
    }
    return notes.length > 0 ? `${defPrefix}${defName}'s ${notes.join(' ')}` : '';
  },

  _rollMultiHitCount(multiHit) {
    return rollMultiHitCount(multiHit);
  },

  _applyDamageToTarget(defender, defVol, dmg, moveType) {
    if (defVol && defVol.substituteHp > 0) {
      defVol.substituteHp = Math.max(0, defVol.substituteHp - dmg);
      return { hitSubstitute: true, subBroke: defVol.substituteHp === 0 };
    }
    let rageRaised = false;
    defender.hp = Math.max(0, defender.hp - dmg);
    if (defVol) {
      defVol.lastDamageTaken = dmg;
      defVol.lastDamageType = moveType;
      if (defVol.bideTurns > 0) {
        defVol.bideDamage = (defVol.bideDamage || 0) + dmg;
      }
      if (defVol.rageActive && defender.hp > 0 && dmg > 0 && (defender.atkStage ?? 0) < 6) {
        defender.atkStage = Math.min(6, (defender.atkStage ?? 0) + 1);
        rageRaised = true;
      }
    }
    return { hitSubstitute: false, subBroke: false, rageRaised };
  },

  _inflictStatus(target, targetModel, effect) {
    target.status = effect;
    target.statusTurns = effect === 'sleep' ? 1 + Math.floor(Math.random() * 7) : 0;
    const pos = this._modelFxPos(targetModel, 0.75);
    const style =
      effect === 'burn'
        ? 'Fire'
        : effect === 'paralyze'
        ? 'Electric'
        : effect === 'freeze'
        ? 'Ice'
        : effect === 'poison' || effect === 'toxic'
        ? 'Poison'
        : 'Status';
    this.battleVfx?.playStatusMove('statusInflict', pos, pos, {
      style,
      animOff: this.options?.battleAnims === false,
    });
    this._syncPersistentEffects();
    this.sfx.playStatus?.(effect);
  },

  /** Ends a finished Thrash/Petal Dance lock with fatigue confusion. Returns true if it ended. */
  async _applyRampageFatigue(attacker, atkVol, atkPrefix, atkName) {
    if (!atkVol || attacker.hp <= 0 || atkVol.rampageTurns > 0 || !atkVol.rampageMove) return false;
    atkVol.rampageMove = null;
    if (atkVol.confused <= 0) {
      atkVol.confused = 2 + Math.floor(Math.random() * 4);
      await this._say(`${atkPrefix}${atkName} became confused due to fatigue!`, 850);
    }
    return true;
  },

  _battleStatKeys(battleStat) {
    switch (battleStat) {
      case 'atk':
        return ['atkStage'];
      case 'def':
        return ['defStage'];
      case 'spd':
        return ['spdStage'];
      case 'sp':
        return ['spAtkStage', 'spDefStage'];
      case 'acc':
        return ['accStage'];
      default:
        return [];
    }
  },

  _applyBattleStatItem(item, target, notes) {
    const labels = { atk: 'ATTACK', def: 'DEFENSE', spd: 'SPEED', sp: 'SPECIAL', acc: 'ACCURACY' };
    if (item.battleStat === 'crit') {
      this.playerVolatiles.focusEnergy = true;
      notes.push('getting pumped (4× Crit Rate)');
      return;
    }
    if (item.battleStat === 'guard') {
      this.playerVolatiles.mist = 5;
      notes.push('shrouded in Mist for 5 turns');
      return;
    }
    let rose = false;
    for (const key of this._battleStatKeys(item.battleStat)) {
      const prev = typeof target[key] === 'number' ? target[key] : 0;
      target[key] = Math.max(-6, Math.min(6, prev + 1));
      if (target[key] !== prev) rose = true;
    }
    const label = labels[item.battleStat] || String(item.battleStat).toUpperCase();
    notes.push(rose ? `${label} rose` : `${label} won't go any higher`);
  },
};
