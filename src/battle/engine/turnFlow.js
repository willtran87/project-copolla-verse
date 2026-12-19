// Battle RULES (no three.js / DOM): Turn resolution: order, pre-action status, disobedience, enemy
// turn (AI + trainer items), end-of-turn residuals, early end.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { ITEMS } from '../../data/items.js';
import { chooseEnemyMove, chooseTrainerItem } from '../trainerAI.js';
import { confusionSelfDamage } from '../battleMath.js';
import { STRUGGLE_MOVE, clearCreatureVolatiles, getDisplayName } from './battleState.js';

export const turnFlowMethods = {
  async executeMove(moveIndex) {
    if (!this._acceptsInput()) return;
    const moves = Array.isArray(this.playerCreature?.moves) ? this.playerCreature.moves : [];
    const lockedMove =
      this.playerVolatiles.chargingMove ||
      this.playerVolatiles.bideMove ||
      (this.playerVolatiles.rampageTurns > 0 ? this.playerVolatiles.rampageMove : null) ||
      (this.playerVolatiles.rageActive ? this.playerVolatiles.rageMove : null);

    let move = lockedMove;
    let isContinuation = Boolean(lockedMove);
    if (!move) {
      const allOutOfPp = moves.length > 0 && moves.every((m, idx) => {
        const disabled = this.playerVolatiles.disabledTurns > 0 && this.playerVolatiles.disabledMoveIndex === idx;
        return disabled || (m.pp ?? m.maxPp ?? 15) <= 0;
      });
      const isStruggle = moveIndex === -1 || moveIndex === 'struggle' || allOutOfPp;
      move = isStruggle ? STRUGGLE_MOVE : moves[moveIndex];
      if (!move) return;

      if (!isStruggle) {
        if (this.playerVolatiles.disabledTurns > 0 && this.playerVolatiles.disabledMoveIndex === moveIndex) {
          this._emitUI(`${move.name} is disabled!`);
          return;
        }
        const curPp = move.pp ?? move.maxPp ?? 15;
        if (curPp <= 0) {
          this._emitUI(`No PP left for ${move.name}!`);
          return;
        }
      }
    }

    this.busy = true;
    if (this.unidentifiedGhost) {
      await this._say(`${getDisplayName(this.playerCreature)} is too scared to move!`, 950);
      if (!this.active) return;
      await this._say('Get out... Get out...', 950);
      if (!this.active) return;
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      return;
    }
    this.turnCount += 1;
    this.playerVolatiles.flinched = false;
    this.enemyVolatiles.flinched = false;
    this.playerVolatiles.lastDamageTaken = 0;
    this.playerVolatiles.lastDamageType = null;
    this.enemyVolatiles.lastDamageTaken = 0;
    this.enemyVolatiles.lastDamageType = null;

    const movePriority = this._getMovePriority(move);
    const enemyMove = this._getEnemyLockedMove() || this._planEnemyMove();
    const enemyPriority = this._getMovePriority(enemyMove);
    let playerFirst;
    if (movePriority !== enemyPriority) {
      playerFirst = movePriority > enemyPriority;
    } else {
      const pSpd = this._effectiveSpd(this.playerCreature);
      const eSpd = this._effectiveSpd(this.wildCreature);
      playerFirst = pSpd === eSpd ? Math.random() < 0.5 : pSpd > eSpd;
    }

    if (playerFirst) {
      const pRes = await this._runPlayerAction(move, isContinuation);
      if (pRes === 'ended' || !this.active) return;
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return;
      }
      if (this.playerCreature.hp <= 0) {
        await this._handlePlayerFainted();
        return;
      }

      await this._waitTurnBeat(400);
      if (!this.active) return;
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended' || !this.active) return;
    } else {
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended' || !this.active) return;

      await this._waitTurnBeat(400);
      if (!this.active) return;
      const pRes = await this._runPlayerAction(move, isContinuation);
      if (pRes === 'ended' || !this.active) return;
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return;
      }
      if (this.playerCreature.hp <= 0) {
        await this._handlePlayerFainted();
        return;
      }
    }

    await this._waitTurnBeat(260);
    if (!this.active) return;
    const endOutcome = await this._applyEndOfTurnStatus();
    if (endOutcome === 'ended' || !this.active) return;

    await this._waitTurnBeat(200);
    if (!this.active) return;
    this._setHeroCamera();
    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  },

  /**
   * Gen 1-style disobedience for traded creatures above the badge cap.
   * Returns true when the chosen move was skipped.
   */
  async _rollDisobedience() {
    const c = this.playerCreature;
    if (!c || c.isTraded !== true || !this.playerBadges) return false;
    const cap = this._getObedienceCap(this.playerBadges);
    const level = Number(c.level) || 1;
    if (level <= cap) return false;
    const chance = Math.min(0.55, 0.2 + (level - cap) * 0.015);
    if (Math.random() >= chance) return false;

    const name = getDisplayName(c);
    const roll = Math.floor(Math.random() * 4);
    if (roll === 0) {
      await this._say(`${name} is loafing around!`, 900);
    } else if (roll === 1) {
      await this._say(`${name} turned away!`, 900);
    } else if (roll === 2) {
      if (c.status) {
        await this._say(`${name} is loafing around!`, 900);
      } else {
        c.status = 'sleep';
        c.statusTurns = 1 + Math.floor(Math.random() * 2);
        this.sfx.playStatus?.('sleep');
        await this._say(`${name} began to nap!`, 900);
      }
    } else {
      const dmg = Math.max(1, Math.floor((c.maxHp || 20) / 16));
      const hpBefore = c.hp;
      c.hp = Math.max(0, c.hp - dmg);
      const hpLost = Math.max(0, hpBefore - c.hp);
      this._playHitClip(this.playerModel);
      this.playerModel?.triggerJuice?.('hit');
      this.playerModel?.flash?.(0xfacc15, 180);
      this.sfx.playHit?.();
      await Promise.all([
        this._say(`${name} hit itself in confusion!`, 900),
        this._waitHpDrain(hpLost, c.maxHp, 160),
      ]);
      this.playerModel?.play?.('Idle');
    }
    this._clearLockedTurnVolatiles(this.playerVolatiles, this.playerModel);
    return true;
  },

  async _runPlayerAction(move, isContinuation = false) {
    const canAct = await this._checkPreActionStatus(this.playerCreature, '', true);
    if (!canAct) {
      this._clearLockedTurnVolatiles(this.playerVolatiles, this.playerModel);
      return this.active ? 'ok' : 'ended';
    }

    if (!isContinuation && (await this._rollDisobedience())) {
      return this.active ? 'ok' : 'ended';
    }

    if (!isContinuation && !move.isStruggle && typeof move.pp === 'number') {
      move.pp = Math.max(0, move.pp - 1);
    }
    const res = await this._performAttack(
      this.playerCreature,
      this.wildCreature,
      this.playerModel,
      this.wildModel,
      move,
      true,
      isContinuation
    );
    return res === 'ended' || !this.active ? 'ended' : 'ok';
  },

  async _useTrainerItem(itemChoice) {
    const itemId = typeof itemChoice === 'string' ? itemChoice : itemChoice?.itemId || itemChoice?.id;
    const item = ITEMS[itemId] || (typeof itemChoice === 'object' ? itemChoice : null);
    if (!item) return false;

    const enemy = this.wildCreature;
    const prefix = this._enemyLabelPrefix();
    const enemyName = getDisplayName(enemy);
    const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';
    const notes = [];

    let healedAmt = 0;
    if (item.heal) {
      const before = enemy.hp;
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + item.heal);
      healedAmt = Math.max(0, enemy.hp - before);
      notes.push(`restored ${healedAmt} HP`);
    }
    if (item.curesStatus) {
      if (enemy.status) {
        enemy.status = null;
        enemy.statusTurns = 0;
        this.enemyVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (this.enemyVolatiles.confused > 0) {
        this.enemyVolatiles.confused = 0;
        notes.push('snapped out of confusion');
      }
    }

    this.enemyUsedItemCount += 1;
    this.sfx.playHeal?.();
    const fxPos = this._sideFxPos(false, 0.75);
    this.battleVfx?.playStatusMove(
      'heal',
      fxPos,
      fxPos,
      { style: 'Heal', animOff: this.options?.battleAnims === false }
    );
    await Promise.all([
      this._say(`${trainerDisplay} used ${item.name || 'an item'} on ${prefix}${enemyName}!`, 850),
      healedAmt > 0 ? this._waitHpDrain(healedAmt, enemy.maxHp, 150) : Promise.resolve(),
    ]);
    return true;
  },

  async _enemyTurn() {
    if (this.wildCreature.hp <= 0 || this.playerCreature.hp <= 0) return 'ended';

    const lockedMove = this._getEnemyLockedMove();
    const planned =
      this._plannedEnemyMove?.owner === this.wildCreature ? this._plannedEnemyMove.move : null;
    this._plannedEnemyMove = null;

    // A recharging foe spends this turn recharging (handled by _checkPreActionStatus), not on items.
    if (!lockedMove && !this.enemyVolatiles.recharge && this.mode === 'trainer' && this.trainer) {
      const itemChoice = chooseTrainerItem(this.wildCreature, this.trainer, this.enemyUsedItemCount);
      if (itemChoice) {
        const used = await this._useTrainerItem(itemChoice);
        if (used) return 'ok';
      }
    }

    const prefix = this._enemyLabelPrefix();
    const canAct = await this._checkPreActionStatus(this.wildCreature, prefix, false);
    if (!canAct) {
      this._clearLockedTurnVolatiles(this.enemyVolatiles, this.wildModel);
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return 'ended';
      }
      return 'ok';
    }

    let move = lockedMove;
    const isContinuation = Boolean(lockedMove);
    if (!move) {
      const battleState = {
        mode: this.mode,
        turnCount: this.turnCount,
        playerVolatiles: { ...this.playerVolatiles },
        enemyVolatiles: { ...this.enemyVolatiles },
      };
      move = planned || chooseEnemyMove(this.wildCreature, this.playerCreature, this.trainer, battleState);
      if (typeof move === 'number') {
        move = this.wildCreature.moves?.[move] || null;
      }
      const disabledIdx =
        this.enemyVolatiles.disabledTurns > 0 ? this.enemyVolatiles.disabledMoveIndex : null;
      const moveIdx = (this.wildCreature.moves || []).indexOf(move);
      if (
        !move ||
        (disabledIdx !== null && moveIdx === disabledIdx) ||
        (typeof move.pp === 'number' && move.pp <= 0)
      ) {
        const usable = (this.wildCreature.moves || []).filter(
          (m, idx) => idx !== disabledIdx && (m.pp ?? m.maxPp ?? 1) > 0
        );
        move = usable.length > 0 ? usable[0] : STRUGGLE_MOVE;
      }
      if (!move.isStruggle && typeof move.pp === 'number') {
        move.pp = Math.max(0, move.pp - 1);
      }
    }

    const res = await this._performAttack(
      this.wildCreature,
      this.playerCreature,
      this.wildModel,
      this.playerModel,
      move,
      false,
      isContinuation
    );
    if (res === 'ended' || !this.active) return 'ended';
    if (this.wildCreature.hp <= 0) {
      await this._handleEnemyFainted();
      return 'ended';
    }
    if (this.playerCreature.hp <= 0) {
      await this._handlePlayerFainted();
      return 'ended';
    }
    return 'ok';
  },

  async _checkPreActionStatus(creature, prefix, isPlayer) {
    const vol = isPlayer ? this.playerVolatiles : this.enemyVolatiles;
    const model = isPlayer ? this.playerModel : this.wildModel;
    const cName = getDisplayName(creature);

    if (vol.recharge) {
      vol.recharge = false;
      await this._say(`${prefix}${cName} must recharge!`, 850);
      return false;
    }

    if (vol.flinched) {
      vol.flinched = false;
      this.sfx.playStatus?.('generic');
      await this._say(`${prefix}${cName} flinched and couldn't move!`, 850);
      return false;
    }

    if (creature.status === 'sleep') {
      creature.statusTurns = (creature.statusTurns ?? 1) - 1;
      if (creature.statusTurns <= 0) {
        creature.status = null;
        creature.statusTurns = 0;
        await this._say(`${prefix}${cName} woke up!`, 850);
        // Authentic Gen 1 rule: waking up consumes that turn
        return false;
      }
      this.sfx.playStatus?.('sleep');
      await this._say(`${prefix}${cName} is fast asleep!`, 850);
      return false;
    } else if (creature.status === 'freeze') {
      creature.statusTurns = (creature.statusTurns || 0) + 1;
      if (creature.statusTurns >= 4 && Math.random() < 0.1) {
        creature.status = null;
        creature.statusTurns = 0;
        await this._say(`${prefix}${cName} thawed out!`, 850);
      } else {
        this.sfx.playStatus?.('freeze');
        await this._say(`${prefix}${cName} is frozen solid!`, 850);
        return false;
      }
    } else if (creature.status === 'paralyze' && Math.random() < 0.25) {
      this.sfx.playStatus?.('paralyze');
      await this._say(`${prefix}${cName} is paralyzed! It can't move!`, 850);
      return false;
    }

    if (vol.confused > 0) {
      vol.confused -= 1;
      if (vol.confused <= 0) {
        await this._say(`${prefix}${cName} snapped out of its confusion!`, 850);
        return true;
      }
      this.sfx.playStatus?.('confuse');
      await this._say(`${prefix}${cName} is confused!`, 700);
      if (Math.random() < 0.5) {
        const selfDmg = confusionSelfDamage(
          creature.level,
          this._effectiveAtk(creature),
          this._effectiveDef(creature)
        );
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - selfDmg);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        this._playHitClip(model);
        model?.triggerJuice?.('hit');
        model?.flash(0xfacc15, 180);
        this.sfx.playHit?.();
        await Promise.all([
          this._say(`${prefix}${cName} hurt itself in its confusion!`, 850, {
            hitEvent: {
              target: isPlayer ? 'player' : 'enemy',
              dmg: selfDmg,
              crit: false,
              eff: 1,
              moveType: 'Psychic',
              ts: Date.now(),
            },
          }),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);
        model?.play('Idle');
        return false;
      }
    }

    return true;
  },

  async _applyEndOfTurnStatus() {
    const sides = [
      {
        creature: this.playerCreature,
        opp: this.wildCreature,
        model: this.playerModel,
        oppModel: this.wildModel,
        vol: this.playerVolatiles,
        prefix: '',
        sideLabel: 'Your team',
        isEnemy: false,
      },
      {
        creature: this.wildCreature,
        opp: this.playerCreature,
        model: this.wildModel,
        oppModel: this.playerModel,
        vol: this.enemyVolatiles,
        prefix: this._enemyLabelPrefix(),
        sideLabel: this.mode === 'trainer' ? `${this.trainerDisplayName || 'The foe'}'s team` : 'The wild foe',
        isEnemy: true,
      },
    ];

    for (const s of sides) {
      const { creature, opp, model, oppModel, vol, prefix, isEnemy } = s;
      if (!creature || creature.hp <= 0) continue;

      if (creature.status === 'burn' || creature.status === 'poison' || creature.status === 'toxic') {
        const isToxic =
          creature.status === 'toxic' || (creature.status === 'poison' && vol.toxicCounter > 0);
        let dot;
        if (isToxic) {
          const counter = Math.max(1, vol.toxicCounter || 1);
          dot = Math.max(1, Math.floor((creature.maxHp * counter) / 16));
          vol.toxicCounter = counter + 1;
        } else {
          dot = Math.max(1, Math.floor(creature.maxHp / 16));
        }
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - dot);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        const flashCol = creature.status === 'burn' ? 0xf97316 : 0xa855f7;
        model?.flash(flashCol, 180);
        if (model) {
          const fxPos = this._modelFxPos(model, 0.7);
          this.battleVfx?.playStatusMove('statusInflict', fxPos, fxPos, {
            style: creature.status === 'burn' ? 'Fire' : 'Poison',
            animOff: this.options?.battleAnims === false,
          });
        }
        this.sfx.playStatus?.(creature.status === 'burn' ? 'burn' : isToxic ? 'toxic' : 'poison');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)} was hurt by its ${
              creature.status === 'burn' ? 'burn' : isToxic ? 'bad poison' : 'poison'
            }!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }

      if (vol.leechSeed && opp && opp.hp > 0) {
        const drain = Math.max(1, Math.floor(creature.maxHp / 16));
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - drain);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        opp.hp = Math.min(opp.maxHp, opp.hp + drain);
        model?.flash(0x22c55e, 180);
        oppModel?.flash(0x4ade80, 150);
        if (model && oppModel) {
          this.battleVfx?.playStatusMove(
            'drain',
            this._modelFxPos(model, 0.65),
            this._modelFxPos(oppModel, 0.65, 1),
            { style: 'Grass', animOff: this.options?.battleAnims === false }
          );
        }
        this.sfx.playStatus?.('leechSeed');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)}'s health is sapped by Leech Seed!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }

      if (vol.trappedTurns > 0) {
        vol.trappedTurns -= 1;
        const trapDot = Math.max(1, Math.floor(creature.maxHp / 16));
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - trapDot);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        model?.flash(0xf59e0b, 160);
        this.sfx.playStatus?.('generic');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)} is hurt by ${vol.trappedMoveName || 'the trap'}!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }
    }

    for (const s of sides) {
      if (s.vol.reflect > 0) {
        s.vol.reflect -= 1;
        if (s.vol.reflect === 0) {
          await this._say(`${s.sideLabel}'s Reflect wore off!`, 750);
        }
      }
      if (s.vol.lightScreen > 0) {
        s.vol.lightScreen -= 1;
        if (s.vol.lightScreen === 0) {
          await this._say(`${s.sideLabel}'s Light Screen wore off!`, 750);
        }
      }
      if (s.vol.mist > 0) {
        s.vol.mist -= 1;
        if (s.vol.mist === 0) {
          await this._say(`${s.sideLabel}'s Mist faded!`, 750);
        }
      }
      if (s.vol.disabledTurns > 0) {
        s.vol.disabledTurns -= 1;
        if (s.vol.disabledTurns === 0) {
          const dIdx = s.vol.disabledMoveIndex;
          const dName = s.creature?.moves?.[dIdx]?.name || 'Its move';
          s.vol.disabledMoveIndex = null;
          await this._say(`${s.prefix}${getDisplayName(s.creature)}'s ${dName} is no longer disabled!`, 750);
        }
      }
    }

    return 'ok';
  },

  async _endBattleEarly(outcome = 'ran') {
    this.sfx.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
    this._finishBattle({
      outcome,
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
};
