// Battle RULES (no three.js / DOM): Move execution, stage 3: damaging moves (immunity, OHKO,
// Counter, fixed and formula damage, multi-hit) and their after-effects.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { SPECIES } from '../../data/creatures.js';
import { getTypeEffectiveness } from '../../data/types.js';
import {
  calcHitDamage,
  critChance as calcCritChance,
  damageRoll,
  fixedMoveDamage,
  isSpecialMove,
  rollAccuracy,
  rollCrit,
  stabMultiplier,
} from '../battleMath.js';
import { STATUS_VERB } from './battleState.js';

export const damageMethods = {
  /** Last stage of _performAttack: travel, type immunity, OHKO, Counter, fixed and formula damage, after-effects. */
  async _resolveDamagingMove(ctx) {
    const {
      attacker, defender, atkModel, defModel, move, isPlayerAttack, atkPrefix, defPrefix,
      atkName, defName, atkVol, defVol, mid, mname, animOff, atkBasePos, defBasePos, choreo,
      vfxInfo, toPos, moveAnnounce, isRampage, isExplode, isJumpCrash, isOhko,
    } = ctx;
    let { fromPos } = ctx;
    // Attacking moves: bespoke travel trajectory & guaranteed base restoration
    const travelStyle =
      choreo.travelStyle && choreo.travelStyle !== 'none'
        ? choreo.travelStyle
        : this._isContactMove(move)
        ? 'lunge'
        : 'none';
    const shouldTravel = travelStyle !== 'none';
    const restorePositions = () =>
      this._restoreAttackPositions(atkModel, defModel, atkBasePos, defBasePos, travelStyle, animOff);

    const contactTravel = shouldTravel && travelStyle !== 'recoil_blast' && travelStyle !== 'hover_cast';
    const minForward = contactTravel || this._isContactMove(move) ? 0.42 : 0;
    fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos, minForward);
    const travelMs = Number(this.battleVfx?.playMoveTravel(move, fromPos, toPos, { animOff })) || 0;
    const travelWaitMs = travelMs > 0 ? Math.min(1800, travelMs) : animOff ? 80 : 280;
    if (choreo.castJuice) {
      const castDur = animOff ? 0.18 : Math.max(0.38, Math.min(0.75, (travelMs + 140) / 1000));
      atkModel?.triggerJuice?.(choreo.castJuice, {
        ...choreo.castOpts,
        duration: castDur,
      });
    }
    this.sfx.playMoveTravel?.(vfxInfo.archetype, vfxInfo.style, travelWaitMs / 1000);
    const travelPromise = this._waitRealMs(travelWaitMs);
    if (shouldTravel) {
      await Promise.all([
        travelPromise,
        this._animateAttackTravel(atkModel, defModel, atkBasePos, defBasePos, travelStyle, 'forward', animOff),
      ]);
    } else {
      await travelPromise;
    }

    const defTypes = this._getEntityTypes(defender);
    // Struggle ignores type matchups: as a Normal move it could never hit a Ghost, so two
    // Ghosts out of PP (or a Ghost foe in an unrunnable trainer battle) would loop forever.
    const eff = move.isStruggle ? 1 : getTypeEffectiveness(move.type, defTypes);

    // 0× Type Immunity check
    if (eff === 0 && mid !== 'counter') {
      const targetKey = isPlayerAttack ? 'enemy' : 'player';
      const defLabel = isPlayerAttack ? `${defPrefix}${defName}` : defName;
      const hpBefore = attacker.hp;
      if (isExplode) attacker.hp = 0;
      if (isJumpCrash) attacker.hp = Math.max(0, attacker.hp - 1);
      this.sfx.playStatus?.('generic');
      this._emitUI(moveAnnounce, {
        hitEvent: { target: targetKey, dmg: 0, crit: false, eff: 0, moveType: move.type, ts: Date.now() },
      });
      await restorePositions();
      await this._say(`It doesn't affect ${defLabel}...`, 850);
      if (isExplode && hpBefore > 0) {
        await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
      } else if (isJumpCrash && attacker.hp < hpBefore) {
        await this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150);
      }
      if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
      atkModel.play('Idle');
      return 'ok';
    }

    // OHKO Moves (Fissure, Guillotine, Horn Drill)
    if (isOhko) {
      if (this._effectiveSpd(attacker) < this._effectiveSpd(defender)) {
        await restorePositions();
        await this._say('But it failed!', 850);
        atkModel.play('Idle');
        return 'ok';
      }
      if (!rollAccuracy(30, attacker.accStage, defender.evaStage)) {
        atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
        this.sfx.playMiss?.();
        await restorePositions();
        await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
        atkModel.play('Idle');
        return 'ok';
      }
      const hpBefore = defender.hp;
      const ohkoDmg = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, ohkoDmg, move.type);
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 180);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff: 2,
        crit: true,
        hitIndex: 0,
        totalHits: 1,
        isOhko: true,
        isExplode: false,
        animOff,
      });
      this._triggerSkillCameraAccent(move, 'impact', animOff);
      this.sfx.playCrit?.() ?? this.sfx.playSuperEffective();
      this.sfx.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode: false,
        isOhko: true,
      });
      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: ohkoDmg,
          crit: true,
          eff: 2,
          moveType: move.type,
          ts: Date.now() + 99,
        },
      });
      await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
      atkModel.play('Idle');
      defModel.play('Idle');
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
          800
        );
      } else {
        await this._say("It's a one-hit KO!", 900);
      }
      return 'ok';
    }

    // Counter
    if (mid === 'counter' || mname === 'counter') {
      if (
        atkVol.lastDamageTaken > 0 &&
        (atkVol.lastDamageType === 'Normal' || atkVol.lastDamageType === 'Fighting')
      ) {
        const counterDmg = atkVol.lastDamageTaken * 2;
        const hpBefore = defender.hp;
        const hitRes = this._applyDamageToTarget(defender, defVol, counterDmg, 'Fighting');
        const hpLost = Math.max(0, hpBefore - defender.hp);
        this._playDefHitReaction(defModel, choreo.hitJuice);
        defModel?.flash(0xffffff, animOff ? 70 : 150);
        this.battleVfx?.playMoveImpact(move, toPos, {
          eff: 1,
          crit: false,
          hitIndex: 0,
          totalHits: 1,
          isOhko: false,
          isExplode: false,
          animOff,
        });
        this.sfx.playHit();
        this.sfx.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
          isExplode: false,
          isOhko: false,
        });
        this._emitUI(moveAnnounce, {
          hitEvent: {
            target: isPlayerAttack ? 'enemy' : 'player',
            dmg: counterDmg,
            crit: false,
            eff: 1,
            moveType: move.type || 'Fighting',
            ts: Date.now() + 99,
          },
        });
        await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
        atkModel.play('Idle');
        defModel.play('Idle');
        if (hitRes.hitSubstitute) {
          await this._say(
            hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
            800
          );
        }
        return 'ok';
      }
      await restorePositions();
      await this._say('But it failed!', 850);
      atkModel.play('Idle');
      return 'ok';
    }

    // Dream Eater requires sleeping target
    if ((mid === 'dream_eater' || mname === 'dreameater') && defender.status !== 'sleep') {
      await restorePositions();
      await this._say('But it failed!', 850);
      atkModel.play('Idle');
      return 'ok';
    }

    // Fixed / Level / Psywave Damage
    const fixedDmg = fixedMoveDamage(move, { attackerLevel: attacker.level, defenderHp: defender.hp });

    if (fixedDmg !== null) {
      const hpBefore = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, fixedDmg, move.type);
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff,
        crit: false,
        hitIndex: 0,
        totalHits: 1,
        isOhko: false,
        isExplode: false,
        animOff,
      });
      this._triggerSkillCameraAccent(move, 'impact', animOff);
      this.sfx.playHit();
      this.sfx.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode: false,
        isOhko: false,
      });
      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: fixedDmg,
          crit: false,
          eff: 1,
          moveType: move.type,
          ts: Date.now() + 99,
        },
      });
      await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
      atkModel.play('Idle');
      defModel.play('Idle');
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
          800
        );
      }
      return 'ok';
    }

    const attackerSpecies = SPECIES[attacker?.speciesId];
    const atkTypes = this._getEntityTypes(attacker);
    const stab = stabMultiplier(atkTypes, move.type);
    // Gen 1: the move's type (not a per-move category) picks Attack/Defense vs Special.
    const isSpecial = isSpecialMove(move);
    const critChance = calcCritChance({
      baseSpeed: attackerSpecies?.baseStats?.spd || attacker?.spd || 50,
      highCrit: Boolean(move.highCrit),
      focusEnergy: Boolean(atkVol.focusEnergy),
    });
    const atkBadgeMult = this._badgeStatMult(attacker, isSpecial ? 'spAtk' : 'atk');
    const defBadgeMult = this._badgeStatMult(defender, isSpecial ? 'spDef' : 'def');
    const plannedHits = this._rollMultiHitCount(move.multiHit);

    let totalDmg = 0;
    let hitDmg = 0;
    let hitCrit = false;
    let actualHits = 0;
    let anyCrit = false;
    let lastHitRes = null;
    let lastHitLoss = 0;
    let explodeDrained = false;
    let explodeHpLoss = 0;

    for (let h = 0; h < plannedHits; h++) {
      if (defender.hp <= 0) break;
      // Gen 1: a multi-hit move stops as soon as it breaks a substitute.
      if (h > 0 && lastHitRes?.subBroke) break;

      // Gen 1 multi-hit moves roll crit and damage once; every later hit repeats that damage.
      if (h === 0) {
        hitCrit = rollCrit(critChance);
        // Verbatim Gen 1: critical hits ignore ALL stat stages (positive AND negative) AND screens.
        hitDmg = calcHitDamage({
          attacker,
          defender,
          power: move.power,
          isSpecial,
          isCrit: hitCrit,
          isExplode,
          screenUp: isSpecial ? defVol.lightScreen > 0 : defVol.reflect > 0,
          stab,
          eff,
          roll: damageRoll(),
          atkBadgeMult,
          defBadgeMult,
        });
      }
      const isCrit = hitCrit;
      if (isCrit) anyCrit = true;
      const dmg = hitDmg;

      const hitHpBefore = defender.hp;
      lastHitRes = this._applyDamageToTarget(defender, defVol, dmg, move.type);
      lastHitLoss = Math.max(0, hitHpBefore - defender.hp);
      totalDmg += dmg;
      actualHits += 1;

      if (h > 0) {
        const hitJuiceKey = choreo.castJuice || choreo.windupJuice;
        const hitJuiceOpts = choreo.castJuice ? choreo.castOpts : choreo.windupOpts;
        atkModel?.triggerJuice?.(hitJuiceKey, {
          ...hitJuiceOpts,
          duration: animOff ? 0.08 : 0.19,
        });
      }
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff,
        crit: isCrit,
        hitIndex: h,
        totalHits: plannedHits,
        isOhko: false,
        isExplode,
        animOff,
      });
      if (h === 0) {
        this._triggerSkillCameraAccent(move, 'impact', animOff);
      }

      if (isExplode && h === 0 && attacker.hp > 0) {
        explodeHpLoss = attacker.hp;
        attacker.hp = 0;
        explodeDrained = true;
      }

      if (isCrit) {
        this.sfx.playCrit?.() ??
          (eff > 1.05
            ? this.sfx.playSuperEffective()
            : eff < 0.95
            ? this.sfx.playNotVeryEffective?.() ?? this.sfx.playHit()
            : this.sfx.playHit());
      } else if (eff > 1.05) {
        this.sfx.playSuperEffective();
      } else if (eff < 0.95) {
        this.sfx.playNotVeryEffective?.() ?? this.sfx.playHit();
      } else {
        this.sfx.playHit();
      }
      this.sfx.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode,
        isOhko: false,
      });

      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg,
          crit: isCrit,
          eff,
          moveType: move.type,
          ts: Date.now() + 99 + h,
        },
      });

      if (plannedHits > 1 && h < plannedHits - 1 && defender.hp > 0 && !lastHitRes?.subBroke) {
        await this._waitBetweenHits(lastHitLoss, defender.maxHp);
        if (!this.active) return 'ended';
      }
    }

    await Promise.all([
      restorePositions(),
      this._waitHpDrain(lastHitLoss, defender.maxHp, 220),
      explodeDrained && explodeHpLoss > 0
        ? this._waitHpDrain(explodeHpLoss, attacker.maxHp, 220)
        : Promise.resolve(),
    ]);
    if (!this.active) return 'ended';
    atkModel?.play('Idle', { keepJuice: true });
    defModel?.play('Idle', { keepJuice: true });

    // Selfdestruct / Explosion fallback (only if not already drained at impact)
    if (isExplode && !explodeDrained) {
      const atkHpBefore = attacker.hp;
      attacker.hp = 0;
      if (atkHpBefore > 0) {
        this._emitUI(moveAnnounce);
        await this._waitHpDrain(atkHpBefore, attacker.maxHp, 150);
        if (!this.active) return 'ended';
      }
    }

    let anyFollowUp = false;

    if (lastHitRes?.hitSubstitute) {
      anyFollowUp = true;
      await this._say(
        lastHitRes.subBroke
          ? 'The substitute faded!'
          : `The substitute took damage for ${defName}!`,
        800
      );
      if (!this.active) return 'ended';
    } else if (lastHitRes?.rageRaised) {
      anyFollowUp = true;
      this.sfx.playStatUp?.();
      await this._say(`${defPrefix}${defName}'s RAGE is building! Attack rose!`, 680);
      if (!this.active) return 'ended';
    }
    if (plannedHits > 1) {
      anyFollowUp = true;
      await this._say(`Hit ${actualHits} time${actualHits === 1 ? '' : 's'}!`, 750);
      if (!this.active) return 'ended';
    }
    if (anyCrit) {
      anyFollowUp = true;
      await this._say('A critical hit!', 850);
      if (!this.active) return 'ended';
    }
    if (eff > 1.05) {
      anyFollowUp = true;
      await this._say("It's super effective!", 850);
      if (!this.active) return 'ended';
    } else if (eff < 0.95) {
      anyFollowUp = true;
      await this._say("It's not very effective...", 850);
      if (!this.active) return 'ended';
    }

    // Fire-type damaging moves thaw a frozen defender immediately
    if (move.type === 'Fire' && defender.hp > 0 && defender.status === 'freeze') {
      defender.status = null;
      defender.statusTurns = 0;
      anyFollowUp = true;
      await this._say(`${defPrefix}${defName} was thawed out!`, 800);
      if (!this.active) return 'ended';
    }

    // Drain effect
    if (move.drain && totalDmg > 0 && attacker.hp > 0) {
      // Gen 1 halves with a right shift (floor), minimum 1.
      const healAmt = Math.max(1, Math.floor(totalDmg * move.drain));
      const before = attacker.hp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
      const healed = attacker.hp - before;
      if (healed > 0) {
        anyFollowUp = true;
        this.sfx.playHeal?.();
        this.battleVfx?.playStatusMove('drain', toPos, fromPos, {
          style: move.vfx || move.type || 'Grass',
          move,
          animOff,
        });
        await Promise.all([
          this._say(`Sucked health from ${defPrefix}${defName}!`, 750),
          this._waitHpDrain(healed, attacker.maxHp, 160),
        ]);
        if (!this.active) return 'ended';
      }
    }

    // Pay Day coins
    if (move.payDay) {
      const bonus = Math.max(5, (attacker.level || 5) * 5);
      this.payDayCoins += bonus;
      anyFollowUp = true;
      await this._say(`Coins scattered everywhere! (+₽${bonus})`, 750);
      if (!this.active) return 'ended';
    }

    // Recoil damage
    if (move.recoil && totalDmg > 0 && attacker.hp > 0) {
      // Gen 1: floor(damage / 4) (Struggle: / 2), minimum 1.
      const recoilDmg = Math.max(1, Math.floor(totalDmg * move.recoil));
      const before = attacker.hp;
      attacker.hp = Math.max(0, attacker.hp - recoilDmg);
      const recoilLost = before - attacker.hp;
      atkModel?.triggerJuice?.('hit');
      atkModel?.flash(0xf97316, 150);
      anyFollowUp = true;
      await Promise.all([
        this._say(`${atkPrefix}${atkName} is hit with recoil!`, 750, {
          hitEvent: {
            target: isPlayerAttack ? 'player' : 'enemy',
            dmg: recoilDmg,
            crit: false,
            eff: 1,
            moveType: move.type,
            ts: Date.now() + 199,
          },
        }),
        this._waitHpDrain(recoilLost, attacker.maxHp, 160),
      ]);
      if (!this.active) return 'ended';
    }

    // Binding / Trapping moves (Wrap, Bind, Fire Spin, Clamp)
    const isTrapMove = Boolean(
      move.trap ||
        mid === 'wrap' ||
        mid === 'bind' ||
        mid === 'fire_spin' ||
        mid === 'clamp'
    );
    if (isTrapMove && defender.hp > 0 && defVol.substituteHp <= 0 && defVol.trappedTurns <= 0) {
      defVol.trappedTurns = 2 + Math.floor(Math.random() * 4);
      defVol.trappedMoveName = move.name;
      anyFollowUp = true;
      await this._say(`${defPrefix}${defName} was trapped by ${move.name}!`, 750);
      if (!this.active) return 'ended';
    }

    // Secondary status, confusion, flinch, stat drops on living defender (blocked by Substitute)
    if (defender.hp > 0 && defVol.substituteHp <= 0) {
      // Gen 1: a secondary status can't land on a target sharing the move's type
      // (Ember vs Fire, Ice Beam vs Ice, Poison Sting vs Poison, Body Slam vs Normal).
      const secondaryImmune =
        Boolean(move.type) && this._getEntityTypes(defender).includes(move.type);
      if (
        move.statusEffect &&
        !defender.status &&
        !secondaryImmune &&
        Math.random() < (move.statusChance ?? 0.15)
      ) {
        this._inflictStatus(defender, defModel, move.statusEffect);
        anyFollowUp = true;
        await this._say(`${defPrefix}${defName} was ${STATUS_VERB[move.statusEffect]}!`, 850);
        if (!this.active) return 'ended';
      }
      if (move.confuseChance && defVol.confused <= 0 && Math.random() < move.confuseChance) {
        defVol.confused = 2 + Math.floor(Math.random() * 4);
        anyFollowUp = true;
        await this._say(`${defPrefix}${defName} became confused!`, 800);
        if (!this.active) return 'ended';
      }
      if (move.flinchChance && Math.random() < move.flinchChance) {
        defVol.flinched = true;
      }
      if (move.targetStatDrop && Math.random() <= (move.statDropChance ?? 1.0)) {
        const dropMsg = this._applyTargetStatDrops(defender, move.targetStatDrop, defPrefix, defName, defVol);
        if (dropMsg) {
          anyFollowUp = true;
          await this._say(dropMsg, 800);
          if (!this.active) return 'ended';
        }
      }
    }

    // Rampage end-of-sequence confusion (Thrash, Petal Dance)
    if (isRampage && (await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName))) {
      anyFollowUp = true;
      if (!this.active) return 'ended';
    }

    // Recharge (e.g., Hyper Beam) when target survives. Gen 1 skips the recharge turn when the
    // hit KOs the target or breaks a substitute (and on a miss, which returned earlier).
    if (move.recharge && defender.hp > 0 && attacker.hp > 0 && !lastHitRes?.subBroke) {
      atkVol.recharge = true;
    }

    if (!anyFollowUp) {
      await this._wait(220);
    }
    return 'ok';
  },
};
